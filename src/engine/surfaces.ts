import { CompressedArrayTexture, DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, SRGBColorSpace, NoColorSpace, UnsignedByteType, type Texture, type WebGPURenderer } from 'three/webgpu';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { ForPlayer, arrive } from './arrive.ts';
import { Rng, clamp, smooth } from '../core/math.ts';

/** The dungeon's texture arrays: layer order as in docs/ART.md. */
export interface Surfaces { albedo: Texture; normal: Texture; orm: Texture; generated: boolean }

/** What a place has in layers of its own, behind the eight that all of them share, by AreaId. */
const OWN: readonly (string | null)[] = [null, 'weir_', 'field_'];

export async function loadSurfaces(renderer: WebGPURenderer, anisotropy: number, area: number): Promise<Surfaces> {
  const ktx = new KTX2Loader().setTranscoderPath('./basis/').detectSupport(renderer as never);
  const read = async (n: string) => {
    const buf = await arrive(`./assets/tex/${n}.ktx2`);
    if (!buf || new Uint8Array(buf, 0, 4)[1] !== 0x4b) throw new Error('missing');
    return new Promise<Texture>((ok, bad) => (ktx as unknown as { parse(b: ArrayBuffer, ok: (t: Texture) => void, bad: (e: unknown) => void): void }).parse(buf, ok, bad));
  };
  try {
    const own = OWN[area] ?? null;
    const [albedo, normal, orm] = await Promise.all(['albedo', 'normal', 'orm'].map(async (n) => {
      if (!own) return read(n);
      const [all, more] = await Promise.all([read(n), read(own + n)]);
      return behind(all!, more!);
    }));
    for (const t of [albedo!, normal!, orm!]) { t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = anisotropy; t.needsUpdate = true; }
    albedo!.colorSpace = SRGBColorSpace; normal!.colorSpace = orm!.colorSpace = NoColorSpace;
    return { albedo: albedo!, normal: normal!, orm: orm!, generated: false };
  } catch (e) {
    if (e instanceof ForPlayer) throw e;
    return { ...generate(anisotropy), generated: true };
  } finally { ktx.dispose(); }
}

/** One array out of two of the same size and format: the layers of the second come after those of the first. */
function behind(a: Texture, b: Texture): Texture {
  const A = a as CompressedArrayTexture, B = b as CompressedArrayTexture, levels = Math.min(A.mipmaps!.length, B.mipmaps!.length);
  if (A.format !== B.format || A.image.width !== B.image.width) throw new Error('textures of two kinds');
  const mips = [];
  for (let i = 0; i < levels; i++) {
    const p = A.mipmaps![i]!, q = B.mipmaps![i]!, data = new Uint8Array(p.data.byteLength + q.data.byteLength), bytes = (m: { data: ArrayBufferView }) => new Uint8Array(m.data.buffer, m.data.byteOffset, m.data.byteLength);
    data.set(bytes(p)); data.set(bytes(q), p.data.byteLength);
    mips.push({ data, width: p.width, height: p.height });
  }
  const t = new CompressedArrayTexture(mips as never, A.image.width, A.image.height, (A.image as { depth: number }).depth + (B.image as { depth: number }).depth, A.format as never, A.type);
  t.minFilter = A.minFilter; t.magFilter = A.magFilter; t.generateMipmaps = false;
  a.dispose(); b.dispose();
  return t;
}

/** Tileable value noise. */
function noiseField(n: number, cells: number, seed: number, octaves: number, stretchY = 1): Float32Array {
  const out = new Float32Array(n * n);
  let amp = 0.5, total = 0;
  for (let o = 0; o < octaves; o++) {
    const cx = cells << o, cy = Math.max(1, Math.round((cells << o) / stretchY)), rng = new Rng(seed + o * 101), g = new Float32Array(cx * cy).map(() => rng.next());
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const fx = (x / n) * cx, fy = (y / n) * cy, x0 = fx | 0, y0 = fy | 0, tx = smooth(0, 1, fx - x0), ty = smooth(0, 1, fy - y0), x1 = (x0 + 1) % cx, y1 = (y0 + 1) % cy;
      const a = g[y0 * cx + x0]!, b = g[y0 * cx + x1]!, c = g[y1 * cx + x0]!, d = g[y1 * cx + x1]!;
      out[y * n + x] = out[y * n + x]! + amp * (a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty);
    }
    total += amp; amp *= 0.5;
  }
  return out.map((v) => v / total);
}

/** Stand-in stone, iron, wood and wax, generated at load when the KTX2 files are missing. */
function generate(anisotropy: number): Omit<Surfaces, 'generated'> {
  const n = 256, L = 12, A = new Uint8Array(n * n * 4 * L), NM = new Uint8Array(n * n * 4 * L), O = new Uint8Array(n * n * 4 * L);
  const base: [number, number, number, number, number, number][] = [ // r g b (sRGB), roughness, metal, bump
    [92, 88, 86, 0.62, 0, 3], [84, 80, 80, 0.86, 0, 4], [104, 99, 94, 0.7, 0, 1.4], [72, 68, 66, 0.95, 0, 6], [176, 156, 122, 0.42, 0, 2], [58, 58, 62, 0.5, 1, 1.4], [74, 54, 38, 0.8, 0, 2.4], [150, 138, 116, 0.85, 0, 1.4],
    [62, 56, 46, 0.5, 0, 2.4], [30, 28, 28, 0.35, 0, 1.6], [66, 78, 56, 0.8, 0, 5], [52, 48, 38, 0.4, 0, 4]];
  for (let l = 0; l < L; l++) {
    const big = noiseField(n, 4, 11 + l * 7, 5, l === 4 ? 0.35 : l === 6 ? 0.12 : 1), fine = noiseField(n, 32, 500 + l, 3), [r, g, b, rough, metal, bump] = base[l]!, h = new Float32Array(n * n), id = new Float32Array(n * n).fill(0.5), gap = new Float32Array(n * n);
    const rng = new Rng(77 + l), stones = new Float32Array(64).map(() => rng.next());
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = y * n + x;
      let e = 1;
      if (l === 0 || l === 1) {
        const rows = l === 0 ? 3 : 5, cols = l === 0 ? 3 : 3, fy = (y / n) * rows, ry = fy | 0, fx = ((x / n) * cols + (ry % 2) * 0.5 + stones[ry]! * 0.4) % cols, rx = fx | 0;
        const dx = Math.min(fx - rx, 1 - fx + rx) / cols, dy = Math.min(fy - ry, 1 - fy + ry) / rows, d = Math.min(dx, dy) * 2 + (fine[i]! - 0.5) * 0.012;
        e = smooth(0.006, 0.03, d); id[i] = stones[(ry * 7 + rx * 13) % 64]!;
      }
      gap[i] = e;
      h[i] = e * (0.6 + id[i]! * 0.12) + (big[i]! - 0.5) * (l === 3 ? 0.9 : 0.35) * e + (fine[i]! - 0.5) * 0.1;
    }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = y * n + x, o = (l * n * n + i) * 4, hx = h[y * n + ((x + 1) % n)]! - h[y * n + ((x + n - 1) % n)]!, hy = h[((y + 1) % n) * n + x]! - h[((y + n - 1) % n) * n + x]!;
      const nx = -hx * bump, ny = hy * bump, k = 1 / Math.hypot(nx, ny, 1);
      NM[o] = (nx * k * 0.5 + 0.5) * 255; NM[o + 1] = (ny * k * 0.5 + 0.5) * 255; NM[o + 2] = (k * 0.5 + 0.5) * 255; NM[o + 3] = 255;
      const s = (0.68 + big[i]! * 0.5 + (id[i]! - 0.5) * 0.28 + (fine[i]! - 0.5) * 0.2) * (0.4 + 0.6 * gap[i]!);
      A[o] = clamp(r * s, 0, 255); A[o + 1] = clamp(g * s, 0, 255); A[o + 2] = clamp(b * s * (0.97 + id[i]! * 0.05), 0, 255); A[o + 3] = 255;
      O[o] = (0.35 + 0.65 * gap[i]!) * 255; O[o + 1] = clamp(rough + (big[i]! - 0.5) * 0.55 + (1 - gap[i]!) * 0.3, 0.12, 1) * 255; O[o + 2] = metal * 255; O[o + 3] = 255;
    }
  }
  const make = (d: Uint8Array<ArrayBuffer>, srgb: boolean) => {
    const t = new DataArrayTexture(d, n, n, L);
    t.format = RGBAFormat; t.type = UnsignedByteType; t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = anisotropy; t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace; t.needsUpdate = true;
    return t;
  };
  return { albedo: make(A, true), normal: make(NM, false), orm: make(O, false) };
}
