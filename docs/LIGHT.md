# Light

What falls into the picture from outside: the moon, the morning's sun, the haze they hang in. Flames are `engine/lights.ts` (what a surface gives back of them: `engine/shine.ts`), places are `engine/mood.ts`.

## The surroundings

What comes to a surface from everywhere that is no lamp, no moon and no sun used to be one colour (`nightLight`). Now it has a direction, and metal, wax and wet stone something to mirror. `src/engine/around.ts` (the game's half), `src/engine/aroundsums.ts` (the sums, shared with the tool and the tests), `tools/around/` (how the pictures are made).

**The pictures.** `take.mjs` stands in the game itself, in a hall or on a green of every place, and takes six pictures of 90 degrees in half floats, without bodies, effects and her lantern: twenty states of twelve places (`places.mjs`). Over the walls the game draws nothing, so `bake.mjs` hangs a sky there out of `skies.mjs`: broken vaults with windows and the night behind the holes, torn cloud, the glow a sun leaves along the edge, a boarded ceiling. The moon and the sun themselves are left out: the key light is those, and nobody gets them twice.

**The mood stays.** The sky's total is worked out, colour by colour, so that floors and the two sides of a wall that the camera sees get the night light they had (`was`), and so does the patch of sky that a wet floor shows the camera. Over the 45 fixed views (`bench/views.mjs`) brightness moves by 1.0 of 100 at most (the Weir, a little darker), colour and temperature by less than the tool calls a change of mood. `Sky.night`, `Sky.tint` and all of `mood.ts` mean what they meant. What is new is the rest: undersides take the floor's light (gold in the Field, blue on snow), and what is mirrored has windows and cloud in it.

**What the game reads.**

| | where | a pixel |
| --- | --- | --- |
| What falls on a surface, by which way it looks | nine numbers a colour, blended by the processor | some 27 multiplications, no reading |
| What it mirrors, by its roughness | an octahedron unfolded, 96 across, five levels for roughness 0.10 to 1, `rgb9e5`, 48 KB | one reading, blended between two levels by the card |
| What lamps throw back up off the floor, and how open the spot is | 28 by 28 numbers that `LightGrid.update` fills each frame, one for each tile of 2 m | one reading; none on low |

Night and morning are blended into the one texture by the processor whenever the hour has moved on by a 64th, so there is never a second reading, on any tier. Against that, three.js's table for the share that is mirrored is gone (`shares`, a fit of our own): one reading less in every lit material. In sum: one more reading than before on high and medium, one more on low.

- **How open it is** (`LightGrid.survey`): from the middle of each tile 16 lines go to the walls. A passage has half of what a hall has, and does not mirror a sky.
- **Off the floor** (`LightGrid.step`): each lamp leaves its light in the tiles it reaches, walls counted in. A share of it, the floor's own colour (`SOIL`), comes back up. This follows every lamp that is lit, put out or carried.
- **Under a roof** the picture slides by a wave of 12 m as one walks, so a wet floor shows bays going by and not a picture stuck to the glass (`NEAR`).
- **Bodies** have lights of their own (`heroKey`, `crowdKey` in `characters.ts`). On metal these are no paint any more: they are mirrored in the same picture (`userData.mirrors`), or steel under them is grey.
- **Nothing gives back more than it gets**: `test/engine/around.test.ts` is the white furnace.
- **To make them again**, after a place has changed: `npx vite build`, `node tools/around/take.mjs /tmp/taken` (7 minutes), `node tools/around/bake.mjs /tmp/taken` (20 s; prints for six directions what was and what is). All places together are 391 KB; a night fetches its own, 22 to 53 KB, before the door opens, and the house's 22 KB behind it.

## Beams

A point in the air is lit if the floor under it, slid along the light, is lit (`Sky.opening`), and if the key light's own shadow map says that nothing stands between. `Pipeline.beamNode` marches the view ray and asks both. So the pool on the floor, the beam and the lane that a pillar or a body cuts into it are one thing and cannot disagree.

- **Cheap because it knows where to look.** In the abbey light only comes through holes. Nine readings of the sheet's level 4 (2 m a texel) say from where to where along the ray there may be a beam. Most pixels have none and stop. The rest put all their readings where the beam is: 11 (14 before the pictures were gathered over time, which gives them back many times over).
- **Haze is apart.** What flames and the night light of the air has no edges, so it is a quarter of the size. Beams are half the size, one number a pixel, and get the light's colour when both are laid together (`airNode`).
- **No light runs over an edge.** Every blur and every enlargement weighs its neighbours by how far off they are.
- **Openings lie the way one looks** (`grainOf` in `engine/dawn.ts`). The camera never turns, so a view ray crosses the floor plan in one direction. Windows that lie along it stay apart as beams; across it they melt into a bank of fog. Turn a hole and you will see.
- **Soft on the way down**: a coarser level of the sheet near the floor, a finer one under the hole.
- **Smoke** is two readings of a small sheet of noise: one drawn out along the beam (threads), one that drifts (heaps). `Motes` are grains that glint; they are only drawn where the light is.
- `BEAMS` in `mood.ts` has the numbers: `air` is dust that only shows in a beam, `low` what the haze on the floor is worth in it. Too much of either and whoever stands in the beam goes pale: that is the first thing to look at.
- The pools throw light back up: one light of the grid each, without a shadow (`poolLights` in `dungeon.ts`).

- **Soft edges**: four comparisons on a disc that turns from picture to picture (`post/soft.ts`), where three.js asks five that lie the same for ever; gathered over a dozen pictures that is some fifty. The map holds 16 bits a texel.
- **One shadow map** (`cascades: 1`) that reaches as far as the picture does and no further (`Pipeline.fitShadow`), instead of two of which the second mostly lay behind it: 16 to 20 draws less in the staged fight and every body drawn into it once. In the abbey the floor only asks it where the sky's sheet has light at all (`keyLight`).

- The plan's holes are few and square: `moonHoles` (`engine/dawn.ts`) makes chinks of all of them, the way one looks, and gives each hall some more; the belfry has louvres, five narrow lights beside each other. The Keeping has them along its walls only.

## First light

A night in the abbey ends in the morning. `mood.dawn` goes from 0 to 1 (`morningOf`): a little with each vigil lamp (0.14, 0.30), over the wall with the third (0.70), nearly there when the keeper lies down, all of it when he has been laid to rest. He says himself that he is only keeping her until morning. The rules know nothing of it and no save has it.

Moon and sun are two paintings in one sheet, and only one of them shines. At 0.42 (`TURNS_AT`) neither does, and there the light changes sides, with its shadows and with the list of who may throw one. `?still&dawn=0..1` holds it for pictures; `__cm.mood.dawn` moves it. Not on small jobs, not on the Night of the Notice.

Shadows in the morning are cool on purpose (`DAY.tint`), so that the vats stay the warmest thing in the hall.

## Puddles, thin wax

- The floor writes how much water stands on a pixel into the picture's alpha, above one. `mirrorNode` follows the ray off those pixels, and no others, through the finished picture, eleven steps.
- `engine/thin.ts`: `letsThrough(m, thin)` gives a material a share of every flame behind it, `sunThrough(...)` the same of moon and sun. Painted bodies carry `thin` in the blue of their surface texture.

## The Long Field

The same golden evening: hue, hour and direction of the sun are the old ones (`FIELD` in `mood.ts`), and whatever is changed there is held beside an older picture first. Less golden is wrong.

- **Rays** (`engine/sunrays.ts`, on when `sky.rays`): the low sun comes through a hedge and a row of trees that nobody sees, in lanes over the ground. `laneAt(p)` says how open the light is at a point, `laneOnGround` multiplies the sun with it, and the beams in `pipeline.ts` march through the same lanes, so a bright strip on the earth and the ray over it always belong together. `Look.dust` is how much hangs in them, `dustAt` the threads of it; `BEAMS.field` how deep trees, ricks and people cut into them (0: not at all). The motes are chaff there and light up in a lane.
- `Look.contrast` and `Look.ao` are the Field's own. `LATE` and `DUSK` carry all three numbers too, and `sinking` goes from one to the next.
- **Leaves** (`engine/spray.ts`): one picture of 512 by 512, drawn while the night loads, whose alpha is the distance to the outline, so that a leaf keeps its shape far away. Cards are lit as the bush is there, not as cards, and cut their shadows out too.

## At the river

`src/engine/river.ts` has the Weir's own numbers. There is no vault, so the sheet of light that the abbey pierces for its broken roof is used for what comes between clouds and willows: lanes two or three abreast along the moon's own direction (`riverMoon`), broader ones out on the water, and in the morning long rose ones along the bank (`riverMorning`). The plan's broad pools stay for what they show, weaker: on wet setts they turn white. There is always more air to see a beam in than in the abbey (`AIR`).

The water is nearly black. What it shows it mirrors (`Pipeline.mirrorNode` with `sky.river`: the same picture-space mirror as the puddles, broken by `ripple`), or it is moonlight on the shoulder of a ripple. `shores` draws a finer edge of it than the plan's squares; `flooded` is where it stands on a floor. On WebGL 2 without ambient occlusion there is no mirror, and it is plain dark water.

## The Ferry School

- It has a sky of its own (`Sky.own`, `dawn_school.ts`): a high white sun through river fog that comes in at the tall windows, one patch of panes (`shape` 6) for every `window_wall` that looks towards it, and lights in the roof for the rooms that have too few. Outside the fog has long rents.
- Its morning is the end of an afternoon: with the second lamp the sun has gone round, low and gold along the river (`SCHOOL_DAY.lamps`). The change takes as long as the abbey's, and in the middle of it there is a grey day (`between` in `dawn_school.ts`) and what burns.
- Walls there throw no shadow of the key light: the panes are painted where the light comes through them, and a wall would close them again (`SCHOOL_WALL` in `dungeon.ts`).
- Boards need a larger shadow bias than flagstones, or they throw shadows on themselves (`renderer.ts`).

## The Round
- One moon, low behind the roofs (`Sky.moonlit`), blue, with shadows; and whatever burns in windows, lamps and hands, yellow. Nothing else has a colour.
- The village has no sunrise: they go to bed. `morningOf` clears the clouds a step with each lamp that is lit (`CLEARS`), and when it has ended the sky is open. `?dawn=0..1` holds it anywhere between.

## Jobs
Each has its own (docs/JOBS.md, "The grounds in the new look"): `engine/jobsky.ts` gives a job an `OwnSky`, as the school has one, and `Look.beam` in `mood.ts` says how much dust shows in it. More dust than 0.01 and a pit fills up with fog. In the fields `Sky.evening(moon)` puts a moon where the sun of the Long Field stands, and the same lanes come down from it.
