import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { JSDOM } from 'jsdom';

const ROOT = join(import.meta.dirname, '../..');

function loadModules(files = [], body = '') {
  const dom = new JSDOM('<!doctype html><html><body>' + body + '</body></html>', {
    url: 'http://tellstory.local/',
    runScripts: 'outside-only'
  });
  dom.window.console = console;
  for (const file of [
    'src/core/core.js',
    'src/core/tellstory-metadata.js',
    'src/core/parser.js',
    'src/designer/designer-data.js',
    'src/editor/character-studio-data.js',
    ...files
  ]) {
    dom.window.eval(readFileSync(join(ROOT, file), 'utf8'));
  }
  return dom.window;
}

function loadStory(win) {
  const source = [
    '-> start',
    '',
    '=== start ===',
    '# TYPE: intro',
    '# CHARACTER: Mara Vale',
    '# LOCATION: Harbor Archive',
    'Mara Vale: "The logs stop at midnight. That is rarely a kindness."',
    '* [Ask about the keyring] -> archive_key',
    '',
    '=== archive_key ===',
    '# CHARACTER: Mara Vale',
    '# MOOD: guarded',
    'Mara touches the brass keyring at her belt.',
    '-> END'
  ].join('\n');
  const parsed = win.parseInk(source);
  win.editor = {
    state: {
      fileName: 'harbor.ink',
      rawSource: source,
      parsedData: parsed,
      selectedKnot: 'start',
      validationResults: { errors: [], warnings: [] }
    },
    getKnotSource(name) {
      return parsed.knots[name].rawSource;
    }
  };
  win.TSCore.state.fileName = 'harbor.ink';
  win.TSCore.state.rawSource = source;
  win.TSCore.state.parsedData = parsed;
}

describe('characterStudioData', () => {
  it('discovers characters and builds evidence from tagged scenes', () => {
    const win = loadModules();
    loadStory(win);

    const chars = win.characterStudioData.discoverCharacters();
    const evidence = win.characterStudioData.buildEvidence('Mara Vale');

    expect(chars.map((c) => c.displayName)).toContain('Mara Vale');
    expect(evidence.taggedKnots).toEqual(['start', 'archive_key']);
    expect(evidence.dialogueSamples[0]).toContain('logs stop at midnight');
    expect(evidence.locations).toContain('Harbor Archive');
    expect(evidence.moods).toContain('guarded');
  });

  it('creates, edits, locks, and preserves worksheet fields', () => {
    const win = loadModules();
    loadStory(win);
    const api = win.characterStudioData;
    const worksheet = api.putWorksheet(api.createWorksheet('Mara Vale'));

    expect(worksheet.displayName).toBe('Mara Vale');
    expect(api.setField(worksheet, 'visual.visualAnchor', 'storm-worn harbor archivist', 'manual')).toBe(true);
    expect(api.lockField(worksheet, 'visual.visualAnchor', true)).toBe(true);
    expect(api.setField(worksheet, 'visual.visualAnchor', 'wrong value', 'manual')).toBe(false);
    api.putWorksheet(worksheet);

    const saved = api.getWorksheet('Mara Vale');
    expect(saved.visual.visualAnchor.value).toBe('storm-worn harbor archivist');
    expect(saved.lockedFields).toContain('visual.visualAnchor');
  });

  it('generates reusable image prompts and compact context summaries', () => {
    const win = loadModules();
    loadStory(win);
    const api = win.characterStudioData;
    let worksheet = api.putWorksheet(api.createWorksheet('Mara Vale'));
    api.setField(worksheet, 'identity.ageRange', 'late 30s', 'manual');
    api.setField(worksheet, 'identity.occupation', 'harbor archivist', 'manual');
    api.setField(worksheet, 'visual.mustInclude', ['brass keyring', 'ink-stained fingers'], 'manual');
    worksheet = api.putWorksheet(worksheet);
    worksheet = api.updateGeneratedPrompts('Mara Vale');

    expect(worksheet.prompts.portrait.value).toContain('harbor archivist');
    expect(worksheet.prompts.portrait.value).toContain('brass keyring');
    expect(api.buildContextForScene('start')).toContain('Character: Mara Vale');
    expect(api.buildContextForScene('start')).toContain('Visual:');
  });

  it('saves, loads, and deletes global library characters', () => {
    const win = loadModules();
    const api = win.characterStudioData;
    win.localStorage.clear();

    const worksheet = api.putGlobalCharacter(api.createWizardWorksheet({
      scope: 'global',
      displayName: 'Orin Glass',
      purpose: 'mentor',
      spark: 'A retired navigator who lies only when telling the truth would hurt more.'
    }));

    expect(api.getGlobalCharacter('Orin Glass').displayName).toBe('Orin Glass');
    expect(api.getGlobalCharacters()[worksheet.id].scope).toBe('global');
    expect(api.deleteGlobalCharacter(worksheet.id)).toBe(true);
    expect(api.getGlobalCharacter(worksheet.id)).toBeNull();
  });

  it('creates wizard worksheets without story evidence', () => {
    const win = loadModules();
    const api = win.characterStudioData;

    const worksheet = api.createWizardWorksheet({
      scope: 'template',
      displayName: 'Clockwork Rival',
      purpose: 'antagonist',
      depth: 'visual-first',
      genre: 'gaslamp fantasy',
      spark: 'A charming rival who treats every apology like a chess move.',
      visual: 'sharp emerald coat, silver cane, immaculate gloves',
      mustInclude: 'silver cane, emerald coat',
      neverInclude: 'armor'
    });

    expect(worksheet.scope).toBe('template');
    expect(worksheet.template).toBe(true);
    expect(worksheet.evidence.taggedKnots).toEqual([]);
    expect(worksheet.roles.narrative.value).toContain('antagonist');
    expect(worksheet.assets.neededAssets).toContain('character turnaround');
    expect(worksheet.prompts.portrait.value).toContain('silver cane');
  });

  it('copies global and template characters into a story with provenance', () => {
    const win = loadModules();
    loadStory(win);
    const api = win.characterStudioData;
    win.localStorage.clear();

    const global = api.putGlobalCharacter(api.createWizardWorksheet({
      scope: 'global',
      displayName: 'Lena Torch',
      purpose: 'supporting ally',
      spark: 'An investigator who remembers places by their shadows.'
    }));
    const copy = api.copyToStory(global.id);

    expect(copy.scope).toBe('story');
    expect(copy.template).toBe(false);
    expect(copy.source).toBe('global_copy');
    expect(copy.copiedFromGlobalId).toBe(global.id);
    expect(copy.copiedFromName).toBe('Lena Torch');
    expect(copy.evidence.sourceLines[0]).toContain('Copied from global character');
  });

  it('keeps imported story copies independent from global characters after edit', () => {
    const win = loadModules();
    loadStory(win);
    const api = win.characterStudioData;
    win.localStorage.clear();

    const global = api.putGlobalCharacter(api.createWizardWorksheet({
      scope: 'global',
      displayName: 'Rune Bell',
      spark: 'A courier with an impossible route.'
    }));
    const copy = api.copyToStory(global.id);
    api.setField(copy, 'voice.summary', 'Soft-spoken, evasive, and exact.', 'manual');
    api.putWorksheet(copy);

    expect(api.getWorksheet(copy.id).voice.summary.value).toContain('Soft-spoken');
    expect(api.getGlobalCharacter(global.id).voice.summary.value).not.toContain('Soft-spoken');
  });



  it('merges AI worksheet suggestions into empty fields while preserving locked and manual canon fields', () => {
    const win = loadModules();
    loadStory(win);
    const api = win.characterStudioData;
    const worksheet = api.putWorksheet(api.createWorksheet('Mara Vale'));
    api.setField(worksheet, 'identity.occupation', 'harbor archivist', 'manual');
    api.lockField(worksheet, 'identity.occupation', true);
    api.setField(worksheet, 'voice.summary', 'Dry, precise, and evasive under pressure.', 'manual');
    api.putWorksheet(worksheet);

    const result = api.mergeWorksheetSuggestion('Mara Vale', {
      pronouns: 'she/her',
      roles: { gameplay: ['clue provider'] },
      identity: { occupation: 'AI should not replace this', ageRange: 'late 30s' },
      personality: { coreTraits: ['guarded', 'precise'], wants: 'To keep dangerous records out of careless hands.' },
      voice: { summary: 'AI should not replace this either', speechPatterns: ['short corrective sentences'] },
      visual: { visualAnchor: 'storm-worn harbor archivist', mustInclude: ['brass keyring'] },
      assets: { neededAssets: ['neutral portrait', 'voice reference'] },
      evidenceNotes: 'Dialogue and archive scenes suggest guarded precision.'
    }, { confidence: 'medium' });

    const saved = api.getWorksheet('Mara Vale');
    expect(result.changed).toBeGreaterThan(0);
    expect(saved.pronouns.value).toBe('she/her');
    expect(saved.identity.ageRange.value).toBe('late 30s');
    expect(saved.identity.occupation.value).toBe('harbor archivist');
    expect(saved.voice.summary.value).toBe('Dry, precise, and evasive under pressure.');
    expect(saved.visual.visualAnchor.value).toContain('harbor archivist');
    expect(saved.assets.neededAssets).toContain('voice reference');
    expect(saved.evidence.sourceLines.join('\\n')).toContain('AI worksheet suggestion');
  });

  it('deletes worksheet-only characters while tag-discovered characters can be recreated from evidence', () => {
    const win = loadModules();
    loadStory(win);
    const api = win.characterStudioData;

    api.putWorksheet(api.createWorksheet('Manual Only'));
    expect(api.getWorksheet('Manual Only')).toBeTruthy();
    expect(api.deleteWorksheet('Manual Only')).toBe(true);
    expect(api.getWorksheet('Manual Only')).toBeNull();

    api.putWorksheet(api.createWorksheet('Mara Vale'));
    expect(api.deleteWorksheet('Mara Vale')).toBe(true);
    expect(api.getWorksheet('Mara Vale')).toBeNull();
    const recreated = api.ensureStoryWorksheets({ refresh: true }).find((ws) => ws.id === 'mara_vale');
    expect(recreated.displayName).toBe('Mara Vale');
  });

  it('duplicates templates as new variants with new ids and names', () => {
    const win = loadModules();
    const api = win.characterStudioData;
    win.localStorage.clear();

    const template = api.putGlobalCharacter(api.createWizardWorksheet({
      scope: 'template',
      displayName: 'Haunted Heir',
      purpose: 'protagonist',
      spark: 'A noble heir trying to prove the family curse is a political invention.'
    }));
    const variant = api.duplicateAsVariant(template.id, {
      sourceScope: 'global',
      scope: 'template',
      displayName: 'Haunted Heir Variant'
    });

    expect(variant.id).not.toBe(template.id);
    expect(variant.displayName).toBe('Haunted Heir Variant');
    expect(variant.template).toBe(true);
    expect(variant.copiedFromGlobalId).toBe(template.id);
  });

  it('migrates worksheets with visual pack image groups and keeps linked assets synchronized', () => {
    const win = loadModules();
    const api = win.characterStudioData;
    const worksheet = api.createWorksheet('Mara Vale');
    delete worksheet.assets.imageGroups;

    const migrated = api.migrateWorksheet(worksheet);
    expect(Object.keys(migrated.assets.imageGroups)).toEqual(expect.arrayContaining(['profile', 'emotion', 'action', 'outfit', 'reference']));

    api.putWorksheet(migrated);
    api.addCharacterImage('Mara Vale', { assetRef: '#asset:portrait_1', name: 'Neutral portrait' }, { group: 'profile', mood: 'neutral', isDefault: true });
    api.addCharacterImage('Mara Vale', { assetRef: '#asset:angry_1', name: 'Angry face' }, { group: 'emotion', mood: 'angry' });

    const saved = api.getWorksheet('Mara Vale');
    expect(saved.assets.linkedAssetIds).toEqual(expect.arrayContaining(['portrait_1', 'angry_1']));
    expect(api.resolveCharacterImage('Mara Vale', 'angry').assetRef).toBe('#asset:angry_1');
    expect(api.resolveCharacterImage('Mara Vale', 'happy').assetRef).toBe('#asset:portrait_1');
    expect(api.getCharacterImageMoods('Mara Vale')).toEqual(expect.arrayContaining(['neutral', 'angry']));
  });

  it('updates and unlinks character images without deleting the underlying asset reference model', () => {
    const win = loadModules();
    const api = win.characterStudioData;
    api.putWorksheet(api.createWorksheet('Mara Vale'));
    let worksheet = api.addCharacterImage('Mara Vale', { assetRef: '#asset:pose_1', name: 'Action pose' }, { group: 'action', tags: ['running'] });
    const entry = api.allImageEntries(worksheet)[0];

    worksheet = api.updateCharacterImage('Mara Vale', entry.id, { group: 'emotion', mood: 'scared', label: 'Scared turn', tags: 'fear, closeup' });
    const updated = api.allImageEntries(worksheet)[0];
    expect(updated.group).toBe('emotion');
    expect(updated.mood).toBe('scared');
    expect(updated.tags).toEqual(['fear', 'closeup']);

    worksheet = api.unlinkCharacterImage('Mara Vale', entry.id);
    expect(api.allImageEntries(worksheet)).toEqual([]);
    expect(worksheet.assets.linkedAssetIds).toContain('pose_1');
  });

  it('lets Designer character resolution prefer visual packs over legacy portraits and expose pack moods', () => {
    const win = loadModules(['src/designer/designer-characters.js']);
    loadStory(win);
    const api = win.characterStudioData;
    api.putWorksheet(api.createWorksheet('Mara Vale'));
    api.addCharacterImage('Mara Vale', { assetRef: '#asset:pack_angry', name: 'Pack angry' }, { group: 'emotion', mood: 'angry' });
    win.TSCore.state.characters = [{ key: 'mara_vale', name: 'Mara Vale', portraits: { angry: '#asset:legacy_angry' } }];

    expect(win.designerCharacters.resolvePortrait('Mara Vale', 'angry')).toBe('#asset:pack_angry');
    expect(win.designerCharacters.getMoodsForCharacter('Mara Vale')).toContain('angry');
    expect(win.designerCharacters.getCharacterList().map((ch) => ch.key)).toContain('mara_vale');
  });

  it('round-trips enriched worksheets through TellStory Ink metadata without polluting parsed Ink', () => {
    const win = loadModules();
    loadStory(win);
    const api = win.characterStudioData;
    const worksheet = api.putWorksheet(api.createWorksheet('Mara Vale'));
    api.setField(worksheet, 'voice.summary', 'Dry, precise, and impossible to rush.', 'manual');
    api.putWorksheet(worksheet);

    const exported = win.tellstoryMetadata.append(win.editor.state.rawSource);
    expect(exported).toContain(win.tellstoryMetadata.START);

    const stripped = win.tellstoryMetadata.strip(exported);
    expect(stripped.metadata.sceneData.characterWorksheets.characters.mara_vale).toBeTruthy();
    expect(stripped.source).not.toContain(win.tellstoryMetadata.START);
    expect(win.parseInk(stripped.source).knots.start).toBeTruthy();

    const fresh = loadModules();
    expect(fresh.characterStudioData.getWorksheet('Mara Vale')).toBeNull();
    expect(fresh.tellstoryMetadata.restore(stripped.metadata)).toBe(true);
    expect(fresh.characterStudioData.getWorksheet('Mara Vale').voice.summary.value).toContain('impossible to rush');
  });

  it('keeps plain Ink free of TellStory metadata when using the plain export path', () => {
    const source = readFileSync(join(ROOT, 'src/editor/export.js'), 'utf8');
    expect(source).toContain('function doExportPlainInk');
    expect(source).toContain("exportFile(source, getFileName(), { plain: true })");
  });

  it('creates a basic worksheet when selecting a discovered plain-Ink character with no saved worksheet', () => {
    const body = '<div id="character-studio-container"></div>';
    const win = loadModules(['src/editor/character-studio.js'], body);
    loadStory(win);
    win.characterStudio.init();
    expect(win.characterStudioData.getWorksheet('Mara Vale')).toBeTruthy();
    expect(win.document.getElementById('cs-empty').hidden).toBe(true);
    expect(win.document.getElementById('cs-title').textContent).toBe('Mara Vale');
  });


  it('keeps AI Worksheet status visible after dismissing the animated pipeline overlay', async () => {
    vi.useFakeTimers();
    try {
      const body = '<div id="character-studio-container"></div><div id="ai-pipeline-overlay-host" class="ai-pipeline-host" hidden></div>';
      const win = loadModules(['src/ai/ai-pipeline.js', 'src/editor/character-studio.js'], body);
      loadStory(win);
      win.editor.showToast = () => {};
      win.aiStore = { getSettings: () => Promise.resolve({ provider: 'ollama', providers: { ollama: {} } }) };
      let finish;
      win.aiCharacterEnricher = {
        enrichCharacters(opts, callbacks) {
          callbacks.onStart({ count: 1 });
          callbacks.onDraftStart({ count: 1 });
          return new Promise((resolve) => {
            finish = () => {
              callbacks.onMergeStart({ count: 1 });
              callbacks.onDone({ ok: true, enriched: 1 });
              resolve({ ok: true, enriched: 1 });
            };
          });
        }
      };

      win.characterStudio.init();
      win.document.getElementById('cs-ai-profile').click();
      await Promise.resolve();

      const host = win.document.getElementById('ai-pipeline-overlay-host');
      const status = win.document.getElementById('cs-ai-status');
      expect(host.hidden).toBe(false);
      expect(status.hidden).toBe(false);
      expect(status.textContent).toContain('AI Worksheet running');

      host.querySelector('[data-ai-pipeline-dismiss]').click();
      expect(host.hidden).toBe(true);
      expect(status.hidden).toBe(false);
      expect(status.textContent).toContain('AI Worksheet running');

      finish();
      await Promise.resolve();
      expect(status.hidden).toBe(false);
      expect(status.textContent).toContain('Worksheet enriched');
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('aiContext character worksheets', () => {
  it('includes saved character worksheet context in assembled AI messages', () => {
    const win = loadModules(['src/ai/ai-context.js']);
    loadStory(win);
    const api = win.characterStudioData;
    const worksheet = api.putWorksheet(api.createWorksheet('Mara Vale'));
    api.setField(worksheet, 'voice.summary', 'Dry, precise, and evasive under pressure.', 'manual');
    api.putWorksheet(worksheet);

    const messages = win.aiContext.buildContextMessages('harbor.ink', 'Write the next exchange.', null, { model: 'gpt-4o' });
    const combined = messages.map((m) => m.content).join('\n');

    expect(combined).toContain('--- Character Worksheets ---');
    expect(combined).toContain('Dry, precise');
  });

  it('excludes global-only characters from story context until imported', () => {
    const win = loadModules(['src/ai/ai-context.js']);
    loadStory(win);
    const api = win.characterStudioData;
    win.localStorage.clear();

    const global = api.putGlobalCharacter(api.createWizardWorksheet({
      scope: 'global',
      displayName: 'Cass Ember',
      purpose: 'rival',
      spark: 'A duelist who names every debt.'
    }));

    let messages = win.aiContext.buildContextMessages('harbor.ink', 'Continue.', null, { model: 'gpt-4o' });
    let combined = messages.map((m) => m.content).join('\n');
    expect(combined).not.toContain('Cass Ember');

    api.copyToStory(global.id);
    messages = win.aiContext.buildContextMessages('harbor.ink', 'Continue.', null, { model: 'gpt-4o' });
    combined = messages.map((m) => m.content).join('\n');
    expect(combined).toContain('Cass Ember');
  });
});


describe('legacy graph character tab routing', () => {
  it('routes add/edit/remove affordances toward Character Studio instead of the legacy form/delete path', () => {
    const source = readFileSync(join(ROOT, 'src/editor/characters.js'), 'utf8');

    expect(source).toContain("btnAdd.textContent = 'Open Character Studio'");
    expect(source).toContain('function openInCharacterStudio');
    expect(source).toContain('Remove character worksheets from Character Studio');
    expect(source).not.toMatch(/char-delete-btn[\s\S]{0,500}deleteCharacter\(idx\)/);
  });
});
