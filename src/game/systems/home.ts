/**
 * The Late House (docs/HOME.md): the doors beside the lamps, going and coming, and the four people.
 * Runs straight after the player, so that a click on a person or a door can still be turned into a way to go.
 */
import { Ev, type EventReader } from '../../core/events.ts';
import { angleDelta, clamp, turn } from '../../core/math.ts';
import { DOOR, LECTERN } from '../../world/homespots.ts';
import type { HomeSpec, PointSpec } from '../../world/types.ts';
import { play } from '../anim.ts';
import { Anim, Brain, Doorway, Fighter, Folk, Health, Model, Motion, Status, Transform } from '../components.ts';
import { S } from '../enemies/mind.ts';
import { Button, steers, type Game, type System } from '../game.ts';
import { Clip, ModelId, NpcId, Side, UiSound } from '../ids.ts';
import { COMPANY } from '../data/company.ts';
import { PLAYER } from '../data/skills.ts';
import { dragged, P, resetPlayerState } from '../player/state.ts';
import { houseOpen } from '../almanack.ts';
import { lampShare, lampsMend } from '../foes.ts';
import { GIVES, Mend } from '../data/house.ts';
import { stands, unwrap } from '../mending.ts';
import { offersCompany } from '../along.ts';
import { fighters } from '../spatial.ts';
import { onLevelFloor } from './movement.ts';

export const HOME = {
  /** Seconds from the first step into a door to standing on the other side. */
  pass: 0.5,
  /** Nobody goes through while one of the dead is awake this near. */
  alone: 12,
  /** Where she goes to when a door is clicked, and how near and how far to the side she must be to step in: metres before the frame. */
  front: 0.72, near: 0.98, side: 0.62,
  /** Where she stands when she comes out of one. */
  out: 1.7,
  /** She is at somebody's side this near to where one stands, and has left when she is this far from them. */
  there: 0.45, left: 2.6,
  /** From how far people look at her, and how fast they turn, radians a second. */
  notice: 5.5, turn: 2.6,
  /** Seconds in which nothing hurts, once she is back in the abbey. */
  shield: 1.5,
  /** Seconds from coming in to seeing what is new. */
  look: 0.8,
  /** Seconds between two refusals of a door she keeps pushing at. */
  again: 1.4,
} as const;
/** Index of the house's own door among the doors, after the three of the abbey. */
export const HOUSE_DOOR = 3;
/** Doorway.index of the six coats: they are clicked like a door and walked up to like a person. */
export const COATS = 4;
/** Their number among the people she can be on her way to. */
const AT_COATS = 5, AT_BOARD = 6, AT_BOOK = 7, AT_TABLE = 8;
/** Doorway.index of the board with the notices, on the wall this side of the door. Clicked like a door, walked up to like a person. */
export const BOARD = 5;
/** Where it hangs, and where she stops to read. */
export const boardAt = (h: HomeSpec): PointSpec => ({ x: h.door.x - 1.15, z: h.door.z + 0.12, rot: h.door.rot, place: 'house' });
export const boardStand = (h: HomeSpec): PointSpec => ({ x: h.door.x - 0.45, z: h.door.z + 1.75, rot: Math.atan2(-0.7, -1.63), place: 'house' });
/** Doorway.index of the register, which lies open on a lectern under the window, a step from Ida's fire (world/home.ts). */
export const BOOK = 6;
export const bookAt = (h: HomeSpec): PointSpec => ({ x: h.door.x + LECTERN.x - DOOR.x, z: h.door.z + LECTERN.z - DOOR.z, rot: h.door.rot, place: 'house' });
export const bookStand = (h: HomeSpec): PointSpec => ({ x: h.door.x + LECTERN.x - DOOR.x, z: h.door.z + LECTERN.z - DOOR.z + 0.95, rot: Math.PI, place: 'house' });
/** Doorway.index of the long table, once somebody at it might come along (systems/company.ts). 8 is Farthing's bowl. */
export const TABLE = 9;
export const tableAt = (h: HomeSpec): PointSpec => ({ x: h.door.x + COMPANY.table.x - DOOR.x, z: h.door.z + COMPANY.table.z - DOOR.z, rot: 0, place: 'house' });
export const tableStand = (h: HomeSpec): PointSpec => ({ x: h.door.x + COMPANY.table.x + COMPANY.table.standX - DOOR.x, z: h.door.z + COMPANY.table.z + COMPANY.table.standZ - DOOR.z, rot: 0, place: 'house' });
const MODEL_OF = [0, ModelId.Ida, ModelId.Bess, ModelId.Tobit, ModelId.Maud] as const;
/** How far each of them turns from where they usually look. Ida stays in her chair, and Maud's skimmer in the pot. */
const TURNS = [0, 0, 0.9, 0.9, 0.4] as const;

export function createHomeSystem(): System {
  let board: PointSpec | null = null, reader: PointSpec | null = null, book: PointSpec | null = null, desk: PointSpec | null = null, table: PointSpec | null = null, bench: PointSpec | null = null, hung = false, laid = false;
  const people = new Int32Array(5).fill(-1), doors: PointSpec[] = [], spot = new Float32Array(2);
  let news: EventReader | null = null, open = 0;
  /** What she is on her way to: a person (NpcId), a door (index + 1), or nothing. `held` while the button that sent her is still down. */
  let toPerson = 0, toDoor = 0, held = false;
  /** The door she is going through, and when the last refusal was. */
  let through = -1, refused = -9, wantLeave = false;
  /** Whether she has looked round yet for what is new since the last evening (game/mending.ts), and for how long she has stood there. */
  let looked = false, since = 0;

  return {
    name: 'home',
    init(g) {
      const h = g.dungeon.home;
      people.fill(-1); doors.length = 0; open = 0; toPerson = toDoor = 0; held = wantLeave = false; through = -1; refused = -9; looked = false; since = 0;
      news = g.events.reader();
      g.commands.leave = () => { wantLeave = true; };
      if (!h) return;
      for (let n = 1; n <= 4; n++) people[n] = person(g, n, h.people[n]!);
      const c = g.world.spawn();
      if (c >= 0) { g.world.add(c, Transform); g.world.add(c, Doorway); Transform.x[c] = Transform.px[c] = h.pegs.x + 0.2; Transform.z[c] = Transform.pz[c] = h.pegs.z; Transform.rot[c] = Transform.prot[c] = h.pegs.rot; Doorway.index[c] = COATS; }
      board = boardAt(h); reader = boardStand(h); book = bookAt(h); desk = bookStand(h); hung = false; table = tableAt(h); bench = tableStand(h); laid = false;
      doors.push(...h.doors, h.door);
      for (let i = 0; i < doors.length; i++) {
        const e = g.world.spawn(), d = doors[i]!;
        if (e < 0) continue;
        g.world.add(e, Transform); g.world.add(e, Doorway);
        Transform.x[e] = Transform.px[e] = d.x; Transform.z[e] = Transform.pz[e] = d.z; Transform.rot[e] = Transform.prot[e] = d.rot; Doorway.index[e] = i;
      }
      // A later night begins by the fire. In a sitting there is only the next stair. The last page, opened again, has the fire behind it, where nobody can come up.
      if (((g.home.night > 1 && g.run.depth === 0 && !g.run.leaf) || g.level.state === 'ended') && g.player >= 0) { g.home.cameBy = -1; g.home.inside = true; put(g, h.mat, 'house'); }
    },
    step(g, dt) {
      const h = g.dungeon.home, { home, level, ps } = g, e = g.player;
      if (!h || e < 0) return;
      listen(g);
      if (ps.dead) { home.passing = 0; through = -1; toPerson = toDoor = 0; quiet(g); return; }
      if (home.inside || home.passing > 0) Health.invuln[e] = Math.max(Health.invuln[e]!, g.time + 0.25);
      folk(g, dt);
      if (home.passing > 0) {
        Motion.vx[e] = Motion.vz[e] = 0; P.going = false;
        home.passing = Math.min(1, home.passing + dt / HOME.pass);
        if (home.passing >= 1) arrive(g);
        return;
      }
      if (level.state === 'ended') finish(g);
      if (level.state !== 'playing') return;
      if (!looked && home.inside && (since += dt) > HOME.look) { looked = true; unwrap(g); }
      if (wantLeave) { wantLeave = false; quiet(g); }
      orders(g);
      P.led = held || (toDoor > 0 && (g.input.held & Button.Move) !== 0);
      onTheWay(g, dt);
      doorstep(g);
    },
  };

  function person(g: Game, n: number, at: PointSpec): number {
    const e = g.world.spawn(), { world } = g;
    if (e < 0) return -1;
    world.add(e, Transform); world.add(e, Model); world.add(e, Anim); world.add(e, Folk);
    Transform.x[e] = Transform.px[e] = at.x; Transform.z[e] = Transform.pz[e] = at.z; Transform.rot[e] = Transform.prot[e] = at.rot;
    Model.id[e] = MODEL_OF[n]!; Model.scale[e] = 1; Model.seed[e] = 0.5; Folk.npc[e] = n;
    Anim.rate[e] = 1; Anim.loop[e] = 1; Anim.blend[e] = 1; Anim.time[e] = n * 0.7;
    play(e, Clip.idle, 1, 0, true);
    return e;
  }

  /** The candle is out: this night counts, and so does how long it took. */
  function finish(g: Game) {
    const { home, level } = g;
    // Out before the candle was: nothing is finished.
    if (g.run.over) return;
    home.repeat = false;
    if (home.nightsDone >= home.night) return;
    home.nightsDone = home.night;
    if (!g.run.leaf && (home.best === 0 || level.seconds < home.best)) home.best = level.seconds;
    home.saveVersion++;
  }

  /** A lamp has caught, and with it the door beside it. */
  function listen(g: Game) {
    const ev = g.events, r = news!;
    while (r.next()) if (ev.type[r.i] === Ev.BrazierLit && ev.c[r.i]! < 3) opens(g, ev.c[r.i]!);
    // Lamps that were lit without a word: tests, and a level that is taken up again.
    for (let i = 0; i < g.level.lamps.length; i++) if (g.level.lamps[i]!.lit) opens(g, i);
  }
  function opens(g: Game, lamp: number) {
    const d = doors[lamp];
    if (!d || lamp >= HOUSE_DOOR || open & (1 << lamp) || !houseOpen(g, lamp)) return;
    open |= 1 << lamp;
    g.events.emit(Ev.Door, lamp, -1, 0, d.x, 0, d.z);
  }
  function isOpen(g: Game, door: number) { return door === HOUSE_DOOR ? g.home.inside : (open & (1 << door)) !== 0; }

  /** Clicks on people and doors. Any other press forgets them. */
  function orders(g: Game) {
    const { input, world } = g;
    if (!(input.held & Button.Move)) held = false;
    // Walked by hand, she goes where she is walked.
    if (steers(g)) { held = false; toPerson = toDoor = 0; return; }
    // On the way there, a hand that is dragged off somewhere else, or an end of the way, gives the button back.
    if (held && !(input.pressed & Button.Move) && (toPerson > 0 || toDoor > 0) && (P.balked || dragged(g, PLAYER.dragged))) { held = false; toPerson = toDoor = 0; }
    const at = input.hover ? world.deref(input.hover) : -1;
    if (!(input.pressed & Button.Move)) {
      // Walking with the button down, and the pointer comes to rest on an open door: that is where she is going.
      if (input.held & Button.Move && !held && P.going && !P.fighting && P.loot === 0 && at >= 0 && world.has(at, Doorway) && Doorway.index[at]! < COATS && isOpen(g, Doorway.index[at]!)) toDoor = Doorway.index[at]! + 1;
      else if (input.held & Button.Move && !held) toDoor = 0;
      return;
    }
    toPerson = toDoor = 0; held = false;
    if (at < 0) return;
    if (world.has(at, Folk)) { toPerson = Folk.npc[at]!; held = true; }
    else if (world.has(at, Doorway) && Doorway.index[at] === COATS) { if (g.home.inside) { toPerson = AT_COATS; held = true; } }
    else if (world.has(at, Doorway) && Doorway.index[at] === BOARD) { if (g.home.inside) { toPerson = AT_BOARD; held = true; } }
    else if (world.has(at, Doorway) && Doorway.index[at] === BOOK) { if (g.home.inside) { toPerson = AT_BOOK; held = true; } }
    else if (world.has(at, Doorway) && Doorway.index[at] === TABLE) { if (g.home.inside) { toPerson = AT_TABLE; held = true; } }
    else if (world.has(at, Doorway) && isOpen(g, Doorway.index[at]!)) { toDoor = Doorway.index[at]! + 1; held = true; }
  }

  function onTheWay(g: Game, dt: number) {
    const h = g.dungeon.home!, { home } = g, e = g.player, x = Transform.x[e]!, z = Transform.z[e]!;
    if (toPerson > 0) {
      const coats = toPerson === AT_COATS, notices = toPerson === AT_BOARD, reads = toPerson === AT_BOOK, sits = toPerson === AT_TABLE, s = coats ? h.coats : notices ? reader! : reads ? desk! : sits ? bench! : h.stand[toPerson]!, p = coats ? h.pegs : notices ? board! : reads ? book! : sits ? table! : h.people[toPerson]!, d = Math.hypot(s.x - x, s.z - z);
      if (d < HOME.there || ((coats ? home.coats : notices ? home.reading : reads ? home.booking : sits ? home.asking : home.talking === toPerson) && Math.hypot(p.x - x, p.z - z) < HOME.left)) {
        P.going = false;
        if (coats) { if (!home.coats) { quiet(g); home.coats = true; } }
        else if (notices) { if (!home.reading) { quiet(g); home.reading = true; } }
        else if (reads) { if (!home.booking) { quiet(g); home.booking = true; } }
        else if (sits) { if (!home.asking) { quiet(g); home.asking = true; } }
        else if (home.talking !== toPerson) { quiet(g); home.talking = toPerson; g.events.emit(Ev.Talk, people[toPerson]!, -1, toPerson, p.x, 1.4, p.z, 1); }
        toPerson = 0;
      } else if (held || P.going) lead(g, s.x, s.z);
      else toPerson = 0;
    } else if (toDoor > 0) {
      const d = doors[toDoor - 1]!;
      if (held || P.going) lead(g, d.x + Math.sin(d.rot) * HOME.front, d.z + Math.cos(d.rot) * HOME.front); else if (!before(g, toDoor - 1)) toDoor = 0;
    }
    // While the button that sent her is still down it does not steer her elsewhere, not even once she is there.
    if (home.talking === 0 && !home.coats && !home.reading && !home.booking && !home.asking) return;
    const p = home.coats ? h.pegs : home.reading ? board! : home.booking ? book! : home.asking ? table! : h.people[home.talking]!, dx = p.x - x, dz = p.z - z;
    if (dx * dx + dz * dz > HOME.left * HOME.left) { quiet(g); return; }
    if (!P.going) Transform.rot[e] = turn(Transform.rot[e]!, Math.atan2(dx, dz), 9 * dt);
  }
  function lead(g: Game, x: number, z: number) {
    P.goalX = x; P.goalZ = z; P.target = 0; P.loot = 0; P.fighting = false;
    if (!P.going) { P.going = true; P.checkAt = g.time + 0.4; P.checkX = Transform.x[g.player]!; P.checkZ = Transform.z[g.player]!; }
  }
  /** Nobody is being talked to any more. */
  function quiet(g: Game) {
    const { home } = g, n = home.talking;
    home.coats = home.reading = home.booking = home.asking = false;
    if (n === 0) return;
    home.talking = 0;
    const p = g.dungeon.home!.people[n]!;
    g.events.emit(Ev.Talk, people[n]!, -1, n, p.x, 1.4, p.z, 0);
  }

  /** Whether she stands right before a door. */
  function before(g: Game, i: number): boolean {
    const d = doors[i]!, s = Math.sin(d.rot), c = Math.cos(d.rot), dx = Transform.x[g.player]! - d.x, dz = Transform.z[g.player]! - d.z, out = dx * s + dz * c;
    return out > -0.2 && out < HOME.near && Math.abs(dx * c - dz * s) < HOME.side;
  }
  /** Steps through the door she was sent to, or the one she walks into. */
  function doorstep(g: Game) {
    const { home } = g, e = g.player;
    for (let i = 0; i < doors.length; i++) {
      if (!isOpen(g, i) || (i === HOUSE_DOOR) !== home.inside || !before(g, i)) continue;
      const d = doors[i]!, into = -(Motion.vx[e]! * Math.sin(d.rot) + Motion.vz[e]! * Math.cos(d.rot));
      // Walking past it, or along the wall right after coming out, is not walking in.
      if (toDoor !== i + 1 && into < Math.max(1, 0.9 * Math.sqrt(Motion.vx[e]! ** 2 + Motion.vz[e]! ** 2))) continue;
      if (!home.inside && awake(g)) {
        toDoor = 0;
        if (g.time - refused > HOME.again) { refused = g.time; P.going = false; g.events.emit(Ev.Door, i, -1, 3, d.x, 0, d.z); g.events.emit(Ev.Ui, -1, -1, UiSound.Error); }
        return;
      }
      through = i; toDoor = 0; held = false; quiet(g);
      resetPlayerState(g);
      still(e);
      play(e, Clip.walk, 0.8, 0.1, true);
      Transform.rot[e] = d.rot + Math.PI;
      home.passing = 1e-3;
      g.events.emit(Ev.Door, i, -1, 1, d.x, 0, d.z);
      return;
    }
  }
  /** Farthing does not count: he bites nobody, and he sits for good by what he has fetched, out of her sight. */
  function awake(g: Game): boolean {
    const n = fighters.near(Transform.x[g.player]!, Transform.z[g.player]!, HOME.alone);
    for (let i = 0; i < n; i++) { const e = fighters.found[i]!; if (Fighter.side[e] === Side.Dead && g.world.has(e, Brain) && Brain.kind[e] !== ModelId.FerryDog && Brain.state[e]! >= S.Alert && Brain.state[e] !== S.Return && Brain.state[e] !== S.Calm) return true; }
    return false;
  }

  /** The other side of the door. */
  function arrive(g: Game) {
    const { home, ps } = g, h = g.dungeon.home!, e = g.player;
    home.passing = 0; home.saveVersion++;
    if (!home.inside) {
      home.inside = true; home.cameBy = through;
      put(g, h.mat, 'house');
      // The fire in here is the one in the lamps: when they are unwell, so is it.
      const got = Math.max(0, Health.max[e]! * lampShare(g) - Health.hp[e]!);
      Health.hp[e] = Math.max(Health.hp[e]!, Health.max[e]! * lampShare(g));
      if (lampsMend(g)) ps.chrism = Math.max(ps.chrism, ps.chrismMax);
      if (got >= 1) g.events.emit(Ev.Heal, e, -1, 0, Transform.x[e], 1.1, Transform.z[e], got);
      g.events.emit(Ev.Door, HOUSE_DOOR, -1, 2, h.door.x, 0, h.door.z);
    } else {
      home.inside = false;
      const d = home.cameBy >= 0 ? doors[home.cameBy]! : g.dungeon.start;
      put(g, d, d.place);
      Health.invuln[e] = Math.max(Health.invuln[e]!, g.time + HOME.shield + GIVES.bell.shield * stands(g, Mend.bell));
      g.events.emit(Ev.Door, home.cameBy, -1, 2, d.x, 0, d.z);
    }
    through = -1;
  }
  /** The board and the register are something to point at from the first time she comes in. */
  function hang(g: Game) {
    if (!laid && table && offersCompany(g)) { laid = true; spotAt(g, table, TABLE); }
    if (hung || !board || !book) return;
    hung = true; spotAt(g, board, BOARD); spotAt(g, book, BOOK);
  }
  function spotAt(g: Game, at: PointSpec, index: number) {
    const b = g.world.spawn();
    if (b < 0) return;
    g.world.add(b, Transform); g.world.add(b, Doorway);
    Transform.x[b] = Transform.px[b] = at.x; Transform.z[b] = Transform.pz[b] = at.z; Transform.rot[b] = Transform.prot[b] = at.rot; Doorway.index[b] = index;
  }
  /** Stands her at a place, facing away from what is behind it, with nothing left of where she was. */
  function put(g: Game, at: PointSpec, place: PointSpec['place']) {
    const e = g.player, h = g.dungeon.home!, off = at === h.mat || at === g.dungeon.start ? 0 : HOME.out;
    let x = at.x + Math.sin(at.rot) * off, z = at.z + Math.cos(at.rot) * off;
    if (g.nav.nearestFree(x, z, Motion.radius[e]! + 0.05, spot)) { x = spot[0]!; z = spot[1]!; }
    Transform.x[e] = Transform.px[e] = x; Transform.z[e] = Transform.pz[e] = z; Transform.y[e] = Transform.py[e] = 0; Transform.rot[e] = Transform.prot[e] = at.rot;
    g.input.aimX = x + Math.sin(at.rot); g.input.aimZ = z + Math.cos(at.rot);
    onLevelFloor(e); resetPlayerState(g); still(e);
    Status.burnUntil[e] = Status.slowUntil[e] = Status.stunUntil[e] = 0;
    play(e, Clip.idle, 1, 0, true, true);
    g.level.place = place;
    if (place === 'house') hang(g);
    g.nav.setGoal(x, z);
  }
  function still(e: number) { Motion.vx[e] = Motion.vz[e] = Motion.kx[e] = Motion.kz[e] = 0; Motion.ghost[e] = 0; }

  /** They look up when she comes near, and go back to what they were doing. */
  function folk(g: Game, dt: number) {
    if (!g.home.inside) return;
    const h = g.dungeon.home!, x = Transform.x[g.player]!, z = Transform.z[g.player]!;
    for (let n: number = NpcId.Ida; n <= NpcId.Maud; n++) {
      const e = people[n]!, at = h.people[n]!;
      if (e < 0) continue;
      const dx = x - at.x, dz = z - at.z, near = dx * dx + dz * dz < HOME.notice * HOME.notice, talks = g.home.talking === n;
      const want = near ? at.rot + clamp(angleDelta(at.rot, Math.atan2(dx, dz)), -TURNS[n]!, TURNS[n]!) : at.rot;
      Transform.rot[e] = turn(Transform.rot[e]!, want, (talks ? HOME.turn : HOME.turn * 0.55) * dt);
      // A look up and a word of greeting first, then the talking. Those without the clip go straight to it.
      if (!talks) play(e, Clip.idle, 1, 0.45, true);
      else if (Anim.clip[e] !== Clip.speak && Anim.clip[e] !== Clip.alert) play(e, Clip.alert, 1, 0.25);
      else if (Anim.clip[e] === Clip.speak || Anim.done[e]) play(e, Clip.speak, 1, 0.2, true);
    }
  }
}
