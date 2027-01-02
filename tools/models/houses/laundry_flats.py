# The tall flats with long balconies, on the plot of AsianApartment01: six storeys of pale plaster on which water has run; in few places it has come off in wide ragged fields down to the bricks; small dark windows at the sides, one here and one there, their sashes drawn up as people have left them; a balcony from wall to wall at each storey in front and red tiles over the shops, red blinds of tiles at the back
# How it falls: hardly. It stands, black out of every window, the corner room of its top storey is gone and its balconies hang askew
from houses.asia2_rubble import *

SIZE = 1024; REPLACES = names('cbnapart01'); WALL, PATCH, ROOF_, RIM, RAIL, TILE_, NIGHT_ = rgb(202, 199, 184), rgb(118, 92, 77), rgb(126, 112, 90), rgb(170, 162, 138), rgb(170, 164, 148), rgb(146, 66, 54), rgb(28, 30, 31)
PLAN, LEVELS = oblong(-19.8, 19.8, -17.8, 17.8), [0, 12, 23.6, 35.2, 46.8, 58.4, 70]; GROUND = oblong(-20, 20, -18, 18)
BARE = {0: [(4.5, 61, 5, 2.2), (9, 56.5, 3.6, 1.5), (34.5, 60.5, 5.5, 2.), (3.8, 42, 5.5, 2.), (31.5, 27, 5.5, 2.2), (4, 24.5, 4.2, 2.4), (13, 27.5, 2.2, 1.), (21, 13.5, 5.5, 1.6)], 2: [(8, 50, 5.5, 2.2), (32, 64, 5, 2.), (26, 33, 6, 2.4), (5, 15, 5, 2.)], 3: [(18, 59, 6, 2.), (4, 30, 4, 2.4), (30, 15, 5, 2.)]}          # where it is: side, along it, height, half as wide and as high
def coat(i):
    """One wall: clean fields, water that has run down from the roof and from sills, few bare places, drawn out sideways as rows of bricks are"""
    def f(c):
        v = c.b; c.lay(c.all, WALL, .9); c.col = c.col * (1 - .09 * step(.45, .65, cloud(c.P, .05, 5 + i, 3)))[:, None]; run = cloud(np.c_[c.a, v * .035, c.a * 0 + i], .55, 8, 3); c.col = c.col * (1 - V(.17, .175, .19) * (step(.52, .68, run) * (.35 + .65 * step(20, 66, v)))[:, None]); c.lay(.35 * step(3, 0, v + 3 * (run - .5)), rgb(96, 88, 72))
        n = 1.15 * (cloud(np.c_[c.a * .42, v * 1.5, c.a * 0 + i], .55, 17, 4) - .5); k = np.full(len(v), -9.)
        for u, z, rx, rz in BARE.get(i, ()): k = np.maximum(k, .5 - .55 * np.hypot((c.a - u) / rx, (v - z) / rz) + 1.3 * n)
        row = np.floor(v / .8); tone = one(row, np.floor(c.a / 1.9 + .5 * (row % 2)), i); bare = step(-.02, .05, k); c.lay(.5 * step(-.14, -.02, k), WALL * 1.1); c.lay(bare, PATCH * (.72 + .6 * tone)[:, None], .95); c.lay(.6 * bare * step(.3, .42, np.abs(v / .8 % 1 - .5)), PATCH * .5)
    return f
def sash_(up, blind=None, lit=False):
    """A window with two sashes: the lower one drawn up so far, behind it the dark room"""
    def f(c, u, v, w, h):
        if now['much'] and who(c, 1.) < now['much']: pane(c, u, v, .4, w - .4, .9, h - .3, 1, False, rgb(64, 60, 54)); return
        c.lay(c.all, rgb(74, 72, 66), .8); on = field(u, v, .45, w - .45, .9, h - .35); c.lay(on, NIGHT_, .5); m = .9 + (h - 1.2) * up; c.lay(on * step(m - .05, m + .05, v), rgb(66, 76, 80) * (.7 + .5 * step(m, h, v))[:, None], .4); blind is not None and c.lay(on * step(m + .6, m + .7, v) * .95, blind, .8); c.lay(on * step(.28, .16, np.abs(v - m)), rgb(120, 116, 106)); c.lay(step(.75, .65, v), rgb(58, 54, 48)); powder(c, step(.8, .65, v)); c.lies -= on
        if lit: c.glow = c.glow + EVENING * (.85 * on * step(.25, .4, np.abs(v - m)))[:, None]
    return f
def door_(c, u, v, w, h): c.lay(c.all, rgb(120, 118, 106)); leaves(c, u, v, .5, w - .5, 0, h - .6, rgb(70, 96, 100))
SPOTS = {0: [(0, 34.6, 'b'), (1, 12.4, 'a'), (2, 17.6, 'c'), (3, 20.9, 'b'), (3, 35, 'd'), (4, 3.9, 'a'), (4, 20.6, 'd'), (4, 35.2, 'b'), (5, 3.8, 'd'), (5, 20.5, 'a'), (5, 35.2, 'c')], 2: [(0, 5, 'a'), (1, 27.4, 'd'), (2, 22, 'b'), (3, 18.8, 'a'), (3, 4.6, 'c'), (4, 35.6, 'd'), (4, 19, 'b'), (4, 4.6, 'a'), (5, 35.6, 'b'), (5, 19, 'c'), (5, 4.6, 'd')]}          # storey, along the wall, which
KIND = dict(a=(.42, None, True), b=(.2, rgb(178, 172, 154), False), c=(.62, None, False), d=(.5, None, True))
def flat_(lit, seed):
    """Behind a balcony: a door and a wide window"""
    def f(c, u, v, w, h): plaster(WALL * .9, seed)(c); pane(c, u, v, 1., w * .6, 3.2, h - 2.4, 2, lit, rgb(150, 150, 142), curtain=rgb(150, 132, 108)); pane(c, u, v, w * .68, w - .9, .6, h - 2.4, 1, False, rgb(128, 116, 96)); c.lay(.5 * step(h - 3.4, h, v), DARK)
    return f
def blind_(b, at):
    """Red tiles over a window, aslant"""
    P = np.array([[(-2.7, .2, .1), (2.7, .2, .1)], [(-3., -2.8, 3.), (3., -2.8, 3.)]], float); b.share([grid(P, np.broadcast_to(unit(V(0, 2.9, 3.)), (2, 2, 3)))], lambda c: (c.lay(c.all, TILE_, .8), np.multiply(c.col, (.8 + .3 * ridges(c.a, 1.3))[:, None], out=c.col), c.lay(.5 * step(.2, .1, np.abs(c.b % 1.6 - .8)), TILE_ * .6), c.lies.__isub__(.52 * step(.3, .6, cloud(c.P, .5, 3, 2)))), at, fine=.9); b.share([grid(P[::-1] - (0, .2, .1), np.broadcast_to(unit(V(0, -2.9, -3.)), (2, 2, 3)))], DARK * 1.5, at, fine=.3)
TILES = {'f': (flat_(True, 3), None), 'g': (flat_(False, 5), None), 's': (shopfront(rgb(126, 60, 48), glass=True), None), 'S': (shopfront(rgb(92, 104, 96), .4), None), 'n': (lambda c, u, v, w, h: coat(0)(c), None)}
kind = lambda i, j, n, s: None if i != 1 else 'sS'[j % 2] if s == 0 else 'fg'[dice(i, j, s) > .4]
BLOCKS = {'house': Block(PLAN, LEVELS, kind, TILES, 8., concrete(ROOF_, (12, 12), seed=6), plaster(RIM, 4), 1.9, seed=3, inside=rgb(150, 138, 116))}
FIRES = {'damaged': [(10, -18, 52, 9), (-18, 6, 40, 9), (20, 8, 54, 9)], 'ruin': [(14, -16, 64, 12), (-12, -18, 30, 9), (20, 4, 30, 12), (-20, 4, 50, 10), (6, 18, 52, 11)], 'rubble': [(4, 0, 6, 14)]}
CORNER = [(-19.8, -17.8), (11.9, -17.8), (12.6, -14.6), (11.2, -12.), (13.8, -9.8), (16.2, -10.4), (19.8, -8.9), (19.8, 17.8), (-19.8, 17.8)]

@seasons(REPLACES)
def make(state='whole'):
    ruin, hit = state == 'ruin', state == 'damaged'; gone = state == 'rubble'
    b, up = house('cbnapart01', state, BLOCKS, (GROUND, concrete(rgb(140, 134, 120), (6, 6))), FIRES.get(state, ()), gaps={'house': {(0, 4, 5), (1, 0, 5)}} if ruin else (), roofs={'house': CORNER} if ruin else (), colour=WALL * .96); strewn(b, GROUND, 46, 9.)
    if gone:                                                             # its back wall still stands, two floors high, with the balconies before it; floors lie on each other like cards
        holes = {i: [(u, LEVELS[s] + 2.6) for s, u, m in r if s < 3] for i, r in SPOTS.items()} | {3: [(5 + 12.8 * j, z + 2.8) for j in range(3) for z in LEVELS[1:3]]}; of = walled(coat, holes, (4.3, 7.)); crown(b, BLOCKS['house'], 16, 1.1, 6, {0: 12, 1: 10, 2: 27, 3: 31}, None, {0: 13, 1: 8, 2: 17, 3: 21}, .55, paint=lambda k, i, dark, seed: front_of(k, i, dark, seed) if i == 1 else of(k, i, dark, seed))
        hill(b, (-18.4, 18.4), (-16.4, 16.4), 5, [(1, 0, 11, 17)], (WALL * .75, WALL * .5, PATCH, rgb(60, 60, 62)), 6); floor__ = floor_(WALL * .8, 3)
        for at, size, tip, t in (((5, 5, 15), (18, 12), (14, -14), 20), ((-6, -5, 15.4), (15, 11), (-17, 12), -24), ((8, -8, 13), (14, 9), (22, 6), 8)): slab_of(b, at, size, tip, t, floor__, 1.5, int(t) % 7)
        for (x, y, z), t, r in (((21, 4, 10.5), 84, 16), ((23.4, -7, 5), 98, -12)): b.lean = put((x, y, z), turned(('y', r), ('z', t))); b.box((-13, 13), (-2.4, 2.4), (0, 4.2), calm_(lambda c: (plaster(RAIL, 6)(c), sooted(c, .5, 4))), w=.15, fine=.7); b.lean = np.eye(4)
        slab_of(b, (25, 3, 3.4), (22, 7), (28, 4), 84, lambda c: (c.lay(c.all, TILE_ * 1.1, .8), np.multiply(c.col, (.82 + .28 * ridges(c.a, 1.7))[:, None], out=c.col)), .5); girders(b, [((-4, 10, 12), (4, 13, 24)), ((6, 9, 12), (-3, 2, 22))], .45); return b
    notch = [(0, 0), (39.6, 0), (39.6, 58.4), (31.7, 58.4), (31.7, 70), (0, 70)]; wall(b, PLAN, 0, 70, coat, (0, 2, 3), .62, lambda i: notch if ruin and i == 0 else None)
    for n, how in KIND.items(): set_(b, PLAN, [(i, u, LEVELS[s] + 2.6) for i, r in SPOTS.items() for s, u, m in r if m == n and not (ruin and i == 0 and s == 5 and u > 30)], sash_(*how), (4.3, 7.)); set_(b, PLAN, [(3, 5 + 12.8 * j, LEVELS[s] + 2.8) for s in range(1, 6) for j in range(3) if 'abcd'[(s * 3 + j) % 4] == n], sash_(*how), (4.3, 6.4))
    set_(b, PLAN, [(0, 3.6, 3.4), (2, 20, 3.4)], sash_(.3), (2.6, 3.6)); set_(b, PLAN, [(0, 11, 0), (0, 25.6, 0), (2, 13, 0), (2, 30, 0), (3, 17.8, 0)], door_, (5.2, 9.4))
    blind_(b, [upright((-19.8, 17.8, 0), (0., -1.)) @ put((5 + 12.8 * j, LEVELS[s] + 9.9, 0)) for s in range(1, 6) for j in range(3) if (j + s) % 2 and not (ruin and j == 2)])
    nail(b, in_walls(PLAN, [(i, u, LEVELS[s] + 2.6) for i, r in SPOTS.items() for s, u, m in r if not (ruin and i == 0 and s == 5)] + [(3, 5 + 12.8 * j, LEVELS[s] + 2.8) for s in range(1, 6) for j in range(3)], (4.3, 7.)) + in_bays(BLOCKS['house'], {k: [(.4, .5, 5.2, 6.4)] for k in 'fg'}), .42, rgb(206, 184, 138), 5); coils(b, round_rim(PLAN, 71.8, 4) + [((-14, -21.4), (8, -21.2), .2), ((-23.4, -10), (-23.2, 12), .2)])
    for k, z in enumerate(LEVELS[2:-1]):                                  # a balcony from wall to wall; in the ruin each hangs another way, one is torn in two
        y0 = -17.4 if not (hit and k == 2) else -7.; tilt = {'whole': (0, 0), 'damaged': ((0, 0), (0, 0), (-2.4, 5), (0, 0))[k], 'ruin': ((2.6, 8), (-3.4, 12), (1.6, 5), (-5., 16))[k]}[state]; z_ = z - 1.
        def deck(c, y0=y0, z_=z_): top = c.LN[:, 2] > .5; plaster(RAIL, 6)(c); c.lay(top * step(.45, .6, np.minimum(np.minimum(4.9 - c.a, 17.4 - c.b), c.b - y0)) * (c.a < 4.6), DARK * 1.8); c.lay(.5 * (np.abs(c.LN[:, 2]) < .5) * step(1.2, 0, c.c), DARK); c.lies -= top * .5
        b.lean = put((19.5, 0, z_), turned(('x', tilt[0]), ('y', tilt[1]))); b.box((0, 4.9), (y0, 17.4), (0, 4.4), deck, w=.15, fine=.7); b.lean = np.eye(4)
    b.lean = put((19.9, 0, 20), turned(('y', 22 if ruin else 0))) @ put((-19.9, 0, -20)); y1 = 18 if not ruin else 5
    b.add([grid(np.array([[(19.9, y1, 20.), (19.9, -18, 20.)], [(26, y1, 14.4), (26, -18, 14.4)]]), np.broadcast_to(unit(V(5.6, 0, 6.1)), (2, 2, 3)))], lambda c: (setattr(c, 't', c.y), c.lay(c.all, TILE_, .8), blotch(c, 1.1, .86, .2, 4), np.multiply(c.col, (.82 + .28 * ridges(c.y, 1.7))[:, None], out=c.col)), fine=.8); b.add([grid(np.array([[(26, y1, 14.1), (26, -18, 14.1)], [(19.9, y1, 14.1), (19.9, -18, 14.1)]]), np.broadcast_to(V(0, 0, -1.), (2, 2, 3))), grid(np.array([[(26, -18, 14.5), (26, y1, 14.5)], [(26, -18, 13.7), (26, y1, 13.7)]]), np.broadcast_to(V(1., 0, 0), (2, 2, 3)))], TILE_ * .6, fine=.5); b.lean = np.eye(4)
    b.lean = put((-6, -1.4, 70), turned(('y', 9 if ruin else 0), ('z', 8 if ruin else 0))) @ put((6, 1.4, -70)); b.box((-9.6, -2.8), (-6.6, 3.8), (69.6, 71.8), rgb(112, 116, 112), w=.2, fine=.7); b.add([panel(put((-6.2, -1.4, 71.85)), oblong(-2.8, 2.8, -4.6, 4.6))], lambda c: (c.lay(c.all, DARK * 1.4), c.lay(step(.34, .2, np.minimum(np.abs(c.x % 1.4 - .7), np.abs(c.y % 2.3 - 1.15))), rgb(136, 140, 134))), fine=1.); b.lean = np.eye(4)
    coolers(b, (2.5, 8, 70), 4, 2.9, 0, 2.2)
    for y in (-4.2, -10.8):
        if up('house', 11.6, y - 2.5, 2.5) and up('house', 14, y - 2.5): b.stack([(8.8, y - 2.8), (14.4, y - 2.8), (14.4, y + 2.8), (8.8, y + 2.8)], [(69.8, 0), (70.6, 0), (73.2, 2.7)], lambda c: (c.lay(c.all, mix(rgb(84, 100, 108), rgb(150, 160, 160), step(70.6, 73, c.z)), .35), c.lies.__isub__(.4)), w=.1, fine=.7)
    if ruin: bent(b, [(-21, -19, 0), (27, -19, 3.4), (27, 19, .8), (-21, 19, 0)], [(0, 1, 3), (1, 2, 3)], 34, 71)
    elif hit: bent(b, [(-21, -19, 0), (27, -19, 1.4), (27, 19, 0), (-21, 19, 0)], [(0, 1, 3), (1, 2, 3)], 40, 71)
    return b
