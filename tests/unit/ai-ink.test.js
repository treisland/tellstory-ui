import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { JSDOM } from 'jsdom';

const ROOT = join(import.meta.dirname, '../..');

function loadAiInk() {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', {
    url: 'http://tellstory.local/',
    runScripts: 'outside-only'
  });
  dom.window.console = console;
  for (const file of [
    'src/core/core.js',
    'src/ai/ai-ink.js'
  ]) {
    dom.window.eval(readFileSync(join(ROOT, file), 'utf8'));
  }
  return dom.window.aiInk;
}

describe('aiInk.postProcessInk', () => {
  it('adds -> start to full stories with a start knot and no entry divert', () => {
    const aiInk = loadAiInk();
    const processed = aiInk.postProcessInk([
      '=== start ===',
      '# TYPE: intro',
      'Hello.',
      '-> END'
    ].join('\n'));

    expect(processed).toMatch(/^-> start\n\n=== start ===/);
  });

  it('replaces a wrong top-level entry divert with -> start', () => {
    const aiInk = loadAiInk();
    const processed = aiInk.postProcessInk([
      '-> ending',
      '',
      '=== start ===',
      '# TYPE: intro',
      'Hello.',
      '-> END',
      '',
      '=== ending ===',
      '# TYPE: ending',
      'Goodbye.',
      '-> END'
    ].join('\n'));

    expect(processed).toMatch(/^-> start\n\n=== start ===/);
    expect(processed).not.toMatch(/^-> ending/m);
  });

  it('keeps VAR declarations before -> start', () => {
    const aiInk = loadAiInk();
    const processed = aiInk.postProcessInk([
      'VAR courage = 0',
      'VAR name = "Ada"',
      '',
      '=== start ===',
      '# TYPE: intro',
      'Hello {name}.',
      '-> END'
    ].join('\n'));

    expect(processed).toMatch(/^VAR courage = 0\nVAR name = "Ada"\n-> start\n\n=== start ===/);
  });

  it('renames the first knot to start when no start knot exists', () => {
    const aiInk = loadAiInk();
    const processed = aiInk.postProcessInk([
      '=== intro ===',
      '# TYPE: intro',
      'Hello.',
      '-> next',
      '',
      '=== next ===',
      '-> END'
    ].join('\n'));

    expect(processed).toMatch(/^-> start\n\n=== start ===/);
    expect(processed).toContain('-> next');
    expect(processed).not.toContain('=== intro ===');
  });

  it('does not inject -> start into fragments', () => {
    const aiInk = loadAiInk();
    const processed = aiInk.postProcessInk([
      '=== start ===',
      '# TYPE: intro',
      'Fragment text.',
      '-> END'
    ].join('\n'), { isFragment: true });

    expect(processed).toMatch(/^=== start ===/);
    expect(processed).not.toMatch(/^-> start/m);
  });
});
