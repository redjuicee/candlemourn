// Every page there is, gone over with a controller alone and with the keyboard alone, in src/ui/sandbox.html (no renderer, no night).
//   node bench/padpages.mjs [state ...] [--shots /tmp/dir] [--dist /tmp/where the built sandbox is, or goes]
// For each: does the choice rest on something, is there a way from there to everything that can be pressed, does a push of the stick move it, does it go away (B,
// or a button that says so), and does any word on it speak of a mouse or of a key that is not on a cap (caps change with the hand, words do not).
import { build } from 'vite';
import fs from 'node:fs';
import { chromium } from 'playwright-core';
import spx from '@sparticuz/chromium';
import { serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a.splice(i, 2)[1]; }, shots = opt('shots', ''), dist = opt('dist', '');
// what to look at, and how it is left: esc (B shuts it), press (only an answer leaves it), stay (nothing to leave: it is there until she goes)
const ALL = [
  ['title', 'press'], ['pause', 'esc'], ['settings', 'esc'], ['who-first', 'press'], ['who&candles=12', 'esc'], ['keepsakes&finds=1', 'esc'], ['trade', 'esc'], ['trade-tobit', 'esc'], ['pot', 'esc'], ['pot-line', 'esc'], ['cupboard', 'esc'], ['talk&night=6&told=1', 'esc'],
  ['trade-page', 'esc'], ['trade-page-pot', 'esc'], ['register', 'esc'], ...['abbey', 'others', 'trade', 'company', 'finds', 'long', 'dead', 'places', 'letters', 'asked', 'walked', 'notice', 'parish'].map((l) => [`register&much=0.6&letters=24&asked=5&leaf=${l}`, 'esc']),
  ['register&past=20&leaf=almanack', 'esc'], ['chart&real=3', 'esc'], ['board-home&open=5&heavy=2', 'esc'], ['board&open=4', 'esc'], ['jobs&candles=3,2,1,1,1', 'esc'], ['table&nights=0,1,3,6,10,0&heard=0,0,3,2,4,0', 'esc'], ['table&nights=0,1,3,6,10,0&heard=0,0,1,1,1,0&one=ringer&lines=1', 'esc'],
  ['notice-paper', 'esc'], ['notice-paper&told=1', 'esc'], ['notice-offer', 'walks'], ['notice-over', 'press'], ['road', 'walks'], ['road-bench', 'walks'], ['road-cart', 'walks'], ['road-over', 'press'], ['road-over&won=0', 'press'],
  ['dishes', 'walks'], ['death', 'press'], ['ending', 'press'], ['ledger', 'press'], ['bill', 'press'], ['three', 'press'], ['morning', 'press'], ['ledger&leaf=2026-12-23', 'press'], ['wake', 'press'], ['naming', 'stay'], ['fight', 'walks'],
];
const list = a.length ? a.map((s) => ALL.find(([k]) => k === s) ?? [s, 'esc']) : ALL;
if (shots) fs.mkdirSync(shots, { recursive: true });
// Built once, whole: a hundred little files for every page take minutes on a busy machine.
const out = dist || `/tmp/padpages-${process.pid}`; if (!dist || !fs.existsSync(`${out}/src/ui/sandbox.html`)) await build({ configFile: false, logLevel: 'error', base: './', build: { target: 'es2023', outDir: out, emptyOutDir: false, chunkSizeWarningLimit: 9999, rolldownOptions: { input: 'src/ui/sandbox.html' } } });
const server = await serve(out), base = `${server.url}src/ui/sandbox.html?state=`, browser = await chromium.launch({ executablePath: await spx.executablePath(), headless: true, args: [...spx.args.filter((x) => !/single-process|in-process-gpu|use-gl|use-angle|webgl|vulkan/i.test(x)), '--disable-gpu', '--no-sandbox'] });
let bad = 0;
const setup = () => {
  try { localStorage.setItem('candlemourn.told.1', JSON.stringify({ told: true })); } catch { /* a page without */ }
  const P = (window.P = { connected: false, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) });
  Object.defineProperty(navigator, 'getGamepads', { value: () => [P.connected ? P : null] });
  window.plug = (on) => { P.connected = on; dispatchEvent(new Event(on ? 'gamepadconnected' : 'gamepaddisconnected')); };
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), frames = (n) => new Promise((ok) => { const f = () => (n-- <= 0 ? ok() : requestAnimationFrame(f)); f(); });
  Object.assign(window, { wait, frames, set: (b, on) => { P.buttons[b].pressed = on; P.buttons[b].value = +on; }, stick: (x, y) => { P.axes[0] = x; P.axes[1] = y; },
    tap: async (b) => { set(b, true); await frames(2); set(b, false); await frames(2); }, push: async (x, y) => { stick(x, y); await frames(2); stick(0, 0); await frames(2); },
    nameOf: (e) => (e ? `${e.tagName.toLowerCase()}.${String(e.className).replace(/\s*padat/, '').slice(0, 40)} "${(e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 28)}"` : 'nothing'),
    seen: (e) => { const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.right < 0 || r.top > innerHeight || r.left > innerWidth) return false; for (let p = e; p; p = p.parentElement) { const s = getComputedStyle(p); if (s.visibility === 'hidden' || s.display === 'none' || +s.opacity < 0.05) return false; } return true; },
    // Words that speak of what is not in the hand. Caps are drawn by ui/caps.ts and are looked at by themselves.
    words: (keys) => { const out = new Set(), w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) { const e = n.parentElement, t = n.textContent.trim(); if (t.length < 2 && !e.closest('.lk-key') || e.closest('script, style, .pads, .switch.key')) continue; const cap = e.closest('.lk-key'); if (!seen(e)) continue;
      if (cap ? !keys && /^[A-Z]$|^(Esc|Space|Tab|Click|Enter|Left click|Right click|Wheel)$/.test(t) && !cap.querySelector('svg') : (keys ? /\b[Cc]lick\b(?!.*\bor\b)|XX/ : /\b[Cc]lick|\b(Enter|Esc|Tab|Space|Wheel|Arrows)\b|\bdrag\b/).test(t) || /(^|[.:] |Press |with )\b[QWERFGKBMN]\b([ .:,]|$)/.test(t)) out.add(t.slice(0, 90)); } return [...out]; } });
};
const line = (what, ok, more) => { if (!ok) bad++; if (!ok || process.env.ALL) console.log(`  ${ok ? 'yes' : 'NO '} ${what}${more ? `: ${more}` : ''}`); };
for (const [state, how] of list) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } }), page = await context.newPage(), log = []; page.on('pageerror', (e) => log.push(String(e.stack ?? e).slice(0, 400)));
  await page.addInitScript(setup);
  try {
    const load = async () => { await page.goto(`${base}${state}&t=1`, { timeout: 90000 }); await page.waitForFunction(() => window.ready, null, { timeout: 60000, polling: 100 }); await page.waitForTimeout(300); };
    await load(); console.log(`${state}  (${how})`);
    await page.evaluate((how) => { window.W = sandbox.walker; window.near = sandbox.nearestOf; W.listen(); W.running = how === 'walks'; }, how);
    // The keyboard alone, first: nothing has been touched yet.
    if (how !== 'walks' && how !== 'stay') {
      const been = new Set();
      for (const k of ['ArrowDown', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'ArrowDown']) { await page.keyboard.press(k); await page.waitForTimeout(60); been.add(await page.evaluate(() => { const e = document.querySelector('.padat') ?? document.querySelector('.cell.at, .cell.sel, .one.at, .sel') ?? document.activeElement; const c = sandbox.ui.panel.cursor; /* a page of hers has a place of its own; a book turns its leaf */ return c?.isConnected ? nameOf(c) : e !== document.body ? nameOf(e) : document.querySelector('[data-turns]:not([inert])') ? `leaf ${document.querySelector('[data-turns]').textContent.slice(0, 60)}` : 'nothing'; })); }
      const n = await page.evaluate(() => W.all().length); line('the keys go over it', been.size > 1 || n < 2 || !been.has('nothing'), [...been].join(' | '));
      const w2 = await page.evaluate(() => words(true)); line('with the keys, no word that only a mouse can do', true, w2.join(' | '));
    }
    await page.evaluate(async (how) => { plug(true); await frames(3); stick(0.5, 0); await frames(3); stick(0, 0); const t = performance.now(); do await frames(4); while (how !== 'walks' && how !== 'stay' && !document.querySelector('.padat') && performance.now() - t < 6000); await frames(4); }, how);
    if (how !== 'walks' && how !== 'stay') {
      const r = await page.evaluate(async () => {
        const at = document.querySelector('.padat'), all = W.all(); if (!all.length) return { at: 'nothing', n: 0, lost: [], went: 0 }; const box = all.map((e) => e.getBoundingClientRect()), got = new Set([Math.max(0, all.indexOf(at))]), todo = [...got];
        while (todo.length) { const i = todo.pop(); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (x && all[i].type === 'range') continue; const rest = all.map((_, k) => k).filter((k) => k !== i), k = near(box[i], rest.map((j) => box[j]), x, y); if (k >= 0 && !got.has(rest[k])) { got.add(rest[k]); todo.push(rest[k]); } } }
        // By the leaves too: LB and RB go to every tag of a rail.
        const lost = all.filter((e, i) => !got.has(i) && !e.matches('[role=tab], .lk-tab')).map(nameOf), where = new Set([nameOf(at)]);
        for (const [x, y] of [[0, 1], [1, 0], [0, 1], [-1, 0], [0, -1], [1, 0], [0, -1]]) { await push(x, y); where.add(nameOf(document.querySelector('.padat'))); }
        return { at: nameOf(at), n: all.length, lost, went: where.size };
      });
      // Nothing to choose (the map, a page of the story, the end before its book): A goes on, or B leaves.
      if (r.n === 0) { const [was, is] = await page.evaluate(async () => { const all = () => [...document.querySelectorAll('#ui > .on')].map((e) => e.className + e.textContent.length).join(); const was = all(); await tap(0); await wait(1500); return [was, all()]; }); line('with nothing to choose A goes on, or B leaves', how === 'esc' || was !== is, was.slice(0, 200)); }
      else line('the choice rests on something', r.at !== 'nothing', `${r.at}, of ${r.n}`); line('everything can be got to', r.lost.length === 0, r.lost.slice(0, 8).join(' | ')); if (r.n > 1) line('the stick goes over it', r.went > 1, `${r.went}`);
    }
    // What is asked while she can still walk: left on the cross is the first, right goes on, A takes it.
    if (/^(notice-offer|road$|road-bench|road-cart)/.test(state)) {
      const r = await page.evaluate(async () => { let hit = null; const all = [...document.querySelectorAll('.roadarm.on, .roadstop.on button, .nooffer.on .nocard')].filter((b) => !b.disabled && !b.hidden).sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left); for (const e of all) for (const k of ['mousedown', 'click']) e.addEventListener(k, () => { hit = e; }, true);
        const at = () => all.indexOf(document.querySelector('.padat')), ring = () => at(); await tap(14); const first = ring(); await tap(15); const next = ring(); await tap(0); return { n: all.length, first, next, hit: all.indexOf(hit), ring: ring() }; });
      line('the cross chooses and A takes', r.n > 1 && r.first === 0 && r.next === 1 && r.hit === 1 && r.ring < 0, JSON.stringify(r)); await page.waitForTimeout(200);
    }
    const words = await page.evaluate(() => words(false)); line('no word of a mouse or of a key', words.length === 0, words.join(' | '));
    if (shots) await page.screenshot({ path: `${shots}/${state.replace(/[^\w.-]+/g, '_')}.png` });
    if (how === 'esc') {
      const gone = await page.evaluate(async () => { const page0 = document.querySelector('.padat'); let top = page0; while (top?.parentElement && top.parentElement.id !== 'ui' && top.parentElement !== document.body) top = top.parentElement; for (let i = 1; i <= 4; i++) { await tap(1); await wait(700); if (!top || !top.isConnected || top.inert || !top.classList.contains('on') || !seen(top)) return i; } return 0; }); line('B goes back out of it', gone > 0, `${gone}`);
    }
  } catch (e) { bad++; console.log(`  NO  ${String(e.message ?? e).slice(0, 300)}`); }
  if (log.length) { bad++; console.log('  NO  ' + [...new Set(log)].slice(0, 3).join('\n')); }
  await context.close();
}
console.log(bad ? `${bad} to look at` : 'all of them'); await browser.close(); server.close(); process.exit(bad ? 1 : 0);
