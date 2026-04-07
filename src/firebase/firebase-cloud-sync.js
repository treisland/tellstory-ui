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
      // Use syncStory (not just saveSceneData) so pending asset uploads also fire
      syncStory().catch(function (err) {
        console.warn('[CloudSync] Auto-sync failed:', err.message);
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
    // When a story is saved to cloud, sync scene data + assets
    window.TSCore.on('cloud:saved', function (data) {
      if (data && data.docId) {
        // Use full syncStory if worker is configured, otherwise just scene data
        if (getWorkerUrl()) {
          syncStory(data.docId).catch(function (err) {
            console.warn('[CloudSync] Sync failed:', err.message);
          });
        } else {
          saveSceneDataDebounced();
        }
      }
    });

    // When a story is loaded from cloud, load scene data + asset metadata
    window.TSCore.on('cloud:loaded', function (data) {
      if (data && data.docId) {
        loadStory(data.docId).catch(function (err) {
          console.warn('[CloudSync] Load after cloud:loaded failed:', err.message);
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

  // ── Asset Upload to R2 ───────────────────────────────────

  function getWorkerUrl() {
    return (window.firebaseConfig && window.firebaseConfig.workerUrl) || '';
  }

  function getIdToken() {
    if (!window.firebase || !firebase.auth || !firebase.auth().currentUser) {
      return Promise.reject(new Error('Not signed in'));
    }
    return firebase.auth().currentUser.getIdToken();
  }

  function uploadAsset(assetId, callback) {
    var store = window.assetStore;
    if (!store) { callback(new Error('No asset store')); return; }

    store.getMeta(assetId, function (err, meta) {
      if (!meta) { callback(new Error('Asset not found')); return; }
      if (!meta.contentHash) { callback(new Error('No content hash')); return; }
      if (meta.syncState === 'synced' && meta.cloudUrl) { callback(null, meta); return; }

      var workerUrl = getWorkerUrl();
      if (!workerUrl) { callback(new Error('No worker URL configured')); return; }

      var user = getUser();
      if (!user) { callback(new Error('Not authenticated')); return; }

      TSCore.emit('cloud:asset-uploading', { assetId: assetId, name: meta.name });

      getIdToken().then(function (token) {
        // Step 1: POST /api/upload to check dedup and get upload URL
        return fetch(workerUrl + '/api/upload', {
          method: 'POST',
          headers: {
            'Authorization': 'Bearer ' + token,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            hash: meta.contentHash,
            mimeType: meta.mimeType || 'application/octet-stream',
            size: meta.fileSize || 0
          })
        }).then(function (resp) { return resp.json(); })
          .then(function (result) {
            if (result.error) throw new Error(result.error);
            var cloudUrl = result.cloudUrl;

            if (result.alreadyExists) {
              // Already in R2 — just update metadata
              return _updateAssetCloudMeta(assetId, meta, cloudUrl, callback);
            }

            // Step 2: GET binary from IndexedDB and PUT to R2
            store.open().then(function (db) {
              var tx = db.transaction('assetBinaries', 'readonly');
              var req = tx.objectStore('assetBinaries').get(assetId);
              req.onsuccess = function () {
                if (!req.result || !req.result.data) {
                  callback(new Error('No binary data'));
                  return;
                }
                fetch(result.uploadUrl, {
                  method: 'PUT',
                  headers: {
                    'Authorization': 'Bearer ' + token,
                    'Content-Type': meta.mimeType || 'application/octet-stream'
                  },
                  body: req.result.data
                }).then(function (putResp) {
                  if (!putResp.ok) throw new Error('Upload failed: ' + putResp.status);
                  return _updateAssetCloudMeta(assetId, meta, cloudUrl, callback);
                }).catch(function (err) { callback(err); });
              };
              req.onerror = function () { callback(new Error('Failed to read binary')); };
            });
          });
      }).catch(function (err) { callback(err); });
    });
  }

  function _updateAssetCloudMeta(assetId, meta, cloudUrl, callback) {
    // Update local IndexedDB metadata
    window.assetStore.updateMeta(assetId, {
      cloudUrl: cloudUrl,
      syncState: 'synced'
    }, function () {
      // Save asset metadata to Firestore
      var storyDocId = getStoryDocId();
      var storyRef = getStoryRef(storyDocId);
      if (storyRef) {
        var assetDoc = {
          id: meta.id,
          name: meta.name,
          mimeType: meta.mimeType,
          fileSize: meta.fileSize,
          category: meta.category,
          tags: meta.tags || [],
          width: meta.width || null,
          height: meta.height || null,
          contentHash: meta.contentHash,
          scope: meta.scope || 'story',
          storyId: meta.storyId || null,
          cloudUrl: cloudUrl,
          syncState: 'synced',
          updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        };
        storyRef.collection('assets').doc(assetId).set(assetDoc, { merge: true })
          .then(function () {
            TSCore.emit('cloud:asset-uploaded', { assetId: assetId, cloudUrl: cloudUrl });
            console.log('[CloudSync] Asset uploaded:', meta.name);
            callback(null, meta);
          })
          .catch(function (err) { callback(err); });
      } else {
        callback(null, meta);
      }
    });
  }

  // ── Asset Metadata Load from Firestore ──────────────────

  function loadAssetMetadata(storyDocId) {
    if (!storyDocId) storyDocId = getStoryDocId();
    if (!storyDocId) return Promise.reject(new Error('No story loaded'));

    var storyRef = getStoryRef(storyDocId);
    if (!storyRef) return Promise.reject(new Error('Not authenticated'));

    return storyRef.collection('assets').get().then(function (snapshot) {
      if (snapshot.empty) return [];

      var store = window.assetStore;
      if (!store) return [];

      var loaded = [];
      var pending = snapshot.size;

      return new Promise(function (resolve) {
        snapshot.forEach(function (doc) {
          var cloudMeta = doc.data();

          // Check if already exists locally (by contentHash)
          store.getMeta(cloudMeta.id, function (err, localMeta) {
            if (localMeta) {
              // Already exists — just update cloudUrl/syncState if needed
              if (!localMeta.cloudUrl && cloudMeta.cloudUrl) {
                store.updateMeta(cloudMeta.id, {
                  cloudUrl: cloudMeta.cloudUrl,
                  syncState: 'synced'
                }, function () {});
              }
              loaded.push(localMeta);
            } else {
              // New cloud-only asset — create local metadata entry (no binary yet)
              var meta = {
                id: cloudMeta.id,
                name: cloudMeta.name,
                mimeType: cloudMeta.mimeType,
                fileSize: cloudMeta.fileSize || 0,
                category: cloudMeta.category || 'image',
                tags: cloudMeta.tags || [],
                width: cloudMeta.width || null,
                height: cloudMeta.height || null,
                durationMs: null,
                createdAt: Date.now(),
                updatedAt: Date.now(),
                source: 'cloud',
                sourceUrl: null,
                hasBinary: false,
                contentHash: cloudMeta.contentHash,
                scope: cloudMeta.scope || 'story',
                storyId: cloudMeta.storyId || null,
                cloudUrl: cloudMeta.cloudUrl,
                syncState: 'cloud-only'
              };
              // Write metadata to local IDB (no binary)
              store.open().then(function (db) {
                var tx = db.transaction('assets', 'readwrite');
                tx.objectStore('assets').put(meta);
                tx.oncomplete = function () {
                  loaded.push(meta);
                  pending--;
                  if (pending === 0) {
                    console.log('[CloudSync] Asset metadata loaded: ' + loaded.length + ' asset(s)');
                    resolve(loaded);
                  }
                };
                tx.onerror = function () {
                  pending--;
                  if (pending === 0) resolve(loaded);
                };
              });
              return;
            }
            pending--;
            if (pending === 0) {
              console.log('[CloudSync] Asset metadata loaded: ' + loaded.length + ' asset(s)');
              resolve(loaded);
            }
          });
        });
      });
    });
  }

  // ── Full Sync Orchestrator ──────────────────────────────

  function syncStory(storyDocId) {
    if (!storyDocId) storyDocId = getStoryDocId();
    if (!storyDocId) return Promise.reject(new Error('No story loaded'));
    if (!getWorkerUrl()) {
      // No worker configured — just sync scene data
      return saveSceneData(storyDocId);
    }

    // Find local assets that haven't been uploaded
    return new Promise(function (resolve, reject) {
      window.assetStore.getAll(function (err, all) {
        var toUpload = all.filter(function (a) {
          return a.hasBinary && a.contentHash && a.syncState !== 'synced';
        });

        if (toUpload.length === 0) {
          // No assets to upload — just save scene data
          saveSceneData(storyDocId).then(resolve).catch(reject);
          return;
        }

        console.log('[CloudSync] Uploading ' + toUpload.length + ' asset(s)...');
        var uploaded = 0;
        var errors = 0;
        var concurrency = 0;
        var maxConcurrency = 3;
        var queue = toUpload.slice();

        function processQueue() {
          while (concurrency < maxConcurrency && queue.length > 0) {
            concurrency++;
            var asset = queue.shift();
            uploadAsset(asset.id, function (err) {
              concurrency--;
              if (err) {
                errors++;
                console.warn('[CloudSync] Upload failed for', asset.name, err.message);
              } else {
                uploaded++;
              }
              if (queue.length === 0 && concurrency === 0) {
                console.log('[CloudSync] Upload complete: ' + uploaded + ' ok, ' + errors + ' failed');
                // Now save scene data
                saveSceneData(storyDocId).then(function () {
                  TSCore.emit('cloud:synced', { storyDocId: storyDocId, assetCount: uploaded });
                  resolve();
                }).catch(reject);
              } else {
                processQueue();
              }
            });
          }
        }
        processQueue();
      });
    });
  }

  function loadStory(storyDocId) {
    if (!storyDocId) storyDocId = getStoryDocId();
    if (!storyDocId) return Promise.reject(new Error('No story loaded'));

    return Promise.all([
      loadSceneData(storyDocId),
      loadAssetMetadata(storyDocId)
    ]).then(function (results) {
      console.log('[CloudSync] Full load complete');
      return { sceneData: results[0], assets: results[1] };
    });
  }

  // ── Cloud Asset Delete ───────────────────────────────────

  function deleteAssetFromCloud(assetId, meta) {
    var storyDocId = getStoryDocId();
    var promises = [];

    // Delete from Firestore metadata
    if (storyDocId) {
      var storyRef = getStoryRef(storyDocId);
      if (storyRef) {
        promises.push(storyRef.collection('assets').doc(assetId).delete().catch(function (err) {
          console.warn('[CloudSync] Firestore asset delete failed:', err.message);
        }));
      }
    }

    // Delete from R2 via Worker
    var workerUrl = getWorkerUrl();
    if (workerUrl && meta && meta.contentHash) {
      var user = getUser();
      if (user) {
        promises.push(
          getIdToken().then(function (token) {
            return fetch(workerUrl + '/api/asset/' + user.uid + '/' + meta.contentHash, {
              method: 'DELETE',
              headers: { 'Authorization': 'Bearer ' + token }
            });
          }).catch(function (err) {
            console.warn('[CloudSync] R2 asset delete failed:', err.message);
          })
        );
      }
    }

    if (promises.length > 0) {
      Promise.all(promises).then(function () {
        console.log('[CloudSync] Asset deleted from cloud:', assetId);
      });
    }
  }

  // ── Cloud Scene Delete ──────────────────────────────────

  function deleteSceneFromCloud(knotName) {
    var storyDocId = getStoryDocId();
    if (!storyDocId) return;
    var storyRef = getStoryRef(storyDocId);
    if (!storyRef) return;

    // We don't delete individual scene docs — they get overwritten on next saveSceneData.
    // But trigger a save to sync the deletion.
    saveSceneDataDebounced();
  }

  // ── Public API ──────────────────────────────────────────

  window.cloudSync = {
    saveSceneData: saveSceneData,
    loadSceneData: loadSceneData,
    saveSceneDataDebounced: saveSceneDataDebounced,
    uploadAsset: uploadAsset,
    loadAssetMetadata: loadAssetMetadata,
    syncStory: syncStory,
    loadStory: loadStory,
    deleteAssetFromCloud: deleteAssetFromCloud,
    deleteSceneFromCloud: deleteSceneFromCloud,
    getStoryDocId: getStoryDocId
  };

  console.log('[TellStory] firebase-cloud-sync.js loaded');
})();
