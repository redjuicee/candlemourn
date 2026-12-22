// The performance contract as a test. Plays the scripted fight against 60 enemies and fails when a promise is broken.
//   npx vite build && node bench/run.mjs [--tier high|medium|low] [--seconds 20] [--webgl] [--q "..."] [--w 1920 --h 1080]
// On a computer with a graphics card, point CHROME at an installed Chrome:
//   CHROME="C:/Program Files/Google/Chrome/Application/chrome.exe" node bench/run.mjs
// Without a graphics card the frame times mean nothing, and the report says so: only the budgets
// (draw calls, triangles, memory), the fight itself and the garbage check are judged.
// The rules are those of the test in the page (?bench=heavy), in src/engine/verdict.ts.
import { launch, open, serve } from './browser.mjs';
import { report, summarise } from '../src/engine/verdict.ts';
import fs from 'node:fs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, has = (k) => a.includes(`--${k}`);
const BYTES_PER_FRAME = 16384;
const real = !!process.env.CHROME, seconds = +opt('seconds', real ? 30 : 20), tier = opt('tier', 'high');
// Software rendering of 1080p takes seconds a frame; a small picture gives the same calls, triangles and main-thread work.
const w = +opt('w', real ? 1920 : 480), h = +opt('h', real ? 1080 : 270);
const site = await serve(opt('dist', 'dist')), browser = await launch(has('webgl')), f = (n, d = 1) => (Number.isFinite(n) ? n.toFixed(d) : 'n/a');
let failed = false;
try {
  const { page, log } = await open(browser, `${site.url}?bench&seed=1&tier=${tier}${has('webgl') ? '&webgl' : ''}${opt('q') ? `&${opt('q')}` : ''}`, w, h);
  // Let the crowd close in and the dynamic resolution settle, clear the garbage of loading, then record.
  await page.evaluate((warm) => new Promise((r) => setTimeout(r, warm)), real ? 5000 : 2000);
  await page.evaluate((s) => { globalThis.gc?.(); window.__cm.bench.start(s, window.__cm.g); }, seconds);
  await page.waitForFunction(() => !window.__cm.bench.running, null, { timeout: (seconds + 120) * 1000, polling: 500 });
  const raw = await page.evaluate(() => window.__cm.bench.raw(window.__cm.about(window.__cm.info.name, 0))), s = summarise(raw);
  // The young heap is set to 128 MB, so nothing is collected during these loops and growth is exactly what was allocated.
  const cdp = await page.context().newCDPSession(page), used = async () => (await cdp.send('Runtime.getHeapUsage')).usedSize;
  await page.evaluate(() => window.__cm.view.renderer.setAnimationLoop(null));
  const part = async (name, warm, n) => {
    // Unoptimised code boxes numbers, so let the compiler finish first and take the best of three.
    await page.evaluate(([k, m]) => window.__cm[k](m), [name, warm]);
    let best = { ms: Infinity, bytes: Infinity };
    for (let i = 0; i < 3; i++) { await page.evaluate(() => globalThis.gc?.()); const before = await used(), t = await page.evaluate(([k, m]) => window.__cm[k](m), [name, n]), bytes = Math.max(0, (await used()) - before - 3000) / n; best = { ms: Math.min(best.ms, t), bytes: Math.min(best.bytes, bytes) }; }
    return best;
  };
  const parts = { sim: await part('simulateOnly', 4000, 600), present: await part('presentOnly', 1500, 300), draw: await part('drawOnly', 4, 6) };
  const bytes = parts.sim.bytes + parts.present.bytes, lean = bytes < BYTES_PER_FRAME;
  fs.mkdirSync('bench/out', { recursive: true });
  const file = `bench/out/bench-${s.tier}-${s.backend.replace(' ', '')}-${Date.now()}.json`;
  fs.writeFileSync(file, JSON.stringify({ when: new Date().toISOString(), ...s, parts, raw: { ms: raw.ms, cpu: raw.cpu, gpu: raw.gpu } }, null, 1));
  // A renderer on the processor draws a few frames a second, so the script may not reach every skill in time.
  failed = !lean || s.checks.some((c) => !c.ok) || (!s.software && s.verdict !== 'pass');
  console.log(`\n${report(s)}\n`);
  for (const c of s.checks) console.log(`${c.ok ? 'pass' : 'FAIL'}  ${c.name.padEnd(30)} ${c.value} (${c.limit})`);
  console.log(`${lean ? 'pass' : 'FAIL'}  ${'garbage of our own a frame'.padEnd(30)} ${(bytes / 1024).toFixed(2)} KB (under 16 KB): step ${f(parts.sim.bytes, 0)} B, present ${f(parts.present.bytes, 0)} B; three.js adds ${(parts.draw.bytes / 1024).toFixed(0)} KB a draw`);
  console.log(`  -   ${'main thread, one of each'.padEnd(30)} step ${f(parts.sim.ms, 2)}, present ${f(parts.present.ms, 2)}, draw ${f(parts.draw.ms, 2)} ms`);
  if (log.length) { console.log(`\n${log.length} browser warnings:`); console.log([...new Set(log)].slice(0, 6).join('\n')); }
  console.log(`\n${failed ? 'FAILED' : s.software ? 'BUDGETS PASSED, frame rate not measured' : 'PASSED'}  ${file}`);
} finally { await browser.close(); site.close(); }
process.exit(failed ? 1 : 0);
