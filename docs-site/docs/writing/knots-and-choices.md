# Knots & Choices

Knots are the building blocks of every TellStory story. Each knot is a scene, passage, or decision point that your reader can visit.

## Creating Knots

A knot is declared with triple equals signs:

```ink
=== my_knot_name ===
This is the content of the knot.
```

!!! tip
    Knot names must be unique and use underscores instead of spaces. Keep them descriptive: `forest_clearing` is better than `scene3`.

## Choices

Choices let readers decide where the story goes. There are two types:

=== "Once-Only Choices"

    ```ink
    === tavern ===
    The barkeep eyes you expectantly.

    * [Order ale] You slide a coin across the bar. -> drink_ale
    * [Ask about rumors] "Heard anything interesting?" -> tavern_rumors
    * [Leave] You step back into the rain. -> town_square
    ```

    Once-only choices (`*`) disappear after being selected. If the reader returns to this knot, picked choices won't appear again.

=== "Sticky Choices"

    ```ink
    === shop ===
    The merchant displays their wares.

    + [Browse weapons] -> shop_weapons
    + [Browse potions] -> shop_potions
    + [Leave shop] -> town_square
    ```

    Sticky choices (`+`) remain available every time the reader visits the knot. Use these for menus, hubs, or repeatable actions.

## Choice Text

Choices support display text that differs from what appears in the story flow:

```ink
* [Open the door]The door creaks open, revealing a dusty chamber.
```

- **`[Open the door]`** — What the reader sees as a clickable choice
- **The door creaks open...** — What appears in the story after they click

## Diverts

Diverts send the reader from one knot to another:

```ink
=== intro ===
The adventure begins.
-> forest_path
```

A divert (`->`) immediately moves to the target knot. Use `-> END` to end the story.

## Knot Types

TellStory recognizes 15 knot types, each serving a different narrative purpose. Tag a knot with its type:

```ink
=== crossroads ===
# TYPE: hub
Three paths diverge before you.
```

| Type | Purpose | Color |
|------|---------|-------|
| **plot** | Main story progression | Blue |
| **dialogue** | Character conversations | Green |
| **decision** | Player-facing choices | Orange |
| **action** | Combat, chases, physical events | Red |
| **exploration** | World discovery, investigation | Teal |
| **hub** | Central navigation point | Purple |
| **gate** | Conditional passage (requires variable checks) | Yellow |
| **lore** | World-building, backstory | Brown |
| **puzzle** | Riddles, logic challenges | Pink |
| **cutscene** | Non-interactive story moments | Cyan |
| **chapter** | Structural grouping container | Gold |
| **start** | Story entry point | White |
| **ending** | Story conclusion | Gray |
| **random** | Random outcome selection | Magenta |
| **system** | Internal logic, variable management | Dark gray |

!!! note "Automatic Classification"
    If you don't set a type, TellStory will try to classify knots automatically based on their content, tags, and naming patterns. You can always override this with an explicit `# TYPE:` tag.

## Gathering Points

A gather (`-`) collects all choice branches back to a single point:

```ink
=== interrogation ===
"Where were you last night?" the detective asks.

* [Tell the truth] "I was at the library."
* [Lie] "I was home all evening."

- The detective scribbles in their notebook.
"Interesting," they mutter.
```

Both choices flow into the gather, and the story continues from "The detective scribbles..."

## Nesting Choices

Choices can be nested for multi-level decisions:

```ink
=== merchant ===
"What can I do for you?" asks the merchant.

* [Buy something]
    "What interests you?"
    * * [A sword] -> buy_sword
    * * [A shield] -> buy_shield
* [Just looking] "Take your time."
    -> merchant
```

Each level of nesting adds another `*` or `+`.
