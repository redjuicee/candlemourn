import type { DynamicResolution } from './drs.ts';
import type { GpuInfo } from './renderer.ts';
import type { Quality } from './quality.ts';

/** Numbers for one frame, filled by the loop. */
export interface FrameStats { ms: number; cpu: number; sim: number; gpu: number; calls: number; triangles: number; memory: number; characters: number; pieces: number; lights: number; entities: number; heap: number }

/** The debug overlay: F3 or ?debug. Redraws its text five times a second, so watching it costs little. */
const W = 240, H = 64;
export class Overlay {
  private readonly root = document.createElement('div');
  private readonly canvas = document.createElement('canvas');
  private readonly text = document.createElement('span');
  private readonly ctx: CanvasRenderingContext2D;
  private x = 0; private since = 0; private sum = 0; private frames = 0; private worst = 0;
  visible = false;
  constructor() {
    this.root.id = 'overlay'; this.canvas.width = W; this.canvas.height = H; this.root.append(this.canvas, this.text); this.root.hidden = true;
    document.body.append(this.root);
    this.ctx = this.canvas.getContext('2d')!;
  }
  toggle(on = !this.visible) { this.visible = on; this.root.hidden = !on; }
  frame(s: FrameStats, drs: DynamicResolution, q: Quality, info: GpuInfo, w: number, h: number) {
    if (!this.visible) return;
    const c = this.ctx, bar = Math.min(H, (s.ms / 40) * H), cpu = Math.min(H, (s.cpu / 40) * H);
    c.fillStyle = '#0b0d10'; c.fillRect(this.x, 0, 2, H);
    c.fillStyle = s.ms < 17.5 ? '#4fbf7a' : s.ms < 33.4 ? '#e0a93a' : '#e0523a'; c.fillRect(this.x, H - bar, 1, bar);
    c.fillStyle = '#8fd0ff'; c.fillRect(this.x, H - cpu, 1, 1);
    c.fillStyle = '#ffffff30'; c.fillRect(0, H - (16.7 / 40) * H, W, 1); c.fillRect(0, H - (33.3 / 40) * H, W, 1);
    this.x = (this.x + 1) % W;
    this.sum += s.ms; this.frames++; this.worst = Math.max(this.worst, s.ms); this.since += s.ms;
    if (this.since < 200) return;
    const avg = this.sum / this.frames;
    this.text.textContent = `${(1000 / avg).toFixed(0)} fps  ${avg.toFixed(1)} ms  worst ${this.worst.toFixed(1)}\ncpu ${s.cpu.toFixed(2)} ms (sim ${s.sim.toFixed(2)})  gpu ${s.gpu < 0 ? 'n/a' : `${s.gpu.toFixed(2)} ms`}\ndraws ${s.calls}  tris ${(s.triangles / 1000).toFixed(0)}k  gpu mem ${(s.memory / 1048576).toFixed(0)} MB\nscale ${(drs.scale * 100).toFixed(0)}%  ${Math.round(w * drs.scale)}x${Math.round(h * drs.scale)}  tier ${q.tier}\nbodies ${s.characters}  pieces ${s.pieces}  lights ${s.lights}  entities ${s.entities}\n${info.backend}  ${info.name}`;
    this.since = this.sum = this.frames = this.worst = 0;
  }
}
