/** Every picture of iron, brass, wax and stone by its name. Painted by a worker (smithy.ts), so nothing here touches the page. */
import { saturate, smooth } from '../../core/math.ts';
import { Metal, bar, blob, box, cutBox, disc, drips, lancet, noise, pen, relief, sheet, type Shape, type Sheet } from './forge.ts';
import { BOSS_PINS, CUPS, RING, ROUND } from './sizes.ts';

/** Iron round a page: a heavy outer bar, a thin inner one, straps at the corners held by rivets. 160 square, cut at 48. */
const pageFrame: Shape = (x, y, o) => {
  const cx = x - 80, cy = y - 80, d = cutBox(cx, cy, 79, 79, 9), ax = 80 - Math.abs(cx), ay = 80 - Math.abs(cy);
  if (d < -0.5) return;
  const corner = Math.max(ax, ay) < 40 ? 1 : 0;
  let t = Math.max(bar(d, 6, 5.6, 4.4), bar(d, 15, 1.7, 1.5));
  // Corners: a forged leaf folded round the bar, held by one big nail.
  if (corner) {
    const far = Math.max(ax, ay), near = Math.min(ax, ay), leaf = 13 * Math.pow(Math.max(0, 1 - far / 40), 0.62) + 3; 
    if (near < leaf && far < 39) t = Math.max(t, 3.6 + Math.min(1.4, (leaf - near) * 0.7) + bar(near, leaf * 0.5, 1.6, 0.9));
    t = Math.max(t, 5 + blob(ax - 11.5, ay - 11.5, 5.4, 4) - (Math.hypot(ax - 11.5, ay - 11.5) < 5.4 ? 0 : 9));
  }
  o[0] = t; o[1] = Metal.Iron; o[2] = d < 0 ? 0 : t > 0.05 || d < 12 ? Math.min(1, d + 0.5) : 0;
};
/** One square for one thing, 80 square, cut at 20. kind: 0 plain iron, 1 kept: brass with a stud on each side, 2 cherished: brass drowned in wax. */
const cell = (kind: number): Shape => (x, y, o) => {
  const cx = x - 40, cy = y - 40, d = cutBox(cx, cy, 39.5, 39.5, kind ? 10 : 5); if (d < -0.5) return;
  const edge = kind ? 6.2 : 5; let t = bar(d, edge / 2, edge / 2, kind ? 3 : 2.4), m: number = kind ? Metal.Brass : Metal.Iron;
  if (kind) { const s = Math.min(Math.hypot(Math.abs(cx) - 36, cy), Math.hypot(cx, Math.abs(cy) - 36)); if (s < 5) t = Math.max(t, Math.sqrt(1 - (s / 5) ** 2) * 4.6); const q = Math.hypot(Math.abs(cx) - 31, Math.abs(cy) - 31); if (q < 5.4) t = Math.max(t, Math.sqrt(1 - (q / 5.4) ** 2) * 4.2); }
  if (kind === 2) { const run = drips(x, y - 1, 80, 26, 7); if (run > 0) { t = run + 2.6; m = Metal.Wax; } }
  o[0] = t; o[1] = m; o[2] = t > 0.05 ? Math.min(1, d + 0.5) : 0;
};
/** A button, 120 by 48, cut at 18. wax: a poured tablet; otherwise an iron plate. */
const plate = (wax: boolean): Shape => (x, y, o) => {
  const cx = x - 60, cy = y - 24, d = wax ? box(cx, cy, 59, 23, 9) + 0.9 * noise(x * 0.13, y * 0.13) : cutBox(cx, cy, 59, 23, 8); if (d < -0.5) return;
  const t = wax ? 4.2 * smooth(0, 8, d) - 1.1 * smooth(6, 10, d) : Math.max(bar(d, 3, 3, 2.8), 0.7 * smooth(6, 8, d));
  o[0] = t; o[1] = wax ? Metal.Wax : Metal.Iron; o[2] = Math.min(1, d + 0.5);
};
const keycap: Shape = (x, y, o) => { const d = box(x - 24, y - 24, 23, 23, 7); if (d < -0.5) return; o[0] = 4 * smooth(0, 7, d) - 0.8 * smooth(9, 16, d); o[1] = Metal.Iron; o[2] = Math.min(1, d + 0.5); };
/** A wax seal with a sunk middle, 64 square. */
const seal: Shape = (x, y, o) => { const dx = x - 32, dy = y - 32, a = Math.atan2(dy, dx), r = Math.hypot(dx, dy) - 2.2 * noise(a * 1.6, 4) - 1.4 * Math.sin(a * 3 + 1), d = 28 - r; if (d < -0.5) return; o[0] = 4 + 3.4 * smooth(0, 5, d) - 3 * smooth(6.5, 9, d) + bar(d, 11.5, 1, 0.8); o[1] = Metal.Wax; o[2] = Math.min(1, d + 0.5); };
/** Pennies, as they were left: a heap seen from above. 84 by 60. */
const HEAP = [[24, 44, 13], [58, 45, 13], [41, 46, 14], [31, 34, 13], [53, 33, 13], [42, 23, 13.5]] as const;
const heap: Shape = (x, y, o) => { for (let i = 0; i < HEAP.length; i++) { const [cx, cy, r] = HEAP[i]!, dx = x - cx, dy = (y - cy) * 1.45, q = r - Math.hypot(dx, dy), side = r - Math.hypot(dx, (y - cy - 4) * 1.45); if (q > 0) { o[0] = 4 + i * 1.2 + bar(q, 1.8, 1.8, 2) - 1.2 * smooth(2.5, 4, q) + 1.6 * smooth(5.4, 7, q); o[1] = Metal.Brass; o[2] = 1; } else if (side > 0) { o[0] = 2 + side * 0.4; o[1] = Metal.Brass; o[2] = 1; } } };
/** Dark blue-grey stone, 256 square, repeats. */
function slab() {
  const n = 256, c = sheet(n, n), g = pen(c), img = g.createImageData(n, n), d = img.data;
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) {
    const s = noise(x / 32, y / 32, 8) * 0.34 + noise(x / 8, y / 16, 32) * 0.16 + noise(x / 2, y / 2, 128) * 0.16;
    const l = 0.082 + s * 0.03; d[i] = l * 235; d[i + 1] = l * 246; d[i + 2] = l * 272; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0); return c;
}

// ------------------------------------------------------------------ the ironwork, painted once for each size
const BEAM_W = 1000, BEAM_H = 100;
/** Middles of the skills, from the middle of the beam. */
const STANDS = [126.5, 213.5, 300.5, 387.5] as const;
/** The beam everything stands on: a forged rail with a moulded lip, a groove for the thread of wax, a plate in the middle for her level and her pennies, and a curl at each end. Clean where the keys are. */
function paintBeam(k: number) {
  return relief(BEAM_W, BEAM_H, k, (x, y, o) => {
    if (y < 34) return;
    const cx = x - BEAM_W / 2, ax = Math.abs(cx); let t = 0, m: number = Metal.Iron, a = 0;
    if (ax < 456 && y > 46 && y < 94) { a = 1; t = 2 + bar(y, 50, 4.2, 4) + bar(y, 90, 4, 4) + 0.8 * smooth(53, 57, y); }
    // The curl: a bar wound round itself, getting thinner.
    const sx = ax - 459, sy = y - 69, r = Math.hypot(sx, sy);
    if (r < 28 && ax > 436) { const w = Math.atan2(sy, sx) / 6.2832 + 0.25, turnAt = Math.ceil((26 - r) / 9.5 + w - 1), R = 23.5 - (turnAt - w) * 9.5, q = bar(r, R, 3.9, 4.4); if (q > 0 && R > 3) { t = Math.max(t, 1.5 + q); a = 1; } if (r < 5) { t = 4 + blob(sx, sy, 5, 3); a = 1; m = Metal.Brass; } if (a === 1 && ax > 456 && q === 0 && r >= 5) a = 0; }
    // A strap with two nails between one key and the next, and a dark bed under each key.
    for (let i = 0; i < 4; i++) { const s = STANDS[i]! + 43.5, q = Math.abs(ax - s); if (q < 6 && y > 45 && y < 95) { t = Math.max(t, 6.2 + bar(q, 0, 6, 1.4)); const n = Math.max(blob(ax - s, y - 59, 3, 2.2), blob(ax - s, y - 71, 3, 2.2)); if (n > 0) t = 8 + n; } const bed = cutBox(ax - STANDS[i]!, y - 65, 35, 11.5, 4); if (bed > 0) t -= 1.7 * smooth(0, 2.4, bed); }
    const d = cutBox(cx, y - 66, 89, 30, 12);
    if (d > -0.5) { const e = Math.min(1, d + 0.5); if (d > 0) { t = 5 + bar(d, 3.6, 3.6, 3.6) + bar(d, 9, 1.2, 1.1) - 1.8 * smooth(9.5, 14, d); m = d < 7.4 ? Metal.Brass : Metal.Iron; a = Math.max(a, e); } }
    // The groove, straight through everything.
    if (ax < 446 && y > 79 && y < 89) t -= 3.4 * Math.sqrt(1 - ((y - 84) / 5) ** 2);
    // Tonight's wax: where the candle stands, and one old run at each end. Never over a key.
    if (ax < 80 || (ax > 432 && ax < 470)) { const w = drips(x, y - (ax < 88 ? 35 : 45), BEAM_W, ax < 88 ? 9 : 20, 3); if (w > 0.4) { t = Math.max(t, 5.5) + w; m = Metal.Wax; a = 1; } }
    o[0] = t; o[1] = m; o[2] = a;
  }, { warm: 0.6, beaten: 0.75 });
}
const ARM_W = 940, ARM_H = 124;
/**
 * The two arms of the candle holder: out of the dish, up and over the skills, each a long trough with a thorn at its end.
 * Her health lies in the left one, her Flame in the right. The trough is open from 72 to 430 either way, 27 deep, middle at y = 24.
 */
function paintArms(k: number) {
  return relief(ARM_W, ARM_H, k, (x, y, o) => {
    const cx = x - ARM_W / 2, ax = Math.abs(cx), cy = y - 24; let t = 0, m: number = Metal.Iron, a = 0;
    if (y < 50 && ax > 48) {
      const hole = cutBox(ax - 251, cy, 179, 13.5, 4);
      if (hole <= 0.5 && hole > -8) { t = bar(-hole, 4, 4, 5); a = Math.min(1, Math.max(0, 8 + hole)); m = Metal.Iron; if (hole > -1.6) { t = 2.2 + bar(-hole, 0.5, 1.6, 1.8); m = Metal.Brass; a = 1; } }
      // Bands round it at the quarters, as on a candle clock.
      if (hole <= 0) for (let q = 1; q < 4; q++) { const b = cutBox(ax - 72 - q * 89.5, Math.abs(cy) - 18, 5, 4.6, 2); if (b > 0) { t = 5.5 + 2.4 * smooth(0, 2.4, b); m = Metal.Brass; a = 1; } }
      // The far end: a boss, a nail and a thorn.
      const e = cutBox(ax - 438, cy, 11, 20, 6); if (e > 0) { t = 4 + bar(e, 3, 3, 3) + 2 * smooth(5, 9, e); m = Metal.Iron; a = 1; const n = blob(ax - 438, cy, 4.6, 4); if (n > 0) { t = 8 + n; m = Metal.Brass; } }
      const thorn = ax > 446 ? 7 * (1 - (ax - 446) / 20) - Math.abs(cy) : -1; if (thorn > 0) { t = Math.max(t, 2 + thorn); a = 1; }
      // The near end: a shield the arm is bolted to.
      const s = cutBox(ax - 61, cy, 12, 22, 7); if (s > 0) { t = 5 + bar(s, 3.2, 3.2, 3.2) + 1.6 * smooth(6, 9, s); m = s < 6.6 ? Metal.Brass : Metal.Iron; a = 1; const n = blob(ax - 61, cy, 4, 4); if (n > 0) { t = 9 + n; m = Metal.Brass; } }
    }
    // The arm: up from the dish in one swing.
    if (y > 38 && ax < 74) { const u = saturate((y - 38) / 72), f = 60 - 34 * u * u * (3 - 2 * u), slope = (34 * 6 * u * (1 - u)) / 72, q = bar(Math.abs(ax - f) / Math.sqrt(1 + slope * slope), 0, 5.4 - 1.2 * u, 5); if (q > 0 && y < 112) { t = Math.max(t, 1.5 + q); a = 1; if (t < 7) m = Metal.Iron; } const knot = blob(ax - 43, y - 74, 7.5, 6); if (knot > 0) { t = 5 + knot; m = Metal.Brass; a = 1; } }
    // Wax over the lip, thickest by the candle, and short: the skills hang below.
    if (ax < 440 && ax > 50 && y > 40) { const w = drips(x, y - 41, ARM_W, ax < 150 ? 15 : 6, 12); if (w > 0.6) { t = Math.max(t, 5) + w; m = Metal.Wax; a = 1; } }
    o[0] = t; o[1] = m; o[2] = a;
  }, { warm: 0.6, beaten: 0.6 });
}
const NW = 78, NH = 96;
function paintNiche(k: number) {
  return relief(NW, NH, k, (x, y, o) => {
    const cx = x - NW / 2, d = lancet(cx, y - 1, NW / 2 - 1, NH - 2, 44); if (d < -0.5) return;
    let t = Math.max(bar(d, 4, 4, 4.4), bar(d, 9.6, 1.5, 1.4)), m: number = d > 8 ? Metal.Brass : Metal.Iron;
    // A nail at the head and one at each shoulder; a foot on both sides.
    const n = Math.max(blob(cx, y - 8, 4.4, 3), blob(Math.abs(cx) - 33.4, y - 46, 3.2, 2.4)); if (n > 0) { t = 4 + n; m = Metal.Brass; }
    if (y > NH - 9) { t = Math.max(t, 3 + bar(NH - y, 4.5, 4.5, 3)); m = Metal.Iron; }
    o[0] = t; o[1] = m; o[2] = t > 0.05 ? Math.min(1, d + 0.5) : 0;
  }, { warm: 0.75, beaten: 0.6 });
}
/** The flask: a window of glass, an iron cradle, a cork; and the shape its oil may fill. */
function flask(k: number, oil: boolean) {
  const neck = (x: number, y: number) => Math.min(8.5 - Math.abs(x), y - 13, 40 - y), belly = (x: number, y: number) => disc(x, y - 60, 28), inside = (x: number, y: number) => Math.max(neck(x, y), belly(x, y));
  if (oil) return relief(NW, NH, Math.min(1, k), (x, y, o) => { o[2] = saturate(inside(x - NW / 2, y) + 0.5); });
  const front = relief(NW, NH, k, (x, y, o) => {
    const cx = x - NW / 2; let t = 0, m: number = Metal.Iron;
    const cork = box(cx, y - 11, 6.5, 8, 2.5); if (cork > 0) { t = 3 * smooth(0, 4, cork) + 2; m = Metal.Wax; }
    const lip = box(cx, y - 19, 12, 3.4, 3); if (lip > 0) { t = 4 + 2 * smooth(0, 3, lip); m = Metal.Brass; }
    // The cradle: a hoop round the belly's middle, two ribs, a foot.
    const r = Math.hypot(cx, y - 60), hoop = bar(r, 32, 4.2, 4.6); if (hoop > 0) { t = hoop + 1; m = Metal.Iron; }
    if (r < 33) { const rib = bar(Math.abs(cx) - 18, Math.sqrt(Math.max(0, 1 - ((y - 60) / 33) ** 2)) * 8, 1.6, 2); if (rib > 0 && y > 60) { t = Math.max(t, rib + 1); } }
    const foot = cutBox(cx, y - 91, 24, 4.6, 3); if (foot > 0) { t = 3 + 3 * smooth(0, 3, foot); m = Metal.Iron; }
    const n = blob(Math.abs(cx) - 32, y - 60, 4, 3); if (n > 0) { t = 5 + n; m = Metal.Brass; }
    o[0] = t; o[1] = m; o[2] = t > 0.05 ? 1 : 0;
  }, { warm: 0.7 }), g = pen(front);
  // Glass: only where light catches it.
  g.globalCompositeOperation = 'destination-over'; g.scale(k, k); g.lineCap = 'round';
  g.strokeStyle = 'rgba(255,250,232,.75)'; g.lineWidth = 2.6; g.beginPath(); g.arc(39, 60, 21.5, 3.45, 4.35); g.stroke(); g.strokeStyle = 'rgba(190,212,236,.4)'; g.lineWidth = 2; g.beginPath(); g.arc(39, 60, 23.5, 0.2, 1.0); g.stroke();
  g.strokeStyle = 'rgba(255,250,232,.5)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(34.5, 25); g.lineTo(34.5, 34); g.stroke();
  return front;
}

const TW = 900, TH = 74;
/** An iron trough for one long candle: a thorn at each end, a bracket at each phase, wax over the lip. */
function paintTrough(k: number) {
  return relief(TW, TH, k, (x, y, o) => {
    const cx = x - TW / 2, cy = y - 34, ax = Math.abs(cx), hole = box(cx, cy, 412, 10.5, 3); let t = 0, m: number = Metal.Iron, a = 0;
    if (hole < 0 && hole > -10.5) { t = bar(-hole, 5.2, 5.2, 5); a = Math.min(1, 10.5 + hole); }
    if (hole <= 0.5 && hole > -2) { t = 2 + bar(-hole, 0.4, 1.8, 1.6); m = Metal.Brass; a = 1; }
    // Ends: a boss with a nail, then a long thorn.
    const e = cutBox(ax - 424, cy, 13, 18, 6); if (e > 0) { t = 4 + bar(e, 3, 3, 3) + 2 * smooth(5, 9, e); m = Metal.Iron; a = 1; const n = blob(ax - 424, cy, 5, 4); if (n > 0) { t = 8 + n; m = Metal.Brass; } }
    const thorn = ax > 434 ? 6.5 * (1 - (ax - 434) / 15) - Math.abs(cy) : -1; if (thorn > 0) { t = Math.max(t, 2 + thorn); a = 1; }
    for (const s of BOSS_PINS) { const q = cutBox(cx - (s * 824 - 412), Math.abs(cy) - 15.5, 8, 6.5, 3); if (q > 0) { t = 6 + 3 * smooth(0, 3, q); m = Metal.Brass; a = 1; } }
    const w = drips(x, y - 41, TW, 34, 12); if (w > 0.5 && ax < 415 && y > 44) { t = Math.max(t, 5) + w; m = Metal.Wax; a = 1; }
    o[0] = t; o[1] = m; o[2] = a;
  }, { warm: 0.5 });
}
/** The ring: black iron, a bead of brass inside it, three cups for the lamps at its foot, and a candle's worth of wax over one shoulder. 260 square, the round is 94 wide each way. */
function ring(k: number) {
  return relief(RING, RING, k, (x, y, o) => {
    const dx = x - RING / 2, dy = y - RING / 2, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx), d = r - ROUND;
    let t = Math.max(bar(d, 10, 9, 6), 0), m: number = Metal.Iron;
    if (d > -3 && d < 2) { const bead = bar(d, -0.5, 2.3, 2); if (bead > 0) { t = bead + 1; m = Metal.Brass; } }
    // Nails, a hand's breadth apart.
    const step = Math.PI / 8, na = (Math.round(a / step - 0.5) + 0.5) * step, nail = blob(dx - Math.cos(na) * (ROUND + 10), dy - Math.sin(na) * (ROUND + 10), 3.4, 2.6); if (nail > 0) t = Math.max(t, 5 + nail);
    for (let i = 0; i < 3; i++) {
      const cx = Math.cos(CUPS[i]!) * (ROUND + 9), cy = Math.sin(CUPS[i]!) * (ROUND + 9), q = Math.hypot(dx - cx, dy - cy);
      if (q < 17.5) { t = q < 12.5 ? 1.6 + (q / 12.5) ** 2 * 1.5 : 4 + bar(q, 15, 2.8, 4); m = q < 12.5 ? Metal.Iron : Metal.Brass; }
    }
    // Wax: poured over the left shoulder, lumpy, thickest at the top, running down outside and in over the glass.
    const along = noise(a * 4 + 3, 2.5) + 0.5 * noise(a * 11, 7.5), pour = smooth(1.3, 0.3, Math.abs(a + 2.2)), lie = pour * (12 + 4.5 * along);
    if (lie > 2) { const w = Math.abs(d - 8.5 - 2 * along) / lie; if (w < 1) { t = Math.max(t, 5.5 + Math.sqrt(1 - w * w) * Math.min(6, lie * 0.5) + 0.9 * noise(a * 26, d * 0.09)); m = Metal.Wax; } }
    for (let i = 0; i < 12; i++) {
      const out = i < 5, fx = out ? -120 + i * 12 + 3 * Math.sin(i * 5) : -78 + (i - 5) * 14.5 + 4 * Math.sin(i * 3), R = out ? ROUND + 14 : ROUND + 2, top = -Math.sqrt(Math.max(0, R * R - fx * fx)), len = [0, 34, 15, 26, 11, 20, 9, 31, 13, 22, 8, 12][i]!, wide = 2.6 + (i % 3) * 0.8;
      if (len === 0 || dy < top - 3 || Math.abs(dx - fx) > wide * 1.6 || Math.abs(fx) > R) continue;
      const yy = dy - top - len, xx = Math.abs(dx - fx) / (wide * (0.7 + 0.5 * smooth(-9, 0, yy) + 0.6 * smooth(8, 0, dy - top))), q = yy > 0 ? Math.hypot(xx, yy / (wide * 1.4)) : xx; if (q < 1) { t = Math.max(t, 5.5 + Math.sqrt(1 - q * q) * wide); m = Metal.Wax; }
    }
    // The seal with the night's number, pressed into it.
    const sx = dx + 78, sy = dy + 78, sr = Math.hypot(sx, sy) - 1.6 * noise(Math.atan2(sy, sx) * 2.2, 8); if (sr < 23) { t = 8 + (sr < 15.5 ? 1 : 1 + bar(sr, 19, 4, 3.4)); m = Metal.Wax; }
    o[0] = t; o[1] = m; o[2] = t > 0.03 ? 1 : 0;
  }, { warm: 0.55, beaten: 0.7 });
}

/** What the style sheets use, as CSS variables: the look's own pieces, and those of the HUD, whose size follows the window. */
export const PIECES = {
  '--lk-page': (k) => relief(160, 160, k, pageFrame), '--lk-slab': slab,
  '--lk-cell0': (k) => relief(80, 80, k * 1.2, cell(0), { warm: 0.3 }), '--lk-cell1': (k) => relief(80, 80, k * 1.2, cell(1), { beaten: 0.2 }), '--lk-cell2': (k) => relief(80, 80, k * 1.2, cell(2), { warm: 0.9, beaten: 0.2 }),
  '--lk-plate': (k) => relief(120, 48, k, plate(false)), '--lk-tablet': (k) => relief(120, 48, k, plate(true), { warm: 0.7 }), '--lk-key': (k) => relief(48, 48, k, keycap),
  '--lk-drips': (k) => relief(910, 56, Math.min(k, 1.5), (x, y, o) => { const t = drips(x, y, 910, 46, 1); o[0] = t; o[1] = Metal.Wax; o[2] = Math.min(1, t * 1.6); }, { warm: 0.45 }),
  '--hud-seal': (k) => relief(64, 64, k * 1.2, seal, { warm: 0.6 }), '--hud-heap': (k) => relief(84, 60, k * 1.2, heap, { warm: 0.5, beaten: 0.15 }),
  '--hud-niche': paintNiche, '--hud-flask': (k) => flask(k, false), '--hud-oil': (k) => flask(k, true),
  beam: paintBeam, arms: paintArms, trough: paintTrough, ring,
} as const satisfies Record<string, (k: number) => Sheet>;
export type Piece = keyof typeof PIECES;
