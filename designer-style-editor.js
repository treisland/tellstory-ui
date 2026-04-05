/* ============================================================
   TellStory Designer — Visual Style Editor Components
   Reusable UI controls: color picker with opacity, font picker,
   range sliders, alignment buttons, border/shadow editors.
   Exposes: window.designerStyleEditor
   ============================================================ */
(function () {
  'use strict';

  // ── Google Fonts subset ────────────────────────────────────

  var FONT_LIST = [
    { family: 'Libre Franklin', category: 'sans-serif' },
    { family: 'Source Code Pro', category: 'monospace' },
    { family: 'Inter', category: 'sans-serif' },
    { family: 'Roboto', category: 'sans-serif' },
    { family: 'Open Sans', category: 'sans-serif' },
    { family: 'Lato', category: 'sans-serif' },
    { family: 'Poppins', category: 'sans-serif' },
    { family: 'Playfair Display', category: 'serif' },
    { family: 'Merriweather', category: 'serif' },
    { family: 'Lora', category: 'serif' },
    { family: 'Georgia', category: 'serif' },
    { family: 'Courier New', category: 'monospace' },
    { family: 'Fira Code', category: 'monospace' },
    { family: 'Permanent Marker', category: 'display' },
    { family: 'Bangers', category: 'display' },
    { family: 'Creepster', category: 'display' },
    { family: 'Press Start 2P', category: 'display' }
  ];

  // ── Color Picker with Opacity ──────────────────────────────

  function colorPicker(label, currentValue, onChange) {
    var container = document.createElement('div');
    container.className = 'ds-style-row';

    // Parse current value
    var parsed = parseColor(currentValue);

    container.innerHTML =
      '<label class="ds-style-label">' + label + '</label>' +
      '<div class="ds-color-control">' +
        '<input type="color" class="ds-color-swatch" value="' + parsed.hex + '">' +
        '<input type="range" class="ds-opacity-slider" min="0" max="100" value="' + Math.round(parsed.opacity * 100) + '" title="Opacity: ' + Math.round(parsed.opacity * 100) + '%">' +
        '<span class="ds-opacity-label">' + Math.round(parsed.opacity * 100) + '%</span>' +
      '</div>';

    var swatch = container.querySelector('.ds-color-swatch');
    var slider = container.querySelector('.ds-opacity-slider');
    var opLabel = container.querySelector('.ds-opacity-label');

    function emitChange() {
      var hex = swatch.value;
      var opacity = parseInt(slider.value, 10) / 100;
      opLabel.textContent = slider.value + '%';
      slider.title = 'Opacity: ' + slider.value + '%';
      var rgba = hexToRgba(hex, opacity);
      onChange(rgba);
    }

    swatch.addEventListener('input', emitChange);
    slider.addEventListener('input', emitChange);

    return container;
  }

  function parseColor(val) {
    if (!val) return { hex: '#000000', opacity: 1 };

    // rgba(r, g, b, a)
    var rgbaMatch = String(val).match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+))?\s*\)/);
    if (rgbaMatch) {
      var r = parseInt(rgbaMatch[1], 10);
      var g = parseInt(rgbaMatch[2], 10);
      var b = parseInt(rgbaMatch[3], 10);
      var a = rgbaMatch[4] !== undefined ? parseFloat(rgbaMatch[4]) : 1;
      return { hex: rgbToHex(r, g, b), opacity: a };
    }

    // #hex
    if (String(val).charAt(0) === '#') {
      return { hex: val.substring(0, 7), opacity: 1 };
    }

    return { hex: '#000000', opacity: 1 };
  }

  function rgbToHex(r, g, b) {
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }

  function hexToRgba(hex, opacity) {
    var result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    if (!result) return hex;
    var r = parseInt(result[1], 16);
    var g = parseInt(result[2], 16);
    var b = parseInt(result[3], 16);
    if (opacity >= 1) return 'rgb(' + r + ', ' + g + ', ' + b + ')';
    return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + opacity.toFixed(2) + ')';
  }

  // ── Font Picker ────────────────────────────────────────────

  function fontPicker(label, currentFamily, onChange) {
    var container = document.createElement('div');
    container.className = 'ds-style-row';

    var html = '<label class="ds-style-label">' + label + '</label>' +
      '<select class="ds-font-select">' +
      '<option value="">— Default —</option>';

    FONT_LIST.forEach(function (f) {
      var selected = currentFamily && currentFamily.indexOf(f.family) !== -1 ? ' selected' : '';
      html += '<option value="' + f.family + '" style="font-family:\'' + f.family + '\',sans-serif"' + selected + '>' +
        f.family + ' (' + f.category + ')</option>';
    });

    html += '</select>';
    container.innerHTML = html;

    var select = container.querySelector('.ds-font-select');
    select.addEventListener('change', function () {
      onChange(this.value || null);
    });

    return container;
  }

  // ── Range Slider ───────────────────────────────────────────

  function rangeSlider(label, min, max, step, currentValue, unit, onChange) {
    var container = document.createElement('div');
    container.className = 'ds-style-row';

    container.innerHTML =
      '<label class="ds-style-label">' + label + '</label>' +
      '<div class="ds-range-control">' +
        '<input type="range" class="ds-range-input" min="' + min + '" max="' + max + '" step="' + step + '" value="' + (currentValue || 0) + '">' +
        '<input type="number" class="ds-range-number" min="' + min + '" max="' + max + '" step="' + step + '" value="' + (currentValue || 0) + '">' +
        (unit ? '<span class="ds-range-unit">' + unit + '</span>' : '') +
      '</div>';

    var rangeInput = container.querySelector('.ds-range-input');
    var numberInput = container.querySelector('.ds-range-number');

    rangeInput.addEventListener('input', function () {
      numberInput.value = this.value;
      onChange(parseFloat(this.value));
    });

    numberInput.addEventListener('change', function () {
      rangeInput.value = this.value;
      onChange(parseFloat(this.value));
    });

    return container;
  }

  // ── Alignment Buttons ──────────────────────────────────────

  function alignmentButtons(label, currentAlign, onChange) {
    var container = document.createElement('div');
    container.className = 'ds-style-row';

    var aligns = [
      { value: 'left', icon: '&#9776;' },
      { value: 'center', icon: '&#9776;' },
      { value: 'right', icon: '&#9776;' },
      { value: 'justify', icon: '&#9776;' }
    ];

    var html = '<label class="ds-style-label">' + label + '</label>' +
      '<div class="ds-align-group">';

    aligns.forEach(function (a) {
      var active = currentAlign === a.value ? ' ds-align-active' : '';
      html += '<button class="ds-align-btn' + active + '" data-align="' + a.value + '" title="' + a.value + '">' +
        '<span style="text-align:' + a.value + ';display:block;font-size:8px;line-height:1.2">&#9472;&#9472;&#9472;<br>&#9472;&#9472;<br>&#9472;&#9472;&#9472;</span>' +
        '</button>';
    });

    html += '</div>';
    container.innerHTML = html;

    var btns = container.querySelectorAll('.ds-align-btn');
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener('click', function () {
        for (var j = 0; j < btns.length; j++) btns[j].classList.remove('ds-align-active');
        this.classList.add('ds-align-active');
        onChange(this.dataset.align);
      });
    }

    return container;
  }

  // ── Text Shadow Editor ─────────────────────────────────────

  function textShadowEditor(label, currentValue, onChange) {
    var container = document.createElement('div');
    container.className = 'ds-style-row ds-style-compound';

    // Parse "1px 1px 2px #000"
    var parts = parseShadow(currentValue);

    container.innerHTML =
      '<label class="ds-style-label">' + label + '</label>' +
      '<div class="ds-shadow-control">' +
        '<input type="number" class="ds-shadow-input" data-part="x" value="' + parts.x + '" title="X offset" placeholder="X">' +
        '<input type="number" class="ds-shadow-input" data-part="y" value="' + parts.y + '" title="Y offset" placeholder="Y">' +
        '<input type="number" class="ds-shadow-input" data-part="blur" value="' + parts.blur + '" title="Blur" placeholder="Blur">' +
        '<input type="color" class="ds-color-swatch ds-shadow-color" value="' + parts.color + '">' +
      '</div>';

    var inputs = container.querySelectorAll('.ds-shadow-input, .ds-shadow-color');
    for (var i = 0; i < inputs.length; i++) {
      inputs[i].addEventListener('input', function () {
        var x = container.querySelector('[data-part="x"]').value;
        var y = container.querySelector('[data-part="y"]').value;
        var blur = container.querySelector('[data-part="blur"]').value;
        var color = container.querySelector('.ds-shadow-color').value;
        var val = x + 'px ' + y + 'px ' + blur + 'px ' + color;
        onChange(val);
      });
    }

    return container;
  }

  function parseShadow(val) {
    if (!val) return { x: 0, y: 0, blur: 0, color: '#000000' };
    var match = String(val).match(/([-\d.]+)px\s+([-\d.]+)px\s+([-\d.]+)px\s+(#[0-9a-fA-F]+|rgb[a]?\([^)]+\))/);
    if (match) {
      return { x: parseFloat(match[1]), y: parseFloat(match[2]), blur: parseFloat(match[3]), color: match[4].substring(0, 7) };
    }
    return { x: 0, y: 0, blur: 0, color: '#000000' };
  }

  // ── Checkbox Toggle ────────────────────────────────────────

  function toggleSwitch(label, currentValue, onChange) {
    var container = document.createElement('div');
    container.className = 'ds-style-row';

    container.innerHTML =
      '<label class="ds-style-label">' + label + '</label>' +
      '<label class="ds-toggle"><input type="checkbox"' + (currentValue ? ' checked' : '') + '><span class="ds-toggle-slider"></span></label>';

    var checkbox = container.querySelector('input[type="checkbox"]');
    checkbox.addEventListener('change', function () {
      onChange(this.checked);
    });

    return container;
  }

  // ── Number Input ───────────────────────────────────────────

  function numberInput(label, currentValue, min, max, step, unit, onChange) {
    var container = document.createElement('div');
    container.className = 'ds-style-row';

    container.innerHTML =
      '<label class="ds-style-label">' + label + '</label>' +
      '<div class="ds-number-control">' +
        '<input type="number" class="ds-number-input" min="' + (min || 0) + '"' +
        (max !== undefined ? ' max="' + max + '"' : '') +
        ' step="' + (step || 1) + '" value="' + (currentValue || 0) + '">' +
        (unit ? '<span class="ds-range-unit">' + unit + '</span>' : '') +
      '</div>';

    var input = container.querySelector('.ds-number-input');
    input.addEventListener('change', function () {
      onChange(parseFloat(this.value) || 0);
    });

    return container;
  }

  // ── Build Full Style Panel ─────────────────────────────────
  // Renders a complete style editor for a widget, replacing raw propRow() calls

  function buildStylePanel(widget, knotName, onPropertyChange) {
    var frag = document.createDocumentFragment();

    // Helper to create a change handler
    function changeHandler(path) {
      return function (value) {
        onPropertyChange(widget.id, path, value);
      };
    }

    // Position section
    var posHeader = document.createElement('div');
    posHeader.className = 'ds-prop-group-title';
    posHeader.textContent = 'Position';
    frag.appendChild(posHeader);

    frag.appendChild(rangeSlider('X', 0, 100, 1, widget.rect.x, '%', changeHandler('rect.x')));
    frag.appendChild(rangeSlider('Y', 0, 100, 1, widget.rect.y, '%', changeHandler('rect.y')));
    frag.appendChild(rangeSlider('Width', 1, 100, 1, widget.rect.w, '%', changeHandler('rect.w')));
    frag.appendChild(rangeSlider('Height', 1, 100, 1, widget.rect.h, '%', changeHandler('rect.h')));

    // Style section
    var styleHeader = document.createElement('div');
    styleHeader.className = 'ds-prop-group-title';
    styleHeader.textContent = 'Style';
    frag.appendChild(styleHeader);

    frag.appendChild(colorPicker('Background', widget.style.backgroundColor, changeHandler('style.backgroundColor')));
    frag.appendChild(colorPicker('Text Color', widget.style.color, changeHandler('style.color')));
    frag.appendChild(fontPicker('Font', widget.style.fontFamily, changeHandler('style.fontFamily')));
    frag.appendChild(rangeSlider('Font Size', 8, 72, 1, widget.style.fontSize || 14, 'px', changeHandler('style.fontSize')));
    frag.appendChild(alignmentButtons('Align', widget.style.textAlign || 'left', changeHandler('style.textAlign')));
    frag.appendChild(rangeSlider('Padding', 0, 50, 1, widget.style.padding || 0, 'px', changeHandler('style.padding')));
    frag.appendChild(rangeSlider('Radius', 0, 50, 1, widget.style.borderRadius || 0, 'px', changeHandler('style.borderRadius')));
    frag.appendChild(rangeSlider('Opacity', 0, 1, 0.05, widget.style.opacity !== undefined ? widget.style.opacity : 1, '', changeHandler('style.opacity')));

    // Text Shadow
    frag.appendChild(textShadowEditor('Text Shadow', widget.style.textShadow || '', changeHandler('style.textShadow')));

    // Display section
    var dispHeader = document.createElement('div');
    dispHeader.className = 'ds-prop-group-title';
    dispHeader.textContent = 'Display';
    frag.appendChild(dispHeader);

    frag.appendChild(toggleSwitch('Visible', widget.visible, changeHandler('visible')));
    frag.appendChild(toggleSwitch('Locked', widget.locked, changeHandler('locked')));
    frag.appendChild(numberInput('Z-Index', widget.zIndex || 1, 0, 999, 1, '', changeHandler('zIndex')));

    return frag;
  }

  // ── Public API ─────────────────────────────────────────────

  window.designerStyleEditor = {
    colorPicker: colorPicker,
    fontPicker: fontPicker,
    rangeSlider: rangeSlider,
    alignmentButtons: alignmentButtons,
    textShadowEditor: textShadowEditor,
    toggleSwitch: toggleSwitch,
    numberInput: numberInput,
    buildStylePanel: buildStylePanel,
    parseColor: parseColor,
    hexToRgba: hexToRgba,
    FONT_LIST: FONT_LIST
  };

  console.log('[TellStory] designer-style-editor.js loaded');
})();
