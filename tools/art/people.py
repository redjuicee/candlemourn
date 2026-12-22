"""Builds the four people of the Late House: python3.13 tools/art/people.py [names] [--preview DIR] [--no-pack]

They share the dead's machinery (enemies.py) and none of their wax: lib/home_people.py models them, lib/home_clips.py moves them."""
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, 'lib'))

import numpy as np
import enemies
import home_clips
import home_people

PEOPLE = {
    # name: (model, clips, triangle ceiling, height)
    'ida': (home_people.ida, home_clips.ida, 8000, 1.25),
    'bess': (home_people.bess, home_clips.bess, 8000, 1.82),
    'tobit': (home_people.tobit, home_clips.tobit, 8000, 1.50),
    'maud': (home_people.maud, home_clips.maud, 8000, 1.68),
}
enemies.CAST.update(PEOPLE)
# These arms leave the body, so nothing they cover in the first pose may be thrown away.
_bake = enemies.bake
enemies.bake = lambda m, dist: _bake(m, dist=dist, keep=np.ones(len(m.P), bool))


class Person(enemies.Enemy):
    def pose(self, clip, frame):
        """As for the dead, but nobody here carries a flame on their head."""
        c = clip if hasattr(clip, 'L') else next(k for k in self.clips if k.name == clip)
        f = min(frame, len(c.L) - 1)
        P, N = self.skin(c.L[f], c.D[f], self.mesh.N)
        return P, N, None


def main():
    a = sys.argv[1:]
    prev = a[a.index('--preview') + 1] if '--preview' in a else None
    names = [n for n in PEOPLE if n in a] or list(PEOPLE)
    cast = {}
    for n in names:
        t = time.time()
        p = cast[n] = Person(n)
        p.report()
        p.write('--no-pack' not in a)
        print(f'  {time.time() - t:.0f} s', flush=True)
    if prev:
        home_people_sheets(cast, prev)


def home_people_sheets(cast, out):
    """Turnarounds, a strip of every clip, and the four of them side by side, seen as the game sees them and from close by."""
    from PIL import Image
    from enemy_preview import Scene
    from enemy_sheets import stack, strip, turnaround
    os.makedirs(out, exist_ok=True)
    for n, p in cast.items():
        turnaround(p, f'{out}/{n}-turn.png')
        strip(p, [c.name for c in p.clips], f'{out}/{n}-clips.png', 25, 9, 35)
    if len(cast) == len(PEOPLE):
        ims = []
        for el in (45, 10):
            s = Scene()
            for i, (n, p) in enumerate(cast.items()):
                P, N, _ = p.pose('idle', 0)
                s.add(p.mesh, P, N, ((i - 1.5) * 1.05, 0), (18, 10, -8, -20)[i])
            s.shoot(f'{out}/people.png', (0, .88, 0), 4.6, (1600, 760), el, suns=[(-40, 45, (2.6, 1.7, 1.0)), (150, 30, (.55, .55, .6))], amb=(.20, .17, .14))
            ims.append(Image.open(f'{out}/people.png').copy())
        stack(ims, f'{out}/people.png')


if __name__ == '__main__':
    main()
