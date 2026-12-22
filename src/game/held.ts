/**
 * What has hold of her at the Weir: up to three of the Drowned, or an Eelwife's net, never both. The one place that knows; game/enemies/weir.ts writes it,
 * everybody else reads. Nothing here allocates.
 *
 * For whoever draws it (the simulation never looks back at these):
 *   held.by[i]    world handle of one that holds on, or 0; held.until[i] when it lets go at the latest
 *   net.state     NetIs: nothing; the line is shown and she swings it; it is in the air; it is over her
 *   net.by        world handle of the one who threw it (she may be finished by now)
 *   net.fromX/Z   where it leaves the hand (1.6 m up), net.x/z where it comes down; net.thrown and net.lands: sim times of the two
 *   hook.by       world handle of the Lockman whose hook she is on, or 0; hook.from since when, hook.until until when at the latest
 *   net.until     when it is over at the latest, net.cuts blows still needed, net.since when it came down on her
 */
import { EELWIFE, HOLD } from './data/weir.ts';

export const NetIs = { Nowhere: 0, Shown: 1, Flying: 2, Over: 3 } as const;

export const held = { count: 0, by: new Int32Array(HOLD.most), until: new Float64Array(HOLD.most), /** When the first of them took hold, and until when nobody may. */ since: 0, peace: 0 };
export const net = { state: 0, by: 0, fromX: 0, fromZ: 0, x: 0, z: 0, thrown: 0, lands: 0, since: 0, until: 0, cuts: 0, /** Nobody throws another before this. */ peace: 0 };
export const hook = { by: 0, from: 0, until: 0 };

export function resetHeld() {
  hook.by = 0; hook.from = hook.until = 0;
  held.count = 0; held.by.fill(0); held.until.fill(0); held.since = held.peace = 0;
  net.state = NetIs.Nowhere; net.by = 0; net.since = net.until = net.thrown = net.lands = net.peace = 0; net.cuts = EELWIFE.blows;
}
/** Under the net she can neither walk nor step. */
export const netted = () => net.state === NetIs.Over;
/** Share of her speed that is left to her. `slips`: hands do not hold her (Find.dryFeet); a net still does. */
export const heldSpeed = (slips = false) => (net.state === NetIs.Over ? 0 : held.count > 0 && !slips ? HOLD.slow : 1);
