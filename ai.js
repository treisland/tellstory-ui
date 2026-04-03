/* ============================================================
   TellStory AI — Context Builder, Memory & Action Registry
   Provider-agnostic layer that assembles prompts, manages
   conversation history, story bibles, and action dispatch.
   ============================================================ */
(function () {
  'use strict';

  // ── Ink Syntax Reference (included in every system prompt) ─

  var INK_REFERENCE = [
    'You are an AI assistant for an interactive fiction editor using the Ink scripting language.',
    '',
    'Ink syntax reference:',
    '=== knot_name === marks a scene (knot). This is the fundamental unit of an Ink story.',
    '* [Choice text] is a one-time choice. + [Choice text] is sticky (repeatable).',
    '* [Choice text] -> knot_name   directs the player to another scene after choosing.',
    '-> knot_name   is a divert — an unconditional jump to another scene.',
    '-> END   ends the story.',
    'VAR name = value   declares a global variable. ~ name = value   sets it.',
    '{ condition: text }   is conditional text (only shown if condition is true).',
    '{ variable > 5: high text | low text }   is an inline conditional with alternatives.',
    '# tag   adds a metadata tag to a line or knot header.',
    '// comment   is a code comment (not shown to player).',
    '- (label)   is a gather point that collects flow after choices.',
    '<>   is glue — joins text across lines without a line break.',
    '',
    'TellStory uses tags for knot types: # TYPE: plot, # TYPE: decision, # TYPE: character, etc.',
    'Characters are tagged with # CHARACTER: Name.',
    '',
    'When generating Ink code:',
    '- Always include === knot_name === headers.',
    '- End scenes with choices (-> targets) or -> END.',
    '- Use descriptive knot names in snake_case.',
    '- Keep scenes focused — one location/event per knot.',
    '- Add # TYPE: tags to classify scenes.',
    '- Wrap generated Ink code in ```ink code blocks.'
  ].join('\n');

  // ── In-memory conversation cache ─────────────────────────

  var conversations = {}; // storyName -> { messages: [], summary: '' }

  function getConversationCache(storyName) {
    if (!conversations[storyName]) {
      conversations[storyName] = { messages: [], summary: '' };
    }
    return conversations[storyName];
  }

  // ── Context Builder ──────────────────────────────────────

  function buildSystemPrompt(settings) {
    var prompt = INK_REFERENCE;
    if (settings && settings.customSystemPrompt) {
      prompt += '\n\n--- Custom Instructions ---\n' + settings.customSystemPrompt;
    }
    return prompt;
  }

  function getSelectedKnotContext() {
    var editor = window.editor;
    if (!editor || !editor.state) return null;
    var st = editor.state;
    var name = st.selectedKnot;
    if (!name || !st.parsedData || !st.parsedData.knots || !st.parsedData.knots[name]) return null;

    var knot = st.parsedData.knots[name];
    var source = editor.getKnotSource(name);
    var neighbors = [];

    // 1-hop: outgoing diverts
    var diverts = knot.diverts || [];
    for (var i = 0; i < diverts.length; i++) {
      var dName = diverts[i];
      if (dName !== 'END' && st.parsedData.knots[dName]) {
        neighbors.push({ name: dName, source: editor.getKnotSource(dName) });
      }
    }

    // 1-hop: incoming connections (check choices targeting this knot)
    var allKnots = st.parsedData.knots;
    for (var kn in allKnots) {
      if (kn === name) continue;
      var kChoices = allKnots[kn].choices || [];
      var kDiverts = allKnots[kn].diverts || [];
      var isConnected = false;
      for (var j = 0; j < kChoices.length; j++) {
        if (kChoices[j].target === name) { isConnected = true; break; }
      }
      if (!isConnected) {
        for (var k = 0; k < kDiverts.length; k++) {
          if (kDiverts[k] === name) { isConnected = true; break; }
        }
      }
      if (isConnected && neighbors.length < 5) {
        neighbors.push({ name: kn, source: editor.getKnotSource(kn) });
      }
    }

    return { knotName: name, knotSource: source, neighbors: neighbors };
  }

  function getStoryOverview() {
    var editor = window.editor;
    if (!editor || !editor.state || !editor.state.parsedData) return '';
    var st = editor.state;
    var knots = st.parsedData.knots;
    var names = Object.keys(knots);
    if (names.length === 0) return 'No story loaded.';

    var types = {};
    for (var i = 0; i < names.length; i++) {
      var t = knots[names[i]].type || 'unknown';
      types[t] = (types[t] || 0) + 1;
    }

    var typeSummary = [];
    for (var tp in types) typeSummary.push(tp + ': ' + types[tp]);

    var chars = (st.characters || []).map(function (c) { return c.name; }).join(', ');

    return 'Story: ' + (st.fileName || 'untitled') + '\n' +
      'Knots: ' + names.length + ' (' + typeSummary.join(', ') + ')\n' +
      (chars ? 'Characters: ' + chars + '\n' : '') +
      'Knot names: ' + names.slice(0, 30).join(', ') + (names.length > 30 ? '...' : '');
  }

  function buildContextMessages(storyName, userMessage, storyBible) {
    var conv = getConversationCache(storyName);
    var contextParts = [];

    // Story bible
    if (storyBible) {
      var bibleParts = [];
      if (storyBible.characters) bibleParts.push('Characters: ' + storyBible.characters);
      if (storyBible.setting) bibleParts.push('Setting: ' + storyBible.setting);
      if (storyBible.tone) bibleParts.push('Tone: ' + storyBible.tone);
      if (storyBible.plotPoints) bibleParts.push('Plot: ' + storyBible.plotPoints);
      if (storyBible.conventions) bibleParts.push('Conventions: ' + storyBible.conventions);
      if (storyBible.custom) bibleParts.push('Notes: ' + storyBible.custom);
      if (bibleParts.length > 0) {
        contextParts.push('--- Story Bible ---\n' + bibleParts.join('\n'));
      }
    }

    // Story overview
    var overview = getStoryOverview();
    if (overview) contextParts.push('--- Story Overview ---\n' + overview);

    // Selected knot context
    var knotCtx = getSelectedKnotContext();
    if (knotCtx) {
      contextParts.push('--- Selected Scene: ' + knotCtx.knotName + ' ---\n' + knotCtx.knotSource);
      if (knotCtx.neighbors.length > 0) {
        var neighborText = knotCtx.neighbors.map(function (n) {
          return '--- Connected: ' + n.name + ' ---\n' + n.source;
        }).join('\n');
        contextParts.push(neighborText);
      }
    }

    // Build messages array
    var messages = [];

    // Context as first user message + summary
    if (contextParts.length > 0 || conv.summary) {
      var contextMsg = '';
      if (conv.summary) contextMsg += 'Previous conversation summary: ' + conv.summary + '\n\n';
      if (contextParts.length > 0) contextMsg += contextParts.join('\n\n');
      messages.push({ role: 'user', content: contextMsg });
      messages.push({ role: 'assistant', content: 'I have the story context. How can I help?' });
    }

    // Recent conversation messages (last 10)
    var recent = conv.messages.slice(-10);
    for (var i = 0; i < recent.length; i++) {
      messages.push({ role: recent[i].role, content: recent[i].content });
    }

    // Current user message
    messages.push({ role: 'user', content: userMessage });

    return messages;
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
    if (types.investigation > 1) toneHints.push('exploratory');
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

  // ── Action Registry ──────────────────────────────────────

  var PREDEFINED_ACTIONS = {
    generate_story: {
      label: 'Generate Story',
      icon: '\u2728',
      prompt: 'Generate a complete interactive fiction story in Ink format based on a premise I will describe. Include multiple knots with choices, at least 2 endings, and proper Ink syntax with TYPE tags.',
      requiresKnot: false,
      primary: true
    },
    expand_scene: {
      label: 'Expand Scene',
      icon: '\uD83D\uDD0D',
      prompt: 'Expand the scene "{knotName}" with more detail, descriptions, and atmosphere. Keep the existing choices and diverts intact.\n\nCurrent content:\n```ink\n{knotSource}\n```',
      requiresKnot: true
    },
    add_choices: {
      label: 'Add Choices',
      icon: '\u2194\uFE0F',
      prompt: 'Add 2-3 meaningful choices to the scene "{knotName}". Each choice should lead to a new knot — include those knot definitions too.\n\nCurrent content:\n```ink\n{knotSource}\n```',
      requiresKnot: true
    },
    write_dialogue: {
      label: 'Write Dialogue',
      icon: '\uD83D\uDCAC',
      prompt: 'Write a dialogue scene for "{knotName}" between the characters present. Use Ink choice syntax for dialogue branches.\n\nCurrent content:\n```ink\n{knotSource}\n```',
      requiresKnot: true
    },
    improve: {
      label: 'Improve',
      icon: '\u2B06\uFE0F',
      prompt: 'Improve the writing quality of scene "{knotName}". Enhance descriptions, tighten prose, and fix any issues while preserving structure.\n\nCurrent content:\n```ink\n{knotSource}\n```',
      requiresKnot: true
    },
    continue_story: {
      label: 'Continue',
      icon: '\u27A1\uFE0F',
      prompt: 'Continue the story from scene "{knotName}". Write the next logical scene(s) that follow from the choices/diverts here.\n\nCurrent content:\n```ink\n{knotSource}\n```',
      requiresKnot: true
    },
    summarize: {
      label: 'Summarize',
      icon: '\uD83D\uDCCB',
      prompt: 'Summarize scene "{knotName}" and explain how it connects to the broader story.\n\nCurrent content:\n```ink\n{knotSource}\n```',
      requiresKnot: true
    }
  };

  function resolveActionPrompt(actionId) {
    var action = PREDEFINED_ACTIONS[actionId];
    if (!action) return null;

    var prompt = action.prompt;
    var knotCtx = getSelectedKnotContext();

    if (knotCtx) {
      prompt = prompt.replace(/\{knotName\}/g, knotCtx.knotName);
      prompt = prompt.replace(/\{knotSource\}/g, knotCtx.knotSource);
    } else if (action.requiresKnot) {
      return null; // can't execute without a selected knot
    }

    var overview = getStoryOverview();
    if (overview) {
      prompt = prompt.replace(/\{storyContext\}/g, overview);
    }

    return prompt;
  }

  function getDynamicActions() {
    var editor = window.editor;
    if (!editor || !editor.state) return ['generate_story'];

    var st = editor.state;
    var hasStory = st.parsedData && st.parsedData.knots && Object.keys(st.parsedData.knots).length > 0;

    if (!hasStory) return ['generate_story'];

    var actions = [];
    var knot = st.selectedKnot && st.parsedData.knots[st.selectedKnot];

    if (knot) {
      var choiceCount = (knot.choices || []).length;
      var hasDivertEnd = (knot.diverts || []).indexOf('END') > -1;
      var wordCount = (knot.rawSource || '').split(/\s+/).length;

      if (choiceCount === 0 && !hasDivertEnd) actions.push('add_choices');
      if (wordCount < 30) actions.push('expand_scene');
      actions.push('write_dialogue');
      actions.push('improve');
      actions.push('continue_story');
      actions.push('summarize');
    }

    actions.push('generate_story');
    return actions;
  }

  // ── Execute Action ───────────────────────────────────────

  function executeAction(actionId, storyName, settings, storyBible, callbacks) {
    var prompt = resolveActionPrompt(actionId);
    if (!prompt) {
      if (callbacks.onError) callbacks.onError(new Error('Select a scene first to use this action.'));
      return;
    }

    // Add to conversation
    addMessage(storyName, 'user', prompt);

    var systemPrompt = buildSystemPrompt(settings);
    var messages = buildContextMessages(storyName, prompt, storyBible);

    // Get provider config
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
        addMessage(storyName, 'assistant', result.text);
        if (callbacks.onDone) callbacks.onDone(result);
      },
      callbacks.onError
    );
  }

  // ── Send Chat Message ────────────────────────────────────

  function sendChat(storyName, userMessage, settings, storyBible, callbacks) {
    addMessage(storyName, 'user', userMessage);

    var systemPrompt = buildSystemPrompt(settings);
    var messages = buildContextMessages(storyName, userMessage, storyBible);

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
        addMessage(storyName, 'assistant', result.text);
        if (callbacks.onDone) callbacks.onDone(result);
      },
      callbacks.onError
    );
  }

  // ── Public API ───────────────────────────────────────────

  window.ai = {
    buildSystemPrompt: buildSystemPrompt,
    buildContextMessages: buildContextMessages,
    getSelectedKnotContext: getSelectedKnotContext,
    getStoryOverview: getStoryOverview,

    addMessage: addMessage,
    loadConversation: loadConversation,
    clearConversation: clearConversation,
    getRecentMessages: getRecentMessages,

    autoExtractStoryBible: autoExtractStoryBible,

    PREDEFINED_ACTIONS: PREDEFINED_ACTIONS,
    getDynamicActions: getDynamicActions,
    resolveActionPrompt: resolveActionPrompt,
    executeAction: executeAction,
    sendChat: sendChat,

    INK_REFERENCE: INK_REFERENCE
  };

  console.log('[TellStory] ai.js loaded');
})();
