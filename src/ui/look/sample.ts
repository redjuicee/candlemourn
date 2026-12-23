/** Every piece of the look on one page: /src/ui/look/sample.html on the dev server. */
import { CHERISHED, ITEMS } from '../../game/text.ts';
import type { Item } from '../../game/game.ts';
import { keepsakePicture, loadKeepsakes, loadPictures, setMark, slotMark } from '../atlas.ts';
import { h, measure } from '../dom.ts';
import { button, cell, forgeLook, heading, keyCap, price, rule, tabs } from './look.ts';
measure(1);
await Promise.all([loadPictures(), loadKeepsakes(), forgeLook()]);
const pic = (i: number, r: number) => keepsakePicture({ line: (r === 2 ? CHERISHED : ITEMS)[i]!.flavour } as Item), row = (...c: Node[]) => h('div', 'r', ...c), no = () => { /* only a picture */ };
const off = button('Not enough', no); off.disabled = true;
const at = button('Chosen', no, { cls: 'at' }), mark = slotMark(); setMark(mark, 1); const picked = cell(1, pic(6, 1), 'button'); picked.classList.add('at');
const tip = h('div', 'lk-tip', h('h4', 'lk-r1', 'Good Boots of the Fourth Stair'), h('p', 'lk-quiet', 'Resoled twice. The left one squeaks.'), h('div', 'facts', h('span', '', '+12% damage'), h('span', '', '+9 health'))); tip.style.position = 'relative';
document.body.append(
  h('div', 'lk-page wax', h('h2', 'lk-title', 'Tobit Fenn'), h('p', 'lk-quiet', 'Never forgets a thing. Never remembers a face.'), rule(),
    tabs(['Buy', 'Sell', 'Bought back'], no).el, row(cell(0, pic(0, 0), 'button'), cell(0, pic(2, 0), 'button'), cell(1, pic(4, 1), 'button'), picked, cell(2, pic(0, 2), 'button'), cell(2, pic(3, 2), 'button'), cell(-1, mark)),
    heading('In the bag'), row(button('Buy it', no, { main: true }), button('Leave', no), at, off, button('Wear', no, { small: true, key: 'E' })),
    heading('Prices and keys'), row(price(175), price(590, false), keyCap('Q'), keyCap('Space'), keyCap('Esc'))),
  h('div', '', tip));
(window as unknown as { ready: boolean }).ready = true;
