"""Writes a skinned GLB straight from arrays, so that every attribute is exactly what the art contract says."""
import json
import struct
import numpy as np
from enemy_anim import FPS, quat


def write(path, name, rig, mesh, J, W, clips):
    """clips: [(name, L, D)]. mesh has P, N, C (rgba), M, T."""
    blob, views, acc = bytearray(), [], []

    def add(a, ctype, kind, target=None, minmax=False, norm=False):
        a = np.ascontiguousarray(a)
        while len(blob) % 4:
            blob.append(0)
        views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': a.nbytes, **({'target': target} if target else {})})
        blob.extend(a.tobytes())
        e = {'bufferView': len(views) - 1, 'componentType': ctype, 'count': len(a), 'type': kind}
        if minmax:
            e['min'], e['max'] = [float(x) for x in np.atleast_1d(a.min(0))], [float(x) for x in np.atleast_1d(a.max(0))]
        if norm:
            e['normalized'] = True
        acc.append(e)
        return len(acc) - 1

    f32 = lambda x: np.asarray(x, np.float32)
    uv1 = np.stack([mesh.M[:, 2], mesh.M[:, 3]], 1)
    attrs = {
        'POSITION': add(f32(mesh.P), 5126, 'VEC3', 34962, True), 'NORMAL': add(f32(mesh.N), 5126, 'VEC3', 34962),
        'COLOR_0': add(f32(mesh.C), 5126, 'VEC4', 34962), 'TEXCOORD_0': add(f32(mesh.M[:, :2]), 5126, 'VEC2', 34962),
        'TEXCOORD_1': add(f32(uv1), 5126, 'VEC2', 34962),
        'JOINTS_0': add(np.pad(J, ((0, 0), (0, 2))).astype(np.uint8), 5121, 'VEC4', 34962),
        'WEIGHTS_0': add(f32(np.pad(W, ((0, 0), (0, 2)))), 5126, 'VEC4', 34962)}
    idx = add(mesh.T.reshape(-1).astype(np.uint16), 5123, 'SCALAR', 34963)
    n = len(rig.names)
    ib = np.tile(np.eye(4), (n, 1, 1)); ib[:, :3, 3] = -rig.rest
    inv = add(f32(ib.transpose(0, 2, 1).reshape(n, 16)), 5126, 'MAT4')
    nodes = []
    for i, b in enumerate(rig.names):
        kids = [j for j, p in enumerate(rig.parent) if p == i]
        nodes.append({'name': b, 'translation': [float(x) for x in rig.local[i]], **({'children': kids} if kids else {})})
    nodes.append({'name': name, 'mesh': 0, 'skin': 0})
    anims, times = [], {}
    for cn, L, D in clips:
        k = len(L)
        if k not in times:
            times[k] = add(f32(np.arange(k) / FPS), 5126, 'SCALAR', None, True)
        q = quat(L)
        for f in range(1, k):
            flip = (q[f] * q[f - 1]).sum(-1) < 0
            q[f][flip] *= -1
        sam, ch = [], []
        for i in range(n):
            sam.append({'input': times[k], 'output': add(f32(q[:, i]), 5126, 'VEC4'), 'interpolation': 'LINEAR'})
            ch.append({'sampler': len(sam) - 1, 'target': {'node': i, 'path': 'rotation'}})
            if np.abs(D[:, i]).max() > 1e-6 or rig.names[i] in ('root', 'hips'):
                sam.append({'input': times[k], 'output': add(f32(D[:, i] + rig.local[i]), 5126, 'VEC3'), 'interpolation': 'LINEAR'})
                ch.append({'sampler': len(sam) - 1, 'target': {'node': i, 'path': 'translation'}})
        anims.append({'name': cn, 'samplers': sam, 'channels': ch})
    g = {'asset': {'version': '2.0', 'generator': 'candlemourn tools/art'}, 'scene': 0, 'scenes': [{'nodes': [0, n]}], 'nodes': nodes,
         'meshes': [{'name': name, 'primitives': [{'attributes': attrs, 'indices': idx, 'material': 0}]}],
         'materials': [{'name': 'char', 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': .6}}],
         'skins': [{'name': name, 'joints': list(range(n)), 'inverseBindMatrices': inv, 'skeleton': 0}], 'animations': anims,
         'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}
    while len(blob) % 4:
        blob.append(0)
    g['buffers'][0]['byteLength'] = len(blob)
    js = json.dumps(g, separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(blob)))
        f.write(struct.pack('<II', len(js), 0x4E4F534A) + js)
        f.write(struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
