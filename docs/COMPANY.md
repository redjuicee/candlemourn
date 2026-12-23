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

- **As strong as.** About a quarter of what an average player does. It grows with the player's own power, and 3% for each night they have been along together, ten nights at most.
- **Where.** 2 to 4 m behind, out of the way, through nobody but the player. Left behind or stuck, they come round another way. They step out of the signs on the floor, mostly.
- **Whom the dead want.** Her first: company counts as farther away than it stands, and a blow from it is answered only sometimes.
- **When their light goes out** they sit down where they are and wait. Stand by them for two seconds, or press F, and they get up with half their health. A lamp that is lit gets them up as well.
- **When she goes out** they are home before her, and at her side when she is up again.
- **In a sitting** they come down the next stair too. Not on the almanack's night, and not to a small job.

**What is kept.** `run.with` (ClassId, -1 for nobody) in the run of the save, read leniently: a save without it has nobody along. `with.<class>` in the register counts nights that were finished together. The version of the save stays 9.

**Who does what.** `game/along.ts` says whose body it is, for whoever must know (damage, allies, the renderer). `systems/company.ts` is the whole of it: asking, coming, walking, fighting, sitting down. `Ev.Company` tells the rest (`CompanyNews` in `data/company.ts`). With nobody asked nothing is spawned, nothing thrown with the dice and nothing drawn.

**Pictures and tests.** `?with=ringer` with `?still` or `?bench`; `--with ringer` with the test player.

**Weighed** (`node test/bot/run.ts --seeds 12 --who careless --levels 0 --brief`, the Mourner in the abbey, first night, few seeds, so give or take a third): alone 7:28 and out 1.4 times; with the Ringer 6:55 and 0.9 times, with the Teller 6:52 and 1.3 times. Halls 3 to 6% shorter, whoever keeps the candle 1 to 14 seconds. An average player goes out no more often than before (0 of 8). Everything was tried at `much` 1 first: deaths fell by half. `COMPANY.much` is the one number to turn. Not weighed: late nights, pennyweights, long sittings.
