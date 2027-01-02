# The bridges of concrete that carry a motorway (docs/buildings.md, "Bridges"): a box girder on broad piers, asphalt between pavements, walls with a rail of steel. Long, short, broad and narrow ones are this with other numbers.
from buildings.bridge_parts import *

ASPHALT, PALE, WALL_, RAIL = rgb(100, 103, 103), rgb(136, 140, 145), rgb(130, 135, 141), rgb(132, 140, 148)
YELLOW, WHITE = rgb(206, 172, 84), rgb(206, 206, 198)

class Flyover:
    """ends: its four joints; y: its outer sides; piers: where they stand along X, and how broad they are; under: how far inwards the girder begins; deep: where the piers end; lanes: how many on each side; tone: how bright its asphalt is; lines_: (how far from the middle, colour, how strong, half its width, and True for dashes) of each line along it, for who has others than two yellow ones in the middle and white dashes; soot: how black the strip of oil in the middle is, and how far soot reaches from both walls; airy: how wide the body of its shadow is, as a part of it: a high bridge that stands on land, where a shadow of its full width weighs more than the bridge"""
    def __init__(s, ends=(-181.5, -58.7, 60.7, 183.7), y=(-76.6, 75.1), piers=(-118., 1., 121.), broad=14., under=17., deep=-87., pave=11., lanes=2, high=5.8, low=(-19.5, -25., -32.), tone=1., lines_=None, airy=None, soot=None):
        s.ends, s.y, s.piers, s.broad, s.under, s.deep, s.pave, s.lanes, s.high, s.low, s.tone, s.lines_, s.airy, s.soot = ends, y, piers, broad, under, deep, pave, lanes, high, low, tone, lines_, airy, soot; s.mid = sum(y) / 2; s.half = (y[1] - y[0]) / 2; s.inner = s.half - 3.3; s.kerb = s.inner - pave
    walks = .89                                                          # how bright a pavement as broad as a lane is
    pale = 1.3                                                           # how bright the piers are, which stand in the shade of the way: more for who stands deep in it
    def lines(s): return [s.kerb * i / s.lanes for i in range(1, s.lanes)]
    def road(s, b, c):
        side = np.abs(c.y - s.mid); P = b.loop(c); c.lay(c.all, ASPHALT, .92); c.col = c.col * (1 + .34 * (cloud(P, .024, 4, 2) - .5) + .10 * (cloud(P * V(1, .25, 1), .35, 5, 3) - .5))[:, None]; each = s.kerb / s.lanes; mids = [each * (i + .5) + d for i in range(s.lanes) for d in (-min(7., each * .24), min(7., each * .24))]
        worn(b, c, [s.mid + m * q for q in mids for m in (1, -1)], 5., .10, .1); rutted(b, c, .7)
        # places that were mended, each its own tone
        cell = np.floor(c.y / 13.); n, u = b.turn(c.x, b.even(20.)); who = chance(n, cell, seed=33); c.col = c.col * np.where(who > .88, .96, np.where(who < .1, 1.03, 1.))[:, None]
        line = lambda at, wide=.55: np.exp(-(np.maximum(np.abs(side - at) - wide, 0) / .16) ** 2); fade = .55 + .45 * step(.3, .62, cloud(P, .4, 7, 2)); n, u = b.turn(c.x, b.even(24.)); dash = step(.05, .07, u) * step(.47, .45, u); c.edge[:] = 9.
        if s.lines_ is not None:                                         # the lines of the map's road, as old as there, and large soft fields of oil and dust that run with the way
            c.col = c.col * (1 + .42 * (cloud(P * V(.5, 1, .5), .05, 34, 3) - .5) + .34 * (cloud(P * V(.16, 1, .16), .42, 35, 3) - .5))[:, None]; [c.lay(k * fade * line(at, wide) * (dash if more else 1.), colour) for at, colour, k, wide, *more in s.lines_]
        else: c.lay(.85 * fade * line(1.2), YELLOW); c.lay(.72 * fade * line(s.kerb - 2.2), YELLOW); [c.lay(.78 * fade * dash * line(q), WHITE) for q in s.lines()]
        if s.soot:                                                       # a black strip where oil dripped for years, thicker here than there, and soot that the walls have kept, its edge in tongues along the way
            oil, reach = s.soot; n = .55 * cloud(P * V(.12, 1, .12), .5, 37, 3) + .45 * cloud(P * V(.5, 1, .5), .11, 38, 2); c.lay(oil * step(3.2, 1.6, side + 2.2 * (n - .5)) * (.45 + .8 * step(.42, .62, n)), rgb(44, 46, 54)); wall = (s.kerb - side) / reach + 1.9 * (cloud(P * V(.22, 1, .22), .30, 39, 3) - .5); c.lay(.80 * step(1.05, .35, wall), rgb(40, 38, 36)); c.lies -= .5 * step(1., .4, wall)
        there = step(14, 24, np.minimum(c.x - b.ends[0], b.ends[-1] - c.x)); c.col = c.col * s.tone * (1 - .5 * there * np.exp(-np.maximum(s.kerb - side, 0) / 1.5) * (side < s.kerb + .3))[:, None]; far = np.minimum(c.x - b.ends[0], b.ends[-1] - c.x) + 9 * (cloud(c.P * V(.7, 1, 1), .22, 36, 3) - .5); k = step(7, 1, far); c.col = c.col * (1 - .05 * k)[:, None]; c.lies += .45 * k        # dust where the road comes
        for x in s.joints(b): s.seam(c, x)
        b.hit(c, True, PALE)
    def joints(s, b): return b.ends[1:3]
    def seam(s, c, x):
        """A joint of steel across the way"""
        d = np.abs(c.x - x); n = step(.42, .62, cloud(np.c_[c.y, 0 * c.y, 0 * c.y], .16, 40, 2)); c.col = c.col * (1 - .11 * n * np.exp(-(d / .22) ** 2))[:, None]
    def broad_walk(s, b, c):
        """A pale kerb as broad as a lane, which gets darker towards the outside, and behind it a gutter full of dirt"""
        side = np.abs(c.y - s.mid) - s.kerb; c.edge[:] = 9.; P = b.loop(c); w = s.pave - 9.5; who, u = b.turn(c.x, b.even(20.)); cut = .36 + .28 * chance(who, c.y > s.mid, seed=5); g = np.minimum(np.minimum(u, 1 - u), np.abs(u - cut)) * 20; n = 2 * who + (u > cut); c.lay(c.all, PALE, .9); c.col = c.col * (.91 + .18 * chance(n, c.y > s.mid, seed=6))[:, None] * (1.16 - .42 * step(.1, 1., side / w))[:, None]
        c.col = c.col * (1 - .30 * np.exp(-(g / .24) ** 2) * (side < w) * step(.36, .58, cloud(P * V(1, .25, 1), .16, 28, 2)))[:, None]; c.lay(.22 * step(.50, .72, cloud(P * V(1, .6, 1), .12, 29, 3)), ASPHALT); c.lay(.30 * step(.5, .8, cloud(b.around(c.x, c.y * .12), .7, 26, 2)) * step(0, w, side), PALE * .5); c.col = c.col * (1 + .24 * (cloud(P, .09, 24, 3) - .5) + .12 * (cloud(P, .6, 25, 2) - .5))[:, None]; stone = np.exp(-(np.maximum(np.abs(side - 1.3) - .9, 0) / .2) ** 2); c.lay(.7 * stone, PALE * 1.3); c.col = c.col * (1 - .34 * np.exp(-((side - 2.6) / .25) ** 2))[:, None]
        rim_ = np.exp(-(np.maximum(np.abs(side - w - 1.6) - .8, 0) / .2) ** 2); deep_ = step(w + 2.4, w + 3.2, side); c.lay(.6 * np.exp(-((side - w - .2) / .5) ** 2), ASPHALT * .5); c.lay(.8 * rim_, PALE * 1.12); c.lay(.92 * deep_, mix(np.broadcast_to(ASPHALT * .55, c.col.shape), np.broadcast_to(rgb(104, 92, 68), c.col.shape), step(.45, .7, cloud(P, .3, 27, 3)))); c.lies += .2 * deep_ - .3; c.col = c.col * s.walks
        for x in s.joints(b): s.seam(c, x)
        b.hit(c, True, PALE)
    def walk(s, b, c):
        if s.pave > 20: return s.broad_walk(b, c)
        side = np.abs(c.y - s.mid); P = b.loop(c); flags(b, c, PALE * 1.12, 12., 11.5, c.x, side - s.kerb - 1.2, dark=.26, seed=6, spread=.08); stone = side < s.kerb + 1.2; n, u = b.turn(c.x, b.even(8.)); g = np.minimum(u, 1 - u) * 8.; c.col = np.where(stone[:, None], PALE * 1.24 * (1 - .28 * np.exp(-(g / .2) ** 2) - .2 * np.exp(-((side - s.kerb - 1.2) / .22) ** 2))[:, None], c.col); c.col = c.col * (1 + .14 * (cloud(P, .09, 24, 2) - .5))[:, None]; c.col = c.col * (1.03 - .30 * step(.35, 1., (side - s.kerb) / s.pave))[:, None]; drift(b, c, (s.mid - s.inner, s.mid + s.inner), 1.8, ASPHALT * .7, .6, 17)
        for x in s.joints(b): s.seam(c, x)
        b.hit(c, True, PALE)
    def cast_concrete(s, b, c, base=WALL_, gap=12.):
        """Smooth, with the joints of its forms and the grey of rain that has run down it"""
        along_ = np.where(np.abs(c.N[:, 0]) > .6, c.y, c.x); c.lay(c.all, base, .86); P = b.loop(c); c.col = c.col * (1 + .14 * (cloud(P, .08, 25, 2) - .5))[:, None]; n, u = b.turn(along_, b.even(gap)); g = np.minimum(u, 1 - u) * gap; c.col = c.col * (1 - .22 * np.exp(-(g / .2) ** 2))[:, None] * (.96 + .07 * chance(n, n * 0, seed=3))[:, None]; run = cloud(b.around(along_, c.z * .05), .5, 26, 2); c.lay(.3 * step(.5, .8, run) * step(-40, -3, c.z) * (np.abs(c.N[:, 2]) < .5), base * .62); c.lay(.5 * step(s.deep * .68, s.deep * .8, c.z), base * V(.45, .5, .46)); b.hit(c, False)
    def make(s, state='whole'):
        b = Bridge(lambda c: s.cast_concrete(b, c), s.ends, state, size=.6); K, e, mid = s.kerb, s.ends, s.mid; b.hurt and b.wound(mid, s.half, 'net'); b.mesh = 21., 1.1
        for (name, x0, x1), pier in zip(b.pieces_(), s.piers):
            b.on(name); first, last = name == LEFT_, name == RIGHT; lo, hi = x0 + (10. if first else 0), x1 - (10. if last else 0)
            # the way; its pavements begin round, some steps behind the bank
            if first or last: b.approach(name, *((x1, x0) if first else (x0, x1)), (mid - s.inner, mid + s.inner), .08, lambda c: s.road(b, c))
            else: b.add([panel(put((0, 0, .08)), [(x0, mid - K - .1), (x1, mid - K - .1), (x1, mid + K + .1), (x0, mid + K + .1)])], lambda c: s.road(b, c), fine=1.)
            for m in (-1, 1):
                turn_ = [(min(s.pave, 13.) * (1 - math.cos(a)), K + s.pave * (1 - math.sin(a))) for a in np.linspace(0, np.pi / 2, 6)]; q = ([(lo + x, y) for x, y in turn_] if first else [(lo, s.inner), (lo, K)]) + ([(hi - x, y) for x, y in turn_[::-1]] if last else [(hi, K), (hi, s.inner)]); q = [(x, mid + m * y) for x, y in q]; q = q if turning(flatly(q)) > 0 else q[::-1]
                b.add([panel(put((0, 0, .36)), q), rim(put((0, 0, .36)), q, .34)], lambda c: s.walk(b, c), fine=1.)
                y, out = mid + m * s.half, V(0, m, 0); prof = [(3.3, .2), (2.9, .9), (2., 3.5), (.5, 3.5), (.15, 3.1), (.15, -1.1), (0., -1.5), (0., -5.2), (.4, -5.7)]; a, z = (x0, x1); P = np.array([[(x, y - m * i, h) for x in (a, z)] for i, h in prof]); rows, no = [], []
                for i in range(len(prof) - 1): d = P[i + 1, 0] - P[i, 0]; n = unit(np.cross(V(1, 0, 0), d)); n = n if (n @ V(0, -m if i < 2 else m, 1 if i < 4 else 0) > 0) else -n; rows += [P[i], P[i + 1]]; no += [np.broadcast_to(n, (2, 3))] * 2
                b.add([grid(np.array(rows), np.array(no), (tuple(range(1, 2 * len(prof) - 3, 2)), ()))], lambda c: s.barrier(b, c), fine=.85)
                if first or last: end = np.array([(x0 if first else x1, y - m * i, h) for i, h in prof]); b.add([face(end[::1 if (m > 0) == first else -1], V(-1 if first else 1, 0, 0))], lambda c: s.barrier(b, c), fine=.5)
                # the rail on its posts
                gap = b.long / round(b.long / 15.); xs = [x for x in e[1] + (np.arange(-12, 24) + .5) * gap if x0 + 1 < x < x1 - 1]; b.share([*solid([np.c_[np.full(4, 0) + np.array([-.35, .35, .35, -.35]), np.array([-.35, -.35, .35, .35]), np.full(4, h)] for h in (3.3, s.high - .5)], .1)], RAIL * .9, [put((x, y - m * 1.2, 0)) for x in xs], fine=.7); r = .55; ring = [(.0, r), (r, .2), (r, -.3), (-r, -.3), (-r, .2)]; b.bar((x0 + (2. if first else 0), y - m * 1.2, s.high - .55), (x1 - (2. if last else 0), y - m * 1.2, s.high - .55), [(q_, h) for q_, h in ring], lambda c: s.steel(b, c), w=.12, fine=.9)
                # below it: the shelf that stands out, and the side of the girder
                g = y - m * s.under; b.add([grid(np.array([[(x0, y - m * .4, -5.7), (x1, y - m * .4, -5.7)], [(x0, g, -8.2), (x1, g, -8.2)]]), np.broadcast_to(unit(V(0, 0, -1)), (2, 2, 3)))], None, fine=.2); line = s.belly(x0, x1, pier); loop = [(x0, -7.9), *line, (x1, -7.9)]; M = put((0, g, 0), np.stack([V(1, 0, 0), V(0, 0, 1), V(0, -1, 0)], 1)); b.add([panel(M, loop, back=m > 0)], None, fine=.5)
                w = s.broad * .55; b.add(solid([[(pier - w, g - m * .5, -6), (pier + w, g - m * .5, -6), (pier + w, g + m * s.under * .5, -6), (pier - w, g + m * s.under * .5, -6)], [(pier - w * .85, g - m * .5, -30), (pier + w * .85, g - m * .5, -30), (pier + w * .85, g + m * s.under * .48, -24), (pier - w * .85, g + m * s.under * .48, -24)], [(pier - w * .7, g - m * .5, -46), (pier + w * .7, g - m * .5, -46), (pier + w * .7, g + m * .1, -46), (pier - w * .7, g + m * .1, -46)]], .3), lambda c: s.stained(b, c), fine=.5)
                if not (s.airy and (first or last)): b.cast_(name, [(x0, y - m * .5), (x1, y - m * .5), (x1, y - m * 2.), (x0, y - m * 2.)][::int(-m)], (-1, s.high - 2.6))
            # the underside, and the pier with its broader foot
            g0, g1 = mid - s.half + s.under, mid + s.half - s.under; line = np.array(s.belly(x0, x1, pier)); P = np.stack([np.c_[line[:, 0], np.full(len(line), h), line[:, 1]] for h in (g0, g1)]); b.add([grid(P, np.broadcast_to(V(0, 0, -1.), P.shape))], None, fine=.15)
            plan = lambda w, far: [(pier - w, g0 - far + 3), (pier - w + 3, g0 - far), (pier + w - 3, g0 - far), (pier + w, g0 - far + 3), (pier + w, g1 + far - 3), (pier + w - 3, g1 + far), (pier - w + 3, g1 + far), (pier - w, g1 + far - 3)]; b.stack(plan(s.broad * .98, .2), [(s.deep * .6, 0), (s.low[2] + 1, 0)], lambda c: s.stained(b, c), fine=.5); b.stack(plan(s.broad * 1.15, 2.2), [(s.deep, 0), (s.deep * .62, 0), (s.deep * .6, .6)], lambda c: s.stained(b, c), fine=.5)
            if s.airy and (first or last): near, out = (.15, s.airy) if first else (s.airy, .15); b.cast_(name, [(x0, mid - s.half * near), (x1, mid - s.half * out), (x1, mid + s.half * out), (x0, mid + s.half * near)], (-5., -.5))
            else: f = (s.airy or 1.) * s.half - .6; b.cast_(name, [(x0, mid - f), (x1, mid - f), (x1, mid + f), (x0, mid + f)], (-5., -.5)); f = min(f, g1 - mid - .5); b.cast_side(name, [(x0, -5), *[(x, z + .5) for x, z in line], (x1, -5)], (mid - f, mid + f))
            b.cast_(name, plan(s.broad * .9, -.5), (s.deep, s.low[2] + 2))
        return b.done()
    def stained(s, b, c):
        """A pier: old concrete, poured in fields, each of another tone, grey, green and brown, rust and rain down its sides; the faces towards the light are paler, since under the way all of it is in the shade and nothing else would part them"""
        along_ = np.where(np.abs(c.N[:, 0]) > .6, c.y, c.x); W, H = 11., 15.; u, v = along_ / W + .4, c.z / H + .3; who, lift = np.floor(u), np.floor(v); one = lambda seed: chance(who + 31 * (np.abs(c.N[:, 0]) > .6), lift, seed=seed); c.lay(c.all, rgb(140, 146, 130), .92); c.col = c.col * (.66 + .62 * one(41))[:, None]; c.lay(.60 * (one(42) > .62), rgb(92, 112, 104)); c.lay(.50 * (one(43) > .72), rgb(150, 116, 86)); g = np.minimum(np.abs(u - np.round(u)) * W, np.abs(v - np.round(v)) * H)
        c.col = c.col * (1 - .30 * np.exp(-(g / .28) ** 2))[:, None] * (1 + .44 * (cloud(c.P, .10, 44, 3) - .5) + .20 * (cloud(c.P, .8, 45, 2) - .5))[:, None]; run = cloud(c.P * V(1, 1, .08), .55, 46, 3); c.lay(.42 * step(.50, .74, run), rgb(70, 76, 66)); c.lay(.5 * step(.60, .44, run) * step(.45, .6, cloud(c.P, .13, 47, 2)), rgb(184, 186, 164)); c.lay(.45 * step(s.deep * .68, s.deep * .84, c.z), rgb(84, 88, 70))
        c.col = np.clip(c.col * s.pale * (np.where(np.abs(c.N[:, 0]) > .6, 1.14, .92) * np.where(c.N[:, 2] > .5, .58, 1.))[:, None], 0, .82); b.hit(c, False)
    def belly(s, x0, x1, pier):
        """The lower edge of the girder: deepest at the pier"""
        a, c_, d = s.low; w = s.broad; return [(x0, a), (pier - w * 1.65, c_), (pier - w, d), (pier + w, d), (pier + w * 1.65, c_), (x1, a)]
    def barrier(s, b, c): s.cast_concrete(b, c, PALE * .96, 15.); c.lay(.3 * step(1.6, .3, c.z) * step(-.2, .1, c.z), ASPHALT * .7)
    def steel(s, b, c): c.lay(c.all, RAIL, .5); c.col = c.col * (1 + .2 * (cloud(b.loop(c), .3, 27, 2) - .5))[:, None]
