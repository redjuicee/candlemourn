import { Rng } from '../core/math.ts';
import { solidDistance } from './build.ts';
import { noise } from './paving.ts';
import type { DungeonData, PieceList, SkyHole } from './types.ts';

/**
 * What stands about in the Pouring Hall for the eye alone: heaps of candles, cakes of wax, buckets, frames of dips, fallen stone, straw. It
 * goes along the walls and round the pillars, where nobody walks anyway, and never into a lane, a doorway or before a chest. The rules know
 * nothing of it: nothing here is solid, and the plan is the same with it as without. Made while loading, by its own dice, from kit_abbey.glb.
 */
export interface Clutter { pieces: PieceList; pieceNames: string[]; holes: SkyHole[] }
/** What a wall's foot may hold: how much of the wall it takes, how far out its middle stands, and how often it comes. */
const FOOT: readonly (readonly [name: string, wide: number, out: number, often: number])[] = [
  ['heap_a', 1.5, 0.36, 5], ['heap_b', 1.2, 0.46, 4], ['masonry_a', 2.1, 0.44, 3], ['masonry_b', 1.2, 0.32, 5], ['dip_frame', 2.2, 0.34, 4], ['cakes', 1.7, 0.28, 4], ['sacks_tallow', 1.6, 0.34, 3], ['bucket_full', 0.6, 0.30, 5], ['bucket_spilt', 1.2, 0.34, 3],
  ['moulds', 1.1, 0.30, 3], ['stubs', 0.9, 0.30, 2], ['rope', 0.6, 0.30, 2], ['rafter', 2.4, 0.34, 2], ['barrel', 0.8, 0.42, 2], ['barrel_b', 0.8, 0.42, 2], ['barrel_c', 0.8, 0.42, 2], ['crate_b', 1.0, 0.40, 2], ['ladder', 0.9, 0, 3], ['hoist', 1.1, 0, 2], ['memorial_a', 1.5, 0, 2], ['memorial_b', 1.5, 0, 2], ['drip_a', 1.2, 0, 5], ['drip_b', 2.0, 0, 5],
];
/** What gathers along the walls of the other halls, less of it and none of it burning: name, and how often. Every kind is among those of FOOT. */
const ELSEWHERE: Readonly<Record<string, readonly (readonly [string, number])[]>> = {
  names: [['memorial_a', 4], ['memorial_b', 4], ['masonry_b', 3], ['masonry_a', 2], ['drip_a', 2]], belfry: [['hoist', 3], ['ladder', 4], ['rope', 3], ['rafter', 4], ['masonry_a', 3]],
  well: [['masonry_a', 3], ['bucket_spilt', 3], ['rope', 3], ['ladder', 2]], stair: [['masonry_b', 3], ['rafter', 2]], ninth: [['masonry_a', 3], ['masonry_b', 3], ['memorial_a', 2]],
};
/** What there is more than one make of: the plan's name, those one can put something on, and all of them. */
const KINDS: readonly (readonly [name: string, shut: readonly string[], any: readonly string[]])[] = [['crate', ['crate', 'crate_c'], ['crate', 'crate_b', 'crate_c']], ['barrel', ['barrel'], ['barrel', 'barrel_b', 'barrel_c']], ['mould_rack', ['mould_rack', 'mould_rack_b'], ['mould_rack', 'mould_rack_b']], ['table', ['table'], ['table', 'table_b']]];
/** These burn. No more than so many in one hall: it has one light. */
const BURNS = /^(heap|skirt|hoop|cap|memorial)/, MOST = 18;

export function clutter(d: DungeonData, place = 'pouring'): Clutter {
  const rng = new Rng((Math.imul(d.seed, 1597334677) ^ 0x3c6e) >>> 0), P = d.pieces, W = d.w, names = [...d.pieceNames], out: number[][] = [], holes: SkyHole[] = [], S = d.solids ?? new Float32Array(0);
  const id = (n: string) => { let i = names.indexOf(n); if (i < 0) i = names.push(n) - 1; return i; };
  const floor = (x: number, z: number) => { const c = Math.floor(z) * W + Math.floor(x), r = d.roomOf[c]; return r && d.tile[c] ? d.rooms[r - 1]!.place === place : false; };
  const taken: number[] = []; let lit = 0; const caps: number[] = [];
  const put = (n: string, x: number, y: number, z: number, rot: number, scale = 1) => { const b = BURNS.test(n); out.push([id(n), x, y, z, rot, scale, b && lit++ < MOST ? 1 : 0]); };
  // Where something of the plan stands, or somebody has to get through, there is no room.
  for (let i = 0; i < P.count; i++) { const n = d.pieceNames[P.piece[i]!]!, r = n === 'vigil_lamp' ? 1.7 : n === 'door_frame' ? 1.7 : n === 'chest' ? 1.3 : n === 'arch' ? 2.9 : n === 'wall_torch' ? 0.35 : /^(candles|lectern|shoes|drip)/.test(n) ? 0.42 : 0; if (r) taken.push(P.x[i]!, P.z[i]!, r); }
  for (const q of d.inscriptions) taken.push(q.x, q.z, 1.1);
  const clear = (x: number, z: number, r: number) => { for (let i = 0; i < taken.length; i += 3) if (Math.hypot(x - taken[i]!, z - taken[i + 1]!) < r + taken[i + 2]!) return false; for (let i = 0; i < S.length; i += 5) if (solidDistance(S, i, x, z) < r * 0.8) return false; return true; };

  // Not everything in every abbey: one kind more is one draw more.
  const less = [['stubs', 'moulds'], ['rope', 'bucket_spilt'], ['memorial_a', 'memorial_b'], ['barrel_b', 'barrel_c']].map((q) => q[rng.int(0, 2)]!), foot = FOOT.filter((f) => !less.includes(f[0]));

  // Pillars first: they are what one sees from everywhere.
  let last: string[] = [];
  for (let i = 0; i < P.count; i++) {
    const n = d.pieceNames[P.piece[i]!]!, x = P.x[i]!, z = P.z[i]!; if (!/^pillar/.test(n) || !floor(x, z)) continue;
    put('skirt', x, 0, z, rng.range(0, 6.283));
    const a = rng.range(0, 6.283); put('litter_a', x + Math.sin(a) * 1.15, 0, z + Math.cos(a) * 1.15, a);
    if (rng.chance(0.6)) put('masonry_b', x + Math.sin(a + 2.4) * 1.0, 0, z + Math.cos(a + 2.4) * 1.0, a + 2.4);
  }
  // Along the walls, one thing beside the next and now and then a gap. What is seen from behind gets wax over its top instead.
  for (let i = 0; i < P.count; i++) {
    const n = d.pieceNames[P.piece[i]!]!, x = P.x[i]!, z = P.z[i]!, rot = P.rot[i]!, s = Math.sin(rot), c = Math.cos(rot); if (!/^wall_(a|b|c|arch|low)$/.test(n) || !floor(x + s * 0.5, z + c * 0.5)) continue;
    if (n === 'wall_low') { if (lit < MOST - 3 && caps.every((q, k) => k % 2 || Math.hypot(q - x, caps[k + 1]! - z) > 3.4) && rng.chance(0.42) && clear(x, z, 0.3)) { caps.push(x, z); put('cap_wax', x + c * rng.range(-0.2, 0.2), rng.range(-0.05, 0), z - s * rng.range(-0.2, 0.2), rot); } if (rng.chance(0.35)) put(rng.chance(0.5) ? 'litter_a' : 'litter_b', x + s * 0.4 + c * rng.range(-0.7, 0.7), 0, z + c * 0.4 - s * rng.range(-0.7, 0.7), rng.range(0, 6)); continue; }
    for (let u = -1; u < 0.95;) {
      let step = 0.3;
      // What was thought of first may be too wide: then something else, down to a bucket.
      for (let tries = 0; tries < 7; tries++) {
        const all = foot.reduce((a, f) => a + (last.includes(f[0]) ? 0 : f[3]), 0); let k = rng.range(0, all), f = foot[0]!;
        for (const g of foot) { if (last.includes(g[0])) continue; k -= g[3]; f = g; if (k <= 0) break; }
        const at = u + f[1] / 2, X = x + c * at + s * (f[2] + 0.09), Z = z - s * at + c * (f[2] + 0.09);
        // Whatever is broad may lean out over the next length of wall, but not round a corner.
        const ends = [at - f[1] / 2, at + f[1] / 2].every((e) => floor(x + c * e + s * 0.5, z - s * e + c * 0.5) && !floor(x + c * e - s * 0.5, z - s * e - c * 0.5));
        if (!ends || !clear(X, Z, f[1] * 0.42) || (BURNS.test(f[0]) && lit >= MOST)) continue;
        put(f[0], f[2] ? X : x + c * at, 0, f[2] ? Z : z - s * at, rot + (f[2] ? rng.range(-0.12, 0.12) : 0), f[0].startsWith('drip') ? 1 : rng.range(0.88, 1.08)); last = [f[0], last[0] ?? '']; taken.push(X, Z, f[1] * 0.40);
        if (rng.chance(0.5)) put(rng.chance(0.5) ? 'litter_a' : 'litter_b', X + s * 0.4 + c * rng.range(-0.5, 0.5), 0, Z + c * 0.4 - s * rng.range(-0.5, 0.5), rng.range(0, 6), rng.range(0.8, 1.2));
        step = f[1] * 0.9 + (rng.chance(0.3) ? rng.range(0.3, 0.9) : 0); break;
      }
      u += step;
    }
  }
  // The other halls have something of their own at the foot of their walls, and gaps between.
  const elsewhere = (x: number, z: number) => { const r = d.roomOf[Math.floor(z) * W + Math.floor(x)]; return r && d.tile[Math.floor(z) * W + Math.floor(x)] ? d.rooms[r - 1]!.place : ''; };
  for (let i = 0; i < P.count; i++) {
    const n = d.pieceNames[P.piece[i]!]!, x = P.x[i]!, z = P.z[i]!, rot = P.rot[i]!, s = Math.sin(rot), c = Math.cos(rot); if (!/^wall_(a|b|c)$/.test(n)) continue;
    const list = ELSEWHERE[elsewhere(x + s * 0.5, z + c * 0.5)]; if (!list || !rng.chance(0.42)) continue;
    let k = rng.range(0, list.reduce((a, q) => a + q[1], 0)), pick = list[0]![0]; for (const [m, w] of list) { pick = m; k -= w; if (k <= 0) break; }
    const f = FOOT.find((q) => q[0] === pick)!, u = rng.range(-0.3, 0.3), X = x + c * u + s * (f[2] + 0.09), Z = z - s * u + c * (f[2] + 0.09); if (pick === last[0] || !clear(X, Z, f[1] * 0.42)) continue;
    out.push([id(pick), f[2] ? X : x + c * u, 0, f[2] ? Z : z - s * u, rot + (f[2] ? rng.range(-0.12, 0.12) : 0), 1, 0]); taken.push(X, Z, f[1] * 0.40); last = [pick, last[0] ?? ''];
  }
  // Round what the work is done at: straw, stubs, a bucket within reach.
  for (let i = 0; i < P.count; i++) {
    const n = d.pieceNames[P.piece[i]!]!, x = P.x[i]!, z = P.z[i]!; if (!floor(x, z) || !/^(vat|mould_rack|table|crate)$/.test(n) || P.y[i]! > 0.2) continue;
    for (let k = 0; k < 3; k++) { const a = rng.range(0, 6.283), r = (n === 'vat' ? 1.75 : 0.95) + rng.range(0, 0.3); if (floor(x + Math.sin(a) * r, z + Math.cos(a) * r)) put(k ? 'litter_a' : 'litter_b', x + Math.sin(a) * r, 0, z + Math.cos(a) * r, a, 0.9); }
  }
  // The moon finds its way in where the vault is gone: a few slanting shafts down the hall, off the vats.
  const hall = d.rooms.filter((r) => r.place === place).reduce((a, r) => (r.w * r.d > a.w * a.d ? r : a)), alongX = hall.w >= hall.d, long = alongX ? hall.w : hall.d, wide = alongX ? hall.d : hall.w, vat = d.pieceNames.indexOf('vat');
  for (let u = 2.6 + rng.range(0, 0.8), k = 0; u < long - 1.5; u += rng.range(5.2, 6.2), k++) {
    // One side, then the other; a vat has light enough, so it moves over for one.
    let v = (k % 2 ? 0.72 : 0.20) * wide + rng.range(-0.5, 0.5); const hot = (q: number) => { const x = hall.x + (alongX ? u : q), z = hall.z + (alongX ? q : u); for (let i = 0; i < P.count; i++) if (P.piece[i] === vat && Math.hypot(P.x[i]! - x, P.z[i]! - z) < 4.6) return true; return false; };
    if (hot(v)) v = v > wide / 2 ? wide * 0.88 : wide * 0.10; if (hot(v)) continue;
    holes.push({ x: hall.x + (alongX ? u : v), z: hall.z + (alongX ? v : u), w: rng.range(1.3, 2.0), d: rng.range(2.6, 3.8), rot: rng.range(-0.25, 0.25) + (alongX ? 0.35 : 1.2), shape: k % 2 ? 1 : 0, strength: rng.range(0.48, 0.66) });
  }
  // Hoops hang over the edges of the hall, not over its middle.
  for (let u = 4; u < long - 3; u += 7.5) { const x = hall.x + (alongX ? u : 1.5), z = hall.z + (alongX ? 1.5 : u); if (floor(x, z)) put('hoop', x, 0.15, z, rng.range(0, 6)); }

  const n = P.count + out.length, all: PieceList = { count: n, piece: new Uint16Array(n), x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), rot: new Float32Array(n), scale: new Float32Array(n), lit: new Uint8Array(n).fill(1) };
  for (const k of ['piece', 'x', 'y', 'z', 'rot', 'scale'] as const) (all[k] as Float32Array).set((P[k] as Float32Array).subarray(0, P.count));
  if (P.lit) all.lit!.set(P.lit.subarray(0, P.count));
  // No two lengths of a low wall fell down alike.
  const low = ['wall_low', 'wall_low_b', 'wall_low_c'].map(id);
  for (let i = 0; i < P.count; i++) if (P.piece[i] === low[0] && floor(P.x[i]! + Math.sin(P.rot[i]!) * 0.5, P.z[i]! + Math.cos(P.rot[i]!) * 0.5)) all.piece[i] = low[rng.int(0, 3)]!;
  // Nor are any two crates, barrels, racks or tables that stand by each other alike. Whatever has something standing on it stays shut.
  for (const [name, shut, any] of KINDS) {
    const from = names.indexOf(name), had: number[] = []; if (from < 0) continue;
    for (let i = 0; i < P.count; i++) if (P.piece[i] === from && floor(P.x[i]!, P.z[i]!)) {
      const x = P.x[i]!, z = P.z[i]!; let bears = false; for (let k = 0; k < P.count && !bears; k++) bears = k !== i && P.y[k]! > 0.3 && P.y[k]! < 1.2 && Math.hypot(P.x[k]! - x, P.z[k]! - z) < 0.95;
      const may = bears ? shut : any, near = (n: string) => { let best = 9; for (let k = 0; k < had.length; k += 3) if (names[had[k]!] === n) best = Math.min(best, Math.hypot(had[k + 1]! - x, had[k + 2]! - z)); return best; };
      let pick = may[rng.int(0, may.length)]!; for (const n of may) if (near(n) > near(pick)) pick = n;
      all.piece[i] = id(pick); had.push(id(pick), x, z);
    }
  }
  // Underfoot: graves with nobody's name on them in the Row of Names, a floor of boards where the ringers stood.
  for (let i = 0; i < P.count; i++) {
    const n = d.pieceNames[P.piece[i]!]!; if (n !== 'floor_a' && n !== 'floor_b' && n !== 'floor_c') continue; const x = P.x[i]!, z = P.z[i]!, place = elsewhere(x, z);
    if (place === 'names' && (n === 'floor_c' || rng.chance(0.16))) all.piece[i] = id('floor_name');
    else if (place === 'belfry' && noise(x * 0.19 + 5, z * 0.19 + 11) > 0.56) { all.piece[i] = id('floor_board'); all.rot[i] = rng.chance(0.5) ? 0 : Math.PI; }
  }
  out.forEach((q, i) => { const o = P.count + i; all.piece[o] = q[0]!; all.x[o] = q[1]!; all.y[o] = q[2]!; all.z[o] = q[3]!; all.rot[o] = q[4]!; all.scale[o] = q[5]!; all.lit![o] = q[6]!; });
  return { pieces: all, pieceNames: names, holes };
}
