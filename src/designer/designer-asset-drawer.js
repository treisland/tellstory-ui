/* ============================================================
   TellStory Designer — Native AssetLibrary Drawer
   Story-aware media discovery without leaving TellStory.
   Exposes: window.designerAssetDrawer
   ============================================================ */
(function () {
  'use strict';

  var _root = null;
  var _state = {
    open: false,
    loading: false,
    error: '',
    query: '',
    kind: 'all',
    tag: '',
    collection: '',
    intent: 'scene',
    context: {},
    assets: [],
    tags: [],
    collections: [],
    search: null
  };
  var _searchTimer = null;
  var RECENT_KEY = 'tellstory_asset_library_recent';

  var INTENTS = {
    scene: { title: 'Find Scene Assets', action: 'Use in This Story', kind: 'all' },
    background: { title: 'Choose Background', action: 'Set Background', kind: 'image' },
    character: { title: 'Cast Character', action: 'Cast', kind: 'image' },
    prop: { title: 'Add Prop', action: 'Add Prop', kind: 'image' },
    music: { title: 'Choose Music', action: 'Add Music Cue', kind: 'audio' },
    sfx: { title: 'Add Sound', action: 'Add Sound', kind: 'audio' }
  };

  function esc(value) {
    return window.TSCore ? window.TSCore.escapeHtml(value == null ? '' : String(value)) : String(value || '');
  }

  function ensureRoot() {
    if (_root) return _root;
    _root = document.getElementById('ts-asset-drawer');
    if (!_root) {
      _root = document.createElement('div');
      _root.id = 'ts-asset-drawer';
      _root.className = 'ts-asset-drawer-shell';
      _root.hidden = true;
      document.body.appendChild(_root);
    }
    _root.addEventListener('click', function (event) {
      if (event.target === _root || event.target.closest('[data-asset-drawer-close]')) close();
      var intentBtn = event.target.closest('[data-asset-drawer-intent]');
      if (intentBtn) {
        setIntent(intentBtn.getAttribute('data-asset-drawer-intent'));
      }
      var kindBtn = event.target.closest('[data-asset-drawer-kind]');
      if (kindBtn) {
        _state.kind = kindBtn.getAttribute('data-asset-drawer-kind') || 'all';
        render();
        loadAssets();
      }
      var pickerBtn = event.target.closest('[data-asset-drawer-picker]');
      if (pickerBtn && window.assetLibraryClient) {
        var url = window.assetLibraryClient.buildPickerUrl({ kind: _state.kind, tag: _state.tag, collection: _state.collection });
        if (url) window.open(url, 'assetlibrary-picker', 'width=1100,height=760');
      }
      var clearBtn = event.target.closest('[data-asset-drawer-clear-filter]');
      if (clearBtn) {
        var filter = clearBtn.getAttribute('data-asset-drawer-clear-filter');
        if (filter === 'query') _state.query = '';
        if (filter === 'tag') _state.tag = '';
        if (filter === 'collection') _state.collection = '';
        render();
        loadAssets();
      }
      var actionBtn = event.target.closest('[data-asset-drawer-select]');
      if (actionBtn) selectAsset(actionBtn.getAttribute('data-asset-drawer-select'));
    });
    _root.addEventListener('input', function (event) {
      if (!event.target || event.target.id !== 'ts-asset-drawer-search') return;
      _state.query = event.target.value || '';
      clearTimeout(_searchTimer);
      _searchTimer = setTimeout(function () {
        loadAssets();
      }, 180);
    });
    _root.addEventListener('change', function (event) {
      if (!event.target) return;
      if (event.target.id === 'ts-asset-drawer-tag') {
        _state.tag = event.target.value || '';
        loadAssets();
      }
      if (event.target.id === 'ts-asset-drawer-collection') {
        _state.collection = event.target.value || '';
        loadAssets();
      }
    });
    document.addEventListener('keydown', function (event) {
      if (_state.open && event.key === 'Escape') close();
    });
    return _root;
  }

  function getCurrentKnotName(opts) {
    return (opts && opts.knotName) ||
      (window.designerPanel && window.designerPanel._currentKnot) ||
      (window.TSCore && window.TSCore.state && window.TSCore.state.selectedKnot) ||
      '';
  }

  function readMeta(knot, key, parsed) {
    if (!knot || !window.TSCore) return '';
    if (key === 'CHARACTER' || key === 'SPRITE' || key === 'SFX') return window.TSCore.getKnotMeta(knot, key) || '';
    return window.TSCore.getEffectiveKnotMeta(knot, key, parsed) || window.TSCore.getKnotMeta(knot, key) || '';
  }

  function extractSceneContext(opts) {
    opts = opts || {};
    var knotName = getCurrentKnotName(opts);
    var parsed = window.TSCore && window.TSCore.state ? window.TSCore.state.parsedData : null;
    var knot = parsed && parsed.knots ? parsed.knots[knotName] : null;
    return {
      knotName: knotName,
      location: readMeta(knot, 'LOCATION', parsed),
      character: readMeta(knot, 'CHARACTER', parsed),
      mood: readMeta(knot, 'MOOD', parsed),
      background: readMeta(knot, 'BACKGROUND', parsed),
      music: readMeta(knot, 'MUSIC', parsed),
      sfx: readMeta(knot, 'SFX', parsed),
      sprite: readMeta(knot, 'SPRITE', parsed)
    };
  }

  function open(opts) {
    opts = opts || {};
    ensureRoot();
    var intent = opts.intent || 'scene';
    var meta = INTENTS[intent] || INTENTS.scene;
    _state = {
      open: true,
      loading: true,
      error: '',
      query: opts.query || '',
      kind: opts.kind || meta.kind || 'all',
      tag: opts.tag || '',
      collection: opts.collection || '',
      intent: intent,
      context: extractSceneContext(opts),
      assets: [],
      tags: [],
      collections: [],
      search: null
    };
    render();
    loadFacets();
    loadAssets();
  }

  function close() {
    if (!_root) return;
    _state.open = false;
    _root.hidden = true;
    _root.innerHTML = '';
  }

  function setIntent(intent) {
    var meta = INTENTS[intent] || INTENTS.scene;
    _state.intent = intent;
    _state.kind = meta.kind || _state.kind || 'all';
    render();
    loadAssets();
  }

  function loadAssets() {
    if (!window.assetLibraryClient || !window.assetLibraryClient.isEnabled()) {
      _state.loading = false;
      _state.error = 'Asset Library is not enabled yet.';
      _state.assets = [];
      render();
      return;
    }
    _state.loading = true;
    _state.error = '';
    render();
    window.assetLibraryClient.searchForSceneContext(_state.context, {
      q: _state.query,
      kind: _state.kind,
      tag: _state.tag,
      collection: _state.collection,
      intent: _state.intent
    }).then(function (result) {
      _state.loading = false;
      _state.search = result.search;
      _state.assets = result.assets || [];
      render();
    }).catch(function (err) {
      _state.loading = false;
      _state.error = err && err.message ? err.message : 'Could not reach Asset Library.';
      _state.assets = [];
      render();
    });
  }

  function loadFacets() {
    if (!window.assetLibraryClient || !window.assetLibraryClient.isEnabled()) return;
    Promise.all([
      window.assetLibraryClient.listTags ? window.assetLibraryClient.listTags() : Promise.resolve([]),
      window.assetLibraryClient.listCollections ? window.assetLibraryClient.listCollections() : Promise.resolve([])
    ]).then(function (parts) {
      _state.tags = parts[0] || [];
      _state.collections = parts[1] || [];
      render();
    }).catch(function () {
      _state.tags = [];
      _state.collections = [];
      render();
    });
  }

  function assetText(asset) {
    return [
      asset.name,
      asset.display_name,
      asset.kind,
      asset.mime_type,
      (asset.tags || []).join(' '),
      (asset.collections || []).join(' ')
    ].join(' ').toLowerCase();
  }

  function scoreTerms(asset, terms) {
    var text = assetText(asset);
    var score = 0;
    for (var i = 0; i < terms.length; i++) {
      if (terms[i] && text.indexOf(String(terms[i]).toLowerCase()) !== -1) score++;
    }
    return score;
  }

  function addUnique(list, seen, asset) {
    if (!asset || seen[String(asset.id)]) return;
    seen[String(asset.id)] = true;
    list.push(asset);
  }

  function getRecentAssets() {
    try {
      var raw = localStorage.getItem(RECENT_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      return [];
    }
  }

  function rememberAsset(asset) {
    if (!asset || !asset.id) return;
    var recent = getRecentAssets().filter(function (item) {
      return String(item.id) !== String(asset.id);
    });
    recent.unshift(asset);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(recent.slice(0, 12)));
    } catch (err) {
      /* ignore storage limits */
    }
  }

  function groupAssets() {
    var assets = _state.assets || [];
    var search = _state.search || { terms: [], visualTerms: [], characterTerms: [], audioTerms: [] };
    var groups = [
      { id: 'matches', title: 'Scene Matches', items: [] },
      { id: 'backgrounds', title: 'Backgrounds', items: [] },
      { id: 'characters', title: 'Characters', items: [] },
      { id: 'props', title: 'Props', items: [] },
      { id: 'audio', title: 'Audio', items: [] },
      { id: 'recent', title: 'Recently Used', items: getRecentAssets() }
    ];
    var seen = { matches: {}, backgrounds: {}, characters: {}, props: {}, audio: {}, recent: {} };
    for (var i = 0; i < assets.length; i++) {
      var asset = assets[i];
      var kind = asset.kind || asset.category || 'image';
      if (scoreTerms(asset, search.terms || []) > 0 || _state.query) addUnique(groups[0].items, seen.matches, asset);
      if (kind === 'image' && scoreTerms(asset, search.visualTerms || []) > 0) addUnique(groups[1].items, seen.backgrounds, asset);
      if (kind === 'image' && scoreTerms(asset, search.characterTerms || []) > 0) addUnique(groups[2].items, seen.characters, asset);
      if (kind === 'audio' || kind === 'video') addUnique(groups[4].items, seen.audio, asset);
    }
    for (var p = 0; p < assets.length; p++) {
      var a = assets[p];
      var aKind = a.kind || a.category || 'image';
      if (aKind === 'image') addUnique(groups[3].items, seen.props, a);
      if (groups[1].items.length < 8 && aKind === 'image') addUnique(groups[1].items, seen.backgrounds, a);
    }
    return groups;
  }

  function renderContextChips() {
    var ctx = _state.context || {};
    var chips = [];
    [
      ['LOCATION', ctx.location],
      ['CHARACTER', ctx.character],
      ['MOOD', ctx.mood],
      ['BACKGROUND', ctx.background],
      ['MUSIC', ctx.music],
      ['SFX', ctx.sfx]
    ].forEach(function (pair) {
      if (pair[1]) chips.push('<span class="ts-asset-context-chip"><strong>' + pair[0] + '</strong> ' + esc(pair[1]) + '</span>');
    });
    return chips.length ? '<div class="ts-asset-context">' + chips.join('') + '</div>' : '<div class="ts-asset-context ts-asset-context-empty">No scene tags yet. Search by name, mood, place, character, or sound.</div>';
  }

  function renderFacetSelect(id, label, value, items) {
    items = items || [];
    var html = '<label class="ts-asset-filter-field"><span>' + esc(label) + '</span><select id="' + esc(id) + '">';
    html += '<option value="">Any ' + esc(label.toLowerCase()) + '</option>';
    for (var i = 0; i < items.length; i++) {
      var item = items[i] || {};
      var name = item.name || '';
      if (!name) continue;
      html += '<option value="' + esc(name) + '"' + (value === name ? ' selected' : '') + '>' + esc(name) + (item.count !== null && item.count !== undefined ? ' (' + esc(item.count) + ')' : '') + '</option>';
    }
    html += '</select></label>';
    return html;
  }

  function renderFilterControls() {
    return '<div class="ts-asset-drawer-filters">' +
      renderFacetSelect('ts-asset-drawer-tag', 'Tag', _state.tag, _state.tags) +
      renderFacetSelect('ts-asset-drawer-collection', 'Collection', _state.collection, _state.collections) +
    '</div>' + renderActiveFilters();
  }

  function renderActiveFilters() {
    var chips = [];
    if (_state.query) chips.push('<button type="button" data-asset-drawer-clear-filter="query">Search: ' + esc(_state.query) + ' &times;</button>');
    if (_state.tag) chips.push('<button type="button" data-asset-drawer-clear-filter="tag">Tag: ' + esc(_state.tag) + ' &times;</button>');
    if (_state.collection) chips.push('<button type="button" data-asset-drawer-clear-filter="collection">Collection: ' + esc(_state.collection) + ' &times;</button>');
    return chips.length ? '<div class="ts-asset-active-filters">' + chips.join('') + '</div>' : '';
  }

  function renderAssetCard(asset) {
    var kind = asset.kind || asset.category || 'image';
    var thumb = asset.thumbnail_url || asset.thumbnailUrl || '';
    var name = asset.name || asset.display_name || 'Untitled asset';
    var tags = (asset.tags || []).slice(0, 4).map(function (tag) {
      return '<span>' + esc(tag) + '</span>';
    }).join('');
    var visual = thumb ? '<img src="' + esc(thumb) + '" alt="">' : '<div class="ts-asset-kind">' + esc(kind === 'audio' ? 'Audio' : kind === 'video' ? 'Video' : 'Image') + '</div>';
    var meta = kind;
    if (asset.collections && asset.collections.length) meta += ' / ' + asset.collections.slice(0, 2).join(', ');
    return '<article class="ts-asset-result-card">' +
      '<div class="ts-asset-result-thumb">' + visual + '</div>' +
      '<div class="ts-asset-result-body">' +
        '<h4>' + esc(name) + '</h4>' +
        '<p>' + esc(meta) + '</p>' +
        (tags ? '<div class="ts-asset-result-tags">' + tags + '</div>' : '') +
      '</div>' +
      '<button type="button" class="ts-asset-result-action" data-asset-drawer-select="' + esc(asset.id) + '">' + esc((INTENTS[_state.intent] || INTENTS.scene).action) + '</button>' +
    '</article>';
  }

  function renderSections() {
    if (_state.loading) return '<div class="ts-asset-drawer-empty">Searching the shared library...</div>';
    if (_state.error) return '<div class="ts-asset-drawer-empty"><strong>' + esc(_state.error) + '</strong><span>Use local imports, or configure AssetLibrary in Settings.</span></div>';
    if (!_state.assets.length) return '<div class="ts-asset-drawer-empty"><strong>No matching assets found.</strong><span>Try a broader search or open the full picker.</span></div>';
    var groups = groupAssets();
    var html = '';
    for (var i = 0; i < groups.length; i++) {
      if (!groups[i].items.length) continue;
      html += '<section class="ts-asset-section"><h3>' + esc(groups[i].title) + '</h3><div class="ts-asset-results">';
      for (var j = 0; j < Math.min(groups[i].items.length, 12); j++) html += renderAssetCard(groups[i].items[j]);
      html += '</div></section>';
    }
    return html || '<div class="ts-asset-drawer-empty"><strong>No grouped results.</strong><span>Try another search.</span></div>';
  }

  function render() {
    ensureRoot();
    if (!_state.open) return;
    var activeId = document.activeElement && document.activeElement.id;
    var activeSelection = null;
    if (activeId === 'ts-asset-drawer-search') {
      activeSelection = {
        start: document.activeElement.selectionStart,
        end: document.activeElement.selectionEnd
      };
    }
    var intentMeta = INTENTS[_state.intent] || INTENTS.scene;
    var intentTabs = ['scene', 'background', 'character', 'prop', 'music', 'sfx'].map(function (intent) {
      return '<button type="button" class="ts-asset-intent' + (_state.intent === intent ? ' active' : '') + '" data-asset-drawer-intent="' + intent + '">' + esc(INTENTS[intent].title) + '</button>';
    }).join('');
    var kindTabs = ['all', 'image', 'audio', 'video'].map(function (kind) {
      return '<button type="button" class="ts-asset-kind-tab' + (_state.kind === kind ? ' active' : '') + '" data-asset-drawer-kind="' + kind + '">' + esc(kind.charAt(0).toUpperCase() + kind.slice(1)) + '</button>';
    }).join('');
    _root.hidden = false;
    _root.innerHTML =
      '<div class="ts-asset-drawer-backdrop"></div>' +
      '<aside class="ts-asset-drawer" role="dialog" aria-modal="true" aria-label="' + esc(intentMeta.title) + '">' +
        '<header class="ts-asset-drawer-head">' +
          '<div><div class="ts-asset-drawer-kicker">TellStory Asset Shelf</div><h2>' + esc(intentMeta.title) + '</h2></div>' +
          '<button type="button" class="ts-asset-drawer-close" data-asset-drawer-close aria-label="Close">&times;</button>' +
        '</header>' +
        renderContextChips() +
        '<div class="ts-asset-drawer-search"><input id="ts-asset-drawer-search" type="search" placeholder="Search scenery, cast, props, music..." value="' + esc(_state.query) + '"></div>' +
        renderFilterControls() +
        '<div class="ts-asset-drawer-tabs">' + intentTabs + '</div>' +
        '<div class="ts-asset-drawer-kind-tabs">' + kindTabs + '<button type="button" class="ts-asset-picker-link" data-asset-drawer-picker>Open full picker</button></div>' +
        '<div class="ts-asset-drawer-results">' + renderSections() + '</div>' +
      '</aside>';
    var input = _root.querySelector('#ts-asset-drawer-search');
    if (input && activeId === 'ts-asset-drawer-search') {
      input.focus();
      if (activeSelection) input.setSelectionRange(activeSelection.start, activeSelection.end);
    }
  }

  function findAsset(assetId) {
    for (var i = 0; i < _state.assets.length; i++) {
      if (String(_state.assets[i].id) === String(assetId)) return _state.assets[i];
    }
    return null;
  }

  function selectAsset(assetId) {
    var asset = findAsset(assetId);
    if (!asset || !window.designerAssets || !window.designerAssets.importFromAssetLibrary) return;
    window.designerAssets.importFromAssetLibrary(asset, function (err, entry) {
      if (err) {
        _state.error = err.message;
        render();
        return;
      }
      rememberAsset(asset);
      if (_state.intent === 'background') applyBackground(entry.id);
      if (window.designerAssetBrowser && window.designerAssetBrowser.render) window.designerAssetBrowser.render();
      if (window.designerAssetManager && window.designerAssetManager.refresh) window.designerAssetManager.refresh();
      if (window.editor && window.editor.showToast) window.editor.showToast((_state.intent === 'background' ? 'Set background: ' : 'Added: ') + (entry.name || 'asset'));
      close();
    });
  }

  function applyBackground(assetId) {
    var knotName = _state.context && _state.context.knotName;
    if (!knotName || !window.designerData) return;
    var scene = window.designerData.getScene(knotName) || window.designerData.createDefaultScene(knotName, 'blank');
    scene.canvas.background = '#asset:' + assetId;
    scene.canvas.backgroundFit = scene.canvas.backgroundFit || 'cover';
    window.designerData.setScene(knotName, scene);
    if (window.assetLibraryClient) window.assetLibraryClient.scheduleReconcile();
    if (window.designerPanel) {
      window.designerPanel.refreshPreview();
      if (window.designerPanel.loadKnotScene) window.designerPanel.loadKnotScene(knotName);
    }
  }

  window.designerAssetDrawer = {
    open: open,
    close: close,
    extractSceneContext: extractSceneContext,
    _test: {
      groupAssets: groupAssets,
      scoreTerms: scoreTerms,
      assetText: assetText
    }
  };

  console.log('[TellStory] designer-asset-drawer.js loaded');
})();
