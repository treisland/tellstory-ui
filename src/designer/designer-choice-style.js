/* ============================================================
   TellStory Designer — Choice & Button Styling
   Specialized editor for choices widget: button states,
   animations, layout options.
   Exposes: window.designerChoiceStyle
   ============================================================ */
(function () {
  'use strict';

  var LAYOUTS = ['vertical', 'horizontal', 'grid', 'radial'];
  var ANIMATIONS = [
    { id: 'none', label: 'None' },
    { id: 'fade', label: 'Fade In' },
    { id: 'slide-up', label: 'Slide Up' },
    { id: 'slide-left', label: 'Slide Left' },
    { id: 'stagger', label: 'Stagger (sequential)' },
    { id: 'scale', label: 'Scale In' }
  ];

  // ── Render Choice Style Panel ──────────────────────────────

  function renderPanel(container, widget, knotName, onPropertyChange) {
    var props = widget.props || {};
    var btnStyle = props.buttonStyle || {};
    var hoverStyle = props.hoverStyle || {};
    var activeStyle = props.activeStyle || {};
    var animation = props.animation || { type: 'none', durationMs: 300, delayMs: 0, stagger: 100 };

    var html = '';

    // Layout
    html += '<div class="ds-prop-group"><div class="ds-prop-group-title">Layout</div>';
    html += '<div class="ds-prop-row"><label class="ds-style-label">Direction</label>';
    html += '<select class="ds-font-select" id="ds-choice-layout">';
    LAYOUTS.forEach(function (l) {
      html += '<option value="' + l + '"' + ((props.layout || 'vertical') === l ? ' selected' : '') + '>' + l + '</option>';
    });
    html += '</select></div>';
    html += '<div class="ds-prop-row"><label class="ds-style-label">Gap</label>';
    html += '<input type="number" class="ds-number-input" id="ds-choice-gap" value="' + (props.gap || 8) + '" min="0" max="50" step="1"><span class="ds-range-unit">px</span></div>';
    html += '</div>';

    // Button Normal State
    html += '<div class="ds-prop-group"><div class="ds-prop-group-title">Button Style</div>';
    html += buildStyleFields('btn', btnStyle);
    html += '</div>';

    // Hover State
    html += '<div class="ds-prop-group"><div class="ds-prop-group-title">Hover State</div>';
    html += buildStyleFields('hover', hoverStyle);
    html += '</div>';

    // Active State
    html += '<div class="ds-prop-group"><div class="ds-prop-group-title">Active / Pressed</div>';
    html += buildStyleFields('active', activeStyle);
    html += '</div>';

    // Animation
    html += '<div class="ds-prop-group"><div class="ds-prop-group-title">Entrance Animation</div>';
    html += '<div class="ds-prop-row"><label class="ds-style-label">Type</label>';
    html += '<select class="ds-font-select" id="ds-choice-anim-type">';
    ANIMATIONS.forEach(function (a) {
      html += '<option value="' + a.id + '"' + (animation.type === a.id ? ' selected' : '') + '>' + a.label + '</option>';
    });
    html += '</select></div>';
    html += '<div class="ds-prop-row"><label class="ds-style-label">Duration</label>';
    html += '<input type="number" class="ds-number-input" id="ds-choice-anim-duration" value="' + (animation.durationMs || 300) + '" min="0" step="50"><span class="ds-range-unit">ms</span></div>';
    html += '<div class="ds-prop-row"><label class="ds-style-label">Stagger</label>';
    html += '<input type="number" class="ds-number-input" id="ds-choice-anim-stagger" value="' + (animation.stagger || 100) + '" min="0" step="25"><span class="ds-range-unit">ms</span></div>';
    html += '</div>';

    // Live Preview
    html += '<div class="ds-prop-group"><div class="ds-prop-group-title">Preview</div>';
    html += '<div class="ds-choice-preview" id="ds-choice-preview">';
    html += renderPreviewButtons(btnStyle, props.layout || 'vertical');
    html += '</div></div>';

    container.innerHTML = html;
    bindEvents(container, widget, knotName, onPropertyChange);
  }

  function buildStyleFields(prefix, style) {
    var html = '';
    html += '<div class="ds-prop-row"><label class="ds-style-label">Background</label>';
    html += '<span class="ds-choice-color-slot" data-prefix="' + prefix + '" data-field="backgroundColor" data-value="' + colorToHex(style.backgroundColor || '#16213e') + '"></span></div>';
    html += '<div class="ds-prop-row"><label class="ds-style-label">Text Color</label>';
    html += '<span class="ds-choice-color-slot" data-prefix="' + prefix + '" data-field="color" data-value="' + colorToHex(style.color || '#e0e0e0') + '"></span></div>';
    html += '<div class="ds-prop-row"><label class="ds-style-label">Border</label>';
    html += '<input type="text" class="ds-prop-input ds-choice-field" data-prefix="' + prefix + '" data-field="border" value="' + TSCore.escapeHtml(style.border || '1px solid #2a2a4a') + '"></div>';
    html += '<div class="ds-prop-row"><label class="ds-style-label">Radius</label>';
    html += '<input type="number" class="ds-number-input ds-choice-field" data-prefix="' + prefix + '" data-field="borderRadius" value="' + (style.borderRadius || 6) + '" min="0" max="50"></div>';
    html += '<div class="ds-prop-row"><label class="ds-style-label">Padding</label>';
    html += '<input type="number" class="ds-number-input ds-choice-field" data-prefix="' + prefix + '" data-field="padding" value="' + (style.padding || 12) + '" min="0" max="50"></div>';
    if (prefix === 'hover' || prefix === 'active') {
      html += '<div class="ds-prop-row"><label class="ds-style-label">Scale</label>';
      html += '<input type="number" class="ds-number-input ds-choice-field" data-prefix="' + prefix + '" data-field="scale" value="' + (style.scale || 100) + '" min="50" max="150" step="1"><span class="ds-range-unit">%</span></div>';
    }
    return html;
  }

  function renderPreviewButtons(btnStyle, layout) {
    var s = 'background:' + (btnStyle.backgroundColor || '#16213e') + ';' +
      'color:' + (btnStyle.color || '#e0e0e0') + ';' +
      'border:' + (btnStyle.border || '1px solid #2a2a4a') + ';' +
      'border-radius:' + (btnStyle.borderRadius || 6) + 'px;' +
      'padding:' + (btnStyle.padding || 12) + 'px;' +
      'font-size:13px;font-family:var(--font-sans);cursor:pointer;width:100%;text-align:left;';
    var dir = layout === 'horizontal' ? 'row' : 'column';
    return '<div style="display:flex;flex-direction:' + dir + ';gap:6px">' +
      '<button style="' + s + '">Choice A</button>' +
      '<button style="' + s + '">Choice B</button>' +
      '<button style="' + s + '">Choice C</button>' +
      '</div>';
  }

  // ── Events ─────────────────────────────────────────────────

  function bindEvents(container, widget, knotName, onPropertyChange) {
    // Layout
    var layoutSelect = container.querySelector('#ds-choice-layout');
    if (layoutSelect) {
      layoutSelect.addEventListener('change', function () {
        onPropertyChange(widget.id, 'props.layout', this.value);
        updatePreview(container, widget);
      });
    }

    // Gap
    var gapInput = container.querySelector('#ds-choice-gap');
    if (gapInput) {
      gapInput.addEventListener('change', function () {
        onPropertyChange(widget.id, 'props.gap', parseInt(this.value, 10) || 8);
      });
    }

    // Populate color swatch slots with palette-enabled swatches
    var colorSlots = container.querySelectorAll('.ds-choice-color-slot');
    for (var cs = 0; cs < colorSlots.length; cs++) {
      (function (slot) {
        var prefix = slot.dataset.prefix;
        var field = slot.dataset.field;
        var initialColor = slot.dataset.value || '#000000';

        if (window.designerStyleEditor && window.designerStyleEditor.colorSwatch) {
          slot.appendChild(window.designerStyleEditor.colorSwatch(initialColor, function (hex) {
            var propKey = prefix === 'btn' ? 'props.buttonStyle' : (prefix === 'hover' ? 'props.hoverStyle' : 'props.activeStyle');
            var currentWidget = window.designerData.getWidget(knotName, widget.id);
            if (!currentWidget) return;
            var styleObj = prefix === 'btn' ? (currentWidget.props.buttonStyle || {}) :
                           prefix === 'hover' ? (currentWidget.props.hoverStyle || {}) :
                           (currentWidget.props.activeStyle || {});
            styleObj[field] = hex;
            if (onPropertyChange) {
              onPropertyChange(widget.id, propKey, styleObj);
            }
            var refreshedWidget = window.designerData.getWidget(knotName, widget.id);
            if (refreshedWidget) updatePreview(container, refreshedWidget);
          }));
        }
      })(colorSlots[cs]);
    }

    // Style fields
    var fields = container.querySelectorAll('.ds-choice-field');
    for (var i = 0; i < fields.length; i++) {
      fields[i].addEventListener('input', function () {
        var prefix = this.dataset.prefix;
        var field = this.dataset.field;
        var value = this.type === 'number' ? (parseFloat(this.value) || 0) : this.value;

        var propKey = prefix === 'btn' ? 'props.buttonStyle' : (prefix === 'hover' ? 'props.hoverStyle' : 'props.activeStyle');

        // Read current style object, update field, write back
        var currentWidget = window.designerData.getWidget(knotName, widget.id);
        if (!currentWidget) return;
        var styleObj = prefix === 'btn' ? (currentWidget.props.buttonStyle || {}) :
                       prefix === 'hover' ? (currentWidget.props.hoverStyle || {}) :
                       (currentWidget.props.activeStyle || {});
        styleObj[field] = value;

        // Build the update
        var update = {};
        if (prefix === 'btn') update = { props: { buttonStyle: styleObj } };
        else if (prefix === 'hover') update = { props: { hoverStyle: styleObj } };
        else update = { props: { activeStyle: styleObj } };

        if (onPropertyChange) {
          onPropertyChange(widget.id, prefix === 'btn' ? 'props.buttonStyle' : prefix === 'hover' ? 'props.hoverStyle' : 'props.activeStyle', styleObj);
        } else {
          window.designerData.updateWidget(knotName, widget.id, update);
        }
        var refreshedWidget = window.designerData.getWidget(knotName, widget.id);
        if (refreshedWidget) updatePreview(container, refreshedWidget);
      });
    }

    // Animation
    var animType = container.querySelector('#ds-choice-anim-type');
    var animDuration = container.querySelector('#ds-choice-anim-duration');
    var animStagger = container.querySelector('#ds-choice-anim-stagger');

    function saveAnimation() {
      var anim = {
        type: animType ? animType.value : 'none',
        durationMs: animDuration ? parseInt(animDuration.value, 10) || 300 : 300,
        stagger: animStagger ? parseInt(animStagger.value, 10) || 100 : 100
      };
      if (onPropertyChange) {
        onPropertyChange(widget.id, 'props.animation', anim);
      } else {
        window.designerData.updateWidget(knotName, widget.id, { props: { animation: anim } });
      }
    }

    if (animType) animType.addEventListener('change', saveAnimation);
    if (animDuration) animDuration.addEventListener('change', saveAnimation);
    if (animStagger) animStagger.addEventListener('change', saveAnimation);
  }

  function updatePreview(container, widget) {
    var preview = container.querySelector('#ds-choice-preview');
    if (preview) {
      var props = widget.props || {};
      preview.innerHTML = renderPreviewButtons(props.buttonStyle || {}, props.layout || 'vertical');
    }
  }

  // ── Apply Hover/Active Styles at Render Time ───────────────

  function applyInteractionStyles(buttonEl, hoverStyle, activeStyle) {
    if (hoverStyle) {
      buttonEl.addEventListener('mouseenter', function () {
        if (hoverStyle.backgroundColor) this.style.backgroundColor = hoverStyle.backgroundColor;
        if (hoverStyle.color) this.style.color = hoverStyle.color;
        if (hoverStyle.border) this.style.border = hoverStyle.border;
        if (hoverStyle.scale) this.style.transform = 'scale(' + (hoverStyle.scale / 100) + ')';
      });
      buttonEl.addEventListener('mouseleave', function () {
        this.style.backgroundColor = '';
        this.style.color = '';
        this.style.border = '';
        this.style.transform = '';
      });
    }

    if (activeStyle) {
      buttonEl.addEventListener('mousedown', function () {
        if (activeStyle.backgroundColor) this.style.backgroundColor = activeStyle.backgroundColor;
        if (activeStyle.scale) this.style.transform = 'scale(' + (activeStyle.scale / 100) + ')';
      });
      buttonEl.addEventListener('mouseup', function () {
        this.style.backgroundColor = '';
        this.style.transform = '';
      });
    }
  }

  // ── Apply Entrance Animation ───────────────────────────────

  function applyEntranceAnimation(choiceContainer, animation) {
    if (!animation || animation.type === 'none') return;
    var buttons = choiceContainer.querySelectorAll('.ds-choice-btn');
    for (var i = 0; i < buttons.length; i++) {
      var btn = buttons[i];
      var delay = animation.type === 'stagger' ? (i * (animation.stagger || 100)) : 0;
      var duration = animation.durationMs || 300;

      btn.style.opacity = '0';
      btn.style.transition = 'opacity ' + duration + 'ms ease, transform ' + duration + 'ms ease';

      if (animation.type === 'slide-up') btn.style.transform = 'translateY(20px)';
      else if (animation.type === 'slide-left') btn.style.transform = 'translateX(-20px)';
      else if (animation.type === 'scale') btn.style.transform = 'scale(0.8)';

      (function (b, d) {
        setTimeout(function () {
          b.style.opacity = '1';
          b.style.transform = '';
        }, d);
      })(btn, delay);
    }
  }

  // ── Helpers ────────────────────────────────────────────────

  function colorToHex(val) {
    if (!val) return '#000000';
    if (val.charAt(0) === '#') return val.substring(0, 7);
    var match = val.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
    if (match) {
      return '#' + ((1 << 24) + (parseInt(match[1], 10) << 16) + (parseInt(match[2], 10) << 8) + parseInt(match[3], 10)).toString(16).slice(1);
    }
    return '#000000';
  }

  // ── Public API ─────────────────────────────────────────────

  window.designerChoiceStyle = {
    renderPanel: renderPanel,
    applyInteractionStyles: applyInteractionStyles,
    applyEntranceAnimation: applyEntranceAnimation,
    LAYOUTS: LAYOUTS,
    ANIMATIONS: ANIMATIONS
  };

  console.log('[TellStory] designer-choice-style.js loaded');
})();
