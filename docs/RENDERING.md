# How a picture is made

The whole of it on one page, with where to read on. Everything is made by the scripts in `tools/`: no picture of a sky or a surface was fetched from anywhere. What it costs stands in [PERFORMANCE.md](PERFORMANCE.md), counted; **no graphics card has timed it since it was put together.**

**The order.** Scene, with three pictures to write to: colour, what the surface tells, depth → whoever moves, once more, for their way → what stands on what → what smooth things mirror → haze and beams → `combine` → over time → effects → laid on with streaks and sharpening → bloom, and what the eye makes of it → film.

| | How | Low | Medium | High | Goes when the card is behind | Read on |
| --- | --- | --- | --- | --- | --- | --- |
| Light from all round | our own HDRIs of twelve places in eighteen states, gathered in the game's own scenes: nine numbers a colour for what is dull, a prefiltered octahedron for what mirrors, and a 28 by 28 grid for what lamps throw back off the floor | yes, no grid | yes | yes | never | [LIGHT](LIGHT.md) |
| Physically based materials | every lit thing: colour, relief (normals), roughness, metal or not, how open it lies; one row for each, and a test that finds the one without | yes | yes | yes | never | [MATERIALS](MATERIALS.md) |
| Shut-in corners | horizon search in two slices, half size | no | yes | yes | one slice, third step | [GROUND](GROUND.md) |
| Contact shadows | a walk through the depth towards the moon or sun and the two strongest lamps | no | yes | yes | second lamp, then all | [GROUND](GROUND.md) |
| Reflections | one ray a pixel by the surface's own roughness, gathered over time; where it meets nothing, the surroundings above | surroundings only | yes | yes | dull floors, then all | [GROUND](GROUND.md) |
| Depth in the air | haze in heaps, coloured by what is round it and lit by the lamps, thicker with every metre from her; beams of the moon and sun with their shadows | haze and beams | yes | yes | fewer steps | [FINISH](FINISH.md) |
| Anti-aliasing over time | sixteen shifts, a way for everything that moves, the last pictures held to what may be here now; a smaller scene is gathered up to full size | yes | yes | yes | never: the scene gets smaller | [TIME](TIME.md) |
| Motion blur | along each pixel's own way, 0.35 of a 60th of a second; a switch in Settings; off where less motion is asked for | no | 6 readings | 9 | 5, then none | [TIME](TIME.md) |
| Bloom | light scattered in the eye: taken from the middle as much as it gives round it, no threshold | yes | yes | yes | never | [FINISH](FINISH.md) |
| The eye | opens and shuts by half a stop at most | yes | yes | yes | never (one pixel) | [FINISH](FINISH.md) |
| Film | our own curve, a stock for each place, grain | yes | yes | yes | never | [FINISH](FINISH.md) |

**What stays sharp.** Warnings, numbers, wicks and what lies there to be picked up are laid on after everything that gathers or streaks. She has no streak from her own way, no shadow from lamps by contact, and a third less haze in front of her.

**What cannot take part, and why.**

- *Flames, sparks, smoke, warnings, numbers, spells*: they are light or air and no surface. They give light to all the rest (lamps, the glow, the haze), are not lit back, and are not in reflections until the next picture.
- *Grass, trees, banners, a clock's pendulum* have no way of their own in the motion blur: they go less than a quarter of a pixel a picture.
- *The dark under the abbey and the houses across the river* are painted with their light in them: no lamp reaches there. Haze lies over them as over all else.
- *Reflections* can only show what is in the picture. What stands beyond its edge, or behind somebody, comes from the surroundings.
- *Not built*, because it would cost more than it shows from this high up: blur by distance (it would soften the fight), colour fringes of a lens, light that bounces between moving things, traced reflections of what is out of sight.
