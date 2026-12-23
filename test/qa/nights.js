/**
 * Whole nights in the real page, on top of own.js and live.js: N.night(ms) goes on from wherever she stands (lamps, dishes, the last way,
 * whoever keeps the light, the words, the ledger) for so many milliseconds on the wall and says where it is. Call it again to go on.
 */
window.N = (() => {
  const { g, components: C } = candlemourn, L = g.level, T = C.Transform, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const N = { log: [], said: [], tries: 0, order: [0, 2, 1], sleep, deaths: [] };
  const seen = new Set();
  const note = (what) => { N.log.push(`${g.time.toFixed(0)} ${what}`); };
  for (const k of ['error', 'warn']) { const o = console[k]; console[k] = (...a) => { Q.err.push(`${k}: ${a.map((x) => x?.stack ?? String(x)).join(' ').slice(0, 300)}`); o.apply(console, a); }; }
  new MutationObserver((l) => { for (const m of l) { const e = m.type === 'characterData' ? m.target.parentElement : m.target; if (!e?.closest || e.closest('#bench, .label, .loot, svg')) continue; const t = (e.textContent || '').trim(); if (t.length > 14 && t.length < 260 && /[a-z]{3}/.test(t) && !seen.has(t)) { seen.add(t); N.said.push(`${g.time.toFixed(0)} ${t}`); } } }).observe(document.body, { subtree: true, childList: true, characterData: true });
  const shows = (e) => { const b = e.getBoundingClientRect(); if (b.width < 2 || b.height < 2 || e.closest('[inert]')) return false; for (let p = e; p; p = p.parentElement) { const s = getComputedStyle(p); if (s.visibility === 'hidden' || s.display === 'none' || +s.opacity < 0.05) return false; } return b.right > 0 && b.bottom > 0 && b.left < innerWidth && b.top < innerHeight; };
  N.vb = (css = 'button, [role=button]') => [...document.querySelectorAll(css)].filter(shows);
  N.vbt = () => N.vb().map((e) => (e.getAttribute('aria-label') || e.textContent).trim().slice(0, 60));
  /** Presses what can be seen, by its words; says what lies on top of it if something does. */
  N.press = async (text, n = 0) => { const e = N.vb().filter((b) => (typeof text === 'string' ? (b.textContent + ' ' + (b.getAttribute('aria-label') || '')).includes(text) : text.test(b.textContent)))[n]; if (!e) return `nothing says ${text}: ${N.vbt().slice(0, 25).join(' | ')}`; const b = e.getBoundingClientRect(), top = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); e.click(); await Q.step(20); return top && (e.contains(top) || top.contains(e)) ? 'ok' : `covered by ${top?.className}`; };
  N.put = (x, z) => { const p = g.player, o = new Float32Array(2); if (g.nav.nearestFree(x, z, 0.5, o)) { x = o[0]; z = o[1]; } T.x[p] = T.px[p] = x; T.z[p] = T.pz[p] = z; candlemourn.view.rig.snap(x, z); };
  N.keeper = () => { const e = g.world.deref(L.boss); return e < 0 ? null : { e, x: T.x[e], z: T.z[e], hp: C.Health.hp[e], max: C.Health.max[e], d: Math.hypot(T.x[e] - T.x[g.player], T.z[e] - T.z[g.player]) }; };
  N.text = (css) => N.vb(css).map((e) => e.textContent.trim().replace(/\s+/g, ' ')).join(' / ');
  const middle = () => { const A = g.dungeon.arenaLamps; return A.reduce((s, l) => ({ x: s.x + l.x / A.length, z: s.z + l.z / A.length }), { x: 0, z: 0 }); };
  N.dish = async (n = 0) => { const o = g.run.offers[n % Math.max(1, g.run.offers.length)]; if (!o) return; const v = g.run.order.length; const r = await Q.play({ goal: o, near: 0.4, sec: 14, until: () => g.run.order.length > v || !g.run.offers.length }); if (g.run.order.length === v) { await Q.play({ sec: 2, until: () => g.run.order.length > v }); } note(g.run.order.length > v ? `kindness ${g.run.order.at(-1)}` : `no kindness: ${r.why}, ${r.near} near`); };
  /** One thing to do. Answers false when the night is over. */
  const once = async () => {
    if (g.ps.dead) { N.deaths.push([L.place, +g.time.toFixed(0), L.lampsLit, L.bossPhase]); note(`went out in ${L.place}`); await Q.up2(); await Q.step(60); return true; }
    if (L.state === 'naming') { for (let i = 0; i < 60 && L.state === 'naming'; i++) { const w = document.querySelector('.naming.offered .word'), b = document.querySelector('.naming.ready .putout'); (b || w)?.click(); await Q.step(40); } note('candle out'); return true; }
    if (L.state === 'ended') return false;
    if (g.run.offers.length && !Q.foes(7).length && N.tries < 3) { const v = g.run.order.length; await N.dish(N.pick ?? Math.floor(Math.random() * 3)); N.tries = g.run.order.length > v ? 0 : N.tries + 1; return true; }
    const i = N.order.find((k) => L.lamps[k] && !L.lamps[k].lit);
    if (i !== undefined) { const n = L.lampsLit, r = await Q.lamp(i, 12); if (L.lampsLit > n) { N.tries = 0; note(`lamp ${i} ${L.lamps[i].place}, level ${g.ps.level}, hp ${r.hp}`); } return true; }
    const k = N.keeper(); if (k && k.d < 40) { const goal = { x: k.x, z: k.z }, ph = L.bossPhase; await Q.play({ goal, near: 1.6, sec: 8, range: 14, until: () => { const b = N.keeper(); const c = L.lamp?.course; if (N.squares && c && c.till > g.time && c.called > 0) { const s = (c.called - 5.5) * 2; goal.x = c.x + c.ux * s; goal.z = c.z + c.uz * s; } else if (b) { goal.x = b.x; goal.z = b.z; } return L.state !== 'playing' || L.bossPhase !== ph; } }); if (L.bossPhase !== ph) note(`keeper part ${L.bossPhase}`); return true; }
    const m = middle(); await Q.go(m, 12, () => { const b = N.keeper(); return b && b.d < 14; }); return true;
  };
  N.night = async (ms = 32000, until) => { const t = performance.now(), from = g.time; let on = true; while (on && performance.now() - t < ms && !until?.()) on = await once(); const k = N.keeper(); return { ...Q.s(), errs: Q.err.slice(-3), keeper: k && `${Math.round(k.hp)}/${Math.round(k.max)}`, played: +(g.time - from).toFixed(0), log: N.log.slice(-12) }; };
  N.start = async () => { document.querySelector('button.start').click(); await sleep(700); for (let i = 0; i < 30 && document.querySelector('.tale.on'); i++) { Q.tap('Escape'); await sleep(200); } await sleep(400); document.querySelector('.goes.on .main')?.click(); await sleep(400); await Q.step(60); return Q.s(); };
  return N;
})();
