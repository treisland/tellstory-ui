# Characters

Characters bring your story to life. TellStory tracks characters across your story and provides tools for managing dialogue and character metadata.

## Defining Characters

Tag a knot with a character name to mark it as dialogue:

```ink
=== meet_elena ===
# TYPE: dialogue
# CHARACTER: Elena

"Welcome, traveler. I've been expecting you."

* ["How did you know I was coming?"] -> elena_explain
* ["Who are you?"] -> elena_intro
```

The `# CHARACTER:` tag tells TellStory this knot is a conversation with Elena.

## Character Tags

Characters can carry additional metadata:

```ink
=== elena_intro ===
# CHARACTER: Elena
# DISPLAY_NAME: Elena the Sage
```

| Tag | Purpose |
|-----|---------|
| `# CHARACTER:` | Character's internal name (used for tracking) |
| `# DISPLAY_NAME:` | How the name appears in the UI and playback |

## Characters Panel

The Characters panel (accessible from the editor sidebar) shows:

- **All characters** found across your story
- **Knot count** — How many knots each character appears in
- **Quick navigation** — Click a character to see their knots

## Characters in the Designer

When designing scenes for dialogue knots, you can use **sprite widgets** to place character images on the canvas. The designer knows which character the knot belongs to, making it easy to set up visual dialogue scenes.

See [Widgets](../designer/widgets.md) for details on sprite placement.

## Writing Good Dialogue

!!! tip "Dialogue Tips"
    - Give each character a distinct voice and speech pattern
    - Use the `# CHARACTER:` tag consistently — spell names the same way every time
    - Separate long conversations into multiple knots connected by choices
    - Use `# TYPE: dialogue` to help TellStory classify the knot correctly
