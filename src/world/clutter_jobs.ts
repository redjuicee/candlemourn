import { Rng } from '../core/math.ts';
import { JobId } from '../game/data/jobs.ts';
import { AreaId } from '../game/ids.ts';
import { solidDistance } from './build.ts';
import type { Clutter } from './clutter.ts';
import type { DungeonData, PieceList } from './types.ts';

/** What lies at the foot of a wall or a hedge: how much of it that takes, how far out its middle is, how often it comes, how large. */
type Foot = readonly [name: string, wide: number, out: number, often: number, scale: number];
/** What stands past the edge, where nobody goes: how much room it wants, how often it comes, how large at the least and at the most. */
type Past = readonly [name: string, room: number, often: number, small: number, large: number];
interface Ground { foot: readonly Foot[]; much: number; past: readonly Past[]; /** how many of those to a hundred square metres */ thick: number }
const WALLS = /^(wall_(a|b|c|arch|low)$|hedge_|bank_low|river_wall|paling|log_wall|kerb_stone|shed_wall|low_wall|lime_wall|holly_hedge|snow_wall|garden_wall)/;

const PIT: Ground = { much: 0.92, thick: 0, past: [], foot: [['masonry_a', 2.1, 0.62, 6, 1.12], ['masonry_b', 1.2, 0.50, 6, 1.15], ['rafter', 2.4, 0.45, 3, 1], ['rope', 0.6, 0.55, 2, 1], ['ladder', 0.9, 0, 2, 1], ['hoist', 1.1, 0, 2, 1], ['bucket_spilt', 1.2, 0.5, 1, 1], ['crate_c', 1, 0.55, 1, 1], ['barrel_b', 0.8, 0.5, 1, 1]] };
const LANE: Ground = { much: 0.42, thick: 0, past: [], foot: [['masonry_a', 2.1, 0.44, 5, 1], ['masonry_b', 1.2, 0.34, 6, 1], ['rafter', 2.4, 0.4, 2, 1], ['bucket_spilt', 1.2, 0.4, 1, 1], ['memorial_a', 1.5, 0, 1, 1], ['rope', 0.6, 0.4, 1, 1]] };
const HALLS: Ground = { much: 0.40, thick: 0, past: [], foot: [['sacks_tallow', 1.6, 0.36, 4, 1], ['cakes', 1.7, 0.32, 5, 1], ['bucket_full', 0.6, 0.34, 3, 1], ['moulds', 1.1, 0.34, 3, 1], ['dip_frame', 2.2, 0.36, 5, 1], ['barrel', 0.8, 0.42, 2, 1], ['rope', 0.6, 0.34, 1, 1]] };
const TOLL: Ground = { much: 0.34, thick: 3.0, past: [['stook', 1.3, 5, 0.9, 1.1], ['hawthorn', 3.4, 2, 0.8, 1.15], ['rick', 3.6, 1, 0.9, 1], ['thorn_bush', 1.6, 4, 0.8, 1.2], ['crow_post', 1, 1, 1, 1]], foot: [['hurdle_a', 2, 0.30, 3, 0.95], ['cart_wheel', 1.1, 0.35, 2, 0.95], ['corn_sacks', 1.4, 0.5, 2, 0.9], ['barrel', 0.8, 0.5, 2, 1], ['sheaf', 0.9, 0.4, 3, 1], ['thorn_bush', 1.6, 0.25, 4, 0.8], ['trough', 1.8, 0.5, 1, 0.95]] };
const TREES: Ground = { much: 0.30, thick: 1.2, past: [['thorn_bush', 1.6, 4, 0.8, 1.2], ['hurdle_a', 1.6, 1, 0.9, 1]], foot: [['ladder', 0.9, 0.3, 2, 1], ['corn_sacks', 1.4, 0.5, 3, 0.85], ['straw_heap', 1.8, 0.55, 2, 0.7], ['cider', 0.6, 0.45, 2, 1], ['thorn_bush', 1.6, 0.25, 4, 0.8], ['cart_wheel', 1.1, 0.35, 1, 0.9]] };
const GREEN: Ground = { much: 0.30, thick: 2.2, past: [['hawthorn', 3.4, 3, 0.8, 1.2], ['thorn_bush', 1.6, 4, 0.8, 1.2], ['rick_half', 3, 1, 0.8, 1]], foot: [['thorn_bush', 1.6, 0.25, 5, 0.8], ['sheaf', 0.9, 0.4, 3, 1], ['cider', 0.6, 0.45, 2, 1], ['straw_heap', 1.8, 0.5, 2, 0.6], ['stool', 0.6, 0.6, 1, 1]] };
const FIELDS: Ground = { much: 0.22, thick: 2.0, past: [['stook', 1.3, 5, 0.9, 1.1], ['hawthorn', 3.4, 2, 0.8, 1.15], ['thorn_bush', 1.6, 4, 0.8, 1.2], ['rick', 3.6, 1, 0.8, 1]], foot: TOLL.foot };
const SEA: Ground = { much: 0.5, thick: 0, past: [], foot: [['net_floats', 1.2, 0.55, 4, 0.9], ['eel_traps', 1.3, 0.62, 4, 0.9], ['oars', 1.0, 0.06, 2, 0.95], ['barrel', 0.8, 0.46, 3, 1], ['reeds_a', 0.7, 0.3, 3, 0.5], ['rubble_b', 0.9, 0.4, 4, 0.8], ['crate', 1.0, 0.5, 1, 0.9]] };
const BANK: Ground = { ...SEA, much: 0.32 };
const YARD: Ground = { much: 0.3, thick: 0, past: [], foot: [['slate_pile', 0.9, 0.4, 3, 1], ['low_bench', 1.6, 0.4, 2, 1], ['boot_shelf', 1.6, 0.3, 1, 1], ['crate', 1.0, 0.5, 2, 0.9], ['barrel', 0.8, 0.45, 2, 1], ['rushes', 0.8, 0.3, 3, 0.6]] };
const WHITE: Ground = { much: 0.2, thick: 1.4, past: [['snow_tree', 2.6, 3, 0.8, 1.2]], foot: [['log_pile', 1.8, 0.6, 2, 0.9], ['holly', 1.2, 0.3, 3, 0.8], ['barrel', 0.8, 0.5, 1, 1], ['snow_heap', 1.4, 0.4, 3, 0.8]] };
const ROADS: readonly Ground[] = [LANE, BANK, FIELDS, YARD, WHITE];
const groundOf = (d: DungeonData): Ground => (d.notice ? HALLS : d.road ? ROADS[d.area ?? AreaId.Abbey]! : d.job?.id === JobId.Quarry ? PIT : d.job?.id === JobId.Toll ? TOLL : d.job?.id === JobId.Orchard ? TREES : d.job?.id === JobId.Wake ? GREEN : SEA);

/**
 * What stands about on the ground of a job for the eye alone, as clutter.ts has it for the abbey: at the foot of walls and hedges, where nobody walks, and out past
 * them, where one only looks. Nothing here is solid, nothing burns, and the rules know nothing of it.
 */
export function jobClutter(d: DungeonData): Clutter {
  const G = groundOf(d), rng = new Rng((Math.imul(d.seed, 1597334677) ^ 0x2b91 ^ (d.job?.id ?? 0) * 977) >>> 0), P = d.pieces, W = d.w, H = d.h, S = d.solids ?? new Float32Array(0), names = [...d.pieceNames], out: number[][] = [], taken: number[] = [];
  const id = (n: string) => { let i = names.indexOf(n); if (i < 0) i = names.push(n) - 1; return i; };
  const floor = (x: number, z: number) => { const a = Math.floor(x), b = Math.floor(z); return a >= 0 && b >= 0 && a < W && b < H && d.roomOf[b * W + a]! > 0; };
  // Where the plan has put something already, or somebody has to get by.
  for (let i = 0; i < P.count; i++) { const n = d.pieceNames[P.piece[i]!]!, r = /^(floor|stubble|track|thresh|cobble|shingle|deck|snowbed|lane_|yard|court|stage|sett|grass|poppies|snowfield|bed)/.test(n) || WALLS.test(n) ? 0 : /gate|arch|notice_board|great_candle/.test(n) ? 2.8 : 0.9; if (r) taken.push(P.x[i]!, P.z[i]!, r); }
  for (const m of [...(d.job?.marks ?? []), ...d.gates, d.start]) taken.push(m.x, m.z, 2.4);
  const N = d.notice; if (N) { for (const list of [N.shelves, N.bells]) for (const q of list) taken.push(q.x, q.z, 2.6); for (const list of [N.banners, N.spots.monks, ...N.spots.sit]) for (const q of list) taken.push(q.x, q.z, 1.0); for (let k = 0; k < N.niches.length; k += 2) taken.push(N.niches[k]!.x, N.niches[k]!.z, 0.9); taken.push(N.out.top.x, N.out.top.z, 4, N.out.foot.x, N.out.foot.z, 6); }
  if (d.road) for (const h of d.road.hill.homes) taken.push(h.x, h.z, 3);
  const clear = (x: number, z: number, r: number) => { for (let i = 0; i < taken.length; i += 3) if (Math.hypot(x - taken[i]!, z - taken[i + 1]!) < r + taken[i + 2]!) return false; for (let i = 0; i < S.length; i += 5) if (solidDistance(S, i, x, z) < r * 0.8) return false; return true; };
  const pick = <T extends readonly [string, ...number[]]>(list: readonly T[], often: number, not: string): T => { let k = rng.range(0, list.reduce((a, f) => a + (f[0] === not ? 0 : (f[often] as number)), 0)); for (const f of list) { if (f[0] === not) continue; k -= f[often] as number; if (k <= 0) return f; } return list[0]!; };
  let last = '';
  for (let i = 0; i < P.count; i++) {
    const n = d.pieceNames[P.piece[i]!]!, x = P.x[i]!, z = P.z[i]!, rot = P.rot[i]!, s = Math.sin(rot), c = Math.cos(rot); if (!WALLS.test(n) || Math.abs(P.y[i]!) > 0.2 || !floor(x + s * 0.6, z + c * 0.6) || !rng.chance(G.much)) continue;
    const low = n === 'wall_low' || n === 'bank_low' || n === 'low_wall';
    for (let tries = 0; tries < 5; tries++) {
      // What leans wants something to lean on.
      const f = pick(G.foot, 3, last); if (f[2] < 0.1 && low) continue; const u = rng.range(-0.4, 0.4), X = x + c * u + s * (f[2] + 0.09), Z = z - s * u + c * (f[2] + 0.09); if (!clear(X, Z, f[1] * 0.42)) continue;
      out.push([id(f[0]), f[2] ? X : x + c * u, 0, f[2] ? Z : z - s * u, rot + (f[2] ? rng.range(-0.25, 0.25) : 0), f[4] * rng.range(0.9, 1.1)]); taken.push(X, Z, f[1] * 0.42); last = f[0]; break;
    }
  }
  // Out past the edge: nothing that hides a piece of floor from the camera, which looks towards -x and -z.
  if (G.thick) for (let k = Math.round((W + 24) * (H + 24) / 100 * G.thick); k > 0; k--) {
    const x = rng.range(-12, W + 12), z = rng.range(-12, H + 12), f = pick(G.past, 2, ''); let ok = true; for (let t = -1; ok && t < 6; t += 0.7) for (const e of [-1, 0, 1]) if (floor(x - t * 0.707 + e * f[1] * 0.5, z - t * 0.707 - e * f[1] * 0.5)) { ok = false; break; }
    for (let a = 0; ok && a < 8; a++) if (floor(x + Math.sin(a * 0.785) * f[1] * 0.7, z + Math.cos(a * 0.785) * f[1] * 0.7)) ok = false;
    if (!ok || !clear(x, z, f[1] * 0.7)) continue; out.push([id(f[0]), x, 0, z, rng.range(0, 6.283), rng.range(f[3], f[4])]); taken.push(x, z, f[1] * 0.7);
  }
  const n = P.count + out.length, all: PieceList = { count: n, piece: new Uint16Array(n), x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), rot: new Float32Array(n), scale: new Float32Array(n), lit: new Uint8Array(n).fill(1) };
  for (const k of ['piece', 'x', 'y', 'z', 'rot', 'scale'] as const) (all[k] as Float32Array).set((P[k] as Float32Array).subarray(0, P.count));
  if (P.lit) all.lit!.set(P.lit.subarray(0, P.count));
  out.forEach(([p, x, y, z, r, s], i) => { const o = P.count + i; all.piece[o] = p!; all.x[o] = x!; all.y[o] = y!; all.z[o] = z!; all.rot[o] = r!; all.scale[o] = s!; });
  return { pieces: all, pieceNames: names, holes: [] };
}
