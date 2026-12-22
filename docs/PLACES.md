# The other places

Osmer was the first. He was not the only one who had somebody. When the valley forgot its dead, two people in it did not: they had seen what he did, and had gone up the hill and asked him how.

So there are three candles in Sallow that do not go out, and each of the three who keep them has lost a different thing by it. **Osmer lost her name. Hester Quill lost his face. Harvey Tull lost the last thing she said.** You find it out for them, one lamp at a time, and tell them, and they stop.

Everything in LORE.md holds: the dead are not evil, they are one small memory with a body round it. Their flames are the same warm flames, their bodies the same wax over the person, so that the three places are one world.

## The Weir

*Down the hill, where the river comes out of the abbey's roots.*

**Hester Quill, Who Holds the River**, the miller. Her boy Wat went into the race after a hat. She shut every sluice between the mill and the sea, so that the river could not take him any further. Eleven years of river have come down since and had nowhere to go. Everybody it ever took is standing in it, waiting to be let past.

What the lamps give back (in this order): 1. *He had her hands. Everybody said so.* 2. *He would only wear the one hat.* 3. *He had a scar through his eyebrow, from the gate of the sluice, and he was proud of it.* At the end you tell her what he looked like. *That's him. That's him, going down to the water.* And you open the last sluice.

- **Look.** Night outdoors, moon and mist. Black-green water a hand deep, wet timber, tarred boards, mossy stone, reeds, willow roots, hanging nets, hulls turned over, green glass floats, ferry lanterns on posts; warm flame only in the lamps, the hero and the heads of the dead. Colours: bottle green, tar black, bone, one verdigris copper. No ceilings: walls are river walls, palings, stacked logs, the mill's side.
- **Rooms.** The Landing (start), the Towpath (hub), three halls: *the Net Loft* (nets hung to dry like curtains), *the Drowned Lane* (a village street with water to the sills), *the Eel House* (tanks, trapdoors, a windlass); then the Race (narrow, the wheel turning beside it), then *the Wheelhouse*, a round floor under the great wheel, where she stands.
- **Water.** Some of the floor is under water: everybody but the Drowned walks at three quarters of their speed in it, fire on the ground goes out in it, and it shows rings where somebody walks. When a hall's lamp catches, its sluice opens and the water there runs out.
- **The dead.** *The Drowned* (swarm: come up out of the water where you thought nobody was, and hold on: whoever they get hold of is slowed), *the Eelwife* (keeps away and throws a net on a line that shows first; under it you cannot step, until you hit it twice or 1.2 s are over; and then she reels), *the Lockman* (big, hooded, with a boat hook two men long: a long sweep, and a pull that brings you to him).
  How they do it (numbers in `src/game/data/weir.ts`, tests in `test/enemies/weir.test.ts`): two out of three of the Drowned who would stand in water lie under it, wake for no noise, and are up in 0.85 s when she is within 3.8 m or a lamp calls. Their arms halve her speed for 1.2 s, three pairs at most, 1.7 s in all, then nobody takes hold for 2.5 s; her step, a stagger or their end undoes them. There is one net about at a time and never together with arms or a hook (`src/game/held.ts` is what has hold of her). Under it any button that walks tears at it: two blows, or 1.2 s. The Eelwife hauls twice, 2 m each. The Lockman's hook fetches her to 1.6 m, and the short blow after it is announced like the rest; from behind he takes 1.6 times as much.
- **Hester.** Tall, sleeves rolled, wet to the waist, a miller's cap, one hand on the big sluice key. *One*: she holds the floor with the key, long sweeps and the water coming in waves across it, with gaps to stand in. *Two*: the wheel starts; its paddles come over the floor in turn; the Drowned come up. She calls each of them Wat. *Three*: she lets go of the wheel and comes herself, and the water drains as she does.

## The Long Field

*Over the hill, where the wheat was.*

**Harvey Tull, Who Has Not Brought It In.** The last thing his wife Nan said to him from the bed, that August, he did not catch. He said *after the harvest*, and went out, and when he came in she had gone. As long as the harvest is not finished it is still that evening. So he has left one row standing for eleven years, and it is always that evening.

What the lamps give back: 1. *She told him the weather every morning, and was always wrong.* 2. *She kept his dinner between two plates.* 3. *She said: Leave it, Harvey. Come and sit down.* At the end you tell him what she said, and he puts down the scythe. The last row falls by itself.

- **Look.** A late August evening that will not end: a low red-gold sun, long blue shadows, dust in the light, standing wheat shoulder high, stubble, stooks, hawthorn, wattle hurdles, a cart with one wheel, a brick barn with a swayback roof, corn dollies on every gatepost. Colours: straw, rust, dusty blue, poppy red in small amounts. The brightest of the three, and the emptiest.
- **Rooms.** The Gap in the Hedge (start), the Headland (hub), three: *the Threshing Barn*, *the Stackyard* (a maze of ricks), *the Standing Corn* (you cannot see over it; what is in it moves it); then the Last Row; then *the Top Field*, a round of stubble with one row standing.
- **The dead.** *The Gleaner* (swarm: bent double, quick, picks up what the others leave and runs with it; a hit makes it drop it), *the Crowman* (a scarecrow that only moves when you are not looking at it; looks harmless), *the Mower* (big, a scythe on a shoulder, reaps in time: one, two, and the third is wide; announced).
- **Harvey.** Big, stooped, sleeveless, straw hat, the scythe. *One*: reaps in rows across the field, you stand in what he has cut. *Two*: the sun goes a little; the corn grows up round the field and he comes out of it from somewhere else. *Three*: he stops hurrying, and is much more dangerous.

- **Corn** (`game/corn.ts`). One walks through it at full speed and blows go through it, but nobody notices anybody through it. Heavy blows lay it flat, fire burns it, and a big one leaves a lane. `cornAt(g, x, z)` says how high it stands, `fell(g, x, z, r, how)` lays it down. For Harvey: `dungeon.row` is where the last row stands (middle, size), `raiseCorn(g, 0..1)` brings the corn up round the Top Field and out to the horizon in 1.6 s (it hides from 0.6 on), `endRow(g)` lets the last row fall by itself.

## How they are built

- `AreaId` in ids.ts: Abbey 0, Weir 1, Field 2. `DungeonData.area`. `generate(seed, area)`. The skeleton of the abbey (start, hub, three halls with a lamp each, a last way, a round floor) and all its rules (lamps, packs, waves, gates, chests, seal) hold in all three, so level.ts, the map, the doors to the Late House and the test player need nothing new.
- Kits: `public/assets/env/<area>.glb` beside the abbey's, by the same recipe (tools/art); only tonight's place is loaded.
- Light and air of each place: `MOODS` by area in `src/engine/mood.ts`.
- Who keeps the candle: `boss(g)` in `src/game/enemies/keepers.ts` (model and spawn by AreaId; every keeper is a system of its own that does something only when its own body is `level.boss`), and all their words in `KEEPERS`/`keeperOf(area)` in `src/game/text.ts`. The parts of a fight begin at the same shares of health for all of them, because the pins are cut into the bar. `isBoss` in `data/skills.ts` has to know the model.
- Hester: `src/game/enemies/hester.ts`, numbers in `src/game/data/hester.ts`, words in `src/game/words/hester.ts`, water in `src/fx/hester.ts`. The wave and the paddles run by a clock of their own; while they cross the floor she walks and calls, and no other blow of hers may land. Hitting her pays most while the key sticks in the floor (parts one and two) and while she feels along it (part three). test/enemies/hester.test.ts walks out of everything at the pace of wading.
- Harvey: `src/game/enemies/harvey.ts`, numbers in `src/game/data/harvey.ts`, words in `src/game/words/harvey.ts` (with `THREE`, the one page after the ending when all three candles are out for the first time: `threeNow(g)` in `systems/notices.ts`). His rows and his way out of the corn are lanes that he really runs along; each piece of a lane lands as he comes by. In the corn he goes round at 11.8 m from the middle, never past his own row, stooped until only the crown of his hat shows. Hitting him pays most after a long run (he gets his breath) and while the point sticks in the ground (part three). `level.evening` says which light the field has: 0 as always, 1 lower and redder from part two on, 2 the sun has set (`mood.ts`). He keeps the scythe on his shoulder until he has been told; then he puts it down, sits, and `endRow` lets the row fall.
- Characters: Drowned 21, Eelwife 22, Lockman 23, Hester 24, Gleaner 25, Crowman 26, Mower 27, Harvey 28.
