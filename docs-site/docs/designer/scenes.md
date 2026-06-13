# Scenes & Canvas

The Scene Designer lets you create visual layouts for each knot in your story. Every knot can have a designed scene with backgrounds, widgets, and animations.

This editor is also the current compatibility layer for the future **presentation system** roadmap, which will separate layout, skin, motion, and export metadata into portable scene recipes.

## The Canvas

The canvas is the visual editing area where you compose scenes. It uses a **1280x720** base resolution (16:9 aspect ratio).

### Canvas Properties

Select the scene (click empty canvas space or select "Scene" in the widget list) to access:

| Property | Description |
|----------|-------------|
| **Background** | Color or image (`#asset:id` reference) |
| **Background Fit** | How the image scales: `cover`, `contain`, `fill`, `none` |
| **Typography** | Scene-level font settings that apply to all text widgets |

### Scene Typography

Set font properties at the scene level to control all text widgets at once:

- **Size Preset** — Small (14px), Medium (16px), Large (20px), XL (24px), or Custom
- **Font Family** — Choose from available font families
- **Color** — Text color swatch

!!! info
    Scene typography acts as a baseline. Individual widgets can still override font properties in their own style settings. Scene-level settings take priority over style preset defaults but are overridden by explicit widget-level customization.

## Designer Modes

### View Mode

Preview the scene as it will appear in playback. Widgets are non-interactive — this is a read-only preview.

### Edit Mode

The primary editing mode. In Edit mode you can:

- **Select** widgets by clicking them
- **Move** widgets by dragging
- **Resize** widgets by dragging edge/corner handles
- **Multi-select** with Shift+click
- **Access properties** in the right panel

### Director Mode

Set up animation steps. See [Director](director.md) for details.

## Scene Strip

The scene strip at the top shows thumbnails of all scenes in your story. Click a thumbnail to navigate to that scene. Scenes are grouped by chapter when chapters are defined.

## Working with Scenes

### Scene Data Model

Each scene stores:

- **Canvas** — Background, dimensions, typography
- **Widgets** — Array of positioned elements (narration, choices, sprites, images, frames, zones)
- **Director Steps** — Animation sequences
- **Override Layer** — Manual edits that persist when scene content regenerates

### Auto-Generation

TellStory can auto-generate scene layouts based on your knot's content. The generator analyzes:

- Number of paragraphs
- Whether choices exist
- Character tags
- Knot type

Generated scenes use the active **style preset** to determine visual appearance. See [Style Presets](style-presets.md).

### Copy & Paste Layouts

Right-click a scene or use the layout tools to:

- **Copy Layout** — Copies widget arrangement, canvas settings, and typography
- **Paste Layout** — Applies copied layout to the current scene
- **Paste to All Scenes** — Applies the copied layout to every scene in the story

!!! tip
    Paste to All Scenes is useful when you want a consistent visual template across your entire story — set up one scene the way you like it, then apply everywhere.
