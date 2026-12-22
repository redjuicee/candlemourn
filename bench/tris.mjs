// Counts what the heavy fight draws, the fallen included, in a wide window: a sample every two seconds of play.
//   npx vite build && node bench/tris.mjs [--seconds 40] [--tier high] [--w 640 --h 320] [--dist dist]
import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; };
const site = await serve(opt('dist', 'dist')), browser = await launch(a.includes('--webgl'));
try {
  const { page, log } = await open(browser, `${site.url}?still&bench&scene=arena&seed=1&tier=${opt('tier', 'high')}${a.includes('--webgl') ? '&webgl' : ''}`, +opt('w', 640), +opt('h', 320));
  const rows = await page.evaluate(async (seconds) => {
    const cm = window.__cm, r = cm.view.renderer, out = [];
    for (let s = 0; s < seconds; s += 2) {
      for (let i = 0; i < 119; i++) await cm.tick(true, false);
      const seen = {}, scene = cm.view.scene, watch = [];
      // Who draws how much: each mesh notes the triangles it adds, in the picture and in the shadows.
      for (const o of scene.children) if (o.isMesh) { const old = [o.onAfterRender, o.onAfterShadow]; watch.push([o, old]); let last = 0; const n = (k, f) => function (...q) { const kind = o.name.split(' ')[0] + (k ? ' shadow' : ''); const t = o.geometry.drawRange, c = Math.min(o.geometry.index.count, t.start + t.count) - t.start; seen[kind] = (seen[kind] ?? 0) + (c / 3) * (o.isInstancedMesh || o.geometry.instanceCount === undefined ? o.count : o.geometry.instanceCount); f.apply(this, q); }; o.onAfterShadow = n(1, old[1]); void last; }
      await cm.tick(true, false); await new Promise((ok) => requestAnimationFrame(() => setTimeout(ok, 20))); r.info.reset(); cm.view.pipeline.render(scene, cm.view.fxScene, cm.view.camera); const calls = r.info.render.drawCalls, tris = r.info.render.triangles;
      for (const [o, old] of watch) { o.onAfterRender = old[0]; o.onAfterShadow = old[1]; }
      out.push({ s: s + 2, calls, tris: Math.round(tris / 1000), drawn: cm.crowd.visible, ...Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, Math.round(v / 1000)])) });
    }
    return out;
  }, +opt('seconds', 40));
  console.table(rows); console.log('most', Math.max(...rows.map((r) => r.tris)), 'thousand triangles,', Math.max(...rows.map((r) => r.calls)), 'draw calls');
  if (log.length) console.log([...new Set(log)].slice(0, 8).join('\n'));
} finally { await browser.close(); site.close(); }
