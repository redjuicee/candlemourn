/** The Long Field, heard: straw, dry earth and standing corn underfoot, those who are met there, and a good deal of evening. */
import { Ev } from '../../core/events.ts';
import { Anim, Model, Transform } from '../../game/components.ts';
import { cornAt } from '../../game/corn.ts';
import type { Game } from '../../game/game.ts';
import { Clip, MODEL_FILES, ModelId, TelegraphShape } from '../../game/ids.ts';
import type { SoundStage } from '../index.ts';
import { Group, soundId as id, type Mixer } from '../mixer.ts';
import { before, Ground, groundOf, underfoot, warn, type PlaceSounds } from './place.ts';

const stubble = id('footStubble'), earth = id('footEarth'), corn = id('footCorn'), straw = id('footStrawSoft'), board = id('footWood'), mowerFoot = id('footMower'), harveyFoot = id('footHarvey'), shift = id('crowShift'), inCorn = id('inCorn');
const snatch = id('snatch'), clod = id('clod'), clodLands = id('clodLands'), crow = id('crowStrike'), crowHit = id('crowHit'), birds = id('birds');
const one = id('scytheOne'), two = id('scytheTwo'), wide = id('scytheWide'), down = id('cornDown'), overhead = id('overhead'), stuck = id('stuck');
const stone = id('whetstone'), dusk = id('dusk'), whistle = id('whistle'), lastRow = id('lastRow');
const none = () => new Int16Array(MODEL_FILES.length).fill(-1);

/**
 * The blows here are told apart by who strikes them and by the clip they strike them with, not by SkillId: one, two and the wide third have a clip each,
 * and so has everything Harvey does. A new blow of theirs that uses one of these clips is heard as what it looks like.
 */
class Field implements PlaceSounds {
  readonly hit = none(); readonly fall = none(); readonly notice = none();
  private ground = new Uint8Array(0); private look = 0; private felled = 0; private grown = 0; private rowDown = false; private crickets = 1;
  constructor() {
    const { Gleaner, Crowman, Mower, Harvey } = ModelId;
    this.hit[Gleaner] = id('hitStraw'); this.hit[Crowman] = id('hitStraw'); this.hit[Mower] = this.hit[Harvey] = id('hitMower');
    this.fall[Gleaner] = id('fallStraw'); this.fall[Crowman] = id('fallCrow'); this.fall[Mower] = id('fallMower');
    this.notice[Gleaner] = id('noticeGlean'); this.notice[Crowman] = id('noticeCrow'); this.notice[Mower] = id('noticeMower');
  }
  begin(g: Game) { this.ground = groundOf(g); this.look = 0; this.felled = g.level.felled; this.grown = 0; this.rowDown = false; this.crickets = 1; }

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

  warned(m: Mixer, who: number, model: number, _skill: number, shape: number, x: number, z: number, lands: number) {
    const now = m.ctx.currentTime, clip = who >= 0 ? Anim.clip[who]! : -1;
    switch (model) {
      case ModelId.Gleaner: if (clip === Clip.attack2) m.playAt(clod, x, z, 1, 1, now); else m.playAt(snatch, x, z, 1, 1, before(now, lands, 0.2)); return true;
      case ModelId.Crowman: if (clip === Clip.attack2 || shape === TelegraphShape.Circle) warn(m, birds, x, z, lands, 0.8); else warn(m, crow, x, z, lands, 0.5); return true;
      case ModelId.Mower:
        if (clip === Clip.reach) warn(m, wide, x, z, lands, 1); else warn(m, clip === Clip.attack2 ? two : one, x, z, lands, 0.6);
        return true;
      case ModelId.Harvey:
        if (clip === Clip.reach) warn(m, overhead, x, z, lands, 0.9);
        else if (clip === Clip.attack || clip === Clip.attack2) warn(m, clip === Clip.attack2 ? two : one, x, z, lands, 0.6, 1.1);
        else warn(m, wide, x, z, lands, 1);
        return true;
      default: return false;
    }
  }
  impact(m: Mixer, who: number, _skill: number, x: number, z: number) {
    if (who < 0) return false;
    const clip = Anim.clip[who]!;
    switch (Model.id[who]!) {
      case ModelId.Gleaner: if (clip === Clip.attack2) m.playAt(clodLands, x, z); return true;
      case ModelId.Crowman: if (clip !== Clip.attack2) m.playAt(crowHit, x, z); return true;
      case ModelId.Mower: if (clip === Clip.reach) m.duck(0.6, 0.3); return true;
      case ModelId.Harvey: if (clip === Clip.reach || clip === Clip.stuck) { m.playAt(stuck, x, z); m.duck(0.5, 0.6); } return true;
      default: return false;
    }
  }

  event(m: Mixer, g: Game, i: number) {
    const ev = g.events, c = ev.c[i]!, x = ev.x[i]!, z = ev.z[i]!;
    if (ev.type[i] === Ev.BossPhase && c === 2) m.play(dusk, 1, 1, 0, 18000, m.ctx.currentTime + 0.6); else if (ev.type[i] === Ev.BossSpawn) m.playAt(stone, x, z);
    return false;
  }
  gesture(m: Mixer, clip: number, x: number, z: number) { if (clip === Clip.summon) { m.playAt(whistle, x, z); m.duck(0.4, 1.2); } }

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
