/**
 * Drives the interface with a made-up game, no renderer and no simulation.
 *
 *   /src/ui/sandbox.html?state=fight&hp=0.6&flame=0.4&level=3
 *
 * state: title, loading, start, fight, low, crowd, loot, boss, boss2, boss3, keepsakes, pause, settings,
 * death, naming (word on screen), naming-said, naming-end, ending, ledger, bill. Others by name: place=, wall=, hp=, flame=,
 * level=, charges=, lamps=, sound=1 (plays the real sounds after a click).
 */
import { PerspectiveCamera } from 'three';
import { flatDungeon, flatNav } from '../../test/harness.ts';
import { Ev, HitFlag } from '../core/events.ts';
import { Rng } from '../core/math.ts';
import type { View } from '../engine/view.ts';
import { Health, Loot, Transform } from '../game/components.ts';
import { spawnFighter } from '../game/damage.ts';
import type { Affix, Item } from '../game/game.ts';
import { ModelId, SkillId, type Place } from '../game/ids.ts';
import { newGame } from '../game/state.ts';
import { AFFIXES, CHERISHED, FINISHED, ITEMS, INSCRIPTIONS, OSMER, UI, dealFinished, keptName, type AffixId } from '../game/text.ts';
import { audioParts, audioPresenter } from '../audio/index.ts';
import { openTitle, uiParts, uiPresenter } from './index.ts';
import type { HintId } from './say.ts';
import { shell } from './shell.ts';

const q = new URLSearchParams(location.search), state = q.get('state') ?? 'fight', n = (k: string, d: number) => (q.has(k) ? Number(q.get(k)) : d);
const rng = new Rng(n('seed', 5)), pick = <T>(l: readonly T[]) => l[Math.floor(rng.next() * l.length)]!;

// ---- a game that never runs
const d = flatDungeon(60), place = (q.get('place') ?? 'pouring') as Place;
d.lamps = (['pouring', 'belfry', 'names'] as const).map((p, i) => ({ x: 20 + i * 8, z: 16, rot: 0, place: p }));
d.inscriptions = INSCRIPTIONS[place].map((_, i) => ({ x: 28.2, z: 28.2 - (i === n('wall', 0) ? 0 : 60 + i), place, index: i }));
if (!q.has('wall')) d.inscriptions = [];
const g = newGame(d, flatNav(d), 5), { ps, level: lv, events } = g;
const px = 30, pz = 30, max = 200;
g.player = spawnFighter(g, ModelId.Mourner, 0, px, pz, 0.8, max, 0.4, 1);
Health.hp[g.player] = max * n('hp', 0.78);
ps.flame = n('flame', 0.62) * ps.flameMax; ps.level = n('level', 4); ps.xp = 140; ps.xpNext = 260; ps.chrism = n('chrism', 2); ps.stepCharges = n('charges', 1);
const cost: [number, number][] = [[SkillId.Lance, 12], [SkillId.Censer, 9], [SkillId.Vigil, 25], [SkillId.Snuff, 18], [SkillId.Dawnfall, 40]];
for (const [id, c] of cost) ps.cost[id] = c;
[[SkillId.Censer, 2], [SkillId.Snuff, 3], [SkillId.Vigil, 4], [SkillId.Dawnfall, 5]].forEach(([id, l]) => { ps.unlocked[id!] = ps.level >= l! ? 1 : 0; });
for (const [id, m] of [[SkillId.Censer, 4], [SkillId.Vigil, 12], [SkillId.Snuff, 6], [SkillId.Dawnfall, 30], [SkillId.Chrism, 8], [SkillId.Wickstep, 5]]) ps.cooldownMax[id!] = m!;
lv.place = place; lv.lampsLit = n('lamps', 1); lv.seconds = 641; lv.kills = 187;

const statOf: [AffixId, number][] = [['damage', 12], ['fire', 9], ['health', 25], ['armour', 6], ['speed', 5], ['flameMax', 15], ['flameGain', 10], ['light', 8], ['critical', 4], ['cooldown', 7], ['chrism', 20]];
const SLOT = { snuffer: 0, shroud: 1, lantern: 2, ring: 3, hood: 4, gloves: 5, boots: 6, brooch: 7 };
const affix = (): Affix => { const [stat, v] = pick(statOf), value = Math.max(1, Math.round(v * (0.5 + rng.next()))); return { stat, value, text: AFFIXES[stat].stat.replace('#', String(value)) }; };
function item(rarity: number): Item {
  if (rarity === 2) { const c = pick(CHERISHED); return { name: c.name, slot: SLOT[c.slot], rarity, level: 4, line: c.flavour, affixes: [affix()], effect: c.effect, effectText: c.effectText, score: 40 + rng.next() * 20, base: c.id, steps: 0, changed: 0, first: [] }; }
  const b = pick(ITEMS), a = rarity ? [affix(), affix()].filter((x, i, l) => l.findIndex((y) => y.stat === x.stat) === i) : [];
  return { name: rarity ? keptName(b.name, a[0]!.stat as AffixId, a[1]?.stat as AffixId | undefined) : b.name, slot: SLOT[b.slot], rarity, level: 3, line: b.flavour, affixes: a, effect: null, effectText: '', score: rarity ? 22 + rng.next() * 20 : 8 + rng.next() * 8, base: b.id, steps: 0, changed: 0, first: [] };
}
const floor: Item[] = [];
shell.lootItem = (i) => floor[i];
for (let i = 0; i < 9; i++) ps.bag.push(item(i % 4 === 0 ? 0 : i === 3 || i === 6 ? 2 : 1));
for (let s = 0; s < 3; s++) { let it = item(1); while (it.slot !== s) it = item(1); ps.equipped[s] = it; }
Object.assign(g.commands, {
  equip(i: number) { const it = ps.bag[i]; if (!it) return; const was = ps.equipped[it.slot] ?? null; ps.equipped[it.slot] = it; if (was) ps.bag[i] = was; else ps.bag.splice(i, 1); ps.itemsVersion++; },
  drop(i: number) { ps.bag.splice(i, 1); ps.itemsVersion++; },
  respawn() { ps.dead = false; lv.state = 'playing'; }, finishCandle() { lv.state = 'ended'; }, restart() { location.reload(); },
} satisfies Partial<typeof g.commands>);

// ---- a picture that is dark in the way the game is dark
const cam = new PerspectiveCamera(30, innerWidth / innerHeight, 0.1, 200), view = document.getElementById('view') as HTMLCanvasElement;
function place3d() {
  const dist = 21, down = (50 * Math.PI) / 180;
  cam.aspect = innerWidth / innerHeight; cam.position.set(px + Math.cos(down) * dist * Math.SQRT1_2, Math.sin(down) * dist + 1, pz + Math.cos(down) * dist * Math.SQRT1_2);
  cam.lookAt(px, 1, pz); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); 
}
const lights = [{ x: px, z: pz, r: 6.5, k: 1 }, { x: 24, z: 24, r: 5, k: 0.9 }, { x: 38, z: 26, r: 4, k: 0.7 }, { x: 27, z: 38, r: 3, k: 0.4 }];
function backdrop() {
  place3d();
  const c = view.getContext('2d')!; view.width = innerWidth; view.height = innerHeight;
  c.fillStyle = '#050505'; c.fillRect(0, 0, view.width, view.height);
  const p = uiParts.world?.projector; if (!p) return;
  p.read(fake);
  const lit = (x: number, z: number) => { let s = 0.03; for (const l of lights) { const r = Math.hypot(x - l.x, z - l.z) / l.r; s += l.k * Math.max(0, 1 - r) ** 1.6; } return s; };
  const r2 = new Rng(3), quad = (pts: [number, number, number][], shade: number, warm: number) => {
    c.beginPath(); for (const [x, y, z] of pts) { p.at(x, y, z); c.lineTo(p.x, p.y); } c.closePath();
    const s = Math.min(1, shade); c.fillStyle = `rgb(${s * (120 + 70 * warm)},${s * (104 + 12 * warm)},${s * (92 - 30 * warm)})`; c.fill();
  };
  for (let x = 12; x < 48; x++) for (let z = 12; z < 48; z++) { const s = lit(x + 0.5, z + 0.5) * (0.55 + 0.5 * r2.next()); quad([[x, 0, z], [x + 0.96, 0, z], [x + 0.96, 0, z + 0.96], [x, 0, z + 0.96]], s, Math.min(1, s * 1.4)); }
  for (const [x, z] of [[22, 27], [27, 22], [39, 22], [22, 38], [36, 36]] as [number, number][]) {
    for (let y = 0; y < 5; y += 1) { const s = lit(x, z) * (1 - y * 0.13); quad([[x + 0.5, y, z - 0.5], [x + 0.5, y, z + 0.5], [x + 0.5, y + 1, z + 0.5], [x + 0.5, y + 1, z - 0.5]], s * 0.9, 0.6); quad([[x - 0.5, y, z + 0.5], [x + 0.5, y, z + 0.5], [x + 0.5, y + 1, z + 0.5], [x - 0.5, y + 1, z + 0.5]], s * 0.6, 0.3); }
  }
  for (let i = 0; i < foes.length; i++) {
    const e = foes[i]!, x = Transform.x[e]!, z = Transform.z[e]!; p.at(x, 0, z); const fx = p.x, fy = p.y; p.at(x, 1.7, z);
    const hh = fy - p.y, s = Math.min(1, lit(x, z) + 0.12), gr = c.createLinearGradient(0, p.y, 0, fy);
    gr.addColorStop(0, `rgb(${190 * s},${165 * s},${120 * s})`); gr.addColorStop(1, `rgb(${50 * s},${42 * s},${34 * s})`);
    c.fillStyle = gr; c.beginPath(); c.ellipse(fx, fy - hh * 0.42, hh * 0.2, hh * 0.48, 0, 0, 7); c.fill(); c.beginPath(); c.arc(fx, p.y + hh * 0.06, hh * 0.11, 0, 7); c.fill();
    c.globalCompositeOperation = 'lighter'; const h2 = c.createRadialGradient(fx, p.y - 6, 0, fx, p.y - 6, hh * 0.5); h2.addColorStop(0, 'rgba(255,190,90,.9)'); h2.addColorStop(0.12, 'rgba(255,130,40,.4)'); h2.addColorStop(1, 'transparent'); c.fillStyle = h2; c.fillRect(fx - hh, p.y - hh, hh * 2, hh * 2); c.globalCompositeOperation = 'source-over';
  }
  p.at(px, 0, pz); c.fillStyle = '#15110f'; c.beginPath(); c.ellipse(p.x, p.y - 40, 22, 52, 0, 0, 7); c.fill();
}
const fake = { camera: cam, focusX: px, focusZ: pz, shake() {}, time: null, rig: {} } as unknown as View;

const foes: number[] = [];
const count = state === 'crowd' ? 60 : state.startsWith('boss') || state === 'title' ? 0 : 16;
for (let i = 0; i < count; i++) {
  const a = rng.next() * 6.283, r = 1.6 + rng.next() * (state === 'crowd' ? 7 : 5), e = spawnFighter(g, pick([1, 1, 2, 2, 3, 4, 5]), 1, px + Math.cos(a) * r, pz + Math.sin(a) * r, 0, 100, 0.4, 1);
  Health.hp[e] = 30 + rng.next() * 70; foes.push(e);
}
let osmer = -1;
if (state.startsWith('boss') || state.startsWith('naming')) {
  osmer = spawnFighter(g, ModelId.Osmer, 1, px - 4, pz - 4, 0.7, 4000, 1, 9); foes.push(osmer);
  lv.boss = g.world.ref(osmer); lv.bossPhase = state === 'boss2' ? 2 : state === 'boss3' ? 3 : 1; lv.place = 'keeping'; lv.lampsLit = 3;
  Health.hp[osmer] = 4000 * (state === 'boss2' ? 0.52 : state === 'boss3' ? 0.21 : 0.84);
}
if (state === 'loot' || state === 'crowd' || q.has('loot')) for (let i = 0; i < 16; i++) {
  const e = g.world.spawn(); g.world.add(e, Transform); g.world.add(e, Loot);
  const a = rng.next() * 6.283, r = 1 + rng.next() * 6; floor.push(item(i % 7 === 0 ? 2 : i % 2)); Transform.x[e] = px + Math.cos(a) * r; Transform.z[e] = pz + Math.sin(a) * r; Loot.item[e] = i; Loot.rarity[e] = floor[i]!.rarity;
}
const decks = dealFinished(() => rng.next());
const names = [...decks.tallowed.slice(0, 24), ...decks.hound.slice(0, 5), ...decks.chandler.slice(0, 5), ...decks.tollman.slice(0, 3)];
if (state === 'ending' || state === 'ledger' || state === 'bill') { lv.finished.push(...names); lv.lampsLit = 3; }
const SPEAK = (Ev as Record<string, number>)['Speak'];

// ---- the loop
const loud = q.has('sound'); if (loud) void audioPresenter.init(fake, g);
const title = openTitle();
let start = -1, last = 0, hits = 0, step = 0, frames = 0, drawn = 0;
const hit = (e: number, v: number, f = 0) => events.emit(Ev.Hit, e, g.player, f, Transform.x[e], 1.1, Transform.z[e], v);
/** Set by the picture script: the page is as it will be. */
const flags = window as unknown as { ready?: boolean; sandbox?: unknown };
flags.sandbox = { g, shell, ui: uiParts, audio: audioParts };

function act(t: number) {
  const fighting = ['fight', 'low', 'crowd', 'boss', 'boss2', 'boss3'].includes(state);
  if (fighting && t > 1 && t - hits > (state === 'crowd' ? 0.06 : 0.16)) {
    hits = t; const e = foes[Math.floor(rng.next() * foes.length)]!, crit = rng.next() < 0.18;
    hit(e, crit ? 60 + rng.next() * 90 : 14 + rng.next() * 30, crit ? HitFlag.Crit : rng.next() < 0.3 ? HitFlag.Burn : 0);
    if (rng.next() < 0.05) events.emit(Ev.Hit, g.player, e, HitFlag.OnPlayer, px, 1.1, pz, 9 + rng.next() * 12);
  }
  if (step === 0 && t > 0.3 && ++frames > 3) {
    step = 1;
    if (!q.has('opening')) uiParts.notices.clear();
    if (state === 'fight' || state === 'low' || state === 'crowd') {
      ps.cooldown[SkillId.Censer] = 2.4; ps.cooldown[SkillId.Snuff] = 4.8; ps.cooldown[SkillId.Wickstep] = 1.9; ps.cooldown[SkillId.Dawnfall] = 21;
      g.input.hover = g.world.ref(foes[0]!); lv.finished.push(...names.slice(0, 3));
    }
    if (state.startsWith('boss')) { g.input.hover = 0; ps.cooldown[SkillId.Snuff] = 2; if (SPEAK === undefined) uiParts.speech.line(state === 'boss3' ? OSMER.ask[1]! : state === 'boss2' ? OSMER.phase2[0]! : OSMER.enter[0]!); else events.emit(SPEAK as Ev, osmer, -1, state === 'boss3' ? 8 : 0); }
    if (state === 'keepsakes') { uiParts.panel.toggle(g, true); }
    if (state === 'pause' || state === 'settings') { uiParts.menu.toggle(true, g); uiParts.menu.show(state === 'settings' ? 1 : 0, true); }
    if (state === 'death') { ps.dead = true; Health.hp[g.player] = 0; }
    if (state.startsWith('naming')) { lv.state = 'naming'; }
    if (state === 'ending' || state === 'ledger' || state === 'bill') lv.state = 'ended';
    if (state === 'denied') events.emit(Ev.Denied, g.player, -1, SkillId.Dawnfall);
    if (state === 'memory') { uiParts.notices.clear(); events.emit(Ev.BrazierLit, -1, -1, 0); }
    if (state === 'learned') { uiParts.notices.clear(); ps.unlocked[SkillId.Dawnfall] = 1; events.emit(Ev.LevelUp, g.player); }
  }
  if (step === 1 && t > 0.6 && ++frames > 7) {
    step = 2;
    if (state === 'naming') uiParts.naming.skip(1.2, false);
    if (state === 'naming-said') uiParts.naming.skip(0, true);
    if (state === 'naming-end') uiParts.naming.skip(60, true);
    if (q.has('hint')) uiParts.hints.want(q.get('hint') as HintId);
    if (state === 'ledger') uiParts.ending.skip(1);
    if (state === 'bill') uiParts.ending.skip(2);
  }
}
function frame(now: number) {
  if (start < 0) start = last = now;
  const dt = Math.min(0.1, (now - last) / 1000), t = (now - start) / 1000; last = now;
  if (!shell.paused) { g.time += dt; for (let i = 0; i < 64; i++) if (ps.cooldown[i]! > 0) ps.cooldown[i] = Math.max(0, ps.cooldown[i]! - dt); }
  act(t);
  uiPresenter.frame(fake, g, 1, dt);
  if (loud) audioPresenter.frame(fake, g, 1, dt);
  if (t > n('t', 2.2) && ++drawn > 14) flags.ready = true;
  requestAnimationFrame(frame);
}

if (state === 'title' || state === 'start') {
  title.progress(1, UI.ready); void title.ready().then(async () => { await uiPresenter.init(fake, g); backdrop(); requestAnimationFrame(frame); }); setTimeout(() => { flags.ready = true; }, 2500);
} else if (state === 'loading') { title.progress(0.55, UI.loading); setTimeout(() => { flags.ready = true; }, 2000); } else {
  document.getElementById('loading')!.style.transition = 'none'; title.close();
  await uiPresenter.init(fake, g);
  backdrop(); window.addEventListener('resize', backdrop); requestAnimationFrame(frame);
}
void FINISHED;
