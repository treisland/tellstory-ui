# Quick Start

Get your first interactive story running in under 5 minutes.

## Opening TellStory

TellStory runs entirely in your browser — no installation needed. Open the app and you'll see the **New Story** screen with template options.

### Choose a Starting Point

| Template | Best For |
|----------|----------|
| **Empty** | Starting from scratch |
| **Simple Branch** | Learning basic choices |
| **Three Act** | Traditional story structure |
| **Hub & Spoke** | Exploration-based stories |
| **Mystery** | Investigation with clues |
| **Character Driven** | Dialogue-heavy narratives |

Select a template or choose **Empty** to start fresh.

## The Editor Interface

Once your story loads, you'll see three main areas:

1. **Knot List** (left sidebar) — All your story's knots listed by name
2. **Text Editor** (center) — Where you write your story content
3. **Story Graph** (toggleable) — Visual map of how knots connect

## Writing Your First Knot

Every story is made up of **knots** — individual passages or sections of content. In the Designer, each knot becomes a visual **scene** that you can design with images, layouts, and effects. Here's the simplest possible story:

```ink
=== start ===
You wake up in a dark room. A door stands before you.

* [Open the door] -> hallway
* [Stay put] -> wait

=== hallway ===
The hallway stretches into darkness.
-> END

=== wait ===
You sit in silence. Nothing happens.
-> END
```

### Key Syntax

| Syntax | Meaning |
|--------|---------|
| `=== name ===` | Creates a new knot (scene) |
| `* [Text]` | A once-only choice the reader can pick |
| `+ [Text]` | A sticky choice (can be picked again) |
| `-> knot_name` | A divert — sends the reader to another knot |
| `-> END` | Ends the story |

## Previewing Your Story

Click the **Preview** button in the toolbar to play through your story. You'll see your text and choices rendered as a reader would experience them.

## Adding Knot Types

TellStory supports 15 different knot types that help organize your story. You can tag any knot with a type:

```ink
=== mysterious_stranger ===
# TYPE: dialogue
# CHARACTER: Stranger

"Who are you?" they ask, eyes narrowing.
```

Common types include `plot`, `dialogue`, `decision`, `gate`, `hub`, and `chapter`. See [Knots & Choices](../writing/knots-and-choices.md) for the full list.

## Next Steps

- **[Interface Overview](interface-overview.md)** — Learn the full editor layout
- **[Knots & Choices](../writing/knots-and-choices.md)** — Deep dive into story structure
- **[Scene Designer](../designer/scenes.md)** — Add visuals to your scenes
