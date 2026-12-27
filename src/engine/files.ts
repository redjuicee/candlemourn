import { AREA_KEYS, PLACE_KEYS, MODEL_FILES, modelsBehind, modelsFirst, modelsLater, modelsOfAll, modelsWith } from '../game/ids.ts';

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
const FX = ['floor', 'marks', 'strand', 'fire'].map((n) => `fx/${n}`);
/** Whose colour and normals the door does not wait for in full: the six, what they bring, and the dead of the first stair. Whoever comes behind the door comes whole. */
export const APART_BODIES: ReadonlySet<string> = new Set(['mourner', 'ringer', 'sexton', 'teller', 'bidder', 'eater', 'horse', 'table', 'tallowed_a', 'tallowed_b', 'drowned', 'gleaner', 'slate']);
const APART_PARTS = ['color', 'normal'] as const;
/**
 * Pictures that the build takes apart (vite.config.ts, tools/splitktx.mjs), without the ending: their finest level, two thirds to three quarters of the bytes,
 * goes into a file of its own, <name>_fine or, for the stone's normals and roughness, whose very finest has always been apart, <name>_mid. The files in public/assets stay whole.
 */
export const APART = { fine: [...FX, ...[...APART_BODIES].flatMap((n) => APART_PARTS.map((p) => `char/${n}_${p}`)), 'tex/albedo', 'tex/snow_ground', ...AREA_KEYS.map((_, a) => `tex/${ownTextures(a)!}albedo`)],
  mid: ['', ...AREA_KEYS.map((_, a) => ownTextures(a)!)].flatMap((p) => [`tex/${p}normal`, `tex/${p}orm`]) } as const;
/** What `cls` brings (ClassId): her body, and whatever only she has beside her. */
export const filesWith = (cls: number): string[] => modelsWith(cls).flatMap(body);
const HOUSE_AROUND = 'around/home.bin';
/** What is round the yard behind the house: a night in the open, or the Round's own (yard.ts). */
const YARD_AROUND = (area: number) => (PLACE_KEYS[area] === 'snow' ? 'around/snow.bin' : 'around/road.bin');
/** All a night in `area` needs before the door opens, but for whoever goes in. `home`: it begins in the Late House. */
export const filesFor = (area: number, dog = false, home = false): string[] => [
  ...kitFiles(area).map((f) => `${f}.glb`), ...modelsFirst(area, dog, home).flatMap(body), ...FX.map((f) => `${f}.ktx2`),
  `around/${PLACE_KEYS[area]!}.bin`, ...(home ? [HOUSE_AROUND, ...(PLACE_KEYS[area] === 'snow' ? [] : [YARD_AROUND(area)])] : []), // what is all round, there and at home (around.ts); the jobs' own are 22 KB and come with the level
  ...TEX.map((t) => `tex/${t}.ktx2`), ...(ownTextures(area) ? TEX.map((t) => `tex/${ownTextures(area)!}${t}.ktx2`) : []), ...(PLACE_KEYS[area] === 'snow' ? ['tex/snow_ground.ktx2'] : []), // the last is what its ground is made of (snowground.ts)
];
/** Whom she meets further in: fetched while the title is up (main.ts). */
export const filesBehind = (area: number): string[] => [HOUSE_AROUND, ...(PLACE_KEYS[area] === 'snow' ? [] : [YARD_AROUND(area)]), ...[...modelsBehind(area), ...modelsLater(area)].flatMap(body)];
/** The finer half of what stands on the first stair, behind the title as well: only in a built game, where it is a file of its own. */
export const filesFiner = (area: number, cls = -1): string[] => {
  const of = [...filesFor(area), ...(cls < 0 ? [] : filesWith(cls))].map((f) => f.replace('.ktx2', ''));
  return [...of.filter((f) => (APART.mid as readonly string[]).includes(f)).map((f) => `${f}_mid.ktx2`), ...of.filter((f) => (APART.fine as readonly string[]).includes(f)).map((f) => `${f}_fine.ktx2`)];
};
/** The same for a job where the dead of all places may turn up (`fromAll` in data/jobs.ts). */
export const filesForAll = (area: number): string[] => [...filesFor(area).filter((f) => !f.startsWith('char/')), ...modelsOfAll().flatMap(body)];
/** What comes later, and only to a picture with more than 1080 lines or to somebody who goes nearer than the camera stands: the finest level of the stone (surfaces.ts). */
export const filesAfter = (area: number): string[] => ['', ...(ownTextures(area) ? [ownTextures(area)!] : [])].flatMap((p) => [`tex/${p}normal_fine.ktx2`, `tex/${p}orm_fine.ktx2`]);

/** For each place what it needs and tonight does not have, as lines for the page's head: made while loading, put there when it is known where she goes next. */
let later: HTMLLinkElement[][] = [];
export function prepareAhead(tonight: number, dog = false) {
  const all = (area: number) => [...filesFor(area), ...filesBehind(area), ...filesFiner(area)], here = new Set([...filesFor(tonight, dog), ...all(tonight)]);
  later = AREA_KEYS.map((_, area) => all(area).filter((f) => !here.has(f)).map((f) => { const l = document.createElement('link'); l.rel = 'prefetch'; l.as = 'fetch'; l.crossOrigin = ''; l.href = `./assets/${f}`; return l; }));
}
/** Lets the browser fetch another place's files when it has nothing better to do, for the night after this one. It keeps them itself: none of it stays in the page. */
export function fetchAhead(area: number) {
  const list = later[area];
  if (list) for (let i = 0; i < list.length; i++) if (!list[i]!.isConnected) document.head.appendChild(list[i]!);
}
