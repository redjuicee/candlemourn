# QA against the brief

Every line of the brief as a test with a clear pass or fail. Findings come first, then the checklist, then what the owner added later, then the story and originality review.

**Pass 6.** Checked `main` at `a7cdd9c`, round five, on 2026-12-22. Run for this pass: the type check, the build, all 34 test files, 24 runs by the test player, 200 levels, and scripts on the real game rules (11,200 random trades, two presses on one thing, a night begun again, the house seen from every spot of 60 levels, and which hints a player gets to read in 80 runs). **The game itself wasn't opened.** Pictures are the builders' own (`shots/round5`, `shots/c-look`). Nothing has been measured on a real graphics card for this build; the newest such numbers are the play test's on `6ae2b04`. Three new classes are announced and left out here. Earlier passes: `6ae2b04`, `f692d68`, `cd427dd`, `14e4927`, `3e6d625`.

**The first brief, 60 lines**

| Result | Meaning | Now | Pass 5 | Pass 4 |
| --- | --- | --- | --- | --- |
| PASS | The test ran, or the file was read, and the proof is beside it | 46 | 45 | 45 |
| FAIL | Checked, and wrong today | 1 | 1 | 1 |
| RISK | Partly there, and may fail the line as it stands | 2 | 3 | 3 |
| NOT YET | Not tested yet. The test is written down for the next pass | 7 | 7 | 7 |
| HARDWARE | Can only be decided on the right graphics card. Never marked PASS from anything else | 3 | 3 | 3 |
| None | The licence of the code, which is the owner's choice | 1 | 1 | 1 |

**The owner's 14 new lines:** 10 PASS (8 in pass 5), 0 FAIL (2), 1 RISK (A13), 2 NOT YET (A2, A14), and A3 is ready for the owner to judge.

## Open findings, worst first

### 1. 60 fps is not shown, and the newest numbers got worse (P1, P2, A14)
On `6ae2b04` the play test ran the speed test nine times, on a computer faster than the target: **five passed and four failed**, by 1 to 7 late frames in 3,000 to 5,000, the worst 54 ms, and once with only 94.0% on time. The build before it had none over 33 ms. Other work on that computer explains at least a part. Round five has not been measured at all.
**Next:** the same runs on a quiet computer, `f692d68` against this build, and one with a walk through the door. A pass there still doesn't prove the target laptop.

### 2. One hint blocks the others, so some players are still not told (A13)
**Where:** `panel`, "I opens your keepsakes. Put something on." in `src/ui/words.ts`. It is only done once the page is opened. Until then it is wanted again for 40 seconds after every thing picked up, and it stands ahead of `door`, `doorUse`, `cupboard` and `loose` in the queue.
**Proof:** the game's own hint queue was run beside the test player. A hint counts as read after 2.5 seconds.

| | Never opens the keepsakes (48 runs) | Opens them when told (32 runs) |
| --- | --- | --- |
| Never told about the door home | 11 runs | 0 |
| Fell with things in the bag before being told that they fall | 6 of 10 | 1 of 8 |

**Fix:** show `panel` twice at most, or let `door` and `loose` go first.
**The words too:** "What is in the bag falls if you go out" can be read as leaving by the door. Before the first death nobody knows that "go out" means dying. "If you fall, what is in the bag falls with you" can't be misread.

### 3. One test fails on main
`test/world/nav.test.ts`, every time: in level 37 the way to one spot stops 0.85 m short of it, and the limit is 0.6. The levels changed when the house was moved, so an old weakness came to light. In 8,000 random ways over 200 levels one stopped far short: level 6, to a spot in the belfry 73 m away. A click on the screen never goes that far, so players will hardly notice. Main should be green before the new classes go in.

### 4. Our own garbage (P9)
The limit was just missed on `6ae2b04` (17.9 KB a frame by the code review against 16). The builders say round five makes 14 KB less. That needs a browser to count, so it is not confirmed here. The brief says none at all, so the line stays FAIL until somebody decides that a small amount is fine.

### 5. Not judged by anybody yet
Sound by ear. The game in a person's hand from start to end. Integrated graphics. Movement of shadows and smoke. The new HUD at 1280x720 and 2560x1440, since both pictures are 1600x900.

### 6. Smaller
- **Two of each name.** Ida and Ida Croom, Tobit Fenn and Brother Tobit, Sister Maud and Maud Skerry. Rename the three older ones unless a link is meant.
- **"+5% chance of a telling blow"** still doesn't say that it means a harder hit.
- **The locked skills** read "Level 2, 4, 3, 5" from left to right.
- **Two wax seals with a number:** the one on the map is the night and the one on the HUD is the level. On the first night both say 1.
- **`HINTS.arenaLamps`** in `text.ts` is still not used.
- **The run is at the short end:** 7:35 to 8:11 without shopping, and the brief says about 10 minutes.
- **The test computer's graphics card** is still named in the public history, not in the files. The owner's call. It is not a secret.

## Closed since pass 5

| Finding in pass 5 | Closed by |
| --- | --- |
| 1. Nobody tells the player about the home | All nine hints are shown now, and the lines for a door that refuses and for a bundle fetched or lost. What is left is finding 2 |
| 2. A browser that refuses to save says nothing | It is said once. A newer save is left alone, the tab opened last is the only one that writes, and a spare copy is kept (`test/home/tonight.test.ts`) |
| 3. A double click buys the next thing too | Every request names its thing and its price. Two presses on one thing bought it once, for 195 pennies |
| 4. The Mourner is lost in a crowd | A red coat, the only red cloth in the abbey, and a ring of health at the feet. Found at once in the middle of 60 (`shots/c-look/after-arena.png`) |
| 6. The two red tests | Both green. When three stand round her and none strikes for 1.2 s, the next one doesn't wait |
| 7. The HUD's small print | Health and Flame are long bars with large figures, and no wax lies over the keys (`shots/round5`) |
| 8. A 30 Hz screen is punished for good | Tested from 30 to 165 Hz: such a screen is not taken for a slow card, and a setting that failed is tried again after a day |
| 9. One hiccup blurs the picture | Two late answers in a row are needed |
| 10. The house at the edge of the picture | 29 m or more away. Seen from none of 247,948 spots in 60 levels, at any zoom |
| 10. A Tollman stands still for good | He keeps walking when something is in the way (builders' change, not run on level 1100 here) |
| Reloading pays twice | The same night has the same abbey, and what it has paid is remembered. 101 pennies stayed 101 |

## Checklist

### Goal

| # | The brief | Test | Result |
| --- | --- | --- | --- |
| G1 | Browser action RPG in three.js | Open the page, reach the first room | PASS. Opened from the public test page in Chrome |
| G2 | Isometric | Fixed 45-degree yaw, looking down | PASS. 45 and 52 degrees, long lens |
| G3 | Click-to-move | Click: the Mourner moves on the same step and arrives | PASS. `test/combat/control.test.ts` |
| G4 | One dungeon level | One level with the seven places | PASS. 200 levels checked, no fault in any |
| G5 | About 10 minutes | 8 to 12 minutes, by test player and by a person | RISK. 7:35 to 8:11 by test player without shopping, 8:11 for the average one, at the short end. No person has played it through |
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
| P1 | 95% of frames under 16.7 ms at 1080p | Heavy fight on an RTX 3060-class laptop in Chrome | HARDWARE. On `6ae2b04`, on a card faster than the target, seven of nine runs had 95% of frames in time and two did not (finding 1) |
| P2 | No frame over 33 ms | Same run | HARDWARE. On `6ae2b04`, on that faster card, four of nine runs had late frames, up to 54 ms (finding 1) |
| P3 | 60 enemies on screen, skills firing | At least 60 inside the picture, every skill cast | PASS. 60 in the picture on average by this review's count, all seven skills cast. The speed test fails below 60 |
| P4 | Fixed 60 Hz simulation apart from rendering | One step is always 1/60 s, whatever the frame rate | PASS. `main.ts` banks time and steps; the same seed gives the same run |
| P5 | Three tiers | `quality.ts`, wired up | PASS |
| P6 | Tier chosen by a short GPU test at startup | Fresh load measures and picks | PASS. It measures the card on WebGPU and WebGL 2, a slow screen is no longer taken for a slow card, and a setting that failed is tried again. Whether its limits fit the target is P1 and P8 |
| P7 | Resolution drops before the frame rate does | Finding 9, then a real run | NOT YET. Works in simulation (`test/perf/drs.test.ts`). Needs a real run |
| P8 | Low tier 60 fps on integrated graphics | Benchmark on low, on integrated graphics | HARDWARE |
| P9 | No allocations in the game loop | `test/perf/longrun` | FAIL. Not none. Said to be 14 KB a frame less than the 17.9 of `6ae2b04`, not counted here (finding 4) |
| P10 | Pools for projectiles, particles, damage numbers, enemies | Counts steady over a long fight | PASS. Ten minutes of heavy fight: 2,835 spawned, at most 113 at once, no memory held (`test/perf/longrun`) |
| P11 | Instance or batch everything repeated | Draw calls don't follow the number of enemies | PASS. One draw per kind of body |
| P12 | Shaders and textures ready behind the loading screen | Nothing new is compiled after "Go in", over a full run | PASS on the builders' run, not repeated here: a scripted whole run makes 0 pipelines, shaders, textures or targets after loading, on WebGPU and WebGL 2 |
| P13 | Paths and level generation in a Web Worker | Neither runs on the main thread | PASS. `engine/level.ts` goes through `world/client.ts` |
| P14 | High: under 300 draw calls | Overlay in the heavy fight, final art | PASS. 91 in the heavy fight, by the builders' count |
| P15 | High: under 1.5 million triangles | Same | PASS. 0.80 to 0.85 million on high, by a count that matched the real card on the last build |
| P16 | High: under 1 GB of GPU memory | three.js's own count | PASS. 155 MB by three.js's own count, 213 MB in the largest window tried |
| P17 | Debug overlay | Frame graph, draw calls, triangles, render scale | PASS, all four on screen with `?debug` or F3 |
| P18 | Playwright benchmark that fails when missed | Judges each limit | PASS. Fed bad runs, it fails or refuses each one. It now plays the right fight too |
| P19 | Numbers at the end of every milestone | A table for this build | PASS. A table for all three settings, with frame rates honestly left out |
| P20 | Cut visuals that break the contract | Each cut noted | NOT YET. Shadows and the fallen were cut down for triangles and noted. The rest waits for P1 |

### Look

From the play test's pictures of `cd427dd` on a real card, every room, and the builders' pictures of this round: the heavy fight, a hit, Osmer's rings and the ending.

| # | The brief | Test | Result |
| --- | --- | --- | --- |
| V1 | Dark gothic, strong contrast, light tells the story | Someone new can say where to go next | PASS. Every room can be read, in real-card pictures of `cd427dd`, warm light marks the way, and the Mourner in red is found at once in a crowd of 60 |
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
| O5 | No personal details or secrets | Every file and commit searched | PASS at `a7cdd9c`, 259 commits, all by the same bot author: no name, address, key or password. The history still names a graphics card (finding 6) |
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
| A13 | Rare things drop on death unless stashed | Things in the bag fall where she died and can be fetched, and the minimap shows where. Stashed things never fall. She is told this before the first time it can happen. What she wears and her money stay with her, unless the owner wants it harsher | RISK. The bag falls, can be fetched and is on the map; worn things, pennies and the cupboard are safe. She is told before the first time, but not always (finding 2) |
| A14 | None of it breaks the first brief | Going through the portal stalls no frame over 33 ms and compiles nothing. The home keeps the budgets, the 60 fps lines hold with the minimap on, the run is still about 10 minutes without shopping, and the first brief's lines are run again | NOT YET. The first lines were run again with no loss. No real-card numbers for this build, mixed ones for the last, and no timing of the door (finding 1) |

**The story of the home** holds. The people of the Late House came up because a lamp was lit again, each misses somebody without knowing whom, and Ida's six evenings are among the best writing in the game. It is a warm room and not a town of cheerful traders. The bill still says "Owed to you: one loaf".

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
| Candle games | *Candellum* (candle warriors in a wax factory), *Candlewyth* (a town lit by a wax called Tallew). Different stories |
| *Last Flame: The Dark Remembers* | The closest in dressing: an abbey, a lost girl, a candle, a hound and a "Bell Warden". The story isn't the same: you search for the girl by her candle. Keep the Tollman and Wickhound looking nothing like its creatures |
| World of Warcraft, Darkflame Cleft | Candle bosses who put out and light the room's candles. Osmer's second phase uses the same broad idea. Relighting by standing near and his reason for doing it are its own. `ART.md` gives him a crown of candle stubs, and games already have candle kings, so make sure he reads as a monk drowned in wax and not as a king |

## How to run this again

1. `git fetch`, then read what changed since the commit named at the top.
2. `npm test`, `npm run typecheck`, `npm run build`, then the benchmark.
3. Go down the checklist, update the results and the commit, and keep closed findings with the commit that fixed them.
