# The six

Who goes in tonight. All of them were sent for by the same notice, on the same evening eleven years ago: Osmer asked for **a whole funeral**. One to sit up, one to ring, one to dig, one to tell the bees, one to go round the doors. The sixth nobody had put on it, because nobody ever writes that one down: there is a knock at the back door, and everybody knows. None of them came back out remembering that they had ever been anybody's. Ida brought all six up, in the years when things were left on the step of the Late House, and she sits up for all six. So her evenings are true for whichever of them is listening: *a small one who only slept if somebody sat up*. Nobody ever says there is more than one.

| | Fights | Close or far | What it has to do with Sallow |
| --- | --- | --- | --- |
| **The Mourner** | blows feed the lantern, the lantern feeds everything | close, quick | sits up with them |
| **The Ringer** | marks everybody with a hum, then bursts it | close, slow, tough | Linnet was afraid of the bells, so he had them stopped |
| **The Sexton** | opens the ground and shuts it again | middle | her grave is dug and was never used |
| **The Teller** | a swarm that does the work | far, fragile | nobody told the bees; the abbey's good candles were their wax |
| **The Bidder** | company that walks along and takes the blows | middle, weak alone | nobody was ever asked to her funeral |
| **The Sin-Eater** | eats what the dead have done and carries it: hits harder, is hit harder | close, risky, for good players | bread was put out for her at the back door, and Osmer took it in again |

Everybody has the same bar (`Bar` in `src/game/ids.ts`): left button, right button, Q (level 2), W (3), E (4), R (5), Space (a step), 1 (Chrism, the same for all). Everybody's R burns the whole lantern, at least 40, and leaves them in the dark a while, like Dawnfall. Everybody carries the lantern: Flame is the one fuel, light is how much of it there is.

**Balance.** A night is as long and as hard for each of them: about 7 to 9 minutes for the test player, about a minute and a half for Osmer, and between the Mourner's worst and best in `docs/BALANCE.md`. Damage on one body with everything running should end within 15% of hers at the same level; in a crowd each may shine in its own way. Numbers start in `src/game/data/<class>.ts`.

**To be told apart in one glance.** Each has a silhouette and one colour of its own, on the body and in the effects. Warm orange heads are always the dead. None of the six may use the orange of the enemies' warnings for its own marks on the floor.

| | Colour | Silhouette |
| --- | --- | --- |
| Mourner | madder red, fire | long hooded coat, thin hook, lantern in the hand |
| Ringer | verdigris and brass, pale gold rings | broad, short cape, leather ear flaps, a pole with a bell as big as a head; lantern on the belt |
| Sexton | wet earth and moss, green-grey ash | bent, wide hat, rolled sleeves, a long spade; lantern on the hat's brim or chest strap |
| Teller | straw and black, honey gold sparks | bee veil under a broad straw hat, skirts, a straw skep on the back, a long iron key; lantern on the hip |
| Bidder | black and bone white, cold white | tall, top hat with crape ribbons falling behind, tailcoat, tall ribboned staff; lantern on the staff's hook |
| Sin-Eater | soot and pewter, a sour plum lining | broad, a long patched cloak, a flat cap, a blackthorn, a big maple bowl held close; lantern behind the hip |

## The Ringer

Hum: a mark on a body, 0 to 3, that fades 5 s after the last. Kept in the kit's own array and drawn as pale gold rings shaking round the body, one per hum.

- **Toll** (left). Two wide swings and an overhead one that rings. Slower and heavier than Reap (about 0.6, 0.6, 0.85 s). Each hit adds a hum and feeds Flame.
- **Peal** (right, 12). A ring of sound 5 m wide runs out from the bell. Everybody in it is hurt a little; every hum bursts for a lot, and splashes those close by. The moment of the class: it must feel enormous at three hums on ten bodies.
- **Passing Bell** (Q). Hangs a bell in its frame where he stands, 7 s. Tolls every 1.1 s: a little damage and one hum to everybody within 3.2 m.
- **Half-Muffled** (W). 2.5 s: 65% less damage taken, cannot be pushed, walks at 80%. What was held back goes out in one ring at the end, never less than a decent blow.
- **Sally** (E). A rush of up to 7 m with the bell in front; carries along whoever is in the way, ends in a slam that stuns for 0.8 s. A wall ends it early, and harder.
- **Nine Tailors** (R). Nine tolls in 3.6 s, each wave wider than the last (2.5 to 9 m), while he walks at half speed. Each leaves a hum; the ninth bursts them all.
- **Backstroke** (Space). 3.4 m, one charge more slowly refilled than Wickstep's two (or two slow ones: whichever plays better); hums on whoever he goes through.
- `longHum`: hums last twice as long and go up to 5. `walkingBell`: the Passing Bell follows along. `lastToll`: somebody finished while humming gives his hums to the nearest two.

## The Sexton

- **Dig** (left). Two cuts and a stamp that jolts everybody within 1.8 m. Feeds Flame.
- **Spadeful** (right, 10). Hot ash in a cone 5 m long: some damage, burning for 2 s, slowed for 2 s.
- **Open Grave** (Q). Opens where he points, up to 8 m away: a pit 1.9 m wide, 9 s, three at most (the oldest shuts). The dead who come to its edge are dragged in and stick there, waist deep: slowed to a crawl, hurt all the while. Heavy ones are only slowed. Osmer walks through.
- **Headstone** (W). Rises 1.2 m ahead with a jolt. A Fighter on her side with health of its own: the dead near it go for it instead. 7 s or until it is broken; then it bursts.
- **Lych Way** (E). The old road breaks open in a line 10 m long: thrown up, hurt, and pulled a little towards the nearest open grave.
- **Fill Them In** (R). One big grave opens round him (4.5 m) and it and every other one shut: enormous on whoever is inside. Good with none open, much better with three.
- **Go Under** (Space). Sinks, comes up 5 m on. Nothing can touch him. Leaves a small hole that slows for 2 s.
- `deepGrave`: the pits pull from 4 m. `secondStone`: a broken stone stands up once more. `sharedPlot`: each one shut in heals him 2%.

## The Teller

- **Tell** (left). From a distance: a line of bees flies to whoever is meant (they bend after him), up to 9 m; two small knocks and a third that sends three. Starts by itself when the target is inside 7.5 m with a clear line. Less damage than a blade, never out of reach. A little sting stays: 2 s.
- **Smoke** (right, 10). A cloud where she points, 2.4 m, 4 s. Slows a little and marks for 5 s: her bees hit the marked 35% harder and go for them first.
- **Skep** (Q). Sets a straw hive down where she stands, 9 s, two at most. Bees fly from it to the nearest within 5 m, twice a second.
- **Honey** (W). Throws a comb: a puddle 2.6 m wide, 6 s, 65% slower. Whoever is burning or smoked in it is stuck.
- **Black Ribbon** (E). On the one she points to: the swarm settles on him, 5 s of hard stinging; when he is finished it goes on to the nearest with the time it has left plus two seconds, up to six times.
- **The Queen** (R). Comes down where she points, 3 s: everybody within 5.5 m is drawn to the middle and stung harder and harder; her hives all send there.
- **Drift** (Space). 5 m as a cloud. The ones she passes are stung, and three bees stay and go for the nearest.
- `moreBees`: Tell sends one more each time. `newHive`: whoever is finished under a Black Ribbon leaves a small hive for 4 s. `winterHoney`: she heals 3% a second in her own honey.

## The Bidder

The company is the class. **Guests** are Fighters on her side (`ModelId.Guest`), with health, a walk and a blow of their own.

- **Knock** (left). A rap with the staff, 2.6 m, two and a push. Weak. Whoever is knocked is *named* for 6 s: every guest goes for that one, and hits it 30% harder. Feeds Flame.
- **Ask** (right, 20). A guest comes out of the dark beside her. Four at most, and stays until he falls; a fifth ask heals them all instead. She begins the night with two.
- **Lift Together** (Q). All guests rush where she points and heave: 2.6 m, thrown up and stunned for a second. More of them, more damage. None there: the staff's own small blow.
- **Close Ranks** (W). 4 s: the guests stand round her and take 80% of what is meant for her, and are 50% harder to hurt.
- **Black Horse** (E). The hearse horse comes out of the dark behind her and runs 14 m along the line, through everybody. Big damage, flung to both sides.
- **The Whole Village** (R). Eight more guests for 10 s, all of them quicker.
- **Excuse Me** (Space). 4.5 m; if a guest stands about where she points, they change places.
- `oneMore`: five. `warmWelcome`: each blow of a guest gives a little Flame. `longFarewell`: a guest who falls bursts and stuns the nearest.

**Guests and the dead.** At most 13 on her side at once, however it is reached. They count towards 60 on the screen in the speed test. No flame on them, ever; linen shirts, black coats, a white band on the arm, a cold pale ring under each. They have no outline when pointed at and never take a click. They leave a gap for her to walk through and never block a door: she passes through her own.

**What the dead do about them** is in `game/enemies` for every ally alike (guests, headstones): one of the dead picks somebody on her side when that one is nearer than she is or has just hit it, and keeps to it a while; their blows hurt whoever of her side stands in the shape. The right to strike (tokens) is shared by all of them, so more company never means more blows in the air. Osmer always means her, but his blows hurt everybody.

## The Sin-Eater

They. Bread and beer are handed over the body, sixpence with it, and what the dead one did is eaten and carried off. Then the bowl is burned. No one in Sallow would look at them in the street, and everybody sent for them. Ida always gave them a chair. Tender and dry; never disgusting, and nobody's religion is mocked.

**Sins** are the class: 0 to 12, one small dark mote round them for each, and a bowl beside the Flame that fills. Each is 5% more damage from them and 3% more to them. From nine on they walk a tenth slower and the edges of the picture darken. Out of a fight for 3.5 s, one goes off every 6 s. The numbers everybody asks for are in `player/sins.ts`; `damage.ts` multiplies by them, fire included.

- **Say Grace** (left). A blackthorn: two taps and a heavy third that eats one from everybody it hits. Feeds Flame.
- **Crust** (right, 10). Thrown up to 9 m; breaks on the first and goes on to three near him. Whoever had some *owes* for 6 s: finished in that time, two sins and 2% health.
- **Second Helping** (Q). The bowl is held out: everybody within 6.5 m is drawn in and stumbles, a sin from each. The big ones hardly move.
- **Let It Lie** (W). Half of what they carry goes down as a dark loaf where they point. It lies for 5 s; whoever comes near carries it for 5 s, slowed and hurt by how much it was, and passes it on once when finished.
- **On My Head** (E). 3.5 s: 70% less, and every blow becomes a sin. At the end, or on a second press, all of it goes out in a ring by how much was meant for them.
- **The Whole Table** (R). Eleven metres of table are laid through them. All along it they sit down for 1.6 s, the big ones too, the keepers not; then all is eaten at once, by Flame and by sins, which are then none. 3% health for each who sat, eight at most.
- **Leave the Table** (Space). 4 m. A chair on its side stays 2 s, and the dead go for it.
- Their five cherished effects are finds (`FIND_IDS`), because the 32 bits of the old list are taken: `sixpence`, `owesToo`, `fullBowl`, `thirdHelping`, `noWaste`.

`ModelId.Table` is the table, the chair and the loaf in one file; `data/eater.ts` says which clip is which.

## Another way of doing it

Everybody has a second way of doing each of the five between the left button and the step: thirty in all. A way is another way to *play* the skill, about as strong as the first. It opens by using the skill among the dead (`WAY_NEEDS` in `data/ways.ts`), is said once ("There is another way of doing that."), and is chosen on the third page of the skills, at home or on the first stair, never in a fight. The bar shows a small mark on a skill done the other way, and its label has the other words and figures.

**How it hangs together.** `ps.way[bar]` is 0 or 1; kits read the same array as `way[Bar.x]` from `player/way.ts`. A kit says what its ways cost in `Kit.ways` (by place on the bar; `null`: there is none yet, and the page leaves it out). Everything else about the skill stays where it was: its place, its id on the bar, its cooldown slot, what finds, knacks and kindnesses do to it. What a way does to somebody, leaves lying or tells the effects goes under its own number (`SkillId.LanceWay` to `TableWay`), so effects and sounds never have to ask. `Ev.Way` says one is open (c 0) or chosen (c 1); `Ev.WayDone` is for what an impact can't say. `game/ways.ts` has opening, choosing and saving (`ways`, a bit for each place, for each class, from version 9 of the save). For trying: `?ways=right,q` or `all` with `?still` or `?bench`, `--ways` with both test players, `takeWays(g, ...)` in a test.

### The Mourner's

`player/kits/mourner_ways.ts`, numbers in `data/ways_mourner.ts`. Blue where the first are red.

- **Leave It In** (right). The wick stands in the ground and burns there; pressed again it comes home for nothing, through everybody on the way. Box of Three throws two short ones beside it.
- **A Turn Round the House** (Q). The censer goes round her on its chain while she does something else. Who stands inside the chain is passed over.
- **Lights Out** (W). Pinches out one flame: he can't see and hits whoever is next to him, his own too. The great ones only miss more.
- **Keep My Place** (E). A candle that lures; each press after that she and the candle change places, with a small blast at both ends. The skill rests once the candle is out. More candles (A Row of Candles, the twin) stand beside it and stay.
- **Small Mornings** (R). One small dawn under each of the nearest. Nobody pays for more than two of the others'.

### The Ringer's

`ringer_ways.ts`, `data/ways_ringer.ts`, `game/hush.ts`. Heather where the first are gold; copper would lie too near the red of a warning.

- **Down the Lane** (right). One narrow stroke that comes back off the walls and bursts whoever hums.
- **On Your Back** (Q). The bell on his back tolls at every third step, and not when he stands.
- **Hush Now** (W). A round of leathers on the ground: nobody in it throws, he is hurt less there, hums don't fade, and it ends in a ring of what it took.
- **Up the Rope** (E). Over everybody and down where he points.
- **Cast in One Piece** (R). He stands and rings nine; a hard blow stops him. Every stroke he finished stays on him and takes most of one blow.

### The Sexton's

`sexton_ways.ts`, `data/ways_sexton.ts`. The pale blue of frozen ground where the first are moss.

- **Up to the Waist** (right). Wet earth instead of hot ash: nothing burns, but the small ones stand in it for 2 s, and Dig bites them 50% harder. The big ones wade. Good Soil holds them a second longer.
- **A Trench** (Q). Three small graves side by side across the way he looks; two trenches at most. Everything that works on a grave works on each.
- **Send It On Ahead** (W). The stone runs 8.5 m, takes the small ones along and breaks where it stops: at the end, at a wall, or at one who keeps a candle. It draws nobody and takes no blows for him.
- **The Old Road** (E). Opens with 70% of the blow and lies there for 6 s: he is 45% quicker on it, they are slowed and carried to its far end.
- **Everybody Up** (R). Nothing opens round him. Eight shoves from below, one more for every twelve finished tonight, 22 at most, each under whoever near him has had the fewest. Nobody gets more than four. Graves that are open stay open; Dig It Again leaves the first two open where they came up.

### The Teller's

`kits/teller2.ts`, numbers beside the first ones in `data/teller.ts`; whom the dead have lost sight of is `player/unseen.ts`. Green where the first are gold.

- **Round Yourself** (right, 14). Smoke drawn round herself, 4 s: the dead go on to where they last saw her and raise no hand (`player/unseen.ts`, read by `enemies/mind.ts`). The first of her bees to arrive hits 70% harder, tells on her, and carries the smoke along: everybody within 2.4 m of him smells of it.
- **On Your Shoulders** (Q). The hive on her back, 9 s: two bees every 0.55 s to the nearest within 6 m, and whoever comes within 2 m has them in his face, slower and pushed off.
- **All Over** (W). Honey on herself, 6 s: half of every blow stays in it; whoever strikes her by hand sticks for 2 s and is stung. Her ring, the Sticky Hood and Comb and All work on it.
- **A Bow Between Two** (E). Tied to him and the nearest, 6 s: 55% of every blow one of them takes from her side the other takes too, once; it is 3.6 m long and pulls. When one is finished the free end goes to the next, up to six times. With nobody to tie him to he feels 30% of it again.
- **Lady at Your Side** (R). The Queen flies with her for 8.5 s and stings whoever the pointer means three times a second, then up to six more from one to the next, and draws them to him; the last time four times as hard. The hives send there.

### The Bidder's

`kits/bidder2.ts` and `kits/guests.ts`, numbers in `data/bidder.ts`. Ivory where the first are cold.

- **The Big Cousin** (right, 20). One great guest instead of four: 3.8 times the health, slow wide blows. Asked again he comes down with both fists where the Bidder points and has a third of his health back. Fallen, the next is 5 s on the way. `oneMore` and And Your Sister bring a second. What he does to a keeper of a candle counts 2.6 times (`keeper`): four small ones never let one alone, and with him alone a keeper took 132 s instead of 80, with five on 194 instead of 102. Now 75 and 111.
- **Up You Get** (Q). They carry him for 4.5 s: faster, through everybody, 60% of every blow doesn't reach him, and their feet do the rest. A second press, or the end, sets him down with a heave.
- **Side by Side** (W). A row, never fewer than five (neighbours step in at half a guest), walks 10 m ahead for 4.5 s and pushes along whoever is small enough.
- **In the Saddle** (E). He rides for 3 s where he looks, 10.5 m a second, over everybody once every 1.1 s. Only the step gets him down sooner.
- **One by One** (R). For 20 s every knock that lands brings one more out of the dark beside the one who got it, blow first, for 4.5 s.

### The Sin-Eater's

`kits/eater2.ts`, numbers in `data/eater.ts`. The green of old copper where the first are plum.

- **Crumbs** (right, 11). Broken over the ground, 2.2 m wide, 4 s, three at most: whoever comes to it sits down to eat for a second, once, and owes.
- **Your Round** (Q). The bowl poured out over everybody within 4.6 m: harder by every sin it held, and then it is empty. They all owe for it, so it comes back from those who are finished.
- **Have Some of Mine** (W). Half of what they carry goes into the one they point to. He goes in among the others, and after 2.6 s, or when he is finished, he goes off. With nobody there it costs nothing.
- **On Theirs, Then** (E). 4.5 s: 60% less, and each blow falls on the heads of the five nearest the lantern lights, with 40% of what was meant. The fuller the lantern, the farther.
- **Table for One** (R). A small round table stands 12 s. Whoever dies within 4.4 m is eaten: a sin, 3% health, and it goes round the table by Flame and by sins.

### Weighed

The average test player, twelve nights each (`node test/bot/run.ts --class <c> --ways <w> --seeds 12 --who average --levels 0`): the middle night, and Osmer.

| | the first | right | Q | W | E | R | all five |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Mourner | 7:40, 1:53 | 7:18, 1:42 | 7:14, 1:43 | 8:04, 1:46 | 7:35, 1:32 | 7:42, 1:50 | 7:16, 1:33 |
| Ringer | 7:32, 1:26 | 7:12, 1:18 | 7:43, 1:43 | 8:01, 1:43 | 7:35, 1:30 | 7:27, 1:27 | 7:19, 1:23 |
| Sexton | 7:55, 1:49 | 7:37, 1:47 | 7:54, 1:52 | 7:54, 1:42 | 8:02, 1:51 | 7:30, 1:46 | 7:25, 1:39 |
| Teller | 7:51, 1:25 | 8:17, 1:40 | 7:21, 1:17 | 7:56, 1:43 | 8:29, 1:35 | 7:51, 1:25 | 7:50, 1:16 |
| Bidder | 8:14, 1:28 | 8:07, 2:01 | 8:16, 1:30 | 8:33, 2:02 | 8:26, 1:44 | 7:54, 1:29 | 7:23, 1:53 |
| Sin-Eater | 7:07, 1:39 | 6:48, 1:43 | 7:04, 1:55 | 7:25, 1:48 | 7:03, 1:49 | 7:07, 1:46 | 6:51, 1:39 |

At most one of the twelve fell in any of these (the Mourner and the Ringer; the Sexton, the Bidder and the Sin-Eater never). The Teller falls once in three nights, the first way or the other.

## Choosing, and what is kept

- The first time, a page asks *Who goes in tonight?* before the first night: six of them, name, what it plays like, what it has to do with Sallow. The Mourner stands third and is chosen already; the Sin-Eater stands last, by the back door, so one press goes on.
- In the Late House: six coats on six pegs by the door. Clicking them opens the same page. Whoever is out keeps their night; another one's night goes on where it was, or begins.
- One save (`src/game/save.ts`; the sixth came with version 8). Everybody shares the cupboard, the pennies and Ida's evenings. Each has worn things, bag, bundle, shelves and nights of their own. An old save is the Mourner's, whole.
- A weapon belongs to one class (`Item.cls`). It can lie in anybody's bag and in the cupboard, and be sold, strengthened and changed by anybody; only its own can hold it. What is found is always for whoever is out.

## Who owns which file

A class: `src/game/player/kits/<class>.ts`, `src/game/data/<class>.ts`, `src/game/words/<class>.ts`, `src/fx/kits/<class>.ts`, `src/audio/kits/<class>*.ts`, `src/ui/kits/<class>.ts`, `test/combat/<class>.test.ts`. The interface of each is in the `kit.ts` beside it. Everything else belongs to somebody else: ask, or make the smallest change that every class could use, in a commit of its own.

Clips: a hero's clips have the Mourner's names by place on the bar: `reap1..3` the left button, `lance` the right, `censer` Q, `snuff` W, `vigil` E, `dawnfall` R, `dash` Space, `drink` 1, beside idle, walk, run, hit, death.
