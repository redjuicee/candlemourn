/** The pictures of the second ways (tools/art/icons/build_ways.py): one sheet, six across by ClassId, five down from the right button to R. */
import { CLASS_COUNT } from '../game/ids.ts';
import { h } from './dom.ts';

const DOWN = 5, URL_OF = new URL(`${import.meta.env.BASE_URL}assets/icons/ways.webp`, document.baseURI).href;
let loading: Promise<void> | null = null, there = false;
/** Held, or the browser may throw the decoded sheet away. */
export let keepWays: HTMLImageElement | null = null;
/** Never rejects: without its picture a way still has its words. Call it with the other sheets, behind the loading bar. */
export function loadWays(): Promise<void> {
  return (loading ??= (async () => {
    try {
      const blob = await fetch(URL_OF).then((r) => r.blob()), img = new Image();
      img.src = URL.createObjectURL(blob); await img.decode();
      document.documentElement.style.setProperty('--ways', `url("${img.src}")`);
      keepWays = img; there = true;
    } catch (e) { console.warn('The pictures of the second ways did not load', e); }
  })());
}
/** Turns a picture (class `pic`) into that of the second way at place `at` of the bar (Bar: 1 the right button, 2 Q, 3 W, 4 E, 5 R). */
export function placeWay(el: HTMLElement, cls: number, at: number) {
  el.hidden = !there || at < 1 || at > DOWN;
  el.style.backgroundImage = 'var(--ways)'; el.style.backgroundSize = `${CLASS_COUNT * 100}% ${DOWN * 100}%`;
  el.style.backgroundPosition = `${(cls / (CLASS_COUNT - 1)) * 100}% ${((at - 1) / (DOWN - 1)) * 100}%`;
  return el;
}
export const wayPicture = (cls: number, at: number) => placeWay(h('i', 'pic'), cls, at);
