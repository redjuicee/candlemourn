/**
 * Somebody of the other five along, in the real page (docs/COMPANY.md). W.time('ringer') asks one at the long table as the screen draws it, with only own.js
 * loaded, and says how long it took and how long the page stood still. The rest needs live.js: W.body() whoever is along, W.fight(sec) stands among them.
 */
window.W = (() => {
  const { g, components: C, view } = candlemourn, T = C.Transform, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), cv = document.getElementById('view'), W = {};
  const screen = (x, z, y = 0) => { const a = view.camera.matrixWorldInverse.elements, k = view.camera.projectionMatrix.elements, m = (k, v) => [0, 1, 2, 3].map((r) => k[r] * v[0] + k[r + 4] * v[1] + k[r + 8] * v[2] + k[r + 12] * v[3]), q = m(k, m(a, [x, y, z, 1])); return [(q[0] / q[3] + 1) / 2 * innerWidth, (1 - q[1] / q[3]) / 2 * innerHeight]; };
  W.click = (x, z, y = 1) => { const [clientX, clientY] = screen(x, z, y), send = (to, type, buttons) => { for (const [K, n] of [[PointerEvent, `pointer${type}`], [MouseEvent, `mouse${type}`]]) to.dispatchEvent(new K(n, { clientX, clientY, button: 0, buttons, bubbles: true, cancelable: true })); }; send(window, 'move', 0); send(cv, 'down', 1); setTimeout(() => send(window, 'up', 0), 60); return [clientX, clientY].map(Math.round); };
  W.door = (n) => { const q = g.world.query(C.Doorway, T); for (let i = 0; i < q.count; i++) if (C.Doorway.index[q.ids[i]] === n) return { x: T.x[q.ids[i]], z: T.z[q.ids[i]] }; return null; };
  /** Whoever fights on her side and is no guest: the first of the six bodies that is not hers. */
  W.body = () => { const q = g.world.query(C.Fighter, T), p = g.player; for (let i = 0; i < q.count; i++) { const e = q.ids[i]; if (e === p || C.Fighter.side[e] !== 0 || C.Health.armor[e] < 0.29 || C.Health.armor[e] > 0.31) continue; return { e, m: C.Model.id[e], hp: Math.round(C.Health.hp[e]), max: Math.round(C.Health.max[e]), d: +Math.hypot(T.x[e] - T.x[p], T.z[e] - T.z[p]).toFixed(1), x: T.x[e], z: T.z[e], down: C.Health.hp[e] <= 0 }; } return null; };
  W.time = async (who) => {
    document.querySelector('button.start')?.click(); await sleep(1500); const at = W.door(9); W.click(at.x, at.z);
    for (let i = 0; i < 60 && !document.querySelector('.attable.on'); i++) await sleep(100);
    if (!document.querySelector('.attable.on')) return 'no page';
    await sleep(500); document.querySelector(`.attable .one.${who}`).click(); await sleep(300);
    const had = g.ps.pennies, gaps = []; let on = true, last = performance.now(); const f = (t) => { gaps.push(t - last); last = t; if (on) requestAnimationFrame(f); }; requestAnimationFrame((t) => { last = t; requestAnimationFrame(f); });
    const long = []; const o = new PerformanceObserver((l) => long.push(...l.getEntries().map((e) => Math.round(e.duration)))); o.observe({ entryTypes: ['longtask'] });
    const t = performance.now(); document.querySelector('.attable .press .main').click();
    while (performance.now() - t < 25000 && (g.run.with < 0 || document.querySelector('.attable.on'))) await sleep(5);
    const took = performance.now() - t; await sleep(1500); on = false; o.disconnect();
    return { who, took: Math.round(took), stood: Math.round(Math.max(...gaps)), over33: gaps.filter((x) => x > 33).length, long, paid: had - g.ps.pennies, along: g.run.with, body: W.body(), front: !document.hidden };
  };
  return W;
})();
