# The two town houses that stand along each street of the German maps. Each is two houses wall to wall: a tall one behind and a lower one in front, under one colour of tiles.
#   cbtownhs01: behind a white one with painted window frames and three dark arches, its gable hung with tiles; in front a cream one with brown shutters, grey corner stones, a hipped roof and a curved gable on each side.
#   cbtownhs02: behind a yellow one with two dormers on each side, in front a tall one in black half-timber.
from houses.german_parts import *

LEFT_, RIGHT_ = turned(('z', 90)), turned(('z', -90))

# ---------------------------------------------------------------- cbtownhs01
BROWN, ROSE, STONE, REDDISH = rgb(160, 122, 90), rgb(206, 166, 152), rgb(150, 146, 138), rgb(150, 100, 84)
T, F = (-22.6, -.2, -12.8, 19.), (-.2, 22.5, -14.3, 17.8)                 # the tall one behind and the one in front: from, to along X and Y
COLUMNS, LONG, SHORT = (-18.9, -11.5, -4.3), (18.2, 11.4, 4.7), (13.6, 5.7, -2.2, -10.1)            # where windows stand: along the tall one, along the lower one, across its front
# What each state has suffered. walls: where they are broken down, (x, y, radius, to what height); holes and bites in the roofs: (x, height, radius), on the left (L) and on the right (R) of each, and on the hip in front (A, with y for x); burnt: (x, y, z, radius)
WOUNDS01 = {
    'whole': {}, 'damaged': dict(walls=[(22.5, -14.3, 5.5, 28)], tallL=[(-9, 56, 5, 3.4)], tallR=[(-11.5, 56.5, 5.6, 3.8)], lowL=[(6.5, 47, 4, 2.8)], A=[(6, 51, 4.2, 3)], corner=5.5, sag=([(-23, 0), (-11, 3.2), (.1, 2.)], [(0, 3), (8, 4), (13.2, 3), (22.6, 0)]), burnt=[(-12, -9, 54, 12), (-9, 11, 55, 10), (12, -15, 44, 9), (13, 16, 47, 9), (19, 6, 50, 9), (22, -14, 33, 9), (-22, -9, 28, 8), (4, 19, 14, 7)]),
    'ruin': dict(walls=[(-22.6, 19., 8, 22), (22.5, 17.8, 6, 14), (22.5, -6, 4.5, 21)], tallL=[(-17, 54, 5.6, 4), (-7, 57, 5, 3.4)], tallR=[(-11.5, 54, 7, 4.6)], top=(-12, 7), lowL=[(12, 44, 6, 4), (3, 54, 4, 3)], lowR=[(6, 47, 5.6, 4)], A=[(-3, 46, 6.5, 4.4), (9, 52, 3.4, 2.6)], tip=6, down=11., sag=([(-23, 0), (-12, 5), (.1, 3)], [(0, 4), (7, 6.5), (13.2, 5), (22.6, 0)]), burnt=[(-14, 2, 50, 14), (-19, 17, 32, 11), (-9, -12, 38, 11), (12, 18, 28, 11), (22, -4, 30, 11), (11, -14, 32, 11), (-22, -8, 20, 10), (4, -14, 10, 7), (18, 10, 36, 10), (-22, 8, 12, 9)])}

WINDOWS01 = [(s, x, z - 3.4, 2.6) for s in (0, 2) for x in COLUMNS for z in (42.3, 31., 19.6)] + [(3, y, z - 3.4, 2.6) for y in (15., 7., -1., -9.) for z in (42.3, 31., 19.6)]
WINDOWS02 = [(s, x, z - 3.3, 2.4) for s in (0, 2) for x in LONG for z in (29.6, 18.)] + [(1, y, z - 3.3, 2.4) for y in SHORT for z in (29.8, 19.8, 9.6)]
def white_wall(c):
    """Plaster with garlands painted over and below each window, a rose base that is high behind"""
    stucco(rgb(228, 234, 238), top=47.5)(c); weathered(c, WINDOWS01, 14., .45); side = np.abs(c.N[:, 1]) > .5; behind = c.N[:, 0] < -.5; u = np.where(side, c.x, c.y); near = np.full(len(u), 99.); high = np.full(len(u), 99.)
    for rows, mask in (((COLUMNS), side), ((15., 7., -1., -9.), behind)):
        for q in rows:
            for z in (42.3, 31., 19.6): a, h = np.abs(u - q), c.z - z; on = mask & (np.maximum(a, np.abs(h)) < 5.2); near = np.where(on, a, near); high = np.where(on, h, high)
    arch = np.abs(np.hypot(near * .8, np.maximum(high - 1.9, 0)) - 2.9); swag = np.hypot(near * .7, (high + 4.4) * 1.5); wave = cloud(np.c_[near, high, u * 0], .9, 4, 2)
    c.lay(.45 * step(.75, .2, arch) * (high > 2.2) * step(.3, .6, wave), rgb(186, 148, 92)); c.lay(.34 * step(1.7, .8, swag) * (near < 9) * step(.35, .6, wave), rgb(180, 142, 104)); c.lay(.5 * step(.5, .2, np.abs(near - 3.1)) * (np.abs(high) < 2.8) * step(.3, .6, wave), rgb(186, 110, 88))
    foot = np.where(behind | (c.N[:, 1] > .5), 9., 2.6); c.lay(step(.1, -.1, c.z - foot), ROSE); c.lay(band(-.1, .5, c.z - foot, .12), ROSE * .78); reveal(c) and np.multiply(c.col, .66, out=c.col)
def cream_wall(c):
    """Cream plaster with grey corner stones and a pale band below the roof"""
    stucco(CREAM, foot=rgb(176, 158, 124), top=37.5, foot_high=2.4)(c); weathered(c, WINDOWS02, 8., .45); far = np.minimum.reduce([np.where(np.abs(c.N[:, 1]) > .5, np.minimum(np.abs(c.x - F[1]), np.abs(c.x - F[0])), 99), np.where(c.N[:, 0] > .5, np.minimum(np.abs(c.y - F[2]), np.abs(c.y - F[3])), 99)]); row = np.floor(c.z / 1.9); m = step(.1, -.1, far - 1.5 - .7 * (row % 2)); stone = STONE * (.92 + .16 * dice(row, row * 0, 4))[:, None]; c.col = mix(c.col, stone, m); c.col = c.col * (1 - .25 * m * np.exp(-(((c.z / 1.9 + .5) % 1 - .5) * 1.9 / .17) ** 2))[:, None]; c.lay(.5 * band(36.6, 38.4, c.z), rgb(232, 216, 178)); reveal(c) and np.multiply(c.col, .7, out=c.col)
def leaves(c, u, v, wide=5.6, high=13.): c.lay(c.all, rgb(104, 46, 34), .6); a = np.abs(u - wide / 2); c.col = c.col * (1 - .5 * np.exp(-(a / .14) ** 2) - .3 * band(high - 4.6, high - 4.2, v, .1) + .12 * step(.3, .5, np.abs(a - 1.4)) * (v < high - 5))[:, None]; c.lay(step(high - 4.3, high - 3.9, v) * .8, rgb(34, 32, 34))
def entrance(c, u, v): c.lay(c.all, rgb(140, 50, 36), .6); a = np.abs(u - 1.7); c.col = c.col * (1 - .5 * np.exp(-(a / .13) ** 2) - .25 * step(.35, .6, np.abs(a - .85)))[:, None]; c.lay(step(6.7, 7., v), rgb(44, 44, 48))

def openings01(lost=0.):
    """lost: so many of the windows have burnt out"""
    g = np.random.default_rng(7); glass, brown, dead = casement(4.6, 5.8, 2, 3), casement(4., 5.6, 2, 3, bars=(.86, .78, .66)), lambda wide, high, whole: burnt_out(wide, high) if g.uniform() < lost else whole; tiny = casement(2., 1.7, 2, 1, bars=(.55, .42, .3)); along_ = lambda q, s, x: x - q[0] if s == 0 else q[1] - x
    return ([hole(s, along_(T, s, x), 4.6, z, 5.8, dead(4.6, 5.8, glass), .45, frame=.5) for s in (0, 2) for x in COLUMNS for z in (42.3, 31., 19.6)] + [hole(3, T[3] - y, 4.6, z, 5.8, dead(4.6, 5.8, glass), .45, frame=.5) for y in (15., 7., -1., -9.) for z in (42.3, 31., 19.6)] + [hole(s, along_(T, s, x), 5.4, 6.4, 13., leaves, 1., arch=2.7) for x in COLUMNS for s in (0,)],
            [hole(s, along_(F, s, x), 4., z, 5.6, dead(4., 5.6, brown), .45, frame=.45) for s in (0, 2) for x in LONG for z in (29.6, 18.)] + [hole(1, y - F[2], 4., z, 5.6, dead(4., 5.6, brown), .45, frame=.45) for y in SHORT for z in (29.8, 19.8, 9.6)] + [hole(s, along_(F, s, x), 2., 7.8, 1.7, tiny, frame=.3) for s in (0, 2) for x in (18.2, 5.)] + [hole(1, y - F[2], 2., 35.6, 1.7, tiny, frame=.3) for y in (10.4, -6.8)] + [hole(s, along_(F, s, 11.6), 3.4, 4.2, 9., entrance, 1.3) for s in (0, 2)])
def portals(b, wall, sides=(0, 2)):
    """Two doors, each with pillars, a beam and a round gable over it"""
    doors = [b.on_wall(wall, s, 11.6 - F[0] if s == 0 else F[1] - 11.6, 0) for s in sides]; carve = ashlar(rgb(158, 118, 80), (9, 3.2)); arc = [(3.5 * math.cos(a), 1.9 * math.sin(a)) for a in np.linspace(0, np.pi, 7)]
    for x in (-2.45, 2.45): b.share(solid([[(x - .65, y, -.2), (x + .65, y, -.2), (x + .65, y, .8), (x - .65, y, .8)] for y in (-1, 9.4)], .2), carve, doors, fine=.9)
    b.share(solid([[(x, y + 9.4, z) for x, y in [(3.6, -.9), *[(p, q + .1) for p, q in arc], (-3.6, -.9)][::-1]] for z in (-.1, 1.5)], .22), lambda c: (c.lay(c.all, rgb(164, 122, 82)), c.lay(.45 * step(2.9, 2.5, np.hypot(c.a, (c.b - 9.4) * 1.6)) * (np.abs(c.LN[:, 2]) > .8) * (c.b > 9.4), rgb(110, 74, 50))), doors); b.share(solid([[(-3.6, y, z), (3.6, y, z), (3.6, y, -.3), (-3.6, y, -.3)] for y, z in ((-3, 2.4), (.5, 2.4))], .2), STONE, doors, fine=.6)

def town01(state):
    if state == 'rubble': return fallen01()
    w = WOUNDS01[state]; hurt, ruin = state != 'whole', state == 'ruin'; tile = tiles_(rgb(90, 64, 50), seed=5, hit={'damaged': .45, 'ruin': .7}.get(state, 0.)); b = House('cbtownhs01', state, stucco(WHITE), {'damaged': 'DEBRIS01', 'ruin': 'CBTOWNHS01,CBTOWNHS02,DEBRIS01,TRANSPWALL,TRANSPWALL2'}.get(state, ''), soot=w.get('burnt', ())); b.char *= .56 if ruin else .9; bites = w.get('walls', ()); down = w.get('down', 0.)          # in the ruin the upper floor of each is crushed, and the roofs stand so much lower
    tall, low = ([q for q in row if q.high < z - down - .5] for row, z in zip(openings01({'damaged': .3, 'ruin': .7}.get(state, 0.)), (48.4, 38.4))); inner = dict(low=99) if not hurt else dict(inside=gloom)
    b.walls(box(*T), (-3, 48.4 - down), 1., tall, bites, paint=white_wall, trim=REDDISH, fine=.62, **inner); b.walls(box(*F), (-3, 38.4 - down), 1., low, bites, paint=cream_wall, trim=rgb(146, 108, 76), fine=.62, **inner)
    wall = box(*F); standing = lambda x, y, z: all(math.hypot(x - q[0], y - q[1]) > q[2] + 2 or z < q[3] - 4 for q in bites) and z < 36 - down; g = np.random.default_rng(4); wings = [(s, x, z) for s in (0, 2) for x in LONG for z in (29.6, 18.)] + [(1, y, z) for y in SHORT for z in (29.8, 19.8, 9.6)]
    b.shutters([b.on_wall(wall, s, {0: p - F[0], 2: F[1] - p, 1: p - F[2]}[s], z) for s, p, z in wings if standing(*{0: (p, F[2]), 2: (p, F[3]), 1: (F[1], p)}[s], z) and not (ruin and g.uniform() < .3)], 4.4, 5.8, louvred(BROWN), 1.25, gone=[(int(i), 1) for i in g.integers(0, 20, 5)] if hurt else ()); portals(b, wall)
    # The roof of the tall one, its gable hung with tiles
    fall = put((0, 0, -down)); b.on('body', lean=fall); since = b.now()
    near = {k[-1]: w[k] for k in ('tallL', 'tallR') if k in w} | {'bites': [(w['top'][0], 3.1, 64.2, w['top'][1]), (-22.9, 20, 47.8, 7)] if 'top' in w else ()}; at = b.roofing((-22.9, .1), (-11.5, 17.7), (49.1, 64.2), tile, kick=(2.3, 1.3), wounds=near, r=.62); y, z = 3.1, 64.2
    hung = tiles_(tile.base * .97, 1.75, 2.3, 9, flat=True, snow=.62, hit=tile.hit); b.slope([(-22.75, 18.6, 48.1), (-22.75, -12.4, 48.1), (-22.75, y, z - .7)], hung, fine=.9, bites=[(-22.75, y + 9, 56, 6)] if ruin else (), snowy=True); b.slope([(.02, -12.9, 38.), (.02, 19.1, 38.), (.02, 18.8, 48.3), (.02, y, z - .4), (.02, -12.6, 48.3)], hung, fine=.9, snowy=True); doors = {'whole': {}, 'damaged': {(-17.2, -1): (12, 6), (-5.8, 1): (-10, 4)}, 'ruin': {(-17.2, -1): (-16, 10), (-5.8, 1): (14, 6), (-17.2, 1): (10, 4)}}[state]
    small, large = (1.5, 59.9, 2.1, casement(1.5, 2.1, 1, 2)), (3.1, 52.3, 3.7, casement(3.1, 3.7, 2, 2)); gone = ((-5.8, -1),) if ruin else ()
    b.dormer([b.crooked(at(x, 50.3, 'L' if s > 0 else 'R'), 50.3, ('x', doors[x, s][0]), ('y', doors[x, s][1]), down=.5) if (x, s) in doors else at(x, 50.3, 'L' if s > 0 else 'R') for s in (1, -1) for x in (-17.2, -5.8) if (x, s) not in gone], 4.6, 50, 53.9, 56.2, 0, at.slant, tile, stucco(WHITE), large, out=.4, over=.6); ruin or b.dormer([at(-11.6, 58.5, k) for k in 'LR'], 2.5, 58.3, 60.7, 61.9, 0, at.slant, tile, stucco(WHITE), small, out=.35, over=.4)
    hurt and b.sag(since, w['sag'][0], 49.1, 64.2)
    # The roof of the one in front, with a hip, three small dormers on it and a curved gable on each side
    since = b.now()
    near = {k[-1]: w[k] for k in ('lowL', 'lowR', 'A') if k in w} | {'bites': [(13.2, 1.7, 60.4, w[k]) for k in ('tip',) if k in w] + [(23.4, -15.2, 38.5, w[k]) for k in ('corner',) if k in w]}; at = b.roofing((0., 22.4), (-14.2, 17.6), (39.1, 60.4), tile, (0, 9.2), (2.2, 1.2), near, .6); y = 1.7
    b.dormer([at(q, 40.5, 'A') for q in ((10.2, 1.7, -6.8) if not hurt else (10.2, 1.7) if not ruin else (10.2,))], 2.9, 40.4, 44., 45.8, 0, at.hip, tile, stucco(CREAM), (2., 42.3, 2.7, casement(2., 2.7, 2, 2)), out=.35, over=.35)
    ruin or b.dormer([at(3.5, 52.6, k) for k in 'LR'], 2.9, 52.4, 56., 57.8, 0, at.slant, tile, stucco(CREAM), (2., 54.3, 2.7, casement(2., 2.7, 2, 2)), out=.35, over=.35)
    def gable(c): stucco(CREAM)(c); r = np.hypot(c.b, c.c - 49.6); on = c.LN[:, 0] > .8; c.lay(on * step(1.15, 1., r), rgb(150, 116, 84)); c.lay(on * step(.85, .7, r), rgb(40, 38, 38)); c.lay(on * .5 * band(46.9, 47.5, c.c, .1), rgb(150, 124, 92))
    b.dormer([put((11.3, y + s * 16.2, 0), LEFT_ if s > 0 else RIGHT_) for s in (1, -1)], 7.2, 39., 49.2, 53., .2, at.slant, tile, gable, (3.2, 43.2, 4.6, casement(3.2, 4.6, 2, 3, bars=(.80, .72, .58)), louvred(BROWN), 1.5), over=.75, out=1., flank=tiles_(tile.base * .92, 1.75, 2.1, 4), curve=[(8.3, 39.), (6.4, 40.4), (4.6, 43.), (3.75, 46.), (3.6, 49.2)]); hurt and b.sag(since, w['sag'][1], 39.1, 60.4); b.on('body')
    for q in (T[3] + .1, T[2] - .1): ruin or b.tube([(-.1, q, 47.6), (-.1, q * .985, 38), (.1, q * .985, 2)], .32, rgb(122, 104, 88), 5, fine=.4)
    if hurt:
        b.rooms(box(*T), .4, 13.5, 25., 36.2, less=1.6); b.rooms(box(*F), .4, 13.5, 24.5, less=1.6); tiles = tiles_(tile.base * .8, 1.75, 2.3, 7, hit=.4)
        b.strewn((-27, 27), (-33, 36), [(*T,), (*F,)], 121 if ruin else 80, 1.12, seed=1); b.litter((22, -15, 0), (6, 5), 11, stucco(CREAM), tiles, 2., seed=2); b.litter((-16, -14, 0), (7, 4), 8, stucco(WHITE), tiles, 1., seed=5)
        if ruin: b.litter((16, 18.5, 0), (8, 5.5), 11, stucco(CREAM), tiles, 2.2, seed=7, slabs=2, beams=3); b.litter((-20, 18.5, 0), (7, 6), 11, stucco(WHITE), tiles, 2.4, seed=8, slabs=2, beams=3)
    for (a, e, c, d), h in ((T, 48), (F, 38)): b.casts(box(a + .4, e - .4, c + .4, d - .4), (-1, h - down))
    low1, low2 = (3.5 * hurt + 1.5 * ruin, 4 * hurt + 2 * ruin); b.casts_body([[(x, 19., 47.9 - down), (x, 3.1, 63.4 - down - low1), (x, -12.8, 47.9 - down)] for x in (-22.4, -.2)]); b.casts_body([[(x, 1.7 + w_, 38. - down), (x, 1.7 + .01, h - down - low2), (x, 1.7 - .01, h - down - low2), (x, 1.7 - w_, 38. - down)] for x, w_, h in ((0, 16, 59.8), (13, 16, 59.8), (22.8, 16, 44.6 + low2))])
    return b

def fallen01():
    """Of both the front towards the street still stands, with the three arches and the red door in its portal; behind it lies a heap of floors and roofs, the curved gable on top"""
    b = House('cbtownhs01', 'rubble', stucco(WHITE), 'DEBRIS01,LINE04,TRIM', soot=[(-15, 12, 8, 12), (14, 10, 9, 13), (20, -10, 14, 10), (-12, -12, 13, 9), (-22, -2, 9, 9), (2, 0, 9, 12), (8, -14, 17, 7)]); tall, low = openings01(1.); tile = tiles_(rgb(82, 57, 45), 1.75, 2.3, 7, hit=.65); dirty = lambda c: (c.lay(c.all, rgb(150, 128, 106)), c.lay(.6 * cloud(c.P, .5, 4, 2), rgb(84, 66, 52)))
    b.walls(box(*T), (-3, 15.5), 1., tall, [(-22.6, 19, 19, 3), (-5, 19, 14, 2), (-22.6, 0, 9, 6), (-.2, 4, 12, 3), (-9, -12.8, 4, 14)], paint=white_wall, trim=REDDISH, inside=gloom, fine=.7); b.walls(box(*F), (-3, 22.), 1., [q for q in low if q.high < 21], [(22.5, 17.8, 18, 4), (4, 17.8, 14, 3), (-.2, 4, 14, 3), (22.5, 0, 9, 9), (22.5, -14.3, 5, 15), (5, -14.3, 4.5, 15)], paint=cream_wall, trim=rgb(146, 108, 76), inside=gloom, fine=.7)
    b.rooms(box(*T), .4); b.rooms(box(*F), .4); wall = box(*F); b.shutters([b.on_wall(wall, 0, x - F[0], 18.) for x in (18.2, 11.4)], 4.4, 5.8, louvred(BROWN), 1.25, gone=((1, 1),)); portals(b, wall, (0,))
    b.heap((-11, 4, 0), (12, 15), 11, lambda c: b.broken(c, tile), seed=3, n=15, fine=.8); b.heap((11, 4, 0), (12, 14), 12, lambda c: b.broken(c, tile), seed=6, n=15, fine=.8); b.litter((-11, 3, 8), (9, 12), 9, dirty, tile, 2, (1.4, 3.2), 11, 6, 1); b.litter((11, 3, 9), (9, 11), 9, dirty, tile, 2, (1.4, 3.2), 12, 6, 1)
    b.slab_of_roof((-13, 9, 10.), (17, 13), tile, ('x', -20), ('y', 5), ('z', 10)); b.slab_of_roof((-9, -4, 9.6), (14, 9), tile, ('x', 18), ('y', -6), ('z', -12), seed=5); b.slab_of_roof((13, 10, 10.), (15, 11), tile, ('x', -17), ('y', 9), ('z', 14), seed=6)
    b.dormer([put((15.5, -5, 11.), turned(('y', -38), ('x', 9), ('z', -74))) @ put((0, 0, -39))], 7.2, 39., 49.2, 53., .2, .7, tile, stucco(CREAM * .85), (3.2, 43.2, 4.6, burnt_out(3.2, 4.6, 2, 3)), over=.75, out=1., flank=tile, curve=[(8.3, 39.), (6.4, 40.4), (4.6, 43.), (3.75, 46.), (3.6, 49.2)])
    for i, (at, r) in enumerate((((-21, 18, 0), (7, 6)), ((20, 17, 0), (7, 6)), ((23, -6, 0), (4, 7)), ((-4, -14.5, 0), (8, 4)))): b.litter(at, r, 8, dirty, tile, 1.4, seed=20 + i, beams=1)
    b.strewn((-27, 27), (-33, 36), [(*T,), (*F,)], 121, 1.12, seed=3); b.casts(box(T[0] + .4, F[1] - .4, F[2] + .4, F[3] - .4), (-1, 7)); b.casts(box(.3, 21, F[2] + .3, F[2] + 1.6), (6, 17)); return b

# ---------------------------------------------------------------- cbtownhs02
BLACKWOOD, STRAW = rgb(62, 51, 41), rgb(198, 196, 165)
Y, B, U = (-23.4, 10.3, -15.3, 14.5), (10.3, 30.2, -15.3, 14.4), (10.3, 30.2, -17.3, 15.4)                 # the yellow one, the timbered one and its upper floor, which stands out
WOUNDS02 = {
    'whole': {}, 'damaged': dict(walls=[(30.2, -17.3, 5, 37)], yellow={'R': [(-9, 42.5, 5.4, 3.4)], 'L': [(-18.5, 41, 3.6, 2.6)], 'A': []}, timbered={'R': [(22, 54, 5, 3.4)], 'L': [(15, 53, 4.6, 3.)]}, sag=([(-24.3, 0), (-16, 3.4), (-4, 2.4), (10.4, 0)], [(10, 5), (20, 3.6), (30.5, 0)]), burnt=[(-10, -10, 41, 10), (23, -12, 50, 10), (15, 13, 50, 9), (30, -16, 38, 9), (-4, 14, 24, 8), (-23, 8, 18, 8), (26, 15, 22, 8)]),
    'ruin': dict(walls=[(30.2, 15.4, 7, 15), (-12, 14.5, 5, 19), (-23.4, -12, 4.5, 20)], yellow={'L': [(2, 41, 6, 4), (-7, 46, 4, 2.6)], 'R': [(-7, 41.5, 7, 4.4)], 'bites': [(-12, .35, 49.7, 6)]}, timbered={'R': [(25, 52, 5, 4)], 'L': [(22, 55, 5, 3.4)], 'bites': [(23, 0, 60.2, 6), (30.3, 17, 45, 6)]}, down=(7.6, 11.), sag=([(-24.3, 0), (-15, 4), (-2, 3), (10.4, 1)], [(10, 7), (20, 7.5), (30.5, 4.5)]), burnt=[(22, 0, 46, 14), (28, 13, 26, 11), (20, -16, 30, 11), (-8, 2, 39, 12), (-12, 14, 22, 10), (-23, -9, 18, 10), (2, -15, 14, 9), (27, -6, 12, 9), (14, -16, 12, 7)])}

# The windows of the yellow one: (side, along X or Y, height)
YELLOW = [(s, x, z) for s, rows in ((0, ((30.4, (-20., -15.6, -11.2, -2.2, 2.2, 6.6)), (22.8, (-15.6, -11.2, -2.2, 2.2, 6.6)), (15.2, (-20., -15.6, -11.2, -2.2, 2.2, 6.6)), (5.8, (-18.5, -13., 2., 6.6)))), (2, ((30.4, (-20., -15.6, -11.2, -2.2, 2.2, 6.6)), (22.8, (-20., -15.6, -11.2, -2.2, 2.2, 6.6)), (15.2, (-20., -15.6, -11.2, -2.2, 2.2, 6.6)), (5.8, (-18.5, -12., -3., 3.5)))), (3, ((30.4, (10., 3.4, -3.6, -10.2)), (22.8, (10., 3.4, -3.6, -10.2)), (15.2, (10., 3.4, -3.6, -10.2)), (5.8, (8., -8.))))) for z, xs in rows for x in xs]
def panes02(lost=0.):
    g = np.random.default_rng(9); pale, wood = casement(2.9, 4.2, 2, 3), casement(2.9, 4.6, 2, 3); dead = lambda w, h, q: burnt_out(w, h) if g.uniform() < lost else q
    timbered = [(0, 15.4, 2.9, 17.4), (0, 25., 2.9, 17.4), (0, 21.8, 2.9, 17.4), (0, 15.4, 2.9, 6.6), (0, 14.6, 2.9, 27.6), (0, 24.6, 2.9, 27.6), (2, 14.4, 2.9, 27.6), (2, 18., 2.9, 27.6), (2, 25.4, 2.9, 27.6), (2, 15., 2.9, 17.4), (2, 22., 2.9, 17.4), (2, 25.6, 2.9, 17.4), (2, 15., 2.9, 6.6), (2, 22., 2.9, 6.6), (2, 25.6, 2.9, 6.6)] + [(1, y, 2.9, z) for z in (27.6, 17.4, 6.6) for y in (10.4, 1.4, -2.2, -11.)]
    upper = [(s, x, 2.9, 38.9) for s in (0, 2) for x in (15., 22.2, 25.8)] + [(1, y, 2.9, 38.9) for y in (11., 1.4, -2.2, -12.6)] + [(3, y, 2.9, 38.9) for y in (11.6, -13.)]; way = lambda q, s, u: {0: u - q[0], 1: u - q[2], 2: q[1] - u, 3: q[3] - u}[s]
    return ([hole(s, way(Y, s, u), 2.9, z, 4.2, dead(2.9, 4.2, pale), .45, frame=.4) for s, u, z in YELLOW] + [hole(0, way(Y, 0, -5.4), 3.8, 4.6, 9., entrance02, 1., frame=.9)], [hole(s, way(B, s, u), w, z, 4.6, dead(w, 4.6, wood), .4) for s, u, w, z in timbered] + [hole(0, way(B, 0, 23.9), 3.4, 4.3, 8.4, entrance, 1.2)], [hole(s, way(U, s, u), w, z, 4.6, dead(w, 4.6, wood), .4) for s, u, w, z in upper])
def entrance02(c, u, v): c.lay(c.all, rgb(48, 44, 38), .6); a = np.abs(u - 1.9); c.col = c.col * (1 + .25 * step(.4, .7, np.abs(a - .95)))[:, None]; c.lay(step(6.9, 7.2, v), rgb(74, 78, 84))
def yellow_wall(c):
    """Straw yellow, a narrow cornice over the ground floor, and over the windows a painted wreath where the old house had its name"""
    stucco(STRAW, foot=rgb(172, 164, 146), top=33, stain=.4, foot_high=1.8)(c); weathered(c, [(side, u, z - 2.5, 1.7) for side, u, z in YELLOW], 10.); c.lay(band(10.3, 11.1, c.z, .12), rgb(196, 176, 128)); c.lay(band(10.0, 10.35, c.z, .1) * .6, rgb(96, 84, 64)); right = c.N[:, 1] < -.5; q = np.hypot(c.x + 6.7, c.z - 26.6); c.lay(right * .6 * band(1.2, 1.8, q, .15), rgb(160, 104, 62)); c.lay(right * .5 * step(.9, .5, q), rgb(186, 142, 70)); reveal(c) and np.multiply(c.col, .74, out=c.col)
def timbered02(plan, rows, floors, foot=None):
    way = {}
    for q in rows: way.setdefault(q.side, []).append((q.at, q.wide, (q.low + q.high) / 2, q.high - q.low))
    P = flatly(plan); return framed(sides_of(plan, {i: framing(np.linalg.norm(P[(i + 1) % 4] - P[i]), floors, [q for q in way.get(i, []) if q[3] < 8], posts={1: (4.4, 25.4), 3: (1.9, 9., 12., 21.4, 24.4, 31.)}.get(i, (np.linalg.norm(P[(i + 1) % 4] - P[i]) * .5,))) for i in range(4)}), stucco(rgb(236, 232, 226), seed=8), BLACKWOOD, foot)

def town02(state):
    if state == 'rubble': return fallen02()
    w = WOUNDS02[state]; hurt, ruin = state != 'whole', state == 'ruin'; tile = tiles_(rgb(96, 61, 58), 1.75, 2.2, seed=8, hit={'damaged': .45, 'ruin': .7}.get(state, 0.)); b = House('cbtownhs02', state, stucco(STRAW), {'damaged': 'DEBRIS01', 'ruin': 'DEBRIS01,DEBRIS02,FLOOR,FLOOR01,FLOOR03,TOWN HOUSE2_D,TOWN HOUSE2_D01,TRANPSWALL3,TRANSPWALL2'}.get(state, ''), 'SNDBG03,SNDBG04,SNDBG05,SNDBG1', soot=w.get('burnt', ())); bites = w.get('walls', ()); inner = dict(low=99) if not hurt else dict(inside=gloom); d1, d2 = w.get('down', (0., 0.)); fall1, fall2 = put((0, 0, -d1)), put((0, 0, -d2))          # in the ruin one storey of each is crushed
    pale, wood, top = panes02({'damaged': .3, 'ruin': .7}.get(state, 0.)); pale, wood = [q for q in pale if q.high < 33.5 - d1], [q for q in wood if q.high < 33.3 - d2]; floors = [z for z in (1., 11.8, 22.6, 33.2) if z < 33.6 - d2]
    b.walls(box(*Y), (-3, 34. - d1), 1., pale, bites, paint=yellow_wall, trim=rgb(236, 226, 204), fine=.6, **inner); b.walls(box(*B), (-3, 33.8 - d2), 1., wood, bites, paint=timbered02(box(*B), wood, floors, lambda c: c.lay(step(1.1, .9, c.c), STONE)), fine=.95, **inner); b.on('body', lean=fall2); b.walls(box(*U), (33.4, 44.8), 1., top, [(*q[:3], q[3] + d2) for q in bites if q[3] + d2 < 44], paint=timbered02(box(*U), top, (34., 44.3)), fine=.95, **inner)
    # The beam on which the upper floor stands, and its brackets
    beam = lambda c: (c.lay(c.all, BLACKWOOD * 1.15), c.lay(.3 * cloud(c.P, .5, 3, 2), BLACKWOOD * .7))
    for s in (1, -1):
        y = {1: U[3], -1: U[2]}[s]
        b.box((U[0], U[1] + .2), sorted((y - s * 2.2, y + s * .25)), (32.5, 33.7), beam, w=.12, fine=.6)
        for x in (11.2, 20.3, 29.5): b.bar((x - .4, y - s * (2. if s < 0 else 1.), 28.6), (x - .4, y - s * .3, 33), [(-.4, -.4), (.4, -.4), (.4, .4), (-.4, .4)], beam, w=0, fine=.5)
    # The roofs
    b.on('body', lean=fall1); since = b.now(); at = b.roofing((-24.2, 10.4), (-14.9, 15.6), (34.5, 49.7), tile, (7.9, 0), (2.4, 1.1), w.get('yellow', {})); loose = {'whole': {}, 'damaged': {(-14.7, 'R'): (-11, 5), (.6, 'L'): (9, 4)}, 'ruin': {(-14.7, 'R'): (-16, 8), (.6, 'L'): (13, 6), (-14.7, 'L'): (10, 4)}}[state]; cream = stucco(STRAW); b.dormer([b.crooked(at(x, 35.6, k), 35.6, ('x', loose[x, k][0]), ('y', loose[x, k][1]), down=.5) if (x, k) in loose else at(x, 35.6, k) for x in (-14.7, .6) for k in 'LR'], 5.9, 35.4, 40.2, 43., 0, at.slant, tile, cream, (4., 37.7, 3.7, casement(4., 3.7, 3, 2)), out=.6, over=.7)
    if hurt: b.sag(since, w['sag'][0], 34.5, 49.7)
    b.on('body', lean=fall2); since = b.now(); at = b.roofing((10.1, 30.4), (-17, 17), (45.1, 60.2), tile, (0, 0), (2.7, 1.1), w.get('timbered', {})); gone = {'whole': (), 'damaged': ((24.7, 'R'),), 'ruin': ((24.7, 'R'), (15.2, 'L'))}[state]; b.shed([b.crooked(at(x, 46.8, k), 46.8, ('x', 12 if k == 'L' else -10), ('y', 4)) if hurt and x > 20 or ruin else at(x, 46.8, k) for x in (15.2, 24.7) for k in 'LR' if (x, k) not in gone], 4.9, 46.7, 49.3, .38, at.slant, tile, lambda c: c.lay(c.all, BLACKWOOD), (4.2, 48.1, 2.2, casement(4.2, 2.2, 3, 2)), over=.5, out=.6)
    hung = tiles_(tile.base * .97, 1.75, 2.2, 9, flat=True, snow=.62, hit=tile.hit * .7); bite = [(30.25, 0, 60, 6)] if ruin else (); b.slope([(30.25, -17.6, 44.4), (30.25, 17.6, 44.4), (30.25, 0, 59.6)], hung, fine=.9, bites=bite, snowy=True); b.slope([(10.2, 17.6, 44.4), (10.2, -17.6, 44.4), (10.2, 0, 59.6)], hung, fine=.7, snowy=True)
    if hurt: b.sag(since, w['sag'][1], 45.1, 60.2)
    b.on('body')
    # The front door in its pale frame, and the steps of both
    door = b.on_wall(box(*B), 0, 23.9 - B[0], 0); pale_ = rgb(226, 218, 202); [b.share(solid([[(x - .5, y, -.2), (x + .5, y, -.2), (x + .5, y, .8), (x - .5, y, .8)] for y in (-1, 8.8)], .15), pale_, [door]) for x in (-2.2, 2.2)]; b.share(solid([[(x, y, z) for x, y in ((-2.8, 8.7), (2.8, 8.7), (2., 9.9), (-2., 9.9))] for z in (-.1, .95)], .15), pale_, [door]); b.share(solid([[(-2.9, y, z), (2.9, y, z), (2.9, y, -.3), (-2.9, y, -.3)] for y, z in ((-3, 2.2), (.45, 2.2))], .2), STONE, [door, b.on_wall(box(*Y), 0, -5.4 - Y[0], 0)], fine=.6)
    if hurt:
        b.rooms(box(*Y), .4, 10.3, 18.9, 26 - .4 * d1, less=1.6); b.rooms(box(*B), .4, 11.8, 22., less=1.6); b.rooms(box(*U), 34 - d2, 44 - d2, less=1.6); tiles = tiles_(tile.base * .8, 1.75, 2.2, 7, hit=.4); white = stucco(rgb(190, 180, 168))
        b.strewn((-38, 37), (-35, 33), [Y, U], 140 if ruin else 90, 1.12, seed=2); b.litter((29.5, -17, 0), (6, 5), 11, white, tiles, 2., seed=2); b.litter((-14, -16, 0), (6.5, 4), 8, stucco(STRAW * .8), tiles, 1., seed=5)
        if ruin: b.litter((29, 14, 0), (7, 7), 12, white, tiles, 2.6, seed=7, slabs=2, beams=4); b.litter((-12, 16, 0), (8, 4.5), 10, stucco(STRAW * .8), tiles, 1.8, seed=8, slabs=2)
    for q, h in ((Y, 33.5 - d1), (B, 33.5 - d2), (U, 44 - d2)): b.casts(box(q[0] + .4, q[1] - .4, q[2] + .4, q[3] - .4), (-1 if q is not U else 33 - d2, h))
    l1, l2 = (3 * hurt + ruin, 4 * hurt + 3 * ruin); b.casts_body([[(x, 15, 33.5 - d1), (x, .35, h - d1), (x, -14, 33.5 - d1)] for x, h in ((-23, 35), (-16, 48.8 - l1), (10.3, 48.8 - l1))]); b.casts_body([[(x, 17, 44 - d2), (x, 0, 59.3 - d2 - l2), (x, -17, 44 - d2)] for x in (10.4, 30.1)]); return b

def fallen02():
    """Of each the ground floor is left, and on it lies its roof with its dormers, torn open and sunk over brown rubble"""
    bites = [(-23.4, 14.5, 9, 3), (10.3, -15.3, 7, 2), (30.2, 2, 8, 3), (4, 14.5, 7, 4)]; b = House('cbtownhs02', 'rubble', stucco(STRAW), 'DEBRIS01,DEBRIS02,DEBRIS03,TOWN HOUSE2,TOWN HOUSE2_D', soot=[(-14, 9, 14, 11), (20, 8, 16, 11), (22, -10, 16, 11), (-8, -8, 15, 12), (-23, -4, 9, 8), (6, 2, 14, 10), (-2, -15, 8, 7), (26, -15, 9, 7)]); pale, wood, _ = panes02(1.); tile = tiles_(rgb(90, 57, 54), 1.75, 2.2, 7, hit=.75); white = stucco(rgb(180, 168, 154))
    b.walls(box(*Y), (-3, 9.8), 1., pale, bites, paint=yellow_wall, trim=rgb(226, 216, 194), inside=gloom, fine=.7); b.walls(box(*B), (-3, 11.), 1., wood, bites, paint=timbered02(box(*B), wood, (1., 10.6)), inside=gloom, fine=.9); b.rooms(box(*Y), .4); b.rooms(box(*B), .4)
    b.heap((6, 0, 0), (13, 13), 12, lambda c: b.broken(c, tile), seed=4, n=15, fine=.8); b.heap((24, -7, 0), (10, 11), 10, lambda c: b.broken(c, tile), seed=6, n=14, fine=.8)
    since = b.now(); at = b.roofing((-24.2, 9.6), (-14.9, 15.1), (10.6, 23.6), tile, (7.9, 0), (2., 1.), {'R': [(-10, 19, 6, 4), (4, 16, 5, 4)], 'L': [(-4, 18, 6, 4)], 'bites': [(4, 0, 23.6, 8)]}); b.dormer([b.crooked(at(x, 11.7, k), 11.7, ('x', a), ('y', e)) for x, k, a, e in ((-14.7, 'R', -9, 5), (-1, 'R', 13, 6), (-13, 'L', 10, 4))], 5.9, 11.5, 16.3, 19.1, 0, at.slant, tile, stucco(STRAW * .9), (4., 13.8, 3.7, burnt_out(4., 3.7, 3, 2)), out=.6, over=.7); b.sag(since, [(-24.3, 0), (-12, 3), (3, 9), (10.4, 7)], 10.6, 23.6)
    since = b.now(); b.roofing((10.4, 30.3), (-15, 14.6), (11.6, 25.), tile, (0, 0), (2.2, 1.), {'R': [(22, 18, 6.5, 4.6)], 'L': [(15, 19, 5, 4)], 'bites': [(23, 0, 25, 8), (30.3, 14, 12, 6)]}); b.slope([(30.2, -15, 11.2), (30.2, 14.6, 11.2), (30.2, -.2, 24.4)], tiles_(tile.base * .97, 1.75, 2.2, 9, flat=True, snow=.62, hit=.6), fine=.9, bites=[(30.2, 4, 21, 5)], snowy=True); b.sag(since, [(10, 3), (22, 7), (30.5, 3.5)], 11.6, 25.)
    b.litter((6, -1, 9), (8, 10), 9, white, tile, 2, (1.4, 3.2), 11, 7, 1)
    for i, (at_, r) in enumerate((((-22, 14, 0), (7, 6)), ((30, 3, 0), (5, 8)), ((8, -16, 0), (8, 4)), ((4, 15, 0), (7, 4)))): b.litter(at_, r, 8, white if at_[0] > 10 else stucco(STRAW * .8), tile, 1.5, seed=20 + i, beams=2)
    b.strewn((-38, 37), (-35, 36), [Y, U], 140, 1.12, seed=4); b.casts(box(Y[0] + .4, B[1] - .4, Y[2] + .4, B[3] - .4), (-1, 9)); b.casts_body([[(x, 14, 10), (x, 0, h), (x, -14, 10)] for x, h in ((-20, 16), (-12, 19), (6, 13), (12, 20), (29, 19))]); return b

@seasons
def make(house, state): return {'cbtownhs01': town01, 'cbtownhs02': town02}[house](state)
