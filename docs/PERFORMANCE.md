# Speed, loading and long evenings

**No graphics card has run this yet: no frame rate in here.** Counted on a computer that draws in software. What the numbers must stay under is the contract in `docs/BENCHMARKS.md`; how the test on a real card goes is there as well, and it works in every place: `?bench=heavy&area=weir`, and `?bench=all&mute` plays every place with each of the five, silent, in about 8 minutes and ends in one table.

All places and small jobs in one table, with the six heroes: `docs/BENCHMARKS.md`.

## The heavy fight in the three places, 23 Dec 2026, morning

76 of the dead alive and what is left of the others, all skills, high level, window 2:1, 24 s, a sample every 2 s. The abbey is the round arena, the Weir the flooded eel house, the Field the standing corn. The dead are each place's own; the Field was counted with the abbey's, which are heavier (with its own, the Mourner's fight has at most 1.04 M triangles and 126 draws).

| Most draw calls (300) / most triangles (1.5 M) | Abbey | Weir | Field |
| --- | --- | --- | --- |
| Mourner | 91 / 0.85 M | 116 / 0.74 M | 128 / 1.32 M |
| Ringer | 95 / 0.70 M | 116 / 0.60 M | 128 / 1.09 M |
| Sexton | 96 / 0.80 M | 121 / 0.68 M | 129 / 1.25 M |
| Teller | 95 / 0.78 M | 118 / 0.60 M | 128 / 1.19 M |
| Bidder | 96 / 0.62 M | 119 / 0.52 M | 129 / 1.01 M |

| Our own garbage a frame (12 KB) | Abbey | Weir | Field | Before, the worst of the three |
| --- | --- | --- | --- | --- |
| Mourner | 7.0 KB | 8.1 | 8.1 | 11.2 |
| Ringer | 8.0 | 6.7 | 6.2 | 10.9 |
| Sexton | 7.8 | 7.9 | 7.9 | 11.9 |
| Teller | 8.7 | 8.2 | 8.6 | 12.8 |
| Bidder | 8.0 | 7.5 | 8.0 | 11.2 |

The aim of 8 KB is reached by ten of fifteen, the rest are within 0.7. Two runs of the same fight differ by about 1 KB. With three.js it is 40 KB (Teller, Weir). With every kindness of the nights at its most and six of the well-remembered at once (`&odd`) it is 13. No object is made: it is fractions boxed between functions, and no single place makes more than 0.7 KB. The largest were 3.1 KB for asking how wet each body is, 2 KB for the marks on the round map, 0.4 for the lists of what to send to the card, and 5 KB of three.js's own, which asked for the formats of a target anew at every draw.

| | Abbey | Weir | Field |
| --- | --- | --- | --- |
| Main thread, step and everything shown, Teller, 2.1 GHz server core, without handing over the draw | 1.1 ms | 1.4 ms | 1.1 ms |
| Longest single frame of the fight (Mourner, shorter of two runs), wall clock, before the next section | not run again | 3.6 ms | 5.1 ms |
| Longest rare frame, the same | not run again | 14.3 ms, the lamp catches | 8.8 ms, the same |
| GPU memory at 1920x1080, high (1 GB) | 140 MB (earlier) | 146 MB | 148 MB |
| Low: draws / triangles | 68 / 0.43 M (earlier) | 85 / 0.35 M | 90 / 0.50 M |
| Medium: draws / triangles | 74 / 0.73 M (earlier) | 91 / 0.56 M | 96 / 0.86 M |

Low and medium at the Weir and in the Field were counted with the Mourner for 12 s and each place's own dead.

Nothing is made late: `bench/warm.mjs --area weir|field` finds 0 pipelines, shaders, textures, targets and, on WebGPU, buffers after loading, over some 9500 steps through every room, the boss and the end; the same without the buffers on WebGL 2 at low. The other four heroes and a later night at the Weir made no pipeline, shader, texture or target either (the Field: the four heroes). Until this round each kind of body made its shadow's bindings the first time it stood in the light. The check draws one frame in 24 or 30, so something seen for less than half a second could slip through.

## Long frames: what made them

`bench/long.mjs` times our own frame on the wall's clock, so on a busy computer it blames whoever runs when another program cuts in. `bench/spikes.mjs` counts only samples in which the frame really ran and says which functions they were in; `bench/tasks.mjs` shows what the browser does besides: styling, laying out, painting, collecting garbage.

| What | When | Before | Now |
| --- | --- | --- | --- |
| Asking for the place of the round map in the middle of a frame, which lays the whole page out for the answer | a lamp catches, a kindness is taken, another room, the door home | 14 ms at a lamp | gone: the browser says it after its own layout |
| Two style rules ending in `*` under a class of the whole interface: all 2,181 parts styled anew | a page opens or shuts at the house, she dies, a scene begins | 34 ms the first time, 10 after that | about 460 parts, 5 ms |
| Six lamps' rays walked to the walls in every frame, though neither moved | always | a tenth of all our own time | a thirtieth: only whoever stands in the light is traced each frame |

With that the longest frame of our own in a scripted night at the Weir (3,608 frames: every kind of the dead waking fifteen at once, eighty falling at once, rooms, chests, three lamps, kindnesses, a new level, pages, the house and everybody in it, the gate, the boss in all its parts, the end) is 5.6 ms, one in a hundred is over 3.0, the middle one 0.75 (2.1 GHz server core). The page opening at Bess's is 17 ms with everything the browser does.

In the heavy fight (Teller, Weir, 76 alive) a frame costs 1.1 ms before three.js: 0.20 the step, 0.12 the poses of the crowd, 0.15 the lights, 0.17 the rings in the water, 0.09 the round map (twenty times a second). Handing it over to the graphics card is another 2.5 ms, a quarter of it in the browser's `submit`, a quarter for the shadows.

## What was brought down

- Shadows of bodies and the fallen: the simplifier's 45% of the triangles for whoever lies on the floor, and shadows start from those and drop what comes out twice. In the Field, where the sun reaches everybody, 1.46 M became 1.32 M at most; the shadows of the crowd 225,000 became 144,000.
- Corn is gathered from the camera backwards and drawn before the ground, so what is hidden is not shaded. Not timed: that needs a card.
- Corn lies back up only where it was pushed: 1.0 ms a frame became 0.2, against the same neighbours on a busy machine. The rings in the water about a fifth less.
- Water on low: four texture reads and a short highlight, instead of five and a long one.

## What each pass costs

Counted, not timed: `node bench/passcost.mjs --n 0 --scene --from --frames 1 --w 480 --h 270 --as 1920x1080`, the Pouring Hall quiet, high, WebGPU, 28 Dec, everything of docs/RENDERING.md in it. Readings and sums are at the most, every branch taken; "MB in" is every picture a pass reads from, once, as much of it as is in use, because a card keeps what lies close together; "MB out" is what it writes, depth with it. "Share of the time" is the software renderer's, which reckons and hardly waits for memory: good for who is large and who is small, and says nothing of a card. "Shrinks": with the render scale; what says no has its full size always. At 2560x1440 everything but the shadow map is 1.8 times as much.

| Pass | Drawn at | Reads a pixel of it | Sums a pixel of it | MB in, out | Medium | Low (1152x648) | Share of the time | Shrinks |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| scene | 1920x1080 | 26 to 39 | 1560 to 1850 | 0, 32 | 0, 32 | 0, 8.5 | 64.2% | yes |
| shadow map, inside of it | 2048x2048 | 0 | 0 | 0, 8 | 0, 8 | 0, 2 (1024) | 5.6% | no |
| ways | 1920x1080 | 0 | some 30 | 0, 16 | 0, 16 | 0, 5.7 | 1.6% | yes |
| ground | 960x540 | 61 | 2037 | 32, 2.0 | 32, 2.0 | none | 1.7% | yes |
| ground blur | 960x540 | 9 | 105 | 2.0, 2.0 | 2.0, 2.0 | none | 0.1% | yes |
| mirrored | 960x540 | 38 | 995 | 63, 2.0 | 56, 2.0 | none | 0.8% | yes |
| mirrored over time | 960x540 | 12 | 241 | 20, 2.0 | 20, 2.0 | none | 0.3% | yes |
| haze | 480x272 | 85 | 1852 | 8.2, 1.0 | 8.2, 1.0 | 2.9, 0.4 | 0.8% | yes |
| haze blur | 480x272 | 18 | 162 | 8.9, 1.0 | 8.9, 1.0 | 3.2, 0.4 | 0.1% | yes |
| beams | 960x540 | 54 | 1205 | 14, 1.0 | 14, 1.0 | 4.9, 0.1 | 1.3% | yes |
| beams blur x | 960x540 | 10 | 93 | 8.9, 1.0 | 8.9, 1.0 | 2.9, 0.1 | 0.3% | yes |
| air | 960x540 | 19 | 192 | 9.9, 4.0 | 9.9, 4.0 | 3.3, 0.4 | 0.5% | yes |
| combine | 1920x1080 | 14 | 247 | 40, 16 | 40, 16 | 8.9, 5.7 | 1.8% | yes |
| over time | 1920x1080 | 15 | 438 | 40, 16 | 40, 16 | 14, 5.7 | 3.0% | no |
| what stands | 1920x1080 | 6 | 47 | 32, 4.0 | 32, 4.0 | 11, 1.4 | 0.8% | no |
| effects | 1920x1080 | 1 to 30 | 90 to 3160 | 0, 16 | 0, 8.9 | 0, 3.2 | 10.5% | yes |
| longest ways, 3 passes | 96x1080 | 12 | 132 | 8.3, 0.4 | 8.3, 0.4 | none | 0.2% | no |
| lay on | 1920x1080 | 41 | 841 | 44, 16 | 37, 16 | 10, 5.7 | 3.8% | no |
| bloom, 11 passes | 960x540 | 31 | 442 | 27, 7.9 | 27, 7.9 | 6.7, 0.7 | 1.7% | no |
| the eye, one pixel | 4x4 | 16 | 88 | 0, 0 | 0, 0 | 0, 0 | 0.0% | no |
| grade | 1920x1080 | 3 | 142 | 18, 7.9 | 18, 7.9 | 5.9, 2.8 | 0.9% | no |

In sum at 1920x1080: high 374 MB read and 155 written for a picture, medium 360 and 148, low (1152x648) 75 and 49. Most of what high reads is depth and colour read again by the next pass while they still lie close by. (The effects shrink to 80% and no further.) The scene and the effects read their stone and cloth besides.

**A worked estimate, not a measurement, for a mid-range laptop card** (the one the contract names: 3840 units at some 1.4 GHz, 336 GB/s), high, 1920x1080, 60 pictures a second:

- Memory: 530 MB a picture is 32 GB/s; textures of the scene perhaps 2 more. **A tenth of what it has.** On a small card with 128 GB/s it is a quarter. Memory is not what will be short, unless the picture is 2560x1440 on a small card (60 GB/s).
- Arithmetic: a pixel of the scene is some 1650 sums and is shaded 1.64 times for once that it is seen; that is 64 to 69% of everything, so all of it is about 4100 sums a pixel, 0.5 million million a second. The card can do 5.4 at the most and gets perhaps a third of that out of shaders like these: **a quarter to a half of the frame, 4 to 8 ms.** At 2560x1440 1.8 times as much: there the ladder has work.
- A small laptop card (896 units at 1.6 GHz) on medium: three quarters of the frame and more. It will live between 70 and 90% of the size.
- So what a picture costs is the lamps in the scene's pixels, before anything else. The whole of what came with this round after the scene (corners, contact shadows, reflections, over time, what stands, lay on with its streaks, ways, tiles) is an eighth; the ground's own four passes are 3% of it.

`FIXED` in `engine/drs.ts`, the share that does not shrink: 15.8% of the time by the table, and everybody's corners: 0.18.

**Memory held** at 1920x1080, high: 216 MB in the abbey, 192 at the Round, 220 at home, 241 on the Long Way Home (178 in the abbey before there was any gathering). What follows is the abbey without the ground's four passes, 17 MB. The pictures of the frame are 116 of it: scene 16 and its depth 8, ways 8, occlusion 4, haze 2, beams and air 6, effects 16, `combine` and `lay on` share 16, the last two pictures 32, what stands 4, the glow 5; the shadow map is 8 more. At 2560x1440 the pictures are 206.

**Looked for and spent less on, 27 Dec** (against the same evening's morning build):

- The shadow map holds 16 bits a texel in place of 32: 8 MB, and half of what is written and read for it.
- The glow's eleven pictures are three small floats in 32 bits (`rg11b10ufloat`, where the card can draw into it, else as before): 5 MB, half the traffic. The beams hold one number and not two: 2 MB.
- **Not** done: the last pictures in that format. Six bits are steps of 1.6%, and what is mixed in at a twelfth each time gets stuck in them: bands in dark haze. Their distances would need a picture of their own as well.
- Soft shadows ask four times and not five, and look softer (docs/LIGHT.md).
- Haze with 7 steps for 9 and beams with 11 for 14 (medium 6 and 8): the pictures before this one fill in what is left out, standing and walking looked at side by side.
- The solid things of the effects had three.js's own material: a table to read and the long sum for every light, on low too. Now they have ours.
- Garbage with three.js, heavy fight at the Weir, Teller: 77 KB a frame became 56. A quarter of all of it was a text that three.js makes for each sampler of each draw, to find out that it is the same as before (`engine/lean.ts`).

## When the card is slow

The dynamic resolution (`engine/drs.ts`) says how much room there is; the ladder (`engine/post/ladder.ts`) turns that into what goes, in this order, so that what nobody would miss goes before the picture gets coarse:

| Room, as a picture's side | What goes |
| --- | --- |
| just under 1 | streaks with 5 readings for 9, haze and beams with a quarter fewer steps, the air's fine half; smoke and dust that only fills the air (`roomFor` in `fx/particles.ts`) |
| 0.98 to 0.85 | the size, to 86% |
| then | reflections, contact shadows, the edge of the moon's shadow with fewer readings, the eye |
| to 0.72 | the size, to 76% |
| then | occlusion with fewer readings, six lamps a pixel for eight, no streaks at all, haze with half its steps |
| to 0.63 | the size, to 68% |
| then | no reflections, no contact shadows, four lamps |
| to 0.52 | the size, to 60%: the least on high and medium. On low there is less to give away, and it goes to 55% |

Down at once, up again one by one, each after 1.5 seconds of room to spare, twice as long each time it was too soon. A step is a uniform or a pass left out: nothing is compiled, made or resized (`bench/warm.mjs` goes up and down it). What would be seen going fades for a third of a second first. A pass joins with one line, `pipeline.ladder.add(name, levels, set, fade)`; its name has to stand in `LADDER`. On the next visit a tier lower (`tooMuch`). Never a warning, a spark of a blow, a wick, a pick-up, or anything of the hero's: they are not on it, and the effects, warnings and numbers among them, never go under 80% of the size.

The probe that picks the tier asks a slow card for a third of a second: a laptop's lies asleep at a fifth of its speed and used to be asked for 10 ms (`moreProbing`). And whoever draws three minutes of fights at full size within 1.7 ms (low) or 6 ms (medium) gets one tier more the next time (`hasRoom`).

## Loading

A first visit until the door opens, low level, code and interface included, on this machine (`bench/load.mjs`; the workers' own scripts, 195 KB in all, before as now, are not in its count).

| 25 Dec | Abbey | Weir | Field | School | Snow |
| --- | --- | --- | --- | --- | --- |
| Before the door opens: before | 13.5 MB, 90 files | 12.7 MB | 12.8 MB | 12.2 MB | 13.9 MB |
| now | **5.6 MB, 58 files** | 5.0 MB | 5.1 MB | 4.7 MB | 5.4 MB |

Two runs each, in turn, at a load of 3 to 4 on 4 shared cores, abbey, no graphics card:

| | 50 Mbit/s before | now | 5 Mbit/s before | now |
| --- | --- | --- | --- | --- |
| Everything for the door is here | 6.6, 6.1 s | 6.3, 6.5 s | 23.2, 23.4 s | **14.7, 14.5 s** |
| "Go in" can be pressed | 12.5, 12.0 s | 12.0, 11.7 s | 29.4, 29.6 s | **20.0, 20.7 s** |

On the fast line the computer is the slower half, so little is won there.

Until she stands on the first stair of a first night it is 7.7 MB (`bench/behind.mjs --mbps 5`): the coarse levels of the stone's normals and roughness come while the title is up and are waited for. With everything behind it a night fetches 14 to 18 MB, where the abbey's was 24.6: the other five heroes are fetched when somebody looks at them.

**What comes when** (`src/engine/files.ts`, `BEHIND` and `LATER` in `src/game/ids.ts`, the order in `src/main.ts`):

1. *The door*: code, the kit, the stone's colours and every picture of a body up to half its size, her, the common dead of the first stair, the small sheet of marks.
2. *Before "Go in" is answered*: the stone's normals and roughness at 256.
3. *Behind the title, or while she walks the first stair*: whoever stands near and is still missing, then the finest levels of her and the dead, of the effects, of the stone's colours; then the guest, the bell, the people of the house, the keeper; the stone's finest level only for a picture that can show it; the sheets of keepsakes last.

Nobody is seen to arrive. `Characters.lacks(g)` holds the night still as long as somebody who is not there yet stands in the picture or a few steps outside it: 0.0 s at 5 Mbit/s in the abbey, the Field and the Round. Shapes and pictures go to the card in small pieces, and every new body is drawn once out of sight (`Characters.rest`). `?still` and `?bench` fetch everything first, so pictures and counts are of the whole thing. `node bench/behind.mjs --mbps 5` plays it with a real mouse and fails if she is held, or if somebody never comes.

- **Pictures are taken apart when the game is built** (`apart` in `vite.config.ts`, `tools/splitktx.mjs`): the finest level, two thirds of a file, is a file of its own. `public/assets` keeps them whole. Without those levels a picture of the staged fight at 1920x1080 differs by 0.8 of 255 on average, 2.0 from close by (`bench/stage.mjs --door`). **A new body on the first stair goes into `APART_BODIES`** in `src/engine/files.ts`.
- **Models are packed by a way of our own** (`tools/squeezed.mjs`, `src/engine/squeeze.ts`, unpacked in a worker): places from the last triangles, normals from the faces, texture places from two neighbours, and only what the guess missed is kept. Nothing is lost: the build unpacks each file and takes the old packing if one byte differs. The abbey's kit 1352 to 888 KB, the common kit 366 to 246, the Mourner 377 to 271.
- **The marks** come as AVIF, 202 KB for 353 (`tools/art/icons/smaller.py`, to be run after `build_marks.py`).
- Tried and left: XUASTC, XUBC7, AVIF and stronger rate control for the normals. None was much smaller at the same error (287 KB as it is, 277 at 1.2 degrees; 129 as AVIF at 4.4 degrees, 120 as ETC1S at 16).

### On 24 Dec

At 50 Mbit/s and 30 ms, low level, on this machine, a first visit until the door opens. Before and now were measured in turn, with little else running; most of what is left of the wait is drawing in software.

| | Abbey | Weir | Field | School |
| --- | --- | --- | --- | --- |
| Download before the door opens: before | 13.7 MB | 16.3 MB | 16.8 MB | 15.5 MB |
| then | 5.8 MB | 6.8 MB | 7.1 MB | 6.4 MB |
| Ready to go in, before and then | 6.9 s, 5.2 s | | | |
| the same at 10 Mbit/s | 15.3 s, 8.8 s | | | |

All that a first night fetches in the end was 11.2 MB on 23 Dec, the other five heroes included; with the new look it is 15.4, and 11.9 before the door opens (`docs/BENCHMARKS.md`, "what the new look costs"). A later night fetches only hers.

- **Models were packed once more** when the game is built (`tighter` in `vite.config.ts`, unpacked in `engine/arrive.ts`), a third less; since 25 Dec that is only the way back if our own packing fails a file. The kits' texture coordinates are rounded to half a millimetre first, or their last digits are noise.
- **The finest level of the stone** (normals and roughness), two thirds of the textures, is a file of its own (`tools/splitktx.mjs`) and comes behind the open door, since 24 Dec only for a picture that can show it (over 1080 lines, or nearer than the camera stands by itself). Until then every reading is held on the levels that are there, by no more than it has to be; then it sharpens over ten frames. The texture on the card has its full size from the start, so nothing is made late. If it never comes the night goes on without it.
- It goes to the card two layers a frame, half a megabyte; all at once it was 5 MB in one.
- **The keepsakes' sheet** and the kindnesses' come as AVIF, half as large; the WebP beside it is the source and for browsers that can't (`tools/art/icons/smaller.py`).
- **One hero**, not six (`modelsWith` in `game/ids.ts`). The page's first line reads in the save who it is.
- **Keepsakes, kindnesses and portraits** come behind the door; the bar and the slot marks have a small sheet of their own (`tools/art/icons/build_marks.py`, to be run after `build.py`; a test says so).

`src/engine/files.ts` says which files a night needs before and which after; the loaders, the page and `test/perf/files.test.ts` read it. No file is fetched twice. Once the candle is out, or another notice hangs on her nail, the next place's files are fetched when the line is idle and wait in the browser's own store.

## A long evening

`bench/sitting.mjs` plays the real page with a real save: 14 stairs, abbey and Weir in turn, every lamp, the boss, the end, each stair a new page. All saves were written and read again. The save grew from 2 to 8 KB, everything in the store from 3 to 15 KB (the browser allows about 5 MB), memory after collecting stayed at 18 to 19 MB. Then 24 minutes of the heavy fight in the Field without leaving: 18.0 MB after four minutes, 18.5 after 24, no more elements or listeners than at the start.
