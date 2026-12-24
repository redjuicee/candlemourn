# Small jobs

Five places (and a sixth, the Long Way Home, at the end of this page) on the map of the parish that are not a night: one round piece of ground, two to four minutes, one rule each, and home again. "Small jobs. Paid on the day."

| Job (`JobId`, `?job=`) | Kit and dead of | Opens after | The rule |
| --- | --- | --- | --- |
| The Toll House (1, `toll`) | the Long Field | the abbey's candle | Hold the gate |
| The Quarry (2, `quarry`) | the abbey | the Weir's | Three to carry out |
| The Top Orchard (3, `orchard`) | the Long Field | the Field's | Bring them in |
| The Sea Gate (4, `gate`) | the Weir | the School's lamp | Let the tide out |
| The Wake (5, `wake`) | the Long Field, then everybody's | any two lights | Sit up with them |

`?job=toll` goes straight there, `&round=2` or `3` to a heavier one (with `&still` for pictures). `node test/bot/jobs.ts --job toll` plays them.

## How it hangs together
- **Which one**: `run.job` and `run.round` (1 to 3). The night she left waits in `home.waits` and in the save exactly as it was (`toSave`, `toWork` in `save.ts`; `Save.job` is null or `{ id, round, seed }`, read leniently). `g.commands.toJob(id, round)` goes, `toJob(0)` comes home. Both load the page again.
- **Ground**: `src/world/jobs.ts`, one method each, out of a kit that exists. `dungeon.job` has the middle, the radius and `marks` (their order is written over each method). Whatever can be lit is in `arenaLamps`; `level.arenaLamps[i].lit` lights and darkens it, light and flame and all. There are no lamps, packs, chests or house.
- **Frame**: `src/game/systems/jobs.ts` in `jobSystems` (`systems.ts`). She comes in at level 5 with everything on the bar and chooses three times one of three kindnesses. Then the job runs. When it is over the frame pays, writes the register and shows the last page after `JOBS.after` seconds. Going out ends it; nothing is lost.
- **A job**: `src/game/jobs/<key>.ts` exports a `Job` (`job.ts`): `init`, `enter`, `step`, `goal`, `done`, `score`. `bring()` puts up one of the dead as heavy as the round, `say(g, i)` says a line. Numbers in `data/jobs.ts`, words in `words/jobs.ts`, by JobId.
- **Goal**: the job fills in `level.job.goal`, `n`, `of`, `bar`, and `danger` for the big bar at the top of the picture (or -1). `ui/nights/jobs.ts` shows both: the line under the small map, the big bar with `danger` from the words as its name, or for the Quarry the name of `bigs[level.job.who]`. `reads` in the words says when it turns red: 1 low is bad (the gate), -1 high is bad (frost, tide), 0 never (somebody's life).
- **Home early**: a line of the pause menu, only on a job.
- **Showing**: `Ev.Job` (`JobNews` in `job.ts`); from `c` = 10 on each job's own.
- **Score**: 0 to 100. `JOBS.well` and `JOBS.very` make two and three stubs of it.
- **Pay**: `JOBS.pennies` by stubs times `JOBS.pay` by round, in full once for each candle put out since the last full pay, else a third; years the same. The first time, the thing named in `data/jobgifts.ts`.
- **Register**: `job.<key>.done`, `.best`, `.stubs` (0 to 9), `.r1` to `.r3` (stubs by round), `.gift`, `.paid`; and `jobs.done`.

## The Toll House (`jobs/toll.ts`, state `coins` and `fires`, numbers `TOLL` in `data/jobs.ts`)
The gate is a Fighter on her side that never moves. `wanted` in `enemies/allies.ts` makes the dead go for it: whoever has her within `near` takes her instead. Six waves in 150 seconds, from one road, then two, then three. Coins they drop mend it when she walks over them. Two braziers are lit by standing beside them and slow whoever passes. From round II one of a wave has a trait. The gate gone is the end; the score is what is left of it.

## The Quarry (`jobs/quarry.ts`, numbers `QUARRY`)
Barnabas Rudd, Hulda Crane and Josiah Ockley, one after another, each with two traits that go together. Eight blocks are `dungeon.gates` 0 to 7 (shut: it stands), and `level.stones` is how high each is drawn over its place. A heavy blow cracks one (hers count one, theirs two, three bring it down). It goes over away from whoever struck it: a big one under it loses a tenth and is stunned, and she is hurt only by theirs, after a mark on the floor. New ones come down from the rim. The score is the lowest her life has been.

What the test player makes of the two (ten seeds of the Mourner, dressed for night 3, 4 and 5 in rounds I, II and III; how many of ten are done):

| | careless | average | good | seconds |
| --- | --- | --- | --- | --- |
| Toll House I, II, III | 6, 2, 0 | 10, 7, 2 | 8, 9, 4 | 150 |
| Quarry I, II, III | 6, 0, 0 | 10, 4, 1 | 10, 10, 8 | 135 to 185 |

## The Top Orchard (`jobs/orchard.ts`, state `picking`, numbers `ORCHARD` in `data/jobs2.ts`)
Twelve lanterns hang in twelve trees. An apple falls now and then under each that burns, and nothing freezes within `warm` metres of it. She carries four at a time to the cart, a blow knocks one out of her arms, and thirty in the cart is done. The frost is a ring that comes in faster the more lanterns are out; a lantern it stands round goes out in `out.frost` seconds. Gleaners are sent on errands (`enemies/chore.ts`, `jobs/people.ts`): to put a lantern out, to take an apple and make for the hedge, from the third round on to rob the cart. After 180 seconds the frost has it all, in the third round after 215. The score is the time to spare.

## The Sea Gate (`jobs/gate.ts`, state `sea`, numbers `SEAGATE` in `data/jobs2.ts`)
Three capstans, eight seconds each, and the Drowned turn them back. The tide is in and out in 24 seconds (`level.water[0]` is how high it stands, for wading, steps and the picture): it slows, pulls landwards as it comes and seawards as it goes, and brings the Drowned and Lockmen. With the tide in a wheel hardly turns, and a blow takes her hand off it. At ebb fish and purses lie on the stones. When the third wheel is round it goes quiet for `end.quiet` seconds; then everything goes out in one wave, and the high stone is the one dry place. The score is the time it took; whoever is taken along does not get past `score.wet`.

## The Wake (`jobs/wake.ts`, state `wake` in `jobs/tally.ts`, numbers `WAKE` in `data/jobs3.ts`)
It has one round (`JOB_ROUNDS`) and no end but hers (`Job.endless`): `sitUp` in `systems/jobs.ts` settles it when she goes out, and when she goes home early (`engine/keep.ts`), and that is never "not done". The score is the seconds; stubs at four, seven and ten minutes.
- **Who comes**: up four roads and out of the grass by the hedge. The Field's dead first, the abbey's from the second minute, the Weir's from the fourth, the School's from the sixth, all by the eighth (`modelsOfAll` in `ids.ts` loads them, `fx/index.ts` and `audio/kits/wake.ts` show and sound them). Every third minute one with a trait and a name, from the sixth a handful.
- **Wax**: whoever is finished leaves some; it comes to her within three metres, and is worth twice if it falls by a lit lantern. A full ring sets `level.job.asks`: from then on `Simulation.step` runs only `hold`, until `chooseAtWake(i)`. Nothing counts in the first half second (`ui/nights/wake.ts`: 1, 2, 3 or the mouse). When there is no kindness left a ring heals all of her.
- **The time only counts while the candle burns** (`WAKE.burns`, `wake.light`): each bit of wax that reaches her is good for four seconds, and it holds forty-five. Without that, walking round and round the bier without one blow lasted 9 minutes in the middle and sometimes for ever (36 tries, six classes: 3 of them went past 40 minutes with nobody finished); now it is forty-five seconds, and less than a minute pays nothing. Those who come go on growing meanwhile.
- **Register**: besides the usual numbers `job.wake.minutes`, `.rings` and `.finished`, which three deeds read. It has no gift of its own.

`node test/bot/wake.ts --class all --seeds 7 [--ways all]`, middle of seven, dressed for night 4:

| | careless | average | good |
| --- | --- | --- | --- |
| Mourner | 3:21 | 5:24 | 8:19 |
| Ringer | 3:57 | 5:51 | 8:15 |
| Sexton | 3:40 | 5:25 | 7:12 |
| Teller | 3:24 | 5:21 | 6:30 |
| Bidder | 4:36 | 5:26 | 8:48 |
| Eater | 3:54 | 6:12 | 7:02 |

Pictures: `fx/jobs.ts` picks the presenter (`fx/places/orchard.ts`, `seagate.ts`; what is made in code is in `orchardart.ts`, `gateart.ts`). Sounds: `audio/kits/jobs.ts`. The test player: `test/bot/jobs2.ts`, which also prints a table (`--job orchard --round 1,2,3`).

## The Long Way Home (`jobs/longway.ts`, state `road` in `jobs/road.ts`, numbers `data/longway.ts`; `?job=home`)
What it is meant to be is in docs/LONGWAY.md. `JOBS_SHOWN` in `data/jobs.ts` says whether the page of small jobs speaks of it.
- **Ground**: `dungeon.road` (`world/longway.ts`): rooms, lanes with a post between them, a hill. It lies in any place whose light is out (`jobArea`), and that is known only once there is a seed. Nobody stands on a stretch before she is on it.
- **Course**: `road.stage`: Walk (through a gate), Arrive, Fight, then Rest (bench, cart, something not on the map) or Choose (the post), and at the end Hill. When a stretch is done its way out and all arms open; the one she goes through shuts behind the last of them, the others at once. `chooseArm(i)` sends her, `atBench(-1 or a place)`, `buy(i)`.
- **She**: `Job.plain`: no kindnesses first. Three swallows for all of it, no dog, no company.
- **Those behind her** are no bodies: five places in `road.walkers`, in a line in her steps (`road.steps`), by the gate they came in by while there is a fight. A blow, a shot or something that rolls has to reach them (`strikeWalkers` from `enemies/strikes.ts`, `brushWalkers` from `combat.ts`). They duck once, have breath for it again after five seconds, and otherwise the light is out: they sit where they are, and a bench, the cart, the lamp boy or the lights in the grass put them right. A sixth takes the place of one who is out.
- **Gifts**: `road.gifts` by walker, how strong. Asked in `damage.ts` (drum, knocker-up, midwife), `player/state.ts` (choir, whetstone, three from the field), `player/skills.ts` (ferryman); the sisters are the kindness Said Twice. Two of a kind of work count half as much again. Three: from the hearth a fifth of her life at every post, from the field her hand is surer, from the water they duck twice.
- **What goes for the lights** (`strays`, numbers `ROAD.strays`): in a fight one of the small dead turns from her now and then and makes for the last light in line (`enemies/chore.ts`, as in the orchard). `RoadNews.Wants`: whoever holds it calls, their face glows red, a ring under them fills. Left alone it needs about four seconds beside them, because they duck once; a blow, or she within two metres, brings it back to her.
- **What each round asks** (`ROUND_LINES`, on the page and as she sets out): I, one goes for a light, from the fourth stretch on. II, two at once and from the second stretch. III and further, one again but from the first stretch, and the wind of the last gate is up in every fight from the third stretch on (`ROAD.windy`): when it is heard one has to walk.
- **Narrow places** pay for each light that gets over. In the tide's beds the water comes up before a wave at the planks and runs off behind it (`level.water` 1 to 3).
- **The last gate**: a crowd in five waves (one of them comes along after), a dog as big as a cow, or eighty seconds of wind that takes the last light in line whenever she has not walked five metres since it was heard.
- **Kept** at each post (`Save.job.road`, `readRoad`): room, who, lights, life, swallows, pennies. Missing or odd: from the beginning.
- **Pay**: a fifth of the score for each light that gets there (two is well, four very well), and the purse. Whoever turns round or goes out has half the purse. Register: `job.home.*` (`further`, `walked`, `most`, `all`, `met`) and `walked.0` to `walked.11`. From round III on every road that ends with somebody behind her opens one a step further (`Save.job.round` above 3, `road.further`).

`node test/bot/longway.ts [--seeds 12] [--round 1,2,3] [--class all] [--tell]` walks it, `node bench/road.mjs out` takes its pictures, `node bench/roadwalk.mjs` plays it in the real page with mouse and keyboard, from the page of small jobs to the night after.

What the test player makes of it (dressed for night 5, 6 and 7 in rounds I, II and III; all six classes in turn; it reads nothing and never stops, so somebody at a screen takes half as long again):

| | careless | average | good |
| --- | --- | --- | --- |
| I, got home | 5 of 12 | 11 of 12 | 11 of 12 |
| I, lights, middle | 3 | 3 | 3 |
| I, minutes | 6.7 | 7.5 | 9.7 |
| II, got home | 5 of 12 | 8 of 12 | 11 of 12 |
| III, got home | not measured | 6 of 12 | not measured |

(Rounds I and II were walked before the last small changes to `ROAD.strays` and `ROAD.rest`; III careless and good have not been walked since.)
## The Long Way Home: its ground (`world/longway.ts`, `?job=home&seed=3`, `&area=snow` for a place)
All nine stretches lie in one level of about 290 by 71 metres, as a net of 1, 2, 2, 3, 2, 2, 3, 2, 1 rooms, in the kit of any place whose light is out (`jobArea` in `data/jobs.ts`).
- **A room, a lane, a row.** Every room has one way out of its own (`rooms[i].out`) into a lane across. The post stands in the lane, and each of its arms points at the gate of one room of the next row (`gates`, in the order of `arms`, left to right in the picture). So any room of a row leads to every room of the next, and to no other: two ways that cross would not do in one plane.
- **Who stands next to whom** is `dealRoad`: never the same kind twice in a row on any way, somebody to walk first and in the third stretch, the bench and the cart once each in stretches four to seven, always an arm with somebody on it.
- **Narrow places** (`narrow`): barrels come down three tracks along the road (abbey, the Round); a flock crosses three times (Field); a tide crosses three times over planks (Weir, School), where `water` zones 1 to 3 are its three beds. Whatever crosses has a bay at either end.
- **The hill** goes up 13 cm every two metres (`Road.raise`). `hill.homes` are the doorsteps; `arenaLamps` are the windows, dark until somebody has gone in.
- The sheet is bigger than any other level's (`ROAD_EDGE` in `world/roadnet.ts`), and so is the light cookie (`new Sky(side)` in `main.ts`).
- Posts, arms, Tobit's cart and the houses are made in code (`fx/places/roadart.ts`); the lanterns, benches and hedges come from the kits.

## The grounds in the new look (`world/paving_jobs.ts`, `engine/jobsky.ts`, `engine/ground_jobs.ts`, `world/clutter_jobs.ts`)
Every one of them is laid by the hands of the place whose kit it borrows, with a sky and one strong light of its own. The plans, their seeds and the floor of the rules are as they were.

| Ground | Floor | Light |
| --- | --- | --- |
| Quarry | `pave` with `QUARRY`: beds of stone twice a flag's size, broken in up to seven, spall in the gaps, rain in the low places | the moon over the lip in five strips, cut by the cranes' beams (`overTheLip`) |
| Toll House | the Long Field's tilth and stubble; `jobSoil` lays the three roads, so `till` cuts ruts into them | a blue moon in lanes (`Sky.evening(jobMoon(job))`) |
| Top Orchard | turf; the frost (`orchardart.ts`) is only what lies on it, and leaves the rest out | violet moon in lanes, a lantern in each tree |
| Sea Gate | setts and long stones in rings, robbed here and there; the high stone is cut stone by stone | the river's own moon (`riverMoon`), seen again in every puddle |
| Wake | a village green, four roads with water in their ruts | hardly any moon: the candle |
| Long Way Home | the floor of whatever place it lies in, laid coarser, because all of it is one level | a torn sky (`torn`), the river's, the field's lanes, or the Round's moon |
| Night of the Notice | the abbey's own patterns with `whole`: nothing broken, sunk or written on, waxed so that the candles stand in it, a small pool of wax under each that is on the floor | gold inside, and the last blue of the evening through the windows (`windows`) |

- `jobFloors(d)` says which of `paving.ts`'s patterns are laid and what is different; `JobFloor.like` is the pattern, `of` the place in the plan, `as` its name in `STONE` (`hallfloor.ts`). The fourth number there is moss; under 0 it is polish.
- By night a lane is deeper than by day (`Sky.opening`, `everywhere`), because there is little else.
- The hill at the end of the long road goes up by `hillAt`: the steps of the rules with worn edges. Only under the snow do the kit's own pieces stay there (`onTheHill`).
- Air and colours are in `mood.ts` by job; `Look.beam` is what hangs in the beams of a job with a sky of its own.
- Pictures, always at the same spots: `node bench/jobground.mjs OUT --job quarry [--only mid,far,side,fight,near]`, `--job home --area snow --room 0,4`; `node bench/hall.mjs` for the Notice.
