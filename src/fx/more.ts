/**
 * What the ten things of data/more.ts look like beyond their warnings: the spot that is left out (the light of a lamp), and how those land that have no older blow to look like.
 * Nothing here has a mesh of its own, so there is nothing to warm. Reads enemies/more.ts.
 */
import { LightFlag } from '../engine/lights.ts';
import { saturate } from '../core/math.ts';
import { MORE } from '../game/data/more.ts';
import { moreMind } from '../game/enemies/more.ts';
import type { Game } from '../game/game.ts';
import { ARC_DEPTH, SkillId, TelegraphShape } from '../game/ids.ts';
import { D } from './decals.ts';
import type { Fx } from './index.ts';
import type { Rgb } from './palette.ts';
import { P, rnd, spread, type Spec } from './particles.ts';
import { dust } from './recipes.ts';
import { FOAM, splash, spray } from './places/weir.ts';

const LAMP: Rgb = [2.3, 1.35, 0.5], LAMP_HOT: Rgb = [3.2, 2.1, 0.95], CHALK: Rgb = [0.95, 1.0, 0.98], STRAW: Rgb = [1.3, 1.0, 0.5];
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
        const out = shape === TelegraphShape.Circle, from = out ? 0.6 : MORE.close.near;
        fx.stamp(D.Shock, x, y, z, out ? r : 9, 0, 1, 0.3, FOAM, 0.7, 0.3, 0.7);
        p.ring(splash, out ? 34 : 56, x, y + 0.1, z, from + 0.3, out ? 5 : 1.2, out ? 3.6 : 2.6, 1.3); p.ring(spray, out ? 14 : 24, x, y + 0.15, z, from + 0.5, out ? 3 : 1, 0.7, 1.2);
        if (!out) for (let i = 0; i < 70 * p.share; i++) { const a = rnd() * 6.2832, d = from + 0.5 + rnd() * 8, q = Math.sin(a), c = Math.cos(a); p.spawn(splash, x + q * d, y + 0.08, z + c * d, -q * 2, 1.2 + rnd(), -c * 2, 1.1, rnd() * 0.12); }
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

  /** The light that is left out of it. After the warnings, so that it lies over the dark of them. */
  frame(g: Game) {
    const fx = this.fx, m = moreMind, here = g.level.bossPhase > 0 && g.time < m.safeTill && g.time >= m.safeFrom;
    this.on = saturate(this.on + (here ? fx.dt * 6 : -fx.dt * 6));
    if (this.on < 0.02) return;
    const k = this.on * (1 + 0.06 * Math.sin(fx.time * 9)), x = m.safeX, z = m.safeZ, e = m.safe - 0.08;
    for (let i = 0; i < 4; i++) { const sx = i === 0 ? 1 : i === 1 ? -1 : 0, sz = i === 2 ? 1 : i === 3 ? -1 : 0; fx.decals.push(D.FireLine, x + sx * e, 0, z + sz * e, 0.11, sz === 0 ? 0 : 1, sz === 0 ? 1 : 0, e, LAMP_HOT, 1.2 * k, 0, 0, i * 0.17); }
    fx.decals.push(D.Glow, x, 0, z, m.safe * 1.35, 0, 1, 0, LAMP, 0.4 * k, 0, 0, 0.3);
    fx.parts.show(P.Beam, LAMP, 0.2 * k, x, 0, z, 0, 1, 0, m.safe * 0.8, 3.6, 0.4); fx.lights.hold(KEY, x, 1.5, z, LAMP, 1.1 * k, 4.4, LightFlag.NoShadow);
  }
}
