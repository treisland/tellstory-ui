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
    return d.innerHTML.replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  // ── Shared Constants ──────────────────────────────────────

  var TYPE_DISPLAY_NAMES = {
    plot: 'Plot', morning: 'Morning', evening: 'Evening', hub: 'Hub',
    ending: 'Ending', utility: 'System', character: 'Character',
    decision: 'Decision', investigation: 'Investigation', transition: 'Transition',
    trigger: 'Event Trigger', merge: 'Path Join', gate: 'Condition Gate'
  };

  var METADATA_PREFIXES = ['DISPLAY_NAME', 'STATUS', 'NOTE', 'MOOD', 'MEDIA', 'GROUP'];

  // ── Shared Helpers ───────────────────────────────────────

  function getTypeDisplayName(type) {
    return TYPE_DISPLAY_NAMES[type] || type;
  }

  function getKnotMeta(knot, prefix) {
    var tags = knot.tags || [];
    for (var i = 0; i < tags.length; i++) {
      if (tags[i].toUpperCase().indexOf(prefix.toUpperCase() + ':') === 0) {
        return tags[i].substring(prefix.length + 1).trim();
      }
    }
    return null;
  }

  function isMetadataTag(tagStr) {
    var idx = tagStr.indexOf(':');
    var prefix = idx > 0 ? tagStr.substring(0, idx).trim().toUpperCase() : tagStr.trim().toUpperCase();
    return METADATA_PREFIXES.indexOf(prefix) !== -1;
  }

  function countKnotWords(knot) {
    var content = Array.isArray(knot.content) ? knot.content.join(' ') : (knot.content || '');
    var words = content.replace(/#[^\n]*/g, '').replace(/[~*+\->={}\[\]]/g, ' ').trim().split(/\s+/).filter(function (w) { return w.length > 0; });
    return words.length;
  }

  // ── Public API ───────────────────────────────────────────

  window.TSCore = {
    state: state,
    dom: dom,
    on: on,
    off: off,
    emit: emit,
    escapeHtml: escapeHtml,
    getTypeDisplayName: getTypeDisplayName,
    getKnotMeta: getKnotMeta,
    isMetadataTag: isMetadataTag,
    countKnotWords: countKnotWords,
    TYPE_DISPLAY_NAMES: TYPE_DISPLAY_NAMES,
    METADATA_PREFIXES: METADATA_PREFIXES
  };

  console.log('[TellStory] core.js loaded');
})();
