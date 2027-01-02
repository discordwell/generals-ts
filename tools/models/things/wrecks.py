# Cars that nobody drives any more: a saloon that has burnt and is being taken to pieces, the low sports car that a fire leaves of one in a match, and a burnt pickup by the road.
from things.things import *

BLACK, CHAR, ASH, BROWN = rgb(30, 29, 28), rgb(66, 71, 68), rgb(118, 120, 112), rgb(92, 60, 42)

def body(stations):
    """Sections from the tail to the nose: (x, half its width, underside, belt, deck, how much narrower the deck is)."""
    return solid([[(x, -w * .9, lo), (x, w * .9, lo), (x, w, belt), (x, w - g, deck), (x, -w + g, deck), (x, -w, belt)] for x, w, lo, belt, deck, g in stations], .28)

def side(stations, s, y):
    """A wing: the same sections, from y outwards on the side s."""
    return solid([[(x, s * y, lo), (x, s * w * .9, lo), (x, s * w, belt), (x, s * (w - g), deck), (x, s * y, deck)] for x, w, lo, belt, deck, g in stations], .2)

def crazed(c, on, a, b, spots, thick=.12):
    """Broken glass: from each spot (and how far) seven pale cracks of unlike length, each bent once."""
    mask = np.zeros(len(a)); at = np.stack([a, b], -1); g = np.random.default_rng(4)
    for x, y, far in spots:
        for i, share in enumerate((1, .2, .75, .15, .5, .9, .3)):
            w = (i + g.uniform(-.35, .35)) * 2 * np.pi / 7; p = V(x, y); long = far * share * (.6 + .55 * abs(np.cos(w)))
            for turn, part in ((0, .45), (g.choice((-.4, .4)), .55)): q = p + V(np.cos(w + turn), np.sin(w + turn)) * long * part; d = q - p; k = np.clip((at - p) @ d / (d @ d), 0, 1); mask = np.maximum(mask, step(thick + .03, thick - .03, np.linalg.norm(at - p - k[:, None] * d, axis=1))); p = q
    c.lay(mask * on, rgb(150, 160, 156)); c.bare = np.maximum(c.bare, mask * on)

def rod(v, path, r, paint, cols=5): v.add(lathe([(0, r), (1, r), (1, 0)], cols, 0.), paint, [along(p, q) @ np.diag([float(np.linalg.norm(V(*q) - V(*p))), 1, 1, 1]) for p, q in path], fine=.6)

def tyres(v, places, r, wide, y, paint): v.add(lathe([(0, r), (wide - .2, r), (wide, r * .84), (wide - .05, r * .66), (wide - .4, r * .6), (wide - .4, 0)], 11, 0.), paint, [put((x, s * y, z), LEFT if s > 0 else LEFT @ about('z', 180)) for x, z in places for s in (1, -1)])

def charred(c, base, rust, seed, much=.75, arches=(), r=2.5, z=2.1):
    """Paint that has burnt: soot above, large soft fields of rust, ash on what is flat, and black arches over the wheels."""
    wall = np.abs(c.N[:, 1]) > .6; c.lay(c.all, base * (1 + .3 * (cloud(c.P, .22, seed, 2)[:, None] - .5))); c.lay(much * step(.5, .64, cloud(c.P * V(.7, 1, 1), .17, seed + 5, 3)), rust); c.lay(.5 * step(.52, .66, cloud(c.P, .24, seed + 9, 2)) * step(.5, .9, c.N[:, 2]), ASH)
    for x in arches: c.lay(wall * step(r + .2, r - .1, np.hypot(c.x - x, c.z - z)), BLACK)
    c.rough[:] = .9; return wall

def wheel(c): q = np.hypot(c.b, c.c) / np.hypot(c.b, c.c).max(); c.lay(c.all, rgb(44, 41, 38)); c.lay(step(.66, .6, q), rgb(104, 84, 66)); c.lay(step(.3, .22, q), BLACK)

def scrap():
    """A burnt saloon, 28 long: soot and rust, a red door from another car, the bonnet gone and the whole engine to be seen, a cracked windscreen, a hole where the rear window was."""
    v = Thing(size=512, side=.78, deep=.3, snow=.45); v.on('CVSCRPCAR1')
    def paint(c):
        wall = charred(c, CHAR, BROWN, 2, .8, (8.5, -8.3)); red = wall * (c.y < 0) * band(-1.9, 3.5, c.x, .06) * step(6.1, 6., c.z); c.lay(red, rgb(150, 44, 36) * (1 - .35 * step(.45, .7, cloud(c.P, .5, 12, 2)))[:, None])
        for x in (3.6, -1.9, -6.6): c.col = c.col * (1 - .6 * wall * step(2.5, 2.9, c.z) * np.exp(-((c.x - x) / .15) ** 2))[:, None]
        top = c.N[:, 2] > .8; c.col = c.col * (1 - .55 * top * (c.x < -8.4) * np.exp(-((np.maximum(np.abs(c.x + 10.9) - 1.9, np.abs(c.y) - 4.1)) / .15) ** 2))[:, None]          # the lid of the boot
        back = c.N[:, 0] < -.7; c.lay(back * band(3.5, 4.7, c.z, .1) * step(2.9, 3.1, np.abs(c.y)), rgb(128, 40, 34)); c.lay(back * band(2.9, 4.2, c.z, .1) * step(1.6, 1.4, np.abs(c.y)), rgb(150, 146, 130))
    tail = [(-13.4, 5., 2.9, 3.9, 5., .5), (-12.4, 5.7, 2.2, 4., 5.9, .6), (-8., 5.95, 2., 4.2, 6.2, .7), (4.2, 5.95, 2., 4.2, 6.1, .7)]; nose = [(4.2, 5.95, 2., 4.2, 6.1, .7), (11.2, 5.75, 2., 4.1, 5.5, .6), (13.4, 5.1, 2.3, 3.7, 4.6, .5)]
    v.add(body(tail), paint); [v.add(side(nose, s, 4.7), paint) for s in (1, -1)]
    def front(c):
        charred(c, CHAR, BROWN, 4, .6); ahead = c.N[:, 0] > .6; c.lay(ahead * band(2.9, 4.5, c.z, .08) * step(3.2, 3., np.abs(c.y)), BLACK); c.col = c.col * (1 + 2.2 * ahead * band(3., 4.4, c.z, .05) * (np.abs(c.y) < 3) * (np.abs((c.y / .75) % 1 - .5) < .16))[:, None]
        c.lay(ahead * band(2.9, 4.4, c.z, .1) * band(3.35, 4.75, np.abs(c.y), .1), rgb(240, 236, 214) * 1.2)
    v.add(solid([[(x, y, z) for y, z in ((-5., 2.3), (5., 2.3), (4.8, 4.8 + u), (-4.8, 4.8 + u))] for x, u in ((12.5, .2), (13.7, -.1))], .2), front)
    bar = lambda c: (c.lay(c.all, rgb(186, 194, 194)), worn(c, c.all, BROWN, 3, .5, .8)); v.add(solid([[(13.5, -5.5, z), (14.2, -5., z), (14.2, 5., z), (13.5, 5.5, z)] for z in (2., 3.)], .15), bar); v.add(solid([[(-13.2, -5.5, z), (-13.9, -5., z), (-13.9, 5., z), (-13.2, 5.5, z)] for z in (2.2, 3.1)], .15), bar)
    # the engine fills its bay up to the wings: a car without its bonnet, and no open box
    iron = lambda k: lambda c: (c.lay(c.all, k * (1 + .5 * (cloud(c.P, .6, 7, 2)[:, None] - .5))), c.__setattr__('rough', np.full(len(c.a), .7)))
    def bay(c): charred(c, rgb(44, 45, 44), rgb(74, 54, 42), 17, .5); c.col = c.col * (1 - .45 * np.maximum(np.exp(-((np.abs(c.y) - 2.7) / .3) ** 2), np.exp(-((c.x - 11.) / .25) ** 2)))[:, None]
    v.add(solid([[(x, -4.9, 2.3), (x, 4.9, 2.3), (x, 4.9, z), (x, -4.9, z)] for x, z in ((4.2, 5.5), (11.2, 5.), (12.8, 4.5))], .15), bay); v.add(solid([[(x, -w, 4.6), (x, w, 4.6), (x, w * .8, z), (x, -w * .8, z)] for x, w, z in ((5.4, 2.1, 6.1), (10.6, 1.9, 5.6))], .2), iron(rgb(104, 104, 98)))
    def covers(c): iron(rgb(126, 126, 120))(c); c.col = c.col * (1 - .4 * (np.abs((c.a / .9) % 1 - .5) < .14))[:, None]
    v.add(block(4.6, .9, .5, .15), covers, [put((8., y, 5.75), turned(('y', 5))) for y in (-1.15, 1.15)]); v.round([(0, 1.15), (.55, 1.15), (.65, .5), (.65, 0)], put((7.6, 0, 5.9), UP), iron(rgb(74, 70, 66)), 9, .1)
    v.add(block(.7, 7.4, .5, .1), iron(rgb(106, 106, 100)), put((11.5, 0, 4.9))); v.add(block(1.7, 1.5, .7, .12), iron(rgb(64, 70, 76)), put((6., 3.7, 5.2))); v.add(block(1.9, 1.3, .6, .12), iron(rgb(110, 112, 104)), put((6.2, -3.7, 5.2)))
    for path in ([(11.4, -2.4, 5.1), (9.6, -3.3, 5.5), (7.2, -3., 5.7), (5., -2., 5.9)], [(11.3, 2.9, 5.1), (9.2, 3.5, 5.5), (7., 3.1, 5.6)], [(4.6, -3.4, 5.7), (4.9, 0, 6.2), (4.6, 3.4, 5.7)]): v.tube(path, .25, rgb(20, 20, 20), 4)
    # the cabin: dark glass, its pillars, a roof with rust
    ring = lambda x0, x1, y, z: [(x1, y, z), (x0, y, z), (x0, -y, z), (x1, -y, z)]
    def glass(c):
        ahead = c.N[:, 0] > .3; c.lay(c.all, rgb(40, 46, 46)); c.lay(.5 * step(.45, .7, cloud(c.P, .3, 9, 2)), rgb(74, 74, 68)); c.rough[:] = .35; crazed(c, ahead, c.y, c.z * 1.5, [(-1.7, 10.6, 4.2)], .09)
        hole = (c.N[:, 0] < -.3); c.lay(hole, rgb(14, 13, 13)); c.lay(hole * step(-.1, .1, .55 + .8 * np.abs(((c.y * .9 + .2 * np.sin(c.y * 3)) % 1.7) - .85) - np.minimum(c.z - 6.1, 9. - np.abs(c.y) * 1.72)), rgb(104, 116, 112))
    v.add(solid([ring(-8.2, 4.4, 5.3, 5.9), ring(-5.5, 1.1, 4.35, 8.3)], .15), glass)
    def roof(c): charred(c, rgb(84, 86, 82), rgb(104, 72, 52), 21, .7); c.lay(.6 * step(.5, .7, cloud(c.P, .3, 33, 2)), BLACK)
    v.add(solid([ring(-5.9, 1.4, 4.55, 8.05), ring(-5.3, .7, 4.1, 8.7)], .22), roof)
    rod(v, [q for s in (1, -1) for q in (((4.3, s * 5.2, 5.9), (1.1, s * 4.4, 8.3)), ((-2., s * 5.3, 5.9), (-2.2, s * 4.45, 8.3)), ((-8.2, s * 5.2, 5.9), (-5.6, s * 4.4, 8.3)))], .34, lambda c: charred(c, CHAR, BROWN, 8))
    tyres(v, [(8.5, 2.1), (-8.3, 2.1)], 2.1, 1.3, 4.7, wheel); return v

def hulk():
    """What a fire leaves in a match: a low, flat sports car, black, its bonnet up, its windows empty so that one sees through, its seats down to their frames."""
    v = Thing(size=256, side=.8, rim=.03, bright=.72, snow=.45); v.on('CVCARWRECK'); soot = lambda seed, arches=(): lambda c: charred(c, rgb(36, 35, 36), rgb(66, 47, 38), seed, .5, arches, 1.25, -1.15)
    tail = [(-10.3, 3.4, -.5, .5, 1.3, .3), (-9.4, 3.9, -1., .4, 1.6, .4), (-5.4, 4.15, -1.2, .3, 1.35, .5)]; sill = [(-5.4, 4.15, -1.2, .1, 1.1, .35), (2.6, 4.15, -1.2, .1, 1., .35)]; nose = [(2.6, 4.15, -1.2, .1, 1., .4), (6.6, 3.9, -1.2, -.1, .5, .4), (8.9, 3.3, -.9, -.5, -.1, .3)]
    v.add(body(tail), soot(3, (-6.5,))); [v.add(side(sill, s, 3.3), soot(5)) for s in (1, -1)]; [v.add(side(nose, s, 2.8), soot(7, (5.4,))) for s in (1, -1)]; v.add(block(1.3, 6., 1., .2), soot(8), put((8., 0, -1.)))
    v.add(block(14.5, 6.8, .3, 0.), rgb(24, 22, 21), put((1.2, 0, -1.3))); v.add(block(2.8, 2.6, 1.3, .25), rgb(86, 70, 58), put((5.2, 0, -1.1)))
    v.add(block(1., 7., .6, .12), soot(9), put((1.8, 0, .4)))
    for y in (1.6, -1.6): v.add(block(.4, 2., 2., .1, .1), rgb(84, 62, 48), put((-3.2, y, -1.), turned(('y', -14)))); v.add(block(2., 2., .4, .1), rgb(66, 50, 42), put((-1.8, y, -.9)))
    v.add(solid([[(x, y, 2.35) for x, y in ((-4.9, 2.9), (-4.9, -2.9), (-.6, -2.7), (-.6, 2.7))], [(x, y, 2.75) for x, y in ((-4.5, 2.5), (-4.5, -2.5), (-.9, -2.3), (-.9, 2.3))]], .15), soot(11))
    rod(v, [q for s in (1, -1) for q in (((2.4, s * 3.5, .9), (-.7, s * 2.7, 2.45)), ((-2.6, s * 3.6, 1.), (-2.7, s * 2.8, 2.45)), ((-6.6, s * 3.4, 1.4), (-4.7, s * 2.8, 2.45)))], .24, soot(13))
    v.add(block(4.9, 5.9, .25, .06), soot(15), put((3., 0, .75), turned(('y', -40))) @ put((2.5, 0, 0)))
    tyres(v, [(5.4, -1.15), (-6.5, -1.15)], .98, .8, 3.35, lambda c: (wheel(c), c.__setattr__('col', c.col * .8))); return v

def pickup():
    """A pickup that burnt out where it stood, down on its rims: grey ash on all that lies flat, rust on its doors, its bonnet flung up, and rubble of its load in the open bed. Its nose looks towards -X."""
    v = Thing(size=256, side=.8, deep=.36, rim=.1, bright=1.36, snow=.3); v.on('PMBRNTTRK'); ASHEN, NAVY = rgb(176, 168, 150), rgb(52, 56, 64)
    def skin(seed, rusty=.55, ashen=.8, arch=True):
        def paint(c):
            wall = charred(c, NAVY, BROWN, seed, rusty); flat = step(.55, .85, c.N[:, 2]); c.lay(ashen * flat * step(.4, .54, cloud(c.P, .3, seed + 2, 3)), ASHEN); c.lay(.85 * wall * step(.46, .56, cloud(c.P * V(.8, 1, .7), .34, seed + 7, 3)), ASHEN * .92); c.lay(.5 * wall * step(1.6, .5, c.z), rgb(96, 74, 56))
            if arch:
                for x in (8.1, -8.4): c.lay(wall * step(2.75, 2.5, np.hypot(c.x - x, c.z - 1.5)), BLACK)
        return paint
    def doors(c):
        skin(5)(c); wall = np.abs(c.N[:, 1]) > .6
        c.lay(.8 * wall * step(1.5, .3, np.hypot((c.x + 2.6) / 1.5, c.z - 2.6) + .8 * (cloud(c.P, .7, 9, 2) - .5)), rgb(122, 66, 50))          # where the fire was hottest the door is bare and has rusted red
        for x in (.9, -5.4): c.col = c.col * (1 - .6 * wall * np.exp(-((c.x - x) / .15) ** 2))[:, None]
    # built with its nose ahead and turned round at the end, so what is painted by its place has the other sign
    bed = [(-12.9, 5.1, .3, 2.6, 5.1, .3), (-1., 5.3, .2, 2.6, 5.2, .3)]; cab = [(-1., 5.3, .2, 2.6, 5.2, .3), (6.4, 5.3, .2, 2.6, 5.1, .4)]; nose = [(6.4, 5.3, .2, 2.6, 5.1, .4), (11.2, 5.1, .3, 2.5, 4.3, .4), (12.7, 4.5, .6, 2.3, 3.6, .4)]
    [v.add(side(bed, s, 4.55), skin(3)) for s in (1, -1)]; v.add(body(cab), doors); [v.add(side(nose, s, 4.1), skin(7)) for s in (1, -1)]
    v.add(block(.7, 9.6, 4.6, .15), skin(9, arch=False), put((-12.5, 0, .4), turned(('y', -4)))); v.add(block(11.6, 9.4, 1.9, .05), skin(11, .3, .9, False), put((-6.9, 0, 0)))
    def front(c): skin(13, arch=False)(c); ahead = c.N[:, 0] < -.6; c.lay(ahead * band(1.5, 3., c.z, .1) * (np.abs(c.y) < 4.), BLACK); c.col = c.col * (1 + 1.6 * ahead * band(1.6, 2.9, c.z, .05) * (np.abs(c.y) < 2.5) * (np.abs((c.y / .8) % 1 - .5) < .15))[:, None]
    v.add(solid([[(x, y, z) for y, z in ((-4.3, .5), (4.3, .5), (4.1, 3.3 + u), (-4.1, 3.3 + u))] for x, u in ((11.7, .4), (12.9, 0.))], .2), front); v.add(block(5.4, 8.4, 1.6, .05), lambda c: c.lay(c.all, BLACK), put((9., 0, .2)))
    iron = lambda k, seed: lambda c: (c.lay(c.all, k * (1 + .6 * (cloud(c.P, .6, seed, 2)[:, None] - .5))), c.lay(.6 * step(.5, .8, c.N[:, 2]) * step(.45, .6, cloud(c.P, .6, seed + 4, 2)), ASHEN * .9))
    v.add(block(3.9, 3.2, 1.9, .3, .3), iron(rgb(76, 66, 60), 4), put((9., 0, 1.7))); v.round([(0, 1.05), (.5, 1.05), (.6, 0)], put((8.6, 0, 3.6), UP), iron(rgb(92, 80, 70), 6), 8, .1); v.add(block(1.2, 1.5, 1.4, .15), iron(rgb(60, 58, 58), 8), put((9.6, 2.9, 1.7)))
    # the cabin: empty black windows between its posts, a roof of ash
    ring = lambda x0, x1, y, z: [(x1, y, z), (x0, y, z), (x0, -y, z), (x1, -y, z)]
    def holes(c): c.lay(c.all, rgb(16, 15, 15)); c.lay(.5 * step(6., 5.2, c.z), rgb(66, 54, 46)); c.rough[:] = .9
    v.add(solid([ring(-.7, 6.2, 4.75, 5.), ring(.5, 3.9, 3.95, 7.2)], .12), holes); v.add(solid([ring(.2, 4.2, 4.15, 7.), ring(.6, 3.7, 3.7, 7.55)], .2), lambda c: (skin(17, .4, 1., False)(c), c.lay(.85 * step(.5, .6, cloud(c.P, .45, 41, 3)), NAVY)))
    rod(v, [q for s in (1, -1) for q in (((6.2, s * 4.75, 5.), (4., s * 3.95, 7.2)), ((2.3, s * 4.8, 5.), (2.2, s * 3.95, 7.2)), ((-.7, s * 4.75, 5.), (.4, s * 3.95, 7.2)))] + [((6.3, 0, 5.05), (4., 0, 7.25))], .3, skin(19, .4, .3, False))
    v.add(solid([[(6.9, -4.1, 4.7 + u), (6.9, 4.1, 4.7 + u), (11.6, 3.8, 8.6 + u), (11.6, -3.8, 8.6 + u)] for u in (0, .28)], .08), skin(23, .35, 1., False))
    for i, (x, y, z, a, b, c_, turn) in enumerate(((-4.2, 2., 1.8, 3.2, 2.6, 1.5, 20), (-8.6, -1.6, 1.8, 3.6, 2.2, 1.1, -35), (-5.1, -2.6, 1.8, 2.2, 2.2, 1.9, 8), (-10., 2.4, 1.8, 2.4, 3., 1.2, 60))): v.add(block(a, b, c_, .25, .2), iron(rgb(104, 96, 88) if i % 2 else rgb(70, 64, 60), 30 + i), put((x, y, z), turned(('z', turn), ('x', 9 * (-1) ** i))))
    for p in v.pieces: p.places = [put((0, 0, 0), turned(('z', 180))) @ M for M in p.places]
    return v

ALL = {'cvscrpcar1': scrap, 'cvcarhulk': hulk, 'pmbrnttrk': pickup}
