/* ============================================================
   TellStory AI - Character Enricher
   Structured Character Studio worksheet enrichment from story evidence.
   Exposes: window.aiCharacterEnricher
   ============================================================ */
(function () {
  'use strict';

  function noop() {}

  function getSettings(opts) {
    return opts && opts.settings || {};
  }

  function normalizeId(value) {
    if (window.characterStudioData && window.characterStudioData.slugify) return window.characterStudioData.slugify(value);
    return String(value || 'character').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'character';
  }

  function extractJson(text) {
    text = String(text || '').trim();
    var ticks = String.fromCharCode(96) + String.fromCharCode(96) + String.fromCharCode(96);
    var fenceRe = new RegExp(ticks + '(?:json)?\\s*([\\s\\S]*?)' + ticks, 'i');
    var fenced = text.match(fenceRe);
    if (fenced) text = fenced[1].trim();
    var firstObj = text.indexOf('{');
    var lastObj = text.lastIndexOf('}');
    var firstArr = text.indexOf('[');
    var lastArr = text.lastIndexOf(']');
    if (firstObj !== -1 && lastObj > firstObj && (firstArr === -1 || firstObj < firstArr)) text = text.slice(firstObj, lastObj + 1);
    else if (firstArr !== -1 && lastArr > firstArr) text = text.slice(firstArr, lastArr + 1);
    return JSON.parse(text);
  }

  function normalizeSuggestions(parsed) {
    var raw = parsed && (parsed.characters || parsed.worksheets || parsed.items || parsed);
    if (!Array.isArray(raw)) raw = raw ? [raw] : [];
    return raw.map(function (item) {
      item = item || {};
      item.id = item.id || normalizeId(item.displayName || item.name);
      item.displayName = item.displayName || item.name || item.id;
      return item;
    }).filter(function (item) { return !!item.id; });
  }

  function buildCharacterContext(wizardState, worksheets) {
    var data = window.characterStudioData;
    var chars = data && data.discoverCharacters ? data.discoverCharacters() : [];
    var parts = [];
    parts.push('Wizard character notes:\n' + ((wizardState && wizardState.characters) || 'No explicit character notes provided.'));
    parts.push('Wizard premise:\n' + ((wizardState && wizardState.premise) || ''));
    parts.push('Wizard genre/tone:\n' + [wizardState && wizardState.genres && wizardState.genres.join(', '), wizardState && wizardState.tones && wizardState.tones.join(', ')].filter(Boolean).join(' / '));
    for (var i = 0; i < chars.length; i++) {
      var ev = data && data.buildEvidence ? data.buildEvidence(chars[i].id) : chars[i];
      var ws = worksheets && worksheets[chars[i].id] || data && data.getWorksheet && data.getWorksheet(chars[i].id);
      parts.push([
        'CHARACTER: ' + chars[i].displayName,
        'id: ' + chars[i].id,
        'tagged scenes: ' + ((ev.taggedKnots || []).join(', ') || 'none'),
        'mentioned scenes: ' + ((ev.mentionedKnots || []).join(', ') || 'none'),
        'locations: ' + ((ev.locations || []).join(', ') || 'none'),
        'moods: ' + ((ev.moods || []).join(', ') || 'none'),
        'dialogue samples: ' + ((ev.dialogueSamples || []).join(' | ') || 'none'),
        'source snippets: ' + ((ev.sourceLines || []).slice(0, 6).join('\n') || 'none'),
        ws && data && data.summarizeWorksheet ? 'existing worksheet:\n' + data.summarizeWorksheet(ws) : ''
      ].filter(Boolean).join('\n'));
    }
    return parts.join('\n\n---\n\n');
  }

  function buildPrompt(opts) {
    opts = opts || {};
    return [
      'You enrich TellStory Character Studio worksheets after a playable Ink story has been generated.',
      'Return ONLY valid JSON. No markdown, no commentary.',
      '',
      'For every discovered character, infer useful draft worksheet fields from the evidence. Do not invent hard canon that contradicts the story. Prefer vivid but editable suggestions.',
      '',
      'JSON shape:',
      '{ "characters": [{',
      '  "id": "snake_case_id", "displayName": "Name", "confidence": "medium",',
      '  "pronouns": "",',
      '  "roles": { "narrative": [], "gameplay": [], "arc": [], "relationship": [], "mystery": [] },',
      '  "identity": { "ageRange": "", "occupation": "", "publicFace": "", "authorTruth": "", "revealPlan": "" },',
      '  "personality": { "coreTraits": [], "wants": "", "fears": "", "secrets": [], "emotionalTells": [] },',
      '  "voice": { "summary": "", "speechPatterns": [], "avoidsSaying": [], "sampleLines": [], "antiExamples": [] },',
      '  "visual": { "visualAnchor": "", "face": "", "hair": "", "wardrobe": "", "silhouette": "", "palette": [], "props": [], "mustInclude": [], "neverInclude": [] },',
      '  "continuityRules": [],',
      '  "prompts": { "canonical": "", "portrait": "", "fullBody": "", "expressionSheet": "", "negative": "" },',
      '  "assets": { "neededAssets": [] },',
      '  "evidenceNotes": "short note about what evidence supports the suggestions"',
      '}] }',
      '',
      'Evidence and existing worksheets:',
      buildCharacterContext(opts.wizardState || {}, opts.worksheets || {})
    ].join('\n');
  }

  function buildRepairPrompt(rawText, errorMessage) {
    return [
      'Fix this Character Studio worksheet JSON so it parses.',
      'Return ONLY corrected JSON, no markdown, no commentary.',
      'Parser error: ' + errorMessage,
      '',
      'Raw output:',
      String(rawText || '')
    ].join('\n');
  }

  function streamText(prompt, settings, temperature) {
    return new Promise(function (resolve, reject) {
      if (!window.aiProviders || !window.aiProviders.stream) {
        reject(new Error('AI provider is not available for character enrichment.'));
        return;
      }
      settings = settings || {};
      var providerName = settings.provider || 'anthropic';
      var providerSettings = settings.providers && settings.providers[providerName] || {};
      var collected = '';
      window.aiProviders.stream({
        provider: providerName,
        apiKey: providerSettings.apiKey,
        baseUrl: providerSettings.baseUrl,
        model: settings.model,
        system: 'You create structured JSON for TellStory Character Studio worksheets.',
        messages: [{ role: 'user', content: prompt }],
        temperature: temperature == null ? 0.35 : temperature,
        maxTokens: Math.max(settings.maxTokens || 4096, 8192)
      }, function (chunk) {
        if (chunk && chunk.type === 'text') collected += chunk.content;
      }, function (result) {
        result = result || {};
        resolve(result.text || collected || '');
      }, function (err) {
        reject(err || new Error('Character enrichment failed.'));
      });
    });
  }

  function parseWithRepair(rawText, settings, repairAttempts, callbacks) {
    callbacks = callbacks || {};
    try {
      return Promise.resolve({ suggestions: normalizeSuggestions(extractJson(rawText)), repaired: false, rawText: rawText });
    } catch (err) {
      if (repairAttempts <= 0) return Promise.reject(err);
      if (callbacks.onRepairStart) callbacks.onRepairStart({ error: err.message, rawText: rawText });
      return streamText(buildRepairPrompt(rawText, err.message), settings, 0.1).then(function (fixed) {
        var parsed = { suggestions: normalizeSuggestions(extractJson(fixed)), repaired: true, rawText: fixed };
        if (callbacks.onRepairDone) callbacks.onRepairDone(parsed);
        return parsed;
      });
    }
  }

  function worksheetMap(list) {
    var map = {};
    for (var i = 0; i < (list || []).length; i++) map[list[i].id] = list[i];
    return map;
  }

  function enrichCharacters(opts, callbacks) {
    opts = opts || {};
    callbacks = callbacks || {};
    var onStart = callbacks.onStart || noop;
    var onDone = callbacks.onDone || noop;
    var onFail = callbacks.onFail || noop;
    var data = window.characterStudioData;
    if (!data || !data.ensureStoryWorksheets || !data.mergeWorksheetSuggestion) {
      var missing = { ok: false, error: 'Character Studio data API is not available.' };
      onFail(missing);
      return Promise.resolve(missing);
    }

    var baseWorksheets = data.ensureStoryWorksheets({ refresh: true });
    var discovered = data.discoverCharacters ? data.discoverCharacters() : [];
    onStart({ count: discovered.length, worksheets: baseWorksheets });
    if (!discovered.length) {
      var empty = { ok: true, enriched: 0, created: 0, repaired: false, skipped: true };
      onDone(empty);
      return Promise.resolve(empty);
    }

    var settings = getSettings(opts);
    if (callbacks.onDraftStart) callbacks.onDraftStart({ count: discovered.length, worksheets: baseWorksheets });
    return streamText(buildPrompt({ wizardState: opts.wizardState || {}, worksheets: worksheetMap(baseWorksheets) }), settings, 0.35)
      .then(function (rawText) { return parseWithRepair(rawText, settings, 1, callbacks); })
      .then(function (parsed) {
        var enriched = 0;
        var suggestions = parsed.suggestions || [];
        if (callbacks.onMergeStart) callbacks.onMergeStart({ count: suggestions.length, repaired: !!parsed.repaired });
        for (var i = 0; i < suggestions.length; i++) {
          var result = data.mergeWorksheetSuggestion(suggestions[i].id || suggestions[i].displayName, suggestions[i], { confidence: suggestions[i].confidence || 'medium' });
          if (result && result.changed > 0) enriched++;
        }
        var done = { ok: true, enriched: enriched, created: baseWorksheets.length, repaired: !!parsed.repaired, suggestions: suggestions };
        onDone(done);
        return done;
      }).catch(function (err) {
        var failed = { ok: false, error: err && err.message ? err.message : String(err), created: baseWorksheets.length };
        onFail(failed);
        return failed;
      });
  }

  window.aiCharacterEnricher = {
    enrichCharacters: enrichCharacters,
    buildPrompt: buildPrompt,
    _test: {
      extractJson: extractJson,
      normalizeSuggestions: normalizeSuggestions,
      buildRepairPrompt: buildRepairPrompt,
      buildCharacterContext: buildCharacterContext
    }
  };

  console.log('[TellStory] ai-character-enricher.js loaded');
})();
