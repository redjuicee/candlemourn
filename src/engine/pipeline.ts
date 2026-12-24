import {
  Color, DataTexture, DepthTexture, FloatType, HalfFloatType, LinearFilter, Matrix4, NearestFilter, NodeMaterial, QuadMesh, RenderTarget, RGBAFormat, RedFormat, RepeatWrapping, RGFormat, UnsignedByteType, Vector2, Vector3, Vector4, WebGPUCoordinateSystem,
  type PerspectiveCamera, type Scene, type Texture, type WebGPURenderer,
} from 'three/webgpu';
import {
  Break, Fn, If, Loop, abs, acesFilmicToneMapping, cos, cross, dot, exp, float, floor, int, interleavedGradientNoise, ivec2, length, max, min, mix, positionView, pow, saturate, screenCoordinate, select, sin, smoothstep, texture, textureLoad, uniform, uv, vec2, vec3, vec4,
} from './tsl.ts';
import type { Quality } from './quality.ts';
import type { LightGrid } from './lights.ts';
import { ripple } from './river.ts';
import { FAR_LEVEL, type Sky } from './sky.ts';
import { dustAt, towardsSun } from './sunrays.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/**
 * The frame, pass by pass:
 *   scene (HDR colour + depth) → ambient occlusion → haze (small) → beams of light (half size) → both together → effects → combine → bloom → grade → FXAA, upscale, sharpen.
 *
 * Every target is allocated once at its largest size. Dynamic resolution only moves the viewport
 * inside them, so changing the render scale never allocates, recompiles or stalls.
 */
class Buf {
  readonly rt: RenderTarget;
  /** xy: used fraction of the target, zw: largest uv that is safe to sample with a linear filter. */
  readonly used = uniform(new Vector4(1, 1, 1, 1)) as N;
  /** Used size in pixels. */
  readonly px = uniform(new Vector2(1, 1)) as N;
  readonly share: number;
  constructor(share: number, options: ConstructorParameters<typeof RenderTarget>[2] = {}) {
    this.share = share;
    this.rt = new RenderTarget(4, 4, { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, generateMipmaps: false, ...options });
  }
  allocate(w: number, h: number) { this.rt.setSize(Math.max(2, Math.ceil(w * this.share)), Math.max(2, Math.ceil(h * this.share))); }
  setScale(k: number) {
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

function pass(name: string, node: N): QuadMesh {
  const m = new NodeMaterial();
  m.name = name; m.fragmentNode = node; m.depthTest = false; m.depthWrite = false;
  const q = new QuadMesh(m);
  q.name = name;
  return q;
}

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
  private readonly hdr: Buf;
  private readonly down: Buf[] = [];
  private readonly up: Buf[] = [];
  private readonly ldr: Buf;
  private readonly all: Buf[] = [];
  private readonly passes: { quad: QuadMesh; to: Buf | null }[] = [];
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
  readonly time: N;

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
    this.sceneBuf = buf(1, { depthBuffer: true, depthTexture: this.depth });
    const half = quality.ao ? 0.5 : 0; // a tier without it keeps two pixels
    this.ao = buf(half, { format: RGFormat }); this.aoBlur = buf(half, { format: RGFormat });
    this.fog = buf(quality.fogScale); this.fogBlur = buf(quality.fogScale);
    this.beam = buf(quality.beamScale, { format: RGFormat }); this.beamBlur = buf(quality.beamScale, { format: RGFormat }); this.air = buf(quality.beamScale); this.smoke = smokeSheet();
    this.fxBuf = buf(quality.fxScale);
    this.hdr = buf(1);
    for (let i = 0; i < quality.bloomLevels; i++) { const share = quality.bloomFrom * 0.5 ** i; this.down.push(buf(share)); if (i < quality.bloomLevels - 1) this.up.push(buf(share)); }
    this.ldr = buf(1, { type: UnsignedByteType });

    if (quality.ao) {
      this.passes.push({ quad: pass('ao', this.aoNode()), to: this.ao });
      this.passes.push({ quad: pass('ao blur', this.aoBlurNode()), to: this.aoBlur });
    }
    this.passes.push({ quad: pass('haze', this.fogNode(lights, sky)), to: this.fog });
    this.passes.push({ quad: pass('haze blur', this.fogBlurNode()), to: this.fogBlur });
    this.passes.push({ quad: pass('beams', this.beamNode(sky)), to: this.beam });
    this.passes.push({ quad: pass('beams blur x', this.beamBlurNode(this.beam, 1, 0)), to: this.beamBlur });
    this.passes.push({ quad: pass('air', this.airNode(sky)), to: this.air });
    this.passes.push({ quad: pass('combine', this.combineNode(sky)), to: this.hdr });
    for (let i = 0; i < quality.bloomLevels; i++) this.passes.push({ quad: pass(`bloom down ${i}`, this.downNode(i === 0 ? this.hdr : this.down[i - 1]!, i === 0)), to: this.down[i]! });
    for (let i = quality.bloomLevels - 2; i >= 0; i--) this.passes.push({ quad: pass(`bloom up ${i}`, this.upNode(this.down[i]!, i === quality.bloomLevels - 2 ? this.down[i + 1]! : this.up[i + 1]!)), to: this.up[i]! });
    this.passes.push({ quad: pass('grade', this.gradeNode()), to: this.ldr });
    this.passes.push({ quad: pass('output', this.outputNode()), to: null });
  }

  /** Allocates every target for an internal size. Only on start and when the window changes. */
  resize(w: number, h: number, outW: number, outH: number) {
    for (const b of this.all) b.allocate(w, h);
    this.outSize.value.set(outW, outH);
    this.setScale(1);
  }
  /** The render scale of this picture: 1, or less while the card is behind (drs.ts). */
  scale = 1;
  setScale(k: number) { this.scale = k; for (let i = 0; i < this.all.length; i++) this.all[i]!.setScale(k); }

  render(scene: Scene, fxScene: Scene, camera: PerspectiveCamera) {
    const r = this.renderer;
    const e = camera.projectionMatrixInverse.elements, a = this.away.value as Vector2, b = this.aside.value as Vector4;
    // WebGPU's depth runs from 0 to 1, WebGL's from -1, kept as 0 to 1.
    if (camera.coordinateSystem === WebGPUCoordinateSystem) a.set(e[11]!, e[15]!); else a.set(e[11]! * 2, e[15]! - e[11]!);
    b.set(e[0]! * 2, e[5]! * -2, e[12]! - e[0]!, e[13]! + e[5]!);
    this.viewInv.value.copy(camera.matrixWorld);
    this.camPos.value.setFromMatrixPosition(camera.matrixWorld);
    { const m = camera.matrixWorld.elements; this.up_.value.set(m[1]!, m[5]!, m[9]!); this.across_.value.set(m[0]!, m[4]!, m[8]!); this.along_.value.set(m[2]!, m[6]!, m[10]!); }
    this.projScale.value = camera.projectionMatrix.elements[5]! * 0.5;
    this.fitShadow(camera);
    r.setRenderTarget(this.sceneBuf.rt);
    // Everything here is one draw for many copies all over the picture, so there is no order by distance to find.
    // They stand in the scene as they should be drawn: bodies, walls, and last the floor, most of which is hidden by then.
    r.sortObjects = false;
    r.render(scene, camera);
    r.sortObjects = true;
    r.setRenderTarget(this.fxBuf.rt);
    r.render(fxScene, camera);
    for (let i = 0; i < this.passes.length; i++) {
      const p = this.passes[i]!;
      r.setRenderTarget(p.to ? p.to.rt : this.mirror);
      p.quad.render(r);
    }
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
  private behind(): N { return this.metres((textureLoad(this.depth, ivec2((screenCoordinate as N).xy.div(this.fxBuf.px).clamp(0, 0.99999).mul(this.sceneBuf.px))) as N).r); }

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
        const spin: N = interleavedGradientNoise((screenCoordinate as N).xy).mul(Math.PI * 2).toVar();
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
    const { fogSteps, fogLights } = this.quality, TOP = 7;
    return Fn(() => {
      const { dir, t0, t1 } = this.way(uv(), TOP);
      const stepLen: N = max(t1.sub(t0), 0).div(fogSteps).toVar();
      const jitter: N = interleavedGradientNoise((screenCoordinate as N).xy).toVar();
      const light: N = vec3(0).toVar(), through: N = float(1).toVar();
      Loop({ start: int(0), end: int(fogSteps), type: 'int', condition: '<', name: 'fogStep' }, ({ fogStep }: N) => {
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
    const { beamSteps: STEPS, beamShadows } = this.quality, vault = sky.vault, TOP = vault ? 10.5 : 7, LOOK = 9;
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
        const stepLen: N = to.sub(from).div(STEPS).toVar(), jitter: N = interleavedGradientNoise((screenCoordinate as N).xy).toVar(); // shader-ok: a count
        // Forward scattering: beams are brightest when we look towards their source.
        const phase: N = (sky.rays ? towardsSun(dot(dir, sky.direction)) : pow(max(dot(dir, sky.direction).mul(0.5).add(0.5), 0.001), 3).mul(1.4).add(0.35)).toVar();
        const lanes = beamShadows && sky.key ? this.shadowAlong(sky, dir) : null, through: N = float(1).toVar();
        Loop({ start: int(0), end: int(STEPS), type: 'int', condition: '<', name: 'beamStep' }, ({ beamStep }: N) => {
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
      let air: N;
      if (this.quality.ao) {
        // Both are half the size. The occlusion carries its own distances, so one set of weights does for the two of them.
        const near: N = this.metres(this.depthAt(p)).toVar(), at: N = p.mul(this.aoBlur.px).sub(0.5).toVar(), i: N = floor(at).toVar(), f: N = at.sub(i).toVar(), all: N = float(0).toVar(), ao: N = float(0).toVar();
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
      const fog: N = air, fx: N = this.fxBuf.at(p).toVar();
      // A third of what hangs before the Mourner is left out, so that a beam never hides who one is.
      c.assign(c.mul(fog.a).add(fog.rgb.mul(seen.a.min(1).mul(0.34).add(0.66))));
      c.assign(c.mul(saturate(fx.a).oneMinus()).add(fx.rgb));
      // Stops a single bad or infinite pixel from spreading through bloom.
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
      return vec4(s, dot(s, vec3(0.299, 0.587, 0.114)));
    })();
  }

  /** FXAA in the style of its console version, then a light sharpen that follows the upscale. */
  private outputNode(): N {
    return Fn(() => {
      const p: N = uv(), px: N = vec2(1).div(this.ldr.px).toVar();
      const mid: N = this.ldr.at(p).toVar();
      const nw: N = this.ldr.at(p.add(px.mul(vec2(-0.5, -0.5)))).a, ne: N = this.ldr.at(p.add(px.mul(vec2(0.5, -0.5)))).a;
      const sw: N = this.ldr.at(p.add(px.mul(vec2(-0.5, 0.5)))).a, se: N = this.ldr.at(p.add(px.mul(vec2(0.5, 0.5)))).a;
      const lo: N = min(mid.a, min(min(nw, ne), min(sw, se))).toVar(), hi: N = max(mid.a, max(max(nw, ne), max(sw, se))).toVar();
      const out: N = mid.rgb.toVar();
      const edge: N = If(hi.sub(lo).greaterThan(max(hi.mul(0.125), 0.025)), () => {
        const d: N = vec2(sw.add(se).sub(nw.add(ne)), nw.add(sw).sub(ne.add(se))).toVar();
        const reduce: N = max(nw.add(ne).add(sw).add(se).mul(0.03125), 0.0078125);
        const k: N = float(1).div(min(abs(d.x), abs(d.y)).add(reduce));
        d.assign(d.mul(k).clamp(-8, 8).mul(px));
        const a: N = this.ldr.at(p.add(d.mul(-1 / 6))).add(this.ldr.at(p.add(d.mul(1 / 6)))).mul(0.5).toVar();
        const b: N = a.mul(0.5).add(this.ldr.at(p.add(d.mul(-0.5))).add(this.ldr.at(p.add(d.mul(0.5)))).mul(0.25)).toVar();
        out.assign(select(b.a.lessThan(lo).or(b.a.greaterThan(hi)), a.rgb, b.rgb));
      });
      if (this.quality.sharpen) edge.Else(() => {
        const around: N = this.ldr.at(p.add(px.mul(vec2(0, -1)))).rgb.add(this.ldr.at(p.add(px.mul(vec2(0, 1)))).rgb).add(this.ldr.at(p.add(px.mul(vec2(-1, 0)))).rgb).add(this.ldr.at(p.add(px.mul(vec2(1, 0)))).rgb).mul(0.25);
        out.assign(saturate(mid.rgb.add(mid.rgb.sub(around).mul(0.28))));
      });
      return vec4(out, 1);
    })();
  }

  dispose() { this.smoke.dispose(); for (const b of this.all) b.rt.dispose(); for (const p of this.passes) (p.quad.material as NodeMaterial).dispose(); }
}
