# Economy: what the Late House costs and gives

Numbers are in `src/game/data/home.ts` and `src/game/data/items.ts`, prices in `src/game/keepsakes.ts`. Played on main at `6ae2b04` by the test player, through the real doors, shelves, pot, bundle and saves: careless, average and good, 10 to 12 seeds each, 8 nights in a row. Every night finished. A simulated player can't tell whether shopping or losing things feels good. **(guess)** marks what was not played.

## Change one thing

**The dead must hit harder on later nights.** `NIGHT` in `data/home.ts`: `damage` 0.1 to **0.3**, `osmerDamage` 0.1 to **0.2**. Everything else can stay.

Eight places to wear give her +40 to 70% health and 29 to 39% armour by the eighth night. At +10% damage a night nobody can hurt her any more: the careless player dies 1.3 times on the first night, 0.4 on the second and hardly ever after that.

| Deaths a night, careless | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|
| Now, +10% | 1.3 | 0.4 | 0 | 0 | 0 | 0 | 0.2 | 0 |
| +25% | 1.3 | 0 | 0.3 | 0.5 | 0.6 | 0.4 | 1.1 | 0.7 |
| **+30%** | **1.4** | **0.3** | **0.8** | **1.3** | **2.2** | **0.8** | **1.1** | **0.6** |

- **It stays fair at +30%.** The average player dies in 3 nights of 96, the good one in none. The most health anybody average loses within a second is 47% on the fifth night, against 42% on the first. No hit over 10% came without its shape on the floor first.
- One night is 10 to 12 runs, so a single figure can be half a death off. Read the row, not the cell.

## What a night pays and what it buys

| | Night 1 | Night 3 | Night 5 | Night 8 |
|---|---|---|---|---|
| Found, average player | 865 | 857 | 857 | 852 |
| From selling | 78 | 264 | 348 | 402 |
| Spent on things | 610 | 347 | 352 | 176 |
| Spent on strengthening | 131 | 737 | 883 | 1069 |
| Steps on what she wears, of 40 | 2 | 13 | 19 | 27 |
| Damage | 1.82 | 2.22 | 2.38 | 2.70 |
| Health | 275 | 319 | 395 | 423 |
| Armour | 11% | 11% | 20% | 29% |

- Careless and good earn within about 110 pennies of this on every night. Skill hardly changes the money.
- **Prices are right.** Things to buy matter first, the pot later, and there is still something to spend on at the eighth night.
- **Spending is worth it.** On the fifth night, average player, 10 seeds each:

| | Whole night | Osmer | Damage | Health |
|---|---|---|---|---|
| Spends nothing | 8:16 | 1:39 | 2.00 | 308 |
| Only strengthens | 7:24 | 1:32 | 2.01 | 352 |
| Only buys | 6:50 | 1:24 | 2.25 | 377 |
| Both | 6:56 | 1:21 | 2.38 | 395 |

- **Eight places don't make her too strong for Osmer.** He takes 1:15 to 1:50 on nearly every night with the change above:

| With +30% and +20% | Night 1 | Night 3 | Night 5 | Night 8 |
|---|---|---|---|---|
| Whole night: careless, average, good | 7:47, 7:31, 8:03 | 7:06, 6:54, 7:14 | 7:10, 6:41, 6:37 | 6:18, 6:30, 6:47 |
| Osmer: careless, average, good | 1:28, 1:23, 1:51 | 1:19, 1:21, 1:45 | 1:20, 1:16, 1:26 | 1:09, 1:15, 1:23 |

Nights get about a minute shorter. She should feel stronger, so I left that.

## Going home

**Going home at every lamp does not make the level too easy.** First night, 24 seeds each:

| | Never | After each lamp | Also whenever hurt or out of Chrism |
|---|---|---|---|
| Deaths, careless | 2.2 | 1.3 | 1.3 |
| Deaths, average | 0.2 | 0.1 | 0.1 |
| Osmer, careless and average | 1:41, 1:40 | 1:28, 1:23 | 1:27, 1:23 |

Osmer's 5160 health is sized for somebody who shops. Going back again and again for a full flask gains nothing more.

## Dying

- **It is mild, also with harder nights.** She sells after each lamp, so little is loose. The careless player drops 1 to 4 things a night, and has them back 10 to 20 seconds after getting up. At most one thing a night is lost for good, worth about 25 pennies of 1,100.
- Even if she never turns back for them, she loses about one thing a night, worth 10 to 30 pennies.
- The real cost of dying is the way back. **If it should hurt more**, `DEATH.pennies` 0.1 takes a tenth of her purse, 20 to 50 pennies (guess). That is the owner's choice, not a fault.

## Known, and how much it matters

**Cherished things come again.** About 3 are found a night and there are 20. From the fourth night on half of them are old ones, by the seventh three quarters. She can sell them, and later ones have better numbers, so nothing breaks. If it feels dull, let a night prefer what she has never found (guess).

A Tollman (radius 0.85) can stand still for good in the 1 m gap between two biers in the Row of Names: level seed 1100, near 10, 103. She can still reach him.

## What this rests on

- Her level and Flame start over each night. What she wears, its steps, the cupboard and the pennies stay.
- She sells everything she won't wear, buys what is at least 15% better, and spends the rest on the cheapest step. The walk from person to person in the house, changing a line, and saving up were not played.

Again after changes: `node test/bot/economy.ts --seeds 10 --nights 8 --who careless` (50 seconds on four free cores; stopped early, it prints what it has). Try others with `--set NIGHT.damage=0.3,TRADE.buy=6`.
