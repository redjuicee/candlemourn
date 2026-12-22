/**
 * A simulated player with plain tactics and human limits: it looks five times a second, reacts to a warning
 * after about a quarter of a second, misses some, needs a moment between two skills, sometimes just walks,
 * and only uses the input a hand could give.
 */
import type { EventReader } from '../../src/core/events.ts';
import { Ev } from '../../src/core/events.ts';
import { Corpse, Fighter, Health, Motion, Transform } from '../../src/game/components.ts';
import { Button, type Game } from '../../src/game/game.ts';
import { Side, SkillId, TelegraphShape } from '../../src/game/ids.ts';
import { fighters } from '../../src/game/spatial.ts';

export interface BotOptions {
  /** Skills it may use, by SkillId. */
  use: ReadonlySet<number>;
  /** Share of dodgeable blows it reacts to. */
  care: number;
}
export const ALL = new Set<number>([SkillId.Reap, SkillId.Lance, SkillId.Censer, SkillId.Vigil, SkillId.Snuff, SkillId.Dawnfall, SkillId.Wickstep, SkillId.Chrism]);

const SKILL_BUTTONS = Button.Lance | Button.Censer | Button.Vigil | Button.Snuff | Button.Dawnfall;

interface Warning { x: number; z: number; dx: number; dz: number; size: number; second: number; shape: number; lands: number; seen: number; on: boolean; by: number }

export class Bot {
  readonly stats = { hurt: 0, dealt: 0, bySkill: new Float64Array(40), casts: new Int32Array(40), flame: [] as number[], kills: 0 };
  private readonly g: Game;
  private readonly o: BotOptions;
  private readonly news: EventReader;
  private readonly warnings: Warning[] = Array.from({ length: 24 }, () => ({ x: 0, z: 0, dx: 0, dz: 0, size: 0, second: 0, shape: 0, lands: 0, seen: 0, on: false, by: 0 }));
  private nextLook = 0;
  private awayUntil = 0;
  private hold = 0;
  private nextSkill = 0;
  constructor(g: Game, o: Partial<BotOptions> = {}) { this.g = g; this.o = { use: ALL, care: 0.7, ...o }; this.news = g.events.reader(); }

  /** Call before each step. */
  think() {
    const { g } = this, p = g.player, r = this.news, ev = g.events;
    while (r.next()) {
      const i = r.i;
      if (ev.type[i] === Ev.Telegraph && g.rng.chance(this.o.care)) {
        const w = this.warnings.find((q) => !q.on);
        if (w) Object.assign(w, { x: ev.x[i], z: ev.z[i], dx: ev.dx[i], dz: ev.dz[i], size: ev.v[i], second: ev.y[i], shape: ev.c[i], lands: g.time + ev.w[i]!, seen: g.time + 0.22 + g.rng.next() * 0.12, on: true, by: g.world.ref(ev.a[i]!) });
      } else if (ev.type[i] === Ev.Hit) { if (ev.a[i] === p) this.stats.hurt += ev.v[i]!; else this.stats.dealt += ev.v[i]!; }
      else if (ev.type[i] === Ev.Cast && ev.a[i] === p) this.stats.casts[ev.c[i]!]!++;
      else if (ev.type[i] === Ev.Death && ev.a[i] !== p) this.stats.kills++;
    }
    if (g.tick % 15 === 0) this.stats.flame.push(g.ps.flame);
    if (g.ps.dead) { g.input.held = 0; return; }
    for (const w of this.warnings) if (w.on && (w.lands < g.time || g.world.deref(w.by) < 0 || g.world.has(g.world.deref(w.by), Corpse))) w.on = false;
    if (g.time >= this.nextLook) { this.nextLook = g.time + 0.14 + g.rng.next() * 0.12; this.look(); }
  }

  private can(skill: number) { const { ps } = this.g; return this.o.use.has(skill) && ps.unlocked[skill] === 1 && ps.cooldown[skill]! <= 0 && ps.flame >= ps.cost[skill]!; }
  private press(b: number, x: number, z: number, hold = false) { const { input } = this.g; input.aimX = x; input.aimZ = z; input.hover = 0; input.pressed |= b; if (b & SKILL_BUTTONS) this.nextSkill = this.g.time + 0.55 + this.g.rng.next() * 0.5; if (hold) input.held |= b; }

  private look() {
    const { g } = this, p = g.player, { input, ps } = g, x = Transform.x[p]!, z = Transform.z[p]!;
    if (this.hold > g.time) return;
    input.held &= Button.Move;
    // The crowd, as somebody at a screen would count it.
    const n = fighters.near(x, z, 16);
    let near = -1, nearGap = 99, weak = -1, close = 0, mid = 0, cx = 0, cz = 0;
    for (let i = 0; i < n; i++) {
      const e = fighters.found[i]!;
      if (Fighter.side[e] !== Side.Dead || g.world.has(e, Corpse)) continue;
      const dx = Transform.x[e]! - x, dz = Transform.z[e]! - z, gap = Math.hypot(dx, dz) - Motion.radius[e]!;
      if (gap < nearGap) { nearGap = gap; near = e; }
      if (gap < 2.8) close++;
      if (gap < 7) mid++;
      if (gap < 9) { cx += dx; cz += dz; }
      if (gap < 2.6 && Health.hp[e]! / Health.max[e]! < 0.5 && (weak < 0 || Health.max[e]! > Health.max[weak]!)) weak = e;
    }
    if (near < 0) { input.held = 0; return; }
    const hp = Health.hp[p]! / Health.max[p]!, cl = Math.hypot(cx, cz) || 1;

    if (hp < 0.45 && ps.chrism > 0 && this.o.use.has(SkillId.Chrism)) this.press(Button.Chrism, x, z);
    // Blows about to land here.
    let threat = 0, ax = 0, az = 0;
    for (const w of this.warnings) {
      if (!w.on || w.seen > g.time) continue;
      const dx = x - w.x, dz = z - w.z, d = Math.hypot(dx, dz), along = dx * w.dx + dz * w.dz;
      const inside = w.shape === TelegraphShape.Line ? along >= 0 && along <= w.size && Math.abs(dx * w.dz - dz * w.dx) < w.second + 0.2 : w.shape === TelegraphShape.Cone ? d < w.size + 0.1 && along >= Math.cos(w.second + 0.1) * d : w.shape === TelegraphShape.Ring ? d < w.size && d > w.second : d < w.size + 0.1;
      if (!inside) continue;
      threat++; ax += d > 0.1 ? dx / d : 1; az += d > 0.1 ? dz / d : 0;
    }
    if (threat > 0) {
      const l = Math.hypot(ax, az) || 1;
      if ((threat >= 2 || hp < 0.5) && this.o.use.has(SkillId.Wickstep) && ps.stepCharges > 0) { this.press(Button.Wickstep, x + (ax / l) * 6, z + (az / l) * 6); this.awayUntil = g.time + 0.25; return; }
      if (hp < 0.75 || threat >= 2) { this.press(Button.Move, x + (ax / l) * 4, z + (az / l) * 4); this.awayUntil = g.time + 0.35; return; }
    }
    if (g.time < this.awayUntil) return;
    // Now and then it only looks for a better place to stand, which is what people do most of the time.
    if (close >= 3 && g.rng.chance(0.07)) { const a = g.rng.range(-0.9, 0.9) + Math.atan2(-cx, -cz); this.press(Button.Move, x + Math.sin(a) * 3.5, z + Math.cos(a) * 3.5); this.awayUntil = g.time + g.rng.range(0.35, 0.7); return; }
    if (g.time < this.nextSkill) { this.press(Button.Move, Transform.x[near]!, Transform.z[near]!); return; }
    // Skills, the big ones first, each when it is plainly good.
    if (mid >= 9 && this.can(SkillId.Dawnfall) && ps.flame > 55) { this.press(Button.Dawnfall, x, z); return; }
    if (mid >= 4 && this.can(SkillId.Vigil) && ps.flame > 40) { this.press(Button.Vigil, x + cx / cl, z + cz / cl); return; }
    if (weak >= 0 && this.can(SkillId.Snuff)) { this.press(Button.Snuff, Transform.x[weak]!, Transform.z[weak]!); return; }
    if (close >= 4 && this.can(SkillId.Censer) && ps.flame > 38) { this.press(Button.Censer, x + cx / cl, z + cz / cl, true); this.hold = g.time + 0.3 + g.rng.next() * 0.9; return; }
    if (nearGap > 3 && nearGap < 10 && this.can(SkillId.Lance)) { this.press(Button.Lance, Transform.x[near]!, Transform.z[near]!); return; }
    if (mid >= 4 && this.can(SkillId.Lance) && ps.flame > 62) { this.press(Button.Lance, x + (cx / cl) * 6, z + (cz / cl) * 6); return; }
    this.press(Button.Move, Transform.x[near]!, Transform.z[near]!);
  }
}
