// A card shades four pixels at a time, and at the edge of every triangle some of the four are thrown away. This counts, triangle by triangle on the processor, how many pixels
// of the floor are shaded for each one that is seen.
//   npx vite build && node bench/quads.mjs [--dist dist] [--area abbey] [--at 44,84] [--w 1920 --h 1080] [--tier high]
import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; };
const site = await serve(opt('dist', 'dist')), browser = await launch(false);
try {
  const area = opt('area', 'abbey'), { page } = await open(browser, `${site.url}?still&ui&tier=${opt('tier', 'high')}&seed=1207&class=mourner${area === 'abbey' ? '' : `&area=${area}`}`, 640, 360);
  console.log(JSON.stringify(await page.evaluate(async ([[x, z], W, H]) => {
    const cm = window.__cm, { g, T } = cm, p = g.player, o = new Float32Array(2); g.nav.nearestFree(x, z, 0.5, o); T.x[p] = T.px[p] = o[0]; T.z[p] = T.pz[p] = o[1]; cm.rig.snap(o[0], o[1]); await cm.advance(0.02);
    const cam = cm.rig.camera, V = cam.matrixWorldInverse.elements, P = cam.projectionMatrix.elements, floor = cm.presenters.find((q) => q.name === 'dungeon').floor, all = {};
    const mul = (A, B) => { const r = new Float64Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) r[j * 4 + i] += A[k * 4 + i] * B[j * 4 + k]; return r; };
    const list = (ix) => Array.from({ length: ix.count / 3 }, (_, t) => t * 3), low = (m, ix, t) => Math.max(...[0, 1, 2].map((k) => m.geometry.attributes.position.getY(ix.getX(t + k)))) * m.scale.y, far = (m, ix, t) => [0, 1, 2].reduce((s, k) => { const i = ix.getX(t + k), p = m.geometry.attributes.position; return s - (V[2] * p.getX(i) + V[6] * p.getY(i) + V[10] * p.getZ(i)); }, 0);
    for (const [how, way] of [['as it is drawn', (_m, ix) => list(ix)], ['what lies low last', (m, ix) => { const l = list(ix), up = l.filter((t) => low(m, ix, t) > -0.025); return [...up, ...l.filter((t) => low(m, ix, t) <= -0.025)]; }], ['front to back', (m, ix) => list(ix).map((t) => [far(m, ix, t), t]).sort((a, b) => a[0] - b[0]).map((a) => a[1])]]) {
    const depth = new Float64Array(W * H).fill(1e9), out = { triangles: 0, pixels: 0, shaded: 0 };
    for (const m of floor.group.children) {
      const M = mul(mul(P, V), m.matrixWorld.elements), at = m.geometry.attributes.position, ix = m.geometry.index, n = at.count, X = new Float64Array(n), Y = new Float64Array(n), Z = new Float64Array(n), ok = new Uint8Array(n); let any = false;
      for (let i = 0; i < n; i++) { const a = at.getX(i), b = at.getY(i), c = at.getZ(i), w = M[3] * a + M[7] * b + M[11] * c + M[15]; Z[i] = w; X[i] = ((M[0] * a + M[4] * b + M[8] * c + M[12]) / w * 0.5 + 0.5) * W; Y[i] = (0.5 - (M[1] * a + M[5] * b + M[9] * c + M[13]) / w * 0.5) * H; ok[i] = w > 0.1 && X[i] >= -300 && X[i] < W + 300 && Y[i] >= -300 && Y[i] < H + 300 ? 1 : 0; any ||= ok[i]; }
      if (!any) continue;
      const order = way(m, ix);
      for (const t of order) {
        const i = ix.getX(t), j = ix.getX(t + 1), k = ix.getX(t + 2); if (!ok[i] || !ok[j] || !ok[k]) continue; out.triangles++;
        const area = (X[j] - X[i]) * (Y[k] - Y[i]) - (X[k] - X[i]) * (Y[j] - Y[i]); if (area >= 0) continue; // the back of it
        const x0 = Math.max(0, Math.floor(Math.min(X[i], X[j], X[k]))), x1 = Math.min(W, Math.ceil(Math.max(X[i], X[j], X[k]))), y0 = Math.max(0, Math.floor(Math.min(Y[i], Y[j], Y[k]))), y1 = Math.min(H, Math.ceil(Math.max(Y[i], Y[j], Y[k]))); let px = 0, quads = 0;
        const e = (a, b, x, y) => (X[b] - X[a]) * (y - Y[a]) - (Y[b] - Y[a]) * (x - X[a]);
        for (let y = y0 & ~1; y < y1; y += 2) for (let x = x0 & ~1; x < x1; x += 2) { let c = 0; for (let s = 0; s < 4; s++) { const u = x + (s & 1) + 0.5, v = y + (s >> 1) + 0.5, p = e(i, j, u, v), q = e(j, k, u, v), r = e(k, i, u, v); if (p > 0 || q > 0 || r > 0) continue; const d = (Z[i] * q + Z[j] * r + Z[k] * p) / area, at = (y + (s >> 1)) * W + x + (s & 1); if (d < depth[at]) { depth[at] = d; c++; } } if (c) { quads++; px += c; } }
        out.pixels += px; out.shaded += quads * 4;
      }
    }
    out.seen = depth.reduce((n, d) => n + (d < 1e8 ? 1 : 0), 0); out.times = +(out.shaded / out.seen).toFixed(2); all[how] = out; } return all;
  }, [opt('at', '44,84').split(',').map(Number), +opt('w', 1920), +opt('h', 1080)]), null, 1));
} finally { await browser.close(); site.close(); }
