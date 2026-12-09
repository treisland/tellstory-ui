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

  function setValue(storeName, key, value) {
    if (!memCache[storeName]) return;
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
    getValue: getValue,
    setValue: setValue,
    removeValue: removeValue,
    migrateFromLocalStorage: migrateFromLocalStorage
  };

  init();
  console.log('[TellStory] project-store.js loaded');
})();
