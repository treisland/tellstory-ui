/* ============================================================
   TellStory Runtime Config
   Optional deployment defaults for static/self-hosted installs.
   Exposes: window.tellstoryRuntimeConfig
   ============================================================ */
(function () {
  'use strict';

  var DEFAULT_CONFIG = {
    assetLibrary: {
      enabled: null,
      baseUrl: '',
      proxyPath: ''
    },
    docsUrl: '',
    authMode: 'single'
  };

  var config = clone(DEFAULT_CONFIG);
  var source = 'default';
  var readyResolve;
  var ready = new Promise(function (resolve) { readyResolve = resolve; });

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj || {}));
  }

  function merge(base, incoming) {
    incoming = incoming || {};
    var out = clone(base || {});
    var keys = Object.keys(incoming);
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i];
      if (incoming[key] && typeof incoming[key] === 'object' && !Array.isArray(incoming[key])) {
        out[key] = merge(out[key] || {}, incoming[key]);
      } else if (incoming[key] !== undefined) {
        out[key] = incoming[key];
      }
    }
    return out;
  }

  function normalize(raw) {
    var next = merge(DEFAULT_CONFIG, raw || {});
    if (!next.assetLibrary) next.assetLibrary = clone(DEFAULT_CONFIG.assetLibrary);
    if (next.assetLibrary.proxyPath) {
      next.assetLibrary.proxyPath = String(next.assetLibrary.proxyPath).replace(/\/+$/, '');
      if (next.assetLibrary.proxyPath.charAt(0) !== '/') next.assetLibrary.proxyPath = '/' + next.assetLibrary.proxyPath;
    } else {
      next.assetLibrary.proxyPath = '';
    }
    if (next.assetLibrary.baseUrl) {
      next.assetLibrary.baseUrl = String(next.assetLibrary.baseUrl).replace(/\/+$/, '');
    } else {
      next.assetLibrary.baseUrl = '';
    }
    if (next.assetLibrary.enabled !== true && next.assetLibrary.enabled !== false) {
      next.assetLibrary.enabled = null;
    }
    next.docsUrl = next.docsUrl ? String(next.docsUrl).replace(/\/+$/, '') : '';
    next.authMode = next.authMode || 'single';
    return next;
  }

  function applyConfig(raw, nextSource) {
    config = normalize(merge(config, raw || {}));
    source = nextSource || source;
    if (window.TSCore && window.TSCore.emit) {
      window.TSCore.emit('runtime-config:loaded', { config: clone(config), source: source });
    }
  }

  if (window.TELLSTORY_CONFIG) {
    applyConfig(window.TELLSTORY_CONFIG, 'window');
  }

  function loadRuntimeJson() {
    if (!window.fetch) {
      readyResolve(config);
      return;
    }
    window.fetch('config/runtime.json', { cache: 'no-store' }).then(function (resp) {
      if (!resp.ok) return null;
      return resp.json();
    }).then(function (data) {
      if (data) applyConfig(data, 'config/runtime.json');
      readyResolve(config);
    }).catch(function () {
      readyResolve(config);
    });
  }

  window.tellstoryRuntimeConfig = {
    ready: ready,
    get: function () { return clone(config); },
    getSource: function () { return source; },
    apply: applyConfig,
    getAssetLibraryDefaults: function () {
      return clone(config.assetLibrary || DEFAULT_CONFIG.assetLibrary);
    },
    getDocsUrl: function () { return config.docsUrl || ''; },
    getAuthMode: function () { return config.authMode || 'single'; },
    _test: {
      normalize: normalize,
      merge: merge
    }
  };

  loadRuntimeJson();
  console.log('[TellStory] runtime-config.js loaded');
})();
