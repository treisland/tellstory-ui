# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Running the Project

```bash
npx serve .
# Serves at http://localhost:3000 — no build step needed
```

There are no tests, no linter, and no build tooling. This is a zero-dependency vanilla ES5 app served as static files.

## Architecture

**IIFE module system** — Every JS file wraps in `(function () { 'use strict'; ... })()` and exposes its API on a `window.*` global. There is no ES module system or bundler.

**Directory structure:**
```
src/
  core/       → core.js, parser.js, validator.js
  editor/     → editor.js, graph.js, inspector.js, preview.js, viewmodes.js,
                characters.js, conditions.js, events.js, export.js, patterns.js
  designer/   → 20 designer-*.js files (scene designer, canvas, director, renderer, etc.)
  ai/         → ai-store.js, ai-providers.js, ai-ink.js, ai-prompts.js, ai-context.js,
                ai.js, ai-orchestrator.js, ai-markdown.js, ai-panel.js, settings.js
  firebase/   → firebase-config.js, firebase-auth.js, firebase-db.js, firebase-save-menu.js
css/
  editor.css  → Base styles, themes, editor UI (~6600 lines)
  designer.css → Designer/canvas/director styles (~2100 lines)
```

**Script load order matters** (defined in `index.html` with `?v=N` cache busting):
1. `src/core/core.js` → `window.TSCore` — Must load first. Shared state, event bus, knot type registry.
2. Firebase SDK (CDN) + `src/firebase/` config/auth/db
3. Cytoscape + Dagre (CDN)
4. `src/core/parser.js` → `window.parseInk` — Ink source → structured data
5. `src/core/validator.js` → `window.validateStory`
6. `src/editor/graph.js` → `window.storyGraph` — Cytoscape graph rendering
7. `src/editor/editor.js` → `window.editor`, `window.TellStory` — Main coordinator (~7K lines, largest file)
8. Editor feature modules: `src/editor/inspector.js`, `preview.js`, `viewmodes.js`, `characters.js`, `conditions.js`, `events.js`, `export.js`
9. `ink-full.js` (vendor, stays at root)
10. Designer modules: `src/designer/designer-data.js` → `designer-assets.js` → `designer-templates.js` → `designer-renderer.js` → `designer-canvas.js` → ... → `designer-panel.js` (must load last in group)
11. AI suite (pipeline pattern): `src/ai/ai-store.js` → `ai-providers.js` → ... → `ai-panel.js`
12. Init: `window._editorInit()` on DOMContentLoaded

**Cross-module communication:**
- `TSCore.state` — shared mutable state (parsedData, selectedKnot, activeTypes, etc.)
- `TSCore.dom` — shared DOM cache populated by `editor.js` during init
- `TSCore.emit(event, data)` / `TSCore.on(event, fn)` — event bus for decoupled updates
- Events: `inspector:shown`, `inspector:cleared`, `story:loaded`, `story:edited`, `characters:rendered`

**Knot Type Registry** (`core.js`): Single source of truth for the 14 knot types. All type lists in the UI (filter checkboxes, dropdowns, context menus) are generated dynamically from `TSCore.KNOT_TYPE_REGISTRY` via `populateTypeLists()` in editor.js. To add a new type, only `core.js` needs to change.

**Parser 3-pass design** (`parser.js`): Pass 1 extracts VARs, Pass 2 collects knot bodies/tags, Pass 3 extracts `# CHARACTER:` tags then classifies all knots. Classification priority: explicit `# TYPE:` tag → semantic tags → name patterns → data-driven gate detection → default to `plot`.

**Theming**: 5 themes via CSS custom properties in `editor.css` (dark, light, midnight, solarized, high-contrast). Each theme defines `--type-*` color variables for all 14 knot types.

**AI system** (`src/ai/`, pipeline pattern): BYOK with 5 provider adapters. Deterministic chain architecture:
- `ai-ink.js` → `window.aiInk` — Ink extraction, post-processing, compilation, validation pipeline
- `ai-prompts.js` → `window.aiPrompts` — Command registry (COMMANDS), system prompt builder, all prompt templates. Adding a new AI command = one config object here.
- `ai-context.js` → `window.aiContext` — Context assembly (variables, validation, BFS knot neighborhood, story overview, token budgeting). Never bypassed.
- `ai.js` → `window.ai` — Facade with conversation memory and backward-compat shims. Delegates to aiContext/aiPrompts.
- `ai-orchestrator.js` → `window.aiOrchestrator` — Single `execute(commandId, opts, callbacks)` entry point. Routes all AI calls through: context → prompt → transport → ink pipeline → retry loop.
- `ai-panel.js` → `window.aiPanel` — Chat UI, streaming, buttons, modals. Display-only layer.
- Settings/conversations stored in IndexedDB via `ai-store.js`.

**Asset store** (`src/core/asset-store.js` → `window.assetStore`): IndexedDB-backed binary asset storage. Three object stores: `assets` (metadata), `assetBinaries` (ArrayBuffer), `assetThumbs` (JPEG data URLs). Object URL caching for performance. API: `importFile`, `importDataUrl`, `importUrl`, `getAll`, `getMeta`, `resolve` (ref → URL), `getThumb`, `updateMeta`, `remove`, `exportBundle`, `importBundle`.

**Designer system** (`src/designer/`, 20+ modules): Visual scene authoring layer. Three-layer architecture: Editor (Ink/what happens) → Director (when revealed) → Designer (where it appears). Key modules:
- `designer-data.js` → `window.designerData` — Scene data model, CRUD, localStorage persistence, override layer for generated scenes
- `designer-style-doc.js` → `window.designerStyleDoc` — 5 visual presets (visual-novel, comic, text-adventure, point-and-click, cinematic), per-project style rules, location→background mapping
- `designer-scene-gen.js` → `window.designerSceneGen` — Rule-based scene auto-generation from Ink content + style doc. Deterministic widget IDs (`gen_` prefix). Batch generation via `generateAllScenes()`
- `designer-scene-validate.js` → `window.designerSceneValidate` — Content drift detection (paragraph/choice count, character/location changes). Cached with invalidation on `story:edited`
- `designer-renderer.js` → `window.designerRenderer` — DOM-based scene renderer + game playback
- `designer-canvas.js` → `window.designerCanvas` — Drag/drop/resize, snap-to-grid, selection
- `designer-director.js` → `window.designerDirector` — Step sequencer timeline, triggers, actions
- `designer-panel.js` → `window.designerPanel` — Top-level orchestrator, location map UI (must load last in designer group)
- `designer-scene-strip.js` → `window.designerSceneStrip` — Scene navigation strip with BFS ordering, status dots (green=valid, orange=stale, blue=manual)

**Chapter system** (`core.js`, `parser.js`): 15th knot type `chapter` acts as a structural container. Chapter knots carry cascading metadata (LOCATION, BACKGROUND, MUSIC, MOOD, DAY) that child knots inherit via `TSCore.getEffectiveKnotMeta()`. Parser Pass 4 builds `_chapterMap` (knotName → chapterKnotName) via BFS from chapter knots in source order. `# GROUP:` is a backwards-compatible alias for `# CHAPTER:`. The knot list, scene strip, scene generation, and graph all use `_chapterMap` for grouping.

**Playback system** (`src/designer/designer-playback.js` → `window.designerPlayback`): Two modes sharing the same canvas:
- **Story mode** — Text-only iframe playback reusing `preview.js`'s `buildPreviewHtml()`. Sandboxed, self-contained.
- **Game mode** — Renders designed scenes knot-by-knot with `renderScene` + `collectKnotContent`. Chapter title cards shown at chapter boundaries.

**Narrative shelf** (`src/designer/designer-narrative.js` → `window.designerNarrative`): Right-panel tab showing the current knot's Ink content as draggable cards. Drag onto canvas to create widgets with specific paragraph/choice bindings. Status dots (green/grey) indicate placed vs. unplaced content.

## Developer Notes: Game Mode Knot Detection

**CRITICAL**: Do NOT use `story.state.currentPathString` to detect which knot the Ink runtime is in during playback. The path does NOT update to the destination knot after `ChooseChoiceIndex()` — it stays in the source knot's choice container until deep inside `Continue()` processing, which is inaccessible to external code.

Three approaches were tried and failed:
1. **Save/peek/restore** — Save state, call Continue() to peek at the path, restore. Failed because the restored state and the content collection happened at different points, causing scene N's design to appear on scene N+1.
2. **Pre-Continue path check** — Read `currentPathString` before `Continue()`. Failed because the path still shows the source knot after `ChooseChoiceIndex`.
3. **Post-Continue path check** — Read `currentPathString` after `Continue()`. Failed because the path updates to the destination only after the divert is processed internally, which may take multiple Continue() calls.

**The working approach**: Use `parsedData` for knot detection, not the Ink runtime. The parser already has the complete story graph — `parsedData.knots[currentKnot].choices[choiceIndex].target` gives the destination knot name. This is static data, always correct. See `resolveNextKnot()` in `designer-playback.js`.

## Key Conventions

- **ES5 only** — `var` not `let`/`const`, no arrow functions, no template literals, no destructuring
- **Ink terminology** — Scenes are "knots" (Ink's official term), not "nodes." Choices use `*` (once-only) or `+` (sticky). Diverts use `-> knot_name`.
- **Ink tags** drive classification — `# TYPE:`, `# CHARACTER:`, `# DAY:`, `# DISPLAY_NAME:`, etc. (see README for full tag reference)
- **No inline Ink conditionals in templates** — Visual mode encourages separate gate/decision nodes instead of `{condition: text}` syntax. Advanced Ink mode is available for power users.
- **`systems.js` is legacy** — Still on disk but no longer loaded. Replaced by `events.js` (channel-based story events).
- **Two CSS files** — `css/editor.css` (base + editor + AI styles, ~6600 lines) and `css/designer.css` (all designer styles, ~2100 lines). Themes defined in editor.css via CSS custom properties.
