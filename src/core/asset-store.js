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

  // ── Per-File Size Limits ──────────────────────────────────
  var FILE_SIZE_LIMITS = {
    image: 5 * 1024 * 1024,   // 5 MB
    audio: 10 * 1024 * 1024,  // 10 MB
    video: 25 * 1024 * 1024,  // 25 MB
    font:  2 * 1024 * 1024    // 2 MB
  };

  function _checkFileSize(byteLength, category) {
    var limit = FILE_SIZE_LIMITS[category] || FILE_SIZE_LIMITS.image;
    if (byteLength > limit) {
      var actualMB = (byteLength / (1024 * 1024)).toFixed(1);
      var limitMB = (limit / (1024 * 1024)).toFixed(0);
      return new Error(category.charAt(0).toUpperCase() + category.slice(1) +
        ' file too large (' + actualMB + ' MB). Maximum allowed: ' + limitMB + ' MB.');
    }
    return null;
  }

  // Object URL cache with LRU eviction
  var MAX_CACHED_URLS = 100;
  var _urlCache = {};       // assetId -> objectUrl
  var _urlAccessOrder = []; // most-recently-used at end

  function _cacheUrl(assetId, url) {
    // If already cached, just update access order
    if (_urlCache[assetId]) {
      _touchCache(assetId);
      return;
    }
    _urlCache[assetId] = url;
    _urlAccessOrder.push(assetId);
    // Evict oldest if over limit
    while (_urlAccessOrder.length > MAX_CACHED_URLS) {
      var evictId = _urlAccessOrder.shift();
      if (_urlCache[evictId]) {
        URL.revokeObjectURL(_urlCache[evictId]);
        delete _urlCache[evictId];
      }
    }
  }

  function _touchCache(assetId) {
    var idx = _urlAccessOrder.indexOf(assetId);
    if (idx !== -1) _urlAccessOrder.splice(idx, 1);
    _urlAccessOrder.push(assetId);
  }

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

  // ── Image Auto-Resize ────────────────────────────────────
  // Resizes images larger than MAX dimensions on import to save storage.

  var MAX_IMAGE_WIDTH = 1920;
  var MAX_IMAGE_HEIGHT = 1080;
  var RESIZE_QUALITY = 0.92;

  function resizeImageIfNeeded(arrayBuf, mimeType, maxW, maxH, callback) {
    if (!mimeType || mimeType.indexOf('image') !== 0) { callback(arrayBuf); return; }
    // Don't resize SVGs or GIFs (animated)
    if (mimeType === 'image/svg+xml' || mimeType === 'image/gif') { callback(arrayBuf); return; }

    var blob = new Blob([arrayBuf], { type: mimeType });
    var objUrl = URL.createObjectURL(blob);
    var img = new Image();
    img.onload = function () {
      var w = img.width;
      var h = img.height;
      if (w <= maxW && h <= maxH) {
        // No resize needed
        URL.revokeObjectURL(objUrl);
        callback(arrayBuf);
        return;
      }
      var scale = Math.min(maxW / w, maxH / h);
      var newW = Math.round(w * scale);
      var newH = Math.round(h * scale);
      try {
        var canvas = document.createElement('canvas');
        canvas.width = newW;
        canvas.height = newH;
        var ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, newW, newH);
        var outType = (mimeType === 'image/png') ? 'image/png' : 'image/jpeg';
        canvas.toBlob(function (resizedBlob) {
          URL.revokeObjectURL(objUrl);
          if (!resizedBlob) { callback(arrayBuf); return; }
          var reader = new FileReader();
          reader.onload = function () {
            console.log('[AssetStore] Resized ' + w + 'x' + h + ' -> ' + newW + 'x' + newH +
              ' (' + Math.round(arrayBuf.byteLength / 1024) + 'KB -> ' + Math.round(reader.result.byteLength / 1024) + 'KB)');
            callback(reader.result, newW, newH);
          };
          reader.onerror = function () { callback(arrayBuf); };
          reader.readAsArrayBuffer(resizedBlob);
        }, outType, RESIZE_QUALITY);
      } catch (e) {
        URL.revokeObjectURL(objUrl);
        callback(arrayBuf);
      }
    };
    img.onerror = function () {
      URL.revokeObjectURL(objUrl);
      callback(arrayBuf);
    };
    img.src = objUrl;
  }

  // ── Thumbnail Generation ─────────────────────────────────

  var THUMB_SIZE = 240;
  var THUMB_QUALITY = 0.82;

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
  function findByHash(hash, scope, storyId, callback) {
    if (!hash) { callback(null); return; }
    // Support legacy 2-arg call: findByHash(hash, callback)
    if (typeof scope === 'function') { callback = scope; scope = null; storyId = null; }
    getAll(function (err, all) {
      for (var i = 0; i < all.length; i++) {
        if (all[i].contentHash !== hash) continue;
        // If scope filter provided, only match within same scope+storyId
        if (scope && all[i].scope !== scope) continue;
        if (scope === 'story' && storyId && all[i].storyId !== storyId) continue;
        callback(all[i]);
        return;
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

      // Check file size limit
      var sizeErr = _checkFileSize(arrayBuf.byteLength, category);
      if (sizeErr) { callback(sizeErr); return; }

      // Compute content hash for dedup
      computeHash(arrayBuf, function (hash) {
        // Check for duplicate
        if (hash && !opts.skipDedup) {
          findByHash(hash, opts.scope || 'story', opts.storyId || null, function (existing) {
            if (existing) {
              console.log('[AssetStore] Dedup: reusing "' + existing.name + '" (hash match, same scope)');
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
      var mimeType = file.type || 'application/octet-stream';

      // Auto-resize large images before storing
      var maxW = opts.maxWidth || MAX_IMAGE_WIDTH;
      var maxH = opts.maxHeight || MAX_IMAGE_HEIGHT;
      var doResize = category === 'image' && opts.skipResize !== true;

      var afterResize = function (finalBuf, resizedW, resizedH) {
        var meta = {
          id: assetId,
          name: opts.name || file.name || 'Untitled',
          mimeType: mimeType,
          fileSize: finalBuf.byteLength,
          category: category,
          tags: opts.tags || [],
          width: resizedW || null,
          height: resizedH || null,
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

        // Get dimensions if not already set by resize
        if (category === 'image' && !meta.width) {
          var blob = new Blob([finalBuf], { type: mimeType });
          var objUrl = URL.createObjectURL(blob);
          var img = new Image();
          img.onload = function () {
            meta.width = img.width;
            meta.height = img.height;
            URL.revokeObjectURL(objUrl);
            _storeBinaryAndMeta(assetId, finalBuf, meta, callback);
          };
          img.onerror = function () {
            URL.revokeObjectURL(objUrl);
            _storeBinaryAndMeta(assetId, finalBuf, meta, callback);
          };
          img.src = objUrl;
        } else if (category === 'audio' || category === 'video') {
          var mediaBlob = new Blob([finalBuf], { type: mimeType });
          var mediaUrl = URL.createObjectURL(mediaBlob);
          var mediaEl = document.createElement(category === 'video' ? 'video' : 'audio');
          mediaEl.onloadedmetadata = function () {
            meta.durationMs = Math.round(mediaEl.duration * 1000);
            if (category === 'video') {
              meta.width = mediaEl.videoWidth;
              meta.height = mediaEl.videoHeight;
            }
            URL.revokeObjectURL(mediaUrl);
            _storeBinaryAndMeta(assetId, finalBuf, meta, callback);
          };
          mediaEl.onerror = function () {
            URL.revokeObjectURL(mediaUrl);
            _storeBinaryAndMeta(assetId, finalBuf, meta, callback);
          };
          mediaEl.src = mediaUrl;
        } else {
          _storeBinaryAndMeta(assetId, finalBuf, meta, callback);
        }
      };

      if (doResize) {
        resizeImageIfNeeded(arrayBuf, mimeType, maxW, maxH, afterResize);
      } else {
        afterResize(arrayBuf);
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

    // Check file size limit
    var sizeErr = _checkFileSize(arrayBuf.byteLength, category);
    if (sizeErr) { callback(sizeErr); return; }

    // Compute hash and check for dedup
    computeHash(arrayBuf, function (hash) {
      if (hash && !opts.skipDedup) {
        findByHash(hash, opts.scope || 'story', opts.storyId || null, function (existing) {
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

  // ── Import AssetLibrary Asset (remote reference) ───────────

  function importAssetLibraryAsset(asset, opts, callback) {
    opts = opts || {};
    if (!asset) { callback(new Error('No AssetLibrary asset')); return; }

    var normalized = window.assetLibraryClient && window.assetLibraryClient.normalizeAsset
      ? window.assetLibraryClient.normalizeAsset(asset)
      : asset;
    var assetLibraryId = normalized.id || asset.id;
    var fileUrl = normalized.file_url || normalized.fileUrl || asset.file_url || asset.fileUrl;
    if (!assetLibraryId || !fileUrl) {
      callback(new Error('AssetLibrary selection missing asset ID or file URL'));
      return;
    }

    getAll(function (err, all) {
      for (var i = 0; i < all.length; i++) {
        if (all[i].source !== 'assetlibrary') continue;
        if (String(all[i].assetlibraryId) !== String(assetLibraryId)) continue;
        if (opts.scope && all[i].scope !== opts.scope) continue;
        if ((opts.scope || 'story') === 'story' && opts.storyId && all[i].storyId !== opts.storyId) continue;
        callback(null, all[i]);
        return;
      }

      var assetId = generateId();
      var category = detectCategory(normalized.mime_type || normalized.mimeType, normalized.display_name || normalized.name);
      if (normalized.kind) {
        if (normalized.kind === 'document' || normalized.kind === 'other') category = 'image';
        else category = normalized.kind;
      }

      var meta = {
        id: assetId,
        name: normalized.display_name || normalized.name || ('AssetLibrary ' + assetLibraryId),
        mimeType: normalized.mime_type || normalized.mimeType || null,
        fileSize: normalized.size_bytes || normalized.sizeBytes || null,
        category: category,
        tags: normalized.tags || [],
        collections: normalized.collections || [],
        width: normalized.width || null,
        height: normalized.height || null,
        durationMs: normalized.durationMs || null,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        source: 'assetlibrary',
        sourceUrl: fileUrl,
        thumbnailUrl: normalized.thumbnail_url || normalized.thumbnailUrl || '',
        hasBinary: false,
        contentHash: null,
        scope: opts.scope || 'story',
        storyId: opts.storyId || null,
        cloudUrl: null,
        syncState: 'remote',
        assetlibraryId: String(assetLibraryId),
        assetlibraryFileUrl: fileUrl,
        assetlibraryThumbnailUrl: normalized.thumbnail_url || normalized.thumbnailUrl || '',
        assetlibraryReferenceIds: {},
        assetlibraryPendingSync: false
      };

      _storeMetaOnly(meta, callback);
    });
  }

  // ── Internal Store Helpers ───────────────────────────────

  function _storeBinaryAndMeta(assetId, arrayBuf, meta, callback) {
    open().then(function (d) {
      var tx = d.transaction([STORES.assets, STORES.binaries], 'readwrite');
      tx.objectStore(STORES.assets).put(meta);
      tx.objectStore(STORES.binaries).put({ id: assetId, data: arrayBuf });
      tx.oncomplete = function () {
        _checkStorageQuota();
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
      _touchCache(assetId);
      callback(null, _urlCache[assetId]);
      return;
    }

    getMeta(assetId, function (err, meta) {
      if (!meta) { callback(null, ''); return; }

      // URL-only asset (no binary stored)
      if (!meta.hasBinary && !meta.cloudUrl) {
        var url = meta.sourceUrl || '';
        _cacheUrl(assetId, url);
        callback(null, url);
        return;
      }

      // Cloud-only asset (binary not stored locally, fetch from R2)
      if (!meta.hasBinary && meta.cloudUrl) {
        _fetchFromCloud(assetId, meta, callback);
        return;
      }

      // Fetch binary from local IndexedDB
      open().then(function (d) {
        var tx = d.transaction(STORES.binaries, 'readonly');
        var req = tx.objectStore(STORES.binaries).get(assetId);
        req.onsuccess = function () {
          if (!req.result || !req.result.data) {
            // Binary missing locally — try cloud fallback
            if (meta.cloudUrl) {
              _fetchFromCloud(assetId, meta, callback);
              return;
            }
            callback(null, '');
            return;
          }
          var blob = new Blob([req.result.data], { type: meta.mimeType || 'application/octet-stream' });
          var objUrl = URL.createObjectURL(blob);
          _cacheUrl(assetId, objUrl);
          callback(null, objUrl);
        };
        req.onerror = function () {
          if (meta.cloudUrl) {
            _fetchFromCloud(assetId, meta, callback);
          } else {
            callback(null, '');
          }
        };
      }).catch(function () {
        if (meta.cloudUrl) {
          _fetchFromCloud(assetId, meta, callback);
        } else {
          callback(null, '');
        }
      });
    });
  }

  // ── Cloud Fallback ───────────────────────────────────────
  // Fetches asset binary from R2 via cloudUrl, caches locally.

  function _fetchFromCloud(assetId, meta, callback) {
    if (!meta.cloudUrl) { callback(null, ''); return; }

    console.log('[AssetStore] Fetching from cloud:', meta.name || assetId);
    if (window.TSCore) window.TSCore.emit('cloud:asset-downloading', { assetId: assetId });

    fetch(meta.cloudUrl)
      .then(function (resp) {
        if (!resp.ok) throw new Error('Cloud fetch failed: ' + resp.status);
        return resp.arrayBuffer();
      })
      .then(function (arrayBuf) {
        // Cache binary locally in IndexedDB
        open().then(function (d) {
          var tx = d.transaction(STORES.binaries, 'readwrite');
          tx.objectStore(STORES.binaries).put({ id: assetId, data: arrayBuf });
          tx.oncomplete = function () {
            // Update metadata to reflect local binary
            updateMeta(assetId, { hasBinary: true, syncState: 'cached' }, function () {});
          };
        });

        // Create object URL and return immediately
        var blob = new Blob([arrayBuf], { type: meta.mimeType || 'application/octet-stream' });
        var objUrl = URL.createObjectURL(blob);
        _cacheUrl(assetId, objUrl);

        if (window.TSCore) window.TSCore.emit('cloud:asset-downloaded', { assetId: assetId });
        console.log('[AssetStore] Cached from cloud:', meta.name || assetId);
        callback(null, objUrl);
      })
      .catch(function (err) {
        console.warn('[AssetStore] Cloud fetch failed:', err.message);
        callback(null, '');
      });
  }

  // Synchronous resolve — returns cached URL or empty string.
  // Must call resolve() or prewarm() first to populate cache.
  function resolveSync(ref) {
    if (!ref) return '';
    if (ref.indexOf('#asset:') !== 0) return ref;
    var id = ref.substring(7);
    if (_urlCache[id]) _touchCache(id);
    return _urlCache[id] || '';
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
        if (req.result && req.result.data) {
          callback(null, req.result.data);
          return;
        }
        getMeta(assetId, function (err, meta) {
          callback(null, meta ? (meta.thumbnailUrl || meta.assetlibraryThumbnailUrl || null) : null);
        });
      };
      req.onerror = function () { callback(null, null); };
    }).catch(function () { callback(null, null); });
  }

  // ── Update Metadata ──────────────────────────────────────

  function updateMeta(assetId, changes, callback) {
    getMeta(assetId, function (err, meta) {
      if (!meta) { callback(new Error('Asset not found')); return; }

      Object.keys(changes).forEach(function (key) {
        meta[key] = changes[key];
      });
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

      // Revoke cached object URL and remove from LRU
      if (_urlCache[assetId]) {
        URL.revokeObjectURL(_urlCache[assetId]);
        delete _urlCache[assetId];
        var idx = _urlAccessOrder.indexOf(assetId);
        if (idx !== -1) _urlAccessOrder.splice(idx, 1);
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
    _urlAccessOrder = [];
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

  // ── Asset Usage Tracking ─────────────────────────────────
  // Scans scene data and characters for #asset: references.

  function getUsageMap(callback) {
    var usageMap = {}; // assetId -> { scenes: [], characters: [], count: 0 }

    // Scan scene data
    if (window.designerData) {
      var sf = window.designerData.getSceneFile();
      if (sf && sf.scenes) {
        Object.keys(sf.scenes).forEach(function (knotName) {
          var scene = sf.scenes[knotName];
          if (!scene) return;
          // Canvas background
          _trackRef(usageMap, scene.canvas && scene.canvas.background, 'scene', knotName);
          // Widget refs
          if (scene.widgets) {
            scene.widgets.forEach(function (w) {
              _trackRef(usageMap, w.props && w.props.assetRef, 'scene', knotName);
              _trackRef(usageMap, w.style && w.style.backgroundImage, 'scene', knotName);
            });
          }
        });
      }
      // Location map
      if (sf && sf.styleDoc && sf.styleDoc.background && sf.styleDoc.background.locationMap) {
        Object.keys(sf.styleDoc.background.locationMap).forEach(function (loc) {
          _trackRef(usageMap, sf.styleDoc.background.locationMap[loc], 'location', loc);
        });
      }
    }

    // Scan character portraits
    var state = window.TSCore && window.TSCore.state;
    if (state && state.characters) {
      state.characters.forEach(function (ch) {
        if (!ch.portraits) return;
        Object.keys(ch.portraits).forEach(function (tier) {
          _trackRef(usageMap, ch.portraits[tier], 'character', (ch.key || ch.name) + '/' + tier);
        });
      });
    }

    callback(null, usageMap);
  }

  function _trackRef(map, ref, type, context) {
    if (!ref || ref.indexOf('#asset:') !== 0) return;
    var id = ref.substring(7);
    if (!map[id]) map[id] = { scenes: [], characters: [], locations: [], count: 0 };
    if (type === 'scene' && map[id].scenes.indexOf(context) === -1) map[id].scenes.push(context);
    if (type === 'character' && map[id].characters.indexOf(context) === -1) map[id].characters.push(context);
    if (type === 'location' && map[id].locations.indexOf(context) === -1) map[id].locations.push(context);
    map[id].count++;
  }

  function getUsageReferenceMap(callback) {
    var usageMap = {};

    function add(assetRef, ref) {
      if (!assetRef || assetRef.indexOf('#asset:') !== 0) return;
      var id = assetRef.substring(7);
      if (!usageMap[id]) usageMap[id] = [];
      ref.key = ref.entityType + ':' + ref.entityId + ':' + ref.field;
      usageMap[id].push(ref);
    }

    if (window.designerData) {
      var sf = window.designerData.getSceneFile();
      if (sf && sf.scenes) {
        Object.keys(sf.scenes).forEach(function (knotName) {
          var scene = sf.scenes[knotName];
          if (!scene) return;

          add(scene.canvas && scene.canvas.background, {
            entityType: 'scene',
            entityId: knotName,
            field: 'canvas.background',
            label: knotName + ' background'
          });

          if (scene.widgets) {
            scene.widgets.forEach(function (w) {
              if (!w) return;
              add(w.props && w.props.assetRef, {
                entityType: 'scene_widget',
                entityId: knotName + '/' + (w.id || 'widget'),
                field: 'props.assetRef',
                label: knotName + ' widget asset'
              });
              add(w.style && w.style.backgroundImage, {
                entityType: 'scene_widget',
                entityId: knotName + '/' + (w.id || 'widget'),
                field: 'style.backgroundImage',
                label: knotName + ' widget background'
              });
            });
          }

          if (scene.audio) {
            add(scene.audio.bgm && scene.audio.bgm.assetRef, {
              entityType: 'scene_audio',
              entityId: knotName,
              field: 'bgm',
              label: knotName + ' background music'
            });
            if (scene.audio.sfx) {
              scene.audio.sfx.forEach(function (sfx, idx) {
                add(sfx && sfx.assetRef, {
                  entityType: 'scene_audio',
                  entityId: knotName + '/sfx_' + idx,
                  field: 'sfx',
                  label: knotName + ' sound effect'
                });
              });
            }
          }
        });
      }
      if (sf && sf.styleDoc && sf.styleDoc.background && sf.styleDoc.background.locationMap) {
        Object.keys(sf.styleDoc.background.locationMap).forEach(function (loc) {
          add(sf.styleDoc.background.locationMap[loc], {
            entityType: 'location',
            entityId: loc,
            field: 'background',
            label: loc + ' background'
          });
        });
      }
    }

    var state = window.TSCore && window.TSCore.state;
    if (state && state.characters) {
      state.characters.forEach(function (ch) {
        if (!ch.portraits) return;
        Object.keys(ch.portraits).forEach(function (tier) {
          var key = ch.key || ch.name || 'character';
          add(ch.portraits[tier], {
            entityType: 'character',
            entityId: key,
            field: 'portrait.' + tier,
            label: key + ' ' + tier + ' portrait'
          });
        });
      });
    }

    callback(null, usageMap);
  }

  function getOrphanedAssets(callback) {
    getUsageMap(function (err, usageMap) {
      getAll(function (err, all) {
        var orphaned = all.filter(function (a) {
          return !usageMap[a.id];
        });
        callback(null, orphaned);
      });
    });
  }

  // ── App-Level Storage Limits ──────────────────────────────

  var ACCOUNT_STORAGE_LIMIT = 200 * 1024 * 1024;  // 200 MB
  var STORY_STORAGE_LIMIT = 50 * 1024 * 1024;      // 50 MB per story

  function getAppStorageStats(storyId, callback) {
    if (typeof storyId === 'function') { callback = storyId; storyId = null; }
    if (!storyId && window.designerData) storyId = window.designerData.getStoryId();

    getAll(function (err, allMeta) {
      if (err || !allMeta) { callback(err || new Error('No assets')); return; }

      var stats = {
        storyUsed: 0,
        storyLimit: STORY_STORAGE_LIMIT,
        storyPercent: 0,
        globalUsed: 0,
        otherStoriesUsed: 0,
        accountUsed: 0,
        accountLimit: ACCOUNT_STORAGE_LIMIT,
        accountPercent: 0,
        assetCount: allMeta.length
      };

      for (var i = 0; i < allMeta.length; i++) {
        var size = allMeta[i].fileSize || 0;
        stats.accountUsed += size;
        if (allMeta[i].scope === 'global') {
          stats.globalUsed += size;
        } else if (storyId && allMeta[i].storyId === storyId) {
          stats.storyUsed += size;
        } else {
          stats.otherStoriesUsed += size;
        }
      }

      stats.accountPercent = stats.accountLimit ? Math.round((stats.accountUsed / stats.accountLimit) * 100) : 0;
      stats.storyPercent = stats.storyLimit ? Math.round((stats.storyUsed / stats.storyLimit) * 100) : 0;
      callback(null, stats);
    });
  }

  // ── Storage Quota Warning ────────────────────────────────

  var _lastQuotaWarn = 0;

  function _checkStorageQuota() {
    // Only check once per minute to avoid spamming
    if (Date.now() - _lastQuotaWarn < 60000) return;
    getAppStorageStats(null, function (err, stats) {
      if (err || !stats) return;
      var pct = stats.accountPercent;
      if (pct < 60) return;
      _lastQuotaWarn = Date.now();
      var usedMB = (stats.accountUsed / (1024 * 1024)).toFixed(1);
      var limitMB = (stats.accountLimit / (1024 * 1024)).toFixed(0);
      var msg;
      if (pct >= 95) {
        msg = 'Storage nearly full (' + usedMB + ' / ' + limitMB + ' MB). Free up space to continue importing.';
      } else if (pct >= 80) {
        msg = 'Storage ' + pct + '% full (' + usedMB + ' / ' + limitMB + ' MB). Consider removing unused assets.';
      } else {
        msg = 'Storage at ' + pct + '% (' + usedMB + ' / ' + limitMB + ' MB).';
      }
      console.warn('[AssetStore] ' + msg);
      if (window.editor && window.editor.showToast) {
        window.editor.showToast(msg);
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

  // ── Platform Catalog ──────────────────────────────────────

  var _platformCatalog = null;
  var _catalogFetchTime = 0;
  var CATALOG_CACHE_MS = 60 * 60 * 1000; // 1 hour

  function fetchPlatformCatalog(workerUrl, callback) {
    if (!workerUrl) {
      // Try to get from firebase config
      workerUrl = window.firebaseConfig && window.firebaseConfig.workerUrl;
    }
    if (!workerUrl) {
      callback(null, _platformCatalog || []);
      return;
    }

    // Check memory cache
    if (_platformCatalog && (Date.now() - _catalogFetchTime) < CATALOG_CACHE_MS) {
      callback(null, _platformCatalog);
      return;
    }

    // Check localStorage cache
    try {
      var cached = localStorage.getItem('ts_platform_catalog');
      var cachedTime = parseInt(localStorage.getItem('ts_platform_catalog_time') || '0', 10);
      if (cached && (Date.now() - cachedTime) < CATALOG_CACHE_MS) {
        var parsed = JSON.parse(cached);
        _platformCatalog = parsed.assets || [];
        _catalogFetchTime = cachedTime;
        callback(null, _platformCatalog);
        return;
      }
    } catch (e) { /* ignore parse errors */ }

    // Fetch from worker
    var url = workerUrl.replace(/\/$/, '') + '/api/platform/catalog';
    var xhr = new XMLHttpRequest();
    xhr.open('GET', url, true);
    xhr.onload = function () {
      if (xhr.status === 200) {
        try {
          var data = JSON.parse(xhr.responseText);
          _platformCatalog = data.assets || [];
          _catalogFetchTime = Date.now();
          localStorage.setItem('ts_platform_catalog', xhr.responseText);
          localStorage.setItem('ts_platform_catalog_time', String(_catalogFetchTime));
          callback(null, _platformCatalog);
        } catch (e) {
          console.warn('[AssetStore] Failed to parse platform catalog:', e);
          callback(null, _platformCatalog || []);
        }
      } else {
        console.warn('[AssetStore] Platform catalog fetch failed:', xhr.status);
        callback(null, _platformCatalog || []);
      }
    };
    xhr.onerror = function () {
      console.warn('[AssetStore] Platform catalog fetch error');
      callback(null, _platformCatalog || []);
    };
    xhr.send();
  }

  function getPlatformCatalog() {
    return _platformCatalog || [];
  }

  // ── Public API ───────────────────────────────────────────

  window.assetStore = {
    // Lifecycle
    open: open,

    // Import
    importFile: importFile,
    importDataUrl: importDataUrl,
    importUrl: importUrl,
    importAssetLibraryAsset: importAssetLibraryAsset,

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

    // Usage tracking
    getUsageMap: getUsageMap,
    getUsageReferenceMap: getUsageReferenceMap,
    getOrphanedAssets: getOrphanedAssets,

    // Platform catalog
    fetchPlatformCatalog: fetchPlatformCatalog,
    getPlatformCatalog: getPlatformCatalog,

    // Utility
    getStorageEstimate: getStorageEstimate,
    getAppStorageStats: getAppStorageStats,
    ACCOUNT_STORAGE_LIMIT: ACCOUNT_STORAGE_LIMIT,
    STORY_STORAGE_LIMIT: STORY_STORAGE_LIMIT,
    KNOWN_TAGS: KNOWN_TAGS,
    FILE_SIZE_LIMITS: FILE_SIZE_LIMITS
  };

  console.log('[TellStory] asset-store.js loaded');
})();
