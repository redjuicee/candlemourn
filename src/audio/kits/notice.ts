/**
 * The Night of the Notice, heard. The abbey's song is played by six, and it is whole: nine notes to a line. One voice comes in with each of the six and leaves
 * with whoever forgets; when whoever has the tune is gone the next one takes it, and at last there are only knocks where the notes were. The abbey's bells
 * ring over it until they are asked to stop. In the Keeping there is nothing but the candle and a lantern; then eight notes down eight steps, and the ninth indoors.
 */
import { Ev } from '../../core/events.ts';
import { FIVE, Room } from '../../game/data/notice.ts';
import type { Game } from '../../game/game.ts';
import { ClassId } from '../../game/ids.ts';
import { Is, notice, NoticeNews as News, OsmerDoes, Stage } from '../../game/notice/state.ts';
import { soundId as id, type Mixer } from '../mixer.ts';
import { SONG } from '../music.ts';
import { BELL_AT, DEEP_AT, HUM_AT, PLUCK_AT, TOWER_AT } from './notice.sounds.ts';

const pluck = id('songPluck'), bell = id('songBell'), spade = id('songSpade'), hum = id('songHum'), staff = id('songStaff'), deep = id('songDeep'), tower = id('towerBell');
const taken = id('rowTaken'), melts = id('rowMelts'), nameOut = id('nameOut'), sits = id('sitsByWall'), over = id('comesOver'), heldOut = id('heldOut'), off = id('offTheWall'), beats = id('candleBeats'), lantern = id('lanternTurns'), gone = id('allGone'), step = id('stepDown'), kettle = id('kettleOn');
/** By ClassId: the voice, the pitch it is made at (0: it has none), how loud, and from which side. */
const VOICE = [pluck, bell, spade, hum, staff, deep], AT = [PLUCK_AT, BELL_AT, 0, HUM_AT, 0, DEEP_AT], LOUD = [0.9, 0.55, 0.5, 0.75, 0.62, 0.85], SIDE = [0, 0.4, -0.45, 0.2, -0.25, -0.1];
/** Who has the tune, for as long as they are there. */
export const TUNE = [ClassId.Mourner, ClassId.Teller, ClassId.Eater, ClassId.Ringer, ClassId.Bidder, ClassId.Sexton] as const;
/** Seconds of an eighth. A line is eighteen: long and short four times, and the ninth for six. */
export const EIGHTH = 0.33, LINE = 18;
/** Which note of the line begins on each eighth, -1 none. */
const NOTE = [0, -1, 1, 2, -1, 3, 4, -1, 5, 6, -1, 7, 8, -1, -1, -1, -1, -1] as const;
/** By line, then three bars: the root under it, and what the hum and the bell have over that. */
const ROOT = [[50, 45, 50], [50, 46, 48], [53, 43, 45], [46, 45, 50]] as const, INNER = [[65, 64, 65], [65, 65, 64], [65, 62, 61], [65, 64, 66]] as const, HIGH = [[74, 69, 74], [74, 70, 72], [77, 74, 73], [74, 73, 74]] as const;
/** Down the scale, and then two of them change places, and so on. */
const ROUNDS = [74, 72, 70, 69, 67, 65, 64, 62] as const;
const s = { next: 0, n: 0, tower: 0, soft: new Float32Array(6), all: 0, beat: 0, lamp: 0, was: false, kettle: 0 };
const p2 = (n: number, at: number) => (at ? Math.pow(2, (n - at) / 12) : 1);

/** Whether that one of the six still plays. */
function plays(cls: number): boolean {
  if (notice.stage >= Stage.Keeping || notice.room >= Room.Keeping) return false;
  if (cls === notice.cls) return true;
  const { five } = notice; for (let i = 0; i < FIVE; i++) if (five.cls[i] === cls) return five.is[i] === Is.Beside;
  return false;
}
/** One eighth of it. */
function write(m: Mixer, t: number) {
  const at = s.n % LINE, line = Math.floor(s.n / LINE) % SONG.length, bar = Math.floor(at / 6), in6 = at % 6, note = NOTE[at]!, root = ROOT[line]![bar]!; let tune = -1;
  for (let k = 0; k < TUNE.length; k++) if (s.soft[TUNE[k]!]! > 0.5) { tune = TUNE[k]!; break; }
  for (let c = 0; c < 6; c++) {
    const g = s.soft[c]! * s.all * LOUD[c]!; if (g < 0.02) continue;
    if (c === tune) { if (note >= 0) { let n = SONG[line]![note]!; if (c === ClassId.Eater) n -= 12; else if (c === ClassId.Ringer) n += 12; m.strain(VOICE[c]!, t, g * (note === 8 ? 1.05 : note % 2 ? 0.82 : 1), p2(n, AT[c]!), SIDE[c]!); } continue; }
    switch (c) {
      case ClassId.Teller: if (in6 === 0) m.strain(hum, t, g * 0.62, p2(INNER[line]![bar]!, HUM_AT), SIDE[c]!); break;
      case ClassId.Eater: if (in6 === 0) m.strain(deep, t, g * 0.8, p2(root, DEEP_AT), SIDE[c]!); break;
      case ClassId.Ringer: if (in6 === 0 && bar !== 1) m.strain(bell, t, g * 0.8, p2(HIGH[line]![bar]!, BELL_AT), SIDE[c]!); break;
      case ClassId.Sexton: if (in6 === 3 || (at === 14 && line % 2 === 1)) m.strain(spade, t, g * 0.8, 1, SIDE[c]!); break;
      case ClassId.Bidder: if (in6 === 0 || in6 === 5) m.strain(staff, t, g * (in6 ? 0.45 : 0.85), 1, SIDE[c]!); break;
      default: break;
    }
  }
  // The tower keeps the same time, and has not been told anything.
  if (!notice.hushed && notice.room <= Room.Hall && notice.stage < Stage.Keeping) { if (s.n % 2 === 0) { const k = s.tower % 8, row = Math.floor(s.tower / 8) % 8, i = row % 2 === 1 && k > 0 && k < 7 ? (k % 2 ? k + 1 : k - 1) : k; m.strain(tower, t, (notice.room === 0 ? 0.42 : 0.3) * (i === 7 ? 1.15 : 1), p2(ROUNDS[i]!, TOWER_AT), 0.3 - 0.08 * i, 1); s.tower++; } }
}
/** Every frame of that night. */
export function noticeRoom(m: Mixer, g: Game, dt: number) {
  if (!notice.on) { if (s.was) { s.was = false; s.soft.fill(0); s.all = 0; } return; }
  const now = m.ctx.currentTime; if (!s.was) { s.was = true; s.next = now + 0.6; s.n = s.tower = 0; s.soft.fill(0); s.all = 0; s.beat = 1; s.lamp = 0.5; s.kettle = 0; }
  for (let c = 0; c < 6; c++) s.soft[c] = s.soft[c]! + ((plays(c) ? 1 : 0) - s.soft[c]!) * Math.min(1, dt * 1.3);
  const sings = !g.ps.dead && notice.stage < Stage.Keeping && notice.room < Room.Keeping; s.all += ((sings ? (notice.stage === Stage.Asks ? 0.55 : 1) : 0) - s.all) * Math.min(1, dt * (sings ? 0.8 : 1.6));
  if (s.next < now - 1) s.next = now + 0.05; let guard = 0; while (s.next < now + 0.25 && guard++ < 6) { write(m, s.next); s.next += EIGHTH; s.n++; }
  if (notice.stage === Stage.Keeping && !g.ps.dead) {
    // A little quicker and a little nearer as the beat comes on, and slower where her own light is good.
    const left = Math.max(0, notice.until > g.time ? notice.until - g.time : notice.next - g.time), near = Math.max(0, 1 - left / 7);
    if ((s.beat -= dt * Math.max(0.5, notice.pace)) <= 0) { s.beat = 1.25 - 0.4 * near; m.play(beats, 0.6 + 0.4 * near, 1, 0, 3000); }
  }
  if (notice.stage >= Stage.Keeping && notice.stage < Stage.Out && (s.lamp -= dt) <= 0) { s.lamp = 1.7 + (g.tick % 13) * 0.09; m.play(lantern, notice.stage >= Stage.Dark ? 1 : 0.6); }
}
/** Ev.Notice. False: it is not one of these. */
export function noticeHeard(m: Mixer, g: Game, i: number): boolean {
  const e = g.events; if (e.type[i] !== Ev.Notice) return false; const c = e.c[i]!, b = e.b[i]!, x = e.x[i]!, z = e.z[i]!;
  switch (c) {
    case News.Osmer: if (b === OsmerDoes.Takes) m.playAt(taken, x, z); else if (b === OsmerDoes.Melts) m.playAt(melts, x, z); break;
    case News.Bells: m.duck(0.25, 2.2); break;
    case News.Name: m.playAt(nameOut, x, z); break;
    case News.Asks: m.duck(0.5, 2.5); break;
    case News.Forgets: m.playAt(sits, x, z); break;
    case News.Gift: m.play(over, 1); m.duck(0.5, 2.2); break;
    case News.Offer: m.play(heldOut, 1); break;
    // A little lower each time.
    case News.Beat: m.play(off, 1, Math.max(0.7, 1 - 0.018 * notice.lost)); break;
    case News.Last: m.play(gone, 1); break;
    case News.Step: { m.play(step, 1); const n = Math.min(7, Math.max(0, b)); m.strain(pluck, m.ctx.currentTime + 0.05, 0.6, p2(SONG[0]![n]!, PLUCK_AT), 0, 1); break; }
    case News.Out: m.play(kettle, 1); m.strain(pluck, m.ctx.currentTime + 1.2, 0.7, p2(SONG[0]![8]!, PLUCK_AT), 0, 0.5); m.strain(deep, m.ctx.currentTime + 1.2, 0.5, 1, 0, 0.5); break;
    default: break;
  }
  return true;
}
