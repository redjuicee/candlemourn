/**
 * How a person plays each class: which places on the bar they would press, and when. What a place costs, how long it rests, how far the
 * left button reaches and how far the step goes are read from the game's own kit (`kitFor`), so they follow whatever is changed there.
 * Everything else (walking, dodging, healing, looting, the house) is the same for everybody and lives in player.ts.
 * The Mourner's habits are measured. Those of the other four are written from docs/CLASSES.md and have to be looked at again
 * when their own skills are in: distances are the plan's, the rest is a guess about people.
 */
import { CENSER, DAWNFALL, SNUFF } from '../../src/game/data/skills.ts';
import { Button } from '../../src/game/game.ts';
import { Bar, CLASS_KEYS, ModelId } from '../../src/game/ids.ts';
import { kitFor } from '../../src/game/player/kits/index.ts';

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
  /** How many of her own of this ModelId stand about: guests, hives, graves. */
  own(model: number): number;
  /** Flame, Flame above what this person keeps back, what the skill costs, and whether she is saving for the great one. */
  flame: number; spare: number; cost: number; save: boolean;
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
}
export interface Habits {
  cls: number;
  /** The two circles in which she counts the dead, and how far a line of hers goes. */
  near: number; wide: number; shot: number;
  /** In the order in which they are thought of. The first that fits is pressed. R is what Flame is saved for. */
  uses: readonly Use[];
  /** Place of what she still throws while backing off, too hurt to trade blows. */
  parting?: number;
}

/** R is the same decision for everybody: all of the lantern, on a crowd or on Osmer. */
const great = (reach: number, more: (m: Moment) => boolean = () => false): Use => ({ at: Bar.R, always: true, when: (m) => m.flame >= (m.save ? 60 : 40) && (m.wide >= 6 || (m.boss && m.d < reach && m.flame > 55) || more(m)) });

const mourner: Habits = {
  cls: 0, near: CENSER.radius, wide: DAWNFALL.radius - 1, shot: 11, parting: Bar.Second,
  uses: [
    great(DAWNFALL.radius - 2),
    { at: Bar.W, always: true, when: (m) => m.d < SNUFF.lunge + m.radius && ((m.low && !m.boss) || (m.boss && m.spare > 18) || (m.most > 100 && m.spare > 25)) },
    { at: Bar.E, aim: 'crowd', when: (m) => m.spare > m.cost && (m.wide >= 5 || m.boss) && m.d < 3 },
    { at: Bar.Q, hold: { longest: CENSER.longest, on: (m) => m.near >= 2 && m.spare > 0 }, when: (m) => m.near >= 3 && m.spare > m.cost + 8 },
    { at: Bar.Second, when: (m) => m.spare > m.cost && m.d < 11 && (m.d > 3.5 || m.lined() >= 2) },
  ],
};
/** Marks by hitting, then bursts: Peal once a few have been hit for a while, the bell where the crowd is. */
const ringer: Habits = {
  cls: 1, near: 3.2, wide: 5, shot: 7,
  uses: [
    great(5),
    { at: Bar.W, always: true, when: (m) => m.near >= 3 && (m.hp < 0.5 || (m.danger && m.hp < 0.75)) },
    { at: Bar.Q, when: (m) => m.spare > m.cost && (m.near >= 3 || (m.boss && m.d < 3)) },
    { at: Bar.E, when: (m) => m.spare > m.cost && m.d > 3 && m.d < 7 && (m.lined() >= 3 || m.most > 100) },
    { at: Bar.Second, when: (m) => m.spare > m.cost && m.d < 4.5 && (m.near >= 3 || m.most > 100) },
  ],
};
/** Graves first, then drive them in; fills them when there is somebody inside. */
const sexton: Habits = {
  cls: 2, near: 3, wide: 6, shot: 10, parting: Bar.Second,
  uses: [
    great(4, (m) => m.own(ModelId.Grave) >= 2 && m.wide >= 4),
    { at: Bar.Q, aim: 'crowd', when: (m) => m.spare > m.cost && m.d < 8 && m.wide >= 3 && !m.boss && m.own(ModelId.Grave) < 3 },
    { at: Bar.W, always: true, when: (m) => (m.near >= 4 || (m.near >= 2 && m.hp < 0.5)) && m.own(ModelId.Headstone) === 0 },
    { at: Bar.E, when: (m) => m.spare > m.cost && m.d < 9 && (m.lined() >= 3 || m.boss) },
    { at: Bar.Second, when: (m) => m.spare > m.cost && m.d < 4.5 && (m.near >= 2 || m.boss || m.most > 100) },
  ],
};
/** Keeps away: smoke on them, hives between, honey when they come close, the ribbon for the heavy ones. */
const teller: Habits = {
  cls: 3, near: 3.5, wide: 8, shot: 9, parting: Bar.W,
  uses: [
    great(9),
    { at: Bar.W, aim: 'crowd', always: true, when: (m) => m.spare > m.cost && m.near >= 2 && m.d < 6 },
    { at: Bar.E, when: (m) => m.spare > m.cost && m.d < 9 && (m.boss || m.most > 100 || m.wide >= 5) },
    { at: Bar.Q, when: (m) => m.spare > m.cost && m.d < 6 && (m.wide >= 3 || m.boss) && m.own(ModelId.Skep) < 2 },
    { at: Bar.Second, aim: 'crowd', when: (m) => m.spare > m.cost && m.d < 8 && (m.wide >= 3 || m.boss || m.most > 100) },
  ],
};
/** Never without company: asks as soon as there is Flame for it, sends them with every knock. */
const bidder: Habits = {
  cls: 4, near: 3, wide: 7, shot: 14,
  uses: [
    { at: Bar.Second, calm: true, always: true, when: (m) => m.flame > m.cost + 5 && m.own(ModelId.Guest) < 4 },
    great(6),
    { at: Bar.W, always: true, when: (m) => m.own(ModelId.Guest) >= 2 && m.near >= 2 && (m.hp < 0.5 || (m.danger && m.hp < 0.75)) },
    { at: Bar.E, when: (m) => m.spare > m.cost && m.d < 10 && (m.lined() >= 3 || m.boss) },
    { at: Bar.Q, aim: 'crowd', when: (m) => m.spare > m.cost && m.d < 6 && m.own(ModelId.Guest) >= 2 && (m.wide >= 3 || m.boss || m.most > 100) },
  ],
};

/** By ClassId. */
export const HABITS: readonly Habits[] = [mourner, ringer, sexton, teller, bidder];
/** ClassId of a name like `ringer`. */
export function classNamed(name: string): number {
  const cls = (CLASS_KEYS as readonly string[]).indexOf(name);
  if (cls < 0) throw new Error(`nobody is called "${name}". There are: ${CLASS_KEYS.join(', ')}`);
  return cls;
}
/** What the game itself says about a class now: SkillIds by place, how near the left button starts, how far the step goes. */
export const said = (cls: number) => { const k = kitFor(cls); return { bar: k.bar, start: k.start, step: k.step.length }; };
