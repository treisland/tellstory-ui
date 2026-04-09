Expand the selected text from scene "{{knotName}}" with richer detail, sensory descriptions, and atmosphere.

Selected text:
```
{{selectedText}}
```

Full scene for context:
```ink
{{knotSource}}
```

Rules:
- Return the COMPLETE scene with the selected portion expanded.
- Keep ALL existing choices, diverts, tags, and variables exactly as they are.
- Only expand the selected text — leave everything else exactly as-is.
- Return the complete knot in a ```ink code block.
{{#if wordCountTarget}}- Target approximately {{wordCountTarget}} words of prose.{{/if}}
