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
  frames = 0; peakCalls = 0; peakTriangles = 0; peakCharacters = 0; memory = 0;
  running = false;
  private left = 0;

  /** Called before each simulation step while the benchmark owns the input. */
  drive(g: Game) {
    const t = g.time, i = g.input, cx = g.dungeon.start.x, cz = g.dungeon.start.z, p = g.player;
    i.aimX = cx + Math.sin(t * 0.55) * 6; i.aimZ = cz + Math.sin(t * 1.1) * 4;
    const beat = Math.floor(t * 60) % 240;
    i.held = beat % 80 < 34 ? Button.Move : beat % 80 < 60 ? Button.Move | Button.Stand : 0;
    i.pressed = beat === 20 || beat === 50 || beat === 110 || beat === 170 ? Button.Lance : beat === 70 ? Button.Vigil : beat === 100 ? Button.Wickstep : beat === 140 ? Button.Snuff : beat === 210 ? Button.Dawnfall : 0;
    if (beat >= 180 && beat < 205) i.held = Button.Censer;
    if (p >= 0 && Math.abs(Transform.x[p]! - cx) + Math.abs(Transform.z[p]! - cz) > 14) { i.aimX = cx; i.aimZ = cz; }
    g.ps.flame = g.ps.flameMax; g.ps.godMode = true; g.ps.unlocked.fill(1);
  }
  start(seconds: number) { this.frames = 0; this.peakCalls = this.peakTriangles = this.peakCharacters = 0; this.left = seconds; this.running = true; }
  record(s: FrameStats, scale: number) {
    if (!this.running) return;
    const n = this.frames;
    if (n < MAX) { this.ms[n] = s.ms; this.cpu[n] = s.cpu; this.gpu[n] = s.gpu; this.scale[n] = scale; this.frames++; }
    this.peakCalls = Math.max(this.peakCalls, s.calls); this.peakTriangles = Math.max(this.peakTriangles, s.triangles); this.peakCharacters = Math.max(this.peakCharacters, s.characters); this.memory = s.memory;
    this.left -= s.ms / 1000;
    if (this.left <= 0 || this.frames >= MAX) this.running = false;
  }
  /**
   * The whole test inside the page (?bench=heavy), for a computer that only has a browser: five
   * seconds to settle, then the measured fight, then a card with the numbers and a copy button.
   */
  page(info: { name: string; backend: string; software: boolean }, tier: string, seconds: number, size: () => string) {
    const card = document.createElement('div');
    card.style.cssText = 'position:fixed;right:16px;top:16px;z-index:20;background:#0b0907ee;color:#e8dcc0;font:14px/1.5 ui-monospace,Consolas,monospace;padding:14px 16px;white-space:pre;border:1px solid #5a4630';
    card.textContent = 'Speed test: settling'; document.body.append(card);
    setTimeout(() => {
      this.start(seconds); card.textContent = `Speed test: ${seconds} seconds. Keep this tab in front.`;
      const wait = setInterval(() => {
        if (this.running) return;
        clearInterval(wait);
        const at = (a: Float32Array, p: number) => { const s = Array.from(a.subarray(1, this.frames)).filter((x) => x >= 0).sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))]! : NaN; };
        const f = (x: number) => (Number.isFinite(x) ? x.toFixed(1) : 'n/a'), row = (name: string, a: Float32Array) => `${name.padEnd(12)} p50 ${f(at(a, 0.5))}  p95 ${f(at(a, 0.95))}  p99 ${f(at(a, 0.99))}  max ${f(at(a, 1))} ms`;
        let late = 0; for (let i = 1; i < this.frames; i++) if (this.ms[i]! > 33.4) late++;
        // A 60 Hz screen rounds every interval to a refresh, so the 95% rule is judged on the work itself.
        const work = Math.max(at(this.cpu, 0.95), at(this.gpu, 0.95) || 0), ok = !info.software && work < 16.7 && late === 0 && this.peakCalls < 300 && this.peakTriangles < 1.5e6 && this.memory < 1073741824;
        const text = [`Candlemourn heavy fight, ${tier} tier, ${this.peakCharacters} characters`, `${info.name} (${info.backend})`, size(), row('interval', this.ms), row('main thread', this.cpu), row('GPU', this.gpu), `frames over 33 ms: ${late} of ${this.frames}`, `render scale: lowest ${Math.round(at(this.scale, 0) * 100)}%, median ${Math.round(at(this.scale, 0.5) * 100)}%`, `draw calls ${this.peakCalls}, triangles ${(this.peakTriangles / 1e6).toFixed(2)} M, GPU memory ${Math.round(this.memory / 1048576)} MB`, info.software ? 'SOFTWARE RENDERING: not a valid measurement' : ok ? 'PASSED' : 'FAILED'].join('\n');
        card.textContent = text + '\n';
        const b = document.createElement('button'); b.textContent = 'Copy'; b.onclick = () => { void navigator.clipboard.writeText(text); b.textContent = 'Copied'; }; card.append(b);
        (window as unknown as { __benchText: string }).__benchText = text;
      }, 300);
    }, 5000);
  }
  result() {
    const cut = (a: Float32Array) => Array.from(a.subarray(0, this.frames));
    return { frames: this.frames, ms: cut(this.ms), cpu: cut(this.cpu), gpu: cut(this.gpu), scale: cut(this.scale), peakCalls: this.peakCalls, peakTriangles: this.peakTriangles, peakCharacters: this.peakCharacters, memory: this.memory };
  }
}
