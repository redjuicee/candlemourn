// Lists the functions that allocate most, once the compiler has settled (WARM=400 rounds first, in a tiny window). node bench/alloc.mjs [simulateOnly|presentOnly|drawOnly] [n]. Q=odd adds to the address. Build with --minify false for readable names.
import { launch, open, serve } from './browser.mjs';
const what = process.argv[2] ?? 'drawOnly', n = +(process.argv[3] ?? 20), site = await serve(process.env.DIST ?? 'dist'), b = await launch(false), { page } = await open(b, `${site.url}?still&bench&tier=high${process.env.CLASS ? `&class=${process.env.CLASS}` : ''}&${process.env.Q ?? ''}`, 64, 36);
// The drawing itself is left out: only what the main thread does counts here, and the software renderer would take minutes.
await page.evaluate(() => { for (const P of [window.GPURenderPassEncoder, window.GPURenderBundleEncoder]) if (P) for (const k of ['draw', 'drawIndexed']) P.prototype[k] = () => {}; });
await page.evaluate(([k, m]) => window.__cm[k](m), [what, +(process.env.WARM ?? 400)]);
const cdp = await page.context().newCDPSession(page);
await cdp.send('HeapProfiler.startSampling', { samplingInterval: 256, includeObjectsCollectedByMinorGC: true, includeObjectsCollectedByMajorGC: true });
await page.evaluate(([k, m]) => window.__cm[k](m), [what, n]);
const { profile } = await cdp.send('HeapProfiler.stopSampling'), sum = new Map();
(function walk(x) { const k = `${x.callFrame.functionName || '(anonymous)'} ${x.callFrame.url.split('/').pop()}:${x.callFrame.lineNumber + 1}`; sum.set(k, (sum.get(k) ?? 0) + x.selfSize); x.children.forEach(walk); })(profile.head);
console.log(([...sum.values()].reduce((p, q) => p + q, 0) / n / 1024).toFixed(1).padStart(8), 'KB/frame  in all');
for (const [k, v] of [...sum].sort((p, q) => q[1] - p[1]).slice(0, +(process.env.TOP ?? 22))) console.log((v / n / 1024).toFixed(1).padStart(8), 'KB/frame ', k);
// FROM=name shows who calls one of them.
if (process.env.FROM) { const by = new Map(); (function walk(x, path) { const at = [`${x.callFrame.functionName || '(anonymous)'}:${x.callFrame.lineNumber + 1}`, ...path]; if (x.callFrame.functionName === process.env.FROM) { const k = at.slice(0, 9).join(' < '); by.set(k, (by.get(k) ?? 0) + x.selfSize); } x.children.forEach((c) => walk(c, at)); })(profile.head, []); for (const [k, v] of [...by].sort((p, q) => q[1] - p[1]).slice(0, 5)) console.log((v / n / 1024).toFixed(1).padStart(8), k); }
await b.close(); site.close();
