/**
 * A page for the ear and for the ruler.
 *
 * Open /src/audio/listen.html and press things: every sound, every state of the music, a crowded fight.
 * `window.measure(spec)` renders the same through the whole mix faster than real time and returns a WAV
 * (base64) with its figures.
 */
import { PLACES, SkillId, type Place } from '../game/ids.ts';
import { DEFAULTS } from '../ui/settings.ts';
import { Rng } from '../core/math.ts';
import { Bank, RATE } from './bank.ts';
import { SoundStage } from './index.ts';
import { Group, soundId } from './mixer.ts';
import type { MusicState } from './music.ts';
import { SOUND_NAMES, SOUNDS, type SoundName, type SoundSpec } from './sounds.ts';

const bank = new Bank(), say = document.getElementById('say')!;
const STATES: [string, MusicState, Place, number][] = [
  ['Walking, the stair', 'walk', 'stair', 0], ['Walking, the belfry', 'walk', 'belfry', 0], ['A small fight', 'fight', 'pouring', 0.45], ['Sixty of them', 'fight', 'names', 1], ['The ninth stair', 'stair', 'ninth', 0],
  ['Osmer, one', 'boss1', 'keeping', 0], ['Osmer, two', 'boss2', 'keeping', 0], ['Osmer, three', 'boss3', 'keeping', 0], ['The song', 'song', 'keeping', 0]];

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
  s.mixer.volume(Group.Sound, DEFAULTS.volSound * vol, 0.001); s.mixer.volume(Group.Music, DEFAULTS.volMusic * vol, 0.001); s.mixer.volume(Group.Room, DEFAULTS.volRoom * vol, 0.001); s.mixer.volume(Group.Voice, DEFAULTS.volVoice * vol, 0.001);
  s.enter(q.place ?? 'names'); if (q.kind === 'music' || q.kind === 'fight') { s.music.set(q.state ?? 'fight'); s.music.heat = q.heat ?? 1; }
  if (q.kind === 'sound') s.mixer.play(soundId(q.name!), 1, 1, 0, 18000, 0.05);
  let peakVoices = 0; const every = 128 * 6 / rate, frame = () => { s.music.tick(ctx.currentTime); if (q.kind !== 'sound') s.ambience(every); if (q.kind === 'fight') for (let i = 0; i < 1; i++) crowd(s, rng, every); peakVoices = Math.max(peakVoices, s.mixer.busy()); };
  frame();
  for (let t = every; t < q.seconds - every; t += every) void ctx.suspend(t).then(() => { frame(); return ctx.resume(); });
  const t0 = performance.now(), buf = await ctx.startRendering(), ms = performance.now() - t0, l = buf.getChannelData(0), r = buf.getChannelData(1);
  let peak = 0, sum = 0, dc = 0, hot = 0; for (let i = 0; i < l.length; i++) { const a = Math.max(Math.abs(l[i]!), Math.abs(r[i]!)); if (a > peak) peak = a; if (a > 0.9) hot++; sum += (l[i]! ** 2 + r[i]! ** 2) / 2; dc += l[i]!; }
  const out = new DataView(new ArrayBuffer(44 + l.length * 4)), w = (o: number, t: string) => { for (let i = 0; i < t.length; i++) out.setUint8(o + i, t.charCodeAt(i)); };
  w(0, 'RIFF'); out.setUint32(4, 36 + l.length * 4, true); w(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 2, true); out.setUint32(24, rate, true); out.setUint32(28, rate * 4, true); out.setUint16(32, 4, true); out.setUint16(34, 16, true); w(36, 'data'); out.setUint32(40, l.length * 4, true);
  for (let i = 0; i < l.length; i++) { out.setInt16(44 + i * 4, l[i]! * 32767, true); out.setInt16(46 + i * 4, r[i]! * 32767, true); }
  let b = ''; const u = new Uint8Array(out.buffer); for (let i = 0; i < u.length; i += 32768) b += String.fromCharCode(...u.subarray(i, i + 32768));
  return { peak: 20 * Math.log10(peak + 1e-9), rms: 10 * Math.log10(sum / l.length + 1e-12), dc: dc / l.length, over: hot / l.length, voices: peakVoices, played: s.mixer.played, dropped: s.mixer.dropped, ms, wav: btoa(b) };
}

const t0 = performance.now();
void bank.fill((p) => { say.textContent = `Baking, ${Math.round(p * 100)}%`; }).then(() => {
  say.textContent = `${SOUND_NAMES.length} sounds, ${(bank.bytes / 1e6).toFixed(0)} MB, baked in ${((performance.now() - t0) / 1000).toFixed(1)} s. Nobody has listened to these yet: press one.`;
  Object.assign(window, { measure, baked: performance.now() - t0, failed: bank.failed });
  let live: SoundStage | null = null, crowdOn = false; const rng = new Rng(3);
  const stage = () => {
    if (live) return live;
    const ctx = new AudioContext({ sampleRate: RATE }), t = performance.now(); live = new SoundStage(ctx, bank); console.log('stage ms', performance.now() - t); live.enter('names'); let last = performance.now();
    const loop = (now: number) => { const dt = Math.min(0.1, (now - last) / 1000); last = now; live!.music.tick(ctx.currentTime); live!.ambience(dt); if (crowdOn) crowd(live!, rng, dt); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
    return live;
  };
  const button = (to: HTMLElement, text: string, fn: () => void) => { const b = document.createElement('button'); b.textContent = text; b.onclick = fn; to.append(b); };
  const music = document.getElementById('music')!, all = document.getElementById('list')!;
  for (const [text, state, place, heat] of STATES) button(music, text, () => { const s = stage(); s.enter(place); s.music.set('none'); s.music.heat = heat; s.music.set(state); });
  button(music, 'Quiet', () => stage().music.set('none')); button(music, 'Crowded fight, on and off', () => { stage(); crowdOn = !crowdOn; });
  for (const p of PLACES) button(music, `Air: ${p}`, () => stage().enter(p));
  for (const n of SOUND_NAMES) button(all, n, () => { const s: SoundSpec = SOUNDS[n], v = stage().mixer.play(soundId(n)); if (s.loop && v) setTimeout(() => live!.mixer.release(v), 3000); });
});
