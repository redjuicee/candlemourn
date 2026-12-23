// A visit with a made-up controller and nothing else: the title, the story, who goes in, a fight, a lamp, the door beside it, somebody at home and her page.
//   npx vite build && node bench/pad.mjs /tmp/out [--from 3] [--upto 4]   (1 title to first stair, 2 a fight, 3 lamp, dish and door, 4 at home, 5 pause, cable and keys)
// She is put down near each thing (there is no graphics card here, and the way there would take minutes); everything she does there, a button does.
import { launch, serve } from './browser.mjs';
import fs from 'node:fs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, out = a[0] ?? '/tmp/pad', upto = +opt('upto', 9), from = +opt('from', 1), t0 = Date.now();
fs.mkdirSync(out, { recursive: true });
const site = await serve(opt('dist', 'dist')), browser = await launch(false), page = await browser.newPage({ viewport: { width: 960, height: 540 } }), log = [];
page.on('pageerror', (e) => log.push(String(e.stack ?? e))); page.on('console', (m) => { if (m.type() === 'error') log.push(m.text().slice(0, 300)); });
await page.addInitScript(() => {
  const P = (window.P = { connected: false, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), vibrationActuator: { playEffect: (...x) => { window.shakes = (window.shakes ?? 0) + 1; return Promise.resolve(x); } } });
  Object.defineProperty(navigator, 'getGamepads', { value: () => [P.connected ? P : null, null, null, null] });
  window.plug = (on) => { P.connected = on; dispatchEvent(new Event(on ? 'gamepadconnected' : 'gamepaddisconnected')); };
  const frames = (n) => new Promise((ok) => { const f = () => (n-- <= 0 ? ok() : requestAnimationFrame(f)); f(); });
  window.frames = frames; window.set = (b, on) => { P.buttons[b].pressed = on; P.buttons[b].value = on ? 1 : 0; };
  window.tap = async (b, n = 3) => { set(b, true); await frames(n); set(b, false); await frames(3); };
  window.stick = (x, y, right) => { P.axes[right ? 2 : 0] = x; P.axes[right ? 3 : 1] = y; };
  // Points a stick at a place in the world, as somebody would who sees the picture.
  window.towards = (x, z, right) => { const cm = window.__cm, m = cm.view.camera.matrixWorld.elements, dx = x - cm.T.x[cm.g.player], dz = z - cm.T.z[cm.g.player], n = Math.hypot(dx, dz), l = Math.hypot(m[0], m[2]); stick((dx * m[0] + dz * m[2]) / n / l, (dz * m[0] - dx * m[2]) / n / l, right); return n; };
  window.put = (x, z) => { const cm = window.__cm, p = cm.g.player, s = new Float32Array(2); cm.g.nav.nearestFree(x, z, 0.5, s); cm.T.x[p] = cm.T.px[p] = s[0]; cm.T.z[p] = cm.T.pz[p] = s[1]; };
  // Without a card the picture is what takes the time, and nobody looks at it but when one is kept.
  window.undrawn = () => { window.__cm.pipeline.render = () => {}; };
  // Nobody awake about: it is about the buttons.
  window.clear = (r = 18) => { const cm = window.__cm, { g, T } = cm, c = window.candlemourn.components, q = g.world.query(c.Brain), p = g.player; for (let i = q.count - 1; i >= 0; i--) { const e = q.ids[i]; if (Math.hypot(T.x[e] - T.x[p], T.z[e] - T.z[p]) < r && !g.world.has(e, c.Corpse)) cm.damage(g, e, p, 1e9, 0, 0, 1, 0); } };
  // By pictures as well as by seconds: what the interface does it does from one picture to the next, and a busy machine draws one in two seconds.
  window.until = async (f, s = 60) => { const t = performance.now(); let drawn = 0; while (performance.now() - t < s * 1000 || (drawn < 60 && performance.now() - t < 180000)) { drawn++; if (f()) return true; await frames(1); /* No card here: a few steps more for each picture, with whatever is held down. */ if (window.__cm?.g.tick > 0 && !document.querySelector('.menu.on')) for (let k = 0; k < 9; k++) { window.__cm.stepOnly(); if (k % 3 === 2) await new Promise((r) => setTimeout(r, 0)); if (f()) return true; } } return false; };
});
const at = () => `${((Date.now() - t0) / 1000).toFixed(0)} s`, ok = (what, x) => console.log(`${x ? 'yes' : 'NO '}  ${what}  (${at()})`), shot = async (n, world = false) => { if (world) await page.evaluate(async () => { const p = window.__cm.pipeline; delete p.render; await window.__cm.advance(0); window.undrawn(); }); await page.screenshot({ path: `${out}/${n}.png`, timeout: 90000 }); await page.evaluate(() => document.getElementById('mirror')?.remove()); }, run = (f, x) => page.evaluate(f, x);
const A = 0, B = 1;
if (from > 1) await page.addInitScript(() => localStorage.setItem('candlemourn.told.1', JSON.stringify({ told: true })));
try {
  await page.goto(`${site.url}?tier=low&mute&seed=3&scale=0.5${from > 1 ? '&class=mourner' : ''}`);
  await page.waitForFunction(() => document.getElementById('loading')?.classList.contains('ready') || window.__cmError, null, { timeout: 240000, polling: 100 });
  ok('nothing is asked of a controller that is not there', await run(() => !document.body.classList.contains('bypad')));
  await run(() => plug(true)); await run(() => tap(3)); ok('on the title the button has the ring', await run(() => document.querySelector('.padat')?.textContent)); await shot('1-title');
  await run((A) => tap(A), A); await page.waitForTimeout(2500);
  if (from === 1) {
  ok('the story is up', await run(() => !!document.querySelector('.tale.on'))); await run((A) => tap(A), A); await page.waitForTimeout(900); await shot('2-story');
  await run((B) => tap(B), B); await page.waitForSelector('.goes.on', { timeout: 30000 }); await page.waitForTimeout(1200);
  await run(async () => { stick(1, 0); await frames(4); stick(0, 0); await frames(4); }); ok(`who goes in: ${await run(() => document.querySelector('.padat')?.className)}`, true); await shot('3-who');
  }
  for (let i = 0; i < 6 && await run(() => !!document.querySelector('.goes.on')); i++) { await run(async (A) => { const go = document.querySelector('.padat'); await tap(A); }, A); await page.waitForTimeout(700); if (await run(() => !!document.querySelector('.goes.on') && !document.querySelector('.padat.main'))) await run(async () => { stick(0, 1); await frames(4); stick(0, 0); await frames(4); }); }
  await page.waitForFunction(() => window.__cm?.g.tick > 5 && !document.querySelector('.goes.on'), null, { timeout: 90000 }); ok('she stands at the first stair', true); await run(() => { undrawn(); window.__cm.g.ps.godMode = true; /* it is about the buttons */ });
  if (upto < 2) throw 0;
  if (from < 3) {
  // Walking, and the first of them.
  const w = await run(async () => { const { g, T } = window.__cm, x = T.x[g.player], z = T.z[g.player], r = g.dungeon.start.rot; towards(x + Math.sin(r) * 5, z + Math.cos(r) * 5); await until(() => Math.hypot(T.x[g.player] - x, T.z[g.player] - z) > 1.5, 20); stick(0, 0); return Math.hypot(T.x[g.player] - x, T.z[g.player] - z); }); ok(`the stick walks her ${w.toFixed(1)} m`, w > 1.4);
  const fight = await run(async (A) => {
    const cm = window.__cm, { g, T, H } = cm, c = window.candlemourn.components, q = g.world.query(c.Brain); let e = -1, least = 1e9; for (let i = 0; i < q.count; i++) { const k = q.ids[i], d = Math.hypot(T.x[k] - T.x[g.player], T.z[k] - T.z[g.player]); if (d < least && !g.world.has(k, c.Corpse)) { least = d; e = k; } }
    put(T.x[e] + 4, T.z[e] + 0.5); await frames(6); towards(T.x[e], T.z[e]); await frames(3); stick(0, 0); const kills = g.level.kills, h = g.world.ref(e); await frames(2); window.meant = g.input.hover === h; g.ps.godMode = true; /* it is about the buttons */ return least;
  }, A); await page.waitForTimeout(600); ok(`one of the dead is meant (nearest was ${fight.toFixed(0)} m off)`, await run(() => window.__cm.g.input.hover !== 0 && window.__cm.g.input.pad)); await shot('4-fight', true);
  ok('A finishes them', await run(async (A) => { const { g, T } = window.__cm, k = g.level.kills; set(A, true); const done = await until(() => { const e = g.input.hover ? g.world.deref(g.input.hover) : -1; if (e >= 0 && Math.hypot(T.x[e] - T.x[g.player], T.z[e] - T.z[g.player]) > 2.5) towards(T.x[e], T.z[e]); else stick(0, 0); return g.level.kills >= k + 2; }, 90); set(A, false); stick(0, 0); window.killed = g.level.kills - k; return done; }, A));
  ok(`the hands shook ${await run(() => window.shakes ?? 0)} times`, await run(() => (window.shakes ?? 0) > 0));
  console.log(await run(() => { const { g } = window.__cm; return `dead ${g.ps.dead} hover ${g.input.hover} steps ${g.ps.stepCharges}/${g.ps.stepChargesMax} pages ${[...document.querySelectorAll('#ui > .on')].map((e) => e.className)}`; })); ok('B is the step', await run(async (B) => { const { g, T } = window.__cm, p = g.player, x = T.x[p], z = T.z[p]; /* godMode spares the charge, and one comes back in three seconds: where she stands says it, and that nobody pushed the stick */ stick(0, 0); set(B, true); const went = await until(() => Math.hypot(T.x[p] - x, T.z[p] - z) > 1.5, 20); set(B, false); await frames(3); return went; }, B)); await shot('5-after', true);
  }
  if (upto < 3) throw 0;
  if (from < 4) {
  // The lamp, and the door beside it.
  ok('a lamp is lit by standing at it', await run(async () => { const cm = window.__cm, { g, T, H } = cm, c = window.candlemourn.components, l = g.level.lamps[0], q = g.world.query(c.Brain); for (let i = q.count - 1; i >= 0; i--) { const e = q.ids[i]; if (Math.hypot(T.x[e] - l.x, T.z[e] - l.z) < 16 && !g.world.has(e, c.Corpse)) cm.damage(g, e, g.player, 1e9, 0, 0, 1, 0); } put(l.x + 4, l.z + 2); await until(() => towards(l.x, l.z) < 1.6, 20); stick(0, 0); return until(() => l.lit, 40); }));
  // The dishes: nobody takes one in a fight, and that counts by pictures, not by steps: wait until their row says so itself.
  const row = () => run(() => { const { g } = window.__cm, b = document.querySelector('.dishes'); return `offers ${g.run.offers.length} row ${b?.className} pages ${window.__cm.g.home.inside}`; });
  await run(async () => { const { g } = window.__cm; await until(() => g.run.offers.length > 0, 20); });
  const clear = () => run(() => window.clear(45)); // whoever comes along later would make it a fight again, and in a fight there are no dishes
  await run(() => { const { g } = window.__cm, o = g.run.offers[0]; if (o) put(o.x + 1.5, o.z + 0.4); }); await clear();
  const dish = await run(async (A) => { const { g } = window.__cm, gifts = g.run.offers.length; if (!gifts) return 'none were set out'; const quiet = await until(() => document.querySelector('.dishes.on') && !document.querySelector('.dishes.fight') && document.querySelector('.dishes .lk-key'), 60); if (g.run.offers.length < gifts) return 'one was taken by standing'; if (!quiet) return 'the row never came'; await tap(A); return (await until(() => g.run.offers.length < gifts || g.run.takes === 0, 20)) || 'A did nothing'; }, A);
  ok(`A takes a dish ${dish === true ? '' : `(${dish}; ${await row()})`}`, dish === true);
  // The door: what lies there is taken first, as it should be; then A is about the door.
  await run(async () => { const { g } = window.__cm, d = g.dungeon.home.doors[0]; put(d.x + Math.sin(d.rot) * 2, d.z + Math.cos(d.rot) * 2); await frames(2); }); await clear();
  const door = await run(async (A) => { const { g, T } = window.__cm, c = window.candlemourn.components, d = g.dungeon.home.doors[0]; for (let i = 0; i < 12; i++) { const n = Math.hypot(T.x[g.player] - d.x, T.z[g.player] - d.z); if (n > 2.6) put(d.x + Math.sin(d.rot) * 2, d.z + Math.cos(d.rot) * 2); towards(d.x, d.z); await frames(2); stick(0, 0); await frames(3); const over = g.input.hover ? g.world.deref(g.input.hover) : -1; if (over >= 0 && g.world.has(over, c.Doorway)) return true; if (over >= 0 && g.world.has(over, c.Loot)) { await tap(A); await until(() => !g.world.deref(g.input.hover) || !g.world.isAlive(over), 5); } } const over = g.input.hover ? g.world.deref(g.input.hover) : -1; return `it is about ${over < 0 ? 'nothing' : g.world.has(over, c.Brain) ? 'one of the dead' : g.world.has(over, c.Loot) ? 'a thing on the floor' : over}; lamp ${g.level.lamps[0].lit}`; }, A);
  ok(`the door is what A is about ${door === true ? '' : door}`, door === true); await shot('6-door', true);
  ok('A goes through it', await run(async (A) => { const { g } = window.__cm; await tap(A, 6); return until(() => g.home.inside && g.home.passing <= 0, 40); }, A));
  }
  if (upto < 4) throw 0;
  if (from >= 4) await run(async (A) => { const { g } = window.__cm, l = g.level.lamps[0], d = g.dungeon.home.doors[0]; g.ps.godMode = true; put(l.x + 1.2, l.z + 1); clear(); await until(() => l.lit, 40); await until(() => g.run.offers.length > 0, 10); put(d.x + Math.sin(d.rot) * 2, d.z + Math.cos(d.rot) * 2); clear(); await until(() => false, 2); put(d.x + Math.sin(d.rot) * 2, d.z + Math.cos(d.rot) * 2); towards(d.x, d.z); await frames(2); stick(0, 0); await frames(2); g.run.offers.length = 0; await tap(A, 6); await until(() => g.home.inside && g.home.passing <= 0, 40); }, A);
  if (from < 5) {
  const how = () => run(() => { const { g, T } = window.__cm, h = g.dungeon.home, s = h.stand[2], c = window.candlemourn.components, o = g.input.hover ? g.world.deref(g.input.hover) : -1; return `inside ${g.home.inside} passing ${g.home.passing} talking ${g.home.talking} reading ${g.home.reading} booking ${g.home.booking} asking ${g.home.asking} from her place ${Math.hypot(T.x[g.player] - s.x, T.z[g.player] - s.z).toFixed(2)} hover ${o} folk ${o >= 0 && g.world.has(o, c.Folk)} pad ${g.input.pad} tick ${g.tick}`; }); console.log(await how());
  ok('A talks to Bess', await run(async (A) => { const { g, T } = window.__cm, h = g.dungeon.home, p = h.people[2], s = h.stand[2]; put(s.x + 0.8, s.z + 0.8); await frames(4); towards(p.x, p.z); await frames(2); stick(0, 0); await frames(3); await tap(A, 6); return until(() => g.home.talking > 0, 20); }, A)); console.log(await how()); await page.waitForTimeout(900);
  ok(`her page has a choice on it: ${await run(() => document.querySelector('.padat')?.className)}`, await run(() => !!document.querySelector('.padat'))); await shot('7-page', true);
  const been = await run(async () => { const seen = []; for (const [x, y] of [[1, 0], [1, 0], [0, 1], [0, 1], [-1, 0], [0, -1]]) { stick(x, y); await frames(3); stick(0, 0); await frames(3); const e = document.querySelector('.padat'), r = e?.getBoundingClientRect(); seen.push(r ? `${Math.round(r.left)},${Math.round(r.top)}` : '-'); } return seen; }); ok(`the stick goes over it: ${been.join(' ')}`, new Set(been).size > 2);
  ok('B shuts it', await run(async (B) => { const { g } = window.__cm; await tap(B); return until(() => g.home.talking === 0, 6); }, B));
  await run(() => tap(13)); await page.waitForTimeout(700); ok('down on the cross opens her keepsakes', await run(() => !!document.querySelector('.pg-keepsakes.on'))); await shot('8-keepsakes', true);
  await run(() => tap(5)); await page.waitForTimeout(500); ok(`the shoulder turns the leaf: ${await run(() => document.querySelector('.pg.on')?.className)}`, await run(() => !document.querySelector('.pg-keepsakes.on'))); await run((B) => tap(B), B);
  }
  if (upto < 5) throw 0;
  await run(() => tap(9)); await page.waitForTimeout(700); ok('start is the pause', await run(() => !!document.querySelector('.menu.on'))); await shot('9-pause'); await run((B) => tap(B), B); await page.waitForTimeout(300);
  ok('the cable is pulled: it waits, and says so', await run(async () => { plug(false); await frames(3); return document.querySelector('.menu.on .under')?.textContent; })); await shot('10-lost');
  // And the keys of one's own, by mouse.
  await page.evaluate(() => { [...document.querySelectorAll('.menu .item')].find((b) => b.textContent === 'Settings').click(); }); await page.evaluate(() => { [...document.querySelectorAll('.menu .item')].find((b) => b.textContent === 'Keys and controller').click(); }); await page.waitForTimeout(300);
  await page.click('.switch.key[data-act=q]'); await page.keyboard.press('KeyT'); await page.waitForTimeout(200); await shot('11-keys'); ok('Q is T now, on the bar as well', await run(() => document.querySelector('.switch.key[data-act=q]').textContent === 'T' && [...document.querySelectorAll('.hud .tag .lk-key')].some((e) => e.textContent === 'T')));
  await page.click('.switch.wide'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  await page.waitForFunction(() => !document.querySelector('.menu.on'), null, { timeout: 30000 }).catch(() => {}); await run(() => { const { g, T } = window.__cm; window.p0 = [T.x[g.player], T.z[g.player]]; });
  // Whichever of the four is free there: she may stand with her back to a wall.
  let walked = false; for (const k of ['KeyS', 'KeyA', 'KeyW', 'KeyD']) { await page.keyboard.down(k); walked = await run(() => until(() => { const { g, T } = window.__cm; return Math.hypot(T.x[g.player] - p0[0], T.z[g.player] - p0[1]) > 0.4; }, 12)); await page.keyboard.up(k); if (walked) { ok(`${k} walks her`, true); break; } }
  if (!walked) ok(`W A S D walk her: ${await run(() => { const { g } = window.__cm; return `pages ${[...document.querySelectorAll('#ui > .on')].map((e) => e.className)} dead ${g.ps.dead} pad ${g.input.pad}`; })}`, false); await shot('12-walk', true);
} catch (e) { if (e !== 0) { console.log(String(e.stack ?? e).slice(0, 900)); await shot('fail').catch(() => {}); } }
if (log.length) console.log([...new Set(log)].slice(0, 8).join('\n'));
await browser.close(); site.close();
