import { DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, RGBAFormat, UnsignedByteType, type BufferGeometry, type MeshStandardNodeMaterial } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { Fn, If, dFdx, dFdy, dot, float, max, sign, smoothstep, texture, vec2, vec4 } from './tsl.ts';
import { Rng } from '../core/math.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const { diffuseColor, metalness, mix, specularColor, specularColorBlended, specularF90, vec3 } = TSL as N;

/**
 * What cloth, leather, skin and iron are made of, finer than a body's own pictures can show (docs/LOOK.md, "Stuff"): seven tiles that everybody shares, made here while the
 * first body is loaded (nothing to fetch), and laid over whatever each spot of a body is made of, only where the camera is near enough to see it.
 *
 * A texel: the slope along the tile's two sides, how light, how rough. `make` is plain numbers, so that the pictures of the class page (tools/art/portraits_hi.py) wear the same.
 */
export const SIDE = 256, TILES = 7;
/** How many metres one tile covers. */
export const TILE = 0.26;
export const Stuff = { Wool: 0, Linen: 1, Leather: 2, Skin: 3, Bone: 4, Iron: 5, Wax: 6 } as const;
/** Slopes are kept as shares of this. */
export const STEEP = 0.75;

const S = SIDE, MASK = S - 1, smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
type Field = Float32Array;

/** Noise that fits the tile: `cx` by `cy` cells. */
function noise(rng: Rng, cx: number, cy: number, out: Field, by: number): Field {
  const g = new Float32Array(cx * cy); for (let i = 0; i < g.length; i++) g[i] = rng.next() * 2 - 1;
  const at = new Uint16Array(S), next = new Uint16Array(S), t = new Float32Array(S);
  for (let x = 0; x < S; x++) { const f = (x / S) * cx, i = f | 0, k = f - i; at[x] = i; next[x] = (i + 1) % cx; t[x] = k * k * (3 - 2 * k); }
  for (let y = 0; y < S; y++) {
    const f = (y / S) * cy, j = f | 0, k = f - j, ty = k * k * (3 - 2 * k), a = j * cx, b = ((j + 1) % cy) * cx;
    for (let x = 0; x < S; x++) { const p = at[x]!, q = next[x]!, u = t[x]!, top = g[a + p]! + (g[a + q]! - g[a + p]!) * u, low = g[b + p]! + (g[b + q]! - g[b + p]!) * u, o = y * S + x; out[o] = out[o]! + (top + (low - top) * ty) * by; }
  }
  return out;
}
/** Cells of a skin: how far it is to the nearest edge between two of them, 0 on it, and into `who` which cell. */
function cells(rng: Rng, n: number, out: Field, who: Field): Field {
  const px = new Float32Array(n * n), py = new Float32Array(n * n), own = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) { px[i] = rng.next(); py[i] = rng.next(); own[i] = rng.next(); }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const fx = (x / S) * n, fy = (y / S) * n, ix = fx | 0, iy = fy | 0; let a = 9, b = 9, w = 0;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
      const c = ((iy + j + n) % n) * n + ((ix + i + n) % n), dx = ix + i + px[c]! - fx, dy = iy + j + py[c]! - fy, d = dx * dx + dy * dy;
      if (d < a) { b = a; a = d; w = c; } else if (d < b) b = d;
    }
    out[y * S + x] = Math.sqrt(b) - Math.sqrt(a); who[y * S + x] = own[w]!;
  }
  return out;
}
/** Scratches: thin lines that run over the tile's edge and come in again. */
function scratch(rng: Rng, many: number, out: Field, deep: number) {
  for (let i = 0; i < many; i++) {
    let x = rng.next() * S, y = rng.next() * S; const a = rng.next() * 6.283, long = 14 + rng.next() * 90, bow = (rng.next() - 0.5) * 0.012, by = deep * (0.35 + rng.next() * 0.65);
    for (let k = 0, w = a; k < long; k++, w += bow) { x += Math.cos(w); y += Math.sin(w); const o = ((y | 0) & MASK) * S + ((x | 0) & MASK); out[o] = Math.min(out[o]!, -by * Math.sin((k / long) * 3.14)); }
  }
}

/** Two nets of cells that leather, skin and iron share: small ones with a number each, and large ones. */
interface Net { small: Field; ownSmall: Field; large: Field; ownLarge: Field }
/** Heights in millimetres, how light (1: as it is), and how much rougher, for one tile. */
function lay(stuff: number, rng: Rng, h: Field, light: Field, rough: Field, net: Net) {
  const soft = new Float32Array(S * S), fine = new Float32Array(S * S);
  if (stuff === Stuff.Wool || stuff === Stuff.Linen) {
    const wool = stuff === Stuff.Wool, n = wool ? 32 : 64, thick = new Float32Array(n * 2); for (let i = 0; i < n * 2; i++) thick[i] = rng.next();
    // Homespun: no thread is as thick as the next, and it has been worn, washed and slept in.
    noise(rng, 9, 9, soft, 0.6); noise(rng, 17, 17, soft, 0.4); noise(rng, 128, 128, fine, 0.6); noise(rng, 64, 64, fine, 0.4);
    const slub = wool ? fine : noise(rng, 5, 120, new Float32Array(S * S), 0.6); if (!wool) noise(rng, 120, 5, slub, 0.6);
    const folds = noise(rng, 5, 9, new Float32Array(S * S), 0.5); noise(rng, 11, 15, folds, 0.5);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const o = y * S + x, fx = (x / S) * n, fy = (y / S) * n, ix = fx | 0, iy = fy | 0, u = fx - ix - 0.5, v = fy - iy - 0.5;
      // Wool goes over two threads and under two, one further in each row, so it has a slant; linen over one and under one.
      const over = wool ? ((ix + iy) & 3) < 2 : ((ix + iy) & 1) === 0, a = over ? thick[ix]! : thick[n + iy]!, across = over ? u : v, along = over ? v : u;
      const round = Math.sqrt(Math.max(0, 1 - across * across * 3.6)), bow = 1 - along * along * (wool ? 1.1 : 2.2), t = round * bow * (0.72 + a * 0.5);
      const crease = Math.max(0, 1 - Math.abs(folds[o]!) * 1.7), ridge = crease * crease * smooth(-0.25, 0.35, soft[o]!);
      h[o] = t * (wool ? 0.62 : 0.2) + slub[o]! * (wool ? 0.34 : 0.16) + soft[o]! * (wool ? 1.7 : 1.1) + ridge * (wool ? 1.2 : 1.5);
      light[o] = (wool ? 0.62 + t * 0.46 : 0.88 + t * 0.14) * (1 + (a - 0.5) * (wool ? 0.34 : 0.12)) * (1 + soft[o]! * (wool ? 0.3 : 0.16) + slub[o]! * (wool ? 0.2 : 0.16)) + ridge * 0.1;
      rough[o] = wool ? 0.06 + fine[o]! * 0.04 : 0.02 - ridge * 0.05;
    }
  } else if (stuff === Stuff.Leather) {
    const { small: grain, ownSmall: own, large } = net;
    noise(rng, 6, 6, soft, 0.6); noise(rng, 14, 14, soft, 0.4); noise(rng, 96, 96, fine, 1); const cuts = new Float32Array(S * S); scratch(rng, 34, cuts, 1);
    for (let o = 0; o < S * S; o++) {
      const g = smooth(0, 0.34, grain[o]!), l = smooth(0, 0.16, large[o]! + soft[o]! * 0.12), worn = smooth(0.05, 0.7, soft[o]!);
      h[o] = g * 0.2 + l * 0.4 + soft[o]! * 1.7 + fine[o]! * 0.05 + cuts[o]! * 0.4;
      light[o] = (0.76 + g * 0.14 + l * 0.12) * (1 + worn * 0.34 + (own[o]! - 0.5) * 0.1) - cuts[o]! * 0.22;
      rough[o] = 0.1 - g * 0.1 - worn * 0.12 + (1 - l) * 0.1 - cuts[o]! * 0.12;
    }
  } else if (stuff === Stuff.Skin) {
    // Lines that cross, pores, and under them something uneven.
    noise(rng, 7, 7, soft, 0.55); noise(rng, 16, 16, soft, 0.45); noise(rng, 48, 48, fine, 0.6); noise(rng, 110, 110, fine, 0.4);
    for (let o = 0; o < S * S; o++) {
      const g = smooth(0, 0.3, net.small[(o & MASK) * S + (o >> 8)]!), pit = smooth(0.34, 0.75, -fine[o]!);
      h[o] = g * 0.13 + soft[o]! * 1.35 - pit * 0.5 + fine[o]! * 0.12;
      light[o] = 0.93 + g * 0.07 + soft[o]! * 0.17 - pit * 0.16;
      rough[o] = soft[o]! * 0.13 + pit * 0.1 - g * 0.02;
    }
  } else if (stuff === Stuff.Bone) {
    noise(rng, 5, 40, soft, 0.5); noise(rng, 11, 90, soft, 0.5); noise(rng, 90, 90, fine, 1); const crack = noise(rng, 5, 17, new Float32Array(S * S), 1);
    for (let o = 0; o < S * S; o++) {
      const c = smooth(0, 0.09, Math.abs(crack[o]!)), pit = smooth(0.45, 0.8, fine[o]!);
      h[o] = soft[o]! * 0.5 + c * 0.6 - pit * 0.35; light[o] = 0.78 + c * 0.2 + soft[o]! * 0.24 - pit * 0.2; rough[o] = 0.04 - c * 0.04 + pit * 0.1;
    }
  } else if (stuff === Stuff.Wax) {
    // It has run and set and run again: soft swellings, shiny where the last of it came over, dull and cracked where it is old, and what fell into it.
    noise(rng, 7, 7, soft, 0.45); noise(rng, 15, 15, soft, 0.4); noise(rng, 34, 34, soft, 0.15); noise(rng, 100, 100, fine, 1); const crack = noise(rng, 6, 6, new Float32Array(S * S), 0.7), old = noise(rng, 5, 5, new Float32Array(S * S), 1); noise(rng, 19, 19, crack, 0.3);
    for (let o = 0; o < S * S; o++) {
      const dull = smooth(0.0, 0.5, old[o]!), c = 1 - (1 - smooth(0, 0.045, Math.abs(crack[o]!))) * smooth(0.1, 0.5, old[o]!), speck = smooth(0.62, 0.8, fine[o]!), up = soft[o]!;
      h[o] = up * 3.4 + c * 0.55 + fine[o]! * dull * 0.16;
      light[o] = (0.84 + smooth(-0.45, 0.4, up) * 0.26) * (0.72 + c * 0.28) * (1 - speck * 0.3) * (1 + dull * 0.05);
      rough[o] = dull * 0.17 - smooth(0.05, 0.5, up) * 0.1 - 0.02;
    }
  } else {
    // Beaten, scoured, and rusted where nobody comes to: flat dents beside one another.
    const { ownLarge: own, large: dents } = net; noise(rng, 6, 6, soft, 0.6); noise(rng, 13, 13, soft, 0.4); noise(rng, 70, 70, fine, 0.6); noise(rng, 128, 128, fine, 0.4); const cuts = new Float32Array(S * S); scratch(rng, 90, cuts, 1);
    for (let o = 0; o < S * S; o++) {
      const d = Math.min(1, dents[o]! * 1.5), rust = smooth(0.2, 0.75, soft[o]! + fine[o]! * 0.34);
      h[o] = -(1 - d) * (1 - d) * -0.55 + soft[o]! * 0.9 + fine[o]! * (0.05 + rust * 0.22) + cuts[o]! * 0.22;
      light[o] = (0.92 + (own[o]! - 0.5) * 0.16 + fine[o]! * 0.1) * (1 - rust * 0.4) - cuts[o]! * 0.3;
      rough[o] = (own[o]! - 0.5) * 0.1 + fine[o]! * 0.05 + rust * 0.34 - cuts[o]! * 0.05;
    }
  }
}

/** One tile after the other into `out`, a step for each and one before them: some ten milliseconds every time. */
function* making(out: Uint8Array): Generator<void> {
  const h = new Float32Array(S * S), light = new Float32Array(S * S), rough = new Float32Array(S * S), per = S / (TILE * 1000) / 2 / STEEP, byte = (v: number) => Math.min(255, Math.max(0, Math.round(v * 255)));
  const first = new Rng(9001), ownSmall = new Float32Array(S * S), ownLarge = new Float32Array(S * S), net: Net = { small: cells(first, 32, new Float32Array(S * S), ownSmall), ownSmall, large: cells(first, 9, new Float32Array(S * S), ownLarge), ownLarge };
  yield;
  for (let l = 0; l < TILES; l++) {
    lay(l, new Rng(9100 + l * 17), h, light, rough, net);
    let sum = 0; for (let i = 0; i < S * S; i++) sum += light[i]!; const even = S * S / sum;   // on average no lighter and no darker than the body was painted
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = y * S + x, o = (l * S * S + i) * 4;
      out[o] = byte(0.5 + (h[y * S + ((x + 1) & MASK)]! - h[y * S + ((x - 1) & MASK)]!) * per * 0.5); out[o + 1] = byte(0.5 + (h[((y + 1) & MASK) * S + x]! - h[((y - 1) & MASK) * S + x]!) * per * 0.5);
      out[o + 2] = byte(light[i]! * even * 0.5); out[o + 3] = byte(0.5 + rough[i]!);
    }
    yield;
  }
}
/** All of them at once. */
export function make(): Uint8Array<ArrayBuffer> { const out = new Uint8Array(S * S * 4 * TILES), m = making(out); while (!m.next().done); return out; }

let sheet: DataArrayTexture | null = null, made: Promise<void> | null = null;
/** The tiles as a texture. It is there at once and says nothing until `stuffMade`: they are made in small steps between the rest of the loading. */
export function stuffSheet(anisotropy: number): DataArrayTexture {
  if (sheet) return sheet;
  const data = new Uint8Array(S * S * 4 * TILES).fill(128), t = (sheet = new DataArrayTexture(data, S, S, TILES)); t.name = 'stuff';
  t.format = RGBAFormat; t.type = UnsignedByteType; t.colorSpace = NoColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(4, anisotropy); t.needsUpdate = true;
  const m = making(data);
  made = new Promise((done) => { const step = () => { if (m.next().done) { t.needsUpdate = true; done(); } else setTimeout(step, 0); }; setTimeout(step, 0); });
  return t;
}
export const stuffMade = (): Promise<void> => made ?? Promise.resolve();

/** How often a tile lies along one side of a body's picture: from how large its triangles are there and in metres (`k` metres to a unit of the file). The middle one of a few hundred. */
export function tilesAcross(g: BufferGeometry, k: number): number {
  const p = g.getAttribute('position'), uv = g.getAttribute('uv'), ix = g.index; if (!uv || !ix) return 8;
  const many = ix.count / 3, step = Math.max(1, Math.floor(many / 900)), found: number[] = [];
  for (let t = 0; t < many; t += step) {
    const a = ix.getX(t * 3), b = ix.getX(t * 3 + 1), c = ix.getX(t * 3 + 2);
    const x1 = p.getX(b) - p.getX(a), y1 = p.getY(b) - p.getY(a), z1 = p.getZ(b) - p.getZ(a), x2 = p.getX(c) - p.getX(a), y2 = p.getY(c) - p.getY(a), z2 = p.getZ(c) - p.getZ(a);
    const real = Math.hypot(y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2), flat = Math.abs((uv.getX(b) - uv.getX(a)) * (uv.getY(c) - uv.getY(a)) - (uv.getX(c) - uv.getX(a)) * (uv.getY(b) - uv.getY(a)));
    if (flat > 1e-9 && real > 0) found.push(Math.sqrt(real / flat) * k);
  }
  found.sort((a, b) => a - b); return found.length ? found[found.length >> 1]! / TILE : 8;
}

/** Between which sizes of a pixel, in shares of a tile, it fades: 7.5 mm and 14 mm, squared. */
const NEAR = 0.00083, FAR = 0.0029;
/**
 * What lies on a spot: `turn`, to be added to the normal as it was modelled; how light, how rough. `on`: where the spot is, in metres; `across`: tilesAcross. Two directions are worked out from how both
 * run over the picture, so no corner has to bring them. One reading, and none for whoever is further away than one can see it.
 */
export function stuffOn(tiles: DataArrayTexture, uv: N, across: N, on: N, unit: N, is: { rough: N; metal: N; thin: N; bright: N }): { turn: N; light: N; rough: N; cloth: N } {
  const at: N = uv.mul(across).toVar(), dx: N = dFdx(at).toVar(), dy: N = dFdy(at).toVar(), px: N = dFdx(on).toVar(), py: N = dFdy(on).toVar();
  const metal: N = is.metal.greaterThan(0.5), cloth: N = smoothstep(0.68, 0.76, is.rough).mul(metal.select(float(0), float(1))).toVar();
  const kind: N = metal.select(float(Stuff.Iron), cloth.greaterThan(0.5).select(is.thin.greaterThan(0.24).select(float(Stuff.Skin), is.bright.greaterThan(0.075).select(float(Stuff.Linen), float(Stuff.Wool))), is.thin.greaterThan(0.2).select(float(Stuff.Wax), is.thin.greaterThan(0.06).select(float(Stuff.Skin), is.bright.greaterThan(0.24).select(float(Stuff.Bone), float(Stuff.Leather))))));
  const size: N = max(dot(dx, dx), dot(dy, dy)).toVar(), near: N = smoothstep(NEAR, FAR, size).oneMinus().toVar();
  const seen: N = Fn(() => {
    const s: N = vec4(0, 0, 0, 0).toVar();
    If(size.lessThan(FAR), () => { s.assign((texture(tiles, at) as N).depth(kind).grad(dx, dy).sub(vec4(0.5, 0.5, 0.5, 0.5)).mul(near)); });
    return s;
  })().toVar();
  // Which way the tile's two sides run over the body.
  const turned: N = sign(dx.x.mul(dy.y).sub(dy.x.mul(dx.y))), u: N = px.mul(dy.y).sub(py.mul(dx.y)).mul(turned).toVar(), v: N = py.mul(dx.x).sub(px.mul(dy.x)).mul(turned).toVar();
  const along = (d: N): N => d.mul(max(dot(d, d), 1e-20).inverseSqrt()); // shader-ok: held above zero
  const slope: N = vec2(seen.x, seen.y).mul(-2 * STEEP).mul(unit);
  return { turn: along(u).mul(slope.x).add(along(v).mul(slope.y)), light: seen.z.mul(2).add(1), rough: seen.w, cloth };
}

/** Cloth shines hardly at all: a thousand ends of thread throw light every way. As three.js has it, dark wool gives back more white light than red, and looks like plastic. */
export function matt(m: MeshStandardNodeMaterial, cloth: N) {
  (m as N).setupSpecular = () => {
    const f0: N = mix(vec3(0.04), vec3(0.011), cloth).toVar();
    specularColor.assign(f0); specularColorBlended.assign(mix(f0, diffuseColor.rgb, metalness)); specularF90.assign(mix(float(1), float(0.3), cloth));
  };
}
