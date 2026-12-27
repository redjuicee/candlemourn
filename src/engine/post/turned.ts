import { DynamicDrawUsage, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh, type BufferGeometry, type NodeMaterial } from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Pipeline } from '../pipeline.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const { attribute, dot, vec3, vec4 } = TSL as N;

const ROWS = ['a0', 'a1', 'a2', 'b0', 'b1', 'b2'] as const, F = ROWS.length * 4;

/**
 * The few pieces of a place that move by themselves, a gate that goes up, a stone that rises, the mill's wheels: drawn a second time while they do, for the way of each of their pixels
 * since the last picture (temporal.ts). Each has a number of its own; the caller hands over where it stands in every picture, and whoever stands still costs nothing.
 */
export class Turned {
  private readonly data: Float32Array; private readonly buffer: InstancedInterleavedBuffer; private readonly mesh: Mesh<InstancedBufferGeometry, NodeMaterial>;
  /** Three rows of the matrix it had in the last picture, and whether it had one. */ private readonly kept: Float32Array; private readonly known: Uint8Array; private n = 0;
  private readonly pipeline: Pipeline;
  constructor(pipeline: Pipeline, name: string, base: BufferGeometry, most: number) {
    this.pipeline = pipeline; this.data = new Float32Array(most * F); this.kept = new Float32Array(most * 12); this.known = new Uint8Array(most);
    this.buffer = new InstancedInterleavedBuffer(this.data, F); this.buffer.setUsage(DynamicDrawUsage);
    const g = new InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.getAttribute('position')); ROWS.forEach((r, i) => g.setAttribute(r, new InterleavedBufferAttribute(this.buffer, 4, i * 4))); g.instanceCount = 1; g.setDrawRange(base.drawRange.start, base.drawRange.count);
    const p: N = vec4(attribute('position', 'vec3'), 1), at = (k: string): N => vec3(dot(attribute(`${k}0`, 'vec4'), p), dot(attribute(`${k}1`, 'vec4'), p), dot(attribute(`${k}2`, 'vec4'), p));
    this.mesh = new Mesh(g, pipeline.trail(`way of ${name}`, at('a'), at('b'))); this.mesh.name = `way of ${name}`; this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.visible = false; pipeline.moving.add(this.mesh);
  }
  /** Number `i` stands as the matrix that begins at `o` says. The first time says nothing of a way. */
  put(i: number, M: ArrayLike<number>, o: number) {
    const { kept, data } = this, k = i * 12; let same = true;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) if (kept[k + r * 4 + c] !== M[o + c * 4 + r]) { same = false; break; }
    if (!same && this.known[i]) {
      const to = this.n++ * F; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { data[to + r * 4 + c] = M[o + c * 4 + r]!; data[to + 12 + r * 4 + c] = kept[k + r * 4 + c]!; }
    }
    this.known[i] = 1; if (!same) for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) kept[k + r * 4 + c] = M[o + c * 4 + r]!;
  }
  begin() { this.n = 0; }
  end() { const { n } = this; this.mesh.visible = n > 0; this.mesh.geometry.instanceCount = Math.max(1, n); if (n > 0) { this.buffer.clearUpdateRanges(); this.buffer.addUpdateRange(0, n * F); this.buffer.needsUpdate = true; } }
  dispose() { this.pipeline.moving.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
