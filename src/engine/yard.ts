import { BufferAttribute, BufferGeometry, DataTexture, DoubleSide, Group, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshBasicNodeMaterial, RGBAFormat, UnsignedByteType, Vector2 } from 'three/webgpu';
import { Fn, attribute, cameraPosition, cross, dFdx, dFdy, dot, exp, float, floor, fract, length, max, mix, positionGeometry, positionWorld, pow, saturate, select, sin, smoothstep, sqrt, texture, uniform, varying, vec2, vec3, vec4 } from './tsl.ts';
import { AreaId } from '../game/ids.ts';
import { DOOR } from '../world/homespots.ts';
import type { DungeonData } from '../world/types.ts';
import { MOON_AT, REACH, TURNS, YARD, type Yard, type YardMesh, type YardState } from '../world/yard.ts';
import { LEAVES } from '../world/yardleaves.ts';
import { Around } from './around.ts';
import type { Quality } from './quality.ts';
import type { Surfaces } from './surfaces.ts';
import type { View } from './view.ts';
import { YardRain } from './yardrain.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/** What the kit has of the garden, and this has drawn anew. */
export const TILLED_HERE = /^house_(plot|sprouts|beans|bloom)$/;
interface Made { yard: Yard; leaves: Uint8Array }
let made: Made | null = null, coming: Promise<void> | null = null, key = '';

/** Makes the yard of this evening in a worker of its own (world/yard.ts), while everything else arrives. Once for a page: the house does not change while one is in it. */
export function beginYard(d: DungeonData, area: number) {
  if (!d.home || d.notice || typeof Worker === 'undefined') return; const has = (n: string) => d.pieceNames.includes(n);
  const state: YardState = { white: area === AreaId.Snow, garden: !has('house_plot') ? 0 : has('house_bloom') ? 3 : has('house_beans') ? 2 : 1 }, k = JSON.stringify(state); if (k === key) return; key = k; made = null;
  coming = new Promise((ok) => {
    const w = new Worker(new URL('./yard.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<Made>) => { made = e.data; ok(); w.terminate(); }; w.onerror = () => { console.warn('the yard could not be laid'); ok(); w.terminate(); };
    w.postMessage(state);
  });
}
export const yardCame = (): Promise<void> => coming ?? Promise.resolve();

/** What the moon, the windows and the night are worth, and how bright the picture of each shared layer is on the average: so that a colour laid down in the yard is the colour one sees. */
const MOON = [0.47, 0.65, 1.0] as const, WINDOW = [3.3, 1.42, 0.44] as const;
/** And the night, which comes from the pictures of what is all round, like everywhere else (around.ts): in their units. */
const ROUND = [0.258, 0.224, 0.233] as const;
/** What the windows are worth on whatever is green: a leaf under a lamp stays a leaf, only warmer. All red, it would be straw. */
const ON_GREEN = [1.34, 1.62, 0.50] as const;
const MEAN = [0.115, 0.085, 0.135, 0.060, 0.40, 0.040, 0.045, 0.30] as const;

export class YardView {
  readonly group = new Group(); readonly textures: DataTexture[];
  private readonly clock = uniform(0) as N; private readonly fire = uniform(1) as N; private readonly at = uniform(new Vector2()) as N;
  private readonly parts: { dispose(): void }[] = [];
  /** What comes to it from everywhere that is neither moon nor window. */ private readonly around = new Around();
  /** What comes down on it: at the Round it is snow, and the cheapest picture has none. */ private readonly rain: YardRain | null = null;
  static of(d: DungeonData, v: View, s: Surfaces, area: number, around: Around): YardView | null { return made && d.home && !d.notice && !s.generated ? new YardView(made, d, v, s, area, around) : null; }
  private constructor({ yard, leaves }: Made, d: DungeonData, v: View, s: Surfaces, area: number, around: Around) {
    const q = v.quality;
    const picture = (data: Uint8Array, w: number, h: number, small: boolean) => { const t = new DataTexture(data as Uint8Array<ArrayBuffer>, w, h, RGBAFormat, UnsignedByteType); t.magFilter = LinearFilter; t.minFilter = small ? LinearMipmapLinearFilter : LinearFilter; t.generateMipmaps = small; t.needsUpdate = true; return t; };
    const sheet = picture(yard.sheet, yard.w, yard.h, false), cut = picture(leaves, LEAVES, LEAVES, true); this.textures = [sheet, cut];
    const ox = d.home!.mat.x - DOOR.x, oz = d.home!.mat.z - 1.35, white = area === AreaId.Snow; (this.at.value as Vector2).set(ox, oz);
    this.parts.push(this.around); void this.around.stay(around, white ? 'snow' : 'road').catch((e: unknown) => { console.warn('no surroundings for the yard', e); });
    const lay = (m: YardMesh, mat: MeshBasicNodeMaterial, name: string) => {
      const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(m.position, 4, true)); g.setAttribute('normal', new BufferAttribute(m.normal, 4, true)); g.setAttribute('uv', new BufferAttribute(m.uv, 2, true)); g.setAttribute('tint', new BufferAttribute(m.tint, 4, true)); g.setAttribute('lit', new BufferAttribute(m.light, 4, true)); g.setIndex(new BufferAttribute(m.index, 1));
      const mesh = new Mesh(g, mat); mesh.name = name; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = false; mesh.matrixAutoUpdate = false; mesh.position.set(ox, 0, oz); mesh.scale.setScalar(REACH); mesh.updateMatrix(); this.group.add(mesh); this.parts.push(g, mat); return mesh;
    };
    lay(yard.solid, this.stones(q, s, sheet, white), 'yard'); lay(yard.leaves, this.green(cut, white), 'yard leaves');
    if (!white && q.tier !== 'low') { this.rain = new YardRain(v, sheet, ox, oz); v.fxScene.add(this.rain.mesh); this.parts.push(this.rain); }
  }
  show(on: boolean) { this.group.visible = on; if (this.rain) this.rain.mesh.visible = on; }
  /** Before the picture: the time, and how the fire burns behind the windows. */
  frame(v: View) { const time = v.time.value; this.clock.value = time; this.rain?.frame(v, time); this.fire.value = 1 + 0.05 * Math.sin(time * 7.3) * Math.sin(time * 3.1) + 0.03 * Math.sin(time * 13.7); }
  dispose() { this.rain?.mesh.removeFromParent(); for (const p of this.parts) p.dispose(); for (const t of this.textures) t.dispose(); }

  /** Everything hard: setts, walls, wood, the washing. Three readings of the shared layers and one of the sheet. */
  private stones(q: Quality, { albedo, normal, orm, soft }: Surfaces, sheet: DataTexture, white: boolean): MeshBasicNodeMaterial {
    const m = new MeshBasicNodeMaterial(); m.name = 'yard'; m.side = DoubleSide; m.fog = false;
    m.outputNode = Fn(() => {
      const st: N = varying(attribute('uv', 'vec2').mul(TURNS), 'vYardUv'), tint: N = varying(attribute('tint', 'vec4'), 'vYardTint'), lit: N = varying(attribute('lit', 'vec4'), 'vYardLit'), p: N = positionWorld, layerAt: N = tint.w.mul(255), layer: N = layerAt.add(0.5).floor().toInt(), kind: N = lit.w.mul(255 / 50);
      const is = (k: number): N => saturate(kind.sub(k).abs().mul(4).oneMinus()), ground: N = is(1).toVar(), burns: N = is(2), cloth: N = is(3).toVar(), dry: N = is(5);
      const n: N = varying(attribute('normal', 'vec4').xyz, 'vYardWay').toVar(); n.divAssign(max(length(n), 0.01));
      const from = p.xz.sub(this.at).toVar() as N, s: N = (texture(sheet, from.sub(vec2(YARD.x0, YARD.z0)).div(vec2(YARD.x1 - YARD.x0, YARD.z1 - YARD.z0))) as N).level(0).toVar(); // shader-ok: a fixed size
      const read: N = (texture(albedo, st) as N).depth(layer).rgb.toVar(), rough: N = (texture(orm, st) as N).depth(layer).bias(soft).toVar(), lum: N = dot(read, vec3(0.3, 0.55, 0.15)).toVar();
      let mean: N = float(MEAN[0]); for (let i = 1; i < MEAN.length; i++) mean = select(layerAt.greaterThan(i - 0.5), float(MEAN[i]!), mean);
      const grain: N = lum.div(varying(mean, 'vYardMean')).clamp(0.12, 2.6).toVar(), own: N = tint.xyz.mul(tint.xyz).toVar(), bare: N = saturate(layerAt.sub(3).abs().mul(4).oneMinus()).mul(ground).toVar(); // shader-ok: none of MEAN is zero
      grain.assign(mix(grain, grain.mul(0.18).add(0.80), bare));
      const c: N = own.mul(grain).mul(mix(vec3(1), read.div(max(lum, 0.004)), 0.35)).toVar(), water: N = s.b.mul(ground).toVar(), green: N = smoothstep(0.25, 0.75, s.a.add(rough.r.sub(0.7).mul(-0.9))).mul(ground).toVar();
      // Moss between the stones, and turf where there are none.
      const patch: N = sin(from.x.mul(1.1).add(sin(from.y.mul(0.9)).mul(2.1))).mul(sin(from.y.mul(1.7).add(sin(from.x.mul(0.7)).mul(1.6)))).mul(0.5).add(0.5); c.assign(mix(c, mix(vec3(0.030, 0.044, 0.014), vec3(0.052, 0.050, 0.022), patch).mul(grain.mul(0.35).add(0.6)), green.mul(0.92)));
      const open: N = lit.z.mul(mix(rough.r, float(1), bare.mul(0.8)).mul(0.7).add(0.3)).toVar(), moon: N = mix(lit.x, s.r, ground).toVar(), warm: N = mix(lit.y, s.g, ground).mul(255 / 128).toVar();
      // The picture's own relief, turned into the world.
      if (q.detail) {
        const t: N = (texture(normal, st) as N).depth(layer).bias(soft).xyz.mul(2).sub(1).toVar(), q0: N = dFdx(p).toVar(), q1: N = dFdy(p).toVar(), s0: N = dFdx(st).toVar(), s1: N = dFdy(st).toVar(), a: N = cross(q1, n).toVar(), b: N = cross(n, q0).toVar(), T: N = a.mul(s0.x).add(b.mul(s1.x)).toVar(), B: N = a.mul(s0.y).add(b.mul(s1.y)).toVar(), det: N = max(dot(T, T), dot(B, B)), l: N = select(det.greaterThan(1e-20), float(1).div(sqrt(max(det, 1e-20))), float(0)), flat: N = water.add(cloth.mul(0.6)).add(max(green, bare).mul(0.9)).min(1).oneMinus().toVar();
        n.addAssign(T.mul(t.x.mul(l)).add(B.mul(t.y.mul(l))).mul(flat).mul(0.85)); n.divAssign(max(length(n), 0.05));
      }
      const wet: N = float(white ? 0.25 : 0.75).mul(max(cloth, dry).oneMinus()).toVar(), gloss: N = saturate(float(1.05).sub(rough.g)).mul(0.7).add(wet.mul(0.35)).mul(max(green.mul(0.7), dry.mul(0.85)).oneMinus()).toVar();
      c.mulAssign(wet.mul(0.28).oneMinus());
      const pool: N = max(smoothstep(0.30, 0.62, water.add(rough.r.oneMinus().mul(0.35)).sub(n.y.oneMinus().mul(0.5))).mul(water.greaterThan(0.02).select(float(1), float(0))), is(4)).toVar(), stands: N = vec3(0, 1, 0).toVar();
      if (white) { // Snow lies on whatever looks up, thin where people go and thick on the grass; the puddles are ice.
        const deep: N = smoothstep(0.35, 0.72, n.y.add(grain.sub(1).mul(0.18)).add(ground.mul(green.mul(0.9).add(sin(p.x.mul(1.7).add(sin(p.z.mul(1.3)).mul(2))).mul(sin(p.z.mul(1.9))).mul(0.28)).sub(0.42)))).mul(pool.mul(0.8).oneMinus()).mul(burns.oneMinus()).toVar();
        c.assign(mix(c, vec3(0.098, 0.121, 0.164).mul(grain.mul(0.14).add(0.86)), deep)); open.assign(mix(open, lit.z, deep)); gloss.mulAssign(deep.mul(0.7).oneMinus()); green.mulAssign(deep.oneMinus());
      } else { // Rain on the water: rings, two to every hand's breadth and a half.
        for (const [size, late] of [[0.42, 0], [0.31, 0.5]] as const) {
          const cell: N = from.div(size).toVar(), id: N = floor(cell).toVar(), by: N = fract(sin(dot(id, vec2(12.9898, 78.233)).add(late * 9)).mul(43758.547)).toVar(), t: N = fract(this.clock.mul(0.9).add(by).add(late)).toVar(), mid: N = fract(cell).sub(vec2(by.mul(0.4).add(0.3), fract(by.mul(7.1)).mul(0.4).add(0.3))).mul(size).toVar(), r: N = max(length(mid), 0.002).toVar(), wave: N = sin(r.sub(t.mul(size * 0.42)).mul(210)).mul(exp(r.sub(t.mul(size * 0.42)).abs().mul(-70))).mul(t.oneMinus()).toVar(); // shader-ok: two fixed sizes, and r is never zero
          stands.addAssign(vec3(mid.x, 0, mid.y).div(r).mul(wave.mul(0.35)));
        }
        stands.divAssign(max(length(stands), 0.5));
      }
      n.assign(mix(n, stands, pool)); n.divAssign(max(length(n), 0.05)); c.assign(mix(c, vec3(0.006, 0.008, 0.010), pool.mul(0.82))); gloss.assign(mix(gloss, float(1), pool)); open.assign(mix(open, float(1), pool.mul(0.6)));

      const V: N = cameraPosition.sub(p).toVar(); V.divAssign(max(length(V), 0.1));
      const L: N = vec3(...MOON_AT), house: N = vec3(from.x.clamp(0, 12).sub(from.x), float(1.9).sub(p.y), from.y.clamp(0, 10).sub(from.y)).toVar(); house.divAssign(max(length(house), 0.1));
      // Linen lets light through: it is as bright from behind as from before.
      const shine = (l: N, floor_: N): N => { const k: N = dot(n, l); return mix(saturate(k.mul(floor_.oneMinus()).add(floor_)), k.abs().mul(0.35).add(0.50), cloth); }, power: N = mix(float(9), float(260), gloss.mul(gloss)).toVar();
      const glint = (l: N): N => { const h: N = l.add(V).toVar(); return pow(saturate(dot(n, h.div(max(length(h), 0.05)))).max(1e-3), power).mul(power.mul(0.045).add(0.10)).mul(gloss.mul(gloss).mul(0.6).add(0.02)).min(mix(float(1.6), float(0.34), pool)); };
      const round: N = vec3(...ROUND), night: N = this.around.falls(n).mul(round).toVar(), glow: N = vec3(...WINDOW).mul(this.fire).toVar();
      const out: N = c.mul(open).mul(vec3(...MOON).mul(moon.mul(shine(L, float(0.0))).mul(1.45)).add(mix(glow, vec3(...ON_GREEN).mul(this.fire), green.mul(0.9)).mul(warm.mul(shine(house, float(0.45))).mul(1.5))).add(night.mul(1.5))).toVar();
      out.addAssign(vec3(...MOON).mul(glint(L).mul(moon).mul(open).mul(0.42))); out.addAssign(glow.mul(glint(house).mul(warm).mul(open).mul(0.30)));
      // What is wet has the sky in it, and standing water all of it, more the flatter one looks. The picture slides as one walks, or it would be stuck to the glass.
      const nv: N = dot(n, V).toVar(), face: N = nv.clamp(0, 1).oneMinus().toVar(), back: N = face.mul(face).mul(face).mul(0.9).add(0.055).toVar(), way: N = n.mul(nv.max(0).mul(2)).sub(V).add(vec3(sin(p.x.mul(0.45)), 0, sin(p.z.mul(0.45))).mul(0.16));
      const seen: N = this.around.mirrored(way, mix(gloss.mul(0.75).oneMinus(), float(0.1), pool)).mul(round).toVar();
      out.addAssign(seen.mul(back).mul(mix(gloss.mul(gloss).mul(open).mul(0.5), float(2.0), pool)).mul(burns.oneMinus()));
      if (!white) out.addAssign(vec3(0.16, 0.22, 0.33).mul(stands.x.add(stands.z).abs().mul(1.6).min(0.6)).mul(pool).mul(moon.mul(0.7).add(0.3)));
      out.addAssign(own.mul(burns).mul(this.fire).mul(7)); out.mulAssign(this.away(from, white ? 0.78 : 1)); // the snow must not outshine the room
      return vec4(out.max(0), q.ao ? pool.mul(0.9).add(1) : float(1));
    })();
    return m;
  }
  /** Out towards the hedge the night has it. */
  private away(from: N, much = 1): N { const d: N = max(max(from.x.negate(), from.x.sub(12)), max(from.y.negate(), from.y.sub(10))); return smoothstep(6.0, 10.6, d).mul(0.84).oneMinus().mul(much); }

  /** Whatever is a leaf: cards, lit as the bush is there, that move a little. */
  private green(cut: DataTexture, white: boolean): MeshBasicNodeMaterial {
    const m = new MeshBasicNodeMaterial(); m.name = 'yard leaves'; m.side = DoubleSide; m.fog = false;
    const way: N = attribute('normal', 'vec4'), g: N = positionGeometry.mul(REACH), t: N = this.clock, sway: N = max(way.w, 0);
    m.positionNode = positionGeometry.add(vec3(sin(t.mul(1.3).add(g.x.mul(1.9)).add(g.z.mul(1.1))).add(sin(t.mul(2.9).add(g.z.mul(5.3)).add(g.x.mul(3.1))).mul(0.4)), 0, sin(t.mul(1.1).add(g.z.mul(2.3))).mul(0.6)).mul(sway).mul(0.018 / REACH));
    m.outputNode = Fn(() => {
      const s: N = (texture(cut, varying(attribute('uv', 'vec2').mul(TURNS), 'vLeafUv')) as N).toVar(), tint: N = varying(attribute('tint', 'vec4').xyz, 'vLeafTint'), lit: N = varying(attribute('lit', 'vec4'), 'vLeafLit'), n: N = varying(way.xyz, 'vLeafWay').toVar(), p: N = positionWorld, from: N = p.xz.sub(this.at).toVar();
      n.divAssign(max(length(n), 0.05)); const own: N = tint.mul(tint), leaf: N = mix(vec3(0.045, 0.075, 0.022), vec3(0.165, 0.150, 0.045), s.g).mul(dot(own, vec3(0.3, 0.6, 0.1)).mul(9).add(0.1));
      const c: N = mix(mix(leaf, own, 0.55), own.mul(1.25), s.b).mul(s.r.mul(2.1)).toVar(); if (white) c.assign(mix(c, vec3(0.092, 0.112, 0.148).mul(s.r.mul(0.9).add(0.45)), smoothstep(0.52, 0.86, n.y.add(s.r.sub(0.45).mul(0.6)))));
      const L: N = vec3(...MOON_AT), house: N = vec3(from.x.clamp(0, 12).sub(from.x), float(1.7).sub(p.y), from.y.clamp(0, 10).sub(from.y)).toVar(); house.divAssign(max(length(house), 0.1));
      const thin: N = s.r.sub(0.3).max(0).mul(0.5);
      const V: N = cameraPosition.sub(p).toVar(); V.divAssign(max(length(V), 0.1)); const h: N = L.add(V).toVar(), wet: N = pow(saturate(dot(n, h.div(max(length(h), 0.05)))).max(1e-3), 14).mul(white ? 0.02 : 0.10).mul(s.r);
      const out: N = c.mul(vec3(...MOON).mul(lit.x.mul(saturate(dot(n, L)).mul(0.8).add(0.2).add(thin)).mul(1.7)).add(mix(vec3(...ON_GREEN), vec3(...WINDOW), s.b).mul(this.fire).mul(lit.y.mul(255 / 128).mul(saturate(dot(n, house).mul(0.5).add(0.5)).add(thin)).mul(1.5))).add(this.around.falls(n).mul(vec3(...ROUND)).mul(1.55))).mul(lit.z).toVar();
      out.addAssign(vec3(...MOON).mul(wet.mul(lit.x).mul(lit.z))); return vec4(out.mul(this.away(from, white ? 0.78 : 1)).max(0), 1);
    })();
    m.maskNode = (texture(cut, varying(attribute('uv', 'vec2').mul(TURNS), 'vLeafUv')) as N).a.greaterThan(0.47);
    return m;
  }
}
