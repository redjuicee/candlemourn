"""What the Long Field's people need beyond weir_rig: hands that slide along a scythe, and somebody who stands on a pole and comes apart."""
import math
import numpy as np
from enemy_geo import rot, unit
from enemy_anim import Rig, axis_angle, between_mat
from weir_rig import PoleRig


class ScytheRig(PoleRig):
    """'slip' (metres): the shaft pushed that far out through his fists; below nothing he holds it nearer the blade."""
    enough = .001

    def turn_hand(self, s, d, w, L, G):
        """Which way up a fist has the shaft is kept from one frame to the next, or it would change its mind at every pull."""
        if s not in self.way:
            h, _, a = self.fists[s]; at = math.degrees(math.acos(max(-1.0, min(1.0, float(G[h] @ a @ d)))))
            was = self.__dict__.setdefault('had', {}); self.way[s] = was[s] = (1.0 if at > 98 else 0.0) if s not in was else 0.0 if at < 78 else 1.0 if at > 118 else was[s]
        super().turn_hand(s, d, w, L, G)

    def solve(self, ch):
        ch = dict(ch); slip = float(np.atleast_1d(ch.pop('slip', 0.0))[0])
        if 'gripR' in ch and float(np.atleast_1d(ch.get('holdL', 0.0))[0]) > .99:      # where to begin looking for his left hand
            ch['handL>'] = np.asarray(ch['gripR'], float) + unit(np.asarray(ch['shaft'], float)) * float(np.atleast_1d(ch.get('slide', 0.0))[0])
        L, D, G, P = super().solve(ch)
        if slip and 'shaft' in ch:
            w = self.i('weapon'); p = self.parent[w]; k = 1 - float(np.atleast_1d(ch.get('free', 0.0))[0])
            D[w] = D[w] + G[p].T @ unit(np.asarray(ch['shaft'], float)) * slip * k
            G, P = self.fk(L, D)
        return L, D, G, P


class StrawRig(Rig):
    """'stake' (x, y, z): where the foot of the pole is; the hips are put where the pole then has them.
    'bone=' (x, y, z, pitch, yaw, roll, w): puts a bone at a place of its own in character space, by w (0..1), whatever it hangs from."""

    def solve(self, ch):
        ch = dict(ch); mine = {k[:-1]: np.asarray(ch.pop(k), float) for k in [k for k in ch if k[-1] == '=']}
        if 'stake' in ch:
            tip = self.balls['pole']; h = self.rest[self.i('hips')]; at = np.asarray(ch.pop('stake'), float)
            ch['hips@'] = np.asarray(ch.get('hips@', (0, 0, 0)), float) + tip + at + rot(*ch.get('hips', (0, 0, 0))) @ (h - tip) - h
        L, D, G, P = super().solve(ch)
        for i, n in enumerate(self.names):
            v = mine.get(n)
            if v is None or v[6] <= 0: continue
            p = self.parent[i]; w = min(1.0, float(v[6])); ax, an = between_mat(G[i], rot(*v[3:6]))
            L[i] = G[p].T @ axis_angle(ax, an * w) @ G[i]; D[i] = G[p].T @ (P[i] * (1 - w) + v[:3] * w - P[p]) - self.local[i]
            G, P = self.fk(L, D)
        return L, D, G, P
