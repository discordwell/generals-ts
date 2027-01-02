# The garage of the small towns: a whitewashed block with a painted band round its black blotched roof, green walls between its corner posts, two roller doors on one side and arches that are bricked up below the windows of two others, all of whose nine windows are yellow by night, a shed of corrugated sheet before it, a white hut on the roof.
from houses.industry_parts import *

LIMED, GREEN, RUBBLE_, MAROON, CREAM, MOULD = rgb(172, 168, 156), rgb(78, 112, 70), rgb(168, 146, 92), rgb(104, 42, 36), rgb(226, 204, 142), rgb(38, 33, 27)
BLOCK, SHED, HUT = (-18.6, 18.6, -13.6, 28.8), (-3.8, 15.8, -29.4, -14), (-13.6, -3.4, 14.2, 23.8)
BURNS = {'whole': [], 'damaged': [(12, 2, 32, 10), (18, 20, 14, 9), (-18, -4, 20, 9), (4, -22, 18, 8), (-10, -14, 24, 8)], 'ruin': [(8, 2, 30, 15), (18, 12, 14, 14), (-10, -13, 20, 13), (-18, 14, 16, 12), (4, -24, 14, 10), (-8, 20, 34, 9)], 'rubble': [(0, 8, 4, 18), (8, -20, 2, 12), (-14, -8, 4, 10), (14, 22, 3, 10)]}
BITES = {'damaged': [(18.6, -6, 6, 24)], 'ruin': [(18.6, -2, 15, 13), (-18.6, -13.6, 10, 18), (2, 28.8, 9, 20)]}

def walls_(c):
    """Lime wash on the corners and the two blank sides, with rust running down; green paint between the corner posts, rough stone below it"""
    masonry(LIMED, 30, 30, 29, 3, .0, 1.12, .7, .8)(c); side = (np.abs(c.N[:, 0]) > .6) * step(-11.6, -11, c.y) * step(26.6, 26, c.y) + (c.N[:, 1] > .6) * (c.y > 20) * step(-16.6, -16, c.x) * step(16.6, 16, c.x); held = c.col.copy(); c.lay(c.all, GREEN * 1.1, .9); blotch(c, 1.16, .74, .2, 6); c.lay(.5 * step(.60, .70, cloud(c.P, .22, 9, 3)), LIMED * .8); c.lay(.6 * step(.50, .68, cloud(np.c_[c.t * .6, c.z * .07, c.t * 0], 1., 19, 2)) * step(18, 27, c.z), MOULD * 1.2); joint, who = cells(c, 2.3, 4, .22, np.c_[c.t, c.s]); stone = RUBBLE_ * (.74 + .56 * who)[:, None] * (1 - .5 * joint)[:, None]; low = step(15.6, 15.3, c.z)[:, None]; c.col = c.col * (1 - low) + stone * low; c.col = c.col * (1 + .25 * band(15.2, 16, c.z, .1) - .5 * band(14.5, 15.2, c.z, .1))[:, None]
    c.col = held * (1 - side)[:, None] + c.col * side[:, None]; c.lay(.45 * (1 - side) * step(.52, .68, cloud(np.c_[c.t * .5, c.z * .05, c.t * 0], 1., 5, 2)) * step(4, 24, c.z), rgb(140, 92, 50)); c.lay(.5 * (1 - side) * step(.56, .70, cloud(np.c_[c.t * .8, c.z * .06, c.t * 0], 1., 25, 2)) * step(30, 12, c.z), MOULD * 1.5); c.lay(.55 * step(6, .5, c.z + 3 * (cloud(c.P, .4, 8, 2) - .5)), rgb(110, 104, 86))
def frieze(c):
    """Cream squares on dark red, and a cream edge above"""
    up = upright(c); q = np.abs(c.t / 3.1 % 1 - .5) * 3.1; c.lay(c.all, CREAM * .78, .9); c.lay(up * step(31.3, 31.1, c.z), MAROON * .95); c.lay(up * step(1.05, .9, np.maximum(q, np.abs(c.z - 29.4))), CREAM * .95); blotch(c, 1.08, .86, .2, 4)
def tin(c): sheet_metal(rgb(138, 140, 134), .2)(c); k = chances(4, np.floor(c.x / 4.2), c.x * 0); c.lay(.6 * step(.60, .78, k + .9 * (cloud(c.P, .3, 7, 3) - .5)), rgb(104, 80, 60)); c.lay(.4 * step(.55, .7, cloud(c.P, .35, 17, 3)), rgb(78, 96, 84)); c.col = c.col * (.42 + .78 * ridges(c.x, 2.1))[:, None]; c.lies -= .15
def mouldy(c):
    """Black tar that has worn through to brown in large patches, in crumbs at their rims, and black again along its edge"""
    felt(MOULD, 6, 30, 'x', .3, bare_=.05)(c); n = .62 * cloud(c.P, .075, 12, 3) + .38 * cloud(c.P, .5, 22, 3); inner = step(1.5, 5, c.edge); c.lay(.66 * step(.49, .60, n) * inner, rgb(96, 80, 58)); c.lay(.5 * step(.58, .67, n) * inner, rgb(128, 110, 84)); c.lay(.6 * step(.56, .66, cloud(c.P, .42, 32, 3)), MOULD * .7)
SASHES, EVENING = rgb(176, 170, 176), rgb(240, 198, 66)
def sash(wide, high, seed, lit=True, out=False): return _sash(wide, high, seed, lit, out)
@functools.cache
def _sash(wide, high, seed, lit, out):
    """Dark panes between white bars, some of them gone, some hung with a cloth; by night yellow, each window a little otherwise"""
    g = np.random.default_rng(seed); n = 5; rows = V(0, .30, .66, 1) * high; cloth = g.uniform(size=(n, 3)); tone = g.uniform(.72, 1)
    def fill(c, u, v):
        i, j = np.clip(u / wide * n, 0, n - 1).astype(int), np.clip(np.searchsorted(rows, v) - 1, 0, 2); who = cloth[i, j]; d = np.minimum(np.abs(u - np.round(u / wide * n) * wide / n) * 1.25, np.min([np.abs(v - h) for h in rows], axis=0)); frame = np.minimum(np.minimum(u, wide - u), np.minimum(v, high - v)); gone = who > .78; bar = np.maximum(step(.30, .14, d) * ~(gone & (d > .05) & (who > .92)), step(.42, .24, frame))
        c.lay(c.all, rgb(40, 40, 46), .5); c.col = c.col * (.7 + .9 * (who < .3) + .5 * step(.2, 1, v / high))[:, None]; c.lay(.8 * (who < .14), rgb(150, 142, 150)); c.lay(gone, DARK * .5); c.lay(bar, SASHES * (.5 if out else 1)); c.col = c.col * (1 - .45 * step(1.3, .1, high - v))[:, None]; c.lies -= 1
        if lit and not out: c.glow = c.glow + (tone * (1 - .8 * bar) * (.72 + .28 * (who < .55)) * (1 - .55 * gone) * step(0, 1.5, high - v))[:, None] * EVENING
    return fill
def bricked(wide, high):
    """What closes an arch: stones one can count, and the shade of the arch over them"""
    def fill(c, u, v):
        row = np.floor(v / 1.55); q = u / 3.1 + .5 * (row % 2); who = chances(8, np.floor(q), row); joint = np.maximum(step(.34, .12, np.abs(v / 1.55 - np.round(v / 1.55)) * 1.55), step(.34, .12, np.abs(q - np.round(q)) * 3.1)); c.lay(c.all, rgb(132, 108, 70), .95); c.col = c.col * (.62 + .76 * who)[:, None]; blotch(c, 1.15, .75, .5, 4); c.lay(.85 * joint, rgb(38, 31, 22)); round_ = high - 4 + 4 * np.sqrt(np.clip(1 - ((u - wide / 2) / (wide / 2)) ** 2, 0, 1)) - v; c.col = c.col * (1 - .62 * step(4.5, .2, round_) - .25 * step(1.3, .1, np.minimum(u, wide - u)))[:, None]; c.lies -= 1
    return fill

def frames(c):
    """Of the windows pale wood, of the arches a ring of ochre stones"""
    low = step(16.5, 16, c.z); c.lay(c.all, SASHES * .70, .9); c.lay(low, RUBBLE_ * 1.1); blotch(c, 1.15, .8, .4, 5); way = np.arctan2(c.b - 8.4, c.a) * 4; c.col = c.col * (1 - .45 * low * step(.3, .12, np.abs(way % 2.1 - 1.05)))[:, None]

def make(state):
    b = Works(walls_, state, 512, BURNS[state], keep=FORTS); b.look |= dict(dusty=.3); breaks(2., 4., RUBBLE_ * 1.05); hurt, ruin = b.hurt, b.ruin; b.bites = bites = BITES.get(state, []); p, inside = rect(*BLOCK), masonry(LIMED * .55, 30, 30); shed_wall = lambda c: (c.lay(c.all, GREEN, .9), blotch(c, 1.12, .8, .2, 6), c.lay(.45 * step(5, .5, c.z), rgb(96, 92, 74)))
    white = lambda c: (masonry(LIMED * .8, 30, 30)(c), c.lay(.5 * step(.5, .66, cloud(c.P, .3, 5, 3)), rgb(104, 98, 84)))
    if b.down:
        stumps(b, p, (4, 15), thick=1.3, paint=walls_, inside=inside, gone=[(18.6, 0, 7), (-4, -13.6, 6)], seed=5, gap=9); inside_of(b, p); b.bar((-17.4, 26.8, -1), (-17.4, 26.8, 26), [(-1.2, -1.2), (1.2, -1.2), (1.2, 1.2), (-1.2, 1.2)], white); heaps(b, LIMED, ((-6, 12, .5), (12, 14), 11, 18), ((8, 0, .5), (11, 11), 9, 14), ((4, -22, 0), (12, 8), 5, 12), ((21, 12, 0), (4, 9), 2.6, 7), ((-22, 2, 0), (4, 8), 2.4, 7))
        plate(b, rect(-9, 9, -7, 7), put((4, 14, 10.5), turned(('x', 16), ('y', -14), ('z', 24))), 1, mouldy, (), [(9, 7, 6)]); scraps(b, [(6, -24, 5, 20, 13, 6), (14, -14, 4, 70, 10, 5), (-8, -18, 3, 130, 9, 5)], colours=(rgb(120, 112, 100), rgb(112, 78, 54))); b.box((-4, 4), (-4, 4), (0, 7), white, at=[put((-8, 20, 7), turned(('x', 24), ('y', -18)))], w=.3); b.casts(EDGE_(BLOCK, -1), (-1, 7)); return b
    west = [opening(side, q, 8, 0, 12.4, 4, .8, bricked(8, 12.4), 1.) for side, all_ in ((3, (6.4, 16.4, 26.4, 36.4)), (2, (8, 18.6, 29.2))) for q in all_]; W, LO, HI = 8.4, 17.2, 25.2
    def grid_(s, at):
        for i, q in enumerate(at): out = b.burnt(*(wall_at(p, s, q, 21) @ (0, 0, 0, 1))[:3], k=.9); boarded = FORT[0] and (i + s) % 3; yield opening(s, q, W, LO, HI, deep=None if ruin else .18 if FORT[0] else .6, fill=planks_over(W, HI - LO, i + s) if boarded else sash(W, HI - LO, i + 3 * s, out=out), frame=.45)
    house(b, p, (-1, 29.4), 1.2, [door(1, 12.5, 15, 0, 11.6, rgb(150, 150, 142), 'roller', frame=.9), door(1, 31.6, 15, 0, 11.6, rgb(150, 150, 142), 'roller', frame=.9)] + [*grid_(1, (8.4, 21.4, 34.4)), *grid_(3, (8.4, 21.4, 34.4)), *grid_(2, (7.9, 18.6, 29.3))] + west, bites, walls_, inside, trim=frames)
    for s in (1, 3): piers(b, p, s, [1.3, 41.1], 2.6, 1.3, (-1, 29), white, fine=.8)
    for s in (0, 2): piers(b, p, s, [1.3, 35.9], 2.6, .6, (-1, 29), white, fine=.8)
    b.roof(EDGE_(BLOCK, 1.3), 29.6, 1.9, 2.8, 2.2, bites, [ragged(8, 2, (6, 7), 4, 13)] if hurt else [], mouldy, frieze); hurt and b.floor(EDGE_(BLOCK, -1.4), 22, rgb(44, 38, 32), fine=.3); ruin and inside_of(b, p, (14.5,), [(x, y, r + 3, h) for x, y, r, h in bites]); b.casts(EDGE_(BLOCK, .6), (-1, 31.6 if not ruin else 24))
    vent_ = lambda c: (white(c), c.lay(.85 * upright(c) * step(1.2, -1.2, c.z - 31.2 - 6 * (cloud(np.c_[c.t * .9, c.s * .25, c.t * 0], 1., 13, 2) - .42) if not ruin else c.c - 2), MOULD * 1.4), c.lay((c.N[:, 2] > .6) * step(.2, -.1, np.maximum(np.abs(c.a) - 2.6, np.abs(c.b) - 3)) * (.45 + .5 * ridges(c.b, 1.2)), DARK), c.__dict__.update(lies=c.lies - .8 * (c.N[:, 2] > .6) * step(.2, -.1, np.maximum(np.abs(c.a) - 2.6, np.abs(c.b) - 3))))
    b.box((-13.6, -3.4), (14.2, 23.8), (29, 38.2), vent_, w=.35) if not ruin else b.box((-5.1, 5.1), (-4.8, 4.8), (0, 9), vent_, at=[put((-8.5, 18, 27), turned(('x', -16), ('y', 12)))], w=.35); gla.plain_box(b, (-14.2, -2.8), (13.6, 24.4), (29, 30.6), LIMED * .7) if not ruin else None
    if FORT[0]: army_band(b, EDGE_(BLOCK, 1.4), 27.8, 1.6, 1.8, bites)
    # The shed with its sheet roof
    q = rect(*SHED); hull = [(-29.4, 13), (-14, 19.6)]; house(b, q, (-1, 12.6), .9, [door(0, 9.8, 6, 0, 8.6, rgb(66, 64, 58), frame=.5)], [(15.8, -29.4, 7, 5)] if ruin else [], shed_wall, inside); [b.add([face(np.array([(x, -29.4, 12), (x, -14, 12), (x, -14, 19.6), (x, -29.4, 13)]), V(s, 0, 0))], shed_wall) for x, s in ((-3.8, -1.), (15.8, 1.))]
    b.bar((-4.9, -22.4, 0), (16.9, -22.4, -4 * ruin), [(-8.9, 12.6), (8.9, 20.4), (8.9, 21), (-8.9, 13.3)], tin, w=.15) if not ruin else (b.bar((-4.9, -22.4, 0), (8, -22.4, -3), [(-8.9, 12.6), (8.9, 20.4), (8.9, 21), (-8.9, 13.3)], tin, w=.15), scraps(b, [(13, -27, .4, 30, 11, 6)], colours=(rgb(120, 112, 100),))); b.casts(EDGE_(SHED, .4), (-1, 15 - 3 * ruin))
    if hurt: heaps(b, LIMED, ((22, -6, 0), (4, 6), 2.2, 9), *([((23, 0, 0), (6, 11), 5, 14), ((-20, -17, 0), (7, 6), 3.4, 9), ((4, 32, 0), (8, 4), 3, 8), ((11, -2, .5), (7, 9), 7, 10)] if ruin else [])); b.bent([(18, -8, 25)] if not ruin else [(18, 6, 18), (18, -10, 16), (-18, -10, 22)], 2, 3)
    return b

KINDS = kinds(cbvhanger1=make)
