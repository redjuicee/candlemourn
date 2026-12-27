import { DynamicDrawUsage, FrontSide, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh, type NodeMaterial, type Scene, type Side } from 'three/webgpu';
import { attribute, dot, vec3 } from 'three/tsl';
import type { Instances } from './buffer.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/**
 * Solid things of the effects that move are drawn a second time for their way since the last picture (engine/temporal.ts), or they would drag a ghost behind them. The engine
 * gives the maker of that material and the scene it belongs in; set before `fxPresenter.init`. Without it nothing is drawn twice.
 */
interface Maker { readonly moving: Scene; trail(name: string, now: N, was: N, hero?: N, fresh?: N, side?: Side, drawn?: N, whole?: N): NodeMaterial }
let maker: Maker | null = null;
export function setTrails(m: Maker | null) { maker = m; }
export const trails = () => maker;

/** Metres between two pictures that nothing of ours goes: whatever is that much further on is another one in the same place of the list. */
const LEAP = 1.6;

/**
 * The last picture's numbers beside this one's, for the first `cap` of an `Instances`. `place` says where a corner of one stands, out of the numbers it is handed by name; it has to
 * be the very sum that its own material does. Drawn only while something has changed.
 */
export class Trail {
  private readonly from: Float32Array; private readonly gone: Float32Array; private readonly kept: Float32Array; private readonly buffer: InstancedInterleavedBuffer; private still = 2;
  private readonly mesh: Mesh<InstancedBufferGeometry, NodeMaterial> | null = null; private readonly inst: Instances;
  constructor(name: string, inst: Instances, cap: number, names: readonly string[], place: (read: (name: string) => N, was: boolean) => N, side: Side = FrontSide, fresh?: (read: (name: string) => N) => N) {
    const size = cap * inst.stride; this.inst = inst; this.from = inst.data.subarray(0, size); this.gone = new Float32Array(inst.data.length); this.kept = new Float32Array(size);
    this.buffer = new InstancedInterleavedBuffer(this.gone, inst.stride); this.buffer.setUsage(DynamicDrawUsage);
    if (!maker) return;
    const g = new InstancedBufferGeometry(); g.index = inst.geometry.index; for (const k in inst.geometry.attributes) g.setAttribute(k, inst.geometry.attributes[k]!); g.instanceCount = 1; names.forEach((n, i) => g.setAttribute(`was_${n}`, new InterleavedBufferAttribute(this.buffer, 4, i * 4)));
    const now = (n: string): N => attribute(n, 'vec4'), was = (n: string): N => attribute(`was_${n}`, 'vec4'), a = now(names[0]!).xyz, b = was(names[0]!).xyz, d: N = vec3(a).sub(b);
    this.mesh = new Mesh(g, maker.trail(`way of ${name}`, place(now, false), place(was, true), undefined, fresh ? fresh(was) : dot(d, d).greaterThan(LEAP * LEAP), side));
    this.mesh.name = `way of ${name}`; this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; maker.moving.add(this.mesh);
  }
  /** Once a frame, when `count` of them have been written. */
  end(count: number, shown: boolean, /** so many are thrown by the shader and in motion as long as they are there */ flying = 0) {
    const { from, gone, kept, inst } = this, n = Math.min(kept.length, Math.max(1, count) * inst.stride); if (!this.mesh) return;
    let same = true; for (let i = 0; i < n; i++) if (kept[i] !== from[i]) { same = false; break; }
    this.still = same ? this.still + 1 : 0;
    // One picture more: then what it was is what it is.
    if (this.still < 2) { gone.set(kept); kept.set(from); this.buffer.needsUpdate = true; }
    this.mesh.geometry.instanceCount = Math.max(1, count, flying); this.mesh.visible = shown && (this.still < 1 || flying > 0);
  }
}
