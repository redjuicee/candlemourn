import { Color, Vector3 } from 'three/webgpu';
import type { DungeonData, SkyHole } from '../world/types.ts';
import type { OwnSky } from './sky.ts';
import { lerp, smooth } from '../core/math.ts';

/**
 * The light of the Ferry School. It is four in the afternoon in November: a white sun stands in the river fog behind the school and comes in through the tall windows, pane
 * by pane, on to the boards. Every window that is there has its own patch on the floor, and there are lights in the roof that nobody drew. With the second lamp the fog
 * lifts and the sun has gone round, low and gold, straight along the river; that is this place's morning (dawn.ts), and the end of its afternoon.
 */
/** High and white, and low and gold. Both stand behind the scene and to its left, so that the windows of both far walls let them in and beams fall towards whoever looks. */
const WHITE_SUN = new Vector3(-0.66, 0.62, -0.42).normalize(), LOW_SUN = new Vector3(-0.84, 0.46, -0.28).normalize(); // shader-ok: fixed numbers
/** Factors as BEFORE and DAY in dawn.ts; `sun` and `red` in light. `lamps`: how far it has got by lamps lit. */
/** TURNS_AT in dawn.ts, which reads this file. */
const TURN = 0.42;
export const SCHOOL_DAY = {
  sun: new Color(1, 0.66, 0.32).multiplyScalar(17), red: new Color(1, 0.50, 0.22).multiplyScalar(11),
  before: { tint: new Color(0.96, 0.98, 1.04), night: 0.94, fog: new Color(0.92, 0.95, 1.0) },
  day: { tint: new Color(0.80, 0.90, 1.12), night: 0.90, fog: new Color(1.02, 0.80, 0.62) },
  /** While the sun goes round, only the fog is bright: from here on the white light goes, by here the gold is mostly there, and in between the grey day itself is worth this much more, and the haze. */
  goes: 0.28, there: 0.56, between: { night: 1.05, haze: 0.45 },
  lamps: [0, 0.16, 0.66, 0.82] as const, naming: 0.88,
  beams: { white: { air: 0.0088, low: 0.10, top: 8.5 }, gold: { air: 0.0062, low: 0.08, top: 9 } },
};

const dice = (a: number, b: number) => { let h = Math.imul(a ^ 0x5bd1e995, 0x27d4eb2d) ^ Math.imul(b + 0x165667b1, 0x85ebca6b); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
const INDOORS = new Set<string>(['infants', 'cloaks', 'longroom']);

function windows(d: DungeonData, L: Vector3, second: boolean): SkyHole[] {
  if (d.seed === 0 || d.job || d.notice) return [];
  const out: SkyHole[] = [], P = d.pieces, sx = -L.x / L.y, sz = -L.z / L.y, run = Math.hypot(sx, sz), ux = sx / run, uz = sz / run, rot = Math.atan2(ux, uz), high = second ? 0.80 : 1; // shader-ok: fixed
  const roomAt = (x: number, z: number) => { const i = d.roomOf[Math.floor(z) * d.w + Math.floor(x)]; return i ? d.rooms[i - 1]! : null; };
  const taken: number[] = [], near = (x: number, z: number, r: number) => { for (let i = 0; i < taken.length; i += 2) if (Math.hypot(x - taken[i]!, z - taken[i + 1]!) < r) return true; return false; };
  /** A window with its sill at `lo` and its head at `hi`, `wide` across, over the place (x, z) on the plan. */
  const pane = (x: number, z: number, lo: number, hi: number, wide: number, strength: number) => { const m = (lo + hi) / 2, X = x + sx * m, Z = z + sz * m; taken.push(X, Z); out.push({ x: X, z: Z, w: wide, d: run * (hi - lo), rot, shape: 6, strength }); };
  for (let i = 0; i < P.count; i++) {
    if (d.pieceNames[P.piece[i]!] !== 'window_wall') continue; const x = P.x[i]!, z = P.z[i]!, s = Math.sin(P.rot[i]!), c = Math.cos(P.rot[i]!), r = roomAt(x + s * 0.6, z + c * 0.6); if (!r || !INDOORS.has(r.place)) continue;
    // Which share of its width the light sees: a wall the sun runs along gets nothing.
    const face = s * ux + c * uz; if (face < 0.25) continue;
    pane(x, z, 0.95, 3.9 * high, 1.62 * face + 0.12, 0.92 + dice(i, d.seed) * 0.30);
  }
  for (const r of d.rooms) {
    const rnd = (k: number) => dice(r.id * 57 + k * 13 + (second ? 7 : 1), d.seed); let k = 0;
    if (INDOORS.has(r.place)) {
      if (r.w * r.d < 60) continue;
      // Lights in the roof, two and three beside each other.
      for (let v = 2.2; v < r.d - 1; v += 6.4) for (let u = 2.4 + (k % 2) * 2.6; u < r.w - 1; u += 7.4) {
        k += 9; const x = r.x + u + (rnd(k) - 0.5) * 1.8, z = r.z + v + (rnd(k + 1) - 0.5) * 1.4; if (rnd(k + 2) < 0.22 || near(x, z, 3.7)) continue;
        const n = rnd(k + 3) < 0.55 ? 2 : 3, wide = 1.15 + rnd(k + 4) * 0.35, long = 3.6 + rnd(k + 5) * 1.6, strength = 0.80 + rnd(k + 6) * 0.40;
        for (let i = 0; i < n; i++) { const off = (i - (n - 1) / 2) * (wide + 0.42), X = x + uz * off, Z = z - ux * off, q = roomAt(X, Z); taken.push(X, Z); if (q) out.push({ x: X, z: Z, w: wide, d: long, rot, shape: 6, strength }); }
      }
    } else if (r.place !== 'house') {
      // Out of doors the fog has torn: long rents beside each other, and round each a place that is only paler.
      for (let v = 2; v < r.d; v += 7.5) for (let u = 2 + (k % 2) * 3; u < r.w; u += 8.5) {
        k += 11; if (rnd(k + 2) < 0.24) continue; const x = r.x + u + (rnd(k) - 0.5) * 3, z = r.z + v + (rnd(k + 1) - 0.5) * 3, strong = 0.62 + rnd(k + 3) * 0.4;
        out.push({ x, z, w: 5.5 + rnd(k + 4) * 3, d: 9 + rnd(k + 5) * 4, rot, shape: 4, strength: strong * 0.55 });
        for (let i = 0; i < 4; i++) { const off = (i - 1.5) * (1.1 + rnd(k + 6 + i) * 0.6), slip = (rnd(k + 20 + i) - 0.5) * 3.4; out.push({ x: x + uz * off + ux * slip, z: z - ux * off + uz * slip, w: 0.35 + rnd(k + 30 + i) * 0.8, d: 3.5 + rnd(k + 40 + i) * 5, rot, shape: 0, strength: strong }); }
      }
    }
  }
  return out;
}

export const SCHOOL_SKY: OwnSky = { first: WHITE_SUN, second: LOW_SUN, early: (d) => windows(d, WHITE_SUN, false), late: (d) => windows(d, LOW_SUN, true) };
/** What is left of the white sun, how much of the gold one there is, and how far it is between them. The abbey is dark in its middle, on purpose; a school in the afternoon is not. */
export const whiteLeft = (d: number) => 1 - smooth(SCHOOL_DAY.goes, TURN, d);
export const goldUp = (d: number) => smooth(TURN, SCHOOL_DAY.there, d) * lerp(0.55, 1, smooth(SCHOOL_DAY.there, 0.92, d));
export const between = (d: number) => smooth(SCHOOL_DAY.goes, TURN, d) * (1 - smooth(TURN, 0.60, d));
