# Story Production Assistant Plan

## Summary

Build TellStory's next AI layer around production guidance, not only text generation. The Story Production Assistant should review the current story, Designer scenes, AssetLibrary links, validation state, and lore to produce actionable next steps for writing, branching, visual-novel staging, assets, and export readiness.

## Product Goals

- Help creators understand what their interactive story needs next.
- Keep AI suggestions grounded in the existing Ink source, Designer data, lore, validation results, and linked assets.
- Separate advisory reports from write/apply actions so users can trust what will change.
- Use TellStory-native language: scenes, knots, choices, endings, lore, linked assets, Designer shots, and export readiness.
- Preserve the current BYOK provider model and existing AI pipeline/orchestrator architecture.

## Primary User Workflows

### Production Review

The user clicks **Production Review** from the AI panel. TellStory analyzes the current project and returns a structured report:

- story structure health
- pacing and choice quality
- continuity risks
- missing or weak endings
- Designer staging gaps
- AssetLibrary gaps
- export readiness warnings
- suggested next actions

### Scene Doctor

The user selects a knot or Designer scene and runs **Scene Doctor**. The assistant returns:

- rewrite options
- missing decision points
- suggested variables or conditions
- visual staging notes
- background, character, prop, music, and SFX suggestions

### Asset Gap Review

The assistant compares scene metadata and prose against linked assets:

- `LOCATION`, `CHARACTER`, `MOOD`, `BACKGROUND`, `MUSIC`, `SFX`
- asset references such as `#asset:id`
- AssetLibrary tags and collections
- Designer widgets, backgrounds, character sprites, and audio cues

It reports missing backgrounds, sprites, props, music, and sound effects without creating or deleting AssetLibrary assets.

### Export Readiness Review

Before HTML/game export, AI summarizes:

- broken or risky Ink structure
- unreachable content
- remote-only linked asset warnings
- missing endings
- accessibility and readability risks
- store-page or trailer copy opportunities

## Feature Set

### 1. Production Review Dashboard

Add an AI panel command:

```text
/production-review
```

Output sections:

- **Story Health**
- **Choice Quality**
- **Continuity**
- **Visual Staging**
- **Asset Gaps**
- **Export Readiness**
- **Recommended Next Steps**

The first implementation can render as a normal assistant response with structured markdown. A later version can add a dedicated dashboard card with checklists and action buttons.

### 2. Scene Doctor

Add command:

```text
/scene-doctor
```

Inputs:

- selected knot
- selected text, if any
- neighboring knots
- effective metadata
- Designer scene data
- validation issues scoped to the knot

Output:

- short diagnosis
- rewrite suggestions
- choice suggestions
- variable/condition suggestions
- Designer staging suggestions
- asset search suggestions

No automatic source mutation in phase one.

### 3. Choice Quality Pass

Add command:

```text
/choice-review
```

Checks:

- choices that are too similar
- choices with unclear outcomes
- dead-end or unearned branches
- bottlenecks where many choices collapse into the same emotional beat
- missing failure, cost, or consequence

### 4. Continuity And Lore Guard

Add command:

```text
/continuity-check
```

Checks:

- character name consistency
- location continuity
- revealed clues vs payoff scenes
- inventory/object references
- timeline contradictions
- lore conflicts against the Story Bible settings

### 5. Asset Gap Review

Add command:

```text
/asset-gap-review
```

Data sources:

- current story text
- effective scene metadata
- Designer scene assets
- local asset store metadata
- AssetLibrary-linked asset metadata
- AssetLibrary tag/collection filters when configured

Output:

- missing backgrounds
- missing character sprites
- missing props
- missing music
- missing SFX
- suggested AssetLibrary searches
- suggested tags/collections to browse

### 6. Export Readiness AI Pass

Add command:

```text
/export-readiness
```

Inputs:

- validator results
- export readiness warnings
- linked AssetLibrary asset warnings
- Designer scene completeness
- ending/reachability summary

Output:

- blocking issues
- recommended fixes
- non-blocking quality improvements
- publish checklist

## Architecture

### Existing Systems To Reuse

- `src/ai/ai-context.js` for context assembly.
- `src/ai/ai-prompts.js` for prompt registry.
- `src/ai/ai-orchestrator.js` for provider calls and Ink processing boundaries.
- `src/ai/ai-panel.js` for command execution and response rendering.
- `src/ai/ai-pipeline.js` for centered Writer Desk progress.
- `src/core/validator.js` for structural validation.
- `src/editor/export.js` for export warnings.
- `src/designer/designer-data.js` for scene and widget data.
- `src/core/asset-store.js` and `src/core/assetlibrary-client.js` for linked asset metadata.

### New Client-Side Modules

Add:

```text
src/ai/ai-production-context.js
src/ai/ai-production-actions.js
```

`ai-production-context.js` builds compact, structured project diagnostics:

```js
{
  story: { title, knotCount, choiceCount, endingCount },
  currentKnot: { name, text, metadata, neighbors },
  validation: { errors, warnings },
  designer: { sceneCount, missingScenes, currentScene },
  assets: { local, linked, missing, pendingSync },
  assetLibrary: { enabled, tags, collections },
  exportReadiness: { warnings }
}
```

`ai-production-actions.js` registers production commands with the existing AI command registry.

### Prompt Contracts

Production prompts should request structured markdown with stable headings. They should not ask for raw Ink unless the command is explicitly a write/apply command.

System instruction additions:

- Do not invent current story facts when evidence is missing.
- Distinguish facts from suggestions.
- Prefer small next actions over large rewrites.
- Mark risky assumptions clearly.
- Never delete or mutate AssetLibrary assets.
- Preserve Ink syntax when showing examples.

### Pipeline Stages

Add a new pipeline kind: `production`.

Stages:

1. **Gather Project**
2. **Scan Structure**
3. **Inspect Scenes**
4. **Check Assets**
5. **Prepare Review**

Example detail messages:

- `Reading Ink knots, choices, endings, and validation state.`
- `Checking Designer scenes and linked assets.`
- `Preparing a prioritized production checklist.`

## UI Plan

### AI Panel Commands

Add compact command buttons or slash commands:

- `Production Review`
- `Scene Doctor`
- `Choice Review`
- `Continuity Check`
- `Asset Gaps`
- `Export Readiness`

Keep the first implementation inside the existing AI panel to avoid a large new workspace.

### Result Cards

Phase one can use markdown. Phase two can add structured result cards:

- severity chips: `Blocking`, `Warning`, `Suggestion`
- action chips: `Fix Ink`, `Open Scene`, `Find Assets`, `Review Export`
- section collapse controls

### AssetLibrary Hooks

Asset-related suggestions should include search chips:

```text
Search AssetLibrary: tag=basement collection=Mystery Story kind=image
```

Future UI action:

- clicking a suggestion opens the Asset Drawer with those filters prefilled.

## Data Boundaries

- Advisory AI commands do not mutate Ink, Designer data, local assets, cloud assets, or AssetLibrary.
- Write/apply commands must continue to use the existing review/apply flow.
- AssetLibrary remains read-only for organization metadata from TellStory.
- Provider keys remain browser-side under the existing BYOK model.

## Implementation Phases

### Phase 1 — Advisory Commands

- Add production context builder.
- Add prompt templates for:
  - production review
  - scene doctor
  - choice review
  - continuity check
  - asset gap review
  - export readiness
- Register commands in the AI panel.
- Use existing response rendering.
- Add `production` pipeline kind.
- Add unit tests for context extraction and prompt routing.

### Phase 2 — Asset-Aware Suggestions

- Include linked asset metadata and pending sync state.
- Include AssetLibrary enabled state, tags, and collections.
- Generate Asset Drawer search suggestions.
- Add "Open Asset Drawer" action hooks for suggested filters.
- Add browser tests for drawer-prefilled asset suggestions.

### Phase 3 — Structured Review Cards

- Parse AI response headings into result cards.
- Add severity labels and action buttons.
- Add history of last production review.
- Add per-section dismiss/resolve states stored locally.

### Phase 4 — Assisted Fixes

- Let users convert recommendations into existing AI write/apply flows.
- Examples:
  - `Draft missing choices`
  - `Create clue payoff scene`
  - `Rewrite this scene for pacing`
  - `Generate Designer staging notes`
- Keep explicit review before applying source changes.

### Phase 5 — Publishing Companion

- Generate store copy, trailer beats, content warnings, and localization notes.
- Reuse export readiness context.
- Add publish checklist output.

## Test Plan

### Unit Tests

- production context builder includes current knot, metadata, validation, Designer scene data, and asset summaries
- context builder handles missing Designer/AssetLibrary gracefully
- prompt templates include stable headings
- command registry routes each command to the correct prompt
- pipeline kind `production` exposes expected stages

### Browser Tests

- AI panel shows production commands
- running Production Review displays the centered Writer Desk pipeline
- mocked provider response renders structured markdown
- Asset Gap Review can include AssetLibrary tags/collections without requiring AssetLibrary
- suggested Asset Drawer filters open the drawer in later phases

### Manual Smoke Tests

- story with broken divert produces structural recommendation
- story with no endings produces ending recommendation
- scene with `LOCATION` and no background produces asset gap
- linked remote assets appear in export readiness notes
- disabled AssetLibrary still produces local-only recommendations

## Deployment Plan

1. Run `npm test`.
2. Run `npm run test:e2e`.
3. Run docs strict build:

```bash
cd docs-site && ../.venv/bin/mkdocs build --strict
```

4. Deploy app:

```bash
bash deploy/deploy-to-lxc.sh
```

5. Deploy docs if docs changed:

```bash
bash deploy/deploy-docs-to-lxc.sh
```

6. Smoke:

```bash
curl -I http://10.0.10.105/
curl -kI https://tellstory-ui.lan/
curl -kI https://tellstory-ui.home.lan/
curl -kI https://docs.tellstory-ui.lan/
```

## Acceptance Criteria

- Users can run a project-level AI review without changing story source.
- Recommendations are grounded in current story, validation, Designer, and asset state.
- Asset suggestions respect AssetLibrary ownership boundaries.
- Existing AI writing commands still work.
- Existing Writer Desk pipeline still works.
- TellStory remains usable when AI or AssetLibrary is disabled.

## Open Questions

- Should production review results be saved in the story file, local AI history, or both?
- Should severity be generated by AI only, or should deterministic checks set severity first?
- Should the first dashboard live inside the AI panel or become a separate workspace tab?
- How much AssetLibrary catalog detail should be included before token cost becomes too high?
