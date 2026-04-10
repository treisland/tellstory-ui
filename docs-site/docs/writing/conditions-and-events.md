# Conditions & Events

Variables and conditions let your story remember choices and react to them, creating truly branching narratives.

## Variables

Declare variables at the top of your Ink source:

```ink
VAR has_key = false
VAR gold = 10
VAR player_name = "Traveler"
```

### Variable Types

| Type | Example | Use Case |
|------|---------|----------|
| **Boolean** | `VAR found_clue = false` | Tracking yes/no states |
| **Integer** | `VAR health = 100` | Numeric counters |
| **String** | `VAR weapon = "sword"` | Named states |

## Modifying Variables

Change variable values within your story:

```ink
=== find_key ===
You find a rusty key under the mat.
~ has_key = true
-> front_door
```

The `~` prefix marks a line as logic (not displayed text).

### Math Operations

```ink
~ gold = gold + 50
~ health = health - 10
```

## Conditional Content

Show different text based on variable state:

```ink
=== front_door ===
You stand before the locked door.

{has_key:
    You try the key. It fits! The door swings open.
    -> inside
- else:
    The door is locked. You need a key.
    -> search_area
}
```

## Conditional Choices

Hide or show choices based on conditions:

```ink
=== shop ===
The merchant awaits.

* {gold >= 50} [Buy the amulet (50 gold)]
    ~ gold = gold - 50
    -> got_amulet
* {has_key} [Show the key]
    -> key_dialog
* [Leave] -> town
```

Choices with conditions only appear when the condition is true.

## Gate Knots

Gates are knots that check conditions and route the reader accordingly:

```ink
=== check_inventory ===
# TYPE: gate

{has_key and gold >= 20:
    -> final_door
- else:
    -> keep_searching
}
```

!!! tip
    Use `# TYPE: gate` to mark these knots. TellStory will color them differently in the graph and can auto-detect gate patterns.

## Story Events

TellStory's event system lets you define channel-based story events that trigger based on story state:

```ink
=== event_trigger ===
# EVENT: discovery
# EVENT_CHANNEL: main_quest
You've uncovered the truth about the ancient artifact.
```

Events provide a way to track story milestones and trigger cross-cutting story logic.
