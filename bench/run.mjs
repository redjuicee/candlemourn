// The performance contract as a test. Plays the scripted heavy fight and fails when a target is missed.
//   npx vite build && node bench/run.mjs [--tier high|medium|low] [--seconds 20] [--webgl] [--q "..."] [--w 1920 --h 1080]
// On a computer with a graphics card, point CHROME at an installed Chrome:
//   CHROME="C:/Program Files/Google/Chrome/Application/chrome.exe" node bench/run.mjs
// Without a graphics card the frame times mean nothing, and the report says so: only the budgets
// (draw calls, triangles, memory), the main-thread time and the allocation check are judged.
import { launch, open, serve } from './browser.mjs';
import fs from 'node:fs'; import os from 'node:os';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, has = (k) => a.includes(`--${k}`);
const LIMIT = { p95: 16.7, max: 33, calls: 300, triangles: 1.5e6, memoryMB: 1024, cpuP95: 8, bytesPerFrame: 16384 };
const real = !!process.env.CHROME, seconds = +opt('seconds', real ? 30 : 20), tier = opt('tier', 'high');
// Software rendering of 1080p takes seconds a frame; a small picture gives the same calls, triangles and main-thread work.
const w = +opt('w', real ? 1920 : 480), h = +opt('h', real ? 1080 : 270);
const site = await serve(opt('dist', 'dist')), browser = await launch(has('webgl'));
const pct = (v, p) => { const s = [...v].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : NaN; }, f = (n, d = 1) => (Number.isFinite(n) ? n.toFixed(d) : 'n/a');
let failed = false;
try {
  const { page, log } = await open(browser, `${site.url}?bench&seed=1&tier=${tier}${has('webgl') ? '&webgl' : ''}${opt('q') ? `&${opt('q')}` : ''}`, w, h);
  // Let the crowd close in and the dynamic resolution settle, clear the garbage of loading, then record.
  await page.evaluate((warm) => new Promise((r) => setTimeout(r, warm)), real ? 5000 : 2000);
  await page.evaluate((s) => { globalThis.gc?.(); window.__cm.bench.start(s); }, seconds);
  await page.waitForFunction(() => !window.__cm.bench.running, null, { timeout: (seconds + 120) * 1000, polling: 500 });
  const r = await page.evaluate(() => ({ ...window.__cm.bench.result(), info: window.__cm.info, tier: window.__cm.tier, enemies: window.__cm.g.world.live - 1, internal: [window.__cm.pipeline.sceneBuf.rt.width, window.__cm.pipeline.sceneBuf.rt.height] }));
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
  const ms = r.ms.slice(1), cpu = r.cpu.slice(1), gpu = r.gpu.filter((x) => x > 0);
  const out = { when: new Date().toISOString(), hardware: `${r.info.name} (${r.info.backend}), ${os.cpus()[0]?.model.trim()} x${os.cpus().length}`, valid: !r.info.software, tier: r.tier, size: `${w}x${h}, internal ${r.internal.join('x')}`, enemies: r.enemies, frames: ms.length, frameMs: { p50: pct(ms, 0.5), p95: pct(ms, 0.95), p99: pct(ms, 0.99), max: Math.max(...ms) }, under167: ms.filter((x) => x <= 16.8).length / ms.length, cpuMs: { p50: pct(cpu, 0.5), p95: pct(cpu, 0.95), max: Math.max(...cpu) }, gpuMs: gpu.length ? { p50: pct(gpu, 0.5), p95: pct(gpu, 0.95) } : null, scale: { min: Math.min(...r.scale), mean: r.scale.reduce((x, y) => x + y, 0) / r.scale.length }, drawCalls: r.peakCalls, triangles: r.peakTriangles, characters: r.peakCharacters, gpuMemoryMB: r.memory / 1048576, parts, bytesPerFrame: parts.sim.bytes + parts.present.bytes, bytesPerDraw: parts.draw.bytes, warnings: log.length };
  fs.mkdirSync('bench/out', { recursive: true });
  const file = `bench/out/bench-${out.tier}-${r.info.backend.replace(' ', '')}-${Date.now()}.json`;
  fs.writeFileSync(file, JSON.stringify({ ...out, raw: { ms, cpu } }, null, 1));
  const line = (name, value, ok, judged = true) => { if (judged && !ok) failed = true; console.log(`${judged ? (ok ? 'pass' : 'FAIL') : '  - '}  ${name.padEnd(34)} ${value}`); };
  console.log(`\nCandlemourn heavy fight, ${out.tier} tier, ${out.size}, ${out.frames} frames, ${out.characters} characters on screen\nHardware: ${out.hardware}`);
  if (!out.valid) console.log('SOFTWARE RENDERING: the frame times below are NOT a valid fps measurement and are not judged.');
  line('frame time p50 / p95 / p99 / max', `${f(out.frameMs.p50)} / ${f(out.frameMs.p95)} / ${f(out.frameMs.p99)} / ${f(out.frameMs.max)} ms`, out.frameMs.p95 <= LIMIT.p95 + 0.1 && out.frameMs.max <= LIMIT.max + 0.4, out.valid);
  line('GPU time p50 / p95', out.gpuMs ? `${f(out.gpuMs.p50)} / ${f(out.gpuMs.p95)} ms` : 'not available', true, false);
  line('main thread p50 / p95 / max', `${f(out.cpuMs.p50, 2)} / ${f(out.cpuMs.p95, 2)} / ${f(out.cpuMs.max, 2)} ms`, out.cpuMs.p95 <= LIMIT.cpuP95, out.valid);
  line('render scale mean / min', `${f(out.scale.mean * 100, 0)}% / ${f(out.scale.min * 100, 0)}%`, true, false);
  line('draw calls (peak)', `${out.drawCalls}`, out.drawCalls < LIMIT.calls && out.drawCalls > 0);
  line('triangles (peak)', `${(out.triangles / 1e6).toFixed(2)} M`, out.triangles < LIMIT.triangles);
  line('GPU memory (three.js estimate)', `${f(out.gpuMemoryMB, 0)} MB`, out.gpuMemoryMB < LIMIT.memoryMB);
  line('one step / present / draw', `${f(parts.sim.ms, 2)} / ${f(parts.present.ms, 2)} / ${f(parts.draw.ms, 2)} ms`, true, false);
  line('garbage per frame, our code', `${(out.bytesPerFrame / 1024).toFixed(2)} KB (step ${f(parts.sim.bytes, 0)} B, present ${f(parts.present.bytes, 0)} B)`, out.bytesPerFrame < LIMIT.bytesPerFrame);
  line('garbage per frame, three.js draw', `${(out.bytesPerDraw / 1024).toFixed(1)} KB`, true, false);
  if (log.length) { console.log(`\n${log.length} browser warnings:`); console.log([...new Set(log)].slice(0, 6).join('\n')); }
  console.log(`\n${failed ? 'FAILED' : out.valid ? 'PASSED' : 'BUDGETS PASSED, fps not measured'}  ${file}`);
} finally { await browser.close(); site.close(); }
process.exit(failed ? 1 : 0);
