# The office over the noodle shop, on the plot of ChinaRetail01: a stained grey block of three storeys over its shops, squares of green glass on the long side behind; on the one before three rows of windows, no two of one width, some with pale blinds, broad concrete between them; striped awnings round its foot, tall boards at two corners, and on the grey roof a yellow board on its frame, three rows of fans and their ducts
# How it falls: its back is broken. Roof and walls hang down in the middle like a cloth, both ends stand; the board on the roof has slid into the hollow
from houses.asia2_rubble import *

SIZE = 1024; REPLACES = few('cbnretal03'); WALL, ROOF_, RIM, TEAL, YELLOW, GREEN_, RED_, BLUE, PALE, INK = rgb(147, 143, 128), rgb(92, 92, 87), rgb(94, 94, 88), rgb(84, 124, 120), rgb(196, 164, 66), rgb(44, 112, 62), rgb(168, 42, 38), rgb(62, 84, 148), rgb(208, 204, 190), rgb(38, 38, 42)
def stained(c, u, z, spots):
    """Old concrete in three tones, and out of each sill rust and water that have run down. spots: (from, to, sill) along it"""
    c.lay(c.all, WALL, .92); n = cloud(c.P * V(1, 1, 1.4), .07, 21, 4); c.col = c.col * (1 - .24 * step(.5, .62, n) + .13 * step(.44, .34, n))[:, None]; joints(c, (12., z, 0), dark=.18, wide=.2); run = cloud(np.c_[u, z * .05, u * 0], .75, 24, 3) - .5
    for a, e, z0 in spots: c.lay(np.clip(.6 * band(a - .5, e + .5, u, .5) * step(0, -.5, z - z0) * step(z0 - 6.5, z0 - .5, z + 9 * run) * (.45 + 3.2 * run), 0, .8), rgb(74, 62, 48))
    c.lay(.3 * step(42, 47, z + 8 * run), rgb(70, 70, 64)); c.lay(.5 * step(.56, .66, cloud(c.P, .15, 29, 4)) * step(.1, -.1, run), rgb(128, 104, 80) * .9)
def row_(c, u, z, at, low, high, frame, glass=rgb(58, 76, 78), pale=()):
    """Windows in a row, so many panes each: (from, to, panes); pale: of which a blind is drawn, by number over the row"""
    k = 0
    for a, e, n in at:
        pane(c, u, z, a, e, low, high, n, False, frame, glass=glass); w = (e - a) / n
        for j in range(n): (k + j) in pale and not (now['much'] and who(c, a, j) < now['much']) and c.lay(.9 * field(u, z, a + j * w + .25, a + (j + 1) * w - .25, low + .3, high - .3), rgb(172, 176, 164) * (.92 + .1 * ((k + j) % 2)))
        k += n
ROWS = ((((.6, 13.4, 3), (14.6, 24.4, 2)), ((26.8, 47.4, 7),), 35.8, 41.6, (7, 8, 9)), (((-.5, 4.8, 1), (7., 14.6, 2)), ((18, 29.6, 4), (31.6, 47.2, 5)), 24.2, 29.8, (1, 5)), (((.6, 9.4, 2), (10.4, 22, 3)), ((26, 47.4, 6),), 12.9, 18.3, (4,)))
def front_(c, u, z):
    """The long side to the street: each row another rhythm"""
    stained(c, u, z, [(a, e, low) for one_, two_, low, *_ in ROWS for a, e, _ in one_ + two_])
    for one_, two_, low, high, pale in ROWS: row_(c, u, z, one_ + two_, low, high, rgb(116, 112, 100), pale=pale)
def end_(c, u, z):
    """The narrow side: brown glass in green frames above, two small white windows and a wide one, a band of green glass, a dark one"""
    stained(c, u, z, [(.6, 28.6, 38.2), (2, 10.6, 30.4), (15.4, 28.6, 30.4), (.6, 28.6, 17)]); row_(c, u, z, ((.6, 28.6, 3),), 38.2, 42.8, rgb(44, 66, 52), rgb(92, 78, 74)); row_(c, u, z, ((2.2, 4.8, 1), (7.4, 10.2, 1)), 30.6, 34.8, rgb(206, 206, 198), rgb(44, 52, 56)); row_(c, u, z, ((15.4, 28.6, 4),), 30.4, 35, rgb(120, 132, 126), TEAL); row_(c, u, z, ((.3, 28.9, 8),), 24, 29, rgb(104, 124, 116), TEAL * .95); row_(c, u, z, ((.6, 28.6, 5),), 16.6, 21.2, rgb(70, 74, 72), rgb(50, 58, 60))
def squares(lit, seed):
    def f(c, u, v, w, h): curtain_wall(TEAL, rgb(112, 126, 118), (4, 2), lit, 1.35, seed=seed)(c, u, v, w, h); k = np.floor(u / w * 4) + 5 * np.floor(v / h * 2); c.col = c.col * (.84 + .3 * np.modf(np.abs(np.sin(k * 12.9 + seed)) * 43758.5)[0])[:, None]
    return f
def noodles(c, u, v, w, h): shopfront(RED_ * .8, glass=True, base=WALL)(c, u, v, w, h); signboard(c, u - .6, v - h * .7, w - 1.2, h * .23, YELLOW * .95, RED_ * .8, ['bowl', 'fish', 'bowl'], on=field(u, v, .6, w - .6, h * .7, h * .93), frame=.15)
LEVELS = [0, 11, 23, 35, 47.2]
TILES = sliced('A', front_, 48, 4, LEVELS) | sliced('B', end_, 29.2, 3, LEVELS) | {'g': (squares(.5, 3), None), 'G': (squares(0, 5), None), 's': (noodles, None), 'S': (shopfront(GREEN_ * .9, glass=True, base=WALL), None), 'u': (shopfront(BLUE, .2, WALL), None), 'n': (plain(WALL, 5, .4, rgb(132, 124, 108)), None), 'c': (lambda c, u, v, w, h: (plaster(rgb(182, 176, 148), 4)(c), pane(c, u, v, .8, w - .8, 3., h - 2.4, 4, False, rgb(150, 150, 138))), None), 'd': (lambda c, u, v, w, h: (plaster(WALL * .8, 5)(c), leaves(c, u, v, w / 2 - 2, w / 2 + 2, .1, 7.6, rgb(84, 88, 86))), None)}
def kind(i, j, n, s):
    if i == 2: return 'suS'[j % 3] if s == 0 else 'gG'[dice(i, j, s) > .5]
    if i == 0: return 'SuSS'[j % 4] if s == 0 else f'A{j}{s}'
    if i == 1: return 's' if s == 0 else f'B{j}{s}'
    return 'd' if s == 0 and j == 0 else 'n'
BLOCKS = {'house': Block(oblong(-29.8, 18.2, -14.8, 14.4), LEVELS, kind, TILES, 11.6, concrete(ROOF_, (12, 12), seed=5), plaster(RIM, 4), 1.5, seed=4)}
GROUND = oblong(-30, 18.6, -15, 14.8)
FIRES = {'damaged': [(-4, -15, 38, 9), (18, -4, 32, 8), (-16, 14, 36, 9), (-8, 2, 47, 9)], 'ruin': [(-6, -15, 30, 12), (18, -2, 30, 10), (-4, 2, 40, 12), (-24, -15, 42, 9), (-10, 14, 24, 11)], 'rubble': [(-4, 0, 6, 16)]}
stripes = lambda colour, other, y, deep, side=.2: awning(colour, y, deep, 2.6, side, other)

def side(b, x, y, turn, long, f, places=1):
    """What hangs on a bay, along a wall for itself: from the corner x, y; turn: the way of the wall"""
    f(b, [put((x, y, 0), turned(('x', 90), ('z', turn)))], long, 10)

@seasons(REPLACES)
def make(state='whole'):
    ruin, hit = state == 'ruin', state == 'damaged'; drop = 5. if ruin else 0; b, up = house('cbnretal03', state, BLOCKS, (GROUND, concrete(rgb(132, 128, 118), (6, 6))), FIRES.get(state, ()), gaps={'house': {(0, 1, 3), (0, 2, 3), (0, 2, 2)}} if ruin else {'house': {(0, 2, 3)}} if hit else (), drops={'house': drop} if ruin else (), colour=WALL * .96); strewn(b, GROUND, 44, 8.)
    if state == 'rubble':                                                # one corner still stands up to its fourth floor; before it lie the yellow board and the awnings
        crown(b, BLOCKS['house'], 8, 1.5, 6, {0: 9, 1: 6, 2: 36, 3: 10}, None, {0: 6, 1: 15, 2: 13, 3: 7}, .42); hill(b, (-28.4, 17), (-13.4, 13), 3, [(-14, 0, 7, 15), (6, 3, 9.5, 14)], (TEAL * .9, WALL * .8, rgb(120, 96, 70), rgb(56, 56, 56)), 5)
        for at, size, tip, t in (((-12, 2, 10.6), (15, 10), (14, 12), 24), ((6, 5, 13), (13, 9), (-18, 12), -20), ((-22, -5, 7), (11, 8), (20, -12), 50)): slab_of(b, at, size, tip, t, BLOCKS['house'].roof, 1.3, int(at[0]) % 9)
        sign_ = dict(edge=rgb(206, 196, 120), frame=.5); lay_board(b, (1, -9, 11.6), 50, -12, 17, 8.2, YELLOW * 1.05, RED_, ['bowl', 'lamp', 'fish'], roll=14, **sign_); lay_board(b, (24, -13, 1.4), 80, 30, 10, 9, INK, RED_ * 1.3, ['bowl']); lay_board(b, (10, 13, 11), 58, 150, 15, 5.4, RED_, PALE, ['lamp', 'fan', 'flower']); lay_board(b, (19.5, -3, 6.5), 30, 84, 20, 5.2, PALE, INK, ['leaf', 'fish', 'pot'], roll=-18)
        cloth = lambda one_, two_: lambda c: c.lay(c.all, np.where((np.floor(c.a / 1.5) % 2 == 0)[:, None], one_, two_), .9)
        slab_of(b, (-15, -18.4, 2.8), (22, 7), (36, 2), 4, cloth(GREEN_ * 1.25, GREEN_ * .9), .25, 3); slab_of(b, (22.6, 7, 3), (14, 6), (34, 0), 92, cloth(YELLOW, GREEN_), .25, 5); return b
    R = 47.2 - drop; tan = rgb(206, 184, 138); nail(b, in_walls(BLOCKS['house'].plan, [(0, (a + e) / 2, low) for one_, two_, low, high, _ in ROWS for a, e, n in one_ + two_ if e > 6] + [(0, 33, 35.8), (0, 42, 35.8), (0, 32, 12.9), (0, 42, 12.9), (1, 7, 38.2), (1, 22, 38.2), (1, 22, 30.4), (1, 10, 24), (1, 20, 16.6)], (7.5, 5.6)), .8, tan, 5)
    if not ruin: side(b, -22.4, -14.8, 0, 33.8, stripes(GREEN_ * 1.05, GREEN_ * .66, 11.6, 4.8)); side(b, 22.4, 14.4, 180, 23, stripes(YELLOW, GREEN_, 12.6, 4.4)); side(b, 18.2, -2.4, 90, 16.8, stripes(YELLOW, GREEN_, 12.6, 4.2))
    else: b.lean = put((0, 0, 0), turned(('y', -7))) @ put((-1.4, 0, 2.)); side(b, -22.4, -14.8, 0, 27, stripes(GREEN_ * 1.05, GREEN_ * .66, 11.6, 4.4)); b.lean = np.eye(4); side(b, 18.2, -2.4, 90, 10, stripes(YELLOW, GREEN_, 12.6, 4.2))
    if not ruin: hanging(b, 18.2, -12.8, 20.6, 0, 26, PALE, INK, ['pot', 'bowl', 'leaf', 'fish'], deep=5.2)
    else: b.lean = put((18.4, -12.8, 30), turned(('x', 14), ('y', 9))) @ put((-18.4, 12.8, -30)); hanging(b, 18.2, -12.8, 22.6, 0, 15, PALE * .8, INK, ['leaf', 'fish'], deep=5.2); b.lean = np.eye(4)
    hanging(b, 18.2, -12.6, 9.4, 0, 9.2, INK, RED_ * 1.3, ['bowl'], deep=9.6, shine=1.)
    if not ruin: hanging(b, 14.8, 14.4, 26.8, 90, 15, RED_, PALE, ['lamp', 'fan', 'flower'], deep=5.4); hanging(b, 14.8, 14.4, 42.6, 90, 8.6, BLUE, rgb(196, 120, 72), ['wave'], deep=4.8)
    hanging(b, 14.8, 14.4, 20.4, 90, 5.4, YELLOW, RED_, ['leaf'], deep=4.8)
    b.lean = np.eye(4) if not ruin else put((9, .2, R), turned(('y', -34), ('z', 6), ('x', 5))) @ put((-15, -.2, -47.2)); gantry(b, 15, .2, 47.2, 0, 16.6, 8.2, 3.6 if not ruin else .6, YELLOW * 1.02, RED_, ['bowl', 'lamp', 'fish'], legs=3, deep=6, edge=rgb(206, 196, 120), shine=.8); b.lean = np.eye(4)
    coolers(b, (-23.4, 4.8, R), 4, 2.6, 90, 2.4); duct(b, (-21.6, 6.4, R), (-10.4, 6.4, R), 1.9, 1.5); coolers(b, (-10, -8.6, R), 4, 2.6, 0, 2.4); duct(b, (-7.8, -6.8, R), (-7.8, 3.2, R), 1.9, 1.5)
    if state == 'whole': b.lean = put((0, 0, 0), turned(('z', -90))); escape(b, (-12, 10, -29.8), (11, 23, 35), (True, False, True), 2.2, 2.6, rgb(72, 74, 72)); b.lean = np.eye(4)
    if ruin: bent(b, *trough(0, 0, -16, 16, [(-31, 0, 0), (-6, 12, 9), (4, 11.5, 7.5), (19.5, .6, 2)]), 14, R)
    elif hit: bent(b, *trough(0, 0, -16, 16, [(-31, 0, 0), (-4, 2.8, 1.4), (19.5, 0, 0)]), 28, 47)
    return b
