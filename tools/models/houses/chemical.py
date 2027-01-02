# The chemical works: three tall silos with round heads and gratings round and between them, and two blocks of dark brick with green doors, one on each side.
from houses.works_parts import *

BRICK, PLUM, TEAL, PALE, TAN, EARTHY = rgb(132, 82, 62), rgb(164, 150, 148), rgb(92, 138, 126), rgb(132, 130, 130), rgb(146, 112, 74), rgb(96, 88, 76)
NORTH, SOUTH, SILOS, HEAD = (-37.5, 10.5, 14.5, 78.5), (-33.5, 1.5, -59.5, -25.5), [(-1, -4, 180), (27, 25, 0), (27, -32.5, 270)], 70.2
BURNS = {'whole': [], 'damaged': [(-14, -58, 30, 13), (-20, 30, 38, 14), (-10, 62, 38, 11), (30, 18, 52, 12), (14, -36, 24, 11), (-36, 40, 20, 12), (20, 0, 0, 12), (-20, -42, 38, 10)],
         'ruin': [(-16, -52, 26, 20), (-14, -36, 16, 18), (-12, 30, 20, 22), (-14, 62, 26, 20), (30, -20, 10, 16), (24, 26, 8, 17), (12, -8, 0, 18), (-37, 50, 16, 14), (4, 60, 20, 14)], 'rubble': [(-14, -44, 4, 20), (-14, 30, 4, 22), (-16, 62, 4, 20), (26, 24, 4, 17), (22, -28, 3, 17), (8, -6, 0, 16)]}

def silo_paint(high=66., seed=3):
    """Its head is bright bare steel that the sun finds, with rust that eats into it from seams and rim in torn sharp edges. Below it a dark band where the paint has burnt off, then violet grey with pale rings"""
    def paint(c):
        plates(PLUM * .86, 9.5, high - 8, .3, seed, rgb(128, 92, 66))(c); way = np.c_[c.b, c.c] / np.maximum(np.hypot(c.b, c.c), .5)[:, None]; at = lambda f, g, k: cloud(np.c_[c.s * f, c.b * g, c.c * g], 1., seed + k, 4); n, m, fine = at(.17, .12, 4), at(.05, .09, 8), at(.62, .5, 12); edge = 48.5 + 9 * (m - .5) + 5 * (n - .5); steel_ = step(edge - .5, edge + .5, c.s)
        dark_ = step(25 + 5 * (n - .5), 27 + 5 * (n - .5), c.s) * (1 - steel_); c.lay(.84 * dark_ * step(.20, .55, m + .3 * (fine - .5)), rgb(70, 56, 50)); c.lay(.5 * dark_ * step(.56, .70, n + .35 * (fine - .5)), rgb(126, 110, 104)); low = step(27, 24, c.s); c.lay(.34 * low * step(.54, .74, n + .4 * (fine - .5)), rgb(92, 74, 70))
        shine = np.exp(-((1 - way @ V(.55, .83)) / .34)) + .7 * np.exp(-((1 - way @ V(-.8, -.6)) / .2)); c.lay(steel_, rgb(206, 192, 176), .9); c.col = c.col * (1 + steel_ * (.34 * np.clip(shine, 0, 1) - .10))[:, None]; run = at(.055, .42, 21); rust = .5 + .62 * (run - .5) + .42 * (at(1.1, .8, 25) - .5) + .75 * (at(.045, .06, 29) - .5) + .11 * step(59, 48.5, c.s) - .05 + .07 * np.exp(-((np.abs(c.s / 9.5 - np.round(c.s / 9.5)) * 9.5) / .8) ** 2); c.lay(steel_ * step(.535, .55, rust), rgb(156, 96, 56)); c.lay(steel_ * step(.575, .59, rust), rgb(88, 56, 42)); c.lay(.8 * steel_ * band(.52, .535, rust, .006), rgb(232, 196, 150))
        c.lay(.9 * band(edge - 1.3, edge - .1, c.s, .3), rgb(54, 42, 38)); c.rough = np.where(steel_ * (rust < .55) > .5, .34, c.rough)
        for s, w in ((8, .9), (12, .9), (22, .8)): c.lay(.8 * band(s - w, s + w, c.s, .2), rgb(206, 200, 190))
    return paint
def silo(b, places, high=HEAD, r=12., torn_=False, seed=3):
    """places: matrices, X of each looks up. Each has rust of its own, from `seed` on. torn_: it lies, and one looks into its lower end"""
    dome = [(high - 9 + 9 * math.sin(t), r * math.cos(t)) for t in np.linspace(0, np.pi / 2, 5)]; dome[-1] = (high, 0); [b.add(lathe([(-1.5, r), (14.6, r), (15, r + .5), (16.4, r + .5), (16.8, r), (high * .5, r)] + dome, 20, .15), around(silo_paint(high, seed + 7 * i)), M) for i, M in enumerate(places)]
    if torn_: b.share(lathe([(-1.2, 0), (-1.2, r - .2)], 20, 0), lambda c: (c.lay(c.all, rgb(40, 34, 32)), c.lay(step(.7, .95, np.hypot(c.b, c.c) / r + .5 * (cloud(c.L, .3, 4, 2) - .5)), IRONRED * .7)), places, fine=.5)

def make(state):
    b = Works(masonry(BRICK), state, 1024, BURNS[state], keep=FORTS); b.look |= dict(dusty=.3); breaks(1.9, 4.2, BRICK * 1.1); hurt, ruin = b.hurt, b.ruin; wall, inside, roof, edge1, edge2, steel_ = masonry(BRICK, 1.7, 3.6, 36), masonry(BRICK * .55, 1.7, 3.6), felt(EARTHY, 6, 9, 'y', .35), masonry(PALE, 9, 12, seed=8), masonry(TAN, 5, 8, seed=9), sheet_metal(rgb(86, 88, 84), .4)
    stand = lambda x, y, t: put((x, y, 0), turned(('z', t))) @ put((0, 0, 0), UP)
    lie = lambda a, e, t: along(a, e) @ put((0, 0, 0), turned(('x', t)))
    if b.down:
        for q, seed, gone in ((NORTH, 3, [(10, 50, 8), (-37, 24, 7)]), (SOUTH, 6, [(-10, -60, 7)])): stumps(b, rect(*q), (5, 24 if q is NORTH else 19), paint=wall, inside=inside, gone=gone, seed=seed, gap=14); inside_of(b, rect(*q)); b.casts(EDGE_(q, -1), (-1, 9))
        heaps(b, BRICK, ((-22, 30, .5), (14, 14), 10, 16), ((-4, 52, .5), (13, 15), 11, 18), ((-24, 64, .5), (12, 13), 9, 14), ((-16, -44, .5), (15, 15), 11, 18), ((14, 52, 0), (6, 11), 4, 10), ((-12, -65, 0), (11, 5), 3.5, 9), ((24, -4, 0), (10, 12), 3.6, 12)); plate(b, rect(-12, 12, -9, 9), put((-14, 44, 11), turned(('x', 14), ('y', -14), ('z', 30))), 1.1, roof, [ragged(3, 1, 4, 3)], [(12, 9, 7), (-12, -9, 6)]); plate(b, rect(-10, 10, -8, 8), put((-18, -42, 12), turned(('x', -18), ('y', 10), ('z', -20))), 1.1, roof, (), [(10, -8, 6)], seed=5)
        silo(b, [lie((30, 46, 11.6), (24, 4, 10.6), 40)], 44, torn_=True); torn(b, 27, -32.5, 0, 26, 12, .2, PLUM, .7, 5, 20, lid=False); torn(b, -1, -4, 0, 15, 12, .2, PLUM, .7, 8, 20, lid=False); cage(b, 0, 0, 0, M=put((38, -12, 4), turned(('x', 34), ('y', 20)))); cage(b, 0, 0, 0, M=put((10, 8, 5), turned(('x', -40), ('z', 30)))); bars(b, [((-30, -20, 1), (-8, -17, 9)), ((14, 20, 1), (20, 2, 12)), ((34, -52, .5), (16, -48, 3)), ((-38, 12, 1), (-26, 10, 12))], .9); b.casts(rect(16, 36, 4, 46), (-1, 15)); return b
    # The two blocks: few small windows, green doors, a tap of pipes
    small = lambda s, *at, low=24., high=29., wide=6.5: [opening(s, q, wide, low, high, deep=.5, fill=grid_window(wide, high - low, 3, 2, out=b.burnt(*((wall_at(p, s, q, 26) @ (0, 0, 0, 1))[:3]), k=.9))) for q in at]; door_ = lambda s, at, low=0., wide=5.6, kind='plain': door(s, at, wide, low, low + 10, TEAL, kind, frame=.6)
    nb = [] if not hurt else [(-37.5, 44, 9, 27)] if not ruin else [(-30, 14.5, 15, 15), (10.5, 64, 18, 20), (-37.5, 62, 12, 24)]; sb = [] if not hurt else [(-10, -59.5, 8, 26)] if not ruin else [(-4, -59.5, 15, 14), (1.5, -32, 11, 21), (-33.5, -36, 10, 24)]
    for q, edge, bites, own_, high in ((NORTH, edge1, nb, lambda: small(0, 12, 34) + small(1, 14, 32, 50) + [door_(1, 52)] + small(2, 12, 36) + small(3, 14, 30, 52) + [door_(3, 42, 0, 9, 'double'), door_(2, 24)], 36.8), (SOUTH, edge2, sb, lambda: small(0, 27) + [door_(0, 10, 18), door_(0, 24)] + small(1, 17) + small(2, 8) + [door_(2, 22, 18)] + small(3, 10, 24), 36.8)):
        p = rect(*q); house(b, p, (-2, high), 1.3, own_(), bites, wall, inside); b.casts(EDGE_(q, 0), (-1, 37.6 if not ruin else 24)); k = dict(bites=bites)
        if not ruin: holes = [] if not hurt else [ragged(*((-20, 32) if q is NORTH else (-20, -44)), (7, 6), 4, 13)]; b.roof(EDGE_(q, .5), 36.4, 1.9, 2., 1.5, bites, holes, roof, edge); hurt and b.floor(EDGE_(q, -1.4), 29, rgb(42, 36, 32), fine=.3)
        else: inside_of(b, p, (18,), [(x, y, r + 6, 0) for x, y, r, h in bites]); b.roof(EDGE_(q, .5), 36.4, 1.9, 2., 1.5, [*bites, ((q[0] + q[1]) / 2, (q[2] + q[3]) / 2, 0, 0)][:len(bites)], [ragged((q[0] + q[1]) / 2 + 2, (q[2] + q[3]) / 2, ((q[1] - q[0]) * .25, (q[3] - q[2]) * .25), 7, 15)], roof, edge); rubble(b, ((q[0] + q[1]) / 2, (q[2] + q[3]) / 2, .6), ((q[1] - q[0]) * .4, (q[3] - q[2]) * .36), 11, BRICK, 16, 3)
    # Air boxes on the roofs and their pipes
    pipe_ = around_tube(rgb(128, 126, 120)); [box_vent(b, (-12.5, y, 36.4), (7, 5, 4.4)) for y in (66.5, 55.5, -50.5)[1 if ruin else 0:2 if ruin else 3]]; hood(b, [put((x, y, 36.4)) for x, y in ((-22.5, -38.5), (-5.5, 38.5), (-22.5, 30.5))[1 if hurt else 0:3 if not ruin else 1]], (6.6, 6.6, 3.4))
    if not ruin: [b.tube([(-16, y, 38), (-30, y, 38), (-36.6, y, 38), (-36.6, y, 33)], .5, pipe_, 5) for y in (55.5, 66.5)]; b.tube([(-14, -53, 38), (-16, -58, 38), (-26, -58, 38), (-26, -61, 38), (-26, -61, 20)], .5, pipe_, 5)
    for x, y, z in ((-39, 21, 37), (-36, 80, 37), (-35.5, -45, 37)): b.tube([(x, y, 0), (x, y, z)], .8, pipe_, 6)
    # The silos with what one climbs them by
    up = [s for i, s in enumerate(SILOS) if not ruin or i == 0]; silo(b, [stand(*s) for s in up]); [casts_round(b, x, y, [(-1, 11.7), (HEAD - 9, 11.7), (HEAD - 2, 6)]) for x, y, _ in up]; top = 72.2
    if not ruin:
        for i, (x, y) in enumerate(((-1, -4), (27, 25), (27, -32.5), (27, -4))):
            if hurt and i in (1, 3): continue
            cage(b, x, y, top)
        bars(b, [((27 + s * 5, -23, 51), (27 + s * 5, 16, 51)) for s in (-1, 1)], 1.2); hurt or bars(b, [((27 + s * 5, -4 + k * 5, 51), (27 + s * 5, -4 + k * 5, top - 1)) for s in (-1, 1) for k in (-1, 1)], .8); bars(b, [((x + s * 5, y + k * 5, 63), (x + s * 5, y + k * 5, top - 1)) for i, (x, y, _) in enumerate(SILOS) for s in (-1, 1) for k in (-1, 1) if not (hurt and i == 1)], .7)
        if not hurt: grate(b, (27, 1.5), (27, 19), 6, top); grate(b, (5, -4), (21, -4), 6, top)
        if not hurt: grate(b, (27, -27), (27, -10), 6, top)
        for x, y, o in ((27, 25, (1, 0)), (-1, -4, (-1, 0)), (27, -32.5, (0, -1))): climb(b, (x + o[0] * 13, y + o[1] * 13, 0), (x + o[0] * 13, y + o[1] * 13, top), 2.6); bars(b, [((x + o[0] * 11.6, y + o[1] * 11.6, z), (x + o[0] * 13.4, y + o[1] * 13.4, z)) for z in (20, 44, 62)], 2.6, None, .5)
        for y, e in ((31, 27), (-39, -35)): grate(b, (-6 if y > 0 else -2, y), (17.5, e), 5, 37.4, 50) if not (hurt and y > 0) else None
    else: silo(b, [lie((21, 48, 12), (28, 2, 11.5), 60)], 46, torn_=True); silo(b, [lie((30, -14, 11.8), (22, -74, 11.4), 200)], 58, torn_=True); cage(b, 0, 0, 0, M=put((40, -4, 4.6), turned(('x', 40), ('y', 14)))); cage(b, 0, 0, 0, M=put((8, 14, 6), turned(('x', -36), ('z', 24)))); b.casts(rect(16, 34, 2, 48), (-1, 18)); b.casts(rect(14, 36, -70, -14), (-1, 18)); torn(b, 27, 25, 0, 13, 12.2, .25, PLUM, .7, 5, 18, lid=False)
    # Stairs and landings on both sides of the south block
    if not ruin: grate(b, (-34, -62.8), (1, -62.8), 5.5, 18); grate(b, (-28, -61.9), (-8, -61.9), 3.2, 0, 18, both=False) if not hurt else None; bars(b, [((x, -65, -1), (x, -65, 18)) for x in (-33, -16, .4)], .7); grate(b, (-33, -22.6), (-2, -22.6), 5, 18); grate(b, (-8, -22), (-24, -22), 3.2, 0, 18, both=False); bars(b, [((x, -20.6, -1), (x, -20.6, 18)) for x in (-32, -3)], .7)
    if hurt and not ruin: cage(b, 0, 0, 0, M=put((39, 8, 4), turned(('x', 52), ('y', 10)))); heaps(b, BRICK, ((-41, 44, 0), (5, 9), 2.6, 10), ((-10, -69, 0), (9, 4.5), 2.6, 10))
    if ruin: heaps(b, BRICK, ((-28, 10, 0), (13, 6), 5, 14), ((15, 62, 0), (7, 13), 5, 14), ((-4, -65, 0), (13, 7), 5, 16), ((6, -36, 0), (5, 10), 3.6, 10), ((-42, 62, 0), (5, 9), 3, 8)); bars(b, [((-34, -62, 1), (-8, -70, 2)), ((-6, -14, 1), (10, -18, 10)), ((-30, -22, .5), (-12, -16, 6))], 1.)
    return b

KINDS = kinds(cbchemfact=make)
