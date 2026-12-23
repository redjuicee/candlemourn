# A fifth place: the Round

*Written as a plan, and built since: it opens when the lamp of the Ferry School is down. Everything in LORE.md, PLACES.md and PLACES-4.md holds. AreaId.Snow, key `snow`.*

## Why there is a fifth light

Three candles, and a lamp on a landing. This is **a lamp in a window**, in the last house up the last lane of Sallow, and it was never meant to be more than one evening's.

**Perrin Lowe** carried the post for some twenty years. Every Thursday there was a letter for **Agnes Thew** at the end of the lane, and none of them was signed. She knew from the first one. He never missed a Thursday but for snow. On the night the abbot's notice had to go over the hill he took it, with a cough about; it killed him, and they brought her his bag. She wrote back, the only time (*I am coming up on Thursday to sit with you. I can do the talking*), and there was nobody to carry it.

Then the valley mislaid its dead. Agnes had put a lamp in the window for Thursday. A neighbour had lent her the light for it, off a wick that did not go out. She died old, in her chair, still expecting somebody. **What was lost by it:** Osmer a name, Hester a face, Harvey the last thing said, Miss Allbright who it is for. *Perrin lost where it goes.* He has one letter left in the bag, he has walked past the house every night, and it has not stopped snowing since. A man who cannot find a lane he walked for twenty years knocks at every other door.

What the lamps give back, in this order: 1. *He never missed a Thursday but for snow.* 2. *There were nineteen years of them, and not one was signed.* 3. *She had written back. Nobody was left to carry it.* At the end you give him her letter: *It came back up the lane with you.* He reads it, sits down on the step, and says the one thing he had been meaning to put at the bottom. Then he signs. You turn down the lamp in the window, because he is in. It stops snowing. All down the lane somebody takes their boots off.

What the last thing is that he says is never written out: he says her name, and then the page turns.

## The look

The abbey is brown, the Weir teal, the Field gold, the School pale. This one is **deep blue and one warm yellow**: a village under snow at night, a low moon behind thin cloud, big slow flakes, thick roofs, icicles, smoke, holly, and small lit windows. Snow holds the light: around every lamp a wide soft ring of gold on blue. No Christmas anywhere, no trees with balls, nobody in red with a beard. It is a Thursday.

## The rooms

| Generator | id | Name | What it is |
| --- | --- | --- | --- |
| `stair` | `lanetop` | The Top of the Lane | a stile, a finger post with snow on its arms, a post box in a wall |
| `well` | `green` | The Green | the pond frozen over, a bench, a snowman somebody gave a good hat |
| `pouring` | `smithy` | The Smithy Yard | the forge still warm, a cart on blocks, horseshoes |
| `belfry` | `gardens` | The Back Gardens | washing frozen stiff on its lines (hides what is behind, as nets do), cabbages in rows, a privy |
| `names` | `row` | The Row | a street of six cottages, doorsteps, a different knocker on every door |
| `ninth` | `stones` | The Stepping Stones | over the brook, one stone cleared of snow every Thursday |
| `keeping` | `lastlane` | The Last House | a round of snow before a gate, a low wall, the house at the back of it with the lamp in its window (26 m, like the others) |

## What is new to do there

- **Deep snow.** It lies knee deep but where somebody has walked: in it everybody small goes at 0.82 of their speed, she too. Whoever walks treads it down, so paths grow where the fight goes, and they snow over again in about a minute. A map of the ground like the Top Orchard's frost (cells of 0.4 m; the rules read it, the picture draws it). Lamps that take melt a round of it for good.
- **Ice.** The pond, the brook's edge: whoever is on it goes on sliding for a moment after stopping, and what is thrown back slides far.
- **Doors.** One in each hall. Knock (a click, or F): *Somebody opens.* A bar of yellow light falls out over the snow for five seconds, 9 m long: the dead who stand in it stop and take their hats off (hit nobody, take 1.3 times as much), and she has a hot brick in her hands for thirty seconds (deep snow does not slow her, a third less from the first blow). Once before the hall's lamp is lit and once after. Coalmen only look up. The living never come out and never speak: a hand, a light, a cat.
- **Quiet.** Snow swallows noise: they hear her at 0.75 of the usual distance, but tracks lead to her, so those who woke never lose her.

## The four dead

First numbers, before scaling. `cast`: Tallowed to Neighbours, Chandler to the Lamplighter, Tollman to the Coalman, dogs to the geese.

- **The Neighbours** (small; model 35, health 58 each). *They saw each other home.* Always three, arm in arm, in a row across the lane, and they walk as one: a sweep of 3 m that pushes and takes hold of whoever is caught in the middle (0.8 s announced, a line across). Hit the middle one hard, or finish any of them, and they let go of each other: then each is slow, lost and turns round looking for the others for 3 s, and two who find each other link arms again.
- **The Lamplighter** (thrower; model 36, health 90). *Out by six, lit by dusk, and never thanked.* Tall and thin with a long pole and a hook of flame at its end. Keeps 6 to 8 m off, sets a small light down on the snow where she stands (1.0 s, 1.6 m, burns 4 s and melts a round there), and puts out braziers and small lamps he passes; in the dark round him the others are a little quicker. Reached, he pokes: long, thin, straight.
- **The Coalman** (big; model 37, health 250). *He was always asked in and never sat down.* A sack on his back and a hat with a flap. Swings the sack down over his shoulder (1.1 s, a circle, coals roll out of it and glow for 5 s, melting where they lie), then the sack is lighter and he quicker; three swings and it is empty, and he stands and beats his hands together for 2.4 s: hit him then. Then he fills it at the snow, which does as well.
- **The geese** (fast; model 38, health 46). *Nobody ever told the geese.* Four or five in a wedge. They stretch their necks and hiss (0.7 s, a long narrow wedge on the ground) and go through in one run, wings out, then form up on the other side. One of them finished, the wedge is broken and the rest run in circles for 2 s. They are only geese and leave a feather.

## Perrin Lowe, Who Has One More

Model 39. A long coat, a bag across him, a flat cap with snow on it, a lantern on his belt, a stick. Kind, out of breath, always about to apologise. 7600 health to begin with, parts at 0.68 and 0.36.

- *One, the round.* He goes from gate to gate round the edge and delivers: letters slide out over the snow in straight lines and lie as white squares that go off when the address is read out (1.0 s). At every third gate he knocks, and two Neighbours come to see who it is. After each round he stops to read the next address by his lantern, 2.6 s: hit him then.
- *Two, the snow.* It comes down so that nobody sees three metres (never the floor signs). His lantern is a glow going round, his tracks are plain on the ground, and they lead to him: follow them, for he comes out of the white where they point. Drifts roll across in long low banks (announced, a gap in each). When he has lost the lane he stands and turns round: that is the time.
- *Three, the last one.* The bag is empty but for one. He walks at the lit window, straight, and is put back every time by the gate that will not open; swings the stick at whoever is in his way; and between tries sits down in the snow with the letter on his knee and a pencil. Hit him then. No Neighbours any more.
- *From the second time on* (again.ts): he remembers the names on the doors: six gates light up one after another, and whoever stands at the one he reads out gets a letter through her.
- *From the third time on* (`data/more.ts`): the neighbours write to each other, and he takes it over himself: strips from gate to gate across the floor, first the six that go to the next but one (a star), then the three straight across, then the star again. The same every time, so the dry places can be learned. In parts one and three.
- *On a heavy night*: he goes by your tracks. A letter on each of the last eight, the oldest first, and one more for where you are; then again from there. Not back the way you came. In parts two and three.

At the end: the letter, the step, the pencil. The lamp in the window goes down, windows down the lane go out one after another as people go to bed, and it stops snowing.

*As it is built* (`enemies/perrin.ts`, numbers in `data/perrin.ts`): 7400 health, about two minutes for the test player. One: gate, letters, three for you, reads; gate, knocks, letters, reads. Two: the snow (two banks, and between them he comes out of the white with the stick; never longer than 14 s, and at least ten seconds clear before the next), lost, letters, gate, reads. Three: three steps with the stick, the window, sits. What the picture and the sound need to know is in `game/lane.ts`: `snowing` (1 to 0 at the end), `white` (0 to 1), `wind`, `lamp`, `dark` (how many windows have gone out), the six gates and which are lit, his lantern and his tracks. The gates are `DungeonData.gates5`; without them there are six evenly round the middle of the arena lamps, and the house stands behind the one furthest from the camera.

*How it is seen* (`fx/perrin.ts`): every letter fills half of its square and has a red seal. A gate he has been to keeps a light (`been`) until he has only one letter left, so the round is there to be counted. When he reads, is lost or sits, his lantern burns up and there is a round of light to come into. In the white he is a dark shape in the middle of the glow. At the end he looks at the window until her letter is given to him (`Commands.told`, from the last of the three things she says), and the snow goes off the step he has been told to mind all these years (`step`, `seatX`, `seatZ`, `seatRot`): he signs in the snow, gets up, and sits down on it. The picture goes to the last house (`HOUSE_AT` in `engine/camera.ts`).

## The words

Plain, dry, tender, a little short of breath. Somebody who has talked to dogs over gates for twenty years and to one woman hardly at all.
- Cut in the stile: *Mind the step. It is under there.* On the box: *Collected Thursdays.* On the smithy: *Shut for the weather. Knock anyway.*
- Him: *Sorry. Sorry. Only me.* / *Is this the Lowes'? No. That would be me.* / *I had it by heart. I had the lane by heart.* / *There is a light. There is always a light. I will just get this done.*
- Finished: *Hetty Maddern, who saw them home, and went back for a glove.* *Amos Kettle, who lit the lane, and walked it in the dark.*
- Ida, once: *Snow over there, was it? He'd not have liked that. Whoever it was.*

## What is ready at home and in the ear

- **Names** `words/snow_dead.ts`, at the very end of FINISHED, so that nobody elsewhere changes number. **Said at home** (`words/house.ts`, `remarks.ts`): `thaw` once the way there is open and she has not been, `snow` once she has, `perrin` when he is in, `known.snow` the second time. A fog, no moon and a warm night are called something else up the lane (`conditionIn` in `words/nights.ts`).
- **Three to ask after**: `eunice`, `jonas`, `binns`, the last three of ASKED, each with a quirk of their own (`arm`, `lamps`, `coat`) and a thing of their own (`askedgifts.ts`).
- **The page after the lamp** (`WINDOW` in `words/lamp.ts`, picture `window` in `ui/story/plates.ts`), the first time candles[4] is 1.
- **Sound** `audio/kits/snow.ts` and `snow.sounds.ts`: deep snow creaks and a trodden path does not (`snowAt`), a door is `Ev.Knock`, one Neighbour finished and the others call; at the end six pairs of boots, then her song. `audio/music.ts`, `round`: a walking bass, and a tune that stops at its eighth note until her song has been sung through; then it is whistled once with the ninth.
- **Paper**: five deeds (`DEEDS_SNOW`), the lane on the map of the parish, snow and ice on the large map, likenesses 17 to 21.
- **Open since the evening of Dec 23**: `AREA_COUNT`, `AREA_KEYS`, `BUILT` brought all of that with them. The supper does not ask for the fifth light; `allFour` does (whoever has done it keeps it); the picture of everybody hangs once the first four are done; the almanack has the Round from Dec 25 on, so that a date that has been read stays what it was; nobody of the Round comes to the Wake (`modelsOfAll`).

## Who does what

1. **Generator** (`src/world/snow.ts`), doors as `DungeonData.doors5: PointSpec[]`, ice as a mask `ice`, the round floor at the end with six gates as marks. Kit `kit_snow.glb`, textures `snow_*`. Snow on the ground (`engine/snow.ts`), falling flakes, mood.
2. **Bodies** 35 to 39. 3. **The dead** (`enemies/snow.ts`, `data/snowdead.ts`, `world/snowcast.ts`), the snow's rule (`systems/snow.ts`), doors (`systems/knock.ts`), ice. 4. **Perrin** (`enemies/perrin.ts`, `data/perrin.ts`, `words/perrin.ts`, `fx/perrin.ts`).
5. **Words** (`words/snow.ts`), register, map of the parish, deeds. 6. **Sound and song.** 7. **Last, one alone**: `AREA_COUNT`, `BUILT`, saves (a fifth number in `candles`, missing means 0), the board, balance, three more people asked after.

Skill ids 135 to 147: NeighbourSweep, NeighbourHold, LampLight, LampPoke, CoalSack, CoalEmber, GeeseRun, PerrinLetters, PerrinKnock, PerrinDrift, PerrinStick, PerrinGates, PerrinLast. Events: `Ev.Knock` 69 (a: who, b: which door, v: how many took their hats off; c: 0 opened, 1 shut).

## Built: the dead, the snow and the doors

Numbers are in `data/snowdead.ts`, what they do in `enemies/snow.ts`, who stands where in `world/snowcast.ts` (always by threes, also when a pack comes in smaller), the map in `systems/snow.ts`, ice in `systems/movement.ts`, doors in `systems/knock.ts`, the brick in `systems/brick.ts`, what is seen of it in `fx/places/round.ts`.

- A row goes one behind the other where three abreast do not get through. Hit hard is a stagger of the middle one, or 0.3 of its health in one blow. A pair sweeps two thirds as wide and takes nobody by the arm.
- The three swings of a Coalman's sack are announced 1.1, 0.95 and 0.8 seconds ahead.
- What a wedge of geese does is on the floor in three pieces, each due as they get there; whoever has been hit by one is not hit by the next.
- Neighbours, Lamplighters and geese take their hats off, the big one only looks up. Whoever walks into the light later does the same for as long as it falls.

## Built: what lies round it

- The wall of the last floor is a circle (12.75 m, `bend` in `world/snow.ts`; wall style `round` lays none of its own) and its gates stand in it. What is behind it is no floor.
- Over the walls the snow lies as deep as inside, on the same map (`laySnow`), so ways can be trodden there too: to every door, from every cottage in the fields, and two runners of a sledge here and there. `most` stays 0 there.
- Hedges between the fields, a dozen cottages with somebody still up, trees; nothing that would stand before a floor.
- Roofs: `cot_hip_l/r` round the corner of a house, `cot_nook_l/r` into the corner of a yard, instead of the last two metres of wall.
- The lamp in the last window throws a bar over the floor nearly to the way in (`fx/perrin.ts`), and goes down with `lane.lamp`. The flakes follow `lane.snowing`.
- Deep snow slows whoever is about to tread in it (`snowBefore`, 0.3 m before the body), since what is under a foot is trodden already. The test player is slowed for about 14% of a night.
- The Lamplighter puts out torches within 2.6 m of him (`enemies/dark.ts`); within 4.5 m of one that is out the others are 1.12 times as quick. The hall's lamp lights them all again. A lamp in a window is somebody's and he leaves it.
- Beside the School (docs/BALANCE.md): a little kinder, on a plain night and with two on the scale.
