# Effects

`fxPresenter` (in `index.ts`) turns events and components into fire, light, wax, smoke, floor warnings and damage numbers. It only reads the simulation.

## Joining it to the engine

1. **Scene depth.** Before `fxPresenter.init`, call `setSceneDistance(() => node)` with a TSL node that gives, for the current fragment of the effects pass, the distance along the camera's axis to the opaque surface, in metres and positive. Everything soft, hidden or laid on the floor uses it. Without it nothing hides behind walls.
2. **Passes.** `View.fxScene` holds four meshes, drawn in `renderOrder` 10, 15, 20, 30. They write premultiplied colour: final = scene x (1 - alpha) + rgb. The effects target must be cleared to 0, 0, 0, 0 and be a half-float format. `View.scene` gets one lit mesh (`fx solids`). For the first four frames all five are drawn, even when empty, so draw a few frames behind the loading screen to compile them. In the Round there is one more, `fx white` (places/white.ts, order 22): the snow that hides everything but a round about her. It lies under the warnings (24), which always show.
3. **Order.** Call `fxPresenter.frame` before `LightGrid.update`, because it places its lights there. After a new level, clear the grid first and call `fxPresenter.reset` after it.
4. **Bones.** Call `setBoneSource((entity, bone, out) => boolean)` from the character renderer, so flames sit on the real `flame`, `lantern` and `weapon` bones. Until then a fixed point per model is used, and a flame will float off a head that moves in its animation.
5. **Wicks.** Call `setWicks(data, count)` with the `flame` nodes of the placed pieces (x, y, z, width, height each). Until then one flame per dungeon light of kind torch, candle or brazier is used.
6. **Not done here.** `Ev.Shake` is left to the camera, and the lantern's own light to the engine. The effects add a second light to the lantern only while Censer spins.

`fxOptions.numbers` turns the damage numbers off, `fxOptions.headLights` the small lights on burning heads, `fxOptions.air` the drifting dust. `fxLights` has the lights as plain arrays, for an engine that wants to place them itself.

## What the effects expect from the simulation

| Event or component | Expected |
| --- | --- |
| `Cast` | sent when the clip starts (or later: the swing joins in at the clip's time). `v` = reach in metres |
| `Impact` | sent when a blow lands, with its place and `v` = radius. Needed for Snuff, Dawnfall, Vigil, TollSlam, WaxLob, OsmerFloor; Reap only for the third swing |
| `Telegraph` | `Circle` and `Ring`: x, z = middle, v = outer radius (ring: safe inside 0.55 of it). `Cone`: x, z = the attacker, v = reach; half angle 1.35 for Osmer, 1.3 Tollman, 0.9 others. `Line`: x, z = where it starts, v = length; half width 0.9 Osmer, 0.8 Tollman, 0.45 others. **The damage must use the same shapes.** The table is in `onTelegraph` |
| `ProjectileEnd` | x, y, z if it has them, otherwise the last place the shot was drawn |
| `Zone` | `life` counts down from `max`. A line starts at the transform and runs `len` along dx, dz |
| `Projectile` | y from the transform; a Cinder Lance is lifted to at least 1.05 m |
| `Pennies` | v = how many, x, z = where from. Up to 28 coins are drawn in a frame, whatever v is |
| `Door` | c 0: opens 0.7 s after the event (the lamp goes first). c 1, 2: she goes in, comes out. c 3: not now. An open door is one whose lamp is lit |
| `Bundle` | c 0 falls, 1 fetched, 2 gone. While `g.home.bundle` is set it glows there |
| `Ui` | `Strengthen` and `Change` while she talks to Maud light up the piece called `dipping_pot` |

## Files

| File | Draw calls | Holds |
| --- | --- | --- |
| `particles.ts` | 1 | every billboard: flames, fire, smoke, sparks, drops, beams. Written once at birth; the shader moves them |
| `decals.ts` | 1 | everything on the floor, laid on the real surface through the depth |
| `arcs.ts` | 1 | weapon trails, waves of wax, walls of fire |
| `solids.ts` | 1 | lit chips, wax in flight, the planted candle, keepsakes |
| `numbers.ts` | 1 | damage numbers |
| `house.ts` | none of its own | pennies, doors, the bundle, the hearth, the dipping pot. All of it goes through the meshes above, so there is nothing new to warm up |
| `places/weir.ts` | 3, only at the Weir and only while they show | water, drips, wet feet, the hands at the hem, the net (`net.ts`, with its lines), the river over Hester's floor (`wave.ts`), her paddles, the sluices |
| `places/field.ts` | none of its own | straw, chaff, dust, clods, birds, burning corn, scythes. What a blow there looks like is one line in `BLOWS`, by the name of its SkillId |
| `places/school.ts` | 1, only at the Ferry School | the fog (`fog.ts`: one sheet over the floor, how thick it lies by the metre in a small map that whoever walks through thins), chalk, slates in three, ink, breath, wet paws, both bells. Miss Allbright's own are `allbright.ts` |
| `allbright.ts` | none of its own | chalk lines and red margins, the beam (from `level.lamp`), the lamp in her hand, the squares of the register, what the ten windows throw on the river |
| `nights/finds.ts` | none of its own | what each find does, a beloved thing getting better, a year in the trade, a deed |
| `longway.ts` | 1 for everybody who walks, 1 for barrels, 1 for sheep; only on the Long Way Home and only while there are any | up to six walkers with lanterns (`places/walkerart.ts`: all twelve are one geometry, and the shader folds away whoever an instance is not), lights going out and on, feet, what goes over the narrow places, the wind, windows. Three real lights at the most, the rest is glow. Under it `places/road.ts` dresses the ground |
| `ground.ts` | | how warnings, wax, burns, breaks and her ring look in the stone: one function each, called by `decals.ts` |
| `art.ts` | | loads the four pictures under `public/assets/fx` and says how they are read |
| `recipes.ts`, `palette.ts` | | how each effect looks: tune here |
| `ramp.ts` | | `blaze`: every glow goes through it, white-hot over orange and deep red to soot. `ramp`: use instead of `smoothstep`, whose falling form is undefined on some graphics cards |

## The places

A place's effects are made in `init` when `g.run.area` is that place, and nowhere else. The wave and the paddles read nothing of Hester's: they come from her warnings (`Telegraph` with `HesterWave` or `HesterWheel`), so they are always where and when the damage is. Warnings have a dark hem outside their line, and in the Field a deeper red (`WARN_FIELD`), so that they read on black water and on gold stubble. New kinds in the shared meshes: `P.Straw`, `P.Bird`, `D.Ripple`, `D.Grip`, `D.Print`, `A.Water`, `S.Plank`.

To see any of it: `node bench/reel.mjs out.png --q "area=weir&seed=3" --js setup.js --at 0.2,0.5,1` makes a row of pictures from one loading, with the draws of each. `node bench/warm.mjs --area weir` plays a whole place and lists what was made after loading.

## The look of a blow

- Two switches, set in `Fx.init`: `fine` (everywhere but in the Long Field) is the new fire, smoke, wax and swings; `forged` (the abbey only, whose floors are stone) lets warnings come up through the floor. A place without them looks as it always did.
- `Manner` says how a warning shows: breaks (slam), bow (sweep), wax that seeps (throw), scratches (rush). The edge is always the exact shape the damage is measured with. Warnings that lie on one another burn as one: the shader gets up to `TOGETHER` of them and leaves out every edge that lies in another.
- A `Swing` may carry a `light` and what it `sheds`. Its hem (`slash1Hem`) is a second ribbon at the edge, which gives it a thickness.
- The pictures are made by `tools/art/fx_fire.py` (a fluid, 90 s) and `tools/art/fx.py`. Nothing is downloaded.
- To judge a blow: `node bench/blows.mjs OUT chain,lob,slam --dist dist`, a strip at the game's own camera.

## The effects room

`npm run dev`, then `/src/fx/dev/?play=dawnfall` (`&gl` for WebGL 2, `&tier=low`, `&zoom=2`, `&tm=aces`). The names are at the bottom of the page. Pictures: `node src/fx/dev/shots.mjs <folder> dawnfall=0.7,0.9 heavy=2.6`. Add `--cpu=1` for main-thread time and memory, `--layers` for how often each pixel is painted. It fails loudly on a shader error or a broken (NaN) pixel.
