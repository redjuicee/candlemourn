import { Transform } from '../game/components.ts';
import { Button, type Game } from '../game/game.ts';
import type { FrameStats } from './overlay.ts';

/**
 * The scripted heavy fight. The script plays the Mourner through the same input the player uses:
 * kiting in a figure of eight through the crowd, swinging, and firing every skill as soon as it
 * may. It is the same every run, so numbers can be compared between milestones.
 */
const MAX = 60 * 120;
export class Benchmark {
  readonly ms = new Float32Array(MAX); readonly cpu = new Float32Array(MAX); readonly gpu = new Float32Array(MAX); readonly scale = new Float32Array(MAX);
  frames = 0; peakCalls = 0; peakTriangles = 0; peakCharacters = 0; allocated = 0; memory = 0;
  running = false;
  private lastHeap = 0; private left = 0;

  /** Called before each simulation step while the benchmark owns the input. */
  drive(g: Game) {
    const t = g.time, i = g.input, cx = g.dungeon.start.x, cz = g.dungeon.start.z, p = g.player;
    i.aimX = cx + Math.sin(t * 0.55) * 6; i.aimZ = cz + Math.sin(t * 1.1) * 4;
    const beat = Math.floor(t * 60) % 240;
    i.held = beat % 80 < 34 ? Button.Move : beat % 80 < 60 ? Button.Move | Button.Stand : 0;
    i.pressed = beat === 20 || beat === 50 || beat === 110 || beat === 170 ? Button.Lance : beat === 70 ? Button.Vigil : beat === 100 ? Button.Wickstep : beat === 140 ? Button.Snuff : beat === 210 ? Button.Dawnfall : 0;
    if (beat >= 180 && beat < 205) i.held = Button.Censer;
    if (p >= 0 && Math.abs(Transform.x[p]! - cx) + Math.abs(Transform.z[p]! - cz) > 14) { i.aimX = cx; i.aimZ = cz; }
    g.ps.flame = g.ps.flameMax; g.ps.godMode = true;
  }
  start(seconds: number) { this.frames = 0; this.peakCalls = this.peakTriangles = this.peakCharacters = this.allocated = 0; this.lastHeap = 0; this.left = seconds; this.running = true; }
  record(s: FrameStats, scale: number) {
    if (!this.running) return;
    const n = this.frames;
    if (n < MAX) { this.ms[n] = s.ms; this.cpu[n] = s.cpu; this.gpu[n] = s.gpu; this.scale[n] = scale; this.frames++; }
    this.peakCalls = Math.max(this.peakCalls, s.calls); this.peakTriangles = Math.max(this.peakTriangles, s.triangles); this.peakCharacters = Math.max(this.peakCharacters, s.characters); this.memory = s.memory;
    // The heap only ever rises between collections, so the sum of the rises is what was allocated.
    if (this.lastHeap > 0 && s.heap > this.lastHeap) this.allocated += s.heap - this.lastHeap;
    this.lastHeap = s.heap;
    this.left -= s.ms / 1000;
    if (this.left <= 0 || this.frames >= MAX) this.running = false;
  }
  result() {
    const cut = (a: Float32Array) => Array.from(a.subarray(0, this.frames));
    return { frames: this.frames, ms: cut(this.ms), cpu: cut(this.cpu), gpu: cut(this.gpu), scale: cut(this.scale), peakCalls: this.peakCalls, peakTriangles: this.peakTriangles, peakCharacters: this.peakCharacters, allocatedPerFrame: this.frames ? this.allocated / this.frames : 0, memory: this.memory };
  }
}
