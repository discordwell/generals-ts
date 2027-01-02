# America's supply center: the pad on which the transport helicopters land, with its border, its circle and its cross; along it the store, a long hall with silver shoulders and three gates; behind the pad a raised dock with crates and two belts, the foot of the crane (supply_usa_crane.py), a small house into which the belts run, and the round tank with its red rim.
# The belts themselves stay the game's, since their picture runs.
from buildings.supply_usa_parts import *

REPLACES = {s: [f'absupplyct_{k}{n}'.rstrip('_') for n in ('', 's', 'n', 'ns')] for s, k in (('whole', ''), ('damaged', 'd'), ('ruin', 'e'))}
HIDDEN = {'whole': ['LINE02', 'MESH78', 'MESH10'], 'damaged': ['LINE02'], 'ruin': ['LINE02']}     # beside all that is solid: the wire, the ladder on the tank
X0, X1, Y0, Y1, MIDDLE = -37.3, 43.3, 11.2, 38, 24.6                      # the hall
HX0, HX1, HY0, HY1, RIDGE = -30, 3.5, -47.6, -24.1, -13.2                 # the small house
PAD, LANDS, DOCK, TANK = box(-.2, 40.2, -38, 10), V(20.24, -16.3), 4.4, V(10.6, -46.9)     # the pad, where a helicopter comes down on it, how high the dock is, the middle of the tank
GATES, BELTS = (6.4, 21.1, 36), ((-21.8, 2.6), (-5.15, .2))               # x of the gates; of the belts x and where each ends ahead of the house
INNER = rgb(104, 96, 82)
# The tank in ruins: how high its wall still is, by the side in degrees; where it is folded in (side, how deep, how wide to each side, from which height)
TEAR = [(-128, 24.6), (-54, 24.6), (-46, 22.4), (-38, 21.3), (-31, 17.4), (-22, 16.3), (-13, 12.2), (-5, 14.2), (4, 15), (13, 19), (26, 20.3), (35, 22.6), (48, 24.6), (126, 24.6), (137, 22), (149, 20.4), (160, 16), (174, 13), (189, 15.8), (203, 20), (217, 21.6)]
CREASES = [(-13, 3.3, 41, 6.4), (174, 2.2, 38, 7)]
RED, CREAM, ASPHALT, PALE = rgb(136, 54, 44), rgb(226, 218, 196), rgb(97, 94, 91), rgb(238, 246, 246)
LAMPS = [(20.24, 2.38), (20.24, -6), (20.24, -26.83), (20.24, -35.22), (2.97, -16.42), (11.77, -16.42), (28.7, -16.42), (36.72, -16.42), (20.24, -16.07)]     # where the game's own lamps lie in the pad
foot_ = concrete(FOOT * (.84, .85, .88), (11, 9), 5); steel, sheet, iron, dark = metal(STEEL_), metal(SHEET), metal(IRON * .8), metal(DECK * .74)

EVENLY = True                                                            # snow lies on its roofs as a soft veil: evenly.py

# What it has suffered. sink: how far the roofs of the hall and the house have come down; holes: (x, y, z, radius) torn open there, after that; soot: where it has burnt
up_to = lambda p, low, high: np.clip((p[:, 2] - low) / (high - low), 0, 1)
def sag(p): return 4.4 * up_to(p, 4, 20) * np.exp(-((p[:, 0] - 7.5) / 21) ** 2)
def fold(p): return up_to(p, 4, 21) * np.clip(12.2 - .3 * np.sqrt((p[:, 0] - 6) ** 2 + 20), 0, None)
def lean_to(p): return 3.6 * up_to(p, 3, 13) * step(-50, -24, p[:, 1])
def caved(p): return up_to(p, 2, 13) * (3.4 * step(-50, -24, p[:, 1]) + 5.4 * np.exp(-(np.hypot(p[:, 0] + 27, p[:, 1] + 27) / 13) ** 2))
WOUNDS = {'damaged': dict(hall=(sag, [(14, 17, 18.5, 5.4), (-15, 32.5, 21.5, 4.6), (34.5, 16, 21, 3.4)]), house=(lean_to, [(-5, -30, 12, 4.4), (-24, -41, 16, 3)]), tank=(None, [(18.6, -42.6, 23.5, 3.1), (12.4, -49, 14.6, 1.7)])),
          'ruin': dict(hall=(fold, [(10, 18, 12, 6.8), (-3, 33, 12, 6.2), (-25, 17, 19, 4.6), (29, 32, 17, 5), (37, 15, 19, 3.6)]), house=(caved, [(-26, -27, 7, 7), (-4, -33, 12, 4.8), (-19, -44, 15, 3.4), (4, -43.8, 12, 5.4)]))}
DENT = (-24, 6.2, 13, 22.5)                                               # where the tank has been struck when it is hit: to which side, how deep, from which height to which
BURNT = {'whole': [], 'damaged': [(-21, -47.6, 8, 7), (14, 17, 18, 13), (-15, 32, 21, 12), (34, 15, 20, 9), (7, 8, 8, 8), (-5, -30, 12, 10), (-24, -41, 15, 8), (17.5, -49.5, 21, 7), (-28, 10, 9, 8)],
         'ruin': [(-13, -47.6, 6, 9), (-27, -47.6, 4, 7), (9, 17, 11, 13), (-2, 32, 11, 11), (-24, 15, 17, 8), (30, 31, 17, 9), (38, 14, 15, 10), (-26, -27, 6, 12), (-4, -33, 10, 8), (-19, -44, 14, 6), (17, -50, 17, 6), (-5, 5, 9, 7)]}
SEARED = {'damaged': (.18, .03, .02, .15), 'ruin': (.36, .1, .035, .4)}  # which share of walls and of roofs is black, how much more on the foot, how grey the rest is
# Ash on the ground: (x, y, how far along X, along Y, turned by so many degrees)
EMBERS = {'whole': [], 'damaged': [(2, -10.5, 4.4, 10.5, -6), (4.4, -22, 3.4, 5, 20), (24, -29.8, 6.4, 3, 8), (37, -30.5, 3.6, 5, 0)],
          'ruin': [(1.6, -11, 4.6, 11.5, -6), (5.5, -25, 4.6, 6.6, 24), (23.6, -30.4, 8.4, 3.8, 8), (36.6, -29.5, 4.6, 6.4, 0), (8, 5, 9, 2.8, 0), (29, 5, 9, 2.8, 0), (38.2, -6, 2.6, 6, 0)]}
CINDERS = {'whole': [], 'damaged': [(-3, -12, 4.5, 7, 0), (-27, -12, 4, 4, 0)], 'ruin': [(-3, -12, 6, 9, 0), (-26, -11, 6, 6, 0), (-27, 5, 6, 4, 0), (-12, -20, 6, 4, 0)]}     # the same on the dock


# ---------------------------------------------------------------- paint
def walls_(c): boards(c); c.col = c.col * V(1.08, 1.11, 1.2)
def roofs(c): worn(c, MIDDLE, 12.3)
def houseroof(c): corrugated(rgb(196, 196, 198), 2.66, upright=False, rust=.08)(c); snowed(c, .4, (.12, .5), 51)
def embers(c, spots, seed):
    """Black ash with a ragged edge, full of cinders, at each of these places"""
    if spots: far = np.min([np.hypot(((c.x - x) * math.cos(a) + (c.y - y) * math.sin(a)) / p, ((c.y - y) * math.cos(a) - (c.x - x) * math.sin(a)) / q) for x, y, p, q, a in ((*o[:4], math.radians(o[4])) for o in spots)], 0); k = ash(c, far * .86, seed, tones=(rgb(120, 114, 102), rgb(66, 62, 58), rgb(40, 37, 35), rgb(84, 70, 56))); c.lay(.85 * k * step(.36, .56, cloud(c.P, .42, seed + 31, 3)), SOOT * .35)
def dashes(way, pitch, share): return step(share / 2 + .04, share / 2 - .04, np.abs(way / pitch % 1 - .5))
def padfloor(c, state='whole'):
    """Where the helicopters come down: dark plates, a border of red and cream aslant between two lines, a yellow circle with a mark to each side, a white cross. The sockets of the lamps are no more than a fine ring in the paint: by day one shall not see them"""
    concrete(ASPHALT, (13.4, 12), seed=6)(c); u, v = c.x - LANDS[0], c.y - LANDS[1]; r = np.hypot(u, v); d = np.maximum(np.abs(u) - 18.1, np.abs(v) - 19.9); wear = 1 - .3 * step(.5, .72, cloud(c.P, .3, 9, 2))
    c.lay(.3 * step(11, 4, r) * step(.35, .7, cloud(c.P, .1, 12, 2)), rgb(70, 62, 54)); edge = band(-2.9, 0, d, .1); c.lay(edge * wear, RED); c.lay(edge * wear * dashes(c.x + c.y, 4.4, .34) * .8, CREAM * .94)
    for at in (-3.1, .1): c.lay(wear * band(at - .3, at + .3, d, .08), CREAM)
    snowed(c, .3 - .24 * step(15, 8, r), (.2, .2), 49)                    # the wind of the rotors keeps it almost clear of snow
    least, most = np.minimum(np.abs(u), np.abs(v)), np.maximum(np.abs(u), np.abs(v)); c.lay(wear * band(9.7, 10.6, r, .1), GOLD); c.lay(wear * band(10.5, 14.2, most) * step(.55, .4, least), GOLD); c.lay(wear * step(1.95, 1.8, least) * step(7.1, 6.95, most), rgb(238, 234, 220))
    socket = np.min([np.hypot(c.x - x, c.y - y) for x, y in LAMPS], 0); c.col = c.col * (1 - .13 * band(.62, .84, socket, .12))[:, None]; embers(c, EMBERS[state], 5)
def dockfloor(c, state='whole'):
    """Large worn plates; yellow and black along the edge to the pad"""
    concrete(SAND * .93, (8, 7), seed=5)(c); n = np.c_[np.floor(c.t / 8 + .5), np.floor(c.s / 7 + .5), c.t * 0]; c.col = c.col * (.95 + .1 * men.noise(n * 1., 1.37, 4))[:, None]; stripes(c, step(-1.35, -1.25, c.x) * (c.z > DOCK - 1.5), 1.5, c.y + c.z + c.x); snowed(c, .55, (.3, .3), 50); embers(c, CINDERS[state], 9)
def shutter(c, u, v): c.lay(c.all, rgb(150, 142, 130), .6); c.col = c.col * (.84 + .3 * ridges(v, 1.5))[:, None]; stripes(c, step(1.1, 1., v), 1.2, u); c.lay(.3 * step(5, 0, v), rgb(96, 84, 66))
def grilled(c): sheet(c); on = c.LN[:, 2] > .8; c.lay(on * step(.35, .5, c.edge) * (.45 + .5 * ridges(c.a, 1.4)), DARK * 1.2); c.lies -= on
def pit(c): c.lay(c.all, DARK * .7); c.lies -= 1                            # the floor below a hole
def housing(c): metal(rgb(146, 142, 130))(c); q = np.abs(c.N[:, 2]) < .5; c.lay(q * step(.4, .55, c.edge) * (.4 + .45 * ridges(c.z, 1.1)), DARK); c.lay((~q) * step(.5, .65, c.edge) * (.3 + .45 * ridges(c.x, 1.3)), DARK)
def skylight(c, lit=True):
    """Two small panes in a pale frame, which lie on a slope; lit by night, but dark as soon as the house is hit"""
    metal(rgb(200, 196, 182))(c); on = c.LN[:, 2] > .8; a, b = (c.a + 2) / 2 % 1 - .5, c.b; pane = on * step(.43, .36, np.abs(a)) * step(1.5, 1.4, np.abs(b)) * step(.1, .2, np.abs(b)); k = step(-1.5, 1.5, b); c.lay(pane, mix(rgb(42, 44, 44), rgb(96, 104, 106), .7 * k)); c.rough = c.rough - .3 * pane; c.lies -= pane; c.glow = c.glow + rgb(255, 234, 150) * (pane * lit)[:, None]
def lamp(c, lit=True): steel(c); k = (c.N[:, 2] < -.5) * 1.; c.lay(k, rgb(250, 232, 180)); c.glow = c.glow + LAMP * (k * lit)[:, None]


# ---------------------------------------------------------------- the house in its parts
@functools.cache
def paned(*a): return lambda c, u, v: glass(c, u, v, *a, rgb(255, 238, 158))      # alike windows share their picture
def flush(side, at, wide, low, high, panes, lit=True):
    """A window that lies almost level with its wall, or its light would not be seen from above; pale yellow by night, as the original's"""
    return opening(side, at, wide, low, high, deep=.25, frame=.35, fill=paned(wide, high - low, panes, lit))
def hall(b):
    """The store: walls with narrow windows at both ends, silver shoulders, between them a channel with fans and boxes"""
    ruin = b.state == 'ruin'; ends = [flush(side, abs(y - (Y0 if side == 1 else Y1)), 2.5, 8.2, 14.6, (1, 3), not ruin) for side in (1, 3) for y in (15.2, 19.2, 30, 34)]; b.walls(box(X0, X1, Y0, Y1), (2, 20.9), 1.2, ends, inside=plaster(INNER * (.42 if b.hurt else 1)))
    for y, v in ((Y0 - .15, 1), (Y1 + .15, -1)): b.box((X0 - .15, X1 + .15), sorted((y, y + 1.3 * v)), (20.15, 21), colour, w=.2)
    for x, v in ((X0 - .15, 1), (X1 + .15, -1)): b.box(sorted((x, x + 1.3 * v)), (Y0 + .9, Y1 - .9), (20.15, 21), colour, w=.2)
    for s in (1, -1):
        y = lambda q: MIDDLE + s * q; arc = [(y(q), z) for q, z in ((12.3, 20.7), (11.5, 21.45), (10.9, 21.95), (10.3, 22.28), (9.4, 22.5), (8.9, 22.58), (3.1, 23.4))]; shell(b, (-36.3, 42.3), arc, roofs, close=20.6, rows=2 + 7 * b.hurt); rib(b, [-33.2 + 12.1 * i for i in range(7)], arc, seam, wide=.9, high=.1)
        b.add([panel(np.array([[1, 0, 0, 0], [0, 0, -s, y(3.1)], [0, s, 0, 0], [0, 0, 0, 1.]]), box(-36.3, 42.3, *sorted((s * 22, s * 23.4))))], roofs)
        for x in (-21.3, -7.3, 13.7, 28.6): b.box((x - .65, x + .65), sorted((y(11.1), y(14.7))), (4, 22), foot_)
    b.floor(box(-36.3, 42.3, 21.5, 27.7), 22.1, lambda c: (dark(c), joints(c, (6.05, c.x, .1), dark=.25, wide=.2), c.lay(.35 * step(.48, .7, cloud(c.P, .16, 4, 2)), rgb(150, 132, 102))))
    b.box((11.5, 29.5), (22.3, 24), (22, 23.1), lambda c: (silver(c), joints(c, (4.5, c.x, 0), dark=.3))); b.box((-17.6, -1.4), (25.4, 27), (22, 23.1), lambda c: (silver(c), joints(c, (4.5, c.x, 0), dark=.3)))
    b.hurt or badge(b, (3.9, Y1 + .25, 17.95))
    for v in (-29.5, 3.1, 33.1): b.box((v - 1.9, v + 1.9), (22.4, 27), (22, 25.5), housing)
FANS = {'whole': [('FAN08', -25.08, 25., 0), ('FAN06', 7.54, 25., 0), ('FAN05', 37.43, 25., 0)], 'damaged': [('FAN08', -25.08, 25., 2), ('FAN06', 7.54, 20.59, 0), ('FAN05', 37.43, 25., -3)], 'ruin': [('FAN08', -24.86, 22.14, 15.5), ('FAN06', 7.72, 14.25, 12.5), ('FAN05', 36.99, 23.16, -20.5)]}
def fans(b):
    """Where the game's bones turn them"""
    for name, x, z, tilt in FANS[b.state]: b.on('body', lean=put((x, 24.67, z), turned(('y', tilt)))); b.box((-2.2, 2.2), (-2.2, 2.2), (-3, -1.1), sheet); b.fan((0, 0, -1.2), 1.95, name, steel, high=1.35)
    b.on('body')
def aerials(b):
    for (x, y, z), high, tilt in zip(((-20, 26.3, 22), (-20, 23.1, 22)), (17, 25.2), {'whole': (0, 0), 'damaged': (41, 43), 'ruin': (84, 80)}[b.state]): b.on('body', lean=put((x, y, z - (0, 1, 4)[('whole', 'damaged', 'ruin').index(b.state)]), turned(('y', tilt), ('z', (0, -14)[high > 20])))); b.round([(0, .95), (.9, .95), (1.3, .5), (1.3, 0)], put((0, 0, 0), UP), steel, 12, w=.1); b.mast((0, 0, .5), high - .5, .44, rgb(92, 94, 92), ball=False)
    b.on('body')

def gate(b, x, y, s, lean=0, down=0):
    """A porch of concrete with a shutter in it and a lamp above. s: 1 looks to the pad, -1 to the back; down: so far it has sunk with the wall behind it"""
    b.on('body', lean=put((x, y, -down), turned(('x', -lean * s), ('y', lean * .7), ('z', 0 if s > 0 else 180)))); w = 5.65; coat = plaster(WALL * .93, top=15, stain=.3)
    b.walls([(-w, .4), (-w, -3.9), (w, -3.9), (w, .4)], (down - 1, 14.9), 2.2, [opening(1, w, 9, .8 + .8 * down, 13.3, deep=2.1, fill=shutter, frame=.35)], closed=False, paint=coat, trim=rgb(120, 114, 102)); b.box((-w - .15, w + .15), (-4.05, .5), (14.5, 15.3), coat)
    b.box((-1.1, 1.1), (-4.5, -3.8), (13.7, 14.4), functools.partial(lamp, lit=not b.hurt), w=.12); b.on('body')
def gates(b):
    for x, lean in zip(GATES, {'whole': (0, 0, 0), 'damaged': (3, -7, 0), 'ruin': (-9, 11, -4)}[b.state]): gate(b, x, Y0, 1, lean)
    gate(b, 3.9, Y1, -1, 0 if b.state == 'whole' else -4, down=0 if b.state == 'whole' else 3.4)

def house(b):
    """Into which the belts run: two wide openings to the dock, lights in its two roofs"""
    ways_ = [opening(2, HX1 - x, 8.6, DOCK, 11, deep=None, frame=.4) for x, _ in BELTS]; b.walls(box(HX0, HX1, HY0, HY1), (-3, 13.6), 1.2, ways_ + [flush(0, x - HX0, 3.2, 6.2, 10, (2, 2), x != -8 and b.state != 'ruin') for x in (-25, -18.5, -8)] + [door(1, 8.4, 4.6, .9, 9.2, rgb(118, 122, 114), frame=.5)], inside=lambda c: (c.lay(c.all, INNER), c.__dict__.update(glow=c.glow + LAMP * .3 * (not b.hurt))))
    b.floor(box(HX0 + 1, HX1 - 1, HY0 + 1, HY1), DOCK - .1)
    for y, v in ((HY0 - .15, 1), (HY1 + .15, -1)): b.box((HX0 - .15, HX1 + .15), sorted((y, y + 1.5 * v)), (12.75, 13.7), colour, w=.2)
    for x, v in ((HX0 - .15, 1), (HX1 + .15, -1)): b.box(sorted((x, x + 1.5 * v)), (HY0 + 1.2, HY1 - 1.2), (12.75, 13.7), colour, w=.2)
    for s in (1, -1):
        x = lambda q: RIDGE + s * q; prof = [(x(15.1), 13.5), (x(14.2), 14.6), (x(12.5), 15.75), (x(2.9), 17.35), (x(2.9), 13.5)]; b.bar((0, -46.5, 0), (0, -25.2, 0), [(-q, z) for q, z in prof][::-s], houseroof, w=.15)
        slope = math.degrees(math.atan2(1.6, 9.6)); L = solid([[(u, v, z) for u, v in ((-2.1, -2), (2.1, -2), (2.1, 2), (-2.1, 2))] for z in (-.3, .45)], .2 * (not b.hurt)); b.share(L, functools.partial(skylight, lit=not b.hurt), [put((x(7.4), y, 16.6), turned(('x', -slope), ('z', 90 if s < 0 else -90))) for y in np.linspace(-43.4, -28.3, 4)], fine=1.3)
    b.box((-16.2, -10.2), (-46.5, -25.2), (13, 15.1), dark); [b.box((-16.2, -10.2), (y - .4, y + .4), (14.8, 16.4), iron) for y in (-37.5, -32.5, -27.5)]; b.box((-15, -11), (-45, -40.2), (14.6, 18.5), housing)
    pipe = rgb(168, 170, 160); [b.pipe([(x, y, 12.9), (x, y, 11), (x, y - 9 * v, 9), (x, y - 9 * v, z)], .5, pipe) for x, y, v, z in ((4.5, -26, 1, .9), (-31, -46, -1, .4))]; [b.box((x - .7, x + .7), (y - 1, y + 1), (12.5, 13.5), sheet) for x, y in ((4.5, -26), (-31, -46))]

def dock(b):
    hurt, ruin = b.hurt, b.state == 'ruin'; b.stack(box(-32, 0, -24.2, 10), [(-3, 0), (DOCK, 0)], functools.partial(dockfloor, state=b.state)); b.steps((3.4, -21.4, .8), (0, -21.4, DOCK), 4, 4, foot_)
    for x, y in BELTS:
        for s in (1, -1): b.box(sorted((x + s * 3.85, x + s * 4.6)), (-26, y), (DOCK - .2, DOCK + 1.6), steel)
    # The shed into which the left belt runs
    louvred(b, (-27.7, -14.5), (2.8, 11.1), (10.7, 14.2), DOCK, concrete(rgb(126, 116, 88), None, top=11), (-26, -16.1, DOCK, 9.7)); b.box((-26.2, -15.9), (10.2, 10.9), (DOCK, 12.4), lambda c: (c.lay(c.all, DARK), c.__dict__.update(glow=c.glow + LAMP * .25 * (not hurt))))
    # The foot of the crane
    b.stack(box(-11, -.6, .3, 9.6), [(4, 0), (8, .6)], concrete(rgb(176, 172, 158), None, top=8)); b.stack(box(-9.5, -2, 1.9, 8), [(7.5, 0), (9.6, 0), (10.2, .5)], metal(rgb(150, 156, 152))); b.round([(0, 2), (.7, 2), (.7, 1.3), (3.4, 1.3), (3.4, 1.9), (4.1, 1.9), (4.1, 0)], put((-5.6, 5.4, 10), UP), metal(PALE * .94), 16); b.ladder((-1.1, 5.4, DOCK + .5), (-2, 5.4, 10.4), 1.8)
    wood, green = rgb(158, 144, 104), rgb(98, 108, 78)
    first = len(b.pieces)
    for x, y, z, l, w, h, t in [(-28.7, -3.8, DOCK, 5, 5, 4.9, 4), (-28.2, 1.1, DOCK, 3.2, 3.2, 3, 24), (-28, -17.5, DOCK, 3.5, 3.7, 2.6, 4), (-28.9, -21.5, DOCK, 4.4, 3.6, 3.5, 0)] + [(-28.7, -9.6, DOCK, 4, 4.6, 3, -3)] * (not hurt): b.crate((x, y, z), (l, w, h), t + 17 * hurt * (x > -28.5), wood if x != -28.2 else wood * .8)
    for p in b.pieces[first:]: p.paint = snowy(p.paint, .25)
    def barrel(c): metal(green)(c); joints(c, (.95, c.z - DOCK, 0), dark=.3, wide=.14)
    b.share(lathe([(0, 1), (2, 1), (2, .8), (1.9, 0)], 12, .1), barrel, [put((x, y, DOCK), UP) for x, y in ((-12.4, -22), (-14.6, -21.8), (-13.6, -19.9))][:3 - hurt])
def tank_(b):
    """Round, white and old, with a red rim below which its lid lies"""
    x, y = TANK; skin, lid, inside, red = tankskin(TANK, 21.8, 3.9, {'whole': 1, 'damaged': .88, 'ruin': .76}[b.state]), tanklid(TANK, 7.6), tankinside(TANK, 22), snowy(metal(OLD, rust=.35), .4)
    if b.hurt: b.floor([(x + 8 * math.cos(t), y + 8 * math.sin(t)) for t in np.linspace(0, 2 * np.pi, 20)[:-1]], 5, pit)
    if b.state == 'ruin': burst(b, TANK, 8.35, 3.7, TEAR, CREASES, skin, inside, lid, red); hanging(b, TANK, 7.8, 23, -91, 40, 4.9, 6.4, 34, lid, inside, 3); hanging(b, TANK, 7.8, 23, 88, 40, 5.6, 4.4, 66, lid, inside, 5)
    else:
        at = put((x, y, 3.7), UP); fine = [0, 3, 6, 9, 12, 15, 18.2] if b.hurt else [0, 18.2]; b.round([(q, 8.35) for q in fine], at, skin, 32, w=0); b.round([(18.1, 8.35), (18.1, 8.75), (20.9, 8.75), (20.9, 7.5), (19.2, 7.5), (19.2, 7.3)], at, red, 32, w=.2); b.floor([(x + 7.6 * math.cos(t), y + 7.6 * math.sin(t)) for t in np.linspace(0, 2 * np.pi, 33)[:-1]], 23.3, lid)
        if b.hurt: b.add([Sheet(s.at, -s.normal, s.flat, s.tri, s.edge) for s in lathe([(q, 7.9) for q in fine], 32, 0)], inside, at)
        b.round([(19.5, 1.5), (20.6, 1.5), (20.6, 0)], put((x + 3.6, y - 2.5, 3.5), UP), tanklid(TANK, 6.4), 12, w=.12)
def yard(b):
    hurt, ruin = b.hurt, b.state == 'ruin'; b.slab(box(-36.6, 1.5, -54.8, 9.4), .25, 3, concrete(SAND * .88, (9, 9), seed=8), fine=.7); b.slab(PAD, .78, 3, functools.partial(padfloor, state=b.state), fine=1.15); b.stack(box(-40.5, 46.5, 9, 40.2), [(-3, 0), (0, 0), (5.1, 1.3)], foot_); x, y = TANK; b.stack(box(1, 20.5, -56.8, -37), [(-3, 0), (0, 0), (4, 1)], foot_)
    rungs(b, [(x + .3, y - 9.3, .6), (x + .3, y - 9.3, 24.4)] if not hurt else [(x, y - 9.5, .6), (x, y - 9.4, 11), (x - 1.5, y - 8.9 - .5 * ruin, 17 - 2 * ruin)], 3.4)
    way = [(-.2, -54.4), (-36.2, -54.4), (-36.2, 8.8)]
    if not hurt: b.fence([(*q, .2) for q in way], 12.3, 9, rgb(190, 192, 186))
    else: b.crumpled(way, 9 if ruin else 11.5, rgb(58, 55, 52), 6, seed=4 if ruin else 2, least=.3 if ruin else .45, swing=.9, most=4.5, gone=(3, 13) if ruin else (12,))
    two_sided(b)
def rungs(b, path, wide):
    """A ladder along a path of (x, y, z), two rails and what lies between them"""
    w, paint = V(wide / 2, 0, 0), rgb(58, 58, 56); p = np.array(path, float); long = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; at = np.arange(1.2, long[-1], 1.9); q = np.stack([np.interp(at, long, p[:, k]) for k in range(3)], -1); [b.tube(p + w * s, .32, paint, 5, fine=.5) for s in (1, -1)]; b.rods([(m - w, m + w) for m in q], .22, paint)
def fallen(b, at, long, wide, *turns, black=.55):
    """A piece of a shoulder that has come down: bent sheet with its seams, black with soot"""
    arc = [(6 * math.sin(q), 6 * math.cos(q) - 5) for q in np.linspace(-.75, .75, 5) * wide / 6]; b.bar((-long / 2, 0, 0), (long / 2, 0, 0), arc + [(y * .97, z - .45) for y, z in arc[::-1]], lambda c: (silver(c), joints(c, (6.05, c.a, 2), dark=.35, wide=.3), np.multiply(c.col, .62, out=c.col), c.lay(black * step(.34, .62, cloud(c.P, .22, 51, 3)), SOOT), np.subtract(c.lies, .6, out=c.lies)), at=put(at, turned(*turns)), w=.08, fine=.8)
def scrap(c): silver(c); joints(c, (6.05, c.a, 2), dark=.4, wide=.3); c.col = c.col * .5; c.lay(.85 * step(.36, .6, cloud(c.P, .3, 51, 3)), SOOT * .7); c.lies -= 1
def beam(c): metal(rgb(60, 54, 50), rust=.25)(c); c.lies -= .8
def debris(b):
    """What lies inside below the holes, and round the walls"""
    for plan, z in ((box(X0 + 1, X1 - 1, Y0 + 1, Y1 - 1), 5.3), (box(HX0 + 1, HX1 - 1, HY0 + 1, HY1 - 1), DOCK)): b.floor(plan, z, pit, fine=.4)     # dark, and it stays where it is while the walls sink
    ruin = b.state == 'ruin'; ruin or badge(b, (3.9, Y1 + .4, 14.25), lean=-7, sooty=.5); grey, tan, n = rgb(112, 102, 84), concrete(WOODEN * .72, None), 1 + .8 * ruin
    for i, (*at, r, high) in enumerate([(14, 19, 5.3, 6, 6), (-15, 32, 5.3, 6, 9), (34, 16, 5.3, 4, 9), (-6, -30, DOCK, 5, 3)] if not ruin else [(8, 20, 5.3, 6.5, 3.5), (-3, 32, 5.3, 6, 4), (-25, 18, 5.3, 5, 8), (29, 32, 5.3, 5.5, 7.5), (37, 16, 5.3, 4, 9), (-25, -29, DOCK, 6, 2.2), (-4, -33, DOCK, 4, 4)]): wreckage(b, at, r, high, scrap, beam, i + 2)
    for i, (at, r, high, count) in enumerate([((13, 7.4, .8), (7, 1.9), 1.3 * n, 10), ((-31, 40.4, .2), (6, 1.2), 1.2 * n, 8), ((-9, -22, DOCK), (6, 2.4), 1.2 * n, 12)] + [((-29, -22, DOCK), (3, 4), 2, 12), ((-33, -24, .3), (3, 7), 1.6, 12), ((2, 40.6, .2), (14, 1.2), 2.4, 14)] * ruin): high and b.heap(at, r, high, rgb(150, 136, 110), seed=i + 40, n=11); b.chunks(at, r, round(count * (1 - .5 * ruin)), (1.3, 3.2), tan, high=high, seed=i + 60)
    beams = [((8, 14, 20), (21, 23, 15)), ((-20, 29, 21), (-11, 36, 20.4)), ((-9, -27, 11), (-1, -34, 13))] if not ruin else [((-4, 14, 14), (16, 22, 6)), ((3, 20, 12), (14, 30, 8)), ((-8, 28, 15), (6, 35, 5)), ((-30, 18, 19), (-19, 12, 8)), ((31.5, 27.5, 16.6), (29, 37, 14)), ((23.5, 33.5, 15.6), (35.5, 30.5, 16.2)), ((-30, -26, 9), (-20, -32, 6)), ((-8, -36, 13), (0, -29, 7))]
    b.rods(beams, .85, beam, 4, fine=.6)
    b.litter((20, 5.7, .84), (19.5, 1.6), 16 + 10 * ruin, (.9, 2.1), (SHEET * .55, WOODEN * .5, IRON * .8, SOOT * 1.6), seed=8, free=lambda x, y: y < 4.4)     # the pad itself stays free: helicopters come down on it, and the crane takes crates from it
    fallen(b, (29, 6.7, 2.6), 7, 5.6, ('x', -52), ('z', 6)); b.bent([(10, 14, 19), (18, 19, 18), (-17, 29.5, 22), (-7, -28, 12)], 2, 3.2)
    if ruin: fallen(b, (13.4, 6.6, 3), 9, 6, ('x', -50), ('y', 5), ('z', -5)); fallen(b, (43.4, 4.4, 1.1), 7, 5.4, ('x', 168), ('z', 66)); fallen(b, (-20, 39.6, 4.4), 11, 6, ('x', 62), ('z', 2)); fallen(b, (12, 27, 9), 13, 8, ('y', -14), ('x', 10), ('z', 14)); b.bent([(2, 16, 12), (17, 20, 12), (-6, 28, 13), (-29, 15, 18), (36, 30, 18), (-30, -30, 7), (-21, -24, 8)], 2, 4.2)
def shadow(b):
    """Simple bodies a little inside the walls, as high as what still stands"""
    tops = {'whole': [(X0, X1, 20.6, 22.9)], 'damaged': [(X0, -14, 19.6, 21.6), (-14, 26, 16.4, 18.4), (26, X1, 19.4, 21.4)], 'ruin': [(X0, -24, 17.6, 19.6), (-24, -8, 13.5, 15), (-8, 20, 9, 10), (20, 32, 13, 14.5), (32, X1, 16.5, 18)]}[b.state]
    for a, e, wall, ridge in tops: b.casts(box(a + .4, e - .4, Y0 + .4, Y1 - .4), (-1, wall)); b.casts(box(a + 1.2, e - 1.2, Y0 + 3.4, Y1 - 3.4), (wall - 1, ridge))
    low = {'whole': 0, 'damaged': 2, 'ruin': 4.5}[b.state]; b.casts(box(HX0 + .4, HX1 - .4, HY0 + .4, HY1 - .4), (-1, 13.3 - low)); b.casts(box(HX0 + 5, HX1 - 5, HY0 + 1.4, HY1 - 1.4), (12 - low, 16.4 - low)); b.casts([(TANK[0] + 8 * math.cos(t), TANK[1] + 8 * math.sin(t)) for t in np.linspace(0, 2 * np.pi, 15)[:-1]], (-1, 24 - (0, 0, 8)[int(b.hurt) + (b.state == 'ruin')]))
    b.casts(box(-31.6, -.4, -23.8, 9.6), (-1, DOCK - .2)); b.casts(box(-10.2, -1.4, 1.2, 8.8), (4, 9.6)); b.casts(box(-27.2, -15, 3.2, 10.8), (4, 11)); [b.casts(box(x - 5.2, x + 5.2, Y0 - 3.5, Y0 + 2), (-1, 14.8)) for x in GATES]; b.casts(box(-31, -26.4, -6, -1.6), (4, 9)); b.hurt or [b.casts(box(-20.35, -19.65, y - .35, y + .35), (21, z)) for y, z in ((26.3, 38.5), (23.1, 46.6))]
def make(state='whole'):
    b = Building(walls_, state, HIDDEN[state], pages=2); b.wiring = dict(mesh=3, thick=.07, colour=rgb(222, 224, 220)) if state == 'whole' else dict(mesh=3, thick=.085, colour=rgb(74, 70, 65)); b.soot = BURNT[state]; b.quality = (88, 80) if state == 'whole' else (78, 68); b.look |= {'whole': dict(bright=.93), 'damaged': dict(bright=1., dusty=.3), 'ruin': dict(bright=.98, dusty=.3)}[state]; yard(b); dock(b)
    for name, part in (('hall', hall), ('house', house), ('tank', tank_)):
        first = len(b.pieces); part(b); state == 'damaged' and name == 'tank' and crushed(b, first, TANK, 8.35, *DENT); name in WOUNDS.get(state, {}) and broken(b, first, *WOUNDS[state][name], fine=24, rough=5.6 if state == 'damaged' else 6.6); b.hurt and name == 'house' and kept_out(b, slice(first, None), TANK, 8.15)     # one sees into the tank
    tank = range(first, len(b.pieces)); gates(b); fans(b); aerials(b); shadow(b)
    if b.hurt:
        walls, tops, low, pale = SEARED[state]
        for i, p in enumerate(b.pieces): p.paint = seared(p.paint, walls * ((.8 if state == 'damaged' else 1.15) if i in tank else 1), tops, BURNT[state], low, pale)
        debris(b); b.soot = []                                            # it told which windows have burnt; the black itself is painted now
    return b
