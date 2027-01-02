# The long bridge of timber (docs/buildings.md, "Bridges"): broad planks across, a rail on close uprights, tall trestles in the water.
from buildings.bridge_parts import *

REPLACES = dict(whole=['cbbridgwds'], damaged=['cbbridgwds_d', 'cbbridgwds_e'])
PLANK, BEAM, DARK_, TOP = rgb(112, 96, 72), rgb(70, 59, 45), rgb(52, 45, 35), rgb(98, 84, 63)

class Timber:
    def __init__(s, ends=(-188.9, -60.4, 60.2, 188.6), y=(-44., 44.5), deep=-135., high=9.3): s.ends, s.y, s.deep, s.high = ends, y, deep, high; s.mid = sum(y) / 2; s.half = (y[1] - y[0]) / 2
    def way(s, b, c):
        """Heavy rough planks, none as wide, as dark and as worn as the next, most of them in one piece from side to side, and between them black gaps that are wider in one place than in another"""
        wide = b.even(7.5); n, u = b.turn(c.x, wide); O = n * 0; cut = .36 + .30 * chance(n, O, seed=21); two = chance(n, O, seed=22) > .30; left = ~two | (u < cut); who = 2 * n + ~left; gap = np.where(two, np.minimum(np.minimum(u, 1 - u), np.abs(u - cut)), np.minimum(u, 1 - u)) * wide; P = b.loop(c); side = np.abs(c.y - s.mid); row = (c.y > s.mid + s.half * (chance(who, O, seed=23) - .5)) & (chance(who, O, seed=24) > .55); tone, old = chance(who, row, seed=25), chance(who, row, seed=26)
        c.lay(c.all, PLANK, .95); c.col = c.col * (.50 + .78 * tone)[:, None]; c.lay(.30 * step(.55, .9, old), rgb(122, 112, 92)); c.lay(.34 * step(.36, .08, old), rgb(74, 52, 34)); q = P * V(1, .07, 1) + np.c_[O, O, 9. * who]; grain, broad = cloud(q, 1.3, 27, 3), cloud(P * V(1, .22, 1), .32, 28, 3); c.col = c.col * (1 + 1.05 * (grain - .5) + .85 * (broad - .5))[:, None]; c.lay(.45 * step(.60, .74, broad), rgb(150, 132, 100)); c.lay(.55 * step(.42, .30, broad), DARK_ * .6)
        worn(b, c, [s.mid + q for q in (-27, -13, 13, 27)], 5., .07, .1); rutted(b, c, .4); drift(b, c, (s.mid - s.half + 2, s.mid + s.half - 2), 2.6, rgb(52, 44, 32), .7, 9); c.col = c.col * (1 - .40 * np.exp(-(gap / .95) ** 2))[:, None]; end = np.where(chance(who, O, seed=24) > .55, np.abs(c.y - s.mid - s.half * (chance(who, O, seed=23) - .5)), 9.)
        open_ = (.16 + .52 * chance(who, O, seed=29) ** 1.6) * (.5 + 1.0 * cloud(P * V(1, .3, 1), .22, 30, 2)); c.lay(.96 * step(open_ + .24, open_ * .7, gap), rgb(15, 12, 9)); c.lay(.8 * step(.4, .1, end), rgb(20, 16, 12)); c.lies -= .7 * step(.9, .3, gap); nail = np.exp(-(np.hypot(np.minimum(gap, 9) - 1.2, np.minimum(np.abs(side - s.half + 3.6), 9)) / .30) ** 2); c.lay(.7 * nail, DARK_ * .5); s.bare(c, cloud(P, .16, 31, 3) + .30 * np.exp(-np.maximum(s.half - 2.2 - side, 0) / 2.6) - .14); b.hit(c, True, TOP)
    def bare(s, c, n):
        """Where snow lies, since this bridge stands in winter: in a few drifts, above all along both kerbs, and the wood between them is dark and bare. Under snow that the drawing lays on all of it one sees every board as a stripe"""
        c.lies = 1.2 * step(.60, .68, n) - 1.2
    def wood(s, b, base, along_='x', wide=2.2, dark=.2):
        def paint(c): c.lay(c.all, base, .92); q = (c.L if along_ == 'own' else c.P) * {'x': V(.08, 1, 1), 'y': V(1, .08, 1), 'z': V(1, 1, .08), 'own': V(.08, 1, 1)}[along_]; c.col = c.col * (1 + .42 * (cloud(q, .9, 5, 3) - .5))[:, None]; c.col = c.col * (1 + .2 * (cloud(c.P, .12, 6, 2) - .5))[:, None]; c.lay(.55 * step(s.deep * .62, s.deep * .78, c.z), base * V(.45, .52, .42)); s.bare(c, cloud(c.P, .22, 32, 3))
        return paint
    def make(s, state='whole'):
        b = Bridge(lambda c: s.wood(b, BEAM)(c), s.ends, state, size=.6); beam = lambda ends, wide, high, paint, which='ltr', **k: (lambda M, l: b.add(lath(l, sides(wide, high, which)), paint, M, **k))(*laid(ends))
        e, mid, half = s.ends, s.mid, s.half; gap = b.long / 20; b.hurt and b.wound(mid, half)
        for name, x0, x1 in b.pieces_():
            b.on(name); first, last = name == LEFT_, name == RIGHT; lo, hi = x0 + (5.6 if first else 0), x1 - (5.6 if last else 0); inn = half - 2.2
            b.add([panel(put((0, 0, .12)), [(lo, mid - inn), (hi, mid - inn), (hi, mid + inn), (lo, mid + inn)])], lambda c: s.way(b, c), fine=1.)
            if first or last: x = lo if first else hi; beam([(x, mid - inn, -1.7), (x, mid + inn, -1.7)], 2.4, 3.5, s.wood(b, BEAM, 'y'), fine=.5)
            for m in (-1, 1):
                y = mid + m * half; c0, c1 = sorted((y, y - m * 2.3)); k = 3. * m
                # the beam along the edge, the uprights and the rail on them; at the bank the rail turns outwards
                beam([(x0 + (5 if first else 0), y - m * 1.15, 1.1), (x1 - (5 if last else 0), y - m * 1.15, 1.1)], 2.3, 2.2, s.wood(b, BEAM * 1.1), fine=.8)
                line = ([(x0 + .6, y + k, 8.6), (x0 + 7.5, y - m * 1.15, 8.6)] if first else [(x0, y - m * 1.15, 8.6)]) + ([(x1 - 7.5, y - m * 1.15, 8.6), (x1 - .6, y + k, 8.6)] if last else [(x1, y - m * 1.15, 8.6)])
                for p, q in zip(line, line[1:]): beam([p, q], 2.9, 1.5, s.wood(b, TOP), fine=.95); beam([V(*p) - (0, 0, 3.4), V(*q) - (0, 0, 3.4)], .9, 1.3, s.wood(b, BEAM * 1.1), fine=.6)
                xs = [x for x in e[1] + (np.arange(-24, 48) + .5) * gap if x0 + 8. * first + .5 < x < x1 - 8. * last - .5]; b.share(lath(6.2, sides(1.5, 1.5, 'bltr')), s.wood(b, BEAM * 1.15, 'z'), [put((x, y - m * 1.15, 1.8), UP) for x in xs], fine=.7); ends_ = [x0 + .9] if first else [x1 - .9] if last else []
                [b.box((x - 1.3, x + 1.3), tuple(sorted((y + k - 1.3, y + k + 1.3))), (-6, 10.3), s.wood(b, BEAM, 'z'), fine=.7) for x in ends_]
                # the long beam below each side: its outer face, since nobody looks under the way
                beam([(lo, y - m * 1.6, -3.2), (hi, y - m * 1.6, -3.2)], 2.6, 4.6, s.wood(b, DARK_), 'l' if m > 0 else 'r', fine=.45)
                b.cast_(name, [(lo, y - m * .3), (hi, y - m * .3), (hi, y - m * 2.), (lo, y - m * 2.)][::int(-m)], (-1, 2.)); b.cast_(name, [(lo, y - m * .3), (hi, y - m * .3), (hi, y - m * 2.), (lo, y - m * 2.)][::int(-m)], (7.8, 9.))
            # trestles: a beam across on four legs that stand apart below, tied by planks
            for x in [x for x in e[1] + (np.arange(-6, 12) + .5) * b.long / 3 if x0 + 12 * first < x < x1 - 12 * last]:
                b.add(solid([[(x + u * 2, h, -7.4 + v * 2) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for h in (mid - half - 2.5, mid + half + 2.5)], 0), s.wood(b, BEAM, 'y'), fine=.5); legs = [(mid + m * half * a, mid + m * half * c_) for m in (-1, 1) for a, c_ in ((.93, 1.2), (.34, .42))]; at = lambda q, z: V(x, q[0] + (q[1] - q[0]) * (-9 - z) / (-9 - s.deep), z)
                for q in legs: M, l = laid([at(q, s.deep), at(q, -8.)]); b.add(log(l, (2.3, 2.)), s.wood(b, DARK_ * 1.1, 'z'), M, fine=.3)
                outer = legs[0], legs[2]
                for z0, z1 in ((-14, -46), (-50, -84)): [beam([at(p, z0) + (d, 0, 0), at(q, z1) + (d, 0, 0)], 1., 2.6, s.wood(b, BEAM, 'own'), fine=.35) for p, q, d in ((*outer, 2.3), (*outer[::-1], -2.3))]
                b.cast_(name, [(x - 1.8, mid - half * .95), (x + 1.8, mid - half * .95), (x + 1.8, mid + half * .95), (x - 1.8, mid + half * .95)], (-9, -5)); [b.casts([(x + 1.7 * math.cos(t), mid + m * half * 1.06 + 1.7 * math.sin(t)) for t in np.arange(3) * np.pi * 2 / 3], (s.deep, -8)) or b.casts_of.append(name) for m in (-1, 1)]
            b.cast_(name, [(lo, mid - half + .4), (hi, mid - half + .4), (hi, mid + half - .4), (lo, mid + half - .4)], (-5., -.4))
        return b.done()

def make(state): return Timber().make(state)
