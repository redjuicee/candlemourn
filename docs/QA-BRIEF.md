# QA against the brief

Every line of the brief as a test with a clear pass or fail. Findings come first, then the checklist, then the story and originality review.

**Pass 2.** Checked `main` at `14e4927`, the first whole build, on 2026-12-22. The packages were installed at their pinned versions, and the type check, the build, every test file and 30 simulated runs were run. Pictures come from the public test page in Chrome, seven taken for this pass and twenty from the play test. The graphics card there is a desktop one **faster than the target**, so nothing here is a pass for frame rate. Pass 1 was `3e6d625`, before there was a game.

| Result | Meaning |
| --- | --- |
| PASS | The test ran, or the file was read, and the proof is beside it |
| FAIL | Checked, and wrong today |
| RISK | Partly there, and will probably fail the line as it stands |
| NOT YET | Not tested yet. The test is written down for the next pass |
| HARDWARE | Can only be decided on the right graphics card. Never marked PASS from anything else |

## Open findings, worst first

`docs/REVIEW.md` has the code faults (warnings on the floor that lie, the ending that can lock up). They are not repeated here, and they come before finding 6.

### 1. The speed test on the page says PASSED at a steady 30 fps
**Where:** `page()` in `src/engine/benchmark.ts`, used by `?bench=heavy`.
**Proof:** fed 33.33 ms frames with 9 ms of main-thread work, no GPU timing and 12 characters on screen, it prints PASSED. With 14 ms of GPU time it still does. Three causes: a missed refresh lasts 33.3 ms but only counts as late above 33.4; missing GPU timing is read as 0 ms; the number of characters is shown but never judged.
**Fix:** on a 60 Hz screen call a frame late above 25 ms, and allow none over 33 ms as the brief says. Without GPU timing, judge 95% of the intervals and say so. Fail below 60 characters. Say PASSED only with the render scale beside it. **Don't quote any PASSED from this page until then.**

### 2. The heaviest fight isn't the one in the brief
**Where:** `drive()` in `src/engine/benchmark.ts`, `src/game/systems/heavy.ts`.
**Proof:** 60 are alive, but with the game's own camera at 16:9 the picture holds 44 of them in the middle case, 21 at the fewest and 59 at the most, over 30 seconds. The Censer is never cast: the script holds its button without ever pressing it, so the Censer animation plays for 0.0 seconds.
**Fix:** keep the crowd within about 7 m, or raise it until 60 are inside the picture, and log the lowest count. Set `pressed` for the Censer at beat 180.

### 3. The picture is mostly black, and the hero is the hardest thing in it to see
**Where:** nearly every picture. Too dark is already being worked on; these are the parts to fix.
**Proof:** 58 to 73% of the play area is under 5% brightness in the seven pictures measured. In the Row of Names the Mourner can hardly be found at all.
- **The Mourner is a black cut-out.** The lantern hangs on the far side, so the side facing the camera gets no light.
- **The Mourner's own shadow** is a hard black wedge from the feet to the bottom of the screen, in most pictures, across the ground nearest the player. Leave the Mourner out of the lantern's shadow, or soften it to a small patch.
- **The Great Candle is dark.** `ROOMS.md` calls it one enormous warm light that breathes. In the Keeping it is a brown shape at the edge, darker than the candle stubs round it. It is the heart of the story and should be the brightest thing in the game.
**Fix:** a weak, shadowless fill light that belongs to the Mourner; the Great Candle lit from its own flame; then lift the fill until floor edges can be read at the border of the screen. A lamp being lit already shows how good it can look: the light rolls out over the floor and the dead stop at its edge.

### 4. The project's own tests fail on main
**Proof:** 5 of 21 test files fail.

| Test | Says | Real? |
| --- | --- | --- |
| `perf/longrun` | 12 KB allocated a step in a 60-enemy fight, most of it in enemy steering, and 347 KB more held after 10 minutes | Yes. The brief says no allocations |
| `perf/allocations` | 486 places in the game loop | Partly. Many are sound being prepared, which the check follows by mistake |
| `perf/purity` | `src/world/client.ts` reads the clock | Harmless, but move it or allow it on purpose |
| `perf/assets` | 8 kit pieces missing | No. They are there, with their mesh one level down. Fix the test |
| `bot/bot` | a better player isn't hurt less | A result of finding 5 |

**Fix:** get to zero failures before the next milestone, or a new failure won't be noticed.

### 5. The balance test doesn't play this game
**Where:** `test/bot/rig.ts` looks for parts by names that the merged code doesn't use.
**Proof:** `node test/bot/run.ts` reports pretend enemies, boss, level and paths, and all 36 runs stop at the start. `docs/BALANCE.md` still says nothing real has been measured.
**Fix:** use `systems` from `src/game/systems.ts` and `createLocalNav`. With that change made in a throwaway copy, 29 of 30 runs finished and the last stopped on a fault in the test player. What it measured, ten runs of each kind of player:

| | Promised | Careless | Average | Good |
| --- | --- | --- | --- | --- |
| Whole run | 10:00 | 7:41 | 7:53 | 7:57 |
| Osmer | 1:30 | 1:04 | 1:04 | 1:16 |
| Lychgate Stair | 1:00 | 0:19 | 0:28 | 0:20 |
| Most on screen at once | 60 | 44 | 34 | 37 |
| Deaths in a run | | 1.9 | 0.3 | 0.1 |
| Time under a quarter Flame | 10 to 35% | 15% | 42% | 22% |

The test player knows the way and never stops to read, so a person will take longer. Animation lengths were left at one second, as they are in every headless run. Read it as: the length is about right or a little short, Osmer is too quick, and the big fight never reaches 60.

### 6. Warnings on the floor draw a pentagram
**Where:** `src/fx/decals.ts`, seen in the Row of Names with four Tallowed round the Mourner.
**Why:** each swing's outline is a bright red wedge, and several wedges across each other make a five-pointed star in a circle. It looks like a demon-summoning mark, in a game whose whole point is that the dead aren't evil. It is also hard to tell where one blow ends and the next begins.
**Fix:** draw the outline only on the outer edge, fill softly, and use the wax colour of the rest of the game and not blood red.

### 7. Flames stand on a white stick beside their bowl
**Where:** `src/engine/flames.ts`; torches and the four lamps in the Keeping.
**Why:** the flame is a flat picture that always runs straight up the screen, while the camera looks down at 52 degrees. A big one therefore slides off its bowl, and its thin base shows as a bright rod reaching the floor. The Great Candle's own room shows it worst.
**Fix:** start the shape at the wick with no stem, tilt big flames towards the world's up, and check a brazier at full size.

### 8. Texts cover each other, and the hero
**Where:** the first fight on the stair, seen in play: an inscription, the third opening line and a name of the dead, all within a few seconds, two of them almost touching. At the Belfry lamp the inscription lies across the Mourner for the whole fight. In the Pouring Hall an item's label and an enemy's name print over each other and neither can be read.
**Fix:** hold inscriptions back while the opening is still running and while something is attacking, hang them on the wall side of the lamp, and hide item labels under an enemy's name.

### 9. Dynamic resolution, unchanged since pass 1
**Where:** `src/engine/drs.ts`. On a sudden load it misses 6 frames, then settles at 0.62 where 0.71 was enough. Without GPU timing it only acts after frames are late, which is after the frame rate drops and not before.
**Fix:** ignore timings taken before the last change took effect, climb whenever under the target, and lower the scale just before a known heavy moment.

### 10. No benchmark for this build
**Where:** `docs/BENCHMARKS.md`. The only table is from the engine base, with stand-in art and a stand-in fight. The brief asks for the numbers at the end of every milestone, and several milestones arrived in one merge.
**Fix:** fix 1 and 2, then add a table for this build on all three quality levels, naming the graphics card.

### 11. A browser that can't draw the game shows a raw error
**Where:** `src/main.ts`, last line. In a browser without 3D the title reads "The candle would not light: Cannot read properties of null (reading 'getSupportedExtensions')". The right words are already written, as `UI.noGraphics`, and nothing uses them there.
**Fix:** show `UI.noGraphics` and keep the raw text for the console.

### 12. Story: none of the five holes from pass 1 is closed
`text.ts` has only gained labels. In order of how much each would give:
1. **Who sent for you.** The opening asks and nothing answers. Let it be Osmer, in `end`, before "Thank you for coming out.": *"I sent for you. I remember now. It was only to be one night."*
2. **Let the player say the name.** `src/ui/scenes.ts` plays "Linnet." by itself 1.4 seconds into the naming. Make it a button, like "Put it out".
3. **The lamps can give the ending away first.** Memories go with rooms, and the halls can be done in any order. Give them by order lit: bells, stairs, name.
4. **What happened to the monks.** Some were alive while Osmer was stealing. One inscription settles it: *"We took turns sitting up with him. / I am the last turn."*
5. **Kit Marrow, aged six and three quarters**, is still announced after the player cuts down an adult body. Carve that line by the low shelf in the Pouring Hall.

### 13. Smaller
- `src/game/systems/loot.ts` still builds items and their names in the middle of a fight, and `LevelState.finished` still grows.
- About one level in five (88 of 400) has one of the dead standing slightly inside something solid, nearly always in the Row of Names. In three simulated runs nobody stayed stuck.
- Tied names can still come up back to back. About 29 of the dead are now named in a run, up from a guess of 16, so far more pairs will be seen.
- Being hit turns a body into a flat white cut-out for a moment. Tint it and keep the shading.

## Closed since pass 1

| Finding in pass 1 | Closed by |
| --- | --- |
| No `ASSETS.md`, licence missing | `ASSETS.md` lists everything, and the Apache 2.0 text ships beside the transcoder |
| No way to test on a real card | `?bench=heavy` on the test page (but see finding 1) |
| No room for a depth pre-pass | There is none in `src/engine/pipeline.ts` |
| Build can't start | It opens, loads and plays |
| Light 255 never draws | `MAX_LIGHTS` is 255 |
| Eleven inscriptions had no place | All 36 are placed. 33 are in every one of 40 levels, the other three in about 80% |

## Checklist

### Goal

| # | The brief | Test | Result |
| --- | --- | --- | --- |
| G1 | Browser action RPG in three.js | Open the page, reach the first room | PASS. Opened from the public test page in Chrome |
| G2 | Isometric | Fixed 45-degree yaw, looking down | PASS. 45 and 52 degrees, long lens |
| G3 | Click-to-move | Click: the Mourner moves on the same step and arrives | PASS. `test/combat/control.test.ts` |
| G4 | One dungeon level | One level with the seven places | PASS. 40 seeds made, each with 3 lamps, the arena and one pair of shoes |
| G5 | About 10 minutes | 8 to 12 minutes, by test player and by a person | RISK. 7:53 by test player (finding 5). No person has played it through |
| G6 | One playable class | No class choice anywhere | PASS |
| G7 | A boss | Osmer reached, fought through 3 phases, finished | PASS in simulation, 29 of 30 runs. The ending hasn't been watched on screen |
| G8 | Each system finished before the next | Milestone exits in `DESIGN.md` met in order | RISK. Everything arrived in one merge. Nobody has yet judged the first fight alone |
| G9 | Named, public repo | GitHub says public | PASS |
| G10 | Good lore | Story review below | RISK. Strong, with five holes still open (finding 12) |

### Stack

| # | The brief | Test | Result |
| --- | --- | --- | --- |
| S1 | TypeScript, strict | `tsc --noEmit` clean | PASS, no errors |
| S2 | Vite | `vite build` | PASS, 8.4.5 |
| S3 | Latest stable three.js, pinned | Exact version against the npm registry | PASS, 0.188.0 |
| S4 | WebGPURenderer from `three/webgpu` | Runs on it | PASS. WebGPU seen running on a real card |
| S5 | Automatic WebGL 2 fallback | `?webgl`: same pictures, no errors | NOT YET. The reviewer has run it on WebGL 2; the pictures haven't been compared |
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
| P3 | 60 enemies on screen, skills firing | At least 60 inside the picture, every skill cast | FAIL (finding 2) |
| P4 | Fixed 60 Hz simulation apart from rendering | One step is always 1/60 s, whatever the frame rate | PASS. `main.ts` banks time and steps; the same seed gives the same run |
| P5 | Three tiers | `quality.ts`, wired up | PASS |
| P6 | Tier chosen by a short GPU test at startup | Fresh load measures and picks | PASS. Measured 1.4 ms and picked high. The limits are still guesses for other cards |
| P7 | Resolution drops before the frame rate does | Finding 9, then a real run | RISK |
| P8 | Low tier 60 fps on integrated graphics | Benchmark on low, on integrated graphics | HARDWARE |
| P9 | No allocations in the game loop | `test/perf/longrun` | FAIL (finding 4) |
| P10 | Pools for projectiles, particles, damage numbers, enemies | Counts steady over a long fight | RISK. Bodies are cleaned up, but the memory test fails |
| P11 | Instance or batch everything repeated | Draw calls don't follow the number of enemies | PASS. One draw per kind of body; 101 calls with 61 on screen in the engine log |
| P12 | Shaders and textures ready behind the loading screen | Nothing new is compiled after "Go in", over a full run | NOT YET. There is a warm-up that draws everything twice; nobody has measured what slips past it |
| P13 | Paths and level generation in a Web Worker | Neither runs on the main thread | PASS. `engine/level.ts` goes through `world/client.ts` |
| P14 | High: under 300 draw calls | Overlay in the heavy fight, final art | NOT YET. 81 in the first room |
| P15 | High: under 1.5 million triangles | Same | NOT YET. 168,000 in the first room |
| P16 | High: under 1 GB of GPU memory | three.js's own count | PASS so far. 213 MB at 2552 x 1274 |
| P17 | Debug overlay | Frame graph, draw calls, triangles, render scale | PASS, all four on screen with `?debug` or F3 |
| P18 | Playwright benchmark that fails when missed | Judges each limit | FAIL (findings 1 and 2) |
| P19 | Numbers at the end of every milestone | A table for this build | FAIL (finding 10) |
| P20 | Cut visuals that break the contract | Each cut noted | NOT YET. Needs P1 first |

### Look

From pictures on the high tier of every place except the Ninth Stair, and of the first fights, a lamp being lit and a death.

| # | The brief | Test | Result |
| --- | --- | --- | --- |
| V1 | Dark gothic, strong contrast, light tells the story | Someone new can say where to go next | FAIL today (finding 3). The mood is right, and the first room and the Well already look like a big game. Most of the rest can't be seen |
| V2 | Physically based materials | Stone, iron and wax differ under one light | PASS. Wet stone against wax is clear |
| V3 | HDR, filmic tone mapping, grading | Half-float targets, ACES, a grade | PASS. Big flames still burn out to flat white |
| V4 | Cascaded shadows, one key light | Two cascades on high, no seam while walking | NOT YET. In the code; not watched in motion |
| V5 | Many small lights, clustered or tiled | No popping at tile edges | NOT YET. 53 lights a level; not watched in motion |
| V6 | Ambient occlusion | On and off compared | NOT YET. In the code |
| V7 | Bloom | Only flames and spells glow | PASS |
| V8 | Volumetric fog with light shafts | A shaft in the Cloister Well | PASS. The best picture in the game |
| V9 | Depth-based soft particles | No hard line where smoke meets the floor | NOT YET. In the code |
| V10 | Subtle vignette | Not noticed until switched off | NOT YET. Can't be judged while the edges are black |

### Originality and the public repo

| # | The brief | Test | Result |
| --- | --- | --- | --- |
| O1 | Original names | Web search, below | PASS on what was searched |
| O2 | Original art | Compare with known games | PASS on what was seen. The dead read as people run to wax. Finding 6 is the one borrowed-looking mark |
| O3 | Original interface | No two liquid globes round a skill bar | PASS, and well done. One candle is both bars: its height is health, its flame is Flame |
| O4 | Original story beats | Review below | PASS, with two likenesses to keep an eye on |
| O5 | No personal details or secrets | Every file and commit searched | PASS at `14e4927`, 60 commits |
| O6 | Licence of the code | `LICENSE` file | None. The public can read the code but has no right to reuse it. The owner's choice, not a fault |

## The two departures

**Art made from scratch by script instead of CC0 packs.** On licences this is safer than the brief, and it helps originality. The risk is the look. The brief wants the picture of a big-budget game, and `docs/ART.md` gives characters no textures at all, only colours per vertex, for models about 130 pixels tall. The owner was asked on 2026-12-22 and chose to keep it handmade, so this is settled and no longer counts against the brief. The look still has to pass: judge the milestone 2 picture against V1 to V3 honestly. If it looks like plain plastic, improve the materials before more is built on it.

**Benchmark on a software renderer.** It can prove the budgets, the counts and that the script fails when it should. It can't say anything about P1, P2 or P8. The test page now lets anyone with the right card run it, once findings 1 and 2 are fixed.

## The story, as a demanding reader

**It is good.** The central idea is specific and its own: grief as a trade with an end, and a father who burned everyone's grief to keep his and lost the name he was doing it for. The monsters follow from it, the level follows from it, and the last button is the right one. The voice holds nearly everywhere, and the jokes make the sad lines work. The best single line is the Window Lamp: "Lit for a son at sea. He came home and nobody told the lamp."

**The big holes** are in finding 12. Smaller ones, all still open:

- **Nobody says the dead want this.** That they attack because they want to be finished is the heart of `LORE.md`, and no line in the game says it. A player will see ordinary monsters. One scratched line on the first stair would do: *"If you have a light, please. / I have been up long enough."*
- **How the Mourner knows the names.** The valley has forgotten them and the wall is scraped, yet each kill names a person. Say once that the candle tells you, in the first hint about names: *"Put one out and it tells you who it was."*
- **The dogs.** They never had candles, so the rule that raises the dead doesn't cover them. `LORE.md` needs half a sentence: the wax they lay in had other people in it.
- **"Over the hill, where the forgetting did not reach"** clashes with "You cannot remember who lit the lantern", both in `LORE.md`. The game itself only says you didn't light it, which is better. Fix the document.
- **Why the names were scraped off** is never given. If Osmer ordered it so that nobody would notice the theft, the mason's line can carry it.
- **Una Slate** "buried him Monday", but the abbey buries on Tuesday. It is saved by "If wet, the other way about", which may be the joke. If it isn't, swap the days.
- **A name or a nickname?** "They called her Linnet" sounds like a nickname, so her given name stays lost. Osmer asks what she was *called*, so it works. Keep it on purpose, and never write "her real name" anywhere.
- **Similar names:** Osmer, Brother Osric and Osric's ring; Brother Aldous and Aldo Rusk; Brother Tobit, Tobias Rill and Tib Ravel. Rename Osric, since he shares a screen with the boss.
- **One pattern too often:** 79 of the 114 names continue with "who". Rewriting about twenty would stop the list sounding like a list when the end screen reads it back.

**Lines that don't work**

All three are still in the game.

| Line | Problem | Try |
| --- | --- | --- |
| "He is weaker lit." (hint) | Reads as a typing error | "He is weaker in the light." |
| "Nobody here could have said a few words. Better not." (death) | Can't be understood | "Nobody here could have said a few words for you." |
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
