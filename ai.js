/* ============================================================
   TellStory AI — Context Builder, Memory & Action Registry
   Provider-agnostic layer that assembles prompts, manages
   conversation history, story bibles, and action dispatch.
   ============================================================ */
(function () {
  'use strict';

  // ── Ink Syntax Reference (included in every system prompt) ─

  var INK_REFERENCE = [
    'You are an expert AI assistant for TellStory, an interactive fiction editor using Ink (by Inkle).',
    'Your code MUST compile without errors. Follow this reference exactly.',
    '',
    '## Ink Syntax',
    '',
    '### Knots (scenes)',
    '=== knot_name === marks a scene. Names must be snake_case.',
    '= stitch_name marks a sub-section within a knot.',
    '',
    '### Variables (CRITICAL — #1 error source)',
    'VAR name = value — declare at FILE TOP, before any === knot. Supports: 0, true, false, "string".',
    '~ name = value — mutate INSIDE a knot body only. Never at file top.',
    '~ name++ and ~ name-- for increment/decrement.',
    '{variable_name} prints a variable inline.',
    'EVERY variable must be declared with VAR before use. Undeclared variables cause compilation failure.',
    '',
    '### Choices',
    '* [Choice text] -> target — one-time choice (disappears after selection).',
    '+ [Choice text] -> target — sticky choice (stays on revisit).',
    '** [Nested] — second-level choice (inside a * or + block).',
    '* {condition} [Guarded choice] -> target — only shown when condition is true.',
    '',
    'IMPORTANT: If a knot can be revisited (via loop, hub, or sticky choices), ALL its choices MUST use + (sticky).',
    'If all choices are * (one-time) in a revisitable knot, the reader gets stuck after exhausting them.',
    '',
    '### Diverts',
    '-> knot_name — jump to another knot.',
    '-> END — end the story (uppercase required).',
    '-> DONE — end current flow (uppercase required).',
    '',
    '### Conditionals (CRITICAL — #2 error source)',
    '',
    'Inline (single line, SHORT text only):',
    '  { condition: text shown when true }',
    '  { condition: true text | false text }',
    '',
    'Multiline block (for ANYTHING complex):',
    '  { condition:',
    '      Text when true.',
    '      ~ variable = new_value',
    '    - else:',
    '      Text when false.',
    '  }',
    '',
    'NEVER put ~ mutations inside { } on a single line. This is INVALID:',
    '  { condition: ~ var = 1 }      // WRONG — compiler error',
    'Instead use a multiline block:',
    '  { condition:',
    '      ~ var = 1',
    '  }',
    '',
    'NEVER nest { } inside { } on the same line:',
    '  { a: { b: text } }           // WRONG — compiler error',
    '',
    '### Gather Points',
    '- (label) — collects flow after choices. Can be diverted to within the same knot.',
    '- without a label just merges flow.',
    '',
    '### Sequences',
    '{first|second|third} — cycles through (shows next each visit).',
    '{&one|two|three} — loops back to start.',
    '{!once|twice|default} — once-only sequence.',
    '',
    '### Other',
    '# tag — metadata tag on a line.',
    '// comment — not shown to player.',
    '<> — glue (joins text across lines without line break).',
    '',
    '## TellStory Conventions',
    '',
    '# TYPE: plot | decision | character | hub | ending | gate | exploration | combat | intro | subplot | flashback | utility | transition | merge',
    '# CHARACTER: Name — tag a knot with a character.',
    'Knot names use snake_case. Every non-ending knot needs at least one exit (choice or divert).',
    'Ending knots use # TYPE: ending and end with -> END on its own line.',
    '',
    '## Examples of CORRECT Ink',
    '',
    '```ink',
    '=== tavern ===',
    '# TYPE: decision',
    '# CHARACTER: Bard',
    '',
    '"Care for a song, traveler?" the bard asks.',
    '',
    '* [Approach the bard] -> talk_to_bard',
    '* [Investigate the figure] -> hooded_figure',
    '* [Order a drink] -> observe_tavern',
    '```',
    '',
    '```ink',
    '=== gate_check ===',
    '# TYPE: gate',
    '',
    '{ has_key:',
    '    The door opens with a click.',
    '    -> treasure_room',
    '  - else:',
    '    The door is locked. You need a key.',
    '    -> hallway',
    '}',
    '```',
    '',
    '```ink',
    '=== shop ===',
    '# TYPE: hub',
    '',
    '"Welcome!" the shopkeeper says.',
    '',
    '+ {money >= 5} [Buy potion ($5)]',
    '  ~ money = money - 5',
    '  ~ has_potion = true',
    '  "Excellent choice!"',
    '  -> shop',
    '+ [Leave] -> town_square',
    '```',
    '',
    '## CRITICAL RULES — Your code MUST follow these',
    '',
    '1. ALL variables must be declared with VAR at file top before any knot.',
    '2. Never use ~ at file top or VAR inside a knot.',
    '3. Never put ~ inside single-line { } conditionals.',
    '4. Use + (sticky) choices in any knot that can be revisited.',
    '5. -> END and -> DONE must be uppercase.',
    '6. Use straight quotes " and \' only. Never curly/smart quotes.',
    '7. Always leave a blank line between tags and prose.',
    '8. Every choice must have a valid divert target that exists.',
    '9. Never put content after a -> divert on the same line.',
    '10. Wrap all Ink output in ```ink code blocks.'
  ].join('\n');

  // ── In-memory conversation cache ─────────────────────────

  var conversations = {}; // storyName -> { messages: [], summary: '' }
  var lastContinuityResult = {}; // storyName -> string (the check output, used by fix prompt)

  function getConversationCache(storyName) {
    if (!conversations[storyName]) {
      conversations[storyName] = { messages: [], summary: '' };
    }
    return conversations[storyName];
  }

  // ── Context Builder ──────────────────────────────────────

  function buildSystemPrompt(settings) {
    // Use custom system prompt if set, otherwise fall back to built-in default
    var base = (settings && settings.systemPrompt) ? settings.systemPrompt : INK_REFERENCE;
    var prompt = base;
    if (settings && settings.tonePreset && TONE_PRESETS[settings.tonePreset]) {
      prompt += '\n\n--- Writing Style ---\n' + TONE_PRESETS[settings.tonePreset];
    }
    if (settings && settings.customSystemPrompt) {
      prompt += '\n\n--- Additional Instructions ---\n' + settings.customSystemPrompt;
    }
    return prompt;
  }

  // ── Variable Context ──────────────────────────────────

  function getVariableContext() {
    var editor = window.editor;
    if (!editor || !editor.state || !editor.state.parsedData) return '';
    var knots = editor.state.parsedData.knots;
    var names = Object.keys(knots);
    if (names.length === 0) return '';

    // Collect VAR declarations and where they are set/read
    var vars = {}; // varName -> { initial, setIn: [], readIn: [] }

    for (var i = 0; i < names.length; i++) {
      var knot = knots[names[i]];
      var kName = names[i];

      // Variables set in this knot
      var vSet = knot.variablesSet || knot.variables || [];
      for (var s = 0; s < vSet.length; s++) {
        var sv = typeof vSet[s] === 'string' ? vSet[s] : (vSet[s].name || '');
        if (!sv) continue;
        if (!vars[sv]) vars[sv] = { initial: null, setIn: [], readIn: [] };
        if (vars[sv].setIn.indexOf(kName) === -1) vars[sv].setIn.push(kName);
      }

      // Variables read in this knot (from conditions in choices or content)
      var vRead = knot.variablesRead || [];
      for (var r = 0; r < vRead.length; r++) {
        var rv = typeof vRead[r] === 'string' ? vRead[r] : (vRead[r].name || '');
        if (!rv) continue;
        if (!vars[rv]) vars[rv] = { initial: null, setIn: [], readIn: [] };
        if (vars[rv].readIn.indexOf(kName) === -1) vars[rv].readIn.push(kName);
      }

      // Check raw source for VAR declarations
      var raw = knot.rawSource || '';
      var varMatch = raw.match(/^VAR\s+(\w+)\s*=\s*(.+)$/gm);
      if (varMatch) {
        for (var v = 0; v < varMatch.length; v++) {
          var parts = varMatch[v].match(/^VAR\s+(\w+)\s*=\s*(.+)$/);
          if (parts) {
            var vn = parts[1];
            if (!vars[vn]) vars[vn] = { initial: null, setIn: [], readIn: [] };
            vars[vn].initial = parts[2].trim();
          }
        }
      }
    }

    // Also scan rawSource for top-level VAR declarations
    var rawSource = editor.state.rawSource || '';
    var topVars = rawSource.match(/^VAR\s+(\w+)\s*=\s*(.+)$/gm);
    if (topVars) {
      for (var tv = 0; tv < topVars.length; tv++) {
        var tp = topVars[tv].match(/^VAR\s+(\w+)\s*=\s*(.+)$/);
        if (tp) {
          var tvn = tp[1];
          if (!vars[tvn]) vars[tvn] = { initial: null, setIn: [], readIn: [] };
          if (vars[tvn].initial === null) vars[tvn].initial = tp[2].trim();
        }
      }
    }

    var varNames = Object.keys(vars);
    if (varNames.length === 0) return '';

    var lines = [];
    for (var vi = 0; vi < varNames.length; vi++) {
      var vName = varNames[vi];
      var vInfo = vars[vName];
      var line = 'VAR ' + vName;
      if (vInfo.initial !== null) line += ' = ' + vInfo.initial;
      var details = [];
      if (vInfo.setIn.length > 0) details.push('set in: ' + vInfo.setIn.join(', '));
      if (vInfo.readIn.length > 0) details.push('read in: ' + vInfo.readIn.join(', '));
      if (details.length > 0) line += ' (' + details.join('; ') + ')';
      lines.push(line);
    }

    return lines.join('\n');
  }

  // ── Validation Context ─────────────────────────────────

  function getValidationContext() {
    var editor = window.editor;
    if (!editor || !editor.state || !editor.state.validationResults) return '';
    var vr = editor.state.validationResults;
    var issues = [];

    var errors = vr.errors || [];
    for (var e = 0; e < errors.length && issues.length < 10; e++) {
      issues.push('ERROR' + (errors[e].knot ? ' [' + errors[e].knot + ']' : '') + ': ' + (errors[e].message || errors[e].type));
    }
    var warnings = vr.warnings || [];
    for (var w = 0; w < warnings.length && issues.length < 10; w++) {
      issues.push('WARNING' + (warnings[w].knot ? ' [' + warnings[w].knot + ']' : '') + ': ' + (warnings[w].message || warnings[w].type));
    }

    return issues.length > 0 ? issues.join('\n') : '';
  }

  // ── Multi-hop Knot Context (BFS) ────────────────────────

  function getSelectedKnotContext(maxDepth) {
    var editor = window.editor;
    if (!editor || !editor.state) return null;
    var st = editor.state;
    var name = st.selectedKnot;
    if (!name || !st.parsedData || !st.parsedData.knots || !st.parsedData.knots[name]) return null;

    var allKnots = st.parsedData.knots;
    var source = editor.getKnotSource(name);
    var depth = maxDepth || 2;
    var MAX_NEIGHBORS = 12;

    // BFS from selected knot
    var visited = {};
    visited[name] = 0;
    var queue = [{ name: name, hop: 0 }];
    var neighbors = [];

    // Build reverse adjacency index for incoming connections
    var reverseAdj = {};
    for (var kn in allKnots) {
      var kChoices = allKnots[kn].choices || [];
      var kDiverts = allKnots[kn].diverts || [];
      for (var ci = 0; ci < kChoices.length; ci++) {
        var ct = kChoices[ci].target;
        if (ct && ct !== 'END') {
          if (!reverseAdj[ct]) reverseAdj[ct] = [];
          if (reverseAdj[ct].indexOf(kn) === -1) reverseAdj[ct].push(kn);
        }
      }
      for (var di = 0; di < kDiverts.length; di++) {
        var dt = kDiverts[di];
        if (dt !== 'END') {
          if (!reverseAdj[dt]) reverseAdj[dt] = [];
          if (reverseAdj[dt].indexOf(kn) === -1) reverseAdj[dt].push(kn);
        }
      }
    }

    while (queue.length > 0 && neighbors.length < MAX_NEIGHBORS) {
      var current = queue.shift();
      if (current.hop >= depth) continue;

      var curKnot = allKnots[current.name];
      if (!curKnot) continue;

      // Outgoing: diverts + choice targets
      var outgoing = (curKnot.diverts || []).slice();
      var curChoices = curKnot.choices || [];
      for (var oi = 0; oi < curChoices.length; oi++) {
        if (curChoices[oi].target && outgoing.indexOf(curChoices[oi].target) === -1) {
          outgoing.push(curChoices[oi].target);
        }
      }

      // Incoming
      var incoming = reverseAdj[current.name] || [];

      // Process all connections — outgoing first so downstream context takes priority
      var allAdj = outgoing.concat(incoming);
      for (var ai = 0; ai < allAdj.length; ai++) {
        var adjName = allAdj[ai];
        if (adjName === 'END' || visited[adjName] !== undefined || !allKnots[adjName]) continue;
        if (neighbors.length >= MAX_NEIGHBORS) break;

        var hopLevel = current.hop + 1;
        visited[adjName] = hopLevel;
        queue.push({ name: adjName, hop: hopLevel });

        // Depth 1: full source. Depth 2+: truncated
        var adjSource;
        if (hopLevel === 1) {
          adjSource = editor.getKnotSource(adjName);
        } else {
          var fullSrc = editor.getKnotSource(adjName);
          var srcLines = fullSrc.split('\n');
          adjSource = srcLines.length > 5
            ? srcLines.slice(0, 5).join('\n') + '\n// ... (' + (srcLines.length - 5) + ' more lines)'
            : fullSrc;
        }

        neighbors.push({ name: adjName, source: adjSource, depth: hopLevel });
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

  function buildContextMessages(storyName, userMessage, storyBible, settings) {
    var conv = getConversationCache(storyName);
    var model = (settings && settings.model) || '';
    var contextLimit = getContextLimit(model);
    // Reserve 20% for the response
    var tokenBudget = Math.floor(contextLimit * 0.8);

    // Gather context parts with priorities (higher = trimmed first)
    var biblePart = '';
    if (storyBible) {
      var bibleParts = [];
      if (storyBible.characters) bibleParts.push('Characters: ' + storyBible.characters);
      if (storyBible.setting) bibleParts.push('Setting: ' + storyBible.setting);
      if (storyBible.tone) bibleParts.push('Tone: ' + storyBible.tone);
      if (storyBible.plotPoints) bibleParts.push('Plot: ' + storyBible.plotPoints);
      if (storyBible.conventions) bibleParts.push('Conventions: ' + storyBible.conventions);
      if (storyBible.custom) bibleParts.push('Notes: ' + storyBible.custom);
      if (bibleParts.length > 0) biblePart = '--- Story Bible ---\n' + bibleParts.join('\n');
    }

    var overview = getStoryOverview() || '';
    var varCtx = getVariableContext() || '';
    var valCtx = getValidationContext() || '';

    var contextDepth = (settings && settings.contextDepth) || 2;
    var knotCtx = getSelectedKnotContext(contextDepth);

    var knotPart = '';
    var neighborParts = []; // array of { text, depth }
    if (knotCtx) {
      knotPart = '--- Selected Scene: ' + knotCtx.knotName + ' ---\n' + knotCtx.knotSource;
      for (var ni = 0; ni < knotCtx.neighbors.length; ni++) {
        var n = knotCtx.neighbors[ni];
        var label = n.depth === 1 ? 'Connected' : 'Nearby (' + n.depth + ' hops)';
        neighborParts.push({ text: '--- ' + label + ': ' + n.name + ' ---\n' + n.source, depth: n.depth });
      }
    }

    // Conversation history
    var summaryText = conv.summary || '';
    var recentMessages = conv.messages.slice(-10);

    // Estimate total tokens
    function totalTokens() {
      var total = estimateTokens(userMessage) + estimateTokens(biblePart) +
        estimateTokens(overview ? '--- Story Overview ---\n' + overview : '') +
        estimateTokens(varCtx ? '--- Story Variables ---\n' + varCtx : '') +
        estimateTokens(valCtx ? '--- Validation Issues ---\n' + valCtx : '') +
        estimateTokens(knotPart) + estimateTokens(summaryText);
      for (var i = 0; i < neighborParts.length; i++) total += estimateTokens(neighborParts[i].text);
      for (var j = 0; j < recentMessages.length; j++) total += estimateTokens(recentMessages[j].content);
      return total;
    }

    // Trim if over budget (lowest-priority first)
    // 1. Drop depth-2+ neighbors
    if (totalTokens() > tokenBudget) {
      neighborParts = neighborParts.filter(function (p) { return p.depth <= 1; });
    }
    // 2. Drop depth-1 neighbors
    if (totalTokens() > tokenBudget) {
      neighborParts = [];
    }
    // 3. Truncate overview
    if (totalTokens() > tokenBudget && overview.length > 500) {
      overview = overview.substring(0, 500) + '...(truncated)';
    }
    // 4. Drop conversation summary
    if (totalTokens() > tokenBudget) {
      summaryText = '';
    }
    // 5. Reduce recent history
    if (totalTokens() > tokenBudget && recentMessages.length > 5) {
      recentMessages = recentMessages.slice(-5);
    }
    if (totalTokens() > tokenBudget && recentMessages.length > 2) {
      recentMessages = recentMessages.slice(-2);
    }
    // 6. Drop variable context
    if (totalTokens() > tokenBudget) {
      varCtx = '';
    }

    // Assemble context parts
    var contextParts = [];
    if (biblePart) contextParts.push(biblePart);
    if (overview) contextParts.push('--- Story Overview ---\n' + overview);
    if (varCtx) contextParts.push('--- Story Variables ---\n' + varCtx);
    if (valCtx) contextParts.push('--- Validation Issues ---\n' + valCtx);
    if (knotPart) contextParts.push(knotPart);
    if (neighborParts.length > 0) {
      contextParts.push(neighborParts.map(function (p) { return p.text; }).join('\n'));
    }

    // Build messages array
    var messages = [];

    if (contextParts.length > 0 || summaryText) {
      var contextMsg = '';
      if (summaryText) contextMsg += 'Previous conversation summary: ' + summaryText + '\n\n';
      if (contextParts.length > 0) contextMsg += contextParts.join('\n\n');
      messages.push({ role: 'user', content: contextMsg });
      messages.push({ role: 'assistant', content: 'I have the story context. How can I help?' });
    }

    for (var i = 0; i < recentMessages.length; i++) {
      messages.push({ role: recentMessages[i].role, content: recentMessages[i].content });
    }

    messages.push({ role: 'user', content: userMessage });

    // Attach token estimate as a property on the messages array
    var estimate = totalTokens();
    messages.tokenEstimate = estimate;
    messages.contextLimit = contextLimit;
    messages.trimmed = estimate !== totalTokens(); // flag if trimming occurred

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

  // ── Tone Presets ──────────────────────────────────────────

  var TONE_PRESETS = {
    noir: 'Write in a hard-boiled noir style. Use clipped sentences, world-weary narration, atmospheric descriptions of shadow and light, moral ambiguity, and a cynical but compelling voice.',
    whimsical: 'Write in a whimsical, lighthearted style. Use playful language, gentle humor, colorful imagery, and a warm, inviting tone. The world should feel magical and wonder-filled.',
    horror: 'Write in a horror style. Build dread through atmosphere, not gore. Use unsettling details, unreliable perceptions, creeping tension, and moments of genuine terror. Leave things to the imagination.',
    literary: 'Write in a literary fiction style. Focus on nuanced character interiority, precise imagery, layered metaphor, and prose that rewards re-reading. Prioritize emotional truth over plot mechanics.',
    gothic: 'Write in a gothic style. Emphasize brooding atmosphere, decaying grandeur, dark secrets, psychological intensity, and the tension between beauty and horror.',
    minimalist: 'Write in a minimalist style. Use short, declarative sentences. Let subtext do the heavy lifting. Every word must earn its place. Omit needless description.',
    pulp: 'Write in a pulpy adventure style. Use vivid action, bold characters, snappy dialogue, cliffhangers, and a breakneck pace. Prioritize excitement over subtlety.',
    fairy_tale: 'Write in a fairy tale style. Use "once upon a time" conventions, archetypal characters, moral lessons, magical transformations, and a storytelling voice that speaks directly to the reader.'
  };

  // ── Character Dialogue Samples ──────────────────────────

  function getCharacterDialogueSamples(characterName) {
    var editor = window.editor;
    if (!editor || !editor.state || !editor.state.parsedData || !characterName) return '';
    var knots = editor.state.parsedData.knots;
    var samples = [];

    for (var kn in knots) {
      var knot = knots[kn];
      var tags = knot.tags || [];
      var hasCharTag = false;
      for (var t = 0; t < tags.length; t++) {
        if (tags[t].toUpperCase().indexOf('CHARACTER:') === 0) {
          var charVal = tags[t].substring(10).trim();
          if (charVal.toLowerCase() === characterName.toLowerCase()) {
            hasCharTag = true;
            break;
          }
        }
      }
      if (!hasCharTag) continue;

      // Extract quoted dialogue lines from content
      var content = Array.isArray(knot.content) ? knot.content.join('\n') : (knot.content || '');
      var dialogueLines = content.match(/"[^"]{5,}"/g);
      if (dialogueLines && dialogueLines.length > 0) {
        samples.push('From ' + kn + ': ' + dialogueLines.slice(0, 3).join(' | '));
      }
      if (samples.length >= 3) break;
    }

    return samples.length > 0
      ? 'Existing dialogue samples for ' + characterName + ':\n' + samples.join('\n')
      : '';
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
      prompt: 'Expand the scene "{knotName}" with richer detail, sensory descriptions, and atmosphere.\n\n' +
        'Current content:\n```ink\n{knotSource}\n```\n\n' +
        'Rules:\n' +
        '- Keep ALL existing choices, diverts, tags, and variables exactly as they are.\n' +
        '- Add prose BEFORE the choices — do not change the choices themselves.\n' +
        '- Maintain the same === header and # TYPE tag.\n' +
        '- Return the complete expanded knot in a ```ink code block.',
      requiresKnot: true
    },
    add_choices: {
      label: 'Add Choices',
      icon: '\u2194\uFE0F',
      prompt: 'Add 2-3 meaningful choices to scene "{knotName}". Each new choice must lead to a new knot.\n\n' +
        'Current content:\n```ink\n{knotSource}\n```\n\n' +
        'Example output format:\n```ink\n=== {knotName} ===\n# TYPE: decision\n[existing prose preserved]\n* [Existing choice] -> existing_target\n* [New choice one] -> new_scene_a\n* [New choice two] -> new_scene_b\n\n=== new_scene_a ===\n# TYPE: plot\n[2-3 lines of prose]\n* [Choice] -> next\n\n=== new_scene_b ===\n# TYPE: plot\n[2-3 lines of prose]\n* [Choice] -> next\n```\n\n' +
        'Rules:\n' +
        '- Preserve ALL existing prose, choices, and tags in "{knotName}".\n' +
        '- Add new choices AFTER existing ones.\n' +
        '- Each new target knot must have a # TYPE tag, prose, and at least one exit.\n' +
        '- Use snake_case for new knot names.',
      requiresKnot: true
    },
    write_dialogue: {
      label: 'Write Dialogue',
      icon: '\uD83D\uDCAC',
      prompt: 'Write a dialogue scene for "{knotName}" between the characters present.\n\n' +
        'Current content:\n```ink\n{knotSource}\n```\n\n' +
        'Example dialogue in Ink:\n```ink\n=== talk_to_guard ===\n# TYPE: character\n# CHARACTER: Guard\n\n"Halt! State your business," the guard demands.\n\n* ["I\'m here to see the mayor."] -> mayor_visit\n* ["Just passing through."] -> pass_through\n* { has_letter } ["I have a letter for the captain."] -> deliver_letter\n```\n\n' +
        'Rules:\n' +
        '- Use quoted text for spoken dialogue.\n' +
        '- Choices should represent different dialogue responses.\n' +
        '- Include # CHARACTER tags for speakers.\n' +
        '- Each choice should lead to a meaningful different outcome.',
      requiresKnot: true
    },
    improve: {
      label: 'Improve',
      icon: '\u2B06\uFE0F',
      prompt: 'Improve the writing quality of scene "{knotName}". Enhance descriptions and tighten prose.\n\n' +
        'Current content:\n```ink\n{knotSource}\n```\n\n' +
        'Rules:\n' +
        '- Keep the SAME structure: same choices, same diverts, same variables, same tags.\n' +
        '- Only improve the PROSE — better word choices, clearer imagery, tighter sentences.\n' +
        '- Do NOT add or remove choices, diverts, or knots.\n' +
        '- Return the complete improved knot in a ```ink code block.',
      requiresKnot: true
    },
    continue_story: {
      label: 'Continue',
      icon: '\u27A1\uFE0F',
      prompt: 'Continue the story from scene "{knotName}". Write the next 1-3 scenes that follow.\n\n' +
        'Current content:\n```ink\n{knotSource}\n```\n\n' +
        'Rules:\n' +
        '- Each new knot needs === header, # TYPE tag, prose, and choices or a divert.\n' +
        '- New knots should connect logically from the current scene\'s choices/diverts.\n' +
        '- Use snake_case names that describe the scene.\n' +
        '- At least one new knot should offer meaningful player choices.',
      requiresKnot: true
    },
    summarize: {
      label: 'Summarize',
      icon: '\uD83D\uDCCB',
      prompt: 'Summarize scene "{knotName}" and explain how it connects to the broader story.\n\nCurrent content:\n```ink\n{knotSource}\n```',
      requiresKnot: true
    },
    fix_issues: {
      label: 'Fix Errors',
      icon: '\uD83D\uDD27',
      prompt: function () {
        var knotCtx = getSelectedKnotContext();
        if (!knotCtx) return null;
        var valCtx = getValidationContext();
        var issues = valCtx || 'No specific issues detected.';

        // Get all knot names for reference
        var allKnots = [];
        var ed = window.editor;
        if (ed && ed.state && ed.state.parsedData) {
          allKnots = Object.keys(ed.state.parsedData.knots);
        }

        return 'Fix the validation issues in scene "' + knotCtx.knotName + '".\n\n' +
          'Issues:\n' + issues + '\n\n' +
          'Current source:\n```ink\n' + knotCtx.knotSource + '\n```\n\n' +
          (allKnots.length > 0 ? 'Existing knots in story: ' + allKnots.join(', ') + '\n\n' : '') +
          'Example fix for "broken divert to nonexistent knot":\n' +
          'Before: * [Go to market] -> market_square  (market_square doesn\'t exist)\n' +
          'Fix A: Change to existing knot: * [Go to market] -> town_center\n' +
          'Fix B: Create it:\n```ink\n=== market_square ===\n# TYPE: hub\nThe market is bustling.\n* [Return] -> town_center\n```\n\n' +
          'Rules:\n' +
          '1. Return ONLY ```ink code — no explanation.\n' +
          '2. Make MINIMUM changes to fix the listed issues.\n' +
          '3. Preserve all existing prose, choices, tags, and variables.\n' +
          '4. For missing targets, prefer redirecting to an existing knot.\n' +
          '5. If creating a new knot, keep it minimal.';
      },
      requiresKnot: true
    },
    check_continuity: {
      label: 'Check Continuity',
      icon: '\uD83D\uDD0E',
      prompt: function () {
        var editor = window.editor;
        if (!editor || !editor.state || !editor.state.parsedData) return null;
        var knots = editor.state.parsedData.knots;
        var names = Object.keys(knots);

        // Build compact story summary
        var knotSummaries = [];
        for (var i = 0; i < names.length && i < 50; i++) {
          var k = knots[names[i]];
          var content = Array.isArray(k.content) ? k.content.join('\n') : (k.content || '');
          var firstLines = content.split('\n').slice(0, 3).join(' ').substring(0, 150);
          var targets = (k.choices || []).map(function (c) { return c.target; }).filter(Boolean).join(', ');
          knotSummaries.push(names[i] + ' [' + (k.type || '?') + ']' +
            (targets ? ' -> ' + targets : '') +
            ': ' + firstLines);
        }

        var varCtx = getVariableContext();
        var valCtx = getValidationContext();

        return 'Analyze this Ink interactive fiction story for STRUCTURAL continuity issues only.\n\n' +
          'ONLY report these categories of issues:\n' +
          '1. Variables declared (VAR) or set (~) but never read in any condition ({var}), or read but never set\n' +
          '2. Knots that are completely unreachable (no knot diverts or has a choice targeting them)\n' +
          '3. Non-ending knots that have zero exits (no choices and no diverts) — true dead ends\n' +
          '4. Diverts or choice targets pointing to knots that do not exist\n' +
          '5. Logical contradictions (e.g., a character dies in one path but appears alive in a later scene reachable from that path)\n\n' +
          'DO NOT report:\n' +
          '- Prose quality, writing style, sentence completeness, or subjective story criticism\n' +
          '- One-time choices (*) as bugs — they are intentional Ink syntax, not errors\n' +
          '- Knots "not connecting to a hub" — not all stories use hub architecture\n' +
          '- Ending knots having no exits — endings are supposed to have -> END and nothing else\n' +
          '- Missing features or suggestions for improvement\n' +
          '- Ink syntax issues (the validator handles those separately)\n\n' +
          'Story structure:\n' + knotSummaries.join('\n') + '\n\n' +
          (varCtx ? 'Variables:\n' + varCtx + '\n\n' : '') +
          (valCtx ? 'Known validation issues:\n' + valCtx + '\n\n' : '') +
          'OUTPUT FORMAT:\n' +
          '- If no issues: say "No continuity issues found."\n' +
          '- If issues found: one bullet per issue — "- [knot_or_var_name]: brief factual description"\n' +
          '- No code blocks, no fixes, no markdown headers. Under 10 lines total.';
      },
      requiresKnot: false
    },
    fix_continuity: {
      label: 'Fix Continuity',
      icon: '\u2699\uFE0F',
      prompt: function () {
        var editor = window.editor;
        if (!editor || !editor.state || !editor.state.parsedData) return null;
        var storyName = editor.state.fileName || '';
        var issueList = lastContinuityResult[storyName];
        if (!issueList) return null;

        // Get full source for only the knots mentioned in the issues
        var knots = editor.state.parsedData.knots;
        var mentionedSources = [];
        var names = Object.keys(knots);
        for (var i = 0; i < names.length; i++) {
          // Check if this knot is mentioned in the issue list
          if (issueList.indexOf(names[i]) !== -1) {
            mentionedSources.push(editor.getKnotSource(names[i]));
          }
        }

        // Also include full story structure so AI understands what exists
        var knots = editor.state.parsedData.knots;
        var names = Object.keys(knots);
        var allKnotsList = names.map(function (n) {
          var k = knots[n];
          var targets = (k.choices || []).map(function (c) { return c.target; }).filter(Boolean);
          var divs = (k.diverts || []).filter(function (d) { return d !== 'END'; });
          var exits = targets.concat(divs);
          return n + ' [' + (k.type || '?') + ']' + (exits.length > 0 ? ' -> ' + exits.join(', ') : '') +
            ((k.diverts || []).indexOf('END') > -1 ? ' -> END' : '');
        }).join('\n');

        return 'Fix ONLY the specific continuity issues listed below. Do not change anything else.\n\n' +
          'ISSUES TO FIX:\n' + issueList + '\n\n' +
          'FULL STORY STRUCTURE (do not modify knots not listed in issues):\n' + allKnotsList + '\n\n' +
          (mentionedSources.length > 0
            ? 'CURRENT SOURCE for affected knots:\n```ink\n' + mentionedSources.join('\n\n') + '\n```\n\n'
            : '') +
          'STRICT RULES:\n' +
          '1. Output corrected Ink code ONLY for knots explicitly named in the issues list.\n' +
          '2. Do NOT output knots that are not broken — they must remain exactly as they are.\n' +
          '3. Do NOT remove any existing endings (knots with -> END). Endings are intentional.\n' +
          '4. Do NOT remove any existing choices or diverts unless the issue specifically requires it.\n' +
          '5. Every non-ending knot MUST have at least one exit (choice or divert). Do NOT create dead ends.\n' +
          '6. If a fix requires adding a new target knot, include its full definition.\n' +
          '7. Preserve all existing content, prose, tags, and variables in affected knots.\n' +
          '8. Only make the MINIMUM change needed to resolve each listed issue.\n' +
          '9. Wrap output in ```ink code blocks.';
      },
      requiresKnot: false
    }
  };

  function resolveActionPrompt(actionId) {
    var action = PREDEFINED_ACTIONS[actionId];
    if (!action) return null;

    // Support function-based prompts (for dynamic context like fix_issues, check_continuity)
    if (typeof action.prompt === 'function') {
      return action.prompt();
    }

    var prompt = action.prompt;
    var knotCtx = getSelectedKnotContext();

    if (knotCtx) {
      prompt = prompt.replace(/\{knotName\}/g, knotCtx.knotName);
      prompt = prompt.replace(/\{knotSource\}/g, knotCtx.knotSource);

      // Character voice: inject dialogue samples for write_dialogue
      if (actionId === 'write_dialogue') {
        var knot = window.editor && window.editor.state && window.editor.state.parsedData &&
          window.editor.state.parsedData.knots[knotCtx.knotName];
        if (knot) {
          var tags = knot.tags || [];
          var charSamples = [];
          for (var t = 0; t < tags.length; t++) {
            if (tags[t].toUpperCase().indexOf('CHARACTER:') === 0) {
              var charName = tags[t].substring(10).trim();
              var samples = getCharacterDialogueSamples(charName);
              if (samples) charSamples.push(samples);
            }
          }
          if (charSamples.length > 0) {
            prompt += '\n\n' + charSamples.join('\n\n') +
              '\n\nMaintain each character\'s established voice and speech patterns.';
          }
        }
      }
    } else if (action.requiresKnot) {
      return null;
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

      // Fix issues if there are validation problems for this knot
      if (st.validationResults) {
        var hasKnotIssues = (st.validationResults.errors || []).some(function (e) { return e.knot === st.selectedKnot; }) ||
          (st.validationResults.warnings || []).some(function (w) { return w.knot === st.selectedKnot; });
        if (hasKnotIssues) actions.push('fix_issues');
      }
    }

    // Continuity checker for stories with 3+ knots
    var knotCount = Object.keys(st.parsedData.knots).length;
    if (knotCount >= 3) {
      actions.push('check_continuity');
      // Show fix button only if a check was run and found issues
      if (lastContinuityResult[st.fileName]) actions.push('fix_continuity');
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

    addMessage(storyName, 'user', prompt);

    var systemPrompt = buildSystemPrompt(settings);
    var messages = buildContextMessages(storyName, prompt, storyBible, settings);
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

  // ── Send Chat Message ────────────────────────────────────

  function sendChat(storyName, userMessage, settings, storyBible, callbacks) {
    addMessage(storyName, 'user', userMessage);

    var systemPrompt = buildSystemPrompt(settings);
    var messages = buildContextMessages(storyName, userMessage, storyBible, settings);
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

  // ── Action Suggestions ────────────────────────────────────

  function suggestActions() {
    var editor = window.editor;
    if (!editor || !editor.state || !editor.state.parsedData) return ['generate_story'];

    var st = editor.state;
    var knots = st.parsedData.knots || {};
    var knotCount = Object.keys(knots).length;

    // No story loaded
    if (knotCount === 0) return ['generate_story'];

    var knot = st.selectedKnot ? knots[st.selectedKnot] : null;

    // No knot selected — suggest story-level actions
    if (!knot) return ['generate_story', 'check_continuity'];

    var scores = {};
    var content = Array.isArray(knot.content) ? knot.content.join('\n') : (knot.content || '');
    var wordCount = content.replace(/#[^\n]*/g, '').replace(/[~*+\->={}\[\]]/g, ' ').trim().split(/\s+/).filter(function (w) { return w.length > 0; }).length;
    var choices = knot.choices || [];
    var diverts = knot.diverts || [];
    var hasExit = choices.length > 0 || diverts.length > 0;

    // Check for validation errors on this knot
    var valResults = st.validationResults || { errors: [], warnings: [] };
    var knotErrors = (valResults.errors || []).filter(function (e) { return e.knot === st.selectedKnot; });

    // Score actions
    if (knotErrors.length > 0) scores.fix_issues = 10;
    if (!hasExit) scores.add_choices = 9;
    else if (choices.length < 2) scores.add_choices = 5;
    if (wordCount < 20) scores.expand_scene = 8;
    else if (wordCount < 50) scores.expand_scene = 4;
    if (wordCount > 30) scores.improve = 3;
    if (hasExit) scores.continue_story = 4;
    if (choices.length > 0) scores.write_dialogue = 3;
    scores.summarize = 1;

    // Sort by score descending, take top 3
    var sorted = Object.keys(scores).sort(function (a, b) { return scores[b] - scores[a]; });
    return sorted.slice(0, 3);
  }

  // ── Token Estimation ──────────────────────────────────────

  function estimateTokens(text) {
    if (!text) return 0;
    return Math.ceil(text.length / 3.5);
  }

  var MODEL_CONTEXT_LIMITS = {
    'claude-sonnet-4-6': 200000,
    'claude-opus-4-6': 200000,
    'claude-haiku-4-5-20251001': 200000,
    'gpt-4o': 128000,
    'gpt-4o-mini': 128000,
    'gpt-4.1': 1000000,
    'gpt-4.1-mini': 1000000,
    'gpt-4.1-nano': 1000000,
    'gemini-2.5-flash': 1000000,
    'gemini-2.5-pro': 1000000
  };

  function getContextLimit(model) {
    return MODEL_CONTEXT_LIMITS[model] || 32000;
  }

  // ── Public API ───────────────────────────────────────────

  window.ai = {
    buildSystemPrompt: buildSystemPrompt,
    buildContextMessages: buildContextMessages,
    getSelectedKnotContext: getSelectedKnotContext,
    getStoryOverview: getStoryOverview,
    getVariableContext: getVariableContext,
    getValidationContext: getValidationContext,
    getCharacterDialogueSamples: getCharacterDialogueSamples,

    addMessage: addMessage,
    loadConversation: loadConversation,
    clearConversation: clearConversation,
    getRecentMessages: getRecentMessages,

    autoExtractStoryBible: autoExtractStoryBible,

    DEFAULT_SYSTEM_PROMPT: INK_REFERENCE,
    PREDEFINED_ACTIONS: PREDEFINED_ACTIONS,
    TONE_PRESETS: TONE_PRESETS,
    setContinuityResult: function (storyName, result) { lastContinuityResult[storyName] = result; },
    clearContinuityResult: function (storyName) { delete lastContinuityResult[storyName]; },
    suggestActions: suggestActions,
    getDynamicActions: getDynamicActions,
    resolveActionPrompt: resolveActionPrompt,
    executeAction: executeAction,
    sendChat: sendChat,

    estimateTokens: estimateTokens,
    getContextLimit: getContextLimit,
    MODEL_CONTEXT_LIMITS: MODEL_CONTEXT_LIMITS,
    INK_REFERENCE: INK_REFERENCE
  };

  console.log('[TellStory] ai.js loaded');
})();
