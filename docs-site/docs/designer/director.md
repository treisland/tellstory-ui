# Director

The Director lets you add animation and transitions to your scenes. Each scene can have a sequence of **steps** that animate widgets over time.

## Director Mode

Switch to **Director** mode in the designer to access the timeline and step controls.

### Steps

A step defines what changes between states:

- **Widget visibility** — Show or hide widgets at specific points
- **Position changes** — Move widgets to new locations
- **Style transitions** — Fade, scale, or color changes
- **Timing** — Duration and delay for each animation

### Creating Steps

1. Enter Director mode
2. Click **Add Step** to create a new animation step
3. Select which widgets to animate
4. Set the target properties (position, opacity, etc.)
5. Configure timing (duration, delay, easing)

### Step Sequence

Steps play in order when the scene loads during playback. Use steps to:

- Fade in the background first, then reveal text
- Slide character sprites in from the sides
- Animate choice buttons appearing one by one
- Create dramatic reveals by showing hidden widgets

## Playback

Director animations play automatically during **Game Mode** playback. In Story Mode (text-only), director steps are not used.

## Tips

- Keep animations short — long delays frustrate readers
- Use opacity transitions for smooth reveals
- Test in Game Mode playback to see the full effect
- Director steps are saved as part of the scene data and included in HTML Game exports
