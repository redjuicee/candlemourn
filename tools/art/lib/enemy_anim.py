"""A small animation system: keyed poses, two-bone limbs that reach for targets, springs for whatever dangles.

Every bone's rest orientation is the identity, so angles are read in the character's own axes:
+x pitches an upright bone forward (and swings a hanging limb back), +y turns left, +z leans to the character's right.
"""
import math
import numpy as np
from enemy_geo import V, unit, rot, smooth

FPS = 30
UPV = V(0, 1, 0)


def quat(R):
    """Rotation matrix (..., 3, 3) to xyzw."""
    m = R
    K = np.empty(m.shape[:-2] + (4, 4))
    K[..., 0, 0] = m[..., 0, 0] - m[..., 1, 1] - m[..., 2, 2]
    K[..., 1, 1] = m[..., 1, 1] - m[..., 0, 0] - m[..., 2, 2]
    K[..., 2, 2] = m[..., 2, 2] - m[..., 0, 0] - m[..., 1, 1]
    K[..., 3, 3] = m[..., 0, 0] + m[..., 1, 1] + m[..., 2, 2]
    K[..., 0, 1] = K[..., 1, 0] = m[..., 0, 1] + m[..., 1, 0]
    K[..., 0, 2] = K[..., 2, 0] = m[..., 0, 2] + m[..., 2, 0]
    K[..., 1, 2] = K[..., 2, 1] = m[..., 1, 2] + m[..., 2, 1]
    K[..., 0, 3] = K[..., 3, 0] = m[..., 2, 1] - m[..., 1, 2]
    K[..., 1, 3] = K[..., 3, 1] = m[..., 0, 2] - m[..., 2, 0]
    K[..., 2, 3] = K[..., 3, 2] = m[..., 1, 0] - m[..., 0, 1]
    w, v = np.linalg.eigh(K)
    q = v[..., :, -1]
    return q * np.where(q[..., 3:] < 0, -1, 1)


def between(a, b):
    """The smallest rotation taking direction a to direction b."""
    a, b = unit(np.asarray(a, float)), unit(np.asarray(b, float))
    c = float(a @ b)
    if c < -.99999:
        o = unit(np.cross(a, V(1, 0, 0) if abs(a[0]) < .9 else V(0, 1, 0)))
        return 2 * np.outer(o, o) - np.eye(3)
    v = np.cross(a, b)
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + K + K @ K / (1 + c)


def basis(d, side):
    d = unit(d)
    return np.stack([d, side, np.cross(d, side)], 1)


class Limb:
    """Two bones and an end, solved towards a target; the joint in the middle bends towards `pole`."""

    def __init__(self, up, low, end, pole):
        self.up, self.low, self.end, self.pole = up, low, end, V(*pole)


class Spring:
    """A bone that lags behind: it wants its rest direction (stiff) and hangs down (weight)."""

    def __init__(self, bone, tip, stiff=60.0, weight=0.0, damp=6.0, limit=70, floor=0.0):
        self.bone, self.tip, self.stiff, self.weight, self.damp, self.limit, self.floor = bone, V(*tip), stiff, weight, damp, limit, floor


class Rig:
    def __init__(self, joints, limbs=None, springs=(), follow=None, points=None, balls=None):
        """joints: [(name, parent or None, (x, y, z))], parents first."""
        self.names = [j[0] for j in joints]
        self.parent = [-1 if j[1] is None else self.names.index(j[1]) for j in joints]
        self.rest = np.array([j[2] for j in joints], float)
        self.local = np.array([self.rest[i] - (self.rest[p] if p >= 0 else 0) for i, p in enumerate(self.parent)])
        self.limbs, self.springs, self.follow, self.points, self.balls = limbs or {}, list(springs), follow, points or {}, balls or {}

    def i(self, n):
        return self.names.index(n)

    def fk(self, L, D):
        n = len(self.names)
        G, P = np.empty((n, 3, 3)), np.empty((n, 3))
        for i, p in enumerate(self.parent):
            if p < 0:
                G[i], P[i] = L[i], self.local[i] + D[i]
            else:
                G[i], P[i] = G[p] @ L[i], P[p] + G[p] @ (self.local[i] + D[i])
        return G, P

    def solve(self, ch):
        """ch: channel values for one instant -> local rotations and offsets.
        'bone' = (pitch, yaw, roll) degrees; 'bone@' = offset; 'limb>' = (x, y, z) target for a limb's end in
        character space with 'limb^' = its pole; 'bone!' = (pitch, yaw, roll) held in character space;
        'bone->' = direction in character space of the bone's own `points` direction;
        'foot%' = (x, y, z, pitch, yaw) of the ball of a foot away from where it rests, foot kept at that angle."""
        n = len(self.names)
        for k in [k for k in ch if k[-1] == '%']:
            f = k[:-1]; b = self.balls[f]; v = ch[k]
            R = rot(v[3], v[4], 0)
            ch[f + '>'] = b + v[:3] + R @ (self.rest[self.i(f)] - b)
            ch[f + '!'] = (v[3], v[4], 0)
        L, D = np.tile(np.eye(3), (n, 1, 1)), np.zeros((n, 3))
        for k, v in ch.items():
            if k[-1] == '@':
                D[self.i(k[:-1])] = v
            elif k[-1] not in '>^!~%':
                L[self.i(k)] = rot(*v)
        G, P = self.fk(L, D)
        for name, m in self.limbs.items():
            if name + '>' not in ch:
                continue
            w = float(ch.get(name + '~', (1,))[0])
            if w <= 0:
                continue
            u, l, e = self.i(m.up), self.i(m.low), self.i(m.end)
            pu = self.parent[u]
            A = P[u]
            T = np.asarray(ch[name + '>'], float)
            free = L[u], L[l]
            ru, rl = self.local[l], self.local[e]
            lu, ll = np.linalg.norm(ru), np.linalg.norm(rl)
            r = T - A
            dist = np.clip(np.linalg.norm(r), abs(lu - ll) + 1e-3, (lu + ll) * .9995)
            r = unit(r)
            pole = np.asarray(ch.get(name + '^', m.pole), float)
            pole = pole - r * (pole @ r)
            if np.linalg.norm(pole) < 1e-3:
                pole = V(0, 0, 1) - r * r[2]
            pole = unit(pole)
            ca = np.clip((lu * lu + dist * dist - ll * ll) / (2 * lu * dist), -1, 1)
            knee = A + r * lu * ca + pole * lu * math.sqrt(1 - ca * ca)
            end = A + r * dist
            rp = m.pole - unit(ru + rl) * (m.pole @ unit(ru + rl))
            # both bones turn in one plane; its normal is what keeps them from twisting
            s, s0 = unit(np.cross(r, pole)), unit(np.cross(unit(ru + rl), rp))
            GU = basis(knee - A, s) @ basis(ru - s0 * (ru @ s0), s0).T
            GL = basis(end - knee, s) @ basis(rl - s0 * (rl @ s0), s0).T
            L[u] = (G[pu].T if pu >= 0 else np.eye(3)) @ GU
            L[l] = GU.T @ GL
            if w < 1:  # let go of the target by turning, so that the joint never flips
                for i, a in zip((u, l), free):
                    ax, an = between_mat(a, L[i]); L[i] = axis_angle(ax, an * w) @ a
            G, P = self.fk(L, D)
        for k, v in ch.items():
            if k[-1] == '!':
                i = self.i(k[:-1]); w = float(ch.get(k[:-1] + '~', (1,))[0])
                R = G[self.parent[i]].T @ rot(*v)
                if w < 1:
                    ax, an = between_mat(L[i], R); R = axis_angle(ax, an * w) @ L[i]
                L[i] = R; G, P = self.fk(L, D)
            elif k.endswith('->'):
                i = self.i(k[:-2]); F = V(0, 0, 1)  # by way of straight ahead, so that the only awkward direction is straight back
                L[i] = G[self.parent[i]].T @ between(F, v) @ between(F, self.points[k[:-2]]).T; G, P = self.fk(L, D)
        if self.follow:
            self.follow(self, L, D, G, P, ch)
            G, P = self.fk(L, D)
        return L, D, G, P


class Track:
    """Keys of one channel, joined by monotone cubics: no overshoot, soft at the extremes, exact at the keys."""

    def __init__(self, t, v, loop=None):
        o = np.argsort(t, kind='stable')
        self.t, self.v, self.loop = np.array(t, float)[o], np.array(v, float)[o], loop
        if loop and len(self.t) > 1:
            t0, v0 = self.t, self.v
            if abs(t0[-1] - t0[0] - loop) < 1e-6:
                t0, v0 = t0[:-1], v0[:-1]
            self.t = np.concatenate([t0 - loop, t0, t0 + loop]); self.v = np.concatenate([v0, v0, v0])
        if len(self.t) > 2:
            h = np.diff(self.t)[:, None]; s = np.diff(self.v, axis=0) / h
            m = np.zeros_like(self.v)
            a, b, ha, hb = s[:-1], s[1:], h[:-1], h[1:]
            w1, w2 = 2 * hb + ha, hb + 2 * ha
            with np.errstate(divide='ignore', invalid='ignore'):
                x = (w1 + w2) / (w1 / a + w2 / b)
            m[1:-1] = np.where(a * b > 0, np.nan_to_num(x), 0)
            self.m = m
        else:
            self.m = np.zeros_like(self.v)

    def __call__(self, t):
        if len(self.t) == 1:
            return self.v[0]
        if self.loop:
            t = t % self.loop
        i = int(np.clip(np.searchsorted(self.t, t, 'right') - 1, 0, len(self.t) - 2))
        h = self.t[i + 1] - self.t[i]
        u = np.clip((t - self.t[i]) / h, 0, 1)
        return ((1 + 2 * u) * (1 - u) ** 2 * self.v[i] + u * (1 - u) ** 2 * h * self.m[i]
                + u * u * (3 - 2 * u) * self.v[i + 1] + u * u * (u - 1) * h * self.m[i + 1])


class Clip:
    """keys: [(time, {channel: value})]. A channel that a key does not mention passes through it untouched.
    extra(t, ch) may change the channels afterwards (procedural layers)."""

    def __init__(self, name, length, keys=(), loop=False, extra=None, lag=None, contact=None, speed=None, ground=False, base=None, settle=True):
        length = round(length * FPS) / FPS
        self.name, self.length, self.loop, self.extra, self.lag = name, length, loop, extra, lag or {}
        self.contact, self.speed, self.ground, self.base, self.settle = contact, speed, ground, base or {}, settle
        ch = {}
        for t, k in keys:
            for c, v in k.items():
                ch.setdefault(c, []).append((t, np.atleast_1d(np.asarray(v, float))))
        self.tracks = {c: Track([a for a, _ in v], [b for _, b in v], length if loop else None) for c, v in ch.items()}

    def at(self, t):
        ch = {k: np.atleast_1d(np.asarray(v, float)) for k, v in self.base.items()}
        for c, tr in self.tracks.items():
            ch[c] = tr(t - self.lag.get(c, 0) if self.loop else max(0, t - self.lag.get(c, 0)))
        if self.extra:
            self.extra(t, ch)
        return ch


def bake_clip(rig, clip, skin=None):
    """Samples a clip at 30 fps. Returns local rotations (frames, bones, 3, 3) and offsets, ready to export."""
    n = int(round(clip.length * FPS))
    sub = getattr(rig, 'sub', 4)      # a rig may say that less will do
    dt = 1 / FPS / sub
    cycles = getattr(rig, 'cycles', 4) if clip.loop else 1
    if not rig.springs:
        cycles = 1
    state = {}
    pre = 0 if clip.loop or not clip.settle else 20  # let the springs come to rest on the first pose

    def step(ch):
        L, D, G, P = rig.solve(ch)
        for s in rig.springs:
            i = rig.i(s.bone); p = rig.parent[i]
            G, P = rig.fk(L, D)
            ln = np.linalg.norm(s.tip); axis = s.tip / ln
            GP = G[p]
            want = GP @ rot(*ch.get(s.bone, (0, 0, 0))) @ axis
            base = P[i]
            if s.bone not in state:
                state[s.bone] = [base + want * ln, np.zeros(3)]
            x, v = state[s.bone]
            acc = (base + want * ln - x) * s.stiff - UPV * s.weight * 9.8 - v * s.damp
            v = v + acc * dt; x = x + v * dt
            if x[1] < s.floor:
                x[1] = s.floor; v[1] = max(v[1], 0); v *= .9
            d = unit(x - base)
            c = d @ want
            lim = math.cos(math.radians(s.limit))
            if c < lim:
                side = unit(d - want * c)
                d = want * lim + side * math.sqrt(1 - lim * lim)
            nx = base + d * ln
            v = v + (nx - x) / dt * .5 if np.linalg.norm(nx - x) < .2 else np.zeros(3)
            v = v - d * (v @ d)
            sp = np.linalg.norm(v)
            if sp > 14:
                v *= 14 / sp
            state[s.bone] = [nx, v]
            L[i] = GP.T @ between(want, d) @ GP @ rot(*ch.get(s.bone, (0, 0, 0)))
        return L.copy(), D.copy()

    for _ in range(pre * sub):
        step(clip.at(0))
    last = step(clip.at(0))
    for _ in range(cycles):
        rec = [last]
        for f in range(1, n + 1):
            for q in range(1, sub + 1):
                last = step(clip.at((f - 1 + q / sub) / FPS))
            rec.append(last)
    L, D = np.array([r[0] for r in rec]), np.array([r[1] for r in rec])
    if clip.loop:
        # whatever the springs still differ by at the seam is spread over the last frames
        for i in range(L.shape[1]):
            E = between_mat(L[-1, i], L[0, i])
            ax, an = E
            for f in range(n + 1):
                w = smooth(f / n, .4, 1.0)
                L[f, i] = axis_angle(ax, an * w) @ L[f, i]
        L[-1], D[-1] = L[0], D[0]
    if skin is not None and clip.ground:
        low = np.array([min(0, skin(L[f], D[f])[:, 1].min() + 0.005) for f in range(n + 1)])
        lift = -low
        k = np.array([1, 2, 3, 2, 1]) / 9
        lift = np.maximum(lift, np.convolve(np.pad(lift, 2, 'edge'), k, 'valid'))
        D[:, 0, 1] += lift
    return L, D


def between_mat(A, B):
    R = B @ A.T
    a = math.acos(np.clip((np.trace(R) - 1) / 2, -1, 1))
    if a < 1e-6:
        return V(0, 1, 0), 0.0
    ax = V(R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1])
    return unit(ax), a


def axis_angle(ax, a):
    K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]])
    return np.eye(3) + math.sin(a) * K + (1 - math.cos(a)) * K @ K


def skinner(rig, P, J, W):
    H = P[:, None, :] - rig.rest[J]

    def f(L, D, normals=None):
        G, O = rig.fk(L, D)
        X = (np.einsum('vkij,vkj->vki', G[J], H) + O[J])
        p = (X * W[..., None]).sum(1)
        if normals is None:
            return p
        q = (np.einsum('vkij,vj->vki', G[J], normals) * W[..., None]).sum(1)
        return p, unit(q)
    return f


# ---------------------------------------------------------------- locomotion

def foot_cycle(u, stance, stride, lift, land=0.0):
    """One foot over a cycle u in 0..1: on the ground for `stance` of it, moving back at constant speed.
    Returns (forward offset, height, phase in swing 0..1 or -1)."""
    u %= 1.0
    if u < stance:
        return stride * (.5 - u / stance), 0.0, -1.0
    s = (u - stance) / (1 - stance)
    # a cubic that leaves and lands with the ground's speed, so the foot never skids
    v = -stride / stance * (1 - stance)
    a, b = -stride / 2, stride / 2
    z = (2 * s**3 - 3 * s**2 + 1) * a + (s**3 - 2 * s**2 + s) * v + (-2 * s**3 + 3 * s**2) * b + (s**3 - s**2) * v
    return z, lift * math.sin(math.pi * s) ** 1.0 * (1 - land * s), s
