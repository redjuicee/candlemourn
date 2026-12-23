/** Farthing's leaf in the register: what is on his collar, what he can do, what he learns next, and Bess's three scarves. Made when the leaf is turned to. */
import { DOG, DogAsk, FARTHING, LEARNS, Learn } from '../../game/data/farthing.ts';
import type { Game } from '../../game/game.ts';
import { FARTHING_UI as W, LEARNED, SCARF_UI, SCARVES, TOGETHER } from '../../game/words/farthing.ts';
import { h, svg } from '../dom.ts';
import { price } from '../look/look.ts';

/** Him, sitting, in ink and one wash; the scarf he has on in its colours. */
const WOOL = ['', '#2f5f9c', '#c08a1c', '#4d7a3a'], STRIPE = ['', '#d9d2bd', '#6d4a22', '#e0d6b4'];
const portrait = (scarf: number) => `<svg viewBox="0 0 200 210" aria-hidden="true"><ellipse cx="104" cy="194" rx="74" ry="9" fill="#4b3a28" opacity=".18"/>
<path d="M143 184c22 3 40-4 45-19 3-9-3-13-7-7-6 10-20 14-34 9z" fill="#8c5a35" stroke="#2c1d11" stroke-width="2.4" stroke-linejoin="round"/>
<path d="M82 86c-7 22-13 44-14 66-1 16 0 29-5 37-3 5 3 7 12 7h18c5 0 5-6 2-9l4-24 12 25c2 6 6 8 14 8h26c14 0 20-14 16-32-5-25-23-42-34-63-5-10-8-18-11-24z" fill="#a06a40" stroke="#2c1d11" stroke-width="2.600" stroke-linejoin="round"/>
<path d="M118 188c-9-10-9-29 4-38 9-6 22-4 28 4M86 122c-3 14-3 28 0 40M79 189v5M86 190v5" fill="none" stroke="#2c1d11" stroke-width="2" stroke-linecap="round" opacity=".75"/>
<path d="M92 36c10-10 28-11 38 0 6 7 8 17 6 27-3 17-15 27-28 28-7 1-13-1-18-5-11 5-25 5-35-1-8-4-9-13-1-16 11-4 21-9 28-18 3-6 6-11 10-15z" fill="#a9734a" stroke="#2c1d11" stroke-width="2.600" stroke-linejoin="round"/>
<path d="M118 35c13-1 24 9 26 25 1 13-3 25-9 27-7 2-12-9-14-22-1-11-5-20-9-25z" fill="#7a4b2b" stroke="#2c1d11" stroke-width="2.400" stroke-linejoin="round"/><path d="M93 35c-3-6-3-11 1-15 3 3 6 7 7 11" fill="#7a4b2b" stroke="#2c1d11" stroke-width="2.200" stroke-linejoin="round"/>
<ellipse cx="55" cy="72" rx="6.500" ry="5" fill="#20140c"/><path d="M58 79c5 4 14 5 22 2" fill="none" stroke="#2c1d11" stroke-width="2" stroke-linecap="round"/><circle cx="91" cy="55" r="3.800" fill="#20140c"/><circle cx="89.800" cy="53.600" r="1.200" fill="#f3e2bd"/><path d="M84 46c4-3 9-3 13 0" fill="none" stroke="#2c1d11" stroke-width="1.600" stroke-linecap="round" opacity=".6"/>
${scarf ? `<path d="M85 86c14 9 34 8 47-6 5 4 7 10 5 15-15 13-40 15-57 5-2-5 0-11 5-14z" fill="${WOOL[scarf]}" stroke="#2c1d11" stroke-width="2.200" stroke-linejoin="round"/><path d="M96 91l-2 14M110 92l1 15M124 87l5 13" stroke="${STRIPE[scarf]}" stroke-width="5"/><path d="M90 101l16 3-5 36-17-3z" fill="${WOOL[scarf]}" stroke="#2c1d11" stroke-width="2.200" stroke-linejoin="round"/><path d="M88 113l15 3M86 126l15 3" stroke="${STRIPE[scarf]}" stroke-width="5"/>` : `<path d="M86 87c13 8 31 7 43-5" fill="none" stroke="#4a2f18" stroke-width="6" stroke-linecap="round"/><circle cx="98" cy="101" r="8" fill="#b8863c" stroke="#2c1d11" stroke-width="2"/><path d="M94 101h8" stroke="#5a3a14" stroke-width="1.600"/>`}</svg>`;
const ball = (k: number) => `<svg viewBox="0 0 60 44"><circle cx="24" cy="23" r="16" fill="${WOOL[k]}" stroke="#2c1d11" stroke-width="1.800"/><path d="M11 17c8-5 18-6 27 0M9 24c9-5 21-6 31-1M12 32c8-5 17-5 25-1" fill="none" stroke="${STRIPE[k]}" stroke-width="2.600" stroke-linecap="round"/><path d="M38 31c6 6 11 2 18 5" fill="none" stroke="${WOOL[k]}" stroke-width="2.600" stroke-linecap="round"/></svg>`;

export function dogLeaf(g: Game, again: () => void): HTMLElement[] {
  const c = g.home.register.counts, n = (id: string) => c[id] ?? 0, learned = n(DOG.learned), scarf = n(DOG.scarf), next = LEARNS[learned], have = [n(DOG.nights), n(DOG.fetched), n(DOG.petted)] as const, words = [TOGETHER.nights, TOGETHER.fetched, TOGETHER.petted];
  const ask = (what: number) => { g.commands.dog(what); setTimeout(again, 60); };
  const one = (name: string, line: string, cls: string, more: HTMLElement[] = []) => h('li', cls, h('b', '', name), h('span', 'line', line), ...more);
  const steps = LEARNED.map((l, i) => i < learned ? one(l.name, l.line, 'known') : i === learned && next
    ? one(l.name, l.line, 'next', [h('span', 'needs', ...next.map((of, k) => { const fill = h('i'); fill.style.transform = `scaleX(${Math.min(1, have[k]! / of)})`; return h('span', 'need', h('span', 'track', fill), h('em', '', `${Math.min(have[k]!, of)} / ${of} ${words[k]}`)); }))])
    : one('\u00a0', '\u00a0', 'later'));
  const figure = h('figure', 'him', svg(portrait(scarf)), h('figcaption', '', h('b', '', W.name), h('q', '', W.tag), h('span', 'sums', ...have.map((v, k) => h('span', '', h('strong', '', v.toLocaleString('en')), ` ${words[k]}`)))));
  const out: HTMLElement[] = [h('div', 'two', figure, h('ol', 'learns', one(TOGETHER.from, TOGETHER.does, 'known'), ...steps, ...(next ? [] : [h('p', 'blank', TOGETHER.all)])))];
  if (learned > Learn.scarf) {
    out.push(h('div', 'scarves', ...SCARVES.map((s, i) => {
      const k = i + 1, own = (n(DOG.scarves) & (1 << k)) !== 0, on = scarf === k, poor = g.ps.pennies < FARTHING.scarf, away = !g.home.inside, b = h('button', `scarf${on ? ' on' : ''}`, svg(ball(k)), h('span', 'what', h('b', '', s.name), h('span', 'line', s.line)), own ? h('em', '', on ? SCARF_UI.bare : SCARF_UI.put) : away ? h('em', '', SCARF_UI.atHome) : h('span', 'pays', price(FARTHING.scarf, !poor)));
      b.type = 'button'; b.tabIndex = -1; b.disabled = !own && (poor || away); b.addEventListener('click', () => ask(on ? DogAsk.Bare : DogAsk.Scarf + i)); return b;
    })));
  }
  return out;
}
