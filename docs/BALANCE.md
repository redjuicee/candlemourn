# Balance

What the test player found, which numbers to change, and how to run it again. **A simulated player can't tell whether a fight feels good.** It can say how long things take, where people die, what runs out and what nobody uses. Whether twenty Tallowed are fun needs a person with a mouse.

Measured on main at `14e4927`, with every real system and level: 40 seeds for each kind of player, and 500 levels checked without playing. The suggested set was then tried on 30 other seeds.

## In short

- **Every run can be finished.** 160 of 160 runs, and no level of 500 has a goal that can't be reached or one of the dead inside a wall.
- **It is too short.** 6:32 to Osmer's end for the average player, not 10:00. The test player never gets lost, so aim for about 8 minutes here to give people about 10. That allowance is a judgement, not a measurement.
- **Osmer is too weak.** 0:54, not 1:30. The stubborn player, who never dodges, beat him in 40 runs of 40, 38 of them at the first try.
- **The halls don't build up.** The first takes longest (1:31), then 1:18 and 1:22: the Mourner grows faster than the dead do.
- Flame, skills, warnings and cherished things do what the design promises.

**Round three, 22 December 2026.** Lamps now heal, 85 instead of 61 get up in the Row of Names, damage grows by 18% a level instead of 10%, and a Chrism gives back 38% instead of 45%. Middle run of 12 seeds, careless, average, good: whole run 8:14, 7:55, 7:21; Osmer 1:23, 1:25, 1:23; deaths 2.7, 0.2, 0.0; most on screen 59, 55, 58 whatever the order of the halls (53 to 64 with the Row of Names last). Over 40 other seeds, with a Chrism at 36%, the average player died 0.28 times a run. Items 5 and 6 below are done.

## Change these, in this order

Each line was tried by itself on 20 to 24 seeds, average player. "Together" is all of 1 to 4.

| | Number | Now | Make it | What it does |
| --- | --- | --- | --- | --- |
| 1 | `enemies.ts` `OSMER_STATS.hp` | 2400 | **4200** | Osmer 0:54 to about 1:20 (measured 1:16 at 4000, 1:24 at 4600). With all changes, stubborn wins at the first try in 14 runs of 40, not 38. |
| 2 | `enemies.ts` `SCALING.hp` | 0.2 | **0.5** | Halls in order 1:39, 1:18, 1:23 become 1:39, 1:28, 1:34 (tried with 1). |
| 3 | `enemies.ts` `ENEMIES[1..5].hp` | 34, 54, 40, 46, 260 | **39, 62, 46, 53, 300** | On top of 1 and 2, the run goes from 7:21 to 8:09. |
| 4 | `items.ts` `DROPS.most` | 11 | **8** | 17 things a run become 14, as promised, still with 2 cherished in every run. The bag (12) no longer overflows: average 15 runs of 40 to 0 of 30, good 32 of 40 to 2 of 30. |

### Before and after

Middle run of 40 seeds, changes 1 to 3.

| | Promised | careless | average | good |
| --- | --- | --- | --- | --- |
| Whole run | 10:00 | 6:44 to 8:06 | 6:32 to 8:01 | 6:29 to 8:13 |
| Pouring Hall | 2:00 | 1:07 to 1:20 | 1:12 to 1:18 | 1:13 to 1:22 |
| Dumb Belfry | 2:00 | 1:24 to 1:38 | 1:20 to 1:37 | 1:23 to 1:35 |
| Row of Names | 2:30 | 1:46 to 2:07 | 1:41 to 2:07 | 1:40 to 2:07 |
| First, second, third hall | | 1:46, 1:25, 1:11 to 2:01, 1:35, 1:23 | 1:31, 1:18, 1:22 to 1:42, 1:38, 1:38 | 1:24, 1:25, 1:27 to 1:36, 1:45, 1:35 |
| Osmer | 1:30 | 0:56 to 1:22 | 0:54 to 1:22 | 0:56 to 1:36 |
| Deaths in a run | | 1.4 to 2.3 | 0.0 to 0.2 | 0.0 to 0.0 |
| Runs without a death | | 5% to 0% | 98% to 80% | 100% to 100% |
| Chrism drunk | | 10.9 to 14.3 | 4.1 to 6.9 | 0.7 to 2.4 |
| Flame, average | | 63% to 65% | 39% to 37% | 36% to 36% |
| Time under a quarter Flame | | 14% to 13% | 33% to 35% | 20% to 20% |

Stubborn: 40 of 40 runs finished before. After, 24 of 40 within the 40-minute limit, with 13.8 deaths a run, most of them to Osmer. The careless player still finishes every run and beats Osmer in 1.1 tries.

On 30 seeds not used for choosing, with 4 as well: average 7:53, Osmer 1:25, 0.2 deaths, 14 things. Good 8:06, Osmer 1:45.

## Found, not tried

5. **The big fight is under 60.** With the Row of Names last, the most on screen is 48 for the average player (tenth to tenth 44 to 53), and 59 is the most any player saw. When it comes first, about 34. More health doesn't change it (46). It needs about a quarter more bodies in that hall's packs in `world/gen.ts`. Check the frame rate after.
6. **A spot in the Cloister Well where long clicks do nothing.** Seed 7, at (72.60, 57.60), asking for a path to the last stair with radius 0.4: the answer is one point, (73.0, 57.5), and she stands still. `NavCore.nodeNear` picks the nearest grid node without asking whether it can be walked to, and that one is cut off. Fix: take only nodes with `lineClear` from the start, and fall back to today's rule. It came up in 3 runs of 120, always by the words on the wall, and a click elsewhere frees her.
7. **What kills careless players** is the Tollman (32%) and the Chandler (33%, two thirds of it from standing in burning wax). Neither needs a change yet.
8. **The Mourner has more Chrism than she needs.** Average drinks 4, good fewer than 1, of about 13. After the changes 7 and 2. Leave it until people have played.

## Checked and fine

- Burning: the floor of 1 damage a tick is gone on main. 5 a second for 4 seconds takes about 20, a 9 a second patch takes 30 to 42 in 4 seconds, on either side (`test/bot/fire.test.ts`).
- No hit over 10% of health came without a shape on the floor half a second ahead: 0 of 1242 for the three players.
- No skill goes unused in any run of the three players, except Chrism, which the good one leaves alone in about half. Censer opens at about 0:38, Snuff 1:28, Vigil 2:36, Dawnfall 3:42. The rarest is Dawnfall, 0.6 casts a minute.
- Low Flame happens: a third of the average run is under a quarter. Careless spends 19% of the run with it full.
- At least 2 cherished in every run.
- Nobody dies once Osmer has lost.

## Running it

```
node test/bot/run.ts                                60 seeds x 3 players, and 500 levels checked without playing (about 2 minutes)
node test/bot/run.ts --seeds 24 --levels 0 --brief  one line for each player (about 45 seconds)
node test/bot/run.ts --set enemies.OSMER_STATS.hp=4200,skills.PLAYER.hp=130   try numbers without editing anything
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
