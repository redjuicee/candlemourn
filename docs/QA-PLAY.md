# Play tests

Plays each build as a player would and writes down what breaks, looks wrong or feels bad. Balance belongs to `test/bot`, code reading to `docs/REVIEW.md`, the owner's brief to `docs/QA-BRIEF.md`.

**Status, 22 December 2026:** no build can be played yet (no `src/main.ts`). Plan and scripts are ready. The scripts pass on a stand-in game and catch 21 faults planted in it; they have never run in a browser. Nothing below has been played.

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
| E1 | Software renderer, WebGPU | Every script | Smoothness, real graphics card faults |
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

| No. | Bad | Commit | What is wrong | How to see it | Picture | State |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | C | `3e6d625` | The death screen may say "The lamp you lit is still lit. Start from there." to a player who has lit none | `DEATH_LINES[6]` in `src/game/text.ts` is in the same list as the rest, with nothing to say it needs a lamp. Skip it while `lampsLit` is 0. DEATH-1 watches for it | none, read in the text | open |
| 2 | D | `3e6d625` | Nothing says where the player gets up when no lamp is lit yet | `docs/DESIGN.md`, section 5: "the last one lit". DEATH-1 expects the start | none | to be settled |
