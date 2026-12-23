import { Anim, Model, Transform } from '../game/components.ts';
import { Clip } from '../game/ids.ts';

/**
 * Where the fires on characters sit. The character renderer knows the real bone positions and should
 * hand them over with `setBoneSource`; until it does, and for models without the bone, a fixed point
 * on an upright body is used.
 */
export const Bone = { Flame: 0, Lantern: 1, Weapon: 2 } as const;
export type Bone = (typeof Bone)[keyof typeof Bone];
/** Writes the bone's world position to out[0..2] and returns true, or returns false if it has none. */
export type BoneSource = (e: number, bone: Bone, out: Float32Array) => boolean;
let source: BoneSource | null = null;
export function setBoneSource(fn: BoneSource | null) { source = fn; }

/** Result of the last `anchor` call. */
export const at = new Float32Array(3);
// Per model: flame height and distance forward of the feet, in metres at scale 1.
const UP = [0.95, 1.72, 1.62, 0.95, 1.08, 2.62, 3.12], FWD = [0.12, 0.14, 0.05, 0.1, 0.5, 0.28, 0.1];

export function anchor(e: number, bone: Bone, x: number, y: number, z: number, rot: number): void {
  if (source !== null && source(e, bone, at)) return;
  const id = Model.id[e]!, k = Model.scale[e]!, s = Math.sin(rot), c = Math.cos(rot);
  let up = UP[id] ?? 1.6, fwd = FWD[id] ?? 0;
  let side = 0;
  if (bone === Bone.Lantern) { side = 0.38; up = 0.95; }
  else if (bone === Bone.Weapon) { fwd = 0.85; up = 1.25; side = -0.2; }
  if (Anim.clip[e] === Clip.death) { const f = Math.min(1, Anim.time[e]! / 0.7); up *= 1 - 0.82 * f * f; fwd += 0.6 * f; }
  at[0] = x + (s * fwd + c * side) * k; at[1] = y + up * k; at[2] = z + (c * fwd - s * side) * k;
}

/** The same for a body at `place`, whose facing is read here: nothing but whole numbers and arrays is handed over, so nothing is boxed. */
export function anchorTo(e: number, bone: Bone, place: Float32Array | Float64Array, alpha: number): void {
  if (source !== null && source(e, bone, at)) return;
  anchor(e, bone, place[0]!, place[1]!, place[2]!, Transform.prot[e]! + (Transform.rot[e]! - Transform.prot[e]!) * alpha);
}
