/**
 * What makes one class fight unlike another. player.ts and skills.ts do what is the same for everybody (orders, walking, buffers,
 * the bar, the step, the Chrism); a Kit answers the rest. There is one per class in kits/, picked by `ps.cls`.
 * One player, so a kit keeps its own state in plain module variables and typed arrays, and forgets it in `reset`.
 * Nothing in here may allocate while the game runs.
 */
import type { Game } from '../game.ts';

export interface BarNumbers { readonly cost: number; readonly cooldown: number }
export interface StepNumbers {
  /** Metres, seconds, seconds of safety after it, how many are kept, and seconds for each to come back. */
  readonly length: number; readonly time: number; readonly grace: number; readonly charges: number; readonly recharge: number;
}

export interface Kit {
  readonly cls: number;
  /** ModelId it is drawn as. */
  readonly model: number;
  /** SkillIds by place on the bar (Bar in ids.ts). The last is always Chrism. */
  readonly bar: readonly number[];
  /** Flame and seconds of rest by place. The cooldown of the step is not read here but in `step`; of the right button it is the length of the action. */
  readonly numbers: readonly BarNumbers[];
  /**
   * The same for the other way of a skill (game/ways.ts), by place: null where there is none yet, and nobody is offered it. The skill keeps its place in `bar`;
   * everything below asks `way[Bar.Q]` (player/way.ts) which of the two it is to be.
   */
  readonly ways?: readonly (BarNumbers | null)[];
  readonly hp: number; readonly hpPerLevel: number; readonly speed: number;
  readonly step: StepNumbers;
  /** The left button starts by itself when the gap to the target's body is under this and there is a clear line to it. */
  readonly start: number;
  /** Seconds the chain of the left button is remembered after a blow, and how many blows it has. */
  readonly memory: number; readonly chain: number;

  /** Seconds from the start of an action until it lands, and until it is over. `P.swing` is the blow of the left button. */
  contact(skill: number): number; total(skill: number): number;
  /** Plays the clip and sets off whatever starts at once. Returns the reach, which goes out with Ev.Cast. Not called for the step or the Chrism. */
  begin(g: Game, skill: number): number;
  /** The blow. Pays for itself (`spend`, `cool`): a skill cut short before this costs nothing. */
  land(g: Game, skill: number): void;

  /** Called when the step begins, after she has been pointed and made safe. (x, z) is where from. */
  stepped?(g: Game, x: number, z: number): void;
  /** Speed of the small step into an action before it lands, m/s, along P.dirX/dirZ. */
  into?(g: Game, skill: number): number;
  /** Turns the action to where it should go. True when it has seen to it; otherwise it goes to whoever is under the pointer, or to the pointer. */
  aim?(g: Game, skill: number): boolean;
  /** Until it lands, this one keeps following the pointer. */
  follows?(skill: number): boolean;

  /** Skills that go on for as long as `run` says and are not a single blow (the Censer, a rush). They cannot be walked out of. */
  runs?(skill: number): boolean;
  /** One step of such a skill. `held`: its button is still down. False when it is over. Set Motion.vx/vz yourself, or return speed with `walks`. */
  run?(g: Game, skill: number, held: boolean, dt: number): boolean;
  /** Share of her speed at which she walks on through an action, 0 to stand. */
  walks?(skill: number): number;
  /** She carries herself in another way for a while: plays her own clip for standing and walking at `v` m/s, and says so. False: the usual ones. */
  gait?(g: Game, v: number): boolean;
  /** Seconds after which another skill may cut a running one short. Infinity: only the step can. */
  shortest?(skill: number): number;
  /** An action ends, landed or not. */
  ended?(g: Game, skill: number): void;

  /** Every step of the game while she is up, before orders are read and after she has acted: for what lasts longer than an action. */
  before?(g: Game, dt: number): void;
  after?(g: Game, dt: number): void;
  /** She has fallen: every step until she gets up, when `reset` comes. Whatever would go on by itself has to be told to stop. */
  down?(g: Game, dt: number): void;
  /** One of her shots has hit `target` (it may be finished), one of her waves (addWave) has. */
  // Both are called from inside a walk through the shared list `hits` (combat.ts): never collect into it from here.
  shotHit?(g: Game, shot: number, target: number): void;
  waveHit?(g: Game, skill: number, target: number, inward: boolean): void;
  /**
   * Said Twice: the skill happens once more by itself, for nothing (`P.free` is its share, and is in her power already). Without it `land` is called.
   * `againAfter`: seconds until then, when it is not the usual while.
   */
  again?(g: Game, skill: number): void;
  againAfter?(g: Game, skill: number): number;
  /** Somebody died: `by` may be anybody. */
  death?(g: Game, e: number, by: number): void;
  /** She has fallen: takes back at once what must not wait until she gets up. Nothing else of a kit runs until then. */
  died?(g: Game): void;
  /** A new game, getting up again, or going through a door into the Late House. Takes back whatever stands about. */
  reset?(g: Game | null): void;
}
