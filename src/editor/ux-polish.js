/* ============================================================
   TellStory UX Polish
   1. Simple vs. Studio progressive disclosure toggle (TS-4a)
   2. 60-second interactive first-run walkthrough (TS-4b)
   3. Ctrl+K / Cmd+K Command Palette (TS-4c)
   4. Accessible modal focus-trap & menu keyboard helpers (TS-5a)
   Exposes: window.tellstoryUX
   ============================================================ */
(function () {
  'use strict';

  var UI_TIER_KEY = 'tellstory_ui_tier';
  var WALKTHROUGH_KEY = 'tellstory_walkthrough_done';

  // ── 1. Simple vs. Studio Progressive Disclosure ─────────────

  function getUiTier() {
    try {
      var saved = localStorage.getItem(UI_TIER_KEY);
      if (saved === 'studio' || saved === 'simple') return saved;
    } catch (e) { /* ignore */ }
    return 'simple';
  }

  function setUiTier(tier) {
    var next = tier === 'studio' ? 'studio' : 'simple';
    try { localStorage.setItem(UI_TIER_KEY, next); } catch (e) { /* ignore */ }
    applyUiTier(next);
    if (window.TSCore && window.TSCore.emit) {
      window.TSCore.emit('ui:tier-changed', { tier: next });
    }
    return next;
  }

  function toggleUiTier() {
    return setUiTier(getUiTier() === 'simple' ? 'studio' : 'simple');
  }

  function applyUiTier(tier) {
    tier = tier || getUiTier();
    if (typeof document === 'undefined' || !document.body) return;
    document.body.classList.toggle('ui-tier-simple', tier === 'simple');
    document.body.classList.toggle('ui-tier-studio', tier === 'studio');

    var btn = document.getElementById('btn-ui-tier-toggle');
    if (btn) {
      btn.textContent = tier === 'simple' ? 'Simple' : 'Studio';
      btn.setAttribute('aria-pressed', tier === 'studio' ? 'true' : 'false');
      btn.title = tier === 'simple'
        ? 'Simple Mode (Writer, Graph, Play) — click to switch to Studio Mode'
        : 'Studio Mode (all tools) — click to switch to Simple Mode';
    }
  }

  // ── 2. 60-Second Interactive Walkthrough ──────────────────

  var WALKTHROUGH_STEPS = [
    {
      title: '1. Create a Knot',
      body: 'Knots are scenes in your story. Click "Create Knot" below (or use Edit → Add Knot) to add a new scene.',
      actionLabel: 'Create Knot',
      run: function () {
        var btn = document.getElementById('btn-add-knot');
        if (btn) btn.click();
      }
    },
    {
      title: '2. Add a Choice',
      body: 'In Ink, choices start with * [Choice text] -> target_knot. Open Writer or the Node Inspector to add a branching choice.',
      actionLabel: 'Open Writer',
      run: function () {
        if (window.workspaceManager && window.workspaceManager.switchTo) {
          window.workspaceManager.switchTo('writer');
        } else {
          var el = document.querySelector('[data-ws-switch="writer"]');
          if (el) el.click();
        }
      }
    },
    {
      title: '3. Play Your Story',
      body: 'Test your branching narrative live in Play Mode at any time via Workspace → Play.',
      actionLabel: 'Play Story',
      run: function () {
        if (window.workspaceManager && window.workspaceManager.switchTo) {
          window.workspaceManager.switchTo('preview');
        } else {
          var el = document.querySelector('[data-ws-switch="preview"]');
          if (el) el.click();
        }
      }
    }
  ];

  var walkthroughEl = null;
  var walkthroughStep = 0;

  function renderWalkthrough() {
    if (!walkthroughEl) return;
    var step = WALKTHROUGH_STEPS[walkthroughStep];
    if (!step) return;
    walkthroughEl.innerHTML =
      '<div class="ts-walkthrough-header">' +
        '<span class="ts-walkthrough-badge">Quick Start · ' + (walkthroughStep + 1) + ' / ' + WALKTHROUGH_STEPS.length + '</span>' +
        '<button type="button" class="ts-walkthrough-close" id="ts-wt-skip" aria-label="Close walkthrough">&times;</button>' +
      '</div>' +
      '<h4 class="ts-walkthrough-title">' + step.title + '</h4>' +
      '<p class="ts-walkthrough-body">' + step.body + '</p>' +
      '<div class="ts-walkthrough-actions">' +
        '<button type="button" class="btn btn-secondary btn-small" id="ts-wt-action">' + step.actionLabel + '</button>' +
        '<div style="flex:1"></div>' +
        (walkthroughStep > 0 ? '<button type="button" class="btn btn-secondary btn-small" id="ts-wt-prev">Back</button>' : '') +
        (walkthroughStep < WALKTHROUGH_STEPS.length - 1
          ? '<button type="button" class="btn btn-primary btn-small" id="ts-wt-next">Next</button>'
          : '<button type="button" class="btn btn-primary btn-small" id="ts-wt-finish">Done</button>') +
      '</div>';

    var skipBtn = walkthroughEl.querySelector('#ts-wt-skip');
    var actionBtn = walkthroughEl.querySelector('#ts-wt-action');
    var prevBtn = walkthroughEl.querySelector('#ts-wt-prev');
    var nextBtn = walkthroughEl.querySelector('#ts-wt-next');
    var finishBtn = walkthroughEl.querySelector('#ts-wt-finish');

    if (skipBtn) skipBtn.addEventListener('click', closeWalkthrough);
    if (actionBtn) actionBtn.addEventListener('click', function () {
      if (step.run) step.run();
    });
    if (prevBtn) prevBtn.addEventListener('click', function () {
      walkthroughStep = Math.max(0, walkthroughStep - 1);
      renderWalkthrough();
    });
    if (nextBtn) nextBtn.addEventListener('click', function () {
      walkthroughStep = Math.min(WALKTHROUGH_STEPS.length - 1, walkthroughStep + 1);
      renderWalkthrough();
    });
    if (finishBtn) finishBtn.addEventListener('click', closeWalkthrough);
  }

  function startWalkthrough(stepIdx) {
    if (typeof document === 'undefined' || !document.body) return;
    walkthroughStep = stepIdx || 0;
    if (!walkthroughEl) {
      walkthroughEl = document.createElement('aside');
      walkthroughEl.id = 'ts-walkthrough-card';
      walkthroughEl.className = 'ts-walkthrough-card';
      walkthroughEl.setAttribute('role', 'region');
      walkthroughEl.setAttribute('aria-label', 'First-run walkthrough');
      document.body.appendChild(walkthroughEl);
    }
    walkthroughEl.hidden = false;
    renderWalkthrough();
  }

  function closeWalkthrough() {
    try { localStorage.setItem(WALKTHROUGH_KEY, '1'); } catch (e) { /* ignore */ }
    if (walkthroughEl) walkthroughEl.hidden = true;
  }

  function maybeStartFirstRunWalkthrough() {
    try {
      if (localStorage.getItem(WALKTHROUGH_KEY) === '1') return;
    } catch (e) { return; }
    startWalkthrough(0);
  }

  // ── 3. Ctrl+K / Cmd+K Command Palette ─────────────────────

  var paletteEl = null;
  var paletteActiveIdx = 0;
  var paletteFiltered = [];
  var lastFocusedBeforePalette = null;

  function buildCommandList() {
    var items = [];
    var st = window.TSCore && window.TSCore.state ? window.TSCore.state : {};

    // Knots
    if (st.parsedData && st.parsedData.knots) {
      var knotNames = Object.keys(st.parsedData.knots);
      for (var i = 0; i < knotNames.length; i++) {
        (function (knotName) {
          items.push({
            category: 'Knot',
            label: knotName,
            keywords: 'knot scene jump ' + knotName,
            run: function () {
              if (window.editor && window.editor.selectKnot) {
                window.editor.selectKnot(knotName);
              } else if (window.storyGraph && window.storyGraph.selectNode) {
                window.storyGraph.selectNode(knotName);
              }
            }
          });
        })(knotNames[i]);
      }
    }

    // Workspaces
    var workspaces = [
      { id: 'editor', label: 'Workspace: Graph' },
      { id: 'writer', label: 'Workspace: Writer' },
      { id: 'preview', label: 'Workspace: Play' },
      { id: 'designer', label: 'Workspace: Designer' },
      { id: 'characters', label: 'Workspace: Characters' },
      { id: 'publish', label: 'Workspace: Publish' },
      { id: 'assets', label: 'Workspace: Assets' }
    ];
    workspaces.forEach(function (ws) {
      items.push({
        category: 'Workspace',
        label: ws.label,
        keywords: ws.id + ' mode workspace',
        run: function () {
          var btn = document.querySelector('[data-ws-switch="' + ws.id + '"]');
          if (btn) btn.click();
        }
      });
    });

    // Layouts
    var layoutBtns = document.querySelectorAll('[data-layout]');
    for (var l = 0; l < layoutBtns.length; l++) {
      (function (btn) {
        items.push({
          category: 'Layout',
          label: 'Layout: ' + (btn.textContent || btn.getAttribute('data-layout')).trim(),
          keywords: 'layout graph ' + btn.getAttribute('data-layout'),
          run: function () { btn.click(); }
        });
      })(layoutBtns[l]);
    }

    // Themes
    var themeBtns = document.querySelectorAll('#theme-toolbar-list button, [data-theme]');
    if (themeBtns.length) {
      for (var t = 0; t < themeBtns.length; t++) {
        (function (btn) {
          items.push({
            category: 'Theme',
            label: 'Theme: ' + (btn.textContent || btn.getAttribute('data-theme') || 'Switch').trim(),
            keywords: 'theme color appearance',
            run: function () { btn.click(); }
          });
        })(themeBtns[t]);
      }
    } else {
      items.push({
        category: 'Theme',
        label: 'Toggle Dark / Light Theme',
        keywords: 'theme dark light',
        run: function () {
          var btn = document.getElementById('toggle-theme');
          if (btn) btn.click();
        }
      });
    }

    // Actions & Exports
    items.push(
      {
        category: 'Action',
        label: 'Add New Knot',
        keywords: 'create knot scene',
        run: function () { var b = document.getElementById('btn-add-knot'); if (b) b.click(); }
      },
      {
        category: 'Action',
        label: 'Validate Story',
        keywords: 'validate lint check errors',
        run: function () { var b = document.getElementById('btn-validate'); if (b) b.click(); }
      },
      {
        category: 'Export',
        label: 'Export Story',
        keywords: 'export html json ink',
        run: function () { var b = document.getElementById('btn-export'); if (b) b.click(); }
      },
      {
        category: 'Export',
        label: 'Export Full Project Backup (.tellstory.zip)',
        keywords: 'backup zip export project',
        run: function () {
          if (window.tellstoryProjectStore && window.tellstoryProjectStore.downloadFullBackup) {
            window.tellstoryProjectStore.downloadFullBackup();
          }
        }
      },
      {
        category: 'Action',
        label: 'Toggle Simple / Studio Mode',
        keywords: 'simple studio mode progressive disclosure',
        run: function () { toggleUiTier(); }
      },
      {
        category: 'Action',
        label: 'Open Settings',
        keywords: 'settings preferences ai storage',
        run: function () {
          if (window.settingsManager && window.settingsManager.openModal) window.settingsManager.openModal('general');
          else { var b = document.getElementById('btn-settings'); if (b) b.click(); }
        }
      },
      {
        category: 'Help',
        label: 'Start 60-Second Walkthrough',
        keywords: 'tutorial walkthrough help onboarding',
        run: function () { startWalkthrough(0); }
      }
    );

    // AI Actions
    if (window.aiPrompts && typeof window.aiPrompts.getAllCommands === 'function') {
      var cmds = window.aiPrompts.getAllCommands() || [];
      for (var c = 0; c < cmds.length; c++) {
        (function (cmd) {
          items.push({
            category: 'AI',
            label: (cmd.slug ? cmd.slug + ' — ' : '') + (cmd.label || cmd.id),
            keywords: 'ai ' + (cmd.slug || '') + ' ' + (cmd.label || ''),
            run: function () {
              var aiToggle = document.getElementById('btn-ai-toggle');
              if (aiToggle && document.getElementById('ai-panel') && document.getElementById('ai-panel').hidden) {
                aiToggle.click();
              }
              if (window.aiPanel && window.aiPanel.runCommand) {
                window.aiPanel.runCommand(cmd.id);
              }
            }
          });
        })(cmds[c]);
      }
    }

    return items;
  }

  function filterCommands(query) {
    var all = buildCommandList();
    var q = String(query || '').trim().toLowerCase();
    if (!q) return all.slice(0, 40);
    var terms = q.split(/\s+/);
    return all.filter(function (item) {
      var hay = (item.category + ' ' + item.label + ' ' + (item.keywords || '')).toLowerCase();
      for (var i = 0; i < terms.length; i++) {
        if (hay.indexOf(terms[i]) === -1) return false;
      }
      return true;
    }).slice(0, 40);
  }

  function renderPaletteList() {
    if (!paletteEl) return;
    var listEl = paletteEl.querySelector('#ts-cp-list');
    if (!listEl) return;
    if (!paletteFiltered.length) {
      listEl.innerHTML = '<div class="ts-cp-empty">No matching commands or knots.</div>';
      return;
    }
    var html = '';
    for (var i = 0; i < paletteFiltered.length; i++) {
      var item = paletteFiltered[i];
      html += '<button type="button" class="ts-cp-item' + (i === paletteActiveIdx ? ' active' : '') + '" role="option" aria-selected="' + (i === paletteActiveIdx ? 'true' : 'false') + '" data-cp-idx="' + i + '">' +
        '<span class="ts-cp-cat">' + item.category + '</span>' +
        '<span class="ts-cp-label">' + (window.TSCore ? window.TSCore.escapeHtml(item.label) : item.label) + '</span>' +
      '</button>';
    }
    listEl.innerHTML = html;

    var btns = listEl.querySelectorAll('.ts-cp-item');
    for (var b = 0; b < btns.length; b++) {
      btns[b].addEventListener('click', function () {
        var idx = parseInt(this.getAttribute('data-cp-idx'), 10);
        executePaletteItem(idx);
      });
    }
  }

  function executePaletteItem(idx) {
    var item = paletteFiltered[idx];
    closeCommandPalette();
    if (item && typeof item.run === 'function') item.run();
  }

  function openCommandPalette() {
    if (typeof document === 'undefined' || !document.body) return;
    lastFocusedBeforePalette = document.activeElement;
    if (!paletteEl) {
      paletteEl = document.createElement('div');
      paletteEl.id = 'ts-command-palette';
      paletteEl.className = 'node-editor-modal ts-cp-modal';
      paletteEl.setAttribute('role', 'dialog');
      paletteEl.setAttribute('aria-modal', 'true');
      paletteEl.setAttribute('aria-label', 'Command Palette');
      paletteEl.innerHTML =
        '<div class="node-editor-backdrop" id="ts-cp-backdrop"></div>' +
        '<div class="ts-cp-dialog">' +
          '<div class="ts-cp-input-wrap">' +
            '<input type="text" id="ts-cp-input" class="ts-cp-input" placeholder="Type a command, knot, layout, theme, or AI action..." aria-label="Search commands">' +
          '</div>' +
          '<div id="ts-cp-list" class="ts-cp-list" role="listbox"></div>' +
        '</div>';
      document.body.appendChild(paletteEl);

      paletteEl.querySelector('#ts-cp-backdrop').addEventListener('click', closeCommandPalette);
      var inputEl = paletteEl.querySelector('#ts-cp-input');
      inputEl.addEventListener('input', function () {
        paletteActiveIdx = 0;
        paletteFiltered = filterCommands(this.value);
        renderPaletteList();
      });
      inputEl.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (paletteFiltered.length) paletteActiveIdx = (paletteActiveIdx + 1) % paletteFiltered.length;
          renderPaletteList();
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (paletteFiltered.length) paletteActiveIdx = (paletteActiveIdx - 1 + paletteFiltered.length) % paletteFiltered.length;
          renderPaletteList();
        } else if (e.key === 'Enter') {
          e.preventDefault();
          executePaletteItem(paletteActiveIdx);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          closeCommandPalette();
        }
      });
    }

    paletteEl.hidden = false;
    var inp = paletteEl.querySelector('#ts-cp-input');
    if (inp) {
      inp.value = '';
      paletteActiveIdx = 0;
      paletteFiltered = filterCommands('');
      renderPaletteList();
      setTimeout(function () { inp.focus(); }, 10);
    }
  }

  function closeCommandPalette() {
    if (paletteEl) paletteEl.hidden = true;
    if (lastFocusedBeforePalette && typeof lastFocusedBeforePalette.focus === 'function') {
      try { lastFocusedBeforePalette.focus(); } catch (e) { /* ignore */ }
    }
  }

  // ── 4. Modal Focus Trap & Menu Keyboard Navigation ────────

  function trapFocusInVisibleModals(e) {
    if (e.key !== 'Tab') return;
    var modals = document.querySelectorAll('.node-editor-modal:not([hidden]), .modal:not([hidden])');
    if (!modals.length) return;
    var activeModal = modals[modals.length - 1];
    var focusable = activeModal.querySelectorAll('button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])');
    if (!focusable.length) return;
    var first = focusable[0];
    var last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  function bindMenuKeyboardNav() {
    var triggers = document.querySelectorAll('.menu-trigger');
    for (var i = 0; i < triggers.length; i++) {
      triggers[i].addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          var menuItem = this.closest('.menu-item');
          if (!menuItem) return;
          menuItem.classList.add('open');
          var firstAction = menuItem.querySelector('.menu-dropdown .menu-action');
          if (firstAction) firstAction.focus();
        } else if (e.key === 'Escape') {
          var openMenus = document.querySelectorAll('.menu-item.open');
          for (var m = 0; m < openMenus.length; m++) openMenus[m].classList.remove('open');
        }
      });
    }

    var dropdowns = document.querySelectorAll('.menu-dropdown');
    for (var d = 0; d < dropdowns.length; d++) {
      dropdowns[d].addEventListener('keydown', function (e) {
        var items = Array.prototype.slice.call(this.querySelectorAll('.menu-action:not([disabled])'));
        var idx = items.indexOf(document.activeElement);
        if (e.key === 'ArrowDown' && items.length) {
          e.preventDefault();
          items[(idx + 1) % items.length].focus();
        } else if (e.key === 'ArrowUp' && items.length) {
          e.preventDefault();
          items[(idx - 1 + items.length) % items.length].focus();
        } else if (e.key === 'Escape') {
          var menuItem = this.closest('.menu-item');
          if (menuItem) {
            menuItem.classList.remove('open');
            var trig = menuItem.querySelector('.menu-trigger');
            if (trig) trig.focus();
          }
        }
      });
    }
  }

  function init() {
    applyUiTier(getUiTier());

    var tierBtn = document.getElementById('btn-ui-tier-toggle');
    if (tierBtn) tierBtn.addEventListener('click', toggleUiTier);

    var cpBtn = document.getElementById('btn-command-palette');
    if (cpBtn) cpBtn.addEventListener('click', openCommandPalette);

    var wtBtn = document.getElementById('btn-walkthrough');
    if (wtBtn) wtBtn.addEventListener('click', function () { startWalkthrough(0); });

    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (paletteEl && !paletteEl.hidden) closeCommandPalette();
        else openCommandPalette();
        return;
      }
      trapFocusInVisibleModals(e);
    });

    bindMenuKeyboardNav();
    maybeStartFirstRunWalkthrough();
  }

  var _initialized = false;
  function safeInit() {
    if (_initialized) return;
    _initialized = true;
    init();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading' && !document.body) {
      document.addEventListener('DOMContentLoaded', safeInit);
    } else {
      safeInit();
    }
  }

  window.tellstoryUX = {
    getUiTier: getUiTier,
    setUiTier: setUiTier,
    toggleUiTier: toggleUiTier,
    startWalkthrough: startWalkthrough,
    closeWalkthrough: closeWalkthrough,
    openCommandPalette: openCommandPalette,
    closeCommandPalette: closeCommandPalette,
    filterCommands: filterCommands
  };

  console.log('[TellStory] ux-polish.js loaded');
})();
