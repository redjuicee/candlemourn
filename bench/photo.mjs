// The photo key as a player has it (engine/photo.ts): goes in, takes a picture, comes back. Build first.   node bench/photo.mjs <outdir> [--webgl] [--nopics: only the kept one] [--dist dist]
import { launch, serve } from './browser.mjs';
import fs from 'node:fs';
const a = process.argv.slice(2), out = a[0] ?? '/tmp/photo'; fs.mkdirSync(out, { recursive: true });
const site = await serve(a.includes('--dist') ? a[a.indexOf('--dist') + 1] : 'dist'), browser = await launch(a.includes('--webgl')); let bad = 0;
const ok = (what, is, more = '') => { if (!is) bad++; console.log(is ? 'ok  ' : 'BAD ', what, more); };
try {
  const page = await browser.newPage({ viewport: { width: 400, height: 225 }, acceptDownloads: true }), log = [];
  await page.addInitScript(() => localStorage.setItem('candlemourn.told.1', JSON.stringify({ told: true })));
  page.on('pageerror', (e) => log.push(String(e.stack ?? e)));
  await page.goto(`${site.url}?tier=low&mute&seed=3&scale=0.6&class=mourner${a.includes('--webgl') ? '&webgl' : ''}`);
  await page.waitForFunction(() => document.getElementById('loading')?.classList.contains('ready') || window.__cmError, null, { timeout: 240000, polling: 200 });
  await page.evaluate(() => document.querySelector('#loading .start').click());
  await page.waitForFunction(() => window.__cm.g.time > 0.6 && document.getElementById('ui').innerText.length > 5, null, { timeout: 90000 }); await page.waitForTimeout(1000);
  const now = () => page.evaluate(() => { const { g, rig } = window.__cm; return { time: g.time, aside: [rig.asideX, rig.asideZ], eye: rig.eye, ui: getComputedStyle(document.getElementById('ui')).opacity, on: document.body.classList.contains('photo') }; });
  await page.keyboard.press('KeyP'); await page.waitForTimeout(700); const one = await now(); await page.waitForTimeout(2500); const two = await now();
  ok('P hides the rest', one.on && one.ui === '0'); ok('time stands still', one.time === two.time, one.time.toFixed(2));
  await page.mouse.move(200, 120); await page.mouse.down(); await page.mouse.move(250, 95, { steps: 4 }); await page.mouse.up(); await page.mouse.wheel(0, -100); await page.waitForTimeout(500);
  const three = await now(); ok('a drag and the wheel move the eye', Math.hypot(...three.aside) > 0.5 && three.eye < 1, JSON.stringify(three)); ok('and she stays', three.time === one.time);
  const [file] = await Promise.all([page.waitForEvent('download', { timeout: 90000 }), page.keyboard.press('Enter')]); await file.saveAs(`${out}/kept.png`);
  ok('Enter keeps a file', fs.statSync(`${out}/kept.png`).size > 9000, `${file.suggestedFilename()} ${fs.statSync(`${out}/kept.png`).size}`);
  await page.waitForTimeout(400); if (!a.includes('--nopics')) await page.screenshot({ path: `${out}/page.png`, timeout: 120000 });
  await page.keyboard.press('Escape'); await page.waitForTimeout(3000); const four = await now(); ok('Esc goes back, and not to the pause', !four.on && four.ui === '1' && four.eye === 1 && four.time > one.time, JSON.stringify(four));
  // With a key of one's own, and P doing something else.
  await page.evaluate(() => window.dispatchEvent(new Event('blur'))); await page.waitForTimeout(500); await page.keyboard.press('KeyP'); await page.waitForTimeout(300); ok('not while a page is open', !(await now()).on);
  if (log.length) { bad++; console.log(log.slice(0, 5).join('\n')); }
} finally { await browser.close(); site.close(); }
process.exit(bad ? 1 : 0);
