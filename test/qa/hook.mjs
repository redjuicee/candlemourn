/**
 * The only file that knows how to reach inside the running game. It runs in the page.
 *
 * Needs from the game: `window.candlemourn = { g, view }` (the Game and the View), set once the loading
 * screen is done. Component arrays come from the module itself: the Vite dev server hands back the same
 * module instance. A built page has no such address, so there the game must also set `components`.
 */
export function installProbe() {
  const Q = (window.__qa = { errors: [], events: [], lost: null, ready: false, bar: [], menus: 0, defaults: {} });
  const note = (kind, text) => { if (Q.errors.length < 200) Q.errors.push({ kind, text: String(text).slice(0, 600) }); };
  addEventListener('error', (e) => note('error', e.message || (e.target && (e.target.src || e.target.href)) || 'resource'), true);
  addEventListener('unhandledrejection', (e) => note('rejection', e.reason?.stack || e.reason));
  // Did the game keep the browser from acting on these? Read after every other listener has run.
  for (const type of ['contextmenu', 'keydown']) addEventListener(type, (e) => setTimeout(() => {
    Q.defaults[type === 'keydown' ? e.code : type] = e.defaultPrevented;
    if (type === 'contextmenu' && !e.defaultPrevented) Q.menus++;
  }), true);
  addEventListener('webglcontextlost', () => { Q.lost = 'webgl'; }, true);

  let g = null, C = null, cursor = 0;
  const CAP = 1024;
  const attach = async () => {
    const bar = document.querySelector('#loading-bar i');
    if (bar) { const w = parseFloat(bar.style.width) || 0; if (Q.bar[Q.bar.length - 1] !== w) Q.bar.push(w); }
    const root = window.candlemourn;
    if (!root?.g) return setTimeout(attach, 50);
    try { C = root.components ?? await import(/* @vite-ignore */ new URL('src/game/components.ts', document.baseURI).href); }
    catch (e) { note('hook', `no component arrays: ${e}`); return; }
    g = root.g; cursor = g.events.head; Q.ready = true;
    const pump = () => {
      const now = window.candlemourn.g;
      if (now !== g) { g = now; cursor = g.events.head; }
      const b = g.events;
      if (cursor < b.head - CAP) { note('hook', `${b.head - CAP - cursor} events missed`); cursor = b.head - CAP; }
      for (; cursor < b.head; cursor++) {
        const i = cursor % CAP;
        Q.events.push({ t: g.time, type: b.type[i], a: b.a[i], b: b.b[i], c: b.c[i], x: b.x[i], z: b.z[i], v: b.v[i], w: b.w[i] });
      }
      if (Q.events.length > 20000) Q.events.splice(0, 10000);
      requestAnimationFrame(pump);
    };
    pump();
  };
  attach();

  const list = (query) => Array.from(query.ids.subarray(0, query.count));
  Q.state = () => {
    const { Transform: T, Health: H, Model: M, Fighter: F, Corpse, Loot, Anim } = C, p = g.player, ps = g.ps, L = g.level;
    const one = (e) => ({ e, model: M.id[e], x: T.x[e], z: T.z[e], hp: H.hp[e], max: H.max[e], clip: Anim.clip[e] });
    const v = window.candlemourn.view, canvas = document.querySelector('#view');
    return {
      time: g.time, tick: g.tick, state: L.state, place: L.place, lampsLit: L.lampsLit, kills: L.kills,
      lamps: L.lamps.map((l) => ({ ...l })), arenaLamps: L.arenaLamps.map((l) => ({ ...l })), gates: Array.from(L.gatesOpen),
      player: { ...one(p), rot: T.rot[p] }, dead: ps.dead, level: ps.level, xp: ps.xp,
      flame: ps.flame, flameMax: ps.flameMax, light: ps.lanternRadius, chrism: ps.chrism, steps: ps.stepCharges,
      cooldown: Array.from(ps.cooldown.subarray(0, 9)), cost: Array.from(ps.cost.subarray(0, 9)), unlocked: Array.from(ps.unlocked.subarray(0, 9)),
      equipped: ps.equipped.map((i) => i && i.name), bag: ps.bag.map((i) => i.name), bagMax: ps.bagMax,
      input: { aimX: g.input.aimX, aimZ: g.input.aimZ, hover: g.input.hover, held: g.input.held },
      foes: list(g.world.query(F, H, T)).filter((e) => e !== p && !g.world.has(e, Corpse)).map(one),
      loot: list(g.world.query(Loot, T)).map((e) => ({ e, x: T.x[e], z: T.z[e], rarity: Loot.rarity[e] })),
      live: g.world.live, boss: L.boss, bossPhase: L.bossPhase, start: { ...g.dungeon.start }, bossAt: { ...g.dungeon.boss },
      view: { w: canvas.clientWidth, h: canvas.clientHeight, bufW: canvas.width, bufH: canvas.height, aspect: v.camera.aspect, tier: v.quality.tier, webgpu: !!v.renderer.backend?.isWebGPUBackend },
      focus: document.activeElement?.id || document.activeElement?.tagName, visible: document.body.innerText.slice(0, 1500),
    };
  };
  /** World point to CSS pixels, with the camera the player is looking through. */
  Q.toScreen = (x, y, z) => {
    const cam = window.candlemourn.view.camera, a = cam.matrixWorldInverse.elements, b = cam.projectionMatrix.elements;
    const m = (k, X, Y, Z, W) => [0, 1, 2, 3].map((r) => k[r] * X + k[r + 4] * Y + k[r + 8] * Z + k[r + 12] * W);
    const c = m(b, ...m(a, x, y, z, 1));
    return { x: (c[0] / c[3] + 1) / 2 * innerWidth, y: (1 - c[1] / c[3]) / 2 * innerHeight };
  };
  /** Shortcuts, so a test of the belfry need not start on the stair. They never replace a played run. */
  Q.cheat = (what, a, b, c) => {
    const { Transform: T, Health: H, Motion: V } = C, p = g.player;
    if (what === 'to') { T.x[p] = T.px[p] = a; T.z[p] = T.pz[p] = b; V.vx[p] = V.vz[p] = V.kx[p] = V.kz[p] = 0; }
    if (what === 'hp') H.hp[a < 0 ? p : a] = b;
    if (what === 'flame') g.ps.flame = a;
    if (what === 'unlock') g.ps.unlocked.fill(1, 1, 9);
    if (what === 'ready') { g.ps.cooldown.fill(0); g.ps.stepCharges = g.ps.stepChargesMax; }
    if (what === 'god') g.ps.godMode = !!a;
    if (what === 'free') { const out = new Float32Array(2); return g.nav.nearestFree(a, b, c ?? 0.5, out) ? { x: out[0], z: out[1] } : null; }
    if (what === 'clear') return g.nav.lineClear(T.x[p], T.z[p], a, b, 0.5);
  };
}
