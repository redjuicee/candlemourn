// Can she be told at a glance? Pictures of the thick of it, one after another out of one browser: 76 of the dead, all skills, with the interface.
//   npx vite build && node bench/clear.mjs /tmp/x [--on abbey,orchard] [--class bidder,teller] [--t 9,13] [--tier high] [--w 960 --h 540] [--q odd] [--dist dist]
import fs from 'node:fs'; import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, out = a[0], PLACES = ['abbey', 'weir', 'field', 'school', 'snow'], tier = opt('tier', 'high');
fs.mkdirSync(out, { recursive: true });
const site = await serve(opt('dist', 'dist')), browser = await launch(a.includes('--webgl'));
try {
  for (const at of opt('on', 'abbey').split(',')) for (const cls of opt('class', 'mourner,ringer,sexton,teller,bidder,eater').split(',')) {
    const { page, log } = await open(browser, `${site.url}?still&bench&ui&seed=1&class=${cls}&tier=${tier}&${PLACES.includes(at) ? `area=${at}` : `job=${at}`}${a.includes('--webgl') ? '&webgl' : ''}&${opt('q', '')}`, +opt('w', 960), +opt('h', 540));
    let was = 0;
    for (const t of opt('t', '9').split(',')) { await page.evaluate((s) => window.__cm.advance(s), +t - was); was = +t; await page.screenshot({ path: `${out}/${at}_${cls}_${tier}_${t}.png`, timeout: 120000 }); }
    console.log(at, cls, tier, [...new Set(log)].slice(0, 3).join('\n')); await page.close();
  }
} finally { await browser.close(); site.close(); }
