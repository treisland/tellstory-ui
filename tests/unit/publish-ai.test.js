import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { JSDOM } from 'jsdom';

const ROOT = join(import.meta.dirname, '../..');

function loadPublishAI() {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', {
    url: 'http://tellstory.local/editor',
    runScripts: 'outside-only'
  });
  dom.window.console = console;
  dom.window.eval(readFileSync(join(ROOT, 'src/core/core.js'), 'utf8'));
  dom.window.eval(readFileSync(join(ROOT, 'src/publish/publish-model.js'), 'utf8'));
  dom.window.ai = { getStoryOverview: () => 'Story overview from TellStory graph.' };
  dom.window.eval(readFileSync(join(ROOT, 'src/publish/publish-ai.js'), 'utf8'));
  return dom.window;
}

describe('publishAI', () => {
  it('builds action prompts from metadata, outline, selected text, chapter, and source overview', () => {
    const win = loadPublishAI();
    const project = win.publishModel.defaultProject({ title: 'Glass Road', author: 'T. Island' });
    const chapter = win.publishModel.newChapter({
      id: 'c1',
      title: 'Opening Gate',
      sourceType: 'knot',
      sourceId: 'opening_gate',
      bodyMarkdown: '# Opening Gate\n\n## The Choice\n\nThe gate waited.'
    });
    project.chapters = [chapter];

    const prompt = win.publishAI.buildPrompt('rewrite_selection', project, chapter, 'The gate waited.', 'Make it ominous.');

    expect(prompt).toContain('Action: Rewrite Selection');
    expect(prompt).toContain('Title: Glass Road');
    expect(prompt).toContain('Author: T. Island');
    expect(prompt).toContain('- Opening Gate');
    expect(prompt).toContain('Selected text:\n```markdown\nThe gate waited.');
    expect(prompt).toContain('Source: knot / opening_gate');
    expect(prompt).toContain('Story overview from TellStory graph.');
    expect(prompt).toContain('Make it ominous.');
  });

  it('cleans fenced markdown proposals without stripping manuscript content', () => {
    const win = loadPublishAI();

    expect(win.publishAI.cleanupProposal('```markdown\n# Chapter\n\nText.\n```')).toBe('# Chapter\n\nText.');
    expect(win.publishAI.cleanupProposal("Here's the rewrite: A sharper line.")).toBe('A sharper line.');
  });

  it('recognizes provider readiness without requiring keys for Ollama', () => {
    const win = loadPublishAI();

    expect(win.publishAI._test.providerReady({ provider: 'openai', providers: { openai: { apiKey: '' } } })).toBe(false);
    expect(win.publishAI._test.providerReady({ provider: 'openai', providers: { openai: { apiKey: 'sk-test' } } })).toBe(true);
    expect(win.publishAI._test.providerReady({ provider: 'ollama', providers: { ollama: { baseUrl: 'http://localhost:11434' } } })).toBe(true);
  });
});
