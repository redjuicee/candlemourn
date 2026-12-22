# Code review

Findings first, worst first, then how to run the checks. Every finding was reproduced with a script unless it says "read, not run".

**Pass 1:** `main` at `3e6d625`, 2026-12-22. Nothing here says anything about 60 fps: no graphics card has run this code yet.

## Findings in main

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

`npm test` runs them with everything else, in about two seconds. On main today, two fail on purpose: `ASSETS.md` and the `normalize` above.

| File in `test/perf` | Fails when |
| --- | --- |
| `longrun.test.mjs` | 10 minutes of a 60-enemy fight allocates more than 512 bytes a step, holds on to memory, leaks entities, produces a NaN, asks for the clock or `Math.random`, or differs between two runs with the same seed |
| `allocations.test.mjs` | anything that `step()`, `frame()` or an animation loop can reach creates an array, object, function or text |
| `shader.test.mjs` | TSL code divides by, normalizes, or takes a root, power or log of something that may be zero or negative |
| `purity.test.mjs` | `src/core`, `src/game` or `src/world` touches three.js, the page, the clock, `Math.random` or the presentation folders |
| `assets.test.mjs` | downloads, triangles, bones, clips, texture sizes or `ASSETS.md` break `docs/ART.md` |

- Check another worktree without merging it: `CM_ROOT=/path/to/worktree node --test "test/perf/*.test.mjs"`.
- Accept a finding with a reason on that line: `// alloc-ok: only when a chest opens` or `// shader-ok: tile count is never zero`.
- Longer run: `LONGRUN_MINUTES=60 npm test`.
- V8 boxes fractions returned from calls it does not inline, so 0 bytes is not reachable. The core measures about 90 bytes a step.
- Until `src/game/systems.ts` exists, the long run uses a stand-in fight on the core only. After that it plays the real systems with a player who never stops attacking. It expects a list of systems exported there, `spawnPlayer(g)` and `spawnEnemy(g, model, x, z, rot, pack, pose, level)`, as `docs/ARCHITECTURE.md` promises.
- The scans read source and can miss things: allocations inside three.js, and calls through a variable. The long run does not cover rendering.

## Not reviewed yet

No code pushed at the time of this pass: `engine` (with the benchmark), `kit`, `heroart`, `enemyart`, `world`, `combat`, `enemies`, `audioui`, `effects`, `playbot`, `icons`. `kit`, `heroart` and `enemyart` exist but hold no commits of their own. `qa-play`'s scripts were read, with nothing to report.

For the benchmark, the review will check that it: warms up before it records, waits for the GPU, reports main-thread time, GPU time and the interval apart, really has 60 enemies in view with skills firing, keeps the worst frames, records the render scale it ended on, and refuses to call a software renderer a pass.
