# Balance

What the test player found, which numbers to change, and how to run it again. **A simulated player can't tell whether a fight feels good.** It can say how long things take, where people die, what runs out and what nobody uses. Whether twenty Tallowed are fun needs a person with a mouse.

Round 2, measured on main at `cd427dd`: 40 seeds each for careless, average and good, 24 for stubborn, and 500 levels checked without playing.

## In short

- **Length is on target.** 7:51 for the average player. The test player never gets lost, so 8 minutes here is meant to be about 10 for people. That allowance is a judgement, not a measurement.
- **Osmer is on target.** 1:25 for the average player, promised 1:30.
- **He no longer falls to somebody who never dodges.** Stubborn won at the first try in 6 runs of 24, and at all within 40 minutes in 10. Before: 38 of 40 at the first try.
- **Flame and cherished things are on target.**
- **One figure is off: the big fight.** 28 on screen for the average player when the Row of Names comes last, promised 60. See below.
- **A lamp should give back half her health.** The four lamps in the Keeping should give none.

| Middle run | Promised | careless | average | good |
| --- | --- | --- | --- | --- |
| Finished | 100% | 100% | 100% | 100% |
| Whole run | 10:00 | 8:14 | 7:51 | 7:39 |
| Tenth to tenth | | 7:12 to 9:29 | 7:06 to 8:35 | 7:07 to 8:32 |
| First, second, third hall | | 1:58, 1:39, 1:22 | 1:37, 1:35, 1:35 | 1:38, 1:37, 1:28 |
| Osmer | 1:30 | 1:28 | 1:25 | 1:37 |
| Tries at Osmer | | 1.2 | 1.0 | 1.0 |
| Deaths in a run | | 2.3 | 0.2 | 0.0 |
| Runs without a death | | 0% | 80% | 100% |
| Flame, average | | 61% | 36% | 36% |
| Time under a quarter Flame | | 12% | 31% | 14% |
| Time under a tenth | | 3% | 2% | 1% |
| Time with it full | | 15% | 1% | 1% |
| Chrism drunk | | 14.1 | 6.5 | 2.3 |
| Things dropped | about 15 | 13 | 15 | 15 |
| Cherished: average, least | 2 | 2.8, 2 | 2.8, 2 | 3.1, 2 |

Careless players die to the Tollman (36%), the Chandler (34%, two fifths of it from standing in burning wax), Tallowed (14%), Osmer (8%) and Wickhounds (8%). By place: Row of Names 44%, Belfry 29%, Pouring Hall 17%, the Keeping 8%.

## Change this

**More of the dead in the Row of Names wave** (`world/gen.ts`, `names`, the pack called by the lamp): `{ t: 44, h: 8, c: 6, b: 3 }` to `{ t: 66, h: 10, c: 6, b: 3 }`, and the rows of `spots` 1.4 m apart instead of 1.8, so that they fit.

Tried in a copy of the game on 40 seeds, with that hall last:

| | average | careless |
| --- | --- | --- |
| Most on screen, middle run | 28 to 49 | 38 to 47 |
| Most on screen, best run | 47 to 62 | 54 to 69 |
| Time in the hall | 2:08 to 2:08 | 1:42 to 1:52 |
| Deaths there | 0.13 to 0.06 | 0.92 to 0.85 |

The whole run stays within half a minute and the level tests pass. It makes 85 in that wave, so the frame rate needs a look: the promise is for 60 on screen.

**Correction.** Round 1 gave 48 on screen for this fight. That was counted with a wider view than the real camera has. The true figure was about 30 then too.

## Health from the lamps

A vigil lamp already fills the Chrism. When it catches, the average player has 80, 71 and 60% health at the first, second and third, and the careless one 75, 49 and 50%. Then the hall gets up. Tried on 40 careless seeds:

| A vigil lamp gives back | Nothing | 25% | **50%** | All |
| --- | --- | --- | --- | --- |
| Deaths in a run | 2.25 | 2.00 | **1.90** | 1.95 |
| Whole run | 8:14 | 8:05 | **8:01** | 7:58 |

- **50% of full health** fills four in five average players and over half of the careless ones to the top. More does nothing measurable. The differences in deaths are small, about the size of chance (0.2), so choose it for how it feels: it can't upset the balance. Average: 0.20 deaths either way, 7:51 to 7:57, Osmer 1:25 to 1:28.
- **Nothing from the four lamps in the Keeping.** At only 10% each, stubborn beats Osmer in 21 runs of 24, not 10.

## Found, not tried

- **Clicks that do nothing** still happen now and then: 3 runs of 120. `NavCore.nodeNear` picks the nearest grid node without asking whether it can be walked to. Seen in round 1 on seed 7 at (72.60, 57.60), towards the last stair with radius 0.4. Fix: take only nodes with `lineClear` from the start, and fall back to today's rule.
- **`test/enemies/osmer.test.ts` fails on main:** "beats him in about a minute and a half" still fights with 50 damage a second, and takes 167 s against 4300 health. It needs a figure nearer 90, not a weaker Osmer.

## Checked and fine

- No hit over 10% of health came without a shape on the floor half a second ahead: 0 of 1826.
- No skill goes unused in any run, except Chrism in 3 of the good player's. The average player opens Censer at about 0:40, Snuff 1:31, Vigil 2:47, Dawnfall 4:13.
- No level of 500 has a goal that can't be reached or one of the dead inside a wall.
- Burning does what the data says, on either side (`test/bot/fire.test.ts`).
- The bag still overflows now and then: 4 average runs of 40, 7 good ones. It was 15 and 32.

## What round 1 changed

| Average player | Round 1, `14e4927` | Round 2, `cd427dd` |
| --- | --- | --- |
| Whole run | 6:32 | 7:51 |
| Halls in order | 1:31, 1:18, 1:22 | 1:37, 1:35, 1:35 |
| Osmer | 0:54 | 1:25 |
| Deaths in a run | 0.0 | 0.2 |
| Things dropped | 17 | 15 |

## Running it

```
node test/bot/run.ts                                60 seeds x 3 players, and 500 levels checked without playing (about 2 minutes)
node test/bot/run.ts --seeds 24 --levels 0 --brief  one line for each player (about 45 seconds)
node test/bot/run.ts --set enemies.OSMER_STATS.hp=4200,skills.PLAYER.hp=130   try numbers without editing anything
node test/bot/run.ts --lamp 0.5 --arena-lamp 0.1     lamps that give back this share of health, which the game doesn't do yet
node test/bot/run.ts --who stubborn                 can somebody who never dodges win?
node test/bot/try.ts 17 good                        one run, with what the player was doing
node --test test/bot/*.test.ts                      tests of the test player and of fire
```

No packages are needed, only Node 22. `--set` can't change numbers that other tables copy when they load: SHOTS, PATCHES, and the contact and total times. `--standin` plays a pretend level that exists to test the test player: its numbers mean nothing for the game.

## The players

They only write `g.input` and call `g.commands`. They act on what a person could see: on the screen, in a straight line, and lit by the lantern, a flame or a light in the room. They react late, aim a little off, and sometimes miss a shape on the floor.

| | careless | average | good |
| --- | --- | --- | --- |
| Reaction | 0.55 s | 0.36 s | 0.24 s |
| Notices a shape on the floor | 45% | 78% | 97% |
| Pointer error (largest) | 1.1 m | 0.6 m | 0.3 m |
| Drinks Chrism under | 25% health | 40% | 50% |
| Uses a skill when it fits | 35% | 65% | 95% |
| Keeps Flame back | no | 12 | 22 |

**These figures are guesses about people, not measurements of anybody.** Trust comparisons (this seed against that one, before a change against after) more than any single number. They also know the way: a person will get lost, so real runs will be longer than measured ones. A fourth one, **stubborn**, is a yardstick and not a person: it plays carelessly and never gets out of the way of anything. A fight it wins asks nothing of anybody.

## What is checked

| Promise in DESIGN.md | Measured as | Kept when |
| --- | --- | --- |
| About 10 minutes | whole run, average player | middle run 9:00 to 11:30 |
| 1, 2, 2, 2.5, 0.5 and 2 minutes by place | time in each place | within a third |
| Osmer takes about 90 seconds | the attempt that won, average player | middle run 1:15 to 1:50 |
| The dead alone are harmless, together a wall | deaths by place and killer | no deaths on the stair; careless dies, average rarely before the Row of Names |
| Low Flame means a small circle | share of time under a quarter Flame, and full | both happen: 10 to 35% under a quarter, under 25% full |
| Every skill matters | casts a minute, runs that never use it | no skill unused in more than 10% of average runs |
| About 14 items, at least 2 cherished | drops by rarity | 11 to 17, and 2 cherished in every run |
| Big hits are shown 0.5 s ahead | hits over 10% of health with no shape on the floor | none |
| 60 on screen in the Row of Names | most on screen at once, when that hall comes last | 55 or more |
| Every seed can be finished | walk to every goal with gates shut and open; runs that stop | none fail |

## What it can't see

- Feel: weight, sound, hit-stop, whether a hit reads.
- Getting lost, reading, stopping to look at something, or losing interest.
- Players who learn during a run, or do something clever.
- Paths come at once here, and a frame or two later in the browser.
- Frame rate. This runs without drawing anything.
