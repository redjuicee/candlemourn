/**
 * What the test player knows about the skills of the one it plays: which button does what, from how far, and when a person would press it.
 * Everything else (walking, dodging, healing, looting, the house) is the same for everybody and lives in player.ts.
 * A new class needs one more Kit here, under the name that --class is given, and one line in `startAs`.
 */
import { CENSER, DAWNFALL, REAP, SNUFF, WICKSTEP } from '../../src/game/data/skills.ts';
import { Button, type Game } from '../../src/game/game.ts';
import { SkillId } from '../../src/game/ids.ts';

/** The fight as it looks at the moment of choosing. Metres, shares and Flame. */
export interface Moment {
  /** The one she fights: how far, how wide, all of its health, whether it has under a quarter left, whether it is Osmer. */
  d: number; radius: number; most: number; low: boolean; boss: boolean;
  /** How many of the dead are within `near` and `wide` of her, and how many a shot at the target would go through. */
  near: number; wide: number; lined(): number;
  /** Flame, Flame above what this person keeps back, what the skill costs, and whether she is saving for the great one. */
  flame: number; spare: number; cost: number; save: boolean;
}
export interface Use {
  skill: number; button: number;
  when(m: Moment): boolean;
  /** Where it is aimed: at the target, or at the middle of the crowd (Osmer is always aimed at). */
  aim?: 'crowd';
  /** Held down for at most this long, as long as this is true. */
  hold?: { longest: number; on(m: Moment): boolean };
  /** The great one, that Flame is saved for. */
  great?: true;
  /** Used even while she saves. */
  always?: true;
}
export interface Kit {
  name: string;
  /** How far the basic attack reaches, without the body it hits, and how far away she would rather stand: 0 for somebody who fights up close. */
  reach: number; keep: number;
  /** The two circles in which she counts the dead, and how far the dodge goes. */
  near: number; wide: number; step: number;
  /** How far a shot goes. */
  shot: number;
  /** In the order in which they are thought of. The first that fits is pressed. */
  uses: readonly Use[];
  /** What she still throws while backing off, too hurt to trade blows. */
  parting?: { skill: number; button: number };
}

const mourner: Kit = {
  name: 'mourner', reach: REAP.start + 0.3, keep: 0, near: CENSER.radius, wide: DAWNFALL.radius - 1, step: WICKSTEP.length, shot: 11,
  uses: [
    { skill: SkillId.Dawnfall, button: Button.Dawnfall, great: true, always: true, when: (m) => m.flame >= (m.save ? 60 : 40) && (m.wide >= 6 || (m.boss && m.d < DAWNFALL.radius - 2 && m.flame > 55)) },
    { skill: SkillId.Snuff, button: Button.Snuff, always: true, when: (m) => m.d < SNUFF.lunge + m.radius && ((m.low && !m.boss) || (m.boss && m.spare > 18) || (m.most > 100 && m.spare > 25)) },
    { skill: SkillId.Vigil, button: Button.Vigil, aim: 'crowd', when: (m) => m.spare > m.cost && (m.wide >= 5 || m.boss) && m.d < 3 },
    { skill: SkillId.Censer, button: Button.Censer, hold: { longest: CENSER.longest, on: (m) => m.near >= 2 && m.spare > 0 }, when: (m) => m.near >= 3 && m.spare > m.cost + 8 },
    { skill: SkillId.Lance, button: Button.Lance, when: (m) => m.spare > m.cost && m.d < 11 && (m.d > 3.5 || m.lined() >= 2) },
  ],
  parting: { skill: SkillId.Lance, button: Button.Lance },
};

export const KITS: Readonly<Record<string, Kit>> = { mourner };
export function kitOf(name: string): Kit {
  const kit = KITS[name];
  if (!kit) throw new Error(`no kit for "${name}" in test/bot/kits.ts. There is: ${Object.keys(KITS).join(', ')}`);
  return kit;
}

/** Begins the game as this class. The game has only the Mourner so far: when it can begin as another, this is the one place to say how. */
export function startAs(_g: Game, name: string) { kitOf(name); }
