"""What the Weir's people need beyond enemy_anim: fists that really hold a long shaft, hands with fingers, and things that can be let go of.

A clip of somebody with a pole gives the fists, not the wrists: 'gripR' (x, y, z) where the right fist is, 'shaft' the direction
the pole points, 'bite' which way its hook or bit looks, 'slide' how far up the pole the left fist sits and 'holdL' (0..1)
whether it holds at all (at 0 'handL>' is where the left wrist goes). 'free' (0..1) takes the weapon out of the hand to 'lie'
(x, y, z); 'capoff' and 'capat' do the same for a cap.
"""
import math
import numpy as np
from enemy_geo import V, unit, frame, smooth, UP
from enemy_anim import Rig, axis_angle, between, between_mat

MINE = ('gripR', 'shaft', 'bite', 'slide', 'holdL', 'free', 'lie', 'capoff', 'capat')


class PoleRig(Rig):
    """fists: {'R': (centre at rest, shaft direction at rest)}; points['weapon'] is the shaft's direction at rest, points['bite'] its hook's."""

    enough = 0.0     # metres off the pole that will do

    def __init__(self, joints, fists, *a, wrist=75, **k):
        super().__init__(joints, *a, **k)
        self.wrist, self.err, self.bent = wrist, 0.0, 0.0
        self.fists = {s: (self.i('hand' + s), np.asarray(c, float) - self.rest[self.i('hand' + s)], unit(np.asarray(d, float))) for s, (c, d) in fists.items()}

    @staticmethod
    def about(d, b):
        b = b - d * (b @ d); b = unit(b) if np.linalg.norm(b) > 1e-3 else frame(d)[0]
        return np.stack([d, b, np.cross(d, b)], 1)

    def turn_hand(self, s, d, w, L, G):
        """Bends the wrist until the fist closes round a shaft pointing along d. Past a right angle the fist takes it the other way up."""
        h, _, a = self.fists[s]; p = self.parent[h]; now = G[h] @ a
        if s not in self.way: self.way[s] = smooth(math.degrees(math.acos(max(-1.0, min(1.0, float(now @ d))))), 88, 108)   # settled by the first look, or the hand would swing to and fro
        over = self.way[s]
        def bend(to):
            ax, an = between_mat(np.eye(3), between(now, to))
            return an, axis_angle(ax, min(an, math.radians(self.wrist)) * w)
        if over < 1: an, R = bend(d)
        if over > 0:
            am, Rm = bend(-d)
            if over < 1:
                ax, t = between_mat(np.eye(3), Rm @ R.T); R = axis_angle(ax, t * over) @ R; an = min(an, am)
            else: an, R = am, Rm
        self.bent = max(self.bent, math.degrees(an) * w)
        L[h] = G[p].T @ R @ G[h]

    def solve(self, ch):
        ch = dict(ch); m = {k: np.asarray(ch.pop(k), float) for k in MINE if k in ch}
        if 'gripR' not in m:
            return super().solve(ch)
        one = lambda k, d=0.0: float(np.atleast_1d(m.get(k, d))[0])
        d, free, hold, slide = unit(m['shaft']), one('free'), one('holdL'), one('slide')
        hR, oR, _ = self.fists['R']; hL, oL, _ = self.fists['L']
        kept = 1 - min(1.0, free * 4)
        want = m['gripR']
        ch['handR>'] = want - oR
        loose = np.asarray(ch.get('handL>', self.rest[hL]), float)
        ch['handL>'] = loose
        self.way = {}
        for n in range(8):
            L, D, G, P = super().solve(ch)
            if kept > 0 and 'handR!' not in ch:
                self.turn_hand('R', d, kept, L, G)
            if hold > 0:
                self.turn_hand('L', d, hold, L, G)
            G, P = self.fk(L, D)
            r = P[hR] + G[hR] @ oR; e = want - r
            ch['handR>'] = ch['handR>'] + np.clip(e, -.12, .12)
            lw = 0
            if hold > 0:
                l = P[hL] + G[hL] @ oL; f = (r + d * slide) - l; lw = np.linalg.norm(f)
                aim = P[hL] + f if n else (r + d * slide) - G[hL] @ oL
                ch['handL>'] = loose * (1 - hold) + aim * hold
            if n > 1 and max(np.linalg.norm(e), lw) < self.enough: break
        eR, eL = float(np.linalg.norm(e)) * kept, lw * (hold > .99)
        self.err = max(self.err, eR, eL); self.off = eR, eL
        w = self.i('weapon'); p = self.parent[w]
        W = self.about(d, m['bite']) @ self.about(self.points['weapon'], self.points['bite']).T
        L[w] = G[p].T @ W
        if free > 0:
            at = P[w] * (1 - free) + m['lie'] * free
            D[w] = G[p].T @ (at - P[p]) - self.local[w]
        if one('capoff') > 0:
            c = self.i('cap'); q = self.parent[c]; o = one('capoff'); at = P[c] * (1 - o) + m['capat'] * o
            D[c] = G[q].T @ (at - P[q]) - self.local[c]
        G, P = self.fk(L, D)
        return L, D, G, P


class GoneRig(Rig):
    """For the net: 'free' and 'lie' take the thing in the right hand away (under the floor) once it is thrown."""

    def solve(self, ch):
        ch = dict(ch); m = {k: np.asarray(ch.pop(k), float) for k in MINE if k in ch}
        L, D, G, P = super().solve(ch)
        free = float(np.atleast_1d(m.get('free', 0.0))[0])
        if free > 0:
            w = self.i('weapon'); p = self.parent[w]
            D[w] = G[p].T @ (P[w] * (1 - free) + m['lie'] * free - P[p]) - self.local[w]
            G, P = self.fk(L, D)
        return L, D, G, P


# ---------------------------------------------------------------- hands

def fist(field, c, d, wrist, bone, s=1.0, r=.034, mat=0, k=.010):
    """A fist round a shaft of radius about r - .015 s through c along d, on an arm that ends at `wrist`."""
    c, d, wrist = (np.asarray(x, float) for x in (c, d, wrist))
    d = unit(d); u = c - wrist; u = unit(u - d * (u @ d)); v = np.cross(d, u)
    fr = .0165 * s
    field.ell(c - u * (r + .012 * s) + v * .004, np.array([.052, .047, .030]) * s, bone, np.stack([d, v, u], 1), .02, mat)
    field.cone(wrist, c - u * (r + .012 * s), .034 * s, .036 * s, bone, .03, mat)
    for i in range(4):
        a = c + d * (i - 1.5) * .027 * s
        q = [a - u * r * .5 + v * r * 1.05, a + u * r * .75 + v * r * .85, a + u * r * 1.05 - v * r * .45, a - u * r * .05 - v * r * 1.1]
        for j in range(3):
            field.cone(q[j], q[j + 1], fr * (1.08 - .08 * j), fr * (1.0 - .08 * j), bone, k, mat)
    t = c + d * .050 * s
    field.cone(t - u * r * 1.1 - v * r * .3, t + u * r * .1 - v * r * 1.15, fr * 1.15, fr, bone, k, mat)
    field.cone(t + u * r * .1 - v * r * 1.15, t + u * r * .9 - v * r * .55, fr, fr * .9, bone, k, mat)


def open_hand(field, w, f, n, bone, tips, s=1.0, side=1, curl=.35, long=1.0, spread=.18, mat=0, k=.010):
    """An open hand from wrist w along f, palm facing n. The fingers belong to bone `tips` from the knuckles on."""
    w, f, n = np.asarray(w, float), unit(np.asarray(f, float)), np.asarray(n, float)
    n = unit(n - f * (n @ f)); x = np.cross(f, n) * side
    field.ell(w + f * .055 * s, np.array([.050, .024, .060]) * s, bone, np.stack([np.cross(f, n), n, f], 1), .02, mat)
    field.cone(w - f * .05 * s, w + f * .03 * s, .031 * s, .033 * s, bone, .03, mat)
    for i, l in enumerate((.88, 1.0, .95, .75)):
        g = f + x * (1.5 - i) * -spread
        b = w + f * .095 * s + x * (i - 1.5) * .027 * s
        p, dr = b, unit(g)
        for j, (ln, ra) in enumerate(((.052, .0165), (.046, .0145), (.036, .0130))):
            q = p + dr * ln * l * s * long
            field.cone(p, q, ra * s, ra * .9 * s, (bone, tips) if j == 0 else tips, k, mat)
            p = q; dr = unit(dr + n * curl)
    b = w + f * .035 * s - x * .045 * s
    q = b + unit(f * .7 - x * .75 + n * .35) * .055 * s * long
    field.cone(b, q, .0185 * s, .0155 * s, bone, k, mat).cone(q, q + unit(f - x * .2 + n * .4) * .05 * s * long, .015 * s, .0125 * s, bone, k, mat)


def ribbon(pts, width, normal, taper=.4):
    """A flat strip along pts, both sides drawn: weed, straps."""
    pts = [np.asarray(p, float) for p in pts]; P, T = [], []
    n = len(pts)
    for i, p in enumerate(pts):
        d = unit(pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]); x = unit(np.cross(d, np.asarray(normal(p) if callable(normal) else normal, float)))
        w = width * (1 if i < n - 2 else taper if i == n - 1 else .8)
        P += [p - x * w / 2, p + x * w / 2]
    for i in range(n - 1):
        a, b, c, e = 2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 3
        T += [(a, b, c), (b, e, c)]
    m = len(P); P = np.array(P); T = np.array(T)
    return np.concatenate([P, P]), np.concatenate([T, T[:, ::-1] + m])
