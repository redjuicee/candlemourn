# QA against the brief

Every line of the brief as a test with a clear pass or fail. Findings come first, then the checklist, then what the owner added later, then the story and originality review.

**Pass 4.** Checked `main` at `f692d68`, round three, on 2026-12-22. The type check, the build, all 27 test files, 24 runs by the test player, 200 levels and the script of the speed test were run for this pass. **The game itself wasn't opened.** Pictures of this build are the builders' own (`shots/r3-engine`, `shots/r3-audioui`); pictures and numbers from a real graphics card are the play test's on the build before it (`cd427dd`), on a card faster than the target. Earlier passes: `cd427dd`, `14e4927`, `3e6d625`.

| Result | Meaning | Now | Pass 3 | Pass 2 |
| --- | --- | --- | --- | --- |
| PASS | The test ran, or the file was read, and the proof is beside it | 45 | 41 | 36 |
| FAIL | Checked, and wrong today | 1 | 3 | 5 |
| RISK | Partly there, and may fail the line as it stands | 3 | 5 | 5 |
| NOT YET | Not tested yet. The test is written down for the next pass | 7 | 7 | 10 |
| HARDWARE | Can only be decided on the right graphics card. Never marked PASS from anything else | 3 | 3 | 3 |
| None | The licence of the code, which is the owner's choice | 1 | 1 | 1 |

These are the 60 lines of the first brief. The owner's 14 new lines (minimap, HUD, home, merchants, stash) are counted by themselves, and none is built yet.

## Open findings, worst first

### 1. The Mourner still gets lost in a crowd
**Where:** `shots/r3-engine/heavy-fight.png`. There is now a pool of light at their feet and a warm edge where others hide them, and it helps. But hood and coat are the same pale wax as everybody round them, and in a full fight it takes a search to find them.
**Fix:** colour, not light. A dark coat, or one strong colour nobody else in the abbey wears. The new HUD and the minimap won't help with this one.

### 2. A 30 Hz screen is punished for good
**Where:** `src/engine/drs.ts` and the last lines of `frame()` in `src/main.ts`. Finding B1 in `docs/REVIEW.md`, not fixed.
**Proof:** given steady 33.3 ms frames with 5 ms of work and no GPU timing, the picture drops to its smallest size within a second and stays there. After ten seconds the setting is written off for that card, and nothing ever takes that back. A battery saver is enough to cause it, in browsers without GPU timing.
**Fix:** if the smallest size doesn't make the interval shorter, size isn't the cause. Go back to full size and write nothing off.

### 3. Our own garbage is still over the limit
17 to 18 KB a frame on medium and high against the project's 16, from 28 to 33. Low passes with 15. The brief says none at all. The step is down to 2.5 KB. What is left is mostly in the effects: `burn`, `showZones`, `spawn`, `burst`. three.js makes about three times as much, so look at the pauses on a real card before spending long on it.

### 4. No numbers from a real card for this build
Triangles, draw calls and enemies in the picture were counted without a graphics card. The way they were counted is sound: the same count gave 2.08 million for the last build, where the real card had said 2.09. Speed was not measured at all. The heavy fight is heavier than before, with 76 alive, so the old times don't carry over.

### 5. One hiccup blurs the picture for seconds
Found in the play test (19), and `drs.ts` hasn't changed. A single late answer from the card drops the size at once, and it creeps back for up to 16 seconds. Ask for two in a row.

### 6. One test file still fails on main
`perf/allocations` lists one place: a `splice` in `src/ui/words.ts` when a line is taken back. It runs a few times in a night. Say so in the code, as the message asks, so that main is green before the home is built on it.

### 7. Careless players die more
3.6 deaths a run from 2.3, and 1.8 tries at Osmer. Average and good stay at 0.1 and 0. Only eight runs each, so look again with more. It matters now, because dying is about to cost things.

### 8. Smaller
- **"+5% chance of a telling blow"** is still on the keepsakes page. A player won't know it means a harder hit.
- **`HINTS.arenaLamps`** in `text.ts` still says "He is weaker lit." Nothing shows it. Delete it.
- **A Tollman can stand still for good** between two biers in the Row of Names (level seed 1100, from the balance notes). He can still be reached, so nothing is blocked.
- **The test computer's graphics card** is out of the files, but the public history and older branches still name it. Taking it out means rewriting history, which is the owner's call. It is not a secret.

## Closed since pass 3

| Finding in pass 3 | Closed by |
| --- | --- |
| 1. The ending can lock up | Played again with the same steps: Osmer burns out while the Mourner is down, she gets up, and the ending comes. `test/enemies/ending.test.ts` keeps it so |
| 2. Too many triangles | 0.80 to 0.85 million on high, from 2.08. The living are always drawn first, at most 44 of the fallen |
| 4. WebGL 2 always picks high | It waits for the card now, and both kinds pick the same setting |
| 5. Warnings: pentagram, smoke, left behind | Only the far edge is drawn whole, so crossing blows read as arcs. They lie over fire and smoke, follow the game's clock and go when a blow is called off |
| 6. The speed test's fight | All seven skills are cast, the Censer 8 times in 35 seconds. The picture holds 60 on average by this review's count, 64 by the builders'. Fewer than 60 fails, and a pass at a smaller picture says so |
| 8. Dying pays better than living | A lamp gives back all health |
| 9. Texts cover each other | One queue: Osmer, then a lamp's memory, titles, hints, and walls last. Not seen on screen yet |
| 10. The Great Candle goes out unseen | The view moves to it, the flame goes out in the picture and the room sits down. The best moment of the game now |
| 11. Osmer's old test | Its limit follows his new health |
| 12. Length and crowd | 8:06 for the average player, Osmer 1:31, 53 on screen in the Row of Names |
| 13. Smaller | Plain words without 3D, the death line, `DESIGN.md`, the card's name in the files |

## Checklist

### Goal

| # | The brief | Test | Result |
| --- | --- | --- | --- |
| G1 | Browser action RPG in three.js | Open the page, reach the first room | PASS. Opened from the public test page in Chrome |
| G2 | Isometric | Fixed 45-degree yaw, looking down | PASS. 45 and 52 degrees, long lens |
| G3 | Click-to-move | Click: the Mourner moves on the same step and arrives | PASS. `test/combat/control.test.ts` |
| G4 | One dungeon level | One level with the seven places | PASS. 200 levels checked, no fault in any |
| G5 | About 10 minutes | 8 to 12 minutes, by test player and by a person | RISK. 7:32 to 8:50 by test player, 8:06 for the average one. No person has played it through |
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
| P1 | 95% of frames under 16.7 ms at 1080p | Heavy fight on an RTX 3060-class laptop in Chrome | HARDWARE |
| P2 | No frame over 33 ms | Same run | HARDWARE |
| P3 | 60 enemies on screen, skills firing | At least 60 inside the picture, every skill cast | PASS. 60 in the picture on average by this review's count, all seven skills cast. The speed test fails below 60 |
| P4 | Fixed 60 Hz simulation apart from rendering | One step is always 1/60 s, whatever the frame rate | PASS. `main.ts` banks time and steps; the same seed gives the same run |
| P5 | Three tiers | `quality.ts`, wired up | PASS |
| P6 | Tier chosen by a short GPU test at startup | Fresh load measures and picks | RISK. It measures the card on WebGPU and WebGL 2, but a 30 Hz screen writes a good setting off for good (finding 2). The limits are worked out and not measured |
| P7 | Resolution drops before the frame rate does | Finding 9, then a real run | NOT YET. Works in simulation (`test/perf/drs.test.ts`). Needs a real run |
| P8 | Low tier 60 fps on integrated graphics | Benchmark on low, on integrated graphics | HARDWARE |
| P9 | No allocations in the game loop | `test/perf/longrun` | FAIL (finding 3) |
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
| V1 | Dark gothic, strong contrast, light tells the story | Someone new can say where to go next | PASS. Every room can be read now, in real-card pictures of `cd427dd`, and warm light marks the way. The Mourner in a crowd is finding 1 |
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
| O5 | No personal details or secrets | Every file and commit searched | PASS at `f692d68`, 131 commits: no name, address, key or password. The history still names a graphics card (finding 8) |
| O6 | Licence of the code | `LICENSE` file | None. The public can read the code but has no right to reuse it. The owner's choice, not a fault |

## Asked for on 2026-12-22, after round two

The owner's words: a minimap; a HUD that looks more premium; a "home" reached by a portal after a certain checkpoint; "a bunch of merchants" to buy and sell armour, accessories and enchantments; and "stashing rare items so it won't drop on death".

**None of it is on `main` at `f692d68`**, so every line reads NOT BUILT. What the tests add to those words is this review's reading, and the owner can change any of it.

| # | Asked for | It passes when | Result |
| --- | --- | --- | --- |
| A1 | A minimap | It is on screen while playing, without a key. Over 40 levels, walls and doors on it match the floor she can walk on, and her mark is within half a metre and points the right way | NOT BUILT |
| A2 | A minimap that helps | Someone new finds the next lamp from it. It shows lit and unlit lamps, the way to the last stair, the portal, and where her dropped things lie. Rooms not yet seen stay blank | NOT BUILT |
| A3 | A premium HUD | **Only the owner can pass this one**, with the old and the new side by side at 1920x1080. Before it is shown: one style throughout, nothing left as plain text on black, key letters and figures readable at 1280x720 and 2560x1440, nothing covers the Mourner or another part | NOT BUILT |
| A4 | Still our own HUD | It keeps the candle whose height is health and whose flame is Flame. No two globes, no borrowed frames (line O3) | NOT BUILT |
| A5 | A home | One safe place: no enemy, no damage and no lost Flame in ten minutes there | NOT BUILT |
| A6 | A portal after a checkpoint | None before the first lit lamp, one at every lit lamp after it. There and back lands her at the same lamp, with the same dead, doors, health and things. It can't be used as a way out of a fight, and Osmer's room can't be skipped or left half done | NOT BUILT |
| A7 | A bunch of merchants | At least three people to walk up to, each with a name, a voice and wares of their own | NOT BUILT |
| A8 | Buying and selling | Both work with mouse and with keys. The price and what it does to her numbers show before the click. A mistaken sale can be bought back at the same price while she is there | NOT BUILT |
| A9 | Armour and accessories | Every slot she can wear is on sale and can be sold: snuffer, shroud, lantern, ring | NOT BUILT |
| A10 | Enchantments | A thing can be made better, or one of its lines changed. The cost is shown first, and it never makes the thing worse without saying so | NOT BUILT |
| A11 | Money that can't break | 10,000 random trades: never below zero, never a thing twice or gone, and buying and selling back never earns a penny | NOT BUILT |
| A12 | A stash for rare things | What is put in is there after a death, after a new night and after closing the browser. **Nothing but the settings is saved today**, so this needs a save, a version number in it, and plain words when the browser refuses to store | NOT BUILT |
| A13 | Rare things drop on death unless stashed | Things in the bag fall where she died and can be fetched, and the minimap shows where. Stashed things never fall. She is told this before the first time it can happen. What she wears and her money stay with her, unless the owner wants it harsher | NOT BUILT |
| A14 | None of it breaks the first brief | Going through the portal stalls no frame over 33 ms and compiles nothing. The home keeps the budgets, the 60 fps lines hold with the minimap on, the run is still about 10 minutes without shopping, and the first brief's lines are run again | NOT BUILT |

**Watch for**

- **The story.** A Mourner hired for one night, in a valley that forgot everyone, needs a reason for a shop. The best one is already in the game: the bill at the end, "Owed to you: one loaf". People who come up to the abbey gate at night because a lamp is lit again fit, and each could miss somebody without knowing whom. A town square with cheerful traders doesn't fit.
- **"Take another night".** The things, the stash and the money outlive the night, so the second one must be worth playing. `handover/economy.md` has measured numbers for that.
- **Names.** Home, portal and merchants are the common furniture of this kind of game, which is fine. Their names, looks and layout have to be ours. Search the names before they go in, as for the others.

**The HUD today**, for whoever redraws it, from the play test's pictures. The candle and the painted skill pictures are good and should stay. What looks cheap: level and key labels are tiny and grey; locked skills are empty arches with a word in them; the experience bar is a hairline; the lamps at the top right are a line of small text on a black patch; enemy names have a plain black bar; and nothing ties these parts to each other.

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
| Candle games | *Candellum* (candle warriors in a wax factory), *Candlewyth* (a town lit by a wax called Tallew). Different stories |
| *Last Flame: The Dark Remembers* | The closest in dressing: an abbey, a lost girl, a candle, a hound and a "Bell Warden". The story isn't the same: you search for the girl by her candle. Keep the Tollman and Wickhound looking nothing like its creatures |
| World of Warcraft, Darkflame Cleft | Candle bosses who put out and light the room's candles. Osmer's second phase uses the same broad idea. Relighting by standing near and his reason for doing it are its own. `ART.md` gives him a crown of candle stubs, and games already have candle kings, so make sure he reads as a monk drowned in wax and not as a king |

## How to run this again

1. `git fetch`, then read what changed since the commit named at the top.
2. `npm test`, `npm run typecheck`, `npm run build`, then the benchmark.
3. Go down the checklist, update the results and the commit, and keep closed findings with the commit that fixed them.
