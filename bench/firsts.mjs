// What happens for the first time in the middle of a fight. warm.mjs asks whether anything is made late; this one draws every frame of the speed
// test's fight (nothing is rasterised, so it is quick) and also asks what is USED late: a pipeline that stood ready but was never drawn with while
// loading (a real driver may finish it only then), bindings and meshes, bundles, large uploads, sounds. One line for each place and class.
//   npx vite build && node bench/firsts.mjs [--on abbey,weir,field,school] [--class all|mourner,...] [--seconds 25] [--q ways=right,q,w,e,r] [--list] [--dist dist]
import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, all = ['mourner', 'ringer', 'sexton', 'teller', 'bidder', 'eater'];
const site = await serve(opt('dist', 'dist')), browser = await launch(false), who = opt('class', 'all'), rows = {};
const SPY = () => {
  const S = (window.__first = { on: false, tick: 0, used: new Set(), made: [], names: new WeakMap() }), P = window.GPUDevice?.prototype;
  if (!P) return;
  const note = (kind, what) => { if (S.on) S.made.push([kind, what, S.tick]); };
  for (const n of ['createRenderPipeline', 'createComputePipeline']) { const f = P[n]; P[n] = function (d) { const r = f.call(this, d); S.names.set(r, `${d.label ?? '?'} ${d.fragment?.targets?.map((t) => t?.format).join('+') ?? 'depth only'} x${d.multisample?.count ?? 1}`); note('pipeline', d.label); return r; }; }
  for (const n of ['createRenderPipelineAsync', 'createComputePipelineAsync']) { const f = P[n]; P[n] = async function (d) { const r = await f.call(this, d); S.names.set(r, `${d.label ?? '?'} ${d.fragment?.targets?.map((t) => t?.format).join('+') ?? 'depth only'} x${d.multisample?.count ?? 1}`); note('pipeline', d.label); return r; }; }
  for (const [n, kind] of [['createBindGroup', 'binding'], ['createTexture', 'texture'], ['createBuffer', 'buffer'], ['createShaderModule', 'shader'], ['createRenderBundleEncoder', 'bundle'], ['createSampler', 'sampler']]) { const f = P[n]; P[n] = function (d) { note(kind, `${d?.label ?? ''} ${n === 'createBuffer' ? d.size : n === 'createTexture' ? JSON.stringify(d.size) : ''}`); return f.call(this, d); }; }
  for (const Q of [window.GPURenderPassEncoder, window.GPURenderBundleEncoder, window.GPUComputePassEncoder]) if (Q) { const f = Q.prototype.setPipeline; let at = null; Q.prototype.setPipeline = function (p) { at = p; return f.call(this, p); };
    for (const n of ['draw', 'drawIndexed', 'dispatchWorkgroups']) if (Q.prototype[n]) { const real = Q.prototype[n]; Q.prototype[n] = function (...x) { if (!S.used.has(at)) { S.used.add(at); note('first drawn with', S.names.get(at) ?? 'pipeline'); } if (!S.on) return real.apply(this, x); }; }
    for (const [n, k] of [['setVertexBuffer', 1], ['setIndexBuffer', 0], ['setBindGroup', 1]]) if (Q.prototype[n]) { const real = Q.prototype[n]; Q.prototype[n] = function (...x) { const o = x[k]; if (o && !S.used.has(o)) { S.used.add(o); note(n === 'setBindGroup' ? 'bound' : 'mesh', o.label || '?'); } return real.apply(this, x); }; } }
  const U = GPUQueue.prototype, wb = U.writeBuffer, wt = U.writeTexture, ce = U.copyExternalImageToTexture; S.bytes = 0; S.most = 0;
  U.writeBuffer = function (b, o, d, x, n) { const size = (n ?? 0) * (ArrayBuffer.isView(d) ? d.BYTES_PER_ELEMENT ?? 1 : 1) || (d.byteLength - (x ?? 0)); S.bytes += size; if (size > 65536 && !S.used.has(b)) { S.used.add(b); note('large upload', `${b.label} ${size}`); } return wb.apply(this, arguments); };
  U.writeTexture = function (t, d) { S.bytes += d.byteLength; if (!S.used.has(t.texture)) { S.used.add(t.texture); note('picture sent', `${t.texture.label} ${t.texture.width}x${t.texture.height}`); } return wt.apply(this, arguments); };
  U.copyExternalImageToTexture = function (s, t) { note('picture sent', `${t.texture.label} ${t.texture.width}x${t.texture.height}`); return ce.apply(this, arguments); };
  const A = window.BaseAudioContext?.prototype; if (A) { for (const n of ['createBuffer', 'decodeAudioData', 'createConvolver', 'createPeriodicWave']) { const f = A[n]; A[n] = function (...x) { note('sound', `${n} ${typeof x[1] === 'number' ? x[1] : ''}`); return f.apply(this, x); }; } }
  const dg = CanvasRenderingContext2D.prototype.getImageData; CanvasRenderingContext2D.prototype.getImageData = function (...x) { note('canvas read', `${x[2]}x${x[3]}`); return dg.apply(this, x); };
};
let late = 0;
for (const at of opt('on', 'abbey,weir,field,school').split(',')) for (const cls of who === 'all' ? all : who.split(',')) {
  const page = await browser.newPage({ viewport: { width: 96, height: 54 } }), errors = [];
  page.on('pageerror', (e) => errors.push(String(e))); await page.addInitScript(SPY);
  await page.goto(`${site.url}?still&bench&seed=1&tier=${opt('tier', 'high')}&class=${cls}&area=${at}&${opt('q', '')}`);
  await page.waitForFunction(() => window.__cm?.ready || window.__cmError, null, { timeout: 240000, polling: 100 });
  // Whatever still comes in by itself once the door is open counts too.
  await page.evaluate(() => { window.__first.on = true; }); await page.waitForTimeout(1500);
  const r = await page.evaluate(async (n) => {
    const S = window.__first, cm = window.__cm; S.bytes = 0; let most = 0;
    for (S.tick = 0; S.tick < n; S.tick++) { const b = S.bytes; await cm.tick(true, true); if (S.tick > 2) most = Math.max(most, S.bytes - b); if (S.tick % 60 === 0) await new Promise((ok) => setTimeout(ok)); }
    return { made: S.made, bytes: S.bytes / n, most };
  }, +opt('seconds', 25) * 60);
  const by = new Map(); for (const [kind, what, t] of r.made) { const k = `${kind}: ${what}`; const x = by.get(k) ?? { n: 0, t }; x.n++; by.set(k, x); }
  const count = (k) => r.made.filter((m) => m[0] === k).length;
  rows[`${at} ${cls}`] = { made: ['pipeline', 'shader', 'texture', 'buffer', 'sampler'].reduce((s, k) => s + count(k), 0), 'first drawn with': count('first drawn with'), bindings: count('binding'), bound: count('bound'), meshes: count('mesh'), bundles: count('bundle'), pictures: count('picture sent') + count('canvas read'), 'large uploads': count('large upload'), sounds: count('sound'), 'KB a frame': +(r.bytes / 1024).toFixed(0), 'most KB': +(r.most / 1024).toFixed(0) };
  console.log(at, cls, JSON.stringify(rows[`${at} ${cls}`]), errors.slice(0, 2).join(' ')); late += r.made.length;
  if (a.includes('--list')) for (const [k, x] of [...by].slice(0, 40)) console.log(`   ${String(x.n).padStart(4)}  from ${(x.t / 60).toFixed(1)} s  ${k}`);
  await page.close();
}
console.table(rows); await browser.close(); site.close(); console.log(late ? `${late} things happened for the first time in a fight` : 'nothing happens for the first time in a fight');
