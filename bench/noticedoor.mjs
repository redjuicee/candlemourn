// The paper on the inside of the door at home: from the hearth, close by, its page, and after it has been read. Build with NOTICE_OPEN first: node bench/noticedoor.mjs <outdir> [dist]
import { launch, open, serve } from './browser.mjs';
import fs from 'node:fs'; fs.mkdirSync(process.argv[2], { recursive: true });
const site = await serve(process.argv[3] ?? 'dist'), browser = await launch(false), out = process.argv[2];
try { const { page, log } = await open(browser, `${site.url}?still&ui&night=7&seed=3&tier=medium`, 1280, 720);
  const at = (dx, dz, s) => page.evaluate(async ([dx, dz, s]) => { const cm = window.__cm, { g, T } = cm, m = g.dungeon.home.mat; g.home.told = 6; for (let i = 0; i < s * 60; i++) { T.x[g.player] = T.px[g.player] = m.x + dx; T.z[g.player] = T.pz[g.player] = m.z + dz; cm.playOnly(1); } await cm.advance(0.05); return [g.home.inside, g.time]; }, [dx, dz, s]);
  const shot = async (n) => { await page.waitForTimeout(700); await page.screenshot({ path: `${out}/${n}.png`, timeout: 90000 }); console.log(n, new Date().toISOString()); };
  console.log(await at(-1, 5, 4.5)); await shot('far'); await at(0, 1.2, 5); await shot('near'); await page.keyboard.press('KeyF'); await shot('paper');
  await page.keyboard.press('Escape'); await page.evaluate(() => { window.__cm.g.home.register.counts['notice.told'] = 1; }); await at(0, 1.2, 1); await shot('told');
  if (log.length) console.log(log.slice(0, 5).join('\n'));
} finally { await browser.close(); site.close(); }
