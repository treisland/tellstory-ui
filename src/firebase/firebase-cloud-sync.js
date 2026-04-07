/* ============================================================
   Firebase Cloud Sync — Scene Data & Assets
   Syncs designer scene data to Firestore subcollections.
   Phase 2: scene data. Phase 4: asset binaries via R2.
   Must load AFTER firebase-db.js and BEFORE firebase-save-menu.js.
   Exposes: window.cloudSync
   ============================================================ */
(function () {
  'use strict';

  var SCENE_CHUNK_SIZE = 800000; // ~800KB per Firestore doc
  var DEBOUNCE_MS = 3000;        // 3s debounce for scene data saves
  var _saveTimer = null;
  var _saving = false;

  // ── Helpers ──────────────────────────────────────────────

  function getDb() {
    if (!window.firebase || !firebase.firestore) return null;
    return firebase.firestore();
  }

  function getUser() {
    return window.firebaseAuth && window.firebaseAuth.getUser();
  }

  function getStoryRef(storyDocId) {
    var db = getDb();
    var user = getUser();
    if (!db || !user) return null;
    return db.collection('users').doc(user.uid).collection('stories').doc(storyDocId);
  }

  function sanitizeDocId(name) {
    return (name || 'untitled').replace(/[^a-zA-Z0-9_-]/g, '_').substring(0, 100);
  }

  function getStoryDocId() {
    var state = window.TSCore && window.TSCore.state;
    return state && state.fileName ? sanitizeDocId(state.fileName) : null;
  }

  // ── Scene Data Save ─────────────────────────────────────

  function saveSceneData(storyDocId) {
    if (!storyDocId) storyDocId = getStoryDocId();
    if (!storyDocId) return Promise.reject(new Error('No story loaded'));

    var storyRef = getStoryRef(storyDocId);
    if (!storyRef) return Promise.reject(new Error('Not authenticated'));

    var state = window.TSCore && window.TSCore.state;
    if (!state || !state.sceneData) return Promise.reject(new Error('No scene data'));

    _saving = true;
    TSCore.emit('cloud:scene-saving', { storyDocId: storyDocId });

    var sceneData = state.sceneData;
    var sceneDataRef = storyRef.collection('sceneData');

    // Build main doc (everything except scenes)
    var mainDoc = {
      version: sceneData.version || 1,
      storyId: sceneData.storyId || null,
      defaultTemplate: sceneData.defaultTemplate || 'visual-novel',
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    };

    // Include styleDoc if it exists (usually 5-15KB)
    if (sceneData.styleDoc) {
      mainDoc.styleDoc = sceneData.styleDoc;
    }

    // Include custom styles if any
    if (sceneData.customStyles) {
      mainDoc.customStyles = sceneData.customStyles;
    }

    // Chunk scenes into multiple docs if needed
    var scenes = sceneData.scenes || {};
    var knotNames = Object.keys(scenes);
    var chunks = [];
    var currentChunk = {};
    var currentSize = 0;

    for (var i = 0; i < knotNames.length; i++) {
      var kn = knotNames[i];
      var sceneJson = JSON.stringify(scenes[kn]);
      var sceneSize = sceneJson.length;

      if (currentSize + sceneSize > SCENE_CHUNK_SIZE && Object.keys(currentChunk).length > 0) {
        chunks.push(currentChunk);
        currentChunk = {};
        currentSize = 0;
      }
      currentChunk[kn] = scenes[kn];
      currentSize += sceneSize;
    }
    if (Object.keys(currentChunk).length > 0) {
      chunks.push(currentChunk);
    }

    // Batch write: main doc + scene chunks
    var batch = getDb().batch();
    batch.set(sceneDataRef.doc('main'), mainDoc, { merge: true });

    for (var c = 0; c < chunks.length; c++) {
      batch.set(sceneDataRef.doc('scenes_' + c), {
        scenes: chunks[c],
        batchIndex: c,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      });
    }

    // Delete any old chunks beyond current count
    // (Simple approach: delete scenes_N for N >= chunks.length, up to 10)
    for (var d = chunks.length; d < chunks.length + 10; d++) {
      batch.delete(sceneDataRef.doc('scenes_' + d));
    }

    // Update story doc flag
    batch.update(storyRef, { hasSceneData: true });

    return batch.commit().then(function () {
      _saving = false;
      console.log('[CloudSync] Scene data saved (' + knotNames.length + ' scenes, ' + chunks.length + ' chunk(s))');
      TSCore.emit('cloud:scene-saved', { storyDocId: storyDocId });
    }).catch(function (err) {
      _saving = false;
      console.warn('[CloudSync] Scene data save failed:', err.message);
      throw err;
    });
  }

  // ── Scene Data Load ─────────────────────────────────────

  function loadSceneData(storyDocId) {
    if (!storyDocId) storyDocId = getStoryDocId();
    if (!storyDocId) return Promise.reject(new Error('No story loaded'));

    var storyRef = getStoryRef(storyDocId);
    if (!storyRef) return Promise.reject(new Error('Not authenticated'));

    var sceneDataRef = storyRef.collection('sceneData');
    var state = window.TSCore && window.TSCore.state;

    return sceneDataRef.get().then(function (snapshot) {
      if (snapshot.empty) {
        console.log('[CloudSync] No cloud scene data for', storyDocId);
        return null;
      }

      var mainDoc = null;
      var sceneChunks = [];

      snapshot.forEach(function (doc) {
        var data = doc.data();
        if (doc.id === 'main') {
          mainDoc = data;
        } else if (doc.id.indexOf('scenes_') === 0) {
          sceneChunks.push(data);
        }
      });

      if (!mainDoc) {
        console.log('[CloudSync] No main doc found');
        return null;
      }

      // Sort chunks by batchIndex
      sceneChunks.sort(function (a, b) {
        return (a.batchIndex || 0) - (b.batchIndex || 0);
      });

      // Reconstruct scene file
      var sceneFile = {
        version: mainDoc.version || 1,
        storyId: mainDoc.storyId || null,
        defaultTemplate: mainDoc.defaultTemplate || 'visual-novel',
        assets: {},
        scenes: {}
      };

      if (mainDoc.styleDoc) sceneFile.styleDoc = mainDoc.styleDoc;
      if (mainDoc.customStyles) sceneFile.customStyles = mainDoc.customStyles;

      // Merge all scene chunks
      for (var c = 0; c < sceneChunks.length; c++) {
        var chunk = sceneChunks[c].scenes || {};
        var knotNames = Object.keys(chunk);
        for (var k = 0; k < knotNames.length; k++) {
          sceneFile.scenes[knotNames[k]] = chunk[knotNames[k]];
        }
      }

      // Apply to state
      state.sceneData = sceneFile;

      var sceneCount = Object.keys(sceneFile.scenes).length;
      console.log('[CloudSync] Scene data loaded (' + sceneCount + ' scenes from ' + sceneChunks.length + ' chunk(s))');

      // Notify designer modules
      TSCore.emit('scene:loaded', { sceneData: sceneFile });

      return sceneFile;
    });
  }

  // ── Debounced Auto-Save ─────────────────────────────────

  function saveSceneDataDebounced() {
    if (_saving) return;
    if (!window.firebaseAuth || !window.firebaseAuth.isAuthenticated()) return;

    clearTimeout(_saveTimer);
    _saveTimer = setTimeout(function () {
      saveSceneData().catch(function (err) {
        console.warn('[CloudSync] Auto-save scene data failed:', err.message);
      });
    }, DEBOUNCE_MS);
  }

  // ── Auto-Load from Cloud on Refresh ──────────────────────
  // When the app loads with a story from auto-save, check if cloud
  // has the same story and sync scene data from it.

  function checkCloudOnLoad() {
    var state = window.TSCore && window.TSCore.state;
    if (!state || !state.fileName) return;
    if (!window.firebaseAuth || !window.firebaseAuth.isAuthenticated()) return;
    if (!window.firebaseDB) return;

    var docId = sanitizeDocId(state.fileName);
    // Load scene data from cloud (silently — don't overwrite Ink source,
    // just pull designer data that may not be in localStorage)
    loadSceneData(docId).catch(function () {
      // No cloud data — that's fine
    });
  }

  // ── Story Lifecycle Hooks ───────────────────────────────

  if (window.TSCore) {
    // When a story is saved to cloud, also sync scene data
    window.TSCore.on('cloud:saved', function (data) {
      if (data && data.docId) {
        saveSceneDataDebounced();
      }
    });

    // When a story is loaded from cloud, load scene data
    window.TSCore.on('cloud:loaded', function (data) {
      if (data && data.docId) {
        loadSceneData(data.docId).catch(function (err) {
          console.warn('[CloudSync] Scene data load after cloud:loaded failed:', err.message);
        });
      }
    });

    // When a story is loaded locally (from file or auto-save), check cloud for scene data
    window.TSCore.on('story:loaded', function () {
      // Delay slightly to let auth resolve
      setTimeout(function () {
        checkCloudOnLoad();
      }, 1500);
    });

    // When auth resolves after page load, check if we have a story that needs cloud scene data
    window.TSCore.on('auth:changed', function (data) {
      var user = data && data.user;
      if (user && user.uid) {
        setTimeout(function () {
          checkCloudOnLoad();
        }, 1000);
      }
    });
  }

  // ── Public API ──────────────────────────────────────────

  window.cloudSync = {
    saveSceneData: saveSceneData,
    loadSceneData: loadSceneData,
    saveSceneDataDebounced: saveSceneDataDebounced,
    getStoryDocId: getStoryDocId
  };

  console.log('[TellStory] firebase-cloud-sync.js loaded');
})();
