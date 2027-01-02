# America's airfield: two runways side by side that begin at a large turning circle, behind them a long hall with two gates, silver shoulders and two skylights, at its side two round shelters with a bridge between them, a place for helicopters, and in the corner between hall and shelters the tower. The gates are models of their own (airfield_usa_door.py).
# Aircraft roll and stand on all of it: the plate lies exactly as high as the game's, and nothing stands on it.
from buildings.airfield_usa_plate import *

REPLACES = {s: [f'abarfrccmd_{k}'.rstrip('_') for k in names] for s, names in (('whole', ('', 's', 'n', 'ns')), ('damaged', ('d', 'ds', 'nd', 'nds')), ('ruin', ('e', 'es', 'ne', 'nes')))}
# What goes of the game's beside all that is solid: plate, fence, ladders, bridge and trestle. Lamps and what shines by night stay, but for the light inside the halls when they are hit: it would shine out through the holes in their roofs.
PLATE = ['TARMACK', 'MESH07', 'MESH12', 'UPGRADE RACK']; HIDDEN = {'whole': PLATE, 'damaged': [*PLATE, 'OBJECT01', 'PLANE05'], 'ruin': [*PLATE, 'OBJECT01']}
EVENLY = True                                                             # snow lies as a soft veil on roofs and plates, as much as the paint says (evenly.py)
GROUND, HELI, KERB = .32, .82, 2.5                                        # heights: the plate, the place for helicopters, the low walls along the runways
TOWER = (-74.65, 30.65)
GLOWING, LATTICE = rgb(170, 232, 255), rgb(190, 190, 182)
FELT, DULL, DARKER, LEG, BEAM, STEEL, PIPES = rgb(104, 78, 68), rgb(154, 154, 148), rgb(72, 75, 78), rgb(146, 152, 158), rgb(150, 154, 156), rgb(88, 94, 104), rgb(188, 184, 174)
def sheets(c, gap, at, dark_=.62):
    """The joints between the sheets of a roof, across it: a dark line, and a light one where the next sheet begins"""
    joints(c, (gap, c.x, at), dark=dark_, wide=.24); c.col = c.col * (1 + .16 * np.exp(-((((c.x - at + gap / 2) % gap - gap / 2) - .5) / .2) ** 2))[:, None]
def tin(c): silver(c); c.col = c.col * V(.84, .88, .93); sheets(c, 6.84, -75.8); rime(c, .38)
def drips(c, top, much=.5, long=7., seed=3, wide=1.1, colour=rgb(78, 66, 50)):
    """Rain and rust that run down a front from the height `top`: narrow, each of another length, with clean boards between them"""
    lane = np.floor(c.t / wide); who = chance(lane, seed=seed); run = long * (.35 + 1.5 * chance(lane, seed=seed + 1)); below = top - c.z; side = np.abs((c.t / wide) % 1 - .5) * 2; upright = np.abs(c.N[:, 2]) < .5
    c.lay(much * upright * step(.42, .8, who) * step(1., .3, side + .5 * (cloud(c.P, .8, seed, 2) - .5)) * step(-.1, .3, below) * np.exp(-np.maximum(below, 0) / run), colour)
def wood(c):
    """The walls of the hall: wide upright boards, rain and rust below the eaves, dirt at their feet"""
    boards(c); c.col = c.col * V(.91, .91, .88) * (1 + .22 * (np.abs(c.N[:, 1]) > .8))[:, None]; upright = np.abs(c.N[:, 2]) < .5; grain = cloud(np.c_[c.t * 1.6, c.z * .09, 0 * c.t], 1., 8, 3); c.col = c.col * (1 - .24 * upright * step(.46, .70, grain))[:, None]
    drips(c, 19.2); drips(c, 19.2, .4, 13, 9, 2.3, rgb(104, 84, 58)); c.lay(.62 * upright * step(5.5, .4, c.z + 7 * (cloud(c.P * V(1, 1, .5), .3, 6, 3) - .5)), rgb(92, 80, 60))
def sooty(c):
    """The same in front, when it has been hit: soot out of both gates and out of the gap above the middle pillar"""
    wood(c); scorch(c, 4, [(-75, -40, 9, 5, 21), (-75, -27, 5, 4, 20), (-75, -1.5, 8, 3.4, 20), (-75, -61.5, 11, 2.6, 21)], 1., 6, 20)
dull, steel, dark, leg_, kerb_ = metal(DULL), metal(rgb(120, 120, 116)), metal(DARKER), metal(LEG), lambda c: (concrete(PALE * .93, None, seed=5)(c), np.multiply(c.col, (1 + .9 * step(2.2, -.2, c.z) * (np.abs(c.N[:, 2]) < .7))[:, None], out=c.col), strewn(c, .4))


# ---------------------------------------------------------------- what it has suffered
up_to = lambda p, low, high: np.clip((p[:, 2] - low) / (high - low), 0, 1)
def dent(p, x, y, rx, ry, deep): return deep * np.exp(-((p[:, 0] - x) / rx) ** 2 - ((p[:, 1] - y) / ry) ** 2)
def waves(p, high=.75):
    """Sheet that a blast has buckled: folds that run aslant over the shelters, none at the foot and at the front edge"""
    return high * up_to(p, 3, 9) * step(41.5, 47, p[:, 1]) * (np.sin(.62 * p[:, 0] + .28 * p[:, 1]) + .8 * np.sin(.36 * p[:, 0] - .47 * p[:, 1] + 1.3))
def held(p): return 1 - .85 * step(-80, -76.5, p[:, 0])                     # the front of the hall still stands on its pillars
# For hall and shelters: how far their roofs have come down, and (x, y, z, radius) where they are torn open then. Aircraft still roll out below them.
WOUNDS = {
    'whole': {},
    'damaged': dict(hall=(lambda p: up_to(p, 15, 23) * (dent(p, -90, -12, 14, 9, 4.6) + dent(p, -85, -46, 11, 9, 4.4) + dent(p, -94, -62, 9, 5, 3.4)) * held(p), [(-87, -12, 22.3, 5), (-83, -43, 22.4, 4.4), (-95, -61.5, 19.6, 4.6), (-111, -20, 15, 4), (-74.4, -30.5, 18.6, 2.6)]),
                    shelters=(lambda p: up_to(p, 4, 14) * (dent(p, 7, 58, 8.5, 11, 4.8) + dent(p, 18.6, 46.5, 7, 7.5, 4.4) + dent(p, -28, 50, 8, 9, 4.2) + dent(p, -12.4, 42.5, 4.6, 5, 3.)) + waves(p), [(6, 59, 9.4, 4.4), (-28, 50, 9.4, 3.2), (20.6, 41, 9.4, 2.4), (-10.6, 41.5, 9, 1.9)])),
    'ruin': dict(hall=(lambda p: up_to(p, 9, 23) * (dent(p, -92, -13, 17, 13, 9) + dent(p, -94, -46, 12, 12, 5.5)) * held(p), [(-89, -14, 15, 8), (-97, -43, 20.5, 6.5), (-79, -31, 22, 4), (-76, -8, 20, 4.4), (-90, -63.5, 20, 6), (-111, -46, 11, 7), (-110, 2, 17, 7), (-108, -14, 15, 5)]),
                 shelters=(lambda p: up_to(p, 2.5, 14) * (dent(p, 7, 58, 9, 16, 6.2) + dent(p, -25, 50, 9, 9, 3.4)), [(6, 59, 7, 7.5), (19.5, 42, 7, 7), (-27, 47.5, 10.5, 5), (-14, 71, 9, 6.5), (20, 70, 6, 6)]))}
BURNT = {'whole': [], 'damaged': [(-87, -12, 23, 14), (-83, -43, 25, 10), (-97, -64, 20, 12), (-112, -20, 14, 13), (-75, -30, 6, 11), (-73, 1, 12, 9), (6, 59, 10, 11.5), (-28, 49, 10, 10), (20, 45, 9, 9.5), (-11, 43, 9, 7), (-9, 62, 11, 7), (-70, 38, 38, 5), (-75, 31, 1, 12), (-50, 33, 6, 8), (-97, -72, 6, 9)],
         'ruin': [(-89, -14, 16, 19), (-97, -44, 21, 13), (-78, -31, 20, 10), (-76, -6, 14, 13), (-90, -65, 16, 16), (-113, -45, 9, 16), (-111, 3, 14, 13), (-75, -62, 8, 12), (6, 59, 8, 14.5), (20, 42, 6, 11), (-27, 47, 11, 11), (-14, 73, 8, 9), (-51, 16, 7, 9), (-75, 31, 2, 15), (-50, 33, 6, 10), (-97, -72, 6, 11), (-41, 15, 3, 8), (-69, 12, 3, 8)]}
def roomfloor(c, dark_=1.): concrete(rgb(100, 96, 86) * dark_, (13.7, 11.7))(c); c.lies -= 1; c.lay(.3 * step(.4, .7, cloud(c.P, .15, 3, 2)), SOOT)

def crumbled(k):
    """One of the low walls in the ruin: its top broken down to another height every two units, one end gone. Under its lamp, in the middle, it still stands."""
    g = np.random.default_rng(k + 2); x = np.linspace(-.1, 13.8, 8); x[1:-1] += g.uniform(-.5, .5, 6); x[3:5] = 6.1, 7.9; high = KERB * g.uniform(.45, 1.02, 8); high[3:5] = KERB; high[[2, 5][k % 2]] *= .45; high[[0, -1][k // 2 % 2]] *= .35; line = lambda y, z: np.c_[x, np.broadcast_to(y, 8), np.broadcast_to(z, 8)]
    lay = lambda a, e, n: grid(np.stack([a, e]), np.broadcast_to(unit(V(*n)), (2, 8, 3)), ((), ())); ends = [face(np.array([(x[i], y, z) for y, z in ((-s * .9, -1), (s * .9, -1), (s * .5, high[i]), (-s * .5, high[i]))]), V(s, 0, 0)) for i, s in ((0, -1), (-1, 1))]; return [lay(line(s * .9, -1.), line(s * .5, high), (0, s, .15)) for s in (1, -1)] + [lay(line(-.5, high), line(.5, high), (0, 0, 1))] + ends
def charred_kerb(c, k, much=1.):
    """Concrete burnt black in patches along its whole length, on top as on its sides; few stretches of it are still pale"""
    kerb_(c); n = cloud(np.c_[c.a + 31 * k, c.b * .3, c.c * .5], .17, 5, 3) + .35 * (cloud(c.L, .9, k + 3, 2) - .5); on = step(.66, .40, n) * much; c.col = c.col * (1 - .34 * much - .2 * on)[:, None]; c.lay(.93 * on, CINDER * (.55 + .9 * cloud(c.L, 1.1, k, 2))[:, None]); c.lies -= on

def ground(b):
    plate, pad, ruin = lambda c: tarmac(c, b.state), lambda c: helipad(c, b.state), b.state == 'ruin'
    since = len(b.pieces); b.walls([(-73, -66), (110.6, -66), (110.6, 4), (25.8, 4), (25.8, 40), (-36.8, 40), (-36.8, 4), (-73, 4)], (-5, GROUND), 1.6, low=GROUND, paint=lambda c: slabside(c, plate), fine=.42)
    cut = (-75, -36.8, -5.5, 25.8, 68.4, 109.1); rows = (-64.4, MIDDLE, 2.4)
    for x0, x1 in zip(cut, cut[1:]):
        for y0, y1 in zip(rows, rows[1:]): b.floor(box(x0, x1, y0, y1), GROUND, plate)
    b.floor(box(-35.2, 24.2, 2.4, 40), GROUND, plate); b.floor(box(-36, 25, 40, 73), GROUND, lambda c: roomfloor(c, .55 if b.hurt else 1), fine=.45)
    b.walls(box(35.6, 98.4, 17.4, 68), (-5, HELI), 1, low=HELI, paint=lambda c: slabside(c, pad), fine=.42); skyward(b, since, .4); b.floor(box(36.5, 97.5, 18.3, 67.1), HELI, pad)
    # Low walls along the runways, out of pieces that are all alike, with a lamp on every second
    side = lambda x, top=KERB: [(x, y, z) for y, z in ((-.9, -1), (.9, -1), (.5, top), (-.5, top))]; piece, end = [side(-.35), side(14.05)], [side(.05), side(3, .5)]
    long = [(y, 29 + 13.7 * i) for y in (4.5, MIDDLE - .1, -66.5) for i in range(6)] + [(-66.5, 29 - 13.7 * i) for i in range(1, 8)] + [(4.5, -50.5), (4.5, -64.2)]; gone = {'whole': (), 'damaged': (3, 9), 'ruin': (1, 3, 8, 9, 14, 20, 25)}[b.state]; thrown = [put((x + 1.5, y + (1.4 if y < 0 else -.2), .7), turned(('x', 62 * (-1) ** i), ('z', 5 * (-1) ** i))) for i, (y, x) in enumerate(long) if i in gone[::2]]
    at = [put((x, y, 0)) for i, (y, x) in enumerate(long) if i not in gone] + thrown
    if ruin: [b.share(crumbled(k), lambda c, k=k: charred_kerb(c, k), at[k::5], fine=.65) for k in range(5)]
    else: b.share(solid(piece, 0), (lambda c: charred_kerb(c, 7, .6)) if b.hurt else kerb_, at)
    b.share(solid(end), kerb_ if not b.hurt else lambda c: charred_kerb(c, 3), [put((111.1, y, 0)) for y in (4.5, MIDDLE - .1, -66.5)] + [put((29, MIDDLE - .1, 0), turned(('z', 180)))])
    lamp = lambda c: (c.lay(c.all, rgb(150, 156, 152)), c.lay(1. * (c.a > .4), rgb(206, 226, 226)), c.__dict__.update(glow=c.glow + .25 * GLOWING * step(.2, .5, c.a)[:, None], lies=c.lies - 1))
    b.round([(0, .62), (.9, .4), (.9, 0)], [put((x, y, KERB), UP) for y in (4.5, MIDDLE - .1, -66.5) for i, x in enumerate(np.arange(36, 110, 13.7)) if i not in {'whole': (), 'damaged': (3,), 'ruin': (1, 2, 3)}[b.state]], lamp, 6, w=.05, fine=1.5); b.round([(0, 1.5), (.25, 1.3), (.25, 0)], [put((x, y, HELI), UP) for x, y in ((43.9, 41.5), (90.1, 41.5), (67, 64.6), (66.9, 18.6))], lambda c: (dark(c), c.lay(1. * (np.hypot(c.b, c.c) < .95), rgb(226, 232, 226)), c.__dict__.update(glow=c.glow + .25 * GLOWING * (np.hypot(c.b, c.c) < .95)[:, None])), 10, w=.05, fine=1.5)


# ---------------------------------------------------------------- the hall
GATE = [(-12.8, 0), (-12.8, 13.3), (-10.9, 15.9), (-7, 17.6), (7, 17.6), (10.9, 15.9), (12.8, 13.3), (12.8, 0)]
EAST = lambda x: np.array([[0, 0, 1, x], [1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 0, 1.]])                     # a plane that looks ahead: to the left, up
def felt(c):
    """The flat part: red-brown plates with a rib each two units, which run from front to back"""
    rib_ = np.floor(c.y / 1.95); c.lay(c.all, FELT, .85); c.col = c.col * (.93 + .14 * chance(rib_, np.floor((c.x + 5.1 * (rib_ % 3)) / 10.4), seed=4))[:, None]; joints(c, (1.95, c.y, 0), dark=.56, wide=.3); c.col = c.col * (1 + .16 * np.exp(-((c.y % 1.95 - .62) / .22) ** 2))[:, None]; joints(c, (10.4, c.x + 5.1 * (rib_ % 3), 0), dark=.26, wide=.2); c.lay(.22 * step(.52, .72, cloud(c.P, .07, 4, 2)), rgb(70, 54, 46))
    beside = np.min([np.abs(np.abs(c.y - q) - 7.8) for q in (-15, -46.2)], 0); rime(c, .40, 0, seed=9); c.lies += .25 * step(2.6, .5, beside + 4 * (cloud(c.P, .12, 9, 2) - .5))
SHEET = 10.07                                                             # of the skylights: two windows lie in each
def hump(c):
    """The skylights: pale sheets with dark joints; at both ends dark, behind a lattice"""
    dull(c); c.col = c.col * V(1.10, 1.15, 1.22); end = np.abs(c.N[:, 0]) > .8; sheets(c, SHEET, -107.5); rime(c, .38, seed=5); c.lay(.92 * end, DARK * 1.3); c.lies -= end
def pane_(c, lit=1.):
    """A double window that lies on the curve: a pale frame with a dark rim round it, two dark panes, lit by night"""
    dull(c); up = c.LN[:, 2] > .8; u, v = np.abs(c.a), np.abs(c.b); c.col = c.col * 1.14; c.lay(.78 * np.where(up, step(.0, .08, np.maximum(u - 1.86, v - 1.40)), 1), DARK * 1.2); p = up * step(.24, .32, u) * step(1.50, 1.42, u) * step(1.04, .96, v); k = step(-1.1, 1.1, c.b * np.sign(c.N[:, 1]) + .4 * c.a)
    c.lay(p, mix(rgb(24, 29, 32), rgb(74, 84, 88), .7 * k)); c.rough = c.rough - .3 * p; c.lies -= .9 * np.maximum(p, ~up); c.glow = c.glow + rgb(255, 222, 124) * lit * (1.2 * p + .12 * up * (v < 1.2))[:, None]
RED_GLASS, GREEN_GLASS = rgb(156, 32, 26), rgb(30, 132, 62)
def glasses(c, far, colours):
    """Lamps that are not lit: dull glass in a dark ring. What shines in them by night is the game's own light"""
    for d, q in zip(far, colours): c.lay(step(.98, .88, d), DARK * 1.2); c.lay(step(.80, .70, d), q); c.lay(.22 * step(.34, .08, d), WHITE); c.lies -= d < 1
def signal(c):
    """Over each gate: a flat grey box before the beam, with a red and a green lamp"""
    metal(BEAM * .9)(c); glasses(c, [np.where(c.LN[:, 0] > .8, np.hypot(c.b - q, c.c), 9) for q in (-2.03, 2.03)], (RED_GLASS, GREEN_GLASS))
def girder(c):
    """The beam over the gates: grey steel, a plate over the joint in its middle, rivets' rust and rain below it"""
    metal(BEAM, rust=.12)(c); c.col = c.col * (1 - .5 * np.exp(-((np.abs(c.y - MIDDLE) - 1.5) / .2) ** 2))[:, None]; c.lay(.25 * (np.abs(c.y - MIDDLE) < 1.5), WHITE); joints(c, (17.6, c.y, MIDDLE), dark=.3, wide=.2); c.lay(.3 * step(.5, .72, cloud(c.P * V(1, 1, .3), .35, 12, 3)), rgb(96, 84, 68)); strewn(c, .3)

def ladder(b, path, wide, paint=IRON * .45):
    """Two rails and rungs along a path of (x, y, z); `wide`: from one rail to the other, as a vector"""
    w, p = V(*wide) / 2, np.array(path, float); long = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; at = np.arange(1., long[-1], 2.); q = np.stack([np.interp(at, long, p[:, k]) for k in range(3)], -1)
    for s in (1, -1): b.tube([q_ + w * s for q_ in p], .36, paint, 5, fine=.5)
    b.rods([(m - w, m + w) for m in q], .25, paint)

def hall(b):
    """What it returns are its fans, which stay upright whatever becomes of the roof"""
    fans, ruin, front = [], b.state == 'ruin', sooty if b.hurt else wood; X0, X1, Y0, Y1 = -110.8, -74.2, -65.2, 3.1; inside = lambda c: (c.lay(c.all, rgb(100, 94, 82) * (.6 if b.hurt else 1)), c.__dict__.update(glow=c.glow + LAMP * (0 if b.hurt else .3))); gates = [V(q, 0) + g for q in LANES[::-1] for g in map(lambda p: V(*p), GATE)]
    foot = concrete(FOOT, (11, 9), 5); [b.walls(path, (-2.5, 2.4), 2, closed=False, lean=1, paint=foot) for path in ([(-77, 4.1), (-112.5, 4.1), (-112.5, -66.3), (-77, -66.3)],)]
    b.hull([(-77, -1), (-73.2, -1), (-73.8, 2.4), (-77, 2.4)], (1, 4.2), foot); b.hull([(-77, -1), (-73.2, -1), (-73.8, 2.4), (-77, 2.4)], (-66.4, -61.9), foot); b.hull([(-77, -1), (-73.2, -1), (-73.8, 2.4), (-77, 2.4)], (-36.2, -25.9), foot)
    b.walls([(X1, Y1), (X0, Y1), (X0, Y0), (X1, Y0)], (-.5, 19.3), 1.4, [window(1, y, 3.4, 8, 12.4, (1, 2), frame=.5) for y in (12, 19, 47, 54)], closed=False, paint=wood, inside=inside)
    b.add([panel(EAST(X1), [(Y0, 0), *gates, (Y1, 0), (Y1, 19.3), (Y0, 19.3)])], front)
    for y in LANES:
        q = np.array(GATE) + (y, 0)
        for (a, e) in zip(q, q[1:]): d = unit(e - a); n = V(0, d[1], -d[0]); P = np.array([[(X1, *a), (X1, *e)], [(X1 - 2.1, *a), (X1 - 2.1, *e)]]); b.add([grid(P, np.broadcast_to(n, P.shape))], front)
        b.add([panel(EAST(X1 - 2.1), [(y - 16, 0), *q, (y + 14.5, 0), (y + 14.5, 19), (y - 16, 19)], back=True)], inside, fine=.5)
    b.box((X0 + 1, X1 - 2), (MIDDLE - .6, MIDDLE + .6), (0, 19), inside, fine=.5); b.floor(box(X0 + 1, -75, Y0 + 1, Y1 - 1), .54, lambda c: roomfloor(c, .55 if b.hurt else 1), fine=.5)
    # The strip of the army's colour under the eaves, at both sides and behind
    for y in ((2.4, 4), (-66, -64.4)): b.box((X0 - .6, X1 + .2), y, (18.7, 20.5), colour)
    b.box((X0 - .8, X0 + .8), (Y0 - .6, Y1 + .7), (18.7, 20.5), colour)
    # Above it: a dark space behind a lattice of crossed struts between two chords, in front a silver lip, and the roof
    for x, s, n in ((-75.6, -1, 18), (-110.2, 1, 8)):
        b.add([face(np.array([(x - s * .6, -58.2, 20.2), (x - s * .6, -4, 20.2), (x + s * 3.2, -4, 22.6), (x + s * 3.2, -58.2, 22.6)]), unit(V(-s * 2.4, 0, 3.8)))], lambda c: (c.lay(c.all, rgb(74, 68, 62)), np.subtract(c.lies, 1, out=c.lies)), fine=.5)
        low, high = ([V(x + s * u, y, z) for y in np.linspace(-57.5, -4.7, n + 1)] for u, z in ((0, 21.3), (2.4, 23.2))); b.rods([q for i in range(n if s < 0 or not b.hurt else 0) for q in ((low[i], high[i + 1]), (high[i], low[i + 1]))], .2, LATTICE, 3); b.rods([(low[0], low[-1]), (high[0], high[-1])], .25, LATTICE, 4)
    lip = [(1.4, 18.9), (-1.15, 18.9), (-1.15, 19.5), (.95, 21.3), (1.4, 21.3)]                # a flat band of steel that slopes back; hit, it has parted at its joint and one end hangs
    for a, e in ([((-75, Y0 - .4, 0), (-75, Y1 + .4, 0))] if not b.hurt else [((-75, Y0 - .4, 0), (-75, -44, 0)), ((-75, -44.4, 0), (-74.9, MIDDLE - .6, -3.1)), ((-75.1, MIDDLE + .7, .5), (-75, -20, 0)), ((-75, -20.3, 0), (-75, Y1 + .4, 0))]): b.bar(a, e, lip, girder, w=.12)
    b.roof(box(-107.2, -78.6, -58.2, -4), 22.7, .7, .5, .6, paint=felt, edge=dull)
    for y0, y1 in ((3.5, -4.6), (-65.6, -57.6)):
        arc = quarter(y0, y1, 19.6, 23.9, 7 + b.hurt); shell(b, (-110, -75.8), arc, tin, close=19, rows=2 + 5 * b.hurt); inner = np.array([(y1 + (y - y1) * .9, 19 + (z - 19) * .94) for y, z in arc]); b.add([face(np.array([(-75.72, *q) for q in [*inner, (y1, 20), (inner[0][0], 20)]][::1 if y0 > y1 else -1]), V(1., 0, 0))], DARK * 1.3, fine=.5)
        foot_ = [V(-75.6, y, 21.1) for y in np.linspace(y1, inner[2][0], 5)]; head = [V(-75.6, y, np.interp(abs(y - y1), np.abs(inner[::-1, 0] - y1), inner[::-1, 1])) for y in np.linspace(y1, inner[2][0], 5)]; b.rods([q for k in range(4) for q in ((foot_[k], head[k + 1]), (head[k], foot_[k + 1]))], .15, LATTICE, 3)
    # Two skylights, each with a lattice before its dark end, and six double windows on either side
    half = [(8.8, 24.55), (8.2, 25.3), (7.2, 25.95), (3.2, 27.1)]; top = [(-8.8, 24.1), (8.8, 24.1), *half, *[(-y, z) for y, z in half[::-1]]]; slope = math.degrees(math.atan2(1.15, 4.)); bow = lambda y: np.interp(abs(y), [3.2, 7.2, 8.2, 8.8], [26.85, 25.7, 25.05, 24.35])
    for y in (-15, -46.2):
        b.box((-106.4, -79.4), (y - 7.8, y + 7.8), (22.5, 24.3), dark); b.bar((-107.5, y, 0), (-77.3, y, 0), top, hump); u = np.linspace(-8.2, 8.2, 7); foot_, head = [V(-77.1, y + q, 24.35) for q in u], [V(-77.1, y + q, bow(q)) for q in u]
        b.rods([q for k in range(6) for q in ((foot_[k], head[k + 1]), (head[k], foot_[k + 1]))[(k == 0):2 - (k == 5)]], .18, LATTICE, 3); b.rods([(foot_[0], foot_[-1])], .22, LATTICE, 4); b.tube([V(-77.1, y + q, bow(q)) for q in (-8.4, -7.2, -3.2, 3.2, 7.2, 8.4)], .22, LATTICE, 4, fine=.5)
    b.share(solid([[(x, y, z) for x, y in ((-2.1, -1.64), (2.1, -1.64), (2.1, 1.64), (-2.1, 1.64))] for z in (-.3, .3)], 0), lambda c: pane_(c, not ruin), [put((-107.5 + SHEET * (k + q), y + s * 5.2, 26.53), turned(('x', -s * slope))) for y in (-15, -46.2) for s in (1, -1) for k in range(3) for q in (.27, .73)], fine=1.4)
    # Between them fans and boxes
    for name, x, y, z in [('FAN01', -84.4, -31.6 if b.hurt else -30.6, 24.8 if ruin else 26.6)] + [('FAN02', -91.7, -28.5 if b.hurt else -30.6, 26.6)] * (not ruin): b.box((x - 2.3, x + 2.3), (y - 2.3, y + 2.3), (20, z), steel); fans.append(((x, y, z), 1.9, name, steel, 4, 1.2))
    b.vent((-98.2, -30.6, 22.7), (2.6, 2.6, 3), 0, dull); b.box((-103.4, -98.8 - 1.8), (-32.8, -28.4), (22.5, 26.4), dull)
    # Ladders, at the side, behind and on the left
    ladder(b, [(-83.8, -66.1, .6), (-83.8, -66.1, 20)] if not ruin else [(-88, -69.6, .5), (-70, -70.6, .7)], (3.6, 0, 0) if not ruin else (.6, 3.5, .1)); ladder(b, [(X0 - 1, -24.6, .6), (X0 - 1, -24.6, 22.6)], (0, 3.6, 0)); ladder(b, [(-100.7, 4.6, .6), (-100.7, 4.6, 20)], (3.6, 0, 0)); return fans

def plant(b):
    """What cools the hall, at its side"""
    grey = lambda c: (metal(rgb(166, 164, 152))(c), rime(c, .5))
    def case(c):
        """Plates with joints, slats along its side, folded sheet with two small windows at its end, rust and dirt low down"""
        grey(c); x, y, z = c.x, c.y, c.z; c.col = c.col * (1 + .7 * (np.abs(c.N[:, 2]) < .5))[:, None]; side, end = c.N[:, 1] < -.8, c.N[:, 0] > .8; joints(c, (4.9, x, -99.1), dark=.45 * side.max(), wide=.16); level = np.abs(c.N[:, 2]) < .5
        slats = side * np.maximum(band(-102.9, -99.6, x, .1), band(-98.6, -94.7, x, .1)) * band(1.7, 5.3, z, .1); c.lay(slats, DARK * 1.1); c.lay(slats * step(.45, .75, ridges(z, .92)), rgb(150, 146, 134)); c.lay(side * band(-93.4, -90.2, x, .1) * band(1.5, 5.4, z, .1) * (1 - band(-93.1, -90.5, x, .1) * band(1.8, 5.1, z, .1)), DARK * 1.5); c.lay(side * step(.34, .22, np.hypot(x + 90.9, z - 3.4)), DARK)
        c.col = c.col * (1 + .24 * end)[:, None] * (1 - .34 * end * band(1, 5.6, z, .2) * step(.45, .1, ridges(y, 1.15)))[:, None]; panes = end * np.maximum(band(-72.1, -70.3, y, .08), band(-69.3, -67.5, y, .08)) * band(1.1, 2.5, z, .08); c.lay(panes, rgb(70, 92, 124)); c.rough = c.rough - .3 * panes
        drips(c, 6.1, .6, 2.6, 4, .8); c.lay(.6 * level * step(1.9, .2, z + 1.6 * (cloud(c.P, .5, 7, 2) - .5)), rgb(78, 66, 50))
    b.box((-104, -89.3), (-73.4, -65), (-1.5, 6.3), case, fine=1.25)
    for name, x, y, z in (('FAN03', -96.8, -69.6, 8.2 if not b.hurt else 6.6), ('FAN04', -101.1, -71.2 if b.hurt else -69.6, 6.4 if b.state == 'ruin' else 8.2)): b.box((x - 1.95, x + 1.95), (y - 2, y + 2), (min(z, 6) - .4, z), steel); b.fan((x, y, z), 1.6, name, steel, high=1)
    b.box((-94.6, -90.6), (-72, -66), (6, 9.3), lambda c: (grey(c), c.lay(.75 * ((c.N[:, 2] < .5) * band(7., 8.7, c.z, .08) * step(.4, .6, ridges(c.z, .85))), DARK), drips(c, 9.2, .5, 2, 6, .8))); b.vent((-96, -66.8, 9.6), (4, 1.6, 3.2), 0, grey); b.pipe([(-92, -66.2, 8), (-92, -65.9, 13), (-92, -65, 13)], .5, steel)


# ---------------------------------------------------------------- shelters, tower, yard
def arch(w, h, n=12, k=2.35, foot=3.6):
    """The outline of a shelter: upright as high as `foot`, above that half a round arch, a little square: (to the right, up)"""
    t = np.linspace(0, np.pi, n + 1); return np.r_[[(-w, 0)], np.c_[-np.sign(np.cos(t)) * np.abs(np.cos(t)) ** (2 / k) * w, foot + np.abs(np.sin(t)) ** (2 / k) * (h - foot)], [(w, 0)]]
SKIN = arch(15.1, 14.4)                                                   # of both shelters, in which their gates lie when they are open
def outward(q): d = np.gradient(q, axis=0); return unit(np.c_[-d[:, 1], 0 * d[:, 0], d[:, 0]])                # which way such an outline looks
FRONT = lambda y: np.array([[1, 0, 0, 0], [0, 0, -1, y], [0, 1, 0, 0], [0, 0, 0, 1.]])                    # a plane that looks to the right (-Y): along X, up
def sheeted(c):
    """Cold dark steel in wide curved plates, each with a raised seam: a light line and a dark one beside it; darker below"""
    metal(STEEL, 5)(c); u = (c.y - 41.5) % 5.6; c.col = c.col * (1 + .42 * np.exp(-((u - .55) / .26) ** 2) - .55 * np.exp(-((u - 1.0) / .24) ** 2))[:, None]; c.col = c.col * (.74 + .26 * step(3, 12.5, c.z))[:, None]; streaks(c, 15, .22, rgb(52, 50, 50), long=14); rime(c, .32, 0); c.lies += .3 * (np.abs(c.x - sum(ROOMS) / 2) < 3.4 + 2 * cloud(c.P, .2, 8, 2)) * step(.25, .5, c.N[:, 2])      # a drift in the valley between them as well
def mouth(c): metal(STEEL * 1.25, 7)(c); c.col = c.col * (1 + .5 * (np.abs(c.N[:, 1]) < .5) * step(40.3, 39.9, c.y))[:, None]; c.lies -= .6             # the edge of the sheet, where it is bent round
def grating(c):
    """A black grating in a thin frame"""
    c.lay(c.all, rgb(18, 20, 21), .8); x, y = np.ptp(c.a) / 2, np.ptp(c.b) / 2; up = c.LN[:, 2] > .8; bars = np.maximum(ridges(c.a, 1.24), ridges(c.b, 1.24)); c.lay(.85 * up * np.maximum(step(.80, .95, bars), step(.34, .24, np.minimum(x - np.abs(c.a), y - np.abs(c.b)))), rgb(104, 112, 104)); c.lies -= 1.
def shelters(b):
    frame = (lambda c: (concrete(PALE, None, seed=7)(c), c.lay(.8 * step(.42, .58, cloud(c.P, .16, 11, 3)), SOOT * 1.2))) if b.hurt else concrete(PALE, None, seed=7); inside = lambda c: (c.lay(c.all, rgb(90, 89, 84) * (.6 if b.hurt else 1)), c.__dict__.update(glow=c.glow + LAMP * (0 if b.hurt else .25)))
    for i, x in enumerate(ROOMS):
        M = put((x, 0, 0)); skin, rim_, bore = SKIN, arch(15.5, 14.8), arch(14.1, 13.6)
        net = lambda q, *ys: np.array([[(u, y, v) for u, v in q] for y in ys]); b.add(sheet_up(net(skin, *np.linspace(40.6, 73, 2 + 8 * b.hurt - 4 * (b.state == 'ruin')))), lambda c: (sheeted(c), np.multiply(c.col, 1.18 if b.hurt else 1, out=c.col)), M); inner = net(bore, 40, 72.4); b.add([grid(inner, -men.normals(inner, False) * np.sign((men.normals(inner, False) * (inner - V(0, 56, 3))).sum())) ], inside, M, fine=.5)
        for y, s in ((39.6, 1), (73.4, -1)): ring = net(rim_, y, y + s * 1.3); b.add([grid(ring, np.broadcast_to(outward(rim_), ring.shape))], mouth, M)
        b.add([panel(put((x, 0, 0)) @ FRONT(39.6), np.r_[rim_[::-1], bore])], mouth); b.add([panel(put((x, 0, 0)) @ FRONT(73.4), rim_, back=True)], corrugated(rgb(112, 116, 120), 2.2))
        reveal = net(bore, 39.6, 40); b.add([grid(reveal, np.broadcast_to(-outward(bore), reveal.shape))], mouth, M, fine=.6)
        for s in (1, -1): b.hull([(36.8, -1), (36.8, .4), (39.4, 3.4), (41, 3.4), (41, -1)], (-.9, .9), frame, at=put((x + s * 15, 0, 0), turned(('z', 90))))
        s = (-1, 1)[i]; b.box(sorted((x + s * 14.6, x + s * 15.85)), (39.8, 73.4), (-3, 3.55), frame, fine=.6)                             # the low wall on which it stands, at its outer side
    b.floor(box(ROOMS[0] + 13.2, ROOMS[1] - 13.2, 40.6, 73), 3.7, lambda c: (dark(c), strewn(c, .15 if b.hurt else .6)))
    # From crest to crest: black gratings, on them round pipes and a dark duct with ribs
    for x, y, e in ((-21.7, 46.6, 55.2), (-21.7, 61.2, 66), (10, 46.8, 66.2)): b.box((x - 1.95, x + 1.95), (y, e), (13.4, 14.85), grating, w=.1, fine=1.25)
    pale_ = lambda c: (metal(PIPES, 4)(c), strewn(c, .1)); black = lambda c: (metal(DARKER * .6)(c), strewn(c, .1)); level = 16.
    for y, r in ((47.6, .56), (48.9, .56), (50.2, .44), (62.7, .5), (64, .38)): b.pipe([(-22.6, y, 14.3), (-20.7, y, level), (9.3, y, level), (11, y, 14.3)], r, pale_, 7, False, fine=1.)
    if not b.hurt: b.box((-16.1, -12.6), (46.95, 49.55), (level - .7, level + .64), pale_, w=.15); b.box((3.2, 6.2), (62.1, 64.5), (level - .6, level + .58), pale_, w=.15)
    b.box((-21.2, 9.8), (51.3, 54), (14.9, 16), black, fine=.7); b.share(solid([[(x, y, z) for x, y in ((-.28, -1.55), (.28, -1.55), (.28, 1.55), (-.28, 1.55))] for z in (0, .4)], .08), lambda c: (metal(DARKER * 1.15)(c), strewn(c, .1)), [put((u, 52.65, 15.95)) for u in np.linspace(-20.6, 9.2, 13)])
def shelterlamps(c, x): dark(c); c.col = c.col * .6; glasses(c, [np.hypot(c.x - x - s * 1.8, c.z - 14.95) for s in (-1, 1)], (GREEN_GLASS, RED_GLASS))

def signals(b):
    """Over all four gates. What has been hit sags, they do not: the game's green light shines just before them, and its red one behind them, where nobody sees it"""
    for y in LANES: b.box((-76.7, -73.86), (y - 4.55, y + 2.65), (19.3, 21.1), signal, w=.12, fine=1.5)
    for x in ROOMS[:1 if b.state == 'ruin' else 2]: b.box((x - 3.5, x + 3.5), (39.75, 42.2), (13.7, 16.25), mouth, top=.3); b.box((x - 3.2, x + 3.2), (39.43, 39.9), (13.95, 15.95), lambda c, x=x: shelterlamps(c, x), fine=1.4)

def hexagon(r, k=1.): return [(r * math.cos(a) * k, r * math.sin(a)) for a in np.radians(np.arange(6) * 60)]
def cab(c, state='whole'):
    """The room of the tower: two large dark panes on each of its six sides, clear posts between them and at the corners, a pale sill below; plain boards above and below"""
    metal(rgb(244, 236, 220))(c); h = c.c - 39.1; level = np.abs(c.LN[:, 2]) < .6; side = np.radians(np.floor(np.degrees(np.arctan2(c.b, c.a)) / 60) * 60 + 30); u = c.b * np.cos(side) - c.a * np.sin(side); half = 3.52 + .1 * h; low, high = 3.35, 7.9
    wall_ = level * (1 - band(low - .9, high + .3, h, .05)); c.col = c.col * (1 - .42 * wall_ * np.exp(-(((u + .88) % 1.76 - .88) / .15) ** 2))[:, None]; c.lay(.45 * level * step(9.1, 9.7, h), DARK * 1.4); c.lay(.5 * level * band(high, high + .3, h, .08), DARK); c.lay(.45 * level * band(low - 1., low - .75, h, .08), DARK); c.col = c.col * (1 + .22 * level * band(low - .75, low, h, .05))[:, None]
    glass_ = level * band(low, high, h, .08) * step(.20, .42, np.abs(u)) * step(half - .50, half - .70, np.abs(u)); k = step(low, high, h + .25 * u); c.lay(glass_, mix(rgb(30, 42, 42), rgb(94, 120, 112), .15 + .75 * k)); c.rough = c.rough - .45 * glass_; c.lies -= glass_; c.glow = c.glow + rgb(226, 232, 206) * .85 * glass_[:, None] * {'whole': 1, 'damaged': .9, 'ruin': 0}[state]
    drips(c, low - 1 + 39.1, .3 * (state == 'whole'), 2, 5, .9); c.col = c.col * (1 + .5 * level * (1 - glass_))[:, None]      # it leans outwards, away from the light
    state != 'whole' and c.lay(glass_ * step(.42, .5, cloud(c.P, .3, 4, 2)), DARK * .5)
def crown(c): concrete(rgb(150, 146, 132), None)(c); c.lay((c.LN[:, 2] > .8) * step(1, 1.3, c.edge) * .8, FELT * .85)
# Where the room of the tower is after a hit: its middle, which way it leans (degrees from X to the left), how far; and the tip of its mast, where the red lamp shines
FALL = {'damaged': ((-65.9, 37.9, 41.9), 41, 31, (-50.6, 45.5, 61.8)), 'ruin': ((-52, 16, 6.4), -42, 80, (-34.7, .8, 9.2))}
def tower(b):
    x, y = TOWER; hurt, ruin = b.hurt, b.state == 'ruin'; b.stack(box(x - 9.3, x + 9.3, y - 8.7, y + 8.7), [(-2.5, 0), (1.3, .2), (1.8, .8)], concrete(rgb(150, 142, 122), (9.3, 8.7))); leg = lambda s, t, z: V(x + s * (5.1 - .9 * z / 38), y + t * (4.6 - .6 * z / 38), z); corners = [(1, 1), (-1, 1), (-1, -1), (1, -1)]; M, tip = np.eye(4), V(-70.5, 28.9, 73)
    if hurt: mid, way, lean, tip = FALL[b.state]; M = put(mid, turned(('z', -way), ('y', lean), ('z', way))) @ put((-x, -y, -44.5)); tip = move(np.linalg.inv(M), V(*tip)[None])[0]
    top = lambda s, t, z: (1 - z / 38.4) * leg(s, t, 0) + z / 38.4 * move(M, leg(s, t, 38.4)[None])[0]                     # they lean with it
    for s, t in corners: b.box((-1.5, 1.5), (-1.5, 1.5), (0, 1.1), dark, at=[put(leg(s, t, 1.6))])
    if not ruin:
        for s, t in corners[hurt:]: b.tube([top(s, t, z) for z in (.8, 13, 26, 38.4)], .64, leg_, 7)
        for z in (13, 26): b.rods([(top(*corners[i], z), top(*corners[(i + 1) % 4], z)) for i in range(4) if not hurt or i in (1, 2)], .36, leg_, 5)
        b.rods([(top(*corners[(i + k) % 4], z0), top(*corners[(i + 1 - k) % 4], z1)) for i in range(4) if not hurt or i in (1, 2) for k, (z0, z1) in zip((0, 1), ((13, 26), (26, 38)))], .15, leg_, 3); ladder(b, [V(0, 1.8, 0) + (top(1, 1, z) + top(-1, 1, z)) / 2 for z in (1.6, 14, 26, 37.5)], (3.2, 0, 0))
        if hurt: b.tube([top(1, 1, .8), top(1, 1, 9), top(1, 1, 13) + (2, .8, -1)], .64, leg_, 7); b.tube([top(1, 1, 38), top(1, 1, 30) + (.6, 0, -1), top(1, 1, 24) + (3, 1, 0)], .64, leg_, 7)
    else:
        for path in ([(-79.7, 35.2, .8), (-79.4, 35.5, 18), (-78, 36.5, 29), (-73.5, 38, 31.5)], [(-79.7, 26.1, .8), (-73, 22.6, 12), (-64, 18.6, 17)], [(-69.6, 35.2, .8), (-65, 30, 10), (-58.5, 23, 13.5)], [(-69.6, 26.1, .8), (-69.2, 25.8, 6), (-67.6, 24.6, 8.6)], [(-64, 27, .9), (-60.5, 39, 1.2), (-60, 47, 2.6)], [(-88, 30, .5), (-92, 44, .8)]): b.tube(path, .68, leg_, 7)
        b.rods([((-79.4, 35.3, 13), (-71, 36.4, 8)), ((-76, 24.2, 7), (-67.4, 32.6, 5.4)), ((-85, 40, .8), (-77, 47, .6)), ((-63, 24, .6), (-57, 32, .9))], .42, dark, 5); ladder(b, [(-66, 41, .7), (-52, 47, .9)], (1.4, -2.9, .2)); b.bent([(-69.6, 26.1, 8), (-79.7, 26.1, 2), (-69.6, 35.2, 2)], 3)
    b.on('body', lean=M); H = put((x, y, 0)); under = lambda c: c.lay(c.all, DARK * 2) if (c.LN[:, 2] < -.5).all() else colour(c)
    b.stack(hexagon(8), [(37.5, 0), (39.1, 0)], under, at=H); b.stack(hexagon(7.1), [(39, 0), (49.2, -1.75)], lambda c: cab(c, b.state), at=H, fine=1.5); b.stack(hexagon(9.35), [(48.9, .2), (49.3, 0), (49.9, 0), (50.1, .3)], crown, at=H); pale_ = metal(rgb(210, 210, 202)); red = lambda c: (c.lay(c.all, rgb(226, 60, 44)), c.__dict__.update(glow=c.glow + V(1, .2, .1)))
    b.box((-79, -74.3), (29.1, 34.2), (49.8, 51.9), dull); b.box((-71.8, -69.4), (27.8, 30.6), (49.8, 52.4), dull); low, far = V(-70.5, 28.9, 52), tip - V(-70.5, 28.9, 52); b.tube([low, low + far * .5, tip], [.46, .38, .28], pale_, 6, fine=.4); b.round([(0, .7), (.5, .7), (.9, .4), (.9, 0)], put(tip - far / np.linalg.norm(far) * .5, UP), red, 8, w=.1, fine=1.5)
    b.tube([(-76.4, 32, 51.5), (-76.4, 32, 60), (-76.4, 32, 68.5)] if not ruin else [(-76.4, 32, 51.5), (-76.8, 32.4, 56), (-79, 33, 60)], [.4, .34, .26], pale_, 6, fine=.4); b.on('body')
    if not hurt: b.casts(box(x - 7, x + 7, y - 6.4, y + 6.4), (37.6, 49.9)); [b.casts(box(*(leg(s, t, 15)[0] + V(-.7, .7)), *(leg(s, t, 15)[1] + V(-.7, .7))), (0, 38)) for s, t in corners]
    else: b.cast.append(solid([[(*move(M, V(x + u, y + v, z)[None])[0],) for u, v in box(-6.6, 6.6, -6, 6)] for z in (38, 49.6)], 0)); ruin or [b.cast.append(solid([[top(s, t, z) + V(u, v, 0) for u, v in box(-.6, .6, -.6, .6)] for z in (0, 20, 38)], 0)) for s, t in corners[1:]]

def missile(c):
    """White, its nose, fins and a ring in the army's colour"""
    c.lay(c.all, rgb(226, 224, 214)); joints(c, (6.6, c.a, .5), dark=.25, wide=.15); q = np.maximum(step(13.6, 13.8, c.a), step(2.6, 2.4, c.a)); c.col = mix(c.col, ARMY, q); c.team = np.maximum(c.team, q)
def stores(b):
    """In the corner below the tower: missiles on a trestle, and crates"""
    brown = planks(rgb(112, 84, 64), 2.2)
    for x in (-53, -45.8):
        b.rods([((x, 25.6, .2), (x, 30.6, 10)), ((x, 41.8, .2), (x, 36.6, 10)), ((x, 29.7, .2), (x, 27.6, 4.6)), ((x, 37.9, .2), (x, 39.6, 4.6))], .85, brown, 4); b.box((x - .8, x + .8), (27, 40.4), (3, 4), brown); b.box((x - .8, x + .8), (30, 37.3), (9.2, 10.4), brown); b.box((x - .35, x + .35), (28.6, 38.6), (4.4, 9), brown)
    b.rods([((-53, y, z), (-45.8, y, z)) for y, z in ((26, 1), (41.4, 1), (30.6, 9.4), (36.6, 9.4))], .5, brown, 4); rockets = [(29.6, 5.2), (37.9, 5.2), (33.6, 11.6)]
    b.round([(0, .7), (.6, 1.15), (14, 1.15), (16.4, .7), (18.2, 0)], [put((-57.4, y, z)) for y, z in rockets], missile, 10, w=.1); b.share([s for t in (0, 1) for s in solid([[(u, v * (1 - 2 * t), w_) for u, v in ((0, 0), (3.4, 0), (1.6, 2.3), (0, 2.3))] for w_ in (-.18, .18)], 0)], lambda c: army(c), [put((-57.5, y, z), turned(('x', t))) for y, z in rockets for t in (45, 135)])
    def crate(c):
        """Dark green boards between its edges in the army's colour, two darker straps across"""
        q = [np.abs(c.a) - 4.1, np.abs(c.b) - 7, np.abs(c.c) - 1.8]; n = np.abs(c.LN).argmax(1); e = np.min([np.where(n == i, 9., -q[i]) for i in range(3)], 0); c.lay(c.all, rgb(66, 72, 46)); blotch(c, 1.1, .9, .2, 4); joints(c, (2.6, c.b, 0), dark=.5, wide=.22); c.lay(.5 * band(4.1, 5.2, np.abs(c.b)) * (e > .9), rgb(46, 48, 36)); c.lies -= .8; wide = .55 if b.state == 'ruin' else .85; m = step(wide, wide - .15, e); c.col = mix(c.col, ARMY * .95, m); c.team = np.maximum(c.team, m)
    b.share(solid([[(x * 4.1, y * 7, z) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for z in (-1.8, 1.8)], .25), crate, [put((-63.5, 13.3, 1.95), turned(('z', -25))), put((-57.9, 11, 5.4), turned(('x', 37.5), ('z', 52)))] if b.state != 'ruin' else [put((-68.5, 13, 1.95), turned(('z', -18))), put((-40.9, 14.6, 1.8), turned(('x', 5), ('z', 4)))])

def graded(b, first, holes):
    """Cuts long faces where they reach into a hole, and only there, so that no long splinters stand at its edge"""
    free = lambda p: np.min([np.linalg.norm((p - V(*q[:3])) / (1, 1, 1.6), axis=1) - q[3] for q in holes], 0)
    for p in b.pieces[first:]:
        if len(p.places) == 1: p.sheets = [finer(sh, p.places[0], lambda q: np.maximum((3.6 if b.state == 'ruin' else 2.6) * free(q), 20 if b.state == 'ruin' else 13)) for sh in p.sheets]

def blackened(b):
    """Where it has burnt no sand and no snow lies, or soot would be as pale as the yard"""
    def bare(c, paint): paint(c); c.lies -= np.max([step(1.25, .35, np.linalg.norm(c.P - V(*at), axis=1) / r) for *at, r in b.soot], 0)
    for p in b.pieces: p.paint = functools.partial(bare, paint=p.paint)
def rubble(b):
    """What has come down: inside the hall, in the back of the shelters, along walls and low walls. Nothing where aircraft roll."""
    ruin = b.state == 'ruin'; heaps = [((-101, -12, .5), (7, 7), 2.4, 12), ((7, 66, .3), (7, 4.5), 1.8, 8), ((-113, -22, 0), (1.5, 5), 1.6, 6)] + [((-100, -47, .5), (8, 8), 3, 10), ((-113.3, -46, 0), (2, 8), 2.6, 9), ((-106, 6, 0), (6, 2.4), 1.8, 6), ((-90, -67, 0), (7, 2), 2, 6), ((-12, 70, .3), (7, 3.5), 2.4, 5), ((26.6, 46, 0), (2.2, 7), 2, 9)] * ruin
    for i, (at, r, high, n) in enumerate(heaps): b.heap(at, r, high, rgb(112, 102, 82), seed=i + 3, n=10, fine=.7); b.chunks(at, r, n // 3, (1.6, 3.2), plaster(WALL * .8), high=high, seed=i + 9); b.litter((*at[:2], at[2] + .5 * high), r, n, tones=(WALL * .8, WALL * .55, CINDER), seed=i + 9)
    b.bent([(-87, -8, 18), (-90, -17, 17), (4, 63, 11), (9, 56, 11)] + [(-97, -40, 18), (-76, -5, 17), (21, 45, 8)] * ruin, 2 if ruin else 3, 3.4)

def make(state='whole'):
    b = Building(wood, state, HIDDEN[state], pages=2); b.soot = BURNT[state]; hurt, ruin = b.hurt, state == 'ruin'; b.look |= {'whole': {}, 'damaged': dict(bright=.9, dusty=.5), 'ruin': dict(bright=.93, dusty=.6)}[state]
    ground(b)
    for part, name in ((hall, 'hall'), (shelters, 'shelters')):
        first = len(b.pieces); fans = part(b); hurt and (graded(b, first, WOUNDS[state][name][1]), broken(b, first, *WOUNDS[state][name], fine=24., rough=5.8 if ruin else 4.2)); [b.fan(at, r, name_, paint, blades, high) for at, r, name_, paint, blades, high in fans or ()]
    signals(b); plant(b); tower(b); stores(b); hurt and rubble(b); way = [(-100.4, 4.4), (-100.4, 58), (-37, 58)]; b.wiring = dict(colour=rgb(164, 168, 166)) if not hurt else dict(mesh=5, thick=.11, colour=rgb(66, 63, 59))
    if not hurt: b.fence([(*q, 0) for q in way], 12.6, 12, rgb(150, 152, 150), .34)
    else: b.crumpled(way, 12.2, rgb(70, 68, 66), 6., seed=4 if ruin else 2, least=.3 if ruin else .5, gone=(5, 11, 12) if ruin else (12,))
    hurt and blackened(b); b.casts(box(-110.4, -74.6, -64.8, 2.7), (-1, 18 if ruin else 20)); b.casts(box(-103.6, -89.7, -73, -65), (-1, 7)); [b.casts(box(-106.5, -78, y - 7.5, y + 7.5), (17, 19 if ruin else 22 if hurt else 26.3)) for y in (-15, -46.2)]; hurt or b.casts(box(-109.6, -76.4, -62, 0), (19.5, 23))
    for x in ROOMS: q = arch(14.6, 10.4 if ruin else 12.4 if hurt else 14.2, 10); b.cast.append(solid([[(x + u, y, v) for u, v in q] for y in (40, 73)], 0))
    return b
