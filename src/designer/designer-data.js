/* ============================================================
   TellStory Designer — Scene Data Model & Persistence
   CRUD for scenes, widgets, director steps.
   Persists to localStorage and TellStory metadata exports.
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
    var pid = (state && state.projectId) ||
      (window.tellstoryProjectStore && window.tellstoryProjectStore.getProjectId ? window.tellstoryProjectStore.getProjectId() : null);
    return {
      version: 1,
      storyId: pid || ('story_' + Date.now() + '_' + Math.random().toString(36).substring(2, 8)),
      defaultTemplate: 'visual-novel',
      assets: {},
      characterWorksheets: { version: 1, characters: {} },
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
        backgroundFit: 'cover',
        typography: {
          fontFamily: null,
          fontSize: null,
          color: null
        }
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
        borderTop: null,
        borderRight: null,
        borderBottom: null,
        borderLeft: null,
        opacity: 1,
        fontFamily: null,
        fontSize: null,
        color: null,
        padding: 8,
        boxShadow: null,
        backgroundImage: null,
        backgroundSize: null,
        backgroundPosition: null,
        clipPath: null,
        transform: null,
        cssClass: null
      },
      binding: null,
      props: {},
      parentId: null,
      order: 0,
      label: null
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

  function createZone(overrides) {
    var defaults = {
      rect: { x: 5, y: 5, w: 40, h: 40 },
      zIndex: 10,
      style: { backgroundColor: null, borderRadius: 0, border: null, opacity: 1 },
      props: {},
      layout: { direction: 'column', gap: 2, align: 'stretch', wrap: false },
      name: 'Zone'
    };
    if (overrides) {
      if (overrides.layout) defaults.layout = mergeDeep(defaults.layout, overrides.layout);
      if (overrides.name) defaults.name = overrides.name;
      delete overrides.layout;
      delete overrides.name;
    }
    var z = createWidget('zone', overrides || {});
    z.layout = defaults.layout;
    z.name = defaults.name;
    return z;
  }

  function getChildrenOf(knotName, parentId) {
    var scene = getScene(knotName);
    if (!scene || !scene.widgets) return [];
    return scene.widgets.filter(function (w) {
      return w.parentId === parentId;
    }).sort(function (a, b) {
      return (a.order || 0) - (b.order || 0);
    });
  }

  function getRootWidgets(knotName) {
    var scene = getScene(knotName);
    if (!scene || !scene.widgets) return [];
    return scene.widgets.filter(function (w) {
      return !w.parentId;
    });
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
    var scene = sf.scenes[knotName] || null;
    if (!scene) return null;

    // If scene has generated data + overrides, merge them for consumers
    if (scene.generated && scene.generated.contentSnapshot && scene.overrides) {
      scene.widgets = mergeGeneratedWithOverrides(scene);
    }
    return scene;
  }

  function getSceneRaw(knotName) {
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

  // ── Override Layer ──────────────────────────────────────────

  function mergeGeneratedWithOverrides(scene) {
    if (!scene || !scene.widgets) return [];
    if (!scene.overrides || Object.keys(scene.overrides).length === 0) return scene.widgets;

    return scene.widgets.map(function (w) {
      var override = scene.overrides[w.id];
      if (!override) return w;
      return mergeDeep(w, override);
    });
  }

  function setOverride(knotName, widgetId, changes) {
    var sf = getSceneFile();
    var scene = sf.scenes[knotName];
    if (!scene) return;
    if (!scene.overrides) scene.overrides = {};
    if (!scene.overrides[widgetId]) scene.overrides[widgetId] = {};
    scene.overrides[widgetId] = mergeDeep(scene.overrides[widgetId], changes);
    TSCore.emit('scene:override-changed', { knotName: knotName, widgetId: widgetId });
    scheduleSave();
  }

  function clearOverride(knotName, widgetId) {
    var sf = getSceneFile();
    var scene = sf.scenes[knotName];
    if (!scene || !scene.overrides) return;
    delete scene.overrides[widgetId];
    scheduleSave();
  }

  function clearAllOverrides(knotName) {
    var sf = getSceneFile();
    var scene = sf.scenes[knotName];
    if (!scene) return;
    scene.overrides = {};
    TSCore.emit('scene:changed', { knotName: knotName, scene: scene });
    scheduleSave();
  }

  function isGenerated(knotName) {
    var sf = getSceneFile();
    var scene = sf.scenes[knotName];
    return !!(scene && scene.generated && scene.generated.contentSnapshot);
  }

  function applyGeneration(knotName, generatedScene) {
    var sf = getSceneFile();
    var existing = sf.scenes[knotName];

    // Preserve existing overrides
    if (existing && existing.overrides) {
      generatedScene.overrides = existing.overrides;
    }

    sf.scenes[knotName] = generatedScene;
    TSCore.emit('scene:changed', { knotName: knotName, scene: generatedScene });
    scheduleSave();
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
    var sf = getSceneFile();
    var scene = sf.scenes[knotName];
    if (!scene) return null;

    // If this is a generated widget (id starts with gen_), route to override layer
    if (widgetId.indexOf('gen_') === 0 && scene.generated) {
      setOverride(knotName, widgetId, changes);
      // Also update the live widgets array for immediate effect
      var merged = mergeGeneratedWithOverrides(scene);
      scene.widgets = merged;
      TSCore.emit('scene:changed', { knotName: knotName, scene: scene });
      return null;
    }

    for (var i = 0; i < scene.widgets.length; i++) {
      if (scene.widgets[i].id === widgetId) {
        Object.keys(changes).forEach(function (k) {
          if (k === 'style' || k === 'rect' || k === 'props' || k === 'binding') {
            if (changes[k] === null || changes[k] === undefined) {
              scene.widgets[i][k] = changes[k];
            } else if (typeof changes[k] === 'object') {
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

    // If removing a zone, recursively remove child zones and orphan non-zone children
    if (scene.widgets[idx].type === 'zone') {
      var childZoneIds = [];
      // Collect all descendant zone ids (BFS)
      var queue = [widgetId];
      while (queue.length) {
        var pid = queue.shift();
        for (var c = 0; c < scene.widgets.length; c++) {
          if (scene.widgets[c].parentId === pid) {
            if (scene.widgets[c].type === 'zone') {
              childZoneIds.push(scene.widgets[c].id);
              queue.push(scene.widgets[c].id);
            } else {
              // Orphan non-zone children (promote to root)
              scene.widgets[c].parentId = null;
              scene.widgets[c].order = 0;
            }
          }
        }
      }
      // Remove descendant zones (reverse to avoid index shifts)
      for (var z = scene.widgets.length - 1; z >= 0; z--) {
        if (childZoneIds.indexOf(scene.widgets[z].id) !== -1) {
          scene.widgets.splice(z, 1);
        }
      }
      // Re-find idx after possible splices above
      idx = -1;
      for (var j = 0; j < scene.widgets.length; j++) {
        if (scene.widgets[j].id === widgetId) { idx = j; break; }
      }
      if (idx === -1) return false;
    }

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

  function getSceneStorageKey(storyFileName) {
    if (state && state.projectId) return state.projectId;
    return (storyFileName || '').replace(/[^a-zA-Z0-9_-]/g, '_');
  }

  function save() {
    var fileName = state.fileName;
    if (!fileName && !(state && state.projectId)) return;
    var key = getSceneStorageKey(fileName);
    try {
      if (window.tellstoryProjectStore) {
        window.tellstoryProjectStore.setValue('scenes', key, state.sceneData);
      } else {
        localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(state.sceneData));
      }
    } catch (e) {
      console.warn('[TellStory Designer] save failed:', e.message);
    }
  }

  function load(storyFileName) {
    var key = getSceneStorageKey(storyFileName);
    var legacyKey = (storyFileName || '').replace(/[^a-zA-Z0-9_-]/g, '_');
    try {
      var loaded = null;
      if (window.tellstoryProjectStore) {
        loaded = window.tellstoryProjectStore.getValue('scenes', key);
        if (!loaded && legacyKey && legacyKey !== key) {
          loaded = window.tellstoryProjectStore.getValue('scenes', legacyKey);
          if (loaded) window.tellstoryProjectStore.setValue('scenes', key, loaded);
        }
      } else {
        var raw = localStorage.getItem(STORAGE_PREFIX + key) || (legacyKey ? localStorage.getItem(STORAGE_PREFIX + legacyKey) : null);
        loaded = raw ? JSON.parse(raw) : null;
      }
      if (loaded) {
        state.sceneData = loaded;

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
      console.warn('[TellStory Designer] load failed:', e.message);
    }
    state.sceneData = createSceneFile();
    return state.sceneData;
  }

  // ── Custom Styles ──────────────────────────────────────────

  var _layoutClipboard = null;

  function sanitizeWidgetsForStyle(widgets) {
    if (!widgets || !widgets.length) return [];
    var cloned = JSON.parse(JSON.stringify(widgets));

    // Assign temporary placeholder IDs and build index map
    for (var i = 0; i < cloned.length; i++) {
      cloned[i]._origId = cloned[i].id;
      cloned[i].id = '_tmpl_' + i;
    }

    // Remap parentId references to placeholder IDs
    var origToPlaceholder = {};
    for (var j = 0; j < cloned.length; j++) {
      origToPlaceholder[cloned[j]._origId] = cloned[j].id;
    }
    for (var k = 0; k < cloned.length; k++) {
      if (cloned[k].parentId && origToPlaceholder[cloned[k].parentId]) {
        cloned[k].parentId = origToPlaceholder[cloned[k].parentId];
      }
      delete cloned[k]._origId;

      // Strip content-specific bindings but keep structural source
      var b = cloned[k].binding;
      if (b) {
        if (b.source === 'passage') {
          delete b.paragraphRange;
          delete b.paragraphIndex;
        }
        if (b.source === 'character') {
          delete b.characterKey;
          if (cloned[k].props) cloned[k].props.assetRef = null;
          if (cloned[k].props) cloned[k].props.text = null;
        }
      }

      // Clear sprite asset refs (character-specific)
      if (cloned[k].type === 'sprite' && cloned[k].props) {
        cloned[k].props.assetRef = null;
      }
    }

    return cloned;
  }

  function applyWidgetTemplate(knotName, templateWidgets, canvasOverrides) {
    var scene = getScene(knotName);
    if (!scene) {
      scene = createScene(knotName, 'custom');
      getSceneFile().scenes[knotName] = scene;
    }

    var cloned = JSON.parse(JSON.stringify(templateWidgets));

    // Assign new unique IDs and build remap
    var idMap = {};
    for (var i = 0; i < cloned.length; i++) {
      _widgetCounter++;
      var oldId = cloned[i].id;
      cloned[i].id = 'w_' + _widgetCounter + '_' + Date.now();
      idMap[oldId] = cloned[i].id;
    }

    // Remap parentId references
    for (var j = 0; j < cloned.length; j++) {
      if (cloned[j].parentId && idMap[cloned[j].parentId]) {
        cloned[j].parentId = idMap[cloned[j].parentId];
      }
    }

    scene.widgets = cloned;
    if (canvasOverrides) {
      if (canvasOverrides.background) scene.canvas.background = canvasOverrides.background;
      if (canvasOverrides.backgroundFit) scene.canvas.backgroundFit = canvasOverrides.backgroundFit;
    }

    TSCore.emit('scene:changed', { knotName: knotName, scene: scene });
    scheduleSave();
    return scene;
  }

  function saveCustomStyle(knotName, name) {
    var scene = getScene(knotName);
    if (!scene || !scene.widgets || scene.widgets.length === 0) return null;

    var sf = getSceneFile();
    if (!sf.customStyles) sf.customStyles = [];

    _widgetCounter++;
    var style = {
      id: 'cs_' + _widgetCounter + '_' + Date.now(),
      name: name || 'Untitled Style',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      canvas: {
        background: scene.canvas.background,
        backgroundFit: scene.canvas.backgroundFit || 'cover'
      },
      widgets: sanitizeWidgetsForStyle(scene.widgets)
    };

    sf.customStyles.push(style);
    TSCore.emit('customStyles:changed', {});
    scheduleSave();
    return style;
  }

  function getCustomStyles() {
    return getSceneFile().customStyles || [];
  }

  function getCustomStyle(styleId) {
    var styles = getCustomStyles();
    for (var i = 0; i < styles.length; i++) {
      if (styles[i].id === styleId) return styles[i];
    }
    return null;
  }

  function deleteCustomStyle(styleId) {
    var sf = getSceneFile();
    if (!sf.customStyles) return false;
    sf.customStyles = sf.customStyles.filter(function (s) { return s.id !== styleId; });
    TSCore.emit('customStyles:changed', {});
    scheduleSave();
    return true;
  }

  function renameCustomStyle(styleId, newName) {
    var style = getCustomStyle(styleId);
    if (!style) return false;
    style.name = newName;
    style.updatedAt = Date.now();
    scheduleSave();
    TSCore.emit('customStyles:changed', {});
    return true;
  }

  function updateCustomStyleFromScene(styleId, knotName) {
    var style = getCustomStyle(styleId);
    if (!style) return false;
    var scene = getScene(knotName);
    if (!scene || !scene.widgets) return false;
    style.widgets = sanitizeWidgetsForStyle(scene.widgets);
    style.canvas = {
      background: scene.canvas.background,
      backgroundFit: scene.canvas.backgroundFit || 'cover'
    };
    style.updatedAt = Date.now();
    scheduleSave();
    TSCore.emit('customStyles:changed', {});
    return true;
  }

  function applyCustomStyle(knotName, styleId) {
    var style = getCustomStyle(styleId);
    if (!style) return null;
    return applyWidgetTemplate(knotName, style.widgets, style.canvas);
  }

  function copyLayout(knotName) {
    var scene = getScene(knotName);
    if (!scene || !scene.widgets || scene.widgets.length === 0) return false;
    _layoutClipboard = {
      widgets: sanitizeWidgetsForStyle(scene.widgets),
      canvas: {
        background: scene.canvas.background,
        backgroundFit: scene.canvas.backgroundFit || 'cover',
        typography: scene.canvas.typography ? JSON.parse(JSON.stringify(scene.canvas.typography)) : null
      },
      sourceKnot: knotName
    };
    TSCore.emit('clipboard:layout-copied', { knotName: knotName });
    return true;
  }

  function pasteLayout(knotName) {
    if (!_layoutClipboard) return false;
    var result = applyWidgetTemplate(knotName, _layoutClipboard.widgets, _layoutClipboard.canvas);
    if (result && _layoutClipboard.canvas.typography) {
      result.canvas.typography = JSON.parse(JSON.stringify(_layoutClipboard.canvas.typography));
    }
    return !!result;
  }

  function pasteLayoutToAll() {
    if (!_layoutClipboard) return 0;
    var sf = getSceneFile();
    var knots = state.parsedData && state.parsedData.knots;
    if (!knots) return 0;
    var knotNames = Object.keys(knots);
    var count = 0;
    for (var i = 0; i < knotNames.length; i++) {
      var kn = knotNames[i];
      // Create scene if it doesn't exist
      if (!sf.scenes[kn]) {
        sf.scenes[kn] = createScene(kn);
      }
      var result = applyWidgetTemplate(kn, _layoutClipboard.widgets, _layoutClipboard.canvas);
      if (result && _layoutClipboard.canvas.typography) {
        result.canvas.typography = JSON.parse(JSON.stringify(_layoutClipboard.canvas.typography));
      }
      if (result) count++;
    }
    return count;
  }

  function hasClipboardLayout() {
    return !!_layoutClipboard;
  }

  function getClipboardSource() {
    return _layoutClipboard ? _layoutClipboard.sourceKnot : null;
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
    // Try scene generation from style doc first
    if (window.designerSceneGen && window.designerStyleDoc) {
      window.designerStyleDoc.ensureStyleDoc();
      var generated = window.designerSceneGen.generateScene(knotName);
      if (generated) {
        setScene(knotName, generated);
        return generated;
      }
    }

    // Fallback: empty scene
    var scene = createScene(knotName, templateId || getSceneFile().defaultTemplate);
    setScene(knotName, scene);
    return scene;
  }

  // ── Public API ─────────────────────────────────────────────

  window.designerData = {
    // Schema factories
    createSceneFile: createSceneFile,
    createScene: createScene,
    createWidget: createWidget,
    createZone: createZone,
    createStep: createStep,

    // Scene file
    getSceneFile: getSceneFile,
    getStoryId: function () {
      var sf = getSceneFile();
      // Ensure storyId exists (backwards compat for old scene files)
      if (!sf.storyId) {
        sf.storyId = 'story_' + Date.now() + '_' + Math.random().toString(36).substring(2, 8);
      }
      return sf.storyId;
    },
    getScene: getScene,
    getSceneRaw: getSceneRaw,
    setScene: setScene,
    deleteScene: deleteScene,
    hasScene: hasScene,

    // Override layer
    setOverride: setOverride,
    clearOverride: clearOverride,
    clearAllOverrides: clearAllOverrides,
    isGenerated: isGenerated,
    applyGeneration: applyGeneration,

    // Widgets
    addWidget: addWidget,
    updateWidget: updateWidget,
    removeWidget: removeWidget,
    getWidget: getWidget,
    getChildrenOf: getChildrenOf,
    getRootWidgets: getRootWidgets,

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

    // Custom Styles
    saveCustomStyle: saveCustomStyle,
    getCustomStyles: getCustomStyles,
    getCustomStyle: getCustomStyle,
    deleteCustomStyle: deleteCustomStyle,
    renameCustomStyle: renameCustomStyle,
    updateCustomStyleFromScene: updateCustomStyleFromScene,
    applyCustomStyle: applyCustomStyle,

    // Layout Clipboard
    copyLayout: copyLayout,
    pasteLayout: pasteLayout,
    pasteLayoutToAll: pasteLayoutToAll,
    hasClipboardLayout: hasClipboardLayout,
    getClipboardSource: getClipboardSource,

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
