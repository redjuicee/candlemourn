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

`player` → `enemies` → `boss` → `combat` (skills, projectiles, zones) → `status` → `movement` → `loot` → `level` → `corpses` → animation time.

## Who owns what

| Area | Files | Exports others rely on |
| --- | --- | --- |
| Engine | `src/engine/**`, `src/main.ts`, `index.html`, `bench/**` | `View`, `Presenter`, render pipeline, character and dungeon renderers, overlay, benchmark |
| World | `src/world/**`, `src/game/systems/movement.ts`, `src/game/systems/level.ts` | `createWorldClient(): Promise<{ generate(seed): Promise<DungeonData>, nav(d): Nav }>` in `world/client.ts`; pure functions in `world/gen.ts` and `world/navcore.ts`; `movementSystem`, `levelSystem` |
| Combat | `src/game/player/**`, `src/game/systems/{combat,status,loot}.ts`, `src/game/data/{skills,items}.ts` | `spawnPlayer(g)`, `playerSystem`, `combatSystem`, `statusSystem`, `lootSystem`, `fireProjectile(...)`, `addZone(...)` (both also used by enemies) |
| Enemies | `src/game/enemies/**`, `src/game/systems/corpses.ts`, `src/game/data/enemies.ts` | `spawnEnemy(g, model, x, z, rot, pack, pose, level, clip?, pace?): number`, `wake`, `wakePack`, `createEnemySystem(hooks)`, `createBossSystem(hooks)` with `hooks = { fireProjectile, addZone }`, `spawnOsmer(g, x, z)`, `corpseSystem`. The boss system owns the four arena lamps, relighting included. Every blow of the dead goes through `enemies/strikes.ts`, which paints it before it lands. `node test/enemies/trace.ts <scene>` draws how they move |
| Sound and UI | `src/audio/**`, `src/ui/**` | `audioPresenter`, `uiPresenter` |
| Effects | `src/fx/**` | `fxPresenter` |
| Words | `src/game/text.ts`, `src/game/data/vignettes.ts`, `docs/LORE.md`, `docs/ROOMS.md` | |
| Art | `tools/art/**`, `public/assets/**` | see `docs/ART.md` |

Change a file outside your area only when you must, keep it small, and say so in your report. Shared contracts are `game/components.ts`, `game/game.ts`, `game/ids.ts`, `core/events.ts`, `world/types.ts`, `engine/view.ts`: adding a field or an event is fine, changing the meaning of one is not.

## Testing

- `npm test` runs the headless tests with Node's own type stripping, so simulation code must use erasable TypeScript only (no enums, no parameter properties) and `.ts` import endings.
- `test/harness.ts` gives an empty room (`flatSim([...systems])`) to step any set of systems in.
- `npm run typecheck` checks everything.
- `node bench/shot.mjs` takes pictures, `node bench/run.mjs` runs the benchmark.
