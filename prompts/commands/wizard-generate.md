Generate a complete interactive fiction story in Ink format based on this outline.

Outline:
{{outline}}

Here is an example of CORRECT Ink syntax. Study the formatting carefully:

-> start

=== start ===
# TYPE: decision

The tavern is dimly lit. A bard plays in the corner while a hooded figure watches from the shadows.

# CHARACTER: Bard
"Care for a song, traveler?" the bard asks with a grin.

* [Approach the bard] -> talk_to_bard
* [Investigate the hooded figure] -> hooded_figure
* [Order a drink and observe] -> observe_tavern

=== ending_victory ===
# TYPE: ending

The crowd erupts in cheers. You have won.

-> END

CRITICAL FORMATTING RULES — violating ANY of these will break the story:

1. Each === knot_name === MUST be on its own line with NOTHING else on that line.
2. The line after the header MUST be: # TYPE: typename (and nothing else on that line).
3. Always put a BLANK LINE after the # TYPE: tag before starting prose.
4. NEVER concatenate text onto the same line as a # TYPE: tag or === header.
5. Each # tag (TYPE, CHARACTER) must be on its OWN line — never combined with prose.
6. Choices use EXACTLY this syntax: * [Choice text] -> target_knot
7. Every scene with choices MUST have at least 2 choices using * [...] -> syntax.
8. Every choice MUST divert to a knot that exists in the outline.
9. Ending scenes MUST end with -> END on its own line (not a choice).
10. Scenes without choices MUST end with -> next_knot on its own line.
11. NEVER leave a scene without either choices or a divert at the end.
12. Do NOT embed -> knot_name inside prose. Diverts go on their own line.
13. Declare tracking variables at the very top with VAR name = value.
14. Full stories MUST include -> start before the first === header, after any VAR declarations.

Output ONLY the raw Ink source code. No markdown fences, no explanations, no commentary.
