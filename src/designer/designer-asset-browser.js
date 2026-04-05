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
  var _dragAssetId = null;

  // ── Render ─────────────────────────────────────────────────

  function render(container) {
    if (container) _container = container;
    if (!_container) return;

    var assets = window.designerData ? window.designerData.getAssets() : {};
    var assetList = Object.keys(assets).map(function (id) { return assets[id]; });

    // Filter
    if (_filter !== 'all') {
      assetList = assetList.filter(function (a) { return a.type === _filter; });
    }

    var html = '';

    // Toolbar
    html += '<div class="ds-asset-toolbar">';
    html += '<button class="ds-asset-import-btn" id="ds-asset-import-btn" title="Import files">+ Import</button>';
    html += '<button class="ds-asset-url-btn" id="ds-asset-url-btn" title="Import from URL">URL</button>';
    html += '</div>';

    // Filter tabs
    html += '<div class="ds-asset-filter-tabs">';
    ['all', 'image', 'audio', 'video'].forEach(function (f) {
      html += '<button class="ds-asset-filter' + (_filter === f ? ' active' : '') + '" data-filter="' + f + '">' +
        f.charAt(0).toUpperCase() + f.slice(1) + (f === 'all' ? ' (' + Object.keys(assets).length + ')' : '') +
        '</button>';
    });
    html += '</div>';

    // Asset grid
    if (assetList.length === 0) {
      html += '<div class="ds-asset-empty">' +
        '<p>No assets imported yet.</p>' +
        '<p>Click <strong>+ Import</strong> to add images, audio, or video.</p>' +
        '</div>';
    } else {
      html += '<div class="ds-asset-grid">';
      assetList.forEach(function (asset) {
        html += renderAssetCard(asset);
      });
      html += '</div>';
    }

    _container.innerHTML = html;
    bindEvents();
  }

  function renderAssetCard(asset) {
    var thumb = '';
    if (asset.type === 'image') {
      var src = asset.thumbnail || asset.src;
      thumb = '<img class="ds-asset-thumb-img" src="' + TSCore.escapeHtml(src) + '" alt="' + TSCore.escapeHtml(asset.name) + '" draggable="true">';
    } else if (asset.type === 'audio') {
      thumb = '<div class="ds-asset-thumb-icon">&#9835;</div>';
    } else if (asset.type === 'video') {
      thumb = '<div class="ds-asset-thumb-icon">&#9654;</div>';
    }

    var meta = '';
    if (asset.metadata) {
      if (asset.metadata.width && asset.metadata.height) {
        meta = asset.metadata.width + '×' + asset.metadata.height;
      }
      if (asset.metadata.fileSize) {
        var kb = Math.round(asset.metadata.fileSize / 1024);
        meta += (meta ? ' · ' : '') + (kb > 1024 ? (kb / 1024).toFixed(1) + 'MB' : kb + 'KB');
      }
    }

    return '<div class="ds-asset-card" data-asset-id="' + asset.id + '" draggable="true" title="' + TSCore.escapeHtml(asset.name) + '">' +
      '<div class="ds-asset-thumb">' + thumb + '</div>' +
      '<div class="ds-asset-info">' +
        '<div class="ds-asset-name">' + TSCore.escapeHtml(asset.name) + '</div>' +
        (meta ? '<div class="ds-asset-meta">' + meta + '</div>' : '') +
      '</div>' +
      '<div class="ds-asset-actions">' +
        '<button class="ds-asset-use-bg" data-asset-id="' + asset.id + '" title="Set as background">BG</button>' +
        '<button class="ds-asset-delete" data-asset-id="' + asset.id + '" title="Delete">&times;</button>' +
      '</div>' +
      '</div>';
  }

  // ── Events ─────────────────────────────────────────────────

  function bindEvents() {
    if (!_container) return;

    // Import button
    var importBtn = _container.querySelector('#ds-asset-import-btn');
    if (importBtn) {
      importBtn.addEventListener('click', function () {
        importFiles();
      });
    }

    // URL import button
    var urlBtn = _container.querySelector('#ds-asset-url-btn');
    if (urlBtn) {
      urlBtn.addEventListener('click', function () {
        importFromUrl();
      });
    }

    // Filter tabs
    var filterBtns = _container.querySelectorAll('.ds-asset-filter');
    for (var i = 0; i < filterBtns.length; i++) {
      filterBtns[i].addEventListener('click', function () {
        _filter = this.dataset.filter;
        render();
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

    // Delete buttons
    var delBtns = _container.querySelectorAll('.ds-asset-delete');
    for (var l = 0; l < delBtns.length; l++) {
      delBtns[l].addEventListener('click', function (e) {
        e.stopPropagation();
        deleteAsset(this.dataset.assetId);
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

    if (window.designerPanel) window.designerPanel.refreshPreview();
  }

  function deleteAsset(assetId) {
    if (!window.designerData) return;
    window.designerData.removeAsset(assetId);
    render();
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
      }
    });

    canvasEl.addEventListener('dragleave', function () {
      canvasEl.classList.remove('ds-drop-active');
    });

    canvasEl.addEventListener('drop', function (e) {
      e.preventDefault();
      canvasEl.classList.remove('ds-drop-active');

      var data = e.dataTransfer.getData('text/plain');

      // Dropped from widget palette
      if (data && data.indexOf('widget-type:') === 0) {
        var widgetType = data.substring(12);
        createWidgetFromPalette(widgetType, e, canvasEl);
        return;
      }

      // Ignore layer reorder drags on canvas
      if (data && data.indexOf('layer:') === 0) return;

      // Dropped from asset browser
      if (data && data.indexOf('asset:') === 0) {
        var assetId = data.substring(6);
        createWidgetFromAsset(assetId, e, canvasEl);
        _dragAssetId = null;
        return;
      }

      // Dropped from file system
      var files = e.dataTransfer.files;
      if (files && files.length > 0) {
        for (var i = 0; i < files.length; i++) {
          (function (file) {
            window.designerAssets.importFromFile(file, function (err, entry) {
              if (entry) {
                createWidgetFromAsset(entry.id, e, canvasEl);
                render(); // Refresh browser
              }
            });
          })(files[i]);
        }
      }
    });
  }

  function createWidgetFromAsset(assetId, dropEvent, canvasEl) {
    var knotName = window.designerPanel && window.designerPanel._currentKnot;
    if (!knotName) return;

    var asset = window.designerData.getAsset(assetId);
    if (!asset) return;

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

    // Create widget based on asset type
    var widgetType = asset.type === 'image' ? 'image' : 'media';
    var widget = window.designerData.createWidget(widgetType, {
      rect: { x: Math.max(0, dropX - 15), y: Math.max(0, dropY - 10), w: 30, h: 20 },
      props: { assetRef: '#asset:' + assetId, fit: 'contain', controls: asset.type !== 'image' }
    });

    window.designerData.addWidget(knotName, widget);

    if (window.designerHistory) {
      window.designerHistory.pushWidgetAdd(knotName, widget);
    }

    if (window.designerPanel) {
      window.designerPanel.refreshPreview();
      var scene2 = window.designerData.getScene(knotName);
      // Refresh widget list in panel
      if (window.designerPanel.loadKnotScene) {
        window.designerPanel.loadKnotScene(knotName);
      }
    }
  }

  // ── Create Widget from Palette Drop ─────────────────────────

  function createWidgetFromPalette(widgetType, dropEvent, canvasEl) {
    if (!window.designerPanel) return;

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

    window.designerPanel.addWidgetOfType(widgetType, { x: x, y: y });
  }

  // ── Public API ─────────────────────────────────────────────

  window.designerAssetBrowser = {
    render: render,
    setupCanvasDrop: setupCanvasDrop,
    importFiles: importFiles,
    importFromUrl: importFromUrl
  };

  console.log('[TellStory] designer-asset-browser.js loaded');
})();
