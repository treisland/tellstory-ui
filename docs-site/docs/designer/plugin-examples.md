# Plugin Examples

TellStory includes a lightweight Designer plugin API for project-specific widgets and playback hooks. The core app keeps this API available, but game-specific sample widgets are not loaded by default.

## Why Examples Are Optional

The Designer should feel useful for many story formats: visual novels, training simulations, branching fiction, demos, and prototypes. Widgets such as a stats HUD, phone inbox, or social feed can be great for a specific game, but they should not make every TellStory project feel like it belongs to that game.

The optional examples live in:

```text
plugins/examples/
```

Current examples:

| Plugin | Widget | Use case |
|--------|--------|----------|
| `stats-hud.js` | Stats HUD | Variable-driven character or player status display |
| `phone-inbox.js` | Phone Inbox | Phone-message style interactive scenes |
| `screecher-feed.js` | Social Feed | In-world social posts or feed reactions |

## Using An Example Plugin

To try an example in a local project, add a script tag for the file before the app initializes:

```html
<script src="plugins/examples/stats-hud.js?v=1"></script>
```

After loading, the widget appears in the Designer's plugin widget category and can be placed like other widgets.

## Export Notes

Designed HTML export includes export renderer code from plugins that are registered in the app at export time. If an older scene contains one of the optional sample widgets but the plugin is not loaded, export readiness warns you before download.

## Product Guidance

Keep the default Designer focused on reusable story-game building blocks:

- narration, choices, sprites, images, shapes, zones, media, and variables
- visual novel presets and scene layouts
- project-specific widgets as optional extensions

Use plugins when a game needs its own interface language, and promote mature patterns into core widgets only when they help many story types.
