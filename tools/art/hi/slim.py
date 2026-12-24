"""The painted bodies as the page fetches them: small, and no finer than the game's camera can show.

    python3 slim.py [--dry] [--fine] [id ...]          default: every body in public/assets/char that has a picture of its own

`ship` in hi.py writes the three pictures as large as they were painted. From the game's camera 1080 lines give a metre 110 pixels, and at the nearest zoom
190; the pictures have 300 to 450 texels to a metre at 1024. Their finest level is never read there. So here each is made as large as it is seen:

    the dead                 512 colour, 512 normal, 256 what it is made of
    whoever is played       1024 colour, 512 normal, 512 what it is made of. With --fine also <id>_normal_fine.ktx2, the 1024 level, for `finer` in
                             src/engine/finer.ts, should she ever be seen from closer by: 0.8 MB, which nobody fetches today

Colour and surface are ETC1S, whose three channels run together, and that does them no harm. Normals are UASTC: theirs do not, and ETC1S turned them by 9 degrees.
Shrinking is done on light and not on numbers for colour. A file that is small already is left alone, so this can be run after every `ship`.
"""
import glob, os, struct, subprocess, sys, tempfile
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__)); CHAR = os.path.normpath(os.path.join(HERE, '../../../public/assets/char'))
BASISU = os.environ.get('BASISU', '/root/tools/basis_universal/bin/basisu')
HEROES = ('mourner', 'ringer', 'sexton', 'teller', 'bidder', 'eater')
KEEPERS = ('osmer', 'hester', 'allbright', 'harvey', 'perrin')          # met alone and looked at for a minute and a half: colour as fine as a hero's, packed harder
KEEPER = dict(color=768, normal=512, surface=256)
DEAD = dict(color=512, normal=512, surface=256); HERO = dict(color=1024, normal=512, surface=512)
FOLK = dict(color=512, normal=320, surface=192); OWN = dict({n: dict(color=256, normal=256, surface=128) for n in ('headstone', 'skep', 'bell_frame', 'grave')}, table=dict(color=768, normal=512, surface=256), bess=FOLK, maud=FOLK, ida=FOLK, tobit=FOLK, goose=dict(color=320, normal=256, surface=128), guest=dict(color=256, normal=256, surface=128))   # the four of the Late House are fetched every night, wherever it goes; a guest may visit anybody, so every night fetches him: as fine as the usual camera sees, and no finer
ETC = ['-comp_level', '3', '-max_threads', '2']; UASTC = ['-uastc', '-uastc_level', '2', '-uastc_rdo_l', '2', '-uastc_rdo_d', '32768', '-ktx2_zstandard_level', '20', '-max_threads', '2']

def side(path):
    with open(path, 'rb') as f: b = f.read(48)
    return struct.unpack_from('<I', b, 20)[0]

def unpack(path):
    """The finest level as numbers, RGBA."""
    with tempfile.TemporaryDirectory() as d:
        subprocess.run([BASISU, '-unpack', '-no_ktx', os.path.abspath(path)], cwd=d, capture_output=True)
        n = os.path.basename(path)[:-5]; rgb = glob.glob(f'{d}/{n}_unpacked_rgb_ASTC_LDR_4X4_RGBA_level_0_face_0_layer_0000.png')[0]
        c = np.asarray(Image.open(rgb).convert('RGB')); a = rgb.replace('_rgb_', '_a_')
        return np.dstack([c, np.asarray(Image.open(a).convert('L')) if os.path.exists(a) else np.full(c.shape[:2], 255, np.uint8)])

def smaller(im, to, light):
    x = im.astype(np.float32) / 255
    if light: x[..., :3] = np.where(x[..., :3] <= 0.04045, x[..., :3] / 12.92, ((x[..., :3] + 0.055) / 1.055) ** 2.4)
    while x.shape[0] >= to * 2: x = (x[::2, ::2] + x[1::2, ::2] + x[::2, 1::2] + x[1::2, 1::2]) / 4
    if x.shape[0] > to: x = np.dstack([np.asarray(Image.fromarray(x[..., c]).resize((to, to), Image.BOX)) for c in range(4)])          # 1024 to 768
    if light: x[..., :3] = np.where(x[..., :3] <= 0.0031308, x[..., :3] * 12.92, 1.055 * np.maximum(x[..., :3], 1e-9) ** (1 / 2.4) - 0.055)
    return (np.clip(x, 0, 1) * 255 + 0.5).astype(np.uint8)

def encode(im, dst, args):
    with tempfile.TemporaryDirectory() as d:
        src = f'{d}/x.png'; (Image.fromarray(im) if im[..., 3].min() < 255 else Image.fromarray(im[..., :3])).save(src)
        subprocess.run([BASISU, '-ktx2', '-mipmap', *args, '-file', src, '-output_file', dst], check=True, capture_output=True)

def slim(name, dry=False, finest=False):
    want = dict(HERO if name in HEROES else KEEPER if name in KEEPERS else OWN.get(name, DEAD)); finest = finest and name in HEROES
    if finest: want['normal'] = 1024
    was = now = 0; said = []
    for k, to in want.items():
        p = os.path.join(CHAR, f'{name}_{k}.ktx2'); b = os.path.getsize(p); was += b; s = side(p)
        if s <= to and not (finest and k == 'normal' and s == to): now += b; said.append(f'{k} {s} left alone'); continue
        if dry: said.append(f'{k} {s} to {to}'); continue
        im = smaller(unpack(p), to, k == 'color')
        encode(im, p, UASTC + ['-linear'] if k == 'normal' else ETC + ['-q', '230' if name in HEROES else '20' if name in (*KEEPERS, 'table') and k == 'color' else '200'] + ([] if k == 'color' else ['-linear']))
        if k == 'normal' and finest: subprocess.run(['node', os.path.join(HERE, '../../splitktx.mjs'), '--any', p], check=True, capture_output=True)
        now += os.path.getsize(p); said.append(f'{k} {s} to {to}, {b // 1000} to {os.path.getsize(p) // 1000} KB')
    print(f'{name}: {was // 1000} to {now // 1000} KB ({"; ".join(said)})', flush=True)

if __name__ == '__main__':
    ids = [a for a in sys.argv[1:] if not a.startswith('-')] or sorted(os.path.basename(p)[:-11] for p in glob.glob(f'{CHAR}/*_color.ktx2'))
    for n in ids: slim(n, '--dry' in sys.argv, '--fine' in sys.argv)
