/** Small helpers for a DOM that is only touched when something changed. */

type Child = Node | string;
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', ...children: Child[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (children.length) e.append(...children);
  return e;
}
/** Parses one inline SVG of our own. */
export function svg(markup: string, cls = ''): SVGSVGElement {
  const t = document.createElement('template');
  t.innerHTML = markup;
  const s = t.content.firstElementChild as SVGSVGElement;
  if (cls) s.setAttribute('class', cls);
  s.setAttribute('aria-hidden', 'true');
  return s;
}

/** Text that is written only when it is different. */
export class Txt {
  private last = '';
  readonly el: HTMLElement;
  private readonly node = document.createTextNode('');
  constructor(el: HTMLElement) { this.el = el; el.append(this.node); }
  set(s: string) { if (s !== this.last) { this.last = s; this.node.data = s; } }
}

/**
 * Whole numbers as strings. Up to a thousand they are made once. Larger ones, the blows of a late night, share a few hundred places by their
 * last digits: a list that is written to at place 9000 grows to that size, and again with every blow that is harder than all before (peaks of 6 to 16 KB a frame).
 */
const KEPT = 1024, FEW = 512;
const numbers: string[] = Array.from({ length: KEPT + FEW }, () => ''), which = new Int32Array(KEPT + FEW).fill(-1);
export function num(n: number): string {
  const i = n < 0 ? 0 : n > 999999 ? 999999 : Math.round(n), at = i < KEPT ? i : KEPT + (i & (FEW - 1));
  if (which[at] !== i) { which[at] = i; numbers[at] = String(i); }
  return numbers[at]!;
}

/** A bar or sweep: one transform from a ready-made table, written only when its step changes. */
const STEPS = 200;
const SCALE_X = Array.from({ length: STEPS + 1 }, (_, i) => `scaleX(${i / STEPS})`);
const SCALE_Y = Array.from({ length: STEPS + 1 }, (_, i) => `scaleY(${i / STEPS})`);
export class Scale {
  private last = -1;
  private readonly el: HTMLElement;
  private readonly table: string[];
  constructor(el: HTMLElement, axis: 'x' | 'y') { this.el = el; this.table = axis === 'x' ? SCALE_X : SCALE_Y; }
  set(p: number) {
    const i = Math.max(0, Math.min(STEPS, Math.round(p * STEPS)));
    if (i !== this.last) { this.last = i; this.el.style.transform = this.table[i]!; }
  }
}

/** Whole degrees as transforms, made once. */
export const TURN = Array.from({ length: 361 }, (_, i) => `rotate(${i}deg)`);

/** A class that is on or off. */
export class Flag {
  private on = false;
  private readonly el: Element;
  private readonly cls: string;
  constructor(el: Element, cls: string) { this.el = el; this.cls = cls; }
  set(v: boolean) { if (v !== this.on) { this.on = v; this.el.classList.toggle(this.cls, v); } }
  get value() { return this.on; }
}

const typed = typeof CSSTranslate !== 'undefined' && 'attributeStyleMap' in Element.prototype;

/**
 * Moves an element to a point on the screen. Uses the browser's typed style objects, so a moving
 * label makes no strings; older browsers get an ordinary transform.
 */
export class Mover {
  x = NaN; y = NaN;
  private readonly el: HTMLElement;
  private readonly ux: CSSUnitValue | null = null;
  private readonly uy: CSSUnitValue | null = null;
  private readonly value: CSSTransformValue | null = null;
  constructor(el: HTMLElement) {
    this.el = el;
    if (typed) {
      this.ux = new CSSUnitValue(0, 'px'); this.uy = new CSSUnitValue(0, 'px');
      const t = new CSSTranslate(this.ux, this.uy);
      this.value = new CSSTransformValue([t]);
      // Some versions copy the units into the translate; keep hold of the ones that count.
      if (t.x instanceof CSSUnitValue) this.ux = t.x;
      if (t.y instanceof CSSUnitValue) this.uy = t.y;
    }
  }
  to(x: number, y: number) {
    x = Math.round(x * 2) / 2; y = Math.round(y * 2) / 2;
    if (x === this.x && y === this.y) return;
    this.x = x; this.y = y;
    if (this.value) { this.ux!.value = x; this.uy!.value = y; this.el.attributeStyleMap.set('transform', this.value); }
    else this.el.style.transform = `translate(${x}px,${y}px)`;
  }
}

/** A ready-made animation, resting at its end, that can be started again without touching layout or classes. */
export function ready(el: Element, frames: Keyframe[], opts: KeyframeAnimationOptions): Animation {
  const a = el.animate(frames, { fill: 'both', ...opts }); // alloc-ok: when something is built, and when a stub burns down
  a.finish();
  return a;
}
export function replay(a: Animation, at = 0) { a.currentTime = at; a.play(); }

/** Below this the smallest text would be under 14 pixels. */
const SMALLEST = 0.875;
/** The candle and the skills are this many of their own units high (`--hu` in the style sheet), and never more than a set share of the window. */
const HUD_UNITS = 19.6, HUD_SHARE = 0.19;
/** Viewport size, kept without reading layout every frame. `unit` is one design pixel at 1080p; `hu` is the HUD's own unit and `hud` its height, in pixels. */
export const screen = { w: innerWidth, h: innerHeight, unit: 1, hu: 10, hud: 196 };
const resizers: (() => void)[] = [];
export function onResize(fn: () => void) { resizers.push(fn); }
export function measure(textSize: number) {
  screen.w = innerWidth; screen.h = innerHeight;
  screen.unit = Math.max(SMALLEST, Math.min(2.4, Math.min(screen.w / 1920, screen.h / 1080)) * textSize);
  // The HUD follows the window all the way down, and only its lettering stops at a size that can be read.
  screen.hu = Math.max(3.6, Math.min(24, (screen.h * HUD_SHARE) / HUD_UNITS, screen.w * 0.0098)); screen.hud = screen.hu * HUD_UNITS;
  const { style } = document.documentElement;
  style.fontSize = `${10 * screen.unit}px`; style.setProperty('--hu', `${screen.hu}px`); style.setProperty('--ts', String(textSize));
  for (const f of resizers) f();
}

/**
 * A page that is larger than the window is drawn smaller, whole: whatever stands at its foot can always be reached. Called when a page
 * comes up, when what is on it changes and when the window does. `centre`: it stands in the middle, else it stays by the edge it lies at.
 */
export function fit(el: HTMLElement, centre: boolean) {
  const s = el.style, edge = 4, W = screen.w, H = screen.h;
  s.scale = s.translate = s.transformOrigin = s.maxWidth = s.maxHeight = s.width = '';
  if (el.offsetWidth === 0) return;
  // What spills over a page counts, but not the glow round the last button on it.
  const spills = () => el.scrollWidth > el.clientWidth + 6; // alloc-ok: when a page comes up or something on it changes
  if (!spills() && el.scrollHeight <= el.clientHeight + 6 && el.offsetTop >= 0 && el.offsetLeft >= 0 && el.offsetTop + el.offsetHeight <= H && el.offsetLeft + el.offsetWidth <= W) return;
  s.maxWidth = s.maxHeight = 'none';
  if (spills()) s.width = `${el.scrollWidth + parseFloat(getComputedStyle(el).paddingRight)}px`; // alloc-ok: the same
  const w = el.offsetWidth, h = Math.max(el.offsetHeight, el.scrollHeight), k = Math.min(1, (W - 2 * edge) / w, (H - 2 * edge) / h), at = (from: number, size: number, all: number) => (centre ? (all - size) / 2 : Math.max(edge, Math.min(all - edge - size, from))); // alloc-ok: the same
  s.transformOrigin = '0 0'; s.scale = String(k); s.translate = `${at(el.offsetLeft + w * (1 - k), w * k, W) - el.offsetLeft}px ${at(el.offsetTop, h * k, H) - el.offsetTop}px`; // alloc-ok: the same
}
