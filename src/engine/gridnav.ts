import type { DungeonData, Nav } from '../world/types.ts';

/** Navigation without a worker, for the built-in arena: straight lines and the blocked grid only. */
export function gridNav(d: DungeonData): Nav {
  let gx = d.start.x, gz = d.start.z;
  const paths = Array.from({ length: 8 }, () => ({ version: 0, count: 0, points: new Float32Array(256) }));
  const hit = (x: number, z: number) => x < 0 || z < 0 || x >= d.w || z >= d.h || d.blocked[Math.floor(z) * d.w + Math.floor(x)] !== 0;
  const pillar = (x: number, z: number, r: number) => { for (let i = 0; i < d.pillars.length; i += 3) { const dx = d.pillars[i]! - x, dz = d.pillars[i + 1]! - z, k = d.pillars[i + 2]! + r; if (dx * dx + dz * dz < k * k) return true; } return false; };
  const free = (x: number, z: number, r: number) => !hit(x - r, z - r) && !hit(x + r, z - r) && !hit(x - r, z + r) && !hit(x + r, z + r) && !pillar(x, z, r);
  // The benchmark's fight asks this dozens of times a frame, so the numbers go through an array and nothing is handed on: no fraction becomes a heap object.
  const ask = new Float32Array(5);
  const line = (x0: number, z0: number, x1: number, z1: number, r: number) => { ask[0] = x0; ask[1] = z0; ask[2] = x1; ask[3] = z1; ask[4] = r; return walk(); };
  const walk = () => {
    const x0 = ask[0]!, z0 = ask[1]!, dx = ask[2]! - x0, dz = ask[3]! - z0, r = ask[4]!, n = Math.ceil(Math.sqrt(dx * dx + dz * dz) / 0.3), { w, h, blocked, pillars } = d;
    for (let i = 1; i <= n; i++) {
      const x = x0 + (dx * i) / n, z = z0 + (dz * i) / n;
      if (x - r < 0 || z - r < 0 || x + r >= w || z + r >= h) return false;
      const a = Math.floor(x - r), b = Math.floor(x + r), t = Math.floor(z - r) * w, u = Math.floor(z + r) * w;
      if (blocked[t + a] || blocked[t + b] || blocked[u + a] || blocked[u + b]) return false;
      for (let p = 0; p < pillars.length; p += 3) { const px = pillars[p]! - x, pz = pillars[p + 1]! - z, k = pillars[p + 2]! + r; if (px * px + pz * pz < k * k) return false; }
    }
    return true;
  };
  return {
    free, lineClear: line, sight: (a, b, c, e) => line(a, b, c, e, 0.05), spies: (a, b, c, e) => line(a, b, c, e, 0.05),
    requestPath(slot, _x, _z, x1, z1) { const p = paths[slot]!; p.points[0] = x1; p.points[1] = z1; p.count = 1; p.version++; },
    path: (slot) => paths[slot]!, setGoal(x, z) { gx = x; gz = z; },
    flow(x, z, out) { const dx = gx - x, dz = gz - z, l = Math.sqrt(dx * dx + dz * dz); out[0] = l > 1e-4 ? dx / l : 0; out[1] = l > 1e-4 ? dz / l : 0; return l; },
    nearestFree(x, z, r, out) { for (let k = 0; k < 60; k++) { const a = k * 2.4, s = k * 0.12, px = x + Math.cos(a) * s, pz = z + Math.sin(a) * s; if (free(px, pz, r)) { out[0] = px; out[1] = pz; return true; } } return false; },
    resolve(x, z, _r, out) { out[0] = x; out[1] = z; return false; },
    setGate(i, open) { const g = d.gates[i]; if (g) for (const c of g.cells) { d.blocked[c] = open ? 0 : 1; d.opaque[c] = 0; } },
  };
}
