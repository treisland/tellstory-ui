/* ============================================================
   TellStory Designer — Built-in Layout Templates
   6 pre-configured scene layouts with widgets and director defaults.
   Exposes: window.designerTemplates
   ============================================================ */
(function () {
  'use strict';

  // ── Template Definitions ──────��────────────────────────────
  // Widget rects use percentage coordinates (0-100) for resolution independence.
  // Bindings use generic source refs — resolved at render time by designer-renderer.js.

  var TEMPLATES = {

    // ── Visual Novel ─────────────────────────────────────────
    'visual-novel': {
      id: 'visual-novel',
      name: 'Visual Novel',
      description: 'Full-screen background, bottom narration bar, left/right character sprites, choice buttons.',
      category: 'narrative',
      canvas: { width: 1280, height: 720 },
      widgets: [
        {
          id: '_tpl_vn_bg',
          type: 'image',
          rect: { x: 0, y: 0, w: 100, h: 100 },
          zIndex: 0,
          visible: true,
          locked: true,
          style: { backgroundColor: null, borderRadius: 0, border: null, opacity: 1, fontFamily: null, fontSize: null, color: null, padding: 0, boxShadow: null, cssClass: 'ds-bg-fill' },
          binding: null,
          props: { assetRef: null, fit: 'cover' }
        },
        {
          id: '_tpl_vn_sprite_left',
          type: 'sprite',
          rect: { x: 5, y: 10, w: 20, h: 60 },
          zIndex: 5,
          visible: true,
          locked: false,
          style: { backgroundColor: null, borderRadius: 0, border: null, opacity: 1, fontFamily: null, fontSize: null, color: null, padding: 0, boxShadow: null, cssClass: null },
          binding: { source: 'character', characterKey: null },
          props: { assetRef: null, mood: 'default', flipX: false, anchor: 'bottom-center' }
        },
        {
          id: '_tpl_vn_sprite_right',
          type: 'sprite',
          rect: { x: 75, y: 10, w: 20, h: 60 },
          zIndex: 5,
          visible: true,
          locked: false,
          style: { backgroundColor: null, borderRadius: 0, border: null, opacity: 1, fontFamily: null, fontSize: null, color: null, padding: 0, boxShadow: null, cssClass: null },
          binding: { source: 'character', characterKey: null },
          props: { assetRef: null, mood: 'default', flipX: true, anchor: 'bottom-center' }
        },
        {
          id: '_tpl_vn_narration',
          type: 'narration',
          rect: { x: 5, y: 72, w: 90, h: 24 },
          zIndex: 10,
          visible: true,
          locked: false,
          style: { backgroundColor: 'rgba(10, 10, 30, 0.85)', borderRadius: 8, border: '1px solid rgba(255,255,255,0.1)', opacity: 1, fontFamily: null, fontSize: 16, color: '#e0e0e0', padding: 16, boxShadow: '0 -2px 12px rgba(0,0,0,0.3)', cssClass: 'ds-narration-bar' },
          binding: { source: 'passage', paragraphRange: [0, -1] },
          props: { autoScroll: true }
        },
        {
          id: '_tpl_vn_speaker',
          type: 'textbox',
          rect: { x: 5, y: 66, w: 20, h: 6 },
          zIndex: 11,
          visible: true,
          locked: false,
          style: { backgroundColor: 'rgba(74, 144, 217, 0.9)', borderRadius: 4, border: null, opacity: 1, fontFamily: null, fontSize: 13, color: '#ffffff', padding: 4, boxShadow: null, cssClass: 'ds-speaker-tag' },
          binding: { source: 'character', characterKey: null },
          props: { text: '', typewriter: false, typewriterSpeed: 30 }
        },
        {
          id: '_tpl_vn_choices',
          type: 'choices',
          rect: { x: 25, y: 30, w: 50, h: 40 },
          zIndex: 20,
          visible: true,
          locked: false,
          style: { backgroundColor: null, borderRadius: 0, border: null, opacity: 1, fontFamily: null, fontSize: 15, color: '#e0e0e0', padding: 0, boxShadow: null, cssClass: 'ds-choices-center' },
          binding: { source: 'choices' },
          props: { layout: 'vertical', buttonStyle: { backgroundColor: 'rgba(22, 33, 62, 0.9)', borderRadius: 6, border: '1px solid rgba(74, 144, 217, 0.4)', padding: 12, color: '#e0e0e0' } }
        }
      ],
      director: {
        steps: [
          { id: '_tpl_vn_s1', trigger: { type: 'enter' }, actions: [
            { type: 'show', widgetId: '_tpl_vn_narration', transition: 'fade', durationMs: 300 },
            { type: 'show', widgetId: '_tpl_vn_speaker', transition: 'fade', durationMs: 200 }
          ], condition: null }
        ],
        defaultTiming: { delayMs: 0, transition: 'fade', durationMs: 300 }
      },
      cssClass: 'ds-template-visual-novel'
    },

    // ── Comic Panels ��────────────────────────────────────────
    'comic-panels': {
      id: 'comic-panels',
      name: 'Comic Panels',
      description: '2x2 panel grid. Each panel shows a passage with optional character sprite.',
      category: 'comic',
      canvas: { width: 1280, height: 720 },
      widgets: [
        {
          id: '_tpl_comic_panel1',
          type: 'panel',
          rect: { x: 1, y: 1, w: 48, h: 48 },
          zIndex: 1,
          visible: true,
          locked: false,
          style: { backgroundColor: '#0f1628', borderRadius: 4, border: '2px solid #2a2a4a', opacity: 1, fontFamily: null, fontSize: null, color: null, padding: 0, boxShadow: null, cssClass: 'ds-comic-panel' },
          binding: null,
          props: { columns: 1, rows: 1, gutterPx: 0 }
        },
        {
          id: '_tpl_comic_text1',
          type: 'narration',
          rect: { x: 3, y: 32, w: 44, h: 15 },
          zIndex: 5,
          visible: true,
          locked: false,
          style: { backgroundColor: 'rgba(255,255,255,0.9)', borderRadius: 12, border: null, opacity: 1, fontFamily: null, fontSize: 13, color: '#1a1a2e', padding: 8, boxShadow: null, cssClass: 'ds-speech-bubble' },
          binding: { source: 'passage', paragraphIndex: 0 },
          props: { autoScroll: false }
        },
        {
          id: '_tpl_comic_panel2',
          type: 'panel',
          rect: { x: 51, y: 1, w: 48, h: 48 },
          zIndex: 1,
          visible: true,
          locked: false,
          style: { backgroundColor: '#0f1628', borderRadius: 4, border: '2px solid #2a2a4a', opacity: 1, fontFamily: null, fontSize: null, color: null, padding: 0, boxShadow: null, cssClass: 'ds-comic-panel' },
          binding: null,
          props: { columns: 1, rows: 1, gutterPx: 0 }
        },
        {
          id: '_tpl_comic_text2',
          type: 'narration',
          rect: { x: 53, y: 32, w: 44, h: 15 },
          zIndex: 5,
          visible: true,
          locked: false,
          style: { backgroundColor: 'rgba(255,255,255,0.9)', borderRadius: 12, border: null, opacity: 1, fontFamily: null, fontSize: 13, color: '#1a1a2e', padding: 8, boxShadow: null, cssClass: 'ds-speech-bubble' },
          binding: { source: 'passage', paragraphIndex: 1 },
          props: { autoScroll: false }
        },
        {
          id: '_tpl_comic_panel3',
          type: 'panel',
          rect: { x: 1, y: 51, w: 48, h: 48 },
          zIndex: 1,
          visible: true,
          locked: false,
          style: { backgroundColor: '#0f1628', borderRadius: 4, border: '2px solid #2a2a4a', opacity: 1, fontFamily: null, fontSize: null, color: null, padding: 0, boxShadow: null, cssClass: 'ds-comic-panel' },
          binding: null,
          props: { columns: 1, rows: 1, gutterPx: 0 }
        },
        {
          id: '_tpl_comic_text3',
          type: 'narration',
          rect: { x: 3, y: 82, w: 44, h: 15 },
          zIndex: 5,
          visible: true,
          locked: false,
          style: { backgroundColor: 'rgba(255,255,255,0.9)', borderRadius: 12, border: null, opacity: 1, fontFamily: null, fontSize: 13, color: '#1a1a2e', padding: 8, boxShadow: null, cssClass: 'ds-speech-bubble' },
          binding: { source: 'passage', paragraphIndex: 2 },
          props: { autoScroll: false }
        },
        {
          id: '_tpl_comic_panel4',
          type: 'panel',
          rect: { x: 51, y: 51, w: 48, h: 48 },
          zIndex: 1,
          visible: true,
          locked: false,
          style: { backgroundColor: '#0f1628', borderRadius: 4, border: '2px solid #2a2a4a', opacity: 1, fontFamily: null, fontSize: null, color: null, padding: 0, boxShadow: null, cssClass: 'ds-comic-panel' },
          binding: null,
          props: { columns: 1, rows: 1, gutterPx: 0 }
        },
        {
          id: '_tpl_comic_choices',
          type: 'choices',
          rect: { x: 53, y: 70, w: 44, h: 27 },
          zIndex: 10,
          visible: true,
          locked: false,
          style: { backgroundColor: null, borderRadius: 0, border: null, opacity: 1, fontFamily: null, fontSize: 13, color: '#e0e0e0', padding: 0, boxShadow: null, cssClass: null },
          binding: { source: 'choices' },
          props: { layout: 'vertical', buttonStyle: { backgroundColor: 'rgba(22, 33, 62, 0.9)', borderRadius: 6, border: '1px solid #2a2a4a', padding: 8, color: '#e0e0e0' } }
        }
      ],
      director: {
        steps: [
          { id: '_tpl_comic_s1', trigger: { type: 'enter' }, actions: [
            { type: 'show', widgetId: '_tpl_comic_panel1', transition: 'fade', durationMs: 200 },
            { type: 'show', widgetId: '_tpl_comic_text1', transition: 'fade', durationMs: 300 }
          ], condition: null },
          { id: '_tpl_comic_s2', trigger: { type: 'auto', delayMs: 400 }, actions: [
            { type: 'show', widgetId: '_tpl_comic_panel2', transition: 'fade', durationMs: 200 },
            { type: 'show', widgetId: '_tpl_comic_text2', transition: 'fade', durationMs: 300 }
          ], condition: null },
          { id: '_tpl_comic_s3', trigger: { type: 'auto', delayMs: 800 }, actions: [
            { type: 'show', widgetId: '_tpl_comic_panel3', transition: 'fade', durationMs: 200 },
            { type: 'show', widgetId: '_tpl_comic_text3', transition: 'fade', durationMs: 300 }
          ], condition: null },
          { id: '_tpl_comic_s4', trigger: { type: 'auto', delayMs: 1200 }, actions: [
            { type: 'show', widgetId: '_tpl_comic_panel4', transition: 'fade', durationMs: 200 },
            { type: 'show', widgetId: '_tpl_comic_choices', transition: 'fade', durationMs: 300 }
          ], condition: null }
        ],
        defaultTiming: { delayMs: 0, transition: 'fade', durationMs: 300 }
      },
      cssClass: 'ds-template-comic'
    },

    // ── Point & Click ────────────────────────────────────────
    'point-and-click': {
      id: 'point-and-click',
      name: 'Point & Click',
      description: 'Background scene with invisible hotspots over regions. Click objects to interact.',
      category: 'adventure',
      canvas: { width: 1280, height: 720 },
      widgets: [
        {
          id: '_tpl_pac_bg',
          type: 'image',
          rect: { x: 0, y: 0, w: 100, h: 100 },
          zIndex: 0,
          visible: true,
          locked: true,
          style: { backgroundColor: null, borderRadius: 0, border: null, opacity: 1, fontFamily: null, fontSize: null, color: null, padding: 0, boxShadow: null, cssClass: 'ds-bg-fill' },
          binding: null,
          props: { assetRef: null, fit: 'cover' }
        },
        {
          id: '_tpl_pac_hotspot1',
          type: 'hotspot',
          rect: { x: 10, y: 30, w: 20, h: 25 },
          zIndex: 10,
          visible: true,
          locked: false,
          style: { backgroundColor: 'rgba(74, 144, 217, 0.15)', borderRadius: 4, border: '1px dashed rgba(74, 144, 217, 0.4)', opacity: 1, fontFamily: null, fontSize: null, color: null, padding: 0, boxShadow: null, cssClass: 'ds-hotspot' },
          binding: { source: 'choice', choiceIndex: 0 },
          props: { cursor: 'pointer', hoverStyle: { backgroundColor: 'rgba(74, 144, 217, 0.3)', border: '1px solid rgba(74, 144, 217, 0.6)' } }
        },
        {
          id: '_tpl_pac_hotspot2',
          type: 'hotspot',
          rect: { x: 40, y: 20, w: 20, h: 30 },
          zIndex: 10,
          visible: true,
          locked: false,
          style: { backgroundColor: 'rgba(74, 144, 217, 0.15)', borderRadius: 4, border: '1px dashed rgba(74, 144, 217, 0.4)', opacity: 1, fontFamily: null, fontSize: null, color: null, padding: 0, boxShadow: null, cssClass: 'ds-hotspot' },
          binding: { source: 'choice', choiceIndex: 1 },
          props: { cursor: 'pointer', hoverStyle: { backgroundColor: 'rgba(74, 144, 217, 0.3)', border: '1px solid rgba(74, 144, 217, 0.6)' } }
        },
        {
          id: '_tpl_pac_hotspot3',
          type: 'hotspot',
          rect: { x: 70, y: 35, w: 20, h: 25 },
          zIndex: 10,
          visible: true,
          locked: false,
          style: { backgroundColor: 'rgba(74, 144, 217, 0.15)', borderRadius: 4, border: '1px dashed rgba(74, 144, 217, 0.4)', opacity: 1, fontFamily: null, fontSize: null, color: null, padding: 0, boxShadow: null, cssClass: 'ds-hotspot' },
          binding: { source: 'choice', choiceIndex: 2 },
          props: { cursor: 'pointer', hoverStyle: { backgroundColor: 'rgba(74, 144, 217, 0.3)', border: '1px solid rgba(74, 144, 217, 0.6)' } }
        },
        {
          id: '_tpl_pac_narration',
          type: 'narration',
          rect: { x: 10, y: 80, w: 80, h: 15 },
          zIndex: 15,
          visible: true,
          locked: false,
          style: { backgroundColor: 'rgba(10, 10, 30, 0.8)', borderRadius: 8, border: null, opacity: 1, fontFamily: null, fontSize: 14, color: '#e0e0e0', padding: 12, boxShadow: null, cssClass: null },
          binding: { source: 'passage', paragraphRange: [0, -1] },
          props: { autoScroll: true }
        }
      ],
      director: {
        steps: [
          { id: '_tpl_pac_s1', trigger: { type: 'enter' }, actions: [
            { type: 'show', widgetId: '_tpl_pac_narration', transition: 'fade', durationMs: 400 }
          ], condition: null }
        ],
        defaultTiming: { delayMs: 0, transition: 'fade', durationMs: 300 }
      },
      cssClass: 'ds-template-point-and-click'
    },

    // ── Phone / Chat ──────────���──────────────────────────────
    'phone-chat': {
      id: 'phone-chat',
      name: 'Phone / Chat',
      description: 'Chat bubble layout. Messages appear sequentially with typing indicators.',
      category: 'chat',
      canvas: { width: 1280, height: 720 },
      widgets: [
        {
          id: '_tpl_phone_frame',
          type: 'image',
          rect: { x: 30, y: 2, w: 40, h: 96 },
          zIndex: 0,
          visible: true,
          locked: true,
          style: { backgroundColor: '#0a0a1a', borderRadius: 24, border: '2px solid #333', opacity: 1, fontFamily: null, fontSize: null, color: null, padding: 0, boxShadow: '0 4px 24px rgba(0,0,0,0.5)', cssClass: 'ds-phone-frame' },
          binding: null,
          props: { assetRef: null, fit: 'cover' }
        },
        {
          id: '_tpl_phone_header',
          type: 'textbox',
          rect: { x: 31, y: 3, w: 38, h: 7 },
          zIndex: 5,
          visible: true,
          locked: false,
          style: { backgroundColor: 'rgba(22, 33, 62, 0.95)', borderRadius: 0, border: null, opacity: 1, fontFamily: null, fontSize: 14, color: '#ffffff', padding: 10, boxShadow: null, cssClass: 'ds-phone-header' },
          binding: { source: 'character', characterKey: null },
          props: { text: 'Unknown', typewriter: false, typewriterSpeed: 30 }
        },
        {
          id: '_tpl_phone_narration',
          type: 'narration',
          rect: { x: 31, y: 11, w: 38, h: 68 },
          zIndex: 3,
          visible: true,
          locked: false,
          style: { backgroundColor: 'transparent', borderRadius: 0, border: null, opacity: 1, fontFamily: null, fontSize: 14, color: '#e0e0e0', padding: 12, boxShadow: null, cssClass: 'ds-chat-messages' },
          binding: { source: 'passage', paragraphRange: [0, -1] },
          props: { autoScroll: true }
        },
        {
          id: '_tpl_phone_choices',
          type: 'choices',
          rect: { x: 31, y: 80, w: 38, h: 16 },
          zIndex: 10,
          visible: true,
          locked: false,
          style: { backgroundColor: 'rgba(15, 22, 40, 0.95)', borderRadius: 0, border: null, opacity: 1, fontFamily: null, fontSize: 13, color: '#e0e0e0', padding: 8, boxShadow: null, cssClass: 'ds-chat-replies' },
          binding: { source: 'choices' },
          props: { layout: 'vertical', buttonStyle: { backgroundColor: 'rgba(74, 144, 217, 0.3)', borderRadius: 16, border: '1px solid rgba(74, 144, 217, 0.5)', padding: 8, color: '#ffffff' } }
        }
      ],
      director: {
        steps: [
          { id: '_tpl_phone_s1', trigger: { type: 'enter' }, actions: [
            { type: 'show', widgetId: '_tpl_phone_header', transition: 'none', durationMs: 0 }
          ], condition: null },
          { id: '_tpl_phone_s2', trigger: { type: 'auto', delayMs: 500 }, actions: [
            { type: 'typewriter', widgetId: '_tpl_phone_narration', speedMs: 30 }
          ], condition: null },
          { id: '_tpl_phone_s3', trigger: { type: 'auto', delayMs: 1500 }, actions: [
            { type: 'show', widgetId: '_tpl_phone_choices', transition: 'slide-up', durationMs: 300 }
          ], condition: null }
        ],
        defaultTiming: { delayMs: 0, transition: 'fade', durationMs: 300 }
      },
      cssClass: 'ds-template-phone'
    },

    // ── RPG Dialogue ─────────────────────────────────────────
    'rpg-dialogue': {
      id: 'rpg-dialogue',
      name: 'RPG Dialogue',
      description: 'Bottom dialogue box with speaker name, portrait on left, choices on right.',
      category: 'rpg',
      canvas: { width: 1280, height: 720 },
      widgets: [
        {
          id: '_tpl_rpg_bg',
          type: 'image',
          rect: { x: 0, y: 0, w: 100, h: 100 },
          zIndex: 0,
          visible: true,
          locked: true,
          style: { backgroundColor: null, borderRadius: 0, border: null, opacity: 1, fontFamily: null, fontSize: null, color: null, padding: 0, boxShadow: null, cssClass: 'ds-bg-fill' },
          binding: null,
          props: { assetRef: null, fit: 'cover' }
        },
        {
          id: '_tpl_rpg_portrait',
          type: 'sprite',
          rect: { x: 2, y: 62, w: 14, h: 35 },
          zIndex: 10,
          visible: true,
          locked: false,
          style: { backgroundColor: 'rgba(10, 10, 30, 0.6)', borderRadius: 8, border: '2px solid #4A90D9', opacity: 1, fontFamily: null, fontSize: null, color: null, padding: 2, boxShadow: null, cssClass: 'ds-rpg-portrait' },
          binding: { source: 'character', characterKey: null },
          props: { assetRef: null, mood: 'default', flipX: false, anchor: 'bottom-center' }
        },
        {
          id: '_tpl_rpg_speaker',
          type: 'textbox',
          rect: { x: 18, y: 64, w: 25, h: 5 },
          zIndex: 11,
          visible: true,
          locked: false,
          style: { backgroundColor: '#4A90D9', borderRadius: 4, border: null, opacity: 1, fontFamily: null, fontSize: 14, color: '#ffffff', padding: 4, boxShadow: null, cssClass: 'ds-rpg-speaker' },
          binding: { source: 'character', characterKey: null },
          props: { text: '', typewriter: false, typewriterSpeed: 30 }
        },
        {
          id: '_tpl_rpg_dialogue',
          type: 'narration',
          rect: { x: 18, y: 70, w: 55, h: 26 },
          zIndex: 10,
          visible: true,
          locked: false,
          style: { backgroundColor: 'rgba(10, 10, 30, 0.9)', borderRadius: 6, border: '2px solid #2a2a4a', opacity: 1, fontFamily: null, fontSize: 15, color: '#e0e0e0', padding: 14, boxShadow: '0 -2px 12px rgba(0,0,0,0.3)', cssClass: 'ds-rpg-textbox' },
          binding: { source: 'passage', paragraphRange: [0, -1] },
          props: { autoScroll: true }
        },
        {
          id: '_tpl_rpg_choices',
          type: 'choices',
          rect: { x: 75, y: 64, w: 23, h: 32 },
          zIndex: 10,
          visible: true,
          locked: false,
          style: { backgroundColor: null, borderRadius: 0, border: null, opacity: 1, fontFamily: null, fontSize: 13, color: '#e0e0e0', padding: 0, boxShadow: null, cssClass: 'ds-rpg-choices' },
          binding: { source: 'choices' },
          props: { layout: 'vertical', buttonStyle: { backgroundColor: 'rgba(22, 33, 62, 0.9)', borderRadius: 4, border: '1px solid #4A90D9', padding: 8, color: '#FFD700' } }
        }
      ],
      director: {
        steps: [
          { id: '_tpl_rpg_s1', trigger: { type: 'enter' }, actions: [
            { type: 'show', widgetId: '_tpl_rpg_dialogue', transition: 'slide-up', durationMs: 300 },
            { type: 'show', widgetId: '_tpl_rpg_portrait', transition: 'fade', durationMs: 200 },
            { type: 'show', widgetId: '_tpl_rpg_speaker', transition: 'fade', durationMs: 200 }
          ], condition: null },
          { id: '_tpl_rpg_s2', trigger: { type: 'auto', delayMs: 300 }, actions: [
            { type: 'typewriter', widgetId: '_tpl_rpg_dialogue', speedMs: 25 }
          ], condition: null }
        ],
        defaultTiming: { delayMs: 0, transition: 'fade', durationMs: 300 }
      },
      cssClass: 'ds-template-rpg'
    },

    // ─��� Blank Canvas ─────────────────────────────────────────
    'blank': {
      id: 'blank',
      name: 'Blank Canvas',
      description: 'Empty 16:9 canvas. Add your own widgets.',
      category: 'custom',
      canvas: { width: 1280, height: 720 },
      widgets: [],
      director: {
        steps: [],
        defaultTiming: { delayMs: 0, transition: 'fade', durationMs: 300 }
      },
      cssClass: 'ds-template-blank'
    }
  };

  // ── Template Access ────────────────────────────────────────

  function getTemplate(templateId) {
    return TEMPLATES[templateId] || null;
  }

  function getAllTemplates() {
    return TEMPLATES;
  }

  function getTemplateList() {
    return Object.keys(TEMPLATES).map(function (id) {
      var t = TEMPLATES[id];
      return { id: id, name: t.name, description: t.description, category: t.category };
    });
  }

  function getTemplatesByCategory(category) {
    return Object.keys(TEMPLATES).filter(function (id) {
      return TEMPLATES[id].category === category;
    }).map(function (id) {
      return TEMPLATES[id];
    });
  }

  // ── Apply Template to Scene ────────────────────────────────

  function applyTemplate(knotName, templateId) {
    if (!window.designerData) return null;
    var scene = window.designerData.createDefaultScene(knotName, templateId);
    TSCore.emit('scene:template-applied', { knotName: knotName, templateId: templateId });
    return scene;
  }

  // ── Public API ��────────────────────────────────────────────

  window.designerTemplates = {
    getTemplate: getTemplate,
    getAllTemplates: getAllTemplates,
    getTemplateList: getTemplateList,
    getTemplatesByCategory: getTemplatesByCategory,
    applyTemplate: applyTemplate,
    TEMPLATES: TEMPLATES
  };

  console.log('[TellStory] designer-templates.js loaded');
})();
