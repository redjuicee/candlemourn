import { BufferAttribute, BufferGeometry, DataTexture, LinearFilter, Mesh, RGBAFormat, Sphere, UnsignedByteType, Vector3, Vector4, type MeshStandardNodeMaterial } from 'three/webgpu';
import { Fn, attribute, cameraViewMatrix, cross, dFdx, dFdy, dot, float, length, max, min, mix, normalView, output, positionView, positionWorld, property, roughness, saturate, select, smoothstep, sqrt, texture, uv, varying, vec3, vec4 } from './tsl.ts';
import { PACK } from '../world/paving.ts';
import { OAK, type HousePaving } from '../world/paving_house.ts';
import { SOLID, type Piece } from '../world/kit.ts';
import type { DungeonData, SkyHole } from '../world/types.ts';
import { solid } from './cheap.ts';
import { coated } from './shine.ts';
import type { Feet } from './feet.ts';
import type { LightGrid } from './lights.ts';
import type { Quality } from './quality.ts';
import type { Surfaces } from './surfaces.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/**
 * The floor of the Late House (world/paving_house.ts) in one draw: three readings of the layer and one of the sheet. Where feet go the oak is pale, smooth and
 * waxed, and the fire lies on it as a long soft streak; where they don't it is dark and dry. Nothing branches.
 */
export class HouseFloor {
  readonly mesh: Mesh; readonly sheet: DataTexture; readonly material: MeshStandardNodeMaterial;
  constructor(p: HousePaving, q: Quality, surfaces: Surfaces, feet: Feet | null) {
    this.sheet = new DataTexture(p.sheet as Uint8Array<ArrayBuffer>, p.w, p.h, RGBAFormat, UnsignedByteType); this.sheet.minFilter = this.sheet.magFilter = LinearFilter; this.sheet.generateMipmaps = false; this.sheet.needsUpdate = true;
    this.material = material(q, surfaces, feet, this.sheet, new Vector4(-p.x * p.per / p.w, -p.z * p.per / p.h, p.per / p.w, p.per / p.h));
    const g = new BufferGeometry(), s = p.square;
    g.setAttribute('position', new BufferAttribute(s.position, 3, true)); g.setAttribute('normal', new BufferAttribute(s.normal, 3, true)); g.setAttribute('uv', new BufferAttribute(s.uv, 2, true)); g.setAttribute('stone', new BufferAttribute(s.stone, 4, true));
    g.setIndex(new BufferAttribute(s.index, 1)); g.boundingSphere = new Sphere(new Vector3(), 1);
    const m = this.mesh = new Mesh(g, this.material); m.name = 'house floor'; m.receiveShadow = true; m.castShadow = false; m.matrixAutoUpdate = false; m.position.set(s.x, 0, s.z); m.scale.setScalar(PACK.reach); m.updateMatrix(); m.updateMatrixWorld(true);
  }
  dispose() { this.mesh.geometry.dispose(); this.material.dispose(); this.sheet.dispose(); }
}

function material(q: Quality, { albedo, normal, orm, soft }: Surfaces, feet: Feet | null, sheet: DataTexture, frame: Vector4): MeshStandardNodeMaterial {
  const m = solid(q), st: N = uv().mul(PACK.uv), packed: N = attribute('stone', 'vec4'), layerAt: N = packed.x.mul(255), layer: N = layerAt.add(0.5).floor().toInt(), p: N = positionWorld;
  m.name = 'house floor';
  const about = varying(vec3(packed.y, packed.z, packed.w.mul(2).sub(1)), 'vBoard') as N, shade: N = about.x, warm: N = about.y, wear: N = about.z;
  const oak: N = saturate(layerAt.sub(OAK).abs().mul(4).oneMinus()), iron: N = saturate(layerAt.sub(5).abs().mul(4).oneMinus()), keep = (type: string, name: string): N => property(type, `oak${name}`);
  const kRough: N = keep('float', 'Rough'), kOpen: N = keep('float', 'Open'), kBump: N = keep('vec3', 'Bump'), kFlat: N = keep('float', 'Flat'), kShine: N = keep('float', 'Shine');
  m.colorNode = Fn(() => {
    const wood: N = oak.toVar(), rough: N = (texture(orm, st).depth(layer).bias(soft) as N).toVar(), read: N = (texture(albedo, st).depth(layer) as N).rgb;
    kBump.assign((texture(normal, st).depth(layer).bias(soft) as N).xyz.mul(2).sub(1));
    const s: N = (texture(sheet, p.xz.mul(vec4(frame).zw).add(vec4(frame).xy)) as N).level(0).toVar(), light: N = dot(read, vec3(0.3, 0.55, 0.15)).toVar(), grain: N = smoothstep(0.020, 0.062, light).sub(0.5).toVar();
    const way: N = smoothstep(0.16, 0.80, s.r.add(grain.mul(0.34))).toVar(), top: N = smoothstep(-0.3, 0.55, wear).toVar();
    // No two boards out of one tree: grey ones, red ones, nearly black ones, and what was put in last year. The grain is drawn harder than it was painted.
    const hue: N = mix(vec3(0.74, 0.80, 0.86), vec3(1.34, 0.92, 0.58), saturate(warm)), plank: N = mix(vec3(light), read, 1.25).mul(hue).mul(shade.mul(1.20).add(0.34)).mul(grain.mul(0.70).add(1)).toVar();
    // Red quarry tiles, or grey flags.
    const tile: N = vec3(light).mul(mix(vec3(0.86, 0.88, 0.90), vec3(1.70, 0.70, 0.42), smoothstep(0.42, 0.68, warm))).mul(shade.mul(0.95).add(0.40));
    const c: N = mix(tile, plank, wood).toVar();
    // Three hundred years of feet: the dark has gone out of it and the wood is honey.
    c.assign(mix(c, mix(c.mul(1.22), vec3(0.150, 0.093, 0.050).mul(grain.mul(0.95).add(1)).mul(shade.mul(0.4).add(0.8)), wood.mul(0.62)), way.mul(0.85)));
    c.mulAssign(top.mul(0.94).add(0.06));
    const dirt: N = s.b.mul(grain.mul(-0.7).add(1)).clamp(0, 1).toVar(); c.assign(mix(c, vec3(0.012, 0.009, 0.007), dirt.mul(0.62)));
    const wax: N = smoothstep(0.32, 0.55, s.g.add(grain.mul(0.18))).mul(top).toVar(), rim: N = smoothstep(0.55, 0.85, s.g).oneMinus().mul(wax);
    c.assign(mix(c, mix(vec3(0.42, 0.315, 0.180), vec3(0.30, 0.215, 0.115), rim), wax.mul(0.86))); c.assign(mix(c, vec3(0.05), iron.mul(0.8)));
    const open: N = s.a, standing: N = feet ? feet.open(p).toVar() : float(1);
    c.mulAssign(open.mul(0.66).add(0.34)); c.mulAssign(standing.mul(0.62).add(0.38));
    kRough.assign(mix(mix(rough.g, float(0.40), way.mul(0.80)).add(dirt.mul(0.18)).sub(grain.mul(0.12)), 0.36, max(wax, iron)).clamp(0.24, 1)); kFlat.assign(way.mul(0.45).add(wax.mul(0.3)));
    kShine.assign(way.mul(dirt.oneMinus()).mul(top)); kOpen.assign(min(rough.r, top.mul(0.9).add(0.1)).mul(open).mul(standing));
    return c;
  })();
  let r: N = kRough;
  if (q.detail) { const turn: N = max(dot(dFdx(normalView), dFdx(normalView)), dot(dFdy(normalView), dFdy(normalView))) as N; r = sqrt(sqrt(r.mul(r).mul(r).mul(r).add(min(turn.mul(0.35), 0.10)))).min(1); } // shader-ok: a sum of fourth powers and squares
  m.roughnessNode = r; m.metalnessNode = float(0); m.aoNode = kOpen; m.userData['coat'] = coated(roughness);
  // Waxed boards mirror a little of what stands on them (Pipeline.mirrorNode).
  if (q.ao) m.outputNode = Fn(() => vec4(output.rgb, kShine.mul(0.5).add(1)))();
  m.normalNode = Fn(() => {
    const n: N = normalView.toVar(), up: N = cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz.toVar(), q0: N = dFdx(positionView).toVar(), q1: N = dFdy(positionView).toVar(), s0: N = dFdx(st).toVar(), s1: N = dFdy(st).toVar();
    const a: N = cross(q1, n).toVar(), b: N = cross(n, q0).toVar(), T: N = a.mul(s0.x).add(b.mul(s1.x)).toVar(), B: N = a.mul(s0.y).add(b.mul(s1.y)).toVar(), det: N = max(dot(T, T), dot(B, B)), l: N = select(det.greaterThan(1e-20), float(1).div(sqrt(max(det, 1e-20))), float(0));
    const all: N = T.mul(kBump.x.mul(l)).add(B.mul(kBump.y.mul(l))).add(n.mul(max(kBump.z, 0.05))).toVar();
    all.assign(mix(all, n, kFlat)); all.assign(mix(all, up, kFlat.mul(0.25)));
    return all.div(max(length(all), 1e-5));
  })();
  return m;
}

/** What stands in the way of the fire's light at home, as circles: x, z, radius (LightGrid.setOccluders). Whatever is long is three of them. */
export function standingAtHome(d: DungeonData): number[] {
  const out: number[] = []; if (!d.home) return out; const r = d.rooms[d.home.room]!, P = d.pieces;
  for (let i = 0; i < P.count; i++) {
    const n = d.pieceNames[P.piece[i]!] as Piece, x = P.x[i]!, z = P.z[i]!, s = SOLID[n], k = P.scale[i] || 1; if (!s || P.y[i]! > 0.1 || x < r.x || z < r.z || x > r.x + r.w || z > r.z + r.d || n === 'hearth') continue;
    if (/^(bench|stool|firewood|house_bucket|cupboard|shelf|house_dresser|house_case)/.test(n)) continue; // too low, or against a wall
    const w = s[0] * k, b = (s[1] || s[0]) * k, thin = Math.min(w, b), c = Math.cos(P.rot[i]!), q = Math.sin(P.rot[i]!), legs = n === 'house_table' || n === 'table_laid' || n === 'house_bed' ? 0.62 : 0.86;
    if (w > b * 1.5) for (const u of [-1, 0, 1]) out.push(x + c * u * (w - thin), z - q * u * (w - thin), thin * legs); else out.push(x, z, Math.max(w, b) * legs);
  }
  return out;
}
/** How the lights of the house burn, over what a light of their kind is worth elsewhere: gain, how wide they begin, how far they go. The fire is the light, everything else is a small pool of its own, and between them it may be dark. */
const BURNS: Readonly<Record<string, readonly [number, number, number]>> = { brazier: [1.75, 4.2, 13], torch: [0.80, 0.55, 4.4], vat: [0.42, 2.2, 5.2], candle: [0.55, 0.6, 3.6], cold: [1.2, 2.2, 3.4] };
export function lightHouse(lights: LightGrid, id: number, kind: string) { const b = BURNS[kind]; if (!b) return; lights.r[id]! *= b[0]; lights.g[id]! *= b[0]; lights.b[id]! *= b[0]; lights.soft[id] = b[1]; lights.radius[id] = b[2]; if (kind === 'brazier') lights.y[id] = 0.95; }
/** The moon through the windows of the house: the plan has a square under each (world/home.ts), the picture leaded panes, longer than they should be. The plan stays as it is, to the byte. */
export function panes(holes: readonly SkyHole[], d: DungeonData): SkyHole[] {
  const r = d.home ? d.rooms[d.home.room] : undefined;
  return holes.map((h) => {
    if (!r || h.shape !== 0 || h.strength !== 0.5 || h.x < r.x - 1 || h.x > r.x + r.w + 1 || h.z < r.z - 1 || h.z > r.z + r.d + 1) return h;
    if (h.w === 0.9 && h.d === 1.5) return { ...h, x: h.x + 0.25, z: h.z - 0.15, w: 1.05, d: 1.7, shape: 6, strength: 0.55 };
    return h.w === 1.6 && h.d === 0.9 ? { ...h, x: h.x + 0.05, z: h.z + 0.2, w: 1.05, d: 2.2, rot: Math.PI / 2, shape: 6, strength: 1 } : h;
  });
}
