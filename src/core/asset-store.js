/* ============================================================
   TellStory — Unified Asset Store
   IndexedDB-backed storage for images, audio, video, fonts.
   Shared by editor (characters) and designer (scenes).
   Exposes: window.assetStore
   ============================================================ */
(function () {
  'use strict';

  var DB_NAME = 'tellstory-assets';
  var DB_VERSION = 1;
  var db = null;
  var _counter = 0;

  var STORES = {
    assets: 'assets',
    binaries: 'assetBinaries',
    thumbs: 'assetThumbs'
  };

  // Object URL cache: assetId -> objectUrl
  var _urlCache = {};

  // Predefined tag list (user can add custom tags too)
  var KNOWN_TAGS = [
    'background', 'portrait', 'sprite', 'prop', 'ui',
    'icon', 'logo', 'tileset', 'particle',
    'music', 'sfx', 'ambience', 'voiceover',
    'cutscene', 'font'
  ];

  // ── Open / Init ──────────────────────────────────────────

  function open() {
    if (db) return Promise.resolve(db);
    return new Promise(function (resolve, reject) {
      var req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function (e) {
        var d = e.target.result;
        if (!d.objectStoreNames.contains(STORES.assets)) {
          var store = d.createObjectStore(STORES.assets, { keyPath: 'id' });
          store.createIndex('category', 'category', { unique: false });
        }
        if (!d.objectStoreNames.contains(STORES.binaries)) {
          d.createObjectStore(STORES.binaries, { keyPath: 'id' });
        }
        if (!d.objectStoreNames.contains(STORES.thumbs)) {
          d.createObjectStore(STORES.thumbs, { keyPath: 'id' });
        }
      };
      req.onsuccess = function (e) {
        db = e.target.result;
        resolve(db);
      };
      req.onerror = function (e) {
        console.warn('[AssetStore] IndexedDB open failed:', e.target.error);
        reject(e.target.error);
      };
    });
  }

  // ── ID Generation ────────────────────────────────────────

  function generateId() {
    _counter++;
    return 'ast_' + Date.now() + '_' + _counter;
  }

  // ── Category Detection ───────────────────────────────────

  function detectCategory(mimeType, name) {
    if (!mimeType && name) {
      var ext = (name.split('.').pop() || '').toLowerCase();
      if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp'].indexOf(ext) !== -1) return 'image';
      if (['mp3', 'wav', 'ogg', 'aac', 'flac', 'm4a'].indexOf(ext) !== -1) return 'audio';
      if (['mp4', 'webm', 'mov', 'avi', 'mkv'].indexOf(ext) !== -1) return 'video';
      if (['ttf', 'otf', 'woff', 'woff2'].indexOf(ext) !== -1) return 'font';
      return 'image';
    }
    if (!mimeType) return 'image';
    if (mimeType.indexOf('image') === 0) return 'image';
    if (mimeType.indexOf('audio') === 0) return 'audio';
    if (mimeType.indexOf('video') === 0) return 'video';
    if (mimeType.indexOf('font') === 0) return 'font';
    return 'image';
  }

  // ── Thumbnail Generation ─────────────────────────────────

  var THUMB_SIZE = 120;
  var THUMB_QUALITY = 0.6;

  function generateThumb(src, callback) {
    var img = new Image();
    img.onload = function () {
      try {
        var canvas = document.createElement('canvas');
        var scale = Math.min(THUMB_SIZE / img.width, THUMB_SIZE / img.height, 1);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        var ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        callback(null, canvas.toDataURL('image/jpeg', THUMB_QUALITY));
      } catch (e) {
        callback(null, null);
      }
    };
    img.onerror = function () {
      callback(null, null);
    };
    img.src = src;
  }

  // ── Content Hash (SHA-256) ────────────────────────────────
  // Computes SHA-256 hash of an ArrayBuffer for dedup and cloud-readiness.

  function computeHash(arrayBuf, callback) {
    if (window.crypto && window.crypto.subtle) {
      window.crypto.subtle.digest('SHA-256', arrayBuf).then(function (hashBuf) {
        var bytes = new Uint8Array(hashBuf);
        var hex = '';
        for (var i = 0; i < bytes.length; i++) {
          hex += ('00' + bytes[i].toString(16)).slice(-2);
        }
        callback(hex);
      }).catch(function () {
        callback(null);
      });
    } else {
      // Fallback: no SubtleCrypto (insecure context / old browser)
      callback(null);
    }
  }

  // Check if an asset with the same content hash already exists.
  // Returns the existing meta if found, null otherwise.
  function findByHash(hash, callback) {
    if (!hash) { callback(null); return; }
    getAll(function (err, all) {
      for (var i = 0; i < all.length; i++) {
        if (all[i].contentHash === hash) {
          callback(all[i]);
          return;
        }
      }
      callback(null);
    });
  }

  // ── Data URL Helpers ─────────────────────────────────────

  function dataUrlToArrayBuffer(dataUrl) {
    var parts = dataUrl.split(',');
    var binary = atob(parts[1]);
    var buf = new ArrayBuffer(binary.length);
    var view = new Uint8Array(buf);
    for (var i = 0; i < binary.length; i++) {
      view[i] = binary.charCodeAt(i);
    }
    return buf;
  }

  function arrayBufferToDataUrl(buf, mimeType) {
    var bytes = new Uint8Array(buf);
    var binary = '';
    for (var i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return 'data:' + (mimeType || 'application/octet-stream') + ';base64,' + btoa(binary);
  }

  function getMimeFromDataUrl(dataUrl) {
    var match = dataUrl.match(/^data:([^;,]+)/);
    return match ? match[1] : 'application/octet-stream';
  }

  // ── Import File ──────────────────────────────────────────

  function importFile(file, opts, callback) {
    if (!file) { callback(new Error('No file')); return; }
    opts = opts || {};

    var category = opts.category || detectCategory(file.type, file.name);
    var assetId = generateId();

    var reader = new FileReader();
    reader.onload = function (e) {
      var arrayBuf = e.target.result;

      // Compute content hash for dedup
      computeHash(arrayBuf, function (hash) {
        // Check for duplicate
        if (hash && !opts.skipDedup) {
          findByHash(hash, function (existing) {
            if (existing) {
              // Return existing asset instead of storing duplicate
              console.log('[AssetStore] Dedup: reusing "' + existing.name + '" (hash match)');
              callback(null, existing);
              return;
            }
            _proceedImportFile(assetId, arrayBuf, hash, file, opts, category, callback);
          });
        } else {
          _proceedImportFile(assetId, arrayBuf, hash, file, opts, category, callback);
        }
      });
    };
    reader.onerror = function () {
      callback(new Error('Failed to read file'));
    };
    reader.readAsArrayBuffer(file);
  }

  function _proceedImportFile(assetId, arrayBuf, hash, file, opts, category, callback) {
      var meta = {
        id: assetId,
        name: opts.name || file.name || 'Untitled',
        mimeType: file.type || 'application/octet-stream',
        fileSize: file.size,
        category: category,
        tags: opts.tags || [],
        width: null,
        height: null,
        durationMs: null,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        source: 'file',
        sourceUrl: null,
        hasBinary: true,
        contentHash: hash,
        scope: opts.scope || 'story',
        storyId: opts.storyId || null,
        cloudUrl: null,
        syncState: 'local'
      };

      // Get dimensions for images, duration for audio/video
      if (category === 'image') {
        var blob = new Blob([arrayBuf], { type: meta.mimeType });
        var objUrl = URL.createObjectURL(blob);
        var img = new Image();
        img.onload = function () {
          meta.width = img.width;
          meta.height = img.height;
          URL.revokeObjectURL(objUrl);
          _storeBinaryAndMeta(assetId, arrayBuf, meta, callback);
        };
        img.onerror = function () {
          URL.revokeObjectURL(objUrl);
          _storeBinaryAndMeta(assetId, arrayBuf, meta, callback);
        };
        img.src = objUrl;
      } else if (category === 'audio' || category === 'video') {
        var mediaBlob = new Blob([arrayBuf], { type: meta.mimeType });
        var mediaUrl = URL.createObjectURL(mediaBlob);
        var mediaEl = document.createElement(category === 'video' ? 'video' : 'audio');
        mediaEl.onloadedmetadata = function () {
          meta.durationMs = Math.round(mediaEl.duration * 1000);
          if (category === 'video') {
            meta.width = mediaEl.videoWidth;
            meta.height = mediaEl.videoHeight;
          }
          URL.revokeObjectURL(mediaUrl);
          _storeBinaryAndMeta(assetId, arrayBuf, meta, callback);
        };
        mediaEl.onerror = function () {
          URL.revokeObjectURL(mediaUrl);
          _storeBinaryAndMeta(assetId, arrayBuf, meta, callback);
        };
        mediaEl.src = mediaUrl;
      } else {
        _storeBinaryAndMeta(assetId, arrayBuf, meta, callback);
      }
  }

  // ── Import Data URL (for migration) ──────────────────────

  function importDataUrl(dataUrl, name, opts, callback) {
    if (!dataUrl) { callback(new Error('No data URL')); return; }
    opts = opts || {};

    var mimeType = getMimeFromDataUrl(dataUrl);
    var category = opts.category || detectCategory(mimeType, name);
    var arrayBuf = dataUrlToArrayBuffer(dataUrl);
    var assetId = generateId();

    // Compute hash and check for dedup
    computeHash(arrayBuf, function (hash) {
      if (hash && !opts.skipDedup) {
        findByHash(hash, function (existing) {
          if (existing) {
            callback(null, existing);
            return;
          }
          _proceedImportDataUrl(assetId, dataUrl, arrayBuf, hash, name, opts, mimeType, category, callback);
        });
      } else {
        _proceedImportDataUrl(assetId, dataUrl, arrayBuf, hash, name, opts, mimeType, category, callback);
      }
    });
  }

  function _proceedImportDataUrl(assetId, dataUrl, arrayBuf, hash, name, opts, mimeType, category, callback) {
    var meta = {
      id: assetId,
      name: name || 'Migrated asset',
      mimeType: mimeType,
      fileSize: arrayBuf.byteLength,
      category: category,
      tags: opts.tags || [],
      width: null,
      height: null,
      durationMs: null,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      source: opts.source || 'migrated',
      sourceUrl: null,
      hasBinary: true,
      contentHash: hash,
      scope: opts.scope || 'story',
      storyId: opts.storyId || null,
      cloudUrl: null,
      syncState: 'local'
    };

    // Get image dimensions if applicable
    if (category === 'image') {
      var img = new Image();
      img.onload = function () {
        meta.width = img.width;
        meta.height = img.height;
        _storeBinaryAndMeta(assetId, arrayBuf, meta, callback);
      };
      img.onerror = function () {
        _storeBinaryAndMeta(assetId, arrayBuf, meta, callback);
      };
      img.src = dataUrl;
    } else {
      _storeBinaryAndMeta(assetId, arrayBuf, meta, callback);
    }
  }

  // ── Import URL (no binary stored) ────────────────────────

  function importUrl(url, opts, callback) {
    if (!url) { callback(new Error('No URL')); return; }
    opts = opts || {};

    var name = opts.name || url.split('/').pop().split('?')[0] || 'asset';
    var category = opts.category || detectCategory(null, name);
    var assetId = generateId();

    var meta = {
      id: assetId,
      name: name,
      mimeType: null,
      fileSize: null,
      category: category,
      tags: opts.tags || [],
      width: null,
      height: null,
      durationMs: null,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      source: 'url',
      sourceUrl: url,
      hasBinary: false,
      contentHash: null,
      scope: opts.scope || 'story',
      storyId: opts.storyId || null,
      cloudUrl: null,
      syncState: 'local'
    };

    // Try to get image dimensions and thumbnail
    if (category === 'image') {
      var img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = function () {
        meta.width = img.width;
        meta.height = img.height;
        // Generate thumbnail
        generateThumb(url, function (err, thumbData) {
          _storeMetaAndThumb(assetId, meta, thumbData, callback);
        });
      };
      img.onerror = function () {
        _storeMetaOnly(meta, callback);
      };
      img.src = url;
    } else {
      _storeMetaOnly(meta, callback);
    }
  }

  // ── Internal Store Helpers ───────────────────────────────

  function _storeBinaryAndMeta(assetId, arrayBuf, meta, callback) {
    open().then(function (d) {
      var tx = d.transaction([STORES.assets, STORES.binaries], 'readwrite');
      tx.objectStore(STORES.assets).put(meta);
      tx.objectStore(STORES.binaries).put({ id: assetId, data: arrayBuf });
      tx.oncomplete = function () {
        // Generate thumbnail async (fire-and-forget for images)
        if (meta.category === 'image') {
          var objUrl = URL.createObjectURL(new Blob([arrayBuf], { type: meta.mimeType }));
          generateThumb(objUrl, function (err, thumbData) {
            URL.revokeObjectURL(objUrl);
            if (thumbData) {
              _storeThumb(assetId, thumbData);
            }
          });
        }
        callback(null, meta);
      };
      tx.onerror = function (e) {
        callback(new Error('IDB write failed: ' + e.target.error));
      };
    }).catch(function (e) { callback(e); });
  }

  function _storeMetaAndThumb(assetId, meta, thumbData, callback) {
    open().then(function (d) {
      var stores = [STORES.assets];
      if (thumbData) stores.push(STORES.thumbs);
      var tx = d.transaction(stores, 'readwrite');
      tx.objectStore(STORES.assets).put(meta);
      if (thumbData) {
        tx.objectStore(STORES.thumbs).put({ id: assetId, data: thumbData });
      }
      tx.oncomplete = function () { callback(null, meta); };
      tx.onerror = function (e) { callback(new Error('IDB write failed: ' + e.target.error)); };
    }).catch(function (e) { callback(e); });
  }

  function _storeMetaOnly(meta, callback) {
    open().then(function (d) {
      var tx = d.transaction(STORES.assets, 'readwrite');
      tx.objectStore(STORES.assets).put(meta);
      tx.oncomplete = function () { callback(null, meta); };
      tx.onerror = function (e) { callback(new Error('IDB write failed: ' + e.target.error)); };
    }).catch(function (e) { callback(e); });
  }

  function _storeThumb(assetId, thumbData) {
    open().then(function (d) {
      var tx = d.transaction(STORES.thumbs, 'readwrite');
      tx.objectStore(STORES.thumbs).put({ id: assetId, data: thumbData });
    });
  }

  // ── Retrieval ────────────────────────────────────────────

  function getAll(callback) {
    open().then(function (d) {
      var tx = d.transaction(STORES.assets, 'readonly');
      var req = tx.objectStore(STORES.assets).getAll();
      req.onsuccess = function () { callback(null, req.result || []); };
      req.onerror = function () { callback(null, []); };
    }).catch(function () { callback(null, []); });
  }

  function getByCategory(category, callback) {
    if (!category) { getAll(callback); return; }
    open().then(function (d) {
      var tx = d.transaction(STORES.assets, 'readonly');
      var idx = tx.objectStore(STORES.assets).index('category');
      var req = idx.getAll(category);
      req.onsuccess = function () { callback(null, req.result || []); };
      req.onerror = function () { callback(null, []); };
    }).catch(function () { callback(null, []); });
  }

  function getByTag(tag, callback) {
    getAll(function (err, all) {
      var filtered = all.filter(function (a) {
        return a.tags && a.tags.indexOf(tag) !== -1;
      });
      callback(null, filtered);
    });
  }

  function getByScope(scope, storyId, callback) {
    getAll(function (err, all) {
      var filtered = all.filter(function (a) {
        if (scope === 'global') return a.scope === 'global';
        if (scope === 'story') return a.scope === 'story' && a.storyId === storyId;
        return true;
      });
      callback(null, filtered);
    });
  }

  function getForStory(storyId, callback) {
    getAll(function (err, all) {
      var filtered = all.filter(function (a) {
        return a.scope === 'global' || (a.scope === 'story' && a.storyId === storyId);
      });
      callback(null, filtered);
    });
  }

  function getMeta(assetId, callback) {
    open().then(function (d) {
      var tx = d.transaction(STORES.assets, 'readonly');
      var req = tx.objectStore(STORES.assets).get(assetId);
      req.onsuccess = function () { callback(null, req.result || null); };
      req.onerror = function () { callback(null, null); };
    }).catch(function () { callback(null, null); });
  }

  // ── Resolve Reference ────────────────────────────────────
  // Converts #asset:id -> usable src (object URL or plain URL).
  // Results are cached for performance.

  function resolve(ref, callback) {
    if (!ref) { callback(null, ''); return; }

    // Plain URL / data URL pass-through
    if (ref.indexOf('#asset:') !== 0) { callback(null, ref); return; }

    var assetId = ref.substring(7);

    // Cache hit
    if (_urlCache[assetId]) {
      callback(null, _urlCache[assetId]);
      return;
    }

    getMeta(assetId, function (err, meta) {
      if (!meta) { callback(null, ''); return; }

      // URL-only asset
      if (!meta.hasBinary) {
        var url = meta.sourceUrl || '';
        _urlCache[assetId] = url;
        callback(null, url);
        return;
      }

      // Fetch binary and create object URL
      open().then(function (d) {
        var tx = d.transaction(STORES.binaries, 'readonly');
        var req = tx.objectStore(STORES.binaries).get(assetId);
        req.onsuccess = function () {
          if (!req.result || !req.result.data) { callback(null, ''); return; }
          var blob = new Blob([req.result.data], { type: meta.mimeType || 'application/octet-stream' });
          var objUrl = URL.createObjectURL(blob);
          _urlCache[assetId] = objUrl;
          callback(null, objUrl);
        };
        req.onerror = function () { callback(null, ''); };
      }).catch(function () { callback(null, ''); });
    });
  }

  // Synchronous resolve — returns cached URL or empty string.
  // Must call resolve() or prewarm() first to populate cache.
  function resolveSync(ref) {
    if (!ref) return '';
    if (ref.indexOf('#asset:') !== 0) return ref;
    return _urlCache[ref.substring(7)] || '';
  }

  // ── Prewarm Cache ────────────────────────────────────────
  // Resolve multiple refs in parallel before rendering.

  function prewarm(refs, callback) {
    if (!refs || refs.length === 0) { callback(); return; }

    // Deduplicate and filter to #asset: refs not already cached
    var toResolve = [];
    var seen = {};
    for (var i = 0; i < refs.length; i++) {
      var ref = refs[i];
      if (!ref || ref.indexOf('#asset:') !== 0) continue;
      var id = ref.substring(7);
      if (_urlCache[id] || seen[id]) continue;
      seen[id] = true;
      toResolve.push(ref);
    }

    if (toResolve.length === 0) { callback(); return; }

    var pending = toResolve.length;
    for (var j = 0; j < toResolve.length; j++) {
      resolve(toResolve[j], function () {
        pending--;
        if (pending === 0) callback();
      });
    }
  }

  // ── Thumbnail Retrieval ──────────────────────────────────

  function getThumb(assetId, callback) {
    open().then(function (d) {
      var tx = d.transaction(STORES.thumbs, 'readonly');
      var req = tx.objectStore(STORES.thumbs).get(assetId);
      req.onsuccess = function () {
        callback(null, req.result ? req.result.data : null);
      };
      req.onerror = function () { callback(null, null); };
    }).catch(function () { callback(null, null); });
  }

  // ── Update Metadata ──────────────────────────────────────

  function updateMeta(assetId, changes, callback) {
    getMeta(assetId, function (err, meta) {
      if (!meta) { callback(new Error('Asset not found')); return; }

      if (changes.name !== undefined) meta.name = changes.name;
      if (changes.tags !== undefined) meta.tags = changes.tags;
      if (changes.category !== undefined) meta.category = changes.category;
      if (changes.scope !== undefined) meta.scope = changes.scope;
      if (changes.storyId !== undefined) meta.storyId = changes.storyId;
      meta.updatedAt = Date.now();

      open().then(function (d) {
        var tx = d.transaction(STORES.assets, 'readwrite');
        tx.objectStore(STORES.assets).put(meta);
        tx.oncomplete = function () { callback(null, meta); };
        tx.onerror = function (e) { callback(new Error('Update failed: ' + e.target.error)); };
      }).catch(function (e) { callback(e); });
    });
  }

  // ── Delete ───────────────────────────────────────────────

  function remove(assetId, callback) {
    open().then(function (d) {
      var tx = d.transaction([STORES.assets, STORES.binaries, STORES.thumbs], 'readwrite');
      tx.objectStore(STORES.assets).delete(assetId);
      tx.objectStore(STORES.binaries).delete(assetId);
      tx.objectStore(STORES.thumbs).delete(assetId);

      // Revoke cached object URL
      if (_urlCache[assetId]) {
        URL.revokeObjectURL(_urlCache[assetId]);
        delete _urlCache[assetId];
      }

      tx.oncomplete = function () { callback(null); };
      tx.onerror = function (e) { callback(new Error('Delete failed: ' + e.target.error)); };
    }).catch(function (e) { callback(e); });
  }

  // ── Object URL Cache Management ──────────────────────────

  function revokeAll() {
    var ids = Object.keys(_urlCache);
    for (var i = 0; i < ids.length; i++) {
      URL.revokeObjectURL(_urlCache[ids[i]]);
    }
    _urlCache = {};
  }

  // ── Bundle Export ────────────────────────────────────────

  function exportBundle(assetIds, callback) {
    var fetchIds = assetIds;
    var doExport = function (ids) {
      var bundle = { version: 3, assets: [] };
      if (ids.length === 0) { callback(null, bundle); return; }

      var pending = ids.length;
      var results = [];

      ids.forEach(function (id) {
        getMeta(id, function (err, meta) {
          if (!meta) {
            pending--;
            if (pending === 0) { bundle.assets = results; callback(null, bundle); }
            return;
          }

          if (!meta.hasBinary) {
            results.push({ meta: meta, data: null });
            pending--;
            if (pending === 0) { bundle.assets = results; callback(null, bundle); }
            return;
          }

          // Fetch binary and convert to data URL
          open().then(function (d) {
            var tx = d.transaction(STORES.binaries, 'readonly');
            var req = tx.objectStore(STORES.binaries).get(id);
            req.onsuccess = function () {
              var dataUrl = null;
              if (req.result && req.result.data) {
                dataUrl = arrayBufferToDataUrl(req.result.data, meta.mimeType);
              }
              results.push({ meta: meta, data: dataUrl });
              pending--;
              if (pending === 0) { bundle.assets = results; callback(null, bundle); }
            };
            req.onerror = function () {
              results.push({ meta: meta, data: null });
              pending--;
              if (pending === 0) { bundle.assets = results; callback(null, bundle); }
            };
          });
        });
      });
    };

    if (!fetchIds) {
      // Export all
      getAll(function (err, all) {
        doExport(all.map(function (a) { return a.id; }));
      });
    } else {
      doExport(fetchIds);
    }
  }

  // ── Export Story Bundle ───────────────────────────────────
  // Exports only assets scoped to a specific story (+ optionally global).

  function exportStoryBundle(storyId, includeGlobal, callback) {
    var filter = function (a) {
      if (a.scope === 'story' && a.storyId === storyId) return true;
      if (includeGlobal && a.scope === 'global') return true;
      return false;
    };
    getAll(function (err, all) {
      var ids = all.filter(filter).map(function (a) { return a.id; });
      exportBundle(ids, callback);
    });
  }

  // ── Bundle Import ────────────────────────────────────────

  function importBundle(bundle, callback) {
    if (!bundle || !bundle.assets) { callback(new Error('Invalid bundle')); return; }

    var imported = [];
    var pending = bundle.assets.length;
    if (pending === 0) { callback(null, imported); return; }

    bundle.assets.forEach(function (entry) {
      var opts = {
        tags: entry.meta.tags,
        category: entry.meta.category,
        scope: entry.meta.scope || 'story',
        storyId: entry.meta.storyId || null
      };

      if (entry.data) {
        // Dedup is handled inside importDataUrl via contentHash
        importDataUrl(entry.data, entry.meta.name, opts, function (err, meta) {
          if (meta) imported.push(meta);
          pending--;
          if (pending === 0) callback(null, imported);
        });
      } else if (entry.meta.sourceUrl) {
        importUrl(entry.meta.sourceUrl, {
          name: entry.meta.name,
          tags: opts.tags,
          category: opts.category,
          scope: opts.scope,
          storyId: opts.storyId
        }, function (err, meta) {
          if (meta) imported.push(meta);
          pending--;
          if (pending === 0) callback(null, imported);
        });
      } else {
        pending--;
        if (pending === 0) callback(null, imported);
      }
    });
  }

  // ── Legacy Migration ─────────────────────────────────────
  // Converts base64 data URLs in sceneData.assets and
  // character portraits to IDB-backed assets.

  function migrateFromLegacy(sceneData, characters, callback) {
    var migrated = { scenes: 0, portraits: 0, broken: 0 };
    var tasks = [];

    // Collect scene asset migrations
    if (sceneData && sceneData.assets) {
      Object.keys(sceneData.assets).forEach(function (oldId) {
        var entry = sceneData.assets[oldId];
        if (!entry || !entry.src) return;

        if (entry.src.indexOf('data:') === 0) {
          tasks.push({ type: 'scene-asset', oldId: oldId, entry: entry });
        } else if (entry.src.indexOf('blob:') === 0) {
          // Blob URLs are lost — mark as broken
          migrated.broken++;
        }
      });
    }

    // Collect character portrait migrations
    if (characters && characters.length) {
      characters.forEach(function (ch, charIdx) {
        if (!ch.portraits) return;
        Object.keys(ch.portraits).forEach(function (tier) {
          var val = ch.portraits[tier];
          if (val && val.indexOf('data:') === 0) {
            tasks.push({ type: 'portrait', charIdx: charIdx, tier: tier, dataUrl: val, charKey: ch.key || ch.name });
          }
        });
      });
    }

    if (tasks.length === 0) {
      callback(null, migrated);
      return;
    }

    var pending = tasks.length;

    tasks.forEach(function (task) {
      if (task.type === 'scene-asset') {
        importDataUrl(task.entry.src, task.entry.name || 'Migrated', {
          tags: [],
          category: task.entry.type || detectCategory(getMimeFromDataUrl(task.entry.src), task.entry.name),
          source: 'migrated'
        }, function (err, meta) {
          if (meta) {
            // Rewrite all references from old ID to new asset ref
            _rewriteSceneRefs(sceneData, task.oldId, '#asset:' + meta.id);
            // Remove old asset entry
            delete sceneData.assets[task.oldId];
            migrated.scenes++;
          }
          pending--;
          if (pending === 0) callback(null, migrated);
        });
      } else if (task.type === 'portrait') {
        importDataUrl(task.dataUrl, (task.charKey || 'character') + '_' + task.tier, {
          tags: ['portrait', task.charKey || 'character'],
          category: 'image',
          source: 'migrated'
        }, function (err, meta) {
          if (meta) {
            characters[task.charIdx].portraits[task.tier] = '#asset:' + meta.id;
            migrated.portraits++;
          }
          pending--;
          if (pending === 0) callback(null, migrated);
        });
      }
    });
  }

  // Rewrite all #asset:oldId and asset:oldId references in scene data
  function _rewriteSceneRefs(sceneData, oldId, newRef) {
    if (!sceneData || !sceneData.scenes) return;
    var oldRef1 = '#asset:' + oldId;

    Object.keys(sceneData.scenes).forEach(function (knotName) {
      var scene = sceneData.scenes[knotName];
      if (!scene) return;

      // Background reference
      if (scene.canvas && scene.canvas.background === oldRef1) {
        scene.canvas.background = newRef;
      }

      // Widget references
      if (scene.widgets) {
        scene.widgets.forEach(function (w) {
          if (w.props && w.props.assetRef === oldRef1) {
            w.props.assetRef = newRef;
          }
        });
      }
    });
  }

  // ── Storage Estimate ─────────────────────────────────────

  function getStorageEstimate(callback) {
    if (navigator.storage && navigator.storage.estimate) {
      navigator.storage.estimate().then(function (est) {
        callback(null, {
          used: est.usage || 0,
          quota: est.quota || 0,
          percentUsed: est.quota ? Math.round((est.usage / est.quota) * 100) : 0
        });
      }).catch(function () {
        callback(null, { used: 0, quota: 0, percentUsed: 0 });
      });
    } else {
      callback(null, { used: 0, quota: 0, percentUsed: 0 });
    }
  }

  // ── Public API ───────────────────────────────────────────

  window.assetStore = {
    // Lifecycle
    open: open,

    // Import
    importFile: importFile,
    importDataUrl: importDataUrl,
    importUrl: importUrl,

    // Retrieval
    getAll: getAll,
    getByCategory: getByCategory,
    getByTag: getByTag,
    getByScope: getByScope,
    getForStory: getForStory,
    getMeta: getMeta,
    findByHash: findByHash,

    // Resolution
    resolve: resolve,
    resolveSync: resolveSync,
    prewarm: prewarm,

    // Thumbnails
    getThumb: getThumb,

    // Update
    updateMeta: updateMeta,

    // Delete
    remove: remove,

    // Cache management
    revokeAll: revokeAll,

    // Bundle export/import
    exportBundle: exportBundle,
    exportStoryBundle: exportStoryBundle,
    importBundle: importBundle,

    // Migration
    migrateFromLegacy: migrateFromLegacy,

    // Utility
    getStorageEstimate: getStorageEstimate,
    KNOWN_TAGS: KNOWN_TAGS
  };

  console.log('[TellStory] asset-store.js loaded');
})();
