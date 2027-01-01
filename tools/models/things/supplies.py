# The supplies that everybody fights for: the large dock with its rows of goods, and the small pile. The game takes the goods away one after the other, those with the highest number first.
from things.things import *

STEEL_BLUE, LEAF, TEAL, LILAC, SIGNAL = rgb(122, 138, 138), rgb(84, 102, 70), rgb(92, 146, 140), rgb(118, 120, 146), rgb(216, 176, 54)
BRICK, SEA = rgb(182, 104, 86), rgb(92, 140, 164)
FLOOR, JOINT, KERB_RED, KERB_WHITE = rgb(142, 122, 106), rgb(100, 86, 76), rgb(168, 70, 52), rgb(204, 194, 180)

def goods(k):
    """One kind of goods: (how long, how wide, how high, its edges, its paint). Round ones have no edges."""
    a, b, c = {'cross': (9.6, 7.8, 6.2), 'boards': (9.8, 7.6, 6.), 'green': (8.6, 7.6, 6.4), 'steel': (7.4, 7.4, 7.3), 'lilac': (9., 6.6, 5.4), 'small': (5., 4.4, 3.7)}[k]; h = (a / 2, b / 2, c / 2)
    return a, b, c, {'cross': timber(h, rgb(130, 112, 66), rgb(158, 140, 90), .95, 1.6, 2, 1), 'boards': timber(h, rgb(118, 96, 56), rgb(150, 126, 80), .8, 1.25, 0, 4), 'green': timber(h, LEAF, LEAF * 1.2, .85, 1.5, 0, 6), 'steel': sheet_metal(h, STEEL_BLUE, STEEL_BLUE * 1.15, .95, 0, 2, SIGNAL), 'lilac': sheet_metal(h, LILAC, LILAC * 1.15, .7, 1.5, 3), 'small': timber(h, rgb(150, 126, 84), PALE_WOOD * .96, .6, 1.2, 0, 8)}[k]

def stock(v, k, names, places):
    """Goods of one kind, each with its own name of a part and its own place: (x, y, z, turn)."""
    at = [put((x, y, z), turned(('z', t))) for x, y, z, t in places]
    if k == 'drum': v.each(names, v.round, [(0, 2.2), (7., 2.2), (7., 2.02), (6.7, 1.95), (6.7, 0)], [M @ put((0, 0, 0), UP) for M in at], drum(TEAL, TEAL * 1.25, 7), 9, 0.)
    else: a, b, c, paint = goods(k); v.each(names, v.add, block(a, b, c, .3), paint, at)

def drum(body, lid, high, ring=None):
    """A steel drum: two ribs, a pale rim, and a lid with two bungs."""
    def skin(c):
        q = np.hypot(c.b, c.c); top = c.LN[:, 0] > .7; c.lay(c.all, body * (1 + .12 * (cloud(c.L, .5, 3, 2)[:, None] - .5))); c.col = c.col * (1 + .28 * np.exp(-((np.abs(c.a / high - .5) - .16) / .035) ** 2) - .26 * np.exp(-((np.abs(c.a / high - .5) - .215) / .03) ** 2))[:, None]
        if ring is not None: c.lay(band(high * .42, high * .58, c.a, .06) * ~top, ring)
        c.lay(top * (q < q.max() * .99), lid); c.col = c.col * (1 - .4 * top * np.exp(-((q - q.max() * .8) / .14) ** 2))[:, None]; c.lay(step(c.a.max() - .35, c.a.max() - .2, c.a) * ~top, lid * 1.1)
        for x, y, r in ((.45, .1, .36), (-.5, -.15, .22)): c.lay(top * step(r + .06, r - .04, np.hypot(c.b / q.max() - x, c.c / q.max() - y) * q.max()), body * .4)
        c.rough[:] = .55
    return skin

def small_pile():
    """Eight boxes and a drum round a large one, with a small one on top, which goes first."""
    v = Thing(size=512, loose=True, snow=.3, bright=.9)
    for k, part, *at in (('cross', 'SUP08', .1, .6, 0, 7), ('small', 'SUP07', -.6, .5, 5.3, -18), ('cross', 'SUP01', -7.9, -4.5, 0, 24), ('steel', 'SUP02', -.5, -7.4, 0, 6), ('green', 'SUP03', 7.4, -4.3, 0, -28), ('drum', 'SUP04', -8.3, 2.5, 0, 0), ('boards', 'SUP05', 6.4, 6.1, 0, 33), ('boards', 'SUP06', -4.1, 8.7, 0, -12)):
        s = {'SUP08': (1.04, .93), 'SUP01': (.66, .9), 'SUP02': (.92, .92), 'SUP03': (.84, .76), 'SUP05': (.82, .8), 'SUP06': (.84, .7)}.get(part); n = len(v.pieces); stock(v, k, [part], [at])
        if s: v.pieces[n].places = [M @ np.diag([s[0], s[0], s[1], 1.]) for M in v.pieces[n].places]
    return v

def dock_goods():
    """What lies on the dock: two rows of long containers with crates on them, and crates and drums in lines to both sides. The middle goes last, so the heap shrinks from its rim, and what lies on top goes before what carries it."""
    v = Thing(size=512, loose=True, snow=.3); g = np.random.default_rng(12); low, rows = 5.5, []; kinds = g.permutation(['cross'] * 8 + ['boards'] * 10 + ['green'] * 9 + ['steel'] * 5 + ['drum'] * 6 + ['lilac'] * 2)
    def put_(k, x, y, z, turn): rows.append((z > low, np.hypot(x / 38, y / 50), k, (x, y, z, turn)))
    for i, x in enumerate((-34, -22.6, 6., 33)):
        for j, y in enumerate(np.linspace(-44.6, 44.6, 10)):
            k = kinds[i * 10 + j]; x_, y_ = x + g.uniform(-1.6, 1.6), y + g.uniform(-.9, .9)
            if abs(x_ - 6) < 2 and abs(y) < 6: x_ += 3.4                 # the dock's own lamp stands there
            if k == 'drum': [put_('drum', x_ + a, y_ + b, low, 0) for a, b in ((-2.7, -1.3), (2.3, 1.5))]
            else: put_(k, x_, y_, low, g.uniform(-17, 17) + (90 if k in ('green', 'steel') and j % 2 else 0))
            if (i + j) % 4 == 1 and k not in ('drum', 'lilac') and abs(y) < 40: put_('small' if j % 2 else 'cross' if i % 2 else 'green', x_ + g.uniform(-.8, .8), y_, low + {'cross': 6.2, 'boards': 6., 'green': 6.4, 'steel': 7.3}[k], g.uniform(-16, 16))
    for x, y, k in ((-9, -43, 'steel'), (-9.6, -33.6, 'boards'), (19, -44.4, 'green'), (19.4, 44, 'cross')): put_(k, x, y, low, g.uniform(-8, 8))
    for x, y, k in ((-9.2, -14, 'boards'), (-9, -4, 'small'), (-9, 20, 'cross'), (-8.8, 30, 'green'), (18.6, -28, 'lilac'), (18.2, -12, 'cross'), (18.8, 11, 'green'), (18.4, 21, 'boards'), (18.8, 31, 'small')): put_(k, x, y, low + 6.1, g.uniform(-9, 9))
    rows.sort(key=lambda r: r[1] + .35 * r[0]); names = [f'SUP{min(i + 5, 64):02d}' for i in range(len(rows))]
    for k in ('cross', 'boards', 'green', 'steel', 'lilac', 'small', 'drum'):
        mine = sorted(((name, at) for name, (_, _, q, at) in zip(names, rows) if q == k), key=lambda r: r[1][2]); stock(v, k, [n for n, _ in mine], [at for _, at in mine])
    for colour, parts, places in ((BRICK, ('SUP01', 'SUP04'), ((-9.2, -9.6), (18.6, 20.4))), (SEA, ('SUP02', 'SUP03'), ((-9., 27.6), (18.4, -19.6)))):
        v.each(parts, v.add, block(10.6, 34.5, 6.1, .35), lambda c, colour=colour: container(c, (5.3, 17.25, 3.05), colour), [put((x, y, low)) for x, y in places])
    return v

def container(c, half, colour, wide=.75, pitch=1.9):
    """The paint of a container: ribs across its walls and its roof, and a frame of beams."""
    u, w, U, W, k = walls(c, half); along_ = np.where(k == 2, c.b if half[1] > half[0] else c.a, u); near = np.minimum(U - np.abs(u), W - np.abs(w)); t = along_ / pitch % 1
    c.lay(c.all, colour * (1 + .16 * (cloud(c.L * V(.4, .4, 1), .3, 2, 2)[:, None] - .5))); c.lay(.5 * step(.5, .7, cloud(c.L * V(.35, .35, 1), .16, 7, 3)), colour * .4 + V(.52, .5, .48)); c.col = c.col * (1 + .2 * band(.1, .5, t, .1) - .3 * np.exp(-((t - .62) / .1) ** 2))[:, None]
    c.lay(step(wide + .06, wide - .06, near), colour * .96); c.col = c.col * (1 - .4 * np.exp(-((near - wide - .12) / .16) ** 2))[:, None]; worn(c, step(.5, .0, w / W) * (k < 2) * .8 + .35 * (k == 2), rgb(110, 62, 40), 5, .35, .7); c.rough[:] = .6

def dock(tone=.92):
    """The dock itself: plates of concrete in a kerb of red and white, on dark legs, with a leaning lamp at each corner and a short one in the middle."""
    v = Thing(size=1024, bright=tone, snow=.6); v.on('BOX01'); a, b = 42.6, 52.3
    def floor(c):
        c.lay(c.all, FLOOR * (1 + .5 * (cloud(c.P * V(.5, 1.4, 1), .12, 3, 3)[:, None] - .5))); n = np.floor((c.x + 43.5) / 14.5), np.floor((c.y + 53.2) / 13.3); c.col = c.col * (1 + .1 * (chance(*n) - .5))[:, None]
        d = np.minimum(np.abs((c.x + 43.5 + 7.25) % 14.5 - 7.25), np.abs((c.y + 53.2 + 6.65) % 13.3 - 6.65)); c.lay(.8 * step(.34, .12, d), JOINT); c.lay(.5 * step(.52, .7, cloud(c.P * V(1, .5, 1), .07, 9, 3)), rgb(112, 98, 84))
    v.add(block(2 * a, 2 * b, 1.3, .15), floor, put((0, 0, 4.2)))
    def kerb(c):
        way = np.where(np.ptp(c.a) > np.ptp(c.b), c.a + c.b, c.b + c.a); c.lay(c.all, KERB_WHITE); c.lay(step(-.04, .04, np.abs((way / 6.6) % 1 - .5) - .25), KERB_RED); worn(c, c.all, rgb(120, 104, 92), 2, .35, .4, .3); c.lay(step(-1.1, -1.5, c.z - 5.1) * (np.abs(c.LN[:, 2]) < .5), rgb(104, 90, 78))
    for s in (1, -1): v.add(block(3.3, 2 * b + 6.6, 2.2, .25), kerb, put((s * (a + 1.65), 0, 3.5))); v.add(block(2 * a, 3.3, 2.2, .25), kerb, put((0, s * (b + 1.65), 3.5)))
    def beam(c): c.lay(c.all, rgb(46, 43, 41)); c.lay(step(.9, .6, np.abs((c.x + c.y) % 9.3 - 4.65)), rgb(206, 190, 170) * 1.7); c.lay(step(2.7, 2.9, c.z), rgb(150, 138, 124) * 1.5)
    for s in (1, -1): v.add(block(1.2, 2 * b + 2, 3.5, .1), beam, put((s * (a + 1.8), 0, 0)), fine=.6); v.add(block(2 * a, 1.2, 3.5, .1), beam, put((0, s * (b + 1.8), 0)), fine=.6)
    v.on('BOX01')
    for x in (1, -1):
        for y in (1, -1):
            foot, top = (x * 43.6, y * 53.2, 5.4), (x * 44.4, y * 54.2, 43.4); lean = along(foot, top); long = float(np.linalg.norm(V(*top) - V(*foot))); v.round([(0, 1.15), (long * .12, 1.05), (long, .85), (long, 0)], lean, rgb(70, 66, 62), 6, 0., fine=.6)
            v.round([(0, 1.7), (1.6, 1.7), (1.9, 1.2), (1.9, 0)], put(foot, UP), rgb(70, 66, 62), 8, .1, fine=.6); v.box((-2.1, 1.), (-1.3, 1.3), (-.9, .9), lambda c: (c.lay(c.all, rgb(84, 82, 78)), c.lay(c.LN[:, 2] < -.5, rgb(250, 246, 222))), at=[put(V(*top) - V(0, 0, .3), turned(('z', float(np.degrees(np.arctan2(y, x))) )))], w=.15)
    v.round([(0, .5), (17, .36), (17, 0)], put((0, 0, 4.6), UP), rgb(64, 60, 58), 6, 0., fine=.6); v.round([(0, .7), (.9, .8), (1.4, .4), (1.4, 0)], put((0, 0, 20.6), UP), rgb(196, 60, 44), 8, .1); return v

ALL = {'zbsmalpile': small_pile, 'zbsupplydk_b': dock_goods, 'zbsupplydk': dock, 'zbsupplydk_n': lambda: dock(1.1)}
