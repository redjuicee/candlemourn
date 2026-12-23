/**
 * The pages: keepsakes, trade, the dipping pot, the cupboard, and Ida. One open at a time.
 *
 * They are drawn when they open and when `itemsVersion`, the pennies or the person change, never by the frame.
 * The choice is the same one for mouse and keys: pointing moves it, arrows move it, and the sheet follows it.
 */
import type { Game } from '../../game/game.ts';
import { Where } from '../../game/game.ts';
import { NpcId, UiSound } from '../../game/ids.ts';
import { fits } from '../../game/keepsakes.ts';
import { keepsakePicture } from '../atlas.ts';
import { fit, Flag, h, Mover, onResize } from '../dom.ts';
import { pointerOver, uiSound } from '../shell.ts';
import { CupboardPage } from './cupboard.ts';
import { KeepsakesPage } from './keepsakes.ts';
import { CraftPage } from './craft.ts';
import { WaysPage } from './ways.ts';
import { HousePage } from './house.ts';
import type { Host, Page, PageName } from './page.ts';
import { of, type Cell } from './parts.ts';
import { evening } from './people.ts';
import { PotPage } from './pot.ts';
import { sheet, Tip } from './sheet.ts';
import { TalkPage } from './talk.ts';
import { TradePage } from './trade.ts';
import type { Slip } from '../nights/pictures.ts';

/** Its bit among the parts of the interface that take the pointer. */
const PART = 1;
/** Steps of the simulation. */
const STIR = 2;

export class Pages implements Host {
  readonly el = h('div', 'pages'); g!: Game;
  readonly pages: Record<PageName, Page>;
  private readonly tip = new Tip(); private readonly on: Flag; private readonly house: Flag; private readonly table: Flag;
  private now: Page | null = null; private name: PageName | null = null;
  private version = -1; private pennies = -1; private talking = 0; private cursor: Element | null = null; private byKeys = false;
  // Dragging
  private held: Cell | null = null; private dragging = false; private downX = 0; private downY = 0; private dropped = -1e9;
  private readonly ghost = h('div', 'ghost'); private readonly ghostAt = new Mover(this.ghost); private under: Element | null = null;

  constructor(root: HTMLElement, slip: Slip) {
    this.pages = { keepsakes: new KeepsakesPage(this, slip), trade: new TradePage(this), pot: new PotPage(this), cupboard: new CupboardPage(this), talk: new TalkPage(this), craft: new CraftPage(this), ways: new WaysPage(this), house: new HousePage(this) };
    for (const p of Object.values(this.pages)) {
      this.el.append(p.el);
      p.el.addEventListener('pointerenter', () => { pointerOver(PART, true); });
      p.el.addEventListener('pointerleave', () => { pointerOver(PART, false); if (!this.dragging && !this.byKeys) this.point(null); });
      p.el.addEventListener('pointerover', (e) => { if (!this.dragging) this.hover(e.target as Element); });
      p.el.addEventListener('click', (e) => { const c = this.cellAt(e.target as Element); if (c && performance.now() - this.dropped > 80) { this.point(c.el); this.press(p, c); } });
      // A press never leaves the keyboard on a button, where a held Enter would press it again and again.
      p.el.addEventListener('mousedown', (e) => e.preventDefault());
      p.el.addEventListener('click', () => { this.stir(); });
      p.el.addEventListener('auxclick', (e) => { const c = e.button === 1 ? this.cellAt(e.target as Element) : null; if (c && !c.settling) { e.preventDefault(); this.point(c.el); this.stir(); p.tie(c); } });
      p.el.addEventListener('contextmenu', (e) => { e.preventDefault(); const c = this.cellAt(e.target as Element); if (c) { this.point(c.el); this.press(p, c, true); } });
      p.el.addEventListener('pointerdown', (e) => { const c = this.cellAt(e.target as Element); if (e.button === 0 && c?.item && c.where !== Where.Shelf) { this.held = c; this.downX = e.clientX; this.downY = e.clientY; } });
    }
    this.el.append(this.tip.el, this.ghost);
    root.append(this.el);
    this.on = new Flag(this.el, 'on'); this.house = new Flag(this.el, 'house'); this.table = new Flag(root, 'attable');
    window.addEventListener('pointermove', (e) => this.drag(e)); window.addEventListener('pointerup', (e) => this.release(e)); window.addEventListener('pointercancel', () => this.letGo());
    window.addEventListener('blur', () => this.letGo()); onResize(this.fits);
  }
  /** Up to which step the night has to go on for what was just asked of it to be done, while it otherwise waits for the reader (../index.ts). Counted in steps and not in seconds: after a long frame a short one may have none in it. */
  private stirTo = 0;
  get stirred() { return this.g.tick < this.stirTo; }
  private stir() { this.stirTo = this.g.tick + STIR; }
  private press(p: Page, c: Cell, other = false) { if (c.settling) return; this.stir(); if (other) p.alt(c); else p.act(c); }
  get open() { return this.now !== null; }
  /** Which page is up, or null. */
  get showing() { return this.name; }

  /** Opens her keepsakes, or shuts whatever is open. */
  toggle(g: Game, want = !this.open) { this.g = g; if (!want) this.close(); else if (!this.open) this.show('keepsakes'); }
  /** K: her years in the trade, or shut again. From her keepsakes it is the next page. */
  craft(g: Game) { this.g = g; if (this.name === 'craft') this.close(); else if (!this.name || this.name === 'keepsakes' || this.name === 'pot' || this.name === 'ways') this.show('craft', this.open); }
  /** Everything the house still wants, from the board: with nobody in particular. */
  mending(g: Game) { this.g = g; if (this.name !== 'house') this.show('house', this.open); }
  /** Shut by the player: whoever she was talking to is told. */
  close() { if (!this.now) return; if (this.name !== 'keepsakes' && this.g.home.talking > 0) this.g.commands.leave(); this.show(null); }
  redraw() { this.version = -1; this.frame(this.g); }
  to(page: PageName) { this.show(page, true); }

  private show(name: PageName | null, quiet = false) {
    if (name === this.name) return;
    this.letGo(); this.point(null);
    if (this.now) { this.now.el.classList.remove('on'); this.now.el.inert = true; this.now.shut(); }
    if (!name) this.stirTo = 0; this.name = name; this.now = name ? this.pages[name] : null;
    if (!quiet) uiSound(name ? UiSound.Open : UiSound.Close);
    this.on.set(!!name); const house = !!name && name !== 'keepsakes' && ((name !== 'craft' && name !== 'ways') || this.g.home.talking > 0); this.house.set(house); this.table.set(house);
    if (!this.now) { pointerOver(PART, false); return; }
    this.now.open(); this.now.draw(); this.version = this.g.ps.itemsVersion; this.pennies = this.g.ps.pennies;
    this.now.el.inert = false; this.now.el.classList.add('on'); this.fits();
    // The pointer may already lie where the page came up.
    if (this.now.el.matches(':hover')) pointerOver(PART, true);
  }

  frame(g: Game) {
    this.g = g;
    if (g.home.talking !== this.talking) { this.talking = g.home.talking; this.meet(g); }
    if (!this.now || (this.version === g.ps.itemsVersion && this.pennies === g.ps.pennies)) return;
    this.version = g.ps.itemsVersion; this.pennies = g.ps.pennies;
    this.now.draw(); this.fits(); this.point(this.cursor, true);
  }
  private readonly fits = () => { if (this.now) fit(this.now.el, this.house.value); };
  /** She has come up to somebody, or walked off. */
  private meet(g: Game) {
    const who = this.talking;
    if (!who) { if (this.name !== 'keepsakes' && ((this.name !== 'craft' && this.name !== 'ways') || this.house.value)) this.show(null); return; }
    if (this.now) this.show(null, true);
    this.show(who === NpcId.Maud ? 'pot' : who === NpcId.Ida ? (evening(g) ? 'talk' : 'cupboard') : 'trade');
  }

  // ------------------------------------------------------------------------------------ the choice
  private cellAt(e: Element | null): Cell | null { const b = e?.closest?.('.cell'); return (b && of.get(b)) ?? null; }
  private hover(e: Element) {
    const b = e.closest('.nav');
    if (b) { this.byKeys = false; this.point(b); } else if (!this.byKeys) this.point(null);
  }
  private point(el: Element | null, again = false) {
    if (el && (el as HTMLElement).hidden) el = null;
    if (el === this.cursor && !again) return;
    this.cursor?.classList.remove('at'); this.cursor = el; el?.classList.add('at');
    const c = this.cellAt(el), it = c?.item ?? null;
    this.now?.at(c);
    const look = c && it && this.now ? this.now.look(c, it) : null;
    if (!look || !c || !it) { this.tip.hide(); return; }
    const other = !fits(it, this.g.ps.cls), on = this.g.ps.equipped, main = sheet(it, other ? { ...look, on, compare: false, against: null, other } : { ...look, on }), worn = look.compare && !other ? look.against : null;
    this.tip.show(c.el, main, ...(worn ? [sheet(worn, { worn: true, on })] : []));
  }

  /** Returns true when the key was ours. */
  key(e: KeyboardEvent): boolean {
    const p = this.now; if (!p) return false;
    const c = this.cellAt(this.cursor);
    switch (e.code) {
      case 'ArrowRight': this.towards(1, 0); break;
      case 'ArrowLeft': this.towards(-1, 0); break;
      case 'ArrowDown': this.towards(0, 1); break;
      case 'ArrowUp': this.towards(0, -1); break;
      case 'Enter': case 'NumpadEnter':
        if (e.repeat) break;
        if (c) this.press(p, c); else if (this.cursor) (this.cursor as HTMLElement).click(); else { this.byKeys = true; this.point(p.first()); if (!this.cellAt(this.cursor)) (this.cursor as HTMLElement | null)?.click(); }
        if (this.cursor && ((this.cursor as HTMLElement).hidden || !this.cursor.isConnected)) this.point(p.first());
        break;
      case 'KeyX': case 'Delete': case 'Backspace': if (c && !e.repeat) this.press(p, c, true); break;
      case 'KeyF': if (c && !e.repeat && !c.settling) { this.stir(); p.tie(c); } break;
      case 'KeyS': if (!e.repeat) { p.sort(); this.stir(); } break;
      default: return false;
    }
    e.preventDefault();
    return true;
  }
  /** To the nearest thing in that direction. */
  private towards(dx: number, dy: number) {
    const p = this.now!; this.byKeys = true;
    if (!this.cursor || !p.el.contains(this.cursor)) { this.point(p.first()); return; }
    const a = this.cursor.getBoundingClientRect(), ax = (a.left + a.right) / 2, ay = (a.top + a.bottom) / 2;
    let best: Element | null = null, least = Infinity;
    for (const el of p.el.querySelectorAll('.nav')) {
      if (el === this.cursor || (el as HTMLButtonElement).disabled) continue;
      const b = el.getBoundingClientRect(); if (!b.width) continue;
      // Along the way: from edge to edge. Across it: only what does not overlap counts.
      const along = dx ? (dx > 0 ? b.left - a.right : a.left - b.right) : dy > 0 ? b.top - a.bottom : a.top - b.bottom;
      if (along < -4) continue;
      const over = dx ? Math.max(0, b.top - a.bottom, a.top - b.bottom) : Math.max(0, b.left - a.right, a.left - b.right);
      const off = dx ? Math.abs((b.top + b.bottom) / 2 - ay) : Math.abs((b.left + b.right) / 2 - ax);
      const score = Math.max(0, along) + over * 4 + off * 0.35;
      if (score < least) { least = score; best = el; }
    }
    if (best) { uiSound(UiSound.Hover); this.point(best); }
  }

  // ------------------------------------------------------------------------------------ dragging
  private drag(e: PointerEvent) {
    if (!this.held) return;
    if (!this.dragging) {
      if (Math.hypot(e.clientX - this.downX, e.clientY - this.downY) < 7) return;
      const it = this.held.item; if (!it) { this.held = null; return; }
      this.dragging = true; this.tip.hide(); this.held.el.classList.add('lifted'); this.el.classList.add('dragging');
      this.ghost.replaceChildren(keepsakePicture(it)); this.ghost.classList.add('on'); this.now?.at(this.held);
    }
    this.ghostAt.to(e.clientX, e.clientY);
    const u = this.cellAt(document.elementFromPoint(e.clientX, e.clientY))?.el ?? null;
    if (u !== this.under) { this.under?.classList.remove('over'); this.under = u; u?.classList.add('over'); }
  }
  private release(e: PointerEvent) {
    const from = this.held, was = this.dragging; if (!from) return;
    const el = was ? document.elementFromPoint(e.clientX, e.clientY) : null;
    this.letGo();
    if (!was || !this.now || !from.item) return;
    this.dropped = performance.now();
    this.stir(); this.now.drop(from, this.cellAt(el), !el?.closest('.pg'));
    this.now.at(null);
  }
  private letGo() {
    if (this.dragging) { this.held?.el.classList.remove('lifted'); this.el.classList.remove('dragging'); this.ghost.classList.remove('on'); this.under?.classList.remove('over'); this.under = null; }
    this.held = null; this.dragging = false;
  }
}
