/**
 * A stand-in for the game that follows docs/DESIGN.md just closely enough to try the scenarios on, without a browser.
 * Each entry of `bugs` breaks one rule. The scripts have to pass on the honest one and complain about every broken one.
 */
import { Clip, ModelId, SkillId } from '../../src/game/ids.ts';
import { Ev, HitFlag } from '../../src/core/events.ts';
import { Button } from '../../src/game/game.ts';
import { DEATH_LINES, ENDING, UI } from '../../src/game/text.ts';
import { NAME } from '../../src/ui/say.ts';

const DT = 1 / 60, KEYS = { q: 'Censer', w: 'Vigil', e: 'Snuff', r: 'Dawnfall', right: 'Lance' };
const COST = { Lance: 12, Censer: 9, Vigil: 25, Snuff: 18, Dawnfall: 100 }, HOLD = { Lance: 0.45, Censer: 0.6, Vigil: 0.6, Snuff: 0.8, Dawnfall: 1.2 };

export class StandIn {
  constructor(...bugs) { this.bugs = new Set(bugs); this.shots = []; this.pictureFaults = []; this.consoleErrors = []; this.size = [1280, 720]; this.defaults = {}; this.night(); this.screen = 'title'; }
  has(b) { return this.bugs.has(b); }
  night() {
    this.time = 0; this.ev = []; this.held = {}; this.ptr = { x: 20, z: 20 }; this.p = { x: 20, z: 20, hp: 100, act: null, actT: 0, dash: 0 };
    this.flame = 60; this.chrism = 3; this.steps = 2; this.unlocked = new Set(['Lance']); this.lamp = { x: 60, z: 20, lit: false, progress: 0 }; this.kills = 0; this.phase = 0; this.level = 'playing'; this.arena = true; this.naming = 0; this.said = false; this.gutter = 0;
    this.foes = [[1, 'TallowedA', 35], [2, 'Wickhound', 50], [3, 'Chandler', 80], [4, 'Tollman', 100]].map(([e, m, x]) => ({ e, model: ModelId[m], x, z: 40, hp: 50, max: 50, t: 0, seen: false, warned: 0 }));
    this.screen = 'play';
  }
  /** A press is dealt with on the next step, as in the game. */
  emit(type, o = {}) { this.ev.push({ t: this.time + DT, type, a: -1, b: -1, c: 0, v: 0, ...o }); }
  step() {
    const p = this.p; this.time += DT; this.gutter = Math.max(0, this.gutter - DT);
    if (p.act && (p.actT -= DT) <= 0) p.act = null;
    if (p.dash > 0) { p.dash -= DT; const a = Math.atan2(this.ptr.x - p.x, this.ptr.z - p.z); p.x += Math.sin(a) * 18 * DT; p.z += Math.cos(a) * 18 * DT; }
    const foe = this.foes.find((f) => Math.hypot(f.x - this.ptr.x, f.z - this.ptr.z) < 1), stand = this.held.Shift || foe;
    if (this.held.left && stand && !p.act) { p.act = 'reap1'; p.actT = 0.45; if (foe && !this.has('noKill')) this.hurt(foe, 10); }
    else if (this.held.left && !p.act && !(this.has('deafHold') && this.goal)) this.goal = { ...this.ptr };
    if (this.goal && !p.act && !p.dash > 0) { const d = Math.hypot(this.goal.x - p.x, this.goal.z - p.z), s = Math.min(d, 4.5 * DT); if (d < 0.05) this.goal = null; else { p.x += (this.goal.x - p.x) / d * s; p.z += (this.goal.z - p.z) / d * s; } }
    if (!this.held.left && this.wasHeld && this.heldFor > 0.3) this.goal = null;
    this.heldFor = this.held.left ? (this.heldFor ?? 0) + DT : this.heldFor; if (!this.held.left && !this.wasHeld) this.heldFor = 0; this.wasHeld = !!this.held.left;
    for (const f of this.foes) {
      const d = Math.hypot(f.x - p.x, f.z - p.z); if (d > 9 || this.p.hp <= 0) continue;
      if (!f.seen) { f.seen = true; this.emit(Ev.Alert, { a: f.e }); }
      f.t += DT;
      if (f.t > 1 && !f.warned) { f.warned = 1; if (!this.has('noWarning')) this.emit(Ev.Telegraph, { a: f.e, w: 0.6 }); }
      if (f.t > 1.6) { f.t = f.warned = 0; this.emit(Ev.Hit, { a: 0, b: f.e, c: HitFlag.OnPlayer, v: 15 }); if (!this.god) p.hp -= 15; if (p.hp <= 0) { p.hp = 0; this.level = 'dead'; this.screen = 'dead'; } }
    }
    const L = this.lamp; if (!L.lit && Math.hypot(L.x - p.x, L.z - p.z) < 3) { L.progress += DT / 2; if (L.progress >= 1) L.lit = true; }
    if (!this.phase && Math.hypot(200 - p.x, 200 - p.z) < 10) { this.phase = 1; this.foes.push({ e: 9, model: ModelId.Osmer, x: 200, z: 200, hp: 1000, max: 1000, t: -1e9, seen: true }); }
    // He asks; she has to be named; only then can the candle be put out.
    if (this.naming && (this.naming += DT) > 4) this.screen = this.said || this.has('unnamed') ? 'ask' : 'word';
  }
  hurt(f, v) {
    f.hp -= v;
    if (f.model === ModelId.Osmer) { this.phase = Math.max(this.phase, f.hp < 330 ? 3 : f.hp < 660 ? 2 : 1); if (this.phase === 2 && !this.has('noBossDark')) this.arena = false; if (f.hp <= 0) { this.level = 'naming'; this.naming = DT; } }
    if (f.hp <= 0) { this.foes = this.foes.filter((q) => q !== f); this.kills++; }
  }
  skill(s) {
    if (!this.unlocked.has(s) || this.p.act) return;
    if (this.flame < (s === 'Dawnfall' ? 40 : COST[s])) { if (!this.has('silentDenied')) this.emit(Ev.Denied, { c: SkillId[s] }); return; }
    if (!this.has('freeSkills')) this.flame -= s === 'Dawnfall' ? this.flame : COST[s];
    if (s === 'Dawnfall') this.gutter = 5;
    this.p.act = s.toLowerCase(); this.p.actT = HOLD[s]; this.emit(Ev.Cast, { c: SkillId[s] });
  }

  async open() { return 0; }
  async probe() { return { errors: this.has('pageError') ? [{ kind: 'error', text: 'x is not a function' }] : [], lost: null, bar: this.has('barBack') ? [0, 60, 40, 100] : [0, 50, 100], menus: this.has('menu') ? 1 : 0, defaults: this.defaults }; }
  async state() {
    const p = this.p, place = (a, x, z) => ({ x, z, lit: a, progress: 0 });
    return {
      time: this.time, state: this.level, place: 'stair', lampsLit: this.lamp.lit ? 1 : 0, kills: this.kills, lamps: [{ ...this.lamp }], arenaLamps: [place(this.arena, 190, 190)],
      player: { x: p.x, z: p.z, hp: p.hp, max: 100, clip: p.act ? Clip[p.act] : this.goal ? Clip.run : Clip.idle }, dead: p.hp <= 0, level: 1, flame: this.flame, light: this.gutter ? 3 : 9, chrism: this.chrism, steps: this.steps, bag: [],
      input: { aimX: this.ptr.x + (this.has('aimOff') ? 0.6 : 0), aimZ: this.ptr.z, hover: 0, held: (this.held.left ? Button.Move : 0) | (this.held.q ? Button.Censer : 0) },
      foes: this.foes.map((f) => ({ ...f })), boss: this.phase ? 9 : 0, bossPhase: this.phase, start: { x: 20, z: 20 }, bossAt: { x: 200, z: 200 },
      view: { w: this.size[0], h: this.size[1], aspect: this.has('squash') ? 16 / 9 : this.size[0] / this.size[1] }, focus: 'view',
      visible: { title: UI.start, play: '', pause: UI.resume, dead: `${this.has('lampLine') ? DEATH_LINES[6] : DEATH_LINES[0]}\n${UI.getUp}`, word: NAME, ask: ENDING.prompt, end: ENDING.again }[this.screen],
    };
  }
  async events(since = 0) { return this.ev.filter((e) => e.t > since); }
  async cheat(what, a, b) {
    if (what === 'to') { this.p.x = a; this.p.z = b; this.goal = null; }
    if (what === 'hp') { if (a < 0) this.p.hp = b; else { const f = this.foes.find((q) => q.e === a); if (f) { f.hp = b; if (f.model === ModelId.Osmer) this.hurt(f, 0); } } }
    if (what === 'flame') this.flame = a; if (what === 'god') this.god = !!a; if (what === 'ready') this.steps = 2;
    if (what === 'unlock') Object.keys(COST).forEach((s) => this.unlocked.add(s));
    if (what === 'free') return { x: a, z: b }; if (what === 'clear') return true;
  }
  async aim(x, z) { this.ptr = { x, z }; }
  async down(b = 'left') { this.held[b] = true; if (b === 'left') this.goal = null; if (KEYS[b]) this.skill(KEYS[b]); }
  async up(b = 'left') { this.held[b] = false; }
  async click(x, z, b) { await this.aim(x, z); await this.down(b); await this.sim(0.05); await this.up(b); }
  async keyDown(k) {
    this.defaults[{ Alt: 'AltLeft', ' ': 'Space' }[k] ?? k] = !this.has('browserKeys');
    if (k === 'Escape') this.screen = this.screen === 'pause' ? 'play' : 'pause';
    this.held[k] = true; if (KEYS[k]) this.skill(KEYS[k]);
    if (k === ' ' && this.steps && !(this.has('stiff') && this.p.act)) { this.steps--; this.p.act = 'dash'; this.p.actT = this.p.dash = 0.25; this.goal = null; }
    if (k === '1' && this.chrism && (this.p.hp < 100 || this.has('wasteChrism'))) { this.chrism--; this.p.hp = Math.min(100, this.p.hp + 40); }
  }
  async keyUp(k) { this.held[k] = false; }
  async press(k) { await this.keyDown(k); await this.sim(0.05); await this.keyUp(k); }
  async sim(s) { if (this.screen === 'pause' && !this.has('pauseRuns')) return false; for (let t = 0; t < s; t += DT) this.step(); return true; }
  async wall(ms) { await this.sim(ms / 1000); }
  async until(f, seconds = 10) { for (let t = 0; t <= seconds; t += 0.1) { const s = await this.state(); if (f(s)) return s; await this.sim(0.1); } return null; }
  async resize(w, h) { this.size = [w, h]; }
  async blur() { if (!this.has('stuckKeys')) this.held = {}; }
  async stall(ms) { if (this.has('spiral')) await this.sim(ms / 1000); }
  async pressText(text) {
    if (text === UI.start) this.screen = 'play';
    if (text === UI.getUp) { this.p.hp = 100; this.level = 'playing'; this.screen = 'play'; if (!this.has('upHere')) { this.p.x = this.p.z = 20; } }
    if (text === NAME && this.screen === 'word') { this.said = true; this.naming = DT; this.screen = 'play'; }
    if (text === ENDING.prompt) { this.level = 'ended'; this.screen = 'end'; this.naming = 0; }
    if (text === ENDING.again) { const k = this.kills; this.night(); if (this.has('keeps')) this.kills = k; }
  }
  async shot(n) { this.shots.push(n); return { stats: {} }; }
  async strip(n, count = 8, gap = 0.08) { this.shots.push(n); await this.sim((count - 1) * gap); return { change: [this.has('stillPicture') ? 0 : 5] }; }
}
