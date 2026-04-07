# TellStory UI

Visual editor for [Ink](https://www.inklestudios.com/ink/) interactive fiction stories. Load any `.ink` file and get a full graph-based editing environment with AI-assisted writing, scene design, character management, cloud sync, and live preview.

## Features

### Editor
- **Graph visualization** — Cytoscape.js-powered node graph with 10 layout options (dagre, breadthfirst, force-directed, circle, concentric, grid, timeline, character lanes, chapter clusters). Minimap with click, drag, and scroll-to-zoom navigation
- **15 knot types** — Auto-detected from tags, names, and content (intro, plot, subplot, character, flashback, decision, gate, ending, hub, utility, transition, merge, exploration, combat, chapter) with distinct colors and shapes
- **Chapter system** — Group knots into chapters with `# CHAPTER: Title`. Chapter metadata (location, background, music, mood, day) cascades to all child knots. Collapsible chapter groups in the knot list with metadata badges
- **Node editing** — Add, edit, delete knots and choices inline. Drag-to-connect between nodes (Alt+drag or right-drag). Display names on graph labels via `# DISPLAY_NAME:` tags
- **VS Code-style layout** — Dropdown menu bar (File, Edit, View, Story, Workspace), collapsible panels, full-height sidebars that resize the graph instead of overlapping
- **4 workspaces** — Editor (graph + Ink), Designer (visual scenes), Play (story/game preview), Assets (full-screen asset management)
- **11 themes** — Dark, Light, Midnight, Solarized, High Contrast, Dracula, Nord, Monokai, Forest, Ocean, Sunset with a Browse Themes preview panel
- **8 story templates** — Mystery, character dialogue, branching adventure, supermarket showdown, family drama, dungeon crawl, sales negotiation training, plus blank starter
- **Multi-select** — Drag-box or shift+click to select multiple nodes for bulk type assignment or deletion
- **Export** — Diff-based export with surgical source rebuilding that preserves formatting
- **Undo** — 50-state undo stack (Ctrl+Z)

### Scene Designer
- **Visual scene authoring** — Three-layer architecture: Editor (Ink/what happens) → Director (when revealed) → Designer (where it appears)
- **Zone layout system** — Zones partition the canvas into layout regions with internal flow (free, row, column, stack, grid, wrap, split). Edge-snapping computes positions automatically
- **Narrative shelf** — Drag paragraphs, choices, and speaker cards from the Narrative tab onto the canvas to create bound widgets. Green/grey status dots show placed vs. unplaced content. Split knots directly from the shelf
- **Design Ideas** — Generate 4-6 layout variations based on content shape (dialogue, choice-heavy, narration-heavy, minimal). Click a card to apply. Similar to PowerPoint's design suggestions
- **12 style presets** — Visual novel, comic, text-adventure, point-and-click, cinematic, blank, manga, storybook, chat, RPG, newspaper, screenplay
- **Auto-generation** — Scenes auto-generated from Ink content + style doc rules. Override with manual edits
- **Director timeline** — Step sequencer for timed reveals, animations, and triggered actions
- **Scene strip** — BFS-ordered scene navigation with chapter dividers and status indicators (green=valid, orange=stale, blue=manual)
- **Knot management** — Create, split, rename, and branch knots directly from the designer. Split a scene at any paragraph boundary. Add choices with auto-created target knots
- **Playback** — Story mode (text iframe) and Game mode (designed scenes with director animations). Chapter title cards at chapter boundaries
- **Copy/paste styles** — Copy widget styles between widgets. Copy/paste layouts between scenes

### Asset Manager
- **Dedicated workspace** — Full-screen "Assets" tab with responsive grid, search, and detail panel
- **Scoped assets** — "This Story" vs "Global" vs "All" tabs. Story assets belong to one project, global assets are shared
- **Content-addressed dedup** — SHA-256 hash computed on import. Identical files detected and reused
- **Usage tracking** — See which scenes, characters, and locations reference each asset. "Clean Up" removes orphaned assets
- **Image auto-resize** — Images larger than 1920×1080 auto-resized on import to save storage
- **LRU cache** — Object URL cache capped at 100 entries with automatic eviction
- **Storage dashboard** — Quota usage bar at bottom of asset manager
- **Drag-and-drop** — Drag assets onto the canvas to create image widgets. Drop files from desktop

### Cloud Sync
- **Cross-device workflow** — Sign in on device A, create story with assets, save. Sign in on device B, load story — everything syncs
- **Settings sync** — Theme, font size, AI provider keys sync to Firestore automatically (3s debounce)
- **Scene data sync** — Designer layouts, widgets, style docs sync via Firestore subcollections. Chunked at 800KB for large stories
- **Asset sync** — Binaries upload to Cloudflare R2 on save, lazy-download on other devices via content-addressed URLs
- **Refresh button** — Pull latest from cloud with one click (Ink source + scenes + assets)
- **Near-realtime** — 3-second debounce for saves. Changes appear on other devices within seconds
- **Sync status** — Indicator shows saving/saved/synced/error states. Asset cards show cloud badges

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

### Characters & Systems
- **Character system** — Auto-detects characters from `# CHARACTER:` tags and relationship/trust variables. Portrait support via asset store with mood variants and fallback chain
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

### Cloud Sync Setup (optional)

Cloud sync requires Firebase (already configured) and a Cloudflare Worker for asset storage:

```bash
# Deploy the asset storage worker
cd worker
npm install -g wrangler
wrangler login
wrangler r2 bucket create tellstory-assets
wrangler deploy
```

Update the Worker URL in `src/firebase/firebase-config.js` with the deployed URL. See `worker/README.md` for details.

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

## Examples

- `examples/the-lighthouse.ink` — 4-chapter atmospheric mystery demonstrating the chapter system (24 knots, 2 endings)
- `examples/deadline-democracy.ink` — 5-chapter political journalism narrative (91 knots, 7 endings, complex variables)
- `examples/supernatural.ink` — Monster-of-the-week investigation with DAY/CHARACTER tags

## Tech Stack

- Vanilla JavaScript (ES5 compatible, no build step)
- [Cytoscape.js](https://js.cytoscape.org/) for graph rendering
- [Dagre](https://github.com/dagrejs/dagre) for directed graph layouts
- [ink.js](https://github.com/inkle/ink-js) for story compilation and preview
- [Firebase](https://firebase.google.com/) for authentication and Firestore database
- [Cloudflare Workers + R2](https://developers.cloudflare.com/r2/) for asset cloud storage
- Zero npm dependencies to install (CDN-loaded vendor libraries)

## Project Structure

```
src/
  core/       → core.js, parser.js, validator.js, asset-store.js, workspace.js
  editor/     → editor.js, graph.js, inspector.js, preview.js, viewmodes.js,
                characters.js, conditions.js, events.js, export.js, patterns.js
  designer/   → 29 designer-*.js files (scene designer, canvas, director,
                renderer, zones, layers, narrative, ideas, playback, etc.)
  ai/         → ai-store.js, ai-providers.js, ai-ink.js, ai-prompts.js,
                ai-context.js, ai.js, ai-orchestrator.js, ai-panel.js, settings.js
  firebase/   → firebase-config.js, firebase-auth.js, firebase-db.js,
                firebase-save-menu.js, firebase-cloud-sync.js
css/
  editor.css  → Base styles, themes, editor UI
  designer.css → Designer/canvas/director/asset manager styles
worker/       → Cloudflare Worker for R2 asset storage
examples/     → Example .ink stories with chapter structure
```

## License

MIT
