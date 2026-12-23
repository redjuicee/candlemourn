# Balance

What the test player found, which numbers to change, and how to run it again. **A simulated player can't tell whether a fight feels good.** It can say how long things take, where people die, what runs out and what nobody uses. Whether twenty Tallowed are fun needs a person with a mouse.

## The five classes

Measured on main at `72f83fb`, December 22: six nights in a row with shopping, 8 seeds, careless, average and good, so 144 nights for each class. Averages over the six nights; deaths are a night.

| | Night: careless, average, good | Osmer | Deaths |
| --- | --- | --- | --- |
| Mourner | 6:54, 7:17, 6:44 | 1:20, 1:25, 1:30 | 0.8, 0.0, 0.0 |
| Ringer | 7:19, 7:19, 6:39 | 1:30, 1:15, 1:22 | 0.7, 0.0, 0.0 |
| Sexton | 6:47, 7:19, 7:21 | 1:18, 1:24, 1:36 | 0.4, 0.0, 0.0 |
| Bidder as she was | 8:25, 8:07, 7:55 | 1:07, 1:10, 1:16 | **2.6**, 0.2, 0.1 |
| Bidder with the changes | 8:10, 8:18, 7:59 | 1:11, 1:09, 1:17 | 1.3, 0.0, 0.1 |
| Teller with the changes | 7:44, 7:58, 7:24 | 1:17, 1:22, 1:19 | 1.1, 0.3, 0.1 |

- **The Ringer needs nothing.** She does up to 3.4 times the Mourner's damage to a packed crowd that cannot die, but a crowd that can is gone in 9 to 16 seconds against 9 to 22, and her nights are no shorter and no safer.
- **The Sexton needs nothing either.** Her graves do up to 4 times the Mourner's damage to a throng that cannot die (30 at level 3), and she dies least; her nights and her time with Osmer are the Mourner's.
- **The Bidder was too frail on later nights and too quick with Osmer.** For the careless one deaths climbed to 4.4 on the sixth night, against 0.5. With the changes it is 2.4 on the sixth, still the highest, and Osmer still falls 10 to 20% sooner than to the Mourner.
- **The Teller was weak against groups.** Thirty Tallowed on level 1 took her 43 seconds, the Mourner 17. With the changes 33, and her damage on one body comes down, level 1 to 5, from 1.5 to 1.7 times the Mourner's to 1.3 to 1.5. Over whole nights she was on target before and is now; Osmer takes her about 10 seconds longer.

| Number | Was | Now |
| --- | --- | --- |
| `BIDDER.hp`, `hpPerLevel` | 112, 17 | 130, 20 |
| `GUEST.armor` | 0.1 | 0.35 |
| `KNOCK.harder` | 1.2 | 1.1 |
| `HORSE.damage` | 46 | 36 |
| `BEE.sting`, `stingFor` | 2, 2 | 5, 3 |
| `TELL.damage` | 7, 7, 5.5 | 5, 5, 3.6 |
| `TELL.beside` | 2.6 | 3.2 |
| `CRAPE.dps` | 12 | 9 |

The sting does not add up on one body, so more of it helps against many and hardly against one. The changes are on the branch `class-balance`. All 288 nights with them finish.

`node test/bot/bench.ts [--class ringer] [--level 1,3,5] [--set teller.BEE.sting=4]` measures damage and clearing times in an open room. It says how hard somebody hits, not how a night goes. `economy.ts --set` takes the class tables too, and `KIT.bidder.hp` for health, which a kit copies when it is made.

### The sixth: the Sin-Eater

Measured on `t-eater`, December 23: the first four nights with shopping, 6 seeds for the Eater and 4 for the Mourner beside it, so read a few percent as nothing.

| | Night: careless, average, good | Osmer | Deaths |
| --- | --- | --- | --- |
| Mourner, the same nights | 6:45, 7:16, 6:51 | 1:22, 1:39, 1:35 | 0.4, 0.0, 0.0 |
| Sin-Eater | 6:32, 6:43, 6:16 | 1:21, 1:30, 1:32 | 0.5, 0.0, 0.0 |

- **The night is a little shorter than the Mourner's**: 3% for the careless, 8% for the average, 9% for the good. Osmer the same, 1 to 9%.
- **The bottom is not shown to be lower.** docs/CLASSES.md asks for a higher top and a lower bottom. The good one gains the most, but 12 deaths in 24 careless nights against 6 in 16 are too few to tell apart. In a night the careless one's lowest health was 17 to 26%, the Mourner's 14 to 28%.
- **Three rounds, each lighter than the last.** The second, with 112 health, was about 10% shorter than the Mourner's nights, with 5 deaths in 24 careless nights where there are 12 now.

| Number | First | Second | Now |
| --- | --- | --- | --- |
| `EATER.hp`, `hpPerLevel` | 128, 21 | 112, 17 | 106, 16 |
| `COMMONS.damage` | 9.6, 9.6, 17 | the same | 9.2, 9.2, 16 |
| `SECOND.damage`, `stun` | 13, 0.6 | 9, 0.5 | the same |
| `HEAD.damage`, `back` | 16, 0.9 | 15, 0.8 | 14, 0.65 |
| `TABLE.damagePerFlame`, `each` | 0.62, 6.5 | 0.5, 5 | 0.46, 4.5 |

What a sin is worth and what it costs has not been touched yet: `SINS.harder` (5% more damage for each carried) and `SINS.worse` (3% more taken). If a person finds the bowl too safe, start with `worse`.

## The Mourner alone

Round 3, measured on main at `f692d68`: 40 seeds for each kind of player, stubborn too, and 500 levels checked without playing.

## In short

- **Nothing has to change.** Length, Osmer, Flame and things found are all on target.
- **Lamps that heal don't make it too easy.** Stubborn, who never dodges, beats Osmer at the first try in 7 runs of 40, and at all within 40 minutes in 10. It was 6 and 10 of 24 in round 2.
- **The big fight has nearly doubled**, from 28 to 46 on screen for the average player when the Row of Names comes last. Leave it there until the frame rate is known.
- **Careless players die a little more:** 2.7 a run, was 2.3. That is the harder blows, and close to chance (0.3).

| Middle run | Promised | careless | average | good |
| --- | --- | --- | --- | --- |
| Finished | 100% | 100% | 100% | 100% |
| Whole run | 10:00 | 8:08 | 7:42 | 7:39 |
| Tenth to tenth | | 7:06 to 11:04 | 7:10 to 8:42 | 6:56 to 8:27 |
| First, second, third hall | | 1:53, 1:32, 1:24 | 1:35, 1:31, 1:23 | 1:31, 1:36, 1:32 |
| Osmer | 1:30 | 1:28 | 1:28 | 1:35 |
| Tries at Osmer | | 1.4 | 1.0 | 1.0 |
| Deaths in a run | | 2.7 | 0.2 | 0.0 |
| Runs without a death | | 8% | 83% | 100% |
| Flame, average | | 60% | 37% | 35% |
| Time under a quarter Flame | | 12% | 31% | 14% |
| Chrism drunk | | 15.3 | 5.8 | 1.8 |
| Things dropped | about 15 | 13 | 15 | 15 |
| On screen in the Row of Names, when it comes last: middle, most | 60 | 53, 77 | 46, 57 | 52, 63 |

The test player never gets lost, so 8 minutes here is meant to be about 10 for people. That allowance is a judgement, not a measurement.

Careless players die to the Tollman (40%), the Chandler (20%, most of it from standing in burning wax), Osmer (17%), Wickhounds (12%) and Tallowed (10%). By place: Row of Names 46%, Belfry 24%, the Keeping 17%.

## Health from the lamps

A lamp now fills her health when it catches, and mends 9% a second while she rests beside it with nobody awake near. The lamps in the Keeping give nothing. I had advised half. Tried on 40 seeds each:

| Stubborn | Beats Osmer at the first try | At all in 40 minutes | Deaths in a run |
| --- | --- | --- | --- |
| Lamps give nothing when they catch | 4 of 40 | 8 | 22.2 |
| Half | 6 | 12 | 20.2 |
| **All, as it is now** | **7** | **10** | **21.0** |
| All, and she goes back to rest under 85% | 4 | 5 | 20.6 |

- **The differences are chance.** Osmer decides it: 80% of stubborn's deaths are in the Keeping, and no lamp there heals. **Keep it so:** in round 2, only 10% from each of those four gave stubborn 21 wins of 24.
- **Resting costs time and saves few lives.** Going back to a lamp under 85% makes the careless run 8:40, not 8:08, with 2.5 deaths, not 2.7. The average player goes from 0.17 deaths to 0.03, in 20 seconds more. That is a fair trade for somebody who wants to be safe.

## Look out for

- **A Tollman can get stuck** in the 1 m gap between two biers in the Row of Names: level seed 1100, near 10, 103, seen once while playing for `ECONOMY.md`. He is 1.7 m wide. She can still reach him, so the night isn't blocked.

## Checked and fine

- No hit over 10% of health came without a shape on the floor half a second ahead: 0 in every run.
- No skill goes unused in any run, except Chrism in 8 of the good player's 40. The average player opens Censer at about 0:40, Snuff 1:29, Vigil 2:51, Dawnfall 4:10.
- No level of 500 has a goal that can't be reached or one of the dead inside a wall.
- Burning does what the data says, on either side (`test/bot/fire.test.ts`).
- The bag still overflows now and then: 1 average run of 40, 7 good ones.

## Round by round

| Average player | Round 1, `14e4927` | Round 2, `cd427dd` | Round 3, `f692d68` |
| --- | --- | --- | --- |
| Whole run | 6:32 | 7:51 | 7:42 |
| Halls in order | 1:31, 1:18, 1:22 | 1:37, 1:35, 1:35 | 1:35, 1:31, 1:23 |
| Osmer | 0:54 | 1:25 | 1:28 |
| Deaths in a run | 0.0 | 0.2 | 0.2 |
| Things dropped | 17 | 15 | 15 |
| On screen in the Row of Names, coming last | about 30 | 28 | 46 |

## Running it

```
node test/bot/run.ts                                60 seeds x 3 players, and 500 levels checked without playing (about 2 minutes)
node test/bot/run.ts --seeds 24 --levels 0 --brief  one line for each player (about 45 seconds)
node test/bot/run.ts --set enemies.OSMER_STATS.hp=4200,skills.PLAYER.hp=130   try numbers without editing anything
node test/bot/run.ts --lamp 0.5 --arena-lamp 0.1     lamps that give back this share of health instead of what the game gives
node test/bot/leaf.ts 2027-01-01 20 average        leaves of the almanack (NIGHTS.md, 12), the five taking turns: with nights as heavy as the fifth, the average player goes out 0.8 times in 9.7 minutes and comes to about 800 pennies
node test/bot/run.ts --rest 0.85                     she goes back to a lit lamp when she has less than this
node test/bot/economy.ts                            several nights in a row with a home, see ECONOMY.md
node test/bot/run.ts --who stubborn                 can somebody who never dodges win?
node test/bot/run.ts --class ringer                 who is played: mourner, ringer, sexton, teller or bidder (test/bot/kits.ts)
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

## Kindnesses (docs/NIGHTS.md, 1)

First night, seeds 1 to 4, average and good player, one kindness at random at each lamp against none (`--gifts none`): the night is 1 to 13% shorter (6% on average over the five classes), Osmer 8 to 28% shorter (18% on average). Four seeds are few: differences of a few percent between classes mean nothing.

Each was also tried alone against twenty Tallowed and against one big body that stands still, in the empty room. What came out far ahead was cut: Chestnuts 16 to 12, Small Lights 14 to 10 a second, Somebody at the Window 24 to 18, the dog 11 to 9, Full Circles comes back with three quarters. Soup went from 8 health to 15. That test says nothing about kindnesses for skills its simple player does not use.

## Gifts, notices, the well-remembered and sittings, one by one

Main 2ee98c0, before the Weir and the trade. `tries.ts` plays the same fifth night with one thing changed, against the same seeds unchanged; `economy.ts --sit 16` plays three nights and then on down. Four seeds a sitting, 8 to 16 a night: differences under 5% mean nothing.

- **A sitting.** Choosing the best kindnesses or the worst doesn't change how many candles she lasts, only how long each takes: a good Mourner 78 or 188 minutes for 11 candles, Osmer up to 22 minutes. Health that grows faster than damage makes the end long, not hard. With `SITTING.each` 1.37 health, 1.42 damage, 1.4 boss: average players last 5 to 8.5 candles and 38 to 61 minutes, good ones 10 to 13 and 61 to 102, by class; a boss takes under 4 minutes but for the very last ones.
- **Kindnesses.** Taken once, Small Lights, Two of You and Somebody at the Window shorten a night by 11 to 16% and Osmer by 13 to 19%; the other good ones by 5 to 8%. No pair does more than its two parts. Two Cups gives nothing: a pick now for one more at the next lamp. For a careless player the coat, bread, flask, First One Free and soup cut the times she goes out by half or more.
- **Notices.** Thin Skin makes the night a fifth shorter for anybody who dodges. Back by Midnight has no upper end: started early, three careless nights of twelve never finished. Short of Oil, Unwell Lamps and Big Family cost the average player nothing; Keep Your Voice Down and the dogs cost more than their one candle.
- **The well-remembered.** No blow over 10% of health without half a second's warning. The one who left the stove on costs two to four times the health of any other, and is still rarely the end of anybody.

## The Weir, the trade and the register

Main f1d9eb8, points spent at random, six nights, 8 seeds, all five classes; then sittings after a third night, 4 seeds. `--set PLAY.weir=1` sends her to the Weir from the second night on, `PLAY.board=1` has her take a notice, `PLAY.deeds=0.5` halves what deeds pay.

- **Later nights had gone soft**: at the Weir a careless player went out 0.03 times a night, and Hester lasted 43 to 81 seconds. With `NIGHT` .38 health, .46 damage, .28 and .28 for the bosses, and 7600 health for Hester, both bosses take 60 to 108 seconds, careless players go out up to 0.75 times a night (the Bidder 1.5 on the sixth), others hardly ever, and all 720 nights finish.
- **Fair**: no blow over 10% of health without half a second's warning in about 1,900 nights at the Weir.
- **Sittings** through both places: an average player lasts 6 to 7.5 candles, 45 to 54 minutes; a good one 7 to 13, 44 to 103.
- **Pennies**: deeds bring 59% of what is found on the first night and 25% on the sixth, and everything is strengthened to the end by then. At half pay 41 and 16%, and it takes a night or two longer. A first step at 130 pennies with half pay gives back the pace from before there were deeds.

## The Long Field, and going round three places

Main 40304e5, nights 1 to 8 going abbey, Weir, Field, 8 seeds, all five classes; then sittings after a third night, 4 seeds. `--set PLAY.round=1` goes round the three, `PLAY.field=2` stays at the Field from the third night on. Numbers in `data/fielddead.ts` and `DEEDS` can be tried with `--set`; a class's own health can't (its kit copies it), so change the file for that.

- **All 960 nights finish**, on main and with the numbers below, and no blow over 10% of health comes without half a second's warning.
- **The Field was the mildest place**: a careless player went out 0.09 times a night there, 0.45 at the abbey, 0.23 at the Weir. With its dead hitting 10 to 17% harder and 7 to 9% more health it is 0.44, 0.57 and 0.33.
- **Harvey** stands 77 to 90 seconds and puts out nobody before the later candles of a sitting.
- **Pennies**: the third night found 2,750, 800 of it for having a candle in each place. At 300 for that and 130 for the first step of strengthening, it finds 2,190 and there is still something to strengthen after the eighth night.
- **The Bidder**, played carelessly, goes out 0.90 times a night; with 135 health and 26 a level, 0.63 (32 seeds).
- **Sittings**: an average player lasts 52 to 62 minutes with these numbers (37 to 56 without), a good one 65 to 78.

## Happenings, and a notice from the board in the house

Main a1be052, nights 1 to 9 round the three places, five classes, 4 seeds, 2,160 nights: walking past the happenings, doing them (`--set PLAY.happens=1`), beginning them and walking off (`PLAY.happens=2`), and doing them with a notice taken in the house every night (`PLAY.board=2`). Every night could be finished, no door home stayed shut, and no blow came unannounced. Doing them brings about 170 pennies more a night and takes 15 seconds.

## Pennyweights on the scale

`HEAVY`, `ON_SCALE` and `WEIGHT` in `data/nights.ts` (docs/NIGHTS.md, 10). `node test/bot/scale.ts` lets each class live through ordinary nights first, with nothing on the scale, and then plays one of the nights 4 to 8 again in each place with each number on it, in what she has found by then. Times she goes out in a night, and in how many nights she doesn't:

| Who | On the scale | Out in a night | Nights without | abbey | weir | field | school | mourner | ringer | sexton | teller | bidder | Minutes | Nights |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| good | 0 | **0.08** | 93% | 0.2 | 0.0 | 0.1 | 0.0 | 0.0 | 0.0 | 0.0 | 0.2 | 0.2 | 7.6 | 59 |
| good | 1 | **0.15** | 90% | 0.2 | 0.2 | 0.0 | 0.2 | 0.2 | 0.1 | 0.0 | 0.2 | 0.3 | 8.2 | 60 |
| good | 2 | **0.27** | 78% | 0.3 | 0.0 | 0.3 | 0.5 | 0.2 | 0.2 | 0.0 | 0.7 | 0.3 | 9.2 | 60 |
| good | 3 | **0.51** | 64% | 0.9 | 0.4 | 0.1 | 0.6 | 0.2 | 0.2 | 0.1 | 0.8 | 1.2 | 9.9 | 59 |
| good | 4 | **0.95** | 48% | 1.5 | 0.7 | 0.6 | 1.0 | 0.8 | 0.4 | 0.1 | 1.5 | 2.0 | 11.4 | 40 |
| good | 5 | **1.52** | 42% | 2.3 | 1.5 | 0.7 | 1.6 | 1.5 | 0.4 | 0.4 | 1.9 | 3.5 | 12.1 | 40 |
| average | 0 | **0.15** | 87% | 0.3 | 0.1 | 0.0 | 0.2 | 0.0 | 0.1 | 0.2 | 0.2 | 0.2 | 7.6 | 60 |
| average | 1 | **0.33** | 72% | 0.5 | 0.3 | 0.3 | 0.3 | 0.2 | 0.0 | 0.2 | 0.8 | 0.5 | 8.2 | 60 |
| average | 2 | **1.02** | 48% | 1.4 | 0.5 | 1.1 | 1.0 | 0.9 | 0.5 | 0.5 | 1.0 | 2.2 | 9.4 | 60 |
| average | 3 | **1.67** | 37% | 2.2 | 1.1 | 1.9 | 1.5 | 1.6 | 1.0 | 0.8 | 1.5 | 3.5 | 10.1 | 60 |
| average | 4 | **2.60** | 20% | 4.1 | 1.8 | 1.8 | 2.7 | 3.0 | 0.6 | 2.1 | 3.2 | 4.0 | 11.2 | 40 |
| average | 5 | **4.05** | 3% | 4.3 | 4.4 | 3.2 | 4.3 | 4.9 | 2.1 | 3.1 | 4.0 | 6.4 | 12.5 | 39 |
| careless | 0 | **1.55** | 42% | 2.3 | 1.5 | 1.1 | 1.3 | 1.5 | 2.6 | 1.0 | 0.4 | 2.2 | 7.6 | 40 |

What it was meant to be: a good player never goes out without the scale, about one night in three with two on, every other night with three, once or twice a night with five; an average one one night in five without it, every other night with one, twice a night with three; a careless one once or twice without it. After going out eight times in a night the test player gives up, and that counts as eight; three nights in which it got stuck somewhere are left out. A few dozen nights are few, and what each Mourner happens to have found weighs as much as her class: read a row as a direction, and a single cell as less than that.

- **What changed.** Until now the scale was only numbers (at five the blows were 210% harder and everybody 20% quicker), and without it the average player never went out at all, the good one hardly even with five on. Now most of it is behaviour, blows grow by less than two thirds of that, and nobody is quicker.
- **Later nights.** Without the scale nobody who paid any attention went out after the third night: things found grew faster than blows. `NIGHT.later` adds 12% to every blow (11% for the keeper's) for each night after the third, up to the eighth. The first three are what they were. Four good Mourners sat up after the fifth night and all put out nine candles in 42 to 61 minutes, and nine was as many as they were asked for.
- **The Mower's** three blows were what ended people in the Long Field more than anything else, and were cut by a tenth.
- **The Bidder** goes out most of the five wherever it is heavy: she stands closest, and the test player does not make much of her company. She has a tenth more health now. A person may do better with her; if not, this is the class to look at next.

### The scale as it was before (only numbers), with all five classes

Main a82e370 and 8e8c535, December 23. `PLAY.heavy=5` keeps so many on, `PLAY.climbs=1` puts one more on after a night with at most one going out and takes one off after four, `PLAY.gives=10` gives a night up after ten.

- **With five as the most, average and good players of every class stand on five by the sixth night.** Good ones go out 0.05 to 0.35 times a night there (the Bidder 1.7), and whoever keeps the candle puts out nobody.
- **With eight** (branch `heavier`) an average player settles on 6 to 8 and goes out 1 to 3 times a night, a good one on 8 and goes out 0 to 1 times (the Bidder 1.3 to 2). 20 nights round all four places, five classes, three kinds of player, 900 nights: none got stuck, 23 were given up, none of them by a good player.
- **What is strengthened up to fifteen times outgrew everything**: by night 32 without weights Osmer fell in 38 s instead of 70, and from night 20 on nobody ever went out, whatever was on the scale. With `NIGHT.long` at +60% health, +70% damage and +70% for the keepers, all by night 40 (branches `heavier` and `school-balance`), a keeper stands 60 to 85 s through night 28 without weights and a good player on eight still goes out now and then.
- **Pennies are right**: 2,000 to 2,500 a night without weights, 6,000 to 7,000 on eight.

## The Ferry School

Main 8e8c535, nights 4 to 7 there after three elsewhere, 6 seeds, all five classes. `--set PLAY.school=3` stays there from the fourth night on, `PLAY.round=4` goes round all four.

| | Night | Miss Allbright | Times out a night |
| --- | --- | --- | --- |
| careless | 7:54 | 1:25 | 0.35 (abbey 0.34, Weir 0.07, Field 0.17) |
| average | 8:01 | 1:30 | 0.01 |
| good | 7:51 | 1:38 | 0.02 |

- **Fair**: every blow over 10% of health is announced. The classes are close together; the Bidder takes about a minute longer.
- **Nearly everybody who goes out does so in the Long Room**, to the Slates, a third of them by the ink burning on the floor. Miss Allbright puts out hardly anybody without weights; with weights she is the hardest of the four keepers for an average player.
- **Two things kept the door home shut in the Coat Room**, 4 nights of 360: Farthing sitting round the corner counted as somebody awake, and a Monitor wedged for good in a gap of a metre. Both mended on `school-balance`: 840 nights, 480 of them at the School, all finish.

## Stage B: nights 10 to 40, the Bidder, the Sin-Eater, the jobs and the almanack

Main 34eb28e, December 23, nights in a row round all four places in things really earned (`SAVES=folder node test/bot/economy.ts` keeps every night, `test/bot/later.ts` plays one again with other things on the scale, `test/bot/work.ts` the jobs from it; both on the branch `playbot`).

- **Without the scale nothing changes from the tenth to the fortieth night**: 1,440 nights, six classes, all finished. Average and good players go out 0 to 0.2 times, careless ones 0.9 to 1.0 (1.6 on nights 7 to 9). A keeper stands 65 to 80 seconds.
- **With five on, nights 10 to 40**: a good player goes out 0.3 (Mourner) to 1.1 times (Sin-Eater), an average one 1.2 to 4.8.
- **The Bidder went out 5.6 times as a good player and 6.6 as an average one there.** Her guests fell at once. With `HEAVY.company` (their health up by one and a half times what the scale adds to blows, their blows by 0.4 of what it adds to health) and 165 + 34 health for her it is 1.8 and 3.8; with three on 0.6 and 1.6.
- **The Sin-Eater fits**: careless 1.2 times a night (Mourner 0.9, Bidder 1.3), average 0.1, good 0. Whoever keeps the candle takes her about 90 seconds, as long as the Sexton.
- **Small jobs**: all can be done, by every class. Third round, average and good: Toll House 77 and 85%, Quarry 65 and 96%, Sea Gate 90 and 94%. The Teller is weakest at the Sea Gate, 43 and 67% in the third round, 90 to 100% before it; without the three kindnesses everybody chooses first she nearly always fails, and that is what the table of `jobs2.ts` used to show.
- **The third round of the Top Orchard was lost to the frost**, more often by good players (36% done) than by average ones (51%), for those put every lantern on again. With 215 seconds, three about lanterns at once instead of four and 2.8 seconds for each instead of 2.2 it is 79 and 68%. The Ringer is still the worst at it (17 to 50%).
- **The almanack's night** had no end for a careless player: out 21 times, half of thirty dates not finished in forty minutes. With `LEAF_MERCY` out 5.6 times and all finished; average 1.2 and good 0.3 times, as before.

## Stage C: the second ways, the mended house, Farthing and the Wake

Main f52ca1e and the branch of the Wake, December 23, about 4,600 nights, 1,150 small jobs, 24 long sittings and 400 goes at the Wake (`later.ts`, `economy.ts`, `work.ts` and `vigil.ts` on the branch `playbot`; `--set PLAY.ways=62,PLAY.mended=1,PLAY.dog=6`). A simulated player can't tell whether any of it feels good.

- **Every night can be finished** with all second ways, with the house mended and the dog along, and with the ways changed about at every visit home (432 nights). No blow over a tenth of her health came unannounced. Two things that could go wrong were found by hand: a candle of Keep My Place left outside the keeper's door (the door opens again now), and a press that began on Farthing (she goes when it is drawn away).
- **The ways are level.** All five the second way against the first, nights 1, 5 and 12, a keeper in seconds: Mourner 83 to 69, Ringer 77 to 64, Sexton 94 to 85, Teller 72 to 63, Sin-Eater 94 to 91. Careless players go out as often or less, 0 to 0.7 times. With five on the scale the same, but for the Teller: a good one goes out 1.5 times instead of 0.4, by A Bow Between Two and Round Yourself (0.9 and 0.8 each alone). An average one goes out twice either way, and it is within what the Sin-Eater and the Bidder have there, so it stays. Shorter rests for the smoke or a harder bow bring it to 1.2.
- **The Big Cousin** left a keeper standing 132 s instead of 80, with five on 194 instead of 102. `GREAT.keeper` 2.6: 75 and 111.
- **How soon they open**: most after two or three nights, all but one or two of the five by the fourth.
- **The mended house is small, as it should be.** Careless players go out a third less and a keeper stands 5% shorter. With five on hardly anything changes.
- **What it costs fits.** Two things an evening at the most, the cheapest first, the rest to Maud: five things by the fifth night, nine by the tenth, fourteen of twenty-one by the thirtieth, and gear, danger and keepers as without. The dear ones (4,500 and more) have to be saved for, which is what the pin is there for.
- **Small jobs with the second ways**: as well or a little better in nine of twelve; the Ringer still does the third round of the Top Orchard once in four.
- **A long sitting** with everything, average and good: 47 to 75 and 61 to 96 minutes in the middle, 6 to 13 candles. A keeper never stood longer than seven minutes.
- **The Wake**: careless 3 to 9 minutes, average 4 to 18, good 6 to 28 in things really earned. No gifts make it endless: healing ones first or hard ones first, a good player went out between 8 and 22 minutes, and whoever stands still and presses everything between 1 and 5. Walking round and round without a blow lasted 9 to 10 minutes and now and then for ever; since `WAKE.burns` it is 45 seconds, and in 72 goes of people who fight the candle never went out.
