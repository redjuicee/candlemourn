import { BufferAttribute, BufferGeometry, DataTexture, Group, LinearFilter, Mesh, RGBAFormat, Sphere, UnsignedByteType, Vector3, type MeshStandardNodeMaterial, type Texture } from 'three/webgpu';
import { Fn, attribute, cameraViewMatrix, cross, dFdx, dFdy, dot, float, length, max, min, mix, normalView, output, positionView, positionWorld, saturate, select, sin, smoothstep, sqrt, texture, uv, varying, vec2, vec3, vec4 } from './tsl.ts';
import { GRIT, LEVEL, POUR, TILE, type Paving } from '../world/paving.ts';
import { solid } from './cheap.ts';
import { WET, type WeatherAir } from './weather.ts';
import type { Feet } from './feet.ts';
import type { Quality } from './quality.ts';
import type { Sky } from './sky.ts';
import type { Surfaces } from './surfaces.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/** How much of its height a texture's third channel stands for, metres. */
const DEEP = 0.016;

/**
 * The floor of world/paving.ts and what has run out over it. A stone has the picture of its own layer; then every pixel asks how high it lies,
 * and how high wax and water stand there: what is lower is under them. So wax fills the joints first, goes round a stone that stands up, and
 * covers one that has sunk, and nobody had to draw that. Three readings for the stone, three for the wax, one for the sheet.
 */
export class HallFloor {
  readonly group = new Group();
  readonly sheet: DataTexture;
  private readonly geometries: BufferGeometry[] = [];
  readonly material: MeshStandardNodeMaterial;
  constructor(p: Paving, q: Quality, surfaces: Surfaces, sky: Sky, feet: Feet | null, weather: WeatherAir) {
    this.sheet = new DataTexture(p.sheet as Uint8Array<ArrayBuffer>, p.sheetW, p.sheetH, RGBAFormat, UnsignedByteType);
    this.sheet.minFilter = this.sheet.magFilter = LinearFilter; this.sheet.generateMipmaps = false; this.sheet.needsUpdate = true;
    this.material = floorMaterial(p, q, surfaces, sky, feet, weather, this.sheet);
    const at = new BufferAttribute(p.position, 3), nor = new BufferAttribute(p.normal, 3), st = new BufferAttribute(p.uv, 2), stone = new BufferAttribute(p.stone, 4);
    for (const s of p.parts) {
      const g = new BufferGeometry();
      g.setAttribute('position', at); g.setAttribute('normal', nor); g.setAttribute('uv', st); g.setAttribute('stone', stone);
      g.setIndex(new BufferAttribute(p.index.subarray(s.from, s.from + s.count), 1)); g.boundingSphere = new Sphere(new Vector3(s.x, 0, s.z), TILE * 0.85);
      const m = new Mesh(g, this.material); m.name = 'hall floor'; m.receiveShadow = true; m.castShadow = false; m.matrixAutoUpdate = false;
      this.geometries.push(g); this.group.add(m);
    }
    this.group.name = 'hall floor'; this.group.matrixAutoUpdate = false;
  }
  /** For the loading screen: drawn wherever one looks, so that its shader is made then. */
  show(all: boolean) { for (let i = 0; i < this.group.children.length; i++) this.group.children[i]!.frustumCulled = !all; }
  dispose() { for (const g of this.geometries) g.dispose(); this.material.dispose(); this.sheet.dispose(); }
}

function floorMaterial(paving: Paving, q: Quality, { albedo, normal, orm, soft }: Surfaces, sky: Sky, feet: Feet | null, weather: WeatherAir, sheet: Texture): MeshStandardNodeMaterial {
  const m = solid(q), { detail } = q, st: N = uv(), stone: N = attribute('stone', 'vec4'), layer: N = stone.x.add(0.5).floor().toInt(), p: N = positionWorld;
  m.name = 'hall floor';
  const from = (t: unknown, at: N, l: N): N => (t === albedo ? texture(t, at).depth(l) : texture(t, at).depth(l).bias(soft));
  const about = varying(stone.yzw, 'vStone') as N, shade: N = about.x, warm: N = about.y, wear: N = about.z;
  const is = (l: number): N => saturate(stone.x.sub(l).abs().mul(4).oneMinus());
  const grit: N = is(GRIT).toVar(), drop: N = is(POUR).toVar(), brick: N = saturate(warm.sub(1.4).mul(5)).toVar();

  const rough: N = from(orm, st, layer).toVar(), read: N = from(albedo, st, layer).rgb;
  // The wax has one picture for the whole floor, so that a pool runs on over the stones.
  const wst: N = p.xz.mul(0.43).add(vec2(sin(p.z.mul(0.37)), sin(p.x.mul(0.31))).mul(0.21)).toVar(), wl: N = float(POUR).toInt();
  const wrough: N = from(orm, wst, wl).toVar(), wread: N = from(albedo, wst, wl).rgb;
  // The sheet is coarser than what it speaks of: its reading is pushed about by the wax's own height.
  const nudge: N = vec2(wrough.b.sub(0.5), wrough.r.sub(0.7)).mul(0.10);
  const look = (at: N): N => texture(sheet, at.sub(vec2(paving.x, paving.z)).div(vec2(paving.w, paving.d))).level(0); // shader-ok: a fixed size
  const s: N = look(p.xz.add(nudge)).toVar();
  const high: N = p.y.add(rough.b.sub(0.75).mul(DEEP)).toVar();
  const wax: N = s.r.mul(LEVEL.span).add(LEVEL.low).add(wrough.b.sub(0.5).mul(0.010)).sub(high).toVar();
  const water: N = s.g.mul(LEVEL.span).add(LEVEL.low).sub(high).toVar();
  const waxed: N = max(smoothstep(0.0, 0.0045, wax), drop).toVar(), thick: N = max(smoothstep(0.0, 0.009, wax), drop).toVar();
  const been: N = sky.ground(p).toVar(), way: N = smoothstep(0.15, 0.7, been.x).toVar();
  const wet: N = smoothstep(0.0, 0.0035, water).mul(waxed.oneMinus()).toVar(), damp: N = max(smoothstep(-0.030, 0.002, water), 0).mul(waxed.oneMinus()).toVar();
  const open: N = s.a, soot: N = s.b.mul(rough.b.mul(0.5).add(0.6)).toVar(), standing: N = feet ? feet.open(p).toVar() : float(1);

  // No two stones from the same bed: light and dark, brown and blue. The arris is worn pale, the foot is in the dark.
  const bed: N = mix(vec3(0.70, 0.80, 0.98), vec3(1.16, 1.00, 0.80), saturate(warm)), foot: N = smoothstep(-0.55, 0.30, wear);
  const own: N = mix(read.mul(mix(bed.mul(mix(float(0.40), float(1.42), shade)), vec3(1.05, 0.42, 0.26).mul(shade.mul(0.8).add(0.5)), brick)).mul(saturate(wear).mul(0.42).add(0.86)), read.mul(0.62), grit)
    .mul(foot.mul(0.90).add(0.10)).mul(soot.mul(0.80).oneMinus()).mul(way.mul(0.20).add(0.92)).mul(damp.mul(0.45).oneMinus()).mul(wet.mul(0.35).oneMinus());
  // Thin wax is a brown skin that the stone shows through; where it is thick it is its own colour, pale along the edge it stopped at, black where it is trodden.
  const lip: N = smoothstep(0.0, 0.004, wax).mul(smoothstep(0.004, 0.016, wax).oneMinus()).mul(drop.oneMinus());
  const poured: N = mix(own.mul(vec3(0.92, 0.55, 0.24)).add(vec3(0.018, 0.009, 0.003)), wread.mul(vec3(1.44, 1.62, 1.84)), thick).mul(lip.mul(0.30).add(1)).mul(soot.mul(0.40).oneMinus()).mul(way.mul(0.22).oneMinus()).toVar();
  // Where the moon falls full on it wax would be a white hole in the picture: it takes less of that light than stone does of the same.
  const moonlit: N = sky.opening(p).mul(waxed).mul(0.42).oneMinus().clamp(0.4, 1);
  const lying: N = moonlit.mul(open.mul(0.62).add(0.38)).mul(standing.mul(0.62).add(0.38));
  m.colorNode = mix(own, poured, waxed).mul(lying);

  const bare: N = mix(rough.g, 0.30, damp.mul(0.75)).add(soot.mul(0.18));
  let r: N = mix(mix(bare, wrough.g.mul(0.58).add(way.mul(0.12)).add(soot.mul(0.06)), waxed), 0.13, wet).clamp(0.12, 1);
  if (weather.wet) { const rain: N = weather.reaches(p).toVar(); m.colorNode = (m.colorNode as N).mul(rain.mul(WET.dark).oneMinus()); r = r.mul(rain.mul(WET.smooth).oneMinus()).clamp(0.09, 1); }
  if (detail) { const turn: N = max(dot(dFdx(normalView), dFdx(normalView)), dot(dFdy(normalView), dFdy(normalView))) as N, k: N = r.toVar(); r = sqrt(sqrt(k.mul(k).mul(k).mul(k).add(min(turn.mul(0.35), 0.10)))).min(1); } // shader-ok: a sum of fourth powers and squares
  m.roughnessNode = r; m.metalnessNode = float(0);
  // How much water stands here goes along above one in the picture's alpha, for what is mirrored in it (Pipeline.mirrorNode).
  if (q.ao) m.outputNode = Fn(() => vec4(output.rgb, wet.add(1)))();
  m.aoNode = min(mix(rough.r, wrough.r, waxed), foot.mul(0.85).add(0.15)).mul(open).mul(standing);

  m.normalNode = Fn(() => {
    const t: N = from(normal, st, layer).xyz.mul(2).sub(1).toVar(), w: N = from(normal, wst, wl).xyz.mul(2).sub(1).toVar();
    const n: N = normalView.toVar(), up: N = cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz.toVar(), q0: N = dFdx(positionView).toVar(), q1: N = dFdy(positionView).toVar();
    const lay = (at: N, k: N, over: N, flat: N): N => {
      const s0: N = dFdx(at).toVar(), s1: N = dFdy(at).toVar(), a: N = cross(q1, over).toVar(), b: N = cross(over, q0).toVar();
      const T: N = a.mul(s0.x).add(b.mul(s1.x)).toVar(), B: N = a.mul(s0.y).add(b.mul(s1.y)).toVar(), det: N = max(dot(T, T), dot(B, B)), l: N = select(det.greaterThan(1e-20), float(1).div(sqrt(max(det, 1e-20))), float(0));
      return T.mul(k.x.mul(l).mul(flat)).add(B.mul(k.y.mul(l).mul(flat))).add(over.mul(max(k.z, 0.05)));
    };
    const over: N = mix(up, n, drop.mul(0.9)).toVar(), stoneN: N = lay(st, t, n, wet.mul(0.94).oneMinus().mul(damp.mul(0.35).oneMinus())).toVar();
    stoneN.assign(mix(stoneN, up, wet.mul(0.92)));
    const waxN: N = lay(wst, w, over, float(0.55)).toVar();
    // The rounded edge of a pool, out of how high the sheet says it stands beside this point.
    if (detail) {
      const e = 0.055, l0: N = s.r, dx: N = look(p.xz.add(nudge).add(vec2(e, 0))).r.sub(l0), dz: N = look(p.xz.add(nudge).add(vec2(0, e))).r.sub(l0), flat: N = smoothstep(0.012, 0.030, wax).oneMinus().mul(0.8).add(0.2);
      const slope: N = vec2(dx, dz).mul(LEVEL.span / e * 1.6).mul(flat).clamp(-0.9, 0.9).mul(drop.oneMinus());
      waxN.subAssign(cameraViewMatrix.mul(vec4(slope.x, 0, slope.y, 0)).xyz);
    }
    const all: N = mix(stoneN, waxN, waxed).toVar();
    return all.div(max(length(all), 1e-5));
  })();
  return m;
}
