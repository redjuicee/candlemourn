/**
 * Sound. Reads the simulation, plays baked samples; no files are loaded.
 *
 *   import { audioPresenter, onBaking } from './audio/index.ts';
 *
 * `audioPresenter.init` bakes every sound in workers and waits for them, so call it behind the
 * loading screen. The AudioContext is made there too but sleeps until the first click or key press anywhere.
 */
import { Fate, type Bodies } from '../engine/bodies.ts';
import { BEAT, MANY, moments, NEARLY } from '../engine/moments.ts';
import type { Presenter, View } from '../engine/view.ts';
import { Ev, HitFlag, type EventReader } from '../core/events.ts';
import { Anim, Corpse, Fighter, Health, Model, Transform } from '../game/components.ts';
import { isBoss } from '../game/data/skills.ts';
import type { Game } from '../game/game.ts';
import { AreaId, Bar, classOfSkill, Clip, MODEL_FILES, ModelId, modelsFor, Rarity, Side, SkillId, TelegraphShape, UiSound, roleOf, type Place } from '../game/ids.ts';
import { kitFor } from '../game/player/kits/index.ts';
import { OSMER } from '../game/text.ts';
import { likeOf } from '../game/data/more.ts';
import type { Query } from '../core/ecs.ts';
import { onSetting, settings, silentPage } from '../ui/settings.ts';
import { shell } from '../ui/shell.ts';
import { Bank, RATE } from './bank.ts';
import { Group, Mixer, soundId as id, type Voice } from './mixer.ts';
import { Music, type MusicState } from './music.ts';
import { bidder } from './kits/bidder.ts';
import { field } from './kits/field.ts';
import type { KitSounds } from './kits/kit.ts';
import { companyHeard } from './kits/company.ts';
import { dogHeard, hisPaw } from './kits/farthing.ts';
import { isHers } from '../game/systems/farthing.ts';
import { NightSounds, tonightsAir, type Tonight } from './kits/nights.ts';
import { before, warn, type PlaceSounds } from './kits/place.ts';
import { eater } from './kits/eater.ts';
import { mourner } from './kits/mourner.ts';
import { ringer } from './kits/ringer.ts';
import { school } from './kits/school.ts';
import { snowKit } from './kits/snow.ts';
import { sexton } from './kits/sexton.ts';
import { teller } from './kits/teller.ts';
import { jobHeard, jobRoom } from './kits/jobs.ts';
import { moreBegins, moreLands, moreWarned } from './kits/more.ts';
import { fromAll, JobId } from '../game/data/jobs.ts';
import { wakeSounds } from './kits/wake.ts';
import { extraHeard } from './kits/extras.ts';
import { noticeHeard, noticeRoom } from './kits/notice.ts';
import { longwayRoom } from './kits/longway.ts';
import { weir } from './kits/weir.ts';
import { Mend } from '../game/data/house.ts';
import { stands } from '../game/mending.ts';
import { HOUSE_DOOR } from '../game/systems/home.ts';
import { CLOCK, DRIP, DRIPS, TICKS } from '../world/furnish.ts';
import { DOOR } from '../world/homespots.ts';
import { ROOFED } from '../game/data/weather.ts';
import { weatherNow } from '../game/weather.ts';
import { ROOMS, SMALL } from './rooms.ts';
import type { Night, SoundName } from './sounds.ts';
import { pad } from '../engine/pad.ts';

const N = {
  hammering: id('hammering'), doorBell: id('doorBell'), bucketDrop: id('bucketDrop'), clockTick: id('clockTick'),
  swing: id('swing'), swingHeavy: id('swingHeavy'), lanceCast: id('lanceCast'), lanceBurst: id('lanceBurst'), censer: id('censer'), vigilPlant: id('vigilPlant'), vigilHum: id('vigilHum'),
  snuffFall: id('snuffFall'), snuffLand: id('snuffLand'), finish: id('finish'), dawnDraw: id('dawnDraw'), dawnBurst: id('dawnBurst'), gutter: id('gutter'), step: id('step'), drink: id('drink'),
  hurt: id('hurt'), pin: id('pin'), low: id('low'), footStone: id('footStone'), footWax: id('footWax'), crit: id('crit'), burnTick: id('burnTick'), claws: id('claws'), footHeavy: id('footHeavy'), footSoft: id('footSoft'),
  swipeWax: id('swipeWax'), lunge: id('lunge'), leap: id('leap'), lob: id('lob'), splat: id('splat'), slamRise: id('slamRise'), slam: id('slam'), sweepIron: id('sweepIron'),
  osmerSweep: id('osmerSweep'), osmerFloor: id('osmerFloor'), osmerRise: id('osmerRise'), osmerGasp: id('osmerGasp'), osmerReach: id('osmerReach'), osmerSnuffout: id('osmerSnuffout'), osmerSummon: id('osmerSummon'), osmerStrike: id('osmerStrike'), phase: id('phase'), murmur: id('murmur'),
  lampLit: id('lampLit'), lampOut: id('lampOut'), gate: id('gate'), chest: id('chest'), pickup: id('pickup'), levelUp: id('levelUp'), denied: id('denied'), wentOut: id('wentOut'), relit: id('relit'), greatOut: id('greatOut'), bell: id('bell'), manyBell: id('manyBell'), greatReady: id('greatReady'), houndBreath: id('houndBreath'),
  penny: id('penny'), purse: id('purse'), doorOpen: id('doorOpen'), doorPass: id('doorPass'), bundleFall: id('bundleFall'), bundleGot: id('bundleGot'), footWood: id('footWood'), burntUp: id('burntUp'),
};
const LOOT = [id('lootPlain'), id('lootKept'), id('lootCherished'), id('lootCherished')];
const UI = [id('uiHover'), id('uiClick'), id('uiOpen'), id('uiClose'), id('uiEquip'), id('denied'), id('title'), id('coins'), id('dip'), id('dipChange'), id('cupboard'), id('pointSpent'), id('pointsBack'), id('leaf')];
/** By NpcId. */
const GREET = [-1, id('idaMurmur'), id('bessMurmur'), id('tobitMurmur'), id('maudMurmur')];
/** By ModelId: what a blow sounds like on it, how it falls, how it notices. */
const list = (a: Partial<Record<number, SoundName>>, other: SoundName) => Array.from({ length: MODEL_FILES.length }, (_, i) => id(a[i] ?? other));
const HIT = list({ [ModelId.Wickhound]: 'hitHound', [ModelId.Chandler]: 'hitCloth', [ModelId.Tollman]: 'hitIron', [ModelId.Osmer]: 'hitOsmer', [ModelId.Guest]: 'hitCloth', [ModelId.Table]: 'eaterChairHit' }, 'hitWax');
const FALL = list({ [ModelId.Wickhound]: 'fallHound', [ModelId.Chandler]: 'fallMonk', [ModelId.Tollman]: 'fallIron' }, 'fallWax');
const NOTICE = list({ [ModelId.Wickhound]: 'noticeHound', [ModelId.Chandler]: 'noticeMonk', [ModelId.Tollman]: 'noticeIron' }, 'noticeWax');

/** How the other classes sound, by ClassId. The Mourner's own are in this file. */
const KITS: readonly (KitSounds | null)[] = [mourner, ringer, sexton, teller, bidder, eater];
/** How the other places sound, by AreaId. The abbey's own are in this file. */
const PLACES: readonly (PlaceSounds | null)[] = [null, weir, field, school, snowKit];
const SMALL_ID = SMALL.map((n) => id(n));
/** What a night needs baked. */
const nightOf = (g: Game): Night => { const who = modelsFor(g.run.area), all = fromAll(g.run.job, g.run.area); return { all, area: g.run.area, abbeys: all || who.includes(ModelId.TallowedA) || who.includes(ModelId.Osmer), cls: g.ps.cls, job: g.run.job, dog: isHers(g.home.candles), thunder: weatherNow()?.thunder === true }; };

/** The place's own sound for a body, or the usual one. */
const own = (theirs: Int16Array | undefined, model: number, usual: readonly number[]) => { const k = theirs ? theirs[model] ?? -1 : -1; return k >= 0 ? k : usual[model] ?? usual[0]!; };

const SPEAK = (Ev as Record<string, number>)['Speak'] ?? -1, GATE_CLOSE = (Ev as Record<string, number>)['GateClose'] ?? -1;
const ENDING_MOMENTS = Object.keys(OSMER).indexOf('named');

/** Any context can be used, so the test page can run the whole mix faster than real time. */
export class SoundStage {
  readonly mixer: Mixer; readonly music: Music;
  private readonly wind: GainNode; private readonly windCut: BiquadFilterNode; private readonly flame: GainNode; private readonly rain: GainNode;
  /** The near strip and the far one of a place outdoors, and what share of them there is just now. */ private readonly near: GainNode; private readonly far: GainNode; private nearly = 1; private farly = 1;
  private readonly wait = new Float32Array(SMALL.length); private place: Place | '' = ''; private n = 7;
  /** What tonight does to the air of every room. */ private tonight: Tonight = { wind: 1, cutoff: 1, flame: 1 };
  constructor(ctx: BaseAudioContext, bank: Bank) {
    this.mixer = new Mixer(ctx, bank); this.music = new Music(this.mixer, bank);
    const room = this.mixer.groups[Group.Room]!;
    this.wind = ctx.createGain(); this.wind.gain.value = 0; this.windCut = ctx.createBiquadFilter(); this.windCut.type = 'lowpass'; this.windCut.frequency.value = 500; this.windCut.Q.value = 0.4;
    this.flame = ctx.createGain(); this.flame.gain.value = 0;
    this.rain = ctx.createGain(); this.rain.gain.value = 0;
    this.near = ctx.createGain(); this.near.gain.value = 0; this.near.connect(room); this.far = ctx.createGain(); this.far.gain.value = 0; this.far.connect(room);
    for (let i = 0; i < bank.beds.length; i++) { const s = ctx.createBufferSource(); s.buffer = bank.beds[i]!; s.loop = true; s.connect(i ? this.far : this.near); s.start(); }
    this.windCut.connect(this.wind); this.wind.connect(room); this.flame.connect(room); this.rain.connect(room);
    if (bank.air) { const s = ctx.createBufferSource(); s.buffer = bank.air; s.loop = true; s.connect(this.windCut); s.start(); }
    if (bank.flame) { const s = ctx.createBufferSource(); s.buffer = bank.flame; s.loop = true; s.connect(this.flame); s.start(); }
    if (bank.rain) { const s = ctx.createBufferSource(); s.buffer = bank.rain; s.loop = true; s.connect(this.rain); s.start(); }
  }
  private random() { this.n = (Math.imul(this.n, 1664525) + 1013904223) >>> 0; return this.n / 4294967296; }
  enter(place: Place, tonight = this.tonight) {
    if (place === this.place && tonight === this.tonight) return;
    this.tonight = tonight;
    const a = ROOMS[place], q = tonight, now = this.mixer.ctx.currentTime, first = this.place === ''; this.place = place; this.music.place = place;
    this.mixer.space(a.space, first ? 0.1 : 1.2);
    this.wind.gain.setTargetAtTime(a.wind * q.wind * 0.8, now, first ? 1 : 0.8); this.windCut.frequency.setTargetAtTime(a.cutoff * q.cutoff, now, 0.8); this.flame.gain.setTargetAtTime(a.flame * q.flame * 0.9, now, 0.8); this.rain.gain.setTargetAtTime(place === 'house' ? 0.42 : (q.rain ?? 0) * (ROOFED.has(place) ? 1.15 : 1), now, place === 'house' ? 0.8 : 0.25);
    for (let i = 0; i < SMALL.length; i++) this.wait[i] = (a[SMALL[i]!] ?? 0) * this.random();
    this.beds(1, first ? 1 : 0.8);
  }
  private beds(share: number, seconds: number) { const a = ROOMS[this.place || 'stair'], now = this.mixer.ctx.currentTime; this.near.gain.setTargetAtTime((a.near ?? 0) * this.nearly * share, now, seconds); this.far.gain.setTargetAtTime((a.far ?? 0) * this.farly * share, now, seconds); }
  /** The river goes down, the corn comes up: shares of what the room has. */
  bed(near: number, far: number) { this.nearly = near; this.farly = far; this.beds(1, 1.6); }
  /** hush 0..1 takes the air out of the room, for the end. */
  hush(v: number, seconds: number) { const now = this.mixer.ctx.currentTime, a = this.place ? ROOMS[this.place] : ROOMS.stair; this.wind.gain.setTargetAtTime(a.wind * this.tonight.wind * 0.8 * (1 - v * 0.8), now, seconds); this.flame.gain.setTargetAtTime(a.flame * this.tonight.flame * 0.9 * (1 - v), now, seconds); this.beds(1 - v * 0.85, seconds); }
  ambience(dt: number) {
    if (!this.place) return;
    const a = ROOMS[this.place];
    for (let i = 0; i < SMALL.length; i++) {
      const every = a[SMALL[i]!] ?? 0; if (every === 0) continue;
      if ((this.wait[i] = this.wait[i]! - dt) > 0) continue;
      this.wait[i] = every * (0.35 + this.random() * 1.3);
      this.mixer.play(SMALL_ID[i]!, 0.6 + this.random() * 0.9, 0.85 + this.random() * 0.3, this.random() * 1.6 - 0.8, 1800 + this.random() * 6000, 0, Group.Room, 1.2);
    }
  }
  /** The last few heavy blows of the dead: when and where. */
  private readonly slams = new Float64Array(12).fill(-99); private slam = 0; private floorAt = -99;
  /** How loud a blow is that follows another on the same spot: a ring running outwards is not a second clapper. */
  private echo(x: number, z: number, t: number, within: number, share: number) {
    let again = false; const s = this.slams;
    for (let i = 0; i < 12; i += 3) if (t - s[i]! < within && Math.abs(s[i + 1]! - x) + Math.abs(s[i + 2]! - z) < 1) again = true;
    s[this.slam] = t; s[this.slam + 1] = x; s[this.slam + 2] = z; this.slam = (this.slam + 3) % 12;
    return again ? share : 1;
  }
  /** Ways that more than one thing sounds. */
  impact(skill: number, x: number, z: number, kind = -1) {
    const m = this.mixer, t = m.ctx.currentTime;
    switch (skill) {
      case SkillId.Lance: m.playAt(N.lanceBurst, x, z); break;
      case SkillId.Vigil: m.playAt(N.vigilPlant, x, z); m.playAt(N.vigilHum, x, z, 1, 1, t + 0.1); break;
      case SkillId.Snuff: m.playAt(N.snuffLand, x, z); m.duck(0.6, 0.15); break;
      case SkillId.Dawnfall: m.playAt(N.dawnBurst, x, z); m.duck(0.25, 1.3); m.playAt(N.gutter, x, z, 1, 1, t + 1.5); break;
      case SkillId.WaxLob: m.playAt(N.splat, x, z); break;
      // The ring that follows the clapper is the same blow, further off and lighter.
      case SkillId.TollSlam: { const k = this.echo(x, z, t, 0.8, 0.3); m.playAt(N.slam, x, z, k, k < 1 ? 1.3 : 1); if (k === 1) m.duck(0.5, 0.3); break; }
      // Eight spokes land together and are one sound (its gap sees to that); rings follow each other and only the first is whole.
      case SkillId.OsmerFloor: { if (t - this.floorAt < 0.05) break; const k = t - this.floorAt < 1.1 ? 0.45 : 1; this.floorAt = t; m.playAt(N.osmerFloor, x, z, k); if (k === 1) m.duck(0.5, 0.6); break; }
      case SkillId.OsmerFrenzy: m.playAt(N.osmerStrike, x, z); break;
      default: KITS[classOfSkill(skill)]?.impact(m, skill, x, z, kind);
    }
  }
}

export class Sound implements Presenter {
  readonly name = 'sound';
  bank = new Bank(); stage: SoundStage | null = null; /** Outside the abbey: how it is there. */ private here: PlaceSounds | null = null;
  private ctx: AudioContext | null = null; private g!: Game; private events!: EventReader; private baked: Promise<void> | null = null; private foes!: Query;
  private readonly nights = new NightSounds(); private air: Tonight | null = null;
  private place: Place | '' = ''; private heat = 0; private hp = 1; private state: Game['level']['state'] = 'playing'; private censer: Voice | null = null; private lowIn = 0; private breath = 0; private beasts = 0; private near = 0; private check = 0; private endAt = 0; private bellIn = -1; private pausedFor = false;
  onBaking: ((share: number) => void) | null = null;
  /** Settles when the mix stands, asleep. */
  built: Promise<void> = Promise.resolve();

  init(_v: View, g: Game): Promise<void> {
    this.g = g; this.events = g.events.reader(); this.foes = g.world.query(Fighter, Model, Transform);
    this.clear(); this.nights.begin(g); this.arrive(g);
    if (!this.baked) {
      this.bank = new Bank(nightOf(g));
      // The mix is built as soon as its rooms are baked, not after the last sound: an echo costs the main thread 20 ms and more, and on a
      // computer slow enough to go in before all the sounds are there that came as one long frame in the middle of play.
      const built = (this.built = this.bank.rooted.then(() => this.build()));
      this.baked = Promise.all([this.bank.fill((s) => this.onBaking?.(s)), built]).then(() => {});
      const wake = () => this.wake(), w = window;
      for (const e of ['pointerdown', 'keydown', 'touchend'] as const) w.addEventListener(e, wake, { capture: true, passive: true });
      // A button of a controller counts too, where the browser lets it; where it doesn't, this asks again at the next one.
      pad.awaited = () => { this.wake(); if (this.ctx?.state === 'running') pad.awaited = null; };
      document.addEventListener('visibilitychange', () => { if (this.ctx && this.touched) void (document.hidden ? this.ctx.suspend() : this.ctx.resume()); });
      shell.sound = (c) => this.ui(c); shell.tune = (t) => { this.tuned = t; }; shell.hum = () => { const s = this.stage; if (s && this.tuned && (this.ctx!.state === 'running' || this.awake)) { s.music.set(this.tuned); s.music.tick(s.mixer.ctx.currentTime); } };
      shell.murmur = () => { const m = this.stage?.mixer; if (m) this.murmur(m, this.voice); };
      onSetting((k) => { if (k.startsWith('vol') || k === 'muted') this.volumes(); });
    }
    return this.baked;
  }
  private arrive(g: Game) { this.here = fromAll(g.run.job, g.run.area) ? wakeSounds : PLACES[g.run.area] ?? null; this.here?.begin(g); this.stage?.bed(1, 1); }
  /** Builds the whole mix while the loading screen is still up. It stays asleep, whatever the browser would allow. */
  private build() {
    try { this.ctx = new AudioContext({ latencyHint: 'interactive', sampleRate: RATE }); } catch { try { this.ctx = new AudioContext(); } catch { return; } }
    if (!this.touched) void this.ctx.suspend();
    this.stage = new SoundStage(this.ctx, this.bank); this.volumes(); this.place = '';
  }
  /** For the test page: the same presenter, played into a context that runs faster than real time. */
  offline(ctx: BaseAudioContext, bank: Bank, g: Game) {
    this.g = g; this.events = g.events.reader(); this.foes = g.world.query(Fighter, Model, Transform); this.baked = Promise.resolve(); this.nights.begin(g);
    this.ctx = ctx as AudioContext; this.bank = bank; this.stage = new SoundStage(ctx, bank); this.arrive(g); this.awake = true; this.volumes();
    return this.stage;
  }
  private awake = false;
  /** The first press of anything wakes it; later ones only bring a sleeping context back. */
  private wake() { this.touched = true; if (this.ctx?.state === 'suspended' && !document.hidden) void this.ctx.resume(); }
  private touched = false; private lastTime = 0; private tuned: '' | 'after' | 'song' = '';
  private volumes() {
    const m = this.stage?.mixer; if (!m) return; const s = settings, a = s.muted || silentPage ? 0 : s.volMaster, low = this.pausedFor ? 0.6 : 1;
    m.volume(Group.Sound, a * s.volSound); m.volume(Group.Room, a * s.volRoom * low); m.volume(Group.Music, a * s.volMusic * low); m.volume(Group.Voice, a * s.volVoice); m.volume(Group.Ui, a * s.volSound); m.volume(Group.Warn, a * s.volSound);
  }
  private ui(c: number) { this.stage?.mixer.play(UI[c] ?? N.denied, c === UiSound.Error ? 0.8 : 1, 1, 0, 18000, 0, Group.Ui); }
  private clear() { this.place = ''; this.heat = 0; this.hp = 1; this.state = 'playing'; this.censer = null; this.bellIn = -1; this.endAt = 0; this.stage?.hush(0, 0.5); this.stage?.music.set('none'); }
  reset(v: View, g: Game) { const c = this.censer; if (c) this.stage?.mixer.release(c); void this.init(v, g); }

  /** The bucket, the clock, and whichever beat of each was heard last. */
  private dropped = 0; private ticked = 0;
  private atHome(m: Mixer, g: Game) {
    const { mat } = g.dungeon.home!, n = Math.floor((g.time - 0.72) / DRIPS), t = Math.floor(g.time / TICKS);
    if (n !== this.dropped) { this.dropped = n; if (stands(g, Mend.roof) === 0) m.playAt(N.bucketDrop, mat.x - DOOR.x + DRIP.x, mat.z - 1.35 + DRIP.z); }
    if (t !== this.ticked) { this.ticked = t; if (stands(g, Mend.clock) > 0) m.playAt(N.clockTick, mat.x - DOOR.x + CLOCK.x, mat.z - 1.35, 1, t & 1 ? 1 : 0.86); }
  }
  frame(v: View, g: Game, _alpha: number, dt: number) {
    if (g !== this.g || g.time < this.lastTime - 0.5) void this.init(v, g);
    this.lastTime = g.time;
    const r = this.events, s = this.stage;
    // Before the first press time stands still in there, and anything played would pile up on the first instant.
    if (!s || (this.ctx!.state !== 'running' && !this.awake)) { while (r.next()) { /* nobody is listening yet */ } return; }
    const m = s.mixer, ev = g.events, p = g.player, lv = g.level;
    m.x = v.focusX; m.z = v.focusZ; this.bodies = v.crowd?.bodies ?? null;
    const held = shell.paused || shell.reading; if (held !== this.pausedFor) { this.pausedFor = held; this.volumes(); }
    const air = tonightsAir(g); if (lv.place !== this.place || air !== this.air) { this.place = lv.place; this.air = air; this.voice = g.run.area === AreaId.Weir ? 1.28 : g.run.area === AreaId.School ? 1.36 : g.run.area === AreaId.Snow ? 1.1 : 1; s.enter(lv.place, air); }
    while (r.next()) this.event(g, s, ev.type[r.i]!, r.i);
    s.music.tick(m.ctx.currentTime);
    if (shell.paused) return;
    this.nights.frame(m, g);
    if (g.home.inside && g.dungeon.home) this.atHome(m, g);

    s.ambience(dt); this.here?.frame(s, g, dt); jobRoom(s.mixer, g, dt); if (g.run.job === JobId.Home) longwayRoom(s.mixer, g, dt); noticeRoom(s.mixer, g, dt);
    this.heat = Math.max(0, this.heat - dt * 0.09);
    // The lantern on its chain: heard for as long as the animation plays.
    const spinning = p >= 0 && Anim.clip[p] === Clip.censer && !g.ps.dead;
    if (spinning && !this.censer) this.censer = m.play(N.censer, 1); else if (!spinning && this.censer) { m.release(this.censer, 0.25); this.censer = null; }
    if (p >= 0) this.body(g, m, p, dt);
    if ((this.check -= dt) <= 0) { this.check = 0.25; this.count(g, p); }
    if (this.beasts > 0 && (this.breath -= dt) <= 0) { this.breath = 1.6 + (g.tick % 17) * 0.12; const e = this.beasts - 1; if (g.world.isAlive(e)) m.playAt(N.houndBreath, Transform.x[e]!, Transform.z[e]!); }
    this.osmer(g, m);
    this.answers(g, m);
    KITS[g.ps.cls]?.frame?.(m, g, dt);
    if (lv.state !== this.state) this.turn(g, s, lv.state);
    if (this.endAt > 0 && (this.endAt -= dt) <= 0) { s.music.set('song'); this.endAt = 0; this.bellIn = 25 * 6 * 0.345 + 8; }
    if (this.bellIn > 0 && (this.bellIn -= dt) <= 0) { this.bellIn = -1; m.play(N.bell, 1, 1, -0.4, 1600); }
    s.music.heat = Math.min(1, Math.max(this.heat, this.near)); s.music.set(this.mood(g));
  }

  /** Two of his moves are gestures, not blows: heard when he starts them. */
  private osmer(g: Game, m: Mixer) {
    const e = g.level.boss > 0 ? g.world.deref(g.level.boss) : -1, c = e >= 0 ? Anim.clip[e]! : -1;
    if (c === this.gesture) return;
    this.gesture = c;
    if (e >= 0 && Model.id[e] !== ModelId.Osmer) { this.here?.gesture(m, c, Transform.x[e]!, Transform.z[e]!); return; }
    if (c === Clip.snuffout) { m.playAt(N.osmerSnuffout, Transform.x[e]!, Transform.z[e]!); m.duck(0.2, 1.8); } else if (c === Clip.summon) m.playAt(N.osmerSummon, Transform.x[e]!, Transform.z[e]!);
  }
  private gesture = -1;

  /** Your own wax: a pin drops at every quarter, and a slow knock when there is little left. */
  private body(g: Game, m: Mixer, p: number, dt: number) {
    const h = Math.max(0, Health.hp[p]! / Math.max(1, Health.max[p]!));
    if (h < this.hp && h > 0) for (let q = 1; q < 4; q++) if (this.hp > q / 4 && h <= q / 4) { m.play(N.pin, 0.9); break; }
    this.hp = h;
    if (h > 0 && h < NEARLY && !g.ps.dead && g.level.state === 'playing') { if ((this.lowIn -= dt) <= 0) { this.lowIn = BEAT; m.play(N.low, 1); } } else this.lowIn = 0;
  }
  /** Many finished at once: one low bell, lower the more there were. And the great skill, when it can be used again. */
  private answers(g: Game, m: Mixer) {
    if (moments.told !== this.told) { this.told = moments.told; const n = Math.min(20, moments.total) - MANY.from; m.play(N.manyBell, 0.75 + n * 0.017, 1.12 - n * 0.036); m.duck(0.7, 0.9); }
    const { ps } = g, id = kitFor(ps.cls).bar[Bar.R]!, waits = ps.cooldown[id]! > 0.02;
    if (this.waiting && !waits && ps.unlocked[id] && !ps.dead && !g.home.inside && g.level.state === 'playing') m.play(N.greatReady, 1, 1, 0, 18000, 0, Group.Ui);
    this.waiting = waits;
  }
  private told = moments.told; private waiting = false;
  private count(g: Game, p: number) {
    const q = this.foes; let n = 0, beast = 0, best = 14; const px = p >= 0 ? Transform.x[p]! : 0, pz = p >= 0 ? Transform.z[p]! : 0;
    for (let i = 0; i < q.count; i++) {
      const e = q.ids[i]!; if (Fighter.side[e] !== Side.Dead || g.world.has(e, Corpse) || isBoss(Model.id[e]!)) continue;
      const dx = Transform.x[e]! - px, dz = Transform.z[e]! - pz, d = Math.sqrt(dx * dx + dz * dz);
      if (d < 11 && Anim.clip[e] !== Clip.idle && Anim.clip[e] !== Clip.sit) n++;
      if (Model.id[e] === ModelId.Wickhound && d < best && d > 3 && Anim.clip[e] !== Clip.idle) { best = d; beast = e + 1; }
    }
    this.beasts = beast;
    // A crowd is only a fight once blows have fallen; on its own it is a worry.
    this.near = this.heat > 0.15 ? Math.min(1, 0.25 + n / 26) : Math.min(0.25, n * 0.03);
  }
  private mood(g: Game): MusicState {
    const lv = g.level; if (this.tuned) return this.tuned;
    // That night brings its own: six voices, and then none (kits/notice.ts).
    if (g.run.job === JobId.Notice) return 'none';
    if (lv.state === 'dead' || g.ps.dead) return 'dead';
    if (g.home.inside) return 'home';
    if (lv.state === 'naming') return 'naming';
    if (lv.state === 'ended') return this.stage!.music.state === 'song' || this.stage!.music.state === 'after' ? this.stage!.music.state : 'naming';
    if (lv.boss > 0 && lv.bossPhase > 0) return lv.bossPhase === 1 ? 'boss1' : lv.bossPhase === 2 ? 'boss2' : 'boss3';
    if (roleOf(lv.place) === 'way') return 'stair';
    return this.stage!.music.heat > (this.stage!.music.state === 'fight' ? 0.22 : 0.34) ? 'fight' : 'walk';
  }
  private turn(g: Game, s: SoundStage, to: Game['level']['state']) {
    this.state = to; if (g.run.job === JobId.Notice) return;
    // The last page opened again: that candle has been out for a while.
    if (to === 'ended' && g.level.seconds > 0) { s.mixer.duck(0, 3); s.mixer.play(this.here?.out ?? N.greatOut, 1); s.hush(1, 0.4); this.endAt = this.here?.songAt ?? 6; }
    if (to === 'naming') s.hush(0.3, 3);
  }

  /** The two that come by the dozen have a function each, small enough for the compiler to put everything they call into. */
  private hit(g: Game, m: Mixer, i: number) {
    const ev = g.events, a = ev.a[i]!, c = ev.c[i]!, x = ev.x[i]!, z = ev.z[i]!, v = ev.v[i]!, here = this.here;
    if (c & HitFlag.OnPlayer) { if (c & HitFlag.Burn) { m.play(N.burnTick, 1); return; } m.play(N.hurt, 0.7 + Math.min(0.5, v / 40)); m.duck(0.6, 0.2); this.heat = Math.min(1, this.heat + 0.15); return; }
    if (c & HitFlag.Burn) { m.playAt(KITS[g.ps.cls]?.tick ?? N.burnTick, x, z, 0.8); return; }
    const kind = a >= 0 ? Model.id[a]! : 0, heavy = (c & HitFlag.Heavy) !== 0;
    m.playAt(own(here?.hit, kind, HIT), x, z, heavy ? 1.15 : 0.9, heavy ? 0.9 : 1);
    if (c & HitFlag.Crit) m.playAt(N.crit, x, z);
    this.heat = Math.min(1, this.heat + 0.035);
  }
  /** How the finished fall. */
  private bodies: Bodies | null = null;
  private finished(g: Game, m: Mixer, i: number) {
    const ev = g.events, a = ev.a[i]!, c = ev.c[i]!, x = ev.x[i]!, z = ev.z[i]!, mine = a === g.player, here = this.here;
    if (mine || isBoss(c)) return;
    if (a >= 0 && Fighter.side[a] === Side.Mourner) { KITS[g.ps.cls]?.fell?.(m, x, z); return; }
    // Whoever was thrown is heard when they come down, and whoever burnt goes up first.
    const how = a >= 0 ? this.bodies : null, air = how !== null ? how.aloft(a) : 0, burnt = how !== null && how.fate[a] === Fate.Burnt;
    if (burnt) m.playAt(N.burntUp, x, z);
    m.playAt(own(here?.fall, c, FALL), x, z, burnt ? 0.7 : 1, 1, m.ctx.currentTime + (burnt ? 0.22 : air)); m.playAt(N.finish, x, z, 0.75, 1, m.ctx.currentTime + 0.06); this.heat = Math.min(1, this.heat + 0.05);
  }
  private event(g: Game, s: SoundStage, type: number, i: number) {
    const ev = g.events, m = s.mixer, a = ev.a[i]!, b = ev.b[i]!, c = ev.c[i]!, x = ev.x[i]!, z = ev.z[i]!, v = ev.v[i]!, mine = a === g.player;
    if (extraHeard(m, g, i) || noticeHeard(m, g, i) || jobHeard(m, g, i) || dogHeard(m, g, i) || companyHeard(m, g, i) || this.nights.event(m, g, i) || this.here?.event(m, g, i)) return;
    const here = this.here;
    switch (type) {
      case Ev.Hit: this.hit(g, m, i); break;
      case Ev.Death: this.finished(g, m, i); break;
      case Ev.Cast: this.cast(m, c, b, x, z, ev.w[i]!); break;
      case Ev.WayDone: s.impact(c, x, z, 100 + b); break;
      case Ev.Impact: { if (moreLands(m, g, i)) break; const k = likeOf(c); if (!here?.impact(m, a, k, x, z, v)) s.impact(k, x, z, b); break; }
      case Ev.ProjectileEnd: if (c === SkillId.Lance) m.playAt(N.lanceBurst, x, z, 0.7); break;
      case Ev.Telegraph: { if (moreWarned(m, g, i)) break; const k = likeOf(b); if (!here?.warned(m, a, a >= 0 ? Model.id[a]! : -1, k, c, x, z, ev.w[i]!, v)) this.warned(m, k, c, x, z, ev.w[i]!); break; }
      // They say something to it, and it is said aloud.
      case Ev.More: this.murmur(m, this.voice); moreBegins(m, c, x, z); break;
      case Ev.Step: {
        const k = a >= 0 ? Model.id[a]! : 0;
        if (k === ModelId.FerryDog && a >= 0 && !g.world.has(a, Fighter)) { m.playAt(hisPaw, x, z); break; }
        if (this.place !== 'house' && here?.step(m, g, a, k, mine, c, x, z)) break;
        if (mine) m.play(this.place === 'house' ? N.footWood : this.place === 'pouring' || this.place === 'keeping' ? N.footWax : N.footStone, 1, 1, c ? 0.05 : -0.05);
        else if (k === ModelId.Tollman) m.playAt(N.footHeavy, x, z); else if (isBoss(k)) m.playAt(N.footHeavy, x, z, 0.7, 0.85); else m.playAt(k === ModelId.Wickhound ? N.claws : N.footSoft, x, z, 0.8);
        break;
      }
      case Ev.LootDrop: m.playAt(LOOT[c] ?? LOOT[0]!, x, z); if (c >= Rarity.Cherished) m.duck(0.4, 1.6); break;
      case Ev.LootPickup: m.play(N.pickup, 1); break;
      case Ev.Heal: m.play(N.drink, 1); break;
      case Ev.LevelUp: m.play(N.levelUp, 1); m.duck(0.35, 1.8); break;
      // The braziers before the last door answer the lamp a moment later.
      case Ev.BrazierLit: if (c >= 7) m.playAt(N.relit, x, z, 0.8, 1, m.ctx.currentTime + 1.2); else if (c > 2) m.playAt(N.relit, x, z); else { m.playAt(N.lampLit, x, z); m.duck(0.25, 6.5); this.heat = 0; } break;
      case Ev.BrazierOut: m.playAt(N.lampOut, x, z); break;
      case Ev.GateOpen: m.playAt(N.gate, x, z, 1, 1, m.ctx.currentTime + 0.5); break;
      case Ev.ChestOpen: m.playAt(N.chest, x, z); break;
      case Ev.BossPhase: if (c > 0) { m.play(N.phase, 1); m.duck(0.3, 1.2); } break;
      case Ev.PlayerDead: m.play(N.wentOut, 1); m.duck(0.1, 1.5); this.heat = 0; break;
      case Ev.PlayerRespawn: m.play(N.relit, 1); break;
      case Ev.Pennies: this.pennies(m, v); break;
      // They open a moment after the lamp has had its say.
      case Ev.Mended: if (ev.b[i] === 1) { m.play(N.hammering, 1, 1, 0.2); m.duck(0.6, 1.5); } break;
      case Ev.Door: if ((c === 1 || c === 2) && ev.a[i] === HOUSE_DOOR) { if (stands(g, Mend.bell) > 0) m.play(N.doorBell, 1, 1, 0, 18000, m.ctx.currentTime + 0.25); }
        if (c === 0) m.playAt(N.doorOpen, x, z, 1, 1, m.ctx.currentTime + 0.7); else if (c === 1) { m.play(N.doorPass, 1); this.heat = 0; } else if (c === 3) m.playAt(N.gutter, x, z, 0.8); break;
      case Ev.Bundle: if (c === 0) m.playAt(N.bundleFall, x, z); else if (c === 1) { m.play(N.bundleGot, 1); m.duck(0.5, 0.8); } else m.play(N.gutter, 1, 0.8); break;
      case Ev.Talk: if (v > 0 && GREET[c]! >= 0) { m.playAt(GREET[c]!, x, z, 1, 1, m.ctx.currentTime + 0.12, Group.Voice); m.duck(0.6, 1.2); } break;
      case Ev.Ui: this.ui(c); break;
      case Ev.Denied: m.play(N.denied, 0.9, 1, 0, 18000, 0, Group.Ui); break;
      case Ev.Alert: m.playAt(own(here?.notice, a >= 0 ? Model.id[a]! : 0, NOTICE), x, z); this.heat = Math.min(1, this.heat + 0.06); break;
      default:
        if (type === SPEAK) { if (c < ENDING_MOMENTS) this.murmur(m, (c === 7 || c === 8 ? 0.94 : 1) * this.voice); }
        else if (type === GATE_CLOSE) m.playAt(N.gate, x, z, 1, 1.25);
    }
  }
  /** They arrive in her pocket about when the coins on the screen do. Three are heard however many come; a purse has a sound of its own. */
  private pennies(m: Mixer, n: number) {
    const now = m.ctx.currentTime + 0.72;
    if (n >= 12) { m.play(N.purse, Math.min(1, 0.6 + n / 250), 1, 0, 18000, now); return; }
    // The more there have been just now, the quieter the next: a crowd going down is not a till.
    this.chink = Math.min(6, Math.max(0, this.chink - (now - this.chinkAt) * 3)); this.chinkAt = now;
    const k = 1 / (1 + this.chink * 0.35), many = Math.min(3, Math.ceil(n / 2)); this.chink += 1;
    for (let i = 0; i < many; i++) m.play(N.penny, k * (1 - i * 0.2), 0.94 + 0.09 * ((this.chinks = (this.chinks + 1) % 5) - 1), 0, 18000, now + i * 0.075);
  }
  private chink = 0; private chinkAt = 0; private chinks = 0;
  /** Osmer's voice under a line of his. The band steps back while it is being read. */
  /** How high whoever keeps the candle speaks: she is not as big as he is. */
  private voice = 1;
  private murmur(m: Mixer, rate: number) { m.play(N.murmur, 1, rate, 0, 6000, 0, Group.Voice); m.duck(0.45, 2.6); }
  /** `lands`: seconds until the blow. */
  private cast(m: Mixer, skill: number, swing: number, x: number, z: number, lands: number) {
    const t = m.ctx.currentTime;
    switch (skill) {
      case SkillId.Reap: m.playAt(swing === 2 ? N.swingHeavy : N.swing, x, z, 1, swing === 1 ? 1.08 : 1, t + Math.max(0, lands - (swing === 2 ? 0.2 : 0.1))); break;
      case SkillId.Lance: m.playAt(N.lanceCast, x, z, 1, 1, t + Math.max(0, lands - 0.03)); break;
      case SkillId.Snuff: m.playAt(N.snuffFall, x, z, 1, 1, t + Math.max(0, lands - 0.32)); break;
      case SkillId.Dawnfall: m.playAt(N.dawnDraw, x, z, 1, lands > 0 ? 0.75 / Math.max(0.4, lands) : 1); m.duck(0.4, 0.6); break;
      case SkillId.Wickstep: m.playAt(N.step, x, z); break;
      default: KITS[classOfSkill(skill)]?.cast(m, skill, swing, x, z, lands);
    }
  }
  /** The dead announce themselves: the sound is timed so that its weight falls when the blow does. The big ones are heard over everybody else. */
  private warned(m: Mixer, skill: number, shape: number, x: number, z: number, lands: number) {
    const now = m.ctx.currentTime;
    switch (skill) {
      case SkillId.TallowSwipe: m.playAt(N.swipeWax, x, z, 0.9, 1, before(now, lands, 0.14)); break;
      // The buckets go round on their chains.
      case SkillId.TallowLunge: if (shape === TelegraphShape.Ring) { m.playAt(N.sweepIron, x, z, 0.7, 1.2, before(now, lands, 0.42), Group.Warn); break; } m.playAt(N.lunge, x, z, 1, 1, before(now, lands, 0.4)); break;
      case SkillId.HoundLeap: warn(m, N.leap, x, z, lands, 0.62); break;
      case SkillId.WaxLob: m.playAt(N.lob, x, z); break;
      case SkillId.LadleSwipe: m.playAt(N.swipeWax, x, z, 1, 0.9, before(now, lands, 0.14)); break;
      case SkillId.TollSlam: if (shape !== TelegraphShape.Ring) warn(m, N.slamRise, x, z, lands, 1); break;
      case SkillId.TollSweep: warn(m, N.sweepIron, x, z, lands, 0.5); break;
      case SkillId.OsmerSweep: warn(m, N.osmerSweep, x, z, lands, 0.9); break;
      case SkillId.OsmerFloor: if (shape !== TelegraphShape.Ring) warn(m, N.osmerRise, x, z, lands, 1.25); break;
      case SkillId.OsmerReach: warn(m, N.osmerReach, x, z, lands, 0.7); break;
      case SkillId.OsmerFrenzy: warn(m, N.osmerGasp, x, z, lands, 0.6); break;
      default:
    }
  }
}

const sound = new Sound();
export const audioPresenter: Presenter = sound;
/** For the test pages and the loading bar. */
export const audioParts = sound;
