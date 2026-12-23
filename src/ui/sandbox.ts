/**
 * Drives the interface with a made-up game, no renderer and no simulation.
 *
 *   /src/ui/sandbox.html?state=fight&hp=0.6&flame=0.4&level=3
 *
 * state: title (back=1: for whoever comes back), tale (the opening), loading, start, fight, low, crowd, loot, boss, boss2, boss3, keepsakes, pause, settings, keys,
 * found=1: the first thing found goes on by itself,
 * trade (Bess), trade-tobit, trade-poor, trade-full, pot, pot-line, pot-done, pot-changed, cupboard, cupboard-empty, talk, talk-end,
 * dishes (dishes=5, held=0.6, takes=2, near=1), remembered (two of them, one under the pointer), sitting (stubs in the corner), board (on the last page), board-home, morning,
 * written (deed= places in DEEDS, 4,12,20: the line in the middle of a night),
 * register (leaf=abbey, others, trade, company, finds, long, dead, places, letters; letters=5 of the two dozen; much=0.2 of a long life), trade-page and trade-page-pot (years=, spent=),
 * table (nights=0,1,3,6,10,0 heard=0,0,3,2,4,0 one=ringer lines=3: the page at the long table, by class),
 * asked=5: so many of those who were asked after are found, and the next is on the slip (register&leaf=asked, board),
 * leaf=2026-12-23: with the almanack's leaf of that date, tally=187,4,2,702,1 and counted=0; past=20 leaves in the register,
 * jobs (the page of small jobs; job= on top, candles=),
 * road (the Long Way Home at a post: arms=3, who=0,4,7 behind her, out=1,2, says=, wants= whose light is wanted), road-bench, road-cart (purse=), road-over (won=0),
 * notice-paper (told=1), notice-porch, notice-hall, notice-asks, notice-gift, notice-offer (offer=2,8 goes=1 says), notice-beat (beat=3), notice-late, notice-bar, notice-dark, notice-over (kept=143),
 *   notice-back (all of it gone and then that night is over): the Night of the Notice; went=0,8,2 what she has lost, sat=2 how many have forgotten; register&leaf=notice,
 * wake (the bell has rung and three are held out),
 * death, naming (word on screen), naming-said, naming-end, ending, ledger, bill. Others by name: place=, wall=, hp=, flame=,
 * tied=2,5 has thread round those places of the bag, mark=1 the second mark for what may go at Bess's, sold=1 and it has gone,
 * level=, charges=, lamps=, pennies=, night=, at= (which place of the bag the pointer is on, or w3 for a worn one), sound=1 (plays the real sounds after a click).
 */
import { CompanyNews, HEARD_IDS, WITH_IDS } from '../game/data/company.ts';
import { FOUND_IDS, HOW_MANY, SLIP } from '../game/askedafter.ts';
import { openWeights } from '../game/foes.ts';
import { daysOn, leafOn, scoreOf } from '../game/almanack.ts';
import { readyOpening, tellOpening } from './story/story.ts';
import { leftOff } from './left.ts';
import { WHO } from '../game/text.ts';
import { today } from '../engine/today.ts';
import { PerspectiveCamera } from 'three';
import { flatDungeon, flatNav } from '../../test/harness.ts';
import { Ev, HitFlag } from '../core/events.ts';
import { Rng } from '../core/math.ts';
import type { View } from '../engine/view.ts';
import { Brain, Elite, Health, Loot, Transform } from '../game/components.ts';
import { CONDITION_IDS, KINDNESS_IDS, kindFor, KINDNESS_MOST, PAY_IDS } from '../game/data/nights.ts';
import { S } from '../game/enemies/mind.ts';
import { spawnFighter } from '../game/damage.ts';
import type { Item } from '../game/game.ts';
import { CLASS_KEYS, ModelId, Rarity, SkillId, type Place } from '../game/ids.ts';
import { kitFor } from '../game/player/kits/index.ts';
import { toSave } from '../game/save.ts';
import { newGame } from '../game/state.ts';
import { CHERISHED, FINISHED, ITEMS, INSCRIPTIONS, OSMER, UI, dealFinished, type AffixId } from '../game/text.ts';
import { audioParts, audioPresenter } from '../audio/index.ts';
import { generate } from '../world/gen.ts';
import { askWho, changeSetting, openTitle, uiParts, uiPresenter } from './index.ts';
import type { HintId } from './say.ts';
import { shell } from './shell.ts';
import { nearestOf, walker } from './walk.ts';
import { pad } from '../engine/pad.ts';
import { DEED_NIGHT, DEED_ROWS, DEEDS } from '../game/data/deeds.ts';
import { total } from '../game/systems/deeds.ts';
import { said } from '../game/remarks.ts';
import { forgetAll, learn, points } from '../game/trade.ts';
import { AFFIX_IDS } from '../game/data/items.ts';
import { goes } from '../game/heap.ts';
import { loadKeepsakes } from './atlas.ts';
import { hearSay } from '../game/rumours.ts';
import { BELONGINGS, buyPrice, canBeLoved, fits, makeHeavy, changeLine, changePrice, rollItem, sellPrice, strengthenItem, strengthenPrice } from '../game/keepsakes.ts';
import type { PotPage } from './pages/pot.ts';
import type { TalkPage } from './pages/talk.ts';
import { newJob } from '../game/systems/jobs.ts';
import { wake } from '../game/jobs/tally.ts';
import { JOB_KEYS } from '../game/data/jobs.ts';
import { BEST_BY, HELD_BY, HELD_COUNT, LAST_BY, TOLD, TOLD_BY } from '../game/data/notice.ts';
import { notice, NoticeNews, Stage as NStage } from '../game/notice/state.ts';
import { KIN_OF } from '../game/data/longway.ts';
import { RoadNews, WALKED } from '../game/jobs/longway.ts';
import { road, Stage } from '../game/jobs/road.ts';

const q = new URLSearchParams(location.search), state = q.get('state') ?? 'fight', n = (k: string, d: number) => (q.has(k) ? Number(q.get(k)) : d);
const rng = new Rng(n('seed', 5)), pick = <T>(l: readonly T[]) => l[Math.floor(rng.next() * l.length)]!;

// ---- a game that never runs
/** real=3: the plan of that seed, with her at spot=lamp, start, house or boss. walked=0..1: how much of it she has seen. */
const d = q.has('real') ? generate(n('real', 3)) : flatDungeon(60), place = (q.get('place') ?? 'pouring') as Place;
if (!q.has('real')) d.lamps = (['pouring', 'belfry', 'names'] as const).map((p, i) => ({ x: 20 + i * 8, z: 16, rot: 0, place: p }));
d.inscriptions = INSCRIPTIONS[place].map((_, i) => ({ x: 28.2, z: 28.2 - (i === n('wall', 0) ? 0 : 60 + i), place, index: i }));
if (!q.has('wall')) d.inscriptions = [];
const g = newGame(d, flatNav(d), 5), { ps, level: lv, events } = g;
/** class=ringer or 1: who is out. */
const whose = q.get('class') ?? '0', cls = Math.max(0, (CLASS_KEYS as readonly string[]).includes(whose) ? (CLASS_KEYS as readonly string[]).indexOf(whose) : Number(whose) || 0); ps.cls = cls;
const bar = kitFor(cls).bar;
const spot = !q.has('real') ? { x: 30, z: 30 } : q.get('spot') === 'house' && d.home ? d.home.mat : q.get('spot') === 'boss' ? d.boss : q.get('spot') === 'start' ? d.start : { x: d.lamps[0]!.x + 2, z: d.lamps[0]!.z + 3 };
const px = spot.x, pz = spot.z, max = 200;
g.player = spawnFighter(g, kitFor(cls).model, 0, px, pz, 0.8, max, 0.4, 1);
Health.hp[g.player] = max * n('hp', 0.78);
ps.flame = n('flame', 0.62) * ps.flameMax; ps.level = n('level', 4); ps.xp = 140; ps.xpNext = 260; ps.chrism = n('chrism', 2); ps.stepCharges = n('charges', 1);
kitFor(cls).numbers.forEach((c, at) => { ps.cost[bar[at]!] = c.cost; });
ps.unlocked[bar[0]!] = ps.unlocked[bar[1]!] = ps.unlocked[bar[6]!] = 1;
[[bar[2], 2], [bar[3], 3], [bar[4], 4], [bar[5], 5]].forEach(([id, l]) => { ps.unlocked[id!] = ps.level >= l! ? 1 : 0; });
for (const [id, m] of [[bar[2], 4], [bar[4], 12], [bar[3], 6], [bar[5], 30], [SkillId.Chrism, 8], [bar[6], 5]]) ps.cooldownMax[id!] = m!;
lv.place = place; lv.lampsLit = n('lamps', 1); lv.seconds = 641; lv.kills = 187;

const item = (rarity: number): Item => rollItem(rng, pick(rarity === 2 ? CHERISHED : ITEMS), rarity, 1 + Math.floor(rng.next() * 4));
const floor: Item[] = [];
shell.lootItem = (i) => floor[i];
const inBag = state === 'trade-full' ? 20 : n('bag', 13);
const steps = (it: Item, k: number) => { for (let i = 0; i < k; i++) strengthenItem(it); return it; };
const inSlot = (slot: number, rarity: number) => { let it = item(rarity); while (it.slot !== slot || !fits(it, cls)) it = item(rarity); return it; };
for (let i = 0; i < inBag; i++) ps.bag.push(steps(item(i % 4 === 0 ? 0 : i === 3 || i === 6 ? 2 : 1), i === 2 ? 2 : 0));
for (const i of (q.get('tied') ?? '').split(',')) if (i && ps.bag[+i]) ps.bag[+i]!.tied = true;
/** finds=1: somebody's things and a beloved one among the rest. */
if (q.has('finds')) { const of = BELONGINGS.filter((b) => b.of === (q.get('of') ?? 'voss') && (!b.for || b.for === CLASS_KEYS[cls])); ps.bag.unshift(...of.slice(2).map((b) => rollItem(rng, b, 1, 6))); const dear = CHERISHED.filter((c) => canBeLoved(c)); const it = rollItem(rng, dear[n('dear', 3)]!, Rarity.Beloved, 7); it.count = 1240; ps.bag.unshift(it); }
for (let s = 0; s < 8; s++) if (s !== n('bare', 5)) ps.equipped[s] = steps(inSlot(s, s === 4 || s === 2 ? 2 : 1), s === 2 ? 3 : s === 0 ? 1 : 0);
if (q.has('finds')) for (const b of BELONGINGS.filter((x) => x.of === (q.get('of') ?? 'voss') && (!x.for || x.for === CLASS_KEYS[cls])).slice(0, 2)) { const it = rollItem(rng, b, 1, 6); ps.equipped[it.slot] = it; }
const { home } = g;
ps.pennies = n('pennies', state === 'trade-poor' ? 23 : 486); home.night = n('night', 1); home.told = state.startsWith('talk') ? n('told', home.night - 1) : home.night; if (q.has('asked')) { const { counts } = home.register, found = n('asked', 0); home.candles = [2, 1, 1, 1, 1]; for (let i = 0; i < found; i++) counts[FOUND_IDS[i]!] = 1 + (i % 3); counts[HOW_MANY] = found; counts[SLIP[g.ps.cls]!] = found + 1; } if (q.has('letters')) home.register.counts['letters'] = n('letters', 0);
if (state !== 'cupboard-empty') for (let i = 0; i < n('stash', 19); i++) ps.stash.push(steps(item(i % 5 === 0 ? 2 : 1), i % 4));
for (let i = 0; i < 4; i++) home.shelf[i + 1] = i === 1 ? [0, 1, 4, 5, 6].map((s) => inSlot(s, s === 6 ? 0 : 1)) : i === 2 ? [3, 7, 2].map((s) => inSlot(s, 1)) : [];
if (state !== 'trade-poor') for (let i = 0; i < 3; i++) { const it = item(i ? 1 : 0); home.soldBack.push(it); home.soldFor.push(sellPrice(it)); }
/** The same rules as game/systems/trade.ts, near enough to press every button. */
const moved = () => { ps.itemsVersion++; sumUp(); }, at = (w: number, i: number) => (w === 1 ? ps.equipped[i] : w === 2 ? ps.stash[i] : ps.bag[i]) ?? null;
const put = (it: Item | undefined, to: Item[], max: number) => { if (it && to.length < max) { to.push(it); return true; } return false; };
const sellOne = (i: number) => { const it = ps.bag[i]; if (!it) return; ps.pennies += sellPrice(it); ps.bag.splice(i, 1); home.soldBack.unshift(it); home.soldFor.unshift(sellPrice(it)); home.soldBack.length = Math.min(12, home.soldBack.length); moved(); };
function sumUp() { ps.stats.fill(0); for (const it of ps.equipped) for (const a of it?.affixes ?? []) { const k = AFFIX_IDS.indexOf(a.stat as AffixId); ps.stats[k] = ps.stats[k]! + a.value; } }
sumUp();
Object.assign(g.commands, {
  equip(i: number) { const it = ps.bag[i]; if (!it) return; const was = ps.equipped[it.slot] ?? null; ps.equipped[it.slot] = it; if (was) ps.bag[i] = was; else ps.bag.splice(i, 1); moved(); },
  drop(i: number) { ps.bag.splice(i, 1); moved(); },
  takeOff(s: number) { if (put(ps.equipped[s] ?? undefined, ps.bag, 20)) { ps.equipped[s] = null; moved(); } },
  buy(who: number, i: number) { const it = home.shelf[who]![i]; if (it && ps.pennies >= buyPrice(it) && put(it, ps.bag, 20)) { ps.pennies -= buyPrice(it); home.shelf[who]!.splice(i, 1); moved(); } },
  buyBack(i: number) { const it = home.soldBack[i]; if (it && ps.pennies >= home.soldFor[i]! && put(it, ps.bag, 20)) { ps.pennies -= home.soldFor[i]!; home.soldBack.splice(i, 1); home.soldFor.splice(i, 1); moved(); } },
  sell: sellOne, sellPlain(mark = 0) { for (let i = ps.bag.length - 1; i >= 0; i--) if (goes(ps.bag[i]!, ps.equipped, cls, mark)) sellOne(i); },
  buyBackAll(k: number) { while (k-- > 0) { const it = home.soldBack.shift(), cost = home.soldFor.shift(); if (it) { ps.bag.push(it); ps.pennies -= cost!; } } moved(); },
  tie(w: number, i: number) { const it = at(w, i); if (it) { if (it.tied) delete it.tied; else it.tied = true; moved(); } },
  strengthen(w: number, i: number) { const it = at(w, i); if (it && it.steps < 5 && ps.pennies >= strengthenPrice(it)) { ps.pennies -= strengthenPrice(it); strengthenItem(it); moved(); } },
  change(w: number, i: number, line: number) { const it = at(w, i); if (!it || ps.pennies < changePrice(it)) return; ps.pennies -= changePrice(it); changeLine(rng, it, line); moved(); },
  stashPut(i: number) { if (put(ps.bag[i], ps.stash, 32)) { ps.bag.splice(i, 1); moved(); } }, stashTake(i: number) { if (put(ps.stash[i], ps.bag, 20)) { ps.stash.splice(i, 1); moved(); } },
  sort(w: number) { (w === 2 ? ps.stash : ps.bag).sort((a, b) => a.slot - b.slot || b.score - a.score); moved(); },
  takeKindness(i: number) { const o = run.offers[i]; if (!o) return; give(o.kind); run.takes--; if (run.takes <= 0) run.offers = []; else run.offers.splice(i, 1); run.version++; events.emit(Ev.Kindness, g.player, run.gifts[o.kind]!, o.kind, o.x, 0, o.z); },
  nextNight() { location.reload(); }, ...{ pickNotice(i: number) { Object.assign(home, { picked: i }); } }, goDown() { location.reload(); },
  weigh(i: number) { if (i >= 0 && i <= openWeights(home.register.counts, home.candles)) home.heavy = i; },
  learn(i: number) { if (learn(g, i)) moved(); }, forgetAll() { if (forgetAll(g)) moved(); },
  heard() { home.told++; }, said(key: number, mark: number) { said(g, key, mark); }, leave() { home.talking = 0; Object.assign(home, { reading: false, booking: false, asking: false, coats: false }); },
  respawn() { ps.dead = false; lv.state = 'playing'; }, finishCandle() { lv.state = 'ended'; }, restart() { location.reload(); },
} satisfies Partial<typeof g.commands>);

// ---- more nights: kind=bread,comb puts those on the dishes, gifts=7 gives that many, notice=fog agrees to it
const { run } = g;
const give = (k: number) => { run.gifts[k]!++; run.order.push(k); run.version++; };
const mine = KINDNESS_IDS.map((_, k) => k).filter((k) => kindFor(k) < 0 || kindFor(k) === cls);
for (let i = 0; i < n('gifts', /^(dishes|sitting|morning|bill|ledger|board|keepsakes)/.test(state) ? 7 : 0); i++) { let k = pick(mine); while (run.gifts[k]! >= KINDNESS_MOST[k]!) k = pick(mine); give(k); }
if (q.has('notice')) run.notice = { area: 0, condition: CONDITION_IDS.indexOf(q.get('notice') as never), pay: 0, slot: -1, pennies: 260 };
home.board = q.has('noboard') ? [] : [{ area: n('area', 0), condition: n('c0', 6), pay: 4, slot: 2, pennies: 0 }, { area: n('a1', 0), condition: n('c1', 5), pay: 3, slot: -1, pennies: 0 }, { area: n('a2', 0), condition: n('c2', 0), pay: 0, slot: -1, pennies: 260 }].map((b, i) => ({ ...b, pay: n(`p${i}`, b.pay) }));
void PAY_IDS;
// leaf=2026-12-23: a night with that leaf of the almanack, or, at the board, one that counted already (had=540). past=20: so many of the last days have a score.
if (state.startsWith('board')) { home.nightsDone = n('done', 3); home.picked = n('picked', -1); }
if (q.has('past')) { const r4 = new Rng(4); let many = 0; for (let i = 0; i < 60 && many < n('past', 20); i++) if (r4.next() < 0.7) { const row = [0, 0, 0, 0, 0]; for (let k = r4.next() < 0.3 ? 2 : 1; k > 0; k--) row[Math.floor(r4.next() * 5)] = 380 + Math.floor(r4.next() * 460); home.almanack[daysOn(q.get('day') ?? today(), -i)] = row; many++; } home.register.counts['almanack'] = many; home.register.counts['almanack.best'] = Math.max(...Object.values(home.almanack).flat()); }
if (q.has('had')) home.almanack[today()] = Array.from({ length: 5 }, (_, c) => (c === cls ? n('had', 540) : 0));
if (/^\d/.test(q.get('leaf') ?? '')) {
  const l = leafOn(q.get('leaf')!, [1, 1, 1, 1]), tally = (q.get('tally') ?? '187,4,2,702,1').split(',').map(Number);
  run.leaf = { date: l.date, day: l.day, tries: 0, tally, score: scoreOf(tally).reduce((a, b) => a + b, 0), counted: q.get('counted') !== '0', pay: (q.get('pay') ?? '') as never, own: { worn: [], bag: [], bundle: [] } };
  run.notice = l.notice; run.area = l.area; give(l.kind); home.almanack[l.date] = Array.from({ length: 5 }, (_, c) => (c === cls ? (run.leaf!.counted ? run.leaf!.score : 540) : 0)); home.register.counts['almanack'] ??= 7;
}
// heavy=2 lies on the scale, tonight and at the board; open=3 may
run.heavy = home.heavy = n('heavy', run.leaf ? 2 : 0); if (q.has('sure')) home.register.counts[`sure.${CLASS_KEYS[cls]}`] = 2; if (q.has('dense')) for (const it of [...ps.equipped, ...ps.bag]) if (it) makeHeavy(it); if (q.has('open')) { home.candles[0] = 1; for (let i = 1; i < n('open', 1); i++) home.register.counts[`heavy.${i}`] = 1; }
if (q.has('picked')) Object.assign(home, { picked: n('picked', 1) });
if (state === 'sitting' || state === 'morning' || q.has('depth')) { run.depth = n('depth', state === 'morning' ? 7 : 2); run.stubs = n('stubs', state === 'morning' ? 0 : 2); home.longest = 5; }
if (state === 'dishes') {
  const names = q.get('kind')?.split(',') ?? ['bread', 'chestnuts', KINDNESS_IDS[36 + cls * 6 + 1]!], many = names.length;
  names.forEach((id, i) => { const a = n('turn', 0.6) + (i / many) * 6.283; run.offers.push({ x: px + 2.4 + Math.cos(a) * 2.1, z: pz - 1 + Math.sin(a) * 2.1, kind: KINDNESS_IDS.indexOf(id as never), by: 0, held: 0 }); });
  run.takes = n('takes', 1); run.version++;
}

// ---- the register: as if a good many nights had been written down already. much=0 a new book, 1 nearly all of it
if (q.has('much') || /^(register|trade-page|ledger|bill)/.test(state)) {
  const much = n('much', 0.22), c = home.register.counts, r3 = new Rng(8);
  for (const row of DEED_ROWS) if (row.area === undefined || much > 0.5) for (const id of row.of) { const top = row.steps.at(-1)![0]; c[id] = Math.max(c[id] ?? 0, row.each ? (r3.next() < much * 1.6 ? 1 : 0) : Math.round(top * much * (0.4 + 1.2 * r3.next()))); }
  if (much > 0) c['kill.osmer'] = home.candles[0] = c['candles.abbey'] ?? 0; if (much > 0.5) { home.candles[1] = c['candles.weir']!; c['kill.hester'] = 4; } home.longest = Math.round(9 * much); home.trade.earned = 12000 * much;
  DEEDS.forEach((dd, i) => { if (total(g, dd.row) >= dd.need) { home.register.deeds.push(dd.id); c[DEED_NIGHT[i]!] = (1 + Math.floor(r3.next() * 12)) * 10 + Math.floor(r3.next() * 5); } });
}

// seen=1, from night=5 on: what Tobit has heard; seen=2 and she has it
if (q.has('seen')) { hearSay(g); if (n('seen', 1) > 1) home.register.counts['seen.had'] = 1; }
if (q.has('years')) home.trade.earned = n('years', 0) * 700;
{ const r4 = new Rng(4); for (let i = 0; i < n('spent', state.startsWith('trade-page') ? 12 : 0) && points(g).free > 0; ) { if (learn(g, Math.floor(r4.next() * 14))) i++; else if (r4.next() < 0.02) break; } }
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
if (state === 'remembered') for (let i = 0; i < n('many', 2); i++) { const e = foes[i]!; g.world.add(e, Elite); g.world.add(e, Brain); Brain.state[e] = S.Hunt; Elite.trait[e] = n('trait', 1) + i * 5; Elite.trait2[e] = i === 1 ? 3 : 0; Elite.name[e] = 40 + i * 7; Transform.x[e] = px - 3 + i * 5; Transform.z[e] = pz - 2 - i; events.emit(Ev.Remembered, e, 0, Elite.trait[e]); }
const decks = dealFinished(() => rng.next());
const names = [...decks.tallowed.slice(0, 24), ...decks.hound.slice(0, 5), ...decks.chandler.slice(0, 5), ...decks.tollman.slice(0, 3)];
if (['ending', 'ledger', 'bill', 'board', 'morning', 'three'].includes(state)) { lv.finished.push(...names); lv.lampsLit = 3; }
const SPEAK = (Ev as Record<string, number>)['Speak'];

// ---- the loop
const loud = q.has('sound'); if (loud) void audioPresenter.init(fake, g);
if (q.has('text')) changeSetting('textSize', n('text', 1));
shell.forget = () => location.reload(); shell.becomes = () => !q.has('stuck');
const title = openTitle();
let start = -1, last = 0, hits = 0, step = 0, frames = 0, drawn = 0;
const hit = (e: number, v: number, f = 0) => events.emit(Ev.Hit, e, g.player, f, Transform.x[e], 1.1, Transform.z[e], v);
/** Set by the picture script: the page is as it will be. */
void loadKeepsakes();
const flags = window as unknown as { ready?: boolean; sandbox?: unknown };
flags.sandbox = { g, shell, ui: uiParts, audio: audioParts, walker, nearestOf };

/** The Night of the Notice, as if it had got so far. */
function night() {
  const what = state.slice(7), list = (k: string, or: string) => (q.get(k) ?? or).split(',').filter(Boolean).map(Number), others = [0, 1, 2, 3, 4, 5].filter((c) => c !== cls), { five } = notice, of = (c: number, b = -1, v = 0) => events.emit(Ev.Notice, -1, b, c, px + 2, 0, pz - 1, v);
  if (what === 'paper') { home.inside = true; home.register.counts[TOLD] = n('told', 0); if (n('told', 0)) home.register.counts[BEST_BY[cls]!] = 97; uiParts.noticePage.show(g); return; }
  if (what === 'letters') return;
  uiParts.notices.clear(); run.job = 7; notice.on = true; notice.cls = cls; notice.before = n('told', 0); notice.held.fill(1); notice.held[11 + cls] = 0; notice.went.fill(-1); lv.job = Object.assign(newJob(), { stage: what === 'over' ? 2 : 1 });
  const sat = n('sat', { porch: 0, hall: 0, asks: 1, gift: 1 }[what] ?? 5), late = list('went', { late: '4,8,2,12,7,5,14', bar: '4,8,2,12,7,5,14,9,3,10', back: '4,8,2,12,7,5,14,9,3,10,6,0', dark: '4,8,2,12,7,5,14,9,3,10,6,1,0', over: '4,8,2,12,7,5,14,9,3,10,6,1,0' }[what] ?? (what === 'offer' || what === 'beat' ? '4,8' : ''));
  others.forEach((c, i) => { const a = 2.2 + i * 1.1, e = spawnFighter(g, kitFor(c).model, 0, px + Math.cos(a) * 2.6, pz + Math.sin(a) * 2.6, 0, 100, 0.4, 1); five.cls[i] = c; five.ref[i] = g.world.ref(e); five.is[i] = i < sat ? 4 : 1; notice.turn[i] = i; foes.push(e); });
  notice.gone = sat; notice.lost = late.length; late.forEach((k, i) => { notice.held[k] = 0; notice.went[i] = k; }); notice.stage = what === 'porch' ? NStage.Gather : what === 'hall' ? NStage.Fight : what === 'asks' || what === 'gift' ? NStage.Asks : what === 'dark' ? NStage.Down : what === 'over' ? NStage.Out : NStage.Keeping; notice.room = what === 'porch' ? 0 : what === 'hall' ? 1 : what === 'asks' || what === 'gift' ? 2 : 5;
  if (what === 'porch') { of(NoticeNews.Begins, cls); of(NoticeNews.Comes, others[0], 0); }
  if (what === 'hall') of(NoticeNews.Bells);
  if (what === 'asks') { five.is[0] = 2; of(NoticeNews.Asks, others[0], 0); }
  if (what === 'gift') of(NoticeNews.Gift, others[0]);
  if (q.has('says')) { uiParts.speech.clear(); uiParts.speech.line('You must be tired. So am I. Do sit down, there is nothing to do.'); }
  if (what === 'offer') { const [l, r] = list('offer', '2,5'); notice.offer[0] = l!; notice.offer[1] = r ?? -1; notice.goes = n('goes', -1); notice.until = g.time + 6; events.w[of(NoticeNews.Offer, l!, r)] = 6; }
  if (what === 'beat') { const k = n('beat', 5); notice.held[k] = 0; of(NoticeNews.Beat, k, 12); }
  if (what === 'dark') { of(NoticeNews.Dark); setTimeout(() => of(NoticeNews.Step, 0), 200); }
  if (what === 'over') { notice.kept = n('kept', 143); notice.was = 97; notice.best = notice.kept > 97; notice.longest = 0; lv.job!.gift = inSlot(3, 2); lv.state = 'ended'; }
  // Everything is back as soon as that night is over (bench/noticepage.mjs looks).
  if (what === 'back') setTimeout(() => { notice.on = false; run.job = 0; lv.job = null; }, 2600);
}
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
      ps.cooldown[bar[2]!] = 2.4; ps.cooldown[bar[3]!] = 4.8; ps.cooldown[bar[6]!] = 1.9; ps.cooldown[bar[5]!] = 21;
      g.input.hover = g.world.ref(foes[0]!); lv.finished.push(...names.slice(0, 3));
    }
    if (state.startsWith('boss')) { g.input.hover = 0; ps.cooldown[SkillId.Snuff] = 2; if (SPEAK === undefined) uiParts.speech.line(state === 'boss3' ? OSMER.ask[1]! : state === 'boss2' ? OSMER.phase2[0]! : OSMER.enter[0]!); else events.emit(SPEAK as Ev, osmer, -1, state === 'boss3' ? 8 : 0); }
    if (state === 'keepsakes') { uiParts.panel.toggle(g, true); }
    const person = state.startsWith('trade-page') ? 0 : { trade: 2, pot: 4, cupboard: 1, talk: 1 }[state.split('-')[0]!];
    if (person) { home.inside = true; home.talking = state === 'trade-tobit' ? 3 : person; }
    if (state === 'pause' || state === 'settings') { uiParts.menu.toggle(true, g); uiParts.menu.show(state === 'settings' ? 1 : 0, true); }
    if (state === 'keys') { uiParts.menu.toggle(true, g); uiParts.menu.show(1, true); document.querySelector<HTMLElement>('.foot2 .item')?.click(); }
    if (q.has('real')) { uiParts.map.walk(n('walked', 0.5)); for (let i = 0; i < d.lamps.length; i++) lv.lamps[i]!.lit = i < lv.lampsLit; if (d.home && q.get('spot') === 'house') { g.home.inside = true; lv.place = 'house'; } if (q.has('bundle')) g.home.bundle = { x: d.start.x + 3, z: d.start.z - 4, items: [] }; }
    if (state === 'chart') uiParts.map.toggle(true);
    // who: at the coats in the house, two of the others have been out. who-first: before the first night. pick=2 chooses one.
    if (state.startsWith('who') && q.has('candles')) home.candles = q.get('candles')!.split(',').map(Number);
    if (state === 'who') { const own = { ...toSave(g), cls: undefined }; home.others = home.others.map((_, c) => (c !== cls && (c === 0 || c === 3) ? { ...own, night: 3 - (c >> 1), worn: own.worn.map((w, i) => (i === 0 ? null : w)) } : null)); home.coats = true; }
    if (q.has('found')) setTimeout(() => { const it = ps.equipped.findIndex(Boolean); ps.equipped[it] = { ...ps.equipped[it]!, uid: 999999, rarity: 1 }; home.night = 1; g.events.emit(Ev.LootPickup, 0, g.player, 1, 0, 0, 0); }, 2500);
    if (state === 'tale') { readyOpening(); void tellOpening(); }
    if (state === 'who-first') { ps.equipped.fill(null); ps.bag.length = 0; ps.pennies = 0; home.soldBack.length = 0; void askWho(g); }
    // candles=12&second: everybody in their second coat.
    if (state.startsWith('who') && q.has('second')) setTimeout(() => { for (const k of CLASS_KEYS) { document.querySelector<HTMLElement>(`.goes .one.${k}`)?.click(); document.querySelector<HTMLElement>('.goes .coat2')?.click(); } }, 30);
    if (state.startsWith('who') && q.has('pick')) setTimeout(() => document.querySelector<HTMLElement>(`.goes .one.${CLASS_KEYS[n('pick', 0)]}`)?.click(), 60);
    if (state === 'remembered') { g.input.hover = g.world.ref(foes[n('over', 0)]!); lv.finished.push(3, Elite.name[foes[0]!]!); }
    if (state === 'dishes') { if (q.has('held')) run.offers[n('near', 1)]!.held = n('held', 0.6); const o = run.offers[n('near', 1)]; if (o && q.has('near')) { g.input.aimX = o.x; g.input.aimZ = o.z; } else g.input.aimX = -99; }
    if (state === 'board-home') { home.inside = true; Object.assign(home, { reading: true }); }
    if (q.has('mark') || q.has('sold')) setTimeout(() => { document.querySelectorAll<HTMLElement>('.pg-trade .marks .below')[n('mark', 0)]?.click(); if (q.has('sold')) document.querySelector<HTMLElement>('.pg-trade .sellplain')?.click(); }, 300);
    if (state.startsWith('trade-page')) { if (state === 'trade-page-pot') { home.inside = true; home.talking = 4; } setTimeout(() => { uiParts.panel.craft(g); }, 120); }
    if (state === 'written') { uiParts.notices.clear(); for (const d of (q.get('deed') ?? '6').split(',')) events.emit(Ev.Deed, g.player, -1, Number(d)); }
    if (state === 'register') { home.inside = true; Object.assign(home, { booking: true }); }
    if (state === 'morning') { ps.dead = true; lv.state = 'ended'; Object.assign(run, { over: true }); }
    if (state === 'agreed') { uiParts.notices.clear(); const c = run.notice; if (c) { run.notice = null; run.notice = c; } }
    if (state.startsWith('road')) {
      uiParts.notices.clear(); run.job = 6; run.round = 1; lv.job = Object.assign(newJob(), { stage: state === 'road-over' ? (q.get('won') === '0' ? 3 : 2) : 1, seconds: 823, n: n('stretch', 3) + 1, of: 9, bar: 0.4, score: 80, stubs: 3, pennies: 214 });
      const w = road.walkers, c = road.choices, who = (q.get('who') ?? '0,4,2,7,9').split(',').map(Number), out = (q.get('out') ?? '').split(',').filter(Boolean).map(Number), arms = n('arms', 3);
      road.on = true; road.stretch = n('stretch', 3); road.purse = n('purse', 40); road.stage = state === 'road-bench' || state === 'road-cart' ? Stage.Rest : state === 'road-over' ? Stage.Hill : Stage.Choose; road.kind = state === 'road-bench' ? 3 : state === 'road-cart' ? 4 : 0; road.home = who.length - out.length; road.first = 0b10001; road.today = 5;
      who.forEach((k, i) => { w.who[i] = k; w.lit[i] = out.includes(i) ? 0 : 1; w.x[i] = px + 1.2 + i; w.z[i] = pz + 1.4 + i * 0.3; road.kin[KIN_OF[k]!]!++; }); if (q.has('wants')) road.wanted[n('wants', 0)] = 1; if (state === 'road-cart') [0, 2, 3].forEach((k, i) => { road.wares[i] = k; });
      c.n = arms; const kinds = (q.get('kinds') ?? '1,5,2').split(',').map(Number); for (let i = 0; i < arms; i++) { c.kind[i] = kinds[i]!; c.x[i] = px + (i - (arms - 1) / 2) * 9 - 6; c.z[i] = pz - (i - (arms - 1) / 2) * 9 - 6; }
      if (state === 'road-over') { lv.state = 'ended'; } if (q.has('waits')) { road.waits = n('waits', 0); road.waitsX = px + 4; road.waitsZ = pz - 1; }
      if (q.has('says')) { const e = events.emit(Ev.Job, -1, who[0]!, RoadNews.Joined, w.x[0], 0, w.z[0], 0); void e; }
    }
    if (state.startsWith('notice')) night();
    if (state === 'death') { ps.dead = true; Health.hp[g.player] = 0; }
    if (state.startsWith('naming')) { lv.state = 'naming'; }
    if (['ending', 'ledger', 'bill', 'board', 'three'].includes(state)) lv.state = 'ended';
    if (state === 'three') { home.candles = [1, 1, 1]; home.register.counts['three'] = 3; if (q.has('lamp')) { home.candles = [1, 1, 1, 1]; home.register.counts['lampDown'] = 4; run.area = 3; } if (q.has('window')) { home.candles = [1, 1, 1, 1, 1]; home.register.counts['windowDown'] = 5; run.area = 4; } }
    if (state === 'denied') events.emit(Ev.Denied, g.player, -1, SkillId.Dawnfall);
    if (state === 'memory') { uiParts.notices.clear(); events.emit(Ev.BrazierLit, -1, -1, 0); }
    if (state === 'learned') { uiParts.notices.clear(); ps.unlocked[SkillId.Dawnfall] = 1; events.emit(Ev.LevelUp, g.player); }
  }
  if (step === 1 && t > 0.6 && ++frames > 7) {
    step = 2;
    if (q.has('candles')) home.candles = q.get('candles')!.split(',').map(Number); // leaf=parish&candles=7,3,1: how often each has been put out
    if (q.get('leaf') === 'notice') { const c = home.register.counts; c[TOLD] = 4; [0, 1, 4].forEach((k, i) => { c[TOLD_BY[k]!] = i === 0 ? 2 : 1; c[BEST_BY[k]!] = [143, 88, 171][i]!; c[LAST_BY[k]!] = [0b100010, 0b1, 0b1000][i]!; c[HELD_BY[k]!] = [1, 6, 12][i]! % (HELD_COUNT + 1); }); }
    if (q.get('leaf') === 'walked') { for (const i of [0, 1, 4, 5, 7, 9]) home.register.counts[WALKED[i]!] = 1 + (i % 3); home.register.counts['job.home.met'] = 0b101011110011; home.register.counts['job.home.further'] = 4; }
    if (state === 'register' && q.has('leaf')) uiParts.register.turn(q.get('leaf') as never);
    if (state === 'naming') uiParts.naming.skip(1.2, false);
    if (state === 'naming-said') uiParts.naming.skip(0, true);
    if (state === 'naming-end') uiParts.naming.skip(60, true);
    if (q.has('hint')) uiParts.hints.want(q.get('hint') as HintId);
    // nights=3,10,...: how many together, by class; heard=: how many of the talks; one=ringer; lines=: how far into the talk.
    if (state === 'table' && q.has('told')) { g.home.register.counts[WITH_IDS[n('told', 1)]!] = n('nights', 0); setTimeout(() => events.emit(Ev.Company, -1, n('told', 1), CompanyNews.Agreed), 1200); }
    else if (state === 'table') {
      const count = g.home.register.counts, of = (key: string) => (q.get(key) ?? '').split(',').map(Number); g.home.candles.fill(1); g.home.inside = true; g.home.asking = true;
      WITH_IDS.forEach((id, c) => { count[id] = of('nights')[c] || 0; count[HEARD_IDS[c]!] = of('heard')[c] || 0; });
      setTimeout(() => { const press = (sel: string) => document.querySelector<HTMLButtonElement>(sel)?.click(); if (q.has('one')) press(`.attable .one.${q.get('one')}`); if (q.has('lines')) { [...document.querySelectorAll<HTMLButtonElement>('.attable .said .press button')].find((b) => !b.hidden)?.click(); for (let i = 1; i < n('lines', 1); i++) press('.attable .told button'); } }, 900);
    }
    if (state === 'ledger') uiParts.ending.skip(1);
    if (state === 'bill' || state === 'board' || state === 'three') uiParts.ending.skip(2);
    if (state === 'board') uiParts.board.show(g, true);
    // wake: the bell has rung and three are held out (offers=2 for two)
    if (state === 'wake') { uiParts.notices.clear(); run.job = JOB_KEYS.indexOf('wake'); lv.job = Object.assign(newJob(), { stage: 1, asks: 5 }); wake.offered = n('offers', 3); wake.rings = 2; [0, 5, 11].forEach((k, i) => { wake.kinds[i] = k; }); }
    if (state === 'jobs') { home.inside = true; uiParts.jobs.show(g, n('job', 0)); }
    if (state === 'dishes' && q.has('take')) g.commands.takeKindness(n('take', 0));
    if (state === 'talk-end') (uiParts.panel.pages.talk as TalkPage).skip();
    const pot = uiParts.panel.pages.pot as PotPage, press = (sel: string) => { const b = [...document.querySelectorAll<HTMLButtonElement>(sel)].find((x) => x.offsetWidth && !x.disabled); b?.click(); };
    if (state.startsWith('pot-')) { pot.hold(1, 0); press('.linerows .pick:not(:disabled)'); if (state === 'pot-done') press('.job:first-child .main'); if (state === 'pot-changed') press('.job:last-child .main'); }
    if (q.has('at')) { const [, w, i] = /^([wst]?)(\d+)$/.exec(q.get('at')!)!; document.querySelectorAll(`.pg.on ${w === 'w' ? '.place' : w === 's' ? '.shelf' : w === 't' ? '.stash' : '.bag'} .cell`)[Number(i)]?.dispatchEvent(new PointerEvent('pointerover', { bubbles: true })); }
  }
}
function frame(now: number) {
  if (start < 0) start = last = now;
  const dt = Math.min(0.1, (now - last) / 1000), t = (now - start) / 1000; last = now;
  if (!shell.paused) { g.time += dt; for (let i = 0; i < 64; i++) if (ps.cooldown[i]! > 0) ps.cooldown[i] = Math.max(0, ps.cooldown[i]! - dt); }
  act(t); if (pad.used) walker.asked(now);
  uiPresenter.frame(fake, g, 1, dt);
  if (loud) audioPresenter.frame(fake, g, 1, dt);
  if (t > n('t', 2.2) && ++drawn > 14) flags.ready = true;
  requestAnimationFrame(frame);
}

if (state === 'title' || state === 'start') {
  title.progress(1, UI.ready); void (q.has('back') ? title.ready(WHO.other, leftOff(g)) : title.ready()).then(async () => { await uiPresenter.init(fake, g); backdrop(); requestAnimationFrame(frame); }); setTimeout(() => { flags.ready = true; }, 2500);
} else if (state === 'loading') { title.progress(0.55, UI.loading); setTimeout(() => { flags.ready = true; }, 2000); } else {
  document.getElementById('loading')!.style.transition = 'none'; title.close();
  await uiPresenter.init(fake, g);
  backdrop(); window.addEventListener('resize', backdrop); requestAnimationFrame(frame);
}
void FINISHED;
