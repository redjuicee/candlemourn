# QA against the brief

Every line of the brief as a test with a clear pass or fail. Findings come first, then the checklist, then the story and originality review.

**Pass 1.** Checked `main` at `3e6d625` on 2026-12-22. At that commit there is no `src/main.ts`, renderer, art, level or screen yet, so most lines can't be tested. The branches `kit`, `heroart` and `enemyart` held no commits of their own.

| Result | Meaning |
| --- | --- |
| PASS | The test ran, or the file was read, and the proof is beside it |
| FAIL | Checked, and wrong today |
| RISK | Not built yet, but the plan as written will probably fail the line |
| NOT YET | Nothing to test yet. The test is written down for the next pass |
| HARDWARE | Can only be decided on a real graphics card. Never marked PASS from a software renderer |

## Findings, worst first

Each has where it is, how to see it and a suggested fix. F = fails today, R = will fail if nothing changes, S = story.

### 1. R: The contract can't be passed as the benchmark is likely to measure it
**Where:** the benchmark (`bench/run.mjs`, not on main yet), `FRAME_MS` in `src/engine/quality.ts`.
**Why:** on a 60 Hz screen a frame lasts 16.67 ms, or 33.3 ms if one refresh is missed. So one missed refresh already breaks "no frame over 33 ms", and ordinary timer noise around 16.67 puts many good frames over 16.7.
**Fix:** record three things per frame: main-thread time, GPU time, and the interval between frames. Judge 95% under 16.7 ms on the larger of CPU and GPU time, and judge missed refreshes on the interval. Print all three and the rule used, and run with frame-rate limiting off as well. Don't loosen the numbers without the owner's word.

### 2. R: Nobody working on the game has the target graphics card
**Where:** every line marked HARDWARE.
**Why:** the build machines render in software. A pass on a desktop card faster than an RTX 3060 laptop proves nothing about the target, and nothing here tests integrated graphics at all.
**Fix:** put the benchmark in the page itself (for example `?bench=heavy`), with a results box to copy that includes the adapter name, so anyone with the right laptop can run it from a link with no install. Until then, write "not measured on target hardware" beside every benchmark table. On a faster card, report GPU milliseconds and never a pass.

### 3. F: `ASSETS.md` does not exist, and a third-party binary is already shipped
**Where:** `public/basis/basis_transcoder.js` and `.wasm`. `CLAUDE.md` requires a line in `ASSETS.md`.
**Proof:** both files are byte for byte the ones in the three 0.188.0 package (SHA-256 `8478b5b6…` and `6cf17dc8…`), which come from Basis Universal by Binomial, under Apache 2.0. Nothing in this public repo says so.
**Fix:** add `ASSETS.md` now with this entry and the licence text beside the files. Add one line per art file as it lands: name, script that makes it, "original, made for this project".

### 4. R: Triangle budget has no room for a depth pre-pass
**Where:** triangle ceilings in `docs/ART.md`, against 1.5 million on high.
**Sum:** 42 Tallowed, 10 Wickhounds, 5 Chandlers, 3 Tollmen and the Mourner are about 295,000 triangles. The camera pass and two shadow cascades make that about 884,000, which leaves about 205,000 visible dungeon triangles per pass. With a depth pre-pass as well it is about 1.18 million, which leaves about 80,000 per pass. The Row of Names alone can reach about 120,000 at its ceilings.
**Fix:** decide now what counts (all passes, which is what the renderer reports), and either skip the pre-pass, or draw a cut-down mesh in the far cascade.

### 5. R: Dynamic resolution misses frames on a sudden load, then lowers the picture too far
**Where:** `src/engine/drs.ts`.
**Proof:** the class was run against a simple model of a GPU (3 ms fixed, the rest by pixel count, timings three frames late).

| Load goes from 9 ms to 22 ms | Late frames with GPU timing | Late frames without it | Final scale with timing |
| --- | --- | --- | --- |
| at once | 6 | 12 | 0.62 |
| over 0.5 s | 0 | 12 | 0.67 |
| over 2 s | 0 | 10 | 0.70 |

The scale that would hit the 12.5 ms target is 0.71. After a sudden load it ends at 0.62, about 23% fewer pixels than needed, and stays there, because it only climbs again under 10 ms. Without GPU timing it can only react once frames are late, which is after the frame rate drops and not before, as the brief asks.
**Fix:** ignore timings that were taken before the last change took effect, and let it climb whenever it is under the target. Before a known heavy moment (a pack waking, Dawnfall, the third lamp), lower the scale in advance.

### 6. R: Everything is being built at once
**Where:** the brief says every system must be finished and feel good before a new one is added. `docs/DESIGN.md` milestone 3 says the same: twenty Tallowed must be fun with nothing else in the game.
**Why:** the work is split so that all skills, enemies, loot, the boss, sound and screens arrive together. That is a fair way to use many hands, but no one gets to judge the first fight alone.
**Fix:** keep the milestones as gates when merging. Merge movement, Reap, Lance, Wickstep and Tallowed first, play that, and hold the rest on branches until it is good.

### 7. R: The house rule on allocation and the loot code's own plan disagree
**Where:** `keptName()` in `src/game/text.ts` says to call it when an item drops; `Item` and `Affix` in `src/game/game.ts` are plain objects with strings; `LevelState.finished` is a growing array. Drops and kills happen inside `step()`, where `CLAUDE.md` bans string building, literals and `new`.
**Fix:** roll the run's items and join their names behind the loading screen, then hand them out by index. Make `finished` a fixed `Uint8Array` with a count.

### 8. F: The build can't start on main
**Where:** `index.html` loads `src/main.ts`, and `package.json` has `bench` and `shot` commands; none of the three files exists on main.
**Fix:** expected this early, since they belong to the engine branch. It should be the first thing merged, so that every later merge can be opened and looked at.

### 9. S: The story never says who sent for you, and the answer is already lying there
**Where:** `OPENING`, `stair_wanted`, `OSMER.end` in `src/game/text.ts`.
**Why:** the opening asks who sent for the Mourner. The chalk on the stair says "Mourner wanted, one night, to sit with (the rest has been rubbed out)". Nothing ever pays this off, and a reader will also ask why a mourner turns up eleven years late.
**Fix:** let it be Osmer. He wrote the notice for Linnet, could not go through with it, rubbed out her name and forgot he wrote it. One line in `end` does it, before "Thank you for coming out.": *"I sent for you. I remember now. It was only to be one night."*

### 10. S: What happened to the monks doesn't add up
**Where:** `docs/LORE.md`, "What went wrong"; the Chandler and Tollman names.
**Why:** the enemies are the dead whose candles were taken. But Brother Tobit "asked the abbot if he was sure", Corm Yarrow cut his bell down for the child, and a chalk note complains about missing candles. Those people were alive while Osmer was stealing. Did they die, or were living men changed? If they were living, the player is killing them, and the story needs to know that.
**Fix:** one inscription in the Well or on the Ninth Stair, for example: *"We took turns sitting up with him. / I am the last turn."* They grew old and died at his side, and he poured them too.

### 11. S: The lamps can give the ending away first
**Where:** `LAMP_MEMORIES`, tied to rooms; `docs/DESIGN.md` lets the halls be done in any order.
**Why:** a player who starts with the Row of Names learns "Linnet" first, and the other two memories then arrive as footnotes.
**Fix:** give the memories by order lit and not by room: bells, then stairs, then the name. All three still make sense in any hall.

### 12. S: The player doesn't get to say the name
**Where:** `Commands` in `src/game/game.ts` has `finishCandle()` but nothing for the naming; `MOURNER_SAYS`.
**Why:** three lamps exist to teach the player one word, and then the game says it for them. The best moment in the story is a cutscene.
**Fix:** when he asks for the last time, show one button that reads *Linnet*. Same cost as the "Put it out" button.

### 13. S: You kill a six-year-old
**Where:** `FINISHED`, "Kit Marrow, aged six and three quarters", kind `tallowed`.
**Why:** it is a strong line on the wrong object. It will come up after the player cuts down an adult-sized body with a blade, so it reads as a mistake or as cruelty.
**Fix:** take it off the enemy list and carve it by the low shelf in the Pouring Hall, where the small moulds already are.

### 14. F: Light number 255 never draws
**Where:** `src/engine/lights.ts`. `MAX_LIGHTS` is 256, so slots run to 255, but 255 is also `NONE`, the mark for an empty place in a tile.
**Why:** that light is skipped and so is every dimmer light after it in the same tile. Found by reading; it needs all 256 slots in use to show.
**Fix:** `MAX_LIGHTS = 255`.

### 15. S: Tied names do turn up one straight after the other
**Where:** the comment on `dealFinished()` says they won't.
**Proof:** over 5,000 deals, 69% had two tied Tallowed next to each other. Separately, the pairs are the cleverest writing in the game and mostly won't be seen: with 10 Tallowed, 3 dogs, 2 monks and 1 ringer named in a run, on average 0.5 full pairs appear. With 24, 5, 4 and 3 it is 3.1.
**Fix:** name about 35 of the dead in a run, and swap neighbours that share a tie.

## Checklist

### Goal

| # | The brief | Test | Result |
| --- | --- | --- | --- |
| G1 | Browser action RPG in three.js | `npm run build`, open the page, reach the first room | NOT YET (finding 8) |
| G2 | Isometric | Screenshot: fixed 45-degree yaw, looking down | NOT YET. Planned at 45 and 50 degrees, `docs/ARCHITECTURE.md` |
| G3 | Click-to-move | Click the floor: the Mourner moves on the same step and arrives | NOT YET |
| G4 | One dungeon level | Generator gives one level with the seven places | NOT YET. `docs/DESIGN.md` section 5 |
| G5 | About 10 minutes | Test player and a person each finish in 8 to 12 minutes, over 5 seeds | NOT YET |
| G6 | One playable class | No class choice anywhere | PASS by design: only the Mourner in `ids.ts` and `DESIGN.md` |
| G7 | A boss | Osmer can be reached, fought through 3 phases and finished | NOT YET |
| G8 | Each system finished before the next | Milestone exits in `DESIGN.md` met in order, with a dated note for each | RISK (finding 6) |
| G9 | Named, public repo | GitHub says public | PASS |
| G10 | Good lore | Story review below | Strong, with five holes to close (findings 9 to 13) |

### Stack

| # | The brief | Test | Result |
| --- | --- | --- | --- |
| S1 | TypeScript, strict | `strict` in `tsconfig.json`; `npm run typecheck` clean | PASS for the setting. The full check was not run in this pass (no packages installed); without three's types, every file in `src` outside `src/engine` had no errors |
| S2 | Vite | In `package.json`, used by `build` | PASS, 8.4.5 |
| S3 | Latest stable three.js, pinned | Exact version, compared with the npm registry | PASS, 0.188.0 is the latest on 2026-12-22 |
| S4 | WebGPURenderer from `three/webgpu` | Imported and created there | NOT YET. Only types imported so far |
| S5 | Automatic WebGL 2 fallback | Load with `forceWebGL`, compare pictures, no errors | NOT YET. Light grid is written without compute, so it can work there |
| S6 | Materials and post in TSL | No `ShaderMaterial`, `RawShaderMaterial`, GLSL or WGSL strings in `src` | PASS so far: only `lights.ts` has shader code, in TSL |
| S7 | API read, not remembered | Every three.js name used exists in the pinned package | PASS so far: every import in `lights.ts` exists in the 0.188.0 builds |
| S8 | No React, no game framework | Dependencies | PASS: three.js is the only one that ships |
| S9 | Entity-component design | Simulation built on it | PASS: `src/core/ecs.ts`, 12 components |
| S10 | glTF with meshopt or Draco | Every `.glb` lists `EXT_meshopt_compression` | NOT YET. `tools/pack.mjs` does it; no models on main |
| S11 | KTX2 textures | Every texture is `.ktx2`; no png or jpg shipped for the world | NOT YET |
| S12 | CC0 sources only | `ASSETS.md` against `public/` | Changed by the owner on 2026-12-22: art is handmade. Test is now that nothing third-party is in `public/` without a line in `ASSETS.md` |
| S13 | Every asset and licence in `ASSETS.md` | Each file under `public/` has a line | FAIL (finding 3) |
| S14 | Ask before accounts or payment | Nothing in the repo needs either | PASS |

### Performance contract

| # | The brief | Test | Result |
| --- | --- | --- | --- |
| P1 | 95% of frames under 16.7 ms at 1080p | Heavy-fight benchmark on an RTX 3060-class laptop in Chrome | HARDWARE (findings 1, 2) |
| P2 | No frame over 33 ms | Same run | HARDWARE |
| P3 | 60 enemies on screen, skills firing | Benchmark logs the count inside the view each second, never under 60, and each skill cast | NOT YET |
| P4 | Fixed 60 Hz simulation apart from rendering | Same seed and input at 30, 60 and 144 fps gives the same state | NOT YET. `STEP` is 1/60 and `Simulation` has no rendering in it |
| P5 | Three tiers | `QUALITY` in `quality.ts` | PASS for the settings; not yet wired up |
| P6 | Tier chosen by a short GPU test at startup | Fresh load runs it and logs time and tier; under 2 s | NOT YET. Limits are first guesses, as the file says |
| P7 | Resolution drops before the frame rate does | Model test in finding 5, then a real run | RISK (finding 5) |
| P8 | Low tier 60 fps on integrated graphics | Benchmark on low, on integrated graphics | HARDWARE |
| P9 | No allocations in the game loop | Heap flat over 60 s of the heavy fight | RISK (finding 7) |
| P10 | Pools for projectiles, particles, damage numbers, enemies | Counts constant after loading | NOT YET. Entities are pooled in `ecs.ts` |
| P11 | Instance or batch everything repeated | Draw calls don't grow from 10 to 60 enemies | NOT YET |
| P12 | Shaders compiled and textures uploaded behind the loading screen | No pipeline or texture is created after "Ready" in a full run | NOT YET |
| P13 | Paths and level generation in a Web Worker | Worker present; neither runs on the main thread | NOT YET. The contract in `world/types.ts` is written that way |
| P14 | High: under 300 draw calls | Overlay and benchmark, all passes | NOT YET |
| P15 | High: under 1.5 million triangles | Same, all passes | RISK (finding 4) |
| P16 | High: under 1 GB of GPU memory | Sum of buffers, textures and targets, logged | NOT YET |
| P17 | Debug overlay: frame graph, draw calls, triangles, render scale | Screenshot shows all four | NOT YET. Style is there, code isn't |
| P18 | Playwright benchmark that records and fails | Run once with an impossible limit: exit code must not be 0 | NOT YET. The script is missing on main |
| P19 | Numbers at the end of every milestone | `docs/BENCHMARKS.md` has a table per milestone, with the renderer named | NOT YET |
| P20 | Cut visuals that break the contract | Each cut noted in `docs/BENCHMARKS.md` | NOT YET |

### Look

All by screenshot from a fixed set of five places, on the high tier.

| # | The brief | Test | Result |
| --- | --- | --- | --- |
| V1 | Dark gothic, strong contrast, light tells the story | Someone who hasn't read the docs can say where to go next from each picture | NOT YET |
| V2 | Physically based materials | Wet stone, iron and wax look different under the same torch | NOT YET |
| V3 | HDR, filmic tone mapping, grading | Half-float targets; flames keep colour and don't clip to white | NOT YET |
| V4 | Cascaded shadows, one key light | High has 2 cascades; no seam or shimmer while walking | NOT YET. Low and medium are set to 1, so not cascaded there |
| V5 | Many small lights, clustered or tiled | 30 or more lights in view, no light popping at tile edges | NOT YET. Tiled grid in `lights.ts` keeps the 8 brightest a tile and drops the rest, so watch for popping |
| V6 | Ambient occlusion | On and off compared | NOT YET. Off on low |
| V7 | Bloom | Only flames and spells glow | NOT YET |
| V8 | Volumetric fog with light shafts | A shaft is visible in the Cloister Well | NOT YET |
| V9 | Depth-based soft particles | No hard line where smoke meets the floor | NOT YET |
| V10 | Subtle vignette | Corners darker, not noticed until switched off | NOT YET |

### Originality and the public repo

| # | The brief | Test | Result |
| --- | --- | --- | --- |
| O1 | Original names | Web search, below | PASS on what was searched |
| O2 | Original art | Compare each model and icon with known games | NOT YET |
| O3 | Original interface | Screenshot against well-known action RPGs. Fail on two liquid globes either side of a skill bar | NOT YET |
| O4 | Original story beats | Review below | PASS, with two likenesses to keep an eye on |
| O5 | No personal details or secrets | Search every file and commit for names, mail addresses, keys, tokens and home folders | PASS at `3e6d625`. Commits carry only a no-reply address |
| O6 | Licence of the code | `LICENSE` file | None. Without one, the public can read the code but has no right to reuse it. The owner's choice, not a fault |

## The two departures

**Art made from scratch by script instead of CC0 packs.** On licences this is safer than the brief, and it helps originality. The risk is the look. The brief wants the picture of a big-budget game, and `docs/ART.md` gives characters no textures at all, only colours per vertex, for models about 130 pixels tall. The owner was asked on 2026-12-22 and chose to keep it handmade, so this is settled and no longer counts against the brief. The look still has to pass: judge the milestone 2 picture against V1 to V3 honestly. If it looks like plain plastic, improve the materials before more is built on it.

**Benchmark on a software renderer.** It can prove P3, P10 to P12, P14 to P18 and that the script fails when it should. It can't say anything about P1, P2 or P8, and its timings shouldn't be printed next to the target.

## The story, as a demanding reader

**It is good.** The central idea is specific and its own: grief as a trade with an end, and a father who burned everyone's grief to keep his and lost the name he was doing it for. The monsters follow from it, the level follows from it, and the last button is the right one. The voice holds nearly everywhere, and the jokes make the sad lines work. The best single line is the Window Lamp: "Lit for a son at sea. He came home and nobody told the lamp."

**The big holes** are findings 9 to 13. Smaller ones:

- **Nobody says the dead want this.** That they attack because they want to be finished is the heart of `LORE.md`, and no line in the game says it. A player will see ordinary monsters. One scratched line on the first stair would do: *"If you have a light, please. / I have been up long enough."*
- **How the Mourner knows the names.** The valley has forgotten them and the wall is scraped, yet each kill names a person. Say once that the candle tells you, in the first hint about names: *"Put one out and it tells you who it was."*
- **The dogs.** They never had candles, so the rule that raises the dead doesn't cover them. `LORE.md` needs half a sentence: the wax they lay in had other people in it.
- **"Over the hill, where the forgetting did not reach"** clashes with "You cannot remember who lit the lantern", both in `LORE.md`. The game itself only says you didn't light it, which is better. Fix the document.
- **Why the names were scraped off** is never given. If Osmer ordered it so that nobody would notice the theft, the mason's line can carry it.
- **Una Slate** "buried him Monday", but the abbey buries on Tuesday. It is saved by "If wet, the other way about", which may be the joke. If it isn't, swap the days.
- **A name or a nickname?** "They called her Linnet" sounds like a nickname, so her given name stays lost. Osmer asks what she was *called*, so it works. Keep it on purpose, and never write "her real name" anywhere.
- **Similar names:** Osmer, Brother Osric and Osric's ring; Brother Aldous and Aldo Rusk; Brother Tobit, Tobias Rill and Tib Ravel. Rename Osric, since he shares a screen with the boss.
- **Eleven inscriptions have no scene** in `vignettes.ts`: `stair_feet`, `stair_wanted`, `well_days`, `well_rope`, `pouring_rich`, `pouring_name`, `belfry_margit`, `belfry_hour`, `names_here`, `ninth_count`, `keeping_rule`. The generator must place them on bare walls or they are lost. `stair_wanted`, `well_days` and `ninth_count` carry the plot, so give those three a fixed place.
- **One pattern too often:** 79 of the 114 names continue with "who". Rewriting about twenty would stop the list sounding like a list when the end screen reads it back.

**Lines that don't work**

| Line | Problem | Try |
| --- | --- | --- |
| "He is weaker lit." (hint) | Reads as a typing error | "He is weaker in the light." |
| "Nobody here could have said a few words. Better not." (death) | Can't be understood | "Nobody here could have said a few words for you." |
| "#% chance of a telling blow" (item) | A player won't know it means a critical hit | "#% chance to hit twice as hard" (match the number) |
| "Lighting the first candle" (`index.html`) | Loading text outside `text.ts`, which says it holds every word, and it differs from "Trimming wicks" there | Use one of them |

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
