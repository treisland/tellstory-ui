/* ============================================================
   TellStory Designer — Style Document System
   Project-wide visual rules replacing per-knot templates.
   Stored at sceneData.styleDoc.
   Exposes: window.designerStyleDoc
   ============================================================ */
(function () {
  'use strict';

  // ── Preset Factories ─────────────────────────────────────

  function createVisualNovelPreset() {
    return {
      version: 1,
      preset: 'visual-novel',
      name: 'Visual Novel',
      description: 'Full-screen background, bottom narration bar, side character sprites, centered choices.',
      canvas: { width: 1280, height: 720 },

      narration: {
        rect: { x: 3, y: 72, w: 94, h: 25 },
        style: { backgroundColor: 'rgba(10,10,30,0.85)', borderRadius: 8, fontSize: 16, color: '#e0e0e0', padding: 16, fontFamily: null },
        binding: { source: 'passage', paragraphRange: [0, -1] },
        zIndex: 10,
        props: { autoScroll: true }
      },

      speaker: {
        show: true,
        rect: { x: 5, y: 66, w: 22, h: 6 },
        style: { backgroundColor: 'rgba(74,144,217,0.9)', borderRadius: 4, fontSize: 13, color: '#ffffff', padding: 4, fontFamily: null },
        zIndex: 11
      },

      characters: {
        layout: 'side-by-side',
        maxSlots: 2,
        positions: [
          { rect: { x: 2, y: 8, w: 22, h: 62 }, flipX: false },
          { rect: { x: 76, y: 8, w: 22, h: 62 }, flipX: true }
        ]
      },

      choices: {
        rect: { x: 20, y: 28, w: 60, h: 42 },
        style: { fontSize: 15, color: '#e0e0e0' },
        layout: 'vertical',
        buttonStyle: { backgroundColor: 'rgba(22,33,62,0.9)', borderRadius: 6, border: '1px solid rgba(74,144,217,0.4)', padding: 12 },
        mode: 'buttons',
        zIndex: 20
      },

      background: {
        fallbackColor: '#1a1a2e',
        locationMap: {},
        fit: 'cover'
      },

      typography: {
        fontFamily: null,
        narrationFontSize: 16,
        speakerFontSize: 13,
        choiceFontSize: 15
      },

      transitions: {
        defaultTransition: 'fade',
        defaultDurationMs: 300,
        enterSequence: 'staggered',
        staggerDelayMs: 200
      },

      knotTypeOverrides: {}
    };
  }

  function createComicPreset() {
    return {
      version: 1,
      preset: 'comic',
      name: 'Comic Panels',
      description: 'Multi-panel grid with speech bubbles, one paragraph per panel.',
      canvas: { width: 1280, height: 720 },

      narration: {
        mode: 'per-paragraph',
        rect: { x: 5, y: 5, w: 90, h: 90 },
        style: { backgroundColor: 'rgba(255,255,255,0.95)', borderRadius: 20, fontSize: 14, color: '#1a1a2e', padding: 12, fontFamily: null },
        zIndex: 10,
        props: {}
      },

      speaker: {
        show: false,
        rect: { x: 5, y: 66, w: 20, h: 6 },
        style: { backgroundColor: '#333', borderRadius: 4, fontSize: 12, color: '#fff', padding: 4, fontFamily: null },
        zIndex: 11
      },

      characters: {
        layout: 'single-speaker',
        maxSlots: 1,
        positions: [
          { rect: { x: 5, y: 20, w: 25, h: 50 }, flipX: false }
        ]
      },

      choices: {
        rect: { x: 25, y: 75, w: 50, h: 20 },
        style: { fontSize: 14, color: '#1a1a2e' },
        layout: 'horizontal',
        buttonStyle: { backgroundColor: '#ffffff', borderRadius: 8, border: '2px solid #2a2a4a', padding: 10 },
        mode: 'buttons',
        zIndex: 20
      },

      background: {
        fallbackColor: '#0f1628',
        locationMap: {},
        fit: 'cover'
      },

      typography: {
        fontFamily: null,
        narrationFontSize: 14,
        speakerFontSize: 12,
        choiceFontSize: 14
      },

      transitions: {
        defaultTransition: 'fade',
        defaultDurationMs: 200,
        enterSequence: 'staggered',
        staggerDelayMs: 300
      },

      knotTypeOverrides: {}
    };
  }

  function createTextAdventurePreset() {
    return {
      version: 1,
      preset: 'text-adventure',
      name: 'Text Adventure',
      description: 'Minimal layout focused on text. Large narration area, simple choices below.',
      canvas: { width: 1280, height: 720 },

      narration: {
        rect: { x: 10, y: 5, w: 80, h: 60 },
        style: { backgroundColor: 'rgba(10,10,30,0.6)', borderRadius: 6, fontSize: 18, color: '#d4d4d4', padding: 24, fontFamily: '"Courier New", monospace' },
        binding: { source: 'passage', paragraphRange: [0, -1] },
        zIndex: 10,
        props: { autoScroll: true }
      },

      speaker: {
        show: true,
        rect: { x: 10, y: 0, w: 30, h: 5 },
        style: { backgroundColor: 'transparent', borderRadius: 0, fontSize: 11, color: '#50C878', padding: 2, fontFamily: '"Courier New", monospace' },
        zIndex: 11
      },

      characters: {
        layout: 'single-speaker',
        maxSlots: 0,
        positions: []
      },

      choices: {
        rect: { x: 10, y: 68, w: 80, h: 28 },
        style: { fontSize: 16, color: '#50C878' },
        layout: 'vertical',
        buttonStyle: { backgroundColor: 'rgba(10,10,30,0.5)', borderRadius: 4, border: '1px solid #50C878', padding: 10 },
        mode: 'buttons',
        zIndex: 20
      },

      background: {
        fallbackColor: '#0a0a1e',
        locationMap: {},
        fit: 'cover'
      },

      typography: {
        fontFamily: '"Courier New", monospace',
        narrationFontSize: 18,
        speakerFontSize: 11,
        choiceFontSize: 16
      },

      transitions: {
        defaultTransition: 'none',
        defaultDurationMs: 0,
        enterSequence: 'simultaneous',
        staggerDelayMs: 0
      },

      knotTypeOverrides: {}
    };
  }

  function createPointAndClickPreset() {
    return {
      version: 1,
      preset: 'point-and-click',
      name: 'Point & Click',
      description: 'Full-screen background with clickable hotspot regions for choices.',
      canvas: { width: 1280, height: 720 },

      narration: {
        rect: { x: 5, y: 78, w: 90, h: 18 },
        style: { backgroundColor: 'rgba(0,0,0,0.75)', borderRadius: 6, fontSize: 15, color: '#ffffff', padding: 12, fontFamily: null },
        binding: { source: 'passage', paragraphRange: [0, -1] },
        zIndex: 10,
        props: { autoScroll: true }
      },

      speaker: {
        show: true,
        rect: { x: 5, y: 73, w: 20, h: 5 },
        style: { backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 4, fontSize: 12, color: '#FFD700', padding: 3, fontFamily: null },
        zIndex: 11
      },

      characters: {
        layout: 'single-speaker',
        maxSlots: 1,
        positions: [
          { rect: { x: 38, y: 15, w: 24, h: 58 }, flipX: false }
        ]
      },

      choices: {
        rect: { x: 10, y: 10, w: 80, h: 60 },
        style: { fontSize: 13, color: '#e0e0e0' },
        layout: 'vertical',
        buttonStyle: { backgroundColor: 'rgba(74,144,217,0.15)', borderRadius: 4, border: '1px dashed rgba(74,144,217,0.4)', padding: 8 },
        mode: 'hotspots',
        zIndex: 15
      },

      background: {
        fallbackColor: '#1a1a2e',
        locationMap: {},
        fit: 'cover'
      },

      typography: {
        fontFamily: null,
        narrationFontSize: 15,
        speakerFontSize: 12,
        choiceFontSize: 13
      },

      transitions: {
        defaultTransition: 'fade',
        defaultDurationMs: 400,
        enterSequence: 'staggered',
        staggerDelayMs: 150
      },

      knotTypeOverrides: {}
    };
  }

  function createCinematicPreset() {
    return {
      version: 1,
      preset: 'cinematic',
      name: 'Cinematic',
      description: 'Full-screen background, centered text overlay, dramatic timing.',
      canvas: { width: 1280, height: 720 },

      narration: {
        rect: { x: 15, y: 60, w: 70, h: 30 },
        style: { backgroundColor: 'transparent', borderRadius: 0, fontSize: 22, color: '#ffffff', padding: 20, fontFamily: '"Georgia", serif', textAlign: 'center', textShadow: '0 2px 8px rgba(0,0,0,0.8)' },
        binding: { source: 'passage', paragraphRange: [0, -1] },
        zIndex: 10,
        props: { autoScroll: false }
      },

      speaker: {
        show: false,
        rect: { x: 35, y: 55, w: 30, h: 5 },
        style: { backgroundColor: 'transparent', borderRadius: 0, fontSize: 14, color: '#FFD700', padding: 2, fontFamily: '"Georgia", serif', textAlign: 'center' },
        zIndex: 11
      },

      characters: {
        layout: 'single-speaker',
        maxSlots: 1,
        positions: [
          { rect: { x: 35, y: 5, w: 30, h: 55 }, flipX: false }
        ]
      },

      choices: {
        rect: { x: 25, y: 40, w: 50, h: 50 },
        style: { fontSize: 18, color: '#ffffff' },
        layout: 'vertical',
        buttonStyle: { backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 0, border: '1px solid rgba(255,255,255,0.3)', padding: 14 },
        mode: 'buttons',
        zIndex: 20
      },

      background: {
        fallbackColor: '#000000',
        locationMap: {},
        fit: 'cover'
      },

      typography: {
        fontFamily: '"Georgia", serif',
        narrationFontSize: 22,
        speakerFontSize: 14,
        choiceFontSize: 18
      },

      transitions: {
        defaultTransition: 'fade',
        defaultDurationMs: 600,
        enterSequence: 'staggered',
        staggerDelayMs: 400
      },

      knotTypeOverrides: {}
    };
  }

  // ── Presets Registry ─────────────────────────────────────

  var PRESETS = {
    'visual-novel': createVisualNovelPreset,
    'comic': createComicPreset,
    'text-adventure': createTextAdventurePreset,
    'point-and-click': createPointAndClickPreset,
    'cinematic': createCinematicPreset
  };

  function getPresetList() {
    return Object.keys(PRESETS).map(function (id) {
      var p = PRESETS[id]();
      return { id: id, name: p.name, description: p.description };
    });
  }

  function createPreset(presetId) {
    var factory = PRESETS[presetId];
    if (!factory) return createVisualNovelPreset();
    return factory();
  }

  // ── Style Doc CRUD ───────────────────────────────────────

  function getStyleDoc() {
    var sf = window.designerData && window.designerData.getSceneFile();
    return (sf && sf.styleDoc) || null;
  }

  function setStyleDoc(doc) {
    if (!window.designerData) return;
    var sf = window.designerData.getSceneFile();
    sf.styleDoc = doc;
    window.designerData.save();
    TSCore.emit('styleDoc:changed', { styleDoc: doc });
  }

  function ensureStyleDoc() {
    if (!getStyleDoc()) {
      setStyleDoc(createVisualNovelPreset());
    }
    return getStyleDoc();
  }

  // ── Rule Access ──────────────────────────────────────────

  function getEffectiveRules(knotType) {
    var doc = getStyleDoc();
    if (!doc) doc = createVisualNovelPreset();

    // Deep copy the base rules
    var rules = JSON.parse(JSON.stringify(doc));

    // Merge knot-type overrides if any
    if (knotType && doc.knotTypeOverrides && doc.knotTypeOverrides[knotType]) {
      var typeOverrides = doc.knotTypeOverrides[knotType];
      Object.keys(typeOverrides).forEach(function (section) {
        if (rules[section] && typeof rules[section] === 'object') {
          mergeShallow(rules[section], typeOverrides[section]);
        } else {
          rules[section] = typeOverrides[section];
        }
      });
    }

    return rules;
  }

  function mergeShallow(target, source) {
    if (!source || typeof source !== 'object') return;
    Object.keys(source).forEach(function (k) {
      if (source[k] && typeof source[k] === 'object' && !Array.isArray(source[k]) && target[k] && typeof target[k] === 'object') {
        mergeShallow(target[k], source[k]);
      } else {
        target[k] = source[k];
      }
    });
  }

  // ── Location Mapping ─────────────────────────────────────

  function setLocationMapping(location, assetRef) {
    var doc = ensureStyleDoc();
    if (!doc.background) doc.background = {};
    if (!doc.background.locationMap) doc.background.locationMap = {};
    doc.background.locationMap[location] = assetRef;
    setStyleDoc(doc);
  }

  function getLocationMapping(location) {
    var doc = getStyleDoc();
    if (!doc || !doc.background || !doc.background.locationMap) return null;
    return doc.background.locationMap[location] || null;
  }

  // ── Dot-Path Update ──────────────────────────────────────

  function updateRule(path, value) {
    var doc = ensureStyleDoc();
    var parts = path.split('.');
    var obj = doc;
    for (var i = 0; i < parts.length - 1; i++) {
      if (!obj[parts[i]] || typeof obj[parts[i]] !== 'object') obj[parts[i]] = {};
      obj = obj[parts[i]];
    }
    obj[parts[parts.length - 1]] = value;
    setStyleDoc(doc);
  }

  // ── Public API ───────────────────────────────────────────

  window.designerStyleDoc = {
    PRESETS: PRESETS,
    getPresetList: getPresetList,
    createPreset: createPreset,
    getStyleDoc: getStyleDoc,
    setStyleDoc: setStyleDoc,
    ensureStyleDoc: ensureStyleDoc,
    getEffectiveRules: getEffectiveRules,
    updateRule: updateRule,
    setLocationMapping: setLocationMapping,
    getLocationMapping: getLocationMapping
  };

  console.log('[TellStory] designer-style-doc.js loaded');
})();
