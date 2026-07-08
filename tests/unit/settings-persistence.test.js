import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { JSDOM } from 'jsdom';

const ROOT = join(import.meta.dirname, '../..');

function evalScript(win, rel) {
  win.eval(readFileSync(join(ROOT, rel), 'utf8'));
}

function loadSettingsApp(options = {}) {
  const dom = new JSDOM('<!doctype html><html><body><div id="settings-modal"></div></body></html>', {
    url: options.url || 'https://tellstory-ui.lan/',
    runScripts: 'outside-only'
  });
  const win = dom.window;
  win.console = console;
  if (options.runtimeConfig) win.TELLSTORY_CONFIG = options.runtimeConfig;
  if (options.fetch) win.fetch = options.fetch;
  evalScript(win, 'src/core/runtime-config.js');
  evalScript(win, 'src/core/core.js');
  evalScript(win, 'src/core/app-storage.js');
  if (options.beforeSettings) options.beforeSettings(win);
  evalScript(win, 'src/ai/settings.js');
  return win;
}

describe('settings persistence and runtime config', () => {
  it('uses runtime AssetLibrary defaults for a fresh browser', () => {
    const win = loadSettingsApp({
      runtimeConfig: { assetLibrary: { enabled: true, baseUrl: 'https://assets.local/' } }
    });

    expect(win.settingsManager.get('assetLibraryEnabled')).toBe(true);
    expect(win.settingsManager.get('assetLibraryBaseUrl')).toBe('https://assets.local');
    expect(win.settingsManager.getSource('assetLibraryBaseUrl')).toBe('runtime');
  });

  it('keeps local AssetLibrary settings ahead of runtime defaults', () => {
    const win = loadSettingsApp({
      runtimeConfig: { assetLibrary: { enabled: true, baseUrl: 'https://assets.local' } },
      beforeSettings(win) {
        win.localStorage.setItem('tellstory_asset_library_enabled', '0');
        win.localStorage.setItem('tellstory_asset_library_base_url', 'https://custom.local');
      }
    });

    expect(win.settingsManager.get('assetLibraryEnabled')).toBe(false);
    expect(win.settingsManager.get('assetLibraryBaseUrl')).toBe('https://custom.local');
    expect(win.settingsManager.getSource('assetLibraryBaseUrl')).toBe('local');
  });

  it('ignores legacy hosted cloud settings after Firebase removal', async () => {
    const win = loadSettingsApp({
      beforeSettings(win) {
        win.localStorage.setItem('tellstory_asset_library_enabled', '1');
        win.localStorage.setItem('tellstory_asset_library_base_url', 'https://local-assets.test');
        win.localStorage.setItem('tellstory_asset_library_token', 'local-token');
        win.firebaseDB = {
          isAuthenticated: () => true,
          loadSettings: () => Promise.resolve({
            theme: 'light',
            assetLibraryEnabled: false,
            assetLibraryBaseUrl: '',
            assetLibraryToken: 'cloud-token'
          })
        };
      }
    });

    await win.settingsManager.loadSettingsFromCloud();
    await Promise.resolve();

    expect(win.settingsManager.get('theme')).not.toBe('light');
    expect(win.settingsManager.get('assetLibraryEnabled')).toBe(true);
    expect(win.settingsManager.get('assetLibraryBaseUrl')).toBe('https://local-assets.test');
    expect(win.settingsManager.get('assetLibraryToken')).toBe('local-token');
  });

  it('does not save settings to hosted cloud after Firebase removal', async () => {
    let saved = null;
    const win = loadSettingsApp({
      beforeSettings(win) {
        win.firebaseDB = {
          isAuthenticated: () => true,
          loadSettings: () => Promise.resolve(null),
          saveSettings: (data) => { saved = data; return Promise.resolve(); }
        };
      }
    });

    win.settingsManager.set('theme', 'light');
    await Promise.resolve();

    expect(saved).toBeNull();
  });

  it('exports and imports browser-local settings including AssetLibrary values', () => {
    const win = loadSettingsApp();
    win.settingsManager.set('assetLibraryEnabled', true);
    win.settingsManager.set('assetLibraryBaseUrl', 'https://assets.example');
    win.settingsManager.set('assetLibraryToken', 'secret');

    const backup = win.settingsManager.exportLocalSettings();
    expect(backup.localStorage.tellstory_asset_library_enabled).toBe('1');
    expect(backup.localStorage.tellstory_asset_library_base_url).toBe('https://assets.example');
    expect(backup.localStorage.tellstory_asset_library_token).toBe('secret');

    const fresh = loadSettingsApp();
    fresh.settingsManager.importLocalSettings(backup);
    expect(fresh.settingsManager.get('assetLibraryEnabled')).toBe(true);
    expect(fresh.settingsManager.get('assetLibraryBaseUrl')).toBe('https://assets.example');
    expect(fresh.settingsManager.get('assetLibraryToken')).toBe('secret');
  });

  it('identifies the expected local app storage buckets', () => {
    const win = loadSettingsApp();
    const ids = win.tellstoryAppStorage.listBuckets().map((bucket) => bucket.id);

    expect(ids).toEqual(expect.arrayContaining(['settings', 'editor', 'designer', 'characters', 'ai', 'assets']));
  });
});
