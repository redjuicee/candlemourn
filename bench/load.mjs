// How much is downloaded and how long a new visitor waits, at a given speed of their line.
//   npx vite build && node bench/load.mjs [--mbps 50] [--ping 30] [--tier low] [--area weir|field] [--rest: and what comes behind the door] [--dist dist]
// "Everything is here" is the line's part of the wait and hardly the computer's. The times after the download include compiling shaders and preparing on this computer. Without a
// graphics card that part says little about a player's.
import { launch, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; };
const mbps = +opt('mbps', 50), site = await serve(opt('dist', 'dist')), browser = await launch(false), page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const cdp = await page.context().newCDPSession(page), files = new Map(); let total = 0, times = new Map(), first = 0, last = 0;
await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: +opt('ping', 30), downloadThroughput: (mbps * 1e6) / 8, uploadThroughput: 1e6 });
const url = new Map(); cdp.on('Network.requestWillBeSent', (e) => { first ||= e.timestamp; url.set(e.requestId, e.request.url); });
cdp.on('Network.loadingFinished', (e) => { const u = (url.get(e.requestId) ?? '?').replace(site.url, '').split('?')[0] || 'index.html'; total += e.encodedDataLength; if (!u.startsWith('blob:')) last = e.timestamp - first; files.set(u, (files.get(u) ?? 0) + e.encodedDataLength); times.set(u, (times.get(u) ?? 0) + 1); });
await page.addInitScript(() => {
  window.__t = {}; const mark = (k) => { window.__t[k] ??= performance.now(); };
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.name === 'first-contentful-paint') window.__t.paint = e.startTime; }).observe({ type: 'paint', buffered: true });
  new MutationObserver(() => { const el = document.getElementById('loading'); if (el?.classList.contains('dressed')) mark('title'); if (el?.classList.contains('ready')) mark('playable'); const t = document.getElementById('loading-text')?.textContent; if (t && !(t in (window.__says ??= {}))) window.__says[t] = Math.round(performance.now()); }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
});
const unused = new Set(); page.on('console', (m) => { const f = /resource \S+?\/(assets\/\S+) was preloaded/.exec(m.text()); if (f) unused.add(f[1]); });
await page.goto(`${site.url}?tier=${opt('tier', 'low')}&seed=1&area=${opt('area', 'abbey')}`, { timeout: 120000 });
await page.waitForFunction(() => window.__t.playable, null, { timeout: 300000, polling: 200 });
const door = total, many = files.size, here = last;
if (a.includes('--rest')) { await page.waitForLoadState('networkidle').catch(() => {}); await page.waitForTimeout(12000); }
const { t, says } = await page.evaluate(() => ({ t: window.__t, says: window.__says }));
await browser.close(); site.close();
const twice = [...files].filter(([, n]) => n > 0);
console.log(`${(door / 1e6).toFixed(2)} MB in ${many} files at ${mbps} Mbit/s${a.includes('--rest') ? `, ${(total / 1e6).toFixed(2)} MB with all that comes behind the open door, in ${twice.length} files` : ''}`);
console.log(`first paint ${(t.paint / 1000).toFixed(1)} s, title and candle ${(t.title / 1000).toFixed(1)} s, everything for the door is here ${here.toFixed(1)} s, playable ${(t.playable / 1000).toFixed(1)} s`);
console.log(JSON.stringify(says));
for (const [f, n] of times) if (n > 1 && !f.startsWith('blob:')) console.log(`FETCHED ${n} TIMES: ${f}`);
for (const f of files.keys()) if (unused.has(f)) console.log(`FETCHED FOR NOTHING: ${f}`);
for (const [f, n] of twice.sort((x, y) => y[1] - x[1]).slice(0, +opt("top", 14))) console.log(`  ${(n / 1024).toFixed(0).padStart(6)} KB  ${f}`);
