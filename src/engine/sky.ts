import { Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, RGFormat, UnsignedByteType, Vector2, Vector3, Vector4, type DirectionalLight } from 'three/webgpu';
import { Fn, dot, float, length, mix, normalWorld, positionWorld, saturate, smoothstep, texture, uniform, vec3 } from './tsl.ts';
import type { DungeonData, SkyHole } from '../world/types.ts';
import { smooth } from '../core/math.ts';
import { SOIL, soil, wax } from './ground.ts';
import { AreaId } from '../game/ids.ts';
import { tonight } from '../game/weather.ts';
import { cloudShadow, northern } from './weather.ts';
import { riverMoon, riverMorning } from './river.ts';
import { laneAt, laneOnGround } from './sunrays.ts';
import { EAST, grainOf, moonHoles, morningWindows, pools, type Pool } from './dawn.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/**
 * The key light is moonlight, and it only enters through holes in the vault. The holes are painted
 * into one texture laid over the floor plan. Looking a point up means sliding it down the light's
 * direction to the floor, so the pool on the floor, the lit edge of a wall and the shaft hanging in
 * the haze all come from the same lookup and always agree.
 *
 * In the abbey (`vault`) there are two such paintings, in a finer sheet of their own: where the moon comes in, and where the first sun does, which
 * stands lower and more to the left (dawn.ts). Only one of the two shines at a time; `turn` goes from one to the other when neither gives any light.
 */
const TEXELS = 4;
/** The same for the abbey's own sheet, and the level of it whose texels are 2 m wide: enough to see from afar whether a beam is near. */
const FINE = 8;
export const FAR_LEVEL = 4;
/** Where the moon stands. In the abbey it stands a little more to the left, so that its beams lean across the picture. */
const MOON = new Vector3(-0.52, 1, -0.3).normalize(), LEANING = new Vector3(-0.66, 1, -0.12).normalize(); // shader-ok: three fixed numbers
/** A place under a roof of its own: where its two lights stand, and what of them reaches the floor. */
export interface OwnSky { first: Vector3; second: Vector3; early(d: DungeonData, plan: readonly SkyHole[]): SkyHole[]; late(d: DungeonData): SkyHole[] }
export class Sky {
  /** Set with `vault`, before anything is built: whose light it is, if not the abbey's. */
  own: OwnSky | null = null;
  /** Unit vector towards the light. It comes from behind the scene, so shafts and edges face the camera. */
  readonly direction = uniform(MOON.clone()) as N;
  /** How far a point slides over the floor plan for every metre that it stands higher. */
  readonly slide = uniform(new Vector2(MOON.x / MOON.y, MOON.z / MOON.y)) as N;
  /** Which way beams lie on the floor plan, for the threads of their smoke (dawn.ts). */
  readonly grain = uniform(grainOf(MOON, new Vector2())) as N;
  /** Which of the two paintings of the vault shines: the moon's, the sun's. */
  private readonly which = uniform(new Vector2(1, 0)) as N;
  /** 1 while it is the sun. */
  readonly bySun = uniform(0) as N;
  /** The abbey: light only comes in through holes, and there is a morning. Set before anything is built. */
  vault = false;
  /** At the Weir, where clouds and willows do what a vault does elsewhere (river.ts). Set together with `vault`. */
  river = false;
  /** The key light, which stands where `direction` says. */
  key: DirectionalLight | null = null;
  /** What each of the two paints on the floor, for the light it throws back up (dungeon.ts). */
  moonPools: Pool[] = []; sunPools: Pool[] = [];
  private air: DataTexture | null = null;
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
  private near: Uint8Array;
  private nearMoon: Uint8Array; private nearSun: Uint8Array;

  /** `side`: the largest level edge in metres. The texture is allocated once for that. */
  constructor(side = 128) {
    this.side = side;
    this.near = this.nearMoon = this.nearSun = new Uint8Array(side * side);
    const n = side * TEXELS;
    this.tex = new DataTexture(new Uint8Array(n * n * 4), n, n, RGBAFormat, UnsignedByteType);
    this.tex.minFilter = this.tex.magFilter = LinearFilter;
    this.tex.needsUpdate = true;
    this.size.value.set(side, side);
  }

  /** Out in the Long Field there is no vault: the sun is low, comes from the left, and reaches everywhere that is painted, past the edge of the plan as well. Before anything is built. */
  evening(moon: Vector3 | null = null) {
    if (moon) (this.direction.value as Vector3).copy(moon); else (this.direction.value as Vector3).set(-0.80, 0.50, 0.25).normalize(); // shader-ok: three fixed numbers
    { const L = this.direction.value as Vector3; (this.slide.value as Vector2).set(L.x / L.y, L.z / L.y); }
    this.open = true; this.everywhere = moon !== null;
  }
  private open = false; /** A moon over open fields: it falls on all of them, whatever the plan painted. */ private everywhere = false;
  /** The sun is low and there are rays in it (sunrays.ts). */ get rays() { return this.open && !this.white; }
  /** What the rays leave at a place of the ground, 0..1. */ lane(onFloor: N): N { return laneAt(onFloor, this.clock); }
  /** The Round lies open too, under a moon that stands low behind the roofs, so that every one of them, and whoever goes by, throws a long shadow over the snow. Before anything is built. */
  moonlit() {
    (this.direction.value as Vector3).set(-0.80, 0.74, -0.22).normalize(); // shader-ok: three fixed numbers
    { const L = this.direction.value as Vector3; (this.slide.value as Vector2).set(L.x / L.y, L.z / L.y); }
    this.open = this.white = true;
  }
  /** Whether it is the Round's sky: its cloud goes as the night does (dawn.ts, mood.ts). */ white = false;

  /** `d`: what the ground has been through goes into the three free channels (ground.ts). */
  paint(holes: SkyHole[], d: DungeonData) {
    const n = this.side * TEXELS, data = this.tex.image.data as Uint8Array;
    data.fill(0);
    this.till(d, data, n);
    if (this.vault) this.pierce(holes, d);
    else for (const h of holes) stamp(h, data, n, TEXELS, 4, 0);
    if (this.everywhere) for (let i = 0; i < data.length; i += 4) data[i] = Math.max(data[i]!, 176);
    if (this.white) this.breaks(data, n, d); else if (this.open) this.clouds(data, n);
    this.tex.needsUpdate = true;
    // Nobody stands past the edge of the plan, and a long narrow one leaves most of the sheet empty.
    if (!this.vault) this.survey(this.near, d);
  }
  /** The abbey's sheet: the moon in the first channel, the first sun in the second. */
  private pierce(holes: SkyHole[], d: DungeonData) {
    const n = this.side * FINE;
    if (!this.air) {
      this.air = new DataTexture(new Uint8Array(n * n * 2), n, n, RGFormat, UnsignedByteType);
      this.air.minFilter = LinearMipmapLinearFilter; this.air.magFilter = LinearFilter; this.air.generateMipmaps = true; this.air.unpackAlignment = 1;
      this.nearSun = new Uint8Array(this.side * this.side);
    }
    // From here on the moon stands where the abbey has it.
    this.turn((this.bySun.value as number) > 0.5, true);
    const data = this.air.image.data as Uint8Array, morning = this.own ? this.own.late(d) : this.river ? riverMorning(d, EAST) : morningWindows(d);
    data.fill(0);
    for (const h of (holes = this.own ? this.own.early(d, holes) : this.river ? riverMoon(holes, LEANING, d) : moonHoles(holes, LEANING, d))) stamp(h, data, n, FINE, 2, 0);
    for (const h of morning) stamp(h, data, n, FINE, 2, 1);
    this.air.needsUpdate = true;
    this.moonPools = this.strongest(pools(holes), d); this.sunPools = this.strongest(pools(morning), d);
    const by = this.bySun.value as number;
    this.turn(true); this.survey(this.nearSun, d); this.turn(false); this.survey(this.nearMoon, d); this.turn(by > 0.5);
  }
  /** Out of doors there are more of them than anybody could pay a light for: those over the river throw nothing back at anyone, and wet setts would turn white under a broad one. */
  private strongest(all: Pool[], d: DungeonData): Pool[] { return this.river ? all.filter((p) => d.roomOf[Math.floor(p.z) * d.w + Math.floor(p.x)]).sort((a, b) => b.share - a.share).slice(0, 34).map((p) => ({ ...p, share: Math.min(p.share, 0.8) })) : all; }
  private survey(near: Uint8Array, d: DungeonData) {
    near.fill(0);
    for (let z = 0; z < Math.min(this.side, d.h); z++) for (let x = 0; x < Math.min(this.side, d.w); x++) near[z * this.side + x] = this.reaches(x + 0.5, z + 0.5, 1.1, 3.2) ? 1 : 0;
  }
  /** Goes over from the moon to the sun or back. True when that is something new: who throws a shadow has then changed. */
  turn(sun: boolean, first = false): boolean {
    const by = sun ? 1 : 0, L = this.direction.value as Vector3;
    if (this.bySun.value === by && !first) return false;
    this.bySun.value = by; (this.which.value as Vector2).set(1 - by, by); L.copy(sun ? this.own?.second ?? EAST : this.own?.first ?? LEANING); (this.slide.value as Vector2).set(L.x / L.y, L.z / L.y); grainOf(L, this.grain.value as Vector2);
    this.near = sun ? this.nearSun : this.nearMoon;
    if (this.key) { this.key.position.copy(L).multiplyScalar(30); this.key.updateMatrixWorld(); }
    return true;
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

  /** Thin cloud before the moon: most of the ground has some of it, and where the cloud has torn it falls full. Into the Late House it only comes through the panes. */
  private breaks(data: Uint8Array, n: number, d: DungeonData) {
    const H = d.home ? d.rooms[d.home.room]! : null;
    for (let tz = 0; tz < n; tz++) for (let tx = 0; tx < n; tx++) {
      const x = tx / TEXELS, z = tz / TEXELS, u = x * 0.8 + z * 0.6, v = z * 0.8 - x * 0.6, k = Math.sin(u * 0.20 + Math.sin(v * 0.13) * 1.7) * Math.sin(v * 0.27 + Math.sin(u * 0.11 + 2) * 1.5), i = (tz * n + tx) * 4;
      data[i] = H && x > H.x - 5 && x < H.x + H.w + 5 && z > H.z - 5 && z < H.z + H.d + 5 ? data[i]! : Math.min(255, 74 + 100 * smooth(-0.35, 0.55, k) + data[i]! * 0.35);
    }
  }

  /** Whether something `r` wide and `h` tall at this spot can stand between a pool of moonlight and its hole. Slow: for loading only. */
  reaches(x: number, z: number, r: number, h: number): boolean {
    const L = this.direction.value as Vector3, k = 1 / Math.max(0.1, L.y), own = this.vault && this.air !== null, per = own ? FINE : TEXELS, n = this.side * per, data = (own ? this.air! : this.tex).image.data as Uint8Array, stride = own ? 2 : 4, at = own ? (this.bySun.value as number) : 0;
    for (let up = 0; up <= h; up += 0.5) for (let a = -1; a <= 1; a += 0.5) for (let b = -1; b <= 1; b += 0.5) {
      let tx = Math.floor((x - L.x * k * up + a * r) * per), tz = Math.floor((z - L.z * k * up + b * r) * per);
      if (this.open) { tx = Math.max(0, Math.min(n - 1, tx)); tz = Math.max(0, Math.min(n - 1, tz)); }
      if (tx >= 0 && tz >= 0 && tx < n && tz < n && data[(tz * n + tx) * stride + at]! > 6) return true;
    }
    return false;
  }
  /** The same for somebody on their feet, looked up. */
  shades(x: number, z: number): boolean { const cx = x | 0, cz = z | 0; return cx >= 0 && cz >= 0 && cx < this.side && cz < this.side && this.near[cz * this.side + cx] === 1; }

  /** Share of the key light that reaches a point, before character shadows. */
  opening(pos: N): N {
    return Fn(() => {
      const onFloor: N = pos.xz.sub(this.slide.mul(pos.y));
      if (this.vault) return this.falls(onFloor, 0);
      const open: N = (texture(this.tex, onFloor.div(this.size)) as N).level(0).r.mul(1.28);
      const seen: N = this.rays ? open.mul(this.everywhere ? laneAt(onFloor, this.clock).mul(1.10).add(0.22) : laneOnGround(onFloor, this.clock)) : open; // by night there is little else, so the lanes are deeper
      return tonight.area === AreaId.Field && tonight.id === 1 ? seen.mul(cloudShadow(onFloor, this.clock)) : seen;
    })();
  }
  /** The same for the abbey, for a place on the floor that has been slid down already, out of a coarser level of the sheet if asked. */
  falls(onFloor: N, level: N | number): N { return dot((texture(this.air!, onFloor.div(this.size)) as N).level(level).rg, this.which).mul(1.28); } // shader-ok: the size is set once and never zero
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

/** Paints one hole into channel `at` of a sheet with `per` texels to a metre. */
function stamp(h: SkyHole, data: Uint8Array, n: number, per: number, stride: number, at: number) {
  const c = Math.cos(h.rot), s = Math.sin(h.rot), reach = Math.hypot(h.w, h.d) / 2 + 1;
  for (let tz = Math.max(0, Math.floor((h.z - reach) * per)); tz < Math.min(n, (h.z + reach) * per); tz++) {
    for (let tx = Math.max(0, Math.floor((h.x - reach) * per)); tx < Math.min(n, (h.x + reach) * per); tx++) {
      const dx = (tx + 0.5) / per - h.x, dz = (tz + 0.5) / per - h.z;
      const u = (dx * c - dz * s) / (h.w / 2), v = (dx * s + dz * c) / (h.d / 2);
      const soft = 0.3 / Math.min(h.w, h.d) * 2;
      const edge = (d: number) => Math.min(1, Math.max(0, (1 - d) / soft + 0.5));
      let k: number;
      if (h.shape === 2) k = edge(Math.hypot(u, v));
      else if (h.shape === 1) {
        // A pair of pointed lights with a bar between them.
        const lane = Math.abs(Math.abs(u) - 0.5) * 2, tip = v < -0.35 ? Math.hypot(lane, (v + 0.35) / 0.65) : Math.max(lane, Math.abs(v));
        k = edge(tip * 1.12);
      } else if (h.shape === 6) {
        // Three panes across and as many down as it is long: a bar is a texel wide, and what falls past it is softer than the edge.
        const a = Math.abs(((u * 0.5 + 0.5) * 3 + 0.5) % 1 - 0.5) * h.w / 3, b = Math.abs(((v * 0.5 + 0.5) * Math.max(2, Math.round(h.d / 0.95)) + 0.5) % 1 - 0.5) * h.d / Math.max(2, Math.round(h.d / 0.95)), bar = smooth(0.0, 0.13, Math.min(Math.abs(u) > 0.9 ? 1 : a, Math.abs(v) > 0.95 ? 1 : b));
        k = edge(Math.max(Math.abs(u), Math.abs(v))) * (0.30 + 0.70 * bar);
      } else if (h.shape === 5) k = edge(v < -0.62 ? Math.hypot(u, (v + 0.62) / 0.38) : Math.max(Math.abs(u), Math.abs(v)));
      else k = edge(Math.max(Math.abs(u), Math.abs(v)));
      if (h.shape === 4) { const r = Math.hypot(u, v) + Math.sin(dx * 1.1 + h.x) * Math.sin(dz * 0.9 + h.z) * 0.16; k = Math.max(0, 1 - r); k = k * k * (3 - 2 * k) * 1.25; }
      if (h.shape === 3) k *= Math.abs(((dx * c - dz * s) / 0.55) % 1) > 0.32 && Math.abs(((dx * s + dz * c) / 0.55) % 1) > 0.32 ? 1 : 0.12;
      const i = (tz * n + tx) * stride + at;
      data[i] = Math.max(data[i]!, Math.min(255, k * h.strength * 200));
    }
  }
}
