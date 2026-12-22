/**
 * The first thing the page runs. It holds only the interface, which has no three.js in it, so the title
 * and its candle are on screen while the renderer, the game and the art come in behind them.
 */
import { trouble } from './engine/trouble.ts';
import { fetchPictures } from './ui/atlas.ts';
import { openTitle } from './ui/index.ts';

openTitle();
fetchPictures().catch(() => {}); // said where they are needed
const slow = setTimeout(() => openTitle().progress(0, 'Still on its way. Your line is slow.'), 12000);
import('./main.ts').finally(() => clearTimeout(slow)).catch((e: unknown) => { console.error(e); const text = 'Part of the game did not arrive. Check your connection, then try again.'; openTitle().fail(text); trouble(text); });
