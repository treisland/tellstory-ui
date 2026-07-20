/* ============================================================
   TellStory — Workspace Manager
   Manages separate UI layouts for Editor, Designer, and Preview.
   Each workspace owns its own left, center, right, and bottom panels.
   Exposes: window.workspace
   ============================================================ */
(function () {
  'use strict';

  var _activeWorkspace = 'editor';
  var _appLayout = null;
  var _modeBadge = null;

  // Display names for workspace badge
  var WS_DISPLAY_NAMES = {
    editor: 'Graph',
    writer: 'Writer',
    publish: 'Publish',
    designer: 'Designer',
    characters: 'Characters',
    assets: 'Assets',
    preview: 'Play'
  };

  // Panel content elements keyed by workspace, populated during init
  // { editor: { left: el, center: el, right: el, bottom: el }, ... }
  var _panels = {};

  // Callbacks registered by modules for workspace activation/deactivation
  var _hooks = {
    // workspace: { activate: [fn, ...], deactivate: [fn, ...] }
  };

  // ── Initialization ─────────────────────────────────────────

  function init() {
    _appLayout = document.getElementById('app-layout');
    if (!_appLayout) return;

    // Set initial workspace
    _appLayout.setAttribute('data-workspace', _activeWorkspace);

    // Discover panel content elements by data-ws attribute
    var wsContents = document.querySelectorAll('[data-ws]');
    for (var i = 0; i < wsContents.length; i++) {
      var el = wsContents[i];
      var ws = el.getAttribute('data-ws');
      var slot = el.getAttribute('data-ws-slot');
      if (!ws || !slot) continue;

      if (!_panels[ws]) _panels[ws] = {};
      _panels[ws][slot] = el;
    }

    // Mode badge
    _modeBadge = document.getElementById('ws-mode-badge');
    updateBadge();

    // Bind workspace menu items
    var menuItems = document.querySelectorAll('.ws-menu-item');
    for (var m = 0; m < menuItems.length; m++) {
      menuItems[m].addEventListener('click', function () {
        var targetWs = this.getAttribute('data-ws-switch');
        if (targetWs) switchTo(targetWs);
      });
    }

    // Apply initial visibility
    applyVisibility();

    console.log('[TellStory] workspace.js initialized — active: ' + _activeWorkspace);
  }

  // ── Switch Workspace ──────────────────────────────────────

  function switchTo(workspaceName) {
    if (workspaceName === _activeWorkspace) return;

    var prev = _activeWorkspace;

    // Deactivate current workspace
    runHooks(prev, 'deactivate');

    _activeWorkspace = workspaceName;
    _appLayout.setAttribute('data-workspace', workspaceName);

    // Update mode badge
    updateBadge();

    // Show/hide panel content
    applyVisibility();

    // Update workspace menu checkmarks
    var checks = document.querySelectorAll('.ws-menu-check');
    for (var c = 0; c < checks.length; c++) {
      checks[c].textContent = checks[c].getAttribute('data-ws-active') === workspaceName ? '\u2713' : '';
    }

    // Activate new workspace
    runHooks(workspaceName, 'activate');

    // Update shared state
    window.TSCore.state.designerMode = (workspaceName === 'designer');

    // Emit event
    TSCore.emit('workspace:changed', { workspace: workspaceName, previous: prev });
  }

  // ── Panel Visibility ──────────────────────────────────────

  function applyVisibility() {
    // Only target elements with both data-ws and data-ws-slot (panel content, not buttons)
    var allContent = document.querySelectorAll('[data-ws][data-ws-slot]');
    for (var i = 0; i < allContent.length; i++) {
      var el = allContent[i];
      var ws = el.getAttribute('data-ws');
      if (ws === _activeWorkspace) {
        el.style.display = '';
        el.removeAttribute('hidden');
      } else {
        el.style.display = 'none';
      }
    }
  }

  // ── Badge ─────────────────────────────────────────────────

  function updateBadge() {
    if (!_modeBadge) return;
    _modeBadge.textContent = WS_DISPLAY_NAMES[_activeWorkspace] || _activeWorkspace;
  }

  // ── Hooks ─────────────────────────────────────────────────
  // Modules register activate/deactivate callbacks

  function onActivate(workspaceName, fn) {
    if (!_hooks[workspaceName]) _hooks[workspaceName] = { activate: [], deactivate: [] };
    _hooks[workspaceName].activate.push(fn);
  }

  function onDeactivate(workspaceName, fn) {
    if (!_hooks[workspaceName]) _hooks[workspaceName] = { activate: [], deactivate: [] };
    _hooks[workspaceName].deactivate.push(fn);
  }

  function runHooks(workspaceName, phase) {
    var hooks = _hooks[workspaceName];
    if (!hooks || !hooks[phase]) return;
    for (var i = 0; i < hooks[phase].length; i++) {
      try {
        hooks[phase][i]();
      } catch (e) {
        console.error('[Workspace] Hook error (' + workspaceName + '.' + phase + '):', e);
      }
    }
  }

  // ── Public API ────────────────────────────────────────────

  window.workspace = {
    init: init,
    switchTo: switchTo,
    onActivate: onActivate,
    onDeactivate: onDeactivate,
    getActive: function () { return _activeWorkspace; },
    isActive: function (ws) { return _activeWorkspace === ws; }
  };

  console.log('[TellStory] workspace.js loaded');
})();
