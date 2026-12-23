/**
 * What there is to see of the Long Way Home beside its ground (docs/LONGWAY.md, state game/jobs/road.ts): whoever walks behind her, each with a lantern of
 * their own colour; a light going out and coming on again; their footsteps; what rolls, trots or washes over the narrow places; the wind; and the windows at the end.
 */
import { DOOR } from '../world/roadnet.ts';
import { Ev } from '../core/events.ts';
import { LightFlag } from '../engine/lights.ts';
import type { View } from '../engine/view.ts';
import { Transform } from '../game/components.ts';
import { Across, BEHIND, ROAD } from '../game/data/longway.ts';
import type { Game } from '../game/game.ts';
import { crossed, road, RoadNews as News, Stage } from '../game/jobs/longway.ts';
import { CROSSING } from '../game/jobs/road.ts';
import { AreaId } from '../game/ids.ts';
import { D } from './decals.ts';
import type { Fx } from './index.ts';
import type { JobFx } from './jobs.ts';
import { Props } from './nights/props.ts';
import { HOME, type Rgb } from './palette.ts';
import { P, rnd, spread, type Spec } from './particles.ts';
import { Barrels, LANTERN, LIGHTS, sheepGeometry, TALL, Walkers } from './places/walkerart.ts';
import { coin, drop, dust, ember, flash, goldMote, smoke, wisp } from './recipes.ts';
import { makeNoise } from './textures.ts';

const WHITE: Rgb = [1, 1, 1], FOAM: Rgb = [0.55, 0.72, 0.78], WARNS: Rgb = [2.4, 0.42, 0.07], GUST: Rgb = [0.34, 0.4, 0.5], TRODDEN: Rgb = [0.13, 0.16, 0.22], WET: Rgb = [0.02, 0.026, 0.03];
/** One mote in each one's colour. */
const own: readonly Spec[] = LIGHTS.map((color) => ({ kind: P.Glow, color, life: 0.9, size: 0.05, end: 0.012, gravity: -0.8, drag: 1.6, wobble: 0.3, vary: 0.45 }));
const straw: Spec = { ...smoke, color: [0.24, 0.23, 0.26], life: 0.9, size: 0.5, end: 1.5, gravity: 0, drag: 0.4, cover: 0.2 };
/** LOOKS: seconds they stand on their doorstep and look round at her before they go in. Metres between two steps of theirs; a key of the lights that nobody else holds (index.ts); at most so many real lights among them. */
const STRIDE = 0.62, KEY = 6200, REAL = 3, DOORS = 12, LOOKS = 1.5;

export class LongwayFx implements JobFx {
  private readonly fx: Fx; private readonly folk: Walkers; private readonly barrel: Barrels; private readonly sheep: Props;
  /** By place behind her: how far into the stride, how much of one, how bright, how far down, how far seated; where the last foot fell. */
  private readonly phase = new Float32Array(BEHIND); private readonly wide = new Float32Array(BEHIND); private readonly lit = new Float32Array(BEHIND); private readonly duck = new Float32Array(BEHIND); private readonly sits = new Float32Array(BEHIND); private readonly foot = new Float32Array(BEHIND); private readonly turn = new Float32Array(BEHIND); private readonly gone = new Float32Array(BEHIND); /** Seconds on their own doorstep. */ private readonly turns = new Float32Array(BEHIND);
  /** The windows: how lit each is. */
  readonly panes = new Float32Array(DOORS); private readonly doors = new Uint8Array(DOORS); /** Seconds until whoever stands before it is in. */ private readonly opens = new Float32Array(DOORS); private near = 0; private blows = 0; private blowX = 0; private blowZ = 0;
  constructor(fx: Fx, v: View) {
    this.fx = fx; const n = makeNoise(); this.folk = new Walkers(BEHIND + 1, n); this.folk.add(v.scene);
    this.barrel = new Barrels(CROSSING, n); this.sheep = new Props('fx sheep', sheepGeometry(), CROSSING * 3, n, true); this.barrel.add(v.scene); this.sheep.add(v.scene);
  }
  attach(_g: Game) { this.lit.fill(0); this.sits.fill(0); this.gone.fill(0); this.turns.fill(0); this.opens.fill(0); this.panes.fill(0); this.doors.fill(0); this.blows = 0; const w = road.walkers; for (let i = 0; i < BEHIND; i++) { this.turn[i] = w.rot[i]!; if (w.who[i]! >= 0) { this.lit[i] = w.lit[i]!; this.sits[i] = 1 - w.lit[i]!; } } }
  event(g: Game, i: number): boolean {
    const b = g.events; if (b.type[i] !== Ev.Job || b.c[i]! < News.NextStretch) return false;
    const { fx } = this, p = fx.parts, x = b.x[i]!, z = b.z[i]!, y = floor(g, x, z), who = b.b[i]!, c = LIGHTS[who] ?? HOME;
    switch (b.c[i]) {
      case News.Joined: case News.LitAgain: p.burst(own[who]!, 22, x, y + 0.95, z, 0.15, 1.5, 1); p.spawn(flash, x, y + 0.95, z, 0, 0, 0, 1.2); fx.stamp(D.Shock, x, y, z, 3.2, 0, 1, 0.3, c, 0.7, 0, 0.7); fx.lights.flash(x, 1, z, c, 7, 6, 0.8); return true;
      // One breath: what is left of the light goes up, and then the smoke.
      case News.WentOut: p.burst(own[who]!, 9, x, 0.95, z, 0.06, 0.5, 1.2); for (let k = 0; k < 9; k++) p.spawn(k < 5 ? wisp : smoke, x + spread(0.06), 1 + k * 0.03, z + spread(0.06), 0, 0.5, 0, 1, k * 0.13); p.ring(dust, 7, x, 0.12, z, 0.2, 0.7, 0.2, 0.7); fx.stamp(D.Dark, x, 0, z, 2.2, 0, 1, 0, WHITE, 0, 0.5, 1.2); return true;
      case News.Ducked: p.ring(dust, 6, x, 0.12, z, 0.25, 0.9, 0.2, 0.6); return true;
      case News.Rested: p.ring(goldMote, 18, x, 0.4, z, 0.5, 1.2, 1.4); return true;
      case News.Pennies: p.burst(coin, Math.min(16, 4 + b.v[i]! / 4), x, 0.7, z, 0.4, 1.8, 3.2); return true;
      case News.Bought: p.burst(goldMote, 10, x, 1.1, z, 0.3, 0.9, 0.8); return true;
      case News.GotUp: p.burst(own[6]!, 46, x, 0.7, z, 0.5, 2.6, 2.4); fx.stamp(D.Shock, x, 0, z, 6, 0, 1, 0.4, LIGHTS[6]!, 1.1, 0, 0.9); fx.lights.flash(x, 1.4, z, LIGHTS[6]!, 14, 10, 1.1); return true;
      case News.Knocks: p.ring(dust, 9, x, 0.2, z, 0.3, 1.9, 0.6, 0.8); return true;
      case News.Gust: if (who === 1) { this.blows = 1; this.blowX = Math.sin(b.v[i]!); this.blowZ = Math.cos(b.v[i]!); } return true;
      // In at their own door: the window behind it is theirs from now on.
      case News.Door: { p.burst(own[who]!, 16, x, y + 0.9, z, 0.2, 0.8, 1); const h = this.homes(g); let best = -1, d = 1e9; for (let k = 0; k < Math.min(DOORS, h.length); k++) { const q = (h[k]!.x - x) ** 2 + (h[k]!.z - z) ** 2; if (q < d && !this.doors[k]) { d = q; best = k; } } if (best >= 0) { this.doors[best] = 1; this.opens[best] = LOOKS + 0.3; } return true; }
      default: return true;
    }
  }
  private homes(g: Game) { return g.dungeon.road?.hill.homes ?? NONE; }

  frame(_v: View, g: Game, alpha: number, warm: boolean) {
    const { fx, folk } = this, w = road.walkers, p = fx.parts, t = fx.time, dt = fx.dt, near = Math.min(1, dt * 9); folk.begin(); this.near = 0;
    const cold = g.dungeon.area === AreaId.Snow, wet = g.dungeon.area === AreaId.Weir;
    for (let i = 0; i < BEHIND; i++) {
      const who = w.who[i]!; if (who < 0) { this.lit[i] = this.wide[i] = this.gone[i] = 0; continue; }
      const x = w.px[i]! + (w.x[i]! - w.px[i]!) * alpha, z = w.pz[i]! + (w.z[i]! - w.pz[i]!) * alpha, on = w.lit[i] === 1, down = w.down[i]! > g.time && on, pace = w.pace[i]!;
      // At the door they turn round once more, hold up their light and bow; then they are gone in half a second, and nothing of them is left outside.
      let faces = w.rot[i]!, bows = 0; if (w.home[i]) { this.turns[i] = this.turns[i]! + dt; const s = this.turns[i]!; if (s < LOOKS) { faces = Math.atan2(Transform.x[g.player]! - x, Transform.z[g.player]! - z); bows = s > 0.45 && s < 1.15 ? Math.sin((s - 0.45) / 0.7 * 3.1416) * 0.5 : 0; } } else this.turns[i] = 0;
      if (w.home[i] && this.turns[i]! > LOOKS) { this.gone[i] = Math.min(1, this.gone[i]! + dt * 2.2); if (this.gone[i]! >= 1) continue; } else this.gone[i] = 0;
      this.wide[i] = this.wide[i]! + (Math.min(1, pace / 3.2) - this.wide[i]!) * near; this.phase[i] = (this.phase[i]! + pace * dt * (3.1416 / STRIDE) * 0.62) % 6.2832; this.lit[i] = this.lit[i]! + ((on ? 1 : 0) - this.lit[i]!) * Math.min(1, dt * (on ? 3 : 7)); this.duck[i] = this.duck[i]! + ((down ? 1 : 0) - this.duck[i]!) * Math.min(1, dt * 14); this.sits[i] = this.sits[i]! + ((on ? 0 : 1) - this.sits[i]!) * Math.min(1, dt * 3.4);
      let to = faces - this.turn[i]!; to -= Math.round(to / 6.2832) * 6.2832; this.turn[i] = this.turn[i]! + to * near;
      this.one(g, i, who, x, z, this.turn[i]!, this.phase[i]!, this.wide[i]!, this.lit[i]! * (1 - this.gone[i]!) * (road.wanted[i] ? 0.72 + 0.28 * Math.sin(t * 19 + i) * Math.sin(t * 7.3) - 0.3 * road.tug[i]! : 1), Math.max(bows, this.duck[i]!), this.sits[i]!, t);
      // Somebody has set out for this light: the ground says so, and how near they are to having it.
      if (road.wanted[i] && on && !down) fx.over.push(D.WarnCircle, x, floor(g, x, z), z, 0.85, 0, 1, 0, WARNS, 0.75, 0.2, Math.min(1, road.tug[i]!), i * 0.13, 0.5);
      // A foot falls twice in a stride: dust, a print in the snow, a wet one by the river.
      const step = Math.floor(this.phase[i]! / 3.1416); if (step !== this.foot[i]) { this.foot[i] = step; if (pace > 0.8) { const side = step ? 0.1 : -0.1, sx = Math.cos(this.turn[i]!) * side, sz = -Math.sin(this.turn[i]!) * side; if (cold || wet) fx.stamp(D.Print, x + sx, floor(g, x, z), z + sz, 0.16, Math.sin(this.turn[i]!), Math.cos(this.turn[i]!), 0, cold ? TRODDEN : WET, 1, cold ? 0.42 : 0.3, cold ? 6 : 2.4); else p.spawn(dust, x + sx, floor(g, x, z) + 0.06, z + sz, 0, 0.1, 0, 0.24); } }
      if (!on && this.sits[i]! > 0.8 && rnd() < dt * 0.9) { const a = this.turn[i]!; p.spawn(wisp, x - Math.cos(a) * 0.34 + Math.sin(a) * 0.3, 0.42, z + Math.sin(a) * 0.34 + Math.cos(a) * 0.3, 0, 0.3, 0, 0.7); }
    }
    if (road.waits >= 0) this.one(g, BEHIND, road.waits, road.waitsX, road.waitsZ, Math.atan2(Transform.x[g.player]! - road.waitsX, Transform.z[g.player]! - road.waitsZ), t * 0.9, 0.06, 0.85 + 0.15 * Math.sin(t * 3), road.stage === Stage.Fight ? 0.3 : 0, 0, t);
    folk.end(warm); this.over(g, t, dt, warm); this.wind(g, dt); this.windows(g, t);
  }
  /** Somebody, and the light they carry: a glow, a pool on the ground, and for the first few of them a real light. */
  private one(g: Game, i: number, who: number, x: number, z: number, turn: number, phase: number, wide: number, lit: number, duck: number, sits: number, t: number) {
    const { fx, folk } = this, q = folk.q, y = floor(g, x, z), c = LIGHTS[who]!, turned = ((turn % 6.2832) + 6.2832) % 6.2832, flicker = 1 + 0.08 * Math.sin(t * 11 + i * 2.3) + 0.05 * Math.sin(t * 17.3 + i);
    q[0] = x; q[1] = y; q[2] = z; q[3] = duck; q[4] = who; q[5] = turned; q[6] = phase; q[7] = wide; q[8] = lit * flicker; q[9] = sits; folk.put();
    if (lit < 0.03) return;
    const s = Math.sin(turned), k = Math.cos(turned), lx = x + LANTERN[0] * k + LANTERN[2] * s, lz = z - LANTERN[0] * s + LANTERN[2] * k, ly = y + (LANTERN[1] * TALL[who]! - sits * 0.62) * (1 - duck * 0.34);
    fx.parts.show(P.Glow, c, 0.5 * lit * flicker, lx, ly, lz, 0, 1, 0, 0.62, 0.62, 0.1 + i * 0.07, 0.2);
    const o = fx.decals.q; o[0] = lx; o[2] = lz; o[3] = 2.1; o[7] = 0.13 * lit * flicker; if (y === 0) fx.decals.pool(D.Glow, c); else { o[1] = y; o[4] = o[6] = o[8] = o[9] = o[10] = 0; o[5] = o[11] = 1; fx.decals.lay(D.Glow, c); }
    if (this.near++ < REAL) { const l = fx.lights.q; l[0] = lx; l[1] = ly + 0.25; l[2] = lz; l[3] = 2.1 * lit * flicker; l[4] = 4.6; fx.lights.keep(KEY + i, c, LightFlag.NoShadow); }
  }
  /** The narrow place. Each lane is marked before anything comes along it, and stays so until it is over. */
  private over(g: Game, t: number, dt: number, warm: boolean) {
    const { fx, barrel, sheep } = this, X = road.across, N = ROAD.narrow, k = X.kind, r = N.radius[k]!, p = fx.parts; barrel.begin(); sheep.begin();
    if (road.stage === Stage.Fight) for (let i = 0; i < CROSSING; i++) {
      if (!X.on[i]) continue;
      const at = crossed(g, i), dx = X.dx[i]!, dz = X.dz[i]!, len = X.len[i]!, soon = Math.min(1, Math.max(0, 1 - (X.from[i]! - g.time) / N.warns)), left = at < 0 ? 0 : at;
      fx.over.push(D.WarnLine, X.x[i]! + dx * (len + left) / 2, 0, X.z[i]! + dz * (len + left) / 2, r, dx, dz, Math.max(0.1, (len - left) / 2), WARNS, at < 0 ? 0.75 : 0.4, 0.2, soon, i * 0.13, 0.5);
      if (at < 0) { if (k === Across.Barrels && rnd() < dt * 7) p.spawn(dust, X.x[i]! + spread(0.4), 0.2, X.z[i]! + spread(0.4), dx, 0.3, dz, 0.7); continue; }
      const x = X.x[i]! + dx * at, z = X.z[i]! + dz * at, ends = Math.min(1, at / 0.6, (len - at) / 0.6), turn = Math.atan2(dx, dz) + 6.2832;
      if (k === Across.Barrels) { const q = barrel.q; q[0] = x; q[1] = 0.5 + 0.09 * Math.abs(Math.sin(at * 1.6 + i)); q[2] = z; q[3] = ends; q[4] = dx; q[5] = dz; q[6] = (at / 0.5) % 6.2832; barrel.put(); if (rnd() < dt * 16) p.spawn(dust, x - dx * 0.4 + spread(0.3), 0.12, z - dz * 0.4 + spread(0.3), -dx, 0.4, -dz, 0.6); }
      else if (k === Across.Flock) for (let n = 0; n < 3; n++) { const back = n * 0.62, side = (n - 1) * 0.55, hop = Math.abs(Math.sin(at * 3.1 + n * 1.3 + i)), q = sheep.q; q[0] = x - dx * back * 0.8 - dz * side; q[1] = hop * 0.12; q[2] = z - dz * back * 0.8 + dx * side; q[3] = ends * (0.95 + 0.08 * n); q[4] = turn + 0.12 * Math.sin(t * 5 + n * 2); q[5] = 0; sheep.put(WHITE); if (rnd() < dt * 5) p.spawn(dust, q[0], 0.1, q[2], -dx, 0.3, -dz, 0.5); }
      else { for (let n = 0; n < 3; n++) fx.decals.push(D.Ripple, x - dx * n * 0.7, 0, z - dz * n * 0.7, r * (1.15 - n * 0.12), dx, dz, 1, FOAM, 0.5 * ends * (1 - n * 0.25), 0.45 * ends * (1 - n * 0.3), (t * 0.9 + n * 0.3) % 1, i + n); for (let n = 0; n < 3; n++) if (rnd() < dt * 26) p.spawn(drop, x + spread(r) - dz * spread(r), 0.2, z + spread(r) + dx * spread(r), dx * 2.4, 1.6 + rnd() * 1.3, dz * 2.4, 0.9); }
    }
    barrel.end(warm); sheep.end(warm);
  }
  /** One hears it before it comes: grass and smoke lie down in its way, and the lights with them. */
  private wind(g: Game, dt: number) {
    const G = road.gust, { fx } = this, soon = G.at > 0 ? Math.max(0, 1 - (G.at - g.time) / ROAD.windEnd.warns) : 0, much = Math.max(soon * 0.55, this.blows); this.blows = Math.max(0, this.blows - dt * 0.8);
    if (much <= 0.02 || road.stage !== Stage.Fight) return;
    if (G.at > 0) { this.blowX = Math.sin(G.angle); this.blowZ = Math.cos(G.angle); }
    const x = this.blowX, z = this.blowZ, v = 5 + 9 * much; let n = dt * 60 * much; while (rnd() < n--) { const a = spread(11), b = spread(8); fx.parts.spawn(straw, fx.px + a * z - x * (6 + b), 0.5 + rnd() * 1.4, fx.pz - a * x - z * (6 + b), x * v, 0.1, z * v, 0.6 + 0.5 * much); }
    if (rnd() < dt * 5 * much) fx.decals.push(D.Shock, fx.px, 0, fx.pz, 8, x, z, 0.1, GUST, 0.05, 0, 0.5);
  }
  /** The houses at the end: each window comes on when somebody has gone in, and lies on the grass before it. */
  private windows(g: Game, t: number) {
    if (road.stage !== Stage.Hill) return;
    const h = this.homes(g), { fx } = this, dt = fx.dt;
    for (let k = 0; k < Math.min(DOORS, h.length); k++) {
      const q = h[k]!; if (this.opens[k]! > 0) this.opens[k] = this.opens[k]! - dt; const lit = this.doors[k] === 1 && this.opens[k]! <= 0; this.panes[k] = this.panes[k]! + ((lit ? 1 : 0) - this.panes[k]!) * Math.min(1, dt * 1.6); const m = this.panes[k]! * (1 + 0.04 * Math.sin(t * 5 + k * 1.9)), s = Math.sin(q.rot), c = Math.cos(q.rot);
      const W = DOOR + 0.95, wx = q.x + c * W, wz = q.z - s * W, d = g.dungeon, y = d.ground?.[Math.floor(q.z) * d.w + Math.floor(q.x)] ?? 0; if (m < 0.02) continue;
      fx.decals.push(D.Window, wx + s * 0.3, y, wz + c * 0.3, 0.62, s, c, 1.1, HOME, 0.75 * m, 0, 0.7); fx.parts.show(P.Glow, HOME, 0.3 * m, wx - s * 0.75, y + 1.5, wz - c * 0.75, 0, 1, 0, 1.5, 1.5, 0.3 + k * 0.05, 0.5);
      if (lit) { const l = fx.lights.q; l[0] = wx; l[1] = y + 1.5; l[2] = wz; l[3] = 5 * m; l[4] = 6; fx.lights.keep(KEY + 20 + k, HOME, LightFlag.NoShadow); if (rnd() < dt * 1.5) fx.parts.spawn(ember, wx + spread(0.3), y + 1.6, wz + spread(0.3), 0, 0.5, 0, 0.5); }
    }
  }
}
/** How high the ground is there: only the hill at the end is anything but level, and it goes up smoothly. */
function floor(g: Game, x: number, z: number): number {
  const d = g.dungeon, h = d.ground; if (!h || (road.stage !== Stage.Hill && road.stretch < 8)) return 0;
  const u = x - 0.5, v = z - 0.5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; if (i < 0 || j < 0 || i + 1 >= d.w || j + 1 >= d.h) return 0;
  const o = j * d.w + i; return Math.max(0, (h[o]! * (1 - a) + h[o + 1]! * a) * (1 - b) + (h[o + d.w]! * (1 - a) + h[o + d.w + 1]! * a) * b);
}
const NONE: readonly { x: number; z: number; rot: number }[] = [];
