import { AREA_KEYS, MODEL_FILES, modelsFor } from '../game/ids.ts';

/**
 * Which files under public/assets a night in each place needs. The loaders, the page's first lines (vite.config.ts) and the quiet
 * fetching ahead all read it here, so that nothing is fetched that is not used, and nothing twice.
 */
export const kitFiles = (area: number): readonly string[] => (area === 0 ? ['kit'] : ['kit', `kit_${AREA_KEYS[area]!}`]);
/** What the texture files of a place start with, behind the ones that all places share. */
export const ownTextures = (area: number): string | null => (area === 0 ? null : `${AREA_KEYS[area]!}_`);
const TEX = ['albedo', 'normal', 'orm'] as const;
export const filesFor = (area: number): string[] => [
  ...kitFiles(area).map((f) => `${f}.glb`), ...modelsFor(area).map((id) => `char/${MODEL_FILES[id]!}.glb`),
  ...TEX.map((t) => `tex/${t}.ktx2`), ...(ownTextures(area) ? TEX.map((t) => `tex/${ownTextures(area)!}${t}.ktx2`) : []),
];

const asked = new Set<string>(); // what this page has, or is getting
/** Tonight's own, so that they are not asked for again. */
export function haveFiles(area: number) { for (const f of filesFor(area)) asked.add(f); }
/** Lets the browser fetch another place's files when it has nothing better to do, for the night after this one. It keeps them itself: none of it stays in the page. */
export function fetchAhead(area: number) {
  for (const f of filesFor(area)) {
    if (asked.has(f)) continue;
    asked.add(f);
    const l = document.createElement('link');
    l.rel = 'prefetch'; l.as = 'fetch'; l.crossOrigin = ''; l.href = `./assets/${f}`;
    document.head.append(l);
  }
}
