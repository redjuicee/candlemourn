# Play tests

Plays each build as a player would and writes down what breaks, looks wrong or feels bad. Balance belongs to `test/bot`, code reading to `docs/REVIEW.md`, the owner's brief to `docs/QA-BRIEF.md`.

**Status, 22 December 2026:** pass 1 on `14e4927`, in Chrome on Windows with a Radeon RX 9070 XT. Played from the title to the end screen: no crash, no error, and the story holds together. Findings below, worst first.

**How it was played.** The tab was in the background, where Chrome gives a page one frame a second, so `test/qa/live.js` fed the game its frames and stopped it between steps. The player was a script using real pointer and key events, at one seed (1207). Osmer beat it twice; the third time his health was lowered and damage turned off, to see the ending. Sound was off. So this pass judges pictures, rules and the order of events. It does not judge sound, how the controls feel in the hand, or whether 60 fps holds.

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

Pictures are in the project folder under `candlemourn/shots/qa/build-14e4927/`. A crash or a stop would be **A**; there were none.

| No. | Bad | Commit | What is wrong | How to see it, and a likely fix | Picture | State |
| --- | --- | --- | --- | --- | --- | --- |
| 3 | B | `14e4927` | The Mourner is a black cut-out in most rooms, and a black wedge follows them over up to a third of their own light. Enemies can stand in it unseen | Any dark room. The lantern casts the shadow of the body that carries it: `characters.ts` puts the player in `lights.bodies`, and the lantern has `CharacterShadows`. Leave the player out for that one light, and add a faint warm fill on the player only | 02, 04, 18, 24 | open |
| 4 | B | `14e4927` | An enemy that is hit turns into a flat white paper shape. It hides the model just when it reacts, and a crowd flickers | Hit anything. `characters.ts`: `flash * flash * 1.6` is added over the whole body. Try about a quarter of that, or put it on the edge only | 04, 05, 12 | open |
| 5 | B | `14e4927` | Dying is better than living. A lamp gives back Flame and Chrism but no health, and nothing else heals. The player left the belfry with 4 of 224 health and no Chrism, died at once, and got up with full health and three Chrism | Fight at the belfry lamp until Chrism is gone. `level.ts` line 172: heal too, or let standing at a lit lamp heal while nobody is near ("stand a while") | 16, 17 | open |
| 6 | B | `14e4927` | On WebGL 2 the startup test always says the card is fast, so a weak laptop gets the high setting | `?webgl`: the probe says 0.2 ms, where WebGPU says 1.7 on the same card. `gpuIdle` reads bytes from a half-float target, which WebGL refuses, so it never waits. Read with `gl.FLOAT`, or from the canvas | none | open |
| 7 | B | `14e4927` | The heavy fight draws 2.06 million triangles on high. The contract says 1.5 | `?bench&crowd=60`. Low and medium draw 1.40. Fewer triangles in the far shadow cascade or in fallen bodies | 36 | open |
| 8 | B | `14e4927` | Only 128 characters are ever drawn, the fallen included, and the heavy fight reaches that. After that somebody alive may be missing from the picture | `characters.ts`, `MAX_VISIBLE`. Draw the living first, or raise it. The played level reached 62, so it has only been seen in the benchmark | none | open |
| 9 | B | `14e4927` | Fire on the floor and its smoke cover the warning shapes, in the fights where they matter most | A Chandler or a Wickstep line under a Tollman's slam. Draw warnings over fire, or thin the smoke inside them | 15, 23 | open |
| 10 | C | `14e4927` | Words land on each other. Osmer's first line, a wall inscription and the room's title, all at once; a lamp's carving over the memory it gives back; the opening line across the first fight; an item's name over an enemy's | Walk up to Osmer; light any lamp. Hide inscriptions while a title, a memory or a boss line is up, and end the opening lines at the first Alert | 04, 11, 12, 26 | open |
| 11 | C | `14e4927` | "Put it out" shows no candle. The Great Candle's flame is above the top of the screen, and pressing cuts to black. Nobody is seen sitting down either, only told | The ending. Move the camera back and up to the candle for the prompt, let it go out in view, then hold a room of them sitting for two seconds before the black | 33 | open |
| 12 | C | `14e4927` | Every big flame has a square stem hanging below its bowl | Any brazier, clearest in the arena. `flames.ts`: `body` fades out below the wick, `core` does not. Multiply `core` by `smoothstep(0, 0.05, y)` | 24, 25, 26 | open |
| 13 | C | `14e4927` | "Get up" looks ready at once but ignores the first 0.9 s | Die and press straight away. Dim it until then | 23 | open |
| 14 | D | `14e4927` | Candelabra and torches are so dark that their candles seem to float | The Row of Names, the arena | 19, 28 | open |
| 15 | D | `14e4927` | The Controls page leaves out F, which also stands still. The pause menu marks two rows when the pointer and the keys disagree | Esc, Controls | 40 | open |
| 1 | C | `3e6d625` | The death screen may say "The lamp you lit is still lit. Start from there." to a player who has lit none | `scenes.ts` picks from all of `DEATH_LINES`, whatever `lampsLit` is. Not seen in play yet, read in the code | none | open |
| 2 | D | `3e6d625` | Nothing said where the player gets up with no lamp lit | At the start, says `level.ts` | none | settled |

Risks above: number 2 is answered by F, once the Controls page names it. Number 4 is fine: from the last lamp back to Osmer took 18 seconds. Number 1 stands.

### What works

Loading, about 7 s, with no stall seen afterwards. Click to walk, both ways of fighting, all six skills, Wickstep, Chrism. Four kinds of enemy, with floor shapes for their blows. Lamps, checkpoints, the last gate. Osmer in three phases, his lamps going out, and his fight starting over whole after a death. The name, the end screen, another night. Pause, settings, keepsakes, and pausing when the window loses focus. WebGL 2 looks the same as WebGPU.

### Work per frame

Radeon RX 9070 XT, 2552x1274 window, full render scale, the benchmark's fight with 60 alive. Milliseconds from the start of a frame until the card has finished it. **Not paced by a screen and not on the target laptop: this says nothing yet about 60 fps.** That card is much faster than an RTX 3060 laptop.

| Level | Middle | 95% under | Worst | Main thread, 95% | Card, middle | Draw calls | Triangles |
| --- | --- | --- | --- | --- | --- | --- | --- |
| high | 8.3 | 10.0 | 13.9 | 4.1 | 5.7 | 105 | 2.06 M |
| medium | 8.2 | 10.1 | 20.5 | 3.7 | 4.4 | 78 | 1.40 M |
| low | 7.5 | 9.0 | 15.8 | 3.4 | 3.4 | 74 | 1.40 M |

Low costs the card more than half of what high does, though it draws 720p. Integrated graphics are many times slower than this card, so low probably misses its target there. Triangles look like the place to save. WebGL 2 could not be timed: the browser does not wait for the card.

### Not judged yet

Sound. Smoothness on a screen. Window sizes and zoom. Alt with other keys. A full bag, the cherished effects, chests. Other seeds. Losing the graphics device. Integrated graphics and the target laptop.
