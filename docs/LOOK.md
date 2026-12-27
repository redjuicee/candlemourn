# The look: painted bodies

What everything is made of, in one table that a test holds the code to: `docs/MATERIALS.md`.

A body used to be a smooth mesh with colours in its corners. Now it is sculpted finely (3 to 5 mm), lowered, unwrapped, and carries the fine surface and its materials in textures. Bones and clips stay exactly as they were.

| file | content |
| --- | --- |
| `char/<id>.glb` | skeleton and clips as in docs/ART.md; mesh with `POSITION NORMAL TEXCOORD_0 JOINTS_0 WEIGHTS_0`. **No `COLOR_0`: that is how the game knows that it is painted** |
| `char/<id>_color.ktx2` | rgb colour (sRGB), a occlusion |
| `char/<id>_normal.ktx2` | rgb the normal in bind space, metres' axes, `n * 0.5 + 0.5`; a what glows (head flame, lantern glass, molten wax) |
| `char/<id>_surface.ktx2` | r roughness, g metal, b how thin (wax, cloth that lets light through) |

`src/engine/paint.ts` loads them, `material()` in `src/engine/characters.ts` reads them; normals turn with the bones by three varyings, so there are no tangents and no seams.

`tools/art/hi/hi.py` is the whole way: `sculpt` (a field in metres to a fine mesh), `drape` (Blender's cloth), `thick`, `fuse`, `fewer`, `low` (xatlas), `bake`, `curve`, `bump`, `weights`, `ship`, `look`. `wax.py`: wax that runs down a body and hangs, skulls, hands, ropes. `glb.py`: another body on the old bones. `rigs/<id>.glb`: the old bodies, for their bones, clips and weights. `tallowed_a.py` shows how it all goes together: `sculpt` about 45 s, `bake` 10 s, painting and pictures 40 s; one step at a time by its first argument.

Budgets: a hero at most 26k triangles, the common dead 6 to 10k, big ones 14k. Paint as large as you like (2048, 1024), then **run `python3 tools/art/hi/slim.py <id>` after `ship`**: it makes the pictures as large as the camera sees them (the dead 512, 512, 256; a hero 1024, 512, 512) and brings a body from 3 MB to under half a one, 0.9 for a hero. A new painted body also goes into `PAINTED` in `src/engine/files.ts`, so that its pictures are fetched with it and not after it. `test/perf` says so if either was forgotten. One that can stand on the first stair of a first night goes into `APART_BODIES` beside it: the build then takes its pictures apart and the finest level comes behind the open door (`docs/PERFORMANCE.md`, Loading).

## The Mourner (`tools/art/hi/mourner.py`)

`make [part ...]` sculpts and drapes and keeps every part in `/tmp/hi_mourner/<part>.pkl`, so one part can be made again in seconds (the mantle takes 45 s, the skirt 35, the rest 1 to 6); `clay [part ...]` is a grey picture of them (30 s); `bake` unwraps, bakes, paints and ships (2 to 3 min); `paint` only the last half. `node bench/turn.mjs OUT.png --faces 0.8,3.9 --clips idle,7:0.18,13:0.6` shows her from close by in the staged fight's light, turned and held in any clip (number in `CLIPS`, second): the quickest honest look at a body.

Cloth goes by `tools/art/hi/cloth.py`: a sheet is a grid of rows and columns. `hang` lets Blender's solver drop it on what is under it, the next layer lies on the last one (hoop and body, six panels of the skirt, back panel, mantle). `cloth` gives it a thickness, tears the hem, and makes two pieces of it: outside with rim, and a lining with a sixth of the triangles and little room in the texture. Every corner keeps its place in the cloth (u, v) through the lowering, because the numbers ride along as vertex groups. So each sheet lies in the square as it was cut, one island and no crumbs (`lay`), and the painter knows threads, seams, the distance to the hem and where a mark is stitched. What the solver wants: bending 4 to 18 for heavy wool (under 2 it crumples like paper), fullness from the cut and not from shrinking, a coarse grid (2 to 3 cm) and smooth subdivision after it.

Two traps: `xatlas` takes two UV meshes for the same one if their arrays had the same address, so they are held until it is done; and what it cannot pack it leaves at (0, 0), which draws a thin line across the whole square (`lay` throws such triangles away).

Colour: the lights of the abbey bleach. Madder is painted at 0.026 to 0.10 linear in red and under 0.006 in the other two, steel at 0.12, brass at 0.10. Folds are darkened from the curvature at two widths, planes that look up are lighter.

What she wears can be dyed again: the attribute `_PART` in the file (one byte a corner) says which part a corner is: 1 hood, 2 shroud (mantle, back panel, skirt), 3 gloves, 4 boots, 5 the lantern's frame, 0 everything else. That is `PARTS` of `src/engine/worn.ts` plus one; 6 is the lower end of the shaft (`butt`), which the game leaves out while the second and third swing push it through her shoulder. The shader dyes each part (`dyeing` in `src/engine/dresses.ts`): folds, seams and dirt stay the texture's; the second coat takes the place of madder wherever there is any.

The colour and surface maps are ETC1S and the normals 1024: 2.9 MB together instead of 11. It looks clean at the nearest camera, but the two were never laid side by side.
The Tallowed (`tallowed_a.py`, `tallowed_b.py`; steps `sculpt bake paint poses`, all of them without an argument, 2 to 4 minutes each) share two files. `pour.py`: a `Flow` is a sheet of wax painted flat first, across by height, with its edge, its runs (arches between them, a drop at the end) and its holes; `coat()` gives it thickness on a skin, `shell()` leaves it hanging as a curtain, `rivers()` are the older runs beneath; `wax_paint` and `skin_paint` are their colours, `run()` the steps. `posed.py`: `clay()` draws the fine pieces before anything is baked, `poses()` the finished body in the middle of its clips: weights are judged there and not in the game. What was learnt: at 150 pixels wax must be large calm sheets with a few heavy runs (many thin ones turn to straw or fur); the head is the palest thing, shoulders and back a third darker; a face is only seen if the chin is up (the camera stands 52 degrees above); every limb that swings is a piece of its own with weights along it. The second pail is the first again on the same place of the texture (`twin`).

| | triangles | corners | textures, on the card | download |
| --- | --- | --- | --- | --- |
| `tallowed_a` | 9 143 (was 4 209) | 8 648 | 3 x 1024, about 4 MB (was none) | 3.2 MB |
| `tallowed_b` | 9 823 (was 4 318) | about 9 000 | 3 x 1024, about 4 MB (was none) | 3.1 MB |
## The Ringer, the Sexton, the Teller (`tools/art/hi/{ringer,sexton,teller}.py`)

Steps as for the Mourner (`make [piece ...]`, `clay`, `bake`, `paint`, `file`; then `slim.py <id>`), 1 to 2 minutes each but for the cloth. `tailor.py` puts the Mourner's tailoring on another skeleton, `trades.py` adds what the three share: laid rope (`rope`), straps, sheepskin, beards, hats out of one sheet (`hat`), skirts for any set of panels (`skirts`; `cut` takes away what lies under an apron and would come through it), bodies turned on a lathe (`turned`: the bell, the skep), and their colours (`Trade`: rope, fleece, bell metal, coiled straw). `python3 tools/art/hi/trades.py <id>` draws sixteen moments of the clips in 40 s without the game: look there for tears first.

| | triangles | corners | file and pictures | their one colour |
| --- | --- | --- | --- | --- |
| `ringer` | 23 745 (was 8 992) | 20 200 | 0.55 and 0.87 MB | verdigris, painted at 0.0026 0.033 0.0305 |
| `sexton` | 21 323 (was 9 078) | 17 400 | 0.47 and 0.83 MB | moss, 0.012 0.0245 0.0034: any greener and he is a toy |
| `teller` | 21 495 (was 10 008) | 17 000 | 0.48 and 0.84 MB | straw, 0.215 0.115 0.022 at its palest, over ink |

What each wears is dyed as on the Mourner. Where the shader finds a hero's own wool is `src/engine/owncloth.ts`, how bright each part is `PAINTED` in `src/engine/dresses.ts` (`paint` prints the numbers); a new painted hero needs a row in both. A corner may hand on sixteen numbers to its pixels and no more, and a painted hero uses all of them: another `varying` in `material()` and the body is not drawn at all, on WebGPU, with one line in the console.

What was learnt: a low skin that strays from the fine one (a hollow roll with too few triangles) bakes black spots, so make rolls solid; linen paler than 0.17 turns into a cow's hide beside wax; a pattern that runs round a crown by its angle makes a pumpkin; a hat hides the face from this camera whatever its brim does, so the hat has to be the face.

## Larger bodies: what chandler.py and tollman.py added

| file | content |
| --- | --- |
| `body.py` | strands of wax, sheets of cloth, `split` (a cloth's lining becomes a piece of its own with little room in the texture), colours by number, and the row of steps every body goes through: `sculpt [piece,...]`, `grey`, `bake`, `paint`, `film`, `all` |
| `charts.py` | our own unwrap: patches that grow over smoothed normals, opened by Blender, packed by outline. On the Chandler: 260 islands instead of about 1000, 58% of the square used instead of 23 to 34%. `TIGHT=1` packs well (about 40 s), without it xatlas packs (about 46%) |
| `pose.py` | a body in its clips as a sheet of pictures, without the game, in 15 to 40 s: the quickest way to see cloth tear or a hand go through a sleeve |
| `bench/portrait.mjs` | bodies alone in the hall's own light, from three sides |

- Every piece is kept in `/tmp/hi_<name>/`, so one can be sculpted again alone. Triangles per piece: `SHARE` in chandler.py, the `Piece(...)` lines in tollman.py (sculpt that piece again after a change).
- Weights are functions of place (`w_robe`, `w_arm`, `chain`), not the nearest old skin: nothing tears where limbs lie close together.
- `Piece`s whose cloth comes from a sheet need `<piece>_sheet.npz` beside them: `split` and the trims read it.
- What did not work: Blender's cloth for a stiff apron over deep folds (it falls through; a height field over the crests is better and takes a second), xatlas on lumpy wax, wax as pale as the noise allows (at 150 pixels it turns into zebra stripes: few heavy runs, dark cloth between them).

## Walls, pillars and timber (`tools/art/masonry.py`, `tools/art/kit_masonry.py`)

The old pieces were modelled stone by stone and wore one tile. Now one relief in metres is painted first (stones in uneven courses, chips, cracks, holes with the rubble behind them, a patch of brick, plaster in sheets, damp, moss, soot), and both the pictures and the model come out of it.

- `lay_stones` gives each stone its own crooked outline; `courses` deals them out. The stones over the left and right edge of a layer are the same in all walls, and a course ends at its top and bottom: any foot goes under any head, any length beside any other. Nothing else may touch an edge.
- `terra` puts corners where they are missed most (error of the relief) and stops at a number: a wall of 2 by 4 m takes about 200 corners. All normals of a face look straight out, the picture does the rest. `standing` says which stones of the upper half are left, `crown` lays rubble between the faces, `dirt` what gathers at the foot.
- `board` is a box without a bevel: a length of one strip of `timber`, whose worn edges, nails and end grain are painted. A table is 330 triangles, a crate 86.
- A low wall was 1500 to 1900 triangles and is 480; a barrel 253 and 242, but no longer the same barrel.
- To see a layer: `python3 tools/art/textures.py --abbey NAME`, then light its `albedo_N`, `normal_N` and `orm_N` in `tools/art/out`. `--encode` ships all ten (2 minutes); `python3 tools/art/kit.py --abbey PIECE ... --pack` builds pieces again. `node bench/spots.mjs OUT --pieces --rooms --at "44,84;39,20"` shows places and lists what every piece costs there.
- What was learnt: from this camera one sees the tops of walls more than their faces, so the top is the piece; paint joints softer than looks right up close, or a wall turns into crazy paving; stones 25 to 40 cm high read as an abbey, 17 cm ones as a garden wall.
- A trap: `kit.py` with names keeps pieces from the last run that finished. If a build stopped halfway, a new piece may be missing without a word, and the game shows the old one of the same name.
## A crowd out of a few bodies (`src/engine/looks.ts`, `gait.ts`, `bench/crowd.mjs`)

Every kind stays one draw, one model and three textures. What differs is one row of a texture for each body.

- **Parts.** Two bytes a corner travel with a painted body: `_PART`, a number (0: always there), and `_LOOSE`, how freely it swings (0 to 255). A look is a set of parts that are on; a corner of a part that is off goes to one point under the floor, so its triangles have no size. The numbers are `PART` in `tools/art/hi/<id>.py`; `test/engine/looks.test.ts` compares both sides. `looks.py` has the pieces that only some wear: hood, candles, drip pan, winding sheet, a sheaf of tapers, chains, broken beam ends. They are sculpted and baked with the body (step `extras`), so they cost no texture. `file` as a step writes only the model again.
- **Coats.** Wax and cloth are each multiplied by a colour of their own, told apart by how thin the surface is (the texture's third channel); `grime` over 0 is mud from the feet up, under 0 soot from the head down.
- **Who gets what.** `Wardrobe.dress` runs once, when somebody is first drawn: the look, coat and habit that are seen least within 7 m. Build (breadth above the hips, head, height) comes from the handle.
- **Movement.** Everybody walks on a clock of his own, 12% faster or slower; blows keep the world's time. Habits (one leg dragged, an arm held out, a hanging head, a sway) are turns of whole limbs over the clip and fade out before a blow. Heads turn to her first. A blow is a spring at the hips, away from her, the head a moment later. The dead lie with their limbs turned level with the floor.
- **What hangs.** One spring for each body; the vertex shader moves a corner by it times `_LOOSE` squared.
- **Triangles.** The index holds the model as made, 45%, about 20% and the shadow's, one after the other, made at load in about 0.2 s for all five. A kind is drawn with one of them at a time (`LEVEL`): whole over 440 pixels, the lightest under 105 or when there are more than 16 of it. So a kind is never two draws.
- **Outside the picture** nobody is posed or drawn, but for whoever's shadow may still fall into it, and the light of his wick stays.
- **Shine.** Where a normal map shrinks, its averaged normals get shorter; that loss is added to the roughness, so steel and wet wax don't flicker.

`node bench/crowd.mjs OUT` draws six of each kind in a row, twenty and sixty, and prints what the bodies cost; `--only film` is a tenth of a second between pictures.

## The Bidder, the Sin-Eater, the guest and the horse (`bidder.py`, `eater.py`, `guest.py`, `horse.py`, all by `tailor.py`)

- **`tailor.py`** is the Mourner's tailoring on another skeleton. `Hero(name, k, dx, hx, panels, y2)` reads the old body from `rigs/`, points the functions of `mourner.py` at its bones, and keeps the steps `make clay bake paint file look`. Everything is modelled at her size; `k` makes it larger when it is baked. `Stuff` is a painter: `wool`, `linen`, `leather`, `steel`, `skin`, `hair`, `wood`, each with its colours. `python3 tailor.py bidder idle:0:25,reap3:.3:200 OUT.png` shows the finished body in its clips (clip, second, turned by) in half a minute.
- A whole body is made in 2 to 3 minutes, baked and painted in 1.5. All of `make` for a second cape over the first: not the solver (it crumpled), but the first cape again, lifted off along its normals and calmed.
- **Patches** (`PATCH` in `eater.py`) are a list: place on the sheet, size, turn, stuff. `patches()` is asked twice, when the cloth is made (they lie 5 mm higher) and when it is painted (stuff, stitches).
- **Dark cloth has no colour to know it by.** Red wool is found by its red; black and soot are found by the corner: `_PART` 2 (skirts, cape) and 7 (cloth of their own that nothing worn dyes). `src/engine/owncloth.ts` says what takes the second coat. The vertex shader has no room for one more varying (16, all taken): 1 and 0.5 travel in the one that was there.
- Black is painted at 0.004 to 0.015 linear, bone white at 0.31 to 0.39, plum at 0.046 / 0.003 / 0.027. White braid 1 cm wide in dull silver is what makes black cloth readable at 150 pixels; wider or paler it becomes an outline drawn with a pen.
- The guest may visit anybody, so every night fetches him: 256, 256, 128 (`OWN` in `slim.py`), 124 kB for all three.

| | triangles | pictures | file |
| --- | --- | --- | --- |
| `bidder` | 24 630 (was 9 842) | 842 kB | 515 KB (was 362) |
| `eater` | 21 308 (was 12 460) | 825 kB | 476 KB (was 397) |
| `guest` | 5 231 (was 876) | 124 kB | 134 KB (was 66) |
| `horse` | 9 429 (was 2 324) | 407 kB | 154 KB (was 53) |

## The keeper and the dogs (`osmer.py`, `wickhound.py`)

- **Osmer's cope** is one sheet of 1000 by 560 numbers round him (`make_robe`): a profile swept round, then folds, the open front, the gold bands and the wax pressed out of it along its normal. It takes 2 seconds, needs no cloth solver, and cannot tear. Where wax lies is a map painted flat (`arches`: runs with round ends beside one another; `rise`: what crept up the folds from the floor); its thickness comes from the distance to its own edge, so every edge is rounded.
- **His face is two pieces.** `man` is an old man, `melted` the same face as wax has pulled it down. The mask is `_PART` 1; `Characters.wears` leaves it off from the third part of the fight on. Its hollows have a dark floor of their own in front of the man's eyes, or he would look out of them. It darkens nothing in the bake (`some=('mask',)`).
- **His crown** is built from the flame bones down: candle, ring, cap, and a pool of what they have melted, which glows. Move a bone and the candle follows.
- **What lies on the floor does not lie on his train**: bodies write `Crowd.clean` into the picture's alpha (0.92 for him, 1 for all others, 0 for whoever is played), and `fx/decals.ts` keeps off anything under 0.93.
- **The Wickhound** is a dark dog under a pale ridge: at sixty pixels only those two are left of it, and the glowing wicks. Its ribs are a wave in the field (`rib`). Two sets of stubs are parts of their own, so four dogs are four outlines.
- Trap: a closed shell that `charts.py` starts as a single patch cannot be opened and lies over itself in the texture. `Piece.charts` has to be more than the number of closed shells in a piece (`CHARTS`).
- `node bench/keeping.mjs OUT [--dawn 0,0.5,1] [--only alone,sweep,floor,reach,snuff,frenzy] [--eye 0.5]` finds a moment of his fight and shows it at any hour of the morning.

## The Weir's four (`drowned.py`, `eelwife.py`, `lockman.py`, `hester.py`; `riverfolk.py`)

- The old bodies are kept in `tools/art/hi/rigs`: bones, clips and what hangs on which bone come from there. Steps as for the others: `python3 tools/art/hi/<id>.py sculpt extras bake paint poses`, then `slim.py <id>`.
- `riverfolk.py` has what they share: a fist round a shaft, `drape_` (a skirt whose hem is *moved*, never cut: Hester's old one was cut by a threshold and came out in square teeth), and `Paint`: drowned flesh, wool that drips, linen with old flour on it, iron, weed, rope, wood. `go()` hands a table of triangles and packs with `charts.low(tight=True)`: 12 to 13 thousand for the common ones, 22 for her.
- Drowned: weed, net, sou'wester, long hair, rope, coat tails. Never hat and long hair together: it comes through the crown. Eelwife: net over the shoulder, shawl, eels out of the basket. Lockman: coil, weed, lantern, mussels, second cape. Who wears what: `src/engine/looks_weir.ts`.
- Thin mats of weed do not survive being made lower: islands of a few triangles turn into blades. On a hem it is paint; as a piece of its own it wants to lie on something and be one piece.

## The Weir's floors (`src/world/paving_weir.ts`, `src/engine/weirfloor.ts`, layers from `tools/art/weirstone.py`)

Laid like the abbey's, by its own hands: setts in arches or courses, rings round the wheelhouse, two lines of flat stone where the horses went, boards at the nets, slabs at the landing. `Low` says how far a place has sunk: stones lean into it, some are gone, the puddle sheet stands in it, weed grows round it. What stands about for the eye alone is `src/world/clutter_weir.ts`: gear at the foot of walls, reeds where water has come in.

## The Ferry School (`paving_school.ts`, `schoolfloor.ts`, `schoolroom.py`, `slate.py`, `monitor.py`, `allbright.py`)

- **The floors** are laid board by board (`paveSchool`): boards of three widths that end where a joist is, some mended with new deal, some gone; planks out of doors; setts in sagging rows with a way of flags through the yard and a ring round the pump. Layers 12 to 14 of the place's textures (`deal`, `sheets`, `desk`) come from `schoolroom.py` and carry height in the third channel, as the abbey's do. Nothing lies higher than 4 mm under the floor of the rules, and `test/world/paving.school.test.ts` watches that.
- **What is written on them** (nine names in a ring, *Nine gone home*, the hopscotch, ink) is one number a texel in the room's sheet: 0 to 127 ink, 129 to 255 chalk. Boots have rubbed it out where everybody walks. Pages, leaves and dust are laid on top (`leaf`, `page`).
- A flag may lean by 1 cm in a metre and no more: the bed is 3.6 cm down, and a corner under it looks like a hole.
- **Slate and Monitor** are swept coats (`swept`: a profile, then pleats, folds and an edge that turns in under the hem) with parts of their own by `_PART`. A Slate's sum is a plate a hair before the stone, one of three; their charts must not be of one size, or `charts.py` lays them over each other.
- **Miss Allbright** has the pointer, the register, its cover, the lamp and her watch chain on bones. Book and lamp are modelled where the rig keeps them, a metre to her side: move them and every clip misses them. Her apron follows the skirt's own folds (`gores`), so it needs no cloth and cannot sink into it.
- `node bench/school.mjs OUT --only "43,97;66,24;fight;near;keeper;row-30,29,32" [--q dawn=0.82]` shows places, a fight, her deck and the bodies in a row, on one page.

| | triangles | pictures | file |
| --- | --- | --- | --- |
| `slate` | 9 323 (was 2 500) | 390 kB | 199 KB |
| `monitor` | 12 325 (was 8 000) | 419 kB | 260 KB |
| `allbright` | 23 725 (was 13 179) | 462 kB | 504 KB, behind the title with the Monitor |

## The Long Field (`gleaner.py`, `harvey.py`, `mower.py`, `crowman.py`)

| | triangles | pictures | file |
| --- | --- | --- | --- |
| `gleaner` | 11 663 all parts on (was 2.1k) | 452 kB | 295 KB |
| `crowman` | 13 843 (was 4.3k) | 448 kB | 301 KB |
| `mower` | 13 930 (was 6k) | 444 kB | 316 KB |
| `harvey` | 22 241 (was 13k) | 474 kB | 556 KB |

- `fieldhand.py` is what the men share. `Hand(name)`: the old bones, weights down a limb, bare arms, a fist round a shaft, corduroy tied with straw, boots, the scythe, a straw hat. `Table`: one painter each for cloth, wax, leather, wood, a whetted blade, straw, a hat, iron.
- The ground there is gold and the light comes from low on the left, so from above only the top of a head, the shoulders and one long shadow are left of anybody. Every one has a shape of its own there: a bent back with a sheaf on it, a wide straw disc, a pale stump on a pair of shoulders, a black hat over a cross.
- A candle on a head is a stump with a rim and a pool, never a cone: from this camera a cone is a horn.
- Looks and coats are in `src/engine/looks_field.ts`; the numbers in `G` are `PART` in `gleaner.py`. The Crowman and the Mower have coats only.
- `node bench/field.mjs OUT --only row --kinds 25,26,27` puts them side by side, `near`, `fight` and `heavy` let them loose, `keeper` is Harvey.

## The Round: snow, and whoever goes about in it (`src/engine/snowground.ts`, `src/world/paving_snow.ts`, `tools/art/ground_snow.py`, `tools/art/hi/snowkin.py`)

- **The ground is one net that goes along with the picture**, 0.17 m from corner to corner, and no pieces of floor any more. `groundOf` (0.7 s, in the worker that makes the place) lays down two sheets for the whole village: how high the snow would stand, how high the bare ground, where ice and setts are, how open a place is to the sky and how dirty. The corners add what the rules know about how deep it lies tonight (`Winter.lies`), so ways are cut into it, feet are in it and it leans against walls. The rules' floor is flat as before.
- **Five pictures in one array** (`tex/snow_ground.ktx2`, 1.2 MB: crust, trodden, ice, setts, mud), each over its own number of metres. None has an edge anywhere: which of them is seen is decided by height and by the crust's own grain.
- **Footprints** (`footprints.ts`): a sheet of 40 by 40 metres that goes round, 20 dots to a metre; a print is there for about a hundred seconds.
- **What the rules lay on the floor lies on the snow**: ask `lieAt(x, z)` (`lie.ts`). Letters and what the dead drop do. It is 0 in every other place. Warnings follow the picture's depth and need nothing.
- **The moon** (`Sky.moonlit`, `docs/LIGHT.md`) stands low behind the roofs, so everything has a long shadow. Houses are open towards the camera, and light would come through the gaps: `shades.ts` puts a box in each that is only ever drawn into the shadows.
- **The five bodies** come out of one kit, `snowkin.py`: `robe` turns a profile round a body and folds it, `sheet` takes any grid of points, `Palette` has wool, wax, leather, snow and rime. Every body is one file with its pieces, its weights and its paint. A new one is `sculpt`, `grey`, `bake`, `film`, about three minutes in all.
- **Snow lies on whoever goes slowly**, thick on hats (a shape of its own) and in few whole patches on shoulders. Many small patches are a zebra from the game's camera. It goes with the wax for coats (`thin`), or a brown coat would have brown snow.
- Weights of one bone only: `Kin.two` adds a second with nothing on it. Without it a scarf went to the lamp at the end of the pole.
- The Neighbour has seven looks and six coats, the Lamplighter four and four, the Coalman four and three, geese two and four (`looks_snow.ts`). Perrin comes behind the title (`BEHIND` in `ids.ts`).
- `node bench/round.mjs OUT [--at x,z] [--kinds 35,36] [--only quiet,wide,near]` stages a fight there.

## The Late House (`homefolk.py`: `bess.py`, `maud.py`, `ida.py`, `tobit.py`)

Alive, and nearer to the player than anybody else. Rows of steps, robes and weights are snowkin's: `sculpt`, `grey`, `bake`, `film`, about two minutes a body (`TIGHT=1` for the bake), then `slim.py <id>`.

- **`face(c, R, r, ...)`** is one head for all four: skull, jaw, cheeks, nose, ears, eyeballs behind two lids, lips, and what smiling has done (`old`, `smile`, `lids`, `look`, `nose`, `wide`). Its four masks are eye, mouth, blood and lashes. The camera stands above: the chin has to be up 12 degrees in the bind pose (`rx(12)`), or one only sees hair.
- **What makes a face one likes**: the nose short and round, the corners of the mouth up, cheeks forward and red, brows thin. The first one had all of that the other way round and frightened everybody.
- **Hair** is strands over a cap (`wax.Beads`), painted along them; Bess's braid is three strands wound round each other and then round her head.
- **`frontal`** hangs an apron on any robe's profile, flatter than what is under it; Ida's rug is a sheet over her knees that knows its own squares.
- Every night fetches them: under 9 000 triangles, 512 / 320 / 192 (`FOLK` in `slim.py`), at most 260 kB of pictures each.

| | triangles | pictures | file |
| --- | --- | --- | --- |
| `bess` | 8 600 (was 5 493) | 242 kB | 141 KB |
| `maud` | 8 946 (was 5 924) | 249 kB | 146 KB |
| `ida` | 8 559 (was 6 598) | 257 kB | 123 KB |
| `tobit` | 8 957 (was 6 582) | 254 kB | 142 KB |

## Farthing, and what the six bring (`ferry_dog.py`, `longtable.py`, `belongings.py`)

- **Fur** is laid lock by lock: `flesh` is the dog without it, `flow` a unit vector at every point (which way a hair wants to go), `comb` grows a lock from each of some 2000 places, lets it stand off, lie down and hang, and `fuse` makes one skin of it all. The strands inside a lock are noise drawn out along the same `flow` (`strand_`). Two sets of locks: long narrow ones lying close, and few that stand off at chest, belly, breeches and tail; those are what his outline is made of. All of it is sculpted in 15 s.
- What was learnt: short broad locks with deep gaps are a knitted jumper, or scales; six times as long as wide is hair. The moonlight finds every edge, so half of the relief is taken out of the normals again and the locks are told apart by colour.
- **What he has on** hangs on bones of its own, as before (`src/engine/dogparts.ts` folds away what is not wanted). The scarf is painted white and counts as wax for the coats of `looks.ts` (`thin` over 0.32): its wool is a colour in his row, its stripes are one of two scarves by `_PART`. Wet, his fur is darker by the same row.
- `node bench/dog.mjs OUT.png [--wild] [--clips idle:.9:110:1,...]` shows him in any clip (clip, second, turned by, scarf); `--model 34` puts the table there, 17 to 20 the others.
- **The long table**: two bays are made and stand in turn, so eleven metres share one picture. The folds of the cloth are the same at both ends of a bay.
- Headstone, skep, bell frame and grave: 256, 256, 128, about 115 kB each for all three.

| | triangles | pictures | file |
| --- | --- | --- | --- |
| `ferry_dog` | 13 342 with everything on (was 3 133) | 460 kB | 351 KB (was 246) |
| `table` | 15 130 (was about 10 900) | 402 kB | 233 KB (was 180) |
| `headstone`, `skep`, `bell_frame`, `grave` | 1 000 to 1 650 (were 500 to 1 350) | 107 to 119 kB | 21 to 30 KB (were 14 to 39) |

## What stands about in every place (`tools/art/kit_yard.py`)

Benches, tables, crates, barrels and chests are built by the abbey's carpenters (`kit_masonry.py`, `kit_halls.py`) in every place, out of that place's own boards: `SHEETS` lays the abbey's strips over a picture that is there already (the Weir's `plank`, the School's `deal`, the Field's `board`). The Round had no timber: the sheet of its old ice is `weathered` now. So they cost corners and no pictures. The brazier and the vigil lamp are iron, the same in all four, and stand in `kit_elder.glb` (`kit.py --yard`, then `node tools/yard_kit.mjs`; after `split_kit.mjs`, if that was run). `node bench/things.mjs OUT.png --area weir --names crate,hull` shows any piece where it stands.

## Pictures of people from their bodies

`tools/art/portraits_hi.py` (the class page, both coats: `--second`) and `tools/art/icons/build_dead.mjs` (the register's prints) read the shipped files: bones, `idle`, the three pictures. Run them after a body has changed. In a print, light and dark come from the colour picture, evened out, or black wool is a black shape.

## The School, so that its dead are seen

`SCHOOL_LIFT` and `STEP` in `looks_school.ts`: more of the two lights that only bodies have, a paler edge, and cloth 1.65 times as light. The floor keeps its mood. Between its white sun and its gold one (`dawn_school.ts`: `goes`, `there`, `between`) the light changes faster than in the abbey, and the grey day itself fills the gap.

## The last old things (`tools/art/kit_things.py`, `src/engine/knit.ts`, `src/fx/nights/props.ts`)

- **What is built again** in the Weir, the Long Field and the Round stands in one file, `kit_things.py`, by place; `renewed()` puts each into its place's list instead of the old one of that name. Origin, footprint and flames stay. `python3 tools/art/kit.py --weir` (`--field`, `--snow`) builds a whole place in half a minute, with ceilings from its own `*_LIMIT`. The candelabrum is everybody's: `kit.py --yard`, then `node tools/yard_kit.mjs`.
- **No new picture.** Limewash is the river's cut stone, steeped in white (its cracks are plaster's cracks), in a skin of its own (`skin`): a swell, a tide mark with corners along it, holes with a broken lip (`ragged`, `lip`) and laths or rubble behind. Shingles, shutters, felloes and strakes are each cut from a board of the place's own sheet (`board`, `tiles`, `strakes`).
- **Cord and straw are cut by the shader** (`knit.ts`): layer 16 at the Weir is a net, layer 17 in the Field straws side by side, with ears up to u 64 and without from there on. No picture, no triangles, and never thinner than a pixel. A net is a cloth with folds; an eel trap a bottle with the same net round it. Only pieces named in `KNITTED` and `STRAWY` have that material.
- The Round's holly is the Field's thorn in its own green: `LEAFY`.
- **Cloth on a line** (`hang`, `folds`): it sags between its pegs, folds run down from them, wind leans on the lower half. What it was before were straight sheets with a wave in them, and those are tin.
- **Snow** (`cap` in `kit_snow.py`) is a cushion: superellipse across, tucked in under its edge, thick and thin along. A sheet that ends in the air is paper.
- **Everything made in code** (`Props`: capstans, the high stone, biers, shelves, niches, bell frames, chandeliers, the last road) has a grain now. `part()` finds the longest way through each part and says what it is by its colour (or `as`), and the pixel draws timber, stone, iron or earth from the one small picture of noise, as colour, shine and relief. Corners are 36 bytes instead of 52 and each is kept once.
- **Packing.** Sheets repeat, so `finish()` moves texture places by whole numbers to between 4 and 8: all of them have one exponent, and a kit is 3 to 6% smaller.
- What was learnt: flat blue strips in the ruts of the Wake were no water but the hill beyond the hedge, a plane that stood higher than the ruts are deep (`fx/places/hill.ts`).

## Stuff: what a body is made of, from close by (`src/engine/stuff.ts`, `tools/art/hi/faces.py`)

- **Seven tiles** of 256 by 256, 26 cm each, that every painted body shares: wool, linen, leather, skin, bone, iron, wax. A texel is a slope along either side, how light, how rough. They are numbers made while the first body loads, a tile a step, so nothing is fetched and there is no file; 2.3 MB on the card with their smaller levels. `node tools/art/stuff.mjs OUT.png` draws them.
- **Which one** lies on a spot is read off the body's own surface picture: metal over 0.5 is iron; rough over 0.72 is cloth (linen if it is pale, wool if not; but rough and thin over 0.24 is snow, which has no threads); thin over 0.2 is wax and over 0.06 skin; pale is bone, the rest leather. So a painter picks the stuff with the roughness he gives: hair at 0.62 got the cracks of leather, at 0.80 it is wool and right.
- **How it lies**: along the body's own picture, so threads run with the cloth as it was cut. The two directions come from how place and picture run over the screen (`dFdx`, `dFdy`); no corner and no varying has to bring them. `tilesAcross` measures once how large a body's picture is in metres.
- **One reading a pixel**, and none for anything whose pixel is larger than 14 mm (it fades from 7.5 mm). The low tier has none (`Quality.detail`).
- **Cloth does not shine** (`matt`): three.js gives every stuff 4% of white light back, which on wool painted at 0.02 is twice its colour. That was the plastic. Cloth has a quarter of it.
- **Faces** get 3.3 times the room in the picture that their size asks for (`ROOM`): at the cloth's 4 mm a texel an eye is seven dots wide. `living` is the head of the Late House with other numbers for those of the six whose face one sees; `alive` paints it: three bands of colour, stubble, brows, a dark ring round the iris and one spark that both eyes have on the same side. The spark is what makes somebody look back.
- To make a face again: `python3 tools/art/hi/<id>.py make head`, `bake`, `slim.py <id>` for one of the six, `sculpt head_`, `bake` for the four of the house. Then `portraits_hi.py <id> --both` for the class page. The brim, the peak and the chin have to leave the eyes free: at the eater's old cap the peak crossed his mouth, and nobody had seen it because there was no face to miss.
- `node bench/close.mjs OUT.png --who mourner,osmer:0.8:1.6,ida [--zoom 1,3]` puts anybody at the nearest the camera goes, on one page. The class page wears the same tiles (`portraits_hi.py`; `--near` draws only a head).
- What was learnt: a weave that is to be seen has to be three times as coarse as a real one, and its light and dark weaker than looks right in the tile, or pale cloth turns into a chessboard.

## Four who keep a light have faces (`elders.py`), and everybody is sewn (`needle.py`)

- **`Elder(c, r, pitch, roll, **shape)`** is a head that is not a doll's: bone, brow, sockets with an eyeball behind two lids, the bag below and the skin that hangs over, cheekbone and hollow, nose with wings and nostrils, the folds from nose and mouth, lines, ears. Four people are four rows in `SKIN` (shape) and `WEAR` (skin, eyes, brows, stubble). `python3 elders.py hester` shows one alone in 40 s, `elders.py grey` without colour: change a number there and not on the body.
- **Who they are.** Hester: long, strong bones, inner brows drawn up, eyes red from eleven years, two tracks where it has run down, flour on her forehead. Harvey: broad and heavy, a nose that has been sunburnt every August, white brows, lids that hang outwards. Miss Allbright: narrow, thin, awake, chalk on her cheeks, looks over her glasses. Perrin: long, mild, cheeks and nose red with cold, a moustache, and round his eyes what smiling at dogs has done.
- **Hats had to give way.** From 52 degrees above, the brim, the peak and the cap's rim hid three of the four altogether. Now their chins are up 19 to 24 degrees and what they wear is pushed back: a rim may not reach over the line that goes up from the eyes at 52 degrees. Clips are as they were.
- **`halves()`** gives the face four to five times the room of the back of the head: one skin, lowered once, in two pieces (`head`, `skull`). Skin has to stay under 0.64 in roughness, or the game takes it for linen (`stuff.ts`).
- **`needle.py`** goes over a body that is painted already: `hem` finds the edge of a sheet (or is told how far it is), turns a band of it under and sews it; `seam` draws a groove, puckers and stitches where a function is 0: a flat cut, or the line round an arm or a leg (`round_arm`). Stitches are 12 to 23 mm long: a true one is a tenth of a pixel.
- **Madder was pink** because the light from behind that only bodies have (`heroRim`) is blue, 0.6 0.92 1.6, and every wool gave back at least 13% of it. What is red gives back red now, and how much by place is `RED` in `characters.ts`: most in the Field, least in the Round. Other colours are untouched.
- `node bench/close.mjs OUT.png --who harvey:0.8:1.05 --q area=field --at keeper, --zoom 0.49,1,3` shows a keeper on his own floor.

| | triangles | pictures | file |
| --- | --- | --- | --- |
| `hester` | 22 357 | 460 kB (was 458) | 504 KB (was 511) |
| `harvey` | 22 241 | 471 kB (was 474) | 541 KB (was 556) |
| `allbright` | 23 805 | 453 kB (was 462) | 503 KB (was 504) |
| `perrin` | 22 327 | 461 kB (was 432) | 483 KB (was 486) |

