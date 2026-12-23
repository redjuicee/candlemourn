/** Watches a run from outside and writes down what docs/DESIGN.md makes promises about. */
import { Ev, HitFlag, type EventReader } from '../../src/core/events.ts';
import { Corpse, Fighter, Health, Loot, Model, Transform } from '../../src/game/components.ts';
import type { Game } from '../../src/game/game.ts';
import { kitFor } from '../../src/game/player/kits/index.ts';
import { MODEL_FILES, ModelId, PLACES, Side, SkillId, type Place } from '../../src/game/ids.ts';
import { tonightsOne as ONE } from '../../src/game/systems/asked.ts';
import type { Bot } from './player.ts';
import { onScreen, viewOf } from './eyes.ts';

/** What the skills of a class are called, by place on the bar. */
const skillNames = (cls: number) => { const all = Object.entries(SkillId); return kitFor(cls).bar.map((id) => all.find((q) => q[1] === id)![0]); };
const zeros = <K extends string>(keys: readonly K[]) => Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>;
export type Ending = 'finished' | 'no way forward' | 'no progress' | 'too long' | 'crashed' | 'out of stubs' | 'gave up';

export interface RunResult {
  seed: number; profile: string; ending: Ending; why: string;
  /** Simulation seconds until Osmer has lost (or to where the run stopped), and of the ending after that. */
  seconds: number; epilogue: number;
  time: Record<Place, number>;
  /** Seconds with an awake enemy within 10 m, by place. */
  fight: Record<Place, number>;
  deaths: { place: Place; at: number; by: string; level: number; boss: number }[];
  /** Osmer: seconds of the attempt that won, tries, and seconds in each phase of that attempt. */
  boss: { seconds: number; tries: number; phases: [number, number, number]; levelAtStart: number; chrismAtStart: number; lowestHp: number };
  casts: Record<string, number>; denied: Record<string, number>;
  /** Level when each skill was opened, in seconds; -1 if never. */
  unlockedAt: Record<string, number>;
  levelUps: number[]; endLevel: number;
  flame: { mean: number; fightMean: number; under25: number; under10: number; full: number; bins: number[] };
  lanternMean: number;
  taken: Record<string, number>; takenBy: Record<string, number>; dealt: number;
  chrismUsed: number; chrismLeft: number;
  drops: [number, number, number]; picked: [number, number, number]; equipped: number; upgrades: number; /** Things put down again because the bag was full. */ thrown: number;
  kills: number; killsBy: Record<string, number>;
  /** Most of the dead on the screen at once, awake or not, and where. */
  crowd: number; crowdPlace: Place;
  /** The halls in the order their lamps were lit. */
  halls: Place[];
  /** At each vigil lamp, as it catches: health as a share, Chrism left, and the lowest health in the 25 seconds after. Then: died in those seconds. */
  lamps: { hp: number; chrism: number; low: number; died: boolean }[];
  /** Health and Chrism on meeting Osmer the last time, and the least health while beating him. */
  bossHp: number; bossLow: number;
  /** The least Flame after the first minute. */
  flameLeast: number;
  /** Most damage taken in any one second, as a share of full health. */
  worstSecond: number;
  /** Hits of at least a tenth of full health that no shape on the floor announced half a second ahead. */
  unannounced: number; bigHits: number;
  /** Whose they were: `place model skill`. */
  sudden: string[];
  /** Times the player walked against something for 1.6 s, and where. */
  stuck: number; stuckAt: string[];
  /** Clicks on a reachable place that found no way there. */
  noAnswer: number;
  metres: number;
  /** The Mourner died after Osmer had already lost: the ending should make that impossible. */
  diedAfterWinning: boolean;
}

export class Recorder {
  readonly r: RunResult;
  private readonly g: Game;
  private readonly bot: Bot;
  private readonly ev: EventReader;
  private readonly bar: readonly number[]; private readonly names: string[];
  private place: Place;
  private lastProgress = 0;
  private best = Infinity;
  private bossHp = Infinity; private oneHp = 1;
  private bossAt = -1; private phase = 0;
  private flameN = 0; private fightN = 0;
  private lastX = 0; private lastZ = 0;
  private lastStuck = 0;
  private equippedVersion = '';
  private chrism: number;
  private readonly recent: { at: number; v: number }[] = [];
  private readonly shapes: { by: number; from: number; due: number }[] = [];
  private lastBy = 'unknown';
  private lampAt = -100; private hpWas = 1; private chrismWas = 3;
  private readonly found = new Set<unknown>();

  constructor(g: Game, bot: Bot, seed: number) {
    this.g = g; this.bar = kitFor(g.ps.cls).bar; this.names = skillNames(g.ps.cls); this.bot = bot; this.ev = g.events.reader(); this.place = g.level.place; this.chrism = g.ps.chrism;
    const dead = MODEL_FILES.filter((_, i) => (i >= ModelId.TallowedA && i <= ModelId.Osmer) || i > ModelId.Grave);
    this.r = {
      seed, profile: bot.p.name, ending: 'too long', why: '', seconds: 0, epilogue: 0, time: zeros(PLACES), fight: zeros(PLACES), deaths: [],
      boss: { seconds: 0, tries: 0, phases: [0, 0, 0], levelAtStart: 0, chrismAtStart: 0, lowestHp: 1 },
      casts: zeros(this.names), denied: zeros(this.names), unlockedAt: Object.fromEntries(this.names.map((s) => [s, -1])), levelUps: [], endLevel: 1,
      flame: { mean: 0, fightMean: 0, under25: 0, under10: 0, full: 0, bins: new Array(10).fill(0) }, lanternMean: 0,
      taken: {}, takenBy: zeros(dead), dealt: 0, chrismUsed: 0, chrismLeft: 0, drops: [0, 0, 0], picked: [0, 0, 0], equipped: 0, upgrades: 0, thrown: 0,
      kills: 0, killsBy: zeros(dead), crowd: 0, crowdPlace: 'stair', halls: [], lamps: [], bossHp: 0, bossLow: 1, flameLeast: 1, worstSecond: 0, unannounced: 0, bigHits: 0, sudden: [], stuck: 0, stuckAt: [], noAnswer: 0, metres: 0, diedAfterWinning: false,
    };
  }

  /** Call once after every step. Returns an ending when the run is over. */
  step(dt: number): Ending | null {
    const { g, r, ev } = this, me = g.player, { ps } = g;
    while (ev.next()) this.event(ev.i);
    if (me >= 0) {
      this.hpWas = Math.max(0, Health.hp[me]! / Health.max[me]!); this.chrismWas = ps.chrism;
      const l = r.lamps[r.lamps.length - 1];
      if (l && r.seconds - this.lampAt < 25) { l.low = Math.min(l.low, this.hpWas); if (ps.dead) l.died = true; }
      if (this.bossAt >= 0) r.bossLow = Math.min(r.bossLow, this.hpWas);
      if (r.seconds > 60 && !ps.dead) r.flameLeast = Math.min(r.flameLeast, ps.flame / ps.flameMax);
    }
    // The clock stops when Osmer has lost: the ending is a scene, and how long it takes is up to the player.
    const over = g.level.state === 'naming' || g.level.state === 'ended';
    if (over) r.epilogue += dt; else { r.seconds += dt; r.time[g.level.place] += dt; }
    this.place = g.level.place;
    if (me >= 0) {
      const x = Transform.x[me]!, z = Transform.z[me]!;
      if (!ps.dead && g.tick > 5) { const d = Math.hypot(x - this.lastX, z - this.lastZ); if (d < 3) r.metres += d; }
      this.lastX = x; this.lastZ = z;
      if (g.tick % 6 === 0 && !ps.dead) this.sample(x, z);
    }
    if (ps.chrism < this.chrism) r.chrismUsed += this.chrism - ps.chrism;
    this.chrism = ps.chrism;
    for (let i = 0; i < 8; i++) if (ps.unlocked[this.bar[i]!] && r.unlockedAt[this.names[i]!] === -1) r.unlockedAt[this.names[i]!] = r.seconds;
    if (this.bossAt >= 0) {
      const b = g.world.deref(g.level.boss);
      if (b >= 0) { const hp = Health.hp[b]! / Health.max[b]!; if (hp < this.bossHp) { this.bossHp = hp; this.progress(); } r.boss.lowestHp = Math.min(r.boss.lowestHp, hp); }
      if (g.level.bossPhase !== this.phase) { this.phase = g.level.bossPhase; }
      if (this.phase >= 1 && this.phase <= 3 && !ps.dead && g.level.state === 'playing') r.boss.phases[this.phase - 1]! += dt;
      if (g.level.state === 'naming' || g.level.state === 'ended') { r.boss.seconds = r.seconds - this.bossAt; this.bossAt = -2; }
    }
    // Hitting whoever somebody asked after is getting on with it too: on step five that takes minutes.
    const one = ONE.e ? g.world.deref(ONE.e) : -1;
    if (one >= 0) { const hp = Health.hp[one]! / Health.max[one]!; if (hp < this.oneHp - 0.005) this.progress(); if (hp !== this.oneHp) this.oneHp = hp; }
    if (this.bot.toGoal < this.best - 0.5) { this.best = this.bot.toGoal; this.progress(); }
    if (this.bot.stuckCount > this.lastStuck) { this.lastStuck = this.bot.stuckCount; r.stuck++; if (r.stuckAt.length < 12 && me >= 0) r.stuckAt.push(`${this.place} ${Transform.x[me]!.toFixed(1)},${Transform.z[me]!.toFixed(1)} ${this.bot.doing}`); }
    if (g.level.state === 'ended') return this.end('finished', '');
    if (r.epilogue > 40) return this.end('no progress', 'the ending never finished');
    if (this.bot.noRoute && !/^(loot|chest|words|gift|aside)/.test(this.bot.noRoute) && r.seconds - this.lastProgress > 20) return this.end('no way forward', this.bot.noRoute);
    if (r.seconds - this.lastProgress > 120) return this.end('no progress', `${this.bot.doing} in ${this.place} at ${this.lastX.toFixed(1)}, ${this.lastZ.toFixed(1)}`);
    if (r.seconds > 2400) return this.end('too long', this.bot.doing);
    return null;
  }
  end(e: Ending, why: string) {
    const { r, g } = this, n = Math.max(1, this.flameN);
    r.ending = e; r.why = why; r.endLevel = g.ps.level; r.chrismLeft = g.ps.chrism; r.noAnswer = this.bot.noAnswer;
    r.flame.mean /= n; r.flame.under25 /= n; r.flame.under10 /= n; r.flame.full /= n; r.lanternMean /= n; r.flame.fightMean /= Math.max(1, this.fightN);
    r.flame.bins = r.flame.bins.map((b) => b / n);
    r.equipped = g.ps.equipped.filter(Boolean).length;
    return e;
  }
  private progress() { this.lastProgress = this.r.seconds; }

  private sample(x: number, z: number) {
    const { g, r } = this, { ps } = g, share = ps.flame / ps.flameMax, q = this.bot.eyes.fighters;
    const wide = viewOf(g);
    let close = 0, seen = 0;
    for (let i = 0; i < q.count; i++) {
      const e = q.ids[i]!;
      if (Fighter.side[e] !== Side.Dead || g.world.has(e, Corpse)) continue;
      const dx = Transform.x[e]! - x, dz = Transform.z[e]! - z;
      if (onScreen(dx, dz, wide)) seen++;
      if (dx * dx + dz * dz < 100 && g.nav.sight(x, z, Transform.x[e]!, Transform.z[e]!)) close++;
    }
    if (seen > r.crowd) { r.crowd = seen; r.crowdPlace = this.place; }
    const fighting = close > 0 && this.bot.doing !== 'look about';
    if (fighting) { r.fight[this.place] += 0.1; r.flame.fightMean += share; this.fightN++; }
    this.flameN++;
    r.flame.mean += share; r.lanternMean += ps.lanternRadius;
    if (share < 0.25) r.flame.under25++; if (share < 0.1) r.flame.under10++; if (share > 0.98) r.flame.full++;
    r.flame.bins[Math.min(9, Math.floor(share * 10))]!++;
    const v = ps.equipped.map((it) => (it ? it.name + it.score : '')).join('|');
    if (v !== this.equippedVersion) { if (v.length > this.equippedVersion.length || this.equippedVersion) r.upgrades++; this.equippedVersion = v; }
  }

  private event(i: number) {
    const { g, r } = this, e = g.events, me = g.player, a = e.a[i]!, b = e.b[i]!, c = e.c[i]!, v = e.v[i]!;
    switch (e.type[i]) {
      case Ev.Telegraph: {
        if (this.shapes.length > 64) this.shapes.shift();
        this.shapes.push({ by: a, from: g.time, due: g.time + e.w[i]! });
        break;
      }
      case Ev.Hit: {
        if (a !== me) { if (a >= 0 && Fighter.side[a] === Side.Dead) r.dealt += v; break; }
        const by = b >= 0 ? MODEL_FILES[Model.id[b]!] ?? 'unknown' : 'floor', max = Health.max[me]!;
        this.lastBy = c & HitFlag.Burn ? `${by} (burn)` : by;
        r.taken[this.place] = (r.taken[this.place] ?? 0) + v; r.takenBy[by] = (r.takenBy[by] ?? 0) + v;
        this.recent.push({ at: g.time, v });
        while (this.recent.length && this.recent[0]!.at < g.time - 1) this.recent.shift();
        r.worstSecond = Math.max(r.worstSecond, this.recent.reduce((s, h) => s + h.v, 0) / max);
        if (!(c & HitFlag.Burn) && v >= max * 0.1) {
          r.bigHits++;
          if (!this.shapes.some((s) => (s.by === b || b < 0) && g.time - s.from >= 0.45 && Math.abs(g.time - s.due) < 0.6)) { r.unannounced++; r.sudden.push(`${g.level.place} ${by}`); }
        }
        break;
      }
      case Ev.Death:
        // Her own company falls too: that is no kill.
        if (a === me || !(MODEL_FILES[c]! in r.killsBy)) break;
        r.kills++; r.killsBy[MODEL_FILES[c] ?? 'unknown'] = (r.killsBy[MODEL_FILES[c] ?? 'unknown'] ?? 0) + 1; this.progress(); break;
      case Ev.PlayerDead: {
        if (this.bossAt === -2) { r.diedAfterWinning = true; break; }
        const boss = g.world.deref(g.level.boss);
        r.deaths.push({ place: g.level.place, at: r.seconds, by: this.lastBy, level: g.ps.level, boss: boss >= 0 ? Health.hp[boss]! / Health.max[boss]! : -1 });
        if (this.bossAt >= 0) this.bossAt = -1;
        r.boss.phases = [0, 0, 0]; this.progress(); this.best = Infinity; break;
      }
      case Ev.PlayerRespawn: this.progress(); this.best = Infinity; this.recent.length = 0; break;
      case Ev.Cast: if (a === me && this.bar.includes(c)) r.casts[this.names[this.bar.indexOf(c)]!]!++; break;
      case Ev.Denied: if (this.bar.includes(c)) r.denied[this.names[this.bar.indexOf(c)]!]!++; break;
      case Ev.LevelUp: r.levelUps.push(r.seconds); break;
      case Ev.LootDrop: {
        // Something thrown out of a full bag is not a new find.
        const item = g.ps.floorItems[Loot.item[a]!];
        if (item) { if (this.found.has(item)) { r.thrown++; break; } this.found.add(item); }
        if (c < 3) r.drops[c]!++;
        break;
      }
      case Ev.LootPickup: if (c < 3) r.picked[c]!++; this.progress(); break;
      case Ev.BrazierLit: if (c < 3) { r.halls.push(g.level.lamps[c]!.place); this.lampAt = r.seconds; r.lamps.push({ hp: this.hpWas, chrism: this.chrismWas, low: 1, died: false }); } this.progress(); this.best = Infinity; break;
      case Ev.GateOpen: case Ev.ChestOpen: this.progress(); this.best = Infinity; break;
      case Ev.BossSpawn:
        r.boss.tries++; r.bossHp = this.hpWas; r.bossLow = 1; this.bossAt = r.seconds; this.bossHp = Infinity; this.phase = 0; r.boss.phases = [0, 0, 0];
        r.boss.levelAtStart = g.ps.level; r.boss.chrismAtStart = g.ps.chrism; this.progress(); break;
      case Ev.BossPhase: this.progress(); break;
    }
  }
}
