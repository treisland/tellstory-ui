# Story Mode

Story Mode provides a text-only playback experience for your interactive story. It renders your narrative text and choices in a clean, readable format.

## Starting Playback

1. Click **Playback** in the designer panel (or **Preview** in the editor toolbar)
2. Select **Story** mode

## How It Works

Story Mode uses the Ink runtime to play through your story:

- **Text** appears as formatted paragraphs
- **Choices** appear as clickable options
- Selecting a choice advances to the next knot
- The story ends when reaching `-> END`

## Features

- **Clean reading experience** — No visual clutter, just your words
- **Choice history** — See which choices you've made
- **Restart** — Return to the beginning at any time
- **Sandboxed** — Runs in an iframe, isolated from the editor

## When to Use Story Mode

Story Mode is ideal for:

- **Proofreading** — Focus on text flow without visual distractions
- **Testing logic** — Verify that conditions, variables, and gates work correctly
- **Quick iteration** — Preview changes immediately without waiting for scene rendering
- **Text-first stories** — If your story doesn't use the designer, this is the primary playback

## Story Mode vs. Game Mode

| Feature | Story Mode | Game Mode |
|---------|-----------|-----------|
| **Text** | Full paragraphs | Bound to narration widgets |
| **Visuals** | None | Backgrounds, sprites, images |
| **Animations** | None | Director steps |
| **Chapter cards** | None | Title cards at chapter boundaries |
| **Speed** | Instant | Depends on animations |

See [Game Mode](game-mode.md) for the visual playback experience.
