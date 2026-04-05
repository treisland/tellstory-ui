/* ============================================================
   TellStory Designer — Scene Data Model & Persistence
   CRUD for scenes, widgets, director steps.
   Persists to localStorage, syncs to Firestore when authenticated.
   Exposes: window.designerData
   ============================================================ */
(function () {
  'use strict';

  var STORAGE_PREFIX = 'tellstory_scenes_';
  var state = window.TSCore.state;
  var _widgetCounter = 0;
  var _stepCounter = 0;

  // ── Schema Defaults ────────────────────────────────────────

  function createSceneFile() {
    return {
      version: 1,
      defaultTemplate: 'visual-novel',
      assets: {},
      scenes: {}
    };
  }

  function createScene(knotName, templateId) {
    return {
      id: knotName,
      template: templateId || 'blank',
      canvas: {
        width: 1280,
        height: 720,
        background: '#1a1a2e',
        backgroundFit: 'cover'
      },
      widgets: [],
      director: {
        steps: [],
        defaultTiming: { delayMs: 0, transition: 'fade', durationMs: 300 }
      }
    };
  }

  function createWidget(type, overrides) {
    _widgetCounter++;
    var w = {
      id: 'w_' + _widgetCounter + '_' + Date.now(),
      type: type || 'narration',
      rect: { x: 10, y: 10, w: 30, h: 20 },
      zIndex: 1,
      visible: true,
      locked: false,
      style: {
        backgroundColor: null,
        borderRadius: 0,
        border: null,
        opacity: 1,
        fontFamily: null,
        fontSize: null,
        color: null,
        padding: 8,
        boxShadow: null,
        cssClass: null
      },
      binding: null,
      props: {}
    };

    if (overrides) {
      Object.keys(overrides).forEach(function (k) {
        if (k === 'style' || k === 'rect' || k === 'props' || k === 'binding') {
          if (overrides[k] && typeof overrides[k] === 'object') {
            w[k] = mergeDeep(w[k] || {}, overrides[k]);
          }
        } else {
          w[k] = overrides[k];
        }
      });
    }
    return w;
  }

  function createStep(trigger, actions) {
    _stepCounter++;
    return {
      id: 'step_' + _stepCounter + '_' + Date.now(),
      trigger: trigger || { type: 'enter' },
      actions: actions || [],
      condition: null
    };
  }

  // ── Deep Merge Helper ──────────────────────────────────────

  function mergeDeep(target, source) {
    var result = {};
    Object.keys(target).forEach(function (k) { result[k] = target[k]; });
    Object.keys(source).forEach(function (k) {
      if (source[k] && typeof source[k] === 'object' && !Array.isArray(source[k]) &&
          result[k] && typeof result[k] === 'object' && !Array.isArray(result[k])) {
        result[k] = mergeDeep(result[k], source[k]);
      } else {
        result[k] = source[k];
      }
    });
    return result;
  }

  // ── Scene File Access ──────────────────────────────────────

  function getSceneFile() {
    if (!state.sceneData) {
      state.sceneData = createSceneFile();
    }
    return state.sceneData;
  }

  function getScene(knotName) {
    var sf = getSceneFile();
    return sf.scenes[knotName] || null;
  }

  function setScene(knotName, scene) {
    var sf = getSceneFile();
    scene.id = knotName;
    sf.scenes[knotName] = scene;
    TSCore.emit('scene:changed', { knotName: knotName, scene: scene });
    scheduleSave();
  }

  function deleteScene(knotName) {
    var sf = getSceneFile();
    if (sf.scenes[knotName]) {
      delete sf.scenes[knotName];
      TSCore.emit('scene:changed', { knotName: knotName, scene: null });
      scheduleSave();
    }
  }

  function hasScene(knotName) {
    var sf = getSceneFile();
    return !!sf.scenes[knotName];
  }

  // ── Widget CRUD ────────────────────────────────────────────

  function addWidget(knotName, widget) {
    var scene = getScene(knotName);
    if (!scene) return null;
    scene.widgets.push(widget);
    TSCore.emit('scene:changed', { knotName: knotName, scene: scene });
    scheduleSave();
    return widget;
  }

  function updateWidget(knotName, widgetId, changes) {
    var scene = getScene(knotName);
    if (!scene) return null;
    for (var i = 0; i < scene.widgets.length; i++) {
      if (scene.widgets[i].id === widgetId) {
        Object.keys(changes).forEach(function (k) {
          if (k === 'style' || k === 'rect' || k === 'props' || k === 'binding') {
            if (changes[k] && typeof changes[k] === 'object') {
              scene.widgets[i][k] = mergeDeep(scene.widgets[i][k] || {}, changes[k]);
            }
          } else {
            scene.widgets[i][k] = changes[k];
          }
        });
        TSCore.emit('scene:changed', { knotName: knotName, scene: scene });
        scheduleSave();
        return scene.widgets[i];
      }
    }
    return null;
  }

  function removeWidget(knotName, widgetId) {
    var scene = getScene(knotName);
    if (!scene) return false;
    var idx = -1;
    for (var i = 0; i < scene.widgets.length; i++) {
      if (scene.widgets[i].id === widgetId) { idx = i; break; }
    }
    if (idx === -1) return false;
    scene.widgets.splice(idx, 1);
    TSCore.emit('scene:changed', { knotName: knotName, scene: scene });
    scheduleSave();
    return true;
  }

  function getWidget(knotName, widgetId) {
    var scene = getScene(knotName);
    if (!scene) return null;
    for (var i = 0; i < scene.widgets.length; i++) {
      if (scene.widgets[i].id === widgetId) return scene.widgets[i];
    }
    return null;
  }

  // ── Director Step CRUD ─────────────────────────────────────

  function addStep(knotName, step) {
    var scene = getScene(knotName);
    if (!scene) return null;
    scene.director.steps.push(step);
    TSCore.emit('scene:changed', { knotName: knotName, scene: scene });
    scheduleSave();
    return step;
  }

  function updateStep(knotName, stepId, changes) {
    var scene = getScene(knotName);
    if (!scene) return null;
    for (var i = 0; i < scene.director.steps.length; i++) {
      if (scene.director.steps[i].id === stepId) {
        Object.keys(changes).forEach(function (k) {
          scene.director.steps[i][k] = changes[k];
        });
        TSCore.emit('scene:changed', { knotName: knotName, scene: scene });
        scheduleSave();
        return scene.director.steps[i];
      }
    }
    return null;
  }

  function removeStep(knotName, stepId) {
    var scene = getScene(knotName);
    if (!scene) return false;
    var idx = -1;
    for (var i = 0; i < scene.director.steps.length; i++) {
      if (scene.director.steps[i].id === stepId) { idx = i; break; }
    }
    if (idx === -1) return false;
    scene.director.steps.splice(idx, 1);
    TSCore.emit('scene:changed', { knotName: knotName, scene: scene });
    scheduleSave();
    return true;
  }

  function reorderSteps(knotName, stepIds) {
    var scene = getScene(knotName);
    if (!scene) return false;
    var stepsMap = {};
    scene.director.steps.forEach(function (s) { stepsMap[s.id] = s; });
    var reordered = [];
    stepIds.forEach(function (id) {
      if (stepsMap[id]) reordered.push(stepsMap[id]);
    });
    scene.director.steps = reordered;
    TSCore.emit('scene:changed', { knotName: knotName, scene: scene });
    scheduleSave();
    return true;
  }

  // ── Asset Registry ─────────────────────────────────────────

  function getAssets() {
    return getSceneFile().assets;
  }

  function setAsset(assetId, entry) {
    var sf = getSceneFile();
    sf.assets[assetId] = entry;
    TSCore.emit('assets:imported', { assetId: assetId });
    scheduleSave();
  }

  function removeAsset(assetId) {
    var sf = getSceneFile();
    if (sf.assets[assetId]) {
      delete sf.assets[assetId];
      scheduleSave();
    }
  }

  function getAsset(assetId) {
    return getSceneFile().assets[assetId] || null;
  }

  // ── Persistence — localStorage ─────────────────────────────

  var _saveTimer = null;

  function scheduleSave() {
    if (_saveTimer) clearTimeout(_saveTimer);
    _saveTimer = setTimeout(function () {
      save();
    }, 500);
  }

  function save() {
    var fileName = state.fileName;
    if (!fileName) return;
    var key = STORAGE_PREFIX + fileName.replace(/[^a-zA-Z0-9_-]/g, '_');
    try {
      var json = JSON.stringify(state.sceneData);
      localStorage.setItem(key, json);
    } catch (e) {
      console.warn('[TellStory Designer] localStorage save failed:', e.message);
    }
  }

  function load(storyFileName) {
    var key = STORAGE_PREFIX + (storyFileName || '').replace(/[^a-zA-Z0-9_-]/g, '_');
    try {
      var raw = localStorage.getItem(key);
      if (raw) {
        state.sceneData = JSON.parse(raw);

        // Trigger legacy migration (data URLs -> IndexedDB)
        if (window.assetStore && state.sceneData.assets) {
          var hasDataUrls = Object.keys(state.sceneData.assets).some(function (id) {
            var entry = state.sceneData.assets[id];
            return entry && entry.src && entry.src.indexOf('data:') === 0;
          });
          if (hasDataUrls) {
            window.assetStore.migrateFromLegacy(state.sceneData, state.characters || [], function (err, result) {
              if (result) {
                console.log('[TellStory Designer] Migrated ' + result.scenes + ' scene assets, ' +
                  result.portraits + ' portraits to IndexedDB' +
                  (result.broken > 0 ? ' (' + result.broken + ' lost blob URLs)' : ''));
                scheduleSave(); // Re-save with lean references
              }
            });
          }
        }

        return state.sceneData;
      }
    } catch (e) {
      console.warn('[TellStory Designer] localStorage load failed:', e.message);
    }
    state.sceneData = createSceneFile();
    return state.sceneData;
  }

  // ── Export / Import ────────────────────────────────────────

  function exportJSON() {
    return JSON.stringify(getSceneFile(), null, 2);
  }

  function importJSON(json) {
    try {
      var parsed = JSON.parse(json);
      if (!parsed.version || !parsed.scenes) {
        throw new Error('Invalid scene file format');
      }
      state.sceneData = parsed;
      TSCore.emit('scene:loaded', { sceneData: parsed });
      scheduleSave();
      return true;
    } catch (e) {
      console.error('[TellStory Designer] Import failed:', e.message);
      return false;
    }
  }

  // ── Lifecycle ──────────────────────────────────────────────

  function onStoryLoaded() {
    load(state.fileName);

    // Apply default scenes from Ink tags (# BACKGROUND:, # LAYOUT:) if no scene exists
    if (state.parsedData && state.parsedData.knots) {
      var knots = state.parsedData.knots;
      Object.keys(knots).forEach(function (knotName) {
        if (hasScene(knotName)) return;
        var knot = knots[knotName];
        var bgTag = TSCore.getKnotMeta(knot, 'BACKGROUND');
        var layoutTag = TSCore.getKnotMeta(knot, 'LAYOUT');
        if (bgTag || layoutTag) {
          var scene = createScene(knotName, layoutTag || getSceneFile().defaultTemplate);
          if (bgTag) {
            scene.canvas.background = '#asset:' + bgTag;
          }
          getSceneFile().scenes[knotName] = scene;
        }
      });
    }

    TSCore.emit('scene:loaded', { sceneData: state.sceneData });
  }

  function createDefaultScene(knotName, templateId) {
    var scene = createScene(knotName, templateId || getSceneFile().defaultTemplate);

    // Apply template widgets if available
    if (window.designerTemplates && window.designerTemplates.getTemplate) {
      var tmpl = window.designerTemplates.getTemplate(templateId || getSceneFile().defaultTemplate);
      if (tmpl && tmpl.widgets) {
        scene.widgets = JSON.parse(JSON.stringify(tmpl.widgets));
        // Assign unique IDs and build old→new ID map
        var idMap = {};
        scene.widgets.forEach(function (w) {
          _widgetCounter++;
          var oldId = w.id;
          w.id = 'w_' + _widgetCounter + '_' + Date.now();
          idMap[oldId] = w.id;
        });
      }
      if (tmpl && tmpl.director) {
        scene.director = JSON.parse(JSON.stringify(tmpl.director));
        // Remap widget IDs in director steps to match new widget IDs
        if (idMap) {
          scene.director.steps.forEach(function (step) {
            if (step.trigger && step.trigger.widgetId && idMap[step.trigger.widgetId]) {
              step.trigger.widgetId = idMap[step.trigger.widgetId];
            }
            (step.actions || []).forEach(function (action) {
              if (action.widgetId && idMap[action.widgetId]) {
                action.widgetId = idMap[action.widgetId];
              }
            });
            // Remap step IDs too
            _stepCounter++;
            var oldStepId = step.id;
            step.id = 'step_' + _stepCounter + '_' + Date.now();
          });
        }
      }
    }

    setScene(knotName, scene);
    return scene;
  }

  // ── Public API ─────────────────────────────────────────────

  window.designerData = {
    // Schema factories
    createSceneFile: createSceneFile,
    createScene: createScene,
    createWidget: createWidget,
    createStep: createStep,

    // Scene file
    getSceneFile: getSceneFile,
    getScene: getScene,
    setScene: setScene,
    deleteScene: deleteScene,
    hasScene: hasScene,

    // Widgets
    addWidget: addWidget,
    updateWidget: updateWidget,
    removeWidget: removeWidget,
    getWidget: getWidget,

    // Director steps
    addStep: addStep,
    updateStep: updateStep,
    removeStep: removeStep,
    reorderSteps: reorderSteps,

    // Assets
    getAssets: getAssets,
    setAsset: setAsset,
    removeAsset: removeAsset,
    getAsset: getAsset,

    // Persistence
    save: save,
    load: load,
    exportJSON: exportJSON,
    importJSON: importJSON,

    // Lifecycle
    onStoryLoaded: onStoryLoaded,
    createDefaultScene: createDefaultScene
  };

  console.log('[TellStory] designer-data.js loaded');
})();
