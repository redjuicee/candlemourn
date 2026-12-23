/**
 * For playing the public test page in a real Chrome whose tab may be in the background. Paste into the page
 * (after loading, before "Go in"), then use from the console:
 *   await Q.step(60)                                 one second of frames, as fast as the graphics card allows; the game stands still in between
 *   await Q.play({ goal: { x, z }, sec: 30, until: () => Q.foes(5).length > 3 })   walks there and fights on the way, with real pointer and key events
 *   Q.paced = true                                   frames as the screen asks for them, when the tab is in front; Q.gaps holds the intervals
 *   Q.s(), Q.foes(12), Q.ev, await Q.perf(1800)      state, enemies, events, milliseconds per frame (main thread plus waiting for the card)
 * It also stops the sound, so it does not play on somebody's speakers. Numbers from Q.perf are not paced by a screen: they show how
 * much work a frame is, never whether 60 fps holds.
 */
// Hints seen and settings changed by the script are not kept: they belong to whoever uses this browser.
{ const keep = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (this !== localStorage) keep.call(this, k, v); }; }
window.CAST = 3; // Ev.Cast
window.Q = { ev: [], err: [], paced: false, gaps: [] };
(() => {
  addEventListener('error', (e) => Q.err.push(e.message)); addEventListener('unhandledrejection', (e) => Q.err.push(String(e.reason)));
  for (const k of ['createGain', 'createBufferSource', 'createBiquadFilter', 'createStereoPanner']) {
    const P = BaseAudioContext.prototype, o = P[k];
    P[k] = function (...a) { if (this.state === 'running' && !this.__quiet && this.suspend) { this.__quiet = 1; this.suspend(); this.resume = async () => {}; } return o.apply(this, a); };
  }
  const { g, components: c, view, stats, drs } = candlemourn, T = c.Transform, cv = document.getElementById('view'), bus = g.events, { device, gl } = view.renderer.backend;
  const waiting = []; let id = 0, now = performance.now() + 50, cur = bus.head;
  const real = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (f) => { waiting.push(f); return ++id; };
  const settle = async () => { if (device) await device.queue.onSubmittedWorkDone(); else { gl.finish(); await new Promise((r) => { const m = new MessageChannel(); m.port1.onmessage = r; m.port2.postMessage(0); }); } };
  const frame = (at) => {
    now = at ?? now + 1000 / 60; for (const f of waiting.splice(0)) f(now);
    for (; cur < bus.head; cur++) { const i = cur % 1024; if (bus.type[i] !== 6) Q.ev.push([+g.time.toFixed(2), bus.type[i], bus.a[i], bus.b[i], bus.c[i], +bus.v[i].toFixed(2), +bus.w[i].toFixed(2)]); }
  };
  /** With `Q.paced = true` and the tab in front, frames come when the screen asks for them, and `n` still means sixtieths of a second. */
  const paced = async (n, each) => {
    let last = 0; const from = await new Promise((ok) => real(ok)), ahead = Math.max(0, now - from); // stepping runs ahead of the clock on the wall; a frame must never lie before the last one
    for (;;) {
      const t = await new Promise((ok) => real(ok)), i = Math.floor((t - from) * 0.06);
      if (last) Q.gaps.push(t - last); last = t;
      if (i >= n || (each && each(i) === false)) return;
      frame(t + ahead);
    }
  };
  Q.step = async (n, each) => { if (Q.paced) return paced(n, each); for (let i = 0; i < n; i++) { if (each && each(i) === false) break; frame(); if (i % 3 === 2) await settle(); } await settle(); };
  Q.perf = async (n) => {
    const o = [];
    for (let i = 0; i < n; i++) { const t = performance.now(); frame(); const m = performance.now(); await settle(); o.push([performance.now() - t, m - t, stats.sim, drs.gpuMs, stats.calls, stats.triangles, stats.characters, drs.scale]); }
    const at = (k, p) => +o.map((r) => r[k]).sort((a, b) => a - b)[Math.min(n - 1, Math.floor(n * p))].toFixed(2);
    return { size: `${innerWidth}x${innerHeight}`, tier: view.quality.tier, all: [0.5, 0.95, 0.99, 1].map((p) => at(0, p)), cpu: [0.5, 0.95, 1].map((p) => at(1, p)), sim95: at(2, 0.95), gpu: [at(3, 0.5), at(3, 0.95)], calls: at(4, 1), triangles: at(5, 1), characters: at(6, 1), scale: at(7, 0) };
  };
  Q.foes = (r = 1e9) => { const q = g.world.query(c.Fighter, c.Health, T), o = [], p = g.player; for (let i = 0; i < q.count; i++) { const e = q.ids[i]; if (e === p || g.world.has(e, c.Corpse) || c.Health.hp[e] <= 0 || c.Fighter.side[e] !== 1) continue; const d = Math.hypot(T.x[e] - T.x[p], T.z[e] - T.z[p]); if (d < r) o.push({ e, m: c.Model.id[e], d: +d.toFixed(1), x: T.x[e], z: T.z[e], hp: Math.round(c.Health.hp[e]) }); } return o.sort((a, b) => a.d - b.d); };
  /** SkillIds by place on the bar; whoever fights on her side; how often each skill has been used since `from`. */
  Q.bar = () => (g.ps.cls ? [0, 1, 2, 3, 4, 5, 6].map((n) => (g.ps.cls === 5 ? 97 : 32 + 8 * g.ps.cls) + n) : [1, 2, 3, 5, 4, 6, 7]);
  Q.guests = () => { const q = g.world.query(c.Fighter, c.Health, T), o = []; for (let i = 0; i < q.count; i++) { const e = q.ids[i]; if (e !== g.player && !g.world.has(e, c.Corpse) && c.Health.hp[e] > 0 && c.Fighter.side[e] === 0) o.push({ e, m: c.Model.id[e], hp: Math.round(c.Health.hp[e]), max: c.Health.max[e] }); } return o; };
  Q.casts = (from = 0) => { const b = Q.bar(), o = b.map(() => 0); for (const v of Q.ev) if (v[1] === CAST && v[2] === g.player && v[0] >= from) { const k = b.indexOf(v[4]); if (k >= 0) o[k]++; } return o; };
  Q.s = () => { const p = g.player, L = g.level, ps = g.ps; return { cls: ps.cls, t: +g.time.toFixed(1), place: L.place, state: L.state, x: +T.x[p].toFixed(1), z: +T.z[p].toFixed(1), hp: `${Math.round(c.Health.hp[p])}/${c.Health.max[p]}`, flame: Math.round(ps.flame), level: ps.level, chrism: ps.chrism, lamps: L.lampsLit, kills: L.kills, bag: ps.bag.length, worn: ps.equipped.map((i) => i && i.name), boss: L.bossPhase, near: Q.foes(12).length, scale: drs.scale, errors: Q.err.length }; };
  Q.screen = (x, z, y = 0) => { const a = view.camera.matrixWorldInverse.elements, k = view.camera.projectionMatrix.elements, m = (k, v) => [0, 1, 2, 3].map((r) => k[r] * v[0] + k[r + 4] * v[1] + k[r + 8] * v[2] + k[r + 12] * v[3]), q = m(k, m(a, [x, y, z, 1])); return [(q[0] / q[3] + 1) / 2 * innerWidth, (1 - q[1] / q[3]) / 2 * innerHeight]; };
  let px = 0, py = 0, buttons = 0;
  const send = (to, type, b = 0) => { for (const [K, n] of [[PointerEvent, `pointer${type}`], [MouseEvent, `mouse${type}`]]) to.dispatchEvent(new K(n, { clientX: px, clientY: py, button: b, buttons, bubbles: true, cancelable: true })); };
  Q.at = (x, z, y = 0) => { const s = Q.screen(x, z, y); px = Math.max(3, Math.min(innerWidth - 3, s[0])); py = Math.max(3, Math.min(innerHeight - 3, s[1])); send(window, 'move'); };
  Q.down = (b = 0) => { buttons |= b === 2 ? 2 : 1; send(cv, 'down', b); }; Q.up = (b = 0) => { buttons &= ~(b === 2 ? 2 : 1); send(window, 'up', b); };
  Q.key = (code, up) => window.dispatchEvent(new KeyboardEvent(up ? 'keyup' : 'keydown', { code, key: code, bubbles: true, cancelable: true })); Q.tap = (k) => { Q.key(k); Q.key(k, true); };
  Q.play = async (o) => {
    let held = 0, version = -1, path = null, w = 0, dash = -99, lance = -99, spin = -1, why = 'time', ce = Q.ev.length;
    // The bar of whoever is out (Bar in game/ids.ts), so that all six can be played. One thing at a time, never twice in 24 frames.
    const bar = Q.bar(); let last = -99;
    const use = (i, f, near, crowd) => {
      if (i - last < 24 || spin >= 0) return;
      const ps = g.ps, can = (n) => ps.unlocked[bar[n]] && ps.cooldown[bar[n]] <= 0 && ps.flame >= ps.cost[bar[n]] && !(o.only && !o.only.includes(n)), tap = (k) => { Q.tap(k); last = i; };
      const second = [f.d > 3 && ps.flame >= 30 && i - lance > 40, crowd >= 2 && i - lance > 100, f.d < 4.5 && i - lance > 90, i - lance > 150, Q.guests().length < 4 && i - lance > 50, f.d < 8 && i - lance > 90][ps.cls];
      if (can(5) && near.filter((q) => q.d < 6).length >= 6 && ps.flame > 70) tap('KeyR');
      else if (can(2) && (crowd >= 3 || (ps.cls && near.length >= 3))) { if (ps.cls) tap('KeyQ'); else { Q.key('KeyQ'); spin = i; } }
      else if (can(4) && (ps.cls ? near.length >= 2 : crowd >= 4 && ps.flame > 50)) tap('KeyE');
      else if (can(3) && (ps.cls ? crowd >= 3 || (ps.cls === 3 && near.length >= 3) : f.d < 2.2)) tap('KeyW');
      else if (can(1) && second) { Q.down(2); Q.up(2); lance = last = i; }
    };
    const let_go = () => { if (held) { Q.up(); held = 0; } };
    await Q.step((o.sec || 20) * 60, (i) => {
      const p = g.player, x = T.x[p], z = T.z[p], ps = g.ps;
      if (ps.dead || g.level.state !== 'playing') { why = `state ${g.level.state}`; return false; }
      if (o.until?.(i)) { why = 'until'; return false; }
      const near = o.fight === false ? [] : Q.foes(o.range || 9).filter((f) => g.nav.sight(x, z, f.x, f.z));
      if (c.Health.hp[p] < c.Health.max[p] * 0.4 && ps.chrism > 0 && i % 30 === 0) Q.tap('Digit1');
      for (; ce < Q.ev.length; ce++) if (Q.ev[ce][1] === 5 && i - dash > 50 && near[0]?.d < 4.5 && ps.stepCharges > 0 && Math.random() < 0.6) { const a = Math.atan2(x - near[0].x, z - near[0].z) + 1.2; Q.at(x + Math.sin(a) * 4, z + Math.cos(a) * 4); let_go(); Q.tap('Space'); dash = i; return; }
      if (i - dash < 16) return;
      if (near.length) {
        const f = near[0], crowd = near.filter((q) => q.d < 3.2).length; Q.at(f.x, f.z, 0.8);
        use(i, f, near, crowd);
        if (spin >= 0 && i - spin > 90) { Q.key('KeyQ', true); spin = -1; }
        if (!held) { Q.down(); held = 1; } path = null; return;
      }
      if (spin >= 0) { Q.key('KeyQ', true); spin = -1; }
      if (!o.goal) { let_go(); return; }
      if (!path && i % 20 === 0) { version = g.nav.path(7).version; g.nav.requestPath(7, x, z, o.goal.x, o.goal.z, 0.45); path = 'asked'; }
      const P = g.nav.path(7); if (path === 'asked' && P.version !== version && P.count) { path = []; for (let k = 0; k < P.count; k++) path.push([P.points[2 * k], P.points[2 * k + 1]]); w = 0; }
      if (!Array.isArray(path)) return;
      while (w < path.length - 1 && Math.hypot(path[w][0] - x, path[w][1] - z) < 1) w++;
      if (Math.hypot(o.goal.x - x, o.goal.z - z) < (o.near || 1.5)) { why = 'there'; return false; }
      const [tx, tz] = path[w], d = Math.hypot(tx - x, tz - z) || 1, k = Math.min(d, 6); Q.at(x + (tx - x) / d * k, z + (tz - z) / d * k); if (!held) { Q.down(); held = 1; }
    });
    let_go(); if (spin >= 0) Q.key('KeyQ', true); await Q.step(2); return { why, ...Q.s() };
  };
  // Things on the floor, wearing whatever is better, walking somewhere by way of them, lighting a lamp, getting up.
  Q.items = () => { const q = g.world.query(c.Loot, T), o = [], p = g.player; for (let i = 0; i < q.count; i++) { const e = q.ids[i]; o.push({ x: T.x[e], z: T.z[e], d: Math.hypot(T.x[e] - T.x[p], T.z[e] - T.z[p]) }); } return o.sort((a, b) => a.d - b.d); };
  Q.wear = () => { const ps = g.ps; for (let i = ps.bag.length - 1; i >= 0; i--) { const it = ps.bag[i], w = ps.equipped[it.slot]; if (!w || it.score > w.score) g.commands.equip(i); } };
  Q.go = async (goal, sec, until) => {
    let r; const from = g.time;
    while (g.time - from < sec) {
      const it = g.ps.bag.length < 12 && Q.items().find((i) => i.d < 9);
      r = await Q.play({ goal: it || goal, near: it ? 0.5 : 1.2, sec: it ? 5 : Math.max(1, sec - (g.time - from)), until: (i) => until?.() || (!it && g.ps.bag.length < 12 && i % 30 === 0 && !Q.foes(9).length && Q.items().some((k) => k.d < 8 && k.d > 1)) });
      Q.wear();
      if ((it && r.why === 'time') || r.why.startsWith('state') || (!it && r.why === 'there') || until?.()) break;
    }
    return r;
  };
  Q.lamp = async (i, sec = 25) => { const l = g.level.lamps[i], n = g.level.lampsLit; const r = l.lit ? null : await Q.go(l, sec, () => l.lit); if (r?.why === 'there') await Q.play({ sec: 2, until: () => l.lit }); return { lit: l.lit, before: n, ...(r ?? Q.s()) }; };
  Q.up2 = async () => { await Q.step(75); document.querySelector('.death button').click(); await Q.step(20); };
  Q.start = async () => { document.querySelector('button.start').click(); await new Promise((r) => setTimeout(r, 300)); if (document.querySelector('.tale.on')) { Q.tap('Escape'); await new Promise((r) => setTimeout(r, 900)); } document.querySelector('.goes.on .main')?.click(); await Q.step(60); return Q.s(); };
})();
