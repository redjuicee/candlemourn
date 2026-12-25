import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, UnsignedByteType, type Texture, type WebGPURenderer } from 'three/webgpu';
import { float, floor, log2, max, texture, uniform, vec2 } from 'three/tsl';
import { arrive } from '../engine/arrive.ts';
import { finerOf } from '../engine/finer.ts';
import { unpack } from '../engine/ktx.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/**
 * The pictures effects are made of (tools/art/fx.py and fx_fire.py say what is in every channel), 1.3 MB each on the card:
 * floor (tiles every FLOOR metres), marks (4 x 4), strand (tiles), fire (8 x 8, in time).
 */
export interface Art { floor: Texture; marks: Texture; strand: Texture; fire: Texture }
export const FLOOR = 3.2;
/** Texels along one side of `floor`: 160 to a metre. The nearest camera has as many pixels there. */
export const FLOOR_SIDE = 512;
/** The game's own folder, also for the effects room, which lies deeper. */
const HERE = import.meta.env?.BASE_URL ?? './';
const NAMES = ['floor', 'marks', 'strand', 'fire'] as const;
/** Row, column of a picture in `marks`. */
export const M = { Splash: 0, Thrown: 4, Burn: 8, Blow: 10, Burst: 12, Star: 13, Puff: 14, Lump: 15 } as const;

let coming: Promise<ArrayBuffer | null>[] | null = null;
/** Asks for the files. Early, so that they come with everything else. */
export function fetchArt() { return (coming ??= NAMES.map((n) => arrive(`${HERE}assets/fx/${n}.ktx2`))); }

export async function loadArt(renderer: WebGPURenderer): Promise<Art> {
  const files = await Promise.all(fetchArt()), out = {} as Record<string, Texture>;
  coming = null;
  for (const [i, t] of (await Promise.all(files.map((b, i) => unpack(renderer, b, NAMES[i]!).catch(grey)))).entries()) {
    const n = NAMES[i]!;
    if (n === 'floor' || n === 'strand') t.wrapS = t.wrapT = RepeatWrapping;
    t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.needsUpdate = true;
    out[n] = t;
  }
  return out as unknown as Art;
}
/** 1 while the pictures are here without their finest level: then what is asked for is one level further down in them. */
const without: N = uniform(import.meta.env?.DEV ? 0 : 1);
/** Brings the finest level of all four, behind the door, and puts them there together. */
export async function finishArt(renderer: WebGPURenderer, a: Art, when: () => Promise<void>): Promise<void> {
  if (without.value === 0) return;
  const put = await Promise.all(NAMES.map((n) => finerOf(renderer, a[n], `fx/${n}`)));
  if (!put.every((p) => p)) return;
  await when(); for (const p of put) p!(); without.value = 0;
}
/** For a developer who has not made them yet. */
function grey(): Texture {
  const t = new DataTexture(new Uint8Array([128, 128, 128, 128]), 1, 1, RGBAFormat, UnsignedByteType);
  t.needsUpdate = true; return t;
}

/** Which level to read, from how many texels lie under a pixel. Never the finest by accident: no derivative is asked for inside a branch. */
export const levelOf = (texels: N): N => log2(max(texels, 1e-3)).sub(without).clamp(0, 6);
/** Reads one picture of `marks`; q from -1 to 1, up is forward. `which`: a number or a node. Stays half a texel of a coarse level off its neighbours. */
export function mark(t: Texture, q: N, which: N, level: N): N {
  const w: N = typeof which === 'number' ? float(which) : which, col: N = w.mod(4), row: N = floor(w.div(4));
  const at: N = vec2(q.x, q.y.negate()).clamp(-0.97, 0.97).mul(0.5).add(0.5);
  return (texture(t, at.add(vec2(col, row)).mul(0.25)) as N).level(level);
}
