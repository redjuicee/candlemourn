// Pictures of the interface alone, from src/ui/sandbox.html, with no renderer and no simulation.
//   node bench/ui.mjs /tmp/ui "fight" "boss2" "pause@960x540" "fight&hp=0.2@2560x1080" "/src/ui/look/sample.html" [--w 1920] [--h 1080] [--wait 0]
import { chromium } from 'playwright-core';
import spx from '@sparticuz/chromium';
import { createServer } from 'vite';
import fs from 'node:fs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a.splice(i, 2)[1]; };
const W = +opt('w', 1920), H = +opt('h', 1080), more = +opt('wait', 0), port = +opt('port', 5300 + (process.pid % 400)), out = a.shift();
fs.mkdirSync(out, { recursive: true });
const server = await createServer({ server: { port, strictPort: false, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const base = `http://127.0.0.1:${server.httpServer.address().port}`, browser = await chromium.launch({ executablePath: await spx.executablePath(), headless: true, args: [...spx.args.filter((x) => !/single-process|in-process-gpu|use-gl|use-angle|webgl|vulkan/i.test(x)), '--disable-gpu', '--no-sandbox'] });
try {
  for (const s of a) {
    const [what, size] = s.split('@'), [w, h] = size ? size.split('x').map(Number) : [W, H];
    const page = await browser.newPage({ viewport: { width: w, height: h } }), log = [];
    page.on('pageerror', (e) => log.push(String(e.stack ?? e))); page.on('console', (m) => { if (m.type() === 'error') log.push(m.text().slice(0, 400)); });
    await page.goto(what.startsWith('/') ? base + what : `${base}/src/ui/sandbox.html?state=${what}`, { timeout: 60000 });
    await page.waitForFunction(() => window.ready, null, { timeout: 40000, polling: 100 }).catch(() => log.push('never ready'));
    const over = /[?&]hover=([^&]+)/.exec(what); if (over) { await page.hover(decodeURIComponent(over[1]), { force: true, timeout: 5000 }).catch((e) => log.push(String(e))); await page.waitForTimeout(900); }
    if (more) await page.waitForTimeout(more);
    const f = `${out}/${what.replace(/^\//, '').replace(/[^\w.-]+/g, '_')}${size ? `_${size}` : ''}.png`;
    await page.screenshot({ path: f, timeout: 60000 }); console.log(f, log.slice(0, 4).join('\n')); await page.close();
  }
} finally { await browser.close(); await server.close(); }
