/* ============================================================
   TellStory Local App Storage
   Browser-local storage inventory and settings backup helpers.
   Exposes: window.tellstoryAppStorage
   ============================================================ */
(function () {
  'use strict';

  var LOCAL_PREFIX = 'tellstory_';
  var BUCKETS = [
    {
      id: 'settings',
      label: 'Settings',
      description: 'Theme, editor preferences, docs URL, and UI state.',
      type: 'localStorage',
      prefixes: [
        'tellstory_theme',
        'tellstory_font_size',
        'tellstory_layout',
        'tellstory_view_mode',
        'tellstory_autosave_enabled',
        'tellstory_restore_panels',
        'tellstory_default_knot_type',
        'tellstory_show_minimap',
        'tellstory_graph_animation',
        'tellstory_type_filters'
      ]
    },
    {
      id: 'editor',
      label: 'Editor Autosave & Recent Files',
      description: 'Autosave, recent files, snapshots, tutorials, and panel state.',
      type: 'localStorage',
      prefixes: [
        'tellstory_autosave',
        'tellstory_autosave_name',
        'tellstory_recent_files',
        'tellstory_snapshots',
        'tellstory_tutorial',
        'tellstory_ai_panel_open',
        'tellstory_graph_font_size'
      ]
    },
    {
      id: 'designer',
      label: 'Designer Scene Data',
      description: 'Per-story scene layouts, widgets, palettes, and visual designer metadata.',
      type: 'localStorage',
      prefixes: ['tellstory_scenes_', 'tellstory_custom_palettes']
    },
    {
      id: 'characters',
      label: 'Character Studio Global Library',
      description: 'Reusable global character worksheets stored in this browser.',
      type: 'localStorage',
      prefixes: ['tellstory_global_character_library_v1', 'tellstory_characters_']
    },
    {
      id: 'ai',
      label: 'AI Settings & Conversations',
      description: 'Provider settings, conversations, story bibles, and action history.',
      type: 'indexedDB',
      dbName: 'tellstory-ai'
    },
    {
      id: 'projects',
      label: 'Projects, Scenes & Snapshots',
      description: 'IndexedDB autosaves, snapshots, Designer scenes, Characters, and Publish drafts.',
      type: 'indexedDB',
      dbName: 'tellstory-projects'
    },
    {
      id: 'assets',
      label: 'Local Assets',
      description: 'IndexedDB asset metadata, thumbnails, and local binary blobs.',
      type: 'indexedDB',
      dbName: 'tellstory-assets'
    }
  ];

  function matchesPrefix(key, prefixes) {
    for (var i = 0; i < prefixes.length; i++) {
      if (key.indexOf(prefixes[i]) === 0) return true;
    }
    return false;
  }

  function collectLocalStorage(prefixes) {
    var items = {};
    var bytes = 0;
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i);
        if (!matchesPrefix(key, prefixes)) continue;
        var value = localStorage.getItem(key);
        items[key] = value;
        bytes += key.length + (value ? value.length : 0);
      }
    } catch (e) { /* ignore */ }
    return { items: items, count: Object.keys(items).length, bytes: bytes };
  }

  function getBucketSummary(bucket) {
    if (bucket.type === 'localStorage') {
      var local = collectLocalStorage(bucket.prefixes);
      return {
        id: bucket.id,
        label: bucket.label,
        description: bucket.description,
        type: bucket.type,
        count: local.count,
        bytes: local.bytes,
        clearable: true
      };
    }
    return {
      id: bucket.id,
      label: bucket.label,
      description: bucket.description,
      type: bucket.type,
      count: null,
      bytes: null,
      dbName: bucket.dbName,
      clearable: true
    };
  }

  function listBuckets() {
    var out = [];
    for (var i = 0; i < BUCKETS.length; i++) out.push(getBucketSummary(BUCKETS[i]));
    return out;
  }

  function findBucket(id) {
    for (var i = 0; i < BUCKETS.length; i++) {
      if (BUCKETS[i].id === id) return BUCKETS[i];
    }
    return null;
  }

  function clearBucket(id) {
    return new Promise(function (resolve, reject) {
      var bucket = findBucket(id);
      if (!bucket) { reject(new Error('Unknown storage bucket')); return; }
      if (bucket.type === 'localStorage') {
        var local = collectLocalStorage(bucket.prefixes);
        var keys = Object.keys(local.items);
        try {
          for (var i = 0; i < keys.length; i++) localStorage.removeItem(keys[i]);
          resolve({ cleared: keys.length });
        } catch (e) {
          reject(e);
        }
        return;
      }
      if (!window.indexedDB) {
        resolve({ cleared: 0 });
        return;
      }
      var req = window.indexedDB.deleteDatabase(bucket.dbName);
      req.onsuccess = function () { resolve({ cleared: 1 }); };
      req.onerror = function () { reject(req.error || new Error('Failed to clear IndexedDB bucket')); };
      req.onblocked = function () { reject(new Error('Close other TellStory tabs and try again.')); };
    });
  }

  function exportSettings() {
    var settings = collectLocalStorage([
      'tellstory_theme',
      'tellstory_font_size',
      'tellstory_layout',
      'tellstory_view_mode',
      'tellstory_autosave_enabled',
      'tellstory_restore_panels',
      'tellstory_default_knot_type',
      'tellstory_show_minimap',
      'tellstory_graph_animation',
      'tellstory_type_filters'
    ]);
    return {
      app: 'tellstory-ui',
      version: 1,
      exportedAt: new Date().toISOString(),
      origin: window.location ? window.location.origin : '',
      localStorage: settings.items
    };
  }

  function importSettings(data) {
    if (!data || data.app !== 'tellstory-ui' || !data.localStorage) {
      throw new Error('Not a TellStory settings backup');
    }
    var keys = Object.keys(data.localStorage);
    for (var i = 0; i < keys.length; i++) {
      if (keys[i].indexOf(LOCAL_PREFIX) !== 0) continue;
      localStorage.setItem(keys[i], String(data.localStorage[keys[i]]));
    }
    return { imported: keys.length };
  }

  function resetAll() {
    var tasks = [];
    for (var i = 0; i < BUCKETS.length; i++) tasks.push(clearBucket(BUCKETS[i].id));
    return Promise.all(tasks);
  }

  window.tellstoryAppStorage = {
    listBuckets: listBuckets,
    clearBucket: clearBucket,
    resetAll: resetAll,
    exportSettings: exportSettings,
    importSettings: importSettings,
    _test: {
      collectLocalStorage: collectLocalStorage,
      BUCKETS: BUCKETS
    }
  };

  console.log('[TellStory] app-storage.js loaded');
})();
