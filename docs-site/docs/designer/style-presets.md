# Style Presets

Style presets control the overall visual appearance of your scenes. They define default colors, fonts, widget styles, and layout approaches.

## Available Presets

TellStory includes 12 built-in style presets:

| Preset | Description |
|--------|-------------|
| **Default** | Clean, minimal dark theme |
| **Cinematic** | Widescreen film aesthetic with letterboxing |
| **Comic** | Panel-based layouts with bold borders |
| **Visual Novel** | Character sprites with dialogue boxes |
| **Storybook** | Warm, illustrated book feel |
| **Minimalist** | Ultra-clean with lots of white space |
| **Retro** | Pixel-art inspired, nostalgic palette |
| **Horror** | Dark, moody atmosphere |
| **Fantasy** | Rich, ornate styling |
| **Sci-Fi** | Futuristic UI elements |
| **Noir** | High-contrast black and white |
| **Watercolor** | Soft, painted aesthetic |

## How Presets Work

When you select a style preset, it affects:

1. **Widget styles** — Default fonts, colors, borders, and backgrounds for each widget type
2. **Scene backgrounds** — Default canvas background color/image
3. **Layout approach** — How auto-generated scenes arrange widgets
4. **Theme colors** — Accent and secondary colors used throughout

!!! note
    Presets set defaults for newly generated scenes. They don't retroactively change scenes you've already customized. To apply a preset to existing scenes, regenerate the scene or use Paste to All Scenes.

## Per-Project Style Rules

Beyond the built-in presets, you can define per-project style rules:

- **Location-to-background mapping** — Automatically assign backgrounds based on `# LOCATION:` tags
- **Theme colors** — Custom accent colors for your project
- **Comic layouts** — Panel grid configurations
- **Frame layouts** — Frame arrangement patterns

## Preset + Typography

Style presets bake specific font properties into widget styles. If you set **scene typography** (see [Scenes](scenes.md)), the scene-level settings take priority over preset defaults for text-bearing widgets (narration, choices, textbox, speech bubble).

Priority order (highest to lowest):

1. Explicit widget-level style overrides
2. Scene typography settings
3. Style preset defaults

## Applying a Preset

1. Open the Designer panel
2. Select a style preset from the dropdown
3. New or regenerated scenes will use the preset's styling

To change all existing scenes, copy a layout from a scene using the desired preset, then use **Paste to All Scenes**.
