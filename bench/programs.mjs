// What a visit makes before the door opens: shaders, pipelines and textures, how many of them the same thing twice, how many are never drawn with
// in the first seconds, and when. With an address of the real page, nobody pressing anything.
//   npx vite build && node bench/programs.mjs [--area abbey,snow] [--tier low] [--dist dist] [--list]
import { launch, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; };
const site = await serve(opt('dist', 'dist')), browser = await launch(false), rows = {};
for (const area of opt('area', 'abbey').split(',')) for (const tier of opt('tier', 'low').split(',')) {
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
  await page.addInitScript(() => {
    const W = (window.__made = { shaders: [], pipes: [], textures: 0, bytes: 0, marks: {} }), P = GPUDevice.prototype, ids = new WeakMap(); let n = 0;
    const id = (o) => { if (!ids.has(o)) ids.set(o, ++n); return ids.get(o); }, wrap = (k, f) => { const was = P[k]; P[k] = function (d) { const t = performance.now(), r = was.call(this, d); f(d, t, r); return r; }; };
    const code = new Map();
    wrap('createShaderModule', (d, t, r) => { const twin = code.get(d.code); W.shaders.push({ t, label: d.label ?? '', size: d.code.length, twice: twin !== undefined }); code.set(d.code, r); ids.set(r, twin ? id(twin) : ++n); });
    const entry = new WeakMap(), pipe = (d, t, r) => { const f = d.fragment, key = JSON.stringify([id(d.vertex.module), f && id(f.module), f?.targets, d.primitive, d.depthStencil, d.multisample, d.vertex.buffers]); W.pipes.push({ t, label: d.label ?? '', key, shaders: `${id(d.vertex.module)},${f ? id(f.module) : 0}`, targets: (f?.targets ?? []).map((x) => x?.format).join('+') || 'depth only', drawn: false }); const it = W.pipes.at(-1); if (r?.then) r.then((p) => entry.set(p, it)).catch(() => {}); else entry.set(r, it); };
    wrap('createRenderPipeline', pipe); wrap('createRenderPipelineAsync', (d, t, r) => { pipe(d, t, r); W.ahead = (W.ahead ?? 0) + 1; }); wrap('createTexture', () => { W.textures++; });
    const E = GPURenderPassEncoder.prototype, set = E.setPipeline; W.used = 0; const drawn = new WeakSet(); E.setPipeline = function (p) { if (!drawn.has(p)) { drawn.add(p); W.used++; const it = entry.get(p); if (it) it.drawn = true; } return set.call(this, p); };
    new MutationObserver(() => { const t = document.getElementById('loading-text')?.textContent, el = document.getElementById('loading'); if (t && !(t in W.marks)) W.marks[t] = Math.round(performance.now()); if (el?.classList.contains('dressed')) W.marks.title ??= Math.round(performance.now()); }).observe(document, { subtree: true, childList: true, characterData: true, attributes: true });
  });
  await page.goto(`${site.url}?tier=${tier}&seed=1&class=mourner&area=${area}`, { timeout: 120000 }); await page.locator('button.start').waitFor({ timeout: 240000 });
  const W = await page.evaluate(() => window.__made), twice = (list) => list.length - new Set(list).size, pairs = new Map();
  for (const p of W.pipes) pairs.set(p.shaders, [...(pairs.get(p.shaders) ?? []), p]);
  rows[`${area} ${tier}`] = { shaders: W.shaders.length, 'same code twice': W.shaders.filter((s) => s.twice).length, 'KB of code': Math.round(W.shaders.reduce((s, x) => s + x.size, 0) / 1024), pipelines: W.pipes.length, 'same twice': twice(W.pipes.map((p) => p.key)), 'same shaders, other state': [...pairs.values()].reduce((s, l) => s + new Set(l.map((p) => p.key)).size - 1, 0), 'made ahead': W.ahead ?? 0, 'drawn with': W.used, textures: W.textures };
  console.log(area, tier, JSON.stringify(rows[`${area} ${tier}`]), JSON.stringify(W.marks));
  // For those with the same shaders: what else differs, and which of them is never drawn with.
  if (a.includes('--list')) for (const l of pairs.values()) if (l.length > 1) { const k = l.map((p) => JSON.parse(p.key)), names = ['vertex', 'fragment', 'targets', 'primitive', 'depth', 'samples', 'buffers']; console.log(`    ${l[0].label.slice(0, 60)}: ${l.map((p) => `${Math.round(p.t)} ms${p.drawn ? '' : ' (never drawn with)'}`).join(', ')}`); for (const [n, name] of names.entries()) if (new Set(k.map((x) => JSON.stringify(x[n]))).size > 1) console.log(`       ${name}: ${k.map((x) => JSON.stringify(x[n])).join('  |  ')}`); }
  if (a.includes('--list')) console.log('    never drawn with:', W.pipes.filter((p) => !p.drawn).map((p) => p.label.slice(0, 60)).join(', '));
  await page.close();
}
console.table(rows); await browser.close(); site.close();
