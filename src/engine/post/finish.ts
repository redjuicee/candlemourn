import { Color } from 'three/webgpu';
import { Fn, dot, float, floor, interleavedGradientNoise, max, min, mix, pow, saturate, screenCoordinate, select, smoothstep, uniform, uv, vec2, vec3, vec4 } from '../tsl.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/** The end of a picture (docs/FINISH.md): light that scatters in the lens and the film, the curve from light to screen, and the film of each place. */

/** A picture of some size as a pass reads it: `at` takes a place that runs 0..1, `px` is how many pixels it has. */
export interface Read { at(p: N): N; readonly px: N }

/** Brightness of a colour. */
const LUMA = vec3(0.2126, 0.7152, 0.0722);

// ---- light that scatters ------------------------------------------------------------------------

/** The share of a pixel's light that does not land where it should: a trace of what is dim, more than half of a flame. What is taken from one pixel is what the others get, so nothing but a flame is brighter for it, and a dark hall has no veil. */
const TRACE = 0.03, FLAME = 0.45, DIM = 0.6, HOT = 4;
const strays = (c: N): N => smoothstep(DIM, HOT, max(c.r, max(c.g, c.b))).mul(FLAME - TRACE).add(TRACE);
/** How much of what each level has comes from the wider ones below it, first the finest. Red goes a little further than blue, as in a film: that is the warm rim round a flame. */
const WIDER = [0.90, 0.82, 0.70, 0.56, 0.45] as const, RED = [1.05, 1, 0.94] as const;
/** Nothing brighter than that scatters: one glint is no lamp. */
const MOST = 9;
/** A flame is a few pixels here and hundreds of times as bright as it can be written: from so much on, light strays as if there were `MORE` times as much of it again, and that in a flame's colour. It is what one sees of a candle from far off. */
const FIRE = [3.5, 8.5] as const, MORE = [2.8, 2.2, 1.55] as const;

/** Half the size, by 13 readings. The first level takes only what strays; the fourth number is the root of how bright the place is, for the eye (eye.ts). */
export function downNode(from: Read, first: boolean): N {
  return Fn(() => {
    const p: N = uv(), px: N = vec2(1).div(from.px);
    const s = (x: number, y: number): N => {
      const c: N = from.at(p.add(px.mul(vec2(x, y)))); if (!first) return c;
      const v: N = max(c.rgb, vec3(0)).toVar(), top: N = max(v.r, max(v.g, v.b)).toVar(); v.mulAssign(min(float(MOST).div(max(top, 0.01)), 1));
      return vec4(v.mul(strays(v)).mul(vec3(...MORE).mul(smoothstep(FIRE[0], FIRE[1], top)).add(1)), max(dot(v, LUMA), 0).sqrt());
    };
    const inner: N = s(-1, -1).add(s(1, -1)).add(s(-1, 1)).add(s(1, 1)).mul(0.125);
    const outer: N = s(-2, -2).add(s(2, -2)).add(s(-2, 2)).add(s(2, 2)).mul(0.03125);
    const cross: N = s(0, -2).add(s(-2, 0)).add(s(2, 0)).add(s(0, 2)).mul(0.0625);
    return inner.add(outer).add(cross).add(s(0, 0).mul(0.125));
  })();
}
/** A level and all that are wider, in shares that come to one. */
export function upNode(same: Read, below: Read, level: number): N {
  const k = vec3(...RED.map((r) => Math.min(1, r * (WIDER[level] ?? WIDER[WIDER.length - 1]!))));
  return Fn(() => {
    const p: N = uv(), px: N = vec2(1).div(below.px);
    const s = (x: number, y: number): N => below.at(p.add(px.mul(vec2(x, y)))).rgb;
    const wide: N = s(0, 0).mul(4).add(s(-1, 0).add(s(1, 0)).add(s(0, -1)).add(s(0, 1)).mul(2)).add(s(-1, -1)).add(s(1, -1)).add(s(-1, 1)).add(s(1, 1)).div(16);
    return vec4(mix(same.at(p).rgb, wide, k), 1);
  })();
}

// ---- the film -----------------------------------------------------------------------------------

/** What a place is filmed on: what its darks and its lights are multiplied with, by colour. */
export interface Film { dark: Color; light: Color }
export const FILM: Film = { dark: new Color(0.90, 0.99, 1.13), light: new Color(1.05, 1.0, 0.93) };

/**
 * From light to what a screen can show. Greys go the way of the ACES curve, so a place is as bright and as dark as it was with it; colours do not. Its matrices took the colour out of everything on the
 * way: flames went from sand to cream, red to salmon. Here each colour has the curve to itself, which turns orange to yellow and then to white as it gets hotter, and a share of the old hue is held against
 * that (`HUE`), or it would end in lemon. `HEAT`: what is brighter than white paper gets a little brighter still, and `CROSS` lets the hottest let go of its colour.
 */
export const HUE = 0.32, HEAT = 1.4, CROSS = [0.02, 0.12, 2] as const, /** So that `Look.saturation` means what it meant under that curve: of what is dim, and of what glows. */ LESS = [0.9, 1] as const, /** And `Look.exposure`: what the clearer air round her has taken. */ LIFT = 1.035;
const curve = (v: N): N => { const x: N = v.div(0.6).toVar(); return saturate(x.mul(x.add(0.0245786)).sub(0.000090537).div(x.mul(x.mul(0.983729).add(0.432951)).add(0.238081))); }; // shader-ok: at least 0.238
export function tone(c: N): N {
  const l0: N = dot(c, LUMA).toVar(), l2: N = l0.mul(l0), hot: N = l2.div(l2.add(1.5)).mul(HEAT).add(1).toVar(), l: N = l0.mul(hot).toVar(); // shader-ok: brightness is never below nought
  const x: N = mix(c.mul(hot), vec3(l), l.div(l.add(CROSS[2])).mul(CROSS[1]).add(CROSS[0])).toVar(), p: N = curve(x).toVar(); // shader-ok: as above
  const top: N = max(x.r, max(x.g, x.b)).toVar(), low: N = min(x.r, min(x.g, x.b)).toVar(), pTop: N = max(p.r, max(p.g, p.b)).toVar(), pLow: N = min(p.r, min(p.g, p.b)).toVar();
  return mix(p, x.sub(low).div(max(top.sub(low), 1e-5)).mul(pTop.sub(pLow)).add(pLow), HUE);
}

/** Grain: in 255ths, everywhere (without it the dark air has steps), and more in the middle greys, where a film has it. */
const GRAIN = [1.5, 3.2] as const;

export interface Knobs { exposure: N; /** What the eye makes of it (eye.ts). */ eye: N; vignette: N; saturation: N; contrast: N; despair: N; flare: N; wash: N; time: N; dark: N; light: N }

/** The one place where light becomes colour: scatter, vignette, exposure, curve, the place's film, and what the game asks for. */
export function gradeNode(picture: Read, strayed: Read, k: Knobs): N {
  return Fn(() => {
    const p: N = uv(), c: N = picture.at(p).rgb.toVar();
    // What strays back into the fire it came from is held back, or a hearth is one white blot and has no tongues; a candle's halo is far below that.
    const back: N = strayed.at(p).rgb.toVar(), own: N = smoothstep(DIM, HOT, max(c.r, max(c.g, c.b))).toVar();
    c.assign(c.mul(own.mul(FLAME - TRACE).add(TRACE).oneMinus()).add(back.div(max(back.r, max(back.g, back.b)).max(0).mul(1.2).add(1)).mul(own.mul(0.7).oneMinus())));
    c.addAssign(vec3(1.0, 0.62, 0.3).mul(k.flare));
    const e: N = p.sub(0.5).mul(vec2(1.05, 1.15)), r2: N = dot(e, e).toVar();
    c.mulAssign(float(1).sub(saturate(r2.mul(k.vignette.add(k.despair.mul(1.6)).mul(2.2)))));
    const t: N = tone(max(c.mul(k.exposure.mul(k.eye).mul(LIFT)), vec3(0)).toVar()).toVar();
    // Cold shadows against warm light; the split is what makes the flames read as heat.
    t.mulAssign(mix(k.dark, k.light, smoothstep(0.02, 0.45, dot(t, LUMA))));
    t.assign(max(mix(vec3(dot(t, LUMA)), t, k.saturation.mul(smoothstep(0.1, 0.6, dot(t, LUMA)).mul(LESS[1] - LESS[0]).add(LESS[0])).mul(float(1).sub(k.despair.mul(0.75)))), 0));
    // A toe that lets go of the blacks, and the middle steeper.
    { const u: N = saturate(t).toVar(); t.assign(mix(t, u.mul(u).mul(float(3).sub(u.mul(2))).mul(0.72).add(u.mul(u).mul(0.28)), k.contrast)); }
    // Lamplight on the sill of a door, soft all the way out.
    const sill: N = saturate(r2.mul(2.4).oneMinus());
    t.addAssign(vec3(1.0, 0.5, 0.18).mul(sill.mul(sill)).mul(k.wash));
    // sRGB encoding by hand: the canvas is written as is.
    const lo: N = t.mul(12.92), hi: N = pow(max(t, 0.0031308), 1 / 2.4).mul(1.055).sub(0.055);
    const s: N = saturate(select(t.lessThanEqual(0.0031308), lo, hi)).toVar();
    const at: N = (screenCoordinate as N).xy.add(floor(k.time.mul(24).mod(16)).mul(5.588)).toVar(), grey: N = dot(s, LUMA).toVar();
    // Two throws of the dice, one against the other: no pattern, and most of them small.
    const grain: N = interleavedGradientNoise(at).sub(interleavedGradientNoise(at.yx.mul(1.37).add(47.3)));
    s.addAssign(grain.mul(grey.mul(grey.oneMinus()).mul(4 * GRAIN[1]).add(GRAIN[0]).div(255)));
    return vec4(s, 1);
  })();
}
export const film = (of: Color): N => uniform(of.clone());
