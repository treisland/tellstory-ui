/* ============================================================
   TellStory AI - Story Healer
   Compile-gates generated Ink and performs focused repair loops.
   Exposes: window.aiStoryHealer
   ============================================================ */
(function () {
  'use strict';

  function noop() {}

  function asErrors(compiled) {
    if (!compiled || !compiled.errors) return [];
    return compiled.errors.slice ? compiled.errors.slice() : [];
  }

  function extractInk(rawText) {
    if (!window.aiInk || !window.aiInk.extractInkCode) return null;
    return window.aiInk.extractInkCode(rawText || '');
  }

  function postProcess(inkSource, mode) {
    if (!window.aiInk || !window.aiInk.postProcessInk) return inkSource || '';
    return window.aiInk.postProcessInk(inkSource || '', { isFragment: mode !== 'full_story' });
  }

  function compile(inkSource) {
    if (!window.aiInk || !window.aiInk.compileInkFragment) return { success: true, errors: [] };
    return window.aiInk.compileInkFragment(inkSource || '');
  }

  function buildRepairPrompt(inkSource, errors, attempt) {
    return 'Your Ink code has compilation errors. Fix only the syntax, variable declarations, and broken branch targets needed for the code to compile.\n\n' +
      'Rules:\n' +
      '- Preserve the story premise, prose, scene names, choices, and endings unless a compiler error requires a minimal correction.\n' +
      '- Do not delete scenes to make the story compile.\n' +
      '- Keep this as a complete full-story Ink file.\n' +
      '- Return ONLY corrected Ink code. No markdown fences, no explanations, no commentary.\n' +
      '- This is repair attempt ' + attempt + '.\n\n' +
      'COMPILER ERRORS:\n' + errors.map(function (e) { return '- ' + e; }).join('\n') + '\n\n' +
      'GENERATED INK:\n' + inkSource;
  }

  function streamRepair(inkSource, errors, settings, attempt) {
    return new Promise(function (resolve, reject) {
      if (!window.aiProviders || !window.aiProviders.stream) {
        reject(new Error('AI provider is not available for self-healing repair.'));
        return;
      }
      settings = settings || {};
      var providerName = settings.provider || 'anthropic';
      var providerSettings = settings.providers && settings.providers[providerName] || {};
      var systemPrompt = window.aiPrompts && window.aiPrompts.buildSystemPrompt
        ? window.aiPrompts.buildSystemPrompt(settings)
        : 'You repair Ink source code. Return corrected Ink only.';
      var collected = '';
      var prompt = buildRepairPrompt(inkSource, errors, attempt);

      window.aiProviders.stream(
        {
          provider: providerName,
          apiKey: providerSettings.apiKey,
          baseUrl: providerSettings.baseUrl,
          model: settings.model,
          system: systemPrompt,
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.2,
          maxTokens: Math.max(settings.maxTokens || 4096, 8192)
        },
        function onChunk(chunk) {
          if (chunk && chunk.type === 'text') collected += chunk.content;
        },
        function onDone(result) {
          result = result || {};
          result.prompt = prompt;
          result.text = result.text || collected;
          resolve(result);
        },
        function onError(err) {
          reject(err || new Error('Self-healing repair failed.'));
        }
      );
    });
  }

  function failResult(latestInk, attempts, errors, repairSummary, message) {
    return {
      ok: false,
      inkSource: latestInk || '',
      attempts: attempts || 0,
      errors: errors || [],
      repairSummary: repairSummary || [],
      message: message || 'Generated Ink still has compile issues.'
    };
  }

  function healGeneratedInk(opts, callbacks) {
    opts = opts || {};
    callbacks = callbacks || {};
    var onCheck = callbacks.onCheck || noop;
    var onRepairStart = callbacks.onRepairStart || noop;
    var onRepairDone = callbacks.onRepairDone || noop;
    var onFail = callbacks.onFail || noop;
    var mode = opts.mode || 'full_story';
    var maxAttempts = typeof opts.maxAttempts === 'number' ? opts.maxAttempts : 2;
    var settings = opts.settings || {};
    var repairSummary = [];
    var latestInk = opts.inkSource || extractInk(opts.rawText || '');

    if (!latestInk) {
      var noInk = failResult('', 0, ['No valid Ink source could be extracted from the response.'], repairSummary, 'No valid Ink source could be extracted from the response.');
      onFail(noInk);
      return Promise.resolve(noInk);
    }

    latestInk = postProcess(latestInk, mode);

    function checkAndMaybeRepair(attempts) {
      var compiled = compile(latestInk);
      var errors = asErrors(compiled);
      onCheck({ attempt: attempts, inkSource: latestInk, compiled: compiled, errors: errors });

      if (compiled && compiled.success) {
        return Promise.resolve({
          ok: true,
          inkSource: latestInk,
          attempts: attempts,
          errors: [],
          repairSummary: repairSummary
        });
      }

      if (attempts >= maxAttempts) {
        var failed = failResult(latestInk, attempts, errors, repairSummary);
        onFail(failed);
        return Promise.resolve(failed);
      }

      var repairAttempt = attempts + 1;
      onRepairStart({ attempt: repairAttempt, inkSource: latestInk, errors: errors });
      return streamRepair(latestInk, errors, settings, repairAttempt).then(function (repairResult) {
        var repairedInk = extractInk(repairResult.text || '');
        if (!repairedInk) {
          repairSummary.push('Attempt ' + repairAttempt + ': repair response did not include usable Ink.');
          onRepairDone({ attempt: repairAttempt, ok: false, errors: ['Repair response did not include usable Ink.'], result: repairResult });
          var noRepairInk = failResult(latestInk, repairAttempt, ['Repair response did not include usable Ink.'], repairSummary);
          onFail(noRepairInk);
          return noRepairInk;
        }

        latestInk = postProcess(repairedInk, mode);
        repairSummary.push('Attempt ' + repairAttempt + ': generated a corrected Ink draft.');
        onRepairDone({ attempt: repairAttempt, ok: true, inkSource: latestInk, result: repairResult });
        return checkAndMaybeRepair(repairAttempt);
      }).catch(function (err) {
        var msg = err && err.message ? err.message : 'Self-healing repair failed.';
        repairSummary.push('Attempt ' + repairAttempt + ': ' + msg);
        onRepairDone({ attempt: repairAttempt, ok: false, errors: [msg] });
        var failed = failResult(latestInk, repairAttempt, errors.concat([msg]), repairSummary, msg);
        onFail(failed);
        return failed;
      });
    }

    return checkAndMaybeRepair(0);
  }

  window.aiStoryHealer = {
    healGeneratedInk: healGeneratedInk,
    _test: {
      buildRepairPrompt: buildRepairPrompt,
      extractInk: extractInk,
      postProcess: postProcess,
      compile: compile
    }
  };

  console.log('[TellStory] ai-story-healer.js loaded');
})();
