// Steps the simulation for a long time and measures what it allocates, keeps and computes. Prints JSON.
// Run by longrun.test.mjs in a process of its own: node --expose-gc --max-semi-space-size=64 longrun.mjs [minutes] [seed]
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { Session } from 'node:inspector/promises';
import { list, ROOT } from './source.mjs';

const minutes = Number(process.argv[2] ?? 10), seed = Number(process.argv[3] ?? 7);
const has = (f) => existsSync(path.join(ROOT, f));
const load = (f) => import(pathToFileURL(path.join(ROOT, f)).href);

/** The file that defines a function docs/ARCHITECTURE.md promises, wherever its owner put it. */
const exporting = (name) => { const f = list('src/game').find((p) => new RegExp(`export (function|const) ${name}\\b`).test(readFileSync(path.join(ROOT, p), 'utf8'))); if (!f) throw new Error(`nothing under src/game exports ${name}`); return f; };

const { Simulation } = await load('src/game/run.ts');
const { newGame } = await load('src/game/state.ts');
const { flatDungeon, flatNav } = await load('test/harness.ts');
const C = await load('src/game/components.ts');
const { damage, die, spawnFighter, burn } = await load('src/game/damage.ts');
const { fighters } = await load('src/game/spatial.ts');
const { ModelId, Side } = await load('src/game/ids.ts');

const ENEMIES = 60, STEP = 1 / 60;
const real = has('src/game/systems.ts');

/** Stands in for the game's systems until src/game/systems.ts exists: walks, hits, burns, kills, removes. */
const standIn = {
  name: 'stand-in',
  step(g, dt) {
    const { Transform: T, Motion: M, Health: H, Corpse: K, Status: S } = C, q = this.q;
    for (let i = q.count - 1; i >= 0; i--) {
      const e = q.ids[i];
      if (g.world.has(e, K)) { K.t[e] += dt; if (K.t[e] > 1) g.world.kill(e); continue; }
      if (e === g.player) continue;
      const a = g.rng.range(-3, 3);
      T.x[e] = Math.min(38, Math.max(2, T.x[e] + Math.sin(a) * dt * 2 + M.kx[e] * dt)); T.z[e] = Math.min(38, Math.max(2, T.z[e] + Math.cos(a) * dt * 2 + M.kz[e] * dt));
      M.kx[e] *= 0.9; M.kz[e] *= 0.9;
      if (g.rng.chance(0.004)) { const n = fighters.near(T.x[e], T.z[e], 3); for (let k = 0; k < n; k++) if (fighters.found[k] !== g.player) damage(g, fighters.found[k], g.player, 9, 0, 1, 0, 2); }
      if (g.rng.chance(0.01)) burn(g, e, g.player, 5, 2);
      if (S.burnUntil[e] > g.time && g.tick % 15 === 0) damage(g, e, g.player, S.burn[e] * 0.25, 2, 0, 0, 0);
    }
  },
};

const d = flatDungeon();
const g = newGame(d, flatNav(d), seed);
let spawnEnemy = null, systems = [standIn], drive = () => {};
if (real) {
  const S = await load('src/game/systems.ts');
  systems = S.SYSTEMS ?? S.systems ?? S.createSystems?.(g) ?? Object.values(S).find(Array.isArray);
  if (!systems) throw new Error('src/game/systems.ts exports no list of systems');
}
const sim = new Simulation(g, systems);
if (real) {
  const { spawnPlayer } = await load(exporting('spawnPlayer'));
  ({ spawnEnemy } = await load(exporting('spawnEnemy')));
  sim.init();
  if (g.player < 0) { const e = spawnPlayer(g); if (g.player < 0) g.player = e; }
  const { Button } = await load('src/game/game.ts');
  const skills = [Button.Lance, Button.Censer, Button.Vigil, Button.Snuff, Button.Dawnfall, Button.Wickstep];
  g.ps.unlocked.fill(1);
  /** A player who never stops: chases, holds the basic attack and presses a skill four times a second. */
  drive = () => {
    const p = g.player, T = C.Transform;
    g.ps.flame = g.ps.flameMax; C.Health.hp[p] = C.Health.max[p]; g.ps.dead = false; g.ps.stepCharges = Math.max(1, g.ps.stepCharges);
    let best = -1, near = 1e9;
    for (let i = 0; i < living.count; i++) { const e = living.ids[i]; if (e === p || g.world.has(e, C.Corpse)) continue; const dx = T.x[e] - T.x[p], dz = T.z[e] - T.z[p], q = dx * dx + dz * dz; if (q < near) { near = q; best = e; } }
    if (best >= 0) { g.input.aimX = T.x[best]; g.input.aimZ = T.z[best]; g.input.hover = g.world.ref(best); }
    const k = skills[((g.tick / 15) | 0) % skills.length];
    g.input.held = Button.Move | (g.tick % 15 < 8 ? k : 0);
    if (g.tick % 15 === 0) g.input.pressed = Button.Move | k;
  };
} else { sim.init(); standIn.q = g.world.query(C.Fighter, C.Health); g.player = spawnFighter(g, ModelId.Mourner, Side.Mourner, 20, 20, 0, 100, 0.4, 1); }
const living = g.world.query(C.Fighter, C.Health);

const KINDS = [ModelId.TallowedA, ModelId.TallowedB, ModelId.TallowedA, ModelId.TallowedB, ModelId.Wickhound, ModelId.TallowedA, ModelId.TallowedB, ModelId.Chandler, ModelId.TallowedA, ModelId.Tollman];
let next = 0, spawned = 0;
function refill() {
  if (sim.countEnemies() >= ENEMIES) return;
  const a = next++ * 2.4, r = 6 + (next % 7), kind = KINDS[next % KINDS.length], x = 20 + Math.cos(a) * r, z = 20 + Math.sin(a) * r;
  const e = spawnEnemy ? spawnEnemy(g, kind, x, z, a, 1, 'idle', 1) : spawnFighter(g, kind, Side.Dead, x, z, a, 40, 0.4, 1);
  if (e >= 0) spawned++;
}

// Anything that asks for the time or for unseeded chance during a step is caught in the act.
const caught = new Set();
let inStep = false;
for (const [o, k, label] of [[Math, 'random', 'Math.random'], [Date, 'now', 'Date.now'], [performance, 'now', 'performance.now']]) {
  const was = o[k].bind(o);
  Object.defineProperty(o, k, { configurable: true, writable: true, value: () => { if (inStep) caught.add(`${label} ${new Error().stack.split('\n')[2]?.trim()}`); return was(); } });
}

const peak = { live: 0, enemies: 0 };
let badNumber = null;
function step(n) {
  for (let i = 0; i < n; i++) {
    refill(); drive();
    inStep = true; sim.step(STEP); inStep = false;
    if (g.world.live > peak.live) peak.live = g.world.live;
  }
  peak.enemies = Math.max(peak.enemies, sim.countEnemies());
  for (const k of ['x', 'y', 'z', 'rot']) for (let e = 0; e < C.Transform[k].length && !badNumber; e++) if (!Number.isFinite(C.Transform[k][e])) badNumber = `Transform.${k}[${e}] is ${C.Transform[k][e]} at step ${g.tick}`;
}
const heap = () => { globalThis.gc(); globalThis.gc(); return process.memoryUsage().heapUsed; };

function hash() {
  let h = 2166136261;
  for (const c of Object.values(C)) for (const k in c) { const a = c[k]; if (!ArrayBuffer.isView(a)) continue; const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 16777619) >>> 0; }
  return h;
}

// Warm up until the compiler has settled, so its own work is not blamed on the game.
step(60 * 60);
const midHash = hash();

// Allocation: sampled over a minute of play and charged to the nearest game function on the stack, so
// this file's own bookkeeping does not count. Boxed numbers (a call that returns a fraction) do count.
const session = new Session(); session.connect();
await session.post('HeapProfiler.startSampling', { samplingInterval: 256, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
step(3600);
const { profile } = await session.post('HeapProfiler.stopSampling');
session.disconnect();
const by = new Map();
let bytes = 0;
const visit = (n, owner) => {
  const { url, functionName, lineNumber } = n.callFrame, at = url.lastIndexOf('/src/');
  if (at >= 0 && !url.includes('node_modules')) owner = `${url.slice(at + 1)}:${lineNumber + 1} ${functionName || '(anonymous)'}`;
  else if (url.startsWith('file:')) owner = null;
  if (owner && n.selfSize) { by.set(owner, (by.get(owner) ?? 0) + n.selfSize); bytes += n.selfSize; }
  for (const c of n.children) visit(c, owner);
};
visit(profile.head, null);
const top = [...by].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([where, n]) => ({ where, bytesPerStep: +(n / 3600).toFixed(1) }));

// Growth: what is still held after minutes of play. Time per step comes from the same run.
const before = heap(), liveBefore = g.world.live, times = new Float64Array(Math.round(minutes * 60));
for (let s = 0; s < times.length; s++) { const a = process.hrtime.bigint(); step(60); times[s] = Number(process.hrtime.bigint() - a) / 60e6; }
const after = heap();
times.sort();

console.log(JSON.stringify({
  real, systems: systems.map((s) => s.name), steps: g.tick, spawned, peak, liveBefore, liveAfter: g.world.live,
  bytesPerStep: Math.round(bytes / 3600), grownKB: Math.round((after - before) / 1024), minutes,
  stepMs: { median: +times[times.length >> 1].toFixed(3), p99: +times[Math.floor(times.length * 0.99)].toFixed(3) },
  caught: [...caught], badNumber, midHash, top,
}));
