# TellStory UI

Visual editor for [Ink](https://www.inklestudios.com/ink/) interactive fiction stories. Load any `.ink` file and get a full graph-based editing environment with AI-assisted writing, character management, validation, and live preview.

## Features

### Editor
- **Graph visualization** — Cytoscape.js-powered node graph with 9 layout options (dagre, breadthfirst, force-directed, circle, concentric, grid, timeline, character lanes)
- **13 knot types** — Auto-detected from tags, names, and content (plot, character, decision, investigation, gate, merge, transition, trigger, hub, morning, evening, ending, utility) with distinct colors and shapes
- **Node editing** — Add, edit, delete knots and choices inline. Drag-to-connect between nodes (Alt+drag or right-drag)
- **VS Code-style layout** — Dropdown menu bar (File, Edit, View, Story), collapsible panels, full-height sidebars that resize the graph instead of overlapping
- **Multi-select** — Drag-box or shift+click to select multiple nodes for bulk type assignment or deletion
- **Export** — Diff-based export with surgical source rebuilding that preserves formatting
- **Undo** — 50-state undo stack (Ctrl+Z)

### AI Assistant
- **Multi-provider support** — Anthropic, OpenAI, Gemini, Ollama (local), and OpenRouter with streaming responses
- **11 built-in actions** — Generate story, expand scene, add choices, write dialogue, improve, continue, summarize, fix errors, check/fix continuity
- **Story generation wizard** — 5-step guided flow (premise, genre/tone, structure, characters, outline) that generates complete branching stories
- **Context-aware prompts** — Multi-hop BFS gathers selected knot + up to 12 connected neighbors, variable tracking, validation-aware suggestions
- **Pre-apply validation** — Checks braces, divert targets (with fuzzy "did you mean?" suggestions), duplicate VARs, and optional inkjs compile check before applying
- **Diff preview** — LCS-based visual diff before applying AI changes, with partial apply for multi-knot responses
- **Undo / Regenerate / Edit** — Undo button on every applied change, regenerate for fresh responses, edit AI output before applying via source viewer
- **8 tone presets** — Noir, whimsical, horror, literary, gothic, minimalist, pulp, fairy tale
- **Story bible** — Auto-extracted or manually edited character, setting, tone, and convention notes
- **Natural integration** — AI actions available from the action grid, right-click context menu, validation panel fix buttons, and inspector issue buttons
- **Custom actions** — Define your own prompt templates with `{knotName}` and `{knotSource}` placeholders

### Characters & Systems
- **Character system** — Auto-detects characters from `# CHARACTER:` tags and relationship/trust variables. Embedded portrait support (data URLs) — no file server needed
- **Live preview** — Compiles and plays your story with hybrid speaker detection and character portraits
- **Systems editors** — Message, event, and Screecher post editors with condition-based gating

### Validation & Debugging
- **Validation** — Finds broken diverts, dead ends, orphan knots, unreachable content, variable issues, and type-specific structural warnings
- **Output panel** — VS Code-style bottom panel with Problems, Output, and Debug tabs (View > Output Panel)
- **AI Fix** — Per-issue fix buttons in the validation panel and inspector, plus "Fix All" for batch fixes

## Quick Start

```bash
# Clone and serve
git clone https://github.com/techtimefly/tellstory-ui.git
cd tellstory-ui
npx serve .
```

Then open `http://localhost:3000` and click **Load .ink** to open a story file, or **New Story** to start from scratch.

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

## Tech Stack

- Vanilla JavaScript (ES5 compatible, no build step)
- [Cytoscape.js](https://js.cytoscape.org/) for graph rendering
- [Dagre](https://github.com/dagrejs/dagre) for directed graph layouts
- [ink.js](https://github.com/inkle/ink-js) for story compilation and preview
- Zero dependencies to install

## License

MIT
