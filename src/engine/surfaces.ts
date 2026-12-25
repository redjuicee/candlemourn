import { CompressedArrayTexture, DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, SRGBColorSpace, NoColorSpace, UnsignedByteType, type Texture, type WebGPURenderer } from 'three/webgpu';
import { ForPlayer, arrive } from './arrive.ts';
import { ownTextures } from './files.ts';
import { finerOf } from './finer.ts';
import { unpack } from './ktx.ts';
import { uniform } from './tsl.ts';
import { Rng, clamp, smooth } from '../core/math.ts';

/**
 * The dungeon's texture arrays: layer order as in docs/ART.md. The door opens on normals and roughness 128 across; what a picture shows of them, 256, comes
 * behind the title and is there before anybody goes in (`settle`). Even that is without their finest level, two
 * thirds of all their bytes (4 MB in the abbey). At 1920x1080, from where the camera stands by itself, no pixel is small enough to read it. So it
 * is fetched only when a picture could show it: more pixels, or somebody who comes nearer (`seenFrom`). Until then `soft` keeps every reading on the
 * levels that are there: nothing at all as long as they are enough.
 */
export interface Surfaces {
  albedo: Texture; normal: Texture; orm: Texture; generated: boolean; soft: { value: number };
  /** Brings the level that every picture can show, and that the door does not wait for: before anybody goes in (files.ts, APART). */ settle: () => Promise<void>;
  /** And the colours' finest, which at 1080 lines is a trace: when it is quiet. */ tint: (when: () => Promise<void>) => Promise<void>;
  /** Brings the finest level, once. */ sharpen: () => Promise<void>;
  /** Told how many pixels of the picture lie on a metre of the nearest stone; answers whether the finest level would show. */ seenFrom: (pixels: number) => boolean;
}
/** Texels to a metre of the finest level: 512 on two metres (tools/art/layout.py), for every piece there is. */
const SIDE = 512, FINEST = 256;
/** So much further than worked out, for whatever is put up a little larger than it was made. */
const SPARE = 0.1;

/** Which files come in two parts: tools/splitktx.mjs. */
export async function loadSurfaces(renderer: WebGPURenderer, anisotropy: number, area: number): Promise<Surfaces> {
  const soft = uniform(0) as unknown as { value: number };
  const read = async (n: string) => unpack(renderer, await arrive(`./assets/tex/${n}.ktx2`), n);
  const own = ownTextures(area); // layers of the place's own, behind the eight that all of them share
  const both = async (n: string, end = '') => {
    if (!own) return read(n + end);
    const [all, more] = await Promise.all([read(n + end), read(own + n + end)]);
    return behind(all!, more!);
  };
  try {
    // The colours may be here at half their size, and the other two at a half or a quarter of what they can become: all of them have FINEST texels to a metre in the end.
    const [albedo, normal, orm] = await Promise.all(['albedo', 'normal', 'orm'].map((n) => both(n)));
    const has = (t: Texture) => (t as CompressedArrayTexture).image.width, n = room(normal!), o = room(orm!);
    for (const t of [albedo!, n, o]) { t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = anisotropy; t.needsUpdate = true; }
    albedo!.colorSpace = SRGBColorSpace; n.colorSpace = o.colorSpace = NoColorSpace;
    /** Texels to a metre of the finest level that is here; how many pixels were asked for last; and what is still left of the softness that a new level takes away. */
    let best = FINEST * Math.min(has(normal!), has(orm!)) / SIDE, asked = 0, lag = 0;
    const lacks = () => Math.log2(Math.max(1, asked) / best), aim = () => (best === FINEST ? 0 : clamp(lacks() + SPARE, 0, 3)), put = () => { soft.value = aim() + lag; };
    put();
    const seenFrom = (pixels: number) => { asked = pixels; put(); return best < FINEST && Math.log2(Math.max(1, pixels) * 2 / FINEST) > 0.15; };
    /** Sends a level that came by itself, and whatever stands in for a finer one, to the card. Nothing there is made anew, and it is two layers a frame: at most half a megabyte, where a whole level at once is five. Then it sharpens over ten frames. */
    const send = async (end: string, level: number) => {
      const came = await Promise.all([both('normal', end), both('orm', end)]);
      for (const [i, t] of ([n, o] as CompressedArrayTexture[]).entries()) {
        const one = (came[i] as CompressedArrayTexture).mipmaps![0]! as Level, deep = (t.image as { depth: number }).depth;
        t.mipmaps = (level ? [larger(one, deep), one] : [one]) as never;
        for (let l = 0; l < deep; l += 2) { t.addLayerUpdate(l); if (l + 1 < deep) t.addLayerUpdate(l + 1); t.needsUpdate = true; await turn(); }
        came[i]!.dispose();
      }
      const from = soft.value; best = FINEST / 2 ** level; const drop = from - aim(); for (let k = 1; k >= 0; k -= 0.1) { lag = drop * k * k; put(); await turn(); }
      lag = 0; put();
    };
    const said = (e: unknown) => { console.warn('finer stone did not arrive, and the night goes on without it', e); };
    let settling: Promise<void> | null = null, coming: Promise<void> | null = null;
    const settle = () => (settling ??= best * 2 >= FINEST ? Promise.resolve() : send('_mid', 1).catch(said));
    const tint = async (when: () => Promise<void>) => {
      if (has(albedo!) === SIDE) return;
      // Two files in one array: joined first, then put there like any other (finer.ts).
      try { const put = await finerOf(renderer, albedo!, 'tex/albedo', own ? async () => both('albedo', '_fine') : undefined); if (put) { await when(); put(); } } catch (e) { said(e); }
    };
    return { albedo: albedo!, normal: n, orm: o, generated: false, soft, settle, tint, sharpen: () => (coming ??= settle().then(() => (best < FINEST ? send('_fine', 0) : undefined)).catch(said)), seenFrom };
  } catch (e) {
    if (e instanceof ForPlayer) throw e;
    return { ...generate(anisotropy), generated: true, soft, settle: async () => {}, tint: async () => {}, sharpen: async () => {}, seenFrom: () => false };
  }
}
const turn = () => new Promise<void>((ok) => { const t = setTimeout(ok, 200); requestAnimationFrame(() => { clearTimeout(t); ok(); }); });

type Level = { data: Uint8Array; width: number; height: number };
/** A stand-in for the level above this one: every block of it four times, so that a stray reading finds stone and no hole. */
function larger(m: Level, deep: number): Level {
  const from = new Uint8Array(m.data.buffer, m.data.byteOffset, m.data.byteLength), data = new Uint8Array(from.length * 4), across = m.width / 4, down = m.height / 4, one = from.length / (across * down * deep);
  for (let l = 0, o = 0; l < deep; l++) for (let y = 0; y < down * 2; y++) for (let x = 0; x < across; x++) { const i = ((l * down + (y >> 1)) * across + x) * one; data.set(from.subarray(i, i + one), o); data.set(from.subarray(i, i + one), o + one); o += one * 2; }
  return { data, width: m.width * 2, height: m.height * 2 };
}
/** The same texture with room for the levels above its finest, up to SIDE across. Until those come there are stand-ins. */
function room(t: Texture): Texture {
  const T = t as CompressedArrayTexture, deep = (T.image as { depth: number }).depth, mips = [...T.mipmaps!] as unknown as Level[];
  if (T.image.width === SIDE) return t;
  while (mips[0]!.width < SIDE) mips.unshift(larger(mips[0]!, deep));
  if (mips[0]!.width !== SIDE) throw new Error('textures that do not belong together');
  const out = new CompressedArrayTexture(mips as never, SIDE, SIDE, deep, T.format as never, T.type);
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
