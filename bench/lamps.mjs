// How many small lights a pixel of the floor asks after, and how many of them give it anything: counted on the processor from the very lists and shadow rows that the card
// reads, at 160 by 90 places of the picture. For every hall of the night, the quiet hall and the staged fight. No graphics card is needed and none is timed.
//   npx vite build && node bench/lamps.mjs [--dist dist] [--area abbey] [--tier high] [--fight]
import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; };
const site = await serve(opt('dist', 'dist')), browser = await launch(false);
try {
  const area = opt('area', 'abbey'), { page } = await open(browser, `${site.url}?still&ui&tier=${opt('tier', 'high')}&seed=1207&class=mourner${area === 'abbey' ? '' : `&area=${area}`}`, 640, 360);
  const rows = await page.evaluate(async (fight) => {
    const cm = window.__cm, { g, T } = cm, L = cm.lights, p = g.player, o = new Float32Array(2), out = []; g.ps.godMode = true; g.ps.level = 6;
    const cell = Math.sqrt(L.left.length), per = 8, wide = L.cells.length / (cell * cell * 2) | 0, A = L.polar.length / (255 * 2) / 256 | 0, TAU = Math.PI * 2; void per;
    const count = () => {
      const cam = cm.rig.camera, M = cam.matrixWorld.elements, P = cam.projectionMatrixInverse.elements, org = L.origin.value, size = 56 / cell, s = [0, 0, 0, 0, 0, 0, 0, 0]; let n = 0;
      for (let y = 0; y < 90; y++) for (let x = 0; x < 160; x++) {
        const vx = ((x + 0.5) / 80 - 1) * P[0] + P[12], vy = (1 - (y + 0.5) / 45) * P[5] + P[13], d = [0, 1, 2].map((k) => M[k] * vx + M[4 + k] * vy - M[8 + k]), t = -M[13] / d[1]; if (!(t > 0)) continue;
        const X = M[12] + d[0] * t, Z = M[14] + d[2] * t, i = g.dungeon.solid ? 0 : 0, cx = Math.floor((X - org.x) / size), cz = Math.floor((Z - org.y) / size); void i;
        const w = g.dungeon.w, at = Math.floor(Z) * w + Math.floor(X); if (X < 0 || Z < 0 || X >= w || Z >= g.dungeon.h || L.solid[at]) continue;
        n++; if (cx < 0 || cz < 0 || cx >= cell || cz >= cell) continue;
        for (let k = 0; k < wide; k++) {
          const q = (cz * cell * wide + cx * wide + k) * 2, id = L.cells[q]; if (id === 255 || k >= L.perCell.value) break;
          s[0]++; if (L.radius[id] > 5.59 && L.radius[id] < 5.61 && L.b[id] < 0.13 && L.y[id] > 2.09 && L.y[id] < 2.11) s[6]++; if (L.flags[id] & 8) s[7]++; const sc = L.score[cz * cell * wide + cx * wide + k]; if (sc < 0.004) s[3]++; if (sc < 0.012) s[4]++; if (sc < 0.03) s[5]++; const dx = X - L.x[id], dy = 0 - L.y[id], dz = Z - L.z[id], R = L.radius[id], d2 = dx * dx + dy * dy + dz * dz; if (d2 >= R * R) continue;
          s[1]++; const D = Math.hypot(dx, dz), turn = (Math.atan2(dz, dx) / TAU + 0.5) * 256 - 0.5, i0 = ((Math.floor(turn) % 256) + 256) % 256, i1 = (i0 + 1) % 256, c = L.polar.length / (255 * 256), row = (i) => L.polar[(id * 256 + i) * c] / 255 * R, past = (r) => Math.max(0, Math.min(1, (r + 0.3 - D) / (D * 0.09 + 0.12) + 0.5));
          if (L.flags[id] & 8 || past(row(i0)) > 0 || past(row(i1)) > 0) s[2]++;
        }
      }
      return s.map((v) => v / n).map((v) => +v.toFixed(2));
    };
    const named = (hall) => { const c = count(); return { hall, 'in the list': c[0], 'within reach': c[1], 'give light': c[2], 'at most 0.004': c[3], 'at most 0.012': c[4], 'at most 0.03': c[5], 'of a crowd': c[6], 'without a shadow': c[7] }; };
    const go = async (x, z) => { g.nav.nearestFree(x, z, 0.5, o); T.x[p] = T.px[p] = o[0]; T.z[p] = T.pz[p] = o[1]; cm.rig.snap(o[0], o[1]); for (let i = 0; i < 30; i++) await cm.tick(false, false); T.x[p] = T.px[p] = o[0]; T.z[p] = T.pz[p] = o[1]; cm.rig.snap(o[0], o[1]); await cm.advance(0.02); };
    for (const r of g.dungeon.rooms) { await go(r.x + r.w / 2, r.z + r.d / 2); out.push(named(r.place)); }
    if (fight) { const kinds = [1, 1, 2, 1, 2, 1, 4, 1, 2, 1, 1, 2]; await go(44, 84); const [x, z] = o; for (let i = 0; i < 12; i++) { const k = i * 2.4 + 0.6, r = 1.9 + Math.sqrt(i) * 0.62, e = cm.spawnEnemy(g, kinds[i], x + Math.sin(k) * r, z + Math.cos(k) * r, 0, -1, 'idle', 3); if (e >= 0) cm.wake(g, e, 0); } for (let i = 0; i < 74; i++) { g.input.aimX = x + 1.6; g.input.aimZ = z + 1.2; g.input.held |= 256; if (!i) g.input.pressed |= 256; await cm.tick(false, false); } await cm.advance(0.02); out.push(named('fight')); }
    let ms = Infinity; for (let k = 0; k < 12; k++) { const t = performance.now(); for (let i = 0; i < 40; i++) L.update(cm.view.focusX, cm.view.focusZ, i * 0.016); ms = Math.min(ms, (performance.now() - t) / 40); } out.push({ hall: 'ms of the main thread a frame', 'in the list': +ms.toFixed(3) }); void A;
    return out;
  }, a.includes('--fight'));
  console.table(rows); const n = rows.length - 1, m = (k) => (rows.slice(0, n).reduce((s, r) => s + r[k], 0) / n).toFixed(2); console.log(`on average ${m('in the list')} in the list, ${m('within reach')} within reach, ${m('give light')} give light`);
} finally { await browser.close(); site.close(); }
