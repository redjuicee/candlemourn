/**
 * The controller: read once a frame, and only while one is plugged in (the browser makes a new list and new objects for every look at it,
 * a few hundred bytes; without a controller nothing is asked and nothing is made). By the standard layout, whoever made it.
 */
export const PadB = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, Select: 8, Start: 9, LS: 10, RS: 11, Up: 12, Down: 13, Left: 14, Right: 15 } as const;

export const pad = {
  /** One is plugged in, and it is what was touched last. */
  here: false, used: false,
  /** Both sticks, -1 to 1, y down. */
  lx: 0, ly: 0, rx: 0, ry: 0,
  /** Bit per button (1 << PadB): down now, and gone down since somebody last took notice. */
  down: 0, pressed: 0,
  /** Called when the hand goes from the mouse to the controller or back, and when the cable is pulled while it is being played with. */
  changed: (() => {}) as () => void, lost: (() => {}) as () => void,
  /** Called at every press for as long as somebody waits for one: the sound, which a browser keeps asleep until a hand has done something. */
  awaited: null as (() => void) | null,
};
/** A stick rests somewhere inside this, and is all the way out from there. */
export const REST = 0.2, FULL = 0.8;
/** How fast a stick that is `r` far out walks her: from a stroll at the edge of rest to full from 80 of 100. */
export function paceOfStick(r: number): number { return r <= REST ? 0 : r >= FULL ? 1 : 0.3 + (0.7 * (r - REST)) / (FULL - REST); }

/**
 * How well somebody dx, dz away is meant by a hand that points along ax, az (one long). Smaller is better, Infinity is not at all. Whoever is
 * nearest counts, and a little how straight ahead they are. `cos` is the edge of the cone, `far` how long it is.
 */
export function meantBy(dx: number, dz: number, ax: number, az: number, cos: number, far: number): number {
  const d = Math.sqrt(dx * dx + dz * dz); if (d > far) return Infinity; if (d < 0.05) return 0;
  const c = (dx * ax + dz * az) / d; return c < cos ? Infinity : d * (1 + (1 - c) * 1.5);
}

let slot = -1, seen = -1, device: Gamepad | null = null;
/** Looks, once for each picture however often it is called. `now` is the time the browser gives the frame. */
export function readPad(now: number) {
  if (!pad.here || now === seen) return; seen = now;
  const all = navigator.getGamepads(); // alloc-ok: only with a controller plugged in; the browser gives no other way
  let p: Gamepad | null = slot >= 0 ? all[slot] ?? null : null;
  if (!p || !p.connected) { p = null; slot = -1; for (let i = 0; i < all.length; i++) { const q = all[i]; if (q && q.connected && q.buttons.length >= 10 && q.axes.length >= 2) { p = q; slot = i; break; } } }
  device = p;
  if (!p) { pad.down = pad.pressed = 0; pad.lx = pad.ly = pad.rx = pad.ry = 0; return; }
  const b = p.buttons, a = p.axes, was = pad.down; let bits = 0;
  for (let i = 0; i < b.length && i < 16; i++) if (b[i]!.pressed || b[i]!.value > 0.35) bits |= 1 << i;
  if (pad.awaited && bits & ~was) pad.awaited();
  pad.down = bits; pad.pressed = (pad.pressed | (bits & ~was)) & bits;
  pad.lx = a[0] ?? 0; pad.ly = a[1] ?? 0; pad.rx = a[2] ?? 0; pad.ry = a[3] ?? 0;
  if (!pad.used && (pad.pressed !== 0 || pad.lx * pad.lx + pad.ly * pad.ly > 0.2 || pad.rx * pad.rx + pad.ry * pad.ry > 0.2)) { pad.used = true; pad.changed(); }
}
/** The mouse or a key has been touched. */
export function padAside() { if (!pad.used) return; pad.used = false; pad.changed(); }

let quietTill = 0;
/** A short shake in the hands: the heavy motor and the light one, 0 to 1. Ten in a second are the most, and a harder one goes over a softer. */
export function rumble(heavy: number, light: number, ms: number) {
  if (!pad.used || !device || heavy + light < 0.02) return; const now = performance.now(); if (now < quietTill && heavy < 0.5) return; quietTill = now + 100;
  const act = (device as { vibrationActuator?: { playEffect?(type: string, o: object): Promise<unknown> } }).vibrationActuator;
  act?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, heavy), weakMagnitude: Math.min(1, light) })?.catch?.(() => {}); // alloc-ok: when a blow lands, with a controller
}

if (typeof window !== 'undefined') {
  window.addEventListener('gamepadconnected', () => { pad.here = true; });
  window.addEventListener('gamepaddisconnected', () => {
    let left = false; for (const p of navigator.getGamepads()) if (p && p.connected) left = true;
    const played = pad.used; pad.here = left; slot = -1; device = null; pad.down = pad.pressed = 0; pad.lx = pad.ly = pad.rx = pad.ry = 0;
    if (played) { padAside(); pad.lost(); }
  });
  // Only what a hand did: what the interface sends itself (ui/walk.ts) is not a key.
  let far = 0;
  window.addEventListener('mousemove', (e) => { if (!pad.used || !e.isTrusted) return; far += Math.abs(e.movementX) + Math.abs(e.movementY); if (far > 12) { far = 0; padAside(); } }, { passive: true });
  window.addEventListener('mousedown', (e) => { if (e.isTrusted) padAside(); }, true);
  window.addEventListener('keydown', (e) => { if (e.isTrusted) padAside(); }, true);
}
