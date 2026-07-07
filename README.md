# TellStory UI

Visual editor for [Ink](https://www.inklestudios.com/ink/) interactive fiction stories. Load any `.ink` file and get a full graph-based editing environment with AI-assisted writing, scene design, character management, cloud sync, and live preview.

## Quick Start

```bash
git clone https://github.com/techtimefly/tellstory-ui.git
cd tellstory-ui
npx serve .
```

Open `http://localhost:3000`, then click **New Story** to pick a template or **Load .ink** to open an existing file. No build step, no npm install — all vendor libraries load from CDN.

### Cloud Sync Setup (optional)

Cloud sync requires Firebase (already configured in `src/firebase/firebase-config.js`) and a Cloudflare Worker for asset binary storage:

```bash
cd worker
npm install -g wrangler
wrangler login
wrangler r2 bucket create tellstory-assets
wrangler deploy
```

Update the Worker URL in `src/firebase/firebase-config.js` with your deployed Worker URL. See `worker/README.md` for full details.

## Features

### Editor

- **Graph visualization** — Cytoscape.js node graph with 10 layout algorithms (dagre, breadthfirst, force-directed, circle, concentric, grid, timeline, character lanes, chapter clusters). Minimap with click, drag, and scroll-to-zoom. Selected knot highlighted with a glow ring.
- **15 knot types** — Auto-detected from tags, names, and content (intro, plot, subplot, character, flashback, decision, gate, ending, hub, utility, transition, merge, exploration, combat, chapter). Colors and shapes defined per-theme.
- **Node editing** — Add, edit, delete knots and choices inline. Alt+drag or right-drag to connect nodes. `# DISPLAY_NAME:` tags show friendly labels on graph nodes.
- **Multi-select** — Drag-box or Shift+click to select multiple nodes for bulk type assignment or deletion.
- **Undo** — 50-state undo stack (Ctrl+Z).
- **Export** — Diff-based surgical source rebuilding that preserves original formatting.
- **4 workspaces** — Editor (graph + Ink source), Designer (visual scenes), Play (story and game preview), Assets (full-screen asset management).
- **11 themes** — Dark, Light, Midnight, Solarized, High Contrast, Dracula, Nord, Monokai, Forest, Ocean, Sunset.
- **VS Code-style layout** — Dropdown menu bar, collapsible panels, resizable sidebars.

### Story Templates

The New Story dialog presents templates organized by difficulty:

**Start Here**
- **My First Story** — 4-scene beginner template with inline comments teaching core Ink concepts (choices, variables, diverts)
- **Empty** — Truly empty source file; auto-adds an entry divert when the first knot is created on the graph

**Templates**
- Mystery, Character Dialogue, Branching Adventure, Family Drama, Sales Negotiation Training, Supermarket Showdown, Dungeon Crawl

**Advanced**
- **Three-Act Structure** — Chapter scaffold with Setup, Confrontation, and Resolution chapters pre-wired

### Chapter System

The `chapter` knot type acts as a structural container. Add `# CHAPTER: Title` to any knot to make it a chapter. Metadata set on a chapter cascades to all child knots reached via choices and diverts — child knots do not need to repeat it.

```ink
-> act_one

=== act_one ===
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
* [Try the lighthouse door] -> act_two
```

`harbor_dock` and `climb_path` inherit `LOCATION`, `DAY`, and `MOOD` from `act_one`. The parser builds the chapter membership map in a BFS pass over source order. `# GROUP:` is a backwards-compatible alias for `# CHAPTER:`.

The knot list, scene strip, scene generation, and graph all group by chapter membership.

### Scene Designer

Visual scene authoring layer built from 29 modules (`src/designer/`).

- **Zone layout system** — Zones partition the canvas into layout regions with configurable internal flow (free, row, column, stack, grid, wrap, split). Smart widget redistribution when layout changes.
- **Narrative shelf** — Drag paragraphs, choices, and speaker cards from the Narrative tab onto the canvas to create bound widgets. Green/grey status dots show placed vs. unplaced content.
- **Design Ideas** — Generates 4–6 layout variations based on content shape (dialogue-heavy, choice-heavy, narration-heavy, minimal). Click a card to apply. Similar in concept to PowerPoint Designer.
- **12 style presets** — Visual novel, comic, text-adventure, point-and-click, cinematic, blank, manga, storybook, chat, RPG, newspaper, screenplay.
- **Auto-generation** — Scenes auto-generated from Ink content and style doc rules. Manual overrides are preserved.
- **Director timeline** — Step sequencer for timed reveals, animations, and triggered actions.
- **Plugin API** — Custom widgets and playback hooks can be registered for project-specific game UI. Sample plugins live in `plugins/examples/` and are not loaded by default.
- **Scene strip** — BFS-ordered scene navigation with chapter dividers and status indicators (green=valid, orange=stale, blue=manual override).
- **Knot management** — Create, split, rename, and branch knots directly from the designer. Split a scene at any paragraph boundary. Add choices with auto-created target knots.
- **Playback** — Story mode (sandboxed text iframe) and Game mode (designed scenes with director animations). Chapter title cards shown at chapter boundaries.
- **Copy/paste** — Copy widget styles between widgets, copy/paste layouts between scenes.

### Asset Manager

- **Scoped assets** — "This Story" vs "Global" vs "All" tabs. Story assets belong to one project; global assets are shared across all stories.
- **Content-addressed dedup** — SHA-256 hash on import. Identical files detected and reused automatically.
- **Usage tracking** — See which scenes, characters, and locations reference each asset. "Clean Up" removes orphaned assets.
- **Image auto-resize** — Images larger than 1920×1080 auto-resized on import.
- **IndexedDB storage** — Three object stores: asset metadata, raw binaries (ArrayBuffer), and 240px JPEG thumbnails. LRU object URL cache capped at 100 entries.
- **Cloud fallback** — If a binary is missing locally but a `cloudUrl` exists, it fetches from R2 and caches automatically.
- **Drag-and-drop** — Drag assets onto the canvas to create image widgets. Drop files from desktop.

### Cloud Sync

- **Cross-device** — Sign in, save a story with assets on one device, load it on another. Everything syncs.
- **Ink source** — Saved to Firestore on every manual save.
- **Scene data** — Designer layouts and widgets sync via Firestore subcollections, chunked at 800KB for large stories.
- **Asset binaries** — Upload to Cloudflare R2 on save; lazy-download on other devices via content-addressed URLs.
- **Settings** — Theme, font size, AI provider keys sync automatically (5s debounce).
- **Sync status** — Indicator shows saving/saved/synced/error states. Asset cards show cloud badges.
- **Refresh** — Pull latest from cloud with one click (Ink source + scenes + assets).

All sync is Firebase auth-gated. Asset binaries go to Cloudflare R2; metadata goes to Firestore.

### AI Assistant

**Provider setup** — Bring your own API key (BYOK). Supported providers: Anthropic, OpenAI, Gemini, Ollama (local), OpenRouter. Keys stored locally and optionally synced to Firestore.

**Commands** — Available via slash menu (`/`), right-click context menu, validation panel fix buttons, and inline suggestion chips. Commands are organized into four categories:

| Category | Commands |
|----------|----------|
| Create | Generate Story, Expand Scene, Continue, Write Dialogue, Create Ending, Add Character, Co-Write |
| Write | Improve, Proofread |
| Edit | Fix Errors, Fix Continuity, Refine |
| Structure | Summarize, Check Continuity |

**Inline parameters** — Pass arguments directly in the slash menu (e.g., `/expand 500` to target 500 words).

**Selected text context** — Select text in the Ink source before running `/expand` or `/improve` to scope the action to that selection.

**Follow-up suggestions** — After each AI response, contextual follow-up actions appear as chips.

**External prompt templates** — 24 command prompts live in `prompts/commands/` as `.md` files with `{{var}}` placeholders. Loaded and cached at init by `ai-prompt-loader.js`. Edit or add `.md` files to customize prompts without touching JavaScript.

**Prompt library** — 17 built-in templates across 5 categories, accessible from the AI panel. Custom actions support 9 template variables: `knotName`, `knotSource`, `storyOverview`, `selectedKnots`, `characters`, `variables`, `validation`, `lore`, `chatHistory`.

**Chat sessions** — Conversations are grouped into sessions. Sessions can be archived and restored from the history panel.

**Contextual welcome screen** — The AI panel opening state adapts to story state (empty story, story loaded, knot selected).

**Context pipeline** — Every command routes through `ai-context.js`, which assembles: current knot source, BFS neighborhood (up to 12 connected knots), all story variables, validation state, lore, and token budget. Context is never bypassed.

**Writer Desk pipeline** — Long-running AI work shows staged progress such as context gathering, sketching, drafting, checking Ink, and preparing results.

**Auto-retry** — Detects Ink compilation errors in AI output and retries up to 2 times with the error included.

**Diff preview** — LCS-based visual diff with Ink syntax highlighting before applying changes. Compound diffs handle multi-knot responses.

**Story generation wizard** — 5-step guided flow (premise, genre/tone, structure, characters, outline) that generates complete branching stories.

**Lore** — Persistent per-story context. Auto-Extract analyzes characters, setting, tone, plot points, and conventions from the Ink source. Enhance with AI sends the story to the LLM for richer analysis.

### Patterns

The **Patterns** panel (editor sidebar) provides reusable Ink scaffolds. 13 patterns across 4 categories, each labeled with what it teaches:

- **Basics** (new) — Simple Choice, Simple Variable, Revisitable Scene
- **Branching** — Branching Path, Weighted Choice, Delayed Consequence, Timed Choice
- **Character** — Relationship Tracker, Character Reveal, Dialogue Exchange
- **World** — Inventory System, Knowledge Gate, World State

### Validation & Debugging

- **Validation** — Finds broken diverts, dead ends, orphan knots, unreachable content, variable issues, and type-specific structural warnings.
- **Output panel** — VS Code-style bottom panel with Problems, Output, and Debug tabs (View > Output Panel).
- **AI Fix** — Per-issue fix buttons in the validation panel and inspector, plus "Fix All" for batch fixes.

### Characters & Preview

- **Character system** — Auto-detects characters from `# CHARACTER:` tags and relationship/trust variables. Portrait support via asset store with mood variants and fallback chain.
- **Live preview** — Compiles and plays your story with hybrid speaker detection and character portraits.

## Ink Tag Reference

| Tag | Effect |
|-----|--------|
| `# TYPE: typename` | Override auto-detected knot type (intro, plot, subplot, character, flashback, decision, gate, ending, hub, utility, transition, merge, exploration, combat, chapter) |
| `# CHAPTER: Title` | Mark knot as a chapter container. LOCATION, BACKGROUND, MUSIC, MOOD, DAY cascade to all child knots |
| `# GROUP: Title` | Alias for `# CHAPTER:` (backwards compatible) |
| `# DISPLAY_NAME: Name` | Friendly label on graph nodes and inspector |
| `# CHARACTER: Name` | Mark knot as character scene; enables portrait in preview |
| `# LOCATION: Place` | Scene location — inherited from chapter if not set |
| `# BACKGROUND: value` | Background color, gradient, or asset reference for scene designer |
| `# MUSIC: track` | Music/audio track metadata — inherited from chapter |
| `# DAY: N` | Day marker for timeline layout and day banners — inherited from chapter |
| `# MOOD: value` | Mood metadata for scene generation and inspector — inherited from chapter |
| `# LAYOUT: value` | Layout preset for comic panel arrangement |
| `# DECISION` | Mark as decision point |
| `# TRANSITION` | Mark as structural transition |
| `# MERGE` | Mark as path convergence |
| `# GATE` | Mark as conditional gate |
| `# speaker: Name` | Per-line speaker override in preview |

### Entry Point Convention

Every story should have a knot named `start` with `# TYPE: intro` as the entry point. On an empty graph, creating the first knot auto-adds the entry divert.

```ink
-> start

=== start ===
# TYPE: intro

Your story begins here...

* [First choice] -> next_scene
```

## Examples

- `examples/the-lighthouse.ink` — 4-chapter atmospheric mystery demonstrating the chapter system (24 knots, 2 endings)
- `examples/deadline-democracy.ink` — 5-chapter political journalism narrative (91 knots, 7 endings, complex variables)
- `examples/supernatural.ink` — Monster-of-the-week investigation with DAY and CHARACTER tags

## Project Structure

```
src/
  core/       → core.js, parser.js, validator.js, asset-store.js, workspace.js
  editor/     → editor.js, graph.js, inspector.js, preview.js, viewmodes.js,
                characters.js, conditions.js, events.js, export.js, patterns.js
  designer/   → 29 designer-*.js files (scene designer, canvas, director,
                renderer, zones, layers, narrative, ideas, playback, etc.)
  ai/         → ai-store.js, ai-providers.js, ai-ink.js, ai-prompts.js,
                ai-context.js, ai.js, ai-orchestrator.js, ai-prompt-loader.js,
                ai-markdown.js, ai-panel.js, settings.js
  firebase/   → firebase-config.js, firebase-auth.js, firebase-db.js,
                firebase-save-menu.js, firebase-cloud-sync.js
css/
  editor.css  → Base styles, themes, editor UI (~7500 lines)
  designer.css → Designer/canvas/director/asset manager styles (~4500 lines)
prompts/
  commands/   → 24 AI command prompt templates (.md files with {{var}} syntax)
  tones.json  → 8 tone presets for AI style
plugins/
  examples/    → Optional sample Designer plugins, not loaded by default
worker/       → Cloudflare Worker for R2 asset storage (separate deploy)
examples/     → Example .ink stories with chapter structure
```

## Tech Stack

- Vanilla JavaScript (ES5, no build step, no bundler)
- [Cytoscape.js](https://js.cytoscape.org/) — graph rendering
- [Dagre](https://github.com/dagrejs/dagre) — directed graph layout
- [ink.js](https://github.com/inkle/ink-js) — story compilation and preview
- [Firebase](https://firebase.google.com/) — authentication and Firestore
- [Cloudflare Workers + R2](https://developers.cloudflare.com/r2/) — asset cloud storage

## Contributing

This is a zero-dependency vanilla ES5 codebase. A few things to know before opening a PR:

- **No ES6+** — Use `var`, not `let`/`const`. No arrow functions, template literals, or destructuring.
- **IIFE modules** — Each file wraps in `(function () { 'use strict'; ... })()` and exposes its API as a `window.*` global. Script load order in `index.html` matters.
- **Knot types** — The single source of truth is `TSCore.KNOT_TYPE_REGISTRY` in `core.js`. To add a type, only `core.js` needs to change.
- **AI prompts** — To add or modify a command prompt, edit the corresponding `.md` file in `prompts/commands/`. No JavaScript changes needed for prompt text.
- **Asset references** — Always use `#asset:id` format in scene data. Never inline data URLs or blob URLs.

## License

MIT
