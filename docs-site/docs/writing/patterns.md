# Story Patterns

TellStory includes built-in story patterns — common structural templates that help you organize branching narratives.

## Available Patterns

### Linear

A straightforward sequence of scenes:

```mermaid
graph LR
    A[Scene 1] --> B[Scene 2] --> C[Scene 3] --> D[Ending]
```

Best for: Tutorials, cutscenes, guided introductions.

### Simple Branch

A single decision point with diverging paths:

```mermaid
graph TD
    A[Setup] --> B{Decision}
    B --> C[Path A]
    B --> D[Path B]
    C --> E[Ending A]
    D --> F[Ending B]
```

Best for: Short stories, moral dilemmas, learning basic branching.

### Hub & Spoke

A central location with explorable areas that return to the hub:

```mermaid
graph TD
    H[Hub] --> A[Area 1]
    H --> B[Area 2]
    H --> C[Area 3]
    A --> H
    B --> H
    C --> H
    H --> E[Exit]
```

Best for: Exploration, investigation, RPG towns, point-and-click adventures.

### Three Act Structure

Classic narrative arc with setup, confrontation, and resolution:

```mermaid
graph TD
    A1[Act 1: Setup] --> A2[Act 2: Confrontation]
    A2 --> A3[Act 3: Resolution]
    A1 --> |choices| A1a[Branch]
    A2 --> |choices| A2a[Branch]
    A1a --> A2
    A2a --> A3
```

Best for: Full-length stories, traditional narrative structure.

### Mystery / Investigation

Gather clues from multiple sources, then reach a conclusion:

```mermaid
graph TD
    S[Crime Scene] --> C1[Clue 1]
    S --> C2[Clue 2]
    S --> C3[Clue 3]
    C1 --> S
    C2 --> S
    C3 --> S
    S --> |enough clues| A[Accusation]
    A --> E1[Correct]
    A --> E2[Wrong]
```

Best for: Detective stories, puzzle adventures, research narratives.

## Using Patterns

When creating a new story, select a pattern from the **New Story** template grid. The pattern creates starter knots with the appropriate structure and types already set up.

You can also apply pattern thinking to sections of an existing story — for example, inserting a hub-and-spoke section for an explorable location within a larger three-act structure.

## Tips

- **Mix patterns** — A three-act story might use hub-and-spoke in Act 2
- **Gate knots** control flow — Use gates to check if the reader has gathered enough clues before allowing progress
- **Chapters organize acts** — Use chapter knots to mark structural boundaries
