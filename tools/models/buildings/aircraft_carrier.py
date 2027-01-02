# The carrier of the missions: a long dark deck of worn steel, on it in white what people know it by: ladders of paint on both sides of the slanting runway and of the bow, a hatched triangle at the bend with a yellow ladder behind it, two pale horns where the catapults end on a bow that rises a little. Pits of the blast deflectors, galleries with tugs and containers on both sides, a well in the stern where the lift brings planes up, and on its left the tower: a slanting block, a tall shaft of blue glass beside it, a thick mast with a drum.
# Our own ship. Given is only what the game needs: where planes stand, start and land, how high the deck lies, where deflectors, lift and radar move, and where the game's own rails and lamps stay. X runs to the stern, the bow is at -X; 0 is the water.
from buildings.barracks_usa import box, SILVER
from buildings.kit import *

REPLACES = {'whole': ['psaircarrier', 'psaircarrier_n']}
DECK, GALLERY, WELL = 47.3, 33.6, 23.
STEEL_, RIM, SIDE, BOOT, WHITE, YELLOW_, OLIVE_ = rgb(65, 64, 62), rgb(128, 127, 120), rgb(146, 148, 142), rgb(66, 56, 50), rgb(206, 204, 192), rgb(206, 168, 62), rgb(112, 110, 66)
OUT = [(-260, -4), (-233, -43.5), (-146, -47.5), (-46, -90.5), (211, -93), (243, -76), (255, -58), (255, 36), (213, 56), (-231, 45.5), (-260, 4)]       # the edge of the deck, without the well
PLAN = OUT[:7] + [(255, -20.5), (219, -20.5), (219, 19.5), (255, 19.5)] + OUT[7:]
WATER = [(-238, -2), (-216, -9), (-150, -28), (-70, -58), (200, -65), (250, -66), (281, -64), (281, 22), (210, 24), (-190, 12), (-238, 2)]
WAIST = [(-250, -3), (-222, -20), (-150, -40), (-58, -68), (204, -72), (246, -71), (263, -60), (263, 32), (210, 34), (-205, 26), (-250, 3)]
STANDS = [(x, y) for y in (4., 34.7) for x in (-59.1, -31.9, -4.6, 21.3, 46.5, 73.9, 99.9, 126.7, 152.5)]                                       # where planes wait
RUNS = [((-97.8, 25), (-258, 8.2)), ((-94.9, -3.2), (-258, -19.5))]                                                                          # the two catapults
LANES = [((252, -33.7), (-14, -48.6)), ((252, -59.3), (-14, -73.2))]                                                                         # where they land
LADDERS = [((-146, -45.8), (253, -23.2)), ((-42, -82.6), (243, -69.)), ((-243, 21.4), (-89, 38.2)), ((-240, -27.2), (-82, -12.4))]                  # of white paint: both sides of the slanting runway, both sides of the bow
PITS = [box(-84.7, -72.4, -17., 7.7), box(-88.7, -76.4, 17.7, 42.3)]                                                                         # in which the blast deflectors lie flat until the game lifts them about their edge towards the bow: a pit beside its deflector gapes before the jet
FINE = .6                                                                # points of the picture for a length, or a ship of 560 units finds no room
ring = lambda r, n, a=0.: [(r * math.cos(t), r * math.sin(t)) for t in np.radians(np.arange(n) * 360 / n + a)]

def beside(c, a, e):
    """A way from a to e: how far along it, how far to its side"""
    d = unit(V(*e) - V(*a)); return (c.x - a[0]) * d[0] + (c.y - a[1]) * d[1], (c.y - a[1]) * d[0] - (c.x - a[0]) * d[1], math.dist(a, e)
def oblong(c, x, y, a, b): return np.maximum(np.abs(c.x - x) - a, np.abs(c.y - y) - b)
def deck(c):
    """Plates of dark steel, none like the next; on them few broad marks of paint, half worn away again"""
    row = np.floor(c.y / 9.); u = c.x / 21 + .43 * (row % 2) + .2 * chance(row, seed=3); cell = np.floor(u); tone = chance(cell, row, seed=5); long = V(.07, 1, 1); wear = cloud(c.P * long, .5, 9, 3); grain = cloud(c.P * V(.4, 1, 1), .9, 4, 3)
    c.lay(c.all, STEEL_, .8); c.col = c.col * (.82 + .2 * tone + .36 * (grain - .5) + .5 * (cloud(c.P * long, .1, 8, 3) - .5))[:, None]; joints(c, (9, c.y, 0), (21, (u - cell) * 21, 0), dark=.3, wide=.22); c.lay(.3 * step(.56, .74, cloud(c.P, .07, 12, 3)), rgb(104, 92, 74)); old = .5 + .5 * step(.66, .42, wear)
    def side(a, e): s, v, l = beside(c, a, e); return s, v, (s > 0) * (s < l)
    way = (np.abs(c.y + 47.6 - .0527 * (c.x - 120)) < 23.4) * (c.x > -60) + (np.abs(c.y - 6. - .11 * (c.x + 165)) < 24) * (c.x < -86); c.lay(.3 * way, rgb(46, 46, 46))                       # both runways are darker than what lies round them
    for x, y in STANDS: q = oblong(c, x, y, 8.8, 5.6); c.lay(.34 * old * (q < 0) * step(.5, .42, np.abs(((c.x - x + 8.8) / 3.52) % 1 - .5) * 1.5), rgb(178, 172, 162))             # a field of five broad bars where a plane waits
    for k, (a, e) in enumerate(LANES):                                   # tyres come down hard at the stern and leave long black marks; between them one broad line
        s, v, on = side(a, e); down = np.exp(-((s - 60) / 46) ** 2) + .42; marks = sum(np.exp(-((v - w + .5 * np.sin(s * .03 + i)) / .95) ** 2) * step(.36, .6, cloud(np.c_[s * .03, np.full(len(s), 7. * i), s * 0], 1., 5 + i + 9 * k, 3)) for i, w in enumerate((-4.4, -2.7, 2.6, 4.3))); c.lay(.4 * on * step(9.5, 5, np.abs(v)) * down, rgb(50, 49, 47)); c.lay(np.clip(.8 * on * down * marks, 0, .85), rgb(30, 29, 28)); c.lay(.8 * old * on * step(1., .7, np.abs(v)), WHITE)
    for a, e in RUNS:                                                    # a catapult: a broad pale track with a dark slot in it
        s, v, on = side(a, e); on = on * (c.x > -247); c.lay(.5 * on * step(7, 3, np.abs(v)) * step(.5, .7, cloud(np.c_[s * .03, v * .6, v * 0], 1., 31, 3)), rgb(40, 39, 38)); c.lay(.78 * old * on * step(1.25, .95, np.abs(v)), WHITE); c.lay(on * step(.36, .22, np.abs(v)), DARK * .7)
    def ladder(s, v, on, wide, gap, line=.95): return on * np.maximum(band(wide / 2 - line, wide / 2, np.abs(v), .1), (np.abs(v) < wide / 2) * band(0, line, s % gap, .1))
    for a, e in LADDERS: c.lay(.7 * old * ladder(*side(a, e), 4.4, 6.2), WHITE)
    for a, e in (((-38.4, -44.4), (-38.4, -79.6)), ((-246.6, 19.4), (-245.4, -25.6))): c.lay(.85 * old * ladder(*side(a, e), 7. if a[0] > -99 else 5., 5.), YELLOW_)
    inside = lambda P: np.min([((c.x - a[0]) * -(e[1] - a[1]) + (c.y - a[1]) * (e[0] - a[0])) / math.dist(a, e) for a, e in zip(P, P[1:] + P[:1])], 0); q = inside([(-121, -50.6), (-55.6, -77.4), (-55.6, -47.2)]); c.lay(.82 * old * np.maximum(band(0, 1.6, q, .12), (q > 0) * band(0, 1.5, c.x % 4.6, .1)), WHITE)          # the hatched triangle
    q = np.maximum(215.6 - c.x, np.abs(c.y + .5) - 23.6); c.lay(.6 * old * band(-1.5, 0, q, .12), YELLOW_)
    for x, y, r in ((-20, 20, 5), (60, 14, 4), (96, 28, 6), (-70, 30, 4), (140, -4, 5), (180, 8, 6), (-170, 14, 4), (30, -20, 5)): c.lay(.55 * step(1.05, .4, np.hypot(c.x - x, (c.y - y) * 1.4) / r + .9 * (cloud(c.P, .35, 3, 2) - .5)), rgb(36, 34, 32))
    c.lies -= 1                                                          # wind and water keep a deck clean
def hullside(c):
    """Grey plates in long strakes; rust runs down from every opening, and the foot is dark where the water reaches"""
    metal(SIDE)(c); joints(c, (38, c.x, 0), (9.5, c.z, 2), dark=.3, wide=.35); c.col = c.col * (.9 + .2 * chance(np.floor(c.x / 38), np.floor(c.z / 9.5), seed=7))[:, None]; streaks(c, 41, .6, rgb(98, 74, 54), 26., 5); streaks(c, 30, .5, rgb(70, 66, 62), 30., 9); c.lay(.9 * step(6.4, 5.2, c.z + 1.6 * (cloud(c.P, .09, 3, 2) - .5)), BOOT); port = np.hypot((c.x % 13) - 6.5, c.z - 35.5) - .8; c.lay(.85 * step(.15, -.15, port), DARK)
def coaming(c):
    """The edge of the deck: outside a dark step, within it a narrow pale edge"""
    metal(rgb(74, 73, 70))(c); c.lay(step(47.3, 47.5, c.z), RIM); joints(c, (11, c.t, 0), dark=.3, wide=.25); c.lay(.45 * step(.5, .7, cloud(c.P * V(.3, .3, 1), .35, 6, 3)), rgb(96, 92, 84)); c.lies -= 1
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
    flat, tiles = lambda z: put((0, 0, z)), (-262, -172, -60, 26, 124, 262); inner = inset(np.c_[np.array(PLAN, float), np.zeros(len(PLAN))], V(0, 0, 1), 1.2, False)[:, :2]; field = [tuple(p) for p in inner]
    for i, (lo, hi) in enumerate(zip(tiles, tiles[1:])): b.add([panel(flat(DECK), clipped(field, lo, hi), PITS if i == 1 else ())] + ([rim(flat(DECK), h, 2.4, False) for h in PITS] if i == 1 else []), deck, fine=FINE)
    # The bow rises a little to where the catapults end, and then falls away to its tip; over each end a pale horn
    edge_ = [(-207, 27.2, -27.8, 0), (-217, 25.6, -28.7, 1.7), (-224, 24.8, -29.2, 2.8), (-232, 23.8, -29.9, 3.5), (-239, 22.4, -30.2, 3.7), (-254, 1., -3., .1)]; net = np.array([[(x, l * (1 - t) + r * t, DECK + z + .06) for t in np.linspace(0, 1, 5)] for x, l, r, z in edge_]); b.add(sheet_up(net[:5]) + sheet_up(net[4:]), deck, fine=FINE)
    for m, k in ((0, 1), (-1, -1)): low = net[:, m] + np.c_[0 * net[:, 0, 0], k * (.3 + 1.1 * (net[:, 0, 2] - DECK)), DECK + .04 - net[:, m, 2]]; b.add(sheet_up(np.stack([net[:, m], low], 1)), deck, fine=FINE)          # its sides slope down to the deck: upright ones were two black wedges in the film that flies over it
    for (a, e), turn in zip(RUNS, (6, 6)): x, y = -243.6, a[1] + (e[1] - a[1]) * (-243.6 - a[0]) / (e[0] - a[0]); b.add(solid([[(-5.4, -2.3, 2.5), (-5.4, 2.3, 2.5), (-5.4, 2.1, 3.5), (-5.4, -2.1, 3.5)], [(4.8, -3.4, -.4), (4.8, 3.4, -.4), (4.8, 3.2, .7), (4.8, -3.2, .7)]], .25), lambda c: (metal(rgb(196, 194, 184))(c), c.lay(.3 * step(.5, .7, cloud(c.P, .5, 4, 2)), rgb(110, 106, 98)), np.subtract(c.lies, 1, out=c.lies)), put((x, y, DECK + 3.), turned(('z', turn))), fine=FINE * 1.4)
    for h in PITS: b.floor(h, DECK - 2.3, lambda c: (c.lay(c.all, rgb(16, 16, 16)), np.subtract(c.lies, 1, out=c.lies)), fine=FINE * .3)
    section = [(3., 43.2), (-.6, 43), (-2.2, 43.8), (-2.4, 46.), (-2.1, 46.5), (-.2, 46.6), (0., 47.9), (.3, 48.1), (1.3, 48.1), (1.6, 47.2)]; rings = [inset(np.c_[np.array(PLAN, float), np.zeros(len(PLAN))], V(0, 0, 1), g, False) + V(0, 0, z) for g, z in section]; rings = np.array(rings); n = len(PLAN)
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
CREAM, BLUE = rgb(164, 162, 148), rgb(74, 92, 138)
def worn(c): metal(CREAM)(c); joints(c, (10.5, c.t, 0), (7.5, c.s, 2), dark=.26, wide=.28); blotch(c, 1.1, .78, .11, 4); streaks(c, 80, .4, rgb(92, 76, 60), 16., 4); c.lay(.3 * step(.54, .7, cloud(c.P, .22, 6, 3)), rgb(104, 98, 84))
def blue(c, on, across, tall=None):
    """Panes of blue glass between frames; by night some light behind them"""
    bar = step(.34, .2, np.minimum(across % 1, 1 - across % 1) * 4.2); bar = bar if tall is None else np.maximum(bar, step(.3, .16, np.minimum(tall % 1, 1 - tall % 1) * 6)); sky_ = cloud(c.P, .16, 21, 2); c.lay(on, rgb(120, 122, 118) * .8); c.lay(on * (1 - bar), mix(BLUE * .72, BLUE * 1.5, step(.3, .72, sky_)), .2); c.glow = c.glow + rgb(210, 216, 190) * (.3 * on * (1 - bar))[:, None]; c.lies -= on
def storey(z0, z1): return lambda c: (worn(c), blue(c, band(z0, z1, c.z, .1) * (np.abs(c.N[:, 2]) < .6), c.t / 4.3))
def tower(b):
    """A block whose front slants back, with wings to both sides; beside it a shaft of glass from the deck to above its roof, and out of this the mast, which carries the game's own aerials and lamps"""
    cut = lambda x0, x1, y0, y1, k, z: [(x, y, z) for x, y in ((x0 + k, y0), (x1 - k, y0), (x1, y0 + k), (x1, y1 - k), (x1 - k, y1), (x0 + k, y1), (x0, y1 - k), (x0, y0 + k))]; zone = lambda c, z0: (army(c), np.multiply(c.col, .84, out=c.col), np.subtract(c.lies, .6, out=c.lies))
    b.add(solid([cut(172.9, 209.9, 23.4, 43.4, 2.2, 46), cut(188.6, 209.9, 23.4, 43.4, 2.2, 78.2)], .3), storey(70.2, 75.6), fine=FINE * 1.5); b.add(solid([cut(187.9, 210.4, 22.9, 43.9, 2.4, 77.4), cut(187.9, 210.4, 22.9, 43.9, 2.4, 78.6), cut(189.2, 209.3, 24.1, 42.8, 2.2, 79.6)], .2), lambda c: zone(c, 0), fine=FINE * 1.3)
    b.stack(box(190.6, 208.2, 25.4, 41.5), [(79.3, 0), (80.2, .3)], worn, w=.2, fine=FINE); b.vent((197, 37, 80.2), (5, 4, 2.2), 0, metal(CREAM * .8)); b.box((200, 205), (27.6, 30.2), (80, 81.6), metal(CREAM * .7))
    b.add(solid([cut(173.4, 193, 21.8, 45., 1.8, 58.8), cut(174.2, 193, 22.6, 44.2, 1.8, 60.8)], .25), worn, fine=FINE)          # a brow on its slanting front
    for s in (1, -1): y = lambda v: 33.2 + s * v; b.hull([(195, 46), (216, 46), (208, 63.4), (192, 63.4)], tuple(sorted((y(9), y(10.6)))), worn, w=.2, fine=FINE)
    b.add(solid([cut(191.4, 208.3, 13.1, 53.2, 2.2, 62.8), cut(191.4, 208.3, 13.1, 53.2, 2.2, 67.9), cut(193.6, 206.8, 15.2, 51.2, 1.6, 69.6)], .25), storey(64.2, 67.2), fine=FINE * 1.3)
    b.add(solid([cut(206, 223.3, 23.6, 42.7, 1.8, 46), cut(206, 223.3, 23.6, 42.7, 1.8, 54.4)], .25), storey(49.4, 52.8), fine=FINE * 1.3); b.add(solid([cut(206, 223.6, 23.3, 43., 1.9, 54.5), cut(206, 223.6, 23.3, 43., 1.9, 55.5), cut(206, 223.1, 23.8, 42.5, 1.8, 55.8)], .2), lambda c: zone(c, 0), fine=FINE * 1.3); b.stack(box(206, 222.4, 24.6, 41.7), [(55.4, 0), (56.3, .3)], worn, w=.2, fine=FINE)
    at = put((211.6, 33.25, 0)); b.stack(ring(7.5, 8, 22.5), [(46, 0), (82.6, 0)], lambda c: (worn(c), blue(c, band(57.5, 80.4, c.z, .1), (np.arctan2(c.y - 33.25, c.x - 211.6) / (2 * np.pi) * 8 + .5) * 1., (c.z - 57.5) / 5.72)), at=at, w=.5, fine=FINE * 1.8)
    def collar(c): worn(c); q = np.hypot(c.x - 211.6, c.y - 33.25); c.lay((np.abs(c.N[:, 2]) < .7) * .9, np.where((((c.t + c.z) / 2.6) % 1 > .5)[:, None], YELLOW_, DARK * 1.2)); c.lay(.8 * (c.N[:, 2] > .8) * band(4.3, 5.2, q, .1), DARK)
    b.stack(ring(8.3, 8, 22.5), [(81.4, .3), (81.9, 0), (83.6, 0), (83.9, .3)], collar, at=at, w=.15, fine=FINE * 1.6); mast = metal(CREAM * .92); b.round([(83, 2.9), (84.6, 2.9), (85.4, 1.9), (103.9, 1.75)], at @ put((0, 0, 0), UP), mast, 10, fine=FINE * 1.2); b.round([(0, 2.9), (.7, 2.9), (.7, 0)], at @ put((0, 0, 101.6), UP), mast, 10, w=.1)
    b.mast((199.1, 19.2, 69.4), 17, .34, CREAM * .9)
    b.on('RADAR'); drum = lambda c: (metal(CREAM * 1.08)(c), c.lay(band(107.2, 107.9, c.z, .1) * .8, DARK), c.lay(.5 * band(104.4, 105., c.z, .1), DARK)); b.round([(103.6, 2.2), (104.2, 3.1), (110.2, 3.1), (111.6, 2.3), (112.2, 0)], at @ put((0, 0, 0), UP), drum, 14, w=.2, fine=FINE * 1.6); b.box((214.2, 215.4), (31, 35.5), (105, 110), lambda c: (metal(rgb(112, 114, 110))(c), joints(c, (1.1, c.z, 0), dark=.5, wide=.14)), w=.15, fine=FINE * 1.6); b.on('body')          # the drum on top turns with the game's; a panel on one side shows it
    b.flag({'FLAG01A': (199.17, 19.19, 82.58), 'FLAG01B': (202.81, 18.81, 81.54), 'FLAG01C': (205.9, 19.68, 80.49), None: (209.4, 19.3, 79.5)}, 6.)

def make(state='whole'):
    b = Building(metal(SIDE), 'whole', pages=2, keep=['R_LIGHT', 'R_LIGHT2', 'B_LIGHT', 'B_LIGHT2', 'G_LIGHT', 'G_LIGHT2', 'RAILS']); b.look |= dict(dusty=.1, reach=14.); hull(b); galleries(b); tower(b)
    b.casts([(x * .985, (y + 18) * .96 - 18) for x, y in OUT], (4, 45)); b.cast.append(solid([[(x, y, z) for x, y in box(x0, 209.4, 24, 42.8)] for x0, z in ((173.6, 45), (189, 78))], 0)); b.casts([(211.6 + x, 33.25 + y) for x, y in ring(7, 8, 22.5)], (45, 82.6)); b.casts([(211.6 + x, 33.25 + y) for x, y in ring(1.6, 6)], (82, 104)); b.casts([(211.6 + x, 33.25 + y) for x, y in ring(2.7, 8)], (104, 111)); b.casts(box(192, 207.6, 14, 52.4), (63.2, 69)); return b
