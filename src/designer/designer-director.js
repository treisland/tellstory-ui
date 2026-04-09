/* ============================================================
   TellStory Designer — Director UI
   Step sequencer for scene timing, triggers, and actions.
   Exposes: window.designerDirector
   ============================================================ */
(function () {
  'use strict';

  var state = window.TSCore.state;
  var _currentKnot = null;
  var _previewPlaying = false;
  var _previewTimers = [];
  var _activeStepId = null;

  // ── Trigger & Action Definitions ───────────────────────────

  var TRIGGER_TYPES = [
    { id: 'enter', label: 'On Enter', desc: 'When knot is entered' },
    { id: 'auto', label: 'After Delay', desc: 'After a timed delay (ms)' },
    { id: 'click', label: 'On Click', desc: 'When a widget is clicked' },
    { id: 'choice', label: 'On Choice', desc: 'When a choice is selected' },
    { id: 'variable', label: 'Variable Change', desc: 'When a variable meets condition' },
    { id: 'media-end', label: 'Media End', desc: 'When audio/video finishes' },
    { id: 'after-step', label: 'After Step', desc: 'After another step completes' }
  ];

  var ACTION_TYPES = [
    { id: 'show', label: 'Show', desc: 'Fade in a widget' },
    { id: 'hide', label: 'Hide', desc: 'Fade out a widget' },
    { id: 'move', label: 'Move', desc: 'Animate widget position' },
    { id: 'set-style', label: 'Set Style', desc: 'Change widget style' },
    { id: 'shake', label: 'Shake', desc: 'Shake animation' },
    { id: 'typewriter', label: 'Typewriter', desc: 'Reveal text character by character' },
    { id: 'play-media', label: 'Play Media', desc: 'Start audio/video' },
    { id: 'pause-media', label: 'Pause Media', desc: 'Pause audio/video' },
    { id: 'set-background', label: 'Set Background', desc: 'Change scene background' },
    { id: 'wait', label: 'Wait', desc: 'Pause sequence' },
    { id: 'emit', label: 'Emit Event', desc: 'Fire a custom event' }
  ];

  // ── Render Step List ───────────────────────────────────────

  function renderStepList(container, knotName) {
    _currentKnot = knotName;
    if (!container) return;

    var scene = window.designerData && window.designerData.getScene(knotName);
    var steps = (scene && scene.director && scene.director.steps) || [];

    var html = '<div class="ds-director-header">' +
      '<span>Director Steps (' + steps.length + ')</span>' +
      '<button class="ds-add-step-btn" id="ds-add-step-btn" title="Add Step">+ Step</button>' +
      '</div>';

    if (steps.length === 0) {
      html += '<div class="ds-director-empty">No steps. Add a step to control scene timing.</div>';
    } else {
      html += '<div class="ds-step-list">';
      steps.forEach(function (step, idx) {
        var triggerLabel = getTriggerLabel(step.trigger);
        var actionLabels = (step.actions || []).map(function (a) { return getActionLabel(a); }).join(', ');
        var isActive = step.id === _activeStepId;

        html += '<div class="ds-step-item' + (isActive ? ' ds-step-active' : '') + '" data-step-id="' + step.id + '" data-step-idx="' + idx + '">' +
          '<div class="ds-step-number">' + (idx + 1) + '</div>' +
          '<div class="ds-step-content">' +
            '<div class="ds-step-trigger">' +
              '<span class="ds-trigger-badge">' + TSCore.escapeHtml(triggerLabel) + '</span>' +
              (step.condition ? '<span class="ds-condition-badge">if ' + TSCore.escapeHtml(step.condition) + '</span>' : '') +
            '</div>' +
            '<div class="ds-step-actions">' + TSCore.escapeHtml(actionLabels || 'No actions') + '</div>' +
          '</div>' +
          '<div class="ds-step-controls">' +
            '<button class="ds-step-edit-btn" data-step-id="' + step.id + '" title="Edit">&#9998;</button>' +
            '<button class="ds-step-delete-btn" data-step-id="' + step.id + '" title="Delete">&#10005;</button>' +
            (idx > 0 ? '<button class="ds-step-up-btn" data-step-idx="' + idx + '" title="Move Up">&#9650;</button>' : '') +
            (idx < steps.length - 1 ? '<button class="ds-step-down-btn" data-step-idx="' + idx + '" title="Move Down">&#9660;</button>' : '') +
          '</div>' +
          '</div>';
      });
      html += '</div>';
    }

    container.innerHTML = html;
    bindStepEvents(container);
    bindTimelineControls();
  }

  // ── Event Binding ──────────────────────────────────────────

  function bindStepEvents(container) {
    // Add step
    var addBtn = container.querySelector('#ds-add-step-btn');
    if (addBtn) {
      addBtn.addEventListener('click', function () {
        showStepEditor(null);
      });
    }

    // Edit buttons
    var editBtns = container.querySelectorAll('.ds-step-edit-btn');
    for (var i = 0; i < editBtns.length; i++) {
      editBtns[i].addEventListener('click', function (e) {
        e.stopPropagation();
        showStepEditor(this.dataset.stepId);
      });
    }

    // Delete buttons
    var delBtns = container.querySelectorAll('.ds-step-delete-btn');
    for (var j = 0; j < delBtns.length; j++) {
      delBtns[j].addEventListener('click', function (e) {
        e.stopPropagation();
        deleteStep(this.dataset.stepId);
      });
    }

    // Move up/down
    var upBtns = container.querySelectorAll('.ds-step-up-btn');
    for (var k = 0; k < upBtns.length; k++) {
      upBtns[k].addEventListener('click', function (e) {
        e.stopPropagation();
        moveStep(parseInt(this.dataset.stepIdx, 10), -1);
      });
    }
    var downBtns = container.querySelectorAll('.ds-step-down-btn');
    for (var l = 0; l < downBtns.length; l++) {
      downBtns[l].addEventListener('click', function (e) {
        e.stopPropagation();
        moveStep(parseInt(this.dataset.stepIdx, 10), 1);
      });
    }

  }

  function bindTimelineControls() {
    // Bind preview controls in the timeline header (only once)
    var playBtn = document.getElementById('ds-director-play');
    var stopBtn = document.getElementById('ds-director-stop');
    var resetBtn = document.getElementById('ds-director-reset');

    if (playBtn && !playBtn._bound) {
      playBtn._bound = true;
      playBtn.addEventListener('click', function () { previewDirector(); });
    }
    if (stopBtn && !stopBtn._bound) {
      stopBtn._bound = true;
      stopBtn.addEventListener('click', function () { stopPreview(); });
    }
    if (resetBtn && !resetBtn._bound) {
      resetBtn._bound = true;
      resetBtn.addEventListener('click', function () { resetPreview(); });
    }
  }

  // ── Step Editor Modal ──────────────────────────────────────

  function showStepEditor(stepId) {
    if (!_currentKnot) return;

    var scene = window.designerData.getScene(_currentKnot);
    var step = null;
    var isNew = !stepId;

    if (stepId && scene) {
      var steps = scene.director.steps;
      for (var i = 0; i < steps.length; i++) {
        if (steps[i].id === stepId) { step = steps[i]; break; }
      }
    }

    // Get widget list for dropdowns
    var widgets = (scene && scene.widgets) || [];
    var widgetOptions = widgets.map(function (w) {
      return '<option value="' + w.id + '">' + w.type + ' (' + w.id.substring(0, 8) + ')</option>';
    }).join('');

    // Build modal
    var overlay = document.createElement('div');
    overlay.className = 'ds-step-editor-overlay';

    var modal = document.createElement('div');
    modal.className = 'ds-step-editor-modal';

    var html = '<div class="ds-step-editor-header">' +
      '<h3>' + (isNew ? 'Add Step' : 'Edit Step') + '</h3>' +
      '<button class="ds-step-editor-close">&times;</button>' +
      '</div>';

    // Trigger section
    html += '<div class="ds-step-editor-section"><h4>Trigger</h4>';
    html += '<select id="ds-step-trigger-type" class="ds-step-select">';
    TRIGGER_TYPES.forEach(function (t) {
      var selected = step && step.trigger && step.trigger.type === t.id ? ' selected' : '';
      html += '<option value="' + t.id + '"' + selected + '>' + t.label + ' — ' + t.desc + '</option>';
    });
    html += '</select>';

    // Trigger params
    html += '<div id="ds-step-trigger-params">';
    html += renderTriggerParams(step ? step.trigger : { type: 'enter' }, widgetOptions);
    html += '</div>';

    // Condition
    html += '<div class="ds-step-editor-row">' +
      '<label>Condition (variable name, optional):</label>' +
      '<input type="text" id="ds-step-condition" class="ds-step-input" value="' + TSCore.escapeHtml((step && step.condition) || '') + '" placeholder="e.g. found_key">' +
      '</div>';
    html += '</div>';

    // Actions section
    html += '<div class="ds-step-editor-section"><h4>Actions</h4>';
    html += '<div id="ds-step-actions-list">';
    var actions = (step && step.actions) || [];
    actions.forEach(function (action, idx) {
      html += renderActionRow(action, idx, widgetOptions);
    });
    html += '</div>';
    html += '<button id="ds-add-action-btn" class="ds-add-step-btn">+ Action</button>';
    html += '</div>';

    // Save/Cancel
    html += '<div class="ds-step-editor-footer">' +
      '<button id="ds-step-save" class="btn btn-primary btn-small">Save</button>' +
      '<button id="ds-step-cancel" class="btn btn-small">Cancel</button>' +
      '</div>';

    modal.innerHTML = html;
    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    // Bind modal events
    var triggerSelect = modal.querySelector('#ds-step-trigger-type');
    triggerSelect.addEventListener('change', function () {
      var paramsDiv = modal.querySelector('#ds-step-trigger-params');
      paramsDiv.innerHTML = renderTriggerParams({ type: this.value }, widgetOptions);
    });

    modal.querySelector('#ds-add-action-btn').addEventListener('click', function () {
      var list = modal.querySelector('#ds-step-actions-list');
      var idx = list.children.length;
      var div = document.createElement('div');
      div.innerHTML = renderActionRow({ type: 'show', widgetId: '', durationMs: 300, transition: 'fade' }, idx, widgetOptions);
      list.appendChild(div.firstChild);
    });

    modal.querySelector('.ds-step-editor-close').addEventListener('click', function () { overlay.remove(); });
    modal.querySelector('#ds-step-cancel').addEventListener('click', function () { overlay.remove(); });

    modal.querySelector('#ds-step-save').addEventListener('click', function () {
      saveStepFromEditor(modal, stepId);
      overlay.remove();
    });
  }

  // ── Trigger Params Renderer ────────────────────────────────

  function renderTriggerParams(trigger, widgetOptions) {
    var type = trigger.type || 'enter';
    var html = '';

    if (type === 'auto') {
      html += '<div class="ds-step-editor-row"><label>Delay (ms):</label>' +
        '<input type="number" class="ds-step-input ds-trigger-param" data-param="delayMs" value="' + (trigger.delayMs || 500) + '" min="0" step="100"></div>';
    } else if (type === 'click') {
      var clickWopts = trigger.widgetId ? widgetOptions.replace(
        'value="' + trigger.widgetId + '"',
        'value="' + trigger.widgetId + '" selected'
      ) : widgetOptions;
      html += '<div class="ds-step-editor-row"><label>Widget:</label>' +
        '<select class="ds-step-select ds-trigger-param" data-param="widgetId">' +
        '<option value="">— Select Widget —</option>' + clickWopts + '</select></div>';
    } else if (type === 'choice') {
      html += '<div class="ds-step-editor-row"><label>Choice Index:</label>' +
        '<input type="number" class="ds-step-input ds-trigger-param" data-param="choiceIndex" value="' + (trigger.choiceIndex || 0) + '" min="0"></div>';
    } else if (type === 'variable') {
      html += '<div class="ds-step-editor-row"><label>Variable:</label>' +
        '<input type="text" class="ds-step-input ds-trigger-param" data-param="name" value="' + TSCore.escapeHtml(trigger.name || '') + '"></div>';
      html += '<div class="ds-step-editor-row"><label>Operator:</label>' +
        '<select class="ds-step-select ds-trigger-param" data-param="op">' +
        ['==', '!=', '>', '<', '>=', '<='].map(function (op) {
          return '<option' + (trigger.op === op ? ' selected' : '') + '>' + op + '</option>';
        }).join('') + '</select></div>';
      html += '<div class="ds-step-editor-row"><label>Value:</label>' +
        '<input type="text" class="ds-step-input ds-trigger-param" data-param="value" value="' + TSCore.escapeHtml(String(trigger.value || '')) + '"></div>';
    } else if (type === 'media-end') {
      var mediaWopts = trigger.widgetId ? widgetOptions.replace(
        'value="' + trigger.widgetId + '"',
        'value="' + trigger.widgetId + '" selected'
      ) : widgetOptions;
      html += '<div class="ds-step-editor-row"><label>Media Widget:</label>' +
        '<select class="ds-step-select ds-trigger-param" data-param="widgetId">' +
        '<option value="">— Select Widget —</option>' + mediaWopts + '</select></div>';
    } else if (type === 'after-step') {
      html += '<div class="ds-step-editor-row"><label>After Step ID:</label>' +
        '<input type="text" class="ds-step-input ds-trigger-param" data-param="stepId" value="' + TSCore.escapeHtml(trigger.stepId || '') + '"></div>';
    }

    return html;
  }

  // ── Action Row Renderer ────────────────────────────────────

  function renderActionRow(action, idx, widgetOptions) {
    var type = action.type || 'show';

    var html = '<div class="ds-action-row" data-action-idx="' + idx + '">';
    html += '<select class="ds-step-select ds-action-type" data-idx="' + idx + '">';
    ACTION_TYPES.forEach(function (a) {
      html += '<option value="' + a.id + '"' + (type === a.id ? ' selected' : '') + '>' + a.label + '</option>';
    });
    html += '</select>';

    // Common: widget target — mark saved widgetId as selected
    if (['show', 'hide', 'move', 'set-style', 'shake', 'typewriter', 'play-media', 'pause-media'].indexOf(type) !== -1) {
      var selectedWid = action.widgetId || '';
      var wopts = selectedWid ? widgetOptions.replace(
        'value="' + selectedWid + '"',
        'value="' + selectedWid + '" selected'
      ) : widgetOptions;
      html += '<select class="ds-step-select ds-action-param" data-idx="' + idx + '" data-param="widgetId">' +
        '<option value="">— Widget —</option>' + wopts + '</select>';
    }

    // Duration
    if (['show', 'hide', 'move', 'set-style', 'shake', 'set-background', 'wait'].indexOf(type) !== -1) {
      html += '<input type="number" class="ds-step-input ds-action-param" data-idx="' + idx + '" data-param="durationMs" value="' + (action.durationMs || 300) + '" min="0" step="50" placeholder="ms">';
    }

    // Transition
    if (['show', 'hide', 'set-background'].indexOf(type) !== -1) {
      html += '<select class="ds-step-select ds-action-param" data-idx="' + idx + '" data-param="transition">' +
        ['fade', 'slide-up', 'none'].map(function (t) {
          return '<option value="' + t + '"' + (action.transition === t ? ' selected' : '') + '>' + t + '</option>';
        }).join('') + '</select>';
    }

    // Typewriter speed
    if (type === 'typewriter') {
      html += '<input type="number" class="ds-step-input ds-action-param" data-idx="' + idx + '" data-param="speedMs" value="' + (action.speedMs || 30) + '" min="5" step="5" placeholder="speed ms">';
    }

    // Background
    if (type === 'set-background') {
      html += '<input type="text" class="ds-step-input ds-action-param" data-idx="' + idx + '" data-param="background" value="' + TSCore.escapeHtml(action.background || '') + '" placeholder="color or #asset:id">';
    }

    // Emit
    if (type === 'emit') {
      html += '<input type="text" class="ds-step-input ds-action-param" data-idx="' + idx + '" data-param="event" value="' + TSCore.escapeHtml(action.event || '') + '" placeholder="event name">';
    }

    // Remove button
    html += '<button class="ds-action-remove" data-idx="' + idx + '" title="Remove">&times;</button>';
    html += '</div>';

    return html;
  }

  // ── Save Step from Editor ──────────────────────────────────

  function saveStepFromEditor(modal, existingStepId) {
    if (!_currentKnot) return;

    // Read trigger
    var triggerType = modal.querySelector('#ds-step-trigger-type').value;
    var trigger = { type: triggerType };
    var triggerParams = modal.querySelectorAll('.ds-trigger-param');
    for (var i = 0; i < triggerParams.length; i++) {
      var param = triggerParams[i].dataset.param;
      var val = triggerParams[i].value;
      if (triggerParams[i].type === 'number') val = parseFloat(val) || 0;
      trigger[param] = val;
    }

    // Read condition
    var condition = modal.querySelector('#ds-step-condition').value.trim() || null;

    // Read actions
    var actionRows = modal.querySelectorAll('.ds-action-row');
    var actions = [];
    for (var j = 0; j < actionRows.length; j++) {
      var typeSelect = actionRows[j].querySelector('.ds-action-type');
      var action = { type: typeSelect ? typeSelect.value : 'show' };
      var params = actionRows[j].querySelectorAll('.ds-action-param');
      for (var k = 0; k < params.length; k++) {
        var p = params[k].dataset.param;
        var v = params[k].value;
        if (params[k].type === 'number') v = parseFloat(v) || 0;
        action[p] = v;
      }
      actions.push(action);
    }

    if (existingStepId) {
      window.designerData.updateStep(_currentKnot, existingStepId, {
        trigger: trigger,
        actions: actions,
        condition: condition
      });
    } else {
      var step = window.designerData.createStep(trigger, actions);
      step.condition = condition;
      window.designerData.addStep(_currentKnot, step);
    }

    // Refresh
    refreshDirectorPanel();
  }

  // ── Step Operations ────────────────────────────────────────

  function deleteStep(stepId) {
    if (!_currentKnot) return;
    window.designerData.removeStep(_currentKnot, stepId);
    refreshDirectorPanel();
  }

  function moveStep(fromIdx, direction) {
    if (!_currentKnot) return;
    var scene = window.designerData.getScene(_currentKnot);
    if (!scene || !scene.director) return;

    var steps = scene.director.steps;
    var toIdx = fromIdx + direction;
    if (toIdx < 0 || toIdx >= steps.length) return;

    var ids = steps.map(function (s) { return s.id; });
    var temp = ids[fromIdx];
    ids[fromIdx] = ids[toIdx];
    ids[toIdx] = temp;

    window.designerData.reorderSteps(_currentKnot, ids);
    refreshDirectorPanel();
  }

  // ── Preview Controls ───────────────────────────────────────

  function previewDirector() {
    if (!_currentKnot) return;
    _previewPlaying = true;

    var playBtn = document.getElementById('ds-director-play');
    var stopBtn = document.getElementById('ds-director-stop');
    if (playBtn) playBtn.style.display = 'none';
    if (stopBtn) stopBtn.style.display = '';

    // Re-render the scene then execute director
    if (window.designerPanel) {
      window.designerPanel.refreshPreview();
    }

    // Execute director after a brief delay for render
    setTimeout(function () {
      var scene = window.designerData.getScene(_currentKnot);
      var canvas = document.getElementById('designer-canvas');
      if (scene && scene.director && canvas) {
        window.designerRenderer.stopDirector();
        var sceneEl = canvas.classList.contains('ds-scene-container') ? canvas : canvas.querySelector('.ds-scene-container');
        if (sceneEl && window.designerRenderer.getStory()) {
          window.designerRenderer.executeDirectorPreview(scene.director, sceneEl, function (stepId) {
            highlightStep(stepId);
          });
        }
      }
    }, 100);
  }

  function stopPreview() {
    _previewPlaying = false;
    window.designerRenderer.stopDirector();
    _previewTimers.forEach(function (t) { clearTimeout(t); });
    _previewTimers = [];
    _activeStepId = null;

    var playBtn = document.getElementById('ds-director-play');
    var stopBtn = document.getElementById('ds-director-stop');
    if (playBtn) playBtn.style.display = '';
    if (stopBtn) stopBtn.style.display = 'none';

    refreshDirectorPanel();
  }

  function resetPreview() {
    stopPreview();
    if (window.designerPanel) {
      window.designerPanel.refreshPreview();
    }
  }

  function highlightStep(stepId) {
    _activeStepId = stepId;
    var items = document.querySelectorAll('.ds-step-item');
    for (var i = 0; i < items.length; i++) {
      items[i].classList.toggle('ds-step-active', items[i].dataset.stepId === stepId);
    }
  }

  // ── Label Helpers ──────────────────────────────────────────

  function getTriggerLabel(trigger) {
    if (!trigger) return 'On Enter';
    switch (trigger.type) {
      case 'enter': return 'On Enter';
      case 'auto': return 'After ' + (trigger.delayMs || 0) + 'ms';
      case 'click': return 'On Click ' + (trigger.widgetId || '?').substring(0, 8);
      case 'choice': return 'On Choice #' + (trigger.choiceIndex || 0);
      case 'variable': return (trigger.name || '?') + ' ' + (trigger.op || '==') + ' ' + (trigger.value || '?');
      case 'media-end': return 'Media End';
      case 'after-step': return 'After ' + (trigger.stepId || '?').substring(0, 8);
      default: return trigger.type;
    }
  }

  function getActionLabel(action) {
    if (!action) return '?';
    var label = action.type;
    if (action.widgetId) label += ' ' + action.widgetId.substring(0, 8);
    if (action.durationMs) label += ' ' + action.durationMs + 'ms';
    if (action.transition && action.transition !== 'fade') label += ' (' + action.transition + ')';
    return label;
  }

  // ── Refresh ────────────────────────────────────────────────

  function refreshDirectorPanel() {
    var directorTab = document.getElementById('ds-director-tab-content');
    if (directorTab && _currentKnot) {
      renderStepList(directorTab, _currentKnot);
    }
  }

  // ── Public API ─────────────────────────────────────────────

  window.designerDirector = {
    renderStepList: renderStepList,
    refreshDirectorPanel: refreshDirectorPanel,
    previewDirector: previewDirector,
    stopPreview: stopPreview,
    resetPreview: resetPreview,
    TRIGGER_TYPES: TRIGGER_TYPES,
    ACTION_TYPES: ACTION_TYPES
  };

  console.log('[TellStory] designer-director.js loaded');
})();
