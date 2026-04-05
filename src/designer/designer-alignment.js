/* ============================================================
   TellStory Designer — Alignment & Copy/Paste
   Align, distribute, duplicate, and copy/paste widgets.
   Smart guides during drag.
   Exposes: window.designerAlignment
   ============================================================ */
(function () {
  'use strict';

  var _clipboard = null; // Array of widget JSON strings
  var SNAP_THRESHOLD = 1.5; // percent distance to snap

  // ── Alignment ──────────────────────────────────────────────

  function getSelectedWidgets() {
    var knotName = getKnot();
    var selected = window.designerCanvas ? window.designerCanvas.getSelected() : [];
    if (!knotName || selected.length === 0) return [];
    return selected.map(function (id) {
      return window.designerData.getWidget(knotName, id);
    }).filter(Boolean);
  }

  function alignLeft() {
    var widgets = getSelectedWidgets();
    if (widgets.length < 2) return;
    var minX = Infinity;
    widgets.forEach(function (w) { if (w.rect.x < minX) minX = w.rect.x; });
    applyRectChange(widgets, function (w) { return { x: minX }; }, 'Align left');
  }

  function alignRight() {
    var widgets = getSelectedWidgets();
    if (widgets.length < 2) return;
    var maxRight = -Infinity;
    widgets.forEach(function (w) { var r = w.rect.x + w.rect.w; if (r > maxRight) maxRight = r; });
    applyRectChange(widgets, function (w) { return { x: maxRight - w.rect.w }; }, 'Align right');
  }

  function alignCenterH() {
    var widgets = getSelectedWidgets();
    if (widgets.length < 2) return;
    var centers = widgets.map(function (w) { return w.rect.x + w.rect.w / 2; });
    var avgCenter = centers.reduce(function (a, b) { return a + b; }, 0) / centers.length;
    applyRectChange(widgets, function (w) { return { x: avgCenter - w.rect.w / 2 }; }, 'Align center H');
  }

  function alignTop() {
    var widgets = getSelectedWidgets();
    if (widgets.length < 2) return;
    var minY = Infinity;
    widgets.forEach(function (w) { if (w.rect.y < minY) minY = w.rect.y; });
    applyRectChange(widgets, function (w) { return { y: minY }; }, 'Align top');
  }

  function alignBottom() {
    var widgets = getSelectedWidgets();
    if (widgets.length < 2) return;
    var maxBottom = -Infinity;
    widgets.forEach(function (w) { var b = w.rect.y + w.rect.h; if (b > maxBottom) maxBottom = b; });
    applyRectChange(widgets, function (w) { return { y: maxBottom - w.rect.h }; }, 'Align bottom');
  }

  function alignCenterV() {
    var widgets = getSelectedWidgets();
    if (widgets.length < 2) return;
    var centers = widgets.map(function (w) { return w.rect.y + w.rect.h / 2; });
    var avgCenter = centers.reduce(function (a, b) { return a + b; }, 0) / centers.length;
    applyRectChange(widgets, function (w) { return { y: avgCenter - w.rect.h / 2 }; }, 'Align center V');
  }

  function distributeH() {
    var widgets = getSelectedWidgets();
    if (widgets.length < 3) return;
    widgets.sort(function (a, b) { return a.rect.x - b.rect.x; });
    var first = widgets[0].rect.x;
    var last = widgets[widgets.length - 1].rect.x + widgets[widgets.length - 1].rect.w;
    var totalWidgetWidth = widgets.reduce(function (s, w) { return s + w.rect.w; }, 0);
    var gap = (last - first - totalWidgetWidth) / (widgets.length - 1);
    var x = first;
    applyRectChange(widgets, function (w, idx) {
      if (idx === 0) { x = first + w.rect.w + gap; return null; }
      var newX = x;
      x += w.rect.w + gap;
      return { x: newX };
    }, 'Distribute H');
  }

  function distributeV() {
    var widgets = getSelectedWidgets();
    if (widgets.length < 3) return;
    widgets.sort(function (a, b) { return a.rect.y - b.rect.y; });
    var first = widgets[0].rect.y;
    var last = widgets[widgets.length - 1].rect.y + widgets[widgets.length - 1].rect.h;
    var totalHeight = widgets.reduce(function (s, w) { return s + w.rect.h; }, 0);
    var gap = (last - first - totalHeight) / (widgets.length - 1);
    var y = first;
    applyRectChange(widgets, function (w, idx) {
      if (idx === 0) { y = first + w.rect.h + gap; return null; }
      var newY = y;
      y += w.rect.h + gap;
      return { y: newY };
    }, 'Distribute V');
  }

  function applyRectChange(widgets, changeFn, description) {
    var knotName = getKnot();
    widgets.forEach(function (w, idx) {
      var changes = changeFn(w, idx);
      if (changes) {
        var oldRect = { x: w.rect.x, y: w.rect.y, w: w.rect.w, h: w.rect.h };
        window.designerData.updateWidget(knotName, w.id, { rect: changes });
        if (window.designerHistory) {
          var newRect = {};
          Object.keys(changes).forEach(function (k) { newRect[k] = changes[k]; });
          window.designerHistory.pushWidgetChange(knotName, w.id, description || 'Align',
            { rect: oldRect }, { rect: newRect });
        }
      }
    });
    if (window.designerPanel) window.designerPanel.refreshPreview();
  }

  // ── Copy / Paste / Duplicate ───────────────────────────────

  function copySelected() {
    var widgets = getSelectedWidgets();
    if (widgets.length === 0) return;
    _clipboard = widgets.map(function (w) { return JSON.stringify(w); });
  }

  function paste() {
    if (!_clipboard || _clipboard.length === 0) return;
    var knotName = getKnot();
    if (!knotName) return;

    var scene = window.designerData.getScene(knotName);
    if (!scene) return;

    _clipboard.forEach(function (json) {
      var w = JSON.parse(json);
      // Offset and assign new ID
      w.rect.x = Math.min(90, w.rect.x + 3);
      w.rect.y = Math.min(90, w.rect.y + 3);
      var newWidget = window.designerData.createWidget(w.type, {
        rect: w.rect,
        style: w.style,
        binding: w.binding,
        props: w.props,
        zIndex: w.zIndex,
        visible: w.visible,
        locked: w.locked
      });
      window.designerData.addWidget(knotName, newWidget);
      if (window.designerHistory) {
        window.designerHistory.pushWidgetAdd(knotName, newWidget);
      }
    });

    if (window.designerPanel) {
      window.designerPanel.loadKnotScene(knotName);
    }
  }

  function duplicateSelected() {
    copySelected();
    paste();
  }

  // ── Smart Guides ───────────────────────────────────────────
  // Returns snap targets for a widget being dragged.

  function getSnapGuides(draggingWidgetId, currentRect) {
    var knotName = getKnot();
    var scene = window.designerData && window.designerData.getScene(knotName);
    if (!scene) return { snapX: null, snapY: null, guides: [] };

    var guides = [];
    var snapX = null;
    var snapY = null;

    var dragLeft = currentRect.x;
    var dragRight = currentRect.x + currentRect.w;
    var dragCenterX = currentRect.x + currentRect.w / 2;
    var dragTop = currentRect.y;
    var dragBottom = currentRect.y + currentRect.h;
    var dragCenterY = currentRect.y + currentRect.h / 2;

    // Canvas edges (0, 50, 100)
    var xEdges = [0, 50, 100];
    var yEdges = [0, 50, 100];

    scene.widgets.forEach(function (w) {
      if (w.id === draggingWidgetId) return;
      xEdges.push(w.rect.x, w.rect.x + w.rect.w, w.rect.x + w.rect.w / 2);
      yEdges.push(w.rect.y, w.rect.y + w.rect.h, w.rect.y + w.rect.h / 2);
    });

    // Check X snaps
    [dragLeft, dragRight, dragCenterX].forEach(function (dragEdge) {
      xEdges.forEach(function (edge) {
        if (Math.abs(dragEdge - edge) < SNAP_THRESHOLD) {
          if (snapX === null || Math.abs(dragEdge - edge) < Math.abs(snapX.offset)) {
            snapX = { edge: edge, offset: dragEdge - edge, dragEdge: dragEdge };
          }
          guides.push({ axis: 'x', position: edge });
        }
      });
    });

    // Check Y snaps
    [dragTop, dragBottom, dragCenterY].forEach(function (dragEdge) {
      yEdges.forEach(function (edge) {
        if (Math.abs(dragEdge - edge) < SNAP_THRESHOLD) {
          if (snapY === null || Math.abs(dragEdge - edge) < Math.abs(snapY.offset)) {
            snapY = { edge: edge, offset: dragEdge - edge, dragEdge: dragEdge };
          }
          guides.push({ axis: 'y', position: edge });
        }
      });
    });

    return { snapX: snapX, snapY: snapY, guides: guides };
  }

  // ── Keyboard Bindings ──────────────────────────────────────

  document.addEventListener('keydown', function (e) {
    if (!window.TSCore || !window.TSCore.state.designerMode) return;
    var tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    var isMac = navigator.platform.indexOf('Mac') !== -1;
    var ctrlKey = isMac ? e.metaKey : e.ctrlKey;

    if (ctrlKey && e.key === 'c') {
      copySelected();
    } else if (ctrlKey && e.key === 'v') {
      paste();
    } else if (ctrlKey && e.key === 'd') {
      e.preventDefault();
      duplicateSelected();
    }
  });

  // ── Render Alignment Toolbar ───────────────────────────────

  function renderToolbar(container) {
    var html = '<div class="ds-align-toolbar">';
    html += '<button class="ds-align-tool" data-action="alignLeft" title="Align Left">&#9664;|</button>';
    html += '<button class="ds-align-tool" data-action="alignCenterH" title="Align Center H">|&#9644;|</button>';
    html += '<button class="ds-align-tool" data-action="alignRight" title="Align Right">|&#9654;</button>';
    html += '<span class="ds-toolbar-sep-small"></span>';
    html += '<button class="ds-align-tool" data-action="alignTop" title="Align Top">&#9650;_</button>';
    html += '<button class="ds-align-tool" data-action="alignCenterV" title="Align Center V">_&#9644;_</button>';
    html += '<button class="ds-align-tool" data-action="alignBottom" title="Align Bottom">_&#9660;</button>';
    html += '<span class="ds-toolbar-sep-small"></span>';
    html += '<button class="ds-align-tool" data-action="distributeH" title="Distribute H">&#9700;&#9700;&#9700;</button>';
    html += '<button class="ds-align-tool" data-action="distributeV" title="Distribute V">&#9701;&#9701;&#9701;</button>';
    html += '</div>';

    container.innerHTML = html;

    var btns = container.querySelectorAll('.ds-align-tool');
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener('click', function () {
        var action = this.dataset.action;
        if (actions[action]) actions[action]();
      });
    }
  }

  var actions = {
    alignLeft: alignLeft,
    alignRight: alignRight,
    alignCenterH: alignCenterH,
    alignTop: alignTop,
    alignBottom: alignBottom,
    alignCenterV: alignCenterV,
    distributeH: distributeH,
    distributeV: distributeV
  };

  // ── Helpers ────────────────────────────────────────────────

  function getKnot() {
    return window.designerPanel && window.designerPanel._currentKnot;
  }

  // ── Public API ─────────────────────────────────────────────

  window.designerAlignment = {
    alignLeft: alignLeft,
    alignRight: alignRight,
    alignCenterH: alignCenterH,
    alignTop: alignTop,
    alignBottom: alignBottom,
    alignCenterV: alignCenterV,
    distributeH: distributeH,
    distributeV: distributeV,
    copySelected: copySelected,
    paste: paste,
    duplicateSelected: duplicateSelected,
    getSnapGuides: getSnapGuides,
    renderToolbar: renderToolbar
  };

  console.log('[TellStory] designer-alignment.js loaded');
})();
