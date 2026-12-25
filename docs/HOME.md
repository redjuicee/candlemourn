# The Late House, money, gear and coming back

One plan for everyone who builds this. Numbers start from balance's economy table (`docs/ECONOMY.md` on the `playbot` branch). Types are in `src/game/game.ts` and `src/game/ids.ts`; if code and this page disagree, the code is right and this page needs a fix.

## Why there is a home

*"You cannot remember who lit the lantern. Somebody, somewhere, is sitting up for you."* (LORE.md)

That is where the door goes. **The Late House** is an inn over the hill, where the forgetting did not reach. It keeps mourner's hours, and it has always served the late in both senses. Its hearth is what your lantern was lit from. A lamp you light with that lantern burns with the same flame, and a flame is one thing however many wicks it stands on. So when a vigil lamp takes, a door stands open beside it, with the kitchen on the other side.

**Pennies.** The dead of Sallow were laid out with pennies on their eyes. When they are finished they leave them. It is not robbing: it is what the pennies are for, to pay whoever sits up.

**Nights.** Putting the candle out does not finish it for good. *It comes back. It does, the first few times.* Each night after the first is heavier. She keeps what she wears, what she carries, what is in the cupboard, and her pennies. Her level and her Flame start again, as they do every evening.

### Who is there

| Id | Name | Trade | In a sentence |
| --- | --- | --- | --- |
| `ida` | **Ida**, who sits up | the cupboard (stash) | An old woman in the chair by the hearth, with a second cup poured. She knows you. You don't know her, and she does not make a thing of it. |
| `bess` | **Bess Harrow** | clothes: shrouds, hoods, gloves, boots, and the weapon of whoever is out | Sews burying clothes. "They fit anybody who stands still." |
| `tobit` | **Tobit Fenn** | small things: rings, brooches, lanterns; buys anything | A pawnbroker who never forgets a thing and never remembers a face. |
| `maud` | **Sister Maud** | strengthening and changing (the dipping pot) | Poured candles at the Long Vigil and left the week before it went wrong. She has not decided what that makes her. |

**What Ida is told, night by night** (six short beats, one each night, said once when you first come home that night; the last on night 6): she sat up for you as a child too; you went out for one night, eleven years ago; she never let the lantern's flame out in the house; *what was my name?* she asks once, lightly; and then you know it. Nobody says "mother" out loud. You did to Ida what the valley did to its dead, and you mend it. There is one evening for each night that anybody begins, whichever of the six it is (`nightsBegun`). That is the long story, told entirely by one person pouring tea.

**What else they say** is in `src/game/words/house.ts`, and when is in `src/game/remarks.ts`. `remarkOf(g, who)` and `threadOf(g, who)` only read; a page shows the line and calls `commands.said(key, mark)`. What has been said is kept in the register's numbers as `said.<topic>.<who>`. The order as she comes up to somebody (`greeting` in `src/ui/pages/people.ts`): news of the other places, the night's own greeting, any other remark, the thread of whoever is out, one new line a night about nothing much (`talkOf`, from the ninth night), the weather. A letter is found by `count(g, 'letters')`, and shows in the register's last leaf.

**At the long table**, from the second different candle on, one of the other five can be asked to come down too: [COMPANY.md](COMPANY.md).

## The house

- One room, 12 x 10 m, always the same, always the same way round to the camera (tall walls only on the two far sides). It is part of the level's own grid, 30 m clear of the abbey (22 at least, in one plan of a hundred) so that neither shows at the edge of the other's picture, so nothing loads and nobody can walk there. `DungeonData.home` says where things are.
- **Warm, small, safe.** The opposite of the abbey: low beams, a big hearth, wool, bread, a wet coat by the door, blue night and rain in the windows. Nothing here attacks; skills do nothing but walking, talking and looking.
- **The door** (portal): beside each vigil lamp stands a plain door frame. When the lamp takes, it opens: warm light, a slice of kitchen. Click it or walk into it: a breath of white-gold, half a second, and you are standing on the mat. From any lit lamp's door you go home; the house door takes you back **to the door you came from** (or to the first stair on a new night). Not while one of the dead is awake within 12 m, and not in the Keeping.
- **A new night** after the first starts on the mat of the Late House, by the fire.
- Coming home mends her fully and fills the flask. The dead lose interest and go back to what they were doing. The clock on the bill stops.

## How it looks

- **The fire is the light.** `lightHouse` (`engine/housefloor.ts`) turns the plan's lights up or down for this one room: the hearth throws light through all of it, everything else is a small pool of its own, and in between it may be dark. What stands about throws a shadow from the fire (`standingAtHome`). The air is `HOUSE` in `mood.ts`: `dust` is what hangs in the moon's beams, `mirror` how much the trodden boards give back.
- **Moonlight** falls in panes on the boards under each window (`windows` in `world/home.ts` says where, `panes` in `engine/housefloor.ts` how), in every place, and stops at the height of the walls (`beamTop`). Rain runs down the panes; at the Round it snows behind them.
- **The floor** is laid board by board (`world/paving_house.ts`, drawn by `engine/housefloor.ts`, one draw): old oak nailed at every joist, a few new lengths, red tiles under Maud's pot, flags inside the door. One sheet over it says where three hundred years of feet went (`WAYS`), where wax ran down (`DRIPS`), what was spilled and how dark it is beside things. It uses only the layers that every place has, so it is the same everywhere and costs no file.
- **The yard** lies all round it (`world/yard.ts`, drawn by `engine/yard.ts`, two draws and the rain): wet setts and flags with puddles, the way from the door to a gate, a wall and a hedge, a well, the woodpile, the washing, a water butt, an apple tree, ivy at the foot of the walls, and Maud's beds. Nobody gets there. It is made in a worker of its own while the night loads (`beginYard`, about a second), always the same but for the garden (`YardState.garden`, 0 to 3) and the Round, where snow lies on it. **All of its light is laid down with it**: `moonAt` and `warmAt` work out for every corner and eleven times to the metre what the moon and the seven windows give there, bars and shadows too, so the picture asks no light of the grid and draws no shadow. Two of the windows stand in each of the near walls, which the picture has taken away.
- **What is green stays green** under the windows: leaves and moss take `ON_GREEN` in place of `WINDOW` (`engine/yard.ts`), or the grass there is straw. Snow covers that. `KIND.dry` is for what no rain gets to, the woodpile: it has no shine.
- **Rain in the yard** (`engine/yardrain.ts`): one draw, streaks and small splashes, lit by the windows out of the yard's sheet, more of it when tonight's weather is rain. No drop is drawn that would be seen through the room, whose roof the picture has taken away (`ROOM`). None at the Round and none in the low tier. The place's own weather is not drawn at home.
- To move something in it: the constants at the top of `world/yard.ts`, and what throws a shadow in `stands` (`round`, `block`). `test/world/yard.test.ts` watches that it stays small and out of the house.
- **Newer furniture** (`tools/art/kit_home.py`, then `node tools/home_kit.mjs`): lamps, rug, both shelves, counters, coats, Bess's dress form, quilt and cat, and everything of `tools/art/kit_joiner.py` (docs/ART.md) take the place of the pieces of the same name in `kit.glb` and `kit_mended.glb`. Run both again after either file was made afresh or merged. The plan says `bench`, `barrel`, `crate`, `lectern` and `candles_a` as in every place; inside this room `AT_HOME` in `engine/dungeon.ts` draws `inn_bench`, `inn_barrel`, `inn_crate`, `inn_register` and `candles_b` for them, and `world/home.ts` knows nothing of it. The garden's old pieces (`house_plot`, `house_sprouts`, `house_beans`, `house_bloom`) are in no file any more; the level still names them, because that is how the yard knows what grows.
- **The people** are painted: `tools/art/hi/{bess,maud,ida,tobit}.py` on `homefolk.py` (docs/LOOK.md, "The Late House").
- `node bench/home.mjs OUT --only "6,5,1,room;8.3,3.4,0.42,bess,8.2,1.9"` goes round the house on one page: where she stands, how near the camera comes, the picture's name, and what it looks at.

## Six coats

On the wall by Ida's chair, this side of her cupboard, hang six coats, one for each of the six (docs/CLASSES.md). They are clicked like a door and walked up to like a person: `HomeSpec.pegs` is where they hang, `HomeSpec.coats` where she stops, `Doorway.index` 4, and `g.home.coats` is true while she stands there. The page *Who goes in tonight?* (`src/ui/who.ts`) opens by itself and closes with `commands.leave()`. It is the same page as before the first night (`asksWho` in `engine/keep.ts`) and behind "Somebody else tonight" on the title page.

`shell.becomes(cls)` does it. Before the first step of a night (`g.tick` 0), when the other one has no abbey under way and is on the same night, the coat is changed on the spot (`changeHere` in `game/coats.ts`). Otherwise the save is written with the other one in it, in one go, and the page is loaded again past the title. The rooms that were left start over the next time; what lay on their floor goes into the bag of whoever left them, and what the bag can't hold into their bundle. If the save can't be written nothing changes, and the page says why. `?class=ringer` in the address goes in as that one without asking.

## Farthing

Once the lamp of the Ferry School has been turned down (`isHers`: a candle at the School) the ferryman's dog has followed her home. Sim Tallis is not coming; nobody says so, him least of all. From then on he goes with everybody who goes in, on every kind of night and on small jobs. `src/game/systems/farthing.ts`, numbers in `data/farthing.ts`, words in `words/farthing.ts`.

- **Company, and no weapon.** He is an entity without `Fighter`: nothing can be after him, nothing of hers counts him, bodies pass him by, the pointer never rests on him. The test player's night takes as long with him as without (`node test/bot/run.ts --dog 6`).
- **What he does by himself**: goes a little behind her, sits when she stands, lies down when she goes on standing (and beside her when she is out), shakes himself after water, fetches what lies 5.5 to 24 m from her (one thing at a time; pennies that rolled off, plain things, later kept ones; never what she put down herself: `putThere` in `systems/loot.ts`), and points, one paw up, at whoever is under the water or in the corn, at kept things, happenings and chests she has not seen.
- **He goes round** whatever burns or sticks on the floor (`Zone`). Two dogs, hers from the kindness and he, run round her in rings when nothing has happened for a while.
- **In a fight** he barks every 12 s at one of them, who looks at him for 2 s or until something hits it (`Mind.heeds`). A blow of a big one lays him down for 10 s; he gets up when she comes near.
- **Petting**: F, or a click on him while she stands and nobody is awake. He leans on her; three health, once in every hall. Again, and he rolls over. Any step of hers ends it.
- **Six things he learns** for nights out, things fetched and times petted together (`LEARNS`). The last one is a scarf: three of Bess's, 200 pennies each.
- **At home** he sleeps by the hearth. A click on his bowl (`Doorway.index` 8) and he stays in or comes along. Staying in, he is not there at all outside.
- **Kept** as numbers in the register (`DOG`), so no save version knows about him. His leaf in the register is `ui/register/farthing.ts`.
- `farthing` (state) and `Ev.Farthing` (`DogNews`) are for whoever shows him. `g.commands.dog(what)` is all that the interface may ask. `?still&dog=6` takes pictures with him; `bench/warm.mjs --part later` has him along.
- Whoever fetches things at the School from then on is somebody's dog, with no name.

## What comes when, and where it is told

Everything that came after the first evening, in the order a player meets it. *Hint* is the one line above the candle (`HINT` in `ui/say.ts`), *lantern* the small light over a place in the house nobody has been to yet (`ui/nights/news.ts`). The house speaks of two things in one visit at the most; what is not said waits for the next one.

| What | When | Where it is told |
| --- | --- | --- |
| The fire, Bess and Tobit, the cupboard | the first way home | Hint; their trades over their heads; the cupboard once there is something in the bag |
| Years in the trade | the second night, with a point to spend | Hint; a button under the map (`tospend`) |
| The board | the first candle out | Hint, lantern; also the last page of a night |
| Maud's pot | the first candle | Hint, lantern |
| Small jobs | the first candle; the others one place each | Hint; at the foot of the board |
| Things to pay for in the house | the first candle | At the foot of the board and on everybody's own page. No hint: whoever trades sees the tab |
| Things that happen aside | the second night | Nothing beforehand: they are there, and each says what it wants |
| The six coats | two candles | Hint, lantern |
| Somebody asked after | two candles | The slip beside the notices, with the place |
| Company at the long table | two candles in two different places | Hint, lantern (both new on December 24: before, only whoever walked past the table found out) |
| The register | three candles (it was two, together with the coats and the slip) | Hint, lantern; B at any time; each line in it is announced from the first on |
| The scale | three candles | Hint; under the board |
| A bigger thing that happens | the fourth night | On the map from 21 m |
| The almanack | four candles | Hint; beside the board |
| What Tobit has heard | the fifth night | On his page |
| Skills done the other way | when the skill has done its work often enough | A line in the middle, once; on the page of the trade |
| Farthing | the candle of the Ferry School | He is there. A line of his own, F to say hello |
| The Wake, the Long Way Home | two and three candles, wherever (`JOB_AFTER_ANY`) | On the page of small jobs |
| The Night of the Notice | once Ida has her name back | The paper on the inside of the door, a line about it, its sign |
| A controller | whenever a button on it is pressed | Every hint says the button from then on; all of them behind Esc, *Keys and controller* |

## Things to wear

Eight places. `Slot`: Snuffer 0, Shroud 1, Lantern 2, Ring 3, **Hood 4, Gloves 5, Boots 6, Brooch 7**. The first four keep their numbers so nothing old breaks.

A weapon and some cherished things belong to one class. They can lie in anybody's bag or in the cupboard, be sold, strengthened and changed; only their own class can wear them. The pages show them cold and dark, say whose they are, and compare nothing. The first place is called after what whoever is out carries (`slotName`).

| Slot | Always gives | May add |
| --- | --- | --- |
| Hood | health (half a shroud's) | armour, light, cooldown, critical |
| Gloves | critical (half a ring's) | damage, fire, flameGain, armour |
| Boots | speed (small) | armour, health, cooldown, flameMax |
| Brooch | flameGain (half) | fire, chrism, light, flameMax |

- 6 new bases for each new slot (24), 8 new cherished ones, 2 for each new slot, with named effects that change play. Words in `text.ts`, pictures in the atlas.
- An item carries `base` (its id in `text.ts`), `steps` (times strengthened, 0 to 15) and `changed` (lines changed).
- The bag holds 20.
- A thing for one of the four small places is worth half (`SLOT_SHARE` in `data/items.ts`): its numbers, its price and what Maud asks for it. All four together weigh as much as two of the old ones.
- `src/game/keepsakes.ts` makes them and knows their prices: `sellPrice`, `buyPrice`, `strengthenPrice`, `changePrice`, `canChange`, `lineChoices`, `afterStrengthen`.

## Money and trade (starting numbers)

| What | Number |
| --- | --- |
| Pennies from the dead | Tallowed 2, Wickhound 3, Chandler 4, Tollman 20; chest 25; Osmer 150 |
| She sells for | score x 0.5 |
| She buys for | score x 5 (a kept thing about 175) |
| Shelves | Bess 5 (snuffer, shroud, hood, gloves, boots), Tobit 3 (ring, brooch, lantern), at today's item level, and never below what the night before ended with; new after each lamp and each night. No cherished things |
| Bought back | the last 12 things sold, at the price paid. Bess and Tobit both buy anything, and both keep the same twelve |
| Strengthen (Maud) | +8% of its first numbers a step, 5 steps; 130, 208, 333, 532, 852, half for the small places. After them +5% a step up to the fifteenth, from 1,363, each 1.3 times the one before: what pennies are for once the rest is bought |
| Change one line (Maud) | choose the line, get another of the same slot; 120, and 60 more each time on the same thing, half for the small places. Not the first line: that is what the slot always gives |
| Cupboard (Ida) | 32 places, free |
| Night n | see NIGHT in data/home.ts and OSMER_STATS.hp in data/enemies.ts, item level +1 a night; stops growing at night 8 |

Pennies are picked up by themselves (they fly to her), and are never lost.

## Mended

Pennies and evenings make the house better, and one sees it. Sixteen things, 21 steps, 60,600 pennies for all of it, for all six together. Each is bought from whoever has that corner (the tab *The house* on their pages) or from the board, is made overnight, and stands there **on the evening after**. Nobody must have any of it: what it gives is small, and once.

| Id | Whose | Pennies | What it gives |
| --- | --- | --- | --- |
| `kettle` | Ida | 900 | A new kettle: One more kindness to choose from by the first lamp of a night. |
| `roof` | Ida | 1,500 | The roof mended: 5 more health. |
| `table` | Ida | 1,200, 4,000 | A longer table: One more stub of candle in a sitting. Chairs at both ends: 5 more Flame. |
| `dresser` | Ida | 4,500 | A dresser with plates: A night teaches 3% more. |
| `cat` | Ida | 300 | A cat: Nothing at all. |
| `sign` | Ida | 600 | The sign over the door: 2% more pennies. |
| `window` | Bess | 1,000 | Glass in the back window: Your light reaches 3% further. |
| `lamp` | Bess | 800 | A second lamp for Bess: What Bess has out is one level better. |
| `rug` | Bess | 800 | A rag rug: You walk 1% quicker. |
| `bed` | Bess | 2,000, 5,000 | A bed for whoever comes late: Somebody looks in every second evening. A quilt for it: Whoever looks in leaves 40 pennies under the pillow. |
| `case` | Tobit | 2,500, 6,500 | A glass case: Tobit has one more thing out, and a better one. A tall glass case: Another one, and both of them better still. |
| `clock` | Tobit | 2,500 | A clock that goes: 60 pennies for a candle put out within ten minutes. |
| `pictures` | Tobit | 3,000 | Pictures on the wall: Keepers hurt you 1% less for each one that hangs. |
| `bell` | Tobit | 500 | A bell over the door: Nothing hurts you for longer when you step back out. |
| `pot` | Maud | 4,000, 12,000 | A bigger pot: A coat of wax costs 5% less. A rack along the wall: A coat of wax costs 10% less. |
| `garden` | Maud | 2,000, 5,000 | A garden outside: One more swallow of chrism. Two skeps for the garden: Chrism mends you a little more. |

- **Numbers** are in `src/game/data/house.ts` (`MENDS`, `GIVES`), words in `words/mended.ts`, the doing in `src/game/mending.ts`: `stands(g, Mend.kettle)` is how many steps of it stand tonight, and whoever it concerns asks that (foes.ts, trade.ts, player/state.ts, systems/kindness.ts and so on). `commands.mend(i, price)` pays, `commands.saveFor(i)` pins one thing to the purse on every page.
- **Kept** among the register's numbers: `house.<id>` steps paid for, `.on` while the last one is being made, `.new` until somebody has seen it, `house.pin`, `house.garden.from`. No field of its own in the save. `delivered` (called by `nextNight`) turns `.on` into what stands, so that nothing changes while the page is open.
- **The furniture** is put into the level once, when it has come from the worker and before the nav is made: `furnish` in `src/world/furnish.ts`, from `roomOf(save)`. What stands on the floor is solid. A plan never lays any of it, so all houses out of `gen.ts` stay the same. Until the roof and the window are paid for there are a bucket and boards.
- **What changes by itself:** one more plate for every sixth deed; a picture for each keeper laid to rest and one of everybody; the garden, in three heights, two nights each; the cat, never in the same place two evenings running. The clock's hands say how long she has been out, from nine o'clock.
- **Ev.Mended:** b 0 paid for, b 1 seen for the first time: hammering, gold off the thing, its name and what it gives. Whoever has that corner says two lines for each step (topics `mended.<id>` in `game/remarks.ts`).
- **To look at it:** `?still&night=9&house=all`, `&house=half`, `&house=` (bare), or a list: `&house=cat,table.2`.

## Dying

`DEATH` in `src/game/data/home.ts` is the one place to change it: `{ loose: 'drop', worn: 'keep', pennies: 0 }`.

- Things **in the bag** fall where she dies, in one bundle. Worn things, the cupboard and the pennies are safe.
- The bundle can be fetched once. Dying again before that loses it for good. Maps and the edge of the screen point to it.
- Dying in the Keeping puts it at the top of the last stair, outside the door.
- `g.home.bundle` is all there is to draw. She has it back within 1.6 m; what the bag can't hold stays there.
- One that is not fetched when the night ends, or when the page is closed, waits at the first stair.

## Saving

`src/game/save.ts`, no browser code in it: `toSave(g)`, `readSave(text)`, `nextNight(save)`, and `newGame(dungeon, nav, seed, save)` to begin with one. One JSON text with `v: 2`; `readSave` lifts older versions step by step, drops what it doesn't know, holds every number to what the game could have made, never throws. An item is kept as its base, level and first numbers, so new words and prices reach old things. Where she is in the night is not saved: it begins again from its first stair.

- **The same abbey until it is finished.** The seed of the night is in the save. A new night has another.
- **Starting over pays nothing twice.** `home.tonight` counts what the dead have paid, how many things were found and for which slots, and which lamps brought new shelves; chests that were opened stand open. Osmer's fall ends the night, so he can't be met again.
- **Written down** at most every second and a half, at once when she goes out, and when the page is hidden. The text before it is kept under a second name in case this one can't be read.
- **`g.home.saveFailed`** (`SaveTrouble`) says once why a night is not kept: the browser will not write (`Full`), a newer version of the game has saved here and is left alone (`Newer`), or the game was opened in another tab, which goes on in place of this one (`Elsewhere`).

`src/main.ts` puts it in `localStorage` as `candlemourn.save.1` whenever `g.home.saveVersion` changes, and once more when the page is hidden. Settings have "Begin again from nothing", which asks twice.

## Commands and state

The interface only reads state and calls `g.commands`. Commands wait in one queue (`src/game/asked.ts`) and are done in the order pressed. Every item has a `uid` of its own; a command given it means that thing wherever it is in the list by now, and does nothing, without a sound, when it is gone. The same goes for `price`, the one that was shown, when buying, strengthening and changing a line. Pages pass both, so that a double press is one press. Every command is checked again in the simulation (enough pennies, room in the bag, standing at the right person). Each success bumps `ps.itemsVersion`; a refusal emits `Ev.Ui` with `UiSound.Error`.

`g.home.talking` is the person she stands with (`NpcId`, 0 for nobody). It is set when she clicks one of them and arrives, and cleared when she walks 2.6 m away. The matching page opens by itself, and closing it calls `commands.leave()`. Ida's evenings come before her cupboard: one a night, and `commands.heard()` counts it as told when its last line has been read.

## What is spoken of when

The first evening there are the fire and the two who buy and sell. With the first candle come the pot, the board and the small jobs, with the second the coats, with the third the register and the scale, with the fourth the almanack (`isOut` in `src/ui/nights/news.ts`). Each is said once, in one line, at most two in a visit, and a small lantern hangs over whatever is new until somebody has been to look. Nothing is locked: whoever clicks on it earlier finds it.
