# A fourth place: the Ferry School

*A plan, on a branch. Nothing here is in the game, and it is not in `BUILT`. Everything in LORE.md and PLACES.md holds.*

## Why there is a fourth light

Osmer was asked by two people, and there are three candles. That stays true. This one is not a candle. It is **the landing lamp of the school on the far bank**, and nobody ever asked for it not to go out.

One November, when the valley had already mislaid its dead and Hester had shut the top gate (*only for now*), the river came up over the school's landing. **Miss Allbright** counted nine children into the ferry and hung out the lamp, so that they would see where the landing was. The wind had it out twice. Then Hester came by on the river road with something alight under a bowl, and lent her a flame. A flame is one thing however many wicks it stands on. So the lamp does not go out either, and Hester never knew that she had left one there.

**What happened.** They all got home. Gil Oakes, the ferryman, put them off at the mill stair, because it was drier, saw them up the lane, and rowed back to tell her so. He never learned to swim. He said it would look like doubt.

**What she lost by it.** Osmer lost a name, Hester a face, Harvey the last thing that was said. *Miss Allbright lost who it is for.* She thinks it is for a child. There are ten names in her register and there were nine in the boat, so there is one still out. (The tenth is Wat Quill. He was dead by then, and she had forgotten it with everybody else.) So the register stays open and it has been that afternoon ever since. The children are grown up. One of them has a shop.

What the lamps give back, always in this order:
1. *There were nine in the boat. She counted them twice.*
2. *The tenth was Wat Quill, and he had not been to school since the summer.*
3. *They were all home by six. Gil Oakes was rowing back to tell her.*

At the end you tell her: *All nine. He was coming to say so.* She says: *Gil. It was Gil who was late.* She rules a line under the register, and you turn down the lamp. Over the dark, on the other bank, nine windows come on, one after the other, and then one more at the ferry house.

**Nobody here is a child.** The dead of the school died old, in their beds, a mile off. They are small because the last person who remembered them had sat behind them. No line, scene or body may say or show anything else, and no line blames Hester.

## The look

Four o'clock in November, river fog. The other places are dark, silver and gold; this one is **pale**: white air, bodies dark against it, warm windows. Colours: chalk, slate blue, ink, wet brown, one red (the ferry's bell post, the margin line, a mitten). Limewashed boards, tall windows, tarred floors worn pale between the benches, a stove, a globe with the sea rubbed off by thumbs, coats on low pegs, wet boots in pairs, copybook lines on every board, piles and planks outside with the river going by under them. No ceilings: walls are boards, windows, the coat rail, the quay. When a hall's lamp takes, the fog draws off from it and the windows of the other bank show.

## The rooms

The abbey's skeleton as always. Generator's name, place id, what the player reads:

| Role (abbey's name) | id | Name | What it is |
| --- | --- | --- | --- |
| start (`stair`) | `stage` | The Far Landing | planks, the red bell post, a bench facing the river, an upturned hull |
| hub (`well`) | `yard` | The Yard | cobbles, a pump, a low wall, hopscotch in chalk that goes up to nine and has a tenth square drawn beside it |
| hall 1 (`pouring`) | `infants` | The Little Room | low benches in a ring round the stove; everything at knee height; mittens drying |
| hall 2 (`belfry`) | `cloaks` | The Coat Room | a long L of pegs and coats like curtains (they veil, as nets do); ten pegs, nine empty, one cap |
| hall 3 (`names`) | `longroom` | The Long Room | benches in straight rows with one middle aisle and two side ones, the high desk, the board |
| way (`ninth`) | `causeway` | The Boards | a narrow plank way out over the river, a lantern every few steps, one plank new |
| keep (`keeping`) | `lamphead` | The Lamp | a round deck of planks on piles, 13 m or so as in the others, the landing lamp on its post in the middle |

Halls may be done in any order. Rows leave aisles of 2.2 m and a gap at both ends, so that a big one gets through and nobody is ever cornered.

## What is new to do there

- **The bell rope.** One in every hall, by the way in. Pull it (press on it like on a chest) and *everybody sits down*: the nearest bench, or where they stand, for 4 s. Whoever sits takes 1.4 times as much and hits nobody. Once before the hall's lamp is lit and once after. A Monitor does not sit, and one ring of his bell gets the others up. The keeper does not mind it.
- **Fog.** The dead notice you at 0.7 of the distance, and you see them as dark shapes first, eyes second. A lamp clears its hall. Numbers only (`mood.ts`), nothing more to draw.
- **Benches** are solid for bodies and not for blows, eyes or thrown things. The rows are what you fight with.

## The three new dead

- **The Monitor** (big one's place, `Tollman`; model 29). *He was trusted with the bell for one term, and mentioned it for sixty years.* Tall, thin, buttoned to the chin, a hand bell, a sash. Keeps 5 to 7 m off and rings: 0.9 s announced, a ring 8 m wide; whoever is in it goes 1.35 times as fast for 4 s, does not add up, and is on their feet. One bell at a time in a room, 7 s apart. Reached, he hits with it: slow, wide, once. Hitting him during the 0.9 s stops the ring. Health about 220.
- **The Slates** (swarm, `TallowedA`/`B`; model 30). Always three, coats to the floor, a slate held up before the face with a sum on it. Grandmother's Footsteps: **each moves only while she is not looking its way** (70 degrees to either side; benches do not hide them, coats do). Seen, it stands, and takes blows as usual. They come from three sides and touch: small damage and a chalk hand on her back; three hands at once and she is *out*, slowed by half for 1 s, then all three go back 4 m and count. Unlike the Crowman they are seen from the start and never hidden. At most two threes awake at a time. Health about 40 each.
- **Tuppence, the ferryman's dog** (keeps away, `Chandler`; model 31). Wet, brown, one ear. He never bites. He **fetches**: a dish, or a penny from a body, and runs with it to the river side of the room. A hit or a stagger makes him drop it. Left alone, he puts it down at the landing after 8 s, and sits by it. Never takes a kept or cherished thing. One in a room at most, health about 60, 1.25 times her speed with nothing in his mouth and 0.95 with something. Finished, he only lies down. *He had been told to wait there.*

Hounds go everywhere, here too. Shares of the packs are the abbey's.

## Miss Allbright, Who Has Not Closed the Register

Small, upright, grey cardigan, chalk to the elbows, the register under her arm, a pointer. Health and shares of the parts like the others (0.68, 0.36).
- *One, the lesson.* She calls names. Lines are ruled across the deck like a copybook, one after the other; stand between them. She points, and there is a blow where she points. After each page she stops to look for the tenth name: hit her then.
- *Two, the lamp.* She turns it. The beam goes round the deck like the hand of a clock (a cone on a clock of its own, like Hester's paddles) and Slates get up at the edge. In the beam she sees you and it hurts; out of it the Slates move. Walk behind it.
- *Three, looking for herself.* She puts the pointer down, takes the lamp off its post and goes along the edge with it, calling. Quick, three steps and a swing, and then she holds it out over the water and listens. Hit her while she listens.

## The words

Plain, dry, tender, and a little brisk: somebody who has thirty coats to button and is fond of all of them. Short sentences that would do for dictation. She corrects you. She never shouts. No dashes, no jokes about the cane (there was none).
- Carved: *Ring for the ferry. Ring again for manners.* Chalked: *Ten pegs. Nine hats. Look under the bench.* On the board, in a good round hand: *We wait until everybody is in.*
- Her: *Feet.* / *You are late. You are not even on the list.* / *Nine. Count again. Nine.* / *I do not go home before they do.* / *Has he a coat? Whoever he is, has he a coat?* / *Somebody is late, and I have written it in pencil.*
- Finished: *Edwin Marl, who kept the bell in his sock drawer.* *Dora Finch, never once caught moving.*
- At the Late House, once, Ida: *She had a light out too? Well. That makes two of us who were waiting for the right people.*

## Who does what

1. **Generator** (`src/world/school.ts`): `School extends Generator` like `weir.ts`, area 3, rooms as in the table, the abbey's and the Weir's pieces until there is a kit (`bench`, `table`, `lectern`, `coat_pegs`, `boot_rack`, `deck_a`, `cobble_a`, `quay_rope`, `punt`, `ferry_bell`, `boy_cap`). Bell ropes as `ropes: PointSpec[]`. Tests: seeds 1 to 200, every lamp, chest and gate reached, aisles 2.2 m, coats veil.
2. **The dead** (`src/game/enemies/school*.ts`, `data/school.ts`): Monitor, Slates, dog; skills 80 to 85. Tests on their own.
3. **Miss Allbright** (`allbright.ts`, model 32, skills 86 to 89 and on from 97) and her test that walks out of everything.
4. **Bell rope, benches, fog** (`systems/ropes.ts`, `mood.ts`).
5. **Kit** `kit_school.glb` (about 30 pieces: boards, tall window, stove, desk, blackboard, globe, peg rail with coats, mittens, plank way, landing lamp) and 6. **the four bodies**, by ART.md's recipes.
7. **Words** (`words/school.ts`): seven rooms of inscriptions, twenty of the dead, her lines, a first greeting for each of the five, `THREE` becomes a page that can count to four.
8. **Sound**: hand bell, chalk, a stove, water under boards; Linnet's song on a harmonium, two notes sharp.
9. **Last**: `AREA_COUNT`, `BUILT`, the board, the register, balance runs at 1 and 10, sixty frames, old saves (a fourth number in `candles`, missing means 0).

**Open.** The three have nobody who throws. If the rooms play too quietly, a fourth, the *Inkwell* (stands at the back, throws a blot that lies on the floor), before anything is made stronger.
