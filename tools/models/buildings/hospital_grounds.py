# The ground round the hospital of the maps: lawns between ways of large pale flags, a drive that loops round a green island with a fountain and a golden family on it, and behind a paved court with a low pump house. Units drive over it.
from buildings.tech_parts import *

REPLACES = {'whole': ['zbhospibib', 'zbhospibib_s'], 'damaged': ['zbhospibib_d', 'zbhospibib_ds'], 'ruin': ['zbhospibib_e', 'zbhospibib_es']}
FLAG, LAWN, ROAD, WHITE, BAND = rgb(224, 222, 212), rgb(102, 134, 56), rgb(96, 96, 98), rgb(222, 222, 214), rgb(238, 237, 228)
HURT = {'whole': [], 'damaged': [(12, 40, 7, 6), (-20, -38, 8, 7), (70, -12, 6, 7)], 'ruin': [(12, 38, 10, 9), (-22, -36, 11, 9), (70, -14, 9, 9), (-50, 22, 8, 7), (24, -44, 8, 6)]}
def rect(c, x0, x1, y0, y1): return np.minimum(np.minimum(c.x - x0, x1 - c.x), np.minimum(c.y - y0, y1 - c.y))          # above 0 inside

def lawn(c):
    """Grass in soft tufts, lighter and darker, a little worn"""
    fine, large = cloud(c.P, .9, 3, 2), cloud(c.P, .14, 5, 3); c.lay(c.all, LAWN * (.56 + .84 * fine)[:, None] * (.8 + .4 * large)[:, None]); c.lay(.5 * step(.56, .72, cloud(c.P, .28, 9, 3)), rgb(112, 126, 56)); c.lay(.3 * step(.6, .74, cloud(c.P, .2, 19, 3)), rgb(120, 104, 68))
def flags(c, on):
    """Flags of four by two units in double rows, no two quite alike"""
    n, m = np.floor(c.x / 8.9), np.floor(c.y / 8.9); q = men.noise(np.c_[n, m, n * 0] * 1., 1.37, 4); u, v = c.x % 8.9, c.y % 8.9; c.lay(on, FLAG * (.84 + .28 * q)[:, None]); c.lay(on * .7 * np.maximum(step(.42, .2, np.minimum(u, 8.9 - u)), step(.42, .2, np.minimum(v, 8.9 - v))), rgb(106, 104, 94)); c.lay(on * .3 * step(.5, .68, cloud(c.P, .16, 14, 3)), rgb(142, 138, 124))
def ground(holes):
    def paint(c):
        lawn(c); flat = c.N[:, 2] > .8; way = np.maximum.reduce([rect(c, -90, -74.6, -70, 70), rect(c, -4.7, 4.4, -70, 70), rect(c, -90, 4.4, 52.5, 70), rect(c, -90, 4.4, -70, -51.6)]); flags(c, step(-.1, .1, way)); edge = (c.x > 4.4) * np.maximum.reduce([step(60.2, 60.7, np.abs(c.y)), step(81.6, 82.1, c.x + 1.2 * (cloud(c.P, .3, 8, 2) - .5))]); c.lay(edge, FLAG * 1.02)
        court = rect(c, -71.4, -29.5, -30.6, 33); c.lay(step(-.1, .1, court), FLAG * 1.08); c.lay(step(1.9, 2.1, court), rgb(160, 154, 146) * (1 + .22 * (cloud(c.P, .12, 23, 3)[:, None] - .5))); c.lay(.5 * band(1.9, 2.7, court, .2), rgb(78, 74, 70))
        corner = 53 - np.maximum(0, 24 - c.x) * .32; road = np.minimum(np.minimum(c.x - 7.4, corner - np.abs(c.y)), np.maximum(81 - c.x, np.minimum(90 - c.x, np.abs(c.y) - 32.5))); isle = rect(c, 24.8, 63.3, -32.6, 33.8); drive = np.minimum(road, -isle); c.lay(step(-.7, -.5, drive), BAND); c.lay(step(.0, .2, drive), ROAD * (1 + .3 * (cloud(c.P * V(.5, .5, 1), .25, 31, 3)[:, None] - .5) + .1 * (cloud(c.P, 1.4, 33, 2)[:, None] - .5))); c.lay(.35 * step(.3, .6, drive) * step(.55, .7, cloud(c.P, .09, 35, 3)), ROAD * .72)
        kerb = (c.x > 85.) * step(31.8, 32.4, np.abs(c.y)); c.lay(kerb, FLAG); joints(c, (6.6, np.where(kerb > .5, c.y, 99.), 0), dark=.3); pad = rect(c, 32.5, 59.7, -19.3, 20.9); c.lay(step(-.1, .1, pad), BAND * .96); c.lay(.5 * band(1.2, 1.6, pad, .15), rgb(120, 118, 110)); pads = np.maximum(rect(c, 24, 30.2, 8.2, 14.6), rect(c, 24, 30.2, -13, -6.2)); c.lay(step(-.1, .1, pads), FLAG * 1.08); c.lies[:] = np.minimum(c.lies, 0)
        for i, (u, v, p, q) in enumerate(holes): r = np.hypot((c.x - u) / p, (c.y - v) / q) + .6 * (cloud(c.P, .3, 50 + i, 3) - .5); c.lay(.8 * flat * step(1.4, .6, r), rgb(74, 62, 46)); c.lay(flat * step(.7, .35, r), rgb(44, 37, 30))
        scorched(c, [(u, v, p * 1.5, q * 1.5) for u, v, p, q in holes], .6); frosted(c, .62 if not holes else .5)
    return paint
def house(c): concrete(WHITE, None, None, 6)(c); storeys(c, np.where(np.abs(c.N[:, 0]) > .7, c.y, c.x), c.z - 1.1, (0, 1), (5.2, 3.6), (1.6, 4.2), lit=.3, seed=3)
def roofing(c): concrete(rgb(214, 210, 194), (5.4, 5.4), None, 9)(c)

def statue(b, x, y, z, h, turn, lean=None):
    """One of a family of bronze that stands on the roof: a long coat, shoulders, a head, one arm raised"""
    k = h / 9; M = put((x, y, z), lean) @ put((0, 0, 0), turned(('z', turn))) @ np.diag([k, k, k, 1.]); bronze = lambda c: (c.lay(c.all, rgb(206, 162, 60) * (1 + .5 * (cloud(c.P, .8, 3, 2)[:, None] - .5))), c.lay(.5 * step(.3, .9, c.N[:, 2]), rgb(226, 196, 112)))
    b.round([(0, 1.35), (.5, 1.2), (4.2, .85), (5.9, 1.15), (6.7, .8), (7., .4), (7.2, .42), (7.6, .72), (8.2, .72), (8.8, .3), (8.9, 0)], M @ put((0, 0, 0), UP) @ np.diag([1, 1, .8, 1.]), bronze, 9, w=0); b.add(lathe([(0, .4), (3.2, .28), (3.3, 0)], 6, 0.), bronze, [M @ along((0, s, 6.2), (.8, s * 2.1, 6.2 + d)) for s, d in ((1, 2.4), (-1, -2.))])

def make(state='whole'):
    hurt, ruin = state != 'whole', state == 'ruin'; b = Building(ground(HURT[state]), state, pages=2); b.soot = [(41, -14, 9, 9), (-50, -9, 7, 8)] * hurt + [(54, 12, 9, 9)] * ruin; b.look |= dict(bright=1.16 if not hurt else 1.06, dusty=.15, side=.95); [b.chunks((u, v, .9), (p, q), 9, (.9, 2.6), rgb(112, 98, 76), seed=i) for i, (u, v, p, q) in enumerate(HURT[state])]
    b.stack([(-83.6, -61.2), (84, -61.2), (84, -52.4), (88.8, -52.4), (88.8, -32), (84, -32), (84, 32.6), (88.8, 32.6), (88.8, 53), (84, 53), (84, 62.2), (-83.6, 62.2)], [(-2.5, 0), (1., 0)], ground(HURT[state]), w=.1, fine=1.15)
    pale = concrete(BAND, (5.4, 9), None, 4); b.walls(box(35.9, 57.3, -16.4, 16), (0, 6.7), 2.1, (), [(36, -16.4, 7.5, 2.4)] * hurt + [(57, 16, 9, 2)] * ruin, paint=pale, low=2.); water = lambda c: (c.lay(c.all, rgb(56, 104, 138) * (1 + .5 * (cloud(c.P, .5, 3, 3)[:, None] - .5))), c.lay(.55 * step(.56, .68, cloud(c.P * V(1, .5, 1), .8, 6, 2)), rgb(150, 190, 206)), c.__setattr__('rough', np.full(len(c.a), .35)), c.__setattr__('lies', c.lies - 1)); b.floor(box(37.6, 55.6, -14.7, 14.3), 5.2 if not hurt else 2.3, water if not hurt else rgb(104, 100, 90))
    for (x0, x1, y0, y1), z, bites in (((-71, -47.5, -11, 11.6), 6., [(-47.5, -11, 6.5, 2.6)] * hurt),): b.walls(box(x0, x1, y0, y1), (0, z), 1, (), bites, paint=house, inside=rgb(112, 104, 92)); b.roof(box(x0, x1, y0, y1), z - .3, 1.3, 1.1, .3, [q[:3] for q in bites], paint=roofing, edge=concrete(BAND, None)); hurt and b.floor(box(x0 + 1, x1 - 1, y0 + 1, y1 - 1), 1.4, rgb(66, 60, 52)); [(mound(b, (u, v, 1), 4.5, 1.8, rgb(150, 146, 134)), b.chunks((u, v, 1), 6, 12, (1., 3.), concrete(WHITE, None), high=1.5)) for u, v, *_ in bites]
    b.stack(box(42.2, 50.2, -8.6, 10), [(1, 0), (7.4, .2)], pale, w=.3); b.stack(box(43.3, 49.1, -7.4, 8.8), [(7, 0), (13.4, .3)], pale, w=.3); b.box((-68.5, -60), (-8, 9), (5.6, 6.6), lambda c: roofing(c), w=.2); b.vent((-52.5, -3, 5.7), (3.6, 4.4, 1.8), 0, rgb(104, 120, 128))
    for x, y, h, t in ((45., 6.9, 6.6, 20), (46.6, 2.2, 9.2, 0), (45., -2.2, 6., -15), (45.2, -6., 6.8, -30)): statue(b, x, y, 13.3, h, t, turned(('x', 14 + 2 * y), ('y', 9)) if hurt and h < 8 else None)
    leaning(b, 0)
    b.casts(box(36.6, 56.6, -15.6, 15.2), (0, 7.6)); b.casts(box(43.6, 48.8, -7.1, 8.5), (6, 13.2)); b.casts(box(-70.3, -48.2, -10.2, 10.9), (0, 6)); return b
