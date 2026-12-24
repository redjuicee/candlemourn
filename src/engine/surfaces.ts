import { CompressedArrayTexture, DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, SRGBColorSpace, NoColorSpace, UnsignedByteType, type Texture, type WebGPURenderer } from 'three/webgpu';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { ForPlayer, arrive } from './arrive.ts';
import { ownTextures } from './files.ts';
import { uniform } from './tsl.ts';
import { Rng, clamp, smooth } from '../core/math.ts';

/**
 * The dungeon's texture arrays: layer order as in docs/ART.md. The normals and the roughness begin without their finest level, two
 * thirds of all their bytes (4 MB in the abbey). At 1920x1080, from where the camera stands by itself, no pixel is small enough to read it. So it
 * is fetched only when a picture could show it: more pixels, or somebody who comes nearer (`seenFrom`). Until then `soft` keeps every reading on the
 * levels that are there: nothing at all as long as they are enough.
 */
export interface Surfaces {
  albedo: Texture; normal: Texture; orm: Texture; generated: boolean; soft: { value: number };
  /** Brings the finest level, once. */ sharpen: () => Promise<void>;
  /** Told how many pixels of the picture lie on a metre of the nearest stone; answers whether the finest level would show. */ seenFrom: (pixels: number) => boolean;
}
/** Texels to a metre of the finest level: 512 on two metres (tools/art/layout.py), for every piece there is. */
const FINEST = 256;
/** So much further than worked out, for whatever is put up a little larger than it was made. */
const SPARE = 0.1;

/** Which files come in two parts: tools/splitktx.mjs. */
export async function loadSurfaces(renderer: WebGPURenderer, anisotropy: number, area: number): Promise<Surfaces> {
  const loader = () => new KTX2Loader().setTranscoderPath('./basis/').detectSupport(renderer as never), ktx = loader(), soft = uniform(0) as unknown as { value: number };
  const read = async (k: KTX2Loader, n: string) => {
    const buf = await arrive(`./assets/tex/${n}.ktx2`);
    if (!buf || new Uint8Array(buf, 0, 4)[1] !== 0x4b) throw new Error('missing');
    return new Promise<Texture>((ok, bad) => (k as unknown as { parse(b: ArrayBuffer, ok: (t: Texture) => void, bad: (e: unknown) => void): void }).parse(buf, ok, bad));
  };
  const own = ownTextures(area); // layers of the place's own, behind the eight that all of them share
  const both = async (k: KTX2Loader, n: string) => {
    if (!own) return read(k, n);
    const [all, more] = await Promise.all([read(k, n), read(k, own + n)]);
    return behind(all!, more!);
  };
  try {
    const [albedo, normal, orm] = await Promise.all(['albedo', 'normal', 'orm'].map((n) => both(ktx, n)));
    const [n, o] = [room(normal!, albedo!), room(orm!, albedo!)];
    for (const t of [albedo!, n, o]) { t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = anisotropy; t.needsUpdate = true; }
    albedo!.colorSpace = SRGBColorSpace; n.colorSpace = o.colorSpace = NoColorSpace;
    soft.value = SPARE; let has = false, coming: Promise<void> | null = null;
    const seenFrom = (pixels: number) => { if (has) return false; const lacks = 1 - Math.log2(FINEST / Math.max(1, pixels)); soft.value = clamp(lacks + SPARE, 0, 3); return lacks > 0.15; };
    const bring = async () => {
      const later = loader();
      try {
        const fine = await Promise.all([both(later, 'normal_fine'), both(later, 'orm_fine')]);
        // One a frame. Only the level that was empty is sent: nothing on the card is made anew.
        for (const [i, t] of [n, o].entries()) { t.mipmaps = [fine[i]!.mipmaps![0]!] as never; t.needsUpdate = true; await turn(); }
        has = true; const from = soft.value; for (let k = 1; k >= 0; k -= 0.1) { soft.value = from * k * k; await turn(); }
        soft.value = 0;
      } catch (e) { console.warn('the finest stone did not arrive, and the night goes on without it', e); } finally { later.dispose(); }
    };
    return { albedo: albedo!, normal: n, orm: o, generated: false, soft, sharpen: () => (coming ??= bring()), seenFrom };
  } catch (e) {
    if (e instanceof ForPlayer) throw e;
    return { ...generate(anisotropy), generated: true, soft, sharpen: async () => {}, seenFrom: () => false };
  } finally { ktx.dispose(); }
}
const turn = () => new Promise<void>((ok) => { const t = setTimeout(ok, 200); requestAnimationFrame(() => { clearTimeout(t); ok(); }); });

/** The same texture with room for a level above its finest, as large as `like` is. Until that comes there is a stand-in: every block of the next level four times, so that a stray reading finds stone and no hole. */
function room(t: Texture, like: Texture): Texture {
  const T = t as CompressedArrayTexture, w = (like as CompressedArrayTexture).image.width, h = (like as CompressedArrayTexture).image.height, first = T.mipmaps![0]!;
  if (T.image.width === w) return t;
  if (T.image.width * 2 !== w) throw new Error('textures that do not belong together');
  const from = new Uint8Array(first.data.buffer, first.data.byteOffset, first.data.byteLength), data = new Uint8Array(from.length * 4), deep = (T.image as { depth: number }).depth, across = T.image.width / 4, down = T.image.height / 4, one = from.length / (across * down * deep);
  for (let l = 0, o = 0; l < deep; l++) for (let y = 0; y < down * 2; y++) for (let x = 0; x < across; x++) { const i = ((l * down + (y >> 1)) * across + x) * one; data.set(from.subarray(i, i + one), o); data.set(from.subarray(i, i + one), o + one); o += one * 2; }
  const out = new CompressedArrayTexture([{ data, width: w, height: h }, ...T.mipmaps!] as never, w, h, (T.image as { depth: number }).depth, T.format as never, T.type);
  out.minFilter = LinearMipmapLinearFilter; out.magFilter = T.magFilter; out.generateMipmaps = false;
  t.dispose();
  return out;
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
function generate(anisotropy: number): Pick<Surfaces, 'albedo' | 'normal' | 'orm'> {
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
