import type { Mixer } from '../mixer.ts';

/**
 * How one class sounds. Its recipes go into `<class>.sounds.ts` beside it (plain data, the workers read it), which ../sounds.ts spreads into SOUNDS;
 * play them with `m.playAt(id, x, z, gain, rate, when)`, the ids made once with `soundId('name')`.
 */
export interface KitSounds {
  /** A skill begins; it lands `lands` seconds from now. `swing` is the blow of the left button, else -1. */
  cast(m: Mixer, skill: number, swing: number, x: number, z: number, lands: number): void;
  /** Ev.Impact of one of its SkillIds, the ones it leaves behind included. `kind` is the event's b: a skill that lands more than once can tell its blows apart by it. */
  impact(m: Mixer, skill: number, x: number, z: number, kind: number): void;
  /** Ev.Death of one of its own side that is not the player. */
  fell?(m: Mixer, x: number, z: number): void;
}
