/* ============================================================
   TellStory Designer — Narrative Shelf
   Shows the current knot's paragraphs, choices, and speaker as
   draggable cards. Drag onto canvas to create bound widgets.
   Status dots show which content is already on the canvas.
   Exposes: window.designerNarrative
   ============================================================ */
(function () {
  'use strict';

  var state = window.TSCore.state;
  var getKnotMeta = window.TSCore.getKnotMeta;
  var escapeHtml = window.TSCore.escapeHtml;

  var _container = null;
  var _currentKnot = null;
  var _paragraphs = [];  // extracted text paragraphs

  // ── Paragraph Extraction ──────────────────────────────────
  // Extract displayable text paragraphs from the parsed knot content
  // (without compiling Ink). Mirrors the logic in estimateInkContent.

  function extractParagraphs(parsedKnot) {
    if (!parsedKnot || !parsedKnot.content) return [];
    var paragraphs = [];
    var content = parsedKnot.content;

    for (var i = 0; i < content.length; i++) {
      var line = (typeof content[i] === 'string' ? content[i] : (content[i].text || '')).trim();
      if (!line) continue;
      if (line.charAt(0) === '~') continue;
      if (line.charAt(0) === '{') continue;
      if (line.indexOf('//') === 0) continue;
      if (line.charAt(0) === '#') continue;
      if (line.charAt(0) === '*' || line.charAt(0) === '+') continue;
      if (line.indexOf('->') === 0) continue;
      if (line.indexOf('<-') === 0) continue;
      paragraphs.push(line);
    }
    return paragraphs;
  }

  // ── Placement Detection ───────────────────────────────────
  // Check which paragraph indices and content types are already
  // bound to widgets in the current scene.

  function getPlacedBindings(knotName) {
    var placed = {
      paragraphs: {},   // index -> true
      allPassage: false, // paragraphRange [0, -1]
      choices: false,
      speaker: false
    };

    if (!window.designerData) return placed;
    var scene = window.designerData.getScene(knotName);
    if (!scene || !scene.widgets) return placed;

    scene.widgets.forEach(function (w) {
      if (!w.binding) return;
      if (w.binding.source === 'passage') {
        if (w.binding.paragraphIndex !== undefined && w.binding.paragraphIndex !== null) {
          placed.paragraphs[w.binding.paragraphIndex] = true;
        }
        if (w.binding.paragraphRange) {
          var start = w.binding.paragraphRange[0] || 0;
          var end = w.binding.paragraphRange[1];
          if (start === 0 && (end === -1 || end === undefined)) {
            placed.allPassage = true;
          }
        }
      }
      if (w.binding.source === 'choices') placed.choices = true;
      if (w.binding.source === 'character') placed.speaker = true;
    });

    return placed;
  }

  // ── Render ────────────────────────────────────────────────

  function render(container, knotName) {
    _container = container;
    _currentKnot = knotName;

    if (!container) return;
    container.innerHTML = '';

    if (!knotName || !state.parsedData || !state.parsedData.knots) {
      container.innerHTML = '<div class="ds-narrative-empty">Select a scene to view its content.</div>';
      return;
    }

    var knot = state.parsedData.knots[knotName];
    if (!knot) {
      container.innerHTML = '<div class="ds-narrative-empty">No content for this scene.</div>';
      return;
    }

    _paragraphs = extractParagraphs(knot);
    var choices = knot.choices || [];
    var speaker = getKnotMeta(knot, 'CHARACTER') || null;
    var placed = getPlacedBindings(knotName);

    var html = '';

    // All-text card
    html += '<div class="ds-narrative-section">';
    html += '<div class="ds-narrative-section-label">Full Passage</div>';
    html += buildCard('all-passage', 'All text (' + _paragraphs.length + ' paragraphs)',
      null, placed.allPassage, 'narration', JSON.stringify({ source: 'passage', paragraphRange: [0, -1] }));
    html += '</div>';

    // Individual paragraphs with split dividers
    if (_paragraphs.length > 0) {
      html += '<div class="ds-narrative-section">';
      html += '<div class="ds-narrative-section-label">Paragraphs</div>';
      for (var p = 0; p < _paragraphs.length; p++) {
        var preview = _paragraphs[p].length > 80 ? _paragraphs[p].substring(0, 80) + '...' : _paragraphs[p];
        html += buildCard('para-' + p, preview, 'P' + (p + 1),
          placed.paragraphs[p] || placed.allPassage, 'narration',
          JSON.stringify({ source: 'passage', paragraphIndex: p }));
        // Split divider between paragraphs (need 2+ paragraphs, show between them)
        if (_paragraphs.length > 1 && p < _paragraphs.length - 1) {
          html += '<div class="ds-narrative-split-divider" data-split-at="' + (p + 1) + '" title="Split scene here — content below moves to a new scene">';
          html += '<span class="ds-narrative-split-line"></span>';
          html += '<button class="ds-narrative-split-btn">&#9986; Split Here</button>';
          html += '<span class="ds-narrative-split-line"></span>';
          html += '</div>';
        }
      }
      html += '</div>';
    }

    // Choices
    if (choices.length > 0) {
      html += '<div class="ds-narrative-section">';
      html += '<div class="ds-narrative-section-label">Choices</div>';
      html += buildCard('choices-all', choices.length + ' choice' + (choices.length > 1 ? 's' : ''),
        null, placed.choices, 'choices', JSON.stringify({ source: 'choices' }));
      for (var c = 0; c < choices.length; c++) {
        var choice = choices[c];
        var cText = choice.text || ('Choice ' + (c + 1));
        if (cText.length > 60) cText = cText.substring(0, 60) + '...';
        html += buildCard('choice-' + c, cText, 'C' + (c + 1),
          false, 'button', JSON.stringify({ source: 'choice', choiceIndex: c }));
        // Show target info and create-target button if missing
        var hasTarget = choice.target && state.parsedData.knots[choice.target];
        if (!hasTarget) {
          html += '<div class="ds-narrative-choice-target" data-choice-index="' + c + '">';
          html += '<button class="ds-narrative-create-target-btn" title="Create target scene for this choice">+ Create Target Scene</button>';
          html += '</div>';
        } else {
          html += '<div class="ds-narrative-choice-target ds-narrative-choice-target-exists" data-choice-index="' + c + '">';
          html += '<span class="ds-narrative-target-label">&rarr; ' + escapeHtml(choice.target) + '</span>';
          html += '</div>';
        }
      }
      html += '</div>';
    }

    // Speaker
    if (speaker) {
      html += '<div class="ds-narrative-section">';
      html += '<div class="ds-narrative-section-label">Speaker</div>';
      html += buildCard('speaker', speaker, null, placed.speaker, 'textbox',
        JSON.stringify({ source: 'character', characterKey: speaker.toLowerCase() }));
      html += '</div>';
    }

    container.innerHTML = html;

    // Bind drag events
    var cards = container.querySelectorAll('.ds-narrative-card');
    for (var i = 0; i < cards.length; i++) {
      bindDrag(cards[i]);
    }

    // Bind click-to-add
    var addBtns = container.querySelectorAll('.ds-narrative-add-btn');
    for (var a = 0; a < addBtns.length; a++) {
      addBtns[a].addEventListener('click', function (e) {
        e.stopPropagation();
        var card = this.closest('.ds-narrative-card');
        if (card) addWidgetFromCard(card);
      });
    }

    // Bind split-here buttons
    var splitBtns = container.querySelectorAll('.ds-narrative-split-btn');
    for (var sb = 0; sb < splitBtns.length; sb++) {
      splitBtns[sb].addEventListener('click', function (e) {
        e.stopPropagation();
        var divider = this.closest('.ds-narrative-split-divider');
        if (!divider) return;
        var splitAt = parseInt(divider.dataset.splitAt, 10);
        if (isNaN(splitAt) || !_currentKnot) return;
        if (!window.editor || !window.editor.splitKnot) return;
        if (!confirm('Split "' + _currentKnot + '" after paragraph ' + splitAt + '?\n\nParagraphs ' + (splitAt + 1) + '+ and all choices will move to a new scene.')) return;

        // Capture scene state before split for undo
        var splitFromKnot = _currentKnot;
        var beforeSceneJSON = window.designerData ? JSON.stringify(window.designerData.getSceneFile().scenes || {}) : '{}';

        if (window.designerPanel) window.designerPanel.suppressNextStoryEdited();
        var newKnot = window.editor.splitKnot(_currentKnot, splitAt);
        if (newKnot) {
          // Only generate scene for the NEW knot — preserve source knot's existing layout
          if (window.designerSceneGen && window.designerData) {
            var scene2 = window.designerSceneGen.generateScene(newKnot);
            if (scene2) window.designerData.setScene(newKnot, scene2);
          }

          // Capture scene state after split for redo
          var afterSceneJSON = window.designerData ? JSON.stringify(window.designerData.getSceneFile().scenes || {}) : '{}';

          // Push a combined undo entry: editor.undo() reverses Ink, scene restore reverses designer data
          if (window.designerHistory) {
            window.designerHistory.push('Split "' + splitFromKnot + '"',
              function () {
                // Undo: reverse the Ink source change via editor undo, then restore scenes
                if (window.designerPanel) window.designerPanel.suppressNextStoryEdited();
                window.editor.undo();
                var sf = window.designerData.getSceneFile();
                sf.scenes = JSON.parse(beforeSceneJSON);
                window.designerData.save();
              },
              function () {
                // Redo: re-apply via editor redo, then restore scenes
                if (window.designerPanel) window.designerPanel.suppressNextStoryEdited();
                window.editor.redo();
                var sf = window.designerData.getSceneFile();
                sf.scenes = JSON.parse(afterSceneJSON);
                window.designerData.save();
              }
            );
          }

          // Refresh strip, narrative shelf, and preview
          if (window.designerSceneStrip) window.designerSceneStrip.render();
          render(_container, _currentKnot);
          if (window.designerPanel) window.designerPanel.refreshPreview();
          if (window.editor.showToast) window.editor.showToast('Split into "' + _currentKnot + '" and "' + newKnot + '"');
        }
      });
    }

    // Bind create-target buttons
    var createTargetBtns = container.querySelectorAll('.ds-narrative-create-target-btn');
    for (var ct = 0; ct < createTargetBtns.length; ct++) {
      createTargetBtns[ct].addEventListener('click', function (e) {
        e.stopPropagation();
        var targetDiv = this.closest('.ds-narrative-choice-target');
        if (!targetDiv) return;
        var choiceIdx = parseInt(targetDiv.dataset.choiceIndex, 10);
        if (isNaN(choiceIdx) || !_currentKnot) return;
        if (!window.editor || !window.editor.createChoiceTarget) return;
        if (window.designerPanel) window.designerPanel.suppressNextStoryEdited();
        var targetName = window.editor.createChoiceTarget(_currentKnot, choiceIdx);
        if (targetName) {
          // Auto-generate scene for the new target
          if (window.designerSceneGen && window.designerData) {
            var scene = window.designerSceneGen.generateScene(targetName);
            if (scene) window.designerData.setScene(targetName, scene);
          }
          // Regenerate current scene (choices may have updated)
          if (window.designerSceneGen && window.designerData) {
            var currentScene = window.designerSceneGen.generateScene(_currentKnot);
            if (currentScene) window.designerData.applyGeneration(_currentKnot, currentScene);
          }
          if (window.designerSceneStrip) window.designerSceneStrip.render();
          if (window.designerPanel) window.designerPanel.loadKnotScene(_currentKnot);
          if (window.editor.showToast) window.editor.showToast('Created target "' + targetName + '"');
        }
      });
    }
  }

  function buildCard(id, text, badge, isPlaced, widgetType, bindingJson) {
    var statusClass = isPlaced ? 'ds-narrative-placed' : 'ds-narrative-unplaced';
    var statusDot = isPlaced ? '&#9679;' : '&#9675;';
    var statusTitle = isPlaced ? 'On canvas' : 'Not placed';

    return '<div class="ds-narrative-card ' + statusClass + '" draggable="true" ' +
      'data-narrative-id="' + escapeHtml(id) + '" ' +
      'data-widget-type="' + escapeHtml(widgetType) + '" ' +
      'data-binding="' + escapeHtml(bindingJson) + '">' +
      '<span class="ds-narrative-status" title="' + statusTitle + '">' + statusDot + '</span>' +
      (badge ? '<span class="ds-narrative-badge">' + escapeHtml(badge) + '</span>' : '') +
      '<span class="ds-narrative-text">' + escapeHtml(text) + '</span>' +
      '<button class="ds-narrative-add-btn" title="Add to canvas">+</button>' +
      '</div>';
  }

  // ── Drag Handling ─────────────────────────────────────────

  function bindDrag(card) {
    card.addEventListener('dragstart', function (e) {
      var data = {
        source: 'narrative-shelf',
        widgetType: card.dataset.widgetType,
        binding: card.dataset.binding,
        narrativeId: card.dataset.narrativeId
      };
      e.dataTransfer.setData('text/plain', JSON.stringify(data));
      e.dataTransfer.effectAllowed = 'copy';
      card.classList.add('ds-narrative-dragging');
    });

    card.addEventListener('dragend', function () {
      card.classList.remove('ds-narrative-dragging');
    });
  }

  // ── Canvas Drop Handler ───────────────────────────────────
  // Called by designer-canvas or designer-panel when a narrative
  // card is dropped onto the canvas.

  function handleCanvasDrop(dropData, dropRect) {
    if (!dropData || dropData.source !== 'narrative-shelf') return false;
    if (!_currentKnot) return false;

    var widgetType = dropData.widgetType;
    var binding = null;
    try { binding = JSON.parse(dropData.binding); } catch (e) { return false; }

    addNarrativeWidget(widgetType, binding, dropRect);

    if (_container) render(_container, _currentKnot);
    return true;
  }

  // ── Click-to-Add ──────────────────────────────────────────

  function addWidgetFromCard(card) {
    if (!_currentKnot) return;

    var widgetType = card.dataset.widgetType;
    var binding = null;
    try { binding = JSON.parse(card.dataset.binding); } catch (e) { return; }

    addNarrativeWidget(widgetType, binding, null);

    if (_container) render(_container, _currentKnot);
    if (window.designerPanel && window.designerPanel.refreshPreview) {
      window.designerPanel.refreshPreview();
    }
  }

  /**
   * Create a widget with a specific binding, replacing the default binding
   * entirely (not merging). This ensures paragraphIndex doesn't get merged
   * with the default paragraphRange.
   */
  function addNarrativeWidget(widgetType, binding, dropRect) {
    if (!_currentKnot || !window.designerData) return;

    var scene = window.designerData.getScene(_currentKnot);
    if (!scene) {
      scene = window.designerData.createDefaultScene(_currentKnot, 'blank');
    }

    // Get defaults but override the binding completely
    var defaults = (window.designerPanel && window.designerPanel.getWidgetDefaults)
      ? window.designerPanel.getWidgetDefaults(widgetType)
      : {};
    defaults.binding = binding;

    if (dropRect) {
      defaults.rect = defaults.rect || {};
      defaults.rect.x = dropRect.x;
      defaults.rect.y = dropRect.y;
    }

    // Set z-index above existing
    var maxZ = 0;
    if (scene.widgets) {
      for (var i = 0; i < scene.widgets.length; i++) {
        if ((scene.widgets[i].zIndex || 0) > maxZ) maxZ = scene.widgets[i].zIndex || 0;
      }
    }
    defaults.zIndex = maxZ + 1;

    var widget = window.designerData.createWidget(widgetType, defaults);
    // Force-replace the binding (createWidget uses mergeDeep which could
    // leave stale keys from the default binding like paragraphRange)
    widget.binding = binding;

    window.designerData.addWidget(_currentKnot, widget);

    if (window.designerHistory) {
      window.designerHistory.pushWidgetAdd(_currentKnot, widget);
    }

    if (window.designerPanel && window.designerPanel.refreshPreview) {
      window.designerPanel.refreshPreview();
    }
  }

  // ── Public API ────────────────────────────────────────────

  window.designerNarrative = {
    render: render,
    handleCanvasDrop: handleCanvasDrop,
    refresh: function () {
      if (_container && _currentKnot) render(_container, _currentKnot);
    }
  };

  console.log('[TellStory] designer-narrative.js loaded');
})();
