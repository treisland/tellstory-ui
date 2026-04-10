/* ============================================================
   TellStory Designer — Plugin System
   Widget plugin registration, playback hooks, variable binding.
   Loads BEFORE other designer modules (after core.js).
   Exposes: window.designerPlugins
   ============================================================ */
(function () {
  'use strict';

  // ── Widget Plugin Registry ──────────────────────────────────

  var _widgetPlugins = Object.create(null);   // typeId -> plugin definition (no prototype)
  var _playbackHooks = [];   // array of hook objects
  var _variableListeners = Object.create(null); // varName -> [callback, ...]
  var _hudSlots = [];        // persistent HUD elements
  var _tickInterval = null;
  var _tickCallbacks = [];

  /**
   * Register a custom widget type.
   *
   * @param {string} typeId — unique widget type identifier (e.g. 'stats-hud')
   * @param {object} definition:
   *   - label {string}         — display name in UI (e.g. 'Stats HUD')
   *   - icon  {string}         — icon character/emoji for menus
   *   - category {string}      — grouping: 'game', 'display', 'input' (default: 'game')
   *   - defaultRect {object}   — { x, y, w, h } initial position (percentages)
   *   - defaultStyle {object}  — initial widget style overrides
   *   - defaultProps {object}  — initial widget.props values
   *   - render {function}      — render(el, widget, content, story) — called by renderer
   *   - editorPanel {function} — editorPanel(container, widget, knotName, onChange) — property editor
   *   - onStoryInit {function} — onStoryInit(story) — called when story compiles
   *   - exportRender {function} — exportRender() — returns JS string for HTML export renderer
   */
  // Blocked keys to prevent prototype pollution
  var BLOCKED_KEYS = { '__proto__': 1, 'constructor': 1, 'prototype': 1, 'toString': 1, 'valueOf': 1 };

  function registerWidget(typeId, definition) {
    if (!typeId || !definition) {
      console.warn('designerPlugins: registerWidget requires typeId and definition');
      return;
    }
    // Validate typeId: alphanumeric, hyphens, underscores only
    if (!/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(typeId) || BLOCKED_KEYS[typeId]) {
      console.error('designerPlugins: invalid typeId "' + typeId + '" — must be [a-zA-Z0-9_-], cannot be a reserved key');
      return;
    }
    if (_widgetPlugins[typeId]) {
      console.error('designerPlugins: widget type "' + typeId + '" already registered, rejecting duplicate');
      return;
    }

    _widgetPlugins[typeId] = {
      typeId: typeId,
      label: definition.label || typeId,
      icon: definition.icon || '\u{1F9E9}',
      category: definition.category || 'game',
      defaultRect: definition.defaultRect || { x: 10, y: 10, w: 30, h: 20 },
      defaultStyle: definition.defaultStyle || {},
      defaultProps: definition.defaultProps || {},
      render: definition.render || null,
      editorPanel: definition.editorPanel || null,
      onStoryInit: definition.onStoryInit || null,
      exportRender: definition.exportRender || null
    };

    console.log('[TellStory] Plugin widget registered: ' + typeId);
    window.TSCore.emit('plugin:widget-registered', { typeId: typeId });
  }

  /**
   * Get a registered widget plugin definition.
   */
  function getWidgetPlugin(typeId) {
    return _widgetPlugins[typeId] || null;
  }

  /**
   * Get all registered widget plugins.
   */
  function getRegisteredWidgets() {
    return Object.keys(_widgetPlugins).map(function (k) { return _widgetPlugins[k]; });
  }

  /**
   * Check if a widget type is a plugin (not built-in).
   */
  function isPluginWidget(typeId) {
    return !!_widgetPlugins[typeId];
  }

  // ── Playback Hooks ──────────────────────────────────────────

  /**
   * Register playback lifecycle hooks.
   *
   * @param {string} hookId — unique identifier
   * @param {object} hooks:
   *   - onSceneEnter {function}     — onSceneEnter(knotName, story, content)
   *   - onSceneExit {function}      — onSceneExit(knotName, story)
   *   - onChoice {function}         — onChoice(choiceIndex, story)
   *   - onVariableChanged {function} — onVariableChanged(varName, newValue, oldValue, story)
   *   - onTick {function}           — onTick(deltaMs, story) — called every ~100ms during playback
   *   - onStoryStart {function}     — onStoryStart(story)
   *   - onStoryEnd {function}       — onStoryEnd(story)
   *   - renderHUD {function}        — renderHUD(container, story) — persistent HUD element
   */
  function registerPlaybackHook(hookId, hooks) {
    if (!hookId || !hooks) return;

    // Remove existing hook with same ID (including its tick callback)
    var existing = null;
    for (var e = 0; e < _playbackHooks.length; e++) {
      if (_playbackHooks[e].id === hookId) { existing = _playbackHooks[e]; break; }
    }
    if (existing && existing.onTick) {
      _tickCallbacks = _tickCallbacks.filter(function (fn) { return fn !== existing.onTick; });
    }
    _playbackHooks = _playbackHooks.filter(function (h) { return h.id !== hookId; });

    // Copy hooks to avoid mutating caller's object
    var entry = { id: hookId };
    var keys = Object.keys(hooks);
    for (var k = 0; k < keys.length; k++) { entry[keys[k]] = hooks[keys[k]]; }
    _playbackHooks.push(entry);

    if (entry.onTick) {
      _tickCallbacks.push(entry.onTick);
    }

    console.log('[TellStory] Playback hook registered: ' + hookId);
    window.TSCore.emit('plugin:hook-registered', { hookId: hookId });
  }

  /**
   * Fire a playback event to all registered hooks.
   */
  function fireHook(eventName, args) {
    for (var i = 0; i < _playbackHooks.length; i++) {
      var hook = _playbackHooks[i];
      if (typeof hook[eventName] === 'function') {
        try {
          hook[eventName].apply(null, args || []);
        } catch (e) {
          console.error('[TellStory] Plugin hook error (' + hook.id + '.' + eventName + '):', e);
        }
      }
    }
  }

  /**
   * Get all hooks that have a renderHUD method.
   */
  function getHUDHooks() {
    return _playbackHooks.filter(function (h) { return typeof h.renderHUD === 'function'; });
  }

  // ── Variable Binding ────────────────────────────────────────

  /**
   * Watch an Ink variable for changes.
   * @param {string} varName — Ink variable name
   * @param {function} callback — callback(newValue, oldValue, varName)
   * @returns {function} unsubscribe function
   */
  function watchVariable(varName, callback) {
    if (!_variableListeners[varName]) _variableListeners[varName] = [];
    _variableListeners[varName].push(callback);

    return function unsubscribe() {
      _variableListeners[varName] = _variableListeners[varName].filter(function (fn) {
        return fn !== callback;
      });
    };
  }

  /**
   * Notify all listeners of a variable change.
   * Called by the playback engine after each story step.
   */
  function notifyVariableChange(varName, newValue, oldValue) {
    var listeners = _variableListeners[varName];
    if (!listeners || listeners.length === 0) return;
    for (var i = 0; i < listeners.length; i++) {
      try {
        listeners[i](newValue, oldValue, varName);
      } catch (e) {
        console.error('[TellStory] Variable listener error (' + varName + '):', e);
      }
    }
  }

  /**
   * Check all tracked variables against current story state.
   * Called after Continue() / ChooseChoiceIndex() to detect changes.
   */
  var _lastVariableSnapshot = {};

  function checkVariableChanges(story) {
    if (!story || !story.variablesState) return;
    var trackedVars = Object.keys(_variableListeners);
    for (var i = 0; i < trackedVars.length; i++) {
      var varName = trackedVars[i];
      try {
        var newVal = story.variablesState[varName];
        var oldVal = _lastVariableSnapshot[varName];
        if (newVal !== oldVal) {
          _lastVariableSnapshot[varName] = newVal;
          notifyVariableChange(varName, newVal, oldVal);
          // Also fire the generic hook
          fireHook('onVariableChanged', [varName, newVal, oldVal, story]);
        }
      } catch (e) { /* variable may not exist */ }
    }
  }

  /**
   * Take initial snapshot of all tracked variables.
   */
  function snapshotVariables(story) {
    if (!story || !story.variablesState) return;
    _lastVariableSnapshot = {};
    var trackedVars = Object.keys(_variableListeners);
    for (var i = 0; i < trackedVars.length; i++) {
      try {
        _lastVariableSnapshot[trackedVars[i]] = story.variablesState[trackedVars[i]];
      } catch (e) { /* variable may not exist */ }
    }
  }

  // ── Tick System ─────────────────────────────────────────────

  function startTick(story) {
    stopTick();
    if (_tickCallbacks.length === 0) return;
    var lastTime = Date.now();
    _tickInterval = setInterval(function () {
      var now = Date.now();
      var delta = now - lastTime;
      lastTime = now;
      for (var i = 0; i < _tickCallbacks.length; i++) {
        try { _tickCallbacks[i](delta, story); } catch (e) { console.error('[TellStory] Tick callback error:', e); }
      }
    }, 100);
  }

  function stopTick() {
    if (_tickInterval) {
      clearInterval(_tickInterval);
      _tickInterval = null;
    }
  }

  // ── Reset ──────────────────────────────────────────────────

  function resetPlaybackState() {
    _lastVariableSnapshot = {};
    stopTick();
  }

  // ── Export Support ─────────────────────────────────────────

  /**
   * Collect export renderer code from all registered widget plugins.
   * Returns a JS string to embed in HTML exports.
   */
  var MAX_EXPORT_SIZE = 51200; // 50KB per plugin export renderer

  function getExportRenderers() {
    var code = '';
    var plugins = Object.keys(_widgetPlugins);
    for (var i = 0; i < plugins.length; i++) {
      var plugin = _widgetPlugins[plugins[i]];
      if (typeof plugin.exportRender === 'function') {
        var pluginCode = plugin.exportRender();
        if (typeof pluginCode !== 'string' || pluginCode.length > MAX_EXPORT_SIZE) {
          console.warn('designerPlugins: export renderer for "' + plugin.typeId + '" too large or invalid, skipping');
          continue;
        }
        // Sanitize typeId in comment (already validated at registration, but belt-and-suspenders)
        var safeId = plugin.typeId.replace(/[^a-zA-Z0-9_-]/g, '');
        code += '// Plugin: ' + safeId + '\n';
        code += pluginCode + '\n\n';
      }
    }
    return code;
  }

  // ── Public API ─────────────────────────────────────────────

  window.designerPlugins = {
    // Widget plugins
    registerWidget: registerWidget,
    getWidgetPlugin: getWidgetPlugin,
    getRegisteredWidgets: getRegisteredWidgets,
    isPluginWidget: isPluginWidget,

    // Playback hooks
    registerPlaybackHook: registerPlaybackHook,
    fireHook: fireHook,
    getHUDHooks: getHUDHooks,

    // Variable binding
    watchVariable: watchVariable,
    notifyVariableChange: notifyVariableChange,
    checkVariableChanges: checkVariableChanges,
    snapshotVariables: snapshotVariables,

    // Tick
    startTick: startTick,
    stopTick: stopTick,

    // Lifecycle
    resetPlaybackState: resetPlaybackState,

    // Export
    getExportRenderers: getExportRenderers
  };

  console.log('[TellStory] designer-plugins.js loaded');
})();
