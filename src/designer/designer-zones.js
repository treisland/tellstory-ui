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

    // Prevent circular nesting — check if zoneId is a descendant of widgetId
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
    // Walk up from candidateId — if we reach ancestorId, it's a descendant
    var visited = {};
    var current = candidateId;
    while (current) {
      if (current === ancestorId) return true;
      if (visited[current]) return false; // cycle guard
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
    // Iterate back-to-front (highest z-index last in DOM)
    for (var i = zones.length - 1; i >= 0; i--) {
      var rect = zones[i].getBoundingClientRect();
      if (clientX >= rect.left && clientX <= rect.right &&
          clientY >= rect.top && clientY <= rect.bottom) {
        return zones[i].dataset.widgetId || null;
      }
    }
    return null;
  }

  // ── Zone Rendering ─────────────────────────────────────────

  function renderZoneWidget(el, widget, content, allWidgets) {
    var layout = widget.layout || { direction: 'column', gap: 2, align: 'stretch' };

    // Zone label (edit mode only — CSS handles visibility)
    el.setAttribute('data-zone-name', widget.name || 'Zone');

    // Inner flex container
    var inner = document.createElement('div');
    inner.className = 'ds-zone-inner';
    inner.style.display = 'flex';
    inner.style.flexDirection = layout.direction === 'row' ? 'row' : (layout.direction === 'grid' ? 'row' : 'column');
    inner.style.gap = (layout.gap || 0) + '%';
    inner.style.alignItems = layout.align || 'stretch';
    inner.style.width = '100%';
    inner.style.height = '100%';

    if (layout.wrap || layout.direction === 'grid') {
      inner.style.flexWrap = 'wrap';
    }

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

    // Children count
    var children = window.designerData.getChildrenOf(knotName, widget.id);
    html += '<div class="ds-prop-row"><label class="ds-prop-label">Children</label>';
    html += '<span class="ds-prop-value">' + children.length + ' widget' + (children.length !== 1 ? 's' : '') + '</span></div>';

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
        window.designerData.updateWidget(knotName, widget.id, { layout: l });
        if (window.designerPanel) window.designerPanel.refreshPreview();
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
  }

  // ── Public API ─────────────────────────────────────────────

  window.designerZones = {
    reparentWidget: reparentWidget,
    detachWidget: detachWidget,
    reorderInZone: reorderInZone,
    findZoneAtPoint: findZoneAtPoint,
    renderZoneWidget: renderZoneWidget,
    renderZonePropertyPanel: renderZonePropertyPanel
  };

  console.log('[TellStory] designer-zones.js loaded');
})();
