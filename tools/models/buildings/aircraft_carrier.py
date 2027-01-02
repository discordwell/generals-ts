# The carrier of the missions: a long dark deck of worn steel with a pale rounded rim, catapults and the pits of the blast deflectors ahead, two landing lanes black with tyres, galleries with tugs and containers on both sides, a well in the stern where the lift brings planes up, and the tower on its left.
# Our own ship. Given is only what the game needs: where planes stand, start and land, how high the deck lies, where deflectors, lift and radar move, and where the game's own rails and lamps stay. X runs to the stern, the bow is at -X; 0 is the water.
from buildings.barracks_usa import box, SILVER
from buildings.kit import *

REPLACES = {'whole': ['psaircarrier', 'psaircarrier_n']}
DECK, GALLERY, WELL = 47.3, 33.6, 23.
STEEL_, RIM, SIDE, BOOT, WHITE, YELLOW_, OLIVE_ = rgb(65, 64, 62), rgb(150, 149, 142), rgb(146, 148, 142), rgb(66, 56, 50), rgb(206, 204, 192), rgb(206, 168, 62), rgb(112, 110, 66)
OUT = [(-260, -4), (-233, -43.5), (-146, -47.5), (-46, -90.5), (211, -93), (243, -76), (255, -58), (255, 36), (213, 56), (-231, 45.5), (-260, 4)]       # the edge of the deck, without the well
PLAN = OUT[:7] + [(255, -20.5), (219, -20.5), (219, 19.5), (255, 19.5)] + OUT[7:]
WATER = [(-238, -2), (-216, -9), (-150, -28), (-70, -58), (200, -65), (250, -66), (281, -64), (281, 22), (210, 24), (-190, 12), (-238, 2)]
WAIST = [(-250, -3), (-222, -20), (-150, -40), (-58, -68), (204, -72), (246, -71), (263, -60), (263, 32), (210, 34), (-205, 26), (-250, 3)]
STANDS = [(x, y) for y in (4., 34.7) for x in (-59.1, -31.9, -4.6, 21.3, 46.5, 73.9, 99.9, 126.7, 152.5)]                                       # where planes wait
RUNS = [((-97.8, 25), (-258, 8.2)), ((-94.9, -3.2), (-258, -19.5))]                                                                          # the two catapults
LANES = [((255, -33.6), (-60, -45.5)), ((255, -59.2), (-60, -71.1))]                                                                         # where they land
PITS = [box(-95.5, -85.5, -17, 7), box(-99.5, -89.5, 17.5, 40.5)]                                                                             # behind the blast deflectors, which the game lifts
TOWER = (211.6, 33.3)
FINE = .6                                                                # points of the picture for a length, or a ship of 560 units finds no room
ring = lambda r, n, a=0.: [(r * math.cos(t), r * math.sin(t)) for t in np.radians(np.arange(n) * 360 / n + a)]

def beside(c, a, e):
    """A way from a to e: how far along it, how far to its side"""
    d = unit(V(*e) - V(*a)); return (c.x - a[0]) * d[0] + (c.y - a[1]) * d[1], (c.y - a[1]) * d[0] - (c.x - a[0]) * d[1], math.dist(a, e)
def oblong(c, x, y, a, b): return np.maximum(np.abs(c.x - x) - a, np.abs(c.y - y) - b)
def deck(c):
    """Plates of dark steel, none like the next; what has been painted on them is half worn away again"""
    row = np.floor(c.y / 9.); u = c.x / 21 + .43 * (row % 2) + .2 * chance(row, seed=3); cell = np.floor(u); tone = chance(cell, row, seed=5); long = V(.07, 1, 1); wear = cloud(c.P * long, .5, 9, 3); grain = cloud(c.P * V(.4, 1, 1), .9, 4, 3)
    c.lay(c.all, STEEL_, .8); c.col = c.col * (.82 + .2 * tone + .36 * (grain - .5) + .5 * (cloud(c.P * long, .1, 8, 3) - .5))[:, None]; joints(c, (9, c.y, 0), (21, (u - cell) * 21, 0), dark=.34, wide=.22); c.lay(.3 * step(.56, .74, cloud(c.P, .07, 12, 3)), rgb(104, 92, 74)); old = .25 + .75 * step(.62, .42, wear)
    for i, (x, y) in enumerate(STANDS): q = oblong(c, x, y, 9.4, 5.6); c.lay(.2 * step(.3, -.3, q) * (.6 + .6 * chance(np.full(len(c.x), i), seed=2)), rgb(176, 172, 160)); c.lay(.42 * old * band(-.75, 0, q, .12) * (np.abs(c.x - x) > 5.4), WHITE); c.lay(.5 * step(1., .55, oblong(c, x, y, 9.4, 5.6) + 9 * (np.hypot((c.x - x + 4) % 4 - 2, (c.y - y + 2) % 4 - 2) > .5)) * (q < 0), DARK)
    for k, (a, e) in enumerate(LANES):                                   # tyres come down hard at the stern and leave long black marks; then the lines
        s, v, l = beside(c, a, e); on = (s > 0) * (s < l); down = np.exp(-((s - 62) / 46) ** 2) + .42; marks = sum(np.exp(-((v - w + .5 * np.sin(s * .03 + i)) / .85) ** 2) * step(.36, .6, cloud(np.c_[s * .03, np.full(len(s), 7. * i), s * 0], 1., 5 + i + 9 * k, 3)) for i, w in enumerate((-4.6, -2.6, 2.4, 4.4, -.8))); c.lay(.5 * on * step(9.5, 5, np.abs(v)) * down, rgb(50, 49, 47)); c.lay(np.clip(.8 * on * down * marks, 0, .88), rgb(30, 29, 28)); c.lay(.72 * old * on * band(10.6, 11.7, np.abs(v), .14), WHITE); c.lay(.5 * old * on * band(-.45, .45, v, .12) * (s % 24 < 14), WHITE)
    for a, e in RUNS:                                                    # the track of a catapult: a slot between two bright rails in a bed of dark steel
        s, v, l = beside(c, a, e); on = (s > 0) * (s < l); c.lay(.6 * on * step(3.1, 2.7, np.abs(v)), rgb(54, 54, 54)); c.lay(.6 * on * band(.6, 1.15, np.abs(v), .12), rgb(150, 150, 146)); c.lay(on * step(.58, .42, np.abs(v)), DARK * .6); c.lay(.45 * old * on * band(9., 9.9, np.abs(v), .14), WHITE); c.lay(.5 * on * step(.55, .7, cloud(np.c_[s * .03, v * .6, v * 0], 1., 31, 3)) * step(8, 3, np.abs(v)), rgb(40, 39, 38))
    for x, y, a, b_ in ((-90.5, -5, 8.4, 15.4), (-94.5, 29, 8.4, 14.8)): q = oblong(c, x, y, a, b_); c.lay(.75 * old * band(-1.7, 0, q, .12) * step(.42, .55, np.abs(((c.x + c.y) / 5) % 1 - .5) * 2), YELLOW_)
    q = np.maximum(215.6 - c.x, np.abs(c.y + .5) - 23.6); c.lay(.8 * old * band(-1.8, 0, q, .12), YELLOW_); hatch = oblong(c, -128, -47, 15, 7.5); c.lay(.55 * old * (hatch < 0) * (c.y > -47.5 - (c.x + 146) * .43 + 4) * step(.44, .54, np.abs(((c.x - c.y) / 7) % 1 - .5) * 2), YELLOW_)
    for x, y, r in ((-20, 20, 5), (60, 14, 4), (96, 28, 6), (-70, 30, 4), (140, -4, 5), (180, 8, 6), (-170, 14, 4), (30, -20, 5)): c.lay(.55 * step(1.05, .4, np.hypot(c.x - x, (c.y - y) * 1.4) / r + .9 * (cloud(c.P, .35, 3, 2) - .5)), rgb(36, 34, 32))
    c.lies -= 1                                                          # wind and water keep a deck clean
def hullside(c):
    """Grey plates in long strakes; rust runs down from every opening, and the foot is dark where the water reaches"""
    metal(SIDE)(c); joints(c, (38, c.x, 0), (9.5, c.z, 2), dark=.3, wide=.35); c.col = c.col * (.9 + .2 * chance(np.floor(c.x / 38), np.floor(c.z / 9.5), seed=7))[:, None]; streaks(c, 41, .6, rgb(98, 74, 54), 26., 5); streaks(c, 30, .5, rgb(70, 66, 62), 30., 9); c.lay(.9 * step(6.4, 5.2, c.z + 1.6 * (cloud(c.P, .09, 3, 2) - .5)), BOOT); port = np.hypot((c.x % 13) - 6.5, c.z - 35.5) - .8; c.lay(.85 * step(.15, -.15, port), DARK)
def coaming(c): metal(RIM)(c); joints(c, (11, c.t, 0), dark=.3, wide=.25); c.lay(.45 * step(.5, .7, cloud(c.P * V(.3, .3, 1), .35, 6, 3)), rgb(96, 92, 84)); c.lies -= 1
def panes(z0, z1):
    def skin(c): metal(rgb(158, 160, 154))(c); joints(c, (9, c.s, 0), dark=.24, wide=.3); streaks(c, z0 - .5, .45, rgb(92, 76, 60), 8., 4); on = band(z0, z1, c.z, .1) * ((c.t % 4.2) > .7); c.lay(on, rgb(34, 46, 54), .2); c.glow = c.glow + rgb(250, 226, 160) * (.55 * on)[:, None]
    return skin

def clipped(plan, lo, hi):
    """What of an outline lies between two places of X"""
    for s, at in ((1, lo), (-1, hi)):
        out = []
        for a, e in zip(plan, plan[1:] + plan[:1]):
            p, q = (a[0] - at) * s, (e[0] - at) * s
            if p >= 0: out.append(a)
            if p * q < 0: out.append(tuple(V(*a) + (V(*e) - V(*a)) * (p / (p - q))))
        plan = out
    return plan
def strake(rows, skip=()):
    """The side of a body, without its ends: rings of equally many corners, each side flat. skip: sides that are left out"""
    P = np.array(rows, float); n = P.shape[1]
    for j in range(n):
        if j in skip: continue
        net = P[:, [j, (j + 1) % n]]; no = [unit(np.cross(a[1] - a[0], e[0] - a[0])) for a, e in zip(net, net[1:])]; out = V(*(net.mean((0, 1)) - P.mean((0, 1)))[:2], 0)
        for (a, e), q in zip(zip(net, net[1:]), no): yield grid(np.array([a, e]), np.broadcast_to(q * (1 if q @ out > 0 else -1), (2, 2, 3)))

def hull(b):
    flat, tiles = lambda z: put((0, 0, z)), (-262, -172, -72, 26, 124, 262); inner = inset(np.c_[np.array(PLAN, float), np.zeros(len(PLAN))], V(0, 0, 1), 1.2, False)[:, :2]; field = [tuple(p) for p in inner]
    for i, (lo, hi) in enumerate(zip(tiles, tiles[1:])): b.add([panel(flat(DECK), clipped(field, lo, hi), PITS if i == 1 else ())] + ([rim(flat(DECK), h, 2.4, False) for h in PITS] if i == 1 else []), deck, fine=FINE)
    for h in PITS: b.floor(h, DECK - 2.3, lambda c: (c.lay(c.all, rgb(16, 16, 16)), np.subtract(c.lies, 1, out=c.lies)), fine=FINE * .3)
    section = [(3., 43.2), (-1.5, 43), (-3., 43.8), (-3.2, 46.6), (-2.2, 47.9), (.6, 48.3), (2., 47.2)]; rings = [inset(np.c_[np.array(PLAN, float), np.zeros(len(PLAN))], V(0, 0, 1), g, False) + V(0, 0, z) for g, z in section]; rings = np.array(rings); n = len(PLAN)
    for j in range(n): net = rings[:, [j, (j + 1) % n]]; d = unit(net[0, 1] - net[0, 0]); q = np.diff(net.mean(1), axis=0); no = unit(np.cross(d, q)); no = np.concatenate([no[:1], unit(no[:-1] + no[1:]), no[-1:]]); b.add([grid(net, np.stack([no, no], 1))], coaming, fine=FINE * .4)
    at = lambda P, z: [(x, y, z) for x, y in P]; b.add(list(strake([at(OUT, 43.4), at(WAIST, 30), at(WATER, 0), at(WATER, -4)], skip=(6,))), hullside, fine=FINE * .36)
    b.tube([(-283, -1, 5), (-277, -1, 6), (-258, -1, 7), (-232, -2, 9), (-205, -3, 8)], [2.5, 6.4, 8, 8, 5], hullside, 10, fine=FINE * .4)
    # The stern, and the well in it: open behind and above, its floor as high as the hangar's, a black gate into the hangar
    s = V(-26., 0, 43.4); L = np.linalg.norm(s); M = put((281, 0, 0), np.stack([V(0, 1., 0), s / L, np.cross(V(0, 1., 0), s / L)], 1)); k = L / 43.4
    b.add([panel(M, [(-64, -4), (22, -4), (36, L), (19.5, L), (19.5, WELL * k), (-20.5, WELL * k), (-20.5, L), (-58, L)])], hullside, fine=FINE * .4); pale = lambda c: (metal(rgb(170, 166, 148))(c), joints(c, (12, c.x, 3), (10, c.y, 0), dark=.3, wide=.3), blotch(c, 1.1, .74, .09, 4), c.lay(.5 * step(.5, .7, cloud(c.P * V(.2, 1, 1), .4, 6, 3)), rgb(84, 78, 68)))
    b.add([panel(flat(WELL), box(218, 281 - 26 * WELL / 43.4, -20.5, 19.5))], pale, fine=FINE * .5)
    for y, t in ((-20.5, 1), (19.5, -1)): W = put((0, y, 0), np.stack([V(t, 0, 0), V(0, 0, 1), V(0, -t, 0)], 1)); b.add([panel(W, [(t * x, z) for x, z in ((218, WELL), (281 - 26 * WELL / 43.4, WELL), (255, 43.4), (255, 47), (218, 47))], back=True)], hullside, fine=FINE * .4)
    def gate(c): c.lay(c.all, rgb(24, 24, 24)); frame = np.minimum(np.minimum(c.y + 20.5, 19.5 - c.y), np.minimum(47 - c.z, 9)); c.lay(step(2.2, 2., frame), rgb(128, 126, 116)); c.glow = c.glow + LAMP * (.5 * np.exp(-((c.z - WELL) / 9) ** 2) * (frame > 2.2))[:, None]; c.lies -= 1
    b.add([panel(put((218.4, 0, 0), np.stack([V(0, 1., 0), V(0, 0, 1.), V(1., 0, 0)], 1)), [(-20.5, WELL), (19.5, WELL), (19.5, 47), (-20.5, 47)])], gate, fine=FINE * .5)

def tug(b, x, y, turn, colour=YELLOW_):
    """A low tractor that pulls planes"""
    M = put((x, y, GALLERY), turned(('z', turn))); body = metal(colour, rust=.3); b.box((-4, 4), (-2.1, 2.1), (.8, 2.7), body, top=.2, at=[M], w=.2); b.box((-3.6, -.2), (-1.8, 1.8), (2.6, 4.6), lambda c: (body(c), c.lay(band(3., 4.2, c.c + 3.6, .1) * (np.abs(c.LN[:, 2]) < .5), GLASS)), top=.3, at=[M], w=.2); [b.round([(-.5, 0), (-.5, 1.1), (.5, 1.1), (.5, 0)], M @ put((u, v, 1.), LEFT), RUBBER, 10, w=.15, fine=FINE * .7) for u in (-2.5, 2.5) for v in (-2., 2.)]
def container(b, x, y, turn, colour):
    M = put((x, y, GALLERY), turned(('z', turn))); b.box((-5.2, 5.2), (-2.6, 2.6), (.2, 4.6), lambda c: ((army if colour is None else metal(colour, rust=.35))(c), np.multiply(c.col, (.9 + .2 * ridges(c.a + c.b, 1.5) * (np.abs(c.LN[:, 2]) < .5) + .08)[:, None], out=c.col), c.lay(.3 * step(.55, .7, cloud(c.P, .5, 4, 3)), rgb(84, 70, 52))), at=[M], w=.18)
def galleries(b):
    """A platform on each side below the deck, on brackets; the game's own rails stand along its edge"""
    def grate(c): top = c.N[:, 2] > .8; metal(rgb(112, 112, 106))(c); joints(c, (8, c.x, 0), (8, c.y, 2), dark=.4, wide=.25); c.lay(.35 * top * step(.5, .68, cloud(c.P, .16, 3, 3)), rgb(66, 62, 54)); c.lay(.5 * band(-.1, 1.6, GALLERY - c.z, .1) * (np.abs(c.N[:, 2]) < .5), RIM); c.lies -= .2
    left = [(-218, 12), (-28, 30), (-56.5, 62.8), (-95.5, 60.8), (-102.5, 54), (-116.5, 54), (-127, 60.8), (-192.5, 56.8)]; right = [(-4, -72), (14.5, -106.8), (91.5, -106.8), (107, -72)]
    for P, y in ((left, 24), (right, -69)): low = [(x + (12 if x < np.mean([p[0] for p in P]) else -12) * (abs(v) > 40), y if abs(v) > 40 else v) for x, v in P]; b.add(solid([[(*p, z) for p in Q] for Q, z in ((low, 20), (P, 30.6), (P, GALLERY))], .3), grate, fine=FINE * .6)
    for x, y, t, c in ((-172, 51, 4, None), (-146, 50, 92, OLIVE_), (-74, 54.5, 2, None), (-90, 51.5, 80, OLIVE_), (28, -99, 0, OLIVE_), (41, -99.5, 3, None), (71, -98.5, 92, rgb(120, 124, 118))): container(b, x, y, t, c)
    for x, y, t, c in ((-185, 50, 12, YELLOW_), (-134, 52, 100, YELLOW_), (-62, 53, 75, OLIVE_), (57, -98, 8, YELLOW_), (84, -99, 84, OLIVE_)): tug(b, x, y, t, c)
def tower(b):
    x, y = TOWER; at = put((x, y, DECK - 45)); dark = metal(rgb(92, 96, 96))
    for r, z0, z1, k, w in ((18.6, 44, 56, 2, (50, 53)), (15.4, 56, 69, 1.6, (62, 65.6)), (11.4, 69, 80, 1.4, (74, 77.4))): b.stack(ring(r, 6, 30), [(z0, 0), (z1 - 1, k), (z1, k + .8)], panes(w[0] + DECK - 45, w[1] + DECK - 45), at=at)
    b.stack(ring(17.2, 6, 30), [(55.2, 0), (56.6, .2)], metal(RIM), at=at); b.stack(ring(14.2, 6, 30), [(68.3, 0), (69.8, .2)], army, at=at); b.stack(ring(4, 6, 30), [(79, 0), (98, 2.2)], dark, at=at); b.stack(box(-22, -14, -9, 7), [(44.5, 0), (49.6, .6), (50.2, 1.4)], panes(0, 0), at=at); b.stack(box(-7, 6, -21, -13), [(44.5, 0), (48.4, .5)], panes(0, 0), at=at)
    b.rods([((x + u * .9, y + v * .9, 82), (x + u * .3, y + v * .3, 97)) for u, v in ring(8.6, 6)], .5, dark, 5); b.rods([((x - 12, y - 14, 58), (x - 12.4, y - 14.1, 87))], .35, dark, 5)
    b.on('RADAR'); b.box((x - 1.5, x + 1.5), (y - 7.6, y + 7.6), (101.6, 105.8), metal(rgb(178, 180, 174)), top=.8); b.box((x - 1.2, x + 1.2), (y - 1.6, y + 1.6), (99.4, 101.8), dark); b.on('body')
    b.flag({'FLAG01A': (199.17, 19.19, 82.58), 'FLAG01B': (202.81, 18.81, 81.54), 'FLAG01C': (205.9, 19.68, 80.49), None: (209.4, 19.3, 79.5)}, 6.)

def make(state='whole'):
    b = Building(metal(SIDE), 'whole', pages=2, keep=['R_LIGHT', 'R_LIGHT2', 'B_LIGHT', 'B_LIGHT2', 'G_LIGHT', 'G_LIGHT2', 'RAILS']); b.look |= dict(dusty=.1, reach=14.); hull(b); galleries(b); tower(b)
    b.casts([(x * .985, (y + 18) * .96 - 18) for x, y in OUT], (4, 45)); b.casts([(TOWER[0] + x, TOWER[1] + y) for x, y in ring(13, 6, 30)], (45, 81)); return b
