// Treats the game badly and checks that it copes: a missing file, a line that goes dead, a window dragged
// about, odd shapes and scalings, a crowd that falls all at once, a hidden tab, a lost graphics card, storage that is forbidden or full, an hour away. Pictures of the odd shapes go to bench/out.
//   npx vite build && node bench/rough.mjs [--webgl] [--only shapes,lost]
import fs from 'node:fs';
import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, gl = a.includes('--webgl'), only = opt('only')?.split(',');
const site = await serve(opt('dist', 'dist')), browser = await launch(gl), q = `seed=1&tier=low${gl ? '&webgl' : ''}`; let bad = 0;
const say = (name, ok, more = '') => { if (!ok) bad++; console.log(`${ok ? 'pass' : 'FAIL'}  ${name.padEnd(34)} ${more}`); };
const part = async (name, f) => { if (only && !only.includes(name)) return; try { await f(); } catch (e) { say(name, false, String(e).split('\n')[0]); } };
const words = async (page, ms) => { await page.waitForSelector('#trouble p', { timeout: ms }); return page.evaluate(() => ({ text: document.querySelector('#trouble p').textContent, button: document.querySelector('#trouble button')?.textContent })); };
fs.mkdirSync('bench/out', { recursive: true });

await part('missing', async () => {
  for (const [name, glob, how] of [['a file that is not there', '**/kit.glb', (r) => r.fulfill({ status: 404, body: '' })], ['a file that fails', '**/char/mourner.glb', (r) => r.abort()], ['a line that goes dead', '**/tex/normal.ktx2', () => {}]]) {
    const page = await browser.newPage({ viewport: { width: 480, height: 270 } }); await page.route(glob, how);
    await page.goto(`${site.url}?${q}`); const w = await words(page, 120000); say(name, /did not arrive/.test(w.text) && !!w.button, w.text); await page.close();
  }
});
await part('late', async () => {
  // The code itself comes slowly: the title has to say so, and then go on.
  const page = await browser.newPage({ viewport: { width: 480, height: 270 } }); await page.route('**/main-*.js', async (r) => { await new Promise((ok) => setTimeout(ok, 14000)); await r.continue(); });
  await page.goto(`${site.url}?${q}`, { waitUntil: 'commit' }); await page.waitForFunction(() => /slow/.test(document.getElementById('loading-text')?.textContent ?? ''), null, { timeout: 20000 });
  say('the code comes late', true, await page.evaluate(() => document.getElementById('loading-text').textContent)); await page.close();
});
await part('window', async () => {
  const { page, log } = await open(browser, `${site.url}?bench&${q}`, 640, 360);
  for (let i = 0; i < 24; i++) await page.setViewportSize({ width: 320 + ((i * 97) % 500), height: 240 + ((i * 61) % 300) });
  await page.setViewportSize({ width: 700, height: 300 }); await page.waitForTimeout(4000);
  const r = await page.evaluate(() => { const c = document.getElementById('view'), cm = window.__cm, k = cm.view.camera; return { w: c.width, h: c.height, aspect: k.aspect, iw: innerWidth, ih: innerHeight, tick: cm.g.tick }; });
  await page.waitForTimeout(2500); const later = await page.evaluate(() => window.__cm.g.tick);
  say('window dragged about', r.w === r.iw && r.h === r.ih && Math.abs(r.aspect - r.w / r.h) < 0.01 && later > r.tick && !log.some((l) => /exception|^error/.test(l)), JSON.stringify(r)); if (log.length) console.log(log.slice(0, 3).join('\n'));
  await page.close();
});
await part('shapes', async () => {
  for (const [name, width, height, deviceScaleFactor] of [['very wide', 1680, 480, 1], ['very tall', 420, 800, 1], ['zoom 50%', 1920, 1080, 0.5], ['zoom 200%', 480, 270, 2]]) {
    const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor }), page = await ctx.newPage();
    await page.goto(`${site.url}?still&ui&${q}`); await page.waitForFunction(() => window.__cm?.ready || window.__cmError, null, { timeout: 240000, polling: 300 });
    await page.evaluate(() => window.__cm.advance(2)); const file = `bench/out/rough-${name.replace(/\W+/g, '-')}.png`; await page.screenshot({ path: file, timeout: 120000 });
    const r = await page.evaluate(() => { const c = document.getElementById('view'), out = [...document.querySelectorAll('#ui .hud .skill')].filter((e) => { const b = e.getBoundingClientRect(); return b.left < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1; }).length; return { w: c.width, h: c.height, out }; });
    say(name, r.w === Math.round(width * deviceScaleFactor) && r.h === Math.round(height * deviceScaleFactor) && r.out === 0, `${JSON.stringify(r)} ${file}`); await ctx.close();
  }
});
await part('crowd', async () => {
  // Far more than there are places for, and most of them finished by one blow: nobody still standing may go missing.
  const { page } = await open(browser, `${site.url}?still&scene=arena&crowd=0&${q}`, 320, 180);
  const r = await page.evaluate(async () => {
    const cm = window.__cm, { g, crowd } = cm, C = window.candlemourn.components, made = [], x = cm.T.x[g.player], z = cm.T.z[g.player]; g.ps.godMode = true;
    for (let k = 0; k < 170; k++) { const e = cm.spawnEnemy(g, 1 + (k % 4), x + Math.cos(k * 2.4) * (2 + Math.sqrt(k) * 0.8), z + Math.sin(k * 2.4) * (2 + Math.sqrt(k) * 0.8), 0, -1, 'idle', 1); if (e >= 0) made.push(e); } const refs = new Map(made.map((e) => [e, g.world.ref(e)]));
    await cm.tick(false, false);
    // The first born hold the lowest numbers, so they are the ones to fall.
    for (const e of made.slice(0, 80)) { C.Health.hp[e] = 0; g.world.add(e, C.Corpse); C.Corpse.t[e] = 0; }
    await cm.tick(false, false);
    const up = made.slice(80).filter((e) => g.world.deref(refs.get(e)) === e && !g.world.has(e, C.Corpse) && Math.hypot(cm.T.x[e] - x, cm.T.z[e] - z) < 20);
    return { up: up.length, missing: up.filter((e) => !crowd.onScreen(e)).length, drawn: crowd.visible, her: crowd.onScreen(g.player) };
  });
  say('eighty fall in one blow', r.up > 60 && r.missing === 0 && r.her, JSON.stringify(r)); await page.close();
});
await part('hidden', async () => {
  const { page } = await open(browser, `${site.url}?bench&${q}`, 320, 180);
  const state = () => page.evaluate(() => ({ t: window.__cm.g.time, scale: window.__cm.drs.scale, bench: window.__cm.bench.interrupted }));
  await page.waitForTimeout(1500); const before = await state();
  // The page stands still for four seconds, as a hidden or throttled tab does.
  await page.evaluate(() => { const end = performance.now() + 4000; while (performance.now() < end); }); await page.waitForTimeout(600);
  const after = await state(); say('stood still for four seconds', after.t - before.t < 1.5 && after.scale >= before.scale - 0.05, `the game went on by ${(after.t - before.t).toFixed(2)} s, scale ${before.scale.toFixed(2)} to ${after.scale.toFixed(2)}`); await page.close();
});
await part('lost', async () => {
  const { page } = await open(browser, `${site.url}?bench&${q}`, 320, 180);
  await page.evaluate((webgl) => { const r = window.__cm.view.renderer; if (webgl) r.backend.gl.getExtension('WEBGL_lose_context').loseContext(); else r.onDeviceLost({ api: 'WebGPU', message: 'test', reason: null }); }, gl);
  const w = await words(page, 10000); say('graphics card lost', /graphics card/.test(w.text) && !!w.button, w.text);
  await page.screenshot({ path: 'bench/out/rough-lost.png' }); await page.click('#trouble button'); await page.waitForFunction(() => !document.getElementById('trouble'), null, { timeout: 15000 }); say('trying again reloads', true); await page.close();
});
// The real page, as somebody has it who comes for the first time: past the title, and into the first night.
const inside = (page) => page.waitForFunction(() => window.__cmError || (window.__cm?.ready && window.__cm.g.tick > 5), null, { timeout: 240000, polling: 200 });
const firstNight = async (page, more = '') => { await page.goto(`${site.url}?${q}&class=ringer${more}`); await page.locator('button.start').click({ timeout: 240000 }); await inside(page); };
await part('kept', async () => {
  // The browser forbids storage altogether, or has no room left: the night after this one has to come all the same, with whoever went in.
  for (const [name, how] of [['storage forbidden', () => { for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(window, k, { get() { throw new DOMException('no', 'SecurityError'); } }); }],
    ['storage full', () => { Storage.prototype.setItem = () => { throw new DOMException('no', 'QuotaExceededError'); }; }]]) {
    const ctx = await browser.newContext({ viewport: { width: 320, height: 180 } }), page = await ctx.newPage(), wrong = []; page.on('pageerror', (e) => wrong.push(String(e))); await page.addInitScript(how);
    await firstNight(page);
    const was = await page.evaluate(async () => { const cm = window.__cm, { g } = cm; g.ps.godMode = true; g.commands.finishCandle(); for (let k = 0; k < 40 && g.level.state !== 'ended'; k++) for (let i = 0; i < 60; i++) await cm.tick(false, false); window.__old = 1; const r = { night: g.home.night, done: g.home.nightsDone, state: g.level.state, said: g.home.saveFailed }; setTimeout(() => g.commands.nextNight(), 50); return r; });
    await page.waitForFunction(() => !window.__old, null, { timeout: 60000 }); await inside(page);
    const now = await page.evaluate(() => { const { g } = window.__cm; return { night: g.home.night, cls: g.ps.cls, title: !!document.querySelector('#loading:not(.done)') }; });
    say(name, was.state === 'ended' && was.said === 1 && now.night === was.night + 1 && now.cls === 1 && !now.title && !wrong.length, `${JSON.stringify(was)} ${JSON.stringify(now)} ${wrong[0] ?? ''}`); await ctx.close();
  }
});
await part('hour', async () => {
  // Away for an hour in another tab: no frames, no workers' answers taken, the clock an hour on when it comes back.
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } }), wrong = []; page.on('pageerror', (e) => wrong.push(String(e)));
  await page.addInitScript(() => { const now = performance.now.bind(performance), raf = window.requestAnimationFrame.bind(window), date = Date.now; let ahead = 0; performance.now = () => now() + ahead; Date.now = () => date() + ahead; window.requestAnimationFrame = (f) => raf((t) => f(t + ahead)); window.__later = (ms) => { ahead += ms; }; let hid = false; Object.defineProperty(document, 'hidden', { get: () => hid }); window.__hide = (h) => { hid = h; document.dispatchEvent(new Event('visibilitychange')); }; });
  await firstNight(page); const state = () => page.evaluate(() => { const { g, drs } = window.__cm; return { t: g.time, hp: window.__cm.H.hp[g.player], scale: drs.scale, x: window.__cm.T.x[g.player], paused: document.body.className }; });
  await page.waitForTimeout(1500); const before = await state(); await page.evaluate(() => { window.__hide(true); window.__later(3600e3); }); await page.waitForTimeout(200); await page.evaluate(() => window.__hide(false)); await page.waitForTimeout(1500); const after = await state();
  say('an hour in another tab', !wrong.length && after.t - before.t < 3 && after.hp >= before.hp && after.scale >= before.scale - 0.05, `the game went on by ${(after.t - before.t).toFixed(2)} s ${wrong[0] ?? ''}`); await page.close();
});
await part('later', async () => {
  // What comes behind the open door never comes: the finest stone, the keepsakes' pictures, the others who may be picked, the next place.
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } }), wrong = []; page.on('pageerror', (e) => wrong.push(String(e)));
  await page.route(/_fine\.ktx2|normal_fine|orm_fine|icons\/(atlas|ways)\.webp|icons\/kind/, (r) => r.abort()); await firstNight(page); await page.waitForTimeout(4000);
  const r = await page.evaluate(() => ({ tick: window.__cm.g.tick, trouble: document.querySelector('#trouble p')?.textContent ?? null })); await page.waitForTimeout(2000); const tick = await page.evaluate(() => window.__cm.g.tick);
  say('nothing comes behind the door', !wrong.length && tick > r.tick && !r.trouble, `${JSON.stringify(r)} ${wrong[0] ?? ''}`); await page.close();
});
await browser.close(); site.close(); console.log(bad ? `FAILED: ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
