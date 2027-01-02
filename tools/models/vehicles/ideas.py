# Finds with a story, one thing for one kind of vehicle (the page of ideas, 2 January 2027; the letter i): an armchair behind four barrels, a nest on a radar, a sunflower that somebody has spared. Each only adds to a vehicle. The unit is known at once from
# where one plays, and nothing here looks like a sign that it is busy, stunned, unmanned or hidden. None of it wears the army's colour or stands before it.
from vehicles.finds import *

def ball(v, at, r, paint, M=np.eye(4), cols=7, **k):
    """An ellipsoid about the X of M: its middle, its half axes along and across."""
    a = np.linspace(-90, 90, 6); v.round([(r[0] * math.sin(math.radians(q)), max(r[1] * math.cos(math.radians(q)), 0)) for q in a], put(at) @ M, paint, cols, w=0, **k)
def limb(v, path, r, paint, cols=5): v.tube(path, r, paint, cols, fine=.7)


def armchair(v, hurt=False):
    """The gunner of the Quad cannon sits high in a fat wing chair from somebody's living room, pale with big flowers and a fringe, its back higher than his head, and turns round with his four barrels. It stands behind his mount, out of the way of the breeches, which swing down there when the guns rise, and so high that it passes
    over the roof of the cab; on the two mounts that scrap brings it stands on the box behind them."""
    from vehicles import quadcannon as quad
    PALE_, FLOWER, LEAF, DEEP = rgb(244, 232, 204) * 1.3, rgb(196, 84, 78) * 1.1, rgb(92, 128, 78), rgb(122, 70, 48)
    def cloth_(c):
        """Flowers as large as a head, a hand's breadth apart, so that they are still flowers from where one plays."""
        n = np.abs(c.LN); u = np.where(n[:, 1] > .7, c.a, c.b); w = np.where(n[:, 2] > .7, c.a, c.c); p, q = u / 2.0, w / 1.9; i = np.floor(q); p = p + .5 * (i % 2) + .2; a, b = (p % 1 - .5) * 2.0, (q % 1 - .5) * 1.9; d, t = np.hypot(a, b), np.arctan2(b, a) + i * 1.3
        c.lay(c.all, PALE_); c.lay(step(.08, -.02, np.abs(d - .86) - .1) * step(.1, .5, np.cos(3 * t + 1)), LEAF); c.lay(step(.04, -.04, d - .6 - .13 * np.cos(5 * t)), FLOWER); c.lay(step(.24, .17, d), rgb(246, 206, 96) * 1.1); c.col = c.col * (.92 + .16 * cloud(c.L, .8, 31, 2))[:, None]; c.lay(.35 * np.exp(-(c.edge / .12) ** 2), DEEP); c.bare = c.all * .5; c.lies -= .6
    def fringe(c): c.lay(c.all, DEEP * 1.2); c.lay(step(.2, .3, np.abs((c.a + c.b) / .42 % 1 - .5)) * .85, PALE_)
    def shelf(c): c.lay(c.all, quad.IRON * .8); c.lay(.5 * step(.5, .7, cloud(c.P, .6, 8, 2)), quad.RUSTY)
    def chair_(M, legs):
        n = len(v.pieces); box = lambda x, y, z, paint=cloth_, w=.2, **k: v.add(solid([[(x[1], y[1], q), (x[0], y[1], q), (x[0], y[0], q), (x[1], y[0], q)] for q in z], w), paint, M, **k)
        box((-4.2, -.3), (-3.05, 3.05), (0, .75), fringe, 0, fine=.6); box((-3.5, 0), (-2.1, 2.1), (.7, 2.3), w=.3)          # the seat
        dome = [(-2.75, .8), (2.75, .8), (2.95, 5.4), (2.3, 6.8), (1., 7.5), (-1., 7.5), (-2.3, 6.8), (-2.95, 5.4)]; v.add(solid([[(x - .11 * z, y, z) for y, z in dome] for x in (-4.1, -3.1)], .22), cloth_, M, fine=.72)          # its back
        for s in (1, -1):
            box((-3.9, -.5), tuple(sorted((s * 1.9, s * 3.1))), (.7, 2.7), w=0); v.round([(0, .8), (3.5, .8), (3.55, 0)], M @ put((-4.0, s * 2.5, 2.8)), cloth_, 7, w=0)          # arms, rolled at the top
            v.add(solid([[(x, y, z) for x, z in ((-3.9, 3.0), (-1.7, 3.3), (-1.6, 4.9), (-2.5, 6.3), (-4.3, 6.6))] for y in (s * 2.25, s * 3.05)], 0), cloth_, M, fine=.72)          # wings
        coat_, trousers, skin, shawl, boots = rgb(104, 88, 62), rgb(88, 82, 70), rgb(170, 122, 88), rgb(206, 196, 168), rgb(52, 46, 40); at = lambda *q: tuple((M @ V(*q, 1))[:3])          # who sits in it: leaning back, his hands on its arms
        v.add(solid([[(-2.9, y, 2.3), (-1.6, y, 2.3), (-1.9, y * .95, 4.6), (-3.1, y * .95, 4.6)] for y in (-.95, .95)], 0), coat_, M, fine=.5); ball(v, at(-2.45, 0, 5.35), (.62, .62), skin, cols=6, fine=.6); ball(v, at(-2.6, 0, 5.6), (.7, .7), shawl, cols=6, fine=.6)
        for s in (1, -1):
            limb(v, [at(-2.5, s * .95, 4.3), at(-2.1, s * 1.8, 3.9), at(-1.1, s * 2.3, 3.75)], [.4, .34, .3], coat_, 4)
            limb(v, [at(-1.7, s * .5, 2.65), at(.05, s * .7, 2.75), at(.45, s * .75, 1.6), at(.5, s * .75, legs)], [.48, .44, .36, .3], trousers, 4); v.add(solid([[(.95, s * .75 + .28, z), (.2, s * .75 + .28, z), (.2, s * .75 - .28, z), (.95, s * .75 - .28, z)] for z in (legs - .35, legs + .05)], 0), boots, M, fine=.5)
        for sh in {id(sh): sh for p in v.pieces[n:] for sh in p.sheets}.values(): sh.normal = unit(sh.normal * .62 + V(0, 0, .38))          # so that its back is no black board on the side away from the sun
    with choice(v, 'i:1/25'):
        v.on('TURRET', turns=True, lean=quad.leaning(quad.RING, hurt), set='one'); M = put((-10.9, 0, 11.5)); v.box((-15.2, -9.3), (-2.6, 2.6), (11.15, 11.5), shelf, w=.05); [v.tube([(-14.6, y, 11.15), (-10.3, y, 8.4)], .3, shelf, 4, fine=.5) for y in (-1.8, 1.8)]; chair_(M, .0)
        v.on(('OBJECT01', 'OBJECT02'), turns=True, lean=quad.leaning(quad.RING2, hurt), ring=quad.RING2, set=('two', 'three')); v.box((-16.0, -11.1), (-2.6, 2.6), (15.5, 15.75), shelf, w=.05); chair_(put((-11.05, 0, 15.75)), 2.5)

def nest(v, hurt=False):
    """A big white bird has built its nest of thick pale sticks on the upper edge of the aerial, half as broad as that is, stands in it on long red legs, and turns round and round with it (the owner's side, 2 January 2027: as large as this, or only its maker finds it). When the van is hit it has flown, and the nest is left."""
    at, g = V(7.5, 0, 19.55), np.random.default_rng(6); tip = put(at, turned(('x', 7), ('z', 5)) if hurt else None)
    def sticks(c): t = np.abs((np.arctan2(c.b, c.c) * 9 / np.pi + c.a * 2.2 + 3 * cloud(c.P, .8, 3, 2)) % 1 - .5) * 2; c.lay(c.all, mix(rgb(96, 72, 48), rgb(214, 190, 146), step(.3, .6, t))); c.col = c.col * (.8 + .4 * cloud(c.P, 1.2, 5, 2))[:, None]; c.lies -= .5; c.lay(step(1.5, 1.2, np.hypot(c.b, c.c)) * step(.2, .0, c.a) * .5, rgb(84, 62, 42))
    v.on('RADAR', set='a')
    with choice(v, 'i:1/8'):
        v.round([(-.95, .7), (-.5, 2.0), (.1, 2.75), (.6, 2.7), (.75, 2.2), (.2, 1.5), (.1, 0)], tip @ put(turn=UP), sticks, 13, w=0)
        for i in range(20): a = i * 2.4 + g.uniform(-.3, .3); p = V(math.cos(a), math.sin(a), 0); q = V(-p[1], p[0], 0); m = p * g.uniform(2.0, 2.5) + V(0, 0, g.uniform(-.45, .75)); d = q * g.uniform(1.2, 1.9) + p * g.uniform(.3, 1.2) + V(0, 0, g.uniform(-.25, .5)); v.tube([tuple(m - d), tuple(m + d)], .15, rgb(224, 202, 160) * g.uniform(.8, 1.05), 3, at=tip, fine=.5)
        if hurt: return
        white, black, red = rgb(246, 244, 238) * 1.2, rgb(30, 28, 28), rgb(232, 84, 40); B = put(at + V(-.2, 0, 2.55), turned(('z', 160)))
        def body_(c): c.lay(c.all, white); c.lay(step(-.7, -1.0, c.a + .25 * np.abs(c.b)) * step(-.5, -.1, c.c + .1), black); c.bare = c.all * .8; c.lies -= 1
        v.round([(-2.3, 0), (-2.0, .32), (-1.0, .95), (.2, 1.15), (1.1, .8), (1.6, .36)], B @ put(turn=turned(('y', 14))), body_, 9, w=0)
        limb(v, [(B @ V(*q, 1))[:3] for q in ((1.25, 0, .1), (1.85, 0, .9), (1.75, 0, 1.8), (2.05, 0, 2.5))], [.5, .33, .28, .34], white, 6); ball(v, tuple((B @ V(2.15, 0, 2.6, 1))[:3]), (.56, .45), white, put(turn=B[:3, :3]), cols=6); v.round([(0, .24), (1.9, .0)], B @ put((2.5, 0, 2.58), turned(('y', 20))), red, 5, w=0)
        for s in (1, -1): limb(v, [(B @ V(*q, 1))[:3] for q in ((-.1, s * .4, -.7), (.15, s * .45, -1.5), (0, s * .45, -2.3))], .15, red, 4)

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
