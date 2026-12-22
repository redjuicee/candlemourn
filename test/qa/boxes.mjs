// Boxes nobody can see. Lays a grid over the interface in every state and asks what a click would land on: only something drawn may take it.
//   node test/qa/boxes.mjs        runs src/ui/sandbox.html on its own server, about 20 s
import { chromium } from 'playwright-core';
import spx from '@sparticuz/chromium';
import { createServer } from 'vite';
const STATES = ['fight', 'fight&map=1', 'loot', 'boss2', 'keepsakes', 'trade', 'talk', 'pause', 'death', 'naming-said', 'bill'], SIZES = [[1920, 1080], [1280, 640]];
const server = await createServer({ server: { port: 5700 + (process.pid % 90), host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const base = `http://127.0.0.1:${server.httpServer.address().port}/src/ui/sandbox.html`, browser = await chromium.launch({ executablePath: await spx.executablePath(), headless: true, args: [...spx.args.filter((x) => !/single-process|in-process-gpu|use-gl|use-angle|webgl|vulkan/i.test(x)), '--disable-gpu', '--no-sandbox'] });
let bad = 0;
try {
  for (const [w, h] of SIZES) for (const s of STATES) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    await page.goto(`${base}?state=${s}`); await page.waitForFunction(() => window.ready, null, { timeout: 40000, polling: 100 });
    if (s.includes('map=1')) { await page.keyboard.press('KeyM'); await page.waitForTimeout(400); }
    const { ghosts, taken } = await page.evaluate(() => {
      const ghosts = {}, taken = new Map(), W = innerWidth, H = innerHeight; let n = 0;
      for (let y = 4; y < H; y += 10) for (let x = 4; x < W; x += 10) {
        n++; const e = document.elementFromPoint(x, y); if (!e || e.id === 'view' || e === document.body || e === document.documentElement) continue;
        // Seen: it and everything round it is opaque enough and not hidden.
        let o = 1; for (let p = e; p instanceof Element; p = p.parentElement) { const c = getComputedStyle(p); o *= Number(c.opacity); if (c.visibility === 'hidden') o = 0; }
        // These cover everything while they are up, and mean to.
        if (e.closest('#loading, .menu.on, .death.on, .naming.on, .ending.on')) o = 1;
        const name = `${e.tagName.toLowerCase()}.${String(e.getAttribute('class') ?? '').trim().replace(/\s+/g, '.')}`;
        if (o < 0.15) ghosts[name] = (ghosts[name] ?? 0) + 1;
        const part = e.closest('#ui > *, #loading'), key = part ? `${part.id || part.className}` : name; taken.set(key, (taken.get(key) ?? 0) + 1);
      }
      return { ghosts, taken: [...taken].map(([k, v]) => `${k} ${(v / n * 100).toFixed(1)}%`) };
    });
    const g = Object.entries(ghosts); if (g.length) bad++;
    console.log(`${g.length ? 'BAD ' : 'ok  '} ${w}x${h} ${s.padEnd(12)} ${taken.join(', ')}${g.length ? `  UNSEEN: ${g.map(([k, v]) => `${k} x${v}`).join(', ')}` : ''}`);
    await page.close();
  }
} finally { await browser.close(); await server.close(); }
process.exitCode = bad ? 1 : 0;
