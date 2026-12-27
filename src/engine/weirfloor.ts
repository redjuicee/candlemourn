import type { MeshStandardNodeMaterial, Texture } from 'three/webgpu';
import { Vector4 } from 'three/webgpu';
import { Fn, If, attribute, cameraViewMatrix, cross, dFdx, dFdy, dot, float, length, max, min, mix, normalView, output, positionView, positionWorld, property, roughness, saturate, select, sin, smoothstep, sqrt, texture, uniform, uv, varying, vec2, vec3, vec4 } from './tsl.ts';
import { PACK } from '../world/paving.ts';
import { DEPTH, PLANK, SHELL, SILT, WRACK } from '../world/paving_weir.ts';
import { solid } from './cheap.ts';
import { coated } from './shine.ts';
import { WET, type WeatherAir } from './weather.ts';
import type { Feet } from './feet.ts';
import type { Quality } from './quality.ts';
import type { Sky } from './sky.ts';
import type { Surfaces } from './surfaces.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/** How much of its height a texture's third channel stands for, metres. */
const DEEP = 0.018;
/** By place: its stone beside the picture's own, and how much grows along its walls. */
export const RIVER_STONE: Readonly<Record<string, readonly [number, number, number, number]>> = { landing: [1.0, 1.0, 1.0, 1], towpath: [0.96, 1.0, 1.0, 1], nets: [1.12, 1.05, 0.95, 0.8], lane: [1.05, 1.02, 0.98, 0.9], eels: [0.94, 1.0, 0.98, 1], race: [1.0, 1.0, 1.0, 1], wheelhouse: [1.02, 1.02, 1.0, 0.8] };

/**
 * The floors of world/paving_weir.ts. As in the abbey (hallfloor.ts) every pixel asks how high it lies and how high something else stands there; here that is weed, mud and
 * duckweed in place of wax, and rain. All of it is out of doors and has been wet for eleven years, so stone shines, and shines more the deeper it lies.
 */
export function weirMaterial(q: Quality, { albedo, normal, orm, soft }: Surfaces, sky: Sky, feet: Feet | null, weather: WeatherAir, sheet: Texture, near: Texture): MeshStandardNodeMaterial {
  const m = solid(q), { detail } = q, st: N = uv().mul(PACK.uv), packed: N = attribute('stone', 'vec4'), layerAt: N = packed.x.mul(255), layer: N = layerAt.add(0.5).floor().toInt(), p: N = positionWorld;
  m.name = 'weir floor';
  const from = (t: unknown, at: N, l: N): N => (t === albedo ? texture(t, at).depth(l) : texture(t, at).depth(l).bias(soft));
  const about = varying(vec3(packed.y, packed.z.mul(2), packed.w.mul(2).sub(1)), 'vStone') as N, shade: N = about.x, warm: N = about.y, wear: N = about.z;
  const is = (l: number): N => saturate(layerAt.sub(l).abs().mul(4).oneMinus());
  const keep = (type: string, name: string): N => property(type, `floor${name}`);
  const kRough: N = keep('float', 'Rough'), kOpen: N = keep('float', 'Open'), kBump: N = keep('vec3', 'Bump'), kWeed: N = keep('float', 'Weed'), kWet: N = keep('float', 'Wet'), kDamp: N = keep('float', 'Damp');
  const kSkin: N = keep('vec3', 'Skin'), kSlope: N = keep('vec2', 'Slope'), kWay0: N = keep('vec2', 'Way0'), kWay1: N = keep('vec2', 'Way1');
  const own4 = (k: 'frame' | 'tone'): N => (uniform(new Vector4()) as N).onObjectUpdate((f: { object: { frame: Vector4; tone: Vector4 } }) => f.object[k]), frame: N = own4('frame'), tone: N = own4('tone');
  const look = (at: N): N => texture(sheet, at.mul(frame.zw).add(frame.xy)).level(0);

  m.colorNode = Fn(() => {
    const mud: N = is(SILT).toVar(), wood: N = is(PLANK).toVar(), shell: N = is(SHELL);
    const rough: N = from(orm, st, layer).toVar(), read: N = from(albedo, st, layer).rgb; rough.b.assign(mix(rough.b, float(0.75), shell));
    kBump.assign(from(normal, st, layer).xyz.mul(2).sub(1));
    // Weed has one picture for the whole floor; it lies as the last water ran, which bends.
    const wst: N = vec2(p.x.mul(0.35).add(p.z.mul(0.25)), p.z.mul(0.35).sub(p.x.mul(0.25))).add(vec2(sin(p.z.mul(0.31).add(p.x.mul(0.12))), sin(p.x.mul(0.27))).mul(0.30)).toVar(), wl: N = float(WRACK).toInt();
    kWay0.assign(dFdx(wst)); kWay1.assign(dFdy(wst));
    const fine: N = (soft as N).mul(0.6931472).exp(), grown = (t: unknown): N => (t === albedo ? texture(t, wst).depth(wl).grad(kWay0, kWay1) : texture(t, wst).depth(wl).grad(kWay0.mul(fine), kWay1.mul(fine)));

    const high: N = p.y.add(rough.b.sub(0.75).mul(DEEP)).toVar();
    const reach: N = (texture(near, p.xz.mul(frame.zw).add(frame.xy)) as N).level(0).r.mul(DEPTH.span).add(DEPTH.low).sub(high).toVar();
    const wrough: N = vec3(0.7, 0, 0.5).toVar(), nudge: N = vec2(0).toVar();
    If(reach.greaterThan(0), () => { wrough.assign(grown(orm).rgb); nudge.assign(vec2(wrough.b.sub(0.5), wrough.r.sub(0.7)).mul(smoothstep(0, 0.008, reach)).mul(0.12)); });
    const s: N = look(p.xz.add(nudge)).toVar();
    // Weed only shows where a strand of it stands higher than the stone, so its edge is made of strands and not a line.
    const weed: N = s.r.mul(DEPTH.span).add(DEPTH.low).add(wrough.b.sub(0.55).mul(0.024)).sub(high).toVar();
    const water: N = s.g.mul(DEPTH.span).add(DEPTH.low).sub(high).toVar();
    const grownOver: N = smoothstep(0.0, 0.0045, weed).toVar();
    const been: N = sky.ground(p).toVar(), way: N = smoothstep(0.15, 0.7, been.x).toVar();
    const wet: N = smoothstep(0.0, 0.0035, water).mul(grownOver.mul(0.85).oneMinus()).toVar(), damp: N = max(smoothstep(-0.034, 0.002, water), 0).toVar();
    const open: N = s.a, dirt: N = s.b.mul(rough.b.mul(0.5).add(0.6)).toVar(), standing: N = feet ? feet.open(p).toVar() : float(1);

    // Slate blue, green and brown stones out of one river; boards grey where they dry and black where they don't.
    const bed: N = mix(vec3(0.66, 0.86, 1.02), vec3(1.16, 1.02, 0.80), saturate(warm)), foot: N = smoothstep(-0.55, 0.30, wear).toVar();
    const stone: N = read.mul(bed).mul(mix(float(0.42), float(1.55), shade)), board: N = read.mul(mix(vec3(0.80, 0.92, 0.98), vec3(1.22, 0.98, 0.72), saturate(warm))).mul(mix(float(0.50), float(1.50), shade));
    const own: N = mix(mix(stone, board, wood), read.mul(0.85), mud).mul(mix(saturate(wear).mul(0.55).add(0.80), float(1), mud)).mul(foot.mul(0.88).add(0.12)).mul(dirt.mul(0.72).oneMinus()).mul(way.mul(0.26).add(0.90)).mul(damp.mul(0.40).oneMinus()).mul(wet.mul(0.35).oneMinus()).toVar();
    own.mulAssign(tone.xyz);
    const green: N = smoothstep(0.30, 0.90, been.y.sub(way.mul(0.5)).add(foot.oneMinus().mul(0.40)).add(rough.b.sub(0.6).mul(0.6))).mul(tone.w).toVar();
    own.assign(mix(own, vec3(0.40, 0.66, 0.20).mul(dot(own, vec3(0.30, 0.55, 0.15))).mul(1.25), green.mul(0.85)));
    kSkin.assign(vec3(0, 0, 1)); kSlope.assign(vec2(0));
    If(grownOver.greaterThan(0), () => {
      const g: N = grown(albedo).rgb.mul(mix(vec3(0.70, 0.78, 0.72), vec3(1.25, 1.40, 1.05), smoothstep(0.004, 0.026, weed))).mul(dirt.mul(0.35).oneMinus()).mul(way.mul(0.30).oneMinus());
      own.assign(mix(own, g, grownOver)); kSkin.assign(grown(normal).xyz.mul(2).sub(1));
      if (detail) { const e = 0.09, l0: N = s.r, dx: N = look(p.xz.add(vec2(e, 0))).r.sub(l0), dz: N = look(p.xz.add(vec2(0, e))).r.sub(l0); kSlope.assign(vec2(dx, dz).mul(DEPTH.span / e * 0.9).clamp(-0.6, 0.6)); }
    });
    const colour: N = own.mul(open.mul(0.62).add(0.38)).mul(standing.mul(0.62).add(0.38)).toVar();
    // Wet all over: what lies high has dried a little, what is trodden is polished.
    const bare: N = rough.g.mul(mix(float(0.92), float(0.74), wood)).sub(way.mul(0.05)).sub(damp.mul(0.16)).add(dirt.mul(0.16)).add(green.mul(0.12)).add(sky.opening(p).mul(0.12)); // under the moon itself wet stone would be white
    const r: N = mix(mix(bare, wrough.g.mul(0.95).add(0.08), grownOver), float(0.12), wet).max(smoothstep(0, 0.14, sky.opening(p)).mul(0.46)).clamp(0.12, 1).toVar(); // nor is there a mirror for the moon to stand in, white
    if (weather.wet) { const rain: N = weather.reaches(p).toVar(); colour.mulAssign(rain.mul(WET.dark).oneMinus()); r.assign(r.mul(rain.mul(WET.smooth).oneMinus()).clamp(0.09, 1)); }
    kRough.assign(r); kWeed.assign(grownOver); kWet.assign(wet); kDamp.assign(damp);
    kOpen.assign(min(mix(rough.r, wrough.r, grownOver), foot.mul(0.85).add(0.15)).mul(open).mul(standing));
    return colour;
  })();

  let r: N = kRough;
  if (detail) { const turn: N = max(dot(dFdx(normalView), dFdx(normalView)), dot(dFdy(normalView), dFdy(normalView))) as N, k: N = kRough; r = sqrt(sqrt(k.mul(k).mul(k).mul(k).add(min(turn.mul(0.35), 0.10)))).min(1); } // shader-ok: a sum of fourth powers and squares
  m.roughnessNode = r; m.metalnessNode = float(0); m.aoNode = kOpen; m.userData['coat'] = coated(roughness).mul(kWet.oneMinus());
  if (q.ao) m.outputNode = Fn(() => vec4(output.rgb, kWet.add(1)))();

  m.normalNode = Fn(() => {
    const n: N = normalView.toVar(), up: N = cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz.toVar(), q0: N = dFdx(positionView).toVar(), q1: N = dFdy(positionView).toVar();
    const lay = (s0: N, s1: N, k: N, over: N, flat: N): N => {
      const a: N = cross(q1, over).toVar(), b: N = cross(over, q0).toVar(), T: N = a.mul(s0.x).add(b.mul(s1.x)).toVar(), B: N = a.mul(s0.y).add(b.mul(s1.y)).toVar(), det: N = max(dot(T, T), dot(B, B)), l: N = select(det.greaterThan(1e-20), float(1).div(sqrt(max(det, 1e-20))), float(0));
      return T.mul(k.x.mul(l).mul(flat)).add(B.mul(k.y.mul(l).mul(flat))).add(over.mul(max(k.z, 0.05)));
    };
    const s0: N = dFdx(st).toVar(), s1: N = dFdy(st).toVar();
    const all: N = lay(s0, s1, kBump, n, kWet.mul(0.94).oneMinus().mul(kDamp.mul(0.30).oneMinus())).toVar();
    all.assign(mix(all, up, kWet.mul(0.92)));
    If(kWeed.greaterThan(0), () => { const w: N = lay(kWay0, kWay1, kSkin, mix(up, n, 0.35), float(1)).toVar(); w.subAssign(cameraViewMatrix.mul(vec4(kSlope.x, 0, kSlope.y, 0)).xyz); all.assign(mix(all, w, kWeed)); });
    return all.div(max(length(all), 1e-5));
  })();
  return m;
}
