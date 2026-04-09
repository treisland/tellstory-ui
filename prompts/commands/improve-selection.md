Improve ONLY the selected text from scene "{{knotName}}". Enhance descriptions and tighten prose.

Selected text:
```
{{selectedText}}
```

Full scene for context:
```ink
{{knotSource}}
```

Rules:
- Return the COMPLETE scene with the selected portion improved.
- Keep ALL structure: choices, diverts, variables, tags.
- Only improve the selected text — leave everything else exactly as-is.
- Return the complete knot in a ```ink code block.
{{#if wordCountTarget}}- Target approximately {{wordCountTarget}} words of prose.{{/if}}
