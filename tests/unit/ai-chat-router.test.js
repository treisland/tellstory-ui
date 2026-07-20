import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { JSDOM } from 'jsdom';

const ROOT = join(import.meta.dirname, '../..');

function loadRouter() {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', {
    url: 'http://tellstory.local/editor',
    runScripts: 'outside-only'
  });
  dom.window.console = console;
  dom.window.eval(readFileSync(join(ROOT, 'src/ai/ai-chat-router.js'), 'utf8'));
  return dom.window;
}

describe('aiChatRouter', () => {
  it('classifies casual chat separately from story-aware chat and slash commands', () => {
    const win = loadRouter();

    expect(win.aiChatRouter.classify('hi')).toBe('casual');
    expect(win.aiChatRouter.classify('hello')).toBe('casual');
    expect(win.aiChatRouter.classify('thanks')).toBe('casual');
    expect(win.aiChatRouter.classify('ok')).toBe('casual');
    expect(win.aiChatRouter.classify('what is this app?')).toBe('general_chat');
    expect(win.aiChatRouter.classify('what is wrong with this scene?')).toBe('story_chat');
    expect(win.aiChatRouter.classify('summarize my story')).toBe('story_chat');
    expect(win.aiChatRouter.classify('check this character')).toBe('story_chat');
    expect(win.aiChatRouter.classify('/expand')).toBe('command');
    expect(win.aiChatRouter.classify('/production-review')).toBe('command');
  });

  it('builds lightweight casual chat prompts without Ink syntax or selected scene context', () => {
    const win = loadRouter();
    win.aiContext = {
      estimateTokens: () => 42,
      getContextLimit: () => 32000,
      getStoryOverview: () => 'Story: Haunted Arcade',
      getSelectedKnotContext: () => ({ knotName: 'start', knotSource: '=== start ===\n# TYPE: intro\nHello' })
    };
    win.ai = { getConversationCache: () => ({ messages: [{ role: 'assistant', content: 'Welcome back.' }] }) };

    const system = win.aiChatRouter.buildSystemPrompt('casual', {});
    const messages = win.aiChatRouter.buildMessages('demo', 'hi', {}, { model: 'gemma' }, 'casual');
    const joined = JSON.stringify(messages);

    expect(system).not.toContain('## Ink Syntax');
    expect(joined).not.toContain('=== start ===');
    expect(messages.at(-1)).toEqual({ role: 'user', content: 'hi' });
  });

  it('includes compact story context for story chat', () => {
    const win = loadRouter();
    win.aiContext = {
      estimateTokens: () => 80,
      getContextLimit: () => 32000,
      getStoryOverview: () => 'Story: Haunted Arcade\nKnots: 2 (intro: 1, ending: 1)',
      getSelectedKnotContext: () => ({ knotName: 'start', knotSource: '=== start ===\n# TYPE: intro\nA neon cabinet hums.' })
    };
    win.ai = { getConversationCache: () => ({ messages: [] }) };

    const messages = win.aiChatRouter.buildMessages('demo', 'what should I improve in this scene?', {}, { model: 'gemma' }, 'story_chat');
    const joined = JSON.stringify(messages);

    expect(joined).toContain('Story: Haunted Arcade');
    expect(joined).toContain('--- Selected Scene: start ---');
    expect(joined).toContain('A neon cabinet hums.');
  });

  it('distinguishes Publish Mode in the existing chat surface', () => {
    const win = loadRouter();
    win.workspace = { getActive: () => 'publish' };
    win.aiContext = {
      estimateTokens: () => 120,
      getContextLimit: () => 32000,
      getStoryOverview: () => 'Story: Hub Book',
      getSelectedKnotContext: () => null,
      getPublishManuscriptContext: () => '--- Publish Manuscript Context ---\nTitle: Hub Book\nCurrent heading: Introduction'
    };
    win.ai = { getConversationCache: () => ({ messages: [] }) };

    expect(win.aiChatRouter.classify('rewrite this book description')).toBe('story_chat');

    const system = win.aiChatRouter.buildSystemPrompt('story_chat', {});
    const messages = win.aiChatRouter.buildMessages('demo', 'review this manuscript', {}, { model: 'gemma' }, 'story_chat');
    const joined = JSON.stringify(messages);

    expect(system).toContain('currently in Publish Mode');
    expect(system).toContain('book/manuscript');
    expect(joined).toContain('--- Publish Manuscript Context ---');
    expect(joined).toContain('Current heading: Introduction');
  });

  it('keeps command-style system prompts Ink-aware outside plain chat', () => {
    const dom = new JSDOM('<!doctype html><html><body></body></html>', { runScripts: 'outside-only' });
    dom.window.console = console;
    dom.window.eval(readFileSync(join(ROOT, 'src/ai/ai-prompts.js'), 'utf8'));

    expect(dom.window.aiPrompts.buildSystemPrompt({})).toContain('## Ink Syntax');
  });

  it('routes sendChat plain chat through lightweight prompt assembly and keeps command prompts intact', async () => {
    const dom = new JSDOM('<!doctype html><html><body></body></html>', {
      url: 'http://tellstory.local/editor',
      runScripts: 'outside-only'
    });
    const win = dom.window;
    win.console = console;
    win.aiStore = { saveConversation: () => Promise.resolve() };
    win.aiPrompts = { buildSystemPrompt: () => 'INK SYSTEM ## Ink Syntax' };
    win.aiContext = {
      buildContextMessages: () => {
        const messages = [{ role: 'user', content: 'FULL STORY CONTEXT === start ===' }];
        messages.tokenEstimate = 999;
        return messages;
      },
      estimateTokens: () => 12,
      getContextLimit: () => 32000,
      getStoryOverview: () => 'Story: Test Story',
      getSelectedKnotContext: () => ({ knotName: 'start', knotSource: '=== start ===\n# TYPE: intro' })
    };

    const calls = [];
    win.aiProviders = {
      stream(params, onChunk, onDone) {
        calls.push(params);
        onDone({ text: 'ok', usage: {} });
      }
    };

    win.eval(readFileSync(join(ROOT, 'src/ai/ai-chat-router.js'), 'utf8'));
    win.eval(readFileSync(join(ROOT, 'src/ai/ai.js'), 'utf8'));

    await new Promise((resolve, reject) => {
      win.ai.sendChat('demo', 'hi', { provider: 'ollama', model: 'gemma', providers: { ollama: {} } }, {}, {
        requestKind: 'plain_chat',
        chatClass: 'casual',
        onChunk: () => {},
        onDone: resolve,
        onError: reject
      });
    });

    await new Promise((resolve, reject) => {
      win.ai.sendChat('demo', 'make a scene', { provider: 'ollama', model: 'gemma', providers: { ollama: {} } }, {}, {
        onChunk: () => {},
        onDone: resolve,
        onError: reject
      });
    });

    expect(calls[0].system).not.toContain('## Ink Syntax');
    expect(JSON.stringify(calls[0].messages)).not.toContain('FULL STORY CONTEXT');
    expect(JSON.stringify(calls[0].messages)).not.toContain('=== start ===');
    expect(calls[1].system).toContain('## Ink Syntax');
    expect(JSON.stringify(calls[1].messages)).toContain('FULL STORY CONTEXT');
  });

});
