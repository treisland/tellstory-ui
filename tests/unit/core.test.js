import { describe, expect, it } from 'vitest';
import { loadCoreGlobals } from './helpers/load-tellstory.js';

describe('TSCore', () => {
  it('escapes HTML for safe insertion into attribute and HTML contexts', () => {
    const { TSCore } = loadCoreGlobals();

    expect(TSCore.escapeHtml('<img src=x onerror="alert(1)">')).toBe(
      '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;'
    );
  });

  it('reads chapter metadata cascaded to child knots', () => {
    const { TSCore, parseInk } = loadCoreGlobals();
    const parsed = parseInk([
      '-> act_one',
      '',
      '=== act_one ===',
      '# CHAPTER: Act One',
      '# LOCATION: Harbor',
      '-> dock',
      '',
      '=== dock ===',
      'Fog rolls in.',
      '-> END'
    ].join('\n'));

    expect(parsed.knots.act_one.type).toBe('chapter');
    expect(parsed._chapterMap.dock).toBe('act_one');
    expect(TSCore.getEffectiveKnotMeta(parsed.knots.dock, 'LOCATION', parsed)).toBe('Harbor');
  });
});
