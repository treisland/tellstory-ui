# Chapters

Chapters are structural containers that group related knots together. They provide organization and can cascade metadata to all knots within them.

## Creating a Chapter

Tag a knot as a chapter using the `# CHAPTER:` tag:

```ink
=== act_one ===
# CHAPTER: Act One
# LOCATION: Castle
# MOOD: tense
-> throne_room

=== throne_room ===
The king sits uneasily on his throne.

=== castle_guard ===
# TYPE: dialogue
# CHARACTER: Guard
"Halt! State your business."
```

In this example, `throne_room` and `castle_guard` are children of `act_one` because the chapter knot diverts into them.

## Chapter Metadata Inheritance

Chapter knots can carry metadata tags that cascade down to their child knots:

| Tag | Purpose | Example |
|-----|---------|---------|
| `# LOCATION:` | Setting for all child scenes | `# LOCATION: Dark Forest` |
| `# BACKGROUND:` | Default background image/color | `# BACKGROUND: #asset:abc123` |
| `# MUSIC:` | Background music reference | `# MUSIC: ambient_rain` |
| `# MOOD:` | Emotional tone | `# MOOD: mysterious` |
| `# DAY:` | Time period | `# DAY: Night` |

!!! info "Inheritance Rules"
    Child knots inherit their chapter's metadata unless they define their own. A knot with its own `# LOCATION:` tag will use that instead of the chapter's location.

    Use `TSCore.getEffectiveKnotMeta()` to see the resolved metadata for any knot — this accounts for inheritance.

## Chapter Structure in the UI

Chapters affect several parts of the interface:

- **Knot List** — Knots appear grouped under their chapter heading
- **Story Graph** — Chapter boundaries are visually indicated
- **Scene Strip** — Scenes are organized by chapter
- **Playback** — Chapter title cards appear at chapter boundaries in Game Mode

## The GROUP Alias

`# GROUP:` is a backwards-compatible alias for `# CHAPTER:`:

```ink
=== part_two ===
# GROUP: Part Two
-> next_scene
```

Both tags work identically.

## Best Practices

- **Keep chapters focused** — Each chapter should represent a distinct section (an act, a location, a time period)
- **Use metadata** — Set `LOCATION`, `MOOD`, and `DAY` at the chapter level to avoid repeating them on every knot
- **Chapter knots divert** — A chapter knot typically just holds metadata and immediately diverts to its first content knot
- **Order matters** — Chapters are detected via BFS from chapter knots in source order, so the order in your Ink source determines chapter assignment
