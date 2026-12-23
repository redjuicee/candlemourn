/**
 * Somebody who has not said what they came to say (five pennyweights on the scale: WEIGHT.caller in data/nights.ts). One of the well-remembered never loses
 * sight of her, whichever hall she goes to. Finished once, they come back once, out of the wax, in another part of the place and harder to be rid of, and
 * only then is their name read out and paid. Behind the last door nobody follows her.
 */
import type { EventReader } from '../../core/events.ts';
import { Ev } from '../../core/events.ts';
import { Corpse, Elite, Fighter, Model, Transform } from '../components.ts';
import { WEIGHT } from '../data/nights.ts';
import { spawnEnemy, wake } from '../enemies/index.ts';
import { Mind } from '../enemies/mind.ts';
import type { Game, System } from '../game.ts';
import { roleOf, type Place } from '../ids.ts';
import { crown, stronger } from './elites.ts';

const C = WEIGHT.caller;
/** lives: 2 not met or still there for the first time, 1 finished once and on the way back, 0 nothing more to come. */
export const caller = { who: 0, /** The body that will not stay one, so that whoever hears of it late knows too. */ fell: 0, lives: 0, at: 0, place: 'stair' as Place, model: 0, level: 1, trait: 0, trait2: 0, name: -1, bit: -1 };
let news: EventReader | null = null, forming = 0;
const spot = new Float32Array(2), flow = new Float32Array(2);

/** This is the one. `bit`: see Leader. */
export function walksAfter(g: Game, e: number, bit: number) {
  Mind.follows[e] = 1;
  caller.who = g.world.ref(e); caller.lives = 2; caller.bit = bit;
}
/** Whether this one, finished now, is seen again: then nothing is read out yet. */
export const comesBack = (g: Game, e: number) => g.world.deref(caller.fell) === e || caller.lives === 2 && g.world.deref(caller.who) === e && roleOf(g.level.place) !== 'way' && roleOf(g.level.place) !== 'keep';

export const callerSystem: System = {
  name: 'caller',
  init(g) { news = g.events.reader(); caller.who = caller.fell = caller.lives = forming = 0; caller.bit = -1; },
  step(g, dt) {
    const r = news!, ev = g.events;
    while (r.next()) {
      const e = ev.a[r.i]!;
      if (ev.type[r.i] !== Ev.Death || caller.lives !== 2 || e < 0 || g.world.deref(caller.who) !== e) continue;
      if (!comesBack(g, e)) { caller.lives = 0; continue; }
      caller.lives = 1; caller.at = g.time + C.after; caller.place = g.level.place; caller.fell = caller.who; caller.who = 0;
      caller.model = Model.id[e]!; caller.level = Math.max(1, Fighter.level[e]!); caller.trait = Elite.trait[e]!; caller.trait2 = Elite.trait2[e]!; caller.name = Elite.name[e]!;
      ev.emit(Ev.Caller, -1, -1, 0, ev.x[r.i], 0, ev.z[r.i]);
    }
    const e = g.world.deref(caller.who);
    if (e >= 0 && g.level.bossPhase > 0) Mind.follows[e] = 0;
    if (forming > 0 && e >= 0 && !g.world.has(e, Corpse)) { forming = Math.max(0, forming - dt / C.form); Model.dissolve[e] = forming; }
    if (caller.lives === 1 && g.tick % 15 === 0) again(g);
  },
};

function again(g: Game) {
  const role = roleOf(g.level.place), p = g.player;
  if (g.level.state !== 'playing' || g.home.inside || g.home.passing > 0 || g.ps.dead || g.level.place === caller.place || role === 'start' || role === 'keep' || role === 'house') return;
  // On the last stair there is no more time for it.
  if (g.time < caller.at - (role === 'way' ? C.after : 0)) return;
  const x = Transform.x[p]!, z = Transform.z[p]!, turn = g.rng.range(0, Math.PI * 2);
  for (let i = 0; i < 12; i++) {
    const a = turn + i * 2.399, d = C.near + (C.far - C.near) * (i / 12);
    if (!g.nav.nearestFree(x + Math.sin(a) * d, z + Math.cos(a) * d, 0.7, spot)) continue;
    const w = g.nav.flow(spot[0]!, spot[1]!, flow), far = Math.hypot(spot[0]! - x, spot[1]! - z);
    if (w < 0 || w > C.far * 1.6 || far < C.near * 0.8) continue;
    const e = spawnEnemy(g, caller.model, spot[0]!, spot[1]!, Math.atan2(x - spot[0]!, z - spot[1]!), -1, 'idle', Math.max(caller.level, 1 + g.level.lampsLit));
    if (e < 0) return;
    crown(g, e, caller.trait, caller.trait2, caller.name, caller.bit); stronger(e, C.hp, C.damage, C.scale);
    caller.lives = 0; caller.who = g.world.ref(e); Mind.follows[e] = 1; Mind.again[e] = 1;
    forming = 1; Model.dissolve[e] = 1; wake(g, e, C.form * 0.5);
    g.events.emit(Ev.Caller, e, -1, 1, spot[0], 0, spot[1]);
    return;
  }
}
