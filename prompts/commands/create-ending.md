Create an ending scene that concludes the story branch from "{{knotName}}".

Current scene:
```ink
{{knotSource}}
```

Return TWO things in a single ```ink code block:
1. The UPDATED version of "{{knotName}}" with a new choice or divert leading to the ending.
2. A NEW ending scene.

Rules:
- Keep ALL existing content in "{{knotName}}" — only add the new choice/divert.
- The ending knot needs === header, # TYPE: ending tag, and a satisfying conclusion.
- The ending MUST end with -> END on its own line.
- No choices in the ending — it is a terminal scene.
- Use a descriptive snake_case name like ending_victory, ending_escape, ending_betrayal.
- Match the tone and style of the existing story.
