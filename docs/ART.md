# Art contract

All art is original and made by scripts in `tools/art/` with Blender's Python module (`pip install bpy`, 5.3.1) and numpy. No downloads. Scripts are deterministic: running one again gives the same file.

## Look

Dark gothic, heavy stone, black iron, old bone-coloured wax, almost no saturated colour except flame. Light does the talking: big plain dark shapes, detail where light grazes an edge. The world has one accent, warm flame (`#ff9a3c`), against one fill, cold blue-grey night. Silhouette first: seen from 25 m away at 50 degrees above, each character is about 130 pixels tall at 1080p. Exaggerate shoulders, hands, weapons and head shapes. Detail smaller than 3 cm is invisible: do not model it.

## Units and axes

1 unit = 1 metre. glTF, +Y up. Characters stand on y=0 at the origin and face **+Z** in the exported file. The dungeon grid is 1 m cells.

## Characters: `public/assets/char/<id>.glb`

One skinned mesh, one primitive, one skeleton, no textures. Look comes from vertex data:

| Attribute | Content |
| --- | --- |
| `COLOR_0` (rgba) | linear base colour, alpha = baked ambient occlusion |
| `TEXCOORD_0` | x = roughness, y = metalness |
| `TEXCOORD_1` | x = emissive strength 0..1 (tinted by the game), y = translucency 0..1 (1 = thin wax or cloth) |
| `JOINTS_0`, `WEIGHTS_0` | at most **2** influences per vertex; armour and bone parts are rigid (1 influence) |

At most **40 bones**. Bone names in use by the game (same spelling): `root, hips, spine, chest, neck, head, armL, foreL, handL, armR, foreR, handR, legL, shinL, footL, legR, shinR, footR`, `weapon` (child of the holding hand), `lantern` (Mourner), `flame` (where a candle flame or light sits). Extra bones are free. Four-legged and odd bodies keep `root, spine, chest, head, flame` and add their own.

| id | Triangles | Height | Notes |
| --- | --- | --- | --- |
| `mourner` | 14k | 1.85 | hooded shroud with a long split hem, bladed candle snuffer polearm (2 m), lantern on a chain at the left hip |
| `ringer`, `sexton`, `teller`, `bidder` | 14k | 1.7 to 2.1 | four of the others who go in (`tools/art/heroes.py`, docs/CLASSES.md), on the Mourner's skeleton. Extra bones: the Ringer's `bell` (swings in the fork of his pole), the Teller's `skep`, the Bidder's `rib1..2` and `crape1..2`. `lantern` hangs from the Sexton's chest and from the Bidder's staff |
| `eater` | 12k | 1.85 | the sixth: a patched cloak, soot with a sour plum lining, a pewter cap, bare feet, a blackthorn (1.35 m, `weapon`), the maple `bowl` on the left fist, a bread `bag` and the lantern behind the right hip |
| `table` | 10.2k, one at a time | 0.65 | three things in one file, told apart by the clip it stands in: the long table (11 m along z, its middle at the origin, benches at x = 1.0), a chair on its side, the dark loaf (0.7 m across). Whatever is not meant stands 40 m under the floor |
| `guest` | 1.5k | 1.75 | a pallbearer, bareheaded: black coat, white shirt, gloves and arm band; no `flame` bone, no translucency |
| `horse` | 2.5k | 2.7 with its plumes | the hearse horse: blinkers, white-edged cloth, white plumes |
| `headstone`, `skep`, `bell_frame`, `grave` | 600 | 1.2, 1.0, 1.6, 0.2 | things the four set down, on `root` alone (`bell_frame` has a second bone, `bell`). `grave` lies flat on the floor, its pit painted dark |
| `tallowed_a`, `tallowed_b` | 4.5k | 1.7 | people drowned in wax: drips, fused arms, a candle flame on the head; a) thin and stooped, b) broad with a basket or yoke fused to the back |
| `wickhound` | 4k | 0.9 shoulder | long wax-dripped dog, wicks along the spine |
| `chandler` | 5.5k | 1.9 | monk, tall pointed hood, ladle and a pouring pot of glowing wax |
| `tollman` | 8k | 2.9 | huge, bell-shaped iron mantle, drags a bell clapper as a club |
| `ida` | 8k | 1.25 seated | Ida, who sits up: a small heap of madder shawl with a white bun, modelled sitting (seat at 0.45 m, back of the chair at z = -0.25), so she only works in the `armchair` at the same spot, facing the same way |
| `bess` | 8k | 1.85 | Bess Harrow: tall, mustard dress, sleeves rolled, tape round the neck, pincushion on the left wrist, a hem in her left hand |
| `tobit` | 8k | 1.50 | Tobit Fenn: a barrel in a bottle-green waistcoat, two bunches of keys, an eyeglass pushed up on his brow |
| `maud` | 8k | 1.68 | Sister Maud: square, undyed habit and leather apron, cropped grey hair, wax to the elbows; her skimmer reaches 0.74 m in front of her, so the `dipping_pot` belongs there |
| `osmer` | 20k | 3.2 | abbot in a robe that is one solid pour of wax to the floor, crown of candle stubs, long hands, cradles nothing in the left arm |

Clips, sampled at 30 fps, in place (no root motion), exact names. Loops must loop cleanly.

- Everyone: `idle` (loop, 2-3 s), `walk` (loop, one full stride), `run` (loop; hounds and Mourner must have it, others may copy walk), `hit` (0.3 s), `death` (1.0-1.6 s, ends lying still or slumped), `alert` (0.6 s, notices the player).
- `mourner`: `reap1`, `reap2` (0.45 s each, contact at 0.18 s), `reap3` (0.65 s, contact 0.3 s), `lance` (0.45 s, release at 0.2 s), `censer` (loop 0.6 s, full spin), `snuff` (0.8 s, contact 0.42 s), `vigil` (0.6 s, plants at 0.35 s), `dawnfall` (1.2 s, burst at 0.6 s), `dash` (0.25 s), `drink` (0.6 s).
- `ringer`, `sexton`, `teller`, `bidder`: the Mourner's names by place on the bar, without `alert`. Lengths and contacts are those of `src/game/data/<class>.ts` (`TIMES` in `tools/art/heroes_anim.py`). The Ringer's `snuff` (walking muffled), `vigil` (the rush) and `dawnfall` (3.6 s, nine strokes 0.4 s apart, the first at 0.16 s) are loops; the Bidder's `snuff` ends as it is held; the Sexton's `dash` only makes him narrow, the game lowers him.
- `eater`: the same names again. One hand has the stick, the other the bowl, which stays level by itself; a pose tips it with `bw` (pitch, yaw, roll). `lance` 0.45 (a crust out of the bowl, underhand, **0.20**), `censer` 0.8 (the bowl is held out from **0.18** to 0.60, drawn in at 0.68), `snuff` 0.55 (on one knee, tipped out, **0.26**), `vigil` 0.42 (the bowl over the head at **0.18**), `dawnfall` 1.1 (the cloth is thrown at **0.50**, then an open arm: sit down). `drink` is from the bowl.
- `table`: `idle` (laid), `rise` 0.6 (comes down bay after bay, away from the end at -z, the last one lies at 0.51), `death` 0.5 (goes into the floor the same way), `sit` (the chair), `stuck` (the loaf). Play `rise` with no fade.
- `guest`: `idle`, `walk`, `run`, `attack` (0.8 s, contact 0.36 s), `attack2` (the heave, 0.9 s, contact 0.36 s), `hit`, `death`, `alert` (0.7 s, steps out of the dark). `horse`: `idle`, `run` (0.53 s, a gallop, drawn at 11 m/s). Things: `idle`; `bell_frame` swings in 2.2 s and strikes at 0 and 1.1 s.
- `tallowed_*`: `attack` (0.9 s, contact 0.5 s), `attack2` (lunge, 1.0 s, contact 0.55 s), `rise` (1.2 s, gets up from the floor), `sit` (1.6 s, sits down and stays: the ending).
- `wickhound`: `attack` (leap, 0.8 s, contact 0.45 s), `circle` (loop, low prowl).
- `chandler`: `attack` (lob, 1.1 s, release 0.6 s), `attack2` (ladle swipe, 0.8 s, contact 0.4 s).
- `tollman`: `attack` (overhead slam, 1.5 s, contact 0.95 s), `attack2` (wide sweep, 1.3 s, contact 0.7 s), `stuck` (loop, weapon stuck in the floor).
- `ida`, `bess`, `tobit`, `maud` (made by `tools/art/people.py`; alive, so no `flame` bone, no translucency, and nobody walks): `idle` (loop, 8 to 12 s, with a small business of their own), `speak` (loop, 3 to 4 s), `alert` (1.2 to 1.4 s, looks up and greets, ends in the first pose of `speak`).
- `osmer`: `attack` (sweep, 1.4 s, contact 0.8 s), `attack2` (both hands to the floor, 1.8 s, contact 1.1 s), `reach` (grab line, 1.2 s, contact 0.6 s), `snuffout` (raises arms, 2.0 s, lights go out at 1.2 s), `summon` (1.6 s), `frenzy` (loop 0.9 s, two hits at 0.3 and 0.7 s), `kneel` (1.5 s, stays), `speak` (loop).

To judge them in motion: `node bench/film.mjs OUT --hero ringer` films everything one hero does in the game's own light, a row of pictures 1/15 s apart for each. `heroes_anim.py` keeps tools out of the floor and out of the body by itself (`clear`), lets the left hand slide along a shaft it cannot reach, and fits the steps to the speeds of the game (`PACE`): change that when a hero's speed changes.

Each of the six has one strong colour under lantern light, which bleaches: keep it dark and saturated (nothing over 0.2 in its second channel for moss and straw), and the white of the Bidder and the guests cold, because the wax is warm.

Each has a second coat once ten candles are out (`SWAPS` in `src/engine/dresses.ts`, picked on the page where one goes in): the cloth's vertex colours are changed once, folds and dirt stay, and drawing costs nothing. When a hero's cloth gets another colour in `heroes.py`, change it there too, and run `portraits.py --second`.

### The Weir's people

`tools/art/weirfolk.py` (models `lib/weir_people.py`, moves `lib/weir_clips.py`, fists on poles `lib/weir_rig.py`), by the recipe of the abbey's dead: people under wax that has run, one small warm flame on the head, and everything else wet. Only the nights in their own place load them (`modelsFor` in `src/game/ids.ts`). Told apart from above by shape: a great round back with two long pale hands; a green head beside a basket; a long pole over a cape as wide as it is high; a white disc with a flame in the middle.

| id | ModelId | Triangles | Height | Notes |
| --- | --- | --- | --- | --- |
| `drowned` | 21 | 2.5k | 1.45, bent | went in with a coat on, and it has filled; hair to the chest, one boot, weed. There may be many at once, so it is the lightest |
| `eelwife` | 22 | 5.5k | 1.75 | bottle-green scarf, basket of eels on her back, tarred apron, the net in her right hand (`weapon`), its line in her left |
| `lockman` | 23 | 8k | 2.7 | hood and cape of oilskin, rope across it, a ferry lantern gone out; the boat hook (`weapon`) is 3.75 m |
| `hester` | 24 | 20k | 2.7 | miller's cap (`cap`), sleeves rolled, wet to the waist, key of the great sluice (`weapon`, 2.1 m). Jaw (`jaw`) for speaking |

Seconds are of the clip at its own speed; **bold** is when the blow lands. Distances are from the middle of the body, straight ahead, at scale 1.

- `drowned`: `idle` 3.0 loop, `walk` 1.13 loop (0.9 m/s), `run` 0.70 loop (2.4 m/s), `hit` 0.3, `alert` 0.6, `attack` 0.9 (one arm over and down, **0.50**, reaches 1.2 m), `attack2` 1.0 (both arms shut round you, **0.55**, 1.2 m; they stay shut until 0.80), `stuck` 1.0 loop (holding on and dragging: play it from 0.70 of `attack2` for as long as the hold lasts), `rise` 1.2 (up through the floor or the water: under it at 0, first hand out at 0.16, on its feet at 1.0), `death` 1.5, `sit` 1.6.
- `eelwife`: `idle` 3.0 loop, `walk` 0.98 loop (1.1 m/s), `run` 0.60 loop (2.5 m/s), `hit` 0.3, `alert` 0.6, `attack` 1.2 (the net is swung over the scarf, **leaves her hand at 0.60** at 1.6 m height, 0.6 m ahead; what flies from 0.70 on is the game's; she takes the next one off her shoulder at 1.0), `attack2` 1.2 (reels in, empty-handed: **pulls at 0.42 and again at 0.82**), `death` 1.5, `sit` 1.6.
- `lockman`: `idle` 3.6 loop, `walk` 1.44 loop (1.2 m/s), `run` 1.06 loop, `hit` 0.3, `alert` 0.6, `attack` 1.5 (from his right to his left, the hook a hand above the floor: starts at 0.66, straight ahead at **0.80**, at his left at 1.0; reaches 3.5 m), `attack2` 1.7 (thrust, **the hook is out at 0.80**, 3.8 m; it bites at 0.92 and is home at 1.32: that is when whoever is on it stands before him), `stuck` 1.0 loop (the hook in the floor 2.9 m ahead), `death` 1.7, `sit` 1.7.
- `hester`, with key and cap: `idle` 3.0 loop, `walk` 1.32 loop (key on the shoulder), `speak` 2.4 loop, `hit` 0.3, `alert` 0.6, `attack` 1.4 (mows with the key, from her right to her left: 0.70 to 0.95, straight ahead at **0.80**, 2.4 m), `attack2` 1.9 (key through the floor in front of her, **1.10**; turned by 1.46), `reach` 1.2 (straight thrust, **0.60**, 2.7 m; the key turns until 0.74), `snuffout` 2.0 (left hand up to the lever of the wheel, 2.6 m up at her left; **down at 1.20**), `summon` 1.6 (calls "Wat", hand beside her mouth: **0.90**).
- `hester`, third part: `rise` 2.0 is the change (key let go at 0.60, flat on the floor at 1.17, cap off at 1.08 and on the floor at 1.6). After it only the clips without either: `circle` 2.4 loop (stands and feels along the water; her `idle` from here on), `run` 0.86 loop, `stuck` 0.3 (her `hit`), `frenzy` 0.9 loop (right **0.30**, left **0.70**), `kneel` 1.6 (on her knees by 0.8, a face that is not there between her hands; stays), `sit` 2.4 (from there: lets him go past), `death` 1.6.

### The Long Field's people

`tools/art/fieldfolk.py` (models `lib/field_people.py`, moves `lib/field_clips.py`, hands that slide along a scythe and a scarecrow that comes apart `lib/field_rig.py`), by the same recipe, but dry: sacking, corduroy, straw. Only the nights in the Field load them. Dark shapes with one light part each, because the ground there is gold: a bent blue back beside a pale full apron; a black cross, one end of it straw and the other a hand; a pair of shoulders under a long bright blade; a straw disc over two bare arms. The faces are drawn to be seen when somebody looks up.

| id | ModelId | Triangles | Height | Notes |
| --- | --- | --- | --- | --- |
| `gleaner` | 25 | 2.1k | 1.2, bent double | rust kerchief, shawl crossed behind, her apron gathered up in her left hand (`sack`), a long right arm. There may be many at once |
| `crowman` | 26 | 4.3k | 2.2 with its hat | stands on a pole (`pole`), a good coat on it, a flour sack for a face, the right hand real. No legs that carry anything |
| `mower` | 27 | 6k | 2.5 | leather apron, poppy neckerchief, a stalk to chew; the scythe (`weapon`) is 2.25 m and its blade 1.05 |
| `harvey` | 28 | 13k | 2.75 with the hat, stooped | straw hat (`cap`) with a poppy in it, arms bare from the shoulder; scythe (`weapon`) 2.65 m, blade 1.25. Jaw (`jaw`) for speaking |

Seconds, bold blows and distances as above. "Right to left" is his own right.

- `gleaner`: `idle` 3.0 loop (picks one up and puts it in), `walk` 0.80 loop (1.2 m/s), `run` 0.47 loop (3.4 m/s), `stuck` 0.47 loop (the same run with the apron hugged in both arms: she has got something), `hit` 0.3, `alert` 0.6, `attack` 0.8 (snatch, **0.45**, 1.2 m, and into the apron at 0.62), `attack2` 1.0 (picks a clod up at 0.19, **leaves her hand at 0.50** at 1.25 m height, 0.75 m ahead), `rise` 1.2 (out of the stubble, 0.6 m high at 0; upright with a hand to the small of her back at 0.72 to 0.84), `death` 1.5, `sit` 1.6.
- `crowman`: `idle` 3.0 loop (stock still, arms out: the pose nobody looks at twice), and three more to be found in, nothing in them moves: `speak` 0.5 loop (head on one side, one arm hanging from the elbow), `circle` 0.5 loop (both hands out in front of him), `snuffout` 0.5 loop (leaning over you, arms up). Use them in that order as he comes nearer. `walk` 1.20 loop (two hops of the pole, 1.55 m/s), `run` 0.67 loop (3.4 m/s), `hit` 0.3, `alert` 0.6 (the head turns at 0.14, the rest at 0.29), `attack` 1.1 (arms up from 0.24, both down at **0.60**, 1.3 m, bent over until 0.84: that is when to hit him), `attack2` 1.3 (shut from 0.22, thrown open at **0.70**: the birds are the game's, let them leave at 1.7 m height), `death` 1.6 (the coat comes down the pole, the hat rolls, the pole falls at 1.26), `sit` 1.6 (lets his arms down, slides to the foot of the pole).
- `mower`: `idle` 3.6 loop and `walk` 1.30 loop (1.3 m/s) with the scythe on his shoulder, `run` 0.90 loop (2.5 m/s), `hit` 0.3, `alert` 0.6 (it comes off the shoulder at 0.24 and goes back), `attack` 1.13 (one, right to left: 0.50 to 0.70, straight ahead at **0.60**, 2.3 m), `attack2` 1.13 (two, left to right, the same), `reach` 2.1 (three: wound up by 0.55, **1.00** straight ahead, then right round with it: at his left 1.12, behind him 1.25, at his right 1.40, ahead again 1.70; the scythe is let out through his hands and the end of it goes round at 3.3 m), `stuck` 1.0 loop (the point in the ground 2.2 m ahead), `death` 1.7, `sit` 1.8. To run the three together cut `attack` and `attack2` at 0.90.
- `harvey`: `idle` 3.6 loop, `walk` 1.40 loop (1.45 m/s) and `run` 0.96 loop (2.6 m/s) with the scythe on his shoulder, `speak` 2.4 loop, `hit` 0.3, `alert` 0.6, `attack` 1.4 (the step is 0.55 to 0.70 and the cut right to left lands at **0.70**, 2.7 m: move him 0.9 m during the step), `attack2` 1.3 (the return, left to right, **0.60**, 2.7 m), `reach` 1.8 (up by 0.66, straight down at **1.00**, the point in the ground 2.7 m ahead, one cell wide; it is free at 1.40), `stuck` 1.2 loop (goes on from 1.0 of `reach` for as long as it stays in: when to hit him), `circle` 2.0 loop (along the row at 0.7 m/s: cuts right to left from 0.25 to 0.95, straight ahead at **0.62**), `snuffout` 2.2 (hand over his eyes from 0.80; the sun goes down a little at **1.20**), `summon` 1.6 (two fingers, the whistle is **0.80** to 1.10), `frenzy` 2.6 (**0.50** right to left, **1.10** left to right, **1.80** right to left with a long step and the scythe let out: 3.4 m; the first two 2.7), `rise` 2.8 (the change to the third part: wipes the blade from 0.80 to 1.60, looks at you at 2.20).
- `harvey`, the end: `death` 2.0 (puts the scythe down at his right, gently, and goes down on his knees), or `kneel` 2.4 (the same, but he sits: on the ground by 1.86) and from there `sit` 2.8 (takes his hat off at 0.83, has it on his knee at 1.70, looks up). The scythe lies in the same place in all three.

### The Ferry School's people

`tools/art/schoolfolk.py` (models `lib/school_people.py`, moves `lib/school_clips.py`, a lamp that changes hands and a register that lies on a desk `lib/school_rig.py`), by the same recipe. That place is white air and pale boards, so they are dark shapes with one light part each: a tall black hat over a cream sash; a coat to the floor behind a pale slate; a wet brown back; a grey cardigan between two arms white with chalk. **Nobody here is a child or looks like one**: small means stooped, with white whiskers and a bald head. One red thing each at most (a glove, a pencil).

| id | ModelId | Triangles | Height | Notes |
| --- | --- | --- | --- | --- |
| `monitor` | 29 | 7.2k | 2.3 with his hat | ink-blue coat buttoned to the chin, sash with a knot at his left hip (`knot`), stovepipe hat (`hat`), the hand bell (`weapon`) kept quiet on his left palm |
| `slate` | 30 | 2.1k | 1.35 | the slate (`slate`, 0.43 by 0.33 m, tilted 34 degrees so that it reads from above) in one red glove and one bare hand full of chalk. Always three |
| `ferry_dog` | 31 | 3.1k | 0.55 at the shoulder | one ear, a rope collar with a farthing on it. `mouth` is where whatever he carries belongs |
| `allbright` | 32 | 13k | 1.9, 2.0 with her candle | the register under her left arm (`book`, its `cover` opens), the pointer (`weapon`, 0.98 m ahead of her fist), the landing lamp (`lamp`, 0.42 m, its glass glows). Jaw (`jaw`) for speaking |

Seconds, bold blows and distances as above. "Right to left" is their own right.

- `monitor`: `idle` 3.4 loop (up on his toes and down again), `walk` 1.17 loop (1.2 m/s), `run` 0.80 loop (2.6 m/s, holding his hat), `hit` 0.3, `alert` 0.6, `attack` 1.7 (the bell, right to left at the height of a chest: starts at 0.72, straight ahead at **0.90**, at his left at 1.05; 1.4 m from where he stood, so let him step 0.6 m between 0.72 and 0.90), `attack2` 1.6 (one ring: the arm is up from 0.46, it **sounds at 0.90** and once more at 1.10, down at 1.36), `summon` 0.9 loop (goes on ringing over his head: strokes at **0.225** and 0.675; start it from `attack2` at 0.80), `stuck` 1.0 loop (looks up into the bell and knocks on it: when to hit him), `death` 1.8 (stands the bell on the floor before him at 0.94), `sit` 1.8 (on the ground, the bell in his lap).
- `slate`: `idle` 3.0 loop and three more to be found in, nothing in any of them moves: `speak` 0.5 loop (in the middle of a step, the slate askew), `circle` 0.5 loop (peeping over the top of it, one hand coming), `snuffout` 0.5 loop (leaning over, the hand nearly there). Use them in that order as they come nearer. `walk` 0.60 loop (1.2 m/s), `run` 0.33 loop (3.45 m/s, many small steps), `hit` 0.3, `alert` 0.6 (one eye over the edge, then the other), `attack` 0.8 (the hand is out at **0.35**, 0.95 m; back by 0.58), `sit` 1.2 and `rise` 0.8 (a bench 0.42 high; the coat reaches the floor, so nobody misses the bench), `death` 1.4.
- `ferry_dog`: `idle` 2.6 loop, `walk` 0.57 loop (1.4 m/s), `run` 0.33 loop (6.6 m/s), `stuck` 0.37 loop (5.1 m/s, the same with his head up and something in his mouth), `hit` 0.3, `alert` 0.6, `attack` 0.8 (his nose is on the floor and **he has it at 0.30**, 0.75 m ahead; head up at 0.56), `sit` 1.0 (as he was told), `death` 1.5 (lies down, looks round once, chin on the floor).
- `ferry_dog` at home, under the names the game has: `kneel` 2.4 loop (sits and leans to his left, his head up under a hand), `snuffout` 4.0 loop (asleep, curled up), `reach` 1.6 loop (points, right paw up), `speak` 0.9 (barks at **0.22** and **0.48**), `frenzy` 1.3 (shakes himself, nose first, tail last), `circle` 3.2 (over on his back and up again, from sitting to sitting), `summon` 0.4 loop (digs), `attack2` 0.8 loop (elbows down, tail up), `rise` 0.9 (from lying to standing).
- What he has on is bones of its own, folded away by `engine/dogparts.ts` when it is not wanted: the wax he was found in (`waxH`, `waxC`, `waxP`), Bess's scarf (`scarf`, `scarfT`; its stripes are the corners without blue, and both colours are put on in the game) and his bowl (`bowl`, modelled 1.6 m to his left). One mesh, one draw, whoever of them there is.
- Nobody has a clip for petting him: `engine/petting.ts` bends whoever is out over what she is doing and brings her left hand to his head.
- `allbright`, with the pointer: `idle` 3.2 loop (counts the rows, taps once at 2.16), `walk` 1.0 loop (1.3 m/s), `speak` 2.4 loop, `hit` 0.3, `alert` 0.6, `attack` 1.2 (up from 0.30, points at **0.60** and holds it until 0.88), `reach` 1.5 (rules a line right to left at the height of her shoulder: starts at 0.52, straight ahead at 0.74, at the edge of the page at **0.90**), `snuffout` 1.6 loop (the register open on her arm, down the page name by name; the tenth at 1.30: when to hit her), `summon` 1.3 (claps at 0.50 and **0.80**, the pointer under her arm), `circle` 1.2 loop (turns a crank 1.18 m up and 0.52 m ahead of her with her right hand, one turn a loop).
- `allbright`, third part: `rise` 2.0 is the change (the pointer lies on the floor at her right from 0.70; both the lamp and her hand are on the post from **1.17**, so take the game's own lamp away then; lifted at 1.30). Its post is 0.56 m ahead of her and 0.10 to her right, the ring of the lamp 1.42 m up, its foot at 1.00. After it only the clips with the lamp: `stuck` 2.4 loop (holds it out 0.9 m ahead, a hand behind her ear: when to hit her, and her `idle` from here on), `run` 0.70 loop (2.5 m/s), `attack2` 1.3 (the lamp right to left, **0.60**, 1.3 m), `frenzy` 2.2 (a step each: **0.50** right to left, **1.00** left to right, **1.50** over her head and down), `death` 1.8. There is no `hit` with the lamp.
- `allbright`, the end: `kneel` 3.0 (hangs the lamp back on the same post at 0.44 and lets go of it at 0.67: put the game's own there then; sits down by 1.30, opens the register at 1.70, rules a line under it from 2.02 to 2.36, shuts it at 2.68; stays) and from there `sit` 2.6 (folds her hands on it and looks up, over the water at her right). They want a seat 0.46 m high under her and a desk 0.80 m high whose near edge is 0.30 m ahead of her, 0.7 m wide and 0.5 deep.

### The Round's people

`tools/art/snowfolk.py` (models `lib/snow_people.py`, moves `lib/snow_clips.py`), by the same recipe. That place is deep blue with one warm yellow in it, so they are dark wool with snow on whatever of them looks up, and one light part each: a cream shawl; a thin line with a light at its end; a pale sack; a white neck; a bag of letters. One red thing each at most.

| id | ModelId | Triangles | Height | Notes |
| --- | --- | --- | --- | --- |
| `neighbour` | 35 | 2.3k | 1.55 | headscarf, a shawl long enough for two, one red mitten and one cream. Both arms are crooked at her sides with the elbows 0.42 m out: 0.74 to 0.80 m from one to the next and they are arm in arm |
| `lamplighter` | 36 | 4.6k | 2.3 with his hat | bottle green, a muffler down his back, the pole (`weapon`, 1.42 m ahead of his fist and 1.18 behind). `tip` is the flame at the end of it: hang the light there |
| `coalman` | 37 | 6.9k | 2.2 | a leather hat with a flap, the sack (`sack`, its string is its origin; `load` drawn up towards it is an empty one) |
| `goose` | 38 | 2.0k | 1.0 with the neck up | grey back, white neck. Wings are `wingL/R` and `tipL/R`, modelled spread and folded by every clip. `feather` lies under the floor until it is wanted |
| `perrin` | 39 | 14k | 2.0 with his cap | caped blue coat with snow to where he has been wading, bag at his left hip (`bag`), storm lantern at his right (`lantern`, its glass glows), stick (`weapon`, 0.98 m), `cap`, one `letter` with a red seal, a `fan` of five, a `pencil` behind his ear. Jaw (`jaw`) for speaking |

Seconds, bold blows and distances as above.

- `neighbour`: `idle` 3.0 loop, `walk` 0.90 loop (1.0 m/s; all three from the same moment and they are in step), `run` 0.53 loop (2.5 m/s), `hit` 0.3, `alert` 0.6, `attack` 1.3 (arms back from 0.26, both swept in to the middle at **0.80**, 0.7 m), `reach` 0.8 (hands shut at **0.40**, 0.66 m) and `attack2`, the same clip for whoever is alone, `stuck` 1.2 loop (has somebody by the arm and pats it), `circle` 2.4 loop (without the others: arms out, looks to both sides, small steps on the spot. **It does not turn her: the game does**), `rise` 1.2 (out of a heap of snow), `death` 1.6 (sits down in it).
- `lamplighter`: `idle` 3.6 loop, `walk` 1.10 loop (1.7 m/s, the pole on his shoulder), `run` 0.80 loop (3.3 m/s), `hit` 0.3, `alert` 0.6 (stamps the pole once at 0.26), `attack` 1.7 (the flame is on the snow 1.2 m ahead of him from **1.00** to 1.18), `attack2` 1.1 (straight out at **0.55**, the flame 1.9 m ahead), `snuffout` 1.5 (up to a lamp 2.9 m high, 0.9 m ahead; it is out at **0.90**), `death` 2.0 (kneels, the pole beside him from 1.24).
- `coalman`: `idle` 3.4 loop (hitches it up at 2.24), `walk` 1.20 loop (1.0 m/s), `run` 0.87 loop (1.9 m/s), `hit` 0.3, `alert` 0.6, `attack` 2.0 (over his head at 0.82, down at **1.10**, its middle 1.1 m ahead), `attack2` 1.4 (the same with less in it, **0.75**), `stuck` 2.4 loop (empty: beats his hands together, then round himself, the sack beside him: when to hit him), `summon` 2.0 (from there: three armfuls of snow at 0.50, 0.84 and **1.20**, on his shoulder again by 1.84), `death` 2.2 (puts it down behind him and sits on it).
- `goose`: `idle` 3.2 loop, `walk` 0.53 loop (0.66 m/s), `alert` 0.7 (neck up at 0.14, then low and hissing from 0.42) and `attack`, the same clip, which ends as `run` begins, `run` 0.27 loop (3.9 m/s, wings out, one beat a loop), `circle` 1.2 loop (once round a ring 0.36 m wide by itself, flapping), `hit` 0.3, `death` 1.8 (folded up, her neck round her, at 1.5; the feather is down at 1.6).
- `perrin`: `idle` 3.2 loop (looks up and down the lane, pats the bag at 2.05), `walk` 1.00 loop (1.4 m/s), `run` 0.70 loop (2.9 m/s), `speak` 2.4 loop, `hit` 0.3, `alert` 0.6 (a hand to his cap), `attack` 1.2 (into the bag at 0.20, five letters in his left hand from 0.33, gone from it at **0.60**, 0.7 m ahead of him at the height of his chest), `reach` 1.1 (knocks at 0.30 and **0.50**, 0.6 m ahead and 1.4 up), `kneel` 2.6 loop (one knee down, an address by the lantern: when to hit him), `circle` 3.2 loop (lost, the lantern held out: **turns round once by himself**), `summon` 1.5 (arms before his face from 0.30, flung open at **0.80**), `attack2` 1.1 (the stick, right to left, straight ahead at **0.55**, 1.5 m), `sit` 3.0 loop (in the snow, a letter on his knee; writes until 1.74, then looks up: when to hit him), `rise` 1.3 (from there: the letter is put away at 0.30, the stick picked up at 0.54).
- `perrin`, the end: `snuffout` 2.0 (no stick; the letter is in his hands from the first frame, he reads it, and has it against his chest from 1.74; stays) and `death` 2.8 (sits down on a step 0.36 high by 1.06, takes his cap off at 1.67, has it on his knee from 2.25; stays). The front edge of that step is where he stands.

## Dungeon kit: `public/assets/kit.glb`

One file, one mesh per piece, node names as below, all pieces sharing one material. Origin at the piece's floor centre unless noted. Pieces are drawn instanced.

| Attribute | Content |
| --- | --- |
| `TEXCOORD_0` | box-projected UV, 1 UV unit = 2 m |
| `TEXCOORD_1` | x = texture layer index (integer), y = emissive strength |
| `COLOR_0` | r = baked AO, g = edge wear, b = soot (darkens and roughens the surface; wax is known by its texture layer), a = tint variation |

Pieces (triangle ceilings; most should be far below): `floor_a/b/c` (2x2 m slabs, 120), `floor_grate` (200), `wall_a/b/c` (2 m long, 4 m tall, 0.5 m deep, face towards +Z, origin at the foot of the face centre, 700), `wall_low` (same, 0.9 m tall broken top, for walls between the camera and a room, 400), `wall_arch` (blind gothic arch with a niche, 900), `wall_niches` (burial niches with wax-covered shapes, 1200), `corner` (0.7 m square pier, 4.4 m tall, 400), `corner_low` (0.9 m), `pillar` (1 m, 5 m tall, clustered shafts, 1200), `pillar_broken` (900), `arch` (doorway for a 4 m opening, 1200), `gate` (iron bars filling the arch, 600), `stairs` (4 m wide, 4 m long, 400), `brazier` (standing iron bowl, 1.1 m, 500), `vigil_lamp` (the tall lamp of the objective, 2.4 m, 1500), `candles_a/b/c` (clusters with wax pools, 300), `candelabrum` (1.7 m, 600), `wall_torch` (iron sconce, origin on the wall face at y=0, flame at 2.1 m, 300), `sarcophagus` and `sarcophagus_open` (900), `mould_rack` (candle moulds on a frame, 900), `vat` (wax vat, glowing, 700), `bell_fallen` (mouth-up, wax inside, 900), `bench`, `lectern`, `table` (300), `rubble_a/b` (400), `chain` (hanging, 4 m, 300), `drip_a/b` (wax running down a wall, 300), `chest` and `chest_open` (600), `shoes` (one small pair, 200), `great_candle` (3 m wide, 7 m tall, eleven years of drips, 5000), `banner` (torn, 200), `bones` (300), `crate`, `barrel` (300).

The Late House (`tools/art/kit_house.py`), an oak and limewash kitchen: `door_frame` (free-standing in the abbey, 1.3 m wide, 2.4 m tall, on a stone step, facing +Z, 700), `door_light` (the glowing slice of kitchen inside it, same origin, seen from both sides, 400), `house_floor` (2x2 m boards, 200), `house_wall` (300), `house_wall_window` (small panes and a deep sill, 600), `house_wall_low` (0.9 m, for the near sides, 250), `house_corner` (0.7 m post, 3.8 m tall, 250), `house_door` (a wall with the door and the mat before it, 500), `beam` (6 m along X, underside at 3.4 m, onions and herbs, 350), `hearth` (2.6 m wide, stands out 1.2 m, three flames in the fire and two on the shelf, 1200), `armchair` (seat at 0.45 m, 700), `counter` (2 m, 900), `shelf_clothes` (1350), `shelf_things` (1350), `dipping_pot` (vat on an iron stove, rim at 0.96 m, flame in the stove door, 1200), `cupboard` (right door ajar, 1000), `table_laid` (1050), `stool` (0.45 m, 200), `rug` (3x2 m, 400), `hanging_lamp` (from 3.4 m, flame at 2.19 m, 350), `firewood` (700), `coat_pegs` (five coats on a rail and a sixth on a nail beyond its end, 1500), `kettle` (200), `dress_form` (500), `bundle` (0.5 m, what falls when she dies, 520), `pennies` (0.15 m, 250), `notice_board` (by the door, on the wall, four planks and three papers, 760).

What can be bought for the Late House (`tools/art/kit_mended.py`, a file of its own, `kit_mended.glb`, built with `python3 tools/art/kit.py --mended`; ceilings `MENDED_LIMIT`; names `MENDED_PIECES` in `src/world/kit.ts`): 29 pieces, all named `house_*`, loaded only once something has been bought (`wantsMended`). `house_bucket` and `house_boards`, which are there before that, are in `kit.glb`. Pictures have their middle as origin, `house_hand` its axle and `house_pendulum` the point it hangs from; `house_quilt` lies on `house_bed`, `house_sprouts`, `house_beans` and `house_bloom` on `house_plot`, each at the same origin. The heights of the dresser's shelves and of the clock's face are also in `src/world/furnish.ts`.

Flames are not modelled; the game draws them. For each piece with a flame, add an empty child named `flame` (or `flame.001`...) at the wick.

The Weir (`tools/art/kit_weir.py`, a file of its own, `kit_weir.glb`, built with `python3 tools/art/kit.py --weir`; its names and footprints are `WEIR_PIECES` and `SOLID` in `src/world/kit.ts`, its triangle ceilings `WEIR_LIMIT` in the script): 49 pieces. Underfoot `deck`, `cobble`, `shingle`, `bed` (2x2 m), `kerb_stone`, `kerb_timber` where water begins; walls `river_wall`, `paling`, `log_wall`, `mill_wall`, `cottage` (2 m long, face towards +Z like the abbey's); towards the river `quay_stone`, `quay_rope`, `post_low`, `post_tall`; `gateway` and `sluice_gate`, which goes down when it opens; and what stands about. `great_wheel` has its origin in its axle, which lies along z, and the game turns it. A night at the Weir loads `kit.glb` as well, for what every place has: lamps, chests, benches, the Late House. The abbey never loads the Weir's.

The Long Field (`tools/art/kit_field.py`, `kit_field.glb`, built with `python3 tools/art/kit.py --field`; names and footprints `FIELD_PIECES` and `SOLID` in `src/world/kit.ts`, triangle ceilings `FIELD_LIMIT` in the script): 50 pieces. Underfoot `stubble_a/b/c` (never turned, so that the rows run on), `track_a/b`, `thresh_a/b`; walls `hedge_a/b`, `barn_wall_a/b/c` under thatch and `barn_wall_d` where the roof came in, `rick_wall_a/b`; near sides `hurdle_a/b`, `bank_low`, `brick_low`; `post_corn`, `post_stub`, `gateposts`, each with a corn dolly; `field_gate`, which swings on its left post when it opens (`SWINGS` in `engine/dungeon.ts`); and what stands about. The corn itself is no piece: `engine/crop.ts` makes it, 76 stalks and 319 triangles to a square metre, and lays stubble over everything beyond the hedges. The evening comes from `Sky.evening()` (a low sun from the left that reaches everywhere) and `FIELD` in `engine/mood.ts`.

The Ferry School (`tools/art/kit_school.py`, `kit_school.glb`, built with `python3 tools/art/kit.py --school`; names and footprints `SCHOOL_PIECES` and `SOLID` in `src/world/kit.ts`, triangle ceilings `SCHOOL_LIMIT` in the script): 48 pieces. Underfoot `board_a/b` indoors, `sett_a/b` in the yard, `stage_a/b/new` over the river, `kerb_board`, `hopscotch` (chalk, 5.2 m, laid on the setts); walls `lime_wall_a/b`, `window_wall`, which glows by itself, `shed_wall`; near sides `low_wall` and, towards the river, `quay_rail`; `corner_post`, `stub_post`, `doorway` (4 m, with a lamp), `school_gate`, which swings like the Field's. `form_desk` is bench and desk in one and faces +Z; `coat_row_a/b` are 3.9 m of coats that nobody sees through (the generator lays `veil` along them). `far_bank` (26 m) and `far_bank_b` (11 m) are the other side of the river, with their waterline at 0; `far_window` is one lit window of it, and the game lights ten of them in the order they were laid once the landing lamp is down (`WINDOWS` in `engine/dungeon.ts`, `HOUSES` in the script and in `world/school.ts` must agree). One red runs through all of it: bell post, margin line, one mitten.

Look at the pieces with `python3 tools/art/look.py sheet out.png --field PIECE ...` (or `--school`) (dyes do not show there).

Leaves (`willow`, `reeds`) are bright by edge wear, not by a brighter dye: strips that thin catch little light.

The walls, `house_door`, `hearth` and `coat_pegs` have their origin at the foot of the wall's face and stand out towards +Z, like the abbey's walls; the house's walls are 3.72 m tall. Everything else in the house has its origin in the middle of its foot and its front towards +Z. A piece keeps its colour through its layer: wool is `cloth_bone`, warmed to madder by a trace of emission (0.05) and taken dark by soot.

## Textures: `public/assets/tex/`

Three KTX2 **array** textures, painted at 1024x1024 and shipped at 512x512 (256 pixels to the metre; the camera never sees more), full mip chain, same layer order: `albedo.ktx2` (ETC1S or UASTC, sRGB), `normal.ktx2` (UASTC, linear, +Y up), `orm.ktx2` (r = AO, g = roughness, b = metalness, linear). Each tiles over 2 m. Layers:

0 `slab` worn floor flagstones, 1 `brick` large dressed wall stone, 2 `trim` carved smooth stone, 3 `rough` broken rock and rubble, 4 `wax` old layered wax, 5 `iron` pitted black iron, 6 `wood` old oak, 7 `cloth_bone` for bone, cloth and paper.

The Weir has four more in files of its own, `weir_albedo.ktx2` and so on, which `engine/surfaces.ts` puts behind the eight on a night there: 8 `wet` old timber, 9 `tar` tarred boards, 10 `moss` mossy river stone, 11 `mud`. Same size, same encoding, or they will not join. The Long Field has its own four in the same place, `field_albedo.ktx2` and so on: 8 `straw` laid one way, 9 `earth` baked and cracked, 10 `redbrick`, 11 `board` silver oak. The Ferry School's, `school_albedo.ktx2` and so on: 8 `lime` limewashed boards, 9 `tarred` floor boards worn pale, 10 `sett` wet river stone, 11 `slate`.

Keep albedo dark and narrow (stone 0.04 to 0.18 linear), roughness varied: wet, polished walking lines on the slabs are what catches torchlight.

`normal` and `orm` are cut in two after encoding (`tools/splitktx.mjs`, which `textures.py` calls): the file of that name holds 256 pixels and below, `normal_fine.ktx2` the 512, which the game fetches once the door is open.

The encoder is `~/tools/basis_universal/bin/basisu` (built from source; `-tex_type 2darray -ktx2 -mipmap`).

## Size budget

All of `public/assets` under 25 MB. GLBs go through `node tools/pack.mjs <in> <out>` (quantisation and meshopt; turns of bones as 16-bit numbers, and no channel for a bone that only stays where it rests). `node tools/repack.mjs FILE ...` does the last two to characters that were packed before that: 1.2 MB less for all of them, no bone more than a millimetre away.
