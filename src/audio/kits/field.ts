/** The Long Field, heard: straw, dry earth and standing corn underfoot, those who are met there, and a good deal of evening. */
import { Ev } from '../../core/events.ts';
import { Model, Transform } from '../../game/components.ts';
import { cornAt } from '../../game/corn.ts';
import type { Game } from '../../game/game.ts';
import { Clip, MODEL_FILES, ModelId, SkillId } from '../../game/ids.ts';
import type { SoundStage } from '../index.ts';
import { Group, soundId as id, type Mixer } from '../mixer.ts';
import { before, Ground, groundOf, underfoot, warn, type PlaceSounds } from './place.ts';

const stubble = id('footStubble'), earth = id('footEarth'), corn = id('footCorn'), straw = id('footStrawSoft'), board = id('footWood'), mowerFoot = id('footMower'), harveyFoot = id('footHarvey'), shift = id('crowShift'), inCorn = id('inCorn');
const snatch = id('snatch'), clod = id('clod'), clodLands = id('clodLands'), crow = id('crowStrike'), crowHit = id('crowHit'), birds = id('birds');
const one = id('scytheOne'), two = id('scytheTwo'), wide = id('scytheWide'), down = id('cornDown'), overhead = id('overhead'), stuck = id('stuck');
const stone = id('whetstone'), dusk = id('dusk'), whistle = id('whistle'), lastRow = id('lastRow'), runsOff = id('runsOff'), things = id('bundleFall');
const none = () => new Int16Array(MODEL_FILES.length).fill(-1);

/** Skills and events of the Field by name, so that this file does not mind in which order its dead arrive: what is not there yet is simply never heard. */
const skill = (name: string) => (SkillId as Readonly<Record<string, number>>)[name] ?? -9, news = (name: string) => (Ev as Readonly<Record<string, number>>)[name] ?? -9;
const Snatch = skill('GleanerSnatch'), Clod = skill('GleanerClod'), Strike = skill('CrowmanStrike'), Birds = skill('CrowmanBirds'), One = skill('MowerOne'), Two = skill('MowerTwo'), Three = skill('MowerThree');
const Walks = skill('HarveyWalk'), Row = skill('HarveyRow'), Cut = skill('HarveyCut'), Back = skill('HarveyBack'), FromCorn = skill('HarveyCorn'), Wide = skill('HarveyThree'), Over = skill('HarveyOver'), Swathe = skill('HarveySwathe');
const BirdsUp = news('Birds'), Gleaned = news('Gleaned');
class Field implements PlaceSounds {
  readonly hit = none(); readonly fall = none(); readonly notice = none();
  private ground = new Uint8Array(0); private look = 0; private felled = 0; private grown = 0; private rowDown = false; private crickets = 1;
  constructor() {
    const { Gleaner, Crowman, Mower, Harvey } = ModelId;
    this.hit[Gleaner] = id('hitStraw'); this.hit[Crowman] = id('hitStraw'); this.hit[Mower] = this.hit[Harvey] = id('hitMower');
    this.fall[Gleaner] = id('fallStraw'); this.fall[Crowman] = id('fallCrow'); this.fall[Mower] = id('fallMower');
    this.notice[Gleaner] = id('noticeGlean'); this.notice[Crowman] = id('noticeCrow'); this.notice[Mower] = id('noticeMower');
  }
  begin(g: Game) { this.ground = groundOf(g); this.look = 0; this.felled = g.level.felled; this.grown = 0; this.rowDown = false; this.crickets = 1; this.lane = -9; this.other = false; }

  step(m: Mixer, g: Game, _e: number, model: number, mine: boolean, foot: number, x: number, z: number) {
    const high = cornAt(g, x, z) > 0.4;
    if (mine) {
      const k = underfoot(g, this.ground, x, z); if (k === Ground.None && !high) return false;
      m.play(high ? corn : k === Ground.Board ? board : k === Ground.Earth ? earth : stubble, 1, 1, foot ? 0.05 : -0.05);
      return true;
    }
    // He is not seen in there. He is heard.
    if (model === ModelId.Harvey) { if (high) m.playAt(inCorn, x, z, 1, 0.9, 0, Group.Warn); else m.playAt(harveyFoot, x, z); }
    else if (model === ModelId.Mower) m.playAt(mowerFoot, x, z); else if (model === ModelId.Crowman) m.playAt(shift, x, z);
    else if (high) m.playAt(inCorn, x, z, 0.35, 1.25); else m.playAt(straw, x, z, 0.9);
    return true;
  }

  /** Harvey cuts a lane a piece at a time, and every piece is announced: the lane is one stroke. And he swings one way, then the other. */
  private lane = -9; private other = false;
  private stroke(m: Mixer, x: number, z: number, lands: number, gain: number) { this.other = !this.other; warn(m, this.other ? one : two, x, z, lands, 0.6, gain); }

  warned(m: Mixer, _who: number, model: number, k: number, _shape: number, x: number, z: number, lands: number, size: number) {
    if (model < ModelId.Gleaner || model > ModelId.Harvey) return false;
    const now = m.ctx.currentTime;
    if (k === Snatch) m.playAt(snatch, x, z, 1, 1, before(now, lands, 0.2)); else if (k === Clod) m.playAt(clod, x, z, 1, 1, now + 0.22);
    else if (k === Strike) warn(m, crow, x, z, lands, 0.5); else if (k === Birds) warn(m, birds, x, z, lands, 0.8);
    else if (k === One) warn(m, one, x, z, lands, 0.6); else if (k === Two) warn(m, two, x, z, lands, 0.6); else if (k === Three) warn(m, wide, x, z, lands, 1);
    else if (k === Walks) { if (now - this.lane < 0.6) return true; this.lane = now; m.playAt(inCorn, x, z, 1, 0.85, now + 0.2, Group.Warn); }
    else if (k === Row || k === FromCorn) { if (now - this.lane < 0.6) return true; this.lane = now; if (k === Row) this.stroke(m, x, z, lands, 1); else warn(m, wide, x, z, lands, 1); }
    else if (k === Cut) warn(m, one, x, z, lands, 0.6); else if (k === Back) warn(m, two, x, z, lands, 0.6);
    // Three wide ones, evenly, and the last is the long one.
    else if (k === Wide) { if (size > 5) warn(m, wide, x, z, lands, 1); else this.stroke(m, x, z, lands, 1.1); }
    else if (k === Over) warn(m, overhead, x, z, lands, 0.9); else if (k === Swathe) this.stroke(m, x, z, lands, 0.9);
    return true;
  }
  impact(m: Mixer, _who: number, k: number, x: number, z: number) {
    if (k === Clod) m.playAt(clodLands, x, z); else if (k === Strike) m.playAt(crowHit, x, z);
    // After the third the point is in the ground: that is the moment to go to him, so it is told.
    else if (k === Three) { m.duck(0.6, 0.3); m.playAt(stuck, x, z, 0.55, 1.15, m.ctx.currentTime + 0.6); }
    else if (k === Walks) m.playAt(down, x, z, 0.55, 0.9); else if (k === Row || k === FromCorn) m.playAt(down, x, z, k === Row ? 0.7 : 1, 1.1); else if (k === Over) { m.playAt(stuck, x, z); m.duck(0.5, 0.6); }
    else return k === Snatch || k === Birds || k === One || k === Two || k === Cut || k === Back || k === Wide || k === Swathe;
    return true;
  }

  event(m: Mixer, g: Game, i: number) {
    const ev = g.events, type = ev.type[i]!, c = ev.c[i]!, x = ev.x[i]!, z = ev.z[i]!;
    if (type === BirdsUp) { if (c === 1) m.play(birds, 0.5, 1.15); return true; }
    if (type === Gleaned) { if (c === 0) m.playAt(runsOff, x, z); else m.playAt(things, x, z, c === 1 ? 1 : 0.5); return true; }
    if (type === Ev.Splash) { m.playAt(inCorn, x, z, 0.9, 1.15); return true; }
    if (type === Ev.BossPhase && c === 2) m.play(dusk, 1, 1, 0, 18000, m.ctx.currentTime + 0.6); else if (type === Ev.BossSpawn && Model.id[ev.a[i]!] === ModelId.Harvey) m.playAt(stone, x, z);
    return false;
  }
  gesture(m: Mixer, clip: number, x: number, z: number) { if (clip === Clip.summon) { m.playAt(whistle, x, z, 1, 1, m.ctx.currentTime + 0.7); m.duck(0.4, 1.2); } }

  frame(s: SoundStage, g: Game, dt: number) {
    if ((this.look -= dt) > 0) return;
    this.look = 0.15;
    const l = g.level, m = s.mixer, fresh = l.felled - this.felled; this.felled = l.felled;
    if (fresh >= 3 && g.player >= 0) m.playAt(down, Transform.x[g.player]!, Transform.z[g.player]!, Math.min(1, 0.45 + fresh / 24));
    if (l.rowDown && !this.rowDown) { this.rowDown = true; m.play(lastRow, 1); }
    // While he is in the corn it is all round. The crickets stop for the last of it.
    const grown = l.place === 'topfield' ? l.cornTo : 0, crickets = l.bossPhase === 0 ? 1 : l.bossPhase === 1 ? 0.7 : l.bossPhase === 2 ? 0.35 : 0;
    if (grown !== this.grown || crickets !== this.crickets) { this.grown = grown; this.crickets = crickets; s.bed((1 + grown * 1.8) * (l.bossPhase >= 3 ? 0.5 : 1), crickets); }
  }
}
export const field: PlaceSounds = new Field();
