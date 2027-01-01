# The patrol boat: fast and narrow, a low cabin with a pointed front, behind it an open well where a man with a rocket stands, along each side a torpedo in its tube, and a slender mast with a red lamp.
# What moves in the game: nothing but the soldier, who stands on the bone DUM_TURRET in the well and is the game's own. TOWER is the mast, LIGHT01 its lamp.
from vehicles.boats_parts import *

REPLACES = DAMAGED = 'avptboat'          # the game has no damaged one
OCHRE, SUN, MOSS, GREY_, GREY_DARK, KEEL, WOOD_, METAL, MAST, HOLE = rgb(196, 182, 106), rgb(216, 204, 132), rgb(134, 126, 78), rgb(104, 102, 101), rgb(82, 80, 81), rgb(140, 108, 74), rgb(128, 92, 50), rgb(150, 166, 174), rgb(112, 118, 104), rgb(20, 21, 20)
RIM = rgb(176, 172, 160)
floor = lambda x: 4.8 + (np.asarray(x) + 44.3) * .0509          # how high the deck lies: it rises towards the bow
SIDE = [(0, -44.3, 7.6), (1, -36, 8.3), (2, -25, 9.1), (3, -13, 10), (4, 0, 10.9), (5, 11, 11.2), (6, 21, 10.7), (7, 30, 8.9), (8, 37, 6.5), (9, 43, 3.5), (10, 46.5, 1.3), (11, 48, 0)]

def make(hurt=False):
    def ochre(c):
        """Yellow paint that has seen sun and salt: bleached above, moss green on the walls, brown where water runs."""
        c.lay(c.all, mix(mix(np.broadcast_to(MOSS * 1.1, c.col.shape), OCHRE, step(0, 1, (c.z - floor(c.x)) / 5 + .25)), SUN, .85 * c.roof)); f = cloud(c.P * V(.5, 1, 1), .16, 9, 3); c.lay(.5 * step(.46, .62, f), OCHRE * .92); c.lay(.28 * step(.52, .68, cloud(c.P, .3, 21, 3)), WOOD_); c.lay(.5 * np.exp(-(c.edge / .5) ** 2) * step(.4, .6, cloud(c.P, .4, 7, 2)) * c.roof, SUN * 1.1); rain(c, c.z.max() if len(c.z) else 0, WOOD_, .35, 3, wide=.8)
    v = Ship(ochre, hurt=hurt, reach=4.); v.on('CHASSIS'); way = curve(SIDE, np.r_[0:8, 8:11.1:.5]); top = np.c_[way, floor(way[:, 0]) + .5]
    # ---- the hull: a hard edge where side and bottom meet, a stem that leans
    bow = step(20, 48, way[:, 0])[:, None]; bend = np.c_[way[:, 0] - 4.5 * bow[:, 0], way[:, 1] * (.95 - .3 * bow[:, 0]), .3 + 2.2 * bow[:, 0] ** 2]; keel = np.c_[way[:, 0] - 9.5 * bow[:, 0], way[:, 1] * (.62 - .3 * bow[:, 0]), np.full(len(way), -4.3)]
    def side(c):
        h = c.z - floor(c.x) - .5; c.lay(c.all, mix(np.broadcast_to(MOSS * 1.35, c.col.shape), OCHRE * 1.2, step(-5, -1.2, h))); c.lay(.6 * step(.46, .64, cloud(c.P * V(.3, 1, .8), .15, 5, 3)), MOSS * 1.05); dark(c, .36, sum(line(c.x - x, .16) for x in (-29, -12, 6, 24))); c.lay(step(-1.5, -1.3, h) * step(-.55, -.7, h), WOOD_ * 1.1); dark(c, .4, line(h + 1.45, .12)); c.t = c.x; scuttles(c, 4.9, 9.3, .42, at=-4, rim=rgb(206, 196, 150), on=(c.x < 34) * (c.x > -40)); rain(c, floor(0) - 1, WOOD_, .4, 5, wide=.6)
    v.add(shell([bend, (bend + top) / 2 + V(0, .12, 0), top], False), side, both=True, keep=True)
    def under(c): c.lay(c.all, KEEL); c.lay(.5 * step(.45, .65, cloud(c.P * V(.3, 1, 1), .2, 6, 3)), KEEL * .7); dark(c, .4, line(c.z - .25, .25))
    v.add(shell([keel, bend], False), under, both=True, fine=.6, keep=True)
    stern = [(-44.3, s * w, z) for s, w, z in ((-1, 7.6, 5.3), (1, 7.6, 5.3), (1, 7.2, .3), (1, 4.7, -4.3), (-1, 4.7, -4.3), (-1, 7.2, .3))]; v.add([face(np.array(stern), V(-1., 0, 0))], lambda c: (c.lay(c.all, mix(KEEL, OCHRE * .95, step(.2, .4, c.z))), c.lay(step(3.9, 4, c.z) * step(4.75, 4.6, c.z), WOOD_ * 1.1), dark(c, .35, line(c.y, .16)), rain(c, 4, WOOD_, .4, 4)))
    stem(v, [keel, bend, (bend + top) / 2, top], .34, .16, lambda c: (side(c), c.lay(step(.4, .2, c.z), KEEL * .9), dark(c, .1, c.all)), head=.12)
    edge, inner = rail(top, .8, .5, bend); v.add([edge], lambda c: c.lay(c.all, RIM), both=True, fine=.8); v.add([inner], DARK * 1.4, both=True, fine=.5); v.box((-44.3, -43.5), (-7.6, 7.6), (4.2, 5.3), RIM, w=0)
    def planks(c):
        c.lay(c.all, mix(GREY_, GREY_DARK, step(.42, .64, cloud(c.P * V(.5, 1, 1), .12, 4, 3)))); dark(c, .14, line(every(c.y, 1.3, .65), .12)); rim = np.interp(c.x, top[:, 0], top[:, 1]) - np.abs(c.y); dark(c, .55, step(1.7, 1., rim))
        for a, b in ((-34, -30.5), (-26.6, -23)): c.lay(band(a, b, c.x, .1) * step(1.6, 1.8, rim) * (.75 + .2 * step(.4, .6, cloud(c.P, .3, 12, 3))), rgb(196, 194, 190))
        for x, y in ((-20, 2.6), (-20, -2.6), (38.6, 3.2), (30, -4.5)): c.lay(.5 * step(1.2, .2, np.hypot(c.x - x, c.y - y)), STAIN)
    v.add(deck(lower(top, bend, .45), 0, (-43.9, 48), None, 3), planks)

    # ---- the cabin with its pointed front, the low walls of the well behind it
    def cabin(c):
        ochre(c); wall = (c.N[:, 2] < .8); ahead = wall * (c.N[:, 0] > .3); q = np.maximum(np.abs(np.abs(c.y) - 3.2) - 2.3, np.abs(c.z - 10.95) - 1.15); c.lay(ahead * step(.42, .3, q), rgb(216, 214, 204)); pane(c, ahead * step(.05, -.05, q), 9.8, 12.1)
        flank = np.abs(c.N[:, 1]) > .8; q = np.maximum(np.abs(c.x - 16.6) - 2.1, np.abs(c.z - 11.2) - 1); c.lay(flank * step(.42, .3, q), rgb(216, 214, 204)); pane(c, flank * step(.05, -.05, q), 10.2, 12.2)
        back = c.N[:, 0] < -.7; door(c, 0, 7.6, 2.4, 5, MOSS * .8, on=back); q = np.maximum(np.abs(np.abs(c.y) - 4) - 1.3, np.abs(c.z - 11.4) - 1); pane(c, back * step(.05, -.05, q), 10.4, 12.4); dark(c, .3, c.roof * line(c.y, .15)); dark(c, .3, c.roof * line(c.x - 15.4, .14))
    def pane(c, k, low, high): c.lay(k, mix(WINDOW * .8, WINDOW * 3, .7 * step(low, high, c.z + .25 * np.abs(c.y % 3 - 1.5)) ** 2)); c.glow += k[:, None] * LAMPLIGHT; c.rough = np.where(k > .5, .25, c.rough)
    v.add(solid([[(12.5, -7.2, 6.8), (21.8, -7.2, 7), (24.8, 0, 7), (21.8, 7.2, 7), (12.5, 7.2, 6.8)], [(12.5, -6.7, 14.1), (18.6, -6, 12.8), (20.4, 0, 12.6), (18.6, 6, 12.8), (12.5, 6.7, 14.1)]], .2), cabin); v.box((12, 12.9), (-7, 7), (13.5, 14.5), SUN * .9, w=.16)
    v.hull([(12.6, 6.8), (12.6, 14.1), (1.2, 10.9), (1.2, 6.8)], (6.5, 7.2), lambda c: (ochre(c), dark(c, .3, line(c.x - 7, .14) * (np.abs(c.N[:, 1]) > .8))), w=.14, both=True)
    for y in (5.2, -5.2): v.box((8.6, 11.8), (y - 1, y + 1), (6.9, 8.5), lambda c: (c.lay(c.all, MOSS * 1.1), dark(c, .4, line(c.c - .25, .1)), c.lay(c.roof * step(.35, .45, c.edge) * .3, WOOD_)), w=.12)
    v.round([(0, .2), (1.9, .16), (1.9, 0)], put((14, 0, 13.8), UP), HOLE * 2, 6, w=0, fine=.5); v.round([(0, 0), (0, .8), (.5, 1), (1.5, .95), (1.5, 0)], put((16.9, -3.4, 13.9), turned(('y', -8))), lambda c: (c.lay(c.all, METAL), c.lay((c.LN[:, 0] > .8) * step(.85, .75, np.hypot(c.b, c.c)), rgb(250, 250, 240))), 9, w=0); v.box((17.2, 17.7), (-3.7, -3.1), (12.6, 13.4), METAL * .6, w=0, fine=.5)

    # ---- the engine house and the mast on it
    def engine(c): ochre(c); [c.lay(c.roof * step(.06, -.06, np.maximum(np.abs(c.x - x) - a, np.abs(c.y - y) - b)) * step(.16, .28, every(c.y, .85)), HOLE) for x, y, a, b in ((-6, 4.2, 1.3, 1.9), (-6, -4.2, 1.3, 1.9))]; [dark(c, .5, c.roof * step(.3, .15, np.hypot(c.x - x, c.y - y))) for x in (-13.1, -4.5) for y in (-6.3, 6.3)]; dark(c, .3, c.roof * line(c.x + 8, .13))
    v.box((-14, -3.7), (-7.2, 7.2), (5.8, 9.2), engine, w=.2); v.box((-17, -14), (-1.6, 4.4), (5.6, 7.6), GREY_ * 1.1, w=.16)
    low, high = [V(-10.7, -1.8, 9.1), V(-10.7, 2, 9.1), V(-6.9, 2, 9.1), V(-6.9, -1.8, 9.1)], [V(-10.5, -.8, 27.6), V(-10.5, 1, 27.6), V(-8.7, 1, 27.6), V(-8.7, -.8, 27.6)]; at = lambda i, t: low[i % 4] + (high[i % 4] - low[i % 4]) * t; bays = np.linspace(0, 1, 7)
    v.on('TOWER'); v.add(strut([(at(i, 0), at(i, 1)) for i in range(4)], .3), MAST, fine=.6); v.add(strut([(at(i + k, a), at(i + 1 - k, b)) for n, (a, b) in enumerate(zip(bays, bays[1:])) for i in range(4) for k in ((n + i) % 2,)] + [(at(i, a), at(i + 1, a)) for a in bays[1:-1] for i in range(4)], .2), MAST * 1.1, fine=.5)
    v.on('CHASSIS'); v.round([(0, 1), (.3, 1.85), (1.2, 1.9), (2.7, 1.7), (3.5, .6), (3.6, .28), (7, .2), (7, 0)], put((-9.6, .1, 27.4), UP), lambda c: (c.lay(c.all, mix(METAL * 1.15, HOLE * 1.6, step(3.4, 3.7, c.a))), dark(c, .45, line(c.a - 1.1, .14))), 12, w=0)
    v.on('LIGHT01'); v.round([(-.75, 0), (-.6, .5), (0, .8), (.6, .5), (.75, 0)], put((-9.6, .1, 35.1), UP), lambda c: (c.lay(c.all, rgb(255, 52, 36)), np.add(c.glow, rgb(255, 60, 40), out=c.glow)), 8, w=0, fine=1.5)

    # ---- a torpedo in its tube on each side, its nose out in front, its mouth wide behind
    v.on('CHASSIS'); a, b = V(-29.6, 7.9, 7.3), V(3.6, 9.65, 9); M = along(a, b); long = math.dist(a, b)
    def tube_(c): c.lay(c.all, mix(OCHRE * 1.02, MOSS * .95, step(.44, .58, cloud(c.P * V(.4, 1, 1), .22, 31, 2)))); dark(c, .55, sum(line(c.a - x, .2) for x in (12.6, 17.4, 22.2, 27))); dark(c, -.3, sum(line(c.a - x - .5, .22) for x in (12.6, 17.4, 22.2, 27))); c.lay(.5 * step(.5, .66, cloud(c.P, .4, 8, 2)), STAIN)
    v.round([(9.6, 1.5), (30.4, 1.5), (30.4, 1.2), (29.8, 0)], M, tube_, 11, w=.12, both=True); v.round([(28, 1.1), (31, 1.1), (32.3, .8), (33.1, .35), (33.3, 0)], M, lambda c: (c.lay(c.all, METAL * 1.2), setattr(c, 'rough', c.all * .4)), 10, w=0, both=True, fine=.9)
    v.round([(3.4, .95), (9.8, 1.42)], M, lambda c: (c.lay(c.all, METAL), dark(c, .35, line(c.a - 5.5, .15) + line(c.a - 9.3, .2)), setattr(c, 'rough', c.all * .5)), 10, w=0, both=True)
    v.add(solid([[(x, -g, -g), (x, g, -g), (x, g, g), (x, -g, g)] for x, g in ((0, 1.75), (3.5, 1.3))], .16), lambda c: (c.lay(c.all, rgb(172, 142, 66)), c.lay((c.LN[:, 0] < -.7) * step(.35, .45, c.edge), HOLE), c.lay(.4 * step(.5, .65, cloud(c.P, .5, 3, 2)), STAIN)), M, both=True)
    for x in (11.5, 21, 27): v.box((x - .5, x + .5), (-1.2, 1.2), (-2.6, -.8), GREY_DARK * .8, w=.1, at=M, both=True, fine=.5)

    # ---- the army's colour: the lids on the deck, each on a dark ring, and a band over the cabin
    v.on('HOUSECOLOR01')
    def lid(c): army(c); dark(c, .45, c.roof * step(.34, .2, np.hypot(np.abs(c.a) - 1, np.abs(c.b) - 1)) * (np.abs(c.a) < 1.5)); dark(c, .2, c.roof * line(c.edge - .5, .12))
    for x, y, a, b, high in ((-40.3, 5.1, 2, 2, 1.1), (-40.3, -5.1, 2, 2, 1.1), (-11, -4.8, 1.9, 1.9, 1.2), (28.3, -2.9, 1.7, 3.4, 1.4), (32.2, 4.2, 1.5, 1.5, 1.2), (36, -2.6, 1, 1, 1.2), (38.5, -2.6, .9, .9, 1.1)): z = float(floor(x)) if x != -11 else 9.1; v.box((x - a, x + a), (y - b, y + b), (z - .2, z + high), lid, w=.16, top=.15)
    v.on('CHASSIS')
    for x, y in ((41.5, 0),): z = float(floor(x)); v.round([(0, .9), (.5, .9), (.8, .5), (1.4, .5), (1.6, .9), (1.8, 0)], put((x, y, z), UP), METAL * .7, 8, w=0)
    bollards(v, [(x, float(np.interp(x, top[:, 0], top[:, 1])) - 1.6, float(floor(x))) for x in (-37.5, 24, 38)], .3, .9, both=True)
    return v
