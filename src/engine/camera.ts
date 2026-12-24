import { PerspectiveCamera } from 'three/webgpu';
import { clamp, damp, lerp } from '../core/math.ts';
import { Transform } from '../game/components.ts';
import type { Game } from '../game/game.ts';
import { AreaId } from '../game/ids.ts';
import type { View } from './view.ts';

/** Fixed-angle camera: yaw 45 degrees, 52 degrees down, a long lens so the view stays close to isometric. */
const PITCH = (52 * Math.PI) / 180, DEFAULT = 17;
/** How far towards the last house of the Round the picture goes at the end, from the middle of the floor. */
const HOUSE_AT = 0.72;

export class CameraRig {
  readonly camera = new PerspectiveCamera(32, 16 / 9, 4.5, 64);
  distance = DEFAULT;
  wanted = DEFAULT;
  private x = 0; private z = 0; private lead = 0; private leadZ = 0;
  private wide = 0;
  private shakeAmp = 0; private shakeLeft = 0; private shakeFull = 1;
  /** The last scene: draws back and lifts its head until the great candle and its flame are in the picture. */
  candle = false;
  private candleX = NaN; private candleZ = 0; private of: Game['dungeon'] | null = null; private last = 0; private phase = 0; private meet = 0;
  /** Set by scenes that want to frame something else than the Mourner; weight 0..1. */
  pullX = 0; pullZ = 0; pull = 0;

  /** The photo key moves the eye, over the floor and nearer (engine/photo.ts). */
  asideX = 0; asideZ = 0; eye = 1;

  /** A smaller room is looked at from a little nearer. */
  closer = 1;

  snap(x: number, z: number) { this.x = x; this.z = z; this.lead = this.leadZ = this.nudgeX = this.nudgeZ = 0; }
  shake(strength: number, seconds: number) { if (strength >= this.shakeAmp * (this.shakeLeft / this.shakeFull)) { this.shakeAmp = strength; this.shakeLeft = this.shakeFull = Math.max(0.05, seconds); } }
  /** A blow that lands takes the picture with it: a hand's breadth the way it went, and back. `far` in metres; a smaller one during a larger is dropped. */
  nudge(dx: number, dz: number, far: number) { if (far * far > this.nudgeX * this.nudgeX + this.nudgeZ * this.nudgeZ) { this.nudgeX = dx * far; this.nudgeZ = dz * far; } }
  private nudgeX = 0; private nudgeZ = 0;
  zoom(delta: number) { this.wanted = clamp(this.wanted + delta, 12, 23); }

  frame(v: View, g: Game, alpha: number, dt: number, time: number) {
    const e = g.player;
    if (e >= 0) {
      const px = lerp(Transform.px[e]!, Transform.x[e]!, alpha), pz = lerp(Transform.pz[e]!, Transform.z[e]!, alpha);
      this.lead = damp(this.lead, clamp((g.input.aimX - px) * 0.1, -1.1, 1.1), 3, dt); this.leadZ = damp(this.leadZ, clamp((g.input.aimZ - pz) * 0.1, -1.1, 1.1), 3, dt);
      const calm = 1 - 0.5 * this.wide, tx = lerp(px + this.lead * calm, this.pullX, this.pull), tz = lerp(pz + this.leadZ * calm, this.pullZ, this.pull);
      this.x = damp(this.x, tx - 1.4 * this.wide, 11, dt); this.z = damp(this.z, tz - 1.1 * this.wide, 11, dt);
    }
    // In the Keeping the view opens a little and leans towards the great candle, so he and it stay in the picture.
    this.wide = damp(this.wide, g.level.bossPhase > 0 && g.level.state !== 'dead' ? 1 : 0, 1.2, dt);
    this.distance = damp(this.distance, this.wanted * this.closer * (1 + 0.22 * this.wide), 8, dt);
    if (this.of !== g.dungeon) this.findCandle(g);
    // While Osmer gets up from his bench the picture opens towards the candle he guards, and closes again before his first blow.
    const phase = g.level.bossPhase;
    if (phase > 0 && this.phase === 0) this.meet = 1.7;
    this.phase = phase; this.meet = Math.max(0, this.meet - dt);
    // Slow to begin and slow to stop.
    const goal = this.candleX !== this.candleX ? 0 : this.candle ? 1 : this.meet > 0 ? 0.8 : 0, by = dt / (this.candle ? 3.4 : 2);
    this.last += clamp(goal - this.last, -by, by);
    const k = this.last * this.last * (3 - 2 * this.last);
    let toX = this.candleX === this.candleX ? this.candleX + 4.6 - this.x : 0, toZ = this.candleX === this.candleX ? this.candleZ + 3 - this.z : 0;
    // In the fight the Mourner must stay in the picture, however far off the candle is.
    if (!this.candle) { const far = Math.sqrt(toX * toX + toZ * toZ), most = far > 3.6 ? 3.6 / far : 1; toX *= most; toZ *= most; }
    const fx = this.x + toX * k + this.asideX, fz = this.z + toZ * k + this.asideZ;
    const pitch = PITCH - 0.24 * k - 0.06 * this.wide, distance = this.distance * this.eye * (1 + 0.24 * k), high = 0.9 + 1.7 * k;
    v.focusX = fx; v.focusZ = fz;
    let ox = 0, oy = 0;
    if (this.shakeLeft > 0) {
      const k = this.shakeAmp * (this.shakeLeft / this.shakeFull) ** 2 * 0.35;
      ox = Math.sin(time * 71) * k + Math.sin(time * 113) * k * 0.5; oy = Math.sin(time * 83 + 1) * k;
      this.shakeLeft = Math.max(0, this.shakeLeft - dt);
    }
    // `ox` runs along the picture and `oy` up it; a nudge lies on the floor.
    const nx = this.nudgeX, nz = this.nudgeZ, less = Math.exp(-13 * dt);
    this.nudgeX = nx * nx + nz * nz < 1e-6 ? 0 : nx * less; this.nudgeZ = nx * nx + nz * nz < 1e-6 ? 0 : nz * less;
    const c = this.camera, flat = Math.cos(pitch) * distance * Math.SQRT1_2;
    c.position.set(fx + nx + flat + ox * Math.SQRT1_2, Math.sin(pitch) * distance + high + oy, fz + nz + flat - ox * Math.SQRT1_2);
    c.lookAt(fx + nx + ox * Math.SQRT1_2, high + oy, fz + nz - ox * Math.SQRT1_2);
    c.updateMatrixWorld();
  }
  /** How much more of the floor is in the picture than usual. A lower camera also sees further. */
  get reach() { return (this.distance / DEFAULT) * (1 + 0.8 * this.last); }

  private findCandle(g: Game) {
    const { pieces: p, pieceNames } = (this.of = g.dungeon), id = pieceNames.indexOf('great_candle');
    this.candleX = NaN;
    if (id >= 0) for (let i = 0; i < p.count; i++) if (p.piece[i] === id) { this.candleX = p.x[i]!; this.candleZ = p.z[i]!; }
    if (id >= 0 && this.candleX === this.candleX) return;
    // At the Ferry School it is the water behind the lamp, and what comes on across it.
    const deck = g.dungeon.arenaLamps;
    if (g.dungeon.area === AreaId.School && deck.length > 0) {
      let x = 0, z = 0; for (let i = 0; i < deck.length; i++) { x += deck[i]!.x / deck.length; z += deck[i]!.z / deck.length; }
      this.candleX = x - 7.6; this.candleZ = z - 6.2;
      return;
    }
    // In the Round it is the gate with the lit window behind it, and the lane to both sides.
    const house = pieceNames.indexOf('last_house');
    if (house >= 0 && deck.length > 0) for (let i = 0; i < p.count; i++) if (p.piece[i] === house) {
      let x = 0, z = 0; for (let k = 0; k < deck.length; k++) { x += deck[k]!.x / deck.length; z += deck[k]!.z / deck.length; }
      this.candleX = x + (p.x[i]! - x) * HOUSE_AT - 4.6; this.candleZ = z + (p.z[i]! - z) * HOUSE_AT - 3;
      return;
    }
    // At the Weir it is the wheel she stands under that everybody looks at.
    const wheel = pieceNames.indexOf('great_wheel'), { boss } = g.dungeon;
    let near = 20 * 20;
    if (wheel >= 0) for (let i = 0; i < p.count; i++) if (p.piece[i] === wheel) {
      const d = (p.x[i]! - boss.x) ** 2 + (p.z[i]! - boss.z) ** 2;
      if (d < near) { near = d; this.candleX = p.x[i]!; this.candleZ = p.z[i]!; }
    }
  }
}
