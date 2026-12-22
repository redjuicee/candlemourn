/** The player's private state, and the numbers that follow from her level and keepsakes. */
import { clamp } from '../../core/math.ts';
import { Fighter, Health } from '../components.ts';
import { AFFIX_IDS, EffectBit, STAT_CAP } from '../data/items.ts';
import { FLAME, OPENS_AT, PLAYER } from '../data/skills.ts';
import { herFlame, herHand, herSkills } from '../foes.ts';
import type { Game } from '../game.ts';
import { Bar, BAR_COUNT } from '../ids.ts';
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
  /** The Late House has the reins (systems/home.ts): the held button leads to a person or a door, not to the pointer. */
  led: false,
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
  wasDead: false,
};
const clean = { ...P };

/** Forgets everything. For a new game and for getting up again. */
export function resetPlayerState(g: Game | null = null) { Object.assign(P, clean); if (kit) kit.reset?.(g); } // alloc-ok: only on a new game and on getting up again

const FIRE = AFFIX_IDS.indexOf('fire'), FLAME_GAIN = AFFIX_IDS.indexOf('flameGain'), SPEED = AFFIX_IDS.indexOf('speed');
export const fireMul = (g: Game) => (1 + g.ps.stats[FIRE]! / 100) * herSkills(g);
export const speedMul = (g: Game) => 1 + g.ps.stats[SPEED]! / 100;

/**
 * Fills the lantern. What blows and the finished give (`fed`) goes in through a narrow neck: past FLAME.gulp at
 * once and FLAME.neck a second, most of it is spilled, so a crowd is no faster than a few and the light stays scarce.
 */
export function gainFlame(g: Game, n: number, fed = true) {
  const { ps } = g;
  if (fed) {
    n *= 1 + ps.stats[FLAME_GAIN]! / 100;
    P.neck = Math.min(FLAME.gulp, P.neck + (g.time - P.neckAt) * FLAME.neck); P.neckAt = g.time;
    const whole = Math.min(n, P.neck);
    P.neck -= whole;
    n = whole + (n - whole) * FLAME.spill;
  }
  ps.flame = Math.min(ps.flameMax, ps.flame + n);
}

/** Recomputes everything that depends on level and keepsakes. Called when either changes, not every step. */
export function refreshStats(g: Game) {
  const { ps } = g, s = ps.stats, e = g.player;
  wearKit(ps.cls);
  s.fill(0);
  ps.effects = 0;
  for (const it of ps.equipped) { // alloc-ok: only when keepsakes or the level change
    if (!it) continue;
    for (const a of it.affixes) { const k = AFFIX_IDS.indexOf(a.stat as (typeof AFFIX_IDS)[number]); if (k >= 0) s[k] = s[k]! + a.value; } // alloc-ok: only when keepsakes or the level change
    if (it.effect) ps.effects |= EffectBit[it.effect as keyof typeof EffectBit] ?? 0;
  }
  AFFIX_IDS.forEach((id, k) => { const cap = STAT_CAP[id]; if (cap !== undefined) s[k] = Math.min(cap, s[k]!); }); // alloc-ok: only when keepsakes or the level change
  const of = (id: (typeof AFFIX_IDS)[number]) => s[AFFIX_IDS.indexOf(id)]!; // alloc-ok: only when keepsakes or the level change

  ps.flameMax = Math.round((FLAME.max + of('flameMax')) * herFlame(g));
  ps.flame = Math.min(ps.flame, ps.flameMax);
  const sooner = 1 - of('cooldown') / 100, c = ps.cooldownMax;
  for (let at = 0; at < BAR_COUNT; at++) {
    const id = kit.bar[at]!, n = kit.numbers[at]!;
    // The right button and the Chrism are as quick as their clips; nothing worn changes that.
    c[id] = at === Bar.Step ? kit.step.recharge * sooner : at === Bar.Second || at === Bar.Drink ? n.cooldown : n.cooldown * sooner;
    ps.cost[id] = n.cost; ps.unlocked[id] = ps.level >= OPENS_AT[at]! ? 1 : 0;
  }

  if (e < 0) return;
  const max = kit.hp + kit.hpPerLevel * (ps.level - 1) + Math.round(of('health')), was = Health.max[e]!;
  Health.max[e] = max;
  // More health arrives filled. Taking a shroud off and putting it on again is no way to heal.
  Health.hp[e] = clamp(max > was ? Health.hp[e]! * (max / Math.max(1, was)) : Health.hp[e]!, Math.min(1, Health.hp[e]!), max);
  Health.armor[e] = of('armour') / 100;
  Fighter.level[e] = ps.level;
  Fighter.power[e] = (1 + PLAYER.powerPerLevel * (ps.level - 1)) * (1 + of('damage') / 100) * herHand(g);
}
