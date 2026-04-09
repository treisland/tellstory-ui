Add 2-3 meaningful choices to scene "{{knotName}}". Each new choice must lead to a new knot.

Current content:
```ink
{{knotSource}}
```

Example output format:
```ink
=== {{knotName}} ===
# TYPE: decision
[existing prose preserved]
* [Existing choice] -> existing_target
* [New choice one] -> new_scene_a
* [New choice two] -> new_scene_b

=== new_scene_a ===
# TYPE: plot
[2-3 lines of prose]
* [Choice] -> next

=== new_scene_b ===
# TYPE: plot
[2-3 lines of prose]
* [Choice] -> next
```

Rules:
- Preserve ALL existing prose, choices, and tags in "{{knotName}}".
- Add new choices AFTER existing ones.
- Each new target knot must have a # TYPE tag, prose, and at least one exit.
- Use snake_case for new knot names.
