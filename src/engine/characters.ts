import { Color, DataTexture, FloatType, Mesh, NearestFilter, RGBAFormat, type MeshStandardNodeMaterial } from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { Fn, attribute, cameraPosition, cameraViewMatrix, dot, float, fract, instanceIndex, int, ivec2, max, mix, normalView, positionGeometry, positionWorld, saturate, sin, smoothstep, textureLoad, uniform, varying, vec3, vec4 } from './tsl.ts';
import { MAX_ENTITIES, type Query } from '../core/ecs.ts';
import { lerp, lerpAngle } from '../core/math.ts';
import { Anim, Corpse, Model, Motion, Transform } from '../game/components.ts';
import { clipLength } from '../game/anim.ts';
import { MODEL_FILES } from '../game/ids.ts';
import { STEP, type Game } from '../game/game.ts';
import { ForPlayer, arrive } from './arrive.ts';
import { lighten, shadeLightly, solid } from './cheap.ts';
import type { Presenter, View } from './view.ts';
import { rigFromGltf, type BakedClip, type Rig } from './rig.ts';
import { placeholderRig } from './placeholder.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/**
 * Draws every character. Each model is one instanced draw. The main thread blends each visible
 * character's bone matrices from the baked clips and writes them, with its transform and state,
 * into one row of a shared float texture. The vertex shader reads that row, so sixty animated
 * enemies cost a handful of draw calls and one 300 KB upload.
 */
const MAX_VISIBLE = 128, BONES = 42, HEAD = 5, WIDTH = HEAD + BONES * 3;
const CULL = 27;

export class Characters implements Presenter {
  readonly name = 'characters';
  readonly rigs: Rig[] = [];
  private readonly data = new Float32Array(WIDTH * MAX_VISIBLE * 4);
  private readonly tex = new DataTexture(this.data, WIDTH, MAX_VISIBLE, RGBAFormat, FloatType);
  private readonly meshes: Mesh[] = [];
  private readonly base: N[] = [];
  private readonly rowOf = new Int16Array(MAX_ENTITIES).fill(-1);
  private readonly lists = MODEL_FILES.map(() => new Int32Array(MAX_VISIBLE));
  private readonly counts = new Int32Array(MODEL_FILES.length);
  private query!: Query;
  private time: N;
  visible = 0;
  /** Warm light of head flames and glowing wax. */
  readonly glowColor = uniform(new Color(1.0, 0.27, 0.035).multiplyScalar(1.5)) as N;
  readonly heroKey = uniform(new Color(0.5, 0.44, 0.42)) as N;
  readonly crowdKey = uniform(new Color(0.16, 0.20, 0.27)) as N;
  readonly heroRim = uniform(new Color(1.15, 0.62, 0.24)) as N;
  readonly crowdRim = uniform(new Color(0.10, 0.15, 0.25)) as N;

  constructor() { this.tex.minFilter = this.tex.magFilter = NearestFilter; this.tex.needsUpdate = true; }

  async init(v: View, g: Game) {
    this.query = g.world.query(Transform, Model, Anim);
    this.time = v.time;
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    await Promise.all(MODEL_FILES.map(async (file, id) => {
      let rig: Rig | null = null;
      try {
        const buf = await arrive(`./assets/char/${file}.glb`);
        // A dev server answers missing files with its index page, so check for the glTF magic.
        if (buf && buf.byteLength > 20 && new DataView(buf).getUint32(0, true) === 0x46546c67) { const gltf = await loader.parseAsync(buf, ''); rig = rigFromGltf(gltf.scene, gltf.animations, file); }
      } catch (e) { if (e instanceof ForPlayer) throw e; console.warn(`character ${file} could not be read, using a stand-in`, e); }
      if (rig && rig.bones > BONES) { console.warn(`${file} has ${rig.bones} bones, more than ${BONES}`); rig = null; }
      this.rigs[id] = rig ?? placeholderRig(id);
      await lighten(this.rigs[id]!.geometry, v.quality.lightModels);
    }));
    this.rigs.forEach((rig, id) => {
      for (let c = 0; c < rig.clips.length; c++) clipLength[id]![c] = rig.clips[c]!.seconds;
      const base = uniform(0, 'int') as N, mesh = new Mesh(rig.geometry, this.material(base, rig.height, solid(v.quality)));
      mesh.name = `crowd ${MODEL_FILES[id]}`; mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true; mesh.count = 1; mesh.matrixAutoUpdate = false; shadeLightly(mesh, v.quality.lightModels);
      this.base[id] = base; this.meshes[id] = mesh;
      v.scene.add(mesh);
    });
  }

  private material(base: N, height: number, m: MeshStandardNodeMaterial): MeshStandardNodeMaterial {
    m.userData['character'] = true;
    const row: N = int(instanceIndex).add(base);
    const at = (x: N): N => textureLoad(this.tex, ivec2(x, row));
    const skin: N = attribute('skin', 'vec4');
    const bone = (index: N, p: N): N => { const o: N = int(index).mul(3).add(HEAD); return vec3(dot(at(o), p), dot(at(o.add(1)), p), dot(at(o.add(2)), p)); };
    const place = (p: N): N => vec3(dot(at(int(0)), p), dot(at(int(1)), p), dot(at(int(2)), p));
    const pose = (p: N, w: number): N => { const q: N = vec4(p, w); return bone(skin.x, q).mul(skin.z).add(bone(skin.y, q).mul(skin.w)); };
    m.positionNode = Fn(() => place(vec4(pose(positionGeometry, 1), 1)))();
    const nWorld: N = varying(Fn(() => place(vec4(pose(attribute('normal', 'vec3'), 0), 0)))(), 'vCrowdNormal');
    const nv: N = cameraViewMatrix.mul(vec4(nWorld, 0)).xyz;
    m.normalNode = nv.div(max(nv.length(), 1e-5));

    const color: N = attribute('color', 'vec4'), surface: N = attribute('surface', 'vec4');
    const state: N = varying(at(int(3)), 'vCrowdState'), state2: N = varying(at(int(4)), 'vCrowdState2');
    const flash: N = state.x, dissolve: N = state.y, flame: N = state.z, seed: N = state.w, glow: N = state2.x;
    const bind: N = varying(positionGeometry, 'vCrowdBind');
    // Cheap solid noise in bind space: it sticks to the body while the body moves.
    const n1: N = sin(bind.x.mul(23.1).add(seed.mul(40))).mul(sin(bind.y.mul(19.7).add(seed.mul(17)))).mul(sin(bind.z.mul(21.3).add(2.1)));
    const n2: N = sin(bind.x.mul(61).add(bind.y.mul(37))).mul(sin(bind.z.mul(53).sub(bind.y.mul(47))));
    const noise: N = saturate(n1.mul(0.35).add(n2.mul(0.15)).add(0.5)).toVar();
    m.maskNode = noise.greaterThan(dissolve.mul(1.02).sub(0.01));
    const shade: N = mix(float(0.78), float(1.18), fract(seed.mul(7.31))).mul(noise.mul(0.35).add(0.82));
    const warm: N = mix(vec3(0.94, 1.0, 1.06), vec3(1.08, 1.0, 0.9), fract(seed.mul(3.77)));
    const wax: N = saturate(surface.w), hero: N = state2.y;
    // Living wax is paler and colder than the stone and the flames around it.
    const skinColor: N = color.rgb.mul(shade).mul(warm).mul(mix(vec3(1), vec3(0.98, 1.12, 1.34), wax)).toVar();
    m.colorNode = skinColor;
    m.aoNode = color.a;
    m.roughnessNode = saturate(surface.x.add(noise.sub(0.5).mul(0.25))).clamp(0.12, 1);
    m.metalnessNode = surface.y;
    const heat: N = max(flame, glow);
    const nw: N = nWorld.div(max(nWorld.length(), 1e-5)).toVar();
    const toEye: N = cameraPosition.sub(positionWorld), eye: N = toEye.div(max(toEye.length(), 0.001));
    const rim: N = saturate(float(1).sub(saturate(dot(cameraViewMatrix.mul(vec4(eye, 0)).xyz, normalView)))).toVar();
    const edge: N = smoothstep(0, 0.12, noise.sub(dissolve)).oneMinus().mul(smoothstep(0, 0.02, dissolve));
    // Wax is lit from inside by its own wick: strongest near the top of the body.
    const inner: N = surface.w.mul(heat).mul(smoothstep(height * 0.5, height, bind.y)).mul(0.07);
    // Two lights only characters see, so they read against any floor: one from beside the camera that
    // shows their own colours, one from behind that draws their outline. No shadow, no texture read.
    const front: N = saturate(dot(nw, vec3(0.74, 0.60, 0.30)).mul(0.75).add(0.25));
    const key: N = mix(this.crowdKey, this.heroKey, hero).mul(front.mul(front)).mul(color.a);
    const behind: N = saturate(dot(nw, vec3(-0.62, 0.50, -0.60)).mul(0.6).add(0.4));
    const edgeLight: N = mix(this.crowdRim, this.heroRim, hero).mul(rim.mul(rim).mul(behind)).mul(color.a.mul(0.6).add(0.4));
    m.emissiveNode = this.glowColor.mul(surface.z.mul(heat.mul(0.85).add(0.15)).add(inner))
      .add(key.mul(skinColor)).add(edgeLight)
      .add(vec3(1, 0.8, 0.55).mul(flash.mul(flash)).mul(mix(float(0.7), 0.1, hero)))
      .add(vec3(1, 0.32, 0.06).mul(edge).mul(6));
    void this.time;
    return m;
  }

  frame(v: View, g: Game, alpha: number) {
    const q = this.query, { counts, lists, data, rigs } = this;
    counts.fill(0); this.rowOf.fill(-1);
    let total = 0, bodies = 0;
    v.lights.carrier = -1;
    for (let i = 0; i < q.count && total < MAX_VISIBLE; i++) {
      const e = q.ids[i]!;
      if (Model.hidden[e]) continue;
      const dx = Transform.x[e]! - v.focusX, dz = Transform.z[e]! - v.focusZ;
      if (dx * dx + dz * dz > CULL * CULL) continue;
      const id = Model.id[e]!;
      lists[id]![counts[id]!++] = e; total++;
      if (!g.world.has(e, Corpse) && bodies < 128 && Transform.y[e]! < 1) {
        if (e === g.player) v.lights.carrier = bodies;
        const o = bodies++ * 3;
        v.lights.bodies[o] = Transform.x[e]!; v.lights.bodies[o + 1] = Transform.z[e]!; v.lights.bodies[o + 2] = g.world.has(e, Motion) ? Motion.radius[e]! * 0.75 : 0.3;
      }
    }
    v.lights.bodyCount = bodies;
    this.visible = total;
    let row = 0;
    for (let id = 0; id < rigs.length; id++) {
      const n = counts[id]!, mesh = this.meshes[id]!, rig = rigs[id]!;
      this.base[id].value = row; mesh.count = Math.max(1, n); mesh.visible = n > 0;
      for (let k = 0; k < n; k++, row++) {
        const e = lists[id]![k]!, o = row * WIDTH * 4;
        this.rowOf[e] = row;
        const s = Model.scale[e]!, rot = lerpAngle(Transform.prot[e]!, Transform.rot[e]!, alpha), sn = Math.sin(rot) * s, cs = Math.cos(rot) * s;
        data[o] = cs; data[o + 1] = 0; data[o + 2] = sn; data[o + 3] = lerp(Transform.px[e]!, Transform.x[e]!, alpha);
        data[o + 4] = 0; data[o + 5] = s; data[o + 6] = 0; data[o + 7] = lerp(Transform.py[e]!, Transform.y[e]!, alpha);
        data[o + 8] = -sn; data[o + 9] = 0; data[o + 10] = cs; data[o + 11] = lerp(Transform.pz[e]!, Transform.z[e]!, alpha);
        data[o + 12] = Model.flash[e]!; data[o + 13] = Model.dissolve[e]!; data[o + 14] = Model.flame[e]!; data[o + 15] = Model.seed[e]!;
        data[o + 16] = Model.glow[e]!; data[o + 17] = e === g.player ? 1 : 0;
        const back = (1 - alpha) * STEP, w = Anim.blend[e]!;
        this.sample(rig.clips[Anim.clip[e]!]!, Anim.time[e]! - back * Anim.rate[e]!, Anim.loop[e]!, rig.bones, o + HEAD * 4, 1);
        if (w < 1) this.sample(rig.clips[Anim.prevClip[e]!]!, Anim.prevTime[e]!, 0, rig.bones, o + HEAD * 4, 1 - w * w * (3 - 2 * w));
      }
    }
    this.tex.needsUpdate = true;
  }

  /** Writes a clip's pose into a row. `k` < 1 mixes it over what is there. */
  private sample(c: BakedClip, time: number, loop: number, bones: number, o: number, k: number) {
    let t = time;
    if (loop) { t %= c.seconds; if (t < 0) t += c.seconds; } else if (t < 0) t = 0; else if (t > c.seconds) t = c.seconds;
    const f = (t / c.seconds) * (c.frames - 1), f0 = Math.min(c.frames - 1, f | 0), f1 = Math.min(c.frames - 1, f0 + 1), a = f - f0, n = bones * 12, A = f0 * n, B = f1 * n, d = c.data, out = this.data;
    if (k >= 1) for (let i = 0; i < n; i++) { const p = d[A + i]!; out[o + i] = p + (d[B + i]! - p) * a; }
    else for (let i = 0; i < n; i++) { const p = d[A + i]!, q = p + (d[B + i]! - p) * a, was = out[o + i]!; out[o + i] = was + (q - was) * k; }
  }

  /**
   * World position of a named bone as drawn this frame (`weapon`, `lantern`, `flame`, `head`, ...),
   * plus an offset in bind space. Returns false when the character is not on screen or has no such bone.
   */
  socket(e: number, bone: string, out: Float32Array, ox = 0, oy = 0, oz = 0): boolean {
    const row = this.rowOf[e]!;
    if (row < 0) return false;
    const s = this.rigs[Model.id[e]!]!.socket.get(bone);
    if (!s) return false;
    const d = this.data, o = row * WIDTH * 4, b = o + (HEAD + s.bone * 3) * 4, x = s.x + ox, y = s.y + oy, z = s.z + oz;
    const px = d[b]! * x + d[b + 1]! * y + d[b + 2]! * z + d[b + 3]!, py = d[b + 4]! * x + d[b + 5]! * y + d[b + 6]! * z + d[b + 7]!, pz = d[b + 8]! * x + d[b + 9]! * y + d[b + 10]! * z + d[b + 11]!;
    out[0] = d[o]! * px + d[o + 1]! * py + d[o + 2]! * pz + d[o + 3]!;
    out[1] = d[o + 4]! * px + d[o + 5]! * py + d[o + 6]! * pz + d[o + 7]!;
    out[2] = d[o + 8]! * px + d[o + 9]! * py + d[o + 10]! * pz + d[o + 11]!;
    return true;
  }
  onScreen(e: number) { return this.rowOf[e]! >= 0; }
}
