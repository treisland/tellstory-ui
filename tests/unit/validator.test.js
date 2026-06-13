import { describe, expect, it } from 'vitest';
import { loadCoreGlobals } from './helpers/load-tellstory.js';

function issueTypes(issues) {
  return issues.map((issue) => issue.type);
}

describe('validateStory', () => {
  it('accepts a basic branching story with reachable endings', () => {
    const { parseInk, validateStory } = loadCoreGlobals();
    const parsed = parseInk([
      '-> start',
      '',
      '=== start ===',
      '* [Left] -> left',
      '* [Right] -> right',
      '',
      '=== left ===',
      '-> END',
      '',
      '=== right ===',
      '-> END'
    ].join('\n'));
    const results = validateStory(parsed);

    expect(results.errors).toEqual([]);
    expect(results.warnings).toEqual([]);
    expect(results.stats.reachableKnots).toBe(3);
    expect(results.stats.totalPaths).toBe(2);
  });

  it('reports broken diverts and missing choice targets', () => {
    const { parseInk, validateStory } = loadCoreGlobals();
    const parsed = parseInk([
      '-> start',
      '',
      '=== start ===',
      '* [Go missing] -> nowhere',
      '-> also_missing'
    ].join('\n'));
    const results = validateStory(parsed);

    expect(issueTypes(results.errors)).toContain('broken_divert');
    expect(issueTypes(results.errors)).toContain('missing_target');
  });

  it('reports dead ends', () => {
    const { parseInk, validateStory } = loadCoreGlobals();
    const parsed = parseInk([
      '-> start',
      '',
      '=== start ===',
      'Nothing else happens.'
    ].join('\n'));
    const results = validateStory(parsed);

    expect(issueTypes(results.errors)).toContain('dead_end');
  });

  it('warns about choice exhaustion in revisitable non-sticky choice knots', () => {
    const { parseInk, validateStory } = loadCoreGlobals();
    const parsed = parseInk([
      '-> start',
      '',
      '=== start ===',
      '* [Loop] -> start',
      '* [Leave] -> end',
      '',
      '=== end ===',
      '-> END'
    ].join('\n'));
    const results = validateStory(parsed);

    expect(issueTypes(results.warnings)).toContain('choice_exhaustion');
  });
});
