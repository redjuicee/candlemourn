# Architecture

```
input ─► Simulation (fixed 60 Hz, no rendering, runs headless in Node) ─► events, components ─► Presenters (every frame)
             ▲                                                                                     characters, dungeon, effects,
             └── worker: level generation, paths, flow field                                       sound, UI
```

- **Simulation** (`src/game`, `src/world`): systems over typed-array components (`game/components.ts`). Deterministic: only `g.rng` and `g.time`, never `Math.random` or the clock. It never imports three.js, the DOM or anything under `engine`, `fx`, `audio`, `ui`.
- **Presentation** (`src/engine`, `src/fx`, `src/audio`, `src/ui`): reads components and events (`core/events.ts`), interpolates with `alpha`, never writes simulation state except through `g.commands` and `g.input`.
- Everything that hurts goes through `game/damage.ts`. Everything that spawns a fighter goes through `spawnFighter`.
- Angles: rot 0 faces +z, forward is `(sin rot, cos rot)`. The camera sits at +x, +z of its focus and looks towards -x, -z (yaw 45 degrees), 50 degrees down.

## Step order (`src/game/systems.ts`)

`player` → `home` → `enemies` → `boss` → `combat` (skills, projectiles, zones) → `status` → `movement` → `loot` → `level` → `corpses` → animation time.

## The level

`world/gen.ts` turns a seed into `DungeonData`. It draws one plan with the last door to the north and, for half of the seeds, turns it over its diagonal; `world/build.ts` has the frames that make that possible and the pass that puts walls round whatever was painted. `node tools/map.mjs <dir> <seed...>` draws seeds from above.

- **All floor is at y = 0**, except the eight steps before the last door, which go down 5 cm each (`DungeonData.ground`; movement adds it to `Transform.y`). The strip behind the eighth step has no slab on purpose: it is the gap.
- `stairs` pieces are for looking at only. They climb from their +z end to their -z end, out of a far wall, behind an `arch`.
- `pieces.lit` is 0 for candles nobody has lit. Every `chest` has a `chest_open` in the same place; show the one that `level.chestsOpen` asks for. The candle at nine in the Belfry is the only unlit one 3 m from that lamp.
- `solids` are the exact footprints of props. The bench in the Keeping has none, because the first sweep takes it.
- `packs` say when a pack comes in: `minLamps` lamps lit, or called by lamp `wave`. `systems/level.ts` makes them when the player is within 31 m, four bodies a step.
- `gates[0]` is the last door (three lamps). `gates[1]` is the door of the Keeping: open until the player is inside, shut until they die or win.
- Brazier events: 0..2 are the vigil lamps, 3..6 the arena lamps, 8..10 the braziers before the last door (`gateBraziers`).

`NavCore` holds one distance field, sampled every 25 cm, for walls, props and gates. Movement, line tests and paths all read it. The main thread and the worker each have one; paths and the flow field are worked out in the worker only.

**Bodies.** Set `Motion.vx/vz` every step. A knockback of v m/s carries a body v / 9 metres. Bodies queue behind each other instead of pushing on, unless one has more than 2.5 times the other's mass; the player always shoves. After placing a body by hand call `onLevelFloor(e)`.

## The Late House

- One room of the level's own grid (`world/home.ts`), never turned, 30 m clear of the abbey, so nobody walks there and no light or sound reaches across. `layDoor` puts a frame beside each lamp: its back to a far wall when there is one near, otherwise on floor with 1.35 m free all round. `DungeonData.home` has everything's place.
- `systems/home.ts` owns `home.inside`, `passing`, `cameBy`, `talking`, `nightsDone` and `best`. While `inside`: the player only walks (`P.led` means the held button leads to a person or a door), the dead take her for gone and go home, no pack comes in and the clock stands (`systems/level.ts`), nothing hurts.
- People are entities with `Folk` (their NpcId) and no `Health`; doors have `Doorway` (0..2 beside that lamp, 3 the house's own). `input.hover` may be either; a shut door is never hovered.
- Places (docs/PLACES.md): `g.run.area` decides which plan is laid (`world/gen.ts`), which kit files and texture layers load (`FILES` in `engine/kit.ts`, `OWN` in `engine/surfaces.ts`) and what the air and the moon are like (`OUTSIDE` in `engine/mood.ts`), each a table by `AreaId`. `?area=weir` or `?area=field` asks for one. Corn (Long Field): zones per metre in `DungeonData.corn`, heights and what has gone down in `level.corn` and `level.mown`, rules in `game/corn.ts`, picture in `engine/crop.ts`.
- `engine/water.ts` draws all the water of a place in one call, after everything solid, and writes depth. It has no lighting of three.js: the shader visits the light grid itself and keeps only what shines. Bodies push a sheet of 128 x 128 heights on the main thread, uploaded as slopes only while something still moves. How much water is left comes from `level.water` by zone (`game/water.ts`).
- `engine/mood.ts` changes fog, night colour, exposure and camera with the house, and runs the white-gold wash (`Pipeline.wash`). All of it is uniforms. Pieces of `kit.glb` may carry `burn.x` below zero: a pane of glass with night behind it.
- `engine/moments.ts` is what a fight says back: many finished at once (a breath of the page's clock through `moments.clock`, embers, a bell, a word from `words/moments.ts`), the light after the last of a hall, and the share of health at which her heart is heard. main.ts moves it on; effects, sound and interface read it. The simulation never knows, and the speed test keeps its pace.
- `engine/bodies.ts` is what a body does besides its clips, for the eye only: how the finished go down (`Fate`: cut, burnt black, rung and shaken; thrown off the floor when the blow was hard, turned so that they fall the way it went), how a heavy blow lifts one that stands, and the hero's weight (she leans into a start, out of a stop, and gives when struck). `TICKS_BURN` goes by class. Effects and sound ask it when somebody lands (`aloft`, `Fx.lands`). `engine/manners.ts` is what she does when left standing, by place (`MANNER_OF`), and how she stoops when nearly out; both are written over the pose like `petting.ts`. The picture's nudge on a blow is `CameraRig.nudge`, times the shake setting.
- `engine/keep.ts` is the only place that touches the stored night: `load`, `Keeper`, `forgetEverything`. Not with `?still`, `?bench` or `scene=arena`; `?fresh` begins from nothing. `nextNight` writes the save one night on and loads the page again past the title.

## Who owns what

| Area | Files | Exports others rely on |
| --- | --- | --- |
| Engine | `src/engine/**`, `src/main.ts`, `index.html`, `bench/**` | `View`, `Presenter`, render pipeline, character and dungeon renderers, overlay, benchmark |
| World | `src/world/**`, `src/game/systems/home.ts`, `src/game/systems/movement.ts`, `src/game/systems/level.ts` | `createWorldClient(): Promise<{ generate(seed): Promise<DungeonData>, nav(d): Nav }>` in `world/client.ts`; pure functions in `world/gen.ts` and `world/navcore.ts`; `movementSystem`, `createLevelSystem({ spawnEnemy, spawnOsmer, dropLoot, wakePack })`; `createLocalNav(d)` in `world/localnav.ts` for tests |
| Combat | `src/game/player/**`, `src/game/systems/{combat,status,loot}.ts`, `src/game/data/{skills,items}.ts` | `spawnPlayer(g)`, `playerSystem`, `combatSystem`, `statusSystem`, `lootSystem`, `fireProjectile(...)`, `addZone(...)` (both also used by enemies) |
| Enemies | `src/game/enemies/**`, `src/game/systems/corpses.ts`, `src/game/data/enemies.ts` | `spawnEnemy(g, model, x, z, rot, pack, pose, level, clip?, pace?): number`, `wake`, `wakePack`, `createEnemySystem(hooks)`, `createBossSystem(hooks)` with `hooks = { fireProjectile, addZone }`, `spawnOsmer(g, x, z)`, `corpseSystem`. The boss system owns the four arena lamps, relighting included. Every blow of the dead goes through `enemies/strikes.ts`, which paints it before it lands. `node test/enemies/trace.ts <scene>` draws how they move |
| Sound and UI | `src/audio/**`, `src/ui/**` | `audioPresenter`, `uiPresenter` |
| Effects | `src/fx/**` | `fxPresenter` |
| Words | `src/game/text.ts`, `src/game/data/vignettes.ts`, `docs/LORE.md`, `docs/ROOMS.md` | |
| Art | `tools/art/**`, `public/assets/**` | see `docs/ART.md` |

Change a file outside your area only when you must, keep it small, and say so in your report. Shared contracts are `game/components.ts`, `game/game.ts`, `game/ids.ts`, `core/events.ts`, `world/types.ts`, `engine/view.ts`: adding a field or an event is fine, changing the meaning of one is not.

## Interface and sound

- `src/ui/index.ts`: `uiPresenter`, `openTitle()`, `settings`, `onSetting`, `shell`. `src/audio/index.ts`: `audioPresenter`.
- The main loop: call `openTitle()` first; `await title.ready()` after warm-up (it resolves on "Go in"); do not step the simulation while `shell.paused`; give the game no input while `shell.blocked`, and no pointer while `shell.overPanel`; scale camera shake by `settings.shake`; pass `settings.dynamicRes`, `quality` and `frameGraph` to whoever they concern.
- A run starts again when `commands.restart()` is called; both presenters notice a new `Game` or a clock that went back by themselves.
- Sound is arithmetic, no files: `audio/sounds.ts` holds one recipe per effect with its loudness, `audio/bake.worker.ts` renders them behind the loading screen, `audio/mixer.ts` owns 33 voices and the limiter, `audio/music.ts` is the band. Linnet's song has nine notes to a line and stops after eight until the ending.
- The Weir, the Long Field and the Ferry School have sound of their own: `audio/rooms.ts` (air, echo and small noises of every room), `audio/kits/{weir,field,school}.sounds.ts` (recipes), `audio/kits/{weir,field,school}.ts` (`PlaceSounds`: ground, dead, keeper; asked before the abbey's own answers) and the two scores in `audio/music.ts` (`river`, `evening`). A night bakes only its own place (`needs`), and what the other four classes would play comes last, without the loading screen waiting for it (`canWait`). `node test/qa/ears.mjs --area=1` measures a place: fights, keeper, how far warnings rise over the rest, score, rooms. New recipes go at the end of `SOUNDS`.
- `/src/ui/sandbox.html?state=fight` shows any state of the interface without the game (list at the top of `sandbox.ts`). `/src/audio/listen.html` plays every sound and measures the mix.

## Testing

- `npm test` runs the headless tests with Node's own type stripping, so simulation code must use erasable TypeScript only (no enums, no parameter properties) and `.ts` import endings.
- `test/harness.ts` gives an empty room (`flatSim([...systems])`) to step any set of systems in.
- `npm run typecheck` checks everything.
- `node bench/shot.mjs` takes pictures, `node bench/run.mjs` runs the benchmark.
