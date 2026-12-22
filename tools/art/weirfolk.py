"""Builds the Weir's four: python3.13 tools/art/weirfolk.py [drowned eelwife lockman hester] [--preview DIR] [--clips a,b] [--no-pack] [--look]

By the abbey's recipe (enemies.py, lib/enemy_*.py); the models are lib/weir_people.py, the moves lib/weir_clips.py.
--look draws the resting body only, without any clips. The report measures what the eye misses: how far a fist is from the pole it
holds, how low a weapon dips, how far from him or her it is when the blow lands.
"""
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, 'lib'))

import numpy as np
import enemies
import enemy_sheets
import weir_clips
import weir_people
from enemy_anim import Clip, FPS

CAST = {
    'drowned': (weir_people.drowned, weir_clips.drowned, 2500, 1.45),
    'eelwife': (weir_people.eelwife, weir_clips.eelwife, 5500, 1.75),
    'lockman': (weir_people.lockman, weir_clips.lockman, 8000, 2.75),
    'hester': (weir_people.hester, weir_clips.hester, 20000, 2.75),
}
enemies.CAST.update(CAST)


def measure(e):
    """Per clip: fist to pole, lowest point of what is carried, and where the tip of it is at the blow."""
    rig = e.rig; tips = getattr(rig, 'tips', {}); held = np.isin(e.J[:, 0], [rig.i('weapon')]) if 'weapon' in rig.names else None
    for c in e.clips:
        s = f'  {c.name:8s}'
        if hasattr(rig, 'err'):
            rig.err = rig.bent = 0.0
            for f in range(int(round(c.length * FPS)) + 1): rig.solve(c.at(f / FPS))
            s += f' fist off the pole {rig.err * 100:4.1f} cm, wrist {rig.bent:3.0f} deg'
        if held is not None and held.any():
            lo = [e.skin(c.L[f], c.D[f])[held, 1].min() for f in range(len(c.L))]
            lo = [y for y in lo if y > -.8]
            if lo: s += f'  carried thing lowest {min(lo):.2f}'
        if c.contact:
            G, O = rig.fk(c.L[int(round(c.contact * FPS))], c.D[int(round(c.contact * FPS))])
            for k, (bn, p) in {**tips, **{h: (h, rig.rest[rig.i(h)]) for h in ('fingR', 'handR', 'handL') if h in rig.names}}.items():
                q = O[rig.i(bn)] + G[rig.i(bn)] @ (p - rig.rest[rig.i(bn)]); s += f'  {k} {q[0]:.2f} {q[1]:.2f} {q[2]:.2f}'
        print(s)


def main():
    a = sys.argv[1:]; prev = a[a.index('--preview') + 1] if '--preview' in a else None; only = a[a.index('--clips') + 1].split(',') if '--clips' in a else None
    for n in [n for n in CAST if n in a] or list(CAST):
        t = time.time(); model, clips, tris, h = CAST[n]
        if '--look' in a: enemies.CAST[n] = (model, lambda rig: [Clip('idle', .1, [(0, {})], True)], tris, h)
        elif only: enemies.CAST[n] = (model, lambda rig, f=clips: [c for c in f(rig) if c.name in only], tris, h)
        e = enemies.Enemy(n); e.report()
        if '--look' not in a: measure(e)
        if not only and '--look' not in a: e.write('--no-pack' not in a)
        if prev:
            os.makedirs(prev, exist_ok=True)
            if '--look' in a: enemy_sheets.turnaround(e, f'{prev}/{n}-turn.png')
            else: weir_clips.pictures(e, prev, turn=not only)
        print(f'  {time.time() - t:.0f} s', flush=True)


if __name__ == '__main__':
    main()
