/**
 * What the dead of the Weir do to her that lasts: the arms of the Drowned and the net of the Eelwife. The state is in game/held.ts.
 * The rules, in one place: at most three hold on, and never while there is a net about; no net is thrown while anybody holds on; each ends by
 * itself, however they come; her step undoes arms, two blows undo a net, and whoever holds or throws is stopped by a stagger, a stun or the end.
 */
import { Ev, type EventReader } from '../../core/events.ts';
import { Brain, Corpse, Health, Motion, Transform } from '../components.ts';
import { EELWIFE, HOLD } from '../data/weir.ts';
import type { Game } from '../game.ts';
import { held, hook, net, NetIs, netted, resetHeld } from '../held.ts';
import { placeOnBar } from '../data/skills.ts';
import { Bar, SkillId } from '../ids.ts';
import { waterAt } from '../water.ts';
import { ctx, her, Mind, S } from './mind.ts';

let news: EventReader | null = null;
export function resetWeir(g: Game) { news = g.events.reader(); resetHeld(); }

/** Whether a blow of this one has touched her just now. Two steps, because the mind that asks keeps its times in single precision and may be one behind. */
export const touchedHer = (e: number) => ctx.time - Mind.touched[e]! < 0.03;
const alive = (g: Game, e: number) => e >= 0 && g.world.has(e, Brain) && !g.world.has(e, Corpse);

/** Once a step, after the blows have landed and before anybody thinks. */
export function stepWeir(g: Game) {
  const r = news!, ev = g.events;
  while (r.next()) {
    const i = r.i;
    if (ev.type[i] !== Ev.Cast || ev.a[i] !== her.e) continue;
    const skill = ev.c[i]!;
    if (placeOnBar(skill) === Bar.Step) { if (held.count > 0) letGo(g); }
    else if (netted() && skill !== SkillId.Chrism) cut(g, ev.w[i]!);
  }
  if (ctx.playerDead || g.level.state === 'naming' || g.level.state === 'ended') { if (held.count > 0) letGo(g); if (net.state !== NetIs.Nowhere) over(g); hook.by = 0; return; }
  // He was knocked over with her on the hook, or worse.
  if (hook.by !== 0) { const e = g.world.deref(hook.by); if (!alive(g, e) || Brain.state[e] !== S.Attack) { hook.by = 0; Motion.kx[her.e] = 0; Motion.kz[her.e] = 0; } }
  holds(g);
  nets(g);
}

// ------------------------------------------------------------------------------------------- arms

/** Whether a hook may fetch her: nothing else has hold of her, or is on its way. */
export const mayHook = () => hook.by === 0 && held.count === 0 && net.state === NetIs.Nowhere;
/** Whether one more may put its arms round her now. */
export const mayHold = () => net.state === NetIs.Nowhere && hook.by === 0 && held.count < HOLD.most && (held.count > 0 ? ctx.time < held.since + HOLD.join : ctx.time >= held.peace);
/** Its arms have shut round her. False when they may not. */
export function hold(g: Game, e: number): boolean {
  if (!mayHold()) return false;
  if (held.count === 0) held.since = ctx.time;
  held.by[held.count] = g.world.ref(e); held.until[held.count] = ctx.time + HOLD.seconds; held.count++;
  const k = g.events.emit(Ev.Held, e, her.e, 1, her.x, 1, her.z, held.count);
  g.events.w[k] = HOLD.seconds;
  return true;
}
function holds(g: Game) {
  for (let i = held.count - 1; i >= 0; i--) {
    const e = g.world.deref(held.by[i]!);
    if (alive(g, e) && Brain.state[e] === S.Hold && ctx.time < held.until[i]! && (Transform.x[e]! - her.x) ** 2 + (Transform.z[e]! - her.z) ** 2 < HOLD.far * HOLD.far) continue;
    drop(g, i, e);
  }
}
function drop(g: Game, i: number, e: number) {
  const last = --held.count;
  held.by[i] = held.by[last]!; held.until[i] = held.until[last]!; held.by[last] = 0;
  if (last === 0) held.peace = ctx.time + HOLD.peace;
  g.events.emit(Ev.Held, e, her.e, 0, her.x, 1, her.z, last);
}
/** All of them at once. */
function letGo(g: Game) { while (held.count > 0) drop(g, held.count - 1, g.world.deref(held.by[held.count - 1]!)); }
export function holding(g: Game, e: number): boolean {
  const me = g.world.ref(e);
  for (let i = 0; i < held.count; i++) if (held.by[i] === me) return true;
  return false;
}

// ------------------------------------------------------------------------------------------- the net

export const mayThrow = () => net.state === NetIs.Nowhere && hook.by === 0 && held.count === 0 && ctx.time >= net.peace;
/** The line is on the floor: from now on there is a net about. */
export function showNet(g: Game, e: number, thrown: number, lands: number) {
  net.state = NetIs.Shown; net.by = g.world.ref(e); net.thrown = thrown; net.lands = lands; net.cuts = EELWIFE.blows; net.since = net.until = 0;
}
/** It leaves her hand, for (x, z). */
export function throwNet(g: Game, e: number, x: number, z: number) {
  const dx = Math.sin(Transform.rot[e]!), dz = Math.cos(Transform.rot[e]!);
  net.state = NetIs.Flying; net.fromX = Transform.x[e]! + dx * 0.6; net.fromZ = Transform.z[e]! + dz * 0.6; net.x = x; net.z = z;
  const k = g.events.emit(Ev.Net, e, her.e, 0, x, 0, z, 1.6);
  g.events.dx[k] = dx; g.events.dz[k] = dz; g.events.w[k] = net.lands - net.thrown;
}
export const herNet = (g: Game, e: number) => net.state !== NetIs.Nowhere && net.by === g.world.ref(e);

function nets(g: Game) {
  if (net.state === NetIs.Nowhere) return;
  const e = g.world.deref(net.by);
  if (net.state === NetIs.Shown) {
    // Knocked out of the throw: there is no net.
    if (!alive(g, e) || Brain.state[e] !== S.Attack || Mind.skill[e] !== SkillId.NetThrow) over(g);
  } else if (net.state === NetIs.Flying) {
    if (ctx.time < net.lands) return;
    // The strike has just landed (strikes.ts), and only what it touched is under the net. Whoever is in the middle of her step is not touched.
    if (e >= 0 && touchedHer(e) && held.count === 0) {
      net.state = NetIs.Over; net.since = ctx.time; net.until = ctx.time + EELWIFE.under; net.x = her.x; net.z = her.z;
      const k = g.events.emit(Ev.Net, e, her.e, 1, her.x, 0, her.z, 0);
      g.events.w[k] = EELWIFE.under;
    } else if (ctx.time > net.lands + 1 / 30) { g.events.emit(Ev.Net, e, her.e, 2, net.x, 0, net.z, 0); over(g); }
  } else {
    net.x = her.x; net.z = her.z;
    // Whatever she was about to do with her feet, she does not.
    Motion.vx[her.e] = 0; Motion.vz[her.e] = 0;
    if (ctx.time >= net.until || Health.invuln[her.e]! > ctx.time + 1) over(g);
  }
}
/** A blow of hers goes into the net; it gives when the last one lands, `lands` seconds from now. */
function cut(g: Game, lands: number) {
  if (net.cuts <= 0) return;
  net.cuts--;
  g.events.emit(Ev.Net, g.world.deref(net.by), her.e, 4, her.x, 1, her.z, net.cuts);
  if (net.cuts === 0) net.until = Math.min(net.until, ctx.time + Math.max(0, lands));
}
function over(g: Game) {
  if (net.state === NetIs.Over) g.events.emit(Ev.Net, g.world.deref(net.by), her.e, 5, her.x, 0, her.z, 0);
  net.state = NetIs.Nowhere; net.peace = ctx.time + EELWIFE.peace; net.by = 0;
  held.peace = Math.max(held.peace, ctx.time + 0.6);
}

/** Somebody comes up through the water, or through the boards. */
export function splash(g: Game, e: number, seconds: number) {
  const x = Transform.x[e]!, z = Transform.z[e]!, k = g.events.emit(Ev.Splash, e, -1, waterAt(g, x, z) > 0.15 ? 0 : 1, x, 0, z, 0.7);
  g.events.w[k] = seconds;
}
