Analyze this story graph for STRUCTURAL issues.

STORY GRAPH (each line: knot_name [type] -> targets):
{{storyGraphMap}}

{{#if variableContext}}Variables:
{{variableContext}}

{{/if}}RULES — Read the graph above carefully. The -> arrows show ALL connections.

Report ONLY these issues (if any exist):
1. UNREACHABLE: A knot that NO other knot points to (check every -> arrow in the graph — if any knot targets it, it IS reachable)
2. DEAD END: A non-ending knot with zero -> targets (no arrows leaving it). Knots WITH targets are NOT dead ends.
3. BROKEN DIVERT: A -> target that does not appear as a knot name in the graph

CRITICAL: Before reporting a knot as "unreachable", search EVERY line of the graph for its name after a -> arrow. If ANY line targets it, do NOT report it.
CRITICAL: Before reporting a knot as a "dead end", check if it has -> targets. If it does, it is NOT a dead end.

If no issues exist, respond: "No continuity issues found."
If issues exist: one bullet per issue — "- [knot_name]: description"
No code blocks, no fixes, no headers. Under 5 lines total.
