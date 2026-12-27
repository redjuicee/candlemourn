import { NearestFilter, RGBAFormat, UnsignedByteType, Vector2, type RenderTarget, type Texture } from 'three/webgpu';
import { Break, Fn, If, Loop, abs, acos, cos, cross, dot, float, floor, int, interleavedGradientNoise, ivec2, length, max, min, mix, saturate, screenCoordinate, select, sign, sin, smoothstep, sqrt, texture, textureLoad, uniform, vec2, vec3, vec4 } from '../tsl.ts';
import type { LightGrid } from '../lights.ts';
import type { Quality } from '../quality.ts';
import { coated, sharesNode } from '../shine.ts';
import type { Sky } from '../sky.ts';
import { TURN, type Eyes } from '../temporal.ts';
import type { Ladder } from './ladder.ts';
import { LUM, unpack, normalOf, type Told } from './gloss.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/** A target of the pipeline: its used part in pixels, and a reading by a place 0..1 of that part. */
export interface Sheet { readonly rt: RenderTarget; readonly px: N; readonly used: N; at(p: N): N }
/** What the pipeline lends these passes. */
export interface Picture {
  /** Colour and flags as the scene drew them, and what each surface told (gloss.ts). */ readonly scene: Sheet; readonly told: Texture; readonly effects: Sheet; readonly eyes: Eyes;
  readonly viewInv: N; readonly projScale: N; /** Metres to the floor in the middle. */ readonly middle: N; readonly aside: N;
  depthAt(p: N): N; viewPos(p: N): N; metres(d: N): N;
}

/** Metres about a point in which things shut it in, and how many slices of the half round are looked along in one picture. */
const REACH = 0.95, SLICES = 2;
/** How far something throws a contact shadow, metres: of the key light, and of a lamp. */
const KEYED = 0.8, LAMPED = 1.05;
/** Metres that depths are kept to in a byte, about the floor in the middle of the picture. */
const DEEP = 16;
/** How far a mirrored ray goes, metres, and beyond which roughness none is sent: there the surroundings say it as well. */
const FAR = 3.6, DULL = 0.74;
/** How rough standing water is, whatever it stands on. */
const GLASS = 0.07;

/**
 * What stands on what: three things that need to know what lies round a point of the picture, at half its size, each a little different in every picture, so that "over time" makes the whole of them.
 *
 * - *Shut in* (Jimenez and others' ground truth occlusion): along two slices through the eye, how high the horizon stands on either side, weighed as light falls on the surface. It dims what comes from
 *   all sides, the rest only faintly, and what a crevice throws back at itself has the surface's own colour.
 * - *Contact shadows*: short rays towards the moon or the sun and towards the two strongest lamps of the spot. Each takes away its own light and no other (`Told`).
 * - *Mirrored*: one ray a pixel off everything smooth, thrown by the roughness, through the depth. What it meets is read out of the last finished picture, and stands in place of what the
 *   surroundings had there, never on top of it.
 */
export class Ground {
  private readonly raw: Sheet; readonly soft: Sheet; private readonly rays: Sheet; private readonly kept: [Sheet, Sheet];
  private readonly wasRays: N; private readonly nowRays: N; private readonly lastPicture: N;
  /** The four pixels of a small one take turns. */ private readonly turn = uniform(new Vector2()) as N;
  /** How dull a thing may be to be asked what it mirrors, whether the second lamp has a contact shadow, how much is left of all of them, of the mirrored things, and how many slices are looked along: less while the card is behind (`joins`). */
  private readonly dull = uniform(DULL) as N; private readonly second = uniform(1) as N; private readonly touching = uniform(1) as N; private readonly shown = uniform(1) as N; private readonly slices = uniform(SLICES) as N;
  /** How strongly corners are dimmed, and how much of what stands behind a puddle is seen in it: the place's own (mood.ts). */
  readonly strength: N; readonly mirrored: N;
  /** Floors have a coat on them that no roughness here speaks of: wax, varnish, the damp of the river, a hundred years of boots. So a smooth floor shows as much as this of what stands on it, in place of as much
   * of itself, finer than it is rough underneath, and as if its relief were only that much of it. Everything else mirrors what the sums say. */
  readonly coat = uniform(0.4) as N; readonly fine = uniform(0.6) as N; readonly relief = uniform(0.4) as N;
  /** Lamps here are fires a foot or a yard wide and hang low: a corner sees less of them too. */ readonly near = uniform(0.75) as N;
  /** Metres that whatever stands before a ray is taken to be thick: a leg or a robe, and not a wall. */ readonly thick = uniform(0.30) as N;
  readonly passes: { name: string; node: N; to: Sheet }[] = [];
  /** The place of the last step in `passes`, whose target changes by turns. */ readonly mirrors: boolean;

  private readonly pic: Picture; private readonly q: Quality; private readonly sky: Sky; private readonly lights: LightGrid;

  constructor(pic: Picture, q: Quality, sky: Sky, lights: LightGrid, sheet: (share: number, options: object) => Sheet, strength: N, mirrored: N) {
    this.pic = pic; this.q = q; this.sky = sky; this.lights = lights; this.strength = strength; this.mirrored = mirrored; this.mirrors = q.glossSteps > 0;
    const bytes = { type: UnsignedByteType, format: RGBAFormat }, half = 0.5, some = this.mirrors ? half : 0;
    this.raw = sheet(half, { ...bytes, minFilter: NearestFilter, magFilter: NearestFilter }); this.soft = sheet(half, bytes);
    this.rays = sheet(some, { ...bytes, minFilter: NearestFilter, magFilter: NearestFilter }); this.kept = [sheet(some, bytes), sheet(some, bytes)];
    this.nowRays = texture(this.kept[0].rt.texture as Texture); this.wasRays = texture(this.kept[1].rt.texture as Texture); this.lastPicture = texture(this.kept[1].rt.texture as Texture);
    this.passes.push({ name: 'ground', node: this.groundNode(), to: this.raw }, { name: 'ground blur', node: this.softNode(), to: this.soft });
    if (this.mirrors) this.passes.push({ name: 'mirrored', node: this.raysNode(), to: this.rays }, { name: 'mirrored over time', node: this.keptNode(), to: this.kept[0] });
  }
  /** Before the passes of a picture: which of the two histories is written, and the last finished picture. */
  begin(side: number, last: Texture): Sheet {
    const now = this.kept[side as 0 | 1], n = this.pic.eyes.drawn & 3;
    this.nowRays.value = now.rt.texture; this.wasRays.value = this.kept[(side ^ 1) as 0 | 1].rt.texture; this.lastPicture.value = last; (this.turn.value as Vector2).set(n & 1, (n === 1 || n === 2) ? 1 : 0);
    return now;
  }
  /** What goes while the card is behind (ladder.ts): dull things and the second lamp's shadow first, then all that is mirrored and every contact shadow, over a third of a second. */
  joins(ladder: Ladder, mirrored: readonly { skip?: boolean }[]) {
    if (this.mirrors) ladder.add('reflect', 2, (l) => { this.dull.value = l ? 0.42 : DULL; for (const p of mirrored) p.skip = l > 1; }, (k) => { this.shown.value = k; });
    ladder.add('contact', 2, (l) => { this.second.value = l ? 0 : 1; }, (k) => { this.touching.value = k; });
    ladder.add('occlusion', 1, (l) => { this.slices.value = l ? 1 : SLICES; });
  }

  /** Metres to a point, as `soft` keeps them in a byte. */
  deepOf(z: N): N { return saturate(this.pic.middle.sub(z).div(DEEP).add(0.5)); }

  // ---- what all of them ask --------------------------------------------------------------------
  private dice(x: number, y: number): N { return interleavedGradientNoise((screenCoordinate as N).xy.add(TURN).add(vec2(x, y))); }
  private toldAt(i: N): N { return textureLoad(this.pic.told, i) as N; }
  /** The pixel of the whole picture that a small one speaks for, as a place 0..1. */
  private spot(turns: boolean): N { const { px } = this.pic.scene, i: N = floor((screenCoordinate as N).xy).mul(2); return (turns ? i.add(this.turn) : i).add(0.5).min(px.sub(0.5)).div(px); } // shader-ok: a picture has pixels
  private pixel(p: N): N { return ivec2(p.clamp(0, 0.99999).mul(this.pic.scene.px).floor()); }
  /** From before the camera to a place in the picture. */
  private on(Q: N): N { const { aside } = this.pic; return Q.xy.div(max(Q.z.negate(), 0.1)).sub(aside.zw).div(aside.xy); } // shader-ok: the width of the lens
  /** A direction of the world as the camera has it, and back. */
  private seenWay(d: N): N { return this.pic.viewInv.transpose().mul(vec4(d, 0)).xyz; }
  private worldWay(d: N): N { return this.pic.viewInv.mul(vec4(d, 0)).xyz; }

  /** Whether something lies flat, by which way it looks; and that way with the relief of a floor filled up by what lies on it. */
  private isFloor(n: N): N { return smoothstep(0.80, 0.93, dot(n, this.up())); }
  private up(): N { return this.seenWay(vec3(0, 1, 0)); }
  private calmed(n: N, flat: N, wet: N): N { const m: N = mix(n, this.up(), flat.mul(this.relief.mul(wet.mul(0.5).oneMinus()).oneMinus())).toVar(); return m.div(max(length(m), 0.1)); }

  // ---- shut in, and contact shadows ------------------------------------------------------------
  /** How much of a light along `way` is hidden from `P` by something at most `far` metres off. */
  private hidden(P: N, way: N, far: N, dice: N, bias: N): N {
    const STEPS = this.q.contactSteps, out: N = float(0).toVar();
    Loop({ start: int(0), end: int(STEPS), type: 'int', condition: '<', name: 'touch' }, ({ touch }: N) => {
      const s: N = float(touch).add(dice).div(STEPS).toVar(), Q: N = P.add(way.mul(far.mul(s.mul(s).mul(0.6).add(s.mul(0.4))))).toVar(), at: N = this.on(Q).toVar(); // shader-ok: a count
      If(at.x.lessThan(0).or(at.y.lessThan(0)).or(at.x.greaterThan(1)).or(at.y.greaterThan(1)), () => { Break(); });
      const under: N = Q.z.negate().sub(this.pic.metres(this.pic.depthAt(at))).toVar();
      // What lies far before the ray only hides it from the camera and not from the light.
      If(under.greaterThan(bias).and(under.lessThan(s.mul(0.20).add(this.thick))), () => { out.assign(smoothstep(0.55, 1, s).oneMinus()); Break(); });
    });
    return out;
  }

  private groundNode(): N {
    const { pic, sky, lights } = this, STEPS = this.q.aoSteps;
    return Fn(() => {
      const p: N = this.spot(false).toVar(), i: N = this.pixel(p).toVar(), d: N = pic.depthAt(p).toVar(), out: N = vec4(1, 1, 1, 0).toVar();
      If(d.lessThan(1), () => {
        const P: N = pic.viewPos(p).toVar(), V: N = P.negate().div(max(length(P), 0.1)).toVar(), it: Told = unpack(this.toldAt(i).toVar()), n: N = it.n, d1: N = this.dice(0, 0).toVar(), d2: N = this.dice(37, 11).toVar();
        const wide: N = pic.projScale.mul(REACH).div(max(P.z.negate(), 0.1)).toVar(), shape: N = vec2(pic.scene.px.y.div(pic.scene.px.x), -1), open: N = float(0).toVar(); // shader-ok: a picture has pixels
        for (let k = 0; k < SLICES; k++) { const slice = () => {
          const a: N = d1.add(k).mul(Math.PI / SLICES).toVar(), o: N = vec2(cos(a), sin(a)).toVar(), D: N = vec3(o, 0), flat: N = D.sub(V.mul(dot(D, V))).toVar(), axis: N = cross(D, V).toVar(); axis.divAssign(max(length(axis), 1e-3));
          const pn: N = n.sub(axis.mul(dot(n, axis))).toVar(), l: N = max(length(pn), 1e-3).toVar(), cn: N = saturate(dot(pn, V).div(l)).toVar(), g: N = sign(dot(flat, pn)).mul(acos(cn)).toVar(), sg: N = sin(g).toVar();
          for (const side of [1, -1] as const) {
            const low: N = cos(g.add(side * Math.PI / 2)).toVar(), high: N = low.toVar();
            for (let s = 0; s < STEPS; s++) {
              const t: N = d2.add(s).div(STEPS).toVar(), v: N = pic.viewPos(p.add(o.mul(shape).mul(t.mul(t).mul(wide).add(float(1.5).div(pic.scene.px.y)).mul(side)))).sub(P).toVar(), far2: N = dot(v, v).toVar(); // shader-ok: a count
              const c: N = dot(v, V).div(max(sqrt(max(far2, 0)), 1e-3)), w: N = saturate(float(1.25).sub(far2.mul(1.25 / (REACH * REACH))));
              high.assign(max(high, mix(low, c, w)));
            }
            const h: N = acos(high.clamp(-1, 1)).mul(side).toVar();
            open.addAssign(l.mul(cn.add(h.mul(2).mul(sg)).sub(cos(h.mul(2).sub(g)))).mul(0.25));
          }
        }; if (k) If(this.slices.greaterThan(k), slice); else slice(); }
        out.x.assign(saturate(open.div(this.slices))); // shader-ok: one at least

        // A hand's breadth off the surface, or it stands in its own way.
        const grain: N = P.z.negate().mul(abs(pic.aside.y)).div(pic.scene.px.y).toVar(), from: N = P.add(n.mul(grain.mul(1.2).add(0.006))).toVar(), bias: N = grain.mul(1.1).add(0.012).toVar(); // shader-ok: a picture has pixels
        if (sky.key) If(it.key.mul(this.touching).greaterThan(0.04), () => { const L: N = this.seenWay(sky.direction).toVar(); If(dot(L, n).greaterThan(0.02), () => { out.y.assign(this.hidden(from, L, float(KEYED), d1, bias).mul(0.92).mul(this.touching).oneMinus()); }); });
        // Nobody stands in the light of what they carry, least of all she.
        If(it.lamps.mul(this.touching).greaterThan(0.06).and((textureLoad(pic.scene.rt.texture, i) as N).a.greaterThan(0.5)), () => {
          const here: N = pic.viewInv.mul(vec4(P, 1)).xyz.toVar(), nw: N = this.worldWay(n).toVar(), all: N = float(0).toVar(), one: N = vec4(0).toVar(), two: N = vec4(0).toVar();
          lights.forEach(here, { limit: 5, characters: true, facing: (l) => dot(l, nw).greaterThan(0) }, (l, light) => {
            const e: N = dot(light, LUM).mul(dot(l, nw)).div(max(length(l), 0.05)).toVar(); all.addAssign(e);
            If(e.greaterThan(one.w), () => { two.assign(one); one.assign(vec4(l, e)); }).ElseIf(e.greaterThan(two.w), () => { two.assign(vec4(l, e)); });
          });
          const dark: N = float(0).toVar(), ask = (L: N, dice: N) => { const far: N = max(length(L.xyz), 0.05).toVar(); dark.addAssign(this.hidden(from, this.seenWay(L.xyz).div(far), min(float(LAMPED), far.sub(0.45).max(0.02)), dice, bias).mul(L.w)); };
          If(one.w.greaterThan(1e-4), () => { ask(one, d2); });
          If(two.w.mul(this.second).greaterThan(all.mul(0.18).add(1e-4)), () => { ask(two, d1); });
          out.z.assign(dark.div(max(all, 1e-4)).mul(0.72).mul(this.touching).oneMinus()); // a fire is wide, and some of it always looks round the edge
        });
        out.w.assign(this.deepOf(P.z.negate()));
      });
      return out;
    })();
  }
  /** Eight neighbours on a turned ring, as far as they lie as deep: the four nearest for shadows, all of them for corners. */
  private softNode(): N {
    return Fn(() => {
      const i: N = ivec2((screenCoordinate as N).xy).toVar(), most: N = ivec2(this.raw.px.sub(1)).toVar(), c: N = (textureLoad(this.raw.rt.texture, i) as N).toVar(), sum: N = c.xyz.toVar(), w: N = vec2(1).toVar();
      ([[-1, 0], [0, -1], [1, 0], [0, 1], [-2, 1], [2, -1], [1, 2], [-1, -2]] as const).forEach(([x, y], k) => {
        const s: N = (textureLoad(this.raw.rt.texture, i.add(ivec2(x, y)).clamp(ivec2(0), most)) as N).toVar(), g: N = max(float(1).sub(abs(s.w.sub(c.w)).mul(DEEP * 2.2)), 0).toVar();
        sum.x.addAssign(s.x.mul(g)); w.x.addAssign(g); if (k < 4) { const q: N = g.mul(0.5); sum.yz.addAssign(s.yz.mul(q)); w.y.addAssign(q); }
      });
      return vec4(sum.x.div(w.x), sum.yz.div(w.y), c.w); // shader-ok: its own weight is in both
    })();
  }

  // ---- mirrored --------------------------------------------------------------------------------
  /** A light, or the lack of one, in a byte a colour: its root, or the dark ones would go in steps. */
  private code(c: N): N { const a: N = abs(c).toVar(); return sign(c).mul(sqrt(a.div(a.add(1)))).mul(0.5).add(0.5); } // shader-ok: neither part is below nought
  private plain(k: N): N { const s: N = k.mul(2).sub(1).toVar(), a: N = min(s.mul(s), 0.98).toVar(); return sign(s).mul(a.div(a.oneMinus())); } // shader-ok: held under one

  /** `x`: how much stands in for what the surroundings had; `y`: how wet. */
  private raysNode(): N {
    const { pic, sky, lights } = this, STEPS = this.q.glossSteps;
    return Fn(() => {
      const p: N = this.spot(true).toVar(), i: N = this.pixel(p).toVar(), d: N = pic.depthAt(p).toVar(), out: N = vec4(0.5, 0.5, 0.5, 0).toVar();
      const it: Told = unpack(this.toldAt(i).toVar()), seen: N = (textureLoad(pic.scene.rt.texture, i) as N).toVar(), wet: N = saturate(seen.a.sub(1)).toVar(); it.rough.assign(mix(it.rough, GLASS, wet));
      If(d.lessThan(1).and(it.rough.lessThan(this.dull)).and(seen.a.greaterThan(0.5)), () => {
        const P: N = pic.viewPos(p).toVar(), V: N = P.negate().div(max(length(P), 0.1)).toVar(), floor_: N = this.isFloor(it.n).toVar(), n: N = this.calmed(it.n, floor_, wet).toVar(), a: N = it.rough.mul(mix(float(1), this.fine, floor_)).pow2().toVar(), u: N = this.dice(3, 29).toVar(), v: N = this.dice(53, 7).mul(0.8).toVar();
        // One facet of all that the camera sees of so rough a surface (Dupuy and Benyoub's way), without the widest fifth of them.
        const T: N = select(abs(n.y).lessThan(0.99), vec3(n.z, 0, n.x.negate()), vec3(0, n.z, n.y.negate())).toVar(); T.divAssign(max(length(T), 1e-3)); const B: N = cross(n, T).toVar();
        const e: N = vec3(dot(V, T).mul(a), dot(V, B).mul(a), max(dot(V, n), 0.02)).toVar(); e.divAssign(max(length(e), 1e-3));
        const z: N = v.oneMinus().mul(e.z.add(1)).sub(e.z).toVar(), r: N = sqrt(max(float(1).sub(z.mul(z)), 0)), turn: N = u.mul(Math.PI * 2).toVar(), c: N = vec3(r.mul(cos(turn)), r.mul(sin(turn)), z).add(e).toVar(), m: N = vec3(c.xy.mul(a), max(c.z, 1e-3)).toVar();
        m.divAssign(max(length(m), 1e-3)); const H: N = T.mul(m.x).add(B.mul(m.y)).add(n.mul(m.z)).toVar(), way: N = H.mul(dot(V, H).mul(2)).sub(V).toVar();
        out.w.assign(1);
        If(dot(way, n).greaterThan(0.02), () => {
          const roll: N = this.dice(71, 83).toVar(), far: N = mix(float(FAR), float(FAR * 0.6), it.rough.mul(1.6).min(1)).toVar(), before: N = float(-0.05).toVar(), was: N = p.toVar(), from: N = P.add(n.mul(0.012)).toVar(), met: N = vec4(0).toVar();
          Loop({ start: int(0), end: int(STEPS), type: 'int', condition: '<', name: 'glass' }, ({ glass }: N) => {
            const s: N = float(glass).add(roll).div(STEPS).toVar(), t: N = s.mul(s).mul(0.75).add(s.mul(0.25)).mul(far).add(0.02).toVar(), Q: N = from.add(way.mul(t)).toVar(), at: N = this.on(Q).toVar(); // shader-ok: a count
            If(at.x.lessThan(0).or(at.y.lessThan(0)).or(at.x.greaterThan(1)).or(at.y.greaterThan(1)).or(Q.z.greaterThan(-0.2)), () => { Break(); });
            const under: N = Q.z.negate().sub(pic.metres(pic.depthAt(at))).toVar();
            If(under.greaterThan(0.02).and(under.lessThan(s.mul(0.40).add(0.10))), () => {
              const spot: N = mix(at, was, saturate(under.div(max(under.sub(min(before, 0)), 0.01)))).toVar();
              // The ray comes from below, and the picture knows most things from above: a table's top is not what is mirrored under it, and the ray goes on.
              If(dot(normalOf(this.toldAt(this.pixel(spot)).toVar()), way).lessThan(0.12), () => { met.assign(vec4(spot, s, t)); Break(); });
            });
            before.assign(under); was.assign(at);
          });
          If(met.w.greaterThan(0), () => {
            const cut: N = met.xy, s: N = met.z, its: N = pic.viewPos(cut).toVar(), then: N = this.before(its).toVar(), inside: N = min(min(cut.x, cut.y), min(cut.x.oneMinus(), cut.y.oneMinus()));
            const light: N = select(pic.eyes.old.greaterThan(0), this.lastPicture.sample(then).level(0).rgb, pic.scene.at(cut).rgb).add(max(pic.effects.at(then).rgb, 0)).toVar();
            light.assign(min(light, mix(float(8), float(2.5), smoothstep(0.1, 0.45, it.rough))));
            const here: N = pic.viewInv.mul(vec4(P, 1)).xyz, rr: N = it.rough.mul(it.rough), glassy: N = n.mul(max(dot(V, n), 0).mul(2)).sub(V), had: N = sky.around.glimpse(here, this.worldWay(mix(glassy, n, rr.mul(rr))), it.rough, sky, this.q.fullLighting ? lights : null);
            // Standing water is dark by itself, and what stands in it takes the place of what it is painted with; so it does on a floor's coat.
            out.xyz.assign(this.code(light.sub(mix(had, seen.rgb, max(wet, floor_))).mul(smoothstep(0, 0.05, inside)).mul(smoothstep(0.75, 1, s).oneMinus()))); out.w.assign(met.w.div(FAR).mul(0.9).add(0.05));
          });
        });
      });
      return out;
    })();
  }
  /** Where the last picture had a point that the camera sees now, 0..1. */
  private before(Q: N): N { const c: N = this.pic.eyes.back.mul(vec4(Q, 1)).toVar(); return c.xy.div(max(c.w, 0.1)).mul(vec2(0.5, -0.5)).add(0.5); }

  /** The rays about a pixel, and those of the pictures before. A mirrored thing does not stand where the floor does: it moves with the camera as something as far behind it as it stands before it. */
  private keptNode(): N {
    const { pic } = this, { eyes } = pic;
    return Fn(() => {
      const i: N = ivec2((screenCoordinate as N).xy).toVar(), most: N = ivec2(this.rays.px.sub(1)).toVar(), c: N = (textureLoad(this.rays.rt.texture, i) as N).toVar(), sum: N = vec3(0).toVar(), sq: N = vec3(0).toVar(), w: N = float(0).toVar(), deep: N = float(0).toVar();
      for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
        const s: N = (x || y ? (textureLoad(this.rays.rt.texture, i.add(ivec2(x, y)).clamp(ivec2(0), most)) as N).toVar() : c), k: N = s.w.greaterThan(0.01).select(x && y ? 0.6 : x || y ? 0.8 : 1, 0).toVar(), l: N = this.plain(s.xyz).toVar();
        sum.addAssign(l.mul(k)); sq.addAssign(l.mul(l).mul(k)); w.addAssign(k); deep.addAssign(s.w.mul(k));
      }
      const out: N = vec4(0.5, 0.5, 0.5, 0).toVar();
      If(w.greaterThan(0.5), () => {
        const mean: N = sum.div(w).toVar(), dev: N = sqrt(max(sq.div(w).sub(mean.mul(mean)), 0)).toVar(), p: N = this.spot(false).toVar(), P: N = pic.viewPos(p).toVar(), it: Told = unpack(this.toldAt(this.pixel(p)).toVar()); // shader-ok: more than half
        const smooth: N = smoothstep(0.42, 0.16, it.rough), then: N = this.before(P.mul(deep.div(w).mul(FAR).mul(smooth).div(max(length(P), 0.1)).add(1))).toVar(), old: N = this.of(this.wasRays, then).toVar(); // shader-ok: more than half
        const was: N = this.plain(old.xyz).toVar(), held: N = eyes.held.greaterThan(0.5), keep: N = mix(min(eyes.old, mix(float(0.90), float(0.84), smooth)), eyes.old, eyes.held).mul(old.w.greaterThan(0.5).select(1, 0)).toVar();
        If(then.x.lessThan(0).or(then.y.lessThan(0)).or(then.x.greaterThan(1)).or(then.y.greaterThan(1)), () => { keep.assign(0); });
        const wide: N = dev.mul(1.4).add(0.02), mine: N = select(held, was, was.clamp(mean.sub(wide), mean.add(wide)));
        out.assign(vec4(this.code(mix(mean, mine, keep)).add(this.dice(19, 67).sub(0.5).div(255)), select(c.w.greaterThan(0.01), 1, 0)));
      });
      return out;
    })();
  }

  /** Whichever of the two histories, at a place 0..1. */
  private of(rays: N, p: N): N { const { used } = this.kept[0]; return rays.sample(min(p.mul(used.xy), used.zw)).level(0); }

  // ---- laid on the picture ---------------------------------------------------------------------
  /** `c`: the light of a pixel, changed here. `it`: what it told. `dim`: x shut in, y the key light, z lamps, each 1 where nothing stands. `z`: metres to it. */
  shade(c: N, it: Told, dim: N) {
    // What a corner throws back at itself: dark red wax keeps its red in there, and pale stone stays lighter (Jimenez's fit).
    const open: N = max(dim.x, 0.02).pow(this.strength.mul(1.45)).toVar(), own: N = saturate(c.div(max(max(c.x, max(c.y, c.z)), 1e-4))).mul(0.42).toVar(), all: N = max(vec3(open), open.mul(own.mul(2.7552).add(0.6903)).add(open.mul(open).mul(own.mul(-4.7951).add(0.6417))).add(open.mul(open).mul(open).mul(own.mul(2.0404).sub(0.3324)))).min(1).toVar(); // shader-ok: strength is a fixed number above nought
    const shut: N = open.oneMinus().toVar(), straight: N = it.key.mul(dim.y).mul(shut.mul(0.25).oneMinus()).add(it.lamps.mul(dim.z).mul(shut.mul(this.near).oneMinus())).toVar(), rest: N = float(1).sub(it.around).sub(it.key).sub(it.lamps).max(0);
    c.mulAssign(all.mul(it.around).add(straight).add(rest));
  }
  /** What is mirrored in it: as much as the material mirrors of its surroundings, with the same sums. */
  mirror(c: N, it: Told, p: N, P: N, alpha: N) {
    if (!this.mirrors) return;
    const wet: N = saturate(alpha.sub(1)).toVar(); it.rough.assign(mix(it.rough, GLASS, wet));
    If(it.rough.lessThan(this.dull).and(alpha.greaterThan(0.5)), () => {
      const facing: N = saturate(dot(it.n, P.negate()).div(max(length(P), 0.1))), share: N = sharesNode(it.rough, facing).toVar();
      const s: N = this.of(this.nowRays, p).toVar(), k: N = mix(share.x.mul(it.mirrors).add(share.y), this.coat.mul(coated(it.rough)), this.isFloor(it.n)).mul(smoothstep(this.dull.sub(0.08), this.dull, it.rough).oneMinus()).toVar();
      c.assign(max(c.add(this.plain(s.xyz).mul(mix(k, this.mirrored, wet)).mul(this.shown)), 0));
    });
  }
}
