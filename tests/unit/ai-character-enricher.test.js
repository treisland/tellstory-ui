import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { JSDOM } from 'jsdom';

const ROOT = join(import.meta.dirname, '../..');

function loadModules(providerTexts = []) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', {
    url: 'http://tellstory.local/',
    runScripts: 'outside-only'
  });
  const win = dom.window;
  win.console = console;
  let callIndex = 0;
  const calls = [];
  win.aiProviders = {
    stream(params, onChunk, onDone) {
      calls.push(params);
      const text = providerTexts[callIndex++] || '{"characters":[]}';
      if (onChunk) onChunk({ type: 'text', content: text });
      onDone({ text, usage: {} });
    }
  };
  for (const file of [
    'src/core/core.js',
    'src/core/parser.js',
    'src/designer/designer-data.js',
    'src/editor/character-studio-data.js',
    'src/ai/ai-character-enricher.js'
  ]) {
    win.eval(readFileSync(join(ROOT, file), 'utf8'));
  }
  return { win, calls };
}

function loadStory(win) {
  const source = [
    '-> start',
    '',
    '=== start ===',
    '# TYPE: intro',
    '# CHARACTER: Carlos',
    '# LOCATION: Harbor',
    'Carlos: "The tide keeps old promises."',
    '* [Ask about the tide] -> tide',
    '* [Leave him alone] -> END',
    '',
    '=== tide ===',
    '# TYPE: character',
    '# CHARACTER: Carlos',
    '# MOOD: wary',
    'Carlos checks the brass compass before answering.',
    '-> END'
  ].join('\n');
  const parsed = win.parseInk(source);
  win.editor = {
    state: {
      fileName: 'generated-story.ink',
      rawSource: source,
      parsedData: parsed,
      selectedKnot: 'start',
      validationResults: { errors: [], warnings: [] }
    },
    getKnotSource(name) { return parsed.knots[name].rawSource; }
  };
  win.TSCore.state.fileName = 'generated-story.ink';
  win.TSCore.state.rawSource = source;
  win.TSCore.state.parsedData = parsed;
}

describe('aiCharacterEnricher', () => {
  it('extracts JSON suggestions from fenced model output', () => {
    const { win } = loadModules();
    const fence = String.fromCharCode(96) + String.fromCharCode(96) + String.fromCharCode(96);
    const parsed = win.aiCharacterEnricher._test.extractJson(fence + 'json\n{"characters":[{"displayName":"Carlos"}]}\n' + fence);
    const suggestions = win.aiCharacterEnricher._test.normalizeSuggestions(parsed);
    expect(suggestions[0].id).toBe('carlos');
  });

  it('creates and enriches discovered character worksheets from structured provider output', async () => {
    const json = JSON.stringify({ characters: [{
      id: 'carlos',
      displayName: 'Carlos',
      confidence: 'medium',
      pronouns: 'he/him',
      identity: { occupation: 'harbor guide', ageRange: 'late 40s' },
      voice: { summary: 'Weathered, patient, and wary.', speechPatterns: ['speaks in tide metaphors'] },
      visual: { visualAnchor: 'weathered harbor guide with brass compass', mustInclude: ['brass compass'] },
      personality: { wants: 'To keep travelers away from dangerous water.' },
      assets: { neededAssets: ['neutral portrait', 'compass prop'] },
      evidenceNotes: 'Tagged harbor scenes and dialogue mention the tide.'
    }] });
    const { win, calls } = loadModules([json]);
    loadStory(win);

    const result = await win.aiCharacterEnricher.enrichCharacters({
      wizardState: { characters: 'Carlos: a wary guide', premise: 'A harbor mystery' },
      settings: { provider: 'ollama', model: 'gemma', providers: { ollama: {} } }
    });

    const worksheet = win.characterStudioData.getWorksheet('Carlos');
    expect(result.ok).toBe(true);
    expect(result.enriched).toBe(1);
    expect(worksheet.pronouns.value).toBe('he/him');
    expect(worksheet.identity.occupation.value).toBe('harbor guide');
    expect(worksheet.voice.summary.value).toContain('Weathered');
    expect(worksheet.visual.visualAnchor.value).toContain('brass compass');
    expect(worksheet.assets.neededAssets).toContain('compass prop');
    expect(calls[0].messages[0].content).toContain('Carlos: a wary guide');
  });

  it('repairs invalid JSON once and applies the corrected suggestions', async () => {
    const fixed = JSON.stringify({ characters: [{ id: 'carlos', displayName: 'Carlos', voice: { summary: 'Corrected voice.' } }] });
    const { win, calls } = loadModules(['not json', fixed]);
    loadStory(win);

    const result = await win.aiCharacterEnricher.enrichCharacters({ settings: { provider: 'ollama', providers: { ollama: {} } } });

    expect(result.ok).toBe(true);
    expect(result.repaired).toBe(true);
    expect(calls).toHaveLength(2);
    expect(calls[1].messages[0].content).toContain('Fix this Character Studio worksheet JSON');
    expect(win.characterStudioData.getWorksheet('Carlos').voice.summary.value).toBe('Corrected voice.');
  });

  it('emits stage callbacks while drafting, repairing, and merging worksheet suggestions', async () => {
    const fixed = JSON.stringify({ characters: [{ id: 'carlos', displayName: 'Carlos', voice: { summary: 'Callback voice.' } }] });
    const { win } = loadModules(['not json', fixed]);
    loadStory(win);
    const events = [];

    const result = await win.aiCharacterEnricher.enrichCharacters(
      { settings: { provider: 'ollama', providers: { ollama: {} } } },
      {
        onStart(info) { events.push('start:' + info.count); },
        onDraftStart(info) { events.push('draft:' + info.count); },
        onRepairStart() { events.push('repair-start'); },
        onRepairDone() { events.push('repair-done'); },
        onMergeStart(info) { events.push('merge:' + info.count); }
      }
    );

    expect(result.ok).toBe(true);
    expect(events).toEqual(['start:1', 'draft:1', 'repair-start', 'repair-done', 'merge:1']);
  });

  it('leaves basic worksheets intact when enrichment repeatedly fails', async () => {
    const { win } = loadModules(['not json', 'still not json']);
    loadStory(win);

    const result = await win.aiCharacterEnricher.enrichCharacters({ settings: { provider: 'ollama', providers: { ollama: {} } } });

    expect(result.ok).toBe(false);
    expect(win.characterStudioData.getWorksheet('Carlos')).toBeTruthy();
  });
});
