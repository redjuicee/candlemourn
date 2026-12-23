import { Vector3, type PerspectiveCamera } from 'three/webgpu';
import type { Query } from '../core/ecs.ts';
import { Corpse, Doorway, Fighter, Folk, Loot, Model, Transform } from '../game/components.ts';
import { Button, type Game } from '../game/game.ts';
import { BOWL } from '../game/data/farthing.ts';
import { Side } from '../game/ids.ts';
import { actOf, walksByKeys, type Act } from './keys.ts';
import { meantBy, pad, PadB, paceOfStick, readPad } from './pad.ts';

/** Mouse, keyboard and controller to `g.input`. The pointer is turned into a floor point again every frame, because the camera moves under it. */
const DOES: Partial<Record<Act, number>> = { q: Button.Q, w: Button.W, e: Button.E, r: Button.R, stand: Button.Stand, step: Button.Step, drink: Button.Drink };
/** Which way each walking key goes, as bits: up, left, down, right. */
const GOES: Partial<Record<Act, number>> = { up: 1, left: 2, down: 4, right: 8 };
const bitOf = (code: string) => { const a = actOf(code); return a ? DOES[a] ?? 0 : 0; }, wayOf = (code: string) => { const a = actOf(code); return a ? GOES[a] ?? 0 : 0; };
/** By MouseEvent.button. */
const BUTTONS: Record<number, number> = { 0: Button.Move, 2: Button.Second };
/** Controller buttons that are a skill of the bar, in pairs. A is not among them: it strikes, takes, opens and talks (padFrame). */
const PAD_DOES = [PadB.X, Button.Second, PadB.Y, Button.Q, PadB.RB, Button.W, PadB.RT, Button.E, PadB.LT, Button.R, PadB.B, Button.Step, PadB.LB, Button.Drink, PadB.Up, Button.Drink] as const;
/** And those that open something. */
const PAD_OPENS = [PadB.Start, 'pause', PadB.Select, 'map', PadB.Down, 'keepsakes', PadB.Right, 'trade', PadB.Left, 'register'] as const;
/** What A is doing for as long as it is down. */
const Hand = { Nothing: 0, Strikes: 1, Takes: 2 } as const;
/** The controller's help: how far off somebody can be meant, how wide the hand points when it is aimed, walked, or left alone (cosines), and how near a thing has to be for A to be about it. */
const HELP = { far: 11, aimed: 0.88, walked: 0.72, still: 0.2, close: 3.2, thing: 2.8, person: 3.2, busy: 6, foot: 1.4, room: 4 };
export class Input {
  /** Pointer in device coordinates, -1..1. */
  nx = 0; ny = 0;
  /** While true (menus, benchmark) nothing reaches the game. */
  blocked = false;
  /** The pointer is over a panel, so clicks belong to it. */
  offUi = false;
  /** A page is open, though the night may go on behind it: the walking keys are its arrows. */
  paged = false;
  private held = 0; private pressed = 0;
  /** Walking keys that are down, and whether the button now down began, or went on, while she was walked by them. */
  private way = 0; private onFoot = false;
  // The controller: which way the hand points, whom it means, what A is about, and the buttons that went down out here and not on a page.
  private handX = 0; private handZ = 1; private meant = 0; private does: number = Hand.Nothing; private thing = 0; private armed = 0; private turned = 0;
  private readonly ray = new Vector3();
  private enemies: Query | null = null; private loot: Query | null = null; private folk: Query | null = null; private doors: Query | null = null;
  onWheel: (d: number) => void = () => {};
  onKey: (code: string) => void = () => {};
  /** A button of the controller that belongs to the interface: opens a page, or takes what stands beside her. True when there was something. */
  onAct: (what: 'pause' | 'map' | 'keepsakes' | 'trade' | 'register' | 'take') => boolean = () => false;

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
      const b = bitOf(e.code), w = wayOf(e.code);
      // In a menu, Space presses the button that has the focus.
      if (b && !this.blocked) { e.preventDefault(); if (!e.repeat) this.down(b); }
      if (w && !this.blocked && !this.paged) { e.preventDefault(); this.way |= w; }
      if (!e.repeat) this.onKey(e.code);
    });
    window.addEventListener('keyup', (e) => { const b = bitOf(e.code); if (b) this.up(b); this.way &= ~wayOf(e.code); });
    window.addEventListener('blur', () => this.release());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.release(); });
  }
  /** Lets go of everything. */
  release() { this.held = 0; this.pressed = 0; this.way = 0; }
  private down(b: number) { this.held |= b; this.pressed |= b; }
  private up(b: number) { this.held &= ~b; }

  frame(g: Game, camera: PerspectiveCamera, now = 0) {
    const i = g.input; i.stickX = i.stickZ = 0; i.pad = false;
    if (this.blocked) { this.pressed = 0; this.held = 0; this.way = 0; this.armed = 0; this.does = Hand.Nothing; g.input.held = 0; g.input.pressed = 0; g.input.hover = 0; return; }
    if (pad.used) { readPad(now); this.padFrame(g, camera); return; }
    const r = this.ray.set(this.nx, this.ny, 0.5).unproject(camera).sub(camera.position), down = Math.max(-r.y, 1e-4), k = camera.position.y / down;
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
    if (walksByKeys()) this.keysFrame(g, camera, best);
  }

  /** Walking by keys, straight over the floor as the picture shows it. The button that strikes then strikes from where she stands, unless it is on something to take. */
  private keysFrame(g: Game, camera: PerspectiveCamera, over: number) {
    const x = (this.way & 8 ? 1 : 0) - (this.way & 2 ? 1 : 0), y = (this.way & 4 ? 1 : 0) - (this.way & 1 ? 1 : 0);
    if (x !== 0 || y !== 0) this.push(g, camera, x, y, 1);
    if (!(this.held & Button.Move) && !(g.input.pressed & Button.Move)) this.onFoot = false; else if (x !== 0 || y !== 0) this.onFoot = true;
    if (this.onFoot && (over < 0 || g.world.has(over, Fighter))) g.input.held |= Button.Stand;
  }
  /** Turns a push on the glass, y down, into one over the floor, `pace` long. */
  private push(g: Game, camera: PerspectiveCamera, x: number, y: number, pace: number) {
    const m = camera.matrixWorld.elements, rx = m[0]!, rz = m[2]!, dx = rx * x - rz * y, dz = rz * x + rx * y, d = Math.sqrt(dx * dx + dz * dz);
    if (d < 1e-4) return; g.input.stickX = (dx / d) * pace; g.input.stickZ = (dz / d) * pace;
  }

  /** The controller. She walks where the left stick goes and points where the right one does, or else where she walks; the nearest of the dead that way is the one meant. */
  private padFrame(g: Game, camera: PerspectiveCamera) {
    const i = g.input, { world } = g, e = g.player; this.held = this.pressed = this.way = 0; i.pad = true;
    if (e < 0) return;
    const x = Transform.x[e]!, z = Transform.z[e]!, pace = paceOfStick(Math.sqrt(pad.lx * pad.lx + pad.ly * pad.ly)), aims = pad.rx * pad.rx + pad.ry * pad.ry > 0.16;
    if (aims) { this.push(g, camera, pad.rx, pad.ry, 1); this.handX = i.stickX; this.handZ = i.stickZ; }
    i.stickX = i.stickZ = 0;
    if (pace > 0) { this.push(g, camera, pad.lx, pad.ly, pace); if (!aims) { this.handX = i.stickX / pace; this.handZ = i.stickZ / pace; } }
    // Hands off: it stays where it pointed last, until she turns by herself.
    else if (!aims && this.turned !== Transform.rot[e]!) { this.handX = Math.sin(Transform.rot[e]!); this.handZ = Math.cos(Transform.rot[e]!); }
    this.turned = Transform.rot[e]!;

    const foe = g.home.inside ? -1 : this.whom(g, x, z, aims ? HELP.aimed : pace > 0 ? HELP.walked : HELP.still, !aims && pace === 0), fx = foe < 0 ? 0 : Transform.x[foe]! - x, fz = foe < 0 ? 0 : Transform.z[foe]! - z, d = foe < 0 ? Infinity : Math.sqrt(fx * fx + fz * fz);
    this.meant = world.ref(foe);
    i.hover = this.meant; i.aimX = foe < 0 ? x + this.handX * 4 : x + fx; i.aimZ = foe < 0 ? z + this.handZ * 4 : z + fz;
    // Out of a fight, what lies or stands beside her is what A is about, and says so.
    const near = d > HELP.busy ? this.beside(g, x, z, HELP.thing) : d > HELP.room ? this.beside(g, x, z, HELP.foot) : -1; if (near >= 0 && this.does !== Hand.Strikes) i.hover = world.ref(near);

    const p = pad.pressed, on = pad.down; pad.pressed = 0; this.armed = (this.armed | p) & on;
    for (let k = 0; k < PAD_OPENS.length; k += 2) if (p & (1 << (PAD_OPENS[k] as number))) { this.onAct(PAD_OPENS[k + 1] as 'map'); return; }
    let held = 0, pressed = 0;
    for (let k = 0; k < PAD_DOES.length; k += 2) { const b = 1 << PAD_DOES[k]!; if (this.armed & b) held |= PAD_DOES[k + 1]!; if (p & b) pressed |= PAD_DOES[k + 1]!; }
    const A = 1 << PadB.A;
    if (p & A) {
      if (d <= HELP.busy && near < 0) this.does = Hand.Strikes;
      else if (d > HELP.busy && this.onAct('take')) this.does = Hand.Nothing;
      else if (near >= 0) { this.does = Hand.Takes; this.thing = world.ref(near); pressed |= Button.Move; }
      else this.does = g.home.inside ? Hand.Nothing : Hand.Strikes;
    }
    if (!(this.armed & A)) this.does = Hand.Nothing;
    if (this.does === Hand.Takes) {
      const t = world.deref(this.thing); if (t < 0 || (pace > 0 && !(p & A))) this.does = Hand.Nothing; else { held |= Button.Move; i.hover = this.thing; i.aimX = Transform.x[t]!; i.aimZ = Transform.z[t]!; if (p & A) i.stickX = i.stickZ = 0; }
    } else if (this.does === Hand.Strikes) held |= pace === 0 && d > 1.2 && d < HELP.close + 1 ? Button.Move : Button.Move | Button.Stand; // a step or two up to whoever is meant is part of the blow
    i.held = held; i.pressed |= pressed;
  }
  /** Whoever of the dead is meant, or -1. The one meant before is kept a little longer, so that the mark does not jump about. */
  private whom(g: Game, x: number, z: number, cos: number, still: boolean): number {
    this.enemies ??= g.world.query(Fighter, Model); // alloc-ok: once
    const had = this.meant ? g.world.deref(this.meant) : -1; let best = -1, least = Infinity;
    for (let n = 0; n < this.enemies.count; n++) {
      const e = this.enemies.ids[n]!; if (Fighter.side[e] !== Side.Dead || Model.hidden[e] || g.world.has(e, Corpse)) continue;
      const dx = Transform.x[e]! - x, dz = Transform.z[e]! - z, close = dx * dx + dz * dz < HELP.close * HELP.close;
      // Hands off the sticks: somebody who stands right beside her is meant wherever she looks.
      const s = meantBy(dx, dz, this.handX, this.handZ, still && close ? -1 : cos, HELP.far) * (e === had ? 0.7 : 1);
      if (s < least && g.nav.sight(x, z, Transform.x[e]!, Transform.z[e]!)) { least = s; best = e; }
    }
    return best;
  }
  /** The nearest thing to take, person to talk to or door to go through within reach, or -1; what lies before her sooner than what lies behind. */
  private beside(g: Game, x: number, z: number, reach: number): number {
    this.loot ??= g.world.query(Loot, Transform); this.folk ??= g.world.query(Folk, Transform); this.doors ??= g.world.query(Doorway, Transform); // alloc-ok: once
    let best = -1, least = Infinity;
    for (let kind = 0; kind < 3; kind++) {
      const q = kind === 0 ? this.loot : kind === 1 ? this.folk : this.doors; if (kind === 1 && !g.home.inside) continue;
      for (let n = 0; n < q.count; n++) {
        const e = q.ids[n]!; if (kind === 2) { const at = Doorway.index[e]!; if (!(at >= 3 ? g.home.inside : g.level.lamps[at]?.lit === true)) continue; }
        const s = meantBy(Transform.x[e]! - x, Transform.z[e]! - z, this.handX, this.handZ, -1, kind === 0 ? reach : Math.min(HELP.person, reach + 0.4)); if (s < least) { least = s; best = e; }
      }
    }
    return best;
  }
}
