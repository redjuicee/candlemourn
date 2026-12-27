import { BufferAttribute, BufferGeometry, DataTexture, LinearFilter, LinearMipmapLinearFilter, Mesh, NoColorSpace, RepeatWrapping, RGBAFormat, RGFormat, UnsignedByteType, Vector2, type MeshStandardNodeMaterial, type Texture, type WebGPURenderer } from 'three/webgpu';
import { Fn, If, attribute, cameraPosition, cameraViewMatrix, dot, float, fract, int, length, max, mix, output, positionWorld, property, sin, smoothstep, texture, uniform, varyingProperty, vec2, vec3, vec4 } from './tsl.ts';
import { GROUND, MARGIN, SNOWS, type SnowGround } from '../world/paving_snow.ts';
import { arrive } from './arrive.ts';
import { solid } from './cheap.ts';
import type { Feet } from './feet.ts';
import { Footprints, PRINTS, PRINTS_PER } from './footprints.ts';
import { unpack } from './ktx.ts';
import type { Quality } from './quality.ts';
import type { Winter } from './snow.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/** The pictures of tools/art/ground_snow.py, how many metres each covers, and what a lean of 1 in them is worth. */
const CRUST = 0, TRODDEN = 1, FROZEN = 2, SETTS = 3, MUD = 4, METRES = [5.0, 3.2, 6.0, 3.2, 4.0] as const, STEEP = 1.6;
/** Metres from one corner of the net to the next, and how many it has across the picture and up it. */
const MESH = 0.17, ACROSS = 200, UP = 146, BEHIND = 56;
/** How deep a foot goes into it, metres. */
const SOLE = 0.045;

export async function loadSnowGround(renderer: WebGPURenderer, anisotropy: number): Promise<Texture> {
  const t = await unpack(renderer, await arrive('./assets/tex/snow_ground.ktx2'), 'snow_ground');
  t.wrapS = t.wrapT = RepeatWrapping; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.colorSpace = NoColorSpace; t.anisotropy = Math.min(8, anisotropy); t.needsUpdate = true;
  return t;
}

/**
 * The Round's ground, all of it one net that goes along with the picture: snow that stands as high as it lies, so that feet are in it, ways are cut into it and
 * it leans against walls; the lane under it with its ruts; setts, whose joints it fills first; and the ice of the pond, with the breaks that go down into it.
 *
 * The net only bends for what is as large as a step: that is worked out per corner, where readings cost next to nothing. A pixel adds what is smaller, out of
 * one array of five pictures, and reads only those that are to be seen where it lies. No picture lies on a grid of its own, so no patch has an edge.
 */
export class Snowground {
  readonly mesh: Mesh; readonly prints = new Footprints();
  private readonly form: DataTexture; private readonly worn: DataTexture;
  private readonly origin = uniform(new Vector2()) as N; private readonly step = uniform(MESH) as N;
  get textures() { return [this.form, this.worn, this.prints.tex, this.art]; }
  private readonly art: Texture;
  constructor(ground: SnowGround, art: Texture, q: Quality, winter: Winter, feet: Feet | null) {
    this.art = art;
    this.form = new DataTexture(ground.form as never, ground.w, ground.h, RGBAFormat, UnsignedByteType); this.worn = new DataTexture(ground.worn as never, ground.w, ground.h, RGFormat, UnsignedByteType);
    for (const t of [this.form, this.worn]) { t.minFilter = t.magFilter = LinearFilter; t.generateMipmaps = false; t.unpackAlignment = 1; t.needsUpdate = true; }
    const pos = new Float32Array((ACROSS + 1) * (UP + 1) * 3), up = new Float32Array(pos.length), index = new Uint16Array(ACROSS * UP * 6);
    for (let v = 0, i = 0; v <= UP; v++) for (let u = 0; u <= ACROSS; u++, i += 3) { pos[i] = u - ACROSS / 2; pos[i + 2] = v - BEHIND; up[i + 1] = 1; }
    for (let v = 0, i = 0; v < UP; v++) for (let u = 0; u < ACROSS; u++, i += 6) { const a = v * (ACROSS + 1) + u, b = a + ACROSS + 1; index.set([a, a + 1, b + 1, a, b + 1, b], i); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', new BufferAttribute(up, 3)); g.setIndex(new BufferAttribute(index, 1));
    this.mesh = new Mesh(g, this.material(ground, q, winter, feet)); this.mesh.name = 'snow ground'; this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.receiveShadow = true; this.mesh.castShadow = false;
  }

  private material(ground: SnowGround, q: Quality, winter: Winter, feet: Feet | null): MeshStandardNodeMaterial {
    const m = solid(q), { detail } = q, { form, worn, art, origin, step } = this; m.name = 'snow ground';
    const size: N = vec2(ground.w / ground.per, ground.h / ground.per), on = (p: N): N => p.add(MARGIN).div(size); // shader-ok: a fixed size
    const vLies: N = varyingProperty('vec4', 'sgLies'), vLean: N = varyingProperty('vec4', 'sgLean');
    /** Height, how deep the snow is, ice, setts. */
    const stands = (p: N): N => {
      const f: N = (texture(form, on(p)) as N).level(0).toVar(), ice: N = smoothstep(0.42, 0.54, f.z), deep: N = smoothstep(0.24, 0.74, winter.lies(p)).mul(ice.oneMinus()).toVar();
      const low: N = f.y.mul(GROUND.span).add(GROUND.low), high: N = f.x.mul(SNOWS.span).add(SNOWS.low);
      // What a foot pushes aside stands along the edge of the way.
      return vec4(mix(low, max(high, low), deep).add(deep.mul(deep.oneMinus()).mul(smoothstep(0.02, 0.12, high.sub(low))).mul(0.10)), deep, f.z, f.w);
    };
    m.positionNode = Fn(() => {
      const at: N = attribute('position', 'vec3'), r: N = at.x.mul(step), a: N = at.z.mul(step), p: N = origin.add(vec2(r.sub(a), r.negate().sub(a)).mul(Math.SQRT1_2)).toVar(), e = 0.14;
      const c: N = stands(p).toVar(), x: N = stands(p.add(vec2(e, 0))).x.sub(stands(p.sub(vec2(e, 0))).x), z: N = stands(p.add(vec2(0, e))).x.sub(stands(p.sub(vec2(0, e))).x);
      const w: N = (texture(worn, on(p)) as N).level(0).toVar();
      vLies.assign(vec4(c.yzw, w.x)); vLean.assign(vec4(x.div(e * 2), z.div(e * 2), w.y, c.x)); // shader-ok: a fixed step
      return vec3(p.x, c.x, p.y);
    })();

    const p: N = positionWorld, xz: N = p.xz;
    const see = (k: number, at: N): N => texture(art, at).depth(int(k));
    const keep = (type: string, name: string): N => property(type, `snowg${name}`), kRough: N = keep('float', 'Rough'), kLean: N = keep('vec2', 'Lean'), kOpen: N = keep('float', 'Open'), kIce: N = keep('float', 'Ice'), kFresh: N = keep('float', 'Fresh');
    m.colorNode = Fn(() => {
      const deep: N = vLies.x, open: N = vLies.w.toVar(), dirt: N = vLean.z, lean: N = vec2(0).toVar(), rough: N = float(0.8).toVar(), c: N = vec3(0).toVar();
      const crust: N = see(CRUST, xz.div(METRES[CRUST])).toVar(); // shader-ok: a fixed size
      // One's own noise, finer than any corner, decides where the edge of a way runs.
      const crumb: N = crust.z.sub(0.5).toVar(), snow: N = smoothstep(0.36, 0.56, deep.add(crumb.mul(0.34).mul(deep.oneMinus().mul(deep).mul(4)))).toVar();
      const frozen: N = smoothstep(0.47, 0.53, vLies.y.add(crumb.mul(0.10))).mul(snow.oneMinus()).toVar(), setts: N = smoothstep(0.42, 0.62, vLies.z.add(crumb.mul(0.45))).toVar();
      const trod: N = float(0).toVar();
      kIce.assign(0);

      If(snow.lessThan(0.995), () => {
        // Prints: some that have been here since the morning, and those of the last minute and a half.
        const old: N = see(TRODDEN, vec2(xz.x.mul(0.96).add(xz.y.mul(0.28)), xz.y.mul(0.96).sub(xz.x.mul(0.28))).div(METRES[TRODDEN])).toVar(), oldLean: N = old.xy.mul(2).sub(1).toVar(); // shader-ok: a fixed size; turned by 16 degrees
        oldLean.assign(vec2(oldLean.x.mul(0.96).sub(oldLean.y.mul(0.28)), oldLean.x.mul(0.28).add(oldLean.y.mul(0.96))));
        const mud: N = see(MUD, xz.div(METRES[MUD])).toVar(); // shader-ok: a fixed size
        // Packed snow, and what shows where it has been walked away: earth in the lane, setts in the yard.
        const under: N = mix(vec3(0.030, 0.026, 0.024).mul(mud.z.mul(1.2).add(0.6)), vec3(0.105, 0.105, 0.115), smoothstep(0.5, 0.75, mud.w)).toVar(), underLean: N = mud.xy.mul(2).sub(1).toVar(), underRough: N = float(0.86).toVar(), stand: N = mud.z.mul(0.55).toVar();
        If(setts.greaterThan(0.01), () => {
          const s: N = see(SETTS, xz.div(METRES[SETTS])).toVar(), stone: N = mix(vec3(0.050, 0.058, 0.075), vec3(0.135, 0.125, 0.115), s.w.mul(s.w)).mul(s.z.mul(0.7).add(0.45)); // shader-ok: a fixed size
          under.assign(mix(under, stone, setts)); underLean.assign(mix(underLean, s.xy.mul(2).sub(1).mul(1.2), setts)); underRough.assign(mix(underRough, 0.44, setts)); stand.assign(mix(stand, s.z, setts));
        });
        const lies: N = old.z.mul(0.55).add(crumb.mul(0.35)).add(mix(float(0.62), float(0.20), setts)).sub(dirt.mul(0.82)).add(deep.mul(1.6)).toVar(), cover: N = smoothstep(-0.10, 0.12, lies.sub(stand.mul(0.62))).toVar();
        const grey: N = old.w.mul(0.45).add(dirt.mul(0.6)).clamp(0, 1), packed: N = mix(vec3(0.40, 0.45, 0.54), vec3(0.17, 0.165, 0.17), grey).mul(old.z.mul(0.55).add(0.62));
        c.assign(mix(under, packed, cover));
        lean.assign(mix(underLean.mul(STEEP), oldLean.mul(STEEP * 0.85), cover)); rough.assign(mix(underRough, mix(float(0.62), float(0.40), smoothstep(0.35, 0.75, old.w)), cover));
        open.mulAssign(old.z.mul(0.35).add(0.68));

        If(frozen.greaterThan(0.004), () => {
          // Down through it: the breaks stand in the ice like glass, and the eye goes past them at a slant.
          const ray: N = p.sub(cameraPosition), slide: N = ray.xz.div(max(ray.y.negate(), 0.1)).mul(0.62).toVar(), base: N = xz.add(vec2(sin(xz.y.mul(0.31)), sin(xz.x.mul(0.27))).mul(0.4)).toVar(), top: N = see(FROZEN, base.div(METRES[FROZEN])).toVar(); // shader-ok: a fixed size
          const light: N = top.w.mul(0.62).toVar();
          if (detail) for (let i = 1; i < 5; i++) light.addAssign(see(FROZEN, base.add(slide.mul(i * 0.028)).div(METRES[FROZEN])).w.mul(0.30 - i * 0.055)); // shader-ok: a fixed size
          const deepIn: N = see(MUD, base.add(slide.mul(0.16)).div(METRES[MUD])).toVar(), air: N = smoothstep(0.52, 0.72, deepIn.w).mul(smoothstep(0.35, 0.6, crust.z)); // shader-ok: a fixed size
          const water: N = mix(vec3(0.004, 0.013, 0.020), vec3(0.016, 0.050, 0.062), smoothstep(0.2, 0.8, see(CRUST, base.add(slide.mul(0.3)).mul(0.09)).z)).toVar();
          const shore: N = smoothstep(0.50, 0.86, vLies.y).oneMinus(), dust: N = smoothstep(0.42, 0.78, top.z.mul(0.75).add(shore.mul(0.75)).add(crumb.mul(0.4))).toVar();
          const clear: N = water.add(vec3(0.20, 0.29, 0.34).mul(light)).add(vec3(0.05, 0.085, 0.095).mul(air));
          c.assign(mix(c, mix(clear, vec3(0.46, 0.51, 0.59), dust.mul(0.92)), frozen)); rough.assign(mix(rough, mix(float(0.13).add(light.mul(0.25)), float(0.72), dust), frozen));
          // Between its breaks it is as smooth as it froze: long low swells, and none of the sheet's own slopes, whose small squares a lamp showed one by one.
          const swell: N = vec2(sin(xz.x.mul(5.3).add(sin(xz.y.mul(3.1)).mul(1.7))).add(sin(xz.y.mul(11.7).add(xz.x.mul(6.1))).mul(0.5)), sin(xz.y.mul(4.7).add(sin(xz.x.mul(3.7)).mul(1.9))).add(sin(xz.x.mul(12.9).sub(xz.y.mul(5.3))).mul(0.5))).mul(0.022);
          const ridge: N = mix(swell, top.xy.mul(2).sub(1).mul(1.1), smoothstep(0.10, 0.45, light));
          lean.assign(mix(lean, mix(ridge, crust.xy.mul(2).sub(1).mul(STEEP), dust), frozen)); open.assign(mix(open, 1, frozen)); kIce.assign(frozen.mul(dust.oneMinus()));
        });
      });

      const fresh: N = snow.toVar(), skin: N = crust.xy.mul(2).sub(1).mul(STEEP).toVar();
      if (detail) { const near: N = see(CRUST, vec2(xz.y.mul(0.81).add(xz.x.mul(0.59)), xz.x.mul(0.81).sub(xz.y.mul(0.59))).mul(0.52)).toVar(); skin.assign(skin.mul(1.15).add(near.yx.mul(2).sub(1).mul(STEEP * 0.45))); }
      // New snow is white on top and blue in its hollows: what falls into it goes through a little of it first.
      const white: N = mix(vec3(0.40, 0.47, 0.60), vec3(0.56, 0.60, 0.67), smoothstep(0.15, 0.75, crust.z)).mul(mix(vec3(0.72, 0.80, 0.93), vec3(1), smoothstep(0.35, 0.95, deep)));
      c.assign(mix(c, white, fresh)); lean.assign(mix(lean, skin, fresh)); rough.assign(mix(rough, mix(float(0.62), float(0.86), crust.w), fresh)); open.assign(mix(open, vLies.w, fresh));

      if (detail) If(frozen.lessThan(0.9), () => {
        const e = 0.6 / PRINTS_PER, uvOf = (at: N): N => at.mul(PRINTS_PER / PRINTS), of = (at: N): N => (texture(this.prints.tex, uvOf(at)) as N).level(0).r, much: N = frozen.oneMinus().mul(setts.mul(snow.oneMinus()).mul(0.85).oneMinus()).toVar();
        const a: N = of(xz).toVar(), dx: N = of(xz.add(vec2(e, 0))).sub(of(xz.sub(vec2(e, 0)))), dz: N = of(xz.add(vec2(0, e))).sub(of(xz.sub(vec2(0, e))));
        trod.assign(a.mul(much)); lean.addAssign(vec2(dx, dz).mul(-SOLE / (2 * e)).mul(much)); open.mulAssign(trod.mul(0.45).oneMinus()); c.mulAssign(mix(vec3(1), vec3(0.62, 0.70, 0.86), trod));
      });
      // Where somebody stands.
      const stood: N = feet ? feet.open(p).toVar() : float(1);
      kLean.assign(lean); kRough.assign(rough); kOpen.assign(open.mul(stood.mul(0.8).add(0.2))); kFresh.assign(fresh.mul(trod.oneMinus()));
      return c.mul(open.mul(0.45).add(0.55)).mul(stood.mul(0.45).add(0.55));
    })();
    m.roughnessNode = kRough.clamp(0.08, 1); m.metalnessNode = float(0); m.aoNode = kOpen;
    m.normalNode = Fn(() => { const l: N = vLean.xy.add(kLean), n: N = vec3(l.x.negate(), 1, l.y.negate()); return cameraViewMatrix.mul(vec4(n.div(length(n)), 0)).xyz; })(); // shader-ok: its middle part is 1
    // Here and there a crystal turned just so; and how much of a mirror the ice is, above one, for Pipeline.mirrorNode.
    m.outputNode = Fn(() => vec4(detail ? output.rgb.mul(crystals(p).mul(kFresh).mul(smoothstep(0.02, 0.35, output.g)).mul(6).add(1)) : output.rgb, kIce.mul(0.9).add(1)))();
    return m;
  }

  frame(g: Parameters<Footprints['frame']>[0], x: number, z: number, reach: number, dt: number, inside: boolean) {
    // In steps, so that the net does not breathe while somebody turns the wheel.
    const s = MESH * Math.max(1, Math.ceil((reach - 0.02) * 4) / 4), r = Math.round((x - z) * Math.SQRT1_2 / s) * s, a = Math.round(-(x + z) * Math.SQRT1_2 / s) * s;
    this.step.value = s; (this.origin.value as Vector2).set((r - a) * Math.SQRT1_2, (-r - a) * Math.SQRT1_2); this.mesh.visible = !inside;
    if (!inside) this.prints.frame(g, x, z, dt);
  }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as MeshStandardNodeMaterial).dispose(); this.form.dispose(); this.worn.dispose(); this.prints.dispose(); }
}

/** Each has its place in the snow and shines only as one looks from where it points: they come and go as she walks and stand still when she does. 0..1. */
function crystals(p: N): N {
  const q: N = p.xz.mul(30).toVar(), c: N = q.floor().toVar(), h: N = fract(sin(dot(c.mod(289), vec2(12.9898, 78.233))).mul(4375.85)).toVar(), k: N = fract(h.mul(61.7));
  const turn: N = fract(k.add(cameraPosition.x.mul(0.23)).add(cameraPosition.z.mul(0.17))).sub(0.5).abs(), f: N = q.sub(c).sub(0.5), far: N = length(p.sub(cameraPosition));
  // Smaller than a pixel it would come and go with every step of the camera: further off there are none.
  return smoothstep(0.955, 0.975, h).mul(smoothstep(0.03, 0.14, turn).oneMinus()).mul(smoothstep(0.02, 0.20, dot(f, f)).oneMinus()).mul(smoothstep(24, 34, far).oneMinus());
}
