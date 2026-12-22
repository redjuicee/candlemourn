import { PerspectiveCamera } from 'three/webgpu';
import { clamp, damp, lerp } from '../core/math.ts';
import { Transform } from '../game/components.ts';
import type { Game } from '../game/game.ts';
import type { View } from './view.ts';

/** Fixed-angle camera: yaw 45 degrees, 52 degrees down, a long lens so the view stays close to isometric. */
const PITCH = (52 * Math.PI) / 180, DEFAULT = 20;
export class CameraRig {
  readonly camera = new PerspectiveCamera(32, 16 / 9, 7, 64);
  distance = DEFAULT;
  wanted = DEFAULT;
  private x = 0; private z = 0; private lead = 0; private leadZ = 0;
  private wide = 0;
  private shakeAmp = 0; private shakeLeft = 0; private shakeFull = 1;
  /** The last scene: draws back and lifts its head until the great candle and its flame are in the picture. */
  candle = false;
  private candleX = NaN; private candleZ = 0; private of: Game['dungeon'] | null = null; private last = 0;
  /** Set by scenes that want to frame something else than the Mourner; weight 0..1. */
  pullX = 0; pullZ = 0; pull = 0;

  snap(x: number, z: number) { this.x = x; this.z = z; this.lead = this.leadZ = 0; }
  shake(strength: number, seconds: number) { if (strength >= this.shakeAmp * (this.shakeLeft / this.shakeFull)) { this.shakeAmp = strength; this.shakeLeft = this.shakeFull = Math.max(0.05, seconds); } }
  zoom(delta: number) { this.wanted = clamp(this.wanted + delta, 14, 24); }

  frame(v: View, g: Game, alpha: number, dt: number, time: number) {
    const e = g.player;
    if (e >= 0) {
      const px = lerp(Transform.px[e]!, Transform.x[e]!, alpha), pz = lerp(Transform.pz[e]!, Transform.z[e]!, alpha);
      this.lead = damp(this.lead, clamp((g.input.aimX - px) * 0.1, -1.1, 1.1), 3, dt); this.leadZ = damp(this.leadZ, clamp((g.input.aimZ - pz) * 0.1, -1.1, 1.1), 3, dt);
      const tx = lerp(px + this.lead, this.pullX, this.pull), tz = lerp(pz + this.leadZ, this.pullZ, this.pull);
      this.x = damp(this.x, tx - 2.2 * this.wide, 11, dt); this.z = damp(this.z, tz - 1.8 * this.wide, 11, dt);
    }
    // In the Keeping the view opens a little and leans towards the great candle, so he and it stay in the picture.
    this.wide = damp(this.wide, g.level.bossPhase > 0 && g.level.state !== 'dead' ? 1 : 0, 1.2, dt);
    this.distance = damp(this.distance, this.wanted * (1 + 0.22 * this.wide), 8, dt);
    if (this.of !== g.dungeon) this.findCandle(g);
    // Slow to begin and slow to stop. It never comes back: after this there is only the dark.
    this.last = this.candle && this.candleX === this.candleX ? Math.min(1, this.last + dt / 3.4) : 0;
    const k = this.last * this.last * (3 - 2 * this.last), fx = lerp(this.x, this.candleX === this.candleX ? this.candleX + 4.6 : this.x, k), fz = lerp(this.z, this.candleX === this.candleX ? this.candleZ + 3.0 : this.z, k);
    const pitch = PITCH - 0.3 * k, distance = this.distance * (1 + 0.24 * k), high = 0.9 + 1.7 * k;
    v.focusX = fx; v.focusZ = fz;
    let ox = 0, oy = 0;
    if (this.shakeLeft > 0) {
      const k = this.shakeAmp * (this.shakeLeft / this.shakeFull) ** 2 * 0.35;
      ox = Math.sin(time * 71) * k + Math.sin(time * 113) * k * 0.5; oy = Math.sin(time * 83 + 1) * k;
      this.shakeLeft = Math.max(0, this.shakeLeft - dt);
    }
    const c = this.camera, flat = Math.cos(pitch) * distance * Math.SQRT1_2;
    c.position.set(fx + flat + ox * Math.SQRT1_2, Math.sin(pitch) * distance + high + oy, fz + flat - ox * Math.SQRT1_2);
    c.lookAt(fx + ox * Math.SQRT1_2, high + oy, fz - ox * Math.SQRT1_2);
    c.updateMatrixWorld();
  }
  /** How much more of the floor is in the picture than usual. A lower camera also sees further. */
  get reach() { return (this.distance / DEFAULT) * (1 + 0.8 * this.last); }

  private findCandle(g: Game) {
    const { pieces: p, pieceNames } = (this.of = g.dungeon), id = pieceNames.indexOf('great_candle');
    this.candleX = NaN;
    if (id >= 0) for (let i = 0; i < p.count; i++) if (p.piece[i] === id) { this.candleX = p.x[i]!; this.candleZ = p.z[i]!; }
  }
}
