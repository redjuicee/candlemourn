/**
 * The first thing the page runs. It holds only the interface, which has no three.js in it, so the title
 * and its candle are on screen while the renderer, the game and the art come in behind them.
 */
import { openTitle } from './ui/index.ts';

openTitle();
import('./main.ts').catch((e: unknown) => { console.error(e); openTitle().fail('Part of the game did not arrive. Check your connection and reload the page.'); });
