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
    projectId: null,
    selectedKnot: null,
    knotListFilter: '',
    tagFilter: '',
    activeTypes: null, // populated after KNOT_TYPE_REGISTRY is defined
    characters: [],
    heatmapActive: false,
    heatmapCharacter: null,
    editingCharacterIdx: -1,
    designerMode: false,
    sceneData: null,
    selectedWidget: null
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

  // ── Knot Type Registry ─────────────────────────────────────
  // Single source of truth for all type metadata.
  // Shape logic:
  //   roundrectangle = narrative (you read it): plot, subplot, character, flashback
  //   diamond = branching/logic (something splits): decision, gate
  //   hexagon = terminal (story stops): ending
  //   octagon = hub (many paths out): hub
  //   rectangle = structural scaffolding: utility, transition, merge
  //   ellipse = experiential (you do something): exploration, combat
  //   barrel = opening (sets the stage): intro

  var KNOT_TYPE_REGISTRY = {
    plot:        { displayName: 'Plot',          shape: 'roundrectangle', defaultColor: '#4A90D9',
                   description: 'Main narrative content that advances the story.' },
    subplot:     { displayName: 'Subplot',       shape: 'roundrectangle', defaultColor: '#9B59B6',
                   description: 'Secondary storyline running alongside the main plot.' },
    character:   { displayName: 'Character',     shape: 'roundrectangle', defaultColor: '#00BCD4',
                   description: 'Character-focused scene. Set via # CHARACTER: tag.' },
    flashback:   { displayName: 'Flashback',     shape: 'roundrectangle', defaultColor: '#7B68EE',
                   description: 'Temporal diversion — past events or memories.' },
    decision:    { displayName: 'Decision',      shape: 'diamond',        defaultColor: '#FFD700',
                   description: 'Player-facing choice point with explicit options.' },
    gate:        { displayName: 'Condition Gate', shape: 'diamond',       defaultColor: '#FF5252',
                   description: 'Auto-branch based on variables. Detected when 2+ conditionals read variables.' },
    ending:      { displayName: 'Ending',        shape: 'hexagon',        defaultColor: '#E74C3C',
                   description: 'Terminal knot — a story ending.' },
    hub:         { displayName: 'Hub',           shape: 'octagon',        defaultColor: '#50C878',
                   description: 'Central meeting point with multiple paths out.' },
    utility:     { displayName: 'System',        shape: 'rectangle',      defaultColor: '#95A5A6',
                   description: 'Behind-the-scenes scaffolding (setup, cleanup, AI markers).' },
    transition:  { displayName: 'Transition',    shape: 'rectangle',      defaultColor: '#78909C',
                   description: 'Scene or setting change between story beats.' },
    merge:       { displayName: 'Path Join',     shape: 'rectangle',      defaultColor: '#FF7043',
                   description: 'Convergence point where multiple paths rejoin.' },
    exploration: { displayName: 'Exploration',   shape: 'ellipse',        defaultColor: '#26A69A',
                   description: 'Discovery or investigation sequence.' },
    combat:      { displayName: 'Combat',        shape: 'ellipse',        defaultColor: '#FFB300',
                   description: 'Action or combat sequence.' },
    intro:       { displayName: 'Intro',         shape: 'barrel',         defaultColor: '#F5A623',
                   description: 'Story opening — sets the stage.' },
    chapter:     { displayName: 'Chapter',       shape: 'barrel',         defaultColor: '#E8A838',
                   description: 'Structural container. Cascades metadata (location, mood, music) to child knots.' },

    // ── Game System Types (for plugin-driven games) ──────────
    message:     { displayName: 'Message',       shape: 'round-tag',      defaultColor: '#43A047',
                   description: 'Triggered in-game message (text, email, DM). Set trigger conditions via tags.' },
    event:       { displayName: 'Event',         shape: 'round-tag',      defaultColor: '#FF8F00',
                   description: 'Random event with player choices. Fires when conditions are met.' },
    social:      { displayName: 'Social Post',   shape: 'round-tag',      defaultColor: '#1DA1F2',
                   description: 'Social media feed post. Can contain leads, bot detection, reply options.' },
    document:    { displayName: 'Document',      shape: 'round-tag',      defaultColor: '#8D6E63',
                   description: 'In-game document (memo, report, evidence). Viewable in document viewer.' },
    evidence:    { displayName: 'Evidence',       shape: 'round-tag',      defaultColor: '#AB47BC',
                   description: 'Evidence board entity with connections to other entities.' }
  };

  var ALL_KNOT_TYPES = Object.keys(KNOT_TYPE_REGISTRY);

  // Initialize activeTypes from registry
  state.activeTypes = new Set(ALL_KNOT_TYPES);

  // ── Shared Constants ──────────────────────────────────────

  var TYPE_DISPLAY_NAMES = {};
  ALL_KNOT_TYPES.forEach(function (k) {
    TYPE_DISPLAY_NAMES[k] = KNOT_TYPE_REGISTRY[k].displayName;
  });

  var METADATA_PREFIXES = ['DISPLAY_NAME', 'STATUS', 'NOTE', 'MOOD', 'MEDIA', 'CHAPTER', 'BACKGROUND', 'MUSIC', 'LAYOUT', 'LOCATION', 'DAY',
    'TRIGGER_KNOT', 'TRIGGER_VAR', 'SENDER', 'MESSAGE_TYPE', 'INTEL', 'DELAY',
    'MIN_DAY', 'MAX_DAY', 'CONDITION', 'EFFECT',
    'HANDLE', 'VERIFIED', 'POST_TYPE', 'REPLY_TO',
    'DOC_TYPE', 'CLASSIFICATION', 'CONNECTIONS'];

  // ── Shared Helpers ───────────────────────────────────────

  function getTypeDisplayName(type) {
    return TYPE_DISPLAY_NAMES[type] || type;
  }

  function getKnotMeta(knot, prefix) {
    var tags = knot.tags || [];
    var upperPrefix = prefix.toUpperCase();
    for (var i = 0; i < tags.length; i++) {
      if (tags[i].toUpperCase().indexOf(upperPrefix + ':') === 0) {
        return tags[i].substring(prefix.length + 1).trim();
      }
    }
    // Backwards compat: CHAPTER falls back to GROUP
    if (upperPrefix === 'CHAPTER') {
      for (var j = 0; j < tags.length; j++) {
        if (tags[j].toUpperCase().indexOf('GROUP:') === 0) {
          return tags[j].substring(6).trim();
        }
      }
    }
    return null;
  }

  // Cascading prefixes — these inherit from the parent chapter when not set on the knot
  var CASCADING_PREFIXES = ['LOCATION', 'BACKGROUND', 'MUSIC', 'MOOD', 'DAY'];

  function getEffectiveKnotMeta(knot, prefix, parsedData) {
    // Check the knot's own tags first
    var own = getKnotMeta(knot, prefix);
    if (own) return own;

    // For cascading prefixes, check the parent chapter
    if (CASCADING_PREFIXES.indexOf(prefix.toUpperCase()) === -1) return null;
    if (!parsedData || !parsedData._chapterMap || !parsedData.knots) return null;

    var knotName = knot.name || knot.id || '';
    var chapterName = parsedData._chapterMap[knotName];
    if (!chapterName || !parsedData.knots[chapterName]) return null;

    return getKnotMeta(parsedData.knots[chapterName], prefix);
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
    getEffectiveKnotMeta: getEffectiveKnotMeta,
    isMetadataTag: isMetadataTag,
    countKnotWords: countKnotWords,
    KNOT_TYPE_REGISTRY: KNOT_TYPE_REGISTRY,
    ALL_KNOT_TYPES: ALL_KNOT_TYPES,
    TYPE_DISPLAY_NAMES: TYPE_DISPLAY_NAMES,
    METADATA_PREFIXES: METADATA_PREFIXES
  };

  console.log('[TellStory] core.js loaded');
})();
