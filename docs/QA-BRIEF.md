# QA against the brief

Every line of the brief as a test with a clear pass or fail. Findings come first, then the checklist, then the story and originality review.

**Pass 3.** Checked `main` at `cd427dd`, the second round, on 2026-12-22. The type check, the build, all 24 test files, 24 runs by the test player and 200 levels were run for this pass. **The game itself wasn't opened**: pictures are the builders' own (`shots/milestone`, `shots/build2`), and numbers from a real graphics card are the play test's, taken on the build before this one (`14e4927`) on a card faster than the target. Each line says so where it matters. Pass 2 was `14e4927`, pass 1 `3e6d625`.

| Result | Meaning | Now | Pass 2 |
| --- | --- | --- | --- |
| PASS | The test ran, or the file was read, and the proof is beside it | 41 | 36 |
| FAIL | Checked, and wrong today | 3 | 5 |
| RISK | Partly there, and may fail the line as it stands | 5 | 5 |
| NOT YET | Not tested yet. The test is written down for the next pass | 7 | 10 |
| HARDWARE | Can only be decided on the right graphics card. Never marked PASS from anything else | 3 | 3 |
| None | The licence of the code, which is the owner's choice | 1 | 1 |

## Open findings, worst first

### 1. The ending can lock up for good
**Where:** `respawn()` in `src/game/systems/level.ts`. Finding C1 in `docs/REVIEW.md`, not fixed.
**Proof:** reproduced on `cd427dd`, seed 1. The Mourner dies in the last phase and a burn or a fire line finishes Osmer a moment later. The naming starts under the death screen, and "Get up" sets the state back to `playing`. Osmer then has 1 health and can't be hurt, after 20 seconds beside him and a million damage. The only way out is to reload and lose the run.
**Fix:** leave `level.state` alone in `respawn()` when it is `naming`, and add a test for it.

### 2. The big fight draws too many triangles
**Where:** the heavy fight on high. The play test read 2.06 million on a real card, on the build before this one. The brief says 1.5. The builders' own count is 1.09 million with a software renderer, and nobody has explained the difference. Nothing in this round set out to lower it.
**Also:** `MAX_VISIBLE` in `src/engine/characters.ts` is still 128, bodies included, and that fight reaches it. Past that, someone alive may not be drawn.
**Fix:** read the count again on a real card, find what the other million is (the far shadow cascade and fallen bodies come first), and draw the living before the dead.

### 3. Too much garbage every frame
**Where:** `docs/BENCHMARKS.md` says 28 to 33 KB of our own a frame against the project's limit of 16. The brief says none in the game loop.
**Better:** a step of the simulation went from 12 KB to 2.7 KB, and ten minutes hold on to nothing. What is left is drawing: `showBodies` and `flame` in `src/fx`, and `present` in `src/main.ts`.
**Fix:** hand numbers over in arrays there too, as was done for the step.

### 4. On WebGL 2 a weak laptop is given the high setting
**Where:** `gpuIdle()` in `src/engine/renderer.ts`, unchanged. Found in the play test. It asks a half-float target for bytes, which WebGL refuses, so the startup test never waits for the card and always reads fast. The computers that fall back to WebGL 2 are the ones that need the low setting most.
**Fix:** read with `gl.FLOAT`.

### 5. Warnings on the floor: still a pentagram, still under the smoke
**Where:** `src/fx/index.ts`, `src/fx/decals.ts`. The shapes are now the ones that hurt, which was the worst part, and it is fixed.
- **Pentagram:** in the builders' own `milestone/fight.png`, five outlines cross inside a circle round the Mourner and make a star in glowing red. In a story where the dead aren't evil, that is the wrong picture, and one blow can't be told from the next. Draw only the outer edge of overlapping shapes, or fill them without outlines, in wax colours.
- **Hidden:** floor shapes are drawn before fire and smoke (order 10 against 20), so a Chandler's fire covers a Tollman's slam. Known.
- **Left behind:** nothing in `src/fx` listens for `TelegraphEnd`, so a blow that was called off still shows as landing. With Osmer that is every flinch and every new phase.

### 6. The speed test still isn't "every skill firing" with 60 on screen
**Where:** `drive()` in `src/engine/benchmark.ts`, `src/game/systems/heavy.ts`.
**Proof:** 35 seconds of the script cast Reap 33 times, Lance 32, Vigil, Wickstep and Snuff 8, Dawnfall 7 and the Censer **0**. It is held and never pressed. The verdict asks for six kinds, so it doesn't notice. 60 are alive, but the picture holds 42 in the middle case and 21 at the fewest.
**Fix:** press the Censer at beat 180, ask for seven kinds, and judge the number inside the picture.

### 7. The Mourner gets lost in a crowd
**Where:** `milestone/fight.png`. The black cut-out is gone and alone the Mourner reads well. But they are now the same pale cream as the wax people round them, and in a full fight the eye can't find them.
**Fix:** a darker coat, or one colour nobody else has, and a lantern that is clearly the warmest thing near them.

### 8. Dying is better than living
A lamp gives back Flame and Chrism, but no health, and nothing else heals. Dying gives everything back. `light()` in `src/game/systems/level.ts`. Known.

### 9. Texts cover each other
Known. An inscription still shows whatever else is up: `Wall` in `src/ui/world.ts` looks at nothing but the distance. In a window about 540 pixels high the hint also lies right across the Mourner (`build2/osmer.png`).

### 10. The Great Candle goes out where nobody can see it
Known. The view in the Keeping now opens and leans towards it, which helps the fight, but its flame is still above the picture.

### 11. Two test files fail on main
- `perf/allocations`: 25 places left, from 486. `src/ui/world.ts` makes a new query while playing, and some interface texts are built every time.
- `enemies/osmer`: its simple fighter now takes 166 seconds, and the test allows 125. Osmer's health went from 2,400 to 4,300 and the test wasn't changed with it. The full test player beats him in 1:30, exactly as promised, so correct the test and not Osmer.

### 12. The run is still short, and the big hall still under 60
| | Promised | Careless | Average | Good |
| --- | --- | --- | --- | --- |
| Whole run | 10:00 | 7:59 | 7:40 | 8:01 |
| Osmer | 1:30 | 1:31 | 1:30 | 1:41 |
| Deaths in a run | | 2.3 | 0.3 | 0 |
| Most on screen in the Row of Names, when it comes last | 60 | 45 | 48 | 45 |

Eight runs each, all finished. The test player knows the way, and the builders aim for 8 minutes here to give a person 10. That allowance is a guess until a person has played it.

### 13. Smaller
- **No 3D in the browser:** the title still shows the raw error. `UI.noGraphics` is written and never used (`src/main.ts`, last line).
- **Words:** "Nobody here could have said a few words. Better not." and "a telling blow" are still in. More under the story.
- **Documents:** `docs/DESIGN.md` still says Alt shows names. It is G now.
- **`docs/QA-PLAY.md` names the graphics card, window size and system of the owner's own computer**, in a public repo. Nothing secret, but "a fast desktop card" says enough.
- **BENCHMARKS.md** says every skill is fired. See finding 6.

## Closed since pass 2

| Finding in pass 2 | Closed by |
| --- | --- |
| 1. Speed test passes at 30 fps | `src/engine/verdict.ts`. Fed the same frames again: 30 fps fails with and without GPU timing, 12 enemies is "not a valid measurement", 2.06 million triangles fails |
| 3. Too dark, black Mourner, dark Great Candle | In the pictures, 3 to 31% of the play area is nearly black, from 58 to 73%. The Row of Names, the Belfry and the Well haven't been seen since |
| 4. Tests failing | Three of five fixed, finding 11 is what is left |
| 5. Balance test played a pretend game | It plays the real one. All 24 runs finish |
| 7. Flames on a stick | They sit in their bowls in every picture |
| 9. Dynamic resolution | At most 5 late frames on a sudden load with a GPU timer, in simulation, and it stops where it should |
| 10. No benchmark table | There is one for all three settings, without frame rates |
| 12. Five holes in the story | All five, and well: Osmer sent for you, the player says the name, the memories come in order, the last monk's turn, and Kit Marrow on the wall |
| 13. Smaller | None of the dead starts inside something solid (200 levels), relatives are never named in a row, the hit flash is softer |

## Checklist

### Goal

| # | The brief | Test | Result |
| --- | --- | --- | --- |
| G1 | Browser action RPG in three.js | Open the page, reach the first room | PASS. Opened from the public test page in Chrome |
| G2 | Isometric | Fixed 45-degree yaw, looking down | PASS. 45 and 52 degrees, long lens |
| G3 | Click-to-move | Click: the Mourner moves on the same step and arrives | PASS. `test/combat/control.test.ts` |
| G4 | One dungeon level | One level with the seven places | PASS. 200 levels checked, no fault in any |
| G5 | About 10 minutes | 8 to 12 minutes, by test player and by a person | RISK. 7:40 to 8:01 by test player (finding 12). No person has played it through |
| G6 | One playable class | No class choice anywhere | PASS |
| G7 | A boss | Osmer reached, fought through 3 phases, finished | RISK. All 24 runs finish and the play test has seen the end screen, but the ending can lock up (finding 1) |
| G8 | Each system finished before the next | Milestone exits in `DESIGN.md` met in order | RISK. Everything arrived in two merges. Nobody has yet judged the first fight alone |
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
| P3 | 60 enemies on screen, skills firing | At least 60 inside the picture, every skill cast | FAIL (finding 6) |
| P4 | Fixed 60 Hz simulation apart from rendering | One step is always 1/60 s, whatever the frame rate | PASS. `main.ts` banks time and steps; the same seed gives the same run |
| P5 | Three tiers | `quality.ts`, wired up | PASS |
| P6 | Tier chosen by a short GPU test at startup | Fresh load measures and picks | RISK. Right on WebGPU, always "fast" on WebGL 2 (finding 4). The limits are worked out and not measured |
| P7 | Resolution drops before the frame rate does | Finding 9, then a real run | NOT YET. Works in simulation (`test/perf/drs.test.ts`). Needs a real run |
| P8 | Low tier 60 fps on integrated graphics | Benchmark on low, on integrated graphics | HARDWARE |
| P9 | No allocations in the game loop | `test/perf/longrun` | FAIL (finding 3) |
| P10 | Pools for projectiles, particles, damage numbers, enemies | Counts steady over a long fight | PASS. Ten minutes of heavy fight: 2,835 spawned, at most 113 at once, no memory held (`test/perf/longrun`) |
| P11 | Instance or batch everything repeated | Draw calls don't follow the number of enemies | PASS. One draw per kind of body |
| P12 | Shaders and textures ready behind the loading screen | Nothing new is compiled after "Go in", over a full run | PASS on the builders' run, not repeated here: a scripted whole run makes 0 pipelines, shaders, textures or targets after loading, on WebGPU and WebGL 2 |
| P13 | Paths and level generation in a Web Worker | Neither runs on the main thread | PASS. `engine/level.ts` goes through `world/client.ts` |
| P14 | High: under 300 draw calls | Overlay in the heavy fight, final art | PASS. 105 in the heavy fight on a real card (`14e4927`), 127 in the fullest room by the builders' count |
| P15 | High: under 1.5 million triangles | Same | FAIL. 2.06 million on a real card (`14e4927`), and not shown to be fixed (finding 2) |
| P16 | High: under 1 GB of GPU memory | three.js's own count | PASS. 155 MB by three.js's own count, 213 MB in the largest window tried |
| P17 | Debug overlay | Frame graph, draw calls, triangles, render scale | PASS, all four on screen with `?debug` or F3 |
| P18 | Playwright benchmark that fails when missed | Judges each limit | PASS. Fed bad runs, it fails or refuses each one. What it plays is finding 6 |
| P19 | Numbers at the end of every milestone | A table for this build | PASS. A table for all three settings, with frame rates honestly left out |
| P20 | Cut visuals that break the contract | Each cut noted | NOT YET. Triangles come first (finding 2) |

### Look

From the builders' seven pictures of this round: the first stair, a full fight, a lamp and the Keeping. Not from a real graphics card.

| # | The brief | Test | Result |
| --- | --- | --- | --- |
| V1 | Dark gothic, strong contrast, light tells the story | Someone new can say where to go next | RISK. A great step: stone, arch and lamp now read at once. Four places seen of seven, and the Mourner is lost in a crowd (finding 7) |
| V2 | Physically based materials | Stone, iron and wax differ under one light | PASS. Wet stone against wax is clear |
| V3 | HDR, filmic tone mapping, grading | Half-float targets, ACES, a grade | PASS. Big flames now keep their colour |
| V4 | Cascaded shadows, one key light | Two cascades on high, no seam while walking | NOT YET. The new pictures show two kinds of shadow and no seam; not watched in motion |
| V5 | Many small lights, clustered or tiled | No popping at tile edges | NOT YET. The light grid was rebuilt without seams; not watched in motion |
| V6 | Ambient occlusion | On and off compared | NOT YET. In the code |
| V7 | Bloom | Only flames and spells glow | PASS |
| V8 | Volumetric fog with light shafts | A shaft in the Cloister Well | PASS. Shafts at the first stair and in the fight room as well |
| V9 | Depth-based soft particles | No hard line where smoke meets the floor | NOT YET. In the code |
| V10 | Subtle vignette | Not noticed until switched off | NOT YET. The edges can be judged now, but on and off have not been compared |

### Originality and the public repo

| # | The brief | Test | Result |
| --- | --- | --- | --- |
| O1 | Original names | Web search, below | PASS on what was searched |
| O2 | Original art | Compare with known games | PASS on what was seen. The dead read as people run to wax. Finding 5 is the one borrowed-looking mark |
| O3 | Original interface | No two liquid globes round a skill bar | PASS, and well done. One candle is both bars: its height is health, its flame is Flame |
| O4 | Original story beats | Review below | PASS, with two likenesses to keep an eye on |
| O5 | No personal details or secrets | Every file and commit searched | PASS at `cd427dd`, 91 commits: no name, address, key or password. See finding 13 for the computer it names |
| O6 | Licence of the code | `LICENSE` file | None. The public can read the code but has no right to reuse it. The owner's choice, not a fault |

## The two departures

**Art made from scratch by script instead of CC0 packs.** On licences this is safer than the brief, and it helps originality. The risk is the look. The brief wants the picture of a big-budget game, and `docs/ART.md` gives characters no textures at all, only colours per vertex, for models about 130 pixels tall. The owner was asked on 2026-12-22 and chose to keep it handmade, so this is settled and no longer counts against the brief. The look still has to pass: judge the milestone 2 picture against V1 to V3 honestly. If it looks like plain plastic, improve the materials before more is built on it.

**Benchmark on a software renderer.** It can prove the budgets, the counts and that the script fails when it should. It can't say anything about P1, P2 or P8. The test page now lets anyone with the right card run it, and findings 2 and 6 say what to fix in it first.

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

The first is only left in `HINTS` in `text.ts`, where nothing shows it; the interface has the better wording. The other two are still in the game.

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
