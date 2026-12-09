import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { JSDOM } from 'jsdom';

const ROOT = join(import.meta.dirname, '../..');

function loadRemovalHelper() {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', {
    url: 'http://tellstory.local/editor',
    runScripts: 'outside-only'
  });
  dom.window.console = console;
  dom.window.eval(readFileSync(join(ROOT, 'src/designer/designer-asset-removal.js'), 'utf8'));
  return dom.window.designerAssetRemoval;
}

describe('designerAssetRemoval', () => {
  it('identifies URL-sourced assets as linked', () => {
    const helper = loadRemovalHelper();
    const linked = { id: 'asset-1', source: 'url' };

    expect(helper.isLinkedAsset(linked)).toBe(true);
    expect(helper.removalLabel(linked)).toBe('Delete');
    expect(helper.removalTooltip(linked)).toBe('Delete');
    expect(helper.removalConfirm(linked)).toBe('Delete this asset from TellStory?');
    expect(helper.removalToast(linked)).toBe('Deleted asset from TellStory.');
  });

  it('keeps delete language for local TellStory assets', () => {
    const helper = loadRemovalHelper();
    const local = { id: 'asset-2', source: 'local' };

    expect(helper.isLinkedAsset(local)).toBe(false);
    expect(helper.removalLabel(local)).toBe('Delete');
    expect(helper.removalTooltip(local)).toBe('Delete');
    expect(helper.removalConfirm(local)).toBe('Delete this asset from TellStory?');
  });

  it('formats bulk deletion copy', () => {
    const helper = loadRemovalHelper();
    const assets = [
      { id: 'linked', source: 'url' },
      { id: 'local', source: 'local' }
    ];

    expect(helper.bulkRemovalLabel(assets)).toBe('Delete');
    expect(helper.bulkRemovalConfirm(assets)).toBe('Delete 2 assets from TellStory?');
    expect(helper.bulkRemovalToast(assets)).toBe('Deleted 2 assets from TellStory.');
  });
});
