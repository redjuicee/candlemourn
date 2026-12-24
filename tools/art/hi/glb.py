"""Reads one of our characters (bones, clips, old mesh) and writes it again with another body on the same bones.

    old = load('rigs/tallowed_a.glb')       v in metres (+Y up, facing +Z), n, f, j (n,2), w (n,2), names, parent, rest
    swap(old, out, v, n, uv, f, j, w)       same skeleton and clips, new mesh: POSITION NORMAL TEXCOORD_0 JOINTS_0 WEIGHTS_0
"""
import json, os, struct, subprocess, tempfile
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))
TYPES = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}; COMP = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}


def _raw(path):
    """Our packed files are meshopt-compressed: opened once by node, kept plain in the temp folder."""
    out = os.path.join(tempfile.gettempdir(), 'plain_' + os.path.basename(os.path.dirname(os.path.abspath(path))) + '_' + os.path.basename(path))
    if not os.path.exists(out) or os.path.getmtime(out) < os.path.getmtime(path):
        subprocess.check_call(['node', os.path.join(HERE, 'plain.mjs'), path, out], cwd=ROOT)
    return out


def _mat(n):
    m = np.eye(4)
    if 'matrix' in n: return np.array(n['matrix'], float).reshape(4, 4).T
    x, y, z, w = n.get('rotation', [0, 0, 0, 1])
    m[:3, :3] = [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]
    m[:3, :3] *= np.array(n.get('scale', [1, 1, 1])); m[:3, 3] = n.get('translation', [0, 0, 0]); return m


class Old: pass


def load(path):
    b = open(_raw(path), 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; doc = json.loads(b[20:20 + n]); blob = b[28 + n:]
    def get(i):
        a = doc['accessors'][i]; v = doc['bufferViews'][a['bufferView']]; c, d = TYPES[a['type']], COMP[a['componentType']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); s = v.get('byteStride', 0)
        w = c * np.dtype(d).itemsize
        if s and s != w: x = np.stack([np.frombuffer(blob, d, c, o + k * s) for k in range(a['count'])])
        else: x = np.frombuffer(blob, d, c * a['count'], o).reshape(-1, c)
        x = x.copy()
        if a.get('normalized'): x = np.maximum(x / np.iinfo(d).max, -1)
        return x
    p = next(m for m in doc['meshes'])['primitives'][0]; at = p['attributes']; skin = doc['skins'][0]; o = Old(); o.doc, o.blob, o.get = doc, blob, get
    nodes = doc['nodes']; up = {c: i for i, q in enumerate(nodes) for c in q.get('children', [])}
    def world(i): m = _mat(nodes[i]); return world(up[i]) @ m if i in up else m
    o.names = [nodes[i]['name'] for i in skin['joints']]; o.joints = skin['joints']; o.index = {k: i for i, k in enumerate(o.names)}; o.parent = [skin['joints'].index(up[i]) if up.get(i) in skin['joints'] else -1 for i in skin['joints']]
    W = np.array([world(i) for i in skin['joints']]); I = get(skin['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1); o.rest = W[:, :3, 3]
    J, Q = get(at['JOINTS_0']).astype(int), get(at['WEIGHTS_0']).astype(float); order = np.argsort(-Q, 1)[:, :2]; o.j = np.take_along_axis(J, order, 1); o.w = np.take_along_axis(Q, order, 1); o.w /= o.w.sum(1, keepdims=True)
    P = np.c_[get(at['POSITION']).astype(float), np.ones(len(J))]; M = W @ I
    o.v = (np.einsum('nij,nj->ni', M[o.j[:, 0]], P) * o.w[:, :1] + np.einsum('nij,nj->ni', M[o.j[:, 1]], P) * o.w[:, 1:])[:, :3]
    o.f = get(p['indices']).reshape(-1, 3).astype(int); o.color = get(at['COLOR_0']).astype(float) if 'COLOR_0' in at else None; o.W = W; return o


def swap(old, out, v, n, uv, f, j, w, name):
    """v, n in metres; j has two bones a corner and may have a third number, which part it is (written as _PART, docs/LOOK.md), and a fourth, how freely it swings, 0..255 (_LOOSE); f may index any number of corners below 65536. The packed file goes to `out`."""
    doc = json.loads(json.dumps(old.doc)); prim = doc['meshes'][0]['primitives'][0]; blob, views, acc = bytearray(), [], []
    def add(a, comp, typ, target=None, mm=False, normalized=False):
        a = np.ascontiguousarray(a)
        while len(blob) % 4: blob.append(0)
        views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': a.nbytes, **({'target': target} if target else {})}); blob.extend(a.tobytes())
        x = {'bufferView': len(views) - 1, 'componentType': comp, 'count': len(a), 'type': typ, **({'normalized': True} if normalized else {})}
        if mm: x['min'], x['max'] = [float(q) for q in np.atleast_1d(a.min(0))], [float(q) for q in np.atleast_1d(a.max(0))]
        acc.append(x); return len(acc) - 1
    f32 = lambda x: np.asarray(x, np.float32)
    inv = np.linalg.inv(old.W); skin = doc['skins'][0]
    for a in doc.get('animations', []):   # the clips as they were
        for s in a['samplers']:
            for k, mm in (('input', True), ('output', False)):
                q = old.doc['accessors'][s[k]]; raw = old.get(s[k]); s[k] = add(f32(raw), 5126, q['type'], None, mm)
    prim['attributes'] = {'POSITION': add(f32(v), 5126, 'VEC3', 34962, True), 'NORMAL': add(f32(n), 5126, 'VEC3', 34962), 'TEXCOORD_0': add(f32(uv), 5126, 'VEC2', 34962),
                          'JOINTS_0': add(np.pad(np.asarray(j)[:, :2], ((0, 0), (0, 2))).astype(np.uint8), 5121, 'VEC4', 34962), 'WEIGHTS_0': add(f32(np.pad(np.asarray(w), ((0, 0), (0, 2)))), 5126, 'VEC4', 34962)}
    if np.shape(j)[1] > 2: prim['attributes']['_PART'] = add(np.asarray(j)[:, 2].astype(np.uint8), 5121, 'SCALAR', 34962)
    if np.shape(j)[1] > 3: prim['attributes']['_LOOSE'] = add(np.asarray(j)[:, 3].astype(np.uint8), 5121, 'SCALAR', 34962)
    prim['indices'] = add(np.asarray(f).astype(np.uint16 if len(v) < 65536 else np.uint32).ravel(), 5123 if len(v) < 65536 else 5125, 'SCALAR', 34963)
    skin['inverseBindMatrices'] = add(f32(inv.transpose(0, 2, 1).reshape(-1, 16)), 5126, 'MAT4')
    while len(blob) % 4: blob.append(0)
    doc.update(accessors=acc, bufferViews=views, buffers=[{'byteLength': len(blob)}]); doc.pop('extensionsUsed', None); doc.pop('extensionsRequired', None)
    js = json.dumps(doc, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); raw = os.path.join(tempfile.gettempdir(), f'{name}.hi.raw.glb')
    with open(raw, 'wb') as h: h.write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
    print(subprocess.run(['node', os.path.join(ROOT, 'tools/pack.mjs'), raw, out], capture_output=True, text=True, cwd=ROOT).stdout.strip())
