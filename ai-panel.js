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
    if (!dom.tabAi) return;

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
  }

  function cacheDom() {
    dom.tabAi = document.getElementById('tab-ai');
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

    // Bible modal
    dom.bibleModal = document.getElementById('ai-bible-modal');
  }

  function bindEvents() {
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

    // Fetch Ollama models
    if (dom.settingsFetchModels) dom.settingsFetchModels.addEventListener('click', fetchOllamaModels);

    // Bible modal
    if (dom.bibleBtn) dom.bibleBtn.addEventListener('click', openBibleModal);
    bindModalClose('ai-bible-modal', 'ai-bible-close', 'ai-bible-cancel');
    var bibleSave = document.getElementById('ai-bible-save');
    if (bibleSave) bibleSave.addEventListener('click', saveBible);
    var bibleAuto = document.getElementById('ai-bible-auto');
    if (bibleAuto) bibleAuto.addEventListener('click', autoExtractBible);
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
    dom.actionsGrid.innerHTML = html;

    // Bind clicks
    dom.actionsGrid.querySelectorAll('.ai-action-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var actionId = btn.getAttribute('data-action');
        handleAction(actionId);
      });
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

    var prompt = window.ai.resolveActionPrompt(actionId);
    if (!prompt) {
      var action = window.ai.PREDEFINED_ACTIONS[actionId];
      if (action && action.requiresKnot) {
        appendSystemMessage('Select a scene in the graph first to use "' + action.label + '".');
      }
      return;
    }

    // Show action label in chat
    var action = window.ai.PREDEFINED_ACTIONS[actionId];
    appendMessage('user', action ? action.icon + ' ' + action.label : prompt);

    setStreaming(true);
    var msgEl = appendMessage('assistant', '', true);

    window.ai.executeAction(actionId, currentStoryName, cachedSettings, cachedBible, {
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

    // Detect Ink code blocks in the response
    var hasInk = /```ink[\s\S]*?```/.test(fullText) || /^===\s*\w+\s*===/.test(fullText);
    if (!hasInk) return;

    var actionsDiv = document.createElement('div');
    actionsDiv.className = 'ai-msg-actions';

    // Extract ink code
    var inkCode = extractInkCode(fullText);

    // Apply to selected knot
    var selectedKnot = window.editor && window.editor.state && window.editor.state.selectedKnot;
    if (selectedKnot && inkCode) {
      var applyBtn = document.createElement('button');
      applyBtn.className = 'ai-msg-action-btn';
      applyBtn.textContent = 'Apply to ' + selectedKnot;
      applyBtn.addEventListener('click', function () {
        applyToKnot(selectedKnot, inkCode);
        applyBtn.textContent = 'Applied!';
        applyBtn.disabled = true;
      });
      actionsDiv.appendChild(applyBtn);
    }

    // Insert as new knots
    if (inkCode && /^===\s*\w+\s*===/m.test(inkCode)) {
      var insertBtn = document.createElement('button');
      insertBtn.className = 'ai-msg-action-btn';
      insertBtn.textContent = 'Insert as new knots';
      insertBtn.addEventListener('click', function () {
        insertAsNewKnots(inkCode);
        insertBtn.textContent = 'Inserted!';
        insertBtn.disabled = true;
      });
      actionsDiv.appendChild(insertBtn);
    }

    // Copy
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

    var body = el.querySelector('.ai-msg-body');
    if (body) body.appendChild(actionsDiv);
  }

  function extractInkCode(text) {
    // Try fenced code block first
    var match = text.match(/```(?:ink)?\s*\n([\s\S]*?)```/);
    if (match) return match[1].trim();
    // Fallback: look for === headers
    var lines = text.split('\n');
    var inkLines = [];
    var inInk = false;
    for (var i = 0; i < lines.length; i++) {
      if (/^===\s*\w+\s*===/.test(lines[i])) inInk = true;
      if (inInk) inkLines.push(lines[i]);
    }
    return inkLines.length > 0 ? inkLines.join('\n').trim() : null;
  }

  // ── Apply / Insert ───────────────────────────────────────

  function applyToKnot(knotName, inkSource) {
    var editor = window.editor;
    if (!editor || !editor.state || !editor.state.parsedData) return;
    var knot = editor.state.parsedData.knots[knotName];
    if (!knot) return;

    // Undo checkpoint
    if (editor.pushUndo) editor.pushUndo('AI: apply to ' + knotName);

    // Strip the === header if present in inkSource (we keep the existing one)
    var source = inkSource.replace(/^===\s*\w+\s*===\s*\n?/, '');
    knot.rawSource = '=== ' + knotName + ' ===\n' + source;
    knot._modified = true;

    if (editor.reprocessAfterEdit) editor.reprocessAfterEdit(knotName);
    if (editor.showToast) editor.showToast('Applied AI changes to ' + knotName);

    // Log action
    if (window.aiStore) {
      window.aiStore.addActionHistory({
        storyName: currentStoryName,
        action: 'apply',
        knotName: knotName,
        afterSource: knot.rawSource
      }).catch(function () {});
    }
  }

  function insertAsNewKnots(inkSource) {
    var editor = window.editor;
    if (!editor || !editor.state) return;

    if (editor.pushUndo) editor.pushUndo('AI: insert new knots');

    // Append to raw source
    editor.state.rawSource += '\n\n' + inkSource;

    if (editor.reprocessAfterEdit) editor.reprocessAfterEdit();
    if (editor.showToast) editor.showToast('Inserted new knots from AI');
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

    // Populate fields
    if (dom.settingsProvider) dom.settingsProvider.value = cachedSettings.provider || 'anthropic';
    onProviderChange(); // updates key, model list, base url visibility

    if (dom.settingsTemperature) {
      dom.settingsTemperature.value = cachedSettings.temperature;
      if (dom.settingsTempValue) dom.settingsTempValue.textContent = cachedSettings.temperature;
    }
    if (dom.settingsCustomPrompt) dom.settingsCustomPrompt.value = cachedSettings.customSystemPrompt || '';
    if (dom.settingsMaxTokens) dom.settingsMaxTokens.value = cachedSettings.maxTokens || 4096;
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

    window.aiStore.saveSettings(cachedSettings).then(function () {
      dom.settingsModal.hidden = true;
      updateEmptyState();
      if (window.editor && window.editor.showToast) window.editor.showToast('AI settings saved');
    }).catch(function (err) {
      alert('Failed to save: ' + err.message);
    });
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

  // ── Public API ───────────────────────────────────────────

  window.aiPanel = {
    init: init,
    onStoryLoaded: onStoryLoaded,
    renderActions: renderActions
  };

  console.log('[TellStory] ai-panel.js loaded');
})();
