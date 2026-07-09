/* ============================================================
   TellStory — Dedicated Asset Manager Workspace
   Full-screen asset management: grid view, detail panel,
   multi-select, search, storage dashboard.
   Exposes: window.designerAssetManager
   ============================================================ */
(function () {
  'use strict';

  var _container = null;
  var _filter = 'all';
  var _scope = 'story';
  var _searchText = '';
  var _searchTimer = null;
  var _cachedAssets = [];
  var _usageMap = {};
  var _libraryTags = [];
  var _libraryCollections = [];
  var _libraryTag = '';
  var _libraryCollection = '';
  var _selectedAssets = {};  // assetId -> true
  var _detailAssetId = null;
  var _initialized = false;

  // ── Init ──────────────────────────────────────────────────

  function init() {
    if (_initialized) return;
    _initialized = true;
    _container = document.getElementById('asset-manager-container');

    if (window.workspace) {
      window.workspace.onActivate('assets', function () {
        render();
      });
      window.workspace.onDeactivate('assets', function () {
        _detailAssetId = null;
        _selectedAssets = {};
      });
    }

    // Clear cache when a new story loads
    if (window.TSCore) {
      window.TSCore.on('scene:loaded', function () {
        _cachedAssets = [];
        _usageMap = {};
        _searchText = '';
        _selectedAssets = {};
        _detailAssetId = null;
      });
    }
  }

  // ── Render ────────────────────────────────────────────────

  function render() {
    if (!_container) return;
    var store = window.assetStore;
    if (!store) {
      _container.innerHTML = '<div class="am-empty">Asset store not available.</div>';
      return;
    }

    // Library scope fetches AssetLibrary assets when configured.
    if (_scope === 'library') {
      if (window.assetLibraryClient && window.assetLibraryClient.isEnabled()) {
        Promise.all([
          window.assetLibraryClient.listAssets({ q: _searchText, kind: _filter, tag: _libraryTag, collection: _libraryCollection }),
          window.assetLibraryClient.listTags ? window.assetLibraryClient.listTags() : Promise.resolve([]),
          window.assetLibraryClient.listCollections ? window.assetLibraryClient.listCollections() : Promise.resolve([])
        ]).then(function (parts) {
          _cachedAssets = parts[0] || [];
          _libraryTags = parts[1] || [];
          _libraryCollections = parts[2] || [];
          _usageMap = {};
          _doRender();
        });
      } else {
        _cachedAssets = [];
        _libraryTags = [];
        _libraryCollections = [];
        _usageMap = {};
        _doRender();
      }
      return;
    }

    var storyId = window.designerData ? window.designerData.getStoryId() : null;
    var fetchFn = _scope === 'all' ? store.getAll :
                  _scope === 'global' ? function (cb) { store.getByScope('global', null, cb); } :
                  function (cb) { store.getForStory(storyId, cb); };

    fetchFn(function (err, assets) {
      _cachedAssets = assets || [];
      if (store.getUsageMap) {
        store.getUsageMap(function (err, map) {
          _usageMap = map || {};
          _doRender();
        });
      } else {
        _usageMap = {};
        _doRender();
      }
    });
  }

  function refresh() { render(); }

  function _assetsByIds(ids) {
    var out = [];
    ids = ids || [];
    for (var i = 0; i < ids.length; i++) {
      for (var j = 0; j < _cachedAssets.length; j++) {
        if (String(_cachedAssets[j].id) === String(ids[i])) {
          out.push(_cachedAssets[j]);
          break;
        }
      }
    }
    return out;
  }

  function _renderFacetSelect(id, label, value, items) {
    items = items || [];
    var html = '<label class="am-library-filter"><span>' + TSCore.escapeHtml(label) + '</span><select id="' + id + '">';
    html += '<option value="">Any ' + TSCore.escapeHtml(label.toLowerCase()) + '</option>';
    for (var i = 0; i < items.length; i++) {
      var item = items[i] || {};
      var name = item.name || '';
      if (!name) continue;
      html += '<option value="' + TSCore.escapeHtml(name) + '"' + (value === name ? ' selected' : '') + '>' +
        TSCore.escapeHtml(name) + (item.count !== null && item.count !== undefined ? ' (' + TSCore.escapeHtml(item.count) + ')' : '') +
        '</option>';
    }
    html += '</select></label>';
    return html;
  }

  function _renderLibraryFilters() {
    var chips = [];
    if (_searchText) chips.push('<button type="button" class="am-filter-chip" data-am-clear-filter="query">Search: ' + TSCore.escapeHtml(_searchText) + ' &times;</button>');
    if (_libraryTag) chips.push('<button type="button" class="am-filter-chip" data-am-clear-filter="tag">Tag: ' + TSCore.escapeHtml(_libraryTag) + ' &times;</button>');
    if (_libraryCollection) chips.push('<button type="button" class="am-filter-chip" data-am-clear-filter="collection">Collection: ' + TSCore.escapeHtml(_libraryCollection) + ' &times;</button>');
    return '<div class="am-library-filter-bar">' +
      _renderFacetSelect('am-library-tag', 'Tag', _libraryTag, _libraryTags) +
      _renderFacetSelect('am-library-collection', 'Collection', _libraryCollection, _libraryCollections) +
      '<button type="button" class="am-btn am-btn-small" id="am-library-clear-filters">Clear Filters</button>' +
      '</div>' +
      (chips.length ? '<div class="am-filter-chips">' + chips.join('') + '</div>' : '');
  }

  // ── Build UI ──────────────────────────────────────────────

  function _doRender() {
    if (!_container) return;

    // Apply filters
    var filtered = _cachedAssets;
    if (_filter !== 'all') {
      filtered = filtered.filter(function (a) { return (a.category || a.type || a.kind) === _filter; });
    }
    if (_searchText) {
      var lower = _searchText.toLowerCase();
      filtered = _scope === 'library' ? filtered : filtered.filter(function (a) {
        return (a.name || '').toLowerCase().indexOf(lower) !== -1;
      });
    }

    var selCount = Object.keys(_selectedAssets).length;
    var html = '<div class="am-layout">';

    // Main area
    html += '<div class="am-main">';

    // Toolbar
    var isLibrary = _scope === 'library';
    html += '<div class="am-toolbar"' + (isLibrary ? ' style="display:none"' : '') + '>';
    html += '<button class="am-btn" id="am-import-btn">+ Import Files</button>';
    html += '<button class="am-btn" id="am-url-btn">Import URL</button>';
    html += '<button class="am-btn" id="am-cleanup-btn">Clean Up</button>';
    html += '<button class="am-btn" id="am-reconcile-btn">Sync References</button>';
    html += '<div class="am-toolbar-spacer"></div>';
    html += '<div class="am-storage" id="am-storage"></div>';
    html += '</div>';

    if (isLibrary) {
      html += '<div class="am-toolbar">';
      if (window.assetLibraryClient && window.assetLibraryClient.isEnabled()) {
        html += '<button class="am-btn" id="am-picker-btn">Find Shared Assets</button>';
        html += '<button class="am-btn" id="am-external-picker-btn">Open Full Picker</button>';
        html += '<button class="am-btn" id="am-library-refresh-btn">Refresh</button>';
      } else {
        html += '<span class="am-storage">AssetLibrary is disabled. Configure it in Settings > Assets.</span>';
      }
      html += '<div class="am-toolbar-spacer"></div>';
      html += '</div>';
    }

    // Search
    html += '<div class="am-search">';
    html += '<input type="text" class="am-search-input" id="am-search" placeholder="Search assets by name..." value="' + TSCore.escapeHtml(_searchText) + '">';
    if (_searchText) html += '<button class="am-search-clear" id="am-search-clear">&times;</button>';
    html += '</div>';

    if (isLibrary && window.assetLibraryClient && window.assetLibraryClient.isEnabled()) {
      html += _renderLibraryFilters();
    }

    // Filters
    html += '<div class="am-filters">';
    // Scope tabs
    html += '<div class="am-scope-tabs">';
    var scopeLabels = { story: 'This Story', global: 'Global', all: 'All', library: 'Shared Library' };
    ['story', 'global', 'all', 'library'].forEach(function (s) {
      html += '<button class="am-scope-tab' + (_scope === s ? ' active' : '') + '" data-scope="' + s + '">' + scopeLabels[s] + '</button>';
    });
    html += '</div>';
    // Category tabs
    html += '<div class="am-category-tabs">';
    ['all', 'image', 'audio', 'video'].forEach(function (f) {
      var count = f === 'all' ? _cachedAssets.length : _cachedAssets.filter(function (a) { return (a.category || a.type || a.kind) === f; }).length;
      html += '<button class="am-cat-tab' + (_filter === f ? ' active' : '') + '" data-filter="' + f + '">' +
        f.charAt(0).toUpperCase() + f.slice(1) + ' (' + count + ')</button>';
    });
    html += '</div>';
    html += '</div>';

    // Bulk action bar
    if (selCount > 0) {
      var selectedAssets = _assetsByIds(Object.keys(_selectedAssets));
      var removal = window.designerAssetRemoval;
      var bulkRemovalLabel = removal ? removal.bulkRemovalLabel(selectedAssets) : 'Delete';
      html += '<div class="am-bulk-bar">';
      html += '<span class="am-bulk-count">' + selCount + ' selected</span>';
      html += '<button class="am-btn am-bulk-btn" id="am-bulk-delete">' + TSCore.escapeHtml(bulkRemovalLabel) + '</button>';
      html += '<button class="am-btn am-bulk-btn" id="am-bulk-tag">Tag</button>';
      html += '<button class="am-btn am-bulk-btn" id="am-bulk-promote">Make Global</button>';
      html += '<button class="am-btn am-bulk-btn" id="am-bulk-clear">Clear</button>';
      html += '</div>';
    }

    // Grid
    if (filtered.length === 0) {
      html += '<div class="am-empty-grid">';
      if (isLibrary) {
        var libraryError = window.assetLibraryClient && window.assetLibraryClient.getLastError ? window.assetLibraryClient.getLastError() : null;
        if (libraryError && libraryError.kind === 'auth') {
          html += '<p>AssetLibrary is configured, but this TellStory session is not authorized to read it.</p><p>Use Open Full Picker or reconnect AssetLibrary for this user.</p>';
        } else if (libraryError && libraryError.kind === 'forbidden') {
          html += '<p>AssetLibrary is reachable, but this user does not have access to the shared library.</p>';
        } else if (libraryError) {
          html += '<p>AssetLibrary could not be reached. Check the integration settings and try Refresh.</p>';
        } else {
          html += '<p>No shared library assets match your filters.</p>';
        }
      } else {
        html += _cachedAssets.length === 0 ? '<p>No assets yet. Click <strong>+ Import Files</strong> to get started.</p>' : '<p>No assets match your filters.</p>';
      }
      html += '</div>';
    } else {
      html += '<div class="am-grid">';
      for (var i = 0; i < filtered.length; i++) {
        html += _renderCard(filtered[i]);
      }
      html += '</div>';
    }

    // Storage bar
    html += '<div class="am-storage-bar" id="am-storage-bar"><div class="am-storage-fill"></div><span class="am-storage-label"></span></div>';

    html += '</div>'; // /am-main

    // Detail panel
    if (_detailAssetId) {
      html += _renderDetail(_detailAssetId);
    }

    html += '</div>'; // /am-layout

    _container.innerHTML = html;
    _bindEvents();
    _loadThumbnails(filtered);
    _fetchStorageEstimate();

    // Restore search focus
    if (_searchText) {
      var inp = _container.querySelector('#am-search');
      if (inp) { inp.focus(); inp.selectionStart = inp.selectionEnd = inp.value.length; }
    }
  }

  // ── Card Rendering ────────────────────────────────────────

  function _renderCard(asset) {
    var category = asset.category || asset.type || asset.kind || 'image';
    var selected = !!_selectedAssets[asset.id];
    var usage = _usageMap[asset.id];

    var thumb = '';
    if (category === 'image') {
      thumb = '<img class="am-card-thumb-img" data-asset-id="' + asset.id + '" src="" alt="" draggable="false">';
    } else if (category === 'audio') {
      thumb = '<div class="am-card-thumb-icon">&#9835;</div>';
    } else if (category === 'video') {
      thumb = '<div class="am-card-thumb-icon">&#9654;</div>';
    } else {
      thumb = '<div class="am-card-thumb-icon">Aa</div>';
    }

    var meta = '';
    var w = asset.width;
    var h = asset.height;
    var size = asset.fileSize || asset.size_bytes;
    if (w && h) meta = w + '\u00D7' + h;
    if (size) {
      var kb = Math.round(size / 1024);
      meta += (meta ? ' \u00B7 ' : '') + (kb > 1024 ? (kb / 1024).toFixed(1) + 'MB' : kb + 'KB');
    }
    if (_scope !== 'library') {
      if (usage) {
        meta += (meta ? ' \u00B7 ' : '') + usage.count + ' use' + (usage.count !== 1 ? 's' : '');
      } else {
        meta += (meta ? ' \u00B7 ' : '') + 'unused';
      }
    }

    // Library assets get a platform badge + add buttons instead of scope badge + checkbox
    if (_scope === 'library') {
      return '<div class="am-card am-card-library" data-asset-id="' + asset.id + '">' +
        '<div class="am-card-thumb">' + ((asset.thumbUrl || asset.thumbnail_url) ? '<img class="am-card-thumb-img" src="' + TSCore.escapeHtml(asset.thumbUrl || asset.thumbnail_url) + '" alt="" draggable="false">' : thumb) + '</div>' +
        '<div class="am-card-info">' +
          '<div class="am-card-name">' + TSCore.escapeHtml(asset.name || asset.display_name || 'Untitled') + '</div>' +
          '<div class="am-card-meta">' + meta + '</div>' +
          '<span class="am-badge am-badge-library">Linked</span>' +
        '</div>' +
        '<div class="am-card-library-actions">' +
          '<button class="am-btn am-btn-small am-lib-add-story" data-asset-id="' + asset.id + '" title="Use in this story">Add to Story</button>' +
          '<button class="am-btn am-btn-small am-lib-add-global" data-asset-id="' + asset.id + '" title="Save as reusable">Add to Global</button>' +
        '</div>' +
      '</div>';
    }

    var scopeBadge = asset.scope === 'global' ? '<span class="am-badge am-badge-global">Global</span>' :
                     asset.scope === 'story' ? '<span class="am-badge am-badge-story">Story</span>' : '';
    if (asset.source === 'assetlibrary') {
      scopeBadge += '<span class="am-badge am-badge-library">Linked</span>';
      if (asset.assetlibraryPendingSync) scopeBadge += '<span class="am-badge am-badge-pending">Pending Sync</span>';
      if (!asset.assetlibraryFileUrl && !asset.sourceUrl) scopeBadge += '<span class="am-badge am-badge-missing">Missing</span>';
    }

    return '<div class="am-card' + (selected ? ' selected' : '') + '" data-asset-id="' + asset.id + '" draggable="true">' +
      '<input type="checkbox" class="am-card-check" data-asset-id="' + asset.id + '"' + (selected ? ' checked' : '') + '>' +
      '<div class="am-card-thumb">' + thumb + '</div>' +
      '<div class="am-card-info">' +
        '<div class="am-card-name">' + TSCore.escapeHtml(asset.name) + '</div>' +
        '<div class="am-card-meta">' + meta + '</div>' +
        scopeBadge +
      '</div>' +
      '</div>';
  }

  // ── Detail Panel ──────────────────────────────────────────

  function _renderDetail(assetId) {
    var asset = null;
    for (var i = 0; i < _cachedAssets.length; i++) {
      if (_cachedAssets[i].id === assetId) { asset = _cachedAssets[i]; break; }
    }
    if (!asset) return '';

    var category = asset.category || 'image';
    var usage = _usageMap[assetId];

    var html = '<aside class="am-detail">';
    html += '<div class="am-detail-header">';
    html += '<span class="am-detail-title">Details</span>';
    html += '<button class="am-detail-close" id="am-detail-close">&times;</button>';
    html += '</div>';

    // Preview
    if (category === 'image') {
      html += '<div class="am-detail-preview-wrap"><img class="am-detail-preview" id="am-detail-img" data-asset-id="' + assetId + '" src="" alt=""></div>';
    } else if (category === 'audio') {
      html += '<div class="am-detail-preview-wrap"><audio id="am-detail-audio" data-asset-id="' + assetId + '" controls></audio></div>';
    } else if (category === 'video') {
      html += '<div class="am-detail-preview-wrap"><video id="am-detail-video" data-asset-id="' + assetId + '" controls style="max-width:100%;max-height:200px"></video></div>';
    }

    // Metadata table
    html += '<div class="am-detail-meta">';
    html += '<div class="am-detail-row"><span class="am-detail-label">Name</span><span class="am-detail-value">' + TSCore.escapeHtml(asset.name) + '</span></div>';
    html += '<div class="am-detail-row"><span class="am-detail-label">Category</span><span class="am-detail-value">' + category + '</span></div>';
    if (asset.width && asset.height) html += '<div class="am-detail-row"><span class="am-detail-label">Dimensions</span><span class="am-detail-value">' + asset.width + ' \u00D7 ' + asset.height + '</span></div>';
    if (asset.fileSize) {
      var kb = Math.round(asset.fileSize / 1024);
      html += '<div class="am-detail-row"><span class="am-detail-label">Size</span><span class="am-detail-value">' + (kb > 1024 ? (kb / 1024).toFixed(1) + ' MB' : kb + ' KB') + '</span></div>';
    }
    html += '<div class="am-detail-row"><span class="am-detail-label">Scope</span><span class="am-detail-value">' + (asset.scope || 'unknown') + '</span></div>';
    if (asset.contentHash) html += '<div class="am-detail-row"><span class="am-detail-label">Hash</span><span class="am-detail-value am-hash">' + asset.contentHash.substring(0, 16) + '...</span></div>';
    if (asset.tags && asset.tags.length) html += '<div class="am-detail-row"><span class="am-detail-label">Tags</span><span class="am-detail-value">' + asset.tags.join(', ') + '</span></div>';
    html += '</div>';

    // Usage
    html += '<div class="am-detail-section-title">Usage</div>';
    if (usage && usage.count > 0) {
      html += '<div class="am-detail-usage">';
      if (usage.scenes.length > 0) {
        html += '<div class="am-detail-usage-group"><strong>Scenes:</strong> ' + usage.scenes.map(function (s) { return TSCore.escapeHtml(s); }).join(', ') + '</div>';
      }
      if (usage.characters.length > 0) {
        html += '<div class="am-detail-usage-group"><strong>Characters:</strong> ' + usage.characters.join(', ') + '</div>';
      }
      if (usage.locations.length > 0) {
        html += '<div class="am-detail-usage-group"><strong>Locations:</strong> ' + usage.locations.join(', ') + '</div>';
      }
      html += '</div>';
    } else {
      html += '<div class="am-detail-usage-empty">Not used in any scene.</div>';
    }

    // Actions
    var removal = window.designerAssetRemoval;
    var removeLabel = removal ? removal.removalLabel(asset) : 'Delete';
    html += '<div class="am-detail-actions">';
    html += '<button class="am-btn" id="am-detail-rename" data-id="' + assetId + '">Rename</button>';
    html += '<button class="am-btn" id="am-detail-copy-ref" data-id="' + assetId + '">Copy Ref</button>';
    if (asset.scope === 'story') {
      html += '<button class="am-btn" id="am-detail-promote" data-id="' + assetId + '">Make Global</button>';
    } else if (asset.scope === 'global') {
      html += '<button class="am-btn" id="am-detail-demote" data-id="' + assetId + '">Move to Story</button>';
    }
    html += '<button class="am-btn am-btn-danger" id="am-detail-delete" data-id="' + assetId + '">' + TSCore.escapeHtml(removeLabel) + '</button>';
    html += '</div>';

    html += '</aside>';
    return html;
  }

  // ── Load Thumbnails & Detail Preview ──────────────────────

  function _loadThumbnails(filtered) {
    if (!window.assetStore) return;
    for (var i = 0; i < filtered.length; i++) {
      (function (asset) {
        if ((asset.category || asset.type) !== 'image') return;
        window.assetStore.getThumb(asset.id, function (err, thumbData) {
          if (!thumbData || !_container) return;
          var el = _container.querySelector('.am-card-thumb-img[data-asset-id="' + asset.id + '"]');
          if (el) el.src = thumbData;
        });
      })(filtered[i]);
    }

    // Detail preview
    if (_detailAssetId && window.assetStore) {
      var ref = '#asset:' + _detailAssetId;
      window.assetStore.resolve(ref, function (err, url) {
        if (!url || !_container) return;
        var img = _container.querySelector('#am-detail-img[data-asset-id="' + _detailAssetId + '"]');
        if (img) img.src = url;
        var audio = _container.querySelector('#am-detail-audio[data-asset-id="' + _detailAssetId + '"]');
        if (audio) audio.src = url;
        var video = _container.querySelector('#am-detail-video[data-asset-id="' + _detailAssetId + '"]');
        if (video) video.src = url;
      });
    }
  }

  // ── Storage Estimate ──────────────────────────────────────

  function _fetchStorageEstimate() {
    var store = window.assetStore;
    if (!store || !_container) return;

    // Prefer app-level stats if available, fall back to browser estimate
    var fn = store.getAppStorageStats || store.getStorageEstimate;
    fn(null, function (err, stats) {
      if (!stats || !_container) return;
      var bar = _container.querySelector('#am-storage-bar');
      if (!bar) return;
      var fill = bar.querySelector('.am-storage-fill');
      var label = bar.querySelector('.am-storage-label');

      // getAppStorageStats returns accountUsed/accountLimit/accountPercent
      var used = stats.accountUsed !== undefined ? stats.accountUsed : stats.used;
      var limit = stats.accountLimit !== undefined ? stats.accountLimit : stats.quota;
      var pct = stats.accountPercent !== undefined ? stats.accountPercent : stats.percentUsed;

      var usedMB = (used / (1024 * 1024)).toFixed(1);
      var limitMB = Math.round(limit / (1024 * 1024));
      if (fill) fill.style.width = Math.min(pct, 100) + '%';
      if (label) label.textContent = usedMB + ' MB / ' + limitMB + ' MB (' + pct + '%)';

      var storageEl = _container.querySelector('#am-storage');
      if (storageEl) storageEl.textContent = usedMB + ' MB used';
    });
  }

  // ── Events ────────────────────────────────────────────────

  function _addLibraryAsset(assetId, scope) {
    var asset = null;
    for (var i = 0; i < _cachedAssets.length; i++) {
      if (String(_cachedAssets[i].id) === String(assetId)) { asset = _cachedAssets[i]; break; }
    }
    if (!asset || !window.assetStore || !window.assetStore.importAssetLibraryAsset) {
      if (window.editor && window.editor.showToast) window.editor.showToast('Could not find AssetLibrary asset');
      return;
    }

    var storyId = scope === 'story' && window.designerData ? window.designerData.getStoryId() : null;
    window.assetStore.importAssetLibraryAsset(asset, { scope: scope, storyId: storyId }, function (err, meta) {
      if (err) {
        if (window.editor && window.editor.showToast) window.editor.showToast('Import failed: ' + err.message);
        return;
      }
      if (window.designerAssets && window.designerData) {
        window.designerData.setAsset(meta.id, {
          id: meta.id,
          type: meta.category || 'image',
          name: meta.name,
          src: '#asset:' + meta.id,
          thumbnail: null,
          metadata: { width: meta.width || null, height: meta.height || null, durationMs: meta.durationMs || null, fileSize: meta.fileSize || null }
        });
      }
      if (window.editor && window.editor.showToast) window.editor.showToast('Added "' + meta.name + '" to ' + (scope === 'global' ? 'My Assets' : 'this story'));
      _scope = scope;
      render();
    });
  }

  function _bindEvents() {
    if (!_container) return;

    var pickerBtn = _container.querySelector('#am-picker-btn');
    if (pickerBtn) pickerBtn.addEventListener('click', function () {
      if (window.designerAssetDrawer) {
        window.designerAssetDrawer.open({ intent: 'scene', kind: _filter, query: _searchText, tag: _libraryTag, collection: _libraryCollection });
        return;
      }
      var url = window.assetLibraryClient && window.assetLibraryClient.buildPickerUrl({ kind: _filter, tag: _libraryTag, collection: _libraryCollection });
      if (url) window.open(url, 'assetlibrary-picker', 'width=1100,height=760');
    });

    var externalPickerBtn = _container.querySelector('#am-external-picker-btn');
    if (externalPickerBtn) externalPickerBtn.addEventListener('click', function () {
      var url = window.assetLibraryClient && window.assetLibraryClient.buildPickerUrl({ kind: _filter, tag: _libraryTag, collection: _libraryCollection });
      if (url) window.open(url, 'assetlibrary-picker', 'width=1100,height=760');
    });

    var libraryRefreshBtn = _container.querySelector('#am-library-refresh-btn');
    if (libraryRefreshBtn) libraryRefreshBtn.addEventListener('click', function () { render(); });

    var reconcileBtn = _container.querySelector('#am-reconcile-btn');
    if (reconcileBtn) reconcileBtn.addEventListener('click', function () {
      if (!window.assetLibraryClient) return;
      reconcileBtn.disabled = true;
      reconcileBtn.textContent = 'Syncing...';
      window.assetLibraryClient.reconcileReferences(function (err, result) {
        reconcileBtn.disabled = false;
        reconcileBtn.textContent = 'Sync References';
        result = result || {};
        if (window.editor && window.editor.showToast) {
          window.editor.showToast('AssetLibrary refs: ' + (result.created || 0) + ' created, ' + (result.removed || 0) + ' removed, ' + (result.pending || 0) + ' pending');
        }
        render();
      });
    });

    // Search
    var searchInput = _container.querySelector('#am-search');
    if (searchInput) {
      searchInput.addEventListener('input', function () {
        var val = this.value;
        clearTimeout(_searchTimer);
        _searchTimer = setTimeout(function () {
          _searchText = val;
          if (_scope === 'library') render();
          else _doRender();
          var inp = _container && _container.querySelector('#am-search');
          if (inp) { inp.focus(); inp.selectionStart = inp.selectionEnd = inp.value.length; }
        }, 80);
      });
    }
    var searchClear = _container.querySelector('#am-search-clear');
    if (searchClear) searchClear.addEventListener('click', function () { _searchText = ''; if (_scope === 'library') render(); else _doRender(); });

    var libraryTag = _container.querySelector('#am-library-tag');
    if (libraryTag) libraryTag.addEventListener('change', function () {
      _libraryTag = this.value || '';
      render();
    });
    var libraryCollection = _container.querySelector('#am-library-collection');
    if (libraryCollection) libraryCollection.addEventListener('change', function () {
      _libraryCollection = this.value || '';
      render();
    });
    var libraryClear = _container.querySelector('#am-library-clear-filters');
    if (libraryClear) libraryClear.addEventListener('click', function () {
      _searchText = '';
      _libraryTag = '';
      _libraryCollection = '';
      render();
    });
    var clearFilterBtns = _container.querySelectorAll('[data-am-clear-filter]');
    for (var cf = 0; cf < clearFilterBtns.length; cf++) {
      clearFilterBtns[cf].addEventListener('click', function () {
        var filter = this.getAttribute('data-am-clear-filter');
        if (filter === 'query') _searchText = '';
        if (filter === 'tag') _libraryTag = '';
        if (filter === 'collection') _libraryCollection = '';
        render();
      });
    }

    // Scope tabs
    var scopeTabs = _container.querySelectorAll('.am-scope-tab');
    for (var si = 0; si < scopeTabs.length; si++) {
      scopeTabs[si].addEventListener('click', function () { _scope = this.dataset.scope; _selectedAssets = {}; _detailAssetId = null; render(); });
    }

    // Category tabs
    var catTabs = _container.querySelectorAll('.am-cat-tab');
    for (var ci = 0; ci < catTabs.length; ci++) {
      catTabs[ci].addEventListener('click', function () { _filter = this.dataset.filter; if (_scope === 'library') render(); else _doRender(); });
    }

    // Library "Add" buttons (event delegation)
    var libAddStory = _container.querySelectorAll('.am-lib-add-story');
    var libAddGlobal = _container.querySelectorAll('.am-lib-add-global');
    for (var ls = 0; ls < libAddStory.length; ls++) {
      libAddStory[ls].addEventListener('click', function () {
        _addLibraryAsset(this.dataset.assetId, 'story');
      });
    }
    for (var lg = 0; lg < libAddGlobal.length; lg++) {
      libAddGlobal[lg].addEventListener('click', function () {
        _addLibraryAsset(this.dataset.assetId, 'global');
      });
    }

    // Import
    var importBtn = _container.querySelector('#am-import-btn');
    if (importBtn) importBtn.addEventListener('click', function () {
      if (window.designerAssets) window.designerAssets.openFilePicker('image/*,audio/*,video/*', function () { render(); });
    });

    // URL import
    var urlBtn = _container.querySelector('#am-url-btn');
    if (urlBtn) urlBtn.addEventListener('click', function () {
      var url = prompt('Enter image/media URL:');
      if (!url || !url.trim()) return;
      if (window.designerAssets) window.designerAssets.importFromUrl(url.trim(), null, null, function () { render(); });
    });

    // Clean up
    var cleanupBtn = _container.querySelector('#am-cleanup-btn');
    if (cleanupBtn) cleanupBtn.addEventListener('click', function () {
      if (!window.assetStore || !window.assetStore.getOrphanedAssets) return;
      window.assetStore.getOrphanedAssets(function (err, orphaned) {
        if (!orphaned || orphaned.length === 0) {
          if (window.editor && window.editor.showToast) window.editor.showToast('No unused assets found');
          return;
        }
        var removal = window.designerAssetRemoval;
        var confirmText = removal ? removal.bulkRemovalConfirm(orphaned) : 'Delete ' + orphaned.length + ' unused asset(s)?';
        if (!confirm(confirmText)) return;
        var pending = orphaned.length;
        for (var d = 0; d < orphaned.length; d++) {
          (function (asset) {
            window.assetStore.remove(asset.id, function () {
              pending--;
              if (pending === 0) {
                if (window.editor && window.editor.showToast && removal) window.editor.showToast(removal.bulkRemovalToast(orphaned));
                render();
              }
            });
          })(orphaned[d]);
        }
      });
    });

    // Card clicks — open detail
    var cards = _container.querySelectorAll('.am-card');
    for (var ci2 = 0; ci2 < cards.length; ci2++) {
      cards[ci2].addEventListener('click', function (e) {
        if (e.target.classList.contains('am-card-check')) return; // checkbox handled separately
        _detailAssetId = this.dataset.assetId;
        _doRender();
      });
      // Drag
      cards[ci2].addEventListener('dragstart', function (e) {
        e.dataTransfer.setData('text/plain', 'asset:' + this.dataset.assetId);
        e.dataTransfer.effectAllowed = 'copy';
      });
    }

    // Checkboxes — multi-select
    var checks = _container.querySelectorAll('.am-card-check');
    for (var ch = 0; ch < checks.length; ch++) {
      checks[ch].addEventListener('change', function () {
        var id = this.dataset.assetId;
        if (this.checked) {
          _selectedAssets[id] = true;
        } else {
          delete _selectedAssets[id];
        }
        _doRender();
      });
    }

    // Bulk actions
    var bulkDelete = _container.querySelector('#am-bulk-delete');
    if (bulkDelete) bulkDelete.addEventListener('click', function () {
      var ids = Object.keys(_selectedAssets);
      var selectedAssets = _assetsByIds(ids);
      var removal = window.designerAssetRemoval;
      var confirmText = removal ? removal.bulkRemovalConfirm(selectedAssets) : 'Delete ' + ids.length + ' asset(s)?';
      if (!confirm(confirmText)) return;
      var pending = ids.length;
      ids.forEach(function (id) {
        window.assetStore.getMeta(id, function (err, meta) {
          window.assetStore.remove(id, function () {
            pending--;
            if (pending === 0) {
              if (window.editor && window.editor.showToast && removal) window.editor.showToast(removal.bulkRemovalToast(selectedAssets));
              _selectedAssets = {};
              render();
            }
          });
        });
      });
    });

    var bulkTag = _container.querySelector('#am-bulk-tag');
    if (bulkTag) bulkTag.addEventListener('click', function () {
      var tag = prompt('Add tag to selected assets:');
      if (!tag || !tag.trim()) return;
      tag = tag.trim().toLowerCase();
      var ids = Object.keys(_selectedAssets);
      var pending = ids.length;
      ids.forEach(function (id) {
        window.assetStore.getMeta(id, function (err, meta) {
          if (!meta) { pending--; if (pending === 0) render(); return; }
          var tags = (meta.tags || []).slice();
          if (tags.indexOf(tag) === -1) tags.push(tag);
          window.assetStore.updateMeta(id, { tags: tags }, function () {
            pending--;
            if (pending === 0) render();
          });
        });
      });
    });

    var bulkPromote = _container.querySelector('#am-bulk-promote');
    if (bulkPromote) bulkPromote.addEventListener('click', function () {
      var ids = Object.keys(_selectedAssets);
      var pending = ids.length;
      ids.forEach(function (id) {
        window.assetStore.updateMeta(id, { scope: 'global', storyId: null }, function () {
          pending--;
          if (pending === 0) { _selectedAssets = {}; render(); }
        });
      });
    });

    var bulkClear = _container.querySelector('#am-bulk-clear');
    if (bulkClear) bulkClear.addEventListener('click', function () { _selectedAssets = {}; _doRender(); });

    // Detail panel actions
    var detailClose = _container.querySelector('#am-detail-close');
    if (detailClose) detailClose.addEventListener('click', function () { _detailAssetId = null; _doRender(); });

    var detailRename = _container.querySelector('#am-detail-rename');
    if (detailRename) detailRename.addEventListener('click', function () {
      var id = this.dataset.id;
      var current = '';
      for (var i = 0; i < _cachedAssets.length; i++) { if (_cachedAssets[i].id === id) { current = _cachedAssets[i].name; break; } }
      var newName = prompt('Rename asset:', current);
      if (!newName || !newName.trim() || newName.trim() === current) return;
      window.assetStore.updateMeta(id, { name: newName.trim() }, function () { render(); });
    });

    var detailCopyRef = _container.querySelector('#am-detail-copy-ref');
    if (detailCopyRef) detailCopyRef.addEventListener('click', function () {
      var ref = '#asset:' + this.dataset.id;
      if (navigator.clipboard) {
        navigator.clipboard.writeText(ref);
        if (window.editor && window.editor.showToast) window.editor.showToast('Copied: ' + ref);
      }
    });

    var detailPromote = _container.querySelector('#am-detail-promote');
    if (detailPromote) detailPromote.addEventListener('click', function () {
      window.assetStore.updateMeta(this.dataset.id, { scope: 'global', storyId: null }, function () { render(); });
    });

    var detailDemote = _container.querySelector('#am-detail-demote');
    if (detailDemote) detailDemote.addEventListener('click', function () {
      var storyId = window.designerData ? window.designerData.getStoryId() : null;
      window.assetStore.updateMeta(this.dataset.id, { scope: 'story', storyId: storyId }, function () { render(); });
    });

    var detailDelete = _container.querySelector('#am-detail-delete');
    if (detailDelete) detailDelete.addEventListener('click', function () {
      var delId = this.dataset.id;
      window.assetStore.getMeta(delId, function (err, meta) {
        var removal = window.designerAssetRemoval;
        var confirmText = removal ? removal.removalConfirm(meta) : 'Delete this asset?';
        if (!confirm(confirmText)) return;
        window.assetStore.remove(delId, function () {
          if (window.editor && window.editor.showToast) {
            window.editor.showToast(removal ? removal.removalToast(meta) : 'Deleted asset from TellStory.');
          }
          _detailAssetId = null;
          render();
        });
      });
    });
  }

  // ── Public API ────────────────────────────────────────────

  window.designerAssetManager = {
    init: init,
    render: render,
    refresh: refresh
  };

  console.log('[TellStory] designer-asset-manager.js loaded');
})();
