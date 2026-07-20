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

  it('builds scene-aware search context from story metadata', () => {
    const win = loadClient();
    const search = win.assetLibraryClient.buildSceneSearchContext({
      location: 'Basement',
      character: 'Mara',
      mood: 'tense',
      music: 'quiet-piano'
    }, { intent: 'background' });

    expect(search.kind).toBe('image');
    expect(search.terms).toEqual(['Basement', 'Mara', 'tense', 'quiet piano']);
    expect(search.visualTerms).toEqual(['Basement', 'tense', 'Mara']);
    expect(search.audioTerms).toEqual(['quiet piano', 'tense', 'Basement']);
  });

  it('searches AssetLibrary with API v1 filters for scene context', async () => {
    const win = loadClient();
    win.localStorage.setItem('tellstory_asset_library_enabled', '1');
    win.localStorage.setItem('tellstory_asset_library_base_url', 'http://assets.local');

    let requestedUrl = '';
    win.fetch = (url) => {
      requestedUrl = url;
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({
          assets: [{
            id: 7,
            display_name: 'Basement Rain',
            kind: 'audio',
            file_url: '/api/v1/assets/7/file',
            thumbnail_url: '/api/v1/assets/7/thumbnail'
          }]
        })
      });
    };

    const result = await win.assetLibraryClient.searchForSceneContext(
      { location: 'Basement', mood: 'tense' },
      { intent: 'music', q: 'rain', tag: 'storm', collection: 'Mystery Story' }
    );

    expect(requestedUrl).toBe('http://assets.local/api/v1/assets?q=rain&kind=audio&tag=storm&collection=Mystery%20Story&state=active');
    expect(result.search.kind).toBe('audio');
    expect(result.assets[0].file_url).toBe('http://assets.local/api/v1/assets/7/file');
  });

  it('lists tags and collections for read-only organization filters', async () => {
    const win = loadClient();
    win.localStorage.setItem('tellstory_asset_library_enabled', '1');
    win.localStorage.setItem('tellstory_asset_library_base_url', 'http://assets.local');

    const requested = [];
    win.fetch = (url) => {
      requested.push(url);
      if (url.endsWith('/api/v1/tags')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ items: [{ name: 'basement', count: 3 }, 'tense'] })
        });
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ collections: [{ name: 'Mystery Story', asset_count: 8 }] })
      });
    };

    const tags = await win.assetLibraryClient.listTags();
    const collections = await win.assetLibraryClient.listCollections();

    expect(requested).toEqual([
      'http://assets.local/api/v1/tags',
      'http://assets.local/api/v1/collections'
    ]);
    expect(tags).toEqual([{ name: 'basement', count: 3 }, { name: 'tense', count: null }]);
    expect(collections).toEqual([{ name: 'Mystery Story', count: 8 }]);
  });


  it('routes API reads through a configured same-origin proxy while preserving AssetLibrary URLs', async () => {
    const win = loadClient();
    win.tellstoryRuntimeConfig = {
      getAssetLibraryDefaults: () => ({ enabled: true, baseUrl: 'https://assets.local', proxyPath: '/api/assetlibrary' })
    };

    let requestedUrl = '';
    let requestedOptions = null;
    win.fetch = (url, options) => {
      requestedUrl = url;
      requestedOptions = options || {};
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ assets: [{ id: 5, display_name: 'Shared Cover', kind: 'image', file_url: '/file/5' }] })
      });
    };

    const assets = await win.assetLibraryClient.listAssets({ kind: 'image' });

    expect(requestedUrl).toBe('/api/assetlibrary/api/v1/assets?kind=image&state=active');
    expect(requestedOptions.credentials).toBe('same-origin');
    expect(assets[0].file_url).toBe('https://assets.local/file/5');
  });

  it('uses direct AssetLibrary API with bearer token when a user key is configured even if proxy exists', async () => {
    const win = loadClient();
    win.tellstoryRuntimeConfig = {
      getAssetLibraryDefaults: () => ({ enabled: true, baseUrl: 'https://assets.local', proxyPath: '/api/assetlibrary' })
    };
    win.localStorage.setItem('tellstory_asset_library_token', 'user-key');

    let requestedUrl = '';
    let requestedOptions = null;
    win.fetch = (url, options) => {
      requestedUrl = url;
      requestedOptions = options || {};
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ items: [] })
      });
    };

    await win.assetLibraryClient.listAssets({ kind: 'image' });

    expect(requestedUrl).toBe('https://assets.local/api/v1/assets?kind=image&state=active');
    expect(requestedOptions.credentials).toBeUndefined();
    expect(requestedOptions.headers.Authorization).toBe('Bearer user-key');
  });

  it('keeps auth failures available for the AssetLibrary empty state', async () => {
    const win = loadClient();
    win.tellstoryRuntimeConfig = {
      getAssetLibraryDefaults: () => ({ enabled: true, baseUrl: 'https://assets.local', proxyPath: '/api/assetlibrary' })
    };
    win.fetch = () => Promise.resolve({ ok: false, status: 401, json: () => Promise.resolve({ error: 'Authentication required' }) });

    const assets = await win.assetLibraryClient.listAssets();

    expect(assets).toEqual([]);
    expect(win.assetLibraryClient.getLastError().kind).toBe('auth');
    expect(win.assetLibraryClient.getLastError().status).toBe(401);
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

  it('tests a draft AssetLibrary URL and token without saving them', async () => {
    const win = loadClient();
    win.localStorage.setItem('tellstory_asset_library_enabled', '1');
    win.localStorage.setItem('tellstory_asset_library_base_url', 'https://saved.local');
    win.localStorage.setItem('tellstory_asset_library_token', 'saved-token');

    let requestedUrl = '';
    let requestedOptions = null;
    win.fetch = (url, options) => {
      requestedUrl = url;
      requestedOptions = options || {};
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ assets: [{ id: 1 }, { id: 2 }] })
      });
    };

    const result = await win.assetLibraryClient.testConnection({
      enabled: true,
      baseUrl: 'https://draft.local/',
      proxyPath: '/api/assetlibrary',
      token: 'draft-token'
    });

    expect(requestedUrl).toBe('https://draft.local/api/v1/assets?state=active');
    expect(requestedOptions.headers.Authorization).toBe('Bearer draft-token');
    expect(result.asset_count).toBe(2);
    expect(win.localStorage.getItem('tellstory_asset_library_base_url')).toBe('https://saved.local');
    expect(win.localStorage.getItem('tellstory_asset_library_token')).toBe('saved-token');
  });

  it('reports auth failure when a draft AssetLibrary token cannot list assets', async () => {
    const win = loadClient();
    win.fetch = () => Promise.resolve({ ok: false, status: 401, json: () => Promise.resolve({ error: 'Authentication required' }) });

    await expect(win.assetLibraryClient.testConnection({
      enabled: true,
      baseUrl: 'https://assets.local',
      token: 'bad-token'
    })).rejects.toMatchObject({ kind: 'auth', status: 401 });

    expect(win.assetLibraryClient.getLastError().kind).toBe('auth');
  });
});
