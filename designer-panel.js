/* ============================================================
   TellStory Designer — Panel Orchestrator
   Mode switch, template picker, widget property inspector,
   playback controls, and tab management.
   Exposes: window.designerPanel
   ============================================================ */
(function () {
  'use strict';

  var state = window.TSCore.state;
  var dom = {};
  var _currentKnot = null;
  var _isPlaying = false;

  // ── Initialization ─────────────────────────────────────────

  function init() {
    cacheDom();
    bindEvents();
    console.log('[TellStory] designer-panel.js initialized');
  }

  function cacheDom() {
    dom.designerToggle = document.getElementById('designer-toggle-btn');
    dom.designerContainer = document.getElementById('designer-container');
    dom.designerCanvas = document.getElementById('designer-canvas');
    dom.designerToolbar = document.getElementById('designer-toolbar');
    dom.designerRightPanel = document.getElementById('designer-right-panel');
    dom.templatePicker = document.getElementById('designer-template-picker');
    dom.widgetPanel = document.getElementById('designer-widget-panel');
    dom.playBtn = document.getElementById('designer-play-btn');
    dom.stopBtn = document.getElementById('designer-stop-btn');
    dom.sceneLabel = document.getElementById('designer-scene-label');
  }

  function bindEvents() {
    // Designer mode toggle
    if (dom.designerToggle) {
      dom.designerToggle.addEventListener('click', function () {
        toggleDesignerMode();
      });
    }

    // Template picker
    if (dom.templatePicker) {
      dom.templatePicker.addEventListener('change', function () {
        applySelectedTemplate();
      });
    }

    // Play/Stop buttons
    if (dom.playBtn) {
      dom.playBtn.addEventListener('click', function () {
        startPlayback();
      });
    }
    if (dom.stopBtn) {
      dom.stopBtn.addEventListener('click', function () {
        stopPlayback();
      });
    }

    // Listen for knot selection
    TSCore.on('knot:selected', function (data) {
      if (state.designerMode && data && data.name) {
        loadKnotScene(data.name);
      }
    });

    // Listen for story load
    TSCore.on('scene:loaded', function () {
      if (state.designerMode && _currentKnot) {
        loadKnotScene(_currentKnot);
      }
    });

    // Listen for scene changes
    TSCore.on('scene:changed', function (data) {
      if (state.designerMode && data && data.knotName === _currentKnot) {
        refreshPreview();
      }
    });
  }

  // ── Mode Toggle ────────────────────────────────────────────

  function toggleDesignerMode() {
    state.designerMode = !state.designerMode;
    var appLayout = document.getElementById('app-layout') || document.body;

    if (state.designerMode) {
      appLayout.classList.add('designer-mode');
      if (dom.designerToggle) {
        dom.designerToggle.classList.add('active');
        dom.designerToggle.title = 'Switch to Editor';
      }
      populateTemplatePicker();
      // Load scene for currently selected knot
      if (state.selectedKnot) {
        loadKnotScene(state.selectedKnot);
      } else {
        showEmptyState();
      }
    } else {
      appLayout.classList.remove('designer-mode');
      if (dom.designerToggle) {
        dom.designerToggle.classList.remove('active');
        dom.designerToggle.title = 'Switch to Designer';
      }
      stopPlayback();
    }

    TSCore.emit('designer:mode-changed', { mode: state.designerMode ? 'designer' : 'editor' });
  }

  // ── Template Picker ────────────────────────────────────────

  function populateTemplatePicker() {
    if (!dom.templatePicker || !window.designerTemplates) return;

    var templates = window.designerTemplates.getTemplateList();
    dom.templatePicker.innerHTML = '<option value="">— Select Template —</option>';

    templates.forEach(function (t) {
      var opt = document.createElement('option');
      opt.value = t.id;
      opt.textContent = t.name + ' — ' + t.description;
      dom.templatePicker.appendChild(opt);
    });
  }

  function applySelectedTemplate() {
    if (!dom.templatePicker || !_currentKnot) return;
    var templateId = dom.templatePicker.value;
    if (!templateId) return;

    // Set as default template for all knots without a specific scene
    var sf = window.designerData.getSceneFile();
    sf.defaultTemplate = templateId;

    window.designerTemplates.applyTemplate(_currentKnot, templateId);
    loadKnotScene(_currentKnot);
  }

  // ── Scene Loading ──────────────────────────────────────────

  function loadKnotScene(knotName) {
    _currentKnot = knotName;

    if (dom.sceneLabel) {
      var displayName = knotName;
      if (state.parsedData && state.parsedData.knots && state.parsedData.knots[knotName]) {
        displayName = TSCore.getKnotMeta(state.parsedData.knots[knotName], 'DISPLAY_NAME') || knotName;
      }
      dom.sceneLabel.textContent = displayName;
    }

    // Update template picker to show current template
    var scene = window.designerData && window.designerData.getScene(knotName);
    if (dom.templatePicker) {
      dom.templatePicker.value = scene ? scene.template : '';
    }

    // Update widget list
    updateWidgetPanel(scene);

    // Render preview
    refreshPreview();
  }

  function refreshPreview() {
    if (!dom.designerCanvas || !_currentKnot) return;

    if (_isPlaying) return; // don't interfere with playback

    window.designerRenderer.previewKnot(dom.designerCanvas, _currentKnot, {
      editMode: true,
      onChoiceMade: function (idx, text) {
        // In edit mode, choices reload the same knot
        loadKnotScene(_currentKnot);
      }
    });
  }

  function showEmptyState() {
    if (!dom.designerCanvas) return;
    dom.designerCanvas.innerHTML = '<div class="ds-empty-state">' +
      '<div class="ds-empty-icon">&#127912;</div>' +
      '<h3>Scene Designer</h3>' +
      '<p>Select a knot from the left panel to design its scene.</p>' +
      '<p>Choose a template to get started, or create a blank canvas.</p>' +
      '</div>';
  }

  // ── Widget Panel ───────────────────────────────────────────

  function updateWidgetPanel(scene) {
    if (!dom.widgetPanel) return;

    if (!scene || !scene.widgets || scene.widgets.length === 0) {
      dom.widgetPanel.innerHTML = '<div class="ds-widget-empty">' +
        '<p>No widgets. Apply a template or add widgets manually.</p>' +
        '<button class="ds-add-widget-btn" id="ds-add-widget-btn">+ Add Widget</button>' +
        '</div>';
      bindAddWidgetButton();
      return;
    }

    var html = '<div class="ds-widget-list">';
    html += '<div class="ds-widget-list-header">' +
      '<span>Widgets (' + scene.widgets.length + ')</span>' +
      '<button class="ds-add-widget-btn" id="ds-add-widget-btn" title="Add Widget">+</button>' +
      '</div>';

    scene.widgets.forEach(function (w) {
      var typeIcon = getWidgetTypeIcon(w.type);
      var bindingLabel = getBindingLabel(w);
      html += '<div class="ds-widget-list-item' + (state.selectedWidget === w.id ? ' selected' : '') + '" data-widget-id="' + w.id + '">' +
        '<span class="ds-widget-icon">' + typeIcon + '</span>' +
        '<span class="ds-widget-name">' + w.type + '</span>' +
        '<span class="ds-widget-binding">' + TSCore.escapeHtml(bindingLabel) + '</span>' +
        '<span class="ds-widget-visibility">' + (w.visible ? '&#128065;' : '&#128064;') + '</span>' +
        '</div>';
    });

    html += '</div>';
    dom.widgetPanel.innerHTML = html;

    // Bind click handlers
    var items = dom.widgetPanel.querySelectorAll('.ds-widget-list-item');
    for (var i = 0; i < items.length; i++) {
      items[i].addEventListener('click', function () {
        var widgetId = this.dataset.widgetId;
        selectWidget(widgetId);
      });
    }

    bindAddWidgetButton();
  }

  function bindAddWidgetButton() {
    var btn = document.getElementById('ds-add-widget-btn');
    if (btn) {
      btn.addEventListener('click', function () {
        showAddWidgetMenu();
      });
    }
  }

  function selectWidget(widgetId) {
    state.selectedWidget = widgetId;
    window.designerRenderer.highlightWidget(widgetId);

    // Update list selection
    var items = dom.widgetPanel ? dom.widgetPanel.querySelectorAll('.ds-widget-list-item') : [];
    for (var i = 0; i < items.length; i++) {
      items[i].classList.toggle('selected', items[i].dataset.widgetId === widgetId);
    }

    TSCore.emit('scene:widget-selected', { widgetId: widgetId });
  }

  function getWidgetTypeIcon(type) {
    var icons = {
      'narration': '&#128172;',    // speech bubble
      'choices': '&#9776;',        // menu
      'sprite': '&#128100;',       // person
      'image': '&#128247;',        // camera
      'hotspot': '&#128307;',      // target
      'textbox': '&#84;',          // T
      'variable-display': '&#35;', // #
      'media': '&#9654;',          // play
      'panel': '&#9638;'           // square
    };
    return icons[type] || '&#9632;';
  }

  function getBindingLabel(widget) {
    if (!widget.binding) return 'unbound';
    var b = widget.binding;
    if (b.source === 'passage') {
      if (b.paragraphIndex !== undefined) return 'P' + b.paragraphIndex;
      return 'passage';
    }
    if (b.source === 'choices') return 'choices';
    if (b.source === 'character') return b.characterKey || 'character';
    if (b.source === 'variable') return b.variableName || 'var';
    if (b.source === 'choice') return 'choice #' + (b.choiceIndex || 0);
    return b.source || 'bound';
  }

  // ── Add Widget Menu ────────────────────────────────────────

  function showAddWidgetMenu() {
    if (!_currentKnot) return;

    // Ensure scene exists
    var scene = window.designerData.getScene(_currentKnot);
    if (!scene) {
      scene = window.designerData.createDefaultScene(_currentKnot, 'blank');
    }

    var types = ['narration', 'choices', 'sprite', 'image', 'hotspot', 'textbox', 'variable-display', 'media', 'panel'];

    // Show a simple prompt-based widget selector for Phase 1
    // Phase 2 will replace this with a proper dropdown palette
    var typeStr = types.join(', ');
    var chosen = prompt('Widget type to add:\n' + typeStr);
    if (!chosen || types.indexOf(chosen.trim().toLowerCase()) === -1) return;

    var widgetType = chosen.trim().toLowerCase();
    var defaults = getWidgetDefaults(widgetType);
    var widget = window.designerData.createWidget(widgetType, defaults);
    window.designerData.addWidget(_currentKnot, widget);

    updateWidgetPanel(window.designerData.getScene(_currentKnot));
    refreshPreview();
  }

  function getWidgetDefaults(type) {
    var defaults = {
      'narration': { rect: { x: 5, y: 70, w: 90, h: 25 }, binding: { source: 'passage', paragraphRange: [0, -1] }, style: { backgroundColor: 'rgba(10,10,30,0.85)', color: '#e0e0e0', padding: 16, borderRadius: 8 } },
      'choices': { rect: { x: 25, y: 30, w: 50, h: 40 }, binding: { source: 'choices' }, props: { layout: 'vertical', buttonStyle: { backgroundColor: 'rgba(22,33,62,0.9)', borderRadius: 6, border: '1px solid rgba(74,144,217,0.4)', padding: 12, color: '#e0e0e0' } } },
      'sprite': { rect: { x: 10, y: 10, w: 20, h: 60 }, binding: { source: 'character', characterKey: null } },
      'image': { rect: { x: 0, y: 0, w: 100, h: 100 }, zIndex: 0 },
      'hotspot': { rect: { x: 20, y: 20, w: 20, h: 20 }, binding: { source: 'choice', choiceIndex: 0 }, style: { backgroundColor: 'rgba(74,144,217,0.15)', border: '1px dashed rgba(74,144,217,0.4)' } },
      'textbox': { rect: { x: 10, y: 10, w: 30, h: 10 }, style: { backgroundColor: 'rgba(10,10,30,0.8)', color: '#e0e0e0', padding: 8, borderRadius: 4 }, props: { text: 'Text here' } },
      'variable-display': { rect: { x: 80, y: 5, w: 15, h: 5 }, binding: { source: 'variable', variableName: '' }, style: { color: '#FFD700', fontSize: 14 } },
      'media': { rect: { x: 10, y: 10, w: 40, h: 30 }, props: { controls: true } },
      'panel': { rect: { x: 5, y: 5, w: 45, h: 45 }, style: { backgroundColor: '#0f1628', border: '2px solid #2a2a4a', borderRadius: 4 } }
    };
    return defaults[type] || {};
  }

  // ── Playback ───────────────────────────────────────────────

  function startPlayback() {
    if (!dom.designerCanvas || !state.rawSource) return;

    _isPlaying = true;
    if (dom.playBtn) dom.playBtn.style.display = 'none';
    if (dom.stopBtn) dom.stopBtn.style.display = '';

    var sceneData = window.designerData ? window.designerData.getSceneFile() : null;

    window.designerRenderer.startGame(dom.designerCanvas, state.rawSource, sceneData, {
      onChoiceMade: function (idx, text) {
        // Update knot label during playback
        var current = window.designerRenderer.getCurrentKnot();
        if (current && dom.sceneLabel) {
          dom.sceneLabel.textContent = current + ' (playing)';
        }
      }
    });
  }

  function stopPlayback() {
    _isPlaying = false;
    window.designerRenderer.stopDirector();
    if (dom.playBtn) dom.playBtn.style.display = '';
    if (dom.stopBtn) dom.stopBtn.style.display = 'none';

    if (_currentKnot) {
      loadKnotScene(_currentKnot);
    } else {
      showEmptyState();
    }
  }

  // ── Public API ─────────────────────────────────────────────

  window.designerPanel = {
    init: init,
    toggleDesignerMode: toggleDesignerMode,
    loadKnotScene: loadKnotScene,
    refreshPreview: refreshPreview,
    startPlayback: startPlayback,
    stopPlayback: stopPlayback,
    selectWidget: selectWidget
  };

  console.log('[TellStory] designer-panel.js loaded');
})();
