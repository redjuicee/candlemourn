# Economy: what the Late House costs and gives

Numbers are in `src/game/data/home.ts` and `src/game/data/items.ts`, prices in `src/game/keepsakes.ts`. Played by the test player on the real game (real shelves, commands, bundle and saves): three kinds of player, 6 seeds each, 5 nights in a row, all 90 nights finished. A simulated player can't tell whether shopping or losing things feels good. **(guess)** marks what was not played.

**In short:** a night pays about 950 pennies on the first and 1,200 by the fifth, whoever plays. That buys a few things at first, and later strengthening. Osmer holds at 1:15 to 1:46 on every night. Nights take 6:10 to 8:08.

## The numbers

| What | Number |
|---|---|
| Pennies from the dead | Tallowed 2, Wickhound 3, Chandler 4, Tollman 20 |
| Pennies from a chest, from Osmer | 25, 150 |
| She sells for, she buys for | score x 0.5, score x 5 |
| Shelves | 8 kept things, one for each place, new after each lamp and each night, never below the level the night before ended with. Nothing cherished |
| Hoods, gloves, boots, brooches | half the numbers, half the price, half the cost at the pot |
| Strengthen | +8% of its first numbers a step, 5 steps: 90, 144, 230, 369, 590 (all five 1,423) |
| Change one line | 120, and 60 more each time on the same thing (guess) |
| Cupboard | 32 places, free (guess) |
| Osmer on the first night | 5160 health |
| Each night after the first: the dead | +20% health, +10% damage |
| Each night after the first: Osmer | +13% health, +10% damage |
| Each night after the first: things found and sold | +1 item level |
| Last night that still gets harder | the 8th (guess, played only to the 5th) |

Shares add up from the first night, they don't multiply: night 5 is +80% health for the dead.

## What it does over five nights

Middle run of 6, so a boss time can be 10 seconds off either way. "Pennies" is found plus sold. The walk to the door and the time spent in the house are not in the run.

| Player | Night | Run | Osmer | Deaths a run | Pennies | Steps on what she wears | Damage |
|---|---|---|---|---|---|---|---|
| careless | 1 / 3 / 5 | 7:54 / 6:36 / 6:45 | 1:19 / 1:16 / 1:15 | 1.2 / 0 / 0.2 | 961 / 1082 / 1178 | 2 / 11 / 17 | 1.91 / 2.20 / 2.29 |
| average | 1 / 3 / 5 | 7:06 / 6:44 / 6:49 | 1:27 / 1:25 / 1:18 | 0 / 0 / 0 | 946 / 1114 / 1220 | 2 / 12 / 22 | 1.86 / 2.25 / 2.53 |
| good | 1 / 3 / 5 | 8:08 / 6:10 / 6:27 | 1:46 / 1:23 / 1:24 | 0 / 0 / 0 | 1010 / 1204 / 1273 | 1 / 13 / 17 | 2.02 / 2.39 / 2.50 |

- **Runs are meant to take 6:30 to 9:00.** Four of the fifteen fall short, by 3 to 20 seconds: the good player on nights 3, 4 and 5, the average one on night 4. More health for the dead would close it (+24% a night, guess).
- **The first numbers were too weak.** At +12% for the dead and +10% for Osmer (8 seeds) later nights fell to 5:53 and the careless player's Osmer to 1:11. Eight places to wear and full gear from the first stair are why.
- All eight places are full by the time she meets Osmer on the first night. Eight things did not double her: damage 1.9 to 2.0 on the first night, 2.3 to 2.5 on the fifth.
- Deaths are rare after the first night. If later nights should bite, raise damage and not health (guess).
- All 40 steps are not bought within five nights (17 to 22 by the fifth).

## Dying

Loose things fall where she dies, in one bundle. She can fetch it until she dies again, then it is gone. Worn and stashed things and pennies are safe.

- **It is mild.** The careless player drops 1 or 2 things on the first night and has them back in about 15 seconds. Nobody lost anything for good in either run of the test.
- **Harsher, if wanted:** `DEATH` in `data/home.ts` can take a share of the pennies, or drop what she wears.
- If she dies in the Keeping, they lie at the top of the stair, outside the door, which shuts behind her.

## What this rests on

- Her level and Flame start over each night. What she wears, its steps, the cupboard and the pennies stay.
- She goes home at the start of a night and once after each lamp, sells everything she won't wear, buys what is at least 15% better, and spends the rest on the cheapest step. Someone who saves up, changes lines or never goes home was not played.

Again after changes: `node test/bot/economy.ts --seeds 6` (a few minutes on four free cores; stopped early, it prints what it has). Try others with `--set NIGHT.hp=0.24,TRADE.buy=6`.

## Seen on the way

A Tollman (radius 0.85) can stand still for good in the 1 m gap between two biers in the Row of Names: level seed 1100, near 10, 103. He is hunting, but can't pass. She can still reach him, so the night isn't blocked.
