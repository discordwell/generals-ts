# America's war factory: a long hall with a silver shoulder along each side and a raised middle roof with two rows of small windows, a gate between two pillars, beside it a power house with two chimneys, the pad on which vehicles are mended, and the foot of its crane. The gate itself (warfactory_usa_door.py) and the crane (warfactory_usa_crane.py) are models of their own.
from buildings.warfactory_parts import *

REPLACES = {s: [f'abwarfact_{k}{n}'.rstrip('_') for n in ('', 's', 'n', 'ns')] for s, k in (('whole', ''), ('damaged', 'd'), ('ruin', 'e'))}
HIDDEN = {'whole': 'LINE02 LADDER01 LADDER02', 'damaged': 'LINE02 LADDER01 LADDER02', 'ruin': 'LINE02 LADDER01 LADDER02 PLANE10'}          # its two yellow lamps beside the gate, PYRAMID01 and 02, stay: they shine by day too, which nothing of ours can, and no soot and no sand gets on them
# What it has suffered. How far the roof of the hall has come down, at places along it from behind to the front, in rows from its right eaves over the raised roof to its left eaves; the same of the power house. holes: (x, y, height while it still stood, radius). fires: (x, y, z, radius)
EAVES, RIDGE = (MID - 26, MID + 26), (MID - 11.5, MID + 11.5)
FOLDS = {'damaged': dict(hall=bend((-42, 3, 29, 38.4), {EAVES[0]: (0, .6, 0, 0), RIDGE[0]: (-.4, 3.4, 1, 0), RIDGE[1]: (.6, 6, 2.4, 0), EAVES[1]: (0, 3, 0, 0)}, 5, 27), power=(None, ())),
         'ruin': dict(hall=bend((-42, -27, 3, 25, 38.4), {EAVES[0]: (15, 13.5, 12, 4.5, 0), RIDGE[0]: (14, 9, 17, 8, 1), RIDGE[1]: (13, 9.5, 17, 8.5, 1), EAVES[1]: (7, 5, 13.5, 4, 0)}, 2, 23), power=bend((-36, -14, 6, 10), {26: (0, 1, 7, 7), 38: (0, 2, 8, 7), 50: (1, 0, 4, 5)}, 3, 18))}
WOUNDS = {'damaged': dict(hall=[(9, -6, 27, 5.4), (-15, MID + 8, 36.5, 5), (-17, -53, 26, 5), (25, -3.4, 12, 3.2)], power=[(6, 45, 18, 4.2), (-6, 31, 20, 3.2)]),
          'ruin': dict(hall=[(1, -9, 28, 6.8), (-10, MID + 5, 37, 7), (21, MID + 8, 36, 4.5), (-41, MID + 3, 36, 7), (-24, -52, 28, 8.5), (20, -3.4, 12, 5.5)], power=[(4, 37, 24, 6.5), (8.5, 29, 12, 4.6), (-29, 46, 18, 5)])}
FIRES = {'damaged': [(8, -8, 24, 11), (-15, MID + 9, 34, 9), (-16, -50, 27, 10), (25, 0, 5, 9), (-6, 4, 5, 9), (5, 46, 15, 6.5), (-7, 30, 18, 6), (-34, 36, 5, 8), (22, 7, .5, 9), (48, 13, 1, 10), (37, 34, 2, 7), (-13, 53, 3, 9), (46, -41, 1, 8)],
         'ruin': [(2, -10, 15, 16), (-10, MID + 2, 23, 13), (20, MID + 4, 29, 11), (-38, MID, 20, 13), (-26, -50, 15, 15), (12, -54, 15, 13), (28, -4, 10, 13), (40, -9, 12, 8), (40, -50, 9, 9), (3, 36, 14, 14), (-20, 48, 8, 12), (-34, 36, 7, 12), (-34, 6, 1, 14), (22, 12, .5, 14), (50, 14, 1, 12), (48, -29, 1, 14), (30, 46, 1, 12), (-9, 53, 1, 8), (-14, 20, 2, 13), (40, 42, 6, 8), (-10, -61, 1, 11), (50, -56, 1, 8), (-22, 36, 26, 8)]}
INSIDE, IRON_ = rgb(104, 94, 78), IRON * .8
steel = metal(STEEL_); iron = metal(IRON_); sheet = metal(SHEET); foot_ = concrete(FOOT * .97, (11, 9), 5)

def yardfloor(c):
    """Pale concrete in large plates, yellow lines where nothing may stand, worn where vehicles turn"""
    concrete(YARD, (14, 14), seed=6)(c); blotch(c, 1.05, .9, .05, 11); d = np.maximum(np.abs(c.x - 3.2) - 47.2, np.abs(c.y + 2.8) - 57.8); c.lay(.5 * band(-.45, .45, d, .12), GOLD * .9)
    for x0, x1, y0, y1 in ((4.5, 29, 6.5, 22.5),): q = np.maximum(np.abs(c.x - (x0 + x1) / 2) - (x1 - x0) / 2, np.abs(c.y - (y0 + y1) / 2) - (y1 - y0) / 2); c.lay(.5 * band(-.4, .4, q, .12), PAINT); stripes(c, .0 * c.all)
    c.lay(.4 * step(.5, .68, cloud(c.P, .055, 8, 3)), rgb(122, 108, 86)); driven(c); ahead = np.arctan2(c.y + 14, c.x - 24); far = np.hypot(c.x - 24, c.y + 14)
    treads(c, far - 22.5, ahead * 22.5, .62 * (ahead > -.9) * (ahead < 1.35), 6.2, 3.4, 4); treads(c, c.y - 14.6 - 2.5 * np.sin(c.x / 14), c.x, .52 * (c.x > 3), 8, 3, 6); oil(c, [(27, 30, 5), (31, 13, 3.6), (13, 12, 4.2), (-32, 24, 4), (14, 33, 3), (45, 53, 4), (-8, 53, 4)], .55); veil(c, drifts(c, .1, 1.1))
def driven(c):
    """What tanks have left before the gate: three ways out of it, none quite straight"""
    for y, turn, much, half, wide, seed in ((0, .004, .85, 7, 3.9, 1), (1.6, -.022, .6, 6.6, 3.7, 2), (-2.6, .03, .5, 5, 2.4, 3)): treads(c, c.y - MID - y - turn * (c.x - 38) ** 2, c.x, much * (c.x > 37) * (np.abs(c.y - MID) < 15.5), half, wide, seed)
def ramp(c):
    """Before the gate: pale concrete with America's sign on it, a star over a bar on a shield, yellow and black at its sides"""
    concrete(rgb(186, 176, 152), (16, 15.4), seed=8)(c); u, v = c.y - MID, c.x - 46; r = np.hypot(u, v); stripes(c, step(13.7, 13.9, np.abs(u)), 1.7); wear = .62 + .3 * step(.62, .4, cloud(c.P, .3, 5, 2)); d = shielded(u, v - .5, 1.6); c.lay(.85 * step(.1, -.1, d), rgb(62, 88, 120)); c.lay(wear * band(-.95, -.3, d, .1), PAINT); c.lay(wear * star(u, v - 1.9, 3.5), PAINT); c.lay(wear * step(.1, -.1, np.maximum(np.abs(u) - 2.1, np.abs(v + 2.6) - .5)), PAINT); driven(c); oil(c, [(45, MID + 2, 2.6), (41, MID - 5, 1.8)], .4); veil(c, drifts(c, .1, 1.2, 3, .08))
def padfloor(c):
    """Where vehicles are mended: white paint, red and white at both sides, a yellow field in the middle; rubber where their tracks stand, oil between them, scratches"""
    concrete(rgb(218, 210, 184), (17.4, 30), seed=4)(c); y = c.y - 16.2; q = (c.x + np.abs(y)) / 3.4; side = step(11.9, 12.1, np.abs(y)) * step(14.4, 14.2, np.abs(y)); on = step(.45, .55, np.abs(q % 1 - .5) * 2); c.lay(side * on, rgb(184, 74, 42)); c.lay(side * (1 - on), PAINT)
    d = np.maximum(np.abs(c.x - 48.5) - 9, np.abs(y) - 6); c.lay(.8 * band(-.9, 0, d, .1), GOLD); c.lay(.34 * step(.44, .66, cloud(c.P * V(.5, 1, 1), .16, 7, 3)), rgb(96, 86, 70)); treads(c, y, c.x, .78, 8.7, 4., 5); treads(c, y - .03 * (c.x - 48), c.x, .5, 7.4, 3.6, 7); oil(c, [(47, 16.4, 4.4), (53, 18, 2.6), (41, 14.6, 2.4), (61, 11, 1.8), (36, 21, 1.6)], .7); veil(c, drifts(c, .08, 1.05, 5, .06) * (1 - .65 * side))
    c.lay(.4 * step(.72, .8, cloud(c.P * V(.16, 2.2, 1), .8, 3, 2)) * step(9, 6, np.abs(y)), rgb(70, 62, 52))
def checker(c): metal(rgb(150, 150, 144))(c); c.lies -= .9; c.lay(.5 * step(.45, .62, cloud(c.P, .22, 6, 3)), rgb(92, 82, 70)); c.lay(.6 * step(.64, .74, cloud(c.P * V(.25, 2.4, 1), .7, 9, 2)) * (c.N[:, 2] > .8), rgb(206, 204, 196)); c.col = c.col * (.9 + .16 * ridges(c.x + c.y, 1.5) * ridges(c.x - c.y, 1.5))[:, None]; c.lay(step(.55, .3, c.edge) * (c.N[:, 2] > .5) * .6, GOLD)
def hallfloor(c): concrete(rgb(120, 114, 102), (12, 12))(c); u = np.abs(c.y - MID); c.lay(.8 * band(12.6, 13.4, u), GOLD); c.lay(.35 * step(10, 8, u) * step(.4, .7, cloud(c.P, .15, 3, 2)), SOOT); c.glow = c.glow + LAMP * (.34 * step(24, 6, u))[:, None]; c.lies -= 1

def skylight(c):
    """Two small panes in a pale frame, which lie on a slope; lit by night"""
    metal(SHEET * 1.14)(c); on = c.LN[:, 2] > .8; a, b = (c.a + 2) / 2 % 1 - .5, c.b; pane = on * step(.43, .36, np.abs(a)) * step(1.5, 1.4, np.abs(b)) * step(.1, .2, np.abs(b)); k = step(-1.5, 1.5, b); c.lay(pane, mix(rgb(52, 54, 52), rgb(112, 118, 116), .7 * k)); c.rough = c.rough - .3 * pane; c.lies -= pane; c.glow = c.glow + rgb(255, 234, 150) * pane[:, None]
def grating(c):
    """Flat steel bars over a dark shaft"""
    metal(SHEET)(c); on = (c.N[:, 2] > .8) * step(.5, .6, c.edge); c.lay(on * (.66 + .34 * ridges(c.x, 1.5)), DARK); c.lies -= on * .7
def deck(c):
    """Flat grey felt in wide sheets, dust in large fields, dirt beside what stands on it"""
    concrete(rgb(138, 126, 108), (9.6, 200), seed=12)(c); u = np.abs(c.y - MID); c.lay(.5 * step(.46, .68, cloud(c.P, .09, 14, 3)), rgb(92, 82, 70)); c.lay(.35 * step(.55, .72, cloud(c.P, .07, 15, 2)), rgb(178, 164, 138)); c.lay(.6 * step(12.6, 9.4, u) * (c.x < 27), rgb(66, 58, 50)); c.lay(.45 * step(14.2, 16, u), rgb(74, 66, 56)); veil(c, drifts(c, .35, 1.2, 7), np.c_[c.x * .9, c.y * .25])
def shaft(c):
    """A dark grille that lies in a roof: bars along X over a black hole, in a narrow frame"""
    steel(c); on = (c.N[:, 2] > .8) * step(.45, .55, c.edge); c.lay(on * (.72 + .28 * ridges(c.y, 1.15)), DARK * .8); c.lies -= on
def grille(c):
    """The same, longer than wide, its bars across it"""
    steel(c); on = (c.N[:, 2] > .8) * step(.3, .4, c.edge); c.lay(on * (.7 + .3 * ridges(c.x, 1.3)), DARK * .8); c.lies -= on
def rotor(c):
    """A round fan in a wall: dark, before it a cross of pale bars, a ring and a hub"""
    steel(c); q = np.hypot(c.b, c.c); inside = step(1.82, 1.74, q); cross = np.minimum(np.abs(c.b), np.abs(c.c)); c.lay(inside, DARK * .7); c.lay(inside * np.maximum(np.maximum(step(.24, .16, cross), step(.62, .54, q)), band(1.08, 1.32, q, .08)), rgb(186, 176, 152)); c.lies -= inside
def ridge(c):
    """The raised roof: pale sheet on its slopes, along the middle dark felt with its seams, and dirt"""
    metal(SHEET)(c); joints(c, (5.75, c.x, .9), dark=.22, wide=.16); mid = step(4.9, 4.7, np.abs(c.y - MID)) * (c.N[:, 2] > .8); c.lay(mid, DECK * (.9, .92, .88)); c.lay(.35 * mid * step(.45, .7, cloud(c.P, .1, 4, 2)), rgb(150, 132, 102)); veil(c, drifts(c, .4, .95, 9, .07) + .1 * (1 - mid), np.c_[c.x * .5, c.y * .12], 5, .9); c.col = c.col * (1 - .2 * mid * np.exp(-((c.x / 5.75 % 1 - .5) / .04) ** 2))[:, None]
def lamp(c): steel(c); c.lay((c.N[:, 2] < -.5) * 1., rgb(250, 232, 180)); c.glow = c.glow + LAMP * (c.N[:, 2] < -.5)[:, None]

def warning_lamp(c): c.lay(c.all, rgb(112, 30, 22)); c.glow = c.glow + rgb(255, 92, 40); c.lies -= 1
def ladder(b, path, wide, paint=IRON_ * .55):
    """Two rails and rungs along a path of (x, y, z); `wide`: from one rail to the other, as a vector"""
    w = V(*wide) / 2
    for s in (1, -1): b.tube([V(*q) + w * s for q in path], .36, paint, 5, fine=.5)
    p = np.array(path, float); long = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; at = np.arange(1., long[-1], 1.9); q = np.stack([np.interp(at, long, p[:, k]) for k in range(3)], -1); b.rods([(m - w, m + w) for m in q], .25, paint)

def footing(b):
    """The sloping foot of the hall, which stays when all above it comes down"""
    foot = [(37, -15.2), (42.9, -15.2), (42.9, -4), (39.6, -4), (39.6, -1.8), (9.2, -1.8), (9.2, 5), (-27.4, 5), (-27.4, -1.8), (-35.7, -1.8), (-35.7, -59.4), (39.6, -59.4), (39.6, -57.2), (42.9, -57.2), (42.9, -46), (37, -46)]
    b.walls(foot, (-2.5, 4.2), 2.4, closed=False, lean=1.3, paint=foot_)
def hall(b):
    ruin = b.state == 'ruin'
    X0, X1, Y0, Y1 = -34, 38.4, MID - 27.2, MID + 27.2; EAST = np.array([[0, 0, 1, X1], [1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 0, 1.]])
    belts = [opening(0, X1 - x, 8.4, 3.6, 12, deep=1.1, fill=lambda c, u, v: (c.lay(c.all, DARK * 1.3), c.__dict__.update(glow=c.glow + rgb(210, 206, 170) * .6 * step(9, 2, v)[:, None], lies=c.lies - 1))) for x in (-17, -5)]   # behind them it is dark
    b.walls([(X1, Y1), (X0, Y1), (X0, Y0), (X1, Y0)], (-.5, 23.6), 1.4, belts, closed=False, paint=lambda c: (boards(c), c.lay((c.y > -4) * band(-24, 5.5, c.x) * (c.z < 18.6), INSIDE * .5)), inside=lambda c: (c.lay(c.all, INSIDE), c.__dict__.update(glow=c.glow + LAMP * .3))); b.floor(box(X0 + 1, X1 + 1, Y0 + 1, Y1 - 1), .7, hallfloor)
    # The front with the gate, whose upper corners are cut off, in a frame of steel with yellow and black at its sides
    gate = [(MID - 16, 0), (MID - 16, 16.8), (MID - 9.2, 23), (MID + 9.2, 23), (MID + 16, 16.8), (MID + 16, 0)]
    b.add([panel(EAST, [(Y0, 0), *gate, (Y1, 0), (Y1, 23.6), (Y1 - 11, 28.3), (Y0 + 11, 28.3), (Y0, 23.6)])]); q = np.array(gate); d = unit(np.diff(q, axis=0)); deep = 1.3
    for (a, e), v in zip(zip(q, q[1:]), d): n = V(0, v[1], -v[0]); P = np.array([[(X1, *a), (X1, *e)], [(X1 - deep, *a), (X1 - deep, *e)]]); b.add([grid(P, np.broadcast_to(n, P.shape))], iron)
    frame = [(MID + s * y, z) for s, y, z in ((-1, 16.3, .5), (-1, 16.3, 17), (-1, 9.3, 23.3), (1, 9.3, 23.3), (1, 16.3, 17), (1, 16.3, .5))]
    for i, (a, e) in enumerate(zip(frame, frame[1:])): b.bar((X1 + .3, *a), (X1 + .3, *e), [(-.6, -.7), (.6, -.7), (.6, .7), (-.6, .7)], (lambda c: (iron(c), stripes(c, c.all, 1.5, c.z + c.x + c.y))) if i in (0, 4) else iron)
    for s in (1, -1):
        y = lambda q: MID + s * q
        # A pillar on each side of it, with its strip, its cap and its lamp
        ys = sorted((y(16.2), y(25))); b.box((36, 41), ys, (0, 23.5)); strip(b, (36, 41.5), (ys[0] - .5, ys[1] + .5), (22.6, 25), (.7, .7 * s)); cap = quarter(y(24.6), y(16.2), 24.8, 28.6, 7); shell(b, (36, 40.9), cap, silver, close=24)
        # Its shoulder: silver sheet with seams, a strip of the army's colour below
        arc = quarter(y(26.2), y(16), 24.8, 30.4, 8 - b.hurt); shell(b, (-32.6, 36.4), arc, silver, close=23, rows=2 + 4 * (b.state == 'damaged')); rib(b, [-32.1 + 6.15 * i for i in range(12)], arc, silver)
        strip(b, (X0 - .4, X1 + .3), sorted((y(25.2), y(27.8))), (22.6, 25), (0, s)); strip(b, (X0 - .5, X0 + 2), sorted((y(11), y(26))), (22.6, 25), (-1, 0))
    # The deck between the shoulders, above the gate a silver lip with lamps, and the raised roof
    b.floor(box(X0, X1, MID - 16.2, MID + 16.2), 28.3, deck); b.bar((37.2, MID - 14.5, 0), (37.2, MID + 14.5, 0), [(1.2, 29), (-.9, 28.8), (-2.4, 27.6), (-2.4, 26.4), (1.2, 26.4)], silver); b.share(solid([[(x, y, z) for x, y in ((-.6, -1.5), (.6, -1.5), (.6, 1.5), (-.6, 1.5))] for z in (-.5, .1)], .1), lamp, [put((39, MID + y, 26.3)) for y in (-9, 0, 9)])
    for s in (1, -1): b.box((29.6, 35.6), sorted((MID + s * 6.2, MID + s * 11)), (27.8, 28.9), shaft, w=.2, fine=1.2)   # on the deck two dark grilles behind the gate, and beams from the shoulders to the raised roof
    b.share(solid([[(x, y, z) for x, z in ((-.55, -.3), (.55, -.3), (.55, .75), (-.55, .75))] for y in (-3.6, 3.6)], .12 * (not ruin)), metal(rgb(186, 176, 152)), [put((-30.6 + 5.75 * i, MID + s * 12.7, 28.4)) for s in (1, -1) for i in range(10)])
    b.walls(box(-39.8, 27, MID - 9, MID + 9), (28, 34.8), .8); b.walls(box(-41, -33, MID - 11, MID + 11), (-.5, 33), 1, [door(3, 17, 5, .6, 9, rgb(120, 118, 104))]); b.add([panel(np.array([[0, 0, 1, 27.15], [1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 0, 1.]]), box(MID - 5.5, MID + 5.5, 29.6, 33.6))], lambda c: (c.lay(c.all, DARK * 1.3), np.multiply(c.col, (.7 + .9 * ridges(c.z, 1.1))[:, None], out=c.col)))
    top = [(-12, 34.9), (12, 34.9), (12, 35.7), (4.8, 37.8), (-4.8, 37.8), (-12, 35.7)]; b.bar((-41.6, MID, 0), (29.5, MID, 0), top, ridge)
    slope = math.degrees(math.atan2(2.1, 7.2)); L = solid([[(x, y, z) for x, y in ((-2.1, -2.1), (2.1, -2.1), (2.1, 2.1), (-2.1, 2.1))] for z in (-.3, .5)], .2 * (not b.hurt))
    b.share(L, skylight, [put((-38 + 5.75 * i, MID + s * 8.4, 36.75), turned(('x', -s * slope))) for s in (1, -1) for i in range(12)], fine=1.3)
    b.box((10.6, 15.3), (MID - 1.7, MID + 3.1), (37.5, 38.8), grating); b.box((-23.4, -18.7), (MID - .8, MID + 4), (37.5, 38.8), sheet); b.box((-35.6, -26.4), (MID - 4, MID + .8), (37.6, 38.8), grating)
    # Ladders, in front over its shoulder and behind up to the roof
    if b.state != 'whole': ladder(b, [(25, 4.5, .8), (29, .5, 14), (31.6, -2, 23.5)] if not ruin else [(17, 9, 1), (29, 13, 1.6), (40, 13.5, 1)], (3.6, -.8, .3) if not ruin else (.6, 3.9, .2))
    else: ladder(b, [(30.3, -1.7, .6), (30.3, -2.3, 22.6), (30.3, -2.9, 25.6), (30.3, -4.6, 28), (30.3, -7.6, 29.9), (30.3, -11, 30.8)], (4, 0, 0))
    if not ruin: ladder(b, [(-41.8, MID - .5, .6), (-41.8, MID - .5, 35.5)], (0, 4, 0))

FANS = {'whole': dict(FAN03=((-.4, MID + .3, 39.9), (0, 0, 1), 2.5), FAN01=((21.4, MID + .3, 39.9), (0, 0, 1), 2.5)), 'damaged': dict(FAN03=((-.4, MID + .3, 38.6), (.22, 0, .97), 5), FAN01=((21.4, MID + .3, 39.9), (0, 0, 1), 4.4)), 'ruin': dict(FAN03=((-.4, MID + .3, 26.4), (.22, 0, .97), 6), FAN01=((14.1, MID + .3, 30.9), (-.43, 0, .9), 6.5))}
def annex(b):
    """Where the two belts run into the hall"""
    lit = lambda c: (c.lay(c.all, INSIDE), c.__dict__.update(glow=c.glow + rgb(210, 206, 170) * .55)); green = concrete(rgb(150, 150, 130), None, top=18); b.walls([(6, -3), (6, 3.2), (-24.5, 3.2), (-24.5, -3)], (-.5, 19), 1.2, [window(1, 6 - x, 8.8, 1.4, 14, deep=None, frame=.5) for x in (-17, -5)], closed=False, paint=green, inside=lit); arc = quarter(3.4, -3.6, 18.8, 22.8, 6); shell(b, (-24.7, 6.2), arc, silver, close=18); rib(b, [-24 + 5.9 * i for i in range(6)], arc, silver)
    for x in (-17, -5): b.box((x - 4.3, x + 4.3), (-4, 26.6), (.4, 3.8), iron); [b.box(sorted((x + s * 3.75, x + s * 4.5)), (3, 26.6), (3.6, 6), lambda c: (steel(c), stripes(c, .9 * (c.z > 5.2), 1.3, c.y + c.z))) for s in (1, -1)]
    b.box((-24.8, 1.8), (5, 24.8), (-.5, 1.4), concrete(STONE * .8, (9, 20)))

TILT = {'whole': ((), ()), 'damaged': ((('y', -15),), (('x', -35), ('z', -12))), 'ruin': ((('x', -61), ('z', 14)), 'down')}
def power(b):
    """The power house: a low hall with silver eaves, louvres in front, a shaft with a sloping grille, two chimneys"""
    X0, X1, Y0, Y1, mid = -36, 9, 26.4, 49, 37.7; walls_ = lambda c: (boards(c), np.multiply(c.col, (.76, .79, .84), out=c.col)); dim = lambda c, u, v: (c.lay(c.all, DARK * .35), np.subtract(c.lies, 1, out=c.lies)); lit = lambda c, u, v: (c.lay(c.all, DARK * .35), c.__dict__.update(glow=c.glow + rgb(226, 206, 104) * (.32 * (.45 + .55 * step(12, 1, v)) * (.75 + .25 * step(0, 9, u)))[:, None], lies=c.lies - 1)); b.walls(box(X0 - 1.6, X1 + 2.4, Y0 - 1.6, Y1 + 2.2), (-2.5, 4.2), 2.2, lean=1.2, paint=foot_)
    b.walls(box(X0, X1, Y0, Y1), (-.5, 17.5), 2.3, [opening(0, 36 - 11, 22, 1.4, 12.5, deep=2, fill=lambda c, u, v: (c.lay(c.all, DARK * .8), c.__dict__.update(glow=c.glow + LAMP * .35, lies=c.lies - 1)), frame=.6), opening(1, 11.3, 17.4, 5, 15.4, deep=1.4, fill=lambda c, u, v: c.lay(c.all, DARK * .7), frame=.7), opening(3, 11.3, 14, 6, 15, deep=1.4, fill=dim, frame=.7), opening(2, X1 + 1.6, 18.4, 5, 15.6, deep=1.4, fill=lit, frame=.7)], paint=walls_)
    slat = lambda half: solid([[(x, y, z) for x, z in ((-.4, 0), (-.4, .55), (.2, .3), (.2, -.3))] for y in (-half, half)], .12 * (b.state != 'ruin')); bars = metal(rgb(168, 152, 124)); b.share(slat(8.6), bars, [put((X1 - .1, mid, 6.9 + 2.3 * i)) for i in range(4)]); b.share(slat(6.9), bars, [put((X0 + .1, mid, 7.6 + 2.1 * i), about('z', 180)) for i in range(4)]); b.box((X1 - .9, X1 + .5), (mid - .5, mid + .5), (4.6, 15.4), steel)
    b.share(solid([[(x, y, z) for y, z in ((-.4, 0), (-.4, .55), (.2, .3), (.2, -.3))] for x in (-9.2, 9.2)], .12 * (b.state != 'ruin')), bars, [put((-1.6, Y1 - .1, 7.1 + 2.3 * i)) for i in range(4)])
    for s in (1, -1): y = lambda q: mid + s * q; arc = quarter(y(12), y(6.8), 16.8, 19.9, 6 - b.hurt); shell(b, (X0 - .6, X1 + .7), arc, silver, close=16.6); rib(b, [X0 + .2 + 6.35 * i for i in range(8)], arc, silver)
    b.add([panel(np.array([[0, 0, k, x], [k, 0, 0, 0], [0, 1, 0, 0], [0, 0, 0, 1.]]), box(*sorted((k * (mid - 7), k * (mid + 7))), 15, 19.9)) for x, k in ((X1 + .1, 1), (X0 - .1, -1))]); b.floor(box(X0 - .1, X1 + .1, mid - 6.9, mid + 6.9), 19.8, sheet)
    dark = lambda c: (metal(rgb(88, 87, 80))(c), veil(c, drifts(c, .2, .85, 11, .09), np.c_[c.x * .6, c.y * .15], 6)); b.bar((0, 30.7, 0), (0, 44.7, 0), [(30, 19), (-6.6, 19), (.6, 25), (30, 25)], dark)
    M = along((6.2, mid, 19.7), (.9, mid, 24.4)); b.box((.2, 6.6), (-6, 6), (-.2, .35), sheet, at=[M]); b.share(solid([[(x, y, z) for x, y in ((0, -.28), (5.6, -.28), (5.6, .28), (0, .28))] for z in (0, .5)], .1 * (not b.hurt)), metal(rgb(170, 184, 168)), [M @ put((.6, y, .3)) for y in np.linspace(-5, 5, 11)]); b.add([panel(M @ put((.6, 0, .38)), box(0, 5.6, -5.4, 5.4))], DARK * 1.2)
    for s in (1, -1): b.share(lathe([(0, 2.1), (.45, 2.1), (.45, 1.8), (.12, 1.76), (.12, 0)], 16, .08) if b.state != 'ruin' else lathe([(0, 2.1), (.45, 2.1), (.45, 0)], 10, 0), rotor, [put((x, mid + s * 7, 22.5), about('z', s * 90)) for x in (-2.4, -7.1)], fine=1.3)
    for x in (-13.4, -23.2): b.box((x - 3.4, x + 3.4), (41.6, 44.4), (24.8, 25.6), grille, w=.14, fine=1.2)
    b.box((-8.3, -1.6), (34.2, 41.2), (24.8, 26), grating)
    b.box((-28.4, -8.4), (49, 54.4), (-2, 5), foot_); [b.pipe([(x, 47.9, 12), (x, 52, 12), (x, 52, 4.5)], 1.15, rgb(150, 150, 142), 9 - 3 * b.hurt) for x in (-25, -20, -15.3)]

def chimneys(b):
    """Two on the power house, pale concrete, each with a ladder on the side from which one plays, a cap of the army's colour and two small lamps, dark by day. Hit, they lean; in the ruin one has fallen over the fence, its open mouth out on the sand."""
    def concrete_(c, front): concrete(rgb(246, 244, 234), None)(c); joints(c, (3.3, c.a, 0), dark=.25, wide=.2); c.lay(.3 * step(6, 0, c.a), rgb(110, 100, 84)); side = (c.b * front[0] + c.c * front[1]) > 0; u = c.b * front[1] - c.c * front[0]; c.lay(.8 * side * step(1.5, 1.35, np.abs(u)) * band(1.5, 19.4, c.a, .1), rgb(118, 108, 92))
    round_ = {'whole': 18, 'damaged': 14, 'ruin': 12}[b.state]
    for x, tilt, low in zip((-23.2, -13.4), TILT[b.state], (1.2, 0) if b.state == 'ruin' else (0, 0)):
        down = tilt == 'down'; at = along((-4.7, 51.1, 4.7), (17.7, 61.8, 3.9)) if down else put((x, 36.7, 24.6 - low), turned(*tilt) @ UP); first = len(b.pieces)
        front = V(.34, .94) if down else (UP.T @ V(.57, .82, 0))[1:]; q = math.degrees(math.atan2(front[1], front[0])); r = lambda a: 4.05 - 1.1 * (a - 1.2) / 19; M = lambda a: at @ put((a, 0, 0), about('x', q)) @ put((0, r(a), 0))          # front: where its ladder is, across its axis
        b.round([(.8, 0), (0, 4.1), (1.2, 4.1), (20.2, 2.95)] if down else [(0, 4.6), (1.2, 4.6), (1.2, 4.05), (20.2, 2.95)], at, lambda c, front=front: concrete_(c, front), round_); pale = concrete(rgb(255, 253, 244), None)
        b.share(solid([[(x, y, z) for x, y in ((-.27, -.3), (.27, -.3), (.27, .5), (-.27, .5))] for z in (-1.3, 1.3)], 0), pale, [M(a) for a in np.arange(2.3, 19.3, 1.85)], fine=1.3); ends = M(1.5)[:3, 3], M(19.4)[:3, 3]; side = (at[:3, :3] @ about('x', q))[:, 2]
        b.share(solid([[(x, y, z) for y, z in ((-.25, -.2), (.25, -.2), (.25, .2), (-.25, .2))] for x in (0, math.dist(*ends))], 0), pale, [along(ends[0] + side * s, ends[1] + side * s) for s in (1.45, -1.45)])
        for p in b.pieces[first:]: p.clean = .7 * down
        lamps = [at @ put((21.5, 3.3 * math.cos(q), 3.3 * math.sin(q)), along((0, 0, 0), (0, math.cos(q), math.sin(q)))[:3, :3]) for q in (-.75, 2.4)]; first = len(b.pieces)
        def cap(c, lamps=lamps): colour(c); k = step(2.45, 2.35, np.hypot(c.b, c.c)); c.lay(k, DARK * .6); c.lies -= k; c.team = c.team * (1 - k); [lamp_glow(c, M_[:3, 3], rgb(255, 84, 36) * (1 - k)[:, None], 1.7, .3) for M_ in lamps]; [lamp_glow(c, M_[:3, 3], rgb(255, 110, 50) * (1 - k)[:, None], .9, .7) for M_ in lamps]
        b.round([(19.6, 3.05), (19.6, 3.45), (23.5, 3.25), (23.5, 2.4), (20, 2.2), (20, 0)], at, cap, 18 if down else round_); skyward(b, first); b.pieces[-1].clean = down * 1.
        b.round([(-.3, .62), (.3, .58), (.6, .4), (.72, 0)], lamps, warning_lamp, 7, w=0, fine=2.4); b.pieces[-1].clean = 1.

def pad(b):
    b.slab(box(31, 65.8, 1.4, 31.2), .8, 3, padfloor); [b.bar((37.4, y, 0), (37.4, y + 4.8, 0), [(6, .5), (4.8, 1.6), (-4.8, 1.6), (-6, .5)], checker) for y in (5, 22.4)]
    b.stack(box(31.4, 47.4, 35.9, 50.7), [(-2, -.5), (0, 0), (4.4, 1.9)], foot_); pale = concrete(rgb(188, 184, 176), None, top=13.5); b.stack(box(34.9, 43.9, 39.2, 47.8), [(4, 0), (13.4, .9)], pale); first = len(b.pieces); b.stack(box(35.5, 43.3, 39.8, 47.2), [(13.2, 0), (15, .1)], colour); skyward(b, first); spare(b, first); b.stack(box(35.9, 42.9, 40.2, 46.8), [(14.5, 0), (15.4, 0)], sheet)

def yard(b):
    b.slab(box(-47.1, 53.5, -63.8, 58.2), .6, 3, yardfloor, fine=.75); b.bar((45.4, -46, 0), (45.4, -15.2, 0), [(-7.4, .5), (-7.2, .9), (4.5, 1.3), (6.5, 1.3), (6.5, .5)], ramp)
    b.box((11.2, 25.4), (40.6, 43.5), (0, 5.2), foot_); [b.crate((x, y, z), (l, w, h), t, rgb(150, 128, 72)) for x, y, z, l, w, h, t in ((21, 53.2, .6, 6, 5.4, 3.2, -18), (17, 47.3, .6, 8, 5, 2.8, 14), (20.6, 52.6, 3.8, 4.4, 3.6, 2, 20), (25.4, 48.5, .6, 2.6, 6.6, 2.4, -14))]
    for x, y, t in ((-36, 13.2, 4), (-36, 5.5, -20)): b.crate((x, y, .6), (5, 5, 4.4), t, rgb(112, 84, 56))
    girder = [(-.9, 0), (.9, 0), (.9, .35), (.25, .4), (.25, 1.3), (.9, 1.35), (.9, 1.7), (-.9, 1.7), (-.9, 1.35), (-.25, 1.3), (-.25, .4), (-.9, .35)]
    for i, (x, t) in enumerate(((-31.2, 92), (-28.6, 105), (-29.4, 112))): b.bar((-7.5, 0, 0), (7.5, 0, 0), girder, metal(rgb(150, 74, 52)), at=put((x, 14, .6 + 1.7 * (i == 2)), turned(('z', t))), w=.1)
    wire_ = lambda *path: b.fence([(*q, 0) for q in path], 12.6, 11, rgb(168, 170, 166))
    if not b.hurt: wire_((12.6, 57.2), (-46.4, 57.2), (-46.4, -62.4)); return
    ruin = b.state == 'ruin'; post = rgb(104, 104, 100) if ruin else rgb(150, 150, 146)
    if ruin:                                                              # the fallen chimney has pressed the front end of it flat
        xs, far = (14.5, 9.2, 3.8, -1.6), (8.6, 9.8, 9.1, 7.2)
        for i in range(3): at = np.array([[(xs[i], 57.2, .9), (xs[i + 1], 57.2, .9)], [(xs[i] + 1.4, 57.2 + far[i], .5), (xs[i + 1] + .8, 57.2 + far[i + 1], .5)]]); b.wires.append((b.part, at, upright(at), np.array([[(5.4 * i, 0), (5.4 * i + 5.4, 0)], [(5.4 * i, far[i]), (5.4 * i + 5.4, far[i + 1])]]) / WIRE)); b.rod(at[1, 0], at[1, 1], .2, post, 3)
        b.rods([((x, 57.2, .8), (x + 1.2, 57.2 + f, .6)) for x, f in zip(xs, far)], .26, post)
    b.crumpled([(-1.6 if ruin else 12.6, 57.2), (-46.4, 57.2), (-46.4, -62.4)], 8. if ruin else 12.6, post, low=.5, seed=4 + ruin, r=.28, least=.45 if ruin else .5, swing=2. if ruin else .8, most=8. if ruin else 1.6, gone=(2, 12, 13) if ruin else (14,))

def fallen(b, at, long, wide, *turns):
    """A piece of a shoulder that has come down: bent silver sheet with its seams"""
    t = np.linspace(-.75, .75, 5) * wide / 6; arc = [(6 * math.sin(q), 6 * math.cos(q) - 5) for q in t]; b.bar((-long / 2, 0, 0), (long / 2, 0, 0), arc + [(y * .97, z - .45) for y, z in arc[::-1]], lambda c: (silver(c), joints(c, (6.15, c.a, 2), dark=.35, wide=.3)), at=put(at, turned(*turns)), w=.08 * (b.state != 'ruin'))
def debris(b):
    """What lies inside under the holes, and round the walls"""
    ruin = b.state == 'ruin'; grey, n = rgb(112, 102, 84), 1 + ruin
    def pile(at, r, high, n, colour, seed): high > 1.5 and b.heap(at, r, high, colour, seed=seed, n=9); rx, ry = np.broadcast_to(r, 2); inner = round(n * .4) * (high > 0); b.litter((at[0], at[1], at[2] + high * .62), (rx * .5, ry * .5), inner, (1.8, 4.4), (WOODEN * .6, grey, IRON), seed, 45, .5); b.litter((at[0], at[1], at[2] + high * .12), r, n - inner, (1.5, 3.8), (WOODEN * .6, grey, IRON), seed + 7, 30, .5)
    for i, (x, y, z, r, high) in enumerate([(12, -9, .6, 8, 3), (-15, -24, .6, 9, 3), (-17, -50, .6, 8, 3)] + [(3, -12, .6, 13, 7), (-9, MID, .6, 14, 7), (25, MID - 8, .6, 7, 3), (-28, -49, .6, 9, 6)] * ruin): pile((x, y, z), r, high, 5, grey, i + 2)
    for i, (at, r, high, count) in enumerate([((21, 2, .5), (7, 4), 1.6 * n, 11), ((8, 52, .5), (5, 4), 1.4 * n, 9), ((-17, -60, .5), (8, 2.5), 1.3 * n, 8), ((20, 14, .5), (22, 12), 0, 12)] + [((-30, -60, .5), (12, 3), 3, 10), ((10, 30, .5), (9, 7), 2.6, 14), ((8, 3, .5), (14, 4), 3, 14), ((-38, 0, .5), (6, 12), 1.5, 9), ((46, 0, .5), (16, 30), 0, 18)] * ruin): pile(at, r, high, count, rgb(150, 136, 110), i + 40)
    beams = [((-4, MID + 14, 21), (26, MID + 15, 19)), ((8, -6, 20), (9, MID + 10, 24)), ((16, -6, 21), (15, MID + 10, 25))] if not ruin else [((-9, -7, 12), (14, -13, 3)), ((6, -4, 9), (2, MID, 6)), ((-17, MID + 9, 21), (-4, MID - 2, 9)), ((-33, -53, 11), (-20, -47, 4)), ((17, MID - 12, 21), (28, MID - 4, 25))]
    for a, e in beams: b.bar(a, e, [(-.9, -.8), (.9, -.8), (.9, .8), (-.9, .8)], metal(RUST * .8, rust=.4))
    fallen(b, (17, 5.5, 1.4), 12, 9, ('x', 28), ('z', -12)); fallen(b, (-22, -60.6, 2), 10, 6, ('x', 42), ('z', 5)); b.bent([(12, -3, 20), (7, -4, 19), (-15, -23, 34), (25, -3, 14)], 2, 3.4)
    if ruin:
        g = np.random.default_rng(12); round_ = [(x + g.uniform(-7, 7), y + g.uniform(-6, 6), g.uniform(1.6, 5.4)) for x, y in ((74, 46), (76, 36), (70, 52), (76, 6), (72, -6), (78, 0), (62, -14), (66, -24), (70, -32), (60, -42), (64, -54), (56, -70), (48, -72), (34, -74), (14, -72), (4, -76), (-10, -73), (-52, -68), (-60, -58), (-58, -44), (-64, -18), (-56, -8), (-62, 12), (-58, 24), (-56, 62), (-44, 70), (-30, 68), (22, 66), (30, 68), (40, 66), (52, 62), (60, 44), (62, 38), (58, -4), (60, -60), (26, -70), (-66, -4), (-54, 40))]; strewn(b, round_)
        b.tube([(63, -36, .5), (66, -33, 1.1), (71, -33.5, .5), (74, -30, .9)], .5, metal(COAL * 2.4, rust=.5), 5, fine=.8); b.tube([(34, 65, .4), (41, 66.5, 1.2), (46, 64.5, .5)], .5, metal(COAL * 2.4, rust=.5), 5, fine=.8); strewn(b, [(70, 41, 9), (20, -71, 8), (-57, 36, 8), (-60, -38, 7)], 9, (rgb(86, 84, 80), COAL * 2))
        fallen(b, (2, 8.5, 1.6), 16, 10, ('x', 20), ('y', 5), ('z', 20)); fallen(b, (32, 4, 1.2), 9, 8, ('x', 175), ('z', 50)); fallen(b, (-34, -61, 2), 13, 8, ('x', 50), ('z', -4)); fallen(b, (18, 31, 1.4), 9, 7, ('x', -20), ('z', 70)); fallen(b, (0, -16, 8), 16, 9, ('y', 24), ('x', 15), ('z', -10)); sink = FOLDS['ruin']['hall'][0]; b.bent([(x, y, z - sink(V(x, y, z)[None])[0]) for x, y, z in ((-8, -11, 27), (9, -8, 27), (-15, MID + 9, 36), (26, MID - 10, 35), (-19, -51, 27), (19, -3, 10))] + [(4, 32, 14), (9, 33, 8)], 2, 3)

def make(state='whole'):
    b = Building(boards, state, HIDDEN[state].split(), pages=2); hurt, ruin = b.hurt, state == 'ruin'; fires = [(x, y, z, r * (.62 if ruin else 1)) for x, y, z, r in FIRES.get(state, [])]; b.soot = [(x, y, z, 1.5 * r) for x, y, z, r in fires]; b.wiring = dict(colour=rgb(176, 178, 172) * (.3 if ruin else .5 if hurt else .9))
    b.look |= {'whole': dict(bright=.92), 'damaged': dict(bright=.9, dusty=.25), 'ruin': dict(bright=.86, dusty=.1)}[state]; yard(b); pad(b); footing(b)
    for part in (('hall', (hall, annex)), ('power', (power,))):
        first = len(b.pieces); [f(b) for f in part[1]]
        if hurt: sink, creases = FOLDS[state][part[0]]; broken(b, first, sink, [(x, y, z - (sink(V(x, y, z)[None])[0] if sink else 0), r) for x, y, z, r in WOUNDS[state][part[0]]], rough=None, creases=creases, rim=.3 if ruin else .6)
    winter(b, 0); chimneys(b); [ventilator(b, name, *q) for name, q in FANS[state].items()]; hurt and debris(b)
    if hurt: burnt(b, 0, fires, (V(.96, .98, 1.), .4, .79, .5) if ruin else (V(1, 1, 1), .2, 1., .2), shots=.8 if ruin else .35); b.soot = []      # the soot of the toolbox is a soft grey cloud: this one is black
    # The simple bodies that throw the shadow
    y0, y1 = MID - 26.8, MID + 26.8
    for x0, x1, low in ((-33.6, 38, 0),) if not ruin else ((-33.6, -16, 11), (-16, 16, 15), (16, 36, 7)):
        b.casts(box(x0, x1, y0, y1), (-1, 23 - low)); b.casts(box(x0, x1 - 2, MID - 19, MID + 19), (21 - low, 29.5 - low)); b.casts(box(x0 if x0 > -33 else -40, min(x1, 29), MID - 11.5, MID + 11.5), (27 - low, 36.5 - low - 3 * (state == 'damaged')))
    b.casts(box(-35.5, 8.5, 27, 48.5), (-1, 18 if not ruin else 15)); b.casts(box(-29, 4, 31, 44), (14, 24 if not ruin else 20))
    for x, tilt in zip((-23.2, -13.4), TILT[state]): M = put((x, 36.7, 24 - 2 * ruin), turned(*tilt)) if tilt != 'down' else along((-4.7, 51.1, 4.7), (17.7, 61.8, 3.9)) @ put((0, 0, 0), UP.T); b.cast.append([Sheet(world(M, q.at), q.normal @ M[:3, :3].T, q.flat, q.tri) for q in solid([[(3 * math.cos(a), 3 * math.sin(a), z) for a in np.arange(8) * math.pi / 4] for z in (0, 23)], 0)])
    b.casts(box(-24, 5.5, -4, 2.8), (-1, 20.5 if not ruin else 10)); b.casts(box(36, 40.6, MID - 24.6, MID - 16.4), (-1, 27)); b.casts(box(36, 40.6, MID + 16.4, MID + 24.6), (-1, 27)); b.casts(box(35.6, 43, 40, 47), (-1, 15))
    return b
