import { DynamicDrawUsage, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, type BufferGeometry } from 'three/webgpu';

/** Nothing to send. */
const NONE: { start: number; count: number }[] = [];
/** Interleaved per-instance vec4s, with partial uploads that allocate nothing once running. */
export class Instances {
  readonly data: Float32Array;
  readonly stride: number;
  readonly geometry: InstancedBufferGeometry;
  private readonly buffer: InstancedInterleavedBuffer;
  private readonly ranges: { start: number; count: number }[] = [];
  private readonly lists: { start: number; count: number }[][] = [];
  private rangeCount = 0;

  constructor(base: BufferGeometry, capacity: number, names: readonly string[]) {
    this.stride = names.length * 4;
    this.data = new Float32Array(capacity * this.stride);
    this.buffer = new InstancedInterleavedBuffer(this.data, this.stride);
    this.buffer.setUsage(DynamicDrawUsage);
    // three.js would empty the list of ranges and we fill it again, which throws an array away for every buffer in every frame. It gets a finished list instead.
    this.buffer.updateRanges = NONE; this.buffer.clearUpdateRanges = () => { this.buffer.updateRanges = NONE; };
    this.geometry = new InstancedBufferGeometry();
    this.geometry.index = base.index;
    for (const k in base.attributes) this.geometry.setAttribute(k, base.attributes[k]!);
    names.forEach((n, i) => this.geometry.setAttribute(n, new InterleavedBufferAttribute(this.buffer, 4, i * 4)));
    this.geometry.instanceCount = 1;
    for (let i = 0; i < 8; i++) this.ranges.push({ start: 0, count: 0 });
    for (let i = 0; i <= 8; i++) this.lists.push(this.ranges.slice(0, i));
  }

  /** Queues instances [from, to) for upload. At most eight ranges a frame. */
  upload(from: number, to: number) {
    if (to <= from || this.rangeCount >= this.ranges.length) return;
    const r = this.ranges[this.rangeCount++]!;
    r.start = from * this.stride; r.count = (to - from) * this.stride;
  }

  /** Hands the queued ranges to three.js. Call once per frame. */
  flush() {
    if (this.rangeCount === 0) return;
    // The renderer empties this list after uploading. If a frame was not drawn it is still full: send everything then.
    if (this.buffer.updateRanges !== NONE) this.rangeCount = 1, this.ranges[0]!.start = 0, this.ranges[0]!.count = this.data.length;
    this.buffer.updateRanges = this.lists[this.rangeCount]!;
    this.rangeCount = 0;
    this.buffer.needsUpdate = true;
  }
}
