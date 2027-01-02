# The refinery: a dense black tangle of bent pipes, between its front tank and the hall, round and on top of the boiler house with its three slender stacks, and between all of its houses; two rusty tanks, two long low halls with dark roofs.
from houses.works_parts import *

GREY, IRONY, MOSSY, TANKW = rgb(134, 126, 110), rgb(84, 86, 88), rgb(56, 61, 58), rgb(168, 166, 158)
HALL, FAR, BOILER = (-11, 13, -71, 24), (37, 60, -46, 50), (-59, -35, -10, 50)
BURNS = {'whole': [], 'damaged': [(-47, -8, 40, 13), (0, 40, 34, 14), (2, -40, 18, 13), (48, 20, 18, 13), (-46, -44, 24, 12), (-38, 30, 47, 12), (12, -66, 8, 10), (26, -32, 0, 11)],
         'ruin': [(-46, 2, 44, 19), (-38, 38, 30, 16), (8, 44, 30, 18), (2, -42, 15, 21), (2, 12, 17, 15), (48, 30, 15, 20), (50, -30, 17, 16), (-44, -40, 26, 16), (-28, -36, 8, 18), (26, 10, 0, 15), (-46, 50, 20, 14)],
         'rubble': [(-47, 12, 8, 20), (-46, 38, 8, 18), (0, 52, 5, 17), (-52, -33, 5, 17), (2, -46, 4, 20), (2, 4, 4, 18), (48, -20, 4, 20), (48, 26, 4, 20), (-26, -36, 2, 17), (26, 0, 0, 14)]}

@functools.cache
def _runs(wide, high, seed, pitch, along_):
    """Pipes on a grid of `pitch`, each with two to four bends: (colour, [(corner, corner), ..]), the lowest first. along_: how much likelier a run goes along u than along v"""
    g = np.random.default_rng(seed); n, m = int(wide / pitch) + 1, int(high / pitch) + 1; out = []
    for _ in range(int(n * m / 4.6)):
        p = V(g.integers(0, n + 1), g.integers(0, m + 1)); way = g.uniform() < along_; line = [p]
        for _ in range(g.integers(2, 5)): p = p + (V(1, 0) if way else V(0, 1)) * g.choice((-1, 1)) * g.integers(2, 11 if way == (along_ >= .5) else 7); line.append(p); way = not way
        out.append((int(g.choice(5, p=(.26, .30, .10, .22, .12))), [(a * pitch, e * pitch) for a, e in zip(line, line[1:])]))
    return out
def tangle(c, u, v, wide, high, seed=1, pitch=2.7, along_=.5, r=.66):
    """Pipes over pipes, seen from above or from the side: round and lit, each with its shadow on those below it, black between them"""
    tones = np.array([rgb(84, 97, 110), rgb(92, 95, 94), rgb(134, 118, 74), rgb(60, 69, 79), rgb(104, 92, 78)]); c.lay(c.all, rgb(17, 18, 19), 1.); q = np.c_[u, v]
    pipe = np.zeros(len(u))
    for tone, runs in _runs(round(wide), round(high), seed, pitch, along_):
        d = np.full(len(u), 99.); side = np.zeros(len(u))
        for a, e in runs: w = e - a; t = np.clip(((q - a) @ w) / max(w @ w, 1e-6), 0, 1); off = q - a - t[:, None] * w; l = np.linalg.norm(off, axis=1); new = l < d; d = np.where(new, l, d); side = np.where(new, off @ V(.45, .9), side)
        c.col = c.col * (1 - .6 * step(r + .75, r, d))[:, None]; on = step(r + .06, r - .1, d); pipe = np.maximum(on, pipe * (1 - .6 * step(r + .75, r, d))); c.lay(on, tones[tone]); c.col = c.col * (1 + on * (.62 * np.clip(1 - (d / r) ** 2, 0, 1) - .42 + .30 * np.clip(side / r, -1, 1)))[:, None]
    c.lay(.45 * step(.56, .70, cloud(c.P, .2, seed + 30, 3)), IRONRED * .6); c.lies -= 1 - .5 * pipe; c.edge.fill(9.)          # snow lies on the pipes and not in the black between them
def tray(b, x, y, z, seed=1, along_=.5, legs=(), pitch=2.7, M=None):
    """A block full of pipes: from above and from all sides one sees only them. legs: what it stands on, (x, y)"""
    l, w, h = x[1] - x[0], y[1] - y[0], z[1] - z[0]
    def paint(c): up = np.abs(c.N[:, 2]) > .5; face_ = np.abs(c.LN[:, 0]) > .5; tangle(c, np.where(up, c.a + l / 2, np.where(face_, c.b + w / 2, c.a + l / 2)), np.where(up, c.b + w / 2, c.c), max(l, w), max(w, h), seed, pitch, along_); c.col = c.col * np.where(up, .84, 1.12)[:, None]
    gla.plain_box(b, (-l / 2, l / 2), (-w / 2, w / 2), (0, h), paint, at=[put(((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, z[0])) if M is None else M], fine=1.25); legs and bars(b, [((*q, -1), (*q, z[0] + .3)) for q in legs], 1.1, sheet_metal(rgb(60, 66, 72), .45))
def grid_roof(b, q, z, t=1.1, r=.8, seed=2):
    """Pipes that lie criss-cross on a flat roof or a frame, each pair at another height"""
    x0, x1, y0, y1 = q; g = np.random.default_rng(seed); cols = [around_tube(c, i) for i, c in enumerate((rgb(70, 82, 92), rgb(124, 110, 64), rgb(82, 76, 68)))]
    for i, y in enumerate(np.arange(y0 + 5, y1 - 1, 13)): b.tube([(x0, y, z + .8), (x1 - g.uniform(0, 5), y, z + .8)], r, cols[i % 3], 6)
    for i, x in enumerate(np.arange(x0 + 3, x1 - 1, 11)): b.tube([(x, y0 + g.uniform(0, 9), z + 2.1), (x, y1, z + 2.1)], r * .8, cols[(i + 1) % 3], 6)

def make(state):
    b = Works(masonry(GREY), state, 1024, BURNS[state], keep=FORTS); b.look |= dict(dusty=.35); breaks(2.8, 6.4, GREY); hurt, ruin = b.hurt, b.ruin; wall, inside, coping, roof = masonry(GREY, 4.5, 9, 44, 4, .10, 1.15), masonry(GREY * .5, 3, 7), masonry(rgb(94, 88, 70), 9, 12, seed=8), felt(MOSSY, 6, 9, 'x', .4, worn=.45); stack = bands(rgb(150, 145, 138), rgb(128, 84, 78), 47, 6, .30, 6, .5); pale = bands(rgb(150, 146, 140), rgb(150, 146, 140), 24, 3); rusty = IRONRED * .9
    lid = lambda c: (lid_paint(TANKW, 15, .9, 5, 8)(c), c.lay(.7 * np.maximum(band(-.9, .9, c.b * .8 + c.c * .6, .1), band(-.9, .9, c.b * .6 - c.c * .8, .1)) * step(2.5, 3, np.hypot(c.b, c.c)), rgb(88, 88, 86)), c.__dict__.update(glow=c.glow + (step(2.8, 1.6, np.hypot(c.b, c.c)) * (not hurt))[:, None] * V(1., 1., .9)))
    if b.down:
        hall_rubble(b, HALL, wall, inside, roof, GREY, (3, 9), 2, [(13, -30, 7)], 3, 8); hall_rubble(b, FAR, wall, inside, roof, GREY, (3, 9), 5, [(37, 10, 7)], 3, 8)
        stumps(b, rect(*BOILER), (6, 26), paint=wall, inside=inside, gone=[(-35, 30, 8)], seed=7, gap=14); inside_of(b, rect(*BOILER)); heaps(b, GREY, ((-47, 34, .5), (11, 14), 13, 20), ((-47, 6, .5), (11, 14), 10, 16), ((26, 4, 0), (8, 12), 3.5, 10), ((-26, 12, 0), (8, 12), 4, 12)); b.casts(EDGE_(BOILER, -1), (-1, 12))
        [torn(b, x, y, 0, 24, 15, left, TANKW, .9, s, 24) for x, y, left, s in ((0, 53, .3, 4), (-52, -33, .22, 7))]; felled(b, (-44, 44, 15), (-22, 20, 6), 3.2, 2.4, stack); felled(b, (-50, 14, 13), (-30, -14, 5), 3.2, 2.4, stack, seed=4); felled(b, (-56, 22, 14), (-64, 46, 5), 3.1, 2.3, stack, seed=6)
        tray(b, (-46, -12), (-70, -46), (0, 2.6), 3, M=put((-29, -58, 1.5), turned(('x', -7), ('y', 6)))); tray(b, (-46, -20), (-34, -14), (0, 2.4), 5, M=put((-30, -24, 5.5), turned(('x', 15), ('y', -11), ('z', 12)))); tray(b, (0, 14), (0, 36), (0, 5), 7, M=put((-25, 20, 4), turned(('y', 24), ('z', -8)))); tray(b, (0, 20), (0, 26), (0, 2), 8, M=put((-46, 20, 14), turned(('y', -16), ('x', 9)))); strewn(b, [(-62, -72), (60, -72), (60, 52), (-62, 68)], 34, 13, (GREY, TIN * .6, TANKW * .8), 6)
        rack(b, (-46, -58), (-14, -52), 6, 9, 3, 1.1, bend=2.2); rack(b, (-46, -20), (-14, -26), 4, 9, 4, 1, bend=3, seed=4); rack(b, (14, -34), (36, -32), 3.4, 8, 3, 1, bend=2.4, seed=6); rack(b, (16, 46), (36, 42), 3.2, 8, 3, 1, bend=2, seed=7); bars(b, [((-34, -60, 0), (-28, -40, 9)), ((-22, -44, 0), (-34, -30, 8)), ((-44, -66, 0), (-20, -62, 7)), ((18, 20, 0), (32, 28, 6))], 1., sheet_metal(rgb(74, 82, 90), .6)); return b
    long_hall(b, HALL, 17.9, (7, 2), wall, coping, roof, inside, window=(.5, 6.5, 11.5, 0), doors=[(0, 12, 8, 10, 'roller')], bites=[] if not hurt else [(-11, -40, 8, 10)] if not ruin else [(-11, -44, 13, 6), (13, -14, 10, 6)], holes=[] if not hurt else [(3, -42, (6, 7))] if not ruin else [(3, -40, (6, 8)), (4, 10, (5, 6))], sink=(lambda x, y: 7 * np.exp(-((y + 38) / 22) ** 2)) if ruin else None, every=2, lit=0, level=.45)
    long_hall(b, FAR, 17.9, (7, 2), wall, coping, roof, inside, window=(.5, 6.5, 11.5, 0), doors=[(0, 11, 8, 10, 'roller')], bites=[] if not hurt else [(60, 20, 8, 10)] if not ruin else [(60, 26, 14, 5), (37, -24, 9, 7)], holes=[] if not hurt else [(44, 18, (4, 6))] if not ruin else [(47, 30, (6, 8)), (50, -28, (5, 7))], sink=(lambda x, y: 7 * np.exp(-((y - 24) / 22) ** 2)) if ruin else None, every=2, lit=0, seed=3, level=.45)
    for s, x in ((0, 1), (1, 48.5)): b.box((x - 1, x + 1), ((-72.2, -70.8) if s == 0 else (-47.2, -45.8)), (11.2, 12.4), lambda c: (c.lay(c.all, rgb(220, 214, 190)), c.__dict__.update(glow=c.glow + NIGHTLIGHT * (not hurt))), w=.12)
    if not ruin: b.box((44, 53), (-22, 26), (16, 20.6), sheet_metal(MOSSY * 1.25, .4, seams=-5), w=.4); cowls(b, [(48.5, y, 20.4) for y in (-16, -4, 8, 20)], .7, 6, cols=6)
    for y in (11, 0): stack_(b, 6, y, 16, 25.6, 3, 2.5, pale, 10, .35, None if not (ruin and y) else 11, seed=3) if not (ruin and y == 0) else None
    # The boiler house: plain walls behind a frame of pipes, pipes over its roof, three stacks
    p = rect(*BOILER); bites = [] if not hurt else [(-35, 4, 9, 34)] if not ruin else [(-35, 10, 18, 22), (-54, -10, 13, 28)]; house(b, p, (-1, 46), 1.3, [o for s in (1, 3) for o in storeys(b, p, s, 5, [(8, 18), (26, 38)], .5, lit=0, cols=2, rows=3, post=.5, stone=IRONY, glass_=rgb(78, 82, 80), hollow=ruin)] + storeys(b, p, 0, 2, [(24, 38)], .5, lit=0, cols=2, rows=3, post=.5, stone=IRONY, glass_=rgb(78, 82, 80)), bites, wall, inside); since = len(b.pieces)
    b.roof(EDGE_(BOILER, .4), 46, 1.4, 1.6, 1.4, bites, [ragged(-40, 28, (4, 6), 4, 13)] if hurt else [], roof, coping); ruin and inside_of(b, p, (22, 36), [(x, y, r + 3, h) for x, y, r, h in bites]); b.casts(EDGE_(BOILER, .2), (-1, 47 if not ruin else 38)); tray(b, (-36, -29.2), (-1, 50) if not ruin else (24, 50), (.2, 49.2) if not ruin else (.2, 38), 11, .35); tray(b, (-64.5, -59), (-1, 42), (0, 41) if not ruin else (0, 27), 12, .35); tray(b, (-60.6, -35.8), (-11.4, 50.4) if not ruin else (-11.4, 2), (46.6, 49.2), 13, .45) if not ruin else tray(b, (-60, -36), (26, 50), (40, 43), 13, M=put((-47, 38, 41), turned(('x', -9), ('y', 7)))); grid_roof(b, (-60, -30, -10, 13) if ruin else (-60, -30, -10, 49), 48.6)
    for i, y in enumerate((2, 20, 38)):
        if ruin and i == 1: stack_(b, -47, y, 44, 50, 3.3, 2.1, stack, 12, .35, 16, seed=7); continue
        if ruin: b.on('body', lean=put((-47, y, 44), turned(('x', (-15, 0, 12)[i]), ('y', (-9, 0, 6)[i]))) @ put((47, -y, -44)))
        stack_(b, -47, y, 45, 50.6, 3.3, 2.1, stack, 12, .35, None if not (hurt and not ruin and i == 0) else 38, seed=5); b.on('body')
    if ruin: felled(b, (-34, 26, 24), (-8, 2, 19), 3.1, 2.3, stack)
    stack_(b, -45.5, -4.5, 45, 26, 1.5, 1.3, pale, 8, .2) if not ruin else None; stack_(b, -56, 52, 0, 62, 1.2, 1., pale, 8, .2)
    # Two tanks with a cross of pipes on their lids
    cisterns(b, [(0, 53, 230, *([2.6] if hurt else [])), *([(-52, -33, 140)] if not ruin else [])], 0, 37.4, 15, 1.6, TANKW, .95, 6, 18, .2, lid=lid, ladder=60)
    if ruin: torn(b, -52, -33, 0, 38, 15, .45, TANKW, .9, 7, 26)
    # The yard: the black field of pipes between the front tank and the hall, a second one on it, and bundles from house to house
    legs = lambda x0, x1, y0, y1, n=3: [(x, y) for x in (x0, x1) for y in np.linspace(y0, y1, n)]
    if not ruin: tray(b, (-47.5, -11.2), (-71, -10), (10.4, 13), 21, legs=legs(-46, -13, -69, -12, 4)); tray(b, (-42, -21.5), (-60, -15), (13, 21.6), 22)
    else: tray(b, (-47.5, -11.2), (-71, -34), (0, 2.6), 21, M=put((-29.3, -53, 7), turned(('x', 7), ('y', -9)))); tray(b, (-36, -11.2), (-33, -10), (0, 2.6), 24, M=put((-24, -21, 8), turned(('x', -8), ('y', 11)))); tray(b, (-36, -18), (-56, -36), (0, 6), 22, M=put((-25, -44, 11), turned(('x', 14), ('y', 18), ('z', 12)))); bars(b, [((x, y, -1), (x + 1.5, y + 2, 9)) for x, y in legs(-44, -14, -68, -14, 3)], 1.1, sheet_metal(rgb(60, 66, 72), .45))
    tray(b, (-29.4, -11.2), (-10, 38), (11.4, 14.4), 23, legs=[(-20, -8), (-20, 14), (-20, 36)]) if not ruin else tray(b, (-29.4, -11.2), (-10, 38), (0, 3), 23, M=put((-20.3, 14, 5), turned(('y', -13), ('x', 5))))
    for i, (x, y, h) in enumerate((((12.8, 37.2), (39.5, 49.5), 6.4), ((12.8, 37.2), (-38.5, -28.5), 12.4), ((12.8, 37.2), (4, 16), 12))):
        if ruin and i: tray(b, x, y, (0, 1.9), 31 + i, .86, pitch=1.9, M=put((25, (y[0] + y[1]) / 2, 5.6), turned(('y', 21 if i == 1 else -19), ('x', 5)))); continue
        tray(b, x, y, (h - 1.9, h), 31 + i, .86, [(x_, y_) for x_ in (16, 34) for y_ in (y[0] + 1, y[1] - 1)], 1.9)
    hurt or [b.tube([(-34.6, y, 24), (-18, y + 6, 24), (-9, 44 + (y - 24) * .3, 24)], 1, around_tube(rgb(128, 116, 66), y), 6) for y in (24, 30)]
    if hurt: strewn(b, [(-62, -72), (60, -72), (60, 52), (-62, 68)], 12 if not ruin else 26, 10, (GREY, TIN * .6, TANKW * .8), 6)
    if hurt: heaps(b, GREY, ((-15, -40, 0), (4, 8), 2, 8), ((64, 22, 0), (5, 8), 2.2, 9), ((-31, 2, 0), (4, 7), 2.6, 9), *([((-27, 12, 0), (9, 15), 7, 18), ((-54, -14, 0), (9, 5), 4, 10), ((65, 26, 0), (6, 14), 4, 14), ((18, -12, 0), (6, 11), 3.6, 11), ((-17, -44, 0), (6, 12), 3.6, 11)] if ruin else []))
    return b

KINDS = kinds(cboilrfny=make)
