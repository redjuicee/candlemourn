import { Rng } from '../core/math.ts';
import { solidDistance } from './build.ts';
import type { Clutter } from './clutter.ts';
import type { DungeonData, PieceList } from './types.ts';

/** What a wall's foot may hold at the river: how much of it that takes, how far out its middle stands, how often it comes, and how large. */
type Foot = readonly [name: string, wide: number, out: number, often: number, small: number];
const QUAY: readonly Foot[] = [['oars', 1.0, 0.02, 3, 0.95], ['net_floats', 1.2, 0.55, 3, 0.85], ['eel_traps', 1.3, 0.62, 3, 0.85], ['sacks', 1.4, 0.36, 2, 0.9], ['barrel', 0.8, 0.44, 3, 1], ['crate', 1.0, 0.46, 2, 0.9], ['reeds_a', 0.7, 0.24, 4, 0.55], ['boot_rack', 1.7, 0.22, 1, 0.95], ['rubble_b', 0.9, 0.36, 3, 0.7]];
const MILL: readonly Foot[] = [['sacks', 1.4, 0.36, 5, 1], ['barrel', 0.8, 0.44, 2, 1], ['oars', 1.0, 0.02, 2, 0.95], ['millstone', 1.4, 0.70, 1, 0.9], ['reeds_a', 0.7, 0.24, 2, 0.5]];
/** What has a back to put things against. */
const WALLS = /^(river_wall|paling|log_wall|mill_wall|cottage|kerb_stone)/;
/** Round these nothing is put: somebody comes here, or reads, or opens it. */
const ROOM: readonly (readonly [RegExp, number])[] = [[/^(chest|door_frame|gateway|sluice|hatch|stairs|vigil_lamp|windlass|ferry_bell)/, 1.7], [/^(net_|eel_|table|bench|punt|hull|boot|washing|mill_gear|great_wheel|willow)/, 1.2], [/^(barrel|crate|sacks|oars|post|ferry_lantern|wall_lantern|candles|brazier|lectern|shoes|millstone|reeds|boy_cap)/, 0.6]];

/**
 * What stands about at the Weir for the eye alone, as clutter.ts has it for the abbey: gear along the walls, and reeds that have come up through the floor
 * where the river stands in it. Nothing here is solid, nothing burns, and the rules know nothing of it. Every kind is one the plan may use as well.
 */
export function weirClutter(d: DungeonData): Clutter {
  const rng = new Rng((Math.imul(d.seed, 1597334677) ^ 0x71e5) >>> 0), P = d.pieces, W = d.w, names = [...d.pieceNames], out: number[][] = [], taken: number[] = [], S = d.solids ?? new Float32Array(0);
  const id = (n: string) => { let i = names.indexOf(n); if (i < 0) i = names.push(n) - 1; return i; };
  const cell = (x: number, z: number) => Math.floor(z) * W + Math.floor(x), room = (x: number, z: number) => { const c = cell(x, z), r = d.roomOf[c]; return r && d.tile[c] ? d.rooms[r - 1]! : null; };
  for (let i = 0; i < P.count; i++) { const n = d.pieceNames[P.piece[i]!]!, q = ROOM.find(([k]) => k.test(n)); if (q) taken.push(P.x[i]!, P.z[i]!, q[1]); }
  for (const q of d.inscriptions) taken.push(q.x, q.z, 1.2);
  const clear = (x: number, z: number, r: number) => { for (let i = 0; i < taken.length; i += 3) if (Math.hypot(x - taken[i]!, z - taken[i + 1]!) < r + taken[i + 2]!) return false; for (let i = 0; i < S.length; i += 5) if (solidDistance(S, i, x, z) < r * 0.7) return false; return true; };

  let last = '';
  for (let i = 0; i < P.count; i++) {
    const n = d.pieceNames[P.piece[i]!]!, x = P.x[i]!, z = P.z[i]!, rot = P.rot[i]!, s = Math.sin(rot), c = Math.cos(rot); if (!WALLS.test(n) || P.y[i]! > 0.3) continue;
    const r = room(x + s * 0.6, z + c * 0.6); if (!r || r.place === 'house' || room(x - s * 0.8, z - c * 0.8) || !rng.chance(r.place === 'nets' ? 0.5 : 0.42)) continue;
    const list = r.place === 'wheelhouse' || r.place === 'race' ? MILL : QUAY;
    for (let tries = 0; tries < 5; tries++) {
      let k = rng.range(0, list.reduce((a, f) => a + f[3], 0)), f = list[0]!; for (const g of list) { f = g; k -= g[3]; if (k <= 0) break; }
      const u = rng.range(-0.35, 0.35), X = x + c * u + s * (f[2] + 0.12), Z = z - s * u + c * (f[2] + 0.12); if (f[0] === last || !room(X + s * 0.5, Z + c * 0.5) || !clear(X, Z, f[1] * 0.42)) continue;
      out.push([id(f[0]), X, 0, Z, rot + (f[0] === 'oars' || f[0] === 'boot_rack' ? 0 : rng.range(-0.25, 0.25)), f[4] * rng.range(0.92, 1.08)]); taken.push(X, Z, f[1] * 0.42); last = f[0]; break;
    }
  }
  // Reeds, in tufts of two or three, where water stands and its edge is near.
  const wet = d.water; let tufts = 0;
  if (wet) for (let z = 1; z < d.h - 1 && tufts < 46; z++) for (let x = 1; x < W - 1; x++) {
    const c = z * W + x, r = d.roomOf[c]; if (!r || !wet[c] || d.rooms[r - 1]!.place === 'wheelhouse' || !rng.chance(0.10)) continue;
    const dry = [c - 1, c + 1, c - W, c + W].some((q) => d.roomOf[q] && !wet[q]); if (!dry || !clear(x + 0.5, z + 0.5, 0.35)) continue;
    tufts++; for (let k = rng.int(2, 4); k > 0; k--) out.push([id(rng.chance(0.3) ? 'reeds_b' : 'reeds_a'), x + rng.range(0.1, 0.9), -0.12, z + rng.range(0.1, 0.9), rng.range(0, 6.283), rng.range(0.34, 0.60)]);
    taken.push(x + 0.5, z + 0.5, 0.9);
  }
  const n = P.count + out.length, all: PieceList = { count: n, piece: new Uint16Array(n), x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), rot: new Float32Array(n), scale: new Float32Array(n), lit: new Uint8Array(n).fill(1) };
  for (const k of ['piece', 'x', 'y', 'z', 'rot', 'scale'] as const) (all[k] as Float32Array).set((P[k] as Float32Array).subarray(0, P.count));
  if (P.lit) all.lit!.set(P.lit.subarray(0, P.count));
  out.forEach((q, i) => { const o = P.count + i; all.piece[o] = q[0]!; all.x[o] = q[1]!; all.y[o] = q[2]!; all.z[o] = q[3]!; all.rot[o] = q[4]!; all.scale[o] = q[5]!; all.lit![o] = 0; });
  return { pieces: all, pieceNames: names, holes: [] };
}
