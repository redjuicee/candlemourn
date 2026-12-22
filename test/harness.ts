import type { DungeonData, Nav } from '../src/world/types.ts';
import type { System } from '../src/game/game.ts';
import { newGame } from '../src/game/state.ts';
import { Simulation } from '../src/game/run.ts';

/** An empty walled square, for testing the simulation without a browser, a worker or a generator. */
export function flatDungeon(size = 40): DungeonData {
  const n = size * size, tile = new Uint8Array(n).fill(1), blocked = new Uint8Array(n);
  for (let i = 0; i < size; i++) for (const c of [i, (size - 1) * size + i, i * size, i * size + size - 1]) { tile[c] = 2; blocked[c] = 1; }
  const at = (x: number, z: number) => ({ x, z, rot: 0, place: 'stair' as const });
  const none = new Float32Array(0);
  return { seed: 1, w: size, h: size, tile, blocked, opaque: blocked.slice(), roomOf: new Uint8Array(n).fill(1), rooms: [{ id: 0, place: 'stair', x: 0, z: 0, w: size, d: size }], pieceNames: [], pieces: { count: 0, piece: new Uint8Array(0), x: none, y: none, z: none, rot: none, scale: none }, pillars: none, lights: [], skyHoles: [], spawns: [], gates: [], lamps: [at(8, 8)], arenaLamps: [at(12, 12), at(28, 12), at(12, 28), at(28, 28)], chests: [], inscriptions: [], start: at(20, 20), boss: at(20, 10), chrism: at(5, 5) };
}

export function flatNav(d: DungeonData): Nav {
  let gx = 20, gz = 20;
  const paths = Array.from({ length: 8 }, () => ({ version: 0, count: 0, points: new Float32Array(256) }));
  const free = (x: number, z: number, r: number) => x - r > 1 && z - r > 1 && x + r < d.w - 1 && z + r < d.h - 1;
  return {
    free, lineClear: (_a, _b, x, z, r) => free(x, z, r), sight: () => true, spies: () => true,
    requestPath(slot, _x0, _z0, x1, z1) { const p = paths[slot]!; p.points[0] = x1; p.points[1] = z1; p.count = 1; p.version++; },
    path: (slot) => paths[slot]!, setGoal(x, z) { gx = x; gz = z; },
    flow(x, z, out) { const dx = gx - x, dz = gz - z, l = Math.hypot(dx, dz); out[0] = l > 1e-4 ? dx / l : 0; out[1] = l > 1e-4 ? dz / l : 0; return l; },
    resolve(x, z, r, out) { out[0] = Math.min(d.w - 1 - r, Math.max(1 + r, x)); out[1] = Math.min(d.h - 1 - r, Math.max(1 + r, z)); return out[0] !== x || out[1] !== z; },
    nearestFree(x, z, _r, out) { out[0] = x; out[1] = z; return true; }, setGate() {},
  };
}

/** A running simulation in the flat room. Add your systems, call `init()`, then `step(1/60)`. */
export function flatSim(systems: System[], seed = 7) {
  const d = flatDungeon();
  return new Simulation(newGame(d, flatNav(d), seed), systems);
}
