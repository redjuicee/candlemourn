# QA against the brief

Every line of the brief as a test with a clear pass or fail. Findings come first, then the checklist, then what the owner added later, then the story and originality review.

**Pass 8.** Checked `main` at `7e059b0`, the overnight version with three places, on 2026-12-23. Run for this pass: the type check, the build, all 66 test files (745 tests, all green), 510 first nights by the test player (three places, five classes, three kinds of player), 272 nights played in rows of 16 and 20, and 11,200 random trades. Read in full: the words of the Weir, the Long Field, the kindnesses, notices, finds, letters and evenings, each against the numbers in the code. Looked at: the pictures of all 66 kindnesses and 48 new finds, and the builders' pictures of both places. **The game itself wasn't opened**, and nobody has measured this version on a graphics card. Earlier passes: `72f83fb`, `a7cdd9c`, `6ae2b04`, `f692d68`, `cd427dd`, `14e4927`, `3e6d625`.

**The first brief, 60 lines**

| Result | Meaning | Now | Pass 7 | Pass 6 |
| --- | --- | --- | --- | --- |
| PASS | The test ran, or the file was read, and the proof is beside it | 47 | 46 | 46 |
| FAIL | Checked, and wrong today | 1 | 1 | 1 |
| RISK | Partly there, and may fail the line as it stands | 2 | 2 | 2 |
| NOT YET | Not tested yet. The test is written down for the next pass | 6 | 7 | 7 |
| HARDWARE | Can only be decided on the right graphics card. Never marked PASS from anything else | 3 | 3 | 3 |
| None | The licence of the code, which is the owner's choice | 1 | 1 | 1 |

**Home, map and HUD, 14 lines (A):** 11 PASS, none fails, 2 NOT YET (A2, A14), and A3 is the owner's to judge.
**The new classes, 12 lines (B):** 9 PASS, 1 RISK (B8, much closer now), 2 NOT YET (B7, B9).
**What came in overnight, 13 lines (C):** 9 PASS, 2 FAIL (C8, C12), 2 NOT YET (C10, C13).

## Open findings, worst first

### 1. From about the tenth night there is nothing left to work towards but the years (C8)
The owner asked for a long playtime. The test player buys and strengthens as it goes, four seeds a row, the abbey, the Weir and the Field by turns:

| Night | Strengthening worn, of 40 | Pennies in the purse at the end | Power | Night | Boss |
| --- | --- | --- | --- | --- | --- |
| 1 | 2 | 680 | 1.97 | 7:07 | 1:19 |
| 5 | 28 | 680 | 2.71 | 7:23 | 1:45 |
| 10 | **40** | 1,900 | 3.22 | 6:40 | 1:24 |
| 15 | 40 | 15,400 | 3.24 | 6:30 | 1:10 |
| 20 | 40 | **29,900** | 3.24 | 6:51 | 1:25 |

That is an average Mourner. A good Teller, an average Bidder and a careless Ringer stop at the same place: 39 or 40 of 40 on the tenth night, and 13,600 to 18,200 pennies on the sixteenth. Bosses of the sixteenth night fall in 46 to 59 seconds to those three, faster than on the first. What is left is the years in the trade (a point every two or three nights), the register and the longest sitting. All of the strengthening is done after about 70 minutes of play. The builders' test player stopped at the ninth night, one short of seeing it.
The test player doesn't pay for changing a line, which costs 120 pennies and 60 more each time, so a person has a little more to spend on.
**Fix, any one of these:** strengthening goes on past five coats at a rising price, for a share that gets smaller; or Bess and Tobit sell something dear from the tenth night on (a beloved thing, a letter, a named kindness for tomorrow); and let the dead go on getting harder after night eight by more than `NIGHT.long` does.

### 2. No speed numbers for this version (P1, P2, A14, B9, C10)
No graphics card has drawn the Weir or the Long Field. On `72f83fb`, on a computer faster than the target, all five classes had 95% of frames in time (84 to 161 frames a second on average), and every new class had at least one frame of 49 to 85 ms where the limit is 33. The builders have since found and removed two causes, a map label measured in the middle of a frame (14 ms) and the whole interface styled anew (34 ms). Nobody has timed that on a card.
By count, both places keep the budgets: at most 129 draw calls (300), 1.32 M triangles (1.5 M) and 148 MB (1,024). **The Long Field is the one to measure first**: it is nearest to the triangle limit and the sun lights all of it.
**Next:** `?bench=all&mute`, about eight minutes, on a quiet computer.

### 3. A red cross on the flask (C12)
The picture of the kindness *A Bigger Flask* has a red cross on its pocket (`tools/art/icons/kind.py`, `flask`, in `kind.webp`). The red cross is a protected sign under the Geneva Conventions, and in 2017 the British Red Cross had the makers of *Prison Architect* take it off ambulances and health packs. They made it green. **Fix:** any other mark, such as a candle flame, a cork label or a bunch of herbs. The rest of the 66 pictures and the 48 finds are clean.

### 4. Average and good players are hardly ever in danger (C13)
In 420 first nights by average and good players nobody needed a second try at a boss, and only about one night in thirty had a death at all. From the third night to the ninth it is the same by the balance tester's count, and in the rows of 16 and 20 nights the lowest an average Mourner's health gets in a night is about half. That may be right for a gentle game. If it should be exciting, one more step of difficulty for whoever wants it is safer than making everything harder: careless players already go out up to 2.8 times on a first night.

### 5. The Long Field isn't dark (V1)
The brief asks for dark gothic with strong contrast. The third place is a golden evening in a wheat field. It is well made, it belongs to the story and it is a welcome change after two dark places, but it departs from the brief, so **the owner should see it and say yes or no**. A thing to watch there: the Teller's straw hat and yellow light are nearly the colour of the corn.

### 6. The Teller is still a little quick against Osmer (B8)
24 first nights each, the winning try:

| | Average | Good | Against a good Mourner |
| --- | --- | --- | --- |
| Mourner | 1:48 | 1:52 | |
| Ringer | 1:31 | 1:43 | 8% faster |
| Sexton | 1:44 | 1:40 | 11% faster |
| Teller | 1:29 | 1:28 | **21% faster** (33% in pass 7) |
| Bidder | 1:35 | 1:37 | 13% faster (29% in pass 7) |

The plan is 15%, so only the Teller is outside it. Not worth holding anything up for.

### 7. Not judged by anybody yet
The sounds, old and new, by ear. A whole night by a person, at any of the three places. Integrated graphics. Shadows, smoke, water, corn and the new effects in motion. The HUD at 2560x1440.

### 8. Smaller
- **`docs/BENCHMARKS.md` and `docs/PERFORMANCE.md` say that no graphics card has run this game yet.** `docs/QA-PLAY.md` has two passes on one. Say which version was measured, and that the Weir and the Field weren't.
- **"What is in the bag falls if you go out"** can be read as leaving by the door. "If you fall, what is in the bag falls with you" can't be misread.
- **`docs/CLASSES.md` and the code still differ in two places:** guests hit whoever is knocked 20% harder (the page says 30%), and an open grave is 3.4 m across (the page says 1.9 m wide). The code plays well, so correct the page.
- **"+5% chance of a telling blow"** still doesn't say that it means a harder hit, beside a class called the Teller. The new texts say "land double", which is clear.
- **`docs/NIGHTS.md` says about 70 deeds.** There are 126 steps to write down, and the page itself shows that number rightly.
- **Pictures older than the build:** `shots/stage3/map-field.png` shows a line about the abbey's bells in the Long Field. The code gives each place its own lines now.
- **The test computer's graphics card** is still named in the public history, not in the files. The owner's call. It is not a secret.

## Graphics memory

The limit is 1,024 MB on high.

| | MB | Where from |
| --- | --- | --- |
| Abbey, high | 138 | three.js's own count on a real card, `a7cdd9c` |
| Weir, high | 146 | the same count by the builders on a software renderer, this version |
| Long Field, high | 148 | the same |

Only tonight's place is loaded. Pictures of things (one large sheet, one for the kindnesses, one for the dead) and the portraits are held by the browser and aren't in that count, some 20 MB more. Download 12.4 to 15.7 MB, by the place.

## Closed since pass 7

| Finding in pass 7 | Closed by |
| --- | --- |
| 1. No speed at all with the new classes | Measured by the play test on `72f83fb`, on a card faster than the target. What is left is in finding 2 |
| 2. The classes far apart against Osmer | Bidder and Sexton inside the plan, Teller nearly (finding 6) |
| 3. A few dropped frames hold the picture at half size | `drs.ts` tries full size again. Tested with 1, 2 and 5% late frames at 50, 60 and 75 Hz |
| 5. Unused hint about the lamps | The interface has its own now: "Nobody is as strong in the light." |
| Our own garbage over 16 KB | 6 to 9 KB a frame in the heavy fight, 10 to 15 with sixty awake and several of them remembered. The brief says none, so P9 stays FAIL |
| The dogs in `LORE.md` | They lay down where it dripped, to stay near |

## Checklist

### Goal

| # | The brief | Test | Result |
| --- | --- | --- | --- |
| G1 | Browser action RPG in three.js | Open the page, reach the first room | PASS. Opened from the public test page in Chrome |
| G2 | Isometric | Fixed 45-degree yaw, looking down | PASS. 45 and 52 degrees, long lens |
| G3 | Click-to-move | Click: the Mourner moves on the same step and arrives | PASS. `test/combat/control.test.ts` |
| G4 | One dungeon level | One level with the seven places | PASS, and more: three places now, as asked overnight. Every one of 510 test nights was finished |
| G5 | About 10 minutes | 8 to 12 minutes, by test player and by a person | RISK. A first night is 7:30 to 8:31 by the test player, at the short end, and later ones are shorter, about 6:15 to 6:50 for the Mourner. A sitting makes it as long as one likes. No person has played it through |
| G6 | One playable class | No class choice anywhere | PASS, and changed by the owner: five now (B1) |
| G7 | A boss | Osmer reached, fought through 3 phases, finished | PASS. Three of them now, Osmer, Hester and Harvey, each in three parts. All 510 runs finish |
| G8 | Each system finished before the next | Milestone exits in `DESIGN.md` met in order | RISK. Everything arrived in three merges. Nobody has yet judged the first fight alone |
| G9 | Named, public repo | GitHub says public | PASS |
| G10 | Good lore | Story review below | PASS. The two new places make it better: a name, a face and the last thing she said. The twelve letters and the later evenings are the best writing in the game |

### Stack

| # | The brief | Test | Result |
| --- | --- | --- | --- |
| S1 | TypeScript, strict | `tsc --noEmit` clean | PASS, no errors |
| S2 | Vite | `vite build` | PASS, 8.4.5 |
| S3 | Latest stable three.js, pinned | Exact version against the npm registry | PASS, 0.188.0 |
| S4 | WebGPURenderer from `three/webgpu` | Runs on it | PASS. WebGPU seen running on a real card |
| S5 | Automatic WebGL 2 fallback | `?webgl`: same pictures, no errors | PASS. The play test compared both on one card and saw the same picture (on `14e4927`) |
| S6 | Materials and post in TSL | No GLSL, WGSL or `ShaderMaterial` in `src` | PASS |
| S7 | API read, not remembered | Type check against the pinned package | PASS |
| S8 | No React, no game framework | Dependencies | PASS |
| S9 | Entity-component design | Simulation built on it | PASS, `src/core/ecs.ts` |
| S10 | glTF with meshopt or Draco | Every `.glb` lists the extension | PASS, all 32 |
| S11 | KTX2 textures | World textures are `.ktx2` | PASS, 9 arrays, three for each place. Interface pictures are webp, which is right for a page |
| S12 | CC0 sources only | Nothing third-party in `public/` without a line in `ASSETS.md` | PASS. Departure approved by the owner on 2026-12-22: the art is handmade |
| S13 | Every asset and licence in `ASSETS.md` | Each file under `public/` has a line | PASS. All 55 files, the new places included |
| S14 | Ask before accounts or payment | Nothing needs either | PASS |

### Performance contract

| # | The brief | Test | Result |
| --- | --- | --- | --- |
| P1 | 95% of frames under 16.7 ms at 1080p | Heavy fight on an RTX 3060-class laptop in Chrome | HARDWARE. On `72f83fb`, on a card faster than the target, 95% of frames were in time with all five classes. The two new places have never been drawn by a card (finding 2) |
| P2 | No frame over 33 ms | Same run | HARDWARE. On `72f83fb`, on that faster card, every new class had at least one frame of 49 to 85 ms. Two causes are gone since, not timed again (finding 2) |
| P3 | 60 enemies on screen, skills firing | At least 60 inside the picture, every skill cast | PASS. 60 in the picture on average by this review's count, all seven skills cast. The speed test fails below 60 |
| P4 | Fixed 60 Hz simulation apart from rendering | One step is always 1/60 s, whatever the frame rate | PASS. `main.ts` banks time and steps; the same seed gives the same run |
| P5 | Three tiers | `quality.ts`, wired up | PASS |
| P6 | Tier chosen by a short GPU test at startup | Fresh load measures and picks | PASS. It measures the card on WebGPU and WebGL 2, a slow screen is no longer taken for a slow card, and a setting that failed is tried again. Whether its limits fit the target is P1 and P8 |
| P7 | Resolution drops before the frame rate does | Finding 9, then a real run | PASS. In the play test on `72f83fb` the Bidder brought it down to 70% and it came back to full in the same run. The fault that kept it at half size is fixed |
| P8 | Low tier 60 fps on integrated graphics | Benchmark on low, on integrated graphics | HARDWARE |
| P9 | No allocations in the game loop | `test/perf/longrun` | FAIL by the brief's word, which is none. 6 to 9 KB a frame in the heavy fight by the builders' count, about half of last time and inside the project's own limit |
| P10 | Pools for projectiles, particles, damage numbers, enemies | Counts steady over a long fight | PASS. Ten minutes of heavy fight: 2,835 spawned, at most 113 at once, no memory held (`test/perf/longrun`) |
| P11 | Instance or batch everything repeated | Draw calls don't follow the number of enemies | PASS. One draw per kind of body |
| P12 | Shaders and textures ready behind the loading screen | Nothing new is compiled after "Go in", over a full run | PASS on the builders' and the code review's runs, not repeated here: 0 pipelines, shaders, textures or targets made after loading, in all three places |
| P13 | Paths and level generation in a Web Worker | Neither runs on the main thread | PASS. `engine/level.ts` goes through `world/client.ts` |
| P14 | High: under 300 draw calls | Overlay in the heavy fight, final art | PASS. At most 129 in the heavy fight, in the Long Field, by the builders' count |
| P15 | High: under 1.5 million triangles | Same | PASS. 0.90 million in the abbey, 0.74 at the Weir, **1.32 in the Long Field**, by the builders' count |
| P16 | High: under 1 GB of GPU memory | three.js's own count | PASS. 138 to 148 MB, by the place (see Graphics memory) |
| P17 | Debug overlay | Frame graph, draw calls, triangles, render scale | PASS, all four on screen with `?debug` or F3 |
| P18 | Playwright benchmark that fails when missed | Judges each limit | PASS. Fed bad runs, it fails or refuses each one. It now plays the right fight too |
| P19 | Numbers at the end of every milestone | A table for this build | PASS, a table for each place and class. Two pages say wrongly that no card has run it (finding 8) |
| P20 | Cut visuals that break the contract | Each cut noted | NOT YET. Shadows and the fallen were cut down for triangles and noted. The rest waits for P1 |

### Look

From the play test's pictures of `cd427dd` on a real card, every room, and the builders' pictures of this round: the heavy fight, a hit, Osmer's rings and the ending.

| # | The brief | Test | Result |
| --- | --- | --- | --- |
| V1 | Dark gothic, strong contrast, light tells the story | Someone new can say where to go next | PASS for the abbey and the Weir. The Long Field is a bright evening, which the owner has to like (finding 5). The hero is found at once in all three, in the builders' pictures of sixty |
| V2 | Physically based materials | Stone, iron and wax differ under one light | PASS. Wet stone against wax is clear |
| V3 | HDR, filmic tone mapping, grading | Half-float targets, ACES, a grade | PASS. Big flames now keep their colour |
| V4 | Cascaded shadows, one key light | Two cascades on high, no seam while walking | NOT YET. The new pictures show two kinds of shadow and no seam; not watched in motion |
| V5 | Many small lights, clustered or tiled | No popping at tile edges | NOT YET. The light grid was rebuilt without seams; not watched in motion |
| V6 | Ambient occlusion | On and off compared | NOT YET. In the code |
| V7 | Bloom | Only flames and spells glow | PASS. A hit now lights the edge of a body and leaves its shape |
| V8 | Volumetric fog with light shafts | A shaft in the Cloister Well | PASS. Shafts at the first stair and in the fight room as well |
| V9 | Depth-based soft particles | No hard line where smoke meets the floor | NOT YET. In the code |
| V10 | Subtle vignette | Not noticed until switched off | NOT YET. The edges can be judged now, but on and off have not been compared |

### Originality and the public repo

| # | The brief | Test | Result |
| --- | --- | --- | --- |
| O1 | Original names | Web search, below | PASS on what was searched, the overnight names included |
| O2 | Original art | Compare with known games | PASS on what was seen, but for a red cross on one picture (finding 3) |
| O3 | Original interface | No two liquid globes round a skill bar | PASS, and well done. One candle is both bars: its height is health, its flame is Flame |
| O4 | Original story beats | Review below | PASS, with two likenesses to keep an eye on |
| O5 | No personal details or secrets | Every file and commit searched | PASS at `7e059b0`, 616 commits, all by the same bot author: no name, address, key or password. The history still names a graphics card (finding 8) |
| O6 | Licence of the code | `LICENSE` file | None. The public can read the code but has no right to reuse it. The owner's choice, not a fault |

## Asked for on 2026-12-22, after round two

The owner's words: a minimap; a HUD that looks more premium; a "home" reached by a portal after a certain checkpoint; "a bunch of merchants" to buy and sell armour, accessories and enchantments; and "stashing rare items so it won't drop on death".

**The first stage came to `main` at `6ae2b04`, its fixes at `a7cdd9c`.** What the tests add to those words is this review's reading, and the owner can change any of it.

| # | Asked for | It passes when | Result |
| --- | --- | --- | --- |
| A1 | A minimap | It is on screen while playing, without a key. Over 40 levels, walls and doors on it match the floor she can walk on, and her mark is within half a metre and points the right way | PASS. In the corner by itself. In 40 levels all 165,462 cells she can walk on are on the map |
| A2 | A minimap that helps | Someone new finds the next lamp from it. It shows lit and unlit lamps, the way to the last stair, the portal, and where her dropped things lie. Rooms not yet seen stay blank | NOT YET. Lit and unlit lamps, doors, the last stair and her dropped bundle are marked, an arrow points to the next lamp, and unseen rooms are blank. Nobody new has tried to find the way with it |
| A3 | A premium HUD | **Only the owner can pass this one**, with the old and the new side by side at 1920x1080. Before it is shown: one style throughout, nothing left as plain text on black, key letters and figures readable at 1280x720 and 2560x1440, nothing covers the Mourner or another part | **OWNER.** Ready to be judged. One style, long bars, large figures. Good in pictures at 1024x600, 1280x720 and 1920x1080. Not seen at 2560x1440 |
| A4 | Still our own HUD | It keeps the candle whose height is health and whose flame is Flame. No two globes, no borrowed frames (line O3) | PASS. The candle is health, its flame is Flame, on one forged beam of our own |
| A5 | A home | One safe place: no enemy, no damage and no lost Flame in ten minutes there | PASS. Ten minutes there: no health lost, no Flame lost, the night's clock stands still |
| A6 | A portal after a checkpoint | None before the first lit lamp, one at every lit lamp after it. There and back lands her at the same lamp, with the same dead, doors, health and things. It can't be used as a way out of a fight, and Osmer's room can't be skipped or left half done | PASS. None before a lit lamp. Back at the same door. Refused while one of the dead is awake near it (builders' test). None in Osmer's room, and after dying to him he starts again with full health |
| A7 | A bunch of merchants | At least three people to walk up to, each with a name, a voice and wares of their own | PASS. Four: Ida, Bess Harrow, Tobit Fenn, Sister Maud, each with a voice of their own. Bess and Tobit sell, Maud works on things, Ida keeps the cupboard |
| A8 | Buying and selling | Both work with mouse and with keys. The price and what it does to her numbers show before the click. A mistaken sale can be bought back at the same price while she is there | PASS. Mouse and keys, price and difference shown first, the last 12 sales can be bought back at the same price, and a double click does one thing only |
| A9 | Armour and accessories | Every slot she can wear is on sale and can be sold: snuffer, shroud, lantern, ring | PASS. All eight slots on the shelves on each of 30 first nights, and all can be sold |
| A10 | Enchantments | A thing can be made better, or one of its lines changed. The cost is shown first, and it never makes the thing worse without saying so | PASS. Dip a thing again to make all of it better, or change one line. The cost and what the line could become show first |
| A11 | Money that can't break | 10,000 random trades: never below zero, never a thing twice or gone, and buying and selling back never earns a penny | PASS. Run again: 11,200 random trades, never below zero, nothing twice or gone, and nothing sells for what it costs |
| A12 | A stash for rare things | What is put in is there after a death, after a new night and after closing the browser. **Nothing but the settings is saved today**, so this needs a save, a version number in it, and plain words when the browser refuses to store | PASS. The cupboard survives a death, a reload, a new night and a second tab. The save has a version number and a spare copy, and a browser that refuses to store says so |
| A13 | Rare things drop on death unless stashed | Things in the bag fall where she died and can be fetched, and the minimap shows where. Stashed things never fall. She is told this before the first time it can happen. What she wears and her money stay with her, unless the owner wants it harsher | PASS. In 20 runs nobody fell with a bag before being told. The words could be plainer (finding 8) |
| A14 | None of it breaks the first brief | Going through the portal stalls no frame over 33 ms and compiles nothing. The home keeps the budgets, the 60 fps lines hold with the minimap on, the run is still about 10 minutes without shopping, and the first brief's lines are run again | NOT YET. The first lines were run again with no loss. No real-card numbers for this build, and no timing of the door on a card (finding 2) |

**The story of the home** holds. The people of the Late House came up because a lamp was lit again, each misses somebody without knowing whom, and Ida's six evenings are among the best writing in the game. It is a warm room and not a town of cheerful traders. The bill still says "Owed to you: one loaf".

## Asked for on 2026-12-22, after round five

The owner's words: "for the game please do 3 more classes/jobs as well" and "add summoner too". So four beside the Mourner, one of them a summoner. What the tests add is this review's reading, together with `docs/CLASSES.md`.

| # | Asked for | It passes when | Result |
| --- | --- | --- | --- |
| B1 | Three more classes | Each can be picked and can finish a night | PASS. The Ringer, the Sexton and the Teller finish every night, at all three places |
| B2 | A summoner | Company that comes when called, fights, takes blows and can be lost | PASS. The Bidder: two guests from the start, four that stay, 13 at most. They go for whoever she knocks, take 80% of what is meant for her when asked, and pay no pennies when they fall. Every night finished now |
| B3 | They play differently | Seven skills of their own each, every one works, and none is the Mourner's with another picture | PASS. Hums that burst, ground that opens, a swarm that works alone, company. Every skill has a test, and the test player uses all of them |
| B4 | They look different | Told apart in one glance by outline and colour, in a crowd too. None marks the floor in the orange of the enemies' warnings | PASS from the builders' pictures. Bell, wide hat, straw hat and hive, top hat. Not seen in motion |
| B5 | Pictures | Each skill and each thing has its own, readable when small | PASS. 14 for each new class, all looked at. Each class has a colour of its own there too |
| B6 | Effects | Each skill has its own, and the enemies' warnings stay on top | PASS from the pictures and the code. Not seen in motion |
| B7 | Sounds | Each skill can be told by ear, and 60 enemies don't turn it into noise | NOT YET. Between 12 and 15 sounds of its own for each new class, and every skill calls one. Nobody has heard them |
| B8 | Fair | A night of 7 to 9 minutes, Osmer in about a minute and a half, damage on one body within 15% of the Mourner's, deaths between her best and worst | RISK, and small. Nights fit. Only a good Teller is still more than 15% from the Mourner against Osmer (finding 6) |
| B9 | The speed rules hold for each of them | The heavy fight with each class, on the right card. Draw calls, triangles and memory inside the limits | NOT YET. On `72f83fb` and a card faster than the target all five stayed above 60 on average, each new one with a long frame. Not on the target, and not at the new places (finding 2) |
| B10 | Saves | Each keeps their own nights and things; the cupboard, the pennies and Ida's evenings are shared; an old save is the Mourner's, whole | PASS. 400 random changes with full bags: nothing lost, nothing double, nobody wearing somebody else's weapon. An old save reads whole |
| B11 | Choosing | A page before the first night, the Mourner chosen already; later from the title and from the coats at home. Changing says what it costs first | PASS by its tests and the pictures. Not clicked through here |
| B12 | They belong to the story, and are our own | Each has a reason to be in Sallow, and no known game has them | PASS. Osmer sent for "a whole funeral", and these are the four who were missing. Each has their own first line, greetings and last line. No game with these four or their skills found |

## Asked for on 2026-12-22, for the night

The owner's words: "refine it as u deem needed and make it really polished and optimized and fun and long playtime". The builders chose what to add. What the tests ask is this review's reading, together with `docs/NIGHTS.md` and `docs/PLACES.md`.

| # | What came in | It passes when | Result |
| --- | --- | --- | --- |
| C1 | The Weir, with its dead and Hester | Every class can finish a night there; look, dead and boss are its own | PASS. 90 of 90 first nights, 7:05 to 8:35, Hester in 1:25 to 2:12 |
| C2 | The Long Field, with its dead and Harvey | The same | PASS. 90 of 90, 6:35 to 8:13, Harvey in 1:17 to 2:16. The look is the owner's to judge (finding 5) |
| C3 | Kindnesses at the lamps | Three to choose from, each does what its line says, nobody has to stop fighting to read | PASS. All 66 lines agree with their numbers, each one is wired up and named in a test, and they wait until nobody is awake near |
| C4 | Going on after a boss | She keeps her level, Flame and kindnesses, the next stair is heavier, closing the page loses nothing | PASS by the tests, run again here. An average player burns 7 to 10 candles in about an hour, by the balance tester |
| C5 | Years in the trade | A point a year, all 14 lines for each class do something, points can be taken back | PASS. All are wired up. The fortieth year begins after about 90 nights |
| C6 | The register | It counts by itself and pays once | PASS. 126 lines in six chapters, the dead, the places and twelve letters. An older save is written in once and in one go |
| C7 | The notice board | Three to choose from, each changes how one plays, a reload shows the same three | PASS. 16 conditions and six kinds of pay. All were taken and finished in the balance tester's runs |
| C8 | Long playtime | After ten and twenty nights there is still something to want | **FAIL.** Plenty to do for about ten nights, some 70 minutes, and much of it is new each night. Then things stop getting better and pennies pile up (finding 1) |
| C9 | Older saves | Every save from the evening before opens with nothing lost | PASS. Versions 2, 3 and 4 open whole (run again here), and 261 more in the code review |
| C10 | Optimized | 60 frames a second at the new places on the right card | NOT YET. Counts are inside every budget, garbage halved, two causes of long frames gone. No card has drawn them (finding 2) |
| C11 | New names and words are our own | Web search, and every text read | PASS. No clash found. No line is used twice by mistake, and nothing is left over from the making |
| C12 | New pictures are our own | Each one looked at | **FAIL** on one: a red cross on a flask (finding 3). The other 113 are fine |
| C13 | Polished and fun | A person says so | NOT YET. Test players can't tell. They say it is fair (no hard blow without a warning) and rather safe (finding 4) |

**The story of the two places** is as good as the first. Three people kept a candle and each lost a different thing by it: Osmer her name, Hester his face, Harvey the last thing she said. The lamps give it back in the right order, and "She'd kept me a chair" is the best line of the night. The seven riddles can all be answered from the walls of the same hall. Ida's evenings now meet Hester and Harvey without ever explaining too much.

## The two departures

**Art made from scratch by script instead of CC0 packs.** On licences this is safer than the brief, and it helps originality. The risk is the look. The brief wants the picture of a big-budget game, and `docs/ART.md` gives characters no textures at all, only colours per vertex, for models about 130 pixels tall. The owner was asked on 2026-12-22 and chose to keep it handmade, so this is settled and no longer counts against the brief. The look still has to pass: judge the milestone 2 picture against V1 to V3 honestly. If it looks like plain plastic, improve the materials before more is built on it.

**Benchmark on a software renderer.** It can prove the budgets, the counts and that the script fails when it should. It can't say anything about P1, P2 or P8. The test page now lets anyone with the right card run it, and it now judges the right fight by the right rules.

## The story, as a demanding reader

**It is good.** The central idea is specific and its own: grief as a trade with an end, and a father who burned everyone's grief to keep his and lost the name he was doing it for. The monsters follow from it, the level follows from it, and the last button is the right one. The voice holds nearly everywhere, and the jokes make the sad lines work. The best single line is the Window Lamp: "Lit for a son at sea. He came home and nobody told the lamp."

**The big holes are closed.** Smaller ones, still open:

- **Nobody says the dead want this.** That they attack because they want to be finished is the heart of `LORE.md`, and no line in the game says it. A player will see ordinary monsters. One scratched line on the first stair would do: *"If you have a light, please. / I have been up long enough."*
- **"Over the hill, where the forgetting did not reach"** clashes with "You cannot remember who lit the lantern", both in `LORE.md`. The game itself only says you didn't light it, which is better. Fix the document.
- **Why the names were scraped off** is never given. If Osmer ordered it so that nobody would notice the theft, the mason's line can carry it.
- **Una Slate** "buried him Monday", but the abbey buries on Tuesday. It is saved by "If wet, the other way about", which may be the joke. If it isn't, swap the days.
- **A name or a nickname?** "They called her Linnet" sounds like a nickname, so her given name stays lost. Osmer asks what she was *called*, so it works. Keep it on purpose, and never write "her real name" anywhere.
- **Similar names:** Osmer, Brother Osric and Osric's ring; Brother Aldous and Aldo Rusk; Brother Tobit, Tobias Rill and Tib Ravel. Rename Osric, since he shares a screen with the boss.
- **One pattern too often:** 74 of the 113 names use "who". Rewriting about twenty would stop the list sounding like a list when the end screen reads it back.

**Lines that don't work**

The second is still in the game. The first is only left in `HINTS`, where nothing shows it.

| Line | Problem | Try |
| --- | --- | --- |
| "He is weaker lit." (hint) | Reads as a typing error | "He is weaker in the light." |
| "#% chance of a telling blow" (item) | A player won't know it means a critical hit | "#% chance to hit twice as hard" (match the number) |

No spelling mistakes found in `LORE.md`, `ROOMS.md` or `text.ts`, read in full. The story tests pass, and all 31 scenes match `ROOMS.md`, with one pair of shoes and no `sit` clip before the ending.

## Originality searches

Done on 2026-12-22 by web search. A search can miss small or new games, and none of this is legal advice.

| Name or idea | Found |
| --- | --- |
| Candlemourn | Nothing with this name |
| Tallowed, Wickhound, Tollman, Osmer as a boss, The Long Vigil, Ninth Stair, Wickstep, Cinder Lance, Dawnfall | No clash seen. Nearest: *Vigil: The Longest Night*, a different kind of game |
| Reap | Path of Exile has a skill called Reap. It is an ordinary word and does something else there, but it is the one skill name shared with a big action RPG. Renaming it is cheap now: "Trim" fits the trade |
| The Late House, Bess Harrow, Tobit Fenn, Sister Maud (pass 5) | No game or character with these names found. The pages, the map ring and the beam copy no known game that this review could see |
| The Ringer, the Sexton, the Teller, the Bidder (pass 7) | Old funeral trades, real words. Games about gravediggers and bees exist, and *Telling the Bees* is a small one, but none with these classes or skills was found. "Nine Tailors" is a real term of bell ringers and also the title of a Dorothy L. Sayers novel; as the name of a skill that is fine |
| The Weir, the Long Field, Hester Quill, Harvey Tull (pass 8) | No game with these places or people found. *The Weir* is also a play by Conor McPherson, with another story. Hester and Harvey are common names in games and books |
| The Drowned, Eelwife, Lockman, Gleaner, Crowman, Mower (pass 8) | Trades and plain words. "Drowned" is used for enemies in several games, *Minecraft* among them. No game with this set was found |
| Hanne Voss, Enoch Wroe, Una Slate, Addy Thorpe, Fen Tasker, Ivy Pellow (pass 8) | Nothing found together or in games |
| Choosing one of three gifts (pass 8) | A way of playing that many games share, *Hades* for one. The dishes, the candle ends and the words are our own |
| Candle games | *Candellum* (candle warriors in a wax factory), *Candlewyth* (a town lit by a wax called Tallew). Different stories |
| *Last Flame: The Dark Remembers* | The closest in dressing: an abbey, a lost girl, a candle, a hound and a "Bell Warden". The story isn't the same: you search for the girl by her candle. Keep the Tollman and Wickhound looking nothing like its creatures |
| World of Warcraft, Darkflame Cleft | Candle bosses who put out and light the room's candles. Osmer's second phase uses the same broad idea. Relighting by standing near and his reason for doing it are its own. `ART.md` gives him a crown of candle stubs, and games already have candle kings, so make sure he reads as a monk drowned in wax and not as a king |

## How to run this again

1. `git fetch`, then read what changed since the commit named at the top.
2. `npm test`, `npm run typecheck`, `npm run build`, then the benchmark.
3. Go down the checklist, update the results and the commit, and keep closed findings with the commit that fixed them.
