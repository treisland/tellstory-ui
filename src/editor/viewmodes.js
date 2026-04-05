/* ============================================================
   TellStory View Modes — Standard, Zen, Fullscreen, Reading
   Extracted from editor.js monolith.
   ============================================================ */
(function () {
  'use strict';

  var state = window.TSCore.state;
  var escapeHtml = window.TSCore.escapeHtml;
  var getTypeDisplayName = window.TSCore.getTypeDisplayName;
  var getKnotMeta = window.TSCore.getKnotMeta;
  var currentViewMode = 'standard';

  // ── Set View Mode ────────────────────────────────────────

  function setViewMode(mode) {
    exitViewMode(currentViewMode);
    currentViewMode = mode;
    enterViewMode(mode);

    var sel = document.getElementById('view-mode-select');
    if (sel) sel.value = mode;
  }

  function exitViewMode(mode) {
    document.body.classList.remove('mode-zen', 'mode-fullscreen', 'mode-reading', 'fullscreen-graph');
    var zenBar = document.getElementById('zen-bar');
    var fsToolbar = document.getElementById('fs-toolbar');
    var readingFs = document.getElementById('reading-fullscreen');
    if (zenBar) zenBar.hidden = true;
    if (fsToolbar) fsToolbar.hidden = true;
    if (readingFs) readingFs.hidden = true;
    var old = document.getElementById('fullscreen-exit');
    if (old) old.remove();
  }

  function enterViewMode(mode) {
    if (mode === 'zen') {
      document.body.classList.add('mode-zen');
      updateZenBar();
      var zenBar = document.getElementById('zen-bar');
      if (zenBar) zenBar.hidden = false;
    } else if (mode === 'fullscreen') {
      document.body.classList.add('mode-fullscreen', 'fullscreen-graph');
      var fsToolbar = document.getElementById('fs-toolbar');
      if (fsToolbar) fsToolbar.hidden = false;
    } else if (mode === 'reading') {
      document.body.classList.add('mode-reading');
      var readingFs = document.getElementById('reading-fullscreen');
      if (readingFs) {
        readingFs.hidden = false;
        renderReadingFullscreen();
      }
    }

    var graphCy = window.storyGraph && window.storyGraph.getCy();
    if (graphCy) setTimeout(function () { graphCy.resize(); graphCy.fit(undefined, 40); }, 150);
  }

  function updateZenBar() {
    var fnEl = document.getElementById('zen-filename');
    var wcEl = document.getElementById('zen-wordcount');
    var kcEl = document.getElementById('zen-knotcount');
    if (fnEl) fnEl.textContent = state.fileName || 'Untitled';
    if (state.parsedData && state.parsedData.metadata) {
      if (wcEl) wcEl.textContent = (state.parsedData.metadata.totalWords || 0) + ' words';
      if (kcEl) kcEl.textContent = (state.parsedData.metadata.totalKnots || 0) + ' scenes';
    }
  }

  // ── Reading Fullscreen ───────────────────────────────────

  function renderReadingFullscreen() {
    var content = document.getElementById('reading-fs-content');
    var titleEl = document.getElementById('reading-fs-title');
    if (!content) return;
    if (titleEl) titleEl.textContent = state.fileName || 'Story';

    if (!state.parsedData || !state.parsedData.knots) {
      content.innerHTML = '<p class="reading-fs-empty">Load a story first.</p>';
      return;
    }

    var knots = state.parsedData.knots;
    var startKnot = state.parsedData.startKnot || 'start';
    var visited = {};
    var ordered = [];
    var queue = [startKnot];
    visited[startKnot] = true;

    while (queue.length > 0) {
      var current = queue.shift();
      if (!knots[current]) continue;
      ordered.push(current);
      var k = knots[current];
      (k.choices || []).forEach(function (c) {
        if (c.target && !visited[c.target]) { visited[c.target] = true; queue.push(c.target); }
      });
      (k.diverts || []).forEach(function (d) {
        if (!visited[d]) { visited[d] = true; queue.push(d); }
      });
    }
    Object.keys(knots).forEach(function (name) {
      if (!visited[name]) ordered.push(name);
    });

    var html = '';
    ordered.forEach(function (name) {
      var k = knots[name];
      var type = k.type || 'utility';
      var displayName = getKnotMeta(k, 'DISPLAY_NAME');
      var narrativeContent = Array.isArray(k.content) ? k.content.join('\n') : (k.content || '');
      var cleanLines = narrativeContent.split('\n').filter(function (line) {
        var t = line.trim();
        return t && !t.match(/^#\s/) && !t.match(/^~\s/) && !t.match(/^[\*\+]\s/) && !t.match(/^->\s/) && !t.match(/^\/\//);
      });

      html += '<div class="rfs-scene" id="rfs-' + escapeHtml(name) + '" data-knot="' + escapeHtml(name) + '">';
      html += '<h2 class="rfs-title">' +
        '<span class="type-badge type-' + type + '" style="font-size:10px;margin-right:8px">' + escapeHtml(getTypeDisplayName(type)) + '</span>' +
        escapeHtml(displayName || name) + '</h2>';

      if (cleanLines.length > 0) {
        html += '<div class="rfs-text">' + escapeHtml(cleanLines.join('\n')) + '</div>';
      }

      var choices = k.choices || [];
      if (choices.length > 0) {
        html += '<ul class="rfs-choices">';
        choices.forEach(function (c) {
          html += '<li class="rfs-choice">' + escapeHtml(c.text || '(unnamed)');
          if (c.target) html += ' <a class="rfs-target" href="#rfs-' + escapeHtml(c.target) + '" data-knot="' + escapeHtml(c.target) + '">&rarr; ' + escapeHtml(c.target) + '</a>';
          if (c.condition) html += ' <span class="rfs-cond">[if ' + escapeHtml(c.condition) + ']</span>';
          html += '</li>';
        });
        html += '</ul>';
      }
      html += '</div>';
    });

    content.innerHTML = html;

    content.querySelectorAll('.rfs-title').forEach(function (el) {
      el.style.cursor = 'pointer';
      el.addEventListener('click', function () {
        var kn = el.parentElement.getAttribute('data-knot');
        if (kn) {
          setViewMode('standard');
          if (window.editor) window.editor.selectKnot(kn);
        }
      });
    });

    content.querySelectorAll('.rfs-target').forEach(function (el) {
      el.addEventListener('click', function (e) {
        e.preventDefault();
        var targetKnot = el.getAttribute('data-knot');
        var targetEl = document.getElementById('rfs-' + targetKnot);
        if (targetEl) {
          targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
          targetEl.classList.add('rfs-highlight');
          setTimeout(function () { targetEl.classList.remove('rfs-highlight'); }, 1500);
        }
      });
    });
  }

  // ── Reading View (modal) ─────────────────────────────────

  function showReadingView() {
    var modal = document.getElementById('reading-modal');
    var content = document.getElementById('reading-content');
    if (!modal || !content) return;

    if (!state.parsedData || !state.parsedData.knots) {
      content.innerHTML = '<p style="color:var(--text-muted)">Load a story first.</p>';
      modal.hidden = false;
      return;
    }

    var knots = state.parsedData.knots;
    var startKnot = state.parsedData.startKnot || 'start';
    var visited = {};
    var ordered = [];
    var queue = [startKnot];
    visited[startKnot] = true;

    while (queue.length > 0) {
      var current = queue.shift();
      if (!knots[current]) continue;
      ordered.push(current);
      var k = knots[current];
      (k.choices || []).forEach(function (c) {
        if (c.target && !visited[c.target]) { visited[c.target] = true; queue.push(c.target); }
      });
      (k.diverts || []).forEach(function (d) {
        if (!visited[d]) { visited[d] = true; queue.push(d); }
      });
    }
    Object.keys(knots).forEach(function (name) {
      if (!visited[name]) ordered.push(name);
    });

    var html = '';
    ordered.forEach(function (name) {
      var k = knots[name];
      var type = k.type || 'utility';
      var displayName = getKnotMeta(k, 'DISPLAY_NAME');
      var narrativeContent = Array.isArray(k.content) ? k.content.join('\n') : (k.content || '');
      var cleanLines = narrativeContent.split('\n').filter(function (line) {
        var t = line.trim();
        return t && !t.match(/^#\s/) && !t.match(/^~\s/) && !t.match(/^[\*\+]\s/) && !t.match(/^->\s/) && !t.match(/^\/\//);
      });

      html += '<div class="reading-scene" data-knot="' + escapeHtml(name) + '">';
      html += '<h3 class="reading-scene-title">';
      html += '<span class="type-badge type-' + type + '" style="font-size:10px;margin-right:6px">' + escapeHtml(getTypeDisplayName(type)) + '</span>';
      html += escapeHtml(displayName || name) + '</h3>';

      if (cleanLines.length > 0) {
        html += '<div class="reading-scene-text">' + escapeHtml(cleanLines.join('\n')) + '</div>';
      }

      var choices = k.choices || [];
      if (choices.length > 0) {
        html += '<div class="reading-choices">';
        choices.forEach(function (c) {
          html += '<div class="reading-choice">&rarr; ' + escapeHtml(c.text || '(unnamed)');
          if (c.target) html += ' <span class="reading-choice-target">(' + escapeHtml(c.target) + ')</span>';
          if (c.condition) html += ' <span class="reading-choice-cond">if: ' + escapeHtml(c.condition) + '</span>';
          html += '</div>';
        });
        html += '</div>';
      }
      html += '</div>';
    });

    content.innerHTML = html;

    content.querySelectorAll('.reading-scene').forEach(function (scene) {
      scene.querySelector('.reading-scene-title').addEventListener('click', function () {
        var kn = scene.getAttribute('data-knot');
        if (kn) {
          modal.hidden = true;
          if (window.editor) window.editor.selectKnot(kn);
        }
      });
    });

    modal.hidden = false;
  }

  // ── Init ─────────────────────────────────────────────────

  function init() {
    // View mode dropdown
    var viewSelect = document.getElementById('view-mode-select');
    if (viewSelect) viewSelect.addEventListener('change', function () { setViewMode(viewSelect.value); });

    // Zen exit
    var zenExit = document.getElementById('zen-exit');
    if (zenExit) zenExit.addEventListener('click', function () { setViewMode('standard'); });

    // Fullscreen toolbar
    var fsExit = document.getElementById('fs-exit');
    if (fsExit) fsExit.addEventListener('click', function () { setViewMode('standard'); });

    var fsLayoutSelect = document.getElementById('fs-layout-select');
    if (fsLayoutSelect) fsLayoutSelect.addEventListener('change', function () {
      if (window.storyGraph) window.storyGraph.setLayout(fsLayoutSelect.value);
    });

    var fsZoomIn = document.getElementById('fs-zoom-in');
    if (fsZoomIn) fsZoomIn.addEventListener('click', function () {
      var cy = window.storyGraph && window.storyGraph.getCy();
      if (cy) cy.zoom(cy.zoom() * 1.3);
    });
    var fsZoomOut = document.getElementById('fs-zoom-out');
    if (fsZoomOut) fsZoomOut.addEventListener('click', function () {
      var cy = window.storyGraph && window.storyGraph.getCy();
      if (cy) cy.zoom(cy.zoom() / 1.3);
    });
    var fsZoomFit = document.getElementById('fs-zoom-fit');
    if (fsZoomFit) fsZoomFit.addEventListener('click', function () {
      var cy = window.storyGraph && window.storyGraph.getCy();
      if (cy) cy.fit(undefined, 40);
    });
    var fsExportPng = document.getElementById('fs-export-png');
    if (fsExportPng) fsExportPng.addEventListener('click', function () {
      if (window.storyGraph && window.storyGraph.exportPng) {
        window.storyGraph.exportPng();
        if (window.editor && window.editor.showToast) window.editor.showToast('Graph exported as PNG');
      }
    });

    // Reading mode exit
    var readingExit = document.getElementById('reading-fs-exit');
    if (readingExit) readingExit.addEventListener('click', function () { setViewMode('standard'); });

    // Reading view button
    var readingBtn = document.getElementById('btn-reading-view');
    if (readingBtn) readingBtn.addEventListener('click', showReadingView);
    var readingClose = document.getElementById('reading-close');
    if (readingClose) readingClose.addEventListener('click', function () {
      document.getElementById('reading-modal').hidden = true;
    });

    // Escape exits any non-standard mode
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && currentViewMode !== 'standard') {
        var openModals = document.querySelectorAll('.node-editor-modal:not([hidden]), .confirm-dialog:not([hidden]), .preview-modal:not([hidden])');
        if (openModals.length > 0) return;
        setViewMode('standard');
      }
    });

    // Zen mode keyboard nav
    document.addEventListener('keydown', function (e) {
      if (currentViewMode !== 'zen') return;
      if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;

      var cy = window.storyGraph && window.storyGraph.getCy();
      if (!cy || !state.selectedKnot) return;

      var currentNode = cy.getElementById(state.selectedKnot);
      if (!currentNode || currentNode.empty()) return;

      var targetNode = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        var outEdges = currentNode.outgoers('node');
        if (outEdges.length > 0) targetNode = outEdges[0];
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        var inEdges = currentNode.incomers('node');
        if (inEdges.length > 0) targetNode = inEdges[0];
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (window.editor) window.editor.openNodeEditor(state.selectedKnot);
        return;
      }

      if (targetNode && !targetNode.empty()) {
        e.preventDefault();
        if (window.editor) window.editor.selectKnot(targetNode.id());
        cy.animate({ center: { eles: targetNode }, duration: 200 });
      }
    });
  }

  // Auto-init when loaded (after editor.js has set up DOM)
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // ── Public API ───────────────────────────────────────────

  window.storyViewModes = {
    setViewMode: setViewMode,
    showReadingView: showReadingView
  };

  console.log('[TellStory] viewmodes.js loaded');
})();
