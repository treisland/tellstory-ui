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
  var _suppressStoryEdited = false;

  // ── Initialization ─────────────────────────────────────────

  function init() {
    cacheDom();
    bindEvents();
    initPreviewWorkspace();
    console.log('[TellStory] designer-panel.js initialized');
  }

  function cacheDom() {
    dom.designerToggle = document.getElementById('designer-toggle-btn');
    dom.designerContainer = document.getElementById('designer-container');
    dom.designerCanvas = document.getElementById('designer-canvas');
    dom.designerToolbar = document.getElementById('designer-toolbar');
    dom.designerRightPanel = document.getElementById('designer-right-panel');
    dom.designerPropertyPanel = document.getElementById('designer-property-panel');
    dom.templatePicker = document.getElementById('designer-template-picker');
    dom.widgetPanel = document.getElementById('designer-widget-panel');
    dom.playBtn = document.getElementById('designer-play-btn');
    dom.stopBtn = document.getElementById('designer-stop-btn');
    dom.sceneLabel = document.getElementById('designer-scene-label');
    dom.directorContent = document.getElementById('ds-director-tab-content');
    dom.sceneStrip = document.getElementById('designer-scene-strip');
    dom.themePicker = document.getElementById('ds-theme-picker');
    dom.layoutPicker = document.getElementById('ds-layout-picker');
  }

  function bindEvents() {
    // Designer mode toggle (legacy button — hidden, workspace bar handles this)
    if (dom.designerToggle) {
      dom.designerToggle.addEventListener('click', function () {
        if (window.workspace) {
          window.workspace.switchTo(window.workspace.isActive('designer') ? 'editor' : 'designer');
        }
      });
    }

    // Register workspace hooks
    if (window.workspace) {
      window.workspace.onActivate('designer', function () {
        activateDesigner();
      });
      window.workspace.onDeactivate('designer', function () {
        deactivateDesigner();
      });
    }

    // Template picker
    if (dom.templatePicker) {
      dom.templatePicker.addEventListener('change', function () {
        applySelectedTemplate();
      });
    }

    // Theme color picker
    if (dom.themePicker) {
      dom.themePicker.addEventListener('change', function () {
        applySelectedTheme();
      });
    }

    // Layout picker (comic panels)
    if (dom.layoutPicker) {
      dom.layoutPicker.addEventListener('change', function () {
        applySelectedLayout();
      });
    }

    // Undo/Redo buttons
    var undoBtn = document.getElementById('ds-undo-btn');
    var redoBtn = document.getElementById('ds-redo-btn');
    if (undoBtn) undoBtn.addEventListener('click', function () { if (window.designerHistory) window.designerHistory.undo(); });
    if (redoBtn) redoBtn.addEventListener('click', function () { if (window.designerHistory) window.designerHistory.redo(); });

    // Apply All Style button
    var applyAllStyleBtn = document.getElementById('ds-apply-all-style-btn');
    if (applyAllStyleBtn) applyAllStyleBtn.addEventListener('click', function () { applyStyleToAll(); });

    // Reset Style button
    var resetStyleBtn = document.getElementById('ds-reset-style-btn');
    if (resetStyleBtn) resetStyleBtn.addEventListener('click', function () { resetCurrentScene(); });

    // Save Style button
    var saveStyleBtn = document.getElementById('ds-save-style-btn');
    if (saveStyleBtn) saveStyleBtn.addEventListener('click', function () { saveCurrentAsCustomStyle(); });

    // Manage Styles button
    var manageStylesBtn = document.getElementById('ds-manage-styles-btn');
    if (manageStylesBtn) manageStylesBtn.addEventListener('click', function () { showManageStylesDialog(); });

    // Copy / Paste Layout buttons
    var copyLayoutBtn = document.getElementById('ds-copy-layout-btn');
    var pasteLayoutBtn = document.getElementById('ds-paste-layout-btn');
    var pasteAllBtn = document.getElementById('ds-paste-layout-all-btn');
    if (copyLayoutBtn) copyLayoutBtn.addEventListener('click', function () { copyCurrentLayout(); });
    if (pasteLayoutBtn) pasteLayoutBtn.addEventListener('click', function () { pasteCurrentLayout(); });
    if (pasteAllBtn) pasteAllBtn.addEventListener('click', function () { pasteLayoutToAllScenes(); });

    // Refresh picker when custom styles change
    TSCore.on('customStyles:changed', function () {
      populateTemplatePicker();
    });

    // Frame layout button
    initFrameLayoutDropdown();

    // Color scheme button
    var colorSchemeBtn = document.getElementById('ds-color-scheme-btn');
    if (colorSchemeBtn) {
      colorSchemeBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        openColorSchemePanel();
      });
    }

    // Designer toolbar dropdown menus
    initToolbarDropdowns();

    // Regenerate / Generate All buttons
    var regenBtn = document.getElementById('ds-regen-btn');
    if (regenBtn) regenBtn.addEventListener('click', function () { generateCurrentScene(); });
    var genAllBtn = document.getElementById('ds-genall-btn');
    if (genAllBtn) genAllBtn.addEventListener('click', function () {
      var result = generateAllScenes();
      if (result) {
        alert('Generated ' + result.generated + ' scene(s), skipped ' + result.skipped +
          (result.errors.length > 0 ? ', ' + result.errors.length + ' error(s)' : ''));
      }
    });
    var ideasBtn = document.getElementById('ds-ideas-btn');
    if (ideasBtn) ideasBtn.addEventListener('click', function () { showDesignIdeas(); });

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

    // Listen for knot selection (skip if already handled by scene strip)
    TSCore.on('knot:selected', function (data) {
      if (state.designerMode && data && data.name && !data.fromStrip) {
        loadKnotScene(data.name);
      }
    });

    // Listen for knot changes during playback (update strip + label)
    TSCore.on('playback:knot-changed', function (data) {
      if (state.designerMode && _isPlaying && data && data.name) {
        if (dom.sceneLabel) dom.sceneLabel.textContent = data.name + ' (playing)';
        if (window.designerSceneStrip) window.designerSceneStrip.setActive(data.name);
      }
    });

    // Listen for story edits (e.g. editor modal save) — refresh canvas live
    TSCore.on('story:edited', function () {
      if (_suppressStoryEdited) { _suppressStoryEdited = false; return; }
      if (state.designerMode && _currentKnot && !_isPlaying) {
        loadKnotScene(_currentKnot);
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
      if (state.designerMode && data && data.knotName === _currentKnot && !_isPlaying) {
        // Skip re-render if a property change is pending — the debounced commit
        // hasn't written to the data model yet, so re-rendering would revert the
        // live DOM update to the stale data model value
        if (_propCommitPending) return;
        // Debounce to avoid re-render during drag
        if (!_sceneChangeTimer) {
          _sceneChangeTimer = setTimeout(function () {
            _sceneChangeTimer = null;
            if (_propCommitPending) return; // re-check after timeout
            var scene = window.designerData.getScene(_currentKnot);
            updateWidgetPanel(scene);
            // Re-show property inspector if a widget is selected
            if (state.selectedWidget) {
              showPropertyInspector(state.selectedWidget);
            }
          }, 100);
        }
      }
    });

    // Listen for widget selection (from canvas editor or widget list)
    TSCore.on('scene:widget-selected', function (data) {
      if (state.designerMode) {
        showPropertyInspector(data && data.widgetId);
      }
    });

    // Initialize canvas editor
    if (window.designerCanvas) {
      window.designerCanvas.init(dom.designerCanvas);
    }

    // Set up drag-and-drop from asset browser onto canvas
    if (window.designerAssetBrowser && dom.designerCanvas) {
      window.designerAssetBrowser.setupCanvasDrop(dom.designerCanvas);
    }

    // Initialize dedicated asset manager workspace
    if (window.designerAssetManager) {
      window.designerAssetManager.init();
    }

    // Initialize scene navigation strip
    if (window.designerSceneStrip && dom.sceneStrip) {
      window.designerSceneStrip.init(dom.sceneStrip);
    }

    // Right panel tab switching (Properties | Director)
    var rtabs = document.querySelectorAll('.ds-right-tab[data-ds-rtab]');
    for (var rt = 0; rt < rtabs.length; rt++) {
      rtabs[rt].addEventListener('click', function () {
        switchDesignerRightTab(this.getAttribute('data-ds-rtab'));
      });
    }

    // Left panel tab switching (Widgets | Assets | Locations)
    var ltabs = document.querySelectorAll('.panel-tab[data-ds-ltab]');
    for (var lt = 0; lt < ltabs.length; lt++) {
      ltabs[lt].addEventListener('click', function () {
        switchDesignerLeftTab(this.getAttribute('data-ds-ltab'));
      });
    }

    // Designer panel collapse buttons
    bindCollapseButton('btn-collapse-ds-left', 'designer-left-panel', 'left');
    bindCollapseButton('btn-collapse-ds-right', 'designer-right-panel', 'right');
  }

  function bindCollapseButton(btnId, panelId, side) {
    var btn = document.getElementById(btnId);
    if (!btn) return;
    btn.addEventListener('click', function () {
      var panel = document.getElementById(panelId);
      if (!panel) return;
      panel.classList.toggle('collapsed');
      var svg = btn.querySelector('svg path');
      if (svg) {
        var isCollapsed = panel.classList.contains('collapsed');
        if (side === 'left') {
          svg.setAttribute('d', isCollapsed ? 'M5 2l5 5-5 5V2z' : 'M9 2L4 7l5 5V2z');
        } else {
          svg.setAttribute('d', isCollapsed ? 'M9 2L4 7l5 5V2z' : 'M5 2l5 5-5 5V2z');
        }
      }
    });
  }

  var _sceneChangeTimer = null;

  function refreshLeftPanelSections() {
    // Refresh assets section in designer left panel
    if (window.designerAssetBrowser) {
      var assetsContent = document.getElementById('ds-assets-tab-content');
      if (assetsContent) window.designerAssetBrowser.render(assetsContent);
    }
    // Refresh audio section
    if (_currentKnot && window.designerAudio) {
      var audioContent = document.getElementById('ds-audio-tab-content');
      if (audioContent) window.designerAudio.renderPanel(audioContent, _currentKnot);
    }
  }

  // ── Left Panel Tab Switching ────────────────────────────────

  function switchDesignerLeftTab(tabName) {
    var tabs = document.querySelectorAll('.panel-tab[data-ds-ltab]');
    var contents = document.querySelectorAll('.ds-ltab-content');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].classList.toggle('active', tabs[i].getAttribute('data-ds-ltab') === tabName);
    }
    for (var j = 0; j < contents.length; j++) {
      contents[j].style.display = contents[j].getAttribute('data-ds-ltab-content') === tabName ? '' : 'none';
    }

    // Refresh tab content on switch
    if (tabName === 'assets') {
      refreshLeftPanelSections();
    } else if (tabName === 'layers') {
      if (window.designerLayers) {
        var layersContent = document.getElementById('ds-layers-tab-content');
        if (layersContent) window.designerLayers.render(layersContent);
      }
    } else if (tabName === 'locations') {
      var locContent = document.getElementById('ds-locations-tab-content');
      if (locContent) renderLocationMap(locContent);
    }
  }

  // ── Right Panel Tab Switching ───────────────────────────────

  function switchDesignerRightTab(tabName) {
    var tabs = document.querySelectorAll('.ds-right-tab[data-ds-rtab]');
    var contents = document.querySelectorAll('.ds-rtab-content');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].classList.toggle('active', tabs[i].getAttribute('data-ds-rtab') === tabName);
    }
    for (var j = 0; j < contents.length; j++) {
      contents[j].style.display = contents[j].getAttribute('data-ds-rtab-content') === tabName ? '' : 'none';
      contents[j].classList.toggle('active', contents[j].getAttribute('data-ds-rtab-content') === tabName);
    }

    // Refresh director when switching to it
    if (tabName === 'director') {
      refreshDirectorPanel();
    }

    // Refresh narrative shelf when switching to it
    if (tabName === 'narrative') {
      refreshNarrativePanel();
    }
  }

  function refreshNarrativePanel() {
    if (!_currentKnot || !window.designerNarrative) return;
    var shelf = document.getElementById('ds-narrative-shelf');
    if (shelf) window.designerNarrative.render(shelf, _currentKnot);
  }

  function refreshDirectorPanel() {
    if (!_currentKnot || !window.designerDirector) return;
    var directorContent = document.getElementById('ds-director-tab-content');
    if (directorContent) {
      window.designerDirector.renderStepList(directorContent, _currentKnot);
    }
  }

  // ── Workspace Activation ────────────────────────────────────

  function activateDesigner() {
    state.designerMode = true;
    populateTemplatePicker();
    populateThemePicker();
    populateLayoutPicker();
    if (window.designerCanvas) window.designerCanvas.activate();
    if (window.designerSceneStrip) window.designerSceneStrip.render();
    if (state.selectedKnot) {
      loadKnotScene(state.selectedKnot);
    } else {
      showEmptyState();
    }
    TSCore.emit('designer:mode-changed', { mode: 'designer' });
  }

  function deactivateDesigner() {
    state.designerMode = false;
    if (window.designerCanvas) window.designerCanvas.deactivate();
    stopPlayback();
    TSCore.emit('designer:mode-changed', { mode: 'editor' });
  }

  // Legacy toggle for backward compatibility
  function toggleDesignerMode() {
    if (window.workspace) {
      window.workspace.switchTo(window.workspace.isActive('designer') ? 'editor' : 'designer');
    }
  }

  // ── Style Doc / Preset Picker ───────────────────────────────

  function populateTemplatePicker() {
    if (!dom.templatePicker) return;

    dom.templatePicker.innerHTML = '';

    // Style doc presets (new system)
    if (window.designerStyleDoc) {
      var presets = window.designerStyleDoc.getPresetList();
      var currentDoc = window.designerStyleDoc.getStyleDoc();
      var currentPreset = currentDoc ? currentDoc.preset : '';

      var optGroup = document.createElement('optgroup');
      optGroup.label = 'Scene Styles';
      presets.forEach(function (p) {
        var opt = document.createElement('option');
        opt.value = 'style:' + p.id;
        opt.textContent = p.name + ' — ' + p.description;
        if (p.id === currentPreset) opt.selected = true;
        optGroup.appendChild(opt);
      });
      dom.templatePicker.appendChild(optGroup);
    }

    // Custom styles
    if (window.designerData) {
      var customStyles = window.designerData.getCustomStyles();
      if (customStyles.length > 0) {
        var customGroup = document.createElement('optgroup');
        customGroup.label = 'Custom Layouts';
        customStyles.forEach(function (cs) {
          var opt = document.createElement('option');
          opt.value = 'custom:' + cs.id;
          opt.textContent = cs.name;
          opt.title = 'Custom style — ' + new Date(cs.updatedAt).toLocaleDateString();
          customGroup.appendChild(opt);
        });
        dom.templatePicker.appendChild(customGroup);
      }
    }

  }

  function applySelectedTemplate() {
    if (!dom.templatePicker || !_currentKnot) return;
    var val = dom.templatePicker.value;
    if (!val) return;

    // Style doc preset
    if (val.indexOf('style:') === 0) {
      var presetId = val.substring(6);
      applyStylePreset(presetId);
      return;
    }

    // Custom style
    if (val.indexOf('custom:') === 0) {
      var customId = val.substring(7);
      applyCustomStyleToScene(customId);
      return;
    }

  }

  function applyStylePreset(presetId) {
    if (!window.designerStyleDoc || !window.designerSceneGen) return;

    var doc = window.designerStyleDoc.createPreset(presetId);

    // Preserve active theme if set
    var currentDoc = window.designerStyleDoc.getStyleDoc();
    if (currentDoc && currentDoc.activeTheme && currentDoc.activeTheme !== 'default') {
      doc = window.designerStyleDoc.applyThemeColors(doc, currentDoc.activeTheme);
    }

    window.designerStyleDoc.setStyleDoc(doc);
    populateThemePicker();
    populateLayoutPicker();

    // Generate scene for current knot (clear overrides so new style fully applies)
    if (_currentKnot) {
      generateCurrentScene(true);
    }
  }

  function applyStyleToAll() {
    if (!dom.templatePicker) return;
    var val = dom.templatePicker.value;

    // Custom style — apply to all
    if (val && val.indexOf('custom:') === 0) {
      var customId = val.substring(7);
      var cs = window.designerData.getCustomStyle(customId);
      if (!cs) return;
      var knots = state.parsedData && state.parsedData.knots;
      if (!knots) return;
      var knotNames = Object.keys(knots);
      if (!confirm('Apply "' + cs.name + '" to all ' + knotNames.length + ' scenes? Existing widgets will be replaced.')) return;
      var applied = 0;
      knotNames.forEach(function (kn) {
        window.designerData.applyCustomStyle(kn, customId);
        applied++;
      });
      if (window.designerSceneStrip) window.designerSceneStrip.render();
      loadKnotScene(_currentKnot);
      if (window.editor && window.editor.showToast) window.editor.showToast('Applied custom layout to ' + applied + ' scene(s)');
      return;
    }

    // Built-in style preset
    if (!val || val.indexOf('style:') !== 0) {
      alert('Select a scene style first.');
      return;
    }

    var presetId = val.substring(6);
    var knotCount = state.parsedData && state.parsedData.knots ? Object.keys(state.parsedData.knots).length : 0;
    if (knotCount === 0) return;

    if (!confirm('Apply "' + presetId + '" style to all ' + knotCount + ' knots? This will regenerate all scenes.')) return;

    // Set the style doc, preserving active theme
    var doc = window.designerStyleDoc.createPreset(presetId);
    var currentDoc = window.designerStyleDoc.getStyleDoc();
    if (currentDoc && currentDoc.activeTheme && currentDoc.activeTheme !== 'default') {
      doc = window.designerStyleDoc.applyThemeColors(doc, currentDoc.activeTheme);
    }
    window.designerStyleDoc.setStyleDoc(doc);
    populateThemePicker();
    populateLayoutPicker();

    // Generate all scenes with the new style (force regeneration of existing)
    var result = generateAllScenes({ skipExisting: false });

    // Also apply the selected layout variation if one is chosen
    var layoutVal = dom.layoutPicker ? dom.layoutPicker.value : '';
    if (layoutVal && layoutVal.indexOf('style:') === 0 && window.designerSceneGen) {
      var layoutId = layoutVal.substring(6);
      var allKnots = state.parsedData && state.parsedData.knots ? Object.keys(state.parsedData.knots) : [];
      allKnots.forEach(function (kn) {
        window.designerSceneGen.relayoutScene(kn, layoutId);
      });
    }

    if (window.designerSceneStrip) window.designerSceneStrip.render();
    loadKnotScene(_currentKnot);

    var msg = result ? 'Applied style to ' + result.generated + ' scene(s)' : 'Style applied';
    if (result && result.skipped > 0) msg += ', skipped ' + result.skipped;
    if (layoutVal && layoutVal.indexOf('style:') === 0) msg += ' with layout';
    if (window.editor && window.editor.showToast) window.editor.showToast(msg);
  }

  function resetCurrentScene() {
    if (!_currentKnot) return;
    var scene = window.designerData && window.designerData.getScene(_currentKnot);
    if (!scene) {
      if (window.editor && window.editor.showToast) window.editor.showToast('No scene to reset');
      return;
    }

    if (!confirm('Reset "' + _currentKnot + '" to style defaults? Custom widget changes will be lost.')) return;

    if (window.designerHistory) {
      window.designerHistory.pushSceneSnapshot(_currentKnot, 'Reset scene');
    }

    // Delete the scene and its overrides, then regenerate from style doc
    window.designerData.deleteScene(_currentKnot);
    generateCurrentScene();
    if (window.editor && window.editor.showToast) window.editor.showToast('Reset "' + _currentKnot + '" to defaults');
  }

  // ── Copy / Paste Layout ─────────────────────────────────────

  function copyCurrentLayout() {
    if (!_currentKnot || !window.designerData) return;
    var ok = window.designerData.copyLayout(_currentKnot);
    var pasteBtn = document.getElementById('ds-paste-layout-btn');
    var pasteAllBtn = document.getElementById('ds-paste-layout-all-btn');
    if (ok) {
      if (pasteBtn) pasteBtn.disabled = false;
      if (pasteAllBtn) pasteAllBtn.disabled = false;
      if (window.editor && window.editor.showToast) window.editor.showToast('Copied layout from "' + _currentKnot + '"');
    } else {
      if (window.editor && window.editor.showToast) window.editor.showToast('No widgets to copy');
    }
  }

  function pasteCurrentLayout() {
    if (!_currentKnot || !window.designerData) return;
    if (!window.designerData.hasClipboardLayout()) {
      if (window.editor && window.editor.showToast) window.editor.showToast('No layout copied');
      return;
    }
    var source = window.designerData.getClipboardSource();
    var scene = window.designerData.getScene(_currentKnot);
    var widgetCount = scene && scene.widgets ? scene.widgets.length : 0;
    if (widgetCount > 0) {
      if (!confirm('Replace ' + widgetCount + ' widget(s) in "' + _currentKnot + '" with layout from "' + source + '"?')) return;
    }
    if (window.designerHistory) {
      window.designerHistory.pushSceneSnapshot(_currentKnot, 'Paste layout');
    }
    var ok = window.designerData.pasteLayout(_currentKnot);
    if (ok) {
      loadKnotScene(_currentKnot);
      if (window.editor && window.editor.showToast) window.editor.showToast('Pasted layout from "' + source + '"');
    }
  }

  function pasteLayoutToAllScenes() {
    if (!window.designerData || !window.designerData.hasClipboardLayout()) {
      if (window.editor && window.editor.showToast) window.editor.showToast('No layout copied');
      return;
    }
    var knots = state.parsedData && state.parsedData.knots;
    if (!knots) return;
    var knotCount = Object.keys(knots).length;
    var source = window.designerData.getClipboardSource();
    if (!confirm('Apply layout from "' + source + '" to all ' + knotCount + ' scenes? Existing widgets will be replaced.')) return;

    var count = window.designerData.pasteLayoutToAll();
    if (count > 0) {
      if (window.designerSceneStrip) window.designerSceneStrip.render();
      if (_currentKnot) loadKnotScene(_currentKnot);
      if (window.editor && window.editor.showToast) window.editor.showToast('Pasted layout to ' + count + ' scenes');
    }
  }

  // ── Custom Styles ──────────────────────────────────────────

  function applyCustomStyleToScene(styleId) {
    if (!_currentKnot || !window.designerData) return;
    var existingScene = window.designerData.getScene(_currentKnot);
    if (existingScene && existingScene.widgets && existingScene.widgets.length > 0) {
      if (!confirm('This will replace ' + existingScene.widgets.length + ' existing widget(s). Continue?')) return;
    }
    if (window.designerHistory) {
      window.designerHistory.pushSceneSnapshot(_currentKnot, 'Apply custom style');
    }
    window.designerData.applyCustomStyle(_currentKnot, styleId);
    loadKnotScene(_currentKnot);
    if (window.editor && window.editor.showToast) window.editor.showToast('Applied custom layout');
  }

  function saveCurrentAsCustomStyle() {
    if (!_currentKnot) {
      if (window.editor && window.editor.showToast) window.editor.showToast('No scene selected');
      return;
    }
    var scene = window.designerData && window.designerData.getScene(_currentKnot);
    if (!scene || !scene.widgets || scene.widgets.length === 0) {
      if (window.editor && window.editor.showToast) window.editor.showToast('Current scene has no widgets to save');
      return;
    }
    var name = prompt('Name for this custom layout:');
    if (!name || !name.trim()) return;
    var style = window.designerData.saveCustomStyle(_currentKnot, name.trim());
    if (style) {
      populateTemplatePicker();
      if (window.editor && window.editor.showToast) window.editor.showToast('Saved "' + style.name + '" as custom layout');
    }
  }

  function showManageStylesDialog() {
    // Remove existing dialog if open
    var existing = document.querySelector('.ds-manage-modal-backdrop');
    if (existing) existing.parentNode.removeChild(existing);

    var styles = window.designerData ? window.designerData.getCustomStyles() : [];
    if (styles.length === 0) {
      if (window.editor && window.editor.showToast) window.editor.showToast('No custom layouts saved yet');
      return;
    }

    var backdrop = document.createElement('div');
    backdrop.className = 'ds-manage-modal-backdrop';

    var modal = document.createElement('div');
    modal.className = 'ds-manage-modal';

    function renderList() {
      var freshStyles = window.designerData.getCustomStyles();
      var html = '<div class="ds-manage-modal-header">' +
        '<h3>Custom Layouts (' + freshStyles.length + ')</h3>' +
        '<button class="ds-manage-close-btn" title="Close">&times;</button>' +
        '</div>';
      html += '<div class="ds-manage-modal-body">';

      for (var i = 0; i < freshStyles.length; i++) {
        var s = freshStyles[i];
        var widgetCount = s.widgets ? s.widgets.length : 0;
        var dateStr = new Date(s.updatedAt).toLocaleDateString();
        html += '<div class="ds-manage-style-row" data-style-id="' + s.id + '">';
        html += '<input type="text" class="ds-manage-name-input" value="' + TSCore.escapeHtml(s.name) + '" data-id="' + s.id + '">';
        html += '<span class="ds-manage-meta">' + widgetCount + ' widgets &middot; ' + dateStr + '</span>';
        html += '<button class="btn btn-small ds-manage-update-btn" data-id="' + s.id + '" title="Update from current scene">Update</button>';
        html += '<button class="btn btn-small ds-manage-delete-btn" data-id="' + s.id + '" title="Delete style">Delete</button>';
        html += '</div>';
      }

      html += '</div>';
      modal.innerHTML = html;

      // Bind events
      var closeBtn = modal.querySelector('.ds-manage-close-btn');
      if (closeBtn) closeBtn.addEventListener('click', function () { backdrop.parentNode.removeChild(backdrop); });

      var nameInputs = modal.querySelectorAll('.ds-manage-name-input');
      for (var n = 0; n < nameInputs.length; n++) {
        nameInputs[n].addEventListener('change', function () {
          var id = this.getAttribute('data-id');
          var newName = this.value.trim();
          if (newName) {
            window.designerData.renameCustomStyle(id, newName);
          }
        });
      }

      var updateBtns = modal.querySelectorAll('.ds-manage-update-btn');
      for (var u = 0; u < updateBtns.length; u++) {
        updateBtns[u].addEventListener('click', function () {
          var id = this.getAttribute('data-id');
          if (!_currentKnot) return;
          if (!confirm('Update this style from the current scene layout?')) return;
          window.designerData.updateCustomStyleFromScene(id, _currentKnot);
          renderList();
          if (window.editor && window.editor.showToast) window.editor.showToast('Style updated');
        });
      }

      var deleteBtns = modal.querySelectorAll('.ds-manage-delete-btn');
      for (var d = 0; d < deleteBtns.length; d++) {
        deleteBtns[d].addEventListener('click', function () {
          var id = this.getAttribute('data-id');
          if (!confirm('Delete this custom style?')) return;
          window.designerData.deleteCustomStyle(id);
          var remaining = window.designerData.getCustomStyles();
          if (remaining.length === 0) {
            backdrop.parentNode.removeChild(backdrop);
          } else {
            renderList();
          }
        });
      }
    }

    renderList();
    backdrop.appendChild(modal);

    // Close on backdrop click
    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop) backdrop.parentNode.removeChild(backdrop);
    });

    document.body.appendChild(backdrop);
  }

  // ── Theme Colors ──────────────────────────────────────────

  function populateThemePicker() {
    if (!dom.themePicker || !window.designerStyleDoc) return;
    dom.themePicker.innerHTML = '';

    var themes = window.designerStyleDoc.getThemeColorList();
    themes.forEach(function (t) {
      var opt = document.createElement('option');
      opt.value = t.id;
      opt.textContent = t.name;
      opt.title = t.description;
      dom.themePicker.appendChild(opt);
    });

    // Select current theme
    var doc = window.designerStyleDoc.getStyleDoc();
    if (doc && doc.activeTheme) dom.themePicker.value = doc.activeTheme;
  }

  function applySelectedTheme() {
    if (!dom.themePicker || !window.designerStyleDoc) return;
    var themeId = dom.themePicker.value;
    var doc = window.designerStyleDoc.getStyleDoc();
    if (!doc) return;

    // Re-create base preset, then apply theme on top
    var base = window.designerStyleDoc.createPreset(doc.preset || 'visual-novel');
    var themed = window.designerStyleDoc.applyThemeColors(base, themeId);
    // Preserve non-color settings from current doc
    themed.background.locationMap = doc.background ? doc.background.locationMap || {} : {};
    themed.knotTypeOverrides = doc.knotTypeOverrides || {};
    if (doc.comicLayout) themed.comicLayout = doc.comicLayout;

    window.designerStyleDoc.setStyleDoc(themed);
    if (_currentKnot) generateCurrentScene();
    if (window.editor && window.editor.showToast) window.editor.showToast('Applied "' + themeId + '" theme');
  }

  // ── Comic Layout Picker ───────────────────────────────────

  function populateLayoutPicker() {
    if (!dom.layoutPicker || !window.designerStyleDoc) return;

    var doc = window.designerStyleDoc.getStyleDoc();
    var presetId = doc ? doc.preset : '';

    dom.layoutPicker.innerHTML = '';
    dom.layoutPicker.style.display = '';

    // Style layout variations (available for all styles)
    var styleLayouts = window.designerStyleDoc.getStyleLayoutList(presetId);
    if (styleLayouts.length > 0) {
      var styleGroup = document.createElement('optgroup');
      styleGroup.label = 'Arrangements';
      var defaultOpt = document.createElement('option');
      defaultOpt.value = '';
      defaultOpt.textContent = '— Layout —';
      dom.layoutPicker.appendChild(defaultOpt);

      styleLayouts.forEach(function (l) {
        var opt = document.createElement('option');
        opt.value = 'style:' + l.id;
        opt.textContent = l.name;
        opt.title = l.description;
        styleGroup.appendChild(opt);
      });
      dom.layoutPicker.appendChild(styleGroup);
    }

    // Comic panel layouts (comic style only)
    if (presetId === 'comic') {
      var comicGroup = document.createElement('optgroup');
      comicGroup.label = 'Comic Panels';
      var autoOpt = document.createElement('option');
      autoOpt.value = 'comic:auto';
      autoOpt.textContent = 'Auto Panels';
      comicGroup.appendChild(autoOpt);

      var comicLayouts = window.designerStyleDoc.getComicLayoutList();
      comicLayouts.forEach(function (l) {
        var opt = document.createElement('option');
        opt.value = 'comic:' + l.id;
        opt.textContent = l.name;
        opt.title = l.description;
        comicGroup.appendChild(opt);
      });
      dom.layoutPicker.appendChild(comicGroup);

      if (doc.comicLayout) dom.layoutPicker.value = 'comic:' + doc.comicLayout;
    }

    // Hide if nothing useful to show
    if (styleLayouts.length === 0 && presetId !== 'comic') {
      dom.layoutPicker.style.display = 'none';
    }
  }

  function applySelectedLayout() {
    if (!dom.layoutPicker || !window.designerStyleDoc) return;
    var val = dom.layoutPicker.value;
    var doc = window.designerStyleDoc.getStyleDoc();
    if (!doc || !val) return;

    // Style layout variation — re-layout existing widgets
    if (val.indexOf('style:') === 0) {
      var layoutId = val.substring(6);
      if (_currentKnot && window.designerSceneGen) {
        window.designerSceneGen.relayoutScene(_currentKnot, layoutId);
        loadKnotScene(_currentKnot);
        if (window.editor && window.editor.showToast) window.editor.showToast('Re-layout applied');
      }
      // Reset picker back to default
      dom.layoutPicker.value = '';
      return;
    }

    // Comic panel layout — regenerate scene
    if (val.indexOf('comic:') === 0) {
      var comicLayoutId = val.substring(6);
      if (comicLayoutId === 'auto') {
        delete doc.comicLayout;
      } else {
        doc.comicLayout = comicLayoutId;
      }
      window.designerStyleDoc.setStyleDoc(doc);
      if (_currentKnot) generateCurrentScene();
      return;
    }
  }

  // ── Frame Layout Dropdown ───────────────��────────────────────

  function initFrameLayoutDropdown() {
    var btn = document.getElementById('ds-frame-layout-btn');
    var dropdown = document.getElementById('ds-frame-layout-dropdown');
    if (!btn || !dropdown || !window.designerStyleDoc) return;

    // Build dropdown content
    var layouts = window.designerStyleDoc.getFrameLayoutList();
    var html = '';
    layouts.forEach(function (l) {
      html += '<button class="ds-frame-layout-item" data-layout="' + l.id + '" title="' + TSCore.escapeHtml(l.description) + '">' +
        '<span class="ds-frame-layout-icon">' + l.icon + '</span>' +
        '<span class="ds-frame-layout-name">' + TSCore.escapeHtml(l.name) + '</span>' +
        '</button>';
    });
    dropdown.innerHTML = html;

    // Toggle dropdown
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      dropdown.hidden = !dropdown.hidden;
    });

    // Close on outside click
    document.addEventListener('click', function () {
      dropdown.hidden = true;
    });
    dropdown.addEventListener('click', function (e) {
      e.stopPropagation();
    });

    // Handle layout selection
    dropdown.querySelectorAll('.ds-frame-layout-item').forEach(function (item) {
      item.addEventListener('click', function () {
        dropdown.hidden = true;
        insertFrameLayout(this.dataset.layout);
      });
    });
  }

  function insertFrameLayout(layoutId) {
    if (!_currentKnot || !window.designerStyleDoc) return;
    var layout = window.designerStyleDoc.getFrameLayout(layoutId);
    if (!layout) return;

    // Ensure scene exists
    var scene = window.designerData.getScene(_currentKnot);
    if (!scene) {
      scene = window.designerData.createDefaultScene(_currentKnot, 'blank');
    }

    if (window.designerHistory) {
      window.designerHistory.pushSceneSnapshot(_currentKnot, 'Insert frame layout: ' + layout.name);
    }

    var frameRects = layout.frames();
    for (var i = 0; i < frameRects.length; i++) {
      var fr = frameRects[i];
      var widget = window.designerData.createWidget('frame', {
        rect: { x: fr.x, y: fr.y, w: fr.w, h: fr.h },
        style: {
          backgroundColor: 'rgba(20, 20, 40, 0.4)',
          border: '2px solid rgba(255, 255, 255, 0.08)',
          borderRadius: fr.maskShape === 'circle' ? 999 : 4
        },
        props: {
          assetRef: null,
          fillMode: 'cover',
          maskShape: fr.maskShape || 'rectangle',
          cornerRadius: fr.maskShape === 'circle' ? 999 : 4,
          focalPoint: 'center'
        },
        zIndex: 2 + i,
        label: layout.name + ' ' + (i + 1)
      });
      window.designerData.addWidget(_currentKnot, widget);
    }

    loadKnotScene(_currentKnot);
    if (window.editor && window.editor.showToast) {
      window.editor.showToast('Inserted ' + frameRects.length + ' frame(s) — ' + layout.name);
    }
  }

  function generateCurrentScene(clearOverrides) {
    if (!_currentKnot || !window.designerSceneGen) return;

    if (window.designerHistory) {
      window.designerHistory.pushSceneSnapshot(_currentKnot, 'Generate scene');
    }

    // Clear overrides so regeneration fully resets the scene
    if (clearOverrides) {
      window.designerData.clearAllOverrides(_currentKnot);
    }

    var scene = window.designerSceneGen.generateScene(_currentKnot);
    if (scene) {
      applyStyleDocTypography(scene);
      window.designerData.applyGeneration(_currentKnot, scene);
      loadKnotScene(_currentKnot);
    }
  }

  function generateAllScenes(opts) {
    if (!window.designerSceneGen) return;
    opts = opts || {};
    // Clear overrides when forcing regeneration so new style fully applies
    if (opts.skipExisting === false) {
      var sf = window.designerData.getSceneFile();
      if (sf && sf.scenes) {
        Object.keys(sf.scenes).forEach(function (kn) {
          window.designerData.clearAllOverrides(kn);
        });
      }
    }
    var result = window.designerSceneGen.generateAllScenes(opts);
    if (window.designerSceneStrip) window.designerSceneStrip.render();
    if (_currentKnot) loadKnotScene(_currentKnot);
    return result;
  }

  // ── Scene Loading ──────────────────────────────────────────

  function loadKnotScene(knotName) {
    _currentKnot = knotName;

    // Sync scene strip highlight
    if (window.designerSceneStrip) {
      window.designerSceneStrip.setActive(knotName);
    }

    if (dom.sceneLabel) {
      var displayName = knotName;
      if (state.parsedData && state.parsedData.knots && state.parsedData.knots[knotName]) {
        displayName = TSCore.getKnotMeta(state.parsedData.knots[knotName], 'DISPLAY_NAME') || knotName;
      }
      dom.sceneLabel.textContent = displayName;
    }

    var scene = window.designerData && window.designerData.getScene(knotName);

    // Auto-generate if no scene exists (defaults to visual-novel style)
    if (!scene && window.designerSceneGen && window.designerStyleDoc) {
      window.designerStyleDoc.ensureStyleDoc();
      var generated = window.designerSceneGen.generateScene(knotName);
      if (generated) {
        window.designerData.applyGeneration(knotName, generated);
        scene = window.designerData.getScene(knotName);
      }
    }

    // Update template picker
    if (dom.templatePicker) {
      if (scene && scene.generated && scene.generated.presetUsed) {
        dom.templatePicker.value = 'style:' + scene.generated.presetUsed;
      } else if (scene && scene.template) {
        dom.templatePicker.value = 'template:' + scene.template;
      } else {
        dom.templatePicker.value = '';
      }
    }

    // Show stale scene warning
    showStaleWarning(knotName);

    // Update widget list
    updateWidgetPanel(scene);

    // Update layers tab if visible
    if (window.designerLayers) {
      var layersContent = document.getElementById('ds-layers-tab-content');
      if (layersContent) window.designerLayers.render(layersContent);
    }

    // Update left panel sections (assets, audio)
    refreshLeftPanelSections();

    // Update director timeline
    refreshDirectorPanel();

    // Update narrative shelf
    refreshNarrativePanel();

    // Render preview
    refreshPreview();
  }

  function showStaleWarning(knotName) {
    var warningEl = document.getElementById('ds-stale-warning');
    if (!warningEl) return;

    if (!window.designerSceneValidate || !window.designerData.isGenerated(knotName)) {
      warningEl.style.display = 'none';
      return;
    }

    var result = window.designerSceneValidate.validateScene(knotName);
    if (result.stale) {
      var msgs = result.issues.map(function (i) { return i.message; }).join(' ');
      warningEl.innerHTML = '<span class="ds-stale-text">' + TSCore.escapeHtml(msgs) + '</span>' +
        '<button class="ds-stale-regen" id="ds-stale-regen-btn">Regenerate</button>' +
        '<button class="ds-stale-dismiss" id="ds-stale-dismiss-btn">&times;</button>';
      warningEl.style.display = '';

      var regenBtn = document.getElementById('ds-stale-regen-btn');
      if (regenBtn) {
        regenBtn.addEventListener('click', function () {
          generateCurrentScene();
        });
      }
      var dismissBtn = document.getElementById('ds-stale-dismiss-btn');
      if (dismissBtn) {
        dismissBtn.addEventListener('click', function () {
          warningEl.style.display = 'none';
        });
      }
    } else {
      warningEl.style.display = 'none';
    }
  }

  function refreshPreview() {
    if (!dom.designerCanvas || !_currentKnot) return;

    if (_isPlaying) return; // don't interfere with playback

    window.designerRenderer.previewKnot(dom.designerCanvas, _currentKnot, {
      editMode: true,
      onChoiceMade: function (idx, text) {
        // In edit mode, choices reload the same knot
        loadKnotScene(_currentKnot);
      },
      onRendered: function () {
        // Activate canvas editor overlay after DOM is ready
        if (window.designerCanvas && window.designerCanvas.isEditActive()) {
          window.designerCanvas.refreshOverlay();
          window.designerCanvas.refreshSelectionVisuals();
        }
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

    var html = '';

    // ── Categorized Widget Palette ──
    var PALETTE_CATEGORIES = [
      { label: 'Content', types: ['narration', 'choices', 'speech-bubble', 'textbox'] },
      { label: 'Media', types: ['image', 'sprite', 'frame', 'media'] },
      { label: 'Drawing & Layout', types: ['shape', 'zone', 'hotspot', 'variable-display'] }
    ];

    // Add registered plugin widgets as a dynamic category
    if (window.designerPlugins) {
      var pluginWidgets = window.designerPlugins.getRegisteredWidgets();
      if (pluginWidgets.length > 0) {
        var pluginTypes = pluginWidgets.map(function (p) { return p.typeId; });
        PALETTE_CATEGORIES.push({ label: 'Plugin Widgets', types: pluginTypes });
        // Register labels and icons for plugin types
        pluginWidgets.forEach(function (p) {
          WIDGET_TYPE_LABELS[p.typeId] = p.label;
        });
      }
    }
    var SHAPE_SUBTYPES = ['rect', 'circle', 'ellipse', 'triangle', 'hexagon', 'star', 'diamond', 'arrow'];
    var SHAPE_SUBTYPE_LABELS = {
      'rect': 'Rectangle', 'circle': 'Circle', 'ellipse': 'Ellipse', 'triangle': 'Triangle',
      'hexagon': 'Hexagon', 'star': 'Star', 'diamond': 'Diamond', 'arrow': 'Arrow'
    };
    var SHAPE_SUBTYPE_ICONS = {
      'rect': '&#9632;', 'circle': '&#9679;', 'ellipse': '&#11054;', 'triangle': '&#9650;',
      'hexagon': '&#11042;', 'star': '&#9733;', 'diamond': '&#9670;', 'arrow': '&#10132;'
    };

    html += '<div class="ds-palette">';
    PALETTE_CATEGORIES.forEach(function (cat) {
      html += '<div class="ds-palette-category">';
      html += '<div class="ds-palette-category-label">' + cat.label + '</div>';
      html += '<div class="ds-widget-palette-grid">';
      cat.types.forEach(function (t) {
        if (t === 'shape') {
          html += '<div class="ds-palette-card ds-has-sub" data-widget-type="shape" draggable="true" title="Drag for default shape, or click to pick">' +
            '<span class="ds-palette-icon">' + getWidgetTypeIcon('shape') + '</span>' +
            '<span class="ds-palette-label">Shape &#9662;</span>' +
            '</div>';
          html += '<div class="ds-shape-subpalette" style="display:none">';
          SHAPE_SUBTYPES.forEach(function (st) {
            html += '<div class="ds-shape-sub-btn" draggable="true" data-shape-type="' + st + '" title="' + SHAPE_SUBTYPE_LABELS[st] + '">' +
              '<span class="ds-shape-sub-icon">' + SHAPE_SUBTYPE_ICONS[st] + '</span>' +
              '</div>';
          });
          html += '</div>';
        } else {
          html += '<div class="ds-palette-card" draggable="true" data-widget-type="' + t + '" title="Drag onto canvas to add ' + getWidgetTypeLabel(t) + '">' +
            '<span class="ds-palette-icon">' + getWidgetTypeIcon(t) + '</span>' +
            '<span class="ds-palette-label">' + getWidgetTypeLabel(t) + '</span>' +
            '</div>';
        }
      });
      html += '</div></div>';
    });
    html += '</div>';

    // ── Scene Widget List ──
    // Always show a "Scene" entry at top for accessing scene-level settings
    var sceneSelected = !state.selectedWidget;
    html += '<div class="ds-widget-list">';
    html += '<div class="ds-widget-list-item ds-scene-list-item' + (sceneSelected ? ' selected' : '') + '" data-widget-id="__scene__" style="padding-left:6px">' +
      '<span class="ds-widget-icon">&#127912;</span>' +
      '<span class="ds-widget-name">Scene</span>' +
      '<span class="ds-widget-binding">background, typography</span>' +
      '</div>';

    if (!scene || !scene.widgets || scene.widgets.length === 0) {
      html += '<div class="ds-widget-empty">' +
        '<p>No widgets in scene. Drag a type above onto the canvas, or apply a template.</p>' +
        '</div>';
    } else {
      html += '<div class="ds-widget-list-header"><span>Widgets (' + scene.widgets.length + ')</span></div>';

      // Build hierarchical list: root widgets first, then children indented
      var rootWidgets = scene.widgets.filter(function (w) { return !w.parentId; });
      var childMap = {};
      scene.widgets.forEach(function (w) {
        if (w.parentId) {
          if (!childMap[w.parentId]) childMap[w.parentId] = [];
          childMap[w.parentId].push(w);
        }
      });
      // Sort children by order
      Object.keys(childMap).forEach(function (pid) {
        childMap[pid].sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
      });

      function renderWidgetItem(w, indent) {
        var typeIcon = getWidgetTypeIcon(w.type);
        var displayName = w.label || w.name || getWidgetTypeLabel(w.type);
        var bindingLabel = getBindingLabel(w);
        var indentClass = indent > 0 ? ' ds-widget-list-child' : '';
        var containerClass = w.type === 'zone' ? ' ds-widget-list-container' : '';
        var indentPx = indent * 16;
        var childCount = childMap[w.id] ? childMap[w.id].length : 0;
        var childBadge = (w.type === 'zone' && childCount > 0) ? ' <span class="ds-widget-child-count">(' + childCount + ')</span>' : '';
        html += '<div class="ds-widget-list-item' + (state.selectedWidget === w.id ? ' selected' : '') + indentClass + containerClass + '" data-widget-id="' + w.id + '" style="padding-left:' + (6 + indentPx) + 'px">' +
          '<span class="ds-widget-icon">' + typeIcon + '</span>' +
          '<span class="ds-widget-name" data-widget-id="' + w.id + '" title="Double-click to rename">' + TSCore.escapeHtml(displayName) + childBadge + '</span>' +
          '<span class="ds-widget-binding">' + TSCore.escapeHtml(bindingLabel) + '</span>' +
          '<span class="ds-widget-visibility" data-widget-id="' + w.id + '" title="Toggle visibility">' + (w.visible !== false ? '&#128065;' : '&#128064;') + '</span>' +
          '<span class="ds-widget-delete" data-widget-id="' + w.id + '" title="Delete widget">&times;</span>' +
          '</div>';
        // Render children recursively
        if (childMap[w.id]) {
          childMap[w.id].forEach(function (child) {
            renderWidgetItem(child, indent + 1);
          });
        }
      }

      rootWidgets.forEach(function (w) { renderWidgetItem(w, 0); });
    }
    html += '</div>';

    dom.widgetPanel.innerHTML = html;

    // Bind palette drag events
    var paletteCards = dom.widgetPanel.querySelectorAll('.ds-palette-card');
    for (var p = 0; p < paletteCards.length; p++) {
      paletteCards[p].addEventListener('dragstart', function (e) {
        e.dataTransfer.setData('text/plain', 'widget-type:' + this.dataset.widgetType);
        e.dataTransfer.effectAllowed = 'copy';
        this.classList.add('ds-palette-dragging');
      });
      paletteCards[p].addEventListener('dragend', function () {
        this.classList.remove('ds-palette-dragging');
      });
    }

    // Bind shape sub-palette toggle
    var shapeCard = dom.widgetPanel.querySelector('.ds-palette-card.ds-has-sub');
    var shapeSubpalette = dom.widgetPanel.querySelector('.ds-shape-subpalette');
    if (shapeCard && shapeSubpalette) {
      shapeCard.addEventListener('click', function (e) {
        if (e.detail === 0) return; // ignore synthetic clicks
        var isVisible = shapeSubpalette.style.display !== 'none';
        shapeSubpalette.style.display = isVisible ? 'none' : '';
      });
    }

    // Bind shape sub-button drag events
    var shapeSubBtns = dom.widgetPanel.querySelectorAll('.ds-shape-sub-btn');
    for (var sb = 0; sb < shapeSubBtns.length; sb++) {
      shapeSubBtns[sb].addEventListener('dragstart', function (e) {
        e.dataTransfer.setData('text/plain', 'widget-type:shape:' + this.dataset.shapeType);
        e.dataTransfer.effectAllowed = 'copy';
      });
    }

    // Bind click handlers for widget list items
    var items = dom.widgetPanel.querySelectorAll('.ds-widget-list-item');
    for (var i = 0; i < items.length; i++) {
      items[i].addEventListener('click', function () {
        var widgetId = this.dataset.widgetId;
        if (widgetId === '__scene__') {
          selectWidget(null);
        } else {
          selectWidget(widgetId);
        }
      });
    }

    // Bind visibility toggle
    var visBtns = dom.widgetPanel.querySelectorAll('.ds-widget-visibility');
    for (var v = 0; v < visBtns.length; v++) {
      visBtns[v].addEventListener('click', function (e) {
        e.stopPropagation();
        var wid = this.dataset.widgetId;
        if (!wid || !_currentKnot) return;
        var w = window.designerData.getWidget(_currentKnot, wid);
        if (!w) return;
        var newVisible = !w.visible;
        if (window.designerHistory) {
          window.designerHistory.pushWidgetChange(_currentKnot, wid, 'Toggle visibility',
            { visible: w.visible }, { visible: newVisible });
        }
        window.designerData.updateWidget(_currentKnot, wid, { visible: newVisible });
        this.innerHTML = newVisible ? '&#128065;' : '&#128064;';
        var el = dom.designerCanvas && dom.designerCanvas.querySelector('[data-widget-id="' + wid + '"]');
        if (el) {
          el.style.opacity = newVisible ? '1' : '0';
          el.style.pointerEvents = newVisible ? '' : 'none';
        }
      });
    }

    // Bind delete buttons
    var delBtns = dom.widgetPanel.querySelectorAll('.ds-widget-delete');
    for (var d = 0; d < delBtns.length; d++) {
      delBtns[d].addEventListener('click', function (e) {
        e.stopPropagation();
        var wid = this.dataset.widgetId;
        if (!wid || !_currentKnot) return;
        var w = window.designerData.getWidget(_currentKnot, wid);
        if (!w) return;
        if (!confirm('Delete ' + (w.label || getWidgetTypeLabel(w.type)) + '?')) return;
        window.designerData.removeWidget(_currentKnot, wid);
        if (window.designerHistory) {
          window.designerHistory.pushWidgetRemove(_currentKnot, w);
        }
        if (state.selectedWidget === wid) {
          state.selectedWidget = null;
          TSCore.emit('scene:widget-selected', { widgetId: null });
        }
        updateWidgetPanel(window.designerData.getScene(_currentKnot));
        refreshPreview();
      });
    }

    // Bind double-click to rename
    var nameEls = dom.widgetPanel.querySelectorAll('.ds-widget-name[data-widget-id]');
    for (var n = 0; n < nameEls.length; n++) {
      nameEls[n].addEventListener('dblclick', function (e) {
        e.stopPropagation();
        var wid = this.dataset.widgetId;
        if (!wid || !_currentKnot) return;
        var w = window.designerData.getWidget(_currentKnot, wid);
        if (!w) return;
        var current = w.label || getWidgetTypeLabel(w.type);
        var newLabel = prompt('Rename widget:', current);
        if (newLabel === null) return;
        newLabel = newLabel.trim();
        // Empty = clear label (revert to type name)
        window.designerData.updateWidget(_currentKnot, wid, { label: newLabel || null });
        updateWidgetPanel(window.designerData.getScene(_currentKnot));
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

  var WIDGET_TYPE_LABELS = {
    'narration': 'Narration',
    'choices': 'Choices',
    'sprite': 'Character Sprite',
    'image': 'Image',
    'hotspot': 'Hotspot',
    'textbox': 'Text Box',
    'variable-display': 'Variable',
    'media': 'Media Player',
    'panel': 'Panel Grid',
    'speech-bubble': 'Speech Bubble',
    'frame': 'Image Frame',
    'shape': 'Shape',
    'zone': 'Layout Zone'
  };

  function getWidgetTypeLabel(type) {
    if (WIDGET_TYPE_LABELS[type]) return WIDGET_TYPE_LABELS[type];
    // Check plugin widgets
    if (window.designerPlugins) {
      var plugin = window.designerPlugins.getWidgetPlugin(type);
      if (plugin) return plugin.label;
    }
    return type;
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
      'panel': '&#9638;',          // square
      'speech-bubble': '&#128488;', // thought balloon
      'frame': '&#128444;',          // framed picture
      'shape': '&#9670;',             // diamond
      'zone': '&#9641;'              // grid
    };
    if (icons[type]) return icons[type];
    // Check plugin widgets
    if (window.designerPlugins) {
      var plugin = window.designerPlugins.getWidgetPlugin(type);
      if (plugin) return plugin.icon;
    }
    return '&#9632;';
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

  // ── Property Inspector ──────────────────────────────────────

  function showPropertyInspector(widgetId) {
    // Use dedicated right panel if available, fall back to widget panel
    var propPanel = dom.designerPropertyPanel || (dom.widgetPanel && dom.widgetPanel.querySelector('.ds-property-panel'));
    if (!propPanel && dom.widgetPanel) {
      propPanel = document.createElement('div');
      propPanel.className = 'ds-property-panel';
      dom.widgetPanel.appendChild(propPanel);
    }
    if (!propPanel) return;

    if (!widgetId || !_currentKnot) {
      // Show background editor when no widget selected
      if (_currentKnot && window.designerBackgrounds) {
        propPanel.style.display = '';
        window.designerBackgrounds.renderEditor(propPanel, _currentKnot);

        // Scene typography section
        renderSceneTypography(propPanel, _currentKnot);

        // Add transition picker below
        if (window.designerTransitions) {
          var transDiv = document.createElement('div');
          window.designerTransitions.renderPicker(transDiv, _currentKnot);
          propPanel.appendChild(transDiv);
        }
      } else {
        propPanel.innerHTML = '';
        propPanel.style.display = 'none';
      }
      return;
    }

    var widget = window.designerData.getWidget(_currentKnot, widgetId);
    if (!widget) {
      propPanel.innerHTML = '';
      propPanel.style.display = 'none';
      return;
    }

    propPanel.style.display = '';
    propPanel.innerHTML = '<div class="ds-prop-header">' +
      '<input class="ds-prop-name-input" id="ds-widget-name" value="' + TSCore.escapeHtml(widget.label || getWidgetTypeLabel(widget.type)) + '" placeholder="' + TSCore.escapeHtml(getWidgetTypeLabel(widget.type)) + '" />' +
      '<span class="ds-prop-actions">' +
      '<button class="ds-prop-action-btn" id="ds-copy-style" title="Copy style">Copy</button>' +
      '<button class="ds-prop-action-btn" id="ds-paste-style" title="Paste style"' +
      (_styleClipboard ? '' : ' disabled') + '>Paste</button>' +
      (_styleClipboard && _styleClipboardType === widget.type
        ? '<button class="ds-prop-action-btn" id="ds-paste-style-all" title="Paste to all ' + getWidgetTypeLabel(_styleClipboardType) + ' widgets">Paste All</button>'
        : '') +
      '<button class="ds-reset-btn" id="ds-reset-widget" title="Reset to defaults">Reset</button>' +
      '</span></div>';

    // Bind widget name input
    var nameInput = propPanel.querySelector('#ds-widget-name');
    if (nameInput) {
      var commitName = function () {
        var val = nameInput.value.trim();
        applyPropertyChange(widgetId, 'label', val || null, 'text');
        // Update widget list display
        var listItem = dom.widgetPanel && dom.widgetPanel.querySelector('.ds-widget-name[data-widget-id="' + widgetId + '"]');
        if (listItem) listItem.textContent = val || getWidgetTypeLabel(widget.type);
      };
      nameInput.addEventListener('blur', commitName);
      nameInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); this.blur(); }
      });
    }

    // Bind reset button
    var resetBtn = propPanel.querySelector('#ds-reset-widget');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        resetWidgetToDefaults(widgetId);
      });
    }

    // Bind copy/paste style buttons
    var copyBtn = propPanel.querySelector('#ds-copy-style');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        copyWidgetStyle(widgetId);
      });
    }
    var pasteBtn = propPanel.querySelector('#ds-paste-style');
    if (pasteBtn) {
      pasteBtn.addEventListener('click', function () {
        pasteWidgetStyle(widgetId);
      });
    }
    var pasteAllBtn = propPanel.querySelector('#ds-paste-style-all');
    if (pasteAllBtn) {
      pasteAllBtn.addEventListener('click', function () {
        pasteStyleToAllMatching();
      });
    }

    var propChangeHandler = function (wid, path, value) {
      applyPropertyChange(wid, path, value, typeof value === 'number' ? 'number' : (typeof value === 'boolean' ? 'checkbox' : 'text'));
    };

    // Type-specific panels
    if (widget.type === 'sprite' && window.designerCharacters) {
      var spriteDiv = document.createElement('div');
      window.designerCharacters.renderSpritePanel(spriteDiv, widget, _currentKnot, propChangeHandler);
      propPanel.appendChild(spriteDiv);
    }

    if (widget.type === 'choices' && window.designerChoiceStyle) {
      var choiceDiv = document.createElement('div');
      window.designerChoiceStyle.renderPanel(choiceDiv, widget, _currentKnot, propChangeHandler);
      propPanel.appendChild(choiceDiv);
    }

    if (widget.type === 'panel' && window.designerComic) {
      var panelDiv = document.createElement('div');
      window.designerComic.renderPanelEditor(panelDiv, widget, _currentKnot, propChangeHandler);
      propPanel.appendChild(panelDiv);
    }

    if (widget.type === 'frame') {
      var frameDiv = document.createElement('div');
      renderFramePanel(frameDiv, widget, propChangeHandler);
      propPanel.appendChild(frameDiv);
    }

    if (widget.type === 'zone' && window.designerZones) {
      var zoneDiv = document.createElement('div');
      window.designerZones.renderZonePropertyPanel(zoneDiv, widget, _currentKnot, propChangeHandler);
      propPanel.appendChild(zoneDiv);
    }

    if (widget.type === 'speech-bubble' && window.designerComic) {
      var bubbleDiv = document.createElement('div');
      window.designerComic.renderBubbleEditor(bubbleDiv, widget, _currentKnot, propChangeHandler);
      propPanel.appendChild(bubbleDiv);
    }

    // Dedicated panel: Image
    if (widget.type === 'image') {
      var imgPanel = document.createElement('div');
      renderImagePanel(imgPanel, widget, propChangeHandler);
      propPanel.appendChild(imgPanel);
    }

    // Dedicated panel: Textbox
    if (widget.type === 'textbox') {
      var tbPanel = document.createElement('div');
      renderTextboxPanel(tbPanel, widget, _currentKnot, propChangeHandler);
      propPanel.appendChild(tbPanel);
    }

    // Dedicated panel: Media
    if (widget.type === 'media') {
      var mediaPanel = document.createElement('div');
      renderMediaPanel(mediaPanel, widget, propChangeHandler);
      propPanel.appendChild(mediaPanel);
    }

    // Dedicated panel: Hotspot
    if (widget.type === 'hotspot') {
      var hotPanel = document.createElement('div');
      renderHotspotPanel(hotPanel, widget, _currentKnot, propChangeHandler);
      propPanel.appendChild(hotPanel);
    }

    // Dedicated panel: Variable Display
    if (widget.type === 'variable-display') {
      var varPanel = document.createElement('div');
      renderVariablePanel(varPanel, widget, propChangeHandler);
      propPanel.appendChild(varPanel);
    }

    // Plugin widget editor panel
    if (window.designerPlugins && window.designerPlugins.isPluginWidget(widget.type)) {
      var pluginDef = window.designerPlugins.getWidgetPlugin(widget.type);
      if (pluginDef && typeof pluginDef.editorPanel === 'function') {
        var pluginDiv = document.createElement('div');
        pluginDiv.className = 'ds-prop-group';
        pluginDiv.innerHTML = '<div class="ds-prop-group-title">' + TSCore.escapeHtml(pluginDef.label) + ' Settings</div>';
        pluginDef.editorPanel(pluginDiv, widget, _currentKnot, propChangeHandler);
        propPanel.appendChild(pluginDiv);
      }
    }

    // Asset picker for image/media widgets
    if ((widget.type === 'image' || widget.type === 'media') && window.assetStore) {
      var assetDiv = document.createElement('div');
      renderAssetPicker(assetDiv, widget, widgetId);
      propPanel.appendChild(assetDiv);
    }

    // Typography panel for text-bearing widgets
    if (window.designerTypography && window.designerTypography.isTextWidget(widget.type)) {
      var typoGroup = window.designerStyleEditor ? window.designerStyleEditor.collapsibleGroup('Typography', false) : document.createElement('div');
      window.designerTypography.renderPanel(typoGroup, widget, _currentKnot, propChangeHandler);
      propPanel.appendChild(typoGroup);
    }

    // Effects panel for all widgets
    if (window.designerEffects) {
      var fxGroup = window.designerStyleEditor ? window.designerStyleEditor.collapsibleGroup('Effects', false) : document.createElement('div');
      window.designerEffects.renderPanel(fxGroup, widget, _currentKnot, propChangeHandler);
      propPanel.appendChild(fxGroup);
    }

    // Use visual style editor if available, otherwise fall back to raw inputs
    if (window.designerStyleEditor) {
      var stylePanel = window.designerStyleEditor.buildStylePanel(widget, _currentKnot, function (wid, path, value) {
        applyPropertyChange(wid, path, value, typeof value === 'number' ? 'number' : (typeof value === 'boolean' ? 'checkbox' : 'text'));
      });
      propPanel.appendChild(stylePanel);
    }

    // Binding section (skip for shapes — handled by shape's own text controls)
    var bindingHtml = '';
    if (widget.binding && widget.type !== 'shape') {
      bindingHtml += '<div class="ds-prop-group ds-collapsed"><div class="ds-prop-group-title ds-collapsible">Binding</div>';
      bindingHtml += '<div class="ds-prop-row"><span class="ds-prop-label">Source</span><span class="ds-prop-value">' + TSCore.escapeHtml(widget.binding.source || 'none') + '</span></div>';

      // Passage binding — paragraph picker dropdown
      if (widget.binding.source === 'passage') {
        var mode = (widget.binding.paragraphIndex !== undefined && widget.binding.paragraphIndex !== null) ? 'single' : 'all';
        bindingHtml += '<div class="ds-prop-row"><label class="ds-prop-label">Paragraphs</label>' +
          '<select class="ds-prop-input ds-paragraph-mode" data-widget-id="' + widgetId + '">' +
          '<option value="all"' + (mode === 'all' ? ' selected' : '') + '>All</option>' +
          '<option value="single"' + (mode === 'single' ? ' selected' : '') + '>Single</option>' +
          '</select></div>';
        if (mode === 'single') {
          // Rich paragraph dropdown using shared helper
          var paraOpts = window.designerStyleEditor ? window.designerStyleEditor.buildParagraphOptions(_currentKnot) : [];
          bindingHtml += '<div class="ds-prop-row"><label class="ds-prop-label">Paragraph</label>' +
            '<select class="ds-prop-input" data-path="binding.paragraphIndex" data-input-type="number">';
          for (var po = 0; po < paraOpts.length; po++) {
            if (paraOpts[po].value === '-1') continue; // skip "All" since we're in single mode
            bindingHtml += '<option value="' + paraOpts[po].value + '"' +
              (String(widget.binding.paragraphIndex) === paraOpts[po].value ? ' selected' : '') + '>' +
              TSCore.escapeHtml(paraOpts[po].label) + '</option>';
          }
          bindingHtml += '</select></div>';
        }
      }

      if (widget.binding.choiceIndex !== undefined) {
        // Rich choice dropdown from parsed knot data
        var knotChoices = state.parsedData && state.parsedData.knots && state.parsedData.knots[_currentKnot] &&
          state.parsedData.knots[_currentKnot].choices ? state.parsedData.knots[_currentKnot].choices : [];
        bindingHtml += '<div class="ds-prop-row"><label class="ds-prop-label">Choice</label>' +
          '<select class="ds-prop-input" data-path="binding.choiceIndex" data-input-type="number">';
        for (var ci = 0; ci < knotChoices.length; ci++) {
          var choicePreview = (knotChoices[ci].text || 'Choice ' + ci);
          if (choicePreview.length > 35) choicePreview = choicePreview.substring(0, 32) + '...';
          bindingHtml += '<option value="' + ci + '"' + (widget.binding.choiceIndex === ci ? ' selected' : '') + '>' +
            TSCore.escapeHtml('#' + ci + ': ' + choicePreview) + '</option>';
        }
        if (knotChoices.length === 0) {
          bindingHtml += '<option value="' + (widget.binding.choiceIndex || 0) + '" selected>Choice #' + (widget.binding.choiceIndex || 0) + '</option>';
        }
        bindingHtml += '</select></div>';
      }
      if (widget.binding.variableName !== undefined) {
        // Rich variable dropdown from parsed data
        var varNames = state.parsedData && state.parsedData.variables ? Object.keys(state.parsedData.variables) : [];
        bindingHtml += '<div class="ds-prop-row"><label class="ds-prop-label">Variable</label>' +
          '<select class="ds-prop-input" data-path="binding.variableName" data-input-type="text">' +
          '<option value="">\u2014 Select \u2014</option>';
        for (var vi = 0; vi < varNames.length; vi++) {
          bindingHtml += '<option value="' + TSCore.escapeHtml(varNames[vi]) + '"' +
            (widget.binding.variableName === varNames[vi] ? ' selected' : '') + '>' +
            TSCore.escapeHtml(varNames[vi]) + '</option>';
        }
        bindingHtml += '</select></div>';
      }
      if (widget.binding.characterKey !== undefined) {
        // Rich character dropdown from story characters
        var chars = state.characters || [];
        bindingHtml += '<div class="ds-prop-row"><label class="ds-prop-label">Character</label>' +
          '<select class="ds-prop-input" data-path="binding.characterKey" data-input-type="text">' +
          '<option value="">Auto-detect</option>';
        for (var chi = 0; chi < chars.length; chi++) {
          var charKey = (chars[chi].key || chars[chi].name || '').toLowerCase();
          bindingHtml += '<option value="' + TSCore.escapeHtml(charKey) + '"' +
            ((widget.binding.characterKey || '').toLowerCase() === charKey ? ' selected' : '') + '>' +
            TSCore.escapeHtml(chars[chi].name || charKey) + '</option>';
        }
        bindingHtml += '</select></div>';
      }
      bindingHtml += '</div>';
    }

    // Type-specific props (skip keys already managed by dedicated panels)
    var HANDLED_PROPS = {
      'shape': ['shapeType', 'fill', 'stroke', 'strokeWidth', 'rotation', 'text', 'fontSize', 'fontColor', 'textAlign', 'textVerticalAlign', 'assetRef', 'imageFit'],
      'frame': ['assetRef', 'fillMode', 'maskShape', 'cornerRadius', 'focalPoint'],
      'speech-bubble': ['shape', 'tailDirection', 'text'],
      'choices': ['layout', 'buttonStyle', 'gap', 'animation', 'hoverStyle', 'activeStyle'],
      'sprite': ['mood', 'flipX'],
      'media': ['controls', 'loop', 'autoplay', 'muted', 'volume'],
      'image': ['fit', 'assetRef', 'altText'],
      'textbox': ['text', 'overflow'],
      'hotspot': ['cursor', 'hoverStyle', 'tooltip'],
      'variable-display': ['prefix', 'suffix', 'format', 'displayMode', 'barMin', 'barMax', 'barColor']
    };
    var handledSet = HANDLED_PROPS[widget.type] || [];
    if (widget.props && Object.keys(widget.props).length > 0) {
      var unhandledHtml = '';
      Object.keys(widget.props).forEach(function (key) {
        if (handledSet.indexOf(key) !== -1) return;
        var val = widget.props[key];
        if (typeof val === 'boolean') {
          unhandledHtml += propCheckbox(key, 'props.' + key, val);
        } else if (typeof val === 'object') {
          // Skip complex objects
        } else {
          unhandledHtml += propRow(key, 'props.' + key, val || '', typeof val === 'number' ? 'number' : 'text');
        }
      });
      if (unhandledHtml) {
        bindingHtml += '<div class="ds-prop-group ds-collapsed"><div class="ds-prop-group-title ds-collapsible">Type Settings</div>';
        bindingHtml += unhandledHtml;
        bindingHtml += '</div>';
      }
    }

    if (bindingHtml) {
      var bindingDiv = document.createElement('div');
      bindingDiv.innerHTML = bindingHtml;
      // Bind collapsible click handlers for HTML-rendered sections
      var collapsibleHeaders = bindingDiv.querySelectorAll('.ds-prop-group-title.ds-collapsible');
      for (var ch = 0; ch < collapsibleHeaders.length; ch++) {
        collapsibleHeaders[ch].addEventListener('click', function () {
          this.parentElement.classList.toggle('ds-collapsed');
        });
      }
      propPanel.appendChild(bindingDiv);
    }

    // Bind change events for raw inputs (binding/props sections)
    var inputs = propPanel.querySelectorAll('.ds-prop-input');
    for (var i = 0; i < inputs.length; i++) {
      inputs[i].addEventListener('change', function () {
        if (this.classList.contains('ds-paragraph-mode')) return; // handled separately
        if (!this.dataset.path) return; // skip inputs without a path
        applyPropertyChange(widgetId, this.dataset.path, this.type === 'checkbox' ? this.checked : this.value, this.dataset.inputType || 'text');
      });
    }

    // Bind paragraph mode selector
    var paraMode = propPanel.querySelector('.ds-paragraph-mode');
    if (paraMode) {
      paraMode.addEventListener('change', function () {
        var wid = this.dataset.widgetId;
        if (!wid || !_currentKnot) return;
        var w = window.designerData.getWidget(_currentKnot, wid);
        if (!w || !w.binding) return;

        if (window.designerHistory) {
          window.designerHistory.pushSceneSnapshot(_currentKnot, 'Change paragraph mode');
        }

        if (this.value === 'single') {
          w.binding.paragraphIndex = 0;
          delete w.binding.paragraphRange;
        } else {
          delete w.binding.paragraphIndex;
          w.binding.paragraphRange = [0, -1];
        }
        window.designerData.updateWidget(_currentKnot, wid, { binding: w.binding });
        refreshPreview();
        showPropertyInspector(wid);
      });
    }
  }

  function propRow(label, path, value, inputType, hint) {
    var type = inputType === 'color' ? 'color' : (inputType === 'number' ? 'number' : 'text');
    var step = inputType === 'number' ? ' step="1"' : '';
    if (path.indexOf('style.opacity') !== -1) step = ' step="0.1" min="0" max="1"';
    var hintHtml = hint ? '<span class="ds-prop-hint">' + hint + '</span>' : '';
    return '<div class="ds-prop-row">' +
      '<label class="ds-prop-label">' + label + '</label>' +
      '<input class="ds-prop-input" type="' + type + '" data-path="' + path + '" data-input-type="' + inputType + '" value="' + TSCore.escapeHtml(String(value)) + '"' + step + '>' +
      hintHtml +
      '</div>';
  }

  function propCheckbox(label, path, checked) {
    return '<div class="ds-prop-row">' +
      '<label class="ds-prop-label">' + label + '</label>' +
      '<input class="ds-prop-input" type="checkbox" data-path="' + path + '" data-input-type="checkbox"' + (checked ? ' checked' : '') + '>' +
      '</div>';
  }

  // Debounce timer for persisting property changes (undo + data model).
  // Live DOM updates happen instantly; persistence is batched.
  var _propCommitTimer = null;
  var _propCommitPending = null;

  function applyPropertyChange(widgetId, path, value, inputType) {
    if (!_currentKnot || !widgetId) return;

    // Parse value
    if (inputType === 'number') {
      value = parseFloat(value) || 0;
    } else if (inputType === 'checkbox') {
      value = !!value;
    }

    // Build nested update object from dot path
    var parts = path.split('.');
    var update = {};
    var current = update;
    for (var i = 0; i < parts.length - 1; i++) {
      current[parts[i]] = {};
      current = current[parts[i]];
    }
    current[parts[parts.length - 1]] = value;

    var hasLiveHandler = !!LIVE_STYLE_MAP[path];
    if (hasLiveHandler) {
      liveUpdateWidgetDOM(widgetId, path, value);
    }

    // Debounce persistence + undo: batch rapid changes (color pickers, sliders)
    // into a single undo entry and data write
    if (_propCommitTimer) clearTimeout(_propCommitTimer);

    // Capture the first old value for undo (before any changes in this batch)
    if (!_propCommitPending || _propCommitPending.widgetId !== widgetId || _propCommitPending.path !== path) {
      var widget = window.designerData.getWidget(_currentKnot, widgetId);
      var oldVal = widget;
      if (widget) {
        for (var p = 0; p < parts.length; p++) {
          oldVal = oldVal && oldVal[parts[p]];
        }
      }
      _propCommitPending = { widgetId: widgetId, path: path, oldValue: oldVal, knotName: _currentKnot };
    }

    // Store latest value for the debounced commit
    _propCommitPending.newValue = value;
    _propCommitPending.update = update;

    if (!hasLiveHandler) {
      // Props/binding paths have no live DOM handler — commit immediately
      // so refreshPreview() sees the updated data model
      commitPropertyChange();
      refreshPreview();
    } else {
      // Style paths: debounce to batch rapid slider/picker changes
      _propCommitTimer = setTimeout(function () {
        commitPropertyChange();
      }, 250);
    }
  }

  function commitPropertyChange() {
    if (!_propCommitPending) return;
    var pending = _propCommitPending;
    _propCommitPending = null;
    _propCommitTimer = null;

    // Build undo entry from first old value → final new value
    if (window.designerHistory) {
      var parts = pending.path.split('.');
      var oldUpdate = {};
      var oldCurrent = oldUpdate;
      for (var q = 0; q < parts.length - 1; q++) {
        oldCurrent[parts[q]] = {};
        oldCurrent = oldCurrent[parts[q]];
      }
      oldCurrent[parts[parts.length - 1]] = pending.oldValue;
      window.designerHistory.pushWidgetChange(pending.knotName, pending.widgetId,
        'Change ' + pending.path, oldUpdate, pending.update);
    }

    // Persist to data model
    window.designerData.updateWidget(pending.knotName, pending.widgetId, pending.update);
  }

  // Live DOM update map — applies style changes instantly without re-render
  var LIVE_STYLE_MAP = {
    'rect.x': function (el, v) { el.style.left = v + '%'; },
    'rect.y': function (el, v) { el.style.top = v + '%'; },
    'rect.w': function (el, v) { el.style.width = v + '%'; },
    'rect.h': function (el, v) { el.style.height = v + '%'; },
    'style.opacity': function (el, v) { el.style.opacity = v; },
    'style.backgroundColor': function (el, v) { el.style.backgroundColor = v; },
    'style.border': function (el, v) { el.style.border = v; },
    'style.borderRadius': function (el, v) { el.style.borderRadius = v + 'px'; },
    'style.fontSize': function (el, v) { el.style.fontSize = v + 'px'; },
    'style.color': function (el, v) { el.style.color = v; },
    'style.padding': function (el, v) { el.style.padding = v + 'px'; },
    'zIndex': function (el, v) { el.style.zIndex = v; },
    'visible': function (el, v) { el.style.opacity = v ? '1' : '0'; el.style.pointerEvents = v ? '' : 'none'; },
    'style.textAlign': function (el, v) { el.style.textAlign = v; },
    'style.textShadow': function (el, v) { el.style.textShadow = v || ''; },
    'style.lineHeight': function (el, v) { el.style.lineHeight = v; },
    'style.letterSpacing': function (el, v) { el.style.letterSpacing = v; },
    'style.fontWeight': function (el, v) { el.style.fontWeight = v; },
    'style.textTransform': function (el, v) { el.style.textTransform = v || ''; },
    'style.webkitTextStroke': function (el, v) { el.style.webkitTextStroke = v || ''; },
    'style.clipPath': function (el, v) { el.style.clipPath = v || ''; el.style.webkitClipPath = v || ''; },
    'style.transform': function (el, v) { el.style.transform = v || ''; },
    'style.filter': function (el, v) { el.style.filter = v || ''; },
    'style.backdropFilter': function (el, v) { el.style.backdropFilter = v || ''; el.style.webkitBackdropFilter = v || ''; },
    'style.mixBlendMode': function (el, v) { el.style.mixBlendMode = v || ''; },
    'style.fontFamily': function (el, v) { el.style.fontFamily = v || ''; },
    'style.boxShadow': function (el, v) { el.style.boxShadow = v || ''; },
    'style.borderTop': function (el, v) { el.style.borderTop = v || ''; },
    'style.borderRight': function (el, v) { el.style.borderRight = v || ''; },
    'style.borderBottom': function (el, v) { el.style.borderBottom = v || ''; },
    'style.borderLeft': function (el, v) { el.style.borderLeft = v || ''; },
    'style.backgroundImage': function (el, v) { el.style.backgroundImage = v || ''; if (v) { el.style.backgroundRepeat = 'no-repeat'; } },
    'style.backgroundSize': function (el, v) { el.style.backgroundSize = v || 'cover'; },
    'style.backgroundPosition': function (el, v) { el.style.backgroundPosition = v || 'center'; },
    'style.clipPath': function (el, v) { el.style.clipPath = v || ''; },
    'style.transform': function (el, v) { el.style.transform = v || ''; }
  };

  function liveUpdateWidgetDOM(widgetId, path, value) {
    var el = dom.designerCanvas && dom.designerCanvas.querySelector('[data-widget-id="' + widgetId + '"]');
    if (!el) return;

    var handler = LIVE_STYLE_MAP[path];
    if (handler) {
      handler(el, value);
    } else if (path.indexOf('binding.') === 0 || path.indexOf('props.') === 0) {
      refreshPreview();
    }
  }

  // ── Copy / Paste Widget Style ─────────────────────────────

  var _styleClipboard = null;
  var _styleClipboardType = null;
  var _toolbarDropdownsInitialized = false;

  function copyWidgetStyle(widgetId) {
    if (!_currentKnot || !widgetId) return;
    var widget = window.designerData.getWidget(_currentKnot, widgetId);
    if (!widget || !widget.style) return;
    _styleClipboard = JSON.parse(JSON.stringify(widget.style));
    _styleClipboardType = widget.type;
    // Re-render inspector to enable paste button
    showPropertyInspector(widgetId);
  }

  function pasteWidgetStyle(widgetId) {
    if (!_currentKnot || !widgetId || !_styleClipboard) return;

    if (window.designerHistory) {
      window.designerHistory.pushSceneSnapshot(_currentKnot, 'Paste style onto widget');
    }

    window.designerData.updateWidget(_currentKnot, widgetId, {
      style: JSON.parse(JSON.stringify(_styleClipboard))
    });

    refreshPreview();
    showPropertyInspector(widgetId);
  }

  function pasteStyleToAllMatching() {
    if (!_styleClipboard || !_styleClipboardType) return;
    var sf = window.designerData.getSceneFile();
    if (!sf || !sf.scenes) return;

    // Count matches first
    var count = 0;
    var genCount = 0;
    var knotNames = Object.keys(sf.scenes);
    for (var i = 0; i < knotNames.length; i++) {
      var scene = window.designerData.getScene(knotNames[i]);
      if (!scene || !scene.widgets) continue;
      for (var j = 0; j < scene.widgets.length; j++) {
        if (scene.widgets[j].type === _styleClipboardType) {
          count++;
          if (scene.widgets[j].id.indexOf('gen_') === 0) genCount++;
        }
      }
    }

    if (count === 0) {
      if (window.editor && window.editor.showToast) window.editor.showToast('No ' + getWidgetTypeLabel(_styleClipboardType) + ' widgets found');
      return;
    }

    var msg = 'Paste style to all ' + count + ' ' + getWidgetTypeLabel(_styleClipboardType) + ' widget(s) across ' + knotNames.length + ' scene(s)?';
    if (genCount > 0) msg += '\n\nNote: ' + genCount + ' of these are auto-generated and will reset on scene regeneration.';
    if (!confirm(msg)) return;

    if (window.designerHistory) {
      window.designerHistory.pushSceneSnapshot(_currentKnot, 'Paste style to all ' + _styleClipboardType);
    }

    var styleCopy = JSON.stringify(_styleClipboard);
    for (var k = 0; k < knotNames.length; k++) {
      var sc = window.designerData.getScene(knotNames[k]);
      if (!sc || !sc.widgets) continue;
      for (var w = 0; w < sc.widgets.length; w++) {
        if (sc.widgets[w].type === _styleClipboardType) {
          window.designerData.updateWidget(knotNames[k], sc.widgets[w].id, { style: JSON.parse(styleCopy) });
        }
      }
    }

    refreshPreview();
    if (window.designerSceneStrip) window.designerSceneStrip.render();
    if (window.editor && window.editor.showToast) window.editor.showToast('Pasted style to ' + count + ' ' + getWidgetTypeLabel(_styleClipboardType) + ' widget(s)');
  }

  // ── Reset Widget to Defaults ────────────────────────────────

  function resetWidgetToDefaults(widgetId) {
    if (!_currentKnot || !widgetId) return;
    var widget = window.designerData.getWidget(_currentKnot, widgetId);
    if (!widget) return;

    if (!confirm('Reset all style and properties to defaults for this ' + getWidgetTypeLabel(widget.type) + '?')) return;

    // Snapshot for undo
    if (window.designerHistory) {
      window.designerHistory.pushSceneSnapshot(_currentKnot, 'Reset ' + widget.type + ' to defaults');
    }

    var defaults = getWidgetDefaults(widget.type);

    // Reset style
    if (defaults.style) {
      window.designerData.updateWidget(_currentKnot, widgetId, { style: defaults.style });
    }

    // Reset props (but preserve binding)
    if (defaults.props) {
      window.designerData.updateWidget(_currentKnot, widgetId, { props: defaults.props });
    }

    // Refresh
    refreshPreview();
    showPropertyInspector(widgetId);
  }

  // ── Frame Property Panel ────────────────────────────────────

  // ── Dedicated Widget Panels ──────────────────────────────────

  function renderImagePanel(container, widget, onPropertyChange) {
    var props = widget.props || {};
    var html = '<div class="ds-prop-group"><div class="ds-prop-group-title">Image Settings</div>';

    html += '<div class="ds-prop-row"><label class="ds-prop-label">Fit Mode</label>';
    html += '<select class="ds-prop-input" id="ds-image-fit">';
    var fits = ['cover', 'contain', 'fill', 'scale-down', 'none'];
    fits.forEach(function (f) {
      html += '<option value="' + f + '"' + ((props.fit || 'cover') === f ? ' selected' : '') + '>' + f.charAt(0).toUpperCase() + f.slice(1) + '</option>';
    });
    html += '</select></div>';

    html += '<div class="ds-prop-row"><label class="ds-prop-label">Alt Text</label>';
    html += '<input class="ds-prop-input" type="text" id="ds-image-alt" value="' + TSCore.escapeHtml(props.altText || '') + '" placeholder="Describe the image"></div>';

    html += '</div>';
    container.innerHTML = html;

    var fitSel = container.querySelector('#ds-image-fit');
    if (fitSel) fitSel.addEventListener('change', function () {
      onPropertyChange(widget.id, 'props.fit', this.value);
    });
    var altInput = container.querySelector('#ds-image-alt');
    if (altInput) altInput.addEventListener('change', function () {
      onPropertyChange(widget.id, 'props.altText', this.value || null);
    });
  }

  function renderTextboxPanel(container, widget, knotName, onPropertyChange) {
    var props = widget.props || {};
    var se = window.designerStyleEditor;
    if (!se) return;

    var group = se.collapsibleGroup('Text Box', true);

    var hasBinding = widget.binding && widget.binding.source === 'passage';
    var textMode = hasBinding ? 'bound' : 'custom';

    group.appendChild(se.selectInput('Text Source', [
      { value: 'custom', label: 'Custom Text' },
      { value: 'bound', label: 'Story Text' }
    ], textMode, function (mode) {
      if (mode === 'custom') {
        onPropertyChange(widget.id, 'binding', null);
        onPropertyChange(widget.id, 'props.text', props.text || 'Text here');
      } else {
        onPropertyChange(widget.id, 'binding', { source: 'passage', paragraphIndex: 0 });
      }
      setTimeout(function () {
        if (window.designerPanel && window.designerPanel.selectWidget) {
          window.designerPanel.selectWidget(widget.id);
        }
      }, 50);
    }));

    if (textMode === 'custom') {
      group.appendChild(se.textInput('Text', props.text || '', 'Enter text...', function (val) {
        onPropertyChange(widget.id, 'props.text', val);
      }));
    } else if (textMode === 'bound') {
      var paraOpts = se.buildParagraphOptions(knotName);
      var curIdx = (widget.binding && widget.binding.paragraphIndex !== undefined) ? String(widget.binding.paragraphIndex) : '-1';
      group.appendChild(se.selectInput('Paragraph', paraOpts, curIdx, function (val) {
        var idx = parseInt(val, 10);
        if (idx < 0) {
          onPropertyChange(widget.id, 'binding', { source: 'passage' });
        } else {
          onPropertyChange(widget.id, 'binding.paragraphIndex', idx);
        }
      }));
    }

    group.appendChild(se.selectInput('Overflow', [
      { value: 'hidden', label: 'Clip' },
      { value: 'auto', label: 'Scroll' },
      { value: 'visible', label: 'Visible' }
    ], props.overflow || 'hidden', function (val) {
      onPropertyChange(widget.id, 'props.overflow', val);
    }));

    container.appendChild(group);
  }

  function renderMediaPanel(container, widget, onPropertyChange) {
    var props = widget.props || {};
    var se = window.designerStyleEditor;
    if (!se) return;

    var group = se.collapsibleGroup('Media Settings', true);
    group.appendChild(se.toggleSwitch('Show Controls', props.controls !== false, function (val) {
      onPropertyChange(widget.id, 'props.controls', val);
    }));
    group.appendChild(se.toggleSwitch('Loop', !!props.loop, function (val) {
      onPropertyChange(widget.id, 'props.loop', val);
    }));
    group.appendChild(se.toggleSwitch('Autoplay', !!props.autoplay, function (val) {
      onPropertyChange(widget.id, 'props.autoplay', val);
    }));
    group.appendChild(se.toggleSwitch('Muted', !!props.muted, function (val) {
      onPropertyChange(widget.id, 'props.muted', val);
    }));
    group.appendChild(se.rangeSlider('Volume', 0, 1, 0.1, props.volume !== undefined ? props.volume : 1, '', function (val) {
      onPropertyChange(widget.id, 'props.volume', val);
    }));
    container.appendChild(group);
  }

  function renderHotspotPanel(container, widget, knotName, onPropertyChange) {
    var props = widget.props || {};
    var se = window.designerStyleEditor;
    if (!se) return;

    var group = se.collapsibleGroup('Hotspot Settings', true);

    // Choice binding dropdown
    if (widget.binding && widget.binding.source === 'choice') {
      var knotChoices = state.parsedData && state.parsedData.knots && state.parsedData.knots[knotName] &&
        state.parsedData.knots[knotName].choices ? state.parsedData.knots[knotName].choices : [];
      var choiceOpts = [];
      for (var i = 0; i < knotChoices.length; i++) {
        var preview = (knotChoices[i].text || 'Choice ' + i);
        if (preview.length > 35) preview = preview.substring(0, 32) + '...';
        choiceOpts.push({ value: String(i), label: '#' + i + ': ' + preview });
      }
      if (choiceOpts.length === 0) {
        choiceOpts.push({ value: String(widget.binding.choiceIndex || 0), label: 'Choice #' + (widget.binding.choiceIndex || 0) });
      }
      group.appendChild(se.selectInput('Linked Choice', choiceOpts, String(widget.binding.choiceIndex || 0), function (val) {
        onPropertyChange(widget.id, 'binding.choiceIndex', parseInt(val, 10));
      }));
    }

    group.appendChild(se.selectInput('Cursor', [
      { value: 'pointer', label: 'Pointer' },
      { value: 'crosshair', label: 'Crosshair' },
      { value: 'grab', label: 'Grab' },
      { value: 'help', label: 'Help' },
      { value: 'default', label: 'Default' }
    ], props.cursor || 'pointer', function (val) {
      onPropertyChange(widget.id, 'props.cursor', val);
    }));

    group.appendChild(se.textInput('Tooltip', props.tooltip || '', 'Hover text...', function (val) {
      onPropertyChange(widget.id, 'props.tooltip', val || null);
    }));

    container.appendChild(group);
  }

  function renderVariablePanel(container, widget, onPropertyChange) {
    var props = widget.props || {};
    var se = window.designerStyleEditor;
    if (!se) return;

    var group = se.collapsibleGroup('Variable Settings', true);

    // Variable name dropdown
    var varNames = state.parsedData && state.parsedData.variables ? Object.keys(state.parsedData.variables) : [];
    var varOpts = [{ value: '', label: '\u2014 Select \u2014' }];
    for (var i = 0; i < varNames.length; i++) {
      varOpts.push({ value: varNames[i], label: varNames[i] });
    }
    group.appendChild(se.selectInput('Variable', varOpts, (widget.binding && widget.binding.variableName) || '', function (val) {
      onPropertyChange(widget.id, 'binding.variableName', val || '');
    }));

    group.appendChild(se.selectInput('Display Mode', [
      { value: 'text', label: 'Text' },
      { value: 'progress', label: 'Progress Bar' }
    ], props.displayMode || 'text', function (val) {
      onPropertyChange(widget.id, 'props.displayMode', val);
      setTimeout(function () {
        if (window.designerPanel && window.designerPanel.selectWidget) {
          window.designerPanel.selectWidget(widget.id);
        }
      }, 50);
    }));

    group.appendChild(se.textInput('Prefix', props.prefix || '', 'e.g. HP: ', function (val) {
      onPropertyChange(widget.id, 'props.prefix', val || null);
    }));
    group.appendChild(se.textInput('Suffix', props.suffix || '', 'e.g. / 100', function (val) {
      onPropertyChange(widget.id, 'props.suffix', val || null);
    }));

    if (props.displayMode === 'progress') {
      group.appendChild(se.numberInput('Min', props.barMin || 0, 0, 9999, 1, '', function (val) {
        onPropertyChange(widget.id, 'props.barMin', val);
      }));
      group.appendChild(se.numberInput('Max', props.barMax || 100, 1, 9999, 1, '', function (val) {
        onPropertyChange(widget.id, 'props.barMax', val);
      }));
      group.appendChild(se.colorPicker('Bar Color', props.barColor || '#4a90d9', function (val) {
        onPropertyChange(widget.id, 'props.barColor', val);
      }));
    }

    container.appendChild(group);
  }

  function renderFramePanel(container, widget, onPropertyChange) {
    var props = widget.props || {};
    var html = '<div class="ds-prop-group"><div class="ds-prop-group-title">Frame Settings</div>';

    // Fill mode
    html += '<div class="ds-prop-row"><label class="ds-prop-label">Fill Mode</label>';
    html += '<select class="ds-prop-input" id="ds-frame-fill">';
    var fills = ['cover', 'contain', 'fill', 'none'];
    fills.forEach(function (f) {
      html += '<option value="' + f + '"' + (props.fillMode === f ? ' selected' : '') + '>' + f.charAt(0).toUpperCase() + f.slice(1) + '</option>';
    });
    html += '</select></div>';

    // Mask shape
    html += '<div class="ds-prop-row"><label class="ds-prop-label">Shape</label>';
    html += '<select class="ds-prop-input" id="ds-frame-shape">';
    var shapes = [
      { id: 'rectangle', name: 'Rectangle' },
      { id: 'rounded', name: 'Rounded' },
      { id: 'circle', name: 'Circle' }
    ];
    shapes.forEach(function (s) {
      html += '<option value="' + s.id + '"' + (props.maskShape === s.id ? ' selected' : '') + '>' + s.name + '</option>';
    });
    html += '</select></div>';

    // Corner radius (shown only for rounded)
    if (props.maskShape === 'rounded') {
      html += '<div class="ds-prop-row"><label class="ds-prop-label">Corner Radius</label>';
      html += '<input class="ds-prop-input" type="number" id="ds-frame-radius" value="' + (props.cornerRadius || 12) + '" min="0" step="2"></div>';
    }

    // Focal point
    html += '<div class="ds-prop-row"><label class="ds-prop-label">Focal Point</label>';
    html += '<select class="ds-prop-input" id="ds-frame-focal">';
    var focals = ['center', 'top', 'bottom', 'left', 'right', 'top left', 'top right', 'bottom left', 'bottom right'];
    focals.forEach(function (f) {
      html += '<option value="' + f + '"' + ((props.focalPoint || 'center') === f ? ' selected' : '') + '>' + f.charAt(0).toUpperCase() + f.slice(1) + '</option>';
    });
    html += '</select></div>';

    // Current image
    if (props.assetRef) {
      html += '<div class="ds-prop-row"><label class="ds-prop-label">Image</label>';
      html += '<span class="ds-prop-value" style="font-size:11px;opacity:0.7">' + TSCore.escapeHtml(props.assetRef) + '</span></div>';
      html += '<div class="ds-prop-row"><button class="btn btn-small" id="ds-frame-clear">Clear Image</button></div>';
    } else {
      html += '<div class="ds-prop-row"><span class="ds-prop-hint">Drag an image onto this frame to fill it</span></div>';
    }

    html += '</div>';
    container.innerHTML = html;

    // Bind events
    var fillSelect = container.querySelector('#ds-frame-fill');
    if (fillSelect) fillSelect.addEventListener('change', function () {
      onPropertyChange(widget.id, 'props.fillMode', this.value);
    });
    var shapeSelect = container.querySelector('#ds-frame-shape');
    if (shapeSelect) shapeSelect.addEventListener('change', function () {
      onPropertyChange(widget.id, 'props.maskShape', this.value);
      refreshPreview();
      showPropertyInspector(widget.id); // re-render to show/hide corner radius
    });
    var radiusInput = container.querySelector('#ds-frame-radius');
    if (radiusInput) radiusInput.addEventListener('change', function () {
      onPropertyChange(widget.id, 'props.cornerRadius', parseInt(this.value, 10) || 0);
    });
    var focalSelect = container.querySelector('#ds-frame-focal');
    if (focalSelect) focalSelect.addEventListener('change', function () {
      onPropertyChange(widget.id, 'props.focalPoint', this.value);
    });
    var clearBtn = container.querySelector('#ds-frame-clear');
    if (clearBtn) clearBtn.addEventListener('click', function () {
      onPropertyChange(widget.id, 'props.assetRef', null);
      refreshPreview();
      showPropertyInspector(widget.id);
    });
  }

  // ── Asset Picker (for image/media widgets) ──────────────────

  function renderAssetPicker(container, widget, widgetId) {
    var filterCat = widget.type === 'image' ? 'image' : null;
    var currentRef = (widget.props && widget.props.assetRef) || '';

    window.assetStore.getAll(function (err, allAssets) {
      var assets = allAssets || [];
      if (filterCat) {
        assets = assets.filter(function (a) { return a.category === filterCat; });
      }

      var html = '<div class="ds-prop-group"><div class="ds-prop-group-title">Asset</div>';

      // Current asset display
      if (currentRef) {
        html += '<div class="ds-prop-row"><span class="ds-prop-label">Current</span><span class="ds-prop-value" style="font-size:10px;opacity:0.7">' +
          TSCore.escapeHtml(currentRef.length > 30 ? '...' + currentRef.slice(-25) : currentRef) + '</span></div>';
      }

      // Asset select dropdown
      html += '<div class="ds-prop-row"><label class="ds-prop-label">Select</label>';
      html += '<select class="ds-prop-input ds-asset-picker" data-widget-id="' + widgetId + '">';
      html += '<option value="">— None —</option>';
      assets.forEach(function (a) {
        var selected = currentRef === '#asset:' + a.id ? ' selected' : '';
        html += '<option value="#asset:' + a.id + '"' + selected + '>' + TSCore.escapeHtml(a.name) + '</option>';
      });
      html += '</select></div>';

      // Browse button to import new file
      html += '<div class="ds-prop-row"><label class="ds-prop-label"></label>';
      html += '<button class="ds-asset-browse-btn" data-widget-id="' + widgetId + '">Browse...</button></div>';

      // Fit mode for images
      if (widget.type === 'image') {
        var fit = (widget.props && widget.props.fit) || 'cover';
        html += '<div class="ds-prop-row"><label class="ds-prop-label">Fit</label>';
        html += '<select class="ds-prop-input" data-path="props.fit" data-input-type="text">';
        ['cover', 'contain', 'fill', 'scale-down'].forEach(function (f) {
          html += '<option value="' + f + '"' + (fit === f ? ' selected' : '') + '>' + f + '</option>';
        });
        html += '</select></div>';
      }

      html += '</div>';
      container.innerHTML = html;

      // Bind asset picker change
      var picker = container.querySelector('.ds-asset-picker');
      if (picker) {
        picker.addEventListener('change', function () {
          var ref = this.value;
          if (window.designerHistory) {
            window.designerHistory.pushWidgetChange(_currentKnot, widgetId, 'Change asset',
              { props: { assetRef: currentRef } }, { props: { assetRef: ref } });
          }
          window.designerData.updateWidget(_currentKnot, widgetId, { props: { assetRef: ref } });
          // Prewarm and refresh
          if (ref && window.assetStore) {
            window.assetStore.resolve(ref, function () {
              refreshPreview();
            });
          } else {
            refreshPreview();
          }
        });
      }

      // Bind browse button
      var browseBtn = container.querySelector('.ds-asset-browse-btn');
      if (browseBtn) {
        browseBtn.addEventListener('click', function () {
          var accept = widget.type === 'image' ? 'image/*' : 'image/*,audio/*,video/*';
          var input = document.createElement('input');
          input.type = 'file';
          input.accept = accept;
          input.onchange = function () {
            if (!input.files.length) return;
            var _sid = window.designerData ? window.designerData.getStoryId() : null;
            window.assetStore.importFile(input.files[0], { scope: 'story', storyId: _sid }, function (err, meta) {
              if (!meta) return;
              var ref = '#asset:' + meta.id;
              window.designerData.updateWidget(_currentKnot, widgetId, { props: { assetRef: ref } });
              window.assetStore.resolve(ref, function () {
                refreshPreview();
                showPropertyInspector(widgetId);
              });
            });
          };
          input.click();
        });
      }

      // Bind fit/other prop inputs
      var inputs = container.querySelectorAll('.ds-prop-input:not(.ds-asset-picker)');
      for (var i = 0; i < inputs.length; i++) {
        inputs[i].addEventListener('change', function () {
          applyPropertyChange(widgetId, this.dataset.path, this.value, this.dataset.inputType || 'text');
        });
      }
    });
  }

  // ── Add Widget ──────────────────────────────────────────────

  function addWidgetOfType(widgetType, dropRect, parentZoneId) {
    if (!_currentKnot) return;

    // Ensure scene exists
    var scene = window.designerData.getScene(_currentKnot);
    if (!scene) {
      scene = window.designerData.createDefaultScene(_currentKnot, 'blank');
    }

    var defaults = getWidgetDefaults(widgetType);
    // Override position if dropped at a specific location
    if (dropRect) {
      defaults.rect = defaults.rect || {};
      defaults.rect.x = dropRect.x;
      defaults.rect.y = dropRect.y;
    }

    // Set z-index above existing widgets so new ones appear on top
    var maxZ = 0;
    if (scene.widgets) {
      for (var zi = 0; zi < scene.widgets.length; zi++) {
        if ((scene.widgets[zi].zIndex || 0) > maxZ) maxZ = scene.widgets[zi].zIndex || 0;
      }
    }
    if (!defaults.zIndex || defaults.zIndex <= maxZ) {
      defaults.zIndex = maxZ + 1;
    }

    var widget = (widgetType === 'zone')
      ? window.designerData.createZone(defaults)
      : window.designerData.createWidget(widgetType, defaults);

    // If dropping into a zone, set parentId and order directly
    if (parentZoneId && widgetType !== 'zone') {
      widget.parentId = parentZoneId;
      var siblings = window.designerData.getChildrenOf(_currentKnot, parentZoneId);
      widget.order = siblings.length;
    }

    window.designerData.addWidget(_currentKnot, widget);

    if (window.designerHistory) {
      window.designerHistory.pushWidgetAdd(_currentKnot, widget);
    }

    updateWidgetPanel(window.designerData.getScene(_currentKnot));
    refreshPreview();
    // Auto-select the new widget
    selectWidget(widget.id);
    return widget;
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
      'panel': { rect: { x: 5, y: 5, w: 45, h: 45 }, style: { backgroundColor: 'rgba(20, 20, 40, 0.3)', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: 4 } },
      'speech-bubble': { rect: { x: 10, y: 10, w: 30, h: 15 }, binding: { source: 'passage', paragraphIndex: 0 }, style: { backgroundColor: 'rgba(255,255,255,0.95)', color: '#1a1a2e', padding: 12, borderRadius: 20 }, props: { shape: 'round', tailDirection: 'bottom-left', text: '' } },
      'shape': { rect: { x: 20, y: 20, w: 20, h: 20 }, style: { backgroundColor: '#4a90d9', opacity: 1 }, props: { shapeType: 'rect', fill: '#4a90d9', stroke: null, strokeWidth: 0, rotation: 0 } },
      'frame': { rect: { x: 5, y: 5, w: 40, h: 50 }, style: { backgroundColor: 'rgba(20,20,40,0.5)', border: '2px solid rgba(255,255,255,0.1)', borderRadius: 4 }, props: { assetRef: null, fillMode: 'cover', maskShape: 'rectangle', cornerRadius: 4, focalPoint: 'center' } },
      'zone': { rect: { x: 2, y: 2, w: 50, h: 40 }, zIndex: 10, style: {} }
    };
    if (defaults[type]) return defaults[type];
    // Check plugin widgets for defaults
    if (window.designerPlugins) {
      var plugin = window.designerPlugins.getWidgetPlugin(type);
      if (plugin) {
        return {
          rect: plugin.defaultRect,
          style: plugin.defaultStyle,
          props: plugin.defaultProps
        };
      }
    }
    return {};
  }

  // ── Location Map ────────────────────────────────────────────

  function collectLocations() {
    var knots = state.parsedData && state.parsedData.knots;
    if (!knots) return [];
    var locSet = {};
    Object.keys(knots).forEach(function (name) {
      var loc = TSCore.getKnotMeta(knots[name], 'LOCATION') || TSCore.getKnotMeta(knots[name], 'BACKGROUND');
      if (loc) {
        var key = loc.toLowerCase();
        if (!locSet[key]) locSet[key] = { name: loc, knots: [] };
        locSet[key].knots.push(name);
      }
    });
    return Object.keys(locSet).map(function (k) { return locSet[k]; });
  }

  function renderLocationMap(container) {
    var locations = collectLocations();
    var styleDoc = window.designerStyleDoc ? window.designerStyleDoc.getStyleDoc() : null;
    var locationMap = (styleDoc && styleDoc.background && styleDoc.background.locationMap) || {};

    var html = '<div class="ds-location-map">';
    html += '<div class="ds-location-header">Location &rarr; Background Mapping</div>';
    html += '<p class="ds-location-desc">Map <code># LOCATION:</code> tags to background images. Auto-generated scenes use these mappings.</p>';

    if (locations.length === 0) {
      html += '<div class="ds-location-empty">No <code># LOCATION:</code> tags found in your story. Add tags like <code># LOCATION: forest</code> to your knots.</div>';
      html += '</div>';
      container.innerHTML = html;
      return;
    }

    locations.forEach(function (loc) {
      var key = loc.name.toLowerCase();
      var currentRef = locationMap[key] || '';
      var knotList = loc.knots.length <= 3 ? loc.knots.join(', ') : loc.knots.slice(0, 3).join(', ') + ' +' + (loc.knots.length - 3) + ' more';

      html += '<div class="ds-location-item" data-location="' + TSCore.escapeHtml(key) + '">';
      html += '<div class="ds-location-name">' + TSCore.escapeHtml(loc.name) + '</div>';
      html += '<div class="ds-location-knots" title="' + TSCore.escapeHtml(loc.knots.join(', ')) + '">Used in: ' + TSCore.escapeHtml(knotList) + '</div>';
      html += '<div class="ds-location-mapping">';
      html += '<select class="ds-location-asset-picker" data-location="' + TSCore.escapeHtml(key) + '">';
      html += '<option value="">— No background —</option>';
      html += '</select>';
      html += '<button class="ds-location-browse" data-location="' + TSCore.escapeHtml(key) + '" title="Import image file">Browse</button>';
      html += '</div>';
      if (currentRef) {
        html += '<div class="ds-location-preview" data-location="' + TSCore.escapeHtml(key) + '"></div>';
      }
      html += '</div>';
    });

    html += '</div>';
    container.innerHTML = html;

    // Populate asset dropdowns asynchronously
    if (window.assetStore) {
      window.assetStore.getAll(function (err, allAssets) {
        var imageAssets = (allAssets || []).filter(function (a) { return a.category === 'image'; });
        var selects = container.querySelectorAll('.ds-location-asset-picker');
        for (var s = 0; s < selects.length; s++) {
          var sel = selects[s];
          var locKey = sel.dataset.location;
          var currentVal = locationMap[locKey] || '';
          imageAssets.forEach(function (a) {
            var opt = document.createElement('option');
            opt.value = '#asset:' + a.id;
            opt.textContent = a.name;
            if (currentVal === '#asset:' + a.id) opt.selected = true;
            sel.appendChild(opt);
          });
          // Also allow raw URL/color if current value isn't an asset ref
          if (currentVal && currentVal.indexOf('#asset:') !== 0) {
            var customOpt = document.createElement('option');
            customOpt.value = currentVal;
            customOpt.textContent = '(custom) ' + (currentVal.length > 30 ? currentVal.slice(0, 27) + '...' : currentVal);
            customOpt.selected = true;
            sel.appendChild(customOpt);
          }
        }

        // Render previews for mapped locations
        var previews = container.querySelectorAll('.ds-location-preview');
        for (var p = 0; p < previews.length; p++) {
          var prev = previews[p];
          var ref = locationMap[prev.dataset.location];
          if (ref) {
            (function (el, assetRef) {
              window.assetStore.resolve(assetRef, function (err, url) {
                if (url) {
                  el.innerHTML = '<img src="' + url + '" class="ds-location-thumb" alt="Preview">';
                }
              });
            })(prev, ref);
          }
        }
      });
    }

    // Bind select change events
    var selects = container.querySelectorAll('.ds-location-asset-picker');
    for (var i = 0; i < selects.length; i++) {
      selects[i].addEventListener('change', function () {
        var locKey = this.dataset.location;
        var ref = this.value;
        if (window.designerStyleDoc) {
          window.designerStyleDoc.setLocationMapping(locKey, ref || null);
        }
        renderLocationMap(container);
      });
    }

    // Bind browse buttons
    var browseBtns = container.querySelectorAll('.ds-location-browse');
    for (var b = 0; b < browseBtns.length; b++) {
      browseBtns[b].addEventListener('click', function () {
        var locKey = this.dataset.location;
        var input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.onchange = function () {
          if (!input.files.length || !window.assetStore) return;
          var _sid2 = window.designerData ? window.designerData.getStoryId() : null;
          window.assetStore.importFile(input.files[0], { tags: ['background', locKey], scope: 'story', storyId: _sid2 }, function (err, meta) {
            if (!meta) return;
            var ref = '#asset:' + meta.id;
            if (window.designerStyleDoc) {
              window.designerStyleDoc.setLocationMapping(locKey, ref);
            }
            renderLocationMap(container);
          });
        };
        input.click();
      });
    }
  }

  // ── Toolbar Dropdown Menus ──────────────────────────────

  function initToolbarDropdowns() {
    var menus = document.querySelectorAll('.ds-toolbar-menu');
    for (var i = 0; i < menus.length; i++) {
      (function (menu) {
        var trigger = menu.querySelector('.ds-toolbar-menu-trigger');
        var dropdown = menu.querySelector('.ds-toolbar-dropdown');
        if (!trigger || !dropdown) return;

        trigger.addEventListener('click', function (e) {
          e.stopPropagation();
          var wasOpen = !dropdown.hidden;
          // Close all dropdowns first
          closeAllToolbarDropdowns();
          if (!wasOpen) {
            dropdown.hidden = false;
            trigger.classList.add('active');
          }
        });

        // Close dropdown when an item is clicked
        var items = dropdown.querySelectorAll('.ds-toolbar-dropdown-item');
        for (var j = 0; j < items.length; j++) {
          items[j].addEventListener('click', function () {
            dropdown.hidden = true;
            trigger.classList.remove('active');
          });
        }
      })(menus[i]);
    }

    // Close all dropdowns on outside click (only register once)
    if (!_toolbarDropdownsInitialized) {
      document.addEventListener('click', function (e) {
        if (!e.target.closest('.ds-toolbar-menu')) {
          closeAllToolbarDropdowns();
        }
      });
      _toolbarDropdownsInitialized = true;
    }
  }

  function closeAllToolbarDropdowns() {
    var dropdowns = document.querySelectorAll('.ds-toolbar-dropdown');
    for (var i = 0; i < dropdowns.length; i++) {
      dropdowns[i].hidden = true;
    }
    var triggers = document.querySelectorAll('.ds-toolbar-menu-trigger');
    for (var j = 0; j < triggers.length; j++) {
      triggers[j].classList.remove('active');
    }
  }

  // ── Design Ideas ────────────────────────────────────────

  var _ideasPanel = null;

  function showDesignIdeas() {
    if (!_currentKnot || !window.designerIdeas) return;

    var ideas = window.designerIdeas.generateIdeas(_currentKnot);
    if (!ideas || ideas.length === 0) {
      if (window.editor && window.editor.showToast) {
        window.editor.showToast('No design ideas available for this scene');
      }
      return;
    }

    // Create or reuse ideas popover
    var existing = document.querySelector('.ds-ideas-popover');
    if (existing) { existing.remove(); return; } // toggle off

    var popover = document.createElement('div');
    popover.className = 'ds-ideas-popover';

    var header = document.createElement('div');
    header.className = 'ds-ideas-header';
    header.innerHTML = '<span>Design Ideas</span><button class="ds-ideas-close">&times;</button>';
    popover.appendChild(header);

    header.querySelector('.ds-ideas-close').addEventListener('click', function () {
      popover.remove();
    });

    var grid = document.createElement('div');
    grid.className = 'ds-ideas-grid';

    for (var i = 0; i < ideas.length; i++) {
      var card = buildIdeaCard(ideas[i]);
      grid.appendChild(card);
    }

    popover.appendChild(grid);

    // Position near the Ideas button
    var btn = document.getElementById('ds-ideas-btn');
    if (btn && dom.designerCanvas) {
      dom.designerCanvas.parentNode.appendChild(popover);
    } else {
      document.body.appendChild(popover);
    }

    // Close on outside click (deferred to avoid immediate close)
    setTimeout(function () {
      document.addEventListener('click', function closeIdeas(e) {
        if (!popover.contains(e.target) && e.target.id !== 'ds-ideas-btn') {
          popover.remove();
          document.removeEventListener('click', closeIdeas);
        }
      });
    }, 50);
  }

  function buildIdeaCard(idea) {
    var card = document.createElement('div');
    card.className = 'ds-idea-card';
    card.title = idea.description;

    // Mini-layout preview
    var preview = document.createElement('div');
    preview.className = 'ds-idea-preview';

    var rects = window.designerIdeas.getPreviewRects(idea.recipe);
    for (var r = 0; r < rects.length; r++) {
      var block = document.createElement('div');
      block.className = 'ds-idea-rect ds-idea-rect-' + rects[r].type;
      block.style.left = rects[r].rect.x + '%';
      block.style.top = rects[r].rect.y + '%';
      block.style.width = rects[r].rect.w + '%';
      block.style.height = rects[r].rect.h + '%';
      preview.appendChild(block);
    }
    card.appendChild(preview);

    // Name
    var name = document.createElement('div');
    name.className = 'ds-idea-name';
    name.textContent = idea.name;
    card.appendChild(name);

    // Click to apply
    card.addEventListener('click', function () {
      applyIdea(idea);
      var popover = document.querySelector('.ds-ideas-popover');
      if (popover) popover.remove();
    });

    return card;
  }

  function applyIdea(idea) {
    if (!_currentKnot || !idea || !idea.scene) return;

    if (window.designerHistory) {
      window.designerHistory.pushSceneSnapshot(_currentKnot, 'Apply idea: ' + idea.name);
    }

    window.designerData.applyGeneration(_currentKnot, idea.scene);
    loadKnotScene(_currentKnot);

    if (window.editor && window.editor.showToast) {
      window.editor.showToast('Applied: ' + idea.name);
    }
  }

  // ── Playback (delegated to designer-playback.js) ────────

  function startPlayback() {
    if (window.designerPlayback) window.designerPlayback.start();
  }

  function stopPlayback() {
    if (window.designerPlayback) window.designerPlayback.stop();
  }

  // ── Play Workspace ────────────────────────────────────────

  function initPreviewWorkspace() {
    if (window.designerPlayback) window.designerPlayback.init();
  }

  // ── Color Scheme Panel ──────────────────────────────────────

  var _colorSchemePanel = null;

  function readSceneColors(knotName) {
    var scene = window.designerData.getScene(knotName);
    var scheme = {
      canvasBg: '#1a1a2e', narrationBg: 'rgba(10,10,30,0.85)', narrationText: '#e0e0e0',
      choiceBg: 'rgba(22,33,62,0.9)', choiceText: '#e0e0e0', choiceBorder: '1px solid rgba(74,144,217,0.4)',
      speakerBg: 'rgba(74,144,217,0.9)', speakerText: '#ffffff'
    };
    if (!scene) return scheme;
    if (scene.canvas && scene.canvas.background) scheme.canvasBg = scene.canvas.background;
    if (scene.widgets) {
      for (var i = 0; i < scene.widgets.length; i++) {
        var w = scene.widgets[i];
        var s = w.style || {};
        if (w.type === 'narration') {
          if (s.backgroundColor) scheme.narrationBg = s.backgroundColor;
          if (s.color) scheme.narrationText = s.color;
        } else if (w.type === 'choices') {
          if (s.backgroundColor) scheme.choiceBg = s.backgroundColor;
          if (s.color) scheme.choiceText = s.color;
          if (s.border) scheme.choiceBorder = s.border;
        } else if (w.type === 'textbox' && w.binding && w.binding.source === 'character') {
          if (s.backgroundColor) scheme.speakerBg = s.backgroundColor;
          if (s.color) scheme.speakerText = s.color;
        }
      }
    }
    return scheme;
  }

  function applyColorScheme(knotName, scheme) {
    var scene = window.designerData.getScene(knotName);
    if (!scene) return;
    // Canvas background
    if (scheme.canvasBg) {
      scene.canvas.background = scheme.canvasBg;
      window.designerData.setScene(knotName, scene);
    }
    if (!scene.widgets) return;
    for (var i = 0; i < scene.widgets.length; i++) {
      var w = scene.widgets[i];
      var update = null;
      if (w.type === 'narration') {
        update = { style: { backgroundColor: scheme.narrationBg, color: scheme.narrationText } };
      } else if (w.type === 'choices') {
        update = { style: { backgroundColor: scheme.choiceBg, color: scheme.choiceText, border: scheme.choiceBorder } };
      } else if (w.type === 'textbox' && w.binding && w.binding.source === 'character') {
        update = { style: { backgroundColor: scheme.speakerBg, color: scheme.speakerText } };
      }
      if (update) window.designerData.updateWidget(knotName, w.id, update);
    }
  }

  function openColorSchemePanel() {
    if (_colorSchemePanel) { closeColorSchemePanel(); return; }

    var scheme = readSceneColors(_currentKnot);
    var panel = document.createElement('div');
    panel.className = 'ds-color-scheme-panel';

    var fields = [
      { key: 'canvasBg', label: 'Canvas Background' },
      { key: 'narrationBg', label: 'Narration Background' },
      { key: 'narrationText', label: 'Narration Text' },
      { key: 'choiceBg', label: 'Choice Background' },
      { key: 'choiceText', label: 'Choice Text' },
      { key: 'choiceBorder', label: 'Choice Border' },
      { key: 'speakerBg', label: 'Speaker Background' },
      { key: 'speakerText', label: 'Speaker Text' }
    ];

    var titleEl = document.createElement('div');
    titleEl.className = 'ds-color-scheme-title';
    titleEl.textContent = 'Color Scheme';
    panel.appendChild(titleEl);

    for (var i = 0; i < fields.length; i++) {
      (function (f) {
        var row = document.createElement('div');
        row.className = 'ds-color-scheme-row';
        var label = document.createElement('label');
        label.textContent = f.label;
        row.appendChild(label);

        // Border field gets a text input, colors get swatches
        if (f.key === 'choiceBorder') {
          var input = document.createElement('input');
          input.type = 'text';
          input.className = 'ds-prop-input';
          input.value = scheme[f.key] || '';
          input.style.width = '100px';
          input.style.fontSize = '10px';
          input.addEventListener('change', function () { scheme[f.key] = this.value; });
          row.appendChild(input);
        } else if (window.designerStyleEditor) {
          var swatch = window.designerStyleEditor.colorSwatch(scheme[f.key], function (hex) {
            scheme[f.key] = hex;
          });
          row.appendChild(swatch);
        }
        panel.appendChild(row);
      })(fields[i]);
    }

    // Action buttons
    var actions = document.createElement('div');
    actions.className = 'ds-color-scheme-actions';
    actions.innerHTML =
      '<button class="ds-prop-action-btn" id="ds-scheme-apply-current">Apply Current</button>' +
      '<button class="ds-prop-action-btn" id="ds-scheme-apply-all">Apply All Scenes</button>';
    panel.appendChild(actions);

    document.body.appendChild(panel);
    _colorSchemePanel = panel;

    // Position near the button
    var btn = document.getElementById('ds-color-scheme-btn');
    if (btn) {
      var rect = btn.getBoundingClientRect();
      panel.style.top = (rect.bottom + 4) + 'px';
      panel.style.left = Math.min(rect.left, window.innerWidth - 260) + 'px';
    }

    // Bind actions
    panel.querySelector('#ds-scheme-apply-current').addEventListener('click', function () {
      if (!_currentKnot) return;
      if (window.designerHistory) window.designerHistory.pushSceneSnapshot(_currentKnot, 'Apply color scheme');
      applyColorScheme(_currentKnot, scheme);
      refreshPreview();
      if (window.editor && window.editor.showToast) window.editor.showToast('Color scheme applied to current scene');
    });

    panel.querySelector('#ds-scheme-apply-all').addEventListener('click', function () {
      var sf = window.designerData.getSceneFile();
      if (!sf || !sf.scenes) return;
      var knotNames = Object.keys(sf.scenes);
      if (!confirm('Apply color scheme to all ' + knotNames.length + ' scenes?')) return;
      if (window.designerHistory) window.designerHistory.pushSceneSnapshot(_currentKnot, 'Apply color scheme to all');
      for (var k = 0; k < knotNames.length; k++) {
        applyColorScheme(knotNames[k], scheme);
      }
      refreshPreview();
      if (window.designerSceneStrip) window.designerSceneStrip.render();
      if (window.editor && window.editor.showToast) window.editor.showToast('Color scheme applied to ' + knotNames.length + ' scene(s)');
    });

    // Close on outside click
    setTimeout(function () {
      document.addEventListener('click', _closeSchemeOnOutside);
    }, 0);
  }

  function _closeSchemeOnOutside(e) {
    if (_colorSchemePanel && !_colorSchemePanel.contains(e.target) &&
        !(e.target.id === 'ds-color-scheme-btn' || e.target.closest('#ds-color-scheme-btn'))) {
      closeColorSchemePanel();
    }
  }

  function closeColorSchemePanel() {
    if (_colorSchemePanel) {
      _colorSchemePanel.remove();
      _colorSchemePanel = null;
      document.removeEventListener('click', _closeSchemeOnOutside);
    }
  }

  // ── Scene Typography UI ──────────────────────────────────

  var FONT_SIZE_PRESETS = [
    { label: 'Small',         value: 14 },
    { label: 'Medium',        value: 16 },
    { label: 'Large',         value: 20 },
    { label: 'Extra Large',   value: 24 }
  ];

  function renderSceneTypography(container, knotName) {
    var scene = window.designerData && window.designerData.getScene(knotName);
    if (!scene) return;
    var typo = (scene.canvas && scene.canvas.typography) || {};

    var wrap = document.createElement('div');
    wrap.className = 'ds-prop-group';
    wrap.innerHTML = '<div class="ds-prop-group-title">Typography</div>';

    // Size preset dropdown
    var sizeRow = document.createElement('div');
    sizeRow.className = 'ds-prop-row';
    var sizeHtml = '<label class="ds-style-label">Size</label>' +
      '<select class="ds-font-select" id="ds-scene-font-size-preset">';
    sizeHtml += '<option value=""' + (!typo.fontSize ? ' selected' : '') + '>— Default —</option>';
    for (var i = 0; i < FONT_SIZE_PRESETS.length; i++) {
      var p = FONT_SIZE_PRESETS[i];
      var isPreset = typo.fontSize === p.value;
      sizeHtml += '<option value="' + p.value + '"' + (isPreset ? ' selected' : '') + '>' + p.label + ' (' + p.value + 'px)</option>';
    }
    // Custom option if value doesn't match any preset
    var isCustom = typo.fontSize && !FONT_SIZE_PRESETS.some(function (p) { return p.value === typo.fontSize; });
    sizeHtml += '<option value="custom"' + (isCustom ? ' selected' : '') + '>Custom...</option>';
    sizeHtml += '</select>';
    sizeRow.innerHTML = sizeHtml;
    wrap.appendChild(sizeRow);

    // Custom size input (shown when "Custom" selected or non-preset value)
    var customRow = document.createElement('div');
    customRow.className = 'ds-prop-row';
    customRow.id = 'ds-scene-font-size-custom-row';
    customRow.style.display = (isCustom || false) ? '' : 'none';
    customRow.innerHTML = '<label class="ds-style-label">Size (px)</label>' +
      '<input type="number" class="ds-prop-input" id="ds-scene-font-size-custom" min="8" max="72" step="1" value="' + (typo.fontSize || 16) + '" style="width:70px">';
    wrap.appendChild(customRow);

    // Font family picker
    if (window.designerStyleEditor && window.designerStyleEditor.fontPicker) {
      var fontEl = window.designerStyleEditor.fontPicker('Font', typo.fontFamily || '', function (family) {
        updateSceneTypography(knotName, 'fontFamily', family);
      });
      wrap.appendChild(fontEl);
    }

    // Font color
    var colorRow = document.createElement('div');
    colorRow.className = 'ds-prop-row';
    colorRow.innerHTML = '<label class="ds-style-label">Color</label><span id="ds-scene-font-color-slot"></span>';
    wrap.appendChild(colorRow);

    container.appendChild(wrap);

    // Wire color swatch
    var colorSlot = container.querySelector('#ds-scene-font-color-slot');
    if (colorSlot && window.designerStyleEditor && window.designerStyleEditor.colorSwatch) {
      colorSlot.appendChild(window.designerStyleEditor.colorSwatch(typo.color || '#e0e0e0', function (hex) {
        updateSceneTypography(knotName, 'color', hex);
      }));
    }

    // Wire size preset dropdown
    var presetSelect = container.querySelector('#ds-scene-font-size-preset');
    var customInput = container.querySelector('#ds-scene-font-size-custom');
    var customRowEl = container.querySelector('#ds-scene-font-size-custom-row');

    if (presetSelect) {
      presetSelect.addEventListener('change', function () {
        var val = this.value;
        if (val === 'custom') {
          customRowEl.style.display = '';
          if (customInput) customInput.focus();
        } else if (val === '') {
          customRowEl.style.display = 'none';
          updateSceneTypography(knotName, 'fontSize', null);
        } else {
          customRowEl.style.display = 'none';
          updateSceneTypography(knotName, 'fontSize', parseInt(val, 10));
        }
      });
    }

    if (customInput) {
      customInput.addEventListener('input', function () {
        var val = parseInt(this.value, 10);
        if (val && val >= 8 && val <= 72) {
          updateSceneTypography(knotName, 'fontSize', val);
        }
      });
    }
  }

  /**
   * Copy style doc typography into a scene's canvas.typography.
   * Called during scene generation so presets take effect.
   */
  function applyStyleDocTypography(scene) {
    if (!window.designerStyleDoc) return;
    var doc = window.designerStyleDoc.getStyleDoc();
    if (!doc || !doc.typography) return;
    if (!scene.canvas) scene.canvas = {};
    if (!scene.canvas.typography) scene.canvas.typography = {};
    var t = scene.canvas.typography;
    var dt = doc.typography;
    // Only set if scene doesn't already have a value (user override wins)
    if (!t.fontFamily && dt.fontFamily) t.fontFamily = dt.fontFamily;
    if (!t.fontSize && dt.narrationFontSize) t.fontSize = dt.narrationFontSize;
    // Color is not in style doc typography, leave as scene default
  }

  function updateSceneTypography(knotName, prop, value) {
    var scene = window.designerData && window.designerData.getScene(knotName);
    if (!scene) return;
    if (!scene.canvas.typography) scene.canvas.typography = {};
    scene.canvas.typography[prop] = value;
    window.designerData.setScene(knotName, scene);
    refreshPreview();
  }

  // ── Public API ─────────────────────────────────────────────

  window.designerPanel = {
    init: init,
    toggleDesignerMode: toggleDesignerMode,
    loadKnotScene: loadKnotScene,
    refreshPreview: refreshPreview,
    startPlayback: startPlayback,
    stopPlayback: stopPlayback,
    selectWidget: selectWidget,
    addWidgetOfType: addWidgetOfType,
    getWidgetDefaults: getWidgetDefaults,
    generateCurrentScene: generateCurrentScene,
    generateAllScenes: generateAllScenes,
    flushPropertyChanges: function () {
      if (_propCommitTimer) { clearTimeout(_propCommitTimer); commitPropertyChange(); }
    },
    updateWidgetPanel: function () { updateWidgetPanel(window.designerData.getScene(_currentKnot)); },
    get _currentKnot() { return _currentKnot; },
    suppressNextStoryEdited: function () { _suppressStoryEdited = true; }
  };

  console.log('[TellStory] designer-panel.js loaded');
})();
