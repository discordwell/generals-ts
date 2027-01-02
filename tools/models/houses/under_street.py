# The way down to the underground, on the plot of Subway01: two small houses of stone over stairs, one at each side of the road, a field of iron grating between them, on each roof a board with a round picture
from houses.asia2_rubble import *

REPLACES = names('cbnsubst'); STONE, ROOF_, GRATE, BLUE, PALE = rgb(164, 146, 116), rgb(146, 120, 86), rgb(70, 72, 70), rgb(58, 92, 134), rgb(198, 190, 168)
BURNT = {'damaged': [(4, -40, 12, 10), (0, 10, 2, 11), (-8, 34, 6, 8)], 'ruin': [(0, -38, 8, 15), (4, 36, 14, 13), (0, 4, 2, 14)], 'rubble': [(0, -38, 4, 15), (0, 38, 4, 14), (0, 0, 2, 12)]}
BITES = {'whole': ((), ()), 'damaged': (((11, -28, 9, 4),), ()), 'ruin': (((8, -30, 16, 2),), ((-10, 46, 12, 3),)), 'rubble': (((4, -36, 20, 1.4),), ((-2, 38, 21, 1.6),))}

@seasons(REPLACES)
def make(state='whole'):
    keep, hidden = asia_fits.parts_of('cbnsubst', state); b = Building(plaster(STONE), state, hidden, 1, keep); b.look |= BRIGHT[state]; b.fires = BURNT.get(state, []); wall_ = lambda c: (bricks(STONE, (3.4, 1.7), 4)(c), setattr(c, 'col', mix(c.col, np.broadcast_to(STONE, c.col.shape), .5)), streaks(c, 7.6, .3))
    def grate(c): metal(GRATE, rust=.3)(c); up_ = c.N[:, 2] > .5; c.lay(up_ * step(.4, .7, ridges(c.y, 1.5)) * (np.abs(c.x) < 7.6), DARK * .8); c.lay(up_ * step(.3, .18, np.minimum(np.abs(c.x), 9)) + up_ * (np.abs(c.x) > 7.7), rgb(150, 142, 120)); c.lies -= .5 * up_
    b.box((-8.4, 8.4), (-24.6, 24.6), (-2.5, 1.5), grate, w=.15, fine=.8); b.casts(oblong(-8, 8, -24, 24), (-2, 1))
    strewn(b, oblong(-11.4, 11.4, -50, 50), 40, 7.)
    for k, s in enumerate((-1, 1)):
        bites = BITES[state][k]; y0, y1 = sorted((s * 26.6, s * 50.2)); mid = (y0 + y1) / 2; gate = 0 if s < 0 else 2; cx = 0
        b.slab(oblong(-11.4, 11.4, y0, y1), .5, 3, concrete(STONE, (5, 5)), fine=.6); path = [(-10.6, y1 - .9), (-10.6, y0 + .9), (10.6, y0 + .9), (10.6, y1 - .9)] if s > 0 else [(10.6, y0 + .9), (10.6, y1 - .9), (-10.6, y1 - .9), (-10.6, y0 + .9)]
        state == 'rubble' or b.walls(path, (.2, 7.8), 1.6, closed=False, bites=[(x, y, r, h) for x, y, r, h in bites], paint=wall_, fine=.8); dark = lambda c: (c.lay(c.all, STONE * .7), c.lay(step(.4, .7, ridges(c.y, 2.2)) * .5, DARK), c.lay(step(4, 18, np.abs(c.y - (y1 if s > 0 else y0))) * .85, DARK)); b.floor(oblong(-9, 9, y0 + 2.4, y1 - 2.4), .6, dark, fine=.7)
        if state == 'rubble':                                            # its low walls lean apart, the plate of its roof has gone down between them
            box = Block(oblong(-11.4, 11.4, y0, y1), [0, 7.8], lambda *q: 'w', {'w': (lambda c, u, v, w, h: wall_(c), None)}, 12, None, None, 1, seed=4 + k); crown(b, box, 7, 1.6, 4 + k, {1: 11, 3: 4}, None, None, .3); hill(b, (-10, 10), (y0 + 1.4, y1 - 1.4), 2, [(1, mid, 5, 11)], (STONE, STONE * .6, EARTH, rgb(56, 52, 46)), 5 + k, 3.8, base=EARTH * .8, creased=.4); slab_of(b, (-2, mid + 3, 8), (17, 15), (14 * s, -12), 18, plaster(ROOF_), 1.4, 3 + k); continue
        roofed = not bites or state == 'damaged'; posts_ = [(x, y) for x in (-9.2, 9.2) for y in (y0 + 2.4, y1 - 2.4)]; b.share(slabby((-1, 1), (-1, 1), (.3, 15.2)), wall_, [put((x, y, 0)) for x, y in posts_ if all(math.hypot(x - q[0], y - q[1]) > q[2] for q in bites)], fine=.8)
        tilt = {'whole': 0, 'damaged': 7 if bites else 0, 'ruin': 20}[state]; b.lean = put((-8 if s < 0 else 8, mid, 15.2), turned(('y', tilt if s < 0 else -tilt))) @ put((8 if s < 0 else -8, -mid, 0)); b.box((-11.5, 11.5), (y0, y1), (0, 4.2), lambda c: (plaster(STONE * 1.06, 4)(c), c.lay((c.N[:, 2] > .7) * step(1.3, 1.7, c.edge), ROOF_), c.lay((c.N[:, 2] > .7) * step(1.3, 1.7, c.edge) * .5 * step(.55, .7, cloud(c.P, .2, 5, 3)), ROOF_ * .7), streaks(c, 99, .3)), w=.5, fine=.7)
        board(b, facing(-6, mid + s * 11.2, 4., 90 if s > 0 else -90) if s < 0 else facing(6, mid + s * 11.2, 4., 90), 12, 4.6, PALE, BLUE, ['ring', 'wave', 'ring'], shine=.9); b.lean = np.eye(4); tilt == 0 and b.casts(oblong(-11, 11, y0 + .6, y1 - .6), (15, 18.6)); b.casts(oblong(-10.6, -9.4, y0 + 1, y1 - 1), (-1, 7)); b.casts(oblong(9.4, 10.6, y0 + 1, y1 - 1), (-1, 7)) if not bites else None
        bites and fallen(b, [(q[0] * .7, q[1], .6, q[2] * .55, q[2] * .5, 2.6, 14) for q in bites], STONE)
    return b
