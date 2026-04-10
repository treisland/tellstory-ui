# AI Commands

The AI assistant provides several commands to help you write, edit, and develop your interactive stories.

## Using the AI Panel

1. Open the **AI Assistant** panel from the toolbar
2. Select a command from the dropdown or type a freeform message
3. The AI processes your request using context from your story
4. Results appear in the panel — apply suggested changes with one click

## Available Commands

The AI assistant understands your story's structure and can:

### Writing Assistance

- **Continue** — Generate the next part of your story from the current knot
- **Expand** — Add more detail to existing text
- **Rewrite** — Rephrase selected text in a different style
- **Summarize** — Create a concise summary of a knot or section

### Story Development

- **Suggest choices** — Generate choice options for the current knot
- **Create branch** — Develop a new story branch from a decision point
- **Character voice** — Write dialogue in a specific character's voice
- **World-building** — Generate lore, descriptions, or setting details

### Editing

- **Fix grammar** — Correct spelling and grammar issues
- **Tighten** — Make text more concise
- **Adjust tone** — Shift the mood (darker, lighter, more formal, etc.)

## Context Awareness

The AI automatically includes relevant context:

- **Current knot** — The text you're working on
- **Story variables** — VAR declarations and their types
- **Knot neighborhood** — Connected knots (via BFS) for narrative continuity
- **Story overview** — High-level structure and themes
- **Character info** — Known characters and their tags
- **Validation state** — Current warnings and errors

!!! info "Token Budgeting"
    The AI context system manages token budgets to fit within model limits. It prioritizes the current knot and immediate neighborhood, then adds broader context as space allows.

## Selected Text

Select text in the editor before invoking a command to target the AI's response to that specific passage. The AI will see what you've selected and tailor its output accordingly.

## Follow-Up Messages

After an initial response, you can send follow-up messages to refine the output:

- "Make it shorter"
- "Add more tension"
- "Use simpler vocabulary"
- "Try a different approach"

The AI remembers the conversation context within the current session.

## Tips

- Be specific in your requests — "Write dialogue for a suspicious tavern keeper" works better than "Write something"
- Use the story's existing characters and locations — the AI knows about them from context
- Review AI suggestions carefully before applying — it's a starting point, not a final draft
- The AI works best when your story has some existing content to build from
