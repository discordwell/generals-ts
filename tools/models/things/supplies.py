# The supplies that everybody fights for: the large dock with its rows of goods, and the small pile. The game takes the goods away one after the other, those with the highest number first.
from things.things import *

STEEL_GREY, LEAF, TEAL, VIOLET, YELLOW, SIGNAL = rgb(112, 130, 122), rgb(84, 102, 68), rgb(84, 126, 118), rgb(108, 102, 138), rgb(146, 134, 82), rgb(196, 168, 74)
BRICK, SEA, OAK, KHAKI, BARK = rgb(160, 88, 74), rgb(84, 126, 150), rgb(112, 93, 62), rgb(128, 116, 76), rgb(96, 78, 52)
FLOOR, JOINT, KERB_RED, KERB_WHITE, FRAME = rgb(142, 122, 110), rgb(96, 82, 74), rgb(150, 62, 47), rgb(158, 149, 135), rgb(188, 184, 176)

def lee(half, wide=.3, side=1):
    """A drift along that upper edge of a case which lies away from the wind, as wide as this share of it."""
    return lambda c: (side * c.a / half[0] - 1 + 2 * wide) / (2 * wide) - .25 * np.abs(c.b / half[1])

def goods(k):
    """One kind of goods: (across, along, high, its paint). Most are of boards, with calm frames; the large ones are what one sees of a heap from afar."""
    a, b, c = {'oak': (10.2, 7.8, 6.3), 'bark': (9.8, 8.4, 6.6), 'khaki': (9.4, 8.6, 6.6), 'green': (8.8, 10.2, 6.3), 'steel': (8.2, 8.2, 7.4), 'violet': (10., 20., 8.6), 'yellow': (9.8, 18., 8.), 'small': (6.4, 4.8, 4.)}[k]; h = (a / 2, b / 2, c / 2); wood = lambda tone, n, seed, wide=.8: timber(h, tone, tone * 1.16, wide, 1.7, n, seed, .2)
    return a, b, c, swept({'oak': wood(OAK, 0, 1), 'bark': wood(BARK, 0, 4), 'khaki': wood(KHAKI, 1, 2), 'green': wood(LEAF, 0, 6), 'steel': sheet_metal(h, STEEL_GREY, STEEL_GREY * 1.12, .8, 0, 2, SIGNAL), 'violet': sheet_metal(h, VIOLET, VIOLET * 1.12, .8, 2.9, 3), 'yellow': wood(YELLOW, 0, 9, 1.), 'small': wood(KHAKI * 1.08, 0, 8, .6)}[k], {'violet': lee(h), 'yellow': lee(h, .34, -1), 'steel': lee(h, .3), 'khaki': lee(h, .26, -1)}.get(k))

def carton(a, b, c, w=.4):
    """A box on the ground whose upper edges are cut off: few triangles, for what lies about by the dozen."""
    r = lambda g, z: [(a / 2 - g, b / 2 - g, z), (-a / 2 + g, b / 2 - g, z), (-a / 2 + g, -b / 2 + g, z), (a / 2 - g, -b / 2 + g, z)]; return solid([r(0, 0), r(0, c - w), r(w, c)], 0.)

def stock(v, k, names, places):
    """Goods of one kind, each with the name of its part and its place: (x, y, z, turn). Drums stand in groups of up to four."""
    at = [put((x, y, z), turned(('z', t))) for x, y, z, t, *_ in places]
    if k == 'drums':
        four = [[(n, M @ put((dx, dy, 0), UP)) for dx, dy in ((-2.4, -2.2), (2.3, -2.5), (-2.1, 2.4), (2.6, 2.1))[:(p + (4,))[4]]] for n, M, p in zip(names, at, places)]; v.each([n for q in four for n, _ in q], v.round, [(0, 2.2), (7., 2.2), (7., 0)], [M for q in four for _, M in q], swept(drum(TEAL, TEAL * 1.16, 7)), 8, 0.)
    else: a, b, c, paint = goods(k); v.each(names, v.add, carton(a, b, c), paint, at)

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
    """Boxes and a drum close round a large one, with a small one on top, which goes first."""
    v = Thing(size=512, loose=True, bright=.97)
    for k, part, x, y, z, turn, *s in (('bark', 'SUP08', 0., .9, 0, 5, 1.1, 1.14, .92), ('steel', 'SUP07', -.6, .5, 6.1, -14, .66, .6, .46), ('bark', 'SUP01', -8.1, -4.6, 0, 9, .62, .84, .94), ('steel', 'SUP02', -.9, -7.7, 0, 4, .88, .9, .94), ('green', 'SUP03', 7., -4.4, 0, -13, .86, .78, .78), ('drums', 'SUP04', -8.1, 2.3, 0, 0), ('oak', 'SUP05', 6.3, 6., 0, 16, .86, 1., .8), ('green', 'SUP06', -4.4, 8.9, 0, -6, .9, .62, .68)):
        n = len(v.pieces); stock(v, k, [part], [(x, y, z, turn, 1)])
        if s: v.pieces[n].places = [M @ np.diag([*s, 1.]) for M in v.pieces[n].places]
        else: v.pieces[n].places = [put((2.4, 2.2, 0)) @ M for M in v.pieces[n].places]
    return v

def dock_goods():
    """What lies on the dock: one heap. Four rows of boxes and groups of drums, close together, among them large violet and yellow ones, and two rows of long containers with more on top. The middle goes last, so the heap shrinks from its rim, and what lies on top goes before what carries it."""
    v = Thing(size=512, loose=True, bright=1.08); g = np.random.default_rng(12); low, rows = 5.5, []; long = lambda k: 9.4 if k == 'drums' else 34.5 if k in ('brick', 'sea') else goods(k)[1]; boxes = {}
    def lay(k, x, y, z, turn, *n): rows.append((z > low, np.hypot(x / 38, y / 50), k, (x, y, z, turn, *n)))
    for x, line in ((-34., 'oak green drums steel yellow bark green steel khaki'), (-22.9, 'khaki drums violet oak green steel drums bark green'), (5.9, 'steel oak khaki green violet bark steel drums green'), (33., 'green drums bark steel khaki drums oak yellow steel'), (-9.2, 'oak brick steel sea khaki'), (18.8, 'green sea small brick bark')):
        line = line.split(); gap = (99 - sum(map(long, line))) / (len(line) - 1); y = -49.5
        for k in line:
            at = x + (0 if k in ('violet', 'brick', 'sea') else g.uniform(-.7, .7)), y + long(k) / 2; y += long(k) + gap
            if k in ('brick', 'sea'): boxes.setdefault(k, []).append((*at, low))
            else: lay(k, *at, low, 0 if k == 'violet' else g.uniform(-5, 5))
    for k, x, y, turn in (('green', -9., 13, 4), ('steel', -9.5, 24, -12), ('oak', -8.9, 34, 7), ('yellow', 18.9, 17, 3), ('khaki', 18.4, 32, -8), ('green', 18.9, -30, 9), ('bark', 18.6, -18, -5), ('small', 18.2, -9, 24)): lay(k, x, y, low + 6.1, turn)
    for k, x, y, z, turn in (('small', -33.4, -44, 6.3, 15), ('small', -22.5, 15., 6.3, -12), ('small', 6.2, -38, 6.3, 18), ('small', 5.6, 3.5, 8.6, 10), ('small', 33.6, -15, 7.4, -20), ('small', -22.6, 45, 6.3, 8), ('small', 33., 33., 8., 12), ('small', -33.6, 3.5, 8., 12), ('small', -34.3, -14., 7.4, -15), ('small', 33.2, -23., 6.6, 22)): lay(k, x, y, low + z, turn)
    rows.sort(key=lambda r: r[1] + .35 * r[0]); names = [f'SUP{min(i + 5, 64):02d}' for i in range(len(rows))]
    if len(rows) < 60: raise ValueError(f'the game has 64 parts here, these are {len(rows) + 4}')
    for k in dict.fromkeys(r[2] for r in rows): mine = sorted(((name, at) for name, (_, _, q, at) in zip(names, rows) if q == k), key=lambda r: r[1][2]); stock(v, k, [n for n, _ in mine], [at for _, at in mine])
    for k, colour, part, i, high in (('brick', BRICK * V(1.18, 1.12, 1.16), 'SUP01', 0, 9.), ('brick', BRICK, 'SUP04', 1, 6.1), ('sea', SEA, 'SUP02', 0, 6.1), ('sea', SEA, 'SUP03', 1, 6.1)):          # one of the red ones is high and has nothing on it: by that one knows the heap from afar
        v.each([part], v.add, carton(10.8, 34.5, high), swept(lambda c, colour=colour, high=high: container(c, (5.4, 17.25, high / 2), colour), lee((5.4, 17.25), .26)), [put(boxes[k][i])])
    return v

def store_goods():
    """What lies in the yard of the warehouse: four long containers in two rows with more on top, between and before them crates, drums by the gate of the yard. The game has 35 parts here and takes away those with the highest number first: what is on top, then from the rim on."""
    v = Thing(size=512, loose=True); low, red = .35, BRICK * V(1.18, 1.12, 1.16); rows = []
    for k, x, y, z, turn in (('oak', -27.5, 27., 0, 4), ('steel', -15., 26.4, 0, -3), ('yellow', .6, 28.6, 0, 91), ('khaki', 20., 26.4, 0, 84), ('green', 30.4, 27.6, 0, 3), ('green', -29.4, 2., 0, -2), ('bark', -18.4, 2.6, 0, 88), ('steel', -7., 2.4, 0, 2), ('oak', 5., 2.3, 0, 3), ('khaki', 17.4, 2.2, 0, -4), ('green', 39.5, 19., 0, 85), ('small', -4., 28.8, 8., 80), ('small', 30.8, 27.2, 6.3, 12), ('small', -29., 2.6, 6.3, -6),
                             ('khaki', -26., 41., 6.1, 2), ('violet', -10.2, 40.9, 6.1, 90), ('steel', 4.6, 40., 6.1, -6), ('khaki', 13.4, 41., 6.1, 3), ('bark', 22.6, 40.6, 6.1, 92), ('oak', 31., 40., 6.1, -5), ('green', -30.6, 13.8, 6.1, 2), ('khaki', -14., 13.8, 6.1, -4), ('oak', -4.6, 14., 6.1, 5), ('small', 7.6, 15.2, 8.9, 86)): rows.append((z > 0, k, (x, y, low + z, turn)))
    for i, (x, y) in enumerate(((41., 37.), (39.3, 30.7), (41.7, 5.2), (35.2, 1.), (41.7, 0.), (31.2, -2.3), (38.8, -3.8))): rows.append((False, 'drums', (x + 2.4, y + 2.2, low, 0, 1)))
    if len(rows) != 31: raise ValueError(f'the game has 35 parts here, these are {len(rows) + 4}')
    rows.sort(key=lambda r: (r[0], np.hypot(r[2][0] - 2, r[2][1] - 20))); names = [f'SUP{i + 5:02d}' for i in range(31)]
    for k in dict.fromkeys(r[1] for r in rows): stock(v, k, [n for n, r in zip(names, rows) if r[1] == k], [r[2] for r in rows if r[1] == k])
    for part, colour, x, y, long, high in (('SUP01', red, 15.4, 14., 30.4, 8.9), ('SUP02', red, -17.2, 40.8, 34., 6.1), ('SUP03', SEA, 17.6, 40.6, 34.4, 6.1), ('SUP04', SEA, -18.4, 13.9, 35.6, 6.1)): v.each([part], v.add, carton(long, 10.8, high), swept(lambda c, colour=colour, h=(long / 2, 5.4, high / 2): container(c, h, colour)), [put((x, y, low))])
    return v

def container(c, half, colour, wide=.75, pitch=1.9, sign=None):
    """The paint of a container: ribs across its walls and its roof, and a frame of beams. sign: f(way along the wall from its middle, height from its middle), a mask: what is painted in white on both long walls."""
    u, w, U, W, k = walls(c, half); along_ = np.where(k == 2, c.b if half[1] > half[0] else c.a, u); near = np.minimum(U - np.abs(u), W - np.abs(w)); t = along_ / pitch % 1
    c.lay(c.all, colour * (1 + .2 * (cloud(c.L * V(.4, .4, 1), .2, 2, 2)[:, None] - .5)))
    if sign: c.lay((k == int(half[1] > half[0]) ^ 1) * sign(u * np.sign(np.where(half[1] > half[0], c.LN[:, 0], -c.LN[:, 1])), w) * (1 - .35 * step(.55, .7, cloud(c.L, .5, 9, 3))), rgb(226, 224, 216))
    c.col = c.col * (1 + .14 * band(.1, .5, t, .1) - .22 * np.exp(-((t - .62) / .1) ** 2))[:, None]
    c.lay(step(wide + .06, wide - .06, near), colour * .96); c.col = c.col * (1 - .3 * np.exp(-((near - wide - .12) / .16) ** 2))[:, None]; worn(c, step(.3, -.3, w / W) * (k < 2) * .5 + .2 * (k == 2), rgb(110, 62, 40), 5, .35, .6); c.rough[:] = .6

def dock(tone=.92, state='whole'):
    """The dock itself: plates of concrete in a kerb of red and white, on a tall pale frame with supports, with a lamp at each corner and a short one in the middle. damaged: burnt and broken at its corners, one lamp leans as far as the game's does, whose beam and red light go on shining at its end. ruin: more of it, and three lean."""
    v = Thing(size=1024, bright=tone); v.on('BOX01'); a, b = 42.6, 52.3; burnt = {'whole': [], 'damaged': [(36, -42, 21), (-38, 30, 16), (41, 26, 13), (-36, -46, 16), (6, 50, 11)], 'ruin': [(33, -38, 25), (-36, 28, 21), (38, 26, 19), (-33, -44, 19), (4, 50, 15), (-4, -50, 15), (-8, 4, 9)]}[state]
    def fire(c, much=1.):
        for i, (x, y, r) in enumerate(burnt):
            q = np.hypot(c.x - x, c.y - y) / r + .8 * (cloud(c.P * V(1, 1, .4), .16, 50 + i, 3) - .5); c.lay(.8 * much * step(1.25, .6, q), rgb(74, 66, 60)); c.lay(.9 * much * step(.85, .5, q), rgb(40, 37, 35)); c.lay(.8 * much * step(.62, .42, q) * step(.48, .62, cloud(c.P, .5, 60 + i, 2)), rgb(126, 118, 108))
    def floor(c):
        c.lay(c.all, FLOOR * (1 + .5 * (cloud(c.P * V(.5, 1.4, 1), .12, 3, 3)[:, None] - .5))); row = np.floor((c.y + 53.2) / 13.3); u = (c.x + 43.5) / 14.5 + .5 * (row % 2); n = np.floor(u); k = np.where(chance(n, row, 7) > .6, np.floor((c.y + 53.2) % 13.3 / 6.65), 0); c.col = c.col * (1 + .2 * (chance(n, row, 3 + k) - .5))[:, None]          # slabs in courses, some of them halved
        d = np.minimum.reduce([np.abs((u + .5) % 1 - .5) * 14.5, np.abs((c.y + 53.2 + 6.65) % 13.3 - 6.65), np.where(chance(n, row, 7) > .6, np.abs((c.y + 53.2) % 13.3 - 6.65), 9)]); c.lay(.85 * step(.42, .16, d), JOINT); c.col = c.col * (1 + .12 * band(.45, 1., d, .15))[:, None]; c.lay(.5 * step(.52, .7, cloud(c.P * V(1, .5, 1), .07, 9, 3)), rgb(112, 98, 84)); c.lay(.34 * step(.6, .74, cloud(c.P * V(.35, 1.5, 1), .2, 21, 3)), rgb(196, 182, 170)); fire(c); c.lies -= np.clip(.94 - .3 * step(.5, .72, cloud(c.P, .06, 31, 3)) - .3 * step(5., .5, np.minimum(a - np.abs(c.x), b - np.abs(c.y))), 0, 1)          # lorries keep it swept: sand or snow lies along its rim, and hardly any in the middle
    v.add(block(2 * a, 2 * b, 1.3, .15), floor, put((0, 0, 4.2)))
    def kerb(c):
        way = np.where(np.ptp(c.a) > np.ptp(c.b), c.a, c.b); top = np.abs(c.LN[:, 2]) > .5; c.lay(c.all, KERB_WHITE); c.lay(step(-.04, .04, np.abs(((c.a + c.b) / 6.6) % 1 - .5) - .25), KERB_RED); worn(c, c.all, rgb(104, 90, 80), 2, .35, .55, .3); c.lay(.35 * step(.5, .68, cloud(c.P, .22, 27, 3)), rgb(96, 84, 76)); c.lies -= .9; c.lay(0. if state == 'whole' else step(.38, .6, cloud(c.P, .09, 11, 3)) * .85, rgb(66, 60, 56))
        n = way / 11.1 + .5; t = np.abs(n % 1 - .5) * 11.1; side = ~top * step(5.1, 4.9, c.z); c.lay(side, FRAME * 1.42 * (1 + .6 * (cloud(c.P * V(1, 1, .35), .5, 6, 3)[:, None] - .5))); c.lay(.5 * side * step(.52, .7, cloud(c.P * V(1, 1, .25), .6, 16, 3)), rgb(74, 66, 60)); hollow = side * band(1.3, 3.7, c.z, .12) * step(4.5, 4.2, t); c.lay(hollow, rgb(92, 92, 94)); c.lay(hollow * step(2.5, 4., c.z), rgb(50, 48, 48)); c.lay(.7 * side * np.exp(-((c.z - 4.95) / .2) ** 2), rgb(70, 60, 54)); fire(c, .85)
    lost = [] if state == 'whole' else burnt[:1] if state == 'damaged' else burnt[:3]
    for s in (1, -1):
        for along_y, long, off in ((True, 2 * b + 6.6, a + 1.65), (False, 2 * a, b + 1.65)):               # where the kerb has been shot away it ends, and goes on lower
            cut = [(x, y, r) for x, y, r in lost if abs((x if along_y else y) - s * off) < r * .8]; span = (-long / 2, long / 2) if not cut else (lambda m, r: (-long / 2, m - r * .62) if m > 0 else (m + r * .62, long / 2))((cut[0][1] if along_y else cut[0][0]), cut[0][2]); m, l = sum(span) / 2, span[1] - span[0]
            v.add(block(*((3.3, l) if along_y else (l, 3.3)), 5.7, .25), kerb, put((s * off, m, 0) if along_y else (m, s * off, 0)))
            if cut: u = long / 2 - span[1] if span[1] < long / 2 - .1 else span[0] + long / 2; w = (span[1] + long / 2) / 2 if span[1] < long / 2 - .1 else (span[0] - long / 2) / 2; v.add(block(*((2.9, u) if along_y else (u, 2.9)), 3.4, .5), lambda c: (c.lay(c.all, rgb(92, 84, 76) * (1 + .7 * (cloud(c.P, .35, 4, 2)[:, None] - .5))), fire(c, .7)), put((s * (off - .1), w, 0) if along_y else (w, s * (off - .1), 0), turned(('y' if along_y else 'x', 3))))
    g = np.random.default_rng(7); lump = lambda c: c.lay(c.all, rgb(128, 118, 106) * (1 + .5 * (cloud(c.P, .5, 2, 2)[:, None] - .5)))
    for i, (x, y, r) in enumerate(burnt):
        for k in range(4 if r > 9 else 2): w = g.uniform(0, 6.3); q = np.clip((x + np.cos(w) * r * .5, y + np.sin(w) * r * .5), (-a + 2, -b + 2), (a - 2, b - 2)); v.add(stone(*g.uniform(1.2, 2.9, 2), g.uniform(1., 1.9), i * 9 + k, 5), lump, put((*q, 5.3), turned(('z', g.uniform(0, 360)))), fine=.6)
    iron = rgb(70, 66, 62) if state == 'whole' else rgb(50, 46, 43)
    for n, (x, y) in enumerate(((1, 1), (1, -1), (-1, 1), (-1, -1))):
        bent = {'whole': {}, 'damaged': {3: (10.6, 15.2, 34.4)}, 'ruin': {3: (10.6, 15.2, 34.4), 1: (-18, -6.6, 34.2), 0: (-13.2, 11.5, 34.9)}}[state]; foot = V(x * 43.6, y * 53.2, 5.4); top = V(x * 44.4, y * 54.2, 43.) if n not in bent else foot + V(*bent[n])
        v.round([(0, 1.7), (1.6, 1.7), (1.9, 1.2), (1.9, 0)], put(foot, UP), iron, 8, .1, fine=.6)
        lean = along(foot, top); long = float(np.linalg.norm(top - foot)); v.round([(0, 1.15), (long * .12, 1.05), (long, .85), (long, 0)], lean, iron, 6, 0., fine=.6)
        def lamp(c): c.lay(c.all, rgb(255, 255, 246) * 1.3); c.lay(step(-.5, -.8, c.a), rgb(96, 94, 90)); c.lay(c.LN[:, 2] < -.5, rgb(255, 252, 232) * 1.3); c.bare = c.all * .6; c.rough[:] = .4; c.lies -= 1
        v.add(block(3.1, 2.1, 1.5, .25, .2), lamp, put(top - V(x * .5, y * .5, .5), turned(('y', 16), ('z', float(np.degrees(np.arctan2(-y, -x)))))), fine=1.2)
    v.round([(0, .5), (17, .36), (17, 0)], put((0, 0, 4.6), UP @ turned(('x', 0)) if state == 'whole' else turned(('y', -84 if state == 'damaged' else -76))), iron, 6, 0., fine=.6)
    for n, x, y in ((1, 45.6, -50.), (3, -45.6, 50.)):                     # the two red lights on the kerb, on what is left of it
        red_lamp(v, (x, y, 5.9), foot=.25)
        if n < 2 and state != 'whole' or state == 'ruin': v.rods([((x - 1.2 * n + 2.4, y, 0), (x, y, 5.65))], .45, iron)
    if state == 'whole': v.round([(0, .7), (.9, .8), (1.4, .4), (1.4, 0)], put((0, 0, 20.6), UP), rgb(196, 60, 44), 8, .1)
    return v

def broken(state, names, parts):
    def make(): v = dock(.84 if state == 'damaged' else .8, state); v.replaces, v.without = names, parts; return v
    return make

ALL = {'zbsmalpile': small_pile, 'zbsupplydk_b': dock_goods, 'zbsupplydk': dock, 'zbsupplywh_b': store_goods, 'zbsupplydk_n': lambda: dock(1.1), 'zbsupplydk_d': broken('damaged', ['zbsupplydk_d', 'zbsupplydk_dn'], ['MESH01']), 'zbsupplydk_e': broken('ruin', ['zbsupplydk_e', 'zbsupplydk_en'], ['MESH01', 'MESH04', 'MESH06'])}
