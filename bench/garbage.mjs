// Garbage a frame for each hero in the heavy fight, by how much the heap grows: our own work (step and present), and with three.js. Beside it the
// milliseconds of a step and of a step with everything shown, the shortest of four counts: another program on the computer only makes them longer.
//   npx vite build && node bench/garbage.mjs [--class all|mourner|...] [--on abbey,weir,field,school,toll,quarry,orchard,gate] [--draw] [--q odd: with all of docs/NIGHTS.md in it, odd=few: with five kindnesses and three of the well-remembered] [--dist dist]
import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; };
const all = ['mourner', 'ringer', 'sexton', 'teller', 'bidder', 'eater'], who = opt('class', 'all'), site = await serve(opt('dist', 'dist')), browser = await launch(false), rows = {};
for (const at of opt('on', opt('area', 'abbey')).split(',')) for (const cls of who === 'all' ? all : who.split(',')) {
  const { page } = await open(browser, `${site.url}?still&bench&seed=1&tier=high&class=${cls}&${['abbey', 'weir', 'field', 'school', 'snow'].includes(at) ? 'area' : 'job'}=${at}&${opt('q', '')}`, 64, 36), cdp = await page.context().newCDPSession(page), used = async () => (await cdp.send('Runtime.getHeapUsage')).usedSize;
  await page.evaluate(() => { const P = window.GPURenderPassEncoder; if (P) for (const k of ['draw', 'drawIndexed']) P.prototype[k] = () => {}; });
  let ms = 0;
  const part = async (name, warm, n) => {
    // Code that is still being optimised makes objects of its numbers, so let the compiler finish.
    await page.evaluate(([k, m]) => window.__cm[k](m), [name, warm]);
    const seen = []; ms = Infinity;
    for (let i = 0; i < 4; i++) { await page.evaluate(() => globalThis.gc?.()); const before = await used(); ms = Math.min(ms, await page.evaluate(([k, m]) => window.__cm[k](m), [name, n])); seen.push(((await used()) - before - 3000) / n / 1024); }
    return seen.sort((p, q) => p - q);
  };
  const play = await part('playOnly', 3000, 500), whole = ms, step = await part('simulateOnly', 300, 500), stepped = ms, draw = a.includes('--draw') ? await part('drawOnly', 300, 100) : null;
  rows[`${at} ${cls}`] = { 'our own KB': +play[0].toFixed(1), 'worst of 4': +play[3].toFixed(1), 'of it the step': +step[0].toFixed(1), 'step ms': +stepped.toFixed(2), 'step and show ms': +whole.toFixed(2), ...(draw && { 'with three.js': +draw[0].toFixed(1) }) };
  console.log(at, cls, JSON.stringify(rows[`${at} ${cls}`])); await page.close();
}
console.table(rows); await browser.close(); site.close();
