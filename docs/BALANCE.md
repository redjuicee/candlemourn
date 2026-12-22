# Balance

How the test player works, what it is asked to check, and what it has found. **A simulated player can't tell whether a fight feels good.** It can say how long things take, where people die, what runs out and what nobody uses. Whether twenty Tallowed are fun needs a person with a mouse.

## State

**No measurement of the real game yet.** The world, combat and enemies branches had not been pushed when this was written. The player and the measuring are finished and tested in a pretend level (`test/bot/standin.ts`). Its numbers mean nothing for the real game and are not repeated here.

## Running it

```
node test/bot/run.ts                      60 seeds x 3 players, and 500 levels checked without playing
node test/bot/run.ts --seeds 200 --who average --out runs.json
node test/bot/try.ts 17 good              one run, with what the player was doing, for looking at a seed
node --test test/bot/*.test.ts            tests of the test player itself
```

No packages are needed, only Node 22. `rig.ts` picks up the real `playerSystem`, `enemySystem`, `bossSystem`, `combatSystem`, `statusSystem`, `movementSystem`, `lootSystem`, `levelSystem`, `corpseSystem` and `world/gen.ts` `generate` by export name, and uses the pretend version of any that is missing. The first line of the output names every pretend part. A table with pretend parts is not evidence about those parts.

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

## Suggested changes from measurements

None yet. This section will hold: the number, where it lives, what it is, what to make it, and the measurement behind it.

## What it can't see

- Feel: weight, sound, hit-stop, whether a hit reads.
- Getting lost, reading, stopping to look at something, or losing interest.
- Players who learn during a run, or do something clever.
- Paths come from `test/bot/field.ts` unless the world branch exports a `Nav` that runs without a worker, so walking differs slightly from the browser.
- Frame rate. This runs without drawing anything.
