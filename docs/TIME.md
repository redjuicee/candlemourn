# From picture to picture

What the engine does over time: edges, velocity, streaks (`src/engine/temporal.ts`, "over time" in `src/engine/pipeline.ts`, `src/fx/trails.ts`). No graphics card has timed any of it.

**The order.** Scene (camera shifted by part of a pixel, 16 shifts by turns) → whoever moves, once more, for their way → what stands on what (docs/GROUND.md), haze, beams, `combine` → *over time* → *what stands* → effects → *lay on* (streaks, sharpening, effects) → bloom → grade. From "over time" on everything has its full size whatever the render scale: a smaller scene only gathers more slowly. The old last pass (FXAA, upscaling, its target of 8 MB) is gone; grade draws into the window.

**The way of a pixel.**
- What stands still: from its depth and the two cameras (`Eyes.back`). No buffer.
- Bodies: `Characters.ways`. The texture of the poses has two layers written by turns, so the last picture's poses are on the card already: nothing more is sent. Each row knows which row it was (`rowBefore`: -1 for whoever is new, somebody else by now, or was set down more than 1.6 m off). Those on the floor are not drawn again. All but the heroes are drawn with a twelfth of their triangles, stray at most 2.5%, 3 cm nearer to the eye and 1.5 cm stouter; the *way* it writes is that of the true points. She is drawn last, or a shape in a press lies over her.
- Solid things of the effects: `Trail`. Anything that uses `Instances` and stands in the scene gives it the sum that places a corner. Drawn only while its numbers change.
- What flies off a blow: thrown by the shader, so the last picture's place is the same sum with the last time (`ago` in `fx/solids.ts`). An Eelwife's net the same way, holes and all, and her lines (`fx/places/net.ts`).
- Gates that go up or swing, stones that rise, the mill's wheels: `Turned` (`engine/post/turned.ts`) draws the piece once more with its last matrix while it moves, and nothing otherwise. A new piece that moves by itself gets a number and a `put`.
- Corn is far too much to be drawn twice. It says in the picture's alpha that it sways and how far up its stalk a pixel is (1 to 1.008, less than any wet floor), and one quad works out from that and the wind's own sum what the wind did there (`Pipeline.swaying`, `Crop.sway`): one reading a pixel, in the Field only, and for the reeds on the Weir's windy night. For that, stalks that stand together go nearly together. What pushes it aside is not in it, and is held by what is about it.
- Without a way of their own, because it does not show: grass (2 cm, a tenth of a pixel a picture), the orchard's trees (0.08 of a pixel), the clock's pendulum (0.2), banners and cloth on lines (they hang still).  Water and wet floors keep fewer pictures.

Two half floats a pixel: roots of the way, because an error of 0.1 pixel adds up over a dozen pictures (that was a fault once: bodies in slices).

**Over time.** Nine pixels (five on low) say what may be here now; the nearest of them says the way; the last pictures are read with a cubic filter in five readings, held to the mean and spread of the nine, and count for 92% at most, 84% in motion. Nothing is kept from outside the picture, from behind somebody who has gone, for whoever is new, after a jump of 3 m of the camera, or after a change of size. The change of render scale needs nothing.

**Effects** come after it, so warnings, numbers and wicks have no ghost and no streak. They hide behind `flat`: a depth that does not tremble and is never the mean of a shoulder and the floor. On an edge the pixel gets its share of the effects before and behind (`share` in `layNode`), and their own edges are smoothed (FXAA on their layer alone).

**Streaks** (medium 6 readings, high 9, low none; `settings.motionBlur`): 0.35 of a 60th of a second at any frame rate, at most 20 pixels, the first 2 not drawn, what the whole picture does at half weight, never on her.

**Pictures.** `advance()` cuts, draws the same moment 16 times, each counting alike, and then changes nothing any more; `?turns=4` is quicker and rougher. The photo key does the same. A test that draws only some steps sees the way since the last picture that was *drawn*.

**When the card is behind** the scene gets smaller and this gathers for longer; streaks go to 5 readings and then away altogether, tiles and all (`post/ladder.ts`).

**To look at it**: `node bench/overtime.mjs OUT.png --what walk|stand|jump|swing [--truth]`: eight pictures in a row, enlarged; with `--truth` the last of them once more, gathered while it stands still.

**Counted** (1920x1080, high): readings a pixel, at the least: over time 9 + 5 + 1, what stands 6, tiles 0.6, lay on 1 + 5 effects + 4 + 2; on low over time 5 + 5 + 1. Gone: 5 to 9 of the last pass. Memory 178 → 214 MB in the abbey.
