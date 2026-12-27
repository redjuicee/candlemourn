import { BufferAttribute, BufferGeometry, DataTexture, Group, LinearFilter, Mesh, RedFormat, RGBAFormat, Sphere, UnsignedByteType, Vector3, Vector4, type MeshStandardNodeMaterial, type Texture } from 'three/webgpu';
import { Fn, If, attribute, cameraViewMatrix, cross, dFdx, dFdy, dot, float, length, max, min, mix, normalView, output, positionView, positionWorld, property, roughness, saturate, select, sin, smoothstep, sqrt, texture, uniform, uv, varying, vec2, vec3, vec4 } from './tsl.ts';
import { GRIT, LEVEL, PACK, POUR, TILE, type Paving } from '../world/paving.ts';
import { solid } from './cheap.ts';
import { coated } from './shine.ts';
import { WET, type WeatherAir } from './weather.ts';
import type { Feet } from './feet.ts';
import type { Quality } from './quality.ts';
import type { Sky } from './sky.ts';
import type { Surfaces } from './surfaces.ts';
import { RIVER_STONE, weirMaterial } from './weirfloor.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/** How much of its height a texture's third channel stands for, metres. */
const DEEP = 0.016;

/**
 * The floor of world/paving.ts and what has run out over it. A stone has the picture of its own layer; then every pixel asks how high it lies,
 * and how high wax and water stand there: what is lower is under them. So wax fills the joints first, goes round a stone that stands up, and
 * covers one that has sunk, and nobody had to draw that.
 *
 * Bare stone, which is most of it, takes three readings of the stone and two small ones: `near` says how high wax or water could stand from
 * anywhere within reach, and where the stone is higher than that nothing of theirs is asked. In wax there are five more, seven with its rounded edge.
 */
/** What each hall's stone is like beside the Pouring Hall's: its colour, and how much grows along its walls. */
const STONE: Readonly<Record<string, readonly [number, number, number, number]>> = { pouring: [1, 1, 1, 0], stair: [0.90, 0.98, 1.06, 0.75], well: [0.84, 0.96, 1.10, 0.9], names: [1.14, 1.12, 1.10, 0.25], belfry: [1.02, 0.99, 0.95, 0.3], ninth: [1.10, 1.08, 1.05, 0.3], keeping: [1.0, 0.97, 0.95, 0],
  // The jobs' (world/paving_jobs.ts). Under 0 nothing grows: the floor has been swept and waxed, and shines by so much.
  quarry: [1.34, 1.30, 1.22, 0.05], road: [0.92, 1.0, 1.06, 0.7], old_stair: [1.05, 1.02, 1.0, 0.15], old_pouring: [1.12, 1.04, 0.96, -0.45], old_names: [1.30, 1.20, 1.08, -0.8], old_belfry: [1.18, 1.08, 0.98, -0.5], old_ninth: [1.25, 1.18, 1.10, -0.8], old_keeping: [1.20, 1.12, 1.04, -0.8] };
/** What a square of floor tells its material: where its hall lies in the sheet, and what its stone is like. */
class Square extends Mesh { readonly frame = new Vector4(); readonly tone = new Vector4(); }
/** Texels between two halls in the sheet. */
const APART = 8;

export class HallFloor {
  readonly group = new Group();
  readonly sheet: DataTexture; readonly near: DataTexture;
  private readonly geometries: BufferGeometry[] = [];
  readonly material: MeshStandardNodeMaterial;
  constructor(halls: readonly Paving[], q: Quality, surfaces: Surfaces, sky: Sky, feet: Feet | null, weather: WeatherAir) {
    // All halls in one sheet, the tallest first, row after row.
    const wide = Math.max(1024, ...halls.map((p) => p.sheetW + APART)), at = new Map<Paving, [number, number]>(); let x = 0, y = 0, row = 0;
    for (const p of [...halls].sort((a, b) => b.sheetH - a.sheetH)) { if (x + p.sheetW > wide) { x = 0; y += row; row = 0; } at.set(p, [x, y]); x += p.sheetW + APART; row = Math.max(row, p.sheetH + APART); }
    const W = (wide + 3) & ~3, H = (y + row + 3) & ~3, all = new Uint8Array(W * H * 4), few = new Uint8Array(W / 2 * H / 2);
    for (const [p, [X, Y]] of at) {
      for (let r = 0; r < p.sheetH; r++) all.set(p.sheet.subarray(r * p.sheetW * 4, (r + 1) * p.sheetW * 4), ((Y + r) * W + X) * 4);
      for (let r = 0; r < p.nearH; r++) few.set(p.near.subarray(r * p.nearW, (r + 1) * p.nearW), (Y / 2 + r) * (W / 2) + X / 2);
    }
    this.sheet = new DataTexture(all, W, H, RGBAFormat, UnsignedByteType);
    this.sheet.minFilter = this.sheet.magFilter = LinearFilter; this.sheet.generateMipmaps = false; this.sheet.needsUpdate = true;
    this.near = new DataTexture(few, W / 2, H / 2, RedFormat, UnsignedByteType);
    this.near.minFilter = this.near.magFilter = LinearFilter; this.near.generateMipmaps = false; this.near.unpackAlignment = 1; this.near.needsUpdate = true;
    const river = halls.some((p) => p.place in RIVER_STONE); // the Weir's floors, of stuff of their own
    this.material = (river ? weirMaterial : floorMaterial)(q, surfaces, sky, feet, weather, this.sheet, this.near);
    for (const [p, [X, Y]] of at) for (const s of p.parts) {
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(s.position, 3, true)); g.setAttribute('normal', new BufferAttribute(s.normal, 3, true)); g.setAttribute('uv', new BufferAttribute(s.uv, 2, true)); g.setAttribute('stone', new BufferAttribute(s.stone, 4, true));
      g.setIndex(new BufferAttribute(s.index, 1)); g.boundingSphere = new Sphere(new Vector3(0, 0, 0), (p.tile ?? TILE) * 0.85 / PACK.reach);
      const m = new Square(g, this.material), t = (river ? RIVER_STONE : STONE)[p.place] ?? STONE['pouring']!; m.name = 'hall floor'; m.receiveShadow = true; m.castShadow = false; m.matrixAutoUpdate = false;
      m.frame.set((X - p.x * p.per) / W, (Y - p.z * p.per) / H, p.per / W, p.per / H); m.tone.set(...t);
      m.position.set(s.x, 0, s.z); m.scale.setScalar(PACK.reach); m.updateMatrix(); m.updateMatrixWorld(true);
      this.geometries.push(g); this.group.add(m);
    }
    this.group.name = 'hall floor'; this.group.matrixAutoUpdate = false;
  }
  /** For the loading screen: drawn wherever one looks, so that its shader is made then. */
  show(all: boolean) { for (let i = 0; i < this.group.children.length; i++) this.group.children[i]!.frustumCulled = !all; }
  dispose() { for (const g of this.geometries) g.dispose(); this.material.dispose(); this.sheet.dispose(); this.near.dispose(); }
}

function floorMaterial(q: Quality, { albedo, normal, orm, soft }: Surfaces, sky: Sky, feet: Feet | null, weather: WeatherAir, sheet: Texture, near: Texture): MeshStandardNodeMaterial {
  const m = solid(q), { detail } = q, st: N = uv().mul(PACK.uv), packed: N = attribute('stone', 'vec4'), layerAt: N = packed.x.mul(255), layer: N = layerAt.add(0.5).floor().toInt(), p: N = positionWorld;
  m.name = 'hall floor';
  const from = (t: unknown, at: N, l: N): N => (t === albedo ? texture(t, at).depth(l) : texture(t, at).depth(l).bias(soft));
  const about = varying(vec3(packed.y, packed.z.mul(2), packed.w.mul(2).sub(1)), 'vStone') as N, shade: N = about.x, warm: N = about.y, wear: N = about.z;
  const is = (l: number): N => saturate(layerAt.sub(l).abs().mul(4).oneMinus());
  // What the colour finds out is kept for the roughness, the occlusion and the normal, which the material asks for after it.
  const keep = (type: string, name: string): N => property(type, `floor${name}`);
  const kRough: N = keep('float', 'Rough'), kOpen: N = keep('float', 'Open'), kBump: N = keep('vec3', 'Bump'), kWaxed: N = keep('float', 'Waxed'), kWet: N = keep('float', 'Wet'), kDamp: N = keep('float', 'Damp');
  const kDrop: N = keep('float', 'Drop'), kSkin: N = keep('vec3', 'Skin'), kSlope: N = keep('vec2', 'Slope'), kWay0: N = keep('vec2', 'Way0'), kWay1: N = keep('vec2', 'Way1');
  // Where on the sheet a place on the floor lies, and the hall's own stone: each square says that for itself.
  const own4 = (k: 'frame' | 'tone'): N => (uniform(new Vector4()) as N).onObjectUpdate((f: { object: Square }) => f.object[k]), frame: N = own4('frame'), tone: N = own4('tone');
  const look = (at: N): N => texture(sheet, at.mul(frame.zw).add(frame.xy)).level(0);

  m.colorNode = Fn(() => {
    const grit: N = is(GRIT).toVar(), drop: N = is(POUR).toVar(), brick: N = saturate(warm.sub(1.4).mul(5)).toVar();
    const rough: N = from(orm, st, layer).toVar(), read: N = from(albedo, st, layer).rgb;
    kBump.assign(from(normal, st, layer).xyz.mul(2).sub(1)); kDrop.assign(drop);
    // The wax has one picture for the whole floor, so that a pool runs on over the stones. How it lies in the picture is asked here, where every pixel comes by.
    const wst: N = p.xz.mul(0.43).add(vec2(sin(p.z.mul(0.37)), sin(p.x.mul(0.31))).mul(0.21)).toVar(), wl: N = float(POUR).toInt();
    kWay0.assign(dFdx(wst)); kWay1.assign(dFdy(wst));
    const fine: N = (soft as N).mul(0.6931472).exp(), waxen = (t: unknown): N => (t === albedo ? texture(t, wst).depth(wl).grad(kWay0, kWay1) : texture(t, wst).depth(wl).grad(kWay0.mul(fine), kWay1.mul(fine)));

    const high: N = p.y.add(rough.b.sub(0.75).mul(DEEP)).toVar();
    const reach: N = (texture(near, p.xz.mul(frame.zw).add(frame.xy)) as N).level(0).r.mul(LEVEL.span).add(LEVEL.low).sub(high).toVar();
    const wrough: N = vec3(0.7, 0, 0.5).toVar(), nudge: N = vec2(0).toVar();
    // The sheet is coarser than what it speaks of: its reading is pushed about by the wax's own height, and the less the further from any wax.
    If(reach.greaterThan(0).or(drop.greaterThan(0)), () => {
      wrough.assign(waxen(orm).rgb);
      nudge.assign(vec2(wrough.b.sub(0.5), wrough.r.sub(0.7)).mul(max(smoothstep(0, 0.008, reach), drop)).mul(0.10));
    });
    const s: N = look(p.xz.add(nudge)).toVar();
    const wax: N = s.r.mul(LEVEL.span).add(LEVEL.low).add(wrough.b.sub(0.5).mul(0.010)).sub(high).toVar();
    const water: N = s.g.mul(LEVEL.span).add(LEVEL.low).sub(high).toVar();
    const waxed: N = max(smoothstep(0.0, 0.0045, wax), drop).toVar();
    const been: N = sky.ground(p).toVar(), way: N = smoothstep(0.15, 0.7, been.x).toVar();
    const wet: N = smoothstep(0.0, 0.0035, water).mul(waxed.oneMinus()).toVar(), damp: N = max(smoothstep(-0.030, 0.002, water), 0).mul(waxed.oneMinus()).toVar();
    const open: N = s.a, soot: N = s.b.mul(rough.b.mul(0.5).add(0.6)).toVar(), standing: N = feet ? feet.open(p).toVar() : float(1);

    // No two stones from the same bed: light and dark, brown and blue. The arris is worn pale, the foot is in the dark.
    const bed: N = mix(vec3(0.70, 0.80, 0.98), vec3(1.16, 1.00, 0.80), saturate(warm)), foot: N = smoothstep(-0.55, 0.30, wear).toVar();
    const own: N = mix(read.mul(mix(bed.mul(mix(float(0.40), float(1.42), shade)), vec3(1.05, 0.42, 0.26).mul(shade.mul(0.8).add(0.5)), brick)).mul(saturate(wear).mul(0.42).add(0.86)), read.mul(0.62), grit)
      .mul(foot.mul(0.90).add(0.10)).mul(soot.mul(0.80).oneMinus()).mul(way.mul(0.20).add(0.92)).mul(damp.mul(0.45).oneMinus()).mul(wet.mul(0.35).oneMinus()).toVar();
    own.mulAssign(tone.xyz);
    // What is green along the foot of a wall, in the joints first (ground.ts).
    const green: N = smoothstep(0.35, 0.95, been.y.sub(way.mul(0.5)).add(foot.oneMinus().mul(0.35)).add(rough.b.sub(0.6).mul(0.5))).mul(tone.w.max(0)).toVar();
    own.assign(mix(own, vec3(0.50, 0.74, 0.30).mul(dot(own, vec3(0.30, 0.55, 0.15))).mul(1.15), green.mul(0.8)));
    kSkin.assign(vec3(0, 0, 1)); kSlope.assign(vec2(0));
    If(waxed.greaterThan(0), () => {
      const thick: N = max(smoothstep(0.0, 0.009, wax), drop), wread: N = waxen(albedo).rgb;
      // Thin wax is a brown skin that the stone shows through; where it is thick it is its own colour, pale along the edge it stopped at, black where it is trodden.
      const lip: N = smoothstep(0.0, 0.004, wax).mul(smoothstep(0.004, 0.016, wax).oneMinus()).mul(drop.oneMinus());
      const poured: N = mix(own.mul(vec3(0.92, 0.55, 0.24)).add(vec3(0.018, 0.009, 0.003)), wread.mul(vec3(1.44, 1.62, 1.84)), thick).mul(lip.mul(0.30).add(1)).mul(soot.mul(0.40).oneMinus()).mul(way.mul(0.22).oneMinus());
      // Where the moon falls full on it wax would be a white hole in the picture: it takes less of that light than stone does of the same.
      own.assign(mix(own, poured, waxed).mul(sky.opening(p).mul(waxed).mul(0.42).oneMinus().clamp(0.4, 1)));
      kSkin.assign(waxen(normal).xyz.mul(2).sub(1));
      // The rounded edge of a pool, out of how high the sheet says it stands beside this point.
      if (detail) {
        const e = 0.055, l0: N = s.r, dx: N = look(p.xz.add(nudge).add(vec2(e, 0))).r.sub(l0), dz: N = look(p.xz.add(nudge).add(vec2(0, e))).r.sub(l0), flat: N = smoothstep(0.012, 0.030, wax).oneMinus().mul(0.8).add(0.2);
        kSlope.assign(vec2(dx, dz).mul(LEVEL.span / e * 1.6).mul(flat).clamp(-0.9, 0.9).mul(drop.oneMinus()));
      }
    });
    const colour: N = own.mul(open.mul(0.62).add(0.38)).mul(standing.mul(0.62).add(0.38)).toVar();

    // In the other halls the moon falls on the water itself: what is only damp there shines less, or it is a white hole in the picture.
    const bare: N = mix(rough.g, saturate(tone.w.mul(4)).mul(0.26).add(0.30), damp.mul(0.75)).add(soot.mul(0.18)).toVar();
    bare.mulAssign(saturate(tone.w.negate()).mul(0.52).oneMinus());
    const shine: N = float(0.13).toVar(); If(wet.greaterThan(0).and(tone.w.greaterThan(0)), () => { shine.assign(sky.opening(p).mul(0.42).add(0.13)); });
    const r: N = mix(mix(bare, wrough.g.mul(0.58).add(way.mul(0.12)).add(soot.mul(0.06)), waxed), shine, wet).clamp(0.12, 1).toVar();
    if (weather.wet) { const rain: N = weather.reaches(p).toVar(); colour.mulAssign(rain.mul(WET.dark).oneMinus()); r.assign(r.mul(rain.mul(WET.smooth).oneMinus()).clamp(0.09, 1)); }
    kRough.assign(r); kWaxed.assign(waxed); kWet.assign(wet); kDamp.assign(damp);
    kOpen.assign(min(mix(rough.r, wrough.r, waxed), foot.mul(0.85).add(0.15)).mul(open).mul(standing));
    return colour;
  })();

  let r: N = kRough;
  if (detail) { const turn: N = max(dot(dFdx(normalView), dFdx(normalView)), dot(dFdy(normalView), dFdy(normalView))) as N, k: N = kRough; r = sqrt(sqrt(k.mul(k).mul(k).mul(k).add(min(turn.mul(0.35), 0.10)))).min(1); } // shader-ok: a sum of fourth powers and squares
  m.roughnessNode = r; m.metalnessNode = float(0); m.aoNode = kOpen; m.userData['coat'] = coated(roughness).mul(kWet.oneMinus());
  // How much water stands here goes along above one in the picture's alpha, for what is mirrored in it (Pipeline.mirrorNode).
  if (q.ao) m.outputNode = Fn(() => vec4(output.rgb, kWet.add(1)))();

  m.normalNode = Fn(() => {
    const n: N = normalView.toVar(), up: N = cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz.toVar(), q0: N = dFdx(positionView).toVar(), q1: N = dFdy(positionView).toVar();
    const lay = (s0: N, s1: N, k: N, over: N, flat: N): N => {
      const a: N = cross(q1, over).toVar(), b: N = cross(over, q0).toVar();
      const T: N = a.mul(s0.x).add(b.mul(s1.x)).toVar(), B: N = a.mul(s0.y).add(b.mul(s1.y)).toVar(), det: N = max(dot(T, T), dot(B, B)), l: N = select(det.greaterThan(1e-20), float(1).div(sqrt(max(det, 1e-20))), float(0));
      return T.mul(k.x.mul(l).mul(flat)).add(B.mul(k.y.mul(l).mul(flat))).add(over.mul(max(k.z, 0.05)));
    };
    const s0: N = dFdx(st).toVar(), s1: N = dFdy(st).toVar();
    const all: N = lay(s0, s1, kBump, n, kWet.mul(0.94).oneMinus().mul(kDamp.mul(0.35).oneMinus())).toVar();
    all.assign(mix(all, up, kWet.mul(0.92)));
    If(kWaxed.greaterThan(0), () => {
      const over: N = mix(up, n, kDrop.mul(0.9)).toVar(), waxN: N = lay(kWay0, kWay1, kSkin, over, float(0.55)).toVar();
      waxN.subAssign(cameraViewMatrix.mul(vec4(kSlope.x, 0, kSlope.y, 0)).xyz);
      all.assign(mix(all, waxN, kWaxed));
    });
    return all.div(max(length(all), 1e-5));
  })();
  return m;
}
