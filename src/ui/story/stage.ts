/**
 * One picture of the story on the page: its sheets one behind the other, moved a little apart by the pointer and by a slow drift, and the
 * flames that burn in it. The drawing is done by a worker (draw.worker.ts); a page without workers draws for itself.
 *
 *   const s = new Stage(); parent.append(s.el);
 *   await s.show('house');   // drawn for the size it has now; the old picture stays until then
 *   s.frame(dt);             // while it is up
 */
import { h } from '../dom.ts';
import { settings } from '../settings.ts';
import type { Flame, PlateId } from './plates.ts';

const WIDE = 1600, HIGH = 800;
interface Drawn { readonly maps: readonly ImageBitmap[]; readonly depths: readonly number[]; readonly flames: readonly Flame[] }

let hand: Worker | null = null, broken = typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined', next = 0;
const waiting = new Map<number, { plate: PlateId; k: number; words: readonly string[]; ok: (d: Drawn) => void }>();
async function byHand(plate: PlateId, k: number, words: readonly string[]): Promise<Drawn> {
  const p = (await import('./plates.ts')).PLATES[plate](k, words);
  return { maps: await Promise.all(p.sheets.map((s) => createImageBitmap(s.canvas))), depths: p.sheets.map((s) => s.depth), flames: p.flames };
}
function draw(plate: PlateId, k: number, words: readonly string[]): Promise<Drawn> {
  if (!hand && !broken) {
    try {
      hand = new Worker(new URL('./draw.worker.ts', import.meta.url), { type: 'module' });
      hand.onmessage = (e: MessageEvent<Drawn & { id: number }>) => { const w = waiting.get(e.data.id); waiting.delete(e.data.id); w?.ok(e.data); };
      hand.onerror = () => { broken = true; hand = null; for (const w of waiting.values()) void byHand(w.plate, w.k, w.words).then(w.ok); waiting.clear(); };
    } catch { broken = true; }
  }
  if (!hand) return byHand(plate, k, words);
  return new Promise((ok) => { const id = next++; waiting.set(id, { plate, k, words, ok }); hand!.postMessage({ id, plate, k, words }); });
}
/** Asked for before it is needed; whoever shows it takes it from here. One at a time is kept. */
const ahead = new Map<string, Promise<Drawn>>();
const size = (wide: number) => Math.min(1.4, Math.max(0.5, (wide * Math.min(2, devicePixelRatio || 1)) / WIDE));
const called = (plate: PlateId, k: number, words: readonly string[]) => `${plate} ${k.toFixed(3)} ${words.join('|')}`;
export function drawAhead(plate: PlateId, wide: number, words: readonly string[] = []) { const k = size(wide), key = called(plate, k, words); if (!ahead.has(key)) { ahead.clear(); ahead.set(key, draw(plate, k, words)); } }

/** Three tongues one in the other; the style sheet moves them. */
const TONGUES = '<svg viewBox="-50 -108 100 112"><path class="a" d="M0-106C9-78 28-56 28-30 28-11 14 1 0 1S-28-11-28-30C-28-54-7-74 0-106Z"/><path class="b" d="M1-84C8-62 21-46 21-26 21-10 11 0 0 0S-21-10-21-26C-21-44-5-60 1-84Z"/><path class="c" d="M0-56C5-42 12-32 12-19 12-8 7-2 0-2S-12-8-12-19C-12-30-4-42 0-56Z"/></svg>';
function fire(f: Flame): HTMLElement[] {
  const glow = h('i', 'glow'), el = h('i', 'fire'), r = f.glow ?? f.s * 5, pc = (v: number, of: number) => `${(v / of) * 100}%`;
  Object.assign(glow.style, { left: pc(f.x - r, WIDE), top: pc(f.y - f.s * 0.5 - r, HIGH), width: pc(2 * r, WIDE), height: pc(2 * r, HIGH) });
  Object.assign(el.style, { left: pc(f.x - f.s * 0.5, WIDE), top: pc(f.y - f.s * 1.08, HIGH), width: pc(f.s, WIDE), height: pc(f.s * 1.12, HIGH) }); el.innerHTML = TONGUES;
  // No two of them breathe together.
  const late = `${-((f.x * 7 + f.y * 3) % 23) / 10}s`; glow.style.animationDelay = el.style.animationDelay = late; for (const p of el.querySelectorAll('path')) p.style.animationDelay = late;
  return [glow, el];
}

let px = 0, py = 0;
if (typeof window !== 'undefined') window.addEventListener('pointermove', (e) => { px = (e.clientX / innerWidth) * 2 - 1; py = (e.clientY / innerHeight) * 2 - 1; }, { passive: true });

export class Stage {
  readonly el = h('div', 'etching'); private layers: { el: HTMLElement; depth: number }[] = []; private x = 0; private y = 0; private t = 0; private asked = 0; private still = false;
  /** How far the sheets come apart, in hundredths of the width, and how slowly they drift. */
  private readonly apart: number;
  constructor(apart = 1.5) { this.apart = apart; this.el.setAttribute('role', 'img'); }
  /** `label`: what is to be seen, for whoever has it read out. False when another was asked for meanwhile. */
  async show(plate: PlateId, words: readonly string[] = [], label = ''): Promise<boolean> {
    const mine = ++this.asked, k = size(this.el.offsetWidth || innerWidth), key = called(plate, k, words), had = ahead.get(key); ahead.delete(key);
    const d = await (had ?? draw(plate, k, words)); if (mine !== this.asked) { for (const m of d.maps) m.close(); return false; }
    this.layers = d.maps.map((map, i) => {
      const c = h('canvas'), el = h('div', 'sheet', c, ...d.flames.filter((f) => f.on === i).flatMap(fire)); c.width = map.width; c.height = map.height;
      const b = c.getContext('bitmaprenderer'); if (b) b.transferFromImageBitmap(map); else c.getContext('2d')!.drawImage(map, 0, 0);
      return { el, depth: d.depths[i]! };
    });
    this.el.setAttribute('aria-label', label); this.el.replaceChildren(...this.layers.map((l) => l.el)); this.t = 0; this.still = false; this.frame(0); return true;
  }
  /** Lets the pictures go: they are large. */
  clear() { this.asked++; this.layers = []; this.el.replaceChildren(); }
  frame(dt: number) {
    if (this.still || !this.layers.length) return;
    // Less motion was asked for: it is one drawing, and stands still.
    this.still = settings.reducedFlashes; this.t += dt; const q = this.still ? 0 : Math.min(1, dt * 2.2), slow = this.still ? 0 : 1; this.x += (px - this.x) * q; this.y += (py - this.y) * q;
    const x = this.still ? 0 : this.x + Math.sin(this.t * 0.17) * 0.5 * slow, y = this.still ? 0 : this.y * 0.6 + Math.sin(this.t * 0.13 + 1) * 0.3, near = 1 + 0.03 * (1 - Math.exp(-this.t * 0.12)) * slow;
    for (const l of this.layers) { const d = l.depth - 0.3; l.el.style.transform = `translate3d(${(-x * d * this.apart).toFixed(3)}%,${(-y * d * this.apart).toFixed(3)}%,0) scale(${(1.026 + (near - 1) * l.depth).toFixed(4)})`; } // alloc-ok: the night stands still while a picture is up
  }
}
