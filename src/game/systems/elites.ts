/**
 * The well-remembered (docs/NIGHTS.md, 2): who leads a pack tonight, what makes them so, and what their traits do.
 *
 *   leadersFor(g)              who leads which pack; the same for the same seed and night
 *   crown(g, e, trait, ...)    makes one of the dead one of them
 *   lastOf(g, e)               whether nobody of the same name is left standing
 *
 * Whatever hurts goes through `strike` (enemies/strikes.ts), so it is on the floor first. The second blow of `twice` is made there,
 * the speed of `late` is in Mind.quick. Everything else is here. Numbers: REMEMBERED and TRAITS_DO in data/enemies.ts.
 */
import { MAX_ENTITIES, type Query } from '../../core/ecs.ts';
import { Ev, HitFlag, type EventReader } from '../../core/events.ts';
import { Rng } from '../../core/math.ts';
import type { PackSpec } from '../../world/types.ts';
import { play } from '../anim.ts';
import { Brain, Corpse, Elite, Fighter, Health, Model, Motion, Transform } from '../components.ts';
import { CONDITIONS_DO, ENEMIES, REMEMBERED, TOLLMAN, TRAITS_DO as T } from '../data/enemies.ts';
import { growth, YEARS } from '../data/home.ts';
import { ON_SCALE, Trait, TRAIT_IDS } from '../data/nights.ts';
import { spawnEnemy, wake } from '../enemies/index.ts';
import { hasTrait, landed, setPuddle, strike } from '../enemies/strikes.ts';
import { enter, her, isSmall, Mind, S } from '../enemies/mind.ts';
import { isBig, moreRemembered, onScale, smallOne, under } from '../foes.ts';
import type { Game, System } from '../game.ts';
import { Clip, ModelId, Rarity, Side, SkillId, TelegraphShape, roleOf } from '../ids.ts';
import { TRAIT_COUNTS } from '../data/deeds.ts';
import { count, earn } from '../register.ts';
import { fighters } from '../spatial.ts';
import { comesBack } from './caller.ts';
import { strengthOf } from '../almanack.ts';
import { dropLoot, levelOf } from './loot.ts';
import { pay } from './trade.ts';

// ------------------------------------------------------------------------------------ who leads

/** pack: index into DungeonData.packs, or -1 for the one that gets up when the third lamp catches. at: which of its spawns. bit: its place in Tonight.led. */
export interface Leader { pack: number; at: number; trait: number; trait2: number; bit: number; /** The one who walks after her (systems/caller.ts). */ calls?: boolean }

/** What does not suit a kind: a dog never stands near you, a Chandler never comes close, nor does an Eelwife, a Lockman has a hook of his own to fetch her with, a Crowman comes in by the back as it is, and so does a Slate, who is quick enough. A Monitor keeps away from her, and the Ferryman's Dog has nothing to do with any of it. */
const NOT_FOR: Partial<Record<number, readonly number[]>> = {
  [ModelId.Wickhound]: [Trait.cold, Trait.backDoor, Trait.letGo, Trait.lookedAfter, Trait.knewAll],
  [ModelId.Chandler]: [Trait.backDoor, Trait.letGo],
  [ModelId.Eelwife]: [Trait.backDoor, Trait.letGo],
  [ModelId.Lockman]: [Trait.letGo],
  [ModelId.Crowman]: [Trait.backDoor, Trait.letGo],
  [ModelId.Slate]: [Trait.backDoor, Trait.letGo, Trait.late],
  [ModelId.Monitor]: [Trait.letGo],
  // Two of him would not know which arm to take; and geese are geese.
  [ModelId.Neighbour]: [Trait.backDoor, Trait.letGo, Trait.late, Trait.twins],
  [ModelId.Lamplighter]: [Trait.backDoor, Trait.letGo],
  [ModelId.Goose]: [Trait.cold, Trait.backDoor, Trait.letGo, Trait.lookedAfter, Trait.knewAll, Trait.late, Trait.twins],
  [ModelId.FerryDog]: [Trait.plates, Trait.twice, Trait.stove, Trait.cold, Trait.backDoor, Trait.lookedAfter, Trait.toldNot, Trait.late, Trait.knewAll, Trait.letGo, Trait.temper],
};
const NOBODY: readonly number[] = [];
export const suits = (model: number, trait: number) => !(NOT_FOR[model] ?? NOBODY).includes(trait);
/** For the first one anybody meets. */
const EASY = [Trait.late, Trait.toldNot, Trait.letGo] as const;

/** How many come tonight, the one of the third hall among them. */
export function howMany(g: Game): number {
  if (strengthOf(g) < 2 && g.run.depth === 0) return 1;
  return Math.min(REMEMBERED.most, REMEMBERED.many + Math.floor((strengthOf(g) - 2) / 2)) * (under(g, 'anybody') ? CONDITIONS_DO.anybody.times : 1) + moreRemembered(g);
}

export function leadersFor(g: Game): Leader[] {
  const { packs = [], rooms, spawns, seed } = g.dungeon, night = strengthOf(g), rng = new Rng((seed ^ Math.imul(night, 0x2545f491) ^ 0x3e11) >>> 0), out: Leader[] = [];
  let deck: number[] = [];
  const next = (model: number, not = 0) => {
    for (let pass = 0; ; pass++) {
      const i = deck.findIndex((t) => t !== not && suits(model, t));
      if (i >= 0) return deck.splice(i, 1)[0]!;
      if (pass > 0) return Trait.late;
      deck = shuffle(rng, TRAIT_IDS.map((_, t) => t).slice(1));
    }
  };
  const chance = night < REMEMBERED.twoFrom ? 0 : Math.min(REMEMBERED.twoMost, REMEMBERED.two + REMEMBERED.twoMore * (night - REMEMBERED.twoFrom));
  const add = (pack: number, at: number, model: number) => { const trait = next(model); out.push({ pack, at, trait, trait2: rng.chance(chance) ? next(model, trait) : 0, bit: out.length }); };
  if (howMany(g) === 1) return packs.some((k) => k.wave >= 0) ? [{ pack: -1, at: 0, trait: EASY[rng.int(0, EASY.length)]!, trait2: 0, bit: 0 }] : [];
  if (packs.some((k) => k.wave >= 0)) add(-1, 0, ModelId.TallowedA);
  // The rest are spread over the halls and the yard between them, never on the first stair or the last.
  const able = shuffle(rng, packs.filter((k) => k.wave < 0 && k.count >= 3 && ['start', 'way', 'keep', 'house'].includes(roleOf(rooms[k.room]!.place)) === false));
  able.sort((a, b) => a.minLamps - b.minLamps);
  let last = '';
  while (out.length < howMany(g) && able.length) {
    let i = able.findIndex((k) => rooms[k.room]!.place !== last);
    if (i < 0) i = 0;
    const k = able.splice(i, 1)[0]!;
    last = rooms[k.room]!.place;
    // One of those who are there even when no lamp burns yet.
    let at = rng.int(0, Math.max(1, Math.floor(k.count * 0.6)));
    // Never the Ferryman's Dog: whoever stands next to him.
    for (let n = 0; n < k.count && spawns[k.first + at]!.model === ModelId.FerryDog; n++) at = (at + 1) % k.count;
    add(k.id, at, spawns[k.first + at]!.model);
  }
  // With enough on the scale the last of them has two traits for certain, and one whom she meets in a hall does not let go of her. Nobody comes apart who has to come back.
  const modelOf = (l: Leader) => (l.pack < 0 ? ModelId.TallowedA : spawns[packs[l.pack]!.first + l.at]!.model), lead = out[out.length - 1];
  if (lead && onScale(g, ON_SCALE.more) && lead.trait2 === 0) lead.trait2 = next(modelOf(lead), lead.trait);
  const calls = onScale(g, ON_SCALE.caller) ? out.find((l) => l.pack >= 0) : undefined;
  if (calls) {
    calls.calls = true;
    // Asked again a few times and no longer: whom nothing else suits would keep the night from ever beginning.
    const alone = (not: number) => { for (let n = 0; n < 3; n++) { const t = next(modelOf(calls), not); if (t !== Trait.twins) return t; } return not === Trait.late ? 0 : Trait.late; };
    if (calls.trait === Trait.twins) calls.trait = alone(calls.trait2);
    if (calls.trait2 === Trait.twins) calls.trait2 = alone(calls.trait);
  }
  return out;
}
function shuffle<V>(rng: Rng, a: V[]): V[] { for (let i = a.length - 1; i > 0; i--) { const j = rng.int(0, i + 1), q = a[i]!; a[i] = a[j]!; a[j] = q; } return a; }

// ------------------------------------------------------------------------------- what they are like

const KINDS = TRAIT_IDS.length, f = () => new Float32Array(MAX_ENTITIES);
/** What it was crowned with, before anything it does changes it. */
const power = f(), size = f();
/** Its bit in Tonight.led, or -1 when nobody is paid for it. */
const led = new Int8Array(MAX_ENTITIES).fill(-1);
/** By body and trait: when it may act next, and how far it has got. */
const due = new Float32Array(MAX_ENTITIES * KINDS), done = new Float32Array(MAX_ENTITIES * KINDS);
const told = new Uint8Array(MAX_ENTITIES), mate = new Int32Array(MAX_ENTITIES), lastX = f(), lastZ = f();
/** Until when somebody looks after this one, or 0. */
const kept = f();
/** What a call or a step through the back door was begun for, and where to. */
const act = new Uint8Array(MAX_ENTITIES), toX = f(), toZ = f();
const spot = new Float32Array(2);
let all: Query, brains: Query, news: EventReader | null = null, pullUntil = 0, puller = 0;

/** Makes one of the dead one of the well-remembered. name: index into FINISHED, or -1. bit: see Leader. */
export function crown(g: Game, e: number, trait: number, trait2 = 0, name = -1, bit = -1) {
  const R = REMEMBERED, model = Model.id[e]!, big = isBig(model), hp = big ? R.hpBig : strengthOf(g) < 2 && g.run.depth === 0 ? R.firstHp : R.hp;
  g.world.add(e, Elite);
  Elite.trait[e] = trait; Elite.trait2[e] = trait2; Elite.name[e] = name; Elite.at[e] = g.time; Elite.n[e] = 0;
  Health.hp[e] = Health.max[e] = Health.max[e]! * hp;
  power[e] = Fighter.power[e] = Fighter.power[e]! * R.damage; size[e] = Model.scale[e] = Model.scale[e]! * (big ? R.scaleBig : R.scale);
  Fighter.poise[e] = Fighter.poiseLeft[e] = Fighter.poise[e]! * R.poise;
  Motion.mass[e] = Motion.mass[e]! * R.mass; if (!big) Motion.radius[e] = Motion.radius[e]! * R.wide;
  Model.glow[e] = Mind.ember[e] = R.glow;
  if (Brain.state[e] !== S.Lie) Model.flame[e] = 1;
  begin(g, e, bit);
}
function begin(g: Game, e: number, bit: number) {
  const t = e * KINDS;
  led[e] = bit; told[e] = 0; mate[e] = 0; act[e] = 0; lastX[e] = Transform.x[e]!; lastZ[e] = Transform.z[e]!; kept[e] = 0;
  for (let i = 0; i < KINDS; i++) { due[t + i] = 0; done[t + i] = 0; }
  if (hasTrait(g, e, Trait.late)) { const run = ENEMIES[Model.id[e]!]!.run; Mind.quick[e] = Math.max(T.late.least, Math.min(T.late.speed, T.late.top / run)); Mind.rest[e] = T.late.rest; }
}

/** The other half of one that came apart, if it still stands. */
const other = (g: Game, e: number) => { const m = g.world.deref(mate[e]!); return m >= 0 && !g.world.has(m, Corpse) ? m : -1; };
/** Whether nobody of the same name is left standing or still to come: only then is it read out and paid. */
export const lastOf = (g: Game, e: number) => other(g, e) < 0 && !comesBack(g, e);
/** The same one again, and more of it: times this health, damage and size. */
export function stronger(e: number, hp: number, damage: number, scale: number) {
  Health.hp[e] = Health.max[e] = Health.max[e]! * hp; power[e] = Fighter.power[e] = power[e]! * damage; size[e] = Model.scale[e] = size[e]! * scale;
}

function say(g: Game, e: number, trait: number, x: number, z: number, radius: number, seconds: number) {
  const i = g.events.emit(Ev.TraitDone, e, -1, trait, x, 0, z, radius);
  g.events.w[i] = seconds; g.events.dx[i] = Math.sin(Transform.rot[e]!); g.events.dz[i] = Math.cos(Transform.rot[e]!);
}
/** Nothing in hand: it may begin something of its own. */
const idle = (e: number) => { const s = Brain.state[e]!; return s === S.Hunt || s === S.Circle || s === S.Retreat || s === S.Baulk || s === S.Flee; };

function run(g: Game, e: number, trait: number, dt: number) {
  const k = e * KINDS + trait, now = g.time, x = Transform.x[e]!, z = Transform.z[e]!, dx = her.x - x, dz = her.z - z, d = Math.sqrt(dx * dx + dz * dz);
  switch (trait) {
    case Trait.stove: {
      const S1 = T.stove;
      if (now < due[k]! || (x - lastX[e]!) ** 2 + (z - lastZ[e]!) ** 2 < S1.step * S1.step) return;
      due[k] = now + S1.every; lastX[e] = x; lastZ[e] = z;
      setPuddle(strike(g, e, SkillId.WaxPuddle, TelegraphShape.Circle, x, z, 0, 1, S1.radius, 0, S1.warn, S1.damage, 0, false), S1.life, S1.dps * Fighter.power[e]!, S1.radius);
      say(g, e, trait, x, z, S1.radius, S1.warn);
      return;
    }
    case Trait.cold: {
      if (now >= due[k]!) { due[k] = now + T.cold.tell; say(g, e, trait, x, z, T.cold.radius, 0); }
      if (d < T.cold.radius) g.ps.flame = Math.max(0, g.ps.flame - T.cold.flame * dt);
      return;
    }
    case Trait.lookedAfter: {
      if (now >= due[k]!) { due[k] = now + T.lookedAfter.tell; say(g, e, trait, x, z, T.lookedAfter.radius, 0); }
      if ((g.tick + e) % 6 !== 0) return;
      const n = fighters.near(x, z, T.lookedAfter.radius);
      for (let i = 0; i < n; i++) {
        const o = fighters.found[i]!;
        if (o === e || Fighter.side[o] !== Side.Dead || !g.world.has(o, Brain) || g.world.has(o, Corpse) || Brain.state[o] === S.Stuck || hasTrait(g, o, Trait.plates)) continue;
        Health.armor[o] = 1 - (1 - ENEMIES[Brain.kind[o]!]!.armor) * T.lookedAfter.share; kept[o] = now + 0.35;
      }
      return;
    }
    case Trait.toldNot: {
      const G = T.toldNot, was = done[k]!, n = Math.max(0, Math.min(1, was + (now - Math.max(Health.hurtAt[e]!, Elite.at[e]!) > G.after ? G.rate : -G.shrink) * dt));
      done[k] = n; Elite.n[e] = n;
      Fighter.power[e] = power[e]! * (1 + G.damage * n); Model.scale[e] = size[e]! * (1 + G.scale * n);
      if (n >= 1 && was < 1) say(g, e, trait, x, z, 2, 0);
      return;
    }
    case Trait.twins:
      if (done[k] === 0 && Health.hp[e]! < Health.max[e]! * T.twins.at) apart(g, e, k);
      return;
    case Trait.knewAll: {
      const C = T.knewAll;
      if (act[e] === trait) {
        if (Brain.state[e] === S.Call && now < due[k]!) return;
        act[e] = 0;
        // Knocked out of it: nobody heard.
        if (now < due[k]!) { due[k] = now + C.every * 0.6; return; }
        due[k] = now + C.every; done[k] = done[k]! + 1;
        come(g, e); enter(e, S.Hunt);
        return;
      }
      if (due[k] === 0) due[k] = now + C.first;
      if (now < due[k]! || !idle(e) || done[k]! >= C.times) return;
      call(e, trait, C.call); due[k] = now + C.call - 1e-3;
      say(g, e, trait, x, z, C.hears, C.call);
      return;
    }
    case Trait.letGo: {
      const L = T.letGo;
      if (act[e] === trait) {
        if (landed.owner === e && landed.skill === SkillId.Remembered && landed.time === now) { puller = g.world.ref(e); pullUntil = now + L.pullFor; }
        if (Brain.state[e] === S.Call && now < due[k]!) return;
        act[e] = 0; due[k] = now + L.every;
        return;
      }
      if (due[k] === 0) due[k] = now + L.first;
      if (now < due[k]! || d > L.near || d < 2 || !idle(e) || !Mind.sees[e]) return;
      call(e, trait, L.warn + 0.2); due[k] = now + L.warn + 0.1;
      strike(g, e, SkillId.Remembered, TelegraphShape.Circle, x, z, 0, 1, L.radius, 0, L.warn, L.damage, 0, true);
      say(g, e, trait, x, z, L.radius, L.warn);
      return;
    }
    case Trait.backDoor: {
      const B = T.backDoor;
      if (act[e] === trait) {
        if (Brain.state[e] === S.Call && now < due[k]!) return;
        act[e] = 0;
        if (now < due[k]!) { due[k] = now + B.every * 0.6; return; }
        due[k] = now + B.every; through(g, e);
        return;
      }
      if (due[k] === 0) due[k] = now + B.first;
      if (now < due[k]! || d > B.near || !idle(e)) return;
      const tx = her.x - her.fx * B.behind, tz = her.z - her.fz * B.behind;
      if (!g.nav.free(tx, tz, Motion.radius[e]!) || !g.nav.lineClear(her.x, her.z, tx, tz, 0.3) || !g.nav.sight(x, z, her.x, her.z)) { due[k] = now + 0.4; return; }
      call(e, trait, B.warn + 0.1); due[k] = now + B.warn;
      toX[e] = tx; toZ[e] = tz;
      strike(g, e, SkillId.Remembered, TelegraphShape.Circle, tx, tz, 0, 1, B.radius, 0, B.warn - 0.02, B.damage, B.push, true);
      say(g, e, trait, tx, tz, B.radius, B.warn);
    }
  }
}

/** Stands still and does something of its own; a stagger or a stun knocks it out of that. */
function call(e: number, trait: number, seconds: number) { act[e] = trait; enter(e, S.Call, seconds); play(e, Clip.alert, 0.6 / seconds, 0.12, false, true); }

/** Whole plates turn nearly everything. One heavy blow, or a great many light ones, and they are in pieces for a while. */
function plates(g: Game, e: number) {
  const k = e * KINDS + Trait.plates, broken = g.time < due[k]!;
  if (!broken && due[k]! > 0) { due[k] = 0; done[k] = 0; say(g, e, Trait.plates, Transform.x[e]!, Transform.z[e]!, 0, 0); }
  if (g.world.has(e, Brain) && Brain.state[e] === S.Stuck) return;
  Health.armor[e] = broken ? ENEMIES[Model.id[e]!]!.armor : T.plates.armor;
}
function struck(g: Game, e: number, flags: number) {
  const k = e * KINDS + Trait.plates;
  if (g.time < due[k]! || flags & HitFlag.Burn) return;
  done[k] = done[k]! + 1;
  if (!(flags & (HitFlag.Heavy | HitFlag.Crit)) && done[k]! < T.plates.light) return;
  due[k] = g.time + T.plates.broken; done[k] = 0;
  plates(g, e); say(g, e, Trait.plates, Transform.x[e]!, Transform.z[e]!, 1, T.plates.broken);
}

/** One of two: from here on there are two of them, each with less than half. */
function apart(g: Game, e: number, k: number) {
  const W = T.twins, r = Transform.rot[e]!, x = Transform.x[e]!, z = Transform.z[e]!;
  let sx = x + Math.cos(r) * W.apart, sz = z - Math.sin(r) * W.apart;
  if (!g.nav.free(sx, sz, Motion.radius[e]!) || !g.nav.lineClear(x, z, sx, sz, 0.3)) { sx = x - Math.cos(r) * W.apart; sz = z + Math.sin(r) * W.apart; if (g.nav.nearestFree(sx, sz, Motion.radius[e]!, spot)) { sx = spot[0]!; sz = spot[1]!; } }
  const b = spawnEnemy(g, Model.id[e]!, sx, sz, r, Brain.pack[e]!, 'idle', Fighter.level[e]!);
  done[k] = 1;
  if (b < 0) return;
  const full = Health.max[e]! * W.at * W.hp, bit = led[e]!, dealt = done[e * KINDS + Trait.knewAll]!;
  g.world.add(b, Elite);
  Elite.trait[b] = Elite.trait[e]!; Elite.trait2[b] = Elite.trait2[e]!; Elite.name[b] = Elite.name[e]!; Elite.at[b] = g.time;
  begin(g, b, bit); told[b] = 1; done[b * KINDS + Trait.twins] = 1; done[b * KINDS + Trait.knewAll] = dealt;
  mate[b] = g.world.ref(e); mate[e] = g.world.ref(b);
  Health.hp[e] = Health.max[e] = Health.hp[b] = Health.max[b] = full;
  size[e] = Model.scale[e] = size[b] = Model.scale[b] = size[e]! * W.scale; power[b] = Fighter.power[b] = power[e]!;
  Fighter.poise[b] = Fighter.poise[e]!; Fighter.poiseLeft[b] = Fighter.poise[e]!; Motion.mass[b] = Motion.mass[e]!; Motion.radius[b] = Motion.radius[e]!;
  Mind.ember[b] = Mind.ember[e]!; Mind.again[b] = Mind.again[e]!; Model.flame[b] = 1;
  wake(g, b, 0);
  say(g, e, Trait.twins, (x + sx) / 2, (z + sz) / 2, 1.5, 0);
}

/** Everybody within hearing turns round, and a few who had stopped listening get up out of the wax beside it. */
function come(g: Game, e: number) {
  const C = T.knewAll, x = Transform.x[e]!, z = Transform.z[e]!, kind = isSmall(Brain.kind[e]!) ? Brain.kind[e]! : smallOne(g);
  for (let i = 0; i < brains.count; i++) {
    const o = brains.ids[i]!, dx = Transform.x[o]! - x, dz = Transform.z[o]! - z;
    if (Brain.state[o]! < S.Alert && dx * dx + dz * dz < C.hears * C.hears) wake(g, o, 0.1 + Math.sqrt(dx * dx + dz * dz) * 0.05);
  }
  for (let i = 0; i < C.come; i++) {
    const a = (i / C.come) * Math.PI * 2 + Model.seed[e]! * 6;
    if (!g.nav.nearestFree(x + Math.sin(a) * C.ring, z + Math.cos(a) * C.ring, 0.45, spot) || !g.nav.lineClear(x, z, spot[0]!, spot[1]!, 0.3)) continue;
    const o = spawnEnemy(g, kind, spot[0]!, spot[1]!, a, Brain.pack[e]!, 'lying', Fighter.level[e]!);
    if (o < 0) return;
    Health.hp[o] = Health.max[o] = Health.max[o]! * C.hp; Mind.again[o] = 1;
    wake(g, o, 0.05);
  }
}

/** In by the back door: it is gone from where it was, and there. */
function through(g: Game, e: number) {
  const x = Transform.x[e]!, z = Transform.z[e]!;
  Transform.x[e] = Transform.px[e] = toX[e]!; Transform.z[e] = Transform.pz[e] = toZ[e]!;
  Transform.rot[e] = Transform.prot[e] = Math.atan2(her.x - toX[e]!, her.z - toZ[e]!);
  Mind.vx[e] = Mind.vz[e] = Motion.vx[e] = Motion.vz[e] = 0; Mind.ring[e] = -1;
  Brain.cd0[e] = Brain.cd1[e] = g.time + T.backDoor.then;
  enter(e, S.Hunt);
  say(g, e, Trait.backDoor, x, z, 0, 0);
}

/** One of them is finished. */
function finished(g: Game, e: number) {
  const x = Transform.x[e]!, z = Transform.z[e]!;
  if (hasTrait(g, e, Trait.temper)) {
    const Q = T.temper;
    strike(g, e, SkillId.Remembered, TelegraphShape.Circle, x, z, 0, 1, Q.radius, 0, Q.warn, Q.damage, Q.push, false);
    say(g, e, Trait.temper, x, z, Q.radius, Q.warn);
  }
  const bit = led[e]!, { tonight } = g.home;
  if (!lastOf(g, e) || bit < 0 || tonight.led & (1 << bit)) return;
  // Once a night, however often the page is opened again.
  tonight.led |= 1 << bit; g.home.saveVersion++;
  count(g, 'remembered'); count(g, TRAIT_COUNTS[Elite.trait[e]!]!); if (Elite.trait2[e]) count(g, TRAIT_COUNTS[Elite.trait2[e]!]!); earn(g, YEARS.remembered);
  pay(g, REMEMBERED.pennies + REMEMBERED.penniesMore * growth(strengthOf(g)), x, z);
  dropLoot(g, x, z, levelOf(g), g.rng.chance(REMEMBERED.cherished) ? Rarity.Cherished : Rarity.Kept);
}

/** She is drawn to it, until the step breaks it or she is there. */
function pull(g: Game) {
  const p = g.player, e = g.world.deref(puller), L = T.letGo;
  if (g.time >= pullUntil || p < 0) return;
  const dx = e < 0 ? 0 : Transform.x[e]! - Transform.x[p]!, dz = e < 0 ? 0 : Transform.z[e]! - Transform.z[p]!, d = Math.sqrt(dx * dx + dz * dz);
  if (e < 0 || g.world.has(e, Corpse) || g.ps.dead || d < L.stop || Health.invuln[p]! > g.time) { pullUntil = 0; Motion.kx[p] = Motion.kz[p] = 0; return; }
  Motion.kx[p] = dx / d * L.pull; Motion.kz[p] = dz / d * L.pull;
}

export const eliteSystem: System = {
  name: 'elites',
  init(g) {
    all = g.world.query(Elite, Fighter, Health); brains = g.world.query(Brain); news = g.events.reader();
    pullUntil = 0; puller = 0; kept.fill(0); led.fill(-1); mate.fill(0); act.fill(0);
  },
  step(g, dt) {
    const r = news!, ev = g.events;
    while (r.next()) {
      const e = ev.a[r.i]!, type = ev.type[r.i];
      if ((type !== Ev.Hit && type !== Ev.Death) || e < 0 || !g.world.has(e, Elite)) continue;
      if (type === Ev.Death) finished(g, e); else if (hasTrait(g, e, Trait.plates) && !g.world.has(e, Corpse)) struck(g, e, ev.c[r.i]!);
    }
    if (g.tick % 6 === 0) for (let i = 0; i < brains.count; i++) {
      const o = brains.ids[i]!;
      if (kept[o] === 0 || g.time < kept[o]!) continue;
      kept[o] = 0;
      Health.armor[o] = Brain.state[o] === S.Stuck ? TOLLMAN.stuckArmor : ENEMIES[Brain.kind[o]!]!.armor;
    }
    pull(g);
    const calm = g.level.state === 'naming' || g.level.state === 'ended' || g.home.inside || g.ps.dead;
    for (let i = all.count - 1; i >= 0; i--) {
      const e = all.ids[i]!;
      if (g.world.has(e, Corpse)) continue;
      const a = Elite.trait[e]!, b = Elite.trait2[e]!;
      if (a === Trait.plates || b === Trait.plates) plates(g, e);
      if (calm || !g.world.has(e, Brain)) continue;
      const awake = Brain.state[e]! >= S.Alert && Brain.state[e] !== S.Return && Brain.state[e] !== S.Calm;
      if (told[e] === 0 && (awake || (g.tick % 10 === 0 && near(g, e)))) {
        told[e] = 1; Elite.at[e] = g.time;
        const k = ev.emit(Ev.Remembered, e, b, a, Transform.x[e], 0, Transform.z[e]);
        ev.v[k] = Model.scale[e]!;
      }
      if (!awake || Brain.state[e] === S.Rise || Brain.state[e] === S.Alert || Brain.state[e] === S.Seated) continue;
      run(g, e, a, dt);
      if (b !== 0) run(g, e, b, dt);
    }
  },
};
function near(g: Game, e: number) {
  const x = Transform.x[e]!, z = Transform.z[e]!;
  return (x - her.x) ** 2 + (z - her.z) ** 2 < REMEMBERED.told * REMEMBERED.told && g.nav.sight(x, z, her.x, her.z);
}

/** Which leader stands in which pack, for the level: an index into `leadersFor`, by pack, and where the third hall's one is. */
export const packOf = (l: readonly Leader[], packs: readonly PackSpec[]) => { const out = new Int16Array(packs.length).fill(-1); l.forEach((q, i) => { if (q.pack >= 0) out[q.pack] = i; }); return out; };
