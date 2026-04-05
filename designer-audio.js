/* ============================================================
   TellStory Designer — Sound Design
   BGM and SFX management, audio layers, cross-scene continuity.
   Exposes: window.designerAudio
   ============================================================ */
(function () {
  'use strict';

  var _bgmElement = null;  // Persistent <audio> for background music
  var _currentBgmAsset = null;

  // ── Initialize BGM Element ─────────────────────────────────

  function initBgm() {
    if (_bgmElement) return _bgmElement;
    _bgmElement = document.createElement('audio');
    _bgmElement.id = 'ds-bgm-player';
    _bgmElement.style.display = 'none';
    document.body.appendChild(_bgmElement);
    return _bgmElement;
  }

  // ── Render Audio Panel ─────────────────────────────────────

  function renderPanel(container, knotName) {
    if (!container || !knotName) return;

    var scene = window.designerData && window.designerData.getScene(knotName);
    var audio = (scene && scene.audio) || { bgm: null, sfx: [] };
    var bgm = audio.bgm || {};

    var html = '<div class="ds-audio-panel">';
    html += '<div class="ds-prop-group"><div class="ds-prop-group-title">Background Music</div>';

    // BGM asset picker
    html += '<div class="ds-prop-row"><label class="ds-style-label">Track</label>';
    html += '<div class="ds-audio-track">';
    if (bgm.assetRef) {
      var asset = window.designerData && window.designerData.getAsset(bgm.assetRef.replace('#asset:', ''));
      html += '<span class="ds-audio-track-name">' + TSCore.escapeHtml((asset && asset.name) || bgm.assetRef) + '</span>';
      html += '<button class="ds-action-remove" id="ds-bgm-remove" title="Remove">&times;</button>';
    } else {
      html += '<button class="ds-asset-import-btn" id="ds-bgm-pick">Choose Audio</button>';
    }
    html += '</div></div>';

    // Volume
    html += '<div class="ds-prop-row"><label class="ds-style-label">Volume</label>';
    html += '<div class="ds-range-control">';
    html += '<input type="range" class="ds-range-input" id="ds-bgm-volume" min="0" max="100" step="5" value="' + ((bgm.volume !== undefined ? bgm.volume : 80)) + '">';
    html += '<span class="ds-opacity-label" id="ds-bgm-volume-label">' + ((bgm.volume !== undefined ? bgm.volume : 80)) + '%</span>';
    html += '</div></div>';

    // Loop
    html += '<div class="ds-prop-row"><label class="ds-style-label">Loop</label>';
    html += '<label class="ds-toggle"><input type="checkbox" id="ds-bgm-loop"' + (bgm.loop !== false ? ' checked' : '') + '><span class="ds-toggle-slider"></span></label></div>';

    // Fade
    html += '<div class="ds-prop-row"><label class="ds-style-label">Fade In</label>';
    html += '<input type="number" class="ds-number-input" id="ds-bgm-fade-in" value="' + (bgm.fadeInMs || 0) + '" min="0" step="100"><span class="ds-range-unit">ms</span></div>';
    html += '<div class="ds-prop-row"><label class="ds-style-label">Fade Out</label>';
    html += '<input type="number" class="ds-number-input" id="ds-bgm-fade-out" value="' + (bgm.fadeOutMs || 0) + '" min="0" step="100"><span class="ds-range-unit">ms</span></div>';

    // Preview
    html += '<div class="ds-prop-row">';
    html += '<button class="ds-asset-import-btn" id="ds-bgm-preview-btn">&#9654; Preview</button>';
    html += '<button class="ds-asset-import-btn" id="ds-bgm-stop-btn">&#9632; Stop</button>';
    html += '</div>';

    html += '</div>';

    // Sound Effects
    html += '<div class="ds-prop-group"><div class="ds-prop-group-title">Sound Effects';
    html += '<button class="ds-add-step-btn" id="ds-sfx-add">+ SFX</button></div>';

    var sfxList = audio.sfx || [];
    if (sfxList.length === 0) {
      html += '<div class="ds-bg-layer-empty">No sound effects. Add SFX triggers in the Director.</div>';
    } else {
      sfxList.forEach(function (sfx, idx) {
        var sfxAsset = sfx.assetRef ? window.designerData.getAsset(sfx.assetRef.replace('#asset:', '')) : null;
        html += '<div class="ds-sfx-item" data-sfx-idx="' + idx + '">';
        html += '<span class="ds-sfx-name">' + TSCore.escapeHtml((sfxAsset && sfxAsset.name) || 'SFX ' + (idx + 1)) + '</span>';
        html += '<span class="ds-sfx-trigger">' + TSCore.escapeHtml(sfx.trigger || 'manual') + '</span>';
        html += '<button class="ds-action-remove ds-sfx-remove" data-sfx-idx="' + idx + '">&times;</button>';
        html += '</div>';
      });
    }

    html += '</div></div>';

    container.innerHTML = html;
    bindAudioEvents(container, knotName);
  }

  function bindAudioEvents(container, knotName) {
    // Pick BGM
    var pickBtn = container.querySelector('#ds-bgm-pick');
    if (pickBtn) {
      pickBtn.addEventListener('click', function () {
        window.designerAssets.openFilePicker('audio/*', function (err, results) {
          if (results && results.length > 0) {
            saveBgm(knotName, { assetRef: '#asset:' + results[0].id });
            renderPanel(container, knotName);
          }
        });
      });
    }

    // Remove BGM
    var removeBtn = container.querySelector('#ds-bgm-remove');
    if (removeBtn) {
      removeBtn.addEventListener('click', function () {
        saveBgm(knotName, { assetRef: null });
        renderPanel(container, knotName);
      });
    }

    // Volume
    var volSlider = container.querySelector('#ds-bgm-volume');
    var volLabel = container.querySelector('#ds-bgm-volume-label');
    if (volSlider) {
      volSlider.addEventListener('input', function () {
        if (volLabel) volLabel.textContent = this.value + '%';
        saveBgm(knotName, { volume: parseInt(this.value, 10) });
      });
    }

    // Loop
    var loopCheck = container.querySelector('#ds-bgm-loop');
    if (loopCheck) {
      loopCheck.addEventListener('change', function () {
        saveBgm(knotName, { loop: this.checked });
      });
    }

    // Fade
    var fadeIn = container.querySelector('#ds-bgm-fade-in');
    var fadeOut = container.querySelector('#ds-bgm-fade-out');
    if (fadeIn) fadeIn.addEventListener('change', function () { saveBgm(knotName, { fadeInMs: parseInt(this.value, 10) || 0 }); });
    if (fadeOut) fadeOut.addEventListener('change', function () { saveBgm(knotName, { fadeOutMs: parseInt(this.value, 10) || 0 }); });

    // Preview / Stop
    var previewBtn = container.querySelector('#ds-bgm-preview-btn');
    var stopBtn = container.querySelector('#ds-bgm-stop-btn');
    if (previewBtn) {
      previewBtn.addEventListener('click', function () {
        previewBgm(knotName);
      });
    }
    if (stopBtn) {
      stopBtn.addEventListener('click', function () {
        stopBgm();
      });
    }

    // Add SFX
    var addSfxBtn = container.querySelector('#ds-sfx-add');
    if (addSfxBtn) {
      addSfxBtn.addEventListener('click', function () {
        window.designerAssets.openFilePicker('audio/*', function (err, results) {
          if (results && results.length > 0) {
            addSfx(knotName, { assetRef: '#asset:' + results[0].id, trigger: 'manual' });
            renderPanel(container, knotName);
          }
        });
      });
    }

    // Remove SFX
    var sfxRemoveBtns = container.querySelectorAll('.ds-sfx-remove');
    for (var i = 0; i < sfxRemoveBtns.length; i++) {
      sfxRemoveBtns[i].addEventListener('click', function () {
        removeSfx(knotName, parseInt(this.dataset.sfxIdx, 10));
        renderPanel(container, knotName);
      });
    }
  }

  // ── Data Operations ────────────────────────────────────────

  function saveBgm(knotName, changes) {
    var scene = window.designerData.getScene(knotName);
    if (!scene) return;
    if (!scene.audio) scene.audio = { bgm: {}, sfx: [] };
    if (!scene.audio.bgm) scene.audio.bgm = {};
    Object.keys(changes).forEach(function (k) { scene.audio.bgm[k] = changes[k]; });
    window.designerData.setScene(knotName, scene);
  }

  function addSfx(knotName, sfx) {
    var scene = window.designerData.getScene(knotName);
    if (!scene) return;
    if (!scene.audio) scene.audio = { bgm: {}, sfx: [] };
    if (!scene.audio.sfx) scene.audio.sfx = [];
    scene.audio.sfx.push(sfx);
    window.designerData.setScene(knotName, scene);
  }

  function removeSfx(knotName, idx) {
    var scene = window.designerData.getScene(knotName);
    if (!scene || !scene.audio || !scene.audio.sfx) return;
    scene.audio.sfx.splice(idx, 1);
    window.designerData.setScene(knotName, scene);
  }

  // ── Playback ───────────────────────────────────────────────

  function previewBgm(knotName) {
    var scene = window.designerData && window.designerData.getScene(knotName);
    var bgm = (scene && scene.audio && scene.audio.bgm) || {};
    if (!bgm.assetRef) return;

    var src = resolveAssetSrc(bgm.assetRef);
    if (!src) return;

    var el = initBgm();
    el.src = src;
    el.loop = bgm.loop !== false;
    el.volume = (bgm.volume !== undefined ? bgm.volume : 80) / 100;

    if (bgm.fadeInMs && bgm.fadeInMs > 0) {
      el.volume = 0;
      el.play();
      fadeVolume(el, 0, (bgm.volume || 80) / 100, bgm.fadeInMs);
    } else {
      el.play();
    }
    _currentBgmAsset = bgm.assetRef;
  }

  function stopBgm(fadeOutMs) {
    if (!_bgmElement) return;
    if (fadeOutMs && fadeOutMs > 0) {
      fadeVolume(_bgmElement, _bgmElement.volume, 0, fadeOutMs, function () {
        _bgmElement.pause();
        _bgmElement.currentTime = 0;
      });
    } else {
      _bgmElement.pause();
      _bgmElement.currentTime = 0;
    }
    _currentBgmAsset = null;
  }

  function playBgmForScene(knotName) {
    var scene = window.designerData && window.designerData.getScene(knotName);
    var bgm = (scene && scene.audio && scene.audio.bgm) || {};

    if (!bgm.assetRef) {
      // No BGM for this scene — optionally fade out current
      if (_currentBgmAsset) stopBgm(500);
      return;
    }

    // Same track — keep playing
    if (_currentBgmAsset === bgm.assetRef) {
      // Just update volume if needed
      if (_bgmElement) {
        _bgmElement.volume = (bgm.volume !== undefined ? bgm.volume : 80) / 100;
      }
      return;
    }

    // Different track — crossfade
    if (_currentBgmAsset) {
      stopBgm(bgm.fadeInMs || 300);
    }

    setTimeout(function () {
      previewBgm(knotName);
    }, _currentBgmAsset ? 100 : 0);
  }

  function playSfx(assetRef, volume) {
    var src = resolveAssetSrc(assetRef);
    if (!src) return;
    var sfxEl = document.createElement('audio');
    sfxEl.src = src;
    sfxEl.volume = (volume !== undefined ? volume : 100) / 100;
    sfxEl.play();
    sfxEl.addEventListener('ended', function () { sfxEl.remove(); });
  }

  // ── Fade Helper ────────────────────────────────────────────

  function fadeVolume(audioEl, from, to, durationMs, callback) {
    var steps = 20;
    var stepMs = durationMs / steps;
    var delta = (to - from) / steps;
    var current = from;
    var step = 0;

    var interval = setInterval(function () {
      step++;
      current += delta;
      audioEl.volume = Math.max(0, Math.min(1, current));
      if (step >= steps) {
        clearInterval(interval);
        audioEl.volume = Math.max(0, Math.min(1, to));
        if (callback) callback();
      }
    }, stepMs);
  }

  function resolveAssetSrc(ref) {
    if (window.designerAssets && window.designerAssets.resolveAssetSrc) {
      return window.designerAssets.resolveAssetSrc(ref);
    }
    return ref || '';
  }

  // ── Public API ─────────────────────────────────────────────

  window.designerAudio = {
    renderPanel: renderPanel,
    previewBgm: previewBgm,
    stopBgm: stopBgm,
    playBgmForScene: playBgmForScene,
    playSfx: playSfx,
    initBgm: initBgm
  };

  console.log('[TellStory] designer-audio.js loaded');
})();
