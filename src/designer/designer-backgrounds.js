/* ============================================================
   TellStory Designer — Background System
   Scene background editor: image, color, gradient, layers.
   Shown in property panel when no widget is selected.
   Exposes: window.designerBackgrounds
   ============================================================ */
(function () {
  'use strict';

  var FIT_MODES = ['cover', 'contain', 'stretch', 'tile'];
  var GRADIENT_PRESETS = [
    { name: 'Dark Vignette', value: 'radial-gradient(ellipse at center, transparent 50%, rgba(0,0,0,0.8) 100%)' },
    { name: 'Top Fade', value: 'linear-gradient(to bottom, rgba(0,0,0,0.6) 0%, transparent 40%)' },
    { name: 'Bottom Fade', value: 'linear-gradient(to top, rgba(0,0,0,0.8) 0%, transparent 40%)' },
    { name: 'Sunset', value: 'linear-gradient(to bottom, #1a1a2e 0%, #16213e 40%, #e94560 100%)' },
    { name: 'Ocean', value: 'linear-gradient(to bottom, #0f0c29 0%, #302b63 50%, #24243e 100%)' },
    { name: 'Forest', value: 'linear-gradient(to bottom, #0b3d0b 0%, #1a472a 50%, #0d2818 100%)' },
    { name: 'Night Sky', value: 'linear-gradient(to bottom, #0f0f23 0%, #1a1a3e 60%, #2d1b4e 100%)' },
    { name: 'Warm', value: 'linear-gradient(135deg, #3d1c00 0%, #1a0a00 100%)' }
  ];

  // ── Render Background Editor ───────────────────────────────

  function renderEditor(container, knotName) {
    if (!container || !knotName) return;

    var scene = window.designerData && window.designerData.getScene(knotName);
    var canvas = (scene && scene.canvas) || { background: '#1a1a2e', backgroundFit: 'cover' };
    var layers = (canvas.backgroundLayers) || [];

    var html = '<div class="ds-bg-editor">';
    html += '<div class="ds-prop-header">Scene Background</div>';

    // Main background
    html += '<div class="ds-prop-group">';
    html += '<div class="ds-prop-group-title">Primary Background</div>';

    // Type selector
    var bgType = detectBgType(canvas.background);
    html += '<div class="ds-bg-type-row">';
    html += '<button class="ds-bg-type-btn' + (bgType === 'color' ? ' active' : '') + '" data-bg-type="color">Color</button>';
    html += '<button class="ds-bg-type-btn' + (bgType === 'image' ? ' active' : '') + '" data-bg-type="image">Image</button>';
    html += '<button class="ds-bg-type-btn' + (bgType === 'gradient' ? ' active' : '') + '" data-bg-type="gradient">Gradient</button>';
    html += '</div>';

    // Color input
    html += '<div class="ds-bg-section ds-bg-color-section"' + (bgType !== 'color' ? ' style="display:none"' : '') + '>';
    html += '<div id="ds-bg-color-picker"></div>';
    html += '</div>';

    // Image input
    html += '<div class="ds-bg-section ds-bg-image-section"' + (bgType !== 'image' ? ' style="display:none"' : '') + '>';
    html += '<button class="ds-asset-import-btn" id="ds-bg-pick-image">Choose Image</button>';
    if (bgType === 'image') {
      html += '<div class="ds-bg-preview"><img src="' + resolveAssetSrc(canvas.background) + '" class="ds-bg-preview-img"></div>';
    }
    html += '<div class="ds-bg-fit-row">';
    html += '<label class="ds-style-label">Fit</label>';
    html += '<select id="ds-bg-fit-select" class="ds-font-select">';
    FIT_MODES.forEach(function (m) {
      html += '<option value="' + m + '"' + (canvas.backgroundFit === m ? ' selected' : '') + '>' + m + '</option>';
    });
    html += '</select></div>';
    html += '</div>';

    // Gradient input
    html += '<div class="ds-bg-section ds-bg-gradient-section"' + (bgType !== 'gradient' ? ' style="display:none"' : '') + '>';
    html += '<div class="ds-bg-gradient-presets">';
    GRADIENT_PRESETS.forEach(function (p, idx) {
      html += '<div class="ds-gradient-swatch" data-gradient-idx="' + idx + '" title="' + TSCore.escapeHtml(p.name) + '" style="background:' + p.value + '"></div>';
    });
    html += '</div>';
    html += '<div class="ds-prop-row"><label class="ds-style-label">Custom</label>';
    html += '<input type="text" class="ds-prop-input" id="ds-bg-gradient-input" value="' + (bgType === 'gradient' ? TSCore.escapeHtml(canvas.background) : '') + '" placeholder="CSS gradient..."></div>';
    html += '</div>';

    html += '</div>';

    // Background layers
    html += '<div class="ds-prop-group">';
    html += '<div class="ds-prop-group-title">Overlay Layers <button class="ds-add-step-btn" id="ds-bg-add-layer">+ Layer</button></div>';

    if (layers.length === 0) {
      html += '<div class="ds-bg-layer-empty">No overlay layers. Add a layer for vignettes, gradients, or image overlays.</div>';
    } else {
      layers.forEach(function (layer, idx) {
        html += '<div class="ds-bg-layer-item" data-layer-idx="' + idx + '">';
        html += '<span class="ds-bg-layer-label">Layer ' + (idx + 1) + '</span>';
        html += '<input type="text" class="ds-prop-input ds-bg-layer-src" value="' + TSCore.escapeHtml(layer.src || '') + '" placeholder="Color, gradient, or #asset:id">';
        html += '<input type="range" class="ds-opacity-slider ds-bg-layer-opacity" min="0" max="100" value="' + Math.round((layer.opacity || 1) * 100) + '" title="Opacity">';
        html += '<button class="ds-action-remove ds-bg-layer-remove" data-layer-idx="' + idx + '">&times;</button>';
        html += '</div>';
      });
    }

    html += '</div>';
    html += '</div>';

    container.innerHTML = html;
    bindEditorEvents(container, knotName, canvas);
  }

  function bindEditorEvents(container, knotName, canvas) {
    // Type switcher
    var typeBtns = container.querySelectorAll('.ds-bg-type-btn');
    for (var i = 0; i < typeBtns.length; i++) {
      typeBtns[i].addEventListener('click', function () {
        var type = this.dataset.bgType;
        for (var j = 0; j < typeBtns.length; j++) typeBtns[j].classList.remove('active');
        this.classList.add('active');
        var sections = container.querySelectorAll('.ds-bg-section');
        for (var k = 0; k < sections.length; k++) {
          sections[k].style.display = sections[k].classList.contains('ds-bg-' + type + '-section') ? '' : 'none';
        }
      });
    }

    // Color picker
    var colorDiv = container.querySelector('#ds-bg-color-picker');
    if (colorDiv && window.designerStyleEditor) {
      var currentColor = detectBgType(canvas.background) === 'color' ? canvas.background : '#1a1a2e';
      var picker = window.designerStyleEditor.colorPicker('Color', currentColor, function (val) {
        applyBackground(knotName, val);
      });
      colorDiv.appendChild(picker);
    }

    // Image picker
    var imgBtn = container.querySelector('#ds-bg-pick-image');
    if (imgBtn) {
      imgBtn.addEventListener('click', function () {
        window.designerAssets.openFilePicker('image/*', function (err, results) {
          if (results && results.length > 0) {
            applyBackground(knotName, '#asset:' + results[0].id);
            renderEditor(container, knotName);
          }
        });
      });
    }

    // Fit mode
    var fitSelect = container.querySelector('#ds-bg-fit-select');
    if (fitSelect) {
      fitSelect.addEventListener('change', function () {
        applyFit(knotName, this.value);
      });
    }

    // Gradient presets
    var gradientSwatches = container.querySelectorAll('.ds-gradient-swatch');
    for (var g = 0; g < gradientSwatches.length; g++) {
      gradientSwatches[g].addEventListener('click', function () {
        var idx = parseInt(this.dataset.gradientIdx, 10);
        var preset = GRADIENT_PRESETS[idx];
        if (preset) {
          applyBackground(knotName, preset.value);
          var input = container.querySelector('#ds-bg-gradient-input');
          if (input) input.value = preset.value;
        }
      });
    }

    // Custom gradient
    var gradInput = container.querySelector('#ds-bg-gradient-input');
    if (gradInput) {
      gradInput.addEventListener('change', function () {
        if (this.value.trim()) applyBackground(knotName, this.value.trim());
      });
    }

    // Add layer
    var addLayerBtn = container.querySelector('#ds-bg-add-layer');
    if (addLayerBtn) {
      addLayerBtn.addEventListener('click', function () {
        addLayer(knotName);
        renderEditor(container, knotName);
      });
    }

    // Layer inputs
    var layerSrcs = container.querySelectorAll('.ds-bg-layer-src');
    for (var l = 0; l < layerSrcs.length; l++) {
      layerSrcs[l].addEventListener('change', function () {
        var idx = parseInt(this.closest('.ds-bg-layer-item').dataset.layerIdx, 10);
        updateLayer(knotName, idx, { src: this.value });
      });
    }

    var layerOpacities = container.querySelectorAll('.ds-bg-layer-opacity');
    for (var m = 0; m < layerOpacities.length; m++) {
      layerOpacities[m].addEventListener('input', function () {
        var idx = parseInt(this.closest('.ds-bg-layer-item').dataset.layerIdx, 10);
        updateLayer(knotName, idx, { opacity: parseInt(this.value, 10) / 100 });
      });
    }

    var layerRemoves = container.querySelectorAll('.ds-bg-layer-remove');
    for (var n = 0; n < layerRemoves.length; n++) {
      layerRemoves[n].addEventListener('click', function () {
        removeLayer(knotName, parseInt(this.dataset.layerIdx, 10));
        renderEditor(container, knotName);
      });
    }
  }

  // ── Data Operations ────────────────────────────────────────

  function applyBackground(knotName, value) {
    var scene = ensureScene(knotName);
    scene.canvas.background = value;
    window.designerData.setScene(knotName, scene);
    if (window.designerPanel) window.designerPanel.refreshPreview();
  }

  function applyFit(knotName, fit) {
    var scene = ensureScene(knotName);
    scene.canvas.backgroundFit = fit;
    window.designerData.setScene(knotName, scene);
    if (window.designerPanel) window.designerPanel.refreshPreview();
  }

  function addLayer(knotName) {
    var scene = ensureScene(knotName);
    if (!scene.canvas.backgroundLayers) scene.canvas.backgroundLayers = [];
    scene.canvas.backgroundLayers.push({
      src: 'radial-gradient(ellipse at center, transparent 50%, rgba(0,0,0,0.6) 100%)',
      opacity: 0.8,
      fit: 'cover'
    });
    window.designerData.setScene(knotName, scene);
  }

  function updateLayer(knotName, idx, changes) {
    var scene = ensureScene(knotName);
    if (!scene.canvas.backgroundLayers || !scene.canvas.backgroundLayers[idx]) return;
    Object.keys(changes).forEach(function (k) {
      scene.canvas.backgroundLayers[idx][k] = changes[k];
    });
    window.designerData.setScene(knotName, scene);
    if (window.designerPanel) window.designerPanel.refreshPreview();
  }

  function removeLayer(knotName, idx) {
    var scene = ensureScene(knotName);
    if (!scene.canvas.backgroundLayers) return;
    scene.canvas.backgroundLayers.splice(idx, 1);
    window.designerData.setScene(knotName, scene);
    if (window.designerPanel) window.designerPanel.refreshPreview();
  }

  function ensureScene(knotName) {
    var scene = window.designerData.getScene(knotName);
    if (!scene) {
      scene = window.designerData.createDefaultScene(knotName, 'blank');
    }
    return scene;
  }

  // ── Helpers ────────────────────────────────────────────────

  function detectBgType(bg) {
    if (!bg) return 'color';
    if (bg.indexOf('#asset:') === 0 || bg.indexOf('url(') === 0) return 'image';
    if (bg.indexOf('gradient') !== -1) return 'gradient';
    return 'color';
  }

  function resolveAssetSrc(ref) {
    if (window.designerAssets && window.designerAssets.resolveAssetSrc) {
      return window.designerAssets.resolveAssetSrc(ref);
    }
    return ref || '';
  }

  // ── Public API ─────────────────────────────────────────────

  window.designerBackgrounds = {
    renderEditor: renderEditor,
    applyBackground: applyBackground,
    GRADIENT_PRESETS: GRADIENT_PRESETS
  };

  console.log('[TellStory] designer-backgrounds.js loaded');
})();
