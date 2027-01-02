# The filling station by the country road, on the plot of GasStation03: a small house of old ochre plaster below a roof of round tiles with a yellow board on its slope, a paved yard before it, two pumps on an island of stone, tyres, an orange telephone on the wall
# How it falls: what burnt was the yard. It is black, one pump is a stump; the front wall has gone down on its knees and the tiled roof sags after it
from houses.asia2_rubble import *

REPLACES = names('cbngasst'); OCHRE, BELOW, TILE_, PAVE, YELLOW, RED_, ORANGE, BLUEISH = rgb(176, 142, 100), rgb(132, 92, 66), rgb(139, 92, 72), rgb(160, 124, 92), rgb(204, 156, 62), rgb(150, 52, 38), rgb(206, 98, 40), rgb(64, 72, 84)
coat_ = lambda seed: old(OCHRE, BELOW, seed, .8)
def front_(j):
    def f(c, u, v, w, h):
        coat_(4)(c)
        if j == 1: leaves(c, u, v, w * .1, w * .62, .2, 10.4, BLUEISH); c.lay(field(u, v, w * .1 - .6, w * .62 + .6, 10.5, 11.3), BELOW)
        if j == 2: pane(c, u, v, .8, w - 1.4, 3.8, 11.6, 1, True, rgb(70, 74, 66), glass=rgb(58, 62, 44), colour=V(1.45, 1.16, .1)); c.lay(field(u, v, .4, w - 1., 12, 13.1), rgb(70, 84, 62))
        if j == 0: pane(c, u, v, 2., w - 1.6, 4.6, 11., 1, True, BELOW * .8, glass=rgb(58, 62, 44), colour=V(1.45, 1.16, .1))
    return f
TILES = {'0': (front_(0), None), '1': (front_(1), None), '2': (front_(2), None), 'w': (panes(OCHRE, 1, 4.6, 5, 6., 2, (), coat=coat_(5), frame=BELOW * .8), None), 'n': (plain(OCHRE, 7, .8, BELOW), None)}
kind = lambda i, j, n, s: '012'[j % 3] if i == 0 else 'w' if (i == 2 and j == 1) or (i == 3 and j == 1) else 'n'
X, Y = (-15.8, 14.2), (8.6, 31.4)
BLOCKS = {'house': Block(oblong(*X, *Y), [0, 17.4], kind, TILES, 10, plaster(BELOW * .6), None, .1, False, 3, rgb(150, 120, 88))}
GROUND = oblong(-16.4, 14.8, -6.5, 32)
FIRES = {'damaged': [(2, 9, 14, 8), (8, 20, 24, 8), (0, -26, 3, 7)], 'ruin': [(-2, 8, 12, 11), (-4, 22, 22, 9), (0, -20, 1, 16), (4, 0, 1, 13)], 'rubble': [(-6, -2, .5, 11), (6, 3, .5, 9), (0, -25, 1, 9)]}
def pump(b, x, y):
    def skin(c): c.lay(c.all, rgb(150, 154, 152), .5); f = (np.abs(c.LN[:, 1]) > .5); c.lay(f * field(c.a, c.c, -1.2, 1.2, 4., 6.2, .1), rgb(206, 206, 190)); c.lay(f * field(c.a, c.c, -.8, .8, 4.5, 5.6, .1), DARK); c.lay(band(2.2, 3., c.c, .1), RED_); c.lay(.5 * step(1, 0, c.c), DARK); c.glow = c.glow + V(1., .8, .14) * (1.1 * f * field(c.a, c.c, -1.3, 1.3, 3.8, 6.4, .1) * (now['much'] == 0))[:, None]
    b.box((-1.7, 1.7), (-1.15, 1.15), (-.2, 7.2), skin, at=[put((x, y, .8))], w=.3, fine=1.1); b.tube([(x + 1.7, y, 5), (x + 3., y, 4.4), (x + 2.9, y, 1.8), (x + 2., y, 2.6)], .2, DARK * 1.3, 4, fine=.6)

@seasons(REPLACES)
def make(state='whole'):
    b, up = house('cbngasst', state, BLOCKS, (GROUND, concrete(PAVE, (5, 5), seed=4)), FIRES.get(state, ()), gaps={'house': {(0, 2, 0)}} if state == 'ruin' else (), colour=OCHRE * .95); strewn(b, oblong(-16.4, 14.8, -28, 32), 42, 7.)
    gone, ruin = state == 'rubble', state == 'ruin'; b.slab([(-10, -29), (5.8, -29), (5.8, -22.6), (-10, -22.6)], .8, 2, concrete(PAVE * 1.05, (4, 4), seed=5), fine=.8); b.casts(oblong(-9, 5, -28, -23.4), (-1, .4))
    for x in (-5.5, 1): (pump(b, x, -25.8) if not (gone or ruin and x > 0) else b.box((x - 1.6, x + 1.6), (-27, -24.6), (.5, 2.), lambda c: c.lay(c.all, SOOT * 1.3), w=.2, fine=.6))
    b.round([(0, 1.3), (3.2, 1.45), (3.4, 1.2), (3.4, 0)], put((8.6, -25.8, 0), UP), metal(RED_ * .9, rust=.4), 10, w=.1, fine=.7)
    for q, s in (((-20.6, 12.2, 0), 1.), ((-21.2, 16., 0), .95), ((-20.9, 12.4, 1.6), .95), ((17, 24, 0), 1.)): b.round([(0, 1.), (0, 2.3 * s), (1.5, 2.3 * s), (1.5, 1.), (.5, .9), (.5, 0)], put(q, UP), lambda c: (c.lay(c.all, DARK * 1.3, .95), c.lay(step(1.2, 1., np.hypot(c.b, c.c)) * .9, rgb(150, 150, 146))), 12, w=.3, fine=.7)
    if gone:                                                             # its tiled roof lies in two sheets on what is left of its walls, the yellow board on it
        crown(b, BLOCKS['house'], 6, 1.8, 5, {0: 4, 1: 7, 2: 10, 3: 8}, None, {0: 3.4}, .35, teeth=3.6); hill(b, (X[0] + 1, X[1] - 1), (Y[0] + 1, Y[1] - 1), 2.6, [(-1, 20, 5.5, 13)], (OCHRE, BELOW, TILE_, rgb(60, 52, 46)), 5, 3.6, base=EARTH * .8, creased=.4)
        for at, size, tip, t, k in (((-7, 20, 8.2), (15, 14), (14, -16), 12, 3), ((6.5, 23, 7.6), (12, 13), (-12, 18), -14, 5), ((4, 8, 4.4), (11, 8), (30, 4), 22, 4)): slab_of(b, at, size, tip, t, shingled(TILE_ * 1.1), .8, k)
        lay_board(b, (-4, 13, 8.6), 58, -14, 21.6, 4.4, YELLOW, RED_, ['drop', 'car', 'drop'], roll=8, edge=RED_ * .9); b.lean = np.eye(4); girders(b, [((-10, 10, 4), (2, 27, 12)), ((10, 14, 4), (2, 18, 11))], .45, WOOD * .7); return b
    nail(b, in_bays(BLOCKS['house'], {'0': [(.53, .45, 6, 6)], '2': [(.46, .44, 7.6, 7)], 'w': [(.5, .48, 4.6, 6)]}), 1., rgb(214, 158, 84), 6); coils(b, [((-14, Y[0] - 1.6), (8, Y[0] - 1.6), 17.3), ((-8, Y[1] + 1.6), (13, Y[1] + 1.6), 17.3), ((-13, -7.6), (11, -7.8), .2), ((17, 2), (16.8, 28), .2)])
    since = len(b.pieces); slopes(b, X, Y, 17.4, 8., 2.4, 2.4, shingled(TILE_), (), coat_(3)); state != 'whole' and tear(b, since, [(9, 12, 20, 3.4)] if state == 'damaged' else [(4, 12.5, 20.5, 5.), (-9, 26, 20, 3.6), (11, 24, 22, 3.)], fine=2.4)
    b.box((-13.6, -5), (-2.2, 2.6), (.3, .55), lambda c: (c.lay(c.all, rgb(112, 52, 50), .95), c.lay(step(.5, .35, c.edge), rgb(150, 92, 70))), w=.05, fine=.7) if not ruin else None
    if not ruin: b.lean = put((0, 7.5, 17.8), turned(*((('x', -16), ('y', 7)) if state == 'damaged' else (('x', -16),)))); board(b, facing(-11.4, 0, 0, -90), 21.6, 4.4, YELLOW, RED_, ['drop', 'car', 'drop'], both_=False, edge=RED_ * .9, shine=.9); b.lean = np.eye(4)
    else: b.lean = put((-4, 3, .9), turned(('x', -78), ('z', 16))); board(b, facing(-10, 0, 0, -90), 21, 4.4, YELLOW * .8, RED_, ['drop', 'car', 'drop'], both_=False, edge=RED_ * .9); b.lean = np.eye(4)
    if state == 'whole': b.box((14.2, 16.4), (11.6, 15.2), (6.6, 12.2), lambda c: (c.lay(c.all, ORANGE, .5), c.lay((c.N[:, 0] > .5) * field(c.y, c.z, 12.1, 14.7, 7.4, 11, .1), DARK * 1.4), c.lies.__isub__(.4)), w=.25, fine=.9)
    b.box((-12.7, -11.3), (5.9, 7.3), (14.6, 16.6), lambda c: (c.lay(c.all, rgb(214, 170, 70), .5), setattr(c, 'glow', c.glow + LAMP * .9)), w=.3, fine=.8) if not ruin else None
    if ruin: bent(b, [(-20, -40, 0), (18, -40, 0), (18, 5, 4.5), (-20, 5, 3), (2, 5, 9), (18, 34, 0), (2, 34, 2.5), (-20, 34, 0), (2, 20, 8)], [(0, 1, 4), (0, 4, 3), (1, 2, 4), (3, 4, 8), (4, 2, 8), (3, 8, 7), (8, 2, 5), (8, 5, 6), (8, 6, 7)], 3.5, 19)
    elif state == 'damaged': bent(b, [(-20, 5, .6), (18, 5, 2.6), (18, 34, 0), (-20, 34, 0)], [(0, 1, 3), (1, 2, 3)], 6, 19)
    if state == 'whole': b.casts([(X[0] - 2, Y[0] - 2), (X[1] + 2, Y[0] - 2), (X[1] + 2, Y[1] + 2), (X[0] - 2, Y[1] + 2)], (16, 17)); b.cast.append(solid([[(x, Y[0] - 2, 16.6), (x, Y[1] + 2, 16.6), (x, 20, 24.6)] for x in (X[0] - 2, X[1] + 2)], 0))
    return b
