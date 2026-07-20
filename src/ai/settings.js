/* ============================================================
   TellStory UI — Unified Settings Manager
   Facade over localStorage (General/Editor) and IndexedDB (AI/Story).
   Loaded after ai-store.js and before ai-panel.js.
   ============================================================ */
(function () {
  'use strict';

  // ── Keys & Defaults ───────────────────────────────────────

  var LS_PREFIX = 'tellstory_';

  var DEFAULTS = {
    // General
    theme:            'dark',
    fontSize:         13,
    layout:           'dagre',
    viewMode:         'standard',
    autosaveEnabled:  true,
    restorePanels:    true,
    // Editor
    defaultKnotType:  '',
    showMinimap:      true,
    graphAnimation:   true,
    typeFilters:      null,  // null = all types active
    // AssetLibrary
    assetLibraryEnabled: false,
    assetLibraryBaseUrl: '',
    assetLibraryToken: ''
  };

  var cache = {};
  var sourceMap = {};
  var modalEl = null;
  var activeCategory = 'general';

  // AI settings loaded from IndexedDB (via aiStore)
  var aiSettings = null;
  // Story lore loaded from IndexedDB (per-story)
  var storyLore = null;
  var currentStoryName = '';

  // ── localStorage helpers ──────────────────────────────────

  function lsGet(key) {
    try { return localStorage.getItem(LS_PREFIX + key); } catch (e) { return null; }
  }

  function lsSet(key, value) {
    try { localStorage.setItem(LS_PREFIX + key, value); } catch (e) { /* ignore */ }
  }

  function hasLocal(key) {
    return lsGet(key) !== null;
  }

  function markSource(settingKey, source) {
    sourceMap[settingKey] = source || 'default';
  }

  function getRuntimeAssetDefaults() {
    if (window.tellstoryRuntimeConfig && window.tellstoryRuntimeConfig.getAssetLibraryDefaults) {
      return window.tellstoryRuntimeConfig.getAssetLibraryDefaults() || {};
    }
    return {};
  }

  // ── Cache management ──────────────────────────────────────

  function loadCache() {
    cache.theme = lsGet('theme') || DEFAULTS.theme;
    cache.fontSize = parseInt(lsGet('font_size'), 10) || DEFAULTS.fontSize;
    cache.layout = lsGet('layout') || DEFAULTS.layout;
    cache.viewMode = lsGet('view_mode') || DEFAULTS.viewMode;
    cache.autosaveEnabled = lsGet('autosave_enabled') !== '0';
    cache.restorePanels = lsGet('restore_panels') !== '0';

    cache.defaultKnotType = lsGet('default_knot_type') || DEFAULTS.defaultKnotType;
    cache.showMinimap = lsGet('show_minimap') !== '0';
    cache.graphAnimation = lsGet('graph_animation') !== '0';

    var runtimeAsset = getRuntimeAssetDefaults();
    if (hasLocal('asset_library_enabled')) {
      cache.assetLibraryEnabled = lsGet('asset_library_enabled') === '1';
      markSource('assetLibraryEnabled', 'local');
    } else if (runtimeAsset.enabled === true || runtimeAsset.enabled === false) {
      cache.assetLibraryEnabled = runtimeAsset.enabled;
      markSource('assetLibraryEnabled', 'runtime');
    } else {
      cache.assetLibraryEnabled = DEFAULTS.assetLibraryEnabled;
      markSource('assetLibraryEnabled', 'default');
    }

    if (hasLocal('asset_library_base_url')) {
      cache.assetLibraryBaseUrl = lsGet('asset_library_base_url') || '';
      markSource('assetLibraryBaseUrl', 'local');
    } else if (runtimeAsset.baseUrl) {
      cache.assetLibraryBaseUrl = runtimeAsset.baseUrl;
      markSource('assetLibraryBaseUrl', 'runtime');
    } else {
      cache.assetLibraryBaseUrl = DEFAULTS.assetLibraryBaseUrl;
      markSource('assetLibraryBaseUrl', 'default');
    }

    cache.assetLibraryToken = lsGet('asset_library_token') || '';
    markSource('assetLibraryToken', hasLocal('asset_library_token') ? 'local' : 'default');

    var savedFilters = lsGet('type_filters');
    if (savedFilters) {
      try { cache.typeFilters = JSON.parse(savedFilters); } catch (e) { cache.typeFilters = null; }
    } else {
      cache.typeFilters = null;
    }
  }

  // ── Public get/set ────────────────────────────────────────

  function get(key) {
    return cache.hasOwnProperty(key) ? cache[key] : DEFAULTS[key];
  }

  function set(key, value) {
    var old = cache[key];
    cache[key] = value;

    var lsKey = key.replace(/([A-Z])/g, function (m) { return '_' + m.toLowerCase(); });
    if (typeof value === 'boolean') {
      lsSet(lsKey, value ? '1' : '0');
    } else if (typeof value === 'object') {
      lsSet(lsKey, JSON.stringify(value));
    } else {
      lsSet(lsKey, String(value));
    }
    markSource(key, 'local');

    if (old !== value && window.TSCore) {
      window.TSCore.emit('settings:changed', { key: key, value: value, old: old });
      syncSettingsToCloud();
    }
  }

  // ── AI Settings access ────────────────────────────────────

  function getAISettings() { return aiSettings; }

  function setAISettings(s) { aiSettings = s; syncSettingsToCloud(); }

  function getLore() { return storyLore; }

  function setLore(b) { storyLore = b; }

  function setCurrentStoryName(name) { currentStoryName = name || ''; }

  function getSource(key) {
    return sourceMap[key] || 'default';
  }

  function getSourceLabel(key) {
    var src = getSource(key);
    if (src === 'runtime') return 'deployment default';
    if (src === 'local') return 'saved in this browser';
    return 'app default';
  }

  // ── Apply settings to running app ─────────────────────────

  function applyTheme(name) {
    if (window.editor && window.editor.setTheme) {
      window.editor.setTheme(name);
    }
  }

  function applyFontSize(size) {
    document.documentElement.style.setProperty('--editor-font-size', size + 'px');
    lsSet('font_size', size);
  }

  function applyMinimap(show) {
    var minimap = document.getElementById('minimap');
    if (minimap) minimap.style.display = show ? '' : 'none';
  }

  function applyTypeFilters(filters) {
    if (!window.TSCore) return;
    if (filters && Array.isArray(filters)) {
      window.TSCore.state.activeTypes = new Set(filters);
    } else {
      window.TSCore.state.activeTypes = new Set(window.TSCore.ALL_KNOT_TYPES);
    }
  }

  // ── HTML Builders ─────────────────────────────────────────

  var CATEGORIES = [
    { id: 'general', label: 'General',      icon: '\u2699' },
    { id: 'editor',  label: 'Editor',       icon: '\u270E' },
    { id: 'ai',      label: 'AI Assistant',  icon: '\uD83E\uDD16' },
    { id: 'story',   label: 'Lore',          icon: '\uD83D\uDCD6' },
    { id: 'assets',  label: 'Assets',        icon: '\u25A3' },
    { id: 'storage', label: 'Storage',       icon: '\uD83D\uDCBE' }
  ];

  var AVAILABLE_THEMES = [
    { value: 'dark',           label: 'Dark' },
    { value: 'light',          label: 'Light' },
    { value: 'midnight',       label: 'Midnight' },
    { value: 'solarized',      label: 'Solarized' },
    { value: 'high-contrast',  label: 'Hi-Contrast' },
    { value: 'dracula',        label: 'Dracula' },
    { value: 'nord',           label: 'Nord' },
    { value: 'monokai',        label: 'Monokai' },
    { value: 'forest',         label: 'Forest' },
    { value: 'ocean',          label: 'Ocean' },
    { value: 'sunset',         label: 'Sunset' }
  ];

  var AVAILABLE_LAYOUTS = [
    { value: 'dagre',           label: 'Dagre (L\u2192R)' },
    { value: 'dagre-tb',        label: 'Dagre (T\u2192B)' },
    { value: 'breadthfirst',    label: 'Breadthfirst' },
    { value: 'cose',            label: 'Force-directed' },
    { value: 'circle',          label: 'Circle' },
    { value: 'concentric',      label: 'Concentric' },
    { value: 'grid',            label: 'Grid' },
    { value: 'timeline',        label: 'Timeline (by day)' },
    { value: 'character-lanes', label: 'Character lanes' }
  ];

  var AVAILABLE_VIEW_MODES = [
    { value: 'standard',   label: 'Standard' },
    { value: 'zen',        label: 'Zen' },
    { value: 'fullscreen', label: 'Fullscreen' }
  ];

  function esc(str) {
    return window.TSCore ? window.TSCore.escapeHtml(String(str)) : String(str);
  }

  function buildSelectOptions(options, selected) {
    var html = '';
    for (var i = 0; i < options.length; i++) {
      var sel = options[i].value === selected ? ' selected' : '';
      html += '<option value="' + esc(options[i].value) + '"' + sel + '>' + esc(options[i].label) + '</option>';
    }
    return html;
  }

  function buildKnotTypeOptions(selected) {
    var types = window.TSCore ? window.TSCore.ALL_KNOT_TYPES : [];
    var registry = window.TSCore ? window.TSCore.KNOT_TYPE_REGISTRY : {};
    var html = '<option value="">(Auto-detect)</option>';
    for (var i = 0; i < types.length; i++) {
      var sel = types[i] === selected ? ' selected' : '';
      var label = registry[types[i]] ? registry[types[i]].displayName : types[i];
      html += '<option value="' + esc(types[i]) + '"' + sel + '>' + esc(label) + '</option>';
    }
    return html;
  }

  // ── Section builders ──────────────────────────────────────

  function buildGeneralSection() {
    return '<section id="settings-general" class="settings-section">' +
      '<h4>Appearance</h4>' +
      '<div class="form-group">' +
        '<label class="form-label">Theme</label>' +
        '<select id="settings-theme" class="form-input">' + buildSelectOptions(AVAILABLE_THEMES, cache.theme) + '</select>' +
      '</div>' +
      '<div class="form-group">' +
        '<label class="form-label">Font Size <span id="settings-font-value">' + cache.fontSize + 'px</span></label>' +
        '<input type="range" id="settings-font-size" class="form-range" min="9" max="24" step="1" value="' + cache.fontSize + '">' +
      '</div>' +
      '<h4>Layout</h4>' +
      '<div class="form-group">' +
        '<label class="form-label">Default Graph Layout</label>' +
        '<select id="settings-layout" class="form-input">' + buildSelectOptions(AVAILABLE_LAYOUTS, cache.layout) + '</select>' +
      '</div>' +
      '<div class="form-group">' +
        '<label class="form-label">Default View Mode</label>' +
        '<select id="settings-view-mode" class="form-input">' + buildSelectOptions(AVAILABLE_VIEW_MODES, cache.viewMode) + '</select>' +
      '</div>' +
      '<h4>Behavior</h4>' +
      '<div class="form-group">' +
        '<label class="form-label-check"><input type="checkbox" id="settings-autosave"' + (cache.autosaveEnabled ? ' checked' : '') + '> Enable auto-save</label>' +
      '</div>' +
      '<div class="form-group">' +
        '<label class="form-label-check"><input type="checkbox" id="settings-restore-panels"' + (cache.restorePanels ? ' checked' : '') + '> Restore panel state on load</label>' +
      '</div>' +
      '<div class="form-group" style="margin-top:16px">' +
        '<button class="btn btn-secondary btn-small" id="settings-reset-tips">Reset Tips &amp; Tutorials</button>' +
      '</div>' +
    '</section>';
  }

  function buildEditorSection() {
    return '<section id="settings-editor" class="settings-section" hidden>' +
      '<h4>Defaults</h4>' +
      '<div class="form-group">' +
        '<label class="form-label">Default Knot Type for New Nodes</label>' +
        '<select id="settings-default-knot-type" class="form-input">' + buildKnotTypeOptions(cache.defaultKnotType) + '</select>' +
        '<p class="form-hint">Used when adding a new knot. Auto-detect uses parser heuristics.</p>' +
      '</div>' +
      '<h4>Graph</h4>' +
      '<div class="form-group">' +
        '<label class="form-label-check"><input type="checkbox" id="settings-minimap"' + (cache.showMinimap ? ' checked' : '') + '> Show minimap</label>' +
      '</div>' +
      '<div class="form-group">' +
        '<label class="form-label-check"><input type="checkbox" id="settings-animation"' + (cache.graphAnimation ? ' checked' : '') + '> Animate graph layout</label>' +
        '<p class="form-hint">Disable for better performance on large stories.</p>' +
      '</div>' +
    '</section>';
  }

  function getDefaultSystemPrompt() {
    return (window.ai && window.ai.DEFAULT_SYSTEM_PROMPT) ? window.ai.DEFAULT_SYSTEM_PROMPT : '';
  }

  function buildAISection() {
    var s = aiSettings || {};
    var provider = s.provider || 'anthropic';
    var providerConfig = (s.providers && s.providers[provider]) || {};
    var temp = s.temperature !== undefined ? s.temperature : 0.7;
    var depth = s.contextDepth || 2;
    // Show stored prompt if set, otherwise show the built-in default
    var systemPromptValue = s.systemPrompt || getDefaultSystemPrompt();

    return '<section id="settings-ai" class="settings-section" hidden>' +
      '<h4>Provider</h4>' +
      '<div class="form-group">' +
        '<select id="settings-ai-provider" class="form-input">' +
          '<option value="anthropic"' + (provider === 'anthropic' ? ' selected' : '') + '>Anthropic (Claude)</option>' +
          '<option value="openai"' + (provider === 'openai' ? ' selected' : '') + '>OpenAI</option>' +
          '<option value="gemini"' + (provider === 'gemini' ? ' selected' : '') + '>Google Gemini</option>' +
          '<option value="ollama"' + (provider === 'ollama' ? ' selected' : '') + '>Ollama (local)</option>' +
          '<option value="openrouter"' + (provider === 'openrouter' ? ' selected' : '') + '>OpenRouter</option>' +
        '</select>' +
      '</div>' +
      '<div class="form-group">' +
        '<label class="form-label">API Key</label>' +
        '<input type="password" id="settings-ai-api-key" class="form-input" placeholder="Enter your API key..." value="' + esc(providerConfig.apiKey || '') + '">' +
        '<p class="form-hint">Your key is stored locally in IndexedDB. Never sent anywhere except the provider API.</p>' +
      '</div>' +
      '<div class="form-group" id="settings-ai-base-url-group" style="display:' + (provider === 'ollama' ? '' : 'none') + '">' +
        '<label class="form-label">Ollama Base URL</label>' +
        '<div style="display:flex;gap:6px">' +
          '<input type="text" id="settings-ai-base-url" class="form-input" value="' + esc(providerConfig.baseUrl || 'http://localhost:11434') + '" style="flex:1">' +
          '<button class="btn btn-secondary btn-small" id="settings-ai-fetch-models">Fetch Models</button>' +
        '</div>' +
        '<p class="form-hint">For the homelab HTTPS app, use https://ollama.lan. Raw http://192.168.x.x URLs can trigger browser CORS or mixed-content failures.</p>' +
      '</div>' +
      '<div class="form-group">' +
        '<label class="form-label">Model</label>' +
        '<select id="settings-ai-model" class="form-input"></select>' +
      '</div>' +
      '<h4>Generation</h4>' +
      '<div class="form-group">' +
        '<label class="form-label">Temperature <span id="settings-ai-temp-value">' + temp + '</span></label>' +
        '<input type="range" id="settings-ai-temperature" min="0" max="1" step="0.1" value="' + temp + '" class="form-range">' +
      '</div>' +
      '<div class="form-group">' +
        '<label class="form-label">Max Tokens</label>' +
        '<input type="number" id="settings-ai-max-tokens" class="form-input" value="' + (s.maxTokens || 4096) + '" min="256" max="16384" step="256">' +
      '</div>' +
      '<div class="form-group">' +
        '<label class="form-label">Writing Style</label>' +
        '<select id="settings-ai-tone" class="form-input">' +
          '<option value=""' + (!(s.tonePreset) ? ' selected' : '') + '>None (default)</option>' +
          '<option value="noir"' + (s.tonePreset === 'noir' ? ' selected' : '') + '>Noir</option>' +
          '<option value="whimsical"' + (s.tonePreset === 'whimsical' ? ' selected' : '') + '>Whimsical</option>' +
          '<option value="horror"' + (s.tonePreset === 'horror' ? ' selected' : '') + '>Horror</option>' +
          '<option value="literary"' + (s.tonePreset === 'literary' ? ' selected' : '') + '>Literary</option>' +
          '<option value="gothic"' + (s.tonePreset === 'gothic' ? ' selected' : '') + '>Gothic</option>' +
          '<option value="minimalist"' + (s.tonePreset === 'minimalist' ? ' selected' : '') + '>Minimalist</option>' +
          '<option value="pulp"' + (s.tonePreset === 'pulp' ? ' selected' : '') + '>Pulp Adventure</option>' +
          '<option value="fairy_tale"' + (s.tonePreset === 'fairy_tale' ? ' selected' : '') + '>Fairy Tale</option>' +
        '</select>' +
      '</div>' +
      '<div class="form-group">' +
        '<label class="form-label">Context Depth <span id="settings-ai-depth-value">' + depth + '</span> hops</label>' +
        '<input type="range" id="settings-ai-context-depth" min="1" max="3" step="1" value="' + depth + '" class="form-range">' +
        '<p class="form-hint">How many hops of neighboring scenes to include in AI context.</p>' +
      '</div>' +
      '<h4>Custom Instructions</h4>' +
      '<div class="form-group">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px">' +
          '<label class="form-label" style="margin-bottom:0">Custom Instructions</label>' +
          '<button class="btn btn-link btn-small" id="settings-ai-revert-prompt" title="Clear custom instructions">Clear</button>' +
        '</div>' +
        '<textarea id="settings-ai-system-prompt" class="form-input" rows="6" placeholder="Additional instructions for the AI (e.g. writing style, genre conventions, story rules)...">' + esc(s.systemPrompt || '') + '</textarea>' +
        '<p class="form-hint">Added on top of the built-in Ink syntax rules. The AI always knows Ink syntax \u2014 use this for story-specific guidance.</p>' +
      '</div>' +
      '<div class="form-group">' +
        '<label class="form-label">Extra Notes</label>' +
        '<textarea id="settings-ai-custom-prompt" class="form-input" rows="3" placeholder="Per-project notes appended to every AI request...">' + esc(s.customSystemPrompt || '') + '</textarea>' +
        '<p class="form-hint">Short notes appended after custom instructions (e.g. "avoid cliches", "keep scenes under 200 words").</p>' +
      '</div>' +
      '<h4>Custom Actions</h4>' +
      '<p class="form-hint" style="margin-bottom:8px">Create reusable actions. Template vars: {knotName} {knotSource} {selectedText} {characters} {variables} {storyOverview} {knotType} {chapterName} {storyGraph}</p>' +
      '<div id="settings-ai-custom-actions-list"></div>' +
      '<div style="display:flex;gap:8px;margin-top:4px">' +
        '<button class="btn btn-link btn-small" id="settings-ai-add-custom-action">+ Add Action</button>' +
        '<button class="btn btn-link btn-small" id="settings-ai-browse-library">Browse Library</button>' +
      '</div>' +
    '</section>';
  }

  function buildStorySection() {
    var b = storyLore || {};
    return '<section id="settings-story" class="settings-section" hidden>' +
      '<p class="form-hint" style="margin-bottom:12px">Persistent context the AI receives with every request. Auto-populates when you load a story.</p>' +
      '<div class="form-group">' +
        '<label class="form-label">Characters</label>' +
        '<textarea id="settings-lore-characters" class="form-input" rows="3" placeholder="Main characters, their traits, relationships...">' + esc(b.characters || '') + '</textarea>' +
      '</div>' +
      '<div class="form-group">' +
        '<label class="form-label">Setting</label>' +
        '<textarea id="settings-lore-setting" class="form-input" rows="2" placeholder="World, time period, locations...">' + esc(b.setting || '') + '</textarea>' +
      '</div>' +
      '<div class="form-group">' +
        '<label class="form-label">Tone & Style</label>' +
        '<textarea id="settings-lore-tone" class="form-input" rows="2" placeholder="Writing style, mood, genre conventions...">' + esc(b.tone || '') + '</textarea>' +
      '</div>' +
      '<div class="form-group">' +
        '<label class="form-label">Plot Points</label>' +
        '<textarea id="settings-lore-plot-points" class="form-input" rows="3" placeholder="Key plot points, story beats...">' + esc(b.plotPoints || '') + '</textarea>' +
      '</div>' +
      '<div class="form-group">' +
        '<label class="form-label">Conventions</label>' +
        '<textarea id="settings-lore-conventions" class="form-input" rows="2" placeholder="Naming conventions, Ink patterns used...">' + esc(b.conventions || '') + '</textarea>' +
      '</div>' +
      '<div class="form-group">' +
        '<label class="form-label">Custom Notes</label>' +
        '<textarea id="settings-lore-custom" class="form-input" rows="2" placeholder="Anything else the AI should know...">' + esc(b.custom || '') + '</textarea>' +
      '</div>' +
      '<div class="form-group" style="margin-top:8px;display:flex;gap:8px;align-items:center">' +
        '<button class="btn btn-accent btn-small" id="settings-lore-auto">Auto-Extract</button>' +
        '<button class="btn btn-accent btn-small" id="settings-lore-ai">' +
          '<span id="settings-lore-ai-label">Enhance with AI</span>' +
          '<span id="settings-lore-ai-spinner" class="settings-lore-spinner" style="display:none"></span>' +
        '</button>' +
        '<span id="settings-lore-ai-status" class="form-hint" style="margin:0"></span>' +
      '</div>' +
    '</section>';
  }

  function buildAssetsSection() {
    var runtimeSource = window.tellstoryRuntimeConfig && window.tellstoryRuntimeConfig.getSource ? window.tellstoryRuntimeConfig.getSource() : 'default';
    return '<section id="settings-assets" class="settings-section" hidden>' +
      '<h4>AssetLibrary</h4>' +
      '<div class="form-group">' +
        '<label class="form-label-check"><input type="checkbox" id="settings-assetlibrary-enabled"' + (cache.assetLibraryEnabled ? ' checked' : '') + '> Enable AssetLibrary integration</label>' +
        '<p class="form-hint">Browse and attach reusable remote assets while keeping TellStory scene data on #asset:id references.</p>' +
      '</div>' +
      '<div class="form-group">' +
        '<label class="form-label">AssetLibrary Base URL <span class="form-hint">(' + esc(getSourceLabel('assetLibraryBaseUrl')) + ')</span></label>' +
        '<input type="text" id="settings-assetlibrary-base-url" class="form-input" placeholder="http://127.0.0.1:8080" value="' + esc(cache.assetLibraryBaseUrl || '') + '">' +
      '</div>' +
      '<div class="form-group">' +
        '<label class="form-label">API Token <span class="form-hint">(' + esc(getSourceLabel('assetLibraryToken')) + ')</span></label>' +
        '<input type="password" id="settings-assetlibrary-token" class="form-input" placeholder="User-owned API key" value="' + esc(cache.assetLibraryToken || '') + '">' +
        '<p class="form-hint">Stored in this browser only. Use a user-owned AssetLibrary API key from AssetLibrary > System > API Keys.</p>' +
      '</div>' +
      '<div class="form-group">' +
        '<p class="form-hint">Deployment defaults: ' + esc(runtimeSource) + '. Local browser settings win over deployment defaults and are not reset by cloud sync.</p>' +
      '</div>' +
      '<div class="form-group" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">' +
        '<button class="btn btn-secondary btn-small" id="settings-assetlibrary-test">Test Connection</button>' +
        '<button class="btn btn-secondary btn-small" id="settings-export-local">Export Settings</button>' +
        '<button class="btn btn-secondary btn-small" id="settings-import-local">Import Settings</button>' +
        '<input type="file" id="settings-import-local-file" accept="application/json" hidden>' +
        '<span id="settings-assetlibrary-status" class="form-hint" style="margin:0"></span>' +
      '</div>' +
    '</section>';
  }

  function formatBytes(bytes) {
    if (bytes === null || bytes === undefined) return 'browser database';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function buildStorageRows() {
    if (!window.tellstoryAppStorage || !window.tellstoryAppStorage.listBuckets) {
      return '<p class="form-hint">Local storage inventory is not available.</p>';
    }
    var buckets = window.tellstoryAppStorage.listBuckets();
    var html = '';
    for (var i = 0; i < buckets.length; i++) {
      html += '<label class="settings-storage-row">' +
        '<input type="radio" name="settings-storage-bucket" value="' + esc(buckets[i].id) + '"' + (i === 0 ? ' checked' : '') + '> ' +
        '<span><strong>' + esc(buckets[i].label) + '</strong><br>' +
        '<span class="form-hint">' + esc(buckets[i].description) + ' ' + esc(formatBytes(buckets[i].bytes)) + '</span></span>' +
      '</label>';
    }
    return html;
  }

  function buildStorageSection() {
    return '<section id="settings-storage" class="settings-section" hidden>' +
      '<h4>Local App Storage</h4>' +
      '<p class="form-hint">TellStory stores local data per browser origin. https://tellstory-ui.lan and https://tellstory-ui.home.lan have separate browser storage.</p>' +
      '<div id="settings-storage-list" class="form-group">' + buildStorageRows() + '</div>' +
      '<div class="form-group" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">' +
        '<button class="btn btn-secondary btn-small" id="settings-storage-refresh">Refresh</button>' +
        '<button class="btn btn-secondary btn-small" id="settings-storage-clear">Clear Selected Bucket</button>' +
        '<button class="btn btn-danger btn-small" id="settings-storage-reset">Reset All Local TellStory Data</button>' +
        '<span id="settings-storage-status" class="form-hint" style="margin:0"></span>' +
      '</div>' +
      '<p class="form-hint">Use Export Settings in Assets for a portable settings backup. IndexedDB asset binaries are not exported by that lightweight settings backup.</p>' +
    '</section>';
  }

  // ── Modal HTML ────────────────────────────────────────────

  function buildModalHTML() {
    var navHTML = '';
    for (var i = 0; i < CATEGORIES.length; i++) {
      var c = CATEGORIES[i];
      var cls = c.id === activeCategory ? ' active' : '';
      navHTML += '<button class="settings-nav-item' + cls + '" data-settings-cat="' + c.id + '">' +
        '<span class="settings-nav-icon">' + c.icon + '</span> ' + c.label + '</button>';
    }

    return '<div class="node-editor-backdrop"></div>' +
      '<div class="node-editor-dialog settings-dialog">' +
        '<div class="node-editor-header">' +
          '<h3>Settings</h3>' +
          '<button class="btn btn-icon" id="settings-fullscreen" title="Toggle fullscreen">' +
            '<svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor"><path d="M2 2h3v1.5H3.5V5H2V2zm7 0h3v3h-1.5V3.5H9V2zM2 9h1.5v1.5H5V12H2V9zm8.5 1.5V9H12v3H9v-1.5h1.5z"/></svg>' +
          '</button>' +
          '<button class="btn btn-icon node-editor-close" id="settings-close">&times;</button>' +
        '</div>' +
        '<div class="settings-layout">' +
          '<nav class="settings-nav">' + navHTML + '</nav>' +
          '<div class="settings-content">' +
            buildGeneralSection() +
            buildEditorSection() +
            buildAISection() +
            buildStorySection() +
            buildAssetsSection() +
            buildStorageSection() +
          '</div>' +
        '</div>' +
        '<div class="node-editor-footer" style="padding:12px 16px;display:flex;gap:8px;justify-content:flex-end;border-top:1px solid var(--border)">' +
          '<button class="btn btn-secondary" id="settings-cancel">Cancel</button>' +
          '<button class="btn btn-primary" id="settings-save">Save</button>' +
        '</div>' +
      '</div>';
  }

  function exportLocalSettings() {
    if (window.tellstoryAppStorage && window.tellstoryAppStorage.exportSettings) {
      return window.tellstoryAppStorage.exportSettings();
    }
    var data = { app: 'tellstory-ui', version: 1, exportedAt: new Date().toISOString(), localStorage: {} };
    var keys = Object.keys(DEFAULTS);
    for (var i = 0; i < keys.length; i++) {
      var lsKey = LS_PREFIX + keys[i].replace(/([A-Z])/g, function (m) { return '_' + m.toLowerCase(); });
      var value = localStorage.getItem(lsKey);
      if (value !== null) data.localStorage[lsKey] = value;
    }
    return data;
  }

  function importLocalSettings(data) {
    if (window.tellstoryAppStorage && window.tellstoryAppStorage.importSettings) {
      window.tellstoryAppStorage.importSettings(data);
    } else {
      if (!data || data.app !== 'tellstory-ui' || !data.localStorage) throw new Error('Not a TellStory settings backup');
      var keys = Object.keys(data.localStorage);
      for (var i = 0; i < keys.length; i++) {
        if (keys[i].indexOf(LS_PREFIX) === 0) localStorage.setItem(keys[i], String(data.localStorage[keys[i]]));
      }
    }
    loadCache();
    return cache;
  }

  function downloadJson(filename, data) {
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function refreshStorageList() {
    if (!modalEl) return;
    var list = modalEl.querySelector('#settings-storage-list');
    if (list) list.innerHTML = buildStorageRows();
  }

  function selectedStorageBucket() {
    if (!modalEl) return '';
    var selected = modalEl.querySelector('input[name="settings-storage-bucket"]:checked');
    return selected ? selected.value : '';
  }

  // ── Modal interaction ─────────────────────────────────────

  function ensureModal() {
    if (modalEl) return modalEl;
    modalEl = document.getElementById('settings-modal');
    if (!modalEl) {
      modalEl = document.createElement('div');
      modalEl.id = 'settings-modal';
      modalEl.className = 'node-editor-modal';
      modalEl.hidden = true;
      document.body.appendChild(modalEl);
    }
    return modalEl;
  }

  function openModal(category) {
    var modal = ensureModal();
    activeCategory = category || 'general';

    // Refresh cache before opening
    loadCache();

    // Rebuild modal contents (includes AI and Story sections from current state)
    modal.innerHTML = buildModalHTML();
    modal.hidden = false;

    switchCategory(activeCategory);
    bindModalEvents();

    // Post-render: populate model list and custom actions
    populateModelList(aiSettings ? aiSettings.provider : 'anthropic');
    renderCustomActionsEditor();
  }

  function closeModal() {
    if (modalEl) {
      modalEl.hidden = true;
      // Reset fullscreen state
      var dialog = modalEl.querySelector('.node-editor-dialog');
      if (dialog) dialog.classList.remove('node-editor-fullscreen');
    }
  }

  function switchCategory(catId) {
    activeCategory = catId;
    if (!modalEl) return;

    var navItems = modalEl.querySelectorAll('.settings-nav-item');
    for (var i = 0; i < navItems.length; i++) {
      navItems[i].classList.toggle('active', navItems[i].getAttribute('data-settings-cat') === catId);
    }

    var sections = modalEl.querySelectorAll('.settings-section');
    for (var j = 0; j < sections.length; j++) {
      sections[j].hidden = sections[j].id !== 'settings-' + catId;
    }
  }

  // ── Modal event binding ───────────────────────────────────

  function bindModalEvents() {
    if (!modalEl) return;

    // Close/cancel
    var backdrop = modalEl.querySelector('.node-editor-backdrop');
    if (backdrop) backdrop.addEventListener('click', closeModal);
    var closeBtn = modalEl.querySelector('#settings-close');
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    var cancelBtn = modalEl.querySelector('#settings-cancel');
    if (cancelBtn) cancelBtn.addEventListener('click', closeModal);

    // Fullscreen toggle
    var fullscreenBtn = modalEl.querySelector('#settings-fullscreen');
    if (fullscreenBtn) {
      fullscreenBtn.addEventListener('click', function () {
        var dialog = modalEl.querySelector('.node-editor-dialog');
        if (dialog) dialog.classList.toggle('node-editor-fullscreen');
      });
    }

    // Save
    var saveBtn = modalEl.querySelector('#settings-save');
    if (saveBtn) saveBtn.addEventListener('click', saveAndClose);

    // Nav switching
    var navItems = modalEl.querySelectorAll('.settings-nav-item');
    for (var i = 0; i < navItems.length; i++) {
      navItems[i].addEventListener('click', function () {
        switchCategory(this.getAttribute('data-settings-cat'));
      });
    }

    // --- General section ---

    var themeSelect = modalEl.querySelector('#settings-theme');
    if (themeSelect) {
      themeSelect.addEventListener('change', function () {
        applyTheme(this.value);
        document.querySelectorAll('#theme-menu .theme-picker-item').forEach(function (t) {
          t.classList.toggle('active', t.getAttribute('data-theme') === themeSelect.value);
        });
      });
    }

    var fontRange = modalEl.querySelector('#settings-font-size');
    var fontValue = modalEl.querySelector('#settings-font-value');
    if (fontRange) {
      fontRange.addEventListener('input', function () {
        if (fontValue) fontValue.textContent = this.value + 'px';
        applyFontSize(parseInt(this.value, 10));
      });
    }

    var resetTipsBtn = modalEl.querySelector('#settings-reset-tips');
    if (resetTipsBtn) {
      resetTipsBtn.addEventListener('click', function () {
        var keys = ['tutorial_done', 'tutorial_graph', 'tutorial_editor',
                    'tutorial_validation', 'tutorial_templates', 'tutorial_patterns'];
        for (var k = 0; k < keys.length; k++) {
          try { localStorage.removeItem(LS_PREFIX + keys[k]); } catch (e) { /* ignore */ }
        }
        resetTipsBtn.textContent = 'Tips reset!';
        setTimeout(function () { resetTipsBtn.textContent = 'Reset Tips & Tutorials'; }, 2000);
      });
    }

    // --- AI section ---

    var providerSelect = modalEl.querySelector('#settings-ai-provider');
    if (providerSelect) providerSelect.addEventListener('change', onProviderChange);

    var tempSlider = modalEl.querySelector('#settings-ai-temperature');
    var tempValueEl = modalEl.querySelector('#settings-ai-temp-value');
    if (tempSlider) {
      tempSlider.addEventListener('input', function () {
        if (tempValueEl) tempValueEl.textContent = this.value;
      });
    }

    var depthSlider = modalEl.querySelector('#settings-ai-context-depth');
    var depthValueEl = modalEl.querySelector('#settings-ai-depth-value');
    if (depthSlider) {
      depthSlider.addEventListener('input', function () {
        if (depthValueEl) depthValueEl.textContent = this.value;
      });
    }

    var fetchModelsBtn = modalEl.querySelector('#settings-ai-fetch-models');
    if (fetchModelsBtn) fetchModelsBtn.addEventListener('click', fetchOllamaModels);

    // Clear custom instructions
    var revertPromptBtn = modalEl.querySelector('#settings-ai-revert-prompt');
    if (revertPromptBtn) {
      revertPromptBtn.addEventListener('click', function () {
        var promptEl = modalEl.querySelector('#settings-ai-system-prompt');
        if (promptEl) {
          promptEl.value = '';
          revertPromptBtn.textContent = 'Cleared!';
          setTimeout(function () { revertPromptBtn.textContent = 'Clear'; }, 1500);
        }
      });
    }

    var addActionBtn = modalEl.querySelector('#settings-ai-add-custom-action');
    if (addActionBtn) {
      addActionBtn.addEventListener('click', function () {
        var list = modalEl.querySelector('#settings-ai-custom-actions-list');
        if (list) {
          var idx = list.children.length;
          list.appendChild(createCustomActionRow({ name: '', prompt: '' }, idx));
        }
      });
    }

    var browseLibBtn = modalEl.querySelector('#settings-ai-browse-library');
    if (browseLibBtn) {
      browseLibBtn.addEventListener('click', function () {
        showPromptLibrary();
      });
    }

    // --- Story section ---

    var loreFields = ['characters', 'setting', 'tone', 'plotPoints', 'conventions', 'custom'];

    function populateLoreFields(lore) {
      for (var fi = 0; fi < loreFields.length; fi++) {
        var elId = 'settings-lore-' + loreFields[fi].replace(/([A-Z])/g, '-$1').toLowerCase();
        var el = modalEl.querySelector('#' + elId);
        if (el && lore[loreFields[fi]]) el.value = lore[loreFields[fi]];
      }
    }

    var autoExtractBtn = modalEl.querySelector('#settings-lore-auto');
    if (autoExtractBtn) {
      autoExtractBtn.addEventListener('click', function () {
        if (!window.ai || !window.ai.autoExtractLore) return;
        populateLoreFields(window.ai.autoExtractLore(currentStoryName));
      });
    }

    var aiExtractBtn = modalEl.querySelector('#settings-lore-ai');
    if (aiExtractBtn) {
      aiExtractBtn.addEventListener('click', function () {
        if (!window.ai || !window.ai.aiExtractLore) return;
        // Check for API key
        var providerName = aiSettings ? (aiSettings.provider || 'anthropic') : 'anthropic';
        var providerCfg = aiSettings && aiSettings.providers && aiSettings.providers[providerName];
        if (!providerCfg || !providerCfg.apiKey) {
          var statusEl = modalEl.querySelector('#settings-lore-ai-status');
          if (statusEl) statusEl.textContent = 'Configure an API key in the AI tab first.';
          return;
        }

        var label = modalEl.querySelector('#settings-lore-ai-label');
        var spinner = modalEl.querySelector('#settings-lore-ai-spinner');
        var status = modalEl.querySelector('#settings-lore-ai-status');
        if (label) label.textContent = 'Analyzing...';
        if (spinner) spinner.style.display = 'inline-block';
        if (status) status.textContent = '';
        aiExtractBtn.disabled = true;

        window.ai.aiExtractLore(currentStoryName, aiSettings, {
          onDone: function (lore) {
            populateLoreFields(lore);
            if (label) label.textContent = 'Enhance with AI';
            if (spinner) spinner.style.display = 'none';
            if (status) status.textContent = 'Done!';
            aiExtractBtn.disabled = false;
            setTimeout(function () { if (status) status.textContent = ''; }, 3000);
          },
          onError: function (err) {
            if (label) label.textContent = 'Enhance with AI';
            if (spinner) spinner.style.display = 'none';
            if (status) status.textContent = 'Error: ' + (err.message || 'Failed');
            aiExtractBtn.disabled = false;
          }
        });
      });
    }

    // --- Assets section ---
    var assetLibraryTestBtn = modalEl.querySelector('#settings-assetlibrary-test');
    if (assetLibraryTestBtn) {
      assetLibraryTestBtn.addEventListener('click', function () {
        var statusEl = modalEl.querySelector('#settings-assetlibrary-status');
        var enabledEl = modalEl.querySelector('#settings-assetlibrary-enabled');
        var baseUrlEl = modalEl.querySelector('#settings-assetlibrary-base-url');
        var tokenEl = modalEl.querySelector('#settings-assetlibrary-token');
        if (!window.assetLibraryClient) { if (statusEl) statusEl.textContent = 'AssetLibrary client not loaded'; return; }
        var runtimeDefaults = window.tellstoryRuntimeConfig && window.tellstoryRuntimeConfig.getAssetLibraryDefaults
          ? window.tellstoryRuntimeConfig.getAssetLibraryDefaults()
          : {};
        var draftSettings = {
          enabled: enabledEl ? enabledEl.checked : true,
          baseUrl: baseUrlEl ? baseUrlEl.value.trim() : '',
          proxyPath: runtimeDefaults.proxyPath || '',
          token: tokenEl ? tokenEl.value.trim() : ''
        };
        if (statusEl) statusEl.textContent = 'Checking...';
        assetLibraryTestBtn.disabled = true;
        window.assetLibraryClient.testConnection(draftSettings).then(function (data) {
          var count = data && data.asset_count !== undefined ? ' (' + data.asset_count + ' assets readable)' : '';
          if (statusEl) statusEl.textContent = 'Connected' + count;
          assetLibraryTestBtn.disabled = false;
        }).catch(function (err) {
          if (statusEl) statusEl.textContent = 'Error: ' + err.message;
          assetLibraryTestBtn.disabled = false;
        });
      });
    }

    var exportBtn = modalEl.querySelector('#settings-export-local');
    if (exportBtn) {
      exportBtn.addEventListener('click', function () {
        try {
          downloadJson('tellstory-settings-backup.json', exportLocalSettings());
          var statusEl = modalEl.querySelector('#settings-assetlibrary-status');
          if (statusEl) statusEl.textContent = 'Settings backup downloaded';
        } catch (err) {
          var statusEl2 = modalEl.querySelector('#settings-assetlibrary-status');
          if (statusEl2) statusEl2.textContent = 'Export failed: ' + err.message;
        }
      });
    }

    var importBtn = modalEl.querySelector('#settings-import-local');
    var importFile = modalEl.querySelector('#settings-import-local-file');
    if (importBtn && importFile) {
      importBtn.addEventListener('click', function () { importFile.click(); });
      importFile.addEventListener('change', function () {
        var file = importFile.files && importFile.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function () {
          var statusEl = modalEl.querySelector('#settings-assetlibrary-status');
          try {
            importLocalSettings(JSON.parse(String(reader.result || '{}')));
            if (statusEl) statusEl.textContent = 'Settings imported. Reopen settings to see refreshed fields.';
            if (window.TSCore) window.TSCore.emit('settings:changed', { key: '*', value: cache });
          } catch (err) {
            if (statusEl) statusEl.textContent = 'Import failed: ' + err.message;
          }
          importFile.value = '';
        };
        reader.readAsText(file);
      });
    }

    // --- Storage section ---
    var storageRefreshBtn = modalEl.querySelector('#settings-storage-refresh');
    if (storageRefreshBtn) storageRefreshBtn.addEventListener('click', refreshStorageList);

    var storageClearBtn = modalEl.querySelector('#settings-storage-clear');
    if (storageClearBtn) {
      storageClearBtn.addEventListener('click', function () {
        var statusEl = modalEl.querySelector('#settings-storage-status');
        var bucket = selectedStorageBucket();
        if (!bucket || !window.tellstoryAppStorage) return;
        if (!window.confirm('Clear the selected TellStory local storage bucket in this browser?')) return;
        storageClearBtn.disabled = true;
        window.tellstoryAppStorage.clearBucket(bucket).then(function () {
          if (statusEl) statusEl.textContent = 'Bucket cleared';
          storageClearBtn.disabled = false;
          loadCache();
          refreshStorageList();
        }).catch(function (err) {
          if (statusEl) statusEl.textContent = 'Clear failed: ' + err.message;
          storageClearBtn.disabled = false;
        });
      });
    }

    var storageResetBtn = modalEl.querySelector('#settings-storage-reset');
    if (storageResetBtn) {
      storageResetBtn.addEventListener('click', function () {
        var statusEl = modalEl.querySelector('#settings-storage-status');
        if (!window.tellstoryAppStorage) return;
        if (!window.confirm('Reset all local TellStory data in this browser? This does not delete exported files or self-hosted stories.')) return;
        storageResetBtn.disabled = true;
        window.tellstoryAppStorage.resetAll().then(function () {
          if (statusEl) statusEl.textContent = 'Local data reset. Reload TellStory when ready.';
          storageResetBtn.disabled = false;
          loadCache();
          refreshStorageList();
        }).catch(function (err) {
          if (statusEl) statusEl.textContent = 'Reset failed: ' + err.message;
          storageResetBtn.disabled = false;
        });
      });
    }

    // Populate storage breakdown
    _populateStorageBreakdown();

    // Manage Assets button
    var manageBtn = modalEl.querySelector('#settings-manage-assets');
    if (manageBtn) {
      manageBtn.addEventListener('click', function () {
        if (window.workspace && window.workspace.switchTo) window.workspace.switchTo('assets');
        closeModal();
      });
    }
  }

  // ── Storage Breakdown ─────────────────────────────────────

  function _populateStorageBreakdown() {
    if (!modalEl) return;
    var store = window.assetStore;
    if (!store || !store.getAppStorageStats) return;

    store.getAppStorageStats(null, function (err, stats) {
      if (err || !stats || !modalEl) return;

      var toMB = function (b) { return (b / (1024 * 1024)).toFixed(1); };
      var limitMB = Math.round(stats.accountLimit / (1024 * 1024));

      // Stacked bar
      var fillStory = modalEl.querySelector('#storage-fill-story');
      var fillGlobal = modalEl.querySelector('#storage-fill-global');
      var fillOther = modalEl.querySelector('#storage-fill-other');
      if (fillStory) fillStory.style.width = Math.min((stats.storyUsed / stats.accountLimit) * 100, 100) + '%';
      if (fillGlobal) fillGlobal.style.width = Math.min((stats.globalUsed / stats.accountLimit) * 100, 100) + '%';
      if (fillOther) fillOther.style.width = Math.min((stats.otherStoriesUsed / stats.accountLimit) * 100, 100) + '%';

      // Total label
      var totalEl = modalEl.querySelector('#storage-total-label');
      if (totalEl) totalEl.textContent = toMB(stats.accountUsed) + ' MB / ' + limitMB + ' MB (' + stats.accountPercent + '%)';

      // Legend
      var legendEl = modalEl.querySelector('#storage-legend');
      if (legendEl) {
        legendEl.innerHTML =
          '<span class="settings-storage-legend-item"><span class="settings-storage-dot" style="background:#4A90D9"></span>This Story: ' + toMB(stats.storyUsed) + ' MB</span>' +
          '<span class="settings-storage-legend-item"><span class="settings-storage-dot" style="background:#50C878"></span>Global: ' + toMB(stats.globalUsed) + ' MB</span>' +
          '<span class="settings-storage-legend-item"><span class="settings-storage-dot" style="background:#888"></span>Other Stories: ' + toMB(stats.otherStoriesUsed) + ' MB</span>';
      }

      // Top 5 largest assets
      var largestEl = modalEl.querySelector('#storage-largest');
      if (largestEl) {
        store.getAll(function (err2, allMeta) {
          if (err2 || !allMeta || !largestEl) return;
          var sorted = allMeta.filter(function (a) { return a.fileSize > 0; })
            .sort(function (a, b) { return (b.fileSize || 0) - (a.fileSize || 0); })
            .slice(0, 5);

          if (sorted.length === 0) {
            largestEl.innerHTML = '<p class="form-hint">No assets imported yet.</p>';
            return;
          }

          var html = '<div class="settings-storage-top-label">Largest assets</div>';
          for (var i = 0; i < sorted.length; i++) {
            var a = sorted[i];
            var kb = Math.round(a.fileSize / 1024);
            var sizeStr = kb > 1024 ? (kb / 1024).toFixed(1) + ' MB' : kb + ' KB';
            html += '<div class="settings-storage-asset-row">' +
              '<span class="settings-storage-asset-name">' + esc(a.name || 'Untitled') + '</span>' +
              '<span class="settings-storage-asset-meta">' + (a.category || 'image') + ' &middot; ' + sizeStr + ' &middot; ' + (a.scope || 'story') + '</span>' +
            '</div>';
          }
          largestEl.innerHTML = html;
        });
      }
    });
  }

  // ── AI provider logic ─────────────────────────────────────

  function onProviderChange() {
    if (!modalEl || !aiSettings) return;

    var providerEl = modalEl.querySelector('#settings-ai-provider');
    var apiKeyEl = modalEl.querySelector('#settings-ai-api-key');
    var baseUrlGroup = modalEl.querySelector('#settings-ai-base-url-group');
    var baseUrlEl = modalEl.querySelector('#settings-ai-base-url');

    // Save current provider's key before switching
    var prevProvider = aiSettings.provider || 'anthropic';
    if (apiKeyEl && aiSettings.providers[prevProvider]) {
      aiSettings.providers[prevProvider].apiKey = apiKeyEl.value.trim();
    }
    if (prevProvider === 'ollama' && baseUrlEl && aiSettings.providers[prevProvider]) {
      aiSettings.providers[prevProvider].baseUrl = baseUrlEl.value.trim();
    }

    var provider = providerEl ? providerEl.value : 'anthropic';
    aiSettings.provider = provider;
    var providerConfig = aiSettings.providers[provider] || {};

    if (apiKeyEl) apiKeyEl.value = providerConfig.apiKey || '';
    if (baseUrlGroup) baseUrlGroup.style.display = provider === 'ollama' ? '' : 'none';
    if (baseUrlEl) baseUrlEl.value = providerConfig.baseUrl || 'http://localhost:11434';

    populateModelList(provider, true);
  }

  function populateModelList(provider, switchedProvider) {
    if (!modalEl) return;
    var modelSelect = modalEl.querySelector('#settings-ai-model');
    if (!modelSelect) return;

    var models = (window.aiProviders && window.aiProviders.PROVIDER_MODELS)
      ? window.aiProviders.PROVIDER_MODELS[provider] || []
      : [];
    var defaults = (window.aiProviders && window.aiProviders.PROVIDER_DEFAULTS) || {};
    var currentModel = aiSettings ? aiSettings.model : '';

    // When actively switching providers, select that provider's default model
    var targetModel = switchedProvider ? (defaults[provider] || '') : currentModel;

    modelSelect.innerHTML = '';
    var foundTarget = false;
    for (var i = 0; i < models.length; i++) {
      var opt = document.createElement('option');
      opt.value = models[i];
      opt.textContent = models[i];
      if (models[i] === targetModel) { opt.selected = true; foundTarget = true; }
      modelSelect.appendChild(opt);
    }
    // If target model not in list, add it
    if (targetModel && !foundTarget) {
      var opt = document.createElement('option');
      opt.value = targetModel;
      opt.textContent = targetModel + (switchedProvider ? '' : ' (current)');
      opt.selected = true;
      modelSelect.insertBefore(opt, modelSelect.firstChild);
    }
  }

  function fetchOllamaModels() {
    if (!modalEl) return;
    var baseUrlEl = modalEl.querySelector('#settings-ai-base-url');
    var fetchBtn = modalEl.querySelector('#settings-ai-fetch-models');
    var baseUrl = baseUrlEl ? baseUrlEl.value : 'http://localhost:11434';

    if (fetchBtn) fetchBtn.textContent = 'Fetching...';

    window.aiProviders.listOllamaModels(baseUrl).then(function (models) {
      window.aiProviders.PROVIDER_MODELS.ollama = models;
      populateModelList('ollama');
      if (fetchBtn) fetchBtn.textContent = 'Fetch Models';
    }).catch(function (err) {
      if (fetchBtn) fetchBtn.textContent = 'Fetch Models';
      alert('Could not reach Ollama at ' + baseUrl + ': ' + err.message);
    });
  }

  // ── Prompt Library ─────────────────────────────────────────
  // Curated prompt templates users can browse and add as custom actions

  var PROMPT_LIBRARY = [
    // ─── Writing ───
    { name: 'Set the Scene', category: 'Writing',
      prompt: 'Write vivid scene-setting prose for "{knotName}". Describe the environment, atmosphere, lighting, sounds, and smells. Make the reader feel present in the location.\n\nCurrent scene:\n```ink\n{knotSource}\n```\n\nReturn the complete scene with added environmental description in a ```ink code block.' },
    { name: 'Inner Monologue', category: 'Writing',
      prompt: 'Add internal thoughts and feelings for the protagonist in scene "{knotName}". Show their emotional state through inner monologue interspersed with the action.\n\nCurrent scene:\n```ink\n{knotSource}\n```\n\nReturn the complete scene with added inner monologue in a ```ink code block.' },
    { name: 'Action Sequence', category: 'Writing',
      prompt: 'Transform this scene into a tense, fast-paced action sequence. Use short sentences, vivid verbs, and moment-by-moment description.\n\nCurrent scene:\n```ink\n{knotSource}\n```\n\nReturn the complete rewritten scene in a ```ink code block.' },
    { name: 'Foreshadowing', category: 'Writing',
      prompt: 'Add subtle foreshadowing to scene "{knotName}" that hints at future events. The foreshadowing should feel natural — a detail, a remark, an uneasy feeling — not heavy-handed.\n\nCurrent scene:\n```ink\n{knotSource}\n```\n\nStory overview: {storyOverview}\n\nReturn the complete scene with foreshadowing woven in, in a ```ink code block.' },

    // ─── Characters ───
    { name: 'Character Voice Check', category: 'Characters',
      prompt: 'Review the dialogue in scene "{knotName}" for character voice consistency. Are characters speaking distinctly? Flag any dialogue that sounds generic or out of character.\n\nCurrent scene:\n```ink\n{knotSource}\n```\n\nCharacters in story: {characters}\n\nProvide specific feedback with suggested rewrites.' },
    { name: 'Relationship Tension', category: 'Characters',
      prompt: 'Add interpersonal tension or subtext between characters in scene "{knotName}". Show their relationship dynamics through dialogue, body language, and reactions rather than telling.\n\nCurrent scene:\n```ink\n{knotSource}\n```\n\nReturn the complete scene with added relationship dynamics in a ```ink code block.' },
    { name: 'Character Introduction', category: 'Characters',
      prompt: 'Write a memorable character introduction for a new character entering scene "{knotName}". Establish their appearance, mannerisms, and personality through action and dialogue rather than description dumps.\n\nCurrent scene:\n```ink\n{knotSource}\n```\n\nExisting characters: {characters}\n\nReturn the updated scene in a ```ink code block.' },

    // ─── Structure ───
    { name: 'Pacing Analysis', category: 'Structure',
      prompt: 'Analyze the pacing of this story. Identify scenes that feel too slow, too rushed, or where the tension drops unnecessarily.\n\nStory structure:\n{storyGraph}\n\nStory overview: {storyOverview}\n\nProvide specific suggestions for each pacing issue found. Keep the analysis under 300 words.' },
    { name: 'Branch Balance', category: 'Structure',
      prompt: 'Analyze the branching structure of this interactive story. Are branches roughly balanced in length and quality? Are there branches that dead-end too quickly?\n\nStory structure:\n{storyGraph}\n\nProvide a brief assessment with specific suggestions.' },
    { name: 'Scene Transitions', category: 'Structure',
      prompt: 'Review how scenes transition from one to the next. Identify any abrupt jumps or missing connective tissue between scenes.\n\nStory structure:\n{storyGraph}\n\nStory overview: {storyOverview}\n\nSuggest specific transition improvements. Keep it concise.' },

    // ─── Genre-Specific ───
    { name: 'Mystery Clue Drop', category: 'Genre',
      prompt: 'Place a mystery clue in scene "{knotName}". The clue should be noticeable but not obvious — something the reader can piece together later. Consider red herrings too.\n\nCurrent scene:\n```ink\n{knotSource}\n```\n\nReturn the complete scene with the clue integrated in a ```ink code block.' },
    { name: 'Horror Atmosphere', category: 'Genre',
      prompt: 'Rewrite scene "{knotName}" to build dread and unease. Use the five senses, unreliable perception, isolation, and the unknown. Never show the threat directly — suggest it.\n\nCurrent scene:\n```ink\n{knotSource}\n```\n\nReturn the complete rewritten scene in a ```ink code block.' },
    { name: 'Romance Beat', category: 'Genre',
      prompt: 'Add a romantic beat to scene "{knotName}". Show attraction through small gestures, loaded dialogue, and physical awareness. Make it feel earned, not forced.\n\nCurrent scene:\n```ink\n{knotSource}\n```\n\nReturn the complete scene in a ```ink code block.' },
    { name: 'World-Building Detail', category: 'Genre',
      prompt: 'Enrich scene "{knotName}" with world-building details that feel organic. Weave in cultural norms, history, technology, or ecology through the characters\' interactions rather than exposition.\n\nCurrent scene:\n```ink\n{knotSource}\n```\n\nReturn the complete scene in a ```ink code block.' },

    // ─── Editing ───
    { name: 'Show Don\'t Tell', category: 'Editing',
      prompt: 'Rewrite scene "{knotName}" to show rather than tell. Replace statements about emotions or states with actions, dialogue, and sensory details that convey the same meaning.\n\nCurrent scene:\n```ink\n{knotSource}\n```\n\nReturn the complete rewritten scene in a ```ink code block.' },
    { name: 'Tighten Prose', category: 'Editing',
      prompt: 'Cut the word count of scene "{knotName}" by 30% without losing meaning. Remove filler words, redundancy, and unnecessary qualifiers. Every word must earn its place.\n\nCurrent scene:\n```ink\n{knotSource}\n```\n\nReturn the complete tightened scene in a ```ink code block.' },
    { name: 'Vary Sentence Length', category: 'Editing',
      prompt: 'Rewrite the prose in scene "{knotName}" to vary sentence length for better rhythm. Mix short punchy sentences with longer flowing ones. Create emphasis through structure.\n\nCurrent scene:\n```ink\n{knotSource}\n```\n\nReturn the complete scene in a ```ink code block.' }
  ];

  function showPromptLibrary() {
    if (!modalEl) return;

    // Build category list
    var cats = {};
    for (var i = 0; i < PROMPT_LIBRARY.length; i++) {
      var cat = PROMPT_LIBRARY[i].category || 'Other';
      if (!cats[cat]) cats[cat] = [];
      cats[cat].push(PROMPT_LIBRARY[i]);
    }

    var html = '<div class="prompt-library-overlay">' +
      '<div class="prompt-library-dialog">' +
      '<div class="prompt-library-header">' +
        '<h3>Prompt Library</h3>' +
        '<button class="btn btn-icon prompt-library-close">&times;</button>' +
      '</div>' +
      '<p class="form-hint" style="margin:0 0 12px">Click a prompt to add it as a custom action.</p>' +
      '<div class="prompt-library-body">';

    var catNames = Object.keys(cats);
    for (var ci = 0; ci < catNames.length; ci++) {
      html += '<div class="prompt-library-category">' + esc(catNames[ci]) + '</div>';
      var items = cats[catNames[ci]];
      for (var pi = 0; pi < items.length; pi++) {
        html += '<div class="prompt-library-item" data-lib-idx="' + PROMPT_LIBRARY.indexOf(items[pi]) + '">' +
          '<div class="prompt-library-item-name">' + esc(items[pi].name) + '</div>' +
          '<div class="prompt-library-item-preview">' + esc(items[pi].prompt.substring(0, 80)) + '...</div>' +
        '</div>';
      }
    }

    html += '</div></div></div>';

    var container = document.createElement('div');
    container.innerHTML = html;
    var overlay = container.firstChild;
    document.body.appendChild(overlay);

    // Close
    overlay.querySelector('.prompt-library-close').addEventListener('click', function () {
      overlay.remove();
    });
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) overlay.remove();
    });

    // Click to add
    var libItems = overlay.querySelectorAll('.prompt-library-item');
    for (var li = 0; li < libItems.length; li++) {
      libItems[li].addEventListener('click', function () {
        var idx = parseInt(this.getAttribute('data-lib-idx'), 10);
        var template = PROMPT_LIBRARY[idx];
        if (!template) return;

        // Add to custom actions list in settings
        var list = modalEl.querySelector('#settings-ai-custom-actions-list');
        if (list) {
          var rowIdx = list.children.length;
          list.appendChild(createCustomActionRow({ name: template.name, prompt: template.prompt }, rowIdx));
        }

        // Visual feedback
        this.style.opacity = '0.4';
        this.style.pointerEvents = 'none';
        var self = this;
        var badge = document.createElement('span');
        badge.textContent = ' Added!';
        badge.style.color = 'var(--success, #3ddc84)';
        badge.style.fontSize = '10px';
        self.querySelector('.prompt-library-item-name').appendChild(badge);
      });
    }
  }

  // ── Custom Actions editor ─────────────────────────────────

  function renderCustomActionsEditor() {
    if (!modalEl) return;
    var list = modalEl.querySelector('#settings-ai-custom-actions-list');
    if (!list) return;
    list.innerHTML = '';
    var actions = (aiSettings && aiSettings.customActions) || [];
    for (var i = 0; i < actions.length; i++) {
      list.appendChild(createCustomActionRow(actions[i], i));
    }
  }

  function createCustomActionRow(action, idx) {
    var row = document.createElement('div');
    row.className = 'ai-custom-action-row';
    row.setAttribute('data-idx', idx);
    row.innerHTML =
      '<input type="text" class="form-input form-input-sm ai-ca-name" placeholder="Action name" value="' + esc(action.name || '') + '">' +
      '<textarea class="form-input form-input-sm ai-ca-prompt" rows="2" placeholder="Prompt template... {knotName} {knotSource} {selectedText} {characters} {variables} {storyOverview} {knotType} {chapterName} {storyGraph}">' + esc(action.prompt || '') + '</textarea>' +
      '<button class="btn btn-icon ai-ca-remove" title="Remove">&times;</button>';
    row.querySelector('.ai-ca-remove').addEventListener('click', function () {
      row.remove();
    });
    return row;
  }

  function readCustomActionsFromEditor() {
    if (!modalEl) return [];
    var list = modalEl.querySelector('#settings-ai-custom-actions-list');
    if (!list) return [];
    var rows = list.querySelectorAll('.ai-custom-action-row');
    var actions = [];
    rows.forEach(function (row) {
      var name = row.querySelector('.ai-ca-name').value.trim();
      var prompt = row.querySelector('.ai-ca-prompt').value.trim();
      if (name && prompt) actions.push({ name: name, prompt: prompt });
    });
    return actions;
  }

  // ── Save ──────────────────────────────────────────────────

  function saveAndClose() {
    if (!modalEl) return;

    // ── General ──
    var themeEl = modalEl.querySelector('#settings-theme');
    var fontEl = modalEl.querySelector('#settings-font-size');
    var layoutEl = modalEl.querySelector('#settings-layout');
    var viewModeEl = modalEl.querySelector('#settings-view-mode');
    var autosaveEl = modalEl.querySelector('#settings-autosave');
    var restoreEl = modalEl.querySelector('#settings-restore-panels');

    if (themeEl) set('theme', themeEl.value);
    if (fontEl) set('fontSize', parseInt(fontEl.value, 10));
    if (layoutEl) set('layout', layoutEl.value);
    if (viewModeEl) set('viewMode', viewModeEl.value);
    if (autosaveEl) set('autosaveEnabled', autosaveEl.checked);
    if (restoreEl) set('restorePanels', restoreEl.checked);

    // ── Editor ──
    var knotTypeEl = modalEl.querySelector('#settings-default-knot-type');
    var minimapEl = modalEl.querySelector('#settings-minimap');
    var animationEl = modalEl.querySelector('#settings-animation');

    if (knotTypeEl) set('defaultKnotType', knotTypeEl.value);
    if (minimapEl) set('showMinimap', minimapEl.checked);
    if (animationEl) set('graphAnimation', animationEl.checked);

    // ── AssetLibrary ──
    var alEnabledEl = modalEl.querySelector('#settings-assetlibrary-enabled');
    var alBaseUrlEl = modalEl.querySelector('#settings-assetlibrary-base-url');
    var alTokenEl = modalEl.querySelector('#settings-assetlibrary-token');
    if (alEnabledEl) set('assetLibraryEnabled', alEnabledEl.checked);
    if (alBaseUrlEl) set('assetLibraryBaseUrl', alBaseUrlEl.value.trim());
    if (alTokenEl) set('assetLibraryToken', alTokenEl.value.trim());

    // ── AI ──
    if (aiSettings) {
      var providerEl = modalEl.querySelector('#settings-ai-provider');
      var apiKeyEl = modalEl.querySelector('#settings-ai-api-key');
      var baseUrlEl = modalEl.querySelector('#settings-ai-base-url');
      var modelEl = modalEl.querySelector('#settings-ai-model');
      var tempEl = modalEl.querySelector('#settings-ai-temperature');
      var maxTokensEl = modalEl.querySelector('#settings-ai-max-tokens');
      var toneEl = modalEl.querySelector('#settings-ai-tone');
      var depthEl = modalEl.querySelector('#settings-ai-context-depth');
      var promptEl = modalEl.querySelector('#settings-ai-custom-prompt');

      var provider = providerEl ? providerEl.value : aiSettings.provider;
      if (!aiSettings.providers[provider]) aiSettings.providers[provider] = {};
      if (apiKeyEl) aiSettings.providers[provider].apiKey = apiKeyEl.value.trim();
      if (provider === 'ollama' && baseUrlEl) {
        aiSettings.providers[provider].baseUrl = baseUrlEl.value.trim();
      }

      var systemPromptEl = modalEl.querySelector('#settings-ai-system-prompt');

      aiSettings.provider = provider;
      aiSettings.model = modelEl ? modelEl.value : aiSettings.model;
      aiSettings.temperature = tempEl ? parseFloat(tempEl.value) : 0.7;
      aiSettings.maxTokens = maxTokensEl ? parseInt(maxTokensEl.value, 10) : 4096;
      aiSettings.tonePreset = toneEl ? toneEl.value : '';
      aiSettings.contextDepth = depthEl ? parseInt(depthEl.value, 10) : 2;
      aiSettings.customSystemPrompt = promptEl ? promptEl.value : '';
      aiSettings.customActions = readCustomActionsFromEditor();

      // Store custom instructions — empty string means no custom additions
      aiSettings.systemPrompt = systemPromptEl ? systemPromptEl.value.trim() : '';

      // Persist to IndexedDB
      if (window.aiStore) {
        window.aiStore.saveSettings(aiSettings).catch(function (err) {
          console.error('[Settings] Failed to save AI settings:', err);
        });
      }
    }

    // ── Story Lore ──
    var loreFields = ['characters', 'setting', 'tone', 'plotPoints', 'conventions', 'custom'];
    var lore = { storyName: currentStoryName };
    for (var fi = 0; fi < loreFields.length; fi++) {
      var elId = 'settings-lore-' + loreFields[fi].replace(/([A-Z])/g, '-$1').toLowerCase();
      var el = modalEl.querySelector('#' + elId);
      lore[loreFields[fi]] = el ? el.value : '';
    }
    storyLore = lore;

    if (currentStoryName && window.aiStore) {
      window.aiStore.saveLore(currentStoryName, lore).catch(function (err) {
        console.error('[Settings] Failed to save story lore:', err);
      });
    }

    // ── Apply ──
    applyTheme(get('theme'));
    applyFontSize(get('fontSize'));
    applyMinimap(get('showMinimap'));

    // Notify AI panel
    if (window.TSCore) {
      window.TSCore.emit('settings:ai-saved', aiSettings);
      window.TSCore.emit('settings:lore-saved', storyLore);
    }

    closeModal();

    if (window.editor && window.editor.showToast) {
      window.editor.showToast('Settings saved');
    }
  }

  // ── Hosted Settings Sync ─────────────────────────────────

  function syncSettingsToCloud() {
    // Firebase/hosted cloud sync has been removed. Settings remain browser-local
    // until the self-hosted story/settings backend is implemented.
  }

  function loadSettingsFromCloud() {
    return Promise.resolve();
  }

  // ── Init ──────────────────────────────────────────────────

  function init() {
    loadCache();
    applyMinimap(cache.showMinimap);
    applyTypeFilters(cache.typeFilters);


    if (window.tellstoryRuntimeConfig && window.tellstoryRuntimeConfig.ready) {
      window.tellstoryRuntimeConfig.ready.then(function () {
        loadCache();
        if (window.TSCore) window.TSCore.emit('settings:runtime-loaded', cache);
      });
    }

    console.log('[TellStory] settings.js loaded');
  }

  // ── Public API ────────────────────────────────────────────

  window.settingsManager = {
    get: get,
    set: set,
    openModal: openModal,
    closeModal: closeModal,
    init: init,
    DEFAULTS: DEFAULTS,

    // AI settings (delegated to IndexedDB via aiStore)
    getAISettings: getAISettings,
    setAISettings: setAISettings,
    getLore: getLore,
    setLore: setLore,
    setCurrentStoryName: setCurrentStoryName,
    getSource: getSource,
    exportLocalSettings: exportLocalSettings,
    importLocalSettings: importLocalSettings,
    loadSettingsFromCloud: loadSettingsFromCloud
  };

  // Auto-init cache on load
  init();
})();
