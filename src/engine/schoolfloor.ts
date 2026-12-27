import { BufferAttribute, BufferGeometry, DataTexture, Group, LinearFilter, Mesh, RGBAFormat, Sphere, UnsignedByteType, Vector3, Vector4, type MeshStandardNodeMaterial } from 'three/webgpu';
import { Fn, attribute, cameraViewMatrix, cross, dFdx, dFdy, dot, float, length, max, min, mix, normalView, output, positionView, positionWorld, property, roughness, saturate, select, smoothstep, sqrt, texture, uniform, uv, varying, vec3, vec4 } from './tsl.ts';
import { PACK, TILE, type Paving } from '../world/paving.ts';
import { DEAL, SHEETS, WATER } from '../world/paving_school.ts';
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
const DEEP = 0.016, APART = 8;
class Tile extends Mesh { readonly frame = new Vector4(); }

/**
 * The floors of world/paving_school.ts: deal, setts, pages and leaves in as many draws as there are squares in the picture. Every pixel takes three readings of its
 * layer and one of the sheet, which says what is written there (chalk catches on what stands up of the grain, ink sinks into it), how high water stands, how dirty it
 * is and how open. Nothing else is asked, and nothing branches: it is lighter than the abbey's floor and than the kit's.
 */
export class SchoolFloor {
  readonly group = new Group(); readonly sheet: DataTexture; readonly near: DataTexture; readonly material: MeshStandardNodeMaterial;
  private readonly geometries: BufferGeometry[] = [];
  constructor(rooms: readonly Paving[], q: Quality, surfaces: Surfaces, sky: Sky, feet: Feet | null, weather: WeatherAir) {
    const wide = Math.max(1024, ...rooms.map((p) => p.sheetW + APART)), at = new Map<Paving, [number, number]>(); let x = 0, y = 0, row = 0;
    for (const p of [...rooms].sort((a, b) => b.sheetH - a.sheetH)) { if (x + p.sheetW > wide) { x = 0; y += row; row = 0; } at.set(p, [x, y]); x += p.sheetW + APART; row = Math.max(row, p.sheetH + APART); }
    const W = (wide + 3) & ~3, H = (y + row + 3) & ~3, all = new Uint8Array(W * H * 4);
    for (const [p, [X, Y]] of at) for (let r = 0; r < p.sheetH; r++) all.set(p.sheet.subarray(r * p.sheetW * 4, (r + 1) * p.sheetW * 4), ((Y + r) * W + X) * 4);
    this.sheet = this.near = new DataTexture(all, W, H, RGBAFormat, UnsignedByteType);
    this.sheet.minFilter = this.sheet.magFilter = LinearFilter; this.sheet.generateMipmaps = false; this.sheet.needsUpdate = true;
    this.material = material(q, surfaces, sky, feet, weather, this.sheet);
    for (const [p, [X, Y]] of at) for (const s of p.parts) {
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(s.position, 3, true)); g.setAttribute('normal', new BufferAttribute(s.normal, 3, true)); g.setAttribute('uv', new BufferAttribute(s.uv, 2, true)); g.setAttribute('stone', new BufferAttribute(s.stone, 4, true));
      g.setIndex(new BufferAttribute(s.index, 1)); g.boundingSphere = new Sphere(new Vector3(0, 0, 0), (p.tile ?? TILE) * 0.95 / PACK.reach);
      const m = new Tile(g, this.material); m.name = 'school floor'; m.receiveShadow = true; m.castShadow = false; m.matrixAutoUpdate = false;
      m.frame.set((X - p.x * p.per) / W, (Y - p.z * p.per) / H, p.per / W, p.per / H);
      m.position.set(s.x, 0, s.z); m.scale.setScalar(PACK.reach); m.updateMatrix(); m.updateMatrixWorld(true);
      this.geometries.push(g); this.group.add(m);
    }
    this.group.name = 'school floor'; this.group.matrixAutoUpdate = false;
  }
  show(all: boolean) { for (let i = 0; i < this.group.children.length; i++) this.group.children[i]!.frustumCulled = !all; }
  dispose() { for (const g of this.geometries) g.dispose(); this.material.dispose(); this.sheet.dispose(); }
}

function material(q: Quality, { albedo, normal, orm, soft }: Surfaces, sky: Sky, feet: Feet | null, weather: WeatherAir, sheet: DataTexture): MeshStandardNodeMaterial {
  const m = solid(q), st: N = uv().mul(PACK.uv), packed: N = attribute('stone', 'vec4'), layerAt: N = packed.x.mul(255), layer: N = layerAt.add(0.5).floor().toInt(), p: N = positionWorld;
  m.name = 'school floor';
  const about = varying(vec3(packed.y, packed.z.mul(2), packed.w.mul(2).sub(1)), 'vStone') as N, shade: N = about.x, warm: N = about.y, wear: N = about.z;
  const is = (l: number): N => saturate(layerAt.sub(l).abs().mul(4).oneMinus()), keep = (type: string, name: string): N => property(type, `deal${name}`);
  const kRough: N = keep('float', 'Rough'), kOpen: N = keep('float', 'Open'), kBump: N = keep('vec3', 'Bump'), kWet: N = keep('float', 'Wet'), kFlat: N = keep('float', 'Flat');
  const frame: N = (uniform(new Vector4()) as N).onObjectUpdate((f: { object: Tile }) => f.object.frame);

  m.colorNode = Fn(() => {
    const deal: N = is(DEAL).toVar(), page: N = is(SHEETS).toVar(), lies: N = page.oneMinus().toVar();
    const rough: N = (texture(orm, st).depth(layer).bias(soft) as N).toVar(), read: N = (texture(albedo, st).depth(layer) as N).rgb;
    kBump.assign((texture(normal, st).depth(layer).bias(soft) as N).xyz.mul(2).sub(1));
    const grain: N = mix(rough.g.sub(0.5), rough.b.sub(0.62), deal).toVar(), s: N = (texture(sheet, p.xz.mul(frame.zw).add(frame.xy)) as N).level(0).toVar();
    const been: N = sky.ground(p).toVar(), way: N = smoothstep(0.12, 0.75, been.x.add(grain.mul(0.5))).mul(lies).toVar(), top: N = smoothstep(-0.2, 0.4, wear).toVar();
    // No two boards out of one tree: grey ones and brown ones, tarred ones, and the pale one that was put in last week.
    const hue: N = mix(vec3(0.84, 0.95, 1.10), vec3(1.20, 1.00, 0.74), saturate(warm)), tar: N = smoothstep(0.05, 0.35, shade).oneMinus().mul(0.42).mul(way.mul(0.8).oneMinus());
    const c: N = read.mul(mix(vec3(shade.mul(2.1)), hue.mul(shade.mul(1.15).add(0.68)).mul(tar.oneMinus()), lies)).toVar();
    // Where boots go the tar has gone and the wood is pale and smooth.
    c.mulAssign(way.mul(deal.mul(0.34).add(0.12)).add(1)); c.mulAssign(top.mul(0.93).add(0.07));
    const dirt: N = s.b.mul(lies).mul(grain.mul(-0.9).add(0.95)).clamp(0, 1).toVar(); c.mulAssign(dirt.mul(0.74).oneMinus());
    // Ink goes down into the grain and has a darker rim where it dried; chalk only holds on what stands up.
    const said: N = s.r.mul(2).sub(1.004).toVar(), ink: N = smoothstep(0.30, 0.46, said.negate().add(grain.mul(-0.22))).mul(lies).mul(top).toVar(), rim: N = smoothstep(0.42, 0.62, said.negate()).oneMinus().mul(ink);
    c.assign(mix(c, vec3(0.010, 0.012, 0.030).add(c.mul(0.10)), ink.mul(rim.mul(0.12).add(0.80))));
    const film: N = saturate(said).mul(lies).mul(top).toVar(), chalk: N = max(smoothstep(0.44, 0.74, film.add(grain.mul(0.60))).mul(0.66), film.mul(0.18)).mul(way.mul(0.45).oneMinus()).toVar();
    c.assign(mix(c, vec3(0.56, 0.585, 0.575), chalk));
    // Water lies in what is cupped and sunk, and darkens a hand's breadth round itself.
    const high: N = p.y.sub(select(p.y.lessThan(-0.12), float(-0.2), float(0))).add(rough.b.sub(0.72).mul(DEEP).mul(deal)).sub(rough.g.sub(0.5).mul(0.008).mul(deal.oneMinus())).toVar();
    const water: N = s.g.mul(WATER.span).add(WATER.low).sub(high).toVar(), some: N = smoothstep(0.02, 0.10, s.g).mul(lies);
    const wet: N = smoothstep(0.0, 0.004, water).mul(some).mul(top).toVar(), damp: N = smoothstep(-0.022, 0.002, water).mul(some).toVar();
    c.mulAssign(damp.mul(0.46).oneMinus()); c.mulAssign(wet.mul(0.30).oneMinus());
    const open: N = s.a, standing: N = feet ? feet.open(p).toVar() : float(1);
    c.mulAssign(open.mul(0.60).add(0.40)); c.mulAssign(standing.mul(0.62).add(0.38));
    const r: N = mix(mix(rough.g.sub(way.mul(0.10).mul(deal)).add(chalk.mul(0.3)).add(dirt.mul(0.14)), 0.34, damp.mul(0.75)), 0.11, wet).sub(ink.mul(0.10).mul(damp.oneMinus())).toVar();
    if (weather.wet) { const rain: N = weather.reaches(p).toVar(); c.mulAssign(rain.mul(WET.dark).oneMinus()); r.mulAssign(rain.mul(WET.smooth).oneMinus()); }
    kRough.assign(r.clamp(0.10, 1)); kWet.assign(wet); kFlat.assign(max(wet.mul(0.95), damp.mul(0.3))); kOpen.assign(min(rough.r, top.mul(0.85).add(0.15)).mul(open).mul(standing));
    return c;
  })();
  let r: N = kRough;
  if (q.detail) { const turn: N = max(dot(dFdx(normalView), dFdx(normalView)), dot(dFdy(normalView), dFdy(normalView))) as N; r = sqrt(sqrt(r.mul(r).mul(r).mul(r).add(min(turn.mul(0.35), 0.10)))).min(1); } // shader-ok: a sum of fourth powers and squares
  m.roughnessNode = r; m.metalnessNode = float(0); m.aoNode = kOpen; m.userData['coat'] = coated(roughness).mul(kWet.oneMinus());
  if (q.ao) m.outputNode = Fn(() => vec4(output.rgb, kWet.add(1)))();
  m.normalNode = Fn(() => {
    const n: N = normalView.toVar(), up: N = cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz.toVar(), q0: N = dFdx(positionView).toVar(), q1: N = dFdy(positionView).toVar(), s0: N = dFdx(st).toVar(), s1: N = dFdy(st).toVar();
    const a: N = cross(q1, n).toVar(), b: N = cross(n, q0).toVar(), T: N = a.mul(s0.x).add(b.mul(s1.x)).toVar(), B: N = a.mul(s0.y).add(b.mul(s1.y)).toVar(), det: N = max(dot(T, T), dot(B, B)), l: N = select(det.greaterThan(1e-20), float(1).div(sqrt(max(det, 1e-20))), float(0));
    const all: N = T.mul(kBump.x.mul(l)).add(B.mul(kBump.y.mul(l))).add(n.mul(max(kBump.z, 0.05))).toVar();
    all.assign(mix(all, up, kFlat));
    return all.div(max(length(all), 1e-5));
  })();
  return m;
}
