import {
  Color, DataTexture, DepthTexture, FloatType, FrontSide, HalfFloatType, LinearFilter, Matrix4, NearestFilter, NoBlending, NodeMaterial, QuadMesh, RenderTarget, RGBAFormat, RGBFormat, RedFormat, RepeatWrapping, RGFormat, UnsignedByteType, UnsignedInt101111Type, Scene, Vector2, Vector3, Vector4, WebGPUCoordinateSystem,
  type PerspectiveCamera, type Side, type Texture, type WebGPURenderer,
} from 'three/webgpu';
import {
  Break, Fn, If, Loop, abs, acesFilmicToneMapping, cos, cross, dot, exp, float, floor, int, interleavedGradientNoise, ivec2, length, max, min, mix, positionGeometry, positionView, pow, saturate, screenCoordinate, select, sin, smoothstep, texture, textureLoad, uniform, uv, varying, vec2, vec3, vec4,
} from './tsl.ts';
import type { Quality } from './quality.ts';
import { DRAWN, Eyes, HERO, MOST_PIXELS, NEW, shutter, TURN } from './temporal.ts';
import type { LightGrid } from './lights.ts';
import { Ladder } from './post/ladder.ts';
import { SOFT } from './post/soft.ts';
import { ripple } from './river.ts';
import { FAR_LEVEL, type Sky } from './sky.ts';
import { dustAt, towardsSun } from './sunrays.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/**
 * The frame, pass by pass:
 *   scene (HDR colour + depth), each time shifted by part of a pixel → whoever moves in it, once more, for the way of each of their pixels → ambient occlusion → haze (small) →
 *   beams of light (half size) → both together → combine → over time (with the last pictures, at full size) → effects → streaks, sharpening, effects laid on → bloom → grade.
 *
 * Every target is allocated once at its largest size. Dynamic resolution only moves the viewport
 * inside them, so changing the render scale never allocates, recompiles or stalls. From "over time" on
 * everything has its full size: a smaller scene only takes longer to gather the same sharpness.
 */
class Buf {
  readonly rt: RenderTarget;
  /** xy: used fraction of the target, zw: largest uv that is safe to sample with a linear filter. */
  readonly used = uniform(new Vector4(1, 1, 1, 1)) as N;
  /** Used size in pixels. */
  readonly px = uniform(new Vector2(1, 1)) as N;
  readonly share: number;
  /** Keeps its full size whatever the render scale. */ fixed = false; /** Or at least this much of it. */ least = 0;
  /** Its share of the height, where that is another one. */ high = 0;
  constructor(share: number, options: ConstructorParameters<typeof RenderTarget>[2] = {}) {
    this.share = share;
    this.rt = new RenderTarget(4, 4, { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, generateMipmaps: false, ...options });
  }
  allocate(w: number, h: number) { this.rt.setSize(Math.max(2, Math.ceil(w * this.share)), Math.max(2, Math.ceil(h * (this.high || this.share)))); }
  setScale(scale: number) {
    const k = this.fixed ? 1 : Math.max(scale, this.least);
    const { width: w, height: h } = this.rt, vw = Math.max(1, Math.floor(w * k)), vh = Math.max(1, Math.floor(h * k));
    this.rt.viewport.set(0, 0, vw, vh);
    this.used.value.set(vw / w, vh / h, (vw - 0.5) / w, (vh - 0.5) / h);
    this.px.value.set(vw, vh);
  }
  /** Samples with a uv that runs 0..1 over the used part. */
  at(p: N): N { return texture(this.rt.texture as Texture, min(p.mul(this.used.xy), this.used.zw)); }
}

/** Smoke, seen flat: soft heaps and holes at four sizes, without a seam, 0.5 on average. Made by its own dice while loading. */
function smokeSheet(): DataTexture {
  const n = 128, out = new Float32Array(n * n), data = new Uint8Array(n * n);
  let seed = 7;
  const next = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return ((seed >>> 8) & 0xffff) / 65535; };
  for (let cells = 4, much = 1; cells <= 32; cells *= 2, much *= 0.55) {
    const at = new Float32Array(cells * cells).map(next), soft = (t: number) => t * t * (3 - 2 * t);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const u = (x / n) * cells, v = (y / n) * cells, X = u | 0, Y = v | 0, a = soft(u - X), b = soft(v - Y), X1 = (X + 1) % cells, Y1 = (Y + 1) % cells;
      out[y * n + x]! += much * ((at[Y * cells + X]! * (1 - a) + at[Y * cells + X1]! * a) * (1 - b) + (at[Y1 * cells + X]! * (1 - a) + at[Y1 * cells + X1]! * a) * b);
    }
  }
  let mean = 0, wide = 0; for (const v of out) mean += v / out.length; for (const v of out) wide += (v - mean) ** 2 / out.length;
  out.forEach((v, i) => { data[i] = Math.max(0, Math.min(255, 127.5 + ((v - mean) / Math.sqrt(wide)) * 52)); }); // shader-ok: noise always spreads
  const t = new DataTexture(data, n, n, RedFormat, UnsignedByteType);
  t.wrapS = t.wrapT = RepeatWrapping; t.minFilter = t.magFilter = LinearFilter; t.generateMipmaps = false; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}

/** How far above 1 the alpha of what sways goes (`Pipeline.swaying`): less than any wet floor is worth. */
export const SWAYS = 0.008;
/** Pixels of a tile: no streak is longer. */
const TILE = 20;

function pass(name: string, node: N): QuadMesh {
  const m = new NodeMaterial();
  m.name = name; m.fragmentNode = node; m.depthTest = false; m.depthWrite = false;
  const q = new QuadMesh(m);
  q.name = name;
  return q;
}

/** A quad and where it draws to. `skip`: left out of this picture, because nobody reads it (the ladder). */
export interface Pass { quad: QuadMesh; to: { readonly rt: RenderTarget } | null; skip?: boolean }

export class Pipeline {
  readonly sceneBuf: Buf;
  readonly fxBuf: Buf;
  private readonly ao: Buf;
  private readonly aoBlur: Buf;
  private readonly fog: Buf;
  private readonly fogBlur: Buf;
  private readonly beam: Buf;
  private readonly beamBlur: Buf;
  /** Haze and beams together: light that is added, and what is left of the picture behind. */
  private readonly air: Buf;
  private readonly smoke: DataTexture;
  /** Written twice: at the scene's size by `combine`, and at full size with the effects on it. */
  private readonly hdr: Buf;
  /** What the pictures so far come to, by turns: colour, and in alpha the metres to what is seen, which stand still where the shifted depth flickers. */
  private readonly past: [Buf, Buf]; private readonly seen: N; private readonly last_: N;
  /** The way of whoever moves by themselves since the last picture (temporal.ts), and the longest of it by tiles. */
  private readonly ways: Buf; private readonly tiles: Buf[] = [];
  /** Whoever moves by themselves, a second time: `moves()` makes their material. */
  readonly moving = new Scene(); get waysTarget() { return this.ways.rt; }
  readonly eyes = new Eyes();
  private readonly down: Buf[] = [];
  private readonly up: Buf[] = [];
  private readonly all: Buf[] = [];
  private readonly passes: Pass[] = [];
  /** Those after the effects are drawn. */ private readonly late: Pass[] = [];
  /** What goes first when the card is behind. Whatever pass costs something and is not needed to play joins it while the pipeline is built (post/ladder.ts). */
  readonly ladder = new Ladder();
  private over!: QuadMesh; private stands!: QuadMesh;
  /** What the effects hide behind: metres to what is seen, less `middle` of them (half a float is finest about nought). It stands as still as the picture does, and is always one thing or the other, never the mean of a shoulder and the floor. */
  private readonly flat: Buf; private readonly middle = uniform(18) as N;
  private readonly depth: DepthTexture;

  /** Out of a depth: x and y give 1 over the distance along the camera's axis. And out of a place in the picture: how far aside a metre away. The four numbers of the camera that are not nought, in place of a whole matrix for every reading. */
  private readonly away = uniform(new Vector2()) as N;
  private readonly aside = uniform(new Vector4()) as N;
  readonly viewInv = uniform(new Matrix4()) as N;
  readonly camPos = uniform(new Vector3()) as N;
  /** Which way is up, as the camera sees it. */
  private readonly up_ = uniform(new Vector3(0, 1, 0)) as N;
  /** The floor plan's x and z as the camera has them. */ private readonly across_ = uniform(new Vector3(1, 0, 0)) as N; private readonly along_ = uniform(new Vector3(0, 0, 1)) as N;
  private readonly projScale = uniform(1) as N;
  private readonly outSize = uniform(new Vector2(1, 1)) as N;

  // Art direction knobs.
  readonly exposure = uniform(1.0) as N;
  readonly bloomStrength = uniform(0.07) as N;
  readonly vignette = uniform(0.32) as N;
  readonly saturation = uniform(0.94) as N;
  readonly fogDensity = uniform(0.02) as N;
  /** On a foggy night: how much thicker it is away from where the camera looks, and from how far off. */
  readonly fogWall = uniform(0) as N;
  readonly fogFrom = uniform(7) as N;
  /** How fast it thins out upwards. */
  readonly fogFall = uniform(0.42) as N;
  readonly fogTint = uniform(new Color(0.05, 0.085, 0.145)) as N;
  readonly shaftStrength = uniform(1.5) as N;
  readonly fogLightStrength = uniform(0.22) as N;
  /** Dust that only shows inside a beam, all the way up to the hole it comes through: on top of the haze, which lies low. */
  readonly beamAir = uniform(0) as N;
  /** What the low haze is worth in a beam, and where its dust ends, metres. */
  readonly beamLow = uniform(1) as N; readonly beamTop = uniform(10) as N;
  /** How much of all that is smoke that drifts, 0..1. */
  readonly beamSmoke = uniform(0.85) as N;
  /** How much darker a beam gets for every metre it has come down. */
  readonly beamFade = uniform(0.05) as N;
  /** How far what stands about cuts lanes into the light of a low sun out of doors, 0..1. 0: none, and the picture is as it was before there were any. */
  readonly beamLanes = uniform(0) as N;
  readonly aoStrength = uniform(1.15) as N;
  /** How far its readings draw together about the point itself, 0..1: more of them where a foot or a leg of a table meets the floor. */
  readonly aoNear = uniform(0) as N;
  /** How much of what stands behind a puddle is seen in it. */
  readonly mirrored = uniform(0) as N;
  /** Darks darker and lights lighter about the middle, 0 for none. */
  readonly contrast = uniform(0) as N;
  /** 0 normal, 1 pulls colour out and closes the edges: low health, death. */
  readonly despair = uniform(0) as N;
  /** Adds warm light over everything for a moment: Dawnfall. */
  readonly flare = uniform(0) as N;
  /** Warm light in the middle of the picture, for the breath it takes to pass through a door. */
  readonly wash = uniform(0) as N;
  /** Streaks behind what moves: whether they are wanted (settings), and what a way from picture to picture is multiplied with. */
  streaks = true; private readonly open_ = uniform(0) as N; private lastTime = 0; private taps: N = null; private drawnOut = 1;
  /** Readings along the way through the haze and through the beams. */ private readonly hazeSteps = uniform(1, 'int') as N; private readonly beamSteps = uniform(1, 'int') as N;
  readonly time: N;
  /** What `time` was when the last picture was drawn. */ readonly timeWas = uniform(0) as N;

  /** When set, the finished frame goes here instead of the canvas (pictures in headless browsers). */
  mirror: RenderTarget | null = null;

  private readonly renderer: WebGPURenderer;
  private readonly quality: Quality;
  private readonly sky: Sky;
  /** How wide the lens was when the shadow map was last fitted to it. */
  private fitted = 0;

  constructor(renderer: WebGPURenderer, quality: Quality, lights: LightGrid, sky: Sky, time: N) {
    this.renderer = renderer; this.quality = quality; this.time = time; this.sky = sky;
    this.depth = new DepthTexture(4, 4, FloatType);
    this.depth.minFilter = this.depth.magFilter = NearestFilter;
    const buf = (share: number, o = {}) => { const b = new Buf(share, o); this.all.push(b); return b; };
    this.ways = buf(1, { format: RGFormat, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: true });
    this.sceneBuf = buf(1, { depthBuffer: true, depthTexture: this.depth });
    this.moving.name = 'ways'; this.ways.rt.depthTexture = this.depth; // and the scene's target stays its owner
    const full = (b: Buf) => { b.fixed = true; return b; };
    const half = quality.ao ? 0.5 : 0; // a tier without it keeps two pixels
    this.ao = buf(half, { format: RGFormat }); this.aoBlur = buf(half, { format: RGFormat });
    this.fog = buf(quality.fogScale); this.fogBlur = buf(quality.fogScale);
    this.beam = buf(quality.beamScale, { format: RedFormat }); this.beamBlur = buf(quality.beamScale, { format: RedFormat }); this.air = buf(quality.beamScale); this.smoke = smokeSheet();
    this.fxBuf = buf(quality.fxScale); this.fxBuf.least = 0.8; // warnings and numbers are in it
    this.hdr = full(buf(1)); this.flat = full(buf(1, { format: RedFormat, minFilter: NearestFilter, magFilter: NearestFilter }));
    this.past = [full(buf(1)), full(buf(1))]; this.seen = texture(this.past[0].rt.texture as Texture); this.last_ = texture(this.past[1].rt.texture as Texture);
    // A glow has no alpha and no fine steps: three small floats in 32 bits, half of what four halves take, where the card can draw into them.
    const b = renderer.backend as N, thrifty = (b.isWebGLBackend ? b.extensions?.has('EXT_color_buffer_float') : renderer.hasFeature('rg11b10ufloat-renderable')) ? { format: RGBFormat, type: UnsignedInt101111Type } : {};
    for (let i = 0; i < quality.bloomLevels; i++) { const share = quality.bloomFrom * 0.5 ** i; this.down.push(full(buf(share, thrifty))); if (i < quality.bloomLevels - 1) this.up.push(full(buf(share, thrifty))); }
    if (quality.motionBlur > 0) { this.taps = uniform(quality.motionBlur, 'int') as N; const o = { format: RGFormat, minFilter: NearestFilter, magFilter: NearestFilter } as const; for (const high of [1, 1 / TILE, 1 / TILE]) { const b = full(buf(1 / TILE, o)); b.high = high; this.tiles.push(b); } }

    if (quality.ao) {
      this.passes.push({ quad: pass('ao', this.aoNode()), to: this.ao });
      this.passes.push({ quad: pass('ao blur', this.aoBlurNode()), to: this.aoBlur });
    }
    { const steps = (l: number) => { this.hazeSteps.value = Math.max(3, Math.round(quality.fogSteps * (1 - l * 0.28))); this.beamSteps.value = Math.max(4, Math.round(quality.beamSteps * (1 - l * 0.25))); }; steps(0); this.ladder.add('haze', 2, steps); }
    this.passes.push({ quad: pass('haze', this.fogNode(lights, sky)), to: this.fog });
    this.passes.push({ quad: pass('haze blur', this.fogBlurNode()), to: this.fogBlur });
    this.passes.push({ quad: pass('beams', this.beamNode(sky)), to: this.beam });
    this.passes.push({ quad: pass('beams blur x', this.beamBlurNode(this.beam, 1, 0)), to: this.beamBlur });
    this.passes.push({ quad: pass('air', this.airNode(sky)), to: this.air });
    this.passes.push({ quad: pass('combine', this.combineNode(sky)), to: this.hdr });
    this.over = pass('over time', this.overTimeNode()); this.stands = pass('what stands', this.standsNode());
    if (this.tiles.length) {
      const three: Pass[] = [{ quad: pass('longest way across', this.tileNode(0)), to: this.tiles[0]! }, { quad: pass('longest way', this.tileNode(1)), to: this.tiles[1]! }, { quad: pass('longest way about', this.tileNode(2)), to: this.tiles[2]! }]; this.late.push(...three);
      this.ladder.add('streaks', 2, (l) => { this.taps.value = l ? 5 : quality.motionBlur; for (const p of three) p.skip = l > 1; }, (k) => { this.drawnOut = k; });
    }
    this.late.push({ quad: pass('lay on', this.layNode()), to: this.hdr });
    for (let i = 0; i < quality.bloomLevels; i++) this.late.push({ quad: pass(`bloom down ${i}`, this.downNode(i === 0 ? this.hdr : this.down[i - 1]!, i === 0)), to: this.down[i]! });
    for (let i = quality.bloomLevels - 2; i >= 0; i--) this.late.push({ quad: pass(`bloom up ${i}`, this.upNode(this.down[i]!, i === quality.bloomLevels - 2 ? this.down[i + 1]! : this.up[i + 1]!)), to: this.up[i]! });
    this.late.push({ quad: pass('grade', this.gradeNode()), to: null });
    if (quality.softShadows) this.ladder.add('shadows', 1, (l) => { SOFT.value = l ? 2 : 4; });
    for (const p of this.list) if (p.to) p.to.rt.texture.name = p.quad.name; // for whoever measures
    this.past[1].rt.texture.name = this.past[0].rt.texture.name; this.sceneBuf.rt.texture.name = 'scene'; this.fxBuf.rt.texture.name = 'effects'; this.ways.rt.texture.name = 'ways'; this.depth.name = 'depth'; this.smoke.name = 'smoke';
    if (quality.lightsPerCell > 4) this.ladder.add('lights', 2, (l) => lights.setPerCell(Math.max(3, quality.lightsPerCell - 2 * l)));
  }

  /** Allocates every target for an internal size. Only on start and when the window changes. */
  resize(w: number, h: number, outW: number, outH: number) {
    for (const b of this.all) b.allocate(w, h);
    this.outSize.value.set(outW, outH);
    this.setScale(1); this.eyes.cut();
    // Two targets have one depth between them, and whichever is new to a size makes it anew: both once now, or the first picture would lose its depth half way through.
    for (const b of [this.sceneBuf, this.ways]) { this.renderer.setRenderTarget(b.rt); this.renderer.clear(); }
    this.renderer.setRenderTarget(null);
  }
  /** The render scale of this picture: 1, or less while the card is behind (drs.ts, post/ladder.ts). */
  scale = 1;
  /** How much room the card has, 1 when it has enough: what else gets less then, like the smoke that fills the air, goes by this. */
  room = 1;
  setScale(k: number) { this.scale = k; for (let i = 0; i < this.all.length; i++) this.all[i]!.setScale(k); }
  /** Pictures drawn so far. */ get drawn() { return this.eyes.drawn; }

  render(scene: Scene, fxScene: Scene, camera: PerspectiveCamera) {
    const r = this.renderer, eyes = this.eyes, size = this.sceneBuf.px.value as Vector2, { width: fullW, height: fullH } = this.hdr.rt;
    this.fitShadow(camera);
    { const now = this.time.value as number; this.open_.value = this.streaks ? shutter(now - this.lastTime) * this.drawnOut : 0; this.timeWas.value = this.lastTime; this.lastTime = now; }
    eyes.open(camera, size.x, size.y, fullW, fullH); this.middle.value = eyes.away;
    const e = camera.projectionMatrixInverse.elements, a = this.away.value as Vector2, b = this.aside.value as Vector4;
    // WebGPU's depth runs from 0 to 1, WebGL's from -1, kept as 0 to 1.
    if (camera.coordinateSystem === WebGPUCoordinateSystem) a.set(e[11]!, e[15]!); else a.set(e[11]! * 2, e[15]! - e[11]!);
    b.set(e[0]! * 2, e[5]! * -2, e[12]! - e[0]!, e[13]! + e[5]!);
    this.viewInv.value.copy(camera.matrixWorld);
    this.camPos.value.setFromMatrixPosition(camera.matrixWorld);
    { const m = camera.matrixWorld.elements; this.up_.value.set(m[1]!, m[5]!, m[9]!); this.across_.value.set(m[0]!, m[4]!, m[8]!); this.along_.value.set(m[2]!, m[6]!, m[10]!); }
    this.projScale.value = camera.projectionMatrix.elements[5]! * 0.5;
    r.setRenderTarget(this.sceneBuf.rt);
    // Everything here is one draw for many copies all over the picture, so there is no order by distance to find.
    // They stand in the scene as they should be drawn: bodies, walls, and last the floor, most of which is hidden by then.
    r.sortObjects = false;
    r.render(scene, camera);
    // Whoever moves by themselves, over the depth that is there.
    r.autoClearDepth = false;
    r.setRenderTarget(this.ways.rt);
    r.render(this.moving, camera);
    r.autoClearDepth = r.sortObjects = true;
    eyes.shut(camera);
    // `combine` fills only as much of its target as the scene has.
    const whole = this.hdr.rt.viewport; whole.set(0, 0, size.x, size.y);
    this.go(this.passes);
    whole.set(0, 0, fullW, fullH);
    const now = this.past[eyes.side as 0 | 1], was = this.past[(eyes.side ^ 1) as 0 | 1];
    this.seen.value = now.rt.texture; this.last_.value = was.rt.texture;
    r.setRenderTarget(now.rt);
    this.over.render(r);
    r.setRenderTarget(this.flat.rt);
    this.stands.render(r);
    // The effects come after all that: they are never blurred, never late, and hide behind a depth that stands still.
    r.setRenderTarget(this.fxBuf.rt);
    r.render(fxScene, camera);
    this.go(this.late);
    eyes.done();
  }
  /** How often the loops go round whose end is a uniform: for bench/passcost.mjs. */
  get loops() { return { fogStep: this.hazeSteps.value, beamStep: this.beamSteps.value, streak: this.taps?.value ?? 0, softly: SOFT.value, i: this.quality.lightsPerCell } as Record<string, number>; } // alloc-ok: only a count asks
  /** Every pass over the whole picture, in its order: for bench/. */
  get list() { return [...this.passes, { quad: this.over, to: this.past[this.eyes.side as 0 | 1] }, { quad: this.stands, to: this.flat }, ...this.late]; } // alloc-ok: only a count asks
  private go(list: readonly Pass[]) {
    for (let i = 0; i < list.length; i++) { const p = list[i]!; if (p.skip) continue; this.renderer.setRenderTarget(p.to ? p.to.rt : this.mirror); p.quad.render(this.renderer); }
  }

  /**
   * The shadow map covers what the camera sees down to the floor and nothing behind it, so that one map of the usual size is as fine as two were. How far that is
   * changes with the zoom, in steps, and only then is anything worked out anew.
   */
  private fitShadow(camera: PerspectiveCamera) {
    const csm = (this.sky.key?.shadow as N)?.shadowNode as { mainFrustum: unknown; maxFar: number; updateFrustums(): void } | undefined, m = camera.matrixWorld.elements;
    if (!csm?.mainFrustum) return;
    // The upper edge of the picture meets the floor furthest off: the camera's axis falls m[9] for every metre, its own upward leans m[5] of that back.
    const half = 1 / camera.projectionMatrix.elements[5]!, falls = Math.max(0.12, m[9]! - half * m[5]!), far = Math.min(48, Math.ceil((m[13]! / falls + 0.6) / 3) * 3); // shader-ok: a lens has a width
    const wide = camera.projectionMatrix.elements[0]!;
    if (far === csm.maxFar && wide === this.fitted) return;
    csm.maxFar = far; this.fitted = wide; csm.updateFrustums();
  }

  // ---- shared lookups -------------------------------------------------------------------------

  /** 0..1 for each pixel, other ones in each picture, so that over a few of them they come to all of it. */
  private dice(): N { return interleavedGradientNoise((screenCoordinate as N).xy.add(TURN)); }
  private depthAt(p: N): N { return (textureLoad(this.depth, ivec2(p.clamp(0, 0.99999).mul(this.sceneBuf.px).floor())) as N).r; }
  /** View position of the pixel under p, taken at that pixel's centre so depth and direction always agree. */
  private viewPos(p: N): N {
    const i: N = p.clamp(0, 0.99999).mul(this.sceneBuf.px).floor().toVar();
    return this.unproject(i.add(0.5).div(this.sceneBuf.px), (textureLoad(this.depth, ivec2(i)) as N).r);
  }
  /** Metres along the camera's axis. */
  private metres(d: N): N { return float(1).div(d.mul(this.away.x).add(this.away.y)); } // shader-ok: runs from 1 over the near plane to 1 over the far one
  private unproject(p: N, d: N): N {
    const far: N = this.metres(d).toVar();
    return vec3(p.mul(this.aside.xy).add(this.aside.zw), -1).mul(far);
  }
  /** Metres to what is drawn under a pixel of the effects. Asked by every one of their pixels, and they lie several deep. */
  private behind(): N { return (textureLoad(this.flat.rt.texture, ivec2((screenCoordinate as N).xy.div(this.fxBuf.px).clamp(0, 0.99999).mul(this.hdr.px))) as N).r.add(this.middle); }

  /**
   * For materials in `fxScene`: 0 where the fragment is behind the world, rising to 1 once it is
   * `distance` metres in front of it. Multiply it into the opacity. Materials that build their own
   * `vertexNode` must pass their view-space z as a varying.
   */
  /** For effects: metres along the camera's axis to the opaque surface behind the current fragment. */
  sceneDistance(): N { return Fn(() => this.behind())(); }
  /** For effects: 0 where the picture shows the Mourner, 1 everywhere else. Characters write it into the scene's unused alpha; the floor writes above 1 how much water stands on it. */
  notHero(): N { return Fn(() => this.sceneBuf.at((screenCoordinate as N).xy.div(this.fxBuf.px)).a.min(1))(); }
  softDepth(distance: number | N, viewZ: N = positionView.z): N {
    return Fn(() => {
      return saturate(viewZ.add(this.behind()).div(distance)); // shader-ok: whoever asks gives a fixed length
    })();
  }

  // ---- passes ---------------------------------------------------------------------------------

  /** Scalable ambient obscurance (McGuire): eight taps on a spiral, normals rebuilt from depth. */
  private aoNode(): N {
    const TAPS = 9, R = 0.95;
    return Fn(() => {
      // Half-size pixels are centred on the corners of full-size ones; step off the corner.
      const p: N = uv().sub(vec2(0.25).div(this.sceneBuf.px)).toVar();
      const d: N = this.depthAt(p).toVar();
      const out: N = vec4(1, -1000, 0, 1).toVar();
      If(d.lessThan(1), () => {
        const px: N = vec2(1).div(this.sceneBuf.px).toVar();
        const P: N = this.viewPos(p).toVar();
        const l: N = this.viewPos(p.sub(vec2(px.x, 0))).toVar(), r: N = this.viewPos(p.add(vec2(px.x, 0))).toVar();
        const t: N = this.viewPos(p.sub(vec2(0, px.y))).toVar(), b: N = this.viewPos(p.add(vec2(0, px.y))).toVar();
        const dx: N = select(abs(l.z.sub(P.z)).lessThan(abs(r.z.sub(P.z))), P.sub(l), r.sub(P)).toVar();
        const dy: N = select(abs(t.z.sub(P.z)).lessThan(abs(b.z.sub(P.z))), t.sub(P), P.sub(b)).toVar();
        const c: N = cross(dx, dy).toVar();
        const n: N = c.div(max(length(c), 1e-9)).toVar();
        const rad: N = this.projScale.mul(R).div(max(P.z.negate(), 0.1)).toVar();
        const aspect: N = this.sceneBuf.px.y.div(this.sceneBuf.px.x);
        const spin: N = this.dice().mul(Math.PI * 2).toVar();
        const sum: N = float(0).toVar();
        Loop(TAPS, ({ i }: N) => {
          const even: N = float(i).add(0.5).div(TAPS).toVar(), k: N = mix(even, even.mul(even), this.aoNear).toVar();
          const a: N = even.mul(Math.PI * 2 * 3).add(spin);
          const q: N = p.add(vec2(cos(a).mul(aspect), sin(a)).mul(k.mul(rad)));
          const v: N = this.viewPos(q).sub(P).toVar();
          const vv: N = dot(v, v), vn: N = dot(v, n);
          const f: N = max(float(R * R).sub(vv), 0);
          sum.addAssign(f.mul(f).mul(f).mul(max(vn.sub(0.03).div(vv.add(0.02)), 0)));
        });
        const ao: N = max(float(1).sub(sum.mul(this.aoStrength).mul(5 / (R ** 6 * TAPS))), 0);
        out.assign(vec4(ao, P.z, 0, 1));
      });
      return out;
    })();
  }

  private aoBlurNode(): N {
    return Fn(() => {
      const p: N = uv(), px: N = vec2(1).div(this.ao.px);
      const c: N = this.ao.at(p).toVar();
      const sum: N = c.r.toVar(), w: N = float(1).toVar();
      for (const [x, y] of [[-1.5, -0.5], [0.5, -1.5], [1.5, 0.5], [-0.5, 1.5], [-2.5, 1.5], [2.5, -1.5], [1.5, 2.5], [-1.5, -2.5]] as const) {
        const s: N = this.ao.at(p.add(px.mul(vec2(x, y)))).toVar();
        const k: N = max(float(1).sub(abs(s.g.sub(c.g)).mul(1.6)), 0);
        sum.addAssign(s.r.mul(k)); w.addAssign(k);
      }
      return vec4(sum.div(w), c.g, 0, 1);
    })();
  }

  /** Where a view ray runs through the air: its start, its direction, and how far along it the air begins and ends. */
  private way(p: N, top: number): { dir: N; t0: N; t1: N } {
    const view: N = this.viewPos(p).toVar();
    const ray: N = this.viewInv.mul(vec4(view, 1)).xyz.sub(this.camPos).toVar();
    const dist: N = max(length(ray), 0.001).toVar(), dir: N = ray.div(dist).toVar();
    // The camera is always above the haze and looks down, so dir.y is safely negative.
    const down: N = max(dir.y.negate(), 0.05);
    return { dir, t0: max(this.camPos.y.sub(top).div(down), 0).toVar(), t1: min(dist, this.camPos.y.add(0.5).div(down)).toVar() };
  }
  /** How thick the haze is at a point: it lies low and drifts. */
  private hazeAt(q: N, sky: Sky): N {
    const drift: N = sin(q.x.mul(0.55).add(this.time.mul(0.23))).mul(sin(q.z.mul(0.47).sub(this.time.mul(0.17)))).mul(sin(q.x.mul(0.19).sub(q.z.mul(0.23)).add(q.y.mul(0.8)))).mul(0.45).add(0.75);
    return exp(max(q.y, 0).mul(this.fogFall).negate()).mul(drift).add(0.10).mul(this.fogDensity).mul(smoothstep(0, 7, length(q.xz.sub(sky.focus)).sub(this.fogFrom)).mul(this.fogWall).add(1));
  }

  /** Marches the view ray through a low layer of haze, collecting what the night and the flames light of it. Neither has an edge anywhere, so few and large pixels will do. */
  private fogNode(lights: LightGrid, sky: Sky): N {
    const { fogLights } = this.quality, fogSteps = this.hazeSteps, TOP = 7;
    return Fn(() => {
      const { dir, t0, t1 } = this.way(uv(), TOP);
      const stepLen: N = max(t1.sub(t0), 0).div(fogSteps).toVar();
      const jitter: N = this.dice().toVar();
      const light: N = vec3(0).toVar(), through: N = float(1).toVar();
      Loop({ start: int(0), end: fogSteps, type: 'int', condition: '<', name: 'fogStep' }, ({ fogStep }: N) => {
        const q: N = this.camPos.add(dir.mul(t0.add(float(fogStep).add(jitter).mul(stepLen)))).toVar();
        const inLight: N = this.fogTint.toVar();
        if (fogLights > 0) inLight.addAssign(lights.irradianceAt(q, fogLights).mul(this.fogLightStrength));
        const amount: N = this.hazeAt(q, sky).mul(stepLen).toVar();
        light.addAssign(inLight.mul(amount).mul(through));
        through.mulAssign(exp(amount.negate()));
      });
      return vec4(light, through);
    })();
  }
  /** Eight neighbours on a turned ring. Whoever stands well before or behind this pixel has no say. */
  private fogBlurNode(): N {
    return Fn(() => {
      const p: N = uv(), px: N = vec2(1).div(this.fog.px), z: N = this.metres(this.depthAt(p)).toVar();
      const sum: N = this.fog.at(p).toVar(), w: N = float(1).toVar();
      for (const [x, y] of [[-1.5, -0.5], [0.5, -1.5], [1.5, 0.5], [-0.5, 1.5], [-2.5, 1.5], [2.5, -1.5], [1.5, 2.5], [-1.5, -2.5]] as const) {
        const at: N = p.add(px.mul(vec2(x, y))).toVar(), k: N = max(float(1).sub(abs(this.metres(this.depthAt(at)).sub(z)).mul(0.8)), 0.02);
        sum.addAssign(this.fog.at(at).mul(k)); w.addAssign(k);
      }
      return sum.div(w); // shader-ok: at least 1
    })();
  }

  /**
   * The beams of the moon and the sun. How much light a point of the air gets is what the floor under it gets, slid along the light (sky.ts), if the
   * key light's own shadow map says that nothing stands between: so a pillar, or whoever walks through, cuts a dark lane. In the abbey, where the light
   * only comes through holes, eight readings of the sheet's far level first say from where to where along the ray there may be a beam at all. Most
   * pixels have none and are done; for the rest all the readings go where it is. One number leaves here, the light's colour comes to it afterwards.
   */
  private beamNode(sky: Sky): N {
    const { beamShadows } = this.quality, STEPS = this.beamSteps, vault = sky.vault, TOP = vault ? 10.5 : 7, LOOK = 9;
    return Fn(() => {
      const { dir, t0, t1 } = this.way(uv(), TOP), sum: N = float(0).toVar();
      const from: N = t0.toVar(), to: N = t1.toVar();
      // The place on the floor plan that the light at a point belongs to moves evenly as one goes along the ray.
      const start: N = this.camPos.xz.sub(sky.slide.mul(this.camPos.y)).toVar(), move: N = dir.xz.sub(sky.slide.mul(dir.y)).toVar();
      if (vault) {
        const each: N = max(t1.sub(t0), 0).div(LOOK).toVar(), first: N = float(LOOK).toVar(), last: N = float(-1).toVar();
        Loop({ start: int(0), end: int(LOOK), type: 'int', condition: '<', name: 'far' }, ({ far }: N) => {
          const i: N = float(far).toVar(), lit: N = sky.falls(start.add(move.mul(t0.add(i.add(0.5).mul(each)))), FAR_LEVEL).greaterThan(0.012);
          If(lit, () => { first.assign(min(first, i)); last.assign(i); });
        });
        from.assign(t0.add(first.mul(each))); to.assign(min(t1, t0.add(last.add(1).mul(each))));
      }
      If(to.greaterThan(from), () => {
        const stepLen: N = to.sub(from).div(STEPS).toVar(), jitter: N = this.dice().toVar(); // shader-ok: a count
        // Forward scattering: beams are brightest when we look towards their source.
        const phase: N = (sky.rays ? towardsSun(dot(dir, sky.direction)) : pow(max(dot(dir, sky.direction).mul(0.5).add(0.5), 0.001), 3).mul(1.4).add(0.35)).toVar();
        const lanes = beamShadows && sky.key ? this.shadowAlong(sky, dir) : null, through: N = float(1).toVar();
        Loop({ start: int(0), end: STEPS, type: 'int', condition: '<', name: 'beamStep' }, ({ beamStep }: N) => {
          const t: N = from.add(float(beamStep).add(jitter).mul(stepLen)).toVar(), q: N = this.camPos.add(dir.mul(t)).toVar(), haze: N = vault ? float(0).toVar() : this.hazeAt(q, sky).toVar();
          const floorAt: N = start.add(move.mul(t)).toVar(), open: N = (vault ? sky.falls(floorAt, mix(float(2.1), float(0.4), saturate(q.y.mul(0.13)))) : sky.opening(q)).toVar(); // soft on the floor, sharp under the hole
          If(open.greaterThan(0.004), () => {
            if (vault) {
              // Smoke: two sheets of it that slide over each other. One is drawn out along the beam, which makes threads of light in it; the other hangs in the air in heaps.
              const run: N = dot(floorAt, sky.grain), side: N = floorAt.y.mul(sky.grain.x).sub(floorAt.x.mul(sky.grain.y));
              const a: N = (texture(this.smoke, vec2(side.mul(0.40).add(q.y.mul(0.012)).sub(this.time.mul(0.006)), run.mul(0.035).add(this.time.mul(0.004)))) as N).level(0).r;
              const b: N = (texture(this.smoke, q.xz.mul(0.17).add(vec2(this.time.mul(0.013).sub(q.y.mul(0.05)), q.y.mul(0.13).sub(this.time.mul(0.02))))) as N).level(0).r;
              const drift: N = mix(float(1), a.mul(b).mul(4), this.beamSmoke);
              // What dims a beam between it and the eye is only counted where the beam is: the haze elsewhere takes a few hundredths, and it is not asked for.
              haze.assign(this.hazeAt(q, sky).mul(this.beamLow).add(this.beamAir.mul(smoothstep(this.beamTop, this.beamTop.mul(0.45), q.y)).mul(smoothstep(0, 3.5, q.y).mul(0.55).add(0.45))).mul(drift));
              open.mulAssign(exp(max(float(TOP).sub(q.y), 0).mul(this.beamFade).negate()));
            }
            // Out in the evening: rays between trees that nobody sees, and the dust of the harvest in them (sunrays.ts). `through` is left to the thin haze.
            if (sky.rays) open.mulAssign(sky.lane(floorAt).mul(this.beamAir).mul(dustAt(this.smoke, q, floorAt, this.time)).div(max(haze, 1e-5)).add(this.beamLow));
            if (lanes) open.mulAssign(vault ? lanes(t) : mix(float(1), lanes(t), this.beamLanes));
            sum.addAssign(open.mul(haze).mul(stepLen).mul(through));
          });
          through.mulAssign(exp(haze.mul(stepLen).negate()));
        });
        sum.mulAssign(phase.mul(this.shaftStrength));
      });
      return vec4(sum, 0, 0, 1);
    })();
  }
  /** What the key light's shadow maps say of a point `t` metres along the view ray: one comparison each. The way through each map is a straight line, so its two ends are worked out once a pixel. */
  private shadowAlong(sky: Sky, dir: N): ((t: N) => N) | null {
    const csm = (sky.key!.shadow as N).shadowNode as { lights: { shadow: { map: { depthTexture: DepthTexture } | null; matrix: Matrix4 } }[]; breaks: number[]; maxFar: number };
    if (!csm.lights.length || !csm.lights.every((l) => l.shadow.map)) return null;
    const axis: N = dot(dir, this.viewInv.mul(vec4(0, 0, -1, 0)).xyz).toVar(), split = (csm.breaks[0] ?? 1) * csm.maxFar;
    const ways = csm.lights.map((l) => {
      const m: N = uniform(l.shadow.matrix);
      return { at: m.mul(vec4(this.camPos, 1)).xyz.toVar() as N, go: m.mul(vec4(dir, 0)).xyz.toVar() as N, map: l.shadow.map!.depthTexture };
    });
    const ask = (k: number, t: N): N => { const w = ways[k]!, c: N = w.at.add(w.go.mul(t)).toVar(); return (texture(w.map, vec2(c.x, c.y.oneMinus())) as N).compare(c.z.sub(0.002)); };
    return (t) => {
      if (ways.length < 2) return ask(0, t);
      const s: N = float(1).toVar();
      If(t.mul(axis).lessThan(split), () => { s.assign(ask(0, t)); }).Else(() => { s.assign(ask(1, t)); });
      return s;
    };
  }
  /** Along one axis, nine wide, over nothing that lies much nearer or further: a beam behind somebody stops at their edge. */
  private beamBlurNode(from: Buf, x: number, y: number): N {
    return Fn(() => {
      const p: N = uv(), px: N = vec2(x, y).div(from.px), s: N = from.at(p).r.mul(0.2270270270).toVar(), out: N = float(0).toVar();
      const ways = ([[1.3846153846, 0.3162162162], [-1.3846153846, 0.3162162162], [3.2307692308, 0.0702702703], [-3.2307692308, 0.0702702703]] as const).map(([o, k]) => { const at: N = p.add(px.mul(o)).toVar(); return { at, k, here: from.at(at).r.toVar() as N }; });
      // Where there is no beam near, and in the abbey that is most of the picture, nobody asks how far off anything is.
      If(ways.reduce((a: N, b) => a.add(b.here), s).greaterThan(0), () => {
        const z: N = this.metres(this.depthAt(p)).toVar(), w: N = float(0.2270270270).toVar();
        for (const { at, k, here } of ways) {
          const g: N = max(float(1).sub(abs(this.metres(this.depthAt(at)).sub(z)).mul(0.7)), 0.01).mul(k).toVar();
          s.addAssign(here.mul(g)); w.addAssign(g);
        }
        out.assign(s.div(w)); // shader-ok: at least 0.227
      });
      return vec4(out, 0, 0, 1);
    })();
  }
  /** The other half of that blur, and then the beams in the light's own colour laid over the haze, which is a quarter of the size and picked by depth. */
  private airNode(sky: Sky): N {
    return Fn(() => {
      const p: N = uv(), beam: N = this.beamBlurNode(this.beamBlur, 0, 1).r;
      const haze: N = (this.quality.ao ? this.byDepth(this.fogBlur, p, this.metres(this.depthAt(p)), (q) => this.metres(this.depthAt(q))) : this.fogBlur.at(p)).toVar();
      return vec4(haze.rgb.add(sky.color.mul(sky.rays ? vec3(1, 0.93, 0.80) : 1).mul(beam)), haze.a);
    })();
  }
  /** The four texels round a point of a smaller picture, each as much as its distance is like the one asked for. Nothing runs over the edge of a body. */
  private byDepth(from: Buf, p: N, z: N, zOf: (q: N) => N): N {
    const at: N = p.mul(from.px).sub(0.5).toVar(), i: N = floor(at).toVar(), f: N = at.sub(i).toVar(), sum: N = vec4(0).toVar(), all: N = float(0).toVar(), here: N = float(z).toVar();
    for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
      const q: N = i.add(vec2(x + 0.5, y + 0.5)).div(from.px).toVar(), k: N = (x ? f.x : f.x.oneMinus()).mul(y ? f.y : f.y.oneMinus()).add(0.02).div(abs(zOf(q).sub(here)).mul(4).add(0.05)).toVar();
      sum.addAssign((textureLoad(from.rt.texture, ivec2(q.clamp(0, 0.99999).mul(from.px))) as N).mul(k)); all.addAssign(k);
    }
    return sum.div(max(all, 1e-6));
  }

  /** What stands in a puddle: the ray goes off the water and is followed through the finished picture for a few steps, further apart the further it gets. Asked of wet pixels only. */
  private mirrorNode(p: N, c: N, wet: N, sky: Sky) {
    const STEPS = 11;
    If(wet.mul(this.mirrored).greaterThan(0.01), () => {
      const P: N = this.viewPos(p).toVar(), V: N = P.div(max(length(P), 0.001)).toVar(), up: N = this.up_.toVar(), way: N = vec3(0).toVar();
      // At the river the face of the water moves, and what stands in it with it.
      if (sky.river) { const at: N = this.viewInv.mul(vec4(P, 1)).xyz, r: N = ripple(at.xz, this.time).mul(0.045); up.assign(this.up_.add(this.across_.mul(r.x)).add(this.along_.mul(r.y))); up.divAssign(max(length(up), 0.5)); }
      way.assign(V.sub(up.mul(dot(V, up).mul(2))));
      // No noise here, a puddle shows every grain of it: the step that went through is cut where the two depths cross.
      const before: N = float(-0.05).toVar(), was: N = p.toVar(), on = (at: N): N => at.xy.div(max(at.z.negate(), 0.1)).sub(this.aside.zw).div(this.aside.xy); // shader-ok: the width of the lens
      Loop({ start: int(0), end: int(STEPS), type: 'int', condition: '<', name: 'glass' }, ({ glass }: N) => {
        const s: N = float(glass).add(0.6).div(STEPS).toVar(), Q: N = P.add(way.mul(s.mul(s).mul(3.4).add(0.04))).toVar(), z: N = max(Q.z.negate(), 0.1).toVar();
        const at: N = on(Q).toVar();
        If(at.x.lessThan(0).or(at.y.lessThan(0)).or(at.x.greaterThan(1)).or(at.y.greaterThan(1)), () => { Break(); });
        const under: N = z.sub(this.metres(this.depthAt(at))).toVar();
        If(under.greaterThan(0.03).and(under.lessThan(s.mul(0.24).add(0.07))), () => {
          const cut: N = mix(at, was, saturate(under.div(max(under.sub(min(before, 0)), 0.01)))).toVar();
          // Water sees things from below, and the picture only knows them from above: what lies flat, like a table's top, is not what would stand in it.
          const foot: N = this.viewPos(cut).toVar(), rise: N = this.viewPos(cut.sub(vec2(0, float(3).div(this.sceneBuf.px.y)))).sub(foot).toVar(), steep: N = smoothstep(0.25, 0.55, dot(rise, this.up_).div(max(length(rise), 1e-3)));
          c.assign(mix(c, min(this.sceneBuf.at(cut).rgb.add(this.fxBuf.at(cut).rgb), 6), wet.mul(this.mirrored).mul(steep).mul(smoothstep(0.7, 1, s).oneMinus())));
          Break();
        });
        before.assign(under); was.assign(at);
      });
    });
  }

  private combineNode(sky: Sky): N {
    return Fn(() => {
      const p: N = uv(), seen: N = this.sceneBuf.at(p).toVar();
      const c: N = seen.rgb.toVar();
      if (this.quality.ao) this.mirrorNode(p, c, saturate(seen.a.sub(1)), sky);
      let air: N, far: N = null;
      if (this.quality.ao) {
        // Both are half the size. The occlusion carries its own distances, so one set of weights does for the two of them.
        const near: N = (far = this.metres(this.depthAt(p)).toVar()), at: N = p.mul(this.aoBlur.px).sub(0.5).toVar(), i: N = floor(at).toVar(), f: N = at.sub(i).toVar(), all: N = float(0).toVar(), ao: N = float(0).toVar();
        air = this.air.at(p).toVar();
        // Nearly everywhere the four half-size pixels round this one lie as far off as it does, and one blended reading of each will do.
        const easy: N = this.aoBlur.at(p).toVar(); ao.assign(easy.r);
        If(abs(easy.g.add(near)).greaterThan(0.12), () => {
        ao.assign(0); air.assign(vec4(0));
        const most: N = ivec2(this.aoBlur.px.sub(1)).toVar();
        for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
          const q: N = ivec2(i.add(vec2(x, y))).clamp(ivec2(0), most).toVar(), o: N = (textureLoad(this.aoBlur.rt.texture, q) as N).toVar();
          const k: N = (x ? f.x : f.x.oneMinus()).mul(y ? f.y : f.y.oneMinus()).add(0.01).div(abs(o.g.add(near)).mul(6).add(0.06)).toVar(); // shader-ok: at least 0.06
          ao.addAssign(o.r.mul(k)); air.addAssign((textureLoad(this.air.rt.texture, q) as N).mul(k)); all.addAssign(k);
        }
        all.assign(max(all, 1e-6)); ao.divAssign(all); air.divAssign(all); // shader-ok: just held above zero
        });
        // Bright surfaces are lit directly, so they keep most of their light.
        const lum: N = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c.mulAssign(mix(ao, 1, saturate(lum.mul(0.7))));
      } else air = this.air.at(p).toVar();
      const fog: N = air;
      // A third of what hangs before the Mourner is left out, so that a beam never hides who one is.
      c.assign(c.mul(fog.a).add(fog.rgb.mul(seen.a.min(1).mul(0.34).add(0.66))));
      // Stops a single bad or infinite pixel from spreading through time and bloom. With it goes how far off it is, for what comes next; below nought where water stands, which moves by itself.
      return vec4(select(c.greaterThan(0), min(c, 200), vec3(0)), (far ?? this.metres(this.depthAt(p))).mul(seen.a.greaterThan(1.02).select(-1, 1)));
    })();
  }

  // ---- over time ------------------------------------------------------------------------------

  /**
   * A material for `moving`: where a point is now and where the last picture had it, both in the world, as its own vertices work it out. `now` has to be the very sum that places it in the
   * scene, or its depth is another one, unless `drawn` says where to draw it instead. `hero`: whoever is played. `fresh`: it was not in the last picture.
   */
  trail(name: string, now: N, was: N, hero: N = float(0).greaterThan(1), fresh: N = float(0).greaterThan(1), side: Side = FrontSide, drawn: N = now, /** 0 where it has a hole */ whole: N = null): NodeMaterial {
    const m = new NodeMaterial(); m.name = name; m.side = side; m.blending = NoBlending; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -4;
    m.positionNode = drawn;
    const here: N = varying(this.eyes.now.mul(vec4(now, 1)).xyw, 'vWayNow'), there: N = varying(this.eyes.was.mul(vec4(was, 1)).xyw, 'vWayWas'), who: N = varying(vec2(select(hero, HERO, 0), select(fresh, 1, 0)), 'vWayWho');
    m.fragmentNode = Fn(() => {
      if (whole !== null) whole.lessThan(0.4).discard();
      const root: N = this.written(here, there);
      return select(who.y.greaterThan(0.5), vec4(DRAWN, NEW, 0, 1), vec4(root.x, root.y.add(who.x), 0, 1));
    })();
    return m;
  }
  /** The way between two places on the screen (x, y and w of the clip space), as it is written down. */
  private written(here: N, there: N): N {
    const way: N = here.xy.div(max(here.z, 0.1)).sub(there.xy.div(max(there.z, 0.1))).mul(this.hdr.px).mul(vec2(0.5, -0.5)).toVar(), far: N = length(way).toVar();
    // One that has gone further than the numbers reach has no last picture worth the name, but still its streak.
    way.mulAssign(min(far, MOST_PIXELS).div(max(far, 1e-3)));
    return way.sign().mul(abs(way).div(MOST_PIXELS).sqrt()).add(DRAWN).toVar(); // shader-ok: a constant
  }
  /**
   * For what stands in the wind by the thousand, and is not drawn twice for that: its material says in the picture's alpha that it sways and how far up the pixel is on it, as 1 + SWAYS times a share
   * of the way it bends (0..1), and this works out what the wind did there since the last picture. `high`: metres from its foot, which stands at `low`, to where the share is 1; `gone(place, share)`: metres along x and z since then.
   */
  swaying(name: string, high: number, gone: (onFloor: N, share: N) => N, low = 0): NodeMaterial {
    const m = new NodeMaterial(); m.name = name; m.blending = NoBlending; m.depthTest = m.depthWrite = false; m.vertexNode = vec4(positionGeometry.xy, 0, 1);
    m.fragmentNode = Fn(() => {
      const at: N = (screenCoordinate as N).xy, share: N = (textureLoad(this.sceneBuf.rt.texture, ivec2(at)) as N).a.sub(1).div(SWAYS).toVar(); // shader-ok: a constant
      share.lessThan(0.1).or(share.greaterThan(1.05)).discard();
      const ray: N = this.viewInv.mul(vec4(at.div(this.sceneBuf.px).mul(this.aside.xy).add(this.aside.zw), -1, 0)).xyz.toVar(), up: N = share.min(1).sqrt().mul(high).add(low), P: N = this.camPos.add(ray.mul(this.camPos.y.sub(up).div(max(ray.y.negate(), 0.05)))).toVar(); // shader-ok: the camera looks down
      const d: N = gone(P.xz, share);
      return vec4(this.written(this.eyes.now.mul(vec4(P, 1)).xyw, this.eyes.was.mul(vec4(P.x.sub(d.x), P.y, P.z.sub(d.y), 1)).xyw), 0, 1);
    })();
    return m;
  }
  /** What a pixel of the ways says: x and y its way since the last picture, in pixels of the full size, z 1 where somebody wrote, w 1 for the hero. New ones have come no way. */
  private wayOf(w: N): N {
    const drawn: N = w.x.greaterThan(DRAWN / 4), hero: N = w.y.greaterThan(HERO).and(w.y.lessThan(NEW / 2)), fresh: N = w.y.greaterThan(NEW / 2), root: N = vec2(w.x.sub(DRAWN), w.y.sub(DRAWN).sub(hero.select(HERO, 0)));
    return vec4(select(drawn.and(fresh.not()), root.mul(abs(root)).mul(MOST_PIXELS), vec2(0)), drawn.select(1, 0), hero.select(1, 0));
  }

  /**
   * This picture and the ones before it. The nearest of the pixels about says how the place has moved: by its own way if somebody drew one, else by its depth and the two cameras.
   * The last pictures are read there with a filter that keeps them sharp, held within what is about the pixel now, and mixed in. On the low tier five pixels are looked at and not nine.
   */
  private overTimeNode(): N {
    const NINE = this.quality.taa === 9, { eyes } = this, size = this.hdr.px, small = this.sceneBuf.px;
    // Dark and bright count by what the eye makes of them, or one spark outweighs everything round it: brightness and two differences of colour, brightness running to 1.
    const code = (c: N): N => { const y: N = dot(c, vec3(0.25, 0.5, 0.25)).toVar(); return vec3(y, dot(c, vec3(0.5, 0, -0.5)), dot(c, vec3(-0.25, 0.5, -0.25))).div(y.add(1)); }; // shader-ok: brightness is never below nought
    const plain = (k: N): N => { const t: N = k.x.sub(k.z).toVar(); return vec3(t.add(k.y), k.x.add(k.z), t.sub(k.y)).div(max(k.x.oneMinus(), 0.004)); };
    return Fn(() => {
      const p: N = uv(), here: N = p.mul(small).add(eyes.shift).toVar(), mid: N = floor(here).toVar(), off: N = mid.add(0.5).sub(here).toVar(), most: N = small.sub(1);
      // A smaller scene has fewer pixels to tell: each reaches further, and more pictures are kept.
      const less: N = saturate(float(1).sub(small.x.div(size.x)).mul(2.2)).toVar(), narrow: N = mix(float(-4), float(-2.2), less).toVar();
      const sum: N = vec3(0).toVar(), all: N = float(0).toVar(), soft: N = vec3(0).toVar(), some: N = float(0).toVar(), m1: N = vec3(0).toVar(), m2: N = vec3(0).toVar(), lo: N = float(1e4).toVar(), hi: N = float(0).toVar(), at: N = vec2(0).toVar(), own: N = float(0).toVar(), wet: N = float(0).toVar(), z1: N = float(0).toVar();
      const spots = NINE ? [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]] as const : [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]] as const;
      for (const [x, y] of spots) {
        const o: N = vec2(x, y), s: N = (textureLoad(this.hdr.rt.texture, ivec2(mid.add(o).clamp(vec2(0), most))) as N).toVar(), v: N = code(s.rgb).toVar(), z: N = abs(s.a).toVar(), d: N = off.add(o).toVar(), w: N = exp(dot(d, d).mul(narrow)).toVar();
        if (x === 0 && y === 0) { own.assign(z); wet.assign(s.a.lessThan(0).select(1, 0)); }
        sum.addAssign(v.mul(w)); all.addAssign(w); { const wide: N = exp(dot(d, d).mul(-1.1)).toVar(); soft.addAssign(v.mul(wide)); some.addAssign(wide); } m1.addAssign(v); m2.addAssign(v.mul(v));
        If(z.lessThan(lo), () => { lo.assign(z); at.assign(o); }); hi.assign(max(hi, z)); z1.addAssign(z);
      }
      const n = spots.length, now: N = sum.div(all).toVar(); // shader-ok: the middle one alone weighs at least an eighth
      const q: N = mid.add(at).clamp(vec2(0), most).toVar(), raw: N = (textureLoad(this.ways.rt.texture, ivec2(q)) as N).toVar(), w: N = this.wayOf(raw).toVar();
      // Where it stood in the last picture, and how far off.
      const then: N = p.toVar(), was: N = lo.toVar();
      If(w.z.greaterThan(0.5), () => { then.assign(p.sub(w.xy.div(size))); }).Else(() => {
        const view: N = vec3(q.add(0.5).div(small).mul(this.aside.xy).add(this.aside.zw), -1).mul(lo), c: N = eyes.back.mul(vec4(view, 1)).toVar(), z: N = max(c.w, 0.1).toVar();
        then.assign(p.sub(q.add(0.5).sub(eyes.shift).div(small).sub(c.xy.div(z).mul(vec2(0.5, -0.5)).add(0.5)))); was.assign(z);
      });
      const way: N = p.sub(then).mul(size).toVar(), fast: N = length(way).toVar();
      // Five readings of a cubic filter (Catmull and Rom's, without its corners): a plain one would soften the picture a little more each time.
      const s: N = then.mul(size).toVar(), c1: N = floor(s.sub(0.5)).add(0.5).toVar(), f: N = s.sub(c1).toVar(), f2: N = f.mul(f).toVar(), f3: N = f2.mul(f).toVar();
      const w0: N = f2.sub(f3.add(f).mul(0.5)).toVar(), w3: N = f3.sub(f2).mul(0.5).toVar(), w1: N = f3.mul(1.5).sub(f2.mul(2.5)).add(1), w12: N = float(1).sub(w0).sub(w3).toVar(), w2: N = w12.sub(w1);
      const t12: N = c1.add(w2.div(max(w12, 0.5))).div(size).toVar(), t0: N = c1.sub(1).div(size).toVar(), t3: N = c1.add(2).div(size).toVar(); // shader-ok: w12 runs from 1 to 1.125
      const read = (x: N, y: N): N => this.last_.sample(vec2(x, y)).level(0);
      const middle: N = read(t12.x, t12.y).toVar(), k0: N = w12.x.mul(w12.y).toVar(), ks: N = vec4(w0.x.mul(w12.y), w3.x.mul(w12.y), w12.x.mul(w0.y), w12.x.mul(w3.y)).toVar();
      const old: N = middle.rgb.mul(k0).add(read(t0.x, t12.y).rgb.mul(ks.x)).add(read(t3.x, t12.y).rgb.mul(ks.y)).add(read(t12.x, t0.y).rgb.mul(ks.z)).add(read(t12.x, t3.y).rgb.mul(ks.w)).div(max(k0.add(ks.x).add(ks.y).add(ks.z).add(ks.w), 0.5)); // shader-ok: they come to nearly 1
      const h: N = code(max(old, vec3(0))).toVar();
      // Within what is about the pixel now: towards the middle of it, and no further out than most of it lies.
      const mean: N = m1.div(n).toVar(), dev: N = max(m2.div(n).sub(mean.mul(mean)), vec3(0)).sqrt().mul(NINE ? 1.25 : 1.4).add(0.002).toVar(), far: N = abs(h.sub(mean)).div(dev).toVar(); // shader-ok: at least 0.002
      // Its depth is held by the same share: what is seen and what the effects hide behind must be one thing.
      const zMean: N = z1.div(n).toVar(), zOff: N = middle.a.sub(zMean).toVar(); // shader-ok: a count
      const tight: N = max(max(far.x, max(far.y, far.z)), 1).toVar(), kept: N = mix(mean.add(h.sub(mean).div(tight)), h, eyes.held).toVar();
      const keep: N = eyes.old.toVar();
      If(eyes.held.lessThan(0.5), () => {
        // Somebody who stood before it has gone, or it was not in the picture.
        keep.mulAssign(smoothstep(0.5, 1.4, was.sub(middle.a)).oneMinus());
        // Each reading of a moved picture softens it a little, so what moves holds on to fewer of them; and water goes its own ways.
        keep.assign(min(keep, mix(float(0.92), mix(float(0.84), float(0.91), less), saturate(fast.mul(0.12))).sub(wet.mul(0.1))));
        // A pixel of this picture that lies far from the place says less of it.
        keep.assign(keep.oneMinus().mul(mix(float(0.45), float(1), exp(dot(off, off).mul(narrow)))).oneMinus());
        keep.mulAssign(raw.y.lessThan(NEW / 2).select(1, 0));
      });
      If(then.x.lessThan(0).or(then.y.lessThan(0)).or(then.x.greaterThan(1)).or(then.y.greaterThan(1)), () => { keep.assign(0); });
      keep.mulAssign(eyes.old.greaterThan(0).select(1, 0));
      // With nothing to go by but this one picture, its own steps are smoothed instead.
      now.assign(mix(soft.div(some), now, saturate(keep.mul(2)))); // shader-ok: as above
      const out: N = max(plain(mix(now, kept, keep)), vec3(0)).toVar(), z: N = mix(own, mix(zMean.add(zOff.div(tight)).clamp(lo, hi), middle.a, eyes.held), keep);
      return vec4(select(out.lessThan(400), out, vec3(0)), z);
    })();
  }

  /** Where the gathered depth lies between two things, the one of them it is nearer to, as this picture has it. */
  private standsNode(): N {
    return Fn(() => {
      const mean: N = this.seen.load(ivec2((screenCoordinate as N).xy)).a.toVar(), mid: N = floor(uv().mul(this.sceneBuf.px).add(this.eyes.shift)).toVar(), lo: N = float(1e4).toVar(), hi: N = float(0).toVar(), best: N = mean.toVar(), near: N = float(1e4).toVar();
      for (const [x, y] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
        const z: N = abs((textureLoad(this.hdr.rt.texture, ivec2(mid.add(vec2(x, y)).clamp(vec2(0), this.sceneBuf.px.sub(1)))) as N).a).toVar(), d: N = abs(z.sub(mean)).toVar();
        lo.assign(min(lo, z)); hi.assign(max(hi, z)); If(d.lessThan(near), () => { near.assign(d); best.assign(z); });
      }
      return vec4(select(hi.sub(lo).lessThan(0.1), mean, best).sub(this.middle), 0, 0, 1);
    })();
  }

  /** The longest way of whoever moves by themselves, by tiles: across, then down, then the longest of the nine about. Beside what the whole picture does; hers is not among them. */
  private tileNode(step: 0 | 1 | 2): N {
    return Fn(() => {
      const best: N = vec2(0).toVar(), long: N = float(0).toVar(), put = (v: N) => { const l: N = dot(v, v).toVar(); If(l.greaterThan(long), () => { long.assign(l); best.assign(v); }); }, me: N = floor((screenCoordinate as N).xy).toVar();
      if (step === 0) {
        const row: N = me.y.add(0.5).div(this.tiles[0]!.px.y).mul(this.sceneBuf.px.y).toVar(), wide: N = this.sceneBuf.px.x.div(this.tiles[0]!.px.x).toVar();
        for (let i = 0; i < TILE / 2; i++) put(this.streak((textureLoad(this.ways.rt.texture, ivec2(vec2(me.x.add((i + 0.5) / (TILE / 2)).mul(wide), row))) as N).toVar()).toVar());
      } else if (step === 1) for (let i = 0; i < TILE; i++) put((textureLoad(this.tiles[0]!.rt.texture, ivec2(vec2(me.x, me.y.mul(TILE).add(i).min(this.tiles[0]!.px.y.sub(1))))) as N).xy.toVar());
      else for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) put((textureLoad(this.tiles[1]!.rt.texture, ivec2(me.add(vec2(x, y)).clamp(vec2(0), this.tiles[1]!.px.sub(1)))) as N).xy.toVar());
      return vec4(best, 0, 1);
    })();
  }
  /** How a pixel is drawn out: its own way without half of what the whole picture does; nothing at all for her; and half of what the picture does for what stands still. */
  private streak(raw: N): N { const w: N = this.wayOf(raw).toVar(), half: N = this.eyes.pan.mul(0.5); return select(w.z.greaterThan(0.5), select(w.w.greaterThan(0.5), vec2(0), w.xy.sub(half)), half); }

  /**
   * The picture that is seen but for its colours: streaks behind what moves (McGuire's way: along the longest way about, and each reading counts by who is before whom and whose
   * streak is long enough to reach), a light sharpening where there are none, and the effects over all of it, which know neither.
   */
  private layNode(): N {
    const TAPS = this.quality.motionBlur, size = this.hdr.px;
    return Fn(() => {
      const p: N = uv(), at: N = floor((screenCoordinate as N).xy).toVar(), mine: N = this.seen.load(ivec2(at)).toVar(), c: N = mine.rgb.toVar(), blurred: N = float(0).toVar();
      if (TAPS > 0) If(this.open_.greaterThan(0), () => {
        const rawAt = (q: N): N => (textureLoad(this.ways.rt.texture, ivec2(q.clamp(0, 0.99999).mul(this.sceneBuf.px))) as N).toVar();
        const raw: N = rawAt(p), me: N = this.wayOf(raw).toVar();
        // She is as sharp as ever.
        If(me.w.lessThan(0.5), () => {
          // What only walks stays sharp: the first two pixels of a streak are not drawn.
          const held = (v: N): N => { const l: N = length(v).toVar(); return v.mul(min(max(l.sub(2), 0), TILE).div(max(l, 1e-3))); };
          const near: N = (textureLoad(this.tiles[2]!.rt.texture, ivec2(p.mul(this.tiles[2]!.px))) as N).xy, long: N = held(near.mul(this.open_)).toVar(), way: N = length(long).toVar();
          If(way.greaterThan(1), () => {
            const own: N = max(length(held(this.streak(raw).mul(this.open_))).mul(0.5), 0.5).toVar(), z: N = mine.a, weight: N = float(1).div(own).toVar(), sum: N = c.mul(weight).toVar(), dice: N = this.dice().sub(0.5).toVar(); // shader-ok: at least half a pixel
            Loop({ start: int(0), end: this.taps, type: 'int', condition: '<', name: 'streak' }, ({ streak }: N) => {
              const t: N = float(streak).add(0.5).add(dice).div(this.taps).sub(0.5).toVar(), q: N = p.add(long.mul(t).div(size)).toVar(), away: N = abs(t).mul(way).toVar(); // shader-ok: a count
              const s: N = this.seen.sample(q).level(0).toVar(), its: N = max(length(held(this.streak(rawAt(q)).mul(this.open_))).mul(0.5), 0.01).toVar();
              const before: N = saturate(s.a.sub(z).div(0.35).oneMinus()), behind: N = saturate(z.sub(s.a).div(0.35).oneMinus());
              const k: N = before.mul(saturate(away.div(its).oneMinus())).add(behind.mul(saturate(away.div(own).oneMinus()))).add(smoothstep(0.95, 1.05, away.div(min(its, own))).oneMinus().mul(2)).toVar(); // shader-ok: neither is nought
              sum.addAssign(s.rgb.mul(k)); weight.addAssign(k);
            });
            c.assign(sum.div(weight)); blurred.assign(1); // shader-ok: its own weight is in it
          });
        });
      });
      const fx: N = this.fxBuf.at(p).toVar();
      // Effects are drawn once and not gathered, so their edges are smoothed as they were before there was any gathering (FXAA, in the style of its console version), and nothing but theirs.
      {
        const px: N = vec2(1).div(this.fxBuf.px).toVar(), under: N = min(dot(c, vec3(0.3, 0.59, 0.11)), 4).toVar(), bright = (f: N): N => { const l: N = under.mul(saturate(f.a).oneMinus()).add(max(dot(f.rgb, vec3(0.3, 0.59, 0.11)), 0)).toVar(); return l.div(l.add(0.25)).toVar(); }; // shader-ok: neither part is below nought
        const off = (x: number, y: number): N => bright(this.fxBuf.at(p.add(px.mul(vec2(x, y))))), m: N = bright(fx), nw: N = off(-0.5, -0.5), ne: N = off(0.5, -0.5), sw: N = off(-0.5, 0.5), se: N = off(0.5, 0.5);
        const lo: N = min(m, min(min(nw, ne), min(sw, se))).toVar(), hi: N = max(m, max(max(nw, ne), max(sw, se))).toVar();
        If(hi.sub(lo).greaterThan(max(hi.mul(0.1), 0.03)), () => {
          const d: N = vec2(sw.add(se).sub(nw.add(ne)), nw.add(sw).sub(ne.add(se))).toVar(); d.divAssign(min(abs(d.x), abs(d.y)).add(max(nw.add(ne).add(sw).add(se).mul(0.03125), 0.0078125))); d.assign(d.clamp(-8, 8).mul(px)); // shader-ok: at least 0.0078
          // Mixed as the eye would mix them, or the brightest of the four has it all.
          const tame = (f: N): N => vec4(f.rgb.div(max(f.r, max(f.g, f.b)).max(0).add(1)), f.a), wild = (f: N): N => vec4(f.rgb.div(max(max(f.r, max(f.g, f.b)).oneMinus(), 0.004)), f.a), read = (k: number): N => tame(this.fxBuf.at(p.add(d.mul(k))));
          const a4: N = read(-1 / 6).add(read(1 / 6)).mul(0.5).toVar(), a: N = wild(a4).toVar(), b: N = wild(a4.mul(0.5).add(read(-0.5).add(read(0.5)).mul(0.25))).toVar(), l: N = bright(b);
          fx.assign(select(l.lessThan(lo).or(l.greaterThan(hi)), a, b));
        });
      }
      If(blurred.lessThan(0.5), () => {
        const c0: N = c.toVar(), most: N = ivec2(size.sub(1)), read = (x: number, y: number): N => this.seen.load(ivec2(at.add(vec2(x, y))).clamp(ivec2(0), most)).toVar();
        const a4: N = read(0, -1), b4: N = read(0, 1), l4: N = read(-1, 0), r4: N = read(1, 0), a: N = a4.rgb, b: N = b4.rgb, l: N = l4.rgb, r: N = r4.rgb, lo: N = min(min(a, b), min(l, r)), hi: N = max(max(a, b), max(l, r));
        // As much as the gathering has softened it, which is more while the whole picture moves, and never past what is about it by more than a little: no pale rims.
        c.assign(c.add(c.sub(a.add(b).add(l).add(r).mul(0.25)).mul(saturate(length(this.eyes.pan).mul(0.2)).mul(0.45).add(0.5))).clamp(min(lo, c).mul(0.92), max(hi, c).mul(1.06)));
        // On an edge, how much of the pixel is what stands before and how much what lies behind is in its depth. The effects know only one or the other: the pixel gets its share of both, or a warning on the floor would end in steps at every heel.
        If(max(mine.a, max(max(a4.a, b4.a), max(l4.a, r4.a))).sub(min(mine.a, min(min(a4.a, b4.a), min(l4.a, r4.a)))).greaterThan(0.08), () => {
          const front: N = float(1e4).toVar(), back: N = float(-1e4).toVar(), f: N = vec2(0).toVar(), k: N = vec2(0).toVar(), cf: N = c0.toVar(), ck: N = c0.toVar();
          for (const [x, y, own] of [[0, 0, c0], [0, -1, a], [0, 1, b], [-1, 0, l], [1, 0, r]] as const) { const z: N = (textureLoad(this.flat.rt.texture, ivec2(at.add(vec2(x, y))).clamp(ivec2(0), most)) as N).r.toVar(); If(z.lessThan(front.sub(0.01)), () => { front.assign(z); f.assign(vec2(x, y)); cf.assign(own); }); If(z.greaterThan(back.add(0.01)), () => { back.assign(z); k.assign(vec2(x, y)); ck.assign(own); }); }
          If(back.sub(front).greaterThan(0.08), () => {
            // `far`: how much of the pixel lies behind; and `share`: how much of its light comes from there. A dark mark on pale stone takes from the stone and not from whoever stands before it.
            const far: N = saturate(mine.a.sub(this.middle).sub(front).div(back.sub(front))).toVar(), Ff: N = this.fxBuf.at(p.add(f.div(size))).toVar(), Fk: N = this.fxBuf.at(p.add(k.div(size))).toVar(); // shader-ok: eight centimetres at least
            const fromBack: N = ck.mul(far).toVar(), share: N = fromBack.div(max(fromBack.add(cf.mul(far.oneMinus())), 1e-4)).toVar();
            c.mulAssign(mix(vec3(saturate(Ff.a).oneMinus()), vec3(saturate(Fk.a).oneMinus()), share)); fx.assign(vec4(mix(Ff.rgb, Fk.rgb, far), 0));
          });
        });
      });
      c.assign(c.mul(saturate(fx.a).oneMinus()).add(max(fx.rgb, vec3(0))));
      return vec4(select(c.greaterThan(0), min(c, 200), vec3(0)), 1);
    })();
  }

  /** 13-tap downsample. The first level weighs down fireflies and keeps mostly what is bright. */
  private downNode(from: Buf, first: boolean): N {
    return Fn(() => {
      const p: N = uv(), px: N = vec2(1).div(from.px);
      const s = (x: number, y: number): N => {
        const c: N = from.at(p.add(px.mul(vec2(x, y)))).rgb;
        if (!first) return c;
        const v: N = c.toVar();
        return v.div(max(v.r, max(v.g, v.b)).mul(0.12).add(1));
      };
      const inner: N = s(-1, -1).add(s(1, -1)).add(s(-1, 1)).add(s(1, 1)).mul(0.125);
      const outer: N = s(-2, -2).add(s(2, -2)).add(s(-2, 2)).add(s(2, 2)).mul(0.03125);
      const cross_: N = s(0, -2).add(s(-2, 0)).add(s(2, 0)).add(s(0, 2)).mul(0.0625);
      const c: N = inner.add(outer).add(cross_).add(s(0, 0).mul(0.125)).toVar();
      if (first) { const b: N = max(c.r, max(c.g, c.b)); c.mulAssign(smoothstep(0.25, 1.4, b).mul(0.92).add(0.08)); }
      return vec4(c, 1);
    })();
  }

  private upNode(same: Buf, below: Buf): N {
    return Fn(() => {
      const p: N = uv(), px: N = vec2(1).div(below.px);
      const s = (x: number, y: number): N => below.at(p.add(px.mul(vec2(x, y)))).rgb;
      const wide: N = s(0, 0).mul(4).add(s(-1, 0).add(s(1, 0)).add(s(0, -1)).add(s(0, 1)).mul(2)).add(s(-1, -1)).add(s(1, -1)).add(s(-1, 1)).add(s(1, 1)).div(16);
      return vec4(same.at(p).rgb.add(wide), 1);
    })();
  }

  private gradeNode(): N {
    return Fn(() => {
      // The window may be larger than the picture: this is where it is drawn out.
      const p: N = uv();
      const c: N = this.hdr.at(p).rgb.toVar();
      c.addAssign(this.up[0]!.at(p).rgb.mul(this.bloomStrength));
      c.addAssign(vec3(1.0, 0.62, 0.3).mul(this.flare));
      const e: N = p.sub(0.5).mul(vec2(1.05, 1.15)), r2: N = dot(e, e);
      c.mulAssign(float(1).sub(saturate(r2.mul(this.vignette.add(this.despair.mul(1.6)).mul(2.2)))));
      const t: N = (acesFilmicToneMapping as N)(c, this.exposure).toVar();
      // Cold shadows against warm light; the split is what makes the flames read as heat.
      const y: N = dot(t, vec3(0.2126, 0.7152, 0.0722)).toVar();
      t.assign(t.mul(mix(vec3(0.90, 0.99, 1.13), vec3(1.05, 1.0, 0.93), smoothstep(0.02, 0.45, y))));
      t.assign(max(mix(vec3(y), t, this.saturation.mul(float(1).sub(this.despair.mul(0.75)))), 0));
      // A film's curve: a toe that lets go of the blacks, and the middle steeper.
      { const u: N = saturate(t).toVar(); t.assign(mix(t, u.mul(u).mul(float(3).sub(u.mul(2))).mul(0.72).add(u.mul(u).mul(0.28)), this.contrast)); }
      // Lamplight on the sill of a door, soft all the way out.
      const sill: N = saturate(r2.mul(2.4).oneMinus());
      t.addAssign(vec3(1.0, 0.5, 0.18).mul(sill.mul(sill)).mul(this.wash));
      // sRGB encoding by hand: the canvas is written as is.
      const lo: N = t.mul(12.92), hi: N = pow(max(t, 0.0031308), 1 / 2.4).mul(1.055).sub(0.055);
      const s: N = saturate(select(t.lessThanEqual(0.0031308), lo, hi)).toVar();
      const grain: N = interleavedGradientNoise((screenCoordinate as N).xy.add(floor(this.time.mul(24).mod(16)).mul(5.588))).sub(0.5);
      s.addAssign(grain.mul(1.6 / 255));
      return vec4(s, 1);
    })();
  }

  dispose() { this.smoke.dispose(); (this.over.material as NodeMaterial).dispose(); (this.stands.material as NodeMaterial).dispose(); for (const b of this.all) b.rt.dispose(); for (const p of [...this.passes, ...this.late]) (p.quad.material as NodeMaterial).dispose(); }
}
