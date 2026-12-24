import { NavBase, PATH_SLOTS } from './localnav.ts';
import type { FromWorker, ToWorker } from './messages.ts';
import { MAX_POINTS } from './navcore.ts';
import { expectPaving, paved, whoMakesLighter } from './paved.ts';
import { pavingBuffers } from './paving.ts';
import { expectWhite, whitened } from './paving_snow.ts';
import type { DungeonData, Nav } from './types.ts';

/** Milliseconds between two flow fields. */
const FLOW_EVERY = 100;

export interface WorldClient { generate(seed: number, area?: number, job?: number): Promise<DungeonData>; nav(d: DungeonData): Nav; dispose(): void }

/** Starts the world worker. */
export function createWorldClient(): Promise<WorldClient> {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  const waiting = new Map<number, { ok(d: DungeonData): void; no(e: Error): void }>();
  const areas = new Map<number, number>();
  let nav: WorkerNav | null = null, next = 1, run = 0;
  worker.onmessage = (e: MessageEvent<FromWorker>) => {
    const m = e.data;
    if (m.t === 'paving') paved(m.seed, m.p);
    else if (m.t === 'white') whitened(m.seed, m.g);
    else if (m.t === 'dungeon') { expectPaving(m.d, areas.get(m.id) ?? 0); expectWhite(m.d); areas.delete(m.id); waiting.get(m.id)?.ok(m.d); waiting.delete(m.id); }
    else if (m.t === 'error') { waiting.get(m.id)?.no(new Error(m.message)); waiting.delete(m.id); }
    else nav?.receive(m);
  };
  whoMakesLighter((seed, p) => worker.postMessage({ t: 'lighter', seed, p } satisfies ToWorker, p.flatMap(pavingBuffers) as Transferable[]));
  worker.onerror = (e) => { for (const w of waiting.values()) w.no(new Error(e.message || 'the world worker did not start')); waiting.clear(); };
  return Promise.resolve({
    generate(seed, area = 0, job = 0) { return new Promise((ok, no) => { const id = next++; waiting.set(id, { ok, no }); areas.set(id, area); worker.postMessage({ t: 'generate', id, seed, area, job } satisfies ToWorker); }); },
    nav(d) {
      // Always loaded afresh: a new run on the same level starts with its gates shut.
      worker.postMessage({ t: 'load', d } satisfies ToWorker);
      return (nav = new WorkerNav(d, worker, ++run));
    },
    dispose() { worker.terminate(); },
  });
}

class WorkerNav extends NavBase implements Nav {
  private readonly worker: Worker;
  private readonly run: number;
  // One reused message per kind, and buffers that go out and come back.
  private readonly ask = Array.from({ length: PATH_SLOTS }, (_, slot) => ({ t: 'path' as const, run: 0, slot, x0: 0, z0: 0, x1: 0, z1: 0, radius: 0, points: new Float32Array(MAX_POINTS * 2) as Float32Array }));
  private readonly away = new Uint8Array(PATH_SLOTS);
  private readonly again = new Uint8Array(PATH_SLOTS);
  private readonly goal: { t: 'goal'; run: number; x: number; z: number; flow: Uint16Array };
  private readonly move: Transferable[] = [];
  private flowAway = false; private flowAt = -Infinity; private gx = NaN; private gz = NaN;

  constructor(d: DungeonData, worker: Worker, run: number) {
    super(d);
    this.worker = worker; this.run = run;
    for (const m of this.ask) m.run = run;
    this.goal = { t: 'goal', run, x: 0, z: 0, flow: new Uint16Array(this.core.flow.length) };
  }
  requestPath(slot: number, x0: number, z0: number, x1: number, z1: number, radius: number) {
    const m = this.ask[slot]!;
    m.x0 = x0; m.z0 = z0; m.x1 = x1; m.z1 = z1; m.radius = radius;
    // A second question while the first is out waits for its buffer, and only the newest is asked.
    if (this.away[slot]) this.again[slot] = 1; else this.sendPath(slot);
  }
  private sendPath(slot: number) { const m = this.ask[slot]!; this.away[slot] = 1; this.again[slot] = 0; this.move[0] = m.points.buffer as ArrayBuffer; this.worker.postMessage(m, this.move); }
  setGoal(x: number, z: number) {
    const X = Math.round(x * 2), Z = Math.round(z * 2);
    if (this.flowAway || (X === this.gx && Z === this.gz)) return;
    const now = performance.now();
    if (now - this.flowAt < FLOW_EVERY) return;
    this.flowAt = now; this.flowAway = true; this.gx = X; this.gz = Z;
    this.goal.x = x; this.goal.z = z; this.move[0] = this.goal.flow.buffer as ArrayBuffer;
    this.worker.postMessage(this.goal, this.move);
  }
  setGate(index: number, open: boolean) { this.core.setGate(index, open); this.worker.postMessage({ t: 'gate', index, open } satisfies ToWorker); this.gx = NaN; }

  receive(m: Extract<FromWorker, { t: 'path' | 'flow' }>) {
    if (m.run !== this.run) return;
    if (m.t === 'flow') { this.goal.flow = this.core.flow; this.core.flow = m.flow; this.flowAway = false; }
    else if (m.t === 'path') {
      const s = this.slots[m.slot]!, mine = this.ask[m.slot]!;
      this.away[m.slot] = 0;
      if (this.again[m.slot]) { mine.points = m.points; this.sendPath(m.slot); return; }
      mine.points = s.points; s.points = m.points; s.count = m.count; s.version++;
    }
  }
}
