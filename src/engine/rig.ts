import { AnimationMixer, BufferAttribute, BufferGeometry, Matrix4, Vector3, type AnimationClip, type Object3D, type SkinnedMesh } from 'three/webgpu';
import { CLIPS, Clip } from '../game/ids.ts';

/**
 * A character ready for the crowd renderer: one geometry with two bone influences per vertex, and
 * every clip baked to 30 matrices a second. Playing a clip is then a table lookup and a blend.
 */
export const BAKE_FPS = 30;
export interface BakedClip { frames: number; seconds: number; data: Float32Array }
export interface Rig {
  geometry: BufferGeometry;
  /** Its look is in textures (docs/LOOK.md) and not in its corners. */
  painted?: boolean;
  bones: number;
  /** By bone: the one it hangs on, or -1. */
  parent: Int16Array;
  /** By clip id. A model without a clip borrows another one (see `borrow`). */
  clips: BakedClip[];
  own: Uint8Array;
  /** Bind-space positions of named bones, for sockets. */
  socket: Map<string, { bone: number; x: number; y: number; z: number }>;
  /** From the space the points of the file are kept in (squeezed, for its size) to metres with the feet at the origin: a scale, then what is added. None for a stand-in, which is in metres. */
  metres?: readonly [scale: number, x: number, y: number, z: number];
  height: number;
  triangles: number;
  /** Where in the index each way of drawing it lies, first and how many: as it was made, lighter, lightest, and for its shadow (characters.ts). */
  levels?: Uint32Array;
}

const BORROW: Partial<Record<(typeof CLIPS)[number], (typeof CLIPS)[number]>> = {
  run: 'walk', walk: 'run', circle: 'walk', attack2: 'attack', rise: 'idle', sit: 'death', stuck: 'idle', alert: 'idle', hit: 'idle',
  frenzy: 'attack', reach: 'attack', summon: 'attack', snuffout: 'attack', kneel: 'idle', speak: 'idle', reap2: 'reap1', reap3: 'reap1', dash: 'run',
};
export function borrow(clips: (BakedClip | undefined)[]): { clips: BakedClip[]; own: Uint8Array } {
  const own = new Uint8Array(CLIPS.length), out: BakedClip[] = [];
  const any = clips.find((c) => c)!;
  for (let i = 0; i < CLIPS.length; i++) {
    let c = clips[i], name = CLIPS[i]!;
    own[i] = c ? 1 : 0;
    for (let hop = 0; !c && hop < 4; hop++) { const next = BORROW[name]; if (!next) break; name = next; c = clips[Clip[name]]; }
    out.push(c ?? clips[Clip.idle] ?? any);
  }
  return { clips: out, own };
}

/**
 * An index with fewer triangles over the same vertices: corners in the same small box of the bind pose,
 * on the same bone and facing about the same way, become one. Rough, but nobody sees it from closer
 * than fifteen metres: it is for shadows and for those who lie on the floor.
 */
export function coarser(g: BufferGeometry, cell: number, facing: boolean, index = g.index!): Uint16Array | Uint32Array {
  const p = g.getAttribute('position'), nr = g.getAttribute('normal'), s = g.getAttribute('skin'), seen = new Map<number, number>(), to = new Uint32Array(p.count), out: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const q = (v: number) => (Math.round(v / cell) + 256) & 511, face = facing ? (nr.getX(i) > 0 ? 1 : 0) + (nr.getY(i) > 0 ? 2 : 0) + (nr.getZ(i) > 0 ? 4 : 0) : 0;
    const key = ((q(p.getX(i)) * 512 + q(p.getY(i))) * 512 + q(p.getZ(i))) * 512 + s.getX(i) * 8 + face, had = seen.get(key);
    if (had === undefined) { seen.set(key, i); to[i] = i; } else to[i] = had;
  }
  // What was a front and a back, or two sides of a fold, often comes out as the same triangle twice. Without `facing` one of them is enough.
  const had = new Set<number>(), n = p.count;
  for (let i = 0; i < index.count; i += 3) {
    const a = to[index.getX(i)]!, b = to[index.getX(i + 1)]!, c = to[index.getX(i + 2)]!;
    if (a === b || b === c || c === a) continue;
    if (!facing) { const lo = Math.min(a, b, c), hi = Math.max(a, b, c), key = (lo * n + a + b + c - lo - hi) * n + hi; if (had.has(key)) continue; had.add(key); }
    out.push(a, b, c);
  }
  return p.count > 65535 ? new Uint32Array(out) : new Uint16Array(out);
}

/** Rows of an affine matrix, 12 floats, as the shader reads them. */
export function putRows(m: Matrix4, out: Float32Array, o: number) {
  const e = m.elements;
  out[o] = e[0]!; out[o + 1] = e[4]!; out[o + 2] = e[8]!; out[o + 3] = e[12]!;
  out[o + 4] = e[1]!; out[o + 5] = e[5]!; out[o + 6] = e[9]!; out[o + 7] = e[13]!;
  out[o + 8] = e[2]!; out[o + 9] = e[6]!; out[o + 10] = e[10]!; out[o + 11] = e[14]!;
}

/** Turns a loaded glTF character (docs/ART.md) into a rig. */
export function rigFromGltf(root: Object3D, animations: AnimationClip[], name: string): Rig {
  let skinned: SkinnedMesh | null = null;
  root.traverse((o) => { if ((o as SkinnedMesh).isSkinnedMesh) { if (skinned) console.warn(`${name}: more than one skinned mesh, using the first`); else skinned = o as SkinnedMesh; } });
  if (!skinned) throw new Error(`${name}: no skinned mesh`);
  const mesh = skinned as SkinnedMesh, src = mesh.geometry, n = src.getAttribute('position').count;
  // Plain floats: quantised attributes save little here and differ between the two backends.
  const read = (key: string, size: number, fill: number[]) => {
    const a = src.getAttribute(key) as BufferAttribute | undefined, out = new Float32Array(n * size);
    for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) out[i * size + k] = a && k < a.itemSize ? a.getComponent(i, k) : fill[k]!;
    return new BufferAttribute(out, size);
  };
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', read('position', 3, [0, 0, 0]));
  geometry.setAttribute('normal', read('normal', 3, [0, 1, 0]));
  const painted = !src.getAttribute('color');
  if (painted) {
    geometry.setAttribute('uv', read('uv', 2, [0, 0]));
    // x: which part of the body a corner is (0: always there), y: how freely it swings (docs/LOOK.md). Shares of 255, in a word a corner.
    const part = src.getAttribute('_part'), loose = src.getAttribute('_loose'), more = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) { more[i * 4] = part?.getX(i) ?? 0; more[i * 4 + 1] = loose?.getX(i) ?? 0; }
    geometry.setAttribute('more', new BufferAttribute(more, 4, true));
  } else {
  geometry.setAttribute('color', read('color', 4, [0.2, 0.2, 0.2, 1]));
  // xy: roughness, metalness; zw: emissive, translucency.
  const a = read('uv', 2, [0.8, 0]), b = read('uv1', 2, [0, 0]), surface = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { surface[i * 4] = a.getX(i); surface[i * 4 + 1] = a.getY(i); surface[i * 4 + 2] = b.getX(i); surface[i * 4 + 3] = b.getY(i); }
  geometry.setAttribute('surface', new BufferAttribute(surface, 4));
  }
  const si = src.getAttribute('skinIndex'), sw = src.getAttribute('skinWeight'), skin = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    let i0 = 0, w0 = 0, i1 = 0, w1 = 0;
    for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k), j = si.getComponent(i, k); if (w > w0) { i1 = i0; w1 = w0; i0 = j; w0 = w; } else if (w > w1) { i1 = j; w1 = w; } }
    const s = w0 + w1 || 1;
    skin[i * 4] = i0; skin[i * 4 + 1] = i1; skin[i * 4 + 2] = w0 / s; skin[i * 4 + 3] = w1 / s;
  }
  geometry.setAttribute('skin', new BufferAttribute(skin, 4));
  if (src.index) geometry.setIndex(new BufferAttribute(n > 65535 ? new Uint32Array(src.index.array) : new Uint16Array(src.index.array), 1));

  const { bones, boneInverses } = mesh.skeleton, m = new Matrix4(), v = new Vector3();
  const mixer = new AnimationMixer(root), baked: (BakedClip | undefined)[] = new Array(CLIPS.length);
  const palette = (out: Float32Array, o: number) => {
    root.updateMatrixWorld(true);
    for (let b2 = 0; b2 < bones.length; b2++) { m.multiplyMatrices(bones[b2]!.matrixWorld, boneInverses[b2]!).multiply(mesh.bindMatrix); putRows(m, out, o + b2 * 12); }
  };
  for (const clip of animations) {
    const id = CLIPS.indexOf(clip.name as (typeof CLIPS)[number]);
    if (id < 0) { console.warn(`${name}: unknown clip ${clip.name}`); continue; }
    const frames = Math.max(2, Math.round(clip.duration * BAKE_FPS) + 1), data = new Float32Array(frames * bones.length * 12);
    mixer.stopAllAction();
    const action = mixer.clipAction(clip);
    action.reset().play();
    for (let f = 0; f < frames; f++) { mixer.setTime(Math.min(clip.duration - 1e-4, (f / (frames - 1)) * clip.duration)); palette(data, f * bones.length * 12); }
    baked[id] = { frames, seconds: clip.duration, data };
  }
  if (!baked.some((c) => c)) { const data = new Float32Array(2 * bones.length * 12); palette(data, 0); palette(data, bones.length * 12); baked[Clip.idle] = { frames: 2, seconds: 1, data }; }
  const socket: Rig['socket'] = new Map();
  bones.forEach((bone, i) => { v.setFromMatrixPosition(m.copy(boneInverses[i]!).invert()); socket.set(bone.name, { bone: i, x: v.x, y: v.y, z: v.z }); });
  // Bind space can be quantised or scaled; measure the height on the first idle frame.
  const { clips, own } = borrow(baked);
  const parent = Int16Array.from(bones, (b) => bones.indexOf(b.parent as (typeof bones)[number]));
  const m0 = boneInverses[0]!.elements;
  return { geometry, painted, bones: bones.length, parent, clips, own, socket, metres: [Math.hypot(m0[0]!, m0[1]!, m0[2]!), m0[12]!, m0[13]!, m0[14]!], height: posedHeight(geometry, clips[Clip.idle]!), triangles: (src.index?.count ?? n) / 3 };
}

function posedHeight(g: BufferGeometry, clip: BakedClip) {
  const p = g.getAttribute('position'), s = g.getAttribute('skin');
  let top = 0;
  for (let i = 0; i < p.count; i += 7) {
    const o = s.getX(i) * 12 + 4;
    top = Math.max(top, clip.data[o]! * p.getX(i) + clip.data[o + 1]! * p.getY(i) + clip.data[o + 2]! * p.getZ(i) + clip.data[o + 3]!);
  }
  return top;
}
