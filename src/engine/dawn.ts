import { Color, Vector2, Vector3 } from 'three/webgpu';
import { clamp, damp, smooth } from '../core/math.ts';
import { AreaId } from '../game/ids.ts';
import type { Game } from '../game/game.ts';
import type { DungeonData, SkyHole } from '../world/types.ts';
import { SCHOOL_DAY } from './dawn_school.ts';

/**
 * First light. A night in the abbey ends: "I am only keeping her until morning", says who keeps the great candle, so the sky pales a little with
 * every vigil lamp that is lit, the third brings the first sun over the wall, and when he has been laid to rest it is day. It is only in the
 * picture: nothing here is known to the rules or written into a save. `?dawn=0..1` holds it still.
 */

/** Where the sun comes up: low, from the left of the picture, so that its beams lie long across the halls. */
export const EAST = new Vector3(-0.79, 0.62, 0.07).normalize(); // shader-ok: three fixed numbers
/**
 * Which way over the floor plan a view ray runs once it is slid along the light (Pipeline.beamNode): the camera's direction never changes, so under either
 * light this is one direction for the whole picture, but for the little that the lens spreads. Openings that lie along it stay apart as beams; those that lie across it run
 * together into one bank of fog. So the holes in the vault are turned that way, and so are the threads of the smoke.
 */
const PITCH = (52 * Math.PI) / 180, EYE = [-Math.cos(PITCH) * Math.SQRT1_2, -Math.sin(PITCH), -Math.cos(PITCH) * Math.SQRT1_2] as const;
export function grainOf(light: Vector3, out: Vector2): Vector2 { return out.set(EYE[0] - (light.x / light.y) * EYE[1], EYE[2] - (light.z / light.y) * EYE[1]).normalize(); } // shader-ok: both lights stand high and the eye looks down
/** How far the morning has come by lamps lit, once the keeper lies down, and once it is over. */
const BY_LAMPS = [0, 0.14, 0.30, 0.70] as const, NAMING = 0.80;
/** How far the cloud over the Round has gone by lamps lit, and what a clear night is worth there: factors on the moon and on what comes from everywhere, and what is left of the haze. */
const CLEARS = [0, 0.12, 0.26, 0.40] as const;
export const CLOUDLESS = { moon: 2.1, night: 1.18, fog: 0.55, haze: 0.8 } as const;
/** How fast it goes there, a second. Slow: one looks up and it has changed. */
const RISES = 0.22;
/** Under this it is the moon that throws shadows, above it the sun; at it neither does. */
export const TURNS_AT = 0.42;

/** What the sky gives between night and morning. Factors on the abbey's own, `sun` in light. */
export const SUN = new Color(1, 0.585, 0.245).multiplyScalar(18), RED_SUN = new Color(1, 0.43, 0.18).multiplyScalar(12);
/** The night's light: blue before the sun, then the shadows stay cool while everything lit is gold. */
export const BEFORE = { tint: new Color(0.98, 1.06, 1.16), night: 1.22, fog: new Color(1.15, 1.18, 1.22) } as const;
export const DAY = { tint: new Color(0.92, 1.0, 1.16), night: 1.34, fog: new Color(1.35, 1.12, 1.0) } as const;

/** Where the morning is going in this night, 0..1. */
export function morningOf(g: Game): number {
  // The Round has no morning: they go to bed. But it stops snowing, and the cloud goes from before the moon, a little of it with every lamp.
  if (g.run.area === AreaId.Snow && !g.run.job && g.dungeon.seed !== 0) return g.level.state === 'ended' ? 1 : CLEARS[clamp(g.level.lampsLit, 0, 3)]!;
  if (g.run.area === AreaId.School && !g.run.job && g.dungeon.seed !== 0) return g.level.state === 'ended' ? 1 : g.level.state === 'naming' ? SCHOOL_DAY.naming : SCHOOL_DAY.lamps[clamp(g.level.lampsLit, 0, 3)]!;
  if ((g.run.area !== AreaId.Abbey && g.run.area !== AreaId.Weir) || g.run.job || g.dungeon.notice || g.dungeon.seed === 0) return 0;
  return g.level.state === 'ended' ? 1 : g.level.state === 'naming' ? NAMING : BY_LAMPS[clamp(g.level.lampsLit, 0, 3)]!;
}
export const towardsMorning = (now: number, to: number, dt: number) => (Math.abs(now - to) < 1e-3 ? to : damp(now, to, RISES, dt));
/** What is left of the moon, and how much of the sun there is. */
export const moonLeft = (dawn: number) => 1 - smooth(0.04, TURNS_AT, dawn);
export const sunUp = (dawn: number) => smooth(TURNS_AT, 0.92, dawn);

const dice = (a: number, b: number) => { let h = Math.imul(a ^ 0x5bd1e995, 0x27d4eb2d) ^ Math.imul(b + 0x165667b1, 0x85ebca6b); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h ^= h >>> 13; return (h >>> 0) / 4294967296; };

/** Metres that stay clear round a vat: it has its own light. */
const CLEAR = 3.4;
/** From one bay to the next. */
const BAY = { x: 7.4, z: 5.6 } as const;

/**
 * Where the sun reaches the floor: rows of tall windows, two or three lights beside each other, and here and there a hole in the vault with splinters
 * of light round it. Every hall has its bays; which of them is what goes by the seed. A patch lies along the light, with its point away from it.
 */
export function morningWindows(d: DungeonData): SkyHole[] {
  if (d.seed === 0 || d.job || d.notice) return [];
  const out: SkyHole[] = [], grain = grainOf(EAST, new Vector2()), along = Math.atan2(grain.x, grain.y), P = d.pieces, hot: number[] = []; // shader-ok: fixed
  for (let i = 0; i < P.count; i++) if (d.pieceNames[P.piece[i]!] === 'vat') hot.push(P.x[i]!, P.z[i]!);
  const free = (x: number, z: number, long: number) => { for (let i = 0; i < hot.length; i += 2) if (Math.abs(x - hot[i]!) < long / 2 + CLEAR * 0.7 && Math.abs(z - hot[i + 1]!) < CLEAR) return false; return true; };
  for (const r of d.rooms) {
    if (r.place === 'house' || r.w * r.d < 60) continue;
    const rnd = (k: number) => dice(r.id * 57 + k * 13 + 1, d.seed);
    // Where the last fight is, less of it lies on the floor: what warns of a blow has to be seen first.
    const keep = r.place === 'keeping';
    let k = 0, row = 0;
    for (let x = r.x + 5.2; x < r.x + r.w - 1.5; x += BAY.x, row++) for (let z = r.z + 2.0 + (row % 2) * BAY.z * 0.5; z < r.z + r.d - 1.2; z += BAY.z, k += 9) {
      const px = x + (rnd(k) - 0.5) * 1.6, pz = z + (rnd(k + 1) - 0.5) * 1.0, long = 5.0 + rnd(k + 2) * 1.8;
      if (rnd(k + 3) < (keep ? 0.42 : 0.22) || !free(px, pz, long)) continue;
      const strong = (0.82 + rnd(k + 4) * 0.38) * (keep ? 0.75 : 1);
      if (rnd(k + 5) < 0.66) {
        const lights = rnd(k + 6) < 0.6 ? 3 : 2, wide = 0.58 + rnd(k + 7) * 0.2, gap = 0.62 + rnd(k + 8) * 0.25;
        for (let i = 0; i < lights; i++) { const off = (i - (lights - 1) / 2) * (wide + gap), tall = lights === 3 && i === 1 ? 1.18 : 1; out.push({ x: px + (tall - 1) * long * 0.4 - grain.y * off, z: pz + grain.x * -off, w: wide, d: long * tall, rot: along, shape: 5, strength: strong }); }
      } else {
        // The vault has come down here: one broad hole with a torn edge, and chinks beside it.
        for (let i = 0; i < 4; i++) out.push({ x: px + (rnd(k + 10 + i) - 0.5) * 1.9, z: pz + (rnd(k + 20 + i) - 0.5) * 1.1, w: 0.7 + rnd(k + 30 + i) * 0.9, d: 1.6 + rnd(k + 40 + i) * 2.0, rot: along + (rnd(k + 50 + i) - 0.5) * 1.1, shape: 0, strength: strong });
        for (let i = 0; i < 3; i++) out.push({ x: px + (rnd(k + 60 + i) - 0.5) * 5.6, z: pz + (rnd(k + 70 + i) - 0.5) * 3.4, w: 0.16 + rnd(k + 80 + i) * 0.16, d: 0.5 + rnd(k + 90 + i) * 0.8, rot: along + (rnd(k + 95 + i) - 0.5) * 0.7, shape: 0, strength: strong * 0.9 });
      }
    }
  }
  return out;
}

/**
 * Where the moon comes in: the plan's holes, but what is a square or a window there is a few long chinks between the ribs of a vault here, turned the way one looks. And the
 * halls with too few of them get some more: broken vaults everywhere, and in the belfry the louvres, five narrow lights beside each other.
 */
export function moonHoles(holes: readonly SkyHole[], moon: Vector3, d: DungeonData): SkyHole[] {
  const grain = grainOf(moon, new Vector2()), along = Math.atan2(grain.x, grain.y), out: SkyHole[] = [], common = d.seed !== 0 && !d.job && !d.notice;
  const chinks = (x: number, z: number, long: number, strength: number, n: number, bar: boolean) => {
    const rnd = (k: number) => dice(n * 31 + k, d.seed);
    for (let i = 0; i < 3; i++) { const off = (i - 1) * (0.92 + rnd(i) * 0.35), slip = (rnd(i + 5) - 0.5) * 1.4; out.push({ x: x + grain.x * slip - grain.y * off, z: z + grain.y * slip + grain.x * off, w: [0.34, 0.62, 0.24][(i + n) % 3]! * (0.85 + rnd(i + 9) * 0.3), d: long * (0.72 + rnd(i + 14) * 0.4), rot: along + (rnd(i + 20) - 0.5) * 0.10, shape: i === 1 && bar ? 5 : 0, strength }); }
  };
  holes.forEach((h, n) => {
    const r = d.rooms.find((q) => h.x >= q.x && h.z >= q.z && h.x < q.x + q.w && h.z < q.z + q.d);
    if (!r || (r.place !== 'pouring' && (!common || r.place === 'house')) || h.shape > 1) { out.push(h.shape === 3 && r?.place === 'well' ? { ...h, strength: h.strength * 0.62 } : h); return; }
    chinks(h.x, h.z, Math.max(h.w, h.d) * (r.place === 'pouring' ? h.d / Math.max(h.w, h.d) : 0.8), h.strength * (r.place === 'pouring' ? 1.5 : 1.35), n, h.shape === 1);
  });
  if (!common) return out;
  for (const r of d.rooms) {
    if (r.place === 'house' || r.place === 'pouring' || r.w * r.d < 60) continue;
    const rnd = (k: number) => dice(r.id * 71 + k * 17 + 5, d.seed), keep = r.place === 'keeping'; let k = 0;
    for (let x = r.x + 3.4 + rnd(1) * 2; x < r.x + r.w - 2; x += 7.6) for (let z = r.z + 2.6 + rnd(2) * 1.6 + (k % 2) * 2.6; z < r.z + r.d - 1.6; z += 7.2) {
      k++; const px = x + (rnd(k + 10) - 0.5) * 1.8, pz = z + (rnd(k + 40) - 0.5) * 1.6;
      // Nothing where there is one already, and round the last fight only along the walls.
      if (rnd(k + 70) < 0.30 || holes.some((h) => Math.hypot(h.x - px, h.z - pz) < 4.4) || (keep && Math.hypot(px - r.x - r.w / 2, pz - r.z - r.d / 2) < 10.5)) continue;
      if (r.place === 'belfry') for (let i = -2; i <= 2; i++) out.push({ x: px - grain.y * i * 0.46, z: pz + grain.x * i * 0.46, w: 0.20, d: 3.4 - Math.abs(i) * 0.3, rot: along, shape: 5, strength: 0.95 });
      else chinks(px, pz, 2.6 + rnd(k + 100) * 1.6, 0.46 + rnd(k + 130) * 0.28, k + r.id * 9, rnd(k + 160) < 0.4);
    }
  }
  return out;
}

/** A place on the floor that is lit from above and lights what stands round it: where, how far across, and how much of the light it has. */
export interface Pool { x: number; z: number; size: number; share: number }
/** Holes that lie close together give one pool. */
export function pools(holes: readonly SkyHole[]): Pool[] {
  const out: Pool[] = [];
  for (const h of holes) {
    const much = h.w * h.d * h.strength * (h.shape === 3 ? 0.5 : h.shape === 4 ? 0.4 : 0.85), near = out.find((p) => Math.hypot(p.x - h.x, p.z - h.z) < 2.4);
    if (near) { const k = much / (near.share + much); near.x += (h.x - near.x) * k; near.z += (h.z - near.z) * k; near.share += much; near.size = Math.max(near.size, Math.hypot(h.w, h.d)); } // shader-ok: both above zero
    else if (much > 0.25) out.push({ x: h.x, z: h.z, size: Math.hypot(h.w, h.d), share: much });
  }
  return out;
}
