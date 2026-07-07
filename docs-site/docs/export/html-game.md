# HTML Game Export

The HTML Game export produces a standalone `.html` file that plays your story with full designed scenes — backgrounds, images, sprites, animations, and styled typography.

## What's Included

The exported file is completely self-contained:

- **Ink runtime** (inkjs) embedded in the HTML
- **Compiled story JSON** for the Ink runtime
- **Scene data** for every knot with a designed scene
- **All assets** embedded as base64 data URLs
- **Knot graph** for choice navigation
- **Mini renderer** that handles all widget types
- **Designer CSS** subset for styling

No external dependencies, no server required. Just open the HTML file in a browser.

## How It Renders

The mini renderer in the export handles:

| Widget | Rendering |
|--------|-----------|
| **Narration** | HTML paragraphs with `<br>` joins, paragraph range support |
| **Choices** | Clickable buttons with layout classes (vertical, horizontal, grid) |
| **Sprite** | Positioned `<img>` elements |
| **Image** | Positioned `<img>` elements with fit modes |
| **Frame** | Styled container with optional image |
| **Zone** | Flex/grid container with sorted children |

Optional plugin widgets can export too, but only when their plugin is loaded at export time and provides an export renderer.

### Fallback Rendering

Knots without designed scenes get a **text-only fallback** — clean paragraph display with styled choice buttons, similar to the HTML Story export.

## Resolution & Viewport

The exported game fills the browser viewport at **16:9 aspect ratio** with letterboxing:

- Dynamically calculates the largest 16:9 rectangle that fits the window
- Centers the canvas with black letterbox bars
- Resizes on window resize
- All widget positions are percentage-based, so they scale correctly

## Scene Typography

Scene-level typography settings (font family, size, color) are applied to all text widgets in the export. The priority order matches the designer:

1. Widget-level style overrides (highest)
2. Scene typography settings
3. Style preset defaults (lowest)

## Chapter Navigation

The export handles chapter knots automatically:

- Chapter knots that only contain diverts are resolved to their target content knot
- The correct scene is displayed based on the resolved knot
- Single-divert chains are followed until a content knot is found

## Asset Handling

All `#asset:id` references are resolved to **data URLs** before export:

1. The exporter scans all scenes (merged generated + overrides) for asset references
2. Each reference is resolved via the asset store's `exportBundle()` method
3. Assets are embedded as base64 in the HTML file

!!! note
    This means exported files can be large if you have many high-resolution images. Consider optimizing images before importing them into TellStory.

## Troubleshooting

**Images not showing?**
: Assets must be imported into TellStory's asset store, not just referenced by URL. The export embeds binary data, not links.

**Blank scenes?**
: Make sure the scene has widgets. A scene with only a background but no narration or choice widgets will appear as just the background.

**Large file size?**
: Each embedded image adds to the file size. Resize large images before importing — TellStory auto-resizes images over 1920x1080, but smaller images produce smaller exports.
