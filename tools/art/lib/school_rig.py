"""What the school's people need beyond weir_rig: a lamp that changes hands, and a book that can lie on a desk."""
import numpy as np
from enemy_geo import rot, unit, V
from enemy_anim import axis_angle, between, between_mat
from weir_rig import PoleRig

LAMP = ('lampon', 'lamph', 'lampat', 'lampyaw')


class LampRig(PoleRig):
    """'lampon' (0..1): the lamp hangs from the right fist, its foot along 'lamph'; at 0 its handle is at 'lampat', upright.
    'bone=' (x, y, z, pitch, yaw, roll, w): puts a bone at a place of its own in character space, by w (0..1)."""

    enough = .001

    def solve(self, ch):
        ch = dict(ch); m = {k: np.asarray(ch.pop(k), float) for k in LAMP if k in ch}; put = {k[:-1]: np.asarray(ch.pop(k), float) for k in [k for k in ch if k[-1] == '=']}
        L, D, G, P = super().solve(ch)

        def place(i, at, R):
            p = self.parent[i]; L[i] = G[p].T @ R; D[i] = G[p].T @ (at - P[p]) - self.local[i]
        for i, n in enumerate(self.names):
            v = put.get(n)
            if v is None or v[6] <= 0: continue
            w = min(1.0, float(v[6])); ax, an = between_mat(G[i], rot(*v[3:6])); place(i, P[i] * (1 - w) + v[:3] * w, axis_angle(ax, an * w) @ G[i]); G, P = self.fk(L, D)
        if m:
            on = float(np.atleast_1d(m['lampon'])[0]); h, o, _ = self.fists['R']; R = between(V(0, -1, 0), unit(m['lamph'])) @ rot(0, float(np.atleast_1d(m['lampyaw'])[0]), 0)
            place(self.i('lamp'), (P[h] + G[h] @ o) * on + m['lampat'] * (1 - on), R); G, P = self.fk(L, D)
        return L, D, G, P
