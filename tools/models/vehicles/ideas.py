# Finds with a story, one thing for one kind of vehicle (the page of ideas, 2 January 2027; the letter i): an armchair behind four barrels, a nest on a radar, a sunflower that somebody has spared. Each only adds to a vehicle. The unit is known at once from
# where one plays, and nothing here looks like a sign that it is busy, stunned, unmanned or hidden. None of it wears the army's colour or stands before it.
from vehicles.finds import *

def ball(v, at, r, paint, M=np.eye(4), cols=7, **k):
    """An ellipsoid about the X of M: its middle, its half axes along and across."""
    a = np.linspace(-90, 90, 6); v.round([(r[0] * math.sin(math.radians(q)), max(r[1] * math.cos(math.radians(q)), 0)) for q in a], put(at) @ M, paint, cols, w=0, **k)
def limb(v, path, r, paint, cols=5): v.tube(path, r, paint, cols, fine=.7)


def armchair(v, hurt=False):
    """The gunner of the plain Quad cannon sits deep in an armchair from somebody's living room, with wings, big faded flowers and a fringe, on a shelf behind the box of his mount, and turns round with his four barrels. Not on the mounts that scrap brings: there is no room behind them."""
    from vehicles import quadcannon as quad
    CREAM, FLOWER, DEEP = rgb(232, 214, 174) * 1.25, rgb(166, 112, 78) * 1.15, rgb(112, 74, 52)
    def cloth_(c):
        c.lay(c.all, CREAM); u, w = [np.where(np.abs(c.N[:, 2]) > .6, c.x, c.z), np.where(np.abs(c.N[:, 1]) > .6, c.x, c.y)]; p, q = u / 1.25, w / 1.25; i = np.floor(q); p = p + .5 * (i % 2); a, b = (p % 1 - .5) * 1.25, (q % 1 - .5) * 1.25; d, t = np.hypot(a, b), np.arctan2(b, a)
        c.lay(step(.03, -.03, d - .36 - .1 * np.cos(5 * t)) * .8, FLOWER); c.lay(step(.14, .09, d) * .9, DEEP); c.col = c.col * (.86 + .26 * cloud(c.P, .8, 31, 2))[:, None]; c.lay(.5 * np.exp(-(c.edge / .12) ** 2), DEEP); c.bare = c.all * .5; c.lies -= .6
    def fringe(c): c.lay(c.all, DEEP * 1.2); c.lay(step(.2, .3, np.abs((c.x + c.y) / .3 % 1 - .5)) * .8, CREAM)
    v.on('TURRET', turns=True, lean=quad.leaning(quad.RING, hurt), set='one'); shelf = lambda c: (c.lay(c.all, quad.IRON * .8), c.lay(.5 * step(.5, .7, cloud(c.P, .6, 8, 2)), quad.RUSTY))
    with choice(v, 'i:1/25'):
        v.box((-13.2, -9.3), (-2.1, 2.1), (10.7, 11), shelf, w=.05); v.tube([(-12.8, 0, 10.7), (-10.3, 0, 8.6)], .28, shelf, 4, fine=.5)
        v.box((-13, -10.5), (-1.95, 1.95), (11, 11.35), fringe, w=0); v.box((-12.9, -10.45), (-1.5, 1.5), (11.3, 12.6), cloth_, w=.22)          # seat
        v.hull([(-13.15, 12.1), (-12.35, 12.3), (-12.5, 15.4), (-12.8, 16.1), (-13.15, 15.9)], 1.95, cloth_, w=.24)          # back
        for s in (1, -1):
            v.round([(0, .0), (.02, .5), (2.5, .5), (2.55, .0)], put((-12.9, s * 1.72, 13.25)), cloth_, 8, w=0); v.box((-12.9, -10.5), tuple(sorted((s * 1.4, s * 2.05))), (11.3, 13.2), cloth_, w=.12)          # arms, rolled at the top
            v.hull([(-12.6, 13.4), (-11.75, 13.5), (-11.7, 14.9), (-12.1, 15.6), (-12.6, 15.7)], tuple(sorted((s * 1.5, s * 2.0))), cloth_, w=.14)          # wings
        # who sits in it: leaning back, his hands on the arms, his boots on the shelf
        coat_, trousers, skin, shawl, boots = rgb(116, 100, 72), rgb(88, 82, 70), rgb(170, 122, 88), rgb(206, 196, 168), rgb(52, 46, 40)
        v.add(solid([[(-12.25, y, 12.6), (-11.35, y, 12.6), (-11.55, y * .95, 14.6), (-12.4, y * .95, 14.6)] for y in (-.85, .85)], .2), coat_)
        ball(v, (-11.95, 0, 15.25), (.55, .55), skin, cols=7); ball(v, (-12.08, 0, 15.45), (.62, .62), shawl, cols=7); v.round([(0, .78), (.35, .7), (.5, .45)], put((-12.02, 0, 14.5), UP), shawl, 8, w=0)
        for s in (1, -1):
            limb(v, [(-12.0, s * .85, 14.3), (-11.7, s * 1.5, 13.95), (-10.9, s * 1.65, 13.95)], [.34, .28, .24], coat_); ball(v, (-10.75, s * 1.65, 13.95), (.26, .22), skin, cols=5)
            limb(v, [(-11.6, s * .45, 12.95), (-10.35, s * .62, 13.1), (-10.1, s * .66, 12.2), (-9.95, s * .66, 11.3)], [.42, .38, .32, .26], trousers); v.box((-10.15, -9.4), tuple(sorted((s * .45, s * .9))), (11, 11.4), boots, w=.06)

def nest(v, hurt=False):
    """A big white bird has built its nest of thick sticks in the hollow of the aerial and turns round and round with it. When the van is hit it has flown, and the nest is left."""
    from vehicles import radarvan as van
    lean = put((8.2, 0, 17), turned(('y', -32), *((('x', 9), ('z', 6)) if hurt else ()))); at = (lean @ V(1.15, 2.35, -1.0, 1))[:3]; g = np.random.default_rng(6)
    def sticks(c): t = np.abs((np.arctan2(c.b, c.c) * 9 / np.pi + c.a * 2.2 + 3 * cloud(c.P, 1.2, 3, 2)) % 1 - .5) * 2; c.lay(c.all, mix(rgb(70, 52, 36), rgb(158, 128, 88), step(.25, .7, t))); c.col = c.col * (.8 + .4 * cloud(c.P, 1.6, 5, 2))[:, None]; c.lies -= .5
    v.on('RADAR', set='a')
    with choice(v, 'i:1/8'):
        v.round([(-.55, .5), (-.2, 1.25), (.15, 1.62), (.45, 1.55), (.5, 1.2), (.15, .8), (.1, 0)], put(at, UP), sticks, 11, w=0)
        for i in range(9): a = i * 2.4 + g.uniform(-.3, .3); p = V(math.cos(a), math.sin(a), 0); q = V(-p[1], p[0], 0); m = V(*at) + p * 1.35 + V(0, 0, g.uniform(-.15, .4)); d = q * g.uniform(.8, 1.15) + p * g.uniform(.1, .5) + V(0, 0, g.uniform(-.2, .3)); limb(v, [tuple(m - d), tuple(m + d)], .09, rgb(140, 110, 74), 3)
        if hurt: return
        white, black, red = rgb(240, 238, 230) * 1.15, rgb(34, 32, 32), rgb(216, 96, 50); B = put(V(*at) + V(0, 0, .95), turned(('z', 150)))
        def body_(c): c.lay(c.all, white); c.lay(step(-.5, -.75, c.a) * step(.2, .0, np.abs(c.b) - .7), black); c.bare = c.all * .6; c.lies -= 1
        v.round([(-1.35, 0), (-1.2, .2), (-.6, .6), (.1, .72), (.65, .5), (.95, .22)], B @ put(turn=turned(('y', 12))), body_, 8, w=0)
        neck = [(B @ V(*q, 1))[:3] for q in ((.75, 0, .05), (1.05, 0, .55), (.95, 0, 1.15), (1.15, 0, 1.55))]; limb(v, [tuple(q) for q in neck], [.3, .2, .17, .2], lambda c: (body_(c), c.lay(c.all, white)), 5); ball(v, tuple((B @ V(1.22, 0, 1.6, 1))[:3]), (.34, .27), white, cols=6)
        v.round([(0, .13), (1.05, .0)], B @ put((1.45, 0, 1.58), turned(('y', 18))), red, 5, w=0)

def sunflower(v):
    """Behind the cabin of the dozer a dented bucket with a tall sunflower and its clod of earth: dug out with care by a man who flattens everything else. Large dark disc, narrow yellow ring, so that it stays a flower also when the player is yellow."""
    s = Skin(v); x, y = -14.3, 4.75; z = s.far('z', x, y); v.on('CHASSIS'); zinc, leaf, earth = rgb(172, 178, 180), rgb(86, 124, 52), rgb(86, 62, 42); top = 16.1
    def pail(c): c.lay(c.all, zinc); c.col = c.col * (.82 + .32 * cloud(c.P, .8, 3, 2))[:, None]; c.lay(band(.9, 1.0, c.a, .03) + band(.3, .38, c.a, .03), zinc * .7); c.lies -= .6
    with choice(v, 'i:1/8'):
        v.round([(0, .0), (.02, .72), (.55, .82), (.62, .76), (1.45, .98), (1.52, 1.06), (1.55, .94), (1.3, .9), (1.32, 0)], put((x, y, z), turned(('y', -90), ('x', 3))), lambda c: (pail(c), c.lay(step(1.2, 1.26, c.a) * step(.93, .88, np.hypot(c.b, c.c)), earth)), 10, w=0)
        limb(v, [(x, y, z + 1.3), (x + .1, y + .05, z + 2.4), (x - .1, y + .15, top - .9), (x - .25, y + .35, top - .15)], .13, leaf * .9, 4)
        for side, h in ((1, .42), (-1, .6)): a = V(x, y, z + 1.3 + h * (top - z - 1.3)); v.add(soft(np.array([[a + V(.1 * k, side * q, .28 * math.sin(q * 2) - .1 * abs(k)) for k in (-3 * w_, 0, 3 * w_)] for q, w_ in ((.05, .2), (.5, 1), (1.0, .9), (1.45, .1))])), leaf)
        M = put((x - .3, y + .42, top - .1), turned(('y', -90), ('x', -38), ('y', -12)))          # it looks up and to the side
        def bloom(c): q, t = np.hypot(c.b, c.c), np.arctan2(c.c, c.b); up = step(.2, .6, c.LN[:, 0]); c.lay(c.all, leaf * .8); c.lay(up, rgb(238, 186, 40) * 1.15); c.lay(up * step(.3, .1, np.abs((t * 9 / np.pi) % 1 - .5)) * step(.8, .95, q) * .5, rgb(190, 124, 24)); c.lay(up * step(.92, .84, q), rgb(70, 44, 26)); c.lay(up * step(.45, .3, q) * .6, rgb(102, 72, 38)); c.bare = c.all; c.lies -= 1
        ring = [(0, r * math.cos(a), r * math.sin(a)) for i in range(18) for r, a in ((1.28 if i % 2 else 1.06, math.radians(i * 20)),)]; v.add(solid([[(h, b, c) for _, b, c in ring] for h in (-.06, .08)], 0), bloom, [M], fine=1.6); v.round([(0, .86), (.14, .8), (.2, 0)], M @ put((.06, 0, 0)), bloom, 10, w=0, fine=1.5)
