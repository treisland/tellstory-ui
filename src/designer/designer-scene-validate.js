/* ============================================================
   TellStory Designer — Scene Validation
   Compares scene content snapshots against current Ink content.
   Detects drift and staleness.
   Exposes: window.designerSceneValidate
   ============================================================ */
(function () {
  'use strict';

  var state = window.TSCore.state;
  var _cache = {};       // knotName -> validation result
  var _cacheDirty = true;

  // Invalidate cache on story edits or scene changes
  TSCore.on('story:edited', function () { _cacheDirty = true; _cache = {}; });
  TSCore.on('story:loaded', function () { _cacheDirty = true; _cache = {}; });
  TSCore.on('scene:changed', function (data) {
    if (data && data.knotName) delete _cache[data.knotName];
  });

  // ── Validate Single Scene ──────────────────────────────────

  function validateScene(knotName) {
    // Return cached result if available
    if (_cache[knotName] && !_cacheDirty) return _cache[knotName];

    var result = { valid: true, stale: false, issues: [], knotName: knotName };

    var scene = window.designerData && window.designerData.getScene(knotName);
    if (!scene) {
      result.issues.push({ type: 'no-scene', severity: 'info', message: 'No scene designed for this knot.' });
      _cache[knotName] = result;
      return result;
    }

    // Only validate generated scenes (manual scenes have no snapshot)
    if (!scene.generated || !scene.generated.contentSnapshot) {
      _cache[knotName] = result;
      return result;
    }

    var snapshot = scene.generated.contentSnapshot;
    var parsedKnot = state.parsedData && state.parsedData.knots && state.parsedData.knots[knotName];

    // Knot was deleted from story
    if (!parsedKnot) {
      result.valid = false;
      result.stale = true;
      result.issues.push({ type: 'knot-missing', severity: 'error', message: 'Knot "' + knotName + '" no longer exists in the story.' });
      _cache[knotName] = result;
      return result;
    }

    var current = window.designerSceneGen ? window.designerSceneGen.estimateInkContent(parsedKnot) : null;
    var currentMeta = window.designerSceneGen ? window.designerSceneGen.extractKnotMeta(parsedKnot) : {};

    if (!current) {
      _cache[knotName] = result;
      return result;
    }

    // Paragraph count mismatch
    if (snapshot.paragraphCount !== current.paragraphCount) {
      result.stale = true;
      result.issues.push({
        type: 'paragraph-count',
        severity: 'warning',
        message: 'Expected ' + snapshot.paragraphCount + ' paragraph(s), now has ' + current.paragraphCount + '.',
        expected: snapshot.paragraphCount,
        actual: current.paragraphCount
      });
    }

    // Choice count mismatch
    if (snapshot.choiceCount !== current.choiceCount) {
      result.stale = true;
      var severity = current.choiceCount === 0 && snapshot.choiceCount > 0 ? 'error' : 'warning';
      result.issues.push({
        type: 'choice-count',
        severity: severity,
        message: 'Expected ' + snapshot.choiceCount + ' choice(s), now has ' + current.choiceCount + '.',
        expected: snapshot.choiceCount,
        actual: current.choiceCount
      });
    }

    // Character changed
    var oldChar = (snapshot.character || '').toLowerCase();
    var newChar = (currentMeta.character || '').toLowerCase();
    if (oldChar !== newChar) {
      result.stale = true;
      result.issues.push({
        type: 'character-changed',
        severity: 'info',
        message: 'Character changed from "' + (snapshot.character || 'none') + '" to "' + (currentMeta.character || 'none') + '".',
        expected: snapshot.character,
        actual: currentMeta.character
      });
    }

    // Location changed
    var oldLoc = (snapshot.location || '').toLowerCase();
    var newLoc = (currentMeta.location || '').toLowerCase();
    if (oldLoc !== newLoc) {
      result.stale = true;
      result.issues.push({
        type: 'location-changed',
        severity: 'warning',
        message: 'Location changed from "' + (snapshot.location || 'none') + '" to "' + (currentMeta.location || 'none') + '".',
        expected: snapshot.location,
        actual: currentMeta.location
      });
    }

    // Mood changed
    var oldMood = (snapshot.mood || '').toLowerCase();
    var newMood = (currentMeta.mood || '').toLowerCase();
    if (oldMood !== newMood) {
      result.issues.push({
        type: 'mood-changed',
        severity: 'info',
        message: 'Mood changed from "' + (snapshot.mood || 'default') + '" to "' + (currentMeta.mood || 'default') + '".',
        expected: snapshot.mood,
        actual: currentMeta.mood
      });
    }

    // Knot type changed
    if (snapshot.knotType && currentMeta.type && snapshot.knotType !== currentMeta.type) {
      result.issues.push({
        type: 'type-changed',
        severity: 'info',
        message: 'Knot type changed from "' + snapshot.knotType + '" to "' + currentMeta.type + '".'
      });
    }

    result.valid = !result.issues.some(function (i) { return i.severity === 'error'; });
    _cache[knotName] = result;
    return result;
  }

  // ── Validate All Scenes ────────────────────────────────────

  function validateAllScenes() {
    var results = {};
    if (!window.designerData) return results;

    var sf = window.designerData.getSceneFile();
    if (!sf || !sf.scenes) return results;

    Object.keys(sf.scenes).forEach(function (knotName) {
      results[knotName] = validateScene(knotName);
    });

    _cacheDirty = false;
    return results;
  }

  // ── Quick Staleness Check ──────────────────────────────────

  function isStale(knotName) {
    var result = validateScene(knotName);
    return result.stale;
  }

  // ── Summary Stats ──────────────────────────────────────────

  function getSummary() {
    var results = validateAllScenes();
    var summary = { total: 0, valid: 0, stale: 0, errors: 0, noScene: 0 };
    Object.keys(results).forEach(function (k) {
      var r = results[k];
      summary.total++;
      if (r.stale) summary.stale++;
      if (!r.valid) summary.errors++;
      if (r.issues.some(function (i) { return i.type === 'no-scene'; })) summary.noScene++;
      if (r.valid && !r.stale) summary.valid++;
    });
    return summary;
  }

  // ── Public API ─────────────────────────────────────────────

  window.designerSceneValidate = {
    validateScene: validateScene,
    validateAllScenes: validateAllScenes,
    isStale: isStale,
    getSummary: getSummary
  };

  console.log('[TellStory] designer-scene-validate.js loaded');
})();
