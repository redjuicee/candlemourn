/** All there is to see of the Night of the Notice, in a file of its own: only that night asks for it (jobs.ts), and nobody else waits for it. */
import type { View } from '../../engine/view.ts';
import type { Game } from '../../game/game.ts';
import type { Fx } from '../index.ts';
import type { JobFx } from '../jobs.ts';
import { HallFx } from '../places/hall.ts';
import { NoticeFx } from './notice.ts';

export const makeNotice = (fx: Fx, v: View, g: Game): JobFx => new NoticeFx(fx, new HallFx(fx, v, g));
