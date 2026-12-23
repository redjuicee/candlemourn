// Counts what the heavy fight draws, the fallen included, in a wide window: a sample every two seconds of play.
//   npx vite build && node bench/tris.mjs [--seconds 40] [--tier high] [--w 640 --h 320] [--class ringer|all] [--area weir|field] [--at towpath] [--dist dist]
// `all` plays the five heroes in turn and prints one line for each.
import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; };
const site = await serve(opt('dist', 'dist')), browser = await launch(a.includes('--webgl')), who = opt('class', 'mourner'), sum = {}, where = opt('area', '') ? `&area=${opt('area')}${opt('at') ? `&at=${opt('at')}` : ''}` : '&scene=arena';
try {
  for (const cls of who === 'all' ? ['mourner', 'ringer', 'sexton', 'teller', 'bidder', 'eater'] : who.split(',')) {
  const { page, log } = await open(browser, `${site.url}?still&bench${where}&seed=1&class=${cls}&tier=${opt('tier', 'high')}${a.includes('--webgl') ? '&webgl' : ''}`, +opt('w', 640), +opt('h', 320));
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
  const m = await page.evaluate(() => ({ ...window.__cm.view.renderer.info.memory })), mb = (x) => +((x ?? 0) / 1048576).toFixed(0);
  sum[cls] = { 'draw calls, most': Math.max(...rows.map((r) => r.calls)), 'thousand triangles, most': Math.max(...rows.map((r) => r.tris)), 'on average': Math.round(rows.reduce((q, r) => q + r.tris, 0) / rows.length), 'MB in all': mb(m.total), textures: mb(m.texturesSize), geometry: mb((m.attributesSize ?? 0) + (m.indexAttributesSize ?? 0)) };
  if (process.env.SAY) console.log(m);
  await page.close();
  if (who === 'mourner') console.table(rows); console.log(cls, 'most', Math.max(...rows.map((r) => r.tris)), 'thousand triangles,', Math.max(...rows.map((r) => r.calls)), 'draw calls');
  if (log.length) console.log([...new Set(log)].slice(0, 8).join('\n'));
  }
  console.table(sum);
} finally { await browser.close(); site.close(); }
