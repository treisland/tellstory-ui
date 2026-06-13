# Export Formats

TellStory supports 8 export formats, accessible from the **Export** button in the toolbar.

## Format Overview

| Format | Extension | Description |
|--------|-----------|-------------|
| **Ink Source** | `.ink` | Raw Ink source text |
| **Compiled JSON** | `.json` | Compiled Ink JSON for use with inkjs runtime |
| **HTML Story** | `.html` | Standalone text-only playable story |
| **HTML Game** | `.html` | Standalone designed game with scenes and assets |
| **PDF** | `.pdf` | Print-ready document with TOC and chapters |
| **Graph PNG** | `.png` | Story graph as a raster image |
| **Graph SVG** | `.svg` | Story graph as a vector image |
| **Embed Code** | snippet | iframe embed code for websites |

## Ink Source

Downloads your raw `.ink` file — the text you've been editing. This is the canonical source format and can be:

- Reopened in TellStory
- Used with [Inky](https://github.com/inkle/inky) (Inkle's official editor)
- Compiled with the Ink compiler for use in game engines (Unity, Unreal, Godot)

## Compiled JSON

Compiles your Ink source using the inkjs compiler and downloads the resulting JSON. This is the format consumed by the Ink runtime in game engines and web apps.

!!! warning
    Compilation will fail if your Ink source has syntax errors. Fix any validation warnings before exporting.

## HTML Story

A self-contained HTML file with the Ink runtime embedded. Opens in any browser — no server needed. Features:

- Clean, responsive text layout
- Styled choices
- Complete story playback
- No external dependencies

## HTML Game

A full standalone game with your designed scenes, assets, and animations. See [HTML Game Export](html-game.md) for details.

!!! note
    The future presentation system roadmap will add a more portable scene package for engine exports. HTML Game remains the current browser-first export path.

## PDF

Opens a print-ready view with:

- **Table of contents** generated from chapters
- **Chapter headings** with metadata (location, mood, day)
- **Scene content** with knot types indicated
- **Print dialog** auto-opens for saving as PDF

## Graph PNG / SVG

Exports the story graph visualization:

- **PNG** — Raster image, good for quick sharing
- **SVG** — Vector image, scales perfectly, editable in design tools

Both preserve the graph's layout, colors, and knot type styling.

## Embed Code

Generates an `<iframe>` snippet you can paste into any website or CMS:

```html
<iframe src="your-story-url.html"
        width="800" height="600"
        frameborder="0"></iframe>
```

!!! tip
    Host the exported HTML file somewhere (GitHub Pages, Netlify, your own server) and use the embed code to include it on your site.
