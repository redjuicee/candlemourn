/**
 * How each of the six fights, as a small picture that moves: whoever goes in, a few of the dead, and four or five seconds of a night, over
 * and over, beside the words on the page where one of them is chosen (who.ts). Drawn with a pen on a canvas of its own, only while
 * that page is up; nothing in it is fetched and nothing of it touches the graphics card's own picture.
 * Where everybody is follows from the second alone, so any moment can be looked at: `draw(cls, 2.4)`.
 */
import { clamp } from '../core/math.ts';
import { ClassId } from '../game/ids.ts';

const W = 240, H = 140;
/** Seconds of one round, and the second that stands still for whoever wants less motion: the one that says most. By ClassId. */
export const ROUND = 5.2; export const TELLS = [1.95, 2.95, 2.6, 2.7, 2.5, 3.72] as const;
/** By ClassId: cloak, its lit side, and what the skills are lit in. */
const DYE = [['#5a1a1a', '#a83a24', '#ffb84a'], ['#1c4a3c', '#3c8a64', '#6fe0c0'], ['#3f3a22', '#7a7046', '#d8c06a'], ['#33302c', '#6d6250', '#ffd05a'], ['#1d222c', '#4a5568', '#b9d0ff'], ['#2c2730', '#7a2c58', '#e070c8']] as const;
/** One of the dead: from where, to where, when they stand there, and when they are finished (over ROUND: not in this round). */
type Dead = readonly [x0: number, y0: number, x1: number, y1: number, there: number, ends: number];
const DEAD: readonly (readonly Dead[])[] = [
  [[250, 62, 118, 66, 1.1, 1.3], [252, 100, 122, 92, 1.8, 2.05], [246, 80, 116, 80, 2.5, 2.75], [262, 56, 124, 62, 2.6, 2.8], [264, 108, 122, 98, 2.6, 2.85]],
  [[244, 58, 146, 62, 1.0, 3.12], [252, 96, 144, 92, 1.4, 3.1], [262, 76, 156, 78, 1.9, 3.2], [-14, 74, 66, 70, 1.9, 3.05], [-18, 104, 74, 102, 2.2, 3.08]],
  [[250, 66, 128, 80, 1.7, 1.7], [256, 92, 128, 82, 2.3, 2.3], [268, 74, 128, 80, 2.9, 2.9], [282, 86, 128, 82, 3.4, 3.4]],
  [[246, 56, 150, 62, 2.9, 2.3], [250, 88, 140, 88, 3.4, 2.9], [262, 72, 138, 74, 4.0, 3.5], [274, 100, 150, 104, 4.2, 4.0]],
  [[250, 58, 148, 62, 1.7, 2.2], [254, 98, 146, 98, 1.9, 2.55], [266, 76, 150, 70, 2.9, 3.3], [276, 104, 150, 106, 3.0, 3.6]],
  [[244, 74, 118, 78, 1.0, 1.25], [252, 60, 120, 66, 1.9, 2.2], [258, 96, 122, 94, 3.3, 3.62], [262, 74, 128, 78, 3.3, 3.64], [268, 56, 122, 60, 3.4, 3.66]],
];
const HER: readonly (readonly [number, number])[] = [[88, 82], [104, 82], [70, 82], [40, 84], [84, 84], [88, 82]];
/** When she strikes, by ClassId. */
const BLOWS: readonly (readonly number[])[] = [[1.2, 1.95, 2.7], [1.15, 1.7, 2.95], [0.5, 3.9], [0.5, 1.6, 2.6], [0.6], [1.2, 2.12, 3.55]];
/** How close the picture is, and what stands in the middle of it, by ClassId. */
const NEAR = 1.4, EYE_X = [108, 104, 112, 100, 116, 108] as const;
/** 0 before `from`, 1 after `from + long`, soft at both ends. */
const over = (t: number, from: number, long: number) => { const k = clamp((t - from) / long, 0, 1); return k * k * (3 - 2 * k); };

export class Plays {
  readonly el = document.createElement('canvas');
  private readonly c = this.el.getContext('2d'); private cls = 0; private t = 0; private last = 0; private raf = 0;
  /** Stands still at the second that says most. */
  calm = false;
  constructor() { this.el.className = 'plays'; this.el.setAttribute('aria-hidden', 'true'); }
  show(cls: number) { this.cls = cls; this.t = 0; if (this.calm) this.draw(cls, TELLS[cls]!); }
  run(on: boolean) {
    cancelAnimationFrame(this.raf); this.last = 0; if (!on) return;
    const r = this.el.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1); this.el.width = Math.round((r.width || W) * k); this.el.height = Math.round((r.height || H) * k); // alloc-ok: the night stands still while this page is up
    if (this.calm) { this.draw(this.cls, TELLS[this.cls]!); return; }
    // While the bodies of the six come a picture can take long: the round goes on where it was, and jumps over nothing.
    const go = (now: number) => { this.t = (this.t + Math.min(0.05, this.last ? (now - this.last) / 1000 : 0)) % ROUND; this.last = now; this.draw(this.cls, this.t); this.raf = requestAnimationFrame(go); }; // alloc-ok: the night stands still while this page is up
    this.raf = requestAnimationFrame(go);
  }

  draw(cls: number, t: number) {
    const { c, el } = this; if (!c || !el.width) return;
    const [hx, hy] = HER[cls]!, list = DEAD[cls]!, lamp = DYE[cls]![2], fade = Math.min(over(t, 0, 0.35), 1 - over(t, ROUND - 0.45, 0.4)); // alloc-ok: the night stands still while this page is up
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#0b0807'; c.fillRect(0, 0, el.width, el.height);
    // Close enough to see what a hand does.
    const u = el.width / W * NEAR, v = el.height / H * NEAR; c.setTransform(u, 0, 0, v, el.width / 2 - EYE_X[cls]! * u, el.height / 2 - 72 * v);
    // Her light on the floor. The Mourner's grows with every blow, the Sin-Eater's goes red.
    const fed = cls === ClassId.Mourner ? this.count(list, t) / list.length : 0;
    this.light(hx, hy + 6, 92 + 46 * fed, cls === ClassId.Eater ? `rgba(200,90,110,${0.3 + 0.05 * this.count(list, t)})` : `rgba(255,170,90,${0.36 + 0.2 * fed})`); // alloc-ok: the night stands still while this page is up
    c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 1; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(-20, 48 + i * i * 3.4 + i * 3); c.lineTo(W + 20, 48 + i * i * 3.4 + i * 3); c.stroke(); } for (let i = -3; i < 9; i++) { c.beginPath(); c.moveTo(120 + (i - 3) * 26, 44); c.lineTo(120 + (i - 3) * 48, H); c.stroke(); }
    c.globalAlpha = fade;
    if (cls === ClassId.Sexton) this.grave(t); else if (cls === ClassId.Ringer) this.peal(hx, hy, t, lamp);
    // From the back to the front.
    for (let y = 40; y < H; y += 4) {
      list.forEach((d) => { const w = over(t, 0, d[4]), dy = d[1] + (d[3] - d[1]) * w; if (dy >= y && dy < y + 4) this.dead(d, t, cls); }); // alloc-ok: the night stands still while this page is up
      if (hy >= y && hy < y + 4) this.her(cls, hx, hy, t, lamp);
      if (cls === ClassId.Bidder) for (let i = 0; i < 2; i++) { const by = i ? 100 : 66; if (by >= y && by < y + 4) this.bearer(126 - i * 2, by, t, i); }
      if (cls === ClassId.Teller && y === 76) this.hive(104, 78, t);
    }
    if (cls === ClassId.Mourner) this.arcs(hx, hy, t, lamp, 34, false); else if (cls === ClassId.Eater) this.arcs(hx, hy, t, lamp, 30, true); else if (cls === ClassId.Teller) this.bees(list, t);
    if (cls === ClassId.Mourner || cls === ClassId.Eater) this.home(list, hx, hy, t, lamp);
    c.globalAlpha = 1;
  }
  private count(list: readonly Dead[], t: number) { let n = 0; for (const d of list) if (t > d[5] + 0.5) n++; return n; } // alloc-ok: the night stands still while this page is up
  private light(x: number, y: number, r: number, color: string) { const c = this.c!; c.save(); c.translate(x, y); c.scale(1, 0.62); const g = c.createRadialGradient(0, 0, 2, 0, 0, r); g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(-r, -r, 2 * r, 2 * r); c.restore(); }
  private shade(x: number, y: number, r: number) { const c = this.c!; c.fillStyle = 'rgba(0,0,0,.5)'; c.beginPath(); c.ellipse(x, y, r, r * 0.38, 0, 0, 7); c.fill(); }
  private glow(x: number, y: number, r: number, color: string, k = 1) { const c = this.c!, a = c.globalAlpha; c.globalCompositeOperation = 'lighter'; c.globalAlpha = a * k; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); c.globalAlpha = a; c.globalCompositeOperation = 'source-over'; }

  /** A candle of a person: a pale coat of wax with the flame on top. Finished, the flame goes out first and the rest sinks together. */
  private dead(d: Dead, t: number, cls: number) {
    const c = this.c!, w = over(t, 0, d[4]), down = over(t, d[5], 0.55), sunk = cls === ClassId.Sexton, a = c.globalAlpha, x = d[0] + (d[2] - d[0]) * w + (sunk ? 0 : down * 5), y = d[1] + (d[3] - d[1]) * w + (sunk ? down * 13 : 0), h = 25 * (sunk ? 1 : 1 - 0.78 * down), wide = 7 + (sunk ? 0 : 5 * down), step = w > 0 && w < 1 ? Math.sin(t * 9 + d[1]) : 0;
    if (sunk && down >= 1) return;
    if (!sunk) this.shade(x, y, 9 + 4 * down); else { c.save(); c.beginPath(); c.rect(-20, -20, W + 60, 106); c.clip(); }
    const g = c.createLinearGradient(x - wide, 0, x + wide, 0); g.addColorStop(0, '#d6bd92'); g.addColorStop(0.5, '#a88a62'); g.addColorStop(1, '#4c3a28'); c.fillStyle = g; c.globalAlpha = a * (1 - 0.6 * down * (sunk ? 0 : 1));
    c.beginPath(); c.moveTo(x - wide, y); c.quadraticCurveTo(x - wide * 0.7 + step, y - h * 0.7, x - 3.4, y - h * 0.8); c.arc(x + step * 0.6, y - h * 0.86, 4, Math.PI, 0); c.quadraticCurveTo(x + wide * 0.7 + step, y - h * 0.7, x + wide, y); c.closePath(); c.fill();
    c.globalAlpha = a;
    const lit = 1 - over(t, d[5], 0.12); if (lit > 0) { const f = y - h - 5 + Math.sin(t * 13 + d[0]) * 0.6; this.glow(x, f, 15, 'rgba(255,150,50,.75)', lit); c.fillStyle = '#ffe9a8'; c.beginPath(); c.ellipse(x + step * 0.6, f, 1.9 * lit, 4 * lit, 0, 0, 7); c.fill(); }
    // Smoke, where the flame was.
    const s = clamp((t - d[5]) / 1.3, 0, 1); if (s > 0 && s < 1) { c.strokeStyle = `rgba(200,190,180,${0.45 * (1 - s)})`; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x, y - 24 - s * 6); c.quadraticCurveTo(x + 5 * s, y - 32 - s * 10, x - 3 * s, y - 38 - s * 16); c.stroke(); } // alloc-ok: the night stands still while this page is up
    if (sunk) c.restore();
    // What a bell leaves in whoever it hit.
    if (cls === ClassId.Ringer && lit > 0) { const hum = d === DEAD[cls]![0] ? 1.2 : d === DEAD[cls]![1] || d === DEAD[cls]![2] ? 1.75 : 2.3; if (t > hum) for (let i = 0; i < 2; i++) { const k = ((t - hum) * 1.6 + i * 0.5) % 1; c.strokeStyle = `rgba(110,226,192,${0.8 * (1 - k)})`; c.lineWidth = 1.3; c.beginPath(); c.ellipse(x, y - 12, 7 + 8 * k, (7 + 8 * k) * 0.45, 0, 0, 7); c.stroke(); } } // alloc-ok: the night stands still while this page is up
    if (cls === ClassId.Teller && lit > 0 && d === DEAD[cls]![0]) { const k = over(t, 1.7, 0.4); for (let i = 0; i < 4; i++) { c.fillStyle = `rgba(190,190,180,${0.2 * k})`; c.beginPath(); c.arc(x + Math.sin(t * 2 + i * 1.7) * 7, y - 8 - i * 5, 6 + i, 0, 7); c.fill(); } } // alloc-ok: the night stands still while this page is up
  }
  /** Whoever goes in, with the lantern in the far hand and the tool of the trade in the near one. */
  private her(cls: number, x: number, y: number, t: number, lamp: string) {
    const c = this.c!, dye = DYE[cls]!, broad = cls === ClassId.Ringer || cls === ClassId.Sexton ? 13 : 11, tall = cls === ClassId.Bidder || cls === ClassId.Teller ? 37 : 34; let blow = 0;
    for (const b of BLOWS[cls]!) blow = Math.max(blow, t < b ? over(t, b - 0.28, 0.24) * -0.5 : 1 - over(t, b + 0.08, 0.35)); // alloc-ok: the night stands still while this page is up
    const lean = blow * 4, bob = Math.sin(t * 2.2) * 0.5;
    this.shade(x, y, 14);
    const g = c.createLinearGradient(x - broad, 0, x + broad, 0); g.addColorStop(0, '#120d0c'); g.addColorStop(0.55, dye[0]); g.addColorStop(1, dye[1]); c.fillStyle = g;
    c.beginPath(); c.moveTo(x - broad, y); c.quadraticCurveTo(x - broad * 0.6, y - tall * 0.62, x - 4 + lean, y - tall * 0.8 + bob); c.lineTo(x + 5 + lean, y - tall * 0.8 + bob); c.quadraticCurveTo(x + broad * 0.7 + lean * 0.5, y - tall * 0.55, x + broad, y); c.closePath(); c.fill();
    // Hood, helmet, two wide hats, a tall one and a flat one.
    c.beginPath(); c.arc(x + lean * 1.2, y - tall * 0.88 + bob, 5.4, 0, 7); c.fill();
    c.fillStyle = cls === ClassId.Ringer ? '#8f8470' : '#1a1512'; const hx = x + lean * 1.2, top = y - tall * 0.88 + bob - 3;
    if (cls === ClassId.Bidder) { c.fillRect(hx - 4, top - 11, 8, 11); c.fillRect(hx - 7.5, top - 1.4, 15, 2.2); } else if (cls === ClassId.Teller || cls === ClassId.Sexton) { c.beginPath(); c.ellipse(hx, top, cls === ClassId.Teller ? 11 : 9.5, 2.8, 0, 0, 7); c.fill(); c.beginPath(); c.arc(hx, top - 1, 4.6, Math.PI, 0); c.fill(); } else if (cls === ClassId.Ringer) { c.beginPath(); c.arc(hx, top + 2, 6, Math.PI, 0); c.fill(); } else if (cls === ClassId.Eater) { c.beginPath(); c.ellipse(hx + 1, top - 0.6, 7, 3.2, 0.1, 0, 7); c.fill(); }
    // The tool, which comes round with the blow.
    c.save(); c.translate(x + 7 + lean, y - tall * 0.5); c.rotate(0.35 + blow * 1.15); c.strokeStyle = '#7a5b3c'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 10); c.lineTo(0, -24); c.stroke(); c.fillStyle = '#b9a27a';
    if (cls === ClassId.Ringer) { c.beginPath(); c.moveTo(-6, -20); c.quadraticCurveTo(-4, -33, 0, -33); c.quadraticCurveTo(4, -33, 6, -20); c.closePath(); c.fill(); } else if (cls === ClassId.Sexton) c.fillRect(-4, -33, 8, 11); else if (cls === ClassId.Mourner) { c.beginPath(); c.moveTo(0, -25); c.quadraticCurveTo(13, -26, 15, -14); c.quadraticCurveTo(9, -21, 0, -21); c.fill(); } else if (cls === ClassId.Teller) { c.fillRect(-1, -29, 9, 3); c.fillRect(4, -26, 2, 5); }
    c.restore();
    this.glow(x - 9, y - 13, 20, 'rgba(255,190,100,.8)'); c.fillStyle = '#ffe6a6'; c.fillRect(x - 11, y - 16, 4, 6);
    if (cls === ClassId.Eater) { const n = this.count(DEAD[cls]!, t); if (n) this.glow(x, y - 18, 24 + n * 5, 'rgba(214,70,160,.55)', 0.35 + n * 0.13); for (let i = 0; i < n; i++) { c.fillStyle = lamp; c.beginPath(); c.arc(x + Math.cos(t * 2 + i * 1.26) * 17, y - 24 + Math.sin(t * 2 + i * 1.26) * 5, 1.9, 0, 7); c.fill(); } }
  }
  /** A blow is a crescent of light in front of her. With what she carries the Sin-Eater's grows. */
  private arcs(x: number, y: number, t: number, lamp: string, r: number, grows: boolean) {
    const c = this.c!; c.save(); c.translate(x + 4, y - 11); c.scale(1, 0.66); c.globalCompositeOperation = 'lighter';
    (grows ? BLOWS[ClassId.Eater]! : BLOWS[ClassId.Mourner]!).forEach((b, i) => { const k = (t - b) / 0.34; if (k < 0 || k > 1) return; const far = r + (grows ? i * i * 5 : 4), from = -1.15 + 1.5 * k, a = c.globalAlpha; c.strokeStyle = lamp; for (let j = 0; j < 3; j++) { c.globalAlpha = a * (1 - k) * (0.9 - j * 0.25); c.lineWidth = (7 - j * 2) * (grows ? 0.8 + i * 0.35 : 1); c.beginPath(); c.arc(0, 0, far - j * 5, from - 0.9, from + 0.75); c.stroke(); } c.globalAlpha = a; }); // alloc-ok: the night stands still while this page is up
    c.restore();
  }
  /** What the finished leave flies to her. */
  private home(list: readonly Dead[], x: number, y: number, t: number, color: string) { const c = this.c!; for (const d of list) { const k = over(t, d[5] + 0.12, 0.6); if (k <= 0 || k >= 1) continue; for (let i = 0; i < 4; i++) { const q = clamp(k - i * 0.07, 0, 1), px = d[2] + (x - 7 - d[2]) * q, py = d[3] - 18 + (y - 14 - d[3] + 18) * q - Math.sin(q * Math.PI) * 13; this.glow(px, py, 6 - i, color, 0.9 - i * 0.2); c.fillStyle = '#fff2cc'; if (!i) c.fillRect(px - 1, py - 1, 2, 2); } } } // alloc-ok: the night stands still while this page is up
  private ring(x: number, y: number, r: number, color: string, wide: number) { const c = this.c!; c.strokeStyle = color; c.lineWidth = wide; c.beginPath(); c.ellipse(x, y, r, r * 0.52, 0, 0, 7); c.stroke(); }
  private peal(x: number, y: number, t: number, lamp: string) { const c = this.c!, a = c.globalAlpha; for (let i = 0; i < 3; i++) { const k = (t - 2.95 - i * 0.12) / 0.75; if (k < 0 || k > 1) continue; c.globalAlpha = a * (1 - k); this.ring(x, y, 8 + 92 * k, lamp, 4 - i); } c.globalAlpha = a; }
  /** Dug at the first blow, and filled in at the last. */
  private grave(t: number) { const c = this.c!, open = over(t, 0.5, 0.4) * (1 - over(t, 3.95, 0.4)), a = c.globalAlpha; c.globalAlpha = a * Math.max(open, over(t, 0.5, 0.4) * 0.55); c.fillStyle = '#4a3622'; c.beginPath(); c.ellipse(128, 86, 27, 13, 0, 0, 7); c.fill(); c.globalAlpha = a * open; c.fillStyle = '#050302'; c.beginPath(); c.moveTo(110, 79); c.lineTo(146, 79); c.lineTo(150, 93); c.lineTo(106, 93); c.closePath(); c.fill(); c.globalAlpha = a; if (open > 0.1) this.glow(128, 86, 30, 'rgba(190,220,110,.35)', open); }
  /** One of the big quiet ones, who comes up when somebody knocks. */
  private bearer(x: number, y: number, t: number, i: number) {
    const c = this.c!, up = over(t, 0.75 + i * 0.18, 0.5), a = c.globalAlpha, hits = i ? 2.5 : 2.15, k = Math.max(1 - Math.abs(t - hits) / 0.3, 1 - Math.abs(t - hits - 1.1) / 0.3, 0); if (up <= 0) { if (t > 0.6) this.ring(84, 86, 46 * over(t, 0.6, 0.4), 'rgba(185,208,255,.5)', 1.6); return; }
    c.globalAlpha = a * up; this.shade(x, y, 17); const h = 38 * up, l = k * 9, g = c.createLinearGradient(x - 14, 0, x + 14, 0); g.addColorStop(0, '#2c3a52'); g.addColorStop(0.5, '#161d2a'); g.addColorStop(1, '#0a0d14'); c.fillStyle = g;
    c.beginPath(); c.moveTo(x - 14, y); c.quadraticCurveTo(x - 15 + l * 0.4, y - h * 0.7, x - 6 + l, y - h * 0.82); c.arc(x + l, y - h * 0.88, 6, Math.PI, 0); c.quadraticCurveTo(x + 15 + l * 1.3, y - h * 0.68, x + 14, y); c.closePath(); c.fill(); c.strokeStyle = 'rgba(160,190,255,.55)'; c.lineWidth = 1.1; c.stroke();
    if (k > 0.1) { c.strokeStyle = `rgba(185,208,255,${k})`; c.lineWidth = 3; c.beginPath(); c.arc(x + 8, y - 20, 17, -0.9, 0.8); c.stroke(); } c.globalAlpha = a; // alloc-ok: the night stands still while this page is up
  }
  private hive(x: number, y: number, t: number) { const c = this.c!, k = over(t, 0.5, 0.35), a = c.globalAlpha; if (k <= 0) return; c.globalAlpha = a * k; this.shade(x, y, 12); c.fillStyle = '#c69a4a'; for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(x, y - 3 - i * 4.6 * k, 10 - i * 1.9, 4, 0, 0, 7); c.fill(); c.fillStyle = i % 2 ? '#c69a4a' : '#9a7432'; } c.fillStyle = '#1a0f06'; c.beginPath(); c.arc(x + 2, y - 4, 2.1, 0, 7); c.fill(); c.globalAlpha = a; }
  /** Out of the hive to whoever is nearest being told, and on to the next. */
  private bees(list: readonly Dead[], t: number) {
    const c = this.c!; if (t < 0.9) return; let at = 0; while (at < list.length - 1 && t > list[at]![5]) at++;
    const d = list[at]!, w = over(t, 0, d[4]), from = at ? list[at - 1]! : null, k = over(t, at ? list[at - 1]![5] : 1.3, 0.45), x1 = d[0] + (d[2] - d[0]) * w, y1 = d[1] + (d[3] - d[1]) * w - 14, x0 = from ? from[2] + 20 : 104, y0 = from ? from[3] - 14 : 66, x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k;
    this.glow(x, y, 22, 'rgba(255,200,70,.4)'); c.fillStyle = '#ffd45e';
    for (let i = 0; i < 26; i++) { const a = t * (5 + (i % 5)) + i * 2.4, r = 4 + (i * 7) % 11; c.fillRect(x + Math.cos(a) * r - 0.9, y + Math.sin(a * 1.3) * r * 0.8 - 0.9, 1.9, 1.9); }
  }
}
