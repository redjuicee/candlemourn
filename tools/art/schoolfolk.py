"""Builds the Ferry School's four: python3.13 tools/art/schoolfolk.py [monitor slate ferry_dog allbright] [--preview DIR] [--clips a,b] [--no-pack] [--look]

As weirfolk.py: the models are lib/school_people.py, the moves lib/school_clips.py.
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, 'lib'))

import enemies
import enemy_preview
import enemy_sheets
import school_clips
import school_people
import weir_clips
import weirfolk

CAST = {n: (getattr(school_people, n, None), getattr(school_clips, n, None), tris, h) for n, tris, h in (('monitor', 8000, 2.35), ('slate', 2500, 1.4), ('ferry_dog', 3300, .85), ('allbright', 20000, 2.0))}

if __name__ == '__main__':
    enemies.CAST.update(CAST); weirfolk.CAST = CAST; weir_clips.SPACE.update(school_clips.SPACE)
    shoot = enemy_preview.Scene.shoot; enemy_preview.Scene.shoot = lambda self, *a, **k: shoot(self, *a, **{**school_clips.FOG, **k})
    enemy_sheets.turnaround = school_clips.turnaround
    weirfolk.main()
