import { AreaId } from '../game/ids.ts';
import type { DungeonData } from '../world/types.ts';
import { Tile } from '../world/types.ts';
import { clamp, smooth } from '../core/math.ts';

/**
 * What feet, weather and the year have done to the ground, a byte per metre and kind: how trodden it is, how green, how pale.
 * Made once while loading and laid into the free channels of the sky's texture, so that the floor pays one read for it and no binding.
 */
export const SOIL = 3;
/** How far a way reaches to either side: whole, and gone. */
const WAY = 0.7, EDGE = 2.3;

/** The ways people went: from where one comes in to every lamp, chest and gate, by the shortest way that keeps off walls, scenes and standing corn. */
function ways(d: DungeonData, out: Uint8Array) {
  const { w, h, blocked, roomOf } = d, N = w * h, cost = new Float32Array(N), far = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), trod = new Float32Array(N);
  const home = d.home ? d.home.room + 1 : -1;
  for (let c = 0; c < N; c++) {
    if (!roomOf[c] || roomOf[c] === home || (blocked[c] && d.tile[c] !== Tile.Gate)) { cost[c] = Infinity; continue; }
    const x = c % w, z = (c / w) | 0;
    let tight = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const X = x + a, Z = z + b; if (X < 0 || Z < 0 || X >= w || Z >= h || !roomOf[Z * w + X] || (blocked[Z * w + X] && d.tile[Z * w + X] !== Tile.Gate)) tight++; }
    // Nobody ever walked quite straight.
    cost[c] = 1 + tight * 0.6 + (d.corn?.[c] ? 7 : 0) + (d.water?.[c] ? 2 : 0) + Math.sin(x * 0.47 + Math.sin(z * 0.31) * 2) * 0.3;
  }
  // A ring of buckets instead of a heap: the steps are short and all alike.
  const start = Math.floor(d.start.z) * w + Math.floor(d.start.x), rings: number[][] = Array.from({ length: 64 }, () => []);
  far[start] = 0; rings[0]!.push(start);
  for (let k = 0, idle = 0; idle < 64; k++) {
    const list = rings[k & 63]!;
    if (!list.length) { idle++; continue; }
    idle = 0;
    for (let i = 0; i < list.length; i++) {
      const c = list[i]!, x = c % w, z = (c / w) | 0;
      if (Math.floor(far[c]! * 4) !== k) continue;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const X = x + a, Z = z + b, o = Z * w + X;
        if ((!a && !b) || X < 0 || Z < 0 || X >= w || Z >= h) continue;
        const t = far[c]! + cost[o]! * (a && b ? 1.414 : 1);
        if (t < far[o]!) { far[o] = t; from[o] = c; const q = Math.floor(t * 4); rings[q & 63]!.push(o); }
      }
    }
    list.length = 0;
  }
  const goals = [...d.lamps, ...d.gates, d.boss, ...d.chests];
  goals.forEach((p, n) => {
    let c = Math.floor(p.z) * w + Math.floor(p.x);
    // A lamp stands in its own way: begin beside it.
    for (let r = 1; from[c]! < 0 && r < 4; r++) for (let b = -r; b <= r && from[c]! < 0; b++) for (let a = -r; a <= r; a++) { const o = (Math.floor(p.z) + b) * w + Math.floor(p.x) + a; if (from[o]! >= 0) { c = o; break; } }
    const deep = n < d.lamps.length + d.gates.length + 1 ? 1 : 0.6;
    for (let i = 0; c >= 0 && i < 4000; i++, c = from[c]!) {
      const x = c % w, z = (c / w) | 0;
      for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) { const o = (z + b) * w + x + a, k = deep * (1 - smooth(WAY, EDGE, Math.hypot(a, b))); if (o >= 0 && o < N && k > trod[o]!) trod[o] = k; }
    }
  });
  for (let c = 0; c < N; c++) out[c * SOIL] = trod[c]! * 255;
}

/** `trodden, green, pale` for every metre of the plan. */
export function soil(d: DungeonData): Uint8Array {
  const { w, h, roomOf } = d, out = new Uint8Array(w * h * SOIL);
  ways(d, out);
  // The strips of the field were cut on different days; they run on under the hedges, as the hedges came later.
  const across = d.row ? d.row.w > d.row.d : true, seed = d.seed % 97, wide = 5 + (d.seed % 3);
  for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) {
    const c = z * w + x, o = c * SOIL, u = across ? x : z, v = across ? z : x;
    // How near an edge is where nobody mows: a hedge, a wall, a hurdle.
    let near = 3.5;
    for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) { const X = x + a, Z = z + b; if (X < 0 || Z < 0 || X >= w || Z >= h) continue; if ((roomOf[Z * w + X] !== 0) !== (roomOf[c] !== 0)) near = Math.min(near, Math.hypot(a, b)); }
    const wild = Math.sin(x * 0.53 + Math.sin(z * 0.29 + seed) * 2.1) * Math.sin(z * 0.47 + Math.sin(x * 0.23) * 2.3);
    out[o + 1] = clamp((1 - smooth(0.8, 2.6 + wild, near)) * 0.95 + smooth(0.55, 0.95, wild) * (roomOf[c] ? 0.45 : 0.75), 0, 1) * 255;
    const strip = Math.floor((u + seed) / wide), bit = Math.sin(strip * 12.9898 + Math.floor((v + seed * 3) / 34) * 4.1) * 43758.5453, tone = bit - Math.floor(bit);
    out[o + 2] = clamp(tone * 0.85 + (d.area === AreaId.Field && (u + seed) % wide === 0 ? -0.2 : 0.1), 0, 1) * 255;
  }
  return out;
}
