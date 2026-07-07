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
  it('uses unlink language for AssetLibrary assets', () => {
    const helper = loadRemovalHelper();
    const linked = { id: 'asset-1', source: 'assetlibrary' };

    expect(helper.isLinkedAsset(linked)).toBe(true);
    expect(helper.removalLabel(linked)).toBe('Remove Link');
    expect(helper.removalTooltip(linked)).toBe('Remove from TellStory');
    expect(helper.removalConfirm(linked)).toContain('AssetLibrary asset will not be deleted');
    expect(helper.removalToast(linked)).toContain('AssetLibrary original was not deleted');
  });

  it('keeps delete language for local TellStory assets', () => {
    const helper = loadRemovalHelper();
    const local = { id: 'asset-2', source: 'local' };

    expect(helper.isLinkedAsset(local)).toBe(false);
    expect(helper.removalLabel(local)).toBe('Delete');
    expect(helper.removalTooltip(local)).toBe('Delete');
    expect(helper.removalConfirm(local)).toBe('Delete this asset from TellStory?');
  });

  it('explains mixed bulk removal boundaries', () => {
    const helper = loadRemovalHelper();
    const assets = [
      { id: 'linked', source: 'assetlibrary' },
      { id: 'local', source: 'local' }
    ];

    expect(helper.bulkRemovalLabel([{ source: 'assetlibrary' }])).toBe('Remove Links');
    expect(helper.bulkRemovalLabel(assets)).toBe('Remove Selected');
    expect(helper.bulkRemovalConfirm(assets)).toContain('Linked AssetLibrary originals will not be deleted');
    expect(helper.bulkRemovalToast(assets)).toBe('Removed 1 linked and deleted 1 local asset.');
  });
});
