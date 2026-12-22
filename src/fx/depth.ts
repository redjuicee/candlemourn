import { float } from 'three/tsl';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/**
 * How effects learn what the opaque world looks like behind them. The engine gives one function that
 * returns, for the fragment being shaded, the distance along the camera's axis to the opaque surface
 * in metres (positive, large where nothing was drawn). It must be set before `fxPresenter.init`.
 *
 * Everything soft here follows from it: particles fade into walls, floor shapes are laid on whatever
 * surface the camera really sees (steps, rubble), and all of it hides behind pillars.
 */
let read: (() => N) | null = null;
export function setSceneDistance(node: () => N) { read = node; }
export const hasSceneDistance = () => read !== null;
/** Without a hook nothing hides, which is wrong but visible, so a missing hook is easy to notice. */
export const sceneDistance = (): N => (read ? read() : float(1e4));

let hero: (() => N) | null = null;
/** The same for the Mourner's own pixels: 0 on them, 1 everywhere else. */
export function setNotHero(node: () => N) { hero = node; }
export const notHero = (): N => (hero ? hero() : float(1));
