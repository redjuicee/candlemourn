"""The sheets of pictures, half as large: <name>.avif beside <name>.webp, which stays for browsers that can't read the other and as the source.

  python3 tools/art/icons/smaller.py        after anything that writes atlas.webp, kind.webp or marks.webp; test/perf/files.test.ts says so if it was forgotten
"""
import hashlib, json, os, sys
from PIL import Image

PUBLIC = os.path.join(os.path.dirname(__file__), '../../../public/assets/icons')
SHEETS = {'atlas': 65, 'kind': 65, 'marks': 74}          # the last is looked at all night, at half its size

if __name__ == '__main__':
    of = {}
    for name, quality in SHEETS.items():
        if sys.argv[1:] and name not in sys.argv[1:]: of[name] = json.load(open(os.path.join(os.path.dirname(__file__), 'smaller.json')))[name]; continue
        src, dst = (os.path.join(PUBLIC, f'{name}.{e}') for e in ('webp', 'avif'))
        Image.open(src).convert('RGBA').save(dst, quality=quality, speed=5, subsampling='4:4:4')
        of[name] = hashlib.sha256(open(src, 'rb').read()).hexdigest()[:16]
        print(name, os.path.getsize(src) // 1024, 'KB to', os.path.getsize(dst) // 1024)
    json.dump(of, open(os.path.join(os.path.dirname(__file__), 'smaller.json'), 'w'), indent=1)
