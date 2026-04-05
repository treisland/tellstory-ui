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
        rect: { x: 2, y: 68, w: 96, h: 30 },
        style: {
          backgroundColor: 'rgba(8, 8, 24, 0.92)',
          borderRadius: 0,
          border: 'none',
          fontSize: 17,
          color: '#e8e8f0',
          padding: 20,
          fontFamily: '"Segoe UI", "Helvetica Neue", sans-serif',
          lineHeight: '1.7',
          backdropFilter: 'blur(8px)'
        },
        binding: { source: 'passage', paragraphRange: [0, -1] },
        zIndex: 10,
        props: { autoScroll: true }
      },

      speaker: {
        show: true,
        rect: { x: 4, y: 63, w: 20, h: 5 },
        style: {
          backgroundColor: 'rgba(74, 144, 217, 0.95)',
          borderRadius: 3,
          fontSize: 13,
          fontWeight: '600',
          color: '#ffffff',
          padding: 5,
          letterSpacing: '0.5px',
          fontFamily: '"Segoe UI", sans-serif'
        },
        zIndex: 11
      },

      characters: {
        layout: 'side-by-side',
        maxSlots: 2,
        positions: [
          { rect: { x: 1, y: 5, w: 24, h: 63 }, flipX: false },
          { rect: { x: 75, y: 5, w: 24, h: 63 }, flipX: true }
        ]
      },

      choices: {
        rect: { x: 20, y: 25, w: 60, h: 42 },
        style: { fontSize: 15, color: '#e0e0f0' },
        layout: 'vertical',
        buttonStyle: {
          backgroundColor: 'rgba(18, 28, 55, 0.92)',
          borderRadius: 4,
          border: '1px solid rgba(74, 144, 217, 0.35)',
          padding: 14,
          backdropFilter: 'blur(4px)'
        },
        mode: 'buttons',
        zIndex: 20
      },

      background: {
        fallbackColor: '#0e0e1a',
        locationMap: {},
        fit: 'cover'
      },

      typography: {
        fontFamily: '"Segoe UI", "Helvetica Neue", sans-serif',
        narrationFontSize: 17,
        speakerFontSize: 13,
        choiceFontSize: 15
      },

      transitions: {
        defaultTransition: 'fade',
        defaultDurationMs: 300,
        enterSequence: 'staggered',
        staggerDelayMs: 150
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
        rect: { x: 5, y: 5, w: 90, h: 88 },
        style: {
          backgroundColor: 'rgba(255, 255, 255, 0.97)',
          borderRadius: 16,
          fontSize: 14,
          color: '#1a1a2e',
          padding: 14,
          fontFamily: '"Comic Neue", "Segoe UI", sans-serif',
          lineHeight: '1.5',
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)'
        },
        zIndex: 10,
        props: {}
      },

      speaker: {
        show: true,
        rect: { x: 5, y: 0, w: 18, h: 5 },
        style: {
          backgroundColor: '#2a2a4a',
          borderRadius: 3,
          fontSize: 11,
          fontWeight: '700',
          color: '#ffffff',
          padding: 3,
          textTransform: 'uppercase',
          letterSpacing: '0.5px',
          fontFamily: '"Segoe UI", sans-serif'
        },
        zIndex: 11
      },

      characters: {
        layout: 'single-speaker',
        maxSlots: 1,
        positions: [
          { rect: { x: 3, y: 15, w: 28, h: 55 }, flipX: false }
        ]
      },

      choices: {
        rect: { x: 15, y: 72, w: 70, h: 24 },
        style: { fontSize: 14, color: '#1a1a2e' },
        layout: 'horizontal',
        buttonStyle: {
          backgroundColor: '#f0f4ff',
          borderRadius: 8,
          border: '2px solid #2a2a4a',
          padding: 10,
          fontWeight: '600'
        },
        mode: 'buttons',
        zIndex: 20
      },

      background: {
        fallbackColor: '#e8e4dc',
        locationMap: {},
        fit: 'cover'
      },

      typography: {
        fontFamily: '"Comic Neue", "Segoe UI", sans-serif',
        narrationFontSize: 14,
        speakerFontSize: 11,
        choiceFontSize: 14
      },

      transitions: {
        defaultTransition: 'fade',
        defaultDurationMs: 200,
        enterSequence: 'staggered',
        staggerDelayMs: 250
      },

      knotTypeOverrides: {}
    };
  }

  function createTextAdventurePreset() {
    return {
      version: 1,
      preset: 'text-adventure',
      name: 'Text Adventure',
      description: 'Terminal-style layout focused on text. Large narration area, simple choices below.',
      canvas: { width: 1280, height: 720 },

      narration: {
        rect: { x: 8, y: 3, w: 84, h: 62 },
        style: {
          backgroundColor: 'rgba(6, 6, 16, 0.75)',
          borderRadius: 4,
          fontSize: 16,
          color: '#c8d8c8',
          padding: 24,
          fontFamily: '"Fira Code", "Cascadia Code", "Courier New", monospace',
          lineHeight: '1.8',
          border: '1px solid rgba(80, 200, 120, 0.15)'
        },
        binding: { source: 'passage', paragraphRange: [0, -1] },
        zIndex: 10,
        props: { autoScroll: true }
      },

      speaker: {
        show: true,
        rect: { x: 8, y: 0, w: 25, h: 3 },
        style: {
          backgroundColor: 'transparent',
          borderRadius: 0,
          fontSize: 11,
          fontWeight: '600',
          color: '#50C878',
          padding: 2,
          fontFamily: '"Fira Code", "Courier New", monospace',
          textTransform: 'uppercase',
          letterSpacing: '1px'
        },
        zIndex: 11
      },

      characters: {
        layout: 'single-speaker',
        maxSlots: 0,
        positions: []
      },

      choices: {
        rect: { x: 8, y: 68, w: 84, h: 29 },
        style: { fontSize: 15, color: '#50C878' },
        layout: 'vertical',
        buttonStyle: {
          backgroundColor: 'rgba(6, 6, 16, 0.7)',
          borderRadius: 2,
          border: '1px solid rgba(80, 200, 120, 0.3)',
          padding: 10,
          fontFamily: '"Fira Code", "Courier New", monospace'
        },
        mode: 'buttons',
        zIndex: 20
      },

      background: {
        fallbackColor: '#080818',
        locationMap: {},
        fit: 'cover'
      },

      typography: {
        fontFamily: '"Fira Code", "Cascadia Code", "Courier New", monospace',
        narrationFontSize: 16,
        speakerFontSize: 11,
        choiceFontSize: 15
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
        rect: { x: 3, y: 78, w: 94, h: 20 },
        style: {
          backgroundColor: 'rgba(0, 0, 0, 0.82)',
          borderRadius: 0,
          fontSize: 15,
          color: '#f0f0f0',
          padding: 14,
          fontFamily: '"Segoe UI", sans-serif',
          lineHeight: '1.6',
          backdropFilter: 'blur(6px)'
        },
        binding: { source: 'passage', paragraphRange: [0, -1] },
        zIndex: 10,
        props: { autoScroll: true }
      },

      speaker: {
        show: true,
        rect: { x: 3, y: 73, w: 18, h: 5 },
        style: {
          backgroundColor: 'rgba(0, 0, 0, 0.7)',
          borderRadius: 3,
          fontSize: 12,
          fontWeight: '600',
          color: '#FFD700',
          padding: 4,
          fontFamily: '"Segoe UI", sans-serif'
        },
        zIndex: 11
      },

      characters: {
        layout: 'single-speaker',
        maxSlots: 1,
        positions: [
          { rect: { x: 38, y: 12, w: 24, h: 60 }, flipX: false }
        ]
      },

      choices: {
        rect: { x: 8, y: 8, w: 84, h: 62 },
        style: { fontSize: 13, color: '#e0e8f0' },
        layout: 'vertical',
        buttonStyle: {
          backgroundColor: 'rgba(74, 144, 217, 0.12)',
          borderRadius: 4,
          border: '1px dashed rgba(74, 144, 217, 0.35)',
          padding: 8
        },
        mode: 'hotspots',
        zIndex: 15
      },

      background: {
        fallbackColor: '#141422',
        locationMap: {},
        fit: 'cover'
      },

      typography: {
        fontFamily: '"Segoe UI", sans-serif',
        narrationFontSize: 15,
        speakerFontSize: 12,
        choiceFontSize: 13
      },

      transitions: {
        defaultTransition: 'fade',
        defaultDurationMs: 350,
        enterSequence: 'staggered',
        staggerDelayMs: 120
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
        rect: { x: 12, y: 35, w: 76, h: 28 },
        style: {
          backgroundColor: 'transparent',
          borderRadius: 0,
          fontSize: 21,
          color: '#ffffff',
          padding: 24,
          fontFamily: '"Playfair Display", "Georgia", serif',
          textAlign: 'center',
          lineHeight: '1.8',
          textShadow: '0 1px 4px rgba(0,0,0,0.6), 0 4px 16px rgba(0,0,0,0.4)',
          letterSpacing: '0.3px'
        },
        binding: { source: 'passage', paragraphRange: [0, -1] },
        zIndex: 10,
        props: { autoScroll: false }
      },

      speaker: {
        show: false,
        rect: { x: 30, y: 30, w: 40, h: 5 },
        style: {
          backgroundColor: 'transparent',
          borderRadius: 0,
          fontSize: 13,
          fontWeight: '600',
          color: '#FFD700',
          padding: 2,
          fontFamily: '"Segoe UI", sans-serif',
          textAlign: 'center',
          textTransform: 'uppercase',
          letterSpacing: '2px',
          textShadow: '0 1px 4px rgba(0,0,0,0.6)'
        },
        zIndex: 11
      },

      characters: {
        layout: 'single-speaker',
        maxSlots: 1,
        positions: [
          { rect: { x: 33, y: 3, w: 34, h: 30 }, flipX: false }
        ]
      },

      choices: {
        rect: { x: 22, y: 65, w: 56, h: 32 },
        style: { fontSize: 17, color: '#ffffff' },
        layout: 'vertical',
        buttonStyle: {
          backgroundColor: 'rgba(255, 255, 255, 0.06)',
          borderRadius: 2,
          border: '1px solid rgba(255, 255, 255, 0.2)',
          padding: 16,
          textAlign: 'center',
          backdropFilter: 'blur(4px)',
          letterSpacing: '0.5px'
        },
        mode: 'buttons',
        zIndex: 20
      },

      background: {
        fallbackColor: '#000000',
        locationMap: {},
        fit: 'cover'
      },

      typography: {
        fontFamily: '"Playfair Display", "Georgia", serif',
        narrationFontSize: 21,
        speakerFontSize: 13,
        choiceFontSize: 17
      },

      transitions: {
        defaultTransition: 'fade',
        defaultDurationMs: 600,
        enterSequence: 'staggered',
        staggerDelayMs: 350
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
