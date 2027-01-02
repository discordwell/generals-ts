# The great house of sandstone (MogadishuHouse13, cbthouse13): a broad ground floor with a dull patterned band below its edge and a terrace on it, a second house on that terrace, a room with a door on top of all, two beds of green plants. Dark brown roofs of beaten earth, windows in pairs.
from houses import arab_rubble
from houses.arab_rubble import *

BASE, UPPER, ROOM = box(-30.4, 30.2, -37.3, 37.4), box(-27.5, 14.9, -32.4, 19.4), box(-6, 7.6, -29.3, -16.4)
ROOFS, TOPS = (25.1, 38.5), (28.4, 40.2, 48.1)
STONY, BRICK_, EARTHY, COPED = rgb(141, 122, 83), rgb(122, 99, 64), rgb(66, 52, 38), rgb(196, 178, 130)
BANDS = rgb(92, 82, 82), rgb(150, 134, 120)
STATES = {
    'whole': dict(),
    'damaged': dict(base=[(30.2, -24, 7, 21), (-30.4, 37.4, 9, 16), (-14, -37.3, 5, 23)], upper=[(14.9, 19.4, 9, 30), (14.9, -32.4, 7, 33)], holes=[ragged(-10, 4, (7, 6), 4, 12)], low=[ragged(22.6, -2, (4, 5.6), 7, 10)], scars=[(8, -37.3, 21, 5), (30.2, 2, 19, 5), (-30.4, 8, 20, 4.6), (-6, 37.4, 19, 5)],
                    soot=[(-10, 4, 39, 15), (12, 16, 38, 13), (22, -2, 26, 12), (29, -25, 26, 12), (12, -30, 38, 10), (-27, 34, 25, 13), (-14, -38, 25, 10), (8, -38, 24, 11), (31, 3, 22, 11), (-31, 8, 23, 10), (-6, 38, 22, 11), (15, -8, 38, 9), (2, 30, 26, 9)], strewn=[(32.4, -25, (5, 7), 2.4, 13), (-33, 40, (8, 7), 2.6, 12), (22, 24, (6, 6), 1.8, 9)]),
    'ruin': dict(base=[(30.2, -37.3, 13, 12), (-30.4, 37.4, 11, 14), (30.2, 26, 7, 19)], upper=[(14.9, 19.4, 12, 28), (-27.5, -32.4, 8, 32)], holes=[ragged(-10, 1, (9, 7), 4, 14)], low=[ragged(22.4, -6, (4.6, 7), 7, 12), ragged(-4, 29, (7, 4.6), 5, 12)], scars=[(-30.4, -4, 18, 5.4), (6, 37.4, 17, 5), (30.2, 6, 16, 5), (-10, -37.3, 19, 5)],
                 soot=[(-9, 2, 39, 20), (11, 16, 37, 15), (22, -6, 26, 14), (26, -34, 23, 17), (-27, 34, 23, 16), (-25, -30, 38, 12), (-10, -38, 22, 12), (-31, -4, 22, 12), (29, 26, 24, 13), (6, 38, 21, 12), (31, 6, 20, 12), (-4, 29, 26, 11)], strewn=[(33, -40, (11, 10), 4.4, 21), (-33, 40, (10, 9), 3.4, 17), (33, 27, (6, 7), 2.4, 11), (-10, -40, (7, 3), 1.6, 8)]),
}
GONE = {'whole': (), 'damaged': (), 'ruin': ('PLANE01',), 'rubble': ('PLANE04',)}
def stones(top, seed=6): return coursed(STONY, 2.3, 4.6, seed, .15, .3, .35, top, light=rgb(206, 186, 138))
@functools.cache
def double(wide, high, light=True):
    """One half of a window in two: a pale frame, glass, a dark fan over it"""
    def fill(c, u, v): glass(c, u, v, wide, high, (1, 1), light, GLOW_); bar = np.maximum.reduce([step(.55, .4, np.minimum(u, wide - u)), step(.5, .35, v), band(high * .58, high * .58 + .5, v, .08)]); c.lay(bar, rgb(142, 128, 84)); c.glow = c.glow * (1 - bar)[:, None]; c.lay(.55 * step(high * .6, high * .9, v), DARK); c.lies -= 1
    return fill
def two(b, s, a, low, wide=3.2, high=8.6, apart=4.2, light=True): return [opening(s, a + k * apart / 2, wide, low, low + high, wide * .5, .9, double(wide, high, light) if not b.hurt else smashed(wide, high, light, 'grey', 2 + k, arch=1), .0) for k in (-1, 1)]
def painted_band(low, high, one=BANDS[0], other=BANDS[1], pitch=5.):
    """Dull zigzags between two lines"""
    def paint(c): m, h = (low + high) / 2, (high - low) / 2; e = c.z - m; z = (np.abs((c.t / pitch) % 1 - .5) * 4 - 1) * h * .5; d = np.abs(e - z); c.lay(c.all, one, .9); c.lay(.8 * step(.62, .42, d), other); c.lay(.6 * step(.3, .18, np.abs(np.abs(e) - h + .5)), other); blotch(c, 1.08, .86, .12, 5); c.col = c.col * (1 + .15 * (np.abs(c.N[:, 2]) < .6))[:, None]
    return paint
def bed(b, at, size=(5.4, 6.8), colour=rgb(66, 84, 40)):
    """A raised bed of plants in a frame of pale stone"""
    x, y, z = at; w, l = size; b.walls(box(x - w / 2, x + w / 2, y - l / 2, y + l / 2), (z - .3, z + 2.3), .55, paint=aged(COPED * .9), w=.15, low=z + 1.2); g = np.random.default_rng(int(x) % 7 + 3); net = np.array([[(x + (i / 6 - .5) * (w - .9), y + (j / 7 - .5) * (l - .9), z + 2 + (g.uniform(.2, 1.) if 0 < i < 6 and 0 < j < 7 else 0)) for j in range(8)] for i in range(7)])
    def leaves(c): c.lay(c.all, colour, .95); n = cloud(c.P, 1.1, 5, 2); c.col = c.col * (.7 + .6 * n)[:, None]; c.lay(.5 * step(.62, .7, cloud(c.P, .7, 9, 2)), rgb(122, 128, 62)); c.lies -= .4
    b.add(soft(net), leaves, fine=1.)
def make(house, state='whole'):
    b = Home(house, stones(27), state, GONE[state], 768)
    if state == 'rubble': return fallen(b)
    H = STATES[state]; b.soot = [(x, y, z, r * (.9 if state != 'damaged' else .86)) for x, y, z, r in H.get('soot', [])]; heaps(b, H.get('strewn', []), STONY * .8); hurt, up, sc = H.get('base', []), H.get('upper', []), H.get('scars', []); bare, on = not b.hurt, state in ('whole', 'damaged'); coat = lambda top, q: torn(stones(top - 1), q, top, BRICK_, sc) if b.hurt else stones(top - 1)
    inner = lambda roof: within(plastered(STONY * .62, bare=.4, brick=BRICK_), roof); tar = tarred(EARTHY, 6, (14, 2), EARTHY * 1.5, 0.); X, Y, X_, Y_ = lambda x: x + 30.4, lambda y: y + 37.3, lambda x: 30.2 - x, lambda y: 37.4 - y
    gates = [(1, Y(-18.6), 7.4, 15.4, leaf(7.4, 15.3, 'brown', 2), 10.6, 18.2), (3, Y_(-22.6), 10.6, 16.8, leaf(10.6, 16.7, 'brown', 2), 14, 19.6)]
    holes = [*two(b, 0, X(-20), 5, light=on), *two(b, 0, X(1), 5, light=False), *two(b, 0, X(19.6), 5, light=on), *two(b, 1, Y(-32), 5, light=on), *two(b, 1, Y(-4.4), 5, light=on), *two(b, 1, Y(11.6), 5, light=False), *two(b, 1, Y(29), 5, light=on),
             *two(b, 2, X_(19.6), 5, light=on), *two(b, 2, X_(-1.6), 5, light=on), *two(b, 2, X_(-20), 5, light=False), *two(b, 3, Y_(31), 5, light=False), *two(b, 3, Y_(14), 5, light=on), *two(b, 3, Y_(-5.6), 5, light=on)]
    top = TOPS[0]; z = (-2, top - .8); doors = [opening(s, a, w, .1, h, -w * .5, 1.5, f, 0.) for s, a, w, h, f, W, T in gates]; holes, doors = left(BASE, z, holes, hurt), spared(b, BASE, z, doors, hurt); deep = ROOFS[0] if bare else 14
    b.walls(BASE, z, 1.8, holes + doors, hurt, low=min(deep, top - .3), w=.6, paint=coat(top, hurt), inside=inner(ROOFS[0]), sharp=1.5); sills(b, BASE, z, [opening(q.side, q.at + 2.1, 7.4, q.low, q.high) for q in holes if any(k.side == q.side and abs(k.at - q.at - 4.2) < .1 for k in holes)], 0, COPED * .9, .35, .7, .7)          # one bar below each two
    for s, a, w, h, f, W, T in gates: left(BASE, z, [opening(s, a, W, 0, T)], hurt) and surround(b, [spot(BASE, z, s, a, 0)], W, T, [Opening(0, 0., w, .1, h, -w * .5, None, 0., None)], rgb(112, 88, 74), rgb(150, 126, 98), STONY * 1.04, .5, 1.)
    storey(b, shrink(BASE, -.35), (23.6, 27.4), .8, hurt, TOPS[0], paint=painted_band(23.6, 27.4), w=.15)
    path = flatly(BASE); M = put((0, 0, ROOFS[0])); inside = shrink(UPPER, 1.5); edge = aged(COPED); line = shrink(BASE, -.25); gone = [(x, y, r * 1.02) for x, y, r, h in hurt if h < TOPS[0] - .8]; runs_ = toolbox.runs(line, gone) if gone else None
    for q in [line] if runs_ is None else runs_: worn(b, q, (TOPS[0] - .9, TOPS[0]), 2.2, 0, .35, 0, runs_ is None, (), .25, 9., .7, edge, low=TOPS[0] - 1.4, seed=5)
    low = [(x, y, r * .95) for x, y, r, h in hurt if h < ROOFS[0]]; field = bitten(shrink(BASE, 1.7), low, 2); hollow = H.get('low', []); b.add([panel(M, field, [inside, *hollow])] + [rim(M, h, 1., False) for h in hollow] + ([rim(M, field, 1.)] if low else []), tar)
    # The house on the terrace
    z = (ROOFS[0] - .6, TOPS[1] - .7); u, v, u_, v_ = lambda x: x + 27.5, lambda y: y + 32.4, lambda x: 14.9 - x, lambda y: 19.4 - y; few = dict(wide=2.6, high=6.6, apart=3.5); single = lambda s, a, k=True: opening(s, a, 2.3, 32, 37, 1.15, .8, double(2.3, 5, on and k) if bare else dark(2.3, 5, on and k), 0.)
    holes = [*two(b, 0, u(-20.3), 29.8, light=on, **few), *two(b, 0, u(-7.3), 29.8, light=False, **few), *two(b, 0, u(7), 29.8, light=on, **few), *two(b, 3, v_(10), 29.8, light=on, **few), *two(b, 3, v_(-8), 29.8, light=on, **few), *two(b, 3, v_(-23.5), 29.8, light=False, **few), *(single(1, v(y), k) for y, k in ((-2.3, True), (6, False), (14.4, True))), *(single(2, u_(x), k) for x, k in ((10, True), (3, False), (-4.4, True)))]
    arches = [opening(s, a, 6, ROOFS[0] + .1, 36.6, -3.2, 1.6, dark(6, 11.4, on), 0.) for s, a in ((1, v(-13.4)), (2, u_(-13.8)))]; holes, arches = left(UPPER, z, holes, up), spared(b, UPPER, z, arches, up); deep2 = ROOFS[1] if bare else ROOFS[0] + 1
    b.walls(UPPER, z, 1.5, holes + arches, up, low=deep2, w=.5, paint=coat(TOPS[1], up), inside=inner(ROOFS[1]), sharp=1.5); arches and surround(b, [spot(UPPER, z, q.side, q.at, ROOFS[0]) for q in arches], 8.4, 13.2, [Opening(0, 0., 6, .1, 11.5, -3.2, None, 0., None)], rgb(92, 76, 74), rgb(126, 106, 96), out=.4, edge=1.)
    roof_of(b, UPPER, ROOFS[1], TOPS[1], 1.5, up, H.get('holes', []), tar, COPED)
    # The room on top
    room = H.get('room', []); z = (ROOFS[1] - .4, TOPS[2] - .5); skin = coat(TOPS[2], room); openings = [opening(0, x + 6, 1.7, 41.8, 44.4, .8, .6, dark(1.7, 2.6, on), 0.) for x in (-3.6, .8, 5.2)] + [opening(2, 6.8, 5.8, ROOFS[1] + .1, 46.6, -2.9, .8, leaf(5.8, 8, 'brown', 2), 0.)]
    b.walls(ROOM, z, 1.1, left(ROOM, z, openings, room), room, low=TOPS[2] - 1 if not room else ROOFS[1], w=.4, paint=skin, inside=inner(TOPS[2]), sharp=1.4); roof_of(b, ROOM, TOPS[2] - .7, TOPS[2], 1., room, [], tarred(EARTHY * 1.3, 8, (9, 1), None, 0.), COPED * .94)
    if bare or state == 'damaged': b.walls(box(8.1, 12.5, 13.7, 17.1), (ROOFS[1] - .2, TOPS[1] + 2.3), .7, paint=stones(44, 9), inside=DARK * .6, w=.2, low=TOPS[1] + .6) if not any(np.hypot(10 - x, 15.4 - y) < r + 1 for x, y, r, h in up) else None; b.floor(box(8.7, 11.9, 14.3, 16.5), TOPS[1] + .8, DARK * .5, fine=.3) if bare else None
    for x in (-23.9, -16.2): bed(b, (x, 29.1, ROOFS[0]))
    if bare:
        barrel(b, (-23, 15, ROOFS[1]), 2.2, 3.5, ZINC * .8); washing(b, (-22, -12, ROOFS[1]), (-20, 8, ROOFS[1]), 4.4, [(3, 4, 3.2), (9, 3, 2.8), (13.6, 4.4, 3.4)], seed=12); bench(b, (23.2, 27.6, ROOFS[0]), (7, 3.6, 2.6), 90); mat(b, (22.8, -20, ROOFS[0]), (4.6, 7.4), 3, rgb(88, 84, 100)); drums(b, [(26.2, -33, ROOFS[0])], rgb(120, 82, 54), 1.5, 3.2, True)
    if b.hurt: b.floor(bitten(shrink(BASE, 1.6), reach(hurt, deep, TOPS[0], .9), 5), deep, gloom, fine=.35); b.floor(bitten(shrink(UPPER, 1.3), [(x, y, r * .7) for x, y, r, h in up if h < 30], 5), ROOFS[0] + .6, gloom, fine=.4)
    b.casts(shrink(BASE, 1), (0, 24)); b.casts(shrink(UPPER, 1), (20, 38)); b.casts(shrink(ROOM, .7), (34, 47)); b.hurt and grimy(b, lambda P: np.where(P[:, 2] > TOPS[1], TOPS[2], np.where(P[:, 2] > TOPS[0], TOPS[1], TOPS[0])), (.06 if state == 'damaged' else .14) if on else .55, .86 if on else 1.)
    if state == 'ruin':          # the upper house has sunk into the lower one
        rows = ((-3, -3.5, -5, -5.5, -5, -6.5), (-3, -6, -8, -8, -5.5, -5), (-3.5, -8, -11, -9, -5.5, -4), (-4, -7, -9, -7.5, -5, -3.5), (-5, -5.5, -6, -5, -4, -3.5), (-6.5, -5, -4, -3.5, -3, -3))
        yields(b, (-30.4, -18, -6, 7.6, 15, 30.2), (-37.3, -30, -15, 4, 19.6, 37.4), rows, (0, 12, 25.1, 38.5, 48.1), 25.1, lambda x, y, h: (1.4 * min(h, 1), -2.2 * hump(h) * (y < -33) * (abs(x) < 20)), lambda x, y, z: ((z - 25) * .12, -(z - 25) * .09, -(z - 25) * .18), at=((-30.4, -18, -4, 12, 30.2), (-37.3, -28, -12, 6, 37.4)))
    return b
def fallen(b):
    """A pile, smaller than the house: a piece of the ground floor with its brown roof and a row of windows, across it the whole upper house, sunk to one side, before them the room that stood on top, and long pieces of the banded edge"""
    tar = tarred(EARTHY * 1.25, 6, (14, 2), EARTHY * 1.9, 0.); wall = lambda top: stones(top); F = [((-26, 23), (-19, 17))]; on = mound(b, F, [(-10, -8, 18, 14, 5), (8, 4, 17, 16, 6)], spoil(STONY * .9, BRICK_, 4), level=1.2, over=4., gap=4.2, seed=5); edge = lambda c: (aged(COPED * .8)(c), c.lay(.9 * step(.5, .8, np.abs(c.LN[:, 1])), BANDS[0]))
    pairs = lambda s, *at, low=-9.4: [opening(s, a + q, 3, low, low + 6.6, 1.5, .8, dark(3, 6.6), .0) for a in at for q in (-2, 2)]; small = lambda s, *at: [opening(s, a, 2.4, -7.4, -2.6, 1.2, .7, dark(2.4, 4.8), .0) for a in at]
    tumbled(b, put((-14, -10.5, 10.4), turned(('z', -4), ('y', 15), ('x', 4))), (40, 26), 15, wall(14), tar, COPED * .8, pairs(0, 8, 20, 32) + pairs(3, 13), edge=2.2, thick=1.6); n = len(b.pieces); bed(b, (0, 0, 0)); moved(b, n, put((-22, -12, 12.6), turned(('z', 20), ('y', 15))))
    tumbled(b, put((6, 2.6, 13.6), turned(('z', 27), ('y', 25), ('x', -3))), (23, 35), 11, wall(20), sooted(tar, (9, 5), 9, 6), COPED * .8, pairs(1, 8, 27, low=-9) + pairs(0, 11.5, low=-9), edge=1.7, thick=1.4)
    tumbled(b, put((17.4, -16.4, 5.4), turned(('z', 21), ('x', 7), ('y', 5))), (21, 12), 9, wall(9), tarred(STONY * 1.05, 8, (9, 1), None, 0.), COPED * .85, small(0, 5.4, 10.5, 15.6), edge=.8, thick=1.)
    beams(b, on, [(-22, 20.6, .8, 24, 15.4, 2.2, 3.2, 4.2), (-34, 2, .8, -14, 17, 1.2, 3., 3.6), (-2, -31, .9, 5, -24, 1.4, 3., 3.), (-4, 12, 2, -6, 26, .6, 3., 2.6)], edge, seed=4); b.box((-3.4, 3.4), (-7.6, 7.6), (0, .6), lambda c: leaf(6.8, 15.2, 'brown', 2)(c, c.a + 3.4, c.b + 7.6), at=[put((-31, 8, 2.2), turned(('y', -14), ('z', 24)))], w=.1)
    sticks(b, on, [(-8, 14, 0, -12, 18, 10), (20, 14, -1, 26, 18, 9), (4, -22, 0, 8, -27, 6)], .55); all_burnt(b, .22, 4, size=.07); b.soot = [(-10, -4, 11, 10), (9, 6, 13, 9), (-6, 16, 4, 12)]; grimy(b, 18, .36); arab_rubble.stones(b, on, F, (STONY, BRICK_, STONY * .7), 22, (1.8, 4.2), seed=4, small=14, spread=9., scrap=14.); return b
