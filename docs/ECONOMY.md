# Economy: home, merchants, strengthening, stash

First numbers for the home that opens from the first lit lamp. Played by the test player on the round 3 fights (branch `r3-combat`): three kinds of player, 12 seeds each, 5 nights in a row, all 180 runs finished. A simulated player can't tell whether shopping or losing things feels good. **(guess)** marks what was not played.

**In short:** a run pays about 1,050 pennies whoever plays. That buys two things or two to four strengthening steps. Without a counterweight, Osmer falls in about a minute by the fifth night. With the night rule below he holds at 1:16 to 1:45.

## Starting numbers

| What | Number |
|---|---|
| Pennies from the dead | Tallowed 2, Wickhound 3, Chandler 4, Tollman 20 |
| Pennies from a chest, from Osmer | 25, 150 |
| Merchant buys from her | score x 0.5 (plain 8, kept 18, cherished 30 on the first night) |
| Merchant sells to her | score x 5 (a kept thing about 175) |
| Shelf | 1 kept thing for each slot, at the level things are found at now; new after each lamp |
| Cherished things on the shelf | none, they are only found (guess) |
| Strengthen a thing | +8% of its first numbers a step, 5 steps at most |
| Cost of a step | 90, 144, 230, 369, 590 (all five 1,423) |
| Change one line of a thing | 120, and 60 more each time on the same thing (guess) |
| Stash | 24 places, free (guess) |
| Osmer's health, once home is in | 4300 -> 5160 |
| Each night after the first: the dead | +12% health, +10% damage |
| Each night after the first: Osmer | +10% health, +10% damage |
| Each night after the first: things found and sold | +1 item level, past the present limit of 8 |
| Last night that still gets harder | the 8th (guess, played only to the 5th) |

Shares add up from the first night, they don't multiply: night 5 is +48% health for the dead.

## What it does over five nights

Middle run of 12, so a boss time can be 10 seconds off either way. "Pennies" is found plus sold.

| Player | Night | Run | Osmer | Deaths a run | Pennies | Steps on what she wears |
|---|---|---|---|---|---|---|
| careless | 1 / 3 / 5 | 7:45 / 6:38 / 6:47 | 1:31 / 1:19 / 1:16 | 1.8 / 0.8 / 0.7 | 990 / 1080 / 1180 | 2 / 9 / 12 |
| average | 1 / 3 / 5 | 7:36 / 6:31 / 6:55 | 1:29 / 1:17 / 1:23 | 0.3 / 0.1 / 0 | 1030 / 1160 / 1300 | 3 / 8 / 13 |
| good | 1 / 3 / 5 | 7:43 / 6:47 / 6:30 | 1:45 / 1:29 / 1:33 | 0 / 0 / 0 | 1070 / 1210 / 1330 | 3 / 10 / 12 |

- Skill hardly changes the money, because everyone puts out nearly the same number of the dead.
- **Osmer needs the extra health on the first night too.** Shopping during the run cuts him from 1:33 to 1:13 (careless), 1:25 to 1:18 (average) and 1:36 to 1:22 (good) at today's 4300 (24 runs each).
- **Found things must get better each night.** With the limit at 8, almost nothing found after the second night beats what she wears.
- Runs still get about a minute shorter by the fifth night. She should feel stronger, so I left that. For even length, try +16% health for the dead (guess).
- All 20 steps are bought by about the eighth night (guess, from 12 or 13 by the fifth). After that, changing lines is the only thing to spend on.

## Dying

Loose things fall where she dies. She can fetch them until she dies again, then they are gone. Worn and stashed things and pennies are safe.

- **It is mild.** The careless player drops 1 to 3 things a run, a cherished one in every third run, and gets them all back in 10 to 25 seconds. The average player rarely drops anything.
- If she never goes back for them on purpose she loses under one thing a run, about 1% of her money. The sting is only the odd cherished thing.
- **Harsher, if wanted:** a tenth of her carried pennies fall with them (guess).
- **If she dies in the Keeping, drop them at the top of the stair, outside the door.** The door seals behind her. Played this way.

## What this rests on

- Her level and Flame start over each night. What she wears, its steps, the stash and pennies stay. If her level stays too, these numbers are wrong.
- She goes home once after each lamp and sells everything she won't wear. Someone who saves up or never goes home was not played.
- Her bag is sold after every lamp, which is why so little is loose. Without a home she would drop about 6 things a run (careless).
- "Pennies" and "night" are only suggested words.

Again after changes, once `r3-combat` is merged: `node test/bot/economy.ts --seeds 10 --who average` (40 s). Try others with `--set buy=6,night.osmerHp=0.12`.

## Seen on the way

A Tollman (radius 0.85) can stand still for good in the 1 m gap between two biers in the Row of Names: level seed 1100, near 10, 103. He is hunting, but can't pass. She can still reach him, so the night isn't blocked.
