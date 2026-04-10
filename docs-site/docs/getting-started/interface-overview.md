# Interface Overview

TellStory has two main modes: the **Editor** for writing and the **Designer** for visual scene creation.

## Editor Mode

The editor is where you write your story's text, choices, and logic.

### Toolbar

The top toolbar provides quick access to:

- **New / Open / Save** — Story file management
- **Undo / Redo** — Edit history
- **Preview** — Play your story
- **Export** — Open the export modal with all format options
- **Graph** — Toggle the story graph view
- **Designer** — Switch to the visual scene designer
- **Theme** — Switch between 11 visual themes

### Knot List (Left Sidebar)

Lists all knots in your story, color-coded by type. Features include:

- **Search** — Filter knots by name
- **Type filter** — Show only specific knot types
- **Chapter grouping** — Knots organized under their parent chapters
- **Drag to reorder** — Rearrange knot order

### Text Editor (Center)

The main editing area where you write Ink syntax. Supports:

- Syntax highlighting for Ink markup
- Inline tag editing (`# TYPE:`, `# CHARACTER:`, etc.)
- Auto-complete for knot names in diverts

### Inspector (Right Sidebar)

Shows properties for the selected knot:

- **Tags** — Type, character, location, mood, and other metadata
- **Connections** — Which knots link to/from this one
- **Validation** — Warnings about missing targets or unreachable knots

### Story Graph

A visual map of your story's branching structure, powered by Cytoscape.js. Nodes represent knots, edges represent choices and diverts. Color-coded by knot type.

## Designer Mode

The designer adds a visual layer on top of your story. Switch to it via the **Designer** button in the toolbar.

### Designer Layout

- **Scene Strip** (top) — Thumbnail strip of all scenes, click to navigate
- **Canvas** (center) — The main visual editing area (1280x720 base resolution)
- **Widget List** (right panel) — All widgets in the current scene
- **Properties Panel** (right panel) — Settings for the selected widget or scene

### Designer Modes

| Mode | Purpose |
|------|---------|
| **View** | Preview the scene as it will appear |
| **Edit** | Select, move, and resize widgets on the canvas |
| **Director** | Set up animation steps and transitions |

### Key Panels

- **Assets** — Manage images used in your scenes
- **Design Ideas** — Auto-generate layouts based on your content
- **Narrative Shelf** — Quick access to split knots and create choices
- **Playback** — Preview your story with full designed scenes

See the [Scene Designer](../designer/scenes.md) section for full details.
