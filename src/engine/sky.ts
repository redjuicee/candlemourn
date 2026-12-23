import { Color, DataTexture, LinearFilter, RGBAFormat, UnsignedByteType, Vector2, Vector3, Vector4 } from 'three/webgpu';
import { Fn, dot, float, length, max, mix, normalWorld, positionWorld, saturate, smoothstep, texture, uniform, vec3 } from './tsl.ts';
import type { DungeonData, SkyHole } from '../world/types.ts';
import { smooth } from '../core/math.ts';
import { SOIL, soil, wax } from './ground.ts';
import { AreaId } from '../game/ids.ts';
import { tonight } from '../game/weather.ts';
import { cloudShadow, northern } from './weather.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/**
 * The key light is moonlight, and it only enters through holes in the vault. The holes are painted
 * into one texture laid over the floor plan. Looking a point up means sliding it down the light's
 * direction to the floor, so the pool on the floor, the lit edge of a wall and the shaft hanging in
 * the haze all come from the same lookup and always agree.
 */
const TEXELS = 4;
export class Sky {
  /** Unit vector towards the light. It comes from behind the scene, so shafts and edges face the camera. */
  readonly direction = uniform(new Vector3(-0.52, 1, -0.3).normalize()) as N;
  readonly color = uniform(new Color(0.55, 0.72, 1.0).multiplyScalar(5.5)) as N;
  /** Where the camera looks. The night light is a little stronger there. */
  readonly focus = uniform(new Vector2()) as N;
  /** How much light the night itself gives, where neither moon nor flame reaches. */
  readonly night = uniform(1.8) as N;
  /** What colour the night has. White in the abbey; in the Late House the fire has got into every corner. */
  readonly tint = uniform(new Color(1, 1, 1)) as N;
  /** Seconds of the picture, for what goes over (weather.ts). */
  readonly clock = uniform(0) as N;
  private readonly size = uniform(new Vector2(1, 1)) as N;
  private readonly tex: DataTexture;
  private readonly side: number;
  /** The Row of Names: where its floor is written on, and whether line follows line along x. */
  readonly page = uniform(new Vector4()) as N; readonly across = uniform(0) as N;
  private readonly sheet = new Float32Array(5);
  /** One byte per metre of floor: whether a body standing there can throw a shadow into a pool of moonlight. */
  private readonly near: Uint8Array;

  /** `side`: the largest level edge in metres. The texture is allocated once for that. */
  constructor(side = 128) {
    this.side = side;
    this.near = new Uint8Array(side * side);
    const n = side * TEXELS;
    this.tex = new DataTexture(new Uint8Array(n * n * 4), n, n, RGBAFormat, UnsignedByteType);
    this.tex.minFilter = this.tex.magFilter = LinearFilter;
    this.tex.needsUpdate = true;
    this.size.value.set(side, side);
  }

  /** Out in the Long Field there is no vault: the sun is low, comes from the left, and reaches everywhere that is painted, past the edge of the plan as well. Before anything is built. */
  evening() {
    (this.direction.value as Vector3).set(-0.80, 0.50, 0.25).normalize(); // shader-ok: three fixed numbers
    this.open = true;
  }
  private open = false;

  /** `d`: what the ground has been through goes into the three free channels (ground.ts). */
  paint(holes: SkyHole[], d: DungeonData) {
    const n = this.side * TEXELS, data = this.tex.image.data as Uint8Array;
    data.fill(0);
    this.till(d, data, n);
    for (const h of holes) {
      const c = Math.cos(h.rot), s = Math.sin(h.rot), reach = Math.hypot(h.w, h.d) / 2 + 1;
      for (let tz = Math.max(0, Math.floor((h.z - reach) * TEXELS)); tz < Math.min(n, (h.z + reach) * TEXELS); tz++) {
        for (let tx = Math.max(0, Math.floor((h.x - reach) * TEXELS)); tx < Math.min(n, (h.x + reach) * TEXELS); tx++) {
          const dx = (tx + 0.5) / TEXELS - h.x, dz = (tz + 0.5) / TEXELS - h.z;
          const u = (dx * c - dz * s) / (h.w / 2), v = (dx * s + dz * c) / (h.d / 2);
          const soft = 0.3 / Math.min(h.w, h.d) * 2;
          const edge = (d: number) => Math.min(1, Math.max(0, (1 - d) / soft + 0.5));
          let k: number;
          if (h.shape === 2) k = edge(Math.hypot(u, v));
          else if (h.shape === 1) {
            // A pair of pointed lights with a bar between them.
            const lane = Math.abs(Math.abs(u) - 0.5) * 2, tip = v < -0.35 ? Math.hypot(lane, (v + 0.35) / 0.65) : Math.max(lane, Math.abs(v));
            k = edge(tip * 1.12);
          } else k = edge(Math.max(Math.abs(u), Math.abs(v)));
          if (h.shape === 4) { const r = Math.hypot(u, v) + Math.sin(dx * 1.1 + h.x) * Math.sin(dz * 0.9 + h.z) * 0.16; k = Math.max(0, 1 - r); k = k * k * (3 - 2 * k) * 1.25; }
          if (h.shape === 3) k *= Math.abs(((dx * c - dz * s) / 0.55) % 1) > 0.32 && Math.abs(((dx * s + dz * c) / 0.55) % 1) > 0.32 ? 1 : 0.12;
          const i = (tz * n + tx) * 4;
          data[i] = Math.max(data[i]!, Math.min(255, k * h.strength * 200));
        }
      }
    }
    if (this.open) this.clouds(data, n);
    this.tex.needsUpdate = true;
    // Nobody stands past the edge of the plan, and a long narrow one leaves most of the sheet empty.
    this.near.fill(0);
    for (let z = 0; z < Math.min(this.side, d.h); z++) for (let x = 0; x < Math.min(this.side, d.w); x++) this.near[z * this.side + x] = this.reaches(x + 0.5, z + 0.5, 1.1, 3.2) ? 1 : 0;
  }

  /** Metres to quarters of a metre, blended; past the edge of the plan it goes on as at the edge, for as far as anybody sees. */
  private till(d: DungeonData, data: Uint8Array, n: number) {
    const s = soil(d), { w, h } = d;
    const nw = Math.min(n, (w + 40) * TEXELS), nh = Math.min(n, (h + 40) * TEXELS);
    for (let tz = 0; tz < nh; tz++) for (let tx = 0; tx < nw; tx++) {
      const x = Math.max(0, Math.min(w - 1.001, (tx + 0.5) / TEXELS - 0.5)), z = Math.max(0, Math.min(h - 1.001, (tz + 0.5) / TEXELS - 0.5)), X = x | 0, Z = z | 0, a = x - X, b = z - Z, o = (Z * w + X) * SOIL, to = (tz * n + tx) * 4;
      for (let k = 0; k < SOIL; k++) data[to + 1 + k] = (s[o + k]! * (1 - a) + s[o + SOIL + k]! * a) * (1 - b) + (s[o + w * SOIL + k]! * (1 - a) + s[o + w * SOIL + SOIL + k]! * a) * b;
    }
    wax(d, data, n, TEXELS, this.sheet); (this.page.value as Vector4).fromArray(this.sheet); this.across.value = this.sheet[4]!;
  }
  /** Thin cloud before a low sun: it lies on the field in long pools, with something less between them. */
  private clouds(data: Uint8Array, n: number) {
    for (let tz = 0; tz < n; tz++) for (let tx = 0; tx < n; tx++) {
      const x = tx / TEXELS, z = tz / TEXELS, u = x * 0.95 - z * 0.3, v = x * 0.3 + z * 0.95, k = Math.sin(v * 0.36 + Math.sin(u * 0.11) * 1.9) * Math.sin(u * 0.17 + Math.sin(v * 0.19 + 1) * 1.6), i = (tz * n + tx) * 4;
      data[i] = data[i]! * (0.66 + 0.40 * smooth(-0.5, 0.4, k));
    }
  }

  /** Whether something `r` wide and `h` tall at this spot can stand between a pool of moonlight and its hole. Slow: for loading only. */
  reaches(x: number, z: number, r: number, h: number): boolean {
    const L = this.direction.value as Vector3, n = this.side * TEXELS, data = this.tex.image.data as Uint8Array, k = 1 / Math.max(0.1, L.y);
    for (let up = 0; up <= h; up += 0.5) for (let a = -1; a <= 1; a += 0.5) for (let b = -1; b <= 1; b += 0.5) {
      let tx = Math.floor((x - L.x * k * up + a * r) * TEXELS), tz = Math.floor((z - L.z * k * up + b * r) * TEXELS);
      if (this.open) { tx = Math.max(0, Math.min(n - 1, tx)); tz = Math.max(0, Math.min(n - 1, tz)); }
      if (tx >= 0 && tz >= 0 && tx < n && tz < n && data[(tz * n + tx) * 4]! > 6) return true;
    }
    return false;
  }
  /** The same for somebody on their feet, looked up. */
  shades(x: number, z: number): boolean { const cx = x | 0, cz = z | 0; return cx >= 0 && cz >= 0 && cx < this.side && cz < this.side && this.near[cz * this.side + cx] === 1; }

  /** Share of the key light that reaches a point, before character shadows. */
  opening(pos: N): N {
    return Fn(() => {
      const L: N = this.direction, onFloor: N = pos.xz.sub(L.xz.div(max(L.y, 0.1)).mul(pos.y));
      const open: N = (texture(this.tex, onFloor.div(this.size)) as N).level(0).r.mul(1.28);
      return tonight.area === AreaId.Field && tonight.id === 1 ? open.mul(cloudShadow(onFloor, this.clock)) : open;
    })();
  }
  /**
   * The light between the lights: cold, from above and a little from the camera's right, so floors,
   * the two visible faces of a wall and their carving all keep their own tone in the dark. No shadow, no texture read.
   */
  nightLight(): N {
    return Fn(() => {
      const n: N = normalWorld, p: N = positionWorld;
      const up: N = n.y.mul(0.5).add(0.5), side: N = saturate(dot(n, vec3(0.86, 0.36, 0.36)));
      const e: N = mix(vec3(0.07, 0.08, 0.11), vec3(0.15, 0.27, 0.44), up.mul(up)).add(vec3(0.24, 0.40, 0.64).mul(side)).toVar();
      const far: N = smoothstep(5, 19, length(p.xz.sub(this.focus)));
      const all: N = e.mul(mix(float(1), 0.42, far)).mul(this.night).mul(this.tint);
      return tonight.area === AreaId.Snow && tonight.id === 2 ? all.add(northern(p.xz, this.clock).mul(up.mul(0.8).add(0.2))) : all;
    })();
  }
  /** What the ground at a point has been through: trodden, green, pale, each 0..1. */
  ground(pos: N): N { return (texture(this.tex, pos.xz.div(this.size)) as N).level(0).gba; } // shader-ok: the size is set once and never zero
  irradianceAt(pos: N): N { return this.color.mul(this.opening(pos)); }
}
