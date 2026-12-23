import type { Game } from '../../game/game.ts';
import type { Fx } from '../index.ts';

/**
 * What one class looks like when it does something. `fx` is the effects presenter: use its `parts` (particles: spawn, burst, ring, show, put),
 * `decals` and `stamp` (the floor), `arcs`/`swing` (blades), `solids` (chips and small bodies), `lights` (flash, hold), all pooled.
 * Recipes of its own go into its own file. Nothing here allocates after it has loaded, and nothing makes a new material: everything is warmed at the start.
 * `i` is the place of the event in g.events.
 */
export interface KitFx {
  /** Ev.Cast: a skill begins, facing `yaw`, and lands in `wait` seconds (0 when the clip does not say: give the numbers in contact yourself). */
  cast(fx: Fx, g: Game, i: number, yaw: number, wait: number): void;
  /** Ev.Impact. */
  impact(fx: Fx, g: Game, i: number): void;
  /** Ev.WayDone: what a second way does besides its blows. */
  done?(fx: Fx, g: Game, i: number): void;
  /** Ev.ProjectileEnd of one of its shots. */
  ended?(fx: Fx, g: Game, i: number): void;
  /** Draws one flying shot, one patch on the floor, this frame. `age` and `left` in seconds. */
  shot?(fx: Fx, e: number, x: number, y: number, z: number, dx: number, dz: number, speed: number): void;
  patch?(fx: Fx, g: Game, e: number, x: number, y: number, z: number, age: number, left: number): void;
  /** Every frame while this class is out: marks on bodies, what follows it about. */
  frame?(fx: Fx, g: Game, alpha: number): void;
  /** Ev.Death of one of its own side that is not the player. */
  fell?(fx: Fx, g: Game, i: number): void;
}
