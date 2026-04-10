/* ============================================================
   TellStory Designer — Layer Manager
   Ordered list of widgets by z-index, drag-to-reorder,
   visibility/lock toggles, bring forward/send back.
   Exposes: window.designerLayers
   ============================================================ */
(function () {
  'use strict';

  var _container = null;
  var _dragItem = null;       // widget ID being dragged
  var _dragOverId = null;     // widget ID being dragged over
  var _dragDirection = null;  // 'above' or 'below'
  var _collapsedZones = {};   // zone ID → true if collapsed

  // ── Render Layer List ──────────────────────────────────────

  function render(container) {
    if (container) _container = container;
    if (!_container) return;

    var knotName = window.designerPanel && window.designerPanel._currentKnot;
    if (!knotName || !window.designerData) {
      _container.innerHTML = '<div class="ds-layers-empty">Select a scene to see layers.</div>';
      return;
    }

    var scene = window.designerData.getScene(knotName);
    if (!scene || !scene.widgets || scene.widgets.length === 0) {
      _container.innerHTML = '<div class="ds-layers-empty">No widgets in scene.</div>';
      return;
    }

    // Partition into root widgets and children grouped by zone
    var rootWidgets = [];
    var childrenByZone = {};
    for (var i = 0; i < scene.widgets.length; i++) {
      var w = scene.widgets[i];
      if (w.parentId) {
        if (!childrenByZone[w.parentId]) childrenByZone[w.parentId] = [];
        childrenByZone[w.parentId].push(w);
      } else {
        rootWidgets.push(w);
      }
    }

    // Sort roots by z-index descending (top layer first)
    rootWidgets.sort(function (a, b) {
      return (b.zIndex || 1) - (a.zIndex || 1);
    });

    // Sort children within each zone by order
    for (var zoneId in childrenByZone) {
      childrenByZone[zoneId].sort(function (a, b) {
        return (a.order || 0) - (b.order || 0);
      });
    }

    var selectedId = window.TSCore.state.selectedWidget;
    var html = '<div class="ds-layers-header">' +
      '<span>Layers (' + scene.widgets.length + ')</span>' +
      '<div class="ds-layers-actions">' +
        '<button class="ds-layer-action-btn" id="ds-layer-front" title="Bring to Front">&#8679;</button>' +
        '<button class="ds-layer-action-btn" id="ds-layer-up" title="Move Up">&#8593;</button>' +
        '<button class="ds-layer-action-btn" id="ds-layer-down" title="Move Down">&#8595;</button>' +
        '<button class="ds-layer-action-btn" id="ds-layer-back" title="Send to Back">&#8681;</button>' +
      '</div>' +
    '</div>';

    html += '<div class="ds-layer-list" id="ds-layer-list">';
    for (var ri = 0; ri < rootWidgets.length; ri++) {
      var rw = rootWidgets[ri];
      var isZone = rw.type === 'zone';
      var children = isZone ? (childrenByZone[rw.id] || []) : [];
      var isCollapsed = _collapsedZones[rw.id];

      html += renderLayerItem(rw, selectedId, false, isZone, children.length, isCollapsed);

      // Render children indented under zone
      if (isZone && !isCollapsed) {
        for (var ci = 0; ci < children.length; ci++) {
          html += renderLayerItem(children[ci], selectedId, true, false, 0, false);
        }
      }
    }
    html += '</div>';

    _container.innerHTML = html;
    bindEvents(knotName, scene.widgets);
  }

  function renderLayerItem(w, selectedId, isChild, isZone, childCount, isCollapsed) {
    var typeLabel = w.label || w.name || getTypeLabel(w.type);
    var typeIcon = getTypeIcon(w.type);
    var isSelected = selectedId === w.id;
    var classes = 'ds-layer-item';
    if (isSelected) classes += ' selected';
    if (isChild) classes += ' ds-layer-child';
    if (isZone) classes += ' ds-layer-zone';

    var h = '<div class="' + classes + '" data-widget-id="' + w.id + '" draggable="true">';

    if (isZone) {
      h += '<span class="ds-layer-collapse" data-zone-id="' + w.id + '" title="' + (isCollapsed ? 'Expand' : 'Collapse') + '">' +
        (isCollapsed ? '&#9654;' : '&#9660;') + '</span>';
    } else {
      h += '<span class="ds-layer-grip" title="Drag to reorder">&#9776;</span>';
    }

    h += '<span class="ds-layer-icon">' + typeIcon + '</span>' +
      '<span class="ds-layer-name">' + typeLabel;
    if (isZone && childCount > 0) {
      h += ' <span class="ds-layer-badge">' + childCount + '</span>';
    }
    h += '</span>';

    if (!isChild) {
      h += '<span class="ds-layer-z">z:' + (w.zIndex || 1) + '</span>';
    } else {
      h += '<span class="ds-layer-z">#' + ((w.order || 0) + 1) + '</span>';
    }

    h += '<button class="ds-layer-lock-btn' + (w.locked ? ' active' : '') + '" data-widget-id="' + w.id + '" title="' + (w.locked ? 'Unlock' : 'Lock') + '">' +
      (w.locked ? '&#128274;' : '&#128275;') +
    '</button>' +
    '<button class="ds-layer-vis-btn' + (w.visible === false ? ' hidden-layer' : '') + '" data-widget-id="' + w.id + '" title="' + (w.visible === false ? 'Show' : 'Hide') + '">' +
      (w.visible === false ? '&#128064;' : '&#128065;') +
    '</button></div>';

    return h;
  }

  // ── Events ─────────────────────────────────────────────────

  function bindEvents(knotName, allWidgets) {
    if (!_container) return;

    // Click to select
    var items = _container.querySelectorAll('.ds-layer-item');
    for (var i = 0; i < items.length; i++) {
      items[i].addEventListener('click', function (e) {
        if (e.target.closest('.ds-layer-lock-btn') || e.target.closest('.ds-layer-vis-btn') || e.target.closest('.ds-layer-collapse')) return;
        var wid = this.dataset.widgetId;
        if (window.designerCanvas) window.designerCanvas.selectOne(wid);
        else if (window.designerPanel) window.designerPanel.selectWidget(wid);
      });
    }

    // Collapse toggles for zones
    var collapseBtns = _container.querySelectorAll('.ds-layer-collapse');
    for (var c = 0; c < collapseBtns.length; c++) {
      collapseBtns[c].addEventListener('click', function (e) {
        e.stopPropagation();
        var zid = this.dataset.zoneId;
        _collapsedZones[zid] = !_collapsedZones[zid];
        render();
      });
    }

    // Drag to reorder
    var listEl = _container.querySelector('#ds-layer-list');
    if (listEl) {
      bindDragReorder(listEl, knotName);
    }

    // Visibility toggles
    var visBtns = _container.querySelectorAll('.ds-layer-vis-btn');
    for (var v = 0; v < visBtns.length; v++) {
      visBtns[v].addEventListener('click', function (e) {
        e.stopPropagation();
        toggleVisibility(knotName, this.dataset.widgetId);
      });
    }

    // Lock toggles
    var lockBtns = _container.querySelectorAll('.ds-layer-lock-btn');
    for (var l = 0; l < lockBtns.length; l++) {
      lockBtns[l].addEventListener('click', function (e) {
        e.stopPropagation();
        toggleLock(knotName, this.dataset.widgetId);
      });
    }

    // Bring to front / send to back buttons
    var frontBtn = _container.querySelector('#ds-layer-front');
    var upBtn = _container.querySelector('#ds-layer-up');
    var downBtn = _container.querySelector('#ds-layer-down');
    var backBtn = _container.querySelector('#ds-layer-back');

    if (frontBtn) frontBtn.addEventListener('click', function () { moveLayer(knotName, 'front'); });
    if (upBtn) upBtn.addEventListener('click', function () { moveLayer(knotName, 'up'); });
    if (downBtn) downBtn.addEventListener('click', function () { moveLayer(knotName, 'down'); });
    if (backBtn) backBtn.addEventListener('click', function () { moveLayer(knotName, 'back'); });
  }

  // ── Drag to Reorder ────────────────────────────────────────

  function bindDragReorder(listEl, knotName) {
    var layerItems = listEl.querySelectorAll('.ds-layer-item');

    for (var i = 0; i < layerItems.length; i++) {
      layerItems[i].addEventListener('dragstart', function (e) {
        _dragItem = this.dataset.widgetId;
        this.classList.add('ds-layer-dragging');
        e.dataTransfer.setData('text/plain', 'layer:' + _dragItem);
        e.dataTransfer.effectAllowed = 'move';
      });

      layerItems[i].addEventListener('dragend', function () {
        _dragItem = null;
        _dragOverId = null;
        _dragDirection = null;
        this.classList.remove('ds-layer-dragging');
        // Remove all drop indicators
        var allItems = listEl.querySelectorAll('.ds-layer-item');
        for (var j = 0; j < allItems.length; j++) {
          allItems[j].classList.remove('ds-layer-drop-above', 'ds-layer-drop-below');
        }
      });

      layerItems[i].addEventListener('dragover', function (e) {
        if (!_dragItem) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';

        // Determine if above or below midpoint
        var rect = this.getBoundingClientRect();
        var midY = rect.top + rect.height / 2;
        var dir = e.clientY < midY ? 'above' : 'below';

        if (this.dataset.widgetId !== _dragOverId || dir !== _dragDirection) {
          // Clear old indicators
          var allItems = listEl.querySelectorAll('.ds-layer-item');
          for (var j = 0; j < allItems.length; j++) {
            allItems[j].classList.remove('ds-layer-drop-above', 'ds-layer-drop-below');
          }
          this.classList.add(dir === 'above' ? 'ds-layer-drop-above' : 'ds-layer-drop-below');
          _dragOverId = this.dataset.widgetId;
          _dragDirection = dir;
        }
      });

      layerItems[i].addEventListener('dragleave', function () {
        this.classList.remove('ds-layer-drop-above', 'ds-layer-drop-below');
      });

      layerItems[i].addEventListener('drop', function (e) {
        e.preventDefault();
        if (!_dragItem || _dragItem === this.dataset.widgetId) return;

        var targetId = this.dataset.widgetId;
        var rect = this.getBoundingClientRect();
        var midY = rect.top + rect.height / 2;
        var insertAbove = e.clientY < midY;

        reorderLayers(knotName, _dragItem, targetId, insertAbove);
      });
    }
  }

  // ── Reorder by Reassigning Z-Index ─────────────────────────

  function reorderLayers(knotName, movedId, targetId, insertAbove) {
    var scene = window.designerData.getScene(knotName);
    if (!scene || !scene.widgets) return;

    // Get current z-sorted order (descending — top first)
    var sorted = scene.widgets.slice().sort(function (a, b) {
      return (b.zIndex || 1) - (a.zIndex || 1);
    });

    // Extract IDs in visual order
    var order = sorted.map(function (w) { return w.id; });

    // Remove moved item
    var movedIdx = order.indexOf(movedId);
    if (movedIdx === -1) return;
    order.splice(movedIdx, 1);

    // Find target position
    var targetIdx = order.indexOf(targetId);
    if (targetIdx === -1) return;

    // Insert above or below target
    if (insertAbove) {
      order.splice(targetIdx, 0, movedId);
    } else {
      order.splice(targetIdx + 1, 0, movedId);
    }

    // Snapshot for undo
    if (window.designerHistory) {
      window.designerHistory.pushSceneSnapshot(knotName, 'Reorder layers');
    }

    // Reassign z-index values (highest at top of list)
    var maxZ = order.length;
    for (var i = 0; i < order.length; i++) {
      var newZ = maxZ - i;
      window.designerData.updateWidget(knotName, order[i], { zIndex: newZ });
    }

    // Refresh UI
    render();
    if (window.designerPanel) window.designerPanel.refreshPreview();
  }

  // ── Move Layer (Bring Forward / Send Back) ─────────────────

  function moveLayer(knotName, direction) {
    var selectedId = window.TSCore.state.selectedWidget;
    if (!selectedId || !knotName) return;

    var scene = window.designerData.getScene(knotName);
    if (!scene || !scene.widgets) return;

    // Get sorted order (descending z)
    var sorted = scene.widgets.slice().sort(function (a, b) {
      return (b.zIndex || 1) - (a.zIndex || 1);
    });
    var order = sorted.map(function (w) { return w.id; });
    var idx = order.indexOf(selectedId);
    if (idx === -1) return;

    // Snapshot for undo
    if (window.designerHistory) {
      window.designerHistory.pushSceneSnapshot(knotName, 'Move layer ' + direction);
    }

    if (direction === 'front') {
      order.splice(idx, 1);
      order.unshift(selectedId);
    } else if (direction === 'up' && idx > 0) {
      order.splice(idx, 1);
      order.splice(idx - 1, 0, selectedId);
    } else if (direction === 'down' && idx < order.length - 1) {
      order.splice(idx, 1);
      order.splice(idx + 1, 0, selectedId);
    } else if (direction === 'back') {
      order.splice(idx, 1);
      order.push(selectedId);
    } else {
      return; // No change
    }

    // Reassign z-index
    var maxZ = order.length;
    for (var i = 0; i < order.length; i++) {
      window.designerData.updateWidget(knotName, order[i], { zIndex: maxZ - i });
    }

    render();
    if (window.designerPanel) window.designerPanel.refreshPreview();
  }

  // ── Toggle Visibility ──────────────────────────────────────

  function toggleVisibility(knotName, widgetId) {
    var w = window.designerData.getWidget(knotName, widgetId);
    if (!w) return;
    var newVisible = w.visible === false ? true : false;
    if (window.designerHistory) {
      window.designerHistory.pushWidgetChange(knotName, widgetId, 'Toggle visibility',
        { visible: w.visible }, { visible: newVisible });
    }
    window.designerData.updateWidget(knotName, widgetId, { visible: newVisible });

    // Update canvas DOM
    var canvasEl = document.getElementById('designer-canvas');
    if (canvasEl) {
      var el = canvasEl.querySelector('[data-widget-id="' + widgetId + '"]');
      if (el) {
        el.style.opacity = newVisible ? '' : '0';
        el.style.pointerEvents = newVisible ? '' : 'none';
      }
    }
    render();
  }

  // ── Toggle Lock ────────────────────────────────────────────

  function toggleLock(knotName, widgetId) {
    var w = window.designerData.getWidget(knotName, widgetId);
    if (!w) return;
    var newLocked = !w.locked;
    if (window.designerHistory) {
      window.designerHistory.pushWidgetChange(knotName, widgetId, 'Toggle lock',
        { locked: w.locked }, { locked: newLocked });
    }
    window.designerData.updateWidget(knotName, widgetId, { locked: newLocked });
    render();
  }

  // ── Helpers ────────────────────────────────────────────────

  function getTypeLabel(type) {
    var labels = {
      'narration': 'Narration', 'choices': 'Choices', 'sprite': 'Sprite',
      'image': 'Image', 'hotspot': 'Hotspot', 'textbox': 'Text Box',
      'variable-display': 'Variable', 'media': 'Media', 'panel': 'Panel',
      'speech-bubble': 'Speech Bubble', 'zone': 'Zone'
    };
    return labels[type] || type;
  }

  function getTypeIcon(type) {
    var icons = {
      'narration': '&#128172;', 'choices': '&#9776;', 'sprite': '&#128100;',
      'image': '&#128247;', 'hotspot': '&#128307;', 'textbox': '&#84;',
      'variable-display': '&#35;', 'media': '&#9654;', 'panel': '&#9638;',
      'speech-bubble': '&#128488;', 'zone': '&#9641;'
    };
    return icons[type] || '&#9632;';
  }

  // ── Listen for Changes ─────────────────────────────────────

  TSCore.on('scene:widget-selected', function () { render(); });
  TSCore.on('scene:changed', function () { render(); });

  // ── Public API ─────────────────────────────────────────────

  window.designerLayers = {
    render: render,
    moveLayer: moveLayer
  };

  console.log('[TellStory] designer-layers.js loaded');
})();
