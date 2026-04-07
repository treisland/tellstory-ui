/* ============================================================
   Firebase Firestore — Story CRUD
   Collection: users/{uid}/stories/{storyId}
   Falls back to localStorage when not authenticated.
   Must load AFTER firebase-auth.js.
   Exposes: window.firebaseDB
   ============================================================ */
(function () {
  'use strict';

  var COLLECTION = 'stories';
  var DEBOUNCE_MS = 30000; // 30s minimum between cloud auto-saves
  var lastCloudSave = 0;
  var pendingSave = null;

  // ── Helpers ─────────────────────────────────────────────
  function getDb() {
    if (!window.firebase || !firebase.firestore) return null;
    return firebase.firestore();
  }

  function getUserStoriesRef() {
    var db = getDb();
    var user = window.firebaseAuth && window.firebaseAuth.getUser();
    if (!db || !user) return null;
    return db.collection('users').doc(user.uid).collection(COLLECTION);
  }

  function sanitizeId(name) {
    return name.replace(/[^a-zA-Z0-9_-]/g, '_').substring(0, 100);
  }

  // ── Save ────────────────────────────────────────────────
  function saveStory(fileName, rawSource, metadata) {
    var ref = getUserStoriesRef();
    if (!ref) {
      return Promise.reject(new Error('Not authenticated'));
    }

    // Firestore 1MB doc limit check (~1M chars)
    if (rawSource.length > 900000) {
      return Promise.reject(new Error('Story too large for cloud save (max ~900KB)'));
    }

    var docId = sanitizeId(fileName || 'untitled');
    var now = firebase.firestore.FieldValue.serverTimestamp();

    var data = {
      fileName: fileName || 'untitled.ink',
      rawSource: rawSource,
      updatedAt: now,
      wordCount: (metadata && metadata.wordCount) || 0,
      knotCount: (metadata && metadata.knotCount) || 0
    };

    TSCore.emit('cloud:saving', { fileName: fileName });

    return ref.doc(docId).set(data, { merge: true }).then(function () {
      // Set createdAt only on first save
      return ref.doc(docId).update({
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      }).catch(function () {
        // createdAt already exists — ignore
      });
    }).then(function () {
      TSCore.emit('cloud:saved', { fileName: fileName, docId: docId });
      return docId;
    }).catch(function (err) {
      TSCore.emit('cloud:error', { fileName: fileName, error: err.message });
      throw err;
    });
  }

  // ── Debounced auto-save (called from editor.js) ─────────
  function autoSaveToCloud(fileName, rawSource, metadata) {
    var now = Date.now();
    if (now - lastCloudSave < DEBOUNCE_MS) {
      // Schedule a trailing save
      if (pendingSave) clearTimeout(pendingSave);
      pendingSave = setTimeout(function () {
        autoSaveToCloud(fileName, rawSource, metadata);
      }, DEBOUNCE_MS - (now - lastCloudSave));
      return;
    }

    if (!window.firebaseAuth || !window.firebaseAuth.isAuthenticated()) return;

    lastCloudSave = now;
    pendingSave = null;
    saveStory(fileName, rawSource, metadata).catch(function (err) {
      console.warn('[TellStory] Cloud auto-save failed:', err.message);
    });
  }

  // ── Load ────────────────────────────────────────────────
  function loadStory(docId) {
    var ref = getUserStoriesRef();
    if (!ref) return Promise.reject(new Error('Not authenticated'));

    return ref.doc(docId).get().then(function (doc) {
      if (!doc.exists) throw new Error('Story not found');
      var data = doc.data();
      data.id = doc.id;
      return data;
    });
  }

  // ── List ────────────────────────────────────────────────
  function listStories(limit) {
    var ref = getUserStoriesRef();
    if (!ref) return Promise.reject(new Error('Not authenticated'));

    return ref.orderBy('updatedAt', 'desc')
      .limit(limit || 20)
      .get()
      .then(function (snapshot) {
        var stories = [];
        snapshot.forEach(function (doc) {
          var data = doc.data();
          data.id = doc.id;
          stories.push(data);
        });
        return stories;
      });
  }

  // ── Delete ──────────────────────────────────────────────
  function deleteStory(docId) {
    var ref = getUserStoriesRef();
    if (!ref) return Promise.reject(new Error('Not authenticated'));

    return ref.doc(docId).delete().then(function () {
      TSCore.emit('cloud:deleted', { docId: docId });
    });
  }

  // ── Rename ──────────────────────────────────────────────
  function renameStory(oldDocId, newFileName) {
    var ref = getUserStoriesRef();
    if (!ref) return Promise.reject(new Error('Not authenticated'));

    // Read old doc, write to new ID, delete old
    return ref.doc(oldDocId).get().then(function (doc) {
      if (!doc.exists) throw new Error('Story not found');
      var data = doc.data();
      data.fileName = newFileName;
      data.updatedAt = firebase.firestore.FieldValue.serverTimestamp();
      var newDocId = sanitizeId(newFileName);
      return ref.doc(newDocId).set(data).then(function () {
        if (newDocId !== oldDocId) {
          return ref.doc(oldDocId).delete();
        }
      }).then(function () {
        return newDocId;
      });
    });
  }

  // ── Snapshots (per-story) ─────────────────────────────────
  var MAX_CLOUD_SNAPSHOTS = 20;

  function getSnapshotsRef(storyFileName) {
    var ref = getUserStoriesRef();
    if (!ref || !storyFileName) return null;
    var storyDocId = sanitizeId(storyFileName);
    return ref.doc(storyDocId).collection('snapshots');
  }

  function saveCloudSnapshot(storyFileName, name, source) {
    var snapRef = getSnapshotsRef(storyFileName);
    if (!snapRef) return Promise.reject(new Error('Not authenticated'));

    return snapRef.add({
      name: name,
      fileName: storyFileName,
      source: source,
      savedAt: firebase.firestore.FieldValue.serverTimestamp()
    }).then(function (docRef) {
      // Enforce max snapshots — delete oldest beyond limit
      return snapRef.orderBy('savedAt', 'desc').get().then(function (snapshot) {
        var batch = getDb().batch();
        var count = 0;
        snapshot.forEach(function (doc) {
          count++;
          if (count > MAX_CLOUD_SNAPSHOTS) {
            batch.delete(doc.ref);
          }
        });
        return batch.commit();
      }).then(function () {
        return docRef.id;
      });
    });
  }

  function listCloudSnapshots(storyFileName) {
    var snapRef = getSnapshotsRef(storyFileName);
    if (!snapRef) return Promise.reject(new Error('Not authenticated'));

    return snapRef.orderBy('savedAt', 'desc').limit(MAX_CLOUD_SNAPSHOTS).get()
      .then(function (snapshot) {
        var results = [];
        snapshot.forEach(function (doc) {
          var data = doc.data();
          data.id = doc.id;
          results.push(data);
        });
        return results;
      });
  }

  function deleteCloudSnapshot(storyFileName, snapshotId) {
    var snapRef = getSnapshotsRef(storyFileName);
    if (!snapRef) return Promise.reject(new Error('Not authenticated'));
    return snapRef.doc(snapshotId).delete();
  }

  // ── Settings Sync ───────────────────────────────────────

  function saveSettings(settings) {
    var db = getDb();
    var user = window.firebaseAuth && window.firebaseAuth.getUser();
    if (!db || !user) return Promise.reject(new Error('Not authenticated'));

    var data = {};
    var keys = Object.keys(settings);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      // Skip functions, undefined, and overly large values
      if (typeof settings[k] === 'function') continue;
      if (settings[k] === undefined) continue;
      data[k] = settings[k];
    }
    data.updatedAt = firebase.firestore.FieldValue.serverTimestamp();

    return db.collection('users').doc(user.uid).collection('settings').doc('prefs').set(data, { merge: true });
  }

  function loadSettings() {
    var db = getDb();
    var user = window.firebaseAuth && window.firebaseAuth.getUser();
    if (!db || !user) return Promise.reject(new Error('Not authenticated'));

    return db.collection('users').doc(user.uid).collection('settings').doc('prefs').get()
      .then(function (doc) {
        if (doc.exists) return doc.data();
        return null;
      });
  }

  // ── Public API ──────────────────────────────────────────
  window.firebaseDB = {
    saveStory: saveStory,
    autoSaveToCloud: autoSaveToCloud,
    loadStory: loadStory,
    listStories: listStories,
    deleteStory: deleteStory,
    renameStory: renameStory,
    saveCloudSnapshot: saveCloudSnapshot,
    listCloudSnapshots: listCloudSnapshots,
    deleteCloudSnapshot: deleteCloudSnapshot,
    // Settings
    saveSettings: saveSettings,
    loadSettings: loadSettings,
    isAuthenticated: function () {
      return window.firebaseAuth && window.firebaseAuth.isAuthenticated();
    }
  };

  console.log('[TellStory] firebase-db.js loaded');
})();
