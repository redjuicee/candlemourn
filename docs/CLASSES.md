# The five

Who goes in tonight. All of them were sent for by the same notice, on the same evening eleven years ago: Osmer asked for **a whole funeral**. One to sit up, one to ring, one to dig, one to tell the bees, one to go round the doors. None of them came back out remembering that they had ever been anybody's. Ida brought all five up, in the years when things were left on the step of the Late House, and she sits up for all five. So her evenings are true for whichever of them is listening: *a small one who only slept if somebody sat up*. Nobody ever says there is more than one.

| | Fights | Close or far | What it has to do with Sallow |
| --- | --- | --- | --- |
| **The Mourner** | blows feed the lantern, the lantern feeds everything | close, quick | sits up with them |
| **The Ringer** | marks everybody with a hum, then bursts it | close, slow, tough | Linnet was afraid of the bells, so he had them stopped |
| **The Sexton** | opens the ground and shuts it again | middle | her grave is dug and was never used |
| **The Teller** | a swarm that does the work | far, fragile | nobody told the bees; the abbey's good candles were their wax |
| **The Bidder** | company that walks along and takes the blows | middle, weak alone | nobody was ever asked to her funeral |

Everybody has the same bar (`Bar` in `src/game/ids.ts`): left button, right button, Q (level 2), W (3), E (4), R (5), Space (a step), 1 (Chrism, the same for all). Everybody's R burns the whole lantern, at least 40, and leaves them in the dark a while, like Dawnfall. Everybody carries the lantern: Flame is the one fuel, light is how much of it there is.

**Balance.** A night is as long and as hard for each of them: about 7 to 9 minutes for the test player, about a minute and a half for Osmer, and between the Mourner's worst and best in `docs/BALANCE.md`. Damage on one body with everything running should end within 15% of hers at the same level; in a crowd each may shine in its own way. Numbers start in `src/game/data/<class>.ts`.

**To be told apart in one glance.** Each has a silhouette and one colour of its own, on the body and in the effects. Warm orange heads are always the dead. None of the five may use the orange of the enemies' warnings for its own marks on the floor.

| | Colour | Silhouette |
| --- | --- | --- |
| Mourner | madder red, fire | long hooded coat, thin hook, lantern in the hand |
| Ringer | verdigris and brass, pale gold rings | broad, short cape, leather ear flaps, a pole with a bell as big as a head; lantern on the belt |
| Sexton | wet earth and moss, green-grey ash | bent, wide hat, rolled sleeves, a long spade; lantern on the hat's brim or chest strap |
| Teller | straw and black, honey gold sparks | bee veil under a broad straw hat, skirts, a straw skep on the back, a long iron key; lantern on the hip |
| Bidder | black and bone white, cold white | tall, top hat with crape ribbons falling behind, tailcoat, tall ribboned staff; lantern on the staff's hook |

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

## Choosing, and what is kept

- The first time, a page asks *Who goes in tonight?* before the first night: five of them, name, what it plays like, what it has to do with Sallow. The Mourner stands in the middle and is chosen already, so one press goes on.
- In the Late House: five coats on five pegs by the door. Clicking them opens the same page. Whoever is out keeps their night; another one's night goes on where it was, or begins.
- One save (`src/game/save.ts`, version 2). Everybody shares the cupboard, the pennies and Ida's evenings. Each has worn things, bag, bundle, shelves and nights of their own. An old save is the Mourner's, whole.
- A weapon belongs to one class (`Item.cls`). It can lie in anybody's bag and in the cupboard, and be sold, strengthened and changed by anybody; only its own can hold it. What is found is always for whoever is out.

## Who owns which file

A class: `src/game/player/kits/<class>.ts`, `src/game/data/<class>.ts`, `src/game/words/<class>.ts`, `src/fx/kits/<class>.ts`, `src/audio/kits/<class>*.ts`, `src/ui/kits/<class>.ts`, `test/combat/<class>.test.ts`. The interface of each is in the `kit.ts` beside it. Everything else belongs to somebody else: ask, or make the smallest change that every class could use, in a commit of its own.

Clips: a hero's clips have the Mourner's names by place on the bar: `reap1..3` the left button, `lance` the right, `censer` Q, `snuff` W, `vigil` E, `dawnfall` R, `dash` Space, `drink` 1, beside idle, walk, run, hit, death.
