/** The player's private state, and the numbers that follow from her level and keepsakes. */
import { clamp } from '../../core/math.ts';
import { Fighter, Health, Transform } from '../components.ts';
import { AFFIX_IDS, EffectBit, STAT_CAP } from '../data/items.ts';
import { TWO_IN_ONE, type TwoId } from '../data/askedgifts.ts';
import { Find, FIND_COUNT, worth, SET_FOUR, SET_IDS, SETS, type FindId } from '../data/finds.ts';
import { KINDNESS, Kind } from '../data/nights.ts';
import { KNACK, Knack } from '../data/trade.ts';
import { CHRISM, FLAME, OPENS_AT, PLAYER } from '../data/skills.ts';
import { road, roadHand, roadSooner } from '../jobs/road.ts';
import { has as holds, notice } from '../notice/state.ts';
import { NOTICE } from '../data/notice.ts';
import { byRings } from '../jobs/tally.ts';
import { herFlame, herHand, herSkills } from '../foes.ts';
import { heldSpeed } from '../held.ts';
import type { Game } from '../game.ts';
import { ROAD } from '../data/longway.ts';
import { GIVES, Mend } from '../data/house.ts';
import { haggle, pairOf, wornOf, worthOf } from '../keepsakes.ts';
import { stands } from '../mending.ts';
import { Bar, BAR_COUNT, ClassId } from '../ids.ts';
import { foundSpeed } from '../systems/finds.ts';
import { mul } from './boons.ts';
import { sins } from './sins.ts';
import { way } from './way.ts';
import { inLife, resetTurned } from './turned.ts';
import { WAY_NEEDS, WAY_USES } from '../data/ways.ts';
import type { Kit } from './kit.ts';
import { kitFor } from './kits/index.ts';

/** What the class of tonight's player can do. Set by `refreshStats` and at the start of a night; read it when it is needed, never keep it. */
export let kit: Kit;
export function wearKit(cls: number) { kit = kitFor(cls); }

/** One player, one object, never replaced: `act` and friends are plain numbers so nothing is allocated. */
export const P = {
  /** What she is doing (SkillId, or 0), for how long, and whether the blow has landed. */
  act: 0, t: 0, fired: false,
  /** Direction of the action, and her speed when it began. */
  dirX: 0, dirZ: 1, glideX: 0, glideZ: 0,
  /** The left button: the blow being made, until when the chain is remembered, and when the next may begin; the same for the right button. */
  swing: 0, chainUntil: 0, mainReady: 0, secondReady: 0,
  /** Shift-click wants a swing until this time. */
  standUntil: 0,
  /** One buffered skill, its button and the seconds it still waits. */
  buf: 0, bufButton: 0, bufLeft: 0,
  /** Where she is going. */
  going: false, goalX: 0, goalZ: 0,
  /** Where the pointer and she were when the button went down; and whether what it was pressed on turned out to be out of reach. */
  pressX: 0, pressZ: 0, wasX: 0, wasZ: 0, balked: false,
  /** The Late House has the reins (systems/home.ts): the held button leads to a person or a door, not to the pointer. */
  led: false,
  /** She is being walked by hand, by a stick or by keys (player.ts, byHand). */
  steered: false,
  /** The worker's path: whether one was asked for, for where, when, the version seen, the next corner. */
  asked: false, askX: 0, askZ: 0, askAt: -1, version: 0, usable: false, corner: 0,
  /** Checks that walking gets somewhere. */
  checkAt: 0, checkX: 0, checkZ: 0,
  /** Handles of the enemy being fought and the keepsake being fetched. */
  target: 0, loot: 0,
  /** The held button began on an enemy: look for the next one when this one is finished. */
  fighting: false,
  /** Since when the held pointer has been well away from the enemy being fought, or 0. */
  strayed: 0,
  /** For those who fight from a distance: where the hand was, seen from her, when she took on the present one, and since when a walking hand has rested on somebody. */
  handX: 0, handZ: 0, rested: 0,
  /** Skill leftovers. */
  dashLeft: 0, lastX: 0, lastZ: 0, gutterUntil: 0,
  /** Since when she has stood still and done nothing. The blow being made lands twice (Late Guest). */
  stillSince: 0, twice: false,
  /** Room left in the neck of the lantern, and when it was last looked at. */
  neck: FLAME.gulp as number, neckAt: 0,
  /** How fast the waiting for skills goes (Borrowed Time). */
  hurry: 1,
  /** Said Twice: skills since the last one that was, and while one happens again, its share (0: she does it herself). */
  said: 0, counted: false, free: 0,
  /** The Flame that went into the last great skill. */
  burnt: 0,
  wasDead: false,
};
const clean = { ...P };

/** Forgets everything. For a new game and for getting up again. */
export function resetPlayerState(g: Game | null = null) { Object.assign(P, clean); resetTurned(g); if (kit) kit.reset?.(g); } // alloc-ok: only on a new game and on getting up again

/**
 * Whether the hand has been dragged away by more than this since the button went down. While she walks, the floor slides under a hand
 * that stays where it is, by anything between nothing and the whole way she has gone: that is no dragging.
 */
export function dragged(g: Game, by: number): boolean {
  const ax = g.input.aimX - P.pressX, az = g.input.aimZ - P.pressZ, wx = Transform.x[g.player]! - P.wasX, wz = Transform.z[g.player]! - P.wasZ, w2 = wx * wx + wz * wz;
  const k = w2 > 1e-6 ? clamp((ax * wx + az * wz) / w2, 0, 1) : 0, dx = ax - wx * k, dz = az - wz * k;
  return dx * dx + dz * dz > by * by;
}

const FIRE = AFFIX_IDS.indexOf('fire'), FLAME_GAIN = AFFIX_IDS.indexOf('flameGain'), SPEED = AFFIX_IDS.indexOf('speed'), ARMOUR = AFFIX_IDS.indexOf('armour'), LIGHT = AFFIX_IDS.indexOf('light'), CRITICAL = AFFIX_IDS.indexOf('critical'), DRAUGHT = AFFIX_IDS.indexOf('chrism');
export const fireMul = (g: Game) => (1 + g.ps.stats[FIRE]! / 100) * herSkills(g);
export const speedMul = (g: Game) => (1 + g.ps.stats[SPEED]! / 100) * heldSpeed(worth(g.ps, Find.dryFeet) > 0) * (g.ps.found > 0 ? foundSpeed(g) : 1) * (g.ps.cls === ClassId.Eater ? sins.walk : 1);

/**
 * Fills the lantern. What blows and the finished give (`fed`) goes in through a narrow neck: past FLAME.gulp at
 * once and FLAME.neck a second, most of it is spilled, so a crowd is no faster than a few and the light stays scarce.
 */
export function gainFlame(g: Game, n: number, fed = true) {
  const { ps } = g;
  if (fed) {
    // A new wick draws more at a time as well.
    const wide = 1 + KINDNESS.wick.more * g.run.gifts[Kind.wick]!;
    n *= 1 + ps.stats[FLAME_GAIN]! / 100;
    P.neck = Math.min(FLAME.gulp * wide, P.neck + (g.time - P.neckAt) * FLAME.neck * wide); P.neckAt = g.time;
    const whole = Math.min(n, P.neck);
    P.neck -= whole;
    n = whole + (n - whole) * FLAME.spill;
  }
  ps.flame = Math.min(ps.flameMax, ps.flame + n);
}

/** Which skills are done the other way tonight: those she has chosen and that have opened for her. */
function wearWays(g: Game) {
  const { ps, home } = g, { counts } = home.register;
  for (let at = 0; at < BAR_COUNT; at++) way[at] = (home.ways >> at) & 1 && kit.ways?.[at] && (counts[WAY_USES[ps.cls]![at]!] ?? 0) >= WAY_NEEDS[ps.cls]![at]! ? 1 : 0;
}

/** Recomputes everything that depends on level and keepsakes. Called when either changes, not every step. */
export function refreshStats(g: Game) {
  const { ps } = g, s = ps.stats, e = g.player;
  wearKit(ps.cls);
  s.fill(0);
  ps.effects = 0; ps.finds.fill(0);
  for (const it of ps.equipped) { // alloc-ok: only when keepsakes or the level change
    if (!it) continue;
    for (const a of it.affixes) { const k = AFFIX_IDS.indexOf(a.stat as (typeof AFFIX_IDS)[number]); if (k >= 0) s[k] = s[k]! + a.value; } // alloc-ok: only when keepsakes or the level change
    if (!it.effect) continue;
    ps.effects |= EffectBit[it.effect as keyof typeof EffectBit] ?? 0;
    const f = Find[it.effect as FindId];
    if (f !== undefined) ps.finds[f] = Math.max(ps.finds[f]!, worthOf(it));
    const two = TWO_IN_ONE[it.effect as TwoId];
    if (two) { for (const b of two.bits) ps.effects |= EffectBit[b]; for (const q of two.finds) ps.finds[Find[q[0]]] = Math.max(ps.finds[Find[q[0]]]!, q[1]); } // alloc-ok: only when keepsakes or the level change
  }
  // Two of somebody's things add to her stats, three do something, four do it harder.
  for (const id of SET_IDS) { // alloc-ok: only when keepsakes or the level change
    const n = wornOf(g, id);
    if (n >= 2) for (const [stat, by] of pairOf(id)) { const k = AFFIX_IDS.indexOf(stat); s[k] = s[k]! + by; } // alloc-ok: only when keepsakes or the level change
    if (n >= 3) ps.finds[SETS[id].three] = n >= 4 ? SET_FOUR : 1;
  }
  ps.found = 0;
  for (let i = 0; i < FIND_COUNT; i++) if (ps.finds[i]! > 0) ps.found++;
  AFFIX_IDS.forEach((id, k) => { const cap = STAT_CAP[id]; if (cap !== undefined) s[k] = Math.min(cap, s[k]!); }); // alloc-ok: only when keepsakes or the level change
  const of = (id: (typeof AFFIX_IDS)[number]) => s[AFFIX_IDS.indexOf(id)]!; // alloc-ok: only when keepsakes or the level change

  // Kindnesses come on top of what is worn, and over its limits.
  const has = g.run.gifts, K = KINDNESS;
  s[SPEED] = s[SPEED]! + K.socks.speed * 100 * has[Kind.socks]!; s[LIGHT] = s[LIGHT]! + K.oil.light * 100 * has[Kind.oil]!; s[FLAME_GAIN] = s[FLAME_GAIN]! + K.wick.more * 100 * has[Kind.wick]!;
  s[CRITICAL] = s[CRITICAL]! + K.eye.critical * has[Kind.eye]!; s[DRAUGHT] = s[DRAUGHT]! + K.flask.heals * 100 * has[Kind.flask]!;
  mul.fill(1); mul[Bar.Main] = 1 + K.whetstone.more * has[Kind.whetstone]!; mul[Bar.Second] = 1 + K.second.more * has[Kind.second]!; mul[Bar.Q] = mul[Bar.W] = 1 + K.steady.more * has[Kind.steady]!;
  // So does what the years have taught her (data/trade.ts).
  const know = g.home.trade.knacks, T = KNACK, more = 1 + T.own.harder * know[Knack.first]!, most = 1 + T.own.harder * know[Knack.second]!;
  s[SPEED] = s[SPEED]! + T.boots.speed * know[Knack.boots]!; s[ARMOUR] = s[ARMOUR]! + T.calluses.armour * know[Knack.calluses]!;
  for (const at of T.first[ps.cls]!) mul[at] = mul[at]! * more; // alloc-ok: only when keepsakes or the level change
  for (const at of T.second[ps.cls]!) mul[at] = mul[at]! * most; // alloc-ok: only when keepsakes or the level change
  // And what stands at the Late House (data/house.ts).
  const H = GIVES, garden = stands(g, Mend.garden);
  s[SPEED] = s[SPEED]! + H.rug.speed * stands(g, Mend.rug); s[DRAUGHT] = s[DRAUGHT]! + (garden > 1 ? H.garden.heals : 0);
  haggle.wax = H.pot.off[stands(g, Mend.pot)]!;
  haggle.off = T.face.prices * know[Knack.face]!;
  ps.stepChargesMax = kit.step.charges + K.headstart.charges * has[Kind.headstart]!; ps.stepCharges = Math.min(ps.stepCharges, ps.stepChargesMax);
  ps.chrismMax = CHRISM.charges + K.flask.more * has[Kind.flask]! + T.ear.swallows * know[Knack.ear]! + (garden > 0 ? H.garden.chrism : 0);
  if (road.on) ps.chrismMax = ROAD.drinks; else if (notice.on) ps.chrismMax = NOTICE.drinks;

  ps.flameMax = Math.round((FLAME.max + of('flameMax') + K.oil.flame * has[Kind.oil]! + T.flask.flame * know[Knack.flask]! + (stands(g, Mend.table) > 1 ? H.table.flame : 0)) * herFlame(g));
  ps.flame = Math.min(ps.flame, ps.flameMax);
  wearWays(g);
  const sooner = (1 - of('cooldown') / 100) * roadSooner(), late = Math.pow(1 - K.evening.sooner, has[Kind.evening]!), c = ps.cooldownMax, ready = 1 - T.own.sooner * know[Knack.sooner]!;
  for (let at = 0; at < BAR_COUNT; at++) {
    const id = kit.bar[at]!, n = (way[at] ? kit.ways?.[at] : null) ?? kit.numbers[at]!;
    // The right button and the Chrism are as quick as their clips; nothing worn changes that.
    c[id] = at === Bar.Step ? kit.step.recharge * sooner : at === Bar.Second || at === Bar.Drink ? n.cooldown : n.cooldown * sooner * (at === Bar.E || at === Bar.R ? late : 1) * (T.sooner[ps.cls]!.includes(at) ? ready : 1);
    ps.cost[id] = inLife(g, id) > 0 ? 0 : n.cost; ps.unlocked[id] = ps.level >= OPENS_AT[at]! && (at === Bar.Drink || holds(at)) ? 1 : 0;
  }

  if (e < 0) return;
  const max = Math.round((kit.hp + kit.hpPerLevel * (ps.level - 1) + Math.round(of('health')) + K.bread.health * has[Kind.bread]!) * (1 + T.porridge.health * know[Knack.porridge]!)) + H.roof.health * stands(g, Mend.roof), was = Health.max[e]!;
  Health.max[e] = max;
  // More health arrives filled. Taking a shroud off and putting it on again is no way to heal.
  Health.hp[e] = clamp(max > was ? Health.hp[e]! * (max / Math.max(1, was)) : Health.hp[e]!, Math.min(1, Health.hp[e]!), max);
  Health.armor[e] = of('armour') / 100;
  Fighter.level[e] = ps.level;
  Fighter.power[e] = (1 + PLAYER.powerPerLevel * (ps.level - 1)) * (1 + of('damage') / 100) * (1 + T.sleeves.damage * know[Knack.sleeves]!) * herHand(g) * byRings(g) * roadHand();
}
