/* ============================================================
   TellStory Project Store — Unified IndexedDB & Project ID
   Migrates heavy localStorage buckets (autosaves, snapshots,
   scenes, characters, publish) into `tellstory-projects` IDB
   and provides stable UUID projectId across modules.
   Exposes: window.tellstoryProjectStore
   ============================================================ */
(function () {
  'use strict';

  var DB_NAME = 'tellstory-projects';
  var DB_VERSION = 1;
  var CURRENT_ID_KEY = 'tellstory_current_project_id';

  var STORES = {
    projects: 'projects',
    autosaves: 'autosaves',
    snapshots: 'snapshots',
    scenes: 'scenes',
    characters: 'characters',
    publish: 'publish'
  };

  var db = null;
  var memCache = {
    projects: {},
    autosaves: {},
    snapshots: {},
    scenes: {},
    characters: {},
    publish: {}
  };

  var readyResolve;
  var ready = new Promise(function (resolve) { readyResolve = resolve; });

  function generateProjectId() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0;
      var v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  function getState() {
    return window.TSCore && window.TSCore.state ? window.TSCore.state : null;
  }

  function getProjectId() {
    var st = getState();
    if (st && st.projectId) return st.projectId;
    try {
      var stored = localStorage.getItem(CURRENT_ID_KEY);
      if (stored) {
        if (st) st.projectId = stored;
        return stored;
      }
    } catch (e) { /* ignore */ }
    var fresh = generateProjectId();
    setProjectId(fresh, st ? st.fileName : '');
    return fresh;
  }

  function setProjectId(id, fileName) {
    var nextId = id || generateProjectId();
    var st = getState();
    var prev = st ? st.projectId : null;
    if (st) st.projectId = nextId;
    try { localStorage.setItem(CURRENT_ID_KEY, nextId); } catch (e) { /* ignore */ }

    var existing = memCache.projects[nextId] || {};
    var record = {
      id: nextId,
      fileName: fileName || existing.fileName || (st && st.fileName) || 'untitled.ink',
      createdAt: existing.createdAt || Date.now(),
      updatedAt: Date.now()
    };
    memCache.projects[nextId] = record;
    putRecord(STORES.projects, record);

    if (prev !== nextId && window.TSCore && window.TSCore.emit) {
      window.TSCore.emit('project:id-changed', { projectId: nextId, previousId: prev });
    }
    return nextId;
  }

  function ensureProjectId(fileName) {
    var st = getState();
    if (st && st.projectId) {
      if (fileName) setProjectId(st.projectId, fileName);
      return st.projectId;
    }
    return getProjectId();
  }

  function hasIndexedDB() {
    return typeof window !== 'undefined' && !!window.indexedDB;
  }

  function openDB() {
    if (db) return Promise.resolve(db);
    if (!hasIndexedDB()) return Promise.resolve(null);
    return new Promise(function (resolve, reject) {
      var req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function (e) {
        var d = e.target.result;
        if (!d.objectStoreNames.contains(STORES.projects)) {
          d.createObjectStore(STORES.projects, { keyPath: 'id' });
        }
        if (!d.objectStoreNames.contains(STORES.autosaves)) {
          d.createObjectStore(STORES.autosaves, { keyPath: 'id' });
        }
        if (!d.objectStoreNames.contains(STORES.snapshots)) {
          d.createObjectStore(STORES.snapshots, { keyPath: 'id' });
        }
        if (!d.objectStoreNames.contains(STORES.scenes)) {
          d.createObjectStore(STORES.scenes, { keyPath: 'key' });
        }
        if (!d.objectStoreNames.contains(STORES.characters)) {
          d.createObjectStore(STORES.characters, { keyPath: 'key' });
        }
        if (!d.objectStoreNames.contains(STORES.publish)) {
          d.createObjectStore(STORES.publish, { keyPath: 'key' });
        }
      };
      req.onsuccess = function (e) {
        db = e.target.result;
        resolve(db);
      };
      req.onerror = function () {
        reject(req.error || new Error('Failed to open tellstory-projects IndexedDB'));
      };
    });
  }

  function keyFieldFor(storeName) {
    return (storeName === STORES.projects || storeName === STORES.autosaves || storeName === STORES.snapshots)
      ? 'id'
      : 'key';
  }

  function putRecord(storeName, record) {
    if (!hasIndexedDB()) return Promise.resolve();
    return openDB().then(function (d) {
      if (!d) return;
      return new Promise(function (resolve, reject) {
        var tx = d.transaction(storeName, 'readwrite');
        var req = tx.objectStore(storeName).put(record);
        req.onsuccess = function () { resolve(); };
        req.onerror = function () { reject(req.error); };
      });
    }).catch(function () { /* ignore */ });
  }

  function deleteRecord(storeName, key) {
    if (!hasIndexedDB()) return Promise.resolve();
    return openDB().then(function (d) {
      if (!d) return;
      return new Promise(function (resolve, reject) {
        var tx = d.transaction(storeName, 'readwrite');
        var req = tx.objectStore(storeName)['delete'](key);
        req.onsuccess = function () { resolve(); };
        req.onerror = function () { reject(req.error); };
      });
    }).catch(function () { /* ignore */ });
  }

  function readAllFromStore(d, storeName) {
    return new Promise(function (resolve) {
      var tx = d.transaction(storeName, 'readonly');
      var req = tx.objectStore(storeName).getAll();
      req.onsuccess = function () {
        var rows = req.result || [];
        var kf = keyFieldFor(storeName);
        for (var i = 0; i < rows.length; i++) {
          memCache[storeName][rows[i][kf]] = rows[i];
        }
        resolve(rows);
      };
      req.onerror = function () { resolve([]); };
    });
  }

  function migrateFromLocalStorage() {
    var migrated = 0;
    try {
      var keysToRemove = [];
      for (var i = 0; i < localStorage.length; i++) {
        var lsKey = localStorage.key(i);
        if (!lsKey) continue;
        var raw = localStorage.getItem(lsKey);
        if (raw === null) continue;

        if (lsKey === 'tellstory_autosave') {
          try {
            var autoObj = JSON.parse(raw);
            if (autoObj && autoObj.rawSource) {
              setValue(STORES.autosaves, 'latest', autoObj);
              keysToRemove.push(lsKey);
              migrated++;
            }
          } catch (e) { /* ignore */ }
        } else if (lsKey === 'tellstory_snapshots') {
          try {
            var snaps = JSON.parse(raw);
            if (Array.isArray(snaps)) {
              setValue(STORES.snapshots, 'default', { id: 'default', items: snaps });
              keysToRemove.push(lsKey);
              migrated++;
            }
          } catch (e) { /* ignore */ }
        } else if (lsKey.indexOf('tellstory_scenes_') === 0) {
          try {
            var sceneKey = lsKey.slice('tellstory_scenes_'.length);
            var sceneObj = JSON.parse(raw);
            setValue(STORES.scenes, sceneKey, sceneObj);
            keysToRemove.push(lsKey);
            migrated++;
          } catch (e) { /* ignore */ }
        } else if (lsKey.indexOf('tellstory_characters_') === 0) {
          try {
            var charKey = lsKey.slice('tellstory_characters_'.length);
            var charObj = JSON.parse(raw);
            setValue(STORES.characters, charKey, charObj);
            keysToRemove.push(lsKey);
            migrated++;
          } catch (e) { /* ignore */ }
        } else if (lsKey.indexOf('tellstory_publish_') === 0 && lsKey !== 'tellstory_publish_view') {
          try {
            var pubKey = lsKey.slice('tellstory_publish_'.length);
            var pubObj = JSON.parse(raw);
            setValue(STORES.publish, pubKey, pubObj);
            keysToRemove.push(lsKey);
            migrated++;
          } catch (e) { /* ignore */ }
        }
      }

      if (hasIndexedDB()) {
        for (var j = 0; j < keysToRemove.length; j++) {
          localStorage.removeItem(keysToRemove[j]);
        }
      }
    } catch (e) { /* ignore */ }
    return migrated;
  }

  function legacyLocalStorageKey(storeName, key) {
    if (storeName === STORES.autosaves && key === 'latest') return 'tellstory_autosave';
    if (storeName === STORES.snapshots && key === 'default') return 'tellstory_snapshots';
    if (storeName === STORES.scenes) return 'tellstory_scenes_' + key;
    if (storeName === STORES.characters) return 'tellstory_characters_' + key;
    if (storeName === STORES.publish) return 'tellstory_publish_' + key;
    return null;
  }

  function getValue(storeName, key) {
    if (!memCache[storeName]) return null;
    if (Object.prototype.hasOwnProperty.call(memCache[storeName], key)) {
      var rec = memCache[storeName][key];
      if (!rec) return null;
      return Object.prototype.hasOwnProperty.call(rec, 'data') ? rec.data : rec;
    }
    var lsKey = legacyLocalStorageKey(storeName, key);
    if (lsKey) {
      try {
        var raw = localStorage.getItem(lsKey);
        if (raw !== null) {
          var parsed = JSON.parse(raw);
          setValue(storeName, key, parsed);
          if (hasIndexedDB()) localStorage.removeItem(lsKey);
          return parsed;
        }
      } catch (e) { /* ignore */ }
    }
    return null;
  }

  var _persistRequested = false;
  var _persistPromise = null;

  function requestPersistentStorage() {
    if (_persistPromise) return _persistPromise;
    _persistRequested = true;
    if (typeof navigator === 'undefined' || !navigator.storage || typeof navigator.storage.persist !== 'function') {
      _persistPromise = Promise.resolve(false);
      return _persistPromise;
    }
    _persistPromise = navigator.storage.persist().catch(function () { return false; });
    return _persistPromise;
  }

  function setValue(storeName, key, value) {
    if (!memCache[storeName]) return;
    if (!_persistRequested) requestPersistentStorage();
    var kf = keyFieldFor(storeName);
    var record;
    if (kf === 'id') {
      record = value && typeof value === 'object' && !Array.isArray(value)
        ? Object.assign({}, value, { id: key, updatedAt: Date.now() })
        : { id: key, data: value, updatedAt: Date.now() };
    } else {
      record = {
        key: key,
        projectId: (getState() && getState().projectId) || null,
        data: value,
        updatedAt: Date.now()
      };
    }
    memCache[storeName][key] = record;
    putRecord(storeName, record);

    if (!hasIndexedDB()) {
      var lsKey = legacyLocalStorageKey(storeName, key);
      if (lsKey) {
        try {
          var payload = kf === 'id' && record.items !== undefined ? record.items : value;
          localStorage.setItem(lsKey, JSON.stringify(payload));
        } catch (e) { /* ignore */ }
      }
    }
  }

  function removeValue(storeName, key) {
    if (memCache[storeName]) delete memCache[storeName][key];
    deleteRecord(storeName, key);
    var lsKey = legacyLocalStorageKey(storeName, key);
    if (lsKey) {
      try { localStorage.removeItem(lsKey); } catch (e) { /* ignore */ }
    }
  }

  // ── ZIP Builder & Full Project Backup (.tellstory.zip) ───

  function crc32(bytes) {
    var table = crc32.table;
    if (!table) {
      table = [];
      for (var n = 0; n < 256; n++) {
        var c = n;
        for (var k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
        table[n] = c >>> 0;
      }
      crc32.table = table;
    }
    var crc = 0xffffffff;
    for (var i = 0; i < bytes.length; i++) crc = table[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
  }

  function utf8Bytes(text) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(text);
    var encoded = unescape(encodeURIComponent(text));
    var bytes = new Uint8Array(encoded.length);
    for (var i = 0; i < encoded.length; i++) bytes[i] = encoded.charCodeAt(i);
    return bytes;
  }

  function push16(out, value) { out.push(value & 255, (value >>> 8) & 255); }
  function push32(out, value) { out.push(value & 255, (value >>> 8) & 255, (value >>> 16) & 255, (value >>> 24) & 255); }

  function concatBytes(parts) {
    var length = 0;
    for (var i = 0; i < parts.length; i++) length += parts[i].length;
    var out = new Uint8Array(length);
    var offset = 0;
    for (var j = 0; j < parts.length; j++) {
      out.set(parts[j], offset);
      offset += parts[j].length;
    }
    return out;
  }

  function zipStore(files) {
    var parts = [];
    var central = [];
    var offset = 0;
    for (var i = 0; i < files.length; i++) {
      var file = files[i];
      var name = utf8Bytes(file.name);
      var data = file.bytes || utf8Bytes(file.text || '');
      var crc = crc32(data);
      var local = [];
      push32(local, 0x04034b50); push16(local, 20); push16(local, 2048); push16(local, 0); push16(local, 0); push16(local, 0);
      push32(local, crc); push32(local, data.length); push32(local, data.length); push16(local, name.length); push16(local, 0);
      var localBytes = concatBytes([new Uint8Array(local), name, data]);
      parts.push(localBytes);
      var cd = [];
      push32(cd, 0x02014b50); push16(cd, 20); push16(cd, 20); push16(cd, 2048); push16(cd, 0); push16(cd, 0); push16(cd, 0);
      push32(cd, crc); push32(cd, data.length); push32(cd, data.length); push16(cd, name.length); push16(cd, 0); push16(cd, 0); push16(cd, 0); push16(cd, 0); push32(cd, 0); push32(cd, offset);
      central.push(concatBytes([new Uint8Array(cd), name]));
      offset += localBytes.length;
    }
    var centralOffset = offset;
    var centralBytes = concatBytes(central);
    var end = [];
    push32(end, 0x06054b50); push16(end, 0); push16(end, 0); push16(end, files.length); push16(end, files.length); push32(end, centralBytes.length); push32(end, centralOffset); push16(end, 0);
    return concatBytes(parts.concat([centralBytes, new Uint8Array(end)]));
  }

  function dataUrlToBytes(dataUrl) {
    if (!dataUrl || typeof dataUrl !== 'string') return null;
    var comma = dataUrl.indexOf(',');
    if (comma === -1) return null;
    var b64 = dataUrl.slice(comma + 1);
    if (typeof Buffer !== 'undefined') return new Uint8Array(Buffer.from(b64, 'base64'));
    var bin = atob(b64);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function collectLore(projectId, fileName) {
    if (!window.aiStore || typeof window.aiStore.getLore !== 'function') return Promise.resolve(null);
    return window.aiStore.getLore(fileName || projectId).catch(function () { return null; });
  }

  function collectAssetsBundle() {
    if (!window.assetStore || typeof window.assetStore.exportBundle !== 'function') {
      return Promise.resolve({ assets: [] });
    }
    return new Promise(function (resolve) {
      try {
        window.assetStore.exportBundle(null, function (err, bundle) {
          resolve(err || !bundle ? { assets: [] } : bundle);
        });
      } catch (e) {
        resolve({ assets: [] });
      }
    });
  }

  function exportFullBackup() {
    var st = getState() || {};
    var projectId = ensureProjectId(st.fileName);
    var fileName = st.fileName || 'story.ink';
    var baseSlug = String(fileName).replace(/\.ink$/i, '').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'tellstory-project';
    var inkName = /\.ink$/i.test(fileName) ? fileName : (fileName + '.ink');

    var scenes = (window.designerData && window.designerData.getSceneFile)
      ? window.designerData.getSceneFile()
      : getValue(STORES.scenes, projectId);
    var characters = getValue(STORES.characters, projectId);
    var publish = getValue(STORES.publish, projectId);
    var snapshots = getValue(STORES.snapshots, projectId) || getValue(STORES.snapshots, 'default');

    return Promise.all([
      collectLore(projectId, fileName),
      collectAssetsBundle()
    ]).then(function (results) {
      var lore = results[0];
      var assetBundle = results[1] || { assets: [] };
      var files = [
        {
          name: 'manifest.json',
          text: JSON.stringify({
            app: 'tellstory-ui',
            version: 1,
            projectId: projectId,
            fileName: fileName,
            exportedAt: new Date().toISOString()
          }, null, 2)
        },
        { name: inkName, text: st.rawSource || '' }
      ];

      if (scenes) files.push({ name: 'scenes.json', text: JSON.stringify(scenes, null, 2) });
      if (characters) files.push({ name: 'characters.json', text: JSON.stringify(characters, null, 2) });
      if (publish) files.push({ name: 'publish.json', text: JSON.stringify(publish, null, 2) });
      if (lore) files.push({ name: 'lore.json', text: JSON.stringify(lore, null, 2) });
      if (snapshots) files.push({ name: 'snapshots.json', text: JSON.stringify(snapshots, null, 2) });

      var assetIndex = [];
      var assetsList = assetBundle.assets || [];
      for (var i = 0; i < assetsList.length; i++) {
        var entry = assetsList[i];
        var meta = entry && entry.meta ? entry.meta : {};
        var safeAssetName = String(meta.name || meta.id || ('asset-' + i)).replace(/[^a-zA-Z0-9._-]+/g, '_');
        var assetPath = 'assets/' + (meta.id || i) + '_' + safeAssetName;
        var bytes = entry.data ? dataUrlToBytes(entry.data) : null;
        if (bytes) {
          files.push({ name: assetPath, bytes: bytes });
        }
        assetIndex.push({ meta: meta, path: bytes ? assetPath : null });
      }
      files.push({ name: 'assets/index.json', text: JSON.stringify({ assets: assetIndex }, null, 2) });

      var zipBytes = zipStore(files);
      var blob = typeof Blob !== 'undefined' ? new Blob([zipBytes], { type: 'application/zip' }) : null;
      return {
        fileName: baseSlug + '.tellstory.zip',
        bytes: zipBytes,
        blob: blob,
        fileCount: files.length
      };
    });
  }

  function downloadFullBackup() {
    return exportFullBackup().then(function (result) {
      if (result.blob && typeof URL !== 'undefined' && typeof document !== 'undefined') {
        var url = URL.createObjectURL(result.blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = result.fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      }
      return result;
    });
  }

  function init() {
    if (!hasIndexedDB()) {
      migrateFromLocalStorage();
      readyResolve({ indexedDB: false });
      return;
    }
    openDB().then(function (d) {
      if (!d) {
        migrateFromLocalStorage();
        readyResolve({ indexedDB: false });
        return;
      }
      return Promise.all(Object.keys(STORES).map(function (k) {
        return readAllFromStore(d, STORES[k]);
      })).then(function () {
        var migrated = migrateFromLocalStorage();
        if (window.TSCore && window.TSCore.emit) {
          window.TSCore.emit('projects:ready', { migrated: migrated });
        }
        readyResolve({ indexedDB: true, migrated: migrated });
      });
    }).catch(function () {
      migrateFromLocalStorage();
      readyResolve({ indexedDB: false });
    });
  }

  window.tellstoryProjectStore = {
    STORES: STORES,
    ready: ready,
    generateProjectId: generateProjectId,
    getProjectId: getProjectId,
    setProjectId: setProjectId,
    ensureProjectId: ensureProjectId,
    requestPersistentStorage: requestPersistentStorage,
    getValue: getValue,
    setValue: setValue,
    removeValue: removeValue,
    exportFullBackup: exportFullBackup,
    downloadFullBackup: downloadFullBackup,
    migrateFromLocalStorage: migrateFromLocalStorage
  };

  init();
  console.log('[TellStory] project-store.js loaded');
})();
