# The Microwave tank: a low pale hull of slanted plates on tracks, on it a drum whose whole top is a shining dish, and behind that a second one that stands upright and throws the waves forward.
from vehicles.service_parts import *

REPLACES, DAMAGED = 'avthundrblt', 'avthundrblt_d'
SHELL, SHELL_, MOSS, STONE = rgb(214, 205, 182), rgb(184, 178, 152), rgb(112, 108, 84), rgb(142, 138, 128)       # the plates, the deck, what is olive, the grey back of the dish
ROAD = [(x, 1.72) for x in (9.2, 5.5, 1.8, -1.9, -5.6, -9.3)]; IDLER, DRIVE = (11.2, 3.15, 1.0), (-11.6, 3.2, 1.05)
DRUM = [(3.1, 0), (1.3, -3.3), (-.9, -4.85), (-6.3, -4.85), (-8.1, -3.2), (-8.1, 3.2), (-6.3, 4.85), (-.9, 4.85), (1.3, 3.3)]          # a point in front, like a bow
DISH = [(4.3, 3.5), (2.2, 5.45), (-1.8, 5.45), (-4.3, 3.6), (-4.3, -3.6), (-1.8, -5.45), (2.2, -5.45), (4.3, -3.5)]          # the upright one: up, to the left
BROWN = rgb(132, 92, 50)
def octagon(a, b, cut): return [(a, b - cut), (a - cut, b), (cut - a, b), (-a, b - cut), (-a, cut - b), (cut - a, -b), (a - cut, -b), (a, cut - b)]

def make(hurt=False):
    main, moss = coat(SHELL, SHELL * 1.08, SHELL * .86), coat(MOSS, MOSS * 1.25, MOSS * .8)
    v = Vehicle(main); v.shift = -.8; v.look['side'] = .46; v.look['bright'] = .8 if hurt else .97; v.look['rim'] = .1; v.look.update(pitch=1.15, links=6); body = 'CHASSIS' if hurt else 'BOX01'
    BURNT, SOOTED = [], []
    if hurt:
        v.fires = [(5.6, 2.6, 8.4, 2.8), (-11, -4, 7, 2.4), (-9.2, -4.6, 16, 3), (11.5, -6, 6, 2.2), (.6, 3.4, 9.6, 2.2), (-8, 7.4, 6.6, 2)]; BURNT = [((12, -5.4, 7), 2.6, 21), ((5.2, 5.6, 7.7), 2.0, 24), ((-10.6, -4.6, 7.6), 2.7, 27), ((-.4, 3.9, 9), 1.9, 30), ((-11, 7, 6.7), 1.6, 33), ((3.4, -7.4, 6.7), 2.3, 36)]; SOOTED = [((-8.9, -1.9, 15.4), 2.2, 41), ((-8.1, 3.1, 12), 1.5, 44), ((-3.4, -1.7, 10), 1.7, 47), ((-1.4, 2.3, 10), 1.0, 50)]
    # The hull: a dark foot between and over the tracks, on it slanted plates all round, a flat deck
    v.on(body); EDGES = [(14.35, 6.9), (12.9, 8.2), (-11.85, 8.2), (-13.95, 6.15), (-13.95, -6.15), (-11.85, -8.2), (12.9, -8.2), (14.35, -6.9)]
    v.hull([(-13.3, 4.6), (-12.6, 1.9), (10.6, 1.9), (13, 4.2), (13, 4.6)], 4.9, UNDER, fine=.5)
    def ledge(c):          # broad and dark, before the plates and over the tracks: the foot on which the bow stands
        ahead = step(.5, .8, c.N[:, 0]); moss(c); worn(c, MOSS * 1.5, 0, .3, 13); c.col = c.col * (np.where(c.N[:, 2] < .5, 1.5, 1) * (1 - .42 * ahead))[:, None]; up = step(.5, .8, c.N[:, 2]); c.lay(up * step(.16, .3, c.edge) * .7, DARK); c.lay(np.exp(-((c.z - 5.55) / .16) ** 2) * (1 - up) * .7, MOSS * 1.7); c.bare = c.all
    v.stack(EDGES, [(4.0, 1.35), (4.5, .3), (5.5, 0), (5.86, .06), (5.86, .9)], ledge, w=.1)
    def plates(c):
        up = c.N[:, 2] > .97; main(c); c.lay(up * 1., camo(c, SHELL_, SHELL_ * 1.07, SHELL_ * .88, .16, 3, .8)); ways = [np.where(up, 9, c.x - 8.1), np.where(up, 9, c.x + 9.6), np.where(up, 9, c.x + 1.2)]
        rusty(c, ways + [np.where(up, np.abs(c.y) - 5.5, 9), np.where(up, c.x - 7.7, 9), np.where(up & (c.x > 7.7), c.y, 9)], .8); worn(c, SHELL * 1.1, .4, .12, 4, .22); c.lay(up * np.exp(-((c.edge - .22) / .11) ** 2) * .7, DARK)
        for d in ways: seam(c, 1. - up, d, .1, .85)
        seam(c, 1. * up, c.x - 7.7, .1); seam(c, 1. * up * (c.x > 7.7), c.y, .1); seam(c, 1. * up, c.x + 11, .1)
        rivets(c, [(x, s * 7.38, 6.35) for x in (-8, -4.8, -2.6, .4, 2.4, 6.6, 9.9) for s in (1, -1)] + [(s * 13.5, y, 6.35) for s in (1, -1) for y in (-4.6, -1.6, 1.6, 4.6)] + [(-11.8, y, 7.65) for y in (-4, -2, 0, 2, 4)], .27)
    v.stack(EDGES, [(5.7, .42), (5.95, .42), (7.66, 2.3)], lambda c: (plates(c), eaten(c, BURNT)), w=.11)
    def disc(c, q): dished(SHELL * 1.75, MOSS * 1.5)(c, q); c.spared = .6
    running(v, ('TREADSL', 'TREADSR'), [(x, z, 1.42) for x, z in ROAD] + [IDLER], DRIVE, (4.95, 8.1), disc)
    v.box((-14, -13.2), (-4.3, 4.3), (2.2, 4.3), lambda c: (c.lay(c.all, MOSS * .8), c.lay(step(.9, .97, np.abs(c.LN[:, 0])) * band(.25, .75, c.b / .8 % 1, .1) * step(.3, .4, c.edge), DARK * .5)))

    # On the deck: two square mouths for air, a slanted house with two grilles, boxes at both sides
    def mouth(c): main(c); k = step(.8, .95, c.LN[:, 2]); c.lay(k * step(.16, .24, c.edge), DARK * .45); c.lies -= k
    v.box((-.75, .75), (-.75, .75), (-.1, .16), mouth, at=[put((9.9, s * 3.9, 7.66)) for s in (1, -1)], w=.06)
    def house(c):
        moss(c); worn(c, MOSS * 1.7, .8, .2, 9); ahead = step(.3, .6, c.N[:, 0]); c.lay(ahead, SHELL * 1.15)
        for s in (1, -1):
            d = rounded(c.y, c.z, (s * 2.25 - 1.85, s * 2.25 + 1.85, 7.9, 8.85), .1); c.lay(ahead * step(.04, -.04, d), DARK * .35); c.lay(ahead * step(-.06, -.14, d) * band(.3, .66, (c.y - s * 2.25) / .52 % 1, .08), SHELL * 1.1)
        c.lies -= ahead
    v.hull([(7.05, 7.6), (6.5, 8.95), (6.05, 9.1), (3.7, 7.9), (3.7, 7.6)], 4.5, house)
    def crate(c): moss(c); worn(c, rgb(206, 200, 140), .8, .15, 15, wide=.4); seam(c, 1., np.abs(c.x + 6.7) - 1.5, .08, .7)
    v.add(solid([[(x, y, z) for y, z in ((5.3, 8.6), (6.6, 8.6), (8.3, 6.9), (8.3, 5.75), (5.3, 5.75))] for x in (-9.3, -4.1)]), crate, both=True)
    # The foot of the upright dish: a pale plate with bolts behind, ribs at both ends, and the two hinges on which it folds down
    def foot(c):
        moss(c); side = step(.5, .7, np.abs(c.N[:, 1])); behind = step(-.5, -.8, c.N[:, 0]); c.lay(behind, camo(c, STONE, STONE * 1.1, STONE * .84, .3, 12)); c.lay(side * band(.3, .7, (c.x + .35 * c.z) / .5 % 1, .1), DARK * .5); worn(c, MOSS * 1.7, .5 * (not hurt), .12, 11)
        seam(c, behind, c.z - 8.05, .1, .7); rivets(c, [(-10.28, y, 9) for y in (-3.85, -1.5, 0, 1.5, 3.85)], .2); evened(c, 2.1); c.lit = .3 * behind; c.spared = .75 * behind
    v.hull([(-10.1, 7.6), (-10.45, 9.8), (-10.1, 10.4), (-7.4, 10.4), (-7.2, 7.6)], 4.3, foot)
    def cheek(c): c.lay(c.all, camo(c, IRON * .5, IRON * .62, IRON * .4, .3, 13)); worn(c, IRON * 1.1, .9, 0, 14, .24); evened(c, 1.7); c.spared = .7
    def pin(c): c.lay(c.all, IRON * 1.1); q = np.hypot(c.b, c.c); c.lay(step(.26, .2, q), DARK * .7); evened(c, 1.5); c.bare = c.all; c.spared = .7
    for s in (1, -1):
        v.hull([(-11.5, 7.6), (-9.7, 7.6), (-9.7, 11), (-10.4, 11.5), (-11.15, 11.1), (-11.35, 10.3)], (s * 2.9 - .5, s * 2.9 + .5), cheek, w=.12)
        v.round([(-.75, 0), (-.75, .5), (.75, .5), (.75, 0)], put((-10.75, s * 2.9, 10.55), LEFT), pin, 10, w=.05)

    # The drum: dark neck, walls of pale plates with rust, a rim, and the lower dish sunk in its top
    v.round([(0, 4.6), (.7, 4.6), (.7, 0)], put((-2.7, 0, 7.5), UP), DARK, 20, fine=.3)
    low = octagon(3.9, 3.66, 1.35); beyond = lambda a, b, plan, k: (np.hypot(a, b) / reach(plan, np.arctan2(b, a)) - 1) * k          # how far outside of a pane
    def joined(c, on, d, out):
        """A pale rim with corners round such a pane: rust that has run out of the black joint and lies at its outer edge. d, out: how far from the joint, and from the edge."""
        near = np.minimum(np.abs(d), np.abs(out)); c.lay(on, camo(c, SHELL * 1.04, SHELL * 1.1, SHELL * .9, .3, 35)); c.lay(on * np.exp(-(near / .36) ** 2) * step(.44, .66, cloud(c.P, .38, 36, 2)) * .8, BROWN)
        c.lay(on * .45 * step(.6, .72, cloud(c.P, .45, 37, 2)), BROWN); c.lay(on * step(.16, .04, np.abs(out)) * .6, DARK); c.lay(on * step(.12, .0, d), DARK * .4); c.bare = np.maximum(c.bare, on)
    def wall(c):
        main(c); c.col = c.col * np.where(c.N[:, 2] < .5, 1.4, 1)[:, None]; rusty(c, (c.z - 8.1, c.z - 9.9), .8, 31); worn(c, SHELL * 1.2, .7, .05, 8); c.lay(.75 * step(1.15, .5, np.hypot((c.x - 2.3) / 2.2, (c.z - 9.7) / 1.1) + .9 * (cloud(c.P * V(1, 1, .5), .55, 39, 2) - .5)) * (c.N[:, 2] < .5), BROWN * 1.3); P = np.c_[np.array(DRUM), np.full(len(DRUM), 8.55)]
        rivets(c, [a + (b - a) * t for a, b in zip(P, np.roll(P, -1, 0)) for t in (np.arange(round(math.dist(a, b) / 1.35)) + .5) / round(math.dist(a, b) / 1.35)], .24)
        joined(c, step(.9, .97, c.N[:, 2]), beyond(c.x + 3, c.y, low, 3.8), c.edge)
        eaten(c, BURNT)
    v.stack(DRUM, [(7.95, 0), (9.95, .28), (10.25, .5)], wall, w=.07)
    def beak(c): main(c); rusty(c, (), .9, 38); evened(c, 1.25); rivets(c, [(1.75, y, 10.64) for y in (-.7, .7)], .2); c.lay(step(.0, .12, .12 - c.edge) * .5, BROWN)
    v.stack([(2.9, 0), (2.05, -1.5), (1.5, -1.5), (1.3, -.9), (1.3, .9), (1.5, 1.5), (2.05, 1.5)], [(10.1, 0), (10.64, .2)], beak, w=.07)          # the raised point of the bow
    at = put((-3, 0, 10.28))
    def scorched(plan, **a):
        skin = shimmering(plan, **a)
        def coat_(c): skin(c); eaten(c, SOOTED); q = np.hypot(c.a, c.b) / reach(plan, np.arctan2(c.b, c.a)); c.lay(step(.935, .955, q), DARK * .35); c.spared = .6          # the black joint between glass and rim
        return coat_
    def even(sheets, up, much=.85):
        """All of it looks nearly the same way, so that the light lies on it without a step."""
        for sh in sheets: sh.normal = unit(sh.normal * (1 - much) + unit(V(*up)) * much)
        return sheets
    v.add([face(np.c_[np.array(low), np.zeros(8)], V(0, 0, 1.))], scorched(low, k=.94, turn=.4), at=at, fine=1.2)

    # The upright dish: a long shell with eight corners that leans back; behind grey plates in a band of olive
    whole = cornered(DISH); high = whole                       # X of it goes up, Y to the left
    if hurt:                                                             # a corner is shot away
        way = np.linspace(0, 2 * np.pi, 72, endpoint=False); r = reach(whole, way); bite = [(-120, 1), (-110, .88), (-97, .62), (-84, .74), (-68, .45), (-52, .7), (-40, .5), (-26, .86), (-10, 1)]
        keep = [(w, q) for w, q in zip(way, r) if not -120 < (np.degrees(w) + 180) % 360 - 180 < -8] + [(w, k * reach(whole, np.array([w]))[0]) for d, k in bite for w in [np.radians(d) % (2 * np.pi)]]; keep = sorted(keep)[::1]; high = np.array([(q * np.cos(w), q * np.sin(w)) for i, (w, q) in enumerate(keep) if q < reach(whole, np.array([w]))[0] * .99 or i % 2 == 0])
    lean = np.radians(12); stand = put((-8.5, 0, 13.65), np.stack([V(-np.sin(lean), 0, np.cos(lean)), V(0, 1, 0), V(np.cos(lean), 0, np.sin(lean))], 1))
    def ring(k, c): return [(a * k, b * k, c + .4 * (1 - (a * k / 4.3) ** 2)) for a, b in high]          # bent: its middle stands forward
    def torn_(c): way = np.arctan2(c.b, c.a); return step(.97, .93, reach(high, way) / reach(whole, way)) if hurt else 0 * c.a
    def back(c):
        q = np.hypot(c.a, c.b) / reach(high, np.arctan2(c.b, c.a)); c.lay(c.all, camo(c, STONE, STONE * 1.12, STONE * .84, .28, 21)); upper = c.a > .7
        for on, tone in ((upper & (c.b > -1.2), 1.1), (upper & (c.b <= -1.2), .9), (~upper & (c.b < -.5), 1.16), (~upper & (c.b > 2.6), .88)): c.col = c.col * np.where(on, tone, 1)[:, None]
        for d in (c.a - .7, np.where(upper, c.b + 1.2, 9), np.where(upper, 9, c.b + .5), np.where(upper, 9, c.b - 2.6)): c.lay(.85 * np.exp(-(d / .1) ** 2), DARK)
        vent = rounded(c.a, c.b, (-2.3, .1, .05, 2.1), .12); c.lay(step(.24, .16, vent), STONE * 1.25); c.lay(step(.04, -.04, vent), DARK * .45); c.lay(step(-.06, -.12, vent) * band(.34, .7, c.a / .6 % 1, .1), STONE * .8)
        hatch = rounded(c.a, c.b, (-1.5, -.6, -2.5, -1.6), .1); c.lay(step(.2, .12, hatch), STONE * 1.3); c.lay(step(.04, -.04, hatch), DARK * .6)
        runs_ = np.exp(-((c.b - 1.1 - .5 * np.sin(c.a * 1.3)) / .55) ** 2) * step(-2.2, -2.5, c.a) + .8 * np.exp(-((c.b + 3.1) / .5) ** 2) * step(.6, .4, c.a) * step(-2.2, -.2, c.a) + .7 * np.exp(-((c.b - 2.4) / .6) ** 2) * step(.8, 1.2, c.a) * step(3.4, 1.4, c.a); c.lay(.6 * runs_, rgb(132, 92, 52))
        for p in [(2.9, y) for y in (-2.6, -.4, 1.4, 3.1)] + [(-2.9, y) for y in (-3.2, -1.1)]: d = np.hypot(c.a - p[0], c.b - p[1]); c.lay(step(.3, .22, d), DARK); c.lay(step(.17, .1, d), STONE * 1.2)
        c.lay(step(.9, .97, q) * .7, DARK); evened(c, 2.0); c.lit = .35 * c.all; c.spared = .5; c.bare = c.all
    def olive(c): moss(c); worn(c, MOSS * 1.6, 0, .2, 21); q = np.hypot(c.a, c.b) / reach(high, np.arctan2(c.b, c.a)); c.lay(step(.95, .99, q) * .7, MOSS * 2); c.lay(torn_(c) * step(.86, .93, q), NAKED); evened(c, 1.75); c.bare = c.all; c.spared = np.maximum(.35, .9 * torn_(c))
    def edge(c): main(c); c.lay(step(-.1, -.3, c.c - .4 * (1 - (c.a / 4.3) ** 2)) * .8, MOSS * 1.3); c.lay(torn_(c), mix(np.broadcast_to(NAKED, c.col.shape), DARK, .75 * step(.45, .6, cloud(c.P, 1.2, 8, 2)))); evened(c, 1.5); c.bare = c.all; c.spared = .9 * torn_(c)
    def front(c): q = np.hypot(c.a, c.b) / reach(high, np.arctan2(c.b, c.a)); joined(c, c.all, (q - .84) * 5, (1 - q) * 5); c.lay(torn_(c) * .6, CHAR); evened(c, 1.25)
    X = V(0, 0, 1); radial = np.array([unit(V(a, b, 0)) for a, b in high])
    v.add(hoop([ring(k, -1.1) for k in (.0, .3, .58, .8)], -X, True), back, at=stand); v.add(hoop([ring(.8, -1.1), ring(.9, -.9), ring(1, -.45)], radial - X), olive, at=stand); v.add(hoop([ring(1, -.45), ring(1, .2)], radial), edge, at=stand)
    v.add(hoop([ring(1, .2), ring(.84, .26)], X), front, at=stand)
    inner = [(a * .855, b * .855) for a, b in high]; pearl = bowl(inner, .08, 4, 72)          # nearly flat and close below its rim, or that one throws a hard shadow over it
    for sh in pearl: sh.at[:, 2] += .4 * (1 - (sh.at[:, 0] / 4.3) ** 2)
    v.add(even(pearl, (.62, -.1, .78), .9), scorched(inner, k=.86, turn=1.2, lit=1.), at=stand @ put((0, 0, .2)), fine=1.2)

    # Lamps, where the game has them
    lamp = lambda c: (c.lay(c.all, DARK), c.lay(step(.9, .97, c.LN[:, 0]) * step(.3, .24, np.hypot(c.b, c.c)), LIGHT * .6))
    v.on(body if hurt else 'PROJECTORGLOW09'); v.round([(-.3, .34), (.16, .34), (.2, .24), (.2, 0)], put((2.05, 0, 10.55), UP), lambda c: (c.lay(c.all, DARK), c.lay(step(.27, .2, np.hypot(c.b, c.c)), rgb(120, 126, 126))), 10, w=.03)
    if not hurt:
        for part, y in (('HEADLIGHT03', -3.05), ('HEADLIGHT04', 2.65)): v.on(part); v.round([(-.4, .34), (.1, .34), (.1, 0)], put((13.05, y, 4.35)), lamp, 10, w=.03)

    # In the army's colour: brows over the two front slots, a saddle over each side, the stern, armour on the drum, a pod before it
    v.on('HOUSECOLOR02' if hurt else 'HOUSECOLOR03')
    def brow(c): army(c); c.lay(step(.5, .8, c.LN[:, 0]), SHELL * 1.15); c.lay(step(.5, .8, c.LN[:, 0]) * step(.12, .18, c.edge), DARK * .35)
    for s in (1, -1): v.hull([(11.3, 7.3), (13.35, 6.5), (13.35, 7.42), (11.3, 7.98)], (s * 2.5 - 1.75, s * 2.5 + 1.75), brow, w=.1)
    v.on('HOUSECOLOR02')
    def horn(c): army(c); up = step(.7, .9, c.N[:, 2]); [c.lay(up * step(.03, -.03, rounded(c.x, np.abs(c.y), (3.45, 4.35, y, y + .24), .05)), DARK) for y in (6.5, 7.0, 7.5)]; seam(c, 1., np.where(up > .5, 9, c.z - 6.5), .08, .6); evened(c, 1.45)
    v.add(solid([[(x, y, z) for y, z in ((5.45, 7.45), (5.6, 8.0), (8.0, 8.5), (8.3, 8.25), (8.24, 6.0), (7.75, 5.6))] for x in (2.75, 4.95)], .1), horn, both=True)          # two wedges that stand off from the slope: the horns of its outline from the front
    v.add(solid([[(-13.6, s * y, 4.5), (-14.2, s * y, 5), (-14.2, s * y, 5.85), (-13.55, s * y, 6.45), (-13.2, s * y, 6.3), (-13.2, s * y, 4.5)] for s, y in ((1, 5.9), (-1, 5.9))], .08), bright(1.3))
    v.add(solid([[(x, y, z) for z, x0, y0 in ((4.5, .5, .5), (5, 0, 0), (5.85, 0, 0), (6.45, .55, .55), (6.3, .85, .85), (4.5, .85, .85)) for x, y in [(x1 + (x0 if k else x0 * .7), y1 - (y0 if not k else y0 * .7))]] for k, x1, y1 in ((1, -14.2, 6.05), (0, -12.1, 8.28))], .08), bright(1.3), both=True)
    v.on('HOUSECOLOR01')
    def armour_(c):
        army(c); side = step(.6, .8, np.abs(c.N[:, 1])); [c.lay(side * step(.05, -.05, np.abs(c.z - 9.75 - .55 * np.abs(c.x + 3.9 - i * .6 + .3) + .2) - .08) * step(.34, .28, np.abs(c.x + 3.9 - i * .6 + .3)), DARK) for i in range(3)]; seam(c, step(.5, .8, c.N[:, 2]), c.x + 2.6, .07, .55); seam(c, step(.5, .8, c.N[:, 2]), c.x + 4.9, .07, .55)
    v.add(solid([[(x - .9 * (z - 8.5) / 2.3 if i else x, y, z) for y, z in ((4.7, 8.45), (5.75, 8.45), (5.65, 10.2), (5.1, 10.78), (4.2, 10.78), (4.2, 9.9))] for i, x in ((0, -6.1), (1, -.6))]), armour_, both=True)
    v.round([(-1.4, 0), (-1.35, .55), (-.3, 1), (.9, .82), (1.2, .45), (1.2, 0)], put((1.5, -3.75, 9.3), turned(('z', -8))), lambda c: (army(c), c.lay(step(1.05, 1.12, c.a), DARK * .6)), 8, w=.06)
    return v

def various(hurt=False): from vehicles import brought, rank_finds; return brought.microwave(rank_finds.microwave(make(hurt), hurt), hurt)
