# Code review

Findings first, worst first, then how to run the checks. Every finding was reproduced with a script unless it says "read".

**Pass 1:** `main` at `3e6d625`, 2026-12-22. **Pass 2:** the merged build at `14e4927`, the same day. Nothing here says anything about 60 fps: no graphics card has run this code yet.

## Pass 2: the merged build, main at `14e4927`

"Run" = I reproduced it on that main. "Read" = from the code only. 

**The merge holds.** It type-checks and builds. The merged tree already settled these findings: the double head and torch flames, damage numbers, the lantern's shadows, the empty benchmark, light 255, the pause, restart, unlit braziers, the dead Mourner dying again, `ASSETS.md`.

### A. Warnings that lie (effects against enemies)

`src/fx/index.ts:382` guesses; the event now carries the truth in `y` (`events.y[i]`: cone half angle, line half width, ring inner radius in metres). Fix for all three: `second = b.y[i]`; Line: `rad = second`; Cone: `len = second`; Ring: `len = second / r`.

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

More in the same file:
- **Ev.TelegraphEnd is ignored.** When a blow is interrupted (Osmer flinching, changing phase, or the player dying) its warning stays on the floor and flashes as if it landed. Dead and stunned attackers are handled already, so in an ordinary fight it is rare (3 of 52 in a minute); with Osmer it is every flinch and phase. Drop every warning whose `wBy` is that attacker. Run.
- **Warnings run ahead during hit-stop and while paused.** They age by `dt * g.hitStop`, but hit-stop is now `g.hitStopFor` inside `Simulation.step` and `hitStop` stays 1. Store the landing time (`g.time + w`) and draw from `g.time`. Read.
- **The enemies' attack effects never play.** `onCast` has arcs and splashes for every enemy and Osmer move, but enemies never emit `Ev.Cast`, only Telegraph and Impact. Simplest: at the end of `onTelegraph`, run the enemy cases of `onCast` with the skill from `b`. Skip OsmerFloor there. Run (no Cast from anyone but the player in a full fight).
- **Osmer's eight spokes become eight explosions.** Each spoke lands as its own `Impact` at the same point with v = 14, so `onImpact` stacks eight 14 m wax walls, 8 x 52 ring particles, 112 chips and 8 lights in one frame. Wrong picture and the likeliest frame spike in the boss fight. For OsmerFloor, draw the burst once per frame. Read.

### B. Speed

1. **The benchmark fails its own garbage limit**: 29 KB a frame against 16 (step 7, present 22). Warmed up longer, present is 12 KB, half of it boxed numbers in the effects' `showBodies`. No objects. Run, WebGL 2.
2. **The benchmark leaves out interface and sound** (`main.ts`: `quick` runs only the effects). A player has both, so main-thread time comes out too good. Add them to `?bench`. Read.
3. **It doesn't fail when the crowd is missing.** It prints the characters on screen (61 today, good) and judges nothing. Add: fail below 60. And say plainly when it passes at a lowered render scale. Read.
4. **With a real Chrome it still sets a 128 MB young heap**, which hides the collection pauses a player gets from three.js's 170 KB a frame. Leave the flag off when `CHROME` is set. Read.
5. **Without a GPU timer the render scale climbs until it misses a frame, for ever** (`engine/drs.ts`, pass 1). Remember the scale that missed and stay under it for a minute.
6. **WebGPU did not start in my headless browser** ("external Instance reference no longer exists"), on the engine branch alone too, so it may be this machine. My numbers are from WebGL 2. Someone should open the page in a real Chrome and read the overlay.

### C. Bugs in play

1. **The ending can lock up.** If Osmer falls while the Mourner is already out (a burn or a fire line finishes him), the state goes to `naming` under the death screen. Get up sets it back to `playing`: Osmer has 1 health, can't be hurt, and the ending never comes. In `systems/level.ts` `respawn`, keep `level.state` when it is `naming`. Run.
2. **The first cherished keepsake is never announced.** `ui/index.ts` `cherished()` looks on the floor, then at the last thing in the bag, but an item for an empty slot goes straight on. It shows nothing, or names the wrong item. Look in `equipped` too. Run.
3. **The test player still plays a pretend game.** `test/bot/rig.ts` looks for `enemySystem`, `bossSystem`, `levelSystem`, `createNav`, which nobody exports. Use the list in `src/game/systems.ts` and `createLocalNav`. Until then every balance number comes from stand-in enemies. Run.
4. **The interface never uses the 52 pictures** from the icons branch. `docs/ICONS.md` has the five lines. Read.
5. **A second `newGame` in one page inherits the old bodies** (`core/ecs.ts` `add`, pass 1). Harmless while restart reloads the page; it still leaks between tests in one file.

### D. Smaller

- Seven `smoothstep` calls with reversed edges (`engine/dungeon.ts:87`, `engine/flames.ts:40-43`): undefined in the standard, fine on most cards. `src/fx/ramp.ts` is the safe version.
- Two allocations in the loop: the closure in `audio/index.ts:277`, and `world.query()` in `wakePack` (`enemies/index.ts:64`; use the `brains` query it already has).
- The three lamps, the four arena braziers and the Great Candle still burn twice: `engine/dungeon.ts:171` and effects' `lamps()` and `great` both draw them. Read.
- `Impact` for the Tollman's shock ring has no `w`, so the sound plays it as a second full slam.

### Checked and fine

- **Budgets, high tier:** real abbey, seed 1, 16 places: at most 172 draw calls, 0.9 M triangles, 73 MB, 30 characters. Heavy fight: 105 calls, 1.09 M triangles, 61 characters.
- **Step:** 0.08 ms with 60 enemies and all skills, 99% under 0.14. Ten minutes: nothing leaks, no broken numbers, same seed gives the same fight.
- **Whole run:** seeds 1 to 4 can be finished with every real system (a bot that can't die).
- **Models and kit:** all inside their triangle, bone, clip and texture limits. Kit and Osmer's model got this automatic check only.
- Pathfinding and level building run in the worker. The interface writes only what changed.

Not checked: real frame rate (no graphics card here), looks, how anything feels.

## Pass 1: findings in main

Fixed since: 3, 4, 5 and most of 9. No longer matters: 1 (burns come in half-second ticks), 7 (every caller skips bodies). Still open: 2, 6 and 8 (nothing nests yet).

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
