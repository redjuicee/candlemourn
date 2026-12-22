/**
 * Sound. Reads the simulation, plays baked samples; no files are loaded.
 *
 *   import { audioPresenter, onBaking } from './audio/index.ts';
 *
 * `audioPresenter.init` bakes every sound in workers and waits for them, so call it behind the
 * loading screen. The AudioContext is made there too but sleeps until the first click or key press anywhere.
 */
import type { Presenter, View } from '../engine/view.ts';
import { Ev, HitFlag, type EventReader } from '../core/events.ts';
import { Anim, Corpse, Fighter, Health, Model, Transform } from '../game/components.ts';
import { isBoss } from '../game/data/skills.ts';
import type { Game } from '../game/game.ts';
import { AreaId, classOfSkill, Clip, MODEL_FILES, ModelId, Rarity, Side, SkillId, TelegraphShape, UiSound, roleOf, type Place } from '../game/ids.ts';
import { OSMER } from '../game/text.ts';
import type { Query } from '../core/ecs.ts';
import { onSetting, settings, silentPage } from '../ui/settings.ts';
import { shell } from '../ui/shell.ts';
import { Bank, RATE } from './bank.ts';
import { Group, Mixer, Space, soundId as id, type Voice } from './mixer.ts';
import { Music, type MusicState } from './music.ts';
import { bidder } from './kits/bidder.ts';
import type { KitSounds } from './kits/kit.ts';
import { NightSounds, tonightsAir, type Tonight } from './kits/nights.ts';
import { ringer } from './kits/ringer.ts';
import { sexton } from './kits/sexton.ts';
import { teller } from './kits/teller.ts';
import type { SoundName } from './sounds.ts';

const N = {
  swing: id('swing'), swingHeavy: id('swingHeavy'), lanceCast: id('lanceCast'), lanceBurst: id('lanceBurst'), censer: id('censer'), vigilPlant: id('vigilPlant'), vigilHum: id('vigilHum'),
  snuffFall: id('snuffFall'), snuffLand: id('snuffLand'), finish: id('finish'), dawnDraw: id('dawnDraw'), dawnBurst: id('dawnBurst'), gutter: id('gutter'), step: id('step'), drink: id('drink'),
  hurt: id('hurt'), pin: id('pin'), low: id('low'), footStone: id('footStone'), footWax: id('footWax'), crit: id('crit'), burnTick: id('burnTick'), claws: id('claws'), footHeavy: id('footHeavy'), footSoft: id('footSoft'),
  swipeWax: id('swipeWax'), lunge: id('lunge'), leap: id('leap'), lob: id('lob'), splat: id('splat'), slamRise: id('slamRise'), slam: id('slam'), sweepIron: id('sweepIron'),
  water: id('water'), osmerSweep: id('osmerSweep'), osmerFloor: id('osmerFloor'), osmerRise: id('osmerRise'), osmerGasp: id('osmerGasp'), osmerReach: id('osmerReach'), osmerSnuffout: id('osmerSnuffout'), osmerSummon: id('osmerSummon'), osmerStrike: id('osmerStrike'), phase: id('phase'), murmur: id('murmur'),
  lampLit: id('lampLit'), lampOut: id('lampOut'), gate: id('gate'), chest: id('chest'), pickup: id('pickup'), levelUp: id('levelUp'), denied: id('denied'), wentOut: id('wentOut'), relit: id('relit'), greatOut: id('greatOut'), bell: id('bell'), houndBreath: id('houndBreath'),
  penny: id('penny'), purse: id('purse'), doorOpen: id('doorOpen'), doorPass: id('doorPass'), bundleFall: id('bundleFall'), bundleGot: id('bundleGot'), footWood: id('footWood'),
};
const LOOT = [id('lootPlain'), id('lootKept'), id('lootCherished'), id('lootCherished')];
const UI = [id('uiHover'), id('uiClick'), id('uiOpen'), id('uiClose'), id('uiEquip'), id('denied'), id('title'), id('coins'), id('dip'), id('dipChange'), id('cupboard')];
/** By NpcId. */
const GREET = [-1, id('idaMurmur'), id('bessMurmur'), id('tobitMurmur'), id('maudMurmur')];
/** By ModelId: what a blow sounds like on it, how it falls, how it notices. */
const list = (a: Partial<Record<number, SoundName>>, other: SoundName) => Array.from({ length: MODEL_FILES.length }, (_, i) => id(a[i] ?? other));
const HIT = list({ [ModelId.Wickhound]: 'hitHound', [ModelId.Chandler]: 'hitCloth', [ModelId.Tollman]: 'hitIron', [ModelId.Osmer]: 'hitOsmer', [ModelId.Hester]: 'hitCloth', [ModelId.Harvey]: 'hitCloth', [ModelId.Guest]: 'hitCloth', [ModelId.Eelwife]: 'hitCloth', [ModelId.Lockman]: 'hitCloth' }, 'hitWax');
const FALL = list({ [ModelId.Wickhound]: 'fallHound', [ModelId.Chandler]: 'fallMonk', [ModelId.Tollman]: 'fallIron', [ModelId.Lockman]: 'fallIron', [ModelId.Mower]: 'fallIron' }, 'fallWax');
const NOTICE = list({ [ModelId.Wickhound]: 'noticeHound', [ModelId.Chandler]: 'noticeMonk', [ModelId.Tollman]: 'noticeIron', [ModelId.Lockman]: 'noticeIron', [ModelId.Mower]: 'noticeIron' }, 'noticeWax');

/** What a room does when nobody is doing anything. every: mean seconds between; 0 means never. */
interface Air { space: number; cutoff: number; wind: number; flame: number; drip: number; wood: number; chain: number; sigh: number; spit: number; bubble: number }
const ROOMS: Record<Place, Air> = {
  stair: { space: Space.Small, cutoff: 520, wind: 0.6, flame: 0.12, drip: 5, wood: 16, chain: 0, sigh: 0, spit: 5, bubble: 0 },
  well: { space: Space.Hall, cutoff: 700, wind: 0.75, flame: 0.14, drip: 1.8, wood: 20, chain: 13, sigh: 0, spit: 6, bubble: 0 },
  pouring: { space: Space.Hall, cutoff: 380, wind: 0.4, flame: 0.4, drip: 7, wood: 18, chain: 24, sigh: 0, spit: 2, bubble: 2 },
  belfry: { space: Space.Vast, cutoff: 1500, wind: 1, flame: 0.06, drip: 11, wood: 7, chain: 6, sigh: 0, spit: 14, bubble: 0 },
  names: { space: Space.Hall, cutoff: 600, wind: 0.55, flame: 0.14, drip: 8, wood: 22, chain: 0, sigh: 9, spit: 5, bubble: 0 },
  ninth: { space: Space.Small, cutoff: 260, wind: 0.45, flame: 0.08, drip: 14, wood: 0, chain: 0, sigh: 24, spit: 9, bubble: 0 },
  keeping: { space: Space.Vast, cutoff: 420, wind: 0.5, flame: 0.5, drip: 10, wood: 26, chain: 0, sigh: 0, spit: 1.6, bubble: 6 },
  house: { space: Space.Small, cutoff: 240, wind: 0.16, flame: 0.42, drip: 0, wood: 11, chain: 0, sigh: 0, spit: 1.8, bubble: 7 },
  // The Weir, on the abbey's sounds for now: more wind, more water, no close walls.
  landing: { space: Space.Hall, cutoff: 900, wind: 0.95, flame: 0.08, drip: 2.4, wood: 9, chain: 15, sigh: 0, spit: 8, bubble: 9 },
  towpath: { space: Space.Hall, cutoff: 1000, wind: 1, flame: 0.08, drip: 1.6, wood: 11, chain: 18, sigh: 0, spit: 9, bubble: 7 },
  nets: { space: Space.Hall, cutoff: 700, wind: 0.8, flame: 0.12, drip: 1.5, wood: 6, chain: 14, sigh: 0, spit: 6, bubble: 0 },
  lane: { space: Space.Hall, cutoff: 620, wind: 0.7, flame: 0.1, drip: 1.2, wood: 12, chain: 0, sigh: 11, spit: 7, bubble: 6 },
  eels: { space: Space.Small, cutoff: 480, wind: 0.45, flame: 0.14, drip: 1.1, wood: 8, chain: 9, sigh: 0, spit: 6, bubble: 1.6 },
  race: { space: Space.Hall, cutoff: 1300, wind: 1, flame: 0.06, drip: 0.8, wood: 4, chain: 8, sigh: 0, spit: 12, bubble: 3 },
  wheelhouse: { space: Space.Vast, cutoff: 1100, wind: 0.9, flame: 0.2, drip: 0.9, wood: 3.5, chain: 9, sigh: 0, spit: 5, bubble: 2.5 },
  // The Long Field: wind in dry corn, and nothing that drips.
  gap: { space: Space.Hall, cutoff: 1500, wind: 0.85, flame: 0.05, drip: 0, wood: 16, chain: 0, sigh: 0, spit: 9, bubble: 0 },
  headland: { space: Space.Vast, cutoff: 1700, wind: 0.95, flame: 0.06, drip: 0, wood: 14, chain: 22, sigh: 0, spit: 9, bubble: 0 },
  barn: { space: Space.Hall, cutoff: 560, wind: 0.5, flame: 0.1, drip: 0, wood: 5, chain: 16, sigh: 0, spit: 6, bubble: 0 },
  corn: { space: Space.Vast, cutoff: 2300, wind: 1, flame: 0.04, drip: 0, wood: 0, chain: 0, sigh: 12, spit: 12, bubble: 0 },
  stackyard: { space: Space.Small, cutoff: 700, wind: 0.6, flame: 0.08, drip: 0, wood: 9, chain: 0, sigh: 0, spit: 7, bubble: 0 },
  lastrow: { space: Space.Hall, cutoff: 1900, wind: 0.9, flame: 0.05, drip: 0, wood: 0, chain: 0, sigh: 18, spit: 11, bubble: 0 },
  topfield: { space: Space.Vast, cutoff: 1500, wind: 0.85, flame: 0.14, drip: 0, wood: 20, chain: 0, sigh: 26, spit: 5, bubble: 0 },
};
const SMALL = ['drip', 'wood', 'chain', 'sigh', 'spit', 'bubble'] as const, SMALL_ID = SMALL.map((n) => id(n));

/** How the other classes sound, by ClassId. The Mourner's own are in this file. */
const KITS: readonly (KitSounds | null)[] = [null, ringer, sexton, teller, bidder];

const SPEAK = (Ev as Record<string, number>)['Speak'] ?? -1, GATE_CLOSE = (Ev as Record<string, number>)['GateClose'] ?? -1;
const ENDING_MOMENTS = Object.keys(OSMER).indexOf('named');

/** Any context can be used, so the test page can run the whole mix faster than real time. */
export class SoundStage {
  readonly mixer: Mixer; readonly music: Music;
  private readonly wind: GainNode; private readonly windCut: BiquadFilterNode; private readonly flame: GainNode; private readonly rain: GainNode;
  private readonly wait = new Float32Array(SMALL.length); private place: Place | '' = ''; private n = 7;
  /** What tonight does to the air of every room. */ private tonight: Tonight = { wind: 1, cutoff: 1, flame: 1 };
  constructor(ctx: BaseAudioContext, bank: Bank) {
    this.mixer = new Mixer(ctx, bank); this.music = new Music(this.mixer, bank);
    const room = this.mixer.groups[Group.Room]!;
    this.wind = ctx.createGain(); this.wind.gain.value = 0; this.windCut = ctx.createBiquadFilter(); this.windCut.type = 'lowpass'; this.windCut.frequency.value = 500; this.windCut.Q.value = 0.4;
    this.flame = ctx.createGain(); this.flame.gain.value = 0;
    this.rain = ctx.createGain(); this.rain.gain.value = 0;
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
    this.wind.gain.setTargetAtTime(a.wind * q.wind * 0.8, now, first ? 1 : 0.8); this.windCut.frequency.setTargetAtTime(a.cutoff * q.cutoff, now, 0.8); this.flame.gain.setTargetAtTime(a.flame * q.flame * 0.9, now, 0.8); this.rain.gain.setTargetAtTime(place === 'house' ? 0.42 : 0, now, place === 'house' ? 0.8 : 0.25);
    for (let i = 0; i < SMALL.length; i++) this.wait[i] = a[SMALL[i]!] * this.random();
  }
  /** hush 0..1 takes the air out of the room, for the end. */
  hush(v: number, seconds: number) { const now = this.mixer.ctx.currentTime, a = this.place ? ROOMS[this.place] : ROOMS.stair; this.wind.gain.setTargetAtTime(a.wind * this.tonight.wind * 0.8 * (1 - v * 0.8), now, seconds); this.flame.gain.setTargetAtTime(a.flame * this.tonight.flame * 0.9 * (1 - v), now, seconds); }
  ambience(dt: number) {
    if (!this.place) return;
    const a = ROOMS[this.place];
    for (let i = 0; i < SMALL.length; i++) {
      const every = a[SMALL[i]!]; if (every === 0) continue;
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
      case SkillId.OsmerFrenzy: case SkillId.HesterHands: m.playAt(N.osmerStrike, x, z); break;
      // A whole ring, or both halves of a row, land together and are one sound; the ones behind it are further off.
      case SkillId.HesterKey: case SkillId.HesterWave: case SkillId.HesterWheel: { if (t - this.floorAt < 0.05) break; const k = t - this.floorAt < 0.6 ? 0.55 : 1; this.floorAt = t; m.playAt(N.water, x, z, k, skill === SkillId.HesterWheel ? 0.8 : 1); if (k === 1) m.duck(0.6, 0.4); break; }
      case SkillId.HesterThrust: case SkillId.HesterRush: m.playAt(N.water, x, z, 0.7, 1.25); break;
      default: KITS[classOfSkill(skill)]?.impact(m, skill, x, z, kind);
    }
  }
}

export class Sound implements Presenter {
  readonly name = 'sound';
  readonly bank = new Bank(); stage: SoundStage | null = null;
  private ctx: AudioContext | null = null; private g!: Game; private events!: EventReader; private baked: Promise<void> | null = null; private foes!: Query;
  private readonly nights = new NightSounds(); private air: Tonight | null = null;
  private place = ''; private heat = 0; private hp = 1; private state: Game['level']['state'] = 'playing'; private censer: Voice | null = null; private lowIn = 0; private breath = 0; private beasts = 0; private near = 0; private check = 0; private endAt = 0; private bellIn = -1; private pausedFor = false;
  onBaking: ((share: number) => void) | null = null;
  /** Settles when the mix stands, asleep. */
  built: Promise<void> = Promise.resolve();

  init(_v: View, g: Game): Promise<void> {
    this.g = g; this.events = g.events.reader(); this.foes = g.world.query(Fighter, Model, Transform);
    this.clear(); this.nights.begin(g);
    if (!this.baked) {
      // The mix is built as soon as its rooms are baked, not after the last sound: an echo costs the main thread 20 ms and more, and on a
      // computer slow enough to go in before all the sounds are there that came as one long frame in the middle of play.
      const built = (this.built = this.bank.rooted.then(() => this.build()));
      this.baked = Promise.all([this.bank.fill((s) => this.onBaking?.(s)), built]).then(() => {});
      const wake = () => this.wake(), w = window;
      for (const e of ['pointerdown', 'keydown', 'touchend'] as const) w.addEventListener(e, wake, { capture: true, passive: true });
      document.addEventListener('visibilitychange', () => { if (this.ctx && this.touched) void (document.hidden ? this.ctx.suspend() : this.ctx.resume()); });
      shell.sound = (c) => this.ui(c); shell.murmur = () => { const m = this.stage?.mixer; if (m) this.murmur(m, this.voice); };
      onSetting((k) => { if (k.startsWith('vol') || k === 'muted') this.volumes(); });
    }
    return this.baked;
  }
  /** Builds the whole mix while the loading screen is still up. It stays asleep, whatever the browser would allow. */
  private build() {
    try { this.ctx = new AudioContext({ latencyHint: 'interactive', sampleRate: RATE }); } catch { try { this.ctx = new AudioContext(); } catch { return; } }
    if (!this.touched) void this.ctx.suspend();
    this.stage = new SoundStage(this.ctx, this.bank); this.volumes(); this.place = '';
  }
  /** For the test page: the same presenter, played into a context that runs faster than real time. */
  offline(ctx: BaseAudioContext, bank: Bank, g: Game) {
    this.g = g; this.events = g.events.reader(); this.foes = g.world.query(Fighter, Model, Transform); this.baked = Promise.resolve(); this.nights.begin(g);
    this.ctx = ctx as AudioContext; this.stage = new SoundStage(ctx, bank); this.awake = true; this.volumes();
    return this.stage;
  }
  private awake = false;
  /** The first press of anything wakes it; later ones only bring a sleeping context back. */
  private wake() { this.touched = true; if (this.ctx?.state === 'suspended' && !document.hidden) void this.ctx.resume(); }
  private touched = false; private lastTime = 0;
  private volumes() {
    const m = this.stage?.mixer; if (!m) return; const s = settings, a = s.muted || silentPage ? 0 : s.volMaster, low = this.pausedFor ? 0.6 : 1;
    m.volume(Group.Sound, a * s.volSound); m.volume(Group.Room, a * s.volRoom * low); m.volume(Group.Music, a * s.volMusic * low); m.volume(Group.Voice, a * s.volVoice); m.volume(Group.Ui, a * s.volSound); m.volume(Group.Warn, a * s.volSound);
  }
  private ui(c: number) { this.stage?.mixer.play(UI[c] ?? N.denied, c === UiSound.Error ? 0.8 : 1, 1, 0, 18000, 0, Group.Ui); }
  private clear() { this.place = ''; this.heat = 0; this.hp = 1; this.state = 'playing'; this.censer = null; this.bellIn = -1; this.endAt = 0; this.stage?.hush(0, 0.5); this.stage?.music.set('none'); }
  reset(v: View, g: Game) { const c = this.censer; if (c) this.stage?.mixer.release(c); void this.init(v, g); }

  frame(v: View, g: Game, _alpha: number, dt: number) {
    if (g !== this.g || g.time < this.lastTime - 0.5) void this.init(v, g);
    this.lastTime = g.time;
    const r = this.events, s = this.stage;
    // Before the first press time stands still in there, and anything played would pile up on the first instant.
    if (!s || (this.ctx!.state !== 'running' && !this.awake)) { while (r.next()) { /* nobody is listening yet */ } return; }
    const m = s.mixer, ev = g.events, p = g.player, lv = g.level;
    m.x = v.focusX; m.z = v.focusZ;
    const held = shell.paused || shell.reading; if (held !== this.pausedFor) { this.pausedFor = held; this.volumes(); }
    const air = tonightsAir(g); if (lv.place !== this.place || air !== this.air) { this.place = lv.place; this.air = air; this.voice = g.run.area === AreaId.Weir ? 1.28 : 1; s.enter(lv.place, air); }
    while (r.next()) this.event(g, s, ev.type[r.i]!, r.i);
    s.music.tick(m.ctx.currentTime);
    if (shell.paused) return;
    this.nights.frame(m, g);

    s.ambience(dt);
    this.heat = Math.max(0, this.heat - dt * 0.09);
    // The lantern on its chain: heard for as long as the animation plays.
    const spinning = p >= 0 && Anim.clip[p] === Clip.censer && !g.ps.dead;
    if (spinning && !this.censer) this.censer = m.play(N.censer, 1); else if (!spinning && this.censer) { m.release(this.censer, 0.25); this.censer = null; }
    if (p >= 0) this.body(g, m, p, dt);
    if ((this.check -= dt) <= 0) { this.check = 0.25; this.count(g, p); }
    if (this.beasts > 0 && (this.breath -= dt) <= 0) { this.breath = 1.6 + (g.tick % 17) * 0.12; const e = this.beasts - 1; if (g.world.isAlive(e)) m.playAt(N.houndBreath, Transform.x[e]!, Transform.z[e]!); }
    this.osmer(g, m);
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
    // Her lever goes down like a gate, and she calls with her own voice.
    if (e >= 0 && Model.id[e] === ModelId.Hester) { if (c === Clip.snuffout) { m.playAt(N.gate, Transform.x[e]!, Transform.z[e]!, 1, 0.8, m.ctx.currentTime + 1.1); m.duck(0.4, 1.4); } return; }
    if (c === Clip.snuffout) { m.playAt(N.osmerSnuffout, Transform.x[e]!, Transform.z[e]!); m.duck(0.2, 1.8); } else if (c === Clip.summon) m.playAt(N.osmerSummon, Transform.x[e]!, Transform.z[e]!);
  }
  private gesture = -1;

  /** Your own wax: a pin drops at every quarter, and a slow knock when there is little left. */
  private body(g: Game, m: Mixer, p: number, dt: number) {
    const h = Math.max(0, Health.hp[p]! / Math.max(1, Health.max[p]!));
    if (h < this.hp && h > 0) for (let q = 1; q < 4; q++) if (this.hp > q / 4 && h <= q / 4) { m.play(N.pin, 0.9); break; }
    this.hp = h;
    if (h > 0 && h < 0.3 && !g.ps.dead && g.level.state === 'playing') { if ((this.lowIn -= dt) <= 0) { this.lowIn = 0.75 + h * 1.6; m.play(N.low, 1); } } else this.lowIn = 0;
  }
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
    const lv = g.level;
    if (lv.state === 'dead' || g.ps.dead) return 'dead';
    if (g.home.inside) return 'home';
    if (lv.state === 'naming') return 'naming';
    if (lv.state === 'ended') return this.stage!.music.state === 'song' || this.stage!.music.state === 'after' ? this.stage!.music.state : 'naming';
    if (lv.boss > 0 && lv.bossPhase > 0) return lv.bossPhase === 1 ? 'boss1' : lv.bossPhase === 2 ? 'boss2' : 'boss3';
    if (roleOf(lv.place) === 'way') return 'stair';
    return this.stage!.music.heat > (this.stage!.music.state === 'fight' ? 0.22 : 0.34) ? 'fight' : 'walk';
  }
  private turn(g: Game, s: SoundStage, to: Game['level']['state']) {
    this.state = to;
    // The last page opened again: that candle has been out for a while.
    if (to === 'ended' && g.level.seconds > 0) { s.mixer.duck(0, 3); s.mixer.play(N.greatOut, 1); s.hush(1, 0.4); this.endAt = 6; }
    if (to === 'naming') s.hush(0.3, 3);
  }

  private event(g: Game, s: SoundStage, type: number, i: number) {
    const ev = g.events, m = s.mixer, a = ev.a[i]!, b = ev.b[i]!, c = ev.c[i]!, x = ev.x[i]!, z = ev.z[i]!, v = ev.v[i]!, mine = a === g.player;
    if (this.nights.event(m, g, i)) return;
    switch (type) {
      case Ev.Hit: {
        if (c & HitFlag.OnPlayer) { if (c & HitFlag.Burn) { m.play(N.burnTick, 1); break; } m.play(N.hurt, 0.7 + Math.min(0.5, v / 40)); m.duck(0.6, 0.2); this.heat = Math.min(1, this.heat + 0.15); break; }
        if (c & HitFlag.Burn) { m.playAt(KITS[g.ps.cls]?.tick ?? N.burnTick, x, z, 0.8); break; }
        const kind = a >= 0 ? Model.id[a]! : 0, heavy = (c & HitFlag.Heavy) !== 0;
        m.playAt(HIT[kind]!, x, z, heavy ? 1.15 : 0.9, heavy ? 0.9 : 1);
        if (c & HitFlag.Crit) m.playAt(N.crit, x, z);
        this.heat = Math.min(1, this.heat + 0.035);
        break;
      }
      case Ev.Death: {
        if (mine || isBoss(c)) break;
        if (a >= 0 && Fighter.side[a] === Side.Mourner) { KITS[g.ps.cls]?.fell?.(m, x, z); break; }
        m.playAt(FALL[c] ?? FALL[0]!, x, z); m.playAt(N.finish, x, z, 0.75, 1, m.ctx.currentTime + 0.06); this.heat = Math.min(1, this.heat + 0.05);
        break;
      }
      case Ev.Cast: this.cast(m, c, b, x, z, ev.w[i]!); break;
      case Ev.Impact: s.impact(c, x, z, b); break;
      case Ev.ProjectileEnd: if (c === SkillId.Lance) m.playAt(N.lanceBurst, x, z, 0.7); break;
      case Ev.Telegraph: this.warned(m, b, c, x, z, ev.w[i]!); break;
      case Ev.Step: {
        const k = a >= 0 ? Model.id[a]! : 0;
        if (mine) m.play(this.place === 'house' || this.place === 'nets' || this.place === 'race' || this.place === 'landing' || this.place === 'barn' ? N.footWood : this.place === 'pouring' || this.place === 'keeping' ? N.footWax : N.footStone, 1, 1, c ? 0.05 : -0.05);
        else if (k === ModelId.Tollman || k === ModelId.Lockman || k === ModelId.Mower) m.playAt(N.footHeavy, x, z); else if (isBoss(k)) m.playAt(N.footHeavy, x, z, 0.7, 0.85); else m.playAt(k === ModelId.Wickhound ? N.claws : N.footSoft, x, z, 0.8);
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
      case Ev.Door: if (c === 0) m.playAt(N.doorOpen, x, z, 1, 1, m.ctx.currentTime + 0.7); else if (c === 1) { m.play(N.doorPass, 1); this.heat = 0; } else if (c === 3) m.playAt(N.gutter, x, z, 0.8); break;
      case Ev.Bundle: if (c === 0) m.playAt(N.bundleFall, x, z); else if (c === 1) { m.play(N.bundleGot, 1); m.duck(0.5, 0.8); } else m.play(N.gutter, 1, 0.8); break;
      case Ev.Talk: if (v > 0 && GREET[c]! >= 0) { m.playAt(GREET[c]!, x, z, 1, 1, m.ctx.currentTime + 0.12, Group.Voice); m.duck(0.6, 1.2); } break;
      case Ev.Ui: this.ui(c); break;
      case Ev.Denied: m.play(N.denied, 0.9, 1, 0, 18000, 0, Group.Ui); break;
      case Ev.Alert: m.playAt(NOTICE[a >= 0 ? Model.id[a]! : 0]!, x, z); this.heat = Math.min(1, this.heat + 0.06); break;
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
      case SkillId.TallowSwipe: case SkillId.DrownedSlap: m.playAt(N.swipeWax, x, z, 0.9, 1, before(now, lands, 0.14)); break;
      case SkillId.TallowLunge: case SkillId.DrownedHold: m.playAt(N.lunge, x, z, 1, 1, before(now, lands, 0.4)); break;
      case SkillId.HoundLeap: this.big(m, N.leap, x, z, now, lands, 0.62); break;
      case SkillId.WaxLob: case SkillId.NetThrow: m.playAt(N.lob, x, z); break;
      case SkillId.LadleSwipe: m.playAt(N.swipeWax, x, z, 1, 0.9, before(now, lands, 0.14)); break;
      case SkillId.TollSlam: if (shape !== TelegraphShape.Ring) this.big(m, N.slamRise, x, z, now, lands, 1); break;
      case SkillId.TollSweep: case SkillId.HookSweep: case SkillId.HookPull: case SkillId.HookBlow: this.big(m, N.sweepIron, x, z, now, lands, 0.5); break;
      case SkillId.GleanerSnatch: m.playAt(N.swipeWax, x, z, 0.8, 1.15, before(now, lands, 0.14)); break;
      case SkillId.GleanerClod: m.playAt(N.lob, x, z, 0.6, 1.2); break;
      case SkillId.CrowmanStrike: case SkillId.CrowmanBirds: m.playAt(N.lunge, x, z, 1, 1.1, before(now, lands, 0.4)); break;
      case SkillId.MowerOne: case SkillId.MowerTwo: case SkillId.MowerThree: this.big(m, N.sweepIron, x, z, now, lands, 0.5); break;
      case SkillId.HesterMow: this.big(m, N.sweepIron, x, z, now, lands, 0.5); break;
      case SkillId.HesterHands: m.playAt(N.lunge, x, z, 1, 0.8, before(now, lands, 0.4)); break;
      case SkillId.OsmerSweep: this.big(m, N.osmerSweep, x, z, now, lands, 0.9); break;
      case SkillId.OsmerFloor: if (shape !== TelegraphShape.Ring) this.big(m, N.osmerRise, x, z, now, lands, 1.25); break;
      case SkillId.OsmerReach: this.big(m, N.osmerReach, x, z, now, lands, 0.7); break;
      case SkillId.OsmerFrenzy: this.big(m, N.osmerGasp, x, z, now, lands, 0.6); break;
      default:
    }
  }
  /** lead: seconds into the sound at which the blow falls. */
  private big(m: Mixer, sound: number, x: number, z: number, now: number, lands: number, lead: number) {
    m.playAt(sound, x, z, 1, 1, before(now, lands, lead), Group.Warn);
    const dx = x - m.x, dz = z - m.z; if (dx * dx + dz * dz < 196) m.heed(lands);
  }
}
/** When a sound has to start for the moment `lead` seconds into it to fall together with the blow. */
const before = (now: number, lands: number, lead: number) => now + Math.max(0, lands - lead);

const sound = new Sound();
export const audioPresenter: Presenter = sound;
/** For the test pages and the loading bar. */
export const audioParts = sound;
