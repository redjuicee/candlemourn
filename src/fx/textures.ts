import { DataTexture, ClampToEdgeWrapping, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, UnsignedByteType } from 'three/webgpu';

/**
 * The only two textures the effects use, both computed here at load, so nothing is downloaded.
 * noise: tiles. r soft cloud, g fine cloud, b cell edges (1 on a crack), a ridges.
 * puffs: four different billows of fire or smoke, one per channel, each fading out before its border.
 */
const N = 256;

function lattice(seed: number, period: number) {
  const g = new Float32Array(period * period * 2);
  let s = seed >>> 0;
  for (let i = 0; i < period * period; i++) {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0;
    const a = (s / 4294967296) * Math.PI * 2;
    g[i * 2] = Math.cos(a); g[i * 2 + 1] = Math.sin(a);
  }
  return g;
}

/** Gradient noise that repeats every `period` cells, about -0.7..0.7. x and y from 0 to under `period`. */
function perlin(g: Float32Array, period: number, x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const x1 = xi + 1 === period ? 0 : xi + 1, y0 = yi * period, y1 = yi + 1 === period ? 0 : y0 + period, a = (y0 + xi) * 2, b = (y0 + x1) * 2, c = (y1 + xi) * 2, d = (y1 + x1) * 2;
  const p = g[a]! * fx + g[a + 1]! * fy, q = g[b]! * (fx - 1) + g[b + 1]! * fy, r = g[c]! * fx + g[c + 1]! * (fy - 1), t = g[d]! * (fx - 1) + g[d + 1]! * (fy - 1);
  const top = p + (q - p) * u, bottom = r + (t - r) * u;
  return top + (bottom - top) * v;
}

class Fbm {
  private readonly grids: Float32Array[] = [];
  private readonly base: number;
  constructor(seed: number, base: number, octaves: number) { this.base = base; for (let o = 0; o < octaves; o++) this.grids.push(lattice(seed + o * 101, base << o)); }
  /** x, y in 0..1 across the tile. mode 0 smooth, 1 billow (|n|), 2 ridge (1 - |n|). */
  at(x: number, y: number, mode: 0 | 1 | 2) {
    let sum = 0, amp = 0.5, norm = 0;
    for (let o = 0; o < this.grids.length; o++) {
      const p = this.base << o, n = perlin(this.grids[o]!, p, x * p, y * p) * 1.5;
      sum += amp * (mode === 0 ? n * 0.5 + 0.5 : mode === 1 ? Math.min(1, Math.abs(n) * 1.6) : 1 - Math.min(1, Math.abs(n) * 1.8));
      norm += amp; amp *= 0.5;
    }
    return sum / norm;
  }
}

const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));

let noise: DataTexture | null = null;
/** The one small picture of noise: everybody who asks has the same. */
export function makeNoise(): DataTexture { return noise ??= drawNoise(); }
function drawNoise(): DataTexture {
  const data = new Uint8Array(N * N * 4);
  const soft = new Fbm(11, 4, 5), fine = new Fbm(23, 12, 4), ridge = new Fbm(37, 5, 4);
  const cells = 7, px = new Float32Array(cells * cells), py = new Float32Array(cells * cells);
  let s = 91;
  for (let i = 0; i < cells * cells; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; px[i] = s / 4294967296; s = (Math.imul(s, 1664525) + 1013904223) >>> 0; py[i] = s / 4294967296; }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, o = (y * N + x) * 4;
    const cloud = soft.at(u, v, 0), small = fine.at(u, v, 0), cu = u * cells + (cloud - 0.5) * 2.6, cv = v * cells + (small - 0.5) * 1.3;
    let d1 = 9, d2 = 9;
    const ci = Math.floor(cu), cj = Math.floor(cv);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const k = (((cj + j) % cells + cells) % cells) * cells + (((ci + i) % cells + cells) % cells);
      const dx = ci + i + px[k]! - cu, dy = cj + j + py[k]! - cv, d = Math.sqrt(dx * dx + dy * dy);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
    data[o] = byte((cloud - 0.5) * 1.7 + 0.5);
    data[o + 1] = byte((small - 0.5) * 1.7 + 0.5);
    // Cracks that stop and start: whole cells joined up would look like a drawn net.
    const open = Math.max(0, Math.min(1, (soft.at((u + 0.43) % 1, (v + 0.71) % 1, 0) - 0.43) * 7));
    data[o + 2] = byte((1 - Math.min(1, (d2 - d1) * 4.2)) * (0.25 + 0.75 * open));
    data[o + 3] = byte(ridge.at(u, v, 2));
  }
  const t = new DataTexture(data, N, N, RGBAFormat, UnsignedByteType);
  t.wrapS = t.wrapT = RepeatWrapping;
  return finish(t);
}

export function makePuffs(): DataTexture {
  const data = new Uint8Array(N * N * 4);
  for (let c = 0; c < 4; c++) {
    const body = new Fbm(200 + c * 17, 3, 5), edge = new Fbm(300 + c * 29, 4, 4);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = (x + 0.5) / N, v = (y + 0.5) / N, dx = u * 2 - 1, dy = v * 2 - 1;
      const rim = 1 - Math.sqrt(dx * dx + dy * dy);
      if (rim <= 0) continue; // nothing in the corners
      const w = edge.at(u, v, 0) - 0.5, w2 = edge.at((u + 0.37) % 1, (v + 0.61) % 1, 0) - 0.5;
      const ex = dx + w * 0.75, ey = dy + w2 * 0.75, fall = 1 - (ex * ex + ey * ey) * 1.5;
      if (fall <= 0) continue;
      const billow = 1 - body.at((u + w * 0.12 + 1) % 1, (v + w2 * 0.12 + 1) % 1, 1);
      data[(y * N + x) * 4 + c] = byte(fall * (0.35 + 0.85 * billow * billow) * Math.min(1, rim * 5));
    }
  }
  const t = new DataTexture(data, N, N, RGBAFormat, UnsignedByteType);
  t.wrapS = t.wrapT = ClampToEdgeWrapping;
  return finish(t);
}

function finish(t: DataTexture) {
  t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
