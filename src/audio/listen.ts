/**
 * A page for the ear and for the ruler.
 *
 * Open /src/audio/listen.html and press things: every sound, every state of the music, a crowded fight. ?area=1 is the Weir, ?area=2 the Long Field, ?area=3 the Ferry School.
 * `window.measure(spec)` renders the same through the whole mix faster than real time and returns a WAV
 * (base64) with its figures.
 */
import { AREA_PLACES, ModelId, modelsFor, SkillId, type Place } from '../game/ids.ts';
import { DEFAULTS } from '../ui/settings.ts';
import { Rng } from '../core/math.ts';
import { Bank, RATE } from './bank.ts';
import { Sound, SoundStage } from './index.ts';
import { flatDungeon, flatNav } from '../../test/harness.ts';
import { Ev } from '../core/events.ts';
import { Benchmark } from '../engine/benchmark.ts';
import type { View } from '../engine/view.ts';
import { Corpse, Fighter, Health, Transform } from '../game/components.ts';
import { spawnEnemy, wake } from '../game/enemies/index.ts';
import { spawnBoss } from '../game/enemies/keepers.ts';
import type { System } from '../game/game.ts';
import { Simulation } from '../game/run.ts';
import { newGame } from '../game/state.ts';
import { arenaSystems } from '../game/systems.ts';
import { heavyFight, oddNight } from '../game/systems/heavy.ts';
import { Group, soundId } from './mixer.ts';
import type { MusicState } from './music.ts';
import { SOUND_NAMES, SOUNDS, type SoundName, type SoundSpec } from './sounds.ts';

/** One page is one place, like a night: only its own sounds are baked. */
const area = Number(new URLSearchParams(location.search).get('area')) || 0, there = modelsFor(area), HALL: Place = AREA_PLACES[area]![4]!, KEEP: Place = AREA_PLACES[area]![6]!;
const bank = new Bank({ area, abbeys: there.includes(ModelId.TallowedA) || there.includes(ModelId.Osmer), cls: 0 }), say = document.getElementById('say')!;
const [FIRST, , , SECOND, , WAY] = AREA_PLACES[area]!;
const STATES: [string, MusicState, Place, number][] = [
  ['Walking, where one comes in', 'walk', FIRST!, 0], ['Walking, the second hall', 'walk', SECOND!, 0], ['A small fight', 'fight', HALL, 0.45], ['Sixty of them', 'fight', HALL, 1], ['The last way', 'stair', WAY!, 0],
  ['The keeper, one', 'boss1', KEEP, 0], ['The keeper, two', 'boss2', KEEP, 0], ['The keeper, three', 'boss3', KEEP, 0], ['The song', 'song', KEEP, 0], ['The Late House', 'home', 'house', 0]];

/** Sixty of the dead and every skill at once, or near enough. Called sixty times a second. */
function crowd(s: SoundStage, rng: Rng, dt: number) {
  const m = s.mixer, p = (perSecond: number) => rng.next() < perSecond * dt, any = (...n: SoundName[]) => { const a = rng.next() * 6.28, r = 1 + rng.next() * 8; m.playAt(soundId(n[Math.floor(rng.next() * n.length)]!), Math.cos(a) * r, Math.sin(a) * r, 0.9); };
  if (p(16)) any('hitWax', 'hitWax', 'hitWax', 'hitHound', 'hitCloth', 'hitIron'); if (p(4)) any('crit'); if (p(20)) any('burnTick'); if (p(7)) any('fallWax', 'fallHound', 'fallMonk', 'finish');
  if (p(60)) any('footSoft', 'footSoft', 'claws'); if (p(3)) any('footHeavy'); if (p(3)) any('swing', 'swingHeavy'); if (p(5)) any('swipeWax', 'lunge', 'leap', 'lob'); if (p(2)) any('splat'); if (p(1)) any('lanceCast', 'lanceBurst', 'step', 'snuffFall');
  if (p(0.5)) s.impact(SkillId.Snuff, 0, 0); if (p(0.35)) s.impact(SkillId.TollSlam, 3, 2); if (p(0.15)) s.impact(SkillId.Dawnfall, 0, 0); if (p(1.2)) any('hurt'); if (p(0.2)) s.impact(SkillId.Vigil, 1, 1);
}

interface Spec { kind: 'music' | 'fight' | 'sound' | 'room'; state?: MusicState; place?: Place; heat?: number; seconds: number; name?: SoundName; volume?: number }
async function measure(q: Spec) {
  const rate = 44100, ctx = new OfflineAudioContext(2, Math.ceil(q.seconds * rate), rate), s = new SoundStage(ctx, bank), rng = new Rng(4), vol = (q.volume ?? 1) * DEFAULTS.volMaster;
  s.mixer.volume(Group.Sound, DEFAULTS.volSound * vol, 0.001); s.mixer.volume(Group.Music, DEFAULTS.volMusic * vol, 0.001); s.mixer.volume(Group.Room, DEFAULTS.volRoom * vol, 0.001); s.mixer.volume(Group.Voice, DEFAULTS.volVoice * vol, 0.001); s.mixer.volume(Group.Warn, DEFAULTS.volSound * vol, 0.001);
  s.enter(q.place ?? HALL); if (q.kind === 'music' || q.kind === 'fight') { s.music.set(q.state ?? 'fight'); s.music.heat = q.heat ?? 1; }
  if (q.kind === 'sound') s.mixer.play(soundId(q.name!), 1, 1, 0, 18000, 0.05);
  let peakVoices = 0; const every = 128 * 6 / rate, frame = () => { s.music.tick(ctx.currentTime); if (q.kind !== 'sound') s.ambience(every); if (q.kind === 'fight') for (let i = 0; i < 1; i++) crowd(s, rng, every); peakVoices = Math.max(peakVoices, s.mixer.busy()); };
  frame();
  for (let t = every; t < q.seconds - every; t += every) void ctx.suspend(t).then(() => { frame(); return ctx.resume(); });
  return { ...await render(ctx), voices: peakVoices, played: s.mixer.played, dropped: s.mixer.dropped };
}

/** Renders, and gives back the sound as a WAV with its loudest and middle levels in dBFS. */
async function render(ctx: OfflineAudioContext) {
  const rate = ctx.sampleRate, t0 = performance.now(), buf = await ctx.startRendering(), ms = performance.now() - t0, l = buf.getChannelData(0), r = buf.getChannelData(1);
  let peak = 0, sum = 0, dc = 0, hot = 0; for (let i = 0; i < l.length; i++) { const a = Math.max(Math.abs(l[i]!), Math.abs(r[i]!)); if (a > peak) peak = a; if (a > 0.9) hot++; sum += (l[i]! ** 2 + r[i]! ** 2) / 2; dc += l[i]!; }
  const out = new DataView(new ArrayBuffer(44 + l.length * 4)), w = (o: number, t: string) => { for (let i = 0; i < t.length; i++) out.setUint8(o + i, t.charCodeAt(i)); };
  w(0, 'RIFF'); out.setUint32(4, 36 + l.length * 4, true); w(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 2, true); out.setUint32(24, rate, true); out.setUint32(28, rate * 4, true); out.setUint16(32, 4, true); out.setUint16(34, 16, true); w(36, 'data'); out.setUint32(40, l.length * 4, true);
  for (let i = 0; i < l.length; i++) { out.setInt16(44 + i * 4, l[i]! * 32767, true); out.setInt16(46 + i * 4, r[i]! * 32767, true); }
  let b = ''; const u = new Uint8Array(out.buffer); for (let i = 0; i < u.length; i += 32768) b += String.fromCharCode(...u.subarray(i, i + 32768));
  return { peak: 20 * Math.log10(peak + 1e-9), rms: 10 * Math.log10(sum / l.length + 1e-12), dc: dc / l.length, over: hot / l.length, ms, wav: btoa(b) };
}

interface FightSpec { seconds: number; crowd?: number; boss?: boolean; /** With all of docs/NIGHTS.md in it. */ odd?: boolean; phase?: number; /** Only these are heard; every other one is still played, so that nothing else changes. */ only?: SoundName[]; /** Everything but these. */ but?: SoundName[]; dry?: boolean }
/** The dead of a place outside the abbey, as many as asked for, in the shares of the abbey's fight. */
function theirs(size: number): System {
  const [a, thrower, big] = area === 1 ? [ModelId.Drowned, ModelId.Eelwife, ModelId.Lockman] : area === 2 ? [ModelId.Gleaner, ModelId.Crowman, ModelId.Mower] : [ModelId.Slate, ModelId.FerryDog, ModelId.Monitor]; let n = 0;
  return { name: 'their fight', init(g) { n = 0; g.ps.level = 5; }, step(g) {
    const q = g.world.query(Fighter, Health); let alive = 0; for (let i = 0; i < q.count; i++) if (q.ids[i] !== g.player && !g.world.has(q.ids[i]!, Corpse)) alive++;
    for (let k = 0; k < (g.tick < 3 ? size : 3) && alive < size; k++, alive++, n++) { const t = n * 2.399, d = g.tick < 3 ? 2.5 + Math.sqrt(n) * 1.05 : 9.5, e = spawnEnemy(g, n % 14 === 7 ? big! : n % 7 === 3 ? thrower! : a!, g.dungeon.start.x + Math.cos(t) * d, g.dungeon.start.z + Math.sin(t) * d, t + Math.PI, -1, 'idle', 5); if (e >= 0) wake(g, e, 0); }
  } };
}
/**
 * A real fight, not a guess at one: the whole simulation with the player of the speed test, heard through
 * the same presenter the game uses. The same spec always gives the same fight, so two renders can be compared.
 */
async function fight(q: FightSpec) {
  const rate = 44100, ctx = new OfflineAudioContext(2, Math.ceil(q.seconds * rate), rate), d = flatDungeon(), g = newGame(d, flatNav(d), 5);
  g.run.area = area;
  // Half of the floor is under water at the Weir, so that both kinds of step are in it.
  if (area === 1) d.water = new Uint8Array(d.w * d.h).map((_, i) => (i % d.w < d.w / 2 ? 2 : 0));
  const sim = new Simulation(g, arenaSystems(q.boss ? [] : area > 0 && !there.includes(ModelId.TallowedA) ? [theirs(q.crowd ?? 20)] : q.odd ? [heavyFight(q.crowd ?? 20), oddNight()] : [heavyFight(q.crowd ?? 20)])), drive = new Benchmark(), ears = new Sound();
  sim.init();
  if (g.player >= 0) { Transform.x[g.player] = d.start.x; Transform.z[g.player] = d.start.z; }
  g.level.place = q.boss ? KEEP : HALL;
  if (q.boss) g.level.boss = g.world.ref(spawnBoss(g, 20, 14));
  const stage = ears.offline(ctx, bank, g), m = stage.mixer, play = m.play.bind(m), only = q.only && new Set(q.only.map(soundId)), but = q.but && new Set(q.but.map(soundId));
  if (only || but) {
    m.play = (id, ...rest) => { const v = play(id, ...rest); if (v && (only ? !only.has(id) : but!.has(id))) { v.gain.gain.cancelScheduledValues(0); v.gain.gain.setValueAtTime(0, ctx.currentTime); } return v; };
    if (only) { m.volume(Group.Music, 0, 0.0001); m.volume(Group.Room, 0, 0.0001); }
  }
  const view = { focusX: 0, focusZ: 0 } as unknown as View, news = g.events.reader(), log: { t: number; type: string; what: number; kind: number; w: number; x: number; z: number }[] = [], names = Object.entries(Ev), at = new Map(names.map(([k, v]) => [v as number, k]));
  let steps = 0, peak = 0; const share = [1, 1, 0.6, 0.3][q.phase ?? 1]!;
  const frame = () => {
    // Osmer is a long fight, so the player of the speed test may not finish him: he is kept whole.
    if (q.boss) { drive.drive(g); if (g.input.pressed || g.input.held) { g.input.aimX = Transform.x[g.world.deref(g.level.boss)] ?? 20; g.input.aimZ = Transform.z[g.world.deref(g.level.boss)] ?? 14; } } else drive.drive(g);
    if (q.boss && q.phase && steps > 170) { const e = g.world.deref(g.level.boss), top = Health.max[e]! * share; Health.hp[e] = g.level.bossPhase < q.phase ? Math.min(Health.hp[e]!, top) : Math.max(Health.hp[e]!, top); }
    sim.step(1 / 60); view.focusX = Transform.x[g.player]!; view.focusZ = Transform.z[g.player]!;
    while (news.next()) { const e = g.events, i = news.i; if (e.type[i] === Ev.Telegraph || e.type[i] === Ev.Impact || e.type[i] === Ev.Hit || e.type[i] === Ev.Cast) log.push({ t: ctx.currentTime, type: at.get(e.type[i]!) ?? '', what: e.type[i] === Ev.Telegraph ? e.b[i]! : e.c[i]!, kind: e.type[i] === Ev.Telegraph ? e.c[i]! : e.a[i]!, w: e.w[i]!, x: e.x[i]! - view.focusX, z: e.z[i]! - view.focusZ }); }
    ears.frame(view, g, 1, 1 / 60); peak = Math.max(peak, m.busy()); steps++;
  };
  frame();
  for (let i = 1; i < q.seconds * 60 - 2; i++) void ctx.suspend(i / 60).then(() => { frame(); return ctx.resume(); });
  const out = await render(ctx);
  return { ...out, voices: peak, played: m.played, dropped: m.dropped, steps, log: q.dry ? [] : log, foes: g.world.query(Fighter).count };
}

/** Half a minute in quiet places, by the presenter the game uses: on the stairs, ten pennies at once, the door, the house, a purchase, a dip, the cupboard, and out again. */
async function visit(q: { music?: boolean }) {
  const rate = 44100, ctx = new OfflineAudioContext(2, 34 * rate, rate), d = flatDungeon(), g = newGame(d, flatNav(d), 5), sim = new Simulation(g, arenaSystems([])), ears = new Sound(); sim.init();
  const stage = ears.offline(ctx, bank, g), view = { focusX: 0, focusZ: 0 } as unknown as View, x = Transform.x[g.player]!, z = Transform.z[g.player]!; view.focusX = x; view.focusZ = z; g.level.place = 'stair';
  if (q.music === false) stage.mixer.volume(Group.Music, 0, 0.0001);
  const at = (s: number, f: () => void) => ({ n: Math.round(s * 60), f }), say = (e: Ev, a: number, c: number, v = 0) => () => { g.events.emit(e, a, -1, c, x, 1, z, v); }, list = [at(9, say(Ev.Door, 0, 0)), at(11, say(Ev.Door, 0, 1)), at(11.5, () => { g.home.inside = true; g.level.place = 'house'; say(Ev.Door, 3, 2)(); }), at(18, say(Ev.Talk, 0, 2, 1)), at(26.5, say(Ev.Door, 3, 1)), at(27, () => { g.home.inside = false; g.level.place = 'stair'; say(Ev.Door, 0, 2)(); })];
  for (let i = 0; i < 10; i++) list.push(at(5 + i * 0.06, say(Ev.Pennies, -1, 0, 2 + (i % 3))));
  for (const [s, c] of [[20, 7], [22, 8], [24, 10]] as const) list.push(at(s, say(Ev.Ui, -1, c)));
  let n = 0; const frame = () => { n++; for (const l of list) if (l.n === n) l.f(); const t = n / 60; if (((t < 11) || (t > 12 && t < 17) || t > 28) && n % 21 === 0) say(Ev.Step, g.player, n % 42 ? 1 : 0)(); g.time = t; ears.frame(view, g, 1, 1 / 60); };
  frame(); for (let i = 1; i < 34 * 60 - 2; i++) void ctx.suspend(i / 60).then(() => { frame(); return ctx.resume(); });
  return render(ctx);
}

const t0 = performance.now();
void bank.fill((p) => { say.textContent = `Baking, ${Math.round(p * 100)}%`; }).then(() => {
  say.textContent = `${SOUND_NAMES.length} sounds, ${(bank.bytes / 1e6).toFixed(0)} MB, baked in ${((performance.now() - t0) / 1000).toFixed(1)} s. Nobody has listened to these yet: press one.`;
  Object.assign(window, { measure, fight, visit, area, places: AREA_PLACES[area], names: SOUND_NAMES.filter((_, i) => bank.sounds[i]!.length), baked: performance.now() - t0, failed: bank.failed });
  let live: SoundStage | null = null, crowdOn = false; const rng = new Rng(3);
  const stage = () => {
    if (live) return live;
    const ctx = new AudioContext({ sampleRate: RATE }), t = performance.now(); live = new SoundStage(ctx, bank); console.log('stage ms', performance.now() - t); live.enter(HALL); let last = performance.now();
    const loop = (now: number) => { const dt = Math.min(0.1, (now - last) / 1000); last = now; live!.music.tick(ctx.currentTime); live!.ambience(dt); if (crowdOn) crowd(live!, rng, dt); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
    return live;
  };
  const button = (to: HTMLElement, text: string, fn: () => void) => { const b = document.createElement('button'); b.textContent = text; b.onclick = fn; to.append(b); };
  const music = document.getElementById('music')!, all = document.getElementById('list')!;
  for (const [text, state, place, heat] of STATES) button(music, text, () => { const s = stage(); s.enter(place); s.music.set('none'); s.music.heat = heat; s.music.set(state); });
  button(music, 'Quiet', () => stage().music.set('none')); button(music, 'Crowded fight, on and off', () => { stage(); crowdOn = !crowdOn; });
  for (const p of [...AREA_PLACES[area]!, 'house'] as Place[]) button(music, `Air: ${p}`, () => stage().enter(p));
  for (const n of SOUND_NAMES) if (bank.sounds[SOUND_NAMES.indexOf(n)]!.length) button(all, n, () => { const s: SoundSpec = SOUNDS[n], v = stage().mixer.play(soundId(n)); if (s.loop && v) setTimeout(() => live!.mixer.release(v), 3000); });
});
