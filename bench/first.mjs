// A first visit with a real mouse and keyboard: how long until the door opens and until she stands in it, what is fetched before and after,
// and whether whoever was picked is really there, with nothing made on the graphics card once she goes.
//   npx vite build && node bench/first.mjs [--class bidder] [--mbps 50] [--out /tmp/x.png] [--dist dist]
import { launch, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; };
const mbps = +opt('mbps', 50), cls = opt('class', 'bidder'), site = await serve(opt('dist', 'dist')), browser = await launch(a.includes('--webgl')), page = await browser.newPage({ viewport: { width: 960, height: 540 } }), log = [];
page.on('pageerror', (e) => log.push(String(e.stack ?? e))); page.on('console', (m) => { if (m.type() === 'error' || /did not|could not/.test(m.text())) log.push(m.text().slice(0, 300)); });
const cdp = await page.context().newCDPSession(page); let bytes = 0;
await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 30, downloadThroughput: (mbps * 1e6) / 8, uploadThroughput: 1e6 });
cdp.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; });
await page.addInitScript(() => { const made = (window.__made = []); for (const [P, names] of [[window.GPUDevice?.prototype, ['createRenderPipeline', 'createRenderPipelineAsync', 'createShaderModule', 'createTexture', 'createBuffer']]]) if (P) for (const n of names) { const f = P[n]; P[n] = function (d) { made.push([performance.now(), n, d.label ?? '']); return f.call(this, d); }; } });
const t0 = Date.now(), at = () => ((Date.now() - t0) / 1000).toFixed(1), mb = () => (bytes / 1e6).toFixed(1);
await page.goto(`${site.url}?tier=${opt('tier', 'low')}${a.includes('--webgl') ? '&webgl' : ''}&mute`);
await page.waitForFunction(() => document.getElementById('loading')?.classList.contains('ready') || window.__cmError, null, { timeout: 240000, polling: 50 });
console.log(`door open after ${at()} s, ${mb()} MB`);
await page.keyboard.press('Enter');
await page.waitForSelector(`.goes.on .one.${cls}`, { timeout: 20000 });
await page.click(`.goes .one.${cls}`); console.log(`${cls} picked after ${at()} s, ${mb()} MB`);
await page.keyboard.press('Enter'); const asked = Date.now();
await page.waitForFunction(() => window.__cm?.g.tick > 0, null, { timeout: 60000, polling: 20 });
console.log(`she goes ${((Date.now() - asked) / 1000).toFixed(1)} s later, ${mb()} MB`);
const from = await page.evaluate(() => performance.now()); await page.waitForTimeout(8000);
console.log(JSON.stringify(await page.evaluate((from) => { const cm = window.__cm, late = window.__made.filter((m) => m[0] > from); return { cls: cm.g.ps.cls, model: window.candlemourn.components.Model.id[cm.g.player], drawn: cm.crowd.onScreen(cm.g.player), bodies: cm.crowd.rigs.filter(Boolean).length, tick: cm.g.tick, made: late.length, what: [...new Set(late.map((m) => `${m[1]} ${m[2]}`))].slice(0, 8), pictures: getComputedStyle(document.documentElement).getPropertyValue('--atlas').length > 0, kind: getComputedStyle(document.documentElement).getPropertyValue('--kind').length > 0 }; }, from)), `${mb()} MB in all`);
if (opt('out')) { await page.evaluate(() => window.__cm.advance(0.1)); await page.screenshot({ path: opt('out') }); }
if (log.length) console.log([...new Set(log)].slice(0, 6).join('\n'));
await browser.close(); site.close();
