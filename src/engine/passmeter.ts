import { GPUTimer, type RenderTarget, type WebGPURenderer } from 'three/webgpu';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/** One pass of a picture and its times. */
export interface PassTime { name: string; /** Milliseconds, middle and 95 in 100. */ mid: number; high: number; n: number; w: number; h: number }
/** One frame in this many is taken apart, and so many answers of each pass may be on their way. */
const EVERY = 4, FLIGHT = 3, KEPT = 2048, MOST = 48;

/**
 * What every pass of a picture costs on the card, with `?cost` in the address and never otherwise: timestamps where the browser has them, no waiting for them.
 * It knows nothing of the pipeline: whatever is drawn goes through `renderer.render`, and what is drawn and where to says which pass it is. So a pass that is new is in the
 * table by itself, under the name its quad has. A pass that is drawn in the middle of another (the shadow map in the scene) is taken out of that one's time.
 */
export class PassMeter {
  supported = true;
  private readonly names: string[] = []; private readonly rows: Float32Array[] = []; private readonly count: number[] = []; private readonly sizes: number[] = [];
  private readonly timers: GPUTimer[][] = []; private readonly busy: Uint8Array[] = [];
  /** This frame's answers by pass, until all of them are here: how many are missing, and which lies inside which. */
  private readonly inside = new Int8Array(MOST).fill(-1); private readonly found: Float32Array[] = []; private readonly waits = new Int16Array(FLIGHT * 2);
  private deep = -1; private frame = 0; private slot = -1; private empty = 0; private any = false;
  private readonly renderer: WebGPURenderer;

  constructor(renderer: WebGPURenderer, called: (target: RenderTarget | null) => string) {
    this.renderer = renderer; for (let i = 0; i < FLIGHT * 2; i++) this.found.push(new Float32Array(MOST).fill(-1));
    const draw = renderer.render.bind(renderer) as (s: N, c: N) => void;
    (renderer as N).render = (what: N, camera: N) => {
      if (this.slot < 0 || !this.supported) { draw(what, camera); return; }
      const target = renderer.getRenderTarget(), id = this.of(what.isQuadMesh ? what.name || 'quad' : camera.isOrthographicCamera ? 'shadow map' : called(target)), k = this.slot, timer = this.timers[id]?.[k];
      if (!timer || this.busy[id]![k]) { draw(what, camera); return; }
      const v = target ? target.viewport : null; this.sizes[id * 2] = v ? v.z : renderer.domElement.width; this.sizes[id * 2 + 1] = v ? v.w : renderer.domElement.height;
      const outer = this.deep; this.inside[id] = outer; this.deep = id; this.busy[id]![k] = 1; this.waits[k]!++;
      timer.begin(); draw(what, camera); const end = timer.end(); this.deep = outer;
      // alloc-ok: only with ?cost, one frame in four
      end.then((r) => { this.busy[id]![k] = 0; this.came(id, k, r && r.delta > 0 ? r.delta : -1); }, () => { this.supported = false; });
    };
  }
  /** Before a frame is drawn, and after it. */
  begin() { this.slot = -1; if (!this.supported || this.frame++ % EVERY) return; for (let k = 0; k < FLIGHT; k++) if (this.waits[k] === 0) { this.slot = k; this.waits[k] = 1; this.found[k]!.fill(-1); return; } }
  end() { const k = this.slot; this.slot = -1; if (k >= 0) this.came(-1, k, 0); }
  /** Begins again: what was measured while everything was still settling is left out. */
  clear() { this.count.fill(0); }

  private of(name: string): number {
    const had = this.names.indexOf(name); if (had >= 0 || this.names.length >= MOST) return had;
    // alloc-ok: once for each pass, in the first frame that has it
    this.names.push(name); this.rows.push(new Float32Array(KEPT)); this.count.push(0); this.sizes.push(0, 0); this.busy.push(new Uint8Array(FLIGHT)); this.timers.push(Array.from({ length: FLIGHT }, () => new GPUTimer(this.renderer)));
    return this.names.length - 1;
  }
  private came(id: number, k: number, ms: number) {
    const f = this.found[k]!; if (id >= 0) { f[id] = ms; if (ms < 0) { if (++this.empty > 200 && !this.any) this.supported = false; } }
    if (--this.waits[k]! > 0) return;
    // All of the frame is here. What was drawn inside of a pass is not that pass's own.
    for (let i = 0; i < this.names.length; i++) if (f[i]! >= 0) { let own = f[i]!; for (let j = 0; j < this.names.length; j++) if (this.inside[j] === i && f[j]! > 0) own -= f[j]!; const n = this.count[i]!; this.rows[i]![n % KEPT] = Math.max(0, own); this.count[i] = n + 1; this.any = true; }
  }
  /** The passes in the order they are drawn. */
  table(): PassTime[] {
    return this.names.map((name, i) => { const n = Math.min(KEPT, this.count[i]!), s = Array.from(this.rows[i]!.subarray(0, n)).sort((a, b) => a - b), at = (p: number) => (n ? s[Math.min(n - 1, Math.floor(n * p))]! : NaN); return { name, mid: at(0.5), high: at(0.95), n, w: this.sizes[i * 2]!, h: this.sizes[i * 2 + 1]! }; });
  }
  text(): string {
    const t = this.table().filter((p) => p.n > 0); if (!t.length) return 'Passes: this browser gives no times for them.';
    const f = (x: number) => x.toFixed(3).padStart(11), all = (k: 'mid' | 'high') => t.reduce((s, p) => s + p[k], 0);
    return [`${'pass, ms on the card'.padEnd(24)}${'middle'.padStart(11)}${'95%'.padStart(11)}  drawn at`, ...t.map((p) => `${p.name.padEnd(24)}${f(p.mid)}${f(p.high)}  ${p.w}x${p.h}`), `${'all of them'.padEnd(24)}${f(all('mid'))}${f(all('high'))}`].join('\n');
  }
}
