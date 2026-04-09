Fix ONLY this one issue in scene "{{knotName}}".

ISSUE: {{issueMessage}}

CURRENT SOURCE:
```ink
{{knotSource}}
```

{{#if existingKnotsList}}EXISTING KNOTS IN STORY: {{existingKnotsList}}

{{/if}}EXAMPLE — Fixing a broken divert:
Issue: Choice points to "tavern" but that scene doesn't exist.
Before:
```ink
=== market ===
# TYPE: plot
You browse the stalls.
* [Visit the tavern] -> tavern
* [Go home] -> home
```
After (option A — fix the divert to an existing knot):
```ink
=== market ===
# TYPE: plot
You browse the stalls.
* [Visit the tavern] -> town_square
* [Go home] -> home
```
After (option B — create the missing knot):
```ink
=== market ===
# TYPE: plot
You browse the stalls.
* [Visit the tavern] -> tavern
* [Go home] -> home

=== tavern ===
# TYPE: hub
The tavern is warm and inviting.
* [Return to market] -> market
```

RULES:
1. Return ONLY the corrected ```ink code block — no explanations before or after.
2. Include ONLY "{{knotName}}" unless you must create a missing target knot.
3. Make the MINIMUM change. Keep all existing prose, choices, tags, and variables.
4. Do NOT rewrite, rearrange, add, or remove content beyond the fix.
5. If the issue is a missing target, prefer using an existing knot from the list above.
6. If you must create a new knot, make it minimal (TYPE tag + 1-2 lines + choices back).
