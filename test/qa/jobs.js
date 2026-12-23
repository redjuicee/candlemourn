/**
 * The small jobs in the real page, on top of own.js, live.js and nights.js. J.wake(ms) sits up at the Wake and J.orchard(ms) brings the apples in, for so
 * many milliseconds on the wall, with real pointer and key events, and say where it is. Call again to go on. J.gifts() takes the kindnesses for the road.
 */
window.J = (() => {
  const { g, components: C } = candlemourn, L = g.level, T = C.Transform, bus = g.events, J = { log: [], picks: [], rings: 0, wax: new Map(), apples: new Map(), carried: 0, cart: 0, job: 62, counts: {}, low: 1, taken: 0, lost: 0 };
  let cur = bus.head;
  const me = () => [T.x[g.player], T.z[g.player]], far = (a) => { const [x, z] = me(); return Math.hypot(a.x - x, a.z - z); };
  const listen = () => {
    for (; cur < bus.head; cur++) {
      const i = cur % 1024; if (bus.type[i] !== J.job) continue;
      const c = bus.c[i], b = bus.b[i], at = { x: bus.x[i], z: bus.z[i], from: g.time }; J.counts[c] = (J.counts[c] ?? 0) + 1;
      if (g.run.job === 5) { if (c === 10) J.wax.set(b, at); else if (c === 11) J.wax.delete(b); else if (c === 12) { J.rings = b; J.log.push([+L.job.seconds.toFixed(0), 'ring', b]); } else if (c === 16) J.log.push([+L.job.seconds.toFixed(0), 'comes', b]); }
      else if (c === 12 || c === 15) J.apples.set(b, at); else if (c === 13) { J.carried = b; for (const [k, a] of J.apples) if (Math.hypot(a.x - at.x, a.z - at.z) < 0.2) J.apples.delete(k); } else if (c === 14) { J.cart = b; J.carried = Math.max(0, J.carried - 1); } else if (c === 16) J.taken++;
      if (c === 15) J.carried = Math.max(0, J.carried - 1);
    }
    for (const [k, a] of J.wax) if (g.time - a.from > 30) J.wax.delete(k);
    J.low = Math.min(J.low, C.Health.hp[g.player] / C.Health.max[g.player]);
  };
  const near = (m) => [...m.values()].filter((a) => g.time - a.from > 0.5).sort((a, b) => far(a) - far(b))[0];
  J.gifts = async () => { for (let i = 0; i < 6 && g.run.offers.length; i++) await N.dish(1); return [g.run.order.slice(), L.job && L.job.stage]; };
  J.hurry = false; // true: she can't go out, for looking at what comes late
  const each = () => { listen(); if (J.hurry) C.Health.hp[g.player] = C.Health.max[g.player]; };
  J.asks = () => document.querySelector('.wakepick.on');
  J.choose = async () => { await Q.step(40, () => (listen(), true)); const e = J.asks(); if (!e) return; const names = [...e.querySelectorAll('.pick:not([hidden]) b')].map((b) => b.textContent); J.picks.push(names); Q.tap(`Digit${1 + (J.picks.length % names.length)}`); await Q.step(6); };
  const state = () => ({ ...Q.s(), sec: L.job && +L.job.seconds.toFixed(0), stage: L.job && L.job.stage, said: N.said.slice(-6), errs: Q.err.slice(-3), log: J.log.slice(-14), counts: J.counts, low: +J.low.toFixed(2) });
  J.wake = async (ms = 32000) => {
    const t = performance.now();
    while (performance.now() - t < ms && !g.ps.dead && L.state === 'playing') {
      if (J.asks()) { await J.choose(); continue; }
      const w = near(J.wax), lamp = L.arenaLamps.filter((l) => !l.lit).sort((a, b) => far(a) - far(b))[0], goal = w && far(w) < 9 ? w : lamp ?? g.dungeon.job.marks[0];
      const r = await Q.play({ goal, near: goal === lamp ? 1.2 : 0.8, sec: 3, range: 6, until: () => { each(); return !!J.asks() || (goal === w && !J.wax.size); } });
      if (r.why === 'there') { if (goal === lamp) await Q.play({ sec: 1.2, until: () => { each(); return lamp.lit; } }); else if (w) for (const [k, a] of J.wax) if (a === w) J.wax.delete(k); }
    }
    return state();
  };
  J.orchard = async (ms = 32000) => {
    const t = performance.now(), cart = g.dungeon.job.marks[0];
    while (performance.now() - t < ms && L.state === 'playing') {
      if (g.ps.dead) { J.lost++; J.carried = 0; await Q.up2(); continue; }
      const a = near(J.apples), out = L.arenaLamps.filter((l) => !l.lit).sort((p, q) => far(p) - far(q))[0];
      const goal = J.carried >= 4 || (J.carried >= 2 && (!a || far(cart) < far(a))) ? cart : out && (!a || far(out) < 5 || L.arenaLamps.filter((l) => l.lit).length < 8) ? out : a ?? out ?? cart;
      const has = J.carried, r = await Q.play({ goal, near: goal === cart ? 1.9 : goal === out ? 1.1 : 0.35, sec: 4, range: J.shy ?? 2.6, until: () => { each(); return J.carried > has || (goal === out && out.lit) || (goal === cart && !J.carried && has > 0); } });
      if (r.why === 'there') { if (goal === out || goal === cart) await Q.play({ sec: 1.2, range: J.shy ?? 2.6, until: () => { each(); return goal === out ? out.lit : J.carried === 0; } }); else for (const [k, q] of J.apples) if (q === a) J.apples.delete(k); }
    }
    return { ...state(), cart: J.cart, carried: J.carried, lit: L.arenaLamps.filter((l) => l.lit).length, taken: J.taken, lost: J.lost, page: N.text('h1, h2').slice(0, 200) };
  };
  return J;
})();
