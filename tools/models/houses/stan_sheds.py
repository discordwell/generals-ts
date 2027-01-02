# Sheds with round roofs in the towns of Central Asia, each open at its front, X.
#   cbthanger1: a long vault of yellowish concrete over an apron of plates; a guard room at its left side, behind it a door with a small vault and a wall against blasts.
#   cbthanger2: a wide hangar whose sides slope up to a flat top; four wings of its steel gate stand pushed apart before it.
#   cbquonset1: a hut of corrugated iron in narrow ribs, grey-green, washed pale and rusty, patched, with small sooty windows and a stove pipe.
from houses.stan_burnt import *

PICTURE = dict(whole=512, damaged=512)
CAST, SEAM = rgb(192, 186, 144), rgb(112, 108, 58)
def cast(rings, rounds, base=CAST, seed=4):
    """Old concrete cast in long plates of unlike size; their seams are seen only in places. rings, rounds: how long a plate is along the vault and round it"""
    def paint(c):
        c.lay(c.all, base, .9); blotch(c, 1.09, .9, .05, seed, .8); blotch(c, 1.06, .86, .2, seed + 2, .6); u, v = c.a, getattr(c, 'way', c.s); row = np.floor(v / rounds + .5); w = u + rings * men.noise(np.c_[row, row * 0, row * 0] * 1., 1.37, seed + 3) * 2; some = men.noise(np.c_[np.floor(w / rings), row, row * 0] * 1., 1.37, seed)
        across, round_ = rings / 2 - np.abs((w / rings) % 1 - .5) * rings, rounds / 2 - np.abs((v / rounds + .5) % 1 - .5) * rounds; old = lambda k: .25 + .75 * step(.42, .58, cloud(c.P, .045, seed + k, 2)); c.col = c.col * (.965 + .07 * some)[:, None]
        for d, k in ((across, 11), (round_, 17)): c.lay(.55 * step(.34, .1, d) * old(k), SEAM); c.lay(.16 * step(1.3, .2, d) * old(k), SEAM)
        c.lay(.42 * step(.5, .72, cloud(np.stack([c.a, c.s * .2, c.t * 0 + seed], 1), .2, seed + 5, 3)) * (.35 + .65 * (np.abs(c.N[:, 2]) < .93)), SEAM * 1.1); c.lay(.4 * step(.56, .7, cloud(c.P, .085, seed + 7, 3)), SEAM * 1.2); c.lay(.3 * step(.58, .72, cloud(c.P, .5, seed + 9, 2)), SEAM); c.lay(.42 * step(9, 0, c.z + 5 * (cloud(c.P * V(1, 1, .5), .2, seed, 2) - .5)) * (np.abs(c.N[:, 2]) < .8), rgb(110, 104, 62))
    return paint
def plates(base=rgb(150, 145, 116), size=5.2, seed=3):
    """An apron of square plates, with oil in its middle"""
    def paint(c): c.lay(c.all, base, .9); blotch(c, 1.12, .8, .1, seed, .9); joints(c, (size, c.x, 0), (size, c.y, 0), dark=.5, wide=.3); c.lay(.45 * step(.5, .66, cloud(c.P * V(.5, 1, 1), .16, seed + 4, 2)), rgb(74, 70, 58))
    return paint
GATE = rgb(150, 160, 174)
def leaf_of_steel(c):
    """A wing of a gate: pale sheet in a dark frame with a cross"""
    lo, hi = c.L.min(0), c.L.max(0); w, h = hi[0] - lo[0], hi[2] - lo[2]; u, v = c.a - lo[0], c.c - lo[2]; d = np.minimum(np.minimum(u, w - u), np.minimum(v, h - v)); cross_ = np.minimum(np.abs(u / w - v / h), np.abs(u / w + v / h - 1)) * w * h / math.hypot(w, h)
    c.lay(c.all, GATE, .6); blotch(c, 1.08, .8, .3, 4, .8); c.lay(.35 * step(.5, .7, cloud(c.P * V(1, 1, .4), .4, 6, 2)), rgb(112, 96, 80)); c.lay(.85 * step(.55, .35, np.minimum(cross_, d)), rgb(52, 58, 72)); c.lay(.5 * np.exp(-((d - 1.1) / .25) ** 2), rgb(52, 58, 72))

def long_hangar(house, state):
    hurt, ruin, low = state != 'whole', state in ('ruin', 'rubble'), state == 'rubble'; coat = cast(17, 12.5) if state != 'rubble' else among(cast(17, 12.5), lambda c: step(11, 17, c.z + 9 * (cloud(c.P, .2, 51, 3) - .5)), 15, tones=(CAST * .9, CAST * .6, *ASHEN[1:4]), much=.6); b = House(house, coat, state, points=PICTURE); arc = arched(22.3, 22.3, 18, 2.5); inside = lambda c: (c.lay(c.all, rgb(84, 80, 58), .9), blotch(c, 1.1, .8, .1, 4), c.lay(.3 * step(.3, .1, np.abs(c.a % 11.5 - 5.7)), DARK))
    holes = {'whole': [], 'damaged': [(8, -8, 5, 4), (-17, 5, 3.6, 3.4)], 'ruin': [(7, -8, 11, 8), (-17, 7, 8, 7)], 'rubble': [(10, -4, 17, 12), (-19, 6, 13, 11), (29, 20, 8, 8)]}[state]
    b.soot = {'whole': [], 'damaged': [(9, -5, 21, 14), (-17, 5, 22, 13), (27, 4, 21, 8), (-31, 1, 22, 9), (-4, 17, 14, 6), (41, -4, 0, 8)], 'ruin': [(7, -6, 21, 19), (-17, 5, 22, 17), (27, 4, 21, 13), (-31, -2, 21, 12), (42, 2, 0, 11), (-2, 19, 9, 8)], 'rubble': [(8, -4, 21, 27), (-19, 4, 22, 24), (28, 14, 14, 17), (-34, -4, 12, 12), (42, 0, 0, 16), (0, 20, 8, 12), (4, -20, 8, 12)]}[state]
    vaulted(b, (-34.5, 34.5), arc, 1.5, coat, inside, holes, seed=3, brim=CAST * .7); shut_ = np.array(arched(20.8, 20.8, 18, 2.5)); M = put((-33, 0, 0), np.stack([V(0, -1., 0), V(0, 0, 1.), V(-1., 0, 0)], 1))
    b.add([panel(M, np.c_[-shut_[:, 0], shut_[:, 1]][::-1])], coat, fine=.5)     # its closed end
    b.slab([(33, -20.6), (42, -20.6), (48.8, -14), (48.8, 14), (42, 20.6), (33, 20.6)], .35, 2.5, plates(), fine=.7); b.floor([(-33, -20.5), (33, -20.5), (33, 20.5), (-33, 20.5)], .35, lambda c: (plates()(c), c.lay(.75 * step(33, 14, c.x), DARK)), fine=.4)
    # the guard room at its left side, its roof falls outwards
    q = [(14, 10), (14, 15.3), (30.8, 11), (30.8, -2), (14, -2)]; b.add(solid([[(x, y, z) for y, z in q] for x in (-25.4, -14.2)]), coat, fine=.7); flat(b, [on_wall(-19.8, 30.8, 1.6, 90)], 8, 7.4, barred_gate)
    # behind it: a door under a small vault, a wall against blasts round it
    vaulted(b, (-40.5, -34), arched(8.6, 8.8, 8, 2.2), .8, coat, inside); flat(b, [on_wall(-34.55, 0, .2, 180)], 9, 7, iron_door); b.walls([(-34, -11.4), (-48.9, -11.4), (-48.9, 11.2)][::-1], (-2, 7.6), 2, (), [(-48.9, 5, 5, 3.5)] if ruin else (), closed=False, paint=coat, fine=.6)
    b.casts([(-33, -18), (33, -18), (33, 18), (-33, 18)], (-1, 12 if low else 15)); b.casts([(-33, -11), (33, -11), (33, 11), (-33, 11)], (14, 20)) if not low else None; b.casts(box(-25, -14.6, 16, 30.4), (-1, 10.6)); b.casts(box(-48.5, -47.3, -11, 10.8), (-1, 7))
    manned(b, [((36.6, -22.6), (36.6, 23.4), .3), ((-42.2, 10.6), (-42.2, -10.6), 0), ((-8.6, 32.2), (-30, 32.2), 0)], [((40.4, 22.4), (40.4, -21.8), .3), ((-34.8, 13.6), (-49.2, 13.6), 0), ((-8.4, 35), (-30, 35), 0), ((-30, 0), (-8, 0), 22.2), ((4, 0), (26, 0), 22.2)])
    if hurt:
        part = lambda *q, **k: fallen(b, *q, **{'paint': lambda c: coat(c), 'thick': 1.3, **k}); street(b, (12, -25, (6, 3.4), 1.6, 12), paint=CAST * .8) if not ruin else None
    if ruin: heap_ = charry(5, tones=(CAST * .95, CAST * .6, *ASHEN[1:4])); mounds(b, (7, -6, 12, 10, 4.5), (-17, 4, 10, 9, 3.6), paint=heap_, seed=5) if not low else wreckage(b, (-32.6, 33.5), (-20.4, 20.4), lambda x, y: 1. + 6.5 * max(1 - (y / 23) ** 2, 0) * (.55 + .45 * math.sin(x * .17 + 1)), heap_, 5.2, 1.2, 5); slab_(b, [(2, -14, 1.5), (14, -13, 2), (15, -3, 6.4), (4, -2, 7)], coat, seed=7); street(b, (12, -27, (9, 4), 1.8, 22), (-20, -26, (7, 3.4), 1.6, 14), (43, 9, (4, 6), 1.6, 12), (2, 27, (6, 3.6), 1.5, 12), paint=CAST * .75); part((44, -7, .5), (36, -9, 1.6), 7); part((16, -33, .4), (11, -24, 4), 8)
    if ruin: strewn(b, (-36, 46), (-24, 24), 13, 44 if not low else 70, (CAST * .85, GREYS[2], CHAR * 1.3, CAST * .5))
    if low: part((-4, 31, .4), (2, 23, 5), 9); part((-24, -32, .4), (-20, -23, 4), 8); street(b, (30, 27, (7, 4), 1.8, 16), (-42, -3, (4, 6), 1.8, 14), paint=CAST * .75); [beam(b, *q, .45, rgb(84, 62, 44)) for q in (((2, -14, 15), (18, 8, 4)), ((-26, 2, 17), (-12, 14, 6)))]
    return b
def barred_gate(c, u, v): c.lay(c.all, rgb(40, 50, 60), .6); c.lay(step(.6, .4, np.minimum(np.minimum(u, 8 - u), 7.4 - v)), CAST * .55); c.lay(.9 * step(.34, .2, np.minimum(np.abs(u % 4 - 2), np.minimum(np.abs((u % 4) / 4 - v / 7.4), np.abs((u % 4) / 4 + v / 7.4 - 1)) * 3.2)), rgb(122, 148, 166)); c.lies -= 1
def iron_door(c, u, v): c.lay(c.all, rgb(62, 66, 62), .6); c.lay(.7 * step(.3, .15, np.abs(u - 4.5)), DARK); c.lay(.5 * step(7, 4, v) * step(.3, .6, cloud(c.P, .5, 3, 2)), RUST); c.lies -= 1

def wide_hangar(house, state):
    hurt, ruin, low = state != 'whole', state in ('ruin', 'rubble'), state == 'rubble'; coat = cast(17, 14, CAST * .98, 7) if state != 'rubble' else among(cast(17, 14, CAST * .98, 7), lambda c: step(12, 18, c.z + 9 * (cloud(c.P, .2, 52, 3) - .5)), 16, tones=(CAST * .9, CAST * .6, *ASHEN[1:4]), much=.6); b = House(house, coat, state, points=PICTURE); inside = lambda c: (c.lay(c.all, rgb(84, 80, 58), .9), blotch(c, 1.1, .8, .1, 4), c.lay(.3 * step(.3, .1, np.abs(c.a % 11 - 5.5)), DARK))
    arc = [(35.3, -1), (35.1, .4), (20, 21.2), (18.6, 22.9), (17, 24), (14.4, 24.5), (0, 24.7), (-14.4, 24.5), (-17, 24), (-18.6, 22.9), (-20, 21.2), (-35.1, .4), (-35.3, -1)]
    holes = {'whole': [], 'damaged': [(3, -7, 4.6, 4.2), (-8, 12, 3.6, 3.4)], 'ruin': [(4, -8, 9, 8.5), (-9, 12, 7, 6.5)], 'rubble': [(6, -1, 22, 17), (-4, -17, 8, 9), (16, 20, 9, 7)]}[state]
    b.soot = {'whole': [], 'damaged': [(3, 6, 25, 13), (-9, -11, 25, 12), (17, -14, 24, 8), (-16, 17, 23, 8), (30, 4, 0, 8), (12, -25, 14, 5)], 'ruin': [(4, 8, 25, 18), (-9, -12, 25, 16), (18, -24, 14, 12), (-12, 27, 12, 11), (30, 2, 0, 13), (-22, 6, 16, 11)], 'rubble': [(6, 2, 24, 28), (-8, 20, 18, 18), (14, -24, 14, 17), (30, 4, 0, 16), (-22, -4, 18, 18), (4, 32, 6, 9)]}[state]
    vaulted(b, (-22.5, 22.5), arc, 1.3, coat, inside, holes, seed=5, brim=CAST * .7); wall_ = [(y * .965, max(z - 1.2, -1)) for y, z in arc]; left = 999 if not low else 15
    if not low: b.add([panel(put((-20.8, 0, 0), np.stack([V(0, -1., 0), V(0, 0, 1.), V(-1., 0, 0)], 1)), np.array([(-y, z) for y, z in wall_])[::-1])], coat, fine=.5); b.add([panel(put((-20.3, 0, 0), np.stack([V(0, 1., 0), V(0, 0, 1.), V(1., 0, 0)], 1)), np.array(wall_)[::-1])], inside, fine=.3)
    else: b.walls([(-21.2, 26), (-21.2, -26)], (-1, 19), 1.2, (), [(-21.2, 2, 9, 9), (-21.2, 20, 7, 9), (-21.2, -23, 8, 10), (-21.2, -11, 5, 14)], closed=False, paint=coat, inside=inside, fine=.5)
    floor_ = lambda c: (plates(seed=5)(c), c.lay(.72 * step(23, 4, c.x), DARK)); b.slab([(21, -34), (25, -33), (35, -25.4), (35, 25.4), (25, 33), (21, 34)], .35, 2.5, plates(seed=5), fine=.7); b.floor([(-20.4, -33.5), (21, -33.5), (21, 33.5), (-20.4, 33.5)], .35, floor_, fine=.45)
    # the gate: a high and a low wing at each side, on a rail
    wing = lambda y, w, h, x, **k: b.add(solid([[(x_, y_, z) for x_, z in ((-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h))] for y_ in (-.3, .3)], .12), leaf_of_steel, **k)
    if not ruin: [wing(0, 13, 18.4, 0, at=[put((24.2, s * 19.4, .3 if not (hurt and s > 0) else .1), turned(('z', 90)) if not (hurt and s > 0) else turned(('x', -12), ('y', 5), ('z', 82))) for s in (-1, 1)]), wing(0, 8.4, 9.6, 0, at=[put((25.2, s * 29.9, .3), turned(('z', 90))) for s in (-1, 1)])]
    else: wing(0, 13, 18.4, 0, at=[put((25.4, 17, .6), turned(('x', 84), ('z', 70))), put((38.5, -12, 1.2), turned(('x', -87), ('z', 24))) if low else put((24.6, -19.4, .2), turned(('x', 9), ('z', 84)))]); wing(0, 8.4, 9.6, 0, at=[put((25.2, 29.9, .3), turned(('x', 6), ('z', 96))), put((33, -22, .7), turned(('x', 86), ('z', 60)))])
    b.bar((23.4, -34, .35), (23.4, 34, .35), [(-.35, 0), (.35, 0), (.35, .3), (-.35, .3)], IRON, w=.06, fine=.4)
    b.casts([(-20, -31), (21, -31), (21, 31), (-20, 31)], (-1, 5)); b.casts([(-20, -25), (21, -25), (21, 25), (-20, 25)], (4, 13.5)); b.casts([(-20, -18), (21, -18), (21, 18), (-20, 18)], (13, 22.5)) if not low else None
    manned(b, [((24.4, -35), (24.4, -10), .3), ((24.4, 33), (24.4, 8), .3), ((-13, 12.6), (13, 12.6), 24.4), ((13, -12.8), (-13, -12.8), 24.4), ((16, 11), (16, -11), 24.2), ((-16, -11), (-16, 11), 24.2)], [((28, 22.4), (28, -21.8), .3), ((-15, -15.8), (15, -15.8), 24.3), ((15, 15.8), (-15, 15.8), 24.3), ((-19.6, 14), (-19.6, -14), 22.6), ((19.8, -14), (19.8, 14), 22.6)])
    if ruin: heap_ = charry(7, tones=(CAST * .95, CAST * .6, *ASHEN[1:4])); part = lambda *q, **k: fallen(b, *q, **{'paint': coat, 'thick': 1.2, **k}); mounds(b, (4, 8, 11, 10, 4), (-9, -12, 10, 9, 3.4), paint=heap_, seed=6) if not low else None; street(b, (30, 5, (5, 8), 1.6, 20), (-3, 39, (9, 4), 1.7, 18), (-27, -12, (4, 7), 1.5, 12), (2, -39, (7, 3.4), 1.5, 12), paint=CAST * .75); part((33, 10, .6), (24, 5, 2), 8); strewn(b, (-24, 34), (-36, 36), 13, 44 if not low else 70, (CAST * .85, GREYS[2], CHAR * 1.3, GATE * .8))
    if low: f = wreckage(b, (-20.4, 22), (-32, 32), lambda x, y: 1. + 7.5 * max(1 - (y / 34) ** 2, 0) * (.7 - .02 * x) * (.75 + .25 * math.sin(y * .21 + 2)), heap_, 5.2, 1.3, 9); spikes(b, [(x, y, f(x, y)) for x, y in ((-12, -20), (-4, 3), (6, -10), (10, 14), (-10, 18), (2, 24), (14, -22), (16, 2), (-15, -4), (4, -28))], [coat, CAST * .5, heap_], seed=5); part((-6, 42, .5), (4, 33, 6), 10); part((-18, -4, 16), (4, 6, 4), 11); [beam(b, *q, .5, rgb(70, 66, 62)) for q in (((-20, 14, 17), (12, 10, 3)), ((-18, -16, 18), (16, -8, 5)))]
    return b

SHEET, RIB = rgb(128, 144, 140), 1.62
def ribbed(c, along_):
    """Corrugated iron: narrow upright ribs, black in each groove, a hard light on each back"""
    k = np.abs((along_ / RIB) % 1 - .5) * 2; c.col = c.col * (.30 + .74 * step(.12, .62, k))[:, None]; c.lay(.62 * step(.16, .02, k), rgb(18, 22, 22)); c.lay(.5 * step(.74, .9, k), rgb(226, 226, 206))
def patched(c):
    """The hut's iron: one dull grey-green, here and there washed pale or eaten by rust, which run over the ribs as they please; each rib a little other than the next, and every dozenth red with rust"""
    way = getattr(c, 'way', c.s); n = np.floor(c.a / RIB + 40.5); q = np.stack([c.a, way, c.a * 0], 1); each = chance(n, np.floor(way / 9 + .5 * (n % 2)), seed=5); c.lay(c.all, rgb(104, 124, 116), .6); wash = .6 * cloud(q * V(1, .7, 1), .11, 9, 3) + .4 * cloud(q * V(.5, 1, 1), .5, 10, 2)
    c.lay(.85 * step(.47, .62, wash + .22 * (each - .5)), rgb(206, 204, 184)); c.lay(.7 * step(.54, .68, .6 * cloud(q, .13, 15, 3) + .4 * cloud(q, .6, 16, 2) + .2 * (each - .5)), rgb(150, 94, 62)); c.lay(.5 * (each > .93), rgb(142, 78, 54)); c.lay(.4 * step(.5, .66, cloud(q * V(1, .6, 1), .2, 19, 3)), rgb(54, 66, 62)); ribbed(c, c.a); c.lay(.4 * step(.2, .06, np.abs((c.a / 10.2) % 1 - .5) * 10.2), DARK); c.lay(.45 * step(3, 0, c.z), rgb(58, 52, 44))
    for x, y, z in SMUTTY: d = np.hypot(np.hypot(c.x - x, c.y - y), np.maximum(c.z - z, (z - c.z) * 1.6) * .6) + 1.4 * (cloud(c.P, .8, 4, 2) - .5); c.lay(.72 * step(3.1, 1.2, d), rgb(24, 24, 22))
SMUTTY = [(x, s * 11.5, 8.4) for s in (1, -1) for x in ((-11, -1, 10) if s > 0 else (-11, 0, 11))]
def hut(house, state):
    hurt, ruin, low = state != 'whole', state in ('ruin', 'rubble'), state == 'rubble'; b = House(house, patched, state, points=dict(whole=1024, damaged=1024, ruin=1024, rubble=1024), bright=dict(whole=1.06, damaged=1.1, ruin=1.15)); arc = arched(13.3, 12.6, 12, 2.25, -.8); inside = lambda c: (c.lay(c.all, rgb(52, 56, 56), .8), ribbed(c, c.a))
    holes = {'whole': [], 'damaged': [(5, 3, 3.2, 3.6)], 'ruin': [(5, 2, 7, 8.5), (-8, -9, 4, 4)], 'rubble': [(3, 1, 16, 9.5), (13, -11, 5, 5), (-4, 12, 6, 5)]}[state]
    b.soot = {'whole': [], 'damaged': [(5, -3, 12, 7), (-10, 8, 9, 6), (14, 9, 6, 5), (-14, -8, 9, 5), (21, 3, 2, 5)], 'ruin': [(5, -2, 12, 13), (-8, 9, 9, 9), (16, -8, 7, 7), (-16, -6, 10, 7), (21, 2, 3, 7)], 'rubble': [(3, -1, 12, 19), (14, 10, 5, 10), (-16, 4, 8, 10), (-4, -12, 4, 9)]}[state]
    vaulted(b, (-19.8, 19.8), arc, .45, patched, inside, holes, 2.6, seed=4, brim=IRON); end = np.array(arched(12.8, 12.1, 12, 2.25, -.8)); level = lambda c: (c.lay(c.all, rgb(106, 122, 120), .6), blotch(c, 1.1, .78, .3, 6), c.lay(.45 * step(.5, .7, cloud(c.P, .2, 8, 3)), rgb(136, 92, 70)), np.multiply(c.col, (.66 + .5 * ridges(c.z, 1.5))[:, None], out=c.col))
    for x, s in ((18, 1), (-18, -1)): b.add([panel(put((x, 0, 0), np.stack([V(0, float(s), 0), V(0, 0, 1.), V(float(s), 0, 0)], 1)), np.c_[end[:, 0], end[:, 1]][::-1])], level, fine=.7)
    b.floor(box(-19, 19, -12.6, 12.6), .1, rgb(70, 62, 50), fine=.3) if hurt else None
    # its door in a small porch with a lid of sheet
    b.walls([(18, 3.2), (21.8, 3.2), (21.8, -3.2), (18, -3.2)][::-1], (-1, 8.6), .5, [hole(1, 3.2, 4.4, .2, 7.8, leaf((.33, .24, .18)), .35, .35)], closed=False, paint=level, fine=.8) if not low else None
    lid = [(18, -3.8, 10.2), (18, 3.8, 10.2), (22.4, 3.8, 8.9), (22.4, -3.8, 8.9)]; wave = lambda c: (c.lay(c.all, rgb(132, 140, 132), .6), np.multiply(c.col, (.66 + .5 * ridges(c.y, 1.5))[:, None], out=c.col), c.lay(.4 * step(.45, .65, cloud(c.P, .3, 5, 2)), rgb(146, 98, 72)))
    b.add(solid([[(x, y, z + d) for x, y, z in lid] for d in (-.25, .1)], .05), wave, put((0, 0, -1 if hurt else 0), turned(('x', 6)) if hurt else None), fine=.9); b.box((21.6, 22.3), (-2.6, 2.6), (-1, .5), PALE * .7, fine=.5)
    # windows that stand out of the vault in a frame, patches that lie across
    t = lambda a: (13.35 * np.sign(math.cos(a)) * abs(math.cos(a)) ** (2 / 2.25), -.8 + 13.4 * abs(math.sin(a)) ** (2 / 2.25)); frame_ = lambda c: (c.lay(c.all, rgb(66, 68, 66), .6),)
    def lying_(x, a, out=.12): (y, z), (y2, z2) = t(a - .02), t(a + .02); u = unit(V(0, y2 - y, z2 - z)); u = u * np.sign(u[2]) if abs(u[2]) > .05 else u; s = np.sign(math.cos(a)); n_ = unit(np.cross(V(1., 0, 0), u)); n_ = n_ * np.sign(n_ @ V(0, y, z)); M = np.eye(4); M[:3, :3] = np.stack([np.cross(u, n_), u, n_], 1); M[:3, 3] = V(x, (y + y2) / 2, (z + z2) / 2) + n_ * out; return M
    def pane_(c): d = np.minimum(1.3 - np.abs(c.a), 1.75 - np.abs(c.b)); c.lay(c.all, rgb(40, 42, 40), .6); on = step(.2, .32, d); c.lay(on, rgb(14, 15, 16), .5); c.lay(.5 * on * step(.14, .06, np.abs(c.a)), rgb(58, 60, 56)); c.lies -= 1; c.glow = c.glow + EVENING * (on * step(.08, .16, np.abs(c.a)) * (not hurt))[:, None]
    free = lambda x, a: all(np.hypot((x - h[0]) / h[2], ((math.pi / 2 - a) * -12.5 - h[1]) / h[3]) > 1.5 for h in holes)
    spots = [lying_(x, a) for x, a in ((-11, .62), (-1, .62), (10, .62), (-11, math.pi - .62), (0, math.pi - .62), (11, math.pi - .62)) if not (low and x > -5)]
    b.share(solid([[(x, y, z) for x, y in box(-1.5, 1.5, -1.95, 1.95)] for z in (-.5, .45)], .15), lambda c: (pane_(c) if (np.abs(c.LN[:, 2]) > .5).any() else None, c.lay((np.abs(c.LN[:, 2]) < .5), rgb(40, 42, 40))), spots, fine=1.5)
    cross_ = lambda c: (c.lay(c.all, rgb(168, 172, 156), .6), ribbed(c, c.b), c.lay(.4 * step(.5, .7, cloud(c.P, .3, 5, 2)), rgb(146, 98, 72)))
    quilt = [M for M, x, a in ((lying_(6, .98), 6, .98), (lying_(-11.4, 1.34), -11.4, 1.34), (lying_(-3.5, math.pi - .95), -3.5, math.pi - .95)) if free(x, a)]; b.share(solid([[(x, y, z) for x, y in box(-2.9, 2.9, -2.1, 2.1)] for z in (-.5, .1)], .06), cross_, quilt, fine=.9) if quilt else None
    grey = metal(rgb(84, 82, 78), rust=.5); b.round([(0, .95), (4.6, .95), (4.6, 1.5), (6, .25), (6, 0)], put((-11.5, 2.4, 11), turned(('y', -90), ('x', 12)) if hurt else UP), grey, 8, w=.08, fine=.8) if not ruin else b.round([(0, .95), (6, .95), (6, 0)], put((-12, 15.5, .9), turned(('z', 24))), grey, 8, fine=.7)
    manned(b, [((23.2, -7), (23.2, 6.4), 0)], [((-22, 15.6), (22.4, 15.6), 0), ((22.4, -15.6), (-22, -15.6), 0), ((-21, 10.8), (-21, -10.8), 0)]); b.casts(box(-19, 19, -11.4, 11.4), (-1, 6.5)); b.casts(box(-19, 19, -7.5, 7.5), (6, 10.6)) if not low else None
    if hurt: scraps(b, [(8, -18), (-9, 18), (25, 9)] + ([(0, -20), (16, 18), (-22, -10), (27, -6), (-2, 16)] if ruin else []), patched, (5.4, 4.6))
    if ruin: pile(b, (4, 0, .1), (11 if not low else 15, 8.5), 2.2, 16, 5, colour=rgb(70, 62, 54), paint=rgb(120, 126, 122), slabs=3, flags=[patched])
    return b

BURNT_OUT = dict(k=1.15, much=.8, level=.9, gain=dict(damaged=1.09, ruin=1.08))
CLOUDED = dict(k=.95, snow=1.8, soot=dict(much=dict(damaged=.07, ruin=.2, rubble=.24), film=.55, wide=dict(ruin=.8, rubble=.55), rise=.7, above=dict(ruin=(14, 30, .2), rubble=(9, 26, .34))))
MAKERS = {'cbthanger1': (long_hangar, 22, CLOUDED | dict(gain=dict(damaged=.98, ruin=.98, rubble=1.46))), 'cbthanger2': (wide_hangar, 24, CLOUDED | dict(gain=dict(damaged=1.2, ruin=1.24, rubble=1.32))), 'cbquonset1': (hut, 12, BURNT_OUT)}         # how high the edge of its roof is, and what `done` is told beside that
def make(house, state='whole'): how, top, *more = MAKERS[house]; return done(how(house, told(state)), top, **(more[0] if more else {}))
