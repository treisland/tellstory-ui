/* ============================================================
   TellStory Designer — Typography System
   Advanced text styling: weight, line-height, letter-spacing,
   text shadow, text outline, text transform.
   Exposes: window.designerTypography
   ============================================================ */
(function () {
  'use strict';

  var FONT_WEIGHTS = [
    { value: 100, label: 'Thin' },
    { value: 200, label: 'Extra Light' },
    { value: 300, label: 'Light' },
    { value: 400, label: 'Regular' },
    { value: 500, label: 'Medium' },
    { value: 600, label: 'Semi Bold' },
    { value: 700, label: 'Bold' },
    { value: 800, label: 'Extra Bold' },
    { value: 900, label: 'Black' }
  ];

  var TEXT_TRANSFORMS = [
    { value: 'none', label: 'None' },
    { value: 'uppercase', label: 'UPPERCASE' },
    { value: 'lowercase', label: 'lowercase' },
    { value: 'capitalize', label: 'Capitalize' }
  ];

  var TEXT_BEARING_TYPES = ['narration', 'choices', 'textbox', 'variable-display', 'speech-bubble'];

  // ── Render Typography Panel ────────────────────────────────

  function renderPanel(container, widget, knotName, onPropertyChange) {
    if (TEXT_BEARING_TYPES.indexOf(widget.type) === -1) return;

    var style = widget.style || {};
    var html = '<div class="ds-prop-group"><div class="ds-prop-group-title">Typography</div>';

    // Font Weight
    html += '<div class="ds-prop-row"><label class="ds-style-label">Weight</label>';
    html += '<select class="ds-font-select ds-typo-field" data-field="fontWeight">';
    html += '<option value=""' + (!style.fontWeight ? ' selected' : '') + '>— Default —</option>';
    FONT_WEIGHTS.forEach(function (fw) {
      html += '<option value="' + fw.value + '"' + (String(style.fontWeight) === String(fw.value) ? ' selected' : '') + '>' + fw.value + ' — ' + fw.label + '</option>';
    });
    html += '</select></div>';

    // Line Height
    html += '<div class="ds-prop-row"><label class="ds-style-label">Line Height</label>';
    html += '<div class="ds-range-control">';
    html += '<input type="range" class="ds-range-input ds-typo-field" data-field="lineHeight" min="1" max="3" step="0.1" value="' + (parseFloat(style.lineHeight) || 1.6) + '">';
    html += '<input type="number" class="ds-range-number" data-field="lineHeight" min="1" max="3" step="0.1" value="' + (parseFloat(style.lineHeight) || 1.6) + '">';
    html += '</div></div>';

    // Letter Spacing
    html += '<div class="ds-prop-row"><label class="ds-style-label">Spacing</label>';
    html += '<div class="ds-range-control">';
    html += '<input type="range" class="ds-range-input ds-typo-field" data-field="letterSpacing" min="-2" max="10" step="0.5" value="' + (parseFloat(style.letterSpacing) || 0) + '">';
    html += '<input type="number" class="ds-range-number" data-field="letterSpacing" min="-2" max="10" step="0.5" value="' + (parseFloat(style.letterSpacing) || 0) + '">';
    html += '<span class="ds-range-unit">px</span>';
    html += '</div></div>';

    // Text Transform
    html += '<div class="ds-prop-row"><label class="ds-style-label">Transform</label>';
    html += '<select class="ds-font-select ds-typo-field" data-field="textTransform">';
    TEXT_TRANSFORMS.forEach(function (tt) {
      html += '<option value="' + tt.value + '"' + (style.textTransform === tt.value ? ' selected' : '') + '>' + tt.label + '</option>';
    });
    html += '</select></div>';

    // Text Shadow
    html += '<div class="ds-prop-row ds-prop-row-wide"><label class="ds-style-label">Text Shadow</label>';
    html += '<div class="ds-shadow-control">';
    var shadow = parseShadow(style.textShadow);
    html += '<input type="number" class="ds-shadow-input ds-typo-shadow" data-part="x" value="' + shadow.x + '" placeholder="X">';
    html += '<input type="number" class="ds-shadow-input ds-typo-shadow" data-part="y" value="' + shadow.y + '" placeholder="Y">';
    html += '<input type="number" class="ds-shadow-input ds-typo-shadow" data-part="blur" value="' + shadow.blur + '" placeholder="Blur">';
    html += '<span class="ds-typo-shadow-color-slot"></span>';
    html += '</div></div>';

    // Text Outline (-webkit-text-stroke)
    html += '<div class="ds-prop-row"><label class="ds-style-label">Outline</label>';
    html += '<div class="ds-shadow-control">';
    var outline = parseOutline(style.webkitTextStroke);
    html += '<input type="number" class="ds-shadow-input ds-typo-outline" data-part="width" value="' + outline.width + '" min="0" max="5" step="0.5" placeholder="Width">';
    html += '<span class="ds-typo-outline-color-slot"></span>';
    html += '</div></div>';

    html += '</div>';

    container.innerHTML = html;
    bindEvents(container, widget, knotName, onPropertyChange);
  }

  function bindEvents(container, widget, knotName, onPropertyChange) {
    // Simple fields (selects and standalone inputs)
    var fields = container.querySelectorAll('.ds-typo-field');
    for (var i = 0; i < fields.length; i++) {
      (function (field) {
        var eventType = field.tagName === 'SELECT' ? 'change' : 'input';
        field.addEventListener(eventType, function () {
          var prop = 'style.' + this.dataset.field;
          var value = this.value;
          if (this.type === 'range' || this.type === 'number') {
            value = parseFloat(value);
            if (this.dataset.field === 'lineHeight') value = String(value);
            else if (this.dataset.field === 'letterSpacing') value = value + 'px';
            else if (this.dataset.field === 'fontWeight') value = String(value);
          }
          onPropertyChange(widget.id, prop, value);

          // Sync range/number pairs
          var sibling = container.querySelector('[data-field="' + this.dataset.field + '"]' +
            (this.type === 'range' ? '[type="number"]' : '[type="range"]'));
          if (sibling) sibling.value = this.value;
        });
      })(fields[i]);
    }

    // Text shadow — color swatch with palette
    var shadowColorSlot = container.querySelector('.ds-typo-shadow-color-slot');
    var shadowColor = parseShadow(widget.style.textShadow).color;
    if (shadowColorSlot && window.designerStyleEditor && window.designerStyleEditor.colorSwatch) {
      shadowColorSlot.appendChild(window.designerStyleEditor.colorSwatch(shadowColor, function (hex) {
        shadowColor = hex;
        emitShadow();
      }));
    }

    function emitShadow() {
      var x = container.querySelector('.ds-typo-shadow[data-part="x"]').value;
      var y = container.querySelector('.ds-typo-shadow[data-part="y"]').value;
      var blur = container.querySelector('.ds-typo-shadow[data-part="blur"]').value;
      onPropertyChange(widget.id, 'style.textShadow', x + 'px ' + y + 'px ' + blur + 'px ' + shadowColor);
    }

    var shadowInputs = container.querySelectorAll('.ds-typo-shadow');
    for (var j = 0; j < shadowInputs.length; j++) {
      shadowInputs[j].addEventListener('input', emitShadow);
    }

    // Text outline — color swatch with palette
    var outlineColorSlot = container.querySelector('.ds-typo-outline-color-slot');
    var outlineColor = parseOutline(widget.style.webkitTextStroke).color;
    if (outlineColorSlot && window.designerStyleEditor && window.designerStyleEditor.colorSwatch) {
      outlineColorSlot.appendChild(window.designerStyleEditor.colorSwatch(outlineColor, function (hex) {
        outlineColor = hex;
        emitOutline();
      }));
    }

    function emitOutline() {
      var width = container.querySelector('.ds-typo-outline[data-part="width"]').value;
      onPropertyChange(widget.id, 'style.webkitTextStroke', width + 'px ' + outlineColor);
    }

    var outlineInputs = container.querySelectorAll('.ds-typo-outline');
    for (var k = 0; k < outlineInputs.length; k++) {
      outlineInputs[k].addEventListener('input', emitOutline);
    }
  }

  // ── Helpers ────────────────────────────────────────────────

  function parseShadow(val) {
    if (!val) return { x: 0, y: 0, blur: 0, color: '#000000' };
    var m = String(val).match(/([-\d.]+)px\s+([-\d.]+)px\s+([-\d.]+)px\s+(#[0-9a-fA-F]+|rgba?\([^)]+\))/);
    if (m) return { x: parseFloat(m[1]), y: parseFloat(m[2]), blur: parseFloat(m[3]), color: m[4].substring(0, 7) };
    return { x: 0, y: 0, blur: 0, color: '#000000' };
  }

  function parseOutline(val) {
    if (!val) return { width: 0, color: '#000000' };
    var m = String(val).match(/([\d.]+)px\s+(#[0-9a-fA-F]+|rgba?\([^)]+\))/);
    if (m) return { width: parseFloat(m[1]), color: m[2].substring(0, 7) };
    return { width: 0, color: '#000000' };
  }

  function isTextWidget(type) {
    return TEXT_BEARING_TYPES.indexOf(type) !== -1;
  }

  // ── Public API ─────────────────────────────────────────────

  window.designerTypography = {
    renderPanel: renderPanel,
    isTextWidget: isTextWidget,
    FONT_WEIGHTS: FONT_WEIGHTS,
    TEXT_TRANSFORMS: TEXT_TRANSFORMS
  };

  console.log('[TellStory] designer-typography.js loaded');
})();
