import { BoxGeometry, BufferAttribute, BufferGeometry, CapsuleGeometry, Euler, Matrix4, Quaternion, Vector3 } from 'three/webgpu';
import { CLIPS, ModelId } from '../game/ids.ts';
import { BAKE_FPS, borrow, putRows, type BakedClip, type Rig } from './rig.ts';

/** Stand-in characters made of capsules, with rough procedural clips, used until (or whenever) a model file is missing. */
interface B { name: string; parent: number; at: [number, number, number]; to: [number, number, number]; r: number; color: [number, number, number]; rough?: number; metal?: number; glow?: number }
const wax: [number, number, number] = [0.34, 0.27, 0.18], cloth: [number, number, number] = [0.045, 0.04, 0.05], iron: [number, number, number] = [0.08, 0.08, 0.09], ember: [number, number, number] = [1, 0.5, 0.15];

function humanoid(h: number, bulk: number, skin: [number, number, number], extra: B[]): B[] {
  const s = h / 1.8, r = 0.1 * bulk * s;
  const b = (name: string, parent: number, at: [number, number, number], to: [number, number, number], rr: number): B => ({ name, parent, at: at.map((v) => v * s) as B['at'], to: to.map((v) => v * s) as B['to'], r: rr, color: skin });
  return [
    { ...b('root', -1, [0, 0, 0], [0, 0, 0], 0) },
    b('hips', 0, [0, 0.95, 0], [0, 1.1, 0], r * 1.5), b('spine', 1, [0, 1.1, 0], [0, 1.3, 0], r * 1.5), b('chest', 2, [0, 1.3, 0], [0, 1.5, 0], r * 1.8), b('head', 3, [0, 1.62, 0.02], [0, 1.74, 0.03], r * 1.1),
    b('armL', 3, [0.24, 1.48, 0], [0.3, 1.2, 0], r * 0.7), b('foreL', 5, [0.3, 1.2, 0], [0.32, 0.95, 0.06], r * 0.6), b('armR', 3, [-0.24, 1.48, 0], [-0.3, 1.2, 0], r * 0.7), b('foreR', 7, [-0.3, 1.2, 0], [-0.32, 0.95, 0.06], r * 0.6),
    b('legL', 1, [0.12, 0.92, 0], [0.13, 0.5, 0], r * 0.85), b('shinL', 9, [0.13, 0.5, 0], [0.13, 0.08, 0], r * 0.7), b('legR', 1, [-0.12, 0.92, 0], [-0.13, 0.5, 0], r * 0.85), b('shinR', 11, [-0.13, 0.5, 0], [-0.13, 0.08, 0], r * 0.7),
    ...extra.map((e) => ({ ...e, at: e.at.map((v) => v * s) as B['at'], to: e.to.map((v) => v * s) as B['to'] })),
  ];
}
const flame = (parent: number, y: number, x = 0): B => ({ name: 'flame', parent, at: [x, y, 0.03], to: [x, y, 0.03], r: 0, color: ember });
const SPECS: Record<number, B[]> = {
  [ModelId.Mourner]: humanoid(1.85, 1.25, cloth, [{ name: 'weapon', parent: 8, at: [-0.34, 0.95, 0.1], to: [-0.34, 1.9, 0.75], r: 0.028, color: iron, metal: 1, rough: 0.35 }, { name: 'blade', parent: 13, at: [-0.34, 1.8, 0.68], to: [-0.34, 1.95, 1.05], r: 0.06, color: [0.35, 0.34, 0.33], metal: 1, rough: 0.25 }, { name: 'lantern', parent: 1, at: [0.3, 0.85, 0.1], to: [0.3, 0.72, 0.1], r: 0.09, color: ember, glow: 1 }]),
  [ModelId.TallowedA]: humanoid(1.65, 0.85, wax, [flame(4, 1.88)]),
  [ModelId.TallowedB]: humanoid(1.72, 1.5, wax, [flame(4, 1.9), { name: 'yoke', parent: 3, at: [-0.5, 1.55, -0.12], to: [0.5, 1.55, -0.12], r: 0.06, color: [0.07, 0.05, 0.03] }]),
  [ModelId.Chandler]: humanoid(1.9, 1.1, [0.09, 0.06, 0.045], [flame(4, 1.95), { name: 'hood', parent: 4, at: [0, 1.75, 0], to: [0, 2.1, -0.08], r: 0.1, color: [0.07, 0.05, 0.04] }, { name: 'pot', parent: 6, at: [0.32, 0.9, 0.15], to: [0.32, 0.8, 0.15], r: 0.13, color: ember, glow: 0.8 }]),
  [ModelId.Tollman]: humanoid(2.9, 1.9, [0.2, 0.16, 0.11], [flame(4, 1.86), { name: 'mantle', parent: 3, at: [-0.28, 1.5, 0], to: [0.28, 1.5, 0], r: 0.24, color: iron, metal: 1, rough: 0.5 }, { name: 'weapon', parent: 8, at: [-0.34, 0.95, 0.1], to: [-0.34, 0.5, 0.75], r: 0.09, color: iron, metal: 1, rough: 0.5 }]),
  [ModelId.Osmer]: humanoid(3.2, 1.25, [0.4, 0.33, 0.24], [flame(4, 1.86), flame(4, 1.84, 0.1), flame(4, 1.84, -0.1), { name: 'robe', parent: 1, at: [0, 0.75, 0], to: [0, 0.3, 0], r: 0.3, color: [0.36, 0.3, 0.21] }]),
  [ModelId.Wickhound]: [
    { name: 'root', parent: -1, at: [0, 0, 0], to: [0, 0, 0], r: 0, color: wax }, { name: 'spine', parent: 0, at: [0, 0.62, -0.42], to: [0, 0.66, 0.05], r: 0.13, color: wax }, { name: 'chest', parent: 1, at: [0, 0.66, 0.05], to: [0, 0.7, 0.4], r: 0.17, color: wax }, { name: 'head', parent: 2, at: [0, 0.78, 0.55], to: [0, 0.72, 0.85], r: 0.09, color: wax },
    { name: 'legL', parent: 2, at: [0.12, 0.6, 0.35], to: [0.12, 0.05, 0.38], r: 0.045, color: wax }, { name: 'legR', parent: 2, at: [-0.12, 0.6, 0.35], to: [-0.12, 0.05, 0.38], r: 0.045, color: wax }, { name: 'hindL', parent: 1, at: [0.12, 0.6, -0.4], to: [0.12, 0.05, -0.45], r: 0.05, color: wax }, { name: 'hindR', parent: 1, at: [-0.12, 0.6, -0.4], to: [-0.12, 0.05, -0.45], r: 0.05, color: wax }, { name: 'flame', parent: 1, at: [0, 0.9, 0], to: [0, 0.9, 0], r: 0, color: ember },
  ],
};

/** Rotation (radians) of a bone at phase t in 0..1. Only meant to read as walking, hitting and falling. */
function pose(clip: string, bone: string, t: number, e: Euler, p: Vector3) {
  const s = Math.sin(t * Math.PI * 2), side = bone.endsWith('L') ? 1 : bone.endsWith('R') ? -1 : 0, hind = bone.startsWith('hind') ? -1 : 1;
  e.set(0, 0, 0); p.set(0, 0, 0);
  const leg = bone.startsWith('leg') || bone.startsWith('hind'), shin = bone.startsWith('shin'), arm = bone.startsWith('arm');
  if (clip === 'walk' || clip === 'run' || clip === 'circle' || clip === 'dash') {
    const k = clip === 'run' || clip === 'dash' ? 1 : 0.6;
    if (leg) e.x = -s * side * hind * k; if (shin) e.x = Math.max(0, -Math.cos(t * Math.PI * 2) * side) * k * 1.3; if (arm) e.x = s * side * k * 0.7; if (bone === 'hips') p.y = Math.abs(s) * 0.04; if (bone === 'spine') e.x = 0.12 * k;
  } else if (clip === 'death' || clip === 'sit') {
    const f = t * t * (3 - 2 * t); if (bone === 'root') { e.x = -f * 1.45; p.y = f * 0.12; } if (leg) e.x = -f * 0.4 * side; if (arm) e.z = f * 1.1 * side;
  } else if (clip === 'idle' || clip === 'speak' || clip === 'kneel' || clip === 'stuck' || clip === 'alert') {
    if (bone === 'chest') e.x = s * 0.03 + (clip === 'alert' ? -0.25 * Math.sin(t * Math.PI) : 0.05); if (arm) e.z = side * (0.08 + s * 0.02);
  } else if (clip === 'hit') { if (bone === 'spine') e.x = -Math.sin(t * Math.PI) * 0.45; }
  else if (clip === 'censer') { if (bone === 'root') e.y = t * Math.PI * 2; if (arm) e.z = side * 1.3; }
  else {
    const w = t < 0.4 ? -t / 0.4 : t < 0.6 ? -1 + ((t - 0.4) / 0.2) * 2.2 : 1.2 * (1 - (t - 0.6) / 0.4);
    if (arm) { e.x = -0.5 - w * 1.1; e.z = side * 0.2; } if (bone === 'spine') { e.x = w * 0.3; e.y = w * 0.5; } if (leg) e.x = -side * 0.3 * w;
  }
}
const LENGTH: Record<string, number> = { idle: 2.4, walk: 1.0, run: 0.7, circle: 1, hit: 0.3, death: 1.1, alert: 0.6, reap1: 0.45, reap2: 0.45, reap3: 0.65, lance: 0.45, censer: 0.6, snuff: 0.8, vigil: 0.6, dawnfall: 1.2, dash: 0.25, drink: 0.6, attack: 0.95, attack2: 0.95, sit: 1.6, rise: 1.2 };

/** Whether capsules exist that say who it was meant to be. */
export const hasStandIn = (model: number) => model in SPECS;
export function placeholderRig(model: number): Rig {
  const spec = SPECS[model] ?? SPECS[ModelId.Mourner]!, inv = spec.map((b) => new Matrix4().makeTranslation(...b.at).invert());
  const pos: number[] = [], nor: number[] = [], col: number[] = [], sur: number[] = [], skin: number[] = [], idx: number[] = [];
  const up = new Vector3(0, 1, 0), d = new Vector3(), q = new Quaternion(), m = new Matrix4(), mid = new Vector3();
  spec.forEach((b, i) => {
    if (b.r <= 0) return;
    d.set(b.to[0] - b.at[0], b.to[1] - b.at[1], b.to[2] - b.at[2]);
    const len = d.length(), g: BufferGeometry = len > 0.01 ? new CapsuleGeometry(b.r, len, 4, 10) : new BoxGeometry(b.r, b.r, b.r);
    q.setFromUnitVectors(up, len > 0.01 ? d.normalize() : up);
    mid.set((b.at[0] + b.to[0]) / 2, (b.at[1] + b.to[1]) / 2, (b.at[2] + b.to[2]) / 2);
    g.applyMatrix4(m.compose(mid, q, new Vector3(1, 1, 1)));
    const base = pos.length / 3, p = g.getAttribute('position'), n = g.getAttribute('normal');
    for (let k = 0; k < p.count; k++) {
      pos.push(p.getX(k), p.getY(k), p.getZ(k)); nor.push(n.getX(k), n.getY(k), n.getZ(k));
      const ao = 0.55 + 0.45 * Math.min(1, p.getY(k) / 1.2);
      col.push(...b.color, ao); sur.push(b.rough ?? 0.55, b.metal ?? 0, b.glow ?? 0, 0); skin.push(i, i, 1, 0);
    }
    for (let k = 0; k < g.index!.count; k++) idx.push(base + g.index!.getX(k));
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); geometry.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(col), 4)); geometry.setAttribute('surface', new BufferAttribute(new Float32Array(sur), 4)); geometry.setAttribute('skin', new BufferAttribute(new Float32Array(skin), 4));
  geometry.setIndex(idx);

  const world = spec.map(() => new Matrix4()), e = new Euler(), off = new Vector3(), one = new Vector3(1, 1, 1);
  const baked: (BakedClip | undefined)[] = CLIPS.map((name) => {
    const seconds = LENGTH[name];
    if (!seconds) return undefined;
    const frames = Math.round(seconds * BAKE_FPS) + 1, data = new Float32Array(frames * spec.length * 12);
    for (let f = 0; f < frames; f++) spec.forEach((b, i) => {
      pose(name, b.name, f / (frames - 1), e, off);
      const par = b.parent >= 0 ? spec[b.parent]!.at : [0, 0, 0];
      off.set(off.x + b.at[0] - par[0]!, off.y + b.at[1] - par[1]!, off.z + b.at[2] - par[2]!);
      m.compose(off, q.setFromEuler(e), one);
      if (b.parent >= 0) world[i]!.multiplyMatrices(world[b.parent]!, m); else world[i]!.copy(m);
      putRows(m.multiplyMatrices(world[i]!, inv[i]!), data, (f * spec.length + i) * 12);
    });
    return { frames, seconds, data };
  });
  const socket: Rig['socket'] = new Map();
  let flames = 0;
  spec.forEach((b, i) => socket.set(b.name === 'flame' && flames++ ? `flame${flames - 1}` : b.name, { bone: i, x: b.at[0], y: b.at[1], z: b.at[2] }));
  return { geometry, bones: spec.length, parent: new Int16Array(spec.length).fill(-1), ...borrow(baked), socket, height: model === ModelId.Wickhound ? 0.95 : model === ModelId.Osmer ? 3.2 : model === ModelId.Tollman ? 2.9 : 1.8, triangles: idx.length / 3 };
}
