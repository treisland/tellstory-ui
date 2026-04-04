/* ============================================================
   TellStory AI — Context Builder, Memory & Action Registry
   Provider-agnostic layer that assembles prompts, manages
   conversation history, story bibles, and action dispatch.
   ============================================================ */
(function () {
  'use strict';

  // ── In-memory conversation cache ─────────────────────────

  var conversations = {}; // storyName -> { messages: [], summary: '' }
  var lastContinuityResult = {}; // storyName -> string (the check output, used by fix prompt)

  function getConversationCache(storyName) {
    if (!conversations[storyName]) {
      conversations[storyName] = { messages: [], summary: '' };
    }
    return conversations[storyName];
  }

  // ── Conversation Memory ──────────────────────────────────

  function addMessage(storyName, role, content) {
    var conv = getConversationCache(storyName);
    conv.messages.push({ role: role, content: content, timestamp: Date.now() });

    // Persist to IndexedDB
    if (window.aiStore) {
      window.aiStore.saveConversation(storyName, {
        messages: conv.messages,
        summary: conv.summary
      }).catch(function () {});
    }

    // Auto-summarize when conversation gets long
    if (conv.messages.length > 20) {
      summarizeConversation(storyName);
    }
  }

  var isSummarizing = false;

  function summarizeConversation(storyName) {
    if (isSummarizing) return;
    var conv = getConversationCache(storyName);
    if (conv.messages.length <= 12) return;

    // Take the oldest 10 messages to summarize
    var toSummarize = conv.messages.slice(0, 10);
    var summaryText = toSummarize.map(function (m) {
      return m.role + ': ' + m.content.substring(0, 200);
    }).join('\n');

    var prompt = 'Summarize this conversation about editing an interactive fiction story. ' +
      'Focus on: decisions made, content generated, user preferences expressed, and key context. ' +
      'Be concise (2-4 sentences).\n\n' + summaryText;

    // Check if we have settings to make an API call
    if (!window.aiProviders || !window.aiStore) {
      // Fallback: just trim without AI summarization
      conv.messages = conv.messages.slice(10);
      conv.summary = (conv.summary ? conv.summary + ' ' : '') +
        'Earlier: discussed ' + toSummarize.length + ' messages about story editing.';
      window.aiStore.saveConversation(storyName, { messages: conv.messages, summary: conv.summary }).catch(function () {});
      return;
    }

    isSummarizing = true;
    window.aiStore.getSettings().then(function (settings) {
      var providerName = settings.provider || 'anthropic';
      var providerConfig = settings.providers[providerName] || {};
      if (!providerConfig.apiKey && providerName !== 'ollama') {
        // No key — fallback to simple trim
        conv.messages = conv.messages.slice(10);
        conv.summary = (conv.summary ? conv.summary + ' ' : '') +
          'Earlier: discussed ' + toSummarize.length + ' messages.';
        isSummarizing = false;
        window.aiStore.saveConversation(storyName, { messages: conv.messages, summary: conv.summary }).catch(function () {});
        return;
      }

      var fullText = '';
      window.aiProviders.stream(
        {
          provider: providerName,
          apiKey: providerConfig.apiKey,
          baseUrl: providerConfig.baseUrl,
          model: settings.model,
          system: 'You are a conversation summarizer. Be concise.',
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.3,
          maxTokens: 300
        },
        function (chunk) { if (chunk.type === 'text') fullText += chunk.content; },
        function () {
          conv.messages = conv.messages.slice(10);
          conv.summary = (conv.summary ? conv.summary + ' | ' : '') + fullText.trim();
          isSummarizing = false;
          window.aiStore.saveConversation(storyName, { messages: conv.messages, summary: conv.summary }).catch(function () {});
        },
        function () {
          // On error, just trim without summary
          conv.messages = conv.messages.slice(10);
          isSummarizing = false;
          window.aiStore.saveConversation(storyName, { messages: conv.messages, summary: conv.summary }).catch(function () {});
        }
      );
    });
  }

  function loadConversation(storyName) {
    if (!window.aiStore) return Promise.resolve();
    return window.aiStore.getConversation(storyName).then(function (data) {
      conversations[storyName] = {
        messages: data.messages || [],
        summary: data.summary || ''
      };
    });
  }

  function clearConversation(storyName) {
    conversations[storyName] = { messages: [], summary: '' };
    if (window.aiStore) {
      window.aiStore.saveConversation(storyName, { messages: [], summary: '' }).catch(function () {});
    }
  }

  function getRecentMessages(storyName, count) {
    var conv = getConversationCache(storyName);
    return conv.messages.slice(-(count || 10));
  }

  // ── Story Bible ──────────────────────────────────────────

  function autoExtractStoryBible(storyName) {
    var editor = window.editor;
    if (!editor || !editor.state || !editor.state.parsedData) {
      return { storyName: storyName, characters: '', setting: '', tone: '', plotPoints: '', conventions: '', custom: '' };
    }
    var st = editor.state;
    var knots = st.parsedData.knots;
    var names = Object.keys(knots);

    // Characters
    var chars = (st.characters || []).map(function (c) {
      var parts = [c.name];
      if (c.role) parts.push('(' + c.role + ')');
      if (c.traits) parts.push('— ' + c.traits);
      return parts.join(' ');
    }).join('\n');

    // Type distribution for tone hints
    var types = {};
    for (var i = 0; i < names.length; i++) {
      var t = knots[names[i]].type || 'plot';
      types[t] = (types[t] || 0) + 1;
    }
    var toneHints = [];
    if (types.decision > 2) toneHints.push('choice-heavy');
    if (types.exploration > 1) toneHints.push('exploratory');
    if (types.ending > 3) toneHints.push('many endings');
    if (types.hub > 1) toneHints.push('hub-based exploration');

    // Plot: list main plot knots
    var plotKnots = names.filter(function (n) {
      return knots[n].type === 'plot' || n === (st.parsedData.startKnot || 'start');
    }).slice(0, 10);

    // Conventions from naming
    var hasSnakeCase = names.some(function (n) { return n.indexOf('_') > -1; });
    var conventions = [];
    if (hasSnakeCase) conventions.push('snake_case knot names');

    return {
      storyName: storyName,
      characters: chars,
      setting: '',
      tone: toneHints.join(', '),
      plotPoints: plotKnots.join(', '),
      conventions: conventions.join(', '),
      custom: ''
    };
  }

  // ── Backward Compat: Prompts (now in ai-prompts.js) ──────

  // ── Moved to ai-prompts.js ─────────────────────────────────
  // PREDEFINED_ACTIONS, resolveActionPrompt, TONE_PRESETS, INK_REFERENCE,
  // getCharacterDialogueSamples, getDynamicActions, suggestActions, and
  // buildSystemPrompt have all moved to ai-prompts.js.
  // Shims are provided in the public API below for backward compatibility.

  function executeAction(actionId, storyName, settings, storyBible, callbacks) {
    var ctx = window.aiContext.buildPromptContext({ storyName: storyName });
    ctx.lastContinuityResult = lastContinuityResult[storyName] || null;

    var prompt = window.aiPrompts.resolvePrompt(actionId, ctx);
    if (!prompt) {
      if (callbacks.onError) callbacks.onError(new Error('Select a scene first to use this action.'));
      return;
    }

    addMessage(storyName, 'user', prompt);

    var systemPrompt = window.aiPrompts.buildSystemPrompt(settings);
    var messages = window.aiContext.buildContextMessages(storyName, prompt, storyBible, settings);
    var tokenEstimate = messages.tokenEstimate || 0;

    var providerName = settings.provider || 'anthropic';
    var providerSettings = settings.providers && settings.providers[providerName] || {};

    window.aiProviders.stream(
      {
        provider: providerName,
        apiKey: providerSettings.apiKey,
        baseUrl: providerSettings.baseUrl,
        model: settings.model,
        system: systemPrompt,
        messages: messages,
        temperature: settings.temperature,
        maxTokens: settings.maxTokens
      },
      callbacks.onChunk,
      function (result) {
        result.tokenEstimate = tokenEstimate;
        addMessage(storyName, 'assistant', result.text);
        if (callbacks.onDone) callbacks.onDone(result);
      },
      callbacks.onError
    );
  }

  function sendChat(storyName, userMessage, settings, storyBible, callbacks) {
    addMessage(storyName, 'user', userMessage);

    var systemPrompt = window.aiPrompts.buildSystemPrompt(settings);
    var messages = window.aiContext.buildContextMessages(storyName, userMessage, storyBible, settings);
    var tokenEstimate = messages.tokenEstimate || 0;

    var providerName = settings.provider || 'anthropic';
    var providerSettings = settings.providers && settings.providers[providerName] || {};

    window.aiProviders.stream(
      {
        provider: providerName,
        apiKey: providerSettings.apiKey,
        baseUrl: providerSettings.baseUrl,
        model: settings.model,
        system: systemPrompt,
        messages: messages,
        temperature: settings.temperature,
        maxTokens: settings.maxTokens
      },
      callbacks.onChunk,
      function (result) {
        result.tokenEstimate = tokenEstimate;
        addMessage(storyName, 'assistant', result.text);
        if (callbacks.onDone) callbacks.onDone(result);
      },
      callbacks.onError
    );
  }


  // ── Public API ───────────────────────────────────────────

  window.ai = {
    // Context (delegates to ai-context.js)
    buildContextMessages: function (s, u, b, st) { return window.aiContext.buildContextMessages(s, u, b, st); },
    getSelectedKnotContext: function (d) { return window.aiContext.getSelectedKnotContext(d); },
    getStoryOverview: function () { return window.aiContext.getStoryOverview(); },
    getVariableContext: function () { return window.aiContext.getVariableContext(); },
    getValidationContext: function () { return window.aiContext.getValidationContext(); },

    // Conversation memory
    addMessage: addMessage,
    getConversationCache: getConversationCache,
    loadConversation: loadConversation,
    clearConversation: clearConversation,
    getRecentMessages: getRecentMessages,

    // Story bible
    autoExtractStoryBible: autoExtractStoryBible,

    // Continuity result tracking
    setContinuityResult: function (storyName, result) { lastContinuityResult[storyName] = result; },
    clearContinuityResult: function (storyName) { delete lastContinuityResult[storyName]; },
    getContinuityResult: function (storyName) { return lastContinuityResult[storyName] || null; },

    // Dispatch (backward compat)
    executeAction: executeAction,
    sendChat: sendChat,

    // Token estimation (delegates to ai-context.js)
    estimateTokens: function (t) { return window.aiContext.estimateTokens(t); },
    getContextLimit: function (m) { return window.aiContext.getContextLimit(m); },
    get MODEL_CONTEXT_LIMITS() { return window.aiContext.MODEL_CONTEXT_LIMITS; },

    // Prompt shims (delegates to ai-prompts.js)
    buildSystemPrompt: function (s) { return window.aiPrompts.buildSystemPrompt(s); },
    getCharacterDialogueSamples: function (n) { return window.aiPrompts.getCharacterDialogueSamples(n); },
    resolveActionPrompt: function (id) {
      var storyName = (window.editor && window.editor.state) ? window.editor.state.fileName : '';
      var ctx = window.aiContext.buildPromptContext({ storyName: storyName });
      return window.aiPrompts.resolvePrompt(id, ctx);
    },
    suggestActions: function () { return window.aiPrompts.suggestCommands(buildEditorState()); },
    getDynamicActions: function () { return window.aiPrompts.getDynamicActions(); },
    get PREDEFINED_ACTIONS() { return window.aiPrompts.COMMANDS; },
    get TONE_PRESETS() { return window.aiPrompts.TONE_PRESETS; },
    get DEFAULT_SYSTEM_PROMPT() { return window.aiPrompts.INK_REFERENCE; },
    get INK_REFERENCE() { return window.aiPrompts.INK_REFERENCE; }
  };

  // Helper for suggestActions shim
  function buildEditorState() {
    var editor = window.editor;
    if (!editor || !editor.state || !editor.state.parsedData) return null;
    var st = editor.state;
    var knots = st.parsedData.knots || {};
    var knot = st.selectedKnot ? knots[st.selectedKnot] : null;
    var content = knot ? (Array.isArray(knot.content) ? knot.content.join('\n') : (knot.content || '')) : '';
    var wordCount = content.replace(/#[^\n]*/g, '').replace(/[~*+\->={}\[\]]/g, ' ').trim().split(/\s+/).filter(function (w) { return w.length > 0; }).length;
    var valResults = st.validationResults || { errors: [], warnings: [] };
    var knotErrors = st.selectedKnot ? (valResults.errors || []).filter(function (e) { return e.knot === st.selectedKnot; }).length : 0;

    var hasEnding = false;
    for (var kn in knots) {
      if (knots.hasOwnProperty(kn) && knots[kn].type === 'ending') { hasEnding = true; break; }
    }

    return {
      knotCount: Object.keys(knots).length,
      selectedKnot: st.selectedKnot,
      wordCount: wordCount,
      choiceCount: knot ? (knot.choices || []).length : 0,
      hasExit: knot ? ((knot.choices || []).length > 0 || (knot.diverts || []).length > 0) : false,
      knotErrors: knotErrors,
      hasContinuityResult: !!lastContinuityResult[st.fileName],
      hasEnding: hasEnding
    };
  }

  console.log('[TellStory] ai.js loaded');
})();
