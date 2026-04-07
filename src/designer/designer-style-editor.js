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

  // ── Border Editor ──────────────────────────────────────────

  var BORDER_STYLES = ['none', 'solid', 'dashed', 'dotted', 'double', 'groove', 'ridge', 'inset', 'outset'];

  function parseBorder(val) {
    if (!val) return { width: 0, style: 'none', color: '#000000' };
    var m = String(val).match(/^(\d+(?:\.\d+)?)px\s+(\w+)\s+(#[0-9a-fA-F]+|rgb[a]?\([^)]+\))/);
    if (m) {
      var parsed = parseColor(m[3]);
      return { width: parseFloat(m[1]), style: m[2], color: parsed.hex };
    }
    // Try just "1px solid" without color
    var m2 = String(val).match(/^(\d+(?:\.\d+)?)px\s+(\w+)/);
    if (m2) return { width: parseFloat(m2[1]), style: m2[2], color: '#000000' };
    return { width: 0, style: 'none', color: '#000000' };
  }

  function borderEditor(label, currentValue, onChange) {
    var container = document.createElement('div');
    container.className = 'ds-style-row ds-style-compound ds-border-editor';

    var parts = parseBorder(currentValue);

    var stylesHtml = '';
    for (var s = 0; s < BORDER_STYLES.length; s++) {
      var sel = parts.style === BORDER_STYLES[s] ? ' selected' : '';
      stylesHtml += '<option value="' + BORDER_STYLES[s] + '"' + sel + '>' + BORDER_STYLES[s] + '</option>';
    }

    container.innerHTML =
      '<label class="ds-style-label">' + label + '</label>' +
      '<div class="ds-border-control">' +
        '<input type="number" class="ds-border-width" min="0" max="20" step="1" value="' + parts.width + '" title="Width (px)">' +
        '<select class="ds-border-style">' + stylesHtml + '</select>' +
        '<input type="color" class="ds-color-swatch ds-border-color" value="' + parts.color + '" title="Color">' +
      '</div>';

    var widthInput = container.querySelector('.ds-border-width');
    var styleSelect = container.querySelector('.ds-border-style');
    var colorInput = container.querySelector('.ds-border-color');

    function emitBorder() {
      var w = parseInt(widthInput.value, 10) || 0;
      var st = styleSelect.value;
      if (w === 0 || st === 'none') {
        onChange(null);
      } else {
        onChange(w + 'px ' + st + ' ' + colorInput.value);
      }
    }

    widthInput.addEventListener('input', emitBorder);
    styleSelect.addEventListener('change', emitBorder);
    colorInput.addEventListener('input', emitBorder);

    return container;
  }

  function borderSidesEditor(widget, onPropertyChange) {
    var container = document.createElement('div');
    container.className = 'ds-border-sides-editor';

    var style = widget.style || {};
    var sides = ['Top', 'Right', 'Bottom', 'Left'];

    // Toggle between uniform and per-side mode
    var hasPerSide = style.borderTop || style.borderRight || style.borderBottom || style.borderLeft;

    var toggleRow = document.createElement('div');
    toggleRow.className = 'ds-style-row';
    toggleRow.innerHTML =
      '<label class="ds-style-label">Per Side</label>' +
      '<label class="ds-toggle"><input type="checkbox"' + (hasPerSide ? ' checked' : '') + '><span class="ds-toggle-slider"></span></label>';

    container.appendChild(toggleRow);

    var sidesContainer = document.createElement('div');
    sidesContainer.className = 'ds-border-sides-list';
    sidesContainer.style.display = hasPerSide ? '' : 'none';

    for (var i = 0; i < sides.length; i++) {
      (function (side) {
        var prop = 'border' + side;
        var row = borderEditor(side, style[prop] || '', function (val) {
          onPropertyChange(widget.id, 'style.' + prop, val);
        });
        sidesContainer.appendChild(row);
      })(sides[i]);
    }

    container.appendChild(sidesContainer);

    var toggle = toggleRow.querySelector('input[type="checkbox"]');
    toggle.addEventListener('change', function () {
      sidesContainer.style.display = this.checked ? '' : 'none';
      if (!this.checked) {
        // Clear per-side borders when switching back to uniform
        for (var j = 0; j < sides.length; j++) {
          onPropertyChange(widget.id, 'style.border' + sides[j], null);
        }
      }
    });

    return container;
  }

  // ── Box Shadow Editor ─────────────────────────────────────

  function parseBoxShadow(val) {
    if (!val) return { x: 0, y: 0, blur: 0, spread: 0, color: '#000000', inset: false };
    var str = String(val);
    var inset = str.indexOf('inset') !== -1;
    if (inset) str = str.replace('inset', '').trim();
    var m = str.match(/([-\d.]+)px\s+([-\d.]+)px\s+([-\d.]+)px\s+([-\d.]+)px\s+(#[0-9a-fA-F]+|rgb[a]?\([^)]+\))/);
    if (m) {
      var parsed = parseColor(m[5]);
      return { x: parseFloat(m[1]), y: parseFloat(m[2]), blur: parseFloat(m[3]), spread: parseFloat(m[4]), color: parsed.hex, inset: inset };
    }
    // Try without spread
    var m2 = str.match(/([-\d.]+)px\s+([-\d.]+)px\s+([-\d.]+)px\s+(#[0-9a-fA-F]+|rgb[a]?\([^)]+\))/);
    if (m2) {
      var parsed2 = parseColor(m2[4]);
      return { x: parseFloat(m2[1]), y: parseFloat(m2[2]), blur: parseFloat(m2[3]), spread: 0, color: parsed2.hex, inset: inset };
    }
    return { x: 0, y: 0, blur: 0, spread: 0, color: '#000000', inset: false };
  }

  function boxShadowEditor(label, currentValue, onChange) {
    var container = document.createElement('div');
    container.className = 'ds-style-row ds-style-compound ds-shadow-editor';

    var parts = parseBoxShadow(currentValue);

    container.innerHTML =
      '<label class="ds-style-label">' + label + '</label>' +
      '<div class="ds-box-shadow-control">' +
        '<div class="ds-shadow-row">' +
          '<input type="number" class="ds-shadow-input" data-part="x" value="' + parts.x + '" title="X offset" placeholder="X">' +
          '<input type="number" class="ds-shadow-input" data-part="y" value="' + parts.y + '" title="Y offset" placeholder="Y">' +
          '<input type="number" class="ds-shadow-input" data-part="blur" value="' + parts.blur + '" title="Blur" placeholder="Blur" min="0">' +
          '<input type="number" class="ds-shadow-input" data-part="spread" value="' + parts.spread + '" title="Spread" placeholder="Spread">' +
        '</div>' +
        '<div class="ds-shadow-row">' +
          '<input type="color" class="ds-color-swatch ds-shadow-color" value="' + parts.color + '">' +
          '<label class="ds-shadow-inset-label"><input type="checkbox" class="ds-shadow-inset"' + (parts.inset ? ' checked' : '') + '> Inset</label>' +
        '</div>' +
      '</div>';

    var inputs = container.querySelectorAll('.ds-shadow-input, .ds-shadow-color, .ds-shadow-inset');
    for (var i = 0; i < inputs.length; i++) {
      inputs[i].addEventListener('input', emitShadow);
      inputs[i].addEventListener('change', emitShadow);
    }

    function emitShadow() {
      var x = container.querySelector('[data-part="x"]').value || '0';
      var y = container.querySelector('[data-part="y"]').value || '0';
      var blur = container.querySelector('[data-part="blur"]').value || '0';
      var spread = container.querySelector('[data-part="spread"]').value || '0';
      var color = container.querySelector('.ds-shadow-color').value;
      var inset = container.querySelector('.ds-shadow-inset').checked;
      if (x === '0' && y === '0' && blur === '0' && spread === '0') {
        onChange(null);
        return;
      }
      var val = (inset ? 'inset ' : '') + x + 'px ' + y + 'px ' + blur + 'px ' + spread + 'px ' + color;
      onChange(val);
    }

    return container;
  }

  // ── Background Image Picker ───────────────────────────────

  var BG_SIZE_OPTIONS = ['cover', 'contain', 'auto', '100% 100%'];
  var BG_POSITION_OPTIONS = ['center', 'top', 'bottom', 'left', 'right', 'top left', 'top right', 'bottom left', 'bottom right'];

  function backgroundImagePicker(widget, onPropertyChange) {
    var container = document.createElement('div');
    container.className = 'ds-bg-image-picker';
    var style = widget.style || {};

    var currentRef = style.backgroundImage || '';
    // Strip url('...') wrapper to get raw ref
    var rawRef = currentRef.replace(/^url\(['"]?/, '').replace(/['"]?\)$/, '');

    var html = '<div class="ds-prop-group-title">Background Image</div>';

    // Current value display
    if (rawRef) {
      var displayRef = rawRef.length > 30 ? '...' + rawRef.slice(-25) : rawRef;
      html += '<div class="ds-prop-row"><span class="ds-prop-label">Current</span><span class="ds-prop-value" style="font-size:10px;opacity:0.7">' +
        (typeof TSCore !== 'undefined' ? TSCore.escapeHtml(displayRef) : displayRef) + '</span></div>';
    }

    // Asset dropdown
    html += '<div class="ds-prop-row"><label class="ds-prop-label">Image</label>' +
      '<select class="ds-prop-input ds-bg-image-select">' +
      '<option value="">— None —</option></select></div>';

    // Browse button
    html += '<div class="ds-prop-row"><label class="ds-prop-label"></label>' +
      '<button class="ds-asset-browse-btn ds-bg-image-browse">Browse...</button></div>';

    // Background size
    var bgSize = style.backgroundSize || 'cover';
    html += '<div class="ds-prop-row"><label class="ds-prop-label">Size</label>' +
      '<select class="ds-prop-input ds-bg-size-select">';
    for (var s = 0; s < BG_SIZE_OPTIONS.length; s++) {
      html += '<option value="' + BG_SIZE_OPTIONS[s] + '"' + (bgSize === BG_SIZE_OPTIONS[s] ? ' selected' : '') + '>' + BG_SIZE_OPTIONS[s] + '</option>';
    }
    html += '</select></div>';

    // Background position
    var bgPos = style.backgroundPosition || 'center';
    html += '<div class="ds-prop-row"><label class="ds-prop-label">Position</label>' +
      '<select class="ds-prop-input ds-bg-pos-select">';
    for (var p = 0; p < BG_POSITION_OPTIONS.length; p++) {
      html += '<option value="' + BG_POSITION_OPTIONS[p] + '"' + (bgPos === BG_POSITION_OPTIONS[p] ? ' selected' : '') + '>' + BG_POSITION_OPTIONS[p] + '</option>';
    }
    html += '</select></div>';

    // Overlay color (tint over the image)
    html += '<div class="ds-bg-overlay-row"></div>';

    container.innerHTML = html;

    // Populate asset dropdown asynchronously
    if (window.assetStore) {
      window.assetStore.getAll(function (err, allAssets) {
        var assets = (allAssets || []).filter(function (a) { return a.category === 'image'; });
        var select = container.querySelector('.ds-bg-image-select');
        if (!select) return;
        for (var i = 0; i < assets.length; i++) {
          var opt = document.createElement('option');
          opt.value = '#asset:' + assets[i].id;
          opt.textContent = assets[i].name;
          if (rawRef === '#asset:' + assets[i].id) opt.selected = true;
          select.appendChild(opt);
        }
      });
    }

    // Bind asset select
    var assetSelect = container.querySelector('.ds-bg-image-select');
    if (assetSelect) {
      assetSelect.addEventListener('change', function () {
        var ref = this.value;
        if (!ref) {
          onPropertyChange(widget.id, 'style.backgroundImage', null);
          return;
        }
        // Resolve and set as url()
        if (window.assetStore) {
          window.assetStore.resolve(ref, function (url) {
            onPropertyChange(widget.id, 'style.backgroundImage', 'url(' + (url || ref) + ')');
          });
        } else {
          onPropertyChange(widget.id, 'style.backgroundImage', 'url(' + ref + ')');
        }
      });
    }

    // Bind browse button
    var browseBtn = container.querySelector('.ds-bg-image-browse');
    if (browseBtn) {
      browseBtn.addEventListener('click', function () {
        var fileInput = document.createElement('input');
        fileInput.type = 'file';
        fileInput.accept = 'image/*';
        fileInput.addEventListener('change', function () {
          if (!this.files || !this.files[0]) return;
          if (window.assetStore) {
            window.assetStore.importFile(this.files[0], { category: 'image' }, function (err, assetId) {
              if (err || !assetId) return;
              window.assetStore.resolve('#asset:' + assetId, function (url) {
                onPropertyChange(widget.id, 'style.backgroundImage', 'url(' + (url || '#asset:' + assetId) + ')');
                // Update dropdown
                var sel = container.querySelector('.ds-bg-image-select');
                if (sel) {
                  var opt = document.createElement('option');
                  opt.value = '#asset:' + assetId;
                  opt.textContent = fileInput.files[0].name;
                  opt.selected = true;
                  sel.appendChild(opt);
                }
              });
            });
          }
        });
        fileInput.click();
      });
    }

    // Bind size select
    var sizeSelect = container.querySelector('.ds-bg-size-select');
    if (sizeSelect) {
      sizeSelect.addEventListener('change', function () {
        onPropertyChange(widget.id, 'style.backgroundSize', this.value);
      });
    }

    // Bind position select
    var posSelect = container.querySelector('.ds-bg-pos-select');
    if (posSelect) {
      posSelect.addEventListener('change', function () {
        onPropertyChange(widget.id, 'style.backgroundPosition', this.value);
      });
    }

    return container;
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

    // Border
    frag.appendChild(borderEditor('Border', widget.style.border, changeHandler('style.border')));
    frag.appendChild(borderSidesEditor(widget, onPropertyChange));

    // Box Shadow
    frag.appendChild(boxShadowEditor('Box Shadow', widget.style.boxShadow || '', changeHandler('style.boxShadow')));

    // Text Shadow
    frag.appendChild(textShadowEditor('Text Shadow', widget.style.textShadow || '', changeHandler('style.textShadow')));

    // Background Image (for container-type widgets)
    if (widget.type === 'panel' || widget.type === 'zone' || widget.type === 'frame' || widget.type === 'narration' || widget.type === 'choices') {
      frag.appendChild(backgroundImagePicker(widget, onPropertyChange));
    }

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
    borderEditor: borderEditor,
    borderSidesEditor: borderSidesEditor,
    boxShadowEditor: boxShadowEditor,
    backgroundImagePicker: backgroundImagePicker,
    toggleSwitch: toggleSwitch,
    numberInput: numberInput,
    buildStylePanel: buildStylePanel,
    parseColor: parseColor,
    parseBorder: parseBorder,
    parseBoxShadow: parseBoxShadow,
    hexToRgba: hexToRgba,
    FONT_LIST: FONT_LIST
  };

  console.log('[TellStory] designer-style-editor.js loaded');
})();
