# The house of three cubes: a broad one whose roof is burnt open at a corner, with a splintered grille that hangs in the gap, a small one that stands on it, a low one before it. Doors with round heads, windows in pairs with blue shutters.
#   cbthouse16 (MogadishuHouse16)   of sandstone in courses
#   cbthouse15 (MogadishuHouse15)   the same walls under white plaster that has cracked
from houses.arab_rubble import *

MAIN, TOWER, WING = box(-19.9, 20.1, -30.2, 10.2), box(-16.5, 0, -15.8, 5.9), [(10.1, 9), (10.1, 30.2), (-9.9, 30.2), (-9.9, 9)]
ROOFS, TOPS = (25.7, 39.2, 19.7), (28.4, 41., 22.)
GREY_ = rgb(86, 82, 78)
HOUSES = {
    'cbthouse16': dict(wall=rgb(160, 139, 98), brick=rgb(138, 110, 72), roof=GREY_, cope=rgb(186, 164, 118)),
    'cbthouse15': dict(wall=rgb(196, 190, 182), brick=rgb(150, 126, 100), roof=GREY_ * 1.2, cope=rgb(200, 194, 184)),
}
STATES = {
    'whole': dict(),
    ('cbthouse16', 'damaged'): dict(main=[(20.1, -30.2, 7, 19.4), (-19.9, 2, 6, 21.6)], tower=[(0, 5.9, 6, 33)], wing=[(-9.9, 30.2, 8, 9)], holes=[ragged(10, -3, (5.4, 5), 4, 11)], scars=[(20.1, 3, 20, 4.4), (-19.9, -20, 21, 4)], soot=[(10, -4, 26, 14), (16, -27, 24, 12), (-2, 4, 40, 11), (-18, 0, 27, 11), (-8, 29, 20, 11), (2, 24, 20, 9), (8, -31, 14, 9), (-10, -31, 17, 8), (21, 4, 23, 10), (-20, -20, 23, 9), (-8, -16, 33, 8)], strewn=[(22.5, -32, (6, 5), 2.2, 12), (-12, 32, (6, 5), 2.2, 11)]),
    ('cbthouse15', 'damaged'): dict(main=[(-19.9, -12, 7, 20.6), (20.1, 10.2, 7, 18)], tower=[(-16.5, -15.8, 6, 31)], wing=[(10.1, 30.2, 7, 11)], holes=[ragged(11, 0, (4.6, 5.4), 7, 11)], scars=[(20.1, -24, 19, 4), (4, -30.2, 19, 4.4)], soot=[(11, -1, 26, 13), (-18, -12, 25, 12), (-14, -14, 39, 10), (18, 8, 26, 11), (8, 29, 20, 10), (-2, 24, 20, 8), (4, -31, 22, 11), (-10, -31, 15, 8), (21, -24, 21, 9), (-20, 4, 22, 9), (2, -6, 33, 7)], strewn=[(-22, -12, (4, 6), 1.8, 10), (22, 12, (5, 6), 2.2, 12), (12, 32, (5, 4), 1.6, 8)]),
    'ruin': dict(main=[(20.1, 10.2, 6, 20)], wing=[(-9.9, 30.2, 8, 9)], scars=[(-4, -30.2, 15, 4.)], soot=[(4, -2, 26, 15), (14, -28, 24, 12), (-16, -28, 14, 11), (21, -6, 20, 13), (-20, -12, 22, 12), (0, 26, 18, 10)], strewn=[(22.6, -28, (7, 9), 3.2, 15), (-12, 31, (8, 6), 2.6, 12), (22, 12, (6, 6), 2.2, 9)]),
}
GONE = {'whole': (), 'damaged': (), 'ruin': ('PLANE04', 'OBJECT01'), 'rubble': ('OBJECT01',)}

@functools.cache
def ajar(wide, high, light=True):
    """A double door of which one wing stands open: a dark room, and a wing of reddish boards"""
    def fill(c, u, v): c.lay(c.all, DARK * .6); light and setattr(c, 'glow', c.glow + GLOW_ * (.75 * step(high, high * .3, v))[:, None]); w = wide * .46; m = step(w + .08, w - .08, u); c.lay(m, mix(PAINTS['brown'], rgb(120, 84, 78), .5)); c.col = c.col * (1 - m * (.3 * ridges(u, 1.6) ** 3 + .3 * band(high * .42, high * .46, v, .1)))[:, None]; c.glow = c.glow * (1 - m)[:, None]; c.lies -= 1
    return fill
@functools.cache
def fanlit(wide, high, light=True):
    """A double door of brown wood with four panes, and a fan of glass in the round of its head"""
    def fill(c, u, v):
        x = np.abs(u - wide / 2); m = high - wide / 2; wood = rgb(122, 72, 40); c.lay(c.all, wood, .8); pane = (x > .5) * (x < wide / 2 - .9) * (band(m * .42, m * .68, v, .06) + band(m * .74, m - .6, v, .06)) + (np.hypot(x, v - m) < wide / 2 - .9) * (v > m + .5) * (np.abs((np.arctan2(v - m, x) / np.pi * 6) % 1 - .5) < .42); c.lay(pane, rgb(66, 80, 88)); c.col = c.col * (1 - .4 * np.exp(-(x / .14) ** 2) * (v < m) - .35 * np.exp(-((v - m) / .2) ** 2))[:, None]; c.lies -= 1
        if light: c.glow = c.glow + GLOW_ * (.9 * np.clip(pane, 0, 1))[:, None]
    return fill
def paint_of(K, top, seed=4):
    return coursed(K['wall'], top=top, seed=seed) if K is HOUSES['cbthouse16'] else cracked(plastered(K['wall'], top, seed, .38, K['brick'], 1.2, 5, .3, .3), seed=seed)
def openings_(b, K):
    """Which windows and doors each of the three has: sides 0 -Y, 1 +X, 2 +Y, 3 -X"""
    on, w = b.state in ('whole', 'damaged'), not b.hurt; X, Y = lambda x: x + 19.9, lambda y: y + 30.2; p = lambda s, a, low, lit=True, **k: pair(s, a, low, light=on and lit, lit_=w, **k); door_ = lambda s, a, wide, high, f: opening(s, a, wide, .1, high, wide / 2, 1.4, f(wide, high - .1, on), .0 if f is ajar else .5)
    main = p(0, X(-9.5), 8) + p(0, X(7.7), 8) + p(1, Y(-23), 8) + p(1, Y(1.8), 8) + p(3, 10.2 - 3.5, 8, False) + p(3, 10.2 + 23, 8) + [door_(1, Y(-10.3), 9.4, 15, ajar), door_(3, 10.2 + 9.9, 9.6, 16.2, fanlit)]
    small = dict(wide=1.9, high=4.1, apart=2.3, deep=.7); tower = p(0, 8.3, 31, **small) + p(2, 8.3, 31, False, **small) + p(3, 11.4, 31, **small) + [opening(1, 10.8, 7.2, 25.8, 33.8, 2.8, 1., dark(7.2, 8, on), .0)]
    wing = p(0, 11, 7.4, high=5.8) + p(1, 10, 7.4, high=5.8, lit=False) + p(2, 10.2, 7.4, high=5.8); return main, tower, wing
def planks_over(b, openings, P, z, hurt=()):
    """Boards that soldiers have nailed over doors and windows"""
    nailed(b, P, z, openings, bites=hurt, most=9, colour=rgb(118, 94, 60))
GAP = flatly([(2., -25.2), (6, -26.6), (10.8, -25.4), (14.6, -24), (13.6, -20), (14.8, -16.4), (11, -13.6), (7.6, -15), (4.6, -13), (1.4, -16.4), (2.5, -20.6)])
def burst(b):
    """The corner of the roof that is burnt open: a black gap, ends of its rafters, and the grille that hangs in it"""
    z = ROOFS[0]; b.floor(np.clip(GAP + unit(GAP - GAP.mean(0)) * 4.4, (-18, -28.4), (18.4, 8)), z - 3.4, black_, fine=.3)          # so far beyond its edge that nobody looks past it, through the house, at the ground
    b.rods([((x, -26.4, z - .9), (x + d, -26.4 + l, z - 1.1 - .12 * l)) for x, d, l in ((4.6, .3, 5), (8.4, -.4, 3), (11, .2, 6.4))] + [((x, -14.6, z - .9), (x, -14.6 - l, z - 1.5)) for x, l in ((5.4, 2.6), (9, 4.6))], .42, rgb(52, 40, 30), 5); grille(b, put((2.6, -21.6, z + .05), turned(('z', 27), ('y', 13))), 8.2, 8.2, seed=4, gone=(4,))
def make(house, state='whole'):
    plain = {'held': 'whole', 'held_damaged': 'damaged'}.get(state, state); K = HOUSES[house]; first = house == 'cbthouse16'; b = Home(house, paint_of(K, 27), state, GONE[plain])
    if plain == 'rubble': return fallen(b, K, first)
    H = STATES.get((house, plain)) or STATES[plain]; ruin = plain == 'ruin'
    b.soot = [(x, y, z, r * (.9 if b.state != 'damaged' else 1)) for x, y, z, r in H.get('soot', [])]; heaps(b, H.get('strewn', []), K['wall'] * (.8 if first else .7)); roof = tarred(K['roof'], 6, (11.5, 1), K['roof'] * 1.6, 0.); tar = sooted(roof, (4, -2), 13, 5) if ruin else sooted(roof, (8, -19.8), 14); sc = H.get('scars', []); coat = lambda top, hurt: torn(paint_of(K, top - 1), hurt, top, K['brick'], sc) if b.hurt else paint_of(K, top - 1); inner = lambda roof: within(plastered(K['wall'] * .66, bare=.4, brick=K['brick']), roof)
    main, tower, wing = openings_(b, K); m, t, w = (H.get(k, []) for k in ('main', 'tower', 'wing')); less = .7; deep = 14
    z = (-2, TOPS[0] - less); spared(b, MAIN, z, [q for q in main if q.wide > 5], m); b.walls(MAIN, z, 1.5, left(MAIN, z, main, m), m, low=ROOFS[0] if not b.hurt else deep, w=.5, paint=coat(TOPS[0], m), inside=inner(ROOFS[0]), sharp=1.5)
    z = (-2, TOPS[2] - less); b.walls(WING, z, 1.3, left(WING, z, wing, w, closed=False), w, closed=False, low=ROOFS[2] if not b.hurt else 10, w=.5, paint=coat(z[1] + less, w), inside=inner(ROOFS[2]), sharp=1.5)
    small = tarred(K['roof'], 8, (9, 1), K['roof'] * 1.5, 0.)
    if not ruin:
        z = (ROOFS[0] - .4, TOPS[1] - less); b.walls(TOWER, z, 1.1, left(TOWER, z, tower, t), t, low=ROOFS[1] if not b.hurt else 26, w=.4, paint=coat(TOPS[1], t), inside=inner(ROOFS[1]), sharp=1.5); roof_of(b, TOWER, ROOFS[1], TOPS[1], 1.3, t, [], small, K['cope'])
    if b.hurt: [b.floor(bitten(shrink(P, 1.3), [(x, y, r * .8) for x, y, r, h in q if h < f], 3), f, gloom, fine=.4) for P, q, f in ((MAIN, m, deep), (WING, w, 10))]
    cope = K['cope'] * (.5 if ruin else 1); roof_of(b, MAIN, ROOFS[0], TOPS[0], 2.1, m, H.get('holes', []) + ([] if ruin else [GAP]), tar, cope); low_roof(b, w, small, cope)
    if ruin: return sunk(b, K, coat, small, first)
    burst(b)
    if not b.hurt: (barrel(b, (13.6, 2.6, ROOFS[0]), 2.1, 3.4, ZINC * .8), b.held or washing(b, (4, -4, ROOFS[0]), (4.4, 6, ROOFS[0]), 4, [(1.4, 3, 2.8), (5.4, 2.4, 2.4)], seed=3)) if first else (bench(b, (12.6, 2, ROOFS[0]), (6, 3.4, 2.4), 90), b.held or washing(b, (15.4, -10.6, ROOFS[0]), (4, -9.4, ROOFS[0]), 4, [(1.6, 3.4, 2.8), (6, 2.6, 2.5), (9, 2, 2.9)], seed=9), drums(b, [(-5.4, 25.8, ROOFS[2])], rgb(128, 84, 56), 1.5, 3.1, True))
    if b.held: planks_over(b, [q for q in left(MAIN, (-2, TOPS[0]), main, m) if q.wide > 5 or q.side in (0, 3)], MAIN, (-2, TOPS[0] - less), m); manned(b, [(-21.4, 8.6, -21.4, -4.4), (21.4, -4.4, 21.4, 8.6), (-11.4, 28.8, -11.4, 12), (-8.6, 31.7, 8.6, 31.7), (11.4, 12, 11.4, 28.8), (-21.3, -16, -21.3, -31.6, -8, -31.6), (8, -31.6, 21.5, -31.6, 21.5, -16)])
    b.casts(shrink(MAIN, 1), (0, 26)); b.casts(box(-15.5, -1, -15, 5), (20, 39.5)); b.casts(box(-9, 9, 9, 29.4), (0, 20)); b.hurt and grimy(b, lambda P: np.where(P[:, 1] > 10.4, TOPS[2], np.where(P[:, 2] > 28.6, TOPS[1], TOPS[0])), .78 if first else .46, 1. if first else .86); return b
def sunk(b, K, coat, roof, first):
    """In ruins it has fallen in: its front leans back as a slope, with peaks along its edge, behind it the roof has gone down into the house, and the small cube has slid off and lies askew beside it"""
    k = 1 if first else -1; b.casts(shrink(MAIN, 1), (0, 26)); b.casts(box(-9, 9, 9, 29.4), (0, 20)); all_burnt(b, .58 if first else .5, 5 if first else 9); grimy(b, lambda P: np.where(P[:, 1] > 10.4, TOPS[2], TOPS[0]), .5); n, c = len(b.pieces), len(b.cast)
    T = table((-19.9, -13, -5, 4, 12, 20.1), (-30.2, -17, -3, 10.2, 30.2), *(((-13, -8, -5.5, -5, -7.5, -10), (-13, -11, -9, -9, -11, -12), (-14, -16.5, -17, -17, -16, -15), (-13, -17, -15, -16.5, -13, -17), (-22, -22, -19, -16, -13, -13)) if first else ((-10, -6, -5, -7, -9.5, -13), (-12, -10, -9, -10, -12, -12), (-15, -16, -17, -17, -16, -13), (-15, -12, -16, -15, -17, -14), (-13, -14, -16, -19, -22, -22))))
    push = table((0, 1), (-30.2, -17, -3, 10.2, 30.2), (14, 14), (4, 4), (0, 0), (-1.5, -1.5), (-2, -2)); gives(b, (-19.9, -13, -5, 4, 12, 20.1), (-30.2, -17, -3, 10.2, 30.2), (0, 12, 25.7, 29), lambda x, y, z: ((1.4 * (1 if x > 0 else -1) * k * min(max(z, 0) / 28.4, 1) ** .7), (push(0, y) if y > -30 else .64 * (28.4 + T(x, y))) * max(z, 0) / 28.4, T(x, y) * min(max(z, 0) / 28.4, 1.)), .5, 5)
    small = dict(wide=1.9, high=4.1, apart=2.3, deep=.7); M = put((-26.4, -4.4, 11), turned(('z', 6), ('y', -31), ('x', 5 * k))); tumbled(b, M, (16.5, 21.7), 13, coat(40, []), roof, K['cope'] * .6, [*pair(0, 8.3, -8.6, light=False, lit_=False, **small), *pair(3, 11.4, -8.6, light=False, lit_=False, **small)], thick=1.1)
    for x, y, h, l, t, q in (((-11.5, -12.6, 30, 11, 8, -14), (10, -12.4, 27.5, 10, -12, -18), (-.5, -13, 25.5, 6, 3, -10)) if first else ((-7, -12.8, 30.5, 11, -6, -14), (11.5, -12, 26.5, 10, 10, -18))): u = V(math.cos(math.radians(t)), math.sin(math.radians(t))) * l / 2; shard(b, at_wall(V(x, y) - u, V(x, y) + u, q, 0, -14), [(0, h - 21), (l * .4, h - 14), (l * .7, h - 17.5), (l, h - 22)], (), coat(28, []), K['brick'], 1.2, -4., int(h), cast=False)
    grille(b, put((6, -2, 12.5), turned(('z', 40), ('x', 16), ('y', -14))), seed=6, gone=(1, 4)); b.rods([((-4, -2, 9), (-7.5, -9, 21)), ((11, -4, 9), (14, 3, 17)), ((2, 20, 6), (4, 24, 15))], .45, rgb(44, 36, 30), 5); all_burnt(b, .45, 7, n); apart(b, n, c); b.near = .1; return b
def planes(K, first): return as_wall(paint_of(K, 27)), as_wall(plastered(K['wall'] * .6, bare=.5, brick=K['brick']))
def two_(seed=1): return dict(holes=[Opening(0, x, 2.7, 0., 5.6, 1.35, None, 0., None) for x in (-1.65, 1.65)], fill=lambda b: smashed(2.7, 5.6, False, 'grey', seed, arch=1, shutter='teal', rest=.34), size=None, deep=.9)
def licked(paint, windows, foot=6., much=1.):
    """A wall that burnt out: black tongues that have come from its windows and gone up it, and its foot sooty. windows: (along, height) of their middle, in the piece's own plane; much: how far the black reaches"""
    def skin(c):
        paint(c); n = cloud(np.c_[c.a * .9, c.b * .42, c.a * 0], .42, 21, 3) + .22 * (cloud(c.L, 1.1, 23, 2) - .5); k = np.max([1.5 - np.hypot((c.a - x) / 4.6, np.where(c.b > y, (c.b - y) / 11, (c.b - y) / 5.5)) for x, y in windows] + [1.15 - c.b / foot * .6], 0) * much + 2.0 * (n - .5); face_ = np.abs(c.LN[:, 2]) > .5
        c.lay(.5 * face_ * step(.35, .8, k), SOOT * 1.5); c.lay(.94 * face_ * step(.72, .84, k), SOOT * (.55 + .5 * cloud(c.P, .6, 25, 2))[:, None])
    return skin
def bare_of_snow(b, since):
    """It still smokes: no snow stays on it, or the pale front of a fallen house is a white chapel"""
    def dry(paint): return lambda c: (paint(c), setattr(c, 'lies', c.lies - 1.4))
    for p in b.pieces[since:]: p.paint = dry(p.paint)
def fallen(b, K, first):
    """Two humps: the front has broken in two, and its halves lie askew to each other on what is below them, black from their windows up and from the ground up, in one of them half a window; behind them a wall of the low cube leans the other way"""
    coat, inside = planes(K if first else dict(K, wall=np.minimum(K['wall'] * 1.3, 1), brick=K['brick'] * 1.35), first); k = dict(brick=K['brick'], inside=inside); F = [((-14, 14), (-13, 5)), ((-8, 8), (4, 17))]; heap = spoil(K['wall'] * .62, K['brick'] * .8, 3); on = mound(b, F, [(-3, 2, 14, 9, 7.8), (6, -6, 12, 10, 5.6), (0, 10, 9, 8, 4.4)], heap, level=.7, over=3., seed=4 if first else 8); tar = tarred(K['roof'], 6, (11.5, 1), K['roof'] * 1.5, 0.); s = 1 if first else -1
    # seen from the front: the large half with both its windows, and the small one, lower, twisted the other way, with the lower part of one window in its broken edge
    big = [(0, 6), (1.6, 14), (4, 20), (6, 26), (9.6, 28.4), (13, 24), (15.4, 21.6), (16.6, 15), (18.6, 11.4), (20, 5), (22, 2)]; small = [(0, 2.6), (1.6, 6.4), (3.6, 8), (5.1, 12.4), (5.2, 8.1), (7.8, 8.), (7.9, 13), (10.6, 18.6), (13, 16), (15.4, 9)]; flip = lambda line: [(line[-1][0] - x, y) for x, y in line[::-1]]
    if first:
        shard(b, at_wall((-19.6, -19.4), (1.8, -24.6), -60, 5, .8), big, [(12, 8, two_(3))], **k, coat=licked(coat, [(12, 11)]), foot=-1, seed=5); shard(b, at_wall((3.2, -24.4), (18, -18.6), -47, -7, .2), small, (), **k, coat=licked(coat, [(6.4, 11)], 8.), foot=-1, seed=8)
    else:
        shard(b, at_wall((-3.4, -24.8), (18.4, -18.8), -57, -4, .8), flip(big), [(9.4, 8, two_(3))], **k, coat=licked(coat, [(9.4, 11)], 5., .72), foot=-1, seed=6); shard(b, at_wall((-18.6, -17.4), (-4.6, -24.2), -66, 8, .6), flip(small), (), **k, coat=licked(coat, [(9, 11)], 7., .9), foot=-1, seed=9)
    shard(b, at_wall((17.4, -19), (17, 4), -14, 0, .2), [(0, .6), (8, 4.2), (15, 6.4), (20, 8.4), (23, 6)], (), **k, coat=coat, foot=-1, seed=6); shard(b, at_wall((-17.6, 4), (-18.4, -19), -14, 0, .2), [(0, 7), (4, 10.6), (11, 7.2), (18, 4), (23, .6)], (), **k, coat=coat, foot=-1, seed=7)
    shard(b, at_wall((9.6, 20.4), (-10.4, 21.4), -66, 5 * s, .4), [(0, 9), (4, 17), (9, 19.4), (13, 15), (17, 15.6), (20, 8)], [(9, 7.4, two_(4))], **k, coat=licked(coat, [(9, 10)]), foot=-1, seed=9); shard(b, at_wall((-10, 20), (-10.4, 6), -16, 0, .2), [(0, .6), (6, 2.4), (11, 5), (14, 6)], (), **k, coat=coat, foot=-1, seed=10); shard(b, at_wall((9.4, 6), (9.6, 21), -16, 0, .2), [(0, 6), (5, 4.6), (10, 2.2), (15, .6)], (), **k, coat=coat, foot=-1, seed=11)
    slabs(b, on, [(5 * s, 1, 14, 12, 30 * s, 14, -9, 1.8, 2), (-9 * s, 5, 12, 10, -24, -9, 12, 1.2, 4)], tar, K['brick'] * .6); grille(b, put((12.5 * s, 9.5, 3.6), turned(('z', 35), ('y', 16 * s))), seed=5, gone=(2,)); beams(b, on, [(-13 * s, -28, .7, 3 * s, -27, .7), (13, 14, .8, 20, 2, .8)], aged(K['cope'] * .6), (1.8, 2.))
    sticks(b, on, [(-3, 2, 0, -6, 7, 10), (5, 1, 2, 9, 6, 7), (2, 12, 0, 5, 16, 8), (3 * s, -12, 0, 1 * s, -19, 7)], paint=rgb(44, 36, 30)); all_burnt(b, .24 if first else .06, 5 if first else 10, size=.13); b.soot = [(0, 2, 8, 8)]; grimy(b, 20, .36); bare_of_snow(b, 0); stones(b, lambda x, y: on(x, y) if abs(x) < 15 and -19 < y < 20 else 0., [((-17, 17), (-23, 20))], (K['wall'] * .95, K['brick'] * .9, K['wall'] * .6), 6, (1.6, 3.2), seed=5, small=18, spread=6., scrap=10.); return b
def low_roof(b, hurt, paint, cope):
    """The roof of the low cube, which leans on the broad one: coping on three sides"""
    path, z, top = WING, ROOFS[2], TOPS[2]; o = toolbox.Outline(path, (0, 1), False, 0, (), 1); line = np.array([o.corner(j, -.2) for j in range(4)]); field = box(-8.7, 8.9, 10.1, 29); gone = [(x, y, r * 1.02) for x, y, r, h in hurt if h < top - .8]
    d = np.linspace(0, 1, 60); p = np.concatenate([a + (e - a) * d[:-1, None] for a, e in zip(line, line[1:])] + [line[-1:]]); ok = np.all([np.linalg.norm(p - q[:2], axis=1) > q[2] for q in gone], 0) if gone else np.ones(len(p), bool); corner = np.zeros(len(p), bool); corner[::59] = True; cuts = np.nonzero(np.diff(np.r_[0, ok, 0]))[0].reshape(-1, 2)
    for a, e in cuts:
        if e - a > 2: worn(b, p[[i for i in range(a, e) if corner[i] or i in (a, e - 1)]], (top - .9, top), 1.5, 0, .35, 0, False, (), .2, 9., .7, aged(cope), low=max(z, top - 1.4), seed=4)
    M = put((0, 0, z)); low = [(x, y, r * .95) for x, y, r, h in hurt if h < z]; f = bitten(field, low, 2); b.add([panel(M, f)] + ([rim(M, f, 1.)] if low else []), paint)
