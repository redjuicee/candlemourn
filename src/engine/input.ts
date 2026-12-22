import { Vector3, type PerspectiveCamera } from 'three/webgpu';
import type { Query } from '../core/ecs.ts';
import { Corpse, Fighter, Loot, Model, Transform } from '../game/components.ts';
import { Button, type Game } from '../game/game.ts';
import { Side } from '../game/ids.ts';

/** Mouse and keyboard to `g.input`. The pointer is turned into a floor point again every frame, because the camera moves under it. */
const KEYS: Record<string, number> = { KeyQ: Button.Censer, KeyW: Button.Vigil, KeyE: Button.Snuff, KeyR: Button.Dawnfall, KeyF: Button.Stand, Space: Button.Wickstep, Digit1: Button.Chrism, ShiftLeft: Button.Stand, ShiftRight: Button.Stand };
export class Input {
  /** Pointer in device coordinates, -1..1. */
  nx = 0; ny = 0;
  /** While true (menus, benchmark) nothing reaches the game. */
  blocked = false;
  /** The pointer is over a panel, so clicks belong to it. */
  offUi = false;
  private held = 0; private pressed = 0;
  private readonly ray = new Vector3();
  private enemies: Query | null = null; private loot: Query | null = null;
  onWheel: (d: number) => void = () => {};
  onKey: (code: string) => void = () => {};

  constructor(el: HTMLElement) {
    const at = (e: MouseEvent) => { this.nx = (e.clientX / innerWidth) * 2 - 1; this.ny = 1 - (e.clientY / innerHeight) * 2; };
    window.addEventListener('pointermove', at, { passive: true });
    el.addEventListener('pointerdown', (e) => { at(e); el.focus(); if (!this.offUi) this.down(e.button === 2 ? Button.Lance : e.button === 0 ? Button.Move : 0); });
    window.addEventListener('pointerup', (e) => this.up(e.button === 2 ? Button.Lance : e.button === 0 ? Button.Move : 0));
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('wheel', (e) => this.onWheel(Math.sign(e.deltaY)), { passive: true });
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      const b = KEYS[e.code];
      if (b) { this.down(b); e.preventDefault(); }
      if (e.code === 'Tab' || e.code === 'F3' || e.code === 'AltLeft') e.preventDefault();
      this.onKey(e.code);
    });
    window.addEventListener('keyup', (e) => { const b = KEYS[e.code]; if (b) this.up(b); });
    window.addEventListener('blur', () => { this.held = 0; });
  }
  private down(b: number) { this.held |= b; this.pressed |= b; }
  private up(b: number) { this.held &= ~b; }

  frame(g: Game, camera: PerspectiveCamera) {
    if (this.blocked) { this.pressed = 0; this.held = 0; g.input.held = 0; g.input.pressed = 0; g.input.hover = 0; return; }
    const i = g.input, r = this.ray.set(this.nx, this.ny, 0.5).unproject(camera).sub(camera.position), down = Math.max(-r.y, 1e-4), k = camera.position.y / down;
    i.aimX = camera.position.x + r.x * k; i.aimZ = camera.position.z + r.z * k;
    i.held = this.held; i.pressed |= this.pressed; this.pressed = 0;
    // Hover: test the ray at chest height, so pointing at a body works and not only at its feet.
    this.enemies ??= g.world.query(Fighter, Model); this.loot ??= g.world.query(Loot, Transform);
    let best = -1, bestD = 1;
    for (let n = 0; n < this.enemies.count; n++) {
      const e = this.enemies.ids[n]!;
      if (Fighter.side[e] !== Side.Dead || g.world.has(e, Corpse) || Model.hidden[e]) continue;
      const s = Model.scale[e]!, h = 0.85 * s, kk = (camera.position.y - h) / down, dx = camera.position.x + r.x * kk - Transform.x[e]!, dz = camera.position.z + r.z * kk - Transform.z[e]!, rad = 0.85 * s, d = (dx * dx + dz * dz) / (rad * rad);
      if (d < bestD) { bestD = d; best = e; }
    }
    if (best < 0) for (let n = 0; n < this.loot.count; n++) { const e = this.loot.ids[n]!, dx = i.aimX - Transform.x[e]!, dz = i.aimZ - Transform.z[e]!, d = (dx * dx + dz * dz) / 0.49; if (d < bestD) { bestD = d; best = e; } }
    i.hover = g.world.ref(best);
  }
}
