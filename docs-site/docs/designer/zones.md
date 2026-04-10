# Zones & Layouts

Zones are container widgets that use flexbox or grid to arrange child widgets. They provide responsive, structured layouts without manual positioning.

## Creating Zones

Add a zone widget to the canvas, then drag other widgets into it. Child widgets are automatically arranged according to the zone's layout rules.

## Zone Properties

| Property | Description |
|----------|-------------|
| **Direction** | `row` (horizontal) or `column` (vertical) |
| **Gap** | Spacing between children (px) |
| **Align Items** | Cross-axis alignment: start, center, end, stretch |
| **Justify Content** | Main-axis distribution: start, center, end, space-between, space-around |
| **Wrap** | Whether children wrap to new lines |

## Layout Presets

The zone system includes quick-access size presets:

| Preset | Coverage |
|--------|----------|
| **Full** | Entire canvas (0, 0, 100, 100) |
| **Top** | Top half (0, 0, 100, 50) |
| **Bottom** | Bottom half (0, 50, 100, 50) |
| **Left** | Left half (0, 0, 50, 100) |
| **Right** | Right half (50, 0, 50, 100) |
| **Center** | Centered region |

## Smart Redistribution

When you change a zone's layout, TellStory automatically redistributes child widgets to fit the new arrangement. For example, switching from a 2-column to 3-column layout will re-flow children accordingly.

## Zone vs. Manual Positioning

| Approach | Best For |
|----------|----------|
| **Zones** | Consistent layouts, responsive sizing, quick composition |
| **Manual** | Precise pixel-level control, overlapping elements, artistic layouts |

You can mix both — place some widgets manually on the canvas while using zones for structured sections.

## Tips

- Use a full-canvas zone with `column` direction for a simple top-to-bottom layout
- Nest zones for complex layouts (e.g., a row zone inside a column zone)
- Zones work well with the **Copy/Paste Layout** feature to standardize scene layouts
