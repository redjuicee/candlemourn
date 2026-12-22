import type { Game, System } from '../../game/game.ts';
import type { Simulation } from '../../game/run.ts';
import { Ev, HitFlag } from '../../core/events.ts';
import { Corpse, Loot, Model, Projectile, Transform, Zone } from '../../game/components.ts';
import { burn, damage, spawnFighter, stun } from '../../game/damage.ts';
import { clipLength, play } from '../../game/anim.ts';
import { Clip, ModelId, Side, SkillId, TelegraphShape, UiSound } from '../../game/ids.ts';

/** Stand-in for the game's own systems: moves shots, ages zones, and runs a timed list of actions. */
export interface Demo { seconds: number; lantern?: number; flame?: number; focus?: readonly [number, number]; build(s: Script, g: Game): void }

export class Script implements System {
  readonly name = 'script';
  time = 0; length = 3; lantern = 1; focus = new Float32Array([20, 20]);
  private list: { t: number; run: () => void }[] = [];
  private every: ((dt: number) => void)[] = [];
  at(t: number, run: () => void) { this.list.push({ t, run }); }
  each(run: (dt: number) => void) { this.every.push(run); }

  restart(sim: Simulation, g: Game, d: Demo) {
    g.world.reset(); this.list = []; this.every = []; this.time = 0; this.length = d.seconds; this.lantern = d.lantern ?? 1;
    this.focus[0] = d.focus?.[0] ?? 20; this.focus[1] = d.focus?.[1] ?? 20;
    g.home.bundle = null; g.home.talking = 0; delete g.dungeon.home;
    g.level.bossPhase = 0; g.level.boss = 0; g.ps.flame = d.flame ?? 80; g.ps.dead = false;
    for (const l of g.level.lamps) { l.lit = false; l.progress = 0; } for (const l of g.level.arenaLamps) l.lit = false;
    clipLength[ModelId.Mourner]![Clip.censer] = 0.6; clipLength[ModelId.Mourner]![Clip.snuff] = 0.8; clipLength[ModelId.Mourner]![Clip.dawnfall] = 1.2;
    for (let i = 1; i < 7; i++) { clipLength[i]![Clip.attack] = 1.5; clipLength[i]![Clip.attack2] = 1.8; }
    g.player = spawnFighter(g, ModelId.Mourner, Side.Mourner, 20, 20, Math.PI, 100, 0.4, 1);
    d.build(this, g);
    void sim;
  }

  step(g: Game, dt: number) {
    this.time += dt;
    for (const a of this.list) if (a.t <= this.time && a.t > this.time - dt) a.run();
    for (const f of this.every) f(dt);
    const { world } = g, shots = world.query(Projectile, Transform), zones = world.query(Zone, Transform), corpses = world.query(Corpse, Transform), loot = world.query(Loot, Transform);
    for (let i = shots.count - 1; i >= 0; i--) {
      const e = shots.ids[i]!;
      Transform.x[e] = Transform.x[e]! + Projectile.vx[e]! * dt; Transform.z[e] = Transform.z[e]! + Projectile.vz[e]! * dt;
      if (Projectile.skill[e] === SkillId.WaxLob) { Projectile.vy[e] = Projectile.vy[e]! - 12 * dt; Transform.y[e] = Math.max(0, Transform.y[e]! + Projectile.vy[e]! * dt); }
      Projectile.life[e] = Projectile.life[e]! - dt;
      if (Projectile.life[e]! > 0) continue;
      g.events.emit(Ev.ProjectileEnd, e, -1, Projectile.skill[e]!);
      if (Projectile.skill[e] === SkillId.WaxLob) { g.events.emit(Ev.Impact, -1, -1, SkillId.WaxLob, Transform.x[e]!, 0, Transform.z[e]!, 1.4); zone(g, SkillId.WaxPuddle, Side.Dead, Transform.x[e]!, Transform.z[e]!, 1.4, 4); }
      world.kill(e);
    }
    for (let i = zones.count - 1; i >= 0; i--) { const e = zones.ids[i]!; Zone.life[e] = Zone.life[e]! - dt; if (Zone.life[e]! <= 0) world.kill(e); }
    for (let i = corpses.count - 1; i >= 0; i--) { const e = corpses.ids[i]!; Corpse.t[e] = Corpse.t[e]! + dt; Model.dissolve[e] = Math.max(0, (Corpse.t[e]! - Corpse.hold[e]!) / 0.8); if (Model.dissolve[e]! >= 1) world.kill(e); }
    for (let i = 0; i < loot.count; i++) { const e = loot.ids[i]!; Loot.age[e] = Loot.age[e]! + dt; }
  }
}

const foe = (g: Game, m: number, x: number, z: number, hp = 200) => { const e = spawnFighter(g, m, Side.Dead, x, z, Math.atan2(20 - x, 20 - z), hp, 0.4, 1); return e; };
function cast(g: Game, e: number, skill: number, clip: number, dx: number, dz: number, reach = 0) {
  play(e, clip, 1, 0.05, clip === Clip.censer, true); Transform.rot[e] = Math.atan2(dx, dz);
  const i = g.events.emit(Ev.Cast, e, -1, skill, Transform.x[e]!, 0, Transform.z[e]!, reach); g.events.dx[i] = dx; g.events.dz[i] = dz;
}
function shoot(g: Game, skill: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number) {
  const e = g.world.spawn(); g.world.add(e, Transform); g.world.add(e, Projectile);
  Transform.x[e] = Transform.px[e] = x; Transform.y[e] = Transform.py[e] = y; Transform.z[e] = Transform.pz[e] = z;
  Projectile.skill[e] = skill; Projectile.vx[e] = vx; Projectile.vy[e] = vy; Projectile.vz[e] = vz; Projectile.life[e] = life;
}
function zone(g: Game, skill: number, side: number, x: number, z: number, r: number, life: number, len = 0, dx = 0, dz = 1) {
  const e = g.world.spawn(); g.world.add(e, Transform); g.world.add(e, Zone);
  Transform.x[e] = Transform.px[e] = x; Transform.z[e] = Transform.pz[e] = z;
  Zone.skill[e] = skill; Zone.side[e] = side; Zone.radius[e] = r; Zone.life[e] = Zone.max[e] = life; Zone.len[e] = len; Zone.dx[e] = dx; Zone.dz[e] = dz;
}
function warn(g: Game, e: number, shape: number, x: number, z: number, dx: number, dz: number, r: number, seconds: number) {
  const i = g.events.emit(Ev.Telegraph, e, -1, shape, x, 0, z, r); g.events.dx[i] = dx; g.events.dz[i] = dz; g.events.w[i] = seconds;
}
function drop(g: Game, x: number, z: number, rarity: number, slot: number) {
  const e = g.world.spawn(); g.world.add(e, Transform); g.world.add(e, Loot);
  Transform.x[e] = Transform.px[e] = x; Transform.z[e] = Transform.pz[e] = z; Loot.rarity[e] = rarity; Loot.slot[e] = slot;
  g.events.emit(Ev.LootDrop, e, -1, rarity, x, 0, z);
}
const crowd = (g: Game, n: number, r0: number, r1: number, hp = 200) => { const out: number[] = []; for (let i = 0; i < n; i++) { const a = i * 2.399, r = r0 + (r1 - r0) * Math.sqrt((i + 0.5) / n); out.push(foe(g, i % 9 === 8 ? ModelId.Chandler : i % 5 === 4 ? ModelId.Wickhound : i % 2 ? ModelId.TallowedB : ModelId.TallowedA, 20 + Math.cos(a) * r, 20 + Math.sin(a) * r, hp)); } return out; };

/** A Late House with no walls: a door, a hearth and somebody at a pot. */
function homely(g: Game) {
  const at = (x: number, z: number) => ({ x, z, rot: 0, place: 'house' as const }), far = at(200, 200);
  g.dungeon.home = { room: 0, mat: at(16, 18), door: at(16, 16.6), hearth: at(18, 16.4), pegs: far, coats: far, people: [far, far, far, far, at(22, 17.6)], stand: [far, far, far, far, at(22.6, 18.6)], doors: [at(20, 16.6)] };
  g.home.talking = 0;
}

export const demos: Record<string, Demo> = {
  room: { seconds: 4, build(_s, g) { crowd(g, 7, 2.5, 5); } },
  reap: { seconds: 2, build(s, g) {
    const foes = [foe(g, 1, 19, 18.2), foe(g, 2, 20.4, 17.9), foe(g, 1, 21.4, 18.6)];
    const hit = (f: number, push: number) => { for (const e of foes) damage(g, e, g.player, 14 + push, f, 0, -1, 0.2); };
    s.at(0.1, () => cast(g, g.player, SkillId.Reap, Clip.reap1, 0, -1, 2.6)); s.at(0.28, () => hit(0, 0));
    s.at(0.6, () => cast(g, g.player, SkillId.Reap, Clip.reap2, 0, -1, 2.6)); s.at(0.78, () => hit(HitFlag.Crit, 9));
    s.at(1.1, () => cast(g, g.player, SkillId.Reap, Clip.reap3, 0, -1, 2.8)); s.at(1.4, () => { hit(HitFlag.Heavy, 25); g.events.emit(Ev.Impact, g.player, -1, SkillId.Reap, 20, 0, 18.6, 2.4); });
  } },
  lance: { seconds: 2.5, focus: [20, 18], build(s, g) {
    const a = foe(g, 1, 20, 16.4), b = foe(g, 2, 20.2, 14.8); Transform.z[g.player] = 22.5;
    s.at(0.1, () => cast(g, g.player, SkillId.Lance, Clip.lance, 0, -1, 14)); s.at(0.3, () => shoot(g, SkillId.Lance, 20, 0, 21.9, 0, 0, -17, 0.47));
    s.at(0.62, () => { damage(g, a, g.player, 22, 0, 0, -1, 1); burn(g, a, g.player, 6, 3); }); s.at(0.72, () => { damage(g, b, g.player, 22, 0, 0, -1, 1); burn(g, b, g.player, 6, 3); });
  } },
  burning: { seconds: 3, build(s, g) { s.at(0.05, () => { for (const e of [foe(g, 1, 18, 19), foe(g, 3, 20.6, 17.8), foe(g, 5, 22.5, 18.5), foe(g, 4, 18.8, 21.8)]) burn(g, e, g.player, 5, 6); }); } },
  censer: { seconds: 2.4, build(s, g) { crowd(g, 6, 3, 3.6); s.at(0.1, () => cast(g, g.player, SkillId.Censer, Clip.censer, 0, -1, 2.8)); s.at(1.9, () => play(g.player, Clip.idle, 1, 0.1, true)); } },
  vigil: { seconds: 5, build(s, g) { crowd(g, 6, 3.4, 4.6); s.at(0.1, () => cast(g, g.player, SkillId.Vigil, Clip.vigil, 0, -1)); s.at(0.45, () => { g.events.emit(Ev.Impact, -1, -1, SkillId.Vigil, 20.9, 0, 18.6, 3.2); zone(g, SkillId.Vigil, 0, 20.9, 18.6, 3.2, 3.4); }); } },
  snuff: { seconds: 2.2, build(s, g) { const e = foe(g, 2, 20, 18.2, 20); foe(g, 1, 21.8, 18); s.at(0.1, () => cast(g, g.player, SkillId.Snuff, Clip.snuff, 0, -1, 2.2)); s.at(0.52, () => { g.events.emit(Ev.Impact, -1, -1, SkillId.Snuff, 20, 0, 18.3, 1.7); damage(g, e, g.player, 60, HitFlag.Heavy, 0, -1, 2); }); } },
  dawnfall: { seconds: 3.4, flame: 100, build(s, g) { const c = crowd(g, 22, 2, 7, 60); s.at(0.1, () => cast(g, g.player, SkillId.Dawnfall, Clip.dawnfall, 0, -1, 7)); s.at(0.7, () => { g.events.emit(Ev.Impact, g.player, -1, SkillId.Dawnfall, 20, 0, 20, 7); g.ps.flame = 0; c.forEach((e, i) => damage(g, e, g.player, i % 3 ? 90 : 40, HitFlag.Heavy, (Transform.x[e]! - 20) / 7, (Transform.z[e]! - 20) / 7, 4)); }); } },
  wickstep: { seconds: 2.4, build(s, g) { crowd(g, 6, 2.5, 4.5); Transform.x[g.player] = 17.6; Transform.z[g.player] = 21.2; const l = Math.hypot(4.8, -2.4), dx = 4.8 / l, dz = -2.4 / l;
    s.at(0.1, () => { cast(g, g.player, SkillId.Wickstep, Clip.dash, dx, dz, 4.5); zone(g, SkillId.Wickstep, 0, 17.6, 21.2, 0.45, 2, 4.5, dx, dz); });
    s.each((dt) => { if (s.time > 0.1 && s.time < 0.3) { Transform.x[g.player] = Transform.x[g.player]! + dx * 22.5 * dt; Transform.z[g.player] = Transform.z[g.player]! + dz * 22.5 * dt; } }); } },
  heal: { seconds: 2.5, build(s, g) { s.at(0.1, () => { cast(g, g.player, SkillId.Chrism, Clip.drink, 0, 1); g.events.emit(Ev.Heal, -1, -1, 0, 20, 1, 20, 45); }); s.at(1.3, () => g.events.emit(Ev.LevelUp, -1, -1, 0, 0, 0, 0, 3)); } },
  hurt: { seconds: 1.6, build(s, g) { const a = foe(g, 1, 20.9, 18.7), h = foe(g, 3, 18.6, 19.4); s.at(0.1, () => cast(g, a, SkillId.TallowSwipe, Clip.attack, -0.57, 0.82, 1.7)); s.at(0.6, () => damage(g, g.player, a, 8, 0, -0.57, 0.82, 0.2)); s.at(0.35, () => cast(g, h, SkillId.HoundLeap, Clip.attack, 0.92, 0.39, 1.5)); s.at(0.85, () => damage(g, g.player, h, 11, 0, 0.92, 0.39, 0.2)); } },
  waxlob: { seconds: 4.4, build(s, g) { const c = foe(g, ModelId.Chandler, 17, 17); s.at(0.05, () => { cast(g, c, SkillId.WaxLob, Clip.attack, 0.7, 0.7); warn(g, c, TelegraphShape.Circle, 21.2, 20.6, 0, 1, 1.4, 1.4); }); s.at(0.6, () => shoot(g, SkillId.WaxLob, 17.4, 1.5, 17.4, 4.6, 4.2, 3.9, 0.84)); s.at(2.4, () => cast(g, c, SkillId.LadleSwipe, Clip.attack2, 0.7, 0.7, 2)); } },
  warnings: { seconds: 2, build(s, g) { const t = foe(g, 5, 16.5, 17), o = foe(g, 6, 22.5, 16.5), h = foe(g, 3, 17, 22.5); s.at(0.05, () => { warn(g, t, TelegraphShape.Circle, 18, 18.4, 0, 1, 1.9, 1.5); warn(g, o, TelegraphShape.Cone, 22.5, 16.5, -0.3, 0.95, 4.2, 1.5); warn(g, h, TelegraphShape.Line, 17, 22.5, 1, -0.05, 6, 1.5); warn(g, o, TelegraphShape.Ring, 25.4, 21, 0, 1, 2, 1.5); }); } },
  tollman: { seconds: 5, build(s, g) { const t = foe(g, 5, 20, 16.4); s.at(0.05, () => { cast(g, t, SkillId.TollSlam, Clip.attack, 0, 1, 3); warn(g, t, TelegraphShape.Circle, 20, 18.8, 0, 1, 2.8, 0.95); }); s.at(1, () => { g.events.emit(Ev.Impact, t, -1, SkillId.TollSlam, 20, 0, 18.8, 2.8); stun(g, t, 1.5); }); s.at(2.9, () => cast(g, t, SkillId.TollSweep, Clip.attack2, 0, 1, 3.6)); s.at(3.6, () => damage(g, t, g.player, 30, HitFlag.Blocked, 0, -1, 0)); s.at(4, () => damage(g, t, g.player, 900, HitFlag.Heavy, 0, -1, 1)); } },
  deaths: { seconds: 2.4, build(s, g) { const c = [foe(g, 1, 18.6, 18.4, 10), foe(g, 2, 20.6, 17.6, 10), foe(g, 3, 22.2, 18.8, 10), foe(g, 4, 18, 20.6, 10)]; c.forEach((e, i) => s.at(0.1 + i * 0.12, () => damage(g, e, g.player, 30, HitFlag.Heavy, (Transform.x[e]! - 20) / 3, (Transform.z[e]! - 20) / 3, 1))); } },
  loot: { seconds: 3, build(s, g) { s.at(0.1, () => { drop(g, 18.4, 18.6, 0, 0); drop(g, 20, 17.8, 1, 1); drop(g, 21.8, 18.4, 2, 2); drop(g, 22.4, 20.4, 1, 3); }); } },
  lamp: { seconds: 4.4, focus: [9.5, 9.5], build(s, g) { Transform.x[g.player] = 9.3; Transform.z[g.player] = 8.6; const l = g.level.lamps[0]!; s.each((dt) => { if (!l.lit) { l.progress = Math.min(1, l.progress + dt / 1.5); if (l.progress >= 1) { l.lit = true; g.events.emit(Ev.BrazierLit, -1, -1, 0, l.x, 0, l.z); } } }); s.at(3.2, () => { l.lit = false; l.progress = 0; g.events.emit(Ev.BrazierOut, -1, -1, 0, l.x, 0, l.z); }); } },
  osmer1: { seconds: 4.6, build(s, g) { const o = foe(g, 6, 20, 15.8, 4000); g.level.boss = g.world.ref(o); g.level.bossPhase = 1;
    s.at(0.1, () => { cast(g, o, SkillId.OsmerSweep, Clip.attack, 0, 1, 5.5); warn(g, o, TelegraphShape.Cone, 20, 15.8, 0, 1, 5.5, 0.8); });
    s.at(1.6, () => { cast(g, o, SkillId.OsmerFloor, Clip.attack2, 0, 1); warn(g, o, TelegraphShape.Circle, 20, 17.2, 0, 1, 4.4, 1.1); }); s.at(2.7, () => g.events.emit(Ev.Impact, o, -1, SkillId.OsmerFloor, 20, 0, 17.2, 4.4));
    s.at(3.4, () => { cast(g, o, SkillId.OsmerReach, Clip.reach, 0, 1, 8); warn(g, o, TelegraphShape.Line, 20, 15.8, 0, 1, 8, 0.6); }); } },
  osmer2: { seconds: 5, build(s, g) { const o = foe(g, 6, 20, 17, 4000); g.level.boss = g.world.ref(o); g.level.bossPhase = 1; for (const l of g.level.arenaLamps) l.lit = true;
    s.at(0.2, () => { g.level.bossPhase = 2; g.events.emit(Ev.BossPhase, o, -1, 2); }); s.at(1.2, () => cast(g, o, SkillId.OsmerSnuffout, Clip.snuffout, 0, 1)); s.at(2.2, () => g.level.arenaLamps.forEach((l, i) => { l.lit = false; g.events.emit(Ev.BrazierOut, -1, -1, i, l.x, 0, l.z); })); s.at(3.4, () => cast(g, o, SkillId.OsmerSummon, Clip.summon, 0, 1)); } },
  osmer3: { seconds: 3, build(s, g) { const o = foe(g, 6, 20, 17.4, 4000); g.level.boss = g.world.ref(o); g.level.bossPhase = 2; s.at(0.1, () => { g.level.bossPhase = 3; g.events.emit(Ev.BossPhase, o, -1, 3); }); s.at(1.4, () => cast(g, o, SkillId.OsmerFrenzy, Clip.frenzy, 0, 1, 3.2)); } },
  /** Pennies from a few of them, then a chest's worth. */
  pennies: { seconds: 3.4, build(s, g) { const b = [foe(g, 1, 17.6, 17.8, 10), foe(g, 3, 22.6, 17.2, 10), foe(g, 5, 19.6, 15.6, 10)]; b.forEach((e, i) => s.at(0.1 + i * 0.2, () => { damage(g, e, g.player, 30, 0, 0, -1, 1); g.events.emit(Ev.Pennies, g.player, -1, 0, Transform.x[e]!, 0, Transform.z[e]!, [2, 3, 20][i]!); })); s.at(1.7, () => g.events.emit(Ev.Pennies, g.player, -1, 0, 17, 0, 20, 25)); } },
  /** A door opens at 0.1, she goes in at 3 and comes out at 3.8. */
  door: { seconds: 5, build(s, g) { homely(g); g.level.lamps[0]!.lit = false; s.at(0.1, () => { g.level.lamps[0]!.lit = true; g.events.emit(Ev.Door, 0, -1, 0, 20, 0, 16.6); }); s.at(3, () => g.events.emit(Ev.Door, 0, -1, 1, 20, 0, 16.6)); s.at(3.8, () => g.events.emit(Ev.Door, 0, -1, 2, 20, 0, 16.6)); } },
  bundle: { seconds: 5, build(s, g) { s.at(0.1, () => { g.home.bundle = { x: 18.6, z: 18.2, items: [] }; g.events.emit(Ev.Bundle, -1, -1, 0, 18.6, 0, 18.2, 4); }); s.at(4, () => { g.home.bundle = null; g.events.emit(Ev.Bundle, g.player, -1, 1, 18.6, 0, 18.2, 4); }); } },
  /** The hearth at the back, the pot on the right: strengthened at 0.8, changed at 2.6. */
  house: { seconds: 4.5, build(s, g) { homely(g); g.home.talking = 4; s.at(0.8, () => g.events.emit(Ev.Ui, -1, -1, UiSound.Strengthen)); s.at(2.6, () => g.events.emit(Ev.Ui, -1, -1, UiSound.Change)); } },
  /** The heavy case: sixty bodies, every skill going. Used for budgets. */
  heavy: { seconds: 6, build(s, g) { const c = crowd(g, 60, 2.2, 8.5, 90);
    for (let r = 0; r < 12; r++) { const t = 0.1 + r * 0.45, a = r * 1.1;
      s.at(t, () => { cast(g, g.player, SkillId.Reap, r % 3 === 2 ? Clip.reap3 : Clip.reap1, Math.sin(a), Math.cos(a), 2.7); shoot(g, SkillId.Lance, 20, 0, 20, Math.sin(a) * 16, 0, Math.cos(a) * 16, 0.55); for (let k = r; k < c.length; k += 6) { damage(g, c[k]!, g.player, 24, k % 4 ? 0 : HitFlag.Crit, Math.sin(k), Math.cos(k), 1); burn(g, c[k]!, g.player, 6, 3); } });
      s.at(t + 0.2, () => { const e = c[(r * 7) % c.length]!; warn(g, e, r % 4, 20 + Math.sin(a) * 4, 20 + Math.cos(a) * 4, Math.sin(a), Math.cos(a), 2, 0.8); zone(g, SkillId.WaxPuddle, 1, 20 - Math.sin(a) * 5, 20 - Math.cos(a) * 5, 1.3, 4); }); }
    s.at(0.5, () => zone(g, SkillId.Vigil, 0, 22, 18.4, 3.2, 6)); s.at(1, () => zone(g, SkillId.Wickstep, 0, 17, 21, 0.45, 3, 4.5, 0.8, 0.6));
    s.at(2.5, () => g.events.emit(Ev.Impact, g.player, -1, SkillId.Dawnfall, 20, 0, 20, 8)); s.at(3.2, () => g.events.emit(Ev.Impact, -1, -1, SkillId.TollSlam, 22, 0, 22, 3)); } },
};
