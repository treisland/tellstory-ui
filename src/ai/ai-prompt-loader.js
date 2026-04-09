/* ============================================================
   TellStory AI — External Prompt Loader
   Fetches prompt templates from /prompts/ directory at init.
   Falls back to inline defaults in ai-prompts.js if fetch fails.
   ============================================================ */
(function () {
  'use strict';

  // ── File manifest ────────────────────────────────────────
  // Maps command IDs to their template file paths.
  // Commands with variants (selection vs full) have a second entry.

  var PROMPT_BASE = 'prompts/';

  var COMMAND_FILES = {
    generate_story:    'commands/generate-story.md',
    expand_scene:      'commands/expand-scene.md',
    'expand_scene:selection': 'commands/expand-scene-selection.md',
    add_choices:       'commands/add-choices.md',
    write_dialogue:    'commands/write-dialogue.md',
    improve:           'commands/improve.md',
    'improve:selection': 'commands/improve-selection.md',
    continue_story:    'commands/continue-story.md',
    summarize:         'commands/summarize.md',
    fix_issues:        'commands/fix-issues.md',
    check_continuity:  'commands/check-continuity.md',
    fix_continuity:    'commands/fix-continuity.md',
    fix_issue:         'commands/fix-issue.md',
    fix_compile:       'commands/fix-compile.md',
    refine:            'commands/refine.md',
    cowrite:           'commands/cowrite.md',
    'cowrite:dangling': 'commands/cowrite-dangling.md',
    create_ending:     'commands/create-ending.md',
    proofread:         'commands/proofread.md',
    add_character:     'commands/add-character.md',
    wizard_outline:    'commands/wizard-outline.md',
    wizard_generate:   'commands/wizard-generate.md',
    extract_lore:      'commands/extract-lore.md',
    auto_fix:          'commands/auto-fix.md'
  };

  // ── State ────────────────────────────────────────────────

  var _templates = {};        // commandKey -> template string
  var _inkReference = null;   // loaded ink-reference.md
  var _tones = null;          // loaded tones.json
  var _loaded = false;
  var _loadPromise = null;

  // ── Template rendering ──────────────────────────────────

  /**
   * Render a template string with variable substitution.
   * Supports:
   *   {{varName}}              — replaced with vars[varName] or left as-is
   *   {{#if varName}}...{{/if}} — block included only if vars[varName] is truthy
   */
  function renderTemplate(template, vars) {
    if (!template || !vars) return template;

    // Process {{#if var}}...{{/if}} conditional blocks
    var result = template.replace(/\{\{#if (\w+)\}\}([\s\S]*?)\{\{\/if\}\}/g, function (match, key, content) {
      return vars[key] ? content : '';
    });

    // Process {{varName}} substitutions
    result = result.replace(/\{\{(\w+)\}\}/g, function (match, key) {
      return vars.hasOwnProperty(key) && vars[key] != null ? String(vars[key]) : '';
    });

    // Clean up blank lines left by removed conditional blocks
    result = result.replace(/\n{3,}/g, '\n\n');

    return result.trim();
  }

  // ── Fetching ────────────────────────────────────────────

  function fetchText(path) {
    return fetch(PROMPT_BASE + path).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status + ' for ' + path);
      return res.text();
    });
  }

  function fetchJson(path) {
    return fetch(PROMPT_BASE + path).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status + ' for ' + path);
      return res.json();
    });
  }

  /**
   * Load all prompt templates from files.
   * Returns a Promise. Safe to call multiple times (cached).
   */
  function loadAll() {
    if (_loadPromise) return _loadPromise;

    var fetches = [];

    // Ink reference
    fetches.push(
      fetchText('ink-reference.md').then(function (text) {
        _inkReference = text.trim();
      }).catch(function (err) {
        console.warn('aiPromptLoader: ink-reference.md not loaded, using inline default.', err.message);
      })
    );

    // Tones
    fetches.push(
      fetchJson('tones.json').then(function (data) {
        _tones = data;
      }).catch(function (err) {
        console.warn('aiPromptLoader: tones.json not loaded, using inline default.', err.message);
      })
    );

    // Command templates
    var keys = Object.keys(COMMAND_FILES);
    keys.forEach(function (key) {
      fetches.push(
        fetchText(COMMAND_FILES[key]).then(function (text) {
          _templates[key] = text.trim();
        }).catch(function (err) {
          console.warn('aiPromptLoader: ' + COMMAND_FILES[key] + ' not loaded, using inline default.', err.message);
        })
      );
    });

    _loadPromise = Promise.all(fetches).then(function () {
      _loaded = true;
      var templateCount = Object.keys(_templates).length;
      console.log('aiPromptLoader: loaded ' + templateCount + '/' + keys.length + ' command templates' +
        (_inkReference ? ', ink-reference' : '') +
        (_tones ? ', tones' : ''));
    });

    return _loadPromise;
  }

  // ── Public API ─────────────────────────────────────────

  /**
   * Get a loaded template for a command.
   * @param {string} commandId — e.g. 'expand_scene'
   * @param {string} [variant] — e.g. 'selection', 'dangling'
   * @returns {string|null} template string or null if not loaded
   */
  function getTemplate(commandId, variant) {
    var key = variant ? commandId + ':' + variant : commandId;
    return _templates[key] || null;
  }

  /**
   * Get loaded ink reference, or null if not loaded.
   */
  function getInkReference() {
    return _inkReference;
  }

  /**
   * Get loaded tone presets, or null if not loaded.
   */
  function getTones() {
    return _tones;
  }

  /**
   * Check if external prompts have been loaded.
   */
  function isLoaded() {
    return _loaded;
  }

  window.aiPromptLoader = {
    loadAll: loadAll,
    isLoaded: isLoaded,
    getTemplate: getTemplate,
    getInkReference: getInkReference,
    getTones: getTones,
    renderTemplate: renderTemplate
  };

})();
