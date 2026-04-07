/* ============================================================
   TellStory Designer — Design Ideas
   Generates layout variations for a knot based on content shape.
   Each idea is a scene generated from modified style rules.
   Exposes: window.designerIdeas
   ============================================================ */
(function () {
  'use strict';

  var state = window.TSCore.state;

  // ── Content Shape Classification ─────────────────────────

  function classifyContent(knotName) {
    var pd = state.parsedData;
    if (!pd || !pd.knots || !pd.knots[knotName]) return { shape: 'balanced', meta: {}, ink: {} };

    var knot = pd.knots[knotName];
    var meta = {
      type: knot.type || 'plot',
      character: TSCore.getKnotMeta(knot, 'CHARACTER') || null,
      mood: TSCore.getEffectiveKnotMeta(knot, 'MOOD', pd) || null,
      location: TSCore.getEffectiveKnotMeta(knot, 'LOCATION', pd) || null
    };

    var ink = window.designerSceneGen
      ? { paragraphCount: 0, choiceCount: 0, characters: [] }
      : { paragraphCount: 2, choiceCount: 2, characters: [] };

    if (window.designerSceneGen && window.designerSceneGen.estimateInkContent) {
      ink = window.designerSceneGen.estimateInkContent(knot);
    } else {
      // Fallback: count from parsed content
      var content = knot.content || [];
      var pCount = 0;
      for (var i = 0; i < content.length; i++) {
        var line = (typeof content[i] === 'string' ? content[i] : '').trim();
        if (line && line.charAt(0) !== '~' && line.charAt(0) !== '{' &&
            line.charAt(0) !== '#' && line.charAt(0) !== '*' && line.charAt(0) !== '+' &&
            line.indexOf('->') !== 0 && line.indexOf('//') !== 0) {
          pCount++;
        }
      }
      ink = { paragraphCount: pCount, choiceCount: (knot.choices || []).length, characters: [] };
    }

    var shape = 'balanced';
    if (meta.character) shape = 'dialogue';
    else if (ink.choiceCount > ink.paragraphCount && ink.choiceCount > 2) shape = 'choice-heavy';
    else if (ink.paragraphCount > 3 && ink.choiceCount <= 2) shape = 'narration-heavy';
    else if (ink.paragraphCount <= 1) shape = 'minimal';

    return { shape: shape, meta: meta, ink: ink };
  }

  // ── Recipe Definitions ───────────────────────────────────
  // Each recipe is a partial rule override. Keys match the style doc
  // structure: narration, speaker, characters, choices, zones, background.

  var RECIPES = {
    'bottom-bar': {
      name: 'Bottom Bar',
      description: 'Classic narration bar at the bottom',
      narration: { rect: { x: 5, y: 72, w: 90, h: 25 } },
      choices: { rect: { x: 20, y: 25, w: 60, h: 45 }, layout: 'vertical' },
      characters: { maxSlots: 2, positions: [
        { rect: { x: 3, y: 10, w: 22, h: 60 }, flipX: false },
        { rect: { x: 75, y: 10, w: 22, h: 60 }, flipX: true }
      ]},
      zones: [
        { name: 'Stage', rect: { x: 0, y: 0, w: 100, h: 72 }, layout: { direction: 'row', gap: 2, align: 'flex-end' }, contains: ['sprite', 'image', 'frame'] },
        { name: 'Dialogue', rect: { x: 0, y: 72, w: 100, h: 28 }, layout: { direction: 'column', gap: 1, align: 'stretch' }, contains: ['speaker', 'narration', 'choices'] }
      ]
    },

    'top-bar': {
      name: 'Top Bar',
      description: 'Narration at the top, stage below',
      narration: { rect: { x: 5, y: 3, w: 90, h: 25 } },
      choices: { rect: { x: 20, y: 75, w: 60, h: 22 }, layout: 'vertical' },
      characters: { maxSlots: 2, positions: [
        { rect: { x: 5, y: 30, w: 22, h: 60 }, flipX: false },
        { rect: { x: 73, y: 30, w: 22, h: 60 }, flipX: true }
      ]},
      zones: [
        { name: 'Narration', rect: { x: 0, y: 0, w: 100, h: 28 }, layout: { direction: 'column', gap: 1, align: 'stretch' }, contains: ['speaker', 'narration'] },
        { name: 'Stage', rect: { x: 0, y: 28, w: 100, h: 72 }, layout: { direction: 'column', gap: 2, align: 'center' }, contains: ['sprite', 'choices', 'image'] }
      ]
    },

    'split-left': {
      name: 'Split — Text Left',
      description: 'Text on the left, visuals on the right',
      narration: { rect: { x: 3, y: 10, w: 42, h: 60 } },
      choices: { rect: { x: 3, y: 72, w: 42, h: 25 }, layout: 'vertical' },
      characters: { maxSlots: 1, positions: [
        { rect: { x: 55, y: 10, w: 40, h: 80 }, flipX: false }
      ]},
      zones: [
        { name: 'Text', rect: { x: 0, y: 0, w: 48, h: 100 }, layout: { direction: 'column', gap: 2, align: 'stretch' }, contains: ['speaker', 'narration', 'choices'] },
        { name: 'Visual', rect: { x: 48, y: 0, w: 52, h: 100 }, layout: { direction: 'column', gap: 0, align: 'center' }, contains: ['sprite', 'image', 'frame'] }
      ]
    },

    'split-right': {
      name: 'Split — Text Right',
      description: 'Visuals on the left, text on the right',
      narration: { rect: { x: 55, y: 10, w: 42, h: 60 } },
      choices: { rect: { x: 55, y: 72, w: 42, h: 25 }, layout: 'vertical' },
      characters: { maxSlots: 1, positions: [
        { rect: { x: 5, y: 10, w: 40, h: 80 }, flipX: false }
      ]},
      zones: [
        { name: 'Visual', rect: { x: 0, y: 0, w: 52, h: 100 }, layout: { direction: 'column', gap: 0, align: 'center' }, contains: ['sprite', 'image', 'frame'] },
        { name: 'Text', rect: { x: 52, y: 0, w: 48, h: 100 }, layout: { direction: 'column', gap: 2, align: 'stretch' }, contains: ['speaker', 'narration', 'choices'] }
      ]
    },

    'center-overlay': {
      name: 'Center Overlay',
      description: 'Narration centered over the scene',
      narration: { rect: { x: 15, y: 30, w: 70, h: 35 } },
      choices: { rect: { x: 20, y: 68, w: 60, h: 28 }, layout: 'vertical' },
      characters: { maxSlots: 0, positions: [] },
      zones: [
        { name: 'Main', rect: { x: 0, y: 0, w: 100, h: 100 }, layout: { direction: 'column', gap: 2, align: 'center' }, contains: ['narration', 'choices', 'speaker'] }
      ]
    },

    'fullscreen-text': {
      name: 'Full Screen Text',
      description: 'Large narration area, minimal UI',
      narration: { rect: { x: 10, y: 10, w: 80, h: 65 } },
      choices: { rect: { x: 15, y: 78, w: 70, h: 18 }, layout: 'vertical' },
      characters: { maxSlots: 0, positions: [] },
      speaker: { show: false },
      zones: [
        { name: 'Content', rect: { x: 5, y: 5, w: 90, h: 90 }, layout: { direction: 'column', gap: 3, align: 'stretch' }, contains: ['narration', 'choices'] }
      ]
    },

    'choices-grid': {
      name: 'Choice Grid',
      description: 'Prominent choice buttons in a grid',
      narration: { rect: { x: 10, y: 5, w: 80, h: 25 } },
      choices: { rect: { x: 5, y: 35, w: 90, h: 60 }, layout: 'horizontal' },
      characters: { maxSlots: 0, positions: [] },
      zones: [
        { name: 'Narration', rect: { x: 0, y: 0, w: 100, h: 32 }, layout: { direction: 'column', gap: 1, align: 'center' }, contains: ['speaker', 'narration'] },
        { name: 'Choices', rect: { x: 0, y: 32, w: 100, h: 68 }, layout: { direction: 'row', gap: 2, align: 'stretch', wrap: true }, contains: ['choices'] }
      ]
    },

    'portrait-dialogue': {
      name: 'Portrait Dialogue',
      description: 'Close-up portrait with dialogue beside it',
      narration: { rect: { x: 38, y: 15, w: 58, h: 50 } },
      choices: { rect: { x: 38, y: 68, w: 58, h: 28 }, layout: 'vertical' },
      characters: { maxSlots: 1, positions: [
        { rect: { x: 2, y: 5, w: 33, h: 90 }, flipX: false }
      ]},
      zones: [
        { name: 'Portrait', rect: { x: 0, y: 0, w: 36, h: 100 }, layout: { direction: 'column', gap: 0, align: 'center' }, contains: ['sprite'] },
        { name: 'Dialogue', rect: { x: 36, y: 0, w: 64, h: 100 }, layout: { direction: 'column', gap: 2, align: 'stretch' }, contains: ['speaker', 'narration', 'choices'] }
      ]
    },

    'cinematic-wide': {
      name: 'Cinematic',
      description: 'Letterboxed with centered text',
      narration: { rect: { x: 15, y: 55, w: 70, h: 25 } },
      choices: { rect: { x: 25, y: 82, w: 50, h: 14 }, layout: 'vertical' },
      characters: { maxSlots: 0, positions: [] },
      speaker: { show: false },
      zones: [
        { name: 'Scene', rect: { x: 0, y: 12, w: 100, h: 76 }, layout: { direction: 'column', gap: 2, align: 'center' }, contains: ['narration', 'choices'] }
      ]
    }
  };

  // ── Shape → Recipe Selection ──────────────────────────────
  // Each content shape maps to 6 recipe IDs (deterministic, not random)

  var SHAPE_RECIPES = {
    'balanced':        ['bottom-bar', 'top-bar', 'split-left', 'center-overlay', 'cinematic-wide', 'choices-grid'],
    'dialogue':        ['portrait-dialogue', 'bottom-bar', 'split-left', 'split-right', 'top-bar', 'center-overlay'],
    'choice-heavy':    ['choices-grid', 'bottom-bar', 'center-overlay', 'split-left', 'top-bar', 'fullscreen-text'],
    'narration-heavy': ['fullscreen-text', 'bottom-bar', 'cinematic-wide', 'split-left', 'center-overlay', 'top-bar'],
    'minimal':         ['center-overlay', 'cinematic-wide', 'fullscreen-text', 'bottom-bar', 'top-bar', 'split-left']
  };

  // ── Mood → Theme Mapping ─────────────────────────────────

  var MOOD_THEMES = {
    'mysterious': 'midnight',
    'eerie': 'midnight',
    'dark': 'blood',
    'horror': 'blood',
    'grim': 'blood',
    'tense': 'midnight',
    'warm': 'parchment',
    'calm': 'forest',
    'reflective': 'parchment',
    'triumph': 'clean-light',
    'climax': 'neon',
    'action': 'neon',
    'intriguing': 'midnight'
  };

  // ── Generate Ideas ───────────────────────────────────────

  function generateIdeas(knotName) {
    if (!knotName || !window.designerSceneGen || !window.designerStyleDoc) return [];

    var classification = classifyContent(knotName);
    var recipeIds = SHAPE_RECIPES[classification.shape] || SHAPE_RECIPES['balanced'];

    // Get current rules as the base
    var baseDoc = window.designerStyleDoc.ensureStyleDoc();
    if (!baseDoc) return [];

    var ideas = [];
    for (var i = 0; i < recipeIds.length; i++) {
      var recipe = RECIPES[recipeIds[i]];
      if (!recipe) continue;

      var variantRules = applyRecipe(baseDoc, recipe, classification);
      var scene = window.designerSceneGen.generateScene(knotName, { rules: variantRules });
      if (!scene) continue;

      ideas.push({
        id: recipeIds[i],
        name: recipe.name,
        description: recipe.description,
        recipe: recipe,
        scene: scene
      });
    }

    return ideas;
  }

  // ── Apply Recipe to Rules ────────────────────────────────

  function applyRecipe(baseDoc, recipe, classification) {
    var rules = JSON.parse(JSON.stringify(baseDoc));

    // Narration
    if (recipe.narration && rules.narration) {
      if (recipe.narration.rect) rules.narration.rect = recipe.narration.rect;
      if (recipe.narration.mode) rules.narration.mode = recipe.narration.mode;
    }

    // Speaker
    if (recipe.speaker !== undefined) {
      if (recipe.speaker === false || (recipe.speaker && recipe.speaker.show === false)) {
        rules.speaker = rules.speaker || {};
        rules.speaker.show = false;
      } else if (recipe.speaker) {
        rules.speaker = rules.speaker || {};
        if (recipe.speaker.rect) rules.speaker.rect = recipe.speaker.rect;
      }
    }

    // Characters
    if (recipe.characters) {
      rules.characters = rules.characters || {};
      if (recipe.characters.maxSlots !== undefined) rules.characters.maxSlots = recipe.characters.maxSlots;
      if (recipe.characters.positions) rules.characters.positions = recipe.characters.positions;
    }

    // Choices
    if (recipe.choices && rules.choices) {
      if (recipe.choices.rect) rules.choices.rect = recipe.choices.rect;
      if (recipe.choices.layout) rules.choices.layout = recipe.choices.layout;
    }

    // Zones
    if (recipe.zones) {
      rules.zones = recipe.zones;
    }

    // Mood-based theme color variation on the last idea
    if (classification && classification.meta && classification.meta.mood) {
      var themeId = MOOD_THEMES[classification.meta.mood.toLowerCase()];
      if (themeId && window.designerStyleDoc.applyThemeColors) {
        rules = window.designerStyleDoc.applyThemeColors(rules, themeId);
      }
    }

    return rules;
  }

  // ── Mini-Layout Preview Data ─────────────────────────────
  // Returns simple rect data for rendering CSS preview thumbnails

  function getPreviewRects(recipe) {
    var rects = [];
    if (recipe.narration && recipe.narration.rect) {
      rects.push({ type: 'narration', rect: recipe.narration.rect });
    }
    if (recipe.choices && recipe.choices.rect) {
      rects.push({ type: 'choices', rect: recipe.choices.rect });
    }
    if (recipe.characters && recipe.characters.positions) {
      for (var i = 0; i < recipe.characters.positions.length; i++) {
        rects.push({ type: 'character', rect: recipe.characters.positions[i].rect });
      }
    }
    return rects;
  }

  // ── Public API ───────────────────────────────────────────

  window.designerIdeas = {
    generateIdeas: generateIdeas,
    getPreviewRects: getPreviewRects,
    classifyContent: classifyContent,
    RECIPES: RECIPES,
    SHAPE_RECIPES: SHAPE_RECIPES
  };

  console.log('[TellStory] designer-ideas.js loaded');
})();
