# Materials: everything that is drawn, and what it is made of

One row for each material or each thing made of one. `test/engine/materials.test.ts` reads this page and the code: a lit material that is in the code and not in here (or has no name) fails, and so does a row for something that is gone.

Look for yourself: `?still&show=rough`, `metal`, `albedo`, `normal`, `open` lays one of them bare over the whole picture (`engine/laidbare.ts`; magenta is what no light falls on), `bench/views.mjs --close` goes near the small things, and `await __cm.layers()` with `?still&show=layers` measures every layer of the kits.

## Rules

- **Metal is 0 or 1.** What lies between in a drawing is dirt, and `metal()` in `engine/matter.ts` puts it on one side or the other. Bare metal is allowed a gain (`bare`), since the drawings show it under its dirt.
- **Roughness**: wet stone 0.1 to 0.3, waxed wood 0.35 to 0.5, iron 0.35 to 0.6, wax 0.3 to 0.45, glazed ware 0.3 to 0.4, bare earthenware 0.7 to 0.8, sawn timber 0.6 to 0.8, stone 0.55 to 0.9, wool, earth and straw 0.85 to 1. Never one number over a whole thing: a hand, rain and rust all leave their own.
- **What is no metal gives back 2 to 80 %** of the light. One exception on purpose: a hero's black cloth is painted at 0.4 to 1.5 %, because at 2 % it goes grey under a lamp, and the heroes were made to that picture.
- **A highlight finer than a pixel is spread** over as much more of the surface (`calm`; the stone and the bodies have the same rule of their own), so nothing glitters while one walks.
- **Everybody gets the same light**: the key light and its shadow map, the grid of lamps, what the place gives back from all sides, shadows where things touch, shut-in corners and reflections (docs/GROUND.md), and the haze. All of that hangs on standing in the main scene with a lit material. Whoever adds a thing does nothing for it but give it a name and a row.
- Small things get their relief from one picture of noise in the shader (`relief`), without a texture of their own: five readings at most, nothing to load.

- A new solid thing of the effects is made with `solidThing()` (`engine/cheap.ts`) and not with three.js's own material: the same light for one reading less, and the short sum on low.

## Lit

"Cast / take" is the shadow of the moon or sun. Shut-in corners: what the drawing says itself; on top of it everything here gets the picture's own ambient occlusion.

| Material | What | Colour | Normals | Roughness | Metal | Shut-in | Cast / take | Holds |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `kit` | Every wall, pillar, bench, barrel, boat, stove, cart, grave: five kits, 18 layers each | drawn | drawn | drawn, a layer each; rain and wax on it make it shiny | layers of the abbey's iron only | drawn, and by the corner | yes / yes; not what lies flat, and not the School's walls, whose panes are painted where the light comes through | yes (mended: see below) |
| `kit floor` | The same for floors | drawn | drawn, laid stones tilt a little each | drawn, wet where water stands (0.06 to 0.3) | 0 | drawn, joints | no, it is the floor / yes | yes |
| `kit leaves and nets` | Leaves, reeds, hung nets, with holes cut out | drawn | drawn, both sides | drawn | 0 | drawn | yes, with their holes / yes | yes |
| `hall floor` | The abbey's laid floors | drawn, each stone its own | drawn and tilted | 0.26 to 0.94, polished by feet where they walk | 0 | drawn, joints | floor / yes | yes |
| `weir floor` | Planks, river stones and mud of the Weir | drawn | drawn | 0.24 (tar, wet) to 0.8 | 0 | drawn | floor / yes | yes |
| `school floor` | Boards, setts and lime of the Ferry School | drawn | drawn | drawn; boards waxed down their middle | 0 | drawn | floor / yes | yes |
| `house floor` | The Late House's boards and hearth | drawn | drawn | drawn; waxed | 0 | drawn | floor / yes | yes |
| `snow ground` | The Round: snow, trodden and shovelled | drawn | from its own heights | 0.74 to 0.81, ice under feet lower | 0 | from heights | floor / yes | yes |
| `field ground` | Earth, ruts and stubble of the Long Field | drawn | drawn | 0.8 to 1, mire 0.3 | 0 | drawn | floor / yes | yes |
| `field sward` | Its grass, blade by blade | by the blade | by the blade | by the blade | 0 | darker at the foot | no: too fine for a texel of the map / yes | yes |
| `corn` | Standing corn, and the same beyond the hedge | straw, ear, green | by the stalk, bent by wind | straw 0.70, ears 0.86, burnt 0.97 (mended: was one number) | 0 | darker at the foot | yes / yes | yes |
| `adrift` | What the rivers carry: logs, boards, reeds, barrels | by the piece | bent, grain (mended) | wet at the water's line (mended) | 0 | - | no: it lies in the water / yes | yes |
| `body` | Six heroes, all the dead, six keepers, everybody at home, companions, sheepdog and hounds, horse, what they hold and wear: 40 models | painted | painted, and stuff from close by (`stuff.ts`) | painted | painted: 0, or 0.75 to 1 where it is metal, less under rust | painted | yes, but whoever has fallen lies too flat for one / yes | yes; black cloth, see the rules |
| `body without pictures` | The same bodies on the low tier, or before their pictures are there | by the corner | by the corner | by the part | by the part | by the corner | yes / yes | as well as it can: no pictures are loaded there |
| `fx solids` | Keepsakes on the floor, chips, thrown wax, candles planted, plates, planks, snowballs | what it is brought, over cloth, wood, ware | cords, folds, weave, grain, runs (mended) | by what it is: wax 0.36, ware 0.32, cloth 0.9 (mended) | pewter only (mended) | darker in folds | what stands or lies, yes (mended); chips in the air no: too small, too many / yes | yes |
| `fx props` | Everything of the table below | by the part | grain, cracks, rust, crumbs, folds, dents of the hand (the last two mended) | by the part, and worn (mended) | 0 or 1 (mended: a coin and a cup had 0.55) | dark parts in the shape | see below / yes | yes |
| `fx walkers` | Whoever goes up the Long Way Home, far off | by the part | folds | by the part (mended) | lamps' iron, 1 (mended) | by the corner | yes / yes | yes |
| `fx barrels` | The barrels that roll | 16 staves, each its own (mended) | staves and seams (mended) | oak 0.6 to 0.8, hoops 0.45, more where they rust (mended) | hoops, but where they rust (mended) | seams | yes / yes | yes |
| `fx hall wax` | Candles of the Notice in their hundreds | wax, old and new | runs (mended) | 0.32 to 0.48 (mended) | 0 | - | no: each has a flame on it / yes (mended) | yes, and the flame lights it from inside |
| `fx hall names` | Gilded names under the niches | leaf | those of the letter's edge | 0.34 | 1 (mended: was 0.6) | - | no, it is paint on a stone / yes | yes |
| `fx hall bells` | The bells of the Belfry | bronze under its green | dents and turned rings (mended) | 0.3, dull where green (mended) | 1, but for the green (mended) | - | no: they swing in the dark above the light / yes | yes |
| `fx trees` | Apple trees in blossom | bark, petals | bark in ridges (mended) | bark 0.85 to 1, petals 0.7 (mended) | 0 | in the crown | yes / yes | yes |
| `fx frost` | The orchard's ground: grass, petals, and the frost over it | by the metre | from its own noise | grass 0.95, frost 0.28 to 0.55 | 0 | - | floor / yes | yes |
| `fx hill` | The hill beyond a small job's hedge | grass and old plough lines | clods (mended) | 0.78 to 0.98 (mended) | 0 | - | no / no: past the end of the shadow map | yes |
| `fx net` | An eelwife's net | twine, wet | round and wound, knots (mended) | wet twine 0.46, cork 0.85 (mended) | 0 | - | no: finer than a texel of the map / yes | yes |
| `fx lines` | Her lines across the way | twine | round and wound (mended) | 0.5 to 0.62 (mended) | 0 | - | no, the same / yes (mended) | yes |
| `fx wave` | The river coming over Hester's floor | water and foam | its own ripple | water 0.16, foam 0.75 | 0 | - | no: light goes through it / yes | yes |

### Things made of `fx props`

| Thing | Where | Made of | Casts |
| --- | --- | --- | --- |
| `fx dishes` | A dish and an end of candle, wherever somebody is remembered | pewter 0.36, wax 0.42 | no: a flame stands in it |
| `fx chairs` | A kitchen chair with a coat over it | oak 0.55 to 0.68, wool 0.92 | yes (mended) |
| `fx room` | What stands in the rooms of some nights: beds, font, harmonium, well | by the part | yes |
| `fx room parts` | What moves in them | by the part | yes |
| `fx sheep` | Three sheep on the Long Way Home | fleece 0.95 | yes |
| `fx lanterns` | Lanterns in the orchard's trees | iron 0.5, horn 0.2 with the flame behind it | yes |
| `fx apples` | Apples | skin 0.32 | yes |
| `fx lych gate` | The gate of the green | oak, shingles | yes |
| `fx bier` | The bier, and a sheet over it | oak, linen 0.9 | yes |
| `fx candle foot` | The foot of the great candle | iron | yes |
| `fx candle rings` | The great candle, ring by ring | wax 0.4, glows by itself | yes |
| `fx wax` | A drip of wax on its way to a hand | wax | no: the size of a thumb, in the air |
| `fx finger post` | Finger posts | oak, weathered | yes |
| `fx finger post arms` | Their arms | painted board 0.7 | yes |
| `fx cart` | Tobit's cart | oak, iron tyres, coal | yes |
| `fx houses` | The houses at the top of the hill | stone, slate, lit panes | yes |
| `fx beyond` | Heath beside the road | earth and what grows close on it | no: ground |
| `fx mound` | A grave's mound | earth | no: ground |
| `fx leaves` | The three great leaves of the Sea Gate | oak, tarred and wet below, iron bands | yes |
| `fx sluice` | The sluice | oak, iron | yes |
| `fx capstans` | The capstans | oak worn by the chain, iron | yes |
| `fx capstan feet` | The stones they turn on | stone | no: level with the floor |
| `fx high stone` | The high stone | stone, weed as high as the tide goes | yes |
| `fx fish` | Fish on the stones | wet scales 0.24 to 0.3 | yes |
| `fx hall shelf` | Shelves of the Notice | oak, worn | yes (mended) |
| `fx hall niche` | A niche with a jar in it that somebody lights | stone; earthenware 0.76, glazed 0.36 (mended: a flat sheet, and the wall came through it) | no: it is part of a wall, which does |
| `fx hall frame` | The bells' frame | oak | yes (mended) |
| `fx hall banner` | Banners | wool 0.9, dyed | yes |
| `fx hall coping` | Stone along the low walls | stone | no: the wall under it does |
| `fx hall cap` | The same at corners | stone | no, the same |
| `fx hall crown` | Rings of candles overhead | iron, wax | no: they hang over the light and would draw rings on the floor they light |
| `fx hall window` | A window with light in it | stone, panes that glow | no: in a wall |
| `fx hall runner` | The carpet | wool 0.95 | no: it lies flat |
| `fx hall morning` | What lies outside in the morning | earth, grass | no: ground |
| `fx hall house` | The house down there | stone, slate | no: past the end of the shadow map |
| `fx hall heath` | The heath about it | earth and what grows on it | no: ground |
| `fx hall sward` | Its grass | blades | no: too fine for a texel of the map |

## Not lit by the scene, and why

They have no row in the test: nothing here is a solid thing that a lamp could fall on, or it brings a lighting of its own that is more than the scene's.

| Material | What | Why |
| --- | --- | --- |
| `water` | Rivers, the tide, floods | It mirrors. Its own shader asks the grid of lamps, the key light, its shadow and the haze itself (`engine/water.ts`) |
| `yard`, `yard leaves` | What is seen out of the windows at home | Own light by the pixel: moon, windows, drawn normals, wet; the scene's lamps are indoors. What is all round comes from the same pictures as everywhere (`Around.stay`: a night in the open, or the Round's), and wet stones and puddles mirror it |
| `undercroft`, `deeps` | What lies under broken floors | Below the floor and in mist: painted with its own light, no lamp reaches it |
| `shades` | Whoever throws a shadow and is not in the picture | Draws in the shadow map only |
| outline, the player behind others | Line round whoever is pointed at, and the hero through a wall | They tell something; light would take it away |
| flames, `fx particles`, `fx arcs`, `motes` | Fire, sparks, smoke, blows, dust | They give light, or are lit air: smoke and dust ask the lamps once for each grain, not for each pixel |
| `fx floor` | Warnings, circles, stains, cracks | Laid on the picture of a floor that is lit already; stains darken and wet it, warnings must be read in any light |
| `fx fog`, `fx white`, `fx rain`, `fx snow`, `fx yard rain` | Weather | Air. Takes the place's colour and what the lamps near it give |
| `fx numbers` | Numbers | Writing |

## What the kits' layers measure

Of the pictures as they are loaded, middle of each layer (5 to 95 % in brackets where it is wide). `await __cm.layers()` prints them.

| | Gives back | Roughness |
| --- | --- | --- |
| Abbey: slab, brick, trim, rough stone | 6, 9, 11, 8 % | 0.32 to 0.89 |
| wax | 33 % | 0.34 to 0.57 |
| iron (metal) | 7 %, times 1.7 where it is bare | 0.43 to 0.63 |
| timber | 6 % | 0.71 to 0.79 |
| cloth | 18 % | 0.56 to 0.95 |
| its laid floors | 3 to 25 % | 0.26 to 0.94 |
| Weir: wet stone, river stone, planks | 5, 9, 6 % | 0.31 to 0.74, 0.37 to 0.53, 0.40 to 0.54 |
| tar | 1.5 % (tar is that black) | 0.24 to 0.49 |
| Field: straw, earth, brick, board, litter, turf, mire | 19, 9, 12, 13, 17, 9, 5 % | 0.6 to 1 |
| School: lime, sett, slate, deal, sheets | 34, 13, 5, 7, 29 % | 0.45 to 0.95 |
| Round: snow, cob, trodden, weathered board | 59, 31, 29, 10 % | 0.74 to 0.81 snow |

## What was wrong

- **Wood that was metal.** The kits share one shader, and it took metal out of a channel that says so for the abbey's eight layers and means height for the others'. A bench, a crate, a table, the great wheel and the punt at the Weir were four fifths metal: dark, with a grey shine. Now they are wood, and iron is iron for that (`IRON` in `dungeon.ts`).
- **Half metal** on pewter, coins, gilding, lamps, fish.
- **One roughness for a whole thing**: corn, the hill, nets, bark, wax, props that were neither timber nor stone nor iron.
- **Keepsakes** were beige lumps. They are tied up in homespun, with a cord and somebody's seal; so is how one tells them from a stone.
