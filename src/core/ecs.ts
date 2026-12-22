/**
 * Entity-component core. Components are structs of typed arrays indexed by entity id, and queries
 * are sparse sets kept up to date when components are added or removed, so iterating never allocates.
 */
export const MAX_ENTITIES = 1024;

const KINDS = { f32: Float32Array, i32: Int32Array, u32: Uint32Array, u16: Uint16Array, u8: Uint8Array } as const;
type Kind = keyof typeof KINDS;
type ArrayOf<K extends Kind> = InstanceType<(typeof KINDS)[K]>;
type Schema = Record<string, Kind>;

export interface ComponentMeta { readonly bit: number; readonly label: string; clear(e: number): void }
export type Component<S extends Schema> = ComponentMeta & { readonly [K in keyof S]: ArrayOf<S[K]> };

let nextBit = 0;

/** Declares a component. At most 31 may exist, because an entity's signature is one 32-bit mask. */
export function component<const S extends Schema>(label: string, schema: S): Component<S> {
  if (nextBit >= 31) throw new Error('ecs: too many components');
  const arrays: ArrayOf<Kind>[] = [];
  const out: Record<string, unknown> = { bit: 1 << nextBit++, label };
  for (const key in schema) {
    const a = new KINDS[schema[key]!](MAX_ENTITIES);
    out[key] = a;
    arrays.push(a);
  }
  out['clear'] = (e: number) => { for (let i = 0; i < arrays.length; i++) arrays[i]![e] = 0; };
  return out as unknown as Component<S>;
}

export class Query {
  /** Dense list of matching entities; only the first `count` are valid. Iterate backwards if you add or remove while looping. */
  readonly ids = new Int32Array(MAX_ENTITIES);
  count = 0;
  private readonly slot = new Int32Array(MAX_ENTITIES).fill(-1);
  readonly mask: number;
  constructor(mask: number) { this.mask = mask; }
  has(e: number) { return this.slot[e]! >= 0; }
  _add(e: number) { if (this.slot[e]! < 0) { this.slot[e] = this.count; this.ids[this.count++] = e; } }
  _remove(e: number) {
    const s = this.slot[e]!;
    if (s < 0) return;
    const last = this.ids[--this.count]!;
    this.ids[s] = last;
    this.slot[last] = s;
    this.slot[e] = -1;
  }
}

export class World {
  private readonly mask = new Uint32Array(MAX_ENTITIES);
  private readonly gen = new Uint16Array(MAX_ENTITIES);
  private readonly alive = new Uint8Array(MAX_ENTITIES);
  private readonly free = new Int32Array(MAX_ENTITIES);
  private freeCount = 0;
  private readonly dying = new Int32Array(MAX_ENTITIES);
  private dyingCount = 0;
  private readonly queries: Query[] = [];
  private readonly components: ComponentMeta[] = [];
  live = 0;

  constructor() { for (let i = MAX_ENTITIES - 1; i >= 0; i--) this.free[this.freeCount++] = i; }

  /** Returns a new entity id, or -1 when the world is full. Callers must handle -1. */
  spawn(): number {
    if (this.freeCount === 0) return -1;
    const e = this.free[--this.freeCount]!;
    this.alive[e] = 1;
    this.mask[e] = 0;
    this.live++;
    return e;
  }

  /** Marks an entity for removal at the end of the current step. Safe to call more than once. */
  kill(e: number) {
    if (this.alive[e] !== 1) return;
    this.alive[e] = 2;
    this.dying[this.dyingCount++] = e;
  }

  /** Removes every killed entity. The game calls this once at the end of each step. */
  flush() {
    for (let i = 0; i < this.dyingCount; i++) {
      const e = this.dying[i]!;
      const m = this.mask[e]!;
      for (let q = 0; q < this.queries.length; q++) this.queries[q]!._remove(e);
      for (let c = 0; c < this.components.length; c++) if (m & this.components[c]!.bit) this.components[c]!.clear(e);
      this.mask[e] = 0;
      this.alive[e] = 0;
      this.gen[e] = (this.gen[e]! + 1) & 0x7ff;
      this.free[this.freeCount++] = e;
      this.live--;
    }
    this.dyingCount = 0;
  }

  add(e: number, c: ComponentMeta) {
    if (!this.components.includes(c)) this.components.push(c);
    // The arrays outlive the World, so whatever an earlier game left in this slot goes first.
    if ((this.mask[e]! & c.bit) === 0) c.clear(e);
    const m = (this.mask[e] = this.mask[e]! | c.bit);
    for (let q = 0; q < this.queries.length; q++) { const Q = this.queries[q]!; if ((m & Q.mask) === Q.mask) Q._add(e); }
  }

  remove(e: number, c: ComponentMeta) {
    const m = (this.mask[e] = this.mask[e]! & ~c.bit);
    c.clear(e);
    for (let q = 0; q < this.queries.length; q++) { const Q = this.queries[q]!; if ((m & Q.mask) !== Q.mask) Q._remove(e); }
  }

  has(e: number, c: ComponentMeta) { return (this.mask[e]! & c.bit) !== 0; }
  isAlive(e: number) { return e >= 0 && this.alive[e] === 1; }

  /** A handle that stays safe after the entity dies and its id is reused. Handles are always > 0. */
  ref(e: number) { return e < 0 ? 0 : ((this.gen[e]! << 11) | e) + 1; }
  /** The live entity behind a handle, or -1. */
  deref(handle: number) {
    if (handle <= 0) return -1;
    const h = handle - 1, e = h & 0x7ff;
    return this.alive[e] === 1 && this.gen[e] === h >> 11 ? e : -1;
  }

  /** Creates a query. Do this at setup, never inside a step. */
  query(...parts: ComponentMeta[]): Query {
    let m = 0;
    for (const p of parts) m |= p.bit;
    const found = this.queries.find((q) => q.mask === m);
    if (found) return found;
    const q = new Query(m);
    for (let e = 0; e < MAX_ENTITIES; e++) if (this.alive[e] && (this.mask[e]! & m) === m) q._add(e);
    this.queries.push(q);
    return q;
  }

  /** Removes everything, for a restart. */
  reset() { for (let e = 0; e < MAX_ENTITIES; e++) this.kill(e); this.flush(); }
}
