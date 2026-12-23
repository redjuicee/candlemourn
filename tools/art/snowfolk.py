"""Builds the Round's five: python3.13 tools/art/snowfolk.py [neighbour lamplighter coalman goose perrin] [--preview DIR] [--clips a,b] [--no-pack] [--look]

As schoolfolk.py: the models are lib/snow_people.py, the moves lib/snow_clips.py.
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, 'lib'))

import enemies
import enemy_preview
import enemy_sheets
import snow_clips
import snow_people
import weir_clips
import weirfolk

CAST = {n: (getattr(snow_people, n), getattr(snow_clips, n), tris, h) for n, tris, h in (('neighbour', 2700, 1.55), ('lamplighter', 6500, 2.3), ('coalman', 9000, 2.25), ('goose', 2700, 1.0), ('perrin', 20000, 2.1))}

if __name__ == '__main__':
    enemies.CAST.update(CAST); weirfolk.CAST = CAST; weir_clips.SPACE.update(snow_clips.SPACE)
    shoot = enemy_preview.Scene.shoot; enemy_preview.Scene.shoot = lambda self, *a, **k: shoot(self, *a, **{**snow_clips.DUSK, **k})
    enemy_sheets.turnaround = snow_clips.turnaround
    pictures = weir_clips.pictures; weir_clips.pictures = lambda e, out, turn=True: pictures(e, out, turn, 7)
    weirfolk.main()
