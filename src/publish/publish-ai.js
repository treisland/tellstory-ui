/* ============================================================
   TellStory Publish AI
   Focused manuscript assistant for Publish Mode.
   Exposes: window.publishAI
   ============================================================ */
(function () {
  'use strict';

  var ACTIONS = [
    { id: 'adapt_chapter', label: 'Adapt Chapter', applyMode: 'insert', instruction: 'Adapt the current TellStory-derived manuscript chapter into polished, linear book prose. Remove interactive/game language, preserve important story facts, and return only manuscript-ready Markdown.' },
    { id: 'rewrite_selection', label: 'Rewrite Selection', applyMode: 'replace', instruction: 'Rewrite the selected manuscript text for stronger prose while preserving meaning, continuity, POV, and tense. Return only the replacement Markdown.' },
    { id: 'expand_chapter', label: 'Expand Chapter', applyMode: 'insert', instruction: 'Expand the current chapter with richer scene prose, clearer transitions, sensory detail, and stronger emotional beats. Preserve headings and return manuscript-ready Markdown.' },
    { id: 'review_manuscript', label: 'Review', applyMode: 'review', instruction: 'Review the manuscript for Kindle-readiness. Flag structure, pacing, missing transitions, weak openings, repeated exposition, heading issues, and export risks. Return concise, actionable notes.' },
    { id: 'book_description', label: 'Book Description', applyMode: 'description', instruction: 'Write a compelling Kindle product description using the book metadata and manuscript context. Avoid spoilers, keep it sales-ready, and return 2-4 short paragraphs.' }
  ];

  var activeAction = 'adapt_chapter';
  var running = false;
  var lastProposal = '';
  var currentRequest = null;
  var els = {};

  function $(id) { return document.getElementById(id); }

  function getAction(id) {
    for (var i = 0; i < ACTIONS.length; i++) if (ACTIONS[i].id === id) return ACTIONS[i];
    return ACTIONS[0];
  }

  function wordCount(text) {
    if (window.publishModel && window.publishModel.wordCount) return window.publishModel.wordCount(text || '');
    var clean = String(text || '').trim();
    return clean ? clean.split(/\s+/).filter(Boolean).length : 0;
  }

  function outlineText(project) {
    if (!window.publishModel || !window.publishModel.extractOutline) return '';
    return window.publishModel.extractOutline(project).map(function (item) {
      var indent = item.level > 1 ? new Array(item.level).join('  ') : '';
      return indent + '- ' + item.title;
    }).slice(0, 80).join('\n');
  }

  function chapterSummary(chapter) {
    if (!chapter) return 'No current chapter selected.';
    return [
      'Title: ' + (chapter.title || 'Untitled Chapter'),
      'Status: ' + (chapter.status || 'draft'),
      'Included in export: ' + (chapter.include === false ? 'no' : 'yes'),
      'Source: ' + (chapter.sourceType || 'manual') + (chapter.sourceId ? ' / ' + chapter.sourceId : ''),
      'Words: ' + wordCount(chapter.bodyMarkdown || '')
    ].join('\n');
  }

  function buildContext(project, chapter, selectedText) {
    project = window.publishModel ? window.publishModel.normalizeProject(project) : (project || {});
    var meta = project.metadata || {};
    var storyOverview = '';
    try { storyOverview = window.ai && window.ai.getStoryOverview ? window.ai.getStoryOverview() : ''; } catch (e) { storyOverview = ''; }
    return {
      title: meta.title || 'Untitled Book',
      subtitle: meta.subtitle || '',
      author: meta.author || '',
      series: meta.series || '',
      volume: meta.volume || '',
      description: meta.description || '',
      frontMatter: project.frontMatter || '',
      backMatter: project.backMatter || '',
      outline: outlineText(project),
      chapterSummary: chapterSummary(chapter),
      chapterMarkdown: chapter ? (chapter.bodyMarkdown || '') : '',
      selectedText: selectedText || '',
      storyOverview: storyOverview || '',
      stats: window.publishModel && window.publishModel.stats ? window.publishModel.stats(project) : null
    };
  }

  function buildPrompt(actionId, project, chapter, selectedText, userInstructions) {
    var action = getAction(actionId);
    var ctx = buildContext(project, chapter, selectedText);
    var stats = ctx.stats ? (ctx.stats.chapters + ' chapters, ' + ctx.stats.words + ' words') : 'No stats available';
    var parts = [
      'You are helping draft a Kindle-ready book manuscript inside TellStory Publish Mode.', '',
      'Action: ' + action.label, action.instruction, '',
      'Rules:',
      '- Return only the requested proposal content unless the action asks for review notes.',
      '- Preserve Markdown headings when rewriting manuscript prose.',
      '- Do not invent irreversible plot facts that conflict with the provided context.',
      '- Keep the result suitable for a prose book manuscript, not interactive fiction.', '',
      'Book metadata:',
      'Title: ' + ctx.title,
      ctx.subtitle ? 'Subtitle: ' + ctx.subtitle : '',
      ctx.author ? 'Author: ' + ctx.author : '',
      ctx.series || ctx.volume ? 'Series: ' + [ctx.series, ctx.volume].filter(Boolean).join(' ') : '',
      ctx.description ? 'Current description: ' + ctx.description : '',
      'Manuscript stats: ' + stats, '',
      'Manuscript outline:', ctx.outline || '(No outline yet)', '',
      'Current chapter:', ctx.chapterSummary, '',
      selectedText ? 'Selected text:\n```markdown\n' + selectedText + '\n```' : 'Selected text: (none)', '',
      'Current chapter markdown:', '```markdown\n' + (ctx.chapterMarkdown || '') + '\n```'
    ];
    if (ctx.storyOverview) parts.push('', 'TellStory source overview:', ctx.storyOverview);
    if (userInstructions) parts.push('', 'User instructions:', userInstructions);
    return parts.filter(function (part) { return part !== ''; }).join('\n');
  }

  function cleanupProposal(text) {
    text = String(text || '').trim();
    var m = text.match(/^```(?:markdown|md|text)?\s*([\s\S]*?)\s*```$/i);
    if (m) text = m[1].trim();
    return text.replace(/^Here(?:'|’)s (?:the )?(?:draft|proposal|rewrite):\s*/i, '').trim();
  }

  function getSelectedText() {
    var editor = $('publish-editor');
    if (!editor) return '';
    return editor.value.substring(editor.selectionStart || 0, editor.selectionEnd || 0);
  }

  function getCurrentChapter() {
    if (window.publishWorkspace && window.publishWorkspace.getCurrentChapter) return window.publishWorkspace.getCurrentChapter();
    var project = window.publishWorkspace && window.publishWorkspace.getProject ? window.publishWorkspace.getProject() : null;
    return project && project.chapters && project.chapters[0] ? project.chapters[0] : null;
  }

  function providerReady(settings) {
    settings = settings || {};
    var provider = settings.provider || 'anthropic';
    var cfg = settings.providers && settings.providers[provider] || {};
    if (provider === 'ollama') return true;
    return !!cfg.apiKey;
  }

  function runAction(actionId, opts, callbacks) {
    opts = opts || {}; callbacks = callbacks || {};
    if (!window.aiStore || !window.aiProviders) {
      var missing = new Error('AI settings are not loaded yet.');
      if (callbacks.onError) callbacks.onError(missing);
      return Promise.reject(missing);
    }
    var project = opts.project || (window.publishWorkspace && window.publishWorkspace.getProject ? window.publishWorkspace.getProject() : null);
    var chapter = opts.chapter || getCurrentChapter();
    var selectedText = opts.selectedText !== undefined ? opts.selectedText : getSelectedText();
    var prompt = buildPrompt(actionId, project, chapter, selectedText, opts.instructions || '');
    var action = getAction(actionId);

    return window.aiStore.getSettings().then(function (settings) {
      if (!providerReady(settings)) throw new Error('Configure an AI provider/API key in Settings before running Publish AI.');
      var provider = settings.provider || 'anthropic';
      var cfg = settings.providers && settings.providers[provider] || {};
      var text = '';
      running = true;
      currentRequest = window.aiProviders.stream({
        provider: provider, apiKey: cfg.apiKey, baseUrl: cfg.baseUrl, model: settings.model,
        system: 'You are a careful book manuscript assistant for TellStory Publish Mode. Draft proposals only; never claim to have changed the manuscript.',
        messages: [{ role: 'user', content: prompt }],
        temperature: settings.temperature === undefined ? 0.7 : settings.temperature,
        maxTokens: Math.max(700, settings.maxTokens || 2400)
      }, function (chunk) {
        if (chunk && chunk.type === 'text') { text += chunk.content; if (callbacks.onChunk) callbacks.onChunk(chunk.content, text); }
      }, function (result) {
        running = false; currentRequest = null;
        lastProposal = cleanupProposal((result && result.text) || text);
        if (callbacks.onDone) callbacks.onDone({ text: lastProposal, rawText: (result && result.text) || text, action: action });
      }, function (err) {
        running = false; currentRequest = null;
        if (callbacks.onError) callbacks.onError(err);
      });
      return currentRequest;
    }).catch(function (err) { running = false; if (callbacks.onError) callbacks.onError(err); throw err; });
  }

  function cacheEls() {
    els.panel = $('publish-ai-panel'); els.status = $('publish-ai-status'); els.instructions = $('publish-ai-instructions');
    els.run = $('publish-ai-run'); els.result = $('publish-ai-result'); els.replace = $('publish-ai-replace');
    els.insert = $('publish-ai-insert'); els.description = $('publish-ai-description'); els.copy = $('publish-ai-copy');
  }

  function setStatus(text, tone) {
    if (!els.status) return;
    els.status.textContent = text || '';
    els.status.setAttribute('data-tone', tone || 'idle');
  }

  function setBusy(isBusy) {
    running = !!isBusy;
    if (els.run) els.run.disabled = running;
    if (els.run) els.run.textContent = running ? 'Working...' : 'Run';
    setStatus(running ? 'Drafting proposal...' : 'Ready', running ? 'running' : 'idle');
  }

  function renderActions() {
    var buttons = document.querySelectorAll('[data-publish-ai-action]');
    for (var i = 0; i < buttons.length; i++) {
      var id = buttons[i].getAttribute('data-publish-ai-action');
      buttons[i].classList.toggle('active', id === activeAction);
    }
  }

  function replaceSelection() {
    var editor = $('publish-editor');
    if (!editor || !lastProposal) return;
    var start = editor.selectionStart || 0;
    var end = editor.selectionEnd || 0;
    if (start === end) { setStatus('Select text to replace first.', 'error'); return; }
    editor.setRangeText(lastProposal, start, end, 'select');
    editor.dispatchEvent(new Event('input', { bubbles: true }));
    setStatus('Proposal replaced selected text.', 'done');
  }

  function insertProposal() {
    var editor = $('publish-editor');
    if (!editor || !lastProposal) return;
    var at = editor.selectionEnd || editor.value.length;
    var prefix = editor.value && !/\n\n$/.test(editor.value.slice(0, at)) ? '\n\n' : '';
    editor.setRangeText(prefix + lastProposal, at, at, 'end');
    editor.dispatchEvent(new Event('input', { bubbles: true }));
    setStatus('Proposal inserted into chapter.', 'done');
  }

  function useAsDescription() {
    if (!lastProposal) return;
    var desc = $('publish-book-description');
    if (!desc) return;
    desc.value = lastProposal;
    desc.dispatchEvent(new Event('input', { bubbles: true }));
    setStatus('Book description updated.', 'done');
  }

  function copyProposal() {
    if (!lastProposal) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(lastProposal).then(function () { setStatus('Proposal copied.', 'done'); });
    } else {
      if (els.result) { els.result.focus(); els.result.select(); }
      document.execCommand('copy');
      setStatus('Proposal copied.', 'done');
    }
  }

  function executeSelectedAction() {
    if (running) return;
    if (els.result) els.result.value = '';
    lastProposal = '';
    setBusy(true);
    runAction(activeAction, { instructions: els.instructions ? els.instructions.value.trim() : '' }, {
      onChunk: function (chunk, full) { if (els.result) els.result.value = cleanupProposal(full); },
      onDone: function (result) { lastProposal = result.text || ''; if (els.result) els.result.value = lastProposal; setBusy(false); setStatus('Proposal ready. Review before applying.', 'done'); },
      onError: function (err) { setBusy(false); if (els.result) els.result.value = ''; setStatus(err && err.message ? err.message : 'Publish AI failed.', 'error'); }
    }).catch(function () {});
  }

  function init() {
    cacheEls();
    if (!els.panel) return;
    renderActions();
    var buttons = document.querySelectorAll('[data-publish-ai-action]');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].addEventListener('click', function () { activeAction = this.getAttribute('data-publish-ai-action') || activeAction; renderActions(); setStatus('Ready', 'idle'); });
    }
    if (els.run) els.run.addEventListener('click', executeSelectedAction);
    if (els.replace) els.replace.addEventListener('click', replaceSelection);
    if (els.insert) els.insert.addEventListener('click', insertProposal);
    if (els.description) els.description.addEventListener('click', useAsDescription);
    if (els.copy) els.copy.addEventListener('click', copyProposal);
    setStatus('Ready', 'idle');
    console.log('[TellStory] publish-ai.js initialized');
  }

  window.publishAI = {
    ACTIONS: ACTIONS,
    init: init,
    buildContext: buildContext,
    buildPrompt: buildPrompt,
    cleanupProposal: cleanupProposal,
    runAction: runAction,
    _test: { getAction: getAction, providerReady: providerReady, outlineText: outlineText, chapterSummary: chapterSummary }
  };

  console.log('[TellStory] publish-ai.js loaded');
})();
