# More nights

What makes somebody want another night, and what is new in each. Numbers live in `src/game/data/nights.ts`, words in `src/game/words/nights.ts`; what came later has files of its own, named under each heading. The voice is that of [LORE.md](LORE.md): plain, dry, tender.

**The rule for all of it:** the first night stays what it is, short and simple. Everything below opens from the second night on (kindnesses are there from the first lamp of the first night). Nothing stops the action, and no box in the abbey asks to be closed.

## 1. Kindnesses

*When a lamp catches, somebody remembers you, and leaves you something for tonight.*

- When a vigil lamp catches, three small dishes with a candle end on them stand round it. Each is one **kindness**. Over each stands its name, one line of what it does, and its picture, for as long as the hero is within 7 m. Take one by clicking it, or by standing by it for 0.7 s; the other two go out. They wait as long as you like. They are always there, but nothing is taken while somebody is awake within 5 or 6 m: a blow that goes past somebody is not a choice.
- From the second night on, three stand at the first stair as well. A sitting (4) gives three after every candle put out. So a night gives 3 or 4, a sitting many.
- 36 are for everybody, 6 more belong to each class and change that class's own skills. Of the three on offer at most one is the class's own (from the second lamp on always one, while there are any left). Some may be taken more than once (`most`), and say so. Never offer what is already at its most.
- They last for tonight, or for the sitting. They are kept in the save (`Save.run`), so a reload loses nothing.
- They must be felt. No "+3%". Either a big plain number, or something new happens: finished dead burst, the third blow rings twice, the step leaves a copy that the dead go for.
- In the HUD: a row of small pictures by the round map or over the bar, hover to read. In the ledger at the end: what you were given.

State: `g.run.gifts` (how many of each, by index into KINDNESSES), `g.run.offers`, `gift(g, id)`. Stats among them go into `refreshStats`; the rest is done by `systems/kindness.ts` from events, and class ones where their skill is.

## 2. The well-remembered

*Most of them are down to one memory. Now and then somebody has two.*

A few of the dead are bigger, crowned with a ring of small flames, and have a name and a **trait**: *Marta Vane, who was never on time*. They lead a pack. From the second night on (one, an easy one, in the last hall of the first night): 3, and one more every other night up to 8, never two in one pack. In the third hall always one.
- Twelve traits (`TRAITS`), each easy to read and with an answer: armoured until something heavy lands; its blow comes twice; leaves fire where it walks; drinks Flame near it; goes for your back; shields those round it; comes apart into two; grows while it is not hit, and so on. From the fifth night one may have two traits.
- Health about 6 times that of its kind (Tollmen 2.5), blows 1.3 times. Nothing it does breaks the fairness rules in DESIGN.md: announced on the floor, half a second ahead.
- Leaves: a kept thing or better, always, a fistful of pennies, and is always read out.

State: `Elite` component (`trait`, `trait2`), `systems/elites.ts`.

## 3. The notices

*There is a board by the door of the Late House. People have started writing to it.*

- From the second night on the next night is chosen, on the last page of the night before ("Another night") or at the board in the house: three notices are pinned up, each with **where**, one **condition**, and **what they pay**. Taking none is a plain night in the abbey.
- Sixteen conditions (`CONDITIONS`): one to three candles heavy. More hounds and only hounds; no moon; everybody you finish gets up once more; what burns on the floor burns three times as long; no lamp mends you; half your Flame, and skills that hit half as hard again; twice as many of the well-remembered; a clock. Always something that changes how one plays, never only more health.
- What they pay (`PAYS`), by weight: pennies, a cherished thing for a slot that is named, a second choice at the lamps, more years in the trade (5), something strengthened for nothing.
- New writing every night, from `g.home.board`, made from the seed so that a reload shows the same three. The first time a new place opens it is always one of the three.

State: `g.run.notice`, `g.home.board`, `systems/notices.ts`.

## 4. Sitting up

*You could go home. There is another stair.*

After a candle is put out, besides "Another night" there is **Go on down**: the next place at once, heavier, and you keep your level, your Flame and every kindness. That is a *sitting*. You start with three stubs of candle; going out costs one, and when the last is gone the sitting is over and the ledger says how many candles you put out in one go. Each candle in a sitting pays more pennies and finds better things. Every stair makes the dead heavier by about half, on and on (SITTING.each). The longest sitting of each class is kept.

Whoever closes the page on the last page finds it again on the next visit, with the same ways on and everything still in hand (`onLastPage` and `opened` in `game/save.ts`). A night that was lost makes room for the next by itself.

State: `g.run.depth` (0 for an ordinary night), `g.run.stubs`; kept in the save.

## 5. The trade

*All these nights. You must have got better at it.*

Each class has **years in the trade**: every finished one, lamp, candle and notice adds to them, on every night, for good. Each new year up to 40 gives one point for its page of **knacks**: 8 that everybody has and 6 of the class's own, of 1 to 5 steps each, in three columns that open as points go in. Points may be taken back at Maud's pot for pennies. Years are kept by class (`OwnSave.trade`).

Built: `src/game/trade.ts` (years, points, learning), numbers in `data/trade.ts`, words in `words/trade.ts`. The first year takes one night, later ones more; the fortieth begins after about 90. A page has 45 steps for the 40 points. For what the years give, the dead get a little back on every night from the ninth to the ninetieth (`NIGHT.long`). To put a knack in a skill: `knack(g, Knack.way)`.

## 6. The register

*Somebody ought to write them down.* A book on Ida's shelf, kept for everybody together (`Save.register`): how many of each kind you have seen off, places, notices, sittings, and nearly a hundred **deeds** in six chapters, each with a reward (pennies, a thing, a kindness that can be offered from now on, a knack point). Progress shows, so that there is always something nearly done.

## 7. More to find

- 24 more cherished things, and **belongings**: things that were one person's. Two of one person's things worn together do something, three or four do more. Nine people, four things each, and a ferryman, six.
- From the fifth night on **beloved** things: rare, with two effects' worth of character, and they remember: every hundred you finish with it on makes it a little better, up to thirty times.

Built: numbers in `data/finds.ts`, words in `words/finds.ts`, what they do in `systems/finds.ts` and in the kits. Ask `worth(g.ps, Find.x)`: 0 when it is not worn, else how strong it is. `setOf(item)` and `wornOf(g, set)` in `keepsakes.ts` are for the pages. The Ferry School brought two more cherished things (`sitDown`, `bringsBack`: `CAME_LATER`) and a seventh person, Sim Tallis, who left six things: any four are the whole of it, and they are found once the school is open (`FERRYMANS`). Each has a picture of its own (`docs/ICONS.md`); `pic` lets a later one share somebody's until it is painted. What each looks like when it does something is in `fx/nights/finds.ts`, and so is the little that a cherished or beloved lamp, pair of boots or gloves leaves of itself. On the floor somebody's belongings stand in two blue lights, a beloved thing in a tall rose one that beats.

**Something to build around.** Twelve cherished things, two for each class (`TURNS` in `data/finds.ts`), do not make a skill better but make it another one, each with a condition that makes a choice of it. What they share is in `player/turned.ts`, the rest in the kits.

| | What changes | What it asks |
| --- | --- | --- |
| Nell Harbin's Throwing Glove | the Lance comes home, and hits twice | one at a time |
| Agnes Pruett's Pincushion, Tabitha Elwes's Bread Cap | Snuff, Crust: health instead of Flame; whoever is finished soon after gives it back | never with the last eighth of it |
| Olive Merrin's Choir Ring | Peal is held | let go at once it is weak |
| Perpetua Gill's Doorbell | whoever goes out humming rings by themselves | his own Peal is a fifth weaker |
| Simeon Tott's Pit Lamp | every fifth leaves an open grave | his own shut sooner |
| Rhoda Flint's Quarry Cap | the Headstone asked for twice goes off | left alone it does little |
| Clover Mabb's Round Gloves | one bee goes round four of them | never three at once |
| Ivo Lamb's Garden Coat | one hive that stays, and grows with whoever goes out near it | 17 m away it is over |
| Dilys Brand's Second Boots | every fourth gets up and comes along for 12 seconds | two fewer of her own stay |
| Cyrus Holt's Skittle Glove | the third knock throws the staff, there and back | nothing to knock with until then |
| Bertram Loy's Ladle Ring | the bowl is held out, and more is eaten | standing still, for Flame |

They change the first way of a skill; the Pincushion, the Bread Cap and the Quarry Cap both. And three people left things that ask for a way of playing: Noah Lisle to stand still (a ring of light that grows), Tansy Rook never to (after a second of running she goes through them), Old Esther Quay to go down to nearly nothing (up to 54% harder, below half her health). Measured with `node test/bot/turned.ts`: no pair more than about 30% quicker than a good ordinary set.

**What Tobit has heard** (`game/rumours.ts`). From the fifth night on he names one thing she has not got and a place on tonight's board where somebody has seen it, on his page. There, after the third thing found, each one that falls may be it (16%), once a night. Her own two come up oftener, and what is missing of somebody's things the more, the more of them she has. `node test/bot/found.ts` counts what a life finds: the first thing that turns a skill on night 4, the second on night 6, somebody's four things on night 8 or 9 for whoever goes where he says (night 12 or 13 for whoever doesn't).

**The bag as a heap** (`game/heap.ts`). At Bess's and Tobit's a mark says what may go at one press: what is plain, what she can wear and is no better than what she has on, or everything plain and kept. It is outlined before it goes. Never what is cherished, one of somebody's belongings, or tied. One more press has the last sale back, for the same pennies. **F** (the wheel, or Y) ties a thread round a thing of hers wherever it lies: it is not sold and not left behind until the thread is off (`Item.tied`, `k` in the save).

What is held shows that it gathers: `Ev.Find` with a `v` below 0 for the Choir Ring (-1: all there), the Ladle Ring (each helping more) and the Quarry Cap (-1: the stone may be asked). Kept in the register's numbers (`seen.*`), so no save changed.

## 8. The other places

See [PLACES.md](PLACES.md), [PLACES-4.md](PLACES-4.md) and [PLACES-5.md](PLACES-5.md). The Weir opens when the abbey's candle has been put out once, the Long Field when the Weir's has, the Ferry School when the Long Field's has, the Round when the lamp of the Ferry School has been turned down.

## 9. Happenings

*There is always something going on in here that has nothing to do with you.*

From the second night on one or two small things lie aside from the way (at least 5 m from any straight walk between the first stair, the lamps and the last gate). None is needed, none shuts a door, each takes 20 to 60 seconds, all leave something. Standing by one for a moment begins it, with nobody awake near; walking past costs nothing. A pale green light and a mark on the map once she has seen it.

| Id | What | What it leaves |
| --- | --- | --- |
| `boot` | somebody who does not fight sits there and wants a small thing that lies in another hall; hitting her simply ends it | a kindness for tonight |
| `dinner` | a table for eleven: they come by fours, and she stays within 11 m for 25 s | pennies, two kept things or better |
| `gong` | a bell that gets the whole hall up at once | 3 pennies for each who is finished, and a quarter of their number squared |
| `change` | one of them runs from lamp to lamp with a sack and counts; she waits for whoever falls behind, and is home after the third | pennies with every blow, a kept thing |
| `breath` | two candles across a room, four seconds each: both must burn at once | all her Flame, pennies, a kept thing |
| `dog` | a hound told to stay: walk it to a stone in another hall | it is *A Dog That Likes You* from then on |
| `stones` | three stones and a question; the answer is on a wall of the same hall (`RIDDLES`) | something cherished; a wrong one a few pennies |
| `draught` | 30 s without her lantern, and everybody glows | five times the pennies for whoever is finished meanwhile |
| `letter` | lies there | one more in the register (`counts.letters`, up to 24) |
| `situp` | the abbey's own: a candle nearly down and a stool with nobody on it; within 3 m for 18 s, while she says three things people remember, and whoever is near comes to hear | all her Flame, pennies, a kept thing |
| `eel` | the Weir's own: an eel in a bucket, to be carried to the water in another part; the third knock she takes on the way and he goes by himself | pennies, a kept thing |
| `hopscotch` | the Ferry School's own: one to nine in chalk, and somebody has drawn a ten beside it; each square in turn, 3 s at most for each, and out of turn or too late is from the beginning, as often as she likes | pennies, a kept thing |
| `hiding` | the Long Field's own: somebody sits and counts, and three who hid from the stacking are somewhere in the same part; nothing marks them but a mote now and then | pennies, a kept thing |
| `hat` | the Round's own: a snowman with nothing on his head, and a goose in his hat. She runs from whoever comes near, straight over the snow from one of four places to the next, whichever way leads off (7 m/s; whoever cuts her off has the hat sooner); after the third time she is out of breath and lets it go, and it is put back on him | pennies, a kept thing |

**The four bigger ones** (`RARE`, `systems/scenes.ts`): a minute or two each, with something to choose. From the fourth night on about every second night has one of them, in whatever place, each once in eight nights, and now and then a night has two (`rareTonight`). Never on a small job or the almanack's night. They come after the place's own on the list, and what is done of them is `happened.rare.<class>`. They are on the map from 21 m on, walls or not. Walking off ends one, at no cost.

| Id | What | What it leaves |
| --- | --- | --- |
| `cake` | a wedding that never got to its dancing: for 44 s guests come one by one to blow the candle out, the third puff has it, and whoever stands in their way turns them round; in between, steps on the floor to be danced, each with its note of the tune | pennies, 3 more for each step, a kept thing; the whole dance (14) a kindness for tonight instead |
| `cards` | three round a lamp and a game that goes to nine, three hands: another card, that will do, or let her have it (stand on one of three places). The stake is ten pennies of those found tonight, and buttons where there are none | pennies; a kept thing for two hands won; a kindness for letting her win |
| `well` | a voice that lets stones drop and then asks three things: how many that was, and two about tonight. A right one puts 30 pennies in the pot, a wrong one empties it, *I don't know* costs nothing | the pot; two right a kept thing, three right something cherished |
| `likeness` | somebody draws whoever stands still for 5 s, alone or with up to three who have to be fetched from the same part and walk where she walked | pennies, more for each; three fetched a kindness, fewer a kept thing; and the drawing hangs by the door of the Late House from then on (`drawn`: how many are in it) |

What is to be seen and read of them is in `scene`; the three places to stand on come from `choiceX` and `choiceZ`. The things themselves have a body for her (`firm` in `systems/aside.ts`): she goes round, and nobody runs against them for ever.

- **Which.** `tonights(cls, night, letters)` in `game/happenspots.ts`: two a night, never the same on two nights running, all eight within eight nights; every other night a letter instead of the second. **Where** is worked out from the abbey's own number before the first step (`layOut`).
- **A place's own.** `OWN`, by place: a third on the list every third night from the third on (`ownTonight`), done when `happened.own.<class>` is tonight's number.
- **State.** `things` in `systems/happenings.ts` (what, where, what it is up to, how far along), `Ev.Happen` (c: which, b: `Now`). What is done tonight is the number `happened.<class>` in the register (night * 4 and a bit for each), so nothing in the save had to change and nothing pays twice. Counted under `happen.<id>`.
- **Another one:** add its id at the end of `HAPPEN_IDS`, words, a place in `layOut`, a function in `systems/happenings.ts`; `TURNS` and the order in `round()` say how they take turns.
- **The test player** walks past them. `node test/bot/run.ts --night 4 --happens` does them.

## 10. Heavier by choice

Wax is reckoned in pennyweights, and there is a scale under the board. Once a candle has been put out, she may put one on; a candle put out with `n` on it gives her one more, up to five. Chosen on the board at home and on the last page (minus and plus, by mouse or key), it counts from the next night on until she takes it off again, each of the five for themselves. Tonight's (`g.run.heavy`) stays what it is, and a sitting keeps it on every stair. What she has asked for is `g.home.heavy`, through `g.commands.weigh(n)`.

- **What it does:** every one of them changes how the dead behave, and those before it stay. `ON_SCALE` in `data/nights.ts` says from how many on, `WEIGHT` holds the numbers, `onScale(g, ON_SCALE.errand)` in `game/foes.ts` asks; the lines on the board are `DOES` in `words/heavy.ts`.
  1. *Company.* Whoever notices her also wakes the nearest other pack with nothing in between (`callNext`, enemies/index.ts), one more may strike at one moment, and one in three of the crowd makes for the side where the others are not (`goesRound`, enemies/crowd.ts).
  2. *One more in every hall*, a big one or one who throws (`oneMore`, systems/level.ts), one more of the well-remembered, and one of them with two traits for certain (`leadersFor`).
  3. *Errands.* One of the small ones, badly hurt, turns its back and runs for the nearest pack that has not heard, and comes back with it (enemies/errand.ts). It is slower than she is; a blow that staggers it ends the errand; two at one time at the most, nobody twice. What the dead leave burning or lying on the floor stays half as long again (`staysFor`).
  4. *Known.* Whoever keeps the candle has the move of the second meeting from the first one on, and sooner again (`knows`, `soon` in enemies/again.ts; never twice within twenty seconds). A lamp gives back half her health, resting by it and the house behind it no more than up to half (`lampShare`).
     From three on, and on a night whose two notices weigh five or more together (`heavyNight` in enemies/more.ts), whoever keeps the candle also does something nobody sees on an ordinary one; and from her third candle with them on, each has another (`MORE_OF` in data/more.ts). They take the place of a blow, never add to one, nine seconds apart at least, 27 before the same one comes again. `Ev.More` says when one begins.
     Each of the ten has a sound of its own, put together out of what its place has baked (`audio/kits/more.ts`), and what is said to it is said aloud and not talked over (`Speech.more`). Pictures of all of them, begun, in the middle and landing: `node bench/keepers.mjs`.
  5. *Somebody walks after her* (systems/caller.ts): one of the well-remembered never loses sight of her, and finished once comes back once, stronger, in another part of the place. Only then is the name read out and paid. Nobody follows her behind the last door.
  Beside that `HEAVY` has a little of the plain kind: more health and harder blows. Nobody is any quicker, and no blow is announced any later. What the scale adds never takes one blow past 85% of her full health.
- **What it pays,** for each: 20% more pennies, 15% more years in the trade, a level on everything found, and kept and cherished things more often. From three on whatever cherished she finds is *heavy* (`Item.heavy`): its lines read one coat of wax ahead of its steps for good, and the pot asks no more for it.
- **It asks her:** after two candles in a row without going out the board says once that the scale has room, with a button that puts the next one on (`offered` in foes.ts, `sure.<class>` in the register's numbers). Whether she takes it or not, it needs two more candles to say so again.
- **Where it is seen:** under the map while there is any, and in the ledger's sums, with the most there ever was for this class in this place (`heaviest.<place>.<class>`). The register counts `heavy.1` to `heavy.5`; the deed is `scale`.
- **Try it:** `node test/bot/run.ts --heavy 5 --night 6`, bare-handed; `node test/bot/economy.ts --nights 8 --set PLAY.heavy=5` puts on whatever is to be had, night after night, with everything she has found. `node test/bot/scale.ts` makes the table in docs/BALANCE.md: every class, every place, every number. In the browser `?still&night=6&heavy=5`, and `scene=arena&heavy=5` for the big fight.

## 11. Habits

From the eighth night on some of the plainest of the dead do something they did not, one kind in each place (`data/habits.ts`, `enemies/habits.ts`; `HABITS.open` shuts all of them, `?habits=0` for one page). It is behaviour and nothing else: no more health, nobody quicker, one at a time, on the floor for a second and more, and never while whoever keeps the light is out. Each asks for something the others of that place do not.

- **The abbey: go to him.** The broad Tallowed with the yoke swings right round with it, instead of some of his lunges. The buckets go from 1.6 to 3.3 metres off: close to him, under the yoke, it is dry. Afterwards he is dizzy for 1.3 seconds.
- **The Weir: look behind the first row.** A Drowned who has to wait his turn bends over and lets the river out of his coat: long and narrow, through whoever stands before him, and it shoves.
- **The Field: keep your feet.** A Gleaner throws a whole apronful instead of one clod. It comes down in a ring round where you stood, and where you stood is dry. Whoever stands still has nothing to fear, and whoever wants to go has to go right through.
- **The School: mind who is behind you.** Two Slates have a skipping rope. One runs round you with its end while you look elsewhere, the other waits, and the rope lies on the floor between them: that is the time to turn round, or to strike either of them. Once you are between them they pull, whether you look or not. Whoever is on it trips.
- **The Round: go where it is worst.** A full row of Neighbours remembers its manners: the middle one makes way, and the two others sweep their own side, wider and further than ever. In front of the middle one there is nothing at all.

They use the skills these have already, with another shape (`TallowLunge` and `GleanerClod` as a ring, `DrownedSlap` and `SlateHand` as a line, `NeighbourSweep` twice), so there is nothing new to save, to load or to warm. Pictures: `node bench/habits.mjs`. What they do to a night: `node test/bot/habits.ts`.

Signs on snow (`paleAt` in `fx/index.ts`): a glow comes to nothing on it, so there every line has a dark bed of its own and is half as wide again, by how much snow lies under the sign. Everywhere else they are what they were.

## 12. The almanack

One set night for every date, the same for everybody: a printed leaf on the board from the second night on, "Tonight, everywhere", beside the three notices.

- **What a date is.** `leafOn(date, candles)` in `game/almanack.ts` works it out from the date alone (`2026-12-23`, the player's own calendar day, `engine/today.ts`) with whole numbers and the game's own dice: the seed, the place, a pair of conditions that go together (`PAIRS`), one to three pennyweights, one kindness, the moon, a saint and a line of advice. If the place is not open yet, it is the abbey with the same seed and all the rest. `test/home/almanack.test.ts` has forty dates written down: whoever changes `PAIRS`, `LEAF_KINDS`, `BUILT` or the order of the draws changes everybody's nights.
- **Lent.** She goes in with eight things of the almanack's (`lentThings`: by date and class), at the first level, in a night as heavy as `LEAF_NIGHT.night` whatever her own number is (`strengthOf(g)` is what everybody asks who used to ask `home.night` how heavy it is). Hers wait in `run.leaf.own`. The house is dark that night: the doors beside the lamps stay shut, so nobody buys or mends anything. `homeAgain(save)` puts her own things back on when she leaves, with what she found, and nothing lent (`Item.lent`, `o: 1` in a save) comes with her.
- **A night beside the others.** It does not make her own nights heavier, counts for no best time and opens no weight on the scale. What is written down with a night's number gets a number of the leaf's own (`stampOf`).
- **It is kinder after a while** (`LEAF_MERCY`, asked in `lateness`): after the second time out every blow is a tenth lighter for each time more, down to 0.3. Without it a careless player went out 21 times and half the dates were not finished within forty minutes; the score has lost all it can by then.
- **The score** is in pennies (`SCORE`): one for each of the dead, 15 for each of the well-remembered, 30 for each happening, up to 240 for the time, up to 150 for not going out. `run.leaf.tally` goes on when the page is opened again: the time runs on, and nobody counts twice. The first finished try of a date counts for each class and is paid, a penny for a penny; after that it is for nothing. The menu has a way home without finishing, which counts for nothing either.
- **Besides:** after 3, 7, 14 and 30 dates in all something cherished, a point, something of somebody's, a coat from Maud's pot. Three deeds: `leaves`, `leafBest`, `leafFive`.
- **Kept:** `almanack` in the save, scores by date and ClassId, the newest sixty dates; missing is none. The register has the last four weeks as a sheet of a calendar. The last page has the score line by line and a few lines to copy for a friend, with nothing in them about who is playing.
- **Try it:** `node test/bot/leaf.ts 2026-12-20 10 average`; `node bench/leaf.mjs` plays one in the page; `sandbox.html?state=bill&leaf=2026-12-23&t=11`, `state=register&leaf=almanack&past=20`.

## Balance

A plain night stays 7.5 to 9 minutes for the test player. With kindnesses the hero is stronger from the first lamp on, so the dead of later halls and nights take it back: `NIGHT` in data/home.ts is tuned with the test player taking kindnesses at random. A sitting should last a good player 30 to 60 minutes.

## How the register and the trade page are built

- **Counting.** `count(g, id)` and `best(g, id, n)` in `game/register.ts`, at the moment a thing happens. Ids are ready-made strings: `kill.<model file>`, `candles.<area>`, `kindness.<id>`, `trait.<id>`, `notice.<condition>`, `found.<item>`, `by.<class>`, and those in `C` of `data/deeds.ts`.
- **Deeds.** `data/deeds.ts` (rows with steps, what is counted, what is paid), `words/deeds.ts`, `systems/deeds.ts` (looks at one every other step, all of them when a candle is out). A finished step is an id in `register.deeds`, its night `on.<id>` = night * 10 + ClassId. `Ev.Deed` tells of it. New places and dead count by themselves once their ids are in `ids.ts`.
- **The three and the lamp.** `allThree` in `areas.ts` is the three candles and nothing else; the lamp of the Ferry School is the fourth number in `candles` and has a page of its own the first time it is turned down (`LAMP` in `words/lamp.ts`, `lampNow` in `systems/notices.ts`, the count `lampDown`).
- **Kindnesses that wait.** A deed that pays `{ opens }` keeps that kindness off the dishes until it is done (`kindOpen`).
- **Pages.** `ui/register/` (B, the lectern in the house, the last page), `ui/pages/craft.ts` (K, and from Maud's pot). The dead are printed from their models: `node tools/art/icons/build_dead.mjs`, again when a new one has a model.

## Asked After

Fifteen of the dead somebody at home would like to hear about, three in each place (`data/asked.ts`, `words/asked.ts`, `systems/asked.ts`, `askedafter.ts`). Each has two traits of the well-remembered and one thing nobody else does. Once two candles are out a slip hangs on the board with one of them; whoever takes any night in that place finds them in a hall far from the first stair. One night in five somebody is there whom nobody mentioned. Never on a small job, the almanack's night, or further down a sitting. The first time each leaves a thing had nowhere else (`data/askedgifts.ts`), later pennies, years, and one time in six something cherished. A night with nobody there is step for step the night it was before (test/home/askedafter.test.ts). To look at one: `?asked=3`; to have the test player fight them: `node test/bot/asked.ts --asked 3`.
