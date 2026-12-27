// Some thirty views of the whole game, always the same, from any build: for judging a change of the light or of the surfaces.   npx vite build first
//   node bench/views.mjs OUT [--dist DIR] [--only abbey,weir-fight] [--w 1920 --h 1080] [--tier high] [--webgl] [--png] [--again] [--settle 1] [--list] [--js "code with cm"] [--q "more=1"]
//   node bench/views.mjs --compare A B [--out DIR] [--only ...]     two folders side by side, and brightness, saturation and colour temperature of each view as numbers
//   --also "name=code with cm|name=code"   each view again with something changed (`view~name`), without going there twice
//   --hdr keeps beside each picture the light itself before bloom and grade: half floats, rgba, rows from the top, `<view>.hdr`, with its size and the grade's numbers in `<view>.json`
// Pictures that are there already are left out, unless --again. `--only` takes the beginning of a name. The page's own chance is seeded, time goes by steps, so two runs of one build are the same picture.
// A build that gathers several frames into one draws as many as it needs in `advance` (main.ts); `--q turns=4` for a quick look, --settle N to do it N times.
import fs from 'node:fs'; import path from 'node:path'; import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, only = opt('only', '').split(',').filter(Boolean), wants = (n) => !only.length || only.some((o) => n.startsWith(o));

/** One page each: what is asked of it, then its views by name. `at`: x, z or the name of a room, `by` [dx, dz] from its middle; `eye`: 1 is the game's own distance; `many`: the dead round her, `kinds` who; `keeper`: seconds after he has stood up; `near`: the same moment again from close by. */
const PAGES = [
  ['abbey', 'seed=1207&class=mourner', { hall: { at: [44, 84] }, belfry: { at: 'belfry' }, pouring: { at: 'pouring' }, names: { at: 'names' }, fight: { at: [44, 84], many: 12, kinds: [1, 1, 2, 1, 2, 1, 4, 1, 2, 3, 1, 5], near: true }, keeper: { keeper: 1.2 } }],
  ['abbey-dawn', 'seed=1207&class=mourner&dawn=0.6', { hall: { at: [44, 84] } }],
  ['abbey-morning', 'seed=1207&class=mourner&dawn=1', { hall: { at: [44, 84] } }],
  ['weir', 'area=weir&seed=1207&class=ringer', { water: { at: [66, 43] }, lane: { at: [43, 72] }, fight: { at: [43, 72], many: 14, kinds: [21, 21, 22, 21, 21, 23, 21, 22], near: true }, keeper: { keeper: 1.2 } }],
  ['weir-morning', 'area=weir&seed=1207&class=ringer&dawn=1', { water: { at: [66, 43] } }],
  ['field', 'area=field&seed=1207&class=sexton', { gap: { at: [105, 71] }, corn: { at: [39, 12] }, barn: { at: [43, 72] }, yard: { at: [90, 35] }, fight: { at: [66, 47], many: 14, kinds: [25, 25, 26, 25, 25, 27, 25, 25], near: true }, keeper: { keeper: 1.2 } }],
  ['school', 'area=school&seed=1207&class=teller', { yard: { at: [43, 97] }, room: { at: [66, 24] }, fight: { at: [44, 97], many: 12, kinds: [30, 30, 30, 29, 30, 31, 30, 30], near: true }, keeper: { keeper: 2.4 } }],
  ['snow', 'area=snow&seed=1207&class=bidder', { green: { at: 'green' }, smithy: { at: 'smithy' }, stones: { at: 'stones' }, fight: { at: 'green', many: 14, kinds: [35, 35, 36, 35, 38, 37, 35, 38], near: true }, keeper: { keeper: 1.2 } }],
  ['home', 'seed=1207&class=eater&night=9&house=all&dog=6', { fire: { home: [6, 5] }, bess: { home: [8.3, 3.4], eye: 0.5 }, table: { home: [15, 6] } }],
  ['toll', 'job=toll&seed=3&class=mourner', { mid: { at: 'job' } }],
  ['quarry', 'job=quarry&seed=3&class=mourner', { mid: { at: 'job' } }],
  ['orchard', 'job=orchard&seed=3&class=mourner', { mid: { at: 'job' } }],
  ['gate', 'job=gate&seed=3&class=mourner', { mid: { at: 'job' } }],
  ['wake', 'job=wake&seed=3&class=mourner', { mid: { at: 'job' } }],
  ['road', 'job=home&seed=3&class=mourner', { stretch: { road: 1 } }],
  ['notice', 'notice&seed=3&class=mourner', { row: { notice: [1, 6, 2] }, plates: { notice: [2, 3, 3] }, keeping: { notice: [5, 3, 0] } }],
];
/** And from close by, with --close: what is small, and what only one job has. */
const CLOSE = [
  ['small', 'seed=1207&class=mourner', { loot: { at: [44, 84], eye: 0.42, js: 'for (let k = 0; k < 10; k++) { const a = k * 0.63; cm.dropLoot(g, x + Math.sin(a) * 1.7, z + Math.cos(a) * 1.7, 6, 1, 1); }' } }],
  ['notice-small', 'notice&seed=3&class=mourner', { shelf: { notice: [1, 0, 0], shelf: true, eye: 0.42 }, niches: { notice: [2, 3, 4], eye: 0.42 }, belfry: { notice: [3, 0, 0], eye: 0.5 }, sinking: { notice: [5, -3, 2], eye: 0.45 } }],
  ['orchard-small', 'job=orchard&seed=3&class=mourner', { cart: { at: 'job', eye: 0.42 }, tree: { at: 'job', by: [5, 3], eye: 0.42 } }],
  ['gate-small', 'job=gate&seed=3&class=mourner', { capstan: { at: 'job', by: [-6, -7], eye: 0.45 }, stone: { at: 'job', eye: 0.42 } }],
  ['wake-small', 'job=wake&seed=3&class=mourner', { bier: { at: 'job', eye: 0.42 } }],
  ['toll-small', 'job=toll&seed=3&class=mourner', { gate: { at: 'job', by: [0, -7], eye: 0.45 } }],
  ['road-small', 'job=home&seed=3&class=mourner', { walkers: { road: 0, eye: 0.42, js: 'const { walkers: W, steps: S } = cm.road; S.head = 0; S.count = S.x.length; for (let i = 0; i < S.x.length; i++) { const a = i * 0.045; S.x[i] = x + Math.sin(a) * 1.9 - 0.4; S.z[i] = z + Math.cos(a) * 1.9 - 0.4; } for (let i = 0; i < 5; i++) { W.who[i] = [0, 3, 5, 8, 10][i]; W.lit[i] = 1; W.x[i] = W.px[i] = x + Math.sin(i * 1.25) * 1.6; W.z[i] = W.pz[i] = z + Math.cos(i * 1.25) * 1.6; }' } }],
];
if (a.includes('--close')) PAGES.splice(0, PAGES.length, ...CLOSE);
const all = PAGES.flatMap(([page, , views]) => Object.entries(views).flatMap(([n, v]) => (v.near ? [`${page}-${n}`, `${page}-near`] : [`${page}-${n}`])));
if (a.includes('--list')) { console.log(all.filter(wants).join('\n')); process.exit(); }

/** What the page has to know to go there. Runs in it. */
const HELP = () => {
  const cm = window.__cm, { g, T } = cm, p = g.player, C = window.candlemourn.components, rest = () => new Promise((f) => setTimeout(f, 0)), free = (x, z, r = 0.5) => { const o = new Float32Array(2); g.nav.nearestFree(x, z, r, o); return [o[0], o[1]]; };
  g.ps.godMode = true; if (g.ps.level < 6) g.ps.level = 6;
  const put = (x, z) => { T.x[p] = T.px[p] = x; T.z[p] = T.pz[p] = z; };
  const clear = () => { const q = g.world.query(C.Fighter, C.Health), boss = g.world.deref(g.level.boss); for (let i = q.count - 1; i >= 0; i--) { const e = q.ids[i]; if (e !== p && C.Fighter.side[e] === 1 && e !== boss) g.world.kill(e); } };
  const stand = async (x, z, n = 60) => { const at = free(x, z); put(...at); cm.rig.snap(...at); for (let i = 0; i < n; i++) { if (i < n - 10) clear(); await cm.tick(false, false); if (i % 30 === 0) await rest(); } put(...at); cm.rig.snap(...at); return at; };
  const spot = (at) => {
    if (at === 'job') { const j = g.dungeon.job; return [j.x, j.z + 1]; }
    if (typeof at !== 'string') return at;
    const r = g.dungeon.rooms.filter((r) => r.place === at).sort((a, b) => b.w * b.d - a.w * a.d)[0]; return [r.x + r.w / 2, r.z + r.d / 2];
  };
  window.goTo = async (v) => {
    cm.rig.eye = v.eye ?? 1; g.input.held = 0;
    if (v.home) { const h = g.dungeon.home, at = free(h.mat.x - 11 + v.home[0], h.mat.z - 1.35 + v.home[1], 0.4); g.home.inside = true; for (let i = 0; i < 1500; i++) { cm.stepOnly(); if (i % 90 === 0) await rest(); } put(...at); cm.rig.snap(...at); for (let i = 0; i < 100; i++) { await cm.tick(false, false); if (i % 30 === 0) await rest(); } put(...at); cm.rig.snap(...at); return; }
    if (v.road !== undefined) { const r = g.dungeon.road.rooms[v.road], [x, z] = await stand(r.x, r.z); if (v.js) { (0, eval)(`((cm, g, x, z) => { ${v.js} })`)(cm, g, x, z); for (let i = 0; i < 20; i++) await cm.tick(false, false); } return; }
    if (v.notice) {
      const [room, along, side] = v.notice, { hall } = cm, N = g.dungeon.notice, r = N.rooms[room], o = room === 5 ? N.rooms[4] : r, e = room === 5 ? r : N.rooms[room + 1], l = Math.hypot(e.x - o.x, e.z - o.z) || 1, ax = (e.x - o.x) / l, az = (e.z - o.z) / l;
      for (let i = 0; i < 6; i++) { g.level.gatesOpen[i] = 1; g.nav.setGate(i, true); } hall.reset(); hall.now.set(hall.light); const S = N.shelves[0], at = v.shelf ? free(S.x + Math.sin(S.rot) * 1.5, S.z + Math.cos(S.rot) * 1.5, 0.45) : free(r.x + ax * along - az * side, r.z + az * along + ax * side, 0.45); put(...at); cm.rig.snap(...at); for (let i = 0; i < 90; i++) await cm.tick(false, false); return;
    }
    if (v.keeper) {
      const l = g.dungeon.arenaLamps, b = l.length ? { x: l.reduce((s, q) => s + q.x, 0) / l.length, z: l.reduce((s, q) => s + q.z, 0) / l.length } : g.dungeon.boss, who = () => g.world.deref(g.level.boss);
      for (let i = 0; i < 3; i++) if (g.level.lamps[i]) g.level.lamps[i].lit = true; g.level.lampsLit = 3; clear(); await stand(b.x + 2, b.z + 3, 50);
      for (let i = 0; i < 7000; i++) { cm.stepOnly(); if (i % 120 === 0) await rest(); const e = who(); if (e < 0) continue; if (g.level.bossPhase > 0) break; put(T.x[e] + 1.3, T.z[e] + 3); }
      const e = who(); if (e < 0) return 'nobody came'; put(T.x[e] + 1.5, T.z[e] + 3); for (let i = 0; i < v.keeper * 60; i++) await cm.tick(false, false); cm.rig.snap(T.x[e] + 1, T.z[e] + 1.6); return `part ${g.level.bossPhase}`;
    }
    const m = spot(v.at), [x, z] = await stand(m[0] + (v.by?.[0] ?? 0), m[1] + (v.by?.[1] ?? 0)); if (v.js) { (0, eval)(`((cm, g, x, z) => { ${v.js} })`)(cm, g, x, z); for (let i = 0; i < 90; i++) await cm.tick(false, false); } if (!v.many) return;
    clear(); for (let i = 0; i < v.many; i++) { const k = i * 2.4 + 0.6, r = 1.9 + Math.sqrt(i) * 0.7, [X, Z] = free(x + Math.sin(k) * r, z + Math.cos(k) * r, 0.45), e = cm.spawnEnemy(g, v.kinds[i % v.kinds.length], X, Z, Math.atan2(x - X, z - Z), -1, 'idle', 3); if (e >= 0) { cm.wake(g, e, 0); C.Health.hp[e] = C.Health.max[e] = 1e4; } }
    g.input.aimX = x + 1.6; g.input.aimZ = z + 1.2; for (let i = 0; i < 74; i++) { g.input.held = 257; if (i === 0) g.input.pressed = 257; await cm.tick(false, false); if (i % 20 === 0) await rest(); } g.input.held = 0;
  };
  /** Nothing moves any more; frames are drawn until the picture stands. */
  window.settleDown = async (n) => { const { pipeline, view } = cm, R = view.renderer.info; await cm.advance(0.004); for (let i = 1; i < n; i++) await cm.advance(0); R.reset(); pipeline.render(view.scene, view.fxScene, cm.rig.camera); return `draws ${R.render.drawCalls} tris ${R.render.triangles} MB ${Math.round(R.memory.total / 1048576)}`; };
};

async function take(out) {
  fs.mkdirSync(out, { recursive: true }); const ext = a.includes('--png') ? 'png' : 'jpg', gl = a.includes('--webgl'), t0 = Date.now(), sec = () => `${((Date.now() - t0) / 1000).toFixed(0)} s`, W = +opt('w', 1920), H = +opt('h', 1080);
  const site = await serve(opt('dist', 'dist')), browser = await launch(gl), left = (n) => wants(n) && (a.includes('--again') || !fs.existsSync(`${out}/${n}.${ext}`));
  try {
    for (const [page, q, views] of PAGES) {
      const views_ = Object.entries(views), mine = views_.filter(([n, v]) => left(`${page}-${n}`) || (v.near && left(`${page}-near`))); if (!mine.length) continue;
      // Loaded small, so that all that is drawn while loading costs little without a graphics card.
      const ctx = await browser.newContext({ viewport: { width: 480, height: 270 } }), log = [], tab = { newPage: async (o) => { const t = await ctx.newPage(); await t.addInitScript(() => { let s = 1; Math.random = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }); return t; } };
      const got = await open(tab, `${site.url}?still&ui&mute&tier=${opt('tier', 'high')}&${q}${gl ? '&webgl' : ''}${opt('q', '') && '&' + opt('q', '')}`, 480, 270), p = got.page; console.log(page, 'stands', sec());
      await p.evaluate(HELP); await p.evaluate(async (js) => { const cm = window.__cm; await cm.presenters.find((q) => q.name === 'dungeon').sharpen(); if (js) await (0, eval)(`(async (cm) => { ${js} })`)(cm); }, opt('js', ''));
      const shot = async (n) => {
        await p.setViewportSize({ width: W, height: H }); await p.waitForTimeout(150); const c = await p.evaluate(async (n) => { window.__cm.resize(); return window.settleDown(n); }, +opt('settle', 0)); await p.waitForTimeout(100);
        await p.screenshot({ path: `${out}/${n}.${ext}`, ...(ext === 'jpg' ? { type: 'jpeg', quality: 95 } : {}), timeout: 240000, style: '#loading,#ui{display:none!important}' }); console.log(n, c, sec());
        for (const [v, js] of opt('also', '').split('|').filter(Boolean).map((t) => [t.slice(0, t.indexOf('=')), t.slice(t.indexOf('=') + 1)])) { await p.evaluate(async (js) => { (0, eval)(`((cm) => { ${js} })`)(window.__cm); return window.settleDown(0); }, js); await p.waitForTimeout(100); await p.screenshot({ path: `${out}/${n}~${v}.${ext}`, ...(ext === 'jpg' ? { type: 'jpeg', quality: 95 } : {}), timeout: 240000, style: '#loading,#ui{display:none!important}' }); console.log(' ', v, sec()); }
        if (a.includes('--hdr')) {
          const { size, knobs, raw } = await p.evaluate(async () => {
            const { pipeline: P, view } = window.__cm, rt = P.hdr.rt, w = rt.width, h = rt.height, px = await view.renderer.readRenderTargetPixelsAsync(rt, 0, 0, w, h), b = new Uint8Array(px.buffer, px.byteOffset, px.byteLength); let raw = ''; for (let i = 0; i < b.length; i += 32768) raw += String.fromCharCode(...b.subarray(i, i + 32768));
            const knobs = {}; for (const [k, v] of Object.entries(P)) if (v?.isUniformNode) { const x = v.value; knobs[k] = typeof x === 'number' ? x : x?.isColor ? [x.r, x.g, x.b] : x?.toArray?.() ?? null; } return { size: [w, h, px.byteLength / h], knobs, raw: btoa(raw) };
          });
          fs.writeFileSync(`${out}/${n}.hdr`, Buffer.from(raw, 'base64')); fs.writeFileSync(`${out}/${n}.json`, JSON.stringify({ size, knobs }));
        }
        await p.setViewportSize({ width: 480, height: 270 }); await p.waitForTimeout(50); await p.evaluate(() => window.__cm.resize());
      };
      // Every view of a page is gone to in its order, also those nobody asked for: a fight goes by what was before it.
      const pass = () => p.evaluate(() => window.__cm.tick(false, false)), last = views_.findIndex(([n]) => n === mine.at(-1)[0]);
      for (const [n, v] of views_.slice(0, last + 1)) {
        const said = await p.evaluate((v) => window.goTo(v), v); if (said) console.log(' ', said); await (left(`${page}-${n}`) ? shot(`${page}-${n}`) : pass());
        if (v.near) { await p.evaluate(() => { window.__cm.rig.eye = 0.494; }); await (left(`${page}-near`) ? shot(`${page}-near`) : pass()); }
      }
      log.push(...got.log); const bad = [...new Set(log)].filter((l) => !/preload|KTX2/.test(l)); if (bad.length) console.log(bad.slice(0, 6).join('\n')); await ctx.close();
    }
  } finally { await browser.close(); site.close(); }
}

/** Brightness as the eye has it (0 to 100, L*), how much colour (C*, mean over the picture), the temperature of what all its light adds up to, and how much is lost in black or white. */
async function compare(A, B) {
  const out = opt('out', path.join(B, 'compare')), site = [await serve(A), await serve(B)], browser = await launch(true); fs.mkdirSync(out, { recursive: true });
  const has = (d, n) => ['jpg', 'png'].map((e) => `${n}.${e}`).find((f) => fs.existsSync(path.join(d, f))), rows = []; let lacks = 0;
  try {
    const page = await browser.newPage({ viewport: { width: 1920, height: 560 } });
    for (const n of all.filter(wants)) {
      const f = [has(A, n), has(B, n)]; if (!f[0] || !f[1]) { lacks++; continue; }
      const r = await page.evaluate(async (data) => {
        const lin = new Float64Array(256).map((_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }), F = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116), got = []; document.body.style.cssText = 'margin:0;background:#000;display:flex'; document.body.innerHTML = ''; let one = null, away = 0;
        for (const d of data) {
          const im = new Image(); im.src = d; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); const px = x.getImageData(0, 0, c.width, c.height).data; im.style.width = '50%'; document.body.append(im);
          let L = 0, S = 0, R = 0, G = 0, B = 0, dark = 0, white = 0, m = 0; for (let i = 0; i < px.length; i += 4) { const r = lin[px[i]], g = lin[px[i + 1]], b = lin[px[i + 2]], X = F((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505), Yy = 0.2126 * r + 0.7152 * g + 0.0722 * b, Y = F(Yy), Z = F((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089), l = 116 * Y - 16; L += l; S += Math.hypot(500 * (X - Y), 200 * (Y - Z)); R += r; G += g; B += b; if (l < 4) dark++; if (Math.max(px[i], px[i + 1], px[i + 2]) > 251) white++; m++; if (one) away += Math.abs(px[i] - one[i]) + Math.abs(px[i + 1] - one[i + 1]) + Math.abs(px[i + 2] - one[i + 2]); }
          const X = 0.4124 * R + 0.3576 * G + 0.1805 * B, Y = 0.2126 * R + 0.7152 * G + 0.0722 * B, Z = 0.0193 * R + 0.1192 * G + 0.9505 * B, x0 = X / (X + Y + Z), y0 = Y / (X + Y + Z), k = (x0 - 0.332) / (0.1858 - y0);
          got.push([L / m, S / m, 449 * k ** 3 + 3525 * k ** 2 + 6823.3 * k + 5520.33, (100 * dark) / m, (100 * white) / m]); one ??= px; if (one.length !== px.length) away = NaN;
        }
        return { got, away: away / (one.length * 0.75) };
      }, f.map((x, i) => `data:image/${x.endsWith('png') ? 'png' : 'jpeg'};base64,${fs.readFileSync(path.join(i ? B : A, x)).toString('base64')}`));
      await page.waitForTimeout(50); await page.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 90, clip: { x: 0, y: 0, width: 1920, height: 540 } }); rows.push([n, r]);
      const [p, q] = r.got, d = (i, k = 1) => `${p[i].toFixed(k).padStart(6)} ${q[i].toFixed(k).padStart(6)}`, mood = Math.abs(q[0] - p[0]) > Math.max(1.5, p[0] * 0.07) || Math.abs(q[1] - p[1]) > Math.max(1.2, p[1] * 0.12) || Math.abs(q[2] / p[2] - 1) > 0.06;
      if (rows.length === 1) console.log(`${'view'.padEnd(20)} brightness L*  colour C*      kelvin         black %        white %        apart (of 255)`); console.log(n.padEnd(20), d(0), ' ', d(1), ' ', d(2, 0), ' ', d(3), ' ', d(4), ' ', r.away.toFixed(1).padStart(5), mood ? '  MOOD' : '');
    }
    if (lacks) console.log(`${lacks} views are not in both`);
  } finally { await browser.close(); site.forEach((s) => s.close()); }
}
if (a.includes('--compare')) { const i = a.indexOf('--compare'); await compare(a[i + 1], a[i + 2]); } else await take(a[0]);
