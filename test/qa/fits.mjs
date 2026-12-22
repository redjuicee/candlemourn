// Whether every page of the interface fits every window: in each state and size, no button lies outside the window (unless its page can be
// scrolled to it) or under something else, no line of text is cut off, and no two of the lines that come and go lie on one another.
//   node test/qa/fits.mjs [--only register,board] [--sizes 1280x720,720x1280] [--shots DIR] [--text 1.3]      src/ui/sandbox.html on its own server
import { chromium } from 'playwright-core';
import spx from '@sparticuz/chromium';
import fs from 'node:fs';
import { createServer } from 'vite';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; };
const STATES = opt('only', 'fight,loot,boss2,keepsakes,trade-page,trade,trade-page-pot,pot,cupboard,talk,register,register&leaf=dead,register&leaf=places,board,board-home,who,who-first,pause,settings,chart,death,naming,naming-end,bill,three,sitting,memory,morning,dishes,remembered,written,agreed,home').split(',');
// A window at 125 per cent is a smaller one with more pixels, at 80 per cent a larger one: 1024x576 is 1280x720 at 125, 1536x864 is 1920x1080.
const SIZES = opt('sizes', '1024x576,1280x720,1536x864,1920x1080,2400x1350,2560x1440,720x1280,2560x800').split(',').map((s) => s.split('x').map(Number)), shots = opt('shots');
if (shots) fs.mkdirSync(shots, { recursive: true });
const server = await createServer({ server: { port: 5800 + (process.pid % 90), host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const base = `http://127.0.0.1:${server.httpServer.address().port}/src/ui/sandbox.html`, browser = await chromium.launch({ executablePath: await spx.executablePath(), headless: true, args: [...spx.args.filter((x) => !/single-process|in-process-gpu|use-gl|use-angle|webgl|vulkan/i.test(x)), '--disable-gpu', '--no-sandbox'] });
let bad = 0;
try {
  for (const s of STATES) {
    const page = await browser.newPage({ viewport: { width: SIZES[0][0], height: SIZES[0][1] } });
    if (opt('text')) await page.addInitScript((t) => localStorage.setItem('candlemourn.settings.1', JSON.stringify({ textSize: t })), +opt('text'));
    for (const [w, h] of SIZES) {
      await page.setViewportSize({ width: w, height: h }); await page.goto(`${base}?state=${s}`); await page.waitForFunction(() => window.ready, null, { timeout: 60000, polling: 100 });
      if (s === 'chart') await page.waitForTimeout(300); if (s === 'three') await page.locator('.leaf.on').waitFor({ timeout: 20000 });
      const wrong = await page.evaluate(() => {
        const out = new Set(), W = innerWidth, H = innerHeight, name = (e) => `${e.tagName.toLowerCase()}.${String(e.getAttribute('class') ?? '').trim().replace(/\s+/g, '.')} "${(e.textContent ?? '').trim().slice(0, 30)}"`;
        const seen = (e) => { let o = 1; for (let p = e; p instanceof Element; p = p.parentElement) { const c = getComputedStyle(p); o *= Number(c.opacity); if (c.visibility === 'hidden' || c.display === 'none') return false; } return o > 0.15; };
        const scrolls = (e) => { for (let p = e.parentElement; p; p = p.parentElement) { const c = getComputedStyle(p); if (/auto|scroll/.test(c.overflowY) && p.scrollHeight > p.clientHeight + 1) return p; } return null; };
        for (const b of document.querySelectorAll('#ui button, #ui [role=radio], #loading button')) {
          if (b.closest('[inert]') || !seen(b)) continue; const r = b.getBoundingClientRect(); if (r.width < 2) continue;
          const x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2, box = scrolls(b)?.getBoundingClientRect();
          if (box && (y < box.top + 2 || y > box.bottom - 2)) continue;
          if (r.left < -2 || r.right > W + 2 || r.top < -2 || r.bottom > H + 2) { if (!box) out.add(`outside: ${name(b)} ${Math.round(r.left)},${Math.round(r.top)} to ${Math.round(r.right)},${Math.round(r.bottom)}`); continue; }
          const top = document.elementFromPoint(x, y); if (top && !b.contains(top) && !top.contains(b) && (top.closest('#ui > *') === b.closest('#ui > *') || !top.closest('.pages, .menu, .register, .board, .goes, .ending, .morning, .death, .naming'))) out.add(`covered: ${name(b)} by ${name(top)}`);
        }
        const lines = [];
        for (const e of document.querySelectorAll('#ui *')) {
          // Numbers and names over heads come and go wherever somebody stands.
          if (e.closest('svg, [inert], .numbers, .label, .wall, .lost, .hover, .sign') || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue; if (!seen(e)) continue;
          const c = getComputedStyle(e), r = e.getBoundingClientRect(); if (r.width < 2) continue;
          if (e.scrollWidth > e.clientWidth + 2 && c.display !== 'inline' && /hidden|clip/.test(c.overflowX)) out.add(`cut: ${name(e)} ${e.clientWidth} of ${e.scrollWidth}`);
          if ((r.right > W + 2 || r.left < -2 || r.bottom > H + 2 || r.top < -2) && !scrolls(e)) { let clip = false; for (let p = e.parentElement; p; p = p.parentElement) if (/hidden|clip/.test(getComputedStyle(p).overflow) && p.id !== 'ui' && p !== document.body && p !== document.documentElement) clip = true; if (!clip) out.add(`text outside: ${name(e)} ${Math.round(r.left)},${Math.round(r.top)} to ${Math.round(r.right)},${Math.round(r.bottom)}`); }
          // The words themselves, not their boxes.
          const g = document.createRange(); g.selectNodeContents(e); const q = g.getBoundingClientRect(), box = scrolls(e)?.getBoundingClientRect(), top = Math.max(q.top, box?.top ?? -1e9), bottom = Math.min(q.bottom, box?.bottom ?? 1e9); if (bottom - top < 3) continue; lines.push([e, { left: q.left, right: q.right, top, bottom, height: bottom - top }]);
        }
        const part = (e) => e.closest('#ui > *');
        for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) {
          const [p, a] = lines[i], [q, b] = lines[j]; if (p.contains(q) || q.contains(p)) continue;
          const x = Math.min(a.right, b.right) - Math.max(a.left, b.left), y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (x < 6 || y < Math.min(a.height, b.height) * 0.35 || y < 5) continue;
          // What moves about over heads may pass behind the rest, and what covers the whole window covers it.
          const P = part(p), Q = part(q), whole = (e) => { const r = e.getBoundingClientRect(); return r.width >= W - 4 && r.height >= H - 4 && getComputedStyle(e).pointerEvents !== 'none'; };
          if (p.closest('.book') !== q.closest('.book')) continue; if (P !== Q && (whole(P) || whole(Q))) continue;
          const t = document.elementFromPoint(Math.max(a.left, b.left) + x / 2, Math.max(a.top, b.top) + y / 2); if (P !== Q && t?.closest('.pg, .lk-page, .book, .menu, .lk-tip')) continue;
          out.add(`on one another: ${name(p)} and ${name(q)}`);
        }
        return [...out].slice(0, 8);
      });
      if (wrong.length) { bad++; console.log(`BAD  ${`${w}x${h}`.padEnd(10)} ${s}\n       ${wrong.join('\n       ')}`); if (shots) await page.screenshot({ path: `${shots}/${s.replace(/\W+/g, '_')}_${w}x${h}.png` }); }
    }
    await page.close(); console.log(`     looked at ${s}`);
  }
} finally { await browser.close(); await server.close(); }
console.log(bad ? `${bad} do not fit` : 'everything fits'); process.exitCode = bad ? 1 : 0;
