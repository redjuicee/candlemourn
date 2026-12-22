/**
 * Runs the scripted play tests against a dev server or a page.
 *   node test/qa/run.mjs [--url http://localhost:5173/] [--only CTRL,LOAD-1] [--query tier=low] [--out DIR] [--size 1280x720] [--tag webgl-]
 * Exit code 1 when anything failed. Pictures are for people: open them, a pass here is not a pass by eye.
 */
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { PageDriver } from './driver.mjs';
import { SCENARIOS } from './scenarios.mjs';
import { runScenario } from './check.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1]; };
const only = arg('only', '').split(',').filter(Boolean), out = arg('out', 'test/qa/out'), query = arg('query', '');
const [width, height] = arg('size', '1280x720').split('x').map(Number);
const url = arg('url', 'http://localhost:5173/') + (query ? `?${query}` : '');

const { chromium } = await import('playwright-core');
const { default: packed } = await import('@sparticuz/chromium');
const browser = await chromium.launch({
  executablePath: process.env.QA_CHROME ?? await packed.executablePath(), headless: true,
  args: ['--no-sandbox', '--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const results = [];
for (const s of SCENARIOS) {
  if (only.length && !only.some((o) => s.id.startsWith(o))) continue;
  const context = await browser.newContext({ viewport: { width, height } }), page = await context.newPage();
  const d = new PageDriver(page, out, arg('tag', ''));
  const r = await runScenario(s, d, () => d.open(url));
  results.push(r);
  console.log(`${r.verdict.padEnd(4)} ${r.id} ${r.title}${r.loadMs ? ` (loaded in ${(r.loadMs / 1000).toFixed(1)} s)` : ''}${[...r.faults, ...(r.why ? [r.why] : [])].map((f) => `\n       ${f}`).join('')}`);
  await context.close();
}
await browser.close();
writeFileSync(join(out, `${arg('tag', '')}results.json`), JSON.stringify(results, null, 1));
process.exitCode = results.some((r) => r.verdict === 'FAIL') ? 1 : 0;
