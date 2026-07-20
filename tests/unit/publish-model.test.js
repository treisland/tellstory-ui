import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { JSDOM } from 'jsdom';

const ROOT = join(import.meta.dirname, '../..');

function loadPublish() {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', {
    url: 'http://tellstory.local/editor',
    runScripts: 'outside-only'
  });
  dom.window.console = console;
  dom.window.eval(readFileSync(join(ROOT, 'src/core/core.js'), 'utf8'));
  dom.window.eval(readFileSync(join(ROOT, 'src/core/parser.js'), 'utf8'));
  dom.window.eval(readFileSync(join(ROOT, 'src/publish/publish-model.js'), 'utf8'));
  return dom.window;
}

describe('publishModel', () => {
  it('builds manuscript chapters from TellStory Ink knots and strips interactive syntax', () => {
    const win = loadPublish();
    const source = `-> chapter_one

=== chapter_one ===
# CHAPTER: The Arrival
Mara reached the station. ~ trust = trust + 1
+ [Open the letter] -> letter
* ["I know about the journal."] -> confront_truth
~ found_clue = true
-> END

=== letter ===
The letter was cold.
-> END`;
    const parsed = win.parseInk(source);

    const project = win.publishModel.buildFromStory(parsed, { title: 'Rain Station' });

    expect(project.metadata.title).toBe('Rain Station');
    expect(project.manuscriptMarkdown).toContain('# The Arrival');
    expect(project.manuscriptMarkdown).toContain('Mara reached the station.');
    expect(project.manuscriptMarkdown).not.toContain('->');
    expect(project.manuscriptMarkdown).not.toContain('[Open the letter]');
    expect(project.manuscriptMarkdown).not.toContain('trust = trust + 1');
    expect(project.manuscriptMarkdown).not.toContain('found_clue');
    expect(project.manuscriptMarkdown).not.toContain('confront_truth');
    expect(project.manuscriptMarkdown).not.toContain('I know about the journal');
    expect(project.chapterMeta['the-arrival']).toMatchObject({ sourceType: 'knot', sourceId: 'chapter_one', status: 'draft' });
  });

  it('strips inline Ink mechanics while preserving narrative prose', () => {
    const win = loadPublish();
    const markdown = win.publishModel.cleanInkToMarkdown({
      rawSource: 'The last entry reads: "They will come for me tonight." ~ found_clue = true\nAlex relaxes. ~ trust = trust + 1\n* [Choice text] -> next\n~ private_score = 2'
    });

    expect(markdown).toContain('The last entry reads: "They will come for me tonight."');
    expect(markdown).toContain('Alex relaxes.');
    expect(markdown).not.toContain('found_clue');
    expect(markdown).not.toContain('trust =');
    expect(markdown).not.toContain('Choice text');
  });

  it('extracts nested headings for outline navigation', () => {
    const win = loadPublish();
    const project = win.publishModel.defaultProject({
      manuscriptMarkdown: '# Chapter One\n\n## Scene One\n\nText\n\n### Detail'
    });

    const outline = win.publishModel.extractOutline(project);
    expect(outline.map((item) => ({ type: item.type, level: item.level, title: item.title }))).toEqual([
      { type: 'chapter', level: 1, title: 'Chapter One' },
      { type: 'heading', level: 2, title: 'Scene One' },
      { type: 'heading', level: 3, title: 'Detail' }
    ]);
    expect(outline[0].startOffset).toBe(0);
    expect(outline[1].startOffset).toBeGreaterThan(outline[0].startOffset);
  });

  it('renders preview HTML and exports Markdown, HTML, and plain text', () => {
    const win = loadPublish();
    const project = win.publishModel.defaultProject({ title: 'The Glass Door', author: 'T. Island' });
    project.frontMatter = 'For the reader.';
    project.manuscriptMarkdown = '# Arrival\n\nA **bright** room.\n\n---\n\nA second scene.';

    const preview = win.publishModel.renderHtml(project);
    expect(preview).toContain('The Glass Door');
    expect(preview).toContain('<strong>bright</strong>');
    expect(preview).toContain('book-scene-break');

    expect(win.publishModel.exportMarkdown(project)).toContain('# The Glass Door');
    expect(win.publishModel.exportHtmlDocument(project)).toContain('<!doctype html>');
    const wordDoc = win.publishModel.exportWordHtmlDocument(project);
    expect(wordDoc).toContain('urn:schemas-microsoft-com:office:word');
    expect(wordDoc).toContain('h1{font-size:22pt');
    expect(win.publishModel.exportPlainText(project)).toContain('A bright room.');
  });

  it('exports a minimal DOCX package for Kindle Create handoff', () => {
    const win = loadPublish();
    const project = win.publishModel.defaultProject({ title: 'DOCX Door', author: 'T. Island' });
    project.manuscriptMarkdown = '# Opening\n\n## Scene One\n\nA clean manuscript paragraph.';

    const docx = win.publishModel.exportDocx(project);
    const bytes = Array.from(docx.slice(0, 4));
    const text = Buffer.from(docx).toString('utf8');

    expect(bytes).toEqual([0x50, 0x4b, 0x03, 0x04]);
    expect(text).toContain('[Content_Types].xml');
    expect(text).toContain('word/document.xml');
    expect(text).toContain('DOCX Door');
    expect(text).toContain('A clean manuscript paragraph.');
    expect(text).toContain('<w:pStyle w:val="Heading1"/>');
    expect(text).toContain('<w:pStyle w:val="Heading2"/>');
    expect(text).toContain('<w:b/><w:sz w:val="36"');
  });

  it('migrates legacy chapter projects into one manuscript markdown field', () => {
    const win = loadPublish();
    const project = win.publishModel.normalizeProject({
      version: 1,
      metadata: { title: 'Legacy Book' },
      chapters: [
        win.publishModel.newChapter({ title: 'First', bodyMarkdown: 'Opening text.' }),
        win.publishModel.newChapter({ title: 'Second', bodyMarkdown: '# Custom Second\n\nMore text.' })
      ]
    });

    expect(project.version).toBe(2);
    expect(project.manuscriptMarkdown).toContain('# First\n\nOpening text.');
    expect(project.manuscriptMarkdown).toContain('# Custom Second\n\nMore text.');
    expect(win.publishModel.stats(project).chapters).toBe(2);
  });

  it("keys Publish drafts from the freshly loaded story instead of stale Designer state", () => {
    const win = loadPublish();
    win.designerData = { getStoryId: () => "stale-designer-story" };
    win.TSCore.state.fileName = "first_story.ink";
    win.TSCore.state.rawSource = "=== start ===\nFirst story text.";
    const firstId = win.publishModel.storyId();

    win.TSCore.state.fileName = "second_story.ink";
    win.TSCore.state.rawSource = "=== start ===\nSecond story text.";
    const secondId = win.publishModel.storyId();

    expect(firstId).toContain("first-story");
    expect(secondId).toContain("second-story");
    expect(firstId).not.toBe(secondId);
    expect(secondId).not.toBe("stale-designer-story");
  });
});
