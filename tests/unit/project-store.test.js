import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { JSDOM } from 'jsdom';

const ROOT = join(import.meta.dirname, '../..');

function loadProjectModules(beforeInit) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', {
    url: 'https://tellstory.local/',
    runScripts: 'outside-only'
  });
  const win = dom.window;
  win.console = console;
  if (beforeInit) beforeInit(win);
  win.eval(readFileSync(join(ROOT, 'src/core/core.js'), 'utf8'));
  win.eval(readFileSync(join(ROOT, 'src/core/app-storage.js'), 'utf8'));
  win.eval(readFileSync(join(ROOT, 'src/core/project-store.js'), 'utf8'));
  win.eval(readFileSync(join(ROOT, 'src/designer/designer-data.js'), 'utf8'));
  win.eval(readFileSync(join(ROOT, 'src/publish/publish-model.js'), 'utf8'));
  return win;
}

describe('tellstoryProjectStore', () => {
  it('generates and shares a stable UUID projectId across state, designerData, and publishModel', () => {
    const win = loadProjectModules();
    const pid = win.tellstoryProjectStore.ensureProjectId('my_story.ink');

    expect(pid).toMatch(/^[0-9a-f-]{36}$/i);
    expect(win.TSCore.state.projectId).toBe(pid);
    expect(win.publishModel.storyId()).toBe(pid);

    win.TSCore.state.fileName = 'my_story.ink';
    const sf = win.designerData.createSceneFile();
    expect(sf.storyId).toBe(pid);
  });

  it('migrates legacy localStorage buckets into the unified project store', async () => {
    const win = loadProjectModules((w) => {
      w.localStorage.setItem('tellstory_autosave', JSON.stringify({ fileName: 'old.ink', rawSource: '=== start ===\nHi\n-> END', savedAt: 100 }));
      w.localStorage.setItem('tellstory_snapshots', JSON.stringify([{ name: 'Snap 1', fileName: 'old.ink', source: 'Hi', savedAt: 200 }]));
      w.localStorage.setItem('tellstory_scenes_old_ink', JSON.stringify({ version: 1, storyId: 's1', scenes: { start: { id: 'start' } } }));
      w.localStorage.setItem('tellstory_characters_old_ink', JSON.stringify({ mara: { role: 'Hero' } }));
      w.localStorage.setItem('tellstory_publish_old-123', JSON.stringify({ metadata: { title: 'Old Book' }, manuscriptMarkdown: '# Ch 1' }));
    });

    await win.tellstoryProjectStore.ready;

    expect(win.tellstoryProjectStore.getValue('autosaves', 'latest').fileName).toBe('old.ink');
    expect(win.tellstoryProjectStore.getValue('snapshots', 'default').items).toHaveLength(1);
    expect(win.tellstoryProjectStore.getValue('scenes', 'old_ink').scenes.start.id).toBe('start');
    expect(win.tellstoryProjectStore.getValue('characters', 'old_ink').mara.role).toBe('Hero');
    expect(win.tellstoryProjectStore.getValue('publish', 'old-123').metadata.title).toBe('Old Book');
  });

  it('exposes the unified tellstory-projects bucket in appStorage', () => {
    const win = loadProjectModules();
    const ids = win.tellstoryAppStorage.listBuckets().map((b) => b.id);
    expect(ids).toContain('projects');
  });

  it('requests navigator.storage.persist() on first save', async () => {
    const persistMock = vi.fn().mockResolvedValue(true);
    const win = loadProjectModules((w) => {
      Object.defineProperty(w.navigator, 'storage', {
        value: { persist: persistMock },
        configurable: true
      });
    });

    win.tellstoryProjectStore.setValue('scenes', 'proj-1', { version: 1, scenes: {} });
    win.tellstoryProjectStore.setValue('scenes', 'proj-2', { version: 1, scenes: {} });

    expect(persistMock).toHaveBeenCalledTimes(1);
  });

  it('exports a .tellstory.zip archive containing ink, scenes, lore, and assets', async () => {
    const win = loadProjectModules((w) => {
      w.aiStore = {
        getLore: () => Promise.resolve({ characters: 'Mara', setting: 'Library' })
      };
      w.assetStore = {
        exportBundle: (_ids, cb) => cb(null, {
          assets: [
            { meta: { id: 'a1', name: 'bg.png' }, data: 'data:image/png;base64,iVBORw0KGgo=' }
          ]
        })
      };
    });

    const pid = win.tellstoryProjectStore.ensureProjectId('mystery.ink');
    win.TSCore.state.fileName = 'mystery.ink';
    win.TSCore.state.rawSource = '-> start\n=== start ===\nHello\n-> END\n';
    win.tellstoryProjectStore.setValue('scenes', pid, { version: 1, scenes: { start: { id: 'start' } } });

    const backup = await win.tellstoryProjectStore.exportFullBackup();
    expect(backup.fileName).toBe('mystery.tellstory.zip');
    expect(backup.bytes[0]).toBe(0x50); // 'P'
    expect(backup.bytes[1]).toBe(0x4b); // 'K'
    const text = Buffer.from(backup.bytes).toString('latin1');
    expect(text).toContain('manifest.json');
    expect(text).toContain('mystery.ink');
    expect(text).toContain('scenes.json');
    expect(text).toContain('lore.json');
    expect(text).toContain('assets/index.json');
    expect(text).toContain('assets/a1_bg.png');
  });
});
