import { SKEP } from '../../game/data/teller.ts';
import type { Game } from '../../game/game.ts';
import { SkillId } from '../../game/ids.ts';
import { hives, queen, ribbons } from '../../game/player/kits/teller.ts';
import { court, pack, tie2 } from '../../game/player/kits/teller2.ts';
import { soundId as id, type Mixer, type Voice } from '../mixer.ts';
import type { KitSounds } from './kit.ts';

const N = { knock: id('tellerKnock'), last: id('tellerKnockLast'), prick: id('tellerPrick'), puff: id('tellerPuff'), skep: id('tellerSkep'), gone: id('tellerSkepGone'), toss: id('tellerThrow'), honey: id('tellerHoney'), ribbon: id('tellerRibbon'), ribbonOn: id('tellerRibbonOn'), drift: id('tellerDrift'), ask: id('tellerAsk'), queen: id('tellerQueen'), few: id('tellerFew'), many: id('tellerMany') };

/** The hum about her: two loops, and what each of them plays in, to notice when something louder has taken its place. */
const loops: (Voice | null)[] = [null, null], sources: (AudioBufferSourceNode | null)[] = [null, null];
let wait = 0, tied = -9, ears: Mixer | null = null;

/** Holds a loop at `level`, starting and ending it as needed. */
function hold(m: Mixer, i: number, sound: number, level: number, rate: number) {
  let v: Voice | null = loops[i] ?? null;
  if (v && v.src !== sources[i]) v = loops[i] = null;
  if (level < 0.03) { if (v) m.release(v, 0.5); loops[i] = null; return; }
  if (!v) { v = loops[i] = m.play(sound, 0.02, rate); sources[i] = v ? v.src : null; }
  if (v) { const now = m.ctx.currentTime; v.gain.gain.setTargetAtTime(level, now, 0.18); v.src?.playbackRate.setTargetAtTime(rate, now, 0.25); }
}

export const teller: KitSounds = {
  tick: N.prick,
  cast(m, skill, swing, x, z, lands) {
    const t = m.ctx.currentTime;
    switch (skill) {
      case SkillId.Tell: m.playAt(swing === 2 ? N.last : N.knock, x, z, 1, swing === 1 ? 1.07 : 1, t + lands); break;
      case SkillId.Smoke: m.playAt(N.puff, x, z, 1, 1, t + Math.max(0, lands - 0.09)); break;
      case SkillId.Honey: m.playAt(N.toss, x, z, 1, 1, t + Math.max(0, lands - 0.1)); break;
      case SkillId.Crape: tied = t + lands; break;
      case SkillId.Drift: m.playAt(N.drift, x, z); break;
      case SkillId.Queen: m.playAt(N.ask, x, z); m.duck(0.4, 0.6); break;
      default:
    }
  },
  impact(m, skill, x, z, kind) {
    switch (skill) {
      case SkillId.Skep: m.playAt(N.skep, x, z); break;
      case SkillId.Sting: m.playAt(N.gone, x, z); break;
      case SkillId.Honey: m.playAt(N.honey, x, z); break;
      // Tied on, or moving house.
      case SkillId.Crape: m.playAt(Math.abs(m.ctx.currentTime - tied) < 0.12 ? N.ribbon : N.ribbonOn, x, z); break;
      case SkillId.Queen: if (queen.on) { m.playAt(N.queen, x, z); m.duck(0.35, 3.2); } break;
      // The other ways: the smoke goes in and not out, the hive creaks on her back, the honey is poured slowly.
      case SkillId.SmokeWay: if (kind === 0) m.playAt(N.puff, x, z, 1, 0.72); else if (kind === 1) m.playAt(N.puff, x, z, 0.8, 1.35); else if (kind === 3) m.playAt(N.ribbonOn, x, z, 1, 1.25); break;
      case SkillId.SkepWay: if (kind === 0) m.playAt(N.skep, x, z, 1, 1.12); else if (kind === 2) m.playAt(N.gone, x, z); break;
      case SkillId.HoneyWay: if (kind === 0) m.playAt(N.honey, x, z, 0.9, 0.78); else if (kind === 1) m.playAt(N.honey, x, z, 0.7, 1.5); break;
      case SkillId.CrapeWay: if (kind === 0) m.playAt(N.ribbon, x, z, 1, 1.1); else if (kind === 1) m.playAt(N.ribbon, x, z, 0.7, 1.35); else if (kind === 2) m.playAt(N.prick, x, z); break;
      case SkillId.QueenWay: if (kind === 0) m.playAt(N.ribbon, x, z, 1, 0.7); else if (kind === 1) m.playAt(N.ribbonOn, x, z, 0.6, 1.5); else if (kind === 2) { m.playAt(N.last, x, z, 1.2, 0.7); m.playAt(N.ribbon, x, z, 1, 0.6); } else if (kind === 4) m.playAt(N.prick, x, z); else m.playAt(N.drift, x, z, 0.7); break;
      default:
    }
  },
  frame(m: Mixer, g: Game, dt: number) {
    if (m !== ears) { ears = m; loops[0] = loops[1] = null; }
    if ((wait -= dt) > 0) return;
    wait = 0.1;
    let n = 0;
    for (let i = 0; i < hives.ref.length; i++) if (hives.ref[i] !== 0) n += i < SKEP.most ? 1.4 : 0.7;
    for (let i = 0; i < ribbons.on.length; i++) if (ribbons.on[i]) n += 2.2;
    if (queen.on) n += 6;
    if (pack.until > g.time) n += 2;
    if (tie2.until > g.time) n += 2;
    if (court.until > g.time) n += 3.5;
    if (g.ps.dead || g.home.inside) n = 0;
    hold(m, 0, N.few, Math.min(1, n * 0.5), 1);
    hold(m, 1, N.many, Math.min(1, Math.max(0, n - 1) * 0.16), queen.on ? 1.12 : 1);
  },
};
