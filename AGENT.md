# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Running the Project

```bash
npx serve .
# Serves at http://localhost:3000 — no build step needed
```

There are no tests, no linter, and no build tooling. This is a zero-dependency vanilla ES5 app served as static files. ~65 JS files + 2 CSS files across `src/` and optional plugin examples.

## Architecture

**IIFE module system** — Every JS file wraps in `(function () { 'use strict'; ... })()` and exposes its API on a `window.*` global. There is no ES module system or bundler.

**Directory structure:**
```
src/
  core/       → core.js, parser.js, validator.js, asset-store.js, workspace.js
  editor/     → editor.js, graph.js, inspector.js, preview.js, writer.js,
                viewmodes.js, characters.js, conditions.js, events.js, export.js, patterns.js
  designer/   → 30 designer-*.js files (scene designer, canvas, director, renderer,
                zones, layers, narrative, ideas, playback, asset-manager, plugins, etc.)
  ai/         → ai-store.js, ai-providers.js, ai-ink.js, ai-prompts.js, ai-context.js,
                ai.js, ai-orchestrator.js, ai-prompt-loader.js, ai-markdown.js,
                ai-pipeline.js, ai-panel.js, settings.js
  firebase/   → firebase-config.js, firebase-auth.js, firebase-db.js,
                firebase-save-menu.js, firebase-cloud-sync.js
css/
  editor.css  → Base styles, themes, editor UI (~8200 lines)
  designer.css → Designer/canvas/director/asset manager styles (~4800 lines)
prompts/
  commands/   → 24 AI command prompt templates (.md files with {{var}} placeholders)
  tones.json  → 8 tone presets for AI style
plugins/examples/ → optional sample widgets (stats-hud, phone-inbox, screecher-feed; not loaded by default)
worker/       → Cloudflare Worker for R2 asset storage (separate deploy)
examples/     → Example .ink stories (the-lighthouse.ink, deadline-democracy.ink, supernatural.ink)
```

**Script load order matters** (defined in `index.html` with `?v=N` cache busting):
1. `src/core/core.js` → `window.TSCore` — Must load first. Shared state, event bus, knot type registry.
2. `src/core/asset-store.js` → `window.assetStore` — IndexedDB asset storage.
3. Firebase SDK (CDN) + `src/firebase/` config/auth/db/cloud-sync
4. Cytoscape + Dagre (CDN)
5. `src/core/parser.js` → `window.parseInk` — Ink source → structured data
6. `src/core/validator.js` → `window.validateStory`
7. `src/editor/graph.js` → `window.storyGraph` — Cytoscape graph rendering
8. `src/editor/editor.js` → `window.editor`, `window.TellStory` — Main coordinator (~8K lines, largest file)
9. Editor feature modules (in order): `firebase-save-menu.js`, inspector, preview, `writer.js`, viewmodes, characters, conditions, events, export, patterns
10. `ink-full.js` (vendor, stays at root)
11. Designer modules: plugins → data → layout → assets → templates → renderer → canvas → ... → narrative → ideas → playback → asset-manager → panel (must load last in group)
12. AI suite: ai-store → ai-providers → ... → ai-prompt-loader → settings → ai-panel
13. Init: `window._editorInit()` on DOMContentLoaded

Optional game-specific plugin examples in `plugins/examples/` are documentation/sample code. Do not load them in `index.html` unless a project deliberately opts into those widgets.

**Cross-module communication:**
- `TSCore.state` — shared mutable state (parsedData, selectedKnot, activeTypes, designerMode, etc.)
- `TSCore.dom` — shared DOM cache populated by `editor.js` during init
- `TSCore.emit(event, data)` / `TSCore.on(event, fn)` — event bus for decoupled updates
- Key events: `story:loaded`, `story:edited`, `scene:loaded`, `scene:changed`, `auth:changed`, `cloud:saved`, `cloud:loaded`, `cloud:synced`, `settings:synced`, `playback:knot-changed`

**Knot Type Registry** (`core.js`): Single source of truth for the 15 knot types (including `chapter`). All type lists in the UI are generated dynamically from `TSCore.KNOT_TYPE_REGISTRY`. To add a new type, only `core.js` needs to change.

**Parser 4-pass design** (`parser.js`): Pass 1 extracts VARs, Pass 2 collects knot bodies/tags, Pass 3 extracts `# CHARACTER:` tags then classifies all knots, Pass 4 builds chapter membership map (`_chapterMap`, `_chapterOrder`, `_chapterMeta`) via BFS from chapter knots. Classification priority: explicit `# TYPE:` tag → `# CHAPTER:` tag → semantic tags → name patterns → data-driven gate detection → default to `plot`.

**Theming**: 11 themes via CSS custom properties in `editor.css` (dark, light, midnight, solarized, high-contrast, dracula, nord, monokai, forest, ocean, sunset). Each theme defines `--type-*` color variables for all 15 knot types.

**AI system** (`src/ai/`, pipeline pattern): BYOK with 5 provider adapters. Deterministic chain architecture:
- `ai-prompts.js` → `window.aiPrompts` — Command registry (COMMANDS), system prompt builder, all prompt templates. Knows about all 15 knot types and chapter metadata tags.
- `ai-prompt-loader.js` → `window.aiPromptLoader` — Loads 24 external `.md` prompt templates from `prompts/commands/` at init; cached. To change prompt text, edit the `.md` file — no JS changes needed.
- `ai-context.js` → `window.aiContext` — Context assembly (variables, validation, BFS knot neighborhood, story overview, token budgeting). Never bypassed.
- `ai-orchestrator.js` → `window.aiOrchestrator` — Single `execute(commandId, opts, callbacks)` entry point.
- `settings.js` → `window.settingsManager` — Unified settings with cloud sync. Settings auto-sync to Firestore on change (5s debounce), load from cloud on sign-in.
- `ai-pipeline.js` → `window.aiPipeline` — Writer Desk progress indicator for browser-side AI operations.

**Asset store** (`src/core/asset-store.js` → `window.assetStore`): IndexedDB-backed binary asset storage with cloud sync support. Three object stores: `assets` (metadata with contentHash, scope, storyId, cloudUrl, syncState), `assetBinaries` (ArrayBuffer), `assetThumbs` (JPEG data URLs at 240px). LRU cache (100 entries) for object URLs. Auto-resize images >1920×1080 on import. SHA-256 content hash for dedup. Scoped assets (story vs global). Usage tracking + orphan detection. Cloud fallback in `resolve()`: if binary missing locally but `cloudUrl` exists, fetches from R2 and caches.

**Designer system** (`src/designer/`, 30 modules): Visual scene authoring layer. Key modules:
- `designer-data.js` → `window.designerData` — Scene data model, CRUD, localStorage persistence, override layer, storyId generation
- `designer-style-doc.js` → `window.designerStyleDoc` — 12 visual presets, per-project style rules, location→background mapping, theme colors, comic layouts, frame layouts
- `designer-scene-gen.js` → `window.designerSceneGen` — Rule-based scene auto-generation. Accepts `options.rules` for Design Ideas variations
- `designer-zones.js` → `window.designerZones` — Zone layout system with smart widget redistribution on layout change
- `designer-renderer.js` → `window.designerRenderer` — DOM-based scene renderer with zone support
- `designer-ideas.js` → `window.designerIdeas` — Design Ideas: content shape classification + 8 recipe layouts
- `designer-narrative.js` → `window.designerNarrative` — Narrative shelf with split-knot and create-target actions
- `designer-playback.js` → `window.designerPlayback` — Story + Game playback modes
- `designer-asset-manager.js` → `window.designerAssetManager` — Full-screen asset workspace
- `designer-panel.js` → `window.designerPanel` — Top-level orchestrator (must load last in designer group)

**Chapter system** (`core.js`, `parser.js`): 15th knot type `chapter` acts as a structural container. Chapter knots carry cascading metadata (LOCATION, BACKGROUND, MUSIC, MOOD, DAY) that child knots inherit via `TSCore.getEffectiveKnotMeta()`. Parser Pass 4 builds `_chapterMap` (knotName → chapterKnotName) via BFS from chapter knots in source order. `# GROUP:` is a backwards-compatible alias for `# CHAPTER:`. The knot list, scene strip, scene generation, and graph all use `_chapterMap` for grouping.

**Cloud sync** (`src/firebase/firebase-cloud-sync.js` → `window.cloudSync`):
- `saveSceneData` / `loadSceneData` — Firestore subcollection `stories/{id}/sceneData/`, chunked at 800KB
- `uploadAsset` / `loadAssetMetadata` — Firestore subcollection `stories/{id}/assets/` + R2 binary via Worker
- `syncStory` / `loadStory` — Full orchestrators (scene data + assets in parallel)
- `deleteAssetFromCloud` — Removes from Firestore + R2
- Triggered by: `cloud:saved` (after Ink save), `cloud:loaded` (after cloud load), `designerData.save()` (on scene edit)

**Playback system** (`src/designer/designer-playback.js` → `window.designerPlayback`): Two modes sharing the same canvas:
- **Story mode** — Text-only iframe playback reusing `preview.js`'s `buildPreviewHtml()`. Sandboxed, self-contained.
- **Game mode** — Renders designed scenes knot-by-knot with `renderScene` + `collectKnotContent`. Chapter title cards shown at chapter boundaries.

**Knot mutation API** (`editor.js`): Programmatic Ink source modification for the designer:
- `insertKnot(afterKnot, opts)` — Creates knot with tags/content/choices, connects source with `+ [Continue]`
- `splitKnot(knotName, atParagraph)` — Splits at paragraph boundary, moves choices to new knot
- `addChoice(knotName, text, target, opts)` — Adds choice with auto-created target knot
- `createChoiceTarget(knotName, choiceIndex)` — Creates missing target for existing choice
All go through `pushUndo` → modify `rawSource` → `reprocessAfterEdit`.

## Developer Notes: Game Mode Knot Detection

**CRITICAL**: Do NOT use `story.state.currentPathString` to detect which knot the Ink runtime is in during playback. The path does NOT update to the destination knot after `ChooseChoiceIndex()` — it stays in the source knot's choice container until deep inside `Continue()` processing, which is inaccessible to external code.

Three approaches were tried and failed:
1. **Save/peek/restore** ��� Save state, call Continue() to peek at the path, restore. Failed because the restored state and the content collection happened at different points, causing scene N's design to appear on scene N+1.
2. **Pre-Continue path check** — Read `currentPathString` before `Continue()`. Failed because the path still shows the source knot after `ChooseChoiceIndex`.
3. **Post-Continue path check** — Read `currentPathString` after `Continue()`. Failed because the path updates to the destination only after the divert is processed internally, which may take multiple Continue() calls.

**The working approach**: Use `parsedData` for knot detection, not the Ink runtime. The parser already has the complete story graph — `parsedData.knots[currentKnot].choices[choiceIndex].target` gives the destination knot name. This is static data, always correct. See `resolveNextKnot()` in `designer-playback.js`.

## Key Conventions

- **ES5 only** — `var` not `let`/`const`, no arrow functions, no template literals, no destructuring
- **Ink terminology** — Scenes are "knots" (Ink's official term), not "nodes." Choices use `*` (once-only) or `+` (sticky). Diverts use `-> knot_name`.
- **Ink tags** drive classification — full reference:

  | Tag | Effect |
  |-----|--------|
  | `# TYPE: typename` | Override auto-detected knot type |
  | `# CHAPTER: Title` | Mark as chapter container; LOCATION/BACKGROUND/MUSIC/MOOD/DAY cascade to children |
  | `# GROUP: Title` | Alias for `# CHAPTER:` (backwards compatible) |
  | `# DISPLAY_NAME: Name` | Friendly label on graph nodes and inspector |
  | `# CHARACTER: Name` | Mark as character scene; enables portrait in preview |
  | `# LOCATION: Place` | Scene location — inherited from chapter if unset |
  | `# BACKGROUND: value` | Background color, gradient, or asset reference |
  | `# MUSIC: track` | Audio track metadata — inherited from chapter |
  | `# DAY: N` | Day marker for timeline layout — inherited from chapter |
  | `# MOOD: value` | Mood for scene generation — inherited from chapter |
  | `# LAYOUT: value` | Layout preset for comic panel arrangement |
  | `# DECISION` | Mark as decision point |
  | `# TRANSITION` | Mark as structural transition |
  | `# MERGE` | Mark as path convergence |
  | `# GATE` | Mark as conditional gate |
  | `# speaker: Name` | Per-line speaker override in preview |

- **Entry point** — Every story should have a knot named `start` with `# TYPE: intro`. On an empty graph, creating the first knot auto-adds the `-> start` entry divert.
- **No inline Ink conditionals in templates** — Visual mode encourages separate gate/decision nodes instead of `{condition: text}` syntax. Advanced Ink mode is available for power users.
- **`systems.js` is legacy** — Still on disk but no longer loaded. Replaced by `events.js` (channel-based story events).
- **Two CSS files** — `css/editor.css` (base + editor + AI styles) and `css/designer.css` (all designer + asset manager styles). Themes defined in editor.css via CSS custom properties.
- **Asset references** — Always use `#asset:id` format in scene data, never inline data URLs or blob URLs. The asset store resolves references to usable URLs at render time.
- **Cloud sync** — Settings sync on change (5s debounce), scene data + assets sync on save (3s debounce). All sync is Firebase auth-gated. Asset binaries go to Cloudflare R2, metadata to Firestore.
