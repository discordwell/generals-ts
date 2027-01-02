# The bridge of the works (docs/buildings.md, "Bridges"): plates of steel between two girders, a tall portal before each bank and an arched frame over each span, all of it black with soot.
from functools import partial
from buildings import bridge_steel
from buildings.bridge_steel import *

REPLACES = dict(whole=['cbbridgein'], damaged=['cbbridgein_d', 'cbbridgein_e'])
BLACK, BLACKER, PLATE, HATCH = rgb(64, 72, 78), rgb(46, 52, 57), rgb(112, 114, 112), rgb(176, 150, 60)
bars = partial(bridge_steel.bars, sharp=True)                            # some two hundred of them, each a few points wide from where one plays
ENDS, Y, IN = (-132.8, -63.8, 63.7, 132.6), 33., 27.

def make(state):
    b = Bridge(lambda c: steel(c), ENDS, state); steel, dark = iron(BLACK, rust=.35), iron(BLACKER, rust=.45); b.hurt and b.wound(0, Y, 'net')
    def way(c):
        """Plates with a worn track for each wheel, and a strip with yellow hatching between both lanes"""
        side = np.abs(c.y); P = b.loop(c); c.lay(c.all, PLATE, .7); n, u = b.turn(c.x, b.even(10.6)); g = np.minimum(u, 1 - u) * 10.6; c.col = c.col * (.94 + .1 * chance(n, c.y > 0, seed=3))[:, None] * (1 + .34 * (cloud(P, .05, 4, 3) - .5))[:, None] * (1 - .34 * np.exp(-(g / .22) ** 2))[:, None]; rivet = np.hypot(np.minimum(g, 9) - 1., (c.y % 2.6) - 1.3); c.col = c.col * (1 - .3 * np.exp(-(rivet / .24) ** 2))[:, None]; worn(b, c, [m * q for m in (-1, 1) for q in (9.5, 19.5)], 4.5, .16, .15); rutted(b, c, .7)
        h = band(-3.4, 3.4, c.y, .15); k, v = b.turn(c.x + np.abs(c.y) * .9, b.even(7.1)); c.lay(.8 * h * step(.05, .1, v) * step(.5, .45, v) * (.5 + .5 * step(.3, .62, cloud(P, .4, 7, 2))), HATCH); c.lay(.5 * np.exp(-((side - 3.9) / .3) ** 2), BLACKER); c.col = c.col * (1 - .45 * np.exp(-np.maximum(IN - side, 0) / 2.))[:, None]; b.hit(c, True, PALE)
    for name, x0, x1 in b.pieces_():
        b.on(name); first, last = name == LEFT_, name == RIGHT; b.add([panel(put((0, 0, .1)), [(x0, -IN), (x1, -IN), (x1, IN), (x0, IN)])], way, fine=1.)
        for m in (-1, 1):
            o = [(IN, .1), (IN, 2.6), (IN + .4, 3.2), (Y - .3, 3.2), (Y, 2.7), (Y, -4.6)]; P = np.array([[(x, m * y, z) for x in (x0, x1)] for y, z in o]); rows, no = [], []
            for i in range(len(o) - 1): d = P[i + 1, 0] - P[i, 0]; q = unit(np.cross(V(1, 0, 0), d)); q = q if q @ V(0, -m if i < 2 else m, .9 if i < 4 else 0) > 0 else -q; rows += [P[i], P[i + 1]]; no += [np.broadcast_to(q, (2, 3))] * 2
            b.add([grid(np.array(rows), np.array(no), ((1, 3, 5, 7), ()))], steel, fine=.8)
            if name == SPAN:                                             # the arched frame, and the bars in it
                arch = lambda x: 3.5 + 34. * (1 - abs(x / 79.) ** 2.2); xs = np.linspace(-79, 79, 9); y = m * 30.4; bars(b, [((p, y, arch(p)), (q, y, arch(q))) for p, q in zip(xs, xs[1:])], 2.6, steel, fine=.9); bars(b, [((x, y, 3), (x, y, arch(x))) for x in xs[1:-1]], 1.7, steel); bars(b, [((p, y, 3.), (q, y, arch(q))) if i < 4 else ((p, y, arch(p)), (q, y, 3.)) for i, (p, q) in enumerate(zip(xs, xs[1:])) if 0 < i < 7], 1.3, steel); b.cast += [solid([np.array([(p, h, arch(p) - 1), (q, h, arch(q) - 1), (q, h, arch(q) + 1), (p, h, arch(p) + 1)]) for h in (y - .9, y + .9)], 0) for p, q in zip(xs, xs[1:])]; b.casts_of += [SPAN] * 8
            else:                                                        # two legs of the portal
                c_ = -90. if first else 90.; legs = [(c_ - 7., m * 29.5), (c_ + 7., m * 29.5), (c_ + 7., m * 35.5), (c_ - 7., m * 35.5)]; z = np.linspace(-51, 56, 7); bars(b, [((*q, -51), (*q, 57)) for q in legs], 1.9, steel); bars(b, [((*legs[i], z[k + (k + i) % 2]), (*legs[(i + 1) % 4], z[k + 1 - (k + i) % 2])) for k in range(6) for i in range(4)], 1.2, dark, fine=.4); b.cast_(name, [(c_ - 6.5, m * 30), (c_ + 6.5, m * 30), (c_ + 6.5, m * 35), (c_ - 6.5, m * 35)][::m], (-51, 56)); b.box((c_ - 9, c_ + 9), tuple(sorted((m * 27.6, m * 37.4))), (-52, -47), STONE, w=0, fine=.3)
        if name == SPAN:
            bars(b, [((x, -30.4, arch(x)), (x, 30.4, arch(x))) for x in xs[1:-1]], 2., steel); bars(b, [((p, s * 30.4, arch(p)), (q, -s * 30.4, arch(q))) for i, (p, q) in enumerate(zip(xs[1:-1], xs[2:-1])) for s in (1, -1)], 1.1, dark, fine=.5); w, d, n = 13., 26., 4; zs = np.linspace(-4.5, -69, n + 1); C = [(-w, -d), (w, -d), (w, d), (-w, d)]; bars(b, [((*q, -4.5), (*q, -69)) for q in C], 3., dark, fine=.3); bars(b, [((*C[k], zs[i + 1]), (*C[(k + 1) % 4], zs[i + 1])) for i in range(n) for k in range(4)], 1.7, dark, fine=.25); bars(b, [((*C[k], zs[i]), (*C[(k + 1) % 4], zs[i + 1])) for i in range(n) for k in range(4)], 1.4, dark, fine=.25); [b.cast_(SPAN, [(x - 1.4, y - 1.4), (x + 1.4, y - 1.4), (x + 1.4, y + 1.4), (x - 1.4, y + 1.4)], (-69, -4)) for x, y in C]
        else: bars(b, [((c_ + d, -32.5, z), (c_ + d, 32.5, z)) for d in (-7, 7) for z in (45., 56.)], 2., steel, fine=.8); q = np.linspace(-29.5, 29.5, 7); bars(b, [((c_ + d, q[i], 45. + 11 * (i % 2)), (c_ + d, q[i + 1], 56. - 11 * (i % 2))) for d in (-7, 7) for i in range(6)], 1.2, dark); bars(b, [((c_ - 7, y, 56.), (c_ + 7, y, 56.)) for y in q], 1.3, dark); b.cast_(name, [(c_ - 7.6, -31), (c_ + 7.6, -31), (c_ + 7.6, 31), (c_ - 7.6, 31)], (54.5, 56.5))
        b.cast_(name, [(x0, -Y + .5), (x1, -Y + .5), (x1, Y - .5), (x0, Y - .5)], (-4., -.5))
    return b.done()
STONE = rgb(112, 110, 102)
