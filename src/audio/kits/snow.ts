/** The Round, heard: boots in deep snow and on a trodden path, doors, three who walk as one, a pole, a sack, geese, and somebody with one more letter who coughs. */
import { MAX_ENTITIES } from '../../core/ecs.ts';
import { Ev } from '../../core/events.ts';
import { Motion, Transform } from '../../game/components.ts';
import { COALMAN } from '../../game/data/snowdead.ts';
import type { Game } from '../../game/game.ts';
import { AreaId, Clip, MODEL_FILES, ModelId, roleOf, SkillId } from '../../game/ids.ts';
import { iceAt, snow, snowBefore } from '../../game/systems/snow.ts';
import { waterAt } from '../../game/water.ts';
import type { SoundStage } from '../index.ts';
import { Group, soundId as id, type Mixer } from '../mixer.ts';
import { before, warn, type PlaceSounds } from './place.ts';

const deepFoot = id('footSnow'), trodden = id('footTrodden'), others = id('stepSnow'), ice = id('footIce'), wade = id('footWade'), wadeSoft = id('footWadeSoft');
const pole = id('footPole'), coal = id('footCoalman'), web = id('stepGoose'), his = id('footPerrin');
const sweep = id('sweepThree'), swept = id('sweepLands'), arm = id('armTaken'), lost = id('whereAre'), light = id('lightComes'), set = id('lightDown'), poke = id('polePoke'), poked = id('poled');
const sackUp = id('sackUp'), sackDown = id('sackDown'), coals = id('coalsOut'), hiss = id('geeseHiss'), through = id('geeseThrough');
const knock = id('knockThree'), latch = id('latch'), hats = id('hatsOff'), shut = id('shutAgain'), beat = id('handsBeat'), brick = id('hotBrick');
const slide = id('letterSlide'), goes = id('letterGoes'), gate = id('gateSwing'), holds = id('gateHolds'), cough = id('perrinCough'), reads = id('readsFront'), drift = id('driftRolls'), white = id('whiteOut');
const stick = id('stickSwing'), stuck = id('stickDown'), pencil = id('pencilOut'), gateLit = id('gateLit'), empty = id('bagEmpty'), down = id('windowDown'), boots = id('bootsOff');
const none = () => new Int16Array(MODEL_FILES.length).fill(-1);
/** The first of the six gates is A; the rest go up from there, and the last is the same one again, higher. */
const GATES = [1, 1.122, 1.189, 1.335, 1.498, 2] as const;
/** At the end, all down the lane: how many pairs of boots, from when, how far apart. */
const BOOTS = { many: 6, from: 4.2, every: 1.35 } as const;

/** How deep it has to lie (0 to 255) before it creaks. */
const DEEP = 90;
/** How often each of the Coalmen has swung his sack: after so many he stands and beats his hands. */
const swings = new Uint8Array(MAX_ENTITIES);

class Snow implements PlaceSounds {
  readonly hit = none(); readonly fall = none(); readonly notice = none();
  readonly out = down; readonly songAt = BOOTS.from + BOOTS.many * BOOTS.every + 1.5;
  private look = 0; private near = -1; private far = -1; private coughIn = 12; private coughs = 0; private gates = 0; private endedAt = -1; private off = 0; private part = 0;
  constructor() {
    const { Neighbour, Lamplighter, Coalman, Goose, Perrin } = ModelId;
    this.hit[Neighbour] = this.hit[Lamplighter] = id('hitWool'); this.hit[Coalman] = id('hitSack'); this.hit[Goose] = id('hitGoose'); this.hit[Perrin] = id('hitPerrin');
    this.fall[Neighbour] = id('fallNeighbour'); this.fall[Lamplighter] = id('fallLamplighter'); this.fall[Coalman] = id('fallCoalman'); this.fall[Goose] = id('fallGoose');
    this.notice[Neighbour] = id('noticeNeighbour'); this.notice[Lamplighter] = id('noticeLamplighter'); this.notice[Coalman] = id('noticeCoalman'); this.notice[Goose] = id('noticeGoose');
  }
  begin(_g: Game) { this.look = this.gates = this.off = this.coughs = this.part = 0; this.coughIn = 12; this.near = this.far = -1; this.endedAt = -1; swings.fill(0); }

  step(m: Mixer, g: Game, e: number, model: number, mine: boolean, foot: number, x: number, z: number) {
    if (g.dungeon.area !== AreaId.Snow && !mine) return this.theirs(m, model, x, z);
    const wet = waterAt(g, x, z);
    if (!mine) { if (wet > 0.15 && model !== ModelId.Goose) { m.playAt(wadeSoft, x, z, 0.9); return true; } return this.theirs(m, model, x, z); }
    const pan = foot ? 0.05 : -0.05;
    if (wet > 0.15) { m.play(wade, 0.6 + wet * 0.4, 1, pan); return true; }
    if (iceAt(g.dungeon, x, z)) { m.play(ice, 1, 1, pan); return true; }
    // What she treads into: under her it is down already.
    const deep = snow.on ? snowBefore(e, Motion.vx[e]!, Motion.vz[e]!) : 255;
    if (deep > DEEP) m.play(deepFoot, 0.7 + deep * 0.0012, 1, pan); else m.play(trodden, 1, 1, pan);
    return true;
  }
  private theirs(m: Mixer, model: number, x: number, z: number) {
    if (model === ModelId.Coalman) m.playAt(coal, x, z); else if (model === ModelId.Perrin) m.playAt(his, x, z); else if (model === ModelId.Lamplighter) m.playAt(pole, x, z);
    else m.playAt(model === ModelId.Goose ? web : others, x, z);
    return true;
  }

  warned(m: Mixer, _who: number, _model: number, skill: number, _shape: number, x: number, z: number, lands: number) {
    if (skill < SkillId.NeighbourSweep || skill > SkillId.PerrinLast) return false;
    const now = m.ctx.currentTime;
    switch (skill) {
      case SkillId.NeighbourSweep: warn(m, sweep, x, z, lands, 0.8); break;
      case SkillId.NeighbourHold: m.playAt(arm, x, z, 0.8, 1, before(now, lands, 0.1)); break;
      case SkillId.LampLight: warn(m, light, x, z, lands, 1); break;
      case SkillId.LampPoke: warn(m, poke, x, z, lands, 0.6); break;
      case SkillId.CoalSack: warn(m, sackUp, x, z, lands, 1.1); break;
      case SkillId.CoalEmber: m.playAt(coals, x, z, 0.7, 1, before(now, lands, 0)); break;
      case SkillId.GeeseRun: warn(m, hiss, x, z, lands, 0.7); break;
      case SkillId.PerrinLetters: case SkillId.PerrinLast: warn(m, slide, x, z, lands, 1); break;
      case SkillId.PerrinKnock: m.playAt(knock, x, z, 1, 1, before(now, lands, 0.46), Group.Warn); break;
      case SkillId.PerrinDrift: warn(m, drift, x, z, lands, 1.2); break;
      case SkillId.PerrinStick: warn(m, stick, x, z, lands, 0.5); break;
      // One gate after another, going up, so that the one he reads out can be told by ear.
      default: warn(m, gateLit, x, z, lands, 0.02); m.playAt(gateLit, x, z, 1, GATES[this.gates++ % 6]!, 0, Group.Warn);
    }
    return true;
  }
  impact(m: Mixer, who: number, skill: number, x: number, z: number) {
    switch (skill) {
      case SkillId.NeighbourSweep: m.playAt(swept, x, z); break;
      case SkillId.NeighbourHold: m.playAt(arm, x, z); break;
      case SkillId.LampLight: m.playAt(set, x, z); break;
      case SkillId.LampPoke: m.playAt(poked, x, z); break;
      case SkillId.CoalSack: m.playAt(sackDown, x, z); m.playAt(coals, x, z, 1, 1, m.ctx.currentTime + 0.15); if (who >= 0 && (swings[who] = swings[who]! + 1) >= COALMAN.swings) { swings[who] = 0; m.playAt(beat, x, z, 1, 1, m.ctx.currentTime + 0.9); } break;
      case SkillId.CoalEmber: break;
      case SkillId.GeeseRun: m.playAt(through, x, z); break;
      case SkillId.PerrinLetters: case SkillId.PerrinGates: case SkillId.PerrinLast: m.playAt(goes, x, z); break;
      case SkillId.PerrinKnock: m.playAt(gate, x, z); break;
      case SkillId.PerrinDrift: m.playAt(swept, x, z, 0.8, 0.9); break;
      case SkillId.PerrinStick: m.playAt(stuck, x, z); break;
      default: return false;
    }
    return true;
  }

  event(m: Mixer, g: Game, i: number) {
    const ev = g.events, type = ev.type[i]!, c = ev.c[i]!, x = ev.x[i]!, z = ev.z[i]!;
    if (type === Ev.Knock) {
      const now = m.ctx.currentTime;
      if (c === 0) { m.playAt(knock, x, z, 1, 1, 0, Group.Warn); m.playAt(latch, x, z, 1, 1, now + 0.62, Group.Warn); if (ev.v[i]! > 0) m.playAt(hats, x, z, 1, 1, now + 1.1); m.playAt(brick, x, z, 1, 1, now + 1.25); m.duck(0.35, 3); }
      else m.playAt(shut, x, z);
      return true;
    }
    // The usual low bell is heard as well: this is only what the weather makes of it, and the bag.
    if (type === Ev.BossPhase) { this.gates = 0; this.part = c; if (c === 2) m.play(white, 1); else if (c === 3) m.play(empty, 1, 1, 0, 18000, m.ctx.currentTime + 0.4); }
    if (type === Ev.Death && c === ModelId.Coalman) swings[ev.a[i]!] = 0;
    // One of the three is finished, and the other two have nobody's arm.
    if (type === Ev.Death && c === ModelId.Neighbour) m.playAt(lost, x, z, 0.9, 1, m.ctx.currentTime + 0.75);
    return false;
  }
  gesture(m: Mixer, clip: number, x: number, z: number) {
    const now = m.ctx.currentTime;
    // He holds the next one to his lantern; he sits down with the last one and gets out the pencil; he has lost the lane, and coughs; he reads hers.
    if (clip === Clip.kneel) { m.playAt(reads, x, z); m.duck(0.6, 1.4); }
    else if (clip === Clip.sit) { m.playAt(pencil, x, z, 1, 1, now + 0.2); m.duck(0.5, 2.2); }
    else if (clip === Clip.circle) { m.playAt(cough, x, z, 1, 1, now + 0.5); this.coughIn = 14; }
    else if (clip === Clip.snuffout) { m.playAt(reads, x, z, 1, 0.92); m.duck(0.3, 2.4); }
    // At the last one it does not open.
    else if (clip === Clip.reach && this.part === 3) m.playAt(holds, x, z, 1, 1, now + 0.5);
  }

  frame(s: SoundStage, g: Game, dt: number) {
    const m = s.mixer, l = g.level;
    this.bedtime(m, g);
    if (l.boss > 0 && l.bossPhase > 0 && l.state === 'playing' && (this.coughIn -= dt) <= 0) {
      const e = g.world.deref(l.boss); this.coughs++; this.coughIn = 13 + (this.coughs * 7) % 9;
      if (e >= 0) m.playAt(cough, Transform.x[e]!, Transform.z[e]!);
    }
    if ((this.look -= dt) > 0) return;
    this.look = 0.15;
    // It snows harder in his second part, and not at all once he is in. A hall where the lamp has taken is that much nearer to the houses.
    let calm = roleOf(l.place) === 'hall' ? 0 : l.lampsLit / 3;
    for (let i = 0; i < l.lamps.length; i++) if (l.lamps[i]!.lit && l.lamps[i]!.place === l.place) calm = 1;
    const over = l.state === 'ended' || l.state === 'naming', near = over ? 0 : l.bossPhase === 2 ? 2.2 : l.bossPhase === 3 ? 0.6 : 1 - calm * 0.25, far = over ? 0.4 : l.bossPhase === 2 ? 2 : 1 - calm * 0.45;
    if (near !== this.near || far !== this.far) { this.near = near; this.far = far; s.bed(near, far); }
    s.music.lamps = l.lampsLit;
  }
  /** The lamp is down. All along the lane somebody takes their boots off, each a little further away. */
  private bedtime(m: Mixer, g: Game) {
    if (g.level.state !== 'ended' || g.run.over) { this.endedAt = -1; this.off = 0; return; }
    if (this.endedAt < 0) { this.endedAt = m.ctx.currentTime; if (g.level.seconds <= 0) this.off = BOOTS.many; }
    if (this.off >= BOOTS.many || m.ctx.currentTime - this.endedAt < BOOTS.from + this.off * BOOTS.every) return;
    const n = this.off++; m.play(boots, 1 - n * 0.13, 1 - (n % 3) * 0.06, n % 2 ? 0.15 + n * 0.1 : -0.15 - n * 0.1, 5200 - n * 700);
  }
}
export const snowKit = new Snow();
