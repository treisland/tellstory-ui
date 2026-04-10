# Game Mode

Game Mode plays your story with full designed scenes — backgrounds, character sprites, animations, and styled widgets. This is how your audience will experience the story when exported as an HTML game.

## Starting Playback

1. Click **Playback** in the designer panel
2. Select **Game** mode

## How It Works

Game Mode renders each knot using its designed scene:

1. The scene's **background** loads (color or image)
2. **Background layers** render (if any)
3. **Widgets** appear in z-index order — narration, sprites, images, frames, choices
4. **Director steps** animate (if configured)
5. **Choices** become clickable — selecting one navigates to the target knot

### Knot Navigation

Game Mode uses the story's parsed data (not the Ink runtime path) to determine which knot to display next. When a choice is selected, it looks up the target knot from the parser's knot graph.

### Chapter Title Cards

When playback crosses a chapter boundary, a **title card** is shown with the chapter name before the next scene renders.

## Scenes Without Designs

If a knot doesn't have a designed scene, Game Mode falls back to a **text-only renderer** — similar to Story Mode but styled to match the overall theme.

## Testing Your Game

Use Game Mode to:

- Verify visual layouts look correct in sequence
- Test director animations and timing
- Check that assets (images, sprites) load properly
- Confirm choices navigate to the right scenes
- See chapter transitions

!!! tip
    Game Mode closely mirrors the **HTML Game Export**. If something looks right in Game Mode, it will look right in the exported file.

## Keyboard Controls

| Key | Action |
|-----|--------|
| **Space** | Advance (if no choices) |
| **Escape** | Exit playback |

## Troubleshooting

**Scene not showing designed layout?**
: Make sure the knot has a scene in the designer. Check that the scene has widgets — an empty scene falls back to text mode.

**Assets not loading?**
: Verify images are imported in the Asset Manager and referenced with `#asset:id` format. See [Importing Assets](../assets/importing.md).

**Wrong scene appearing?**
: Chapter knots automatically divert to their first content knot. The scene for the content knot is what displays, not the chapter knot's scene.
