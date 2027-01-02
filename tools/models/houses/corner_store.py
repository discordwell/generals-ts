# The store at the corner (ChinaRetail03): a broad house of five pale brown storeys with dark bands of windows under a red-brown roof, hung all over with boards: two upright ones over the pavement, a yellow one with two red discs, a row of orange ones, green and brown ones on the roof, a violet one behind, and striped awnings on both long sides
from houses.asia_faces import *

SIZE = 1024; REPLACES = replaces('cbnretal05', False)
TAN, STAIN, ROOF_, RIM, GLASS__ = rgb(192, 178, 144), rgb(148, 122, 102), rgb(102, 67, 42), rgb(164, 160, 110), rgb(70, 76, 82)
RED_, YELLOW, ORANGE, GREEN_, BROWN, VIOLET, WHITE, BLUE, INK = rgb(186, 32, 36), rgb(224, 190, 40), rgb(212, 106, 44), rgb(40, 128, 62), rgb(132, 72, 44), rgb(66, 56, 150), rgb(206, 206, 210), rgb(48, 78, 160), rgb(44, 40, 34)
LEVELS = [0, 12.4, 22.3, 32.2, 42.1, 52, 61]; X, Y = (-27.6, 20), (-24.5, 20.5)
def storey(n, seed, blind=.15):
    """Old plaster, a broad dark window of n panes in it"""
    def f(c, u, v, w, h): old(TAN, STAIN, seed, .45, None)(c); c.lay(band(h - .5, h + 1, v, .1), TAN * .78); n and glazed(c, u, v, (.7, w - .7, 3.3, h - 1.6), (n, 1), GLASS__, .42, TAN * .62, 0, seed=seed, tone=1.45, blind=blind)
    return f
def shop(seed, colour):
    def f(c, u, v, w, h): plaster(TAN * .86, seed, h)(c); glazed(c, u, v, (.6, w - .6, .7, 8.2), (3, 1), rgb(64, 78, 80), .35, colour * .8, 0, seed=seed, tone=1.6); c.lay(band(8.6, 11.6, v, .1), colour)
    return f
TILES = {'a': (storey(3, 3), None), 'b': (storey(3, 5, .3), None), 'A': (storey(3, 7), cooler(.9, .9)), 'w': (storey(1, 4), None), 'n': (storey(0, 6), None), 'N': (storey(0, 8), cooler(3., 3.)), 's': (shop(3, rgb(128, 66, 50)), None), 'S': (shop(5, rgb(70, 96, 84)), None), 'g': (lambda c, u, v, w, h: (plaster(TAN * .8, 5, h)(c), shutter(c, u, v, 1, w - 1, .2, 9.4, rgb(132, 132, 124))), None)}
def kind(i, j, n, s):
    k = dice(i, j, s, 4)
    if s == 0: return 'sS'[j % 2] if i in (1, 2, 0) else 'gn'[j % 2]
    return ('a', 'b', 'A')[int(k * 2.99)] if i != 3 or k > .3 else 'wN'[k < .1]
BLOCKS = {'house': Block(oblong(*X, *Y), LEVELS, kind, TILES, 9.2, sheet(ROOF_, ROOF_ * .78, 4, .6, 5.6, True, patches=[(6, 18, -20, -8), (-25, -18, 4, 18)], worn=rgb(124, 84, 46), wear=.5, stains=[(-5, 7, 7)]), plaster(RIM, 4), 1.5, seed=4, inside=rgb(132, 112, 92))}
WOUNDS = {'damaged': dict(house=[(-28, 21, 12, 42)]), 'ruin': dict(house=[(-29, 22, 24, 14), (21, -25, 13, 34)])}
BURNT = {'damaged': [(-6, -25, 25, 9), (20, 4, 46, 8), (4, 21, 35, 8), (-28, -8, 26, 9), (0, -6, 61, 10)], 'ruin': [(-8, -25, 25, 13), (20, 8, 27, 12), (4, 21, 25, 12), (-28, -8, 26, 13), (-2, -2, 56, 24)]}

def make(state='whole'):
    b, up = house('cbnretal05', state, BLOCKS, WOUNDS, (oblong(*X, *Y), None), BURNT.get(state, ()), True, colour=TAN * .9)
    if state == 'rubble': mound(b, oblong(-25, 17.5, -22, 18), 13, (TAN, TAN * .6, ROOF_, RED_ * .6), 5, posts=4, tall=(8, 14)); strew(b, oblong(-26, 19, -23, 19), 34, 4, (1.1, 3.), (TAN, TAN * .5, RED_ * .6)); lying(b, 10, 2, 14, 46, 10, 24, 13, YELLOW, RED_, ('discs', 2), 12); lying(b, -14, 9, 12, 32, 100, 28, 8, RED_, YELLOW, 'side', -14); lying(b, 0, -17, 10, 50, 260, 22, 7, GREEN_, INK, 'foot', 8); return b
    ruin = state == 'ruin'; whole = state == 'whole'; z = 61.
    def hang(x, y, h, turn, f): b.lean = put((x, y, h), turned(turn)) @ put((-x, -y, -h)); f(); b.lean = np.eye(4)              # from one nail only
    # ahead: the yellow field with its discs, a row of orange ones, the tall yellow one at the corner
    sign(b, 20.4, -2.2, 32.4, 0, 26.6, 14.6, YELLOW, RED_, ('discs', 2)); [sign(b, 20.5, y, 18.2 + (k % 2) * .6, 0, 10.8, 6.4, q, WHITE * .9, f) for k, (y, q, f) in enumerate(((-17.4, ORANGE, None), (-5.8, ORANGE * .9, 'foot'), (5.8, ORANGE, None))) if not (ruin and k == 0)]
    (lambda f: f() if not ruin else hang(20, 19.6, 61, ('x', 14), f))(lambda: flagboard(b, 20, 19.6, 20.6 if not ruin else 26, 0, 6.4, 41 if not ruin else 34, YELLOW, INK, 'foot'))
    flagboard(b, 20, -23.6, 8.8, 0, 6.2, 10.6, VIOLET * .8, rgb(150, 70, 150), 'head')
    # to the left: boards on the roof, a green and white awning, a red and white one, the tall red one behind
    strips = [(20, 20.5, 180, 44 if not ruin else 24, GREEN_, 24.4, 3.2, 3., WHITE), (18.6, 20.5, 180, 29, RED_, 12.8, 4.6, 2.8, WHITE)]
    for q in strips: strip(b, *q)
    if not ruin: sign(b, -4.6, 20.4, z + 1.3, 90, 23.4, 7.4, GREEN_, INK * 1.4, 'side', legs=3, deep=7); sign(b, -4.9, 20.1, z + 8.8, 90, 17.4, 7.6, BROWN, rgb(190, 130, 90), 'foot')
    else: b.lean = put((-2, 8, 53), turned(('x', 62), ('z', 14))); sign(b, 0, 0, 0, 90, 21, 7.4, GREEN_, INK * 1.4, 'side'); b.lean = np.eye(4)
    if whole: flagboard(b, -26.8, 20.5, 19, 90, 9.2, 42.6, RED_, YELLOW, 'head')
    elif not ruin: hang(-26, 20.5, 36, ('y', -9), lambda: flagboard(b, -24.6, 20.5, 19, 90, 9.2, 22, RED_, YELLOW, 'head'))
    # to the right: violet over the roof's edge, a long awning in blue and green, three small ones at the corner
    (lambda f: f() if not ruin else hang(-5, -24, 62, ('y', 12), f))(lambda: sign(b, -5, -24.4, z + 1.2, -90, 24, 8.6, VIOLET, WHITE, 'foot', legs=3, deep=6)); strip(b, -26.6, -24.5, 0, 45 if not ruin else 32, BLUE, 24.6, 3.2, 3.2, GREEN_ * 1.1)
    for k, q in enumerate((BLUE, WHITE, BLUE * 1.1)):
        if not (b.hurt and k == 2) and not (ruin and k == 1): flagboard(b, -26.6, -24.5, 28 + 8.9 * k, -90, 6., 8.2, q, WHITE if k != 1 else BLUE, 'head')
    for x in (-15.6, 6.8): up('house', x, 7, 4) and plant(b, (x, 7.4, z), (3.6, 8.4, 2.6), 0, rgb(130, 124, 112))
    up('house', -4.6, 7.2, 4) and plant(b, (-4.8, 7.2, z), (6.2, 6.2, 3.6), 0, rgb(72, 86, 90)); up('house', -4, -17, 4) and coolers(b, (-4, -17.2, z), 2, 3.9, 0, 2.6)
    up('house', 10, 12, 3) and skylight(b, (12, 13, z), (5, 5), 0, high=1.3); b.hurt or parapet_casts(b, oblong(*X, *Y), z, 1.5, 1.)
    if ruin: sag(b, [(-28, -25, 2), (20, -25, 0), (20, 21, 5), (-28, 21, 6), (-4, -25, 1), (-2, 21, 12), (-3, 0, 9)], [(0, 4, 6), (0, 6, 3), (3, 6, 5), (4, 1, 6), (1, 2, 6), (6, 2, 5)], 30, 61)
    b.hurt and strew(b, oblong(*X, *Y), 30 if not ruin else 42, 5, tones=(TAN, TAN * .5, SOOT * 1.3)); return b
