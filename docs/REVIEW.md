# Code review

Findings first, worst first, then how to run the checks. Every finding was reproduced with a script unless it says "read".

**Pass 1:** `main` at `3e6d625`, 2026-12-22. **Pass 2:** all finished branches together, the same day. Nothing here says anything about 60 fps: no graphics card has run this code yet.

## Pass 2: the branches together

All of engine, world, combat, enemies, audioui, effects, icons, playbot, enemyart and qa-play merged in a throwaway worktree. kit and heroart left out. "Run" = I reproduced it, "read" = from the code only.

Good news first: with every real system wired, seeds 1 to 4 play from the door to Osmer without getting stuck (about 5 minutes, 222 to 233 kills). A step costs 0.03 ms, 99th 1.7 ms. Draw calls look safe: at most 35 kinds of kit piece in view, 25 of them casting.

### A. To make the merge build

1. **One conflict: `src/core/events.ts`** (enemies). Keep GateClose 25, Speak 27, TelegraphEnd 28, and the longer comments from combat/world.
2. **Three type errors after the merge.** `src/engine/gridnav.ts:11` and `test/bot/field.ts:124` lack `Nav.resolve` (new in world). `src/fx/dev/main.ts:76` builds a View without pipeline, crowd, rig, flames.
3. **Real systems, in this order** (from `tools/playthrough.mjs`): playerSystem, createEnemySystem(hooks), createBossSystem(hooks), combatSystem, statusSystem, movementSystem, lootSystem, createLevelSystem({ spawnEnemy, spawnOsmer, dropLoot, wakePack }), corpseSystem, with hooks = { fireProjectile, addZone }. Then `spawnPlayer(g)` before `sim.init()`. Drop the import of `engine/standin.ts` from `src/game/systems.ts`: the purity check fails on it.
4. **`engine/level.ts` always returns the arena.** Use `createWorldClient()`: `generate(seed)`, then `nav(d)`.
5. **`commands.restart` is nobody's.** "Again" on the ending and in the menu calls it and it does nothing. Simplest safe version: reload the page with a new seed. An in-page restart must also cover: component arrays (finding 2 of pass 1, still open), and queries kept by `Input` and `main.ts`.
6. **`shell.paused`, `shell.blocked`, `shell.overPanel` are not read by `main.ts`**, so the menu doesn't pause and clicks go through it. Settings `quality`, `dynamicRes`, `shake`, `frameGraph` are not read either: the engine uses its own key `candlemourn.tier`.
7. **Effects need, before `init`:** `setSceneDistance`, `setBoneSource` (from `crowd.socket`), `setWicks`. Without the first nothing hides behind walls.

### B. Speed

1. **Everything that burns is drawn and lit twice.** Engine (`Dungeon` wicks, `Flames`, `CrowdLight`) and effects (`showBodies`, `showWicks`, `lamps`, `headLights: 8`) both draw head flames, torches and lamps. Give flames one owner. Quick version: `fxOptions.headLights = 0`, `setWicks(empty, 0)`, and take the engine's `flames.put` for heads and lamps out. Read.
2. **Damage numbers twice:** effects and `src/ui/world.ts` both draw them. Set `fxOptions.numbers = false`; the UI's follows the player's setting. Read.
3. **The benchmark stops being the heavy fight once real systems are in.** `?bench` gets its 60 enemies from `standinSystem`. After the switch it measures an almost empty stair and passes. It needs its own 60 (spawnEnemy, refilled), all skills unlocked (`ps.unlocked` is by level now), and a FAIL below 60 on screen: `bench/run.mjs` prints the count and never judges it. Also: with a real `CHROME` it still sets a 128 MB young heap, which hides the collection pauses a player gets from three.js's 150 to 290 KB a frame. And a pass at 50% render scale should say so. Read.
4. **Shadow budget still goes by slot number** (`engine/lights.ts:148`, pass 1). The level's 53 lights come first, so they take the lantern's place, which is added last in `main.ts:87`. In 159 spots on three levels the lantern casts no body shadows in 34 on high, 137 on medium and all 159 on low. Trace the lantern first, then nearest first. Run.
5. **Without a GPU timer the render scale still climbs until it misses a frame, for ever** (pass 1, `engine/drs.ts` unchanged). Remember the scale that missed and stay under it for a minute.
6. **Garbage per step is about 12 KB with the real systems.** All of it boxed numbers, no objects, and small beside three.js. Cheap win: `pushX`/`pushZ` in `enemies/move.ts` as a two-place Float64Array instead of module-level `let`s. Run.

### C. Warnings that lie (effects against enemies)

`src/fx/index.ts:382` guesses; the event now carries the truth in `y` (`events.y[i]`: cone half angle, line half width, ring inner radius in metres). Fix for all of it: `second = b.y[i]`; Line: `rad = second`; Cone: `len = second`; Ring: `len = second / r`.

| Attack | Drawn | Real |
| --- | --- | --- |
| Tallowed lunge, half width | 0.45 | 0.55 and 0.65 |
| Wickhound leap, half width | 0.45 | 0.60 |
| Chandler ladle, half angle | 0.90 | 1.00 |
| Tollman sweep, half angle | 1.30 | 1.50 |
| Tollman shock ring, safe inside | 2.86 m | 2.10 m |
| Osmer rings, safe inside | 3.6, 5.4, 7.3 m | 3.3, 6.6, 9.9 m |
| Osmer reach, half width | 0.90 | 0.70 |
| Osmer spokes, half width | 0.90 | 0.85 |
| Osmer sweep, half angle | 1.35 | 1.10 |
| Osmer frenzy, half angle | 1.35 | 0.80 |
| Tallowed swipe, half angle | 0.90 | 0.80 and 0.90 |

Circles and all lengths match. Drawn smaller than real is the bad kind: the player is hit on clean floor.

More on warnings, same file:
- **Ev.TelegraphEnd is ignored.** When a blow is interrupted (Osmer flinching, changing phase, or the player dying) its warning stays on the floor and flashes as if it landed. Dead and stunned attackers are handled already, so in an ordinary fight it is rare (3 of 52 in a minute); with Osmer it is every flinch and phase. Drop every warning whose `wBy` is that attacker. Run.
- **Warnings run ahead during hit-stop and while paused.** They age by `dt * g.hitStop`, but hit-stop is now `g.hitStopFor` inside `Simulation.step` and `hitStop` stays 1. Store the landing time (`g.time + w`) and draw from `g.time`. Read.
- **The enemies' attack effects never play.** `onCast` has arcs and splashes for every enemy and Osmer move, but enemies never emit `Ev.Cast`, only Telegraph and Impact. Simplest: at the end of `onTelegraph`, run the enemy cases of `onCast` with the skill from `b`. Skip OsmerFloor there. Run (no Cast from anyone but the player in a full fight).
- **Osmer's eight spokes become eight explosions.** Each spoke lands as its own `Impact` at the same point with v = 14, so `onImpact` stacks eight 14 m wax walls, 8 x 52 ring particles, 112 chips and 8 lights in one frame. Wrong picture and the likeliest frame spike in the boss fight. For OsmerFloor, draw the burst once per frame. Read.

### D. Bugs in play

1. **The ending can lock up.** If Osmer falls while the Mourner is already out (a burn or a fire line finishes him), the state goes to `naming` while the death screen is up. Pressing Get up sets it back to `playing`: Osmer stands there with 1 health, can't be hurt, and the ending never comes. Fix in `systems/level.ts` `respawn`: keep `level.state` when it is `naming`. Or in `osmer.ts` `think`: don't start the naming while `ps.dead`. Run.
2. **The dead Mourner keeps dying** (pass 1, still open): one puddle and one burn give 21 Death events in 4 seconds. Return 0 at the top of `damage()` when the target is the player and `ps.dead`. Run.
3. **The first cherished keepsake is never announced.** `ui/index.ts` `cherished()` looks on the floor and then at the last thing in the bag, but an item for an empty slot goes straight on. It shows nothing, or names the wrong item. Have loot put the slot in the event, or look in `equipped` too. Run.
4. **The three braziers at the last door always burn.** The level says which wicks start unlit (`pieces.lit`) and lights `gateBraziers` one per lamp; `engine/dungeon.ts` reads neither, so the count of lamps isn't shown. Read.
5. **The interface never uses the 52 pictures** from the icons branch; `src/ui/icons.ts` has its own drawings. `docs/ICONS.md` has the five lines. Read.
6. **The test player plays a pretend game.** `test/bot/rig.ts` looks for `enemySystem`, `bossSystem`, `levelSystem`, `createNav`. The branches export `createEnemySystem(hooks)`, `createBossSystem(hooks)`, `createLevelSystem({...})`, `createLocalNav`. Until that is fixed, every balance number comes from stand-in enemies. Easiest: have it import the list from `src/game/systems.ts`. Run.

### E. Smaller

- Eight `smoothstep` calls with the edges reversed (`engine/dungeon.ts:86`, `engine/flames.ts:40-43`): undefined in the standard, fine on most cards. `src/fx/ramp.ts` is the safe version. `lights.ts:282` still normalizes a vector that can be zero.
- `wakePack` calls `world.query()` during play; use the `brains` query it already has.
- `Impact` for the Tollman's shock ring has no `w`, so the sound plays it as a second full slam.
- `ASSETS.md` still missing.
- Two real allocations in the loop: the closure in `audio/index.ts:277` and the `wakePack` query above. The check lists them.
- `npm test` after the merge should fail only on: `ASSETS.md`, those two, and the shader lines above. The checks on branch `review` now follow the real systems from `src/game/systems.ts`: ten minutes with 60 enemies, nothing leaks, no broken numbers, same seed gives the same fight.

### Checked and fine

Stepping: 60 enemies, all skills, one minute: median 0.09 ms, at most 29 events a step (the ring holds 1024), 7 warnings at once (effects keep 48). Pathfinding and level building are in the worker; opening a gate costs 1 ms. The interface writes only what changed. Audio makes one node per sound. Projectile and pickup events carry a place now. Burn ticks no longer hit the 1-damage floor. All five enemy models pass size, bone and clip limits. Combat 49 and enemies 24 tests pass on the merged tree.

Not checked: real frame rate (no graphics card), kit, heroart, how anything feels.

## Pass 1: findings in main

Fixed since: 5. No longer matters: 1 (burns come in half-second ticks), 7 (every caller skips bodies). Still open: 2, 3, 4, 6, 8 (nothing nests yet) and 9.

### 1. Damage over time will do about ten times too much
**Where:** `src/game/damage.ts:16`, `Math.max(1, ...)`.
**How to see it:** call `damage(g, e, -1, 6 / 60, HitFlag.Burn, 0, 0, 0)` once per step for a second, which is a burn of 6 per second. It takes 60 health.
**Why it matters:** burns, fire lines, wax puddles and Vigil are all "per second" values (`Status.burn`, `Zone.dps`), so any system that applies them every step hits this floor.
**Fix:** skip the floor when `flags & HitFlag.Burn`, or state in `damage.ts` that burns must be applied in ticks of at least a quarter second. Combat and enemies both need to know which.

### 2. A new game inherits the old one's bodies
**Where:** `src/core/ecs.ts:97` (`add`), `src/game/state.ts:30` (`newGame`).
**How to see it:** component arrays belong to the module, not to the `World`. Make a game, give entity 0 `invuln = 50` and `dissolve = 0.9`, then call `newGame` again. The first fighter of the new game is invulnerable, 90% dissolved and still sliding from the last knockback.
**Why it matters:** if `restart()` builds a new game instead of calling `world.reset()`, the second run starts with enemies that can't be hurt. It also leaks between tests in one file.
**Fix:** in `add`, clear the component when the entity did not have it yet: `if (!(this.mask[e]! & c.bit)) c.clear(e);`. It then holds for every future component.

### 3. The lantern loses its character shadows when torches come first
**Where:** `src/engine/lights.ts:148`.
**How to see it:** add eight torches with `CharacterShadows`, then the lantern with `Dynamic | CharacterShadows`, set `dynamicBudget = 6` and stand a body 3 m from the lantern. The lantern's shadow row stays empty. Lights that drop out of the budget also keep the last shadow they had, frozen on the floor.
**Why it matters:** the comment says "the nearest few", but the budget goes to the lowest slot numbers. Torches are placed with the level, so they win over the lantern and spells. The low tier's budget is 1.
**Fix:** always trace the lantern first, then share the rest by distance to the focus, or in turn. When a light loses its place, redraw it once without bodies.

### 4. A dead player keeps dying
**Where:** `src/game/damage.ts:14` and `:36`.
**How to see it:** hit a 30-health player five times for 20. The bus carries five `Hit` and four `Death` events, and the body slides off on the added knockback.
**Why it matters:** effects and sound play the death again on every later hit, and enemies keep landing hits on a body.
**Fix:** return 0 at the top of `damage` when `onPlayer && g.ps.dead`.

### 5. Effects can't tell where a shot or a pickup ended
**Where:** `src/core/events.ts:46` (`ProjectileEnd`) and `:22` (`LootPickup`), with `World.flush`.
**How to see it:** both events name only an entity. The entity is cleared at the end of the same step, before any presenter runs, so `Transform.x[a]` reads 0. The burst appears at the corner of the map.
**Fix:** document `x/y/z` on both events and have combat and loot fill them in. Effects should read the event and never the entity.

### 6. Without a GPU timer, dynamic resolution drops a frame every few seconds for ever
**Where:** `src/engine/drs.ts:38-44`.
**How to see it:** run the class against a simple GPU model (2 ms fixed, the rest by pixels, 18 ms at full scale, 60 Hz). With timings it settles with no late frame after 20 seconds. Without them it climbs until it misses, drops and climbs again: 44 late frames in the next 100 seconds, each 33.3 ms.
**Why it matters:** each one breaks "no frame over 33 ms".
**Fix:** remember the scale that last missed and stay below it for a minute or so, doubling the wait each time it misses again. The overshoot with timings is finding 5 in `docs/QA-BRIEF.md`.

### 7. The "living fighters" grid also returns the dead
**Where:** `src/game/spatial.ts:34`, `src/game/run.ts:22`.
**How to see it:** kill an enemy, step once, call `fighters.near` on the spot. It returns 1.
**Why it matters:** bodies lie for 2 seconds or more. A lance that counts bodies for `pierce`, an enemy that waits for room and a Snuff that picks the weakest will all count corpses. `found` also stops at 256.
**Fix:** skip entities with `Corpse` in `rebuild`, and give the corpse system its own query.

### 8. A nested search overwrites the one in progress
**Where:** `src/game/spatial.ts:10`. Read, not run: nothing on main nests yet.
**Why it matters:** `found` is one shared buffer. A loop over it that calls something which itself calls `near` (a death that bursts, a knockback that checks its neighbours) carries on with the wrong list.
**Fix:** let `near` take the output array, with `found` as the default.

### 9. Smaller things
- `src/engine/lights.ts:26`: light 255 is also the "no light" mark, so that light and every dimmer one in its tile vanish. Set `MAX_LIGHTS` to 255. Reproduced.
- `src/engine/lights.ts:282`: `normalize` of `toLight`, which is zero for a pixel exactly at a light. Rare, but one bad pixel is enough for bloom to spread. Add a tiny constant to one axis. The shader check fails on this line until then.
- `src/engine/lights.ts:98`: opening a gate redraws every light's shadow in one frame. 70 lights took 1.6 ms here against 0.3 ms for a normal frame. Mark only the lights within reach of the gate.
- `src/game/anim.ts:31`: a clip of length 0 turns `Anim.time` into NaN. The asset loader must never write 0 into `clipLength`.
- `src/game/game.ts:65`: `hitStop` "recovers by itself", but nothing on main does that. Whoever writes the loop has to.
- `ASSETS.md` is missing (also in `docs/QA-BRIEF.md`). The asset check fails until it exists.

## The checks

`npm test` runs them with everything else. On main before the merge, two fail on purpose: `ASSETS.md` and the `normalize` in pass 1.

| File in `test/perf` | Fails when |
| --- | --- |
| `longrun.test.mjs` | 10 minutes of a 60-enemy fight allocates more than 16 KB a step (512 bytes for the stand-in fight), holds on to memory, leaks entities, produces a NaN, asks for the clock or `Math.random`, or differs between two runs with the same seed |
| `allocations.test.mjs` | anything that `step()`, `frame()` or an animation loop can reach creates an array, object, function or text |
| `shader.test.mjs` | TSL code divides by, normalizes, or takes a root, power or log of something that may be zero or negative |
| `purity.test.mjs` | `src/core`, `src/game` or `src/world` touches three.js, the page, the clock, `Math.random` or the presentation folders |
| `assets.test.mjs` | downloads, triangles, bones, clips, texture sizes or `ASSETS.md` break `docs/ART.md` |

- Check another worktree without merging it: `CM_ROOT=/path/to/worktree node --test "test/perf/*.test.mjs"`.
- Functions that only a rare event reaches are listed with their reason in `test/perf/reviewed/`.
- Accept a finding with a reason on that line: `// alloc-ok: only when a chest opens` or `// shader-ok: tile count is never zero`.
- Longer run: `LONGRUN_MINUTES=60 npm test`.
- V8 boxes fractions returned from calls it does not inline, so 0 bytes is not reachable. The core measures about 90 bytes a step.
- Until `src/game/systems.ts` exists, the long run uses a stand-in fight on the core only. After that it plays the real systems with a player who never stops attacking. It expects a list of systems exported there, `spawnPlayer(g)` and `spawnEnemy(g, model, x, z, rot, pack, pose, level)`, as `docs/ARCHITECTURE.md` promises.
- The scans read source and can miss things: allocations inside three.js, and calls through a variable. The long run does not cover rendering.
