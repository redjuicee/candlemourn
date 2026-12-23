/**
 * How a person plays each class: which places on the bar they would press, and when. What a place costs, how long it rests, how far the
 * left button reaches and how far the step goes are read from the game's own kit (`kitFor`), so they follow whatever is changed there.
 * Everything else (walking, dodging, healing, looting, the house) is the same for everybody and lives in player.ts.
 * The habits of the four younger classes come from those who built them.
 */
import { Transform } from '../../src/game/components.ts';
import { GREAT, HORSE, LIFT } from '../../src/game/data/bidder.ts';
import { CRUMBS, CRUST, LOAF, SECOND, SINS, SWALLOWED, TABLE } from '../../src/game/data/eater.ts';
import { PEAL, SALLY } from '../../src/game/data/ringer.ts';
import { ROPE_UP } from '../../src/game/data/ways_ringer.ts';
import { SENT, WAIST } from '../../src/game/data/ways_sexton.ts';
import { inEarth } from '../../src/game/player/kits/sexton_ways.ts';
import { FILL, GRAVE, SPADEFUL } from '../../src/game/data/sexton.ts';
import { CENSER, DAWNFALL, SNUFF } from '../../src/game/data/skills.ts';
import { COURT, CRAPE, PACKED, QUEEN, SMOKE, TIED } from '../../src/game/data/teller.ts';
import { Button, type Game } from '../../src/game/game.ts';
import { Bar, CLASS_KEYS } from '../../src/game/ids.ts';
import { litter } from '../../src/game/player/kits/bidder2.ts';
import { company, greats, mayKeep } from '../../src/game/player/kits/guests.ts';
import { kitFor } from '../../src/game/player/kits/index.ts';
import { owesFor } from '../../src/game/player/kits/eater.ts';
import { humsOn } from '../../src/game/player/kits/ringer.ts';
import { placeKept, wickOut } from '../../src/game/player/kits/mourner_ways.ts';
import { smoked } from '../../src/game/player/kits/teller.ts';
import { pack } from '../../src/game/player/kits/teller2.ts';
import { sins } from '../../src/game/player/sins.ts';
import { fighters } from '../../src/game/spatial.ts';

/** The button for each place on the bar. */
export const BUTTON_AT = [Button.Move, Button.Second, Button.Q, Button.W, Button.E, Button.R, Button.Step, Button.Drink] as const;

/** The fight as it looks at the moment of choosing. Metres, shares and Flame. */
export interface Moment {
  /** The one she fights: how far, how wide, all of its health, whether it has under a quarter left, whether it is Osmer. */
  d: number; radius: number; most: number; low: boolean; boss: boolean;
  /** How many of the dead are within `near` and `wide` of her, and how many stand in the line to the target, up to `shot` metres. */
  near: number; wide: number; lined(): number;
  /** Her own health, and whether something is about to land on her. */
  hp: number; danger: boolean;
  /** Flame, Flame above what this person keeps back, what the skill costs, and whether she is saving for the great one. */
  flame: number; spare: number; cost: number; save: boolean;
  /** The game and the target itself (-1: nobody), for what only one class looks at. */
  g: Game; foe: number;
}
export interface Use {
  /** Place on the bar. */
  at: number;
  when(m: Moment): boolean;
  /** Where it is aimed: at the target, or at the middle of the crowd (Osmer is always aimed at). */
  aim?: 'crowd';
  /** Held down for at most this long, as long as this is true. */
  hold?: { longest: number; on(m: Moment): boolean };
  /** Used even while she saves for R. */
  always?: true;
  /** Also thought of when nobody is about. */
  calm?: true;
  /** 1: only while the skill there is done the other way (game/ways.ts). Without one of these, the habit serves both. */
  way?: 1;
}
export interface Habits {
  cls: number;
  /** The two circles in which she counts the dead, and how far a line of hers goes. */
  near: number; wide: number; shot: number;
  /** In the order in which they are thought of. The first that fits is pressed. R is what Flame is saved for. */
  uses: readonly Use[];
  /** Place of what she still throws while backing off, too hurt to trade blows. */
  parting?: number;
  /** Just now he is best off right among them. */
  among?: (g: Game) => boolean;
}

const mourner: Habits = {
  cls: 0, near: CENSER.radius, wide: DAWNFALL.radius - 1, shot: 11, parting: Bar.Second,
  uses: [
    { at: Bar.R, always: true, when: (m) => m.flame >= (m.save ? 60 : 40) && (m.wide >= 6 || (m.boss && m.d < DAWNFALL.radius - 2 && m.flame > 55)) },
    { at: Bar.W, always: true, when: (m) => m.d < SNUFF.lunge + m.radius && ((m.low && !m.boss) || (m.boss && m.spare > 18) || (m.most > 100 && m.spare > 25)) },
    { at: Bar.E, aim: 'crowd', when: (m) => m.spare > m.cost && (m.wide >= 5 || m.boss) && m.d < 3 },
    { at: Bar.Q, hold: { longest: CENSER.longest, on: (m) => m.near >= 2 && m.spare > 0 }, when: (m) => m.near >= 3 && m.spare > m.cost + 8 },
    { at: Bar.Second, when: (m) => m.spare > m.cost && m.d < 11 && (m.d > 3.5 || m.lined() >= 2) },
    // The other ways.
    { at: Bar.R, way: 1, always: true, when: (m) => m.flame >= (m.save ? 60 : 40) && (m.wide >= 5 || (m.boss && m.flame > 55)) },
    { at: Bar.Q, way: 1, when: (m) => m.spare > m.cost && (m.near >= 2 || (m.boss && m.d < 4)) },
    { at: Bar.W, way: 1, when: (m) => m.spare > m.cost && m.d < 4 && (m.near >= 3 || m.boss) },
    { at: Bar.E, way: 1, when: (m) => (placeKept(m.g) >= 0 ? m.near >= 3 || m.danger : m.spare > m.cost && m.d < 4 && (m.wide >= 3 || m.boss)) },
    { at: Bar.Second, way: 1, when: (m) => (wickOut(m.g) ? m.wide >= 1 : m.spare > m.cost && m.d < 9 && (m.lined() >= 2 || m.d > 3 || m.boss)) },
  ],
};
/** Hums on everybody that a Peal would reach. */
function humming(g: Game): number {
  const n = fighters.near(Transform.x[g.player]!, Transform.z[g.player]!, PEAL.radius);
  let all = 0;
  for (let i = 0; i < n; i++) all += humsOn(g, fighters.found[i]!);
  return all;
}
/** Hits until they hum, then lets it all go. The bell and the muffled one while she is among them. */
const ringer: Habits = {
  cls: 1, near: 2.8, wide: PEAL.radius, shot: 5,
  uses: [
    { at: Bar.R, always: true, when: (m) => m.flame >= (m.save ? 60 : 40) && (m.wide >= 5 || (m.boss && m.d < 3 && m.flame > 55)) },
    { at: Bar.Second, always: true, when: (m) => (m.foe >= 0 && humsOn(m.g, m.foe) >= 3 && m.d < 4) || humming(m.g) >= 6 },
    { at: Bar.W, when: (m) => m.spare > m.cost && (m.near >= 3 || (m.boss && m.d < 3)) },
    { at: Bar.Q, when: (m) => m.spare > m.cost && (m.near >= 2 || (m.boss && m.d < 3)) },
    { at: Bar.E, when: (m) => m.spare > m.cost && m.d > 2.5 && m.d < SALLY.length && (m.wide >= 2 || m.d > 4) },
    // The other ways.
    { at: Bar.R, way: 1, always: true, when: (m) => m.flame >= (m.save ? 60 : 40) && m.hp > 0.35 && (m.wide >= 5 || (m.boss && m.d < 3 && m.flame > 55)) },
    { at: Bar.Second, way: 1, always: true, when: (m) => (m.foe >= 0 && humsOn(m.g, m.foe) >= 3) || (humming(m.g) >= 6 && m.lined() >= 2) },
    { at: Bar.W, way: 1, when: (m) => m.spare > m.cost && (m.near >= 3 || (m.boss && m.d < 3)) },
    { at: Bar.Q, way: 1, when: (m) => m.spare > m.cost && (m.near >= 2 || (m.boss && m.d < 3)) },
    { at: Bar.E, way: 1, aim: 'crowd', when: (m) => m.spare > m.cost && (m.danger || (m.d < ROPE_UP.length && m.wide >= 2) || m.boss) },
  ],
};
/** Digs where they stand, puts the stone between, and fills the graves when they are in them. */
const sexton: Habits = {
  cls: 2, near: 3, wide: 7, shot: SPADEFUL.reach, parting: Bar.Second,
  uses: [
    { at: Bar.R, always: true, when: (m) => m.flame >= (m.save ? 60 : 40) && ((m.near >= 4 && m.wide >= 5) || (m.boss && m.d < FILL.radius - 1 && m.flame > 55)) },
    { at: Bar.Q, when: (m) => m.d < GRAVE.reach && m.spare > m.cost * 0.6 && (m.wide >= 3 || m.boss || m.most > 100) },
    { at: Bar.W, when: (m) => m.d < 3.2 && m.spare > m.cost * 0.6 && (m.near >= 3 || m.boss || m.most > 100) },
    { at: Bar.E, when: (m) => m.d < 8 && m.spare > m.cost && (m.lined() >= 2 || m.boss || m.most > 100) },
    { at: Bar.Second, when: (m) => m.spare > m.cost && m.d < SPADEFUL.reach && (m.d > 2.8 || m.near >= 3) },
    // The other ways.
    { at: Bar.R, way: 1, always: true, when: (m) => m.flame >= (m.save ? 60 : 40) && (m.wide >= 5 || (m.boss && m.d < 8 && m.flame > 55)) },
    { at: Bar.Q, way: 1, when: (m) => m.d < GRAVE.reach && m.spare > m.cost * 0.6 && (m.wide >= 3 || m.boss || m.most > 100) },
    { at: Bar.W, way: 1, when: (m) => m.d < SENT.length - 1 && m.spare > m.cost * 0.6 && (m.lined() >= 2 || m.near >= 3 || m.boss || m.most > 100) },
    { at: Bar.E, way: 1, when: (m) => m.d < 7 && m.spare > m.cost && (m.lined() >= 2 || m.wide >= 3 || m.boss || m.most > 100) },
    { at: Bar.Second, way: 1, when: (m) => m.spare > m.cost && m.d < WAIST.reach && !(m.foe >= 0 && inEarth(m.g, m.foe)) && (m.near >= 2 || m.d > 2.4 || m.boss) },
  ],
};
/** Keeps away: hives and the ribbon for a group or a heavy one, honey when many come, smoke on whoever has none. */
const teller: Habits = {
  cls: 3, near: 3, wide: 7, shot: 9,
  uses: [
    { at: Bar.R, aim: 'crowd', always: true, when: (m) => m.flame >= (m.save ? 60 : 40) && m.d < QUEEN.reach && (m.wide >= 6 || (m.boss && m.flame > 55)) },
    { at: Bar.R, way: 1, always: true, when: (m) => m.flame >= (m.save ? 60 : 40) && m.d < COURT.reach && (m.wide >= 6 || (m.boss && m.flame > 55)) },
    { at: Bar.Q, always: true, when: (m) => m.spare > m.cost && m.d < 6 && (m.wide >= 2 || m.most > 100 || m.boss) },
    { at: Bar.Q, way: 1, always: true, when: (m) => m.spare > m.cost && pack.until === 0 && m.d < PACKED.reach && (m.wide >= 2 || m.most > 100 || m.boss) },
    { at: Bar.E, always: true, when: (m) => m.spare > m.cost && m.d < CRAPE.reach && (m.wide >= 3 || m.most > 100 || m.boss) },
    { at: Bar.E, way: 1, always: true, when: (m) => m.spare > m.cost && m.d < TIED.reach && (m.wide >= 2 || m.most > 100 || m.boss) },
    { at: Bar.W, when: (m) => m.spare > m.cost && m.d < 5 && m.wide >= 4 && !m.boss },
    { at: Bar.W, way: 1, when: (m) => m.spare > m.cost && m.d < 4 && (m.near >= 2 || m.boss || m.most > 100) },
    { at: Bar.Second, when: (m) => m.spare > m.cost + 10 && m.d < SMOKE.reach && m.foe >= 0 && !smoked(m.g, m.foe) && (m.wide >= 3 || m.most > 100 || m.boss) },
    { at: Bar.Second, way: 1, when: (m) => m.spare > m.cost && m.foe >= 0 && m.d < 9 && ((m.near >= 2 && m.hp < 0.75) || (!smoked(m.g, m.foe) && (m.wide >= 2 || m.most > 100 || m.boss))) },
  ],
};
/** Never without company, asked for when nobody is about too. Has them close in when she is hurt. */
const bidder: Habits = {
  cls: 4, near: LIFT.radius, wide: 7, shot: HORSE.length - 2, among: () => litter.until > 0,
  uses: [
    { at: Bar.R, always: true, when: (m) => m.flame >= (m.save ? 60 : 40) && (m.wide >= 6 || (m.boss && m.d < 7 && m.flame > 55)) },
    { at: Bar.R, way: 1, always: true, when: (m) => m.flame >= (m.save ? 60 : 40) && m.d < 5 && (m.wide >= 5 || (m.boss && m.flame > 55)) },
    { at: Bar.Second, calm: true, always: true, when: (m) => company.staying < mayKeep(m.g) },
    { at: Bar.Second, way: 1, calm: true, always: true, when: (m) => (greats(m.g) < mayKeep(m.g) ? m.g.time - company.greatFell > GREAT.away : m.foe >= 0 && m.spare > m.cost && m.d < GREAT.reach && (m.wide >= 3 || m.boss || m.most > 100)) },
    { at: Bar.W, always: true, when: (m) => company.all >= 2 && m.near >= 2 && m.hp < 0.6 },
    { at: Bar.W, way: 1, when: (m) => m.spare > m.cost && m.d < 5 && (m.wide >= 3 || m.boss || m.most > 100) },
    { at: Bar.Q, aim: 'crowd', when: (m) => m.spare > m.cost && m.d < LIFT.reach && (m.wide >= 3 || m.boss || m.most > 100) },
    { at: Bar.Q, way: 1, when: (m) => litter.until === 0 && m.spare > m.cost && company.all > 0 && m.d < 5 && (m.wide >= 3 || m.boss || m.most > 100) },
    { at: Bar.E, when: (m) => m.spare > m.cost && m.d < HORSE.length - 3 && (m.lined() >= 2 || m.wide >= 4 || m.boss || m.most > 100) },
    { at: Bar.E, way: 1, aim: 'crowd', when: (m) => m.spare > m.cost && m.d < 9 && (m.wide >= 3 || m.boss || m.most > 100) },
  ],
};
/** Fills the bowl while it goes well, puts it down when it does not, and lays the table when it is full. */
const eater: Habits = {
  cls: 5, near: 2.8, wide: SECOND.radius, shot: CRUST.reach, parting: Bar.Second,
  uses: [
    { at: Bar.E, always: true, when: (m) => (sins.headUntil > 0 ? sins.blows >= 5 || (sins.blows > 0 && sins.headUntil - m.g.time < 0.7) : m.flame >= m.cost && ((m.hp < 0.6 && m.near >= 2) || m.near >= 5 || (m.danger && m.boss && m.d < 3))) },
    { at: Bar.E, way: 1, always: true, when: (m) => m.flame >= m.cost && ((m.hp < 0.7 && m.near >= 2) || m.near >= 4 || (m.boss && m.danger && m.d < 3)) },
    { at: Bar.R, always: true, when: (m) => m.flame >= (m.save ? 55 : 40) && ((m.wide >= 5 && m.d < TABLE.length - 3 && (sins.count >= 5 || m.wide >= 9)) || (m.boss && m.d < 5 && sins.count >= 8)) },
    { at: Bar.R, way: 1, always: true, when: (m) => m.flame >= (m.save ? 55 : 40) && ((m.wide >= 5 && m.d < 4) || (m.boss && m.d < 3.5)) },
    { at: Bar.W, always: true, when: (m) => m.flame >= m.cost && m.d < LOAF.reach && ((m.hp < 0.45 && sins.count >= 4) || (sins.count >= SINS.heavy && !m.save && (m.wide >= 3 || m.boss || m.most > 100))) },
    { at: Bar.W, way: 1, always: true, when: (m) => m.flame >= m.cost && m.foe >= 0 && m.d < SWALLOWED.reach && sins.count >= 3 && !(m.save && m.hp > 0.5) && (m.wide >= 2 || m.boss || m.most > 100) },
    { at: Bar.Q, when: (m) => m.spare > m.cost && (m.wide >= 3 || (m.boss && m.d < 4)) && sins.count < SINS.most - 1 },
    { at: Bar.Q, way: 1, when: (m) => m.spare > m.cost && ((m.near >= 3 && sins.count >= 4) || (m.boss && m.d < 3 && sins.count >= 6)) },
    { at: Bar.Second, when: (m) => m.spare > m.cost && m.d < CRUST.reach && m.foe >= 0 && owesFor(m.g, m.foe) < 1 && (m.d > 2.8 || m.near >= 2 || m.most > 100) },
    { at: Bar.Second, way: 1, when: (m) => m.spare > m.cost && m.d < CRUMBS.reach && m.foe >= 0 && owesFor(m.g, m.foe) < 1 && (m.d > 2.8 || m.wide >= 2 || m.most > 100) },
  ],
};

/** By ClassId. */
export const HABITS: readonly Habits[] = [mourner, ringer, sexton, teller, bidder, eater];
/** ClassId of a name like `ringer`. */
export function classNamed(name: string): number {
  const cls = (CLASS_KEYS as readonly string[]).indexOf(name);
  if (cls < 0) throw new Error(`nobody is called "${name}". There are: ${CLASS_KEYS.join(', ')}`);
  return cls;
}
/** What the game itself says about a class now: SkillIds by place, how near the left button starts, how far the step goes. */
export const said = (cls: number) => { const k = kitFor(cls); return { bar: k.bar, start: k.start, step: k.step.length }; };
