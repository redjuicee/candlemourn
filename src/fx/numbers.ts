import { BufferAttribute, BufferGeometry, CanvasTexture, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshBasicNodeMaterial, NoColorSpace } from 'three/webgpu';
import { Fn, attribute, cameraProjectionMatrix, cameraViewMatrix, float, max, mix, saturate, select, texture, uniform, varyingProperty, vec2, vec4 } from 'three/tsl';
import { ramp } from './ramp.ts';
import { Instances } from './buffer.ts';
import type { Rgb } from './palette.ts';
import { premultiplied, spread } from './particles.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

const CAP = 320, NAMES = ['n0', 'n1', 'n2'] as const, F = NAMES.length * 4, LIFE = 0.85;

/** Damage numbers: one instance per digit, written once, in one draw call. No strings are made. */
export class Numbers {
  readonly mesh: Mesh;
  private readonly inst: Instances;
  private readonly now: { value: number } = uniform(0) as N;
  private head = 0; private fresh = 0; private until = 0;

  constructor() {
    const quad = new BufferGeometry();
    quad.setAttribute('position', new BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
    quad.setIndex([0, 1, 2, 0, 2, 3]);
    this.inst = new Instances(quad, CAP, NAMES);
    this.mesh = new Mesh(this.inst.geometry, this.material());
    this.mesh.name = 'fx numbers'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 30; this.mesh.matrixAutoUpdate = false;
  }

  /** `height` in metres of the figures. pop: extra size at the start, for heavy and critical hits. */
  add(value: number, x: number, y: number, z: number, color: Rgb, height: number, pop: number) {
    let v = Math.max(1, Math.round(value)), digits = 1;
    for (let t = v; t >= 10; t = Math.floor(t / 10)) digits++;
    const ox = spread(0.28), oy = spread(0.12), now = this.now.value, d = this.inst.data;
    for (let i = digits - 1; i >= 0; i--) {
      const o = this.head * F;
      d[o] = x; d[o + 1] = y + oy; d[o + 2] = z; d[o + 3] = now;
      d[o + 4] = (i - (digits - 1) / 2) * 0.56; d[o + 5] = v % 10; d[o + 6] = height; d[o + 7] = pop;
      d[o + 8] = color[0]; d[o + 9] = color[1]; d[o + 10] = color[2]; d[o + 11] = ox;
      v = Math.floor(v / 10);
      this.head = (this.head + 1) % CAP; if (this.fresh < CAP) this.fresh++;
    }
    this.until = now + LIFE;
  }

  begin(time: number) { this.now.value = time; }
  end(warm: boolean) {
    if (this.fresh > 0) {
      const from = this.head - this.fresh;
      if (this.fresh >= CAP) this.inst.upload(0, CAP);
      else if (from >= 0) this.inst.upload(from, this.head);
      else { this.inst.upload(CAP + from, CAP); this.inst.upload(0, this.head); }
      this.fresh = 0;
    }
    this.inst.flush();
    const on = this.now.value < this.until;
    this.inst.geometry.instanceCount = on ? CAP : 1;
    this.mesh.visible = warm || on;
  }
  clear() { this.inst.data.fill(0); this.fresh = CAP; this.until = 0; }

  private material() {
    const W = 64, H = 96, canvas = document.createElement('canvas');
    canvas.width = W * 10; canvas.height = H;
    const c = canvas.getContext('2d')!;
    c.fillStyle = '#000'; c.fillRect(0, 0, canvas.width, H);
    c.font = `700 ${H * 0.86}px Georgia, "Times New Roman", serif`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 10; i++) {
      c.strokeStyle = '#0f0'; c.lineWidth = 11; c.strokeText(String(i), W * (i + 0.5), H * 0.8);
      c.fillStyle = '#0f0'; c.fillText(String(i), W * (i + 0.5), H * 0.8);
      c.fillStyle = '#f00'; c.fillText(String(i), W * (i + 0.5), H * 0.8);
    }
    const tex = new CanvasTexture(canvas);
    tex.colorSpace = NoColorSpace; tex.minFilter = LinearMipmapLinearFilter; tex.magFilter = LinearFilter; tex.generateMipmaps = true;

    const m = new MeshBasicNodeMaterial();
    m.name = 'fx numbers'; premultiplied(m);
    const vUv: N = varyingProperty('vec2', 'fnUv'), vCol: N = varyingProperty('vec4', 'fnCol'), now: N = this.now;
    m.vertexNode = Fn(() => {
      const n0: N = attribute('n0', 'vec4'), n1: N = attribute('n1', 'vec4'), n2: N = attribute('n2', 'vec4'), corner: N = attribute('position', 'vec3');
      const age: N = now.sub(n0.w), t: N = saturate(age.div(LIFE)).toVar();
      const alive: N = n1.z.greaterThan(0).and(age.greaterThanEqual(0)).and(age.lessThan(LIFE));
      const pop: N = mix(n1.w.add(1), float(1), ramp(0, 0.16, t)), size: N = n1.z.mul(pop).toVar();
      const view: N = cameraViewMatrix.mul(vec4(n0.xyz, 1)).toVar();
      const rise: N = t.oneMinus().mul(t.oneMinus()).oneMinus().mul(0.75);
      view.xy.addAssign(vec2(n2.w.add(n1.x.add(corner.x.mul(0.667)).mul(size)), rise.add(corner.y.mul(size))));
      vUv.assign(vec2(n1.y.add(corner.x).add(0.5).div(10), corner.y.add(0.5)));
      vCol.assign(vec4(n2.xyz, ramp(1, 0.6, t)));
      return select(alive, cameraProjectionMatrix.mul(view), vec4(0, 0, 2, 1));
    })();
    m.fragmentNode = Fn(() => {
      const g: N = texture(tex, vUv);
      const a: N = max(g.x, g.y.mul(0.85)).mul(vCol.w);
      return vec4(vCol.xyz.mul(g.x).mul(vCol.w), a);
    })();
    return m;
  }
}
