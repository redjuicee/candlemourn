"""The sheet a night begins with (marks.webp, marks.json): the skills, the slot marks and the few things of the page, out of atlas.webp.
The keepsakes, four fifths of that sheet, come once the door is open (src/ui/atlas.ts). Run it after build.py.

    python3 tools/art/icons/build_marks.py
"""
import json
import os

from PIL import Image

PUBLIC = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../public/assets/icons')
COLS = 8
PARTS = ('skills', 'slots', 'things')

if __name__ == '__main__':
    index = json.load(open(os.path.join(PUBLIC, 'atlas.json')))
    atlas, size = Image.open(os.path.join(PUBLIC, 'atlas.webp')).convert('RGBA'), index['cell']
    names = [(p, n) for p in PARTS for n in index.get(p, {})]
    rows = -(-len(names) // COLS)
    sheet, out = Image.new('RGBA', (COLS * size, rows * size)), {p: {} for p in PARTS}
    for i, (part, name) in enumerate(names):
        c, r = index[part][name]
        sheet.paste(atlas.crop((c * size, r * size, (c + 1) * size, (r + 1) * size)), (i % COLS * size, i // COLS * size))
        out[part][name] = [i % COLS, i // COLS]
    sheet.save(os.path.join(PUBLIC, 'marks.webp'), quality=92, method=6, alpha_quality=95)
    with open(os.path.join(PUBLIC, 'marks.json'), 'w') as f:
        json.dump({'image': 'marks.webp', 'cell': size, 'cols': COLS, 'rows': rows, **out}, f, separators=(',', ':'))
    print(len(names), 'pictures,', os.path.getsize(os.path.join(PUBLIC, 'marks.webp')) // 1024, 'KB')
