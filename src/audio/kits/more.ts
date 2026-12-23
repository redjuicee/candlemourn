/**
 * How the ten things sound that the five who keep a light do for somebody who comes often (data/more.ts). Each has a sound of its own, put together out of what its place has baked already, so that
 * after a while one knows with one's eyes shut which it is. Whatever isn't here sounds like the older blow of the same hand (`likeOf`), as audio/index.ts asks.
 */
import type { Game } from '../../game/game.ts';
import { ARC_DEPTH, SkillId, TelegraphShape } from '../../game/ids.ts';
import { MORE, MORE_IDS } from '../../game/data/more.ts';
import { moreMind } from '../../game/enemies/more.ts';
import { Group, soundId as id, type Mixer } from '../mixer.ts';
import { before, warn } from './place.ts';

const bubble = id('bubble'), lob = id('lob'), rise = id('osmerRise'), relit = id('relit');
const hull = id('wheelTurn'), paddleCome = id('paddleCome'), paddleDown = id('paddleDown'), wave = id('waveCome'), row = id('waveRow'), arms = id('armsOpen'), letGo = id('letGo'), keyDown = id('keyDown');
const scythe = id('scytheOne'), wide = id('scytheWide'), down = id('cornDown'), hare = id('runsOff'), over = id('overhead'), flailed = id('stuck');
const tap = id('pointerDown'), clap = id('clap'), point = id('pointer'), hush = id('stopSlate'), stand = id('threeStand'), lines = id('lineLands');
const swing = id('gateSwing'), lit = id('gateLit'), slide = id('letterSlide'), goes = id('letterGoes'), tread = id('footTrodden');

/** Which of it this is: how many signs so far, and how many groups of signs (those of one moment are one). */
const heard = { signs: 0, group: 0, at: -9 };

/** Whether this piece of it is the boat, which goes down the river, and not its wash, which goes across. */
const ofBoat = (g: Game, i: number) => g.events.dx[i]! * moreMind.ux + g.events.dz[i]! * moreMind.uz > 0.7;

/** Ev.More: one begins. */
export function moreBegins(m: Mixer, kind: number, x: number, z: number) {
  heard.signs = 0; heard.group = 0; heard.at = -9;
  const which = MORE_IDS[kind];
  // He tips the pot. A boat is a good deal of wood. A gate is let go of.
  if (which === 'trail') m.playAt(bubble, x, z, 2.4, 0.7); else if (which === 'boat') { m.playAt(hull, x, z, 2, 0.62); m.playAt(hull, x, z, 1.4, 0.9, m.ctx.currentTime + 0.7); } else if (which === 'across') m.playAt(swing, x, z, 1.1, 0.85);
}

/** Ev.Telegraph of one of theirs, `i` in the ring of events. False: as the older blow. */
export function moreWarned(m: Mixer, g: Game, i: number): boolean {
  const ev = g.events, skill = ev.b[i]!, shape = ev.c[i]!, x = ev.x[i]!, z = ev.z[i]!, size = ev.v[i]!, lands = ev.w[i]!;
  if (skill < SkillId.OsmerTrail || skill > SkillId.PerrinTracks) return false;
  const now = m.ctx.currentTime, first = now - heard.at > 0.25; heard.at = now; if (first) heard.group++;
  const n = heard.signs++;
  switch (skill) {
    // Ladle after ladle, a little higher every time: one hears that it goes on, and that it ends.
    case SkillId.OsmerTrail: m.playAt(lob, x, z, 1, 0.82 + n * 0.05); return true;
    // The lamp that is left out says so, from where it stands.
    case SkillId.OsmerLamps: if (first) { m.playAt(relit, moreMind.safeX, moreMind.safeZ, 1.2, heard.group > 1 ? 1.12 : 1, 0, Group.Warn); warn(m, rise, x, z, lands, 1.25, 0.9); } return true;
    case SkillId.HesterBoat:
      if (ofBoat(g, i)) { if (n % 2 === 0) m.playAt(paddleCome, x, z, 1, 0.72, before(now, lands, 1.35), Group.Warn); if (first) m.heed(2.4); } else if (first) m.playAt(wave, moreMind.cx, moreMind.cz, 0.8, 1.25, before(now, lands, 1.1), Group.Warn);
      return true;
    // The water comes in; then the arms.
    case SkillId.HesterClose: if (shape === TelegraphShape.Circle) warn(m, arms, x, z, lands, 0.5, 1.2); else if (first) { m.playAt(wave, moreMind.safeX, moreMind.safeZ, 0.9, 1, before(now, lands, 1.35), Group.Warn); m.heed(lands); } return true;
    // The same stroke all the way round, quicker of step and higher the further in: round it, and round it.
    case SkillId.HarveyRound: if (shape === TelegraphShape.Circle) warn(m, wide, x, z, lands, 1, 1); else { const inwards = (MORE.round.out - size) / ARC_DEPTH, a = size - ARC_DEPTH / 2; m.playAt(scythe, x + ev.dx[i]! * a, z + ev.dz[i]! * a, 0.75, 0.9 + inwards * 0.13, before(now, lands, 0.65), Group.Warn); if (n === 0) m.heed(lands); } return true;
    // Left, and right: two sides, and two notes.
    case SkillId.HarveyFlail: m.playAt(over, x + ev.dx[i]! * 5, z + ev.dz[i]! * 5, 1, n % 2 ? 0.86 : 1.06, before(now, lands, 0.9), Group.Warn); m.heed(lands); return true;
    // She counts with the end of the pointer, up the scale. And who is that at the back?
    case SkillId.AllbrightNine: if (shape === TelegraphShape.Circle) { m.playAt(clap, x, z, 0.9, 1.1, 0, Group.Warn); warn(m, point, x, z, lands, 0.6); } else m.playAt(tap, x, z, 0.8, 0.8 + n * 0.06, 0, Group.Warn); return true;
    // Go is a pointer. Stand still is what small feet do when somebody looks round.
    case SkillId.AllbrightStatues: if (shape === TelegraphShape.Ring) { m.playAt(hush, x, z, 1.8, 0.75, 0, Group.Warn); m.playAt(stand, x, z, 1, 1, now + 0.12, Group.Warn); m.heed(lands); } else warn(m, point, x, z, lands, 0.6); return true;
    case SkillId.PerrinAcross: if (first) { m.playAt(lit, moreMind.cx, moreMind.cz, 1, heard.group % 2 ? 1 : 0.8, 0, Group.Warn); warn(m, slide, moreMind.cx, moreMind.cz, lands, 1); } return true;
    // Somebody comes along behind her, where she went. Each foot falls as its letter does.
    default: if (size > MORE.tracks.half * 2 + 0.1) { m.playAt(swing, x, z, 0.8, 1.2); warn(m, slide, x, z, lands, 1); } else { m.playAt(tread, x, z, 1.7, 0.8 + (n % MORE.tracks.most) * 0.035, now + lands, Group.Warn); if (first) m.heed(lands); } return true;
  }
}

/** Ev.Impact of one of theirs. False: as the older blow. */
export function moreLands(m: Mixer, g: Game, i: number): boolean {
  const ev = g.events, skill = ev.c[i]!, shape = ev.b[i]!, x = ev.x[i]!, z = ev.z[i]!, now = m.ctx.currentTime;
  if (skill < SkillId.OsmerTrail || skill > SkillId.PerrinTracks) return false;
  switch (skill) {
    case SkillId.HesterBoat: if (ofBoat(g, i)) { m.playAt(paddleDown, x, z, 0.8, 0.8); m.duck(0.6, 0.3); } else m.playAt(row, x, z, 0.75, 1.1); return true;
    case SkillId.HesterClose: if (shape === TelegraphShape.Circle) { m.playAt(keyDown, x, z, 0.8, 1.1); m.playAt(letGo, x, z, 1.5, 0.8); m.duck(0.5, 0.4); } else m.playAt(row, x, z, 1, 0.9); return true;
    // There is always a hare in the last of it.
    case SkillId.HarveyRound: m.playAt(down, x, z, 0.6, 1.1); if (shape === TelegraphShape.Circle) { m.playAt(hare, x, z, 1.4, 1.15, now + 0.15); m.duck(0.5, 0.5); } return true;
    case SkillId.HarveyFlail: m.playAt(flailed, x + ev.dx[i]! * 4, z + ev.dz[i]! * 4, 0.7, 1.35); m.playAt(down, x + ev.dx[i]! * 5, z + ev.dz[i]! * 5, 0.8, 0.9); m.duck(0.6, 0.3); return true;
    case SkillId.AllbrightNine: m.playAt(shape === TelegraphShape.Circle ? tap : lines, x, z, shape === TelegraphShape.Circle ? 1 : 0.65, 1); return true;
    case SkillId.AllbrightStatues: m.playAt(shape === TelegraphShape.Ring ? lines : tap, x, z, 1, shape === TelegraphShape.Ring ? 0.8 : 1); return true;
    case SkillId.PerrinTracks: m.playAt(goes, x, z, 0.8, 1.1); return true;
    case SkillId.PerrinAcross: m.playAt(goes, moreMind.cx, moreMind.cz, 1.1, 0.95); return true;
    default: return false;
  }
}
