/* ============================================================
   TellStory Designer — Overlays & Visual Effects
   CSS filters, backdrop-filter, blend modes, color overlays.
   Exposes: window.designerEffects
   ============================================================ */
(function () {
  'use strict';

  var BLEND_MODES = [
    'normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten',
    'color-dodge', 'color-burn', 'hard-light', 'soft-light',
    'difference', 'exclusion', 'hue', 'saturation', 'luminosity'
  ];

  var FILTER_PRESETS = [
    { id: 'none', label: 'None', filter: '' },
    { id: 'noir', label: 'Noir', filter: 'grayscale(100%) contrast(1.2) brightness(0.9)' },
    { id: 'warm', label: 'Warm', filter: 'sepia(30%) saturate(1.2) brightness(1.05)' },
    { id: 'cold', label: 'Cold', filter: 'saturate(0.8) brightness(1.05) hue-rotate(10deg)' },
    { id: 'vintage', label: 'Vintage', filter: 'sepia(40%) contrast(0.9) brightness(1.1) saturate(0.8)' },
    { id: 'dramatic', label: 'Dramatic', filter: 'contrast(1.4) brightness(0.85) saturate(1.3)' },
    { id: 'dream', label: 'Dream', filter: 'brightness(1.1) blur(1px) saturate(1.4)' },
    { id: 'dark', label: 'Dark', filter: 'brightness(0.6) contrast(1.2)' },
    { id: 'faded', label: 'Faded', filter: 'saturate(0.5) brightness(1.1) contrast(0.9)' }
  ];

  // ── Render Effects Panel ───────────────────────────────────

  function renderPanel(container, widget, knotName, onPropertyChange) {
    var style = widget.style || {};
    var html = '<div class="ds-prop-group"><div class="ds-prop-group-title">Effects</div>';

    // Filter presets
    html += '<div class="ds-prop-row"><label class="ds-style-label">Preset</label>';
    html += '<select class="ds-font-select" id="ds-fx-preset">';
    FILTER_PRESETS.forEach(function (p) {
      var selected = style.filter === p.filter ? ' selected' : '';
      if (!style.filter && p.id === 'none') selected = ' selected';
      html += '<option value="' + p.id + '"' + selected + '>' + p.label + '</option>';
    });
    html += '</select></div>';

    // Custom filter sliders
    html += '<div class="ds-fx-sliders">';
    html += renderFilterSlider('Brightness', 'brightness', 0.2, 2, 0.05, getFilterValue(style.filter, 'brightness', 1));
    html += renderFilterSlider('Contrast', 'contrast', 0.2, 2, 0.05, getFilterValue(style.filter, 'contrast', 1));
    html += renderFilterSlider('Saturate', 'saturate', 0, 3, 0.1, getFilterValue(style.filter, 'saturate', 1));
    html += renderFilterSlider('Grayscale', 'grayscale', 0, 100, 5, getFilterValue(style.filter, 'grayscale', 0));
    html += renderFilterSlider('Sepia', 'sepia', 0, 100, 5, getFilterValue(style.filter, 'sepia', 0));
    html += renderFilterSlider('Hue Rotate', 'hue-rotate', 0, 360, 10, getFilterValue(style.filter, 'hue-rotate', 0));
    html += renderFilterSlider('Blur', 'blur', 0, 10, 0.5, getFilterValue(style.filter, 'blur', 0));
    html += '</div>';

    // Backdrop filter (glassmorphism)
    html += '<div class="ds-prop-row"><label class="ds-style-label">Backdrop Blur</label>';
    html += '<div class="ds-range-control">';
    html += '<input type="range" class="ds-range-input" id="ds-fx-backdrop-blur" min="0" max="20" step="1" value="' + getBackdropBlur(style.backdropFilter) + '">';
    html += '<input type="number" class="ds-range-number" id="ds-fx-backdrop-blur-num" min="0" max="20" step="1" value="' + getBackdropBlur(style.backdropFilter) + '">';
    html += '<span class="ds-range-unit">px</span>';
    html += '</div></div>';

    // Blend mode
    html += '<div class="ds-prop-row"><label class="ds-style-label">Blend Mode</label>';
    html += '<select class="ds-font-select" id="ds-fx-blend">';
    BLEND_MODES.forEach(function (m) {
      html += '<option value="' + m + '"' + (style.mixBlendMode === m ? ' selected' : '') + '>' + m + '</option>';
    });
    html += '</select></div>';

    // Opacity (moved here from style editor for effects context)
    html += '<div class="ds-prop-row"><label class="ds-style-label">Opacity</label>';
    html += '<div class="ds-range-control">';
    html += '<input type="range" class="ds-range-input" id="ds-fx-opacity" min="0" max="1" step="0.05" value="' + (style.opacity !== undefined ? style.opacity : 1) + '">';
    html += '<input type="number" class="ds-range-number" id="ds-fx-opacity-num" min="0" max="1" step="0.05" value="' + (style.opacity !== undefined ? style.opacity : 1) + '">';
    html += '</div></div>';

    html += '</div>';

    container.innerHTML = html;
    bindEvents(container, widget, knotName, onPropertyChange);
  }

  function renderFilterSlider(label, filterName, min, max, step, value) {
    var unit = filterName === 'hue-rotate' ? 'deg' : (filterName === 'blur' ? 'px' : (filterName === 'grayscale' || filterName === 'sepia' ? '%' : ''));
    return '<div class="ds-prop-row"><label class="ds-style-label">' + label + '</label>' +
      '<div class="ds-range-control">' +
      '<input type="range" class="ds-range-input ds-fx-filter-slider" data-filter="' + filterName + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + value + '">' +
      '<input type="number" class="ds-range-number ds-fx-filter-num" data-filter="' + filterName + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + value + '">' +
      (unit ? '<span class="ds-range-unit">' + unit + '</span>' : '') +
      '</div></div>';
  }

  // ── Events ─────────────────────────────────────────────────

  function bindEvents(container, widget, knotName, onPropertyChange) {
    // Preset
    var presetSelect = container.querySelector('#ds-fx-preset');
    if (presetSelect) {
      presetSelect.addEventListener('change', function () {
        var preset = FILTER_PRESETS.filter(function (p) { return p.id === presetSelect.value; })[0];
        if (preset) {
          onPropertyChange(widget.id, 'style.filter', preset.filter || null);
          // Update sliders to match preset
          updateSlidersFromFilter(container, preset.filter);
        }
      });
    }

    // Filter sliders
    var sliders = container.querySelectorAll('.ds-fx-filter-slider');
    var nums = container.querySelectorAll('.ds-fx-filter-num');

    for (var i = 0; i < sliders.length; i++) {
      (function (slider) {
        slider.addEventListener('input', function () {
          var numPair = container.querySelector('.ds-fx-filter-num[data-filter="' + slider.dataset.filter + '"]');
          if (numPair) numPair.value = slider.value;
          applyFilterFromSliders(container, widget.id, onPropertyChange);
        });
      })(sliders[i]);
    }
    for (var j = 0; j < nums.length; j++) {
      (function (num) {
        num.addEventListener('change', function () {
          var sliderPair = container.querySelector('.ds-fx-filter-slider[data-filter="' + num.dataset.filter + '"]');
          if (sliderPair) sliderPair.value = num.value;
          applyFilterFromSliders(container, widget.id, onPropertyChange);
        });
      })(nums[j]);
    }

    // Backdrop blur
    var bdSlider = container.querySelector('#ds-fx-backdrop-blur');
    var bdNum = container.querySelector('#ds-fx-backdrop-blur-num');
    if (bdSlider) {
      bdSlider.addEventListener('input', function () {
        if (bdNum) bdNum.value = this.value;
        var val = parseFloat(this.value) > 0 ? 'blur(' + this.value + 'px)' : null;
        onPropertyChange(widget.id, 'style.backdropFilter', val);
      });
    }
    if (bdNum) {
      bdNum.addEventListener('change', function () {
        if (bdSlider) bdSlider.value = this.value;
        var val = parseFloat(this.value) > 0 ? 'blur(' + this.value + 'px)' : null;
        onPropertyChange(widget.id, 'style.backdropFilter', val);
      });
    }

    // Blend mode
    var blendSelect = container.querySelector('#ds-fx-blend');
    if (blendSelect) {
      blendSelect.addEventListener('change', function () {
        onPropertyChange(widget.id, 'style.mixBlendMode', this.value !== 'normal' ? this.value : null);
      });
    }

    // Opacity
    var opSlider = container.querySelector('#ds-fx-opacity');
    var opNum = container.querySelector('#ds-fx-opacity-num');
    if (opSlider) {
      opSlider.addEventListener('input', function () {
        if (opNum) opNum.value = this.value;
        onPropertyChange(widget.id, 'style.opacity', parseFloat(this.value));
      });
    }
    if (opNum) {
      opNum.addEventListener('change', function () {
        if (opSlider) opSlider.value = this.value;
        onPropertyChange(widget.id, 'style.opacity', parseFloat(this.value));
      });
    }
  }

  function applyFilterFromSliders(container, widgetId, onPropertyChange) {
    var parts = [];
    var sliders = container.querySelectorAll('.ds-fx-filter-slider');
    for (var i = 0; i < sliders.length; i++) {
      var name = sliders[i].dataset.filter;
      var val = parseFloat(sliders[i].value);
      var defaults = { brightness: 1, contrast: 1, saturate: 1, grayscale: 0, sepia: 0, 'hue-rotate': 0, blur: 0 };
      if (val !== defaults[name]) {
        var unit = name === 'hue-rotate' ? 'deg' : (name === 'blur' ? 'px' : (name === 'grayscale' || name === 'sepia' ? '%' : ''));
        parts.push(name + '(' + val + unit + ')');
      }
    }
    onPropertyChange(widgetId, 'style.filter', parts.length > 0 ? parts.join(' ') : null);
  }

  function updateSlidersFromFilter(container, filterStr) {
    var defaults = { brightness: 1, contrast: 1, saturate: 1, grayscale: 0, sepia: 0, 'hue-rotate': 0, blur: 0 };
    Object.keys(defaults).forEach(function (name) {
      var val = getFilterValue(filterStr, name, defaults[name]);
      var slider = container.querySelector('.ds-fx-filter-slider[data-filter="' + name + '"]');
      var num = container.querySelector('.ds-fx-filter-num[data-filter="' + name + '"]');
      if (slider) slider.value = val;
      if (num) num.value = val;
    });
  }

  // ── Helpers ────────────────────────────────────────────────

  function getFilterValue(filterStr, name, defaultVal) {
    if (!filterStr) return defaultVal;
    var re = new RegExp(name + '\\((-?[\\d.]+)');
    var m = filterStr.match(re);
    return m ? parseFloat(m[1]) : defaultVal;
  }

  function getBackdropBlur(val) {
    if (!val) return 0;
    var m = val.match(/blur\(([\d.]+)/);
    return m ? parseFloat(m[1]) : 0;
  }

  // ── Public API ─────────────────────────────────────────────

  window.designerEffects = {
    renderPanel: renderPanel,
    FILTER_PRESETS: FILTER_PRESETS,
    BLEND_MODES: BLEND_MODES
  };

  console.log('[TellStory] designer-effects.js loaded');
})();
