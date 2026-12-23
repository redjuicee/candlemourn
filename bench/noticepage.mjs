// The pages of the Night of the Notice, from src/ui/sandbox.html, and whether everything on the bar is back when that night is over. No renderer.
//   node bench/noticepage.mjs <outdir> [states by commas] [--size 1280x720]     without states: only the check
import { chromium } from 'playwright-core';
import spx from '@sparticuz/chromium';
import { createServer } from 'vite';
import fs from 'node:fs';
const a = process.argv.slice(2), i = a.indexOf('--size'), [w, h] = (i < 0 ? '1280x720' : a.splice(i, 2)[1]).split('x').map(Number), out = a[0], states = (a[1] ?? '').split(',').filter(Boolean); fs.mkdirSync(out, { recursive: true });
const server = await createServer({ server: { port: 5300 + (process.pid % 400), host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const base = `http://127.0.0.1:${server.httpServer.address().port}`, browser = await chromium.launch({ executablePath: await spx.executablePath(), headless: true, args: [...spx.args.filter((x) => !/single-process|in-process-gpu|use-gl|use-angle|webgl|vulkan/i.test(x)), '--disable-gpu', '--no-sandbox'] });
const open = async (state) => { const page = await browser.newPage({ viewport: { width: w, height: h } }), log = []; page.on('pageerror', (e) => log.push(String(e.stack ?? e))); await page.goto(`${base}/src/ui/sandbox.html?state=${state.replaceAll(';', '&')}`, { timeout: 60000 }); await page.waitForFunction(() => window.ready, null, { timeout: 40000, polling: 100 }).catch(() => log.push('never ready')); return { page, log }; };
let bad = 0;
try {
  for (const s of states) { const { page, log } = await open(s); await page.screenshot({ path: `${out}/${s.replace(/[^\w.-]+/g, '_')}_${w}.png`, timeout: 60000 }); console.log(s, log.slice(0, 3).join('\n')); await page.close(); }
  // Every place on the bar, its key, the figures, the map: how well each can be seen, in the middle of it and afterwards, and on an evening that never had it.
  const look = (page) => page.evaluate(() => { const seen = (e) => { let o = 1; for (let k = e; k; k = k.parentElement) { const c = getComputedStyle(k); o *= +c.opacity; if (c.visibility === 'hidden' || c.display === 'none') o = 0; } return Math.round(o * 100) / 100; }, all = {}; for (const sel of ['.skill .picture', '.skill .frame', '.skill .tag', '.vital .figure b', '.figure .max', '.seal b', '.purse b', '.mini', '.hud', '.beam']) all[sel] = [...document.querySelectorAll(sel)].map(seen).join(' '); all.root = [...document.getElementById('ui').classList].filter((c) => /^no-/.test(c)).join(' '); all.pale = document.querySelectorAll('.skill.forgot').length; all.left = [...document.querySelectorAll('.nofive.on, .nooffer.on, .nowas.on, .roadsays.on')].length; return all; });
  const plain = await open('sandbox;cooling=0'), back = await open('notice-back;t=0.6'); const want = await look(plain.page), during = await look(back.page); await back.page.waitForTimeout(6000); const after = await look(back.page);
  if (during.pale < 5 && during.root === '') { bad++; console.log('nothing had gone in the middle of it:', JSON.stringify(during)); }
  for (const k of Object.keys(want)) if (String(after[k]) !== String(want[k])) { bad++; console.log(`not back: ${k}: "${after[k]}" for "${want[k]}"`); }
  console.log(bad ? 'NOT ALL BACK' : 'everything is back', [...plain.log, ...back.log].join('\n'));
} finally { await browser.close(); await server.close(); } process.exitCode = bad ? 1 : 0;
