/* ============================================================
   TellStory Designer — Scene Navigation Strip
   Horizontal strip of scene cards for navigating between knots.
   BFS ordering, type-colored borders, branch indicators.
   Exposes: window.designerSceneStrip
   ============================================================ */
(function () {
  'use strict';

  var state = window.TSCore.state;
  var _containerEl = null;
  var _scrollEl = null;
  var _activeKnot = null;
  var _showAllKnots = true;  // false = only knots with scenes
  var _orderedKnots = [];     // BFS-ordered knot names

  // ── Initialization ─────────────────────────────────────────

  function init(container) {
    _containerEl = container;
    if (!_containerEl) return;

    // Listen for knot selection changes
    TSCore.on('knot:selected', function (data) {
      if (state.designerMode && data && data.name) {
        setActive(data.name);
      }
    });

    // Listen for knot changes during playback
    TSCore.on('playback:knot-changed', function (data) {
      if (data && data.name) {
        setActive(data.name);
      }
    });

    // Refresh when story is loaded
    TSCore.on('story:loaded', function () {
      if (state.designerMode) {
        render();
      }
    });

    // Refresh on scene changes (template applied, etc.)
    TSCore.on('scene:changed', function () {
      if (state.designerMode) {
        render();
      }
    });

    // Keyboard navigation
    document.addEventListener('keydown', function (e) {
      if (!state.designerMode || !_activeKnot) return;
      if (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'SELECT' || document.activeElement.tagName === 'TEXTAREA') return;

      // Ctrl+Left / Ctrl+Right to navigate scenes
      if (e.ctrlKey || e.metaKey) {
        if (e.key === 'ArrowLeft') {
          navigateRelative(-1);
          e.preventDefault();
        } else if (e.key === 'ArrowRight') {
          navigateRelative(1);
          e.preventDefault();
        }
      }
    });
  }

  // ── BFS Ordering ──────────────────────────────────────────

  function buildBfsOrder() {
    var knots = state.parsedData && state.parsedData.knots;
    if (!knots) return [];

    var startKnot = state.parsedData.startKnot || 'start';
    var visited = {};
    var queue = [];
    var ordered = [];

    // Start from the start knot if it exists
    if (knots[startKnot]) {
      queue.push(startKnot);
      visited[startKnot] = true;
    }

    // BFS traversal
    while (queue.length > 0) {
      var current = queue.shift();
      ordered.push(current);

      var knot = knots[current];
      if (!knot) continue;

      // Collect all outgoing targets (choices first, then diverts)
      var targets = [];
      var choiceTargets = {};

      if (knot.choices) {
        for (var i = 0; i < knot.choices.length; i++) {
          var t = knot.choices[i].target;
          if (t && knots[t] && !visited[t]) {
            targets.push(t);
            choiceTargets[t] = true;
            visited[t] = true;
          }
        }
      }

      if (knot.diverts) {
        for (var j = 0; j < knot.diverts.length; j++) {
          var d = knot.diverts[j];
          if (d && knots[d] && !visited[d] && !choiceTargets[d]) {
            targets.push(d);
            visited[d] = true;
          }
        }
      }

      for (var k = 0; k < targets.length; k++) {
        queue.push(targets[k]);
      }
    }

    // Append any orphan knots not reached by BFS
    var allNames = Object.keys(knots);
    for (var n = 0; n < allNames.length; n++) {
      if (!visited[allNames[n]]) {
        ordered.push(allNames[n]);
      }
    }

    return ordered;
  }

  // ── Get Connection Info ───────────────────────────────────

  function getConnectionInfo(knotName) {
    var knots = state.parsedData && state.parsedData.knots;
    if (!knots || !knots[knotName]) return { outCount: 0, inCount: 0, isBranch: false, isJoin: false };

    var knot = knots[knotName];
    var outTargets = {};

    // Count unique outgoing connections
    if (knot.choices) {
      for (var i = 0; i < knot.choices.length; i++) {
        if (knot.choices[i].target) outTargets[knot.choices[i].target] = true;
      }
    }
    if (knot.diverts) {
      for (var j = 0; j < knot.diverts.length; j++) {
        if (knot.diverts[j] && knots[knot.diverts[j]]) outTargets[knot.diverts[j]] = true;
      }
    }
    var outCount = Object.keys(outTargets).length;

    // Count incoming connections
    var inCount = 0;
    var allNames = Object.keys(knots);
    for (var n = 0; n < allNames.length; n++) {
      var k = knots[allNames[n]];
      var found = false;
      if (k.choices) {
        for (var ci = 0; ci < k.choices.length && !found; ci++) {
          if (k.choices[ci].target === knotName) found = true;
        }
      }
      if (!found && k.diverts) {
        for (var di = 0; di < k.diverts.length && !found; di++) {
          if (k.diverts[di] === knotName) found = true;
        }
      }
      if (found) inCount++;
    }

    return {
      outCount: outCount,
      inCount: inCount,
      isBranch: outCount > 1,
      isJoin: inCount > 1
    };
  }

  // ── Render ────────────────────────────────────────────────

  function render() {
    if (!_containerEl) return;

    _orderedKnots = buildBfsOrder();
    var knots = state.parsedData && state.parsedData.knots;
    if (!knots || _orderedKnots.length === 0) {
      _containerEl.innerHTML = '<div class="ds-strip-empty">No scenes found. Write some Ink to get started.</div>';
      return;
    }

    var html = '';

    // Filter toggle
    html += '<div class="ds-strip-controls">';
    html += '<button class="ds-strip-filter-btn" id="ds-strip-filter" title="Toggle: show all scenes or only designed">';
    html += _showAllKnots ? 'All' : 'Scenes';
    html += '</button>';
    html += '<div class="ds-strip-sep"></div>';
    html += '<button class="ds-strip-btn" id="ds-copy-layout-btn" title="Copy layout of current scene">&#128203; Copy</button>';
    var hasCb = window.designerData && window.designerData.hasClipboardLayout();
    html += '<button class="ds-strip-btn' + (hasCb ? '' : ' ds-strip-btn-disabled') + '" id="ds-paste-layout-btn" title="Paste layout to current scene"' + (hasCb ? '' : ' disabled') + '>&#128203; Paste</button>';
    html += '</div>';

    // Scrollable card area
    html += '<div class="ds-strip-scroll" id="ds-strip-scroll">';

    var chapterMap = (state.parsedData && state.parsedData._chapterMap) || {};
    var chapterMeta = (state.parsedData && state.parsedData._chapterMeta) || {};
    var lastChapter = null;

    for (var i = 0; i < _orderedKnots.length; i++) {
      var name = _orderedKnots[i];
      var knot = knots[name];
      if (!knot) continue;

      var hasScene = !!(window.designerData && window.designerData.getScene(name));

      // Filter: skip knots without scenes if filter is active
      if (!_showAllKnots && !hasScene) continue;

      // Chapter divider: insert when entering a new chapter
      var knotChapter = chapterMap[name] || null;
      if (knotChapter && knotChapter !== lastChapter) {
        lastChapter = knotChapter;
        var chMeta = chapterMeta[knotChapter] || {};
        var chTitle = chMeta.title || knotChapter;
        var chBadges = '';
        if (chMeta.location) chBadges += '<span class="ds-strip-chapter-badge">' + TSCore.escapeHtml(chMeta.location) + '</span>';
        if (chMeta.day) chBadges += '<span class="ds-strip-chapter-badge">Day ' + TSCore.escapeHtml(chMeta.day) + '</span>';
        html += '<div class="ds-strip-chapter-divider">';
        html += '<span class="ds-strip-chapter-name">' + TSCore.escapeHtml(chTitle) + '</span>';
        html += chBadges;
        html += '</div>';
      }

      // Skip rendering chapter knots as regular cards (they're shown as dividers)
      if (knot.type === 'chapter') continue;

      var displayName = TSCore.getKnotMeta(knot, 'DISPLAY_NAME') || humanizeName(name);
      var typeInfo = TSCore.KNOT_TYPE_REGISTRY[knot.type] || TSCore.KNOT_TYPE_REGISTRY.plot;
      var typeColor = typeInfo.defaultColor || '#4A90D9';
      var conn = getConnectionInfo(name);
      var isActive = name === _activeKnot;

      var classes = 'ds-strip-card';
      if (isActive) classes += ' ds-strip-card-active';
      if (!hasScene) classes += ' ds-strip-card-no-scene';

      html += '<div class="' + classes + '" data-knot="' + TSCore.escapeHtml(name) + '" style="border-left-color: ' + typeColor + ';">';

      // Branch/join indicators
      if (conn.isBranch) {
        html += '<span class="ds-strip-badge ds-strip-branch" title="Branches to ' + conn.outCount + ' paths">&#9095; ' + conn.outCount + '</span>';
      }
      if (conn.isJoin) {
        html += '<span class="ds-strip-badge ds-strip-join" title="' + conn.inCount + ' paths converge here">&#9094; ' + conn.inCount + '</span>';
      }

      // Type badge
      html += '<span class="ds-strip-type" style="color: ' + typeColor + ';">' + TSCore.escapeHtml(typeInfo.displayName) + '</span>';

      // Name
      html += '<span class="ds-strip-name" title="' + TSCore.escapeHtml(name) + '">' + TSCore.escapeHtml(displayName) + '</span>';

      // Scene status indicator (green=valid, orange=stale, blue=manual)
      if (hasScene) {
        var scene = window.designerData.getScene(name);
        var statusClass = 'ds-strip-status-manual';
        var statusTitle = 'Manual scene';
        if (scene.generated) {
          var validation = window.designerSceneValidate ? window.designerSceneValidate.validateScene(name) : null;
          if (validation && validation.stale) {
            statusClass = 'ds-strip-status-stale';
            statusTitle = 'Stale — Ink content changed';
          } else {
            statusClass = 'ds-strip-status-valid';
            statusTitle = 'Auto-generated, up to date';
          }
        }
        html += '<span class="ds-strip-status-dot ' + statusClass + '" title="' + TSCore.escapeHtml(statusTitle) + '">&#9679;</span>';
      }

      html += '</div>';

      // Connector arrow between cards
      if (i < _orderedKnots.length - 1) {
        var nextName = _orderedKnots[i + 1];
        var isDirectConnection = isConnected(name, nextName);
        html += '<div class="ds-strip-connector' + (isDirectConnection ? '' : ' ds-strip-connector-gap') + '">';
        html += isDirectConnection ? '&#8594;' : '&#8943;';
        html += '</div>';
      }
    }

    html += '</div>';

    _containerEl.innerHTML = html;
    _scrollEl = _containerEl.querySelector('#ds-strip-scroll');

    bindEvents();

    // Scroll active card into view
    if (_activeKnot) {
      scrollToCard(_activeKnot);
    }
  }

  // ── Event Binding ─────────────────────────────────────────

  function bindEvents() {
    if (!_containerEl) return;

    // Card clicks
    var cards = _containerEl.querySelectorAll('.ds-strip-card');
    for (var i = 0; i < cards.length; i++) {
      cards[i].addEventListener('click', function () {
        var knotName = this.dataset.knot;
        if (knotName) {
          navigateTo(knotName);
        }
      });

      // Right-click context menu
      cards[i].addEventListener('contextmenu', function (e) {
        e.preventDefault();
        var knotName = this.dataset.knot;
        if (knotName) showStripContextMenu(e.clientX, e.clientY, knotName);
      });
    }

    // Filter toggle
    var filterBtn = _containerEl.querySelector('#ds-strip-filter');
    if (filterBtn) {
      filterBtn.addEventListener('click', function () {
        _showAllKnots = !_showAllKnots;
        render();
      });
    }

    // Copy Layout button
    var copyBtn = _containerEl.querySelector('#ds-copy-layout-btn');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        if (_activeKnot && window.designerData) {
          var ok = window.designerData.copyLayout(_activeKnot);
          if (ok) {
            // Enable paste button
            var pasteBtn = _containerEl.querySelector('#ds-paste-layout-btn');
            if (pasteBtn) {
              pasteBtn.disabled = false;
              pasteBtn.classList.remove('ds-strip-btn-disabled');
            }
            if (window.editor && window.editor.showToast) {
              window.editor.showToast('Layout copied from "' + _activeKnot + '"');
            }
          } else {
            if (window.editor && window.editor.showToast) {
              window.editor.showToast('No widgets to copy');
            }
          }
        }
      });
    }

    // Paste Layout button
    var pasteBtn = _containerEl.querySelector('#ds-paste-layout-btn');
    if (pasteBtn) {
      pasteBtn.addEventListener('click', function () {
        if (_activeKnot && window.designerData && window.designerData.hasClipboardLayout()) {
          var source = window.designerData.getClipboardSource();
          if (source === _activeKnot) {
            if (!confirm('Paste layout back onto the same scene ("' + _activeKnot + '")?')) return;
          }
          if (window.designerHistory) {
            window.designerHistory.pushSceneSnapshot(_activeKnot, 'Paste layout');
          }
          window.designerData.pasteLayout(_activeKnot);
          if (window.designerPanel) window.designerPanel.loadKnotScene(_activeKnot);
          if (window.editor && window.editor.showToast) {
            window.editor.showToast('Layout pasted to "' + _activeKnot + '"');
          }
        }
      });
    }

    // Horizontal scroll with mouse wheel
    if (_scrollEl) {
      _scrollEl.addEventListener('wheel', function (e) {
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
          e.preventDefault();
          _scrollEl.scrollLeft += e.deltaY;
        }
      });
    }
  }

  // ── Navigation ────────────────────────────────────────────

  var _navigating = false;

  function navigateTo(knotName) {
    if (!knotName || _navigating) return;
    _navigating = true;

    setActive(knotName);

    // Update shared state and load the scene
    state.selectedKnot = knotName;
    if (window.designerPanel) {
      window.designerPanel.loadKnotScene(knotName);
    }

    // Sync left panel knot list highlight
    TSCore.emit('knot:selected', { name: knotName, fromStrip: true });

    _navigating = false;
  }

  function navigateRelative(offset) {
    if (!_activeKnot || _orderedKnots.length === 0) return;

    // Find current position in the visible list
    var visibleKnots = getVisibleKnots();
    var idx = visibleKnots.indexOf(_activeKnot);
    if (idx === -1) idx = 0;

    var newIdx = idx + offset;
    if (newIdx < 0) newIdx = 0;
    if (newIdx >= visibleKnots.length) newIdx = visibleKnots.length - 1;

    navigateTo(visibleKnots[newIdx]);
  }

  function getVisibleKnots() {
    if (_showAllKnots) return _orderedKnots.slice();
    var knots = state.parsedData && state.parsedData.knots;
    return _orderedKnots.filter(function (name) {
      return !!(window.designerData && window.designerData.getScene(name));
    });
  }

  // ── Active State ──────────────────────────────────────────

  function setActive(knotName) {
    _activeKnot = knotName;
    if (!_containerEl || !_scrollEl) return;

    // Update visual state on existing cards
    var cards = _scrollEl.querySelectorAll('.ds-strip-card');
    for (var i = 0; i < cards.length; i++) {
      var isMatch = cards[i].getAttribute('data-knot') === knotName;
      cards[i].classList.toggle('ds-strip-card-active', isMatch);
    }

    scrollToCard(knotName);
  }

  function scrollToCard(knotName) {
    if (!_scrollEl) return;
    var card = _scrollEl.querySelector('[data-knot="' + knotName + '"]');
    if (card) {
      // Smooth scroll the card into the center of the strip
      var stripRect = _scrollEl.getBoundingClientRect();
      var cardRect = card.getBoundingClientRect();
      var offset = cardRect.left - stripRect.left - (stripRect.width / 2) + (cardRect.width / 2);
      _scrollEl.scrollBy({ left: offset, behavior: 'smooth' });
    }
  }

  // ── Helpers ───────────────────────────────────────────────

  function humanizeName(name) {
    // Convert snake_case to Title Case
    return name.replace(/_/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
  }

  function isConnected(fromKnot, toKnot) {
    var knots = state.parsedData && state.parsedData.knots;
    if (!knots || !knots[fromKnot]) return false;

    var knot = knots[fromKnot];
    if (knot.choices) {
      for (var i = 0; i < knot.choices.length; i++) {
        if (knot.choices[i].target === toKnot) return true;
      }
    }
    if (knot.diverts) {
      for (var j = 0; j < knot.diverts.length; j++) {
        if (knot.diverts[j] === toKnot) return true;
      }
    }
    return false;
  }

  // ── Strip Context Menu ─────────────────────────────────────

  var _ctxKnot = null;

  function showStripContextMenu(x, y, knotName) {
    _ctxKnot = knotName;
    var menu = document.getElementById('ds-strip-context-menu');
    if (!menu) return;

    // Show/hide regenerate based on whether scene gen is available
    var regenItem = document.getElementById('ctx-strip-regenerate');
    if (regenItem) {
      regenItem.style.display = window.designerSceneGen ? '' : 'none';
    }

    // Show/hide copy based on whether scene has widgets
    var copyItem = document.getElementById('ctx-strip-copy-layout');
    if (copyItem) {
      var sceneForCopy = window.designerData && window.designerData.getScene(knotName);
      copyItem.style.display = (sceneForCopy && sceneForCopy.widgets && sceneForCopy.widgets.length > 0) ? '' : 'none';
    }

    // Show/hide paste based on clipboard state
    var pasteItem = document.getElementById('ctx-strip-paste-layout');
    if (pasteItem) {
      pasteItem.style.display = (window.designerData && window.designerData.hasClipboardLayout()) ? '' : 'none';
    }

    // Show/hide delete based on whether scene exists
    var deleteItem = document.getElementById('ctx-strip-delete-scene');
    if (deleteItem) {
      var hasScene = !!(window.designerData && window.designerData.getScene(knotName));
      deleteItem.style.display = hasScene ? '' : 'none';
    }

    // Show offscreen to measure, then clamp to viewport
    menu.style.left = '-9999px';
    menu.style.top = '-9999px';
    menu.hidden = false;
    var rect = menu.getBoundingClientRect();
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    if (x + rect.width > vw) x = vw - rect.width - 4;
    if (y + rect.height > vh) y = Math.max(4, y - rect.height);
    if (x < 0) x = 4;
    if (y < 0) y = 4;
    menu.style.left = x + 'px';
    menu.style.top = y + 'px';
  }

  function hideStripContextMenu() {
    var menu = document.getElementById('ds-strip-context-menu');
    if (menu) menu.hidden = true;
    _ctxKnot = null;
  }

  // Bind strip context menu items (once, on first init)
  (function bindStripCtx() {
    // Close on click outside or Escape
    document.addEventListener('click', function (e) {
      var menu = document.getElementById('ds-strip-context-menu');
      if (menu && !menu.contains(e.target)) hideStripContextMenu();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') hideStripContextMenu();
    });

    // Edit Knot (open editor modal without leaving Designer)
    var editBtn = document.getElementById('ctx-strip-edit-knot');
    if (editBtn) {
      editBtn.addEventListener('click', function () {
        var knot = _ctxKnot;
        hideStripContextMenu();
        if (knot && window.editor && window.editor.openNodeEditor) {
          window.editor.openNodeEditor(knot);
        }
      });
    }

    // Rename Knot
    var renameBtn = document.getElementById('ctx-strip-rename-knot');
    if (renameBtn) {
      renameBtn.addEventListener('click', function () {
        var knot = _ctxKnot;
        hideStripContextMenu();
        if (!knot || !window.editor || !window.editor.renameKnot) return;
        var newName = prompt('Rename "' + knot + '" to:', knot);
        if (!newName || !newName.trim() || newName.trim() === knot) return;
        newName = newName.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/_+/g, '_');
        if (!newName) return;
        // Check uniqueness
        if (state.parsedData && state.parsedData.knots && state.parsedData.knots[newName]) {
          alert('A knot named "' + newName + '" already exists.');
          return;
        }
        if (window.designerPanel) window.designerPanel.suppressNextStoryEdited();
        var ok = window.editor.renameKnot(knot, newName);
        if (ok) {
          // Update scene data: rename scene key
          if (window.designerData) {
            var scene = window.designerData.getScene(knot);
            if (scene) {
              window.designerData.deleteScene(knot);
              scene.id = newName;
              window.designerData.setScene(newName, scene);
            }
          }
          render();
          navigateTo(newName);
        }
      });
    }

    // Send to Editor
    var sendBtn = document.getElementById('ctx-strip-send-to-editor');
    if (sendBtn) {
      sendBtn.addEventListener('click', function () {
        var knot = _ctxKnot;
        hideStripContextMenu();
        if (knot && window.workspace) {
          state.selectedKnot = knot;
          window.workspace.switchTo('editor');
          TSCore.emit('knot:selected', { name: knot });
          // Focus the knot in the graph
          if (window.storyGraph) {
            var cy = window.storyGraph.getCy();
            if (cy) {
              var node = cy.getElementById(knot);
              if (node.length) {
                cy.animate({ center: { eles: node }, zoom: cy.zoom() }, { duration: 300 });
                node.select();
              }
            }
          }
        }
      });
    }

    // Regenerate Scene
    var regenBtn = document.getElementById('ctx-strip-regenerate');
    if (regenBtn) {
      regenBtn.addEventListener('click', function () {
        var knot = _ctxKnot;
        hideStripContextMenu();
        if (knot && window.designerPanel) {
          navigateTo(knot);
          window.designerPanel.generateCurrentScene();
        }
      });
    }

    // Copy Layout
    var copyCtxBtn = document.getElementById('ctx-strip-copy-layout');
    if (copyCtxBtn) {
      copyCtxBtn.addEventListener('click', function () {
        var knot = _ctxKnot;
        hideStripContextMenu();
        if (knot && window.designerData) {
          window.designerData.copyLayout(knot);
          render();
          if (window.editor && window.editor.showToast) {
            window.editor.showToast('Layout copied from "' + knot + '"');
          }
        }
      });
    }

    // Paste Layout
    var pasteCtxBtn = document.getElementById('ctx-strip-paste-layout');
    if (pasteCtxBtn) {
      pasteCtxBtn.addEventListener('click', function () {
        var knot = _ctxKnot;
        hideStripContextMenu();
        if (knot && window.designerData && window.designerData.hasClipboardLayout()) {
          if (window.designerHistory) window.designerHistory.pushSceneSnapshot(knot, 'Paste layout');
          window.designerData.pasteLayout(knot);
          if (window.designerPanel) window.designerPanel.loadKnotScene(knot);
          if (window.editor && window.editor.showToast) {
            window.editor.showToast('Layout pasted to "' + knot + '"');
          }
        }
      });
    }

    // Add Scene After
    var addAfterBtn = document.getElementById('ctx-strip-add-scene-after');
    if (addAfterBtn) {
      addAfterBtn.addEventListener('click', function () {
        var knot = _ctxKnot;
        hideStripContextMenu();
        if (!knot || !window.editor || !window.editor.insertKnot) return;
        var name = prompt('New scene name:', knot + '_continued');
        if (!name || !name.trim()) return;
        name = name.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/_+/g, '_');
        if (!name) return;
        if (window.designerPanel) window.designerPanel.suppressNextStoryEdited();
        var created = window.editor.insertKnot(knot, { name: name, divert: 'END' });
        if (created) {
          // Regenerate source knot scene (it now has a continue choice)
          if (window.designerSceneGen && window.designerData) {
            var sourceScene = window.designerSceneGen.generateScene(knot);
            if (sourceScene) window.designerData.applyGeneration(knot, sourceScene);
          }
          // Auto-generate scene for the new knot
          if (window.designerSceneGen && window.designerData) {
            var scene = window.designerSceneGen.generateScene(created);
            if (scene) window.designerData.setScene(created, scene);
          }
          render();
          if (window.designerPanel) window.designerPanel.loadKnotScene(knot);
          navigateTo(created);
          if (window.editor.showToast) window.editor.showToast('Created scene "' + created + '" after "' + knot + '"');
        }
      });
    }

    // Add Branch / Choice
    var addBranchBtn = document.getElementById('ctx-strip-add-branch');
    if (addBranchBtn) {
      addBranchBtn.addEventListener('click', function () {
        var knot = _ctxKnot;
        hideStripContextMenu();
        if (!knot || !window.editor || !window.editor.addChoice) return;
        var text = prompt('Choice text:', 'Continue');
        if (!text || !text.trim()) return;
        if (window.designerPanel) window.designerPanel.suppressNextStoryEdited();
        var result = window.editor.addChoice(knot, text.trim(), null, { createTarget: true });
        if (result && result.target) {
          // Auto-generate scene for the target knot
          if (window.designerSceneGen) {
            var scene = window.designerSceneGen.generateScene(result.target);
            if (scene && window.designerData) window.designerData.setScene(result.target, scene);
          }
          // Regenerate current scene (it now has new choices)
          if (window.designerSceneGen && window.designerData) {
            var currentScene = window.designerSceneGen.generateScene(knot);
            if (currentScene) window.designerData.applyGeneration(knot, currentScene);
          }
          render();
          if (window.designerPanel) window.designerPanel.loadKnotScene(knot);
          if (window.editor.showToast) window.editor.showToast('Added choice "' + text.trim() + '" → ' + result.target);
        }
      });
    }

    // Delete Scene
    var deleteBtn = document.getElementById('ctx-strip-delete-scene');
    if (deleteBtn) {
      deleteBtn.addEventListener('click', function () {
        var knot = _ctxKnot;
        hideStripContextMenu();
        if (knot && window.designerData) {
          if (!confirm('Delete scene for "' + knot + '"? Widget data will be lost.')) return;
          window.designerData.deleteScene(knot);
          render();
          if (knot === _activeKnot && window.designerPanel) {
            window.designerPanel.loadKnotScene(knot);
          }
        }
      });
    }
  })();

  // ── Public API ────────────────────────────────────────────

  window.designerSceneStrip = {
    init: init,
    render: render,
    setActive: setActive,
    navigateTo: navigateTo,
    navigateRelative: navigateRelative
  };

  console.log('[TellStory] designer-scene-strip.js loaded');
})();
