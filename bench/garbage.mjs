// Garbage a frame for each hero in the heavy fight, by how much the heap grows: our own work (step and present), and with three.js.
//   npx vite build && node bench/garbage.mjs [--class all|mourner|...] [--area weir|field] [--draw] [--q odd: with all of docs/NIGHTS.md in it, odd=few: with five kindnesses and three of the well-remembered] [--dist dist]
import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; };
const all = ['mourner', 'ringer', 'sexton', 'teller', 'bidder', 'eater'], who = opt('class', 'all'), site = await serve(opt('dist', 'dist')), browser = await launch(false), rows = {};
for (const cls of who === 'all' ? all : [who]) {
  const { page } = await open(browser, `${site.url}?still&bench&seed=1&tier=high&class=${cls}&area=${opt('area', 'abbey')}&${opt('q', '')}`, 64, 36), cdp = await page.context().newCDPSession(page), used = async () => (await cdp.send('Runtime.getHeapUsage')).usedSize;
  await page.evaluate(() => { const P = window.GPURenderPassEncoder; if (P) for (const k of ['draw', 'drawIndexed']) P.prototype[k] = () => {}; });
  const part = async (name, warm, n) => {
    // Code that is still being optimised makes objects of its numbers, so let the compiler finish.
    await page.evaluate(([k, m]) => window.__cm[k](m), [name, warm]);
    const seen = [];
    for (let i = 0; i < 4; i++) { await page.evaluate(() => globalThis.gc?.()); const before = await used(); await page.evaluate(([k, m]) => window.__cm[k](m), [name, n]); seen.push(((await used()) - before - 3000) / n / 1024); }
    return seen.sort((p, q) => p - q);
  };
  const play = await part('playOnly', 3000, 500), step = await part('simulateOnly', 300, 500), draw = a.includes('--draw') ? await part('drawOnly', 300, 100) : null;
  rows[cls] = { 'our own KB': +play[0].toFixed(1), 'worst of 4': +play[3].toFixed(1), 'of it the step': +step[0].toFixed(1), ...(draw && { 'with three.js': +draw[0].toFixed(1) }) };
  await page.close();
}
console.table(rows); await browser.close(); site.close();
