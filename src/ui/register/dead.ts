/** The dead as the register prints them: public/assets/icons/dead.webp, one row, made by tools/art/icons/build_dead.mjs. */
import { AreaId, ROUND_OPEN } from '../../game/ids.ts';
import { DEAD_TEXT } from '../../game/words/register.ts';
import { h } from '../dom.ts';

export interface Kind { readonly id: keyof typeof DEAD_TEXT; readonly tile: number; readonly area: AreaId; /** Numbers of the register, added up. */ readonly of: readonly string[]; readonly keeper?: boolean }
/** How many there are on the sheet. Those of the Round are the last five: the sheet has to be made again before it opens. */
const TILES = ROUND_OPEN ? 22 : 17;
export const KINDS: readonly Kind[] = [
  { id: 'tallowed', tile: 0, area: AreaId.Abbey, of: ['kill.tallowed_a', 'kill.tallowed_b'] }, { id: 'wickhound', tile: 1, area: AreaId.Abbey, of: ['kill.wickhound'] },
  { id: 'chandler', tile: 2, area: AreaId.Abbey, of: ['kill.chandler'] }, { id: 'tollman', tile: 3, area: AreaId.Abbey, of: ['kill.tollman'] }, { id: 'osmer', tile: 4, area: AreaId.Abbey, of: ['kill.osmer'], keeper: true },
  { id: 'drowned', tile: 5, area: AreaId.Weir, of: ['kill.drowned'] }, { id: 'eelwife', tile: 6, area: AreaId.Weir, of: ['kill.eelwife'] }, { id: 'lockman', tile: 7, area: AreaId.Weir, of: ['kill.lockman'] }, { id: 'hester', tile: 8, area: AreaId.Weir, of: ['kill.hester'], keeper: true },
  { id: 'gleaner', tile: 9, area: AreaId.Field, of: ['kill.gleaner'] }, { id: 'crowman', tile: 10, area: AreaId.Field, of: ['kill.crowman'] }, { id: 'mower', tile: 11, area: AreaId.Field, of: ['kill.mower'] }, { id: 'harvey', tile: 12, area: AreaId.Field, of: ['kill.harvey'], keeper: true },
  { id: 'monitor', tile: 13, area: AreaId.School, of: ['kill.monitor'] }, { id: 'slate', tile: 14, area: AreaId.School, of: ['kill.slate'] }, { id: 'ferry_dog', tile: 15, area: AreaId.School, of: ['kill.ferry_dog'] }, { id: 'allbright', tile: 16, area: AreaId.School, of: ['kill.allbright'], keeper: true },
  { id: 'neighbour', tile: 17, area: AreaId.Snow, of: ['kill.neighbour'] }, { id: 'lamplighter', tile: 18, area: AreaId.Snow, of: ['kill.lamplighter'] }, { id: 'coalman', tile: 19, area: AreaId.Snow, of: ['kill.coalman'] }, { id: 'goose', tile: 20, area: AreaId.Snow, of: ['kill.goose'] }, { id: 'perrin', tile: 21, area: AreaId.Snow, of: ['kill.perrin'], keeper: true },
];
const SHEET = new URL(`${import.meta.env.BASE_URL}assets/icons/dead.webp`, document.baseURI).href;
/** Loaded when the page is first read: nothing of it is needed in a fight. */
export function likeness(tile: number) { const el = h('i', 'print'); el.style.backgroundImage = `url("${SHEET}")`; el.style.backgroundPosition = `${(tile / (TILES - 1)) * 100}% 0`; return el; }
