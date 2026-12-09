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
  it('loads runtime docsUrl and authMode defaults for a fresh browser', () => {
    const win = loadSettingsApp({
      runtimeConfig: { docsUrl: 'https://docs.example/', authMode: 'oidc' }
    });

    expect(win.tellstoryRuntimeConfig.getDocsUrl()).toBe('https://docs.example');
    expect(win.tellstoryRuntimeConfig.getAuthMode()).toBe('oidc');
  });

  it('persists local editor settings in localStorage', () => {
    const win = loadSettingsApp({
      beforeSettings(win) {
        win.localStorage.setItem('tellstory_theme', 'light');
        win.localStorage.setItem('tellstory_font_size', '16');
      }
    });

    expect(win.settingsManager.get('theme')).toBe('light');
    expect(win.settingsManager.get('fontSize')).toBe(16);
    expect(win.settingsManager.getSource('theme')).toBe('default');
  });

  it('ignores legacy hosted cloud settings after Firebase removal', async () => {
    const win = loadSettingsApp({
      beforeSettings(win) {
        win.localStorage.setItem('tellstory_theme', 'dark');
        win.firebaseDB = {
          isAuthenticated: () => true,
          loadSettings: () => Promise.resolve({
            theme: 'light'
          })
        };
      }
    });

    await win.settingsManager.loadSettingsFromCloud();
    await Promise.resolve();

    expect(win.settingsManager.get('theme')).toBe('dark');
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

  it('exports and imports browser-local settings', () => {
    const win = loadSettingsApp();
    win.settingsManager.set('theme', 'light');
    win.settingsManager.set('fontSize', 15);
    win.settingsManager.set('layout', 'breadthfirst');

    const backup = win.settingsManager.exportLocalSettings();
    expect(backup.localStorage.tellstory_theme).toBe('light');
    expect(backup.localStorage.tellstory_font_size).toBe('15');
    expect(backup.localStorage.tellstory_layout).toBe('breadthfirst');

    const fresh = loadSettingsApp();
    fresh.settingsManager.importLocalSettings(backup);
    expect(fresh.settingsManager.get('theme')).toBe('light');
    expect(fresh.settingsManager.get('fontSize')).toBe(15);
    expect(fresh.settingsManager.get('layout')).toBe('breadthfirst');
  });

  it('identifies the expected local app storage buckets', () => {
    const win = loadSettingsApp();
    const ids = win.tellstoryAppStorage.listBuckets().map((bucket) => bucket.id);

    expect(ids).toEqual(expect.arrayContaining(['settings', 'editor', 'designer', 'characters', 'ai', 'assets']));
  });
});
