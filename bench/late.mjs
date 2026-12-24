// What still comes over the line, and what the browser does besides, once a fight has begun: a page of the speed test on a first visit, at a chosen speed of the line.
// With CHROME=/path/to/chrome (bench/browser.mjs) it is a real card's first visit at high and 1920x1080, everything over 12 ms on any thread is listed, the graphics process too
// (CrGpuMain): that is where to look for the one long gap that a first visit has and a second has not.
//   npx vite build && node bench/late.mjs [--dist dist] [--over 12] [--mbps 50] [--q "bench=heavy&at=pouring"] [--seconds 20]
import { launch, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; };
const real = !!process.env.CHROME, site = await serve(opt('dist', 'dist')), browser = await launch(false);
try {
  const page = await browser.newPage({ viewport: { width: +opt('w', real ? 1920 : 160), height: +opt('h', real ? 1080 : 90) } }), cdp = await page.context().newCDPSession(page), t0 = Date.now(), at = () => ((Date.now() - t0) / 1000).toFixed(1), rows = [];
  await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 30, downloadThroughput: (+opt('mbps', 50) * 1e6) / 8, uploadThroughput: 1e6 });
  const names = new Map(); let open = false;
  cdp.on('Network.requestWillBeSent', (e) => names.set(e.requestId, [e.request.url.split('/').pop().slice(0, 60), at()])); cdp.on('Network.loadingFinished', (e) => { const n = names.get(e.requestId); if (n && (open || a.includes('--all'))) rows.push(`${n[1]} to ${at()} s  ${(e.encodedDataLength / 1024).toFixed(0)} KB  ${n[0]}`); });
  await page.addInitScript(() => { window.__tasks = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__tasks.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ entryTypes: ['longtask'] }); });
  await page.goto(`${site.url}?mute&seed=1207&tier=${opt('tier', real ? 'high' : 'low')}&${opt('q', 'bench=heavy&at=pouring')}`);
  await page.waitForFunction(() => window.__cm?.ready, null, { timeout: 240000, polling: 50 }); open = true; await cdp.send('Tracing.start', { transferMode: 'ReturnAsStream', categories: 'devtools.timeline,v8,gpu,blink.user_timing,disabled-by-default-v8.compile' }); console.log(`open at ${at()} s, ${names.size} asked for by then`);
  await page.waitForTimeout(+opt('seconds', 20) * 1000);
  const done = new Promise((ok) => cdp.once('Tracing.tracingComplete', ok)); await cdp.send('Tracing.end'); const { stream } = await done; let text = ''; for (;;) { const r = await cdp.send('IO.read', { handle: stream, size: 1 << 20 }); text += r.base64Encoded ? Buffer.from(r.data, 'base64').toString() : r.data; if (r.eof) break; }
  const ev = JSON.parse(text).traceEvents, first = Math.min(...ev.filter((e) => e.ts > 0).map((e) => e.ts)), names2 = new Map(ev.filter((e) => e.name === 'thread_name').map((e) => [`${e.pid}.${e.tid}`, e.args.name]));
  for (const e of ev.filter((e) => e.ph === 'X' && (e.tdur ?? e.dur) > +opt('over', 12) * 1000).sort((x, y) => x.ts - y.ts)) console.log(`  ${((e.ts - first) / 1e6).toFixed(2)} s  ${((e.tdur ?? e.dur) / 1000).toFixed(0)} ms of work, ${(e.dur / 1000).toFixed(0)} on the clock  ${names2.get(`${e.pid}.${e.tid}`)}  ${e.name} ${JSON.stringify(e.args).slice(0, 120)}`);
  console.log(rows.join('\n') || 'nothing came afterwards'); console.log('long tasks of the main thread, start and length in ms:', JSON.stringify((await page.evaluate(() => window.__tasks)).slice(-30)));
} finally { await browser.close(); site.close(); }
