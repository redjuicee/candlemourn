/** The Bidder: goes round the doors and asks people to come. Weak alone; her guests do the work (guests.ts). */
import { MAX_ENTITIES } from '../../../core/ecs.ts';
import { Ev, EventReader, HitFlag } from '../../../core/events.ts';
import { play, playFor } from '../../anim.ts';
import { Anim, Corpse, Fighter, Health, Model, Projectile, Transform } from '../../components.ts';
import { stun } from '../../damage.ts';
import { ASK, BIDDER, CARRIED, EXCUSE, GREAT, GUEST, HORSE, KNOCK, LIFT, ONEBYONE, RANKS, ROW, SADDLE, VILLAGE } from '../../data/bidder.ts';
import { FIND, Find, worth } from '../../data/finds.ts';
import { AFFIX_IDS, EFFECT } from '../../data/items.ts';
import { KNACK, Knack, knack, lasts } from '../../data/trade.ts';
import { KINDNESS, Kind } from '../../data/nights.ts';
import { CHRISM, HITSTOP, LANTERN, isBoss } from '../../data/skills.ts';
import type { Game } from '../../game.ts';
import { Bar, ClassId, Clip, ModelId, Side, SkillId } from '../../ids.ts';
import { collectArc, collectCircle, fireProjectile, hitStop, hits, shake, strike } from '../../systems/combat.ts';
import { throwBack } from '../../systems/finds.ts';
import { mul } from '../boons.ts';
import type { Kit } from '../kit.ts';
import { aimAt, burnAll, cool, lateGuest, nearestFirst, spend, warmHands } from '../skills.ts';
import { P, fireMul, gainFlame } from '../state.ts';
import { addFlame, throwOut } from '../turned.ts';
import { way } from '../way.ts';
import { askGreat, dismount, dress, end2, inLine, lifted, litter, mount, nextOne, oneByOne, ride, riding, step2, upYouGet } from './bidder2.ts';
import { besideHer, company, guestDeath, guestNear, invite, lift, mayKeep, name, resetGuests, row, sendHome, stayOn, stepGuests, takeFor, trade, warmAll } from './guests.ts';

const RAPS = [Clip.reap1, Clip.reap2, Clip.reap3] as const, ARMOUR = AFFIX_IDS.indexOf('armour');
const has = (g: Game, k: number) => g.run.gifts[k]! > 0;

export const bidder: Kit = {
  cls: ClassId.Bidder, model: ModelId.Bidder, bar: [SkillId.Knock, SkillId.Ask, SkillId.Lift, SkillId.CloseRanks, SkillId.BlackHorse, SkillId.WholeVillage, SkillId.ExcuseMe, SkillId.Chrism],
  hp: BIDDER.hp, hpPerLevel: BIDDER.hpPerLevel, step: EXCUSE, start: KNOCK.start, memory: KNOCK.memory, chain: 3,
  /** On their shoulders he is a little faster than on his feet. */
  get speed() { return litter.until > 0 ? BIDDER.speed * CARRIED.speed : BIDDER.speed; },
  numbers: [
    { cost: 0, cooldown: 0 }, { cost: ASK.cost, cooldown: ASK.total }, { cost: LIFT.cost, cooldown: LIFT.cooldown }, { cost: RANKS.cost, cooldown: RANKS.cooldown },
    { cost: HORSE.cost, cooldown: HORSE.cooldown }, { cost: VILLAGE.least, cooldown: VILLAGE.cooldown }, { cost: 0, cooldown: EXCUSE.recharge }, { cost: 0, cooldown: CHRISM.cooldown },
  ],
  ways: [null, { cost: GREAT.cost, cooldown: GREAT.total }, { cost: CARRIED.cost, cooldown: CARRIED.cooldown }, { cost: ROW.cost, cooldown: ROW.cooldown }, { cost: SADDLE.cost, cooldown: SADDLE.cooldown }, { cost: ONEBYONE.least, cooldown: ONEBYONE.cooldown }, null, null],
  contact(skill) {
    switch (skill) { case SkillId.Knock: return KNOCK.contact[P.swing]!; case SkillId.Ask: return ASK.contact; case SkillId.Lift: return LIFT.contact; case SkillId.CloseRanks: return RANKS.contact; case SkillId.BlackHorse: return HORSE.contact; default: return VILLAGE.contact; }
  },
  total(skill) {
    switch (skill) { case SkillId.Knock: return KNOCK.total[P.swing]!; case SkillId.Ask: return ASK.total; case SkillId.Lift: return LIFT.total; case SkillId.CloseRanks: return RANKS.total; case SkillId.BlackHorse: return HORSE.total; default: return VILLAGE.total; }
  },
  begin(g, skill) {
    const e = g.player, total = bidder.total(skill);
    P.twice = skill === SkillId.Knock && lateGuest(g);
    switch (skill) {
      case SkillId.Knock: playFor(e, ModelId.Bidder, RAPS[P.swing]!, total, 0.05); return KNOCK.range[P.swing]!;
      case SkillId.Ask: playFor(e, ModelId.Bidder, Clip.lance, total, 0.06); return 0;
      case SkillId.Lift: playFor(e, ModelId.Bidder, Clip.censer, total, 0.06); return LIFT.radius;
      case SkillId.CloseRanks: playFor(e, ModelId.Bidder, Clip.snuff, total, 0.06); return RANKS.radius;
      case SkillId.BlackHorse: playFor(e, ModelId.Bidder, Clip.vigil, total, 0.06); return HORSE.length;
      default: playFor(e, ModelId.Bidder, Clip.dawnfall, total, 0.06); return VILLAGE.ring;
    }
  },
  /** Where one of them stands near the pointer, she goes there, and he comes here. */
  aim(g, skill) {
    if (skill !== SkillId.ExcuseMe) return false;
    const { input } = g, x = Transform.x[g.player]!, z = Transform.z[g.player]!, t = guestNear(g, input.aimX, input.aimZ, EXCUSE.slack);
    B.swap = 0;
    if (t < 0) { P.dirX = Math.sin(Transform.rot[g.player]!); P.dirZ = Math.cos(Transform.rot[g.player]!); aimAt(g, input.aimX, input.aimZ); return true; }
    const d = Math.sqrt((Transform.x[t]! - x) ** 2 + (Transform.z[t]! - z) ** 2);
    aimAt(g, Transform.x[t]!, Transform.z[t]!);
    if (d > 0.8 && d < EXCUSE.far && g.nav.lineClear(x, z, Transform.x[t]!, Transform.z[t]!, 0.3)) B.swap = g.world.ref(t);
    return true;
  },
  stepped(g, x, z) {
    const t = g.world.deref(B.swap);
    B.swap = 0;
    if (t < 0) return;
    const d = Math.sqrt((Transform.x[t]! - x) ** 2 + (Transform.z[t]! - z) ** 2), seconds = d / (EXCUSE.length / EXCUSE.time);
    P.dashLeft = d;
    Health.invuln[g.player] = Math.max(Health.invuln[g.player]!, g.time + seconds + EXCUSE.grace);
    trade(g, t, x, z, seconds);
  },
  into(_g, skill) { return skill === SkillId.Knock ? KNOCK.step[P.swing]! : 0; },
  runs: (skill) => skill === SkillId.BlackHorse && riding(),
  run: (g, _skill, _held, dt) => ride(g, dt),
  /** Only the step gets him down before it is over. */
  shortest: () => Infinity,
  ended(g, skill) { if (skill === SkillId.BlackHorse) dismount(g); },
  follows: (skill) => skill === SkillId.Lift || skill === SkillId.BlackHorse || (skill === SkillId.CloseRanks && way[Bar.W] === 1) || (skill === SkillId.Ask && way[Bar.Second] === 1),
  before(g, dt) { step2(g, dt); takeHers(g); stepGuests(g, dt); stepHorses(g, dt); stepSecondRap(g); if (has(g, Kind.shoulders) && g.time < Math.max(company.ranksUntil, row.until) && company.all > 0) mend(g, dt); },
  /** Said Twice: they stand round her for longer, and the village stays on. */
  again(g, skill) {
    if (skill === SkillId.BlackHorse) letOut(g, Transform.x[g.player]!, Transform.z[g.player]!, 0);
    else if (way[bidder.bar.indexOf(skill)]) land(g, skill);
    else if (skill === SkillId.CloseRanks) company.ranksUntil = Math.max(company.ranksUntil, g.time) + RANKS.life * P.free;
    else if (skill === SkillId.WholeVillage) { company.quickUntil += VILLAGE.life * P.free; stayOn(VILLAGE.life * P.free); }
    else land(g, skill);
  },
  down(g, dt) { if (!B.gone) { B.gone = true; end2(g); sendHome(g); } open(g); stepGuests(g, dt); stepHorses(g, dt); },
  death(g, e, by) {
    guestDeath(g, e, by);
    // Dilys Brand's Second Boots: every so many get up again, and come along for a while.
    const k = worth(g.ps, Find.standsUp), S = FIND.standsUp;
    if (k <= 0 || g.ps.dead || g.home.inside || Fighter.side[e] !== Side.Dead || ++B.fell < S.every) return;
    B.fell = 0;
    const x = Transform.x[e]!, z = Transform.z[e]!;
    if (g.nav.free(x, z, 0.4) && invite(g, x, z, S.seconds * k, S.share) >= 0) g.events.emit(Ev.Find, -1, -1, Find.standsUp, x, 0, z, 1);
  },
  /** The staff on its way: whoever it meets first is named. */
  shotHit(g, shot, t) { if (Projectile.skill[shot] !== SkillId.Knock) return; if (g.world.has(t, Corpse) === false && B.threw) { B.threw = false; name(g, t); } addFlame(FIND.throwStaff.flame, FIND.throwStaff.most); },
  reset(g) {
    end2(g); open(g);
    if (B.world && (!g || B.world === g.world)) for (let i = 0; i < HORSES; i++) { const h = B.world.deref(horses.ref[i]!); if (h >= 0) B.world.kill(h); }
    horses.ref.fill(0); B.swap = B.againAt = 0; B.gone = B.shut = false; B.world = g ? g.world : null;
    news = g ? new EventReader(g.events) : null; // alloc-ok: only on a new game, on getting up again and at a door
    resetGuests(g);
  },
  land,
};

/** What only she has to remember. */
const B = {
  world: null as Game['world'] | null,
  /** The guest she is about to change places with. */
  swap: 0,
  /** Late Guest: when the second rap comes, where from and which. */
  againAt: 0, ax: 0, az: 0, adx: 0, adz: 0, swing: 0,
  /** They are standing round her now; what reaches her is less than it would be. Whether they have been sent home since she fell. */
  shut: false, closed: false, gone: false,
  /** How many have gone out since the last one who got up; whether the staff that is out has met nobody yet. */
  fell: 0, threw: false,
};
let news: EventReader | null = null;
/** Horses that are out: how far each has run and how far it may, which way, and what it does. A pair, and another pair when it was Said Twice. */
const HORSES = 4, horses = { ref: new Int32Array(HORSES), ran: new Float32Array(HORSES), may: new Float32Array(HORSES), x: new Float32Array(HORSES), z: new Float32Array(HORSES), power: new Float32Array(HORSES) };
/** Whom each of them has run over already, one bit for each. */
const trampled = new Uint8Array(MAX_ENTITIES);

function land(g: Game, act: number) {
  const e = g.player, { ps, events } = g, x = Transform.x[e]!, z = Transform.z[e]!;
  let ex = x, ez = z, size = 0;
  if (act !== SkillId.Knock && way[bidder.bar.indexOf(act)]) {
    switch (act) { case SkillId.Ask: askGreat(g); return; case SkillId.Lift: if (!upYouGet(g)) { spend(g, ps.cost[act]!); cool(g, act); alone(g, x, z); } return; case SkillId.CloseRanks: inLine(g); return; case SkillId.BlackHorse: mount(g); return; default: oneByOne(g); return; }
  }
  switch (act) {
    case SkillId.Knock: {
      // Cyrus Holt's Skittle Glove: the third is a throw.
      const far = worth(ps, Find.throwStaff);
      if (P.swing === 2 && far > 0) { throwStaff(g, x, z, far); return; }
      const s = P.swing, struck = rap(g, x, z, P.dirX, P.dirZ, s);
      size = KNOCK.range[s]!;
      if (struck > 0) {
        gainFlame(g, KNOCK.flame + (struck - 1) * KNOCK.flameRest);
        hitStop(g, s === 2 ? HITSTOP.heavy : HITSTOP.light);
        if (s === 2) { shake(g, 0.12, 0.12); warmHands(g, struck); }
        nextOne(g);
      }
      if (P.twice) { B.againAt = g.time + EFFECT.lateGuest.after; B.ax = x; B.az = z; B.adx = P.dirX; B.adz = P.dirZ; B.swing = s; }
      break;
    }
    case SkillId.Ask: {
      if (company.staying < mayKeep(g)) {
        // And Your Sister: whoever is asked brings one more, as long as there is room.
        const come = Math.min(1 + (has(g, Kind.andYourSister) ? KINDNESS.andYourSister.brings : 0), mayKeep(g) - company.staying);
        for (let k = 0; k < come; k++) { const s = besideHer(g, company.staying & 1 ? 1.5 : -1.5, ASK.beside); const sx = s[0]!, sz = s[1]!; if (invite(g, sx, sz, 0, 1) < 0) { if (k === 0) return; continue; } comesIn(g, sx, sz); }
      } else if (!warmAll(g)) return; // Everybody is here and well: nothing to pay for.
      spend(g, ps.cost[act]!);
      return; // Whoever comes announces himself.
    }
    case SkillId.Lift: {
      spend(g, ps.cost[act]!); cool(g, act);
      // Where the pointer is, if she can see it; else as far as there is a way.
      let d = Math.min(LIFT.reach, Math.sqrt((g.input.aimX - x) ** 2 + (g.input.aimZ - z) ** 2));
      while (d > 0.4 && !g.nav.sight(x, z, x + P.dirX * d, z + P.dirZ * d)) d -= 0.4;
      if (!lift(g, x + P.dirX * d, z + P.dirZ * d)) alone(g, x, z);
      return;
    }
    case SkillId.CloseRanks:
      spend(g, ps.cost[act]!); cool(g, act);
      company.ranksUntil = g.time + RANKS.life + lasts(g); size = RANKS.radius;
      break;
    case SkillId.BlackHorse: spend(g, ps.cost[act]!); cool(g, act);
      if (has(g, Kind.pairOfHorses)) { letOut(g, x, z, 0.5); letOut(g, x, z, -0.5); } else letOut(g, x, z, 0);
      // Room on the Cart: one gets down beside her, to stay if there is room.
      if (knack(g, Knack.other)) { const s = besideHer(g, 1.5, ASK.beside); invite(g, s[0]!, s[1]!, company.staying < mayKeep(g) ? 0 : KNACK.comeAlong.seconds, 1); }
      shake(g, 0.2, 0.3);
      return;
    default: {
      const flame = burnAll(g, VILLAGE.least), much = (VILLAGE.poor + (VILLAGE.whole - VILLAGE.poor) * Math.min(1, (flame - VILLAGE.least) / 60)) * fireMul(g);
      cool(g, act);
      P.gutterUntil = g.time + LANTERN.gutter;
      company.quickUntil = g.time + VILLAGE.life;
      for (let k = 0; k < VILLAGE.many; k++) { const s = besideHer(g, (k / VILLAGE.many) * Math.PI * 2, VILLAGE.ring); invite(g, s[0]!, s[1]!, VILLAGE.life, much); }
      hitStop(g, HITSTOP.heavy); shake(g, 0.5, 0.5);
      size = VILLAGE.ring;
    }
  }
  const i = events.emit(Ev.Impact, e, act === SkillId.Knock ? P.swing : -1, act, ex, 0, ez, size);
  events.dx[i] = P.dirX; events.dz[i] = P.dirZ;
}

/** There and back, through everybody. What she has in her hand until then is nothing. */
function throwStaff(g: Game, x: number, z: number, k: number) {
  const T = FIND.throwStaff, ahead = g.nav.sight(x, z, x + P.dirX * 0.5, z + P.dirZ * 0.5) ? 0.5 : 0;
  const shot = fireProjectile(g, SkillId.Knock, Side.Mourner, g.player, x + P.dirX * ahead, 1, z + P.dirZ * ahead, P.dirX * T.speed, 0, P.dirZ * T.speed, T.radius, T.reach / T.speed, KNOCK.damage[2]! * T.harder * k * mul[Bar.Main]! * Fighter.power[g.player]!, 99);
  B.threw = true;
  throwOut(g, shot, Find.throwStaff, T.speed, 0, T.waits);
}

/** Petra Loom's Hen Pin: whoever comes when asked comes in hard. */
function comesIn(g: Game, x: number, z: number) {
  const k = worth(g.ps, Find.crowdIn), E = FIND.crowdIn;
  if (k > 0) throwBack(g, Find.crowdIn, x, z, E.damage * k, E.radius, E.push, E.stun);
}

/** Her own blow. The nearest one it touches is named. Returns how many it touched. */
function rap(g: Game, x: number, z: number, dx: number, dz: number, s: number): number {
  const n = collectArc(g, Side.Mourner, x, z, Math.atan2(dx, dz), KNOCK.range[s]!, KNOCK.arc[s]!), amount = KNOCK.damage[s]! * mul[Bar.Main]! * Fighter.power[g.player]!;
  let struck = 0;
  nearestFirst(n, x, z, KNOCK.full[s]!);
  // The one she is fighting comes first, however many stand nearer: that is the one she means.
  const meant = g.world.deref(P.target);
  for (let i = 1; i < n; i++) if (hits[i] === meant) { hits[i] = hits[0]!; hits[0] = meant; }
  if (n > 0) name(g, hits[0]!);
  for (let i = 0; i < n; i++) {
    const t = hits[i]!, ox = Transform.x[t]! - x, oz = Transform.z[t]! - z, d = Math.sqrt(ox * ox + oz * oz) || 1;
    if (strike(g, g.player, t, amount * (i < KNOCK.full[s]! ? 1 : KNOCK.rest[s]!), s === 2 ? HitFlag.Heavy : 0, ox / d, oz / d, KNOCK.push[s]!) > 0) struck++;
  }
  return struck;
}
function stepSecondRap(g: Game) {
  if (B.againAt === 0 || g.time < B.againAt) return;
  B.againAt = 0;
  rap(g, B.ax, B.az, B.adx, B.adz, B.swing);
  const i = g.events.emit(Ev.Impact, g.player, B.swing, SkillId.Knock, B.ax, 0, B.az, KNOCK.range[B.swing]!);
  g.events.dx[i] = B.adx; g.events.dz[i] = B.adz;
}

/** Lift Together with nobody there: the staff, on the floor before her. */
function alone(g: Game, x: number, z: number) {
  const ex = x + P.dirX * 1.4, ez = z + P.dirZ * 1.4, n = collectCircle(g, Side.Mourner, ex, ez, LIFT.aloneRadius), amount = LIFT.alone * mul[Bar.Q]! * Fighter.power[g.player]!;
  for (let i = 0; i < n; i++) strike(g, g.player, hits[i]!, amount, HitFlag.Heavy, P.dirX, P.dirZ, LIFT.push * 2);
  if (n > 0) hitStop(g, HITSTOP.light);
  g.events.emit(Ev.Impact, g.player, -1, SkillId.Lift, ex, 0, ez, LIFT.aloneRadius);
}

// ------------------------------------------------------------------------------------------ Close Ranks

/** While they stand round her most of what is meant for her never arrives. What did not arrive is taken by them. */
function takeHers(g: Game) {
  const r = news, ev = g.events, on = g.time < company.ranksUntil && company.all > 0;
  while (r && r.next()) {
    if (!B.shut || ev.type[r.i] !== Ev.Hit || ev.a[r.i] !== g.player) continue;
    // Her part has arrived; theirs is so many times as much, as it was before any armour.
    takeFor(g, ev.b[r.i]!, (ev.v[r.i]! / Math.max(0.05, 1 - g.ps.stats[ARMOUR]! / 100)) * (RANKS.share / (1 - RANKS.share)));
  }
  B.shut = on;
  if (on || lifted(g)) { dress(g, on ? RANKS.share : 0); B.closed = true; } else open(g);
}
/** Shoulder to Shoulder. */
function mend(g: Game, dt: number) { const e = g.player; Health.hp[e] = Math.min(Health.max[e]!, Health.hp[e]! + Health.max[e]! * KINDNESS.shoulders.mends * dt); }
function open(g: Game | null) { if (B.closed && g && g.player >= 0) Health.armor[g.player] = g.ps.stats[ARMOUR]! / 100; B.closed = false; }

// ------------------------------------------------------------------------------------------ the horse

/** `aside`: which of a pair, half to either side of the line; 0 for one alone. */
function letOut(g: Game, x: number, z: number, aside: number) {
  const { world, nav } = g;
  let at = 0;
  for (let i = 0; i < HORSES; i++) { if (world.deref(horses.ref[i]!) < 0) { at = i; break; } if (horses.ran[i]! > horses.ran[at]!) at = i; }
  const before = world.deref(horses.ref[at]!);
  if (before >= 0) world.kill(before);
  let back: number = HORSE.behind;
  while (back > 0 && !nav.lineClear(x, z, x - P.dirX * back, z - P.dirZ * back, 0.6)) back = Math.max(0, back - 0.5);
  // It comes out on one side of him, whichever has the room, passes him by and is on his line where he points.
  let sx = x - P.dirX * back, sz = z - P.dirZ * back, side: number = aside < 0 ? -HORSE.beside : HORSE.beside;
  for (let i = 0; i < 2; i++, side = -side) if (nav.lineClear(sx, sz, sx + P.dirZ * side, sz - P.dirX * side, 0.6) && nav.lineClear(x, z, sx + P.dirZ * side, sz - P.dirX * side, 0.4)) { sx += P.dirZ * side; sz -= P.dirX * side; break; }
  const wide = aside * KINDNESS.pairOfHorses.apart, hx = x + P.dirX * HORSE.meets + P.dirZ * wide - sx, hz = z + P.dirZ * HORSE.meets - P.dirX * wide - sz, far = Math.hypot(hx, hz);
  const e = world.spawn();
  if (e < 0) return;
  world.add(e, Transform); world.add(e, Model); world.add(e, Anim);
  Transform.x[e] = Transform.px[e] = sx; Transform.z[e] = Transform.pz[e] = sz; Transform.rot[e] = Transform.prot[e] = Math.atan2(hx, hz);
  Transform.y[e] = Transform.py[e] = floorAt(g, Transform.x[e]!, Transform.z[e]!);
  Model.id[e] = ModelId.Horse; Model.scale[e] = 1; Model.seed[e] = 0.5; Model.dissolve[e] = 1;
  Anim.rate[e] = 1; Anim.blend[e] = 1;
  play(e, Clip.run, 1, 0, true, true); Anim.rate[e] = HORSE.speed / HORSE.clip;
  horses.ref[at] = world.ref(e); horses.ran[at] = 0; horses.may[at] = back + HORSE.length; horses.x[at] = hx / far; horses.z[at] = hz / far; horses.power[at] = HORSE.damage * Fighter.power[g.player]! * fireMul(g);
  for (let i = 0; i < trampled.length; i++) trampled[i] = trampled[i]! & ~(1 << at);
}
const floorAt = (g: Game, x: number, z: number) => (g.dungeon.ground ? g.dungeon.ground[Math.floor(z) * g.dungeon.w + Math.floor(x)] ?? 0 : 0);

function stepHorses(g: Game, dt: number) { for (let i = 0; i < HORSES; i++) if (horses.ref[i] !== 0) stepHorse(g, i, dt); }
function stepHorse(g: Game, at: number, dt: number) {
  const e = g.world.deref(horses.ref[at]!), hx = horses.x[at]!, hz = horses.z[at]!, bit = 1 << at;
  if (e < 0) { horses.ref[at] = 0; return; }
  const step = HORSE.speed * dt, x = Transform.x[e]! + hx * step, z = Transform.z[e]! + hz * step;
  if (horses.ran[at]! < horses.may[at]! && !g.nav.free(x, z, 0.5)) horses.may[at] = horses.ran[at]!;
  horses.ran[at] = horses.ran[at]! + step;
  if (horses.ran[at]! >= horses.may[at]!) {
    // Into the dark, or the wall, from where it stands.
    Model.dissolve[e] = Model.dissolve[e]! + dt / HORSE.fade;
    if (Model.dissolve[e]! >= 1) { g.events.emit(Ev.ProjectileEnd, e, g.player, SkillId.BlackHorse, Transform.x[e], 0, Transform.z[e]); g.world.kill(e); horses.ref[at] = 0; return; }
    if (!g.nav.free(x, z, 0.5)) return;
  } else Model.dissolve[e] = Math.max(0, Model.dissolve[e]! - dt / 0.16);
  Transform.x[e] = x; Transform.z[e] = z; Transform.y[e] = Transform.y[e]! + (floorAt(g, x, z) - Transform.y[e]!) * Math.min(1, dt * 12);
  if (horses.ran[at]! >= horses.may[at]!) return;
  const n = collectCircle(g, Side.Mourner, x, z, HORSE.width);
  let any = false;
  for (let i = 0; i < n; i++) {
    const t = hits[i]!;
    if (trampled[t]! & bit) continue;
    trampled[t] = trampled[t]! | bit;
    // Off to whichever side he stands on, and a little along.
    const side = (Transform.x[t]! - x) * hz - (Transform.z[t]! - z) * hx >= 0 ? 1 : -1, dx = hz * side * 0.85 + hx * 0.5, dz = -hx * side * 0.85 + hz * 0.5;
    if (strike(g, g.player, t, horses.power[at]!, HitFlag.Heavy, dx, dz, HORSE.push) <= 0) continue;
    any = true;
    if (!isBoss(Model.id[t]!)) stun(g, t, HORSE.stun);
    const k = g.events.emit(Ev.Impact, e, 0, SkillId.BlackHorse, Transform.x[t], 0, Transform.z[t], HORSE.width);
    g.events.dx[k] = hx; g.events.dz[k] = hz;
  }
  if (any) { hitStop(g, HITSTOP.light); shake(g, 0.25, 0.15); }
}
/** A horse, while it runs, or -1. For the effects: ask for each of them, 0 to HORSES - 1. */
export const horse = (g: Game, i = 0) => (B.world === g.world ? g.world.deref(horses.ref[i]!) : -1);
export { HORSES };
/** What a guest hits for, for the figures. */
export const GUEST_BLOW = GUEST.damage;
