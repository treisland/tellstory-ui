Continue the story from scene "{{knotName}}". Write ONE new scene.

Current scene:
```ink
{{knotSource}}
```
{{#if existingNote}}{{existingNote}}{{/if}}

IMPORTANT: Return TWO things in a single ```ink code block:
1. The UPDATED version of "{{knotName}}" with a new choice or divert added that connects to your new scene.
2. Exactly ONE new scene with narrative prose.

CRITICAL RULES — read carefully:
- Keep ALL existing content in "{{knotName}}" — only add the new choice/divert.
- The new scene needs === header, # TYPE tag, and narrative prose.
- The new scene MUST end with -> END on its own line. Nothing after it.
- Do NOT add choices (* or +) to the new scene. No choices at all. Just prose and -> END.
- Do NOT create diverts to scenes that don't exist. Every -> target must either be an existing scene or END.
- Only output TWO knots total: the updated "{{knotName}}" and ONE new knot.
- Use snake_case name that describes the scene.{{#if typeHint}}{{typeHint}}{{/if}}
- Match the tone and style of the existing story.
- Return ONLY the ```ink code block.
