# The garage of the small towns: a whitewashed block with a painted band round its roof, green walls between its corner posts, two roller doors on one side and blind arches of stone below the windows of two others, a shed of corrugated sheet before it, a white hut on the roof.
from houses.industry_parts import *

LIMED, GREEN, RUBBLE_, MAROON, CREAM, MOULD = rgb(168, 164, 151), rgb(88, 118, 78), rgb(158, 142, 104), rgb(112, 50, 44), rgb(206, 188, 142), rgb(44, 40, 34)
BLOCK, SHED, HUT = (-18.6, 18.6, -13.6, 28.8), (-3.8, 15.8, -29.4, -14), (-13.6, -3.4, 14.2, 23.8)
BURNS = {'whole': [], 'damaged': [(12, 2, 32, 10), (18, 20, 14, 9), (-18, -4, 20, 9), (4, -22, 18, 8), (-10, -14, 24, 8)], 'ruin': [(8, 2, 30, 15), (18, 12, 14, 14), (-10, -13, 20, 13), (-18, 14, 16, 12), (4, -24, 14, 10), (-8, 20, 34, 9)], 'rubble': [(0, 8, 4, 18), (8, -20, 2, 12), (-14, -8, 4, 10), (14, 22, 3, 10)]}
BITES = {'damaged': [(18.6, -6, 6, 24)], 'ruin': [(18.6, -2, 15, 13), (-18.6, -13.6, 10, 18), (2, 28.8, 9, 20)]}

def walls_(c):
    """Lime wash on the corners and the two blank sides, with rust running down; green paint between the corner posts, rough stone below it"""
    masonry(LIMED, 30, 30, 29, 3, .0, 1.12, .7, .8)(c); side = (np.abs(c.N[:, 0]) > .6) * step(-11.6, -11, c.y) * step(26.6, 26, c.y) + (c.N[:, 1] > .6) * (c.y > 20) * step(-16.6, -16, c.x) * step(16.6, 16, c.x); held = c.col.copy(); c.lay(c.all, GREEN * 1.1, .9); blotch(c, 1.12, .8, .2, 6); c.lay(.5 * step(.58, .70, cloud(c.P, .22, 9, 3)), LIMED * .9); joint, who = cells(c, 2.3, 4, .22, np.c_[c.t, c.s]); stone = RUBBLE_ * (.76 + .5 * who)[:, None] * (1 - .35 * joint)[:, None]; low = step(15.6, 15.3, c.z)[:, None]; c.col = c.col * (1 - low) + stone * low; c.col = c.col * (1 - .25 * band(15, 15.9, c.z, .1))[:, None]
    c.col = held * (1 - side)[:, None] + c.col * side[:, None]; c.lay(.45 * (1 - side) * step(.52, .68, cloud(np.c_[c.t * .5, c.z * .05, c.t * 0], 1., 5, 2)) * step(4, 24, c.z), rgb(146, 104, 62)); c.lay(.4 * step(6, .5, c.z + 3 * (cloud(c.P, .4, 8, 2) - .5)), rgb(110, 104, 86))
def frieze(c):
    """Cream squares on dark red, and a cream edge above"""
    up = upright(c); q = np.abs(c.t / 3.1 % 1 - .5) * 3.1; c.lay(c.all, CREAM * .70, .9); c.lay(up * step(31.3, 31.1, c.z), MAROON * .95); c.lay(up * step(1.05, .9, np.maximum(q, np.abs(c.z - 29.4))), CREAM * .95); blotch(c, 1.08, .86, .2, 4)
def tin(c): sheet_metal(rgb(138, 140, 134), .2)(c); k = chances(4, np.floor(c.x / 4.2), c.x * 0); c.lay(.6 * step(.60, .78, k + .9 * (cloud(c.P, .3, 7, 3) - .5)), rgb(104, 80, 60)); c.lay(.4 * step(.55, .7, cloud(c.P, .35, 17, 3)), rgb(78, 96, 84)); c.col = c.col * (.42 + .78 * ridges(c.x, 2.1))[:, None]; c.lies -= .15
def mouldy(c): felt(MOULD, 6, 30, 'x', .5, bare_=.05)(c); c.lay(.5 * step(.56, .64, cloud(c.P, .13, 12, 3)), rgb(70, 62, 50))

def make(state):
    b = Works(walls_, state, 512, BURNS[state], keep=FORTS); b.look |= dict(dusty=.3); breaks(2., 4., RUBBLE_ * 1.05); hurt, ruin = b.hurt, b.ruin; b.bites = bites = BITES.get(state, []); p, inside = rect(*BLOCK), masonry(LIMED * .55, 30, 30); shed_wall = lambda c: (c.lay(c.all, GREEN, .9), blotch(c, 1.12, .8, .2, 6), c.lay(.45 * step(5, .5, c.z), rgb(96, 92, 74)))
    white = lambda c: (masonry(LIMED * .8, 30, 30)(c), c.lay(.5 * step(.5, .66, cloud(c.P, .3, 5, 3)), rgb(104, 98, 84)))
    if b.down:
        stumps(b, p, (4, 15), thick=1.3, paint=walls_, inside=inside, gone=[(18.6, 0, 7), (-4, -13.6, 6)], seed=5, gap=9); inside_of(b, p); b.bar((-17.4, 26.8, -1), (-17.4, 26.8, 26), [(-1.2, -1.2), (1.2, -1.2), (1.2, 1.2), (-1.2, 1.2)], white); heaps(b, LIMED, ((-6, 12, .5), (12, 14), 11, 18), ((8, 0, .5), (11, 11), 9, 14), ((4, -22, 0), (12, 8), 5, 12), ((21, 12, 0), (4, 9), 2.6, 7), ((-22, 2, 0), (4, 8), 2.4, 7))
        plate(b, rect(-9, 9, -7, 7), put((4, 14, 10.5), turned(('x', 16), ('y', -14), ('z', 24))), 1, mouldy, (), [(9, 7, 6)]); scraps(b, [(6, -24, 5, 20, 13, 6), (14, -14, 4, 70, 10, 5), (-8, -18, 3, 130, 9, 5)], colours=(rgb(120, 112, 100), rgb(112, 78, 54))); b.box((-4, 4), (-4, 4), (0, 7), white, at=[put((-8, 20, 7), turned(('x', 24), ('y', -18)))], w=.3); b.casts(EDGE_(BLOCK, -1), (-1, 7)); return b
    west = [opening(3, q, 8, 0, 12.4, 4, .7, lambda c, u, v: (c.lay(c.all, RUBBLE_ * .66), blotch(c, 1.2, .7, .5, 4)), .7) for q in (6.4, 16.4, 26.4, 36.4)] + [opening(2, q, 8, 0, 12.4, 4, .7, lambda c, u, v: (c.lay(c.all, RUBBLE_ * .66), blotch(c, 1.2, .7, .5, 4)), .7) for q in (8, 18.6, 29.2)]; grid_ = lambda s, at: [opening(s, q, 6.6, 17.6, 25.2, deep=None if ruin else .18 if FORT[0] else .6, fill=planks_over(6.6, 7.6, i + s) if FORT[0] and (i + s) % 3 else grid_window(6.6, 7.6, 4, 3, rgb(112, 112, 102), rgb(178, 174, 158), () if not (s == 1 and i == 1) else (), b.burnt(*(wall_at(p, s, q, 21) @ (0, 0, 0, 1))[:3], k=.9)), frame=.5) for i, q in enumerate(at)]
    house(b, p, (-1, 29.4), 1.2, [door(1, 12.5, 15, 0, 11.6, rgb(150, 150, 142), 'roller', frame=.9), door(1, 31.6, 15, 0, 11.6, rgb(150, 150, 142), 'roller', frame=.9)] + grid_(1, (9, 21.4, 34)) + grid_(3, (9, 21.4, 34)) + grid_(2, (8, 18.6, 29.2)) + west, bites, walls_, inside)
    for s in (1, 3): piers(b, p, s, [1.3, 41.1], 2.6, 1.3, (-1, 29), white, fine=.8)
    for s in (0, 2): piers(b, p, s, [1.3, 35.9], 2.6, .6, (-1, 29), white, fine=.8)
    b.roof(EDGE_(BLOCK, 1.3), 29.6, 1.9, 2.8, 2.2, bites, [ragged(8, 2, (6, 7), 4, 13)] if hurt else [], mouldy, frieze); hurt and b.floor(EDGE_(BLOCK, -1.4), 22, rgb(44, 38, 32), fine=.3); ruin and inside_of(b, p, (14.5,), [(x, y, r + 3, h) for x, y, r, h in bites]); b.casts(EDGE_(BLOCK, .6), (-1, 31.6 if not ruin else 24))
    vent_ = lambda c: (white(c), c.lay((c.N[:, 2] > .6) * step(.2, -.1, np.maximum(np.abs(c.a) - 2.6, np.abs(c.b) - 3)) * (.45 + .5 * ridges(c.b, 1.2)), DARK), c.__dict__.update(lies=c.lies - .8 * (c.N[:, 2] > .6) * step(.2, -.1, np.maximum(np.abs(c.a) - 2.6, np.abs(c.b) - 3))))
    b.box((-13.6, -3.4), (14.2, 23.8), (29, 38.2), vent_, w=.35) if not ruin else b.box((-5.1, 5.1), (-4.8, 4.8), (0, 9), vent_, at=[put((-8.5, 18, 27), turned(('x', -16), ('y', 12)))], w=.35); gla.plain_box(b, (-14.2, -2.8), (13.6, 24.4), (29, 30.6), LIMED * .7) if not ruin else None
    if FORT[0]: army_band(b, EDGE_(BLOCK, 1.4), 27.8, 1.6, 1.8, bites)
    # The shed with its sheet roof
    q = rect(*SHED); hull = [(-29.4, 13), (-14, 19.6)]; house(b, q, (-1, 12.6), .9, [door(0, 9.8, 6, 0, 8.6, rgb(66, 64, 58), frame=.5)], [(15.8, -29.4, 7, 5)] if ruin else [], shed_wall, inside); [b.add([face(np.array([(x, -29.4, 12), (x, -14, 12), (x, -14, 19.6), (x, -29.4, 13)]), V(s, 0, 0))], shed_wall) for x, s in ((-3.8, -1.), (15.8, 1.))]
    b.bar((-4.9, -22.4, 0), (16.9, -22.4, -4 * ruin), [(-8.9, 12.6), (8.9, 20.4), (8.9, 21), (-8.9, 13.3)], tin, w=.15) if not ruin else (b.bar((-4.9, -22.4, 0), (8, -22.4, -3), [(-8.9, 12.6), (8.9, 20.4), (8.9, 21), (-8.9, 13.3)], tin, w=.15), scraps(b, [(13, -27, .4, 30, 11, 6)], colours=(rgb(120, 112, 100),))); b.casts(EDGE_(SHED, .4), (-1, 15 - 3 * ruin))
    if hurt: heaps(b, LIMED, ((22, -6, 0), (4, 6), 2.2, 9), *([((23, 0, 0), (6, 11), 5, 14), ((-20, -17, 0), (7, 6), 3.4, 9), ((4, 32, 0), (8, 4), 3, 8), ((11, -2, .5), (7, 9), 7, 10)] if ruin else [])); b.bent([(18, -8, 25)] if not ruin else [(18, 6, 18), (18, -10, 16), (-18, -10, 22)], 2, 3)
    return b

KINDS = kinds(cbvhanger1=make)
