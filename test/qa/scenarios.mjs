/**
 * The repeatable part of the play test. Ids match docs/QA-PLAY.md. Each scenario starts on a fresh page.
 * `t.ok(condition, what the player would notice)`; `t.skip(why)` when the build does not have the thing yet.
 */
import { Clip, ModelId, SkillId } from '../../src/game/ids.ts';
import { Ev, HitFlag } from '../../src/core/events.ts';
import { Button } from '../../src/game/game.ts';
import { DEATH_LINES, ENDING, UI, WHO } from '../../src/game/text.ts';
import { NAME } from '../../src/ui/say.ts';

const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const name = (table, id) => Object.keys(table).find((k) => table[k] === id) ?? String(id);

/** Past the title, with the first step taken and nothing held. */
async function begin(d) {
  const s = await d.state();
  if (s.visible.includes(UI.start)) await d.pressText(UI.start);
  // A first visit is asked who goes in. The Mourner is chosen already.
  if ((await d.state()).visible.includes(WHO.title)) await d.pressText(WHO.goIn);
  await d.sim(0.3);
  return d.state();
}
/** A spot `dist` metres off that can be walked to in a straight line, or null. */
async function openSpot(d, dist) {
  const p = (await d.state()).player;
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8, q = { x: p.x + Math.sin(a) * dist, z: p.z + Math.cos(a) * dist };
    if (await d.cheat('clear', q.x, q.z)) return q;
  }
  return null;
}
/** Stands the player `dist` from the nearest living enemy of this kind. */
async function meet(d, models, dist) {
  const s = await d.state(), foe = s.foes.filter((f) => models.includes(f.model)).sort((a, b) => far(a, s.player) - far(b, s.player))[0];
  if (!foe) return null;
  let spot = null;
  for (let i = 0; i < 16 && !spot; i++) {
    const a = i * Math.PI / 8, f = await d.cheat('free', foe.x + Math.sin(a) * dist, foe.z + Math.cos(a) * dist);
    if (f && Math.abs(far(f, foe) - dist) < 0.7) spot = f;
  }
  if (!spot) return null;
  await d.cheat('to', spot.x, spot.z); await d.sim(0.1);
  return { e: foe.e, since: s.time };
}

export const SCENARIOS = [
  { id: 'LOAD-1', title: 'Loading ends in a picture, without errors', async run(d, t) {
    const bar = (await d.probe()).bar;
    t.ok(bar.every((v, i) => i === 0 || v >= bar[i - 1]), `the loading bar runs backwards: ${bar.join(', ')}`);
    await d.shot('load-title');
    await begin(d); await d.sim(1); await d.shot('load-first-look');
    const s = await d.state();
    t.ok(s.state === 'playing' && s.player.hp === s.player.max, 'the night does not start alive and whole');
    t.ok(far(s.player, s.start) < 3, 'the Mourner does not start at the start');
  } },

  { id: 'CTRL-1', title: 'A click walks there, at once', async run(d, t) {
    await begin(d);
    const to = await openSpot(d, 5); if (!to) return t.skip('no open floor by the start');
    const s0 = await d.state();
    await d.aim(to.x, to.z); await d.sim(0.05);
    const aimed = (await d.state()).input;
    t.ok(Math.hypot(aimed.aimX - to.x, aimed.aimZ - to.z) < 0.25, `the click lands ${Math.hypot(aimed.aimX - to.x, aimed.aimZ - to.z).toFixed(2)} m from the pointer`);
    await d.down(); await d.sim(0.05); await d.up();
    const moving = await d.until((s) => far(s.player, s0.player) > 0.05, 1);
    t.ok(moving && moving.time - s0.time < 0.4, 'the Mourner is slow to set off');
    await d.strip('ctrl-1-walk', 8, 0.15);
    const there = await d.until((s) => far(s.player, to) < 0.6, 6);
    t.ok(there, 'the Mourner never reaches the place that was clicked');
    await d.sim(0.5);
    const a = await d.state(); await d.sim(0.5); const b = await d.state();
    t.ok(far(a.player, b.player) < 0.02, 'the Mourner does not come to rest');
    t.ok(b.player.clip === Clip.idle, `after arriving the Mourner plays ${name(Clip, b.player.clip)}, not idle`);
  } },

  { id: 'CTRL-2', title: 'Holding follows the pointer, letting go comes to rest there or sooner', async run(d, t) {
    await begin(d);
    const a = await openSpot(d, 6); if (!a) return t.skip('no open floor by the start');
    const s0 = (await d.state()).player;
    await d.aim(a.x, a.z); await d.down(); await d.sim(0.6);
    const mid = (await d.state()).player, back = { x: s0.x, z: s0.z };
    t.ok(far(mid, s0) > 0.8, 'holding the button hardly moves the Mourner');
    await d.aim(back.x, back.z); await d.sim(0.6);
    t.ok(far((await d.state()).player, back) < far(mid, back), 'the Mourner ignores the pointer moving while held');
    await d.up(); await d.sim(2.5);
    const p = (await d.state()).player; await d.sim(0.4);
    t.ok(far(p, (await d.state()).player) < 0.05, 'the Mourner never comes to rest after the button is let go');
    t.ok(far(p, back) < far(mid, back) + 0.3, 'after letting go the Mourner wanders off somewhere else');
  } },

  { id: 'CTRL-3', title: 'Shift swings on the spot', async run(d, t) {
    await begin(d);
    const to = await openSpot(d, 4); if (!to) return t.skip('no open floor by the start');
    await d.aim(to.x, to.z);
    const s0 = await d.state();
    await d.keyDown('Shift'); await d.down();
    const swing = await d.until((s) => [Clip.reap1, Clip.reap2, Clip.reap3].includes(s.player.clip), 1);
    t.ok(swing, 'Shift and click does not swing');
    await d.strip('ctrl-3-reap', 12, 0.1);
    await d.up(); await d.keyUp('Shift');
    t.ok(far((await d.state()).player, s0.player) < 0.8, 'the Mourner walks off while Shift is held');
  } },

  { id: 'CTRL-4', title: 'Losing focus lets go of every button and key', async run(d, t) {
    await begin(d);
    const to = await openSpot(d, 6); if (!to) return t.skip('no open floor by the start');
    await d.aim(to.x, to.z); await d.down(); await d.keyDown('q'); await d.sim(0.2);
    t.ok((await d.state()).input.held & Button.Move, 'holding the left button is not seen as held');
    await d.blur(); await d.wall(500);
    const a = await d.state();
    t.ok(a.input.held === 0, `after switching away the game still thinks these are held: ${a.input.held}`);
    await d.up(); await d.keyUp('q');
  } },

  { id: 'CTRL-5', title: 'The browser stays out of it', async run(d, t) {
    await begin(d);
    const to = await openSpot(d, 3); if (to) await d.click(to.x, to.z, 'right');
    for (const k of ['Tab', 'Tab', 'Alt', ' ']) { await d.press(k); await d.wall(100); }
    const p = await d.probe(), s = await d.state();
    t.ok(p.menus === 0, 'right click opens the browser menu');
    for (const code of ['Tab', 'AltLeft', 'Space']) t.ok(p.defaults[code] === true, `${code} also does what the browser does with it`);
    t.ok(['view', 'BODY'].includes(s.focus), `Tab has moved the keyboard to ${s.focus}`);
  } },

  { id: 'CTRL-6', title: 'Wickstep cuts a swing short', async run(d, t) {
    await begin(d);
    const to = await openSpot(d, 5); if (!to) return t.skip('no open floor by the start');
    await d.aim(to.x, to.z); await d.keyDown('Shift'); await d.down();
    await d.until((s) => s.player.clip === Clip.reap1, 1);
    const s0 = await d.state(); await d.press(' ');
    const dash = await d.until((s) => far(s.player, s0.player) > 1.5, 0.6);
    await d.up(); await d.keyUp('Shift');
    t.ok(dash, 'Space does not break out of a swing');
    const s1 = await d.state();
    t.ok(s1.steps === s0.steps - 1, `one press took ${s0.steps - s1.steps} charges`);
    t.ok(far(s1.player, s0.player) < 5.5, 'Wickstep goes much further than 4.5 m');
  } },

  { id: 'SKILL-1', title: 'Each skill shows, costs what it says and cools down', async run(d, t) {
    await begin(d); await d.cheat('unlock'); await d.cheat('god', 1);
    const to = await openSpot(d, 4); if (to) await d.aim(to.x, to.z);
    for (const [skill, key, clip, need] of [['Lance', 'right', 'lance', 12], ['Censer', 'q', 'censer', 9], ['Vigil', 'w', 'vigil', 25], ['Snuff', 'e', 'snuff', 18], ['Dawnfall', 'r', 'dawnfall', 100]]) {
      await d.cheat('ready'); await d.cheat('flame', 100); await d.sim(0.1);
      const s0 = await d.state(), id = SkillId[skill];
      if (key === 'right') await d.down('right'); else await d.keyDown(key);
      const seen = await d.until((s) => s.player.clip === Clip[clip], 0.6);
      t.ok(seen, `${skill}: the Mourner never plays it`);
      const strip = await d.strip(`skill-${skill.toLowerCase()}`, 12, 0.09);
      if (key === 'right') await d.up('right'); else await d.keyUp(key);
      const s1 = await d.state(), spent = s0.flame - s1.flame;
      t.ok((await d.events(s0.time)).some((e) => e.type === Ev.Cast && e.c === id), `${skill}: no cast`);
      t.ok(spent > need * 0.6, `${skill}: took ${spent.toFixed(1)} Flame, expected about ${need}`);
      if (skill === 'Dawnfall') t.ok(s1.light < s0.light * 0.8, 'the lantern does not gutter after Dawnfall');
      t.ok(Math.max(...strip.change) > 0.15, `${skill}: hardly anything changes on screen`);
      await d.sim(1.2);
    }
  } },

  { id: 'SKILL-2', title: 'No Flame, no skill, and the player is told', async run(d, t) {
    await begin(d); await d.cheat('unlock'); await d.cheat('flame', 0); await d.sim(0.1);
    const s0 = await d.state(); await d.press('e'); await d.sim(0.3);
    const ev = await d.events(s0.time);
    t.ok(!ev.some((e) => e.type === Ev.Cast && e.c === SkillId.Snuff), 'Snuff works with no Flame');
    t.ok(ev.some((e) => e.type === Ev.Denied), 'a skill that cannot be paid for fails without a word');
    t.ok((await d.state()).flame >= 0, 'Flame goes below nothing'); await d.shot('skill-2-empty');
  } },

  { id: 'SKILL-3', title: 'Chrism heals and is used up', async run(d, t) {
    await begin(d); await d.cheat('hp', -1, 20); await d.sim(0.1);
    const s0 = await d.state(); await d.press('1');
    const s1 = await d.until((s) => s.player.hp > s0.player.hp + 5, 2);
    t.ok(s1, '1 does not heal'); if (s1) t.ok(s1.chrism === s0.chrism - 1, 'Chrism is not used up');
    await d.cheat('hp', -1, s0.player.max); await d.cheat('ready'); const c = (await d.state()).chrism;
    await d.press('1'); await d.sim(0.8);
    t.ok((await d.state()).chrism === c, 'Chrism is wasted at full health');
  } },

  { id: 'PAUSE-1', title: 'Esc stops everything, and only until Esc', async run(d, t) {
    await begin(d); await d.keyDown('Escape'); await d.wall(60); await d.keyUp('Escape'); await d.wall(400);
    const a = await d.state(); await d.wall(1500); const b = await d.state();
    t.ok(b.time - a.time < 0.02, `the night runs on for ${(b.time - a.time).toFixed(2)} s behind the pause screen`);
    t.ok(b.visible.includes(UI.resume), 'there is no way back on the pause screen'); await d.shot('pause');
    await d.keyDown('Escape'); await d.wall(60); await d.keyUp('Escape');
    t.ok(await d.sim(0.3, 15000), 'a second Esc does not carry on');
  } },

  { id: 'RESIZE-1', title: 'The picture and the pointer survive any window', async run(d, t) {
    await begin(d);
    for (const [w, h] of [[1920, 1080], [800, 600], [2560, 1080], [500, 900], [1280, 720]]) {
      await d.resize(w, h); await d.sim(0.3);
      const s = await d.state(), v = s.view;
      t.ok(Math.abs(v.aspect - w / h) < 0.02 && v.w === w && v.h === h, `${w}x${h}: drawn for ${v.w}x${v.h}, shape ${v.aspect.toFixed(2)}`);
      const q = { x: s.player.x + 2, z: s.player.z + 1 }; await d.aim(q.x, q.z); await d.sim(0.05);
      const i = (await d.state()).input;
      t.ok(Math.hypot(i.aimX - q.x, i.aimZ - q.z) < 0.3, `${w}x${h}: clicks land ${Math.hypot(i.aimX - q.x, i.aimZ - q.z).toFixed(2)} m off`);
      await d.shot(`resize-${w}x${h}`);
    }
  } },

  { id: 'SLOW-1', title: 'A three second hang does not cost a life', async run(d, t) {
    await begin(d);
    const a = await d.state(); await d.stall(3000); await d.wall(100); const b = await d.state();
    t.ok(b.time - a.time < 1, `the game plays ${(b.time - a.time).toFixed(1)} s at once after a hang`);
    t.ok(await d.sim(0.5), 'the game does not carry on after a hang');
  } },

  ...[
    ['ENEMY-1', 'Tallowed', [ModelId.TallowedA, ModelId.TallowedB], 5],
    ['ENEMY-2', 'Wickhound', [ModelId.Wickhound], 7],
    ['ENEMY-3', 'Chandler', [ModelId.Chandler], 8],
    ['ENEMY-4', 'Tollman', [ModelId.Tollman], 5],
  ].map(([id, who, models, dist]) => ({ id, title: `${who}: notices, warns, hits, can be finished`, async run(d, t) {
    await begin(d);
    const met = await meet(d, models, dist); if (!met) return t.skip(`no ${who} within reach in this build`);
    const foe = met.e, s0 = { ...await d.state(), time: met.since }, max = s0.player.max;
    await d.cheat('hp', -1, max);
    let stood = 0;
    for (let i = 0; i < 6; i++) { await d.strip(`${id.toLowerCase()}-${i}`, 6, 0.2, 3); stood = i; if ((await d.events(s0.time)).some((e) => e.type === Ev.Hit && e.c & HitFlag.OnPlayer)) break; }
    const ev = await d.events(s0.time), hits = ev.filter((e) => e.type === Ev.Hit && e.c & HitFlag.OnPlayer), warn = ev.filter((e) => e.type === Ev.Telegraph);
    t.ok(ev.some((e) => e.type === Ev.Alert), `${who} never notices the player ${dist} m away`);
    t.ok(hits.length > 0, `${who} never lands a hit on somebody standing still for ${((stood + 1) * 1.2).toFixed(0)} s`);
    for (const h of hits.filter((h) => h.v > max * 0.1)) t.ok(warn.some((w) => w.a === h.b && h.t - w.t >= 0.48 && h.t - w.t < 4), `${who} takes ${Math.round(h.v / max * 100)}% of health without half a second of warning`);
    await d.cheat('hp', foe, 1); await d.cheat('hp', -1, max);
    for (let i = 0; i < 8; i++) {
      const f = (await d.state()).foes.find((q) => q.e === foe); if (!f) break;
      await d.aim(f.x, f.z, 0.8); await d.down(); await d.sim(0.8); await d.up();
    }
    t.ok(!(await d.state()).foes.some((q) => q.e === foe), `clicking a ${who} with 1 health left does not finish it`);
    await d.strip(`${id.toLowerCase()}-death`, 8, 0.2);
  } })),

  { id: 'LAMP-1', title: 'Standing by a lamp lights it, for good', async run(d, t) {
    await begin(d); const s0 = await d.state(); if (!s0.lamps.length) return t.skip('no lamps in this build');
    await d.cheat('god', 1);
    const at = await d.cheat('free', s0.lamps[0].x + 1.2, s0.lamps[0].z + 1.2); await d.cheat('to', at.x, at.z);
    await d.sim(0.5); const mid = (await d.state()).lamps[0].progress;
    t.ok(mid > 0, 'nothing shows that the lamp is taking'); await d.shot('lamp-1-taking');
    const lit = await d.until((s) => s.lamps[0].lit, 12); t.ok(lit, 'the lamp never lights');
    await d.sim(0.6); await d.shot('lamp-1-lit');
    t.ok((await d.state()).lampsLit === 1, 'the count of lamps is wrong');
  } },

  { id: 'DEATH-1', title: 'Dying before any lamp, and getting up', async run(d, t) {
    await begin(d);
    if (await meet(d, [ModelId.TallowedA, ModelId.TallowedB], 1.5) === null) return t.skip('nobody here to die to');
    const s0 = await d.state(); let dead = null;
    for (let i = 0; i < 20 && !dead; i++) { await d.cheat('hp', -1, 1); dead = await d.until((s) => s.dead, 1); }
    if (!t.ok(dead, 'the player cannot die')) return;
    await d.sim(1.5, 5000); await d.shot('death'); const s = await d.state();
    t.ok(!s.visible.includes(DEATH_LINES[6]), 'the death screen speaks of a lamp that was never lit');
    await d.pressText(UI.getUp);
    const up = await d.until((q) => !q.dead && q.state === 'playing', 3); if (!t.ok(up, '"Get up" does nothing')) return;
    await d.sim(0.5); const u = await d.state();
    t.ok(u.player.hp > u.player.max * 0.5, 'the Mourner gets up nearly dead'); t.ok(far(u.player, u.start) < 4, 'with no lamp lit, the Mourner does not get up at the start');
    t.ok(u.kills === s.kills && u.foes.length <= s0.foes.length, 'the finished are back');
    await d.shot('death-up');
  } },

  { id: 'BOSS-1', title: 'Osmer: three phases, the lamps, the end', async run(d, t) {
    await begin(d); await d.cheat('unlock');
    const s0 = await d.state(), at = await d.cheat('free', s0.bossAt.x, s0.bossAt.z + 6); if (!at) return t.skip('no arena in this build');
    await d.cheat('to', at.x, at.z); await d.cheat('god', 1);
    const met = await d.until((s) => s.boss !== 0 && s.bossPhase === 1, 8); if (!met) return t.skip('Osmer does not come yet');
    const hp = () => d.state().then((s) => s.foes.find((f) => f.model === ModelId.Osmer));
    for (const phase of [1, 2, 3]) {
      if (phase > 1) {
        for (let i = 0; i < 12 && (await d.state()).bossPhase < phase; i++) { const o = await hp(); if (!o) break; await d.cheat('hp', o.e, Math.max(1, o.hp - o.max * 0.08)); await d.aim(o.x, o.z, 1); await d.down(); await d.sim(1); await d.up(); }
        t.ok((await d.state()).bossPhase === phase, `phase ${phase} never comes`);
      }
      for (let i = 0; i < 4; i++) await d.strip(`boss-phase${phase}-${i}`, 6, 0.3, 3);
      if (phase === 2) t.ok((await d.state()).arenaLamps.some((l) => !l.lit), 'the arena lamps stay lit in phase 2');
    }
    for (let i = 0; i < 12 && (await d.state()).state === 'playing'; i++) { const o = await hp(); if (!o) break; await d.cheat('hp', o.e, 1); await d.aim(o.x, o.z, 1); await d.down(); await d.sim(1); await d.up(); }
    const naming = await d.until((s) => s.state === 'naming', 8); if (!t.ok(naming, 'beating Osmer does not lead to the name')) return;
    await d.strip('boss-naming', 6, 1, 3);
    const word = await d.until((s) => s.visible.includes(NAME), 12); if (!t.ok(word, `there is no way to say "${NAME}"`)) return;
    t.ok(!word.visible.includes(ENDING.prompt), 'the candle can be put out before she has been named'); await d.shot('boss-name');
    // The word takes a press half a second after it can be read.
    await d.wall(1500); await d.pressText(NAME); await d.wall(800); await d.shot('boss-name-said');
    const ask = await d.until((s) => s.visible.includes(ENDING.prompt), 30); if (!t.ok(ask, `"${ENDING.prompt}" never appears`)) return;
    await d.shot('boss-put-it-out'); await d.pressText(ENDING.prompt);
    const end = await d.until((s) => s.state === 'ended', 20); t.ok(end, 'putting the candle out does not end the night');
    for (let i = 0; i < 6; i++) { await d.wall(3000); await d.shot(`boss-end-${i}`); }
    if (!t.ok((await d.state()).visible.includes(ENDING.again), 'the end screen has no way to play again')) return;
    await d.pressText(ENDING.again); await d.wall(3000); await begin(d); const n = await d.state();
    t.ok(n.kills === 0 && n.lampsLit === 0 && n.level === 1 && n.bag.length === 0 && n.state === 'playing', 'the new night keeps things from the last one');
  } },
];
