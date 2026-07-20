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
Mara reached the station.
+ [Open the letter] -> letter
-> END

=== letter ===
The letter was cold.
-> END`;
    const parsed = win.parseInk(source);

    const project = win.publishModel.buildFromStory(parsed, { title: 'Rain Station' });

    expect(project.metadata.title).toBe('Rain Station');
    expect(project.chapters).toHaveLength(1);
    expect(project.chapters[0].title).toBe('The Arrival');
    expect(project.chapters[0].bodyMarkdown).toContain('# The Arrival');
    expect(project.chapters[0].bodyMarkdown).toContain('Mara reached the station.');
    expect(project.chapters[0].bodyMarkdown).not.toContain('->');
    expect(project.chapters[0].bodyMarkdown).not.toContain('[Open the letter]');
  });

  it('extracts nested headings for outline navigation', () => {
    const win = loadPublish();
    const project = win.publishModel.defaultProject({
      chapters: [win.publishModel.newChapter({
        id: 'c1',
        title: 'Chapter One',
        bodyMarkdown: '# Chapter One\n\n## Scene One\n\nText\n\n### Detail'
      })]
    });

    expect(win.publishModel.extractOutline(project)).toEqual([
      { type: 'chapter', chapterId: 'c1', level: 1, title: 'Chapter One' },
      { type: 'heading', chapterId: 'c1', level: 2, title: 'Scene One' },
      { type: 'heading', chapterId: 'c1', level: 3, title: 'Detail' }
    ]);
  });

  it('renders preview HTML and exports Markdown, HTML, and plain text', () => {
    const win = loadPublish();
    const project = win.publishModel.defaultProject({ title: 'The Glass Door', author: 'T. Island' });
    project.frontMatter = 'For the reader.';
    project.chapters = [win.publishModel.newChapter({
      id: 'c1',
      title: 'Arrival',
      bodyMarkdown: '# Arrival\n\nA **bright** room.\n\n---\n\nA second scene.'
    })];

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
    project.chapters = [win.publishModel.newChapter({
      id: 'c1',
      title: 'Opening',
      bodyMarkdown: '# Opening\n\n## Scene One\n\nA clean manuscript paragraph.'
    })];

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
