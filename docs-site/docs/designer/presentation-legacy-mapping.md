# Legacy Designer Mapping

This page maps the current TellStory designer concepts to the new presentation schema.

The purpose is to keep old projects working while the new system is introduced.

## Mapping overview

### Current scene concepts → new schema concepts

- **Scene canvas** → `layout.canvas`
- **Widget positions** → `layout.slots`
- **Widget visual styling** → `style.tokens` and `style.effects`
- **Scene typography** → `style.tokens.fontBody`, `fontTitle`, and related text tokens
- **Director steps** → `motion`
- **Widget bindings** → `assets` and `interaction`
- **Style presets** → `style.theme` plus default token sets
- **Scene override layer** → schema overrides stored separately from the base template

### Current widget types → likely slot roles

- **Narration** → `dialogue` or `narration`
- **Choices** → `choices`
- **Sprite** → `character-left`, `character-right`, or a named character slot
- **Image** → `background`, `midground`, `overlay`, or `prop`
- **Frame** → `ui-frame` or `panel`
- **Zone** → layout container slot / sublayout group

### Current built-in templates → archetypes

- **Visual Novel** → `visual-novel`
- **Comic Panels** → `comic`
- **Point & Click** → `point-and-click`
- **Phone / Chat** → `chat`
- **RPG Dialogue** → `rpg-dialogue`
- **Blank Canvas** → `blank` or `custom`

### Current style presets → style skins

- **Cinematic** → `cinematic`
- **Comic** → `comic-book`
- **Visual Novel** → `visual-novel`
- **Storybook** → `storybook`
- **Minimalist** → `minimal`
- **Retro** → `retro`
- **Horror** → `horror`
- **Fantasy** → `fantasy`
- **Sci-Fi** → `sci-fi`
- **Noir** → `noir`
- **Watercolor** → `watercolor`

## Director mapping

The current director system already describes time-based behavior, so it should map cleanly into the new motion layer.

Suggested mapping:

- `enter` triggers → `motion.enter`
- `auto` delayed steps → `motion.choiceReveal` or named timeline cues
- `show` / `hide` actions → presentation visibility cues
- `typewriter` → a text-reveal motion cue
- `transition` values → scene transition presets

## Migration behavior

When loading a legacy scene:

1. read the old scene file
2. translate it into the presentation schema
3. keep a legacy override record if needed
4. validate the adapted scene against the new rules
5. render the adapted scene through the new runtime path

## Compatibility principles

- **Do not break existing projects**
- **Do not require creators to migrate immediately**
- **Prefer downgrade or warn over hard-fail**
- **Preserve manual edits wherever possible**

## What still needs design work

The main unresolved mapping decisions are:

- how to map arbitrary freeform widget stacks into reusable slot groups
- how to represent deeply customized scenes that do not fit a standard archetype
- how to preserve old scene-level styling overrides when the new system uses tokens
- how to represent legacy director timing in a more generic motion timeline

## Next step

After the mapping is accepted, the implementation work can focus on:

- schema constants
- adapter code
- validation helpers
- migration tooling
