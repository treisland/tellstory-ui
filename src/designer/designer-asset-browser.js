/* ============================================================
   TellStory Designer — Asset Browser Panel
   Visual grid for browsing, importing, and dragging assets
   onto the canvas. Third tab in the designer right panel.
   Exposes: window.designerAssetBrowser
   ============================================================ */
(function () {
  'use strict';

  var _container = null;
  var _filter = 'all'; // 'all', 'image', 'audio', 'video'
  var _scope = 'story'; // sidebar always shows story assets
  var _searchText = '';
  var _searchTimer = null;
  var _dragAssetId = null;
  var _cachedAssets = [];  // last fetched asset list
  var _popoverBound = false;

  // ── Render ─────────────────────────────────────────────────

  function render(container) {
    if (container) _container = container;
    if (!_container) return;

    // Sidebar always shows story assets — full management in Assets workspace
    if (window.assetStore) {
      var storyId = window.designerData ? window.designerData.getStoryId() : null;
      window.assetStore.getForStory(storyId, function (err, allMeta) {
        _cachedAssets = allMeta || [];
        _renderWithAssets(_cachedAssets);
      });
    } else {
      var assets = window.designerData ? window.designerData.getAssets() : {};
      _cachedAssets = Object.keys(assets).map(function (id) { return assets[id]; });
      _renderWithAssets(_cachedAssets);
    }
  }

  var _usageMap = {};

  function _renderWithAssets(assetList) {
    if (!_container) return;

    // Fetch usage map
    if (window.assetStore && window.assetStore.getUsageMap) {
      window.assetStore.getUsageMap(function (err, map) {
        _usageMap = map || {};
        _doRender(assetList);
      });
    } else {
      _usageMap = {};
      _doRender(assetList);
    }
  }

  function _doRender(assetList) {
    if (!_container) return;

    // Filter by category
    var filtered = assetList;
    if (_filter !== 'all') {
      filtered = assetList.filter(function (a) {
        return (a.category || a.type) === _filter;
      });
    }
    // Filter by search text
    if (_searchText) {
      var lower = _searchText.toLowerCase();
      filtered = filtered.filter(function (a) {
        return (a.name || '').toLowerCase().indexOf(lower) !== -1;
      });
    }

    var html = '';

    // Toolbar
    html += '<div class="ds-asset-toolbar">';
    html += '<button class="ds-asset-import-btn" id="ds-asset-import-btn" title="Import files">+ Import</button>';
    html += '<button class="ds-asset-url-btn" id="ds-asset-url-btn" title="Import from URL">URL</button>';
    if (window.assetLibraryClient && window.assetLibraryClient.isEnabled()) {
      html += '<button class="ds-asset-url-btn" id="ds-assetlibrary-btn" title="Find assets for this scene">Find Scene Assets</button>';
      html += '<button class="ds-asset-url-btn" id="ds-assetlibrary-bg-btn" title="Choose a background from your shared library">Choose Background</button>';
    }
    html += '<button class="ds-asset-cleanup-btn" id="ds-asset-cleanup-btn" title="Find and remove unused assets">Clean Up</button>';
    html += '</div>';

    // Search
    html += '<div class="ds-asset-search">';
    html += '<input type="text" class="ds-asset-search-input" id="ds-asset-search" placeholder="Search assets..." value="' + TSCore.escapeHtml(_searchText) + '">';
    if (_searchText) html += '<button class="ds-asset-search-clear" id="ds-asset-search-clear">&times;</button>';
    html += '</div>';

    // Asset grid
    if (filtered.length === 0) {
      html += '<div class="ds-asset-empty">' +
        '<p>No assets imported yet.</p>' +
        '<p>Click <strong>+ Import</strong> to add images, audio, or video.</p>' +
        '</div>';
    } else {
      html += '<div class="ds-asset-grid">';
      filtered.forEach(function (asset) {
        html += renderAssetCard(asset);
      });
      html += '</div>';
    }

    // Manage Assets link
    html += '<div class="ds-asset-manage-link-wrap">';
    html += '<a class="ds-asset-manage-link" id="ds-manage-assets-link">Manage All Assets &rarr;</a>';
    html += '</div>';

    _container.innerHTML = html;
    bindEvents();

    // Bind popover hover events once (uses event delegation)
    if (!_popoverBound) {
      bindPopoverEvents();
      _popoverBound = true;
    }

    // Load thumbnails async for image assets
    if (window.assetStore) {
      filtered.forEach(function (asset) {
        if ((asset.category || asset.type) === 'image') {
          if (asset.thumbnailUrl || asset.assetlibraryThumbnailUrl) {
            var directThumbEl = _container && _container.querySelector('.ds-asset-thumb-img[data-asset-id="' + asset.id + '"]');
            if (directThumbEl) directThumbEl.src = asset.thumbnailUrl || asset.assetlibraryThumbnailUrl;
          }
          window.assetStore.getThumb(asset.id, function (err, thumbData) {
            if (!thumbData) return;
            var thumbEl = _container && _container.querySelector('.ds-asset-thumb-img[data-asset-id="' + asset.id + '"]');
            if (thumbEl) thumbEl.src = thumbData;
          });
        }
      });
    }
  }

  function renderAssetCard(asset) {
    var category = asset.category || asset.type || 'image';
    var thumb = '';
    if (category === 'image') {
      // Placeholder — thumbnail loaded async
      thumb = '<img class="ds-asset-thumb-img" data-asset-id="' + asset.id + '" src="" alt="' + TSCore.escapeHtml(asset.name) + '" draggable="true">';
    } else if (category === 'audio') {
      thumb = '<div class="ds-asset-thumb-icon">&#9835;</div>';
    } else if (category === 'video') {
      thumb = '<div class="ds-asset-thumb-icon">&#9654;</div>';
    } else if (category === 'font') {
      thumb = '<div class="ds-asset-thumb-icon">Aa</div>';
    } else {
      thumb = '<div class="ds-asset-thumb-icon">&#128196;</div>';
    }

    var meta = '';
    var w = asset.width || (asset.metadata && asset.metadata.width);
    var h = asset.height || (asset.metadata && asset.metadata.height);
    var size = asset.fileSize || (asset.metadata && asset.metadata.fileSize);
    if (w && h) meta = w + '\u00D7' + h;
    if (size) {
      var kb = Math.round(size / 1024);
      meta += (meta ? ' \u00B7 ' : '') + (kb > 1024 ? (kb / 1024).toFixed(1) + 'MB' : kb + 'KB');
    }
    var usage = _usageMap[asset.id];
    if (usage) {
      meta += (meta ? ' \u00B7 ' : '') + usage.count + ' use' + (usage.count !== 1 ? 's' : '');
    } else {
      meta += (meta ? ' \u00B7 ' : '') + '<span style="color:var(--warning,#F5A623)">unused</span>';
    }

    var tags = asset.tags && asset.tags.length > 0 ? '<div class="ds-asset-tags">' + asset.tags.map(function (t) {
      return '<span class="ds-asset-tag">' + TSCore.escapeHtml(t) + '</span>';
    }).join('') + '</div>' : '';
    var removal = window.designerAssetRemoval;
    var removeTitle = removal ? removal.removalTooltip(asset) : 'Delete';
    var linkedBadges = '';
    if (asset.source === 'assetlibrary') {
      linkedBadges += '<span class="ds-asset-state-badge ds-asset-linked">Linked</span>';
      if (asset.assetlibraryPendingSync) linkedBadges += '<span class="ds-asset-state-badge ds-asset-pending">Pending Sync</span>';
      if (!asset.assetlibraryFileUrl && !asset.sourceUrl) linkedBadges += '<span class="ds-asset-state-badge ds-asset-missing">Missing</span>';
      linkedBadges = '<div class="ds-asset-state-badges">' + linkedBadges + '</div>';
    }

    // Sync badge
    var syncBadge = '';
    if (asset.syncState === 'synced') syncBadge = '<span class="ds-asset-sync-badge ds-sync-cloud" title="Synced to cloud">&#9729;</span>';
    else if (asset.syncState === 'cloud-only') syncBadge = '<span class="ds-asset-sync-badge ds-sync-cloud-only" title="Cloud only (not cached locally)">&#8595;</span>';
    else if (asset.syncState === 'cached') syncBadge = '<span class="ds-asset-sync-badge ds-sync-cached" title="Cached from cloud">&#9729;</span>';
    else if (asset.syncState === 'remote' || asset.source === 'assetlibrary') syncBadge = '<span class="ds-asset-sync-badge ds-sync-cloud" title="Remote AssetLibrary asset">&#8644;</span>';
    else syncBadge = '<span class="ds-asset-sync-badge ds-sync-local" title="Local only">&#9679;</span>';

    return '<div class="ds-asset-card" data-asset-id="' + asset.id + '" draggable="true" title="' + TSCore.escapeHtml(asset.name) + '">' +
      syncBadge +
      '<div class="ds-asset-thumb">' + thumb + '</div>' +
      '<div class="ds-asset-info">' +
        '<div class="ds-asset-name" data-asset-id="' + asset.id + '">' + TSCore.escapeHtml(asset.name) + '</div>' +
        (meta ? '<div class="ds-asset-meta">' + meta + '</div>' : '') +
        linkedBadges +
        tags +
      '</div>' +
      '<div class="ds-asset-actions">' +
        '<button class="ds-asset-rename" data-asset-id="' + asset.id + '" title="Rename">&#9998;</button>' +
        '<button class="ds-asset-use-bg" data-asset-id="' + asset.id + '" title="Set as background">BG</button>' +
        (asset.scope === 'story' ? '<button class="ds-asset-promote" data-asset-id="' + asset.id + '" title="Make global">&#9733;</button>' :
         asset.scope === 'global' ? '<button class="ds-asset-demote" data-asset-id="' + asset.id + '" title="Copy to story">&#8595;</button>' : '') +
        '<button class="ds-asset-delete" data-asset-id="' + asset.id + '" title="' + TSCore.escapeHtml(removeTitle) + '">&times;</button>' +
      '</div>' +
      '</div>';
  }

  // ── Events ─────────────────────────────────────────────────

  function bindEvents() {
    if (!_container) return;

    // Search input
    var searchInput = _container.querySelector('#ds-asset-search');
    if (searchInput) {
      searchInput.addEventListener('input', function () {
        var val = this.value;
        clearTimeout(_searchTimer);
        _searchTimer = setTimeout(function () {
          _searchText = val;
          _doRender(_cachedAssets);
          // Restore focus
          var inp = _container && _container.querySelector('#ds-asset-search');
          if (inp) { inp.focus(); inp.selectionStart = inp.selectionEnd = inp.value.length; }
        }, 50);
      });
    }
    var searchClear = _container.querySelector('#ds-asset-search-clear');
    if (searchClear) {
      searchClear.addEventListener('click', function () {
        _searchText = '';
        _doRender(_cachedAssets);
      });
    }

    // Import button
    var importBtn = _container.querySelector('#ds-asset-import-btn');
    if (importBtn) {
      importBtn.addEventListener('click', function () {
        importFiles();
      });
    }

    var assetLibraryBtn = _container.querySelector('#ds-assetlibrary-btn');
    if (assetLibraryBtn) {
      assetLibraryBtn.addEventListener('click', function () {
        if (window.designerAssetDrawer) window.designerAssetDrawer.open({ intent: 'scene', kind: _filter });
      });
    }

    var assetLibraryBgBtn = _container.querySelector('#ds-assetlibrary-bg-btn');
    if (assetLibraryBgBtn) {
      assetLibraryBgBtn.addEventListener('click', function () {
        if (window.designerAssetDrawer) window.designerAssetDrawer.open({ intent: 'background' });
      });
    }

    // Clean up button
    var cleanupBtn = _container.querySelector('#ds-asset-cleanup-btn');
    if (cleanupBtn) {
      cleanupBtn.addEventListener('click', function () {
        if (!window.assetStore || !window.assetStore.getOrphanedAssets) return;
        window.assetStore.getOrphanedAssets(function (err, orphaned) {
          if (!orphaned || orphaned.length === 0) {
            if (window.editor && window.editor.showToast) window.editor.showToast('No unused assets found');
            return;
          }
          var totalKB = 0;
          for (var o = 0; o < orphaned.length; o++) {
            totalKB += (orphaned[o].fileSize || 0) / 1024;
          }
          var sizeStr = totalKB > 1024 ? (totalKB / 1024).toFixed(1) + 'MB' : Math.round(totalKB) + 'KB';
          if (!confirm('Found ' + orphaned.length + ' unused asset(s) (' + sizeStr + '). Delete them?')) return;
          var pending = orphaned.length;
          for (var d = 0; d < orphaned.length; d++) {
            window.assetStore.remove(orphaned[d].id, function () {
              pending--;
              if (pending === 0) {
                render();
                if (window.editor && window.editor.showToast) window.editor.showToast('Removed ' + orphaned.length + ' unused asset(s)');
              }
            });
          }
        });
      });
    }

    // URL import button
    var urlBtn = _container.querySelector('#ds-asset-url-btn');
    if (urlBtn) {
      urlBtn.addEventListener('click', function () {
        importFromUrl();
      });
    }

    // Manage All Assets link
    var manageLink = _container.querySelector('#ds-manage-assets-link');
    if (manageLink) {
      manageLink.addEventListener('click', function (e) {
        e.preventDefault();
        if (window.workspace && window.workspace.switchTo) window.workspace.switchTo('assets');
      });
    }

    // Drag start on asset cards
    var cards = _container.querySelectorAll('.ds-asset-card');
    for (var j = 0; j < cards.length; j++) {
      cards[j].addEventListener('dragstart', function (e) {
        _dragAssetId = this.dataset.assetId;
        e.dataTransfer.setData('text/plain', 'asset:' + _dragAssetId);
        e.dataTransfer.effectAllowed = 'copy';
      });
    }

    // Set as background buttons
    var bgBtns = _container.querySelectorAll('.ds-asset-use-bg');
    for (var k = 0; k < bgBtns.length; k++) {
      bgBtns[k].addEventListener('click', function (e) {
        e.stopPropagation();
        setAsBackground(this.dataset.assetId);
      });
    }

    // Rename buttons
    var renameBtns = _container.querySelectorAll('.ds-asset-rename');
    for (var r = 0; r < renameBtns.length; r++) {
      renameBtns[r].addEventListener('click', function (e) {
        e.stopPropagation();
        renameAsset(this.dataset.assetId);
      });
    }

    // Delete buttons
    var delBtns = _container.querySelectorAll('.ds-asset-delete');
    for (var l = 0; l < delBtns.length; l++) {
      delBtns[l].addEventListener('click', function (e) {
        e.stopPropagation();
        deleteAsset(this.dataset.assetId);
      });
    }

    // Promote (story → global)
    var promoteBtns = _container.querySelectorAll('.ds-asset-promote');
    for (var pi = 0; pi < promoteBtns.length; pi++) {
      promoteBtns[pi].addEventListener('click', function (e) {
        e.stopPropagation();
        var id = this.dataset.assetId;
        if (window.assetStore) {
          window.assetStore.updateMeta(id, { scope: 'global', storyId: null }, function () {
            render();
            if (window.editor && window.editor.showToast) window.editor.showToast('Asset promoted to Global');
          });
        }
      });
    }

    // Demote (global → copy to story)
    var demoteBtns = _container.querySelectorAll('.ds-asset-demote');
    for (var di = 0; di < demoteBtns.length; di++) {
      demoteBtns[di].addEventListener('click', function (e) {
        e.stopPropagation();
        var id = this.dataset.assetId;
        var storyId = window.designerData ? window.designerData.getStoryId() : null;
        if (window.assetStore) {
          window.assetStore.updateMeta(id, { scope: 'story', storyId: storyId }, function () {
            render();
            if (window.editor && window.editor.showToast) window.editor.showToast('Asset moved to This Story');
          });
        }
      });
    }
  }

  // ── Import ─────────────────────────────────────────────────

  function importFiles() {
    if (!window.designerAssets) return;
    window.designerAssets.openFilePicker('image/*,audio/*,video/*', function (err, results) {
      if (results && results.length > 0) {
        render();
      }
    });
  }

  function importFromUrl() {
    var url = prompt('Enter image/media URL:');
    if (!url || !url.trim()) return;
    url = url.trim();

    var name = url.split('/').pop().split('?')[0] || 'asset';
    var type = 'image';
    if (/\.(mp3|wav|ogg|aac)$/i.test(url)) type = 'audio';
    else if (/\.(mp4|webm|mov)$/i.test(url)) type = 'video';

    window.designerAssets.importFromUrl(url, name, type, function (err, entry) {
      if (entry) render();
    });
  }

  // ── Actions ────────────────────────────────────────────────

  function setAsBackground(assetId) {
    var knotName = window.designerPanel && window.designerPanel._currentKnot;
    if (!knotName) return;

    var scene = window.designerData.getScene(knotName);
    if (!scene) {
      scene = window.designerData.createDefaultScene(knotName, 'blank');
    }

    scene.canvas.background = '#asset:' + assetId;
    window.designerData.setScene(knotName, scene);
    if (window.assetLibraryClient) window.assetLibraryClient.scheduleReconcile();

    if (window.designerPanel) window.designerPanel.refreshPreview();
  }

  function deleteAsset(assetId) {
    if (window.assetStore) {
      // Get metadata before deleting (needed for cloud cleanup)
      window.assetStore.getMeta(assetId, function (err, meta) {
        var removal = window.designerAssetRemoval;
        var message = removal ? removal.removalConfirm(meta) : 'Delete this asset?';
        if (!confirm(message)) return;
        window.assetStore.remove(assetId, function () {
          // Remove from designerData for backward compat
          if (window.designerData) window.designerData.removeAsset(assetId);
          // Remove from cloud (Firestore metadata + R2 binary)
          if (window.cloudSync && meta) {
            window.cloudSync.deleteAssetFromCloud(assetId, meta);
          }
          if (window.editor && window.editor.showToast) {
            window.editor.showToast(removal ? removal.removalToast(meta) : 'Deleted asset from TellStory.');
          }
          render();
        });
      });
    } else if (window.designerData) {
      window.designerData.removeAsset(assetId);
      render();
    }
  }

  function renameAsset(assetId) {
    // Find current name
    var current = '';
    for (var i = 0; i < _cachedAssets.length; i++) {
      if (_cachedAssets[i].id === assetId) { current = _cachedAssets[i].name; break; }
    }

    var newName = prompt('Rename asset:', current);
    if (!newName || !newName.trim() || newName.trim() === current) return;
    newName = newName.trim();

    if (window.assetStore) {
      window.assetStore.updateMeta(assetId, { name: newName }, function () {
        render();
      });
    }

    // Also update in designerData
    if (window.designerData) {
      var entry = window.designerData.getAsset(assetId);
      if (entry) {
        entry.name = newName;
        window.designerData.setAsset(assetId, entry);
      }
    }
  }

  // ── Asset Preview Popover ──────────────────────────────────

  var _popover = null;
  var _popoverTimer = null;
  var _popoverAssetId = null;

  function showPopover(card, assetId) {
    if (_popoverAssetId === assetId && _popover) return;
    hidePopover();
    _popoverAssetId = assetId;

    // Find asset metadata
    var asset = null;
    for (var i = 0; i < _cachedAssets.length; i++) {
      if (_cachedAssets[i].id === assetId) { asset = _cachedAssets[i]; break; }
    }
    if (!asset) return;

    var category = asset.category || asset.type || 'image';

    // Create popover element
    var el = document.createElement('div');
    el.className = 'ds-asset-popover';

    if (category === 'image') {
      var img = document.createElement('img');
      img.className = 'ds-asset-popover-img';
      img.alt = asset.name || '';
      el.appendChild(img);

      // Load full thumbnail (or binary) for larger preview
      if (asset.thumbnailUrl || asset.assetlibraryThumbnailUrl) {
        img.src = asset.thumbnailUrl || asset.assetlibraryThumbnailUrl;
      }
      if (window.assetStore) {
        window.assetStore.getThumb(assetId, function (err, thumbData) {
          if (thumbData && _popoverAssetId === assetId) {
            img.src = thumbData;
          }
        });
      }
    } else {
      var icon = document.createElement('div');
      icon.className = 'ds-asset-popover-icon';
      if (category === 'audio') icon.innerHTML = '&#9835;';
      else if (category === 'video') icon.innerHTML = '&#9654;';
      else if (category === 'font') icon.textContent = 'Aa';
      else icon.innerHTML = '&#128196;';
      el.appendChild(icon);
    }

    var nameEl = document.createElement('div');
    nameEl.className = 'ds-asset-popover-name';
    nameEl.textContent = asset.name || 'Untitled';
    el.appendChild(nameEl);

    // Meta info
    var metaParts = [];
    var w = asset.width || (asset.metadata && asset.metadata.width);
    var h = asset.height || (asset.metadata && asset.metadata.height);
    var size = asset.fileSize || (asset.metadata && asset.metadata.fileSize);
    if (w && h) metaParts.push(w + '\u00D7' + h);
    if (size) {
      var kb = Math.round(size / 1024);
      metaParts.push(kb > 1024 ? (kb / 1024).toFixed(1) + ' MB' : kb + ' KB');
    }
    if (metaParts.length > 0) {
      var metaEl = document.createElement('div');
      metaEl.className = 'ds-asset-popover-meta';
      metaEl.textContent = metaParts.join(' \u00B7 ');
      el.appendChild(metaEl);
    }

    document.body.appendChild(el);
    _popover = el;

    // Position to the right of the card
    var rect = card.getBoundingClientRect();
    var popLeft = rect.right + 8;
    var popTop = rect.top;

    // If it would go off the right edge, show to the left instead
    if (popLeft + 320 > window.innerWidth) {
      popLeft = rect.left - 320 - 8;
    }
    // Keep within vertical viewport
    if (popTop + 300 > window.innerHeight) {
      popTop = window.innerHeight - 300;
    }
    if (popTop < 4) popTop = 4;

    el.style.left = popLeft + 'px';
    el.style.top = popTop + 'px';

    // Fade in
    requestAnimationFrame(function () {
      if (_popover === el) el.classList.add('visible');
    });
  }

  function hidePopover() {
    if (_popoverTimer) { clearTimeout(_popoverTimer); _popoverTimer = null; }
    if (_popover) {
      _popover.parentNode.removeChild(_popover);
      _popover = null;
    }
    _popoverAssetId = null;
  }

  function bindPopoverEvents() {
    if (!_container) return;

    _container.addEventListener('mouseover', function (e) {
      var card = e.target.closest('.ds-asset-card');
      if (!card) return;
      var assetId = card.dataset.assetId;
      if (!assetId) return;

      if (_popoverTimer) clearTimeout(_popoverTimer);
      _popoverTimer = setTimeout(function () {
        showPopover(card, assetId);
      }, 400);
    });

    _container.addEventListener('mouseout', function (e) {
      var card = e.target.closest('.ds-asset-card');
      if (!card) {
        // Left container entirely
        if (_popoverTimer) { clearTimeout(_popoverTimer); _popoverTimer = null; }
        hidePopover();
        return;
      }
      var related = e.relatedTarget;
      if (!related || !card.contains(related)) {
        if (_popoverTimer) { clearTimeout(_popoverTimer); _popoverTimer = null; }
        hidePopover();
      }
    });

    // Hide on drag start (don't show popover while dragging)
    _container.addEventListener('dragstart', function () {
      hidePopover();
    });
  }

  // ── Canvas Drop Handler ────────────────────────────────────
  // Called from designer-canvas.js or standalone setup

  function setupCanvasDrop(canvasEl) {
    if (!canvasEl) return;

    canvasEl.addEventListener('dragover', function (e) {
      // Accept asset drags, file drops, and widget palette drags
      var hasData = _dragAssetId ||
        (e.dataTransfer.types && (e.dataTransfer.types.indexOf('Files') !== -1 || e.dataTransfer.types.indexOf('text/plain') !== -1));
      if (hasData) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        canvasEl.classList.add('ds-drop-active');

        // Highlight frame and zone widgets under cursor
        var frames = canvasEl.querySelectorAll('.ds-widget-frame');
        for (var fi = 0; fi < frames.length; fi++) {
          var fr = frames[fi].getBoundingClientRect();
          var fover = e.clientX >= fr.left && e.clientX <= fr.right && e.clientY >= fr.top && e.clientY <= fr.bottom;
          frames[fi].classList.toggle('ds-frame-drag-over', fover);
        }
        var zones = canvasEl.querySelectorAll('.ds-widget-zone');
        for (var zi = 0; zi < zones.length; zi++) {
          var zr = zones[zi].getBoundingClientRect();
          var zover = e.clientX >= zr.left && e.clientX <= zr.right && e.clientY >= zr.top && e.clientY <= zr.bottom;
          zones[zi].classList.toggle('ds-zone-drag-over', zover);
        }
      }
    });

    canvasEl.addEventListener('dragleave', function () {
      canvasEl.classList.remove('ds-drop-active');
      // Clear frame highlights
      var highlighted = canvasEl.querySelectorAll('.ds-frame-drag-over');
      for (var hi = 0; hi < highlighted.length; hi++) {
        highlighted[hi].classList.remove('ds-frame-drag-over');
      }
      // Clear zone highlights
      var zoneHighlighted = canvasEl.querySelectorAll('.ds-zone-drag-over');
      for (var zhi = 0; zhi < zoneHighlighted.length; zhi++) {
        zoneHighlighted[zhi].classList.remove('ds-zone-drag-over');
      }
    });

    canvasEl.addEventListener('drop', function (e) {
      e.preventDefault();
      canvasEl.classList.remove('ds-drop-active');
      // Clear frame highlights
      var dragOverFrames = canvasEl.querySelectorAll('.ds-frame-drag-over');
      for (var dfi = 0; dfi < dragOverFrames.length; dfi++) {
        dragOverFrames[dfi].classList.remove('ds-frame-drag-over');
      }

      var data = e.dataTransfer.getData('text/plain');

      // Dropped from widget palette
      if (data && data.indexOf('widget-type:') === 0) {
        var widgetType = data.substring(12);
        createWidgetFromPalette(widgetType, e, canvasEl);
        return;
      }

      // Ignore layer reorder drags on canvas
      if (data && data.indexOf('layer:') === 0) return;

      // Dropped from narrative shelf
      if (data && data.indexOf('"source":"narrative-shelf"') !== -1) {
        try {
          var narrativeData = JSON.parse(data);
          if (narrativeData.source === 'narrative-shelf' && window.designerNarrative) {
            var canvasRect = canvasEl.querySelector('.ds-scene-container');
            var cr = canvasRect ? canvasRect.getBoundingClientRect() : canvasEl.getBoundingClientRect();
            var dropRect = {
              x: Math.max(0, Math.min(80, ((e.clientX - cr.left) / cr.width) * 100)),
              y: Math.max(0, Math.min(80, ((e.clientY - cr.top) / cr.height) * 100))
            };
            window.designerNarrative.handleCanvasDrop(narrativeData, dropRect);
          }
        } catch (err) { /* ignore parse errors */ }
        return;
      }

      // Dropped from asset browser
      if (data && data.indexOf('asset:') === 0) {
        var assetId = data.substring(6);
        // Check if dropped onto a frame widget — fill it instead of creating new widget
        var frameTarget = findFrameAtPoint(e.clientX, e.clientY, canvasEl);
        if (frameTarget) {
          fillFrameWithAsset(frameTarget, assetId);
          _dragAssetId = null;
          return;
        }
        createWidgetFromAsset(assetId, e, canvasEl);
        _dragAssetId = null;
        return;
      }

      // Dropped from file system
      var files = e.dataTransfer.files;
      if (files && files.length > 0) {
        var fileFrameTarget = findFrameAtPoint(e.clientX, e.clientY, canvasEl);
        for (var i = 0; i < files.length; i++) {
          (function (file, frameWidgetId, fileIdx) {
            window.designerAssets.importFromFile(file, function (err, entry) {
              if (err && window.editor && window.editor.showToast) {
                window.editor.showToast(err.message);
              }
              if (entry) {
                if (frameWidgetId && fileIdx === 0) {
                  fillFrameWithAsset(frameWidgetId, entry.id);
                } else {
                  createWidgetFromAsset(entry.id, e, canvasEl);
                }
                render(); // Refresh browser
              }
            });
          })(files[i], fileFrameTarget, i);
        }
      }
    });
  }

  // Find a frame widget at a given screen coordinate by checking all frame rects
  function findFrameAtPoint(clientX, clientY, canvasEl) {
    var frames = canvasEl.querySelectorAll('.ds-widget-frame');
    for (var i = frames.length - 1; i >= 0; i--) {
      var rect = frames[i].getBoundingClientRect();
      if (clientX >= rect.left && clientX <= rect.right &&
          clientY >= rect.top && clientY <= rect.bottom) {
        return frames[i].dataset.widgetId || null;
      }
    }
    return null;
  }

  function fillFrameWithAsset(widgetId, assetId) {
    var knotName = window.designerPanel && window.designerPanel._currentKnot;
    if (!knotName) return;

    var assetRef = '#asset:' + assetId;

    // Prewarm cache then update widget
    if (window.assetStore) {
      window.assetStore.resolve(assetRef, function () {
        _doFillFrame(knotName, widgetId, assetRef);
      });
    } else {
      _doFillFrame(knotName, widgetId, assetRef);
    }
  }

  function _doFillFrame(knotName, widgetId, assetRef) {
    if (window.designerHistory) {
      window.designerHistory.pushSceneSnapshot(knotName, 'Fill frame');
    }
    window.designerData.updateWidget(knotName, widgetId, {
      props: { assetRef: assetRef }
    });
    if (window.assetLibraryClient) window.assetLibraryClient.scheduleReconcile();
    if (window.designerPanel) {
      window.designerPanel.refreshPreview();
      if (window.designerPanel.loadKnotScene) {
        window.designerPanel.loadKnotScene(knotName);
      }
    }
  }

  function createWidgetFromAsset(assetId, dropEvent, canvasEl) {
    var knotName = window.designerPanel && window.designerPanel._currentKnot;
    if (!knotName) return;

    // Detect zone target at drop time (before async — DOM is still valid)
    var zoneTarget = window.designerZones
      ? window.designerZones.findZoneAtPoint(dropEvent.clientX, dropEvent.clientY, canvasEl)
      : null;

    // Resolve asset category from assetStore or designerData
    var doCreate = function (category) {
      // Ensure scene exists
      var scene = window.designerData.getScene(knotName);
      if (!scene) {
        scene = window.designerData.createDefaultScene(knotName, 'blank');
      }

      // Calculate drop position as percentage
      var sceneEl = canvasEl.classList.contains('ds-scene-container')
        ? canvasEl
        : canvasEl.querySelector('.ds-scene-container');
      var rect = sceneEl ? sceneEl.getBoundingClientRect() : canvasEl.getBoundingClientRect();
      var dropX = ((dropEvent.clientX - rect.left) / rect.width) * 100;
      var dropY = ((dropEvent.clientY - rect.top) / rect.height) * 100;

      var widgetType = category === 'image' ? 'image' : 'media';
      var assetRef = '#asset:' + assetId;

      // Prewarm the asset in cache so it renders immediately
      if (window.assetStore) {
        window.assetStore.resolve(assetRef, function () {
          _finishCreate(knotName, widgetType, assetRef, category, dropX, dropY, zoneTarget);
        });
      } else {
        _finishCreate(knotName, widgetType, assetRef, category, dropX, dropY, zoneTarget);
      }
    };

    // Try assetStore first (IndexedDB), fall back to designerData
    if (window.assetStore) {
      window.assetStore.getMeta(assetId, function (err, meta) {
        doCreate(meta ? meta.category : 'image');
      });
    } else {
      var asset = window.designerData.getAsset(assetId);
      doCreate(asset ? (asset.type || asset.category || 'image') : 'image');
    }
  }

  function _finishCreate(knotName, widgetType, assetRef, category, dropX, dropY, zoneTarget) {
    var widget = window.designerData.createWidget(widgetType, {
      rect: { x: Math.max(0, dropX - 15), y: Math.max(0, dropY - 10), w: 30, h: 20 },
      props: { assetRef: assetRef, fit: 'contain', controls: category !== 'image' }
    });

    // Set parent zone if dropping into one
    if (zoneTarget) {
      widget.parentId = zoneTarget;
      var siblings = window.designerData.getChildrenOf(knotName, zoneTarget);
      widget.order = siblings.length;
    }

    window.designerData.addWidget(knotName, widget);
    if (window.assetLibraryClient) window.assetLibraryClient.scheduleReconcile();

    if (window.designerHistory) {
      window.designerHistory.pushWidgetAdd(knotName, widget);
    }

    if (window.designerPanel) {
      window.designerPanel.refreshPreview();
      if (window.designerPanel.loadKnotScene) {
        window.designerPanel.loadKnotScene(knotName);
      }
    }
  }

  // ── Create Widget from Palette Drop ─────────────────────────

  function createWidgetFromPalette(widgetType, dropEvent, canvasEl) {
    if (!window.designerPanel) return;

    // Parse shape subtype (e.g., "shape:circle" → type="shape", shapeSubtype="circle")
    var shapeSubtype = null;
    if (widgetType.indexOf('shape:') === 0) {
      shapeSubtype = widgetType.substring(6);
      widgetType = 'shape';
    }

    // Calculate drop position as percentage of canvas
    var sceneEl = canvasEl.classList.contains('ds-scene-container')
      ? canvasEl
      : canvasEl.querySelector('.ds-scene-container');
    var rect = sceneEl ? sceneEl.getBoundingClientRect() : canvasEl.getBoundingClientRect();
    var dropX = ((dropEvent.clientX - rect.left) / rect.width) * 100;
    var dropY = ((dropEvent.clientY - rect.top) / rect.height) * 100;

    // Get default size for this type so we can center the widget on the drop point
    var defaults = window.designerPanel.getWidgetDefaults(widgetType);
    var defW = (defaults.rect && defaults.rect.w) || 30;
    var defH = (defaults.rect && defaults.rect.h) || 20;

    var x = Math.max(0, Math.min(100 - defW, dropX - defW / 2));
    var y = Math.max(0, Math.min(100 - defH, dropY - defH / 2));

    // Check if dropped onto a zone — create directly as child
    var zoneTarget = (window.designerZones && widgetType !== 'zone')
      ? window.designerZones.findZoneAtPoint(dropEvent.clientX, dropEvent.clientY, canvasEl)
      : null;

    var newWidget = window.designerPanel.addWidgetOfType(widgetType, { x: x, y: y }, zoneTarget);

    // Apply shape subtype after creation
    if (shapeSubtype && newWidget && newWidget.id) {
      window.designerData.updateWidget(window.TSCore.state.selectedKnot, newWidget.id, {
        props: { shapeType: shapeSubtype, fill: '#4a90d9' }
      });
      window.designerPanel.refreshPreview();
    }
  }

  // ── Public API ─────────────────────────────────────────────

  // Re-render when a new story loads (storyId changes)
  if (window.TSCore) {
    window.TSCore.on('scene:loaded', function () {
      _cachedAssets = [];
      _searchText = '';
      hidePopover();
      if (_container) render();
    });
    window.TSCore.on('workspace:changed', function () {
      hidePopover();
    });
  }

  window.designerAssetBrowser = {
    render: render,
    setupCanvasDrop: setupCanvasDrop,
    importFiles: importFiles,
    importFromUrl: importFromUrl
  };

  console.log('[TellStory] designer-asset-browser.js loaded');
})();
