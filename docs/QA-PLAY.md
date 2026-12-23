# Play tests

Plays each build as a player would and writes down what breaks, looks wrong or feels bad. Balance belongs to `test/bot`, code reading to `docs/REVIEW.md`, the owner's brief to `docs/QA-BRIEF.md`.

**Status, 23 December 2026:** eight passes, the last on `194dfe8` and `24cdebf`, silent and with a save of its own, in Chrome on a desktop faster than the target laptop. No crash and nothing open above **C**. The Wake is fixed. Not judged: how hard it is for a person, the heavier rounds of the small jobs, sound, lower levels of quality, and the target laptop.

**How it was played.** The player was a script (`test/qa/live.js`) using real mouse and key events. It is a clumsy player: its deaths say little about balance, which is `test/bot`'s. It brought Osmer down to a tenth of his health without help and then fell, so for the ending his health was lowered. In pass 5 the first night was also made easy after the first lamp (she was kept whole and the dead made weak), so it says nothing about difficulty; night four up to the second lamp was played as it is. In pass 6 the first nights were played as they are, but for the end of the Ringer's last fight, where he was kept whole and Osmer weakened after the script had fallen to him once; the close looks at skills were staged at a lamp with every skill open. Sound was off while it played, but in pass 4 the title screen and the speed test were heard: `test/qa/own.js` now takes the sound away before the game loads. So these passes judge pictures, rules and the order of events, not sound or how the controls feel in the hand.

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

Pictures are in the project folder under `candlemourn/shots/qa/`, one folder for each build: `build-14e4927`, `build-cd427dd`, `build-f692d68`, `build-6ae2b04`, `build-a7cdd9c`, `build-72f83fb`, `build-0e86c41`, `build-e7a2cba`, `build-194dfe8`, `build-24cdebf`. The pictures of pass 7 are from the last, those of the others under Settled from the build of their pass. A crash or a stop would be **A**; the only one is 50.

### Pass 9, on `254cd7c`: paused after its first step

Asking somebody at the long table does not stop the page on a real card: 0.52 to 0.54 s from the press until they stand there, longest gap between two pictures 18 ms (Ringer), 24 (Sexton) and 30 (Teller), none over 33. Paid once each. The Bidder and the Sin-Eater were not timed to the end, and nothing else of company has been looked at yet.

### Pass 8, on `194dfe8` and then `24cdebf`

No crash and no script error. Nothing new above **D**.

| No. | Now | Seen on | |
| --- | --- | --- | --- |
| 50 | **fixed** | `194dfe8` | The Wake starts, reloads and pays once. A save made to stand where a stuck one stood opens straight into it, with its pennies |
| 51 | not judged | `24cdebf` | The browser showed only 51 pictures a second in that minute, so the test rightly called itself not valid. The School's crowd had 48 in the picture on average, over the new line of 45 |
| 52 | read, not run | `24cdebf` | The check now compares the purse with itself; that fits the cause |
| 53 | **fixed** | `24cdebf` | A dark hill beyond the orchard's hedge, seen from three sides. The Wake has the same black beyond its own hedge (seen on `194dfe8`) |
| 54 | **fixed** | `24cdebf` | Ada Winslow's line is one line; its last letters touch the flame at the end of the bar. The Wake's dead with two traits wrapped onto their bars on `194dfe8`; not seen again since the change |
| 55 | open | | Known, left for later |
| 56 | **fixed** | `24cdebf` | In the list as soon as Farthing is hers, and not before |
| 57 | **D**, new | `24cdebf` | "Candle 2 of this sitting" under the map has nothing behind it, and over the School's white fog it can hardly be read. The rows under it have a dark strip |

- **The Wake** (`194dfe8`): 0:58 with nothing on and no help; then 10:51 with her health held up: all twelve kinds came when they should, eight rings, 444 finished, three stubs, 220 pennies. "Again" goes straight in. In the small hours the red of the ground, the fire and three name plates cover much of the fight.
- **The Top Orchard, I** (`194dfe8`): lost twice, by going out (0:44) and to the frost (3:05), both pages right. Thirty in the cart after 2:40 once nothing could hurt her or knock apples out of her arms: 52, 90 pennies, the apron, round II open.
- **The save**: version 9 from `194dfe8` opens on `24cdebf` as version 10, and nothing else in it differs.
- **Pennyweights**: each played to its last page and written down once. Two (Weir, night 3): first lamp after 126 s, out three times before the second. Four (Long Field with the Ringers' Outing): lamps give half her health, as they say. Five (abbey, night 6): somebody walks after her, Osmer has 28,860 health. The minus on the board's scale works, and its words fit. From the second lamp on, or at four and five after three or four deaths, she could not be hurt and the dead were made weak, so this is no word on how hard they are.
- **On down after a finished night** (four weights, the School): her level, things and gifts come along, "Candle 2 of this sitting" with its three stubs, the first lamp lit.

### New in pass 7, worst first

Seen on `0e86c41` (morning build) or `e7a2cba` (Asked After), as each row says.

| No. | Bad | Seen on | What is wrong | How to see it, and a likely fix | Picture |
| --- | --- | --- | --- | --- | --- |
| 50 | **A** | `e7a2cba` | **The Wake can't be started, and whoever tries can't open the game again.** "Part of the game did not arrive (neighbour.glb)", at every reload, because the save already says that she is at the Wake. Nothing in the save is lost, but no page leads back to it | Any two lights out, the board, Small jobs, the Wake. `modelsOfAll` in `src/game/ids.ts` takes in the five bodies of the fifth place, whose files are not there. Patch: `handover/qa-play-wake-fix.patch` (with it every file a night, a job or the Wake asks for exists). A test that each file asked for is there would catch the next one. On its own: a job whose files don't arrive could go home instead of shutting the save | 01, 02 |
| 51 | C | `0e86c41` | The speed test says "failed" for fights that have room to spare. "On time" is under 17.7 ms, but on a 164 Hz screen the third refresh is at 18.3 ms, so 55 pictures a second in between count as late. At the Ferry School only 48 to 59 of the dead are in the picture and the rule wants 60, so it can never pass there | `?bench=all` on a screen faster than 60 Hz. Judge by the refresh (up to three refreshes at 164 Hz is on time) or by the work of a frame; give the School its own crowd or its own number | none |
| 52 | C | `e7a2cba` | `bench/coats.mjs` can say "he has somebody else's things" when nothing is wrong. It asks for exactly 321 pennies after the change, and the register pays 100 for deeds of the old save about a second later (321, then 421), so a slow look fails. This is very likely the one failure in twelve: seven changes in the real page, one of them the same as in the check, mixed nothing up | Compare the things and not the pennies, or look before the first deed | none |
| 53 | D | `e7a2cba` | From the edge of the Top Orchard almost half the picture is plain black behind the hedge, beside bright snow | Stand by the outer trees. Fields or fog behind the hedge | 03 |
| 54 | D | `e7a2cba` | On the plates of the named dead a long second line wraps and lies on the health bar (Winnie Aldous, Luke Ferriby, Ada Winslow, Toby Merrit) | `?asked=0`. One line, or the bar below both | 05, 06 |
| 55 | D | `0e86c41` | The "Counted" stamp lies over a line of the almanack's leaf on the board | Take today's leaf, finish, open the board | `build-0e86c41` 01 |
| 56 | D | `0e86c41` | Once Farthing is hers, F pets him, but the list of controls in the pause page doesn't say so | Pause page with the dog | none |

**Fixed since pass 6:** 23 (Teller and Sexton found at a glance in 60 and more), 33 (pause, keepsakes, second ways and the house page all fit at 800x540), 45 (honey is a pale comb now), 47 (no black hole under the lamp), 49 for the Ringer, Sexton and Teller, with one frame of 30 to 36 ms left for the Bidder. Not looked at again: 39, 41, 48 and the older open ones below.

**What was played, by a script with real mouse and key events, silent, with a save of its own:**

| Part | On | How far, and what came of it |
| --- | --- | --- |
| Ferry School, Mourner | `0e86c41` | Whole night to the ledger. Lamps after 101, 231, 313 s, out once in a hall and once to Miss Allbright; her last two parts with her health lowered. The nine windows, the page of the landing lamp, register and board all come |
| Long Field on today's leaf, three pennyweights, Mourner | `0e86c41` | Lamps after 86, 215, 329 s, out three times; Harvey's end with his health lowered. Score 630, counted once |
| The Weir | `e7a2cba` | Ringer to the first lamp (112 s, out once) and on; Hester and her ending with the Bidder, her health lowered |
| Sin-Eater, abbey | `0e86c41` | Lamps after 67, 143, 236 s, never out |
| Second ways | `0e86c41`, last six `e7a2cba` | All thirty cast in a crowd, none does nothing |
| The house | `0e86c41` | All sixteen first steps bought (28,050 pennies), a double press pays once, all there the next evening |
| Farthing | both | Comes home, comes along, fetches, is petted, gets up again |
| Asked After | `e7a2cba` | All twelve met, each with its own trick on the floor before it hurts, each left its own cherished thing and pennies. Edwin found on foot, and again in the next hall. The other eleven with `?asked=` and set down beside them |
| Small jobs | `e7a2cba` | Quarry and Sea Gate to the last page, paid, with their gifts. Toll House lost at wave five and once at once (a hero with nothing on). Orchard not finished: the script picks apples badly |
| Opening, long table | `e7a2cba` | Five pages and the choice of six; ten lines, the names, to bed |

She was kept from dying in the jobs and with the named dead, so this says nothing about how hard they are. Of the five pennyweights only one and three were tried.

### Speed on `0e86c41`, tab in front

`?bench=all&mute`, 20 s each, high, inside at 2080x997, about 75 of the dead, 164 Hz, a desktop faster than the target laptop. Somebody may have been using the computer. It says nothing about the target. All sound was taken away before the game loaded.

| Pictures a second, longest gap in ms | Mourner | Ringer | Sexton | Teller | Bidder | Sin-Eater |
| --- | --- | --- | --- | --- | --- | --- |
| Abbey | 140, 188 | 158, 18 | 102, 43 (first run 95, 521) | 115, 30 | 150, 79 | 97, 67 |
| Weir | 102, 55 | 104, 49 | 82, 1000 | 100, 25 (second run) | 113, 36 (second run) | 114, 30 |
| Long Field | 103, 45 | 102, 36 | 115, 49 | 102, 291 | 119, 97 | 102, 30 |
| Ferry School | 108, 62 | 117, 30 (second run) | 130, 30 | 101, 24 | 110, 24 | 100, 267 |

- Graphics card 5.8 to 8.3 ms and main thread 3.4 to 5.7 ms for 95 of 100 frames, everywhere, of 16.7. Full sharpness all the time in every valid run. At most 139 draw calls and 1.14 M triangles.
- The gaps over 100 ms had 3 to 14 ms of the game's own work in them. In the runs done again they were gone, so the window was covered or something else had the computer. Three runs were not valid for that reason and stand here as their second run.

### New on `72f83fb`, worst first

| No. | Bad | What is wrong | How to see it, and a likely fix | Picture |
| --- | --- | --- | --- | --- |
| 45 | C | The Teller's Honey, which holds the dead and is good to stand behind, and the Chandlers' burning wax, which hurts her, are both patches of brown and amber on the floor. Side by side in a crowd they can't be told apart quickly. `docs/CLASSES.md` keeps the orange of the warnings away from a hero's own marks | Pouring Hall, let a Chandler throw, then W. Make honey clear yellow with a pale edge, as her other rings have | 18, 20 |
| 49 | C | One pause that can be felt in every speed run with a new class: 82, 72 and 73 ms with the Bidder, 85 and 67 with the Ringer, 61 with the Teller, 49 and two more with the Sexton. None in the Mourner's one run. The two that were timed came 5.6 and 6.4 seconds in, early in the fight, with the line about a newly learned skill on the screen; the game's own work in that frame was 3 ms, so it was something the browser did for the first time. What it was is not known | `?mute&bench=heavy&class=ringer`, window in front. Look at what a new class shows first and the Mourner does not: effects, models of what is put down, the learned line | none |
| 46 | C | The Teller and the Bidder were the hardest nights for the script: two deaths before the third lamp, and one with the third lamp still dark after five minutes. The Ringer had none, the Sexton one. One night each, clumsy player: a hint for whoever balances them, no more | See the table below | none |
| 47 | D | Fill Them In opens a hole wider than the hall's furniture: the lamp and the reading desk hang over black for a moment | Sexton, R beside a lamp. Leave a rim of floor under props, or draw the hole weaker there | 16 |
| 48 | D | `?scene=arena&class=sexton` brings the Mourner. The speed test does listen to `class`. Only testers meet it | Open the arena | none |

Known, and seen again here: 23 (now also with the Ringer, whose bursting hums turn white over ten bodies, 04), 33, 39.

| First night, same abbey, script playing | Lamps lit after, in seconds | Went out |
| --- | --- | --- |
| Ringer | 60, 170, 257 | once, to Osmer |
| Sexton | 58, 151 (stopped at 251) | 240 s |
| Teller | 71, 215 (stopped at 296) | 143 s, 235 s |
| Bidder | 77, 208 (stopped at 317) | 158 s |

**Keeping things apart.** Checked by comparing the save before and after each change, letter for letter.

| What was tried | What happened |
| --- | --- |
| Ringer on night two, Sexton by the coats, back from the title page, Bidder, Sexton again | Everybody else's night, bag, worn things, shelves, sold things and bundle unchanged each time |
| Pennies and cupboard | Shared. A bell put away by the Ringer came out for the Bidder |
| A bell in the Bidder's bag | She can carry it and not hold it |
| Two things on the floor when the coat is changed | They go into the bag of the one who leaves |
| A save from before the classes, Mourner on night two, then the Teller | It is the Mourner's, whole, and still so after the change |
| Two windows | The second one begins from the newest state of the first; from then on only the second is kept |

### Open on `a7cdd9c`, worst first

Rechecked on `72f83fb`: 38 is settled. 41 still so for the Mourner; the Bidder's figure is right. The others were not looked at again.

| No. | Bad | What is wrong | How to see it, and a likely fix | Picture |
| --- | --- | --- | --- | --- |
| 23 | B | Much better: in red she is found at once in every quiet picture and in small fights. In a crowd of thirty she is lost again, just when it matters: her own Reap, Censer and sparks are orange over red, and a label with a name stands over her. The ring at her feet turns orange-red as health falls, the colour of every warning on the floor, so at 62 of 276 it was one of five orange circles | Night four, second lamp, let them close in. Give the low ring a colour nothing else has (white or pale blue, pulsing), draw it over the fire, and thin her own sparks within a metre of her | 12, 13, 14 |
| 33 | C | The shop and the name under the map now fit in a window 800 wide and 540 high, but the pause page is worse than before: "Settings" is cut in half and "Start the night again" lies below the edge. The list of keys has one narrow column and grows too tall | Make the window small and press Esc. Hide the list of keys or let the page scroll when it is low | 15, 16 |
| 39 | C | Hints run on behind the death screen. After her first death with things in the bag, "What was in your bag is lying down there" and "It only waits once" were shown there, unseen, and counted as read | Die with something in the bag and wait 20 seconds before getting up. `Hints.frame` should be hushed while she is out | 05 |
| 32 | C | `?bench=heavy` failed once in five: 7 of 4,498 frames late, the worst 123 ms, the card and the main thread both had room. All three levels passed in `?bench=all`. This computer was in use, so other work may explain it | See Speed. Again on a quiet computer | none |
| 40 | D | "Sell everything plain" sold 16 and 12 can be bought back. The four that are gone were the last in the bag, among them the dearest, and nothing says so before the second press | Fill the bag, sell. Name the number, or keep the dearest twelve | 02 |
| 41 | D | The figure on the keepsakes page still wears brown | Press I | 17 |
| 42 | D | The keepsakes page cuts a hint and a title in half where it covers them | Press I while one is up | 17 |
| 28 | D | "Fewer flashes" now works: the room stays visible through the door. Without it the screen still goes nearly white for about half a second | Go through the door. A weaker or warmer wash for everybody | 18, 19 |
| 43 | D | Another tab taking over is said once, for five seconds. After that nothing in the old tab shows that its night is not kept | Open the game twice. A small mark that stays | 11 |
| 37 | D | Going out behind the last door still says "where you fell". Read in the code, not played again | | none |
| 35 | D | Reloading brings the bundle to her feet at the first stair. Seen again; it may be meant that way | | none |
| 44 | D | With `?mute`, N says "Sound on." and there is none. Only testers meet it | | none |
| 21 | D | The speed test may save hints as learned. Not checked again | | none |

**The ten points for the new screen:** settled: 3 (the count sits on the flask), 6 (clicks go through everywhere that was tried, the open map included), 7. Better: 1 (see 22), 2 (the seconds lie over the dimmed picture). Still so: 4 (levels 2, 4, 3, 5 in a row), and see 33 for small windows. Settled in round five: 9 (the night waits while the keepsakes page is open). Not looked at: 5 and 8.

### Works in the Late House

| What was tried | What happened |
| --- | --- |
| The door, there and back | The same spot, health and Chrism full. With ten of the dead awake it stays shut |
| Buying, selling, buying back | Every sum right. Too few pennies and a full bag are refused, in words |
| Five coats, then another line | Every number as announced. The sixth is refused |
| The cupboard, 32 of 32 | Refused in words, nothing lost |
| Dying with loose things | One bundle, on both maps and with an arrow. Fetched by walking over it, and put on if the place is empty. Worn things, pennies and the cupboard stay |
| Dying behind the last door with five loose things | They wait outside it and can be fetched |
| Osmer | The script brought him to a sixth of his health without help, then fell. For the ending his health was lowered |
| The name, the candle, the ledger | Each in order and once. Night two begins at home with everything kept |
| Reload while dead | The save is the same letter for letter |
| A damaged old save: fields missing, an unknown thing, numbers far too high | Goes in on night two at home. The unknown thing is dropped, the numbers are cut to what can be rolled |
| Click through the open map, click the corner map, click beside it | Walks, opens, walks |

### Settled

| No. | What was wrong | How it was checked |
| --- | --- | --- |
| 38 | A night begun again turned into the next one | From the ledger, from the pause page and after a reload it stays night one, until it is finished or "Another night" is pressed |
| none | Skills opened out of order in the row | 2, 3, 4, 5 from left to right |
| none | "I opens your keepsakes" came back again and again | Pressed once, it never came back in the 70 seconds after |
| 25 | A double click bought two things, paid for two coats, sold the bag | Real double clicks (01, 02, 03): one thing bought, one bought back, one sold, one coat of 90 pennies, and the question before "Sell everything plain" stays until a separate press |
| 26 | Hints and lines that never showed | Each seen in play: the door, going home, the four people, Maud, the cupboard, pennies, loose things, the bundle, and a door that refuses. Signs over people and doors help as much (04, 06). Not met: a full bag, night two's. See 39 |
| 27 | "Never lost" stood under the bag | Now "What is in the bag falls where you do." Read in the code |
| 22 | Health was a small number | A long bar with a large number, a red edge when low, a ring at her feet. See 23 for the ring |
| 36 | "Start the night again" after the ledger opened night two | Stays on night one. See 38 |
| 30 | Nothing said that leaving starts the night over | The pause page says it (09) |
| 31 | Night two opened with the first night's words | Nights two and four each have their own |
| 34 | Prices struck through | Grey, with "205 short" under them (15) |
| 20 | The keepsakes page in a small window, over a running fight | It fits, and in the abbey the night waits while it is open |
| 24 | Osmer's last line stood under his question | One question at a time (24) |
| 19 | One hiccup blurred the picture for seconds | From 57% back to full size in about three seconds, and a pause of over a quarter of a second no longer counts |
| 5 | Nothing healed but Chrism | A lamp gave back 121 on lighting (10). Beside a lit one, 118 rose to 190 of 190 in about eight seconds, and not while somebody was near |
| 16 | The first click did nothing | Go in, then a click without moving: the Mourner walks (01) |
| 9 | Fire hid the warnings | Rings, fans and circles lie over fire and smoke (03, 11, 12) |
| 7 | Too many triangles | 0.90 million at most and 0.75 as a rule on high, counted from the draw commands themselves and equal to the game's own count, with 128 bodies in the picture |
| 6 | WebGL 2 could not measure the card | 0.8 ms there and 0.6 on WebGPU, on the same computer |
| 8 | The living could be left out of the picture | The living are now placed first, and the player always. Read in the code; 75 alive at once in the test |
| 17 | The ending broke if both fell together | Done again the same way: she gets up, he asks, the night ends as it should (13 to 17) |
| 18 | Hints sat on the fight and stayed | Lower down, and gone after a few seconds |
| 10 | Words landed on each other | A lamp's carving waits for the memory (05). See 24 for the one left |
| 11 | The Great Candle went out unseen | The camera draws back, the flame dies in smoke, and they sit down one after another (14, 15, 16). The best moment in the game |
| 13 | "Get up" looked ready too soon | Dim until it works |
| 14 | Candles in the air | The iron can be seen (07) |
| 1, 2, 3, 4, 12, 15 | Settled in pass 2 | |

### For the new screen: do not carry these over (written on `f692d68`)

1. **Health as a small number.** See 22. The same goes for Flame: two bare numbers side by side, told apart only by colour.
2. **A skill on cooldown hides its own picture.** The wax rises over it until three skills are three blank tiles (08). Keep the picture and dim it.
3. **"1 x3".** The key for Chrism and the number left stand side by side and read as a sum (21). Put the count in a corner of the picture.
4. **Skills open out of order.** The row says level 2, 4, 3, 5 (21).
5. **"Not enough Flame", "cooling" and "not learned yet" look alike:** all grey (12).
6. **Boxes that nobody can see.** The candle's used to swallow clicks on the floor (16). Only what is drawn may take a click, and the map most of all.
7. **The top right corner is taken** by the lamps line, and the names of the finished run down the right side. The map has to take in the first and leave room for the second.
8. **Everything talks in the middle:** place titles, memories, a cherished find, Osmer's bar and his lines all use the top centre. A shop or stash message must join the same queue.
9. **Pages over a running fight.** The keepsakes page covers half a small window and nothing stops (20). At home that is harmless; in the abbey it is not.
10. **Keep what works:** it fits 700 and 1280 wide windows, no writing is smaller than 12 px, and a full bag says so.

### Speed on `72f83fb`, tab in front

`?bench=heavy` on high, no sound at all, about 76 alive and 65 to 71 of them in the picture. Milliseconds. This computer was in use. **They say nothing about the target laptop.**

| Run | Result | Between frames, average | 95% under | Worst | Over 33 ms | Main thread, 95% | Card, 95% |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Bidder, 13 guests at most, 11 on average | failed | 10.9 | 14.0 | 81.8 | 1 of 2,751 | 5.0 | 10.7 |
| Bidder again | failed | 11.9 | 16.3 | 72.4 | 1 of 2,516 | 5.3 | 10.6 |
| Bidder, third | failed | 7.7 | 12.2 | 72.8 | 1 of 3,873 | 6.3 | 6.7 |
| Sexton | failed | 7.0 | 12.2 | 48.6 | 3 of 4,298 | 3.7 | 5.6 |
| Teller | failed | 6.2 | 6.2 | 60.7 | 1 of 4,827 | 3.5 | 5.9 |
| Ringer | failed | 8.0 | 12.2 | 84.8 | 1 of 3,748 | 6.3 | 7.0 |
| Ringer again | failed | 7.9 | 12.2 | 66.8 | 1 of 3,812 | 6.1 | 6.9 |
| Mourner | passed | 8.3 | 12.2 | 18.3 | 0 | 6.0 | 7.0 |

Every "failed" is only for the frames over 33 ms: at least 95% of frames came in time for 60 a second in all eight runs. 92 to 98 draw calls, 0.74 to 0.92 M triangles, 141 MB. In the second Bidder run the picture went down to 70% of its size and was whole again before the end; in the others it never left full size.

### Work in a frame on `72f83fb`, tab not in front

Taken before the runs above, when the browser gave the tab one frame a second (another window was probably over it) and `?bench` could not judge: three runs with the Bidder said "not a valid measurement", as they should. Instead the same fight was stepped by hand, and each frame timed from its start until the card had finished it. That adds the main thread and the card, which in play work side by side. Milliseconds: middle, 95% under, worst. **This says how much work there is, never whether 60 fps holds, and nothing about the target laptop.**

| | high | medium | low | Draw calls | Triangles, high |
| --- | --- | --- | --- | --- | --- |
| Mourner | 12.4, 18.5, 21 | 10.5, 17.2, 25 | 7.9, 9.5, 14 | 91 | 0.91 M |
| Ringer | 12.6, 18.8, 25 | | | 95 | 0.81 M |
| Sexton | 12.7, 18.1, 22 | 11.1, 17.7, 26 | 8.5, 10.5, 28 | 98 | 0.91 M |
| Teller | 9.1, 11.4, 22 | | | 95 | 0.89 M |
| Bidder, 13 guests at most, 12 on average | 10.6, 13.6, 29 | 10.9, 16.4, 25 | 8.5, 10.3, 17 | 96 | 0.74 M |

The Bidder's line on high was run three times and gave middles of 9.0, 10.6 and 13.1 for exactly the same fight, so differences of that size between classes mean nothing. The main thread alone stayed under 5.3 for 95% of frames with everybody.

**Does the picture stay at half sharpness after a few late frames?** Not for good. With the scale's own code run alone, without card times (as in browsers that give none), three frames of 70 ms bring it down to one half. It is whole again after 7 seconds on a 144 to 164 Hz screen and 24 seconds on a 60 Hz one. In this Chrome, which does give card times, fifteen such frames never moved it.

### Speed on `a7cdd9c`, tab in front

The same computer, no sound at all, so its share of the main thread is missing. Milliseconds. **They say nothing about the target laptop.**

| Run | Result | Between frames, average | 95% under | Worst | Over 33 ms | Card, average | Card, 95% |
| --- | --- | --- | --- | --- | --- | --- | --- |
| heavy, high, 1st | passed | 6.1 | 6.2 | 18.2 | 0 | 4.5 | 5.7 |
| heavy, high, 2nd | failed | 6.7 | 12.1 | 122.6 | 7 of 4,498 | 4.7 | 5.9 |
| heavy, high, 3rd | passed | 6.3 | 6.2 | 18.3 | 0 | 4.4 | 5.4 |
| heavy, high, 4th | passed | 6.1 | 6.2 | 18.1 | 0 | 4.4 | 5.4 |
| heavy, high, 5th | passed | 6.1 | 6.2 | 18.2 | 0 | 4.4 | 5.6 |
| all: low, medium, high | passed, passed, passed | | | | | | |

High: 92 draw calls, 0.92 M triangles, 138 MB, as before. Steadier than `6ae2b04`: the picture stayed at full size in the run where that was read.

### Speed on `6ae2b04`, tab in front

The same computer and picture as below, with no sound at all except perhaps in the first run. Milliseconds. **They say nothing about the target laptop.**

| Run | Result | Between frames, average | 95% under | Worst | Over 33 ms | Card, average | Card, 95% |
| --- | --- | --- | --- | --- | --- | --- | --- |
| heavy, high, 1st | failed, 94.0% on time | 10.3 | 18.0 | 54.3 | 2 of 2,882 | 7.9 | 13.4 |
| heavy, high, 2nd | failed | 9.7 | 17.1 | 41.0 | 7 of 3,091 | 7.4 | 11.9 |
| heavy, high, 3rd | passed | 6.5 | 12.1 | 18.3 | 0 | 5.0 | 6.2 |
| heavy, high, 4th | passed | 8.7 | 12.2 | 24.3 | 0 | 5.9 | 7.7 |
| all: high | passed | 8.5 | 12.2 | 18.4 | 0 | | 7.3 |
| all: medium | passed | 8.4 | 12.2 | 24.3 | 0 | | 7.0 |
| all: low | failed | 7.3 | 12.2 | 42.4 | 1 of 4,082 | | 5.7 |
| high, interface hidden | passed | 6.2 | 6.2 | 30.2 | 0 | 4.4 | 5.3 |
| high, interface hidden | failed | 6.4 | 12.0 | 48.5 | 3 of 4,656 | 4.7 | 6.2 |

High: 92 draw calls, 0.92 M triangles, 138 MB. Medium: 75, 0.84 M, 106 MB. Low: 69, 0.44 M, 42 MB. All far inside the limits.

### Speed on `f692d68`, tab in front

A desktop faster than the target laptop, on a screen that asks for 164 frames a second, the tests' own fixed picture size, 75 alive and 66 of them in the picture. Milliseconds. **These are this computer's numbers only. They do not show that the target laptop or integrated graphics hold 60 fps.** The sound was asleep in all of them, so its share of the main thread is missing.

| `?bench=all` | Between frames, average | 95% under | Worst | Main thread, 95% | Card, 95% | Draw calls | Triangles | Memory |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| high | 6.1 | 6.2 | 18.3 | 3.4 | 5.1 | 92 | 0.90 M | 137 MB |
| medium | 6.1 | 6.2 | 18.1 | 3.2 | 4.1 | 75 | 0.83 M | 105 MB |
| low | 6.1 | 6.2 | 12.2 | 2.8 | 3.0 | 69 | 0.43 M | 41 MB |

`?bench=heavy` on its own, high: 6.1, 6.2 and 18.2, passed "only at a reduced render scale" (99% on average, 84% once); a second run passed at full size. No interval in any run was over 33 ms. In 30 seconds of real play the middle was 6.1, 99% were under 6.3, and the worst was 24.2.

Low now costs the card three fifths of what high does, against three quarters in pass 2.

Loading: 13.8 s the first time this build was opened, 3.9 s after that. About 8.1 MB of files came in after the page itself.

### Not judged yet

The four new classes past their second or third lamp, but for the Ringer. The three speed levels on the screen with a new class (only high). The sounds of round six.

Night three, night four after the second lamp, and later ones. Sound. How it feels in a person's hand. Zoom. Alt with other keys. The cherished effects one by one. Losing the graphics device. Integrated graphics and the target laptop.
