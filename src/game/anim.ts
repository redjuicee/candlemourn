import type { World } from '../core/ecs.ts';
import { Anim } from './components.ts';
import { MODEL_FILES } from './ids.ts';

/** Clip lengths in seconds by [ModelId][Clip], filled by the asset loader (or by data/clips.ts in headless tests). */
export const clipLength: Float32Array[] = Array.from({ length: MODEL_FILES.length }, () => new Float32Array(64).fill(1));

/** Starts a clip with a cross-fade. Restarting the clip that is already playing needs `restart`. */
export function play(e: number, clip: number, rate = 1, fade = 0.12, loop = false, restart = false) {
  how[0] = rate; how[1] = fade;
  begin(e, clip, loop, restart);
}
/** Rate and fade on their way from `play` to `begin`: passed as arguments they would be boxed for everybody on every step. */
const how = new Float64Array(2);
function begin(e: number, clip: number, loop: boolean, restart: boolean) {
  const rate = how[0]!, fade = how[1]!;
  if (Anim.clip[e] === clip && !restart) { Anim.rate[e] = rate; Anim.loop[e] = loop ? 1 : 0; return; }
  // A clip that has hardly begun to show is not where the body is: the breath of idling between two blows would be a jump to standing still and back.
  if (Anim.blend[e]! >= 0.5) { Anim.prevClip[e] = Anim.clip[e]!; Anim.prevTime[e] = Anim.time[e]!; }
  Anim.clip[e] = clip;
  Anim.time[e] = 0;
  Anim.rate[e] = rate;
  Anim.loop[e] = loop ? 1 : 0;
  Anim.done[e] = 0;
  Anim.blend[e] = fade > 0 ? 0 : 1;
  Anim.blendRate[e] = fade > 0 ? 1 / fade : 0;
}

/** Plays a clip so that it lasts `seconds`. */
export function playFor(e: number, model: number, clip: number, seconds: number, fade = 0.08) {
  play(e, clip, clipLength[model]![clip]! / Math.max(0.05, seconds), fade, false, true);
}

export function stepAnim(world: World, ids: Int32Array, count: number, modelOf: Uint8Array, dt: number) {
  void world;
  for (let i = 0; i < count; i++) {
    const e = ids[i]!, len = clipLength[modelOf[e]!]![Anim.clip[e]!]!;
    if (!(len > 0)) { Anim.done[e] = 1; continue; }
    let t = Anim.time[e]! + dt * Anim.rate[e]!;
    if (t >= len) { if (Anim.loop[e]) t %= len; else { t = len; Anim.done[e] = 1; } }
    Anim.time[e] = t;
    if (Anim.blend[e]! < 1) Anim.blend[e] = Math.min(1, Anim.blend[e]! + dt * Anim.blendRate[e]!);
  }
}
