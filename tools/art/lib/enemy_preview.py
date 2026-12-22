"""Previews in dungeon light: turnarounds, frame strips, a crowd. Nothing here ends up in the game."""
import ctypes
import math
import os
import subprocess
import tempfile
import numpy as np
from PIL import Image
from enemy_geo import rot, unit

_lib = None


def lib():
    global _lib
    if _lib is None:
        src = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'enemy_raster.c')
        so = os.path.join(tempfile.gettempdir(), 'enemy_raster_%d.so' % int(os.path.getmtime(src)))
        if not os.path.exists(so):
            subprocess.check_call(['gcc', '-O3', '-march=native', '-ffast-math', '-shared', '-fPIC', '-o', so, src, '-lm'])
        _lib = ctypes.CDLL(so)
    return _lib


def flame_mesh(p, s=1.0):
    k, ring = 6, [(0, 0), (.020, .025), (.026, .055), (.015, .10), (0, .17)]
    P = np.array([(r * s * math.cos(i * 2 * math.pi / k), y * s, r * s * math.sin(i * 2 * math.pi / k)) for r, y in ring for i in range(k)])
    T = []
    for r in range(len(ring) - 1):
        for i in range(k):
            a, b = r * k + i, r * k + (i + 1) % k
            T += [(a, a + k, b), (b, a + k, b + k)]
    N = unit(P - (0, .06 * s, 0) + 1e-6)
    n = len(P)
    return P + p, N, np.tile((.05, .03, .01, 1), (n, 1)), np.tile((1, 0, 3.0, 0), (n, 1)), np.array(T)


class Scene:
    def __init__(self):
        self.parts, self.pts = [], []

    def add(self, mesh, P, N, at=(0, 0), yaw=0.0, flame=None, size=1.0):
        R = rot(0, yaw, 0)
        o = np.array((at[0], 0, at[1]), float)
        self.parts.append((P @ R.T + o, N @ R.T, mesh.C, mesh.M, mesh.T))
        if flame is not None:
            f = R @ flame + o
            self.parts.append(flame_mesh(f, size))
            self.pts.append((*(f + (0, .12 * size, 0)), .16 * size, .068 * size, .020 * size))

    def shoot(self, path, target, width, size, el=50, az=0, persp=0, suns=None, amb=(.10, .125, .18), ss=2, exposure=.42, floor=(.034, .035, .041)):
        o, A = 0, [[], [], [], [], []]
        for p in self.parts:
            for i in range(4):
                A[i].append(np.asarray(p[i], np.float32))
            A[4].append(p[4] + o); o += len(p[0])
        P, N, C, M = (np.ascontiguousarray(np.concatenate(a), np.float32) for a in A[:4])
        T = np.ascontiguousarray(np.concatenate(A[4]), np.int32)
        a, e = math.radians(az), math.radians(el)
        v = np.array([math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e)])
        w, h = size[0] * ss, size[1] * ss
        target = np.asarray(target, float)

        def look(v, sc, cx, cy, off):
            r = unit(np.cross((0, 1, 0), v)); u = np.cross(v, r)
            m = np.zeros((3, 4))
            m[0, :3], m[1, :3], m[2, :3] = r * sc, -u * sc, -v
            m[0, 3], m[1, 3], m[2, 3] = cx - m[0, :3] @ target, cy - m[1, :3] @ target, off - m[2, :3] @ target
            return m
        cam = look(v, w / width, w / 2, h / 2, 0)
        suns = suns or [(-48, 48, (3.1, 1.72, .80)), (152, 30, (.42, .66, 1.25))]
        sn = 2600
        S, SM = [], []
        ext = np.abs(P - target).max() * 1.5 + 1
        for az2, el2, c in suns:
            a2, e2 = math.radians(az2), math.radians(el2)
            d = np.array([math.sin(a2) * math.cos(e2), math.sin(e2), math.cos(a2) * math.cos(e2)])
            S.append((*d, *c)); SM.append(look(d, sn / 2 / ext, sn / 2, sn / 2, 0))
        f32 = lambda x: np.ascontiguousarray(x, np.float32)
        ptr = lambda x: x.ctypes.data_as(ctypes.c_void_p)
        img = np.zeros((h, w, 3), np.float32)
        arr = [f32(cam), f32(target + v * persp), f32(v), f32(S), f32(SM), f32(self.pts or np.zeros((1, 6))), f32(amb), f32((*floor, .62))]
        lib().render(ptr(P), ptr(N), ptr(C), ptr(M), len(P), ptr(T), len(T), ptr(arr[0]), ctypes.c_float(persp), ptr(arr[1]), ptr(arr[2]), w, h,
                     ptr(arr[3]), len(S), ptr(arr[4]), sn, ptr(arr[5]), len(self.pts), ptr(arr[6]), ptr(arr[7]), ptr(img))
        x = np.maximum(img, 0) * exposure
        x = x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14)
        x = np.clip(x, 0, 1) ** (1 / 2.2)
        x = x.reshape(size[1], ss, size[0], ss, 3).mean((1, 3))
        im = Image.fromarray((x * 255).astype(np.uint8))
        im.save(path)
