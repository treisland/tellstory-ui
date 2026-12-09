/* ============================================================
   TellStory AI — IndexedDB Storage Layer
   ============================================================ */
(function () {
  'use strict';

  var DB_NAME = 'tellstory-ai';
  var DB_VERSION = 2;
  var db = null;

  var STORES = {
    conversations: 'conversations',
    chatSessions: 'chatSessions',
    storyBibles: 'storyBibles',
    decisionLog: 'decisionLog',
    settings: 'settings',
    actionHistory: 'actionHistory'
  };

  var DEFAULT_SETTINGS = {
    key: 'ai-config',
    provider: 'anthropic',
    providers: {
      anthropic:  { apiKey: '' },
      openai:     { apiKey: '', baseUrl: '' },
      gemini:     { apiKey: '' },
      ollama:     { apiKey: '', baseUrl: 'http://localhost:11434' },
      openrouter: { apiKey: '' }
    },
    model: 'claude-sonnet-4-6',
    fastModel: '',
    frontierModel: '',
    systemPrompt: '',       // empty = use built-in default from ai.js
    customSystemPrompt: '', // additional instructions appended after system prompt
    customActions: [],
    temperature: 0.7,
    maxTokens: 4096,
    contextDepth: 2,
    tonePreset: ''
  };

  // ── Open / Init ──────────────────────────────────────────

  function open() {
    if (db) return Promise.resolve(db);
    return new Promise(function (resolve, reject) {
      var req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function (e) {
        var d = e.target.result;
        if (!d.objectStoreNames.contains(STORES.conversations)) {
          d.createObjectStore(STORES.conversations, { keyPath: 'storyName' });
        }
        if (!d.objectStoreNames.contains(STORES.chatSessions)) {
          var cs = d.createObjectStore(STORES.chatSessions, { keyPath: 'id' });
          cs.createIndex('storyName', 'storyName', { unique: false });
        }
        if (!d.objectStoreNames.contains(STORES.storyBibles)) {
          d.createObjectStore(STORES.storyBibles, { keyPath: 'storyName' });
        }
        if (!d.objectStoreNames.contains(STORES.decisionLog)) {
          var dl = d.createObjectStore(STORES.decisionLog, { keyPath: 'id', autoIncrement: true });
          dl.createIndex('storyName', 'storyName', { unique: false });
        }
        if (!d.objectStoreNames.contains(STORES.settings)) {
          d.createObjectStore(STORES.settings, { keyPath: 'key' });
        }
        if (!d.objectStoreNames.contains(STORES.actionHistory)) {
          var ah = d.createObjectStore(STORES.actionHistory, { keyPath: 'id', autoIncrement: true });
          ah.createIndex('storyName', 'storyName', { unique: false });
        }
      };
      req.onsuccess = function (e) {
        db = e.target.result;
        resolve(db);
      };
      req.onerror = function (e) {
        console.warn('[AI Store] IndexedDB open failed:', e.target.error);
        reject(e.target.error);
      };
    });
  }

  // ── Generic CRUD ─────────────────────────────────────────

  function put(storeName, value) {
    return open().then(function (d) {
      return new Promise(function (resolve, reject) {
        var tx = d.transaction(storeName, 'readwrite');
        var store = tx.objectStore(storeName);
        var req = store.put(value);
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { reject(req.error); };
      });
    });
  }

  function get(storeName, key) {
    return open().then(function (d) {
      return new Promise(function (resolve, reject) {
        var tx = d.transaction(storeName, 'readonly');
        var store = tx.objectStore(storeName);
        var req = store.get(key);
        req.onsuccess = function () { resolve(req.result || null); };
        req.onerror = function () { reject(req.error); };
      });
    });
  }

  function getAll(storeName, indexName, indexValue) {
    return open().then(function (d) {
      return new Promise(function (resolve, reject) {
        var tx = d.transaction(storeName, 'readonly');
        var store = tx.objectStore(storeName);
        var req;
        if (indexName && indexValue !== undefined) {
          var idx = store.index(indexName);
          req = idx.getAll(indexValue);
        } else {
          req = store.getAll();
        }
        req.onsuccess = function () { resolve(req.result || []); };
        req.onerror = function () { reject(req.error); };
      });
    });
  }

  function del(storeName, key) {
    return open().then(function (d) {
      return new Promise(function (resolve, reject) {
        var tx = d.transaction(storeName, 'readwrite');
        var store = tx.objectStore(storeName);
        var req = store['delete'](key);
        req.onsuccess = function () { resolve(); };
        req.onerror = function () { reject(req.error); };
      });
    });
  }

  function resolveStoreKey(storyName) {
    if (window.TSCore && window.TSCore.state && window.TSCore.state.projectId) {
      return window.TSCore.state.projectId;
    }
    return storyName;
  }

  // ── Conversations ────────────────────────────────────────

  function getConversation(storyName) {
    var key = resolveStoreKey(storyName);
    return get(STORES.conversations, key).then(function (val) {
      if (val) return val;
      if (key !== storyName && storyName) {
        return get(STORES.conversations, storyName).then(function (legacy) {
          return legacy || { storyName: key, messages: [], summary: '', lastUpdated: 0 };
        });
      }
      return { storyName: key, messages: [], summary: '', lastUpdated: 0 };
    });
  }

  function saveConversation(storyName, data) {
    var key = resolveStoreKey(storyName);
    data.storyName = key;
    data.displayStoryName = storyName;
    data.lastUpdated = Date.now();
    return put(STORES.conversations, data);
  }

  // ── Chat Sessions ────────────────────────────────────────

  function saveChatSession(session) {
    if (session && !session.projectId && window.TSCore && window.TSCore.state && window.TSCore.state.projectId) {
      session.projectId = window.TSCore.state.projectId;
    }
    return put(STORES.chatSessions, session);
  }

  function getChatSessions(storyName) {
    var key = resolveStoreKey(storyName);
    return getAll(STORES.chatSessions, 'storyName', key).then(function (rows) {
      if (key !== storyName && storyName) {
        return getAll(STORES.chatSessions, 'storyName', storyName).then(function (legacyRows) {
          return (rows || []).concat(legacyRows || []);
        });
      }
      return rows;
    });
  }

  function deleteChatSession(sessionId) {
    return del(STORES.chatSessions, sessionId);
  }

  // ── Story Lore ───────────────────────────────────────────

  function getLore(storyName) {
    var key = resolveStoreKey(storyName);
    return get(STORES.storyBibles, key).then(function (val) {
      if (val) return val;
      if (key !== storyName && storyName) {
        return get(STORES.storyBibles, storyName).then(function (legacy) {
          return legacy || {
            storyName: key,
            characters: '',
            setting: '',
            tone: '',
            plotPoints: '',
            conventions: '',
            custom: ''
          };
        });
      }
      return {
        storyName: key,
        characters: '',
        setting: '',
        tone: '',
        plotPoints: '',
        conventions: '',
        custom: ''
      };
    });
  }

  function saveLore(storyName, data) {
    var key = resolveStoreKey(storyName);
    data.storyName = key;
    data.displayStoryName = storyName;
    return put(STORES.storyBibles, data);
  }

  // ── Settings ─────────────────────────────────────────────

  function getSettings() {
    return get(STORES.settings, 'ai-config').then(function (val) {
      if (!val) return JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
      // Merge with defaults to pick up new fields
      var merged = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
      for (var k in val) {
        if (k === 'providers') {
          for (var p in val.providers) {
            if (merged.providers[p]) {
              for (var pk in val.providers[p]) {
                merged.providers[p][pk] = val.providers[p][pk];
              }
            }
          }
        } else {
          merged[k] = val[k];
        }
      }
      return merged;
    });
  }

  function saveSettings(settings) {
    settings.key = 'ai-config';
    return put(STORES.settings, settings);
  }

  // ── Decision Log ─────────────────────────────────────────

  function addDecisionLog(entry) {
    entry.timestamp = entry.timestamp || Date.now();
    return put(STORES.decisionLog, entry);
  }

  function getDecisionLog(storyName) {
    return getAll(STORES.decisionLog, 'storyName', storyName);
  }

  // ── Action History ───────────────────────────────────────

  function addActionHistory(entry) {
    entry.timestamp = entry.timestamp || Date.now();
    return put(STORES.actionHistory, entry);
  }

  // ── Public API ───────────────────────────────────────────

  window.aiStore = {
    open: open,
    getConversation: getConversation,
    saveConversation: saveConversation,
    saveChatSession: saveChatSession,
    getChatSessions: getChatSessions,
    deleteChatSession: deleteChatSession,
    getLore: getLore,
    saveLore: saveLore,
    getSettings: getSettings,
    saveSettings: saveSettings,
    addDecisionLog: addDecisionLog,
    getDecisionLog: getDecisionLog,
    addActionHistory: addActionHistory,
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    STORES: STORES
  };

  console.log('[TellStory] ai-store.js loaded');
})();
