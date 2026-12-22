# Play tests

Plays each build as a player would and writes down what breaks, looks wrong or feels bad. Balance belongs to `test/bot`, code reading to `docs/REVIEW.md`, the owner's brief to `docs/QA-BRIEF.md`.

**Status, 22 December 2026:** two passes. Pass 2 on `cd427dd`, in Chrome on a desktop faster than the target laptop: one whole night at seed 1207 on high, most of another at seed 77 on low, a look at two small windows, and the speed tests. No crash and no error. The rooms and the Mourner can now be read, and that was the biggest fault of pass 1. What hurts players most is now number 5: nothing but Chrism heals.

**How it was played.** The tab was in the background, where Chrome gives a page one frame a second, so `test/qa/live.js` fed the game its frames and stopped it between steps. The player was a script using real mouse and key events. It is a clumsy player: its deaths say little about balance, which is `test/bot`'s. Osmer beat it, so for the ending his health was lowered and damage turned off. Sound was off. So these passes judge pictures, rules and the order of events, not sound, how the controls feel in the hand, or whether 60 fps holds.

## How a test is done

1. Note the commit, browser, WebGPU or WebGL 2, quality level, window size and seed.
2. Run the scripts, then open every picture they saved. A script's pass means nothing about how it looks.
3. Play the *by hand* rows without shortcuts, then one whole night from the title to the last line of the end screen.
4. Write each fault in the log with steps, a picture and how bad it is. After a fix, repeat the same steps on the new commit, then the neighbouring rows.

How bad: **A** cannot go on, loses progress or crashes. **B** wrong and every player meets it. **C** wrong and some players meet it. **D** a blemish.

## Scripts

`node test/qa/run.mjs` against a running dev server (`npm run dev`). `--only CTRL,LOAD-1` picks some, `--query` passes page options, `--size 1920x1080`, `--out DIR`, `--tag webgl-`. `npm test` tries the scripts themselves on the stand-in (`test/qa/standin.mjs`).

They use a real mouse and keyboard and wait in game seconds, so a slow renderer does not fail them. Shortcuts (jump to a room, set health) are only used to reach a place; they never replace the played run.

### What they need from the game

| Needed | Why | From |
| --- | --- | --- |
| `window.candlemourn = { g, view }` once loading is done | Reading the game. `test/qa/hook.mjs` is the only file to change if it is named otherwise | engine |
| `components` on the same object in built pages | A built page has no `src/game/components.ts` to import | engine |
| A page option for seed, quality level and forcing WebGL 2 | Repeating a bug, and the environment table below | engine |

## Environments

| | Where | Covers | Cannot tell |
| --- | --- | --- | --- |
| E1 | Software renderer, WebGPU | Every script (not run yet) | Smoothness, real graphics card faults |
| E2 | Software renderer, WebGL 2 forced | LOAD, SKILL, ENEMY, BOSS, RESIZE | The same |
| E3 | Each of low, medium, high | LOAD, one fight, one lamp hall, boss phase 2 | Whether the right level is picked |
| E4 | A real graphics card, WebGPU, then WebGL 2 | Whole night by hand, 60-enemy fight, first use of each skill | |
| E5 | A laptop with integrated graphics, low | The same | |

E4 plays the public test page, which `.github/workflows/test-page.yml` rebuilds from every new `main` (its `version.txt` names the commit). E1 to E3 need somebody who can start the software renderer. Until E4 and E5 are done, smoothness, hitches, sound, and the choice of quality level stay **not judged**.

## The plan

*Script* rows run by themselves and still need their pictures looked at. Untested everywhere until the log says otherwise.

### Loading and title

| Id | How | Do | Should happen |
| --- | --- | --- | --- |
| LOAD-1 | script | Open the page, press "Go in" | The bar only moves forward. No errors. Alive, whole, at the start |
| LOAD-2 | hand | Load with the network slowed, then with one asset missing | Slow: the text says what it is doing. Missing: words, not an endless bar |
| LOAD-3 | hand | A browser with neither WebGPU nor WebGL 2 | "This browser cannot draw the game. Try a recent Chrome." |
| LOAD-4 | hand | Reload in the middle of a fight, and click all over while loading | Starts clean. No click from the loading screen moves the Mourner |
| LOAD-5 | hand | First swing, lance, death, lamp, each enemy | Nothing freezes the first time it appears |

### Controls

| Id | How | Do | Should happen |
| --- | --- | --- | --- |
| CTRL-1 | script | Click the floor 5 m away | Sets off at once, arrives, stands idle. Feet do not slide in the picture strip |
| CTRL-2 | script | Hold, move the pointer, let go | Follows, then comes to rest at the pointer or sooner |
| CTRL-3 | script | Shift and click | Swings on the spot |
| CTRL-4 | script | Switch window while holding a button and Q | Both are let go |
| CTRL-5 | script | Right click, Tab twice, Alt, Space | No browser menu, no focus jumping, no page scroll |
| CTRL-6 | script | Space in the middle of a swing | Dashes at once, one charge, about 4.5 m |
| CTRL-7 | hand | Press Q while the last swing is ending; press Space twice fast | Buffered for 0.2 s, never lost, never doubled |
| CTRL-8 | hand | Click a wall, the void, behind a pillar, a closed gate, a far room | Walks to the nearest sensible place. Never jitters against a wall |
| CTRL-9 | hand | Let go of the mouse outside the window; two buttons at once; every key at once | Nothing sticks |
| CTRL-10 | hand | Click a moving hound, a corpse, an enemy behind another, an item under an enemy | Picks what the player meant. The thing under the pointer is marked |
| CTRL-11 | hand | Click on the skill bar and the keepsakes panel | Never walks or attacks through them |
| CTRL-12 | hand | Hold Alt for item names while using E and Space | See risk 1 |

### Skills

| Id | How | Do | Should happen |
| --- | --- | --- | --- |
| SKILL-1 | script | Each unlocked skill at full Flame | Plays, casts, costs what `docs/DESIGN.md` says, changes the picture. Dawnfall leaves the lantern low |
| SKILL-2 | script | Snuff with no Flame | Does nothing, and says so |
| SKILL-3 | script | Chrism hurt, then at full health | Heals. Not wasted when whole |
| SKILL-4 | hand | Reap three times on three Tallowed | Wide, wide, heavy. The third pushes. Flame +4 for each one hit. Flash, stagger and sound land on the same frame as the blade |
| SKILL-5 | hand | Lance down a corridor, into a wall, through a line | Lights what it passes, goes through bodies, stops at stone, burns |
| SKILL-6 | hand | Hold Censer past 1.6 s, until Flame runs out, and while walking | Stops by itself. The light swings with the lantern |
| SKILL-7 | hand | Vigil beside a wall, two at once, near a Tollman | 6 s, burns, slows, draws the weak ones only |
| SKILL-8 | hand | Snuff at just over and just under 25% health, on Osmer | Finishes only under 25%, never Osmer. Cost comes back |
| SKILL-9 | hand | Dawnfall at 39, 40 and full Flame | Refused, small, huge. Never blinds the player for long |
| SKILL-10 | hand | Wickstep at a wall, a gate, a pit, through a crowd, at a corner | Never ends inside anything or outside the level |
| SKILL-11 | hand | Spend all Flame in the dark | Frightening but readable. The Mourner and the pointer can still be found |
| SKILL-12 | hand | Each level up from 1 to 5 | Says what is new. The right skill unlocks: Censer 2, Snuff 3, Vigil 4, Dawnfall 5 |

### The dead

| Id | How | Do | Should happen |
| --- | --- | --- | --- |
| ENEMY-1 to 4 | script | Stand near one Tallowed, Wickhound, Chandler, Tollman | Notices. Every blow over 10% of health is shown on the floor half a second ahead. Finished by a click when nearly gone |
| ENEMY-5 | hand | Each kind before it notices | Doing its chore, turned away. A pack stops within half a second, nearest first |
| ENEMY-6 | hand | Stand still among twenty Tallowed | At most four strike at once. The rest wait without stacking or shaking |
| ENEMY-7 | hand | Hounds in the belfry with the lantern low, then bright | Circle out of the light, leap from the dark. Their eyes or claws give fair warning |
| ENEMY-8 | hand | Run at a Chandler, corner it, stand in its wax | Backs off, does not get stuck. The puddle's edge is where it hurts |
| ENEMY-9 | hand | Step out of a Tollman's slam at the last moment; count three | The shape on the floor is the true reach. Stuck for 1.5 s after the third |
| ENEMY-10 | hand | Fight across a doorway, round a pillar, on stairs | Nobody walks through stone, hangs on a corner or floats |
| ENEMY-11 | hand | The big fight, 60 on screen | The player can still pick out themselves, the pointer, warnings and ranged shots |
| ENEMY-12 | hand | Look at each death in slow pictures | No twitch, no pop. Bodies fade, and their candles go out |

### Keepsakes

| Id | How | Do | Should happen |
| --- | --- | --- | --- |
| LOOT-1 | hand | Walk over one, click one, click one behind a wall | Picked up once. Name, arrow and rarity can be read |
| LOOT-2 | hand | Wear, swap, leave, with the panel open in a fight | Numbers change at once. The better arrow agrees with what happens |
| LOOT-3 | hand | Fill all 12 places, then walk over another | Says it is full. The item stays on the floor |
| LOOT-4 | hand | Each of the twelve cherished effects | Does what its line says, and can be seen |
| LOOT-5 | hand | Finish something against a wall, over a pit, in a doorway | The item can be reached |

### Lamps, death, level

| Id | How | Do | Should happen |
| --- | --- | --- | --- |
| LAMP-1 | script | Stand by a lamp | Progress shows, it lights, the count goes up |
| LAMP-2 | hand | Leave half way; get hit while standing there | Clear whether the progress is kept |
| LAMP-3 | hand | The three halls in two different orders | One brazier each, left to right. The last door opens on the third |
| DEATH-1 | script | Die before any lamp, get up | At the start, healthy, with the finished still finished. No line about a lit lamp |
| DEATH-2 | hand | Die after each lamp; in the boss room; from burning; on the frame a lamp lights; at the same moment as the last enemy | At the last lamp. Nobody strikes in the first second. No double death |
| LEVEL-1 | hand | Five seeds, along every wall | No gap, no hole to fall in, no room or gate that cannot be reached |
| LEVEL-2 | hand | Read every inscription in its place | Two short lines, near the thing they speak of, never over a fight |
| LEVEL-3 | hand | Walls between the camera and the Mourner | The Mourner is never hidden for long |

### Osmer and the ending

| Id | How | Do | Should happen |
| --- | --- | --- | --- |
| BOSS-1 | script | Three phases, the name, "Put it out", the end, another night | Each comes once and in order. The new night starts from nothing |
| BOSS-2 | hand | Fight him without shortcuts at the expected level | About 90 s. Each attack can be read and escaped |
| BOSS-3 | hand | Phase 2: relight one lamp, all, none | He weakens with light. Never hopeless in the dark |
| BOSS-4 | hand | Big damage across a phase change; Dawnfall as he falls; die as he falls | No phase skipped, no stuck fight |
| BOSS-5 | hand | Leave the arena, die, come back | He starts again whole, and the arena with him |
| BOSS-6 | hand | Do nothing at "Put it out" for two minutes | Waits. Nothing else can be pressed by mistake |
| BOSS-7 | hand | The end screen after finishing 5 and after finishing 150 | Every line can be read, Osmer and Linnet are last, and it can be left early |

### Window, machine, sound

| Id | How | Do | Should happen |
| --- | --- | --- | --- |
| PAUSE-1 | script | Esc, wait, Esc | The night stands still, then goes on |
| PAUSE-2 | hand | Esc in the middle of a dash, a boss line, the death screen, the keepsakes panel | One thing closes at a time. Sound pauses too |
| RESIZE-1 | script | Five window shapes in a fight | Right shape, clicks still land under the pointer, the bars are on screen |
| RESIZE-2 | hand | Browser zoom 50% and 200%, full screen, a second monitor with other scaling | The same. Sharp, not blurred |
| SLOW-1 | script | Block the page for 3 s | Goes on from where it was |
| SLOW-2 | hand | Hide the tab for two minutes in a fight | Paused, or at least nothing lost |
| SLOW-3 | hand | Slow the processor six times | Resolution drops before the frame rate. The game slows rather than skipping |
| GPU-1 | hand | E1 and E2 side by side in each room | The same light, fog and glow, give or take |
| GPU-2 | hand | Each quality level in each room | Low is plainer, never harder to read. Warnings show on all three |
| GPU-3 | hand | Lose the graphics device | Words or a reload, not a frozen picture |
| SOUND-1 | hand | First click, mute, each slider, twenty hits at once | Starts with the first click, no crackle, warnings are heard over the crowd |
| LONG-1 | hand | Three nights in a row | Memory and frame time level off |

## Risks seen in the documents, before there is a build

1. **Alt with other keys (Windows).** Alt shows item names, but Alt+Space opens the window's own menu and Alt+E opens Chrome's. A page may not be able to stop either. Holding Alt while dashing would then take the player out of the fight. Let Alt switch the names on and off, or keep them on by default.
2. **Shift five times (Windows).** Tapping Shift five times brings up Sticky Keys over the game. Offer a second key for standing still.
3. **Esc in full screen.** The browser uses the first Esc to leave full screen. The game should also pause when full screen ends.
4. **The walk back.** Dying to Osmer sends the player to the last lamp, up to a hall, the Cloister and the Ninth Stair away. The Ninth Stair is quiet once; it may not be the fifth time. Time it, and consider getting up at the arena door.

## Log

Pictures are in the project folder under `candlemourn/shots/qa/`, in `build-14e4927` for numbers 1 to 15 and `build-cd427dd` for the rest. A crash or a stop would be **A**; there were none.

### Open on `cd427dd`, worst first

| No. | Bad | What is wrong | How to see it, and a likely fix | Picture |
| --- | --- | --- | --- | --- |
| 5 | B | Nothing heals but Chrism, so a fight won badly is lost in the next room, and dying is the best medicine: it gives full health and three Chrism. The script lit the second lamp at 92 of 230 and went out 20 seconds later in the wave the lamp calls | Light any lamp while hurt; stand still for three minutes, health does not move. `level.ts`, `light()`: heal as well, or let a lit lamp heal while nobody is near ("stand a while") | 09, 10 |
| 16 | B | The first click does nothing. "Go in" leaves the pointer on the candle's invisible box, and that box takes the click while the hint says "Click the floor to walk". Later the same box takes clicks on the floor just below the Mourner | Press Go in, then click without moving. The box is about 225 by 339 px in a 1274 px high window, much wider than the candle. `style.css` line 75: `pointer-events: none` for `.hud .middle`, or only on the figures | 02 |
| 9 | B | Fire on the floor and its smoke cover the warning shapes | Lance along a line, then stand in it. Draw warnings over fire | 06, 16 |
| 7 | B | The heavy fight draws 2.09 million triangles on high. The contract says 1.5. Medium draws 1.42 and low 1.40, close under it | `?bench=heavy` | 20 |
| 6 | B | On WebGL 2 the startup test cannot measure the card. Read in the code this time: `gpuIdle` still reads bytes from a half-float target | Pass 1 showed 0.2 ms against 1.7 on WebGPU. Read with `gl.HALF_FLOAT` or `gl.FLOAT` | none |
| 8 | B | Only 128 characters are drawn, the fallen included; after that somebody alive may be missing | `characters.ts`, `MAX_VISIBLE`. Draw the living first | none |
| 17 | C | If the player goes out while Osmer is burning low, the fire finishes him and the last scene starts over the death screen. "You went out" and "Linnet" stand on top of each other, and **"Get up" is dead**. Pressing Linnet, waiting, and pressing "Put it out" does reach the ending, so it is not a full stop, but it looks like one, and it ruins the last scene | Third phase, Osmer on fire with a few points left, be hit. `osmer.ts`, `think()`: the check for his end comes before the one for a dead player. When `g.ps.dead`, put out his fire and leave him at 1, or raise the player for the scene | 17, 18 |
| 18 | C | The hint paper sits where the fight is. It covered the item it spoke of, and two enemies. "I opens your keepsakes" was there again and again for about a minute of fighting | Pick something up and do not press I. Put hints lower or to one side, and give each a few seconds | 03, 07, 09 |
| 19 | C | One hiccup blurs the picture for seconds. When something else on the computer held the card up for 30 to 120 ms, the picture dropped to its lowest size and came back slowly: 65% to 77% of full size on average over the test, while a frame's work stayed near 5 ms | `drs.ts`, `onGpuTime`: a single answer over the frame is acted on at once, then `hold` doubles up to 16 s. Ask for two in a row, or leave out an answer many times the usual | none |
| 10 | C | Words land on each other: a lamp's carving and its memory, the opening line and the first writing on the wall | Light any lamp | 05, 09, 26 |
| 11 | C | The Great Candle's flame is still cut off by the top of the screen at "Put it out", and pressing cuts to black | The ending | 16, 18 |
| 13 | C | "Get up" looks ready at once but ignores the first 0.9 s | Die and press straight away | none |
| 20 | D | Small windows. At 1280x640 the keepsakes page covers the Mourner while the fight goes on, and a stray scroll bar stands beside the paper. At 700 wide the first and last skill are cut off | Make the window small, press I | 27, 28 |
| 14 | D | Candelabra still read as flames in the air. Wall torches are fine now | The Row of Names, the Keeping | 25 |

### Settled

| No. | What was wrong | How it was checked on `cd427dd` |
| --- | --- | --- |
| 3 | The Mourner was a black cut-out | Pale hood and stole can be found at a glance in every room, on high and on low (02, 04, 08, 21) |
| 4 | A hit enemy turned into white paper | It lights up and keeps its shape (05) |
| 12 | Square stems under big flames | Gone from braziers and torches (14) |
| 15 | F was missing from the Controls page | Listed, first (28) |
| 1 | "The lamp you lit is still lit" with no lamp lit | The line is now picked by lamps lit; a death before the first lamp said something else |
| 2 | Where the player gets up with no lamp lit | At the start |

### What works

Loading and the title. All of the above from the first stair to the bill, in two levels. Four fights at lamps, checkpoints, the last gate, Osmer in three phases, and his fight starting over whole after a death. Lamps lit in two different orders: the three memories still come in the right order. Pictures for keepsakes, better or worse at a glance, a full bag says so and leaves the rest on the floor, many names on the floor stay apart. Walls fade in front of the Mourner. Names in the bill are never twice the same.

### Work per frame

A desktop faster than the target laptop, `?bench=heavy` at the test's own fixed picture size, 60 alive. The tab was in the background, so frames followed each other without a screen setting the pace. **These are this computer's numbers only. They do not say that 60 fps holds anywhere.** The verdict was FAILED on high for triangles, and on medium for two late frames.

| Level | Average | 95% under | Worst | Main thread, 95% | Card, 95% | Draw calls | Triangles | Memory |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| high | 8.3 | 10.0 | 17.0 | 3.8 | 5.8 | 105 | 2.09 M | 161 MB |
| medium | 7.9 | 9.5 | 43.5 | 3.3 | 5.2 | 78 | 1.42 M | 129 MB |
| low | 7.5 | 8.9 | 31.1 | 3.0 | 4.5 | 74 | 1.40 M | 74 MB |

`?bench=all` ran through and showed its table, but failed all three with stalls of up to 2.2 s. Those stalls are not counted above: the fight is the same every time, yet they came at different moments, and quiet runs had one or none, so something else was most likely using the card. It needs a run with the window in front and nothing else open.

Low costs the card about three quarters of what high does. Integrated graphics are many times slower than this card, so low probably misses its target there.

### Not judged yet

Sound. Smoothness on a screen. Zoom. Alt with other keys. The cherished effects, and whether the first cherished find is announced. Losing the graphics device. Integrated graphics and the target laptop.
