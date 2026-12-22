# QA against the brief

Every line of the brief as a test with a clear pass or fail. Findings come first, then the checklist, then what the owner added later, then the story and originality review.

**Pass 7.** Checked `main` at `72f83fb`, round six with four new classes, on 2026-12-22. Run for this pass: the type check, the build, all 42 test files (all green), 180 first nights by the test player (12 levels, three kinds of player, five classes), six nights in a row for each class, 400 random changes of class with full bags sent through the save, and the hints a player gets to read in 48 runs. Read: `docs/CLASSES.md` against the numbers in the code. Looked at: all 136 pictures of things and skills, and the builders' pictures of the five. **The game itself wasn't opened.** Real-card numbers are the play test's on `a7cdd9c`, without the new classes. Earlier passes: `a7cdd9c`, `6ae2b04`, `f692d68`, `cd427dd`, `14e4927`, `3e6d625`.

**The first brief, 60 lines**

| Result | Meaning | Now | Pass 6 | Pass 5 |
| --- | --- | --- | --- | --- |
| PASS | The test ran, or the file was read, and the proof is beside it | 46 | 46 | 45 |
| FAIL | Checked, and wrong today | 1 | 1 | 1 |
| RISK | Partly there, and may fail the line as it stands | 2 | 2 | 3 |
| NOT YET | Not tested yet. The test is written down for the next pass | 7 | 7 | 7 |
| HARDWARE | Can only be decided on the right graphics card. Never marked PASS from anything else | 3 | 3 | 3 |
| None | The licence of the code, which is the owner's choice | 1 | 1 | 1 |

**Home, map and HUD, 14 lines (A):** 11 PASS (10 in pass 6), none fails, 2 NOT YET (A2, A14), and A3 is the owner's to judge.
**The new classes, 12 lines (B):** 9 PASS, 1 RISK (B8), 2 NOT YET (B7, B9).

Known to the lead and being fixed, so not listed again: the hero and lost health in thick orange fire, the pause page in small windows, hints behind the death page, our own garbage a little over its limit (P9, the one line that fails), the Bidder on later nights and the Teller against crowds.

## Open findings, worst first

### 1. Speed isn't shown for any of the new classes (P1, P2, A14, B9)
On `a7cdd9c`, on a computer faster than the target, the play test passed seven of eight speed runs. One failed with 7 late frames of 4,498, the worst 123 ms, while the computer was in use. That is better than four of nine before. Nothing has been measured on this build. The Bidder is the one to measure first: up to 13 more bodies on the screen.
**Watch for:** in the speed test the Bidder's guests count towards the 60 on the screen (`countBodies`). `docs/CLASSES.md` says so, but the brief asks for 60 enemies. For her run, note both numbers.
**Next:** `?bench=heavy&class=` for each of the five on a quiet computer. A pass there still doesn't prove the target laptop.

### 2. Against Osmer the classes are further apart than the plan allows (B8)
`docs/CLASSES.md` wants damage on one body within 15% of the Mourner's. The winning try against Osmer on the first night, middle of 12 runs:

| | Careless | Average | Good | Whole night | Deaths, careless |
| --- | --- | --- | --- | --- | --- |
| Mourner | 1:35 | 1:40 | 1:53 | 7:45 to 7:55 | 2.1 |
| Ringer | 1:49 | 1:34 | 1:47 | 8:09 to 8:30 | 1.4 |
| Sexton | 1:29 | 1:40 | 1:56 | 7:29 to 7:58 | 0.9 |
| Teller | 1:35 | 1:35 | **1:16** | 7:31 to 8:31 | 1.7 |
| Bidder | 1:26 | 1:31 | **1:20** | 8:18 to 9:02 | 2.4 |

A good Teller or Bidder beats him about a third faster than a good Mourner. So when the Teller is made stronger against crowds, leave her blows on one body alone or take a little off.
Two of the Bidder's 36 runs stopped in the Cloister Well. That is the test player and not the game: with 16 and 35 health left it steps back and forth in front of a pack that is asleep, for ever.

### 3. Without timing from the graphics card, a few dropped frames hold the picture at half size
Found by the code review on round five, and `src/engine/drs.ts` hasn't changed since. A light load with 1 to 5% of frames dropped for some other reason keeps the smallest size for nearly all of three minutes. Browsers that give timing aren't affected.

### 4. Not judged by anybody yet
The sounds, old and new, by ear. A whole night by a person, with any of the five. Integrated graphics. Movement of shadows, smoke and the new effects. The HUD at 1280x720 and 2560x1440.

### 5. Smaller
- **"What is in the bag falls if you go out"** can be read as leaving by the door. Before the first death nobody knows that "go out" means dying. "If you fall, what is in the bag falls with you" can't be misread.
- **`docs/CLASSES.md` and the code differ in two places:** whoever the Bidder knocks is hit 20% harder by her guests (the page says 30%), and an open grave is 3.4 m across (the page says 1.9 m wide). The code plays well, so correct the page.
- **Two of each name.** Ida and Ida Croom, Tobit Fenn and Brother Tobit, Sister Maud and Maud Skerry. There is now a Hester Fenn too, whose front door key is a fine link to Tobit if it is meant.
- **"+5% chance of a telling blow"** still doesn't say that it means a harder hit, and now there is a class called the Teller.
- **`shots/classes/four-in-a-fight.png` is older than the build.** It shows the Teller and the Sexton in red where others hide them. The code gives each their own colour now. Take it again before it is shown anywhere else.
- **Two wax seals with a number:** the night on the map and the level on the HUD. On the first night both say 1.
- **`HINTS.arenaLamps`** in `text.ts` is still not used.
- **The test computer's graphics card** is still named in the public history, not in the files. The owner's call. It is not a secret.

## Graphics memory

The limit is 1,024 MB on high.

| | MB | Where from |
| --- | --- | --- |
| High, heavy fight | 138 | three.js's own count on a real card, `a7cdd9c` |
| Medium, low | 106, 42 | the same, on `6ae2b04` |
| Shapes of the four new classes, guests, horse, hive, stone, bell and grave | 1.6 | added up from the files. The eleven bodies before take 2.5 |
| Pictures of things and skills, one sheet | 9.5 | 1024x2432, held by the browser and not in three.js's count |
| Five portraits | 5.9 | 480x640 each, the same |

So this build should stay near 140 MB by three.js's count, and near 155 with the pictures. All five are loaded on every visit, whoever is out. The count on a real card for this build is still to come from the play test. Download: 10.6 MB in 33 files.

## Closed since pass 6

| Finding in pass 6 | Closed by |
| --- | --- |
| 2. One hint blocks the others | Shown twice, it lets the others go first. In 48 runs that never open the keepsakes everybody is told about the door, and nobody fell with a bag before being told (0 of 13; it was 6 of 10) |
| 3. One test fails on main | The spot lies in a gap between crates that nobody can get into, so the test was wrong. All 42 files are green |
| 6. Skills open in the order 2, 4, 3, 5 | 2, 3, 4, 5 now |
| The review's four save faults | A tab that is only opened stops nobody, a full browser wipes nothing, a text that can't be read is kept, and a night begun again stays that night. Each has a test |

## Checklist

### Goal

| # | The brief | Test | Result |
| --- | --- | --- | --- |
| G1 | Browser action RPG in three.js | Open the page, reach the first room | PASS. Opened from the public test page in Chrome |
| G2 | Isometric | Fixed 45-degree yaw, looking down | PASS. 45 and 52 degrees, long lens |
| G3 | Click-to-move | Click: the Mourner moves on the same step and arrives | PASS. `test/combat/control.test.ts` |
| G4 | One dungeon level | One level with the seven places | PASS. 200 levels checked, no fault in any |
| G5 | About 10 minutes | 8 to 12 minutes, by test player and by a person | RISK. 7:29 to 9:02 by test player on a first night without shopping, whoever goes in, at the short end. No person has played it through |
| G6 | One playable class | No class choice anywhere | PASS |
| G7 | A boss | Osmer reached, fought through 3 phases, finished | PASS. All 24 runs finish, and the stuck ending is fixed |
| G8 | Each system finished before the next | Milestone exits in `DESIGN.md` met in order | RISK. Everything arrived in three merges. Nobody has yet judged the first fight alone |
| G9 | Named, public repo | GitHub says public | PASS |
| G10 | Good lore | Story review below | PASS. All five holes closed. What is left is polish |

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
| S10 | glTF with meshopt or Draco | Every `.glb` lists the extension | PASS, all 8 |
| S11 | KTX2 textures | World textures are `.ktx2` | PASS, 3 arrays of 8 layers. Interface pictures are webp, which is right for a page |
| S12 | CC0 sources only | Nothing third-party in `public/` without a line in `ASSETS.md` | PASS. Departure approved by the owner on 2026-12-22: the art is handmade |
| S13 | Every asset and licence in `ASSETS.md` | Each file under `public/` has a line | PASS |
| S14 | Ask before accounts or payment | Nothing needs either | PASS |

### Performance contract

| # | The brief | Test | Result |
| --- | --- | --- | --- |
| P1 | 95% of frames under 16.7 ms at 1080p | Heavy fight on an RTX 3060-class laptop in Chrome | HARDWARE. On `a7cdd9c`, on a card faster than the target, 95% of frames were in time in all eight runs. Not measured with the new classes (finding 1) |
| P2 | No frame over 33 ms | Same run | HARDWARE. On `a7cdd9c`, on that faster card, one of eight runs had late frames, the worst 123 ms (finding 1) |
| P3 | 60 enemies on screen, skills firing | At least 60 inside the picture, every skill cast | PASS. 60 in the picture on average by this review's count, all seven skills cast. The speed test fails below 60 |
| P4 | Fixed 60 Hz simulation apart from rendering | One step is always 1/60 s, whatever the frame rate | PASS. `main.ts` banks time and steps; the same seed gives the same run |
| P5 | Three tiers | `quality.ts`, wired up | PASS |
| P6 | Tier chosen by a short GPU test at startup | Fresh load measures and picks | PASS. It measures the card on WebGPU and WebGL 2, a slow screen is no longer taken for a slow card, and a setting that failed is tried again. Whether its limits fit the target is P1 and P8 |
| P7 | Resolution drops before the frame rate does | Finding 9, then a real run | NOT YET. Works in simulation (`test/perf/drs.test.ts`). Needs a real run |
| P8 | Low tier 60 fps on integrated graphics | Benchmark on low, on integrated graphics | HARDWARE |
| P9 | No allocations in the game loop | `test/perf/longrun` | FAIL. Still a little over the project's own 16 KB a frame, and the brief says none. Known and being worked on |
| P10 | Pools for projectiles, particles, damage numbers, enemies | Counts steady over a long fight | PASS. Ten minutes of heavy fight: 2,835 spawned, at most 113 at once, no memory held (`test/perf/longrun`) |
| P11 | Instance or batch everything repeated | Draw calls don't follow the number of enemies | PASS. One draw per kind of body |
| P12 | Shaders and textures ready behind the loading screen | Nothing new is compiled after "Go in", over a full run | PASS on the builders' run, not repeated here: a scripted whole run makes 0 pipelines, shaders, textures or targets after loading, on WebGPU and WebGL 2 |
| P13 | Paths and level generation in a Web Worker | Neither runs on the main thread | PASS. `engine/level.ts` goes through `world/client.ts` |
| P14 | High: under 300 draw calls | Overlay in the heavy fight, final art | PASS. 91 in the heavy fight, by the builders' count |
| P15 | High: under 1.5 million triangles | Same | PASS. 0.80 to 0.85 million on high, by a count that matched the real card on the last build |
| P16 | High: under 1 GB of GPU memory | three.js's own count | PASS. 138 MB by three.js's own count on `a7cdd9c`. The new classes add 1.6 MB of shapes (see Graphics memory) |
| P17 | Debug overlay | Frame graph, draw calls, triangles, render scale | PASS, all four on screen with `?debug` or F3 |
| P18 | Playwright benchmark that fails when missed | Judges each limit | PASS. Fed bad runs, it fails or refuses each one. It now plays the right fight too |
| P19 | Numbers at the end of every milestone | A table for this build | PASS. A table for all three settings, with frame rates honestly left out |
| P20 | Cut visuals that break the contract | Each cut noted | NOT YET. Shadows and the fallen were cut down for triangles and noted. The rest waits for P1 |

### Look

From the play test's pictures of `cd427dd` on a real card, every room, and the builders' pictures of this round: the heavy fight, a hit, Osmer's rings and the ending.

| # | The brief | Test | Result |
| --- | --- | --- | --- |
| V1 | Dark gothic, strong contrast, light tells the story | Someone new can say where to go next | PASS. Every room can be read, in real-card pictures of `cd427dd`, warm light marks the way, and the Mourner in red is found at once in a quiet crowd. In thick fire she isn't, which is known |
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
| O1 | Original names | Web search, below | PASS on what was searched |
| O2 | Original art | Compare with known games | PASS on what was seen. The dead read as people run to wax, and the red star on the floor is gone |
| O3 | Original interface | No two liquid globes round a skill bar | PASS, and well done. One candle is both bars: its height is health, its flame is Flame |
| O4 | Original story beats | Review below | PASS, with two likenesses to keep an eye on |
| O5 | No personal details or secrets | Every file and commit searched | PASS at `72f83fb`, 334 commits, all by the same bot author: no name, address, key or password. The history still names a graphics card (finding 5) |
| O6 | Licence of the code | `LICENSE` file | None. The public can read the code but has no right to reuse it. The owner's choice, not a fault |

## Asked for on 2026-12-22, after round two

The owner's words: a minimap; a HUD that looks more premium; a "home" reached by a portal after a certain checkpoint; "a bunch of merchants" to buy and sell armour, accessories and enchantments; and "stashing rare items so it won't drop on death".

**The first stage came to `main` at `6ae2b04`, its fixes at `a7cdd9c`.** What the tests add to those words is this review's reading, and the owner can change any of it.

| # | Asked for | It passes when | Result |
| --- | --- | --- | --- |
| A1 | A minimap | It is on screen while playing, without a key. Over 40 levels, walls and doors on it match the floor she can walk on, and her mark is within half a metre and points the right way | PASS. In the corner by itself. In 40 levels all 165,462 cells she can walk on are on the map |
| A2 | A minimap that helps | Someone new finds the next lamp from it. It shows lit and unlit lamps, the way to the last stair, the portal, and where her dropped things lie. Rooms not yet seen stay blank | NOT YET. Lit and unlit lamps, doors, the last stair and her dropped bundle are marked, an arrow points to the next lamp, and unseen rooms are blank. Nobody new has tried to find the way with it |
| A3 | A premium HUD | **Only the owner can pass this one**, with the old and the new side by side at 1920x1080. Before it is shown: one style throughout, nothing left as plain text on black, key letters and figures readable at 1280x720 and 2560x1440, nothing covers the Mourner or another part | **OWNER.** Ready to be judged. One style, long bars, large figures, nothing over the keys. Not seen at 1280x720 and 2560x1440 |
| A4 | Still our own HUD | It keeps the candle whose height is health and whose flame is Flame. No two globes, no borrowed frames (line O3) | PASS. The candle is health, its flame is Flame, on one forged beam of our own |
| A5 | A home | One safe place: no enemy, no damage and no lost Flame in ten minutes there | PASS. Ten minutes there: no health lost, no Flame lost, the night's clock stands still |
| A6 | A portal after a checkpoint | None before the first lit lamp, one at every lit lamp after it. There and back lands her at the same lamp, with the same dead, doors, health and things. It can't be used as a way out of a fight, and Osmer's room can't be skipped or left half done | PASS. None before a lit lamp. Back at the same door. Refused while one of the dead is awake near it (builders' test). None in Osmer's room, and after dying to him he starts again with full health |
| A7 | A bunch of merchants | At least three people to walk up to, each with a name, a voice and wares of their own | PASS. Four: Ida, Bess Harrow, Tobit Fenn, Sister Maud, each with a voice of their own. Bess and Tobit sell, Maud works on things, Ida keeps the cupboard |
| A8 | Buying and selling | Both work with mouse and with keys. The price and what it does to her numbers show before the click. A mistaken sale can be bought back at the same price while she is there | PASS. Mouse and keys, price and difference shown first, the last 12 sales can be bought back at the same price, and a double click does one thing only |
| A9 | Armour and accessories | Every slot she can wear is on sale and can be sold: snuffer, shroud, lantern, ring | PASS. All eight slots on the shelves on each of 30 first nights, and all can be sold |
| A10 | Enchantments | A thing can be made better, or one of its lines changed. The cost is shown first, and it never makes the thing worse without saying so | PASS. Dip a thing again to make all of it better, or change one line. The cost and what the line could become show first |
| A11 | Money that can't break | 10,000 random trades: never below zero, never a thing twice or gone, and buying and selling back never earns a penny | PASS. 11,200 random trades: never below zero, nothing twice or gone. 20,000 things: none sells for what it costs |
| A12 | A stash for rare things | What is put in is there after a death, after a new night and after closing the browser. **Nothing but the settings is saved today**, so this needs a save, a version number in it, and plain words when the browser refuses to store | PASS. The cupboard survives a death, a reload, a new night and a second tab. The save has a version number and a spare copy, and a browser that refuses to store says so |
| A13 | Rare things drop on death unless stashed | Things in the bag fall where she died and can be fetched, and the minimap shows where. Stashed things never fall. She is told this before the first time it can happen. What she wears and her money stay with her, unless the owner wants it harsher | PASS. The bag falls, can be fetched and is on the map; worn things, pennies and the cupboard are safe, and she is told before the first time. The words could be plainer (finding 5) |
| A14 | None of it breaks the first brief | Going through the portal stalls no frame over 33 ms and compiles nothing. The home keeps the budgets, the 60 fps lines hold with the minimap on, the run is still about 10 minutes without shopping, and the first brief's lines are run again | NOT YET. The first lines were run again with no loss. No real-card numbers for this build, and no timing of the door (finding 1) |

**The story of the home** holds. The people of the Late House came up because a lamp was lit again, each misses somebody without knowing whom, and Ida's six evenings are among the best writing in the game. It is a warm room and not a town of cheerful traders. The bill still says "Owed to you: one loaf".

## Asked for on 2026-12-22, after round five

The owner's words: "for the game please do 3 more classes/jobs as well" and "add summoner too". So four beside the Mourner, one of them a summoner. What the tests add is this review's reading, together with `docs/CLASSES.md`.

| # | Asked for | It passes when | Result |
| --- | --- | --- | --- |
| B1 | Three more classes | Each can be picked and can finish a night | PASS. The Ringer, the Sexton and the Teller: 108 first nights of 108 finished |
| B2 | A summoner | Company that comes when called, fights, takes blows and can be lost | PASS. The Bidder: two guests from the start, four that stay, 13 at most. They go for whoever she knocks, take 80% of what is meant for her when asked, and pay no pennies when they fall. 34 of 36 nights finished; the other two are the test player's fault (finding 2) |
| B3 | They play differently | Seven skills of their own each, every one works, and none is the Mourner's with another picture | PASS. Hums that burst, ground that opens, a swarm that works alone, company. Every skill has a test, and the test player uses all of them |
| B4 | They look different | Told apart in one glance by outline and colour, in a crowd too. None marks the floor in the orange of the enemies' warnings | PASS from the builders' pictures. Bell, wide hat, straw hat and hive, top hat. Not seen in motion |
| B5 | Pictures | Each skill and each thing has its own, readable when small | PASS. 14 for each new class, all looked at. Each class has a colour of its own there too |
| B6 | Effects | Each skill has its own, and the enemies' warnings stay on top | PASS from the pictures and the code. Not seen in motion |
| B7 | Sounds | Each skill can be told by ear, and 60 enemies don't turn it into noise | NOT YET. Between 12 and 15 sounds of its own for each new class, and every skill calls one. Nobody has heard them |
| B8 | Fair | A night of 7 to 9 minutes, Osmer in about a minute and a half, damage on one body within 15% of the Mourner's, deaths between her best and worst | RISK. The nights fit. Against Osmer a good Teller and a good Bidder are a third faster (finding 2). The Bidder dies too often on later nights, which is known |
| B9 | The speed rules hold for each of them | The heavy fight with each class, on the right card. Draw calls, triangles and memory inside the limits | NOT YET. With a stand-in Ringer, before the real bodies came, 87 draw calls and 0.61 M triangles by the code review's count. Memory see above. No speed measured |
| B10 | Saves | Each keeps their own nights and things; the cupboard, the pennies and Ida's evenings are shared; an old save is the Mourner's, whole | PASS. 400 random changes with full bags: nothing lost, nothing double, nobody wearing somebody else's weapon. An old save reads whole |
| B11 | Choosing | A page before the first night, the Mourner chosen already; later from the title and from the coats at home. Changing says what it costs first | PASS by its tests and the pictures. Not clicked through here |
| B12 | They belong to the story, and are our own | Each has a reason to be in Sallow, and no known game has them | PASS. Osmer sent for "a whole funeral", and these are the four who were missing. Each has their own first line, greetings and last line. No game with these four or their skills found |

## The two departures

**Art made from scratch by script instead of CC0 packs.** On licences this is safer than the brief, and it helps originality. The risk is the look. The brief wants the picture of a big-budget game, and `docs/ART.md` gives characters no textures at all, only colours per vertex, for models about 130 pixels tall. The owner was asked on 2026-12-22 and chose to keep it handmade, so this is settled and no longer counts against the brief. The look still has to pass: judge the milestone 2 picture against V1 to V3 honestly. If it looks like plain plastic, improve the materials before more is built on it.

**Benchmark on a software renderer.** It can prove the budgets, the counts and that the script fails when it should. It can't say anything about P1, P2 or P8. The test page now lets anyone with the right card run it, and it now judges the right fight by the right rules.

## The story, as a demanding reader

**It is good.** The central idea is specific and its own: grief as a trade with an end, and a father who burned everyone's grief to keep his and lost the name he was doing it for. The monsters follow from it, the level follows from it, and the last button is the right one. The voice holds nearly everywhere, and the jokes make the sad lines work. The best single line is the Window Lamp: "Lit for a son at sea. He came home and nobody told the lamp."

**The big holes are closed.** Smaller ones, still open:

- **Nobody says the dead want this.** That they attack because they want to be finished is the heart of `LORE.md`, and no line in the game says it. A player will see ordinary monsters. One scratched line on the first stair would do: *"If you have a light, please. / I have been up long enough."*
- **The dogs.** They never had candles, so the rule that raises the dead doesn't cover them. `LORE.md` needs half a sentence: the wax they lay in had other people in it.
- **"Over the hill, where the forgetting did not reach"** clashes with "You cannot remember who lit the lantern", both in `LORE.md`. The game itself only says you didn't light it, which is better. Fix the document.
- **Why the names were scraped off** is never given. If Osmer ordered it so that nobody would notice the theft, the mason's line can carry it.
- **Una Slate** "buried him Monday", but the abbey buries on Tuesday. It is saved by "If wet, the other way about", which may be the joke. If it isn't, swap the days.
- **A name or a nickname?** "They called her Linnet" sounds like a nickname, so her given name stays lost. Osmer asks what she was *called*, so it works. Keep it on purpose, and never write "her real name" anywhere.
- **Similar names:** Osmer, Brother Osric and Osric's ring; Brother Aldous and Aldo Rusk; Brother Tobit, Tobias Rill and Tib Ravel. Rename Osric, since he shares a screen with the boss.
- **One pattern too often:** 74 of the 113 names use "who". Rewriting about twenty would stop the list sounding like a list when the end screen reads it back.

**Lines that don't work**

The first is only left in `HINTS`, where nothing shows it. The second is still in the game.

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
| Candle games | *Candellum* (candle warriors in a wax factory), *Candlewyth* (a town lit by a wax called Tallew). Different stories |
| *Last Flame: The Dark Remembers* | The closest in dressing: an abbey, a lost girl, a candle, a hound and a "Bell Warden". The story isn't the same: you search for the girl by her candle. Keep the Tollman and Wickhound looking nothing like its creatures |
| World of Warcraft, Darkflame Cleft | Candle bosses who put out and light the room's candles. Osmer's second phase uses the same broad idea. Relighting by standing near and his reason for doing it are its own. `ART.md` gives him a crown of candle stubs, and games already have candle kings, so make sure he reads as a monk drowned in wax and not as a king |

## How to run this again

1. `git fetch`, then read what changed since the commit named at the top.
2. `npm test`, `npm run typecheck`, `npm run build`, then the benchmark.
3. Go down the checklist, update the results and the commit, and keep closed findings with the commit that fixed them.
