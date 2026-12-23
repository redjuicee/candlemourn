/**
 * The title page, by itself: it is the first code the page runs (start.ts) and has to stand while everything else is still on its way.
 * So nothing in here may import the game, its words or the rest of the interface. test/perf/files.test.ts watches it.
 */
import { AREA_COUNT, UiSound } from '../game/ids.ts';
import { SAVE_KEY } from '../game/savekey.ts';
import { TITLE } from '../game/words/title.ts';
import { h, measure } from './dom.ts';
import { forgeLook } from './look/smithy.ts';
import { settings } from './settings.ts';
import { uiSound } from './shell.ts';
import { Stage } from './story/stage.ts';

/** Whether this browser has any 3D at all. */
async function canDraw() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (gl) { gl.getExtension('WEBGL_lose_context')?.loseContext(); return true; }
    const gpu = (navigator as { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
    return !!(await gpu?.requestAdapter());
  } catch { return false; }
}

/** By AreaId, '1' where the light is still burning, out of what was kept. This is before there is a game. */
function lightsLeft(): string[] { let out: readonly unknown[] = []; try { const kept: unknown = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null'), c = (kept as { candles?: unknown } | null)?.candles; if (Array.isArray(c)) out = c; } catch { /* nothing is kept, then */ } return Array.from({ length: AREA_COUNT }, (_, a) => (Number(out[a]) > 0 ? '0' : '1')); }

/** The middle of the painted flame, as shares of the lettering's width and height (atlas.json, title.flame). */
const FLAME_X = 39.1, FLAME_Y = 29.1;

/**
 * Loading and the title page, drawn over index.html's #loading. The lettering starts cold. As the
 * game loads, the light of its own candle spreads out over the word; when all of it is lit, the door
 * can be opened. Behind it, once there is something to see, is the first stair.
 */
export class Title {
  private readonly el: HTMLElement; private readonly text: HTMLElement | null; private readonly lit: HTMLElement | null = null;
  private p = 0; private shown = 0; private drawn = -1; private raf = 0; private last = 0; private started = false;
  /** The valley at night, and a light in each of the four places she has not been to put it out. */
  private readonly valley = new Stage(0.8);
  constructor() {
    this.el = document.getElementById('loading') ?? h('div'); this.text = document.getElementById('loading-text');
    const h1 = this.el.querySelector('h1'), cold = h1?.querySelector('img'), bar = this.el.querySelector<HTMLElement>('#loading-bar i');
    if (h1 && cold) {
      const lit = (this.lit = h('span', 'lit')), copy = cold.cloneNode() as HTMLImageElement, flare = h('i', 'flare');
      copy.alt = ''; lit.append(copy); flare.style.left = `${FLAME_X}%`; flare.style.top = `${FLAME_Y}%`;
      h1.append(lit, flare);
    }
    h1?.after(h('p', 'meaning', TITLE.meaning));
    this.el.classList.add('dressed'); this.el.classList.toggle('calm', settings.reducedFlashes); document.body.classList.add('atdoor');
    void forgeLook();
    this.valley.el.classList.add('valley'); this.valley.el.classList.toggle('calm', settings.reducedFlashes); this.el.prepend(this.valley.el); if (!/[?&](bench|still)\b/.test(location.search)) void this.valley.show('valley', lightsLeft()).then(() => { this.valley.el.classList.add('on'); });
    this.last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - this.last) / 1000); this.last = now;
      // The page's own bar (which works without any of this) also counts.
      if (bar && !this.started) this.p = Math.max(this.p, (parseFloat(bar.style.width) || 0) / 100);
      this.shown += (this.p - this.shown) * Math.min(1, dt * 5);
      const r = Math.round(4 + this.shown * 72);
      if (r !== this.drawn && this.lit) { this.drawn = r; this.lit.style.setProperty('--r', `${r}%`); }
      if (this.el.classList.contains('ready')) this.valley.frame(dt); if (this.shown >= 0.999) this.el.classList.add('full');
      if (!this.started) this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }
  /** p: 0 to 1. */
  progress(p: number, text?: string) { this.p = Math.max(this.p, Math.min(1, p)); if (text !== undefined && this.text) this.text.textContent = text; }
  /** Offers the button and answers when it is pressed. That press may also start the sound. */
  /** For those who come back: `other` is a second way in, `left` where they were, in one line. Answers whether that second one was taken. */
  ready(other = '', left = ''): Promise<boolean> {
    this.p = 1;
    if (this.text) this.text.textContent = TITLE.ready;
    const meaning = left ? this.el.querySelector('.meaning') : null; if (meaning) { meaning.textContent = left; meaning.classList.add('wasat'); }
    const b = h('button', 'start lk-btn main', left ? TITLE.goOn : TITLE.start); b.type = 'button';
    const o = other ? h('button', 'other lk-btn', other) : null; if (o) o.type = 'button';
    this.el.append(b, ...(o ? [o] : [])); this.el.classList.add('ready'); b.focus({ preventScroll: true });
    return new Promise((ok) => { for (const way of [b, o]) way?.addEventListener('click', () => { if (this.started) return; uiSound(UiSound.Title); this.close(); ok(way === o); }); });
  }
  close() {
    if (this.started) return;
    this.started = true; this.el.classList.add('done'); document.body.classList.remove('atdoor');
    setTimeout(() => { cancelAnimationFrame(this.raf); this.valley.clear(); this.el.remove(); }, 1200);
  }
  /** Something stopped the game from starting. Says why in words; the error itself belongs in the console. */
  async broke() { this.fail((await canDraw()) ? TITLE.broken : TITLE.noGraphics); }
  fail(text: string = TITLE.noGraphics) { if (this.text) this.text.textContent = text; this.el.classList.add('failed'); }
}

let title: Title | null = null;
/** Dresses the loading screen. Call it once, as early as possible. */
export function openTitle(): Title { measure(settings.textSize); return (title ??= new Title()); }
