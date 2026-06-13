# Presentation Validation Rules

This page defines how TellStory should validate presentation scenes and templates once the new schema exists.

The validator's job is to make sure a scene is:

- structurally valid
- compatible with the target runtime
- safe to export
- migratable from older scene/template formats

## Validation layers

Validation should run in layers so errors are easier to understand.

### 1) Structural validation
Checks that the schema object is well-formed.

Examples:

- `schemaVersion` exists and is supported
- `id`, `name`, and `archetype` exist
- `layout.canvas` is defined
- required arrays are arrays
- numeric values are in range

### 2) Semantic validation
Checks that the scene makes sense.

Examples:

- slot roles are recognized
- required slots have content or acceptable fallbacks
- a choice layout is compatible with the declared interaction mode
- a motion cue references a valid target

### 3) Runtime validation
Checks whether the chosen runtime can actually render the scene.

Examples:

- parallax is supported by the selected runtime
- camera motion is supported
- 3D effects are available or can be downgraded
- accessibility requirements can still be honored

### 4) Export validation
Checks whether the scene can be emitted into a target package.

Examples:

- Unity target accepts the declared feature set
- asset packaging is complete
- localization strings are present where needed
- unsupported features have a fallback path

## Suggested validation result shape

Validation should return structured results, not just pass/fail.

```json
{
  "ok": false,
  "errors": [
    {
      "code": "missing-required-slot",
      "path": "assets[0]",
      "message": "Background asset is required for this archetype."
    }
  ],
  "warnings": [
    {
      "code": "downgraded-effect",
      "path": "motion.camera",
      "message": "Camera tilt is not supported in the selected runtime; it will be ignored."
    }
  ],
  "info": [
    {
      "code": "legacy-scene",
      "message": "Scene was migrated from the legacy designer schema."
    }
  ]
}
```

## Recommended error categories

### Structural
- missing required field
- invalid type
- unsupported schema version
- malformed coordinate data

### Compatibility
- unsupported runtime capability
- unsupported export target
- missing engine hint
- feature requires a renderer not selected

### Content
- missing asset reference
- broken binding
- empty required slot
- conflicting layout rules

### Accessibility
- reduced-motion fallback missing
- insufficient contrast token set
- interactive control not keyboard reachable

## Runtime capability flags

Each runtime should advertise the features it supports.

Suggested flags:

- `layout.freeform`
- `layout.zones`
- `motion.fade`
- `motion.slide`
- `motion.parallax`
- `motion.camera`
- `motion.timeline`
- `effects.blur`
- `effects.glow`
- `effects.webgl`
- `interaction.hotspots`
- `interaction.choiceCards`
- `interaction.chat`
- `accessibility.reducedMotion`
- `export.assetBundle`

## Unsupported feature policy

When a scene uses a feature the runtime doesn't support, the validator should classify the result using one of these policies:

- `error` — block export or playback
- `warn` — allow it, but show a warning
- `downgrade` — replace with a simpler equivalent
- `drop` — remove the unsupported effect silently only if safe

The default policy should usually be **warn or downgrade**, not hard-fail, so creators can still preview and export most scenes.

## Validation examples

### Example: missing required background

```json
{
  "ok": false,
  "errors": [
    {
      "code": "missing-required-asset",
      "path": "assets",
      "message": "This archetype requires a background asset."
    }
  ],
  "warnings": []
}
```

### Example: unsupported 3D motion on a 2D runtime

```json
{
  "ok": true,
  "errors": [],
  "warnings": [
    {
      "code": "unsupported-capability",
      "path": "motion.camera.tilt",
      "message": "Camera tilt will be downgraded for the selected runtime."
    }
  ]
}
```

## Legacy scene handling

Older scene files should not fail validation just because they were created before the new schema.

Recommended behavior:

- try to adapt them through a legacy adapter first
- validate the adapted scene against the new schema
- mark migrated scenes with an informational note

## Next implementation steps

1. build the validation helper module
2. define runtime capability matrices
3. wire validation into scene load and export
4. add user-facing warnings in the designer UI
