/**
 * The one real candle. Wax height is health, flame height is Flame.
 *
 * Everything expensive (shaded wax, melted rim, 24 frames of fire, the iron pan) is painted once
 * into sprites; a frame is five or six drawImage calls and nothing else. 
 */
import { clamp, saturate, smooth } from '../core/math.ts';
import { Metal, bar, blob, noise, relief } from './look/forge.ts';

const FRAMES = 24, FCOLS = 6, DROPS = 7, DROP_LIFE = 1.5;
const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
/** Smooth 1D noise, -1 to 1. */
function noise1(x: number, seed: number) {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return (hash(i + seed * 57.3) * (1 - u) + hash(i + 1 + seed * 57.3) * u) * 2 - 1;
}
/** Wax drips: where they run (across the candle, -1 to 1), how wide, where they end and how proud they stand. */
const DRIPS = [
  { x: -0.66, w: 0.15, end: 0.3, h: 0.5 }, { x: -0.28, w: 0.12, end: 0.62, h: 0.4 }, { x: 0.12, w: 0.17, end: 0.22, h: 0.55 },
  { x: 0.46, w: 0.11, end: 0.74, h: 0.4 }, { x: 0.76, w: 0.13, end: 0.44, h: 0.5 }, { x: -0.92, w: 0.1, end: 0.55, h: 0.4 }, { x: 0.97, w: 0.1, end: 0.12, h: 0.4 },
];

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return c;
}
type Paint = (x: number, y: number, out: Float32Array) => void;
/** Runs `paint` for every pixel. out: r, g, b, a in 0..1, not premultiplied. */
function pixels(w: number, h: number, paint: Paint) {
  const c = canvas(w, h), g = c.getContext('2d')!, img = g.createImageData(c.width, c.height), d = img.data, out = new Float32Array(4);
  for (let y = 0, i = 0; y < c.height; y++) for (let x = 0; x < c.width; x++, i += 4) {
    out.fill(0);
    paint(x + 0.5, y + 0.5, out);
    d[i] = out[0]! * 255; d[i + 1] = out[1]! * 255; d[i + 2] = out[2]! * 255; d[i + 3] = out[3]! * 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

const f0 = (flame: number) => flame > 0.002, W2 = (w: number) => w / 2;
export interface CandleLook {
  /** Design pixels. */
  width: number; wax: number; flame: number; pan: boolean;
  /** Pins stuck in the wax at each quarter, as on a candle clock. */
  pins: boolean;
}

export class Candle {
  readonly el: HTMLCanvasElement;
  private readonly look: CandleLook;
  private readonly g: CanvasRenderingContext2D;
  private k = 0;
  private body!: HTMLCanvasElement; private glow!: HTMLCanvasElement; private rim!: HTMLCanvasElement;
  private fire!: HTMLCanvasElement; private halo!: HTMLCanvasElement; private pan: HTMLCanvasElement | null = null;
  private fw = 0; private fh = 0;
  private t = 0;
  /** Shown values: they follow the real ones. */
  private wax = 1; private soft = 1; private flame = 0.6; private kick = 0;
  private first = true;
  /** Runs of hot wax: seconds since each set out (above DROP_LIFE: none), which side, how fast. */
  private readonly drops = new Float32Array(DROPS * 3).fill(9); private nextDrop = 0; private idle = 2;
  /** Size in design pixels. */
  readonly w: number; readonly h: number;
  private readonly base: number;

  constructor(look: CandleLook) {
    this.look = look;
    this.el = document.createElement('canvas');
    this.g = this.el.getContext('2d')!;
    this.w = Math.max(look.width * (look.pan ? 3.25 : 1.9), look.flame * 1.7 * 1.22);
    this.base = look.pan ? 30 : 4;
    this.h = look.wax + look.flame * 1.3 + this.base + 6;
    this.el.style.width = `calc(var(--hu) * ${this.w / 10})`; this.el.style.height = `calc(var(--hu) * ${this.h / 10})`;
    this.el.setAttribute('aria-hidden', 'true');
  }

  /** Paints the sprites for one size. `px` is device pixels per design pixel. Takes a few tens of milliseconds. */
  build(px: number) {
    const k = clamp(px, 0.7, 4);
    if (Math.abs(k - this.k) < 0.02) return;
    this.k = k;
    const { width: W, wax: H, flame: F } = this.look;
    this.el.width = Math.round(this.w * k); this.el.height = Math.round(this.h * k);
    const bw = W * 1.3 * k, bh = H * k, half = (W / 2) * k;

    // The column. A cylinder with runs of old wax down it, lit a little from one side.
    this.body = pixels(bw, bh, (x, y, o) => {
      const v = y / bh, wob = noise1(v * 9, 1) * 0.02 + noise1(v * 26, 2) * 0.008 + 0.05 * smooth(0.8, 1, v);
      const u = (x - bw / 2) / half; let ridge = 0, slope = 0, under = 0, reach = 1 + wob;
      for (const d of DRIPS) {
        // A run of wax: thin on the way down, a fat round drop where it stopped.
        const cx = d.x + noise1(v * 4, d.x * 9 + 20) * 0.03, end = 1 - d.end, drop = d.w * 1.5 * half, below = (v - end) * bh;
        if (below >= drop) continue;
        const fat = smooth(end - (drop * 3) / bh, end - drop * 0.2 / bh, v), wide = d.w * (0.8 + 0.7 * fat) * (below > 0 ? Math.sqrt(1 - (below / drop) ** 2) : 1);
        const t = (u - cx) / Math.max(0.01, wide), tall = d.h * (0.55 + 0.75 * fat) * (0.35 + 0.65 * smooth(0, 0.1, v));
        if (Math.abs(t) < 1) { const s = 1 - t * t; ridge += s * s * tall; slope -= 2.4 * t * s * tall; }
        if (below > 0 && Math.abs(t) < 1.15) under = Math.max(under, 0.3 * (below / drop));
        if (Math.abs(cx) > 0.6 && Math.sign(cx) === Math.sign(u)) reach = Math.max(reach, Math.abs(cx) + wide * 0.8);
      }
      const edge = (reach - Math.abs(u)) * half;
      if (edge < -0.5) return;
      const nx = clamp(u / reach + slope * 0.42, -1, 1), nz = Math.sqrt(Math.max(0, 1 - nx * nx));
      const side = Math.max(0, -0.62 * nx + 0.78 * nz), back = Math.pow(1 - nz, 3);
      const grain = noise1(x / k * 0.7 + y / k * 0.11, 5) * 0.02 + noise1(y / k * 0.35, 8) * 0.025;
      const l = 0.2 + side * 0.62 + ridge * 0.1 - under * 0.12 + grain - 0.16 * smooth(0.75, 1, v);
      o[0] = l * 0.93 + back * 0.05; o[1] = l * 0.83 + back * 0.06; o[2] = l * 0.63 + back * 0.09;
      // The foot is round, as seen from above.
      const sole = bh - 1 - (1 - Math.sqrt(Math.max(0, 1 - Math.min(1, u * u)))) * W * 0.15 * k;
      o[3] = saturate(edge + 0.5) * saturate(sole - y);
    });
    if (this.look.pins) {
      const g = this.body.getContext('2d')!;
      for (let q = 1; q < 4; q++) {
        const y = bh * (1 - q / 4), x0 = bw / 2 - half * 1.18, x1 = bw / 2 - half * 0.42;
        g.fillStyle = 'rgba(40,24,8,.55)'; g.fillRect(x0 + half * 0.2, y + 1.6 * k, x1 - x0 - half * 0.2, 1.6 * k);
        g.fillStyle = '#171412'; g.fillRect(x0, y - 1.3 * k, x1 - x0, 2.6 * k);
        g.fillStyle = '#6d6459'; g.fillRect(x0, y - 1.3 * k, x1 - x0, 0.9 * k);
        g.fillStyle = '#171412'; g.beginPath(); g.arc(x0, y, 3.1 * k, 0, 7); g.fill();
        g.fillStyle = '#8c8172'; g.beginPath(); g.arc(x0 - 0.7 * k, y - 0.8 * k, 1.2 * k, 0, 7); g.fill();
      }
    }

    // Light sinking into the wax from above, laid over the body wherever the top is now.
    const gh = Math.min(H * 0.8, 96) * k;
    this.glow = pixels(bw, gh, (x, y, o) => {
      const u = Math.abs((x - bw / 2) / half), v = y / gh, d = Math.exp(-v * 3.1) * (1 - smooth(0.7, 1, v)) * (1 - 0.35 * u * u);
      o[0] = 1; o[1] = 0.6 + 0.24 * d; o[2] = 0.22 + 0.36 * d * d; o[3] = saturate(d * 0.92);
    });
    // The melted top: a raised lip and a bright pool.
    const rh = W * 0.3 * k;
    this.rim = pixels(bw, rh, (x, y, o) => {
      const u = (x - bw / 2) / (half * 1.045), v = (y - rh / 2) / (rh / 2), lip = 1 + noise1(u * 3 + 4, 3) * 0.06, r = Math.sqrt(u * u + v * v) / lip;
      const a = saturate((1 - r) * half * 0.42 + 0.5);
      if (a <= 0) return;
      const pool = 1 - smooth(0.66, 0.8, r), wet = pool * (0.72 + 0.28 * smooth(0.7, 0, r)), shine = smooth(0.12, 0, Math.hypot(u + 0.34, (v + 0.2) * 1.6)) * pool;
      const l = pool > 0.5 ? wet : 0.86 + 0.14 * -v;
      o[0] = l; o[1] = l * (0.9 - pool * 0.18) + shine * 0.3; o[2] = l * (0.72 - pool * 0.32) + shine * 0.5; o[3] = a;
    });

    // Fire. Colour goes by how deep inside the flame a point is and how high up.
    const fw = (this.fw = Math.round(F * 0.62 * k)), fh = (this.fh = Math.round(F * 1.06 * k));
    const px4 = new Float32Array(4);
    this.fire = canvas(fw * FCOLS, fh * Math.ceil(FRAMES / FCOLS));
    const fg = this.fire.getContext('2d')!;
    for (let f = 0; f < FRAMES; f++) {
      const a = (f / FRAMES) * Math.PI * 2, cx = Math.cos(a) * 1.3, sx = Math.sin(a) * 1.3;
      const img = fg.createImageData(fw, fh), d = img.data;
      const tall = 0.9 + 0.055 * noise1(cx + 7, 11) + 0.04 * noise1(sx * 2 + 3, 12);
      for (let y = 0, i = 0; y < fh; y++) {
        const v = 1 - (y + 0.5) / fh, h = v / tall;
        const sway = (noise1(cx + v * 2.1 + 10, 21) * 0.1 + noise1(sx * 1.7 + v * 4.6 + 30, 22) * 0.05) * h * h;
        // Narrow foot, fullest a quarter of the way up, long drawn tip.
        const body = h >= 1 || h <= 0 ? 0 : Math.pow(h + 0.015, 0.42) * Math.pow(1 - h, 0.92) * 0.6;
        for (let x = 0; x < fw; x++, i += 4) {
          const u = (x + 0.5) / fw - 0.5 - sway, r = body > 0.001 ? Math.abs(u) / body : 9;
          px4[0] = px4[1] = px4[2] = px4[3] = 0;
          if (r < 1.25) {
            const inside = saturate((1 - r) * body * fw * 0.33 + 0.1), core = smooth(0.95, 0.1, r) * smooth(0.03, 0.3, h);
            const blue = smooth(0.2, 0, h), tip = smooth(0.55, 1, h);
            // A dark cone just above the wick, where nothing burns yet.
            const wick = smooth(0.22, 0.05, h) * smooth(0.6, 0.1, r);
            px4[0] = 1 - 0.72 * blue; px4[1] = 0.42 + 0.46 * core - 0.14 * tip - 0.06 * blue; px4[2] = 0.08 + 0.52 * core * core - 0.08 * tip + 0.72 * blue;
            px4[3] = inside * (0.74 + 0.26 * core) * (1 - 0.5 * wick) * (1 - 0.35 * blue) * (1 - 0.3 * tip);
          }
          d[i] = saturate(px4[0]) * 255; d[i + 1] = saturate(px4[1]) * 255; d[i + 2] = saturate(px4[2]) * 255; d[i + 3] = saturate(px4[3]) * 255;
        }
      }
      fg.putImageData(img, (f % FCOLS) * fw, Math.floor(f / FCOLS) * fh);
    }
    const hs = Math.round(F * 1.7 * k);
    this.halo = pixels(hs, hs, (x, y, o) => {
      const r = Math.hypot(x / hs - 0.5, y / hs - 0.5) * 2, a = Math.pow(saturate(1 - r), 2.6);
      o[0] = 1; o[1] = 0.52; o[2] = 0.16; o[3] = a * 0.5;
    });

    if (this.look.pan) {
      // A dish on a stem, two curls and a ring of thorns, all wrought; wax of other evenings lying in it.
      const PW = this.w, PH = 46, cx = PW / 2, rx = W * 1.12, ry = 9.5, cy = 15;
      this.pan = relief(PW, PH, k, (x, y, o) => {
        const dx = x - cx, dy = y - cy, q = Math.hypot(dx / rx, dy / ry), ax = Math.abs(dx); let t = 0, m: number = Metal.Iron;
        if (dy > 0) { const bowl = Math.hypot(dx / (rx * 0.97), dy / 21); if (bowl < 1) t = Math.sqrt(1 - bowl * bowl) * 15 + 1; }
        if (ax < 9 && dy > 12) t = Math.max(t, 12 + bar(ax, 0, 9, 5));
        const curl = Math.hypot(ax - rx - 5, dy - 13), c = bar(curl, 11, 2.8, 3.4); if (c > 0 && !(ax < rx && dy < 6)) t = Math.max(t, 5 + c);
        const tipB = blob(ax - rx - 1, dy - 7, 4, 3); if (tipB > 0) { t = 7 + tipB; m = Metal.Brass; }
        if (q < 1.06) { t = 16 + bar(q, 0.98, 0.08, 3); m = Metal.Iron; if (q < 0.9) { const pool = 0.82 + 0.1 * noise(x * 0.09, y * 0.3); t = q < pool ? 14 + 2.6 * Math.sqrt(1 - (q / pool) ** 2) : 11; m = q < pool ? Metal.Wax : Metal.Iron; } }
        // Wax that found its way over the rim.
        for (let i = 0; i < 5; i++) { const fx = (i - 2) * rx * 0.36 + 5 * Math.sin(i * 7), top = Math.sqrt(Math.max(0, 1 - (fx / rx) ** 2)) * ry, len = [13, 7, 19, 9, 15][i]!, yy = dy - top - len, xx = Math.abs(dx - fx) / (2.4 + (i % 2) + 1.2 * smooth(-6, 0, yy)); if (dy < top - 2) continue; const z = yy > 0 ? Math.hypot(xx, yy / 4) : xx; if (z < 1) { t = Math.max(t, 18) + Math.sqrt(1 - z * z) * 3; m = Metal.Wax; } }
        o[0] = t; o[1] = m; o[2] = t > 0 ? 1 : 0;
      }, { warm: 0.35, beaten: 0.5 });
      const g = this.pan.getContext('2d')!; g.globalCompositeOperation = 'destination-over'; g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.ellipse(cx * k, (cy + 24) * k, rx * 1.1 * k, 9 * k, 0, 0, 7); g.fill();
      // Candlelight on the near rim.
      g.globalCompositeOperation = 'source-atop'; const l = g.createRadialGradient(cx * k, cy * k, 0, cx * k, cy * k, rx * 1.2 * k); l.addColorStop(0, 'rgba(255,160,70,.5)'); l.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = l; g.fillRect(0, 0, PW * k, 26 * k);
    } else this.pan = null;
    this.first = true;
  }

  /** hp and flame are shares, 0 to 1. `hurt` 0..1 makes the flame duck once. */
  draw(dt: number, hp: number, flame: number, hurt = 0) {
    if (this.k === 0) return;
    const k = this.k, g = this.g, { wax: H, flame: F } = this.look;
    if (this.first) { this.wax = this.soft = hp; this.flame = flame; this.first = false; }
    this.t += dt;
    this.wax += (hp - this.wax) * Math.min(1, dt * 16);
    // What was just lost stays a moment as soft wax, then sinks.
    this.soft = this.soft > this.wax ? Math.max(this.wax, this.soft - dt * (0.12 + (this.soft - this.wax) * 2.2)) : this.wax;
    this.flame += (flame - this.flame) * Math.min(1, dt * 11);
    this.kick = Math.max(this.kick - dt * 3.2, hurt);

    // Lost health runs down the side; an unhurt candle lets a drop go now and then.
    if ((hurt > 0 || (this.idle -= dt) < 0) && f0(flame) && this.look.pan) { this.idle = 5 + 4 * hash(this.t); for (let n = hurt > 0 ? 1 + Math.round(hurt * 2.4) : 1; n > 0; n--) { const j = this.nextDrop * 3; this.nextDrop = (this.nextDrop + 1) % DROPS; this.drops[j] = -0.09 * n; this.drops[j + 1] = hash(this.nextDrop * 7.3 + Math.floor(this.t * 5)) * 1.7 - 0.85; this.drops[j + 2] = 0.8 + hash(this.t + n * 5) * 0.6; } }
    const cw = this.el.width, ch = this.el.height, cx = cw / 2, foot = ch - this.base * k;
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    g.clearRect(0, 0, cw, ch);
    const bw = this.body.width, bh = this.body.height, x0 = Math.round(cx - bw / 2);
    const top = Math.round(foot - Math.max(0.02, this.wax) * H * k), softTop = Math.round(foot - this.soft * H * k), rh = this.rim.height;
    if (softTop < top - 1) {
      g.globalAlpha = 0.42; const sh = top - softTop;
      g.drawImage(this.body, 0, bh - (foot - softTop), bw, sh, x0, softTop, bw, sh);
    }
    g.globalAlpha = 1;
    const vis = foot - top;
    g.drawImage(this.body, 0, bh - vis, bw, vis, x0, top, bw, vis);
    const f = clamp(this.flame, 0, 1.15), lit = f <= 0.002 ? 0 : 1;
    // A small flame is a nervous one.
    const nerve = 0.03 + 0.13 * smooth(0.3, 0.04, f), flick = 1 + nerve * noise1(this.t * 9, 41) + nerve * 0.6 * noise1(this.t * 23, 42);
    const size = lit * (0.13 + 0.87 * f) * flick * (1 - 0.35 * this.kick);
    g.globalCompositeOperation = 'source-atop'; g.globalAlpha = saturate(0.18 + 0.95 * size);
    g.drawImage(this.glow, x0, top);
    g.globalCompositeOperation = 'destination-over'; g.globalAlpha = 1;
    if (this.pan) g.drawImage(this.pan, 0, Math.round(foot - 14 * k));
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = lit ? 1 : 0.6;
    g.drawImage(this.rim, x0, Math.round(top - rh * 0.5));
    for (let j = 0; j < DROPS * 3; j += 3) {
      let a = this.drops[j]!; if (a > DROP_LIFE) continue; a = this.drops[j] = a + dt; if (a < 0) continue;
      const u = this.drops[j + 1]!, e = saturate((a / DROP_LIFE) * this.drops[j + 2]!), y = top + e * e * (foot - top - 2 * k), x = cx + u * (W2(this.look.width) - 2) * k, len = (3 + 9 * e * (1 - e) * 2.2) * k, fade = saturate((DROP_LIFE - a) * 4);
      g.globalAlpha = 0.95 * fade; g.fillStyle = '#ffdf9e'; g.beginPath(); g.ellipse(x, y, 2.5 * k, len, 0, 0, 7); g.fill();
      g.globalAlpha = 0.9 * fade; g.fillStyle = '#fff8e2'; g.beginPath(); g.ellipse(x - 0.8 * k, y + len * 0.5, 0.9 * k, 1.7 * k, 0, 0, 7); g.fill();
    }
    // The wick, bent the way wicks bend.
    g.globalAlpha = 1; g.strokeStyle = '#17100a'; g.lineWidth = 2.6 * k; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx, top + 1 * k); g.quadraticCurveTo(cx - 0.4 * k, top - 5 * k, cx + 1.8 * k, top - 9 * k); g.stroke();
    if (lit) {
      const hs = this.halo.width * (0.45 + 0.75 * size), hy = top - 8 * k - size * F * 0.42 * k;
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = saturate(0.35 + 0.65 * size);
      g.drawImage(this.halo, cx - hs / 2, hy - hs / 2, hs, hs);
      const n = Math.floor(this.t * 15) % FRAMES, dh = size * F * k * 1.06, dw = this.fw * (0.5 + 0.5 * size), y = top - 3.5 * k - dh;
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
      g.drawImage(this.fire, (n % FCOLS) * this.fw, Math.floor(n / FCOLS) * this.fh, this.fw, this.fh, cx + 1.2 * k - dw / 2, y, dw, dh);
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.5;
      g.drawImage(this.fire, (n % FCOLS) * this.fw, Math.floor(n / FCOLS) * this.fh, this.fw, this.fh, cx + 1.2 * k - dw / 2, y, dw, dh);
    } else {
      g.fillStyle = '#ff6a28'; g.globalAlpha = 0.5 + 0.4 * noise1(this.t * 3, 43); g.beginPath(); g.arc(cx + 1.8 * k, top - 9 * k, 1.6 * k, 0, 7); g.fill();
    }
  }
}
