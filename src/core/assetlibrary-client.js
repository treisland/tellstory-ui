/* ============================================================
   TellStory — AssetLibrary Integration Client
   Optional browser-side bridge for the self-hosted AssetLibrary app.
   Exposes: window.assetLibraryClient
   ============================================================ */
(function () {
  'use strict';

  var APP_ID = 'tellstory-ui';
  var APP_NAME = 'TellStory UI';
  var LS_PREFIX = 'tellstory_';
  var _reconcileTimer = null;
  var _reconcileRunning = false;
  var _lastError = null;

  function lsGet(key) {
    try { return localStorage.getItem(LS_PREFIX + key); } catch (e) { return null; }
  }

  function hasLocal(key) {
    return lsGet(key) !== null;
  }

  function getRuntimeAssetDefaults() {
    if (window.tellstoryRuntimeConfig && window.tellstoryRuntimeConfig.getAssetLibraryDefaults) {
      return window.tellstoryRuntimeConfig.getAssetLibraryDefaults() || {};
    }
    return {};
  }

  function getSettings() {
    var runtime = getRuntimeAssetDefaults();
    var enabled = hasLocal('asset_library_enabled') ? lsGet('asset_library_enabled') === '1' : runtime.enabled === true;
    var baseUrl = hasLocal('asset_library_base_url') ? lsGet('asset_library_base_url') : (runtime.baseUrl || '');
    return {
      enabled: enabled,
      baseUrl: (baseUrl || '').replace(/\/+$/, ''),
      proxyPath: (runtime.proxyPath || '').replace(/\/+$/, ''),
      token: lsGet('asset_library_token') || ''
    };
  }

  function isEnabled() {
    var s = getSettings();
    return !!(s.enabled && s.baseUrl);
  }

  function normalizeUrl(url, baseUrl) {
    if (!url) return '';
    if (/^https?:\/\//i.test(url) || /^data:/i.test(url) || /^blob:/i.test(url)) return url;
    baseUrl = (baseUrl || getSettings().baseUrl || '').replace(/\/+$/, '');
    if (!baseUrl) return url;
    if (url.charAt(0) !== '/') url = '/' + url;
    return baseUrl + url;
  }

  function buildPickerUrl(opts) {
    opts = opts || {};
    var s = getSettings();
    var baseUrl = (opts.baseUrl || s.baseUrl || '').replace(/\/+$/, '');
    if (!baseUrl) return '';
    var params = [];
    if (opts.kind && opts.kind !== 'all') params.push('kind=' + encodeURIComponent(opts.kind));
    if (opts.tag) params.push('tag=' + encodeURIComponent(opts.tag));
    if (opts.collection) params.push('collection=' + encodeURIComponent(opts.collection));
    params.push('state=' + encodeURIComponent(opts.state || 'active'));
    params.push('target_origin=' + encodeURIComponent(opts.targetOrigin || window.location.origin));
    return baseUrl + '/picker' + (params.length ? '?' + params.join('&') : '');
  }

  function getAssetId(asset) {
    return asset && (asset.id !== undefined && asset.id !== null ? String(asset.id) : '');
  }

  function normalizeAsset(asset, baseUrl) {
    asset = asset || {};
    baseUrl = (baseUrl || getSettings().baseUrl || '').replace(/\/+$/, '');
    var fileUrl = normalizeUrl(asset.file_url || asset.fileUrl || asset.url || '', baseUrl);
    var thumbUrl = normalizeUrl(asset.thumbnail_url || asset.thumbnailUrl || asset.thumbUrl || '', baseUrl);
    var displayName = asset.display_name || asset.displayName || asset.name || asset.original_filename || ('Asset ' + getAssetId(asset));
    var kind = asset.kind || asset.category || asset.type || 'image';
    return {
      id: getAssetId(asset),
      display_name: displayName,
      name: displayName,
      kind: kind,
      mime_type: asset.mime_type || asset.mimeType || null,
      size_bytes: asset.size_bytes || asset.sizeBytes || asset.fileSize || null,
      file_url: fileUrl,
      thumbnail_url: thumbUrl,
      tags: asset.tags || [],
      collections: asset.collections || [],
      source_url: asset.source_url || asset.sourceUrl || '',
      is_remote: !!asset.is_remote
    };
  }

  function normalizeFacetItem(item) {
    if (typeof item === 'string') return { name: item, count: null };
    item = item || {};
    var name = item.name || item.tag || item.collection || item.value || item.label || '';
    return {
      name: String(name || ''),
      count: item.count !== undefined ? item.count : item.asset_count !== undefined ? item.asset_count : null
    };
  }

  function normalizeSettings(settings) {
    settings = settings || getSettings();
    return {
      enabled: settings.enabled === true,
      baseUrl: (settings.baseUrl || '').replace(/\/+$/, ''),
      proxyPath: (settings.proxyPath || '').replace(/\/+$/, ''),
      token: settings.token || ''
    };
  }

  function usesProxy(settings) {
    var s = normalizeSettings(settings);
    return !!(s.proxyPath && !s.token);
  }

  function apiBaseUrl(settings) {
    var s = normalizeSettings(settings);
    return (usesProxy(s) ? s.proxyPath : s.baseUrl || '').replace(/\/+$/, '');
  }

  function apiUrl(path, settings) {
    var base = apiBaseUrl(settings);
    if (!base) return path;
    if (path.charAt(0) !== '/') path = '/' + path;
    return base + path;
  }

  function authHeaders(settings) {
    var token = normalizeSettings(settings).token;
    var headers = { 'Accept': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    return headers;
  }

  function jsonHeaders(settings) {
    var headers = authHeaders(settings);
    headers['Content-Type'] = 'application/json';
    return headers;
  }

  function classifyErrorStatus(status) {
    if (status === 401) return 'auth';
    if (status === 403) return 'forbidden';
    if (status === 0) return 'network';
    return 'request';
  }

  function setLastError(err) {
    _lastError = err || null;
    return _lastError;
  }

  function fetchJson(url, opts, settings) {
    opts = opts || {};
    opts.headers = opts.headers || authHeaders(settings);
    if (usesProxy(settings)) opts.credentials = opts.credentials || 'same-origin';
    return fetch(url, opts).then(function (resp) {
      if (!resp.ok) {
        var err = new Error('AssetLibrary request failed: ' + resp.status);
        err.status = resp.status;
        err.kind = classifyErrorStatus(resp.status);
        throw err;
      }
      setLastError(null);
      return resp.json();
    }).catch(function (err) {
      if (!err.kind) err.kind = err.status ? classifyErrorStatus(err.status) : 'network';
      setLastError(err);
      throw err;
    });
  }

  function testConnection(settings) {
    var s = normalizeSettings(settings || getSettings());
    if (!s.baseUrl) return Promise.reject(new Error('AssetLibrary URL is required'));
    return fetchJson(apiUrl('/api/v1/assets?state=active', s), {}, s).then(function (data) {
      var assets = data.assets || data.items || (Array.isArray(data) ? data : []);
      return { ok: true, asset_count: assets.length };
    });
  }

  function listAssets(params) {
    params = params || {};
    var s = getSettings();
    if (!isEnabled()) return Promise.resolve([]);
    var query = [];
    if (params.q) query.push('q=' + encodeURIComponent(params.q));
    if (params.kind && params.kind !== 'all') query.push('kind=' + encodeURIComponent(params.kind));
    if (params.tag) query.push('tag=' + encodeURIComponent(params.tag));
    if (params.collection) query.push('collection=' + encodeURIComponent(params.collection));
    query.push('state=' + encodeURIComponent(params.state || 'active'));
    return fetchJson(apiUrl('/api/v1/assets') + (query.length ? '?' + query.join('&') : '')).then(function (data) {
      var assets = data.assets || data.items || (Array.isArray(data) ? data : []);
      return assets.map(function (asset) { return normalizeAsset(asset, s.baseUrl); });
    }).catch(function (err) {
      console.warn('[AssetLibrary] Asset list failed:', err.message);
      return [];
    });
  }

  function listTags() {
    var s = getSettings();
    if (!isEnabled()) return Promise.resolve([]);
    return fetchJson(apiUrl('/api/v1/tags')).then(function (data) {
      var items = data.items || data.tags || (Array.isArray(data) ? data : []);
      return items.map(normalizeFacetItem).filter(function (item) { return item.name; });
    }).catch(function (err) {
      console.warn('[AssetLibrary] Tag list failed:', err.message);
      return [];
    });
  }

  function listCollections() {
    var s = getSettings();
    if (!isEnabled()) return Promise.resolve([]);
    return fetchJson(apiUrl('/api/v1/collections')).then(function (data) {
      var items = data.items || data.collections || (Array.isArray(data) ? data : []);
      return items.map(normalizeFacetItem).filter(function (item) { return item.name; });
    }).catch(function (err) {
      console.warn('[AssetLibrary] Collection list failed:', err.message);
      return [];
    });
  }

  function cleanTerm(value) {
    return String(value || '').replace(/^#asset:/i, '').replace(/[_-]+/g, ' ').trim();
  }

  function uniqueTerms(values) {
    var seen = {};
    var out = [];
    for (var i = 0; i < values.length; i++) {
      var term = cleanTerm(values[i]);
      if (!term) continue;
      var key = term.toLowerCase();
      if (seen[key]) continue;
      seen[key] = true;
      out.push(term);
    }
    return out;
  }

  function buildSceneSearchContext(context, opts) {
    context = context || {};
    opts = opts || {};
    var intent = opts.intent || context.intent || 'scene';
    var terms = uniqueTerms([
      opts.q,
      context.query,
      context.location,
      context.character,
      context.mood,
      context.background,
      context.music,
      context.sfx
    ]);
    var visualTerms = uniqueTerms([context.location, context.background, context.mood, context.character, opts.q, context.query]);
    var audioTerms = uniqueTerms([context.music, context.sfx, context.mood, context.location, opts.q, context.query]);
    var characterTerms = uniqueTerms([context.character, context.mood, opts.q, context.query]);
    var kind = opts.kind || context.kind || 'all';
    if (intent === 'background' || intent === 'character' || intent === 'prop') kind = 'image';
    if (intent === 'music' || intent === 'sfx' || intent === 'audio') kind = 'audio';
    return {
      intent: intent,
      kind: kind,
      query: terms.join(' '),
      terms: terms,
      visualTerms: visualTerms,
      audioTerms: audioTerms,
      characterTerms: characterTerms
    };
  }

  function searchForSceneContext(context, opts) {
    var search = buildSceneSearchContext(context, opts);
    var q = opts && opts.q !== undefined ? opts.q : '';
    return listAssets({
      q: q || '',
      kind: search.kind,
      tag: opts && opts.tag,
      collection: opts && opts.collection,
      state: opts && opts.state || 'active'
    }).then(function (assets) {
      return {
        search: search,
        assets: assets
      };
    });
  }

  function buildReferencePayload(ref) {
    return {
      app_id: APP_ID,
      app_name: APP_NAME,
      entity_type: ref.entityType,
      entity_id: ref.entityId,
      field: ref.field,
      label: ref.label || ref.field || 'TellStory asset'
    };
  }

  function createReference(assetLibraryId, ref) {
    var s = getSettings();
    if (!isEnabled() || !assetLibraryId) return Promise.reject(new Error('AssetLibrary is not configured'));
    return fetchJson(apiUrl('/api/v1/assets/' + encodeURIComponent(assetLibraryId) + '/references'), {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify(buildReferencePayload(ref))
    });
  }

  function deleteReference(assetLibraryId, referenceId) {
    var s = getSettings();
    if (!isEnabled() || !assetLibraryId || !referenceId) return Promise.resolve();
    return fetch(apiUrl('/api/v1/assets/' + encodeURIComponent(assetLibraryId) + '/references/' + encodeURIComponent(referenceId)), {
      method: 'DELETE',
      headers: authHeaders(),
      credentials: usesProxy() ? 'same-origin' : 'same-origin'
    }).then(function (resp) {
      if (!resp.ok && resp.status !== 404) throw new Error('AssetLibrary reference delete failed: ' + resp.status);
    });
  }

  function extractReferenceId(data) {
    if (!data) return '';
    if (data.reference_id !== undefined && data.reference_id !== null) return String(data.reference_id);
    if (data.id !== undefined && data.id !== null) return String(data.id);
    if (data.reference && data.reference.id !== undefined && data.reference.id !== null) return String(data.reference.id);
    return '';
  }

  function scheduleReconcile(delayMs) {
    if (!isEnabled()) return;
    clearTimeout(_reconcileTimer);
    _reconcileTimer = setTimeout(function () {
      reconcileReferences();
    }, delayMs === undefined ? 900 : delayMs);
  }

  function reconcileReferences(callback) {
    callback = callback || function () {};
    if (_reconcileRunning || !isEnabled() || !window.assetStore || !window.assetStore.getAll || !window.assetStore.getUsageReferenceMap) {
      callback(null, { created: 0, removed: 0, pending: 0 });
      return;
    }
    _reconcileRunning = true;
    window.assetStore.getAll(function (err, all) {
      window.assetStore.getUsageReferenceMap(function (err2, usageMap) {
        var remoteAssets = (all || []).filter(function (a) { return a.source === 'assetlibrary' && a.assetlibraryId; });
        var queue = [];
        for (var i = 0; i < remoteAssets.length; i++) {
          collectReferenceTasks(queue, remoteAssets[i], usageMap[remoteAssets[i].id] || []);
        }
        runReferenceTasks(queue, 0, { created: 0, removed: 0, pending: 0 }, function (result) {
          _reconcileRunning = false;
          callback(null, result);
        });
      });
    });
  }

  function collectReferenceTasks(queue, meta, currentRefs) {
    var ids = meta.assetlibraryReferenceIds || {};
    var currentKeys = {};
    for (var i = 0; i < currentRefs.length; i++) {
      currentKeys[currentRefs[i].key] = currentRefs[i];
      if (!ids[currentRefs[i].key]) {
        queue.push({ action: 'create', meta: meta, ref: currentRefs[i] });
      }
    }
    var storedKeys = Object.keys(ids);
    for (var j = 0; j < storedKeys.length; j++) {
      if (!currentKeys[storedKeys[j]]) {
        queue.push({ action: 'delete', meta: meta, key: storedKeys[j], referenceId: ids[storedKeys[j]] });
      }
    }
  }

  function runReferenceTasks(queue, idx, result, done) {
    if (idx >= queue.length) { done(result); return; }
    var task = queue[idx];
    if (task.action === 'create') {
      createReference(task.meta.assetlibraryId, task.ref).then(function (data) {
        var id = extractReferenceId(data);
        if (!id) {
          window.assetStore.updateMeta(task.meta.id, { assetlibraryPendingSync: true }, function () {
            result.pending++;
            runReferenceTasks(queue, idx + 1, result, done);
          });
          return;
        }
        var ids = task.meta.assetlibraryReferenceIds || {};
        ids[task.ref.key] = id;
        window.assetStore.updateMeta(task.meta.id, {
          assetlibraryReferenceIds: ids,
          assetlibraryPendingSync: false
        }, function () {
          result.created++;
          runReferenceTasks(queue, idx + 1, result, done);
        });
      }).catch(function () {
        window.assetStore.updateMeta(task.meta.id, { assetlibraryPendingSync: true }, function () {
          result.pending++;
          runReferenceTasks(queue, idx + 1, result, done);
        });
      });
    } else {
      deleteReference(task.meta.assetlibraryId, task.referenceId).then(function () {
        var ids = task.meta.assetlibraryReferenceIds || {};
        delete ids[task.key];
        window.assetStore.updateMeta(task.meta.id, {
          assetlibraryReferenceIds: ids,
          assetlibraryPendingSync: false
        }, function () {
          result.removed++;
          runReferenceTasks(queue, idx + 1, result, done);
        });
      }).catch(function () {
        window.assetStore.updateMeta(task.meta.id, { assetlibraryPendingSync: true }, function () {
          result.pending++;
          runReferenceTasks(queue, idx + 1, result, done);
        });
      });
    }
  }

  function init() {
    if (window.TSCore && window.TSCore.on) {
      window.TSCore.on('scene:changed', function () { scheduleReconcile(); });
      window.TSCore.on('scene:loaded', function () { scheduleReconcile(1500); });
    }

    window.addEventListener('message', function (event) {
      var data = event.data || {};
      if (data.type !== 'assetlibrary:selected' || !data.asset || !window.designerAssets) return;
      var s = getSettings();
      if (!s.baseUrl || (event.origin !== 'null' && normalizeUrl('/', event.origin).indexOf(s.baseUrl) !== 0 && event.origin !== s.baseUrl)) {
        if (s.baseUrl && event.origin !== s.baseUrl) {
          console.warn('[AssetLibrary] Ignoring picker message from unexpected origin:', event.origin);
          return;
        }
      }
      window.designerAssets.importFromAssetLibrary(data.asset, function (err) {
        if (err && window.editor && window.editor.showToast) window.editor.showToast(err.message);
        if (!err && window.editor && window.editor.showToast) window.editor.showToast('Added AssetLibrary asset');
        if (window.designerAssetBrowser && window.designerAssetBrowser.render) window.designerAssetBrowser.render();
        if (window.designerAssetManager && window.designerAssetManager.refresh) window.designerAssetManager.refresh();
      });
    });
  }

  window.assetLibraryClient = {
    APP_ID: APP_ID,
    APP_NAME: APP_NAME,
    getSettings: getSettings,
    isEnabled: isEnabled,
    normalizeUrl: normalizeUrl,
    normalizeAsset: normalizeAsset,
    buildPickerUrl: buildPickerUrl,
    testConnection: testConnection,
    getLastError: function () { return _lastError; },
    apiUrl: apiUrl,
    listAssets: listAssets,
    listTags: listTags,
    listCollections: listCollections,
    buildSceneSearchContext: buildSceneSearchContext,
    searchForSceneContext: searchForSceneContext,
    buildReferencePayload: buildReferencePayload,
    createReference: createReference,
    deleteReference: deleteReference,
    scheduleReconcile: scheduleReconcile,
    reconcileReferences: reconcileReferences,
    _test: {
      normalizeUrl: normalizeUrl,
      normalizeAsset: normalizeAsset,
      normalizeFacetItem: normalizeFacetItem,
      buildSceneSearchContext: buildSceneSearchContext,
      buildReferencePayload: buildReferencePayload,
      apiUrl: apiUrl,
      normalizeSettings: normalizeSettings
    }
  };

  init();
  console.log('[TellStory] assetlibrary-client.js loaded');
})();
