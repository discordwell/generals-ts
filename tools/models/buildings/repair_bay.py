# The repair bay of the maps: a garage of grey brick under blue tiles, over its gate a yellow board with a wrench in a frame of the army's colour, and before it a long plate with warning stripes on which whoever holds it has his vehicles mended.
from buildings.tech_parts import *

REPLACES = {'whole': ['zbrprbay', 'zbrprbay_n', 'zbrprbay_s'], 'damaged': ['zbrprbay_d', 'zbrprbay_ds', 'zbrprbay_dsn'], 'ruin': ['zbrprbay_e', 'zbrprbay_es']}
# The wire of the yard, which is no solid part
HIDDEN = {'whole': 'FENCE BOX02GB', 'damaged': 'BOX02GB', 'ruin': 'BOX02GB'}
PLATE, BRICK, SLATE, TAR, YELLOW = rgb(148, 141, 125), rgb(160, 144, 124), rgb(84, 100, 96), rgb(77, 73, 73), rgb(222, 196, 52)
HALL, BACK = (-30, 12.6, -16.4, 18.8), [(-16.6, -10.6), (-16.6, 12.), (-31.5, 12.), (-40, 6), (-40, -4.6), (-31.5, -10.6)]
CRATER = {'whole': [], 'damaged': [(33, 3, 8, 7), (48, -9, 5, 4)], 'ruin': [(32, 2, 11, 9), (47, -9, 8, 7), (23, 15, 6, 6), (54, 14, 6, 6), (-46, 20, 5, 5)]}
BITES = {'whole': [], 'damaged': [], 'ruin': [(-24, 18.8, 8, 9)]}
HOLES = {'whole': [], 'damaged': [], 'ruin': [(3, 3, (7, 5.5))]}
BURNT = {'whole': [], 'damaged': [(5, -17, 14, 9), (4, -9, 23, 9), (-30, -8, 29, 7)], 'ruin': [(6, -17, 12, 13), (3, -6, 23, 13), (-29, 3, 29, 9), (-24, 20, 12, 9), (14, 16, 10, 6)]}

def plate(holes):
    def paint(c):
        """Worn concrete, black marks of tyres down its middle, a row of slanting yellow stripes along each side"""
        stained(PLATE, (14.6, 60), 4)(c); flat, x, y = c.N[:, 2] > .7, c.x, c.y - 4; old = step(.3, .46, cloud(c.P, .45, 12, 3)) * flat
        for s in (1, -1): d = np.abs(y - s * 13.4); c.lay(.92 * old * step(2.1, 1.9, d) * (x > 14.5) * (x < 61.5) * (((x + s * (y - s * 13.4) * 1.1) % 7.4) < 4.), YELLOW * .98); c.lay(.5 * old * step(2.1, 1.9, d) * (x < -41) * (((x + y) % 7.4) < 4), YELLOW * .94)
        c.lay(.5 * flat * (x > 10) * np.maximum(step(2.6, 1., np.abs(y - 5.2)), step(2.6, 1., np.abs(y + 5.2))) * (.55 + .45 * ridges(x, 1.9)) * step(.3, .6, cloud(c.P * V(.3, 1, 1), .4, 8, 3)), rgb(96, 88, 74)); c.lay(.35 * flat * step(.5, .7, cloud(c.P, .16, 15, 3)), rgb(120, 104, 78))
        for i, (u, v, p, q) in enumerate(holes):
            a, b_ = (x - u) / p, (c.y - v) / q; r = np.hypot(a, b_); w = np.arctan2(b_, a); ray = np.abs(((w * 6 / 2 / np.pi + 1.5 * (cloud(c.P, .35, i, 2) - .5)) % 1) - .5); c.lay(.85 * flat * step(.05 + .02 / np.maximum(r, .1), .0, ray) * step(2.1, .5, r), PLATE * .3); n = .5 * (cloud(c.P, .4, 20 + i, 3) - .5); c.lay(flat * step(.6, .3, r + n), rgb(60, 54, 46)); c.lay(.7 * flat * band(.45, .74, r + n, .1), PLATE * 1.14)
        c.bare = np.maximum(c.bare, .7 * flat); scorched(c, [(u, v, p * 1.3, q * 1.3) for u, v, p, q in holes], .6 if len(holes) < 3 else .3); c.col = c.col * (1.12 if len(holes) > 2 else 1.); blown(c, np.minimum.reduce([c.x + 52.5, 62.5 - c.x, 1.4 * (c.y + 20.4), 1.4 * (28.8 - c.y)]), .75 if not holes else .42, 11.)
    return paint
def wall_skin(c): bricks(BRICK, (4.2, 2.1), 5)(c); blotch(c, 1.12, .86, .12, 4); c.lay(.35 * step(8, 1, c.z + 4 * (cloud(c.P, .3, 4, 2) - .5)) * (np.abs(c.N[:, 2]) < .5), BRICK * .62); streaks(c, 21, .25, seed=6)
def cracked(c): wall_skin(c); c.lay(.85 * step(.014, .005, np.abs(cloud(c.P * V(1, 1, .5), .11, 27, 3) - .5)), rgb(34, 30, 28))
def slates(snow):
    """Dark tiles in rows, each with a shade below it, no two alike; snow lies on them, `snow` of it, and slides from their lowest row"""
    def paint(c):
        row = np.floor(c.s / 1.9); t = c.t / 2. + .5 * (row % 2); n = np.floor(t); q = men.noise(np.c_[n, row, n * 0] * 1., 1.37, 6); up = c.s / 1.9 - row; c.lay(c.all, SLATE * (.58 + .95 * q)[:, None]); c.lay(.5 * step(.5, .95, up), rgb(150, 160, 150) * (.6 + .5 * q)[:, None]); c.lay(.85 * step(.26, .1, up), rgb(26, 32, 32)); c.lay(.7 * step(.14, .05, np.minimum(t - n, 1 - t + n)), rgb(30, 36, 36)); c.rough[:] = .8; c.lies += .25 * (cloud(c.P, .09, 73, 2) - .5) - (1 - snow) - .25 * step(2.4, 1.2, c.s - c.s.min())
    return paint
def tar(snow):
    """Roofing felt with its seams; snow in large soft heaps, as much as `snow` says, and dark felt between them"""
    def paint(c): concrete(TAR, (8.5, 8.5), None, 8)(c); c.lay(.25 * step(.5, .68, cloud(c.P, .16, 4, 3)), TAR * 1.35); c.lies += .3 + snow * step(.48, .7, cloud(c.P, .1, 74, 3) + .22 * step(5, 1, np.abs(c.edge - 1))) - 1.
    return paint
def wrench(hit):
    def paint(c):
        """A black wrench, open at both ends, lying a little askew on a yellow board with a dark rim"""
        c.lay(c.all, rgb(226, 204, 58)); blotch(c, 1.06, .9, .2); a = math.radians(-9); u, v = c.b * math.cos(a) + c.c * math.sin(a), -c.b * math.sin(a) + c.c * math.cos(a); on = np.abs(c.LN[:, 0]) > .8; shape = step(.15, -.15, np.maximum(np.abs(v) - 1.25, np.abs(u) - 8.6))
        for s in (1, -1): p, q = (u - s * 9.8), v; jaw = np.hypot(p, q) - 3.7; slot = np.maximum(np.abs(q * .92 + s * p * -.38) - 1.25, -(s * p * .92 + q * .38 + .6)); shape = np.maximum(shape, step(.15, -.15, np.maximum(jaw, -slot)))
        c.lay(on * shape, rgb(26, 26, 24)); c.lay(on * step(.9, .7, np.minimum(15.2 - np.abs(c.b), 5.1 - np.abs(c.c))), rgb(40, 38, 32)); c.lies -= on * 1.
        if hit: c.lay(.8 * on * step(.45, .62, cloud(c.L, .18, 7, 3)), rgb(44, 38, 32)); c.lay(on * (np.hypot(c.b - 5.5, c.c + .6) < 1.9 + .7 * np.sin(5 * np.arctan2(c.c + .6, c.b - 5.5))), rgb(20, 18, 16))
        c.glow = c.glow + c.col * (.42 * on)[:, None]
    return paint
def tyres(b, x, y, n, turn=None): M = put((x, y, 1.9), turn); [b.round([(i * 1.75, 1.5), (i * 1.75 + .05, 2.5), (i * 1.75 + .45, 2.9), (i * 1.75 + 1.25, 2.9), (i * 1.75 + 1.65, 2.5), (i * 1.75 + 1.7, 1.5)], M @ put((.15 * (i % 2), .12 * (i % 3), 0), UP), lambda c: (c.lay(c.all, rgb(52, 50, 48)), c.lay(.6 * band(1.5, 1.9, np.hypot(c.b, c.c)), YELLOW * .8)), 14, w=.1) for i in range(n)]; b.round([(n * 1.75 - .8, 0), (n * 1.75 - .8, 1.7)], M @ put((0, 0, 0), UP) @ np.diag([1, 1, -1, 1.]), YELLOW * .85, 12, w=0)

def make(state='whole'):
    hurt, ruin = state != 'whole', state == 'ruin'; tiles_, felt = (slates(.85), tar(.5)) if not hurt else (slates(.55), tar(.2)); b = Building(cracked if hurt else wall_skin, state, HIDDEN[state].split(), pages=2); b.soot = BURNT[state]; b.look |= {'whole': dict(bright=.95), 'damaged': dict(bright=.83, dusty=.4), 'ruin': dict(bright=.76, dusty=.4)}[state]; x0, x1, y0, y1 = HALL; bites, holes = BITES[state], HOLES[state]; ends = dict(inside=rgb(92, 84, 80))
    b.hull([(-54.2, 0), (-54.2, -3), (63.5, -3), (63.5, .1), (52.5, 1.9), (-52.5, 1.9)], (-20.4, 28.8), plate(CRATER[state]), fine=1.1); [b.chunks((x, y, 1.9), (p, q), 8 + 4 * ruin, (.9, 2.6), stained(PLATE * .9, None), seed=i + 3) for i, (x, y, p, q) in enumerate(CRATER[state])]
    # The hall with its open gate towards X, dark inside, and the higher part behind it
    gate = opening(1, 17.6, 25.8, 2., 19.4, fill=None, deep=1.2); side = door(0, 22, 5.4, 2, 12.4, rgb(122, 134, 138), frame=.6); b.walls(box(x0, x1, y0, y1), (-1, 21.4), 1.4, [gate] + ([side] if not ruin else []) + [door(2, 28, 5.4, 2, 12.4, rgb(122, 134, 138), frame=.6), window(0, 9.5, 5, 9, 13.5, (2, 1), True, frame=.5), window(2, 12, 5, 9, 13.5, (2, 1), True, frame=.5)], bites, low=1.9, trim=rgb(176, 168, 152), **ends)
    b.floor(box(x0 + 1.4, x1 - .2, y0 + 1.4, y1 - 1.4), 2., lambda c: (c.lay(c.all, rgb(150, 140, 116)), c.lay(.8 * band(-.35, .35, np.abs(c.y - 1.2) - 9), YELLOW * .7), c.lay(.6 * step(9, -10, c.x), rgb(40, 36, 34)))); b.box((-1, 3), (-7, 9), (15.5, 17.2), metal(rgb(128, 148, 112))); b.rods([((1, y, 17), (1, y, 21)) for y in (-4, 6)], .3, IRON)
    b.roof(box(x0, x1, y0, y1), 21.2, .9, .9, .5, [q[:3] for q in bites], [ragged(u, v, r, 3 + i) for i, (u, v, r) in enumerate(holes)], paint=felt, edge=rgb(118, 128, 134)); eave = [(0, 0), (4.6, -2.6), (4.6, -3.3), (0, -1.4)]
    for s, y, parts in ((-1, y0 + .7, {'whole': [(-31, 15)], 'damaged': [(-31, 15)], 'ruin': [(-31, -2)]}[state]), (1, y1 - .6, {'whole': [(-31, 15)], 'damaged': [(-31, 15)], 'ruin': [(-14, 15)]}[state])):
        for a, e in parts: b.bar((a, y, 23.1), (e, y, 23.1), [(s * q, z) for q, z in eave], tiles_)
    high = [q for q in BITES[state] if q[0] < -18]; b.walls(BACK, (1, 26.6), 1.2, [window(0, 9, 4.4, 22.9, 25.2, (2, 1), True, frame=.4), window(0, 15.5, 4.4, 22.9, 25.2, (2, 1), True, frame=.4), door(3, 5.4, 5, 2, 12, rgb(112, 130, 140), frame=.6)], paint=wall_skin, trim=rgb(214, 208, 190), **ends); out = np.array([(-16.6, -13.5), (-16.6, 15.), (-34, 15), (-43.6, 7), (-43.6, -5.6), (-34, -13.5)]); inn = np.array([(-16.6, -8.), (-16.6, 9.6), (-33, 9.6), (-39.3, 4), (-39.3, -2.6), (-33, -8)])
    for i in range(1, 6):                                                # the tiled slope round the higher roof
        a, e, f, g = out[i], out[(i + 1) % 6], inn[(i + 1) % 6], inn[i]
        if ruin and i == 1: continue
        net = np.array([[(*(a + (e - a) * t) * 1., 25.6) for t in np.linspace(0, 1, 5)], [(*(g + (f - g) * t) * 1., 28.9) for t in np.linspace(0, 1, 5)]]); n = unit(np.cross(net[0, -1] - net[0, 0], net[1, 0] - net[0, 0])); n = n * np.sign(n[2]); b.add([grid(net, np.broadcast_to(n, net.shape))], tiles_); low = net * 1.; low[1] = net[0] - V(0, 0, .8); m = unit(V(*(a + e) / 2 + V(28, -1), 0)); b.add([grid(low, np.broadcast_to(m, low.shape))], SLATE * .7, fine=.7)
    b.stack(inn, [(28, 0), (28.9, 0)], felt, w=.15) if not ruin else (b.floor(inn * .97 - V(.8, 0), 26.4, rgb(52, 46, 42)), b.bar((-38, 1, 28.6), (-19, 1, 28.6), [(-8.6, .2), (-1, .2), (-1, -.5), (-8.6, -.5)], felt), b.bar((-38, 8.8, 24), (-18, 5.6, 28.2), [(-3.8, 0), (3.8, 0), (3.8, .7), (-3.8, .7)], felt), b.chunks((-29, 7, 26.4), (7, 3), 10, (1, 2.6), tiles_))
    b.rods([((-24, y, 28.6), (-24, y, 31.8)) for y in (-3,)], .3, IRON)
    # On the roof: a pale yellow case, a green box, their pipe
    if not ruin: b.box((-9.3, 1.3), (-9, -3.4), (22., 25.4), lambda c: (metal(rgb(206, 198, 118), rust=.3)(c), joints(c, (3.4, c.a, 0), dark=.2)), top=.5); b.box((-9., -5.), (-1, 9.8), (22., 24.6), lambda c: (metal(rgb(70, 104, 66))(c), joints(c, (2.6, c.b, 0), dark=.3)), top=.3); b.pipe([(-7, -3.6, 23), (-7, -.8, 23)], .6, rgb(104, 104, 100))
    else: b.box((-14, -10.), (-11, -1), (22., 24.6), metal(rgb(66, 92, 62), rust=.5), top=.3)
    # The board over the gate, in a frame of the army's colour
    b.on('body', lean={'whole': None, 'damaged': put((13, 0, 23), turned(('x', -4))) @ put((-13, 0, -23.2)), 'ruin': put((14, 2, 20.5), turned(('y', 17), ('x', -13))) @ put((-13, 0, -23.2))}[state]); lean = b.lean
    b.box((12.5, 13.3), (-15.6, 15.6), (23.9, 34.7), wrench(hurt), fine=1.7, w=.1); b.on('HOUSECOLOR01', lean=lean); [b.box((12.4, 13.5), (-17, 17), z, army, w=.15) for z in ((22.9, 23.7), (34.9, 35.7))]; [b.box((12.4, 13.5), y, (23.6, 35), army, w=.15) for y in ((-17, -16.2), (16.2, 17))]; b.on('body', lean=lean); b.box((12.35, 13.1), (-16.3, 16.3), (23.6, 35), rgb(58, 54, 46), w=.1); b.on('body')
    ruin or b.rods([((2.2, y, 22.2), (12.6, y, 29.2 if not hurt else 28.6)) for y in (-8.4, 8.4)], .55, IRON * .7, 4); b.rods([((x1 - .6, y, 20), (x1 - .2, y, 24)) for y in (-12, 12)], .5, IRON * .7, 4)
    # Tyres by the gate, crates behind and beside, a yard of wire, the pole
    tyres(b, 4.2, 24.2, 4 if not ruin else 2); tyres(b, 10.6, 24.4, 3); ruin and tyres(b, 17.5, 24, 1); wood, green = rgb(150, 128, 82), rgb(58, 96, 74)
    for x, y, z, t, s, p in ((-2.6, -29.7, -.2, 2, (11.4, 6, 4.2), wood), (7.6, -29, -.2, -3, (10, 5.8, 4.2), wood), (3., -29.5, 4., 5, (10.2, 5.4, 4), wood), (28, -29.2, -.2, 9, (8.2, 5, 1.9), green), (27.8, -29.4, 1.7, -12, (7.2, 4.8, 1.9), green), (-47, 10.2, 1.8, 6, (5.6, 5.6, 5.2), wood), (-46.6, 1.6, 1.8, -4, (5.6, 7.6, 5.2), wood), (-46., -5.6, 1.8, 3, (5.6, 5.4, 4.6), wood), (-46.8, 6, 7, 20, (4.8, 4.8, 4), wood)):
        tip = hurt and z > 3; b.crate((x, y, z) if not tip else (x + 1, y - 6.5 * (x > 0) + 1, .3 + 1.8 * (x < 0)), turn=t + 25 * tip, size=s, paint=p)
    b.box((20.9, 28.2), (-41.5, -36.2), (-.5, 1.5), lambda c: (fabric(rgb(128, 152, 112))(c), blotch(c, 1.15, .85, .4)), top=.9, turn=turned(('z', 8))); wire_ = lambda *path: b.fence([(*p, 1.9) for p in path], 14.6, 7.4, rgb(150, 152, 150))
    wire_((-30.5, -17.6), (-51.6, -17.6), (-51.6, 4)) if not ruin else wire_((-36, -17.6), (-51.6, -17.6)); wire_((-51.6, 4), (-51.6, 17.4), (-30.5, 17.4)) if not hurt else wire_((-44, 17.4), (-30.5, 17.4))
    b.box((-46.4, -42.2), (21.9, 26.1), (.5, 6.9), stained(PLATE * .92, None), top=.3); b.tube([(-44.3, 24, 6), (-44.3, 24, 43)], .4, rgb(112, 112, 112), 6); b.box((22, 27), (21.6, 26.4), (1.5, 2.1), lambda c: (metal(rgb(112, 112, 104))(c), c.lay(step(.7, .9, c.edge) * (ridges(c.x, 1.2) > .6), DARK)), w=.1)
    if hurt: b.chunks((2, -19, .5), (13, 3), 8 + 14 * ruin, (1.1, 2.6), tiles_, seed=5, high=.3)
    if ruin: mound(b, (2, -5, 2), (9, 8), 3.4, rgb(104, 94, 86), seed=4); mound(b, (-24, 22.5, 1.8), (7, 3.4), 2, rgb(116, 104, 96), seed=6); b.chunks((-24, 23, 2), (9, 4.4), 20, (1., 2.9), bricks(BRICK * 1.05), high=1.8, seed=9); b.chunks((18, 0, 1.9), (8, 12), 14, (1., 2.6), tiles_, seed=12); b.bar((4, -2, 20.5), (-4, 1, 5), [(-4, -.3), (4, -.3), (4, .3), (-4, .3)], felt)
    hurt and sooted(b, .15 if not ruin else .27, 8)
    b.casts(box(-53, 53, -19.5, 28), (-2, 1.4)); b.casts(box(x0 + .8, x1 - 6, y0 + .8, y1 - .8), (1, 21)); b.casts(box(x1 - 7, x1 - .8, 14.5, y1 - .8), (1, 21)); b.casts(box(x1 - 7, x1 - .8, y0 + .8, -12), (1, 21)); b.casts(box(x0 + .8, x1 - .6, y0 + .8, y1 - .8), (19.8, 22)) if not ruin else None; b.casts([(x * .97 - 1, y * .95) for x, y in BACK], (1, 28)); hurt or b.casts(box(12.7, 13.1, -16.4, 16.4), (22, 35.2)); b.casts(box(-44.6, -44, 23.7, 24.3), (4, 42)); return b
