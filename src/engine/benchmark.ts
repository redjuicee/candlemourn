import { Ev, type EventReader } from '../core/events.ts';
import { Transform } from '../game/components.ts';
import { Button, type Game } from '../game/game.ts';
import type { FrameStats } from './overlay.ts';
import type { Tier } from './quality.ts';
import type { GpuInfo } from './renderer.ts';
import { report, summarise, table, type Raw, type Summary } from './verdict.ts';

/** A minute at 240 Hz. */
const MAX = 60 * 240;
const TIERS: Tier[] = ['low', 'medium', 'high'], STORE = 'candlemourn-bench', SETTLE = 5;

/** What the address asks for: `?bench=heavy` tests one tier (high unless it says otherwise), `?bench=all` the three in turn. */
export interface Plan { mode: 'heavy' | 'all'; tier: Tier; done: Summary[]; seconds: number }
export function benchPlan(url: URLSearchParams): Plan | null {
  const mode = url.get('bench'), seconds = Math.min(60, Number(url.get('seconds')) || 30);
  if (mode === 'heavy') { const t = url.get('tier') as Tier; return { mode, tier: TIERS.includes(t) ? t : 'high', done: [], seconds }; }
  if (mode !== 'all') return null;
  // Each tier is loaded afresh, as a player would. What is done so far waits in the tab.
  let done: Summary[] = [];
  try { const s = JSON.parse(sessionStorage.getItem(STORE) ?? 'null') as { at: number; done: Summary[] } | null; if (s && Date.now() - s.at < 120000) done = s.done; } catch { /* start over */ }
  return { mode, tier: TIERS[Math.min(2, done.length)]!, done, seconds };
}

/** The full name of the graphics card. WebGPU only tells the maker and family, WebGL often the whole name. */
export function cardName(info: GpuInfo): string {
  try {
    const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' });
    if (!gl) return info.name;
    const ext = gl.getExtension('WEBGL_debug_renderer_info'), name = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return name.includes(info.name) ? name : `${name}; WebGPU says ${info.name || 'nothing'}`;
  } catch { return info.name; }
}

/** Refresh rate of the screen, from half a second of frames with nothing in them. 0 when it can't be told. */
export function refreshRate(): Promise<number> {
  return new Promise((ok) => {
    const at: number[] = [], tick = (t: number) => {
      at.push(t);
      if (at.length < 40) { requestAnimationFrame(tick); return; }
      // alloc-ok: before the test, with nothing running
      const gaps = at.slice(1).map((x, i) => x - at[i]!).sort((a, b) => a - b), mid = gaps[gaps.length >> 1]!;
      ok(mid > 0 ? 1000 / mid : 0);
    };
    requestAnimationFrame(tick); setTimeout(() => ok(0), 4000);
  });
}

/**
 * The scripted heavy fight. The script plays the Mourner through the same input the player uses:
 * kiting in a figure of eight through the crowd, swinging, and firing every skill as soon as it
 * may. It is the same every run, so numbers can be compared between milestones.
 */
export class Benchmark {
  readonly ms = new Float32Array(MAX); readonly cpu = new Float32Array(MAX); readonly gpu = new Float32Array(MAX); readonly scale = new Float32Array(MAX); readonly enemies = new Float32Array(MAX); readonly seen = new Float32Array(MAX);
  frames = 0; peakCalls = 0; peakTriangles = 0; peakCharacters = 0; memory = 0; skills = 0; private kinds = 0;
  running = false; interrupted = false;
  private left = 0;
  private news: EventReader | null = null;

  /** Called before each simulation step while the benchmark owns the input. */
  drive(g: Game) {
    const t = g.time, i = g.input, cx = g.dungeon.start.x, cz = g.dungeon.start.z, p = g.player;
    // Small steps in the middle of the crowd, so that all of it stays in the picture.
    i.aimX = cx + Math.sin(t * 0.55) * 3; i.aimZ = cz + Math.sin(t * 1.1) * 2;
    const beat = Math.floor(t * 60) % 240;
    i.held = beat % 80 < 34 ? Button.Move : beat % 80 < 60 ? Button.Move | Button.Stand : 0;
    i.pressed = beat === 20 || beat === 50 || beat === 110 || beat === 170 ? Button.Lance : beat === 180 ? Button.Censer : beat === 70 ? Button.Vigil : beat === 100 ? Button.Wickstep : beat === 140 ? Button.Snuff : beat === 210 ? Button.Dawnfall : 0;
    // The Censer is pressed once and then held: it swings for as long as the button is down.
    if (beat >= 180 && beat < 206) i.held = Button.Censer;
    if (p >= 0 && Math.abs(Transform.x[p]! - cx) + Math.abs(Transform.z[p]! - cz) > 14) { i.aimX = cx; i.aimZ = cz; }
    g.ps.flame = g.ps.flameMax; g.ps.godMode = true; g.ps.unlocked.fill(1);
  }
  start(seconds: number, g: Game) {
    this.frames = 0; this.peakCalls = this.peakTriangles = this.peakCharacters = this.skills = this.kinds = 0; this.left = seconds; this.interrupted = document.hidden;
    this.news = g.events.reader(); this.running = true;
  }
  /** `gpu` is -1 on frames in which no GPU time arrived. */
  record(s: FrameStats, scale: number, gpu: number, enemies: number, seen: number, g: Game) {
    if (!this.running) return;
    const n = this.frames, r = this.news!, b = g.events;
    while (r.next()) if (b.type[r.i] === Ev.Cast && b.a[r.i] === g.player) { this.skills++; this.kinds |= 1 << b.c[r.i]!; }
    if (n < MAX) { this.ms[n] = s.ms; this.cpu[n] = s.cpu; this.gpu[n] = gpu; this.scale[n] = scale; this.enemies[n] = enemies; this.seen[n] = seen; this.frames++; }
    this.peakCalls = Math.max(this.peakCalls, s.calls); this.peakTriangles = Math.max(this.peakTriangles, s.triangles); this.peakCharacters = Math.max(this.peakCharacters, s.characters); this.memory = s.memory;
    if (document.hidden) this.interrupted = true;
    this.left -= s.ms / 1000;
    if (this.left <= 0 || this.frames >= MAX) this.running = false;
  }
  raw(about: Pick<Raw, 'sound' | 'tier' | 'adapter' | 'backend' | 'software' | 'width' | 'height' | 'inW' | 'inH' | 'hz'>): Raw {
    const cut = (a: Float32Array) => Array.from(a.subarray(0, this.frames));
    let kinds = 0; for (let k = this.kinds; k; k &= k - 1) kinds++;
    return { ...about, frames: this.frames, ms: cut(this.ms), cpu: cut(this.cpu), gpu: cut(this.gpu), scale: cut(this.scale), enemies: cut(this.enemies), seen: cut(this.seen), calls: this.peakCalls, triangles: this.peakTriangles, characters: this.peakCharacters, memory: this.memory, skills: this.skills, skillKinds: kinds, interrupted: this.interrupted };
  }

  /**
   * The whole test inside the page, for a computer that only has a browser: some seconds to settle,
   * then the measured fight, then a card with the numbers and a copy button. `stop` halts the game
   * once everything is measured.
   */
  page(plan: Plan, g: Game, about: () => Parameters<Benchmark['raw']>[0], stop: () => void) {
    const card = document.createElement('div'), text = document.createElement('pre'), foot = document.createElement('div'), step = plan.mode === 'all' ? `${plan.done.length + 1} of ${TIERS.length}, ` : '';
    card.id = 'bench';
    card.style.cssText = 'position:fixed;left:16px;top:16px;z-index:50;max-width:calc(100vw - 32px);max-height:calc(100vh - 32px);overflow:auto;box-sizing:border-box;background:#0b0907f2;color:#e8dcc0;padding:16px 18px;border:1px solid #5a4630';
    text.style.cssText = 'margin:0;font:14px/1.55 ui-monospace,Consolas,Menlo,monospace;white-space:pre-wrap;user-select:text';
    foot.style.cssText = 'margin-top:12px;display:flex;gap:10px';
    card.append(text, foot); document.body.append(card);
    let left = SETTLE + plan.seconds;
    const began = performance.now();
    const say = () => { text.textContent = `Speed test ${step}${plan.tier} tier: about ${Math.max(1, Math.ceil(left))} s left.\nLeave this window in front and don't touch it.`; };
    say();
    const button = (label: string, act: (b: HTMLButtonElement) => void) => { const b = document.createElement('button'); b.textContent = label; b.style.cssText = 'font:14px ui-sans-serif,system-ui;padding:7px 14px;background:#2a2017;color:inherit;border:1px solid #8a6a40;cursor:pointer'; b.onclick = () => act(b); foot.append(b); };
    const show = (result: string, all: Summary[]) => {
      stop();
      text.textContent = result;
      button('Copy result', (b) => {
        const byHand = () => { const s = getSelection()!; s.selectAllChildren(text); b.textContent = 'Press Ctrl+C'; };
        if (navigator.clipboard) navigator.clipboard.writeText(result).then(() => { b.textContent = 'Copied'; }, byHand); else byHand();
      });
      button('Run again', () => location.reload());
      if (plan.mode === 'heavy') button('Test all three tiers', () => { location.search = '?bench=all'; });
      Object.assign(window, { __benchText: result, __benchResults: all });
    };
    const settle = setInterval(() => {
      left = SETTLE + plan.seconds - (performance.now() - began) / 1000; say();
      if (!this.running && this.frames === 0 && left <= plan.seconds) this.start(plan.seconds, g);
      else if (!this.running && this.frames > 0) {
        clearInterval(settle);
        const all = [...plan.done, summarise(this.raw(about()))];
        if (plan.mode === 'heavy') show(report(all[0]!), all);
        else if (all.length < TIERS.length) { try { sessionStorage.setItem(STORE, JSON.stringify({ at: Date.now(), done: all })); location.reload(); } catch { show(table(all), all); } }
        else { try { sessionStorage.removeItem(STORE); } catch { /* nothing was kept */ } show(table(all), all); }
      }
    }, 250);
    addEventListener('blur', () => { if (this.running) this.interrupted = true; });
  }
}
