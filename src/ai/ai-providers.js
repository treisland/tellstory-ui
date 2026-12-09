/* ============================================================
   TellStory AI — Multi-Provider Registry
   Adapters for Anthropic, OpenAI, Gemini, Ollama, OpenRouter.
   Each provider implements a uniform stream() interface.
   Reference: DeepFeedAI backend chat-provider.js
   ============================================================ */
(function () {
  'use strict';

  var currentAbort = null;

  // ── Model lists per provider ─────────────────────────────

  var PROVIDER_MODELS = {
    anthropic:  ['claude-sonnet-4-6', 'claude-haiku-4-5-20251001', 'claude-opus-4-6'],
    openai:     ['gpt-4o', 'gpt-4o-mini', 'gpt-4.1', 'gpt-4.1-mini', 'gpt-4.1-nano'],
    gemini:     ['gemini-2.5-flash', 'gemini-2.5-pro'],
    ollama:     [],
    openrouter: ['openrouter/auto', 'openrouter/free']
  };

  var PROVIDER_DEFAULTS = {
    anthropic:  'claude-sonnet-4-6',
    openai:     'gpt-4o-mini',
    gemini:     'gemini-2.5-flash',
    ollama:     'llama3',
    openrouter: 'openrouter/auto'
  };

  // ── SSE Parser Helper ────────────────────────────────────

  function parseSSELines(buffer) {
    var lines = buffer.split('\n');
    var remaining = lines.pop(); // incomplete line
    var events = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (line.indexOf('data: ') === 0) {
        var data = line.substring(6);
        if (data === '[DONE]') {
          events.push({ done: true });
        } else {
          try { events.push(JSON.parse(data)); } catch (e) { /* skip malformed */ }
        }
      }
    }
    return { events: events, remaining: remaining };
  }

  // ── Anthropic Adapter ────────────────────────────────────

  function anthropicStream(params, onChunk, onDone, onError) {
    var apiKey = params.apiKey;
    var model = params.model || PROVIDER_DEFAULTS.anthropic;
    var system = params.system || '';
    var messages = params.messages || [];
    var temperature = params.temperature != null ? params.temperature : 0.7;
    var maxTokens = params.maxTokens || 4096;

    var body = {
      model: model,
      messages: messages,
      max_tokens: maxTokens,
      temperature: temperature,
      stream: true
    };
    if (system) body.system = system;

    if (!params._signal) { currentAbort = new AbortController(); params._signal = currentAbort.signal; }

    fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true'
      },
      body: JSON.stringify(body),
      signal: params._signal
    }).then(function (response) {
      if (!response.ok) {
        return response.text().then(function (t) {
          throw new Error('Anthropic API error ' + response.status + ': ' + t.slice(0, 200));
        });
      }
      var reader = response.body.getReader();
      var decoder = new TextDecoder();
      var buffer = '';
      var fullText = '';
      var usage = { input: 0, output: 0 };

      function read() {
        reader.read().then(function (result) {
          if (result.done) {
            onDone({ text: fullText, usage: usage });
            return;
          }
          buffer += decoder.decode(result.value, { stream: true });
          var parsed = parseSSELines(buffer);
          buffer = parsed.remaining;
          for (var i = 0; i < parsed.events.length; i++) {
            var evt = parsed.events[i];
            if (evt.done) continue;
            if (evt.type === 'content_block_delta' && evt.delta && evt.delta.text) {
              fullText += evt.delta.text;
              onChunk({ type: 'text', content: evt.delta.text });
            } else if (evt.type === 'message_delta' && evt.usage) {
              usage.output = evt.usage.output_tokens || 0;
            } else if (evt.type === 'message_start' && evt.message && evt.message.usage) {
              usage.input = evt.message.usage.input_tokens || 0;
            }
          }
          read();
        }).catch(function (err) {
          if (err.name !== 'AbortError') onError(err);
        });
      }
      read();
    }).catch(function (err) {
      if (err.name !== 'AbortError') onError(err);
    });
  }

  // ── OpenAI Adapter ───────────────────────────────────────

  function openaiCompatibleStream(endpoint, authHeader, params, onChunk, onDone, onError) {
    var model = params.model;
    var system = params.system || '';
    var messages = params.messages || [];
    var temperature = params.temperature != null ? params.temperature : 0.7;
    var maxTokens = params.maxTokens || 4096;

    var allMessages = [];
    if (system) allMessages.push({ role: 'system', content: system });
    allMessages = allMessages.concat(messages);

    var body = {
      model: model,
      messages: allMessages,
      temperature: temperature,
      max_tokens: maxTokens,
      stream: true,
      stream_options: { include_usage: true }
    };

    if (!params._signal) { currentAbort = new AbortController(); params._signal = currentAbort.signal; }

    fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': authHeader
      },
      body: JSON.stringify(body),
      signal: params._signal
    }).then(function (response) {
      if (!response.ok) {
        return response.text().then(function (t) {
          throw new Error('API error ' + response.status + ': ' + t.slice(0, 200));
        });
      }
      var reader = response.body.getReader();
      var decoder = new TextDecoder();
      var buffer = '';
      var fullText = '';
      var usage = { input: 0, output: 0 };

      function read() {
        reader.read().then(function (result) {
          if (result.done) {
            onDone({ text: fullText, usage: usage });
            return;
          }
          buffer += decoder.decode(result.value, { stream: true });
          var parsed = parseSSELines(buffer);
          buffer = parsed.remaining;
          for (var i = 0; i < parsed.events.length; i++) {
            var evt = parsed.events[i];
            if (evt.done) continue;
            if (evt.choices && evt.choices[0] && evt.choices[0].delta && evt.choices[0].delta.content) {
              var text = evt.choices[0].delta.content;
              fullText += text;
              onChunk({ type: 'text', content: text });
            }
            if (evt.usage) {
              usage.input = evt.usage.prompt_tokens || 0;
              usage.output = evt.usage.completion_tokens || 0;
            }
          }
          read();
        }).catch(function (err) {
          if (err.name !== 'AbortError') onError(err);
        });
      }
      read();
    }).catch(function (err) {
      if (err.name !== 'AbortError') onError(err);
    });
  }

  function openaiStream(params, onChunk, onDone, onError) {
    params.model = params.model || PROVIDER_DEFAULTS.openai;
    var base = (params.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
    var url = /\/chat\/completions$/.test(base) ? base : (base + '/chat/completions');
    openaiCompatibleStream(
      url,
      'Bearer ' + params.apiKey,
      params, onChunk, onDone, onError
    );
  }

  // ── OpenRouter Adapter (OpenAI-compatible) ───────────────

  function openrouterStream(params, onChunk, onDone, onError) {
    params.model = params.model || PROVIDER_DEFAULTS.openrouter;
    openaiCompatibleStream(
      'https://openrouter.ai/api/v1/chat/completions',
      'Bearer ' + params.apiKey,
      params, onChunk, onDone, onError
    );
  }

  // ── Gemini Adapter ───────────────────────────────────────

  function geminiStream(params, onChunk, onDone, onError) {
    var apiKey = params.apiKey;
    var model = params.model || PROVIDER_DEFAULTS.gemini;
    var system = params.system || '';
    var messages = params.messages || [];
    var temperature = params.temperature != null ? params.temperature : 0.7;
    var maxTokens = params.maxTokens || 4096;

    // Convert to Gemini format
    var contents = [];
    for (var i = 0; i < messages.length; i++) {
      var msg = messages[i];
      contents.push({
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: msg.content }]
      });
    }

    var body = {
      contents: contents,
      generationConfig: { temperature: temperature, maxOutputTokens: maxTokens }
    };
    if (system) {
      body.systemInstruction = { parts: [{ text: system }] };
    }

    var url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':streamGenerateContent?alt=sse';

    if (!params._signal) { currentAbort = new AbortController(); params._signal = currentAbort.signal; }

    fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify(body),
      signal: params._signal
    }).then(function (response) {
      if (!response.ok) {
        return response.text().then(function (t) {
          throw new Error('Gemini API error ' + response.status + ': ' + t.slice(0, 200));
        });
      }
      var reader = response.body.getReader();
      var decoder = new TextDecoder();
      var buffer = '';
      var fullText = '';
      var usage = { input: 0, output: 0 };

      function read() {
        reader.read().then(function (result) {
          if (result.done) {
            onDone({ text: fullText, usage: usage });
            return;
          }
          buffer += decoder.decode(result.value, { stream: true });
          var parsed = parseSSELines(buffer);
          buffer = parsed.remaining;
          for (var i = 0; i < parsed.events.length; i++) {
            var evt = parsed.events[i];
            if (evt.done) continue;
            if (evt.candidates && evt.candidates[0]) {
              var parts = evt.candidates[0].content && evt.candidates[0].content.parts;
              if (parts) {
                for (var j = 0; j < parts.length; j++) {
                  if (parts[j].text) {
                    fullText += parts[j].text;
                    onChunk({ type: 'text', content: parts[j].text });
                  }
                }
              }
            }
            if (evt.usageMetadata) {
              usage.input = evt.usageMetadata.promptTokenCount || 0;
              usage.output = evt.usageMetadata.candidatesTokenCount || 0;
            }
          }
          read();
        }).catch(function (err) {
          if (err.name !== 'AbortError') onError(err);
        });
      }
      read();
    }).catch(function (err) {
      if (err.name !== 'AbortError') onError(err);
    });
  }

  // ── Ollama Adapter (NDJSON) ──────────────────────────────

  function ollamaStream(params, onChunk, onDone, onError) {
    var baseUrl = (params.baseUrl || 'http://localhost:11434').replace(/\/+$/, '');
    var model = params.model || PROVIDER_DEFAULTS.ollama;
    var system = params.system || '';
    var messages = params.messages || [];
    var temperature = params.temperature != null ? params.temperature : 0.7;
    var maxTokens = params.maxTokens || 4096;

    var allMessages = [];
    if (system) allMessages.push({ role: 'system', content: system });
    allMessages = allMessages.concat(messages);

    if (!params._signal) { currentAbort = new AbortController(); params._signal = currentAbort.signal; }

    fetch(baseUrl + '/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: model,
        messages: allMessages,
        stream: true,
        options: { temperature: temperature, num_predict: maxTokens }
      }),
      signal: params._signal
    }).then(function (response) {
      if (!response.ok) {
        return response.text().then(function (t) {
          throw new Error('Ollama API error ' + response.status + ': ' + t.slice(0, 200));
        });
      }
      var reader = response.body.getReader();
      var decoder = new TextDecoder();
      var buffer = '';
      var fullText = '';
      var usage = { input: 0, output: 0 };

      function read() {
        reader.read().then(function (result) {
          if (result.done) {
            onDone({ text: fullText, usage: usage });
            return;
          }
          buffer += decoder.decode(result.value, { stream: true });
          var lines = buffer.split('\n');
          buffer = lines.pop();
          for (var i = 0; i < lines.length; i++) {
            if (!lines[i].trim()) continue;
            try {
              var obj = JSON.parse(lines[i]);
              if (obj.message && obj.message.content) {
                fullText += obj.message.content;
                onChunk({ type: 'text', content: obj.message.content });
              }
              if (obj.done) {
                usage.input = obj.prompt_eval_count || 0;
                usage.output = obj.eval_count || 0;
              }
            } catch (e) { /* skip malformed */ }
          }
          read();
        }).catch(function (err) {
          if (err.name !== 'AbortError') onError(err);
        });
      }
      read();
    }).catch(function (err) {
      if (err.name !== 'AbortError') onError(err);
    });
  }

  // ── Provider Registry ────────────────────────────────────

  var PROVIDERS = {
    anthropic:  { name: 'Anthropic',  stream: anthropicStream },
    openai:     { name: 'OpenAI',     stream: openaiStream },
    gemini:     { name: 'Gemini',     stream: geminiStream },
    ollama:     { name: 'Ollama',     stream: ollamaStream },
    openrouter: { name: 'OpenRouter', stream: openrouterStream }
  };

  // ── Dispatch ─────────────────────────────────────────────

  function stream(params, onChunk, onDone, onError) {
    var provider = params.provider || 'anthropic';
    var entry = PROVIDERS[provider];
    if (!entry) {
      onError(new Error('Unknown provider: ' + provider));
      return null;
    }
    // Create per-call abort controller and store as most recent
    var controller = new AbortController();
    currentAbort = controller;
    params._signal = controller.signal;
    entry.stream(params, onChunk, onDone, onError);
    return { abort: function () { controller.abort(); } };
  }

  function abort() {
    if (currentAbort) {
      currentAbort.abort();
      currentAbort = null;
    }
  }

  // ── Ollama Model Discovery ───────────────────────────────

  function listOllamaModels(baseUrl) {
    var url = (baseUrl || 'http://localhost:11434').replace(/\/+$/, '') + '/api/tags';
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error('Ollama API error ' + r.status);
      return r.json();
    }).then(function (data) {
      return (data.models || []).map(function (m) { return m.name; });
    });
  }

  function resolveModelForTask(settings, taskTier) {
    settings = settings || {};
    if (taskTier === 'fast' && settings.fastModel && String(settings.fastModel).trim()) {
      return String(settings.fastModel).trim();
    }
    if (taskTier === 'frontier' && settings.frontierModel && String(settings.frontierModel).trim()) {
      return String(settings.frontierModel).trim();
    }
    return settings.model || PROVIDER_DEFAULTS[settings.provider || 'anthropic'] || '';
  }

  // ── Public API ───────────────────────────────────────────

  window.aiProviders = {
    PROVIDERS: PROVIDERS,
    PROVIDER_MODELS: PROVIDER_MODELS,
    PROVIDER_DEFAULTS: PROVIDER_DEFAULTS,
    stream: stream,
    abort: abort,
    listOllamaModels: listOllamaModels,
    resolveModelForTask: resolveModelForTask
  };

  console.log('[TellStory] ai-providers.js loaded');
})();
