# Company: one of the others comes down too

From the second different candle on, whoever is not out tonight sits at the long table in the Late House. Go up to the table and the page *At the long table* asks who might come along: one of the five, for one night (or one sitting), for a few pennies that go where they say (the Ringer wants a loaf). *I could come down with you.*

**What it is.** One body more on her side, with two plain things it knows how to do, and somebody to hear a dry sentence from. It is not a second hero: it carries nothing, finds nothing, uses no kit of its class (those keep state for the one who is played), and has a brain and numbers of its own in `data/company.ts`.

| | One | Two |
| --- | --- | --- |
| Mourner | a cut with the scythe | a lance: a line 8 m long |
| Ringer | a swing | the bell: a ring of 3.4 m that slows |
| Sexton | the spade | a headstone, which the dead go for, 4 s |
| Teller | bees, from 6 m | smoke that slows |
| Bidder | a knock with the staff | throws a stone out of a pocket, from 7 m, and somebody is pushed |
| Sin-Eater | the blackthorn | eats one's hurt: gives the player a little health back |

- **As strong as.** About a quarter of what an average player does. It grows with the player's own power, and a little under 1% for each night they have been along together, ten nights at most.
- **Where.** 2 to 4 m behind, out of the way, through nobody but the player. Left behind or stuck, they come round another way. They step out of the signs on the floor, mostly.
- **Whom the dead want.** Her first: company counts as farther away than it stands, and a blow from it is answered only sometimes.
- **When their light goes out** they sit down where they are and wait. Stand by them for two seconds, or press F, and they get up with half their health. A lamp that is lit gets them up as well.
- **When she goes out** they are home before her, and at her side when she is up again.
- **In a sitting** they come down the next stair too. Not on the almanack's night, and not to a small job.

## Going out with the same one again

`with.<class>` counts the nights; `KNOWN` in `data/company.ts` says after which of them something comes of it: 1, 3, 6 and 10. A stub of candle burns for each under their picture on the page, with a line about what comes next.

- **There is something to say.** The page says who has something to say, *Sit down a moment* begins it, and it goes on a line at a press: three to five lines between the two of them (`words/table.ts`). First what they left at home, then about each other's trade (a pair of lines for each of the thirty pairs) and what they will do from now on, then what they are afraid of, at last what they would like to be asked. None of them can say whose they were; somebody has trimmed the candle, licked the pan, weeded round the hole, and that is all they know. Nobody says that there is more than one small one. `g.commands.hearOut(cls)` says it has been heard and works at once, because nothing moves while the page is up; `heard.<class>` in the register counts how many of the four.
- **After three nights, a third thing** (`THIRDS`), by itself: the Mourner fills her lantern when it is low, the Ringer rings her up once a night when she would have gone out (`last.rung` keeps which night), the Sexton digs a trench that slows whoever stands in it, the Teller's bees go to a chest nearby that is still shut, the Bidder has a word with three or more who crowd her, the Sin-Eater eats what burns or slows her.
- **After ten nights** the last talk ends with something of theirs in the cupboard (`COMPANY_GIFTS`: two finds in one, anybody can wear it, had nowhere else), and the register has a deed, *You Know How I Take My Tea*, for one of them and for all six.

**Struck together.** Her blow and theirs on the same one within half a second: half of both comes on top, at most once in 4 s and never more than `COMPANY.both.most` at power 1. Two sparks cross, a ring on the floor. `CompanyNews.Together`.

**How their bodies come.** While she stands about at home and somebody could be asked, the five are fetched one after another and each drawn once out of sight (`quietly` in `main.ts`); whoever is asked is there already then. Only what is new is drawn for it (`crowd.showOf`), not the whole place again as before.

**What is kept.** `run.with` (ClassId, -1 for nobody) in the run of the save, read leniently: a save without it has nobody along. `with.<class>` in the register counts nights that were finished together. The version of the save stays 9.

**Who does what.** `game/along.ts` says whose body it is, for whoever must know (damage, allies, the renderer). `systems/company.ts` is the whole of it: asking, coming, walking, fighting, sitting down. `Ev.Company` tells the rest (`CompanyNews` in `data/company.ts`). With nobody asked nothing is spawned, nothing thrown with the dice and nothing drawn.

**Pictures and tests.** `?with=ringer` with `?still` or `?bench`; `--with ringer` with the test player.

**Weighed** with `node test/bot/company.ts`: the Mourner, who has lived through the ordinary nights before it, on the same evening alone and with each of the five; nights 2, 5 and 9 in the abbey, the Field, the School and the Round. One evening is worth little by itself, so take these as give or take a third. `--known` says how many nights they have been out together.

| | careless, new to each other | average, new | careless, ten nights | average, ten nights |
| --- | --- | --- | --- | --- |
| times out, alone and with somebody | 0.9, 0.5 | never | 0.5, 0.2 | never |
| Ringer | -9% | -6% | -16% | -10% |
| Sexton | -5% | -7% | -12% | -10% |
| Teller | -9% | -9% | -17% | -14% |
| Bidder | -9% | -13% | -13% | -6% |
| Sin-Eater | -9% | -5% | -14% | -10% |

(How much shorter a night is.) `COMPANY.much` is the one number to turn, `COMPANY.each` what a night together adds. Not weighed: pennyweights, long sittings, the Weir, anybody but the Mourner as the one who is played.

**Walked** 28 nights in the four places with the average player, with Farthing and with somebody asked after: never in a wall, and 10 s was the longest more than 8 m away. When the last door falls shut they come in with her. The door only looks at where she is.

**In the page** `node bench/company.mjs` does all of it with a real mouse (`--quick` for the short way, `--notalk` leaves the talk out). A computer that draws in software used to stand still for 6 to 20 s when somebody was asked: the whole place was drawn again behind the page for one new body. Now all five were there before she had walked to the table, and the longest the page stood still since she came in was 0.95 s.
