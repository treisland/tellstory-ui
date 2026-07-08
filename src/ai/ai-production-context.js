/* ============================================================
   TellStory AI — Production Context
   Story, scene, asset, and export-readiness diagnostics for
   advisory AI commands.
   ============================================================ */
(function () {
  'use strict';

  var META_KEYS = ['LOCATION', 'CHARACTER', 'MOOD', 'BACKGROUND', 'MUSIC', 'SFX', 'DAY', 'LAYOUT'];
  var ASSET_REF_RE = /#asset:([A-Za-z0-9_.:-]+)/g;

  function compactList(items, limit) {
    items = items || [];
    var max = limit || 8;
    var slice = items.slice(0, max);
    if (items.length > max) slice.push('+' + (items.length - max) + ' more');
    return slice;
  }

  function getEditorState() {
    return window.editor && window.editor.state ? window.editor.state : {};
  }

  function getParsedData() {
    var state = getEditorState();
    return state.parsedData || { knots: {} };
  }

  function getEffectiveMeta(knot, key, parsedData) {
    if (!knot) return '';
    if (window.TSCore && window.TSCore.getEffectiveKnotMeta) {
      return window.TSCore.getEffectiveKnotMeta(knot, key, parsedData) || '';
    }
    if (window.TSCore && window.TSCore.getKnotMeta) {
      return window.TSCore.getKnotMeta(knot, key) || '';
    }
    return '';
  }

  function summarizeKnots(parsedData) {
    var knots = (parsedData && parsedData.knots) || {};
    var names = Object.keys(knots);
    var types = {};
    var choiceCount = 0;
    var endingCount = 0;
    var characterNames = {};
    var locations = {};
    var moods = {};

    for (var i = 0; i < names.length; i++) {
      var knot = knots[names[i]] || {};
      var type = knot.type || 'plot';
      types[type] = (types[type] || 0) + 1;
      choiceCount += (knot.choices || []).length;
      if (type === 'ending' || (knot.diverts || []).indexOf('END') !== -1) endingCount++;

      var character = getEffectiveMeta(knot, 'CHARACTER', parsedData);
      var location = getEffectiveMeta(knot, 'LOCATION', parsedData);
      var mood = getEffectiveMeta(knot, 'MOOD', parsedData);
      if (character) characterNames[character] = true;
      if (location) locations[location] = true;
      if (mood) moods[mood] = true;
    }

    return {
      knotCount: names.length,
      choiceCount: choiceCount,
      endingCount: endingCount,
      typeCounts: types,
      characters: Object.keys(characterNames),
      locations: Object.keys(locations),
      moods: Object.keys(moods)
    };
  }

  function summarizeValidation(state) {
    var validation = state.validationResults || {};
    var errors = validation.errors || [];
    var warnings = validation.warnings || [];
    function issueLine(issue) {
      return (issue.knot ? issue.knot + ': ' : '') + (issue.message || issue.type || 'Issue');
    }
    return {
      errorCount: errors.length,
      warningCount: warnings.length,
      errors: compactList(errors.map(issueLine), 8),
      warnings: compactList(warnings.map(issueLine), 8)
    };
  }

  function collectAssetRefs(value, refs) {
    refs = refs || {};
    if (value == null) return refs;
    if (typeof value === 'string') {
      var match;
      ASSET_REF_RE.lastIndex = 0;
      while ((match = ASSET_REF_RE.exec(value)) !== null) refs[match[1]] = true;
      return refs;
    }
    if (Array.isArray(value)) {
      for (var i = 0; i < value.length; i++) collectAssetRefs(value[i], refs);
      return refs;
    }
    if (typeof value === 'object') {
      var keys = Object.keys(value);
      for (var k = 0; k < keys.length; k++) collectAssetRefs(value[keys[k]], refs);
    }
    return refs;
  }

  function summarizeDesigner(parsedData, selectedKnot) {
    var result = {
      sceneCount: 0,
      missingSceneCount: 0,
      missingScenes: [],
      currentScene: null,
      widgetCount: 0,
      assetRefs: []
    };
    if (!window.designerData || !window.designerData.getSceneFile) return result;

    var sceneFile = window.designerData.getSceneFile() || {};
    var scenes = sceneFile.scenes || {};
    var knots = (parsedData && parsedData.knots) || {};
    var knotNames = Object.keys(knots);
    var refs = {};

    result.sceneCount = Object.keys(scenes).length;
    for (var i = 0; i < knotNames.length; i++) {
      if (!scenes[knotNames[i]]) result.missingScenes.push(knotNames[i]);
    }
    result.missingSceneCount = result.missingScenes.length;

    var sceneKeys = Object.keys(scenes);
    for (var s = 0; s < sceneKeys.length; s++) {
      var scene = scenes[sceneKeys[s]];
      collectAssetRefs(scene, refs);
      result.widgetCount += (scene.widgets || []).length;
    }

    if (selectedKnot && scenes[selectedKnot]) {
      result.currentScene = {
        knotName: selectedKnot,
        layout: scenes[selectedKnot].templateId || scenes[selectedKnot].layout || '',
        widgetCount: (scenes[selectedKnot].widgets || []).length,
        hasBackground: !!(scenes[selectedKnot].canvas && scenes[selectedKnot].canvas.background)
      };
    }

    result.assetRefs = Object.keys(refs);
    result.missingScenes = compactList(result.missingScenes, 10);
    return result;
  }

  function assetEntry(assetId) {
    if (!window.designerData || !window.designerData.getAsset) return null;
    return window.designerData.getAsset(assetId);
  }

  function summarizeAssets(assetRefs) {
    var refs = assetRefs || [];
    var linked = [];
    var pending = [];
    var missing = [];
    var remoteOnly = [];

    for (var i = 0; i < refs.length; i++) {
      var id = refs[i];
      var asset = assetEntry(id);
      if (!asset) {
        missing.push(id);
        continue;
      }
      if (asset.source === 'assetlibrary') {
        linked.push(asset.displayName || asset.name || id);
        if (asset.assetlibraryPendingSync) pending.push(asset.displayName || asset.name || id);
        if (!asset.dataUrl && !asset.blob && (asset.assetlibraryFileUrl || asset.sourceUrl || asset.src)) {
          remoteOnly.push(asset.displayName || asset.name || id);
        }
        if (!asset.assetlibraryFileUrl && !asset.sourceUrl && !asset.src) missing.push(asset.displayName || asset.name || id);
      }
    }

    return {
      referencedCount: refs.length,
      linkedCount: linked.length,
      linked: compactList(linked, 8),
      pendingSync: compactList(pending, 8),
      missing: compactList(missing, 8),
      remoteOnly: compactList(remoteOnly, 8)
    };
  }

  function selectedSceneMeta(parsedData, selectedKnot) {
    var knots = (parsedData && parsedData.knots) || {};
    var knot = selectedKnot ? knots[selectedKnot] : null;
    var meta = {};
    if (!knot) return meta;
    for (var i = 0; i < META_KEYS.length; i++) {
      var value = getEffectiveMeta(knot, META_KEYS[i], parsedData);
      if (value) meta[META_KEYS[i]] = value;
    }
    return meta;
  }

  function build(ctx) {
    var state = getEditorState();
    var parsedData = getParsedData();
    var selectedKnot = (ctx && ctx.knotName) || state.selectedKnot || '';
    var designer = summarizeDesigner(parsedData, selectedKnot);
    var assets = summarizeAssets(designer.assetRefs);
    var assetLibraryEnabled = !!(window.assetLibraryClient && window.assetLibraryClient.isEnabled && window.assetLibraryClient.isEnabled());

    return {
      story: {
        title: state.fileName || 'Untitled story',
        startKnot: parsedData.startKnot || 'start',
        selectedKnot: selectedKnot || '',
        overview: summarizeKnots(parsedData)
      },
      currentScene: {
        knotName: selectedKnot || '',
        metadata: selectedSceneMeta(parsedData, selectedKnot),
        sourcePreview: (ctx && ctx.knotSource ? ctx.knotSource : '').split('\n').slice(0, 16).join('\n')
      },
      validation: summarizeValidation(state),
      designer: designer,
      assets: assets,
      assetLibrary: {
        enabled: assetLibraryEnabled,
        linkedCount: assets.linkedCount,
        pendingSyncCount: assets.pendingSync.length
      },
      exportReadiness: {
        warningCount: designer.missingSceneCount + assets.missing.length + assets.remoteOnly.length + assets.pendingSync.length,
        missingDesignedScenes: designer.missingSceneCount,
        remoteOnlyAssets: assets.remoteOnly,
        pendingSyncAssets: assets.pendingSync,
        missingAssets: assets.missing
      }
    };
  }

  function formatMap(map) {
    var keys = Object.keys(map || {});
    if (!keys.length) return 'none';
    return keys.map(function (key) { return key + ': ' + map[key]; }).join(', ');
  }

  function formatObject(obj) {
    var keys = Object.keys(obj || {});
    if (!keys.length) return 'none';
    return keys.map(function (key) { return key + ': ' + obj[key]; }).join(', ');
  }

  function buildMarkdown(ctx) {
    var report = build(ctx);
    var overview = report.story.overview;
    var lines = [
      '--- TellStory Production Diagnostics ---',
      'Story: ' + report.story.title,
      'Start knot: ' + report.story.startKnot,
      'Selected knot: ' + (report.story.selectedKnot || 'none'),
      'Knots: ' + overview.knotCount + ', choices: ' + overview.choiceCount + ', endings: ' + overview.endingCount,
      'Types: ' + formatMap(overview.typeCounts),
      'Characters: ' + (compactList(overview.characters, 8).join(', ') || 'none tagged'),
      'Locations: ' + (compactList(overview.locations, 8).join(', ') || 'none tagged'),
      'Moods: ' + (compactList(overview.moods, 8).join(', ') || 'none tagged'),
      '',
      '--- Current Scene ---',
      'Metadata: ' + formatObject(report.currentScene.metadata),
      report.designer.currentScene
        ? 'Designer scene: ' + report.designer.currentScene.widgetCount + ' widget(s), background: ' + (report.designer.currentScene.hasBackground ? 'yes' : 'no')
        : 'Designer scene: none for selected knot',
      report.currentScene.sourcePreview ? 'Source preview:\n' + report.currentScene.sourcePreview : 'Source preview: unavailable',
      '',
      '--- Validation ---',
      'Errors: ' + report.validation.errorCount + ', warnings: ' + report.validation.warningCount,
      report.validation.errors.length ? 'Error samples: ' + report.validation.errors.join(' | ') : 'Error samples: none',
      report.validation.warnings.length ? 'Warning samples: ' + report.validation.warnings.join(' | ') : 'Warning samples: none',
      '',
      '--- Designer And Assets ---',
      'Designed scenes: ' + report.designer.sceneCount + ', missing designed scenes: ' + report.designer.missingSceneCount,
      report.designer.missingScenes.length ? 'Missing scene samples: ' + report.designer.missingScenes.join(', ') : 'Missing scene samples: none',
      'Widgets: ' + report.designer.widgetCount + ', asset refs: ' + report.assets.referencedCount,
      'Linked AssetLibrary assets: ' + report.assets.linkedCount + (report.assets.linked.length ? ' (' + report.assets.linked.join(', ') + ')' : ''),
      report.assets.remoteOnly.length ? 'Remote-only linked assets: ' + report.assets.remoteOnly.join(', ') : 'Remote-only linked assets: none',
      report.assets.pendingSync.length ? 'Pending sync assets: ' + report.assets.pendingSync.join(', ') : 'Pending sync assets: none',
      report.assets.missing.length ? 'Missing asset refs: ' + report.assets.missing.join(', ') : 'Missing asset refs: none',
      '',
      '--- Export Readiness ---',
      'Warning signals: ' + report.exportReadiness.warningCount,
      'AssetLibrary enabled: ' + (report.assetLibrary.enabled ? 'yes' : 'no')
    ];
    return lines.join('\n');
  }

  window.aiProductionContext = {
    build: build,
    buildMarkdown: buildMarkdown,
    _test: {
      summarizeKnots: summarizeKnots,
      collectAssetRefs: collectAssetRefs,
      summarizeAssets: summarizeAssets
    }
  };

  console.log('[TellStory] ai-production-context.js loaded');
})();
