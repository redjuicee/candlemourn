// Pictures of effects in motion. node src/fx/dev/shots.mjs <outDir> [demo=t1,t2,...] ... [--gl] [--size=960x600] [--tier=high]
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import chromium from '@sparticuz/chromium';
import { chromium as pw } from 'playwright-core';

const args = process.argv.slice(2), out = args.find((a) => !a.startsWith('--') && !a.includes('=')) ?? 'fx-shots';
const flag = (n, d) => args.find((a) => a.startsWith(`--${n}`))?.split('=')[1] ?? d, gl = args.includes('--gl');
const [w, h] = flag('size', '960x600').split('x').map(Number);
const jobs = args.filter((a) => !a.startsWith('--') && a.includes('=')).map((a) => { const [n, t] = a.split('='); return [n, t.split(',').map(Number)]; });
mkdirSync(out, { recursive: true });
const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error', optimizeDeps: { include: ['three/webgpu', 'three/tsl', 'three/addons/tsl/display/BloomNode.js', 'three/addons/utils/BufferGeometryUtils.js'] } });
await server.listen();
const url = `http://127.0.0.1:${server.httpServer.address().port}/src/fx/dev/index.html?offscreen&w=${w}&h=${h}&tm=${flag('tm', 'agx')}&tier=${flag('tier', 'high')}&zoom=${flag('zoom', '1')}${gl ? '&gl' : ''}${args.includes('--layers') ? '&layers' : ''}${flag('only') !== undefined ? `&only=${flag('only')}` : ''}`;
const browser = await pw.launch({ executablePath: await chromium.executablePath(), headless: true, env: { ...process.env, ...(flag('log') ? { DEBUG: 'pw:browser' } : {}) }, args: [...(flag('log') ? ['--enable-logging=stderr', '--v=0'] : []), '--no-sandbox', '--js-flags=--expose-gc', '--enable-precise-memory-info', '--enable-unsafe-webgpu', '--enable-features=Vulkan,WebGPU', '--use-webgpu-adapter=swiftshader', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: w, height: h } });
let bad = 0; const seen = new Set();
page.on('console', (m) => { const t = m.text(); if ((m.type() === 'error' || m.type() === 'warning') && !seen.has(t)) { seen.add(t); bad++; console.log(`[${m.type()}] ${t.slice(0, 1500)}`); } });
page.on('pageerror', (e) => { bad++; console.log('[page error]', e.message.slice(0, 1500)); });
await page.goto(url);
await page.waitForFunction('window.ready === true', null, { timeout: 180000 }).catch((e) => console.log('not ready:', e.message));
console.log('backend', await page.evaluate('fx.backend()'));
for (const [name, times] of jobs) {
  await page.evaluate((n) => window.fx.start(n), name);
  let at = 0;
  for (const t of times) {
    await page.evaluate((s) => window.fx.advance(s), t - at); at = t;
    writeFileSync(`${out}/${name}-${t.toFixed(2)}${gl ? '-gl' : ''}.png`, Buffer.from(await page.evaluate('fx.picture()'), 'base64'));
    if (args.includes('--layers')) console.log(name, t, 'layers per pixel', JSON.stringify(await page.evaluate('fx.layers()')));
    const b = await page.evaluate('fx.broken()');
    if (b.bad) { bad++; console.log('BROKEN PIXELS', name, t, JSON.stringify(b)); }
    if (!args.includes('--quiet')) console.log(name, t, JSON.stringify(await page.evaluate('fx.stats()')), 'peak <', b.peak);
  }
}
if (flag('cpu')) {
  await page.evaluate('fx.start("heavy")'); await page.evaluate('fx.cpu(150)');
  const cdp = await page.context().newCDPSession(page);
  for (let k = 0; k < 4; k++) console.log('garbage bytes per frame, mid-fight:', await page.evaluate('fx.garbage(1500)'));
  await cdp.send('HeapProfiler.enable'); await cdp.send('HeapProfiler.startSampling', { samplingInterval: 512, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  await page.evaluate('fx.garbage(1500)');
  const { profile } = await cdp.send('HeapProfiler.stopSampling'), sums = new Map();
  (function walk(n) { if (n.selfSize) { const k = `${n.callFrame.functionName || '(anonymous)'} ${n.callFrame.url.split('/').pop()}:${n.callFrame.lineNumber + 1}`; sums.set(k, (sums.get(k) ?? 0) + n.selfSize); } n.children.forEach(walk); })(profile.head);
  for (const [k, v] of [...sums].sort((a, b) => b[1] - a[1]).slice(0, 8)) console.log('  allocates', Math.round(v / 1500), 'bytes a frame in', k);
  await page.evaluate('fx.start("heavy")'); await page.evaluate('fx.cpu(60)'); console.log('cpu ms per frame, heavy (simulation stand-in included):', await page.evaluate('fx.cpu(200)'));
}
console.log(bad ? `${bad} problems` : 'clean');
await browser.close(); await server.close();
