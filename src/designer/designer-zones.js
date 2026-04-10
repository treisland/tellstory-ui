/* ============================================================
   TellStory Designer — Layout Zones (Container Widgets)
   Smart containers with flexbox auto-layout for child widgets.
   Drop widgets into zones for automatic arrangement.
   Exposes: window.designerZones
   ============================================================ */
(function () {
  'use strict';

  // ── Reparent / Detach ──────────────────────────────────────

  function reparentWidget(knotName, widgetId, zoneId, orderIndex) {
    if (!knotName || !widgetId || !zoneId) return;

    var widget = window.designerData.getWidget(knotName, widgetId);
    if (!widget) return;

    // Don't reparent to self
    if (widgetId === zoneId) return;

    // Verify target is a zone
    var target = window.designerData.getWidget(knotName, zoneId);
    if (!target || target.type !== 'zone') return;

    // Prevent circular nesting for zones
    if (widget.type === 'zone' && isDescendantOf(knotName, zoneId, widgetId)) return;

    if (window.designerHistory) {
      window.designerHistory.pushSceneSnapshot(knotName, 'Move widget into zone');
    }

    // Determine order: append to end if not specified
    if (orderIndex === undefined || orderIndex === null) {
      var siblings = window.designerData.getChildrenOf(knotName, zoneId);
      orderIndex = siblings.length;
    }

    window.designerData.updateWidget(knotName, widgetId, {
      parentId: zoneId,
      order: orderIndex
    });

    // Renumber siblings to keep order sequential
    renumberChildren(knotName, zoneId);
  }

  function detachWidget(knotName, widgetId, dropRect) {
    if (!knotName || !widgetId) return;

    var widget = window.designerData.getWidget(knotName, widgetId);
    if (!widget || !widget.parentId) return;

    var oldParentId = widget.parentId;

    if (window.designerHistory) {
      window.designerHistory.pushSceneSnapshot(knotName, 'Detach widget from zone');
    }

    var update = { parentId: null, order: 0 };
    if (dropRect) {
      update.rect = dropRect;
    }
    window.designerData.updateWidget(knotName, widgetId, update);

    // Renumber remaining children in the old zone
    renumberChildren(knotName, oldParentId);
  }

  function reorderInZone(knotName, widgetId, newOrder) {
    if (!knotName || !widgetId) return;

    var widget = window.designerData.getWidget(knotName, widgetId);
    if (!widget || !widget.parentId) return;

    if (window.designerHistory) {
      window.designerHistory.pushSceneSnapshot(knotName, 'Reorder in zone');
    }
    window.designerData.updateWidget(knotName, widgetId, { order: newOrder });
    renumberChildren(knotName, widget.parentId);
  }

  function renumberChildren(knotName, zoneId) {
    var children = window.designerData.getChildrenOf(knotName, zoneId);
    for (var i = 0; i < children.length; i++) {
      if (children[i].order !== i) {
        children[i].order = i;
      }
    }
  }

  // ── Ancestry Check (prevent circular nesting) ──────────────

  function isDescendantOf(knotName, candidateId, ancestorId) {
    var visited = {};
    var current = candidateId;
    while (current) {
      if (current === ancestorId) return true;
      if (visited[current]) return false;
      visited[current] = true;
      var w = window.designerData.getWidget(knotName, current);
      current = w ? w.parentId : null;
    }
    return false;
  }

  // ── Zone Hit Testing ───────────────────────────────────────

  function findZoneAtPoint(clientX, clientY, canvasEl) {
    if (!canvasEl) return null;
    var zones = canvasEl.querySelectorAll('.ds-widget-zone');
    var bestMatch = null;
    var bestArea = Infinity;
    for (var i = 0; i < zones.length; i++) {
      var rect = zones[i].getBoundingClientRect();
      if (clientX >= rect.left && clientX <= rect.right &&
          clientY >= rect.top && clientY <= rect.bottom) {
        // Prefer the smallest zone (innermost child zone)
        var area = rect.width * rect.height;
        if (area < bestArea) {
          bestArea = area;
          bestMatch = zones[i].dataset.widgetId || null;
        }
      }
    }
    return bestMatch;
  }

  // ── Zone Rendering ─────────────────────────────────────────

  function renderZoneWidget(el, widget, content, allWidgets) {
    var layout = widget.layout || { direction: 'column', gap: 2, align: 'stretch' };

    // Zone label (edit mode only — CSS handles visibility)
    el.setAttribute('data-zone-name', widget.name || 'Zone');

    // Inner flex container
    var inner = document.createElement('div');
    inner.className = 'ds-zone-inner';
    if (layout.direction === 'grid') {
      // CSS Grid for grid mode
      var cols = layout.columns || 2;
      inner.style.display = 'grid';
      inner.style.gridTemplateColumns = 'repeat(' + cols + ', 1fr)';
      inner.style.gap = (layout.gap || 0) + '%';
      inner.style.alignItems = layout.align || 'stretch';
    } else {
      inner.style.display = 'flex';
      inner.style.flexDirection = layout.direction === 'row' ? 'row' : 'column';
      inner.style.gap = (layout.gap || 0) + '%';
      inner.style.alignItems = layout.align || 'stretch';
    }
    inner.style.width = '100%';
    inner.style.height = '100%';

    // Get children sorted by order
    var children = [];
    if (allWidgets) {
      for (var i = 0; i < allWidgets.length; i++) {
        if (allWidgets[i].parentId === widget.id) {
          children.push(allWidgets[i]);
        }
      }
      children.sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
    }

    // Render children into the flex container
    if (children.length > 0 && window.designerRenderer) {
      for (var c = 0; c < children.length; c++) {
        var childEl = window.designerRenderer.renderWidgetInZone(children[c], content, inner, layout);
        if (childEl) inner.appendChild(childEl);
      }
    }

    el.appendChild(inner);
  }

  // ── Zone Property Panel ────────────────────────────────────

  function renderZonePropertyPanel(container, widget, knotName, onPropertyChange) {
    var layout = widget.layout || {};
    var html = '<div class="ds-prop-group"><div class="ds-prop-group-title">Zone Layout</div>';

    // Name
    html += '<div class="ds-prop-row"><label class="ds-prop-label">Name</label>';
    html += '<input class="ds-prop-input" type="text" id="ds-zone-name" value="' + TSCore.escapeHtml(widget.name || 'Zone') + '"></div>';

    // Direction
    html += '<div class="ds-prop-row"><label class="ds-prop-label">Direction</label>';
    html += '<select class="ds-prop-input" id="ds-zone-direction">';
    var dirs = [
      { id: 'column', name: 'Column (stack)' },
      { id: 'row', name: 'Row (side by side)' },
      { id: 'grid', name: 'Grid (wrap)' }
    ];
    dirs.forEach(function (d) {
      html += '<option value="' + d.id + '"' + (layout.direction === d.id ? ' selected' : '') + '>' + d.name + '</option>';
    });
    html += '</select></div>';

    // Gap
    html += '<div class="ds-prop-row"><label class="ds-prop-label">Gap (%)</label>';
    html += '<input class="ds-prop-input" type="number" id="ds-zone-gap" value="' + (layout.gap || 0) + '" min="0" max="10" step="0.5"></div>';

    // Alignment
    html += '<div class="ds-prop-row"><label class="ds-prop-label">Align</label>';
    html += '<select class="ds-prop-input" id="ds-zone-align">';
    var aligns = ['stretch', 'flex-start', 'flex-end', 'center'];
    aligns.forEach(function (a) {
      html += '<option value="' + a + '"' + (layout.align === a ? ' selected' : '') + '>' + a + '</option>';
    });
    html += '</select></div>';

    // Grid columns (visible for grid direction)
    if (layout.direction === 'grid') {
      html += '<div class="ds-prop-row"><label class="ds-prop-label">Columns</label>';
      html += '<input class="ds-prop-input" type="number" id="ds-zone-cols" value="' + (layout.columns || 2) + '" min="1" max="6" step="1"></div>';
    }

    // Children count
    var children = window.designerData.getChildrenOf(knotName, widget.id);
    html += '<div class="ds-prop-row"><label class="ds-prop-label">Children</label>';
    html += '<span class="ds-prop-value">' + children.length + ' widget' + (children.length !== 1 ? 's' : '') + '</span></div>';

    html += '</div>';

    // Size presets
    html += '<div class="ds-prop-group"><div class="ds-prop-group-title">Size Presets</div>';
    html += '<div class="ds-zone-size-presets">';
    var presets = [
      { id: 'full', name: 'Full Canvas', rect: { x: 0, y: 0, w: 100, h: 100 } },
      { id: 'top', name: 'Top Half', rect: { x: 0, y: 0, w: 100, h: 50 } },
      { id: 'bottom', name: 'Bottom Half', rect: { x: 0, y: 50, w: 100, h: 50 } },
      { id: 'left', name: 'Left Half', rect: { x: 0, y: 0, w: 50, h: 100 } },
      { id: 'right', name: 'Right Half', rect: { x: 50, y: 0, w: 50, h: 100 } },
      { id: 'center', name: 'Center', rect: { x: 10, y: 10, w: 80, h: 80 } }
    ];
    presets.forEach(function (p) {
      html += '<button class="ds-zone-size-btn" data-preset="' + p.id + '" title="' + p.name + '">' + p.name + '</button>';
    });
    html += '</div></div>';

    // Zone layout (replaces children with a predefined arrangement)
    html += '<div class="ds-prop-group"><div class="ds-prop-group-title">Zone Layout</div>';
    html += '<div class="ds-zone-size-presets">';
    var layouts = [
      { id: 'single', name: 'Single' },
      { id: 'split-h', name: '2 Columns' },
      { id: 'split-v', name: '2 Rows' },
      { id: 'grid-2x2', name: '2×2 Grid' },
      { id: 'grid-3col', name: '3 Columns' },
      { id: 'hero-2', name: 'Hero + 2' },
      { id: 'hero-3', name: 'Hero + 3' },
      { id: 'sidebar', name: 'Sidebar' },
      { id: 'filmstrip', name: 'Filmstrip' },
      { id: 'portrait-row', name: 'Portraits' }
    ];

    // Highlight current layout if set
    var currentLayout = widget.layout && widget.layout.appliedLayout || '';
    layouts.forEach(function (l) {
      var active = currentLayout === l.id ? ' active' : '';
      html += '<button class="ds-zone-layout-btn' + active + '" data-layout="' + l.id + '" title="' + l.name + '">' + l.name + '</button>';
    });
    html += '</div>';

    // Additive split
    html += '<div style="margin-top:6px"><button class="btn btn-small" id="ds-zone-split-btn" title="Add a child zone">+ Add Child Zone</button></div>';
    html += '</div>';

    container.innerHTML = html;

    // Bind events
    var nameInput = container.querySelector('#ds-zone-name');
    if (nameInput) {
      nameInput.addEventListener('change', function () {
        window.designerData.updateWidget(knotName, widget.id, { name: this.value });
        if (window.designerPanel) window.designerPanel.refreshPreview();
      });
    }

    var dirSelect = container.querySelector('#ds-zone-direction');
    if (dirSelect) {
      dirSelect.addEventListener('change', function () {
        var l = widget.layout || {};
        l.direction = this.value;
        if (this.value === 'grid' && !l.columns) l.columns = 2;
        window.designerData.updateWidget(knotName, widget.id, { layout: l });
        if (window.designerPanel) {
          window.designerPanel.refreshPreview();
          window.designerPanel.selectWidget(widget.id); // re-render panel to show/hide columns
        }
      });
    }

    var gapInput = container.querySelector('#ds-zone-gap');
    if (gapInput) {
      gapInput.addEventListener('change', function () {
        var l = widget.layout || {};
        l.gap = parseFloat(this.value) || 0;
        window.designerData.updateWidget(knotName, widget.id, { layout: l });
        if (window.designerPanel) window.designerPanel.refreshPreview();
      });
    }

    var alignSelect = container.querySelector('#ds-zone-align');
    if (alignSelect) {
      alignSelect.addEventListener('change', function () {
        var l = widget.layout || {};
        l.align = this.value;
        window.designerData.updateWidget(knotName, widget.id, { layout: l });
        if (window.designerPanel) window.designerPanel.refreshPreview();
      });
    }

    var colsInput = container.querySelector('#ds-zone-cols');
    if (colsInput) {
      colsInput.addEventListener('change', function () {
        var l = widget.layout || {};
        l.columns = parseInt(this.value, 10) || 2;
        window.designerData.updateWidget(knotName, widget.id, { layout: l });
        if (window.designerPanel) window.designerPanel.refreshPreview();
      });
    }

    // Size preset buttons
    var presetBtns = container.querySelectorAll('.ds-zone-size-btn');
    var presetMap = {
      'full': { x: 0, y: 0, w: 100, h: 100 },
      'top': { x: 0, y: 0, w: 100, h: 50 },
      'bottom': { x: 0, y: 50, w: 100, h: 50 },
      'left': { x: 0, y: 0, w: 50, h: 100 },
      'right': { x: 50, y: 0, w: 50, h: 100 },
      'center': { x: 10, y: 10, w: 80, h: 80 }
    };
    for (var pi = 0; pi < presetBtns.length; pi++) {
      presetBtns[pi].addEventListener('click', function () {
        var r = presetMap[this.dataset.preset];
        if (!r) return;
        window.designerData.updateWidget(knotName, widget.id, { rect: r });
        if (window.designerPanel) {
          window.designerPanel.refreshPreview();
          window.designerPanel.selectWidget(widget.id);
        }
      });
    }

    // Layout buttons (replaces children)
    var layoutBtns = container.querySelectorAll('.ds-zone-layout-btn');
    for (var li = 0; li < layoutBtns.length; li++) {
      layoutBtns[li].addEventListener('click', function () {
        applyZoneLayout(knotName, widget.id, this.dataset.layout);
      });
    }

    // Split button (additive)
    var splitBtn = container.querySelector('#ds-zone-split-btn');
    if (splitBtn) {
      splitBtn.addEventListener('click', function () {
        splitZone(knotName, widget.id, widget.layout && widget.layout.direction || 'column');
      });
    }
  }

  // ── Zone Layout (replaces children with predefined arrangement) ──

  function applyZoneLayout(knotName, zoneId, layoutId) {
    if (!knotName || !zoneId || !window.designerStyleDoc) return;

    var layout = window.designerStyleDoc.getFrameLayout(layoutId);
    if (!layout) return;

    if (window.designerHistory) {
      window.designerHistory.pushSceneSnapshot(knotName, 'Zone layout: ' + layout.name);
    }

    // Collect existing children before removing old layout
    var scene = window.designerData.getScene(knotName);
    var preserved = []; // content widgets to redistribute
    if (scene && scene.widgets) {
      // BFS to find all descendant zones and rescue all non-zone descendants
      var toRemove = [];
      var queue = [zoneId];
      while (queue.length) {
        var pid = queue.shift();
        for (var r = 0; r < scene.widgets.length; r++) {
          var w = scene.widgets[r];
          if (w.parentId === pid) {
            if (w.type === 'zone') {
              toRemove.push(w.id);
              queue.push(w.id); // recurse into nested zones
            } else if (pid !== zoneId) {
              // Non-zone child of a sub-zone — rescue it
              preserved.push(w);
            }
          }
        }
      }
      // Direct non-zone children of the target zone
      for (var dc = 0; dc < scene.widgets.length; dc++) {
        if (scene.widgets[dc].parentId === zoneId && scene.widgets[dc].type !== 'zone') {
          preserved.push(scene.widgets[dc]);
        }
      }
      // Clear parentId on preserved widgets temporarily
      for (var o = 0; o < preserved.length; o++) {
        window.designerData.updateWidget(knotName, preserved[o].id, { parentId: null });
      }
      for (var d = 0; d < toRemove.length; d++) {
        window.designerData.removeWidget(knotName, toRemove[d]);
      }
    }

    // Create child zones from layout rects
    var rects = layout.frames();
    var newZoneIds = [];
    for (var i = 0; i < rects.length; i++) {
      var fr = rects[i];
      var child = window.designerData.createZone({
        rect: { x: fr.x, y: fr.y, w: fr.w, h: fr.h },
        name: layout.name + ' ' + (i + 1),
        layout: { direction: 'column', gap: 1, align: 'stretch' }
      });
      child.parentId = zoneId;
      child.order = i;
      if (fr.maskShape) {
        child.style = child.style || {};
        child.style.borderRadius = fr.maskShape === 'circle' ? 999 : 0;
      }
      window.designerData.addWidget(knotName, child);
      newZoneIds.push(child.id);
    }

    // Set parent layout direction based on pattern
    var parentZone = window.designerData.getWidget(knotName, zoneId);
    if (parentZone) {
      var hasWideTop = rects.length > 1 && rects[0].w > 80;
      var allSameH = rects.every(function (r) { return Math.abs(r.h - rects[0].h) < 5; });
      parentZone.layout = parentZone.layout || {};
      parentZone.layout.direction = hasWideTop ? 'column' : (allSameH ? 'row' : 'column');
      parentZone.layout.gap = 1.5;
      parentZone.layout.appliedLayout = layoutId;
      window.designerData.updateWidget(knotName, zoneId, { layout: parentZone.layout });
    }

    // Smart redistribution: place preserved widgets into new zones by type
    if (preserved.length > 0 && newZoneIds.length > 0) {
      distributeWidgetsToZones(knotName, preserved, newZoneIds, rects);
    }

    if (window.designerPanel) {
      window.designerPanel.refreshPreview();
      window.designerPanel.selectWidget(zoneId);
    }
    if (window.editor && window.editor.showToast) {
      window.editor.showToast('Layout: ' + layout.name + ' (' + rects.length + ' zones)');
    }
  }

  // ── Smart Widget Distribution ─────────────────────────────
  // Distributes preserved widgets into new zones. Strategy:
  //   1. Position-first: match by spatial overlap with old rect
  //   2. Paragraph-index: map per-paragraph widgets to zones 1:1
  //   3. Size-proportional: prefer zones whose area matches the widget's
  //   4. Type affinity: fallback heuristic for widgets without position

  function distributeWidgetsToZones(knotName, widgets, zoneIds, rects) {
    if (!widgets.length || !zoneIds.length) return;

    // Build zone descriptors
    var zones = [];
    for (var z = 0; z < zoneIds.length; z++) {
      var r = rects[z] || { x: 0, y: 0, w: 100, h: 100 };
      zones.push({
        id: zoneIds[z],
        rect: r,
        area: r.w * r.h,
        centerY: r.y + r.h / 2,
        count: 0
      });
    }

    var assigned = {}; // widgetId → true

    // ── Pass 1: Paragraph-index mapping ──
    // If we have per-paragraph narration/speech-bubble widgets and the zone
    // count matches, map them 1:1 by index order (P0→zone0, P1→zone1...).
    var paraWidgets = widgets.filter(function (w) {
      return (w.type === 'narration' || w.type === 'speech-bubble') &&
             w.binding && w.binding.paragraphIndex !== undefined;
    });
    paraWidgets.sort(function (a, b) {
      return (a.binding.paragraphIndex || 0) - (b.binding.paragraphIndex || 0);
    });

    if (paraWidgets.length > 1 && paraWidgets.length <= zones.length) {
      // 1:1 mapping — each paragraph goes to the corresponding zone
      for (var pi = 0; pi < paraWidgets.length; pi++) {
        doAssign(knotName, paraWidgets[pi], zones[pi], assigned);
      }
    } else if (paraWidgets.length > zones.length && zones.length > 1) {
      // More paragraphs than zones — distribute evenly
      for (var pe = 0; pe < paraWidgets.length; pe++) {
        var targetIdx = Math.min(Math.floor(pe * zones.length / paraWidgets.length), zones.length - 1);
        doAssign(knotName, paraWidgets[pe], zones[targetIdx], assigned);
      }
    }

    // ── Pass 2: Position overlap ──
    // For every unassigned widget with a rect, find the zone with the best
    // spatial overlap. This handles arbitrary layouts because it's purely
    // geometric — no assumptions about what's "top" or "bottom".
    for (var i = 0; i < widgets.length; i++) {
      if (assigned[widgets[i].id]) continue;
      var w = widgets[i];
      if (!w.rect || (!w.rect.w && !w.rect.h)) continue;

      var bestZone = null;
      var bestScore = -1;

      for (var j = 0; j < zones.length; j++) {
        // Primary: overlap area
        var overlap = rectOverlap(w.rect, zones[j].rect);
        // Secondary: size similarity (prefer zones of similar proportions)
        var wArea = (w.rect.w || 1) * (w.rect.h || 1);
        var sizeSim = 1 - Math.abs(wArea - zones[j].area) / Math.max(wArea, zones[j].area, 1);
        // Combined score: overlap dominates, size similarity breaks ties
        var score = overlap * 100 + sizeSim * 10;

        if (score > bestScore) {
          bestScore = score;
          bestZone = zones[j];
        }
      }

      if (bestZone && bestScore > 0) {
        doAssign(knotName, w, bestZone, assigned);
      }
    }

    // ── Pass 3: Type affinity fallback ──
    // Widgets without position data or with zero overlap get assigned by
    // type-to-zone affinity. Sorted zones by centerY (top→bottom).
    var sortedByY = zones.slice().sort(function (a, b) { return a.centerY - b.centerY; });
    var topZone = sortedByY[0];
    var bottomZone = sortedByY[sortedByY.length - 1];
    var byArea = zones.slice().sort(function (a, b) { return b.area - a.area; });
    var largestZone = byArea[0];

    var TYPE_AFFINITY = {
      'narration': 'bottom', 'speech-bubble': 'bottom',
      'choices': 'bottom', 'button': 'bottom', 'hotspot': 'bottom',
      'textbox': 'bottom',
      'sprite': 'top', 'image': 'top', 'frame': 'top',
      'overlay': 'largest', 'letterbox': 'largest'
    };

    for (var t = 0; t < widgets.length; t++) {
      if (assigned[widgets[t].id]) continue;
      var affinity = TYPE_AFFINITY[widgets[t].type] || 'least';
      var target;

      if (affinity === 'bottom') target = bottomZone;
      else if (affinity === 'top') target = topZone;
      else if (affinity === 'largest') target = largestZone;
      else {
        // Least populated
        target = zones.slice().sort(function (a, b) { return a.count - b.count; })[0];
      }

      doAssign(knotName, widgets[t], target || largestZone, assigned);
    }
  }

  function doAssign(knotName, widget, zone, assigned) {
    if (!widget || !zone || assigned[widget.id]) return;
    assigned[widget.id] = true;
    zone.count++;
    window.designerData.updateWidget(knotName, widget.id, { parentId: zone.id });
  }

  function rectOverlap(a, b) {
    var x1 = Math.max(a.x || 0, b.x || 0);
    var y1 = Math.max(a.y || 0, b.y || 0);
    var x2 = Math.min((a.x || 0) + (a.w || 0), (b.x || 0) + (b.w || 0));
    var y2 = Math.min((a.y || 0) + (a.h || 0), (b.y || 0) + (b.h || 0));
    if (x2 <= x1 || y2 <= y1) return 0;
    return (x2 - x1) * (y2 - y1);
  }

  // ── Add Single Child Zone ──────────────────────────────────

  function splitZone(knotName, zoneId, direction) {
    if (!knotName || !zoneId) return;

    if (window.designerHistory) {
      window.designerHistory.pushSceneSnapshot(knotName, 'Add child zone');
    }

    var siblings = window.designerData.getChildrenOf(knotName, zoneId);
    var child = window.designerData.createZone({
      rect: { x: 0, y: 0, w: 100, h: 100 },
      name: 'Zone ' + (siblings.length + 1),
      layout: { direction: 'column', gap: 1, align: 'stretch' }
    });
    child.parentId = zoneId;
    child.order = siblings.length;
    window.designerData.addWidget(knotName, child);

    if (window.designerPanel) {
      window.designerPanel.refreshPreview();
      window.designerPanel.selectWidget(child.id);
    }
  }

  // ── Public API ─────────────────────────────────────────────

  window.designerZones = {
    reparentWidget: reparentWidget,
    applyZoneLayout: applyZoneLayout,
    splitZone: splitZone,
    detachWidget: detachWidget,
    reorderInZone: reorderInZone,
    findZoneAtPoint: findZoneAtPoint,
    renderZoneWidget: renderZoneWidget,
    renderZonePropertyPanel: renderZonePropertyPanel
  };

  console.log('[TellStory] designer-zones.js loaded');
})();
