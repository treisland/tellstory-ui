/* ============================================================
   TellStory AI - Plain Chat Router
   Keeps lightweight chat separate from command/pipeline work.
   Exposes: window.aiChatRouter
   ============================================================ */
(function () {
  'use strict';

  var CASUAL_EXACT = {
    hi: true,
    hello: true,
    hey: true,
    yo: true,
    howdy: true,
    thanks: true,
    'thank you': true,
    thx: true,
    ok: true,
    okay: true,
    cool: true,
    nice: true,
    great: true,
    yep: true,
    yup: true,
    no: true,
    yes: true,
    test: true
  };

  var STORY_RE = /\b(story|scene|scenes|knot|knots|chapter|chapters|book|manuscript|kindle|publishing|publish|author|description|blurb|docx|doc|character|characters|plot|choice|choices|branch|branches|ink|designer|asset|assets|background|sprite|audio|music|sfx|export|validation|validate|continuity|lore|location|mood|ending|endings|dialogue|rewrite|summarize|summary|improve|fix|review|check|current selection|selected scene)\b/i;

  function normalize(text) {
    return String(text || '')
      .toLowerCase()
      .replace(/^[\s]+|[\s]+$/g, '')
      .replace(/[.!?]+$/g, '')
      .replace(/\s+/g, ' ');
  }

  function classify(text) {
    var raw = String(text || '').trim();
    var normalized = normalize(raw);
    if (!normalized) return 'casual';
    if (normalized.charAt(0) === '/') return 'command';
    if (CASUAL_EXACT[normalized]) return 'casual';
    if (/^(hi|hello|hey)\s+(there|tellstory|ai|assistant)$/.test(normalized)) return 'casual';
    if (STORY_RE.test(normalized)) return 'story_chat';
    return 'general_chat';
  }

  function buildSystemPrompt(classification, settings) {
    var prompt = 'You are the friendly AI assistant inside TellStory, a browser-based interactive fiction editor. ' +
      'For ordinary chat, answer conversationally and briefly. Do not generate Ink, rewrite story content, or launch a workflow unless the user explicitly asks for it. ' +
      'If the user needs a structured writing task, suggest using slash commands or the Story Wizard.';

    if (classification === 'story_chat') {
      prompt += '\n\nThe user is asking about their TellStory project. Use the compact context provided, but keep the reply conversational unless they ask for a detailed review.';
    }
    if (window.workspace && window.workspace.getActive && window.workspace.getActive() === 'publish') {
      prompt += '\n\nThe user is currently in Publish Mode. Prefer book/manuscript, prose editing, Kindle export, and publishing workflow guidance. Do not assume they want Ink syntax unless they ask for Graph or story-source editing.';
    }

    if (settings && settings.customSystemPrompt) {
      prompt += '\n\n--- Additional Instructions ---\n' + settings.customSystemPrompt;
    }
    return prompt;
  }

  function compactSelectedScene() {
    if (!window.aiContext || !window.aiContext.getSelectedKnotContext) return '';
    var knotCtx = window.aiContext.getSelectedKnotContext(0);
    if (!knotCtx || !knotCtx.knotName) return '';
    var source = knotCtx.knotSource || '';
    var lines = source.split('\n');
    if (lines.length > 18) source = lines.slice(0, 18).join('\n') + '\n// ... (' + (lines.length - 18) + ' more lines)';
    return '--- Selected Scene: ' + knotCtx.knotName + ' ---\n' + source;
  }

  function compactStoryContext(storyName, lore) {
    var parts = [];
    if (window.aiContext && window.aiContext.getStoryOverview) {
      var overview = window.aiContext.getStoryOverview();
      if (overview) parts.push('--- Story Overview ---\n' + overview);
    }
    if (lore) {
      var loreParts = [];
      if (lore.characters) loreParts.push('Characters: ' + lore.characters);
      if (lore.setting) loreParts.push('Setting: ' + lore.setting);
      if (lore.tone) loreParts.push('Tone: ' + lore.tone);
      if (lore.plotPoints) loreParts.push('Plot: ' + lore.plotPoints);
      if (lore.custom) loreParts.push('Notes: ' + lore.custom);
      if (loreParts.length) parts.push('--- Story Lore ---\n' + loreParts.join('\n'));
    }
    var selected = compactSelectedScene();
    if (selected) parts.push(selected);
    if (window.aiContext && window.aiContext.getPublishManuscriptContext) {
      var publish = window.aiContext.getPublishManuscriptContext();
      if (publish) parts.push(publish);
    }
    return parts.join('\n\n');
  }

  function recentConversation(storyName, limit) {
    if (!window.ai || !window.ai.getConversationCache) return [];
    var conv = window.ai.getConversationCache(storyName) || { messages: [] };
    var messages = conv.messages || [];
    return messages.slice(-(limit || 6));
  }

  function buildMessages(storyName, userMessage, lore, settings, classification) {
    classification = classification || classify(userMessage);
    var messages = [];
    if (classification === 'story_chat') {
      var context = compactStoryContext(storyName, lore);
      if (context) {
        messages.push({ role: 'user', content: context });
        messages.push({ role: 'assistant', content: 'I have the compact TellStory context. What would you like to look at?' });
      }
    }

    var recent = recentConversation(storyName, classification === 'casual' ? 4 : 6);
    for (var i = 0; i < recent.length; i++) {
      messages.push({ role: recent[i].role, content: recent[i].content });
    }
    messages.push({ role: 'user', content: userMessage });

    var estimate = window.aiContext && window.aiContext.estimateTokens ? window.aiContext.estimateTokens(messages.map(function (m) { return m.content; }).join('\n')) : 0;
    messages.tokenEstimate = estimate;
    messages.contextLimit = window.aiContext && window.aiContext.getContextLimit ? window.aiContext.getContextLimit((settings && settings.model) || '') : 0;
    messages.classification = classification;
    return messages;
  }

  window.aiChatRouter = {
    classify: classify,
    buildSystemPrompt: buildSystemPrompt,
    buildMessages: buildMessages,
    _test: {
      normalize: normalize,
      compactStoryContext: compactStoryContext
    }
  };

  console.log('[TellStory] ai-chat-router.js loaded');
})();
