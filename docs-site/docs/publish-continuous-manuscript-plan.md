# Publish Continuous Manuscript Implementation Plan

## Goal

Move Publish Mode from separate per-chapter markdown documents to one continuous manuscript markdown document. Chapters and sections become jump points derived from headings, while Book Details remain separate metadata used for preview and export.

## Product Model

The canonical writing surface is `project.manuscriptMarkdown`.

- `# Heading` entries are book chapters.
- `##` through `####` entries are sections or scene-level jump points.
- The manuscript outline, preview, stats, and Word/DOCX exports are generated from the same markdown.
- Existing chapter-based drafts migrate automatically by concatenating included chapter markdown into the single manuscript.
- Imported TellStory knots become heading regions in the manuscript, not independent editor documents.

## Data Shape

Publish projects move to version 2:

```js
{
  version: 2,
  metadata: {...},
  manuscriptMarkdown: '# Chapter One\n\nText...',
  frontMatter: '',
  backMatter: '',
  chapterMeta: {
    'chapter-one': {
      status: 'draft',
      include: true,
      sourceType: 'knot',
      sourceId: 'chapter_one'
    }
  }
}
```

The legacy `chapters[]` array remains readable for migration but should no longer drive the editor.

## Workspace Behavior

- Writing view shows the full manuscript markdown in one editor.
- The left Manuscript panel lists headings from the single markdown.
- Clicking an outline item scrolls the editor to the heading and focuses it.
- Publishing view renders the full book preview from the same markdown.
- Empty state appears when `manuscriptMarkdown` is blank.
- Add Chapter appends a new `# Chapter N` section and jumps there.
- Import Story replaces the current manuscript with generated heading sections after confirmation.

## Prose-Only Import

Story import is intentionally dedicated to book prose. The importer keeps narration, dialogue, and readable story text, but strips Ink mechanics such as choices, diverts, variable declarations, variable assignments, metadata tags, and inline commands. Interactive logic remains in Graph/Writer; Publish Mode receives the prose draft a reader would encounter.

## Export Behavior

- Markdown export is the continuous manuscript plus title/front/back matter wrappers.
- HTML, Word `.doc`, and `.docx` derive heading styles from the single markdown.
- Chapter count comes from top-level `#` headings in `manuscriptMarkdown`.
- Word/DOCX heading styles continue to preserve chapter/section structure for Kindle Create.

## Sync Future

This implementation prepares for story sync by making heading ranges addressable. Later sync can add source markers such as:

```markdown
<!-- tellstory:source knot="central_hub" status="draft" -->
# Central Hub
...
<!-- /tellstory:source -->
```

For v1 of continuous manuscripts, imported source mapping is captured in `chapterMeta` but no destructive sync is performed.

## Tests

- Legacy chapter projects normalize into a single manuscript.
- Story import builds continuous markdown with chapter headings.
- Outline extraction returns heading jump offsets.
- Stats count words and chapters from manuscript markdown.
- Markdown/HTML/DOC/DOCX exports preserve headings.
- Publish workspace writes to `manuscriptMarkdown` and outline clicks jump the editor.
