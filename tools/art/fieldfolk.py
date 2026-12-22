"""Builds the Long Field's four: python3.13 tools/art/fieldfolk.py [gleaner crowman mower harvey] [--preview DIR] [--clips a,b] [--no-pack] [--look]

As weirfolk.py: the models are lib/field_people.py, the moves lib/field_clips.py.
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, 'lib'))

import enemies
import enemy_sheets
import field_clips
import field_people
import weir_clips
import weirfolk

CAST = {
    'gleaner': (field_people.gleaner, field_clips.gleaner, 2500, 1.25),
    'crowman': (field_people.crowman, field_clips.crowman, 5000, 2.2),
    'mower': (field_people.mower, field_clips.mower, 8000, 2.5),
    'harvey': (field_people.harvey, field_clips.harvey, 20000, 2.75),
}

if __name__ == '__main__':
    enemies.CAST.update(CAST); weirfolk.CAST = CAST; weir_clips.SPACE.update(field_clips.SPACE)
    enemy_sheets.turnaround = field_clips.turnaround
    weirfolk.main()
