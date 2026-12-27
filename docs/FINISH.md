# The finish: air, scattered light, curve, film, eye

What happens to a picture between "it is lit" and "it is on the screen": `src/engine/post/` (`mist.ts`, `finish.ts`, `eye.ts`), hooked into `src/engine/pipeline.ts` with a line each. The numbers of each place are in `src/engine/mood.ts`. No graphics card has timed any of it.

## Air (`mist.ts`, "haze", a quarter of the size)

- **Its colour is the place's** (`Look.fog`), turned by the surroundings (docs/LIGHT.md): near the floor by what the floor sends up, higher by the sky, beside their mean, so that no place gets brighter or darker for it. The brightest four lamps are in it with their shadows, as before.
- **Far things fall back.** From 8.5 m round her (`CLEAR`) it thickens with every metre for another 5, by `Look.far`; what lies towards the camera counts a quarter. There every lamp hangs in it too, out of the 28 by 28 numbers of `LightGrid.room`: one reading a step, walls counted in. Where the camera stands higher (whoever keeps a candle) all of that is wider by the same share, and thinner by its square.
- **Round her it is thinner** than it was (`ROUND_HER`): she and whoever she fights have more contrast than before, not less.
- **It lies in heaps**: two readings of the smoke's sheet, sliding over each other, in place of three sines.
- **Before the dark beyond the walls** hangs a little of it (`depths`).
- Beams have their own (`Pipeline.hazeAt`) and know nothing of this: they stand where they stood.

## Light that strays (`downNode`, `upNode`)

No threshold and nothing added: each pixel gives a share of its light away (`strays`: 3% of what is dim, 45% of what burns), and what is given is what the others get. So a dark hall has no veil, and a bright wall loses what its surroundings win. Levels are mixed in shares that come to one, red a little further out than blue. Only a flame gives more than it has (`FIRE`, `MORE`): it is a few pixels here, and hundreds of times as bright as we write it. What strays back into a large fire is held back (`gradeNode`), or a hearth is one white blot without tongues. A glint of 60 on the rim of a vat is held at 9, colour and all, or it would be a lamp.

The fourth number of the same levels is the root of the brightness, for the eye. No pass and no reading more.

## The curve (`tone`)

Laid over the same six pictures (half floats out of `bench/views.mjs --hdr`: two of the abbey, the Weir, the Field, the snow, the house) and over ramps of a flame's orange and of madder red:

| | ACES (as it was) | AgX with punch | ours |
| --- | --- | --- | --- |
| orange, hotter and hotter | sand, then cream | brown, dull orange, white very late | orange, gold, white |
| red, hotter and hotter | coral, then salmon | red, then pink | red, then rose |
| hue of what burns, degrees (30 orange, 60 yellow) | 34 to 40 | 22 to 32: all of it one orange | 33 to 40 |
| its colour left, 0 to 1: less is hotter | 0.39 to 0.73 | 0.64 to 0.88 | 0.31 to 0.73 |
| colour of the whole picture beside ACES | | 19 to 42% more, 1 to 4 darker of 100 | within 5% |
| steps told apart in the darkest third | 28 to 129 | 29 to 113 | 46 to 166 |

(Ours with its scattered light, the others without any.) Each colour alone on the ACES curve would end in lemon; so a share of the old hue is held (`HUE`), what glows gets more heat (`HEAT`) and lets go of its colour late (`CROSS`).

Greys take the ACES way, so every place is as bright as it was. `LESS` and `LIFT` make up for the rest: `Look.saturation` and `Look.exposure` mean what they meant. `test/engine/finish.test.ts` has the curve in plain numbers and fails if a flame turns lemon or red salmon.

## Film

`Look.film`: what the darks and what the lights are multiplied with, by place; blended while the place changes (`Mood.turn`), at once at a door. That, saturation, contrast (the toe), vignette, `despair`, `flare`, `wash` and grain are all in `gradeNode` and nowhere else. Grain is 1.5 of 255 everywhere (against steps in dark air) and up to 3.2 more in the middle greys. The interface is no part of the picture and has none.

No table of colours (LUT): it would be one reading more, a second one to blend two places, and says nothing that these numbers do not. No bending of colours at the edge, no dirt, no streaks, no depth of field: they were not better, or cost two readings to look like a mistake.

## The eye (`eye.ts`)

One pixel holds what she has taken in and what she is used to. The picture is darker or brighter by 0.8 of the difference, half a stop at most; it shuts in 0.6 s, opens in 1.3, and is used to anything after 24. So it never argues with `mood.ts` about how bright a place is. Nothing is read back. Off in `?still` (pictures have to repeat), let go of while the light goes at a door or on a stair, new after a cut.

It has to be whole floats: in half floats a sixtieth of a second of getting used to something is nothing at all.

## Sharpening ("lay on")

Goes by what there is to sharpen: stone and cloth get most, an edge that is sharp gets little, a smaller scene drawn out large gets more. Held within what is about the pixel as before: no pale rims.

## Counted (1920x1080, high)

| | before | now |
| --- | --- | --- |
| haze, readings for a pixel of its own size, without what lamps cost | 1 | 28: 9 steps of 3, and the depth |
| the same for a pixel of the picture | 0.06 | 1.8 |
| first level of scattered light, last pass | 13 at half size; 2 | the same; 3 (one is the eye's pixel) |
| eye | none | 16 for one pixel |
| memory in the abbey | 214 MB | 214 MB |

On low the haze has 4 steps and no lamps with shadows; everything else is on every tier. Nothing here needs a place in the order in which a slow card drops things: it goes with the render scale (haze) or costs a few sums.

## To look at it

- `node bench/views.mjs OUT --hdr` keeps the light itself beside each picture, before scatter and grade: try a curve on it in a script, not in the game.
- `--also "name=code|name=code"` takes each view again with something changed (`cm.pipeline.mist.far.value = 0`), without going there twice.
