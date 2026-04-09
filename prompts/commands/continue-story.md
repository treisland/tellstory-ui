Continue the story from scene "{{knotName}}".

Current content:
```ink
{{knotSource}}
```

You MUST return a single ```ink code block with EXACTLY this structure:

1. FIRST: The updated "{{knotName}}" — keep all existing prose, add a choice or divert to connect to scene #2.
2. THEN: A middle scene with 3-4 lines of prose and 2 choices leading to scene #3 or the ending.
3. LAST: A final scene with 3-4 lines of prose ending with -> END.

TOTAL: Exactly 3 knots. No more, no less.

ZERO TOLERANCE RULES:
- Every * [...] -> target and every -> target MUST point to a knot that exists in your response or an existing knot. NO EXCEPTIONS. If you write -> foo, then === foo === must exist.
- The first knot MUST be "{{knotName}}" updated with a connection to the second knot.
- Do NOT create a knot named "start". The entry point is "{{knotName}}".
- Do NOT leave any scene without an exit.
- Write 3-4 lines of real narrative prose per scene. No one-liners.
