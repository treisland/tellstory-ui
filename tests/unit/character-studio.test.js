import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { JSDOM } from 'jsdom';

const ROOT = join(import.meta.dirname, '../..');

function loadModules(files = []) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', {
    url: 'http://tellstory.local/',
    runScripts: 'outside-only'
  });
  dom.window.console = console;
  for (const file of [
    'src/core/core.js',
    'src/core/parser.js',
    'src/designer/designer-data.js',
    'src/editor/character-studio-data.js',
    ...files
  ]) {
    dom.window.eval(readFileSync(join(ROOT, file), 'utf8'));
  }
  return dom.window;
}

function loadStory(win) {
  const source = [
    '-> start',
    '',
    '=== start ===',
    '# TYPE: intro',
    '# CHARACTER: Mara Vale',
    '# LOCATION: Harbor Archive',
    'Mara Vale: "The logs stop at midnight. That is rarely a kindness."',
    '* [Ask about the keyring] -> archive_key',
    '',
    '=== archive_key ===',
    '# CHARACTER: Mara Vale',
    '# MOOD: guarded',
    'Mara touches the brass keyring at her belt.',
    '-> END'
  ].join('\n');
  const parsed = win.parseInk(source);
  win.editor = {
    state: {
      fileName: 'harbor.ink',
      rawSource: source,
      parsedData: parsed,
      selectedKnot: 'start',
      validationResults: { errors: [], warnings: [] }
    },
    getKnotSource(name) {
      return parsed.knots[name].rawSource;
    }
  };
  win.TSCore.state.fileName = 'harbor.ink';
  win.TSCore.state.rawSource = source;
  win.TSCore.state.parsedData = parsed;
}

describe('characterStudioData', () => {
  it('discovers characters and builds evidence from tagged scenes', () => {
    const win = loadModules();
    loadStory(win);

    const chars = win.characterStudioData.discoverCharacters();
    const evidence = win.characterStudioData.buildEvidence('Mara Vale');

    expect(chars.map((c) => c.displayName)).toContain('Mara Vale');
    expect(evidence.taggedKnots).toEqual(['start', 'archive_key']);
    expect(evidence.dialogueSamples[0]).toContain('logs stop at midnight');
    expect(evidence.locations).toContain('Harbor Archive');
    expect(evidence.moods).toContain('guarded');
  });

  it('creates, edits, locks, and preserves worksheet fields', () => {
    const win = loadModules();
    loadStory(win);
    const api = win.characterStudioData;
    const worksheet = api.putWorksheet(api.createWorksheet('Mara Vale'));

    expect(worksheet.displayName).toBe('Mara Vale');
    expect(api.setField(worksheet, 'visual.visualAnchor', 'storm-worn harbor archivist', 'manual')).toBe(true);
    expect(api.lockField(worksheet, 'visual.visualAnchor', true)).toBe(true);
    expect(api.setField(worksheet, 'visual.visualAnchor', 'wrong value', 'manual')).toBe(false);
    api.putWorksheet(worksheet);

    const saved = api.getWorksheet('Mara Vale');
    expect(saved.visual.visualAnchor.value).toBe('storm-worn harbor archivist');
    expect(saved.lockedFields).toContain('visual.visualAnchor');
  });

  it('generates reusable image prompts and compact context summaries', () => {
    const win = loadModules();
    loadStory(win);
    const api = win.characterStudioData;
    let worksheet = api.putWorksheet(api.createWorksheet('Mara Vale'));
    api.setField(worksheet, 'identity.ageRange', 'late 30s', 'manual');
    api.setField(worksheet, 'identity.occupation', 'harbor archivist', 'manual');
    api.setField(worksheet, 'visual.mustInclude', ['brass keyring', 'ink-stained fingers'], 'manual');
    worksheet = api.putWorksheet(worksheet);
    worksheet = api.updateGeneratedPrompts('Mara Vale');

    expect(worksheet.prompts.portrait.value).toContain('harbor archivist');
    expect(worksheet.prompts.portrait.value).toContain('brass keyring');
    expect(api.buildContextForScene('start')).toContain('Character: Mara Vale');
    expect(api.buildContextForScene('start')).toContain('Visual:');
  });
});

describe('aiContext character worksheets', () => {
  it('includes saved character worksheet context in assembled AI messages', () => {
    const win = loadModules(['src/ai/ai-context.js']);
    loadStory(win);
    const api = win.characterStudioData;
    const worksheet = api.putWorksheet(api.createWorksheet('Mara Vale'));
    api.setField(worksheet, 'voice.summary', 'Dry, precise, and evasive under pressure.', 'manual');
    api.putWorksheet(worksheet);

    const messages = win.aiContext.buildContextMessages('harbor.ink', 'Write the next exchange.', null, { model: 'gpt-4o' });
    const combined = messages.map((m) => m.content).join('\n');

    expect(combined).toContain('--- Character Worksheets ---');
    expect(combined).toContain('Dry, precise');
  });
});
