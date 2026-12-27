import { FloatType, NearestFilter, RenderTarget, RGBAFormat, type Texture } from 'three/webgpu';
import { Fn, float, ivec2, log2, max, min, mix, pow, select, texture, uniform, vec2, vec4 } from '../tsl.ts';
import type { Read } from './finish.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/** Stops: how far the picture gets darker or brighter at most, and how much of a change of the light it takes back. */
const MOST = 0.5, TAKES = 0.8;
/** What is made good each second: when it gets brighter, when it gets darker; and how long, in seconds, until what one sees is what one is used to. */
const SHUTS = 1.7, OPENS = 0.75, USED = 24;

/**
 * An eye: who walks out of a dark lane up to a vat is dazzled for a moment, and sees nothing much when they turn away. The brightness of the picture is in the smallest level of the scattered light
 * (finish.ts), as the mean of its roots, so that a vat counts for more than the dark round it and a flame for no more than a vat. One pixel holds what the eye has taken in so far and what it is used to; the picture is darker by a part of the difference.
 * Measured against what it is used to and not against a number, it never says how bright a place should be: that is mood.ts, and after a while every place looks as it was made to.
 * The card keeps all of it to itself. Nothing is read back.
 */
export class Eye {
  /** Whoever has a pass gives it a target: this one changes with every picture. */ readonly to: { rt: RenderTarget };
  private readonly two: [RenderTarget, RenderTarget]; private readonly last: N; private readonly now: N; private side = 0;
  private readonly shuts = uniform(1) as N; private readonly opens = uniform(1) as N; private readonly learns = uniform(1) as N; private readonly much = uniform(0) as N;
  /** How much of that there is, 0..1: less while the light goes at a door. */ wide = 1; /** Not at all: pictures of a moment, which have to be the same twice. */ off = false; private fresh = true;

  constructor() {
    // Whole floats: what it gets used to in a sixtieth of a second is less than a half float can tell.
    const one = () => { const t = new RenderTarget(1, 1, { type: FloatType, format: RGBAFormat, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false, generateMipmaps: false }); t.texture.name = 'eye'; return t; };
    this.two = [one(), one()]; this.to = { rt: this.two[0] }; this.last = texture(this.two[1].texture as Texture); this.now = texture(this.two[0].texture as Texture);
  }
  /** Another place: it has always been there. */
  cut() { this.fresh = true; }
  /** Before a picture that comes `dt` seconds after the last. */
  before(dt: number) {
    const t = Math.max(0, Math.min(dt, 0.25)), cut = this.fresh; this.fresh = false;
    this.side ^= 1; this.to.rt = this.two[this.side as 0 | 1]; this.now.value = this.to.rt.texture; this.last.value = this.two[(this.side ^ 1) as 0 | 1].texture;
    this.shuts.value = cut ? 1 : 1 - Math.exp(-t * SHUTS); this.opens.value = cut ? 1 : 1 - Math.exp(-t * OPENS); this.learns.value = cut ? 1 : 1 - Math.exp(-t / USED); this.much.value = this.off ? 0 : this.wide * TAKES;
  }
  /** One pixel: x what it has taken in, y what it is used to, z what the light is multiplied with. */
  node(small: Read): N {
    return Fn(() => {
      const sum: N = float(0).toVar(), all: N = float(0).toVar();
      // Fifteen spots, the middle of the picture before all.
      for (let y = 0; y < 3; y++) for (let x = 0; x < 5; x++) { const u = (x + 0.5) / 5, v = (y + 0.5) / 3, w = 0.25 + Math.exp(-((u - 0.5) ** 2 / 0.05 + (v - 0.5) ** 2 / 0.09)); sum.addAssign(small.at(vec2(u, v)).a.mul(w)); all.addAssign(w); }
      const seen: N = log2(max(sum.div(max(all, 1)), 0.01)).mul(2).toVar(), was: N = (this.last.load(ivec2(0, 0)) as N).toVar();
      const taken: N = mix(was.x, seen, select(seen.greaterThan(was.x), this.shuts, this.opens)).toVar(), used: N = mix(was.y, taken, this.learns).toVar();
      return vec4(taken, used, pow(float(2), min(max(used.sub(taken).mul(this.much), -MOST), MOST)), 1);
    })();
  }
  /** What the light is multiplied with. */
  get sees(): N { return (this.now.load(ivec2(0, 0)) as N).z; }
  dispose() { for (const t of this.two) t.dispose(); }
}
