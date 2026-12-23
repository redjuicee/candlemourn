// The heroes from close by, as the photo key shows them: node bench/worn.mjs /tmp/out [--classes 0,1,2] [--dist dist] [--w 1280 --h 720]
// By default standing, walking, striking and struck; --finds also what turns their skills (as in bench/turned.mjs, but nobody dies of it);
// --six puts all six where she stands, one after another in one page: as they are, and with --worn in the first list as well.
// --worn dresses them in what is named: --worn "pym_apron,skerry_lamp;holloway_blanket" makes one picture for each list between semicolons.
import { launch, open, serve } from './browser.mjs';
import fs from 'node:fs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, out = a[0] ?? '/tmp/worn', KEYS = ['mourner', 'ringer', 'sexton', 'teller', 'bidder', 'eater'];
fs.mkdirSync(out, { recursive: true });
const ids = (await import('../src/game/data/finds.ts')).Find, { Ev } = await import('../src/core/events.ts'), site = await serve(opt('dist', 'dist')), t0 = Date.now(), since = () => `${Math.round((Date.now() - t0) / 1000)} s`;
/** Which slot a thing goes into; then: name, the find, what is pressed, for how long, the wait after it, and the same once more. */
const T = await import('../src/game/text.ts'), { Slot, BODY_OF } = await import('../src/game/ids.ts'), SLOTS = Object.fromEntries([...T.ITEMS, ...T.CHERISHED, ...T.BELONGINGS ?? []].map((i) => [i.id, Slot[i.slot[0].toUpperCase() + i.slot.slice(1)]]));
const SETS = [['lisle', 'ofLisle', '', 0, 4.6], ['rook', 'ofRook', 'walk', 1.7, 0], ['quay', 'ofQuay', 'main', 1.3, 0]];
const OF = [[['lance', 'comesHome', 'second', 0.05, 0.5], ['pins', 'ownHand', 'W', 0.05, 0.42]], [['peal', 'holdIt', 'second', 1.2, 0.12], ['ringout', 'ringOut', 'main', 4, 0]], [['stone', 'allUp', 'W', 0.05, 1.5, 'W', 0.45], ['graves', 'ownAccord', 'main', 6, 0]], [['bee', 'oneBee', 'main', 1.1, 0], ['hive', 'oldHive', 'Q', 0.05, 6]], [['staff', 'throwStaff', 'main', 1.42, 0], ['stands', 'standsUp', 'main', 4, 0]], [['bowl', 'heldOut', 'Q', 1.4, 0], ['crust', 'ownCrust', 'second', 0.05, 0.3]]];
const worn = opt('worn', ''), only = opt('only', '');
const prepare = (FIND) => {
  const cm = window.__cm, { g } = cm, p = g.player, news = g.events.reader(), B = { main: 257, walk: 1, second: 2, Q: 4, W: 8 };
  /** Whether what is being shown has happened since anybody last asked. */
  window.told = (find) => { let yes = false; while (news.next()) if (g.events.type[news.i] === FIND && g.events.c[news.i] === find) yes = true; return yes; };
  window.pass = (t) => { for (; t > 0; t -= 1 / 60) { cm.stepOnly(); cm.presentOnly(1); } };
  window.wear = (list, slots) => { g.ps.equipped.fill(null); if (list) for (const b of list.split(',')) { const [base, rarity] = b.split(':'), it = { base, slot: slots[base], rarity: +(rarity ?? 2), name: base, level: 6, line: '', affixes: [], effect: null, effectText: '', score: 1, uid: -1, cls: -1, steps: 0, changed: 0, first: [], count: 0, of: null, heavy: false }; if (it.slot === undefined) throw new Error(`nothing called ${base}`); g.ps.equipped[it.slot] = it; } g.ps.itemsVersion++; };
  window.near = () => { const { components: c } = window.candlemourn, q = g.world.query(c.Brain, c.Health); let b = -1, l = 1e9; for (let k = 0; k < q.count; k++) { const e = q.ids[k]; if (g.world.has(e, c.Corpse)) continue; const d = (cm.T.x[e] - cm.T.x[p]) ** 2 + (cm.T.z[e] - cm.T.z[p]) ** 2; if (d < l) { l = d; b = e; } } return b; };
  window.press = (w, s, till = -1) => { g.input.pressed |= B[w]; for (let t = 0; t < s; t += 1 / 60) { const e = window.near(); if (w === 'walk') { g.input.aimX = cm.T.x[p] + 6; g.input.aimZ = cm.T.z[p] + 1; } else if (e >= 0) { g.input.aimX = cm.T.x[e]; g.input.aimZ = cm.T.z[e]; g.input.hover = g.world.ref(e); } g.input.held = B[w]; cm.stepOnly(); cm.presentOnly(1); if (till >= 0 && window.told(till)) break; } g.input.held = 0; };
  window.whole = (share = 1) => { g.ps.godMode = true; g.ps.finds.fill(0); g.ps.level = 6; g.ps.unlocked.fill(1); g.ps.cooldown.fill(0); g.ps.flame = g.ps.flameMax; cm.H.hp[p] = cm.H.max[p] * share; g.input.held = 0; };
};
async function one(cls) {
  const browser = await launch(false);
  try {
    const { page, log } = await open(browser, `${site.url}?still&tier=${opt('tier', a.includes('--finds') ? 'medium' : 'high')}&scene=arena&crowd=${opt('crowd', a.includes('--finds') ? '10' : '3')}&class=${KEYS[cls]}&seed=3`, +opt('w', 1280), +opt('h', 720));
    console.log(KEYS[cls], 'open', since()); await page.evaluate(prepare, Ev.Find);
    const shot = async (name) => { await page.screenshot({ path: `${out}/${KEYS[cls]}-${name}.png`, timeout: 120000 }); console.log(name, since()); };
    if (a.includes('--six')) {
      const turn = +opt('turn', 45) * Math.PI / 180;
      await page.evaluate((turn) => { const cm = window.__cm, p = cm.g.player; window.whole(); cm.rig.eye = 0.6; cm.T.rot[p] = cm.T.prot[p] = turn; window.pass(0.7); }, turn);
      for (const c of opt('who', '0,1,2,3,4,5').split(',').map(Number)) for (const list of worn ? (a.includes('--both') ? ['', worn] : [worn]) : ['']) {
        await page.evaluate(async ([c, list, slots, turn, body]) => { const cm = window.__cm, { g } = cm, p = g.player; await cm.crowd.hero(cm.view, c); g.ps.cls = c; window.candlemourn.components.Model.id[p] = body; cm.T.rot[p] = cm.T.prot[p] = turn; window.wear(list, slots); await cm.advance(0); }, [c, list, SLOTS, turn, BODY_OF[c]]);
        await page.screenshot({ path: `${out}/${KEYS[c]}-${list ? 'worn' : 'plain'}.png`, timeout: 120000 }); console.log(KEYS[c], since());
      }
    } else if (worn) {
      const lists = worn.split(';');
      for (let i = 0; i < lists.length; i++) { await page.evaluate(async ([list, slots]) => { const cm = window.__cm, { g } = cm; window.whole(); window.wear(list, slots); cm.rig.eye = 0.6; cm.T.rot[g.player] = cm.T.prot[g.player] = Math.PI / 4; window.pass(0.6); await cm.advance(0.1); }, [lists[i], SLOTS]); await shot(`worn${i}`); }
    } else if (a.includes('--finds')) {
      for (const [name, find, what, hold, wait, again, more] of [...OF[cls], ...(cls === +opt('sets', 0) ? SETS : [])]) {
        if (only && !only.split(',').includes(name)) continue;
        await page.evaluate(async ([at, what, hold, wait, again, more, low]) => { const cm = window.__cm, { g } = cm; window.whole(low ? 0.2 : 1); window.pass(0.6); g.ps.finds[at] = 1; g.ps.found = 1; g.ps.flame = g.ps.flameMax; cm.F.power[g.player] = 5; cm.rig.eye = 0.72; window.told(at); const waits = what === 'main' && hold > 2; if (what) window.press(what, waits ? 14 : hold, waits ? at : -1); if (waits) window.pass(0.28); if (wait) window.pass(wait); if (again) window.press(again, more); await cm.advance(0); }, [ids[find], what, hold, wait, again, more, name === 'quay']);
        await shot(name);
      }
      // And what these things look like on whoever wears them, from close by.
      await page.evaluate(async (slots) => { const cm = window.__cm, p = cm.g.player; window.whole(); window.wear('toby_hood,tallis_jersey:3,silas_lantern,mabb_gloves,rook_boots', slots); cm.rig.eye = 0.6; window.pass(0.5); cm.T.rot[p] = cm.T.prot[p] = Math.PI / 4; window.pass(0.05); await cm.advance(0); }, SLOTS); await shot('close');
    } else for (const [name, what, hold, wait] of [['stand', '', 0, 0.8], ['walk', 'walk', 0.55, 0], ['strike', 'main', 0.24, 0], ['back', '', 0, 0.9]]) {
      if (only && !only.split(',').includes(name)) continue;
      await page.evaluate(async ([name, what, hold, wait]) => { const cm = window.__cm, { g } = cm, p = g.player; window.whole(name === 'back' ? 0.3 : 1); cm.rig.eye = 0.6; if (name !== 'walk') window.pass(0.3); if (what) window.press(what, hold); if (wait) { cm.T.rot[p] = cm.T.prot[p] = name === 'back' ? -Math.PI * 0.75 : Math.PI / 4; window.pass(wait); } await cm.advance(0); }, [name, what, hold, wait]);
      await shot(name);
    }
    const said = [...new Set(log)].filter((l) => !/preloaded using link/.test(l)); if (said.length) console.log(said.slice(0, 12).join('\n'));
  } finally { await browser.close(); }
}
try { for (const c of opt('classes', '0,1,2,3,4,5').split(',')) await one(+c); } finally { site.close(); }
