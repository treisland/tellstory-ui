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
      var transConfig = {
        type: typeSelect ? typeSelect.value : 'none',
        durationMs: durSlider ? parseInt(durSlider.value, 10) : 500,
        easing: easingSelect ? easingSelect.value : 'ease'
      };

      // Save to the specific scene
      var scene = window.designerData.getScene(knotName);
      if (scene) {
        scene.transition = transConfig;
        window.designerData.setScene(knotName, scene);
      }

      // Also set as default transition for all scenes
      var sf = window.designerData.getSceneFile();
      sf.defaultTransition = transConfig;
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

    // Animate the container itself — two phases: out then in
    var halfDur = Math.round(duration / 2);
    var originalTransition = container.style.transition || '';
    var originalTransform = container.style.transform || '';
    var originalOpacity = container.style.opacity || '';
    var originalFilter = container.style.filter || '';

    container.style.transition = 'opacity ' + halfDur + 'ms ' + easing +
      ', transform ' + halfDur + 'ms ' + easing +
      ', filter ' + halfDur + 'ms ' + easing;

    // Phase 1: scene animates OUT
    requestAnimationFrame(function () {
      if (type === 'fade' || type === 'fade-black') {
        container.style.opacity = '0';
      } else if (type === 'slide-left') {
        container.style.transform = 'translateX(-100%)';
        container.style.opacity = '0';
      } else if (type === 'slide-right') {
        container.style.transform = 'translateX(100%)';
        container.style.opacity = '0';
      } else if (type === 'slide-up') {
        container.style.transform = 'translateY(-100%)';
        container.style.opacity = '0';
      } else if (type === 'slide-down') {
        container.style.transform = 'translateY(100%)';
        container.style.opacity = '0';
      } else if (type === 'zoom-in') {
        container.style.transform = 'scale(1.5)';
        container.style.opacity = '0';
      } else if (type === 'zoom-out') {
        container.style.transform = 'scale(0.5)';
        container.style.opacity = '0';
      } else if (type === 'wipe-left') {
        container.style.transform = 'translateX(-100%)';
      } else if (type === 'dissolve') {
        container.style.filter = 'blur(8px)';
        container.style.opacity = '0';
      }

      // Phase 2: scene animates back IN
      setTimeout(function () {
        // Reset transform to entrance position for slides
        if (type === 'slide-left') container.style.transform = 'translateX(100%)';
        else if (type === 'slide-right') container.style.transform = 'translateX(-100%)';
        else if (type === 'slide-up') container.style.transform = 'translateY(100%)';
        else if (type === 'slide-down') container.style.transform = 'translateY(-100%)';
        else if (type === 'zoom-in') container.style.transform = 'scale(0.5)';
        else if (type === 'zoom-out') container.style.transform = 'scale(1.5)';

        // Brief pause then animate in
        requestAnimationFrame(function () {
          container.style.opacity = '1';
          container.style.transform = '';
          container.style.filter = '';

          setTimeout(function () {
            container.style.transition = originalTransition;
            container.style.transform = originalTransform;
            container.style.opacity = originalOpacity;
            container.style.filter = originalFilter;
            if (onComplete) onComplete();
          }, halfDur + 50);
        });
      }, halfDur);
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
