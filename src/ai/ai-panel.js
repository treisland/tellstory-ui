/* ============================================================
   TellStory AI — Chat Panel UI
   Settings & Story Lore managed by settings.js
   ============================================================ */
(function () {
  'use strict';

  var dom = {};
  var isStreaming = false;
  var currentStoryName = '';
  var cachedSettings = null;
  var cachedLore = null;
  var panelPipeline = null;
  var wizardPipeline = null;

  // Session-level token accumulator (reset on new chat)
  var _sessionTokensIn = 0;
  var _sessionTokensOut = 0;

  // Per-million-token pricing: { input, output } in USD
  // Only models we can confidently price; unknown models show tokens only
  var TOKEN_PRICING = {
    // Anthropic
    'claude-opus-4-7':              { input: 15.00,  output: 75.00  },
    'claude-sonnet-4-6':            { input: 3.00,   output: 15.00  },
    'claude-haiku-4-5':             { input: 0.80,   output: 4.00   },
    'claude-3-5-sonnet-20241022':   { input: 3.00,   output: 15.00  },
    'claude-3-5-haiku-20241022':    { input: 0.80,   output: 4.00   },
    'claude-3-opus-20240229':       { input: 15.00,  output: 75.00  },
    // OpenAI
    'gpt-4o':                       { input: 2.50,   output: 10.00  },
    'gpt-4o-mini':                  { input: 0.15,   output: 0.60   },
    'gpt-4-turbo':                  { input: 10.00,  output: 30.00  },
    'gpt-4':                        { input: 30.00,  output: 60.00  },
    'gpt-3.5-turbo':                { input: 0.50,   output: 1.50   },
    // Gemini
    'gemini-1.5-pro':               { input: 1.25,   output: 5.00   },
    'gemini-1.5-flash':             { input: 0.075,  output: 0.30   },
    'gemini-2.0-flash':             { input: 0.10,   output: 0.40   }
  };

  function estimateCost(model, tokensIn, tokensOut) {
    var pricing = TOKEN_PRICING[model];
    if (!pricing) return null;
    var cost = (tokensIn / 1e6) * pricing.input + (tokensOut / 1e6) * pricing.output;
    if (cost < 0.0001) return '<$0.0001';
    return '~$' + cost.toFixed(4).replace(/0+$/, '').replace(/\.$/, '');
  }

  function formatTokenCount(n) {
    if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
    return n.toString();
  }

  function updateSessionTotal() {
    var el = document.getElementById('ai-session-tokens');
    if (!el) return;
    var total = _sessionTokensIn + _sessionTokensOut;
    if (total === 0) { el.textContent = ''; el.hidden = true; return; }
    var model = cachedSettings && cachedSettings.model || '';
    var cost = estimateCost(model, _sessionTokensIn, _sessionTokensOut);
    var text = formatTokenCount(total) + ' tokens this session';
    if (cost) text += ' · ' + cost;
    el.textContent = text;
    el.hidden = false;
  }

  // ── Helpers ──────────────────────────────────────────────

  function escapeHtml(str) {
    var d = document.createElement('div');
    d.textContent = str;
    return d.innerHTML.replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function scrollChatToBottom() {
    if (dom.chatMessages) {
      dom.chatMessages.scrollTop = dom.chatMessages.scrollHeight;
    }
  }

  function initPipelines() {
    if (!window.aiPipeline) return;
    if (dom.pipelineHost) {
      panelPipeline = window.aiPipeline.create(dom.pipelineHost, {
        placement: 'overlay',
        autoDismissMs: 4500
      });
    }
    if (dom.wizardPipelineHost) wizardPipeline = window.aiPipeline.create(dom.wizardPipelineHost);
  }

  function commandPipelineKind(actionId) {
    var command = window.aiPrompts && window.aiPrompts.getCommand ? window.aiPrompts.getCommand(actionId) : null;
    if (command && command.pipelineKind) return command.pipelineKind;
    return command && command.outputMode === 'ink' ? 'ink' : 'action';
  }

  function beginPanelPipeline(kind, title, detail) {
    if (!panelPipeline) return;
    panelPipeline.begin(kind || 'action', {
      title: title || 'Preparing AI draft',
      detail: detail || 'Gathering the story, selection, lore, and validation context.'
    });
    if (kind === 'production') {
      panelPipeline.setStep('structure', 'running', 'Scanning story structure, scene metadata, and validation signals.');
    } else {
      panelPipeline.setStep('plan', 'running', 'Sketching the response shape before drafting.');
    }
  }

  function panelPipelineDraft(kind, detail) {
    if (!panelPipeline) return;
    if (kind === 'production') {
      panelPipeline.setStep('scenes', 'running', detail || 'Inspecting scene design, choice intent, and production gaps.');
    } else {
      panelPipeline.setStep('draft', 'running', detail || (kind === 'ink' ? 'Drafting Ink content.' : 'Drafting the response.'));
    }
  }

  function panelPipelineCheck(kind, detail) {
    if (!panelPipeline) return;
    if (kind === 'production') {
      panelPipeline.setStep('assets', 'running', detail || 'Checking linked assets, Designer coverage, and export readiness.');
    } else {
      panelPipeline.setStep('check', 'running', detail || (kind === 'ink' ? 'Checking generated Ink before showing actions.' : 'Reviewing the generated result.'));
    }
  }

  function usageSummary(result, extra) {
    var summary = {};
    var usage = result && result.usage || {};
    var totalTokens = (usage.input || 0) + (usage.output || 0);
    if (totalTokens) summary.Tokens = formatTokenCount(totalTokens);
    if (cachedSettings && cachedSettings.model) summary.Model = cachedSettings.model;
    if (extra) {
      var keys = Object.keys(extra);
      for (var i = 0; i < keys.length; i++) summary[keys[i]] = extra[keys[i]];
    }
    return summary;
  }

  function completePanelPipeline(kind, result, detail, extra) {
    if (!panelPipeline) return;
    if (kind === 'production') {
      panelPipeline.setStep('review', 'running', detail || 'Preparing the production review.');
    }
    panelPipeline.complete(detail || (kind === 'ink' ? 'Ink draft is ready to review.' : 'AI result is ready to review.'), usageSummary(result, extra));
  }

  function failPanelPipeline(message) {
    if (!panelPipeline) return;
    panelPipeline.fail(message || 'The AI request could not complete.');
  }

  function updateContextIndicator(tokenEstimate, contextLimit) {
    if (!dom.contextIndicator) return;
    if (!tokenEstimate) {
      dom.contextIndicator.title = 'Context window usage';
      if (dom.contextLabel) dom.contextLabel.textContent = '';
      if (dom.contextFill) dom.contextFill.style.width = '0%';
      return;
    }
    var limit = contextLimit || 0;
    if (!limit && cachedSettings && window.aiContext) {
      limit = window.aiContext.getContextLimit(cachedSettings.model || '');
    }
    var pct = limit > 0 ? Math.min(100, Math.round((tokenEstimate / limit) * 100)) : 0;
    var label = tokenEstimate >= 1000
      ? (tokenEstimate / 1000).toFixed(1) + 'K'
      : String(tokenEstimate);
    if (limit > 0) {
      var limitLabel = limit >= 1000 ? Math.round(limit / 1000) + 'K' : String(limit);
      label += ' / ' + limitLabel;
    }
    if (dom.contextLabel) dom.contextLabel.textContent = label;
    if (dom.contextFill) {
      dom.contextFill.style.width = pct + '%';
      var color = pct < 60 ? 'var(--success, #3ddc84)' : pct < 80 ? 'var(--warning, #e6a700)' : 'var(--error, #dc3232)';
      dom.contextFill.style.background = color;
    }
    dom.contextIndicator.title = 'Context: ~' + label + ' tokens (' + pct + '%)';
    dom.contextIndicator.classList.toggle('ai-context-warning', pct >= 80);
  }

  // ── Slash Commands ──────────────────────────────────────

  var slashMenuEl = null;
  var slashMenuVisible = false;
  var slashMenuItems = [];
  var slashMenuIndex = -1;

  function getSlashCommands() {
    var commands = [];
    var actions = window.ai ? window.ai.PREDEFINED_ACTIONS : {};
    var suggested = window.ai && window.ai.suggestActions ? window.ai.suggestActions() : [];

    // Show user-facing actions as slash commands (those with a slug)
    var actionIds = Object.keys(actions);
    for (var i = 0; i < actionIds.length; i++) {
      var id = actionIds[i];
      var action = actions[id];
      if (!action || !action.slug) continue; // skip internal commands (slug: null)
      commands.push({
        command: action.slug,
        label: action.label,
        icon: action.icon,
        actionId: id,
        category: action.category || null,
        suggested: suggested.indexOf(id) !== -1
      });
    }

    // Custom actions
    var customs = (cachedSettings && cachedSettings.customActions) || [];
    for (var j = 0; j < customs.length; j++) {
      var name = customs[j].name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
      commands.push({
        command: '/' + name,
        label: customs[j].name,
        icon: '\u2726',
        customIdx: j,
        category: 'custom',
        suggested: false
      });
    }

    // Sort within each category alphabetically
    commands.sort(function (a, b) {
      return a.command.toLowerCase().localeCompare(b.command.toLowerCase());
    });

    return commands;
  }

  function onInputChange() {
    if (!dom.aiInput) return;
    var val = dom.aiInput.value;

    // Check if input starts with /
    if (val.indexOf('/') === 0) {
      var query = val.substring(1).toLowerCase();
      var all = getSlashCommands();
      var queryWord = query.split(' ')[0]; // Strip inline params for filtering
      var filtered = queryWord ? all.filter(function (c) {
        return c.command.substring(1).indexOf(queryWord) !== -1 || c.label.toLowerCase().indexOf(queryWord) !== -1;
      }) : all;

      if (filtered.length > 0) {
        showSlashMenu(filtered, all.length);
        return;
      }
    }

    hideSlashMenu();
  }

  function ensureSlashMenu() {
    if (slashMenuEl) return slashMenuEl;
    slashMenuEl = document.createElement('div');
    slashMenuEl.className = 'ai-slash-menu';
    slashMenuEl.hidden = true;
    // Insert before the input bar
    var inputBar = dom.aiInput ? dom.aiInput.closest('.ai-input-bar') : null;
    if (inputBar && inputBar.parentNode) {
      inputBar.parentNode.insertBefore(slashMenuEl, inputBar);
    }
    return slashMenuEl;
  }

  function showSlashMenu(items, totalCount) {
    var menu = ensureSlashMenu();
    slashMenuItems = items;
    slashMenuIndex = 0;
    slashMenuVisible = true;

    var categories = (window.aiPrompts && window.aiPrompts.COMMAND_CATEGORIES) || {};
    var categoryLabels = {
      create: 'Create', write: 'Write', edit: 'Edit',
      structure: 'Structure', custom: 'Custom'
    };
    for (var ck in categories) {
      if (categories.hasOwnProperty(ck)) categoryLabels[ck] = categories[ck].label;
    }

    // Show category headers only when displaying all commands (not filtered)
    var isFiltered = totalCount ? items.length < totalCount : false;
    var html = '';
    var lastCategory = null;
    // Sort by category order, then alphabetically within category
    var catOrder = { create: 1, write: 2, edit: 3, structure: 4, custom: 5 };
    var sorted = items.slice().sort(function (a, b) {
      var ca = catOrder[a.category] || 99;
      var cb = catOrder[b.category] || 99;
      if (ca !== cb) return ca - cb;
      return a.command.toLowerCase().localeCompare(b.command.toLowerCase());
    });
    // Rebuild items array to match sorted order (indices must match for navigation)
    slashMenuItems = sorted;

    for (var i = 0; i < sorted.length; i++) {
      var item = sorted[i];
      // Show category header when category changes (skip if filtering)
      if (!isFiltered && item.category && item.category !== lastCategory) {
        lastCategory = item.category;
        html += '<div class="ai-slash-category">' + escapeHtml(categoryLabels[item.category] || item.category) + '</div>';
      }
      var cls = 'ai-slash-item' + (i === 0 ? ' active' : '') + (item.suggested ? ' suggested' : '');
      html += '<div class="' + cls + '" data-idx="' + i + '">' +
        '<span class="ai-slash-icon">' + item.icon + '</span>' +
        '<span class="ai-slash-cmd">' + escapeHtml(item.command) + '</span>' +
        '<span class="ai-slash-label">' + escapeHtml(item.label) + '</span>' +
        '</div>';
    }
    menu.innerHTML = html;
    menu.hidden = false;

    // Click handler
    menu.querySelectorAll('.ai-slash-item').forEach(function (el) {
      el.addEventListener('mousedown', function (e) {
        e.preventDefault(); // prevent input blur
        slashMenuIndex = parseInt(el.getAttribute('data-idx'), 10);
        slashMenuSelect();
      });
    });
  }

  function hideSlashMenu() {
    slashMenuVisible = false;
    slashMenuIndex = -1;
    if (slashMenuEl) slashMenuEl.hidden = true;
  }

  function slashMenuMove(delta) {
    if (!slashMenuItems.length) return;
    slashMenuIndex = (slashMenuIndex + delta + slashMenuItems.length) % slashMenuItems.length;
    // Update active class
    if (slashMenuEl) {
      var items = slashMenuEl.querySelectorAll('.ai-slash-item');
      for (var i = 0; i < items.length; i++) {
        items[i].classList.toggle('active', i === slashMenuIndex);
      }
      // Scroll into view
      if (items[slashMenuIndex]) items[slashMenuIndex].scrollIntoView({ block: 'nearest' });
    }
  }

  function slashMenuSelect() {
    if (slashMenuIndex < 0 || slashMenuIndex >= slashMenuItems.length) return;
    var item = slashMenuItems[slashMenuIndex];
    hideSlashMenu();
    if (dom.aiInput) dom.aiInput.value = '';

    if (item.actionId) {
      handleAction(item.actionId);
    } else if (item.customIdx !== undefined) {
      handleCustomAction(item.customIdx);
    }
  }

  // ── Init ─────────────────────────────────────────────────

  function init() {
    cacheDom();
    if (!dom.aiPanel) return;
    initPipelines();

    window.aiStore.open().then(function () {
      return window.aiStore.getSettings();
    }).then(function (settings) {
      cachedSettings = settings;
      // Push to settingsManager so the unified modal can read them
      if (window.settingsManager) window.settingsManager.setAISettings(settings);
      showWelcomeMessage();
      syncQuickSwitcher();
    }).catch(function (err) {
      console.warn('[AI Panel] Init error:', err);
    });

    // Listen for saves from the unified settings modal
    if (window.TSCore) {
      window.TSCore.on('settings:ai-saved', function (settings) {
        cachedSettings = settings;
        syncQuickSwitcher();
      });
      window.TSCore.on('settings:lore-saved', function (lore) {
        cachedLore = lore;
      });
    }

    bindEvents();
    initQuickSwitcher();
    initDeadEndBanner();
    initSuggestionChips();
  }

  function cacheDom() {
    dom.aiPanel = document.getElementById('ai-panel');
    dom.chatMessages = document.getElementById('ai-chat-messages');
    dom.aiInput = document.getElementById('ai-input');
    dom.sendBtn = document.getElementById('ai-send-btn');
    dom.quickProvider = document.getElementById('ai-quick-provider');
    dom.quickModel = document.getElementById('ai-quick-model');
    dom.contextIndicator = document.getElementById('ai-context-indicator');
    dom.contextFill = document.getElementById('ai-context-fill');
    dom.contextLabel = document.getElementById('ai-context-label');
    dom.stopBtn = document.getElementById('ai-stop-btn');
    dom.settingsBtn = document.getElementById('ai-settings-btn');
    dom.loreBtn = document.getElementById('ai-lore-btn');
    dom.newChatBtn = document.getElementById('ai-new-chat-btn');
    dom.pipelineHost = document.getElementById('ai-pipeline-overlay-host') || document.getElementById('ai-pipeline-host');

    // Settings and Lore modals are now managed by settings.js

    // Wizard modal
    dom.wizardModal = document.getElementById('ai-wizard-modal');
    dom.wizBack = document.getElementById('ai-wiz-back');
    dom.wizNext = document.getElementById('ai-wiz-next');
    dom.wizGenerate = document.getElementById('ai-wiz-generate');
    dom.wizOutlineText = document.getElementById('ai-wiz-outline-text');
    dom.wizOutlineStatus = document.getElementById('ai-wiz-outline-status');
    dom.wizStatusText = document.getElementById('ai-wiz-status-text');
    dom.wizardPipelineHost = document.getElementById('ai-wizard-pipeline-host');
  }

  function bindEvents() {
    // Close panel button
    var closeBtn = document.getElementById('ai-panel-close');
    if (closeBtn) closeBtn.addEventListener('click', function () {
      if (dom.aiPanel) dom.aiPanel.hidden = true;
      var toggleBtn = document.getElementById('btn-ai-toggle');
      if (toggleBtn) toggleBtn.classList.remove('active');
      localStorage.setItem('tellstory_ai_panel_open', '0');
    });

    // Send
    if (dom.sendBtn) dom.sendBtn.addEventListener('click', sendUserMessage);
    if (dom.aiInput) {
      dom.aiInput.addEventListener('keydown', function (e) {
        // Slash command menu navigation
        if (slashMenuVisible) {
          if (e.key === 'ArrowDown') { e.preventDefault(); slashMenuMove(1); return; }
          if (e.key === 'ArrowUp') { e.preventDefault(); slashMenuMove(-1); return; }
          if (e.key === 'Enter' || e.key === 'Tab') {
            e.preventDefault();
            slashMenuSelect();
            return;
          }
          if (e.key === 'Escape') { e.preventDefault(); hideSlashMenu(); return; }
        }
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          sendUserMessage();
        }
      });
      dom.aiInput.addEventListener('input', onInputChange);
    }

    // Stop
    if (dom.stopBtn) dom.stopBtn.addEventListener('click', function () {
      window.aiProviders.abort();
      failPanelPipeline('Response stopped by the user.');
      setStreaming(false);
      // Finalize any in-progress streaming message
      var streaming = dom.chatMessages && dom.chatMessages.querySelector('.ai-msg-streaming');
      if (streaming) {
        var contentEl = streaming.querySelector('.ai-msg-content');
        var partialText = contentEl ? contentEl.textContent : '';
        finalizeStreamingMessage(streaming, partialText);
        appendSystemMessage('Response stopped.');
      }
    });

    // New Chat — archives current conversation and starts fresh
    if (dom.newChatBtn) dom.newChatBtn.addEventListener('click', function () {
      if (!currentStoryName) return;
      if (isStreaming) return;

      // Archive current conversation (if it has messages), then clear
      window.ai.archiveConversation(currentStoryName).then(function (session) {
        window.ai.clearContinuityResult(currentStoryName);
        if (dom.chatMessages) dom.chatMessages.innerHTML = '';
        if (panelPipeline) panelPipeline.reset();
        _sessionTokensIn = 0;
        _sessionTokensOut = 0;
        updateSessionTotal();
        showWelcomeMessage();
        if (session) {
          appendSystemMessage('Previous chat archived.');
        }
      }).catch(function () {
        // Fallback: just clear without archiving
        window.ai.clearConversation(currentStoryName);
        if (dom.chatMessages) dom.chatMessages.innerHTML = '';
        if (panelPipeline) panelPipeline.reset();
        _sessionTokensIn = 0;
        _sessionTokensOut = 0;
        updateSessionTotal();
        showWelcomeMessage();
      });
    });

    // Settings → unified settings modal (AI section)
    if (dom.settingsBtn) dom.settingsBtn.addEventListener('click', function () {
      if (window.settingsManager) window.settingsManager.openModal('ai');
    });

    // Lore → unified settings modal (Story section)
    if (dom.loreBtn) dom.loreBtn.addEventListener('click', function () {
      if (window.settingsManager) window.settingsManager.openModal('story');
    });

    // Session history viewer
    var historyBtn = document.getElementById('ai-history-btn');
    if (historyBtn) historyBtn.addEventListener('click', openSessionViewer);

    // Wizard modal
    bindModalClose('ai-wizard-modal', 'ai-wizard-close', null);
    if (dom.wizBack) dom.wizBack.addEventListener('click', wizardBack);
    if (dom.wizNext) dom.wizNext.addEventListener('click', wizardNext);
    if (dom.wizGenerate) dom.wizGenerate.addEventListener('click', wizardGenerate);
    bindWizardChips();
  }

  function bindModalClose(modalId, closeId, cancelId) {
    var modal = document.getElementById(modalId);
    if (!modal) return;
    var close = document.getElementById(closeId);
    var cancel = document.getElementById(cancelId);
    var backdrop = modal.querySelector('.node-editor-backdrop');
    function hide() {
      modal.hidden = true;
      var dialog = modal.querySelector('.node-editor-dialog');
      if (dialog) dialog.classList.remove('node-editor-fullscreen');
    }
    if (close) close.addEventListener('click', hide);
    if (cancel) cancel.addEventListener('click', hide);
    if (backdrop) backdrop.addEventListener('click', hide);
  }

  // ── Empty State ──────────────────────────────────────────

  // ── Welcome Message ───────────────────────────────────────

  function showWelcomeMessage() {
    if (!dom.chatMessages) return;
    // Don't show if there are already messages
    if (dom.chatMessages.querySelector('.ai-msg')) return;
    // Remove any existing welcome
    var oldWelcome = dom.chatMessages.querySelector('.ai-welcome');
    if (oldWelcome) oldWelcome.remove();

    var hasKey = cachedSettings && cachedSettings.providers &&
      cachedSettings.providers[cachedSettings.provider] &&
      cachedSettings.providers[cachedSettings.provider].apiKey;
    if (cachedSettings && cachedSettings.provider === 'ollama') hasKey = true;

    var welcome = document.createElement('div');
    welcome.className = 'ai-welcome';

    if (!hasKey) {
      welcome.innerHTML =
        '<div class="ai-welcome-title">AI Assistant</div>' +
        '<p>Configure your API key to get started.</p>' +
        '<button class="btn btn-secondary btn-small ai-welcome-settings">Open Settings</button>';
      var settingsBtn = welcome.querySelector('.ai-welcome-settings');
      if (settingsBtn) {
        settingsBtn.addEventListener('click', function () {
          if (window.settingsManager) window.settingsManager.openModal('ai');
        });
      }
    } else {
      // Contextual welcome based on story state
      var editor = window.editor;
      var hasStory = editor && editor.state && editor.state.parsedData &&
        editor.state.parsedData.knots && Object.keys(editor.state.parsedData.knots).length > 0;
      var knotCount = hasStory ? Object.keys(editor.state.parsedData.knots).length : 0;
      var selectedKnot = editor && editor.state && editor.state.selectedKnot;

      var title = '<div class="ai-welcome-title">AI Assistant</div>';
      var hint = '';
      var cmdsHtml = '';

      if (!hasStory) {
        // No story loaded — focus on creation
        hint = '<p>Start a new story or load one to get going.</p>';
        cmdsHtml =
          '<div class="ai-welcome-section">' +
            '<div class="ai-welcome-section-label">Get Started</div>' +
            '<div class="ai-welcome-commands">' +
              '<button class="ai-welcome-action" data-action="generate_story">\u2728 Story Wizard</button>' +
            '</div>' +
          '</div>' +
          '<p class="ai-welcome-hint">Or type a message to chat freely.</p>';
      } else if (knotCount <= 3) {
        // Small story — help build it out
        hint = '<p>' + knotCount + ' scene' + (knotCount !== 1 ? 's' : '') + ' so far. Let\u2019s build it out.</p>';
        cmdsHtml = '<div class="ai-welcome-section">' +
          '<div class="ai-welcome-section-label">Suggested</div>' +
          '<div class="ai-welcome-commands">';
        if (selectedKnot) {
          cmdsHtml +=
            '<button class="ai-welcome-action" data-action="expand_scene">\uD83D\uDD0D Expand Scene</button>' +
            '<button class="ai-welcome-action" data-action="add_choices">\u2194\uFE0F Add Choices</button>' +
            '<button class="ai-welcome-action" data-action="continue_story">\u27A1\uFE0F Continue</button>';
        } else {
          cmdsHtml +=
            '<button class="ai-welcome-action" data-action="generate_story">\u2728 Story Wizard</button>';
        }
        cmdsHtml += '</div></div>' +
          '<p class="ai-welcome-hint">Select a scene and type <strong>/</strong> for all commands.</p>';
      } else {
        // Larger story — show editing/structure tools
        hint = '<p>' + knotCount + ' scenes. Type <strong>/</strong> for commands.</p>';
        cmdsHtml = '<div class="ai-welcome-section">' +
          '<div class="ai-welcome-section-label">Suggested</div>' +
          '<div class="ai-welcome-commands">';
        if (selectedKnot) {
          cmdsHtml +=
            '<button class="ai-welcome-action" data-action="improve">\u2B06\uFE0F Improve</button>' +
            '<button class="ai-welcome-action" data-action="expand_scene">\uD83D\uDD0D Expand</button>' +
            '<button class="ai-welcome-action" data-action="cowrite">\u270D Co-Write</button>';
        }
        cmdsHtml +=
          '<button class="ai-welcome-action" data-action="check_continuity">\uD83D\uDD0E Continuity</button>' +
          '<button class="ai-welcome-action" data-action="production_review">\uD83C\uDFAC Production Review</button>' +
          '</div></div>';
      }

      welcome.innerHTML = title + hint + cmdsHtml;

      // Bind action buttons
      var actionBtns = welcome.querySelectorAll('.ai-welcome-action');
      for (var i = 0; i < actionBtns.length; i++) {
        actionBtns[i].addEventListener('click', function () {
          var actionId = this.getAttribute('data-action');
          if (actionId) handleAction(actionId);
        });
      }
    }

    dom.chatMessages.appendChild(welcome);
  }

  function handleCustomAction(idx) {
    if (isStreaming || !cachedSettings) return;
    var customs = cachedSettings.customActions || [];
    var action = customs[idx];
    if (!action) return;

    var providerKey = cachedSettings.providers &&
      cachedSettings.providers[cachedSettings.provider] &&
      cachedSettings.providers[cachedSettings.provider].apiKey;
    if (!providerKey && cachedSettings.provider !== 'ollama') {
      if (window.settingsManager) window.settingsManager.openModal('ai');
      return;
    }

    // Resolve all template variables from prompt context
    var prompt = action.prompt;
    var ctx = (window.aiContext && window.aiContext.buildPromptContext) ? window.aiContext.buildPromptContext({}) : {};
    prompt = prompt.replace(/\{knotName\}/g, ctx.knotName || '');
    prompt = prompt.replace(/\{knotSource\}/g, ctx.knotSource || '');
    prompt = prompt.replace(/\{storyOverview\}/g, ctx.storyOverview || '');
    prompt = prompt.replace(/\{characters\}/g, ctx.characters || '');
    prompt = prompt.replace(/\{variables\}/g, ctx.compactVarList || '');
    prompt = prompt.replace(/\{selectedText\}/g, ctx.selectedText || '');
    prompt = prompt.replace(/\{knotType\}/g, (ctx.knotName && ctx.allKnots && ctx.allKnots[ctx.knotName]) ? (ctx.allKnots[ctx.knotName].type || 'plot') : '');
    prompt = prompt.replace(/\{chapterName\}/g, ctx.chapterName || '');
    prompt = prompt.replace(/\{storyGraph\}/g, ctx.storyGraphMap || '');

    appendMessage('user', '\u2726 ' + action.name);
    setStreaming(true);
    var msgEl = appendMessage('assistant', '', true);
    var customDraftStarted = false;
    beginPanelPipeline('action', action.name, 'Gathering context for the custom prompt.');

    window.ai.sendChat(currentStoryName, prompt, cachedSettings, cachedLore, {
      onChunk: function (chunk) {
        if (chunk.type === 'text') {
          if (!customDraftStarted) {
            customDraftStarted = true;
            panelPipelineDraft('action', 'Drafting the custom response.');
          }
          updateStreamingMessage(msgEl, chunk.content);
        }
      },
      onDone: function (result) {
        panelPipelineCheck('action', 'Reviewing the response before showing it.');
        var retrying = finalizeStreamingMessage(msgEl, result.text, result.usage);
        if (!retrying) {
          completePanelPipeline('action', result, 'Custom response is ready to review.');
          setStreaming(false);
        }
      },
      onError: function (err) {
        finalizeStreamingMessage(msgEl, '');
        appendSystemMessage('Error: ' + err.message);
        failPanelPipeline(err.message);
        setStreaming(false);
      }
    });
  }

  function handleAction(actionId, inlineParams) {
    if (isStreaming) return;
    if (!cachedSettings) return;

    var providerKey = cachedSettings.providers &&
      cachedSettings.providers[cachedSettings.provider] &&
      cachedSettings.providers[cachedSettings.provider].apiKey;
    if (!providerKey && cachedSettings.provider !== 'ollama') {
      if (window.settingsManager) window.settingsManager.openModal('ai');
      return;
    }

    // Story generation opens the wizard instead of chat
    if (actionId === 'generate_story') {
      openWizard();
      return;
    }

    // Co-write enters a special mode
    if (actionId === 'cowrite') {
      enterCoWriteMode();
      return;
    }

    var prompt = window.ai.resolveActionPrompt(actionId);
    if (!prompt) {
      var action = window.ai.PREDEFINED_ACTIONS[actionId];
      if (action && action.requiresKnot) {
        appendSystemMessage('Select a scene in the graph first to use "' + action.label + '".');
      }
      return;
    }

    // Word count target for expand_scene and improve
    if (actionId === 'expand_scene' || actionId === 'improve') {
      // If inline param is a number, use it as word count target (skip modal)
      var inlineWordCount = inlineParams ? parseInt(inlineParams, 10) : NaN;
      if (!isNaN(inlineWordCount) && inlineWordCount > 0) {
        var knotCtx = window.ai.getSelectedKnotContext();
        var currentCount = knotCtx ? (knotCtx.knotSource || '').split(/\s+/).length : 0;
        prompt += '\n\nTarget approximately ' + inlineWordCount + ' words. Current word count: ' + currentCount + '.';
        executeActionWithPrompt(actionId, prompt);
        return;
      }
      // Non-numeric inline params are additional instructions
      if (inlineParams) {
        prompt += '\n\nAdditional instructions: ' + inlineParams;
      }
      showWordCountInput(actionId, function (target, currentCount) {
        if (target) {
          prompt += '\n\nTarget approximately ' + target + ' words. Current word count: ' + currentCount + '.';
        }
        executeActionWithPrompt(actionId, prompt);
      });
      return;
    }

    // Append inline params as additional instructions for other commands
    if (inlineParams) {
      prompt += '\n\nAdditional instructions: ' + inlineParams;
    }

    executeActionWithPrompt(actionId, prompt);
  }

  function executeActionWithPrompt(actionId, prompt) {
    // Show action label in chat
    var action = window.ai.PREDEFINED_ACTIONS[actionId];
    var pipelineKind = commandPipelineKind(actionId);
    var actionLabel = action ? action.label : actionId;
    appendMessage('user', action ? action.icon + ' ' + action.label : prompt);
    if (window.outputLog) window.outputLog('AI: ' + (action ? action.label : actionId) + (cachedSettings ? ' [' + cachedSettings.model + ']' : ''), 'info', 'debug');

    setStreaming(true);
    var msgEl = appendMessage('assistant', '', true);
    var actionDraftStarted = false;
    beginPanelPipeline(
      pipelineKind,
      actionLabel,
      pipelineKind === 'production'
        ? 'Gathering project structure, Designer scenes, assets, and validation notes.'
        : 'Gathering story context, selected scene, lore, and validation notes.'
    );

    // Store prompt metadata for regeneration
    msgEl.setAttribute('data-action-id', actionId || '');
    msgEl.setAttribute('data-prompt', prompt);

    // Use sendChat with the resolved+modified prompt (not executeAction,
    // which would re-resolve and lose the word count suffix)
    window.ai.sendChat(currentStoryName, prompt, cachedSettings, cachedLore, {
      onChunk: function (chunk) {
        if (chunk.type === 'text') {
          if (!actionDraftStarted) {
            actionDraftStarted = true;
            panelPipelineDraft(
              pipelineKind,
              pipelineKind === 'production'
                ? 'Reviewing scenes, choices, metadata, and visual production needs.'
                : pipelineKind === 'ink' ? 'Drafting Ink changes.' : 'Drafting the response.'
            );
          }
          updateStreamingMessage(msgEl, chunk.content);
        }
      },
      onDone: function (result) {
        panelPipelineCheck(
          pipelineKind,
          pipelineKind === 'production'
            ? 'Checking assets, export risks, and recommended next steps.'
            : pipelineKind === 'ink' ? 'Checking Ink and preparing review actions.' : 'Reviewing the AI result.'
        );
        var retrying = finalizeStreamingMessage(msgEl, result.text, result.usage);
        if (!retrying) {
          completePanelPipeline(
            pipelineKind,
            result,
            pipelineKind === 'production'
              ? 'Production review is ready.'
              : pipelineKind === 'ink' ? 'Ink draft is ready to review or apply.' : 'Response is ready to review.'
          );
          setStreaming(false);
        }
        // After continuity check, store result and show fix button
        if (actionId === 'check_continuity') {
          // Only store if issues were found (not "no issues" responses)
          var lower = result.text.toLowerCase();
          if (lower.indexOf('no continuity issues') === -1 && lower.indexOf('no issues found') === -1) {
            window.ai.setContinuityResult(currentStoryName, result.text);
          }
        }
        // After fix continuity, clear the flag
        if (actionId === 'fix_continuity') {
          window.ai.clearContinuityResult(currentStoryName);
        }
      },
      onError: function (err) {
        finalizeStreamingMessage(msgEl, '');
        appendSystemMessage('Error: ' + err.message);
        if (window.outputLog) window.outputLog('AI error: ' + err.message, 'error', 'debug');
        failPanelPipeline(err.message);
        setStreaming(false);
      }
    });
  }

  // ── Chat Messages ────────────────────────────────────────

  // Streaming markdown state
  var streamingText = {};   // streamId -> accumulated raw text
  var streamingTimer = {};  // streamId -> setTimeout handle
  var streamIdCounter = 0;

  function appendMessage(role, content, isStream) {
    if (!dom.chatMessages) return null;
    var div = document.createElement('div');
    div.className = 'ai-msg ai-msg-' + role;
    if (isStream) {
      div.classList.add('ai-msg-streaming');
      var sid = ++streamIdCounter;
      div.setAttribute('data-stream-id', sid);
      streamingText[sid] = '';
    }

    var avatar = document.createElement('div');
    avatar.className = 'ai-msg-avatar';
    avatar.textContent = role === 'assistant' ? 'AI' : 'You';

    var body = document.createElement('div');
    body.className = 'ai-msg-body';

    var contentEl = document.createElement('div');
    contentEl.className = 'ai-msg-content';
    if (content) {
      // Render markdown for restored assistant messages, plain text for user
      if (role === 'assistant' && window.aiMarkdown) {
        contentEl.innerHTML = window.aiMarkdown.render(content);
      } else {
        contentEl.textContent = content;
      }
    }

    body.appendChild(contentEl);
    div.appendChild(avatar);
    div.appendChild(body);
    dom.chatMessages.appendChild(div);
    scrollChatToBottom();
    return div;
  }

  function appendSystemMessage(text) {
    if (!dom.chatMessages) return;
    var div = document.createElement('div');
    div.className = 'ai-msg ai-msg-system';
    div.textContent = text;
    dom.chatMessages.appendChild(div);
    scrollChatToBottom();
  }

  function updateStreamingMessage(el, textDelta) {
    if (!el) return;
    var sid = el.getAttribute('data-stream-id');
    if (sid) {
      streamingText[sid] = (streamingText[sid] || '') + textDelta;
      // Throttled markdown render (every 30ms for responsive feel)
      if (!streamingTimer[sid]) {
        streamingTimer[sid] = setTimeout(function () {
          streamingTimer[sid] = null;
          var contentEl = el.querySelector('.ai-msg-content');
          if (contentEl && window.aiMarkdown) {
            contentEl.innerHTML = window.aiMarkdown.render(streamingText[sid]);
          }
          scrollChatToBottom();
        }, 30);
      }
    } else {
      // Fallback: plain text append
      var contentEl = el.querySelector('.ai-msg-content');
      if (contentEl) contentEl.textContent += textDelta;
      scrollChatToBottom();
    }
  }

  // Mark an action button as applied and show an undo button alongside it
  function markApplied(btn, actionsDiv) {
    var originalLabel = btn.textContent;
    btn.textContent = 'Applied!';
    btn.disabled = true;

    if (actionsDiv) {
      // Hide all other action buttons except the applied one and undo
      var allBtns = actionsDiv.querySelectorAll('.ai-msg-action-btn');
      for (var i = 0; i < allBtns.length; i++) {
        if (allBtns[i] !== btn && !allBtns[i].classList.contains('ai-undo-btn')) {
          allBtns[i].hidden = true;
        }
      }

      // Hide the refine bar if present (sibling of actionsDiv)
      var msgBody = actionsDiv.parentNode;
      if (msgBody) {
        var refineBar = msgBody.querySelector('.ai-refine-bar');
        if (refineBar) refineBar.hidden = true;
      }

      // Add undo button if not already present
      if (!actionsDiv.querySelector('.ai-undo-btn')) {
        var undoBtn = document.createElement('button');
        undoBtn.className = 'ai-msg-action-btn ai-undo-btn';
        undoBtn.textContent = 'Undo';
        undoBtn.addEventListener('click', function () {
          if (window.editor && window.editor.undo) {
            window.editor.undo();
            undoBtn.textContent = 'Undone!';
            undoBtn.disabled = true;
            // Re-enable the apply button and show others so they can re-apply
            btn.textContent = originalLabel;
            btn.disabled = false;
            for (var j = 0; j < allBtns.length; j++) {
              allBtns[j].hidden = false;
            }
            var refBar = msgBody ? msgBody.querySelector('.ai-refine-bar') : null;
            if (refBar) refBar.hidden = false;
          }
        });
        actionsDiv.appendChild(undoBtn);
      }
    }
  }

  function finalizeStreamingMessage(el, fullText, usage) {
    if (!el) return;
    el.classList.remove('ai-msg-streaming');

    // Clean up streaming state
    var sid = el.getAttribute('data-stream-id');
    if (sid) {
      if (streamingTimer[sid]) {
        clearTimeout(streamingTimer[sid]);
        delete streamingTimer[sid];
      }
      // Use accumulated text if fullText is empty
      if (!fullText) fullText = streamingText[sid] || '';
      delete streamingText[sid];
    }

    if (!fullText) return;

    // Store raw text for code extraction (data attribute)
    el.setAttribute('data-raw-text', fullText);

    // Final markdown render
    var contentEl = el.querySelector('.ai-msg-content');
    if (contentEl && window.aiMarkdown) {
      contentEl.innerHTML = window.aiMarkdown.render(fullText);
    }

    // Store usage for token badge
    if (usage) {
      el.setAttribute('data-usage-in', usage.input || 0);
      el.setAttribute('data-usage-out', usage.output || 0);
      // Update context meter with input tokens as proxy for context size
      updateContextIndicator(usage.input || 0, usage.contextLimit || 0);
    }

    // Extract ink code from the response
    var inkCode = window.aiInk.extractInkCode(fullText);

    // Post-process before validation
    // Determine if this is a fragment (modifying existing story) or a full story (replacing)
    // Full story actions like generate_story should always get -> start and auto-declare VARs
    var actionId = el.getAttribute('data-action-id') || '';
    var looksLikeFullStory = inkCode && /^===\s*start\s*===/m.test(inkCode);
    var isFullStory = actionId === 'generate_story' || actionId === 'wizard_generate' || looksLikeFullStory;
    var hasExistingStory = !isFullStory && window.editor && window.editor.state && window.editor.state.parsedData &&
      Object.keys(window.editor.state.parsedData.knots).length > 0;
    if (inkCode) inkCode = window.aiInk.postProcessInk(inkCode, { isFragment: hasExistingStory });

    // Auto-retry: compile check and retry if errors found (max 2 attempts)
    if (inkCode && !el.getAttribute('data-retry-done')) {
      var compiled = window.aiInk.compileInkFragment(inkCode);
      if (!compiled.success && compiled.errors.length > 0) {
        el.setAttribute('data-retry-done', '1');
        el.setAttribute('data-auto-retrying', '1');
        attemptAutoRetry(el, inkCode, compiled.errors, 0);
        return true; // Signal that retry is in progress — caller should NOT setStreaming(false)
      }
    }

    // Run pre-apply validation on the extracted ink
    var validation = inkCode ? window.aiInk.validateAiOutput(inkCode) : null;

    var actionsDiv = document.createElement('div');
    actionsDiv.className = 'ai-msg-actions';
    var hasButtons = false;
    var hasBlockingErrors = validation && validation.errors.length > 0;

    // Show validation banner if issues found + log to output panel
    if (validation && (validation.errors.length > 0 || validation.warnings.length > 0)) {
      var bannerDiv = document.createElement('div');
      bannerDiv.className = 'ai-validation-banner';
      if (validation.errors.length > 0) bannerDiv.classList.add('ai-validation-errors');
      else bannerDiv.classList.add('ai-validation-warnings');

      var bannerHtml = '';
      if (validation.errors.length > 0) {
        bannerHtml += '<strong>Errors:</strong> ';
        bannerHtml += validation.errors.map(function (e) { return escapeHtml(e); }).join('; ');
      }
      if (validation.warnings.length > 0) {
        if (bannerHtml) bannerHtml += '<br>';
        bannerHtml += '<strong>Warnings:</strong> ';
        bannerHtml += validation.warnings.map(function (w) { return escapeHtml(w); }).join('; ');
      }
      bannerDiv.innerHTML = bannerHtml;
      actionsDiv.appendChild(bannerDiv);

      // Log to output panel
      if (window.outputLog) {
        for (var ei = 0; ei < validation.errors.length; ei++) {
          window.outputLog('AI output: ' + validation.errors[ei], 'error');
        }
        for (var wi = 0; wi < validation.warnings.length; wi++) {
          window.outputLog('AI output: ' + validation.warnings[wi], 'warning');
        }
      }
      if (window.refreshOutputProblems) window.refreshOutputProblems();
    }

    // Apply to selected knot — only for single-knot responses or when no multi-knot buttons will show
    var selectedKnot = window.editor && window.editor.state && window.editor.state.selectedKnot;
    var parsedKnotCount = inkCode ? (inkCode.match(/^===\s*\w+\s*===/gm) || []).length : 0;
    if (selectedKnot && inkCode && parsedKnotCount <= 1) {
      var applyBtn = document.createElement('button');
      applyBtn.className = 'ai-msg-action-btn';
      applyBtn.textContent = 'Apply to ' + selectedKnot;
      applyBtn.addEventListener('click', function (e) {
        // Shift+click bypasses diff preview (power user shortcut)
        if (e.shiftKey) {
          applyToKnot(selectedKnot, inkCode);
          markApplied(applyBtn, actionsDiv);
          return;
        }
        // Show diff preview — strip preamble and extract just the target knot
        var oldSource = window.editor.getKnotSource(selectedKnot) || '';
        var diffInk = inkCode;
        // Strip preamble before first knot header
        var diffHeaderPos = diffInk.search(/^===\s*\w+\s*===/m);
        if (diffHeaderPos > 0) diffInk = diffInk.substring(diffHeaderPos);
        // Extract just the first knot for diff preview
        var diffParsed = window.aiInk.parseKnotsFromSource(diffInk);
        var newInk = diffParsed.length > 0 ? diffParsed[0].source.replace(/^===\s*\w+\s*===\s*\n?/, '') : diffInk.replace(/^===\s*\w+\s*===\s*\n?/, '');
        var newSource = '=== ' + selectedKnot + ' ===\n' + newInk;
        showDiffModal(selectedKnot, oldSource, newSource, function () {
          applyToKnot(selectedKnot, inkCode);
          markApplied(applyBtn, actionsDiv);
        });
      });
      actionsDiv.appendChild(applyBtn);
      hasButtons = true;
    }

    // Multi-knot responses: smart button based on content
    if (inkCode && /===\s*\w+\s*===/m.test(inkCode)) {
      var parsed = window.aiInk.parseKnotsFromSource(inkCode);
      var existingKnots = window.editor && window.editor.state && window.editor.state.parsedData
        ? window.editor.state.parsedData.knots : {};
      var existingList = parsed.filter(function (k) { return !!existingKnots[k.name]; });
      var newList = parsed.filter(function (k) { return !existingKnots[k.name]; });

      if (existingList.length > 0 && newList.length > 0) {
        // Mixed: updated existing + new knots — single "Apply All" button with diff
        var applyAllBtn = document.createElement('button');
        applyAllBtn.className = 'ai-msg-action-btn ai-msg-action-primary';
        applyAllBtn.textContent = 'Apply All (' + existingList.length + ' updated, ' + newList.length + ' new)';
        applyAllBtn.addEventListener('click', function (e) {
          if (e.shiftKey) {
            replaceExistingKnots(existingList.map(function (k) { return k.source; }).join('\n\n'));
            insertAsNewKnots(newList.map(function (k) { return k.source; }).join('\n\n'));
            markApplied(applyAllBtn, actionsDiv);
            return;
          }
          var diffs = buildKnotDiffs(existingList, existingKnots);
          for (var ni = 0; ni < newList.length; ni++) {
            var newLines = newList[ni].source.split('\n');
            var newDiff = [];
            for (var nl = 0; nl < newLines.length; nl++) {
              newDiff.push({ type: 'add', line: newLines[nl] });
            }
            diffs.push({ name: newList[ni].name + ' (new)', diff: newDiff });
          }
          showCompoundDiffModal(diffs, function () {
            replaceExistingKnots(existingList.map(function (k) { return k.source; }).join('\n\n'));
            insertAsNewKnots(newList.map(function (k) { return k.source; }).join('\n\n'));
            markApplied(applyAllBtn, actionsDiv);
          });
        });
        actionsDiv.appendChild(applyAllBtn);
        hasButtons = true;
      } else if (existingList.length > 0) {
        // Only updated existing knots — show diff
        var updateBtn = document.createElement('button');
        updateBtn.className = 'ai-msg-action-btn';
        updateBtn.textContent = 'Update ' + existingList.length + ' knot' + (existingList.length !== 1 ? 's' : '');
        updateBtn.addEventListener('click', function (e) {
          if (e.shiftKey) {
            replaceExistingKnots(inkCode);
            markApplied(updateBtn, actionsDiv);
            return;
          }
          var diffs = buildKnotDiffs(existingList, existingKnots);
          showCompoundDiffModal(diffs, function () {
            replaceExistingKnots(inkCode);
            markApplied(updateBtn, actionsDiv);
          });
        });
        actionsDiv.appendChild(updateBtn);
        hasButtons = true;
      } else if (newList.length > 0) {
        // Only new knots
        var insertBtn = document.createElement('button');
        insertBtn.className = 'ai-msg-action-btn';
        insertBtn.textContent = 'Insert ' + newList.length + ' new knot' + (newList.length !== 1 ? 's' : '');
        insertBtn.addEventListener('click', function () {
          insertAsNewKnots(inkCode);
          markApplied(insertBtn, actionsDiv);
        });
        actionsDiv.appendChild(insertBtn);
        hasButtons = true;
      }
    }

    // "Apply Fix" — for compilation error fixes that may contain VAR declarations and/or knot updates
    if (inkCode) {
      // Detect VAR declarations in the fix
      var varLines = [];
      var knotCode = '';
      var codeLines = inkCode.split('\n');
      for (var vli = 0; vli < codeLines.length; vli++) {
        if (/^\s*VAR\s+\w+\s*=/.test(codeLines[vli])) {
          varLines.push(codeLines[vli].trim());
        } else {
          knotCode += codeLines[vli] + '\n';
        }
      }

      // Filter out VARs that already exist in the story
      var existingVars = {};
      if (window.editor && window.editor.state && window.editor.state.parsedData &&
          window.editor.state.parsedData.variables) {
        var storyVars = window.editor.state.parsedData.variables;
        for (var sv in storyVars) {
          if (storyVars.hasOwnProperty(sv)) existingVars[sv] = true;
        }
      }
      var newVarLines = varLines.filter(function (line) {
        var nameMatch = line.match(/^\s*VAR\s+(\w+)\s*=/);
        return nameMatch && !existingVars[nameMatch[1]];
      });

      var hasNewVars = newVarLines.length > 0;
      var hasKnots = /===\s*\w+\s*===/m.test(knotCode);

      // Show Apply Fix if there are NEW VAR declarations
      if (hasNewVars && !hasKnots && !selectedKnot) {
        var applyFixBtn = document.createElement('button');
        applyFixBtn.className = 'ai-msg-action-btn';
        applyFixBtn.textContent = 'Apply Fix (' + newVarLines.length + ' new VAR' + (newVarLines.length !== 1 ? 's' : '') + ')';
        applyFixBtn.addEventListener('click', function () {
          var editor = window.editor;
          if (!editor || !editor.state) return;
          if (editor.pushUndo) editor.pushUndo('AI: apply compile fix');
          // Prepend new VAR declarations to story source (before any knots)
          var src = editor.state.rawSource;
          var firstKnotIdx = src.search(/^===\s*\w+\s*===/m);
          var newBlock = newVarLines.join('\n') + '\n';
          if (firstKnotIdx > 0) {
            // Insert before first knot, after existing VARs/diverts
            editor.state.rawSource = src.substring(0, firstKnotIdx) + newBlock + '\n' + src.substring(firstKnotIdx);
          } else if (firstKnotIdx === 0) {
            editor.state.rawSource = newBlock + '\n' + src;
          } else {
            editor.state.rawSource = src + '\n' + newBlock;
          }
          if (editor.reprocessAfterEdit) editor.reprocessAfterEdit();
          if (editor.showToast) editor.showToast('Added ' + newVarLines.length + ' VAR declaration(s)');
          markApplied(applyFixBtn, actionsDiv);
        });
        actionsDiv.appendChild(applyFixBtn);
        hasButtons = true;
      }
    }

    // Replace entire story (when response has many knots including start)
    if (inkCode && /===\s*start\s*===/m.test(inkCode)) {
      var cleanedSource = window.aiInk.postProcessInk(inkCode);
      var replaceBtn = document.createElement('button');
      replaceBtn.className = 'ai-msg-action-btn';
      replaceBtn.textContent = 'Load as new story';
      replaceBtn.addEventListener('click', function () {
        if (window.editor) {
          if (window.editor.pushUndo) window.editor.pushUndo('AI: load generated story');
          window.editor.state.fileName = 'ai-story.ink';
          window.editor.processSource(cleanedSource);
          if (window.editor.showToast) window.editor.showToast('Story loaded from AI response');
        }
        markApplied(replaceBtn, actionsDiv);
      });
      actionsDiv.appendChild(replaceBtn);
      hasButtons = true;
    }

    // View source button — opens editable modal for debugging
    if (inkCode) {
      var viewBtn = document.createElement('button');
      viewBtn.className = 'ai-msg-action-btn';
      viewBtn.textContent = 'View Source';
      viewBtn.addEventListener('click', function () {
        openSourceViewer(inkCode);
      });
      actionsDiv.appendChild(viewBtn);
      hasButtons = true;
    }

    // Copy button (always shown when there's ink code or substantial text)
    if (inkCode || fullText.length > 100) {
      var copyBtn = document.createElement('button');
      copyBtn.className = 'ai-msg-action-btn';
      copyBtn.textContent = 'Copy';
      copyBtn.addEventListener('click', function () {
        navigator.clipboard.writeText(inkCode || fullText).then(function () {
          copyBtn.textContent = 'Copied!';
          setTimeout(function () { copyBtn.textContent = 'Copy'; }, 2000);
        });
      });
      actionsDiv.appendChild(copyBtn);
      hasButtons = true;
    }

    // Regenerate button — always available for assistant messages with a stored prompt
    var storedPrompt = el.getAttribute('data-prompt');
    if (storedPrompt) {
      var regenBtn = document.createElement('button');
      regenBtn.className = 'ai-msg-action-btn ai-regen-btn';
      regenBtn.textContent = 'Regenerate';
      regenBtn.addEventListener('click', function () {
        if (isStreaming) return;
        var actionId = el.getAttribute('data-action-id') || '';
        // Remove current assistant message + its user message from DOM
        var userMsg = el.previousElementSibling;
        if (userMsg && userMsg.classList.contains('ai-msg-user') && userMsg.parentNode) {
          userMsg.parentNode.removeChild(userMsg);
        }
        if (el.parentNode) el.parentNode.removeChild(el);
        // Re-send (both paths go through executeActionWithPrompt or manual replay)
        if (actionId) {
          executeActionWithPrompt(actionId, storedPrompt);
        } else {
          appendMessage('user', storedPrompt.length > 100 ? storedPrompt.substring(0, 100) + '...' : storedPrompt);
          setStreaming(true);
          var newMsgEl = appendMessage('assistant', '', true);
          newMsgEl.setAttribute('data-prompt', storedPrompt);
          window.ai.sendChat(currentStoryName, storedPrompt, cachedSettings, cachedLore, {
            onChunk: function (chunk) {
              if (chunk.type === 'text') updateStreamingMessage(newMsgEl, chunk.content);
            },
            onDone: function (result) {
              var retrying = finalizeStreamingMessage(newMsgEl, result.text, result.usage);
              if (!retrying) setStreaming(false);
            },
            onError: function (err) {
              finalizeStreamingMessage(newMsgEl, '');
              appendSystemMessage('Error: ' + err.message);
              setStreaming(false);
            }
          });
        }
      });
      actionsDiv.appendChild(regenBtn);
      hasButtons = true;
    }

    // If there are blocking errors, disable apply/update/insert buttons and add override
    if (hasBlockingErrors && hasButtons) {
      var applyBtns = actionsDiv.querySelectorAll('.ai-msg-action-btn:not(.ai-regen-btn)');
      for (var bi = 0; bi < applyBtns.length; bi++) {
        var btnText = applyBtns[bi].textContent.toLowerCase();
        if (btnText.indexOf('copy') === -1 && btnText.indexOf('view') === -1 && btnText.indexOf('regenerate') === -1) {
          applyBtns[bi].disabled = true;
          applyBtns[bi].title = 'Disabled due to validation errors';
        }
      }
      var overrideBtn = document.createElement('button');
      overrideBtn.className = 'ai-msg-action-btn ai-override-btn';
      overrideBtn.textContent = 'Apply anyway';
      overrideBtn.addEventListener('click', function () {
        // Re-enable all disabled apply buttons and remove the override
        var disabled = actionsDiv.querySelectorAll('.ai-msg-action-btn:disabled');
        for (var di = 0; di < disabled.length; di++) {
          disabled[di].disabled = false;
          disabled[di].title = '';
        }
        overrideBtn.remove();
      });
      actionsDiv.appendChild(overrideBtn);
    }

    if (hasButtons) {
      var body = el.querySelector('.ai-msg-body');
      if (body) body.appendChild(actionsDiv);
    }

    // Refine bar — shown when ink code is detected
    if (inkCode) {
      var refineDiv = document.createElement('div');
      refineDiv.className = 'ai-refine-bar';
      var refineInput = document.createElement('input');
      refineInput.type = 'text';
      refineInput.className = 'ai-refine-input';
      refineInput.placeholder = 'Refine: "make it darker", "add a choice", "shorter"...';
      var refineBtn = document.createElement('button');
      refineBtn.className = 'ai-msg-action-btn';
      refineBtn.textContent = 'Refine';

      var capturedInk = inkCode; // closure capture
      function doRefine() {
        var refinement = refineInput.value.trim();
        if (!refinement || isStreaming) return;
        refineInput.value = '';
        refineDiv.hidden = true;

        var refinePrompt = 'I previously generated this Ink code:\n```ink\n' + capturedInk +
          '\n```\n\nPlease refine it: ' + refinement +
          '\n\nReturn the complete updated version as a single ```ink code block.';

        appendMessage('user', 'Refine: ' + refinement);
        setStreaming(true);
        var refineMsgEl = appendMessage('assistant', '', true);
        refineMsgEl.setAttribute('data-prompt', refinePrompt);

        window.ai.sendChat(currentStoryName, refinePrompt, cachedSettings, cachedLore, {
          onChunk: function (chunk) {
            if (chunk.type === 'text') updateStreamingMessage(refineMsgEl, chunk.content);
          },
          onDone: function (result) {
            var retrying = finalizeStreamingMessage(refineMsgEl, result.text, result.usage);
            if (!retrying) setStreaming(false);
          },
          onError: function (err) {
            finalizeStreamingMessage(refineMsgEl, '');
            appendSystemMessage('Error: ' + err.message);
            setStreaming(false);
          }
        });
      }

      refineBtn.addEventListener('click', doRefine);
      refineInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); doRefine(); }
      });

      refineDiv.appendChild(refineInput);
      refineDiv.appendChild(refineBtn);
      var refineBody = el.querySelector('.ai-msg-body');
      if (refineBody) refineBody.appendChild(refineDiv);
    }

    // Follow-up suggestion chips (contextual next steps, skip on retry/refine)
    if (actionId && !el.querySelector('.ai-followup-chips') && window.aiPrompts && window.aiPrompts.getFollowUps) {
      var followUps = window.aiPrompts.getFollowUps(actionId);
      if (followUps.length > 0) {
        var followDiv = document.createElement('div');
        followDiv.className = 'ai-followup-chips';
        var followLabel = document.createElement('span');
        followLabel.className = 'ai-followup-label';
        followLabel.textContent = 'Next:';
        followDiv.appendChild(followLabel);
        var cmds = window.aiPrompts.COMMANDS;
        for (var fi = 0; fi < followUps.length; fi++) {
          var fid = followUps[fi];
          var fcmd = cmds[fid];
          if (!fcmd) continue;
          var fchip = document.createElement('button');
          fchip.className = 'ai-followup-chip';
          fchip.setAttribute('data-action', fid);
          fchip.innerHTML = (fcmd.icon ? '<span class="ai-chip-icon">' + fcmd.icon + '</span>' : '') +
            '<span class="ai-chip-label">' + escapeHtml(fcmd.label) + '</span>';
          fchip.addEventListener('click', function () {
            var aid = this.getAttribute('data-action');
            if (aid) handleAction(aid);
          });
          followDiv.appendChild(fchip);
        }
        var followBody = el.querySelector('.ai-msg-body');
        if (followBody) followBody.appendChild(followDiv);
      }
    }

    // Token usage badge
    var usageIn = parseInt(el.getAttribute('data-usage-in'), 10) || 0;
    var usageOut = parseInt(el.getAttribute('data-usage-out'), 10) || 0;
    if (usageIn > 0 || usageOut > 0) {
      var model = el.getAttribute('data-model') || (cachedSettings && cachedSettings.model) || '';
      var cost = estimateCost(model, usageIn, usageOut);
      var totalTokens = usageIn + usageOut;

      var tokenBadge = document.createElement('div');
      tokenBadge.className = 'ai-msg-tokens';
      tokenBadge.title = usageIn.toLocaleString() + ' in \u00b7 ' + usageOut.toLocaleString() + ' out';

      var parts = [];
      if (cost) parts.push(cost);
      parts.push(formatTokenCount(totalTokens) + ' tokens');
      tokenBadge.textContent = parts.join(' \u00b7 ');

      var msgBody = el.querySelector('.ai-msg-body');
      if (msgBody) msgBody.appendChild(tokenBadge);

      // Accumulate session totals
      _sessionTokensIn += usageIn;
      _sessionTokensOut += usageOut;
      updateSessionTotal();
    }
  }
  // ── Auto-Retry Pipeline ─────────────────────────────────

  function attemptAutoRetry(msgEl, inkCode, compileErrors, retryCount) {
    if (retryCount >= 2) {
      // Give up — finalize with current code (errors will show in banner)
      msgEl.removeAttribute('data-auto-retrying');
      if (panelPipeline) panelPipeline.fail('Ink still has compile issues after automatic repair attempts.');
      finalizeStreamingMessage(msgEl, msgEl.getAttribute('data-raw-text') || '', null);
      setStreaming(false);
      return;
    }

    // Show retry indicator
    if (panelPipeline) {
      panelPipeline.setStep('check', 'warn', 'Ink compile issue found. Asking AI for an automatic repair.');
    }
    var contentEl = msgEl.querySelector('.ai-msg-content');
    if (contentEl) {
      var notice = document.createElement('div');
      notice.className = 'ai-retry-notice';
      notice.textContent = 'Compilation error detected \u2014 auto-fixing (attempt ' + (retryCount + 1) + '/2)...';
      contentEl.appendChild(notice);
      scrollChatToBottom();
    }

    var fixPrompt = 'Your Ink code has compilation errors. Fix them.\n\n' +
      'ERRORS:\n' + compileErrors.map(function (e) { return '- ' + e; }).join('\n') + '\n\n' +
      'YOUR CODE:\n```ink\n' + inkCode + '\n```\n\n' +
      'Return ONLY the corrected ```ink code block. No explanations.';

    // Send fix request with lower temperature for precision
    var settings = cachedSettings;
    if (!settings) { setStreaming(false); return; }
    var systemPrompt = window.ai.buildSystemPrompt(settings);
    var providerName = settings.provider || 'anthropic';
    var providerSettings = settings.providers && settings.providers[providerName] || {};

    var retryText = '';
    window.aiProviders.stream(
      {
        provider: providerName,
        apiKey: providerSettings.apiKey,
        baseUrl: providerSettings.baseUrl,
        model: settings.model,
        system: systemPrompt,
        messages: [{ role: 'user', content: fixPrompt }],
        temperature: 0.2,
        maxTokens: settings.maxTokens
      },
      function onChunk(chunk) {
        if (chunk.type === 'text') retryText += chunk.content;
      },
      function onDone(result) {
        var fixedText = result.text || retryText;
        var fixedInk = window.aiInk.extractInkCode(fixedText);
        if (!fixedInk) {
          // Retry produced no code — show original
          msgEl.removeAttribute('data-auto-retrying');
          if (panelPipeline) panelPipeline.fail('Auto-fix did not return usable Ink.');
          finalizeStreamingMessage(msgEl, msgEl.getAttribute('data-raw-text') || '', result.usage);
          setStreaming(false);
          return;
        }

        var storyLoaded = window.editor && window.editor.state && window.editor.state.parsedData &&
          Object.keys(window.editor.state.parsedData.knots).length > 0;
        fixedInk = window.aiInk.postProcessInk(fixedInk, { isFragment: storyLoaded });
        var compiled = window.aiInk.compileInkFragment(fixedInk);

        if (compiled.success) {
          // Replace message content with fixed version
          msgEl.setAttribute('data-raw-text', fixedText);
          if (contentEl && window.aiMarkdown) {
            contentEl.innerHTML = window.aiMarkdown.render(fixedText);
          }
          // Remove retry notices
          var notices = msgEl.querySelectorAll('.ai-retry-notice');
          for (var ni = 0; ni < notices.length; ni++) notices[ni].remove();

          msgEl.removeAttribute('data-auto-retrying');
          msgEl.setAttribute('data-retry-done', '1');
          if (panelPipeline) panelPipeline.setStep('result', 'running', 'Auto-fix succeeded. Preparing the corrected Ink.');
          finalizeStreamingMessage(msgEl, fixedText, result.usage);
          completePanelPipeline('ink', result, 'Corrected Ink is ready to review.', { Repairs: retryCount + 1 });
          setStreaming(false);
        } else {
          // Try again
          attemptAutoRetry(msgEl, fixedInk, compiled.errors, retryCount + 1);
        }
      },
      function onError() {
        // Network error during retry — show original
        msgEl.removeAttribute('data-auto-retrying');
        if (panelPipeline) panelPipeline.fail('Auto-fix request failed. Original draft is still available for review.');
        finalizeStreamingMessage(msgEl, msgEl.getAttribute('data-raw-text') || '', null);
        setStreaming(false);
      }
    );
  }

  // ── Source Viewer Modal ──────────────────────────────────

  function openSourceViewer(inkCode) {
    // Create or reuse the source viewer modal
    var modal = document.getElementById('ai-source-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'ai-source-modal';
      modal.className = 'node-editor-modal';
      modal.innerHTML =
        '<div class="node-editor-backdrop"></div>' +
        '<div class="node-editor-dialog" style="max-width:700px">' +
          '<div class="node-editor-header">' +
            '<h3>Ink Source</h3>' +
            '<button class="btn btn-icon node-editor-close" id="ai-source-close">&times;</button>' +
          '</div>' +
          '<div class="node-editor-body" style="padding:12px">' +
            '<textarea id="ai-source-textarea" class="form-input" style="width:100%;min-height:400px;font-family:var(--font-mono);font-size:12px;line-height:1.5;resize:vertical"></textarea>' +
          '</div>' +
          '<div class="node-editor-footer" style="padding:12px 16px;display:flex;gap:8px;justify-content:flex-end;border-top:1px solid var(--border)">' +
            '<button class="btn btn-secondary" id="ai-source-copy">Copy</button>' +
            '<button class="btn btn-accent" id="ai-source-apply">Apply Edited</button>' +
            '<button class="btn btn-accent" id="ai-source-load">Load as Story</button>' +
            '<button class="btn btn-secondary" id="ai-source-close2">Close</button>' +
          '</div>' +
        '</div>';
      document.body.appendChild(modal);

      // Bind close
      var close1 = document.getElementById('ai-source-close');
      var close2 = document.getElementById('ai-source-close2');
      var backdrop = modal.querySelector('.node-editor-backdrop');
      function hide() { modal.hidden = true; }
      if (close1) close1.addEventListener('click', hide);
      if (close2) close2.addEventListener('click', hide);
      if (backdrop) backdrop.addEventListener('click', hide);

      // Copy
      var copyBtn = document.getElementById('ai-source-copy');
      if (copyBtn) copyBtn.addEventListener('click', function () {
        var ta = document.getElementById('ai-source-textarea');
        if (ta) navigator.clipboard.writeText(ta.value).then(function () {
          copyBtn.textContent = 'Copied!';
          setTimeout(function () { copyBtn.textContent = 'Copy'; }, 2000);
        });
      });

      // Apply Edited — apply edited source to selected knot or as replacement
      var applyEditedBtn = document.getElementById('ai-source-apply');
      if (applyEditedBtn) applyEditedBtn.addEventListener('click', function () {
        var ta = document.getElementById('ai-source-textarea');
        if (!ta || !window.editor) return;
        var editedInk = window.aiInk.postProcessInk(ta.value);
        var selectedKnot = window.editor.state && window.editor.state.selectedKnot;
        var parsed = window.aiInk.parseKnotsFromSource(editedInk);
        var existingKnots = window.editor.state && window.editor.state.parsedData
          ? window.editor.state.parsedData.knots : {};

        if (parsed.length === 1 && selectedKnot) {
          // Single knot — show diff and apply to selected knot
          var oldSource = window.editor.getKnotSource(selectedKnot) || '';
          var newInk = editedInk.replace(/^===\s*\w+\s*===\s*\n?/, '');
          var newSource = '=== ' + selectedKnot + ' ===\n' + newInk;
          modal.hidden = true;
          showDiffModal(selectedKnot, oldSource, newSource, function () {
            applyToKnot(selectedKnot, editedInk);
          });
        } else if (parsed.length > 0) {
          // Multi-knot — use smart routing
          var hasExisting = parsed.some(function (k) { return !!existingKnots[k.name]; });
          if (hasExisting) {
            replaceExistingKnots(editedInk);
          } else {
            insertAsNewKnots(editedInk);
          }
          modal.hidden = true;
        } else if (selectedKnot) {
          // No knot headers detected — apply as-is to selected knot
          applyToKnot(selectedKnot, editedInk);
          modal.hidden = true;
        }
      });

      // Load
      var loadBtn = document.getElementById('ai-source-load');
      if (loadBtn) loadBtn.addEventListener('click', function () {
        var ta = document.getElementById('ai-source-textarea');
        if (ta && window.editor) {
          var src = window.aiInk.postProcessInk(ta.value);
          if (window.editor.pushUndo) window.editor.pushUndo('AI: load from source viewer');
          window.editor.state.fileName = 'ai-story.ink';
          window.editor.processSource(src);
          if (window.editor.showToast) window.editor.showToast('Story loaded from source viewer');
          modal.hidden = true;
        }
      });
    }

    // Show with content
    var textarea = document.getElementById('ai-source-textarea');
    if (textarea) textarea.value = window.aiInk.postProcessInk(inkCode);
    modal.hidden = false;
  }

  // ── Chat Session Viewer ───────────────────────────────────

  function openSessionViewer() {
    var modal = document.getElementById('ai-session-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'ai-session-modal';
      modal.className = 'node-editor-modal';
      modal.innerHTML =
        '<div class="node-editor-backdrop"></div>' +
        '<div class="node-editor-dialog" style="max-width:500px">' +
          '<div class="node-editor-header">' +
            '<h3>Chat Sessions</h3>' +
            '<button class="btn btn-icon node-editor-close" id="ai-session-close">&times;</button>' +
          '</div>' +
          '<div class="node-editor-body" id="ai-session-body" style="padding:0;max-height:450px;overflow-y:auto">' +
            '<p style="padding:16px;color:var(--text-muted);font-size:12px">Loading...</p>' +
          '</div>' +
          '<div class="node-editor-footer" style="padding:12px 16px;display:flex;gap:8px;justify-content:flex-end;border-top:1px solid var(--border)">' +
            '<button class="btn btn-secondary" id="ai-session-close2">Close</button>' +
          '</div>' +
        '</div>';
      document.body.appendChild(modal);

      var close1 = document.getElementById('ai-session-close');
      var close2 = document.getElementById('ai-session-close2');
      var backdrop = modal.querySelector('.node-editor-backdrop');
      function hide() { modal.hidden = true; }
      if (close1) close1.addEventListener('click', hide);
      if (close2) close2.addEventListener('click', hide);
      if (backdrop) backdrop.addEventListener('click', hide);
    }

    modal.hidden = false;
    var body = document.getElementById('ai-session-body');
    if (!body) return;
    body.innerHTML = '<p style="padding:16px;color:var(--text-muted);font-size:12px">Loading...</p>';

    // Show current active chat + archived sessions
    var activeMessages = window.ai ? window.ai.getRecentMessages(currentStoryName, 100) : [];

    window.aiStore.getChatSessions(currentStoryName).then(function (sessions) {
      var html = '';

      // Current active chat
      if (activeMessages.length > 0) {
        html += '<div class="ai-session-group-label">Current Chat</div>';
        var firstMsg = '';
        for (var ai = 0; ai < activeMessages.length; ai++) {
          if (activeMessages[ai].role === 'user') {
            firstMsg = activeMessages[ai].content || '';
            break;
          }
        }
        var preview = firstMsg.length > 60 ? firstMsg.substring(0, 57) + '...' : firstMsg;
        html += '<div class="ai-session-item ai-session-active">' +
          '<div class="ai-session-item-main">' +
            '<div class="ai-session-title">' + escapeHtml(preview || 'Active chat') + '</div>' +
            '<div class="ai-session-meta">' + activeMessages.length + ' message' + (activeMessages.length !== 1 ? 's' : '') + '</div>' +
          '</div>' +
          '<span class="ai-session-badge">Active</span>' +
        '</div>';
      }

      // Archived sessions (newest first)
      if (sessions.length > 0) {
        sessions.sort(function (a, b) { return (b.archivedAt || 0) - (a.archivedAt || 0); });
        html += '<div class="ai-session-group-label">Archived</div>';

        for (var i = 0; i < sessions.length; i++) {
          var s = sessions[i];
          var date = new Date(s.archivedAt || s.createdAt || 0);
          var timeStr = date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          var title = s.title || 'Untitled chat';
          if (title.length > 60) title = title.substring(0, 57) + '...';

          html += '<div class="ai-session-item" data-session-id="' + escapeHtml(s.id) + '">' +
            '<div class="ai-session-item-main">' +
              '<div class="ai-session-title">' + escapeHtml(title) + '</div>' +
              '<div class="ai-session-meta">' + (s.messageCount || 0) + ' messages \u00b7 ' + escapeHtml(timeStr) + '</div>' +
            '</div>' +
            '<div class="ai-session-actions">' +
              '<button class="btn btn-link btn-small ai-session-restore" data-sid="' + escapeHtml(s.id) + '">Restore</button>' +
              '<button class="btn btn-link btn-small ai-session-delete" data-sid="' + escapeHtml(s.id) + '" style="color:var(--error,#dc3232)">Delete</button>' +
            '</div>' +
          '</div>';
        }
      }

      if (!html) {
        html = '<p style="padding:16px;color:var(--text-muted);font-size:12px;text-align:center">No chat sessions yet. Use the + button to start a new chat and archive the current one.</p>';
      }

      body.innerHTML = html;

      // Bind restore buttons
      var restoreBtns = body.querySelectorAll('.ai-session-restore');
      for (var ri = 0; ri < restoreBtns.length; ri++) {
        restoreBtns[ri].addEventListener('click', function (e) {
          e.stopPropagation();
          var sid = this.getAttribute('data-sid');
          if (!sid || !currentStoryName) return;

          // Archive current chat first (if it has messages), then restore
          window.ai.archiveConversation(currentStoryName).then(function () {
            return window.ai.restoreSession(currentStoryName, sid);
          }).then(function (session) {
            if (session) {
              renderConversationHistory();
              modal.hidden = true;
            }
          }).catch(function (err) {
            console.warn('[AI] Restore failed:', err);
          });
        });
      }

      // Bind delete buttons
      var deleteBtns = body.querySelectorAll('.ai-session-delete');
      for (var di = 0; di < deleteBtns.length; di++) {
        deleteBtns[di].addEventListener('click', function (e) {
          e.stopPropagation();
          var sid = this.getAttribute('data-sid');
          if (!sid) return;
          var item = this.closest('.ai-session-item');
          window.aiStore.deleteChatSession(sid).then(function () {
            if (item) item.remove();
          }).catch(function () {});
        });
      }
    }).catch(function () {
      body.innerHTML = '<p style="padding:16px;color:var(--text-muted);font-size:12px">Failed to load sessions.</p>';
    });
  }

  // ── Dead-end Detection Banner ─────────────────────────────

  var deadEndBanner = null;

  function initDeadEndBanner() {
    if (!window.TSCore) return;
    window.TSCore.on('inspector:shown', function (name) {
      updateDeadEndBanner(name);
    });
    window.TSCore.on('inspector:cleared', function () {
      hideDeadEndBanner();
    });
  }

  function updateDeadEndBanner(knotName) {
    var editor = window.editor;
    if (!editor || !editor.state || !editor.state.parsedData) { hideDeadEndBanner(); return; }
    var knot = editor.state.parsedData.knots[knotName];
    if (!knot) { hideDeadEndBanner(); return; }

    var choices = knot.choices || [];
    var diverts = knot.diverts || [];
    var hasExits = choices.length > 0 || diverts.length > 0;

    if (hasExits) { hideDeadEndBanner(); return; }

    // Show dead-end banner
    if (!deadEndBanner || !deadEndBanner.parentNode) {
      deadEndBanner = document.createElement('div');
      deadEndBanner.className = 'ai-dead-end-banner';
      deadEndBanner.innerHTML =
        '<span class="ai-dead-end-text">This scene is a dead end &mdash; no choices or exits.</span>' +
        '<button class="ai-dead-end-btn">Add Choices</button>';
      deadEndBanner.querySelector('.ai-dead-end-btn').addEventListener('click', function () {
        handleAction('add_choices');
      });
      // Insert before the input bar
      var inputBar = dom.aiPanel && dom.aiPanel.querySelector('.ai-input-bar');
      if (inputBar) {
        inputBar.parentNode.insertBefore(deadEndBanner, inputBar);
      }
    }
    deadEndBanner.hidden = false;
  }

  function hideDeadEndBanner() {
    if (deadEndBanner) deadEndBanner.hidden = true;
  }

  // ── LCS Diff Algorithm ──────────────────────────────────

  function computeLineDiff(oldText, newText) {
    var oldLines = oldText.split('\n');
    var newLines = newText.split('\n');
    var m = oldLines.length;
    var n = newLines.length;

    // Build LCS table
    var dp = [];
    for (var i = 0; i <= m; i++) {
      dp[i] = [];
      for (var j = 0; j <= n; j++) {
        if (i === 0 || j === 0) { dp[i][j] = 0; }
        else if (oldLines[i - 1] === newLines[j - 1]) { dp[i][j] = dp[i - 1][j - 1] + 1; }
        else { dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]); }
      }
    }

    // Backtrack to build diff
    var diff = [];
    var oi = m, ni = n;
    while (oi > 0 || ni > 0) {
      if (oi > 0 && ni > 0 && oldLines[oi - 1] === newLines[ni - 1]) {
        diff.unshift({ type: 'same', line: oldLines[oi - 1] });
        oi--; ni--;
      } else if (ni > 0 && (oi === 0 || dp[oi][ni - 1] >= dp[oi - 1][ni])) {
        diff.unshift({ type: 'add', line: newLines[ni - 1] });
        ni--;
      } else {
        diff.unshift({ type: 'remove', line: oldLines[oi - 1] });
        oi--;
      }
    }
    return diff;
  }

  // ── Diff Preview Modal ──────────────────────────────────

  function showDiffModal(knotName, oldSource, newSource, onConfirm) {
    var modal = document.getElementById('ai-diff-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'ai-diff-modal';
      modal.className = 'node-editor-modal';
      modal.innerHTML =
        '<div class="node-editor-backdrop"></div>' +
        '<div class="node-editor-dialog" style="max-width:700px">' +
          '<div class="node-editor-header">' +
            '<h3 id="ai-diff-title">Review Changes</h3>' +
            '<button class="btn btn-icon node-editor-close" id="ai-diff-close">&times;</button>' +
          '</div>' +
          '<div class="node-editor-body" style="padding:0">' +
            '<pre id="ai-diff-content" class="ai-diff-pre"></pre>' +
          '</div>' +
          '<div class="node-editor-footer" style="padding:12px 16px;display:flex;gap:8px;justify-content:flex-end;border-top:1px solid var(--border)">' +
            '<button class="btn btn-secondary" id="ai-diff-cancel">Cancel</button>' +
            '<button class="btn btn-accent" id="ai-diff-apply">Apply Changes</button>' +
          '</div>' +
        '</div>';
      document.body.appendChild(modal);

      var backdrop = modal.querySelector('.node-editor-backdrop');
      var closeBtn = document.getElementById('ai-diff-close');
      var cancelBtn = document.getElementById('ai-diff-cancel');
      function hide() { modal.hidden = true; }
      if (backdrop) backdrop.addEventListener('click', hide);
      if (closeBtn) closeBtn.addEventListener('click', hide);
      if (cancelBtn) cancelBtn.addEventListener('click', hide);
    }

    // Update title
    var title = document.getElementById('ai-diff-title');
    if (title) title.textContent = 'Review Changes: ' + knotName;

    // Render diff with Ink syntax highlighting
    var diff = computeLineDiff(oldSource, newSource);
    var pre = document.getElementById('ai-diff-content');
    if (pre) {
      renderDiffLines(pre, diff);
    }

    // Bind apply button (replace handler each time)
    var applyBtn = document.getElementById('ai-diff-apply');
    if (applyBtn) {
      var newApply = applyBtn.cloneNode(true);
      applyBtn.parentNode.replaceChild(newApply, applyBtn);
      newApply.addEventListener('click', function () {
        modal.hidden = true;
        onConfirm();
      });
    }

    modal.hidden = false;
  }

  // ── Diff helpers ─────────────────────────────────────────

  function buildKnotDiffs(knotList, existingKnots) {
    var diffs = [];
    for (var i = 0; i < knotList.length; i++) {
      var kName = knotList[i].name;
      var oldSource = '';
      if (window.editor && window.editor.getKnotSource) {
        oldSource = window.editor.getKnotSource(kName) || '';
      }
      var newSource = knotList[i].source;
      diffs.push({ name: kName, diff: computeLineDiff(oldSource, newSource) });
    }
    return diffs;
  }

  // ── Diff rendering helper ────────────────────────────────

  function renderDiffLines(container, diff, sectionHeader) {
    if (sectionHeader) {
      var header = document.createElement('div');
      header.className = 'ai-diff-section-header';
      header.textContent = sectionHeader;
      container.appendChild(header);
    }
    for (var i = 0; i < diff.length; i++) {
      var line = document.createElement('div');
      line.className = 'ai-diff-line ai-diff-' + diff[i].type;
      var prefix = diff[i].type === 'add' ? '+ ' : diff[i].type === 'remove' ? '- ' : '  ';
      var escaped = escapeHtml(diff[i].line);
      if (window.aiMarkdown && window.aiMarkdown.highlightInk) {
        escaped = window.aiMarkdown.highlightInk(escaped);
      }
      line.innerHTML = prefix + escaped;
      container.appendChild(line);
    }
  }

  function showCompoundDiffModal(knotDiffs, onConfirm) {
    // Reuse the same modal structure as showDiffModal
    var modal = document.getElementById('ai-diff-modal');
    if (!modal) {
      // Create it if first use
      showDiffModal('', '', '', function () {});
      modal = document.getElementById('ai-diff-modal');
      modal.hidden = true;
    }

    var title = document.getElementById('ai-diff-title');
    if (title) title.textContent = 'Review Changes: ' + knotDiffs.length + ' knot' + (knotDiffs.length !== 1 ? 's' : '');

    var pre = document.getElementById('ai-diff-content');
    if (pre) {
      pre.innerHTML = '';
      for (var d = 0; d < knotDiffs.length; d++) {
        renderDiffLines(pre, knotDiffs[d].diff, knotDiffs[d].name);
      }
    }

    // Bind apply button (replace handler each time)
    var applyBtn = document.getElementById('ai-diff-apply');
    if (applyBtn) {
      var newApply = applyBtn.cloneNode(true);
      applyBtn.parentNode.replaceChild(newApply, applyBtn);
      newApply.addEventListener('click', function () {
        modal.hidden = true;
        onConfirm();
      });
    }

    modal.hidden = false;
  }

  // ── Partial Apply Modal ─────────────────────────────────

  function showPartialApplyModal(knots, onApply) {
    var modal = document.getElementById('ai-partial-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'ai-partial-modal';
      modal.className = 'node-editor-modal';
      modal.innerHTML =
        '<div class="node-editor-backdrop"></div>' +
        '<div class="node-editor-dialog" style="max-width:500px">' +
          '<div class="node-editor-header">' +
            '<h3>Select Knots to Insert</h3>' +
            '<button class="btn btn-icon node-editor-close" id="ai-partial-close">&times;</button>' +
          '</div>' +
          '<div class="node-editor-body" id="ai-partial-body" style="padding:12px;max-height:400px;overflow-y:auto"></div>' +
          '<div class="node-editor-footer" style="padding:12px 16px;display:flex;gap:8px;justify-content:flex-end;border-top:1px solid var(--border)">' +
            '<button class="btn btn-secondary" id="ai-partial-cancel">Cancel</button>' +
            '<button class="btn btn-accent" id="ai-partial-insert">Insert Selected</button>' +
          '</div>' +
        '</div>';
      document.body.appendChild(modal);

      var backdrop = modal.querySelector('.node-editor-backdrop');
      var closeBtn = document.getElementById('ai-partial-close');
      var cancelBtn = document.getElementById('ai-partial-cancel');
      function hide() { modal.hidden = true; }
      if (backdrop) backdrop.addEventListener('click', hide);
      if (closeBtn) closeBtn.addEventListener('click', hide);
      if (cancelBtn) cancelBtn.addEventListener('click', hide);
    }

    // Build checkbox list
    var body = document.getElementById('ai-partial-body');
    if (!body) return;
    body.innerHTML = '';

    var existingKnots = window.editor && window.editor.state && window.editor.state.parsedData
      ? window.editor.state.parsedData.knots : {};

    for (var i = 0; i < knots.length; i++) {
      var k = knots[i];
      var exists = !!existingKnots[k.name];
      var preview = k.source.split('\n').slice(1, 3).join(' ').substring(0, 80);

      var row = document.createElement('label');
      row.className = 'ai-partial-row';
      row.innerHTML =
        '<input type="checkbox" class="ai-partial-check" data-idx="' + i + '" checked>' +
        '<div class="ai-partial-info">' +
          '<span class="ai-partial-name">' + escapeHtml(k.name) + '</span>' +
          (exists ? '<span class="ai-partial-badge ai-partial-exists">exists</span>' : '<span class="ai-partial-badge ai-partial-new">new</span>') +
          '<div class="ai-partial-preview">' + escapeHtml(preview) + '</div>' +
        '</div>';
      body.appendChild(row);
    }

    // Bind insert button
    var insertBtn = document.getElementById('ai-partial-insert');
    if (insertBtn) {
      var newBtn = insertBtn.cloneNode(true);
      insertBtn.parentNode.replaceChild(newBtn, insertBtn);
      newBtn.addEventListener('click', function () {
        var selected = [];
        body.querySelectorAll('.ai-partial-check:checked').forEach(function (cb) {
          var idx = parseInt(cb.getAttribute('data-idx'), 10);
          if (knots[idx]) selected.push(knots[idx].source);
        });
        modal.hidden = true;
        if (selected.length > 0) {
          onApply(selected.join('\n\n'));
        }
      });
    }

    modal.hidden = false;
  }

  // ── Word Count Target Input ─────────────────────────────

  function showWordCountInput(actionId, callback) {
    // Remove any existing banner to prevent stacking
    var existing = dom.aiPanel && dom.aiPanel.querySelector('.ai-word-count-input');
    if (existing) existing.remove();

    var editor = window.editor;
    var currentCount = 0;
    if (editor && editor.state && editor.state.parsedData && editor.state.selectedKnot) {
      var knot = editor.state.parsedData.knots[editor.state.selectedKnot];
      if (knot) currentCount = window.TSCore.countKnotWords(knot);
    }

    // Compute targets based on current word count
    var shortTarget = Math.max(30, Math.round(currentCount * 0.7));
    var mediumTarget = Math.max(50, currentCount || 100);
    var longTarget = Math.max(100, Math.round((currentCount || 80) * 1.5));

    var banner = document.createElement('div');
    banner.className = 'ai-word-count-input';
    banner.innerHTML =
      '<span>Length (current: ' + currentCount + ' words):</span>' +
      '<button class="btn btn-sm btn-secondary ai-wc-btn" data-target="' + shortTarget + '">Short (~' + shortTarget + ')</button>' +
      '<button class="btn btn-sm btn-accent ai-wc-btn" data-target="' + mediumTarget + '">Medium (~' + mediumTarget + ')</button>' +
      '<button class="btn btn-sm btn-secondary ai-wc-btn" data-target="' + longTarget + '">Long (~' + longTarget + ')</button>' +
      '<button class="btn btn-sm btn-link ai-wc-skip">No preference</button>';

    var inputBar = dom.aiPanel && dom.aiPanel.querySelector('.ai-input-bar');
    if (inputBar) inputBar.parentNode.insertBefore(banner, inputBar);

    var buttons = banner.querySelectorAll('.ai-wc-btn');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].addEventListener('click', function () {
        var target = parseInt(this.getAttribute('data-target'), 10);
        banner.remove();
        callback(target || null, currentCount);
      });
    }
    banner.querySelector('.ai-wc-skip').addEventListener('click', function () {
      banner.remove();
      callback(null, currentCount);
    });
  }

  // ── Apply / Insert ───────────────────────────────────────

  function applyToKnot(knotName, inkSource) {
    var editor = window.editor;
    if (!editor || !editor.state || !editor.state.parsedData) return;
    var knot = editor.state.parsedData.knots[knotName];
    if (!knot) return;

    // Strip preamble: VAR declarations and -> diverts before the first === header
    // postProcessInk may have added -> start and VARs that don't belong in knot content
    var firstHeaderPos = inkSource.search(/^===\s*\w+\s*===/m);
    if (firstHeaderPos > 0) {
      inkSource = inkSource.substring(firstHeaderPos);
    }

    // Undo checkpoint
    if (editor.pushUndo) editor.pushUndo('AI: apply to ' + knotName);

    // Split multi-knot response: apply only the first knot, insert extras separately
    var parsed = window.aiInk.parseKnotsFromSource(inkSource);
    var firstKnotSource;
    var extraKnots = '';

    if (parsed.length > 1) {
      // First knot is the one being applied (may or may not match knotName)
      firstKnotSource = parsed[0].source;
      // Remaining knots are new targets — insert them separately
      extraKnots = parsed.slice(1).map(function (k) { return k.source; }).join('\n\n');
    } else if (parsed.length === 1) {
      firstKnotSource = parsed[0].source;
    } else {
      firstKnotSource = inkSource;
    }

    // Strip the === header if present (we keep the existing one)
    var source = firstKnotSource.replace(/^===\s*\w+\s*===\s*\n?/, '');
    knot.rawSource = '=== ' + knotName + ' ===\n' + source;
    knot._modified = true;

    // Append extra knots (new targets) to raw source
    if (extraKnots) {
      var processed = window.aiInk.postProcessInk(extraKnots, { isFragment: true });
      editor.state.rawSource += '\n\n' + processed;
    }

    if (editor.reprocessAfterEdit) editor.reprocessAfterEdit(knotName);
    if (window.outputLog) window.outputLog('AI applied to "' + knotName + '"', 'info');
    var msg = 'Applied AI changes to ' + knotName;
    if (parsed.length > 1) msg += ' + inserted ' + (parsed.length - 1) + ' new knot(s)';
    if (editor.showToast) editor.showToast(msg);

    // Log action
    if (window.aiStore) {
      window.aiStore.addActionHistory({
        storyName: currentStoryName,
        action: 'apply',
        knotName: knotName,
        afterSource: knot.rawSource
      }).catch(function () {});
      window.aiStore.addDecisionLog({
        storyName: currentStoryName,
        type: 'apply',
        summary: 'Applied AI changes to scene "' + knotName + '"'
      }).catch(function () {});
    }
  }

  function replaceExistingKnots(inkSource) {
    var editor = window.editor;
    if (!editor || !editor.state || !editor.state.parsedData) return;

    var parsed = window.aiInk.parseKnotsFromSource(inkSource);
    if (parsed.length === 0) return;

    if (editor.pushUndo) editor.pushUndo('AI: update existing knots');

    var replaced = 0;
    var inserted = 0;
    for (var i = 0; i < parsed.length; i++) {
      var knotName = parsed[i].name;
      var knot = editor.state.parsedData.knots[knotName];
      if (knot) {
        // Replace existing knot's rawSource
        knot.rawSource = parsed[i].source;
        knot._modified = true;
        replaced++;
      } else {
        // New knot — append to source
        var processed = window.aiInk.postProcessInk(parsed[i].source, { isFragment: true });
        editor.state.rawSource += '\n\n' + processed;
        inserted++;
      }
    }

    if (editor.reprocessAfterEdit) editor.reprocessAfterEdit();
    var msg = 'Updated ' + replaced + ' knot' + (replaced !== 1 ? 's' : '');
    if (inserted > 0) msg += ', inserted ' + inserted + ' new';
    if (editor.showToast) editor.showToast(msg);

    // Log
    if (window.aiStore) {
      window.aiStore.addDecisionLog({
        storyName: currentStoryName,
        type: 'replace',
        summary: msg
      }).catch(function () {});
    }
  }

  function insertAsNewKnots(inkSource) {
    var editor = window.editor;
    if (!editor || !editor.state) return;

    // Strip preamble (VAR declarations, -> diverts) before first knot
    var headerPos = inkSource.search(/^===\s*\w+\s*===/m);
    if (headerPos > 0) inkSource = inkSource.substring(headerPos);

    // Check for duplicate knot names before inserting
    var parsed = window.aiInk.parseKnotsFromSource(inkSource);
    var existingKnots = editor.state.parsedData ? editor.state.parsedData.knots : {};
    var dupes = parsed.filter(function (k) { return !!existingKnots[k.name]; });
    var newOnly = parsed.filter(function (k) { return !existingKnots[k.name]; });

    // If some knots already exist, handle inline (single undo entry)
    if (dupes.length > 0 && newOnly.length > 0) {
      // Mixed: replace existing in-place, then append new
      if (editor.pushUndo) editor.pushUndo('AI: insert + update knots');
      for (var di = 0; di < dupes.length; di++) {
        var dupeKnot = existingKnots[dupes[di].name];
        if (dupeKnot) {
          dupeKnot.rawSource = dupes[di].source;
          dupeKnot._modified = true;
        }
      }
      var newSource = window.aiInk.postProcessInk(newOnly.map(function (k) { return k.source; }).join('\n\n'), { isFragment: true });
      editor.state.rawSource += '\n\n' + newSource;
      if (editor.reprocessAfterEdit) editor.reprocessAfterEdit();
      if (editor.showToast) editor.showToast('Updated ' + dupes.length + ' existing + inserted ' + newOnly.length + ' new knot(s)');
    } else if (dupes.length > 0 && newOnly.length === 0) {
      // All duplicates — redirect entirely to replace
      replaceExistingKnots(inkSource);
      return;
    } else {
      // All new — normal insert
      if (editor.pushUndo) editor.pushUndo('AI: insert new knots');
      var processed = window.aiInk.postProcessInk(inkSource, { isFragment: true });
      editor.state.rawSource += '\n\n' + processed;
      if (editor.reprocessAfterEdit) editor.reprocessAfterEdit();
      if (editor.showToast) editor.showToast('Inserted ' + newOnly.length + ' new knot(s) from AI');
    }

    // Log
    var totalCount = parsed.length;
    if (window.aiStore) {
      var summary = dupes.length > 0
        ? 'Updated ' + dupes.length + ' + inserted ' + newOnly.length + ' knot(s) from AI'
        : 'Inserted ' + totalCount + ' new knot(s) from AI';
      window.aiStore.addDecisionLog({
        storyName: currentStoryName,
        type: 'insert',
        summary: summary
      }).catch(function () {});
    }
  }

  // ── Send User Message ────────────────────────────────────

  function sendUserMessage() {
    if (isStreaming || !dom.aiInput) return;
    var text = dom.aiInput.value.trim();
    if (!text) return;

    // Check if input is a slash command (with optional inline params)
    if (text.indexOf('/') === 0) {
      // Split command from inline params: "/expand 500" → cmd="expand", params="500"
      var spaceIdx = text.indexOf(' ');
      var cmdPart = spaceIdx > 0 ? text.substring(0, spaceIdx) : text;
      var inlineParams = spaceIdx > 0 ? text.substring(spaceIdx + 1).trim() : '';
      var cmdText = cmdPart.substring(1).toLowerCase().replace(/-/g, '_');
      var actions = window.ai ? window.ai.PREDEFINED_ACTIONS : {};
      if (actions[cmdText]) {
        dom.aiInput.value = '';
        hideSlashMenu();
        handleAction(cmdText, inlineParams);
        return;
      }
      // Match by slug (e.g. /dialogue → write_dialogue)
      var slugMatch = '/' + cmdPart.substring(1).toLowerCase().trim();
      var actionIds = Object.keys(actions);
      for (var si = 0; si < actionIds.length; si++) {
        var act = actions[actionIds[si]];
        if (act && act.slug && act.slug === slugMatch) {
          dom.aiInput.value = '';
          hideSlashMenu();
          handleAction(actionIds[si], inlineParams);
          return;
        }
      }
      // Check co-write mode (alternate spellings)
      if (cmdText === 'co-write' || cmdText === 'co_write' || cmdText === 'cowrite') {
        dom.aiInput.value = '';
        hideSlashMenu();
        handleAction('cowrite', inlineParams);
        return;
      }
      // Check custom actions
      var customs = (cachedSettings && cachedSettings.customActions) || [];
      for (var ci = 0; ci < customs.length; ci++) {
        var customCmd = customs[ci].name.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');
        if (customCmd === cmdText) {
          dom.aiInput.value = '';
          hideSlashMenu();
          handleCustomAction(ci);
          return;
        }
      }
    }

    hideSlashMenu();
    dom.aiInput.value = '';

    if (!cachedSettings) return;
    var providerKey = cachedSettings.providers &&
      cachedSettings.providers[cachedSettings.provider] &&
      cachedSettings.providers[cachedSettings.provider].apiKey;
    if (!providerKey && cachedSettings.provider !== 'ollama') {
      if (window.settingsManager) window.settingsManager.openModal('ai');
      return;
    }

    appendMessage('user', text);
    setStreaming(true);
    var msgEl = appendMessage('assistant', '', true);
    var chatClass = window.aiChatRouter && window.aiChatRouter.classify ? window.aiChatRouter.classify(text) : 'general_chat';

    // Store prompt metadata for regeneration
    msgEl.setAttribute('data-prompt', text);

    window.ai.sendChat(currentStoryName, text, cachedSettings, cachedLore, {
      requestKind: 'plain_chat',
      chatClass: chatClass,
      onChunk: function (chunk) {
        if (chunk.type === 'text') updateStreamingMessage(msgEl, chunk.content);
      },
      onDone: function (result) {
        var retrying = finalizeStreamingMessage(msgEl, result.text, result.usage);
        if (!retrying) setStreaming(false);
      },
      onError: function (err) {
        finalizeStreamingMessage(msgEl, '');
        appendSystemMessage('Error: ' + err.message);
        setStreaming(false);
      }
    });
  }

  // ── Suggestion Chips ─────────────────────────────────────

  var suggestionChipsEl = null;

  function initSuggestionChips() {
    suggestionChipsEl = document.getElementById('ai-suggestion-chips');
    if (!suggestionChipsEl) return;

    if (window.TSCore) {
      window.TSCore.on('inspector:shown', function () { updateSuggestionChips(); });
      window.TSCore.on('inspector:cleared', function () { updateSuggestionChips(); });
      window.TSCore.on('story:loaded', function () { updateSuggestionChips(); });
      window.TSCore.on('story:edited', function () { updateSuggestionChips(); });
    }
  }

  function updateSuggestionChips() {
    if (!suggestionChipsEl || isStreaming) return;
    var suggested = window.ai && window.ai.suggestActions ? window.ai.suggestActions() : [];
    var commands = window.aiPrompts ? window.aiPrompts.COMMANDS : {};

    if (suggested.length === 0) {
      suggestionChipsEl.hidden = true;
      return;
    }

    var html = '';
    for (var i = 0; i < suggested.length && i < 3; i++) {
      var id = suggested[i];
      var cmd = commands[id];
      if (!cmd) continue;
      html += '<button class="ai-suggestion-chip" data-action="' + escapeHtml(id) + '">' +
        (cmd.icon ? '<span class="ai-chip-icon">' + cmd.icon + '</span>' : '') +
        '<span class="ai-chip-label">' + escapeHtml(cmd.label) + '</span>' +
        '</button>';
    }

    suggestionChipsEl.innerHTML = html;
    suggestionChipsEl.hidden = !html;

    var chips = suggestionChipsEl.querySelectorAll('.ai-suggestion-chip');
    for (var j = 0; j < chips.length; j++) {
      chips[j].addEventListener('click', function () {
        var actionId = this.getAttribute('data-action');
        if (actionId) handleAction(actionId);
      });
    }
  }

  function setStreaming(val) {
    isStreaming = val;
    if (dom.sendBtn) dom.sendBtn.hidden = val;
    if (dom.stopBtn) dom.stopBtn.hidden = !val;
    if (!val) updateSuggestionChips();
  }

  // Settings modal functions moved to settings.js
  // openSettingsModal → settingsManager.openModal('ai')
  // saveSettings → settingsManager saves AI section to aiStore

  // ── Story Generation Wizard ───────────────────────────────

  var wizardState = {
    step: 1,
    premise: '',
    genres: [],
    tones: [],
    length: 'medium',
    branching: 'moderate',
    endings: 3,
    characters: '',
    outline: ''
  };

  function bindWizardChips() {
    var chipGroups = document.querySelectorAll('.ai-wiz-chips');
    chipGroups.forEach(function (group) {
      group.querySelectorAll('.ai-wiz-chip').forEach(function (chip) {
        chip.addEventListener('click', function () {
          chip.classList.toggle('selected');
        });
      });
    });
  }

  function openWizard() {
    if (!dom.wizardModal) return;
    // Reset state
    wizardState = { step: 1, premise: '', genres: [], tones: [], length: 'medium', branching: 'moderate', endings: 3, characters: '', outline: '' };

    // Reset UI
    var premise = document.getElementById('ai-wiz-premise');
    if (premise) premise.value = '';
    var chars = document.getElementById('ai-wiz-characters');
    if (chars) chars.value = '';
    if (dom.wizOutlineText) dom.wizOutlineText.value = '';
    if (dom.wizOutlineStatus) dom.wizOutlineStatus.hidden = true;

    // Reset chips
    document.querySelectorAll('.ai-wiz-chip.selected').forEach(function (c) { c.classList.remove('selected'); });

    // Reset dropdowns
    var len = document.getElementById('ai-wiz-length');
    if (len) len.value = 'medium';
    var branch = document.getElementById('ai-wiz-branching');
    if (branch) branch.value = 'moderate';
    var endings = document.getElementById('ai-wiz-endings');
    if (endings) endings.value = '3';

    setWizardStep(1);
    dom.wizardModal.hidden = false;
  }

  function setWizardStep(step) {
    wizardState.step = step;

    // Show/hide pages
    var pages = dom.wizardModal.querySelectorAll('.ai-wizard-page');
    pages.forEach(function (p) {
      p.hidden = parseInt(p.getAttribute('data-step'), 10) !== step;
    });

    // Update step indicators
    var steps = dom.wizardModal.querySelectorAll('.ai-wizard-step');
    steps.forEach(function (s) {
      var sNum = parseInt(s.getAttribute('data-step'), 10);
      s.classList.toggle('active', sNum === step);
      s.classList.toggle('completed', sNum < step);
    });

    // Show/hide buttons
    if (dom.wizBack) dom.wizBack.hidden = (step === 1);
    if (dom.wizNext) dom.wizNext.hidden = (step === 5);
    if (dom.wizGenerate) dom.wizGenerate.hidden = (step !== 5);
  }

  function saveWizardStep() {
    var step = wizardState.step;
    if (step === 1) {
      var premise = document.getElementById('ai-wiz-premise');
      wizardState.premise = premise ? premise.value.trim() : '';
    } else if (step === 2) {
      wizardState.genres = getSelectedChips('ai-wiz-genre');
      wizardState.tones = getSelectedChips('ai-wiz-tone');
    } else if (step === 3) {
      var len = document.getElementById('ai-wiz-length');
      wizardState.length = len ? len.value : 'medium';
      var branch = document.getElementById('ai-wiz-branching');
      wizardState.branching = branch ? branch.value : 'moderate';
      var endings = document.getElementById('ai-wiz-endings');
      wizardState.endings = endings ? parseInt(endings.value, 10) : 3;
    } else if (step === 4) {
      var chars = document.getElementById('ai-wiz-characters');
      wizardState.characters = chars ? chars.value.trim() : '';
    }
  }

  function getSelectedChips(groupId) {
    var group = document.getElementById(groupId);
    if (!group) return [];
    var chips = group.querySelectorAll('.ai-wiz-chip.selected');
    var values = [];
    chips.forEach(function (c) { values.push(c.getAttribute('data-value')); });
    return values;
  }

  function wizardNext() {
    saveWizardStep();

    // Validate
    if (wizardState.step === 1 && !wizardState.premise) {
      alert('Please describe your story premise.');
      return;
    }

    var nextStep = wizardState.step + 1;
    setWizardStep(nextStep);

    // When reaching step 5, generate the outline
    if (nextStep === 5) {
      generateOutline();
    }
  }

  function wizardBack() {
    saveWizardStep();
    if (wizardState.step > 1) setWizardStep(wizardState.step - 1);
  }

  function generateOutline() {
    if (!cachedSettings || !dom.wizOutlineText) return;

    if (dom.wizOutlineStatus) dom.wizOutlineStatus.hidden = false;
    if (dom.wizStatusText) dom.wizStatusText.textContent = 'Generating outline...';
    if (dom.wizGenerate) dom.wizGenerate.disabled = true;
    dom.wizOutlineText.value = '';
    if (wizardPipeline) {
      wizardPipeline.begin('outline', {
        title: 'Sketching story outline',
        detail: 'Gathering premise, tone, structure, and character notes.'
      });
      wizardPipeline.setStep('plan', 'running', 'Sketching the branch shape before drafting the outline.');
    }

    var prompt = buildOutlinePrompt();
    var systemPrompt = window.ai.buildSystemPrompt(cachedSettings);

    var providerName = cachedSettings.provider || 'anthropic';
    var providerConfig = cachedSettings.providers[providerName] || {};
    var outlineDraftStarted = false;

    window.aiProviders.stream(
      {
        provider: providerName,
        apiKey: providerConfig.apiKey,
        baseUrl: providerConfig.baseUrl,
        model: cachedSettings.model,
        system: systemPrompt,
        messages: [{ role: 'user', content: prompt }],
        temperature: cachedSettings.temperature,
        maxTokens: cachedSettings.maxTokens
      },
      function onChunk(chunk) {
        if (chunk.type === 'text') {
          if (!outlineDraftStarted && wizardPipeline) {
            outlineDraftStarted = true;
            wizardPipeline.setStep('outline', 'running', 'Drafting the story outline.');
          }
          dom.wizOutlineText.value += chunk.content;
        }
      },
      function onDone(result) {
        wizardState.outline = dom.wizOutlineText.value;
        if (dom.wizOutlineStatus) dom.wizOutlineStatus.hidden = true;
        if (dom.wizGenerate) dom.wizGenerate.disabled = false;
        if (wizardPipeline) {
          var outlineCount = (wizardState.outline.match(/^===\s*\w+\s*===/gm) || []).length;
          wizardPipeline.complete('Outline is ready to review and edit.', usageSummary(result, { Scenes: outlineCount || 'draft' }));
        }
      },
      function onError(err) {
        if (dom.wizOutlineStatus) dom.wizOutlineStatus.hidden = true;
        if (dom.wizGenerate) dom.wizGenerate.disabled = false;
        if (wizardPipeline) wizardPipeline.fail(err.message);
        alert('Failed to generate outline: ' + err.message);
      }
    );
  }

  function buildOutlinePrompt() {
    var parts = [
      'Generate a story outline for an interactive fiction (Ink format) story.',
      '',
      'Premise: ' + wizardState.premise
    ];
    if (wizardState.genres.length > 0) parts.push('Genre: ' + wizardState.genres.join(', '));
    if (wizardState.tones.length > 0) parts.push('Tone: ' + wizardState.tones.join(', '));
    parts.push('Length: ' + wizardState.length + ' (' + getLengthRange() + ' scenes)');
    parts.push('Branching: ' + wizardState.branching);
    parts.push('Endings: ' + wizardState.endings);
    if (wizardState.characters) parts.push('Characters:\n' + wizardState.characters);

    parts.push('');
    parts.push('Output the outline in this format, one knot per block:');
    parts.push('');
    parts.push('=== knot_name ===');
    parts.push('Type: plot/decision/character/investigation/hub/ending/transition');
    parts.push('Description: Brief description of what happens in this scene.');
    parts.push('Connects to: other_knot_1, other_knot_2');
    parts.push('');
    parts.push('Rules:');
    parts.push('- The first knot MUST be named "start".');
    parts.push('- Use snake_case for all knot names (e.g., dark_alley, meet_stranger).');
    parts.push('- Every "Connects to:" must list knots that are defined elsewhere in the outline.');
    parts.push('- Include exactly ' + wizardState.endings + ' ending knot(s) with Type: ending.');
    parts.push('- Every non-ending knot must connect to at least one other knot.');
    parts.push('- Do NOT include Ink code, just the outline format above.');

    return parts.join('\n');
  }

  function getLengthRange() {
    if (wizardState.length === 'short') return '5-8';
    if (wizardState.length === 'long') return '20-30';
    return '10-15';
  }


  function enrichGeneratedStoryCharacters(inkSource) {
    if (!window.aiCharacterEnricher || !window.aiCharacterEnricher.enrichCharacters) {
      if (window.characterStudioData && window.characterStudioData.ensureStoryWorksheets) {
        window.characterStudioData.ensureStoryWorksheets({ refresh: true });
        if (window.characterStudio && window.characterStudio.refresh) window.characterStudio.refresh();
      }
      return;
    }
    var wizardSnapshot = JSON.parse(JSON.stringify(wizardState || {}));
    window.aiCharacterEnricher.enrichCharacters({
      inkSource: inkSource,
      wizardState: wizardSnapshot,
      settings: cachedSettings || {}
    }, {
      onStart: function (info) {
        if (info && info.count && window.editor && window.editor.showToast) {
          window.editor.showToast('Enriching ' + info.count + ' character worksheet' + (info.count === 1 ? '' : 's') + '...');
        }
      },
      onDone: function (result) {
        if (window.characterStudio && window.characterStudio.refresh) window.characterStudio.refresh();
        if (window.editor && window.editor.showToast && result && !result.skipped) {
          window.editor.showToast('Character worksheets enriched.');
        }
      },
      onFail: function () {
        if (window.characterStudio && window.characterStudio.refresh) window.characterStudio.refresh();
        if (window.editor && window.editor.showToast) {
          window.editor.showToast('Basic character worksheets created; AI enrichment needs review.');
        }
      }
    });
  }

  function wizardGenerate() {
    saveWizardStep();
    var outline = dom.wizOutlineText ? dom.wizOutlineText.value.trim() : '';
    if (!outline) {
      alert('No outline to generate from. Go back and try again.');
      return;
    }

    if (dom.wizGenerate) dom.wizGenerate.disabled = true;
    if (dom.wizOutlineStatus) dom.wizOutlineStatus.hidden = false;
    if (dom.wizStatusText) dom.wizStatusText.textContent = 'Generating full story...';
    if (wizardPipeline) {
      wizardPipeline.begin('story', {
        title: 'Drafting full story',
        detail: 'Reading the approved outline and preparing a full Ink draft.'
      });
      wizardPipeline.setStep('plan', 'running', 'Mapping outline beats into playable Ink scenes.');
    }

    var prompt = buildGenerationPrompt(outline);
    var systemPrompt = window.ai.buildSystemPrompt(cachedSettings);

    var providerName = cachedSettings.provider || 'anthropic';
    var providerConfig = cachedSettings.providers[providerName] || {};
    var fullSource = '';
    var storyDraftStarted = false;

    var storyModel = (window.aiProviders && window.aiProviders.resolveModelForTask)
      ? window.aiProviders.resolveModelForTask(cachedSettings, 'frontier')
      : cachedSettings.model;

    window.aiProviders.stream(
      {
        provider: providerName,
        apiKey: providerConfig.apiKey,
        baseUrl: providerConfig.baseUrl,
        model: storyModel,
        system: systemPrompt,
        messages: [{ role: 'user', content: prompt }],
        temperature: cachedSettings.temperature,
        maxTokens: Math.max(cachedSettings.maxTokens, 8192) // stories need more tokens
      },
      function onChunk(chunk) {
        if (chunk.type === 'text') {
          if (!storyDraftStarted && wizardPipeline) {
            storyDraftStarted = true;
            wizardPipeline.setStep('draft', 'running', 'Drafting the full Ink story.');
          }
          fullSource += chunk.content;
          if (dom.wizStatusText) {
            var knotCount = (fullSource.match(/^===\s*\w+\s*===/gm) || []).length;
            dom.wizStatusText.textContent = 'Generating... (' + knotCount + ' scenes written)';
          }
        }
      },
      function onDone(result) {
        if (wizardPipeline) wizardPipeline.setStep('check', 'running', 'Checking generated Ink.');
        if (!window.aiStoryHealer || !window.aiStoryHealer.healGeneratedInk) {
          if (dom.wizOutlineStatus) dom.wizOutlineStatus.hidden = true;
          if (dom.wizGenerate) dom.wizGenerate.disabled = false;
          if (wizardPipeline) wizardPipeline.fail('Self-healing module is not available. Story was not loaded.');
          alert('Self-healing module is not available. Story was not loaded.');
          return;
        }

        window.aiStoryHealer.healGeneratedInk({
          rawText: result.text || fullSource,
          settings: cachedSettings,
          mode: 'full_story',
          maxAttempts: 2
        }, {
          onCheck: function (info) {
            if (dom.wizStatusText) {
              dom.wizStatusText.textContent = info.errors && info.errors.length
                ? 'Checking generated Ink... found ' + info.errors.length + ' issue(s).'
                : 'Checking generated Ink...';
            }
          },
          onRepairStart: function (info) {
            if (wizardPipeline) wizardPipeline.setStep('check', 'warn', 'Self-healing Ink issues (attempt ' + info.attempt + '/2).');
            if (dom.wizStatusText) dom.wizStatusText.textContent = 'Self-healing Ink issues (attempt ' + info.attempt + '/2)...';
          },
          onRepairDone: function (info) {
            if (dom.wizStatusText) dom.wizStatusText.textContent = info.ok
              ? 'Rechecking repaired Ink...'
              : 'Self-healing could not produce usable Ink.';
          },
          onFail: function (healed) {
            wizardState.generatedDraft = healed.inkSource || '';
          }
        }).then(function (healed) {
          if (!healed.ok) {
            if (dom.wizOutlineStatus) dom.wizOutlineStatus.hidden = false;
            if (dom.wizGenerate) dom.wizGenerate.disabled = false;
            var latestErrors = healed.errors || [];
            if (dom.wizStatusText) {
              dom.wizStatusText.textContent = 'Draft needs review. TellStory could not repair ' + latestErrors.length + ' compile issue(s) automatically.';
            }
            if (wizardPipeline) wizardPipeline.fail('Draft needs review. Self-healing could not repair generated Ink.');
            if (healed.inkSource) openSourceViewer(healed.inkSource);
            alert('Draft needs review. TellStory could not repair ' + latestErrors.length + ' compile issue(s) automatically. The draft source is available for review.');
            return;
          }

          var inkSource = healed.inkSource;
          wizardState.generatedDraft = inkSource;
          dom.wizardModal.hidden = true;
          if (window.editor && window.editor.state) {
            if (wizardPipeline) wizardPipeline.setStep('load', 'running', 'Loading compile-safe story into the editor.');
            window.editor.state.fileName = 'generated-story.ink';
            window.editor.processSource(inkSource);
            enrichGeneratedStoryCharacters(inkSource);
            if (window.editor.showToast) {
              var toastText = healed.attempts > 0
                ? 'Story generated. Self-healing fixed Ink compile issues and loaded ' + (inkSource.match(/^===\s*\w+\s*===/gm) || []).length + ' scenes.'
                : 'Story generated and checked. ' + (inkSource.match(/^===\s*\w+\s*===/gm) || []).length + ' scenes loaded.';
              window.editor.showToast(toastText);
            }
          }

          var sceneCount = (inkSource.match(/^===\s*\w+\s*===/gm) || []).length;
          if (wizardPipeline) {
            var detail = healed.attempts > 0
              ? 'Generated story was self-healed and loaded.'
              : 'Generated story passed compile checks and loaded.';
            wizardPipeline.complete(detail, usageSummary(result, { Scenes: sceneCount, Repairs: healed.attempts || 0 }));
          }
          if (window.aiStore) {
            window.aiStore.addDecisionLog({
              storyName: 'generated-story.ink',
              type: 'generate',
              summary: 'Generated full story with ' + sceneCount + ' scenes via wizard' + (healed.attempts > 0 ? ' after ' + healed.attempts + ' self-heal repair(s)' : '')
            }).catch(function () {});
          }

          if (window.aiPanel && window.aiPanel.onStoryLoaded) window.aiPanel.onStoryLoaded();
        }).catch(function (err) {
          if (dom.wizOutlineStatus) dom.wizOutlineStatus.hidden = false;
          if (dom.wizGenerate) dom.wizGenerate.disabled = false;
          if (wizardPipeline) wizardPipeline.fail(err.message || 'Self-healing failed.');
          if (dom.wizStatusText) dom.wizStatusText.textContent = 'Self-healing failed. Story was not loaded.';
          alert('Self-healing failed: ' + (err.message || err));
        });
      },
      function onError(err) {
        if (dom.wizOutlineStatus) dom.wizOutlineStatus.hidden = true;
        if (dom.wizGenerate) dom.wizGenerate.disabled = false;
        if (wizardPipeline) wizardPipeline.fail(err.message);
        alert('Story generation failed: ' + err.message);
      }
    );
  }

  function buildGenerationPrompt(outline) {
    var parts = [
      'Generate a complete interactive fiction story in Ink format based on this outline.',
      '',
      'Outline:',
      outline,
      '',
      'Here is an example of CORRECT Ink syntax. Study the formatting carefully:',
      '',
      '=== tavern ===',
      '# TYPE: decision',
      '',
      'The tavern is dimly lit. A bard plays in the corner while a hooded figure watches from the shadows.',
      '',
      '# CHARACTER: Bard',
      '"Care for a song, traveler?" the bard asks with a grin.',
      '',
      '* [Approach the bard] -> talk_to_bard',
      '* [Investigate the hooded figure] -> hooded_figure',
      '* [Order a drink and observe] -> observe_tavern',
      '',
      '=== ending_victory ===',
      '# TYPE: ending',
      '',
      'The crowd erupts in cheers. You have won.',
      '',
      '-> END',
      '',
      'CRITICAL FORMATTING RULES — violating ANY of these will break the story:',
      '',
      '1. Each === knot_name === MUST be on its own line with NOTHING else on that line.',
      '2. The line after the header MUST be: # TYPE: typename (and nothing else on that line).',
      '3. Always put a BLANK LINE after the # TYPE: tag before starting prose.',
      '4. NEVER concatenate text onto the same line as a # TYPE: tag or === header.',
      '5. Each # tag (TYPE, CHARACTER) must be on its OWN line — never combined with prose.',
      '6. Choices use EXACTLY this syntax: * [Choice text] -> target_knot',
      '7. Every scene with choices MUST have at least 2 choices using * [...] -> syntax.',
      '8. Every choice MUST divert to a knot that exists in the outline.',
      '9. Ending scenes MUST end with -> END on its own line (not a choice).',
      '10. Scenes without choices MUST end with -> next_knot on its own line.',
      '11. NEVER leave a scene without either choices or a divert at the end.',
      '12. Do NOT embed -> knot_name inside prose. Diverts go on their own line.',
      '13. Declare tracking variables at the very top with VAR name = value.',
      '',
      'Output ONLY the raw Ink source code. No markdown fences, no explanations, no commentary.'
    ];
    return parts.join('\n');
  }

  function extractInkFromResponse(text) {
    // Try to extract from code fences first
    var match = text.match(/```(?:ink)?\s*\n([\s\S]*?)```/);
    if (match) return match[1].trim();

    // Look for content starting from first === header
    var headerIdx = text.indexOf('===');
    if (headerIdx > -1) {
      // Include any VAR declarations before the first header
      var before = text.substring(0, headerIdx);
      var varLines = before.split('\n').filter(function (l) {
        return /^\s*VAR\s+/.test(l) || /^\s*\/\//.test(l) || l.trim() === '';
      });
      return (varLines.join('\n') + '\n' + text.substring(headerIdx)).trim();
    }

    return null;
  }

  // ── Quick Provider/Model Switcher ──────────────────────────

  function initQuickSwitcher() {
    if (!dom.quickProvider || !dom.quickModel) return;

    // Populate provider dropdown
    var providers = window.aiProviders ? window.aiProviders.PROVIDERS || {} : {};
    var providerNames = {
      anthropic: 'Anthropic', openai: 'OpenAI', gemini: 'Gemini',
      ollama: 'Ollama', openrouter: 'OpenRouter'
    };
    var providerKeys = Object.keys(window.aiProviders ? window.aiProviders.PROVIDER_MODELS : {});
    dom.quickProvider.innerHTML = '';
    for (var i = 0; i < providerKeys.length; i++) {
      var opt = document.createElement('option');
      opt.value = providerKeys[i];
      opt.textContent = providerNames[providerKeys[i]] || providerKeys[i];
      dom.quickProvider.appendChild(opt);
    }

    // Set initial values
    syncQuickSwitcher();

    // Provider change → update model list + save
    dom.quickProvider.addEventListener('change', function () {
      if (!cachedSettings) return;
      cachedSettings.provider = dom.quickProvider.value;
      var defaults = window.aiProviders.PROVIDER_DEFAULTS || {};
      cachedSettings.model = defaults[cachedSettings.provider] || '';
      populateQuickModels();
      persistQuickChange();
    });

    // Model change → save
    dom.quickModel.addEventListener('change', function () {
      if (!cachedSettings) return;
      cachedSettings.model = dom.quickModel.value;
      persistQuickChange();
    });
  }

  function syncQuickSwitcher() {
    if (!dom.quickProvider || !dom.quickModel || !cachedSettings) return;
    dom.quickProvider.value = cachedSettings.provider || 'anthropic';
    populateQuickModels();
  }

  function populateQuickModels() {
    if (!dom.quickModel || !cachedSettings) return;
    var provider = cachedSettings.provider || 'anthropic';
    var models = (window.aiProviders && window.aiProviders.PROVIDER_MODELS)
      ? window.aiProviders.PROVIDER_MODELS[provider] || []
      : [];
    var current = cachedSettings.model || '';

    dom.quickModel.innerHTML = '';
    var found = false;
    for (var i = 0; i < models.length; i++) {
      var opt = document.createElement('option');
      opt.value = models[i];
      opt.textContent = models[i];
      if (models[i] === current) { opt.selected = true; found = true; }
      dom.quickModel.appendChild(opt);
    }
    if (current && !found) {
      var opt = document.createElement('option');
      opt.value = current;
      opt.textContent = current;
      opt.selected = true;
      dom.quickModel.insertBefore(opt, dom.quickModel.firstChild);
    }
  }

  function persistQuickChange() {
    if (!cachedSettings) return;
    // Push to settingsManager
    if (window.settingsManager) window.settingsManager.setAISettings(cachedSettings);
    // Persist to IndexedDB
    if (window.aiStore) {
      window.aiStore.saveSettings(cachedSettings).catch(function (err) {
        console.warn('[AI Panel] Quick save error:', err);
      });
    }
    showWelcomeMessage();
  }

  // ── Co-Write Mode ─────────────────────────────────────────

  var coWriteActive = false;

  function enterCoWriteMode() {
    var editor = window.editor;
    if (!editor || !editor.state || !editor.state.selectedKnot) {
      appendSystemMessage('Select a scene in the graph first to start co-writing.');
      return;
    }
    if (!cachedSettings) return;
    var providerKey = cachedSettings.providers &&
      cachedSettings.providers[cachedSettings.provider] &&
      cachedSettings.providers[cachedSettings.provider].apiKey;
    if (!providerKey && cachedSettings.provider !== 'ollama') {
      if (window.settingsManager) window.settingsManager.openModal('ai');
      return;
    }

    coWriteActive = true;

    // Show banner
    var banner = document.createElement('div');
    banner.className = 'ai-cowrite-banner';
    banner.id = 'ai-cowrite-banner';
    banner.innerHTML = '<strong>\u270D Co-Write Mode</strong> \u2014 AI writes, you edit, repeat. Click <em>Done</em> to exit.';
    if (dom.chatMessages) dom.chatMessages.appendChild(banner);
    scrollChatToBottom();

    // Trigger first generation
    coWriteGenerate();
  }

  function exitCoWriteMode() {
    coWriteActive = false;
    var banner = document.getElementById('ai-cowrite-banner');
    if (banner) banner.remove();
    appendSystemMessage('Co-write session ended.');
  }

  function coWriteGenerate() {
    if (!coWriteActive) return;
    var editor = window.editor;
    if (!editor || !editor.state) { exitCoWriteMode(); return; }

    var knotName = editor.state.selectedKnot;
    if (!knotName) { exitCoWriteMode(); return; }

    // Get the selected knot's source for context
    var knotSource = editor.getKnotSource ? editor.getKnotSource(knotName) : '';

    // Find dangling divert targets from the current knot (targets that don't exist yet)
    var danglingTargets = [];
    var allKnots = (editor.state.parsedData && editor.state.parsedData.knots) || {};
    if (knotSource) {
      var divertRe = /->\s*(\w+)/g;
      var dm;
      while ((dm = divertRe.exec(knotSource)) !== null) {
        var target = dm[1];
        if (target !== 'END' && target !== 'DONE' && !allKnots[target]) {
          danglingTargets.push(target);
        }
      }
    }

    // Analyze existing type distribution to suggest variety
    var typeHint = '';
    var typeCounts = {};
    for (var kn in allKnots) {
      if (allKnots.hasOwnProperty(kn)) {
        var t = allKnots[kn].type || 'plot';
        typeCounts[t] = (typeCounts[t] || 0) + 1;
      }
    }
    var suggestions = [];
    if (!typeCounts.exploration) suggestions.push('exploration (searching, discovering)');
    if (!typeCounts.character) suggestions.push('character (dialogue, relationships)');
    if (!typeCounts.hub) suggestions.push('hub (multiple paths)');
    if ((typeCounts.decision || 0) > 3) suggestions.push('avoid decision type \u2014 the story already has many');
    if (suggestions.length > 0) {
      typeHint = '\n- Consider using: ' + suggestions.join(', ');
    }

    var prompt;
    if (danglingTargets.length > 0) {
      // Current scene has choices/diverts pointing to knots that don't exist — write those
      prompt = 'The scene "' + knotName + '" has choices pointing to scene(s) that don\'t exist yet: ' +
        danglingTargets.join(', ') + '.\n\n' +
        'Current scene:\n```ink\n' + knotSource + '\n```\n\n' +
        'Write the scene "' + danglingTargets[0] + '" to continue the story.\n\n' +
        'Rules:\n' +
        '- The knot MUST be named === ' + danglingTargets[0] + ' === (exact match).\n' +
        '- Include # TYPE tag, prose, and choices or a divert to continue the story.\n' +
        '- Connect logically from what the reader chose to reach this scene.' + typeHint + '\n' +
        '- Match the tone and style of the existing story.\n' +
        '- Return ONLY the ```ink code block.';
    } else {
      // No dangling targets — generate a new scene AND update the parent to connect to it
      prompt = 'Continue the story from scene "' + knotName + '". Write the next scene.\n\n' +
        'Current scene:\n```ink\n' + knotSource + '\n```\n\n' +
        'IMPORTANT: Return TWO things in a single ```ink code block:\n' +
        '1. The UPDATED version of "' + knotName + '" with a new choice or divert added that connects to your new scene.\n' +
        '2. The NEW scene that continues the story.\n\n' +
        'Rules:\n' +
        '- Keep ALL existing content in "' + knotName + '" \u2014 only add the new choice/divert.\n' +
        '- The new scene needs === header, # TYPE tag, prose, and choices or a divert.\n' +
        '- Use snake_case name that describes the scene.' + typeHint + '\n' +
        '- Match the tone and style of the existing story.\n' +
        '- Return ONLY the ```ink code block with both knots.';
    }

    appendMessage('user', '\u270D Co-Write: continue from ' + knotName);
    setStreaming(true);
    var msgEl = appendMessage('assistant', '', true);
    msgEl.setAttribute('data-prompt', prompt);
    msgEl.setAttribute('data-cowrite', '1');

    window.ai.sendChat(currentStoryName, prompt, cachedSettings, cachedLore, {
      onChunk: function (chunk) {
        if (chunk.type === 'text') updateStreamingMessage(msgEl, chunk.content);
      },
      onDone: function (result) {
        msgEl.classList.remove('ai-msg-streaming');
        // Clean up streaming state
        var sid = msgEl.getAttribute('data-stream-id');
        if (sid) {
          if (streamingTimer[sid]) { clearTimeout(streamingTimer[sid]); delete streamingTimer[sid]; }
          if (!result.text) result.text = streamingText[sid] || '';
          delete streamingText[sid];
        }
        setStreaming(false);

        // Extract ink code
        var inkCode = window.aiInk.extractInkCode(result.text);
        if (!inkCode) inkCode = result.text;

        // Show editable textarea instead of normal finalize
        showCoWriteEditor(msgEl, inkCode, result.usage);
      },
      onError: function (err) {
        finalizeStreamingMessage(msgEl, '');
        appendSystemMessage('Error: ' + err.message);
        setStreaming(false);
        exitCoWriteMode();
      }
    });
  }

  function showCoWriteEditor(msgEl, inkCode, usage) {
    var body = msgEl.querySelector('.ai-msg-body');
    var contentEl = msgEl.querySelector('.ai-msg-content');
    if (!body) return;

    // Replace content with editable textarea
    if (contentEl) contentEl.hidden = true;

    var editorArea = document.createElement('textarea');
    editorArea.className = 'ai-cowrite-editor';
    editorArea.value = inkCode;
    editorArea.rows = Math.min(20, Math.max(6, inkCode.split('\n').length + 2));

    var actions = document.createElement('div');
    actions.className = 'ai-cowrite-actions';

    var acceptContinueBtn = document.createElement('button');
    acceptContinueBtn.className = 'btn btn-primary btn-small';
    acceptContinueBtn.textContent = 'Accept & Continue';

    var acceptDoneBtn = document.createElement('button');
    acceptDoneBtn.className = 'btn btn-secondary btn-small';
    acceptDoneBtn.textContent = 'Accept & Done';

    var discardBtn = document.createElement('button');
    discardBtn.className = 'btn btn-link btn-small';
    discardBtn.textContent = 'Discard & Done';

    actions.appendChild(acceptContinueBtn);
    actions.appendChild(acceptDoneBtn);
    actions.appendChild(discardBtn);

    body.appendChild(editorArea);
    body.appendChild(actions);

    // Token badge
    if (usage && (usage.input > 0 || usage.output > 0)) {
      var tokenBadge = document.createElement('div');
      tokenBadge.className = 'ai-msg-tokens';
      tokenBadge.textContent = (usage.input || 0).toLocaleString() + ' in \u00b7 ' + (usage.output || 0).toLocaleString() + ' out';
      body.appendChild(tokenBadge);
      updateContextIndicator(usage.input || 0, 0);
    }

    scrollChatToBottom();
    editorArea.focus();

    acceptContinueBtn.addEventListener('click', function () {
      var code = editorArea.value.trim();
      if (!code) return;
      applyCoWriteCode(code);
      // Disable buttons
      acceptContinueBtn.disabled = true;
      acceptDoneBtn.disabled = true;
      discardBtn.disabled = true;
      editorArea.readOnly = true;
      editorArea.classList.add('applied');
      // Auto-continue after a brief pause
      setTimeout(function () {
        coWriteGenerate();
      }, 300);
    });

    acceptDoneBtn.addEventListener('click', function () {
      var code = editorArea.value.trim();
      if (code) applyCoWriteCode(code);
      acceptContinueBtn.disabled = true;
      acceptDoneBtn.disabled = true;
      discardBtn.disabled = true;
      editorArea.readOnly = true;
      editorArea.classList.add('applied');
      exitCoWriteMode();
    });

    discardBtn.addEventListener('click', function () {
      acceptContinueBtn.disabled = true;
      acceptDoneBtn.disabled = true;
      discardBtn.disabled = true;
      editorArea.classList.add('discarded');
      exitCoWriteMode();
    });
  }

  function applyCoWriteCode(inkCode) {
    var editor = window.editor;
    if (!editor || !editor.state) return;

    var parsed = window.aiInk.parseKnotsFromSource(inkCode);
    if (parsed.length === 0) return;

    // Insert all knots
    insertAsNewKnots(inkCode);

    // Select the last new knot so the next generation continues from it
    var lastKnot = parsed[parsed.length - 1];
    if (lastKnot && lastKnot.name && editor.selectKnot) {
      editor.selectKnot(lastKnot.name);
    }
  }

  // Story Lore modal functions moved to settings.js

  // ── Story Load Handler ───────────────────────────────────

  function onStoryLoaded() {
    var editor = window.editor;
    if (!editor || !editor.state) return;
    currentStoryName = editor.state.fileName || 'untitled';

    // Push story name to settingsManager
    if (window.settingsManager) window.settingsManager.setCurrentStoryName(currentStoryName);

    // Load conversation
    window.ai.loadConversation(currentStoryName).then(function () {
      renderConversationHistory();
    });

    // Load or auto-create story lore
    window.aiStore.getLore(currentStoryName).then(function (lore) {
      if (lore && (lore.characters || lore.setting || lore.tone)) {
        cachedLore = lore;
      } else {
        cachedLore = window.ai.autoExtractLore(currentStoryName);
        window.aiStore.saveLore(currentStoryName, cachedLore).catch(function () {});
      }
      // Push to settingsManager
      if (window.settingsManager) window.settingsManager.setLore(cachedLore);
    });

    showWelcomeMessage();
  }

  function renderConversationHistory() {
    if (!dom.chatMessages) return;
    dom.chatMessages.innerHTML = '';
    var messages = window.ai.getRecentMessages(currentStoryName, 20);
    for (var i = 0; i < messages.length; i++) {
      appendMessage(messages[i].role, messages[i].content);
    }
  }

  // ── Fix Issue from Inspector ──────────────────────────────

  function fixIssue(knotName, issueMessage) {
    if (!cachedSettings) { if (window.settingsManager) window.settingsManager.openModal('ai'); return; }
    if (isStreaming) return;

    // Ensure panel is visible
    if (dom.aiPanel) {
      dom.aiPanel.hidden = false;
      var toggleBtn = document.getElementById('btn-ai-toggle');
      if (toggleBtn) toggleBtn.classList.add('active');
    }

    // Select the knot
    if (window.editor && window.editor.selectKnot) window.editor.selectKnot(knotName);

    // Build a tightly scoped fix prompt with example
    var knotSource = window.editor && window.editor.getKnotSource ? window.editor.getKnotSource(knotName) : '';

    // Get all knot names for context (so AI knows valid targets)
    var allKnotNames = [];
    if (window.editor && window.editor.state && window.editor.state.parsedData) {
      allKnotNames = Object.keys(window.editor.state.parsedData.knots);
    }

    var prompt = 'Fix ONLY this one issue in scene "' + knotName + '".\n\n' +
      'ISSUE: ' + issueMessage + '\n\n' +
      'CURRENT SOURCE:\n```ink\n' + knotSource + '\n```\n\n' +
      (allKnotNames.length > 0 ? 'EXISTING KNOTS IN STORY: ' + allKnotNames.join(', ') + '\n\n' : '') +
      'EXAMPLE — Fixing a broken divert:\n' +
      'Issue: Choice points to "tavern" but that scene doesn\'t exist.\n' +
      'Before:\n```ink\n=== market ===\n# TYPE: plot\nYou browse the stalls.\n* [Visit the tavern] -> tavern\n* [Go home] -> home\n```\n' +
      'After (option A — fix the divert to an existing knot):\n```ink\n=== market ===\n# TYPE: plot\nYou browse the stalls.\n* [Visit the tavern] -> town_square\n* [Go home] -> home\n```\n' +
      'After (option B — create the missing knot):\n```ink\n=== market ===\n# TYPE: plot\nYou browse the stalls.\n* [Visit the tavern] -> tavern\n* [Go home] -> home\n\n=== tavern ===\n# TYPE: hub\nThe tavern is warm and inviting.\n* [Return to market] -> market\n```\n\n' +
      'RULES:\n' +
      '1. Return ONLY the corrected ```ink code block — no explanations before or after.\n' +
      '2. Include ONLY "' + knotName + '" unless you must create a missing target knot.\n' +
      '3. Make the MINIMUM change. Keep all existing prose, choices, tags, and variables.\n' +
      '4. Do NOT rewrite, rearrange, add, or remove content beyond the fix.\n' +
      '5. If the issue is a missing target, prefer using an existing knot from the list above.\n' +
      '6. If you must create a new knot, make it minimal (TYPE tag + 1-2 lines + choices back).';

    appendMessage('user', '\uD83D\uDD27 Fix: ' + issueMessage);
    setStreaming(true);
    var msgEl = appendMessage('assistant', '', true);
    msgEl.setAttribute('data-prompt', prompt);
    msgEl.setAttribute('data-action-id', 'fix_issues');

    window.ai.sendChat(currentStoryName, prompt, cachedSettings, cachedLore, {
      onChunk: function (chunk) {
        if (chunk.type === 'text') updateStreamingMessage(msgEl, chunk.content);
      },
      onDone: function (result) {
        var retrying = finalizeStreamingMessage(msgEl, result.text, result.usage);
        if (!retrying) setStreaming(false);
      },
      onError: function (err) {
        finalizeStreamingMessage(msgEl, '');
        appendSystemMessage('Error: ' + err.message);
        setStreaming(false);
      }
    });
  }

  function fixCompileError(issueMessage) {
    if (!cachedSettings) { if (window.settingsManager) window.settingsManager.openModal('ai'); return; }
    if (isStreaming) return;

    // Ensure panel is visible
    if (dom.aiPanel) {
      dom.aiPanel.hidden = false;
      var toggleBtn = document.getElementById('btn-ai-toggle');
      if (toggleBtn) toggleBtn.classList.add('active');
    }

    // Gather story context: all VAR declarations and first few lines of each knot
    var varDecls = '';
    var knotSummary = '';
    if (window.editor && window.editor.state && window.editor.state.parsedData) {
      var pd = window.editor.state.parsedData;
      // Collect VAR declarations
      var vars = pd.variables || {};
      for (var v in vars) {
        if (vars.hasOwnProperty(v)) {
          varDecls += 'VAR ' + v + ' = ' + (vars[v].initial || '0') + '\n';
        }
      }
      // Summarize knots (name + first 3 content lines)
      var knots = pd.knots || {};
      var knotNames = Object.keys(knots);
      for (var ki = 0; ki < knotNames.length; ki++) {
        var k = knots[knotNames[ki]];
        var lines = (k.rawSource || '').split('\n').slice(0, 5);
        knotSummary += lines.join('\n') + '\n...\n\n';
        if (knotSummary.length > 3000) { knotSummary += '(' + (knotNames.length - ki - 1) + ' more knots)\n'; break; }
      }
    }

    var prompt = 'Fix this Ink compilation error in my story.\n\n' +
      'ERROR: ' + issueMessage + '\n\n' +
      (varDecls ? 'DECLARED VARIABLES:\n```\n' + varDecls + '```\n\n' : '') +
      'STORY KNOTS (summarized):\n```ink\n' + knotSummary + '```\n\n' +
      'RULES:\n' +
      '1. Identify what causes the compilation error and provide the fix.\n' +
      '2. If a variable is used but never declared, provide the VAR declaration.\n' +
      '3. If a syntax error, show the corrected line(s).\n' +
      '4. Return the fix as ```ink code blocks I can apply.\n' +
      '5. Explain briefly what was wrong and what the fix does.';

    appendMessage('user', '\uD83D\uDD27 Fix compile error: ' + issueMessage);
    setStreaming(true);
    var msgEl = appendMessage('assistant', '', true);
    msgEl.setAttribute('data-prompt', prompt);

    window.ai.sendChat(currentStoryName, prompt, cachedSettings, cachedLore, {
      onChunk: function (chunk) {
        if (chunk.type === 'text') updateStreamingMessage(msgEl, chunk.content);
      },
      onDone: function (result) {
        var retrying = finalizeStreamingMessage(msgEl, result.text, result.usage);
        if (!retrying) setStreaming(false);
      },
      onError: function (err) {
        finalizeStreamingMessage(msgEl, '');
        appendSystemMessage('Error: ' + err.message);
        setStreaming(false);
      }
    });
  }

  // ── Trigger AI Action from External (context menu, etc.) ──

  function triggerAction(actionId, knotName) {
    if (isStreaming) return;
    if (!cachedSettings) { if (window.settingsManager) window.settingsManager.openModal('ai'); return; }

    // Ensure panel is visible
    if (dom.aiPanel) {
      dom.aiPanel.hidden = false;
      var toggleBtn = document.getElementById('btn-ai-toggle');
      if (toggleBtn) toggleBtn.classList.add('active');
    }

    // Select the knot if specified
    if (knotName && window.editor && window.editor.selectKnot) {
      window.editor.selectKnot(knotName);
    }

    // Small delay to let selection propagate, then trigger the action
    setTimeout(function () {
      handleAction(actionId);
    }, 50);
  }

  // ── Public API ───────────────────────────────────────────

  window.aiPanel = {
    init: init,
    onStoryLoaded: onStoryLoaded,
    showWelcomeMessage: showWelcomeMessage,
    fixIssue: fixIssue,
    fixCompileError: fixCompileError,
    triggerAction: triggerAction
  };

  console.log('[TellStory] ai-panel.js loaded');
})();
