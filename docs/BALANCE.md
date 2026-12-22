# Balance

How the test player works, what it is asked to check, and what it has found. **A simulated player can't tell whether a fight feels good.** It can say how long things take, where people die, what runs out and what nobody uses. Whether twenty Tallowed are fun needs a person with a mouse.

## State

**Measured on the real game, 22 December 2026:** every system is the game's own (`test/bot/rig.ts` plays `src/game/systems.ts` on generated levels with the real navigation and the models' clip lengths). 90 runs of 90 were finished, and 500 levels had no fault. The pretend level (`--standin`) now only tests the test player itself.

**The table** (seeds 1 to 30, each kind of player). Middle run, fastest and slowest tenth in brackets. The players know the way, so a person will take longer: 8:40 here is meant to be about 10 minutes at a first visit.

| | Promised | careless | average | good |
| --- | --- | --- | --- | --- |
| Runs |  | 30 | 30 | 30 |
| Finished | 100% | 100% | 100% | 100% |
| Whole run | 10:00 | 7:48 (7:14 to 9:17) | 8:40 (7:36 to 9:54) | 9:13 (8:37 to 10:06) |
| Time in stair | 1:00 | 0:22 (0:17 to 0:34) | 0:25 (0:19 to 0:33) | 0:22 (0:18 to 0:27) |
| Time in well |  | 0:52 (0:44 to 1:12) | 1:05 (0:49 to 1:30) | 1:05 (0:44 to 1:27) |
| Time in pouring | 2:00 | 1:21 (1:04 to 1:37) | 1:28 (1:11 to 1:44) | 1:35 (1:21 to 2:01) |
| Time in belfry | 2:00 | 1:40 (1:15 to 2:12) | 1:42 (1:18 to 2:00) | 1:41 (1:21 to 2:16) |
| Time in names | 2:30 | 2:01 (1:34 to 2:29) | 2:17 (1:38 to 3:01) | 2:18 (1:52 to 2:58) |
| Time in ninth | 0:30 | 0:08 (0:05 to 0:14) | 0:11 (0:08 to 0:14) | 0:07 (0:05 to 0:08) |
| Time in keeping | 2:00 | 1:21 (1:11 to 2:21) | 1:23 (1:08 to 1:49) | 1:57 (1:38 to 2:31) |
| Share of the run spent fighting |  | 75% | 76% | 81% |
| Osmer, the attempt that won | 1:30 | 1:12 (1:05 to 1:17) | 1:11 (1:01 to 1:30) | 1:51 (1:32 to 2:26) |
| Osmer phase 1 |  | 0:20 (0:17 to 0:23) | 0:20 (0:16 to 0:26) | 0:31 (0:23 to 0:54) |
| Osmer phase 2 |  | 0:32 (0:28 to 0:35) | 0:33 (0:25 to 0:49) | 0:53 (0:32 to 1:26) |
| Osmer phase 3 |  | 0:18 (0:16 to 0:20) | 0:19 (0:16 to 0:24) | 0:24 (0:21 to 0:32) |
| Tries at Osmer |  | 1.4 | 1.1 | 1.0 |
| Level on meeting Osmer |  | 6.0 (5.0 to 6.0) | 6.0 (5.0 to 6.0) | 6.0 (5.0 to 6.0) |
| Deaths in a run |  | 2.3 | 0.5 | 0.0 |
| Runs without a death |  | 0% | 53% | 100% |
| Where they die |  | names 43%, belfry 23%, keeping 17% | names 47%, keeping 27%, well 13% | none |
| What kills them |  | tollman 32%, chandler (burn) 17%, osmer 17% | chandler (burn) 27%, chandler 27%, osmer 27% | none |
| Damage taken from |  | chandler 22%, osmer 21%, tollman 21% | tollman 29%, chandler 23%, osmer 16% | tollman 32%, chandler 20%, osmer 15% |
| Damage taken a second |  | 4.19 | 2.37 | 1.52 |
| Worst second, share of health |  | 43% | 38% | 32% |
| Big hits with no warning | 0 | 0 of 789 | 0 of 435 | 0 of 264 |
| Flame, average |  | 57% | 33% | 34% |
| Time under a quarter Flame |  | 15% | 37% | 13% |
| Time with Flame full |  | 11% | 1% | 0% |
| Chrism drunk |  | 13.3 | 8.1 | 5.7 |
| Things dropped | about 14 | 15.0 (11.0 to 17.0) | 17.0 (15.0 to 19.0) | 17.0 (16.8 to 19.0) |
| Runs with 2 or more cherished | 100% | 100% | 100% | 100% |
| Dead finished |  | 226.5 (214.8 to 244.0) | 227.0 (213.6 to 241.0) | 232.5 (214.9 to 241.1) |
| Most on screen at once | 60 in names | 46.0 (34.0 to 60.0) | 42.0 (34.0 to 50.1) | 43.5 (33.9 to 53.3) |
| Died after Osmer had lost | 0% | 0% | 0% | 0% |
| Times stuck on something | 0 | 0.0 | 0.2 | 0.1 |

| Skill: casts a minute, share of runs that never use it, opened at | careless | average | good |
| --- | --- | --- | --- |
| Reap | 44.2, 0%, 0:00 | 29.2, 0%, 0:00 | 23.8, 0%, 0:00 |
| Lance | 9.2, 0%, 0:00 | 15.0, 0%, 0:00 | 12.4, 0%, 0:00 |
| Censer | 1.6, 0%, 0:39 | 1.6, 0%, 0:43 | 1.0, 0%, 0:43 |
| Vigil | 1.3, 0%, 2:59 | 0.8, 0%, 3:12 | 0.5, 0%, 3:25 |
| Snuff | 3.5, 0%, 1:31 | 4.4, 0%, 1:40 | 5.7, 0%, 1:49 |
| Dawnfall | 0.7, 0%, 4:25 | 0.5, 0%, 4:46 | 0.5, 0%, 4:57 |
| Wickstep | 5.4, 0%, 0:00 | 9.5, 0%, 0:00 | 12.1, 0%, 0:00 |
| Chrism | 1.7, 0%, 0:00 | 1.0, 0%, 0:00 | 0.7, 0%, 0:00 |

After this table two chance drops were taken out (`DROPS.most` 11 to 9), so a run gives about 15 things and not 17.

| Fights with the real dead (`node test/combat/tune.ts real`), 3 s of it walking up | Seconds | Health lost |
| --- | --- | --- |
| Level 1, three Tallowed | 6.6 | 18 |
| Level 2, five | 9.4 | 31 |
| Level 2, twenty | 18.3 | 95 |
| Level 4, six | 8.9 | 28 |
| Level 5, twenty, with Dawnfall | 8.3 | 33 |
| Level 5, forty | 13.5 | 44 |

Twenty at level 2 is still under the 25 to 35 s once asked for. Getting there by health alone would make five of them take 14 s, which is worse, so it was left.

## Running it

```
node test/bot/run.ts                      60 seeds x 3 players, and 500 levels checked without playing
node test/bot/run.ts --seeds 200 --who average --out runs.json
node test/bot/try.ts 17 good              one run, with what the player was doing, for looking at a seed
node --test test/bot/*.test.ts            tests of the test player itself
```

No packages are needed, only Node 22. `--jobs 2` leaves processors for others. With `--standin` the first line of the output names every pretend part, and the table is not evidence about the game.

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

**These figures are guesses about people, not measurements of anybody.** Trust comparisons (this seed against that one, before a change against after) more than any single number. They also know the way: a person will get lost, so real runs will be longer than measured ones.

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
| 60 on screen in the Row of Names | most on screen at once, and where | 50 or more, there |
| Every seed can be finished | walk to every goal with gates shut and open; runs that stop | none fail |

## Before any run: what the design's own numbers say

Arithmetic on DESIGN.md and the clip lengths in ART.md, not measurements. Each is worth settling while the data files are being written, and each is checked again by the runs.

1. **Flame may never run low in a crowd.** Reap gives +4 per enemy hit, and its chain takes 0.45 + 0.45 + 0.65 = 1.55 s. On one enemy that is 12 Flame a chain, 7.7 a second. On four enemies it is 48 a chain, half the lantern in a second and a half, enough for four Lances. Then the shared idea of the design (spend everything and go blind) only happens in small fights. *Suggest:* +4 for the first enemy a swing hits and +1 for each other, at most +8 a swing. Four enemies then give 21 a chain.
2. **At least 2 cherished needs a guarantee, not a chance.** With 14 drops and a 1 in 7 chance each (2 expected), 38% of runs get fewer than 2. *Suggest:* keep a small random chance and make two of the three lamps' first kept drops cherished, or put one in a chest and one on a Tollman.
3. **Half a second is not enough to walk out of a shape.** An average reaction of 0.36 s leaves 0.14 s, about 0.7 m at 5 m/s. So a 0.5 s shape wider than that can only be answered with Wickstep, and there are 2 charges. *Suggest:* 0.5 s for small lunges only, and at least 0.36 s + radius / walking speed for anything a player is meant to walk out of: 0.9 s for a 2.6 m slam.
4. **The time table has no room for the Cloister Well.** The minutes add up to 10 with nothing for the hub, which is crossed four times, or for walking back out of a 26 m hall. At 5 m/s that is about 40 seconds. *Suggest:* count it, and take it from the halls.
5. **Dawnfall opens at level 5.** For it to be used in the big fight, level 5 has to come before the third hall, whichever hall that is, so about minute 5. If it comes at Osmer's door, most runs will use it once or twice.

## Changed because of measurements

| What | Was | Is | Why |
| --- | --- | --- | --- |
| Flame from blows and the finished (`FLAME.gulp`, `neck`, `spill`) | no limit | 18 at once, 7 a second, a fifth of the rest | Twelve in reach gave 18 a second, two gave 9 |
| Tallowed health, thin and broad | 34, 54 | 38, 57 | Level 1: one chain still finishes a thin one, five swings a broad one |
| Wickhound, Chandler health | 40, 46 | 46, 54 | |
| Health per level (`SCALING.hp`) | +20% | +25% | The Mourner outgrew them: runs took 7:19 |
| Osmer's health | 2400 | 3400 | He lasted 59 s |
| Lance after each body, Censer beyond four bodies | whole | 82%, half | They did most of the killing in packs |
| Two promised cherished keepsakes | any | always one that changes a skill | Five of the twelve do not |
| Experience | two tables | `xpAt` in `data/enemies.ts` | |
| Ember, the glow that comes back by itself, up to | 24 | 30 | Walking between fights was spent under a quarter Flame |
| Holding the button and dragging away from an enemy | kept fighting it | walks after 0.15 s | The test player stood 40 s at Osmer's feet trying to reach a lamp |
| A Tollman between two benches | stuck for good | draws in to 0.5 m until through | One run in 24 stopped there |

**Slightly outside the promise:** the average player spends 37% of the time under a quarter Flame (asked: 10 to 35%). The good one 13%, the careless one 15%.

## What it can't see

- Feel: weight, sound, hit-stop, whether a hit reads.
- Getting lost, reading, stopping to look at something, or losing interest.
- Players who learn during a run, or do something clever.
- Path answers come at once here and a frame or so later in the browser.
- Frame rate. This runs without drawing anything.
