# The storehouse of the waterfront: grey corrugated walls, a roof of dark boards that falls off at one end, patched with lighter ones, one pane of glass in it, a blue door, a sliding door and a few small windows.
from houses.works_parts import *

ZINC_, BOARDS, BLUE = rgb(120, 121, 118), rgb(44, 35, 31), rgb(84, 128, 150)
BLOCK, KINK, LOW, TOP = (-38, 37.8, -21.6, 21.6), -12., 24.8, 30.
BURNS = {'whole': [], 'damaged': [(6, -4, 30, 17), (-26, 8, 27, 15), (28, 14, 30, 12), (26, -21, 16, 11), (-10, -21, 8, 8), (37, 8, 12, 10), (-38, -6, 10, 10)], 'ruin': [(4, 2, 29, 17), (-28, -8, 26, 14), (24, -21, 14, 13), (30, 12, 29, 12), (-20, -21, 10, 11), (-38, 8, 12, 12), (10, 21, 14, 12)], 'rubble': [(-16, 0, 6, 20), (14, 2, 6, 20), (36, -10, 4, 13), (10, -30, 0, 11)]}
BITES = {'damaged': [(37.8, -21.6, 6, 12)], 'ruin': [(37.8, -21.6, 14, 6), (-38, 12, 11, 7), (2, 21.6, 9, 12)]}

def zinc(c):
    """Sheets side by side, some darker, some patched, rust below their nails"""
    i, k = np.floor(c.t / 7.4), np.floor(c.z / 12.6); who = chances(5, i, k); c.lay(c.all, ZINC_, .7); c.col = c.col * (.84 + .28 * who)[:, None]; c.lay(.55 * (who > .84), rgb(112, 108, 92)); c.col = c.col * (.74 + .36 * ridges(c.t, 1.85))[:, None]; side = np.abs(c.N[:, 1]) > .6
    for x, z, w, h, tone in ((-19, 15, 3.6, 2.6, rgb(96, 92, 80)), (-5.5, 19, 3, 2.2, rgb(88, 92, 76)), (-31, 3.4, 4, 2.6, rgb(104, 98, 88)), (19, 3.4, 4.2, 2.4, rgb(94, 88, 78)), (33.4, 15, 2.6, 4.6, rgb(98, 92, 82)), (4, 3.6, 3, 2.6, rgb(108, 104, 94))): d = np.maximum(np.abs(c.x - x) - w, np.abs(c.z - z) - h); c.lay(.85 * side * step(.15, -.1, d), tone); c.col = c.col * (1 - .35 * side * np.exp(-(d / .22) ** 2))[:, None]
    joints(c, (12.6, c.z, 0), dark=.28, wide=.24); n = cloud(np.c_[c.t * .34, c.z * .05, c.t * 0], 1., 5, 2)
    c.lay(.36 * step(.54, .70, n), rgb(122, 88, 62)); c.lay(.45 * step(5, .5, c.z + 3 * (cloud(c.P, .4, 8, 2) - .5)), rgb(92, 82, 66)); c.col = c.col * 1.0
def boards(c):
    """Dark boards from ridge to eaves, each of another age, with the pale ones that somebody has nailed over the leaks"""
    i = np.floor(c.x / 2.3); k = np.floor(c.y / 11 + 1.7 * chances(3, i, i * 0)); who = chances(7, i, k); c.lay(c.all, BOARDS, .95); c.col = c.col * (.68 + .62 * who)[:, None]; joints(c, (2.3, c.x, 0), dark=.38, wide=.26); blotch(c, 1.12, .84, .09, 5); up = c.N[:, 2] > .5
    for x, y, t, w, h in ((27, -14, 20, 7.5, 1.5), (26, -11, 24, 7, 1.3), (-28, 8, 100, 7, 1.4), (-24.5, 9, 96, 6, 1.3), (4, 15, -8, 7, 1.5)): a = math.radians(t); u, v = (c.x - x) * math.cos(a) + (c.y - y) * math.sin(a), -(c.x - x) * math.sin(a) + (c.y - y) * math.cos(a); on = up * step(.15, -.15, np.maximum(np.abs(u) - w, np.abs(v) - h)); c.lay(on, rgb(96, 80, 58)); c.col = c.col * (1 - .3 * on * step(.5, .1, np.abs(v)))[:, None]
    c.lies -= .42                                                        # this house stands on no snowy map that people play, and on sand its roof has to stay nearly black

def make(state):
    b = Works(zinc, state, 512, BURNS[state], keep=FORTS); b.grime = 1.35; b.look |= dict(dusty=.3); breaks(3.1, 3.7, rgb(112, 92, 74)); hurt, ruin = b.hurt, b.ruin; b.bites = bites = BITES.get(state, []); p = rect(*BLOCK); inside = lambda c: (zinc(c), np.multiply(c.col, .5, out=c.col)); beam = rgb(92, 72, 54); post = sheet_metal(rgb(112, 110, 104), .5)
    if b.down:                                                           # the long wall behind still stands, the rest lies on what was stored here
        stumps(b, p, (5, 15), thick=.7, paint=zinc, inside=inside, gone=[(-38, -4, 9), (20, -21.6, 7)], seed=6, gap=12); inside_of(b, p); b.add([panel(np.eye(4), [(-13, 0), (14, 0), (15, 15), (9, 17), (3, 14), (-4, 19), (-11, 16)]), panel(put((0, 0, -.5)), [(-13, 0), (14, 0), (15, 15), (9, 17), (3, 14), (-4, 19), (-11, 16)], (), True)], zinc, put((14, 21.4, 9), turned(('x', 84))))
        heaps(b, rgb(150, 144, 132), ((-14, -2, .5), (18, 15), 13, 20), ((14, 4, .5), (17, 14), 11, 18), ((28, -8, .5), (9, 10), 8, 9), ((10, -27, 0), (13, 6), 4, 9), ((42, 6, 0), (5, 10), 3, 7)); [b.crate(q, (4.4, 4.4, 4), t) for q, t in (((2, -6, 11), 24), ((-26, 8, 9), -14), ((20, 12, 9), 50))]
        plate(b, rect(-20, 20, -15, 15), put((-34, -2, 8), turned(('y', -20), ('x', 6), ('z', 12))), .8, boards, [ragged(4, 2, 5, 3)], [(20, 15, 10), (20, -15, 8)], beam); plate(b, rect(-9, 9, -7, 7), put((16, -2, 13), turned(('x', 18), ('y', -12), ('z', 30))), .8, boards, (), [(9, 7, 6)], beam, seed=5)
        b.rods([((38, -20, 0), (52, -24, 16)), ((-36, 20, 0), (-46, 26, 14)), ((6, 10, 4), (18, 20, 20)), ((-20, -14, 3), (-32, -22, 15))], .5, post, 4); b.casts(EDGE_(BLOCK, -1), (-1, 7)); return b
    G = lambda i: ((0, 0), (1, 0), (0, 1), (1, 1)); w = lambda s, at, low, lit=True: front(b, p, s, at, 4.4, low, low + 4, 2, 2, G if lit else lambda i: (), .35, post=.5, stone=rgb(146, 142, 130), glass_=BLUE * .8, frame=.35)
    L = 75.8; slide = lambda s, at: opening(s, at, 9, 0, 9.6, deep=.4, fill=lambda c, u, v: (c.lay(c.all, rgb(126, 120, 108), .7), c.lay(.6 * step(.5, .68, cloud(c.P, .3, 6, 3)), rgb(112, 84, 62)), np.multiply(c.col, (1 - .4 * np.exp(-(np.abs(u - 4.5) / .25) ** 2) - .16 * (np.abs(v - 5) < .25))[:, None], out=c.col)), frame=.5)
    house(b, p, (-1, LOW), .8, [door(0, 10.4, 5.4, 0, 8.4, BLUE * .8, frame=.45), slide(0, 29), slide(2, 46)] + [o for low in (4.4, 12.6) for o in w(0, (50.4, 65), low) + w(2, (11, 24), low) + w(1, (12, 31), low)] + w(3, (12, 31), 11, False), bites, zinc, inside, w=.08)
    if FORT[0]: bars(b, [(move(M, V(.5, -3.1, z0)[None])[0], move(M, V(.5, 3.1, z1)[None])[0]) for s, at, low in [(0, q, z) for q in (50.4, 65) for z in (4.4, 12.6)] + [(2, q, z) for q in (11, 24) for z in (4.4, 12.6)] + [(1, q, z) for q in (12, 31) for z in (4.4, 12.6)] + [(3, q, 11) for q in (12, 31)] for M in [wall_at(p, s, at)] if not b.burnt(*M[:2, 3], low + 2) for z0, z1 in ((low - .6, low + 4.6), (low + 4.6, low - .6))], .35, lambda c: c.lay(c.all, rgb(204, 146, 86)), 1.25)          # two boards crosswise over each window
    if FORT[0]:                                                          # and the colour of who holds it along the edge of the roof
        b.on('HOUSECOLOR'); line = [(-39.6, LOW + .2), (KINK, TOP + .2), (39.4, TOP + .2)]; cuts = [(37.8, -21.6, 10)] if hurt else []; sheets = []
        for y, s in ((-22.9, -1), (22.9, 1)):
            for (x, z), (u, w) in zip(line, line[1:]):
                u = min(u, 30.) if hurt and s < 0 else u; q = [(x, y, z), (u, y, w), (u, y + s * 1.1, w), (x, y + s * 1.1, z)]; sheets += [face(np.array(q[:: -s]), unit(np.cross(V(u - x, 0, w - z), V(0, 1, 0)))), face(np.array([(x, y + s * 1.1, z - 1.), (u, y + s * 1.1, w - 1.), (u, y + s * 1.1, w), (x, y + s * 1.1, z)][:: -s]), V(0, s, 0))]
        for x, z, s in ((-39.2, LOW + .2, -1), (39.1, TOP + .2, 1)):
            lo = -24.6 if not (hurt and s > 0) else -13; q = [(x, lo, z), (x, 24.6, z), (x + s * 1., 24.6, z), (x + s * 1., lo, z)]; sheets += [face(np.array(q[:: -s]), up_), face(np.array([(x + s * 1., lo, z - 1.), (x + s * 1., 24.6, z - 1.), (x + s * 1., 24.6, z), (x + s * 1., lo, z)][:: s]), V(s, 0, 0))]
        b.add(sheets, lambda c: (army(c), np.multiply(c.col, 1.22, out=c.col), np.subtract(c.lies, .6, out=c.lies))); b.on('body')
    for y, s in ((-21.6, -1), (21.6, 1)):                                # the walls go on above the eaves up to the roof
        x1 = 37.8 if not (hurt and s < 0) else 30 if not ruin else 22; b.add([face(np.array([(-38, y, LOW), (x1, y, LOW), (x1, y, TOP), (KINK, y, TOP)]), V(0, s, 0))], zinc, fine=.9)
    b.add([face(np.array([(37.8, -21.6 + (8 if hurt else 0) + 7 * ruin, LOW), (37.8, 21.6, LOW), (37.8, 21.6, TOP), (37.8, -21.6 + (8 if hurt else 0) + 7 * ruin, TOP)]), V(1, 0, 0))], zinc, fine=.9)
    for s, y in ((0, -21.6), (1, -21.6), (0, 21.6), (1, 21.6)): ruin and (s, y) == (1, -21.6) or bars(b, [((38.1 * (1 if s else -1), y * 1.01, -1), (38.1 * (1 if s else -1), y * 1.01, TOP if s else LOW))], 1.1, post)
    b.box((-13.4, -4.6), (-22.6, -21.5), (11, 13.4), lambda c: (c.lay(c.all, rgb(176, 140, 52)), blotch(c, 1.1, .8, .3, 4)), w=.12)          # a plain yellow board over the sliding door
    # The roof: the sloping end and the level part, each a field of boards with its edge
    run = math.hypot(KINK + 39, TOP - LOW); slope = put((-39, 0, LOW + .5), np.stack([V(KINK + 39, 0, TOP - LOW) / run, V(0, 1, 0), V(-(TOP - LOW), 0, KINK + 39) / run], 1)); flat_ = put((KINK, 0, TOP + .5)); since = len(b.pieces); wide = 38.9 - KINK; holes = [] if not hurt else [ragged(16, -4, (7, 5), 4, 13)] if not ruin else [ragged(17, 1, (10, 8), 4, 15)]
    two = [(0, -22.6), (wide, -22.6), (wide, 22.6), (0, 22.6)]; two = bitten(two, [(wide, -22.6, 9 if not ruin else 17)], 3) if hurt else flatly(two); one = [(0, -22.6), (run, -22.6), (run, 22.6), (0, 22.6)]; one = bitten(one, [(0, 12, 11)], 4) if ruin else flatly(one)
    for M, q, h in ((slope, one, [] if not ruin else [ragged(14, -9, (5, 6), 6, 11)]), (flat_, two, holes)): b.add([panel(M, q, h)], boards, fine=1.1); b.add([rim(M, q, .9)] + [rim(M, x, .9, False) for x in h], beam, fine=.5)
    if hurt: b.rods([((KINK, y, TOP - 1), (37, y, TOP - 1)) for y in (-14, -5, 4, 13)][1 if ruin else 0:], .6, beam, 4); b.floor(EDGE_(BLOCK, -1), .5, rgb(58, 52, 46), fine=.3); b.floor(EDGE_(BLOCK, -1), 20 if not ruin else 13, rgb(30, 27, 25), [] if not ruin else [], fine=.2)
    if not ruin:
        def pane_(c): c.lay(c.all, rgb(96, 92, 84), .7); d = np.maximum(np.abs(c.a) - 3.5, np.abs(c.b) - 4); m = step(.1, -.2, d) * (c.LN[:, 2] > .5) * (1 - step(.45, .25, np.minimum(np.abs(c.a), np.abs(c.b)))); c.lay(m, rgb(108, 112, 106) if not hurt else DARK); blotch(c, 1.1, .85, .3, 4); c.glow = c.glow + (m * (not hurt))[:, None] * NIGHTLIGHT; c.lies -= .5 * m
        b.box((24, 33), (-5, 5), (TOP, TOP + 2), pane_, w=.3)
    if ruin: sunk(b, lambda x, y: 7 * np.exp(-((x - 6) / 16) ** 2 - ((y - 1) / 15) ** 2) + 5 * np.clip((x - 8) / 30, 0, 1) * np.clip((6 - y) / 28, 0, 1), 20, 29, b.pieces[since:])
    if hurt: scraps(b, [(41, -24, .3, 30, 8, 4), (-4, -27, .3, 80, 7, 3.4)] + [(44, -14, .4, 70, 11, 5), (-42, 14, .4, 20, 9, 5), (20, -29, .4, 10, 10, 4)] * ruin, colours=(rgb(120, 116, 108), rgb(106, 84, 66))); heaps(b, rgb(130, 122, 110), ((41, -20, 0), (5, 6), 2.2, 8), *([((-42, 10, 0), (5, 9), 3, 9), ((2, 26, 0), (8, 4), 2.6, 8), ((24, -26, 0), (11, 5), 3, 9)] if ruin else []))
    ruin and b.rods([((40, -19, 0), (51, -28, 7)), ((-40, -12, 0), (-52, -18, 4))], .5, post, 4)
    b.cast.append(solid([np.array([(-37.6, y, -1), (37.4, y, -1), (37.4, y, TOP - .4 - 4 * ruin), (KINK, y, TOP - .4 - 3 * ruin), (-37.6, y, LOW - .2)]) for y in (-21.2, 21.2)], 0)); return b

KINDS = kinds(cbwrfwhrs1=make)
