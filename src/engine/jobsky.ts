import { Vector2, Vector3 } from 'three/webgpu';
import { JobId } from '../game/data/jobs.ts';
import { AreaId, type AreaId as Area } from '../game/ids.ts';
import { HallRoom } from '../world/hallnet.ts';
import type { DungeonData, SkyHole } from '../world/types.ts';
import { grainOf } from './dawn.ts';
import type { OwnSky } from './sky.ts';

/**
 * Where the light of the small jobs comes from, each its own: the moon over the lip of the quarry, the last of a blue evening through the windows of the whole abbey, a
 * torn sky over the Long Way Home. In the fields it is the low light of the Long Field with its lanes (sunrays.ts), only that it is the moon that stands there; how high,
 * is `jobMoon`. The Sea Gate has the river's own (river.ts). Colours and air are in mood.ts, by job.
 */
export const JOB_AIR = { air: 0.018, low: 0.30, top: 9 } as const;
const dice = (a: number, b: number) => { let h = Math.imul(a ^ 0x5bd1e995, 0x27d4eb2d) ^ Math.imul(b + 0x165667b1, 0x85ebca6b); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
const unit = (x: number, y: number, z: number) => new Vector3(x, y, z).normalize(); // shader-ok: fixed numbers, called with these alone
const OVER_THE_LIP = unit(-0.74, 0.90, -0.16), DUSK = unit(-0.78, 0.66, -0.20), HIGH = unit(-0.66, 1, -0.12);
const MOONS: Readonly<Record<number, Vector3>> = { [JobId.Toll]: unit(-0.80, 0.62, 0.20), [JobId.Orchard]: unit(-0.76, 0.74, 0.18), [JobId.Wake]: unit(-0.74, 0.80, 0.16), [JobId.Home]: unit(-0.78, 0.68, 0.20) };
export const jobMoon = (job: number): Vector3 | null => MOONS[job] ?? null;

/** Along the light: what lies that way on the floor plan stays a beam of its own for whoever looks (dawn.ts). */
const along = (L: Vector3) => { const g = grainOf(L, new Vector2()); return { g, rot: Math.atan2(g.x, g.y) }; };

/** The quarry is a hole with a crooked lip: the moon gets over it in one broad fall, cut by the beams of the cranes, and in splinters beside it. */
function overTheLip(d: DungeonData): SkyHole[] {
  const m = d.job; if (!m) return []; const { g, rot } = along(OVER_THE_LIP), out: SkyHole[] = [], rnd = (k: number) => dice(k, d.seed);
  // Beside one another across the light: five strips of it with the shadow of a beam between each two, and none as long as the next.
  const put = (u: number, v: number, w: number, long: number, strength: number, turn = 0) => out.push({ x: m.x + g.x * v - g.y * u, z: m.z + g.y * v + g.x * u, w, d: long, rot: rot + turn, shape: 0, strength });
  let u = -5.2; for (let i = 0; i < 5; i++) { const w = [0.5, 1.5, 0.85, 1.9, 0.4][i]! * (0.85 + rnd(i) * 0.3); put(u + w / 2, (rnd(i + 9) - 0.5) * 3.4 - 0.6, w, 6.5 + rnd(i + 20) * 4, 0.78 + rnd(i + 30) * 0.16, (rnd(i + 40) - 0.5) * 0.05); u += w + 0.45 + rnd(i + 50) * 0.9; }
  for (let i = 0; i < 9; i++) { const a = rnd(i + 60) * 6.283, r = 8.2 + rnd(i + 70) * 3.4; put(Math.cos(a) * r, Math.sin(a) * r, 0.2 + rnd(i + 80) * 0.45, 1.2 + rnd(i + 90) * 2.4, 0.8, (rnd(i + 100) - 0.5) * 0.4); }
  return out;
}

/** Tall windows down the one side of every hall, two lights each, with the last blue of the day in them; over the porch only the sky; and in the morning all of it. */
function windows(d: DungeonData, plan: readonly SkyHole[]): SkyHole[] {
  const N = d.notice; if (!N) return []; const { g, rot } = along(DUSK), porch = N.rooms[HallRoom.Porch]!, road = N.rooms[HallRoom.Road]!, inside = (h: SkyHole, r: typeof porch, m: number) => Math.abs(h.x - r.x) < r.w / 2 + m && Math.abs(h.z - r.z) < r.d / 2 + m;
  const out = plan.filter((h) => inside(h, porch, 3) || inside(h, road, 12)).map((h) => (inside(h, porch, 3) ? h : { ...h, strength: h.strength * 0.45 }));
  // In the morning the sun is just over the hill and comes along the road between trees nobody sees.
  { const longX = road.w >= road.d, long = (longX ? road.w : road.d) + 8, wide = longX ? road.d : road.w; for (let u = 0, k = 0; u < long; k++) { const w = 0.5 + dice(k, d.seed) * 1.9, c = u + w / 2; u += w + 0.8 + dice(k + 40, d.seed) * 2.2; const q = c - long / 2, v = (dice(k + 80, d.seed) - 0.5) * wide * 0.5; out.push({ x: road.x + (longX ? q : v), z: road.z + (longX ? v : q), w, d: 9 + dice(k + 120, d.seed) * 9, rot, shape: 0, strength: 0.85 }); } }
  N.rooms.forEach((r, i) => {
    if (i === HallRoom.Porch || i === HallRoom.Road) return; const longX = r.w >= r.d, long = longX ? r.w : r.d, wide = longX ? r.d : r.w, rnd = (k: number) => dice(i * 97 + k, d.seed), bay = i === HallRoom.Pouring || i === HallRoom.Names ? 6.2 : 5.4;
    for (let u = bay * 0.55, k = 0; u < long - 1.5; u += bay, k++) for (const side of i === HallRoom.Ninth ? [0.42] : [0.24, 0.74]) {
      const q = side + (rnd(k * 3 + side * 10) - 0.5) * 0.05, x = r.x - r.w / 2 + (longX ? u : q * wide), z = r.z - r.d / 2 + (longX ? q * wide : u);
      if (side > 0.5 && k % 2) continue;
      for (const s of [-1, 1]) out.push({ x: x - g.y * s * 0.52, z: z + g.x * s * 0.52, w: 0.72, d: 4.4, rot, shape: 5, strength: 0.95 });
      out.push({ x: x - g.x * 2.9, z: z - g.y * 2.9, w: 0.7, d: 0.7, rot, shape: 2, strength: 0.8 });
    }
  });
  return out;
}

/** Over the long road the cloud has torn: long rents beside each other, and round them a place that is only paler. */
function torn(d: DungeonData): SkyHole[] {
  const { g, rot } = along(HIGH), out: SkyHole[] = [];
  for (const r of d.rooms) {
    const rnd = (k: number) => dice(r.id * 57 + k * 13 + 1, d.seed); let k = 0;
    for (let v = 2; v < r.d; v += 7.8) for (let u = 2 + (k % 2) * 3; u < r.w; u += 8.8) {
      k += 11; if (rnd(k + 2) < 0.26) continue; const x = r.x + u + (rnd(k) - 0.5) * 3, z = r.z + v + (rnd(k + 1) - 0.5) * 3, strong = 0.66 + rnd(k + 3) * 0.4;
      out.push({ x, z, w: 6 + rnd(k + 4) * 3, d: 9 + rnd(k + 5) * 4, rot, shape: 4, strength: strong * 0.42 });
      for (let i = 0; i < 3; i++) { const off = (i - 1) * (1.2 + rnd(k + 6 + i) * 0.7), slip = (rnd(k + 20 + i) - 0.5) * 3.4; out.push({ x: x - g.y * off + g.x * slip, z: z + g.x * off + g.y * slip, w: 0.35 + rnd(k + 30 + i) * 0.9, d: 3.5 + rnd(k + 40 + i) * 4, rot, shape: 0, strength: strong }); }
    }
  }
  return out;
}

const none = (): SkyHole[] => [], QUARRY: OwnSky = { first: OVER_THE_LIP, second: OVER_THE_LIP, early: overTheLip, late: none }, EVENING: OwnSky = { first: DUSK, second: DUSK, early: windows, late: none }, ROAD: OwnSky = { first: HIGH, second: HIGH, early: torn, late: none };
/** The sky of a job that comes in through holes, or null where the place's own will do. */
export function jobSky(job: number, area: Area): OwnSky | null {
  if (job === JobId.Quarry) return QUARRY; if (job === JobId.Notice) return EVENING;
  return job === JobId.Home && (area === AreaId.Abbey || area === AreaId.School) ? ROAD : null;
}
