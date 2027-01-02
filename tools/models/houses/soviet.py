# Two houses of Soviet days.
#   cbsovbldg  a palace of some office: two tall wings, between them a front of large windows with a gallery on top, a broad stair up to its terrace, a glass roof between two air machines; on its flanks fluted strips from foot to roof between tall dark windows; a black weathered roof
#   cbsovrdio  the radio house: a tall middle under a ribbed dome, two lower wings with dishes on their roofs, a porch on four columns
from houses.works_parts import *

OLIVE, PALE, DUSK, TERRA = rgb(144, 141, 120), rgb(146, 139, 122), rgb(66, 63, 58), rgb(152, 116, 94)
FRAME, BLUE, WARM = rgb(126, 112, 92), rgb(96, 103, 112), rgb(255, 204, 70)
CURTAIN = (rgb(168, 162, 166), rgb(146, 142, 148), rgb(112, 108, 112), rgb(178, 172, 170))
BURNS = {'whole': [], 'damaged': [(38, -35, 48, 15), (-8, -21, 26, 15), (-38, -6, 67, 15), (14, 4, 67, 10), (50, 10, 36, 13), (-30, -35, 12, 10), (20, 23, 40, 13), (0, -44, 6, 12)],
         'ruin': [(40, -30, 46, 20), (-40, -22, 58, 20), (-10, -21, 30, 19), (14, -21, 44, 14), (4, 6, 66, 18), (-40, 20, 60, 16), (40, 14, 66, 16), (50, 0, 24, 15), (16, 23, 30, 16), (6, -42, 6, 14), (-50, 4, 30, 15)], 'rubble': [(-36, -14, 6, 20), (34, -8, 6, 20), (0, 4, 4, 18), (-36, 22, 6, 16), (30, 26, 4, 14), (0, -42, 5, 15)]}
BITES = {'damaged': [(49.5, -34.5, 9, 52)], 'ruin': [(-44, -34.5, 21, 40), (49.5, -20, 22, 34), (-49.5, 26, 14, 44), (22, 23, 10, 50)]}
def stonework(base=OLIVE, foot=13.2, top=66., seed=3):
    """Smooth plaster above, heavy blocks with deep joints below"""
    soft_, hard_ = masonry(base, 4.4, 11, top, seed, .05, 1.18), masonry(base * .90, 2.6, 6, None, seed + 2, .22, 1.18)
    def paint(c): hard_(c); held = c.col.copy(); soft_(c); k = step(foot - .1, foot + .1, c.z)[:, None]; c.col = held * (1 - k) + c.col * k; c.col = c.col * (1 + .1 * band(foot - .2, foot + .9, c.z, .1))[:, None]
    return paint
def fluted(wall):
    """The face of a strip: two ribs with a deep groove between them"""
    def paint(c): wall(c); c.lay(.85 * band(-.8, .8, c.b, .1), rgb(56, 54, 48)); c.col = c.col * (1 + .16 * band(.9, 1.5, np.abs(c.b), .1))[:, None]
    return paint
U = [(-49.3, -34.3), (-27, -34.3), (-27, -10), (27, -10), (27, -34.3), (49.3, -34.3), (49.3, 33.3), (27, 33.3), (27, 23), (-27, 23), (-27, 33.3), (-49.3, 33.3)]

def machine(b, x, y, z):
    """Two fans in one box, a duct to either side"""
    box_ = sheet_metal(rgb(138, 128, 116), .25)
    def skin(c): box_(c); q = np.hypot(np.abs(c.a) - 3, c.b); top = c.LN[:, 2] > .6; c.lay(top * step(2.3, 2.1, q), DARK); c.lay(top * step(2.1, 1.9, q) * (np.sin(np.arctan2(c.b, np.abs(c.a) - 3) * 5) > .2), IRON); c.lies -= top * step(2.5, 2.2, q)
    b.box((x - 6, x + 6), (y - 3, y + 3), (z - .5, z + 3.8), skin, w=.25)
    for s in (-1, 1): b.box((x - 2.8, x + 2.8), *(((y + 3, y + 9),) if s > 0 else ((y - 9, y - 3),)), (z - .5, z + 2.6), box_, w=.3)

def office(state):
    b = Works(stonework(), state, 1024, BURNS[state], keep=FORTS); b.grime = 1.4 if state == 'rubble' else 1.; b.look |= dict(dusty=.25, bright=b.look['bright'] * (1.06 if b.hurt else 1.)); breaks(2.6, 5.6, OLIVE * .95); hurt, ruin = b.hurt, b.ruin; wall, inside, edge, roof, tile, sill = stonework(), masonry(OLIVE * .5, 4, 8), masonry(PALE, 1.5, 12, seed=8, dark=.2), felt(DUSK, 5, 12, 'x', .35, worn=.9), masonry(TERRA, 2.4, 4.8, dark=.14, seed=6), masonry(PALE * 1.1, 9, 9, gain=1.1)
    ruined = dict(hollow=ruin); tall = lambda s, at, lo, hi, wide=5.4, lit=(), **k: front(b, k.pop('plan', U), s, at, wide, lo, hi, k.pop('cols', 2), k.pop('rows', 3), lit=(lambda i: lit if (i * 5 + s + int(lo)) % 3 else ()), post=.7, stone=FRAME, frame=k.pop('frame', .7), deep=.5, lamp=WARM, **{**ruined, **({} if 'glass_' in k else dict(tones=CURTAIN)), **k}); ALL = ((0, 0), (1, 0), (0, 1), (1, 1), (0, 2), (1, 2))
    terrace = lambda: (b.box((-26.9, 26.9), (-32.4, -20), (-2, 13.2), tile, w=.3), flight(b, (0, -50, 0), (0, -32.2, 13.2), 30, 9, tile, 46))
    if b.down:                                                           # the stair leads up to nothing; the walls of the wings stand in pieces
        terrace(); stumps(b, [(-49.3, -34.3), (-27, -34.3), (-27, -21), (27, -21), (27, -34.3), (49.3, -34.3), (49.3, 33.3), (-49.3, 33.3)], paint=wall, inside=inside, gone=[(49, 4, 7)], seed=4, gap=15, lean=13, thick=1.6, windows=(9.6, 4.6, [(5.5, 13), (18, 26)]), heights={0: (7, 3, 2), 1: (3, 9, 13), 2: (15, 19, 21, 17), 3: (14, 8, 3), 4: (3, 6, 12), 5: (13, 17, 24, 31), 6: (30, 24, 7, 4, 14, 27, 29), 7: (34, 31, 22, 15)})
        inside_of(b, rect(-48, 48, -20, 32)); inside_of(b, rect(-48, -28, -33, -20)); inside_of(b, rect(28, 48, -33, -20)); strewn(b, rect(-50, 50, -36, 34), 34, 16, (OLIVE, PALE, TIN * .7), 7); heaps(b, OLIVE, ((-34, 4, .5), (16, 22), 19, 26), ((32, 8, .5), (18, 24), 17, 26), ((0, 12, .5), (20, 17), 14, 22), ((-37, -24, .5), (11, 12), 12, 14), ((38, -24, .5), (11, 11), 10, 14), ((-52, -4, 0), (7, 12), 5, 12), ((54, 8, 0), (7, 12), 5, 12), ((-30, 37, 0), (13, 6), 5, 12), ((22, -38, 0), (6, 9), 5, 10))
        plate(b, rect(-12, 12, -9, 9), put((-12, 8, 15), turned(('x', 16), ('y', -12), ('z', 24))), 1.2, roof, [ragged(2, 1, 4, 3)], [(12, 9, 7), (-12, -9, 6)]); plate(b, rect(-10, 10, -12, 12), put((30, -4, 18), turned(('x', -18), ('y', 14), ('z', -16))), 1.2, roof, (), [(10, 12, 7)], seed=5); b.on('body', lean=put((36, 8, 18), turned(('x', -20), ('y', 16), ('z', 24)))); machine(b, 0, 0, 0); b.on('body'); skylight(b, [put((4, 4, 13), turned(('x', 12), ('y', 16), ('z', 70)))], 9, 18, 2, out=True)
        b.bent([(-48, -10, 22), (48, 24, 20), (10, 32, 22), (-20, -21, 16)], 2, 5); b.casts(rect(-48, 48, -20, 32), (-1, 12)); return b
    b.bites = bites = BITES.get(state, []); S = spread(67.6, 5, 4); C = spread(54, 6, 1.5); K = spread(54, 5, 2); side = lambda s: [o for lo, hi in ((5.6, 12.6), (17.4, 26.6), (30.8, 40), (44.2, 53.4)) for o in tall(s, S, lo, hi, 5.6, ((0, 0), (1, 0), (0, 1), (1, 1)), rows=2, glass_=BLUE, frame=.5)]
    wing = lambda s: tall(s, [11.15], 6.6, 12.4, 8, ((0, 0), (1, 0)), rows=1, arch=3) + tall(s, [11.15], 17.5, 33.5, 9, ((1, 0), (1, 1), (1, 2)), cols=3) + tall(s, [11.15], 41, 56.5, 9, ((1, 0), (1, 1), (1, 2)), cols=3)
    house(b, U, (-.5, 65.5), 1.5, wing(0) + wing(4) + wing(6) + wing(10) + side(5) + side(11) + tall(2, C, 55, 63.4, 5.2, ((0, 0), (1, 0)), rows=1, arch=2.6) + [o for lo, hi in ((16, 26), (30, 40), (44, 54)) for o in tall(8, K, lo, hi, 4.6, ((0, 0), (1, 0)), rows=2, glass_=BLUE, frame=.4)] + [o for s in (1, 3) for lo, hi in ((16, 28), (35.5, 48)) for o in tall(s, [6.8 if s == 1 else 17.6], lo, hi, 4.6, ALL)], bites, wall, inside)
    piers(b, U, 8, [1, 11.8, 21.8, 32.2, 42.2, 53], 2, .9, (13, 60), wall); [piers(b, U, s, [4 + 59.6 * i / 5 for i in range(1, 5)], 3.6, 1.1, (-.5, 64.9), fluted(wall), top=False) for s in (5, 11)]; [piers(b, U, s, [1.2, 66.4], 2.4, .6, (-.5, 64.9), wall, top=False) for s in (5, 11)]
    # The front between the wings, its gallery, the terrace and the stair
    mid = [(-27, -20.6), (27, -20.6), (27, -9), (-27, -9)]; house(b, mid, (12, 53.4), 1.2, [o for lo, hi, r in ((15.8, 30.2, 3), (35.2, 50.8, 3)) for o in tall(0, C, lo, hi, 5.8, ALL, plan=mid)], [(-6, -20.6, 9, 40)] if ruin else [], wall, inside); b.floor(rect(-27, 27, -20.4, -10.2), 53.2, tile, [] if not ruin else [ragged(-6, -17.5, (6, 2.6), 3)])
    terrace(); ledge = lambda x0, x1, y0, y1, z, h=1.1: gla.plain_box(b, (x0, x1), (y0, y1), (z, z + h), sill); ledge(-27, 27, -23.6, -20, 32.2)
    for s in (-1, 1): x = 38.2 * s; ledge(x - 6.6, x + 6.6, -36.4, -34, 37.8); ledge(x - 6.6, x + 6.6, 33, 35.2, 37.8); ledge(x - 6.8, x + 6.8, -36.6, -34, 58.6, 1.3); b.add([face(np.array([(x - 7, -36.4, 59.9), (x + 7, -36.4, 59.9), (x, -36.4, 65.4)]), V(0, -1., 0)), face(np.array([(x - 7, -36.4, 59.9), (x, -36.4, 65.4), (x, -34, 65.4), (x - 7, -34, 59.9)]), unit(V(-5.5, 0, 7))), face(np.array([(x, -36.4, 65.4), (x + 7, -36.4, 59.9), (x + 7, -34, 59.9), (x, -34, 65.4)]), unit(V(5.5, 0, 7)))], sill) if not (ruin and s < 0) else None
    balus = lambda path, h=4.2: (b.walls(path, (path[0][2] if len(path[0]) > 2 else 53.2, 0), 1) if False else None)
    def rail_(x0, x1, y, z, h=3.8):
        n = max(2, round((x1 - x0) / 2.6)); gla.plain_box(b, (x0, x1), (y - .55, y + .55), (z + h - .8, z + h), sill); b.share([grid(np.array([[(x, yy, zz) for x, yy in ((-.4, -.4), (.4, -.4), (.4, .4), (-.4, .4), (-.4, -.4))] for zz in (0, h - .7)]), np.array([[(-.7, -.7, 0), (.7, -.7, 0), (.7, .7, 0), (-.7, .7, 0), (-.7, -.7, 0)]] * 2, float), ((), ()))], sill, [put((x, y, z)) for x in np.linspace(x0 + .6, x1 - .6, n)], fine=2)
    if not ruin: rail_(-26.5, 26.5, -20.9, 53.2, 4.4)
    for x0, x1 in ((-26.6, -16.5), (16.5, 26.6)): rail_(x0, x1, -32, 13.2)
    if FORT[0]: army_band(b, inset(np.c_[flatly(U), np.zeros(12)], up_, -1, False)[:, :2], 65.6, 2.3, 2.7, bites)
    # The roof
    holes = [] if not hurt else [(-38, -8, (6, 7))] if not ruin else [(36, 18, (7, 7)), (10, 14, (7, 5))]; rough = [(x, y, r, h) for x, y, r, h in bites]; b.roof(inset(np.c_[flatly(U), np.zeros(12)], up_, -.9, False)[:, :2], 66.4, 2.2, 2.6, 2, rough, [ragged(x, y, r, i + 3, 13) for i, (x, y, r) in enumerate(holes)], roof, edge)
    if hurt: b.floor(rect(-48, -28, -30, 30), 58, rgb(42, 38, 34), fine=.3); b.floor(rect(-26, 48, -8, 22), 58, rgb(42, 38, 34), fine=.3); b.floor(rect(28, 48, -33, 32), 57.5, rgb(42, 38, 34), fine=.3)
    def pane_(c): c.lay(c.all, rgb(74, 78, 80), .7); m = np.maximum(step(.3, .15, np.abs((c.a + 9) % 3 - 1.5) * -1 + 1.5), step(.3, .15, np.abs((c.b + 4.5) % 3 - 1.5) * -1 + 1.5)); c.lay((c.LN[:, 2] > .5) * (1 - m), rgb(96, 84, 62) if not ruin else DARK); c.glow = c.glow + ((c.LN[:, 2] > .5) * (1 - m) * (not hurt) * .8)[:, None] * WARM; c.lies -= .6 * (c.LN[:, 2] > .5)
    b.box((-9.2, 9.2), (-3.2, 6), (66, 68.8), pane_, w=.25)
    [machine(b, x, 3, 66.5) for x in ((36, -37) if not ruin else (36,))]
    if ruin: inside_of(b, rect(-48, -28, -33, 32), (22, 42), [(x, y, r + 3, h) for x, y, r, h in bites]); inside_of(b, rect(28, 48, -33, 32), (22, 42), [(x, y, r + 3, h) for x, y, r, h in bites]); plate(b, rect(-9, 9, -11, 11), put((-37, -18, 46), turned(('x', 30), ('y', -12))), 1.2, roof, (), [(-9, -11, 9)], seed=5)
    if hurt: strewn(b, rect(-50, 50, -36, 34), 14 if not ruin else 28, 11, (OLIVE, PALE, TIN * .7), 7); heaps(b, OLIVE, ((52, -38, 0), (8, 6), 3.2, 12), ((-6, -27, 13.2), (7, 4), 2, 8), *([((-44, -39, 0), (12, 7), 6, 18), ((54, -18, 0), (7, 15), 6, 18), ((-53, 26, 0), (6, 11), 4, 10), ((20, 28, 0), (10, 5), 4, 10), ((-2, -28, 13.2), (11, 5), 3.5, 10)] if ruin else [])); b.bent([(46, -34, 56)] if not ruin else [(-36, -34, 46), (49, -10, 40), (49, -30, 42), (-49, 20, 48)], 2, 4)
    b.casts([(-49, -34), (-27, -34), (-27, 32), (-49, 32)], (-1, 68 if not ruin else 50)); b.casts([(27, -34), (49, -34), (49, 32), (27, 32)], (-1, 68 if not ruin else 54)); b.casts(rect(-27, 27, -10, 23), (-1, 67.5)); b.casts(rect(-27, 27, -20.4, -10), (-1, 53)); b.casts(rect(-26, 26, -32, -20), (-1, 13)); return b

# ---------------------------------------------------------------- the radio house
SAND, EARTH, BROWN = rgb(164, 139, 114), rgb(86, 73, 66), rgb(118, 92, 72)
BURNS2 = {'whole': [], 'damaged': [(6, -31, 34, 15), (-4, -8, 62, 12), (-44, -20, 40, 11), (52, 6, 43, 13), (40, -26, 20, 10), (-56, -26, 26, 11), (20, 31, 30, 12)], 'ruin': [(-10, -31, 40, 20), (12, -28, 18, 15), (6, -8, 60, 16), (-42, -8, 42, 19), (46, -4, 42, 19), (-54, -26, 20, 14), (40, -26, 26, 15), (62, 10, 24, 15), (-20, 26, 30, 16), (0, -38, 0, 12)], 'rubble': [(-44, -4, 5, 20), (4, -8, 6, 20), (44, 4, 5, 20), (-10, -36, 0, 13), (30, -28, 3, 13)]}
WINGS, CORE = [(-61.5, -22, -25, 25), (22, 61.5, -25, 25)], (-23, 23, -31, 31)

def dish_(b, x, y, z, r, turn, pitch, foot, hurt=False):
    """A mesh dish on its post"""
    tin = lambda c: (sheet_metal(rgb(150, 150, 148), .2)(c), np.multiply(c.col, (1 - .22 * np.exp(-(((np.arctan2(c.c, c.b) / np.pi * 6 + .5) % 1 - .5) / .1) ** 2))[:, None], out=c.col)); b.dish((x, y, z), r, turn, pitch, .32, tin, sheet_metal(rgb(112, 112, 112), .3), 14); b.tube([(x, y, foot - 1), (x, y, z - .6)], .7, IRON, 6); gla.plain_box(b, (x - 1.6, x + 1.6), (y - 1.6, y + 1.6), (foot - .5, foot + 1.1), IRON * .9)
def radio(state):
    b = Works(masonry(SAND), state, 1024, BURNS2[state], keep=FORTS); b.grime = 1.7 if state in ('ruin', 'rubble') else 1.; b.look |= dict(dusty=.25); breaks(2.4, 5, SAND * .95); hurt, ruin = b.hurt, b.ruin; wall, inside, roof, sill = masonry(SAND, 3.4, 8, 44, 3, .07, 1.15), masonry(SAND * .5, 3, 7), felt(EARTH, 5, 12, 'x', .35), masonry(rgb(140, 126, 108), 9, 9, gain=1.1); ribs = lambda c: (c.lay(c.all, rgb(138, 126, 106), .8), blotch(c, 1.08, .88, .12, 5), np.multiply(c.col, (1 - .20 * np.exp(-(((np.arctan2(c.c, c.b) / np.pi * 11 + .5) % 1 - .5) / .09) ** 2) - .12 * np.exp(-(((c.a / 2.6) % 1 - .5) / .1) ** 2))[:, None], out=c.col))
    def edge(c):                                                         # a pale coping with a brown line along it
        masonry(rgb(138, 128, 112), 12, 12, seed=8)(c)
    if b.down:
        # The left wing stands burnt out round its court, of the middle the front and one side, and of the right wing its front and a few posts
        for i, (q, tall_) in enumerate(zip(WINGS + [CORE], ({0: (21, 24, 22), 1: (22, 12, 6), 2: (24, 27, 27), 3: (27, 23, 21)}, {0: (20, 17, 9), 1: (2, 2), 2: (2, 3), 3: (4, 12, 20)}, {0: (30, 27, 29), 1: (3, 2, 2), 2: (3, 2, 6), 3: (12, 24, 31)}))): stumps(b, rect(*q), paint=wall, inside=inside, gone=[(q[1], 4, 9)] if i else [], seed=3 + i, gap=14, lean=4, windows=(9.8, 5.4, [(4, 11), (17, 24)]), heights=tall_); inside_of(b, rect(*q))
        bars(b, [((61, y, 0), (61 + k, y, h)) for y, h, k in ((-25, 27, 1), (24, 25, -2))] + [((40, 25, 0), (41, 26, 22)), ((23, 31, 0), (24, 32, 26)), ((41, 26, 21), (61, 24, 24)), ((61, -24, 20), (60, 24, 14))], 1.7, sill)
        strewn(b, rect(-63, 63, -32, 32), 34, 15, (SAND, rgb(190, 184, 172), TIN * .7), 8); heaps(b, SAND, ((-44, 4, .5), (12, 15), 8, 14), ((0, 10, .5), (19, 18), 15, 22), ((6, -18, .5), (16, 12), 12, 16), ((38, 2, .5), (15, 19), 13, 20), ((54, 6, .5), (9, 15), 9, 12), ((10, -38, 0), (14, 7), 5, 14), ((-34, -30, 0), (12, 6), 4.5, 12), ((66, -2, 0), (6, 11), 4, 9), ((-20, 34, 0), (12, 6), 4, 10))
        b.on('body', lean=put((-2, -10, 11), turned(('x', 16), ('y', -12)))); b.dome((0, 0, 0), 14, 13.6, ribs, 20, 2); b.on('body'); dish_(b, 42, -8, 17, 9.4, 210, 20, 9); dish_(b, -48, -10, 15, 6.5, -60, 30, 9); plate(b, rect(-12, 12, -10, 10), put((-44, 8, 13), turned(('x', 14), ('y', 12), ('z', 20))), 1.1, roof, (), [(12, 10, 7)]); plate(b, rect(-10, 10, -8, 8), put((48, 12, 12), turned(('x', -14), ('y', -12), ('z', -20))), 1.1, roof, (), [(-10, 8, 6)], seed=5)
        b.bent([(-60, -20, 16), (20, 30, 22), (60, 20, 14), (-22, -30, 24)], 2, 5); [b.casts(EDGE_(q, -1), (-1, 9)) for q in WINGS + [CORE]]; casts_round(b, -2, -10, [(6, 13), (20, 9)]); return b
    win = lambda p, s, n, floors, **k: storeys(b, p, s, n, floors, k.pop('share', .68), lit=k.pop('lit', 3), hollow=ruin, post=.9, stone=BROWN * 1.15, tones=(rgb(146, 134, 118), rgb(128, 118, 106), rgb(164, 150, 130), rgb(112, 106, 100)), lamp=WARM * (1, 1.08, 1.5), **k)
    bw = [] if not hurt else [(-61.5, -25, 9, 30)] if not ruin else [(-61.5, -25, 18, 18), (-36, 25, 12, 26), (61.5, 14, 16, 20), (40, -25, 9, 30)]; bc = [] if not hurt else [(23, -31, 7, 46)] if not ruin else [(-18, -31, 15, 38), (23, 24, 14, 34)]; f3 = [(3.5, 11.5), (19.5, 27.5), (31, 38.6)]; b.bites = bw
    for i, q in enumerate(WINGS):
        p = rect(*q); out_ = 3 if i == 0 else 1; house(b, p, (-1, 41.4), 1.3, win(p, 0, 3, f3, cols=2, rows=2, seed=i) + win(p, 2, 3, f3, cols=2, rows=2, seed=2 + i) + win(p, out_, 4, f3, cols=2, rows=2), bw, wall, inside); [piers(b, p, s, [1.6 + (side_of(p, s) - 3.2) * k / n for k in range(n + 1)], 1.8, .7, (0, 41), wall) for s, n in ((0, 3), (2, 3), (out_, 4))]
        holes = [] if not hurt else [(52 if i else -48, 10, (7, 6))]; b.roof(EDGE_(q, .9), 42.6, 2.3, 1.9, 2.4, bw, [ragged(x, y, r, 3 + i, 13) for x, y, r in holes], roof, edge); hurt and b.floor(EDGE_(q, -2), 35, rgb(42, 36, 32), fine=.3); b.casts(q and EDGE_(q, .2), (-1, 43.8 if not ruin else 36)); gla.plain_box(b, (q[0] - .5, q[1] + .5), (-31, -25), (15, 16.7), sill); ruin and inside_of(b, p, (21,), [(x, y, r + 3, h) for x, y, r, h in bw])
    b.bites = bc; c_ = rect(*CORE); big = lambda s, n: win(c_, s, n, [(14, 26), (29.5, 50)], cols=4, rows=3, share=.78, lit=2, seed=1) + win(c_, s, n, [(1.5, 9.5)], cols=3, rows=1, share=.6, lit=2); house(b, c_, (-1, 53.2), 1.4, big(0, 2) + big(2, 2) + storeys(b, c_, 1, 4, [(45.6, 51)], .5, cols=2, lit=0, hollow=ruin, stone=BROWN) + storeys(b, c_, 3, 4, [(45.6, 51)], .5, cols=2, lit=0, hollow=ruin, stone=BROWN), bc, wall, inside); [piers(b, c_, s, [1.8, 23, 44.2], 3, 1.1, (0, 52.5), wall) for s in (0, 2)]
    since = len(b.pieces); b.roof(EDGE_(CORE, .9), 53.6, 2.6, 2, 2.2, bc, [] if not ruin else [ragged(-14, -20, (7, 5), 4, 13)], roof, edge); b.casts(EDGE_(CORE, .2), (-1, 55 if not ruin else 48)); dome_ = [(0, 15), (1.6, 15), (1.6, 14.4)]
    if ruin: inside_of(b, c_, (28, 44), [(x, y, r + 3, h) for x, y, r, h in bc])
    b.on('body', lean=put((0, -1, 53.6 - 3.5 * ruin), turned(('x', 11), ('y', -9))) if ruin else put((0, -1, 53.6))); b.dome((0, 0, 1.6), 14.3, 14.6, ribs, 24); b.add(lathe([(0, 15.2), (2.2, 15.2), (2.2, 14)], 24, .2), sill, put((0, 0, 0), UP)); b.tube([(0, 0, 15.5), (0, 0, 24.5)], [.4, .2], IRON, 5, fine=.4); b.on('body'); casts_round(b, 0, -1, [(50, 14), (60, 12.5), (68.6, 5)])
    dish_(b, 41, -3, 54, 9.6, -60, 38, 42.6) if not ruin else dish_(b, 41, -4, 49, 9.6, -100, 10, 40); dish_(b, 58.6, -1, 50, 5, -75, 32, 42.6) if not hurt else None; dish_(b, -41, -2.6, 52, 6.6, -120, 35, 42.6) if not ruin else None
    if FORT[0]: [army_band(b, EDGE_(q, 1), 41.8, 2, 2.3, bw) for q in WINGS]; army_band(b, EDGE_(CORE, 1), 52.8, 2, 2.3, bc)
    gla.plain_box(b, (-23.4, 23.4), (-37.4, -31), (10.6, 12.4), sill); b.share(lathe([(0, 1.1), (1, .8), (10, .75), (10.8, 1.1)], 8, .1), sill, [put((x, -35.2, 0), UP) for x in (-19.6, -8, 8, 19.6)][:: 1 if not ruin else 2]); [b.mast((x, y, 43.4), 9, .22, ball=False) for x, y in ((59, 19.6), (59, -19.6), (-59, 19.6), (-59, -19.6)) if not (ruin and x < 0)]
    if hurt: strewn(b, rect(-63, 63, -32, 32), 14 if not ruin else 28, 11, (SAND, rgb(190, 184, 172), TIN * .7), 8); heaps(b, SAND, ((-64, -28, 0), (7, 7), 2.8, 12), ((8, -40, 0), (9, 4), 2, 8), *([((-62, -28, 0), (11, 9), 6, 16), ((-16, -40, 0), (13, 8), 6, 18), ((66, 14, 0), (7, 12), 5, 14), ((-34, 30, 0), (12, 6), 4, 10), ((40, -32, 0), (9, 5), 3.5, 9)] if ruin else [])); b.bent([(-58, -25, 34)] if not ruin else [(-50, -25, 24), (-26, -31, 42), (61, 4, 26), (23, 16, 40)], 2, 4)
    return b

KINDS = kinds(cbsovbldg=office, cbsovrdio=radio)
