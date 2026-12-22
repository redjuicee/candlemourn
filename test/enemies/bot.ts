import { Ev } from '../../src/core/events.ts';
import { Brain, Corpse, Health, Motion, Transform } from '../../src/game/components.ts';
import { damage } from '../../src/game/damage.ts';
import { ModelId } from '../../src/game/ids.ts';
import { inShape } from '../../src/game/enemies/index.ts';
import type { Puppet } from './util.ts';

export interface BotOptions {
  /** Damage per second when next to a target and not dodging. */
  dps: number;
  /** Seconds before it reacts to something on the floor. */
  reaction: number;
  /** Goes and stands by dark lamps. */
  lamps?: boolean;
  dash?: boolean;
}

/**
 * A plain player: sees a shape on the floor, waits a human moment, walks to the nearest floor that will be safe,
 * steps through with the dodge if walking will not do, and otherwise hits what is in reach.
 */
export function fightBot(a: Puppet, o: BotOptions) {
  const { g, p } = a, SPEED = 5.4, REACH = 2.3;
  const tel: { by: number; kind: number; x: number; z: number; dx: number; dz: number; r: number; s: number; at: number; seen: number }[] = [];
  let swing = 0, charges = 2, recharge = 0, dashUntil = 0, dx = 0, dz = 0;
  const events = g.events.reader();
  const danger = (x: number, z: number, from: number, until: number) => {
    let n = 0;
    for (const t of tel) if (t.seen <= g.time && t.at >= from && t.at <= until && near(t, x, z)) n++;
    return n;
  };
  // Keeps a little margin: a person does not stand on the line.
  const near = (t: (typeof tel)[number], x: number, z: number) => {
    const m = 0.25;
    return inShape(t.kind, t.x, t.z, t.dx, t.dz, t.r, t.s, x, z) || inShape(t.kind, t.x, t.z, t.dx, t.dz, t.r, t.s, x + m, z) || inShape(t.kind, t.x, t.z, t.dx, t.dz, t.r, t.s, x - m, z) || inShape(t.kind, t.x, t.z, t.dx, t.dz, t.r, t.s, x, z + m) || inShape(t.kind, t.x, t.z, t.dx, t.dz, t.r, t.s, x, z - m);
  };
  return () => {
    while (events.next()) {
      const k = events.i, e = g.events;
      if (e.type[k] === Ev.Telegraph) tel.push({ by: e.a[k]!, kind: e.c[k]!, x: e.x[k]!, z: e.z[k]!, dx: e.dx[k]!, dz: e.dz[k]!, r: e.v[k]!, s: e.y[k]!, at: g.time + e.w[k]!, seen: g.time + o.reaction });
      if (e.type[k] === Ev.TelegraphEnd) for (let i = tel.length - 1; i >= 0; i--) if (tel[i]!.by === e.a[k]) tel.splice(i, 1);
    }
    for (let i = tel.length - 1; i >= 0; i--) if (tel[i]!.at < g.time - 0.02) tel.splice(i, 1);
    if (g.ps.dead || g.level.state !== 'playing') { Motion.vx[p] = Motion.vz[p] = 0; return; }
    if (charges < 2 && (recharge += 1 / 60) > 4) { charges++; recharge = 0; }
    Motion.ghost[p] = g.time < dashUntil ? 1 : 0;
    if (g.time < dashUntil) { Motion.vx[p] = dx * 18; Motion.vz[p] = dz * 18; return; }

    const x = Transform.x[p]!, z = Transform.z[p]!, boss = g.world.deref(g.level.boss);
    // What to hit: whatever is in reach, or the boss, or the nearest.
    let target = boss, best = boss >= 0 ? Math.hypot(Transform.x[boss]! - x, Transform.z[boss]! - z) - 1 : 1e9;
    const q = g.world.query(Brain);
    for (let i = 0; i < q.count; i++) { const e = q.ids[i]!, d = Math.hypot(Transform.x[e]! - x, Transform.z[e]! - z); if (!g.world.has(e, Corpse) && d < best && (d < REACH || boss < 0)) { best = d; target = e; } }
    let wx = 0, wz = 0;
    // Where to be.
    if (danger(x, z, g.time, g.time + 1.4)) {
      let score = -1e9;
      for (let i = 0; i < 24; i++) for (let r = 0.4; r <= 6; r += 0.4) {
        const t = (i / 24) * Math.PI * 2, cx = x + Math.sin(t) * r, cz = z + Math.cos(t) * r;
        if (!g.nav.free(cx, cz, 0.4)) continue;
        const arrive = g.time + r / SPEED, bad = danger(cx, cz, arrive - 0.05, g.time + 1.4), way = danger(x + Math.sin(t) * r * 0.5, z + Math.cos(t) * r * 0.5, g.time, arrive - r / SPEED / 2);
        // Not through him: he is as wide as a door.
        const along = boss >= 0 ? Math.max(0, Math.min(r, (Transform.x[boss]! - x) * Math.sin(t) + (Transform.z[boss]! - z) * Math.cos(t))) : 0;
        if (boss >= 0 && Math.hypot(x + Math.sin(t) * along - Transform.x[boss]!, z + Math.cos(t) * along - Transform.z[boss]!) < 1.4 && along > 0.05) continue;
        const s = -bad * 10 - way * 6 - r - (target >= 0 ? Math.hypot(Transform.x[target]! - cx, Transform.z[target]! - cz) * 0.3 : 0);
        if (s > score) { score = s; wx = Math.sin(t); wz = Math.cos(t); }
      }
      // Too late to walk out of it.
      if (o.dash !== false && charges > 0 && danger(x, z, g.time, g.time + 0.2) > 0) {
        charges--; dashUntil = g.time + 0.25; dx = wx; dz = wz; Health.invuln[p] = g.time + 0.33;
        Motion.vx[p] = dx * 18; Motion.vz[p] = dz * 18; swing = 0.25;
        return;
      }
    } else {
      let lamp = -1;
      if (o.lamps !== false && g.level.bossPhase === 2) { let bd = 1e9; g.level.arenaLamps.forEach((l, i) => { const d = Math.hypot(l.x - x, l.z - z); if (!l.lit && d < bd) { bd = d; lamp = i; } }); }
      const tx = lamp >= 0 ? g.level.arenaLamps[lamp]!.x : target >= 0 ? Transform.x[target]! : x, tz = lamp >= 0 ? g.level.arenaLamps[lamp]!.z : target >= 0 ? Transform.z[target]! : z;
      const d = Math.hypot(tx - x, tz - z), stop = lamp >= 0 ? 1.2 : REACH - 0.2 + (target === boss ? 0.8 : 0);
      if (d > stop) { wx = (tx - x) / d; wz = (tz - z) / d; if (danger(x + wx, z + wz, g.time, g.time + 1.2)) wx = wz = 0; }
      if (target >= 0 && best < REACH && (swing -= 1 / 60) <= 0) {
        swing = 0.5;
        const m = target === boss ? 1 : 1;
        damage(g, target, p, o.dps * 0.5 * m, 0, 0, 0, target === boss ? 0 : 3);
        for (let i = 0, hit = 0; i < q.count && hit < 3; i++) { const e = q.ids[i]!; if (e !== target && !g.world.has(e, Corpse) && Math.hypot(Transform.x[e]! - x, Transform.z[e]! - z) < REACH) { hit++; damage(g, e, p, o.dps * 0.5, 0, 0, 0, 3); } }
      }
      if (swing > 0.25 && lamp < 0) { wx *= 0.2; wz *= 0.2; }
    }
    Motion.vx[p] = wx * SPEED; Motion.vz[p] = wz * SPEED;
    if (target >= 0) Transform.rot[p] = Math.atan2(Transform.x[target]! - x, Transform.z[target]! - z);
  };
}
void ModelId;
