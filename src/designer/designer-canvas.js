/* ============================================================
   TellStory Designer — Canvas Editor
   Drag/drop, resize, select, snap-to-grid for widgets.
   Coordinates are percentages (0-100) of canvas dimensions.
   Exposes: window.designerCanvas
   ============================================================ */
(function () {
  'use strict';

  var state = window.TSCore.state;
  var GRID_SIZE = 2;         // snap grid in percent
  var HANDLE_SIZE = 8;       // resize handle size in px
  var MIN_WIDGET_SIZE = 4;   // minimum widget dimension in percent

  var _canvasEl = null;      // the .ds-scene-container element
  var _containerEl = null;   // #designer-canvas wrapper
  var _selected = [];        // array of selected widget IDs
  var _dragging = null;      // { widgetId, startX, startY, startRect, el }
  var _resizing = null;      // { widgetId, handle, startX, startY, startRect, el }
  var _gridVisible = true;
  var _editActive = false;

  // ── Initialization ─────────────────────────────────────────

  function init(containerEl) {
    _containerEl = containerEl;
    bindCanvasEvents();
  }

  function activate() {
    _editActive = true;
    if (_containerEl) _containerEl.classList.add('ds-edit-mode');
    refreshOverlay();
  }

  function deactivate() {
    _editActive = false;
    clearSelection();
    if (_containerEl) _containerEl.classList.remove('ds-edit-mode');
    removeOverlay();
  }

  // ── Canvas Events ──────────────────────────────────────────

  function bindCanvasEvents() {
    if (!_containerEl) return;

    _containerEl.addEventListener('mousedown', onMouseDown);
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);

    // Keyboard
    document.addEventListener('keydown', function (e) {
      if (!_editActive) return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (_selected.length > 0 && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'SELECT') {
          deleteSelected();
          e.preventDefault();
        }
      }
      if (e.key === 'Escape') {
        clearSelection();
      }
      // Arrow keys nudge
      if (_selected.length > 0 && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.key) !== -1) {
        if (document.activeElement.tagName !== 'INPUT') {
          nudgeSelected(e.key, e.shiftKey ? 5 : 1);
          e.preventDefault();
        }
      }
    });
  }

  // ── Mouse Handlers ─────────────────────────────────────────

  function onMouseDown(e) {
    if (!_editActive) return;
    var target = e.target;

    // Check if clicking a resize handle
    var handleEl = target.closest('.ds-resize-handle');
    if (handleEl) {
      var widgetEl = handleEl.closest('.ds-widget');
      if (widgetEl) {
        startResize(widgetEl, handleEl.dataset.handle, e);
        e.preventDefault();
        return;
      }
    }

    // Check if clicking a widget
    var widgetEl = target.closest('.ds-widget');
    if (widgetEl && widgetEl.dataset.widgetId) {
      var widgetId = widgetEl.dataset.widgetId;

      // Shift-click for multi-select
      if (e.shiftKey) {
        toggleSelect(widgetId);
      } else if (_selected.indexOf(widgetId) === -1) {
        selectOne(widgetId);
      }

      startDrag(widgetEl, e);
      e.preventDefault();
      return;
    }

    // Click on empty canvas — deselect (if not clicking a widget)
    if (!widgetEl) {
      clearSelection();
    }
  }

  function onMouseMove(e) {
    if (_dragging) {
      doDrag(e);
      e.preventDefault();
    } else if (_resizing) {
      doResize(e);
      e.preventDefault();
    }
  }

  function onMouseUp(e) {
    if (_dragging) {
      endDrag();
    }
    if (_resizing) {
      endResize();
    }
  }

  // ── Selection ──────────────────────────────────────────────

  function selectOne(widgetId) {
    _selected = [widgetId];
    state.selectedWidget = widgetId;
    refreshSelectionVisuals();
    TSCore.emit('scene:widget-selected', { widgetId: widgetId });
  }

  function toggleSelect(widgetId) {
    var idx = _selected.indexOf(widgetId);
    if (idx !== -1) {
      _selected.splice(idx, 1);
    } else {
      _selected.push(widgetId);
    }
    state.selectedWidget = _selected.length === 1 ? _selected[0] : null;
    refreshSelectionVisuals();
    TSCore.emit('scene:widget-selected', { widgetId: _selected.length === 1 ? _selected[0] : null });
  }

  function clearSelection() {
    _selected = [];
    state.selectedWidget = null;
    refreshSelectionVisuals();
    TSCore.emit('scene:widget-selected', { widgetId: null });
  }

  function refreshSelectionVisuals() {
    if (!_containerEl) return;
    var widgets = _containerEl.querySelectorAll('.ds-widget');
    for (var i = 0; i < widgets.length; i++) {
      var wid = widgets[i].dataset.widgetId;
      var isSelected = _selected.indexOf(wid) !== -1;
      widgets[i].classList.toggle('ds-widget-selected', isSelected);

      // Remove old handles
      var oldHandles = widgets[i].querySelectorAll('.ds-resize-handle');
      for (var h = 0; h < oldHandles.length; h++) oldHandles[h].remove();

      // Add resize handles to selected widgets
      if (isSelected) {
        addResizeHandles(widgets[i]);
      }
    }
  }

  // ── Resize Handles ─────────────────────────────────────────

  function addResizeHandles(widgetEl) {
    var handles = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
    handles.forEach(function (h) {
      var handle = document.createElement('div');
      handle.className = 'ds-resize-handle ds-handle-' + h;
      handle.dataset.handle = h;
      widgetEl.appendChild(handle);
    });
  }

  // ── Drag ───────────────────────────────────────────────────

  function startDrag(widgetEl, e) {
    var widgetId = widgetEl.dataset.widgetId;
    var knotName = getCurrentKnot();
    var widget = window.designerData.getWidget(knotName, widgetId);
    if (!widget || widget.locked) return;

    _dragging = {
      widgetId: widgetId,
      startX: e.clientX,
      startY: e.clientY,
      startRect: { x: widget.rect.x, y: widget.rect.y, w: widget.rect.w, h: widget.rect.h },
      el: widgetEl
    };
    widgetEl.classList.add('ds-dragging');
  }

  function doDrag(e) {
    if (!_dragging) return;
    var canvasRect = getCanvasRect();
    if (!canvasRect) return;

    var dx = ((e.clientX - _dragging.startX) / canvasRect.width) * 100;
    var dy = ((e.clientY - _dragging.startY) / canvasRect.height) * 100;

    var newX = _dragging.startRect.x + dx;
    var newY = _dragging.startRect.y + dy;

    // Snap to grid
    if (!e.altKey) {
      newX = snapToGrid(newX);
      newY = snapToGrid(newY);
    }

    // Clamp to canvas bounds
    newX = Math.max(0, Math.min(100 - _dragging.startRect.w, newX));
    newY = Math.max(0, Math.min(100 - _dragging.startRect.h, newY));

    // Live update position
    _dragging.el.style.left = newX + '%';
    _dragging.el.style.top = newY + '%';

    _dragging._finalX = newX;
    _dragging._finalY = newY;
    _dragging._lastClientX = e.clientX;
    _dragging._lastClientY = e.clientY;

    // Highlight zones under cursor during drag
    if (window.designerZones && _containerEl) {
      var zones = _containerEl.querySelectorAll('.ds-widget-zone');
      for (var zi = 0; zi < zones.length; zi++) {
        var zr = zones[zi].getBoundingClientRect();
        var over = e.clientX >= zr.left && e.clientX <= zr.right && e.clientY >= zr.top && e.clientY <= zr.bottom;
        zones[zi].classList.toggle('ds-zone-drag-over', over);
      }
    }
  }

  function endDrag() {
    if (!_dragging) return;
    _dragging.el.classList.remove('ds-dragging');

    // Clear zone drag highlights
    if (_containerEl) {
      var highlighted = _containerEl.querySelectorAll('.ds-zone-drag-over');
      for (var h = 0; h < highlighted.length; h++) highlighted[h].classList.remove('ds-zone-drag-over');
    }

    var knotName = getCurrentKnot();
    if (_dragging._finalX !== undefined) {
      var oldRect = { x: _dragging.startRect.x, y: _dragging.startRect.y };
      var newRect = { x: _dragging._finalX, y: _dragging._finalY };

      // Check if dropped onto a zone
      var widget = window.designerData.getWidget(knotName, _dragging.widgetId);
      var zoneTarget = (window.designerZones && _dragging._lastClientX !== undefined)
        ? window.designerZones.findZoneAtPoint(_dragging._lastClientX, _dragging._lastClientY, _containerEl)
        : null;

      // Reparent into zone (designerZones.reparentWidget handles circular nesting check)
      if (zoneTarget && widget && zoneTarget !== _dragging.widgetId) {
        // Reparent into zone
        window.designerZones.reparentWidget(knotName, _dragging.widgetId, zoneTarget);
        if (window.designerPanel) window.designerPanel.refreshPreview();
      } else if (widget && widget.parentId && !zoneTarget) {
        // Dragged out of a zone — detach
        window.designerZones.detachWidget(knotName, _dragging.widgetId, newRect);
        if (window.designerPanel) window.designerPanel.refreshPreview();
      } else {
        // Normal move
        window.designerData.updateWidget(knotName, _dragging.widgetId, { rect: newRect });
        if (window.designerHistory) {
          window.designerHistory.pushWidgetChange(knotName, _dragging.widgetId, 'Move widget',
            { rect: oldRect }, { rect: newRect });
        }
      }
    }

    _dragging = null;
  }

  // ── Resize ─────────────────────────────────────────────────

  function startResize(widgetEl, handle, e) {
    var widgetId = widgetEl.dataset.widgetId;
    var knotName = getCurrentKnot();
    var widget = window.designerData.getWidget(knotName, widgetId);
    if (!widget || widget.locked) return;

    // Detect if this is a flex child (zone child inside a parent zone)
    var isFlexChild = widgetEl.classList.contains('ds-zone-child');
    var parentLayout = null;
    if (isFlexChild && widget.parentId) {
      var parent = window.designerData.getWidget(knotName, widget.parentId);
      if (parent && parent.layout) parentLayout = parent.layout;
    }

    _resizing = {
      widgetId: widgetId,
      handle: handle,
      startX: e.clientX,
      startY: e.clientY,
      startRect: { x: widget.rect.x, y: widget.rect.y, w: widget.rect.w, h: widget.rect.h },
      el: widgetEl,
      isFlexChild: isFlexChild,
      parentLayout: parentLayout
    };
    widgetEl.classList.add('ds-resizing');

    e.preventDefault();
  }

  function doResize(e) {
    if (!_resizing) return;

    // For flex children, use the parent zone's bounds for calculations
    var refRect;
    if (_resizing.isFlexChild) {
      var parentEl = _resizing.el.closest('.ds-zone-inner');
      refRect = parentEl ? parentEl.getBoundingClientRect() : getCanvasRect();
    } else {
      refRect = getCanvasRect();
    }
    if (!refRect) return;

    var dx = ((e.clientX - _resizing.startX) / refRect.width) * 100;
    var dy = ((e.clientY - _resizing.startY) / refRect.height) * 100;
    var r = _resizing.startRect;
    var handle = _resizing.handle;

    if (_resizing.isFlexChild && _resizing.parentLayout) {
      // Flex child: only resize along the flex axis via flex-basis
      var dir = _resizing.parentLayout.direction || 'column';
      var delta;
      if (dir === 'row') {
        // Horizontal flex — resize width only
        delta = dx;
        if (handle.indexOf('w') !== -1) delta = -dx;
        else if (handle.indexOf('e') === -1) return; // only e/w handles work in row
        var newW = Math.max(MIN_WIDGET_SIZE, r.w + delta);
        if (!e.altKey) newW = snapToGrid(newW);
        _resizing.el.style.flex = '0 0 ' + newW + '%';
        _resizing._finalRect = { x: r.x, y: r.y, w: newW, h: r.h };
      } else {
        // Vertical flex — resize height only
        delta = dy;
        if (handle.indexOf('n') !== -1) delta = -dy;
        else if (handle.indexOf('s') === -1) return; // only n/s handles work in column
        var newH = Math.max(MIN_WIDGET_SIZE, r.h + delta);
        if (!e.altKey) newH = snapToGrid(newH);
        _resizing.el.style.flex = '0 0 ' + newH + '%';
        _resizing._finalRect = { x: r.x, y: r.y, w: r.w, h: newH };
      }
    } else {
      // Standard absolute-positioned resize
      var newX = r.x, newY = r.y, newW = r.w, newH = r.h;

      if (handle.indexOf('e') !== -1) { newW = r.w + dx; }
      if (handle.indexOf('w') !== -1) { newX = r.x + dx; newW = r.w - dx; }
      if (handle.indexOf('s') !== -1) { newH = r.h + dy; }
      if (handle.indexOf('n') !== -1) { newY = r.y + dy; newH = r.h - dy; }

      if (!e.altKey) {
        newX = snapToGrid(newX);
        newY = snapToGrid(newY);
        newW = snapToGrid(newW);
        newH = snapToGrid(newH);
      }

      if (newW < MIN_WIDGET_SIZE) { newW = MIN_WIDGET_SIZE; if (handle.indexOf('w') !== -1) newX = r.x + r.w - MIN_WIDGET_SIZE; }
      if (newH < MIN_WIDGET_SIZE) { newH = MIN_WIDGET_SIZE; if (handle.indexOf('n') !== -1) newY = r.y + r.h - MIN_WIDGET_SIZE; }

      newX = Math.max(0, newX);
      newY = Math.max(0, newY);
      if (newX + newW > 100) newW = 100 - newX;
      if (newY + newH > 100) newH = 100 - newY;

      _resizing.el.style.left = newX + '%';
      _resizing.el.style.top = newY + '%';
      _resizing.el.style.width = newW + '%';
      _resizing.el.style.height = newH + '%';

      _resizing._finalRect = { x: newX, y: newY, w: newW, h: newH };
    }
  }

  function endResize() {
    if (!_resizing) return;
    _resizing.el.classList.remove('ds-resizing');

    var knotName = getCurrentKnot();
    if (_resizing._finalRect) {
      window.designerData.updateWidget(knotName, _resizing.widgetId, {
        rect: _resizing._finalRect
      });
      if (window.designerHistory) {
        window.designerHistory.pushWidgetChange(knotName, _resizing.widgetId, 'Resize widget',
          { rect: _resizing.startRect }, { rect: _resizing._finalRect });
      }
    }

    _resizing = null;
    // Refresh property panel
    if (state.selectedWidget) {
      TSCore.emit('scene:widget-selected', { widgetId: state.selectedWidget });
    }
  }

  // ── Nudge (Arrow Keys) ─────────────────────────────────────

  function nudgeSelected(key, amount) {
    var knotName = getCurrentKnot();
    _selected.forEach(function (widgetId) {
      var widget = window.designerData.getWidget(knotName, widgetId);
      if (!widget || widget.locked) return;
      var dx = 0, dy = 0;
      if (key === 'ArrowLeft') dx = -amount;
      if (key === 'ArrowRight') dx = amount;
      if (key === 'ArrowUp') dy = -amount;
      if (key === 'ArrowDown') dy = amount;

      var oldX = widget.rect.x;
      var oldY = widget.rect.y;
      var newX = Math.max(0, Math.min(100 - widget.rect.w, oldX + dx));
      var newY = Math.max(0, Math.min(100 - widget.rect.h, oldY + dy));
      window.designerData.updateWidget(knotName, widgetId, {
        rect: { x: newX, y: newY }
      });

      if (window.designerHistory) {
        window.designerHistory.pushWidgetChange(knotName, widgetId, 'Nudge widget',
          { rect: { x: oldX, y: oldY } }, { rect: { x: newX, y: newY } });
      }

      var el = _containerEl && _containerEl.querySelector('[data-widget-id="' + widgetId + '"]');
      if (el) {
        el.style.left = newX + '%';
        el.style.top = newY + '%';
      }
    });
  }

  // ── Delete ─────────────────────────────────────────────────

  function deleteSelected() {
    var knotName = getCurrentKnot();
    _selected.forEach(function (widgetId) {
      var widget = window.designerData.getWidget(knotName, widgetId);
      window.designerData.removeWidget(knotName, widgetId);
      if (widget && window.designerHistory) {
        window.designerHistory.pushWidgetRemove(knotName, widget);
      }
    });
    clearSelection();
    if (window.designerPanel) window.designerPanel.refreshPreview();
  }

  // ── Grid & Snap ────────────────────────────────────────────

  function snapToGrid(val) {
    return Math.round(val / GRID_SIZE) * GRID_SIZE;
  }

  function toggleGrid() {
    _gridVisible = !_gridVisible;
    refreshOverlay();
  }

  // ── Overlay ────────────────────────────────────────────────

  function refreshOverlay() {
    if (!_containerEl) return;

    // Find or create grid overlay
    var sceneEl = _containerEl.classList.contains('ds-scene-container')
      ? _containerEl
      : _containerEl.querySelector('.ds-scene-container');
    if (!sceneEl) return;

    var existing = sceneEl.querySelector('.ds-grid-overlay');
    if (existing) existing.remove();

    if (_editActive && _gridVisible) {
      var grid = document.createElement('div');
      grid.className = 'ds-grid-overlay';
      sceneEl.appendChild(grid);
    }
  }

  function removeOverlay() {
    if (!_containerEl) return;
    var grids = _containerEl.querySelectorAll('.ds-grid-overlay');
    for (var i = 0; i < grids.length; i++) grids[i].remove();
  }

  // ── Helpers ────────────────────────────────────────────────

  function getCanvasRect() {
    if (!_containerEl) return null;
    // Container may BE the scene container or contain one as a child
    var sceneEl = _containerEl.classList.contains('ds-scene-container')
      ? _containerEl
      : _containerEl.querySelector('.ds-scene-container');
    return sceneEl ? sceneEl.getBoundingClientRect() : null;
  }

  function getCurrentKnot() {
    return window.designerPanel && window.designerPanel._currentKnot
      ? window.designerPanel._currentKnot
      : state.selectedKnot || '';
  }

  function getSelected() {
    return _selected.slice();
  }

  function isEditActive() {
    return _editActive;
  }

  // ── Public API ─────────────────────────────────────────────

  window.designerCanvas = {
    init: init,
    activate: activate,
    deactivate: deactivate,
    selectOne: selectOne,
    clearSelection: clearSelection,
    deleteSelected: deleteSelected,
    toggleGrid: toggleGrid,
    getSelected: getSelected,
    isEditActive: isEditActive,
    refreshOverlay: refreshOverlay,
    refreshSelectionVisuals: refreshSelectionVisuals
  };

  console.log('[TellStory] designer-canvas.js loaded');
})();
