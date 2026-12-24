// Older saves opened in the real page, and what the page then writes: one build, or two side by side.   npx vite build first
//   node bench/oldsaves.mjs OUT --dist dist [--saves test/home/old] [--only v2,v9]      writes OUT/<name>.json (what was read, what was written) and a picture
// Compare two builds with  node bench/oldsaves.mjs --compare OUT_A OUT_B --saves test/home/old
import fs from 'node:fs'; import path from 'node:path'; import { hands, KEY } from './hands.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, saves = opt('saves', 'test/home/old'), names = fs.readdirSync(saves).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).filter((n) => !opt('only') || opt('only').split(',').includes(n)).sort((p, q) => p.localeCompare(q, 'en', { numeric: true }));
const read = (d, n) => JSON.parse(fs.readFileSync(path.join(d, `${n}.json`), 'utf8'));
const things = (s) => [...s.worn, ...s.bag, ...(s.stash ?? []), ...(s.bundle ?? [])].filter(Boolean).map((it) => `${it.b}/${it.l}/${it.s}`).sort();
if (a.includes('--compare')) {
  const [A, B] = a.slice(a.indexOf('--compare') + 1), differ = (p, q, at = '') => (typeof p === 'object' && p && typeof q === 'object' && q ? [...new Set([...Object.keys(p), ...Object.keys(q)])].flatMap((k) => differ(p[k], q[k], `${at}.${k}`)) : p === q ? [] : [`${at}: ${JSON.stringify(p)} / ${JSON.stringify(q)}`]);
  for (const n of names) {
    const was = read(saves, n), p = read(A, n), q = read(B, n), lost = [];
    for (const s of [q.wrote]) {
      if (JSON.stringify(things(was)) !== JSON.stringify(things(s))) lost.push('things'); if (s.pennies < was.pennies) lost.push('pennies'); for (const k of ['night', 'nightsDone', 'seed', 'told']) if (was[k] !== s[k]) lost.push(`${k} ${was[k]} > ${s[k]}`);
      for (const [i, o] of (was.others ?? []).entries()) if (o && JSON.stringify(things(o)) !== JSON.stringify(things({ ...s.others[i], stash: o.stash }))) lost.push(`things of ${i}`);
      for (const [i, c] of (was.candles ?? []).entries()) if (s.candles[i] < c) lost.push(`candle ${i}`); for (const d of was.register?.deeds ?? []) if (!s.register.deeds.includes(d)) lost.push(`deed ${d}`); for (const t of Object.keys(was.trade ?? {})) if (JSON.stringify(was.trade[t]) !== JSON.stringify(s.trade[t])) lost.push(`trade ${t}`);
    }
    console.log(n.padEnd(12), `version ${was.v} > ${q.wrote.v}`, 'lost:', lost.join(', ') || 'nothing', '| the two builds differ in:', differ(p.wrote, q.wrote).slice(0, 8).join('; ') || 'nothing', '| errors:', q.errors.length);
  }
  process.exit(0);
}
const out = a[0], me = await hands({ dist: opt('dist', 'dist'), shots: out }), { page, look, wait, shot, until, press, loaded, url, log, browser, site } = me;
const empty = () => page.goto(`${url().split('?')[0]}favicon.none`, { timeout: 60000 });
let bad = 0;
for (const n of names) {
  const text = fs.readFileSync(path.join(saves, `${n}.json`), 'utf8'), t0 = Date.now(), from = log.length;
  try {
    await empty(); await page.evaluate(([k, s]) => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem(k, s); localStorage.setItem('candlemourn.asked', '1'); }, [KEY, text]);
    await page.goto(url('_=1&mute'), { timeout: 60000 }); await loaded(); await page.locator('button.start').waitFor({ state: 'visible', timeout: 90000 }); await wait(300); await press('button.start'); await wait(600);
    await until('the night', (s) => s.t > 12 || s.state === 'ended', 60); await shot(n); const saw = await look(); delete saw.saved;
    await empty(); const wrote = await page.evaluate((k) => localStorage.getItem(k), KEY);
    fs.writeFileSync(path.join(out, `${n}.json`), JSON.stringify({ saw, wrote: JSON.parse(wrote), errors: log.slice(from) }, null, 1)); console.log(n, ((Date.now() - t0) / 1000).toFixed(0), 's', saw.state, saw.place, 'night', saw.night, log.length - from ? log.slice(from) : '');
  } catch (e) { bad++; console.log('FAIL', n, String(e).slice(0, 300)); }
}
await browser.close(); site.close(); console.log(bad ? 'FAILED' : 'PASSED'); process.exit(bad ? 1 : 0);
