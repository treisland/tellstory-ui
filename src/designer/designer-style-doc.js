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

      knotTypeOverrides: {},

      zones: [
        { name: 'Bottom Bar', rect: { x: 0, y: 63, w: 100, h: 37 }, layout: { direction: 'column', gap: 1, align: 'stretch' }, contains: ['speaker', 'narration'] },
        { name: 'Characters', rect: { x: 0, y: 0, w: 100, h: 63 }, layout: { direction: 'row', gap: 0, align: 'flex-end' }, contains: ['sprite'] }
      ]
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

      knotTypeOverrides: {},

      zones: [
        { name: 'Panels', rect: { x: 0, y: 0, w: 100, h: 72 }, layout: { direction: 'row', gap: 1.5, align: 'stretch', wrap: true }, contains: ['speech-bubble', 'frame'] },
        { name: 'Choices', rect: { x: 15, y: 74, w: 70, h: 24 }, layout: { direction: 'row', gap: 1, align: 'stretch' }, contains: ['choices'] }
      ]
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

      knotTypeOverrides: {},

      zones: [
        { name: 'Main', rect: { x: 5, y: 2, w: 90, h: 96 }, layout: { direction: 'column', gap: 2, align: 'stretch' }, contains: ['narration', 'choices'] }
      ]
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

      knotTypeOverrides: {},

      zones: [
        { name: 'HUD', rect: { x: 0, y: 73, w: 100, h: 27 }, layout: { direction: 'column', gap: 1, align: 'stretch' }, contains: ['speaker', 'narration'] },
        { name: 'Scene', rect: { x: 0, y: 0, w: 100, h: 73 }, layout: { direction: 'row', gap: 0, align: 'center' }, contains: ['sprite', 'hotspot'] }
      ]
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

      knotTypeOverrides: {},

      zones: [
        { name: 'Center Stage', rect: { x: 10, y: 5, w: 80, h: 55 }, layout: { direction: 'column', gap: 2, align: 'center' }, contains: ['sprite', 'narration'] },
        { name: 'Lower', rect: { x: 20, y: 65, w: 60, h: 32 }, layout: { direction: 'column', gap: 1, align: 'stretch' }, contains: ['choices'] }
      ]
    };
  }

  // ── Comic Panel Layouts ─────────────────────────────────

  var COMIC_LAYOUTS = {
    '2x2-grid': {
      name: '2×2 Grid',
      description: '4 equal panels in a grid',
      panels: function (n) {
        var rects = [];
        var cols = 2, rows = 2;
        var g = 1.5;
        var pw = (96 - g) / cols;
        var ph = (70 - g) / rows;
        for (var r = 0; r < rows; r++) {
          for (var c = 0; c < cols; c++) {
            rects.push({ x: 2 + c * (pw + g), y: 2 + r * (ph + g), w: pw, h: ph });
          }
        }
        return rects;
      },
      choiceRect: { x: 15, y: 74, w: 70, h: 24 }
    },
    '3-strip': {
      name: '3-Panel Strip',
      description: '3 horizontal panels in a row',
      panels: function (n) {
        var rects = [];
        var g = 1.5;
        var pw = (96 - g * 2) / 3;
        for (var c = 0; c < 3; c++) {
          rects.push({ x: 2 + c * (pw + g), y: 2, w: pw, h: 68 });
        }
        return rects;
      },
      choiceRect: { x: 15, y: 74, w: 70, h: 24 }
    },
    'splash-page': {
      name: 'Splash Page',
      description: 'One large panel with narration bar below',
      panels: function (n) {
        return [{ x: 2, y: 2, w: 96, h: 68 }];
      },
      choiceRect: { x: 20, y: 74, w: 60, h: 24 }
    },
    '2-tall': {
      name: '2 Tall Panels',
      description: 'Two tall vertical panels side by side',
      panels: function (n) {
        var g = 1.5;
        var pw = (96 - g) / 2;
        return [
          { x: 2, y: 2, w: pw, h: 68 },
          { x: 2 + pw + g, y: 2, w: pw, h: 68 }
        ];
      },
      choiceRect: { x: 15, y: 74, w: 70, h: 24 }
    },
    'l-shape': {
      name: 'L-Shape',
      description: 'One large panel + 2 small stacked beside it',
      panels: function (n) {
        var g = 1.5;
        return [
          { x: 2, y: 2, w: 62, h: 68 },
          { x: 66, y: 2, w: 32, h: 33 },
          { x: 66, y: 37, w: 32, h: 33 }
        ];
      },
      choiceRect: { x: 15, y: 74, w: 70, h: 24 }
    },
    'top-wide': {
      name: 'Top Wide',
      description: 'Wide panel on top, 2-3 small below',
      panels: function (n) {
        var g = 1.5;
        var bottomCount = Math.min(Math.max(n - 1, 2), 3);
        var bw = (96 - g * (bottomCount - 1)) / bottomCount;
        var rects = [{ x: 2, y: 2, w: 96, h: 38 }];
        for (var c = 0; c < bottomCount; c++) {
          rects.push({ x: 2 + c * (bw + g), y: 42, w: bw, h: 28 });
        }
        return rects;
      },
      choiceRect: { x: 15, y: 74, w: 70, h: 24 }
    }
  };

  // ── Frame Layouts (general purpose) ──────────────────────

  var FRAME_LAYOUTS = {
    'single': {
      name: 'Single Frame',
      description: 'One full-width frame',
      icon: '&#9632;',
      frames: function () {
        return [{ x: 2, y: 2, w: 96, h: 96 }];
      }
    },
    'split-h': {
      name: 'Split Horizontal',
      description: 'Two frames side by side',
      icon: '&#9646;&#9646;',
      frames: function () {
        return [
          { x: 2, y: 2, w: 47, h: 96 },
          { x: 51, y: 2, w: 47, h: 96 }
        ];
      }
    },
    'split-v': {
      name: 'Split Vertical',
      description: 'Two frames stacked',
      icon: '&#9644;<br>&#9644;',
      frames: function () {
        return [
          { x: 2, y: 2, w: 96, h: 47 },
          { x: 2, y: 51, w: 96, h: 47 }
        ];
      }
    },
    'grid-2x2': {
      name: '2×2 Grid',
      description: 'Four equal frames',
      icon: '&#9638;&#9638;<br>&#9638;&#9638;',
      frames: function () {
        return [
          { x: 2, y: 2, w: 47, h: 47 },
          { x: 51, y: 2, w: 47, h: 47 },
          { x: 2, y: 51, w: 47, h: 47 },
          { x: 51, y: 51, w: 47, h: 47 }
        ];
      }
    },
    'grid-3col': {
      name: '3 Columns',
      description: 'Three equal columns',
      icon: '&#9646;&#9646;&#9646;',
      frames: function () {
        return [
          { x: 2, y: 2, w: 31, h: 96 },
          { x: 35, y: 2, w: 31, h: 96 },
          { x: 68, y: 2, w: 30, h: 96 }
        ];
      }
    },
    'hero-2': {
      name: 'Hero + 2',
      description: 'Large frame with 2 small below',
      icon: '&#9632;<br>&#9638;&#9638;',
      frames: function () {
        return [
          { x: 2, y: 2, w: 96, h: 60 },
          { x: 2, y: 64, w: 47, h: 34 },
          { x: 51, y: 64, w: 47, h: 34 }
        ];
      }
    },
    'hero-3': {
      name: 'Hero + 3',
      description: 'Large frame with 3 small below',
      icon: '&#9632;<br>&#9638;&#9638;&#9638;',
      frames: function () {
        return [
          { x: 2, y: 2, w: 96, h: 60 },
          { x: 2, y: 64, w: 31, h: 34 },
          { x: 35, y: 64, w: 31, h: 34 },
          { x: 68, y: 64, w: 30, h: 34 }
        ];
      }
    },
    'sidebar': {
      name: 'Sidebar',
      description: 'Large frame + narrow side column',
      icon: '&#9632;&#9646;',
      frames: function () {
        return [
          { x: 2, y: 2, w: 65, h: 96 },
          { x: 69, y: 2, w: 29, h: 47 },
          { x: 69, y: 51, w: 29, h: 47 }
        ];
      }
    },
    'portrait-row': {
      name: 'Portrait Row',
      description: 'Row of circular portrait frames',
      icon: '&#9679;&#9679;&#9679;',
      frames: function () {
        var count = 4;
        var size = 18;
        var gap = (96 - count * size) / (count + 1);
        var rects = [];
        for (var i = 0; i < count; i++) {
          rects.push({
            x: 2 + gap + i * (size + gap),
            y: 50 - size / 2,
            w: size,
            h: size,
            maskShape: 'circle'
          });
        }
        return rects;
      }
    },
    'filmstrip': {
      name: 'Filmstrip',
      description: '5 small frames in a horizontal strip',
      icon: '&#127902;',
      frames: function () {
        var count = 5;
        var g = 1.2;
        var fw = (96 - g * (count - 1)) / count;
        var rects = [];
        for (var i = 0; i < count; i++) {
          rects.push({ x: 2 + i * (fw + g), y: 25, w: fw, h: 50 });
        }
        return rects;
      }
    }
  };

  function getFrameLayoutList() {
    return Object.keys(FRAME_LAYOUTS).map(function (id) {
      var l = FRAME_LAYOUTS[id];
      return { id: id, name: l.name, description: l.description, icon: l.icon };
    });
  }

  function getFrameLayout(layoutId) {
    return FRAME_LAYOUTS[layoutId] || null;
  }

  function getComicLayoutList() {
    return Object.keys(COMIC_LAYOUTS).map(function (id) {
      return { id: id, name: COMIC_LAYOUTS[id].name, description: COMIC_LAYOUTS[id].description };
    });
  }

  function getComicLayout(layoutId) {
    return COMIC_LAYOUTS[layoutId] || COMIC_LAYOUTS['2x2-grid'];
  }

  // Auto-select layout based on paragraph count
  function autoSelectComicLayout(paragraphCount) {
    if (paragraphCount <= 1) return 'splash-page';
    if (paragraphCount === 2) return '2-tall';
    if (paragraphCount === 3) return '3-strip';
    if (paragraphCount <= 4) return '2x2-grid';
    if (paragraphCount <= 5) return 'top-wide';
    return '2x2-grid';
  }

  // ── Theme Colors ──────────────────────────────────────────

  var THEME_COLORS = {
    'default': {
      name: 'Default',
      description: 'Style preset default colors',
      colors: null // null = don't override, use preset as-is
    },
    'midnight': {
      name: 'Midnight',
      description: 'Deep blue-black tones',
      colors: {
        background: '#080c18',
        narrationBg: 'rgba(20, 30, 60, 0.92)',
        narrationText: '#c8d0e0',
        speakerBg: 'rgba(60, 100, 180, 0.9)',
        speakerText: '#ffffff',
        choiceBg: 'rgba(25, 40, 75, 0.9)',
        choiceText: '#c8d0e0',
        choiceBorder: '1px solid rgba(60, 100, 180, 0.4)',
        accent: '#3c64b4'
      }
    },
    'parchment': {
      name: 'Parchment',
      description: 'Warm paper tones',
      colors: {
        background: '#d8ccb0',
        narrationBg: 'rgba(245, 237, 214, 0.96)',
        narrationText: '#3b2f1e',
        speakerBg: 'rgba(120, 80, 40, 0.9)',
        speakerText: '#f5edd6',
        choiceBg: 'rgba(235, 225, 200, 0.95)',
        choiceText: '#3b2f1e',
        choiceBorder: '1px solid rgba(120, 80, 40, 0.35)',
        accent: '#8b5e3c'
      }
    },
    'neon': {
      name: 'Neon',
      description: 'Cyberpunk neon glow',
      colors: {
        background: '#08001a',
        narrationBg: 'rgba(30, 10, 50, 0.92)',
        narrationText: '#e0d0ff',
        speakerBg: 'rgba(180, 0, 255, 0.85)',
        speakerText: '#ffffff',
        choiceBg: 'rgba(40, 15, 65, 0.9)',
        choiceText: '#e0d0ff',
        choiceBorder: '1px solid rgba(0, 255, 200, 0.45)',
        accent: '#b400ff'
      }
    },
    'blood': {
      name: 'Crimson',
      description: 'Dark red horror tones',
      colors: {
        background: '#0e0505',
        narrationBg: 'rgba(45, 15, 15, 0.92)',
        narrationText: '#d4b8b8',
        speakerBg: 'rgba(160, 30, 30, 0.9)',
        speakerText: '#ffffff',
        choiceBg: 'rgba(55, 18, 18, 0.9)',
        choiceText: '#d4b8b8',
        choiceBorder: '1px solid rgba(160, 30, 30, 0.45)',
        accent: '#a01e1e'
      }
    },
    'forest': {
      name: 'Forest',
      description: 'Natural greens and earth tones',
      colors: {
        background: '#060e05',
        narrationBg: 'rgba(18, 35, 15, 0.92)',
        narrationText: '#c8d8c0',
        speakerBg: 'rgba(60, 120, 40, 0.9)',
        speakerText: '#ffffff',
        choiceBg: 'rgba(22, 42, 18, 0.9)',
        choiceText: '#c8d8c0',
        choiceBorder: '1px solid rgba(60, 120, 40, 0.4)',
        accent: '#3c7828'
      }
    },
    'clean-light': {
      name: 'Clean Light',
      description: 'Bright, modern light UI',
      colors: {
        background: '#f0f2f5',
        narrationBg: 'rgba(255, 255, 255, 0.95)',
        narrationText: '#1a1a2e',
        speakerBg: 'rgba(74, 144, 217, 0.9)',
        speakerText: '#ffffff',
        choiceBg: 'rgba(240, 242, 248, 0.95)',
        choiceText: '#1a1a2e',
        choiceBorder: '1px solid rgba(74, 144, 217, 0.3)',
        accent: '#4a90d9'
      }
    }
  };

  function getThemeColorList() {
    return Object.keys(THEME_COLORS).map(function (id) {
      return { id: id, name: THEME_COLORS[id].name, description: THEME_COLORS[id].description };
    });
  }

  function applyThemeColors(styleDoc, themeId) {
    var theme = THEME_COLORS[themeId];
    if (!theme || !theme.colors) return styleDoc; // 'default' = no change

    var c = theme.colors;
    var doc = JSON.parse(JSON.stringify(styleDoc));

    doc.background.fallbackColor = c.background;
    doc.narration.style.backgroundColor = c.narrationBg;
    doc.narration.style.color = c.narrationText;
    if (doc.speaker) {
      doc.speaker.style.backgroundColor = c.speakerBg;
      doc.speaker.style.color = c.speakerText;
    }
    if (doc.choices) {
      doc.choices.style.color = c.choiceText;
      doc.choices.buttonStyle.backgroundColor = c.choiceBg;
      doc.choices.buttonStyle.border = c.choiceBorder;
    }
    doc.activeTheme = themeId;
    return doc;
  }

  // ── Style Layout Variations ─────────────────────────────
  // Each style can have multiple zone arrangements.
  // Re-layout moves existing widgets into new zone positions without
  // deleting content widgets — only zones are replaced.

  var STYLE_LAYOUTS = {
    'visual-novel': {
      'standard': {
        name: 'Standard',
        description: 'Bottom bar narration, side characters',
        zones: [
          { name: 'Bottom Bar', rect: { x: 0, y: 63, w: 100, h: 37 }, layout: { direction: 'column', gap: 1, align: 'stretch' }, contains: ['speaker', 'narration'] },
          { name: 'Characters', rect: { x: 0, y: 0, w: 100, h: 63 }, layout: { direction: 'row', gap: 0, align: 'flex-end' }, contains: ['sprite'] }
        ]
      },
      'top-bar': {
        name: 'Top Bar',
        description: 'Top narration bar, characters below',
        zones: [
          { name: 'Top Bar', rect: { x: 0, y: 0, w: 100, h: 35 }, layout: { direction: 'column', gap: 1, align: 'stretch' }, contains: ['speaker', 'narration'] },
          { name: 'Characters', rect: { x: 0, y: 35, w: 100, h: 65 }, layout: { direction: 'row', gap: 0, align: 'flex-end' }, contains: ['sprite'] }
        ]
      },
      'split-screen': {
        name: 'Split Screen',
        description: 'Left text, right character',
        zones: [
          { name: 'Text Panel', rect: { x: 0, y: 0, w: 45, h: 100 }, layout: { direction: 'column', gap: 2, align: 'stretch' }, contains: ['speaker', 'narration', 'choices'] },
          { name: 'Character Panel', rect: { x: 45, y: 0, w: 55, h: 100 }, layout: { direction: 'row', gap: 0, align: 'center' }, contains: ['sprite'] }
        ]
      },
      'centered': {
        name: 'Centered',
        description: 'Center narration overlay, no side characters',
        zones: [
          { name: 'Center Text', rect: { x: 15, y: 25, w: 70, h: 50 }, layout: { direction: 'column', gap: 2, align: 'center' }, contains: ['speaker', 'narration'] },
          { name: 'Bottom Choices', rect: { x: 15, y: 78, w: 70, h: 20 }, layout: { direction: 'column', gap: 1, align: 'stretch' }, contains: ['choices'] }
        ]
      }
    },
    'text-adventure': {
      'standard': {
        name: 'Standard',
        description: 'Full-height text column',
        zones: [
          { name: 'Main', rect: { x: 5, y: 2, w: 90, h: 96 }, layout: { direction: 'column', gap: 2, align: 'stretch' }, contains: ['narration', 'choices'] }
        ]
      },
      'split': {
        name: 'Split View',
        description: 'Narration left, choices right',
        zones: [
          { name: 'Story', rect: { x: 2, y: 2, w: 60, h: 96 }, layout: { direction: 'column', gap: 2, align: 'stretch' }, contains: ['speaker', 'narration'] },
          { name: 'Actions', rect: { x: 64, y: 2, w: 34, h: 96 }, layout: { direction: 'column', gap: 1, align: 'stretch' }, contains: ['choices'] }
        ]
      },
      'compact': {
        name: 'Compact',
        description: 'Tight centered column',
        zones: [
          { name: 'Main', rect: { x: 15, y: 5, w: 70, h: 90 }, layout: { direction: 'column', gap: 2, align: 'stretch' }, contains: ['speaker', 'narration', 'choices'] }
        ]
      }
    },
    'point-and-click': {
      'standard': {
        name: 'Standard',
        description: 'Bottom HUD, full scene above',
        zones: [
          { name: 'HUD', rect: { x: 0, y: 73, w: 100, h: 27 }, layout: { direction: 'column', gap: 1, align: 'stretch' }, contains: ['speaker', 'narration'] },
          { name: 'Scene', rect: { x: 0, y: 0, w: 100, h: 73 }, layout: { direction: 'row', gap: 0, align: 'center' }, contains: ['sprite', 'hotspot'] }
        ]
      },
      'sidebar': {
        name: 'Sidebar',
        description: 'Right sidebar HUD, wide scene',
        zones: [
          { name: 'HUD', rect: { x: 72, y: 0, w: 28, h: 100 }, layout: { direction: 'column', gap: 2, align: 'stretch' }, contains: ['speaker', 'narration', 'choices'] },
          { name: 'Scene', rect: { x: 0, y: 0, w: 70, h: 100 }, layout: { direction: 'row', gap: 0, align: 'center' }, contains: ['sprite', 'hotspot'] }
        ]
      },
      'minimal': {
        name: 'Minimal HUD',
        description: 'Slim bottom bar, maximum scene area',
        zones: [
          { name: 'HUD', rect: { x: 10, y: 85, w: 80, h: 14 }, layout: { direction: 'column', gap: 0, align: 'stretch' }, contains: ['narration'] },
          { name: 'Scene', rect: { x: 0, y: 0, w: 100, h: 84 }, layout: { direction: 'row', gap: 0, align: 'center' }, contains: ['sprite', 'hotspot'] }
        ]
      }
    },
    'cinematic': {
      'standard': {
        name: 'Standard',
        description: 'Center stage overlay, lower choices',
        zones: [
          { name: 'Center Stage', rect: { x: 10, y: 5, w: 80, h: 55 }, layout: { direction: 'column', gap: 2, align: 'center' }, contains: ['sprite', 'narration'] },
          { name: 'Lower', rect: { x: 20, y: 65, w: 60, h: 32 }, layout: { direction: 'column', gap: 1, align: 'stretch' }, contains: ['choices'] }
        ]
      },
      'letterbox': {
        name: 'Letterbox',
        description: 'Widescreen letterbox with bottom text',
        zones: [
          { name: 'Stage', rect: { x: 0, y: 10, w: 100, h: 55 }, layout: { direction: 'column', gap: 2, align: 'center' }, contains: ['sprite'] },
          { name: 'Lower Bar', rect: { x: 5, y: 70, w: 90, h: 28 }, layout: { direction: 'column', gap: 2, align: 'center' }, contains: ['narration', 'choices'] }
        ]
      },
      'full-overlay': {
        name: 'Full Overlay',
        description: 'Full-screen text overlay, dramatic feel',
        zones: [
          { name: 'Overlay', rect: { x: 0, y: 0, w: 100, h: 100 }, layout: { direction: 'column', gap: 3, align: 'center' }, contains: ['speaker', 'narration', 'choices', 'sprite'] }
        ]
      }
    },
    'comic': {
      'standard': {
        name: 'Standard',
        description: 'Panel grid with choices below',
        zones: [
          { name: 'Panels', rect: { x: 0, y: 0, w: 100, h: 72 }, layout: { direction: 'row', gap: 1.5, align: 'stretch', wrap: true }, contains: ['speech-bubble', 'frame'] },
          { name: 'Choices', rect: { x: 15, y: 74, w: 70, h: 24 }, layout: { direction: 'row', gap: 1, align: 'stretch' }, contains: ['choices'] }
        ]
      },
      'vertical': {
        name: 'Vertical Scroll',
        description: 'Full-width panels stacked vertically',
        zones: [
          { name: 'Panels', rect: { x: 2, y: 2, w: 96, h: 96 }, layout: { direction: 'column', gap: 2, align: 'stretch' }, contains: ['speech-bubble', 'frame', 'choices'] }
        ]
      },
      'storyboard': {
        name: 'Storyboard',
        description: 'Filmstrip-style horizontal panels',
        zones: [
          { name: 'Panels', rect: { x: 0, y: 10, w: 100, h: 60 }, layout: { direction: 'row', gap: 1, align: 'stretch' }, contains: ['speech-bubble', 'frame'] },
          { name: 'Narration', rect: { x: 5, y: 72, w: 60, h: 26 }, layout: { direction: 'column', gap: 1, align: 'stretch' }, contains: ['narration'] },
          { name: 'Choices', rect: { x: 68, y: 72, w: 30, h: 26 }, layout: { direction: 'column', gap: 1, align: 'stretch' }, contains: ['choices'] }
        ]
      }
    }
  };

  function getStyleLayoutList(presetId) {
    var layouts = STYLE_LAYOUTS[presetId];
    if (!layouts) return [];
    return Object.keys(layouts).map(function (id) {
      return { id: id, name: layouts[id].name, description: layouts[id].description };
    });
  }

  function getStyleLayout(presetId, layoutId) {
    var layouts = STYLE_LAYOUTS[presetId];
    if (!layouts) return null;
    return layouts[layoutId] || null;
  }

  // ── Presets Registry ─────────────────────────────────────

  function createBlankPreset() {
    return {
      version: 1,
      preset: 'blank',
      name: 'Blank Canvas',
      description: 'Empty canvas — build your scene from scratch using the narrative shelf.',
      canvas: { width: 1280, height: 720 },

      narration: null,
      speaker: { show: false },
      characters: { layout: 'none', maxSlots: 0, positions: [] },
      choices: null,

      background: {
        fallbackColor: '#0e0e1a',
        locationMap: {},
        fit: 'cover'
      },

      typography: {
        fontFamily: '"Libre Franklin", "Segoe UI", sans-serif',
        narrationFontSize: 16,
        speakerFontSize: 13,
        choiceFontSize: 14
      },

      transitions: {
        defaultTransition: 'none',
        defaultDurationMs: 0,
        enterSequence: 'simultaneous',
        staggerDelayMs: 0
      },

      knotTypeOverrides: {},
      zones: []
    };
  }

  var PRESETS = {
    'blank': createBlankPreset,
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
    getLocationMapping: getLocationMapping,
    // Comic layouts
    COMIC_LAYOUTS: COMIC_LAYOUTS,
    getComicLayoutList: getComicLayoutList,
    getComicLayout: getComicLayout,
    autoSelectComicLayout: autoSelectComicLayout,
    // Frame layouts
    FRAME_LAYOUTS: FRAME_LAYOUTS,
    getFrameLayoutList: getFrameLayoutList,
    getFrameLayout: getFrameLayout,
    // Zones from style doc
    getPresetZones: function (presetId) {
      var preset = createPreset(presetId);
      return preset.zones || [];
    },
    // Theme colors
    THEME_COLORS: THEME_COLORS,
    getThemeColorList: getThemeColorList,
    applyThemeColors: applyThemeColors,
    // Style layout variations
    STYLE_LAYOUTS: STYLE_LAYOUTS,
    getStyleLayoutList: getStyleLayoutList,
    getStyleLayout: getStyleLayout
  };

  console.log('[TellStory] designer-style-doc.js loaded');
})();
