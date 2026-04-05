/* ============================================================
   TellStory Designer — Comic Panel & Speech Bubble System
   Functional panel grids, speech bubbles with tails.
   Exposes: window.designerComic
   ============================================================ */
(function () {
  'use strict';

  var PANEL_LAYOUTS = [
    { id: '1x1', label: 'Full Page', cols: 1, rows: 1 },
    { id: '1x2', label: 'Two Rows', cols: 1, rows: 2 },
    { id: '2x1', label: 'Two Columns', cols: 2, rows: 1 },
    { id: '2x2', label: '2×2 Grid', cols: 2, rows: 2 },
    { id: '3x1', label: 'Three Columns', cols: 3, rows: 1 },
    { id: '1x3', label: 'Three Rows', cols: 1, rows: 3 },
    { id: '3x2', label: '3×2 Grid', cols: 3, rows: 2 },
    { id: '2x3', label: '2×3 Grid', cols: 2, rows: 3 }
  ];

  var TAIL_DIRECTIONS = [
    'bottom-left', 'bottom-center', 'bottom-right',
    'top-left', 'top-center', 'top-right',
    'left-center', 'right-center'
  ];

  var BUBBLE_SHAPES = [
    { id: 'round', label: 'Round', radius: 20 },
    { id: 'rect', label: 'Rectangle', radius: 6 },
    { id: 'thought', label: 'Thought Cloud', radius: 30 },
    { id: 'shout', label: 'Shout / Jagged', radius: 0 }
  ];

  // ── Render Panel Grid ──────────────────────────────────────
  // Makes the panel widget functional with CSS grid

  function renderPanelGrid(panelEl, widget) {
    var props = widget.props || {};
    var cols = props.columns || 2;
    var rows = props.rows || 2;
    var gutter = props.gutterPx || 4;
    var layout = props.gridLayout || null;

    panelEl.style.display = 'grid';
    panelEl.style.gridTemplateColumns = 'repeat(' + cols + ', 1fr)';
    panelEl.style.gridTemplateRows = 'repeat(' + rows + ', 1fr)';
    panelEl.style.gap = gutter + 'px';
    panelEl.style.padding = gutter + 'px';

    // If custom grid layout cells are defined
    if (layout && Array.isArray(layout)) {
      layout.forEach(function (cell, idx) {
        var cellEl = document.createElement('div');
        cellEl.className = 'ds-panel-cell';
        cellEl.dataset.cellIdx = idx;
        if (cell.background) {
          var src = resolveAssetSrc(cell.background);
          if (src) {
            cellEl.style.backgroundImage = 'url(' + src + ')';
            cellEl.style.backgroundSize = 'cover';
            cellEl.style.backgroundPosition = 'center';
          }
        }
        if (cell.colSpan) cellEl.style.gridColumn = 'span ' + cell.colSpan;
        if (cell.rowSpan) cellEl.style.gridRow = 'span ' + cell.rowSpan;
        panelEl.appendChild(cellEl);
      });
    } else {
      // Create empty cells
      for (var i = 0; i < cols * rows; i++) {
        var cellEl = document.createElement('div');
        cellEl.className = 'ds-panel-cell';
        cellEl.dataset.cellIdx = i;
        panelEl.appendChild(cellEl);
      }
    }
  }

  // ── Render Speech Bubble ───────────────────────────────────

  function renderSpeechBubble(el, widget, content) {
    var props = widget.props || {};
    var shape = props.shape || 'round';
    var tailDir = props.tailDirection || 'bottom-left';
    var binding = widget.binding || {};

    // Get text from binding
    var text = '';
    if (content && content.paragraphs) {
      if (binding.paragraphIndex !== undefined) {
        text = content.paragraphs[binding.paragraphIndex] || '';
      } else {
        text = content.paragraphs.join(' ');
      }
    }
    if (!text && props.text) text = props.text;

    // Shape styling
    var shapeConfig = BUBBLE_SHAPES.filter(function (s) { return s.id === shape; })[0] || BUBBLE_SHAPES[0];

    el.classList.add('ds-speech-bubble', 'ds-bubble-' + shape);
    if (shapeConfig.radius) {
      el.style.borderRadius = shapeConfig.radius + 'px';
    }

    // Default bubble styling if not set
    if (!widget.style.backgroundColor) {
      el.style.backgroundColor = 'rgba(255, 255, 255, 0.95)';
    }
    if (!widget.style.color) {
      el.style.color = '#1a1a2e';
    }

    // Text content
    var textEl = document.createElement('div');
    textEl.className = 'ds-bubble-text';
    textEl.textContent = text;
    el.appendChild(textEl);

    // Tail
    if (tailDir !== 'none') {
      var tail = document.createElement('div');
      tail.className = 'ds-bubble-tail ds-tail-' + tailDir;

      if (shape === 'thought') {
        tail.className = 'ds-bubble-tail ds-tail-thought ds-tail-' + tailDir;
      }

      el.appendChild(tail);
    }

    // Speaker name if available
    if (content && content.tagInfo && content.tagInfo.speaker) {
      var nameEl = document.createElement('div');
      nameEl.className = 'ds-bubble-speaker';
      nameEl.textContent = content.tagInfo.speaker;
      el.insertBefore(nameEl, textEl);
    }
  }

  // ── Panel Property Editor ──────────────────────────────────

  function renderPanelEditor(container, widget, knotName, onPropertyChange) {
    var props = widget.props || {};
    var html = '<div class="ds-prop-group"><div class="ds-prop-group-title">Panel Layout</div>';

    // Layout presets
    html += '<div class="ds-panel-layout-grid">';
    PANEL_LAYOUTS.forEach(function (l) {
      var active = (props.columns || 2) === l.cols && (props.rows || 2) === l.rows;
      html += '<button class="ds-panel-layout-btn' + (active ? ' active' : '') + '" data-cols="' + l.cols + '" data-rows="' + l.rows + '" title="' + l.label + '">';
      // Mini grid preview
      for (var r = 0; r < Math.min(l.rows, 3); r++) {
        html += '<div class="ds-panel-layout-row">';
        for (var c = 0; c < Math.min(l.cols, 3); c++) {
          html += '<div class="ds-panel-layout-cell"></div>';
        }
        html += '</div>';
      }
      html += '</button>';
    });
    html += '</div>';

    // Gutter
    html += '<div class="ds-prop-row"><label class="ds-style-label">Gutter</label>';
    html += '<div class="ds-range-control">';
    html += '<input type="range" class="ds-range-input" id="ds-panel-gutter" min="0" max="20" step="1" value="' + (props.gutterPx || 4) + '">';
    html += '<input type="number" class="ds-range-number" id="ds-panel-gutter-num" min="0" max="20" step="1" value="' + (props.gutterPx || 4) + '">';
    html += '<span class="ds-range-unit">px</span>';
    html += '</div></div>';

    html += '</div>';
    container.innerHTML = html;

    // Bind layout preset clicks
    var layoutBtns = container.querySelectorAll('.ds-panel-layout-btn');
    for (var i = 0; i < layoutBtns.length; i++) {
      layoutBtns[i].addEventListener('click', function () {
        var cols = parseInt(this.dataset.cols, 10);
        var rows = parseInt(this.dataset.rows, 10);
        onPropertyChange(widget.id, 'props.columns', cols);
        onPropertyChange(widget.id, 'props.rows', rows);
        for (var j = 0; j < layoutBtns.length; j++) layoutBtns[j].classList.remove('active');
        this.classList.add('active');
        if (window.designerPanel) window.designerPanel.refreshPreview();
      });
    }

    // Gutter
    var gutterSlider = container.querySelector('#ds-panel-gutter');
    var gutterNum = container.querySelector('#ds-panel-gutter-num');
    if (gutterSlider) {
      gutterSlider.addEventListener('input', function () {
        if (gutterNum) gutterNum.value = this.value;
        onPropertyChange(widget.id, 'props.gutterPx', parseInt(this.value, 10));
        if (window.designerPanel) window.designerPanel.refreshPreview();
      });
    }
    if (gutterNum) {
      gutterNum.addEventListener('change', function () {
        if (gutterSlider) gutterSlider.value = this.value;
        onPropertyChange(widget.id, 'props.gutterPx', parseInt(this.value, 10));
        if (window.designerPanel) window.designerPanel.refreshPreview();
      });
    }
  }

  // ── Speech Bubble Property Editor ──────────────────────────

  function renderBubbleEditor(container, widget, knotName, onPropertyChange) {
    var props = widget.props || {};
    var html = '<div class="ds-prop-group"><div class="ds-prop-group-title">Speech Bubble</div>';

    // Shape
    html += '<div class="ds-prop-row"><label class="ds-style-label">Shape</label>';
    html += '<select class="ds-font-select" id="ds-bubble-shape">';
    BUBBLE_SHAPES.forEach(function (s) {
      html += '<option value="' + s.id + '"' + ((props.shape || 'round') === s.id ? ' selected' : '') + '>' + s.label + '</option>';
    });
    html += '</select></div>';

    // Tail direction
    html += '<div class="ds-prop-row"><label class="ds-style-label">Tail</label>';
    html += '<select class="ds-font-select" id="ds-bubble-tail">';
    html += '<option value="none">None</option>';
    TAIL_DIRECTIONS.forEach(function (d) {
      html += '<option value="' + d + '"' + ((props.tailDirection || 'bottom-left') === d ? ' selected' : '') + '>' + d + '</option>';
    });
    html += '</select></div>';

    // Paragraph binding
    html += '<div class="ds-prop-row"><label class="ds-style-label">Paragraph #</label>';
    html += '<input type="number" class="ds-number-input" id="ds-bubble-para" value="' + (widget.binding && widget.binding.paragraphIndex !== undefined ? widget.binding.paragraphIndex : 0) + '" min="0"></div>';

    html += '</div>';
    container.innerHTML = html;

    // Bind events
    var shapeSelect = container.querySelector('#ds-bubble-shape');
    if (shapeSelect) {
      shapeSelect.addEventListener('change', function () {
        onPropertyChange(widget.id, 'props.shape', this.value);
        if (window.designerPanel) window.designerPanel.refreshPreview();
      });
    }

    var tailSelect = container.querySelector('#ds-bubble-tail');
    if (tailSelect) {
      tailSelect.addEventListener('change', function () {
        onPropertyChange(widget.id, 'props.tailDirection', this.value);
        if (window.designerPanel) window.designerPanel.refreshPreview();
      });
    }

    var paraInput = container.querySelector('#ds-bubble-para');
    if (paraInput) {
      paraInput.addEventListener('change', function () {
        onPropertyChange(widget.id, 'binding.paragraphIndex', parseInt(this.value, 10) || 0);
        if (window.designerPanel) window.designerPanel.refreshPreview();
      });
    }
  }

  // ── Helpers ────────────────────────────────────────────────

  function resolveAssetSrc(ref) {
    if (window.designerAssets && window.designerAssets.resolveAssetSrc) {
      return window.designerAssets.resolveAssetSrc(ref);
    }
    return ref || '';
  }

  // ── Public API ─────────────────────────────────────────────

  window.designerComic = {
    renderPanelGrid: renderPanelGrid,
    renderSpeechBubble: renderSpeechBubble,
    renderPanelEditor: renderPanelEditor,
    renderBubbleEditor: renderBubbleEditor,
    PANEL_LAYOUTS: PANEL_LAYOUTS,
    TAIL_DIRECTIONS: TAIL_DIRECTIONS,
    BUBBLE_SHAPES: BUBBLE_SHAPES
  };

  console.log('[TellStory] designer-comic.js loaded');
})();
