import { AnalyticLightNode, DataTexture, Light, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RGBFormat, UnsignedInt5999Type, Vector3, Vector4 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { JobId } from '../game/data/jobs.ts';
import { AreaId, PLACE_KEYS } from '../game/ids.ts';
import { tonight } from '../game/weather.ts';
import { arrive } from './arrive.ts';
import { EDGE, SHARPEST, STEPS, TEXELS, WIDE, blend, faceDirs, harmonics, unpacked, was, type Surround } from './aroundsums.ts';
import type { LightGrid } from './lights.ts';
import type { Quality } from './quality.ts';
import type { Sky } from './sky.ts';
import { northern } from './weather.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const { abs, dot, float, length, mix, normalWorld, positionWorld, renderGroup, saturate, select, sin, smoothstep, texture, uniform, vec2, vec3, vec4 } = TSL as N;

/**
 * The light of the surroundings: what comes to a surface from everywhere that is no lamp, no moon and no sun, by direction. Pictures of all that is round a spot are taken out of the game itself, with a
 * sky of our own over them (tools/around/), one or two for each place, and packed into 22 KB each. From them a surface gets
 *
 * - what falls on it, by which way it looks: nine numbers a colour, blended by the processor, no reading;
 * - what it mirrors, by its roughness: one reading of one small texture (96 across, five levels, 65 KB). Two states of a place, night and morning, are blended by the processor into that one texture whenever
 *   the hour moves on, so the card never reads twice;
 * - what lamps throw back up off the floor, and how open the spot is: one reading of 28 by 28 numbers that lights.ts fills each frame.
 *
 * How bright it is, and in what colour, is still `Sky.night` and `Sky.tint` (mood.ts): floors and the two sides of a wall that one sees get in sum what they had when the night was one colour.
 */
const GOES_ON = 1 / 64;
/** What a job's surroundings are called, by JobId; the Sea Gate lies on the river. */
const JOBS: Readonly<Record<number, string>> = { [JobId.Toll]: 'toll', [JobId.Quarry]: 'quarry', [JobId.Orchard]: 'orchard', [JobId.Gate]: 'weir', [JobId.Wake]: 'wake', [JobId.Home]: 'road', [JobId.Notice]: 'notice' };
/** What the floor gives back of a lamp's light, by place: old stone, wet setts, stubble, boards, snow; and the jobs' (`JOBS`). */
const SOIL: Readonly<Record<string, readonly [number, number, number]>> = { abbey: [0.17, 0.135, 0.105], weir: [0.12, 0.115, 0.09], field: [0.21, 0.155, 0.075], school: [0.16, 0.14, 0.115], snow: [0.50, 0.53, 0.58], home: [0.20, 0.13, 0.08], toll: [0.16, 0.13, 0.08], quarry: [0.24, 0.22, 0.19], orchard: [0.13, 0.13, 0.06], wake: [0.12, 0.12, 0.06], road: [0.15, 0.14, 0.12], notice: [0.17, 0.135, 0.105] };
/** How far, in the units of a direction, what hangs over a roofed place slides while one walks along under it, and metres from one bay of the vault to the next: a wet floor shows it. */
const NEAR: Readonly<Record<string, number>> = { abbey: 0.42, notice: 0.42, home: 0.7, quarry: 0.12, weir: 0.10 }, BAY = 12;

/** What brings the picture round a body to one on the average and to no colour, for a light that has its own; and pi, because that light is not divided by it. */
const OWN = vec3(...was(0, 1, 0).map((v) => Math.PI / v));

export const placeAround = (area: number, job: number) => JOBS[job] ?? PLACE_KEYS[area] ?? 'abbey';
export const fileAround = (place: string) => `around/${place}.bin`;

export class Around {
  /** Level by level, nine bits a colour and five for all three. */
  readonly tex: DataTexture;
  private readonly bits = new Uint32Array(TEXELS);
  private readonly sh = Array.from({ length: 7 }, () => (uniform(new Vector4()) as N).setGroup(renderGroup));
  private readonly soil = (uniform(new Vector3(0.16, 0.13, 0.10)) as N).setGroup(renderGroup); private readonly near = (uniform(0) as N).setGroup(renderGroup);
  private readonly kept = new Map<string, Surround[]>(); private place = 'abbey';
  private from: Surround; private to: Surround; private done = NaN;
  private readonly plain: Surround;

  constructor() {
    let at = 0; const levels = [];
    for (let l = 0; l < STEPS; l++) { const n = WIDE >> l; levels.push({ data: this.bits.subarray(at, at + n * n), width: n, height: n }); at += n * n; }
    const t = this.tex = new DataTexture(levels[0]!.data, WIDE, WIDE, RGBFormat, UnsignedInt5999Type);
    t.mipmaps = levels as never; t.generateMipmaps = false; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.colorSpace = NoColorSpace; t.name = 'surroundings';
    this.plain = this.from = this.to = flat(); this.hold(this.plain, this.plain, 0);
  }

  /** Fetches the place's own, and behind it the house's (unless it is the Notice, where nobody goes home), which is waited for only if `whole`: until it is here the house has one light from all sides, as it used to. */
  async load(place: string, house: boolean, whole: boolean) {
    this.place = place;
    const read = async (p: string) => { const b = await arrive(`./assets/${fileAround(p)}`); if (b) this.kept.set(p, unpacked(new Uint8Array(b))); }, own = read(place), later = house ? read('home').catch((e: unknown) => { console.warn('no surroundings for the house', e); }) : null;
    await own; if (whole) await later;
    this.show(false, 0);
  }
  /** One state of a place and no other, for something that has its own (the yard): out of what `other` has fetched, or fetched into it. Until it is here there is one light from all sides. */
  async stay(other: Around, place: string) {
    if (!other.kept.has(place)) { const b = await arrive(`./assets/${fileAround(place)}`); if (b) other.kept.set(place, unpacked(new Uint8Array(b))); }
    const a = other.kept.get(place)?.[0]; if (a) this.hold(a, a, 0);
  }
  /** Once a frame. `later`: how far it is on the way from the place's first state to its `other` (dawn, dusk; in the Notice the porch and the road), 0..1. */
  show(home: boolean, later: number, other = 1) {
    const p = home ? 'home' : this.place, all = this.kept.get(p), a = all?.[0] ?? this.plain, b = all?.[other] ?? a, s = SOIL[p] ?? SOIL['abbey']!;
    (this.soil.value as Vector3).set(s[0], s[1], s[2]); this.near.value = NEAR[p] ?? 0;
    const k = b === a ? 0 : Math.max(0, Math.min(1, later));
    if (a === this.from && b === this.to && (Math.abs(k - this.done) < GOES_ON && k !== 0 && k !== 1 || k === this.done)) return;
    this.hold(a, b, k);
  }
  private hold(a: Surround, b: Surround, k: number) {
    this.from = a; this.to = b; this.done = k;
    blend(a.light, b.light, k, this.bits); this.tex.needsUpdate = true;
    const p = a.sh, q = b.sh;
    for (let i = 0; i < 7; i++) { const o = i * 4; (this.sh[i].value as Vector4).set(p[o]! + (q[o]! - p[o]!) * k, p[o + 1]! + (q[o + 1]! - p[o + 1]!) * k, p[o + 2]! + (q[o + 2]! - p[o + 2]!) * k, i < 6 ? p[o + 3]! + (q[o + 3]! - p[o + 3]!) * k : 0); }
  }

  /** What falls on a surface that looks along `n`, in units of the night light. */
  falls(n: N): N {
    const [r, g, b, r2, g2, b2, c] = this.sh, one: N = vec4(n, 1).toVar(), two: N = vec4(n.x.mul(n.y), n.y.mul(n.z), n.z.mul(n.z), n.z.mul(n.x)).toVar();
    return vec3(dot(r, one), dot(g, one), dot(b, one)).add(vec3(dot(r2, two), dot(g2, two), dot(b2, two))).add(c.xyz.mul(n.x.mul(n.x).sub(n.y.mul(n.y)))).max(0);
  }
  /** The same on the average of all ways a surface can look. */
  mean(): N { const [r, g, b, r2, g2, b2] = this.sh; return vec3(r.w, g.w, b.w).add(vec3(r2.z, g2.z, b2.z).div(3)); }
  /** What comes from around `d`, a direction of any length, as wide as a surface of this roughness sees it: the same as `placeOf` in aroundsums.ts, and one reading. */
  mirrored(d: N, rough: N): N {
    const q: N = d.div(abs(d.x).add(abs(d.y)).add(abs(d.z)).max(1e-4)).toVar(), fold: N = vec2(abs(q.z).oneMinus().mul(select(q.x.lessThan(0), -1, 1)), abs(q.x).oneMinus().mul(select(q.z.lessThan(0), -1, 1)));
    return (texture(this.tex, select(q.y.lessThan(0), fold, q.xz).mul(0.5 - EDGE).add(0.5)) as N).level(saturate(rough.sub(SHARPEST)).mul((STEPS - 1) / (1 - SHARPEST))).rgb;
  }
  /** As a light of the scene, in place of one colour from all sides. */
  light(sky: Sky, lights: LightGrid | null, q: Quality): AroundLight { return new AroundLight(this, sky, q.fullLighting ? lights : null); }

  /** What the spot at `p` in the world has round it, before any direction is asked for: how much night there is, what comes up off the floor, how open it is. */
  private spot(p: N, sky: Sky, lights: LightGrid | null) {
    const room: N = lights ? lights.room(p).toVar() : null, far: N = smoothstep(5, 19, length(p.xz.sub(sky.focus)));
    // Off the floor under the lamps, warm from below: most on what looks down, a little on everything.
    return { much: vec3(sky.tint).mul(sky.night).mul(mix(float(1), 0.42, far)).toVar() as N, back: room ? room.rgb.mul(this.soil).toVar() as N : null, open: room ? saturate(room.a).toVar() as N : null,
      lights3: tonight.area === AreaId.Snow && tonight.id === 2 ? northern(p.xz, sky.clock).toVar() as N : null };
  }
  /** What comes to `p` along `d`, as wide as this roughness sees it. `own`: a light that only bodies have. */
  private comes(p: N, d: N, rough: N, { much, back, open, lights3 }: ReturnType<Around['spot']>, own: N): N {
    const way: N = d.toVar(), hangs: N = saturate(way.y.mul(2)).toVar();
    // What is over a roof's floor is near, so it slides past as one walks: in bays, by the place itself and not by the camera.
    const all: N = this.mirrored(way.add(vec3(sin(p.x.mul(Math.PI * 2 / BAY)), 0, sin(p.z.mul(Math.PI * 2 / BAY))).mul(this.near).mul(hangs)), rough).toVar(), seen: N = all.mul(much).toVar();
    // The light that only bodies have (characters.ts) is mirrored in the same picture, or steel under it would be grey paint.
    // Of its colour it takes less: steel stays steel over stubble.
    if (own) { const its: N = all.mul(OWN).toVar(); seen.addAssign(mix(vec3(dot(its, vec3(0.3, 0.5, 0.2))), its, 0.4).mul(own)); }
    if (open) seen.mulAssign(mix(float(1), open, hangs)); if (lights3) seen.addAssign(lights3.mul(hangs)); if (back) seen.addAssign(back.mul(saturate(way.y.mul(1.6).add(0.45)).oneMinus()));
    return seen.mul(1 / Math.PI);
  }
  /** The same for a pass over the whole picture, which knows a point only by its depth (post/ground.ts). */
  glimpse(p: N, d: N, rough: N, sky: Sky, lights: LightGrid | null): N { return this.comes(p, d, rough, this.spot(p, sky, lights), null); }

  /** Into the sums of a material: three.js's own lighting models, shine.ts and cheap.ts take it the same way. */
  pour(builder: N, sky: Sky, lights: LightGrid | null) {
    const p: N = positionWorld, n: N = normalWorld, own: N = builder.material?.userData.mirrors ?? null, it = this.spot(p, sky, lights), { much, back, open, lights3 } = it;
    const all: N = this.falls(n).mul(much).toVar(); if (open) all.mulAssign(open.mul(0.20).add(0.84));
    if (lights3) all.addAssign(lights3.mul(n.y.mul(0.4).add(0.6)));
    if (back) all.addAssign(back.mul(float(0.55).sub(n.y.mul(0.45))));
    builder.context.irradiance.addAssign(all);
    builder.context.lightingModel.indirectRadiance((d: N, rough: N) => this.comes(p, d, rough, it, own), builder);
  }
  dispose() { this.tex.dispose(); }
}

/** All round as bright as the night was on a surface looking that way: while nothing has been fetched, and while developing without the files. */
function flat(): Surround {
  const { dirs, solid } = faceDirs(12), L = new Float64Array(dirs.length), light = new Float32Array(TEXELS * 3), c = was(0, 1, 0);
  for (let i = 0; i < solid.length; i++) L.set(was(dirs[i * 3]!, dirs[i * 3 + 1]!, dirs[i * 3 + 2]!), i * 3);
  for (let i = 0; i < TEXELS; i++) light.set(c, i * 3);
  return { sh: harmonics(dirs, solid, L), light };
}

export class AroundLight extends Light {
  readonly isAroundLight = true; readonly around: Around; readonly sky: Sky; readonly lights: LightGrid | null;
  constructor(around: Around, sky: Sky, lights: LightGrid | null) { super(0xffffff, 1); this.around = around; this.sky = sky; this.lights = lights; }
}
class AroundNode extends (AnalyticLightNode as N) {
  static get type() { return 'AroundNode'; }
  setup(builder: N) { const l = this.light as AroundLight; l.around.pour(builder, l.sky, l.lights); }
}
(AroundLight as N).registerNode(AroundNode);
