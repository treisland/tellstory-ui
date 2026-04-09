Fix the validation issues in scene "{{knotName}}".

Issues:
{{validationContext}}

Current source:
```ink
{{knotSource}}
```

{{#if existingKnotsList}}Existing knots in story: {{existingKnotsList}}

{{/if}}Example fix for "broken divert to nonexistent knot":
Before: * [Go to market] -> market_square  (market_square doesn't exist)
Fix A: Change to existing knot: * [Go to market] -> town_center
Fix B: Create it:
```ink
=== market_square ===
# TYPE: hub
The market is bustling.
* [Return] -> town_center
```

Rules:
1. Return ONLY ```ink code — no explanation.
2. Make MINIMUM changes to fix the listed issues.
3. Preserve all existing prose, choices, tags, and variables.
4. For missing targets, prefer redirecting to an existing knot.
5. If creating a new knot, keep it minimal.
