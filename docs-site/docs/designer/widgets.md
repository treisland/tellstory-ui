# Widgets

Widgets are the visual elements you place on the canvas to build your scenes. Each widget type serves a specific purpose.

## Core Widgets

### Narration

Displays the story text from your knot's paragraphs. Automatically binds to the knot's content.

- **Paragraph Range** — Control which paragraphs appear (e.g., paragraphs 1-3 in one widget, 4+ in another)
- **Scroll** — Enable scrolling for long text
- Respects scene typography settings

### Choices

Renders the interactive choices for the current knot. Readers click these to navigate the story.

- **Layout** — Vertical list, horizontal row, or grid
- **Style** — Customize button appearance
- Respects scene typography settings

### Sprite

Character images positioned on the canvas. Ideal for visual novel-style dialogue scenes.

- **Asset** — Reference to an imported image (`#asset:id`)
- **Flip** — Mirror the sprite horizontally
- **Fit** — How the image scales within the widget bounds

### Image

General-purpose image widget for backgrounds, illustrations, or decorative elements.

- **Asset** — Image reference
- **Fit** — `cover`, `contain`, `fill`, or `none`
- **Border Radius** — Round the corners

### Frame

A decorative container that can hold an image. Used by Comic and Visual style presets for panel layouts.

- **Asset** — Optional image to display inside the frame
- **Border** — Frame border styling
- Does not display text overlay by default

### Zone

A layout container that arranges child widgets using flexbox or grid.

- **Direction** — Row or column
- **Gap** — Spacing between children
- **Alignment** — How children are positioned

See [Zones & Layouts](zones.md) for details.

## Widget Properties

All widgets share common properties:

### Position & Size

| Property | Description |
|----------|-------------|
| **X / Y** | Position as percentage of canvas (0-100%) |
| **W / H** | Width and height as percentage of canvas |
| **Z-Index** | Stacking order (higher = on top) |

### Style Properties

| Property | Description |
|----------|-------------|
| **Background** | Color or transparent |
| **Opacity** | 0 (invisible) to 1 (fully visible) |
| **Border** | Width, style, color, radius |
| **Padding** | Inner spacing |
| **Font Family** | Override scene typography |
| **Font Size** | Override scene typography |
| **Color** | Text color override |
| **Text Align** | Left, center, right, justify |
| **Overflow** | Visible, hidden, scroll |

## Adding Widgets

1. Switch to **Edit** mode in the designer
2. Use the **Add Widget** menu in the panel
3. Select a widget type
4. The widget appears on the canvas — drag to position, resize handles to scale

## Widget Binding

Some widgets automatically bind to story content:

- **Narration** binds to knot paragraphs
- **Choices** binds to knot choices
- **Sprite** can bind to character tags

Binding means the widget's content updates automatically when you edit the underlying story text.

## Optional Plugin Widgets

TellStory supports project-specific Designer plugins, but game-specific sample widgets are not loaded by default. See [Plugin Examples](plugin-examples.md) for the optional Stats HUD, Phone Inbox, and Social Feed examples.
