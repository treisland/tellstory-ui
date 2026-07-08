import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { JSDOM } from 'jsdom';

const ROOT = join(import.meta.dirname, '../..');

function loadAiModules(files = []) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', {
    url: 'http://tellstory.local/',
    runScripts: 'outside-only'
  });
  dom.window.console = console;
  for (const file of [
    'src/core/core.js',
    'src/core/parser.js',
    ...files
  ]) {
    dom.window.eval(readFileSync(join(ROOT, file), 'utf8'));
  }
  return dom.window;
}

describe('aiProductionContext', () => {
  it('summarizes story, scene metadata, Designer coverage, and linked assets', () => {
    const win = loadAiModules(['src/ai/ai-production-context.js']);
    const source = [
      '-> start',
      '',
      '=== start ===',
      '# TYPE: intro',
      '# LOCATION: Library',
      '# MOOD: tense',
      '# BACKGROUND: bg_library',
      'Dust hangs in the room.',
      '* [Search the desk] -> desk',
      '',
      '=== desk ===',
      '# TYPE: exploration',
      'A drawer sticks.',
      '-> END'
    ].join('\n');
    const parsed = win.parseInk(source);
    win.editor = {
      state: {
        fileName: 'mystery_story.ink',
        parsedData: parsed,
        selectedKnot: 'start',
        validationResults: {
          errors: [],
          warnings: [{ knot: 'desk', message: 'Scene has no visual layout.' }]
        }
      }
    };
    win.designerData = {
      getSceneFile() {
        return {
          scenes: {
            start: {
              canvas: { background: '#asset:bg_library' },
              widgets: [{ type: 'image', props: { src: '#asset:portrait_mara' } }]
            }
          }
        };
      },
      getAsset(id) {
        if (id === 'bg_library') {
          return {
            id,
            name: 'Library Background',
            source: 'assetlibrary',
            assetlibraryFileUrl: 'https://assets.local/files/bg_library'
          };
        }
        return null;
      }
    };
    win.assetLibraryClient = { isEnabled: () => true };

    const report = win.aiProductionContext.build({ knotName: 'start', knotSource: parsed.knots.start.rawSource });
    const markdown = win.aiProductionContext.buildMarkdown({ knotName: 'start', knotSource: parsed.knots.start.rawSource });

    expect(report.story.overview.knotCount).toBe(2);
    expect(report.story.overview.choiceCount).toBe(1);
    expect(report.currentScene.metadata.LOCATION).toBe('Library');
    expect(report.designer.missingSceneCount).toBe(1);
    expect(report.assets.linkedCount).toBe(1);
    expect(report.assets.missing).toContain('portrait_mara');
    expect(markdown).toContain('TellStory Production Diagnostics');
    expect(markdown).toContain('Remote-only linked assets: Library Background');
  });

  it('registers production assistant commands and resolves production prompts', () => {
    const win = loadAiModules([
      'src/ai/ai-production-context.js',
      'src/ai/ai-prompts.js'
    ]);
    const parsed = win.parseInk([
      '-> start',
      '',
      '=== start ===',
      '# TYPE: intro',
      'Hello.',
      '-> END'
    ].join('\n'));
    win.editor = {
      state: {
        fileName: 'tiny.ink',
        parsedData: parsed,
        selectedKnot: 'start',
        validationResults: { errors: [], warnings: [] }
      }
    };

    const command = win.aiPrompts.getCommand('production_review');
    const prompt = win.aiPrompts.resolvePrompt('production_review', {
      knotName: 'start',
      knotSource: parsed.knots.start.rawSource
    });

    expect(command.category).toBe('production');
    expect(command.pipelineKind).toBe('production');
    expect(prompt).toContain('Story Health');
    expect(prompt).toContain('TellStory Production Diagnostics');
  });
});
