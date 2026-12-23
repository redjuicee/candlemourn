// Pictures of the habits of the later nights (data/habits.ts), one for each place: begun, half way through the sign, late in it, and as it lands.
//   npx vite build && node bench/habits.mjs /tmp/out [--dist dist] [--on abbey,weir,field,school,snow] [--tier medium]
import fs from 'node:fs'; import { launch, open, serve } from './browser.mjs'; import { habits } from './habits.page.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, out = a[0];
fs.mkdirSync(out, { recursive: true });
const site = await serve(opt('dist', 'dist')), browser = await launch(false);
try {
  for (const area of opt('on', 'abbey,weir,field,school,snow').split(',')) {
    const { page, log } = await open(browser, `${site.url}?still&ui&habits&tier=${opt('tier', 'medium')}&seed=3&area=${area}`, 1100, 620);
    const got = await habits(page, area, out);
    console.log(area, got, [...new Set(log)].slice(0, 5).join('\n')); await page.close();
  }
} finally { await browser.close(); site.close(); }
