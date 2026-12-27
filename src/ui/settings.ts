/**
 * What the player chose, kept in localStorage. Anyone may read `settings` every frame; only the
 * settings page writes it, through `changeSetting`, which saves and tells the listeners.
 */
export interface Settings {
  /** Volumes, 0 to 1. */
  volMaster: number; volSound: number; volMusic: number; volRoom: number; volVoice: number;
  /** No sound at all, the title included. */
  muted: boolean;
  quality: 'auto' | 'low' | 'medium' | 'high';
  /** Let the game lower the render size to hold 60 fps. */
  dynamicRes: boolean;
  /** Streaks behind what moves fast. The low picture has none. */
  motionBlur: boolean;
  damageNumbers: boolean;
  /** Names over everything on the floor; off, only the best things and what is under the pointer. */
  lootNames: boolean;
  /** Says so in the middle of the picture when a deed is written into the register. */
  deedLines: boolean;
  /** 0 to 1, multiplies camera shake. */
  shake: number;
  /** No white flashes, no pulsing edges, softer lightning-fast changes. */
  reducedFlashes: boolean;
  /** 0.85 to 1.3, multiplies every size in the interface. */
  textSize: number;
  frameGraph: boolean;
  /** The map in the corner, and how large: 0.8 to 1.4. */
  minimap: boolean; mapSize: number;
  /** The controller shakes with blows, as strongly as the picture does (`shake`). */
  rumble: boolean;
  /** Which key does what, as engine/keys.ts writes it; '' is the first ones. */
  keys: string;
}

export const DEFAULTS: Readonly<Settings> = {
  volMaster: 0.8, volSound: 0.8, volMusic: 0.7, volRoom: 0.7, volVoice: 0.8, muted: false,
  quality: 'auto', dynamicRes: true, motionBlur: true, damageNumbers: true, lootNames: true, deedLines: true, shake: 1, reducedFlashes: false, textSize: 1, frameGraph: false, minimap: true, mapSize: 1, rumble: true, keys: '',
};

const KEY = 'candlemourn.settings.1';

/** Reads a stored object, keeping only fields that exist in `base` and have the same type. */
export function readStored<T extends object>(key: string, base: T): T {
  const out = { ...base };
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (raw && typeof raw === 'object') {
      for (const k of Object.keys(base) as (keyof T & string)[]) {
        const v = (raw as Record<string, unknown>)[k];
        if (typeof v === typeof base[k] && (typeof v !== 'number' || Number.isFinite(v))) out[k] = v as T[typeof k];
      }
    }
  } catch { /* private window, blocked storage or old rubbish: the defaults will do */ }
  return out;
}
export function store(key: string, value: object) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* nothing is lost but the choice */ }
}

const unit = (x: number) => Math.min(1, Math.max(0, x));
function tidy(s: Settings): Settings {
  s.volMaster = unit(s.volMaster); s.volSound = unit(s.volSound); s.volMusic = unit(s.volMusic); s.volRoom = unit(s.volRoom); s.volVoice = unit(s.volVoice);
  s.shake = unit(s.shake); s.textSize = Math.min(1.3, Math.max(0.85, s.textSize)); s.mapSize = Math.min(1.4, Math.max(0.8, s.mapSize));
  if (!['auto', 'low', 'medium', 'high'].includes(s.quality)) s.quality = 'auto';
  return s;
}

export const settings: Settings = tidy(readStored(KEY, { ...DEFAULTS }));
// A system-wide wish for less motion is a good first guess, until the player says otherwise.
try {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const kept = localStorage.getItem(KEY);
    if (kept === null) { settings.reducedFlashes = true; settings.shake = 0.3; }
    // Whoever chose their settings before there were streaks has not been asked about them.
    if (kept === null || !kept.includes('"motionBlur"')) settings.motionBlur = false;
  }
} catch { /* fine */ }

/** `?mute` in the address, and the speed test in the Pouring Hall: silent from the first moment, whatever is saved, and nothing is saved about it. */
export const silentPage = typeof location !== 'undefined' && /[?&](mute|bench=hall)(?=[&=]|$)/.test(location.search);

type Listener = (key: keyof Settings, s: Settings) => void;
const listeners: Listener[] = [];
/** Calls back after every change. Returns a function that stops it. */
export function onSetting(fn: Listener): () => void {
  listeners.push(fn);
  return () => { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); };
}
export function changeSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  if (settings[key] === value) return;
  settings[key] = value;
  tidy(settings);
  store(KEY, settings);
  for (const fn of listeners) fn(key, settings);
}
