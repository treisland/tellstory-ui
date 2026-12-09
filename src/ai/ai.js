/* ============================================================
   TellStory AI — Context Builder, Memory & Action Registry
   Provider-agnostic layer that assembles prompts, manages
   conversation history, story lore, and action dispatch.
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

  // Archive the current conversation as a named session, then clear it
  function archiveConversation(storyName) {
    var conv = getConversationCache(storyName);
    if (!conv.messages || conv.messages.length === 0) {
      return Promise.resolve(null);
    }

    // Build a title from the first user message
    var title = 'Chat';
    for (var i = 0; i < conv.messages.length; i++) {
      if (conv.messages[i].role === 'user') {
        var text = conv.messages[i].content || '';
        title = text.length > 60 ? text.substring(0, 57) + '...' : text;
        break;
      }
    }

    var session = {
      id: storyName + '_' + Date.now(),
      storyName: storyName,
      title: title,
      messages: conv.messages.slice(),
      summary: conv.summary,
      messageCount: conv.messages.length,
      createdAt: conv.messages.length > 0 ? (conv.messages[0].timestamp || Date.now()) : Date.now(),
      archivedAt: Date.now()
    };

    return window.aiStore.saveChatSession(session).then(function () {
      clearConversation(storyName);
      return session;
    });
  }

  // Restore an archived session as the active conversation
  function restoreSession(storyName, sessionId) {
    return window.aiStore.getChatSessions(storyName).then(function (sessions) {
      var session = null;
      for (var i = 0; i < sessions.length; i++) {
        if (sessions[i].id === sessionId) { session = sessions[i]; break; }
      }
      if (!session) return null;

      conversations[storyName] = {
        messages: session.messages || [],
        summary: session.summary || ''
      };
      // Persist as active conversation
      return window.aiStore.saveConversation(storyName, {
        messages: session.messages || [],
        summary: session.summary || ''
      }).then(function () {
        return session;
      });
    });
  }

  // ── Story Lore ──────────────────────────────────────────

  // ── Local Extraction Helpers ────────────────────────────

  var COMMON_WORDS = /^(The|This|That|These|Those|Then|There|Here|But|And|Not|What|When|Where|How|Why|Who|Its|His|Her|All|One|Two|Our|Your|My|She|He|They|It|We|You|If|So|No|Yes|Oh|Ah|Well|Just|Now|Back|Out|Up|Down|In|On|At|To|For|From|Into|With|About|After|Before|Has|Had|Was|Were|Are|Is|Do|Did|Can|May|END|DONE|VAR|CONST)$/;

  function getProseLines(knots, names) {
    var lines = [];
    for (var i = 0; i < names.length; i++) {
      var content = knots[names[i]].content || [];
      for (var j = 0; j < content.length; j++) {
        var line = content[j].replace(/^#[^\n]*/g, '').replace(/[~*+\->={}\[\]]/g, ' ').trim();
        if (line.length > 5) lines.push(line);
      }
    }
    return lines;
  }

  function getTagValue(tags, prefix) {
    for (var i = 0; i < tags.length; i++) {
      var m = tags[i].match(new RegExp('^' + prefix + ':\\s*(.+)', 'i'));
      if (m) return m[1].trim();
    }
    return '';
  }

  function humanizeName(name) {
    return name.replace(/_/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
  }

  function extractCharacters(st) {
    var chars = (st.characters || []).map(function (c) {
      var parts = [c.name];
      if (c.role) parts.push('(' + c.role + ')');
      if (c.traits) parts.push('— ' + c.traits);
      return parts.join(' ');
    });

    // Scan dialogue for additional proper nouns
    var knots = st.parsedData.knots;
    var names = Object.keys(knots);
    var knownNames = {};
    for (var ci = 0; ci < (st.characters || []).length; ci++) {
      knownNames[(st.characters[ci].name || '').toLowerCase()] = true;
    }
    var mentioned = {};
    for (var i = 0; i < names.length; i++) {
      var content = knots[names[i]].content || [];
      for (var j = 0; j < content.length; j++) {
        var line = content[j];
        // Look for quoted dialogue or prose proper nouns
        var matches = line.match(/\b[A-Z][a-z]{2,}\b/g);
        if (matches) {
          for (var m = 0; m < matches.length; m++) {
            var w = matches[m];
            if (!COMMON_WORDS.test(w) && !knownNames[w.toLowerCase()] && !mentioned[w]) {
              mentioned[w] = (mentioned[w] || 0) + 1;
            }
          }
        }
      }
    }
    // Only include names mentioned 2+ times
    var extras = [];
    for (var name in mentioned) {
      if (mentioned[name] >= 2) extras.push(name);
    }
    if (extras.length > 0) {
      chars.push('Also mentioned: ' + extras.slice(0, 8).join(', '));
    }
    return chars.join('\n');
  }

  function extractSetting(knots, names, startKnot) {
    var parts = [];

    // Collect DAY tags for timeline
    var days = [];
    for (var i = 0; i < names.length; i++) {
      var day = getTagValue(knots[names[i]].tags || [], 'DAY');
      if (day && days.indexOf(day) === -1) days.push(day);
    }
    if (days.length > 1) {
      parts.push('Timeline: ' + days[0] + ' through ' + days[days.length - 1]);
    } else if (days.length === 1) {
      parts.push('Timeline: ' + days[0]);
    }

    // Collect locations from DISPLAY_NAME tags
    var locationWords = /\b(library|forest|cave|kitchen|town|village|city|dungeon|tavern|river|castle|tower|market|temple|church|inn|harbor|bridge|garden|chamber|hall|room|office|shop|street|mountain|lake|island|basement|attic|corridor|throne|shore|cliff|valley|desert|swamp|harbor|port|dock|camp|ruins|path|trail|road)\b/i;
    var locations = [];
    for (var li = 0; li < names.length; li++) {
      var displayName = getTagValue(knots[names[li]].tags || [], 'DISPLAY_NAME');
      if (!displayName) displayName = humanizeName(names[li]);
      if (locationWords.test(displayName) && locations.indexOf(displayName) === -1) {
        locations.push(displayName);
      }
    }
    if (locations.length > 0) {
      parts.push('Locations: ' + locations.slice(0, 10).join(', '));
    }

    // Grab opening prose from intro knot
    var introKnot = knots[startKnot];
    if (introKnot) {
      var introLines = [];
      var content = introKnot.content || [];
      for (var p = 0; p < content.length && introLines.length < 3; p++) {
        var line = content[p].trim();
        if (line && line.charAt(0) !== '#' && line.charAt(0) !== '~' &&
            line.charAt(0) !== '*' && line.charAt(0) !== '+' &&
            line.indexOf('->') === -1 && line.indexOf('===') === -1) {
          introLines.push(line);
        }
      }
      if (introLines.length > 0) {
        parts.push('Opening: ' + introLines.join(' ').substring(0, 200));
      }
    }

    return parts.join('\n');
  }

  function analyzeTone(knots, names) {
    var hints = [];
    var totalProse = 0;
    var dialogueLines = 0;
    var questionLines = 0;
    var totalWords = 0;
    var totalSentences = 0;

    var darkWords = /\b(dark|shadow|blood|death|fear|dread|horror|scream|pain|wound|corpse|grave|terror|curse|nightmare|haunt|decay|rot|crypt|doom)\b/gi;
    var lightWords = /\b(bright|warm|smile|laugh|joy|gentle|hope|kind|sunshine|peaceful|comfort|tender|cheerful|happy|sweet|bless|serene|delight|lovely)\b/gi;
    var darkCount = 0;
    var lightCount = 0;

    // Structure hints
    var types = {};
    for (var ti = 0; ti < names.length; ti++) {
      var t = knots[names[ti]].type || 'plot';
      types[t] = (types[t] || 0) + 1;
    }
    if (types.decision > 2) hints.push('choice-heavy');
    if (types.exploration > 1) hints.push('exploratory');
    if (types.ending > 3) hints.push('many endings');
    if (types.hub > 1) hints.push('hub-based');

    // Text analysis
    for (var i = 0; i < names.length; i++) {
      var content = knots[names[i]].content || [];
      for (var j = 0; j < content.length; j++) {
        var line = content[j].trim();
        if (!line || line.charAt(0) === '#' || line.charAt(0) === '~' || line.indexOf('===') === 0) continue;
        totalProse++;
        if (/"[^"]*"/.test(line) || /\u201c|\u201d/.test(line)) dialogueLines++;
        if (/\?\s*$/.test(line)) questionLines++;

        var stripped = line.replace(/[^a-zA-Z\s]/g, ' ');
        var words = stripped.split(/\s+/).filter(function (w) { return w.length > 0; });
        totalWords += words.length;
        var sentences = line.split(/[.!?]+/).filter(function (s) { return s.trim().length > 3; });
        totalSentences += sentences.length;

        var dm = stripped.match(darkWords);
        if (dm) darkCount += dm.length;
        var lm = stripped.match(lightWords);
        if (lm) lightCount += lm.length;
      }
    }

    if (totalProse > 5) {
      var dialogueRatio = dialogueLines / totalProse;
      if (dialogueRatio > 0.4) hints.push('dialogue-heavy');
      else if (dialogueRatio < 0.1) hints.push('narration-focused');

      if (questionLines / totalProse > 0.15) hints.push('interrogative style');

      if (totalSentences > 0) {
        var avgSentLen = totalWords / totalSentences;
        if (avgSentLen < 8) hints.push('terse/minimalist');
        else if (avgSentLen > 20) hints.push('verbose/literary');
      }
    }

    if (darkCount > lightCount * 2 && darkCount > 3) hints.push('dark vocabulary');
    else if (lightCount > darkCount * 2 && lightCount > 3) hints.push('light/warm vocabulary');

    return hints.join(', ');
  }

  function buildPlotPoints(knots, startKnot) {
    // BFS from startKnot for narrative order
    var visited = {};
    var queue = [startKnot];
    visited[startKnot] = true;
    var ordered = [];

    while (queue.length > 0 && ordered.length < 15) {
      var current = queue.shift();
      var knot = knots[current];
      if (!knot) continue;

      var displayName = getTagValue(knot.tags || [], 'DISPLAY_NAME') || humanizeName(current);
      var typeLabel = knot.type || 'plot';
      ordered.push(displayName + ' [' + typeLabel + ']');

      // Follow diverts and choice targets
      var targets = (knot.diverts || []).concat(
        (knot.choices || []).map(function (c) { return c.target; }).filter(function (t) { return t; })
      );
      for (var ti = 0; ti < targets.length; ti++) {
        var target = targets[ti];
        if (target && target !== 'END' && target !== 'DONE' && !visited[target] && knots[target]) {
          visited[target] = true;
          queue.push(target);
        }
      }
    }

    return ordered.join(' -> ');
  }

  function detectConventions(knots, names, parsedData) {
    var conventions = [];

    // Naming convention
    var hasSnakeCase = names.some(function (n) { return n.indexOf('_') > -1; });
    if (hasSnakeCase) conventions.push('snake_case knot names');

    // POV detection by pronoun frequency
    var first = 0, second = 0, third = 0;
    var firstRe = /\b(I|me|my|myself|mine)\b/g;
    var secondRe = /\b(you|your|yourself|yours)\b/g;
    var thirdRe = /\b(he|she|they|him|her|his|their|themselves)\b/g;

    for (var i = 0; i < names.length; i++) {
      var content = knots[names[i]].content || [];
      for (var j = 0; j < content.length; j++) {
        var line = content[j];
        var fm = line.match(firstRe); if (fm) first += fm.length;
        var sm = line.match(secondRe); if (sm) second += sm.length;
        var tm = line.match(thirdRe); if (tm) third += tm.length;
      }
    }
    var maxPov = Math.max(first, second, third);
    if (maxPov > 5) {
      if (first === maxPov) conventions.push('first-person POV');
      else if (second === maxPov) conventions.push('second-person POV');
      else conventions.push('third-person POV');
    }

    // Tag usage
    var usedTags = {};
    for (var ti = 0; ti < names.length; ti++) {
      var tags = knots[names[ti]].tags || [];
      for (var tg = 0; tg < tags.length; tg++) {
        var tagType = tags[tg].match(/^(\w+):/);
        if (tagType) usedTags[tagType[1].toUpperCase()] = true;
      }
    }
    var tagList = Object.keys(usedTags);
    if (tagList.length > 0) conventions.push('Tags: ' + tagList.join(', '));

    // Choice style
    var sticky = 0, onceOnly = 0;
    for (var ci = 0; ci < names.length; ci++) {
      var choices = knots[names[ci]].choices || [];
      for (var ch = 0; ch < choices.length; ch++) {
        if (choices[ch].sticky) sticky++;
        else onceOnly++;
      }
    }
    if (sticky + onceOnly > 0) {
      if (sticky > onceOnly * 2) conventions.push('mostly sticky choices (+)');
      else if (onceOnly > sticky * 2) conventions.push('mostly one-time choices (*)');
      else if (sticky > 0 && onceOnly > 0) conventions.push('mixed choice styles');
    }

    // Variable conventions
    var vars = parsedData.variables || {};
    var varNames = Object.keys(vars);
    if (varNames.length > 0) {
      var snakeVars = varNames.filter(function (v) { return v.indexOf('_') > -1; }).length;
      var camelVars = varNames.filter(function (v) { return /[a-z][A-Z]/.test(v); }).length;
      if (snakeVars > camelVars) conventions.push('snake_case variables');
      else if (camelVars > snakeVars) conventions.push('camelCase variables');
    }

    return conventions.join(', ');
  }

  function autoExtractLore(storyName) {
    var editor = window.editor;
    if (!editor || !editor.state || !editor.state.parsedData) {
      return { storyName: storyName, characters: '', setting: '', tone: '', plotPoints: '', conventions: '', custom: '' };
    }
    var st = editor.state;
    var knots = st.parsedData.knots;
    var names = Object.keys(knots);
    var startKnot = st.parsedData.startKnot || 'start';

    return {
      storyName: storyName,
      characters: extractCharacters(st),
      setting: extractSetting(knots, names, startKnot),
      tone: analyzeTone(knots, names),
      plotPoints: buildPlotPoints(knots, startKnot),
      conventions: detectConventions(knots, names, st.parsedData),
      custom: ''
    };
  }

  // ── AI-Powered Lore Extraction ──────────────────────────

  function parseLoreResponse(text) {
    var sections = {
      characters: '', setting: '', tone: '',
      plotPoints: '', conventions: '', custom: ''
    };
    var headers = [
      { key: 'characters', re: /^CHARACTERS:\s*/im },
      { key: 'setting', re: /^SETTING:\s*/im },
      { key: 'tone', re: /^TONE:\s*/im },
      { key: 'plotPoints', re: /^PLOT_POINTS:\s*/im },
      { key: 'conventions', re: /^CONVENTIONS:\s*/im },
      { key: 'custom', re: /^NOTES:\s*/im }
    ];

    // Find positions of each header
    var positions = [];
    for (var i = 0; i < headers.length; i++) {
      var match = text.match(headers[i].re);
      if (match) {
        positions.push({
          key: headers[i].key,
          start: text.indexOf(match[0]) + match[0].length
        });
      }
    }
    // Sort by position
    positions.sort(function (a, b) { return a.start - b.start; });

    // Extract content between headers
    for (var p = 0; p < positions.length; p++) {
      var start = positions[p].start;
      var end = (p + 1 < positions.length)
        ? text.lastIndexOf('\n', positions[p + 1].start)
        : text.length;
      sections[positions[p].key] = text.substring(start, end).trim();
    }

    return sections;
  }

  function aiExtractLore(storyName, settings, callbacks) {
    callbacks = callbacks || {};

    window.aiOrchestrator.execute('extract_lore', {
      storyName: storyName,
      settings: settings,
      lore: null
    }, {
      onChunk: callbacks.onChunk || function () {},
      onDone: function (result) {
        var parsed = parseLoreResponse(result.text || '');
        parsed.storyName = storyName;
        if (callbacks.onDone) callbacks.onDone(parsed);
      },
      onError: callbacks.onError || function () {}
    });
  }

  // ── Backward Compat: Prompts (now in ai-prompts.js) ──────

  // ── Moved to ai-prompts.js ─────────────────────────────────
  // PREDEFINED_ACTIONS, resolveActionPrompt, TONE_PRESETS, INK_REFERENCE,
  // getCharacterDialogueSamples, getDynamicActions, suggestActions, and
  // buildSystemPrompt have all moved to ai-prompts.js.
  // Shims are provided in the public API below for backward compatibility.

  function executeAction(actionId, storyName, settings, lore, callbacks) {
    var ctx = window.aiContext.buildPromptContext({ storyName: storyName });
    ctx.lastContinuityResult = lastContinuityResult[storyName] || null;

    var prompt = window.aiPrompts.resolvePrompt(actionId, ctx);
    if (!prompt) {
      if (callbacks.onError) callbacks.onError(new Error('Select a scene first to use this action.'));
      return;
    }

    addMessage(storyName, 'user', prompt);

    var systemPrompt = window.aiPrompts.buildSystemPrompt(settings);
    var messages = window.aiContext.buildContextMessages(storyName, prompt, lore, settings);
    var tokenEstimate = messages.tokenEstimate || 0;

    var providerName = settings.provider || 'anthropic';
    var providerSettings = settings.providers && settings.providers[providerName] || {};
    var taskTier = (actionId === 'proofread' || actionId === 'fix_compile' || actionId === 'fix_issue') ? 'fast'
      : (actionId === 'generate_story' || actionId === 'generate_story_ai') ? 'frontier'
      : 'default';
    var model = (window.aiProviders && window.aiProviders.resolveModelForTask)
      ? window.aiProviders.resolveModelForTask(settings, taskTier)
      : settings.model;

    window.aiProviders.stream(
      {
        provider: providerName,
        apiKey: providerSettings.apiKey,
        baseUrl: providerSettings.baseUrl,
        model: model,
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

  function sendChat(storyName, userMessage, settings, lore, callbacks) {
    callbacks = callbacks || {};
    var requestKind = callbacks.requestKind || 'command';
    var chatClass = callbacks.chatClass || (window.aiChatRouter && window.aiChatRouter.classify ? window.aiChatRouter.classify(userMessage) : 'general_chat');
    var systemPrompt;
    var messages;

    if (requestKind === 'plain_chat' && window.aiChatRouter) {
      systemPrompt = window.aiChatRouter.buildSystemPrompt(chatClass, settings);
      messages = window.aiChatRouter.buildMessages(storyName, userMessage, lore, settings, chatClass);
    } else {
      addMessage(storyName, 'user', userMessage);
      systemPrompt = window.aiPrompts.buildSystemPrompt(settings);
      messages = window.aiContext.buildContextMessages(storyName, userMessage, lore, settings);
    }

    var tokenEstimate = messages.tokenEstimate || 0;
    var providerName = settings.provider || 'anthropic';
    var providerSettings = settings.providers && settings.providers[providerName] || {};

    if (requestKind === 'plain_chat') addMessage(storyName, 'user', userMessage);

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
        result.chatClass = requestKind === 'plain_chat' ? chatClass : null;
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
    archiveConversation: archiveConversation,
    restoreSession: restoreSession,

    // Story lore
    autoExtractLore: autoExtractLore,
    aiExtractLore: aiExtractLore,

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
