# TellStory UI

Visual editor for [Ink](https://www.inklestudios.com/ink/) interactive fiction stories. Load any `.ink` file and get a full graph-based editing environment with AI-assisted writing, character management, validation, and live preview.

## Features

### Editor
- **Graph visualization** — Cytoscape.js-powered node graph with 10 layout options (dagre, breadthfirst, force-directed, circle, concentric, grid, timeline, character lanes, chapter clusters). Minimap with click, drag, and scroll-to-zoom navigation
- **15 knot types** — Auto-detected from tags, names, and content (intro, plot, subplot, character, flashback, decision, gate, ending, hub, utility, transition, merge, exploration, combat, chapter) with distinct colors and shapes
- **Chapter system** — Group knots into chapters with `# CHAPTER: Title`. Chapter metadata (location, background, music, mood, day) cascades to all child knots. Collapsible chapter groups in the knot list with metadata badges
- **Node editing** — Add, edit, delete knots and choices inline. Drag-to-connect between nodes (Alt+drag or right-drag). Display names on graph labels via `# DISPLAY_NAME:` tags
- **VS Code-style layout** — Dropdown menu bar (File, Edit, View, Story), collapsible panels, full-height sidebars that resize the graph instead of overlapping
- **11 themes** — Dark, Light, Midnight, Solarized, High Contrast, Dracula, Nord, Monokai, Forest, Ocean, Sunset with a Browse Themes preview panel
- **8 story templates** — Mystery, character dialogue, branching adventure, supermarket showdown, family drama, dungeon crawl, sales negotiation training, plus blank starter
- **Multi-select** — Drag-box or shift+click to select multiple nodes for bulk type assignment or deletion
- **Export** — Diff-based export with surgical source rebuilding that preserves formatting
- **Undo** — 50-state undo stack (Ctrl+Z)

### AI Assistant
- **Multi-provider support** — Anthropic, OpenAI, Gemini, Ollama (local), and OpenRouter with streaming responses
- **14 built-in actions** — organized by workflow:
  - **Create** — Generate story, expand scene, continue, write dialogue, create ending, add character, co-write mode
  - **Polish** — Improve (with Short/Medium/Long length presets), proofread
  - **Analyze** — Summarize, check continuity, fix errors, fix continuity
- **Story generation wizard** — 5-step guided flow (premise, genre/tone, structure, characters, outline) that generates complete branching stories
- **Ink syntax highlighting** — AI response code blocks colorize knot headers, diverts, choices, tags, logic, and comments
- **Context window meter** — Visual progress bar showing token usage (green/yellow/red) with model-aware limits
- **Smart action suggestions** — Context-aware chips above chat input that suggest relevant actions based on selected knot state
- **Context-aware prompts** — Multi-hop BFS gathers selected knot + up to 12 connected neighbors, variable tracking, validation-aware suggestions
- **Diff preview** — LCS-based visual diff with Ink syntax highlighting before applying AI changes, compound diffs for multi-knot responses
- **Auto-retry pipeline** — Detects compilation errors in AI output and auto-fixes up to 2 times
- **Undo / Regenerate / Edit** — Undo button on every applied change, regenerate for fresh responses, edit AI output before applying via source viewer
- **8 tone presets** — Noir, whimsical, horror, literary, gothic, minimalist, pulp, fairy tale
- **Lore** — Persistent per-story context with two extraction modes:
  - **Auto-Extract** (instant) — Analyzes characters, setting (DAY tags, locations, intro prose), tone (dialogue ratio, vocabulary, sentence length), plot points (BFS narrative order), and conventions (POV, tense, tag usage, choice style)
  - **Enhance with AI** — Sends story to AI for richer analysis of all lore fields
- **Natural integration** — AI actions available from the slash command menu, right-click context menu, validation panel fix buttons, inspector issue buttons, and suggestion chips
- **Custom actions** — Define your own prompt templates with `{knotName}` and `{knotSource}` placeholders

### Scene Designer
- **Visual scene authoring** — Three-layer architecture: Editor (Ink/what happens) → Director (when revealed) → Designer (where it appears)
- **Narrative shelf** — Drag paragraphs, choices, and speaker cards from the Narrative tab onto the canvas to create bound widgets. Green/grey status dots show which content is placed
- **Auto-generation** — Scenes auto-generated from Ink content + style doc presets (visual-novel, comic, text-adventure, point-and-click, cinematic). Override with manual edits
- **Director timeline** — Step sequencer for timed reveals, animations, and triggered actions
- **Scene strip** — BFS-ordered scene navigation with chapter dividers and status indicators
- **Playback** — Story mode (text iframe) and Game mode (designed scenes with director animations). Chapter title cards at chapter boundaries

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
| `# TYPE: typename` | Override auto-detected knot type (intro, plot, subplot, character, flashback, decision, gate, ending, hub, utility, transition, merge, exploration, combat, chapter) |
| `# CHAPTER: Title` | Mark knot as a chapter container. Metadata on the chapter (LOCATION, BACKGROUND, MUSIC, MOOD, DAY) cascades to all child knots reached via choices/diverts |
| `# DISPLAY_NAME: Name` | Friendly label shown on graph nodes and in the inspector |
| `# CHARACTER: Name` | Mark knot as character scene, enables portrait in preview |
| `# LOCATION: Place` | Scene location — inherited from chapter if not set. Used for background resolution in scene generation |
| `# BACKGROUND: value` | Background color, gradient, or asset reference for scene designer |
| `# MUSIC: track` | Music/audio track metadata — inherited from chapter |
| `# DAY: N` | Day marker for timeline layout and day banners — inherited from chapter |
| `# MOOD: value` | Mood metadata for scene generation and inspector — inherited from chapter |
| `# LAYOUT: value` | Layout preset for comic panel arrangement |
| `# DECISION` | Mark as decision point |
| `# INVESTIGATION` | Mark as investigation/evidence node |
| `# TRANSITION` | Mark as structural transition |
| `# TRIGGER` | Mark as notification trigger |
| `# MERGE` | Mark as path convergence |
| `# GATE` | Mark as conditional gate |
| `# speaker: Name` | Per-line speaker override in preview |

### Entry Point Convention

Every story should have a knot named `start` with `# TYPE: intro` as the entry point:

```ink
-> start

=== start ===
# TYPE: intro

Your story begins here...

* [First choice] -> next_scene
```

### Chapter Structure

Use `# CHAPTER:` tags to group scenes. Chapter metadata cascades to all child knots:

```ink
-> chapter_1

=== chapter_1 ===
# CHAPTER: The Arrival
# LOCATION: Harbor
# DAY: 1
# MOOD: mysterious
-> harbor_dock

=== harbor_dock ===
# CHARACTER: Marina
The ferry cuts through grey water...
* [Step onto the dock] -> climb_path

=== climb_path ===
The path winds upward through scrub grass...
* [Try the lighthouse door] -> chapter_2
```

`harbor_dock` and `climb_path` inherit `LOCATION: Harbor`, `DAY: 1`, and `MOOD: mysterious` from their parent chapter. See `examples/the-lighthouse.ink` for a complete 4-chapter story.

## Tech Stack

- Vanilla JavaScript (ES5 compatible, no build step)
- [Cytoscape.js](https://js.cytoscape.org/) for graph rendering
- [Dagre](https://github.com/dagrejs/dagre) for directed graph layouts
- [ink.js](https://github.com/inkle/ink-js) for story compilation and preview
- Zero dependencies to install

## License

MIT
