The scene "{{knotName}}" has choices pointing to scene(s) that don't exist yet: {{danglingTargets}}.

Current scene:
```ink
{{knotSource}}
```
{{#if existingNote}}{{existingNote}}{{/if}}

Write ALL missing scenes: {{danglingTargets}}.

CRITICAL RULES — read carefully:
- Each knot MUST use the exact name from the list above. Do NOT invent new knot names.
- Include # TYPE tag and prose.
- Every scene MUST end with -> END on its own line. Nothing after it.
- Do NOT add choices (* or +) to these scenes. No choices at all. Just prose and -> END.
- Do NOT create diverts to scenes that don't exist. Every -> target must be END.
- Do NOT modify or re-output "{{knotName}}". Only output the missing scenes.{{#if typeHint}}{{typeHint}}{{/if}}
- Match the tone and style of the existing story.
- Return ONLY the ```ink code block.
