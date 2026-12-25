/**
 * The test player. It writes `g.input` and calls `g.commands`, nothing else, and it acts on what `Eyes` can see,
 * late and slightly off, the way a person does. It has its own random numbers so that it never disturbs the game's.
 */
import { tonightsOne as ONE } from '../../src/game/systems/asked.ts';
import { Rng } from '../../src/core/math.ts';
import { Brain, Doorway, Health, Loot, Model, Motion, Transform } from '../../src/game/components.ts';
import { Button, type Game } from '../../src/game/game.ts';
import { isBoss, PLAYER } from '../../src/game/data/skills.ts';
import { Bar, ModelId, roleOf } from '../../src/game/ids.ts';
import { Happen, HAPPEN_IDS, Is } from '../../src/game/data/happenings.ts';
import { nextGuest, scene, wellKnows } from '../../src/game/systems/scenes.ts';
import { goose, things } from '../../src/game/systems/happenings.ts';
import { DogAsk } from '../../src/game/data/farthing.ts';
import { farthing, mayPet } from '../../src/game/systems/farthing.ts';
import { ropes, ready, sits } from '../../src/game/systems/ropes.ts';
import { doors, minds, willOpen } from '../../src/game/systems/knock.ts';
import { isBig } from '../../src/game/foes.ts';
import { rows } from '../../src/game/enemies/snow.ts';
import { Mind } from '../../src/game/enemies/mind.ts';
import { Eyes } from './eyes.ts';
import { BUTTON_AT, HABITS, said, type Habits, type Moment, type Use } from './kits.ts';
import type { Profile } from './profiles.ts';

const BODY = 0.45;
/** Path slot of the worker that the test player asks in. The Mourner uses 0. */
const WAY = 2;

export interface Goal { key: string; x: number; z: number; near: number; stay: number }

export class Bot {
  readonly g: Game;
  readonly p: Profile;
  readonly eyes: Eyes;
  /** How this class is played, and what the game says about it. */
  readonly kit: Habits; private readonly own: ReturnType<typeof said>;
  readonly rng: Rng;
  /** What it is doing now, for traces and for saying where it got stuck. */
  doing = 'start';
  /** Why it has no way forward, or ''. */
  noRoute = '';
  stuckCount = 0;
  /** Times the map had no way to a place that can be reached. */
  noAnswer = 0;
  /** Order in which it visits the three lamps. */
  readonly order: number[] = [];
  goal: Goal | null = null;
  /** What she dropped when she died, if she wants it back. Set from outside: the game has no such thing yet. */
  fetch: { x: number; z: number } | null = null;
  /** Below this share of her health, with nobody about, she goes back to a lit lamp until she is whole. */
  rests = 0;
  /** She wants to go home by the door of the nearest lit lamp. Set from outside, which also does what she does there; she leaves the house by herself. */
  errand = false;
  /** Whether she takes one of the kindnesses at each lamp. */
  gifts = true;
  /** Whether she goes and does the happenings she comes across (docs/NIGHTS.md, 9), or walks past them. */
  happens = false;
  /** Goes for whoever somebody at home has asked after (systems/asked.ts), before the lamps. */
  asks = false;
  toGoal = Infinity;
  /** On a small job (test/bot/jobs.ts): where she would like to be, and whether that is worth leaving a fight for. */
  job: ((x: number, z: number) => (Goal & { urgent: boolean }) | null) | null = null;
  /** The same for a job that is run about in (test/bot/jobs2.ts): she goes there through them, and stands and fights there. */
  work: ((b: Bot, x: number, z: number, near: number) => Goal | null) | null = null;

  private nextLook = 0;
  private held = 0;
  private press = 0;
  private aimX = 0; private aimZ = 0;
  private errX = 0; private errZ = 0;
  private target = 0;
  private hover = 0;
  /** Whether the button that is down went down on one of the dead (then she fights) or on the floor (then she walks). */
  private mode: 'none' | 'walk' | 'fight' = 'none'; private clickAt = 0;
  private reactAt = 0;
  private evadeUntil = 0;
  /** Until when she backs off, once she has begun. */
  private turnRound = 0;
  /** Until when she stands her ground, after giving some of it. */
  private stayUntil = 0;
  private cameOut = false;
  /** The skill that is being held down, and since when. */
  private holding: Use | null = null; private holdSince = 0;
  /** Holding back Flame for the great one. Decided once each time it comes back. */
  private saving = false; private greatWas = false;
  private targetSince = 0; private targetHp = 0;
  private readonly ignore = new Map<number, number>();
  private readonly decided = new Map<string, boolean>();
  private readonly done = new Set<string>();
  private arrivedAt = -1; private arrivedKey = '';
  private deadAt = -1; private namingAt = -1;
  private equipAt = 0;
  private place = '';
  private lookUntil = 0;
  private wayKey = ''; private wayAt = 0;
  private walkX = 0; private walkZ = 0; private walkAt = 0; private freeUntil = 0;

  constructor(g: Game, profile: Profile, seed: number) {
    this.g = g; this.kit = HABITS[g.ps.cls]!; this.own = said(g.ps.cls); this.p = profile; this.eyes = new Eyes(g); this.rng = new Rng(seed * 7919 + profile.name.length * 104729);
    for (let i = 0; i < g.level.lamps.length; i++) this.order.splice(this.rng.int(0, i + 1), 0, i);
  }

  private delay() { return Math.max(0.12, this.p.react + (this.rng.next() + this.rng.next() + this.rng.next() - 1.5) * 1.6 * this.p.reactSd); }
  private once(key: string, chance: number) { let v = this.decided.get(key); if (v === undefined) this.decided.set(key, (v = this.rng.chance(chance))); return v; }

  /** Call once before every simulation step. */
  step() {
    const { g } = this, inp = g.input, me = g.player;
    this.press = 0;
    this.eyes.read(() => this.rng.chance(this.p.notice), () => { if (this.reactAt < g.time) this.reactAt = g.time + this.delay(); });
    if (g.level.state === 'naming') { this.naming(); return; }
    if (g.ps.dead || g.level.state === 'dead') { this.dead(); return; }
    this.deadAt = -1;
    if (me < 0) return;
    // Through a door the button that was down leads nowhere: she lets go and clicks anew.
    if (g.home.passing > 0) { this.held = 0; this.mode = 'none'; this.cameOut = g.home.inside; }
    // Out of the house, a few steps straight on first: whoever turns along the wall at once walks in again.
    else if (this.cameOut && !g.home.inside) { this.cameOut = false; const r = Transform.rot[me]!; this.moveTo(Transform.x[me]! + Math.sin(r) * 2, Transform.z[me]! + Math.cos(r) * 2); this.evadeUntil = g.time + 0.4; }
    if (g.time >= this.nextLook) { this.nextLook = g.time + this.p.think * this.rng.range(0.7, 1.3); this.think(); }
    // The hand follows a moving target between looks.
    const t = g.world.deref(this.target);
    if (t >= 0) { this.aimX = Transform.x[t]! + this.errX; this.aimZ = Transform.z[t]! + this.errZ; }
    inp.aimX = this.aimX; inp.aimZ = this.aimZ; inp.hover = this.hover;
    inp.pressed = this.press | (this.held & ~inp.held);
    if (!(this.held & Button.Move)) this.mode = 'none';
    inp.held = this.held | this.press;
  }

  private idle() { const inp = this.g.input; inp.held = 0; inp.pressed = 0; inp.hover = 0; this.held = 0; this.target = 0; this.hover = 0; this.holding = null; }
  private dead() {
    this.idle(); this.doing = 'dead';
    if (this.deadAt < 0) this.deadAt = this.g.time;
    if (this.g.time - this.deadAt > 3) { this.deadAt = this.g.time; this.goal = null; for (const t of this.eyes.threats) t.on = false; this.g.commands.respawn(); }
  }
  private naming() {
    this.idle(); this.doing = 'naming';
    if (this.namingAt < 0) this.namingAt = this.g.time;
    if (this.g.time - this.namingAt > 10) { this.namingAt = this.g.time; this.g.commands.finishCandle(); }
  }

  private think() {
    const { g, p, eyes } = this, me = g.player, x = Transform.x[me]!, z = Transform.z[me]!;
    const n = eyes.look(x, z), hp = Health.hp[me]! / Health.max[me]!;
    this.errX = (this.rng.next() + this.rng.next() - 1) * 1.6 * p.aim; this.errZ = (this.rng.next() + this.rng.next() - 1) * 1.6 * p.aim;
    if (g.level.place !== this.place) { this.place = g.level.place; if (!this.done.has('look' + this.place)) { this.done.add('look' + this.place); this.lookUntil = g.time + p.look; } }

    if (g.home.inside) { this.doing = 'leave the house'; this.door(3, x, z); return; }

    // 1. Something is about to land here.
    if (g.time >= this.reactAt && (eyes.threatened(x, z, 0.25) > 0 || (p.walksOut && eyes.burning(x, z))) && this.evade(x, z)) return;
    if (g.time < this.evadeUntil) return;

    // 2. Flesh.
    if (hp < p.healAt && g.ps.chrism > 0 && this.ready(Bar.Drink)) { this.press |= Button.Drink; this.nextLook = g.time + this.delay(); }

    const errand = this.job?.(x, z) ?? null;
    if (errand?.urgent) { this.doing = 'job: ' + errand.key; this.setGoal(errand); this.walk(x, z); return; }

    // 3. The dead.
    let target = -1, best = Infinity, near3 = 0, near7 = 0, cx = 0, cz = 0;
    for (let i = 0; i < n; i++) {
      const e = eyes.seen[i]!, dx = Transform.x[e]! - x, dz = Transform.z[e]! - z, d = Math.hypot(dx, dz);
      if (d < this.kit.near) near3++;
      if (d < this.kit.wide) { near7++; cx += Transform.x[e]!; cz += Transform.z[e]!; }
      if ((this.ignore.get(g.world.ref(e)) ?? 0) > g.time) continue;
      let score = d;
      if (p.picks) { const id = Model.id[e]; if (id === ModelId.Chandler && d < 8) score -= 3; if (Health.hp[e]! < Health.max[e]! * 0.25) score -= 1.5; }
      if (g.world.ref(e) === this.target) score -= 1;
      if (score < best) { best = score; target = e; }
    }
    const boss = g.world.deref(g.level.boss), fighting = target >= 0 && (best < 9.5 || g.time - Health.hurtAt[me]! < 2);

    // 4. Osmer has put the lamps out: stand by one, whatever is around it.
    if (boss >= 0 && g.level.bossPhase === 2) {
      let l = -1, ld = Infinity;
      for (let i = 0; i < g.level.arenaLamps.length; i++) { const a = g.level.arenaLamps[i]!, d = Math.hypot(a.x - x, a.z - z); if (!a.lit && d < ld) { ld = d; l = i; } }
      if (l >= 0) {
        const a = g.level.arenaLamps[l]!;
        this.setGoal({ key: 'arena' + l, x: a.x, z: a.z, near: 1.5, stay: 0 }); this.doing = 'relight';
        if (ld > 1.6) { this.walk(x, z); return; }
        if (target >= 0 && this.dist(target, x, z) < 6) { this.fight(target, x, z, near3, near7, cx, cz, true); return; }
        this.stop(); return;
      }
    }

    // A small job has something that cannot wait for everybody to be finished first (jobs2.ts): she goes there through them, and stands and fights there.
    const now = this.work?.(this, x, z, near3);
    if (now) {
      this.doing = now.key; this.setGoal(now);
      if (Math.hypot(now.x - x, now.z - z) > now.near) { this.walk(x, z); return; }
      if (target >= 0 && this.dist(target, x, z) < 6) { this.fight(target, x, z, near3, near7, cx, cz, true); return; }
      this.stop(); return;
    }

    // 5. Too hurt to trade blows. Nobody runs for ever, for nothing gets better by it: after a few seconds she turns round.
    if (hp >= p.retreat || g.time > this.turnRound + 8) this.turnRound = g.time + 4;
    if (fighting && hp < p.retreat && g.time < this.turnRound && g.ps.chrism === 0 && near7 > 0 && boss < 0) {
      const ax = x - cx / near7, az = z - cz / near7, l = Math.hypot(ax, az) || 1;
      const last = this.kit.parting;
      if (last !== undefined && this.press === 0 && this.ready(last) && this.rng.chance(0.4)) { this.target = g.world.ref(target); this.press |= BUTTON_AT[last]!; this.held = 0; return; }
      const s = this.spot(x, z, x + (ax / l) * 4, z + (az / l) * 4);
      if (s) { this.doing = 'back off'; this.moveTo(s.x, s.z); this.evadeUntil = g.time + 0.35; return; }
    }
    if (fighting && (this.rope(n, x, z) || this.knock(n, x, z))) return;
    if (fighting) { this.fight(target, x, z, near3, near7, cx, cz, false); return; }
    this.holding = null;

    // 6. Nobody about. Some things are best done now.
    if (this.kit.uses.some((u) => u.calm) && !g.home.inside && this.rng.chance(p.skills)) {
      const m = this.moment(-1, x, z, 0, 0), u = this.kit.uses.find((q) => q.calm && this.fits(q, m));
      if (u) { this.stop(); this.press |= BUTTON_AT[u.at]!; this.nextLook = g.time + 0.5; return; }
    }
    // She has a dog. Not in every hall, but in most.
    if (farthing.lean > 0) { this.doing = 'pet the dog'; this.stop(); return; }
    if (farthing.still > 0.4 && mayPet(g) && this.once(`pet.${g.level.place}`, 0.6)) { this.decided.set(`pet.${g.level.place}`, false); this.stop(); g.commands.dog(DogAsk.Pet); this.nextLook = g.time + 0.8; return; }
    if (g.time < this.lookUntil) { this.doing = 'look about'; this.stop(); return; }
    this.sortBag();
    this.homeward = -1;
    this.chooseGoal(x, z);
    if (this.homeward >= 0) this.door(this.homeward, x, z); else this.walk(x, z);
  }

  /** A bell rope a few steps off, and four or more who would sit down for it: goes and pulls it. Not for ever, when there is no getting through. */
  private readonly ropeTried = new Map<string, number>();
  private rope(n: number, x: number, z: number): boolean {
    const { g } = this;
    for (let i = 0; i < ropes.count; i++) {
      const rx = ropes.x[i]!, rz = ropes.z[i]!, d = Math.hypot(rx - x, rz - z), key = `rope${i}.${g.level.lamps[i]!.lit}`, since = this.ropeTried.get(key);
      if (d > 7 || !ready(g, i) || (since !== undefined && g.time > since + 3) || !this.once(key, 0.3 + 0.7 * this.p.skills)) continue;
      let sit = 0;
      for (let k = 0; k < n; k++) { const e = this.eyes.seen[k]!; if (this.dist(e, x, z) < 9 && sits(g, i, e)) sit++; }
      if (sit < 4) continue;
      if (since === undefined) this.ropeTried.set(key, g.time);
      this.doing = 'to the bell rope';
      if (d < 1.9) { this.stop(); g.commands.pullRope(); return true; }
      this.moveTo(rx, rz); this.evadeUntil = g.time + 0.3;
      return true;
    }
    return false;
  }

  /** A door a few steps off, and four or more about who would take their hats off: goes there, lets them come after her, and knocks. */
  private knock(n: number, x: number, z: number): boolean {
    const { g } = this;
    for (let i = 0; i < doors.count; i++) {
      const rx = doors.x[i]!, rz = doors.z[i]!, d = Math.hypot(rx - x, rz - z), key = `door${i}.${g.level.lampsLit}`, since = this.ropeTried.get(key);
      if (d > 11 || !willOpen(g, i) || (since !== undefined && g.time > since + 4) || !this.once(key, 0.3 + 0.7 * this.p.skills)) continue;
      let many = 0, now = 0;
      for (let k = 0; k < n; k++) { const e = this.eyes.seen[k]!; if (this.dist(e, x, z) < 9 && !isBig(Brain.kind[e]!)) { many++; if (minds(g, i, e)) now++; } }
      if (many < 4) continue;
      if (since === undefined) this.ropeTried.set(key, g.time);
      this.doing = 'to the door';
      if (d < 1.9) { if (now >= 3 || g.time > (since ?? g.time) + 2.5) { this.stop(); g.commands.knock(); return true; } return false; }
      this.moveTo(rx + doors.ux[i]! * 0.8, rz + doors.uz[i]! * 0.8); this.evadeUntil = g.time + 0.3;
      return true;
    }
    return false;
  }
  /** Of three arm in arm the middle one, when it is not much further than the one she had in mind. */
  private middle(e: number, x: number, z: number): number {
    const r = Mind.count[e]! - 1;
    if (Brain.kind[e] !== ModelId.Neighbour || r < 0 || rows.n[r] !== 3 || !this.once(`middle${rows.who[r * 3]}`, 0.2 + 0.7 * this.p.skills)) return e;
    const m = this.g.world.deref(rows.who[r * 3 + 1]!);
    return m >= 0 && this.dist(m, x, z) < this.dist(e, x, z) + 1.5 ? m : e;
  }

  /** Whether what is at this place on the bar can be used now. */
  private ready(at: number) { const { ps } = this.g, s = this.own.bar[at]!; return !!ps.unlocked[s] && ps.cooldown[s]! <= 0 && ps.flame >= ps.cost[s]!; }
  private dist(e: number, x: number, z: number) { return Math.hypot(Transform.x[e]! - x, Transform.z[e]! - z); }
  private stop() { this.held = 0; this.target = 0; this.hover = 0; this.walkAt = this.g.time; }

  /** The fight as it is now, with `e` as the one she means, or -1 when there is nobody. */
  private moment(e: number, x: number, z: number, near: number, wide: number): Moment {
    const { g } = this, { ps } = g, me = g.player, most = e >= 0 ? Health.max[e]! : 0;
    return {
      d: e >= 0 ? this.dist(e, x, z) : Infinity, radius: e >= 0 ? Motion.radius[e]! : 0, most, low: e >= 0 && Health.hp[e]! < most * 0.25, boss: e >= 0 && isBoss(Model.id[e]!),
      near, wide, lined: () => (e >= 0 ? this.lined(e, x, z) : 0), hp: Health.hp[me]! / Health.max[me]!, danger: this.eyes.threatened(x, z, 0.25) > 0,
      flame: ps.flame, spare: ps.flame - this.p.reserve, cost: 0, save: false, g, foe: e,
    };
  }
  private fits(u: Use, m: Moment) {
    if (!this.ready(u.at) || (u.way ?? 0) !== (this.g.ps.way[u.at] && this.kit.uses.some((q) => q.at === u.at && q.way) ? 1 : 0)) return false;
    m.cost = this.g.ps.cost[this.own.bar[u.at]!]!;
    return u.when(m);
  }

  private fight(e: number, x: number, z: number, near3: number, near7: number, cx: number, cz: number, stand: boolean) {
    e = this.middle(e, x, z);
    const { g, p } = this, { ps } = g, ref = g.world.ref(e), d = this.dist(e, x, z), boss = isBoss(Model.id[e]!);
    this.doing = boss ? 'fight Osmer' : 'fight'; this.walkAt = g.time;
    if (ref !== this.target || Health.hp[e]! < this.targetHp - 0.01) { this.targetSince = g.time; this.targetHp = Health.hp[e]!; }
    else if (g.time - this.targetSince > 7 && !boss) { this.ignore.set(ref, g.time + 8); this.target = 0; return; }
    const fresh = this.target !== ref; this.target = ref;
    // A slow or careless hand misses small bodies: then the click lands on the floor beside them.
    this.hover = Math.hypot(this.errX, this.errZ) < Motion.radius[e]! + 0.45 ? ref : 0;


    const m = this.moment(e, x, z, near3, near7);

    // Hold it for as long as it is worth it.
    const h = this.holding;
    if (h) {
      if (g.time - this.holdSince < h.hold!.longest && h.hold!.on(m)) { this.held = BUTTON_AT[h.at]!; return; }
      this.holding = null;
    }
    const great = this.own.bar[Bar.R]!, there = !!ps.unlocked[great] && ps.cooldown[great]! <= 0;
    if (there !== this.greatWas) { this.greatWas = there; this.saving = there && this.rng.chance(p.skills * 0.8); }
    m.save = this.saving && (boss || near7 >= 6);
    if (this.rng.chance(p.skills)) for (const u of this.kit.uses) {
      if ((m.save && !u.always) || !this.fits(u, m)) continue;
      if (u.aim === 'crowd' && !boss && near7 > 0) { this.target = 0; this.hover = 0; this.aimX = cx / near7; this.aimZ = cz / near7; }
      this.press |= BUTTON_AT[u.at]!; this.held = 0;
      if (u.hold) { this.holding = u; this.holdSince = g.time; this.held = BUTTON_AT[u.at]!; }
      return;
    }
    // Somebody who fights from afar gives ground before the nearest gets to her: a few steps, a blow or two, and again. Out of a throng she leaps.
    if (this.own.start > 4 && !this.kit.among?.(g) && !stand && !boss && d < this.own.start * 0.36 && g.time > this.stayUntil) {
      this.stayUntil = g.time + 1.1;
      const l = d || 1, s = this.spot(x, z, x + ((x - Transform.x[e]!) / l) * 3, z + ((z - Transform.z[e]!) / l) * 3);
      if (s) {
        this.doing = 'keep away';
        if (near3 >= 3 && ps.stepCharges > 1 && this.rng.chance(p.skills)) {
          const far = Math.hypot(s.x - x, s.z - z) || 1;
          this.held = 0; this.target = 0; this.hover = 0; this.aimX = x + ((s.x - x) / far) * this.own.step; this.aimZ = z + ((s.z - z) / far) * this.own.step; this.press |= Button.Step;
        } else this.moveTo(s.x, s.z);
        this.evadeUntil = g.time + 0.3; return;
      }
    }
    const reach = this.own.start + 0.3 + Motion.radius[e]!;
    if (stand) { this.held = Button.Move | Button.Stand; this.mode = 'none'; return; }
    // Round a corner: walk there rather than into the wall.
    if (d > reach && !g.nav.lineClear(x, z, Transform.x[e]!, Transform.z[e]!, BODY * 0.8)) {
      // The way to him may lead off first, and out of sight of him: whoever has set out for him again and again and turned back each time lets him be.
      if (!this.meant('enemy' + ref, this.goal?.key === 'enemy' + ref)) { this.ignore.set(ref, g.time + 40); this.tries.delete('enemy' + ref); this.target = 0; this.goal = null; return; }
      this.goal = { key: 'enemy' + ref, x: Transform.x[e]!, z: Transform.z[e]!, near: 1.5, stay: 0 };
      this.walk(x, z); this.targetHp = Health.hp[e]!;
      return;
    }
    if (this.kit.among?.(g) && d > 1.3) { this.doing = 'among them'; this.moveTo(near7 > 1 ? cx / near7 : Transform.x[e]!, near7 > 1 ? cz / near7 : Transform.z[e]!); return; }
    // Click her target: when it changes, and again now and then as people do.
    if (this.mode !== 'fight' || fresh || g.time - this.clickAt > 0.45) { this.press |= Button.Move; this.clickAt = g.time; }
    this.mode = 'fight'; this.held = Button.Move;
  }
  private lined(e: number, x: number, z: number) {
    const dx = Transform.x[e]! - x, dz = Transform.z[e]! - z, l = Math.hypot(dx, dz) || 1;
    let n = 0;
    for (let i = 0; i < this.eyes.count; i++) { const o = this.eyes.seen[i]!, ox = Transform.x[o]! - x, oz = Transform.z[o]! - z, along = (ox * dx + oz * dz) / l; if (along > 0 && along < this.kit.shot && Math.abs(ox * dz - oz * dx) / l < 0.7) n++; }
    return n;
  }

  /** Gets out of the way: on foot if there is time and this person does that, otherwise with the dodge. */
  private evade(x: number, z: number) {
    const { g, p } = this;
    let left = Infinity;
    for (const t of this.eyes.threats) if (t.on && t.due > g.time) left = Math.min(left, t.due - g.time);
    const s = this.spot(x, z, x, z);
    if (!s) return false;
    const d = Math.hypot(s.x - x, s.z - z), onFoot = d / (PLAYER.speed * 0.95) + 0.08 < left;
    this.target = 0; this.hover = 0;
    if (p.walksOut && onFoot) { this.doing = 'step aside'; this.moveTo(s.x, s.z); this.evadeUntil = g.time + Math.min(0.5, d / PLAYER.speed); return true; }
    if (g.ps.stepCharges > 0 && left < 1.2) {
      this.doing = 'step'; this.held = 0;
      const l = d || 1; this.aimX = x + ((s.x - x) / l) * this.own.step; this.aimZ = z + ((s.z - z) / l) * this.own.step;
      this.press |= Button.Step; this.evadeUntil = g.time + 0.3; return true;
    }
    if (!p.walksOut) return false;
    this.doing = 'step aside'; this.moveTo(s.x, s.z); this.evadeUntil = g.time + 0.25; return true;
  }
  /** The best nearby place to stand, leaning towards (wx, wz). */
  private readonly out = { x: 0, z: 0 };
  private spot(x: number, z: number, wx: number, wz: number) {
    const { g, eyes } = this;
    let best = Infinity;
    for (let k = 1; k <= 5; k++) for (let a = 0; a < 16; a++) {
      const tx = x + Math.sin((a * Math.PI) / 8) * k * 1.2, tz = z + Math.cos((a * Math.PI) / 8) * k * 1.2;
      if (!g.nav.lineClear(x, z, tx, tz, BODY)) continue;
      let c = k * 1.2 + eyes.threatened(tx, tz, BODY) * 20 + (eyes.burning(tx, tz) ? 8 : 0) + Math.hypot(tx - wx, tz - wz) * 0.8;
      for (let i = 0; i < eyes.count; i++) { const d = this.dist(eyes.seen[i]!, tx, tz); if (d < 2.5) c += (2.5 - d) * 1.5; }
      if (c < best) { best = c; this.out.x = tx; this.out.z = tz; }
    }
    return best < 30 ? this.out : null;
  }
  private moveTo(x: number, z: number) {
    this.target = 0; this.hover = 0; this.aimX = x; this.aimZ = z; this.held = Button.Move;
    if (this.mode !== 'walk') this.press |= Button.Move;
    this.mode = 'walk';
  }

  /** Looks at the bag when nothing is happening, and puts on what the arrow says is better. */
  private sortBag() {
    const { g, p } = this, { ps } = g;
    if (ps.bag.length === 0 || g.time < this.equipAt) return;
    this.equipAt = g.time + 1.5;
    for (let i = 0; i < ps.bag.length; i++) {
      const it = ps.bag[i]!, has = ps.equipped[it.slot];
      if (it.score > (has?.score ?? 0) && this.once(`equip${it.name}/${it.score}/${it.slot}`, p.equip)) { g.commands.equip(i); return; }
    }
    if (ps.bag.length >= ps.bagMax) { let w = 0; for (let i = 1; i < ps.bag.length; i++) if (ps.bag[i]!.score < ps.bag[w]!.score) w = i; g.commands.drop(w); }
  }

  /** How often she has set out for something she could do without. After the fourth time she gives it up, so two wishes can't pull her to and fro all night. */
  private readonly tries = new Map<string, number>();
  private setGoal(q: Goal) { if (this.goal?.key !== q.key) { if (/^(loot|words|chest|gift|aside)/.test(q.key)) { const n = (this.tries.get(q.key) ?? 0) + 1; this.tries.set(q.key, n); if (n > (q.key.startsWith('aside') ? 16 : 4)) this.done.add(q.key); } this.goal = q; this.toGoal = Infinity; this.walkAt = this.g.time; } else { this.goal.x = q.x; this.goal.z = q.z; } }

  /** Whether she still means it. Two wishes can undo each other for ever: the way to a lamp to rest at leads her so far off that she gives it up, and then she is near it again. Nobody plays like that; after the fifth time of setting out she drops this one. */
  private meant(key: string, going: boolean): boolean { if (going) return true; const n = (this.tries.get(key) ?? 0) + 1; this.tries.set(key, n); return n <= 5; }

  /** Where to go when nobody is about. A thing on the floor first, then what is in this room, then the next lamp, then the stair. */
  private chooseGoal(x: number, z: number) {
    if (this.job) { const q = this.job(x, z); this.doing = 'job'; if (q) this.setGoal(q); else this.goal = null; return; }
    const { g, p, eyes } = this, d = g.dungeon, lv = g.level;
    if (this.kindness(x, z)) return;
    if (this.fetch) { this.doing = 'fetch her things'; this.setGoal({ key: 'pile' + this.fetch.x.toFixed(1), x: this.fetch.x, z: this.fetch.z, near: 1, stay: 0 }); return; }
    if (this.errand && roleOf(lv.place) !== 'keep') {
      let l = -1, ld = Infinity;
      for (let i = 0; i < lv.lamps.length; i++) { const r = Math.hypot(lv.lamps[i]!.x - x, lv.lamps[i]!.z - z); if (lv.lamps[i]!.lit && r < ld) { ld = r; l = i; } }
      if (l >= 0) { this.doing = 'go home'; this.homeward = l; return; }
    }
    if (this.rests > 0 && roleOf(lv.place) !== 'keep') {
      const share = Health.hp[g.player]! / Health.max[g.player]!, going = this.goal?.key.startsWith('rest') === true;
      if (share < (going ? 0.99 : this.rests) && this.meant(`rest${lv.lampsLit}`, going)) {
        // Nobody walks back across the whole house for it, but everybody would before the last stair.
        let l = -1, ld = lv.lampsLit === lv.lamps.length ? Infinity : going ? 50 : 30;
        for (let i = 0; i < lv.lamps.length; i++) { const r = Math.hypot(lv.lamps[i]!.x - x, lv.lamps[i]!.z - z); if (lv.lamps[i]!.lit && r < ld) { ld = r; l = i; } }
        if (l >= 0) { this.doing = 'rest'; this.setGoal({ key: 'rest' + l, x: lv.lamps[l]!.x, z: lv.lamps[l]!.z, near: 2.2, stay: 0 }); return; }
      }
    }
    let best = 10, loot = -1;
    for (let i = 0; i < eyes.loot.count; i++) {
      // Having set out for something, she doesn't turn back halfway because another thing is now as near.
      const e = eyes.loot.ids[i]!, key = 'loot' + g.world.ref(e), r = this.dist(e, x, z) - (this.goal?.key === key ? 8 : 0);
      if (Loot.age[e]! < 0.5 || r > best || this.done.has(key) || !this.once(key, p.loot)) continue;
      best = r; loot = e;
    }
    if (loot >= 0) {
      const key = 'loot' + g.world.ref(loot);
      this.doing = 'pick up'; this.setGoal({ key, x: Transform.x[loot]!, z: Transform.z[loot]!, near: 0.3, stay: 1.5 });
      return;
    }
    const room = d.roomOf[Math.floor(z) * d.w + Math.floor(x)]!;
    for (let i = 0; i < d.chests.length; i++) {
      const c = d.chests[i]!, key = 'chest' + i;
      if (lv.chestsOpen[i] || this.done.has(key) || d.roomOf[Math.floor(c.z) * d.w + Math.floor(c.x)] !== room || !this.once(key, p.chest)) continue;
      this.doing = 'open a chest'; this.setGoal({ key, x: c.x, z: c.z, near: 1.55, stay: 1.5 }); return;
    }
    for (let i = 0; i < d.inscriptions.length; i++) {
      const c = d.inscriptions[i]!, key = 'words' + i;
      if (this.done.has(key) || c.place !== lv.place || Math.hypot(c.x - x, c.z - z) > 9 || !this.once(key, p.read)) continue;
      this.doing = 'read'; this.setGoal({ key, x: c.x, z: c.z, near: 2, stay: 2 }); return;
    }
    if (this.happens && this.aside(x, z)) return;
    if (this.asks && ONE.who >= 0 && !ONE.over) { const e = g.world.deref(ONE.e), at = ONE.e !== 0 && e >= 0; this.doing = 'asked after'; this.goal = { key: 'asked', x: at ? Transform.x[e]! : ONE.x, z: at ? Transform.z[e]! : ONE.z, near: 1.5, stay: 0 }; return; }
    for (const i of this.order) if (!lv.lamps[i]!.lit) { const l = lv.lamps[i]!; this.doing = 'to lamp ' + l.place; this.setGoal({ key: 'lamp' + i, x: l.x, z: l.z, near: 1.3, stay: 0 }); return; }
    if (!this.done.has('chrism')) { this.doing = 'to the last stair'; this.setGoal({ key: 'chrism', x: d.chrism.x, z: d.chrism.z, near: 1.6, stay: 0.8 }); return; }
    if (lv.boss) { const b = g.world.deref(lv.boss); if (b >= 0) { this.doing = 'find Osmer'; this.goal = { key: 'osmer', x: Transform.x[b]!, z: Transform.z[b]!, near: 1.5, stay: 0 }; return; } }
    this.doing = 'to the Keeping'; this.setGoal({ key: 'boss', x: d.boss.x, z: d.boss.z, near: 2, stay: 0 });
  }

  /** The nearest happening she has seen and not given up. What is asked of her by one that has begun comes first, however far off it is. */
  private aside(x: number, z: number): boolean {
    // Once she has turned towards one she goes on, even where the way there leads off first.
    let best = -1, least = this.goal?.key.startsWith('aside') ? 60 : 30, key = '';
    for (let i = 0; i < things.count; i++) {
      const of = things.of[i]!, is = things.is[i]!, part = things.part[i]!;
      if (!things.seen[i] || is === Is.Away || is === Is.Done) continue;
      // The four bigger ones: she stands in the guests' way, says that will do, knows the answers, and is drawn with whoever has come.
      if (of === Happen.cake && part > 0) continue;
      if ((of === Happen.cards || of === Happen.well) && ((is === Is.Busy && scene.open) || (part > 0 && (!scene.open || part !== (of === Happen.cards ? 2 : wellKnows()))))) continue;
      // The goose first, and once the hat is off her, back to him with it.
      if (of === Happen.hat && is === Is.Busy && (part === 1 || things.is[i + 1] !== Is.Busy)) continue;
      if (of === Happen.likeness && ((is === Is.Busy && part !== 1) || (part === 1 && things.is[i - 1] !== Is.Busy))) continue;
      const begun = is === Is.Busy || (part > 0 && (of === Happen.cards || of === Happen.well || of === Happen.likeness)) || (part === 1 && (of === Happen.boot || of === Happen.dog || of === Happen.eel || of === Happen.hopscotch || (of === Happen.hat && things.is[i - 1] === Is.Busy))), k = `aside${of}.${part}.${is}${of === Happen.hopscotch && part === 1 ? `.${Math.round(things.held[i]! * 10)}` : of === Happen.hat ? `.${goose.runs}${things.is[i + 1 - part] === Is.Busy ? 'h' : ''}` : ''}`;
      if (this.done.has(k) && !(of === Happen.cake && is === Is.Busy) && !(of === Happen.hat && begun)) continue;
      // Carried, burning, or a matter of staying about.
      if (is === Is.Busy && ((of === Happen.boot && (part === 1 || things.is[i + 1] !== Is.Busy)) || ((of === Happen.eel || of === Happen.hopscotch) && part === 0) || of === Happen.breath || of === Happen.dog || of === Happen.gong || of === Happen.draught)) continue;
      if (of === Happen.stones && things.asked && part !== things.asked.right) continue;
      const d = begun ? 0 : Math.hypot(things.x[i]! - x, things.z[i]! - z);
      if (d < least) { least = d; best = i; key = k; }
    }
    if (best < 0) return false;
    const of = things.of[best]!;
    this.doing = `aside: ${HAPPEN_IDS[of]}`;
    // Between the cake and whoever is next.
    if (of === Happen.cake && things.is[best] === Is.Busy) { const e = nextGuest(this.g, things.x[best]!, things.z[best]!); this.goal = { key: key + e, x: e < 0 ? things.x[best]! + 1.3 : Transform.x[e]!, z: e < 0 ? things.z[best]! : Transform.z[e]!, near: 0.9, stay: 60 }; this.toGoal = Infinity; this.walkAt = this.g.time; return true; }
    // After the goose, wherever she is by now.
    if (of === Happen.hat && things.part[best] === 1) { this.goal = { key: key + Math.floor(this.g.time), x: things.x[best]!, z: things.z[best]!, near: 0.4, stay: 0 }; this.toGoal = Infinity; this.walkAt = this.g.time; return true; }
    this.setGoal({ key, x: things.x[best]!, z: things.z[best]!, near: (of === Happen.cake || of === Happen.cards || of === Happen.well) && things.part[best] === 0 ? 1.5 : of === Happen.dinner ? 1.6 : of === Happen.hopscotch ? 0.3 : of === Happen.breath || of === Happen.letter || of === Happen.stones || (things.part[best]! > 0 && of > Happen.hopscotch!) ? 0.5 : 1, stay: of === Happen.hat ? 6 : of > Happen.hopscotch! ? 30 : of === Happen.dinner ? 28 : of === Happen.situp ? 22 : 4 });
    return true;
  }

  /** The dishes that stand near: chooses one as soon as she sees them, walks to it and stands there. By default at random, as docs/NIGHTS.md wants the numbers made; `likes` says otherwise. */
  likes: ((kind: number) => number) | null = null; private pick = -1; private pickAt = -1;
  private kindness(x: number, z: number): boolean {
    const { offers, takes, version } = this.g.run;
    if (!this.gifts || takes <= 0 || offers.length === 0 || this.done.has(`gift${version}`)) return false;
    let near = Infinity;
    for (const o of offers) near = Math.min(near, Math.hypot(o.x - x, o.z - z));
    if (near > 14) return false;
    if (this.pickAt !== version || this.pick >= offers.length) {
      this.pickAt = version; let most = -Infinity;
      offers.forEach((o, i) => { const v = this.likes ? this.likes(o.kind) + this.rng.next() * 0.01 : this.rng.next(); if (v > most) { most = v; this.pick = i; } });
    }
    const o = offers[this.pick]!;
    this.doing = 'take a kindness'; this.setGoal({ key: `gift${version}`, x: o.x, z: o.z, near: 0.4, stay: 4 });
    return true;
  }

  /** Goes to a door and clicks it: 0 to 2 beside the lamps, 3 the one of the house. */
  private homeward = -1; private doors: number[] = [];
  private door(i: number, x: number, z: number) {
    const { g } = this;
    if (this.doors.length === 0) for (let e = 0; e < Transform.x.length; e++) if (g.world.has(e, Doorway)) this.doors[Doorway.index[e]!] = e;
    const e = this.doors[i];
    if (e === undefined || g.home.passing > 0) { this.stop(); return; }
    const dx = Transform.x[e]!, dz = Transform.z[e]!, rot = Transform.rot[e]!, fx = dx + Math.sin(rot) * 2, fz = dz + Math.cos(rot) * 2;
    this.setGoal({ key: 'door' + i, x: fx, z: fz, near: 1.2, stay: 0 });
    if (Math.hypot(fx - x, fz - z) > 3.2 && !g.home.inside) { this.walk(x, z); return; }
    this.target = 0; this.hover = g.world.ref(e); this.aimX = dx; this.aimZ = dz; this.held = Button.Move;
    if (this.mode !== 'walk' || g.time - this.clickAt > 0.8) { this.press |= Button.Move; this.clickAt = g.time; }
    this.mode = 'walk';
  }

  private walk(x: number, z: number) {
    const { g } = this, q = this.goal;
    this.target = 0; this.hover = 0;
    if (!q) { this.stop(); return; }
    const straight = Math.hypot(q.x - x, q.z - z);
    if (straight < q.near || (straight < q.near + 1 && this.arrivedKey === q.key)) {
      if (this.arrivedKey !== q.key) { this.arrivedKey = q.key; this.arrivedAt = g.time; }
      this.toGoal = 0;
      if (q.stay > 0 && g.time - this.arrivedAt > q.stay) { this.done.add(q.key); this.goal = null; }
      if (q.key.startsWith('chest') && this.rng.chance(0.5)) { this.moveTo(q.x, q.z); return; }
      this.stop(); return;
    }
    this.arrivedKey = '';
    // A person who knows the way: asks the same map the Mourner walks by, and clicks on the furthest corner in sight.
    if (this.wayKey !== q.key || g.time >= this.wayAt) { this.wayKey = q.key; this.wayAt = g.time + 0.4; g.nav.requestPath(WAY, x, z, q.x, q.z, BODY); }
    const way = g.nav.path(WAY), pts = way.points, n = way.count;
    let left = n > 0 && Math.hypot(pts[n * 2 - 2]! - q.x, pts[n * 2 - 1]! - q.z) < q.near + 2 ? 0 : -1;
    if (left === 0) for (let i = 0, ax = x, az = z; i < n; i++) { left += Math.hypot(pts[i * 2]! - ax, pts[i * 2 + 1]! - az); ax = pts[i * 2]!; az = pts[i * 2 + 1]!; }
    if (left < 0) {
      this.noRoute = `${q.key} from ${g.level.place} (${x.toFixed(1)}, ${z.toFixed(1)})`;
      if (/^(loot|chest|words|gift|aside)/.test(q.key)) this.done.add(q.key);
      this.goal = null;
      // The map gives no answer from here. Anybody would click somewhere else and try again.
      if (g.time < this.freeUntil) return;
      this.noAnswer++; this.freeUntil = g.time + 0.6; this.wayAt = 0;
      const a = this.rng.range(0, Math.PI * 2); this.moveTo(x + Math.sin(a) * 3, z + Math.cos(a) * 3); return;
    }
    this.noRoute = ''; this.toGoal = left;
    // Held against something: try another way for a moment, as anybody would.
    if (g.time < this.freeUntil) return;
    if (Math.hypot(x - this.walkX, z - this.walkZ) > 0.6) { this.walkX = x; this.walkZ = z; this.walkAt = g.time; }
    else if (g.time - this.walkAt > 1.6) {
      // Lets go of the button and clicks anew: an order she has forgotten about may be holding her.
      this.stuckCount++; this.walkAt = g.time; this.freeUntil = g.time + 0.6; this.mode = 'none';
      const a = this.rng.range(0, Math.PI * 2); this.moveTo(x + Math.sin(a) * 3, z + Math.cos(a) * 3);
      if (this.stuckCount % 3 === 0 && g.ps.stepCharges > 0) this.press |= Button.Step;
      if (/^(loot|chest|words|gift|aside)/.test(q.key) && this.stuckCount % 2 === 0) { this.done.add(q.key); this.goal = null; }
      return;
    }
    // A corner she is already standing on is no place to click: take the next one.
    let from = 0;
    while (from < n - 1 && Math.hypot(pts[from * 2]! - x, pts[from * 2 + 1]! - z) < 0.6) from++;
    let tx = pts[from * 2]!, tz = pts[from * 2 + 1]!;
    for (let i = n - 1; i > from; i--) if (g.nav.lineClear(x, z, pts[i * 2]!, pts[i * 2 + 1]!, BODY * 0.9)) { tx = pts[i * 2]!; tz = pts[i * 2 + 1]!; break; }
    // No further than the edge of the screen.
    const far = Math.hypot(tx - x, tz - z), k = far > 9 ? 9 / far : 1;
    tx = x + (tx - x) * k; tz = z + (tz - z) * k;
    this.moveTo(tx, tz);
  }
}
