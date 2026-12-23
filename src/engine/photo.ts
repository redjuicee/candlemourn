/**
 * The photo key: nothing but the picture, and time stands still. The wheel brings the eye nearer, a drag moves it a few steps, Enter keeps what
 * is seen as a file, and the key itself or Esc goes back. While nobody asks for it there is one flag that is read, and no listener.
 * The file is made in the page and handed to the browser; nothing leaves the computer.
 */
import type { CameraRig } from './camera.ts';
import { actOf, keyName } from './keys.ts';

/** How far the eye may go: metres over the floor to either side, and what share of the way to her it may keep. */
export const EYE = { aside: 5, near: 0.6, far: 1.12, step: 0.05, /** Metres: any nearer and the camera cuts off heads. */ least: 10.5 } as const;
const words = (key: string) => `Drag and wheel move the eye. Enter keeps the picture. ${key} goes back.`;

class Photo {
  /** Read by the interface (which then counts the night as paused) and by the main loop. */
  on = false;
  private wants = false; private drags = false; private rig: CameraRig | null = null; private line: HTMLElement | null = null; private timer = 0; private from: AbortController | null = null;

  enter(rig: CameraRig) {
    if (this.on) return;
    this.on = true; this.rig = rig; this.wants = this.drags = false;
    document.body.classList.add('photo');
    this.line ??= Object.assign(document.createElement('p'), { id: 'photoline' }); document.body.append(this.line); this.say(words(keyName('photo')));
    const { signal } = (this.from = new AbortController()), hear = { capture: true, signal } as const;
    const mine = (e: Event) => { e.stopImmediatePropagation(); e.preventDefault(); };
    // Before anybody else hears it. Combinations and the function keys stay the browser's.
    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || /^F\d/.test(e.code)) return;
      mine(e); if (e.repeat) return;
      if (e.code === 'Escape' || actOf(e.code) === 'photo') this.leave(); else if (e.code === 'Enter' || e.code === 'NumpadEnter') this.wants = true;
    }, hear);
    window.addEventListener('mousedown', (e) => { mine(e); this.drags = true; }, hear);
    window.addEventListener('mouseup', () => { this.drags = false; }, hear);
    window.addEventListener('mousemove', (e) => { if (e.buttons === 0) this.drags = false; if (this.drags) this.drag(e.movementX, e.movementY); }, hear);
    window.addEventListener('wheel', (e) => { mine(e); this.nearer(Math.sign(e.deltaY)); }, { ...hear, passive: false });
    // Whoever looks away has the pause page when they come back, and not a still picture that answers to nothing.
    window.addEventListener('blur', () => this.leave(), hear); document.addEventListener('fullscreenchange', () => this.leave(), hear);
  }
  leave() {
    if (!this.on) return;
    this.on = this.wants = false; this.from?.abort(); this.from = null; clearTimeout(this.timer); this.line?.remove(); document.body.classList.remove('photo');
    const r = this.rig!; r.asideX = r.asideZ = 0; r.eye = 1; this.rig = null;
  }
  /** What is under the hand stays under the hand: along the picture as it is, up it as steep as the camera looks. */
  drag(px: number, py: number) {
    const r = this.rig!, k = 2 * Math.tan(r.camera.fov * Math.PI / 360) * r.distance * r.eye / innerHeight, x = -px * k, y = -py * k / 0.79, most = EYE.aside;
    const ax = r.asideX + (x + y) * Math.SQRT1_2, az = r.asideZ + (y - x) * Math.SQRT1_2, far = Math.hypot(ax, az), s = far > most ? most / far : 1;
    r.asideX = ax * s; r.asideZ = az * s;
  }
  nearer(way: number) { const r = this.rig!; r.eye = Math.min(EYE.far, Math.max(EYE.near, EYE.least / r.distance, r.eye + way * EYE.step)); }

  /** Right after the frame was drawn, in the same breath: later the canvas is empty again. */
  drawn(canvas: HTMLCanvasElement) {
    if (!this.wants) return;
    this.wants = false;
    canvas.toBlob((blob) => { // alloc-ok: when somebody presses Enter
      if (!blob) { this.say('The picture could not be kept.'); return; }
      const url = URL.createObjectURL(blob), t = new Date(), two = (n: number) => String(n).padStart(2, '0'); // alloc-ok: the same
      const a = Object.assign(document.createElement('a'), { href: url, download: `candlemourn-${t.getFullYear()}-${two(t.getMonth() + 1)}-${two(t.getDate())}-${two(t.getHours())}${two(t.getMinutes())}${two(t.getSeconds())}.png` }); // alloc-ok: the same
      a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000); this.say('Kept.');
    }, 'image/png');
  }
  private say(text: string) { const l = this.line!; l.textContent = text; l.classList.add('on'); clearTimeout(this.timer); this.timer = setTimeout(() => l.classList.remove('on'), 4500) as unknown as number; } // alloc-ok: when there is something to say
}
export const photo = new Photo();
