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
    let near = 4.2;
    for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) { const X = x + a, Z = z + b; if (X < 0 || Z < 0 || X >= w || Z >= h) continue; if ((roomOf[Z * w + X] !== 0) !== (roomOf[c] !== 0)) near = Math.min(near, Math.hypot(a, b)); }
    const wild = Math.sin(x * 0.53 + Math.sin(z * 0.29 + seed) * 2.1) * Math.sin(z * 0.47 + Math.sin(x * 0.23) * 2.3);
    out[o + 1] = clamp((1 - smooth(1.0, 3.1 + wild, near)) * 0.95 + smooth(0.55, 0.95, wild) * (roomOf[c] ? 0.45 : 0.75), 0, 1) * 255;
    const strip = Math.floor((u + seed) / wide), bit = Math.sin(strip * 12.9898 + Math.floor((v + seed * 3) / 34) * 4.1) * 43758.5453, tone = bit - Math.floor(bit);
    if (!d.corn) continue;
    out[o + 2] = clamp(tone * 0.85 + ((u + seed) % wide === 0 ? -0.2 : 0.1), 0, 1) * 255;
  }
  return out;
}

const wave = (x: number, z: number) => Math.sin(x * 1.31 + Math.sin(z * 0.83) * 1.7) * Math.sin(z * 1.17 + Math.sin(x * 0.71) * 1.9);
/**
 * What each of the abbey's halls has on its floor to be known by, all of it wax. In the Pouring Hall it ran out of the vats and down the
 * room. In the Belfry somebody drew the face of a clock with a candle, for want of a bell, and one hand on it. In the Row of Names the wall
 * was full, so they went on in the nave, line after line, dripped by whoever still knew how to write. Into channel 3 of `data`, `per` texels to a metre, `n` on a side.
 */
export function wax(d: DungeonData, data: Uint8Array, n: number, per: number) {
  if (d.area) return;
  const lay = (x0: number, z0: number, x1: number, z1: number, how: (x: number, z: number) => number) => {
    for (let tz = Math.max(0, Math.floor(z0 * per)); tz < Math.min(n, z1 * per); tz++) for (let tx = Math.max(0, Math.floor(x0 * per)); tx < Math.min(n, x1 * per); tx++) {
      const x = (tx + 0.5) / per, z = (tz + 0.5) / per, i = (tz * n + tx) * 4 + 3; data[i] = Math.max(data[i]!, clamp(how(x, z), 0, 1) * 255);
    }
  };
  for (const lamp of d.lamps) {
    const r = d.rooms.filter((q) => q.place === lamp.place).reduce((a, q) => (q.w * q.d > a.w * a.d ? q : a)), alongX = r.w > r.d;
    if (lamp.place === 'pouring') {
      const vat = d.pieceNames.indexOf('vat'), P = d.pieces, mid = alongX ? r.z + r.d / 2 : r.x + r.w / 2;
      for (let i = 0; i < P.count; i++) {
        const x = P.x[i]!, z = P.z[i]!;
        if (P.piece[i] !== vat || x < r.x || z < r.z || x > r.x + r.w || z > r.z + r.d) continue;
        lay(x - 4, z - 4, x + 4, z + 4, (X, Z) => 1.15 - Math.hypot(X - x, Z - z) / (2.1 + wave(X, Z) * 0.9 + wave(X * 2.3, Z * 2.3) * 0.35));
      }
      // Down the room to the door, finding its own way.
      lay(r.x, r.z, r.x + r.w, r.z + r.d, (X, Z) => { const v = alongX ? X : Z, u = (alongX ? Z : X) - mid, t = (v - (alongX ? r.x : r.z)) / (alongX ? r.w : r.d), at = Math.sin(v * 0.42) * 1.5 + Math.sin(v * 0.17 + 2) * 1.6, arm = Math.sin(v * 0.3 + 1) * 3.4; return t < 0.2 || t > 0.93 ? 0 : Math.max(1.05 - Math.abs(u - at) / (0.75 + wave(X, Z) * 0.45 + 0.5 * t), 0.95 - Math.abs(u - arm) / (0.34 + wave(Z, X) * 0.2)); });
    } else if (lamp.place === 'belfry') {
      const hand = -Math.PI / 2;
      lay(lamp.x - 10, lamp.z - 10, lamp.x + 10, lamp.z + 10, (X, Z) => {
        const x = X - lamp.x, z = Z - lamp.z, q = Math.hypot(x, z), a = Math.atan2(x, -z), hour = Math.round((a / Math.PI) * 6), off = Math.abs(a - (hour * Math.PI) / 6) * q, long = hour % 3 === 0, worn = wave(X * 0.8, Z * 0.8) * 0.13;
        const ring = Math.max(1.1 - Math.abs(q - 8.6) / 0.42, 0.98 - Math.abs(q - 5.1) / 0.3), tick = q > (long ? 6.0 : 7.0) && q < 8.1 ? 1.12 - off / (long ? 0.46 : 0.30) : 0;
        const turn = Math.abs(Math.atan2(Math.sin(a - hand), Math.cos(a - hand))) * q, point = q > 1 && q < 6.4 ? 1.1 - turn / (q > 5 ? (6.4 - q) * 0.62 : 0.3) : 0;
        return Math.max(ring, tick, point) - worn;
      });
    } else {
      const mid = alongX ? r.z + r.d / 2 : r.x + r.w / 2, end = alongX ? lamp.x : lamp.z, from = alongX ? r.x : r.z, to = from + (alongX ? r.w : r.d);
      lay(r.x, r.z, r.x + r.w, r.z + r.d, (X, Z) => {
        const u = (alongX ? Z : X) - mid, v = alongX ? X : Z, side = Math.abs(u), line = Math.floor(v / 1.5), f = v / 1.5 - line;
        // A gutter down the middle for whoever has to walk, and nothing under the lamp or in the doorway.
        if (side < 1.9 || side > 5.9 || Math.abs(v - end) < 8 || v < from + 1.5 || v > to - 1.5) return 0;
        const bit = (k: number) => { const s = Math.sin(k * 12.9898 + line * 78.233) * 43758.5453; return s - Math.floor(s); }, s = u > 0 ? 40 : 0, ends = 5.9 - bit(s) * 1.7;
        const word = Math.floor((side + bit(s + 1)) / 1.3), gap = (side + bit(s + 1)) / 1.3 - word; // words of one length look like a hand that is tired
        if (side > ends || gap > 0.55 + 0.3 * bit(s + word + 2)) return 0;
        return 1.02 - Math.abs(f - 0.5 - Math.sin(u * 9 + line) * 0.10) / (0.27 + 0.07 * Math.sin(u * 17 + line * 3));
      });
    }
  }
}
