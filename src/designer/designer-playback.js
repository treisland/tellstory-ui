/* ============================================================
   TellStory Designer — Playback Module
   Two play modes: Story (text iframe) and Game (designed scenes).
   Exposes: window.designerPlayback
   ============================================================ */
(function () {
  'use strict';

  var state = window.TSCore.state;

  var _mode = 'story';       // 'story' | 'game'
  var _playing = false;
  var _story = null;          // compiled inkjs Story (game mode)
  var _currentKnot = null;
  var _lastChapter = null;
  var _chapterTimer = null;

  // DOM refs
  var _canvas = null;
  var _playBtn = null;
  var _stopBtn = null;
  var _restartBtn = null;
  var _storyModeBtn = null;
  var _gameModeBtn = null;

  // ── Initialization ───────────────────────────────────────

  function init() {
    _canvas = document.getElementById('preview-canvas');
    _playBtn = document.getElementById('preview-play-btn');
    _stopBtn = document.getElementById('preview-stop-btn');
    _restartBtn = document.getElementById('preview-restart-btn');
    _storyModeBtn = document.getElementById('preview-mode-story');
    _gameModeBtn = document.getElementById('preview-mode-game');

    if (_storyModeBtn) {
      _storyModeBtn.addEventListener('click', function () { setMode('story'); });
    }
    if (_gameModeBtn) {
      _gameModeBtn.addEventListener('click', function () { setMode('game'); });
    }
    if (_playBtn) _playBtn.addEventListener('click', start);
    if (_stopBtn) _stopBtn.addEventListener('click', stop);
    if (_restartBtn) {
      _restartBtn.addEventListener('click', function () { stop(); start(); });
    }

    // Workspace hooks — keep preview hooks as fallback
    if (window.workspace) {
      window.workspace.onActivate('preview', function () {
        if (state.rawSource) start();
      });
      window.workspace.onDeactivate('preview', function () {
        if (_playing) stop();
      });
    }

    // Game Preview button in Designer toolbar
    var gamePreviewBtn = document.getElementById('designer-preview-game-btn');
    if (gamePreviewBtn) {
      gamePreviewBtn.addEventListener('click', function () {
        setMode('game');
        if (window.workspace) {
          window.workspace.switchTo('preview');
        }
      });
    }

    console.log('[TellStory] designer-playback.js initialized');
  }

  // ── Mode Toggle ──────────────────────────────────────────

  function setMode(mode) {
    _mode = mode;
    if (_storyModeBtn) _storyModeBtn.classList.toggle('active', mode === 'story');
    if (_gameModeBtn) _gameModeBtn.classList.toggle('active', mode === 'game');
    if (_playing) {
      stop();
      start();
    }
  }

  // ── Start / Stop / Restart ───────────────────────────────

  function start() {
    if (!state.rawSource) {
      if (_canvas) _canvas.innerHTML = '<div class="ds-playback-msg">No story loaded.</div>';
      return;
    }
    // Flush any pending property changes before playback
    if (window.designerPanel && window.designerPanel.flushPropertyChanges) {
      window.designerPanel.flushPropertyChanges();
    }
    _playing = true;
    if (_playBtn) _playBtn.style.display = 'none';
    if (_stopBtn) _stopBtn.style.display = '';
    if (_restartBtn) _restartBtn.style.display = '';

    if (_mode === 'story') {
      startStoryMode();
    } else {
      startGameMode();
    }
  }

  function stop() {
    // Plugin hooks: story end + cleanup
    if (window.designerPlugins) {
      if (_story) window.designerPlugins.fireHook('onStoryEnd', [_story]);
      window.designerPlugins.resetPlaybackState();
    }
    _playing = false;
    _story = null;
    _currentKnot = null;
    _lastChapter = null;
    if (_chapterTimer) { clearTimeout(_chapterTimer); _chapterTimer = null; }
    if (window.designerRenderer) window.designerRenderer.stopDirector();
    if (_canvas) { _canvas.innerHTML = ''; _canvas.style.cssText = ''; }
    if (_playBtn) _playBtn.style.display = '';
    if (_stopBtn) _stopBtn.style.display = 'none';
    if (_restartBtn) _restartBtn.style.display = 'none';
  }

  // ── Story Mode (iframe) ──────────────────────────────────

  function startStoryMode() {
    if (!_canvas || !window.storyPreview || !window.storyPreview.buildPreviewHtml) return;

    var source = getSource();
    var portraits = buildPortraitMap();

    var iframe = document.createElement('iframe');
    iframe.className = 'preview-frame-inline';
    iframe.sandbox = 'allow-scripts';
    iframe.srcdoc = window.storyPreview.buildPreviewHtml();

    _canvas.innerHTML = '';
    _canvas.appendChild(iframe);

    iframe.onload = function () {
      iframe.contentWindow.postMessage({
        type: 'ink-source',
        source: source,
        portraits: portraits
      }, '*');
    };
  }

  // ── Game Mode (designed scenes) ──────────────────────────

  function startGameMode() {
    if (!_canvas || !window.designerRenderer) return;

    var source = getSource();
    try {
      _story = window.designerRenderer.compileInk(source);
    } catch (e) {
      _canvas.innerHTML = '<div class="ds-playback-error"><strong>Compile Error</strong><pre>' +
        TSCore.escapeHtml(e.message) + '</pre></div>';
      return;
    }

    _lastChapter = null;

    // Plugin hooks: story start + variable snapshot + tick
    if (window.designerPlugins) {
      window.designerPlugins.snapshotVariables(_story);
      window.designerPlugins.fireHook('onStoryStart', [_story]);
      window.designerPlugins.startTick(_story);

      // Notify widget plugins that have onStoryInit
      var plugins = window.designerPlugins.getRegisteredWidgets();
      for (var pi = 0; pi < plugins.length; pi++) {
        if (typeof plugins[pi].onStoryInit === 'function') {
          plugins[pi].onStoryInit(_story);
        }
      }
    }

    renderNextKnot();
  }

  /**
   * Resolve the current knot name from parsedData by looking up
   * where the selected choice leads. This is reliable because
   * parsedData has the full divert graph — no Ink runtime path needed.
   */
  function resolveNextKnot(choiceIndex) {
    var pd = state.parsedData;
    if (!pd || !pd.knots || !_currentKnot) return null;

    var knot = pd.knots[_currentKnot];
    if (!knot) return null;

    // Look up the choice's divert target in parsedData
    var choices = knot.choices || [];
    if (choiceIndex >= 0 && choiceIndex < choices.length) {
      var target = choices[choiceIndex].target;
      if (target && pd.knots[target]) return target;
    }

    // Fallback: check diverts
    var diverts = knot.diverts || [];
    for (var i = 0; i < diverts.length; i++) {
      if (pd.knots[diverts[i]]) return diverts[i];
    }

    return null;
  }

  /**
   * Detect the starting knot when playback begins.
   * Uses parsedData.startKnot, following chapter diverts.
   */
  function resolveStartKnot() {
    var pd = state.parsedData;
    if (!pd || !pd.knots) return null;

    var knot = pd.startKnot || 'start';
    // Follow chapter knots (they just divert to entry knots)
    var visited = {};
    while (knot && pd.knots[knot] && pd.knots[knot].type === 'chapter' && !visited[knot]) {
      visited[knot] = true;
      var diverts = pd.knots[knot].diverts || [];
      knot = diverts[0] || null;
    }
    return knot;
  }

  function renderNextKnot(choiceIndex) {
    if (!_story || !_playing) return;

    // End of story
    if (!_story.canContinue && (!_story.currentChoices || _story.currentChoices.length === 0)) {
      showEndCard();
      return;
    }

    // Plugin hook: scene exit (fires BEFORE knot changes, with exiting knot name)
    var exitingKnot = _currentKnot;
    if (window.designerPlugins && choiceIndex !== undefined && exitingKnot) {
      window.designerPlugins.fireHook('onSceneExit', [exitingKnot, _story]);
      window.designerPlugins.fireHook('onChoice', [choiceIndex, _story]);
    }

    // Determine which knot we're about to render
    if (choiceIndex !== undefined && choiceIndex >= 0) {
      // After a choice: resolve destination from parsedData
      var nextKnot = resolveNextKnot(choiceIndex);
      if (nextKnot) _currentKnot = nextKnot;
    } else if (!_currentKnot) {
      // First render: use start knot
      _currentKnot = resolveStartKnot();
    }

    // Follow chapter knots to their entry knot
    var pd = state.parsedData;
    if (pd && pd.knots && _currentKnot && pd.knots[_currentKnot] && pd.knots[_currentKnot].type === 'chapter') {
      var chDiverts = pd.knots[_currentKnot].diverts || [];
      if (chDiverts[0] && pd.knots[chDiverts[0]]) _currentKnot = chDiverts[0];
    }

    // Collect content (just advances story until choices — no knot detection needed)
    var content = window.designerRenderer.collectKnotContent(_story);

    // Plugin hook: check variable changes after content collection
    if (window.designerPlugins) {
      window.designerPlugins.checkVariableChanges(_story);
    }

    TSCore.emit('playback:knot-changed', { name: _currentKnot });

    // Check for chapter transition
    var chapterMap = (pd && pd._chapterMap) || {};
    var chapterMeta = (pd && pd._chapterMeta) || {};
    var chapter = chapterMap[_currentKnot] || null;

    if (chapter && chapter !== _lastChapter) {
      _lastChapter = chapter;
      var meta = chapterMeta[chapter];
      if (meta) {
        showChapterCard(meta, function () {
          doRenderScene(content);
        });
        return;
      }
    }

    doRenderScene(content);
  }

  function doRenderScene(content) {
    if (!_canvas || !_playing) return;

    // Look up or auto-generate scene
    var scene = null;
    if (_currentKnot && window.designerData) {
      scene = window.designerData.getScene(_currentKnot);
    }
    if (!scene && _currentKnot && window.designerSceneGen && window.designerStyleDoc) {
      window.designerStyleDoc.ensureStyleDoc();
      var generated = window.designerSceneGen.generateScene(_currentKnot);
      if (generated) {
        window.designerData.applyGeneration(_currentKnot, generated);
        scene = window.designerData.getScene(_currentKnot);
      }
    }

    // Plugin hook: scene enter fires BEFORE render so plugins can
    // update state (e.g. visited knots) before widgets draw
    if (window.designerPlugins) {
      window.designerPlugins.fireHook('onSceneEnter', [_currentKnot, _story, content]);
    }

    if (scene) {
      window.designerRenderer.renderScene(_canvas, scene, _story, { content: content });
      rebindChoiceButtons();
    } else {
      renderTextFallback(content);
    }

    // Plugin hooks: HUD rendering (after scene render)
    if (window.designerPlugins) {

      // Clean up existing HUD elements before re-rendering
      var oldHuds = _canvas.querySelectorAll('.ds-plugin-hud');
      for (var oh = 0; oh < oldHuds.length; oh++) {
        oldHuds[oh].parentNode.removeChild(oldHuds[oh]);
      }

      // Render persistent HUD elements
      var hudHooks = window.designerPlugins.getHUDHooks();
      for (var hi = 0; hi < hudHooks.length; hi++) {
        var hudContainer = document.createElement('div');
        hudContainer.className = 'ds-plugin-hud';
        hudContainer.dataset.pluginId = hudHooks[hi].id;
        hudHooks[hi].renderHUD(hudContainer, _story);
        _canvas.appendChild(hudContainer);
      }
    }

    // Check for end after rendering (knot with no choices and story done)
    if (!_story.canContinue && (!_story.currentChoices || _story.currentChoices.length === 0)) {
      var endOverlay = document.createElement('div');
      endOverlay.className = 'ds-end-overlay';
      endOverlay.innerHTML = '<button class="ds-playback-btn">Continue...</button>';
      _canvas.appendChild(endOverlay);
      endOverlay.querySelector('.ds-playback-btn').addEventListener('click', function () {
        showEndCard();
      });
    }
  }

  function rebindChoiceButtons() {
    if (!_canvas) return;
    var btns = _canvas.querySelectorAll('.ds-choice-btn');
    for (var i = 0; i < btns.length; i++) {
      (function (btn, idx) {
        var newBtn = btn.cloneNode(true);
        btn.parentNode.replaceChild(newBtn, btn);
        newBtn.addEventListener('click', function () {
          if (!_story || !_story.currentChoices || _story.currentChoices.length === 0) return;
          _story.ChooseChoiceIndex(idx);
          renderNextKnot(idx);
        });
      })(btns[i], i);
    }
  }

  function renderTextFallback(content) {
    if (!_canvas) return;
    _canvas.innerHTML = '';
    _canvas.style.cssText = '';

    var wrap = document.createElement('div');
    wrap.className = 'ds-fallback-scene';

    (content.paragraphs || []).forEach(function (p) {
      var el = document.createElement('p');
      el.className = 'ds-fallback-para';
      el.textContent = p;
      wrap.appendChild(el);
    });

    (content.choices || []).forEach(function (choice, i) {
      var btn = document.createElement('button');
      btn.className = 'ds-choice-btn ds-fallback-choice-btn';
      btn.textContent = choice.text;
      btn.addEventListener('click', function () {
        if (!_story) return;
        _story.ChooseChoiceIndex(i);
        renderNextKnot(i);
      });
      wrap.appendChild(btn);
    });

    _canvas.appendChild(wrap);
  }

  // ── Chapter Title Card ───────────────────────────────────

  function showChapterCard(meta, onDone) {
    if (!_canvas) { if (onDone) onDone(); return; }
    _canvas.innerHTML = '';
    _canvas.style.cssText = '';

    var card = document.createElement('div');
    card.className = 'ds-chapter-card';

    var title = document.createElement('h2');
    title.textContent = meta.title || 'Chapter';
    card.appendChild(title);

    if (meta.location) {
      var loc = document.createElement('div');
      loc.className = 'ds-chapter-location';
      loc.textContent = meta.location;
      card.appendChild(loc);
    }

    if (meta.day) {
      var day = document.createElement('div');
      day.className = 'ds-chapter-day';
      day.textContent = 'Day ' + meta.day;
      card.appendChild(day);
    }

    _canvas.appendChild(card);

    // Auto-advance after delay
    _chapterTimer = setTimeout(function () {
      _chapterTimer = null;
      if (_playing && onDone) onDone();
    }, 2000);

    // Click to skip
    card.addEventListener('click', function () {
      if (_chapterTimer) { clearTimeout(_chapterTimer); _chapterTimer = null; }
      if (_playing && onDone) onDone();
    });
  }

  // ── End Card ─────────────────────────────────────────────

  function showEndCard() {
    if (!_canvas) return;
    _canvas.innerHTML = '';
    _canvas.style.cssText = '';

    var card = document.createElement('div');
    card.className = 'ds-end-card';

    var heading = document.createElement('h2');
    heading.textContent = 'The End';
    card.appendChild(heading);

    var restartBtn = document.createElement('button');
    restartBtn.className = 'ds-playback-btn';
    restartBtn.textContent = 'Play Again';
    restartBtn.addEventListener('click', function () {
      stop();
      start();
    });
    card.appendChild(restartBtn);

    _canvas.appendChild(card);
  }

  // ── Helpers ──────────────────────────────────────────────

  function getSource() {
    var source = state.rawSource || '';
    // Rebuild if there are pending edits
    var hasEdits = window.storyExport && window.storyExport.getModifiedKnots &&
                   Object.keys(window.storyExport.getModifiedKnots()).length > 0;
    if (hasEdits && window.editor && window.editor.rebuildSource) {
      window.editor.rebuildSource();
      source = state.rawSource || '';
    }
    // Ensure top-level divert
    if (window.designerRenderer && window.designerRenderer.ensureTopDivert) {
      source = window.designerRenderer.ensureTopDivert(source);
    }
    return source;
  }

  function buildPortraitMap() {
    var portraits = {};
    (state.characters || []).forEach(function (ch) {
      var key = (ch.key || ch.name || '').toLowerCase();
      var name = ch.name || key;
      if (ch.portraits && ch.portraits['default']) {
        var val = ch.portraits['default'];
        if (val.indexOf('data:') !== 0 && val.indexOf('../') !== 0) val = '../' + val;
        portraits[name.toLowerCase()] = { name: name, src: val, color: ch.color || '#4A90D9' };
      }
    });
    return portraits;
  }

  // ── Public API ───────────────────────────────────────────

  window.designerPlayback = {
    init: init,
    start: start,
    stop: stop,
    setMode: setMode,
    getMode: function () { return _mode; },
    isPlaying: function () { return _playing; }
  };

  console.log('[TellStory] designer-playback.js loaded');
})();
