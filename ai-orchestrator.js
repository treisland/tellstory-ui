/* ============================================================
   TellStory AI — Orchestrator (Pipeline Router)
   Single entry point for ALL AI calls. Guarantees context
   assembly and ink validation on every code path.
   ============================================================ */
(function () {
  'use strict';

  // ── Execute Pipeline ──────────────────────────────────────
  //
  // commandId: string — key in COMMANDS registry, or 'chat' for free-form
  // opts: {
  //   storyName, userMessage, settings, storyBible,
  //   knotName, issueMessage, wordCountTarget, outline,
  //   wizardState, refinePreviousInk, refinement,
  //   compileErrors, inkCode, cowrite
  // }
  // callbacks: { onChunk, onDone, onError }

  function execute(commandId, opts, callbacks) {
    opts = opts || {};
    callbacks = callbacks || {};

    var command = window.aiPrompts.getCommand(commandId);

    // 1. Build prompt context (ALWAYS — this is the fix for bypassed context)
    var ctx = window.aiContext.buildPromptContext(opts);

    // 2. Build prompt
    var prompt;
    if (commandId === 'chat') {
      prompt = opts.userMessage || '';
    } else if (command) {
      prompt = window.aiPrompts.resolvePrompt(commandId, ctx);
    } else {
      // Unknown command — treat as chat
      prompt = opts.userMessage || '';
    }

    if (!prompt) {
      if (callbacks.onError) callbacks.onError(new Error('Select a scene first to use this action.'));
      return;
    }

    // 3. Build system prompt
    var settings = opts.settings || {};
    var systemPrompt = window.aiPrompts.buildSystemPrompt(settings);

    // 4. Assemble context messages
    // Internal commands (auto_fix) skip full context — the fix prompt is self-contained
    var messages;
    if (command && command.mode === 'internal') {
      messages = [{ role: 'user', content: prompt }];
      messages.tokenEstimate = window.aiContext.estimateTokens(prompt);
    } else {
      messages = window.aiContext.buildContextMessages(
        opts.storyName || '', prompt, opts.storyBible, settings
      );
    }

    // 5. Record in conversation memory (skip internal commands)
    if (commandId !== 'auto_fix' && window.ai && window.ai.addMessage) {
      window.ai.addMessage(opts.storyName || '', 'user', prompt);
    }

    // 6. Determine provider settings
    var providerName = settings.provider || 'anthropic';
    var providerSettings = settings.providers && settings.providers[providerName] || {};

    // Command can override temperature
    var temperature = (command && command.temperature !== undefined && command.temperature !== null)
      ? command.temperature
      : (settings.temperature || 0.7);

    var maxTokens = settings.maxTokens || 4096;

    // 7. Stream to provider
    var streamParams = {
      provider: providerName,
      apiKey: providerSettings.apiKey,
      baseUrl: providerSettings.baseUrl,
      model: settings.model,
      system: systemPrompt,
      messages: messages,
      temperature: temperature,
      maxTokens: maxTokens
    };

    var retryCount = 0;
    var maxRetries = (command && typeof command.maxRetries === 'number') ? command.maxRetries : 0;

    function doStream(params, currentRetry) {
      window.aiProviders.stream(
        params,
        callbacks.onChunk || function () {},
        function onDone(result) {
          result.tokenEstimate = messages.tokenEstimate || 0;
          result.contextLimit = messages.contextLimit || 0;

          // Record assistant response in memory (skip internal)
          if (commandId !== 'auto_fix' && window.ai && window.ai.addMessage) {
            window.ai.addMessage(opts.storyName || '', 'assistant', result.text);
          }

          // 8. Run ink pipeline if outputMode === 'ink'
          if (command && command.outputMode === 'ink') {
            var processed = window.aiInk.processAiOutput(result.text, ctx.knotName);
            result.processed = processed;

            // Auto-retry if compilation failed
            if (processed && processed.compiled && !processed.compiled.success) {
              if (currentRetry < maxRetries) {
                autoRetry(result, currentRetry + 1, callbacks);
                return;
              }
            }
          }

          if (callbacks.onDone) callbacks.onDone(result);
        },
        callbacks.onError || function () {}
      );
    }

    doStream(streamParams, 0);
  }

  // ── Auto-Retry ────────────────────────────────────────────
  // Re-sends compile errors to the AI at low temperature for fixing.

  function autoRetry(prevResult, retryCount, callbacks) {
    var errors = prevResult.processed && prevResult.processed.compiled
      ? prevResult.processed.compiled.errors : [];
    var inkCode = prevResult.processed
      ? prevResult.processed.processed : '';

    // Notify UI of retry
    if (callbacks.onRetry) {
      callbacks.onRetry(retryCount, errors);
    }

    // Use the auto_fix command for the retry prompt
    var fixCtx = {
      compileErrors: errors,
      inkCode: inkCode
    };

    execute('auto_fix', {
      settings: callbacks._settings || {},
      storyName: callbacks._storyName || '',
      compileErrors: errors,
      inkCode: inkCode
    }, {
      onChunk: callbacks.onRetryChunk || function () {},
      onDone: function (fixResult) {
        // auto_fix has maxRetries: 0, so it won't recurse
        if (callbacks.onDone) callbacks.onDone(fixResult);
      },
      onError: function (err) {
        // Retry failed — return original result with errors
        if (callbacks.onDone) callbacks.onDone(prevResult);
      }
    });
  }

  // ── Public API ─────────────────────────────────────────────

  window.aiOrchestrator = {
    execute: execute
  };

})();
