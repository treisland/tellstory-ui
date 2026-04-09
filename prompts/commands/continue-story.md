Continue the story from scene "{{knotName}}".

Current content:
```ink
{{knotSource}}
```

EXAMPLE — if the current scene is:
```ink
=== the_cave ===
# TYPE: plot
You step into the dark cave. Water drips from the ceiling.
```

Then your response should be:
```ink
=== the_cave ===
# TYPE: plot
You step into the dark cave. Water drips from the ceiling.

* [Go deeper] -> cave_depths
* [Turn back] -> cave_exit

=== cave_depths ===
# TYPE: exploration
The passage narrows as you push forward. Strange glowing mushrooms line the walls, casting an eerie blue light across the damp stone. You hear something moving ahead in the darkness — a low, rhythmic scraping sound that echoes off the walls.

* [Investigate the sound] -> cave_exit
* [Hide behind a rock] -> cave_exit

=== cave_exit ===
# TYPE: plot
You emerge from the cave into blinding daylight. The forest stretches before you, alive with birdsong. Whatever was in that cave, you left it behind — but the memory of those glowing walls lingers.

-> END
```

NOW DO THE SAME FOR "{{knotName}}". Return a single ```ink code block with exactly 3 knots:

1. "{{knotName}}" — the SAME knot with its ORIGINAL prose preserved, plus new choices added at the end.
2. A middle scene — 3-4 lines of prose, 2 choices pointing to the third knot or an existing scene.
3. A final scene — 3-4 lines of prose, ending with -> END.

RULES:
- Preserve the EXACT original prose in "{{knotName}}". Do NOT rewrite it.
- Do NOT create a "start" knot. "{{knotName}}" is the entry point.
- Every -> target must point to a === knot === you define or END. No exceptions.
- Exactly 3 knots total.
