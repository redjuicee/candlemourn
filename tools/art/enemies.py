"""Builds the five enemy characters: python3.13 tools/art/enemies.py [names] [--preview DIR] [--no-pack]

Meshes and motion are code (lib/enemy_*.py); running it again gives the same files.
"""
import json
import os
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(HERE, 'lib'))

import numpy as np
import enemy_clips
import enemy_glb
import enemy_hound
import enemy_monks
import enemy_tallowed
from enemy_anim import FPS, bake_clip, skinner
from enemy_geo import bake, rot, two_weights

CAST = {
    # name: (model, clips, triangle ceiling, height)
    'tallowed_a': (enemy_tallowed.model_a, enemy_clips.tallowed_a, 4500, 1.7),
    'tallowed_b': (enemy_tallowed.model_b, enemy_clips.tallowed_b, 4500, 1.7),
    'wickhound': (enemy_hound.model, enemy_clips.wickhound, 4000, 1.05),
    'chandler': (enemy_monks.chandler, enemy_clips.chandler, 5500, 2.1),
    'tollman': (enemy_monks.tollman, enemy_clips.tollman, 8000, 2.9),
}


class Enemy:
    def __init__(self, name):
        model, clips, self.ceiling, self.height = CAST[name]
        self.name = name
        self.rig, mesh = model()
        loose = [self.rig.i(n) for n in getattr(self.rig, 'loose', ())]   # what comes off: see bake
        self.mesh = bake(mesh, dist=.55 * max(1, self.height / 2), **({'off': np.isin(mesh.W.argmax(1), loose)} if loose else {}))
        self.J, self.W = two_weights(self.mesh.W)
        solid = [i for i, b in enumerate(self.rig.names) if not b.startswith(('skirt', 'pail', 'pot', 'rope', 'weapon', 'tail', 'cap'))]
        firm = np.isin(self.J[:, 0], solid)
        self.skin = skinner(self.rig, self.mesh.P, self.J, self.W)
        self.firm = skinner(self.rig, self.mesh.P[firm], self.J[firm], self.W[firm])
        self.clips = []
        for c in clips(self.rig):
            c.L, c.D = bake_clip(self.rig, c, self.firm)
            self.clips.append(c)

    def pose(self, clip, frame):
        """Skinned points, normals and the flame's position."""
        c = clip if hasattr(clip, 'L') else next(k for k in self.clips if k.name == clip)
        f = min(frame, len(c.L) - 1)
        P, N = self.skin(c.L[f], c.D[f], self.mesh.N)
        _, O = self.rig.fk(c.L[f], c.D[f])
        return P, N, O[self.rig.i('flame')]

    def slide(self, clip):
        """How far each planted foot strays from moving back at the clip's speed, in cm (worst frame to frame, as cm per frame)."""
        worst = 0
        balls = {}
        for f in range(len(clip.L)):
            G, O = self.rig.fk(clip.L[f], clip.D[f])
            for k, b in self.rig.balls.items():
                i = self.rig.i(k)
                balls.setdefault(k, []).append(O[i] + G[i] @ (b - self.rig.rest[i]))
        for k, p in balls.items():
            p = np.array(p); d = np.diff(p, axis=0)
            low = (p[:-1, 1] < .0008) & (p[1:, 1] < .0008)
            want = np.array([0, 0, -(clip.speed or 0) / FPS])
            e = np.linalg.norm((d - want)[:, [0, 2]], axis=1)[low]
            if len(e):
                worst = max(worst, e.max() * 100)
        return worst

    def report(self):
        n = len(self.mesh.T)
        print(f'{self.name}: {n} triangles (ceiling {self.ceiling}), {len(self.mesh.P)} vertices, {len(self.rig.names)} bones')
        assert n <= self.ceiling and len(self.rig.names) <= 40
        for c in self.clips:
            seam = np.abs(c.L[0] - c.L[-1]).max() if c.loop else 0
            turn = np.degrees(2 * np.arcsin(np.clip(np.sqrt((np.diff(c.L, axis=0) ** 2).sum((-1, -2)) / 8), 0, 1)))
            f, i = np.unravel_index(turn.argmax(), turn.shape); jump = turn[f, i]
            low = min(self.firm(c.L[f], c.D[f])[:, 1].min() for f in range(0, len(c.L), 3))
            print(f'  {c.name:8s} {c.length:.2f}s' + (' loop' if c.loop else '') + (f' contact {c.contact}' if c.contact else '')
                  + (f' speed {c.speed:.2f} m/s slide {self.slide(c):.2f} cm/frame' if c.speed else '') + f'  lowest {low:.3f}  fastest {jump:.0f} deg/frame ({self.rig.names[i]} at {f / FPS:.2f})' + (f' seam {seam:.4f}' if c.loop else ''))

    def write(self, pack=True):
        out = os.path.join(HERE, 'out'); os.makedirs(out, exist_ok=True)
        raw, dst = os.path.join(out, self.name + '.glb'), os.path.join(ROOT, 'public/assets/char', self.name + '.glb')
        enemy_glb.write(raw, self.name, self.rig, self.mesh, self.J, self.W, [(c.name, c.L, c.D) for c in self.clips])
        with open(raw[:-4] + '.json', 'w') as f:  # what tools/art/check_enemies.mjs compares the packed file with
            json.dump({c.name: [[*p.min(0), *p.max(0)] for p in (self.skin(c.L[i], c.D[i]) for i in (0, len(c.L) // 2, len(c.L) - 1))] for c in self.clips}, f)
        if pack:
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            subprocess.check_call(['node', os.path.join(ROOT, 'tools/pack.mjs'), raw, dst])
            subprocess.check_call(['node', os.path.join(HERE, 'check_enemies.mjs'), dst, raw[:-4] + '.json'])


def main():
    a = sys.argv[1:]
    prev = a[a.index('--preview') + 1] if '--preview' in a else None
    names = [n for n in CAST if n in a] or list(CAST)
    cast = {}
    for n in names:
        t = time.time()
        e = cast[n] = Enemy(n)
        e.report()
        e.write('--no-pack' not in a)
        print(f'  {time.time() - t:.0f} s')
    if prev:
        import enemy_sheets
        enemy_sheets.sheets(cast, prev)


if __name__ == '__main__':
    main()
