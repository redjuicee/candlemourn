import { angleDelta, TAU } from '../../core/math.ts';
import { MAX_ENTITIES, type Query } from '../../core/ecs.ts';
import { Brain, Motion, Transform } from '../components.ts';
import { CROWD } from '../data/enemies.ts';
import type { Game } from '../game.ts';
import { ctx, isTallowed, Mind, S } from './mind.ts';

/**
 * Standing places round the player. Every fifth of a second each hunting Tallowed gets a place: the
 * nearest ones the inner ring, whoever comes later the next one out, each as close as possible to the side
 * they are already on. When the near side is full the rest are sent round it, and that is what makes twenty
 * of them close in from everywhere instead of standing in line.
 */
const RINGS = CROWD.ringRadius.length;
const first = new Int32Array(RINGS + 1);
for (let i = 0; i < RINGS; i++) first[i + 1] = first[i]! + CROWD.ringCount[i]!;
const SLOTS = first[RINGS]!;
const slotX = new Float32Array(SLOTS), slotZ = new Float32Array(SLOTS), slotAngle = new Float32Array(SLOTS), slotFree = new Uint8Array(SLOTS);
for (let r = 0; r < RINGS; r++) for (let i = first[r]!; i < first[r + 1]!; i++) {
  const a = ((i - first[r]! + (r & 1) * 0.5) / CROWD.ringCount[r]!) * TAU;
  slotAngle[i] = a; slotX[i] = Math.sin(a) * CROWD.ringRadius[r]!; slotZ[i] = Math.cos(a) * CROWD.ringRadius[r]!;
}
const list = new Int32Array(MAX_ENTITIES), key = new Float32Array(MAX_ENTITIES);
let next = 0;
export function resetCrowd() { next = 0; }

export function assignPlaces(g: Game, q: Query) {
  if (g.time < next) return;
  next = g.time + CROWD.every;
  let n = 0;
  for (let i = 0; i < q.count; i++) {
    const e = q.ids[i]!, st = Brain.state[e]!;
    if (!isTallowed(Brain.kind[e]!)) continue;
    // Busy with somebody of her company.
    if (Mind.ally[e] !== 0) { Mind.ring[e] = -1; continue; }
    const dx = Transform.x[e]! - ctx.px, dz = Transform.z[e]! - ctx.pz, d = Math.sqrt(dx * dx + dz * dz);
    if ((st !== S.Hunt && st !== S.Attack && st !== S.Recover && st !== S.Stagger) || d > 10 || !Mind.direct[e]) { Mind.ring[e] = -1; continue; }
    // Those with a place near the front keep it, unless they have just had their turn.
    let k = d - (Mind.ring[e] === 0 ? 0.7 : 0);
    if (Mind.yieldUntil[e]! > g.time) k += 1.6;
    let j = n++;
    while (j > 0 && key[j - 1]! > k) { key[j] = key[j - 1]!; list[j] = list[j - 1]!; j--; }
    key[j] = k; list[j] = e;
  }
  if (n === 0) return;
  for (let i = 0; i < SLOTS; i++) {
    const x = ctx.px + slotX[i]!, z = ctx.pz + slotZ[i]!;
    slotFree[i] = g.nav.free(x, z, 0.4) && g.nav.lineClear(ctx.px, ctx.pz, x, z, 0.3) ? 1 : 0;
  }
  let ring = 0;
  for (let i = 0; i < n; i++) {
    const e = list[i]!, own = Math.atan2(Transform.x[e]! - ctx.px, Transform.z[e]! - ctx.pz);
    let best = -1;
    for (; ring < RINGS; ring++) {
      let cost = 1e9;
      for (let s = first[ring]!; s < first[ring + 1]!; s++) {
        if (!slotFree[s]) continue;
        let c = Math.abs(angleDelta(own, slotAngle[s]!));
        if (Mind.ring[e] === ring && Math.abs(angleDelta(Mind.angle[e]!, slotAngle[s]!)) < 0.01) c -= 0.45;
        if (c < cost) { cost = c; best = s; }
      }
      if (best >= 0) break;
    }
    if (best < 0) { Mind.ring[e] = RINGS; Mind.angle[e] = own; continue; }
    slotFree[best] = 0;
    if (Mind.ring[e] !== ring || Math.abs(angleDelta(Mind.angle[e]!, slotAngle[best]!)) > 0.01) Mind.standing[e] = 0;
    Mind.ring[e] = ring; Mind.angle[e] = slotAngle[best]!;
  }
}

/** Where a place is for this body: broad ones stand a little farther out. */
export function placeRadius(e: number) {
  const r = Mind.ring[e]!;
  return (r < RINGS ? CROWD.ringRadius[r]! : CROWD.ringRadius[RINGS - 1]! + 1.2) + (Motion.radius[e]! - 0.38);
}
