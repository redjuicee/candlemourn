/**
 * The first thing the page runs. It holds only the title page, without the game, the interface or three.js, so the title
 * and its candle are on screen while the renderer, the game and the art come in behind them.
 */
import { trouble } from './engine/trouble.ts';
import { openTitle } from './ui/title.ts';

openTitle();
const slow = setTimeout(() => openTitle().progress(0, 'Still on its way. Your line is slow.'), 12000);
import('./main.ts').finally(() => clearTimeout(slow)).catch((e: unknown) => { console.error(e); const text = 'Part of the game did not arrive. Check your connection, then try again.'; openTitle().fail(text); trouble(text); });
