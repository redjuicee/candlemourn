import { Vector3, type PerspectiveCamera } from 'three/webgpu';
import type { Query } from '../core/ecs.ts';
import { Corpse, Doorway, Fighter, Folk, Loot, Model, Transform } from '../game/components.ts';
import { Button, type Game } from '../game/game.ts';
import { BOWL } from '../game/data/farthing.ts';
import { Side } from '../game/ids.ts';

/** Mouse and keyboard to `g.input`. The pointer is turned into a floor point again every frame, because the camera moves under it. */
const KEYS: Record<string, number> = { KeyQ: Button.Q, KeyW: Button.W, KeyE: Button.E, KeyR: Button.R, KeyF: Button.Stand, Space: Button.Step, Digit1: Button.Drink, ShiftLeft: Button.Stand, ShiftRight: Button.Stand };
/** By MouseEvent.button. */
const BUTTONS: Record<number, number> = { 0: Button.Move, 2: Button.Second };
export class Input {
  /** Pointer in device coordinates, -1..1. */
  nx = 0; ny = 0;
  /** While true (menus, benchmark) nothing reaches the game. */
  blocked = false;
  /** The pointer is over a panel, so clicks belong to it. */
  offUi = false;
  private held = 0; private pressed = 0;
  private readonly ray = new Vector3();
  private enemies: Query | null = null; private loot: Query | null = null; private folk: Query | null = null; private doors: Query | null = null;
  onWheel: (d: number) => void = () => {};
  onKey: (code: string) => void = () => {};

  constructor(el: HTMLElement) {
    const at = (e: MouseEvent) => { this.nx = (e.clientX / innerWidth) * 2 - 1; this.ny = 1 - (e.clientY / innerHeight) * 2; };
    // Mouse events, not pointer events: a second button pressed while the first is held makes no pointerdown.
    window.addEventListener('mousemove', (e) => {
      at(e);
      // Let go outside the window, or swallowed by something else: nothing sticks.
      if ((e.buttons & 1) === 0) this.held &= ~Button.Move;
      if ((e.buttons & 2) === 0) this.held &= ~Button.Second;
    }, { passive: true });
    el.addEventListener('mousedown', (e) => { at(e); e.preventDefault(); el.focus(); if (!this.offUi && !this.blocked) this.down(BUTTONS[e.button] ?? 0); });
    window.addEventListener('mouseup', (e) => this.up(BUTTONS[e.button] ?? 0));
    window.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('wheel', (e) => this.onWheel(Math.sign(e.deltaY)), { passive: true });
    window.addEventListener('keydown', (e) => {
      // Alt never acts here, but a lone tap would move the focus to the browser's menu.
      if (e.code === 'Tab' || e.code === 'F3' || e.code === 'AltLeft') e.preventDefault();
      // Combinations belong to the browser and the system.
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const b = KEYS[e.code];
      // In a menu, Space presses the button that has the focus.
      if (b && !this.blocked) { e.preventDefault(); if (!e.repeat) this.down(b); }
      if (!e.repeat) this.onKey(e.code);
    });
    window.addEventListener('keyup', (e) => { const b = KEYS[e.code]; if (b) this.up(b); });
    window.addEventListener('blur', () => this.release());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.release(); });
  }
  /** Lets go of everything. */
  release() { this.held = 0; this.pressed = 0; }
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
    // People and open doors, only where there are any: at chest height, a door as wide as it is.
    this.folk ??= g.world.query(Folk, Transform); this.doors ??= g.world.query(Doorway, Transform); // alloc-ok: once
    if (best < 0 && this.folk.count > 0) {
      const kk = (camera.position.y - 1) / down, hx = camera.position.x + r.x * kk, hz = camera.position.z + r.z * kk;
      if (g.home.inside) for (let n = 0; n < this.folk.count; n++) { const e = this.folk.ids[n]!, dx = hx - Transform.x[e]!, dz = hz - Transform.z[e]!, d = (dx * dx + dz * dz) / 0.64; if (d < bestD) { bestD = d; best = e; } }
      if (best < 0) for (let n = 0; n < this.doors.count; n++) {
        const e = this.doors.ids[n]!, at = Doorway.index[e]!, low = at === BOWL, dx = (low ? i.aimX : hx) - Transform.x[e]!, dz = (low ? i.aimZ : hz) - Transform.z[e]!, d = (dx * dx + dz * dz) / (low ? 0.36 : 0.81); // a bowl stands on the floor
        if (d < bestD && (at >= 3 ? g.home.inside : g.level.lamps[at]?.lit === true)) { bestD = d; best = e; }
      }
    }
    i.hover = g.world.ref(best);
  }
}
