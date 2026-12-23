import type { EventReader } from '../../core/events.ts';
import { Ev } from '../../core/events.ts';
import { Rng } from '../../core/math.ts';
import type { PackSpec, PointSpec, SpawnSpec } from '../../world/types.ts';
import { play } from '../anim.ts';
import { Brain, Corpse, Elite, Fighter, Health, Model, Motion, Status, Transform } from '../components.ts';
import { CONDITIONS_DO, ENEMIES } from '../data/enemies.ts';
import { isSmall, Mind, S } from '../enemies/mind.ts';
import { ON_SCALE, WEIGHT } from '../data/nights.ts';
import { bigOne, isBig, lampShare, lampsMend, onScale, packSize, throwingOne, under } from '../foes.ts';
import type { Game, System } from '../game.ts';
import { AreaId, Clip, MODEL_FILES, ModelId, Rarity, Side, SkillId, roleOf, type Place } from '../ids.ts';
import { fighters } from '../spatial.ts';
import { isHers } from './farthing.ts';
import { count, NAMED_IDS } from '../register.ts';
import { drain } from '../water.ts';
import { walksAfter } from './caller.ts';
import { crown, lastOf, leadersFor, packOf, type Leader } from './elites.ts';
import { onLevelFloor } from './movement.ts';
import { dealFinished, related, type FinishedKind } from '../text.ts';

/** What the level needs from the people who own the dead and the loot. */
export interface LevelHooks {
  spawnEnemy(g: Game, model: number, x: number, z: number, rot: number, pack: number, pose: SpawnSpec['pose'], level: number, clip?: string, pace?: number): number;
  /** Whoever keeps the candle of tonight's place. */
  spawnBoss(g: Game, x: number, z: number): number;
  dropLoot(g: Game, x: number, z: number, level: number, minRarity: number): number;
  /** Tells a pack that the player is there, `delay` seconds from now. Without it a room only wakes by itself. */
  wakePack?(g: Game, pack: number, x: number, z: number, delay: number): void;
}

export const LEVEL = {
  /** Seconds beside a lamp until it burns, how near that is, and how fast half-lit forgets. */
  light: 1.2, lampNear: 2.3, fade: 0.8,
  /** Everybody holds still this long after a lamp catches, then turns round. */
  hush: 1.1,
  /** Packs come in when the player is this near, and at most this many bodies a step. */
  near: 31, perStep: 4,
  /** Late comers never appear closer than this in the room the player is in. */
  unseen: 17,
  chestNear: 1.7, chrismNear: 1.8,
  /** How far into the last room the player is when the door shuts. */
  seal: 3.4,
  /** After this many finished without a name (least and most) the next one has one, and never two within the pause. About 35 in a run. */
  named0: 4, named1: 9, namePause: 3,
  /** Seconds a rising pack takes to come up out of the wax. */
  form: 0.7,
  respawnShield: 2.5,
  /** Seconds between going out for the last time and morning. */
  morning: 2.4,
  /** Stand a while: within `near` of a lamp that burns, with nobody awake within `peace`, she mends this share of her health a second, from `after` seconds since the last blow. */
  rest: { near: 3.2, peace: 9, share: 0.09, after: 2 },
} as const;
/** Bodies that may be waiting to get up once more. */
const AGAIN = 160;
const KIND: readonly (FinishedKind | null)[] = MODEL_FILES.map((_, id) => { switch (id) { case ModelId.TallowedA: case ModelId.TallowedB: return 'tallowed'; case ModelId.Wickhound: return 'hound'; case ModelId.Chandler: return 'chandler'; case ModelId.Tollman: return 'tollman'; case ModelId.Drowned: return 'drowned'; case ModelId.Eelwife: return 'eelwife'; case ModelId.Lockman: return 'lockman'; case ModelId.Gleaner: return 'gleaner'; case ModelId.Crowman: return 'crowman'; case ModelId.Mower: return 'mower'; case ModelId.Monitor: return 'monitor'; case ModelId.Slate: return 'slate'; case ModelId.FerryDog: return 'ferry_dog'; case ModelId.Neighbour: return 'neighbour'; case ModelId.Lamplighter: return 'lamplighter'; case ModelId.Coalman: return 'coalman'; case ModelId.Goose: return 'goose'; default: return null; } });
/** Whose name is read out. Once Farthing has gone home with her, whoever fetches things at the School is some other dog, and nobody knows its name. */
const kindOf = (g: Game, model: number): FinishedKind | null => (model === ModelId.FerryDog && isHers(g.home.candles) ? null : KIND[model] ?? null);

export function createLevelSystem(hooks: LevelHooks): System {
  let events: EventReader, packs: PackSpec[] = [], decks: Record<FinishedKind, number[]>;
  /** Per pack: how many of its spawns have been looked at, and how many of them it gets. -1 until it is called in. */
  let cursor = new Int16Array(0), quota = new Int16Array(0);
  /** Lamp whose hush is running out per lamp, as the time to wake its room; 0 when there is none. */
  const wakeAt = new Float64Array(3);
  const deck: Record<FinishedKind, number> = { tallowed: 0, hound: 0, chandler: 0, tollman: 0, drowned: 0, eelwife: 0, lockman: 0, gleaner: 0, crowman: 0, mower: 0, monitor: 0, slate: 0, ferry_dog: 0, neighbour: 0, lamplighter: 0, coalman: 0, goose: 0 };
  const forming = new Int32Array(96); let formed = 0;
  let placeIn: Place = 'stair', placeFor = 0, namedAt = 0, unnamed = 0, nextName = 0, wantRespawn = false, chrismTaken = false, sealed = false, lastLamp = -1, mended = 0;
  let peaceful = false;
  /** The well-remembered: who they are, which of them leads which pack, and which packs have a big one of their own already. */
  let leaders: Leader[] = [], leads = new Int16Array(0), hasBig = new Uint8Array(0), models: number[] = [];
  /** By pack: who comes on top of them because of the scale (WEIGHT.more), or 0. */
  let onTop = new Uint8Array(0);
  /** Those who will get up once more: where, who, how strong they were, when, and the body that lies there until then. */
  const up = { n: 0, x: new Float32Array(AGAIN), z: new Float32Array(AGAIN), rot: new Float32Array(AGAIN), model: new Uint8Array(AGAIN), level: new Uint8Array(AGAIN), pack: new Int32Array(AGAIN), at: new Float64Array(AGAIN), body: new Int32Array(AGAIN) };
  let morningAt = 0;
  const out = new Float32Array(2);

  return {
    name: 'level',
    init(g) {
      const d = g.dungeon;
      events = g.events.reader();
      packs = d.packs ?? [];
      cursor = new Int16Array(packs.length).fill(-1); quota = new Int16Array(packs.length);
      leaders = leadersFor(g); leads = packOf(leaders, packs); up.n = 0; morningAt = 0;
      models = d.spawns.map((s) => s.model);
      hasBig = Uint8Array.from(packs, (k) => (d.spawns.slice(k.first, k.first + k.count).some((s) => isBig(s.model)) ? 1 : 0));
      onTop = new Uint8Array(packs.length); if (onScale(g, ON_SCALE.more)) oneMore(g);
      // A sitting goes on with a full lantern.
      if (g.run.depth > 0) g.ps.flame = g.ps.flameMax;
      const rng = new Rng(d.seed ^ 0x5a110);
      decks = dealFinished(() => rng.next());
      // The river took people from the village like everybody else: when its own are all named, theirs are.
      if (d.area === AreaId.Weir) decks.drowned.push(...decks.tallowed);
      // And everybody in it has been out for the harvest.
      if (d.area === AreaId.Field) decks.gleaner.push(...decks.tallowed);
      // Half the village had sat in those rows.
      if (d.area === AreaId.School) decks.slate.push(...decks.tallowed);
      // The lane went up from the village.
      if (d.area === AreaId.Snow) decks.neighbour.push(...decks.tallowed);
      for (const k in deck) deck[k as FinishedKind] = 0;
      wakeAt.fill(0); formed = 0; placeIn = d.start.place; placeFor = 0; namedAt = -10; unnamed = 0; nextName = 0; wantRespawn = false; chrismTaken = false; sealed = false; lastLamp = -1; mended = 0;
      g.commands.respawn = () => { wantRespawn = true; };
      for (let i = 0; i < d.gates.length; i++) if (d.gates[i]!.lamps <= 0) { g.level.gatesOpen[i] = 1; g.nav.setGate(i, true); }
    },
    step(g, dt) {
      const { level, ps } = g, p = g.player;
      listen(g);
      form(g, dt); standUp(g); drain(g, dt);
      if (p < 0) return;
      if (wantRespawn) { wantRespawn = false; if (ps.dead && !g.run.over) respawn(g); }
      // He fell while she was out. It is over, and she is needed: she gets up where she lies.
      if (ps.dead && !(g.run.over && level.state === 'ended') && fallen(g)) { if (g.run.over) forgive(g); rise(g, Transform.x[p]!, Transform.z[p]!); }
      if (g.run.over && level.state === 'dead' && g.time >= morningAt) morning(g);
      if (level.state === 'playing' || level.state === 'dead') level.state = ps.dead ? 'dead' : 'playing';
      // Time stands still for the abbey while she sits by the fire. Whatever was about to come waits until she is back.
      if (g.home.inside) { placeFor = 0; return; }
      if (level.state === 'playing') level.seconds += dt;
      const x = Transform.x[p]!, z = Transform.z[p]!;
      where(g, x, z, dt);
      for (let i = 0; i < 3; i++) if (wakeAt[i]! > 0 && g.time >= wakeAt[i]!) { wakeAt[i] = 0; turnRound(g, i, x, z); }
      if (g.tick % 8 === 0) call(g, x, z);
      bring(g);
      if (ps.dead || level.state !== 'playing') { if (sealed && level.state === 'ended') unseal(g); return; }
      lamps(g, x, z, dt);
      rest(g, x, z, dt);
      chests(g, x, z);
      last(g, x, z);
    },
  };

  /** Kills, and the names that go with some of them. */
  function listen(g: Game) {
    const { type, c, a } = g.events, { level } = g;
    while (events.next()) {
      const i = events.i;
      if (type[i] === Ev.PlayerDead) wentOut(g);
      if (type[i] !== Ev.Death || a[i] === g.player) continue;
      if (under(g, 'again')) later(g, a[i]!);
      const known = g.world.has(a[i]!, Elite) ? Elite.name[a[i]!]! : -1;
      const kind = KIND[c[i]!];
      if (!kind) continue;
      level.kills++; unnamed++;
      // Somebody at home has asked for this one by name (systems/asked.ts), and it is said there.
      if (known < -1) continue;
      // Somebody who is remembered twice over has a name of their own, and it is always said, once both halves are gone.
      if (known >= 0) { if (lastOf(g, a[i]!) && !level.finished.includes(known)) { level.finished.push(known); count(g, NAMED_IDS[known]!); namedAt = g.time; unnamed = 0; } continue; }
      if (kindOf(g, c[i]!) === null) continue;
      // The first one always, so that the player learns what the lines are; a big one always, because he is somebody.
      if (level.finished.length > 0 && !isBig(c[i]!) && (g.time - namedAt < LEVEL.namePause || unnamed < nextName)) continue;
      const pile = decks[kind], at = deck[kind];
      if (at >= pile.length) continue;
      // Family and friends turn up in the same night, but not one straight after the other.
      if (level.finished.length > 0) for (let k = at; k < pile.length; k++) if (!related(level.finished[level.finished.length - 1]!, pile[k]!)) { const q = pile[k]!; pile[k] = pile[at]!; pile[at] = q; break; }
      const next = pile[at]!;
      deck[kind]++;
      namedAt = g.time; unnamed = 0; nextName = g.rng.int(LEVEL.named0, LEVEL.named1 + 1);
      level.finished.push(next); count(g, NAMED_IDS[next]!);
    }
  }

  function where(g: Game, x: number, z: number, dt: number) {
    const d = g.dungeon, r = d.roomOf[Math.floor(z) * d.w + Math.floor(x)] ?? 0;
    if (r === 0) return;
    const at = d.rooms[r - 1]!.place;
    if (at === g.level.place) { placeFor = 0; return; }
    // A step over a sill and back is not an arrival.
    placeFor = at === placeIn ? placeFor + dt : 0;
    placeIn = at;
    if (placeFor >= 0.25) { g.level.place = at; placeFor = 0; }
  }

  // ------------------------------------------------------------ the dead come in

  /** Decides which packs are near enough. Nothing is made here. */
  function call(g: Game, x: number, z: number) {
    const lit = g.level.lampsLit, d = g.dungeon, here = d.roomOf[Math.floor(z) * d.w + Math.floor(x)]! - 1;
    for (let i = 0; i < packs.length; i++) {
      const k = packs[i]!;
      if (cursor[i]! >= 0 || k.wave >= 0 || lit < k.minLamps) continue;
      const dx = k.x - x, dz = k.z - z, d2 = dx * dx + dz * dz;
      if (d2 > LEVEL.near * LEVEL.near) continue;
      if (k.minLamps > 0 && k.room === here && d2 < LEVEL.unseen * LEVEL.unseen) continue;
      cursor[i] = 0;
      quota[i] = k.fixed ? k.count : Math.ceil(k.count * Math.min(1, 0.62 + 0.19 * lit));
      quota[i] = byThrees(g, k, packSize(g, quota[i]!)) + (onTop[i] ? 1 : 0);
    }
  }
  /** One more in each of the halls, with whoever are most there already: a big one, or somebody who throws. */
  function oneMore(g: Game) {
    const { rooms } = g.dungeon, rng = new Rng((g.dungeon.seed ^ Math.imul(g.home.night, 0x51ed270b)) >>> 0);
    for (const l of g.level.lamps) {
      let best = -1;
      for (let i = 0; i < packs.length; i++) if (packs[i]!.wave < 0 && rooms[packs[i]!.room]!.place === l.place && (best < 0 || packs[i]!.count > packs[best]!.count)) best = i;
      const big = rng.chance(WEIGHT.more.big);
      if (best >= 0) onTop[best] = big ? bigOne(g) : throwingOne(g);
    }
  }
  /** Makes a few of those that were called. */
  function bring(g: Game) {
    let left: number = LEVEL.perStep;
    const { spawns } = g.dungeon, lv = 1 + g.level.lampsLit;
    for (let i = 0; i < packs.length && left > 0; i++) {
      const k = packs[i]!;
      while (cursor[i]! >= 0 && cursor[i]! < quota[i]! && left > 0) {
        // More of them than there are places for: the rest stand beside those.
        const at = cursor[i]!, more = at >= k.count, s = spawns[k.first + at % k.count]!, who = leads[i]! >= 0 && leaders[leads[i]!]!.at === at ? leads[i]! : -1;
        cursor[i] = at + 1;
        if (onTop[i] && at === quota[i]! - 1) { left--; besides(g, onTop[i]!, s, k.id, lv); continue; }
        const model = who >= 0 ? s.model : tonight(g, s.model, i, at);
        if (model < 0) continue;
        left--;
        let x = s.x, z = s.z;
        if (more || model !== s.model) {
          const turn = g.rng.range(0, Math.PI * 2), by = more ? g.rng.range(0.9, 1.6) : 0;
          if (!g.nav.nearestFree(x + Math.sin(turn) * by, z + Math.cos(turn) * by, ENEMIES[model]!.radius + 0.05, out) || !g.nav.lineClear(s.x, s.z, out[0]!, out[1]!, 0.2)) continue;
          x = out[0]!; z = out[1]!;
        }
        const e = hooks.spawnEnemy(g, model, x, z, s.rot, k.id, s.pose, k.wave >= 0 ? Math.max(1, lv - 1) : lv, model === s.model ? s.clip : undefined, s.pace);
        if (e >= 0 && who >= 0) lead(g, e, who);
        if (e >= 0 && k.wave >= 0 && formed < forming.length) { Model.dissolve[e] = 1; forming[formed++] = g.world.ref(e); }
      }
    }
  }
  /** Whoever comes on top of a pack stands a step or two beside the last of them. */
  function besides(g: Game, model: number, s: SpawnSpec, pack: number, level: number) {
    const turn = g.rng.range(0, Math.PI * 2);
    for (let i = 0; i < 8; i++) {
      const a = turn + i * 2.399, by = 1.3 + i * 0.2;
      if (!g.nav.nearestFree(s.x + Math.sin(a) * by, s.z + Math.cos(a) * by, ENEMIES[model]!.radius + 0.05, out) || !g.nav.lineClear(s.x, s.z, out[0]!, out[1]!, 0.2)) continue;
      hooks.spawnEnemy(g, model, out[0]!, out[1]!, s.rot, pack, 'idle', level, model === ModelId.Slate ? 'ink' : undefined);
      return;
    }
  }
  /** Up the lane nobody goes home alone: when the first `n` of a pack would leave a row of Neighbours short, the others of it come too. */
  function byThrees(g: Game, k: PackSpec, n: number): number {
    if (g.dungeon.area !== AreaId.Snow || n >= k.count) return n;
    let of = 0;
    for (let i = 0; i < k.count; i++) { if (i >= n && of % 3 === 0) return i; if (g.dungeon.spawns[k.first + i]!.model === ModelId.Neighbour) of++; }
    return k.count;
  }
  /** Who comes tonight in the place of `model`: the notice may turn one into another, or into nobody (-1). */
  function tonight(g: Game, model: number, pack: number, at: number): number {
    const D = CONDITIONS_DO.dogs, small = isSmall(model), n = packs[pack]!.count;
    if (small && n > 1 && under(g, 'dogs')) { const r = g.rng.next(); return r < D.turned ? (g.dungeon.area === AreaId.Snow ? ModelId.Goose : ModelId.Wickhound) : r < D.turned + D.gone ? -1 : model; }
    // The one in front of the pack, or the next when somebody else leads it.
    if (n >= CONDITIONS_DO.outing.from && hasBig[pack] === 0 && at === (leads[pack]! >= 0 && leaders[leads[pack]!]!.at === 0 ? 1 : 0) && under(g, 'outing')) return bigOne(g);
    return model;
  }
  /** Gives one of a pack its trait and its name. The names come from the far end of the night's pile, so nobody is read out twice. */
  function lead(g: Game, e: number, i: number) {
    const l = leaders[i]!, kind = kindOf(g, Model.id[e]!), pile = kind ? decks[kind] : null, name = pile && pile.length > deck[kind!] ? pile.pop()! : -1;
    crown(g, e, l.trait, l.trait2, name, l.bit);
    if (l.calls) walksAfter(g, e, l.bit);
  }
  /** Second Helpings: this one will get up again where it fell. Not one that has done so already, nor what Osmer called. */
  function later(g: Game, e: number) {
    // Her blows land before the dead have their turn, which takes the Brain out of a body: only Mind still knows.
    if (up.n >= AGAIN || !g.world.has(e, Fighter) || Fighter.side[e] !== Side.Dead || Mind.again[e] || Mind.from[e]! < 0) return;
    const i = up.n++;
    up.x[i] = Transform.x[e]!; up.z[i] = Transform.z[e]!; up.rot[i] = Transform.rot[e]!; up.model[i] = Model.id[e]!; up.level[i] = Math.max(1, Fighter.level[e]!); up.pack[i] = Mind.from[e]!;
    up.at[i] = g.time + CONDITIONS_DO.again.after; up.body[i] = g.world.ref(e);
  }
  function standUp(g: Game) {
    const A = CONDITIONS_DO.again;
    let left: number = LEVEL.perStep;
    for (let i = up.n - 1; i >= 0 && left > 0; i--) {
      if (g.time < up.at[i]!) continue;
      const body = g.world.deref(up.body[i]!), n = --up.n, model = up.model[i]!, x = body >= 0 ? Transform.x[body]! : up.x[i]!, z = body >= 0 ? Transform.z[body]! : up.z[i]!;
      const e = g.level.state === 'playing' || g.level.state === 'dead' ? hooks.spawnEnemy(g, model, x, z, up.rot[i]!, up.pack[i]!, 'lying', up.level[i]!) : -1;
      up.x[i] = up.x[n]!; up.z[i] = up.z[n]!; up.rot[i] = up.rot[n]!; up.model[i] = up.model[n]!; up.level[i] = up.level[n]!; up.pack[i] = up.pack[n]!; up.at[i] = up.at[n]!; up.body[i] = up.body[n]!;
      if (e < 0) continue;
      left--;
      if (body >= 0) g.world.kill(body);
      Mind.again[e] = 1; Mind.wakeAt[e] = g.time + 0.05;
      Health.hp[e] = Health.max[e] = Health.max[e]! * A.hp; Fighter.power[e] = Fighter.power[e]! * A.damage;
    }
  }
  /** Those called by a lamp come up out of the wax on the floor instead of being there at once. */
  function form(g: Game, dt: number) {
    for (let i = formed - 1; i >= 0; i--) {
      const e = g.world.deref(forming[i]!);
      const done = e < 0 || g.world.has(e, Corpse) || (Model.dissolve[e] = Math.max(0, Model.dissolve[e]! - dt / LEVEL.form)) === 0;
      if (done) forming[i] = forming[--formed]!;
    }
  }

  // ------------------------------------------------------------ lamps, chests, the last door

  function lamps(g: Game, x: number, z: number, dt: number) {
    const { level } = g;
    for (let i = 0; i < level.lamps.length; i++) {
      const l = level.lamps[i]!;
      if (l.lit) continue;
      const dx = l.x - x, dz = l.z - z;
      if (dx * dx + dz * dz > LEVEL.lampNear * LEVEL.lampNear) { l.progress = Math.max(0, l.progress - dt * LEVEL.fade); continue; }
      l.progress += dt / LEVEL.light;
      if (l.progress >= 1) light(g, i);
    }
  }
  function light(g: Game, i: number) {
    const { level, ps, dungeon: d } = g, l = level.lamps[i]!;
    l.progress = 1; l.lit = true; lastLamp = i; level.lampsLit++;
    g.events.emit(Ev.BrazierLit, g.player, -1, i, l.x, 0, l.z);
    // It likes company: whoever lit it goes on whole, with a full lantern and a full flask.
    ps.flame = ps.flameMax; ps.chrism = Math.max(ps.chrism, ps.chrismMax);
    mend(g, Health.max[g.player]! * lampShare(g));
    const b = d.gateBraziers?.[level.lampsLit - 1];
    if (b) g.events.emit(Ev.BrazierLit, g.player, -1, 7 + level.lampsLit, b.x, 0, b.z);
    for (let k = 0; k < d.gates.length; k++) if (d.gates[k]!.lamps > 0 && level.lampsLit >= d.gates[k]!.lamps && !level.gatesOpen[k]) setGate(g, k, true);
    // The later the lamp, the more of them: about half, three quarters, all.
    for (let k = 0; k < packs.length; k++) if (packs[k]!.wave === i && cursor[k]! < 0) { cursor[k] = 0; quota[k] = byThrees(g, packs[k]!, packSize(g, Math.ceil(packs[k]!.count * Math.min(1, 0.32 + 0.23 * level.lampsLit)))); if (level.lampsLit === level.lamps.length) thirdHall(k); }
    wakeAt[i] = g.time + LEVEL.hush;
  }
  /** The last of the halls: whoever is remembered best gets up with the others, one of the small ones near the front. */
  function thirdHall(pack: number) {
    const i = leaders.findIndex((l) => l.pack < 0), k = packs[pack]!; // alloc-ok: once a night
    if (i < 0) return;
    for (let n = 0; n < k.count; n++) { const m = models[k.first + n]!; if (isSmall(m)) { leaders[i]!.at = n; leads[pack] = i; return; } }
    leaders[i]!.at = 0; leads[pack] = i;
  }
  /** Gives back up to `n` health and says how much it was. */
  function mend(g: Game, n: number) {
    const e = g.player, got = Math.min(n, Health.max[e]! - Health.hp[e]!);
    if (got <= 0) return;
    Health.hp[e] = Health.hp[e]! + got;
    if (got >= 1) g.events.emit(Ev.Heal, e, -1, 0, Transform.x[e], 1.1, Transform.z[e], got);
  }
  /** Beside a burning lamp in a quiet room wounds close by themselves. It is announced once, when she is whole. */
  function rest(g: Game, x: number, z: number, dt: number) {
    const e = g.player, max = Health.max[e]! * lampShare(g), hp = Health.hp[e]!, R = LEVEL.rest;
    if (!lampsMend(g)) return;
    if (hp >= max || g.time - Health.hurtAt[e]! < R.after || !beside(g, x, z)) { mended = 0; return; }
    if (g.tick % 6 === 0) peaceful = !awake(g, x, z);
    if (!peaceful) return;
    const got = Math.min(max - hp, max * R.share * dt);
    Health.hp[e] = hp + got; mended += got;
    if (hp + got >= max - 0.01) { Health.hp[e] = max; if (mended >= 1) g.events.emit(Ev.Heal, e, -1, 0, x, 1.1, z, mended); mended = 0; }
  }
  function beside(g: Game, x: number, z: number): boolean {
    const l = g.level.lamps, r = LEVEL.rest.near;
    for (let i = 0; i < l.length; i++) if (l[i]!.lit && (l[i]!.x - x) ** 2 + (l[i]!.z - z) ** 2 < r * r) return true;
    return false;
  }
  function awake(g: Game, x: number, z: number): boolean {
    const n = fighters.near(x, z, LEVEL.rest.peace);
    for (let i = 0; i < n; i++) { const e = fighters.found[i]!; if (Fighter.side[e] === Side.Dead && g.world.has(e, Brain) && Brain.kind[e] !== ModelId.FerryDog && Brain.state[e]! >= S.Alert && Brain.state[e] !== S.Return) return true; }
    return false;
  }
  /** The hush is over: the whole hall, and those who got up, turn to the lamp. */
  function turnRound(g: Game, lamp: number, x: number, z: number) {
    if (!hooks.wakePack) return;
    const { rooms } = g.dungeon, place = g.level.lamps[lamp]!.place;
    for (let k = 0; k < packs.length; k++) if (cursor[k]! >= 0 && rooms[packs[k]!.room]!.place === place) hooks.wakePack(g, packs[k]!.id, x, z, 0);
  }

  function chests(g: Game, x: number, z: number) {
    const { chests: all, chrism } = g.dungeon, { level, ps } = g;
    for (let i = 0; i < all.length; i++) {
      if (level.chestsOpen[i]) continue;
      const c = all[i]!, dx = c.x - x, dz = c.z - z;
      if (dx * dx + dz * dz > LEVEL.chestNear * LEVEL.chestNear) continue;
      level.chestsOpen[i] = 1;
      g.events.emit(Ev.ChestOpen, g.player, -1, i, c.x, 0.4, c.z);
      const fx = Math.sin(c.rot), fz = Math.cos(c.rot), lv = 1 + level.lampsLit;
      loot(g, c, fx * 1.1 - fz * 0.45, fz * 1.1 + fx * 0.45, lv, Rarity.Kept);
      loot(g, c, fx * 1.1 + fz * 0.45, fz * 1.1 - fx * 0.45, lv, Rarity.Plain);
    }
    if (!chrismTaken) {
      const dx = chrism.x - x, dz = chrism.z - z;
      if (dx * dx + dz * dz < LEVEL.chrismNear * LEVEL.chrismNear) {
        chrismTaken = true;
        ps.chrism = Math.max(ps.chrismMax, ps.chrism + 1);
        const e = g.player, heal = Health.max[e]! - Health.hp[e]!;
        Health.hp[e] = Health.max[e]!;
        g.events.emit(Ev.Heal, e, -1, SkillId.Chrism, x, 1, z, heal);
      }
    }
  }
  function loot(g: Game, c: PointSpec, dx: number, dz: number, lv: number, min: number) { g.nav.nearestFree(c.x + dx, c.z + dz, 0.3, out); hooks.dropLoot(g, out[0]!, out[1]!, lv, min); }

  /** Whoever keeps the candle is there from the moment the last stair is in sight, and the door shuts once the player is well inside. */
  function last(g: Game, x: number, z: number) {
    const { level, dungeon: d } = g;
    if (level.boss === 0 && (roleOf(level.place) === 'way' || roleOf(level.place) === 'keep')) { const e = hooks.spawnBoss(g, d.boss.x, d.boss.z); if (e >= 0) level.boss = g.world.ref(e); }
    // Out again without having gone through it (Keep My Place, with the candle on the outside): it opens, or she could never come back in.
    if (sealed && roleOf(level.place) !== 'keep') unseal(g);
    if (sealed || roleOf(level.place) !== 'keep' || g.world.deref(level.boss) < 0) return;
    for (let i = 0; i < d.gates.length; i++) {
      const q = d.gates[i]!;
      if (q.lamps !== -1 || (q.x - x) ** 2 + (q.z - z) ** 2 < LEVEL.seal * LEVEL.seal) continue;
      setGate(g, i, false); sealed = true;
    }
  }
  function unseal(g: Game) {
    sealed = false;
    for (let i = 0; i < g.dungeon.gates.length; i++) if (g.dungeon.gates[i]!.lamps === -1) setGate(g, i, true);
  }
  function setGate(g: Game, i: number, open: boolean) {
    const q = g.dungeon.gates[i]!;
    g.level.gatesOpen[i] = open ? 1 : 0;
    g.nav.setGate(i, open);
    g.events.emit(open ? Ev.GateOpen : Ev.GateClose, -1, -1, i, q.x, 0, q.z);
  }

  /** Osmer has come to his end, even if his own system has not said so yet. */
  function fallen(g: Game): boolean {
    if (g.level.state === 'naming' || (g.level.state === 'ended' && !g.run.over)) return true;
    const b = g.world.deref(g.level.boss);
    return b >= 0 && g.level.bossPhase >= 3 && Health.invuln[b] === Infinity;
  }
  /** She has gone out. In a sitting that costs a stub of candle, and with the last one it is morning; so it is on a notice that allows it once. */
  function wentOut(g: Game) {
    const { run, home } = g;
    if (run.over || fallen(g)) return;
    if (run.depth > 0) {
      run.stubs = Math.max(0, run.stubs - 1); home.saveVersion++; home.saveAtOnce++;
      g.events.emit(Ev.Stub, g.player, -1, run.stubs);
      if (run.stubs > 0) return;
      home.longest = Math.max(home.longest, run.depth);
    } else if (!under(g, 'onceOnly')) return;
    // Written down at once: closing the page now does not make it night again.
    run.over = true; morningAt = g.time + LEVEL.morning; home.saveVersion++; home.saveAtOnce++;
  }
  /** It is over. What still burns round him must not put his candle out behind her back. */
  function morning(g: Game) {
    g.level.state = 'ended';
    const b = g.world.deref(g.level.boss);
    if (b >= 0) Health.invuln[b] = 1e9;
  }
  /** He came to his end in the same breath. Then it is not over: somebody has to put the candle out. */
  function forgive(g: Game) {
    g.run.over = false; g.home.saveVersion++; g.home.saveAtOnce++;
    if (g.run.depth > 0 && g.run.stubs < 1) { g.run.stubs = 1; g.events.emit(Ev.Stub, g.player, -1, 1); }
  }
  /** Back at the last lamp that was lit, or at the door. What was finished stays finished. */
  function respawn(g: Game) {
    const { level, player: e } = g;
    if (fallen(g)) { rise(g, Transform.x[e]!, Transform.z[e]!); return; }
    let x = g.dungeon.start.x, z = g.dungeon.start.z;
    if (lastLamp >= 0) {
      const l = level.lamps[lastLamp]!, rot = g.dungeon.lamps[lastLamp]!.rot;
      x = l.x + Math.sin(rot) * 1.7; z = l.z + Math.cos(rot) * 1.7;
    }
    level.state = 'playing';
    level.place = placeIn = lastLamp >= 0 ? level.lamps[lastLamp]!.place : g.dungeon.start.place; placeFor = 0;
    if (sealed) unseal(g);
    rise(g, x, z);
  }
  /** On her feet again near (x, z), whole. */
  function rise(g: Game, x: number, z: number) {
    const { ps, player: e } = g, over = fallen(g);
    if (g.nav.nearestFree(x, z, Motion.radius[e]! + 0.05, out)) { x = out[0]!; z = out[1]!; }
    Transform.x[e] = Transform.px[e] = x; Transform.z[e] = Transform.pz[e] = z; Transform.y[e] = Transform.py[e] = 0;
    onLevelFloor(e);
    Motion.vx[e] = Motion.vz[e] = Motion.kx[e] = Motion.kz[e] = 0; Motion.ghost[e] = 0;
    Status.burnUntil[e] = Status.slowUntil[e] = Status.stunUntil[e] = 0;
    // Once he has come to his end nothing hurts any more.
    Health.hp[e] = Health.max[e]!; Health.invuln[e] = over ? Infinity : g.time + LEVEL.respawnShield;
    ps.dead = false; ps.flame = ps.flameMax * 0.6; ps.chrism = Math.max(ps.chrism, ps.chrismMax);
    if (over && g.level.state === 'dead') g.level.state = 'playing';
    play(e, Clip.idle, 1, over ? 0.4 : 0, true, true);
    g.events.emit(Ev.PlayerRespawn, e, -1, lastLamp, x, 0, z);
  }
}
