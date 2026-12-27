/**
 * What stands in the Top Orchard and is made in code: the ground with its grass, its petals and the frost that comes over it, the apple trees in
 * blossom, their lanterns and the apples. Each is one draw, there only on that job.
 */
import { BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, DataTexture, LinearFilter, Mesh, RGBAFormat, SphereGeometry, TorusGeometry, Vector3, Vector4, type Scene } from 'three/webgpu';
import { Discard, Fn, atan, attribute, cameraPosition, cos, dot, float, fract, max, mix, positionWorld, saturate, screenCoordinate, select, sin, sqrt, texture, transformNormalToView, uniform, varying, vec2, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Rng } from '../../core/math.ts';
import type { Game } from '../../game/game.ts';
import { coldAt, picking } from '../../game/jobs/orchard.ts';
import { Tile } from '../../world/types.ts';
import { Instances } from '../buffer.ts';
import { calm, relief } from '../../engine/matter.ts';
import { part, type Stuff } from '../nights/props.ts';
import { ramp } from '../ramp.ts';
import { LeanMaterial } from '../../engine/shine.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/** Cells of the map of the frost, along one side, and metres of ground beyond the hedge that it still covers. */
const MAP = 96, BEYOND = 5;

/** The grass, and what is on it. The frost grows and melts by itself in a small map on the main thread, a quarter of it each frame. */
export class Frost {
  readonly mesh: Mesh;
  private readonly data = new Uint8Array(MAP * MAP * 4);
  private readonly ice = new Float32Array(MAP * MAP);
  private readonly map: DataTexture;
  private readonly over = uniform(new Vector4()) as N;
  private row = 0;

  constructor(noise: DataTexture) {
    this.map = new DataTexture(this.data, MAP, MAP, RGBAFormat); this.map.magFilter = this.map.minFilter = LinearFilter; this.map.needsUpdate = true;
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1]), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const m = new LeanMaterial(); m.name = 'fx frost'; m.metalness = 0;
    const o: N = this.over, p: N = attribute('position', 'vec3');
    m.positionNode = vec3(p.x.mul(o.z).add(o.x), 0.03, p.z.mul(o.z).add(o.y));
    const at: N = positionWorld.xz, uv: N = at.sub(o.xy).div(max(o.z.mul(2), 1)).add(0.5);
    const here: N = texture(this.map, uv), big: N = texture(noise, at.mul(0.11)), mid: N = texture(noise, at.mul(0.43).add(0.31)), fine: N = texture(noise, at.mul(1.9).add(0.17)), blades: N = texture(noise, vec2(at.x.sub(at.y).mul(2.6), at.x.add(at.y).mul(0.75)));
    // It comes in along the blades: ferns first, then white.
    const ragged: N = mid.x.sub(0.5).mul(0.55).add(fine.z.mul(0.22)).add(blades.y.sub(0.5).mul(0.35)), ice: N = ramp(0.34, 0.62, here.x.add(ragged)), edge: N = ramp(0.22, 0.42, here.x.add(ragged)).mul(ice.oneMinus());
    const speck: N = texture(noise, at.mul(3.1)), petal: N = ramp(0.80, 0.85, speck.y.add(here.y.mul(0.25)).add(mid.x.sub(0.5).mul(0.10))).mul(ramp(0.10, 0.5, here.y));
    const far: N = here.z, land: N = ramp(0.0, 0.16, far.sub(mid.x.mul(0.6).add(0.05)));
    m.colorNode = Fn(() => {
      const grass: N = mix(vec3(0.026, 0.050, 0.018), vec3(0.070, 0.112, 0.036), saturate(blades.x.mul(0.7).add(big.x.sub(0.5).mul(1.1)))).mul(fine.x.mul(0.45).add(0.75)).toVar();
      grass.assign(mix(grass, vec3(0.72, 0.47, 0.44), petal.mul(0.85)));
      const white: N = mix(vec3(0.30, 0.37, 0.44), vec3(0.78, 0.86, 0.94), saturate(blades.x.mul(0.75).add(fine.y.mul(0.5)).sub(0.08)));
      const near: N = mix(mix(grass, vec3(0.40, 0.50, 0.55), edge.mul(blades.y.mul(0.8))), white, ice.mul(0.92));
      // The grass is the field's own (engine/fieldfloor.ts), and this is only what lies on it: rime in ferns and then whole, and petals. The rest is left out, with ragged edges.
      Discard(max(max(ramp(0.40, 0.60, ice.add(blades.y.sub(0.5).mul(0.7))), ramp(0.42, 0.55, edge.mul(blades.y.mul(1.5)))), ramp(0.45, 0.55, petal)).lessThan(0.5).or(land.lessThan(0.35)));
      return near;
    })();
    m.roughnessNode = mix(float(0.95), mix(float(0.55), float(0.28), fine.x), ice);
    // A slope for every blade, so that lanterns lie on it.
    const n: N = vec3(blades.x.sub(0.5).mul(0.6).add(fine.x.sub(0.5).mul(0.3)), 1, blades.y.sub(0.5).mul(0.6).add(fine.y.sub(0.5).mul(0.3)));
    m.normalNode = transformNormalToView(n.div(sqrt(max(dot(n, n), 1e-4))));
    // It keeps a little of the sky for itself, and there are points in it that wink as one walks.
    const wink: N = ramp(0.93, 0.99, fract(speck.y.mul(7.3).add(speck.x.mul(3.1)).add(cameraPosition.x.add(cameraPosition.z).mul(0.05)))).mul(ramp(0.6, 0.72, speck.x));
    m.emissiveNode = vec3(0.030, 0.050, 0.075).mul(ice.mul(0.8).add(edge.mul(0.9))).add(vec3(0.5, 0.65, 0.8).mul(wink).mul(ice)).mul(saturate(far));
    this.mesh = new Mesh(g, m); this.mesh.name = 'fx frost'; this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.castShadow = false; this.mesh.matrixAutoUpdate = false;
  }
  add(s: Scene) { s.add(this.mesh); }
  /** On another ground: what never changes on it is worked out once. */
  lay(g: Game) {
    const d = g.dungeon;
    const half = picking.r + BEYOND, step_ = (half * 2) / MAP;
    (this.over.value as Vector4).set(picking.x, picking.z, half, 0);
    for (let j = 0, i = 0; j < MAP; j++) for (let k = 0; k < MAP; k++, i++) {
      const x = picking.x - half + (k + 0.5) * step_, z = picking.z - half + (j + 0.5) * step_, o = i * 4;
      let near = 99; for (let t = 0; t < picking.tx.length; t++) near = Math.min(near, Math.hypot(x - picking.tx[t]! + 0.7, z - picking.tz[t]! + 0.7));
      let land = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const u = Math.floor(x + a * 0.8), v = Math.floor(z + b * 0.8), k = u >= 0 && u < d.w && v >= 0 && v < d.h ? d.tile[v * d.w + u] : Tile.Void; if (k === Tile.Floor || k === Tile.Gate) land++; }
      this.ice[i] = coldAt(x, z) ? 1 : 0; this.data[o] = this.ice[i]! * 255; this.data[o + 1] = 255 * Math.max(0, 1 - near / 3.6); this.data[o + 2] = Math.min(255, land * 24); this.data[o + 3] = 255;
    }
    this.map.needsUpdate = true;
  }
  /** Drawn before the floor it lies on, which is hidden under all of it and then costs nothing (the scene draws in the order of its list). */
  first(s: Scene) { const c = s.children, at = c.findIndex((o) => /^kit (stubble|track|thresh)/.test(o.name)), i = c.indexOf(this.mesh); if (at >= 0 && i > at) { c.splice(i, 1); c.splice(at, 0, this.mesh); } } // alloc-ok: once, when the ground is laid
  frame(dt: number) {
    const half = picking.r + BEYOND, step_ = (half * 2) / MAP, { ice, data } = this, first = this.row, up = Math.min(1, dt * 4 * 1.1), down = Math.min(1, dt * 4 * 2.2);
    this.row = (first + 1) % 4;
    for (let j = first; j < MAP; j += 4) for (let k = 0; k < MAP; k++) {
      const i = j * MAP + k; if (data[i * 4 + 2] === 0) continue;
      const cold = coldAt(picking.x - half + (k + 0.5) * step_, picking.z - half + (j + 0.5) * step_), v = ice[i]!;
      if (cold ? v >= 1 : v <= 0) continue;
      const now = cold ? Math.min(1, v + up) : Math.max(0, v - down); ice[i] = now; data[i * 4] = now * 255;
    }
    this.map.needsUpdate = true;
  }
  dispose() { this.map.dispose(); }
}

/** Height of the lantern over the ground, and where the trunk stands from it, along x and z. */
export const HANGS = 1.72, TRUNK = -1.0;

/** An old apple tree, kept low so that one can reach: a trunk that leans, five limbs, and blossom all over them. The lantern hangs at the origin, HANGS up. */
function treeGeometry(): BufferGeometry {
  const rng = new Rng(77), list: BufferGeometry[] = [], up = new Vector3(0, 1, 0), dir = new Vector3(), mid = new Vector3();
  const bark = (y: number): Stuff => ({ c: [0.105 + y * 0.012, 0.082 + y * 0.012, 0.060 + y * 0.012], rough: 0.92, metal: 0 });
  const limb = (a: Vector3, b: Vector3, r0: number, r1: number) => {
    const thick = r0 > 0.1, g = new CylinderGeometry(r1, r0, a.distanceTo(b) * 1.06, thick ? 15 : 7, thick ? 7 : 3), p = g.getAttribute('position'), twist = rng.range(0, 6);
    // Bark in ridges that wind up the trunk, and knots in it.
    for (let i = 0; i < p.count; i++) { const q = Math.atan2(p.getX(i), p.getZ(i)), k = 1 + (thick ? 0.15 * Math.sin(q * 5 + p.getY(i) * 2.6 + twist) + 0.07 * Math.sin(q * 3 - p.getY(i) * 9) : 0.12 * Math.sin(q * 2 + p.getY(i) * 11 + twist)); p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k); }
    g.computeVertexNormals();
    const m = new Mesh(g); m.quaternion.setFromUnitVectors(up, dir.copy(b).sub(a).normalize()); // shader-ok: no shader, and a limb has a length
    m.position.copy(mid.copy(a).add(b).multiplyScalar(0.5)); m.updateMatrix(); g.applyMatrix4(m.matrix);
    list.push(part(g.toNonIndexed(), (x, y, z) => { const s = bark(y), k = 0.62 + 0.55 * Math.abs(Math.sin(Math.atan2(x - a.x, z - a.z) * 2.5 + y * 1.3 + twist)); return { ...s, c: [s.c[0]! * k, s.c[1]! * k, s.c[2]! * k] }; }));
  };
  const at = new Vector3(TRUNK, 0, TRUNK), fork = new Vector3(TRUNK - 0.12, 1.25, TRUNK + 0.06), tips: Vector3[] = [];
  limb(at, new Vector3(TRUNK + 0.06, 0.65, TRUNK - 0.03), 0.27, 0.19); limb(new Vector3(TRUNK + 0.06, 0.62, TRUNK - 0.03), fork, 0.19, 0.16);
  for (const [a, out, high] of [[0.79, 1.42, 2.15], [2.1, 1.25, 2.5], [3.5, 1.2, 2.75], [4.7, 1.25, 2.55], [5.9, 1.15, 2.4]] as const) {
    const tip = new Vector3(fork.x + Math.sin(a) * out, high, fork.z + Math.cos(a) * out), knee = new Vector3().lerpVectors(fork, tip, 0.5).add(new Vector3(0, 0.22, 0));
    limb(fork, knee, 0.12, 0.075); limb(knee, tip, 0.075, 0.03); tips.push(knee, tip);
    const twig = new Vector3(tip.x + rng.range(-0.5, 0.5), tip.y + 0.35, tip.z + rng.range(-0.5, 0.5)); limb(knee, twig, 0.04, 0.015); tips.push(twig);
  }
  tips.push(new Vector3(fork.x, 2.75, fork.z));
  // Blossom sits on twigs, in bunches of six or so with air between them: balls with flowers stuck on were a toy's tree.
  const at_: number[] = [], nor: number[] = [], dye: number[] = [], what: number[] = [], face: number[] = [], way = new Vector3(), end = new Vector3();
  const one = (px: number, py: number, pz: number, nx: number, ny: number, nz: number, s: number, col: readonly number[], leaf: boolean) => {
    const l0 = Math.hypot(nx, ny, nz) || 1; nx /= l0; ny /= l0; nz /= l0;
    // Any direction across the face of it, turned at random.
    let ux = rng.range(-1, 1), uy = rng.range(-1, 1), uz = rng.range(-1, 1); const k = ux * nx + uy * ny + uz * nz; ux -= k * nx; uy -= k * ny; uz -= k * nz; const l = Math.hypot(ux, uy, uz) || 1; ux /= l; uy /= l; uz /= l;
    const vx = ny * uz - nz * uy, vy = nz * ux - nx * uz, vz = nx * uy - ny * ux;
    // The light falls on the whole crown and not on every flower for itself.
    const wx = px - fork.x, wy = py - 1.7, wz = pz - fork.z, w = Math.hypot(wx, wy, wz) || 1;
    for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const) { face.push(e + (leaf ? 3 : 0), f); at_.push(px + (ux * e + vx * f) * s, py + (uy * e + vy * f) * s, pz + (uz * e + vz * f) * s); nor.push(nx * 0.55 + wx / w * 0.6, ny * 0.55 + wy / w * 0.6 + 0.2, nz * 0.55 + wz / w * 0.6); dye.push(col[0]!, col[1]!, col[2]!); what.push(0.8, 0, 1, 0); }
  };
  for (const t of tips) for (let c = 0; c < 6; c++) {
    const out = Math.atan2(t.x - fork.x, t.z - fork.z) + rng.range(-1.5, 1.5), long = rng.range(0.42, 0.86);
    way.set(Math.sin(out) * long, rng.range(-0.22, 0.62) * long, Math.cos(out) * long); end.copy(t).add(way);
    const g = new CylinderGeometry(0.007, 0.020, long, 4, 1, true), m = new Mesh(g); m.quaternion.setFromUnitVectors(up, dir.copy(way).normalize()); m.position.copy(t).addScaledVector(way, 0.5); m.updateMatrix(); g.applyMatrix4(m.matrix); list.push(part(g.toNonIndexed(), (_x, y) => bark(y))); // shader-ok: no shader, and a twig has a length
    for (let n = 0; n < 7; n++) {
      const f = 0.12 + 0.92 * (n + rng.range(-0.3, 0.3)) / 6, bx = t.x + way.x * f + rng.range(-0.07, 0.07), by = t.y + way.y * f + rng.range(-0.03, 0.09), bz = t.z + way.z * f + rng.range(-0.07, 0.07), full = rng.range(0.085, 0.135), old = rng.next();
      // What one sees between them is further in, and dark.
      one(bx, by - 0.02, bz, rng.range(-0.4, 0.4), 1, rng.range(-0.4, 0.4), full * 1.05, [0.15, 0.055, 0.062], false);
      for (let j = 0; j < 6; j++) {
        const h = rng.range(-0.35, 1), q = rng.next() * 6.283, k = Math.sqrt(Math.max(0, 1 - h * h)), nx = Math.sin(q) * k, nz = Math.cos(q) * k, deep = 0.62 + 0.38 * Math.max(0, h), bud = rng.next() < (old < 0.25 ? 0.5 : 0.08);
        const col = (bud ? [0.74, 0.25, 0.31] : [0.92, 0.68 + rng.next() * 0.15, 0.67 + rng.next() * 0.14]).map((v) => v * deep);
        one(bx + nx * full, by + h * full * 0.75, bz + nz * full, nx, h + 0.35, nz, bud ? rng.range(0.028, 0.040) : rng.range(0.046, 0.072), col, false);
      }
      if (n % 2 === 0) { const q = rng.next() * 6.283; one(bx + Math.sin(q) * full * 1.25, by + rng.range(-0.05, 0.05), bz + Math.cos(q) * full * 1.25, Math.sin(q) * 0.5, 1, Math.cos(q) * 0.5, rng.range(0.07, 0.10), [0.12, 0.19, 0.055], true); }
    }
  }
  const petals = new BufferGeometry();
  petals.setAttribute('position', new BufferAttribute(new Float32Array(at_), 3)); petals.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); petals.setAttribute('dye', new BufferAttribute(new Float32Array(dye), 3)); petals.setAttribute('stuff', new BufferAttribute(new Float32Array(what), 4)); petals.setAttribute('way', new BufferAttribute(new Float32Array(what.length), 4));
  const all = mergeGeometries([...list.map((g) => (g.index ? g.toNonIndexed() : g)), petals])!, n = all.getAttribute('position').count, own = new Float32Array(n * 2).fill(9); own.set(face, n * 2 - face.length);
  // Where on its own petals a corner is, -1 to 1 either way; 9 on whatever is no blossom, and 3 to the right on a leaf.
  all.setAttribute('face', new BufferAttribute(own, 2)); return all;
}

/** The twelve trees, in one draw. They sway a little, they are lit from within by their lantern, and whoever stands behind one is seen through it. */
export class Trees {
  readonly mesh: Mesh;
  private readonly inst: Instances;
  readonly hero = uniform(new Vector3()) as N; readonly time = uniform(0) as N;
  constructor(noise: DataTexture, count: number) {
    this.inst = new Instances(treeGeometry(), count, ['t0', 't1']); this.inst.geometry.instanceCount = count;
    const m = new LeanMaterial(); m.name = 'fx trees'; m.userData['blades'] = 0.4; m.metalness = 0; m.side = 2;
    const t0: N = attribute('t0', 'vec4'), t1: N = attribute('t1', 'vec4'), p: N = attribute('position', 'vec3'), nr: N = attribute('normal', 'vec3'), dye: N = varying(attribute('dye', 'vec3'), 'ftDye'), stuff: N = varying(attribute('stuff', 'vec4'), 'ftStuff'), how: N = varying(t1, 'ftHow');
    const s: N = sin(t0.w), c: N = cos(t0.w), t: N = this.time;
    const sway: N = ramp(0.8, 3, p.y).mul(0.05), wind: N = (vec3 as N)(sin(t.mul(0.9).add(t0.x).add(p.y)).mul(sway), sin(t.mul(2.3).add(p.x.mul(3)).add(t0.z)).mul(sway).mul(0.35), sin(t.mul(0.7).add(t0.z).add(p.y.mul(1.3))).mul(sway));
    // Turned about its own trunk, so that the lantern hangs where it hangs and no two look alike from the camera: only by a little.
    const round = (v: N): N => vec3(v.x.mul(c).add(v.z.mul(s)), v.y, v.z.mul(c).sub(v.x.mul(s)));
    m.positionNode = round(p).mul(vec3(1, t1.w, 1)).add(t0.xyz).add(wind);
    const nw: N = varying(round(nr), 'ftNormal');
    m.normalNode = transformNormalToView(nw.div(sqrt(max(dot(nw, nw), 1e-4))));
    const grain: N = texture(noise, positionWorld.xz.add(positionWorld.yy).mul(0.9)), cold: N = how.y, face: N = varying(attribute('face', 'vec2'), 'ftFace');
    m.colorNode = Fn(() => {
      // Five petals, round at the end, or the outline of a leaf.
      const leaf: N = face.x.greaterThan(1.5), st: N = vec2(select(leaf, face.x.sub(3), face.x), face.y).toVar(), far: N = dot(st, st).sqrt().toVar(), five: N = cos(atan(st.y, st.x.add(1e-5)).mul(5)).mul(0.17).add(0.80); // shader-ok: never both nought
      const bloom: N = face.y.lessThan(2), rim: N = select(leaf, float(1).sub(st.x.mul(st.x)).mul(0.46).sub(st.y.abs()), five.sub(far)).toVar(); Discard(bloom.and(rim.lessThan(0)));
      // The line of sight, down to where she stands.
      const ray: N = positionWorld.sub(cameraPosition), k: N = positionWorld.y.sub(1).div(max(ray.y.negate(), 0.05)), on: N = positionWorld.add(ray.mul(k)).sub(this.hero), d: N = sqrt(max(dot(on.xz, on.xz), 1e-4));
      // Clear where she stands, and half as thick as far as anybody of the dead can strike from, or they come out of the petals unseen.
      const high: N = ramp(1.2, 1.6, positionWorld.y), thin: N = ramp(2.1, 0.7, d).mul(high), dots: N = fract(sin(dot(positionWorld.xz.add(positionWorld.y).mul(23).floor(), vec2(12.9898, 78.233))).mul(43758.5));
      Discard(dots.lessThan(thin.mul(0.86)));
      // The same holes through every layer of petals, or there would always be another one behind.
      const q: N = screenCoordinate.xy.floor(), grid: N = fract(fract(q.x.mul(0.06711056).add(q.y.mul(0.00583715))).mul(52.9829189));
      Discard(grid.lessThan(ramp(6.5, 3.4, d).mul(high).mul(0.55)));
      // What is behind the petals is petals too, further in (`metal` says which that is).
      const spots: N = texture(noise, positionWorld.xz.mul(1.7).add(positionWorld.yy.mul(vec2(1.1, 2.3)))), inner: N = mix(dye.mul(0.75), vec3(0.90, 0.61, 0.54), ramp(0.50, 0.60, spots.y).mul(dye.y.mul(1.9))).toVar();
      const lit: N = select(bloom.and(leaf.not()), dye.mul(mix(vec3(1.06), vec3(0.95, 0.52, 0.30), ramp(0.42, 0.10, far))).mul(ramp(0, 0.18, rim).mul(0.22).add(0.80)), dye);
      return mix(mix(lit.mul(grain.x.mul(0.4).add(0.78)), inner, stuff.y), vec3(0.62, 0.70, 0.78), cold.mul(stuff.z.mul(0.35).add(0.35)));
    })();
    // Bark stands in plates with deep cracks between them; a petal is dull, a leaf has a little wax on it.
    const bark: N = face.y.greaterThan(2).select(float(1), float(0)).mul(stuff.y.oneMinus()).toVar(), up: N = varying(p, 'ftUp'), plate: N = texture(noise, vec2(up.x.sub(up.z.mul(0.7)).mul(1.5), up.y.mul(0.42))).toVar();
    m.colorNode = (m.colorNode as N).mul(mix(float(1), plate.w.mul(1.0).add(0.45).mul(plate.z.mul(-0.5).add(1)), bark)); m.normalNode = relief(m.normalNode as N, bark.mul(plate.w.mul(0.020).add(plate.y.mul(0.008)).sub(plate.z.mul(0.014))));
    m.roughnessNode = calm(stuff.x.add(bark.mul(plate.w.sub(0.5)).mul(-0.2)).add(grain.y.sub(0.5).mul(0.2)).clamp(0.3, 1)); m.metalnessNode = float(0);
    // Its lantern through the petals, and otherwise the little that the night has.
    const near: N = (varying as N)(p.sub(vec3(0, HANGS, 0)), 'ftNear'), glow: N = float(1).div(dot(near, near).mul(1.1).add(0.45));
    m.emissiveNode = dye.mul(vec3(1.5, 0.62, 0.22).mul(glow).mul(how.x).add(vec3(0.15, 0.13, 0.15).mul(nw.y.mul(0.4).add(0.6).max(0)))).mul(stuff.z.mul(0.8).add(0.2));
    this.mesh = new Mesh(this.inst.geometry, m); this.mesh.name = 'fx trees'; this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.matrixAutoUpdate = false;
  }
  add(s: Scene) { s.add(this.mesh); }
  /** Where each stands, how far its lantern shines (0..1) and how frozen it is. */
  put(i: number, x: number, z: number, turn: number, tall: number, shines: number, cold: number) {
    const d = this.inst.data, o = i * 8; d[o] = x; d[o + 1] = 0; d[o + 2] = z; d[o + 3] = turn; d[o + 4] = shines; d[o + 5] = cold; d[o + 6] = 0; d[o + 7] = tall;
  }
  end(count: number) { this.inst.upload(0, count); this.inst.flush(); }
}

/** A tin lantern with four panes, on a hook: its middle is at the origin. */
export function lanternGeometry(): BufferGeometry {
  const tin: Stuff = { c: [0.13, 0.115, 0.10], rough: 0.5, metal: 0.5 }, glass: Stuff = { c: [0.55, 0.42, 0.24], rough: 0.2, metal: 0, glow: 0.62 }, list: BufferGeometry[] = [];
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, s: Stuff) => list.push(part(new BoxGeometry(w, h, d).translate(x, y, z), s));
  box(0.24, 0.03, 0.24, 0, -0.17, 0, tin); box(0.25, 0.025, 0.25, 0, 0.15, 0, tin); box(0.155, 0.27, 0.155, 0, -0.01, 0, glass);
  for (const x of [-1, 1]) for (const z of [-1, 1]) box(0.022, 0.32, 0.022, x * 0.1, -0.01, z * 0.1, tin);
  list.push(part(new CylinderGeometry(0.03, 0.17, 0.12, 4).rotateY(Math.PI / 4).translate(0, 0.215, 0), tin), part(new TorusGeometry(0.06, 0.01, 5, 10).translate(0, 0.32, 0), tin), part(new CylinderGeometry(0.008, 0.008, 0.36, 4).translate(0, 0.54, 0), { c: [0.2, 0.16, 0.1], rough: 0.9, metal: 0 }));
  return mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)))!;
}
/** Rather larger than an apple is, so that it is seen from up there. */
export function appleGeometry(): BufferGeometry {
  const g = new SphereGeometry(0.15, 12, 9), p = g.getAttribute('position'), list: BufferGeometry[] = [];
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z) / 0.15; p.setXYZ(i, x * (1 - 0.10 * Math.max(0, -y / 0.15)), y * 0.92 - Math.max(0, 1 - r * 2.4) * 0.05 * Math.sign(y), z * (1 - 0.10 * Math.max(0, -y / 0.15))); }
  g.computeVertexNormals();
  list.push(part(g, (x, y) => ({ c: y > 0.09 ? [0.72, 0.62, 0.22] : [1, 0.9 + x, 1], rough: 0.32, metal: 0, own: y > 0.09 ? 0.45 : 1 })), part(new CylinderGeometry(0.008, 0.012, 0.09, 5).rotateZ(0.3).translate(0.012, 0.15, 0), { c: [0.13, 0.09, 0.05], rough: 0.9, metal: 0 }), part(new SphereGeometry(0.06, 6, 4).scale(1, 0.12, 0.5).rotateZ(0.35).translate(0.075, 0.165, 0), { c: [0.13, 0.22, 0.06], rough: 0.7, metal: 0 }));
  return mergeGeometries(list.map((q) => (q.index ? q.toNonIndexed() : q)))!;
}
