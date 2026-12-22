/**
 * A small pretend Candlemourn: a hand-drawn level with all seven places and rough versions of every system.
 * It exists so that the test player and the measuring can be tested before (and apart from) the real game.
 * NO NUMBER MEASURED HERE SAYS ANYTHING ABOUT THE REAL GAME.
 */
import type { DungeonData, PointSpec, RoomInfo, SpawnSpec } from '../../src/world/types.ts';
import { Ev, HitFlag } from '../../src/core/events.ts';
import { Rng } from '../../src/core/math.ts';
import { Brain, Corpse, Health, Loot, Model, Motion, Status, Transform } from '../../src/game/components.ts';
import { burn, damage, spawnFighter } from '../../src/game/damage.ts';
import { Button, type Game, type Item, type System } from '../../src/game/game.ts';
import { ModelId, Side, SkillId, TelegraphShape, type Place } from '../../src/game/ids.ts';
import { fighters } from '../../src/game/spatial.ts';
import { clearSpot } from './field.ts';

export function standinDungeon(seed: number): DungeonData {
  const w = 92, h = 86, n = w * h, rng = new Rng(seed ^ 0x5eed), tile = new Uint8Array(n), blocked = new Uint8Array(n).fill(1), roomOf = new Uint8Array(n);
  const rooms: RoomInfo[] = [];
  const carve = (place: Place, x: number, z: number, rw: number, d: number) => {
    rooms.push({ id: rooms.length, place, x, z, w: rw, d });
    for (let cz = z; cz < z + d; cz++) for (let cx = x; cx < x + rw; cx++) { const c = cz * w + cx; tile[c] = 1; blocked[c] = 0; roomOf[c] = rooms.length; }
  };
  carve('stair', 40, 48, 8, 34); carve('well', 35, 28, 20, 20);
  carve('pouring', 4, 31, 26, 14); carve('pouring', 30, 36, 5, 4);
  carve('belfry', 60, 29, 20, 20); carve('belfry', 55, 36, 5, 4);
  carve('names', 51, 52, 22, 30); carve('names', 50, 48, 4, 4);
  carve('ninth', 41, 19, 8, 6); carve('ninth', 43, 25, 4, 3); carve('keeping', 33, 1, 24, 18);
  const pillars: number[] = [];
  const block = (x: number, z: number) => { blocked[z * w + x] = 1; pillars.push(x + 0.5, z + 0.5, 0.5); };
  for (const x of [39, 50]) for (const z of [32, 43]) block(x, z);
  for (let i = 0; i < 8; i++) { block(rng.int(9, 27), rng.int(33, 43)); block(rng.int(63, 77), rng.int(32, 46)); block(rng.int(54, 70), rng.int(56, 78)); }
  const gate = (x: number, z: number, lamps: number) => { const cells = Int32Array.from([0, 1, 2, 3], (i) => z * w + x + i); for (const c of cells) { tile[c] = 3; blocked[c] = 1; } return { x: x + 2, z: z + 0.5, rot: 0, lamps, cells }; };
  const gates = [gate(43, 26, 3)];
  const p = (x: number, z: number, place: Place): PointSpec => ({ x, z, rot: 0, place });
  const spawns: SpawnSpec[] = [];
  let pack = 0;
  const group = (room: number, count: number, models: number[]) => {
    const R = rooms[room]!, cx = rng.range(R.x + 3, R.x + R.w - 3), cz = rng.range(R.z + 3, R.z + R.d - 3); pack++;
    for (let i = 0; i < count; i++) {
      const x = Math.max(R.x + 0.6, Math.min(R.x + R.w - 0.6, cx + rng.range(-3, 3))), z = Math.max(R.z + 0.6, Math.min(R.z + R.d - 0.6, cz + rng.range(-3, 3)));
      if (clearSpot(blocked, w, h, x, z, 0.5)) spawns.push({ model: models[rng.int(0, models.length)]!, x, z, rot: rng.range(0, 6), pack, room, pose: 'idle' });
    }
  };
  const T = [ModelId.TallowedA, ModelId.TallowedB];
  spawns.push({ model: T[0]!, x: 44, z: 64, rot: 0, pack: ++pack, room: 0, pose: 'idle' }, { model: T[1]!, x: 43, z: 56, rot: 0, pack: ++pack, room: 0, pose: 'idle' });
  group(1, 3, T); for (let i = 0; i < 3; i++) group(2, 6, i ? [...T, ModelId.Chandler] : T);
  group(4, 5, [ModelId.Wickhound]); group(4, 6, T); group(4, 1, [ModelId.Tollman]);
  for (let i = 0; i < 5; i++) group(6, 9, [...T, ...T, ModelId.Chandler, ModelId.Wickhound]);
  group(6, 1, [ModelId.Tollman]);
  const none = new Float32Array(0);
  return {
    seed, w, h, tile, blocked, opaque: blocked.slice(), roomOf, rooms, pieceNames: [], pieces: { count: 0, piece: new Uint8Array(0), x: none, y: none, z: none, rot: none, scale: none },
    pillars: Float32Array.from(pillars), lights: [], skyHoles: [], spawns, gates,
    lamps: [p(6, 38, 'pouring'), p(78, 38, 'belfry'), p(62, 80, 'names')], arenaLamps: [p(36, 4, 'keeping'), p(54, 4, 'keeping'), p(36, 16, 'keeping'), p(54, 16, 'keeping')],
    chests: [p(12, 33, 'pouring'), p(71, 54, 'names')], inscriptions: [{ x: 41, z: 74, place: 'stair', index: 0 }], start: p(44, 80, 'stair'), boss: p(45, 6, 'keeping'), chrism: p(45, 22, 'ninth'),
  };
}

const HP = [100, 26, 34, 24, 40, 240, 2600], DMG = [0, 6, 7, 6, 9, 20, 18], SPEED = [4.8, 2, 1.9, 4.4, 2.2, 1.6, 2.4], RANGE = [0, 1.6, 1.6, 1.8, 7, 2.8, 3.4], WIND = [0, 0.45, 0.45, 0.4, 0.8, 0.95, 0.8];
const COST = [0, 0, 12, 9, 25, 18, 40, 0, 0], CD = [0, 0.45, 0.5, 2, 9, 5, 20, 0.2, 1], LEVEL = [0, 1, 1, 2, 4, 3, 5, 1, 1];
const xpFor = (l: number) => 40 + l * 35;
const alive = (g: Game, e: number) => g.world.isAlive(e) && !g.world.has(e, Corpse);

export function standinSystems(): Record<'player' | 'enemies' | 'boss' | 'combat' | 'status' | 'movement' | 'loot' | 'level' | 'corpses', System> {
  let attackAt = 0, censerUntil = 0, stepUntil = 0, stepX = 0, stepZ = 0, stepBack = 0, checkpoint: PointSpec, gaveChrism = false;
  const items: Item[] = [], out = new Float32Array(2);
  const area = (g: Game, x: number, z: number, r: number, amount: number, push = 1) => {
    const n = fighters.near(x, z, r + 0.5); let hits = 0;
    for (let i = 0; i < n; i++) { const e = fighters.found[i]!; if (e === g.player || !alive(g, e)) continue; const dx = Transform.x[e]! - x, dz = Transform.z[e]! - z, l = Math.hypot(dx, dz) || 1; if (damage(g, e, g.player, amount, 0, dx / l, dz / l, push) > 0) hits++; }
    return hits;
  };
  const player: System = {
    name: 'player',
    init(g) { g.player = spawnFighter(g, ModelId.Mourner, Side.Mourner, g.dungeon.start.x, g.dungeon.start.z, Math.PI, HP[0]!, 0.4, 3); checkpoint = g.dungeon.start; for (let i = 1; i <= 8; i++) { g.ps.cost[i] = COST[i]!; g.ps.unlocked[i] = LEVEL[i]! <= 1 ? 1 : 0; } },
    step(g, dt) {
      const e = g.player, { ps, input } = g, x = Transform.x[e]!, z = Transform.z[e]!;
      Motion.vx[e] = 0; Motion.vz[e] = 0;
      for (let i = 1; i <= 8; i++) if (ps.cooldown[i]! > 0) ps.cooldown[i]! -= dt;
      if (ps.stepCharges < ps.stepChargesMax && (stepBack += dt) > 4) { ps.stepCharges++; stepBack = 0; }
      ps.lanternRadius = 4 + 7 * (ps.flame / ps.flameMax);
      if (ps.dead) return;
      const ax = input.aimX - x, az = input.aimZ - z, al = Math.hypot(ax, az) || 1, power = 1 + (ps.level - 1) * 0.12 + ps.equipped.reduce((s, it) => s + (it?.score ?? 0) * 0.01, 0);
      const cast = (bit: number, s: number) => {
        if (!(input.pressed & bit)) return false;
        if (!ps.unlocked[s] || ps.cooldown[s]! > 0 || ps.flame < ps.cost[s]!) { g.events.emit(Ev.Denied, -1, -1, s); return false; }
        ps.flame -= ps.cost[s]!; ps.cooldown[s] = CD[s]!; const i = g.events.emit(Ev.Cast, e, -1, s, x, 1, z); g.events.dx[i] = ax / al; g.events.dz[i] = az / al; attackAt = Math.max(attackAt, g.time + 0.35); return true;
      };
      if ((input.pressed & Button.Wickstep) && ps.stepCharges > 0) { ps.stepCharges--; stepUntil = g.time + 0.22; stepX = (ax / al) * 20; stepZ = (az / al) * 20; Health.invuln[e] = g.time + 0.25; g.events.emit(Ev.Cast, e, -1, SkillId.Wickstep, x, 1, z); }
      if (g.time < stepUntil) { Motion.vx[e] = stepX; Motion.vz[e] = stepZ; return; }
      if ((input.pressed & Button.Chrism) && ps.chrism > 0 && ps.cooldown[SkillId.Chrism]! <= 0) { ps.chrism--; ps.cooldown[SkillId.Chrism] = 1; Health.hp[e] = Math.min(Health.max[e]!, Health.hp[e]! + 60); g.events.emit(Ev.Cast, e, -1, SkillId.Chrism, x, 1, z); g.events.emit(Ev.Heal, -1, -1, 0, x, 1, z, 60); }
      if (cast(Button.Lance, SkillId.Lance)) for (let i = 0; i < 12; i++) if (area(g, x + (ax / al) * i, z + (az / al) * i, 0.3, 16 * power)) i += 1;
      if (cast(Button.Snuff, SkillId.Snuff)) area(g, x + (ax / al) * 1.6, z + (az / al) * 1.6, 1.4, 60 * power, 3);
      if (cast(Button.Vigil, SkillId.Vigil)) area(g, input.aimX, input.aimZ, 3, 40 * power);
      if ((input.pressed & Button.Dawnfall) && ps.flame >= 40 && ps.unlocked[SkillId.Dawnfall] && ps.cooldown[SkillId.Dawnfall]! <= 0) { const f = ps.flame; cast(Button.Dawnfall, SkillId.Dawnfall); ps.flame = 0; area(g, x, z, 7, f * 1.6 * power, 6); }
      if (cast(Button.Censer, SkillId.Censer)) censerUntil = g.time + 1.6;
      if (g.time < censerUntil && input.held & Button.Censer && ps.flame > 0) { ps.flame = Math.max(0, ps.flame - 14 * dt); if (g.tick % 12 === 0) area(g, x, z, 2.6, 9 * power); }
      if (!(input.held & Button.Move)) return;
      const t = g.world.deref(input.hover), foe = t >= 0 && alive(g, t) && t !== e;
      if ((foe && Math.hypot(Transform.x[t]! - x, Transform.z[t]! - z) < 2.2 + Motion.radius[t]!) || input.held & Button.Stand) {
        if (g.time < attackAt) return;
        attackAt = g.time + 0.45; g.events.emit(Ev.Cast, e, -1, SkillId.Reap, x, 1, z);
        ps.flame = Math.min(ps.flameMax, ps.flame + 4 * area(g, x + (ax / al) * 1.2, z + (az / al) * 1.2, 1.5, 13 * power, 2)); return;
      }
      if (al > 0.15 && g.time >= attackAt - 0.1) { Transform.rot[e] = Math.atan2(ax, az); Motion.vx[e] = (ax / al) * SPEED[0]!; Motion.vz[e] = (az / al) * SPEED[0]!; }
    },
  };
  const spawnOne = (g: Game, m: number, x: number, z: number, pack: number) => {
    const e = spawnFighter(g, m, Side.Dead, x, z, 0, HP[m]! * (m === ModelId.Osmer ? 1 : 1 + g.level.lampsLit * 0.15), m === 5 ? 0.9 : m === 6 ? 1.1 : 0.4, m >= 5 ? 6 : 1);
    if (e >= 0) { g.world.add(e, Brain); Brain.pack[e] = pack; }
    return e;
  };
  const enemies: System = {
    name: 'enemies',
    init(g) { for (const s of g.dungeon.spawns) spawnOne(g, s.model, s.x, s.z, s.pack); },
    step(g) {
      const p = g.player, px = Transform.x[p]!, pz = Transform.z[p]!, q = g.world.query(Brain, Transform);
      g.nav.setGoal(px, pz);
      for (let i = q.count - 1; i >= 0; i--) {
        const e = q.ids[i]!; if (!alive(g, e)) continue;
        const m = Model.id[e]!, dx = px - Transform.x[e]!, dz = pz - Transform.z[e]!, d = Math.hypot(dx, dz) || 1;
        Motion.vx[e] = 0; Motion.vz[e] = 0;
        if (Brain.state[e] === 0) {
          if ((d < 8 && g.nav.sight(Transform.x[e]!, Transform.z[e]!, px, pz)) || Health.hp[e]! < Health.max[e]!) { for (let k = 0; k < q.count; k++) if (Brain.pack[q.ids[k]!] === Brain.pack[e]) Brain.state[q.ids[k]!] = 1; g.events.emit(Ev.Alert, e); }
          continue;
        }
        if (Brain.state[e] === 2) {
          if (g.time < Brain.timer[e]!) continue;
          Brain.state[e] = 1; Brain.cd0[e] = g.time + 0.9 + Brain.seed[e]!;
          const ox = px - Brain.aimX[e]!, oz = pz - Brain.aimZ[e]!;
          if (Math.hypot(ox, oz) < (m >= 5 ? 2.6 : 1.3) + 0.4 && !g.ps.dead) { damage(g, p, e, DMG[m]! * (1 + g.level.lampsLit * 0.1), 0, dx / d, dz / d, 2); if (m === 4) burn(g, p, e, 3, 2); }
          continue;
        }
        if (g.ps.dead) continue;
        if (d < RANGE[m]! && g.time > Brain.cd0[e]!) {
          Brain.state[e] = 2; Brain.timer[e] = g.time + WIND[m]!; Brain.aimX[e] = px; Brain.aimZ[e] = pz; Brain.seed[e] = g.rng.next();
          const k = g.events.emit(Ev.Telegraph, e, -1, TelegraphShape.Circle, px, 0, pz, m >= 5 ? 2.6 : 1.3); g.events.w[k] = WIND[m]!; continue;
        }
        if (d < RANGE[m]! * 0.8) continue;
        const f = g.nav.sight(Transform.x[e]!, Transform.z[e]!, px, pz) ? 1 : g.nav.flow(Transform.x[e]!, Transform.z[e]!, out);
        if (f < 0) continue;
        const s = SPEED[m]!, ux = f === 1 ? dx / d : out[0]!, uz = f === 1 ? dz / d : out[1]!;
        Motion.vx[e] = ux * s; Motion.vz[e] = uz * s;
      }
    },
  };
  const boss: System = {
    name: 'boss',
    step(g) {
      const lv = g.level;
      if (!lv.boss) { if (lv.place === 'keeping' && !g.ps.dead) { const b = spawnOne(g, ModelId.Osmer, g.dungeon.boss.x, g.dungeon.boss.z, 999); Brain.state[b] = 1; lv.boss = g.world.ref(b); lv.bossPhase = 1; g.events.emit(Ev.BossSpawn, b); g.events.emit(Ev.BossPhase, b, -1, 1); } return; }
      const b = g.world.deref(lv.boss); if (b < 0) return;
      const hp = Health.hp[b]! / Health.max[b]!;
      if (lv.bossPhase === 1 && hp < 0.66) { lv.bossPhase = 2; for (const l of lv.arenaLamps) { l.lit = false; l.progress = 0; } g.events.emit(Ev.BossPhase, b, -1, 2); for (let i = 0; i < 5; i++) { const e = spawnOne(g, 1, 40 + i * 2, 3, 998); if (e >= 0) Brain.state[e] = 1; } }
      if (lv.bossPhase === 2 && hp < 0.33 && lv.arenaLamps.every((l) => l.lit)) { lv.bossPhase = 3; g.events.emit(Ev.BossPhase, b, -1, 3); }
      Health.armor[b] = lv.bossPhase === 2 && !lv.arenaLamps.every((l) => l.lit) ? 0.8 : 0;
      if (hp < 0.01 && lv.state === 'playing') { lv.state = 'naming'; g.events.emit(Ev.BossDead, b); }
    },
  };
  const loot: System = {
    name: 'loot',
    init(g) {
      g.commands.equip = (i) => { const it = g.ps.bag.splice(i, 1)[0]; if (it) { const old = g.ps.equipped[it.slot]; g.ps.equipped[it.slot] = it; if (old) g.ps.bag.push(old); g.ps.itemsVersion++; } };
      g.commands.drop = (i) => { g.ps.bag.splice(i, 1); };
      reader = g.events.reader();
    },
    step(g, dt) {
      const p = g.player, q = g.world.query(Loot, Transform);
      while (reader!.next()) { const i = reader!.i, ev = g.events; if (ev.type[i] === Ev.Death && ev.a[i] !== p) drop(g, ev.x[i]!, ev.z[i]!); }
      for (let i = q.count - 1; i >= 0; i--) { const e = q.ids[i]!; Loot.age[e]! += dt; if (Loot.age[e]! > 0.4 && Math.hypot(Transform.x[e]! - Transform.x[p]!, Transform.z[e]! - Transform.z[p]!) < 0.9 && g.ps.bag.length < g.ps.bagMax) { g.ps.bag.push(items[Loot.item[e]!]!); g.events.emit(Ev.LootPickup, e, -1, Loot.rarity[e]); g.world.kill(e); } }
    },
  };
  let reader: ReturnType<Game['events']['reader']> | null = null;
  const drop = (g: Game, x: number, z: number) => {
    g.ps.flame = Math.min(g.ps.flameMax, g.ps.flame + 2); g.ps.xp += 6; g.level.kills++;
    if (g.ps.xp >= g.ps.xpNext) { g.ps.xp = 0; g.ps.level++; g.ps.xpNext = xpFor(g.ps.level); Health.max[g.player]! += 12; Health.hp[g.player] = Health.max[g.player]!; g.events.emit(Ev.LevelUp, -1, -1, 0, 0, 0, 0, g.ps.level); for (let i = 1; i <= 8; i++) if (LEVEL[i]! <= g.ps.level) g.ps.unlocked[i] = 1; }
    if (!g.rng.chance(0.15)) return;
    const e = g.world.spawn(); if (e < 0) return;
    const rarity = g.rng.chance(0.15) ? 2 : g.rng.chance(0.4) ? 1 : 0, slot = g.rng.int(0, 4);
    items.push({ name: `Item ${items.length}`, slot, rarity, level: g.ps.level, line: '', affixes: [], effect: null, effectText: '', score: 5 + rarity * 5 + g.rng.int(0, 6), base: '', uid: 1e6 + items.length, steps: 0, changed: 0, first: [] });
    g.world.add(e, Transform); g.world.add(e, Loot); Transform.x[e] = x; Transform.z[e] = z; Loot.item[e] = items.length - 1; Loot.rarity[e] = rarity; Loot.slot[e] = slot;
    g.events.emit(Ev.LootDrop, e, -1, rarity, x, 0, z);
  };
  const level: System = {
    name: 'level',
    init(g) {
      g.commands.respawn = () => {
        const e = g.player; Transform.x[e] = Transform.px[e] = checkpoint.x + 1.2; Transform.z[e] = Transform.pz[e] = checkpoint.z; Health.hp[e] = Health.max[e]!; g.ps.dead = false; g.ps.flame = 60; g.ps.chrism = Math.max(2, g.ps.chrism);
        const b = g.world.deref(g.level.boss); if (b >= 0) g.world.kill(b); g.level.boss = 0; g.level.bossPhase = 0; for (const l of g.level.arenaLamps) l.lit = true;
        g.events.emit(Ev.PlayerRespawn, e);
      };
      g.commands.finishCandle = () => { g.level.state = 'ended'; };
    },
    step(g, dt) {
      const { level: lv, dungeon: d } = g, x = Transform.x[g.player]!, z = Transform.z[g.player]!, r = d.roomOf[Math.floor(z) * d.w + Math.floor(x)]!;
      lv.seconds += dt; if (r > 0) lv.place = d.rooms[r - 1]!.place;
      if (g.ps.dead) return;
      lv.lamps.forEach((l, i) => { if (l.lit) return; l.progress = Math.hypot(l.x - x, l.z - z) < 2.2 ? l.progress + dt / 2 : 0; if (l.progress >= 1) { l.lit = true; lv.lampsLit++; checkpoint = d.lamps[i]!; g.events.emit(Ev.BrazierLit, -1, -1, i, l.x, 0, l.z); g.ps.chrism = g.ps.chrismMax; } });
      if (lv.boss) for (const l of lv.arenaLamps) { if (!l.lit && Math.hypot(l.x - x, l.z - z) < 2.4) { l.progress += dt / 2.5; if (l.progress >= 1) l.lit = true; } }
      d.gates.forEach((q, i) => { if (!lv.gatesOpen[i] && lv.lampsLit >= q.lamps) { lv.gatesOpen[i] = 1; g.nav.setGate(i, true); g.events.emit(Ev.GateOpen, -1, -1, i, q.x, 0, q.z); } });
      d.chests.forEach((c, i) => { if (!lv.chestsOpen[i] && Math.hypot(c.x - x, c.z - z) < 1.6) { lv.chestsOpen[i] = 1; g.events.emit(Ev.ChestOpen, -1, -1, i, c.x, 0, c.z); drop(g, c.x + 0.8, c.z); } });
      if (!gaveChrism && Math.hypot(d.chrism.x - x, d.chrism.z - z) < 1.2) { gaveChrism = true; g.ps.chrism = Math.min(g.ps.chrismMax, g.ps.chrism + 1); }
    },
  };
  return {
    player, enemies, boss, loot, level,
    combat: { name: 'combat', step() {} },
    status: { name: 'status', step(g, dt) { const q = g.world.query(Status, Health); for (let i = q.count - 1; i >= 0; i--) { const e = q.ids[i]!; if (Status.burnUntil[e]! > g.time && alive(g, e) && g.tick % 15 === 0) damage(g, e, -1, Status.burn[e]! * 0.25, HitFlag.Burn, 0, 0, 0); } void dt; } },
    movement: {
      name: 'movement',
      step(g, dt) {
        const q = g.world.query(Motion, Transform);
        for (let i = 0; i < q.count; i++) {
          const e = q.ids[i]!, r = Math.min(0.45, Motion.radius[e]!), k = Math.exp(-8 * dt), x = Transform.x[e]!, z = Transform.z[e]!;
          let nx = x + (Motion.vx[e]! + Motion.kx[e]!) * dt, nz = z + (Motion.vz[e]! + Motion.kz[e]!) * dt;
          Motion.kx[e]! *= k; Motion.kz[e]! *= k;
          if (Motion.ghost[e] === 0) { const c = fighters.near(x, z, r + 0.5); for (let j = 0; j < c; j++) { const o = fighters.found[j]!; if (o === e || Motion.ghost[o]) continue; const dx = x - Transform.x[o]!, dz = z - Transform.z[o]!, l = Math.hypot(dx, dz) || 1, m = r + Math.min(0.45, Motion.radius[o]!); if (l < m) { nx += (dx / l) * (m - l) * 0.3; nz += (dz / l) * (m - l) * 0.3; } } }
          if (!g.nav.free(nx, z, r)) nx = x; if (!g.nav.free(nx, nz, r)) nz = z;
          Transform.x[e] = nx; Transform.z[e] = nz;
        }
      },
    },
    corpses: { name: 'corpses', step(g, dt) { const q = g.world.query(Corpse); for (let i = q.count - 1; i >= 0; i--) { const e = q.ids[i]!; if ((Corpse.t[e]! += dt) > 2.5) g.world.kill(e); } } },
  };
}
