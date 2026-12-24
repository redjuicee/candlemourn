"""The sheets that come behind the open door, half as large: <name>.avif beside <name>.webp, which stays for browsers that can't read the other and as the source.

  python3 tools/art/icons/smaller.py        after anything that writes atlas.webp or kind.webp; test/perf/files.test.ts says so if it was forgotten
"""
import hashlib, json, os
from PIL import Image

PUBLIC = os.path.join(os.path.dirname(__file__), '../../../public/assets/icons')
SHEETS = ('atlas', 'kind')

if __name__ == '__main__':
    of = {}
    for name in SHEETS:
        src, dst = (os.path.join(PUBLIC, f'{name}.{e}') for e in ('webp', 'avif'))
        Image.open(src).convert('RGBA').save(dst, quality=65, speed=5, subsampling='4:4:4')
        of[name] = hashlib.sha256(open(src, 'rb').read()).hexdigest()[:16]
        print(name, os.path.getsize(src) // 1024, 'KB to', os.path.getsize(dst) // 1024)
    json.dump(of, open(os.path.join(os.path.dirname(__file__), 'smaller.json'), 'w'), indent=1)
