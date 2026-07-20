/* ============================================================
   TellStory AI — Context Assembly
   Gathers editor state, story variables, knot neighborhoods,
   and validation info into context for AI prompts.
   NEVER bypassed — every AI call goes through this layer.
   ============================================================ */
(function () {
  'use strict';

  // ── Variable Context ──────────────────────────────────

  function getVariableContext() {
    var editor = window.editor;
    if (!editor || !editor.state || !editor.state.parsedData) return '';
    var knots = editor.state.parsedData.knots;
    var names = Object.keys(knots);
    if (names.length === 0) return '';

    var vars = {};

    for (var i = 0; i < names.length; i++) {
      var knot = knots[names[i]];
      var kName = names[i];

      var vSet = knot.variablesSet || knot.variables || [];
      for (var s = 0; s < vSet.length; s++) {
        var sv = typeof vSet[s] === 'string' ? vSet[s] : (vSet[s].name || '');
        if (!sv) continue;
        if (!vars[sv]) vars[sv] = { initial: null, setIn: [], readIn: [] };
        if (vars[sv].setIn.indexOf(kName) === -1) vars[sv].setIn.push(kName);
      }

      var vRead = knot.variablesRead || [];
      for (var r = 0; r < vRead.length; r++) {
        var rv = typeof vRead[r] === 'string' ? vRead[r] : (vRead[r].name || '');
        if (!rv) continue;
        if (!vars[rv]) vars[rv] = { initial: null, setIn: [], readIn: [] };
        if (vars[rv].readIn.indexOf(kName) === -1) vars[rv].readIn.push(kName);
      }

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

  // ── Character Worksheet Context ───────────────────────────

  function getCharacterWorksheetContext(knotName) {
    if (!window.characterStudioData) return '';
    var sceneContext = knotName ? window.characterStudioData.buildContextForScene(knotName) : '';
    if (sceneContext) return sceneContext;
    return window.characterStudioData.buildAllContext(6) || '';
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

    var visited = {};
    visited[name] = 0;
    var queue = [{ name: name, hop: 0 }];
    var neighbors = [];

    var reverseAdj = {};
    for (var kn in allKnots) {
      var kChoices = allKnots[kn].choices || [];
      var kDiverts = allKnots[kn].diverts || [];
      for (var ci = 0; ci < kChoices.length; ci++) {
        var ct = kChoices[ci].target;
        if (ct && ct !== 'END' && ct !== 'DONE') {
          if (!reverseAdj[ct]) reverseAdj[ct] = [];
          if (reverseAdj[ct].indexOf(kn) === -1) reverseAdj[ct].push(kn);
        }
      }
      for (var di = 0; di < kDiverts.length; di++) {
        var dt = kDiverts[di];
        if (dt !== 'END' && dt !== 'DONE') {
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

      var outgoing = (curKnot.diverts || []).slice();
      var curChoices = curKnot.choices || [];
      for (var oi = 0; oi < curChoices.length; oi++) {
        if (curChoices[oi].target && outgoing.indexOf(curChoices[oi].target) === -1) {
          outgoing.push(curChoices[oi].target);
        }
      }

      var incoming = reverseAdj[current.name] || [];
      var allAdj = outgoing.concat(incoming);
      for (var ai = 0; ai < allAdj.length; ai++) {
        var adjName = allAdj[ai];
        if (adjName === 'END' || adjName === 'DONE' || visited[adjName] !== undefined || !allKnots[adjName]) continue;
        if (neighbors.length >= MAX_NEIGHBORS) break;

        var hopLevel = current.hop + 1;
        visited[adjName] = hopLevel;
        queue.push({ name: adjName, hop: hopLevel });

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

  // ── Story Overview ──────────────────────────────────────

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

  // ── Story Graph Map ──────────────────────────────────────
  // Compact representation: knot_name [type] -> target1, target2

  function getStoryGraphMap() {
    var editor = window.editor;
    if (!editor || !editor.state || !editor.state.parsedData) return '';
    var knots = editor.state.parsedData.knots;
    var names = Object.keys(knots);
    if (names.length === 0) return '';

    var lines = [];
    for (var i = 0; i < names.length; i++) {
      var knot = knots[names[i]];
      var type = knot.type || 'plot';

      // Collect all exit targets (choices + diverts, deduplicated)
      var targets = {};
      var choices = knot.choices || [];
      for (var ci = 0; ci < choices.length; ci++) {
        if (choices[ci].target) targets[choices[ci].target] = true;
      }
      var diverts = knot.diverts || [];
      for (var di = 0; di < diverts.length; di++) {
        targets[diverts[di]] = true;
      }

      var targetList = Object.keys(targets);
      var line = names[i] + ' [' + type + ']';
      if (targetList.length > 0) {
        line += ' \u2192 ' + targetList.join(', ');
      }
      lines.push(line);
    }
    return lines.join('\n');
  }

  // ── Compact VAR List ──────────────────────────────────────

  function getCompactVarList() {
    var editor = window.editor;
    if (!editor || !editor.state || !editor.state.parsedData) return '';
    var vars = editor.state.parsedData.variables || {};
    var parts = [];
    for (var v in vars) {
      if (vars.hasOwnProperty(v)) {
        parts.push(v + ' = ' + (vars[v].initial || '0'));
      }
    }
    return parts.length > 0 ? parts.join(', ') : '';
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

  // ── Publish Manuscript Context ───────────────────────────

  function getPublishManuscriptContext() {
    var isPublish = window.workspace && window.workspace.getActive && window.workspace.getActive() === 'publish';
    if (!isPublish || !window.publishWorkspace || !window.publishModel) return '';
    var project = window.publishWorkspace.getProject ? window.publishWorkspace.getProject() : null;
    if (!project) return '';
    project = window.publishModel.normalizeProject(project);
    var chapter = window.publishWorkspace.getCurrentChapter ? window.publishWorkspace.getCurrentChapter() : null;
    var meta = project.metadata || {};
    var stats = window.publishModel.stats(project);
    var lines = [
      '--- Publish Manuscript Context ---',
      'The user is working in TellStory Publish Mode for a book/manuscript. Treat requests as book-writing, editing, export, or publishing workflow requests unless they clearly ask about Ink/Graph mode.',
      'Publish view: ' + (window.publishWorkspace.getPublishView ? window.publishWorkspace.getPublishView() : 'unknown'),
      'Title: ' + (meta.title || 'Untitled Book'),
      meta.author ? 'Author: ' + meta.author : '',
      meta.subtitle ? 'Subtitle: ' + meta.subtitle : '',
      meta.series || meta.volume ? 'Series: ' + [meta.series, meta.volume].filter(Boolean).join(' ') : '',
      'Stats: ' + stats.chapters + ' chapters, ' + stats.words + ' words, ~' + stats.kindlePages + ' Kindle pages'
    ];
    if (meta.description) lines.push('Description: ' + meta.description);
    if (chapter) {
      lines.push('Current chapter: ' + (chapter.title || 'Untitled Chapter') + ' (' + (chapter.status || 'draft') + ')');
      lines.push('Current chapter words: ' + window.publishModel.wordCount(chapter.bodyMarkdown || ''));
      var body = chapter.bodyMarkdown || '';
      if (body.length > 3500) body = body.substring(0, 3500) + '\n...(chapter truncated)';
      lines.push('Current chapter markdown:\n' + '```markdown' + '\n' + body + '\n' + '```');
    }
    var editorEl = document.getElementById('publish-editor');
    if (editorEl && editorEl.selectionStart !== editorEl.selectionEnd) {
      var selected = editorEl.value.substring(editorEl.selectionStart || 0, editorEl.selectionEnd || 0);
      if (selected) lines.push('Selected manuscript text:\n' + '```markdown' + '\n' + selected + '\n' + '```');
    }
    return lines.filter(Boolean).join('\n');
  }

  // ── Build Context Messages ────────────────────────────────

  function buildContextMessages(storyName, userMessage, lore, settings) {
    var conv = (window.ai && window.ai.getConversationCache) ? window.ai.getConversationCache(storyName) : { messages: [], summary: '' };
    var model = (settings && settings.model) || '';
    var contextLimit = getContextLimit(model);
    var tokenBudget = Math.floor(contextLimit * 0.8);

    var lorePart = '';
    if (lore) {
      var loreParts = [];
      if (lore.characters) loreParts.push('Characters: ' + lore.characters);
      if (lore.setting) loreParts.push('Setting: ' + lore.setting);
      if (lore.tone) loreParts.push('Tone: ' + lore.tone);
      if (lore.plotPoints) loreParts.push('Plot: ' + lore.plotPoints);
      if (lore.conventions) loreParts.push('Conventions: ' + lore.conventions);
      if (lore.custom) loreParts.push('Notes: ' + lore.custom);
      if (loreParts.length > 0) lorePart = '--- Story Lore ---\n' + loreParts.join('\n');
    }

    var overview = getStoryOverview() || '';
    var graphMap = getStoryGraphMap() || '';
    var varCtx = getVariableContext() || '';
    var valCtx = getValidationContext() || '';
    var publishCtx = getPublishManuscriptContext() || '';

    var contextDepth = (settings && settings.contextDepth) || 2;
    var knotCtx = getSelectedKnotContext(contextDepth);

    var knotPart = '';
    var neighborParts = [];
    if (knotCtx) {
      knotPart = '--- Selected Scene: ' + knotCtx.knotName + ' ---\n' + knotCtx.knotSource;
      for (var ni = 0; ni < knotCtx.neighbors.length; ni++) {
        var n = knotCtx.neighbors[ni];
        var label = n.depth === 1 ? 'Connected' : 'Nearby (' + n.depth + ' hops)';
        neighborParts.push({ text: '--- ' + label + ': ' + n.name + ' ---\n' + n.source, depth: n.depth });
      }
    }
    var characterCtx = getCharacterWorksheetContext(knotCtx && knotCtx.knotName) || '';

    var summaryText = conv.summary || '';
    var recentMessages = conv.messages.slice(-10);

    function totalTokens() {
      var total = estimateTokens(userMessage) + estimateTokens(lorePart) +
        estimateTokens(overview ? '--- Story Overview ---\n' + overview : '') +
        estimateTokens(graphMap ? '--- Story Structure ---\n' + graphMap : '') +
        estimateTokens(varCtx ? '--- Story Variables ---\n' + varCtx : '') +
        estimateTokens(valCtx ? '--- Validation Issues ---\n' + valCtx : '') +
        estimateTokens(publishCtx) +
        estimateTokens(characterCtx ? '--- Character Worksheets ---\n' + characterCtx : '') +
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
    // 2. Drop all neighbors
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
    // 6. Drop variable context (graph map stays — it's more useful for valid diverts)
    if (totalTokens() > tokenBudget) {
      varCtx = '';
    }
    // 7. Drop graph map (last resort — only for very small context windows)
    if (totalTokens() > tokenBudget) {
      graphMap = '';
    }

    var contextParts = [];
    if (lorePart) contextParts.push(lorePart);
    if (overview) contextParts.push('--- Story Overview ---\n' + overview);
    if (graphMap) contextParts.push('--- Story Structure ---\n' + graphMap);
    if (varCtx) contextParts.push('--- Story Variables ---\n' + varCtx);
    if (valCtx) contextParts.push('--- Validation Issues ---\n' + valCtx);
    if (publishCtx) contextParts.push(publishCtx);
    if (characterCtx) contextParts.push('--- Character Worksheets ---\n' + characterCtx);
    if (knotPart) contextParts.push(knotPart);
    if (neighborParts.length > 0) {
      contextParts.push(neighborParts.map(function (p) { return p.text; }).join('\n'));
    }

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

    var estimate = totalTokens();
    messages.tokenEstimate = estimate;
    messages.contextLimit = contextLimit;

    return messages;
  }

  // ── Build Prompt Context ─────────────────────────────────
  // Assembles the ctx object used by aiPrompts.resolvePrompt()

  function buildPromptContext(opts) {
    opts = opts || {};
    var editor = window.editor;
    var knotCtx = getSelectedKnotContext();
    var allKnots = {};
    var allKnotNames = [];

    if (editor && editor.state && editor.state.parsedData) {
      allKnots = editor.state.parsedData.knots || {};
      allKnotNames = Object.keys(allKnots);
    }

    // Build varDecls and knotSummary for fix_compile command
    var varDecls = '';
    var knotSummary = '';
    if (opts.issueMessage && editor && editor.state && editor.state.parsedData) {
      var pd = editor.state.parsedData;
      var vars = pd.variables || {};
      for (var v in vars) {
        if (vars.hasOwnProperty(v)) {
          varDecls += 'VAR ' + v + ' = ' + (vars[v].initial || '0') + '\n';
        }
      }
      var kNames = Object.keys(pd.knots || {});
      for (var ki = 0; ki < kNames.length; ki++) {
        var k = pd.knots[kNames[ki]];
        var kLines = (k.rawSource || '').split('\n').slice(0, 5);
        knotSummary += kLines.join('\n') + '\n...\n\n';
        if (knotSummary.length > 3000) {
          knotSummary += '(' + (kNames.length - ki - 1) + ' more knots)\n';
          break;
        }
      }
    }

    // Build dangling targets and typeHint for co-write
    var danglingTargets = [];
    var typeHint = '';
    if (opts.cowrite && knotCtx) {
      var knotSource = knotCtx.knotSource || '';
      var divertRe = /->\s*(\w+)/g;
      var dm;
      while ((dm = divertRe.exec(knotSource)) !== null) {
        var target = dm[1];
        if (target !== 'END' && target !== 'DONE' && !allKnots[target]) {
          danglingTargets.push(target);
        }
      }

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
    }

    var startKnot = (editor && editor.state && editor.state.parsedData) ? (editor.state.parsedData.startKnot || 'start') : 'start';

    // Get selected text from Writer textarea (if any)
    var selectedText = '';
    if (window.writerPanel && window.writerPanel.getSelectedText) {
      selectedText = window.writerPanel.getSelectedText();
    }
    var publishEl = document.getElementById('publish-editor');
    if ((!selectedText || !selectedText.trim()) && publishEl && publishEl.selectionStart !== publishEl.selectionEnd) {
      selectedText = publishEl.value.substring(publishEl.selectionStart || 0, publishEl.selectionEnd || 0);
    }

    // Get character list for template variable
    var characterList = [];
    for (var cn in allKnots) {
      if (!allKnots.hasOwnProperty(cn)) continue;
      var ctags = allKnots[cn].tags || [];
      for (var ct = 0; ct < ctags.length; ct++) {
        if (ctags[ct].toUpperCase().indexOf('CHARACTER:') === 0) {
          var charName = ctags[ct].substring(10).trim();
          if (characterList.indexOf(charName) === -1) characterList.push(charName);
        }
      }
    }

    // Get chapter name for current knot
    var chapterName = '';
    if (knotCtx && editor && editor.state && editor.state.parsedData && editor.state.parsedData._chapterMap) {
      chapterName = editor.state.parsedData._chapterMap[(knotCtx && knotCtx.knotName) || ''] || '';
    }
    var characterWorksheetContext = getCharacterWorksheetContext((knotCtx && knotCtx.knotName) || opts.knotName || '');

    var activeCharacterWorksheet = '';
    if (window.characterStudioData && window.characterStudioActiveId) {
      var activeWorksheet = null;
      if (window.characterStudioActiveScope === 'global' && window.characterStudioData.getGlobalCharacter) {
        activeWorksheet = window.characterStudioData.getGlobalCharacter(window.characterStudioActiveGlobalId || window.characterStudioActiveId);
      } else if (window.characterStudioData.getWorksheet) {
        activeWorksheet = window.characterStudioData.getWorksheet(window.characterStudioActiveId);
      }
      activeCharacterWorksheet = activeWorksheet ? window.characterStudioData.summarizeWorksheet(activeWorksheet) : '';
    }

    return {
      knotName: (knotCtx && knotCtx.knotName) || opts.knotName || '',
      knotSource: (knotCtx && knotCtx.knotSource) || (opts.knotName && editor && editor.getKnotSource ? editor.getKnotSource(opts.knotName) : '') || '',
      knotCtx: knotCtx,
      startKnot: startKnot,
      storyOverview: getStoryOverview(),
      storyGraphMap: getStoryGraphMap(),
      compactVarList: getCompactVarList(),
      validationContext: getValidationContext(),
      variableContext: getVariableContext(),
      allKnotNames: allKnotNames,
      allKnots: allKnots,
      issueMessage: opts.issueMessage || '',
      wordCountTarget: opts.wordCountTarget || null,
      outline: opts.outline || '',
      wizardState: opts.wizardState || null,
      refinePreviousInk: opts.refinePreviousInk || '',
      refinement: opts.refinement || '',
      compileErrors: opts.compileErrors || [],
      inkCode: opts.inkCode || '',
      danglingTargets: danglingTargets,
      typeHint: typeHint,
      varDecls: varDecls,
      knotSummary: knotSummary,
      lastContinuityResult: (window.ai && window.ai.getContinuityResult) ? window.ai.getContinuityResult(opts.storyName || '') : null,
      selectedText: selectedText,
      characters: characterList.join(', '),
      characterWorksheetContext: characterWorksheetContext,
      activeCharacterWorksheet: activeCharacterWorksheet,
      chapterName: chapterName,
      publishManuscriptContext: getPublishManuscriptContext()
    };
  }

  // ── Public API ─────────────────────────────────────────────

  window.aiContext = {
    getVariableContext: getVariableContext,
    getValidationContext: getValidationContext,
    getCharacterWorksheetContext: getCharacterWorksheetContext,
    getSelectedKnotContext: getSelectedKnotContext,
    getStoryOverview: getStoryOverview,
    getStoryGraphMap: getStoryGraphMap,
    getCompactVarList: getCompactVarList,
    getPublishManuscriptContext: getPublishManuscriptContext,
    buildContextMessages: buildContextMessages,
    buildPromptContext: buildPromptContext,
    estimateTokens: estimateTokens,
    getContextLimit: getContextLimit,
    MODEL_CONTEXT_LIMITS: MODEL_CONTEXT_LIMITS
  };

})();
