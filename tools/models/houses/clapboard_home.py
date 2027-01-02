# The white house with the slate roof (cmamhome2): boards painted white under a steep blue roof with a chimney of bricks, a gable and a garage with a dormer to the street; behind it a striped awning over the terrace and a garden inside a wall of dark bricks.
from houses.america_parts import *

WHITE_, MOULD, SLATE_, BRICK_ = rgb(216, 210, 198), rgb(206, 216, 226), rgb(80, 83, 95), rgb(100, 86, 70)
Z, R, RG = 38.2, 57.8, 51.1                                              # height of the eaves, the ridge, the ridge of the gable
PLAN = [(-15.6, -39.2), (22.9, -39.2), (22.9, -12.3), (34.4, -12.3), (34.4, 12.3), (-15.6, 12.3)]; SIDE = [(22.9, 12.3), (22.9, 39.2), (-7.1, 39.2), (-7.1, 12.3)]          # the house, and the garage beside it
# As stucco_home.py has them; fold: how far it came down at x -16, 4, 35 and y -40, -12, 13; side: the same for the garage at x -7, 8, 23 and y 12, 26, 39
X_, Y_, XS, YS = (-16.1, 4.1, 35.), (-39.7, -12.3, 12.7), (-7.1, 7.9, 22.9), (12.3, 26., 39.2)
WOUNDS = {
    'whole': {},
    'damaged': dict(walls=[(-15.6, 12.3, 6, 27), (34.4, 12.3, 5, 31)], roof=[(-8, -24, 47, 4.6, 3.6), (14, -28, 47, 4.4, 3.4), (4, 4, 47, 4, 3.2), (28, -6, 44, 3.4, 2.6), (-2, 28, 27, 4, 3), (16, 18, 27, 2.6, 2.4)], bites=[(-15, 12, 39, 7), (34, 12, 39, 5)], fold=(1, 3, 6, .6, 6, 12, 0, .8, 5), side=(2, 4, 1, 3, 10, 5, 1, 2, 1), burnt=[(-8, -24, 45, 11), (10, -4, 42, 13), (-14, 10, 30, 11), (32, 10, 32, 9), (8, 24, 26, 13), (14, -34, 42, 9), (-14, -12, 14, 9), (24, 30, 10, 8)]),
    'ruin': dict(sunk=8., walls=[(-15.6, 12.3, 10, 18), (34.4, 12.3, 10, 20), (-15.6, -39.2, 8, 24), (22.9, -39.2, 7, 26), (4, 12.3, 6, 24)], roof=[(-8, -24, 47, 6, 4.6), (14, -28, 47, 6, 4.4), (4, 4, 47, 6, 4.6), (27, -6, 44, 4.4, 3.4), (-2, 28, 27, 5.5, 4), (16, 20, 27, 4, 3.4), (-4, -33, 46, 4, 3)], bites=[(-15, 12, 39, 10), (34, 12, 39, 9), (-15, -39, 39, 7)], fold=(4, 7, 9, 9, 21, 21, 5, 12, 12), side=(4, 12, 4, 9, 20, 10, 3, 9, 4), burnt=[(-8, -24, 36, 15), (8, -4, 30, 18), (-12, 8, 22, 14), (30, 8, 24, 14), (8, 24, 16, 17), (14, -34, 30, 12), (-14, -14, 10, 12), (24, 30, 6, 10), (24, -30, 12, 11)])}

BOARDS, BRICKS, FINE = clapboard(WHITE_), old_bricks(BRICK_), old_bricks(rgb(92, 72, 58), (2.5, 1.12), 8, rgb(138, 126, 112), .36)
def skin(c): BOARDS(c); c.lay(.14 * (np.abs(c.LN[:, 2]) < .5) * step(Z - 9, Z - 1.5, c.c), rgb(150, 138, 118)); c.lay(band(Z - 1.3, Z + .2, c.c, .1) * (np.abs(c.LN[:, 2]) < .5), MOULD)
def brown_door(c, u, v):
    """Two tall wings of grey-brown wood with three panels each"""
    w, h = 11.6, 18.2; a = np.abs(u - w / 2); c.lay(c.all, rgb(206, 200, 190)); on = step(w / 2 - .5, w / 2 - .6, a) * step(h - .5, h - .6, v); c.lay(on, rgb(112, 100, 80), .7); k = np.minimum(np.minimum(a - .9, w / 2 - 1.5 - a), np.minimum.reduce([np.maximum(np.maximum(lo - v, v - hi), 0) * -9 + np.minimum(v - lo, hi - v) for lo, hi in ((1., 5.4),)])); d = np.full(len(u), -9.)
    for lo, hi in ((1., 5.2), (6.2, 12.), (13., 16.8)): d = np.maximum(d, np.minimum(np.minimum(a - .8, w / 2 - 1.4 - a), np.minimum(v - lo, hi - v)))
    c.col = c.col * (1 - .28 * on * band(-.05, .35, d, .1) + .07 * on * (d > .5))[:, None] * (1 - .5 * np.exp(-(a / .15) ** 2))[:, None]; c.lies -= 1
def pale_garage(c, u, v):
    """Three broad plates painted the palest blue"""
    w, h = 23.4, 16.; c.lay(c.all, rgb(196, 214, 230), .7); a = np.abs((u / w * 3) % 1 - .5) * w / 3; edge = np.minimum(w / 6 - a, np.minimum(v, h - v)); c.col = c.col * (1 - .22 * band(.5, .95, edge, .1) - .30 * step(.3, .12, edge) + .04 * step(.3, .8, v / h))[:, None]; c.lies -= 1
def blue_door(c, u, v): w, h = 17.6, 14.8; a = np.abs((u / w * 4) % 1 - .5) * w / 4; on = step(1.85, 1.72, a) * step(.5, .65, np.minimum(v, h - v)); c.lay(c.all, rgb(206, 208, 206)); c.lay(on, mix(rgb(34, 62, 92), rgb(96, 132, 162), step(0, 1, v / h * .8 + .2 * a))); c.lies -= 1; c.glow = c.glow + V(.85, .68, .22) * (.5 * on)[:, None]
SASH, LARGE, GLAZED, ARCHED = casement(3., 6., 2, 3, bars=(.88, .86, .80)), casement(7., 7.6, 2, 2, bars=(.88, .86, .82)), casement(8.6, 13.4, 3, 5, bars=(.90, .89, .85)), fan_light(4.8, 10.)
def openings(b, lost):
    e = dict(deep=.45, frame=.5); low = 13.2; arch = dict(deep=.5, frame=.5, arch=2.4)
    return (b.windows(PLAN, [(0, (-10, -2, 9.5, 17.2), 3., 30.5, 6., SASH, e), (0, (-10, -2, 9.5, 17.2), 3., low, 6., SASH, e), (1, (-35.4, -29.6), 3., 31., 6., SASH, e), (1, (-35.4, -29.6), 3., 14.2, 6., SASH, e), (1, -19.4, 4.8, 28.4, 10., ARCHED, arch), (1, -19., 11.6, 9.5, 18.2, brown_door, dict(deep=1.2, frame=.5)), (2, 28.7, 3., 30.5, 6., SASH, e), (2, 28.7, 3., low, 6., SASH, e),
        (3, 0., 7., 28.3, 7.6, LARGE, dict(deep=.5, frame=.7)), (3, 0., 8.6, 9.5, 13.4, GLAZED, dict(deep=.5, frame=.6)), (4, (29.5, -2.3, -10.9), 3., 30.5, 6., SASH, e), (4, (29.5, -10.9), 3., low, 6., SASH, e), (5, (8.6, 3.4, -29.4, -34.8), 3., 30.5, 6., SASH, e), (5, (8.6, 3.4, -29.4, -34.8), 3., low, 6., SASH, e), (5, (-5.8, -19.2), 4.8, 28.4, 10., ARCHED, arch), (5, -12.8, 17.6, 8., 14.8, blue_door, dict(deep=.8, frame=.4))], lost),
        b.windows(SIDE, [(0, 25.8, 23.4, 8.8, 16., pale_garage, dict(deep=1., frame=.5)), (1, (14.2, 2.), 4.2, low, 6., casement(4.2, 6., 2, 3, bars=(.88, .86, .80)), e), (2, (32., 20.5), 4.2, low, 6., casement(4.2, 6., 2, 3, bars=(.88, .86, .80)), e)], lost))
def roofs():
    g = lambda x, y, z=Z: (x, y, z); a, e, m = (4.1, -19., R), (4.1, -6.1, R), (10.6, .3, RG)
    main = [[g(-16.1, 12.7), g(-16.1, -39.7), a, e], [g(-16.1, -39.7), g(23.1, -39.7), a], [g(23.1, -39.7), g(23.1, -12.3), m, e, a], [g(35, 12.7), g(-16.1, 12.7), e, m, (35, .3, RG)], [g(23.1, -12.3), g(35, -12.3), (35, .3, RG), m]]
    side = [[(-7.1, 39.2, 19.8), (-7.1, 12.3, 19.8), (7.9, 12.3, 37.3), (7.9, 39.2, 37.3)], [(22.9, 12.3, 19.8), (22.9, 39.2, 19.8), (7.9, 39.2, 37.3), (7.9, 12.3, 37.3)]]
    dormer = [[(15.2, 17.2, 28.4), (22.9, 17.2, 28.4), (22.9, 25.1, 36.4), (8.7, 25.1, 36.4)], [(22.9, 33., 28.4), (15.2, 33., 28.4), (8.7, 25.1, 36.4), (22.9, 25.1, 36.4)]]
    return main, [(a, e), (a, g(-16.1, -39.7)), (a, g(23.1, -39.7)), (e, g(-16.1, 12.7)), (e, m), (m, (35, .3, RG))], side, dormer
def nine(X, Y, d): return folded([(x, y, d[i * 3 + j]) for i, x in enumerate(X) for j, y in enumerate(Y)], [t for i in range(2) for j in range(2) for a in [i * 3 + j] for t in ((a, a + 3, a + 4), (a, a + 4, a + 1))])

def garden(b, hurt=0):
    """The wall of bricks, a corner full of flowers, the terrace, a line for washing, the drive and a hedge before the house"""
    b.yard(); cut = [(-52.6, 4, 10, 6), (-34, -38.8, 7, 7), (-24, 37, 6, 8)][:hurt + 1] if hurt else (); green = blossoms() if not hurt else leaves(rgb(70, 58, 42), (rgb(92, 66, 50),), .2)
    wall = lambda c: (BRICKS(c), c.lay(.8 * step(1.9, 1.7, c.c) * (c.c > 0), rgb(150, 142, 128))); b.walls([(-7.1, 37.), (-52.6, 37.), (-52.6, -38.8), (-15.6, -38.8)], (-2.5, 12.7), .95, (), cut, closed=False, paint=wall, fine=.7)
    b.slab([(-26, -23.1), (-15, -23.1), (-15, -2.5), (-26, -2.5)], .5, 2.5, slabs_(rgb(196, 194, 190)), fine=.7); drive = [(22.6, 12.4), (43.8, 12.4), (43.8, 38.8), (22.6, 38.8)]; b.slab(drive, .5, 2.5, slabs_(rgb(204, 202, 200), (7., 12.6)), fine=.7); b.slab([(22.6, -25.7), (33.6, -25.7), (33.6, -12.3), (22.6, -12.3)], 1.3, 2.5, slabs_(rgb(192, 190, 184), (2.6, 99.)), fine=.7)
    b.stack([(-52., 36.3), (-52., 12.8), (-46, 13.6), (-41.5, 15.5), (-35.6, 20.2), (-31.3, 25.7), (-28.9, 31.), (-28.5, 36.3)], [(-2., 0), (4.6, 0)], wall, w=.3, fine=.6); b.planting((-52., -41.), (13.6, 36.2), (4.4, 8.6), green); b.planting((-42.4, -32.6), (21., 36.2), (4.4, 8.5), green, seed=8); b.planting((-33.6, -29.4), (28., 36.2), (4.4, 7.6), green, seed=9)
    b.box((22.8, 44.), (-36.7, -28.2), (-2., 4.3), wall, w=.3, fine=.6); b.planting((23., 43.8), (-36.5, -28.4), (4.2, 8.1), green, seed=5)
    if not hurt:
        pole = rgb(150, 118, 80); [(b.box((x - .3, x + .3), (-30.6, -29.9), (0, 15), pole, w=.1, fine=.8), b.box((x - .25, x + .25), (-34., -26.6), (14.2, 14.9), pole, w=.1, fine=.8)) for x in (-45., -25.9)]
        for y, n in ((-32, 3), (-28.6, 2)): b.tube([(-45, y, 14.6), (-40, y, 13.4), (-35.5, y, 13.), (-31, y, 13.4), (-25.9, y, 14.6)], [.12] * 5, rgb(214, 210, 200), 3, fine=.5)
        for x, w, h, tone in ((-41.4, 4.6, 6.6, rgb(222, 222, 218)), (-35.4, 5.4, 7.4, rgb(150, 176, 196)), (-30., 3., 4.6, rgb(214, 206, 190))): b.share([panel(wall_at(0, 0, 0, 'S'), box(-w / 2, w / 2, -h, 0)), panel(wall_at(0, 0, 0, 'S'), box(-w / 2, w / 2, -h, 0), back=True)], lambda c, tone=tone: (c.lay(c.all, tone, .95), c.__setattr__('col', c.col * (.9 + .1 * np.sin(c.x * 2.1))[:, None])), [put((x, -32, 13.5))], fine=.9)
def awning(b, hurt):
    """Cloth in blue and white stripes over the terrace, on two posts"""
    cloth_ = awning_stripes(rgb(206, 212, 208), rgb(56, 118, 128)); a, e = (19.4, 15.9) if not hurt else (17.5, 9.)
    net = np.array([[(x, y, z - .5 * math.sin(k * math.pi) - (hurt and 1.6 * math.sin(y * .9 + k * 3))) for y in np.linspace(-23.1, -2.5, 9)] for k in (0, .5, 1) for x, z in [(-15.5 - 8.6 * k, a + (e - a) * k)]]); b.add(sheet_up(net), cloth_, fine=.9); edge = net[-1]; b.add([grid(np.stack([edge, edge - (0, 0, 1.9)]), np.broadcast_to(V(-1., 0, 0), (2, 9, 3)))], cloth_, fine=.9)
    for y in (-22.6, -3.): hurt and y > -9 or b.box((-24.2, -23.5), (y - .35, y + .35), (-1, 15.6 if not hurt else 8.), rgb(222, 222, 214), w=.1, fine=.8)

def make(house, state):
    if state == 'rubble': return fallen()
    w = WOUNDS[state]; hurt, ruin = state != 'whole', state == 'ruin'; lost = {'damaged': .45, 'ruin': .85}.get(state, 0.); tile = tiles_(SLATE_, 1.7, 2., 21, .10, True, SLATE_ * 1.2, .5, {'damaged': .14, 'ruin': .28}.get(state, 0.)); cuts = w.get('bites', ())
    b = Home('cmamhome2', state, skin, soot=w.get('burnt', ()), points=1024, sunk=w.get('sunk', 0.)); base = b.sunk - 2.5; body, garage = openings(b, lost); bites = w.get('walls', ()); inner = dict(low=99) if not hurt else dict(inside=gloom)
    def front(c): skin(c); k = (c.LN[:, 0] > .8) * (c.c < 19.4) * (c.L[:, 0] > 30) * (np.abs(c.L[:, 1]) < 11.9); over(c, FINE, k * (1 - step(5.9, 5.7, np.abs(c.L[:, 1])) * step(2.4, 2.6, c.c))); c.lay(k * step(5.9, 5.7, np.abs(c.L[:, 1])) * step(2.4, 2.6, c.c), rgb(222, 220, 212)); c.lay((c.LN[:, 0] > .8) * band(19.4, 20.4, c.c, .1) * (c.L[:, 0] > 22), MOULD * .96)
    b.walls(PLAN, (base, Z), 1., body, bites, paint=front, trim=rgb(224, 222, 214), fine=.85, **inner); b.walls(SIDE, (base, 19.8), 1., garage, closed=False, paint=front, trim=rgb(210, 220, 230), fine=.85, low=99)
    beside = lambda c: FINE(c, c.a, c.b + 11); b.sunk < 3 and b.share([panel(np.eye(4), box(-3.05, 3.05, -8.45, 8.55)), rim(np.eye(4), box(-3.05, 3.05, -8.45, 8.55), .3)], beside, [wall_at(34.68, y, 10.85, 'E') for y in (-9.05, 9.05)], fine=2.)          # dark bricks on both sides of the glass door
    if b.sunk < 3: b.share([panel(np.eye(4), box(-4.1, 4.1, -3.3, 3.3)), rim(np.eye(4), box(-4.1, 4.1, -3.3, 3.3), .9)], railing_white(8.2), [wall_at(23.9, -19.4, 26.6, 'E'), wall_at(-16.5, -5.8, 26.4, 'W'), wall_at(-16.5, -19.2, 26.4, 'W')], fine=1.2)
    since = b.now(); main, lines, side, dormer = roofs(); b.fields(main, tile, w.get('roof', ()), cuts); [b.ridge(a, e, tile.ridge, .6, cuts) for a, e in lines]
    mould = lambda path: [b.bar((*a, Z - .55), (*e, Z - .55), [(-.35, -.55), (.35, -.55), (.35, .5), (-.35, .5)], MOULD, w=.1, fine=.5) for a, e in zip(path, path[1:])]; hurt or mould([(-16.1, 12.7), (-16.1, -39.7), (23.2, -39.7), (23.2, -12.6), (35., -12.6), (35., 12.7), (-16.1, 12.7)])
    b.add([face(np.array([(34.4, -12.3, Z), (34.4, 12.3, Z), (34.4, .3, RG - .2)], float), V(1., 0, 0))], skin, fine=.85); oval = lambda c, u, v: (c.lay(c.all, rgb(84, 92, 104)), c.lay(np.maximum(step(.9, 1., np.hypot((u - 2.3) / 2.1, (v - 1.5) / 1.3)), np.maximum(step(.25, .12, np.abs(u - 2.3)), step(.25, .12, np.abs(v - 1.5)))), rgb(224, 222, 214)), np.subtract(c.lies, 1, out=c.lies)); b.framed_pane([wall_at(34.4, .2, 44.4, 'E')], 4.6, 3., oval)
    for y in (-12.6, 12.6): b.bar((34.8, y, Z), (34.8, .3, RG + .1), [(-.3, -.9), (.3, -.9), (.3, .2), (-.3, .2)], MOULD, w=.1, fine=.6)
    b.stack_of((2.9, 6.9), (-30., -26.), (44, 58.6), BRICKS, lip=.4)
    hurt and b.sink(since, nine(X_, Y_, w['fold']), Z - 1, 54.)
    after = b.now(); b.fields(side, tile, w.get('roof', ()), cuts); b.ridge((7.9, 12.3, 37.3), (7.9, 39.3, 37.3), tile.ridge, .6)
    b.add([face(np.array([(22.9, 39.2, 19.8), (-7.1, 39.2, 19.8), (7.9, 39.2, 37.2)], float), V(0, 1., 0))], skin, fine=.85); b.framed_pane([wall_at(7.9, 39.2, 27.8, 'N')], 4.6, 3., oval); [b.bar((x, 39.2, 19.9), (7.9, 39.2, 37.4), [(-.3, -.9), (.3, -.9), (.3, .2), (-.3, .2)], MOULD, w=.1, fine=.6) for x in (-7.3, 23.1)]
    if not ruin:
        house_ = [(22.6, 17.6), (22.6, 32.6)]; b.add([face(np.array([(22.6, 17.6, 20), (22.6, 32.6, 20), (22.6, 32.6, 28.6), (22.6, 25.1, 36.2), (22.6, 17.6, 28.6)], float), V(1., 0, 0))] + [face(np.array(q, float), V(0, n, 0)) for q, n in (([(22.6, 32.6, 20), (15.4, 32.6, 28.5), (22.6, 32.6, 28.5)], 1.), ([(22.6, 17.6, 20), (22.6, 17.6, 28.5), (15.4, 17.6, 28.5)], -1.))], skin, fine=.85)
        b.fields(dormer, tile, (), ()); b.ridge((22.9, 25.1, 36.4), (8.7, 25.1, 36.4), tile.ridge, .5); q = ARCHED if not hurt else burnt_out(4.8, 10.); arch = o_loop(hole(0, 0, 4.8, 5., 10., None, arch=2.4), 1.) - (0, 5.); M = put((0, 0, .25)); b.share([panel(M, arch), rim(M, arch, .3)], lambda c: q(c, c.a + 2.4, c.b + 5), [wall_at(22.6, 25.1, 28.2, 'E')], fine=1.2); b.share([panel(np.eye(4), box(-3.7, 3.7, -3.1, 3.1)), rim(np.eye(4), box(-3.7, 3.7, -3.1, 3.1), .9)], railing_white(7.4, 6.2), [wall_at(23.6, 25.1, 26.3, 'E')], fine=1.2)
    if hurt:
        b.sink(after, nine(XS, YS, w['side']), 19.8, 34.); b.rooms(PLAN, base + 3, 19.5); b.rooms([(-7.1, 12), (22.9, 12), (22.9, 39.2), (-7.1, 39.2)], base + 3); tiles = tiles_(SLATE_ * .85, 1.7, 2., 5, .10, True, hit=.8); wall = lambda c: c.lay(c.all, WHITE_ * .74)
        b.yard(); b.litter((-17, 15, 0), (7, 6), 8, wall, tiles, 2.2, seed=2, beams=5); b.litter((37, 11, 0), (5, 7), 10, wall, tiles, 1.8, seed=5, beams=4)
        if ruin: b.litter((26, -40, 0), (9, 5), 9, wall, tiles, 2., seed=8, beams=5); b.litter((10, 42, 0), (11, 5), 9, wall, tiles, 2.2, seed=9, beams=5); b.spoil((8, 25, 2), (11, 10), 10, WHITE_ * .8, seed=5); b.litter((-19, -40, 0), (6, 6), 7, wall, tiles, 1.8, seed=12, beams=4)
    garden(b, hurt + ruin); b.home(); ruin or awning(b, hurt); d, s = w.get('fold', (0,) * 9), w.get('side', (0,) * 9)
    b.casts([(-15.2, -38.8), (22.5, -38.8), (22.5, -11.9), (34, -11.9), (34, 11.9), (-15.2, 11.9)], (b.sunk - 1, Z - .8)); b.casts(box(-6.7, 22.5, 12, 38.8), (b.sunk - 1, 19.4)); lo = Z - 1.2
    b.casts_body([[(-15.4, -39., lo), (22.5, -39., lo), (22.5, 12., lo), (-15.4, 12., lo)], [(3.9, -19, R - 1 - d[3]), (4.3, -19, R - 1 - d[4]), (4.3, -6.1, R - 1 - d[5]), (3.9, -6.1, R - 1 - d[5])]]); b.casts_body([[(x, -11.8, Z - 1.2), (x, .3, RG - 1. - f), (x, 12.1, Z - 1.2)] for x, f in ((10, d[4]), (34, d[7]))]); b.casts_body([[(-6.6, y, 19.2), (7.9, y, 36.4 - f), (22.4, y, 19.2)] for y, f in ((12.5, s[1]), (26, s[4]), (38.8, s[7]))][::-1]); ruin or b.casts(box(3.2, 6.6, -29.7, -26.3), (46, 58. - d[3]))
    b.yard(); [b.casts(box(*q), (-1, 12.)) for q in ((-52.4, -51.8, -38.4, 36.6), (-52.4, -7.5, 36.2, 36.8), (-52.4, -16, -38.6, -38.))]; return b.settled()

def fallen():
    """A field of broken slate and white boards between the stumps of the walls; the gable to the street has come down nearly whole, and the chimney lies in pieces"""
    burnt = [(-4, -24, 8, 15), (18, -4, 7, 15), (8, 26, 6, 15), (-12, 6, 5, 11), (16, -34, 5, 11), (34, 6, 4, 9)]; b = Home('cmamhome2', 'rubble', skin, soot=burnt, points=1024); tile = tiles_(SLATE_, 1.7, 2., 21, .10, True, SLATE_ * 1.2, 1., .28); wall = lambda c: c.lay(c.all, WHITE_ * .78); e = dict(deep=.5, frame=.5); DOWN = 9.; b.on('body', lean=put((0, 0, -DOWN)))
    b.walls(PLAN, (DOWN - 2.5, 18.6), 1., b.windows(PLAN, [(0, (-10, -2, 9.5, 17.2), 3., 13.2, 6., SASH, e), (5, (8.6, 3.4, -29.4, -34.8), 3., 13.2, 6., SASH, e)], 1.), [(-15.6, 12.3, 12, 11), (34.4, 12.3, 12, 11), (22.9, -39.2, 10, 11), (-15.6, -18, 8, 12), (22.9, -14, 9, 10.5), (4, 12.3, 9, 12)], inside=gloom, trim=rgb(180, 176, 166), fine=.8); b.walls(SIDE, (DOWN - 2.5, 17.), 1.5, (), [(22.9, 26, 12, 9.5), (-7.1, 39.2, 11, 11), (22.9, 39.2, 8, 12)], closed=False, inside=gloom, fine=.7)
    b.yard(); b.rooms(PLAN, .5); b.rooms([(-7.1, 12), (22.9, 12), (22.9, 39.2), (-7.1, 39.2)], .5)
    b.slab_of_roof((-6, -27, 7.5), (19, 14), tile, ('x', 12), ('y', -14), ('z', 82), seed=4); b.slab_of_roof((12, -24, 7), (16, 13), tile, ('x', -10), ('y', 16), ('z', 66), seed=6); b.slab_of_roof((2, -2, 7.5), (17, 14), tile, ('x', 12), ('y', 10), ('z', 8), seed=8); b.slab_of_roof((2, 27, 6.5), (16, 13), tile, ('x', -12), ('y', -10), ('z', 95), seed=9); b.slab_of_roof((17, 26, 6.), (14, 11), tile, ('x', 14), ('y', 12), ('z', 80), seed=11)
    G = put((27, 0, 7.6), turned(('y', 64), ('z', -6))) @ put((-34.4, 0, -44)); b.add([face(np.array([(34.4, -12.3, Z), (34.4, 12.3, Z), (34.4, .3, RG)], float), V(1., 0, 0))], skin, G, fine=.85); b.framed_pane([G @ wall_at(34.4, .2, 44.4, 'E')], 4.6, 3., burnt_out(4.6, 3., 2, 2))
    b.box((-5.5, 5.5), (-2, 2), (-2, 2), lambda c: BRICKS(c, c.a, c.b + c.c), w=.2, at=[put((12, -37, 4.), turned(('y', 16), ('z', 28)))], fine=.9)
    b.spoil((2, -14, 0), (17, 23), 7.5, WHITE_ * .8, seed=5); b.spoil((8, 25, 0), (14, 12), 6.5, WHITE_ * .8, seed=6); b.spoil((28, 2, 0), (9, 12), 5.5, WHITE_ * .8, seed=7)
    for i, (at, r) in enumerate((((24, -42, 0), (10, 5)), ((38, 12, 0), (6, 9)), ((-18, 14, 0), (7, 7)), ((8, 43, 0), (12, 6)), ((-19, -24, 0), (6, 9)))): b.litter(at, r, 11, wall, tile, 2., seed=20 + i, beams=5)
    garden(b, 2); b.casts([(-15, -38.6), (22.3, -38.6), (22.3, -11.7), (33.8, -11.7), (33.8, 11.7), (-15, 11.7)], (-1, 8)); b.casts(box(-6.5, 22.3, 12, 38.6), (-1, 7)); b.yard(); [b.casts(box(*q), (-1, 11.8)) for q in ((-52.4, -51.8, -38.4, -7), (-52.4, -7.5, 36.2, 36.8))]; return b.settled()
