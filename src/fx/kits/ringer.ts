import * as R from '../recipes.ts';
import type { KitFx } from './kit.ts';

/** Not made yet: the Mourner's swing and a puff of dust. */
export const ringer: KitFx = {
  cast(fx, g, i, yaw) { const b = g.events; fx.swing(g, R.reap1, b.a[i]!, b.x[i]!, 0, b.z[i]!, yaw, 2.3); },
  impact(fx, g, i) { const b = g.events; fx.parts.ring(R.dust, 8, b.x[i]!, 0.15, b.z[i]!, 0.6, 2.2, 0.3); },
};
