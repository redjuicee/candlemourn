# Benchmarks

Places side by side, loading and long evenings: `docs/PERFORMANCE.md`.

**No graphics card has run this game yet. The frame rate is not measured, on any card.**

## The test anyone can run

| Address | What it plays |
| --- | --- |
| `?bench=heavy` | the abbey, the Mourner, high, 30 s. `&area=weir` or `field`, `&class=ringer` (sexton, teller, bidder, eater), `&tier=low` or `medium` for another. |
| `?bench=all` | **20 s of each place with each of the five, 15 fights in about 8 minutes**, and one table at the end. `&tier=low` for another tier, `&seconds=10` to go faster. "Stop here" shows what there is so far |
| `?bench=tiers` | the round arena on low, medium and high, about two minutes |
| **`?bench=hall`** | **the Pouring Hall itself on low, medium and high, silent, about two minutes and a half with loading, and one table with a copy button.** The one address to give somebody with a real card who has three minutes |

`&mute` makes any of them silent, and stays on from one to the next. Make the window full screen (F11), plug the laptop in, close other tabs, leave it alone, press **Copy result**.

It plays the same fight every time: 76 of the dead around the Mourner, a new one for each that falls, all seven skills fired from a script, the Censer held down as a player holds it. Of those 76, about 62 stand inside the picture: the contract speaks of 60 on the screen. Interface and sound run as they do for a player. Five seconds to settle, thirty measured. The inside of the picture is always drawn at the pixels of 1920x1080 (1152x648 on low), whatever the window; dynamic resolution then lowers that as in play, and the result says how far.

The second line of a result says it all in one, and the browser's console has the same line: place, class, tier, average, 95%, 99% and longest time between frames, when the longest came and how much of it was the game's own work, the two numbers of the contract (share of frames within 16.7 ms, frames over 33 ms), sixtieths of a second dropped, resolution scale on average and at its lowest, draw calls, triangles. A long frame with little of the game's work in it was made by the graphics card, the browser or another program. In the big table `!` marks a missed limit and `*` a run that says nothing; the reasons stand below.

| Judged | Limit | How |
| --- | --- | --- |
| Work of a frame | 95% under 16.7 ms | the longer of main thread and GPU time. A 60 Hz screen rounds every interval to a refresh, so the interval says nothing about room |
| Frames in time for 60 fps | 95% | intervals under 17.7 ms: 16.7 and the wobble of a page's clock, whatever the screen's rate. A screen of 144 or 165 Hz has no refresh at 16.7 ms and shows 14 ms of work after 20.8 or 18.2: that interval counts as in time only when the frame's CPU and GPU work are known and both fitted in 16.7 |
| Worst | none over 33 ms | every interval of the test, none left out. On a 60 Hz screen one missed refresh is 33.3 ms and breaks it |
| Draw calls, triangles, GPU memory | under 300, 1.5 M, 1 GB | highest frame; memory is three.js's own count |
| Living enemies | 60 | on average over the test |
| Enemies in the picture | 60 | on average; the fewest is shown beside it. Between 45 and 60 the result reads "passed, but with fewer than 60 in view": the School has benches and water that keep some of them at the edge |

A pass that needed fewer pixels says so in its first line: PASSED, BUT ONLY AT A REDUCED RENDER SCALE.

"Not a valid measurement" is neither a pass nor a fail: software rendering, a hidden tab, a screen under 60 Hz, or fewer than all seven skills. **A pass on a faster card proves nothing about the target**, an RTX 3060 laptop, and the result says so. Rules: `src/engine/verdict.ts`, tested in `test/perf/verdict.test.ts`.

### What each pass costs the card, and how one run is read

`?bench=heavy` prints two more things under its result, and **Copy result** takes them along: `given up`, what the ladder had to drop and for how much of the time, and the table of the passes, milliseconds on the card for each by its name (middle and 95 in 100). `?cost` prints the table beside any other test, `?cost` alone puts it into `__cm.meter.text()`, `&cost=0` leaves it out. It asks the card for its own clock in one frame of four and takes the answer frames later, so nothing waits for it. A card or browser without timestamps says so (WebGL 2 has none to rely on: there only with `?cost`).

One run on a real card is enough to say where the time goes. Read it in this order:

1. **The verdict and `picture`.** "At 100% scale" and `given up nothing`: there is room, stop here. Else the rest says what the size and the ladder were spent on.
2. **GPU against main thread.** `GPU 95%` well under 16.7 ms while frames are late: it is not the card, and nothing in this table will help.
3. **`scene`** should be about two thirds of the sum, `shadow map` and `ways` each under a tenth of it. Is `scene` more, the lamps are the thing to look at (`lightsPerCell`); is `shadow map` more, it is triangles.
4. **What has its full size at any scale**: `over time`, `what stands`, `lay on`, `bloom`, `grade`, and with them `shadow map`. Their sum over the sum of all at 100% scale is `FIXED` in `engine/drs.ts` (0.18 is reckoned, not measured). Further off than 0.08 to 0.32: put the real one there. A run with `&scale=1` gives it cleanly.
5. **A pass that costs more than its row in docs/PERFORMANCE.md lets one expect**, by its share: that is memory, not arithmetic. A card short of memory speed shows it first in `lay on`, `combine` and `over time`, which read most.
6. **What a step of the ladder is really worth**: `&rung=0` against `&rung=99&scale=1`, and any number between; the shares it was reckoned with are in `LADDER` (`engine/post/ladder.ts`).

With `CHROME` set, `node bench/passcost.mjs` prints the same with readings and sums beside the milliseconds.

## On a development machine

```
npm ci && npx vite build
node bench/cost.mjs                  # the Pouring Hall quiet, in the staged fight and with sixty more dead: draws, triangles by who has them, memory, passes, main thread; --shaders: readings and sums written in each
node bench/run.mjs --tier high       # the same fight and rules; also --tier medium|low, --webgl, --seconds 30
CHROME="C:/Program Files/Google/Chrome/Application/chrome.exe" node bench/run.mjs   # with a real graphics card
node bench/warm.mjs                  # a whole run; fails if a pipeline, texture or target is made after loading
node bench/sweep.mjs --seeds 1,2     # 60 enemies in every room; fails if one breaks a budget
node bench/load.mjs --mbps 50        # download size, first paint, time until the game can start
node bench/behind.mjs --mbps 5       # goes in at once with a real mouse on a slow line: what comes behind her, whether she is held, whether somebody never comes
node bench/stage.mjs OUT --door      # the staged fight as it looks before the finest levels are there
node bench/spikes.mjs --dist /tmp/dbg --area weir --rare   # which functions make the longest frames of a night (or of the heavy fight, --mean for averages); needs --minify false
node bench/strict.mjs                # undefined shader maths, must be 0
node bench/passes.mjs --tier low     # what each pass of a picture costs, against the others
node bench/rough.mjs                 # missing files, a dead line, odd windows and scalings, a lost graphics card
node bench/smoke.mjs                 # real mouse input and a resize
DIST=/tmp/dbg node bench/alloc.mjs playOnly 600   # who allocates (or drawOnly 200); build with --minify false --outDir /tmp/dbg; FROM=name shows its callers
node bench/tris.mjs --class all      # what 40 s of the heavy fight draws in a wide window for each hero, the fallen included, and the memory
node bench/count.mjs                 # draws, triangles, passes, sprites and what they cover, in every place and job, for each of the six; --tier, --on orchard,gate
node bench/clear.mjs /tmp/x --class bidder --tier low   # pictures of the thick of it
node bench/first.mjs --class eater   # a first visit with a real mouse: when the door opens, what is fetched, whether anything is made late
node bench/peaks.mjs --dist /tmp/dbg --on snow --class teller   # the peaks of our own garbage and who makes them; needs --minify false
node bench/programs.mjs --area abbey,snow   # shaders and pipelines made before the door opens, and which of them twice
node bench/garbage.mjs --draw        # garbage a frame for each hero, ours alone and with three.js
node bench/firsts.mjs --list         # what is made, first drawn with, bound or sent for the first time in the middle of a fight, every place and class; --q ways=right,q,w,e,r
node bench/asked.mjs                 # each of the fifteen asked after in a crowd of fifty: garbage, draws, triangles, anything made late
node bench/long.mjs --class ringer   # single long frames of the main thread: a fight and the rare things (lamps, chests, doors, pages), the shortest of three runs
node bench/lamps.mjs --fight            # small lights in the list of a floor pixel, within its reach, and giving it anything, in every hall
node bench/quads.mjs [--tier low --w 1152 --h 648]   # how many pixels of floor a card shades for each one that is seen
node bench/late.mjs                     # what still comes over the line in a fight, and with CHROME what a real browser does in the one long gap of a first visit
node bench/leaf.mjs                     # a leaf of the almanack with a real mouse: board, lent things, closed and opened again, score, copy, home
node bench/sitting.mjs --stairs 9       # a long evening: stair after stair with a real save, then a long stay; sizes of saves and memory
# warm, tris, long and load take --area weir|field|school; garbage takes --on with places and jobs
node bench/roadcount.mjs --on abbey,field --round 3   # the Long Way Home: draws and triangles of every stretch, and whether anything is made late
node bench/hours.mjs --nights 10        # night after night, jobs, home and out in one tab: heap, listeners, three.js's counts; nothing may grow
node bench/strip.mjs /tmp/x/hit --n 12 --every 0.03   # a strip of pictures from one run, for looking at motion
node bench/views.mjs /tmp/now --dist dist   # 46 fixed views of every place, job and home, two runs of one build the same; --close for small things; --compare A B: side by side, brightness, colour, kelvin, and MOOD where a place has changed
node bench/passcost.mjs --scene         # every pass by name: size, MB, draws, what a pixel reads and reckons, MB read and written, and relative time in software; --scene the same by material, --from what each reads, --as 2560x1440 for another size without drawing it
DIST=/tmp/dbg node bench/alloc.mjs presentOnly 600   # who allocates; build with --minify false --outDir /tmp/dbg
```

With `CHROME` the timed run has the young heap every player has, so pauses for collecting garbage count; garbage is then counted in a second browser with a large one. Without `CHROME` the browser draws on the processor and frame times are neither valid nor judged. `run.mjs` also fails above 12 KB of garbage a frame from our own code. three.js adds about 39 KB, 64 before `src/engine/lean.ts`. In the game: F3 or `?debug`. URL options: `tier`, `seed`, `scene=arena`, `webgl`, `scale=0.6` (fixed render scale), `rung=5` (so many steps of the ladder taken, engine/post/ladder.ts), `bench`, `still`.

## Dec 24: what the new look costs, and what was given back

**Software drawing (SwiftShader) on 4 shared cores at 2.1 GHz. No graphics card has drawn this: no frame rate.** The same fight in the Pouring Hall every time, seed 1207, high, 1920x1080 (`bench/cost.mjs --n 0`, counted within minutes of each other; loading with `bench/load.mjs --rest`, 50 Mbit/s, a first visit).

| | Before the new look | First round | Second round | All of it together, with the varied crowd, the new walls and the light |
| --- | --- | --- | --- | --- |
| Draw calls, quiet hall / staged fight / sixty more dead (300) | 59 / 59 / 59 | 112 / 112 / 112 | 112 / 112 / 112 | 108 / 107 / 107 |
| Triangles, the same three (1.5 M) | 0.26 / 0.30 / 0.56 M | 0.92 / 1.03 / 1.59 M | 0.83 / 0.94 / **1.50 M** | 0.53 / 0.56 / **0.78 M** |
| of them in the fight: bodies / hall floor / kit, shadows included | 200 / 16 / 49 k | 482 / 286 / 213 k | 482 / 191 / 213 k | 186 / 191 / 136 k |
| Memory by three.js's count: all / textures and targets / shapes (1 GB) | 140 / 130 / 10 MB | 189 / 161 / 27 MB | 163 / 142 / 20 MB | 153 / 131 / 21 MB |
| The floor's own readings on a pixel, most: large pictures and small ones | 3 and 2 | 6 and 5 | 5 and 6; on bare stone, half of it, 3 and 4 | the same |
| Readings of the moon's shadow where no moon falls | 5, 10 at a seam | 5, 10 at a seam | 0, one small reading instead | the same |
| Main thread in the fight, least of eight: a step / all that shows / handing over | 0.06 / 0.29 / 2.2 ms | 0.06 / 0.33 / 2.2 | 0.06 / 0.32 / 3.3 | 0.06 / 0.36 / 2.9 |
| Laying the floor on the main thread | none | 0.35 to 0.5 s | none: the worker does it | none |
| Download until “Go in”, code and interface included | 6.0 MB | 25.1 MB | 11.9 MB | 12.9 MB |
| Everything a first night fetches, all six heroes included | 12.3 MB | 33.1 MB | 15.4 MB | 16.5 MB |
| Pictures of the five painted bodies | none | 14.9 MB | 2.6 MB | 2.6 MB |

“Sixty more dead” stand beside the dozen or so that the hall has by itself. After the second round they were at the limit; now they take half of it, because who stands further off is drawn with the lighter bodies. The new look's draws are the kit's: some fifty more kinds of things stand about. Handing over differs by a millisecond between runs of the same build.

**Processor time of the software renderer**, staged fight, 1280x720: the scene without shadows 8110 and 8080 ms, of it the hall's floor 4450 and 4300, the marks on the floor 410 and 380, the warnings over them 370 and 450. That is no difference: the noise is about 5%. This renderer draws four pixels at a time and spends most on what every pixel does (small lights 1360 of 5850 ms at 960x540). So what the fewer readings are worth is **not known** before a real card has said so.

- **The floor** asked for the pictures of wax on every pixel. Now a small sheet (110 KB) says how high wax or water could stand from anywhere within reach; where the stone is higher, 51 to 53% of the hall, nothing of theirs is read, and colour, normal and rounded edge only where wax really lies (13 to 15%).
- **Its triangles**, 318,000 to 218,000: a cobble has one shoulder in place of an arris and a rim (24 for 40), a drop of wax of three pixels is a cone. A corner is 24 bytes, not 48. The flags are what they were, to the pixel.
- **Marks and sprites** end where their shape ends, where a wall hides them, and in the corners of round ones: `discard` alone lets the card work on to the end. A warning that no other touches does not go through the list of the others.
- **Pictures as large as they are seen.** From where the camera stands a metre is 110 pixels at 1080 lines, 190 at the nearest zoom; a painted body had 300 to 450 texels to a metre at 1024. The dead have 512 now, the Mourner 1024 for colour, and colour and surface are ETC1S (`tools/art/hi/slim.py`, to be run after every `ship`). Normals stay UASTC: ETC1S turned them by 9 degrees on average.
- **The stone's finest level** (4 MB) is fetched only when a picture could show it: more than 1080 lines, or somebody who comes nearer (`Surfaces.seenFrom`). At 1080 lines from the usual distance only the lower edge of the picture would read a trace of it; without it every reading is pushed 0.2 of a level up. Seen side by side the wax glints a little less: 0.6 of 255 on average, over 12 on 0.5% of the pixels.
- **One unpacker** for stone, bodies and effects, where there were four, each with half a megabyte of code and four workers.

**The same picture?** Staged fight at 1280x720, before and after each step, out of 255: the floor 1.0, 0.6 and 0.8 on average (quiet, wide, near; over 12 on 2.1, 1.2 and 1.4% of the pixels, all on the rims of cobbles, bricks and drops); shadows and marks 0.000; bodies' pictures 0.14, 0.24 and 0.72 (over 12 on 0.2, 0.3 and 0.9%); the floor's breaks at 512, 0.00, 0.02 and 0.06. All together at 1920x1080: 1.1, 0.8 and 1.7, over 12 on 2.2, 1.5 and 3.1%.

`?bench=hall` was run through here once, two seconds a tier, to see that it goes from tier to tier and ends in its table. With 76 of the dead in the hall high had 121 draws, 1.30 M triangles and 163 MB. Its times mean nothing.

## Dec 24, night: less work for the card

**Software drawing (SwiftShader, 4 shared cores); no graphics card has drawn this, so no frame time and no frame rate.** It draws four pixels at a time, works out what a branch leaves out, and so shows little of these savings: they are counted from the lists, the shadow rows and the shaders. What a card gains by them is **not known**.

| Pouring Hall, staged fight, high | Before | Now |
| --- | --- | --- |
| Small lights in the list of a floor pixel / within its reach (`bench/lamps.mjs`) | 7.83 / 6.71 | 7.65 / 6.65 |
| the same, twelve halls on average | 6.75 / 5.50 | 5.82 / 5.11 |
| Readings for them, a pixel: fight / halls | 36 / 30 | 15 / 12 |
| Readings for the haze, a pixel of its quarter picture, at most | 145 | 82 |
| Readings of a pixel of smoke | 4 | 3 |
| Readings of the beams' two blurs where no beam is near | 10 and 10 | 5 and 5 |
| On low: triangles of floor in the picture / pixels shaded for each one seen | 183 k / 1.97 | 101 k / 1.71 |
| Pictures of keepsakes and kindnesses, behind the door | 1912 KB | 1081 KB |

Processor time of the software renderer, the same fight at 1280x720, least of three, both builds one after the other (`bench/cost.mjs`): the small lights 2910 and 1520 ms, the scene without shadows 8120 and 6620, all passes 10.7 and 8.7 s. The first of these builds alone had taken 6890 and 7600 for the scene an hour before, so the lights are a finding and the rest is not much more than the noise. Our own garbage 7.7 and 8.0 KB a frame, the same within what two runs differ by; the lists of lights 0.12 and 0.11 ms of the main thread.

- **Small lights** (`engine/lights.ts`, `engine/shine.ts`): the list of a tile is one texel, a light is one texel, both rays of its shadow are one texel. A light behind a face is not asked for its shadow, one in the dark not for its sum. The sum is three.js's own GGX with what stays the same from light to light worked out once.
- **The moon's sum** is left out where the moon does not fall: nine floors in ten of the abbey.
- **Order of drawing** is right as it is: 1.04 pixels of floor pass for each one seen. What costs are the edges of triangles, 1.64 shaded for one seen at 1920x1080. Lighting the floor afterwards from kept normals and colours would save that for the lights only, and pays for it with two more pictures of 16 MB each; worked out, not built.
- **The same picture**: 1280x720 quiet, wide, near and four halls at 960x540, before and after: 0.011 to 0.015 of 255 on average, over 12 on at most 0.001% of the pixels; medium and low on WebGL 2 0.012 and 0.010. The low tier's lighter floor by itself: 1.7 and 1.1, over 12 on 4.5 and 2.9%, all on the rims of stones.
- **Not found**: the one long gap on a real card's first visit (60 and 43 ms). In the fight of the Pouring Hall nothing is made, bound, sent or first drawn with (`bench/firsts.mjs --on abbey --class mourner --q at=pouring`), and nothing comes over the line. So it is the driver's or the browser's. `CHROME=... node bench/late.mjs` lists every task over 12 ms of all threads, the graphics process's too, with its second.

## The five heroes

High level, 40 s of the heavy fight, every two seconds counted, the fallen included. Software renderer, so counts only.

| | Most draw calls (300) | Most triangles (1.5 M) | On average | Our garbage a frame (16 KB) |
| --- | --- | --- | --- | --- |
| Mourner | 91 | 0.90 M | 0.74 M | 7.6 KB |
| Ringer | 95 | 0.79 M | 0.72 M | 7.7 KB |
| Sexton | 98 | 0.86 M | 0.72 M | 9.0 KB |
| Teller | 95 | 0.86 M | 0.74 M | 9.5 KB |
| Bidder | 96 | 0.71 M | 0.65 M | 9.3 KB |

GPU memory by three.js's own count, at 1920x1080 on high with all five bodies loaded: 140 MB, of which 130 are textures and targets and 10 are shapes (limit 1 GB). The browser's own picture buffers are not in it.

Only whoever goes in tonight is loaded. The other five come while somebody is being picked, before anything moves, and each is drawn once out of sight, so nothing is made in play (`node bench/first.mjs` checks it with a real mouse).

## Every place and small job, six heroes (23 Dec 2026, afternoon)

Counted on a **software renderer** (SwiftShader in headless Chromium, four shared server cores at 2.1 GHz); no frame rate. `node bench/count.mjs`: 76 of the dead alive, all skills, 20 s, a sample every 2.5 s. The most of any hero. On high 23 passes, medium 20, low 14, everywhere. The small jobs have the same crowd in them, and never end while they are counted.

| Most at once | Abbey | Weir | Field | School | Toll House | Quarry | Orchard | Sea Gate |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **High**: draw calls (300) | 97 | 133 | 131 | 67 | 100 | 92 | 101 | 103 |
| triangles (1.5 M) | 0.80 M | 0.69 M | 1.04 M | 0.43 M | 0.79 M | 1.01 M | 1.20 M | 0.85 M |
| heaviest of the six for triangles | Teller | Sexton | Mourner | Mourner | Mourner | Mourner | Mourner | Mourner |
| **Medium**, Sexton: draws / triangles | 78 / 0.76 M | 104 / 0.62 M | 98 / 0.86 M | 64 / 0.38 M | 78 / 0.64 M | 72 / 0.79 M | 77 / 0.86 M | 81 / 0.69 M |
| **Low**, Sexton: draws / triangles | 72 / 0.42 M | 98 / 0.39 M | 92 / 0.51 M | 58 / 0.25 M | 72 / 0.37 M | 66 / 0.47 M | 71 / 0.63 M | 75 / 0.46 M |
| Sprites in the picture | 3290 | 3420 | 3760 | 3160 | 3150 | 3240 | 3320 | 3230 |
| **Sprites cover, in whole pictures**, heaviest second: before | 7.7 | 7.0 | 7.0 | 5.1 | 6.5 | 6.8 | 7.8 | 6.1 |
| now, high | 3.8 | 3.6 | 3.9 | 3.4 | 3.6 | 4.9 | 4.2 | 3.5 |
| Marks on the floor cover | 6.0 | 4.3 | 5.3 | 4.0 | 5.0 | 5.5 | 5.9 | 4.3 |
| Our own garbage a frame, Teller / Sin-Eater (12 KB) | 7.4 / 7.3 | 8.7 / 8.3 | 7.5 / 7.3 | 7.3 / 5.9 | 10.7 / 8.4 | 9.6 / 9.4 | 10.6 / 7.7 | 8.3 / 7.4 |
| Main thread: a step / a step and all that shows, Teller, ms | 0.09 / 0.61 | 0.09 / 0.88 | 0.08 / 0.62 | 0.07 / 0.67 | 0.10 / 0.60 | 0.09 / 0.60 | 0.10 / 0.59 | 0.09 / 0.63 |

Draws and triangles are the most of all six heroes. What sprites and marks cover now was counted for the Mourner, the Sexton and the Teller, who covered most before. Memory by three.js's own count at 1920x1080: 142 MB at the School, 140 in the Orchard and at the Sea Gate on high (133 of it textures and targets), 111 in the Field on medium, 47 on low.

What stood out and what became of it:

- **Smoke and dust** were nearly all of what sprites covered, the Sexton's most. They are drawn as eight corners, not four (17% less of nothing), the faint end of a puff is not drawn, and past a certain thickness of the air what comes on top is mostly left out. It looks the same: it was already as thick as it gets. On low the air holds half of that: 3.1 pictures became 2.4 in the abbey.
- **Marks on the floor**: eight corners as well, a sixth less.
- **Garbage**: the Sin-Eater 9.4 to 7.3 KB in the abbey, 11.4 to 8.3 at the Weir; the Orchard 12.6 to 7.7, the Toll House 12.3 to 8.4: small lights handed over a dozen numbers each. What is left is spread thin. Most of it at the Toll House is the dead looking for the gate and for her.
- The school's fog, the blossom, the wave, the Table, the frost and the map of the parish did not stand out in any count.
- Longest frame of our own in a scripted night at the School: 7.6 ms, talking to Bess (her page is measured to fit); 6.0 when eighty fall at once; one in a hundred over 1.95, the middle one 0.60.
- WebGL 2 at low: the School, all four jobs and the Sin-Eater make 0 pipelines, shaders, textures and targets after loading; on WebGPU at high the first night, nor buffers.

`node bench/clear.mjs /tmp/x` makes pictures of the thick of it, to see whether she and the warnings can be told at a glance.

## Dec 24, third round: the other halls of the abbey

**Software drawing again (SwiftShader, 4 shared cores): counts, no frame times.** `bench/spots.mjs`, seed 1207, high, 1920x1080, the same places before and after.

| Where | Draws before / now | Triangles before / now |
| --- | --- | --- |
| Pouring Hall, staged fight (1280x720) | 105 / 105 | 641 / 638 k |
| First stair, by the tombs | 67 / 84 | 154 / 239 k |
| Well | 69 / 94 | 202 / 386 k |
| Well, behind a pillar | 69 / 95 | 241 / 365 k |
| Belfry | 74 / 97 | 202 / 312 k |
| Row of Names | 67 / 90 | 277 / 399 k |
| Before the Ninth Stair | 74 / 97 | 171 / 303 k |
| Keeping | 55 / 67 | 174 / 229 k |

- **Memory** by three.js's count: 153 to 169 MB, in every hall alike, because everything is there before the door opens. Six more floors are about 10 MB of corners and 6 of the sheet that says how high wax and water stand. A corner has 20 bytes and not 24, and its number 2 and not 4.
- **Before the door opens** 11.5 MB come instead of 12.9 (`bench/load.mjs`, low, first visit): the Chandler, the Tollman and Osmer (1.7 MB) are fetched while the title is up, drawn once out of sight and awaited before anybody goes in, so nothing of them is made in play. The new pieces add 0.4 MB to `kit_abbey.glb`.
- **Laying the floors** is the worker's work: 1.1 to 2 s on this server for all seven, 0.35 to 0.5 of it the Pouring Hall. The page waits for it only if everything else is quicker.
- **A body's pose** is read from the bones 11 times a corner and not 38 (`posing` in `characters.ts`); not measured on a card.
- WebGL 2 at medium: 61 to 79 draws, 117 MB; low: 73 to 87 draws and 0.23 to 0.38 M triangles, 92 MB at 1280x720. Nothing missing in the pictures.

## Dec 24, before the morning: what all of the night costs together

**Software drawing, 4 cores at 2.1 GHz shared with other work at a load of 20 to 40: counts only, no frame times and no frame rate.** Everything of the night is in it: weather, company, habits, new rooms, the road, the Notice.

**Draws and triangles at high** (`bench/count.mjs --q "odd&with=ringer&weather=2"`, the Mourner with the Ringer along, second weather, 12 s; `bench/roadcount.mjs --round 3`; `bench/noticecount.mjs`). Limits 300 and 1.5 M.

| | Most draws | Most triangles |
| --- | --- | --- |
| Abbey / Weir / Field | 93 / 136 / 122 | 0.85 / 0.79 / 1.06 M |
| School / the Round, thick snow | 71 / 108 | 0.54 / 0.58 M |
| The road through the Field, fullest stretch / last gate | 104 / 97 | 0.65 / 0.72 M |
| The road through the abbey with the Ringer along, the same | 110 / 95 | 0.64 / 0.54 M |
| The Notice: feast / Keeping / way out | 94 / 60 / 58 | 0.49 / 0.45 / 0.44 M |

On the road and at the Notice there were 1 to 8 and 7 to 29 of the dead up when it was counted. Memory by three.js's own count is 53 to 64 MB at these small windows, 45 to 48 of it textures. At 1920x1080 it was not counted again (142 MB in the afternoon; the largest thing that is new, the sheet of roofs for the rain, is 0.1 MB).

**Our own garbage in the hardest fights** (`bench/peaks.mjs --plain --n 12 --q "odd&with=ringer&weather=1"`: every kindness as often as it can be taken, the Ringer along, first weather), KB a frame, least, middle, most of twelve stretches. Aim 14, limit 16.

| | Abbey | Weir | Field | School | The Round |
| --- | --- | --- | --- | --- | --- |
| Mourner | 10.3, 11.6, 18.5 | 9.2, 10.8, 12.1 | 8.9, 9.7, 28.8 | 4.1, 5.1, 6.7 | |
| Ringer | 10.2, 11.1, 12.2 | 8.2, 9.1, 11.4 | 8.7, 9.6, 10.8 | | |
| Sexton | 10.8, 12.0, 14.9 | 9.1, 10.9, 15.6 | 9.1, 9.9, 13.6 | | |
| Teller | 10.9, 13.1, 16.7 | 10.6, 12.0, 28.8 | 12.1, 12.8, 13.4 | | 7.2, 9.5, 12.5 |
| Bidder | 8.8, 10.5, 11.9 | 9.4, 10.3, 12.4 | 9.9, 10.9, 12.6 | | |
| Sin-Eater | 19.0, 20.2, 22.0 before, 12.3, 13.4, 13.7 now | 8.8, 9.5, 10.2 | 8.7, 9.3, 10.3 | | |

Empty places were not counted.

- **The Sin-Eater in the abbey, mended.** `Fx.showBodies` made one object for each of the fallen in every picture, 8.6 KB a frame: how much of a wick is left went to a small function that the browser does not fold in there. Whoever has lain for a sixth of a second has no wick and nothing else to show, and is passed over now, in every fight.
- That fight has 700 of the fallen because Hot Chestnuts, taken three times, kills as fast as this test sends new ones: 180 a second, each setting off the next. A night's crowd comes to an end, this test's does not. With five kindnesses (`odd=few`): 5.9, 8.8, 11.2.
- **Over the limit in single stretches**: the Mourner and the Teller in the abbey (18.5 and 16.7), and the Mourner in the Field and the Teller at the Weir with 28.8 in one stretch of twelve, all in the first six, when the browser is still compiling. The 28.8 are 17.4 KB over their neighbours both times, 4.4 MB at once, which is the size of this test's unpacked code; that it is a copy of it is a guess. On the machine at its fullest the Teller had 37 and 66 in two stretches in the abbey, and 11 to 16 in the other ten. Not found out further.
- The Notice's feast: 10.9 KB once the browser has compiled it (57 in the first five seconds, 18 in the next).
- A controller plugged in adds 18 bytes a picture of our own, 1.2 KB in browsers that make its list anew at every look (`bench/padbytes.ts`). It was not in the fights above.

**Loading.** Packed as the page sends it, in MB; before the door opens with one hero, and everything a night there fetches.

| | Abbey | Weir | Field | School | The Round |
| --- | --- | --- | --- | --- | --- |
| Art before the door | 3.9 | 4.8 | 5.1 | 4.5 | 4.7 |
| Behind the door | 2.5 | 3.8 | 4.0 | 3.5 | 3.5 |

A night in the Field is 7.1 MB until "Go in" and 11.7 with all that comes behind the open door (`bench/load.mjs --rest --area field`); one in the abbey 5.9 and 11.1; with all six heroes, every picture and all the code an abbey night is at most 12.8 (limit 14). Everything there is: 24.4 MB (limit 30). The title stands after 0.5 s from 10 KB of code of its own. The game's code behind it grew from 738 to 863 KB packed in this night; the plates of the story and the Notice's art are files of their own and come when they are wanted. The road's rules, pages and art (about 40 KB) could be too.

**Nothing late.** `bench/warm.mjs --short --area ... --q "weather=1&rooms"` on WebGPU at high, a lamp, everything the effects of a place can show, its rooms of some nights and what is done in them, home and out: 0 pipelines, shaders, textures and targets in all five with the first weather, and with the second in the Weir, the School, the abbey and the Field; on WebGL 2 at low 0 as well at the Weir in the rain and in the Round's second weather. Not run: who keeps the candle, whom `--short` leaves out. The road from the first stretch to the last page through the Field and the abbey, and the Notice from the Porch to the road: 0 of everything.

**Hours in one tab** (`bench/hours.mjs`, new: nights, jobs and the Notice one after another with the door home and out in each): on low, one page after another. After four times in and out of the Late House with a fight after each, three.js held no more shapes, textures, targets or programs than before, in any of them.

| | Abbey | Weir | Field | The toll | School | The Round |
| --- | --- | --- | --- | --- | --- | --- |
| Heap, MB, and grown over the four | 21.8, 0.8 | 22.3, 0.3 | 22.5, 0.8 | 19.2, 0.5 | 22.4, 0.8 | 23.1, 0.9 |
| Shapes / textures / programs of three.js | 114 / 29 / 42 | 134 / 34 / 50 | 129 / 29 / 44 | 60 / 27 / 38 | 129 / 34 / 46 | 144 / 31 / 44 |

Fourteen times in and out in one page: 18.1 MB after the first, 18.7 after the second, 19.3 after the ninth, 19.5 after the last; 5,160 parts of the page from the second on, 421 listeners always. **Not finished**: the ten nights in a row, the Wake, the road and the Notice in this test (the time ran out; `--from` goes on)

**Low on WebGL 2**: looked at, at 800x450 and 960x540: the Weir in the rain, the Round in its still night, and four halls of the Notice. Everything stands where it does on high, signs on wet stone and on ice are plain, and the stone is wet; streaks of rain are not drawn on low, by design (`WeatherAir`). 25 to 49 draws, 0.09 to 0.29 M triangles, 51 MB. The abbey's, the Field's and the School's weathers were not looked at on low, nor the road.

## The night to Dec 24, last batch: what the picture spends its time on

Counted and worked out; **no graphics card, no frame times.** The heavy fight, 76 of the dead, the Sexton, high, 10 s (`bench/count.mjs`), 23 passes everywhere:

| | Abbey | Weir | Field |
| --- | --- | --- | --- |
| Draw calls / triangles at most | 94 / 0.80 M | 130 / 0.69 M | 121 / 1.01 M |
| Sprites cover / marks on the floor cover, in whole pictures | 3.5 / 4.3 | 3.5 / 3.0 | 3.7 / 3.6 |

Readings of textures for a picture of 1920x1080 at high, by reading the passes; the most there can be, where eight flames meet:

| Pass | Pixels | Readings a pixel | In all |
| --- | --- | --- | --- |
| Scene | 2.1 M | up to 60: eight flames at 5 each, stone 5, the moon's shadow 5 to 10 | 120 M |
| Haze | 0.5 M | 12 steps, each the sky and four flames at 5: 250 | 130 M, now 105 M |
| Ambient occlusion and its blur | 0.5 M | 24 | 12 M |
| Effects | 2.1 M, seven to eight deep | 2 | 32 M |
| Combine, bloom, grade, last | 2.1 M and less | 4 to 13 | 45 M |

Two savings that are not seen:

- **A depth without a matrix.** Every pixel of every spark, puff and mark on the floor asked how far the wall behind it is, by a whole matrix and three divisions, and they lie seven deep; so did each of the 14 readings of the ambient occlusion. A camera's matrix has six numbers that are not nought. One division and one sum now (`Pipeline.metres`), the same to the last digit (`test/engine/unproject.test.ts`). All tiers have it, low most.
- **Haze looks up one ray of a flame's shadow, not two** (`LightGrid.shadow`, `coarse`). It is blurred twice afterwards.

What was put in for it, one reading on every pixel of floor: `engine/feet.ts`, a sheet of 25 KB sent each frame. Medium and high also have the stone's highlights spread where its texture is finer than a pixel (four derivatives), and the snow's lean and glint (sums only). Low has neither.

**Peaks in the abbey, found.** With a fight that is the same every time (`bench/peaks.mjs --plain`; the sampler makes the browser compile anew and the next count pays for it):

- `num()` kept every number ever written in a list, at its own place. A blow of 9000 made the list 9000 long, and each harder blow made it anew: this was the unexplained peak of the figures over heads (6 KB a frame for the Sexton, 14 and more for the Bidder). Large ones share 512 places now.
- The first body to fall in a new way (burnt, rung, thrown) sent `Characters.write` back to slow code for a second, where every fraction of a hundred poses is an object. Falling is a function of its own now (`fall`).
- The Sexton in the abbey, least, middle and most KB a frame: 7.1, 11.0, 21.5 before, 10.5, 12.0, 14.6 now (the first twelve stretches, which are the dearest).

## The evening of Dec 23: what comes late, garbage, and the twelve asked after

Counted in the software renderer, so no frame times.

- **First times** (`bench/firsts.mjs`): for each fight every frame is handed to the card and the script notes what is made, first drawn with, bound or sent after loading. Nothing, in the abbey with all six, at the Weir with the Mourner, the Ringer, the Sexton and the Teller, and with the Bidder in the abbey (her skills both ways), the Field and the School. Not run: the Bidder and the Sin-Eater at the Weir, the other five in the Field and at the School. The one small stutter that a real card showed with the Bidder is therefore not a late pipeline, texture, mesh, binding or sound; what made it is not known.
- **Our own garbage a frame** in the heavy fight with all of `docs/NIGHTS.md` in it (`--q odd`, the least of four counts, limit 12 KB): the Teller in the abbey 15.1 KB before and 11.2 now, the Bidder there 12.0 and 9.8, the Teller at the Weir 10.5 and at the School 5.3 now. Single counts still reach 12 to 19. What went: fractions handed one by one to functions too long to be put in where they are called (`burst`, `ring`, `stamp`, `chips`, `flame`, `playAt`, `damage`, a kit's `patch`, the figures over heads). They go over in small arrays now, as `Particles.spawn` did.
- **The twelve asked after** (`bench/asked.mjs`), each in their own hall with fifty of the dead round her, the Mourner, a 2:1 window: 6.6 to 9.4 KB of garbage (Edwin the most), 59 to 132 draw calls and 0.29 to 0.51 M triangles (the Field the most), nothing made late.

## The night to Dec 24: peaks of garbage, the first code, bad luck

Counted in the software renderer on four shared server cores with a load of about 20. No frame times.

**Peaks.** `bench/peaks.mjs` counts the heavy fight in twelve stretches of 250 frames, everything of the nights in it (`odd`) and the Ringer along, high level, and says who made the heaviest stretch. KB a frame of our own, least, middle and most:

| | Before | Now |
| --- | --- | --- |
| The Round: Mourner | 3.3, 5.4, 10.2 | not counted again |
| Ringer | 3.6, 6.0, 11.0 | not counted again |
| Sexton | 4.2, 5.7, 13.5 | 3.4, 4.1, 9.1 |
| Teller | 4.1, 6.5, 12.7 | not counted again |
| Bidder | 5.5, 8.6, 14.1 | 4.2, 5.3, 10.2 |
| Sin-Eater | 3.5, 5.1, 13.1 | 2.8, 3.8, 9.4 |
| The abbey: Sexton | 8.1, 11.2, 17.9 | 7.4, 10.4, 17.7 |
| Bidder | 8.1, 10.6, 28.2 | 7.4, 9.9, 15.5 |
| Sin-Eater | 8.4, 10.0, 12.4 | not counted again |
| The Weir: Teller | | 7.1, 8.6, 11.7 |
| The School: Teller | | 3.5, 4.6, 9.9 |

- What was ours and is gone: the lights and coals that lie in the snow (nine flames each, 3.7 KB when several lay there), whose breath it is, how far the next wall is (0.6 KB in every fight), the glow of the crowd, the clods round a grave, and the two fractions of every pose (0.9 KB, after the counts of this table).
- The Bidder's 28 KB in the abbey were the figures over heads (`Numbers` in `ui/world.ts`), 16.6 KB of them in one stretch when a crowd is struck at once: their ages and places are whole numbers now. Under the sampler that function still stands first in that one stretch, with 14.5; why is **not known**.
- The rest of a high stretch is the browser's compiler: when a thing happens for the first time in a page, a function that had been compiled without it runs slowly for a while, and every fraction in it is an object. It passes.
- **Under 14 KB in every stretch: the Round for all who were counted, the Weir and the School for the Teller. Not in the abbey, for the Sexton (17.7) and the Bidder (15.5).** The Field was not counted.

**The abbey, counted again** (same fight, `--q "odd&with=ringer"`, software renderer, four shared cores at a load of 50). KB a frame, least, middle, most of twelve stretches: the Sexton 11.4, 13.3, 18.1 before and 9.8, 12.0, 15.7 now (one stretch over 14, it was three); the Bidder 8.5, 9.7, 12.0 now (15.5 in the table above). What went, all of it fractions handed over one at a time: where a blow lands (`struck`), where a flame goes out (`goesOut`), every open grave in every frame (`pit`, 1.5 KB once the compiler had stopped folding it in), where names and dishes stand in the picture (`Projector`), the simulation's dice (`Rng`, the same numbers as before). What is left in the Sexton's highest stretch is spread thin, nothing over 1 KB: the drawing of the crowd (`Characters.frame`, 0.8 on average, not found out why), sounds, which the browser wants new objects for each time (0.7), blows (0.5).

**First code.** The title page came with the whole interface and the game's words, 423 KB packed, before anything could be dressed. It is a file of its own now (`src/ui/title.ts`), 10 KB; the rest comes behind it as before, 738 KB and three.js 329. `test/perf/files.test.ts` fails when somebody lets the game back in.

**Programs.** `bench/programs.mjs`, from the address to "Go in": five pipelines, among them the three largest (stone, bodies, the dead), were made twice. three.js 0.188 prepares pipelines for a picture without a depth buffer when the window has none, whatever it draws into; so what was made ahead was never used, and the first picture made them again, one after another. Now the abbey on low makes 24 where it was 29 (high was 31), the Round 26 where it was 31, none twice, and all but one (which scales textures down) are drawn with. How many seconds that is on a real card is not known; the largest shaders are the slowest to make, so it should be the best part of what a first visit gains tonight. Nothing is made late: `bench/warm.mjs --area snow --tier low`, 6157 steps, 0 of everything.

The door also waited up to four seconds for the last sounds; it is 0.8 now, because somebody still has to press the button.

**A long evening** (`bench/sitting.mjs --stairs 5 --minutes 12 --area snow`): five nights through the five places, a page each, 20.2, 21.9, 22.0, 22.3 and 22.7 MB in use, no more parts of the page or listeners, saves 9.6 KB in all. Then twelve minutes of the heavy fight in the Round in one page: 17.3 MB at first, 21.1 after four minutes, 21.3 after eight and after twelve; listeners 366 and then 362. The script did not finish Perrin, who does not come to her; it goes to him now, which has not been run again.

**Not looked at**: low beside high in the five places. The queue for pictures was too long.

**Milliseconds** (`bench/spikes.mjs --mean`, the Round, Sexton, everything of the nights, the Ringer along, main thread without handing over the draw, one 2.1 GHz server core): a step 0.25, everything shown 0.73. Most of it: the walls round the small lights 0.20, poses 0.13, the thoughts of the crowd 0.10, its pushing 0.04. The snow, how deep it lies under each of them and what is trodden, is 0.03; the map of it that goes to the card did not show at all. Company is 0.01: whom each of the dead is after. Longest frame of 1200: 2.8 ms, one in a hundred over 2.5. There was nothing here worth taking out. Those asked after were not measured.

**Bad luck.** `node bench/rough.mjs --only kept,hour,later`:

- **Storage forbidden or full**: the page was loaded again for the second night, and it was the first one again, for ever. What cannot be written down goes along with the tab now (`src/engine/carry.ts`, in the page's place in the history), with whoever went in, straight past the title. Closing the tab still loses it, and the game says so.
- **An hour in another tab**: the game stands still and goes on where it was. **Nothing arrives behind the open door** (the finest stone, the keepsakes' pictures): the night goes on without them.
- **The graphics card lost twice within ten minutes**: the tier is noted as too much for the card, so the next start draws less, and it says so. A tier somebody chose is left alone.

## Single long frames

What was found that could make one, and is gone. Times on a busy four-core machine, so two to four times a laptop's.

| What | When | Cost |
| --- | --- | --- |
| The mix, with three stone rooms for the echo (24 + 53 + 100 ms, all in one task) | in the middle of play, whenever the sounds were not baked within 4 s of the end of loading | 177 ms |
| Reading a style for the width of a loot label, which styles the whole page | each time a keepsake with a new name fell | 11 to 20 ms |
| Unpacking and styling the first loot label (three stand behind the loading screen now) | the first find | not measured alone |

The rooms are baked first now and the mix always stands before the door opens. What is left is the browser's own: collecting old garbage from loading (13 MB of live objects), and other programs.

## Dynamic resolution

Steers to 12.5 ms of GPU time below full size, and keeps full size up to 14.4 ms (13.3 on a 144 Hz screen, where a picture that misses the second refresh waits for the third), because the smallest step under it is already stretched and softer. Simulated with 3% noise, a card that needs 12 to 13.6 ms at 60 Hz stays at full size without a late frame, where it was drawn at 92 to 96% before. An answer from the GPU comes frames late, so each carries the scale it was measured at and one from before the last change is thrown away. Without GPU times it can only try: one step up, watched for half a second, taken back at the first late frame, and the wait before the next try doubles from 6 s to 2 minutes. In the simulated card of `test/perf/drs.test.ts`, a load that jumps from 9 to 22 ms costs at most 5 late frames with a timer and 12 without, at 60, 120 and 144 Hz, and does not fall more than 0.04 below the scale that was needed.

Without GPU times a frame that is late for some other reason looks the same as one the card was too slow for. When a few in 300 (3 to 90) go on being late at the lowest scale, 300 frames at full size are counted against them. If full size is no worse it stays, and from then on only clearly more late frames than usual lower the picture. If it is worse, it is dropped after about ten frames and tried again after 30 s, a minute, two, four, at most eight. Simulated, 8 ms of work with 1 to 5 late frames in a hundred: small for 7 to 119 s of the first three minutes and never again, where it was nearly all of the time.

Not known: laptops lower the graphics card's clock when it has little to do, which makes GPU times look long. Dynamic resolution may then draw smaller than it has to. Look at the scale in the first real result.

## What each tier draws

All switches are in `src/engine/quality.ts`; nothing else decides what a tier costs.

| | low | medium | high |
| --- | --- | --- | --- |
| Largest inside, lowest scale | 1152x648, 55% | 1920x1080, 55% | 2560x1440, 50% |
| Light on stone and bodies | Lambert and one Blinn-Phong highlight | full model (GGX) | full model |
| Flames and torches for each pixel | 3 | 6 | 8 |
| Lights whose shadows follow bodies | 1 | 3 | 6 |
| Moon shadow | 1 map of 1024, 1 sample | 1 of 2048, 5 samples | 2 of 2048, 5 samples |
| Triangles of models | 40% in the picture and in shadows | all, 40% in shadows | all, 40% in shadows |
| Second normal map on stone | no | yes | yes |
| Ambient occlusion | none | half size, 9 samples | half size, 9 samples |
| Haze (docs/FINISH.md) | quarter size, 4 steps, no flames near by | quarter size, 7 steps, 3 flames | quarter size, 9 steps, 4 flames |
| Effects | three quarters of the size, half the particles | three quarters, 80% | full, all |
| Bloom | 3 levels from a quarter of the size | 5 from half | 6 from half |
| Edges (docs/TIME.md) | over time, 5 pixels | over time, 9 pixels, streaks 6 | over time, 9 pixels, streaks 9 |

`bench/passes.mjs` on the software renderer, processor milliseconds a pass in the 60-enemy arena. They are no graphics card's times, only shares: vertex work and texture reads weigh far more here than on a card.

| | low before | low | medium | high |
| --- | --- | --- | --- | --- |
| Scene and its shadows | 4144 | 2088 | 8750 | 10388 |
| Effects | 170 | 233 | 345 | 415 |
| Ambient occlusion | 0 | 0 | 558 | 500 |
| Haze | 60 | 55 | 610 | 3395 |
| Combine, bloom, grade | 576 | 323 | 1420 | 1330 |
| Upscale | 394 | 330 | 463 | 448 |
| All | 5344 | 3028 | 12145 | 16475 |

Low was 32% of high and is 18% now. "Before" had 725,000 triangles in this picture and has 230,000. Whether that is enough for integrated graphics is **not measured**. If high has to give something up, haze at half size is the first candidate: a fifth of its picture.

## Tier selection

The first start times a fixed shader (`gpuProbe`). The lines, 1.5 ms for high and 2.7 ms for medium, are **worked out from the shader's instruction count and not calibrated on real cards yet**; the sum is in `src/engine/quality.ts`. A tier that is late for ten seconds at its lowest render scale is remembered as too much for that card, and the next start takes the one below. To calibrate: put the probe's time (`__cm.probe` in the console, without `tier` in the address) beside a `?bench=tiers` result.

## Log

### 22 Dec 2026, third round

**Software renderer, no graphics card: the frame rate is still not measured.** The same machine, shared with other work. The heavy fight is heavier than before: 76 alive, about 62 in the picture, all seven skills, with interface and sound.

| | low | medium | high | high, WebGL 2 |
| --- | --- | --- | --- | --- |
| Draw calls | 68 | 74 | 91 | 91 |
| Triangles, all passes | 0.43 M | 0.73 M | 0.80 M | 0.74 M |
| Enemies in the picture, average and fewest | 60.5, 41 | 64.1, 47 | 63.9, 47 | 63.8, 50 |
| Main thread: step / step and present / handing over the draw | 0.15 / 0.74 / 2.9 ms | 0.18 / 0.76 / 3.5 ms | 0.17 / 1.31 / 3.6 ms | 0.20 / 1.28 / 2.2 ms |
| Garbage a frame, ours (limit 16 KB) | 15.0 KB | **17.3 KB** | **18.0 KB** | **17.5 KB** |
| Garbage a frame, three.js | 46 KB | 52 KB | 54 KB | 42 KB |
| Verdict | budgets passed | **fails on garbage** | **fails on garbage** | **fails on garbage** |

- Garbage of our own was 24 to 25 KB without interface and sound. What is left is fractions passed between functions, mostly in the effects: `burn` 2.1 KB, `showZones` 1.6, `spawn` 1.3, `burst` 1.2, `showLoot` and `chips` 1.0 each, and 5.5 KB in a step.
- Garbage of three.js: the 107 to 246 KB of earlier tables were counted before the compiler had settled. Counted the same way during this round, 71 KB became 42 (high, WebGL 2) and 62 became 46 (low, WebGPU): our lights are now hashed once and not in each of 27 render calls, and the scene is no longer sorted. The rest is a few hundred bytes of descriptors and keys for each render call, and only fewer passes would lower it.
- WebGL 2 never waited for the card at startup, so every card was called fast: 0.4 ms where the same renderer needs 141. It waits now, and both backends pick the same tier (141 and 161 ms, low).
- Warm-up: still 0 pipelines, 0 shaders, 0 textures and 0 targets after loading, over 7717 steps, on WebGPU (high) and WebGL 2 (low). `bench/strict.mjs`: 0 bad pixels on low and high.
- The heaviest room of seed 1 with 60 enemies: 89 draw calls, 0.45 M triangles on high.
- Download: 8.7 MB in 22 files, was 17.7. The stone textures are shipped at 512 pixels for 2 m; the closest camera sees about 280 pixels to the metre, so the finest level was never read. Playable after 6.1 s at 50 Mbit/s and 10.6 s at 10 on this machine.
- `bench/rough.mjs` passes, windows of 1680x480, 420x800, 1920x1080 at 50% and 480x270 at 200% among them (the last two narrow ones on WebGPU only).
### 22 Dec 2026, shadows only where the moon falls

Counted, not timed: `bench/tris.mjs`, high tier, 2:1 window, 40 seconds of the heavy fight with 60 alive and the fallen. Before: 2.08 M triangles, 105 draw calls (what QA measured on a real card). Now: 0.85 M and 90; medium 0.71 M and 73. Shadows are drawn only for what can stand between a hole in the vault and its pool of light, with a quarter of the triangles; the fallen have none, use a coarser mesh, and at most 44 are drawn. The living always come first. Our own garbage while presenting went from 18 to 6 KB a frame.

### 22 Dec 2026, everything joined

**Software renderer, no graphics card: draw calls, triangles, memory and CPU cost only, frame rate not measured.** Headless Chromium 158 on 4 shared Xeon cores at 2.1 GHz with other work running, so CPU times are high and rough. Real art, 60 enemies alive.

| | low | medium | high | high, WebGL 2 |
| --- | --- | --- | --- | --- |
| Draw calls | 74 | 78 | 105 | 105 |
| Triangles, all passes | 0.75 M | 0.75 M | 1.09 M | 1.09 M |
| GPU memory at full internal size | 69 MB | 124 MB | 155 MB | not measured at full size |
| Main thread: step / present / draw | 0.11 / 0.58 / 8.9 ms | 0.14 / 0.60 / 3.7 ms | 0.17 / 0.57 / 9.9 ms | 0.12 / 0.48 / 2.9 ms |
| Garbage a frame, ours | 30 KB | 28 KB | 33 KB | 32 KB |
| Garbage a frame, three.js | 28 KB | 195 KB | 246 KB | 152 KB |

- **Fails:** garbage of our own is about twice the 16 KB limit. It is fractions boxed by the engine, not objects: `showBodies` in `src/fx` 7.8 KB, `present` in `main.ts` 3.0, `flame` in `src/fx` 2.4, the rest under 2 each, and about 8 KB in a step (the walking and thinking of the enemies). At 60 fps three.js makes several times more.
- The heaviest room of seed 1 with 60 enemies in it: 127 draw calls, 1.15 M triangles on high (29 places checked).
- Warm-up: a scripted run of 7717 steps through every skill, enemy, loot, lamp, a new level, a death, Osmer and the ending makes 0 pipelines, 0 shaders, 0 textures and 0 targets after loading, on WebGPU and WebGL 2. Before this day it made 6 pipelines, one the first time each kind of enemy came into view.
- `bench/strict.mjs`: 0 bad pixels in 39 shaders.
- Download: 17.7 MB in 18 files, of which 13.0 MB are the three texture files (`normal.ktx2` 6.7, `orm.ktx2` 5.5). First code 36 KB compressed instead of 474; the title and its candle stand after 0.5 to 0.6 s at both 50 and 10 Mbit/s. "Go in" came after 25 s and 32 s on this machine, most of it software drawing.

### 22 Dec 2026, milestone 1: engine base, stand-in art and stand-in fight

Hardware: none. SwiftShader on 4 shared Xeon cores at 2.1 GHz, headless Chromium 158, 480x270. **Fps not measured.** 61 characters on screen.

| Tier | Draw calls | Triangles | Step / present / draw on the main thread | GPU memory |
| --- | --- | --- | --- | --- |
| high | 101 | 0.43 M | 0.1 / 0.2 / 8 ms | 132 MB at 1080p |
| medium | about 70 | 0.29 M | same / same / lower | not measured at 1080p |
| low | 70 | 0.29 M | 0.03 / 0.1 / 3.2 ms | 18 MB at 270p |

Three.js itself creates 150 to 290 KB of short-lived objects per drawn frame (per-object bookkeeping, spread thinly). That is library code; fewer draws and passes lower it.
