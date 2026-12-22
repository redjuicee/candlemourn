/** A class that is not built yet: one plain blow under every button, so that the game runs with it. Goes when the last class is done. */
import { Ev } from '../../../core/events.ts';
import { playFor } from '../../anim.ts';
import { Fighter, Transform } from '../../components.ts';
import type { Game } from '../../game.ts';
import { Clip, Side } from '../../ids.ts';
import { collectArc, hits, strike } from '../../systems/combat.ts';
import type { Kit } from '../kit.ts';
import { cool, spend } from '../skills.ts';
import { P, gainFlame } from '../state.ts';

export const standIn = (cls: number, model: number, bar: readonly number[]): Kit => ({
  cls, model, bar, hp: 120, hpPerLevel: 18, speed: 5.4, step: { length: 4.5, time: 0.25, grace: 0.08, charges: 2, recharge: 4 }, start: 1.55, memory: 0.7, chain: 3,
  numbers: bar.map((_, at) => ({ cost: at > 0 && at < 6 ? 15 : 0, cooldown: at > 1 && at < 6 ? 6 : at === 7 ? 1.2 : 0.45 })),
  contact: () => 0.18, total: () => 0.45,
  begin(g) { playFor(g.player, model, P.swing === 1 ? Clip.reap2 : Clip.reap1, 0.45, 0.05); return 2.3; },
  land(g: Game, skill: number) {
    const e = g.player, x = Transform.x[e]!, z = Transform.z[e]!, n = collectArc(g, Side.Mourner, x, z, Math.atan2(P.dirX, P.dirZ), 2.3, 1.2);
    if (skill !== bar[0]) { spend(g, g.ps.cost[skill]!); cool(g, skill); }
    for (let i = 0; i < n; i++) strike(g, e, hits[i]!, (skill === bar[0] ? 11 : 30) * Fighter.power[e]!, 0, P.dirX, P.dirZ, 3);
    if (n > 0 && skill === bar[0]) gainFlame(g, 5);
    const i = g.events.emit(Ev.Impact, e, -1, skill, x, 0, z, 2.3);
    g.events.dx[i] = P.dirX; g.events.dz[i] = P.dirZ;
  },
});
