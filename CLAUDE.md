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

**Script load order matters** (defined in `index.html` with `?v=N` cache busting):
1. `core.js` → `window.TSCore` — Must load first. Shared state, event bus, knot type registry.
2. Cytoscape + Dagre (CDN)
3. `parser.js` → `window.parseInk` — Ink source → structured data
4. `validator.js` → `window.validateStory`
5. `graph.js` → `window.storyGraph` — Cytoscape graph rendering
6. `patterns.js` → `window.patternLibrary`
7. `editor.js` → `window.editor`, `window.TellStory` — Main coordinator (~7K lines, largest file)
8. Feature modules: `inspector.js`, `preview.js`, `viewmodes.js`, `characters.js`, `conditions.js`, `events.js`, `export.js`
9. AI suite (pipeline pattern): `ai-store.js` → `ai-providers.js` → `ai-ink.js` → `ai-prompts.js` → `ai-context.js` → `ai.js` → `ai-orchestrator.js` → `ai-markdown.js` → `ai-panel.js`
10. Init: `window._editorInit()` on DOMContentLoaded

**Cross-module communication:**
- `TSCore.state` — shared mutable state (parsedData, selectedKnot, activeTypes, etc.)
- `TSCore.dom` — shared DOM cache populated by `editor.js` during init
- `TSCore.emit(event, data)` / `TSCore.on(event, fn)` — event bus for decoupled updates
- Events: `inspector:shown`, `inspector:cleared`, `story:loaded`, `story:edited`, `characters:rendered`

**Knot Type Registry** (`core.js`): Single source of truth for the 14 knot types. All type lists in the UI (filter checkboxes, dropdowns, context menus) are generated dynamically from `TSCore.KNOT_TYPE_REGISTRY` via `populateTypeLists()` in editor.js. To add a new type, only `core.js` needs to change.

**Parser 3-pass design** (`parser.js`): Pass 1 extracts VARs, Pass 2 collects knot bodies/tags, Pass 3 extracts `# CHARACTER:` tags then classifies all knots. Classification priority: explicit `# TYPE:` tag → semantic tags → name patterns → data-driven gate detection → default to `plot`.

**Theming**: 5 themes via CSS custom properties in `editor.css` (dark, light, midnight, solarized, high-contrast). Each theme defines `--type-*` color variables for all 14 knot types.

**AI system** (pipeline pattern): BYOK with 5 provider adapters. The AI uses a deterministic chain architecture:
- `ai-ink.js` → `window.aiInk` — Ink extraction, post-processing, compilation, validation pipeline
- `ai-prompts.js` → `window.aiPrompts` — Command registry (COMMANDS), system prompt builder, all prompt templates. Adding a new AI command = one config object here.
- `ai-context.js` → `window.aiContext` — Context assembly (variables, validation, BFS knot neighborhood, story overview, token budgeting). Never bypassed.
- `ai.js` → `window.ai` — Facade with conversation memory and backward-compat shims. Delegates to aiContext/aiPrompts.
- `ai-orchestrator.js` → `window.aiOrchestrator` — Single `execute(commandId, opts, callbacks)` entry point. Routes all AI calls through: context → prompt → transport → ink pipeline → retry loop.
- `ai-panel.js` → `window.aiPanel` — Chat UI, streaming, buttons, modals. Display-only layer.
- Settings/conversations stored in IndexedDB via `ai-store.js`.

## Key Conventions

- **ES5 only** — `var` not `let`/`const`, no arrow functions, no template literals, no destructuring
- **Ink terminology** — Scenes are "knots" (Ink's official term), not "nodes." Choices use `*` (once-only) or `+` (sticky). Diverts use `-> knot_name`.
- **Ink tags** drive classification — `# TYPE:`, `# CHARACTER:`, `# DAY:`, `# DISPLAY_NAME:`, etc. (see README for full tag reference)
- **No inline Ink conditionals in templates** — Visual mode encourages separate gate/decision nodes instead of `{condition: text}` syntax. Advanced Ink mode is available for power users.
- **`systems.js` is legacy** — Still on disk but no longer loaded. Replaced by `events.js` (channel-based story events).
- **Single CSS file** — `editor.css` (~5400 lines) covers everything including all 5 themes
