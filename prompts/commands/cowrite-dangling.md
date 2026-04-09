The scene "{{knotName}}" has choices pointing to scene(s) that don't exist yet: {{danglingTargets}}.

Current scene:
```ink
{{knotSource}}
```
{{#if existingNote}}{{existingNote}}{{/if}}

Write ALL missing scenes: {{danglingTargets}}.

Rules:
- Each knot MUST use the exact name from the list above.
- Include # TYPE tag and prose.
- End each scene with -> END (the author will add choices later using the editor).
- Do NOT add choices to these scenes — just write the narrative and end with -> END.{{#if typeHint}}{{typeHint}}{{/if}}
- Match the tone and style of the existing story.
- Return ONLY the ```ink code block.
