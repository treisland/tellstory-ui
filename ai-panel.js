/* ============================================================
   TellStory AI — Chat Panel UI, Settings & Story Bible Modals
   ============================================================ */
(function () {
  'use strict';

  var dom = {};
  var isStreaming = false;
  var currentStoryName = '';
  var cachedSettings = null;
  var cachedBible = null;

  // ── Helpers ──────────────────────────────────────────────

  function escapeHtml(str) {
    var d = document.createElement('div');
    d.textContent = str;
    return d.innerHTML;
  }

  function scrollChatToBottom() {
    if (dom.chatMessages) {
      dom.chatMessages.scrollTop = dom.chatMessages.scrollHeight;
    }
  }

  // ── Init ─────────────────────────────────────────────────

  function init() {
    cacheDom();
    if (!dom.aiPanel) return;

    window.aiStore.open().then(function () {
      return window.aiStore.getSettings();
    }).then(function (settings) {
      cachedSettings = settings;
      updateEmptyState();
      renderActions();
    }).catch(function (err) {
      console.warn('[AI Panel] Init error:', err);
    });

    bindEvents();
    initDeadEndBanner();
  }

  function cacheDom() {
    dom.aiPanel = document.getElementById('ai-panel');
    dom.chatMessages = document.getElementById('ai-chat-messages');
    dom.aiInput = document.getElementById('ai-input');
    dom.sendBtn = document.getElementById('ai-send-btn');
    dom.stopBtn = document.getElementById('ai-stop-btn');
    dom.actionsGrid = document.getElementById('ai-actions');
    dom.emptyState = document.getElementById('ai-empty-state');
    dom.settingsBtn = document.getElementById('ai-settings-btn');
    dom.bibleBtn = document.getElementById('ai-bible-btn');
    dom.clearBtn = document.getElementById('ai-clear-btn');

    // Settings modal
    dom.settingsModal = document.getElementById('ai-settings-modal');
    dom.settingsProvider = document.getElementById('ai-provider');
    dom.settingsApiKey = document.getElementById('ai-api-key');
    dom.settingsBaseUrl = document.getElementById('ai-base-url');
    dom.settingsBaseUrlGroup = document.getElementById('ai-base-url-group');
    dom.settingsFetchModels = document.getElementById('ai-fetch-models');
    dom.settingsModel = document.getElementById('ai-model');
    dom.settingsTemperature = document.getElementById('ai-temperature');
    dom.settingsTempValue = document.getElementById('ai-temperature-value');
    dom.settingsCustomPrompt = document.getElementById('ai-custom-prompt');
    dom.settingsMaxTokens = document.getElementById('ai-max-tokens');
    dom.settingsTone = document.getElementById('ai-tone-preset');
    dom.settingsContextDepth = document.getElementById('ai-context-depth');
    dom.settingsContextDepthValue = document.getElementById('ai-context-depth-value');

    // Bible modal
    dom.bibleModal = document.getElementById('ai-bible-modal');

    // Wizard modal
    dom.wizardModal = document.getElementById('ai-wizard-modal');
    dom.wizBack = document.getElementById('ai-wiz-back');
    dom.wizNext = document.getElementById('ai-wiz-next');
    dom.wizGenerate = document.getElementById('ai-wiz-generate');
    dom.wizOutlineText = document.getElementById('ai-wiz-outline-text');
    dom.wizOutlineStatus = document.getElementById('ai-wiz-outline-status');
    dom.wizStatusText = document.getElementById('ai-wiz-status-text');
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
    if (dom.aiInput) dom.aiInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendUserMessage();
      }
    });

    // Stop
    if (dom.stopBtn) dom.stopBtn.addEventListener('click', function () {
      window.aiProviders.abort();
      setStreaming(false);
    });

    // Clear chat
    if (dom.clearBtn) dom.clearBtn.addEventListener('click', function () {
      if (currentStoryName) window.ai.clearConversation(currentStoryName);
      if (dom.chatMessages) dom.chatMessages.innerHTML = '';
    });

    // Settings modal
    if (dom.settingsBtn) dom.settingsBtn.addEventListener('click', openSettingsModal);
    bindModalClose('ai-settings-modal', 'ai-settings-close', 'ai-settings-cancel');
    var saveBtn = document.getElementById('ai-settings-save');
    if (saveBtn) saveBtn.addEventListener('click', saveSettings);

    // Provider switch in settings
    if (dom.settingsProvider) dom.settingsProvider.addEventListener('change', onProviderChange);

    // Temperature slider
    if (dom.settingsTemperature) dom.settingsTemperature.addEventListener('input', function () {
      if (dom.settingsTempValue) dom.settingsTempValue.textContent = dom.settingsTemperature.value;
    });

    // Context depth slider
    if (dom.settingsContextDepth) dom.settingsContextDepth.addEventListener('input', function () {
      if (dom.settingsContextDepthValue) dom.settingsContextDepthValue.textContent = dom.settingsContextDepth.value;
    });

    // Fetch Ollama models
    if (dom.settingsFetchModels) dom.settingsFetchModels.addEventListener('click', fetchOllamaModels);

    // Bible modal
    if (dom.bibleBtn) dom.bibleBtn.addEventListener('click', openBibleModal);
    bindModalClose('ai-bible-modal', 'ai-bible-close', 'ai-bible-cancel');
    var bibleSave = document.getElementById('ai-bible-save');
    if (bibleSave) bibleSave.addEventListener('click', saveBible);
    var bibleAuto = document.getElementById('ai-bible-auto');
    if (bibleAuto) bibleAuto.addEventListener('click', autoExtractBible);

    // History viewer
    var historyBtn = document.getElementById('ai-history-btn');
    if (historyBtn) historyBtn.addEventListener('click', openHistoryViewer);

    // Custom actions editor
    bindCustomActionAdd();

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
    function hide() { modal.hidden = true; }
    if (close) close.addEventListener('click', hide);
    if (cancel) cancel.addEventListener('click', hide);
    if (backdrop) backdrop.addEventListener('click', hide);
  }

  // ── Empty State ──────────────────────────────────────────

  function updateEmptyState() {
    if (!dom.emptyState) return;
    var hasKey = cachedSettings && cachedSettings.providers &&
      cachedSettings.providers[cachedSettings.provider] &&
      cachedSettings.providers[cachedSettings.provider].apiKey;
    // Ollama doesn't need a key
    if (cachedSettings && cachedSettings.provider === 'ollama') hasKey = true;
    dom.emptyState.hidden = !!hasKey;
  }

  // ── Action Buttons ───────────────────────────────────────

  function renderActions() {
    if (!dom.actionsGrid) return;
    var actionIds = window.ai.getDynamicActions();
    var html = '';
    for (var i = 0; i < actionIds.length; i++) {
      var id = actionIds[i];
      var action = window.ai.PREDEFINED_ACTIONS[id];
      if (!action) continue;
      var cls = action.primary ? 'ai-action-btn ai-action-primary' : 'ai-action-btn';
      html += '<button class="' + cls + '" data-action="' + id + '" title="' + escapeHtml(action.label) + '">' +
        '<span class="ai-action-icon">' + action.icon + '</span>' +
        '<span class="ai-action-label">' + escapeHtml(action.label) + '</span>' +
        '</button>';
    }

    // Custom actions
    var customs = (cachedSettings && cachedSettings.customActions) || [];
    for (var j = 0; j < customs.length; j++) {
      html += '<button class="ai-action-btn" data-custom="' + j + '" title="' + escapeHtml(customs[j].name) + '">' +
        '<span class="ai-action-icon">\u2726</span>' +
        '<span class="ai-action-label">' + escapeHtml(customs[j].name) + '</span>' +
        '</button>';
    }

    dom.actionsGrid.innerHTML = html;

    // Bind clicks
    dom.actionsGrid.querySelectorAll('.ai-action-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var actionId = btn.getAttribute('data-action');
        var customIdx = btn.getAttribute('data-custom');
        if (actionId) {
          handleAction(actionId);
        } else if (customIdx !== null) {
          handleCustomAction(parseInt(customIdx, 10));
        }
      });
    });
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
      openSettingsModal();
      return;
    }

    // Resolve template
    var prompt = action.prompt;
    var knotCtx = window.ai.getSelectedKnotContext();
    if (knotCtx) {
      prompt = prompt.replace(/\{knotName\}/g, knotCtx.knotName);
      prompt = prompt.replace(/\{knotSource\}/g, knotCtx.knotSource);
    }

    appendMessage('user', '\u2726 ' + action.name);
    setStreaming(true);
    var msgEl = appendMessage('assistant', '', true);

    window.ai.sendChat(currentStoryName, prompt, cachedSettings, cachedBible, {
      onChunk: function (chunk) {
        if (chunk.type === 'text') updateStreamingMessage(msgEl, chunk.content);
      },
      onDone: function (result) {
        finalizeStreamingMessage(msgEl, result.text);
        setStreaming(false);
      },
      onError: function (err) {
        finalizeStreamingMessage(msgEl, '');
        appendSystemMessage('Error: ' + err.message);
        setStreaming(false);
      }
    });
  }

  function handleAction(actionId) {
    if (isStreaming) return;
    if (!cachedSettings) return;

    var providerKey = cachedSettings.providers &&
      cachedSettings.providers[cachedSettings.provider] &&
      cachedSettings.providers[cachedSettings.provider].apiKey;
    if (!providerKey && cachedSettings.provider !== 'ollama') {
      openSettingsModal();
      return;
    }

    // Story generation opens the wizard instead of chat
    if (actionId === 'generate_story') {
      openWizard();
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
      showWordCountInput(actionId, function (target, currentCount) {
        if (target) {
          prompt += '\n\nTarget approximately ' + target + ' words. Current word count: ' + currentCount + '.';
        }
        executeActionWithPrompt(actionId, prompt);
      });
      return;
    }

    executeActionWithPrompt(actionId, prompt);
  }

  function executeActionWithPrompt(actionId, prompt) {
    // Show action label in chat
    var action = window.ai.PREDEFINED_ACTIONS[actionId];
    appendMessage('user', action ? action.icon + ' ' + action.label : prompt);

    setStreaming(true);
    var msgEl = appendMessage('assistant', '', true);

    // Use sendChat with the resolved+modified prompt (not executeAction,
    // which would re-resolve and lose the word count suffix)
    window.ai.sendChat(currentStoryName, prompt, cachedSettings, cachedBible, {
      onChunk: function (chunk) {
        if (chunk.type === 'text') updateStreamingMessage(msgEl, chunk.content);
      },
      onDone: function (result) {
        finalizeStreamingMessage(msgEl, result.text);
        setStreaming(false);
        // After continuity check, store result and show fix button
        if (actionId === 'check_continuity') {
          // Only store if issues were found (not "no issues" responses)
          var lower = result.text.toLowerCase();
          if (lower.indexOf('no continuity issues') === -1 && lower.indexOf('no issues found') === -1) {
            window.ai.setContinuityResult(currentStoryName, result.text);
          }
          renderActions();
        }
        // After fix continuity, clear the flag and refresh actions
        if (actionId === 'fix_continuity') {
          window.ai.clearContinuityResult(currentStoryName);
          renderActions();
        }
      },
      onError: function (err) {
        finalizeStreamingMessage(msgEl, '');
        appendSystemMessage('Error: ' + err.message);
        setStreaming(false);
      }
    });
  }

  // ── Chat Messages ────────────────────────────────────────

  function appendMessage(role, content, isStream) {
    if (!dom.chatMessages) return null;
    var div = document.createElement('div');
    div.className = 'ai-msg ai-msg-' + role;
    if (isStream) div.classList.add('ai-msg-streaming');

    var avatar = document.createElement('div');
    avatar.className = 'ai-msg-avatar';
    avatar.textContent = role === 'assistant' ? 'AI' : 'You';

    var body = document.createElement('div');
    body.className = 'ai-msg-body';

    var contentEl = document.createElement('div');
    contentEl.className = 'ai-msg-content';
    if (content) contentEl.textContent = content;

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
    var contentEl = el.querySelector('.ai-msg-content');
    if (contentEl) contentEl.textContent += textDelta;
    scrollChatToBottom();
  }

  function finalizeStreamingMessage(el, fullText) {
    if (!el) return;
    el.classList.remove('ai-msg-streaming');
    if (!fullText) return;

    // Extract ink code from the response
    var inkCode = extractInkCode(fullText);

    var actionsDiv = document.createElement('div');
    actionsDiv.className = 'ai-msg-actions';
    var hasButtons = false;

    // Apply to selected knot (single knot responses) — with diff preview
    var selectedKnot = window.editor && window.editor.state && window.editor.state.selectedKnot;
    if (selectedKnot && inkCode) {
      var applyBtn = document.createElement('button');
      applyBtn.className = 'ai-msg-action-btn';
      applyBtn.textContent = 'Apply to ' + selectedKnot;
      applyBtn.addEventListener('click', function (e) {
        // Shift+click bypasses diff preview (power user shortcut)
        if (e.shiftKey) {
          applyToKnot(selectedKnot, inkCode);
          applyBtn.textContent = 'Applied!';
          applyBtn.disabled = true;
          return;
        }
        // Show diff preview
        var oldSource = window.editor.getKnotSource(selectedKnot) || '';
        var newInk = inkCode.replace(/^===\s*\w+\s*===\s*\n?/, '');
        var newSource = '=== ' + selectedKnot + ' ===\n' + newInk;
        showDiffModal(selectedKnot, oldSource, newSource, function () {
          applyToKnot(selectedKnot, inkCode);
          applyBtn.textContent = 'Applied!';
          applyBtn.disabled = true;
        });
      });
      actionsDiv.appendChild(applyBtn);
      hasButtons = true;
    }

    // Multi-knot responses: decide between Update/Insert based on whether knots exist
    if (inkCode && /===\s*\w+\s*===/m.test(inkCode)) {
      var parsed = parseKnotsFromSource(inkCode);
      var existingKnots = window.editor && window.editor.state && window.editor.state.parsedData
        ? window.editor.state.parsedData.knots : {};
      var hasExisting = parsed.some(function (k) { return !!existingKnots[k.name]; });
      var hasNew = parsed.some(function (k) { return !existingKnots[k.name]; });

      // "Update existing knots" — replaces knots that already exist in the story
      if (hasExisting) {
        var updateBtn = document.createElement('button');
        updateBtn.className = 'ai-msg-action-btn';
        updateBtn.textContent = 'Update existing knots';
        updateBtn.addEventListener('click', function () {
          if (parsed.length >= 2) {
            // Filter to only existing knots for the partial apply modal
            showPartialApplyModal(parsed, function (selectedSource) {
              replaceExistingKnots(selectedSource);
              updateBtn.textContent = 'Updated!';
              updateBtn.disabled = true;
            });
          } else {
            replaceExistingKnots(inkCode);
            updateBtn.textContent = 'Updated!';
            updateBtn.disabled = true;
          }
        });
        actionsDiv.appendChild(updateBtn);
        hasButtons = true;
      }

      // "Insert as new knots" — only for knots that don't exist yet
      if (hasNew) {
        var newOnly = parsed.filter(function (k) { return !existingKnots[k.name]; });
        var newSource = newOnly.map(function (k) { return k.source; }).join('\n\n');
        var insertBtn = document.createElement('button');
        insertBtn.className = 'ai-msg-action-btn';
        insertBtn.textContent = 'Insert ' + newOnly.length + ' new knot' + (newOnly.length !== 1 ? 's' : '');
        insertBtn.addEventListener('click', function () {
          insertAsNewKnots(newSource);
          insertBtn.textContent = 'Inserted!';
          insertBtn.disabled = true;
        });
        actionsDiv.appendChild(insertBtn);
        hasButtons = true;
      }
    }

    // Replace entire story (when response has many knots including start)
    if (inkCode && /===\s*start\s*===/m.test(inkCode)) {
      var cleanedSource = postProcessInk(inkCode);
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
        replaceBtn.textContent = 'Loaded!';
        replaceBtn.disabled = true;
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

    if (hasButtons) {
      var body = el.querySelector('.ai-msg-body');
      if (body) body.appendChild(actionsDiv);
    }
  }

  function extractInkCode(text) {
    if (!text) return null;
    // Try fenced code block (with or without "ink" language tag)
    var fenceMatch = text.match(/```(?:ink|INK)?\s*\n?([\s\S]*?)```/);
    if (fenceMatch && fenceMatch[1].trim()) return fenceMatch[1].trim();

    // Fallback: extract everything from first === header onward
    // Include any VAR declarations that appear before the first header
    var lines = text.split('\n');
    var inkLines = [];
    var inInk = false;
    var varLines = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (!inInk && /^\s*VAR\s+/.test(line)) {
        varLines.push(line);
      }
      if (/===\s*\w+\s*===/.test(line)) inInk = true;
      if (inInk) inkLines.push(line);
    }
    if (inkLines.length > 0) {
      var result = varLines.length > 0 ? varLines.join('\n') + '\n\n' + inkLines.join('\n') : inkLines.join('\n');
      return result.trim();
    }

    // Last resort: check for choice syntax (* [...] ->)
    if (/\*\s*\[.*\]\s*->/.test(text)) return text.trim();

    return null;
  }

  // ── Post-process AI-generated Ink ────────────────────────

  function postProcessInk(source) {
    // Normalize smart/curly quotes to straight quotes
    source = source.replace(/[\u201C\u201D\u201E\u201F\u2033\u2036]/g, '"');
    source = source.replace(/[\u2018\u2019\u201A\u201B\u2032\u2035]/g, "'");
    // Normalize em/en dashes to regular dashes
    source = source.replace(/[\u2013\u2014]/g, '--');

    // Remove any BOM or zero-width characters
    source = source.replace(/[\uFEFF\u200B\u200C\u200D]/g, '');

    // Ensure -> start divert at top of file if story starts with === start ===
    // inkjs requires an explicit divert to enter the first knot; without it
    // the root content is empty and the story ends immediately
    var trimmed = source.replace(/^\s+/, '');
    if (/^===\s*start\s*===/.test(trimmed) && !/^->/.test(trimmed)) {
      source = '-> start\n\n' + source;
    }

    // Ensure blank line before each === header (except the first)
    source = source.replace(/([^\n])\n(===\s*\w+\s*===)/g, '$1\n\n$2');

    // Ensure blank line before first choice in a block
    // (prose immediately followed by * choice can confuse inkjs)
    source = source.replace(/([^\n\*\+])\n(\*\s*\[)/g, '$1\n\n$2');
    source = source.replace(/([^\n\*\+])\n(\+\s*\[)/g, '$1\n\n$2');

    var lines = source.split('\n');
    var result = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];

      // Fix: missing spaces in === header=== or ===header ===
      // Normalize to === knot_name ===
      var badHeader = line.match(/^(===)\s*(\w+)\s*(===)\s*$/);
      if (badHeader) {
        line = '=== ' + badHeader[2] + ' ===';
      }

      // Fix: === header === concatenated with content on same line
      // e.g., "=== knot ===# TYPE: plot" or "=== knot ===The story begins"
      var headerMatch = line.match(/^(===\s*\w+\s*===)\s*(.+)$/);
      if (headerMatch) {
        result.push(headerMatch[1]);
        result.push(headerMatch[2]);
        continue;
      }

      // Fix: # TYPE: tag concatenated with prose
      // e.g., "# TYPE: plotKael equips the weapon"
      var typeMatch = line.match(/^(#\s*TYPE:\s*\w+)\s*([A-Z].+)$/);
      if (typeMatch) {
        result.push(typeMatch[1]);
        result.push('');
        result.push(typeMatch[2]);
        continue;
      }

      // Fix: # CHARACTER: tag concatenated with prose
      var charMatch = line.match(/^(#\s*CHARACTER:\s*[^\n]+?)\s{2,}(.+)$/);
      if (charMatch) {
        result.push(charMatch[1]);
        result.push(charMatch[2]);
        continue;
      }

      // Remove: hallucinated { echo: "..." } blocks (not valid Ink)
      if (/^\s*\{\s*echo\s*:/.test(line)) continue;

      // Remove: hallucinated { narrator: "..." } blocks
      if (/^\s*\{\s*narrator\s*:/.test(line)) continue;

      // Remove: hallucinated { sfx: "..." } or { sound: "..." } blocks
      if (/^\s*\{\s*(?:sfx|sound|music|ambient)\s*:/.test(line)) continue;

      result.push(line);
    }
    return result.join('\n');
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

      // Load
      var loadBtn = document.getElementById('ai-source-load');
      if (loadBtn) loadBtn.addEventListener('click', function () {
        var ta = document.getElementById('ai-source-textarea');
        if (ta && window.editor) {
          var src = postProcessInk(ta.value);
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
    if (textarea) textarea.value = postProcessInk(inkCode);
    modal.hidden = false;
  }

  // ── Decision Log / History Viewer ─────────────────────────

  function openHistoryViewer() {
    var modal = document.getElementById('ai-history-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'ai-history-modal';
      modal.className = 'node-editor-modal';
      modal.innerHTML =
        '<div class="node-editor-backdrop"></div>' +
        '<div class="node-editor-dialog" style="max-width:500px">' +
          '<div class="node-editor-header">' +
            '<h3>AI History</h3>' +
            '<button class="btn btn-icon node-editor-close" id="ai-history-close">&times;</button>' +
          '</div>' +
          '<div class="node-editor-body" id="ai-history-body" style="padding:0;max-height:400px;overflow-y:auto">' +
            '<p style="padding:16px;color:var(--text-muted);font-size:12px">Loading...</p>' +
          '</div>' +
          '<div class="node-editor-footer" style="padding:12px 16px;display:flex;gap:8px;justify-content:flex-end;border-top:1px solid var(--border)">' +
            '<button class="btn btn-secondary" id="ai-history-close2">Close</button>' +
          '</div>' +
        '</div>';
      document.body.appendChild(modal);

      var close1 = document.getElementById('ai-history-close');
      var close2 = document.getElementById('ai-history-close2');
      var backdrop = modal.querySelector('.node-editor-backdrop');
      function hide() { modal.hidden = true; }
      if (close1) close1.addEventListener('click', hide);
      if (close2) close2.addEventListener('click', hide);
      if (backdrop) backdrop.addEventListener('click', hide);
    }

    modal.hidden = false;
    var body = document.getElementById('ai-history-body');
    if (!body) return;
    body.innerHTML = '<p style="padding:16px;color:var(--text-muted);font-size:12px">Loading...</p>';

    window.aiStore.getDecisionLog(currentStoryName).then(function (entries) {
      if (entries.length === 0) {
        body.innerHTML = '<p style="padding:16px;color:var(--text-muted);font-size:12px;text-align:center">No AI actions logged yet for this story.</p>';
        return;
      }
      // Show newest first
      entries.sort(function (a, b) { return (b.timestamp || 0) - (a.timestamp || 0); });
      var html = '';
      for (var i = 0; i < entries.length; i++) {
        var e = entries[i];
        var date = new Date(e.timestamp || 0);
        var timeStr = date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        html += '<div class="ai-log-item">' +
          '<div class="ai-log-time">' + escapeHtml(timeStr) + '</div>' +
          '<div class="ai-log-summary">' + escapeHtml(e.summary || e.action || 'Unknown action') + '</div>' +
          '</div>';
      }
      body.innerHTML = html;
    }).catch(function () {
      body.innerHTML = '<p style="padding:16px;color:var(--text-muted);font-size:12px">Failed to load history.</p>';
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

    // Render diff
    var diff = computeLineDiff(oldSource, newSource);
    var pre = document.getElementById('ai-diff-content');
    if (pre) {
      pre.innerHTML = '';
      for (var i = 0; i < diff.length; i++) {
        var line = document.createElement('div');
        line.className = 'ai-diff-line ai-diff-' + diff[i].type;
        var prefix = diff[i].type === 'add' ? '+ ' : diff[i].type === 'remove' ? '- ' : '  ';
        line.textContent = prefix + diff[i].line;
        pre.appendChild(line);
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

  function parseKnotsFromSource(inkSource) {
    var lines = inkSource.split('\n');
    var knots = [];
    var current = null;

    for (var i = 0; i < lines.length; i++) {
      var match = lines[i].match(/^===\s*(\w+)\s*===\s*$/);
      if (match) {
        if (current) knots.push(current);
        current = { name: match[1], lines: [lines[i]] };
      } else if (current) {
        current.lines.push(lines[i]);
      }
    }
    if (current) knots.push(current);

    return knots.map(function (k) {
      return { name: k.name, source: k.lines.join('\n') };
    });
  }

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
    var editor = window.editor;
    var currentCount = 0;
    if (editor && editor.state && editor.state.parsedData && editor.state.selectedKnot) {
      var knot = editor.state.parsedData.knots[editor.state.selectedKnot];
      if (knot) currentCount = window.TSCore.countKnotWords(knot);
    }

    var banner = document.createElement('div');
    banner.className = 'ai-word-count-input';
    banner.innerHTML =
      '<span>Word target (current: ' + currentCount + '):</span>' +
      '<input type="number" class="form-input form-input-sm" id="ai-wc-target" placeholder="optional" style="width:80px">' +
      '<button class="btn btn-sm btn-accent" id="ai-wc-go">Go</button>' +
      '<button class="btn btn-sm btn-secondary" id="ai-wc-skip">Skip</button>';

    var inputBar = dom.aiPanel && dom.aiPanel.querySelector('.ai-input-bar');
    if (inputBar) inputBar.parentNode.insertBefore(banner, inputBar);

    banner.querySelector('#ai-wc-go').addEventListener('click', function () {
      var target = parseInt(banner.querySelector('#ai-wc-target').value, 10);
      banner.remove();
      callback(target || null, currentCount);
    });
    banner.querySelector('#ai-wc-skip').addEventListener('click', function () {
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

    // Undo checkpoint
    if (editor.pushUndo) editor.pushUndo('AI: apply to ' + knotName);

    // Split multi-knot response: apply only the first knot, insert extras separately
    var parsed = parseKnotsFromSource(inkSource);
    var firstKnotSource;
    var extraKnots = '';

    if (parsed.length > 1) {
      // First knot is the one being applied (may or may not match knotName)
      firstKnotSource = parsed[0].source;
      // Remaining knots are new targets — insert them separately
      extraKnots = parsed.slice(1).map(function (k) { return k.source; }).join('\n\n');
    } else {
      firstKnotSource = inkSource;
    }

    // Strip the === header if present (we keep the existing one)
    var source = firstKnotSource.replace(/^===\s*\w+\s*===\s*\n?/, '');
    knot.rawSource = '=== ' + knotName + ' ===\n' + source;
    knot._modified = true;

    // Append extra knots (new targets) to raw source
    if (extraKnots) {
      var processed = postProcessInk(extraKnots);
      editor.state.rawSource += '\n\n' + processed;
    }

    if (editor.reprocessAfterEdit) editor.reprocessAfterEdit(knotName);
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

    var parsed = parseKnotsFromSource(inkSource);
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
        var processed = postProcessInk(parsed[i].source);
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

    if (editor.pushUndo) editor.pushUndo('AI: insert new knots');

    // Append to raw source (post-process first)
    var processed = postProcessInk(inkSource);
    editor.state.rawSource += '\n\n' + processed;

    if (editor.reprocessAfterEdit) editor.reprocessAfterEdit();
    if (editor.showToast) editor.showToast('Inserted new knots from AI');

    // Log
    var knotCount = (processed.match(/^===\s*\w+\s*===/gm) || []).length;
    if (window.aiStore) {
      window.aiStore.addDecisionLog({
        storyName: currentStoryName,
        type: 'insert',
        summary: 'Inserted ' + knotCount + ' new knot(s) from AI'
      }).catch(function () {});
    }
  }

  // ── Send User Message ────────────────────────────────────

  function sendUserMessage() {
    if (isStreaming || !dom.aiInput) return;
    var text = dom.aiInput.value.trim();
    if (!text) return;
    dom.aiInput.value = '';

    if (!cachedSettings) return;
    var providerKey = cachedSettings.providers &&
      cachedSettings.providers[cachedSettings.provider] &&
      cachedSettings.providers[cachedSettings.provider].apiKey;
    if (!providerKey && cachedSettings.provider !== 'ollama') {
      openSettingsModal();
      return;
    }

    appendMessage('user', text);
    setStreaming(true);
    var msgEl = appendMessage('assistant', '', true);

    window.ai.sendChat(currentStoryName, text, cachedSettings, cachedBible, {
      onChunk: function (chunk) {
        if (chunk.type === 'text') updateStreamingMessage(msgEl, chunk.content);
      },
      onDone: function (result) {
        finalizeStreamingMessage(msgEl, result.text);
        setStreaming(false);
      },
      onError: function (err) {
        finalizeStreamingMessage(msgEl, '');
        appendSystemMessage('Error: ' + err.message);
        setStreaming(false);
      }
    });
  }

  function setStreaming(val) {
    isStreaming = val;
    if (dom.sendBtn) dom.sendBtn.hidden = val;
    if (dom.stopBtn) dom.stopBtn.hidden = !val;
  }

  // ── Settings Modal ───────────────────────────────────────

  function openSettingsModal() {
    if (!dom.settingsModal || !cachedSettings) return;
    dom.settingsModal.hidden = false;

    // Populate fields — set provider and load its key directly (skip onProviderChange
    // which would save the empty input field over the stored key)
    var provider = cachedSettings.provider || 'anthropic';
    if (dom.settingsProvider) dom.settingsProvider.value = provider;
    var providerConfig = cachedSettings.providers[provider] || {};
    if (dom.settingsApiKey) dom.settingsApiKey.value = providerConfig.apiKey || '';
    if (dom.settingsBaseUrlGroup) dom.settingsBaseUrlGroup.style.display = provider === 'ollama' ? '' : 'none';
    if (dom.settingsBaseUrl) dom.settingsBaseUrl.value = (providerConfig.baseUrl || 'http://localhost:11434');
    populateModelList(provider);

    if (dom.settingsTemperature) {
      dom.settingsTemperature.value = cachedSettings.temperature;
      if (dom.settingsTempValue) dom.settingsTempValue.textContent = cachedSettings.temperature;
    }
    if (dom.settingsCustomPrompt) dom.settingsCustomPrompt.value = cachedSettings.customSystemPrompt || '';
    if (dom.settingsMaxTokens) dom.settingsMaxTokens.value = cachedSettings.maxTokens || 4096;
    if (dom.settingsTone) dom.settingsTone.value = cachedSettings.tonePreset || '';
    if (dom.settingsContextDepth) {
      dom.settingsContextDepth.value = cachedSettings.contextDepth || 2;
      if (dom.settingsContextDepthValue) dom.settingsContextDepthValue.textContent = cachedSettings.contextDepth || 2;
    }

    // Render custom actions
    renderCustomActionsEditor();
  }

  function onProviderChange() {
    if (!dom.settingsProvider || !cachedSettings) return;

    // Save the current provider's key before switching
    var prevProvider = cachedSettings.provider || 'anthropic';
    if (dom.settingsApiKey && cachedSettings.providers[prevProvider]) {
      cachedSettings.providers[prevProvider].apiKey = dom.settingsApiKey.value.trim();
    }
    if (prevProvider === 'ollama' && dom.settingsBaseUrl && cachedSettings.providers[prevProvider]) {
      cachedSettings.providers[prevProvider].baseUrl = dom.settingsBaseUrl.value.trim();
    }

    var provider = dom.settingsProvider.value;
    cachedSettings.provider = provider;
    var providerConfig = cachedSettings.providers[provider] || {};

    // Update API key field
    if (dom.settingsApiKey) dom.settingsApiKey.value = providerConfig.apiKey || '';

    // Show/hide base URL (Ollama only)
    if (dom.settingsBaseUrlGroup) {
      dom.settingsBaseUrlGroup.style.display = provider === 'ollama' ? '' : 'none';
    }
    if (dom.settingsBaseUrl) dom.settingsBaseUrl.value = providerConfig.baseUrl || 'http://localhost:11434';

    // Update model list
    populateModelList(provider);
  }

  function populateModelList(provider) {
    if (!dom.settingsModel) return;
    var models = window.aiProviders.PROVIDER_MODELS[provider] || [];
    var currentModel = cachedSettings ? cachedSettings.model : '';
    dom.settingsModel.innerHTML = '';
    for (var i = 0; i < models.length; i++) {
      var opt = document.createElement('option');
      opt.value = models[i];
      opt.textContent = models[i];
      if (models[i] === currentModel) opt.selected = true;
      dom.settingsModel.appendChild(opt);
    }
    // If current model not in list, add it
    if (currentModel && models.indexOf(currentModel) === -1) {
      var opt = document.createElement('option');
      opt.value = currentModel;
      opt.textContent = currentModel + ' (current)';
      opt.selected = true;
      dom.settingsModel.insertBefore(opt, dom.settingsModel.firstChild);
    }
  }

  function fetchOllamaModels() {
    var baseUrl = dom.settingsBaseUrl ? dom.settingsBaseUrl.value : 'http://localhost:11434';
    if (dom.settingsFetchModels) dom.settingsFetchModels.textContent = 'Fetching...';
    window.aiProviders.listOllamaModels(baseUrl).then(function (models) {
      window.aiProviders.PROVIDER_MODELS.ollama = models;
      populateModelList('ollama');
      if (dom.settingsFetchModels) dom.settingsFetchModels.textContent = 'Fetch Models';
    }).catch(function (err) {
      if (dom.settingsFetchModels) dom.settingsFetchModels.textContent = 'Fetch Models';
      alert('Could not reach Ollama at ' + baseUrl + ': ' + err.message);
    });
  }

  // ── Custom Actions Editor ─────────────────────────────────

  function renderCustomActionsEditor() {
    var list = document.getElementById('ai-custom-actions-list');
    if (!list) return;
    list.innerHTML = '';
    var actions = (cachedSettings && cachedSettings.customActions) || [];
    for (var i = 0; i < actions.length; i++) {
      list.appendChild(createCustomActionRow(actions[i], i));
    }
  }

  function createCustomActionRow(action, idx) {
    var row = document.createElement('div');
    row.className = 'ai-custom-action-row';
    row.setAttribute('data-idx', idx);
    row.innerHTML =
      '<input type="text" class="form-input form-input-sm ai-ca-name" placeholder="Action name" value="' + escapeHtml(action.name || '') + '">' +
      '<textarea class="form-input form-input-sm ai-ca-prompt" rows="2" placeholder="Prompt template... use {knotName} and {knotSource}">' + escapeHtml(action.prompt || '') + '</textarea>' +
      '<button class="btn btn-icon ai-ca-remove" title="Remove">&times;</button>';
    row.querySelector('.ai-ca-remove').addEventListener('click', function () {
      row.remove();
    });
    return row;
  }

  function readCustomActionsFromEditor() {
    var list = document.getElementById('ai-custom-actions-list');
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

  function bindCustomActionAdd() {
    var btn = document.getElementById('ai-add-custom-action');
    if (btn) btn.addEventListener('click', function () {
      var list = document.getElementById('ai-custom-actions-list');
      if (list) {
        var idx = list.children.length;
        list.appendChild(createCustomActionRow({ name: '', prompt: '' }, idx));
      }
    });
  }

  function saveSettings() {
    if (!cachedSettings) return;
    var provider = dom.settingsProvider ? dom.settingsProvider.value : cachedSettings.provider;

    // Save API key for current provider
    if (!cachedSettings.providers[provider]) cachedSettings.providers[provider] = {};
    if (dom.settingsApiKey) cachedSettings.providers[provider].apiKey = dom.settingsApiKey.value.trim();
    if (provider === 'ollama' && dom.settingsBaseUrl) {
      cachedSettings.providers[provider].baseUrl = dom.settingsBaseUrl.value.trim();
    }

    cachedSettings.provider = provider;
    cachedSettings.model = dom.settingsModel ? dom.settingsModel.value : cachedSettings.model;
    cachedSettings.temperature = dom.settingsTemperature ? parseFloat(dom.settingsTemperature.value) : 0.7;
    cachedSettings.customSystemPrompt = dom.settingsCustomPrompt ? dom.settingsCustomPrompt.value : '';
    cachedSettings.maxTokens = dom.settingsMaxTokens ? parseInt(dom.settingsMaxTokens.value, 10) : 4096;
    cachedSettings.customActions = readCustomActionsFromEditor();
    cachedSettings.tonePreset = dom.settingsTone ? dom.settingsTone.value : '';
    cachedSettings.contextDepth = dom.settingsContextDepth ? parseInt(dom.settingsContextDepth.value, 10) : 2;

    window.aiStore.saveSettings(cachedSettings).then(function () {
      dom.settingsModal.hidden = true;
      updateEmptyState();
      if (window.editor && window.editor.showToast) window.editor.showToast('AI settings saved');
    }).catch(function (err) {
      alert('Failed to save: ' + err.message);
    });
  }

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

    var prompt = buildOutlinePrompt();
    var systemPrompt = window.ai.buildSystemPrompt(cachedSettings);

    var providerName = cachedSettings.provider || 'anthropic';
    var providerConfig = cachedSettings.providers[providerName] || {};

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
        if (chunk.type === 'text') dom.wizOutlineText.value += chunk.content;
      },
      function onDone(result) {
        wizardState.outline = dom.wizOutlineText.value;
        if (dom.wizOutlineStatus) dom.wizOutlineStatus.hidden = true;
        if (dom.wizGenerate) dom.wizGenerate.disabled = false;
      },
      function onError(err) {
        if (dom.wizOutlineStatus) dom.wizOutlineStatus.hidden = true;
        if (dom.wizGenerate) dom.wizGenerate.disabled = false;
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

    var prompt = buildGenerationPrompt(outline);
    var systemPrompt = window.ai.buildSystemPrompt(cachedSettings);

    var providerName = cachedSettings.provider || 'anthropic';
    var providerConfig = cachedSettings.providers[providerName] || {};
    var fullSource = '';

    window.aiProviders.stream(
      {
        provider: providerName,
        apiKey: providerConfig.apiKey,
        baseUrl: providerConfig.baseUrl,
        model: cachedSettings.model,
        system: systemPrompt,
        messages: [{ role: 'user', content: prompt }],
        temperature: cachedSettings.temperature,
        maxTokens: Math.max(cachedSettings.maxTokens, 8192) // stories need more tokens
      },
      function onChunk(chunk) {
        if (chunk.type === 'text') {
          fullSource += chunk.content;
          if (dom.wizStatusText) {
            var knotCount = (fullSource.match(/^===\s*\w+\s*===/gm) || []).length;
            dom.wizStatusText.textContent = 'Generating... (' + knotCount + ' scenes written)';
          }
        }
      },
      function onDone(result) {
        // Extract just the Ink code from the response
        var inkSource = extractInkFromResponse(result.text);
        if (!inkSource) {
          if (dom.wizOutlineStatus) dom.wizOutlineStatus.hidden = true;
          if (dom.wizGenerate) dom.wizGenerate.disabled = false;
          alert('Failed to extract valid Ink source from the response.');
          return;
        }

        // Post-process to fix common AI formatting issues
        inkSource = postProcessInk(inkSource);

        // Load into editor
        dom.wizardModal.hidden = true;
        if (window.editor && window.editor.state) {
          window.editor.state.fileName = 'generated-story.ink';
          window.editor.processSource(inkSource);
          if (window.editor.showToast) window.editor.showToast('Story generated! ' + (inkSource.match(/^===\s*\w+\s*===/gm) || []).length + ' scenes created.');
        }

        // Log generation
        var sceneCount = (inkSource.match(/^===\s*\w+\s*===/gm) || []).length;
        if (window.aiStore) {
          window.aiStore.addDecisionLog({
            storyName: 'generated-story.ink',
            type: 'generate',
            summary: 'Generated full story with ' + sceneCount + ' scenes via wizard'
          }).catch(function () {});
        }

        // Auto-extract story bible for the new story
        if (window.aiPanel && window.aiPanel.onStoryLoaded) window.aiPanel.onStoryLoaded();
      },
      function onError(err) {
        if (dom.wizOutlineStatus) dom.wizOutlineStatus.hidden = true;
        if (dom.wizGenerate) dom.wizGenerate.disabled = false;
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

  // ── Story Bible Modal ────────────────────────────────────

  function openBibleModal() {
    if (!dom.bibleModal) return;
    dom.bibleModal.hidden = false;

    // Populate fields
    var bible = cachedBible || {};
    var fields = ['characters', 'setting', 'tone', 'plotPoints', 'conventions', 'custom'];
    for (var i = 0; i < fields.length; i++) {
      var el = document.getElementById('ai-bible-' + fields[i].toLowerCase().replace('p', 'p'));
      // Map camelCase to element IDs
      var elId = 'ai-bible-' + fields[i].replace(/([A-Z])/g, '-$1').toLowerCase();
      el = document.getElementById(elId);
      if (el) el.value = bible[fields[i]] || '';
    }
  }

  function autoExtractBible() {
    var bible = window.ai.autoExtractStoryBible(currentStoryName);
    var fields = ['characters', 'setting', 'tone', 'plotPoints', 'conventions', 'custom'];
    for (var i = 0; i < fields.length; i++) {
      var elId = 'ai-bible-' + fields[i].replace(/([A-Z])/g, '-$1').toLowerCase();
      var el = document.getElementById(elId);
      if (el && bible[fields[i]]) el.value = bible[fields[i]];
    }
  }

  function saveBible() {
    var bible = { storyName: currentStoryName };
    var fields = ['characters', 'setting', 'tone', 'plotPoints', 'conventions', 'custom'];
    for (var i = 0; i < fields.length; i++) {
      var elId = 'ai-bible-' + fields[i].replace(/([A-Z])/g, '-$1').toLowerCase();
      var el = document.getElementById(elId);
      bible[fields[i]] = el ? el.value : '';
    }
    cachedBible = bible;
    window.aiStore.saveStoryBible(currentStoryName, bible).then(function () {
      dom.bibleModal.hidden = true;
      if (window.editor && window.editor.showToast) window.editor.showToast('Story bible saved');
    }).catch(function (err) {
      alert('Failed to save: ' + err.message);
    });
  }

  // ── Story Load Handler ───────────────────────────────────

  function onStoryLoaded() {
    var editor = window.editor;
    if (!editor || !editor.state) return;
    currentStoryName = editor.state.fileName || 'untitled';

    // Load conversation
    window.ai.loadConversation(currentStoryName).then(function () {
      renderConversationHistory();
    });

    // Load or auto-create story bible
    window.aiStore.getStoryBible(currentStoryName).then(function (bible) {
      if (bible && (bible.characters || bible.setting || bible.tone)) {
        cachedBible = bible;
      } else {
        cachedBible = window.ai.autoExtractStoryBible(currentStoryName);
        window.aiStore.saveStoryBible(currentStoryName, cachedBible).catch(function () {});
      }
    });

    renderActions();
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
    if (!cachedSettings) { openSettingsModal(); return; }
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

    window.ai.sendChat(currentStoryName, prompt, cachedSettings, cachedBible, {
      onChunk: function (chunk) {
        if (chunk.type === 'text') updateStreamingMessage(msgEl, chunk.content);
      },
      onDone: function (result) {
        finalizeStreamingMessage(msgEl, result.text);
        setStreaming(false);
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
    if (!cachedSettings) { openSettingsModal(); return; }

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
    renderActions: renderActions,
    fixIssue: fixIssue,
    triggerAction: triggerAction
  };

  console.log('[TellStory] ai-panel.js loaded');
})();
