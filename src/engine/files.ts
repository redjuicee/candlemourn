import { AREA_KEYS, PLACE_KEYS, MODEL_FILES, modelsBehind, modelsOfAll, modelsOfPlace, modelsWith } from '../game/ids.ts';

/**
 * Which files under public/assets a night in each place needs. The loaders, the page's first lines (vite.config.ts) and the quiet
 * fetching ahead all read it here, so that nothing is fetched that is not used, and nothing twice.
 */
export const kitFiles = (area: number): readonly string[] => ['kit', ...(area === 0 ? [] : ['kit_elder']), `kit_${PLACE_KEYS[area]!}`];
/** What can be bought for the Late House. Loaded once something has been, and not before: nobody waits for a quilt that is not there. */
export const MENDED_KIT = 'kit_mended';
/** What the texture files of a place start with, behind the ones that all places share. */
export const ownTextures = (area: number): string | null => (area === 0 ? 'abbey_' : `${PLACE_KEYS[area]!}_`);
const TEX = ['albedo', 'normal', 'orm'] as const;
/** Whose bodies are painted (docs/LOOK.md): each comes with three pictures. test/perf/files.test.ts holds this against what is in the folder. */
export const PAINTED: ReadonlySet<string> = new Set(['mourner', 'tallowed_a', 'tallowed_b', 'chandler', 'tollman', 'ringer', 'sexton', 'teller', 'bidder', 'eater', 'guest', 'horse', 'osmer', 'wickhound', 'drowned', 'eelwife', 'lockman', 'hester', 'slate', 'monitor', 'allbright', 'gleaner', 'harvey', 'mower', 'crowman',
  'neighbour', 'lamplighter', 'coalman', 'goose', 'perrin', 'ferry_dog', 'table', 'headstone', 'skep', 'bell_frame', 'grave',
  'ida', 'bess', 'tobit', 'maud']);
const PICTURES = ['color', 'normal', 'surface'] as const;
const body = (id: number): string[] => { const f = `char/${MODEL_FILES[id]!}`; return [`${f}.glb`, ...(PAINTED.has(MODEL_FILES[id]!) ? PICTURES.map((p) => `${f}_${p}.ktx2`) : [])]; };
/** What effects are made of (fx/art.ts), everywhere. */
const FX = ['floor', 'marks', 'strand', 'fire'].map((n) => `fx/${n}.ktx2`);
/** What `cls` brings (ClassId): her body, and whatever only she has beside her. */
export const filesWith = (cls: number): string[] => modelsWith(cls).flatMap(body);
/** All a night in `area` needs before the door opens, but for whoever goes in. */
export const filesFor = (area: number, dog = false): string[] => [
  ...kitFiles(area).map((f) => `${f}.glb`), ...modelsOfPlace(area, dog).filter((id) => !modelsBehind(area).includes(id)).flatMap(body), ...FX,
  ...TEX.map((t) => `tex/${t}.ktx2`), ...(ownTextures(area) ? TEX.map((t) => `tex/${ownTextures(area)!}${t}.ktx2`) : []), ...(PLACE_KEYS[area] === 'snow' ? ['tex/snow_ground.ktx2'] : []), // the last is what its ground is made of (snowground.ts)
];
/** Whom she meets further in: fetched while the title is up (main.ts). */
export const filesBehind = (area: number): string[] => modelsBehind(area).flatMap(body);
/** The same for a job where the dead of all places may turn up (`fromAll` in data/jobs.ts). */
export const filesForAll = (area: number): string[] => [...filesFor(area).filter((f) => !f.startsWith('char/')), ...modelsOfAll().flatMap(body)];
/** What comes later, and only to a picture with more than 1080 lines or to somebody who goes nearer than the camera stands: the finest level of the stone (surfaces.ts). */
export const filesAfter = (area: number): string[] => ['', ...(ownTextures(area) ? [ownTextures(area)!] : [])].flatMap((p) => [`tex/${p}normal_fine.ktx2`, `tex/${p}orm_fine.ktx2`]);

/** For each place what it needs and tonight does not have, as lines for the page's head: made while loading, put there when it is known where she goes next. */
let later: HTMLLinkElement[][] = [];
export function prepareAhead(tonight: number, dog = false) {
  const here = new Set([...filesFor(tonight, dog), ...filesBehind(tonight)]);
  later = AREA_KEYS.map((_, area) => [...filesFor(area), ...filesBehind(area)].filter((f) => !here.has(f)).map((f) => { const l = document.createElement('link'); l.rel = 'prefetch'; l.as = 'fetch'; l.crossOrigin = ''; l.href = `./assets/${f}`; return l; }));
}
/** Lets the browser fetch another place's files when it has nothing better to do, for the night after this one. It keeps them itself: none of it stays in the page. */
export function fetchAhead(area: number) {
  const list = later[area];
  if (list) for (let i = 0; i < list.length; i++) if (!list[i]!.isConnected) document.head.appendChild(list[i]!);
}
