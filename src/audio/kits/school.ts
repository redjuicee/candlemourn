/** The Ferry School, heard: boards, cobbles and the river under both, a bell that hurries and a bell that seats, small steps that stop when she turns round, a dog, and somebody ruling lines. */
import { Ev } from '../../core/events.ts';
import { Transform } from '../../game/components.ts';
import type { Game } from '../../game/game.ts';
import { Clip, MODEL_FILES, ModelId, roleOf, SkillId } from '../../game/ids.ts';
import { waterAt } from '../../game/water.ts';
import { PEAL } from '../../game/data/windows.ts';
import { SONG } from '../music.ts';
import type { SoundStage } from '../index.ts';
import { Group, soundId as id, type Mixer } from '../mixer.ts';
import { before, Ground, groundOf, underfoot, warn, type PlaceSounds } from './place.ts';

const cobble = id('footCobble'), wade = id('footWade'), wadeSoft = id('footWadeSoft'), board = id('footWood'), plank = id('footPlank');
const monitorFoot = id('footMonitor'), slateFoot = id('stepSlate'), paw = id('stepPaw'), allbrightFoot = id('footAllbright');
const up = id('bellUp'), ring = id('bellRing'), swing = id('bellSwing'), struck = id('bellHit'), stop = id('stopSlate'), three = id('threeStand'), ink = id('inkThrow'), inkLands = id('inkLands'), handOut = id('handOut'), handOn = id('handOn'), out = id('outThree');
const shake = id('dogShake'), has = id('dogHas'), gives = id('dogGives'), rope = id('ropeRing'), sit = id('allSit'), rise = id('allRise');
const rule = id('ruleLine'), lands_ = id('lineLands'), point = id('pointer'), pointed = id('pointerDown'), page = id('pageTurn'), crank = id('crank'), crankBack = id('crankBack'), beam = id('beamOver'), clap = id('clap');
const lampOff = id('lampOff'), lampSwing = id('lampSwing'), held = id('lampHeld'), call = id('callOver'), lampDown = id('lampDown'), windowOn = id('window');
const none = () => new Int16Array(MODEL_FILES.length).fill(-1);

class School implements PlaceSounds {
  readonly hit = none(); readonly fall = none(); readonly notice = none();
  /** Her lamp being turned down, instead of a candle being put out. */
  readonly out = lampDown; readonly songAt = PEAL.from + 8 * PEAL.every + PEAL.last + 3;
  private ground = new Uint8Array(0); private look = 0; private near = -1; private far = -1;
  private upAt = 0; private turning = 0;  private windows = 0; private endedAt = -1;
  constructor() {
    const { Monitor, Slate, FerryDog, Allbright } = ModelId;
    this.hit[Monitor] = id('hitCoat'); this.hit[Slate] = id('hitSlate'); this.hit[FerryDog] = id('hitDog'); this.hit[Allbright] = id('hitAllbright');
    this.fall[Monitor] = id('fallMonitor'); this.fall[Slate] = id('fallSlate'); this.fall[FerryDog] = id('dogLies');
    this.notice[Monitor] = id('noticeMonitor'); this.notice[Slate] = id('noticeSlate'); this.notice[FerryDog] = id('noticeDog');
  }
  begin(g: Game) {
    this.ground = groundOf(g);
    this.look = this.upAt = this.turning = this.windows = 0; this.near = this.far = -1; this.endedAt = -1;
  }

  step(m: Mixer, g: Game, _e: number, model: number, mine: boolean, foot: number, x: number, z: number) {
    const wet = waterAt(g, x, z);
    if (mine) {
      if (wet > 0.15) { m.play(wade, 0.6 + wet * 0.4, 1, foot ? 0.05 : -0.05); return true; }
      const k = underfoot(g, this.ground, x, z);
      if (k === Ground.None) return false;
      m.play(k === Ground.Stage ? plank : k === Ground.Board ? board : cobble, 1, k === Ground.Gravel ? 0.86 : 1, foot ? 0.05 : -0.05);
      return true;
    }
    if (model === ModelId.Monitor) m.playAt(monitorFoot, x, z); else if (model === ModelId.Allbright) m.playAt(allbrightFoot, x, z);
    else if (model === ModelId.FerryDog) m.playAt(paw, x, z); else if (model === ModelId.Slate) m.playAt(slateFoot, x, z);
    else if (wet > 0.15) m.playAt(wadeSoft, x, z, 0.9); else return false;
    return true;
  }

  warned(m: Mixer, _who: number, model: number, skill: number, _shape: number, x: number, z: number, lands: number) {
    if (model < ModelId.Monitor || model > ModelId.Allbright) return false;
    const now = m.ctx.currentTime;
    switch (skill) {
      case SkillId.MonitorSwing: warn(m, swing, x, z, lands, 0.6); break;
      // The arm going up is Ev.HandBell; a ring that is drawn on the floor for it is the same thing.
      case SkillId.MonitorBell: break;
      case SkillId.SlateHand: m.playAt(handOut, x, z, 1, 1, before(now, lands, 0.4)); break;
      case SkillId.InkThrow: m.playAt(ink, m.x + (x - m.x) * 0.4, m.z + (z - m.z) * 0.4, 0.9); break;
      case SkillId.AllbrightLines: warn(m, rule, x, z, lands, 0.9); break;
      // The margin, drawn down the page and not across it.
      case SkillId.AllbrightPage: warn(m, rule, x, z, lands, 0.9, 0.85); break;
      case SkillId.AllbrightPoint: case SkillId.AllbrightAgain: warn(m, point, x, z, lands, 0.6); break;
      case SkillId.AllbrightSwing: warn(m, lampSwing, x, z, lands, 0.5); break;
      // The beam is there all the time: frame() says when it is coming. And the lamp held up to see who it is.
      case SkillId.AllbrightBeam: break;
      case SkillId.AllbrightCall: m.playAt(beam, x, z, 1, 1.1, before(now, lands, 0.4), Group.Warn); break;
      default: return false;
    }
    return true;
  }
  impact(m: Mixer, _who: number, skill: number, x: number, z: number) {
    switch (skill) {
      case SkillId.MonitorSwing: m.playAt(struck, x, z); break;
      case SkillId.MonitorBell: break;
      case SkillId.SlateHand: m.playAt(handOn, x, z, 0.7); break;
      case SkillId.InkThrow: m.playAt(inkLands, x, z); break;
      case SkillId.AllbrightLines: case SkillId.AllbrightPage: m.playAt(lands_, x, z); break;
      case SkillId.AllbrightPoint: case SkillId.AllbrightAgain: m.playAt(pointed, x, z); break;
      case SkillId.AllbrightBeam: break;
      case SkillId.AllbrightSwing: m.playAt(lands_, x, z, 0.8, 0.9); break;
      case SkillId.AllbrightCall: m.playAt(pointed, x, z, 0.6, 1.2); break;
      default: return false;
    }
    return true;
  }

  event(m: Mixer, g: Game, i: number) {
    const ev = g.events, c = ev.c[i]!, x = ev.x[i]!, z = ev.z[i]!, v = ev.v[i]!;
    switch (ev.type[i]) {
      case Ev.HandBell:
        if (c === 0) { m.playAt(up, x, z, 1, 1, before(m.ctx.currentTime, ev.w[i]!, 0.9), Group.Warn); m.heed(ev.w[i]!); }
        else { m.playAt(ring, x, z, 1, 1, 0, Group.Warn); m.duck(0.6, 0.9); if (this.upAt > 0) { this.upAt = 0; m.playAt(rise, x, z, 1, 1, m.ctx.currentTime + 0.3); } }
        return true;
      case Ev.Rope:
        m.playAt(rope, x, z, 1, 1, 0, Group.Warn); m.duck(0.35, 2);
        if (v > 0) { m.play(sit, Math.min(1, 0.5 + v * 0.07), 1, 0, 18000, m.ctx.currentTime + 0.35); this.upAt = g.time + ev.w[i]!; }
        return true;
      // That they stop is heard, once for each of them; that they go is not, or not from here.
      case Ev.Stare: if (c === 0) m.playAt(stop, x, z); else if (c === 2) { m.playAt(three, x, z); m.duck(0.4, 0.9); } return true;
      case Ev.Out: m.play(out, 1, 1, 0, 18000, m.ctx.currentTime + 0.08); m.duck(0.5, 1); return true;
      case Ev.Fetched:
        if (c === 0) m.playAt(has, x, z); else if (c === 1) m.playAt(gives, x, z); else if (c === 2) { m.playAt(gives, x, z, 0.6, 0.94); m.playAt(shake, x, z, 1, 1, m.ctx.currentTime + 0.7); } else m.playAt(shake, x, z, 0.8);
        return true;
      default: return false;
    }
  }
  gesture(m: Mixer, clip: number, x: number, z: number) {
    const now = m.ctx.currentTime;
    if (clip === Clip.snuffout) { m.playAt(page, x, z); m.duck(0.6, 1); }
    else if (clip === Clip.summon) { m.playAt(clap, x, z, 1, 1, now + 0.3, Group.Warn); m.duck(0.4, 1); }
    else if (clip === Clip.rise) { m.playAt(lampOff, x, z); m.duck(0.4, 1.6); }
    // She stands like that whenever she has the lamp in her hand. She only calls from the rail.
    else if (clip === Clip.stuck) {
      const dx = x - this.postX, dz = z - this.postZ; if (dx * dx + dz * dz < 64) return;
      m.playAt(held, x, z); m.playAt(call, x, z, 1, 1, now + 0.55, Group.Voice); m.duck(0.35, 2.4); }
    else if (clip === Clip.kneel) m.playAt(page, x, z, 1, 0.9, now + 0.9);
  }
  /** Where the lamp stands when nobody has it. */ private postX = 0; private postZ = 0;
  /** Which way the beam went when last looked at, and whether it is on its way to her. */
  private way = 0; private comes = false;
  /** The lamp at the end: the crank as long as it goes round, the pawl when it turns back, and the beam before it gets to her. */
  private lamp(m: Mixer, g: Game, dt: number) {
    const l = g.level.lamp; if (!l.held) { this.postX = l.x; this.postZ = l.z; }
    if (l.way === 0 || l.held || g.player < 0) { if (this.way !== 0 && l.way === 0 && !l.held && l.lit > 0) m.playAt(crankBack, l.x, l.z, 1, 1, 0, Group.Warn); this.way = 0; this.comes = false; return; }
    if (this.way !== l.way) { this.way = l.way; this.turning = 0.05; }
    if ((this.turning -= dt) <= 0) { this.turning = 1.35; m.playAt(crank, l.x, l.z, 0.7); }
    const dx = Transform.x[g.player]! - l.x, dz = Transform.z[g.player]! - l.z; let a = (Math.atan2(dx, dz) - l.angle) * l.way; a -= Math.floor(a / (Math.PI * 2)) * Math.PI * 2;
    // Less than a second off: it is heard coming, from where it is.
    const near = a < 0.5; if (near && !this.comes) { const d = Math.sqrt(dx * dx + dz * dz); m.playAt(beam, l.x + Math.sin(l.angle) * d, l.z + Math.cos(l.angle) * d, 1, 0.8, 0, Group.Warn); } this.comes = near;
  }

  frame(s: SoundStage, g: Game, dt: number) {
    const m = s.mixer, l = g.level;
    this.lamp(m, g, dt);
    if (this.upAt > 0 && g.time > this.upAt) { this.upAt = 0; m.play(rise, 0.8); }
    this.peal(m, g);
    if ((this.look -= dt) > 0) return;
    this.look = 0.15;
    // The fog keeps the river near and everything else away. When a hall's lamp takes it draws off, and the other bank is there again.
    let clear = roleOf(l.place) === 'hall' ? 0 : l.lampsLit / 3;
    for (let i = 0; i < l.lamps.length; i++) if (l.lamps[i]!.lit && l.lamps[i]!.place === l.place) clear = 1;
    const near = l.bossPhase >= 3 ? 0.55 : 1, far = 0.45 + 0.55 * clear;
    if (near !== this.near || far !== this.far) { this.near = near; this.far = far; s.bed(near, far); }
    s.music.lamps = l.lampsLit;
  }
  /** At the end nine windows come on across the water and are the nine notes of the last line, and the ferry house is the one below them. */
  private peal(m: Mixer, g: Game) {
    if (g.level.state !== 'ended' || g.run.over) { this.endedAt = -1; this.windows = 0; return; }
    if (this.endedAt < 0) { this.endedAt = m.ctx.currentTime; if (g.level.seconds <= 0) this.windows = 99; }
    if (this.windows > 9) return;
    const t = m.ctx.currentTime - this.endedAt;
    if (this.windows < 9) { if (t < PEAL.from + this.windows * PEAL.every) return; m.play(windowOn, 0.8, Math.pow(2, (SONG[3]![this.windows]! - 62) / 12), -0.4 + this.windows * 0.1, 6000); }
    else { if (t < PEAL.from + 8 * PEAL.every + PEAL.last) return; m.play(windowOn, 1, 0.5, 0.3, 4000); }
    this.windows++;
  }
}
export const school = new School();
