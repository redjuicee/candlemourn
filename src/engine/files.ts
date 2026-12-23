import { AREA_KEYS, MODEL_FILES, modelsFor } from '../game/ids.ts';

/**
 * Which files under public/assets a night in each place needs. The loaders, the page's first lines (vite.config.ts) and the quiet
 * fetching ahead all read it here, so that nothing is fetched that is not used, and nothing twice.
 */
export const kitFiles = (area: number): readonly string[] => (area === 0 ? ['kit'] : area === 3 ? ['kit', 'kit_weir', 'kit_field'] : ['kit', `kit_${AREA_KEYS[area]!}`]);
/** What the texture files of a place start with, behind the ones that all places share. */
export const ownTextures = (area: number): string | null => (area === 0 ? null : area === 3 ? 'field_' : `${AREA_KEYS[area]!}_`);
const TEX = ['albedo', 'normal', 'orm'] as const;
export const filesFor = (area: number): string[] => [
  ...kitFiles(area).map((f) => `${f}.glb`), ...modelsFor(area).map((id) => `char/${MODEL_FILES[id]!}.glb`),
  ...TEX.map((t) => `tex/${t}.ktx2`), ...(ownTextures(area) ? TEX.map((t) => `tex/${ownTextures(area)!}${t}.ktx2`) : []),
];

/** For each place what it needs and tonight does not have, as lines for the page's head: made while loading, put there when it is known where she goes next. */
let later: HTMLLinkElement[][] = [];
export function prepareAhead(tonight: number) {
  const here = new Set(filesFor(tonight));
  later = AREA_KEYS.map((_, area) => filesFor(area).filter((f) => !here.has(f)).map((f) => { const l = document.createElement('link'); l.rel = 'prefetch'; l.as = 'fetch'; l.crossOrigin = ''; l.href = `./assets/${f}`; return l; }));
}
/** Lets the browser fetch another place's files when it has nothing better to do, for the night after this one. It keeps them itself: none of it stays in the page. */
export function fetchAhead(area: number) {
  const list = later[area];
  if (list) for (let i = 0; i < list.length; i++) if (!list[i]!.isConnected) document.head.appendChild(list[i]!);
}
