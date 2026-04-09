Generate a story outline for an interactive fiction (Ink format) story.

Premise: {{premise}}
{{#if genres}}Genre: {{genres}}{{/if}}
{{#if tones}}Tone: {{tones}}{{/if}}
Length: {{length}} ({{lengthRange}} scenes)
Branching: {{branching}}
Endings: {{endings}}
{{#if characters}}Characters:
{{characters}}{{/if}}

Output the outline in this format, one knot per block:

=== knot_name ===
Type: plot/decision/character/hub/ending/gate/exploration/combat/intro/subplot/flashback/transition/chapter
Description: Brief description of what happens in this scene.
Connects to: other_knot_1, other_knot_2

Rules:
- The first knot MUST be named "start".
- Use snake_case for all knot names (e.g., dark_alley, meet_stranger).
- Every "Connects to:" must list knots that are defined elsewhere in the outline.
- Include exactly {{endings}} ending knot(s) with Type: ending.
- Every non-ending knot must connect to at least one other knot.
- Do NOT include Ink code, just the outline format above.
