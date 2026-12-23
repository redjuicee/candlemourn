// The peaks of our own garbage: the heavy fight in many short stretches, a sampler over each, and who made more in the heaviest of them than in the
// middle one. `garbage.mjs` keeps the least of four counts, which hides them. Build with --minify false for readable names.
//   npx vite build --minify false --outDir /tmp/dbg && node bench/peaks.mjs --dist /tmp/dbg [--class teller,eater] [--on snow,abbey] [--q "with=ringer"] [--n 24 stretches] [--of 250 frames] [--top 10] [--plain: count only] [--sum: also what all of them cost on average]
import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, AREAS = ['abbey', 'weir', 'field', 'school', 'snow'];
const site = await serve(opt('dist', 'dist')), browser = await launch(false), N = +opt('n', 24), OF = +opt('of', 250), TOP = +opt('top', 10), rows = {};
for (const at of opt('on', 'abbey').split(',')) for (const cls of opt('class', 'mourner,ringer,sexton,teller,bidder,eater').split(',')) {
  const { page } = await open(browser, `${site.url}?still&bench&seed=1&tier=high&class=${cls}&${AREAS.includes(at) ? 'area' : 'job'}=${at}&${opt('q', '')}`, 64, 36), cdp = await page.context().newCDPSession(page), seen = [];
  const used = async () => (await cdp.send('Runtime.getHeapUsage')).usedSize;
  await page.evaluate((n) => window.__cm.playOnly(n, true), +opt('warm', 3000));
  for (let i = 0; i < N; i++) {
    // First the honest count by how much the heap grows, then the same length again under the sampler.
    await page.evaluate(() => globalThis.gc?.()); const was = await used(); await page.evaluate((n) => window.__cm.playOnly(n, true), OF); const kb = ((await used()) - was - 3000) / OF / 1024;
    // Starting and stopping the sampler makes the browser compile anew, and the next count pays for that: --plain only counts.
    if (a.includes('--plain')) { seen.push({ kb, sum: 0, by: new Map() }); continue; }
    await cdp.send('HeapProfiler.startSampling', { samplingInterval: 512, includeObjectsCollectedByMinorGC: true, includeObjectsCollectedByMajorGC: true });
    await page.evaluate((n) => window.__cm.playOnly(n, true), OF);
    const { profile } = await cdp.send('HeapProfiler.stopSampling'), by = new Map(); let sum = 0;
    (function walk(x) { const k = `${x.callFrame.functionName || '(anonymous)'} ${x.callFrame.url.split('/').pop().slice(0, 4)}:${x.callFrame.lineNumber + 1}`; by.set(k, (by.get(k) ?? 0) + x.selfSize / OF / 1024); sum += x.selfSize / OF / 1024; x.children.forEach(walk); })(profile.head);
    seen.push({ kb, sum, by });
  }
  const kbs = seen.map((s) => s.kb).sort((p, q) => p - q), order = [...seen].sort((p, q) => q.sum - p.sum), names = new Set(seen.flatMap((s) => [...s.by.keys()])), part = (s, k) => s.by.get(k) ?? 0;
  const mid = (k) => seen.map((s) => part(s, k)).sort((p, q) => p - q)[N >> 1], most = (k) => Math.max(...seen.map((s) => part(s, k)));
  rows[`${at} ${cls}`] = { least: +kbs[0].toFixed(1), middle: +kbs[N >> 1].toFixed(1), most: +kbs[N - 1].toFixed(1), 'over 12': kbs.filter((k) => k > 12).length, 'over 14': kbs.filter((k) => k > 14).length };
  console.log(`\n${at} ${cls}: ${kbs.map((k) => k.toFixed(1)).join(' ')}\n  one after another, counted and then sampled: ${seen.map((s) => `${s.kb.toFixed(0)}/${s.sum.toFixed(0)}`).join(' ')}\n  sampled: ${order.map((s) => s.sum.toFixed(0)).join(' ')}\n  who has the highest single stretch over their own middle one (KB a frame: most, middle):`);
  for (const k of [...names].sort((p, q) => most(q) - mid(q) - most(p) + mid(p)).slice(0, TOP)) console.log(`   ${most(k).toFixed(1).padStart(6)} ${mid(k).toFixed(1).padStart(6)}  ${k}`);
  if (a.includes('--sum')) { console.log('  on average:'); const mean = (k) => seen.reduce((s, x) => s + part(x, k), 0) / N; for (const k of [...names].sort((p, q) => mean(q) - mean(p)).slice(0, TOP)) console.log(`   ${mean(k).toFixed(2).padStart(6)}  ${k}`); }
  await page.close();
}
console.table(rows); await browser.close(); site.close();
