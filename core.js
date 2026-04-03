/* ============================================================
   TellStory Core — Shared State, DOM, Event Bus & Utilities
   Loaded FIRST, before all other app JS files.
   ============================================================ */
(function () {
  'use strict';

  // ── State ────────────────────────────────────────────────
  // Central state object shared by all modules.
  // Editor.js populates most fields during init/loadFile.

  var state = {
    parsedData: null,
    validationResults: null,
    rawSource: '',
    fileName: '',
    selectedKnot: null,
    knotListFilter: '',
    tagFilter: '',
    activeTypes: new Set([
      'plot', 'morning', 'evening', 'hub', 'ending', 'utility',
      'character', 'decision', 'investigation', 'transition',
      'trigger', 'merge', 'gate'
    ]),
    characters: [],
    heatmapActive: false,
    heatmapCharacter: null,
    editingCharacterIdx: -1
  };

  // ── DOM Cache ────────────────────────────────────────────
  // Populated by editor.js cacheDom(). Other modules read from here.

  var dom = {};

  // ── Event Bus ────────────────────────────────────────────
  // Simple pub/sub replacing the fragile monkey-patching pattern.
  // Events: 'inspector:shown', 'inspector:cleared', 'story:loaded',
  //         'story:edited', 'characters:rendered'

  var listeners = {};

  function on(event, fn) {
    if (!listeners[event]) listeners[event] = [];
    listeners[event].push(fn);
  }

  function off(event, fn) {
    if (!listeners[event]) return;
    listeners[event] = listeners[event].filter(function (f) { return f !== fn; });
  }

  function emit(event, data) {
    var fns = listeners[event];
    if (!fns) return;
    for (var i = 0; i < fns.length; i++) {
      try { fns[i](data); } catch (e) { console.error('[TSCore] Event handler error (' + event + '):', e); }
    }
  }

  // ── Utilities ────────────────────────────────────────────

  function escapeHtml(str) {
    var d = document.createElement('div');
    d.textContent = str;
    return d.innerHTML;
  }

  // ── Public API ───────────────────────────────────────────

  window.TSCore = {
    state: state,
    dom: dom,
    on: on,
    off: off,
    emit: emit,
    escapeHtml: escapeHtml
  };

  console.log('[TellStory] core.js loaded');
})();
