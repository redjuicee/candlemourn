import { Vector3 } from 'three/webgpu';
import { Fn, If, Loop, dot, exp, float, int, length, max, min, mix, saturate, sin, smoothstep, texture, uniform, vec2, vec3, vec4 } from '../tsl.ts';
import type { LightGrid } from '../lights.ts';
import type { Quality } from '../quality.ts';
import type { Sky } from '../sky.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/** Metres: the haze is marched from here down; nearer to her than `CLEAR` it is as clear as it ever was; and what lies towards the camera has so much of its distance taken off. */
const TOP = 7, CLEAR = 8.5, BEFORE = 0.75, /** It thickens for so many metres and then no more. */ GROWS = 5, /** All of that where the camera stands as high as this; whoever looks from further up sees further. */ HIGH = 14.5;
/** What is left of the haze where she stands. */
const ROUND_HER = 0.8;

/** What the march has to know of the pipeline. */
export interface Ways {
  /** Where the ray of a pixel runs through the air (Pipeline.way), and how far off what it meets is. */
  way(top: number): { dir: N; t0: N; t1: N; dist: N };
  dice(): N; readonly camPos: N; readonly time: N; readonly smoke: N;
  readonly fogTint: N; readonly fogLight: N; readonly density: N; readonly fall: N; readonly wall: N; readonly from: N; /** How many readings along the way: fewer while the card is behind (ladder.ts). */ readonly steps: N;
}

/**
 * The air (docs/FINISH.md): a low haze that is lit by what is about it. Its colour is the place's own (`Look.fog`), turned by the surroundings: what hangs high has the sky's light in it, what lies on
 * the floor has the floor's. The nearest few lamps are in it with their shadows and, further off, all of them softly, as the floor has them. Round her it is thin; from `CLEAR` metres on it thickens
 * with every metre, so that far walls and rooms fall back, and before the darkness beyond the walls there hangs a little of it.
 */
export class Mist {
  /** How much thicker it gets, a metre past CLEAR, for a metre of way; how much of all lamps hangs in it; how far its colour goes with the surroundings, 0..1; and how much stands before what has no floor. */
  readonly far = uniform(0.022) as N; readonly lamps = uniform(0.1) as N; readonly round = uniform(0.7) as N; readonly depths = uniform(0.12) as N;
  /** Along the floor, away from the camera. */ private readonly ahead = uniform(new Vector3(-0.7071, 0, -0.7071)) as N;
  private readonly quality: Quality; private readonly lights: LightGrid; private readonly sky: Sky;
  constructor(quality: Quality, lights: LightGrid, sky: Sky) { this.quality = quality; this.lights = lights; this.sky = sky; }

  /** Metres past CLEAR, seen from her, for a camera that sees `wide` times as far as usual. */
  private past(q: N, wide: N): N {
    const v: N = q.xz.sub(this.sky.focus).toVar(), a: N = this.ahead.xz, back: N = min(dot(v, a), 0);
    return length(v.sub(a.mul(back.mul(BEFORE)))).div(wide).sub(CLEAR).clamp(0, GROWS); // shader-ok: at least 1
  }

  node(w: Ways): N {
    const { fogLights } = this.quality, fogSteps = w.steps, { lights, sky } = this, { around } = sky;
    return Fn(() => {
      const { dir, t0, t1, dist } = w.way(TOP);
      const stepLen: N = max(t1.sub(t0), 0).div(float(fogSteps)).toVar(), jitter: N = w.dice().toVar(); // shader-ok: a count
      const light: N = vec3(0).toVar(), through: N = float(1).toVar();
      // What the surroundings send this way: along the floor from behind what one looks at, from below near the floor, from above further up. Beside their mean, or a place would be brighter for it.
      const mean: N = around.mean().max(1e-3).toVar(), of = (y: number): N => mix(vec3(1), around.falls(vec3(dir.x.mul(0.8), y, dir.z.mul(0.8))).div(mean).min(3), this.round).mul(w.fogTint).toVar(); // shader-ok: just held above nought
      const low: N = of(-0.45), high: N = of(0.6), wide: N = max(w.camPos.y.div(HIGH), 1).toVar(), out: N = float(0).toVar();
      Loop({ start: int(0), end: fogSteps, type: 'int', condition: '<', name: 'fogStep' }, ({ fogStep }: N) => {
        const q: N = w.camPos.add(dir.mul(t0.add(float(fogStep).add(jitter).mul(stepLen)))).toVar(), y: N = max(q.y, 0).toVar(), past: N = this.past(q, wide).toVar(); out.assign(past);
        // It lies in heaps and drifts: two readings of one small sheet that slide over each other, taller the higher.
        const a: N = (texture(w.smoke, q.xz.mul(0.043).add(vec2(w.time.mul(0.0065).add(y.mul(0.03)), w.time.mul(-0.004)))) as N).level(0).r, b: N = (texture(w.smoke, q.xz.mul(0.105).add(vec2(y.mul(-0.07).sub(w.time.mul(0.009)), w.time.mul(0.007).add(y.mul(0.05))))) as N).level(0).r;
        const heaps: N = a.mul(b).mul(4).toVar();
        const off: N = length(q.xz.sub(sky.focus)).toVar();
        const near: N = exp(y.mul(w.fall).negate()).mul(heaps.mul(0.62).add(0.14)).add(0.10).mul(w.density).mul(smoothstep(0, 7, off.sub(w.from)).mul(w.wall).add(1)).mul(smoothstep(1.5, 9, off).mul(1 - ROUND_HER).add(ROUND_HER));
        const veil: N = past.mul(this.far).div(wide.mul(wide)).mul(exp(y.mul(-0.32))).mul(heaps.mul(0.5).add(0.5)); // shader-ok: at least 1
        const amount: N = near.add(veil).mul(stepLen).toVar(), inLight: N = mix(low, high, saturate(y.mul(0.36))).toVar();
        if (fogLights > 0) inLight.addAssign(lights.irradianceAt(q, fogLights).mul(w.fogLight));
        light.addAssign(inLight.mul(amount).add(lights.room(q).rgb.mul(this.lamps).mul(veil).mul(stepLen)).mul(through));
        through.mulAssign(exp(amount.negate()));
      });
      // Beyond the walls there is no floor: what one sees instead of black is the air over it.
      If(dist.greaterThan(t1.add(0.6)), () => { const much: N = this.depths.mul(out.div(GROWS).add(1)).mul(sin(dir.x.mul(9)).mul(sin(dir.z.mul(11))).mul(0.15).add(0.85)).toVar(); light.addAssign(low.mul(much).mul(through)); through.mulAssign(much.oneMinus()); });
      return vec4(light, through);
    })();
  }
}
