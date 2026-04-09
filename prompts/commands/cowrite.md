Continue the story from scene "{{knotName}}". Write the next scene.

Current scene:
```ink
{{knotSource}}
```
{{#if existingNote}}{{existingNote}}{{/if}}

IMPORTANT: Return TWO things in a single ```ink code block:
1. The UPDATED version of "{{knotName}}" with a new choice or divert added that connects to your new scene.
2. The NEW scene with narrative prose.

Rules:
- Keep ALL existing content in "{{knotName}}" — only add the new choice/divert.
- The new scene needs === header, # TYPE tag, and narrative prose.
- End the new scene with -> END (the author will add choices later).
- Do NOT add choices to the new scene — just write the narrative and end with -> END.
- Use snake_case name that describes the scene.{{#if typeHint}}{{typeHint}}{{/if}}
- Match the tone and style of the existing story.
- Return ONLY the ```ink code block with both knots.
