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

  // ── Color Presets & Palette ─────────────────────────────────

  // Theme color rows — 10 columns: 5 base shades + 5 tints
  var THEME_PALETTES = [
    ['#080c18', '#0f1530', '#141e3c', '#1e3060', '#3c64b4', '#5580cc', '#6090d0', '#88b0e0', '#a8c8e8', '#c8d0e0'],
    ['#3b2f1e', '#5c4530', '#8b5e3c', '#b08050', '#d8ccb0', '#e2d8c4', '#ecdcc2', '#f5edd6', '#faf4ea', '#fffcf5'],
    ['#08001a', '#120828', '#1e0a32', '#400080', '#b400ff', '#cc44ff', '#00ffc8', '#66ffd8', '#c0b0ff', '#e0d0ff'],
    ['#0e0505', '#1c0a0a', '#2d0f0f', '#601818', '#a01e1e', '#cc3030', '#d44040', '#e07070', '#d4a8a8', '#d4b8b8'],
    ['#060e05', '#0c1a0a', '#12230f', '#204018', '#3c7828', '#50a034', '#60b040', '#80c868', '#a8d898', '#c8d8c0'],
    ['#1a1a2e', '#2a3a60', '#4a90d9', '#68a8e8', '#88bef0', '#a0c4f0', '#b8d4f6', '#d0e4fa', '#f0f2f5', '#ffffff']
  ];

  // Standard colors (Office-style, 10 columns)
  var STANDARD_COLORS = [
    '#c00000', '#ff0000', '#ffc000', '#ffff00', '#92d050',
    '#00b050', '#00b0f0', '#0070c0', '#002060', '#7030a0'
  ];

  // Grayscale row (10 columns)
  var GRAYSCALE = [
    '#000000', '#1c1c1c', '#383838', '#545454', '#6e6e6e',
    '#8a8a8a', '#a6a6a6', '#c0c0c0', '#dedede', '#ffffff'
  ];

  // Recent colors (shared across session)
  var _recentColors = [];
  var MAX_RECENT = 10;

  // ── Custom Color Palettes (localStorage) ──────────────────
  var PALETTE_STORAGE_KEY = 'tellstory_custom_palettes';
  var _customPalettes = [];

  function loadCustomPalettes() {
    try {
      var raw = localStorage.getItem(PALETTE_STORAGE_KEY);
      if (raw) _customPalettes = JSON.parse(raw);
    } catch (e) { _customPalettes = []; }
  }

  function saveCustomPalettes() {
    try {
      localStorage.setItem(PALETTE_STORAGE_KEY, JSON.stringify(_customPalettes));
    } catch (e) { /* ignore */ }
  }

  function createPalette(name) {
    var p = { id: 'pal_' + Date.now(), name: name || 'My Palette', colors: [] };
    _customPalettes.push(p);
    saveCustomPalettes();
    return p;
  }

  function getPalette(id) {
    for (var i = 0; i < _customPalettes.length; i++) {
      if (_customPalettes[i].id === id) return _customPalettes[i];
    }
    return null;
  }

  function renamePalette(id, newName) {
    var p = getPalette(id);
    if (p) { p.name = newName; saveCustomPalettes(); }
  }

  function deletePalette(id) {
    _customPalettes = _customPalettes.filter(function (p) { return p.id !== id; });
    saveCustomPalettes();
  }

  function addColorToPalette(paletteId, hex) {
    var p = getPalette(paletteId);
    if (!p) return;
    if (!hex || hex.charAt(0) !== '#' || hex.length < 4) return;
    hex = hex.substring(0, 7).toLowerCase();
    if (p.colors.indexOf(hex) === -1) p.colors.push(hex);
    saveCustomPalettes();
  }

  function removeColorFromPalette(paletteId, hex) {
    var p = getPalette(paletteId);
    if (!p) return;
    if (!hex || hex.charAt(0) !== '#' || hex.length < 4) return;
    hex = hex.substring(0, 7).toLowerCase();
    p.colors = p.colors.filter(function (c) { return c !== hex; });
    saveCustomPalettes();
  }

  function getCustomPalettes() { return _customPalettes; }

  function addRecentColor(hex) {
    if (!hex || hex.charAt(0) !== '#' || hex.length < 4) return;
    hex = hex.substring(0, 7).toLowerCase();
    var idx = _recentColors.indexOf(hex);
    if (idx !== -1) _recentColors.splice(idx, 1);
    _recentColors.unshift(hex);
    if (_recentColors.length > MAX_RECENT) _recentColors.pop();
  }

  function generateTints(hex, count) {
    var result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    if (!result) return [];
    var r = parseInt(result[1], 16), g = parseInt(result[2], 16), b = parseInt(result[3], 16);
    var tints = [];
    for (var i = 1; i <= count; i++) {
      var factor = i / (count + 1);
      var tr = Math.round(r + (255 - r) * factor);
      var tg = Math.round(g + (255 - g) * factor);
      var tb = Math.round(b + (255 - b) * factor);
      tints.push(rgbToHex(tr, tg, tb));
    }
    return tints;
  }

  function generateShades(hex, count) {
    var result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    if (!result) return [];
    var r = parseInt(result[1], 16), g = parseInt(result[2], 16), b = parseInt(result[3], 16);
    var shades = [];
    for (var i = count; i >= 1; i--) {
      var factor = i / (count + 1);
      var sr = Math.round(r * factor);
      var sg = Math.round(g * factor);
      var sb = Math.round(b * factor);
      shades.push(rgbToHex(sr, sg, sb));
    }
    return shades;
  }

  function buildPaletteHtml(currentHex) {
    var html = '';
    var cur = (currentHex || '').toLowerCase();

    function swatchBtn(color) {
      var active = cur === color.toLowerCase() ? ' ds-palette-active' : '';
      return '<button class="ds-palette-btn' + active + '" data-color="' + color + '" title="' + color + '" style="background:' + color + '"></button>';
    }

    // Theme colors — 6 rows x 10 columns
    html += '<div class="ds-palette-section"><span class="ds-palette-section-label">Theme</span>';
    html += '<div class="ds-palette-grid">';
    for (var t = 0; t < THEME_PALETTES.length; t++) {
      for (var c = 0; c < THEME_PALETTES[t].length; c++) {
        html += swatchBtn(THEME_PALETTES[t][c]);
      }
    }
    html += '</div></div>';

    // Standard + Grayscale as two rows
    html += '<div class="ds-palette-section"><span class="ds-palette-section-label">Standard</span>';
    html += '<div class="ds-palette-grid">';
    for (var s = 0; s < STANDARD_COLORS.length; s++) html += swatchBtn(STANDARD_COLORS[s]);
    for (var g = 0; g < GRAYSCALE.length; g++) html += swatchBtn(GRAYSCALE[g]);
    html += '</div></div>';

    // Custom palettes
    for (var pi = 0; pi < _customPalettes.length; pi++) {
      var pal = _customPalettes[pi];
      if (pal.colors.length === 0) continue;
      html += '<div class="ds-palette-section"><span class="ds-palette-section-label">' +
        TSCore.escapeHtml(pal.name.length > 20 ? pal.name.substring(0, 20) + '...' : pal.name) + '</span>';
      html += '<div class="ds-palette-grid">';
      for (var pc = 0; pc < pal.colors.length; pc++) html += swatchBtn(pal.colors[pc]);
      html += '</div></div>';
    }

    // Recent
    if (_recentColors.length > 0) {
      html += '<div class="ds-palette-section"><span class="ds-palette-section-label">Recent</span>';
      html += '<div class="ds-palette-grid">';
      for (var rc = 0; rc < _recentColors.length; rc++) html += swatchBtn(_recentColors[rc]);
      html += '</div></div>';
    }

    // Footer — save to palette
    html += '<div class="ds-palette-footer">';
    html += '<button class="ds-palette-save-btn" data-action="save-color">+ Save to Palette</button>';
    if (_customPalettes.length > 0) {
      html += '<button class="ds-palette-save-btn" data-action="manage-palettes">Manage</button>';
    }
    html += '</div>';

    return html;
  }

  // ── Color Picker with Opacity ──────────────────────────────

  // Shared singleton dropdown — appended to body to avoid overflow clipping
  var _paletteDropdown = null;
  var _paletteOwner = null; // { swatch, previewBtn, emitChange }

  function ensurePaletteDropdown() {
    if (_paletteDropdown) return _paletteDropdown;
    _paletteDropdown = document.createElement('div');
    _paletteDropdown.className = 'ds-color-palette-dropdown';
    _paletteDropdown.style.display = 'none';
    document.body.appendChild(_paletteDropdown);

    // Action button clicks (save to palette, manage)
    _paletteDropdown.addEventListener('click', function (e) {
      var actionBtn = e.target.closest('[data-action]');
      if (actionBtn) {
        var action = actionBtn.dataset.action;
        if (action === 'save-color') {
          var currentColor = _paletteOwner ? _paletteOwner.swatch.value : '#000000';
          // Show palette selector or create new
          if (_customPalettes.length === 0) {
            var name = prompt('New palette name:', 'My Palette');
            if (!name) return;
            var pal = createPalette(name);
            addColorToPalette(pal.id, currentColor);
          } else {
            var choices = _customPalettes.map(function (p, i) { return (i + 1) + '. ' + p.name; }).join('\n');
            var pick = prompt('Add ' + currentColor + ' to palette:\n' + choices + '\n\nEnter number, or type a name for a new palette:', '1');
            if (!pick) return;
            var idx = parseInt(pick, 10) - 1;
            if (idx >= 0 && idx < _customPalettes.length) {
              addColorToPalette(_customPalettes[idx].id, currentColor);
            } else {
              var newPal = createPalette(pick);
              addColorToPalette(newPal.id, currentColor);
            }
          }
          // Refresh dropdown to show updated palette
          if (_paletteOwner) {
            _paletteDropdown.innerHTML = buildPaletteHtml(_paletteOwner.swatch.value);
          }
          return;
        }
        if (action === 'manage-palettes') {
          closePaletteDropdown();
          showManagePalettesDialog();
          return;
        }
      }

      // Swatch clicks — call onSelectColor directly with the exact hex.
      var btn = e.target.closest('.ds-palette-btn');
      if (!btn || !_paletteOwner) return;
      var color = btn.dataset.color;
      if (!color) return;
      // Grab references before closing (closePaletteDropdown nulls _paletteOwner)
      var owner = _paletteOwner;
      closePaletteDropdown();
      if (owner.onSelectColor) {
        owner.onSelectColor(color);
      } else {
        owner.swatch.value = color;
        owner.previewBtn.style.background = color;
        addRecentColor(color);
        owner.emitChange();
      }
    });

    // Close on outside click
    document.addEventListener('click', function (e) {
      if (_paletteDropdown && _paletteDropdown.style.display !== 'none' &&
          !_paletteDropdown.contains(e.target) &&
          (!_paletteOwner || !_paletteOwner.previewBtn.contains(e.target))) {
        closePaletteDropdown();
      }
    });

    return _paletteDropdown;
  }

  function showManagePalettesDialog() {
    var existing = document.querySelector('.ds-manage-palettes-dialog');
    if (existing) { existing.remove(); return; }

    var dialog = document.createElement('div');
    dialog.className = 'ds-manage-palettes-dialog';

    function render() {
      var html = '<div class="ds-color-scheme-title">Manage Palettes</div>';
      if (_customPalettes.length === 0) {
        html += '<div style="font-size:11px;color:var(--text-secondary);padding:8px 0">No custom palettes yet.</div>';
      }
      for (var i = 0; i < _customPalettes.length; i++) {
        var p = _customPalettes[i];
        html += '<div class="ds-palette-manage-item" data-palette-id="' + p.id + '">';
        html += '<span class="ds-palette-manage-name">' + TSCore.escapeHtml(p.name.length > 18 ? p.name.substring(0, 18) + '...' : p.name) + '</span>';
        html += '<span class="ds-palette-manage-count">' + p.colors.length + ' colors</span>';
        html += '<button class="ds-palette-manage-action" data-manage="rename" data-id="' + p.id + '" title="Rename">&#9998;</button>';
        html += '<button class="ds-palette-manage-action ds-danger" data-manage="delete" data-id="' + p.id + '" title="Delete">&times;</button>';
        html += '</div>';
      }
      html += '<div class="ds-color-scheme-actions">';
      html += '<button class="ds-prop-action-btn" data-manage="new">+ New Palette</button>';
      html += '<button class="ds-prop-action-btn" data-manage="close">Close</button>';
      html += '</div>';
      dialog.innerHTML = html;
    }

    render();
    dialog.style.top = '50%';
    dialog.style.left = '50%';
    dialog.style.transform = 'translate(-50%, -50%)';
    document.body.appendChild(dialog);

    dialog.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-manage]');
      if (!btn) return;
      var action = btn.dataset.manage;
      var id = btn.dataset.id;
      if (action === 'rename' && id) {
        var pal = getPalette(id);
        if (!pal) return;
        var newName = prompt('Rename palette:', pal.name);
        if (newName) { renamePalette(id, newName); render(); }
      } else if (action === 'delete' && id) {
        if (confirm('Delete this palette?')) { deletePalette(id); render(); }
      } else if (action === 'new') {
        var name = prompt('New palette name:', 'My Palette');
        if (name) { createPalette(name); render(); }
      } else if (action === 'close') {
        dialog.remove();
      }
    });
  }

  function openPaletteDropdown(previewBtn, currentHex, swatch, emitChange, onSelectColor) {
    var dd = ensurePaletteDropdown();
    _paletteOwner = { swatch: swatch, previewBtn: previewBtn, emitChange: emitChange, onSelectColor: onSelectColor || null };
    dd.innerHTML = buildPaletteHtml(currentHex);

    // Position below the preview button
    var rect = previewBtn.getBoundingClientRect();
    dd.style.top = (rect.bottom + 2) + 'px';
    dd.style.left = rect.left + 'px';
    dd.style.display = '';
  }

  function closePaletteDropdown() {
    if (_paletteDropdown) {
      _paletteDropdown.style.display = 'none';
      _paletteOwner = null;
    }
  }

  // Inline color swatch with palette — for embedding inside compound editors.
  // Returns a span containing a palette button + hidden color input.
  // Call onChange(hexColor) when color changes.
  function colorSwatch(currentHex, onChange) {
    var span = document.createElement('span');
    span.className = 'ds-color-swatch-pair';

    var hex = currentHex || '#000000';
    if (hex.charAt(0) !== '#') {
      var p = parseColor(hex);
      hex = p.hex;
    }

    span.innerHTML =
      '<button class="ds-color-preview-btn" title="Open palette" style="background:' + hex + '"></button>' +
      '<input type="color" class="ds-color-swatch" value="' + hex + '">';

    var previewBtn = span.querySelector('.ds-color-preview-btn');
    var swatch = span.querySelector('.ds-color-swatch');

    // Called when native input changes
    function emit() {
      previewBtn.style.background = swatch.value;
      addRecentColor(swatch.value);
      onChange(swatch.value);
    }

    // Called when palette swatch is clicked — uses exact hex, not input value
    function onSelectColor(exactHex) {

      previewBtn.style.background = exactHex;
      swatch.value = exactHex;
      addRecentColor(exactHex);
      onChange(exactHex);
    }

    swatch.addEventListener('input', emit);

    previewBtn.addEventListener('click', function (e) {
      e.stopPropagation();

      if (_paletteDropdown && _paletteDropdown.style.display !== 'none' && _paletteOwner && _paletteOwner.previewBtn === previewBtn) {
        closePaletteDropdown();
      } else {
        openPaletteDropdown(previewBtn, swatch.value, swatch, emit, onSelectColor);
      }
    });

    return span;
  }

  function colorPicker(label, currentValue, onChange) {
    var container = document.createElement('div');
    container.className = 'ds-style-row ds-color-picker-row';

    // Parse current value
    var parsed = parseColor(currentValue);

    container.innerHTML =
      '<label class="ds-style-label">' + label + '</label>' +
      '<div class="ds-color-control">' +
        '<button class="ds-color-preview-btn" title="Open palette" style="background:' + (currentValue || '#000000') + '"></button>' +
        '<input type="color" class="ds-color-swatch" value="' + parsed.hex + '">' +
        '<input type="range" class="ds-opacity-slider" min="0" max="100" value="' + Math.round(parsed.opacity * 100) + '" title="Opacity: ' + Math.round(parsed.opacity * 100) + '%">' +
        '<span class="ds-opacity-label">' + Math.round(parsed.opacity * 100) + '%</span>' +
      '</div>';

    var swatch = container.querySelector('.ds-color-swatch');
    var slider = container.querySelector('.ds-opacity-slider');
    var opLabel = container.querySelector('.ds-opacity-label');
    var previewBtn = container.querySelector('.ds-color-preview-btn');

    function emitChange() {
      var hex = swatch.value;
      var opacity = parseInt(slider.value, 10) / 100;
      opLabel.textContent = slider.value + '%';
      slider.title = 'Opacity: ' + slider.value + '%';
      previewBtn.style.background = hexToRgba(hex, opacity);
      addRecentColor(hex);
      var rgba = hexToRgba(hex, opacity);

      onChange(rgba);
    }

    // Called when palette swatch is clicked — uses exact hex, not input value
    function onSelectColor(exactHex) {
      swatch.value = exactHex;
      var opacity = parseInt(slider.value, 10) / 100;
      var final_rgba = hexToRgba(exactHex, opacity);
      previewBtn.style.background = final_rgba;
      addRecentColor(exactHex);

      onChange(final_rgba);
    }

    swatch.addEventListener('input', emitChange);
    slider.addEventListener('input', emitChange);

    // Palette toggle — opens body-level dropdown
    previewBtn.addEventListener('click', function (e) {
      e.stopPropagation();

      if (_paletteDropdown && _paletteDropdown.style.display !== 'none' && _paletteOwner && _paletteOwner.previewBtn === previewBtn) {
        closePaletteDropdown();
      } else {
        openPaletteDropdown(previewBtn, swatch.value, swatch, emitChange, onSelectColor);
      }
    });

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
    var shadowColor = parts.color;

    container.innerHTML =
      '<label class="ds-style-label">' + label + '</label>' +
      '<div class="ds-shadow-control">' +
        '<input type="number" class="ds-shadow-input" data-part="x" value="' + parts.x + '" title="X offset" placeholder="X">' +
        '<input type="number" class="ds-shadow-input" data-part="y" value="' + parts.y + '" title="Y offset" placeholder="Y">' +
        '<input type="number" class="ds-shadow-input" data-part="blur" value="' + parts.blur + '" title="Blur" placeholder="Blur">' +
        '<span class="ds-shadow-color-slot"></span>' +
      '</div>';

    var colorSlot = container.querySelector('.ds-shadow-color-slot');
    colorSlot.appendChild(colorSwatch(shadowColor, function (hex) {
      shadowColor = hex;
      emitShadow();
    }));

    function emitShadow() {
      var x = container.querySelector('[data-part="x"]').value;
      var y = container.querySelector('[data-part="y"]').value;
      var blur = container.querySelector('[data-part="blur"]').value;
      onChange(x + 'px ' + y + 'px ' + blur + 'px ' + shadowColor);
    }

    var inputs = container.querySelectorAll('.ds-shadow-input');
    for (var i = 0; i < inputs.length; i++) {
      inputs[i].addEventListener('input', emitShadow);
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
        '<span class="ds-border-color-slot"></span>' +
      '</div>';

    var widthInput = container.querySelector('.ds-border-width');
    var styleSelect = container.querySelector('.ds-border-style');
    var colorSlot = container.querySelector('.ds-border-color-slot');
    var currentColor = parts.color;

    var colorEl = colorSwatch(currentColor, function (hex) {
      currentColor = hex;
      emitBorder();
    });
    colorSlot.appendChild(colorEl);

    function emitBorder() {
      var w = parseInt(widthInput.value, 10) || 0;
      var st = styleSelect.value;
      if (w === 0 || st === 'none') {
        onChange(null);
      } else {
        onChange(w + 'px ' + st + ' ' + currentColor);
      }
    }

    widthInput.addEventListener('input', emitBorder);
    styleSelect.addEventListener('change', emitBorder);

    return container;
  }

  // ── Border Presets ──────────────────────────────────────────

  var BORDER_PRESETS = [
    { id: 'none', name: 'None', icon: '[ ]',
      border: null, borderTop: null, borderRight: null, borderBottom: null, borderLeft: null, borderRadius: 0, boxShadow: null },
    { id: 'box', name: 'Box', icon: '[#]',
      border: '1px solid rgba(255,255,255,0.3)', borderTop: null, borderRight: null, borderBottom: null, borderLeft: null, borderRadius: 0, boxShadow: null },
    { id: 'rounded', name: 'Rounded', icon: '(#)',
      border: '1px solid rgba(255,255,255,0.3)', borderTop: null, borderRight: null, borderBottom: null, borderLeft: null, borderRadius: 12, boxShadow: null },
    { id: 'thick', name: 'Thick', icon: '[=]',
      border: '3px solid rgba(255,255,255,0.5)', borderTop: null, borderRight: null, borderBottom: null, borderLeft: null, borderRadius: 0, boxShadow: null },
    { id: 'bottom-line', name: 'Bottom Line', icon: '[_]',
      border: null, borderTop: null, borderRight: null, borderBottom: '2px solid rgba(255,255,255,0.4)', borderLeft: null, borderRadius: 0, boxShadow: null },
    { id: 'top-bottom', name: 'Top + Bottom', icon: '[-]',
      border: null, borderTop: '1px solid rgba(255,255,255,0.3)', borderRight: null, borderBottom: '1px solid rgba(255,255,255,0.3)', borderLeft: null, borderRadius: 0, boxShadow: null },
    { id: 'left-accent', name: 'Left Accent', icon: '[|]',
      border: null, borderTop: null, borderRight: null, borderBottom: null, borderLeft: '3px solid rgba(74,144,217,0.8)', borderRadius: 0, boxShadow: null },
    { id: 'dashed', name: 'Dashed', icon: '[:]',
      border: '1px dashed rgba(255,255,255,0.3)', borderTop: null, borderRight: null, borderBottom: null, borderLeft: null, borderRadius: 0, boxShadow: null },
    { id: 'double', name: 'Double', icon: '[||]',
      border: '3px double rgba(255,255,255,0.4)', borderTop: null, borderRight: null, borderBottom: null, borderLeft: null, borderRadius: 0, boxShadow: null },
    { id: 'shadow-box', name: 'Shadow Box', icon: '[/]',
      border: '1px solid rgba(255,255,255,0.15)', borderTop: null, borderRight: null, borderBottom: null, borderLeft: null, borderRadius: 4, boxShadow: '2px 2px 8px 0px rgba(0,0,0,0.5)' },
    { id: 'glow', name: 'Glow', icon: '[*]',
      border: '1px solid rgba(74,144,217,0.4)', borderTop: null, borderRight: null, borderBottom: null, borderLeft: null, borderRadius: 8, boxShadow: '0px 0px 12px 2px rgba(74,144,217,0.3)' },
    { id: 'inset', name: 'Inset', icon: '[v]',
      border: '1px solid rgba(0,0,0,0.3)', borderTop: null, borderRight: null, borderBottom: null, borderLeft: null, borderRadius: 2, boxShadow: 'inset 0px 2px 6px 0px rgba(0,0,0,0.4)' }
  ];

  function borderPresetsPanel(widget, onPropertyChange) {
    var container = document.createElement('div');
    container.className = 'ds-border-presets';

    var html = '<div class="ds-palette-section-label">Border Presets</div>';
    html += '<div class="ds-border-presets-grid">';
    for (var i = 0; i < BORDER_PRESETS.length; i++) {
      var p = BORDER_PRESETS[i];
      html += '<button class="ds-border-preset-btn" data-preset="' + p.id + '" title="' + p.name + '">' +
        '<span class="ds-border-preset-icon">' + p.icon + '</span>' +
        '<span class="ds-border-preset-name">' + p.name + '</span></button>';
    }
    html += '</div>';

    container.innerHTML = html;

    container.addEventListener('click', function (e) {
      var btn = e.target.closest('.ds-border-preset-btn');
      if (!btn) return;
      var presetId = btn.dataset.preset;
      var preset = null;
      for (var j = 0; j < BORDER_PRESETS.length; j++) {
        if (BORDER_PRESETS[j].id === presetId) { preset = BORDER_PRESETS[j]; break; }
      }
      if (!preset) return;

      // Apply all border properties from the preset
      onPropertyChange(widget.id, 'style.border', preset.border);
      onPropertyChange(widget.id, 'style.borderTop', preset.borderTop);
      onPropertyChange(widget.id, 'style.borderRight', preset.borderRight);
      onPropertyChange(widget.id, 'style.borderBottom', preset.borderBottom);
      onPropertyChange(widget.id, 'style.borderLeft', preset.borderLeft);
      onPropertyChange(widget.id, 'style.borderRadius', preset.borderRadius);
      if (preset.boxShadow !== undefined) {
        onPropertyChange(widget.id, 'style.boxShadow', preset.boxShadow);
      }
    });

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
    var boxColor = parts.color;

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
          '<span class="ds-shadow-color-slot"></span>' +
          '<label class="ds-shadow-inset-label"><input type="checkbox" class="ds-shadow-inset"' + (parts.inset ? ' checked' : '') + '> Inset</label>' +
        '</div>' +
      '</div>';

    var colorSlot = container.querySelector('.ds-shadow-color-slot');
    colorSlot.appendChild(colorSwatch(boxColor, function (hex) {
      boxColor = hex;
      emitShadow();
    }));

    var inputs = container.querySelectorAll('.ds-shadow-input, .ds-shadow-inset');
    for (var i = 0; i < inputs.length; i++) {
      inputs[i].addEventListener('input', emitShadow);
      inputs[i].addEventListener('change', emitShadow);
    }

    function emitShadow() {
      var x = container.querySelector('[data-part="x"]').value || '0';
      var y = container.querySelector('[data-part="y"]').value || '0';
      var blur = container.querySelector('[data-part="blur"]').value || '0';
      var spread = container.querySelector('[data-part="spread"]').value || '0';
      var inset = container.querySelector('.ds-shadow-inset').checked;
      if (x === '0' && y === '0' && blur === '0' && spread === '0') {
        onChange(null);
        return;
      }
      var val = (inset ? 'inset ' : '') + x + 'px ' + y + 'px ' + blur + 'px ' + spread + 'px ' + boxColor;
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
            var _sid = window.designerData ? window.designerData.getStoryId() : null;
            window.assetStore.importFile(this.files[0], { category: 'image', scope: 'story', storyId: _sid }, function (err, assetId) {
              if (err || !assetId) return;
              window.assetStore.resolve('#asset:' + assetId, function () {
                onPropertyChange(widget.id, 'style.backgroundImage', 'url(#asset:' + assetId + ')');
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

  // ── Select Input ────────────────────────────────────────────

  function selectInput(label, options, currentValue, onChange) {
    var container = document.createElement('div');
    container.className = 'ds-style-row';
    var html = '<label class="ds-style-label">' + label + '</label>';
    html += '<select class="ds-font-select">';
    for (var i = 0; i < options.length; i++) {
      var o = options[i];
      html += '<option value="' + o.value + '"' + (currentValue === o.value ? ' selected' : '') + '>' + TSCore.escapeHtml(o.label) + '</option>';
    }
    html += '</select>';
    container.innerHTML = html;
    container.querySelector('select').addEventListener('change', function () {
      onChange(this.value || null);
    });
    return container;
  }

  // ── Text Input ─────────────────────────────────────────────

  function textInput(label, currentValue, placeholder, onChange) {
    var container = document.createElement('div');
    container.className = 'ds-style-row';
    container.innerHTML =
      '<label class="ds-style-label">' + label + '</label>' +
      '<input type="text" class="ds-prop-input" value="' + TSCore.escapeHtml(currentValue || '') + '" placeholder="' + TSCore.escapeHtml(placeholder || '') + '">';
    container.querySelector('input').addEventListener('change', function () {
      onChange(this.value || null);
    });
    return container;
  }

  // ── Shape Image Picker ─────────────────────────────────────

  function _shapeImagePicker(widget, onPropertyChange) {
    var container = document.createElement('div');
    var props = widget.props || {};
    var currentRef = props.assetRef || '';

    var html = '<div class="ds-style-row"><label class="ds-style-label">Asset</label>' +
      '<select class="ds-prop-input ds-shape-image-select">' +
      '<option value="">-- None --</option></select></div>';

    container.innerHTML = html;

    // Populate async
    if (window.assetStore) {
      window.assetStore.getAll(function (err, allAssets) {
        var assets = (allAssets || []).filter(function (a) { return a.category === 'image'; });
        var select = container.querySelector('.ds-shape-image-select');
        if (!select) return;
        for (var i = 0; i < assets.length; i++) {
          var opt = document.createElement('option');
          opt.value = '#asset:' + assets[i].id;
          opt.textContent = assets[i].name;
          if (currentRef === '#asset:' + assets[i].id) opt.selected = true;
          select.appendChild(opt);
        }
      });
    }

    var select = container.querySelector('.ds-shape-image-select');
    if (select) {
      select.addEventListener('change', function () {
        onPropertyChange(widget.id, 'props.assetRef', this.value || null);
      });
    }

    return container;
  }

  // ── Paragraph Options Builder ───────────────────────────────

  function buildParagraphOptions(knotName) {
    var options = [{ value: '-1', label: 'All paragraphs' }];
    var knotData = window.TSCore && window.TSCore.state && window.TSCore.state.parsedData &&
      window.TSCore.state.parsedData.knots && window.TSCore.state.parsedData.knots[knotName];
    var knotContent = knotData && knotData.content ? knotData.content : [];
    var paragraphs = [];
    for (var i = 0; i < knotContent.length; i++) {
      var line = knotContent[i].trim();
      if (line && line.charAt(0) !== '#' && line.charAt(0) !== '-' &&
          line.charAt(0) !== '*' && line.charAt(0) !== '+' &&
          line.indexOf('->') !== 0) {
        paragraphs.push(line);
      }
    }
    for (var j = 0; j < paragraphs.length; j++) {
      var preview = paragraphs[j].length > 40 ? paragraphs[j].substring(0, 37) + '...' : paragraphs[j];
      options.push({ value: String(j), label: 'P' + j + ': ' + preview });
    }
    return options;
  }

  // ── Collapsible Group ───────────────────────────────────────

  function collapsibleGroup(title, defaultOpen) {
    var wrapper = document.createElement('div');
    wrapper.className = 'ds-prop-group';

    var header = document.createElement('div');
    header.className = 'ds-prop-group-title ds-collapsible';
    header.textContent = title;

    var storageKey = 'ds_collapse_' + title.replace(/\s+/g, '_').toLowerCase();
    var stored = null;
    try { stored = sessionStorage.getItem(storageKey); } catch (e) { /* ignore */ }
    var isOpen = stored !== null ? stored !== '1' : (defaultOpen !== false);

    if (!isOpen) wrapper.classList.add('ds-collapsed');

    header.addEventListener('click', function () {
      var collapsed = wrapper.classList.toggle('ds-collapsed');
      try { sessionStorage.setItem(storageKey, collapsed ? '1' : '0'); } catch (e) { /* ignore */ }
    });

    wrapper.appendChild(header);
    return wrapper;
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
    var posGroup = collapsibleGroup('Position', true);
    posGroup.appendChild(rangeSlider('X', 0, 100, 1, widget.rect.x, '%', changeHandler('rect.x')));
    posGroup.appendChild(rangeSlider('Y', 0, 100, 1, widget.rect.y, '%', changeHandler('rect.y')));
    posGroup.appendChild(rangeSlider('Width', 1, 100, 1, widget.rect.w, '%', changeHandler('rect.w')));
    posGroup.appendChild(rangeSlider('Height', 1, 100, 1, widget.rect.h, '%', changeHandler('rect.h')));
    frag.appendChild(posGroup);

    // Shape section (before generic style)
    if (widget.type === 'shape') {
      var shapeGroup = collapsibleGroup('Shape', true);

      var shapeProps = widget.props || {};
      shapeGroup.appendChild(selectInput('Shape Type', [
        { value: 'rect', label: 'Rectangle' },
        { value: 'circle', label: 'Circle' },
        { value: 'ellipse', label: 'Ellipse' },
        { value: 'triangle', label: 'Triangle' },
        { value: 'hexagon', label: 'Hexagon' },
        { value: 'star', label: 'Star' },
        { value: 'diamond', label: 'Diamond' },
        { value: 'arrow', label: 'Arrow' }
      ], shapeProps.shapeType || 'rect', changeHandler('props.shapeType')));

      shapeGroup.appendChild(colorPicker('Fill', shapeProps.fill || '#4a90d9', changeHandler('props.fill')));
      shapeGroup.appendChild(colorPicker('Stroke', shapeProps.stroke || null, changeHandler('props.stroke')));
      shapeGroup.appendChild(rangeSlider('Stroke Width', 0, 20, 1, shapeProps.strokeWidth || 0, 'px', changeHandler('props.strokeWidth')));
      shapeGroup.appendChild(rangeSlider('Rotation', 0, 360, 1, shapeProps.rotation || 0, '\u00B0', changeHandler('props.rotation')));
      frag.appendChild(shapeGroup);

      // ── Shape Text ──
      var textGroup = collapsibleGroup('Text Content', true);

      var hasBinding = widget.binding && widget.binding.source === 'passage';
      var textMode = hasBinding ? 'bound' : (shapeProps.text ? 'custom' : 'none');
      textGroup.appendChild(selectInput('Text Source', [
        { value: 'none', label: 'None' },
        { value: 'custom', label: 'Custom Text' },
        { value: 'bound', label: 'Story Text' }
      ], textMode, function (mode) {
        if (mode === 'none') {
          onPropertyChange(widget.id, 'props.text', null);
          onPropertyChange(widget.id, 'binding', null);
        } else if (mode === 'custom') {
          onPropertyChange(widget.id, 'binding', null);
          onPropertyChange(widget.id, 'props.text', shapeProps.text || 'Text');
        } else if (mode === 'bound') {
          onPropertyChange(widget.id, 'props.text', null);
          onPropertyChange(widget.id, 'binding', { source: 'passage', paragraphIndex: 0 });
        }
        // Rebuild panel after scene:changed debounce (100ms) completes
        setTimeout(function () {
          if (window.designerPanel && window.designerPanel.selectWidget) {
            window.designerPanel.selectWidget(widget.id);
          }
        }, 150);
      }));

      if (textMode === 'custom') {
        textGroup.appendChild(textInput('Text', shapeProps.text || '', 'Enter text...', changeHandler('props.text')));
      } else if (textMode === 'bound') {
        var paraOptions = buildParagraphOptions(knotName);
        var curIdx = (widget.binding && widget.binding.paragraphIndex !== undefined) ? String(widget.binding.paragraphIndex) : '-1';
        textGroup.appendChild(selectInput('Paragraph', paraOptions, curIdx, function (val) {
          var idx = parseInt(val, 10);
          if (idx < 0) {
            // All paragraphs — remove paragraphIndex
            onPropertyChange(widget.id, 'binding', { source: 'passage' });
          } else {
            onPropertyChange(widget.id, 'binding.paragraphIndex', idx);
          }
        }));
      }

      if (textMode !== 'none') {
        textGroup.appendChild(rangeSlider('Font Size', 8, 72, 1, shapeProps.fontSize || 14, 'px', changeHandler('props.fontSize')));
        textGroup.appendChild(colorPicker('Text Color', shapeProps.fontColor || '#ffffff', changeHandler('props.fontColor')));
        textGroup.appendChild(selectInput('Text Align', [
          { value: 'left', label: 'Left' },
          { value: 'center', label: 'Center' },
          { value: 'right', label: 'Right' }
        ], shapeProps.textAlign || 'center', changeHandler('props.textAlign')));
        textGroup.appendChild(selectInput('Vertical Align', [
          { value: 'top', label: 'Top' },
          { value: 'center', label: 'Center' },
          { value: 'bottom', label: 'Bottom' }
        ], shapeProps.textVerticalAlign || 'center', changeHandler('props.textVerticalAlign')));
      }
      frag.appendChild(textGroup);

      // ── Shape Image Mask ──
      var imgGroup = collapsibleGroup('Image Fill', false);
      imgGroup.appendChild(_shapeImagePicker(widget, onPropertyChange));
      if (shapeProps.assetRef) {
        imgGroup.appendChild(selectInput('Image Fit', [
          { value: 'cover', label: 'Cover' },
          { value: 'contain', label: 'Contain' },
          { value: 'fill', label: 'Fill' }
        ], shapeProps.imageFit || 'cover', changeHandler('props.imageFit')));
      }
      frag.appendChild(imgGroup);
    }

    // Style section — filter controls by widget type relevance
    var STYLE_OVERRIDES = {
      'image':    { bg: false, textColor: false, font: false, fontSize: false, align: false, textShadow: false, bgImage: false },
      'sprite':   { bg: false, textColor: false, font: false, fontSize: false, align: false, textShadow: false, bgImage: false },
      'media':    { textColor: false, font: false, fontSize: false, align: false, textShadow: false },
      'shape':    { bg: false, textColor: false, font: false, fontSize: false, align: false, textShadow: false, bgImage: false },
      'hotspot':  { font: false, fontSize: false, textShadow: false, bgImage: false },
      'frame':    { textColor: false, font: false, fontSize: false, align: false, textShadow: false, bgImage: false }
    };
    var overrides = STYLE_OVERRIDES[widget.type] || {};
    var show = function (key) { return overrides[key] !== false; };

    var styleGroup = collapsibleGroup('Style', false);
    if (show('bg')) styleGroup.appendChild(colorPicker('Background', widget.style.backgroundColor, changeHandler('style.backgroundColor')));
    if (show('textColor')) styleGroup.appendChild(colorPicker('Text Color', widget.style.color, changeHandler('style.color')));
    if (show('font')) styleGroup.appendChild(fontPicker('Font', widget.style.fontFamily, changeHandler('style.fontFamily')));
    if (show('fontSize')) styleGroup.appendChild(rangeSlider('Font Size', 8, 72, 1, widget.style.fontSize || 14, 'px', changeHandler('style.fontSize')));
    if (show('align')) styleGroup.appendChild(alignmentButtons('Align', widget.style.textAlign || 'left', changeHandler('style.textAlign')));
    styleGroup.appendChild(rangeSlider('Padding', 0, 50, 1, widget.style.padding || 0, 'px', changeHandler('style.padding')));
    styleGroup.appendChild(rangeSlider('Radius', 0, 50, 1, widget.style.borderRadius || 0, 'px', changeHandler('style.borderRadius')));

    // Border presets + editor
    styleGroup.appendChild(borderPresetsPanel(widget, onPropertyChange));
    styleGroup.appendChild(borderEditor('Border', widget.style.border, changeHandler('style.border')));
    styleGroup.appendChild(borderSidesEditor(widget, onPropertyChange));

    // Box Shadow
    styleGroup.appendChild(boxShadowEditor('Box Shadow', widget.style.boxShadow || '', changeHandler('style.boxShadow')));

    // Text Shadow
    if (show('textShadow')) styleGroup.appendChild(textShadowEditor('Text Shadow', widget.style.textShadow || '', changeHandler('style.textShadow')));

    // Background Image (for container-type widgets)
    if (show('bgImage') && (widget.type === 'panel' || widget.type === 'zone' || widget.type === 'frame' || widget.type === 'narration' || widget.type === 'choices')) {
      styleGroup.appendChild(backgroundImagePicker(widget, onPropertyChange));
    }
    frag.appendChild(styleGroup);

    // Transform section — available to all widget types except zone and shape (shape has its own rotation)
    if (widget.type !== 'zone' && widget.type !== 'shape') {
      var txGroup = collapsibleGroup('Transform', false);

      // Build clip-path options: shapes from renderer + geometric presets
      var clipOptions = [{ value: '', label: '\u2014 None \u2014' }];
      var shapeClips = window.designerRenderer && window.designerRenderer.SHAPE_CLIPS ? window.designerRenderer.SHAPE_CLIPS : {};
      var shapeNames = { circle: 'Circle', ellipse: 'Ellipse', triangle: 'Triangle', hexagon: 'Hexagon', star: 'Star', diamond: 'Diamond', arrow: 'Arrow' };
      var sk = Object.keys(shapeNames);
      for (var sci = 0; sci < sk.length; sci++) {
        if (shapeClips[sk[sci]]) clipOptions.push({ value: shapeClips[sk[sci]], label: shapeNames[sk[sci]] });
      }
      clipOptions.push({ value: 'polygon(0 0, 100% 0, 85% 100%, 0% 100%)', label: 'Slant Right' });
      clipOptions.push({ value: 'polygon(15% 0, 100% 0, 100% 100%, 0% 100%)', label: 'Slant Left' });
      clipOptions.push({ value: 'polygon(5% 0, 100% 0, 95% 100%, 0% 100%)', label: 'Parallelogram' });
      clipOptions.push({ value: 'polygon(0 0, 100% 0, 100% 85%, 85% 100%, 0 100%)', label: 'Notched Corner' });
      clipOptions.push({ value: 'inset(2% round 12px)', label: 'Rounded Inset' });

      txGroup.appendChild(selectInput('Clip Path', clipOptions, widget.style.clipPath || '', changeHandler('style.clipPath')));

      txGroup.appendChild(textInput('Custom Clip', widget.style.clipPath, 'polygon(...) or circle(...)', changeHandler('style.clipPath')));

      txGroup.appendChild(selectInput('Transform', [
        { value: '', label: '\u2014 None \u2014' },
        { value: 'rotate(2deg)', label: 'Tilt Right 2\u00B0' },
        { value: 'rotate(-2deg)', label: 'Tilt Left 2\u00B0' },
        { value: 'rotate(5deg)', label: 'Tilt Right 5\u00B0' },
        { value: 'rotate(-5deg)', label: 'Tilt Left 5\u00B0' },
        { value: 'skewX(3deg)', label: 'Skew Right' },
        { value: 'skewX(-3deg)', label: 'Skew Left' },
        { value: 'scale(1.05)', label: 'Scale Up 5%' },
        { value: 'scale(0.95)', label: 'Scale Down 5%' },
        { value: 'perspective(800px) rotateY(5deg)', label: 'Perspective Right' },
        { value: 'perspective(800px) rotateY(-5deg)', label: 'Perspective Left' }
      ], widget.style.transform || '', changeHandler('style.transform')));

      txGroup.appendChild(textInput('Custom Transform', widget.style.transform, 'rotate(...) skew(...) scale(...)', changeHandler('style.transform')));
      frag.appendChild(txGroup);
    }

    // Display section
    var dispGroup = collapsibleGroup('Display', true);
    dispGroup.appendChild(toggleSwitch('Visible', widget.visible, changeHandler('visible')));
    dispGroup.appendChild(toggleSwitch('Locked', widget.locked, changeHandler('locked')));
    dispGroup.appendChild(rangeSlider('Opacity', 0, 1, 0.05, widget.style.opacity !== undefined ? widget.style.opacity : 1, '', changeHandler('style.opacity')));
    dispGroup.appendChild(numberInput('Z-Index', widget.zIndex || 1, 0, 999, 1, '', changeHandler('zIndex')));
    frag.appendChild(dispGroup);

    return frag;
  }

  // ── Public API ─────────────────────────────────────────────

  window.designerStyleEditor = {
    colorPicker: colorPicker,
    fontPicker: fontPicker,
    rangeSlider: rangeSlider,
    alignmentButtons: alignmentButtons,
    textShadowEditor: textShadowEditor,
    colorSwatch: colorSwatch,
    borderEditor: borderEditor,
    borderPresetsPanel: borderPresetsPanel,
    borderSidesEditor: borderSidesEditor,
    boxShadowEditor: boxShadowEditor,
    backgroundImagePicker: backgroundImagePicker,
    selectInput: selectInput,
    textInput: textInput,
    BORDER_PRESETS: BORDER_PRESETS,
    THEME_PALETTES: THEME_PALETTES,
    STANDARD_COLORS: STANDARD_COLORS,
    createPalette: createPalette,
    deletePalette: deletePalette,
    renamePalette: renamePalette,
    addColorToPalette: addColorToPalette,
    removeColorFromPalette: removeColorFromPalette,
    getCustomPalettes: getCustomPalettes,
    toggleSwitch: toggleSwitch,
    numberInput: numberInput,
    buildStylePanel: buildStylePanel,
    collapsibleGroup: collapsibleGroup,
    buildParagraphOptions: buildParagraphOptions,
    parseColor: parseColor,
    parseBorder: parseBorder,
    parseBoxShadow: parseBoxShadow,
    hexToRgba: hexToRgba,
    FONT_LIST: FONT_LIST
  };

  // Load custom palettes from localStorage on init
  loadCustomPalettes();

  console.log('[TellStory] designer-style-editor.js loaded');
})();
