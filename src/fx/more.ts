/**
 * What the ten things of data/more.ts look like beyond their warnings: the spot that is left out (the light of a lamp), and how those land that have no older blow to look like.
 * Nothing here has a mesh of its own, so there is nothing to warm. Reads enemies/more.ts.
 */
import { LightFlag } from '../engine/lights.ts';
import { saturate } from '../core/math.ts';
import { HABITS } from '../game/data/habits.ts';
import { MORE } from '../game/data/more.ts';
import { MoreKind, moreMind } from '../game/enemies/more.ts';
import type { Game } from '../game/game.ts';
import { ARC_DEPTH, SkillId, TelegraphShape } from '../game/ids.ts';
import { D } from './decals.ts';
import type { Fx } from './index.ts';
import type { Rgb } from './palette.ts';
import { P, rnd, spread, type Spec } from './particles.ts';
import { dust, moltenDrop } from './recipes.ts';
import { FOAM, splash, spray } from './places/weir.ts';

const LAMP: Rgb = [2.3, 1.35, 0.5], LAMP_HOT: Rgb = [3.2, 2.1, 0.95], CHALK: Rgb = [0.95, 1.0, 0.98], STRAW: Rgb = [1.3, 1.0, 0.5], WAX_RUNS: Rgb = [1.5, 0.95, 0.4];
const powder: Spec = { ...dust, color: [1.45, 1.45, 1.38], life: 0.95, size: 0.12, end: 0.5, cover: 0.3, drag: 2.8 };
const envelope: Spec = { kind: P.Straw, color: [1.25, 1.18, 1], life: 1.5, size: 0.17, end: 0.16, gravity: 2.2, drag: 2, spin: 6, cover: 0.95, vary: 0.35, wobble: 0.8, soft: 0.05 };
/** Key of the light over the spot that is left out. */
const KEY = 93500;

export class MoreFx {
  private readonly fx: Fx; private on = 0;
  constructor(fx: Fx) { this.fx = fx; }

  /** How hot the edges of its warnings glow, or 0: that is for the others to say. Half the floor at once is a lot of heat. */
  heat(skill: number): number {
    if (skill < SkillId.OsmerTrail || skill > SkillId.PerrinTracks) return 0;
    return skill === SkillId.OsmerLamps || skill === SkillId.HesterClose ? 0.35 : skill === SkillId.HesterBoat || skill === SkillId.HarveyFlail ? 0.45 : skill === SkillId.PerrinAcross ? 0.7 : 0.85;
  }

  /** True when it was one of those that look like nothing older. `wide`: half the width of a line, or half an angle. */
  blow(skill: number, shape: number, x: number, y: number, z: number, dx: number, dz: number, r: number, wide: number): boolean {
    const fx = this.fx, p = fx.parts;
    switch (skill) {
      case SkillId.HesterClose: {
        // In from everywhere, or up from round her.
        if (shape === TelegraphShape.Line) { for (let i = 0; i < r * 5 * p.share; i++) { const d = rnd() * r, off = spread(wide); p.spawn(i % 4 ? splash : spray, x + dx * d + dz * off, y + 0.08, z + dz * d - dx * off, spread(0.8), 1.4 + rnd(), spread(0.8), 1.1, rnd() * 0.12); } return true; }
        fx.stamp(D.Shock, x, y, z, r, 0, 1, 0.3, FOAM, 0.7, 0.3, 0.7); p.ring(splash, 34, x, y + 0.1, z, 0.9, 5, 3.6, 1.3); p.ring(spray, 14, x, y + 0.15, z, 1.1, 3, 0.7, 1.2);
        return true;
      }
      case SkillId.HarveyRound: {
        if (shape === TelegraphShape.Circle) { fx.field?.straw(x, y, z, 40, 1.6, 0, 0, 3.2); fx.stamp(D.Shock, x, y, z, r, 0, 1, 0.3, STRAW, 0.5, 0.25, 0.6); return true; }
        const mid = r - ARC_DEPTH / 2, yaw = Math.atan2(dx, dz);
        for (let k = -1; k <= 1; k++) { const a = yaw + k * wide * 0.62, q = Math.sin(a), c = Math.cos(a); fx.field?.straw(x + q * mid, y, z + c * mid, 9, 0.8, c * 2.4, -q * 2.4); }
        return true;
      }
      case SkillId.HarveyFlail: {
        // The swipple comes down along the whole of that side.
        for (let k = 0; k < 9; k++) { const a = Math.atan2(dx, dz) + spread(1.35), d = 1.2 + rnd() * (r - 2.5), q = Math.sin(a), c = Math.cos(a); fx.field?.straw(x + q * d, y, z + c * d, 6, 0.7, q, c, 2.6); }
        fx.stamp(D.Shock, x + dx * 3, y, z + dz * 3, 4, 0, 1, 0.3, STRAW, 0.45, 0.25, 0.45);
        return true;
      }
      case SkillId.AllbrightStatues: case SkillId.AllbrightNine: {
        if (skill === SkillId.AllbrightNine && shape === TelegraphShape.Line) return false;
        if (shape !== TelegraphShape.Ring) { fx.stamp(D.Shock, x, y, z, r * 1.1, 0, 1, 0.3, CHALK, 0.8, 0.2, 0.4); p.ring(powder, 14, x, y + 0.12, z, 0.3, 2.2, 0.6); return true; }
        p.ring(powder, 30, x, y + 0.12, z, MORE.statues.still + 0.4, 2.4, 0.5); fx.stamp(D.Shock, x, y, z, r, 0, 1, 0.25, CHALK, 0.6, 0.2, 0.45);
        return true;
      }
      case SkillId.PerrinAcross:
        for (let i = 0; i < 11 * p.share + 3; i++) { const d = rnd() * r, off = spread(wide * 0.8); p.spawn(i % 3 ? envelope : powder, x + dx * d + dz * off, y + 0.25 + rnd() * 0.4, z + dz * d - dx * off, dx * 5, 1.3, dz * 5, 1, d * 0.01); }
        return true;
      default: return false;
    }
  }

  /** The two habits of the later nights (data/habits.ts): the yoke goes round, and the river comes out of a coat. */
  habit(skill: number, shape: number, x: number, y: number, z: number, dx: number, dz: number, r: number, wide: number): boolean {
    const p = this.fx.parts;
    if (skill === SkillId.TallowLunge && shape === TelegraphShape.Ring) {
      const mid = (HABITS.yoke.inner + r) / 2;
      this.fx.stamp(D.Shock, x, y, z, r, 0, 1, 0.3, WAX_RUNS, 0.55, 0.25, 0.4); p.ring(dust, 16, x, y + 0.12, z, mid, 1.4, 0.4, 0.9); p.ring(moltenDrop, 14, x, y + 0.7, z, mid, 1.8, 1.4);
      return true;
    }
    if (skill === SkillId.DrownedSlap && shape === TelegraphShape.Line) {
      for (let i = 0; i < 22 * p.share + 4; i++) { const d = 0.5 + rnd() * (r - 0.7), off = spread(wide * 0.8); p.spawn(i % 3 ? splash : spray, x + dx * d + dz * off, y + 0.1, z + dz * d - dx * off, dx * 2.4, 1.2 + rnd(), dz * 2.4, 1, d * 0.035); }
      return true;
    }
    return false;
  }

  /** The boat itself: a dark shape as wide as its way, a lantern at the bow, and the water opening on both sides of it. It is where the floor is hit just now, and goes through without stopping. */
  private boat(g: Game) {
    const m = moreMind, B = MORE.boat, fx = this.fx, p = fx.parts; if (m.kind !== MoreKind.Boat || g.level.bossPhase <= 0) return;
    const deep = (B.floor * 2) / B.rows, w = -B.floor + ((g.time - m.from - B.warn) / B.each + 0.5) * deep; if (w < -B.floor - 5 || w > B.floor + 5) return;
    const k = saturate((B.floor + 4 - Math.abs(w)) / 3), x = m.cx + m.uz * m.ax + m.ux * w, z = m.cz - m.ux * m.ax + m.uz * w;
    for (let i = 0; i < 4; i++) fx.decals.push(D.Dark, x - m.ux * i * 1.25, 0, z - m.uz * i * 1.25, i === 0 ? 1.1 : 1.75, 0, 1, 0, LAMP, 0, 0.8 * k, 0);
    p.show(P.Glow, LAMP_HOT, 0.8 * k, x, 1.7, z, 0, 1, 0, 0.5, 0.5, 0.2); fx.lights.hold(KEY + 1, x, 1.7, z, LAMP, 3 * k, 6, LightFlag.NoShadow);
    for (let side = -1; side <= 1; side += 2) for (let i = 0; i < 2; i++) { const out = side * (1.1 + rnd() * 0.6), back = rnd() * 1.4; p.spawn(i ? spray : splash, x + m.uz * out - m.ux * back, 0.12, z - m.ux * out - m.uz * back, m.uz * side * 2.4 + m.ux, 1.6 + rnd(), -m.ux * side * 2.4 + m.uz, 1.1); }
  }
  /** Miss Allbright has a piece of chalk: strokes in each of her nine squares, so that one can count along, and two feet where somebody is to stand still. */
  private chalk(g: Game) {
    const over = this.fx.over, m = moreMind, N = MORE.nine;
    if (g.level.bossPhase <= 0) return;
    if (m.kind === MoreKind.Nine) {
      for (let i = 0; i < 9 && i < m.n; i++) {
        const t = g.time - m.from - i * N.every, k = Math.min(saturate(t * 5), saturate((N.warn + 0.7 - t) * 2)); if (k <= 0) continue;
        over.push(D.Chalk, m.ax + ((i % 3) - 1) * N.size, 0, m.az + ((i / 3 | 0) - 1) * N.size, 0.55, 0, 1, i + 1, CHALK, 0.95 * k, k, 1, i * 0.13);
      }
    } else if (m.kind === MoreKind.Statues && g.time < m.hold) {
      const k = saturate((g.time - m.hold + MORE.statues.warn) * 8);
      over.push(D.Chalk, m.ax, 0, m.az, 0.62, Math.SQRT1_2, Math.SQRT1_2, 0, CHALK, 1.1 * k, k, 1, 0.2);
      for (let q = -1; q <= 1; q += 2) over.push(D.Print, m.ax + 0.13 * q, 0, m.az - 0.13 * q, 0.24, Math.SQRT1_2, Math.SQRT1_2, 0, CHALK, 1.1 * k, k, 0, 0.4);
    }
  }

  /** The light that is left out of it. After the warnings, so that it lies over the dark of them. */
  frame(g: Game) {
    this.chalk(g); this.boat(g);
    const fx = this.fx, m = moreMind, here = g.level.bossPhase > 0 && g.time < m.safeTill && g.time >= m.safeFrom;
    this.on = saturate(this.on + (here ? fx.dt * 6 : -fx.dt * 6));
    if (this.on < 0.02) return;
    const k = this.on * (1 + 0.06 * Math.sin(fx.time * 9)), x = m.safeX, z = m.safeZ, e = m.safe - 0.08;
    for (let i = 0; i < 4; i++) { const sx = i === 0 ? 1 : i === 1 ? -1 : 0, sz = i === 2 ? 1 : i === 3 ? -1 : 0; fx.decals.push(D.FireLine, x + sx * e, 0, z + sz * e, 0.11, sz === 0 ? 0 : 1, sz === 0 ? 1 : 0, e, LAMP_HOT, 1.2 * k, 0, 0, i * 0.17); }
    fx.decals.push(D.Glow, x, 0, z, m.safe * 1.35, 0, 1, 0, LAMP, 0.4 * k, 0, 0, 0.3);
    fx.parts.show(P.Beam, LAMP, 0.2 * k, x, 0, z, 0, 1, 0, m.safe * 0.8, 3.6, 0.4); fx.lights.hold(KEY, x, 1.5, z, LAMP, 1.1 * k, 4.4, LightFlag.NoShadow);
  }
}
