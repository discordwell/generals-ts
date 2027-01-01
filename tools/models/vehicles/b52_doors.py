# The two long doors of the B-52's bomb bay, a model of their own that moves: closed they lie on its belly, and they swing up at both sides while it drops its bombs.
from vehicles.b52 import *

REPLACES, DAMAGED = 'avbomber_a2u', 'avbomber_a2du'
LIES = V(-21.03, 3.25, 2.29)                                            # the game keeps them so far away from where they hang when they are shut

EDGE = [(0, 5.85, 4.6), (.2, 5.2, 2.3), (.42, 3.7, -.2), (.6, 1.9, -1.7), (.78, -.2, -2.1), (1, -2.6, -2.15)]          # across it, from its hinge at the flank to beyond the middle: (how far, y, z). It hangs lower than the belly, so that one sees a flap as broad as the body when it stands out

def make(hurt=False):
    v = Flown(metal, under=1.); v.cast = {'DOOR01': (-44.28, 9.09, 6.93), 'DOOR02': (-44.28, -9.21, 6.93)}; x = np.linspace(-36.6, -9.9, 5); q = between(EDGE, np.linspace(0, 1, 13)); along_ = np.gradient(q, axis=0); out = unit(np.c_[along_[:, 1], -along_[:, 0]]); out *= np.sign(out[0, 0])
    net = lambda give: np.array([np.c_[np.full(len(q), X), q + out * give] for X in x])
    def skin(c, light=1.):
        c.lay(c.all, BRASS * 1.3 * light); k = cloud(c.P * V(.5, 1, 1), .22, 23, 3); c.lay(.5 * step(.5, .64, k), BRASS * light); c.lay(.45 * step(.48, .34, k), STRAW * light); t = (5.85 - c.b) / 8.45 + .1 * (cloud(np.c_[c.a * .12, c.b * .6, c.a * 0], 1, 9, 2) - .5); c.lay(.6 * np.exp(-((t - .5) / .15) ** 2), UMBER * 1.5 * light); c.lay(.7 * np.exp(-((t - .2) / .1) ** 2) + .55 * np.exp(-((t - .82) / .09) ** 2), STRAW * 1.05 * light); c.rough = c.all * DULL; c.bare = c.all
        gap(c, c.a + 23.2); joint(c, c.b - 2.6, .5, .16); joint(c, np.minimum(c.a + 36.05, -10.35 - c.a), .5, .16)
    within = lambda c: skin(c, 1.05)
    def sheet(P, s): sh = soft(P)[0]; mid = V(0, 0, 4.6); way = np.sign(((sh.at - mid) * V(0, 1, 1) * sh.normal).sum()) * s; sh.normal = sh.normal * way; return Sheet(sh.at, sh.normal, sh.flat, sh.tri, sh.edge)
    for part, M, give in (('DOOR01', np.eye(4), .2), ('DOOR02', FLIP, .42)):          # the right one shuts over the left one
        outer, inner = net(give), net(give - .18); rim = [grid(np.stack([outer[i], inner[i]]), np.broadcast_to(V(s, 0., 0), (2, len(q), 3))) for i, s in ((0, -1), (-1, 1))] + [grid(np.stack([outer[:, -1], inner[:, -1]]), np.broadcast_to(V(0, -1., 0), (2, len(x), 3)))]
        v.on(part, lean=put(LIES * V(1, M[1, 1], 1))); v.add([sheet(outer, 1)], skin, M); v.add([sheet(inner, -1)], within, M, fine=.7); v.add(rim, SHADE, M, fine=.5)
    return v
