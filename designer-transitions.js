/* ============================================================
   TellStory Designer — Scene Transitions
   Transition effects between knots during playback.
   Exposes: window.designerTransitions
   ============================================================ */
(function () {
  'use strict';

  var TRANSITIONS = [
    { id: 'none', label: 'None (instant cut)', duration: 0 },
    { id: 'fade', label: 'Fade', duration: 500 },
    { id: 'fade-black', label: 'Fade through Black', duration: 800 },
    { id: 'slide-left', label: 'Slide Left', duration: 400 },
    { id: 'slide-right', label: 'Slide Right', duration: 400 },
    { id: 'slide-up', label: 'Slide Up', duration: 400 },
    { id: 'slide-down', label: 'Slide Down', duration: 400 },
    { id: 'zoom-in', label: 'Zoom In', duration: 500 },
    { id: 'zoom-out', label: 'Zoom Out', duration: 500 },
    { id: 'wipe-left', label: 'Wipe Left', duration: 500 },
    { id: 'dissolve', label: 'Dissolve', duration: 600 }
  ];

  var EASINGS = ['ease', 'ease-in', 'ease-out', 'ease-in-out', 'linear'];

  // ── Render Transition Picker ───────────────────────────────

  function renderPicker(container, knotName) {
    if (!container || !knotName) return;

    var scene = window.designerData && window.designerData.getScene(knotName);
    var transition = (scene && scene.transition) || { type: 'none', durationMs: 500, easing: 'ease' };

    var html = '<div class="ds-prop-group"><div class="ds-prop-group-title">Scene Transition</div>';

    // Type
    html += '<div class="ds-prop-row"><label class="ds-style-label">Type</label>';
    html += '<select class="ds-font-select" id="ds-trans-type">';
    TRANSITIONS.forEach(function (t) {
      html += '<option value="' + t.id + '"' + (transition.type === t.id ? ' selected' : '') + '>' + t.label + '</option>';
    });
    html += '</select></div>';

    // Duration
    html += '<div class="ds-prop-row"><label class="ds-style-label">Duration</label>';
    html += '<div class="ds-range-control">';
    html += '<input type="range" class="ds-range-input" id="ds-trans-duration" min="100" max="2000" step="50" value="' + (transition.durationMs || 500) + '">';
    html += '<input type="number" class="ds-range-number" id="ds-trans-duration-num" min="100" max="2000" step="50" value="' + (transition.durationMs || 500) + '">';
    html += '<span class="ds-range-unit">ms</span>';
    html += '</div></div>';

    // Easing
    html += '<div class="ds-prop-row"><label class="ds-style-label">Easing</label>';
    html += '<select class="ds-font-select" id="ds-trans-easing">';
    EASINGS.forEach(function (e) {
      html += '<option value="' + e + '"' + (transition.easing === e ? ' selected' : '') + '>' + e + '</option>';
    });
    html += '</select></div>';

    // Preview
    html += '<div class="ds-trans-preview">';
    html += '<button class="ds-asset-import-btn" id="ds-trans-preview-btn">Preview Transition</button>';
    html += '</div>';

    html += '</div>';
    container.innerHTML = html;
    bindPickerEvents(container, knotName);
  }

  function bindPickerEvents(container, knotName) {
    var typeSelect = container.querySelector('#ds-trans-type');
    var durSlider = container.querySelector('#ds-trans-duration');
    var durNum = container.querySelector('#ds-trans-duration-num');
    var easingSelect = container.querySelector('#ds-trans-easing');
    var previewBtn = container.querySelector('#ds-trans-preview-btn');

    function save() {
      var scene = window.designerData.getScene(knotName);
      if (!scene) return;
      scene.transition = {
        type: typeSelect ? typeSelect.value : 'none',
        durationMs: durSlider ? parseInt(durSlider.value, 10) : 500,
        easing: easingSelect ? easingSelect.value : 'ease'
      };
      window.designerData.setScene(knotName, scene);
    }

    if (typeSelect) typeSelect.addEventListener('change', save);
    if (easingSelect) easingSelect.addEventListener('change', save);
    if (durSlider) {
      durSlider.addEventListener('input', function () {
        if (durNum) durNum.value = this.value;
        save();
      });
    }
    if (durNum) {
      durNum.addEventListener('change', function () {
        if (durSlider) durSlider.value = this.value;
        save();
      });
    }

    if (previewBtn) {
      previewBtn.addEventListener('click', function () {
        previewTransition(knotName);
      });
    }
  }

  // ── Execute Transition ─────────────────────────────────────

  function executeTransition(container, transitionConfig, onComplete) {
    if (!transitionConfig || transitionConfig.type === 'none') {
      if (onComplete) onComplete();
      return;
    }

    var type = transitionConfig.type;
    var duration = transitionConfig.durationMs || 500;
    var easing = transitionConfig.easing || 'ease';

    // Create overlay for transition — all transitions use a solid black overlay
    var overlay = document.createElement('div');
    overlay.className = 'ds-transition-overlay';
    overlay.style.backgroundColor = '#000';

    container.style.position = 'relative';
    container.appendChild(overlay);

    // Phase 1: overlay fades IN (covers scene)
    var halfDur = Math.round(duration / 2);
    overlay.style.opacity = '0';
    overlay.style.transition = 'opacity ' + halfDur + 'ms ' + easing;

    // Add transform for slide/zoom types
    if (type.indexOf('slide') === 0 || type.indexOf('zoom') === 0 || type === 'wipe-left') {
      overlay.style.transition = 'opacity ' + halfDur + 'ms ' + easing + ', transform ' + halfDur + 'ms ' + easing;
    }

    // Slide types start from a direction
    if (type === 'slide-left') overlay.style.transform = 'translateX(100%)';
    else if (type === 'slide-right') overlay.style.transform = 'translateX(-100%)';
    else if (type === 'slide-up') overlay.style.transform = 'translateY(100%)';
    else if (type === 'slide-down') overlay.style.transform = 'translateY(-100%)';
    else if (type === 'zoom-in') { overlay.style.transform = 'scale(0.3)'; overlay.style.borderRadius = '50%'; }
    else if (type === 'zoom-out') overlay.style.transform = 'scale(2)';
    else if (type === 'wipe-left') { overlay.style.transform = 'translateX(-100%)'; overlay.style.transition = 'transform ' + duration + 'ms ' + easing; overlay.style.opacity = '1'; }

    // Trigger fade in after a frame
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        overlay.style.opacity = '1';
        if (type === 'slide-left' || type === 'slide-right' || type === 'slide-up' || type === 'slide-down') {
          overlay.style.transform = 'translate(0)';
        } else if (type === 'zoom-in') {
          overlay.style.transform = 'scale(1)';
          overlay.style.borderRadius = '0';
        } else if (type === 'zoom-out') {
          overlay.style.transform = 'scale(1)';
        } else if (type === 'wipe-left') {
          overlay.style.transform = 'translateX(0)';
        } else if (type === 'dissolve') {
          overlay.style.opacity = '0.8';
          overlay.style.backdropFilter = 'blur(8px)';
          overlay.style.webkitBackdropFilter = 'blur(8px)';
        }

        // Phase 2: overlay fades OUT (reveals new scene)
        setTimeout(function () {
          overlay.style.transition = 'opacity ' + halfDur + 'ms ' + easing;
          overlay.style.opacity = '0';

          setTimeout(function () {
            if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
            if (onComplete) onComplete();
          }, halfDur);
        }, halfDur);
      });
    });
  }

  // ── Preview ────────────────────────────────────────────────

  function previewTransition(knotName) {
    var scene = window.designerData && window.designerData.getScene(knotName);
    var config = (scene && scene.transition) || { type: 'fade', durationMs: 500, easing: 'ease' };

    var canvas = document.getElementById('designer-canvas');
    if (!canvas) return;

    var sceneEl = canvas.classList.contains('ds-scene-container') ? canvas : canvas.querySelector('.ds-scene-container');
    if (!sceneEl) return;

    executeTransition(sceneEl, config, function () {
      // Transition complete — scene is visible again
    });
  }

  // ── Get Transition for Knot ────────────────────────────────

  function getTransition(knotName) {
    var scene = window.designerData && window.designerData.getScene(knotName);
    return (scene && scene.transition) || null;
  }

  // ── Public API ─────────────────────────────────────────────

  window.designerTransitions = {
    renderPicker: renderPicker,
    executeTransition: executeTransition,
    getTransition: getTransition,
    previewTransition: previewTransition,
    TRANSITIONS: TRANSITIONS,
    EASINGS: EASINGS
  };

  console.log('[TellStory] designer-transitions.js loaded');
})();
