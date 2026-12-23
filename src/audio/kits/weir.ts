/** The Weir, heard: wet stone, boards and water underfoot, the four who are met there, and the river. */
import { Ev } from '../../core/events.ts';
import type { Game } from '../../game/game.ts';
import { AGAIN } from '../../game/data/again.ts';
import { ARC_DEPTH, Clip, MODEL_FILES, ModelId, SkillId, TelegraphShape } from '../../game/ids.ts';
import { waterAt } from '../../game/water.ts';
import type { SoundStage } from '../index.ts';
import { Group, soundId as id, type Mixer } from '../mixer.ts';
import { before, Ground, groundOf, underfoot, warn, type PlaceSounds } from './place.ts';

const cobble = id('footCobble'), wade = id('footWade'), wadeSoft = id('footWadeSoft'), board = id('footWood'), lockFoot = id('footLock'), hesterFoot = id('footHester');
const slapWet = id('slapWet'), arms = id('armsOpen'), hold = id('holdOn'), letGo = id('letGo'), rise = id('riseWet'), riseBoards = id('riseBoards');
const whirl = id('netWhirl'), fly = id('netFly'), over = id('netOver'), miss = id('netMiss'), haul = id('netHaul'), cut = id('netCut'), off = id('netOff');
const sweep = id('hookSweep'), draw = id('hookDraw'), bite = id('hookBite'), down = id('hookDown');
const swing = id('keySwing'), thrust = id('keyThrust'), lift = id('keyLift'), keyDown = id('keyDown'), waveCome = id('waveCome'), row = id('waveRow'), paddleCome = id('paddleCome'), paddle = id('paddleDown'), lever = id('lever'), wat = id('callWat'), run = id('hesterRun'), reach = id('hesterReach'), hand = id('hesterHand'), gone = id('riverGone');
const wheel = id('wheelTurn'), sluice = id('sluice');
const none = () => new Int16Array(MODEL_FILES.length).fill(-1);
/** Seconds from the first hand out of the water to the net leaving hers. */
const WHIRL = 0.65;

class Weir implements PlaceSounds {
  readonly hit = none(); readonly fall = none(); readonly notice = none();
  private ground = new Uint8Array(0); private turn = 1; private look = 0; private left = 1; private phase = 0;
  constructor() {
    const { Drowned, Eelwife, Lockman, Hester } = ModelId;
    this.hit[Drowned] = id('hitWet'); this.hit[Eelwife] = id('hitWet'); this.hit[Lockman] = id('hitOil'); this.hit[Hester] = id('hitHester');
    this.fall[Drowned] = id('fallWet'); this.fall[Eelwife] = id('fallEel'); this.fall[Lockman] = id('fallLock');
    this.notice[Drowned] = id('noticeWet'); this.notice[Eelwife] = id('noticeEel'); this.notice[Lockman] = id('noticeLock');
  }
  begin(g: Game) { this.ground = groundOf(g); this.turn = 1; this.look = 0; this.left = 1; this.phase = 0; }

  step(m: Mixer, g: Game, _e: number, model: number, mine: boolean, foot: number, x: number, z: number) {
    const wet = waterAt(g, x, z);
    if (mine) {
      // What is left of the water when it has nearly run out is still heard, only thinner.
      if (wet > 0.15) m.play(wade, 0.6 + wet * 0.4, 1, foot ? 0.05 : -0.05);
      else { const k = underfoot(g, this.ground, x, z); if (k === Ground.None) return false; m.play(k === Ground.Board ? board : cobble, 1, k === Ground.Gravel ? 0.86 : 1, foot ? 0.05 : -0.05); }
      return true;
    }
    if (model === ModelId.Lockman) m.playAt(lockFoot, x, z); else if (model === ModelId.Hester) m.playAt(hesterFoot, x, z);
    else if (wet > 0.15) m.playAt(wadeSoft, x, z, 0.9); else return false;
    return true;
  }

  warned(m: Mixer, _who: number, _model: number, skill: number, shape: number, x: number, z: number, lands: number) {
    const now = m.ctx.currentTime;
    switch (skill) {
      case SkillId.DrownedSlap: if (shape === TelegraphShape.Line) { m.playAt(rise, x, z, 0.9, 1.25, before(now, lands, 0.7), Group.Warn); break; } m.playAt(slapWet, x, z, 1, 1, before(now, lands, 0.16)); break;
      // Arms that stay shut are worth a warning of their own, but there may be three at once: the crowd does not step back for them.
      case SkillId.DrownedHold: m.playAt(arms, x, z, 1, 1, before(now, lands, 0.5), Group.Warn); break;
      // The net is on its line from the first turn on; how long it flies after them depends on how far.
      case SkillId.NetThrow: m.playAt(whirl, x, z, 1, 1, before(now, lands, WHIRL + 0.34), Group.Warn); break;
      case SkillId.HookSweep: case SkillId.HookBlow: warn(m, sweep, x, z, lands, 0.7); break;
      case SkillId.HookPull: warn(m, draw, x, z, lands, 0.8); break;
      case SkillId.HesterMow: warn(m, swing, x, z, lands, 0.75); break;
      case SkillId.HesterThrust: warn(m, thrust, x, z, lands, 0.7); break;
      // Only the first of the rings is announced: the gaps in the others are the same ones. The gap in the recipe sees to that, and to both halves of a row.
      case SkillId.HesterKey: if (shape === TelegraphShape.Arc && lands < 1.5) warn(m, lift, x, z, lands, 1.2); break;
      case SkillId.HesterWave: if (lands < 1.4 || Math.abs(lands - AGAIN.hester.warn) < 0.01) { m.play(waveCome, 1, 1, 0, 18000, before(now, lands, 1.35), Group.Warn); m.heed(2.6); } break;
      case SkillId.HesterWheel: warn(m, paddleCome, x, z, lands, 1); break;
      case SkillId.HesterRush: warn(m, run, x, z, lands, 0.7); break;
      case SkillId.HesterHands: warn(m, reach, x, z, lands, 0.5); break;
      default: return false;
    }
    return true;
  }

  impact(m: Mixer, _who: number, skill: number, x: number, z: number, size: number) {
    switch (skill) {
      case SkillId.HookSweep: case SkillId.HookBlow: m.playAt(down, x, z, skill === SkillId.HookBlow ? 0.85 : 0.7); break;
      case SkillId.HookPull: m.playAt(bite, x, z); break;
      case SkillId.HesterMow: m.playAt(row, x, z, 0.8, 1.1); break;
      case SkillId.HesterThrust: m.playAt(row, x, z, 1, 0.9); break;
      case SkillId.HesterKey: { const ring = Math.round(size / ARC_DEPTH) - 1; if (ring <= 0) { m.playAt(keyDown, x, z); m.duck(0.5, 0.4); } else m.playAt(row, x, z, 0.8 - ring * 0.12, 1 + ring * 0.05); break; }
      case SkillId.HesterWave: m.playAt(row, x, z, 0.8); break;
      case SkillId.HesterWheel: m.playAt(paddle, x, z); m.duck(0.6, 0.3); break;
      case SkillId.HesterRush: m.playAt(row, x, z, 1, 1.05); break;
      case SkillId.HesterHands: m.playAt(hand, x, z); break;
      default: return false;
    }
    return true;
  }

  event(m: Mixer, g: Game, i: number) {
    const ev = g.events, c = ev.c[i]!, x = ev.x[i]!, z = ev.z[i]!;
    switch (ev.type[i]) {
      case Ev.Splash: m.playAt(c === 0 ? rise : riseBoards, x, z); return true;
      case Ev.Held: if (c === 1) { m.playAt(hold, x, z); m.duck(0.7, 0.2); } else if (ev.v[i]! < 1) m.playAt(letGo, x, z); return true;
      case Ev.Net:
        if (c === 0) m.playAt(fly, x, z); else if (c === 1) { m.play(over, 1); m.duck(0.55, 0.4); } else if (c === 2) m.playAt(miss, x, z);
        else if (c === 3) m.playAt(haul, x, z); else if (c === 4) m.play(cut, 1); else m.play(off, 1);
        return true;
      // The lamp has its say first, then the water goes.
      case Ev.BrazierLit: if (c <= 2) m.playAt(sluice, x, z, 1, 1, m.ctx.currentTime + 1.3); return false;
      case Ev.BossPhase: if (c === 3) m.playAt(gone, x, z, 1, 1, m.ctx.currentTime + 0.55); return false;
      default: return false;
    }
  }
  gesture(m: Mixer, clip: number, x: number, z: number) {
    if (clip === Clip.snuffout) { m.playAt(lever, x, z); m.duck(0.3, 1.8); } else if (clip === Clip.summon) { m.playAt(wat, x, z, 1, 1, m.ctx.currentTime + 0.35, Group.Voice); m.duck(0.4, 1.6); }
  }

  frame(s: SoundStage, g: Game, dt: number) {
    const { level } = g, race = level.place === 'race', house = level.place === 'wheelhouse';
    // The wheel turns beside the race and shakes the house above it. It stands while she holds it, and once she has let go nothing drives it any more.
    if ((race || house) && level.state !== 'ended' && (this.turn -= dt) <= 0) {
      this.phase = level.bossPhase;
      const held = house && this.phase < 2;
      this.turn = held ? 7.5 : house ? 2.5 : 3.1;
      if (this.phase < 3) s.mixer.play(wheel, held ? 0.4 : race ? 1.1 : 0.8, held ? 0.8 : 1, race ? 0.35 : 0, held ? 700 : 2600, 0, Group.Room, 1.4);
    }
    if ((this.look -= dt) > 0) return;
    this.look = 0.5;
    const w = level.water, l = level.lamps; let left = 1;
    if (level.place === 'towpath') left = w[4]!; else if (house) left = w[5]!; else for (let k = 0; k < l.length && k < 3; k++) if (l[k]!.place === level.place) left = w[k + 1]!;
    if (Math.abs(left - this.left) > 0.04) { this.left = left; s.bed(0.25 + 0.75 * left, house ? 0.35 + 0.65 * left : 1); }
  }
}
export const weir: PlaceSounds = new Weir();
