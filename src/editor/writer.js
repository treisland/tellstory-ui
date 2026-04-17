/* ============================================================
   TellStory — Writer Workspace
   Full Ink source editor with syntax highlighting, TOC sidebar,
   live story preview, and writing stats.
   Exposes: window.writerPanel
   ============================================================ */
(function () {
  'use strict';

  var state = window.TSCore.state;
  var escapeHtml = window.TSCore.escapeHtml;

  // Return '#fff' or '#1a1a2e' based on background luminance
  function contrastTextColor(hex) {
    if (!hex || hex.charAt(0) !== '#') return '#fff';
    var c = hex.replace('#', '');
    if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
    var r = parseInt(c.substring(0, 2), 16);
    var g = parseInt(c.substring(2, 4), 16);
    var b = parseInt(c.substring(4, 6), 16);
    var lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return lum > 0.55 ? '#1a1a2e' : '#fff';
  }

  // ── DOM refs ──────────────────────────────────────────────
  var _textarea = null;
  var _highlight = null;
  var _gutter = null;
  var _editorArea = null;
  var _container = null;
  var _tocList = null;
  var _tocSearch = null;
  var _tocCount = null;
  var _statsEl = null;
  var _previewFrame = null;
  var _previewPanel = null;

  // ── State ─────────────────────────────────────────────────
  var _reprocessTimer = null;
  var _highlightTimer = null;
  var _scrollSpyTimer = null;
  var _focusMode = false;
  var _knotLineIndex = [];   // sorted [{name, line}] for scroll spy
  var _tocFilter = '';
  var _activeKnot = '';      // currently visible knot (scroll spy)
  var _lineHeight = 0;       // computed line height for scroll calculations
  var _suppressLoad = false; // prevent reloading during our own edits
  var _collapsedChapters = {};
  var _wordWrap = false;

  var REPROCESS_DELAY = 500;
  var HIGHLIGHT_DELAY = 80;
  var SCROLL_SPY_DELAY = 100;

  // ── Initialization ────────────────────────────────────────

  function init() {
    _textarea = document.getElementById('writer-textarea');
    _highlight = document.getElementById('writer-highlight');
    _gutter = document.getElementById('writer-gutter');
    _editorArea = document.getElementById('writer-editor-area');
    _container = document.getElementById('writer-container');
    _tocList = document.getElementById('writer-toc-list');
    _tocSearch = document.getElementById('writer-toc-search');
    _tocCount = document.getElementById('writer-toc-count');
    _statsEl = document.getElementById('writer-stats');
    _previewFrame = document.getElementById('writer-preview-frame');
    _previewPanel = document.getElementById('writer-preview-panel');

    if (!_textarea) return;

    bindEditorEvents();
    bindToolbar();
    bindTOCEvents();
    bindKeyboard();
    bindWorkspaceHooks();

    // Listen for story load events
    TSCore.on('story:loaded', function () {
      if (window.workspace && window.workspace.isActive('writer')) {
        loadSource();
      }
    });

    console.log('[TellStory] writer.js initialized');
  }

  // ── Source Loading ────────────────────────────────────────

  function loadSource() {
    if (!_textarea) return;

    // Flush any pending Graph edits
    if (window.editor && window.editor.rebuildSource) {
      window.editor.rebuildSource();
    }

    _textarea.value = state.rawSource || '';
    syncHighlight();
    syncGutter();
    renderTOC();
    updateStats();
    refreshPreview();

    // Compute line height for scroll spy
    requestAnimationFrame(function () {
      if (_textarea && _textarea.value) {
        var lines = _textarea.value.split('\n').length;
        if (lines > 1) {
          _lineHeight = _textarea.scrollHeight / lines;
        } else {
          _lineHeight = 20.8; // fallback: 13px * 1.6
        }
      }
    });
  }

  // ── Syntax Highlighting ───────────────────────────────────
  // Transparent textarea over highlighted <pre> — same regex
  // patterns as editor.js updateSyntaxPreview()

  function syncHighlight() {
    if (!_highlight || !_textarea) return;

    var source = _textarea.value;
    var lines = source.split('\n');
    var html = '';

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var trimmed = line.trim();

      // Comments
      if (trimmed.indexOf('//') === 0) {
        html += '<span class="syntax-comment">' + escapeHtml(line) + '</span>\n';
        continue;
      }
      // VAR / CONST / LIST declarations
      if (/^(VAR|CONST|LIST)\s/.test(trimmed)) {
        html += '<span class="syntax-variable">' + escapeHtml(line) + '</span>\n';
        continue;
      }
      // INCLUDE statements
      if (/^INCLUDE\s/.test(trimmed)) {
        html += '<span class="syntax-tag">' + escapeHtml(line) + '</span>\n';
        continue;
      }
      // Tags
      if (/^#\s/.test(trimmed)) {
        html += '<span class="syntax-tag">' + escapeHtml(line) + '</span>\n';
        continue;
      }
      // Variable assignments
      if (trimmed.indexOf('~') === 0) {
        html += '<span class="syntax-variable">' + escapeHtml(line) + '</span>\n';
        continue;
      }
      // Choices
      if (/^[\*\+]\s/.test(trimmed)) {
        html += '<span class="syntax-choice">' + escapeHtml(line) + '</span>\n';
        continue;
      }
      // Knot headers
      if (/^===.*===$/.test(trimmed)) {
        html += '<span class="syntax-knot-header">' + escapeHtml(line) + '</span>\n';
        continue;
      }
      // Stitch headers
      if (/^=\s+\w+/.test(trimmed)) {
        html += '<span class="syntax-knot-header">' + escapeHtml(line) + '</span>\n';
        continue;
      }
      // Mixed content — highlight diverts and conditionals inline
      var escaped = escapeHtml(line);
      escaped = escaped.replace(/-&gt;\s*\w+/g, function (match) {
        return '<span class="syntax-divert">' + match + '</span>';
      });
      escaped = escaped.replace(/\{[^}]+\}/g, function (match) {
        return '<span class="syntax-conditional">' + match + '</span>';
      });
      html += escaped + '\n';
    }

    _highlight.innerHTML = html;

    // Sync scroll position
    _highlight.scrollTop = _textarea.scrollTop;
    _highlight.scrollLeft = _textarea.scrollLeft;
  }

  // ── Line Number Gutter ────────────────────────────────────

  function syncGutter() {
    if (!_gutter || !_textarea) return;

    var lineCount = _textarea.value.split('\n').length;
    var html = '';
    for (var i = 1; i <= lineCount; i++) {
      html += '<div class="writer-gutter-line" data-line="' + i + '">' + i + '</div>';
    }
    _gutter.innerHTML = html;
    _gutter.scrollTop = _textarea.scrollTop;

    updateGutterErrors();
  }

  function updateGutterErrors() {
    if (!_gutter || !state.validationResults) return;

    // Clear existing error markers
    var existing = _gutter.querySelectorAll('.writer-gutter-error');
    for (var e = 0; e < existing.length; e++) {
      existing[e].classList.remove('writer-gutter-error');
    }

    var errors = (state.validationResults.errors || []).concat(state.validationResults.warnings || []);
    var knots = state.parsedData && state.parsedData.knots;
    if (!knots) return;

    for (var i = 0; i < errors.length; i++) {
      var knotName = errors[i].knot;
      if (knotName && knots[knotName] && knots[knotName].line) {
        var lineNum = knots[knotName].line;
        var lineEl = _gutter.querySelector('[data-line="' + lineNum + '"]');
        if (lineEl) lineEl.classList.add('writer-gutter-error');
      }
    }
  }

  // ── Scroll Sync ───────────────────────────────────────────

  function syncScroll() {
    if (_highlight) {
      _highlight.scrollTop = _textarea.scrollTop;
      _highlight.scrollLeft = _textarea.scrollLeft;
    }
    if (_gutter) {
      _gutter.scrollTop = _textarea.scrollTop;
    }

    // Debounced scroll spy
    if (_scrollSpyTimer) clearTimeout(_scrollSpyTimer);
    _scrollSpyTimer = setTimeout(updateScrollSpy, SCROLL_SPY_DELAY);
  }

  // ── Editor Events ─────────────────────────────────────────

  function bindEditorEvents() {
    if (!_textarea) return;

    _textarea.addEventListener('input', onInput);
    _textarea.addEventListener('scroll', syncScroll);

    // Keep highlight in sync on selection changes (for scroll)
    _textarea.addEventListener('mouseup', function () {
      syncScroll();
    });
  }

  function onInput() {
    // Immediate highlight update (debounced slightly for perf)
    if (_highlightTimer) clearTimeout(_highlightTimer);
    _highlightTimer = setTimeout(function () {
      syncHighlight();
      syncGutter();
    }, HIGHLIGHT_DELAY);

    // Debounced reprocess
    if (_reprocessTimer) clearTimeout(_reprocessTimer);
    _reprocessTimer = setTimeout(reprocess, REPROCESS_DELAY);
  }

  // ── Reprocess ─────────────────────────────────────────────

  function reprocess() {
    if (!_textarea) return;
    _reprocessTimer = null;

    _suppressLoad = true;
    state.rawSource = _textarea.value;

    // Re-parse
    if (typeof window.parseInk === 'function') {
      state.parsedData = window.parseInk(state.rawSource);
    }

    // Re-validate
    if (typeof window.validateStory === 'function') {
      state.validationResults = window.validateStory(state.parsedData);
    }

    // Update output panel
    if (window.refreshOutputProblems) window.refreshOutputProblems();

    // Update gutter errors
    updateGutterErrors();

    // Update TOC and stats
    buildKnotLineIndex();
    renderTOC();
    updateStats();

    // Refresh preview
    refreshPreview();

    // Mark dirty and auto-save
    if (window.editor && window.editor.markDirty) {
      window.editor.markDirty();
    }
    autoSave();

    // Notify other modules
    TSCore.emit('story:edited', state.selectedKnot);

    _suppressLoad = false;
  }

  function autoSave() {
    // Trigger localStorage save
    try {
      if (state.fileName && state.rawSource) {
        localStorage.setItem('tellstory_autosave', state.rawSource);
        localStorage.setItem('tellstory_autosave_name', state.fileName);
      }
    } catch (e) { /* quota exceeded — ignore */ }

    // Trigger cloud auto-save
    if (window.firebaseDB && window.firebaseDB.isAuthenticated()) {
      var metadata = {
        wordCount: (state.parsedData && state.parsedData.metadata) ? state.parsedData.metadata.totalWords : 0,
        knotCount: (state.parsedData && state.parsedData.metadata) ? state.parsedData.metadata.totalKnots : 0
      };
      window.firebaseDB.autoSaveToCloud(state.fileName, state.rawSource, metadata);
    }
  }

  // ── TOC (Table of Contents) ───────────────────────────────

  function buildKnotLineIndex() {
    _knotLineIndex = [];
    var knots = state.parsedData && state.parsedData.knots;
    if (!knots) return;

    var names = Object.keys(knots);
    for (var i = 0; i < names.length; i++) {
      var k = knots[names[i]];
      if (k && k.line) {
        _knotLineIndex.push({ name: names[i], line: k.line });
      }
    }
    _knotLineIndex.sort(function (a, b) { return a.line - b.line; });
  }

  function renderTOC() {
    if (!_tocList) return;

    var knots = state.parsedData && state.parsedData.knots;
    if (!knots) {
      _tocList.innerHTML = '<li class="toc-empty">No story loaded</li>';
      if (_tocCount) _tocCount.textContent = '0';
      return;
    }

    var chapterMap = state.parsedData._chapterMap || {};
    var chapterOrder = state.parsedData._chapterOrder || [];
    var chapterMeta = state.parsedData._chapterMeta || {};
    var filter = _tocFilter.toLowerCase();

    // Build chapter groups
    var chapters = {};
    var ungrouped = [];
    var knotNames = Object.keys(knots);

    // Helper: check if a knot matches the search filter (name or display name)
    function matchesFilter(name) {
      if (!filter) return true;
      if (name.toLowerCase().indexOf(filter) !== -1) return true;
      // Also match display name from tags
      var knot = knots[name];
      if (knot && knot.tags) {
        for (var t = 0; t < knot.tags.length; t++) {
          var tag = knot.tags[t].trim();
          if (tag.indexOf('DISPLAY_NAME:') === 0) {
            var dn = tag.substring(13).trim().toLowerCase();
            if (dn.indexOf(filter) !== -1) return true;
          }
        }
      }
      // Also match knot type
      var type = (knot && knot.type) || '';
      if (type.toLowerCase().indexOf(filter) !== -1) return true;
      return false;
    }

    // Collect knots per chapter
    for (var i = 0; i < knotNames.length; i++) {
      var name = knotNames[i];
      if (!matchesFilter(name)) continue;

      var chapter = chapterMap[name];
      if (chapter && chapter !== name) {
        if (!chapters[chapter]) chapters[chapter] = [];
        chapters[chapter].push(name);
      } else if (knots[name].type === 'chapter') {
        if (!chapters[name]) chapters[name] = [];
      } else {
        ungrouped.push(name);
      }
    }

    // Sort by line number within groups
    var sortByLine = function (a, b) {
      return (knots[a].line || 0) - (knots[b].line || 0);
    };

    var html = '';
    var totalVisible = 0;

    // Validation error map for status dots
    var errorKnots = {};
    var warnKnots = {};
    if (state.validationResults) {
      var errs = state.validationResults.errors || [];
      for (var e = 0; e < errs.length; e++) {
        if (errs[e].knot) errorKnots[errs[e].knot] = true;
      }
      var warns = state.validationResults.warnings || [];
      for (var w = 0; w < warns.length; w++) {
        if (warns[w].knot) warnKnots[warns[w].knot] = true;
      }
    }

    // Render chapter groups
    for (var c = 0; c < chapterOrder.length; c++) {
      var chName = chapterOrder[c];
      var members = chapters[chName];
      if (!members && !filter) continue;
      if (filter && !chapters[chName]) continue;

      var meta = chapterMeta[chName] || {};
      var displayName = meta.title || chName;
      var collapsed = _collapsedChapters[chName];

      // Chapter header
      if (!filter || chName.toLowerCase().indexOf(filter) !== -1 || (members && members.length > 0)) {
        totalVisible++;
        html += '<li class="toc-chapter-header" data-chapter="' + escapeHtml(chName) + '" data-knot="' + escapeHtml(chName) + '">';
        html += '<span class="toc-collapse-btn">' + (collapsed ? '&#9656;' : '&#9662;') + '</span>';
        html += '<span class="toc-chapter-title">' + escapeHtml(displayName) + '</span>';
        // Chapter word count
        if (members && members.length > 0) {
          var chapterWords = 0;
          for (var cw = 0; cw < members.length; cw++) {
            chapterWords += countKnotWords(knots[members[cw]]);
          }
          html += '<span class="toc-chapter-words">' + chapterWords + 'w</span>';
        }
        html += '</li>';

        // Chapter member knots
        if (!collapsed && members) {
          members.sort(sortByLine);
          for (var m = 0; m < members.length; m++) {
            html += renderTOCItem(members[m], knots[members[m]], errorKnots, warnKnots, true);
            totalVisible++;
          }
        }
      }
    }

    // Render ungrouped knots
    ungrouped.sort(sortByLine);
    for (var u = 0; u < ungrouped.length; u++) {
      html += renderTOCItem(ungrouped[u], knots[ungrouped[u]], errorKnots, warnKnots, false);
      totalVisible++;
    }

    _tocList.innerHTML = html || '<li class="toc-empty">No knots found</li>';
    if (_tocCount) _tocCount.textContent = String(totalVisible);

    // Re-highlight active knot
    if (_activeKnot) {
      highlightTOCItem(_activeKnot);
    }
  }

  function renderTOCItem(name, knot, errorKnots, warnKnots, indented) {
    var cls = 'toc-item';
    if (indented) cls += ' toc-indented';
    if (name === _activeKnot) cls += ' toc-active';

    var type = knot.type || 'plot';
    var typeInfo = TSCore.KNOT_TYPE_REGISTRY[type];
    var typeColor = typeInfo ? typeInfo.defaultColor : '#888';
    var typeLabel = typeInfo ? typeInfo.displayName : type;

    // Display name
    var displayName = name;
    if (knot.tags) {
      for (var i = 0; i < knot.tags.length; i++) {
        var tag = knot.tags[i].trim();
        if (tag.indexOf('DISPLAY_NAME:') === 0) {
          displayName = tag.substring(13).trim();
          break;
        }
      }
    }

    // Status dot
    var statusDot = '';
    if (errorKnots[name]) {
      statusDot = '<span class="toc-status-dot toc-status-error" title="Has errors"></span>';
    } else if (warnKnots[name]) {
      statusDot = '<span class="toc-status-dot toc-status-warn" title="Has warnings"></span>';
    }

    // Word count
    var words = countKnotWords(knot);

    var html = '<li class="' + cls + '" data-knot="' + escapeHtml(name) + '">';
    html += statusDot;
    html += '<span class="toc-item-name">' + escapeHtml(displayName) + '</span>';
    var textColor = contrastTextColor(typeColor);
    html += '<span class="toc-type-badge" style="background:' + typeColor + ';color:' + textColor + '">' + escapeHtml(typeLabel) + '</span>';
    html += '<span class="toc-word-count">' + words + ' w</span>';
    html += '</li>';
    return html;
  }

  function countKnotWords(knot) {
    // Use rawSource which includes the full knot text
    var text = knot.rawSource || (Array.isArray(knot.content) ? knot.content.join('\n') : (knot.content || ''));
    // Strip knot header, tags, comments, Ink syntax
    var cleaned = text
      .replace(/^===.*===/gm, '')       // knot headers
      .replace(/^#\s+.*/gm, '')         // tags
      .replace(/^\/\/.*/gm, '')         // comments
      .replace(/->\s*\w+/g, '')         // diverts
      .replace(/^[*+]\s*/gm, '')        // choice markers
      .replace(/\[([^\]]*)\]/g, '$1')   // keep choice text inside brackets
      .replace(/[~={}<>]/g, ' ')        // Ink syntax chars
      .trim();
    var words = cleaned.split(/\s+/).filter(function (w) { return w.length > 0; });
    return words.length;
  }

  function highlightTOCItem(knotName) {
    if (!_tocList) return;
    var items = _tocList.querySelectorAll('.toc-active');
    for (var i = 0; i < items.length; i++) {
      items[i].classList.remove('toc-active');
    }
    var target = _tocList.querySelector('[data-knot="' + knotName + '"]');
    if (target) {
      target.classList.add('toc-active');
      // Scroll into view if needed
      var listRect = _tocList.getBoundingClientRect();
      var itemRect = target.getBoundingClientRect();
      if (itemRect.top < listRect.top || itemRect.bottom > listRect.bottom) {
        target.scrollIntoView({ block: 'nearest' });
      }
    }
  }

  function bindTOCEvents() {
    if (!_tocList) return;

    // Panel collapse toggle
    var collapseBtn = document.getElementById('btn-collapse-writer-left');
    var tocPanel = document.getElementById('writer-toc-panel');
    if (collapseBtn && tocPanel) {
      collapseBtn.addEventListener('click', function () {
        tocPanel.classList.toggle('collapsed');
        var svg = collapseBtn.querySelector('svg path');
        if (svg) {
          if (tocPanel.classList.contains('collapsed')) {
            svg.setAttribute('d', 'M5 2l5 5-5 5V2z'); // right arrow (expand)
          } else {
            svg.setAttribute('d', 'M9 2L4 7l5 5V2z'); // left arrow (collapse)
          }
        }
      });
    }

    // Click to jump
    _tocList.addEventListener('click', function (e) {
      var item = e.target.closest('[data-knot]');
      if (!item) return;

      // Chapter collapse toggle
      if (item.classList.contains('toc-chapter-header')) {
        var chapter = item.getAttribute('data-chapter');
        if (chapter) {
          // If clicked the collapse button, toggle collapse
          if (e.target.classList.contains('toc-collapse-btn')) {
            _collapsedChapters[chapter] = !_collapsedChapters[chapter];
            renderTOC();
            return;
          }
        }
      }

      var knotName = item.getAttribute('data-knot');
      if (knotName) {
        scrollToKnot(knotName);
      }
    });

    // Double-click to go to Graph
    _tocList.addEventListener('dblclick', function (e) {
      var item = e.target.closest('[data-knot]');
      if (!item) return;
      var knotName = item.getAttribute('data-knot');
      if (knotName && window.workspace) {
        state.selectedKnot = knotName;
        window.workspace.switchTo('editor');
        setTimeout(function () {
          var graphCy = window.storyGraph && window.storyGraph.getCy();
          if (graphCy) graphCy.resize();
          setTimeout(function () {
            if (window.storyGraph) window.storyGraph.centerOnKnot(knotName);
          }, 100);
        }, 200);
      }
    });

    // Right-click context menu
    var tocCtxMenu = document.getElementById('writer-toc-context-menu');
    var _tocCtxKnot = null;

    function hideTocContextMenu() {
      if (tocCtxMenu) tocCtxMenu.hidden = true;
      _tocCtxKnot = null;
    }

    _tocList.addEventListener('contextmenu', function (e) {
      var item = e.target.closest('[data-knot]');
      if (!item || !tocCtxMenu) return;
      e.preventDefault();
      e.stopPropagation();
      _tocCtxKnot = item.getAttribute('data-knot');
      tocCtxMenu.style.left = e.clientX + 'px';
      tocCtxMenu.style.top = e.clientY + 'px';
      tocCtxMenu.hidden = false;
    });

    document.addEventListener('click', function () { hideTocContextMenu(); });
    document.addEventListener('contextmenu', function () { hideTocContextMenu(); });

    // Send to Graph
    var ctxSendGraph = document.getElementById('ctx-toc-send-graph');
    if (ctxSendGraph) {
      ctxSendGraph.addEventListener('click', function () {
        var knot = _tocCtxKnot;
        hideTocContextMenu();
        if (knot && window.workspace) {
          state.selectedKnot = knot;
          window.workspace.switchTo('editor');
          TSCore.emit('knot:selected', { name: knot });
          setTimeout(function () {
            var graphCy = window.storyGraph && window.storyGraph.getCy();
            if (graphCy) graphCy.resize();
            setTimeout(function () {
              if (window.storyGraph) window.storyGraph.centerOnKnot(knot);
            }, 100);
          }, 200);
        }
      });
    }

    // Send to Designer
    var ctxSendDesigner = document.getElementById('ctx-toc-send-designer');
    if (ctxSendDesigner) {
      ctxSendDesigner.addEventListener('click', function () {
        var knot = _tocCtxKnot;
        hideTocContextMenu();
        if (knot && window.workspace) {
          state.selectedKnot = knot;
          window.workspace.switchTo('designer');
          TSCore.emit('knot:selected', { name: knot });
        }
      });
    }

    // Rename
    var ctxRename = document.getElementById('ctx-toc-rename');
    if (ctxRename) {
      ctxRename.addEventListener('click', function () {
        var knot = _tocCtxKnot;
        hideTocContextMenu();
        if (knot && window.editor && window.editor.renameKnot) {
          var newName = prompt('Rename "' + knot + '" to:', knot);
          if (newName && newName !== knot) {
            window.editor.renameKnot(knot, newName);
          }
        }
      });
    }

    // Delete
    var ctxDelete = document.getElementById('ctx-toc-delete');
    if (ctxDelete) {
      ctxDelete.addEventListener('click', function () {
        var knot = _tocCtxKnot;
        hideTocContextMenu();
        if (knot && window.editor && window.editor.deleteKnot) {
          if (confirm('Delete knot "' + knot + '"? This cannot be undone.')) {
            window.editor.deleteKnot(knot);
          }
        }
      });
    }

    // Search filter
    if (_tocSearch) {
      _tocSearch.addEventListener('input', function () {
        _tocFilter = _tocSearch.value.trim();
        renderTOC();
      });
      // Prevent keyboard shortcuts (Ctrl+G etc.) from firing while typing in search
      _tocSearch.addEventListener('keydown', function (e) {
        e.stopPropagation();
      });
    }
  }

  // ── Scroll Spy ────────────────────────────────────────────

  function updateScrollSpy() {
    if (!_textarea || !_knotLineIndex.length || !_lineHeight) return;

    var scrollLine = Math.floor(_textarea.scrollTop / _lineHeight) + 1;

    // Binary search for the knot at or before this line
    var lo = 0;
    var hi = _knotLineIndex.length - 1;
    var found = '';

    while (lo <= hi) {
      var mid = Math.floor((lo + hi) / 2);
      if (_knotLineIndex[mid].line <= scrollLine) {
        found = _knotLineIndex[mid].name;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }

    if (found && found !== _activeKnot) {
      _activeKnot = found;
      highlightTOCItem(found);
    }
  }

  // ── Scroll to Knot ────────────────────────────────────────

  function scrollToKnot(knotName) {
    if (!_textarea || !state.parsedData || !state.parsedData.knots) return;

    var knot = state.parsedData.knots[knotName];
    if (!knot || !knot.line) return;

    // Find character offset for this line
    var lines = _textarea.value.split('\n');
    var charOffset = 0;
    var targetLine = knot.line - 1; // 0-indexed
    for (var i = 0; i < targetLine && i < lines.length; i++) {
      charOffset += lines[i].length + 1; // +1 for newline
    }

    // Set cursor and scroll
    _textarea.focus();
    _textarea.setSelectionRange(charOffset, charOffset);

    // Scroll so the knot header is near the top
    if (_lineHeight) {
      _textarea.scrollTop = (knot.line - 1) * _lineHeight;
      syncScroll();
    }

    // Update active knot
    _activeKnot = knotName;
    state.selectedKnot = knotName;
    highlightTOCItem(knotName);
  }

  // ── Story Preview ─────────────────────────────────────────

  // Style override injected into preview iframe for embedded display
  var COMPACT_PREVIEW_CSS = '<style>' +
    'body { padding: 12px 20px; max-width: none; font-size: 14px; line-height: 1.6; }' +
    'h2 { font-size: 15px; margin-bottom: 8px; }' +
    '#content { min-height: auto; }' +
    '</style>';

  function compactPreviewHtml(html) {
    // Inject compact overrides just before </head>
    return html.replace('</head>', COMPACT_PREVIEW_CSS + '</head>');
  }

  function refreshPreview() {
    if (!_previewFrame || !_previewPanel) return;
    // Don't refresh if panel is collapsed
    if (_previewPanel.classList.contains('collapsed')) return;
    if (!state.rawSource) return;

    var source = state.rawSource;

    // Ensure top-level divert
    var hasTopDivert = /^\s*->\s*\w+/m.test(source);
    if (!hasTopDivert) {
      var firstHeader = source.match(/^===\s*(\w+)\s*===/m);
      if (firstHeader) {
        source = '-> ' + firstHeader[1] + '\n\n' + source;
      }
    }

    if (window.storyPreview && window.storyPreview.buildPreviewHtml) {
      _previewFrame.srcdoc = compactPreviewHtml(window.storyPreview.buildPreviewHtml());
      var frameSource = source;
      var portraits = buildPortraitMap();
      _previewFrame.onload = function () {
        if (_previewFrame.contentWindow) {
          _previewFrame.contentWindow.postMessage({
            type: 'ink-source',
            source: frameSource,
            portraits: portraits
          }, '*');
        }
      };
    }
  }

  function playFromHere(knotName) {
    if (!_previewFrame || !state.rawSource) return;

    var source = state.rawSource;
    // Remove existing top-level divert and insert our own
    source = source.replace(/^\s*->\s*\w+\s*$/m, '');
    var firstHeader = source.match(/^===\s*\w+\s*===/m);
    if (firstHeader) {
      source = source.substring(0, firstHeader.index) + '-> ' + knotName + '\n\n' + source.substring(firstHeader.index);
    } else {
      source = '-> ' + knotName + '\n' + source;
    }

    if (window.storyPreview && window.storyPreview.buildPreviewHtml) {
      _previewFrame.srcdoc = compactPreviewHtml(window.storyPreview.buildPreviewHtml());
      var portraits = buildPortraitMap();
      _previewFrame.onload = function () {
        if (_previewFrame.contentWindow) {
          _previewFrame.contentWindow.postMessage({
            type: 'ink-source',
            source: source,
            portraits: portraits
          }, '*');
        }
      };
    }
  }

  function buildPortraitMap() {
    var portraits = {};
    if (!state.parsedData || !state.parsedData.knots) return portraits;
    var knots = state.parsedData.knots;
    var names = Object.keys(knots);
    for (var i = 0; i < names.length; i++) {
      var k = knots[names[i]];
      if (k.character && window.assetStore) {
        var charName = k.character;
        if (!portraits[charName]) {
          // Check for portrait in characters panel
          var chars = state.parsedData.characters || [];
          for (var c = 0; c < chars.length; c++) {
            if (chars[c].name === charName && chars[c].portraitUrl) {
              portraits[charName] = chars[c].portraitUrl;
              break;
            }
          }
        }
      }
    }
    return portraits;
  }

  // ── Writing Stats ─────────────────────────────────────────

  function updateStats() {
    if (!_statsEl) return;

    var pd = state.parsedData;
    if (!pd || !pd.metadata) {
      _statsEl.textContent = '';
      return;
    }

    var totalWords = pd.metadata.totalWords || 0;
    var knotCount = pd.metadata.totalKnots || 0;
    var lineCount = _textarea ? _textarea.value.split('\n').length : 0;
    var readMins = totalWords > 0 ? Math.ceil(totalWords / 200) : 0;

    var parts = [
      totalWords.toLocaleString() + ' words',
      readMins > 0 ? '~' + readMins + ' min read' : null,
      knotCount + ' knots',
      lineCount + ' lines'
    ].filter(Boolean);

    // Current knot word count
    if (_activeKnot && pd.knots && pd.knots[_activeKnot]) {
      var kw = countKnotWords(pd.knots[_activeKnot]);
      parts.push(_activeKnot + ': ' + kw + 'w');
    }

    _statsEl.textContent = parts.join('  \u00B7  ');
  }

  // ── Focus Mode ────────────────────────────────────────────

  function toggleFocusMode() {
    _focusMode = !_focusMode;
    var layout = document.getElementById('app-layout');
    if (layout) {
      layout.classList.toggle('writer-focus', _focusMode);
    }
    var focusBtn = document.getElementById('writer-focus-btn');
    if (focusBtn) {
      focusBtn.classList.toggle('active', _focusMode);
    }
    // Resize highlight
    if (_textarea) {
      requestAnimationFrame(function () { syncHighlight(); });
    }
  }

  // ── Toolbar ───────────────────────────────────────────────

  function bindToolbar() {
    var focusBtn = document.getElementById('writer-focus-btn');
    if (focusBtn) {
      focusBtn.addEventListener('click', toggleFocusMode);
    }

    // Preview play buttons
    var playBtn = document.getElementById('writer-preview-play');
    if (playBtn) {
      playBtn.addEventListener('click', function () {
        refreshPreview();
      });
    }

    var playHereBtn = document.getElementById('writer-preview-play-here');
    if (playHereBtn) {
      playHereBtn.addEventListener('click', function () {
        if (_activeKnot) {
          playFromHere(_activeKnot);
        } else {
          refreshPreview();
        }
      });
    }

    // Preview fullscreen (native Fullscreen API)
    var fullscreenBtn = document.getElementById('writer-preview-fullscreen');
    if (fullscreenBtn) {
      fullscreenBtn.addEventListener('click', function () {
        var frame = document.getElementById('writer-preview-frame');
        if (!frame) return;
        if (!document.fullscreenElement) {
          frame.requestFullscreen().catch(function () {});
        } else {
          document.exitFullscreen();
        }
      });
    }

    // Word wrap toggle
    var wordWrapBtn = document.getElementById('btn-word-wrap');
    if (wordWrapBtn) {
      wordWrapBtn.addEventListener('click', function () {
        toggleWordWrap();
      });
    }

    // Preview toggle
    var toggleBtn = document.getElementById('writer-preview-toggle');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', function () {
        if (_previewPanel) {
          var collapsed = _previewPanel.classList.toggle('collapsed');
          toggleBtn.innerHTML = collapsed ? '&#9650;' : '&#9660;';
          requestAnimationFrame(function () { syncHighlight(); });
        }
      });
    }

    // Go to Line button
    var gotoBtn = document.getElementById('writer-goto-line-btn');
    if (gotoBtn) {
      gotoBtn.addEventListener('click', function () {
        goToLine();
      });
    }

    // Preview resize drag
    var resizeHandle = document.getElementById('writer-preview-resize');
    if (resizeHandle && _container) {
      resizeHandle.addEventListener('mousedown', function (e) {
        e.preventDefault();
        var startY = e.clientY;
        var startHeight = _previewPanel ? _previewPanel.offsetHeight : 200;
        var containerHeight = _container.offsetHeight;

        function onMove(ev) {
          var delta = startY - ev.clientY;
          var newHeight = Math.max(80, Math.min(containerHeight - 120, startHeight + delta));
          if (_previewPanel) _previewPanel.style.height = newHeight + 'px';
        }
        function onUp() {
          document.removeEventListener('mousemove', onMove);
          document.removeEventListener('mouseup', onUp);
        }
        document.addEventListener('mousemove', onMove);
        document.addEventListener('mouseup', onUp);
      });
    }
  }

  // ── Keyboard ──────────────────────────────────────────────

  function bindKeyboard() {
    if (!_textarea) return;

    // Tab key — insert spaces instead of changing focus
    _textarea.addEventListener('keydown', function (e) {
      if (e.key === 'Tab') {
        e.preventDefault();
        var start = _textarea.selectionStart;
        var end = _textarea.selectionEnd;
        var value = _textarea.value;
        _textarea.value = value.substring(0, start) + '  ' + value.substring(end);
        _textarea.selectionStart = _textarea.selectionEnd = start + 2;
        onInput();
      }
    });

    // Global keyboard shortcuts
    document.addEventListener('keydown', function (e) {
      if (!window.workspace || !window.workspace.isActive('writer')) return;

      // Ctrl+G — Go to line
      if ((e.ctrlKey || e.metaKey) && e.key === 'g') {
        e.preventDefault();
        var lineStr = prompt('Go to line:');
        if (lineStr) {
          var lineNum = parseInt(lineStr, 10);
          if (!isNaN(lineNum) && lineNum > 0) {
            goToLine(lineNum);
          }
        }
      }

      // Ctrl+Shift+F — Focus mode
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'F') {
        e.preventDefault();
        toggleFocusMode();
      }
    });
  }

  function goToLine(lineNum) {
    if (!_textarea) return;
    var lines = _textarea.value.split('\n');
    if (lineNum > lines.length) lineNum = lines.length;

    var charOffset = 0;
    for (var i = 0; i < lineNum - 1; i++) {
      charOffset += lines[i].length + 1;
    }

    _textarea.focus();
    _textarea.setSelectionRange(charOffset, charOffset);
    if (_lineHeight) {
      _textarea.scrollTop = (lineNum - 1) * _lineHeight;
      syncScroll();
    }
  }

  // ── Workspace Hooks ───────────────────────────────────────

  function bindWorkspaceHooks() {
    if (!window.workspace) return;

    window.workspace.onActivate('writer', function () {
      if (!_suppressLoad) {
        loadSource();
      }
      if (_textarea) _textarea.focus();
    });

    window.workspace.onDeactivate('writer', function () {
      // Flush any pending reprocess
      if (_reprocessTimer) {
        clearTimeout(_reprocessTimer);
        reprocess();
      }
      // Exit focus mode if active
      if (_focusMode) {
        toggleFocusMode();
      }
    });
  }

  // ── Word Wrap ─────────────────────────────────────────────

  function toggleWordWrap() {
    _wordWrap = !_wordWrap;
    applyWordWrap();
  }

  function applyWordWrap() {
    if (!_textarea || !_highlight) return;
    var ws = _wordWrap ? 'pre-wrap' : 'pre';
    _textarea.style.whiteSpace = ws;
    _textarea.style.overflowWrap = _wordWrap ? 'break-word' : '';
    _textarea.setAttribute('wrap', _wordWrap ? 'soft' : 'off');
    _highlight.style.whiteSpace = ws;
    _highlight.style.overflowWrap = _wordWrap ? 'break-word' : '';
    var wrapBtn = document.getElementById('btn-word-wrap');
    if (wrapBtn) wrapBtn.textContent = _wordWrap ? '\u2713 Word Wrap' : 'Word Wrap';
    syncHighlight();
  }

  // ── Public API ────────────────────────────────────────────

  window.writerPanel = {
    init: init,
    scrollToKnot: scrollToKnot,
    loadSource: loadSource,
    playFromHere: playFromHere,
    refreshPreview: refreshPreview,
    getSelectedText: function () {
      if (!_textarea) return '';
      return _textarea.value.substring(_textarea.selectionStart, _textarea.selectionEnd);
    }
  };

  console.log('[TellStory] writer.js loaded');
})();
