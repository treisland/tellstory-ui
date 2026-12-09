import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { JSDOM } from 'jsdom';

const ROOT = join(import.meta.dirname, '../..');

function loadUxModule(setup) {
  const dom = new JSDOM(`<!doctype html><html><body>
    <button id="btn-ui-tier-toggle">Simple</button>
    <button id="btn-command-palette">Ctrl+K</button>
    <button id="btn-walkthrough">Walkthrough</button>
    <button id="btn-add-knot">Add Knot</button>
    <button data-ws-switch="editor">Graph</button>
    <button data-ws-switch="writer">Writer</button>
    <button data-ws-switch="preview">Play</button>
    <button data-layout="dagre">Dagre</button>
  </body></html>`, {
    url: 'https://tellstory.local/',
    runScripts: 'outside-only'
  });
  const win = dom.window;
  win.console = console;
  win.eval(readFileSync(join(ROOT, 'src/core/core.js'), 'utf8'));
  if (setup) setup(win);
  win.eval(readFileSync(join(ROOT, 'src/editor/ux-polish.js'), 'utf8'));
  return win;
}

describe('tellstoryUX', () => {
  it('defaults to simple UI tier and toggles between simple and studio', () => {
    const win = loadUxModule();
    expect(win.tellstoryUX.getUiTier()).toBe('simple');
    expect(win.document.body.classList.contains('ui-tier-simple')).toBe(true);

    win.tellstoryUX.toggleUiTier();
    expect(win.tellstoryUX.getUiTier()).toBe('studio');
    expect(win.document.body.classList.contains('ui-tier-studio')).toBe(true);
    expect(win.document.getElementById('btn-ui-tier-toggle').textContent).toBe('Studio');
  });

  it('opens and steps through the 60-second first-run walkthrough', () => {
    const win = loadUxModule();
    const card = win.document.getElementById('ts-walkthrough-card');
    expect(card).not.toBeNull();
    expect(card.hidden).toBe(false);
    expect(card.textContent).toContain('1. Create a Knot');

    win.document.getElementById('ts-wt-next').click();
    expect(card.textContent).toContain('2. Add a Choice');

    win.document.getElementById('ts-wt-next').click();
    expect(card.textContent).toContain('3. Play Your Story');

    win.document.getElementById('ts-wt-finish').click();
    expect(card.hidden).toBe(true);
    expect(win.localStorage.getItem('tellstory_walkthrough_done')).toBe('1');
  });

  it('filters knots, layouts, exports, and AI actions in the Command Palette', () => {
    const win = loadUxModule((w) => {
      w.TSCore.state.parsedData = {
        knots: {
          start: {},
          forest_clearing: {}
        }
      };
      w.aiPrompts = {
        getAllCommands: () => [{ id: 'proofread', slug: '/proofread', label: 'Proofread Scene' }]
      };
    });

    const knotResults = win.tellstoryUX.filterCommands('forest');
    expect(knotResults.some((item) => item.category === 'Knot' && item.label === 'forest_clearing')).toBe(true);

    const aiResults = win.tellstoryUX.filterCommands('/proofread');
    expect(aiResults.some((item) => item.category === 'AI' && item.label.includes('/proofread'))).toBe(true);

    win.tellstoryUX.openCommandPalette();
    const modal = win.document.getElementById('ts-command-palette');
    expect(modal).not.toBeNull();
    expect(modal.hidden).toBe(false);

    win.tellstoryUX.closeCommandPalette();
    expect(modal.hidden).toBe(true);
  });
});
