import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { JSDOM } from 'jsdom';

const ROOT = join(import.meta.dirname, '../..');

function loadClient() {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', {
    url: 'http://tellstory.local/editor',
    runScripts: 'outside-only'
  });
  dom.window.console = console;
  dom.window.eval(readFileSync(join(ROOT, 'src/core/core.js'), 'utf8'));
  dom.window.eval(readFileSync(join(ROOT, 'src/core/assetlibrary-client.js'), 'utf8'));
  return dom.window;
}

describe('assetLibraryClient', () => {
  it('builds picker URLs with base URL, kind, state, and target origin', () => {
    const win = loadClient();
    win.localStorage.setItem('tellstory_asset_library_enabled', '1');
    win.localStorage.setItem('tellstory_asset_library_base_url', 'http://assets.local/');

    const url = win.assetLibraryClient.buildPickerUrl({ kind: 'image' });

    expect(url).toBe('http://assets.local/picker?kind=image&state=active&target_origin=http%3A%2F%2Ftellstory.local');
  });

  it('normalizes relative file and thumbnail URLs against AssetLibrary base URL', () => {
    const win = loadClient();
    const asset = win.assetLibraryClient.normalizeAsset({
      id: 42,
      display_name: 'Cover',
      kind: 'image',
      file_url: '/api/v1/assets/42/file',
      thumbnail_url: 'api/v1/assets/42/thumbnail'
    }, 'http://assets.local');

    expect(asset.id).toBe('42');
    expect(asset.file_url).toBe('http://assets.local/api/v1/assets/42/file');
    expect(asset.thumbnail_url).toBe('http://assets.local/api/v1/assets/42/thumbnail');
    expect(asset.name).toBe('Cover');
  });

  it('builds TellStory usage reference payloads', () => {
    const win = loadClient();
    const payload = win.assetLibraryClient.buildReferencePayload({
      entityType: 'scene',
      entityId: 'start',
      field: 'canvas.background',
      label: 'start background'
    });

    expect(payload).toEqual({
      app_id: 'tellstory-ui',
      app_name: 'TellStory UI',
      entity_type: 'scene',
      entity_id: 'start',
      field: 'canvas.background',
      label: 'start background'
    });
  });

  it('marks AssetLibrary reference sync pending when create fails', async () => {
    const win = loadClient();
    win.localStorage.setItem('tellstory_asset_library_enabled', '1');
    win.localStorage.setItem('tellstory_asset_library_base_url', 'http://assets.local');

    let update = null;
    win.fetch = () => Promise.resolve({ ok: false, status: 503, json: () => Promise.resolve({}) });
    win.assetStore = {
      getAll(callback) {
        callback(null, [{ id: 'ast_local', source: 'assetlibrary', assetlibraryId: '42', assetlibraryReferenceIds: {} }]);
      },
      getUsageReferenceMap(callback) {
        callback(null, {
          ast_local: [{
            key: 'scene:start:canvas.background',
            entityType: 'scene',
            entityId: 'start',
            field: 'canvas.background',
            label: 'start background'
          }]
        });
      },
      updateMeta(id, changes, callback) {
        update = { id, changes };
        callback(null);
      }
    };

    await new Promise((resolve) => {
      win.assetLibraryClient.reconcileReferences(() => resolve());
    });

    expect(update).toEqual({
      id: 'ast_local',
      changes: { assetlibraryPendingSync: true }
    });
  });
});
