// A visit to the real page on a line of a given speed, and what comes behind the title: how much is here when the door opens, when she goes in and when all of it is; whether the night ever
// had to stand still for somebody who was not here yet (Characters.lacks), and that every picture has its finest level in the end.
//   npx vite build && node bench/behind.mjs [--mbps 5] [--area weir] [--class sexton] [--out DIR for pictures] [--dist dist] [--at-once: presses "Go in" the moment it is there] [--webgl]
import { launch, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; };
const mbps = +opt('mbps', 5), site = await serve(opt('dist', 'dist')), browser = await launch(a.includes('--webgl')), page = await browser.newPage({ viewport: { width: 960, height: 540 } }), log = [];
page.on('pageerror', (e) => log.push(String(e.stack ?? e))); page.on('console', (m) => { if (m.type() === 'error' || /did not|could not|not everything|no worker/.test(m.text())) log.push(m.text().slice(0, 300)); });
const cdp = await page.context().newCDPSession(page), url = new Map(), came = []; let bytes = 0; const t0 = Date.now(), at = () => ((Date.now() - t0) / 1000).toFixed(1), mb = () => (bytes / 1e6).toFixed(2);
await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 30, downloadThroughput: (mbps * 1e6) / 8, uploadThroughput: 1e6 });
cdp.on('Network.requestWillBeSent', (e) => url.set(e.requestId, e.request.url)); cdp.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; const u = (url.get(e.requestId) ?? '').replace(site.url, '').replace('assets/', ''); if (/ktx2|glb|avif|webp/.test(u)) came.push(`${at()} ${u}`); });
await page.addInitScript(() => { localStorage.setItem('candlemourn.told.1', '{"told":true}'); window.__held = 0; });
const shot = async (n) => { if (!opt('out')) return; await page.evaluate(() => window.__cm?.advance(0)); await page.screenshot({ path: `${opt('out')}/${n}.png`, timeout: 240000 }); };
await page.goto(`${site.url}?tier=${opt('tier', 'low')}&mute&seed=${opt('seed', 3)}${opt('area') ? `&area=${opt('area')}` : ''}${opt('class') ? `&class=${opt('class')}` : ''}${a.includes('--webgl') ? '&webgl' : ''}`);
await page.waitForFunction(() => document.getElementById('loading')?.classList.contains('ready') || window.__cmError, null, { timeout: 400000, polling: 100 });
console.log(`door open after ${at()} s, ${mb()} MB in ${came.length} pictures and models`); await shot('1-door'); const doorAt = came.length;
await page.evaluate(() => { const see = () => { const { g, view } = window.candlemourn; if (view.crowd.lacks(g)) { if (g.tick > 0) window.__held++; else window.__before = (window.__before ?? 0) + 1; } }; setInterval(see, 100); });
if (!a.includes('--at-once')) await page.waitForTimeout(3000);
await page.evaluate(() => { for (const b of document.querySelectorAll('#loading button')) { b.click(); break; } });
await page.waitForFunction(() => window.candlemourn?.g.tick > 0 || document.querySelector('.goes.on'), null, { timeout: 240000, polling: 50 });
if (await page.evaluate(() => !!document.querySelector('.goes.on'))) { console.log(`the six asked after ${at()} s, ${mb()} MB`); await page.evaluate(() => { document.querySelector('.goes .one.mourner').click(); [...document.querySelectorAll('.goes footer button')].at(-1).click(); }); await page.waitForFunction(() => window.candlemourn?.g.tick > 0, null, { timeout: 240000, polling: 50 }); }
console.log(`she goes after ${at()} s, ${mb()} MB`); await shot('2-goes');
// She walks to the first lamp at once, as somebody in a hurry would.
await page.evaluate(() => { const { g, components: C } = window.candlemourn, T = C.Transform, p = g.player, l = g.dungeon.lamps[0]; g.ps.godMode = true; window.__walk = setInterval(() => { g.nav.requestPath(7, T.x[p], T.z[p], l.x, l.z, 0.45); const q = g.nav.path(7); for (let k = 0; k < q.count; k++) { const X = q.points[2 * k], Z = q.points[2 * k + 1]; if (Math.hypot(X - T.x[p], Z - T.z[p]) > 1.2) { g.input.aimX = X; g.input.aimZ = Z; g.input.held |= 1; g.input.pressed |= 1; break; } } }, 100); });
const whole = () => page.evaluate(() => { const { view } = window.candlemourn, big = (t) => t?.image?.width ?? 0, out = {}; for (const m of view.scene.children) if (/^crowd /.test(m.name)) out[m.name.slice(6)] = 1; return { bodies: Object.keys(out).length, missing: [...view.crowd.later(window.candlemourn.g).flat()].filter((id) => !view.crowd.rigs[id]), coarse: view.crowd.rough.length, still: view.crowd.still, atlas: document.documentElement.style.getPropertyValue('--atlas') !== '' }; });
// As long as something still comes: a busy computer that draws by itself needs minutes for what a card does in seconds. Two minutes with nothing new, and it is over.
for (let last = '', since = Date.now(); Date.now() - since < 120000;) { await page.waitForTimeout(1000); const w = await whole(), now = JSON.stringify([w, came.length]); if (!w.still && !w.coarse && w.atlas && !w.missing.length) break; if (now !== last) { last = now; since = Date.now(); if (a.includes('--list')) console.log(`${at()} s, ${mb()} MB, ${now}`); } }
console.log(`all of it after ${at()} s, ${mb()} MB`, JSON.stringify(await whole()));
const s = await page.evaluate(() => ({ held: (window.__held / 10).toFixed(1), before: ((window.__before ?? 0) / 10).toFixed(1), ticks: window.candlemourn.g.tick, lamps: window.candlemourn.g.level.lampsLit })); console.log(`stood still for somebody on the way: ${s.held} s (and ${s.before} s of the title and the first step went to somebody); ${s.ticks} steps, ${s.lamps} lamps`); await shot('3-all');
if (a.includes('--list')) console.log(came.map((c, i) => (i === doorAt ? `-- door --\n${c}` : c)).join('\n'));
if ((await whole()).missing.length) { console.log('FAILED: somebody never came'); process.exitCode = 1; }
if (log.length) console.log([...new Set(log)].slice(0, 8).join('\n'));
await browser.close(); site.close();
