import type { DungeonData } from '../world/types.ts';
import { Tile } from '../world/types.ts';
import { clamp, smooth } from '../core/math.ts';

/**
 * What feet, weather and the year have done to the ground, a byte per metre and kind: how trodden it is, how green, how pale.
 * Made once while loading and laid into the free channels of the sky's texture, so that the floor pays one read for it and no binding.
 */
export const SOIL = 3;
/** Metres from one written line to the next. */
export const LINE = 0.75;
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
    out[o + 1] = d.notice ? 0 : clamp((1 - smooth(1.0, 3.1 + wild, near)) * 0.95 + smooth(0.55, 0.95, wild) * (roomOf[c] ? 0.45 : 0.75), 0, 1) * 255;
    const strip = Math.floor((u + seed) / wide), bit = Math.sin(strip * 12.9898 + Math.floor((v + seed * 3) / 34) * 4.1) * 43758.5453, tone = bit - Math.floor(bit);
    if (!d.corn) continue;
    out[o + 2] = clamp(tone * 0.85 + ((u + seed) % wide === 0 ? -0.2 : 0.1), 0, 1) * 255;
  }
  // Nothing grows on the threshing floor, and it is one colour.
  const { pieces: P, pieceNames } = d;
  if (d.corn) for (let i = 0; i < P.count; i++) if (pieceNames[P.piece[i]!]!.startsWith('thresh')) for (let b = -1; b < 1; b++) for (let a = -1; a < 1; a++) { const o = (Math.round(P.z[i]! + b) * w + Math.round(P.x[i]! + a)) * SOIL; if (o >= 0 && o < out.length) { out[o] = out[o]! * 0.35; out[o + 1] = 0; out[o + 2] = 118; } }
  return out;
}

/** Whether the Keeping's floor has its dish of wax. It is cold and pale, and what he pours is hot: nobody takes the one for the other. ?dish=0 is without it. */
export const DISH = { on: true as boolean };
const wave = (x: number, z: number) => Math.sin(x * 1.31 + Math.sin(z * 0.83) * 1.7) * Math.sin(z * 1.17 + Math.sin(x * 0.71) * 1.9);
/**
 * What each of the abbey's halls has on its floor to be known by, all of it wax. In the Pouring Hall it ran out of the vats and down the
 * room. In the Belfry somebody drew the face of a clock with a candle, for want of a bell, and one hand on it. In the Row of Names the wall
 * was full, so they went on in the nave, line after line, by whoever still knew how to write. Into channel 3 of `data`, `per` texels to a metre,
 * `n` on a side; `page` is where the writing is (x0, z0, x1, z1) and whether its lines follow one another along x.
 */
export function wax(d: DungeonData, data: Uint8Array, n: number, per: number, page: Float32Array) {
  page.fill(0);
  // On the Night of the Notice nothing has run out yet, and the floor is swept.
  if (d.area || d.notice) return;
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
        const x = X - lamp.x, z = Z - lamp.z, q = Math.hypot(x, z), a = Math.atan2(x, -z), hour = Math.round((a / Math.PI) * 6), off = Math.abs(a - (hour * Math.PI) / 6) * q, long = hour % 3 === 0, worn = smooth(-0.1, 0.75, wave(X * 0.42 + 3, Z * 0.42)) * 0.72 + wave(X * 1.4, Z * 1.4) * 0.1;
        const ring = 1.0 - Math.abs(q - 8.6) / 0.34, tick = q > (long ? 6.0 : 7.0) && q < 8.1 ? 1.12 - off / (long ? 0.46 : 0.30) : 0;
        const turn = Math.abs(Math.atan2(Math.sin(a - hand), Math.cos(a - hand))) * q, point = q > 1 && q < 6.4 ? 1.1 - turn / (q > 5 ? (6.4 - q) * 0.62 : 0.3) : 0;
        return Math.max(ring - worn, tick - worn * 0.5, point - worn * 0.3);
      });
    } else {
      const mid = alongX ? r.z + r.d / 2 : r.x + r.w / 2, end = alongX ? lamp.x : lamp.z, from = alongX ? r.x : r.z, to = from + (alongX ? r.w : r.d);
      // Only where the lines may stand: the letters are drawn by the floor itself (Dungeon.earth), finer than this sheet can hold.
      page[0] = r.x; page[1] = r.z; page[2] = r.x + r.w; page[3] = r.z + r.d; page[4] = alongX ? 1 : 0;
      lay(r.x, r.z, r.x + r.w, r.z + r.d, (X, Z) => {
        const u = (alongX ? Z : X) - mid, v = alongX ? X : Z, side = Math.abs(u), line = Math.floor(v / LINE), k = Math.sin(line * 78.233 + (u > 0 ? 40 : 0)) * 43758.5453;
        // A gutter down the middle for whoever has to walk, nothing under the lamp or in the doorway, and no two lines equally long.
        return side < 1.7 || side > 6 - (k - Math.floor(k)) * 1.5 || Math.abs(v - end) < 7.5 || v < from + 1.5 || v > to - 1.5 ? 0 : 1;
      });
    }
  }
  // The Keeping is the dish the great candle stands in: tongues of wax from its foot, and a rim right round, broken where they walk in. The middle stays stone, for the fight.
  const dish = DISH.on ? dishOf(d) : null, hall = d.rooms.find((r) => r.place === 'keeping'); if (dish && hall) lay(hall.x, hall.z, hall.x + hall.w, hall.z + hall.d, dish);
}
/** How much of that wax there is at a point of the Keeping, a little under a half being its edge. */
export function dishOf(d: DungeonData): ((x: number, z: number) => number) | null {
  const hall = d.rooms.find((r) => r.place === 'keeping'), id = d.pieceNames.indexOf('great_candle'), at = id < 0 ? -1 : d.pieces.piece.indexOf(id);
  if (!hall || at < 0 || at >= d.pieces.count) return null;
  const mx = hall.x + hall.w / 2, mz = hall.z + hall.d / 2, cx = d.pieces.x[at]!, cz = d.pieces.z[at]!;
  return (X, Z) => {
    const q = Math.hypot(X - cx, Z - cz), a = Math.atan2(X - cx, Z - cz), out = Math.hypot(X - mx, Z - mz), round = Math.atan2(X - mx, Z - mz), rough = wave(X * 1.7, Z * 1.7);
    const far = 4.5 + 1.1 * Math.sin(a * 5 + 0.8 + Math.sin(a * 2)) + 0.7 * Math.sin(a * 11 + 2) + rough * 0.25, pool = Math.min((far - q) / 1.1 + 0.4, (out - 5.2 - rough * 0.3) / 1.2);
    const wide = 0.62 + 0.42 * Math.sin(round * 4 + 1) + 0.16 * Math.sin(round * 13), rim = (wide - Math.abs(out - 10.2 - 0.3 * Math.sin(round * 6))) / 0.8 + 0.45 + rough * 0.06, worn = smooth(0.3, 0.8, wave(X * 0.4 + 7, Z * 0.4));
    return Math.max(pool, rim - worn * 0.9);
  };
}
