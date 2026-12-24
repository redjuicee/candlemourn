import { JobId } from '../game/data/jobs.ts';
import { AreaId } from '../game/ids.ts';
import { clamp, smooth } from '../core/math.ts';
import type { DungeonData } from '../world/types.ts';

/**
 * What the ground of a job in a field has been through, on top of what `soil` found out (ground.ts): three bytes a metre, trodden, green, pale. The Toll House stands where
 * three roads meet; the Top Orchard and the green in Sallow are grass, and nobody ever ploughed them.
 */
export function jobSoil(d: DungeonData, out: Uint8Array) {
  const { w, h, roomOf } = d, job = d.job; if (!job || d.area !== AreaId.Field) return;
  if (d.road) {
    // The road began somewhere: on it goes behind her, out under the hedge, or its two ruts would meet where she sets out.
    const a = d.start, b = d.road.rooms[0]!, l = Math.hypot(b.x - a.x, b.z - a.z) || 1, ux = (a.x - b.x) / l, uz = (a.z - b.z) / l;
    for (let u = 0; u < 14; u++) for (let v = -2; v <= 2; v++) { const x = Math.floor(a.x + ux * u - uz * v), z = Math.floor(a.z + uz * u + ux * v); if (x >= 0 && z >= 0 && x < w && z < h) { const o = (z * w + x) * 3; out[o] = Math.max(out[o]!, v ? 255 * (1 - smooth(0.7, 2.3, Math.abs(v))) : 255); } }
    return;
  }
  const wave = (x: number, z: number) => Math.sin(x * 0.53 + Math.sin(z * 0.29 + d.seed) * 2.1) * Math.sin(z * 0.47 + Math.sin(x * 0.23) * 2.3), M = job.marks, grass = job.id !== JobId.Toll;
  /** Where carts come from: the roads, to the middle and out at the other side. */
  const roads = job.id === JobId.Orchard ? [d.start] : job.id === JobId.Wake ? M.slice(1, 5) : M.slice(0, 4), stop = job.id === JobId.Wake ? 2.6 : 0;
  for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) {
    const o = (z * w + x) * 3, px = x + 0.5, pz = z + 0.5; let trod = grass ? 0 : out[o]! / 255 * 0.6;
    for (const r of roads) {
      const ax = r.x - job.x, az = r.z - job.z, l2 = ax * ax + az * az || 1, t = clamp(((px - job.x) * ax + (pz - job.z) * az) / l2, stop / Math.sqrt(l2), 1.6), l = Math.sqrt(l2), bend = Math.sin(t * l * 0.34 + r.x * 1.7 + d.seed) * 0.85 * smooth(1.5, 5, t * l), off = Math.hypot(px - job.x - ax * t + az / l * bend, pz - job.z - az * t - ax / l * bend);
      trod = Math.max(trod, off <= 0.75 ? 1 : 0.92 * (1 - smooth(0.7, 2.5, off)));
    }
    // Round the bier, round the cart: whoever sits up walks up and down.
    if (grass) { const q = Math.hypot(px - job.x, pz - job.z); trod = Math.max(trod, (job.id === JobId.Wake ? 0.80 : 0.62) * (1 - smooth(job.id === JobId.Wake ? 3.0 : 2.0, job.id === JobId.Wake ? 5.2 : 3.8, q + wave(px, pz) * 0.7))); }
    if (job.id === JobId.Orchard) for (let i = 1; i < M.length; i++) { const m = M[i]!; trod = Math.max(trod, 0.42 * (1 - smooth(0.8, 2.0, Math.hypot(px - m.x + 0.4, pz - m.z + 0.4)))); }
    out[o] = trod * 255;
    if (grass) out[o + 1] = clamp((roomOf[z * w + x] ? 0.80 : 0.92) + wave(px, pz) * 0.16 - trod * 0.55, 0, 1) * 255;
    out[o + 2] = clamp(grass ? 0.35 + wave(px * 0.6, pz * 0.6) * 0.3 : 0.5 + Math.sin(Math.floor((px + d.seed) / 6) * 12.9) * 0.4, 0, 1) * 255;
  }
}
