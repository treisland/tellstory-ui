/* ============================================================
   TellStory Designer — Asset Registry & Import
   Manages images, audio, video assets for scenes.
   Exposes: window.designerAssets
   ============================================================ */
(function () {
  'use strict';

  var MAX_DATA_URL_SIZE = 500000; // ~500KB max for embedded assets
  var THUMB_SIZE = 120;
  var _assetCounter = 0;

  // ── Asset Creation ─────────────────────────────────────────

  function createAssetEntry(type, name, src, metadata) {
    _assetCounter++;
    return {
      id: type.charAt(0) + '_' + _assetCounter + '_' + Date.now(),
      type: type,
      name: name || 'Untitled',
      src: src,
      thumbnail: null,
      metadata: {
        width: (metadata && metadata.width) || null,
        height: (metadata && metadata.height) || null,
        durationMs: (metadata && metadata.durationMs) || null,
        fileSize: (metadata && metadata.fileSize) || null
      }
    };
  }

  // ── Thumbnail Generation ───────────────────────────────────

  function generateThumbnail(src, callback) {
    var img = new Image();
    img.onload = function () {
      var canvas = document.createElement('canvas');
      var scale = Math.min(THUMB_SIZE / img.width, THUMB_SIZE / img.height, 1);
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      var ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      try {
        callback(null, canvas.toDataURL('image/jpeg', 0.6));
      } catch (e) {
        callback(null, null);
      }
    };
    img.onerror = function () {
      callback(null, null);
    };
    img.src = src;
  }

  // ── Import from File ───────────────────────────────────────

  function importFromFile(file, callback) {
    if (!file) { callback(new Error('No file')); return; }

    var type = 'image';
    if (file.type.indexOf('audio') === 0) type = 'audio';
    else if (file.type.indexOf('video') === 0) type = 'video';

    var reader = new FileReader();
    reader.onload = function (e) {
      var dataUrl = e.target.result;
      var entry = createAssetEntry(type, file.name, dataUrl, {
        fileSize: file.size
      });

      if (type === 'image') {
        // Get dimensions and thumbnail
        var img = new Image();
        img.onload = function () {
          entry.metadata.width = img.width;
          entry.metadata.height = img.height;
          generateThumbnail(dataUrl, function (err, thumb) {
            entry.thumbnail = thumb;
            registerAsset(entry);
            callback(null, entry);
          });
        };
        img.onerror = function () {
          registerAsset(entry);
          callback(null, entry);
        };
        img.src = dataUrl;
      } else if (type === 'audio' || type === 'video') {
        var media = document.createElement(type);
        media.onloadedmetadata = function () {
          entry.metadata.durationMs = Math.round(media.duration * 1000);
          if (type === 'video') {
            entry.metadata.width = media.videoWidth;
            entry.metadata.height = media.videoHeight;
          }
          registerAsset(entry);
          callback(null, entry);
        };
        media.onerror = function () {
          registerAsset(entry);
          callback(null, entry);
        };
        media.src = dataUrl;
      } else {
        registerAsset(entry);
        callback(null, entry);
      }
    };
    reader.onerror = function () {
      callback(new Error('Failed to read file'));
    };

    if (file.size > MAX_DATA_URL_SIZE) {
      // Store as object URL instead of data URL for large files
      var objUrl = URL.createObjectURL(file);
      var entry = createAssetEntry(type, file.name, objUrl, { fileSize: file.size });
      entry._isObjectUrl = true;
      registerAsset(entry);
      callback(null, entry);
    } else {
      reader.readAsDataURL(file);
    }
  }

  // ── Import from URL ────────────────────────────────────────

  function importFromUrl(url, name, type, callback) {
    var entry = createAssetEntry(type || 'image', name || url.split('/').pop() || 'asset', url, {});

    if (type === 'image' || !type) {
      var img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = function () {
        entry.metadata.width = img.width;
        entry.metadata.height = img.height;
        generateThumbnail(url, function (err, thumb) {
          entry.thumbnail = thumb;
          registerAsset(entry);
          callback(null, entry);
        });
      };
      img.onerror = function () {
        registerAsset(entry);
        callback(null, entry);
      };
      img.src = url;
    } else {
      registerAsset(entry);
      callback(null, entry);
    }
  }

  // ── Register in Data Layer ─────────────────────────────────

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
          if (entry) results.push(entry);
          pending--;
          if (pending === 0) callback(null, results);
        });
      });
    };
    input.click();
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

  function resolveAssetSrc(ref) {
    // Handle #asset:id references
    if (ref && ref.indexOf('#asset:') === 0) {
      var assetId = ref.substring(7);
      var asset = window.designerData && window.designerData.getAsset(assetId);
      return asset ? asset.src : '';
    }
    return ref || '';
  }

  // ── Public API ─────────────────────────────────────────────

  window.designerAssets = {
    createAssetEntry: createAssetEntry,
    importFromFile: importFromFile,
    importFromUrl: importFromUrl,
    openFilePicker: openFilePicker,
    generateThumbnail: generateThumbnail,
    getAllAssets: getAllAssets,
    getAssetsByType: getAssetsByType,
    resolveAssetSrc: resolveAssetSrc
  };

  console.log('[TellStory] designer-assets.js loaded');
})();
