import { describe, expect, it } from 'vitest';
import { loadCoreGlobals } from './helpers/load-tellstory.js';

describe('parseInk', () => {
  it('parses branching choices, diverts, variables, and conditions', () => {
    const { parseInk } = loadCoreGlobals();
    const parsed = parseInk([
      'VAR courage = 1',
      'VAR has_key = false',
      '-> start',
      '',
      '=== start ===',
      '# TYPE: intro',
      'The door waits.',
      '* [Open it] -> open',
      '+ {has_key} [Use the key] -> unlock',
      '',
      '=== open ===',
      '~ courage = courage + 1',
      '{courage > 1: You feel braver.}',
      '-> END',
      '',
      '=== unlock ===',
      '-> END'
    ].join('\n'));

    expect(parsed.startKnot).toBe('start');
    expect(parsed.metadata.totalKnots).toBe(3);
    expect(parsed.variables.courage.type).toBe('number');
    expect(parsed.variables.has_key.type).toBe('bool');
    expect(parsed.knots.start.choices).toHaveLength(2);
    expect(parsed.knots.start.choices[1]).toMatchObject({
      text: 'Use the key',
      target: 'unlock',
      condition: 'has_key',
      sticky: true
    });
    expect(parsed.knots.start.diverts).toEqual(['open', 'unlock']);
    expect(parsed.knots.open.variablesSet).toContain('courage');
    expect(parsed.knots.open.variablesRead).toContain('courage');
    expect(parsed.knots.open.conditionals[0]).toMatchObject({
      variable: 'courage',
      operator: '>',
      value: '1'
    });
  });

  it('builds chapter order and metadata from chapter knots', () => {
    const { parseInk } = loadCoreGlobals();
    const parsed = parseInk([
      '-> chapter_a',
      '',
      '=== chapter_a ===',
      '# CHAPTER: Arrival',
      '# MOOD: uneasy',
      '-> scene_a',
      '',
      '=== scene_a ===',
      'A gull cries.',
      '-> END',
      '',
      '=== chapter_b ===',
      '# CHAPTER: Departure',
      '-> scene_b',
      '',
      '=== scene_b ===',
      'The ferry leaves.',
      '-> END'
    ].join('\n'));

    expect(parsed._chapterOrder).toEqual(['chapter_a', 'chapter_b']);
    expect(parsed._chapterMeta.chapter_a).toMatchObject({
      title: 'Arrival',
      mood: 'uneasy'
    });
    expect(parsed._chapterMap.scene_a).toBe('chapter_a');
    expect(parsed._chapterMap.scene_b).toBe('chapter_b');
  });
});
