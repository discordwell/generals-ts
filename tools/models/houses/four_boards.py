# The store with four boards, on the plot of ChinaRetail02: a small square house of red-brown plaster, two storeys over its shops, single sash windows to the street and bands of small panes on its other sides, a green and a pink board above its striped awnings, and round its roof four great boards, each for another shop, held from behind by iron struts
# How it falls: folded in the middle. Roof and walls have given way along one crease, and the four boards lean to each other over it
from houses.asia2_rubble import *

SIZE = 1024; REPLACES = few('cbnretal04'); WALL, DARK_, ROOF_, INK, GREEN_, RED_, PINK, PALE, TEAL, SAND_, ORANGE, YELLOW = rgb(160, 106, 91), rgb(104, 66, 58), rgb(112, 110, 110), rgb(34, 38, 40), rgb(72, 178, 92), rgb(160, 40, 50), rgb(188, 120, 158), rgb(204, 200, 186), rgb(56, 126, 136), rgb(206, 178, 102), rgb(190, 104, 62), rgb(196, 176, 62)
def brown_(c, u, z, sills):
    """Brown plaster, darker where it has run down from sills and rim"""
    old(WALL, DARK_, 3, .5)(c); run = cloud(np.c_[u, z * .05, u * 0], .8, 24, 3) - .5; joints(c, (1.5, z, 0), dark=.07, wide=.2)
    for a, e, z0 in sills: c.lay(np.clip(.55 * band(a - .4, e + .4, u, .4) * step(0, -.4, z - z0) * step(z0 - 5.5, z0 - .5, z + 8 * run) * (.45 + 3.2 * run), 0, .8), rgb(72, 46, 40))
    c.lay(.35 * step(31, 35.6, z + 7 * run), rgb(84, 54, 48))
def sash(c, u, z, a, e, low, high, up):
    """One window with two sashes, pale frame, dark room; up: how far its lower sash is open"""
    pane(c, u, z, a, e, low, high, 1, False, rgb(172, 170, 162), glass=rgb(42, 50, 56), across=1)
    if not now['much']: m = low + (high - low) * (.5 + .3 * up); c.lay(field(u, z, a + .25, e - .25, low + .2, low + (high - low) * .3 * up + .1), rgb(20, 22, 26)); c.lay(.8 * field(u, z, a + .3, e - .3, m + .2, high - .3), rgb(112, 120, 118) * (.8 + .5 * up))
SASHES = {24.6: (3., 6.5, 10., 23.4, 27.4, 31.2)}; LOWER = (3., 6.6, 10.2, 24.6, 28.2); BRIGHT_ = rgb(54, 166, 66)
def front_(c, u, z):
    at = [(a, 24.8, 30.6) for a in SASHES[24.6]] + [(a, 16., 21.4) for a in LOWER]; brown_(c, u, z, [(a, a + 3.1, low) for a, low, _ in at]); [sash(c, u, z, a, a + 3.1, low, high, float(one(a, low))) for a, low, high in at]; c.lay(field(u, z, 13.3, 15.4, 24.8, 27.), rgb(196, 192, 180)); c.lay(field(u, z, 13.6, 15.1, 25.1, 26.7) * ridges(z, .5), DARK); signboard(c, u - 15.2, z - 11.2, 8.6, 3.9, rgb(34, 116, 66), PALE, ['leaf', 'pot'], on=field(u, z, 15.2, 23.8, 11.2, 15.1), edge=rgb(150, 176, 130), frame=.25, shine=0.)
def band_(c, u, z, long):
    brown_(c, u, z, [(.6, long - .6, 24.6), (.6, long - .6, 15.4)])
    for low, high in ((24.8, 30.4), (15.6, 21.)): pane(c, u, z, .6, long - .6, low, high, round(long / 3), False, rgb(40, 58, 50), glass=rgb(62, 70, 74), across=1); [c.lay(.75 * field(u, z, k * 6.1 + 1.2, k * 6.1 + 3.4, low + .4, high - .5) * (not now['much']), rgb(136, 140, 132)) for k in range(int(long / 6.1)) if one(k, low) > .55]
def end_(c, u, z): band_(c, u, z, 29.4); signboard(c, u - 8, z - 11.2, 12.6, 3.7, rgb(196, 104, 176), PALE, ['flower', 'shoe', 'flower'], on=field(u, z, 8, 20.6, 11.2, 14.9), edge=PALE, frame=.25, shine=0.)
def back_(c, u, z): band_(c, u, z, 36.6)
def fair(c, u, v, w, h): shopfront(GREEN_ * .7, glass=True, base=WALL * .9)(c, u, v, w, h); signboard(c, u - .5, v - h * .7, w - 1., h * .24, rgb(40, 96, 62), PALE, ['leaf', 'pot', 'leaf'], on=field(u, v, .5, w - .5, h * .7, h * .94), frame=.12)
LEVELS = [0, 11, 23.3, 35.6]
TILES = sliced('A', front_, 36.6, 3, LEVELS) | sliced('B', end_, 29.4, 2, LEVELS) | sliced('C', back_, 36.6, 3, LEVELS) | {'s': (fair, None), 'S': (shopfront(PINK * .9, glass=True, base=WALL * .9), None), 'u': (shopfront(TEAL, .5, WALL * .9), None), 'w': (panes(WALL, 2, 2.4, 2.6, 2.4, 2, (0,), coat=old(WALL, DARK_, 5, .7)), None), 'n': (plain(WALL, 6, .7, DARK_), None), 'd': (lambda c, u, v, w, h: (old(WALL, DARK_, 5, .7)(c), leaves(c, u, v, w / 2 - 2, w / 2 + 2, .1, 7.4, rgb(70, 78, 76))), None)}
def kind(i, j, n, s):
    if s == 0: return {0: 'sSs', 1: 'us', 2: 'uSu', 3: 'dn'}[i][j % len({0: 'sSs', 1: 'us', 2: 'uSu', 3: 'dn'}[i])]
    return 'wn'[dice(i, j, s) > .7] if i == 3 else f'{"ABC"[i]}{j}{s}'
BLOCKS = {'house': Block(oblong(-18.3, 18.3, -14.8, 14.6), LEVELS, kind, TILES, 12.2, concrete(ROOF_, (9, 9), seed=5), plaster(DARK_, 4), 1.3, seed=4)}
GROUND = oblong(-18.6, 18.6, -15, 15)
FIRES = {'damaged': [(4, -15, 24, 8), (18, 2, 22, 9), (-4, 14, 26, 9), (-4, 2, 35, 8)], 'ruin': [(-4, -14, 26, 10), (18, 0, 16, 9), (-2, 4, 30, 11), (-16, 14, 20, 9)], 'rubble': [(0, 0, 5, 14)]}

@seasons(REPLACES)
def make(state='whole'):
    ruin, hit = state == 'ruin', state == 'damaged'; drop = 3.5 if ruin else 0; b, up = house('cbnretal04', state, BLOCKS, (GROUND, concrete(rgb(132, 126, 118), (6, 6))), FIRES.get(state, ()), gaps={'house': {(1, 1, 2)}} if ruin else (), drops={'house': drop} if ruin else (), colour=WALL * 1.05); strewn(b, GROUND, 40, 8.)
    if state == 'rubble':                                                # the house is gone; what one sees are its boards, thrown over each other: green, red and blue, yellow
        crown(b, BLOCKS['house'], 6, 1.8, 6, {0: 5, 1: 6, 2: 9, 3: 23}, None, {0: 4, 2: 8, 3: 7}, .4); hill(b, (-17, 17), (-13.4, 13.2), 2.6, [(2, 0, 8, 15)], (WALL * .9, DARK_, PALE * .6, rgb(60, 58, 58)), 5)
        lay_board(b, (-2, -6, 11), 44, -8, 23.6, 9.6, BRIGHT_, [PALE], ['pot', 'leaf', 'pot'], roll=7, edge=PALE, frame=.5); lay_board(b, (11, 4, 11.4), 52, 66, 17, 9.6, RED_ * 1.2, rgb(84, 84, 190), ['flower', 'lamp'], roll=-10, edge=PALE, frame=.5); lay_board(b, (-4, 8, 11), 60, 160, 23.6, 9.6, INK, GREEN_, ['fish', 'sun', 'fish'], roll=9, edge=GREEN_ * .8); lay_board(b, (-21, -5, 2.6), 70, -72, 17, 9.6, ORANGE, rgb(70, 92, 140), ['fan', 'shoe'], roll=4)
        lay_board(b, (20, -12, 5.6), 34, 48, 17, 5.2, rgb(60, 70, 84), YELLOW * 1.1, ['bowl', 'fish', 'pot'], roll=-20, edge=YELLOW, frame=.4); cloth = lambda one_, two_: lambda c: c.lay(c.all, np.where((np.floor(c.a / 1.5) % 2 == 0)[:, None], one_, two_), .9); slab_of(b, (-4, -17.4, 2.6), (24, 6), (34, 0), 5, cloth(PINK * 1.1, rgb(206, 170, 190)), .25, 4); slab_of(b, (6, 17.6, 2.4), (18, 6), (-34, 0), -6, cloth(TEAL, SAND_), .25, 5)
        slab_of(b, (-8, 1, 10.6), (9, 8), (12, 16), 30, plaster(rgb(176, 170, 152), 4), 1., 5); girders(b, [((-6, -2, 9), (-1, 3, 17)), ((5, -3, 9), (13, -6, 15))], .35, rgb(96, 92, 88)); return b
    nail(b, in_walls(BLOCKS['house'].plan, [(0, a + 1.5, 24.8) for a in SASHES[24.6]] + [(0, a + 1.5, 16) for a in LOWER], (4.2, 5.6)) + in_walls(BLOCKS['house'].plan, [(i, u, z_) for i, n in ((1, 3), (2, 4)) for z_ in (24.8, 15.6) for u in np.linspace(5, 24.4 if i == 1 else 31.6, n)], (7.5, 5.4)), .6, rgb(206, 184, 138), 7)
    line = lambda x, y, turn, long, f: f(b, [put((x, y, 0), turned(('x', 90), ('z', turn)))], long, 9)
    boards = {'front': (0, -14.2, -90, 23.6, BRIGHT_, [PALE, rgb(206, 70, 40), PALE], ['pot', 'leaf', 'pot']), 'back': (0, 14, 90, 23.6, INK, GREEN_, ['fish', 'sun', 'fish']), 'right': (17.6, 0, 0, 17, RED_, rgb(96, 96, 176), ['flower', 'lamp']), 'left': (-17.6, 0, 180, 17, ORANGE, rgb(70, 92, 140), ['fan', 'shoe'])}; fall = {'whole': {}, 'damaged': {'left': ('y', 26), 'front': ('x', -7)}, 'ruin': {'front': ('x', -38), 'left': ('y', 44), 'right': ('y', -46), 'back': ('x', 16)}}[state]
    for k, (x, y, out, wide, ground, ink, marks) in boards.items():
        ground = ground * (.66 if ruin else 1.)
        if k in fall: m = .84 if ruin else 1.; b.lean = put((x * m, y * m, 35.8), turned(fall[k])) @ put((-x, -y, -35.8))
        gantry(b, x, y, 35.6, out, wide, 9.6, 1., ground, ink, marks, legs=3, deep=5 if k not in fall else 1.5, both_=False, shine=.9, frame=.45); b.lean = np.eye(4)
    tip = 0 if not ruin else -8; b.lean = put((-14, -14.8, 8), turned(('y', -tip))) @ put((14, 14.8, -8)); line(-16.8, -14.8, 0, 34, awning(PINK, 10.8, 3.4, 2.6, .2, rgb(206, 170, 190))); b.lean = np.eye(4); [line(x, 14.6, 180, 16.6, awning(TEAL, 10.8, 4.2, 2.6, .2, SAND_)) for x in ((17., -.6) if not ruin else (17.,))]
    b.lean = put((18.3, -12.6, 34), turned(('x', 0 if not ruin else 16))) @ put((-18.3, 12.6, -34)); hanging(b, 18.3, -12.6, 15.6, 0, 19, rgb(60, 70, 84), YELLOW, ['bowl', 'fish', 'pot'], deep=5.2); b.lean = np.eye(4); hanging(b, 18.3, -12.4, 9.4, 0, 4.6, YELLOW, INK, ['wave', 'sun'], deep=9.)
    if not ruin: hanging(b, -15.8, 14.6, 15.6, 90, 19, RED_, PALE, ['lamp', 'flower', 'fan'], deep=5.); hanging(b, -15.8, 14.6, 10.4, 90, 4.4, rgb(64, 84, 150), PALE, ['wave'], deep=5.)
    R = 35.6 - drop; b.lean = put((-6, 5, R), turned(('y', 20 if ruin else 0))) @ put((6, -5, -35.6)); hut(b, (-10, -3), (1.5, 8.), 35.6, 6, rgb(176, 170, 152), rgb(160, 156, 142), 0, .25); b.lean = np.eye(4); coolers(b, (6.4, 8, R), 4, 2.7, 0, 2.6)
    if ruin: bent(b, [(-19, -16, .5), (-3, -16, 12), (19, -16, 1), (19, 16, 3.5), (2, 16, 9), (-19, 16, 0)], [(0, 1, 5), (1, 4, 5), (1, 2, 4), (2, 3, 4)], 11.5, R)
    elif hit: bent(b, [(-19, -16, 2.4), (3, -16, .8), (19, -16, 0), (19, 16, 0), (-19, 16, .4)], [(0, 1, 4), (1, 3, 4), (1, 2, 3)], 20, 35)
    return b
