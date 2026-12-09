import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { JSDOM } from 'jsdom';

const ROOT = join(import.meta.dirname, '../..');

function loadAiProviders(fetchMock) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', {
    url: 'https://tellstory.local/',
    runScripts: 'outside-only'
  });
  const win = dom.window;
  win.console = console;
  win.fetch = fetchMock;
  win.TextDecoder = TextDecoder;
  win.eval(readFileSync(join(ROOT, 'src/ai/ai-providers.js'), 'utf8'));
  return win;
}

describe('aiProviders security', () => {
  it('sends Gemini API key via x-goog-api-key header instead of URL query param', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      body: {
        getReader() {
          return {
            read: vi.fn().mockResolvedValue({ done: true, value: undefined })
          };
        }
      }
    });

    const win = loadAiProviders(fetchMock);
    await new Promise((resolve, reject) => {
      win.aiProviders.stream(
        {
          provider: 'gemini',
          apiKey: 'secret-gemini-key',
          model: 'gemini-2.5-flash',
          messages: [{ role: 'user', content: 'Hello' }]
        },
        () => {},
        resolve,
        reject
      );
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse');
    expect(url).not.toContain('key=');
    expect(options.headers['x-goog-api-key']).toBe('secret-gemini-key');
  });

  it('supports optional baseUrl on OpenAI-compatible adapter', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      body: {
        getReader() {
          return {
            read: vi.fn().mockResolvedValue({ done: true, value: undefined })
          };
        }
      }
    });

    const win = loadAiProviders(fetchMock);
    await new Promise((resolve, reject) => {
      win.aiProviders.stream(
        {
          provider: 'openai',
          apiKey: 'groq-key',
          baseUrl: 'https://api.groq.com/openai/v1/',
          model: 'llama-3.3-70b-versatile',
          messages: [{ role: 'user', content: 'Hi' }]
        },
        () => {},
        resolve,
        reject
      );
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.groq.com/openai/v1/chat/completions');
    expect(options.headers.Authorization).toBe('Bearer groq-key');
  });

  it('routes fast and frontier models when configured and falls back to default model', () => {
    const win = loadAiProviders(vi.fn());
    const settings = {
      provider: 'openai',
      model: 'gpt-4o',
      fastModel: 'gpt-4o-mini',
      frontierModel: 'o3-mini'
    };

    expect(win.aiProviders.resolveModelForTask(settings, 'fast')).toBe('gpt-4o-mini');
    expect(win.aiProviders.resolveModelForTask(settings, 'frontier')).toBe('o3-mini');
    expect(win.aiProviders.resolveModelForTask(settings, 'default')).toBe('gpt-4o');
    expect(win.aiProviders.resolveModelForTask({ provider: 'openai', model: 'gpt-4o' }, 'fast')).toBe('gpt-4o');
  });
});
