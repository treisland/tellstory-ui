# Presentation Schema Draft

This page defines the first draft of TellStory's **portable presentation schema**.

The goal is to describe a scene in a way that is:

- independent of the current DOM-based designer
- reusable across templates and style skins
- portable to future runtimes and engines
- backwards-compatible with existing scenes through adapters

## Design goals

The schema should separate a scene into five concerns:

1. **Layout** — where things go
2. **Style** — how they look
3. **Motion** — how they enter and animate
4. **Interaction** — how the player acts with them
5. **Export metadata** — what the scene can target

## Top-level object

A presentation scene is a JSON object with these top-level fields:

- `schemaVersion` — schema format version, for example `1`
- `id` — stable scene/template identifier
- `name` — human-readable name
- `archetype` — `visual-novel`, `chat`, `comic`, `rpg-dialogue`, `point-and-click`, `cinematic`, etc.
- `description` — optional summary
- `layout` — scene structure and slots
- `style` — theme tokens and visual defaults
- `motion` — timing and animation cues
- `interaction` — choice, hotspot, and input behavior
- `assets` — bindable asset slots
- `export` — runtime and engine compatibility hints

## Recommended field groups

### 1) Layout

The layout section describes the geometry of the scene.

Recommended fields:

- `canvas`
  - `width`
  - `height`
  - `aspectRatio`
- `slots`
  - `id`
  - `role`
  - `x`, `y`, `w`, `h` or anchor-based placement
  - `z`
  - `parallax`
  - `responsiveRules`
- `safeAreas`
  - top / bottom / left / right margins for UI on different devices

Typical slot roles:

- `background`
- `midground`
- `character-left`
- `character-right`
- `dialogue`
- `choices`
- `overlay`
- `hotspots`
- `fx`

### 2) Style

The style section stores reusable visual tokens.

Recommended fields:

- `theme`
  - `name`
  - `variant`
- `tokens`
  - `fontBody`
  - `fontTitle`
  - `fontMono`
  - `primaryColor`
  - `accentColor`
  - `dialogueBackground`
  - `choiceBackground`
  - `borderRadius`
  - `shadow`
  - `blur`
- `effects`
  - `glassmorphism`
  - `grain`
  - `vignette`
  - `lighting`

### 3) Motion

The motion section describes how the scene behaves over time.

Recommended fields:

- `enter`
  - array of named cues such as `fade-in`, `slide-up`, `slow-zoom`
- `idle`
  - looping subtle motion such as `drift`, `breathing-light`
- `choiceReveal`
  - how choices appear when the scene is ready
- `transitions`
  - exit behavior or branch-specific transition cues
- `camera`
  - `pan`, `zoom`, `shake`, `tilt`, `depth`

Motion should be declarative, not hardcoded to one renderer.

### 4) Interaction

The interaction section describes how the player engages with the scene.

Recommended fields:

- `mode`
  - `visual-novel`
  - `chat`
  - `exploration`
  - `hotspot`
  - `rpg-dialogue`
- `choiceStyle`
  - `list`, `card`, `bubble`, `panel`
- `hotspots`
  - hover state, click state, labels, target binding
- `input`
  - keyboard support
  - controller support
  - tap/click support
- `reducedMotion`
  - alternate behavior for accessibility

### 5) Assets

The assets section binds presentation slots to content.

Recommended fields:

- `role` — what the asset is used for
- `assetRef` — asset identifier or content-addressed ref
- `required` — whether the slot must be filled
- `fallback` — what to show if missing
- `moodVariants` — optional alternate assets by mood/state

Typical asset roles:

- `background`
- `character-primary`
- `character-secondary`
- `ui-frame`
- `prop`
- `effect`
- `audio-ambient`
- `audio-stinger`

### 6) Export metadata

The export section tells the system where the scene can run.

Recommended fields:

- `targets`
  - `web`
  - `web-3d`
  - `unity`
  - future engine targets
- `requiredCapabilities`
  - `parallax`
  - `camera-motion`
  - `timeline`
  - `asset-streaming`
- `unsupportedBehavior`
  - `warn`
  - `downgrade`
  - `drop`
- `engineHints`
  - runtime-specific notes for exporters

## Example schema object

```json
{
  "schemaVersion": 1,
  "id": "cinematic-vn-noir",
  "name": "Cinematic VN — Noir",
  "archetype": "visual-novel",
  "description": "A cinematic visual novel scene with layered backgrounds and slow camera motion.",
  "layout": {
    "canvas": { "width": 1280, "height": 720, "aspectRatio": "16:9" },
    "slots": [
      { "id": "bg", "role": "background", "x": 0, "y": 0, "w": 100, "h": 100, "z": 0, "parallax": 0.1 },
      { "id": "charL", "role": "character-left", "x": 6, "y": 12, "w": 22, "h": 62, "z": 20, "parallax": 0.6 },
      { "id": "dialogue", "role": "dialogue", "x": 6, "y": 72, "w": 88, "h": 20, "z": 100, "parallax": 1.0 },
      { "id": "choices", "role": "choices", "x": 58, "y": 48, "w": 36, "h": 20, "z": 110, "parallax": 1.0 }
    ],
    "safeAreas": { "top": 2, "bottom": 4, "left": 4, "right": 4 }
  },
  "style": {
    "theme": { "name": "noir-glass", "variant": "dark" },
    "tokens": {
      "fontBody": "Inter",
      "fontTitle": "Cinzel",
      "primaryColor": "#d8e2ff",
      "accentColor": "#7aa2ff",
      "dialogueBackground": "rgba(10, 10, 20, 0.72)",
      "choiceBackground": "rgba(25, 31, 52, 0.88)",
      "borderRadius": 12,
      "shadow": "0 8px 24px rgba(0, 0, 0, 0.35)",
      "blur": "12px"
    },
    "effects": ["glassmorphism", "vignette", "subtle-grain"]
  },
  "motion": {
    "enter": ["fade-in", "slow-zoom"],
    "idle": ["drift", "breathing-light"],
    "choiceReveal": ["slide-up", "stagger"],
    "camera": { "pan": [0, 20], "zoom": 1.04, "tilt": 0, "depth": "layered" }
  },
  "interaction": {
    "mode": "visual-novel",
    "choiceStyle": "card",
    "input": ["click", "keyboard", "touch"],
    "reducedMotion": { "enter": ["fade-in"], "idle": [] }
  },
  "assets": [
    { "role": "background", "assetRef": "#asset:bg_street_night", "required": true, "fallback": null },
    { "role": "character-primary", "assetRef": "#asset:hero_noir", "required": false, "fallback": null },
    { "role": "ui-frame", "assetRef": null, "required": false, "fallback": null }
  ],
  "export": {
    "targets": ["web", "web-3d", "unity"],
    "requiredCapabilities": ["parallax", "camera-motion"],
    "unsupportedBehavior": "downgrade",
    "engineHints": {
      "unity": { "uiSystem": "overlay", "useCanvas": true },
      "web-3d": { "renderer": "css3d-or-webgl" }
    }
  }
}
```

## Validation rules for v1

A schema object is valid only if:

- `schemaVersion` exists and is supported
- `id`, `name`, and `archetype` are present
- `layout.canvas` exists
- at least one usable slot exists for the scene type
- all required assets for required slots are available or have valid fallbacks
- motion cues are supported by the selected runtime or have downgrade behavior
- export targets are explicitly declared or default to `web`

## Legacy mapping

Current designer concepts should map into the new schema as follows:

- **scene canvas** → `layout.canvas`
- **widget positions** → `layout.slots`
- **widget styles** → `style.tokens`
- **director steps** → `motion`
- **bindings** → `assets` + `interaction`
- **style preset** → `style.theme` + default tokens
- **scene typography** → `style.tokens.fontBody` / `fontTitle`
- **scene override layer** → schema overrides stored separately from the base template

## Open decisions

This draft intentionally leaves a few things flexible:

- whether `slots` should be anchor-based only, or allow freeform coordinates too
- whether motion should be nested by trigger or stored as flat named cues
- whether export bundles should embed assets or reference them externally
- how much engine-specific metadata belongs in `engineHints`

## Next step

Once this draft is accepted, the next phase is to implement:

1. schema constants
2. validation helpers
3. legacy adapter
4. migration rules
