# Presentation System Roadmap

The current Scene Designer is useful, but it is still mostly a **scene layout editor**. The next system should turn TellStory into a **portable presentation platform** for story-driven games.

This roadmap describes the planned transition to a new presentation layer that can power:

- polished web games today
- parallax / cinematic / 3D-style web scenes
- future export to engines such as Unity

## Why this new system exists

The current designer mixes several concerns in one place:

- scene structure
- visual styling
- motion and director timing
- story bindings
- runtime-specific rendering assumptions

That works for the current app, but it makes future export and richer visual experiences harder. The new system separates those concerns into composable parts.

## Core concepts

The new system is built from five layers:

1. **Story logic**
   - knots, choices, conditions, variables, chapters

2. **Presentation schema**
   - layout, style skin, motion, interaction, asset slots

3. **Template archetypes**
   - visual novel, chat, comic, RPG dialogue, point-and-click, cinematic, etc.

4. **Runtime adapters**
   - web runtime now, 3D web runtime later, engine export adapters after that

5. **Asset/export pipeline**
   - portable manifests for scenes, visuals, animations, and localization

## What a template becomes

A template is no longer a fixed layout. It becomes a reusable **presentation recipe** made of:

- **Archetype** — what kind of scene this is
- **Layout** — where things are placed
- **Skin** — visual identity and theme tokens
- **Motion pack** — how the scene enters, idles, and transitions
- **Interaction pack** — how choices and hotspots behave
- **Slots** — what content can be bound where
- **Export metadata** — what runtimes can support it

## Phased rollout

### Phase 0 — Inventory and compatibility

Goal: understand the current designer/template system and preserve existing projects.

Deliverables:

- map existing templates and widgets to the new model
- document current scene generation and director behavior
- keep old projects loading unchanged

### Phase 1 — Schema foundation

Goal: define the versioned presentation schema.

Deliverables:

- canonical schema for layout, style, motion, interaction, and asset slots
- versioning and validation rules
- clear runtime capability flags
- schema draft: [Presentation Schema Draft](presentation-schema.md)
- validation rules: [Presentation Validation Rules](presentation-validation.md)

### Phase 2 — Legacy adapter

Goal: translate current scenes/templates into the new schema.

Deliverables:

- adapter from `designer-templates.js` to schema objects
- migration layer for old scenes
- compatibility mode for existing projects

### Phase 3 — Composer UX

Goal: let creators edit the new system inside the existing designer.

Deliverables:

- choose an archetype
- swap skins
- tune motion presets
- assign content to slots
- preview template variants

### Phase 4 — Web runtime

Goal: render the new system in the browser.

Deliverables:

- runtime that can consume the schema directly
- support for layered scenes, parallax, and cinematic transitions
- responsive scene presentation

### Phase 5 — 3D web presentation

Goal: add richer depth and motion for modern story games.

Deliverables:

- perspective / parallax presentation
- optional WebGL or CSS-3D rendering path
- motion presets tuned for cinematic storytelling

### Phase 6 — Export pipeline

Goal: produce portable packages for future engines.

Deliverables:

- exportable presentation manifests
- asset manifests
- localization-ready scene packages
- Unity-friendly adapter path

### Phase 7 — Engine adapters

Goal: make the format useful outside the browser.

Deliverables:

- Unity exporter prototype
- future adapters for other engines as needed

## Gaps still to solve

The main open questions are:

- how to represent 3D/perspective scenes in a portable way
- whether export bundles should be JSON-only or packaged with assets
- how much of the current designer UI should remain visible once the composer is complete
- how to negotiate runtime capability differences cleanly
- how to validate motion and interaction features across targets

## Migration rule

The current designer should **not** be deleted or replaced immediately.

It should become the compatibility and authoring layer for the new presentation system until the new runtime and export flow are stable.

## Suggested implementation order

1. Schema + validation
2. Legacy adapter
3. Composer UX
4. Web runtime
5. 3D presentation support
6. Export package format
7. Unity adapter prototype

## Status

- Current designer: still active
- New system: planned
- Migration approach: gradual, compatibility-first
