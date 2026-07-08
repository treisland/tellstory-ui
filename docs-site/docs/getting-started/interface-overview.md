# Interface Overview

TellStory is organized around workspaces. The top toolbar holds story-level menus, the current story name, workspace status, layout controls, sync status, sign-in, and the AI assistant toggle.

## Top Toolbar

Use the menu bar for broad actions:

| Menu | What It Contains |
| --- | --- |
| **File** | Load `.ink`, create a new story, export, version history, and cloud saves. |
| **Edit** | Undo, redo, add knots, open the Patterns Library, and Settings. |
| **View** | View modes, graph layout, zoom, font size, word wrap, tips, and the output panel. |
| **Story** | Validation, story stats, and Lore. |
| **Workspace** | Switch between Graph, Writer, Designer, Characters, Assets, and Play. |
| **Help** | Documentation, the AssetLibrary guide, and Quick Start. |

The right side of the toolbar includes panel toggles, theme controls, storage and sync indicators, account controls, and the AI button.

## Workspaces

### Graph

The Graph workspace combines Ink editing with a visual map of your story structure.

- **Knot list** shows all knots, with search, type filters, chapter grouping, and drag-to-reorder.
- **Text editor** is where you write Ink syntax, tags, choices, and diverts.
- **Story graph** shows knots and links using Cytoscape.js.
- **Inspector** shows tags, connections, and validation details for the selected knot.

### Writer

The Writer workspace focuses on drafting and revising prose. It keeps story structure nearby while giving the writing surface more room.

### Designer

The Designer workspace adds a visual presentation layer on top of each knot.

- **Scene strip** shows thumbnails for scenes.
- **Canvas** is the 1280x720 design surface.
- **Widget list** tracks scene elements.
- **Properties panel** edits selected widgets or scene settings.
- **Assets drawer** helps choose local, URL, or AssetLibrary-linked media.

Designer modes include **View**, **Edit**, and **Director** for previewing, positioning, and sequencing visual elements.

### Characters

The Characters workspace manages story cast information and character-facing production details.

### Assets

The Assets workspace manages imported files, URL assets, linked AssetLibrary assets, usage tracking, cleanup, and reference sync.

### Play

The Play workspace previews the current story with its designed scenes, choices, and media.

See the [Scene Designer](../designer/scenes.md) and [Asset Library](../assets/asset-library.md) sections for deeper workflow details.
