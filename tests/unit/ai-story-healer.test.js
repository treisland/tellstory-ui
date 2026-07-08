import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { JSDOM } from 'jsdom';

const ROOT = join(import.meta.dirname, '../..');

function extractInk(text) {
  const fenced = String(text || '').match(/```(?:ink)?\s*([\s\S]*?)```/i);
  if (fenced) return fenced[1].trim();
  const firstKnot = String(text || '').search(/^===\s*\w+\s*===/m);
  if (firstKnot >= 0) return String(text || '').slice(firstKnot).trim();
  return String(text || '').trim();
}

function loadHealer(opts = {}) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', {
    url: 'http://tellstory.local/editor',
    runScripts: 'outside-only'
  });
  const win = dom.window;
  const calls = [];
  let repairIndex = 0;
  win.console = console;
  win.aiPrompts = { buildSystemPrompt: () => 'INK SYSTEM PROMPT' };
  win.aiProviders = {
    stream(params, onChunk, onDone) {
      calls.push(params);
      const text = (opts.repairTexts || [])[repairIndex++] || '';
      if (onChunk) onChunk({ type: 'text', content: text });
      onDone({ text, usage: {} });
    }
  };
  win.aiInk = {
    extractInkCode: extractInk,
    postProcessInk(source, postOpts) {
      win.__lastPostProcessOpts = postOpts;
      let processed = String(source || '').trim();
      if (!postOpts.isFragment && !/^\s*->\s*start\b/m.test(processed)) {
        processed = '-> start\n\n' + processed;
      }
      return processed;
    },
    compileInkFragment(source) {
      const src = String(source || '');
      if (src.includes('BROKEN')) {
        return { success: false, errors: ['ERROR: target not found: missing_knot'] };
      }
      return { success: true, errors: [] };
    }
  };
  win.eval(readFileSync(join(ROOT, 'src/ai/ai-story-healer.js'), 'utf8'));
  return { win, calls };
}

describe('aiStoryHealer', () => {
  it('returns valid generated Ink without repair', async () => {
    const { win, calls } = loadHealer();

    const result = await win.aiStoryHealer.healGeneratedInk({
      rawText: 'Here is the story:\n=== start ===\nHello.\n-> END',
      mode: 'full_story',
      maxAttempts: 2
    });

    expect(result.ok).toBe(true);
    expect(result.attempts).toBe(0);
    expect(result.inkSource).toContain('=== start ===');
    expect(calls).toHaveLength(0);
  });

  it('repairs invalid Ink once and returns the repaired source', async () => {
    const { win, calls } = loadHealer({
      repairTexts: ['=== start ===\nFixed.\n-> END']
    });

    const result = await win.aiStoryHealer.healGeneratedInk({
      rawText: '=== start ===\nBROKEN -> missing_knot',
      mode: 'full_story',
      maxAttempts: 2
    });

    expect(result.ok).toBe(true);
    expect(result.attempts).toBe(1);
    expect(result.inkSource).toContain('Fixed.');
    expect(calls).toHaveLength(1);
  });

  it('stops after two failed repair attempts', async () => {
    const { win, calls } = loadHealer({
      repairTexts: [
        '=== start ===\nBROKEN again',
        '=== start ===\nstill BROKEN'
      ]
    });

    const result = await win.aiStoryHealer.healGeneratedInk({
      rawText: '=== start ===\nBROKEN -> missing_knot',
      mode: 'full_story',
      maxAttempts: 2
    });

    expect(result.ok).toBe(false);
    expect(result.attempts).toBe(2);
    expect(result.errors).toContain('ERROR: target not found: missing_knot');
    expect(calls).toHaveLength(2);
  });

  it('builds a strict compiler-focused repair prompt', () => {
    const { win } = loadHealer();

    const prompt = win.aiStoryHealer._test.buildRepairPrompt(
      '=== start ===\nBROKEN -> missing_knot',
      ['ERROR: target not found: missing_knot'],
      1
    );

    expect(prompt).toContain('COMPILER ERRORS:');
    expect(prompt).toContain('ERROR: target not found: missing_knot');
    expect(prompt).toContain('GENERATED INK:');
    expect(prompt).toContain('=== start ===');
    expect(prompt).toContain('Return ONLY corrected Ink code');
    expect(prompt).not.toContain('Explain your changes');
  });

  it('treats full-story output as non-fragment and preserves the start divert', async () => {
    const { win } = loadHealer();

    const result = await win.aiStoryHealer.healGeneratedInk({
      rawText: '=== start ===\nHello.\n-> END',
      mode: 'full_story',
      maxAttempts: 2
    });

    expect(result.ok).toBe(true);
    expect(win.__lastPostProcessOpts).toEqual({ isFragment: false });
    expect(result.inkSource).toContain('-> start');
    expect(result.inkSource).toContain('=== start ===');
  });
});
