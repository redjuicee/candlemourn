import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DataTexture, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh, NodeMaterial, OneFactor, OneMinusSrcAlphaFactor, RepeatWrapping, RGBAFormat, RGFormat, UnsignedByteType, Vector2, Vector4, ZeroFactor, type MeshStandardNodeMaterial } from 'three/webgpu';
import { Fn, attribute, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, dot, float, length, max, mix, mrt, property, reflect, saturate, sin, smoothstep, texture, uniform, varying, vec2, vec3, vec4 } from './tsl.ts';
import type { Game } from '../game/game.ts';
import { AreaId } from '../game/ids.ts';
import { JobId } from '../game/data/jobs.ts';
import { SEAGATE } from '../game/data/jobs2.ts';
import type { DungeonData } from '../world/types.ts';
import { Rng, clamp } from '../core/math.ts';
import type { Query } from '../core/ecs.ts';
import { Corpse, Fighter, Model, Motion, Transform } from '../game/components.ts';
import { waterAt } from '../game/water.ts';
import { RIVER, SUNK } from '../world/kit.ts';
import { solid } from './cheap.ts';
import { calm, relief } from './matter.ts';
import { pack } from './post/gloss.ts';
import type { View } from './view.ts';
import type { Sky } from './sky.ts';
import { flooded, shores } from './river.ts';
import { weirSunk } from '../world/paving_weir.ts';
import { tonight, weatherNow } from '../game/weather.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/** How far under the dry floor the water stands, and how far it goes down when it runs out: just below its bed. */
const TOP = -0.055, DOWN = SUNK + 0.05;
/** The Sea Gate: all of it is one water, which stands at the river's height at ebb and `DEEP` over the floor when the tide is in. */
const DEEP = SEAGATE.deep;
const tidal = (d: DungeonData) => d.job?.id === JobId.Gate;
/** The pond of rings round the camera: cells on a side (a power of two), metres to a cell. It wraps round, so it follows without being copied. */
const POND = 128, STEP = 0.24;
/** Metres a ring runs in a second, what is left of it after a sixtieth, and how steep a slope of 1 in the texture is. */
const SPEED = 2.1, FADE = 0.978, STEEP = 0.5;
/** Drops of rain on the pond in a sixtieth of a second. */
const DROPS = 5;
const windy = () => tonight.area === AreaId.Weir && tonight.id === 2;
/** Where the moon is seen in it: to the right and far, above whatever is being fought. */
const MOON: readonly [number, number, number] = [-0.40, 0.76, -0.51];

/** A tile of small waves as slopes, made once: some 60 sines that all fit the tile, short ones low. */
function waves(anisotropy: number): DataTexture {
  const n = 256, rng = new Rng(4711), sum = new Float32Array(n * n * 2), wave = new Float32Array(n), data = new Uint8Array(n * n * 2);
  for (let i = 0; i < n; i++) wave[i] = Math.cos((i / n) * Math.PI * 2);
  for (let k = 0; k < 60; k++) {
    const long = 2 + Math.pow(rng.next(), 1.6) * 17, a = rng.range(0, Math.PI * 2), kx = Math.round(Math.cos(a) * long), kz = Math.round(Math.sin(a) * long), q = Math.hypot(kx, kz), phase = rng.int(0, n - 1);
    if (q < 1) continue;
    const s = Math.pow(q, -0.8);
    for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) { const v = wave[(kx * x + kz * z + phase) & (n - 1)]! * s, o = (z * n + x) * 2; sum[o] = sum[o]! + (kx / q) * v; sum[o + 1] = sum[o + 1]! + (kz / q) * v; }
  }
  for (let i = 0; i < sum.length; i++) data[i] = clamp(sum[i]! * 42 + 128, 0, 255);
  const t = new DataTexture(data, n, n, RGFormat, UnsignedByteType);
  t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = anisotropy; t.needsUpdate = true;
  return t;
}

/**
 * All the water of a place in one draw: the river round everything, and what stands on the floors. It is dark, and says where it is
 * by what shines in it: the moon, and every flame that stands near. Bodies walking in it push a small sheet of
 * water on the main thread (16 000 cells, about a seventh of a millisecond a frame, and nothing while it lies still), which is read back as slopes.
 */
export class Water {
  private readonly mesh: Mesh;
  private readonly pond: DataTexture;
  private readonly slopes = new Uint8Array(POND * POND * 2);
  private now = new Float32Array(POND * POND);
  private was = new Float32Array(POND * POND);
  private readonly corner = new Int32Array(2);
  /** Time not yet run, and how much still moves. */
  private readonly state = new Float64Array(2);
  private readonly shore: DataTexture;
  /** The floor round it has gone down by itself (world/paving_weir.ts), so there is a shore and not a kerb. */ private readonly sunk: boolean;
  private readonly low = [uniform(new Vector4()), uniform(new Vector2())] as [N, N];
  private readonly focus = uniform(new Vector2()) as N;
  private readonly people: Query;

  constructor(v: View, g: Game, sky: Sky, d: DungeonData) {
    this.people = g.world.query(Transform, Motion, Fighter, Model); this.rains = weatherNow()?.falls === 'rain' && v.quality.tier !== 'low';
    this.pond = new DataTexture(this.slopes, POND, POND, RGFormat, UnsignedByteType);
    this.pond.wrapS = this.pond.wrapT = RepeatWrapping; this.pond.magFilter = this.pond.minFilter = LinearFilter; this.slopes.fill(128); this.pond.needsUpdate = true;
    this.sunk = weirSunk(d, d.area ?? 0); this.shore = this.sunk ? shores(d) : banks(d);
    this.mesh = new Mesh(sheet(d, this.sunk), this.material(v, sky, waves(Math.min(4, v.quality.anisotropy)), d));
    this.mesh.name = 'water'; this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false;
    v.scene.add(this.mesh);
    this.drifting = new Mesh(flotsam(d.area === AreaId.School), adrift(v, this.focus, d.area === AreaId.School));
    this.drifting.name = 'adrift'; this.drifting.frustumCulled = false; this.drifting.matrixAutoUpdate = false; this.drifting.receiveShadow = true;
    v.scene.add(this.drifting);
  }
  /** What the river carries: reeds, floats, leaves, and once in a while a hat. One draw, moved by the clock alone. */
  private readonly drifting: Mesh;
  get textures() { return [this.pond, this.shore]; }
  dispose(v: View) { v.scene.remove(this.drifting); this.drifting.geometry.dispose(); (this.drifting.material as NodeMaterial).dispose(); v.scene.remove(this.mesh); this.mesh.geometry.dispose(); (this.mesh.material as NodeMaterial).dispose(); this.pond.dispose(); this.shore.dispose(); }

  private material(v: View, sky: Sky, small: DataTexture, d: DungeonData): NodeMaterial {
    const m = new NodeMaterial(), t: N = v.time, plain = !v.quality.fullLighting, pale = d.area === AreaId.School;
    m.name = 'water';
    m.transparent = true; m.depthWrite = true; m.depthTest = true;
    // The picture's alpha belongs to the effects (Pipeline.notHero), so it stays as it is.
    m.blending = CustomBlending; m.blendEquation = AddEquation; m.blendSrc = OneFactor; m.blendDst = OneMinusSrcAlphaFactor; m.blendSrcAlpha = this.sunk && v.quality.ao ? OneFactor : ZeroFactor; m.blendDstAlpha = OneFactor; // above one it says how much of what stands about is to be seen in it (Pipeline.mirrorNode)
    const at: N = attribute('position', 'vec3'), zone: N = attribute('zone', 'float');
    const [a, b] = this.low;
    const world: N = Fn(() => {
      const is = (z: number): N => zone.sub(z).abs().lessThan(0.5).select(1, 0);
      const down: N = is(1).mul(a.x).add(is(2).mul(a.y)).add(is(3).mul(a.z)).add(is(4).mul(a.w)).add(is(5).mul(b.x));
      return vec3(at.x, at.y.sub(down.mul(DOWN)), at.z);
    })();
    m.vertexNode = cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(world, 1));
    const p: N = varying(world, 'vWaterAt'), river: N = varying(zone.lessThan(0.5).select(float(1), float(0)), 'vRiver');
    const told: N = property('vec4', 'gWater'), look: N = Fn(() => {
      const x: N = p.xz.toVar(), bank: N = texture(this.shore, x.div(vec2(d.w, d.h))).toVar(); // shader-ok: the size of the level
      // How near the edge is: close by, and within a stride.
      const near: N = mix(bank.x, bank.z, river).toVar(), wide: N = mix(bank.y, bank.w, river).toVar();
      // Laid out as the camera sees it, across and away, and longer across: so the light lies on it in strokes and not in nets.
      const lie: N = vec2(x.x.sub(x.y), x.x.add(x.y)).mul(Math.SQRT1_2).toVar();
      /** No moon is seen in it through rain. */ const rain = weatherNow()?.falls === 'rain';
      /** A high wind drives it. */ const by = windy() ? 3.4 : 1;
      const s1: N = texture(small, lie.mul(vec2(0.115, 0.215)).add(vec2(t.mul(0.011 * by), t.mul(0.019 * by)))).xy.sub(0.502);
      const s2: N = texture(small, lie.mul(vec2(0.31, 0.63)).add(vec2(t.mul(windy() ? 0.05 : -0.027), t.mul(0.021 * by)))).xy.sub(0.502).toVar();
      // From close by there is always something finer still on it, and that is what breaks the moon into sparks.
      const s3: N = this.sunk && !plain ? texture(small, lie.mul(vec2(0.93, 1.71)).add(vec2(t.mul(0.041 * by), t.mul(-0.055 * by)))).xy.sub(0.502) : null;
      const ring: N = texture(this.pond, x.div(POND * STEP)).xy.sub(0.502).mul(smoothstep(11.5, 14.6, max(x.x.sub(this.focus.x).abs(), x.y.sub(this.focus.y).abs())).oneMinus()).toVar();
      const own: N = s1.mul(windy() ? 0.44 : 0.25).add(s2.mul(windy() ? 0.30 : 0.18)).mul(mix(float(0.62), float(1), river)).toVar(); if (s3) own.addAssign(s3.mul(0.17));
      const slope: N = vec2(own.x.add(own.y), own.y.sub(own.x)).mul(Math.SQRT1_2).add(ring.mul(STEEP * 2)).toVar();
      const n: N = vec3(slope.x.negate(), 1, slope.y.negate()).toVar(); n.divAssign(length(n)); // shader-ok: its middle number is 1
      const V: N = cameraPosition.sub(p).toVar(); V.divAssign(max(length(V), 0.01));
      const nv: N = saturate(dot(n, V)).toVar(), gloss: N = nv.oneMinus().pow2().toVar(); gloss.assign(gloss.mul(gloss).mul(0.75).add(0.05));
      // The sky in it (over the school's river it is white all over): nearly black overhead, bottle green low down, and the moon behind thin cloud.
      const R: N = reflect(V.negate(), n).toVar(), to: N = saturate(dot(R, vec3(...unit(MOON)))).toVar(), to8: N = to.pow(20).toVar();
      const cloud: N = plain ? float(0.8) : sin(R.x.mul(9).add(R.z.mul(5))).mul(sin(R.z.mul(11).sub(R.x.mul(4)))).mul(0.25).add(0.75);
      const heaven: N = mix(pale ? vec3(1.05, 1.12, 1.13) : vec3(0.16, 0.40, 0.33), pale ? vec3(0.46, 0.52, 0.55) : vec3(0.035, 0.085, 0.085), saturate(R.y)).mul(cloud).mul(this.sunk ? 0.42 : 1).add((pale ? vec3(0.30, 0.33, 0.34) : vec3(0.42, 0.80, 0.68)).mul(to8.mul(mix(float(0.7), float(1.3), river))).mul(rain ? 0.45 : 1)).add(vec3(pale ? 0.04 : 0.86, pale ? 0.04 : 1.0, pale ? 0.04 : 0.86).mul(to.pow(700)).mul(mix(float(9), float(17), river)).mul(rain ? 0.08 : 1)).toVar();
      const inMoon: N = sky.opening(p).toVar(), fade: N = smoothstep(6, 22, length(x.sub(sky.focus))).oneMinus().mul(0.55).add(0.45);
      // Walls and banks stand in it upside down: a dark hem along every edge.
      const hem: N = smoothstep(0.1, 0.62, wide).mul(mix(float(0.45), float(0.8), river)).oneMinus().toVar();
      const shine: N = heaven.mul(gloss).mul(hem).mul(inMoon.mul(1.1).add(0.8)).mul(fade).toVar();
      const inside: N = (pale ? vec3(0.155, 0.168, 0.170) : vec3(0.10, 0.17, 0.17)).mul(fade).mul(sky.night).mul(0.42).add((pale ? vec3(0.80, 0.88, 0.88) : vec3(0.62, 0.95, 0.85)).mul(inMoon).mul(mix(float(0.55), float(0.3), river))).toVar();
      v.lights.forEach(p, { characters: true }, (l: N, light: N) => {
        const L: N = l.div(max(length(l), 0.02)).toVar(), H: N = L.add(V).toVar(); H.divAssign(max(length(H), 0.01));
        const nh: N = saturate(dot(n, H)).toVar(), k: N = nh.pow(plain ? 240 : 90).toVar();
        inside.addAssign(light.mul(saturate(L.y)).mul(0.30));
        // A bright heart and a long broken streak round it.
        shine.addAssign(light.mul(plain ? k.mul(0.5) : k.mul(0.10).add(k.mul(k).mul(k).mul(k).mul(k).mul(0.55))));
      });
      const silt: N = plain ? s1.x.add(0.502) : texture(small, x.mul(0.061)).x, scum: N = smoothstep(0.50, 0.60, near.add(silt.sub(0.5).mul(0.34)).add(s2.x.mul(0.2))).toVar();
      // Where it runs out between the stones it has a thin pale edge, broken, and what lies under it is seen until it is a hand deep.
      const under: N = saturate(float(0.725).sub(near).mul(1.38)).toVar(); if (this.sunk) scum.assign(mix(smoothstep(0.03, 0.09, under).mul(smoothstep(0.10, 0.26, under).oneMinus()).mul(smoothstep(0.42, 0.62, silt.add(s2.x.mul(0.35)))).mul(0.7), scum.mul(0.5), river));
      // Bottle green where light gets into it, tar where none does; a pale line of scum along its edges.
      const body: N = mix(pale ? vec3(0.090, 0.104, 0.108) : vec3(0.007, 0.032, 0.025), pale ? vec3(0.125, 0.138, 0.136) : vec3(0.016, 0.046, 0.032), smoothstep(0.15, 0.55, wide)).add(vec3(0.085, 0.125, 0.092).mul(scum));
      const deep: N = mix(mix(float(0.86), float(0.60), smoothstep(0.12, 0.6, near)), float(1), river).add(scum.mul(0.15)).toVar(); if (this.sunk) deep.assign(mix(smoothstep(0.0, 0.62, under).mul(0.72).add(0.22), float(1), river).add(scum.mul(0.2))); deep.assign(saturate(deep));
      // Smooth as it is, it is mostly what stands about it (post/ground.ts), and nothing shades it: it is dark by itself. Its small waves are seen in there at half their height.
      if (v.quality.ao) { const up: N = vec3(slope.x.mul(-0.5), 1, slope.y.mul(-0.5)).toVar(); told.assign(pack(cameraViewMatrix.mul(vec4(up.div(length(up)), 0)).xyz, float(0.1), float(0.04), float(0), float(2))); } // shader-ok: its middle number is 1
      return vec4(body.mul(inside).mul(deep).add(shine), deep);
    })();
    m.fragmentNode = v.quality.ao ? mrt({ output: look, gloss: told }) : look;
    return m;
  }

  /** `dt` in seconds of the picture. Nothing here makes anything. */
  frame(v: View, g: Game, dt: number) {
    const w = g.level.water, low = this.low[0].value as Vector4;
    if (tidal(g.dungeon)) { const h = w[0]!, up = Math.min(1, h * 8); (this.low[1].value as Vector2).set(-(RIVER + (-0.04 - RIVER) * up + (DEEP + 0.04) * Math.max(0, (h - 0.125) / 0.875)) / DOWN, 0); } else {
    low.set(1 - w[1]!, 1 - w[2]!, 1 - w[3]!, 1 - w[4]!); (this.low[1].value as Vector2).set(1 - w[5]!, 0); }
    // The middle of the picture lies a little ahead of what the camera looks at.
    const fx = v.focusX - 2, fz = v.focusZ - 2; (this.focus.value as Vector2).set(fx, fz);
    this.follow(Math.floor(fx / STEP) - POND / 2, Math.floor(fz / STEP) - POND / 2);
    const st = this.state;
    st[0] = Math.min(0.05, st[0]! + dt);
    let ran = false;
    while (st[0]! >= 1 / 60) { st[0] = st[0]! - 1 / 60; this.push(g); if (this.rains) this.drops(); if (st[1]! > 0) { this.run(); ran = true; } }
    if (ran) { this.write(); this.pond.needsUpdate = true; }
  }
  /** Rain on it, not in the simplest picture: so many drops in a second, wherever, each a small dent with a rim. Its own row of numbers, so that nobody else's are used up. */
  private readonly rains: boolean; private seed = 1;
  private drops() {
    const { now } = this, M = POND - 1;
    for (let i = 0; i < DROPS; i++) {
      this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
      const x = (this.seed >>> 9) & M, z = (this.seed >>> 18) & M, o = z * POND + x, by = 0.030 + ((this.seed >>> 25) & 7) * 0.006;
      now[o] = now[o]! - by; const a = z * POND + ((x + 1) & M), b = ((z + 1) & M) * POND + x; now[a] = now[a]! - by * 0.5; now[b] = now[b]! - by * 0.5;
    }
    this.state[1] = 240;
  }
  /** Clears the rows and columns the pond comes to stand on when it moves along. */
  private follow(x: number, z: number) {
    const c = this.corner, dx = x - c[0]!, dz = z - c[1]!, { now, was } = this, M = POND - 1;
    if (dx === 0 && dz === 0) return;
    c[0] = x; c[1] = z;
    if (Math.abs(dx) >= POND || Math.abs(dz) >= POND) { now.fill(0); was.fill(0); return; }
    for (let i = 0; i < Math.abs(dx); i++) { const k = (dx > 0 ? x + POND - 1 - i : x + i) & M; for (let j = 0; j < POND; j++) now[j * POND + k] = was[j * POND + k] = 0; }
    for (let i = 0; i < Math.abs(dz); i++) { const k = ((dz > 0 ? z + POND - 1 - i : z + i) & M) * POND; for (let j = 0; j < POND; j++) now[k + j] = was[k + j] = 0; }
  }
  /** Everybody who stands in it and moves lifts and drops the water where they are, twice a second. */
  private push(g: Game) {
    const { people, now, corner } = this, M = POND - 1, time = g.time;
    for (let i = 0; i < people.count; i++) {
      const e = people.ids[i]!, x = Transform.x[e]!, z = Transform.z[e]!, cx = Math.round(x / STEP), cz = Math.round(z / STEP);
      if (cx - corner[0]! < 2 || cz - corner[1]! < 2 || cx - corner[0]! > POND - 3 || cz - corner[1]! > POND - 3) continue;
      if (Model.hidden[e] || g.world.has(e, Corpse) || waterAt(g, x, z) < 0.15) continue;
      const mx = x - Transform.px[e]!, mz = z - Transform.pz[e]!, v = Math.min(5, Math.sqrt(mx * mx + mz * mz) * 60);
      // Somebody who only stands there still breathes.
      const by = (v > 0.15 ? 0.010 + v * 0.0075 : 0.0022) * Math.sin(time * (v > 0.15 ? 15 : 5) + e * 2.4);
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const o = ((cz + b) & M) * POND + ((cx + a) & M); now[o] = now[o]! + by * (a === 0 && b === 0 ? 1.6 : a === 0 || b === 0 ? 0.8 : 0.4); }
      this.state[1] = 240;
    }
  }
  private run() {
    const { now, was } = this, M = POND - 1, k = (SPEED / 60 / STEP) ** 2, own = (2 - 4 * k) * FADE, side = k * FADE;
    for (let z = 0; z < POND; z++) {
      const up = ((z - 1) & M) * POND, mid = z * POND, down = ((z + 1) & M) * POND;
      // Left, here and right are carried along, so each cell is read once.
      let left = now[mid + M]!, here = now[mid]!;
      for (let x = 0; x < POND; x++) {
        const right = now[mid + ((x + 1) & M)]!, to = here * own - was[mid + x]! * FADE + side * (now[up + x]! + now[down + x]! + left + right);
        // Numbers next to nothing take a processor ten times as long as nothing.
        was[mid + x] = to < 1e-7 && to > -1e-7 ? 0 : to;
        left = here; here = right;
      }
    }
    this.now = was; this.was = now; this.state[1] = this.state[1]! - 1;
  }
  private write() {
    const { now, slopes } = this, M = POND - 1, k = 127 / STEEP / (2 * STEP);
    for (let z = 0; z < POND; z++) {
      const up = ((z - 1) & M) * POND, mid = z * POND, down = ((z + 1) & M) * POND;
      for (let x = 0; x < POND; x++) {
        const a = (now[mid + ((x + 1) & M)]! - now[mid + ((x - 1) & M)]!) * k + 128, b = (now[down + x]! - now[up + x]!) * k + 128, o = (mid + x) * 2;
        slopes[o] = a < 0 ? 0 : a > 255 ? 255 : a; slopes[o + 1] = b < 0 ? 0 : b > 255 ? 255 : b;
      }
    }
  }
}
function unit(v: readonly [number, number, number]): [number, number, number] { const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; }

/** How many of them there are round the camera, on a square of how many metres, and how fast the river goes. It goes nowhere quickly: every sluice is shut. */
const THINGS = 104, ROUND = 44, GOES = 0.22;
/** Where each of them is comes from two numbers of its own and the clock; past the edge of the square it comes in again on the other side. */
function adrift(v: View, focus: N, corks: boolean): MeshStandardNodeMaterial {
  const m = solid(v.quality), t: N = v.time, at: N = attribute('position', 'vec3'), up: N = attribute('normal', 'vec3'), own: N = attribute('own', 'vec4'), kind: N = attribute('kind', 'float');
  m.name = 'adrift';
  const turn: N = own.z.mul(6.2832).add(sin(t.mul(0.21).add(own.w.mul(40))).mul(0.9)).add(t.mul(own.w.sub(0.5)).mul(0.1)).toVar(), c: N = turn.cos(), s: N = turn.sin();
  const round = (a: N): N => vec3(a.x.mul(c).add(a.z.mul(s)), a.y, a.z.mul(c).sub(a.x.mul(s)));
  m.positionNode = Fn(() => {
    const go: N = own.xy.mul(ROUND).add(vec2(0.55, 0.84).mul(t.mul(own.w.mul(0.5).add(0.75)).mul(windy() ? GOES * 2.6 : GOES))).add(vec2(sin(t.mul(0.13).add(own.z.mul(9))), sin(t.mul(0.11).add(own.w.mul(17)))).mul(0.5)).sub(focus).toVar();
    const p: N = go.sub(go.div(ROUND).floor().mul(ROUND)).sub(ROUND / 2).toVar();
    const mine: N = kind.sub(own.w.mul(4.35).floor()).abs().lessThan(0.5).select(float(1), float(0)), size: N = own.z.mul(0.6).add(1.15).mul(mine);
    const q: N = round(at.mul(size));
    return vec3(p.x.add(focus.x).add(q.x), q.y.add(RIVER).add(sin(t.mul(1.3).add(own.z.mul(30))).mul(0.018)).sub(mine.oneMinus()), p.y.add(focus.y).add(q.z));
  })();
  // Reed, bark and felt have a grain that lies in the thing itself; what the river has reached shines, what stands out of it is dry.
  const on: N = varying(at, 'vAdriftOn'), dull: N = varying(kind.sub(1).abs().lessThan(0.5).select(float(corks ? 0.85 : 0.12), float(0.62)), 'vAdriftDull'), hair: N = sin(on.x.mul(97).add(sin(on.z.mul(31)).mul(1.7))).mul(sin(on.z.mul(43).sub(on.x.mul(19)))).toVar(), low: N = smoothstep(0.0, 0.05, on.y).oneMinus();
  m.normalNode = relief(varying(cameraViewMatrix.mul(vec4(round(up), 0)).xyz, 'vAdriftUp').normalize(), hair.mul(smoothstep(0.3, 0.6, dull)).mul(0.0035)); // shader-ok: a turned unit vector
  m.colorNode = varying(attribute('tint', 'vec3'), 'vAdriftTint').mul(hair.mul(smoothstep(0.3, 0.6, dull)).mul(0.14).add(1));
  m.roughnessNode = calm(mix(dull, dull.min(0.28), low.mul(0.8))); m.metalnessNode = float(0);
  return m;
}
/** Kinds, all in one model and each copy showing its own: 0 a few broken reeds, 1 a glass float in its net (at the school a cork on its line), 2 willow leaves, 3 a branch, 4 a hat. */
function flotsam(corks: boolean): InstancedBufferGeometry {
  const at: number[] = [], up: number[] = [], tint: number[] = [], kind: number[] = [], idx: number[] = [], rng = new Rng(616);
  const corner = (x: number, y: number, z: number, nx: number, ny: number, nz: number, c: readonly number[], k: number) => { const l = Math.hypot(nx, ny, nz) || 1; at.push(x, y, z); up.push(nx / l, ny / l, nz / l); tint.push(c[0]!, c[1]!, c[2]!); kind.push(k); return at.length / 3 - 1; };
  /** A stick lying in the water: a roof of two sides. */
  const stick = (x0: number, z0: number, x1: number, z1: number, w: number, h: number, c: readonly number[], k: number) => {
    const l = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / l, nz = (x1 - x0) / l, n = [-1, 1].map((s) => [corner(x0 + nx * w * s, -0.03, z0 + nz * w * s, nx * s, 0.5, nz * s, c, k), corner(x1 + nx * w * 0.5 * s, -0.03, z1 + nz * w * 0.5 * s, nx * s, 0.5, nz * s, c, k)]), a = corner(x0, h, z0, 0, 1, 0, c, k), b = corner(x1, h * 0.7, z1, 0, 1, 0, c, k);
    idx.push(n[0]![0]!, a, b, n[0]![0]!, b, n[0]![1]!, n[1]![0]!, b, a, n[1]![0]!, n[1]![1]!, b);
  };
  /** Rings one over the other: radius, height, colour. */
  const dome = (rings: readonly (readonly [number, number, readonly number[]])[], k: number) => {
    const N = 12, first = at.length / 3;
    rings.forEach(([r, y], i) => { const below = rings[Math.max(0, i - 1)]!, above = rings[Math.min(rings.length - 1, i + 1)]!, slope = below[0] - above[0], rise = above[1] - below[1]; for (let j = 0; j < N; j++) { const a = (j / N) * Math.PI * 2; corner(Math.sin(a) * r, y, Math.cos(a) * r, Math.sin(a) * rise, Math.max(slope, 0.001), Math.cos(a) * rise, rings[i]![2], k); } });
    for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < N; j++) { const a = first + i * N + j, b = first + i * N + ((j + 1) % N); idx.push(a, b, b + N, a, b + N, a + N); }
  };
  const REED = [0.33, 0.27, 0.13], DARK = [0.27, 0.26, 0.10], GLASS = corks ? [0.20, 0.135, 0.085] : [0.018, 0.085, 0.052], ROPE = [0.48, 0.38, 0.22], LEAF = corks ? [0.44, 0.30, 0.11] : [0.13, 0.135, 0.045], BARK = [0.22, 0.165, 0.11], FELT = [0.30, 0.20, 0.115], BAND = [0.52, 0.42, 0.24];
  for (let i = 0; i < 5; i++) { const a = rng.range(-0.3, 0.3), x = rng.range(-0.12, 0.12), z = rng.range(-0.3, 0.1); stick(x, z, x + Math.sin(a) * 0.9, z + Math.cos(a) * 0.9, 0.034, 0.03, i % 3 ? REED : DARK, 0); }
  dome([[0.17, -0.06, GLASS], [0.17, 0.05, GLASS], [0.12, 0.13, GLASS], [0.05, 0.17, ROPE], [0.0, 0.18, ROPE]], 1); stick(0.1, 0.1, 0.55, 0.4, 0.016, 0.015, ROPE, 1);
  for (let i = 0; i < 9; i++) { const a = rng.range(0, 6.28), x = rng.range(-0.45, 0.45), z = rng.range(-0.45, 0.45); stick(x, z, x + Math.sin(a) * 0.2, z + Math.cos(a) * 0.2, 0.05, 0.016, i % 4 ? LEAF : REED, 2); }
  stick(-0.7, 0, 0.75, 0.1, 0.055, 0.07, BARK, 3); stick(0.05, 0.04, 0.42, 0.42, 0.026, 0.04, BARK, 3); stick(-0.25, 0.02, -0.05, -0.36, 0.022, 0.03, BARK, 3);
  dome([[0.19, 0.0, FELT], [0.185, 0.02, FELT], [0.11, 0.028, FELT], [0.107, 0.05, BAND], [0.10, 0.095, FELT], [0.06, 0.115, FELT], [0.0, 0.10, FELT]], 4);
  const g = new InstancedBufferGeometry(), own = new Float32Array(THINGS * 4);
  for (let i = 0; i < THINGS; i++) { own[i * 4] = rng.next(); own[i * 4 + 1] = rng.next(); own[i * 4 + 2] = rng.next(); own[i * 4 + 3] = (i + 0.5) / THINGS; }
  g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(up), 3)); g.setAttribute('tint', new BufferAttribute(new Float32Array(tint), 3)); g.setAttribute('kind', new BufferAttribute(new Float32Array(kind), 1));
  g.setAttribute('own', new InstancedBufferAttribute(own, 4)); g.setIndex(idx); g.instanceCount = THINGS;
  return g;
}

/** The river as one big square, and a square for every stretch of flooded floor along x. */
function sheet(d: DungeonData, sunk: boolean): BufferGeometry {
  const at: number[] = [], zone: number[] = [], idx: number[] = [], w = sunk ? flooded(d) : d.water!, quad = (x0: number, z0: number, x1: number, z1: number, y: number, z: number) => {
    const o = at.length / 3; at.push(x0, y, z0, x0, y, z1, x1, y, z1, x1, y, z0); zone.push(z, z, z, z); idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  if (tidal(d)) quad(-40, -40, d.w + 40, d.h + 40, 0, 5); else {
  for (let z = 0; z < d.h; z++) for (let x = 0; x < d.w; x++) { const k = w[z * d.w + x]!; if (!k) continue; let e = x + 1; while (e < d.w && w[z * d.w + e] === k) e++; quad(x, z, e, z + 1, TOP, k); x = e - 1; }
  quad(-40, -40, d.w + 40, d.h + 40, RIVER, 0); }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); g.setAttribute('zone', new BufferAttribute(new Float32Array(zone), 1)); g.setIndex(idx);
  return g;
}
/** Per metre: how much dry floor is near water that stands on floors (close by, within a stride), and how much floor of any kind is near the river. */
function banks(d: DungeonData): DataTexture {
  const { w, h } = d, wet = d.water!, data = new Uint8Array(w * h * 4);
  for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) {
    let dry = 0, land = 0, all = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const X = clamp(x + a, 0, w - 1), Z = clamp(z + b, 0, h - 1), k = a === 0 && b === 0 ? 2 : 1;
      all += k; dry += wet[Z * w + X] ? 0 : k; land += d.roomOf[Z * w + X] ? k : 0;
    }
    const c = z * w + x, o = c * 4;
    // The tide has no shore but the walls.
    if (tidal(d)) { data[o] = d.roomOf[c] ? 0 : 255; data[o + 1] = 255 - (land / all) * 255; data[o + 2] = 0; data[o + 3] = 0; continue; }
    data[o] = wet[c] ? 0 : 255; data[o + 1] = (dry / all) * 255; data[o + 2] = d.roomOf[c] ? 255 : 0; data[o + 3] = (land / all) * 255;
  }
  const t = new DataTexture(data, w, h, RGBAFormat, UnsignedByteType);
  t.magFilter = t.minFilter = LinearFilter; t.needsUpdate = true;
  return t;
}
