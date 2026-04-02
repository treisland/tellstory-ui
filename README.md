# TellStory UI

Visual editor for [Ink](https://www.inklestudios.com/ink/) interactive fiction stories. Load any `.ink` file and get a full graph-based editing environment with character management, validation, and live preview.

## Features

- **Graph visualization** — Cytoscape.js-powered node graph with 9 layout options (dagre, breadthfirst, force-directed, circle, concentric, grid, timeline, character lanes)
- **13 knot types** — Auto-detected from tags, names, and content (plot, character, decision, investigation, gate, merge, transition, trigger, hub, morning, evening, ending, utility) with distinct colors and shapes
- **Node editing** — Add, edit, delete knots and choices inline. Drag-to-connect between nodes (Alt+drag or right-drag)
- **Character system** — Auto-detects characters from `# CHARACTER:` tags and relationship/trust variables. Embedded portrait support (data URLs) — no file server needed
- **Live preview** — Compiles and plays your story with hybrid speaker detection and character portraits
- **Validation** — Finds broken diverts, dead ends, orphan knots, unreachable content, variable issues, and type-specific structural warnings
- **Multi-select** — Drag-box or shift+click to select multiple nodes for bulk type assignment or deletion
- **Systems editors** — Message, event, and Screecher post editors with condition-based gating
- **Export** — Diff-based export with surgical source rebuilding that preserves formatting
- **Undo** — 50-state undo stack (Ctrl+Z)

## Quick Start

```bash
# Clone and serve
git clone https://github.com/techtimefly/tellstory-ui.git
cd tellstory-ui
npx serve .
```

Then open `http://localhost:3000` and click **Load .ink** to open a story file, or **New Story** to start from scratch.

## Game Integration

TellStory can integrate with an existing Ink game project. Add it as a subdirectory and configure paths:

```html
<script>
  TellStory.configure({
    storyPath: '../story.ink',
    charactersPath: '../characters.js',
    systemPaths: {
      messages: '../messages.js',
      events: '../events.js',
      screecher: '../screecher.js'
    }
  });
</script>
```

The **Load from project** button will then load your game's story and character data directly.

## Ink Tag Reference

TellStory recognizes these tags for type classification and features:

| Tag | Effect |
|-----|--------|
| `# TYPE: typename` | Override auto-detected knot type |
| `# CHARACTER: Name` | Mark knot as character scene, enables portrait in preview |
| `# DAY: N` | Day marker for timeline layout and day banners |
| `# DECISION` | Mark as decision point |
| `# INVESTIGATION` | Mark as investigation/evidence node |
| `# TRANSITION` | Mark as structural transition |
| `# TRIGGER` | Mark as notification trigger |
| `# MERGE` | Mark as path convergence |
| `# GATE` | Mark as conditional gate |
| `# ENDING: name` | Mark as story ending |
| `# speaker: Name` | Per-line speaker override in preview |

## Example Story

An example branching story is included in `examples/supernatural.ink` — a Supernatural-themed 3-day investigation with 6 endings, multiple characters, and conditional content.

## Tech Stack

- Vanilla JavaScript (ES5 compatible, no build step)
- [Cytoscape.js](https://js.cytoscape.org/) for graph rendering
- [Dagre](https://github.com/dagrejs/dagre) for directed graph layouts
- [ink.js](https://github.com/inkle/ink-js) for story compilation and preview
- Zero dependencies to install

## License

MIT
