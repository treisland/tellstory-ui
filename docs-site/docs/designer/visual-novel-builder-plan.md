# Visual Novel Builder Implementation Plan

TellStory already has the core ingredients for lightweight game creation: Ink story logic, scene generation, visual layouts, assets, director steps, game playback, and designed HTML export. The Visual Novel Builder work turns those pieces into a clear creator-facing workflow:

> Write the story. Tag the scene. Press Play. Export a game.

## Product Goal

Make Designer feel like a focused visual novel and lightweight story-game builder for writers, solo developers, trainers, and interactive fiction creators.

The first target is browser-first publishing through the existing designed HTML export. Unity and broader engine export should build on top of the same story tags, scene schema, and validation model later.

## Target User Outcomes

- A writer can turn an Ink story into a playable visual novel without leaving TellStory.
- A creator can add backgrounds, character portraits, music cues, and choices through simple story tags.
- A solo developer can export a self-contained web game for Itch.io or a prototype for later Unity work.
- A trainer can build a branching scenario with clear visual scenes and publish it as a web package.

## Scope

### Phase 1: Publishing Readiness Foundation

Purpose: make the existing Designer and designed export safer and more trustworthy.

Deliverables:

- Escape story text safely in Designer preview and playback.
- Add designed-export readiness validation.
- Warn about missing scenes, missing asset binaries, unsupported navigation patterns, missing choice widgets, and remote-only assets.
- Keep export possible when only warnings exist.
- Block or clearly warn when critical issues would produce a broken game.
- Document the supported subset of Designer game playback.

Acceptance criteria:

- Malicious or accidental HTML in story text renders as text.
- Designed export reports readiness issues before download.
- Existing `npm test` passes.
- Designed export remains available from the existing Export modal.

### Phase 2: Visual Novel Mode

Purpose: make the main use case obvious.

Deliverables:

- Add a "Visual Novel" builder preset surfaced prominently in Designer.
- Provide default slots: background, left sprite, right sprite, speaker name, dialogue box, choice list, music cue.
- Add "Apply Visual Novel Layout" and "Generate Visual Novel Scenes" actions.
- Add simple scene tag examples in the UI and docs.
- Provide a sample visual novel story template.

Acceptance criteria:

- A new user can create a visual novel layout in under five minutes.
- Generated scenes use backgrounds, characters, dialogue, and choices without manual widget setup.
- The layout works in Designer preview, Play > Game, and designed HTML export.

### Phase 3: Tag-Driven Scene Direction

Purpose: let writers direct scenes from Ink.

Supported tags:

```ink
# BACKGROUND: bedroom-night
# CHARACTER: Mara
# SPRITE: Mara worried left
# SPRITE: Theo neutral right
# MOOD: tense
# MUSIC: quiet-piano
# SFX: door-knock
# TRANSITION: fade
```

Deliverables:

- Parse new visual tags without breaking existing Ink tag behavior.
- Map `BACKGROUND`, `SPRITE`, `MUSIC`, and `SFX` tags to asset references.
- Add asset-slot resolution by asset name, tag, or explicit `#asset:id`.
- Add per-scene metadata inspector for visual novel tags.
- Add validation for unresolved visual tags.

Acceptance criteria:

- A story can drive visual scene changes primarily from tags.
- Missing tag targets appear in readiness validation.
- Export includes all referenced local assets.

### Phase 4: Character Pose Library

Purpose: support the visual novel expectation of expressions and poses.

Deliverables:

- Add character pose slots: default, happy, sad, angry, surprised, worried, custom.
- Allow pose-specific portrait/sprite assets.
- Resolve character sprites from `CHARACTER`, `SPRITE`, and `MOOD` tags.
- Add fallback order: exact pose -> mood -> default -> generated placeholder.

Acceptance criteria:

- Character sprite changes can be authored through tags.
- Missing poses degrade gracefully.
- Pose usage appears in asset usage tracking.

### Phase 5: Director Presets

Purpose: make scenes feel alive without manual timeline work.

Deliverables:

- Add director preset packs:
  - Fade in scene
  - Slide character from left/right
  - Typewriter dialogue
  - Show choices after text
  - Screen shake
  - Flash
  - Play sound cue
- Add per-template default motion packs.
- Add export support for the supported preset subset.

Acceptance criteria:

- Presets render consistently in Designer preview, Game mode, and designed HTML export.
- Unsupported director actions are reported by readiness validation.

### Phase 6: Player Shell

Purpose: make exported games feel like games, not raw pages.

Deliverables:

- Add exported player controls:
  - Start
  - Save
  - Load
  - Restart
  - Text speed
  - Mute
  - Fullscreen
- Store saves in browser localStorage.
- Add export metadata: title, author, version, content notes, cover image.

Acceptance criteria:

- Exported games can be played across sessions.
- Save/load is stable for standard Ink state.
- Player UI is keyboard accessible.

### Phase 7: Publishing Packages

Purpose: make distribution workflows simple.

Deliverables:

- Export presets:
  - Web/Itch.io single HTML
  - Web folder package
  - Unity handoff package
- Generate `README.txt` for exported packages.
- Add optional cover, screenshots, and store-page copy.
- Add size warnings for large embedded assets.

Acceptance criteria:

- A creator can export a playable web game and upload it to Itch.io.
- A Unity developer can consume story JSON, scene manifest, and asset manifest separately.

### Phase 8: Unity Adapter Prototype

Purpose: support the Blender + Unity creator path.

Deliverables:

- Export an Ink JSON file.
- Export a TellStory scene manifest.
- Export an asset manifest.
- Generate Unity C# adapter stubs for:
  - scene changes
  - choices
  - speaker labels
  - backgrounds
  - character poses
  - music and SFX cues

Acceptance criteria:

- Unity can load the Ink story and receive scene presentation events.
- TellStory remains the story/design source of truth.

## Technical Design

### Keep The Existing Designer Compatible

Existing scene data should keep loading. The Visual Novel Builder should be additive:

- no forced migration for current stories
- no deletion of current Designer widgets
- no replacement of existing designed HTML export
- validation before export rather than hidden export failures

### Separate Generated Base From Manual Overrides

Generated scenes should keep their original generated widget definitions separate from user overrides. Consumers can receive a merged scene, but the stored base should remain clean so "clear overrides" and regeneration behave predictably.

### Treat Story Text As Untrusted

Ink source can come from local files, AI output, or shared examples. Designer renderers should use DOM text APIs or explicit escaping for all story-authored text.

### Validate Runtime Capability

Designer game playback and designed HTML export do not support every possible Ink feature. Validation should call that out:

- conditional routing
- tunnels and stitches
- complex gathers
- dynamic diverts
- unsupported director actions
- remote-only assets

## Deployment Plan

For app changes:

1. Run `npm test`.
2. Run Playwright e2e when browser binaries are available.
3. Deploy the app with `bash deploy/deploy-to-lxc.sh`.
4. Smoke test:
   - `http://10.0.10.105/`
   - `https://tellstory-ui.lan/`
   - `https://tellstory-ui.home.lan/`

For docs changes:

1. Run `docs-site` strict MkDocs build.
2. Deploy docs with `bash deploy/deploy-docs-to-lxc.sh`.
3. Smoke test `https://docs.tellstory-ui.lan/`.

## Initial Ship Slice

This branch starts with Phase 1:

- safer Designer text rendering
- designed export readiness validation
- docs for the full Visual Novel Builder plan

