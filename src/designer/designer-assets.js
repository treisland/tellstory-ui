/* ============================================================
   TellStory Designer — Asset Registry & Import
   Thin adapter over window.assetStore (IndexedDB).
   Provides backward-compatible API for designer modules.
   Exposes: window.designerAssets
   ============================================================ */
(function () {
  'use strict';

  // ── Adapter: convert assetStore meta to legacy entry shape ──

  function metaToEntry(meta) {
    return {
      id: meta.id,
      type: meta.category || 'image',
      name: meta.name,
      src: '#asset:' + meta.id,
      thumbnail: null,
      source: meta.source || 'local',
      sourceUrl: meta.sourceUrl || null,
      assetlibraryId: meta.assetlibraryId || null,
      assetlibraryFileUrl: meta.assetlibraryFileUrl || null,
      assetlibraryThumbnailUrl: meta.assetlibraryThumbnailUrl || null,
      assetlibraryPendingSync: !!meta.assetlibraryPendingSync,
      metadata: {
        width: meta.width || null,
        height: meta.height || null,
        durationMs: meta.durationMs || null,
        fileSize: meta.fileSize || null
      }
    };
  }

  // ── Import from File ───────────────────────────────────────

  function importFromFile(file, callback) {
    if (!file) { callback(new Error('No file')); return; }

    var store = window.assetStore;
    if (!store) { callback(new Error('Asset store not initialized')); return; }

    var storyId = window.designerData ? window.designerData.getStoryId() : null;
    store.importFile(file, { scope: 'story', storyId: storyId }, function (err, meta) {
      if (err) { callback(err); return; }

      // Also register in designerData for backward compat
      var entry = metaToEntry(meta);
      registerAsset(entry);
      if (window.editor && window.editor.refreshStorageIndicator) window.editor.refreshStorageIndicator();
      callback(null, entry);
    });
  }

  // ── Import from URL ────────────────────────────────────────

  function importFromUrl(url, name, type, callback) {
    var store = window.assetStore;
    if (!store) { callback(new Error('Asset store not initialized')); return; }

    var storyId = window.designerData ? window.designerData.getStoryId() : null;
    store.importUrl(url, {
      name: name || url.split('/').pop().split('?')[0] || 'asset',
      category: type || null,
      scope: 'story',
      storyId: storyId
    }, function (err, meta) {
      if (err) { callback(err); return; }

      var entry = metaToEntry(meta);
      registerAsset(entry);
      callback(null, entry);
    });
  }

  // ── Import from AssetLibrary ───────────────────────────────

  function importFromAssetLibrary(asset, callback) {
    var store = window.assetStore;
    if (!store || !store.importAssetLibraryAsset) { callback(new Error('AssetLibrary import not available')); return; }

    var storyId = window.designerData ? window.designerData.getStoryId() : null;
    store.importAssetLibraryAsset(asset, {
      scope: 'story',
      storyId: storyId
    }, function (err, meta) {
      if (err) { callback(err); return; }

      var entry = metaToEntry(meta);
      registerAsset(entry);
      if (window.assetLibraryClient) window.assetLibraryClient.scheduleReconcile();
      callback(null, entry);
    });
  }

  // ── Register in Designer Data Layer ────────────────────────
  // Keeps designerData.assets in sync for scene file serialization

  function registerAsset(entry) {
    if (window.designerData) {
      window.designerData.setAsset(entry.id, entry);
    }
  }

  // ── File Picker Dialog ─────────────────────────────────────

  function openFilePicker(acceptTypes, callback) {
    var input = document.createElement('input');
    input.type = 'file';
    input.accept = acceptTypes || 'image/*,audio/*,video/*';
    input.multiple = true;
    input.onchange = function () {
      var files = Array.prototype.slice.call(input.files);
      var results = [];
      var pending = files.length;
      if (pending === 0) { callback(null, []); return; }

      files.forEach(function (file) {
        importFromFile(file, function (err, entry) {
          if (err && window.editor && window.editor.showToast) {
            window.editor.showToast(err.message);
          }
          if (entry) results.push(entry);
          pending--;
          if (pending === 0) callback(null, results);
        });
      });
    };
    input.click();
  }

  // ── Thumbnail Generation (delegate to store) ──────────────

  function generateThumbnail(src, callback) {
    // Legacy compat — just generate inline
    var img = new Image();
    img.onload = function () {
      try {
        var canvas = document.createElement('canvas');
        var scale = Math.min(120 / img.width, 120 / img.height, 1);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        var ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        callback(null, canvas.toDataURL('image/jpeg', 0.6));
      } catch (e) { callback(null, null); }
    };
    img.onerror = function () { callback(null, null); };
    img.src = src;
  }

  // ── Get All Assets (convenience) ───────────────────────────

  function getAllAssets() {
    if (!window.designerData) return {};
    return window.designerData.getAssets();
  }

  function getAssetsByType(type) {
    var all = getAllAssets();
    var filtered = {};
    Object.keys(all).forEach(function (id) {
      if (all[id].type === type) filtered[id] = all[id];
    });
    return filtered;
  }

  // ── Resolve Asset Source ───────────────────────────────────
  // Synchronous for backward compat — uses assetStore cache.
  // Call assetStore.prewarm() before rendering for cache hits.

  function resolveAssetSrc(ref) {
    if (!ref) return '';

    // Handle #asset:id references
    if (ref.indexOf('#asset:') === 0) {
      // Try synchronous cache first
      if (window.assetStore) {
        var cached = window.assetStore.resolveSync(ref);
        if (cached) return cached;
      }

      // Legacy fallback: check designerData
      var assetId = ref.substring(7);
      var asset = window.designerData && window.designerData.getAsset(assetId);
      if (asset && asset.src && asset.src.indexOf('#asset:') !== 0) {
        return asset.src;
      }
      return '';
    }

    return ref;
  }

  // ── Public API ─────────────────────────────────────────────

  window.designerAssets = {
    importFromFile: importFromFile,
    importFromUrl: importFromUrl,
    importFromAssetLibrary: importFromAssetLibrary,
    openFilePicker: openFilePicker,
    generateThumbnail: generateThumbnail,
    getAllAssets: getAllAssets,
    getAssetsByType: getAssetsByType,
    resolveAssetSrc: resolveAssetSrc
  };

  console.log('[TellStory] designer-assets.js loaded');
})();
