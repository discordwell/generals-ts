# The home with the red barrel tiles (cmamhome1): a large house of sandy plaster on a foot of rough stone, a tall wing with a steep gable, two garages and a brown door to the street, and behind it a yard with a white pergola, a terrace and a bed of flowers inside a wall.
from houses.america_parts import *

PLASTER_, TRIM, STONE_, BLOCK = rgb(206, 190, 166), rgb(232, 208, 166), rgb(166, 156, 136), rgb(156, 153, 145)
Z, TOP, A = 44.5, 61.1, V(15.1, 2.3, 63.9)                               # height of the eaves, of the wing's ridge, the tip of the large roof
PLAN = [(-21.5, -29), (38.9, -29), (38.9, 10.4), (26.9, 10.4), (26.9, 25.8), (.5, 25.8), (.5, -5.4), (-21.5, -5.4)]
GARAGE, PORCH = [(38.9, -29), (50.9, -29), (50.9, 10.4), (38.9, 10.4)], [(39., 10.4), (39., 25.8), (26.9, 25.8)]
# The game lays a strip of colour under the roof of a hit house with soldiers in it: a roof that comes down further than that strip lies shows it as a white field. So the folds of `damaged` follow where the original came down.
# What a hit house has suffered. walls: (x, y, radius, to what height); roof: holes (x, y, z, along, up); bites: the same at edges; fold: (x, y, how far down) at nine places and so the roof's folds; burnt: (x, y, z, radius)
X_, Y_ = (-21.5, 15., 38.9), (-29., 2., 25.8)
WOUNDS = {
    'whole': {},
    'damaged': dict(walls=[(.5, 25.8, 7, 31), (38.9, -29, 5, 36)], roof=[(-9, -23, 53, 4.6, 3.6), (7, -16, 52.5, 4, 3.4), (23, 14, 52, 4.4, 3.4), (-11, -10, 54, 3.4, 2.6), (30, 2, 52, 3, 3), (46, -11, 30, 3, 2.6), (45, 4, 30.5, 3.4, 2.6)], bites=[(1, 25, 45, 8), (38, -28, 45, 5)], fold=(0, 4.5, 4, 4, 9.5, 4.5, 4, 5.5, 3), burnt=[(-9, -24, 50, 11), (20, 14, 50, 13), (2, 24, 36, 12), (37, -27, 38, 9), (44, 4, 28, 8), (12, -29, 30, 10), (-20, -14, 36, 10), (-4, 0, 6, 9)])}

def skin(base=PLASTER_):
    """Plaster, darker below the eaves and where it meets its foot of stone"""
    P, S = stucco(base, seed=5), fieldstone(STONE_, 2.9, 4, rgb(106, 98, 84))
    def paint(c):
        P(c); streaks(c, Z - .8, .30, rgb(150, 124, 92), 8, 6); c.lay(.30 * step(15, 8.6, c.c), rgb(168, 142, 108)); over(c, S, step(8.7, 8.5, c.c)); c.col = c.col * (1 - .3 * band(8.4, 9.1, c.c, .12))[:, None]; c.lay(band(Z - 1.1, Z + .2, c.c, .1) * (np.abs(c.LN[:, 2]) < .5), rgb(150, 142, 130))
        if reveal(c): c.lay(c.all, TRIM * .8)
    return paint
SKIN = skin()
def front_door(c, u, v):
    """Brown wings with leaded panes, in a white wall; steps lead up to it"""
    w, h = 10.8, 23.; v = v - 3.; c.lay(c.all, PLASTER_ * .86); on = step(.5, .6, u) * step(w - .5, w - .6, u) * step(-.1, 0, v) * step(16.8, 16.6, v); c.lay(on, rgb(138, 76, 36), .6); a = np.abs(u - w / 2); c.col = c.col * (1 - .55 * on * np.exp(-(a / .16) ** 2))[:, None]; lights = on * band(.9, 4.1, a, .12) * band(7.6, 15.2, v, .12); c.lay(lights, mix(rgb(70, 104, 110), rgb(150, 182, 178), step(.3, .7, cloud(c.P, 1.1, 5, 1)))); c.lay(.5 * on * band(1., 4., a, .12) * np.maximum(band(.9, 1.3, v, .1), band(5.6, 6., v, .1)), rgb(80, 40, 20)); c.glow = c.glow + V(.8, .6, .2) * lights[:, None] * .6; c.lies -= 1
def glass_door(c, u, v):
    """The broad door to the terrace, four wings of glass"""
    w, h = 14.4, 18.8; c.lay(c.all, rgb(214, 214, 210)); a, b_ = np.abs((u / w * 4) % 1 - .5) * w / 4, np.minimum(v, h - v); on = step(1.42, 1.32, a) * step(.7, .85, b_); c.lay(on, mix(rgb(44, 78, 84), rgb(120, 160, 164), step(0, 1, v / h * .7 + .25 * (a / 1.4)))); c.lies -= 1; c.glow = c.glow + V(.85, .68, .22) * (.5 * on)[:, None]
SASH, TALL, LOW, SLIT = casement(3.2, 4.8, 2, 3), casement(3.6, 8., 2, 4), casement(3.4, 5.6, 2, 3), casement(4., 1.9, 3, 1)
ROUND, NARROW = casement(5.2, 8.4, 3, 4), casement(3.6, 8.4, 2, 4)
def openings(b, lost):
    e = dict(deep=.5, frame=.6); w = lambda q: dict(e, arch=q / 2); body = b.windows(PLAN, [
        (0, (-14.7, -5.6, 3.8), 3.6, 34.8, 8., TALL, e), (0, (18.4, 29.3), 5.2, 35., 8.4, ROUND, w(5.2)), (0, (4, 14.8, 24.8, 35), 3.4, 15.6, 5.6, LOW, e), (0, (-15, -6.2), 4., 21.2, 1.9, SLIT, e), (1, (-22.5, -12.4), 3.2, 38.3, 4.8, SASH, e), (3, (14.5, 21.), 3.2, 39.2, 4.8, SASH, e),
        (4, (19.2, 10.2), 5.2, 35., 8.4, ROUND, w(5.2)), (4, (23.8, 15.5, 7.3), 3.4, 15.6, 5.6, LOW, e), (5, (15.6, 5.6), 5.2, 35., 8.4, ROUND, w(5.2)), (5, (18.7, 9.7, .5), 3.4, 15.6, 5.6, LOW, e), (6, (-6.6, -15), 3.6, 34.8, 8., TALL, e), (6, (-6.4, -14.6), 4., 21.2, 1.9, SLIT, e),
        (7, (-12.7, -20), 3.6, 35., 8.4, NARROW, w(3.6)), (7, -17.2, 14.4, 10., 18.8, glass_door, dict(deep=1., frame=.5))], lost)
    leaf = functools.partial(shutter_door, base=rgb(92, 86, 82), glass_=rgb(26, 24, 24)) if lost else shutter_door; return body, b.windows(GARAGE, [(1, -17.2, 19.2, 10.8, 21.6, leaf(19.2, 21.6, 4, 6), dict(deep=2.2)), (1, 2.5, 12.4, 10.8, 21.6, leaf(12.4, 21.6, 4, 4), dict(deep=2.2))])

def roofs():
    """All fields, each with its eave first, and the lines of its ridges and hips"""
    a, B, C = A, V(33.5, -17., 53.4), V(40.2, 2.5, 49.5); g = lambda x, y, z=Z: (x, y, z)
    main = [[g(.5, -29), g(26.9, -29), a], [g(26.9, -29), g(26.9, -5.4), a], [g(26.9, 10.4), g(26.9, 25.8), a], [g(26.9, 25.8), g(.5, 25.8), a], [g(.5, 25.8), g(.5, -29), a], [g(26.9, -5.4), g(38.9, -5.4), a], [g(38.9, -5.4), g(38.9, 10.4), a], [g(38.9, 10.4), g(26.9, 10.4), a],
            [g(26.9, -29), g(38.9, -29), B], [g(38.9, -29), g(38.9, -5.4), B], [g(38.9, -5.4), g(26.9, -5.4), B], [g(26.9, -5.4), g(26.9, -29), B],
            [g(-21.5, -29), g(.5, -29), (.5, -17.2, TOP), (-21.5, -17.2, TOP)], [g(.5, -5.4), g(-21.5, -5.4), (-21.5, -17.2, TOP), (.5, -17.2, TOP)],
            [g(36., -3.6), g(44.9, -3.6), C, (32.8, 2.5, 49.5)], [g(44.9, -3.6), g(44.9, 8.5), C], [g(44.9, 8.5), g(36., 8.5), (32.8, 2.5, 49.5), C]]
    low = [[(38.9, -29, 23.9), (50.9, -29, 23.9), (50.9, -17.2, 36), (38.9, -17.2, 36)], [(50.9, -5.4, 23.9), (38.9, -5.4, 23.9), (38.9, -17.2, 36), (50.9, -17.2, 36)], [(50.9, -5.4, 25.3), (50.9, 10.4, 25.3), (38.9, 10.4, 36), (38.9, -5.4, 36)], [(38.9, 10.4, 23.9), (38.9, 25.8, 23.9), (26.9, 25.8, 36), (26.9, 10.4, 36)]]
    lines = [(a, g(.5, -29)), (a, g(26.9, -29)), (a, g(26.9, 25.8)), (a, g(.5, 25.8)), (a, g(38.9, -5.4)), (a, g(38.9, 10.4)), (B, g(38.9, -29)), (B, g(26.9, -29)), (B, g(38.9, -5.4)), ((-21.5, -17.2, TOP), (.5, -17.2, TOP)), (C, (32.8, 2.5, 49.5)), (C, g(44.9, -3.6)), (C, g(44.9, 8.5))]
    return main, low, lines, [((38.9, -17.2, 36), (50.9, -17.2, 36))]
def nine(d): return folded([(x, y, d[i * 3 + j]) for i, x in enumerate(X_) for j, y in enumerate(Y_)], [t for i in range(2) for j in range(2) for a in [i * 3 + j] for t in ((a, a + 3, a + 4), (a, a + 4, a + 1))])

def yard(b, hurt=0):
    """Terrace, pergola, the bed of flowers and the wall round it; hurt: 1 or 2, its beams lie on the ground then"""
    b.yard(); stone = slabs_(rgb(192, 190, 184)); wood = lambda c: (c.lay(c.all, rgb(236, 234, 228)), blotch(c, 1.03, .92, .2, 4)); wall = masonry(BLOCK); cut = [(-50.9, 12, 9, 7.5), (-38, -28.7, 6, 8)][:hurt] if hurt else ()
    b.slab([(-31.9, -28), (-21., -28), (-21., -5.7), (-31.9, -5.7)], .6, 2.5, stone, fine=.8); b.slab([(-25.1, -5.7), (1.1, -5.7), (1.1, 24.4), (-25.1, 24.4)], .6, 2.5, stone, fine=.8)
    b.walls([(.5, 25.1), (-50.9, 25.1), (-50.9, -28.7), (-21.5, -28.7)], (-2.5, 13.8), .9, (), cut, closed=False, paint=wall, fine=.62)
    for a, e in (((.5, 24.7), (-50.5, 24.7)), ((-50.45, 24.2), (-50.45, -27.8)), ((-50.5, -28.3), (-21.5, -28.3))): hurt or b.bar((*a, 13.8), (*e, 13.8), [(-.62, 0), (.62, 0), (.62, .6), (-.62, .6)], BLOCK * 1.1, w=.12, fine=.6)
    edge = [(-50., -27.8), (-45.4, -27.8), (-45.4, -12), (-42.6, -9), (-40.9, -4.4), (-40.9, .8), (-42.6, 5.5), (-45.4, 8.5), (-45.4, 24.2), (-50., 24.2)]; b.stack(edge, [(-2., 0), (5.2, 0)], wall, w=.3, fine=.6); green = leaves() if not hurt else leaves(rgb(74, 66, 44), (rgb(96, 70, 52),), .2)
    b.planting((-50., -45.5), (-27.8, 24.2), (5.1, 7.4), green); b.planting((-47.5, -41.4), (-9.4, 6), (5.1, 7.4), green, seed=7)
    post = [(-20.35, 15.9), (-6., 15.9)]; across = (-2.9, 1.8, 6.8, 11.4, 16.)
    if not hurt:
        for x, y in post: b.box((x - 1.1, x + 1.1), (y - 1., y + 1.), (0, 23.6), wood, w=.2, fine=.8); b.box((x - 1.5, x + 1.5), (y - 1.4, y + 1.4), (0, 1.8), wood, w=.2, fine=.8)
        for x in (-20.6, -5.9): b.bar((x, -5.5, 24.), (x, 21.6, 24.), [(-.55, -.9), (.55, -.9), (.55, .9), (-.55, .9)], wood, w=.15, fine=.8)
        b.share(solid([[(x, y, z) for y, z in ((-.55, 0), (.55, 0), (.55, 1.3), (-.55, 1.3))] for x in (-26.8, .6)], .15), wood, [put((0, y, 24.9)) for y in across], fine=.8)
    else:
        g = np.random.default_rng(4); old = lambda c: (wood(c), c.lay(c.all * 1., rgb(150, 142, 132)), c.lay(.7 * step(.45, .6, cloud(c.P, .3, 3, 2)), BURNT)); hurt < 2 and b.box((-21.5, -19.2), (14.9, 16.9), (0, 27.), old, w=.2, fine=.8); hurt < 2 and b.bar((-20.4, 16, 25), (-3, 6, 1), [(-.55, -.6), (.55, -.6), (.55, .6), (-.55, .6)], old, w=.1, fine=.7)
        for i in range(8): m = V(g.uniform(-22, -4), g.uniform(-3, 17), g.uniform(1, 2.4) if hurt > 1 else g.uniform(1.2, 6)); t, l = g.uniform(0, 3.14), g.uniform(6, 11); d = V(math.cos(t), math.sin(t), g.uniform(-.2, .2)) * l; d[2] = max(min(d[2], m[2] - .8), .8 - m[2]); b.bar(m - d, m + d, [(-.5, -.6), (.5, -.6), (.5, .6), (-.5, .6)], old, w=0, fine=.7)
def lamp(b, fallen=False):
    """The lantern on the corner of the street"""
    b.yard(); M = put((49.8, 28.1, 0)) if not fallen else put((49., 27.9, .6), turned(('y', -84), ('z', 24))); green = rgb(44, 62, 56); b.round([(-1, .75), (1.4, .7), (1.8, .4), (17.4, .3), (17.8, .7), (18., 0)], M @ put((0, 0, 0), UP), green, 7, w=0, fine=.9)
    b.round([(17.9, .55), (21., 1.0), (21.1, 0)], M @ put((0, 0, 0), UP), lambda c: (c.lay(c.all, rgb(196, 200, 178)), c.__setattr__('glow', c.glow + LAMP * (not fallen))), 4, w=0, fine=1.4); b.round([(21., 1.15), (22.2, .45), (23.4, 0)], M @ put((0, 0, 0), UP), green, 4, w=0, fine=1.)

def make(house, state):
    if state != 'whole' and state != 'damaged': return fallen() if state == 'rubble' else ruined()
    w = WOUNDS[state]; hurt = state != 'whole'; lost = .45 if hurt else 0.; tile = barrel(rgb(144, 108, 83), hit=.6 if hurt else 0., seed=7)
    b = Home('cmamhome1', state, SKIN, soot=w.get('burnt', ()), points=1024); base = -2.5; body, garage = openings(b, lost); bites = w.get('walls', ()); inner = dict(low=99) if not hurt else dict(inside=gloom)
    b.walls(PLAN, (base, Z), 1., body, bites, trim=TRIM, fine=.8, **inner); b.walls(GARAGE, (base, 23.9), 1., garage, closed=False, low=99, trim=TRIM, fine=.8)
    b.walls(PORCH, (base, 23.9), 1., b.windows(PORCH, [(0, 18.1, 10.8, 11.6, 23., front_door, dict(deep=4.2))]), closed=False, low=99, trim=TRIM, fine=.8); [b.box((35. + i * 1.3, 39.), (12.8, 23.4), (-1, 3. - i), slabs_(rgb(176, 172, 164)), w=.15, fine=.8) for i in range(3)]
    since = b.now(); main, low, lines, short = roofs(); [b.ridge(a, e, tile.ridge, .62, w.get('bites', ())) for a, e in lines]
    # Gables and what stands between two roofs
    gab = lambda pts, n, f=.8: b.add([face(np.array(pts, float), V(*n, 0))], SKIN, fine=f)
    gab([(-21.5, -5.4, Z), (-21.5, -29, Z), (-21.5, -17.2, TOP)], (-1., 0)); gab([(.5, -29, Z), (.5, -5.4, Z), (.5, -17.2, TOP)], (1., 0)); slit = SLIT if not hurt else burnt_out(4., 1.9, 3, 1); b.framed_pane([wall_at(-21.5, -17.2, 54, 'W'), wall_at(.5, -17.2, 54, 'E')], 4., 1.9, slit, TRIM)
    for p in ((-21.5, 1), (.5, -1)):                                     # tiles along the sloping edges of the gables
        for y in (-29, -5.4): b.bar((p[0], y, Z - .1), (p[0], -17.2, TOP + .1), [(-.5, -.5), (.5, -.5), (.5, .35), (-.5, .35)], tile.base * .9, w=.1, fine=.7)
    bay = [(38.9, -3.6), (44.9, -3.6), (44.9, 8.5), (38.9, 8.5)]; b.walls(bay, (29., Z), 1., b.windows(bay, [(1, (-.4, 5.1), 3.2, 38.2, 6., casement(3.2, 6., 2, 3), dict(deep=.5, frame=.6, arch=1.6))], lost), closed=False, low=99, trim=TRIM, fine=.8)
    b.fields(main, tile, w.get('roof', ()), w.get('bites', ())); hurt and b.sink(since, nine(w['fold']), Z - 1, 60.)
    after = b.now(); b.fields(low, tile, w.get('roof', ()), w.get('bites', ())); [b.ridge(a, e, tile.ridge, .62) for a, e in short]; gab([(50.9, -29, 23.9), (50.9, -5.4, 23.9), (50.9, -17.2, 36)], (1., 0)); [b.bar((50.7, y, 23.8), (50.7, -17.2, 36.1), [(-.3, -.5), (.3, -.5), (.3, .35), (-.3, .35)], tile.base * .9, w=.1, fine=.7) for y in (-29, -5.4)]
    gab([(50.9, 10.4, 23.9), (38.9, 10.4, 23.9), (38.9, 10.4, 36), (50.9, 10.4, 25.3)], (0, 1.)); gab([(38.9, -5.4, 23.9), (50.9, -5.4, 23.9), (50.9, -5.4, 25.3), (38.9, -5.4, 36)], (0, -1.)); gab([(39., 25.8, 23.9), (26.9, 25.8, 23.9), (26.9, 25.8, 36)], (0, 1.))
    if hurt:
        k = 2.8; b.sink(after, folded([(38.9, -29, .3 * k), (38.9, -5, k), (38.9, 25.8, .5 * k), (50.9, -29, .8 * k), (50.9, -5, .4 * k), (50.9, 25.8, .5 * k)], [(0, 3, 4), (0, 4, 1), (1, 4, 5), (1, 5, 2)]), 23.9, 34.); b.rooms(PLAN, base + 3, 21.); tiles = barrel(tile.base * .8, hit=1., seed=3); wall = stucco(PLASTER_ * .8)
        b.yard(); b.litter((2, 27, 0), (9, 5), 9, wall, tiles, 2.2, seed=2, beams=4); b.litter((40, -31, 0), (8, 4), 9, wall, tiles, 1.6, seed=5, beams=3)
    yard(b, 1 * hurt); lamp(b, hurt)
    b.home(); d = w.get('fold', (0,) * 9); b.casts([(-21., -28.6), (38.5, -28.6), (38.5, 10), (26.5, 10), (26.5, 25.4), (1, 25.4), (1, -5.8), (-21., -5.8)], (-1, Z - .6)); b.casts([(39, -28.6), (50.5, -28.6), (50.5, 10), (39, 10)], (-1, 23.6))
    b.casts_body([[(x, -28.6, Z - 1), (x, -6, Z - 1), (x, -17.2, TOP - .6 - d[i])] for i, x in ((0, -21.), (1, 0.))]); t = A - (0, 0, .8 + d[4]); b.casts_body([[(1, -28.5, Z - 1), (26.4, -28.5, Z - 1), (26.4, 25.3, Z - 1), (1, 25.3, Z - 1)], [(t[0] + x, t[1] + y, t[2]) for x, y in ((-.2, -.2), (.2, -.2), (.2, .2), (-.2, .2))]]); b.yard(); [b.casts(box(*q), (-1, 13.6)) for q in ((-50.7, -50.1, -28.4, 24.8), (-50.7, 0, 24.3, 24.9), (-50.7, -21, -28.5, -27.9))]
    return b.settled()

def ruined():
    """Half of it is down: a large burnt-red field of its roof lies from the gable of the steep wing to the garage; beside it one looks between black walls into the house and on into the yard; stones lie over the corner of the garage"""
    WING, MAIN = [(.5, -29), (.5, -5.4), (-21.5, -5.4), (-21.5, -29)], [(.5, -29), (38.9, -29), (38.9, 10.4), (26.9, 10.4), (26.9, 25.8), (.5, 25.8)]; e = dict(deep=.5, frame=.6)
    burnt = [(51, -18, 8, 14), (51, 2, 8, 12), (39, 18, 8, 11), (16, 25, 14, 14), (-12, -22, 32, 13), (-20, -12, 24, 12), (14, 6, 8, 20), (4, 24, 26, 15), (24, 24, 30, 13), (38, 18, 16, 10), (48, 4, 16, 12), (48, -18, 10, 12), (20, -29, 8, 14), (-6, 2, 4, 12)]; b = Home('cmamhome1', 'ruin', SKIN, soot=burnt, points=1024, sunk=18.); b.char = .95; b.look['bright'] *= .84; tile = barrel(rgb(132, 92, 70), hit=1., seed=7); red = burnt_red(rgb(126, 52, 38), tones=(rgb(146, 66, 46), rgb(104, 44, 35)), hit=.5, seed=9, relief=.8); wall, tiles = stucco(PLASTER_ * .8), barrel(rgb(150, 74, 54), hit=1., seed=3)
    black = lambda wide, high: burnt_out(wide, high); g = lambda x, y, z=Z: (x, y, z)
    # The steep wing still stands, deep in its cellar
    b.walls(WING, (b.sunk - 2.5, Z), 1., b.windows(WING, [(1, (-6.6, -15), 3.6, 34.8, 8., TALL, e), (2, (-12.7, -20), 3.6, 35., 8.4, NARROW, e), (3, (-14.7, -5.6), 3.6, 34.8, 8., TALL, e)], .8), [(-21.5, -5.4, 7, 36), (-10, -29, 5, 37)], trim=TRIM * .8, fine=.8, inside=gloom); since = b.now()
    b.fields([[g(-21.5, -29), g(.5, -29), (.5, -17.2, TOP), (-21.5, -17.2, TOP)], [g(.5, -5.4), g(-21.5, -5.4), (-21.5, -17.2, TOP), (.5, -17.2, TOP)]], tile, [(-9, -23, 53, 5, 3.8), (-15, -11, 54, 4, 3)], [(-21, -6, 46, 7)]); b.ridge((-21.5, -17.2, TOP), (.5, -17.2, TOP), tile.ridge, .62, [(-15, -17, TOP, 2)]); [b.add([face(np.array(q, float), V(n, 0, 0))], SKIN, fine=.8) for q, n in (([(-21.5, -5.4, Z), (-21.5, -29, Z), (-21.5, -17.2, TOP)], -1.), ([(.5, -29, Z), (.5, -5.4, Z), (.5, -17.2, TOP)], 1.))]; b.framed_pane([wall_at(-21.5, -17.2, 54, 'W')], 4., 1.9, burnt_out(4., 1.9, 3, 1), TRIM); b.sink(since, folded([(-22, -30, 5), (-22, -4, 5), (-8, -30, 1), (-8, -4, 2), (1, -30, 0), (1, -4, 1)], [(0, 2, 3), (0, 3, 1), (2, 4, 5), (2, 5, 3)]), Z - 1, TOP)
    # Of the large house the wall to the yard and the one behind stand, the others are stumps
    b.sunk = 5.; b.home(); b.walls(MAIN, (b.sunk - 2.5, Z), 1., b.windows(MAIN, [(4, (19.2, 10.2), 5.2, 35., 8.4, ROUND, e), (4, (23.8, 15.5, 7.3), 3.4, 15.6, 5.6, LOW, e), (5, (18.7, 9.7), 3.4, 15.6, 5.6, LOW, e), (0, (14.8, 24.8, 35), 3.4, 15.6, 5.6, LOW, e)], .9), [(20, -29, 32, 12), (38.9, -14, 24, 11), (38.9, 8, 10, 25), (.5, 2, 17, 18), (.5, 16, 12, 24), (10, 25.8, 19, 33)], inside=gloom, trim=TRIM * .8, fine=.8)
    b.walls(GARAGE, (b.sunk - 2.5, 23.9), 1., b.windows(GARAGE, [(1, -17.2, 19.2, 10.8, 21.6, lambda c, u, v: gloom(c), dict(deep=.8)), (1, 2.5, 12.4, 10.8, 21.6, bent_door, dict(deep=.8))]), [(50.9, -29, 11, 13), (50.9, 10.4, 5, 19), (42, -29, 9, 14)], closed=False, inside=gloom, trim=TRIM * .8, fine=.8); b.walls(PORCH, (b.sunk - 2.5, 23.9), 1., b.windows(PORCH, [(0, 18.1, 10.8, 11.6, 23., front_door, dict(deep=.8))]), [(39, 25.8, 5, 19)], closed=False, inside=gloom, trim=TRIM * .8, fine=.8)
    b.fields([[(50.9, -5.4, 23.), (50.9, 10.4, 23.), (38.9, 10.4, 31), (38.9, -5.4, 31)], [(38.9, 10.4, 23.9), (38.9, 25.8, 23.9), (26.9, 25.8, 36), (26.9, 10.4, 36)]], tile, [(44, 4, 27, 4, 3), (32, 19, 30, 4, 4)], [(50, -5, 23, 5), (38, 25, 25, 5), (39, 10, 24, 5)]); b.add([face(np.array([(39., 25.8, 23.9), (26.9, 25.8, 23.9), (26.9, 25.8, 36)], float), V(0, 1., 0))], SKIN, fine=.8)
    b.yard(); b.rooms(MAIN, .5); b.rooms(GARAGE, .5); b.rooms(WING, 6.)
    # The red field, and a piece of the other half, which hangs down from the wall behind
    since = b.now(); b.spared = .7; b.slope([(40.5, -29.6, 15), (40.5, -2.8, 9.6), (.6, -2.8, 35.6), (.6, -29.6, 41)], red, holes=[(25, -12, 21.5, 5, 3.6), (11, -22, 32.6, 4, 3)], bites=[(40, -3, 10, 6), (1, -3, 35.4, 7), (40, -29, 15, 4), (22, -3, 21.6, 5), (19, -29.6, 29, 4)], edges=(0, 1, 3), seed=4); b.spared = 0.; b.sink(since, folded([(x, y, d) for x, row in ((0, (5, 0, 3)), (20, (1.5, 4.5, 0)), (41, (0, 3.5, 1))) for y, d in zip((-30, -17, -2), row)], [t for i in range(2) for j in range(2) for a in [i * 3 + j] for t in ((a, a + 3, a + 4), (a, a + 4, a + 1))]), 4., 9.)          # it has bent over what lies below it
    b.slope([(12., .5, 14), (27.5, .5, 14), (27.5, 25.2, 32.5), (12., 25.2, 32.5)], tile, holes=[(21, 11, 22, 4, 4)], bites=[(12, 1, 14, 7), (27, 1, 14, 5), (12, 24, 32, 5)], edges=(0, 1, 3), seed=6)
    old = lambda c: (c.lay(c.all, OAK * .7), c.lay(.7 * step(.45, .6, cloud(c.P, .3, 3, 2)), BURNT)); [b.bar(a, h, [(-.6, -.7), (.6, -.7), (.6, .7), (-.6, .7)], old, w=0, fine=.6) for a, h in (((2, 22, 27), (13, 3, 9)), ((9, 25, 31), (7, 5, 7)), ((3, 4, 14), (20, 12, 9)), ((-2, 12, 1), (10, 16, 13)), ((30, 2, 7), (33, 12, 20)))]
    door = shutter_door(17., 11., 3, 5, rgb(96, 88, 82), rgb(26, 24, 24)); b.box((-8.5, 8.5), (-5.5, 5.5), (-.3, .3), lambda c: (door(c, c.a + 8.5, c.b + 5.5), c.lay(.5 * step(.45, .65, cloud(c.P, .2, 7, 3)), BURNT)), w=.1, at=[put((54.2, -13, 4.6), turned(('x', 58), ('z', 96), ('x', 7)))], fine=.9)          # the large door has come out of its frame and leans before it
    b.spoil((43, -29, 0), (15, 11), 10.5, PLASTER_ * .85, seed=5, n=19); b.spoil((16, 7, 0), (11, 9), 7, PLASTER_ * .8, seed=6); b.litter((45, -28, 5), (11, 8), 14, wall, tiles, 4., seed=5, slabs=3, beams=4); b.litter((15, 4, 5), (10, 8), 10, wall, tiles, 3., seed=8, slabs=2, beams=3); b.litter((53, 14, 0), (6, 8), 9, wall, tiles, 2., seed=11, slabs=1, beams=3); b.litter((2, 28, 0), (9, 5), 8, wall, tiles, 2., seed=2, slabs=1, beams=3)
    yard(b, 2); lamp(b, True); b.casts([(-21., -28.6), (0, -28.6), (0, -5.8), (-21., -5.8)], (-1, 25.5)); b.casts_body([[(x, -28.6, 25.5), (x, -5.8, 25.5), (x, -17.2, z)] for x, z in ((-21, 36), (0, 41))]); b.casts_body([[(x, y, z) for x, z in ((1, -1), (40, -1), (40, 9), (1, 34))] for y in (-29, -3.4)][::-1]); b.casts(box(1, 26.5, 24.4, 25.4), (-1, 30)); b.casts([(39, -5), (50.5, -5), (50.5, 10), (39, 10)], (-1, 17)); b.casts(box(27, 38.6, 10.6, 25.4), (-1, 18)); [b.casts(box(*q), (-1, 13.2)) for q in ((-50.7, -50.1, -28.4, 3), (-50.7, 0, 24.3, 24.9))]; return b.settled()
class burnt_red(barrel):
    """Tiles that went through the fire: all of one red, with black streaks down the slope"""
    def __call__(t, c, u=None, v=None): super().__call__(c, u, v); n = cloud(np.c_[c.a * .30, c.b * .05, 0 * c.a], 1., t.seed + 4, 3); c.lay(.72 * step(.52, .68, n), rgb(52, 26, 26)); c.lay(.35 * step(.44, .30, n), rgb(168, 78, 50)); c.lay(.5 * step(.55, .75, cloud(c.P, .07, t.seed + 6, 2)), rgb(60, 32, 32))
def bent_door(c, u, v):
    """A garage door that a blast has pushed in: black where it is torn, its plates no longer in line"""
    dent = cloud(np.c_[u * .5, v * .5, 0 * u], .5, 14, 2); shutter_door(12.4, 21.6, 4, 4, rgb(104, 96, 90), rgb(24, 22, 22))(c, u, v + 2.2 * (dent - .5)); c.col = c.col * (.55 + .8 * dent)[:, None]; c.lay(step(.10, -.10, np.hypot((u - 9) / 5., (v - 8) / 5.5) - .8 + .8 * (dent - .5)), rgb(20, 18, 18)); c.lay(.5 * step(.52, .70, cloud(c.P, .22, 9, 3)), BURNT)

def fallen():
    """Stumps of its walls, and in them the roof as it came down: the steep wing still has its ridge, the large one lies flat and broken"""
    burnt = [(-8, -18, 12, 14), (18, 4, 8, 18), (36, -14, 6, 13), (4, 22, 6, 12), (40, 16, 4, 10), (-20, -8, 4, 10), (-6, 4, 2, 12)]; b = Home('cmamhome1', 'rubble', SKIN, soot=burnt, points=1024); b.char = .6; tile = barrel(rgb(150, 96, 70), hit=1., seed=7); wall = stucco(PLASTER_ * .8); e = dict(deep=.5, frame=.6); DOWN = 9.
    b.on('body', lean=put((0, 0, -DOWN))); rows = [(0, (4, 14.8, 24.8, 35), 3.4, 15.6, 5.6, LOW, e), (4, (23.8, 15.5, 7.3), 3.4, 15.6, 5.6, LOW, e), (5, (18.7, 9.7, .5), 3.4, 15.6, 5.6, LOW, e)]
    b.walls(PLAN, (DOWN - 2.5, 20.5), 1., b.windows(PLAN, rows, 1.), [(38.9, -29, 12, 11), (26.9, 25.8, 11, 12), (-21.5, -29, 9, 13), (10, -29, 7, 13), (.5, 8, 6, 14)], inside=gloom, trim=TRIM * .8, fine=.8); b.walls(GARAGE, (DOWN - 2.5, 17), 1.5, (), [(50.9, 10.4, 12, 10), (50.9, -17, 7, 11), (38.9, -29, 9, 11)], closed=False, inside=gloom, fine=.7); b.walls(PORCH, (DOWN - 2.5, 16), 1.5, (), [(39, 18, 6, 10)], closed=False, inside=gloom, fine=.7)
    b.yard(); b.rooms(PLAN, .5); b.rooms(GARAGE, .5); since = b.now()
    wing = [[(-21, -28.4, 7), (1, -28.4, 7), (1, -17.2, 20.5), (-21, -17.2, 20.5)], [(1, -6, 7), (-21, -6, 7), (-21, -17.2, 20.5), (1, -17.2, 20.5)]]; b.fields(wing, tile, [(-12, -23, 13, 4.6, 3.6), (-6, -11, 14, 4, 3)], [(1, -17, 20, 7)]); b.ridge((-21, -17.2, 20.5), (1, -17.2, 20.5), tile.ridge, .62, [(1, -17, 20, 6)]); b.sink(since, folded([(-22, -30, 0), (-22, -4, 0), (-6, -30, 2), (-6, -4, 4), (2, -30, 5), (2, -4, 7)], [(0, 2, 3), (0, 3, 1), (2, 4, 5), (2, 5, 3)]), 6., 20.)
    gable = [(-21.4, -6, 8), (-21.4, -28.4, 8), (-21.4, -17.2, 21)]; b.add([face(np.array(gable, float), V(-1., 0, 0))], SKIN, fine=.8)
    b.slab_of_roof((15, -18, 9.5), (20, 15), tile, ('x', 14), ('y', -8), ('z', 6), seed=4); b.slab_of_roof((20, 15, 9), (17, 16), tile, ('x', -16), ('y', 10), ('z', 78), seed=6); b.slab_of_roof((45, -18, 6), (15, 11), tile, ('x', 10), ('y', 14), ('z', 92), seed=8); b.slab_of_roof((33, 1, 9), (13, 11), tile, ('x', -18), ('y', 6), ('z', 30), seed=9)
    b.spoil((16, 2, 0), (17, 22), 9, PLASTER_ * .85, seed=5); b.spoil((42, -4, 0), (11, 15), 6.5, PLASTER_ * .85, seed=6)
    for i, (at, r) in enumerate((((40, -30, 0), (10, 6)), ((50, 14, 0), (8, 9)), ((4, 27, 0), (10, 6)), ((-24, -12, 0), (6, 9)))): b.litter(at, r, 11, wall, tile, 2., seed=20 + i, beams=4)
    yard(b, 2); lamp(b, True); b.casts([(-20.6, -28.2), (37, -28.2), (37, 9.6), (25, 9.6), (25, 24), (1.4, 24), (1.4, -6), (-20.6, -6)], (-1, 9)); b.casts_body([[(x, -27, 7), (x, -7, 7), (x, -17.2, z)] for x, z in ((-20.8, 19.5), (-6, 15), (0, 12))]); [b.casts(box(*q), (-1, 13.2)) for q in ((-50.7, -50.1, -28.4, 3), (-50.7, 0, 24.3, 24.9))]; return b.settled()
