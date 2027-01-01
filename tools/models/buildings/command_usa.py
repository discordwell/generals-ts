# America's command center: a long hall with two silver shoulders and a strip of the army's colour below them, its front a portal of steel with tall glass doors; beside it the round hangar of steel out of which bulldozers drive, with a large shield on its side and a walkway along its ridge; behind, a flat block with the unit's shield and the tallest aerials; in front the pit of the radar tower (command_usa_radar.py), the way down to the bunker, and the flag.
# The hangar's door is a file of its own, as it is a model of its own in the game: command_usa_door.py.
from buildings.barracks_usa import boards
from buildings.command_usa_parts import *

REPLACES = {s: [f'abbtcmdhq_{k}{n}'.rstrip('_') for n in ('', 's', 'n', 'ns')] for s, k in (('whole', ''), ('damaged', 'd'), ('ruin', 'e'))}
HIDDEN = {'whole': 'BUILDING FENCE GIRDERS OBJECT17 OBJECT22 PLANE01', 'damaged': 'BUILDING FENCE OBJECT17 OBJECT22 PLANE01', 'ruin': 'BUILDING FENCE OBJECT17 OBJECT22 PLANE01'}   # beside all that is solid
HANGAR, STEEL, DARKSTEEL, PORTAL, GREEN, YELLOW = rgb(138, 141, 142), rgb(150, 154, 152), rgb(66, 72, 70), rgb(140, 146, 130), rgb(52, 74, 62), rgb(226, 184, 74)
X0, X1, Y0, Y1, MID = -43.4, 28.8, -30.4, 10.2, -10.1                    # the hall
AXIS, BACK, FRONT = 34.1, -38., .2                                        # the hangar: its middle, where its tube begins and ends
PLATE = [(-54, -65), (42, -65), (42, -38), (54.4, -38), (54.4, 16.5), (42, 16.5), (42, 65), (-54, 65)]


# What it has suffered. bent: the line over which hall and roof are broken, and how deep they lie there; fans: where the game's bones lie then; lost: plates of the shoulders that are gone, (side, where they began)
SEAMS = [-40.7, -30.8, -22.5, -14.2, -5.9, 2.4, 10.7, 19, 26.7]
SUFFERED = {
    'whole': dict(fans=[('FAN01', (-9.89, -4.83, 28.08), (0, 0, 1)), ('FAN03', (-23.74, -4.83, 28.08), (0, 0, 1))]),
    'damaged': dict(bent=bent_over((X0, X1), (Y0, Y1), (-25.5, 17.2), (8, 8), more=.33), lost=[], fans=[('FAN01', (-8.98, -5.09, 19.78), (.33, -.09, .94)), ('FAN03', (-22.85, -5.14, 23.54), (.33, -.12, .94))]),
    'ruin': dict(bent=bent_over((X0, X1), (Y0, Y1), (-25.5, 17.2), (12, 12.6), rear=(0, 13.6), more=.27), lost=[(1, -14.2), (-1, 10.7)], fans=[('FAN01', (-10.5, -4.11, 12.7), (-.22, .27, .94)), ('FAN03', (-23.38, -1.41, 12.12), (.13, .35, .93))])}
FLAG = {'whole': ((0, 0, 1), [(14.48, 57.59, 46.38), (19.03, 57.73, 45.09), (22.93, 56.9, 44.43), (26.4, 54.9, 44.4)]), 'damaged': ((0, .18, .98), [(14.48, 65.55, 45.97), (19.03, 65.45, 44.68), (22.93, 64.51, 44.18), (26.2, 62, 44.5)]), 'ruin': ((0, .67, .74), [(14.57, 82.66, 35.44), (16.98, 84.66, 31.9), (19.83, 86.29, 29.54), (23.2, 87.1, 28.8)])}     # up along its pole; the game's bones, and where the cloth ends
# Where it has burnt, (x, y, z, radius, how far the soot is drawn up); and where shells have torn the yard, (x, y, radius), and its edge
FIRES = {'whole': [],
         'damaged': [(16, 11, 7, 6.5, 1.7), (4, -4, 14, 5.5, 1), (-11, -15, 14, 5, 1), (-24, -31, 8, 6.5, 1.8), (30, 7.6, 2, 4.6, 2.6), (34, -20, 5, 3.4, 2.6), (-15, 27.5, 18, 6.6, 1.2), (1, 46.5, 13, 5.6, 1.5), (4, 19.4, 5, 4, 2.6), (-30, 50, 3, 5, 2.4), (-42, -50, 9, 7.5, 1.8), (-15, -50, 16, 5, 1), (-23, -56, 3, 4.6, 2.6), (-8.4, -33, 2, 5.5, 2.4), (-9, -54, 3, 4.5, 2.6), (22, -39, 2, 4.6, 1.8), (50.4, -31.5, 3, 4.1, 1.6), (33.4, -7, 12, 5.5, 1.5), (-37, 45, 13, 5, 1.6), (-8, 50, 5, 4.4, 2.4), (-44, 34, 6, 6, 2),
                     (41, 60, 1, 7, 1), (54, 13, 1, 5.5, 1), (-50, 47, 1, 8, 1), (-3, -60, 1, 7, 1)],
         'ruin': [(14, 11, 5, 9, 1.6), (3, -5, 8, 7.5, 1), (-14, -16, 9, 6, 1), (-24, -31, 5, 9, 1.8), (-38, 6, 4, 8, 1.6), (30, 6, 3, 6, 2.4), (34, -20, 6, 4.4, 2.6), (-11, 27, 18, 8.4, 1.1), (3, 42, 13, 7.4, 1.5), (4, 19, 4, 6, 2.6), (33.4, -6, 11, 7, 1.5), (-44, 34, 6, 8, 2), (-32, 49.6, 3, 6, 2.6), (-16, -37, 9, 8, 1), (-5, -56, 2, 6.4, 1.6), (-42, -46, 6, 7, 1.8), (22, -40, 2, 6.5, 1.8), (49.6, -32.4, 4, 5.3, 1.6), (34, -50, 6, 6, 1.5),
                  (41, 61, 1, 9, 1), (54, 14, 1, 7, 1), (-50, 48, 1, 10, 1), (-2, -61, 1, 8, 1), (-45, -12, 3, 7.5, 2), (12, 38, 1, 7, 1)]}
CRATERS = {'whole': [], 'damaged': [(32.5, 28.5, 3.7), (30, 56.4, 3.1), (47.6, 5.4, 2.8)], 'ruin': [(33, 29, 4.5), (29.5, 56.4, 3.8), (47.4, 4.6, 3.5)]}
BROKEN_EDGE = {'whole': [], 'damaged': [(42, 44, 4.2)], 'ruin': [(42, 43, 5.6), (54.4, -4, 4.6), (2, 65, 5)]}


# ---------------------------------------------------------------- paint
def wall(c): boards(c); c.col = c.col * V(.99, .98, .98); joints(c, (8.4, c.t, 0), dark=.16, wide=.2)
def shoulder(c, worn=0): metal(SILVER * (1 - .2 * worn))(c); seam = ((c.x - 2.4) % 8.3) / 8.3; joints(c, (8.3, c.x, 2.4), dark=.42, wide=.24); c.col = c.col * (1.06 - .12 * seam - .1 * step(21.5, 18.5, c.z))[:, None]; worn and streaks(c, 26, .5, rgb(92, 76, 58), 30., 6)
def lattice(c):
    """What stands round the sunken roof: a girder of steel, dark behind it"""
    q = np.where(np.abs(c.N[:, 0]) > .5, c.y, c.x); up = (c.z - 22.9) / 2; bar = np.minimum(np.abs(np.abs((q / 4.6) % 1 - .5) * 2 - np.clip(up, 0, 1)) * 2.1, np.abs(up) * 2); inner = np.abs(c.N[:, 2]) < .5; c.lay(c.all, SILVER * .93); c.lay(inner * step(.35, .55, bar) * (c.z < 24.9), DARKSTEEL * .9); c.rough[:] = .6
def roofing(c): concrete(WELL * .99, None, seed=4)(c); c.lies -= .12 * (c.N[:, 2] > .9); n = np.floor(c.y / 7); joints(c, (7, c.y, 0), (12, c.x + 5 * (n % 2), 0), dark=.3, wide=.3); c.col = c.col * (.93 + .14 * men.noise(np.c_[np.floor((c.x + 5 * (n % 2)) / 12 + .5), n, n * 0], 1.37, 4))[:, None]
def grating(c): c.lay(c.all, rgb(96, 108, 98)); c.lay(.75 * (np.abs(c.N[:, 2]) > .8) * step(.3, .6, ridges(c.x, 1.9)) * step(.3, .6, ridges(c.y, 1.45)), DARK)
def tube_(c):
    """The steel of the hangar, and on its outer side the large shield. Both are painted where they were before the steel was dented: c.u is its place along X, c.v the number of the line along the tube"""
    metal(HANGAR)(c); joints(c, (7.6, c.u, .2), dark=.34, wide=.26); a = (c.v - 1) / 20 * np.pi * 13; c.lay(.22 * step(3.4, 1.2, c.v), rgb(104, 88, 66)); badge(c, (a < 20) * (c.v > 1), (c.u + 18.4) / 2.05, (a - 9.2) / 2.05)
def steel(c): metal(STEEL)(c)
def girder(c, s):
    """On the inner side of a shoulder: the same girder"""
    k = (c.N[:, 1] * s < -.8); old = c.col.copy(); lattice(c); c.col = mix(old, c.col, 1. * k)
def line(c, mask, k=.95): c.lay(k * mask * (1 - .38 * step(.52, .68, cloud(c.P, .45, 9, 2))), YELLOW); c.lies -= .55 * mask
def plates(c, on, size, at, seed, tone=.13, dark=.34):
    """Plates of unlike size: a field of `size` is one plate, or cut in two along it or across"""
    v = (c.y - at[1]) / size[1]; j = np.floor(v); u = (c.x - at[0]) / size[0] + .37 * (j % 2); i = np.floor(u); a, b = (u - i) * size[0], (v - j) * size[1]; kind, cut, *_ = chance(np.c_[i, j, i * 0], seed); p, q = a - size[0] * (.34 + .32 * cut), b - size[1] * (.34 + .32 * cut); along_, across = kind < .42, (kind >= .42) & (kind < .84)
    d = np.minimum.reduce([a, size[0] - a, b, size[1] - b, np.where(along_, np.abs(p), 9), np.where(across, np.abs(q), 9)]); k = chance(np.c_[2 * i + along_ * (p > 0), 2 * j + across * (q > 0), i * 0 + 7], seed)[0]; c.col = c.col * (1 - on * (dark * np.exp(-(d / .2) ** 2) + tone * (k - .35)))[:, None]
WALLED = [(-45.2, 35, -32.2, 12), (-43.3, 5.2, 17, 51), (-41.5, -8.6, -55, -30), (20, 40, -58.4, -39.6), (43, 52, -34, -21)]
def paving(c):
    """Worn plates of unlike size; a darker drive from the hangar with an orange line on either side and the marks of tyres; a walk to the front with three black stars; lines round the radar's pit, and a frame beside the hangar"""
    concrete(SAND, None, seed=6)(c); x, y = c.x, c.y; drive, walk = band(23.4, 44.8, y, .3) * (x > -1), band(-17.5, -2.7, y, .3) * (x > 26); c.lay(.9 * drive, rgb(154, 145, 129)); c.lay(.6 * walk, STONE * 1.08); rest = (1 - drive) * (1 - walk); plates(c, rest, (18, 13), (-54, -65), 5); plates(c, drive, (15, 7.15), (-1, 23.4), 8, .2); joints(c, (8, np.where(walk > .5, x, 4.), 0), (7.15, np.where(walk > .5, y, 3.57), 23.4), dark=.28, wide=.22)
    c.lay(.2 * step(.5, .68, cloud(c.P, .07, 15, 3)), rgb(112, 96, 74)); turn = y + .011 * np.maximum(x - 8, 0) ** 2; way = lambda q, at, wide: np.exp(-(np.abs(np.abs(q - at) - 3.7) / wide) ** 2); grain = .45 + .55 * step(.34, .6, cloud(c.P * V(.22, 1.6, 1), .6, 4, 2)); tyres = (x > -2) * np.maximum(way(y, 34.1, 1.), .75 * (y > 14) * way(turn, 33, .9)) * grain; c.lay(.62 * tyres, rgb(42, 38, 34)); c.lay(.3 * drive * step(.52, .7, cloud(c.P * V(.16, 1, 1), .5, 31, 3)), rgb(66, 58, 50))
    for u, v, r in ((21, 35.4, 2.6), (34, 31, 1.7), (10, 31.8, 1.5), (-9.5, 57, 2.1), (-31, 58.4, 1.5), (45.6, 2.5, 1.6), (4, -46, 2.2)): c.lay(.6 * step(1.05, .5, np.hypot(x - u, (y - v) * 1.25) / r + .9 * (cloud(c.P, .55, 3, 2) - .5)), rgb(46, 41, 37))
    line(c, np.maximum(band(21.4, 23, y, .12), band(45.2, 46.8, y, .12)) * (x > 7) * (x < 40.6) * step(.03, -.03, ((x - 7) % 18.4 - 12.6) / 12))
    for i in range(3): c.lay(.95 * step(.12, -.12, star(y + 10.1 - 5 * (i - 1), 48.2 - x, 2.45)), rgb(30, 28, 26))
    c.lies -= .5 * band(-20, 0, y, 2) * step(41, 43, x) + .24 * band(53, 61.8, y, .6) * band(-36, 0, x, 1)
    pit = np.maximum(np.abs(x - 29.9) - 9.9, np.abs(y + 49) - 9.5); around = band(1.4, 3.4, pit, .1) * (x < 41.4); slash = step(.42, .5, np.abs(((x + y) / 4.4) % 1 - .5) * 2); line(c, around * slash)
    bay = np.maximum(np.abs(x + 18.5) - 15.5, np.abs(y - 57.4) - 4); line(c, np.maximum(band(-.6, .6, bay, .12), band(-27.4, -26.2, x, .12) * (bay < 0)))
    # In winter: deep at the foot of walls and fence, thin where one walks, none where wheels go
    near = np.minimum.reduce([np.hypot(np.maximum(np.abs(x - (a + e) / 2) - (e - a) / 2, 0), np.maximum(np.abs(y - (f + g) / 2) - (g - f) / 2, 0)) for a, e, f, g in WALLED] + [np.abs(x + 53), np.where(x < 4, 64 - y, 99), np.where(x < -24, y + 64, 99)]); c.lies -= .04 + .26 * step(3, 10, near + 12 * (cloud(c.P, .055, 4, 2) - .5)) + .7 * tyres + .1 * drive + .15 * walk
def inside(c): c.lay(c.all, rgb(96, 92, 84)); joints(c, (8.9, c.x, .1), dark=.3); c.glow = c.glow + LAMP * (.16 + .5 * band(5.2, 7.4, np.abs(c.y - AXIS), .3) * (c.z > 14))[:, None]


# ---------------------------------------------------------------- pieces
ACROSS = lambda x, s=1: put((x, AXIS, 0), np.array([[0, 0, s], [s, 0, 0], [0, 1, 0.]]))   # the plane that looks along X

def arch(b, x, out, in_, foot, paint, part=(0, 1), n=16, **k):
    """A round rib from x[0] to x[1] over the hangar. out, in_: half its width and its height above `foot`, outside and inside. part: from where to where it still stands."""
    a = np.linspace(part[0] * np.pi, part[1] * np.pi, max(2, round(n * (part[1] - part[0])) + 1)); b.add(solid([[(p, AXIS + math.cos(t) * w, foot + math.sin(t) * h) for p, (w, h) in ((x[0], in_), (x[0], out), (x[1], out), (x[1], in_))] for t in a], EDGE), paint, **k)
def beam(b, a, e, wide, high, paint, **k): b.bar(a, e, [(-wide / 2, 0), (wide / 2, 0), (wide / 2, high), (-wide / 2, high)], paint, **k)
def aerial(b, at, top, r=.42):
    """Slender, in two lengths"""
    x, y, z = at; pale = rgb(176, 178, 172); b.round([(0, r * 2), (1, r * 2), (1.6, r)], put(at, UP), DARKSTEEL, 8, w=.1, fine=.6); b.tube([(x, y, z), (x, y, z + (top - z) * .55)], r, pale, 6, fine=.4); b.tube([(x, y, z + (top - z) * .55), (x, y, top)], [r * .6, r * .4], pale, 5, fine=.4)
def tilt(xa, za, xb, zb, z): return put((xa, 0, za), turned(('y', -math.degrees(math.atan2(zb - za, xb - xa))))) @ put((-xa, 0, -z))      # what lay level at the height z lies between these two places now
def upon(at, axis, z):
    """What stood upright over x = y = 0 stands on this axis now; `at` is where its height z comes to lie."""
    c = unit(V(*axis)); a = unit(np.cross(V(0, 1, 0), c)); return put(at, np.stack([a, np.cross(c, a), c], 1)) @ put((0, 0, -z))
def strewn(b, at, r, n, high=0., paint=None, size=(1.1, 3.), seed=1):
    """What has fallen down: a low heap, and pieces on and round it"""
    if high: b.heap(at, r, high, rgb(138, 130, 112), seed=seed, n=9)
    b.chunks(at, r, round(n * .33), size, paint if paint is not None else plaster(WALL * .92), high=high, seed=seed + 9)


def hall(b, state):
    hurt, ruin = state != 'whole', state == 'ruin'; it = SUFFERED[state]; bent = it.get('bent'); level = (lambda x, y: bent.frame(x, y)) if hurt else lambda x, y: None; pale = rgb(206, 200, 180); since = len(b.pieces); g = np.random.default_rng(4)
    strip = lambda side, x: window(side, x - X0 if side == 0 else X1 - x, 5.6, 9.6, 13, (3, 1), False, frame=.45)
    bites = {'whole': [], 'damaged': [(14.5, Y1, 7.5, 4.5), (-25, Y0, 7.5, 6)], 'ruin': [(13, Y1, 11, 3), (-36, Y1, 9, 8), (-22, Y0, 13, 3), (X0, -4, 9, 9)]}[state]
    b.walls(box(X0, X1, Y0, Y1), (-.5, 17.6 - .7 * hurt), 1.2, [strip(0, x) for x in (-.4, 8, 16.4, 23.9)] + [strip(2, x) for x in (-38.4, -8.6, .5, 9.6, 18.7)] + [window(3, y, 5.6, 9.6, 13, (3, 1), False, frame=.45) for y in (7, 33.6)] + [door(3, 20.3, 5, 1, 9, GREEN, 'double')], bites, paint=wall, trim=pale, inside=rgb(104, 94, 78))
    # The strip of the army's colour, a ledge all round, and the shoulders above it. Where it is hit: in plates that have come apart, from both sides down to the one line over which all of it is broken
    ledge = [(17.2, 17), (20.6, 17), (20.6, 18), (18.2, 19.1), (17.2, 19.1)]; round_ = [(10.3, 21.5), (10.3, 25.1), (12.9, 24.8), (15.3, 23.8), (17, 22.2), (17.9, 20.2), (18.1, 18), (16, 18)]; still = lambda x: lambda y: x; near = lambda e: lambda y: bent.line(y) + e
    def long(a, e, outline, s, paint, up=(0, 0)): b.add(solid([[(x(MID + s * q), MID + s * q, z + k) for q, z in outline] for x, k in zip((a, e), up)], EDGE), paint)
    for s in (1, -1):
        coat = lambda c, s=s: (shoulder(c, hurt), girder(c, s))
        if not hurt: long(still(SEAMS[0]), still(SEAMS[-1]), round_, s, coat); long(still(X0 - .3), still(X1 + .3), ledge, s, army); continue
        fold = bent.line(MID + s * 14); behind, before = [still(x) for x in SEAMS if x < fold - 4.5] + [near(-.7)], [near(.7)] + [still(x) for x in SEAMS if x > fold + 4.5]; begins = [x(MID + s * 14) for x in behind[:-1] + before[:-1]]
        for i, (a, e) in enumerate([*zip(behind, behind[1:]), *zip(before, before[1:])]):
            if any(k == s and abs(x - begins[i]) < 3 for k, x in it['lost']): continue
            k = g.uniform(-.28, .28, 2) * (1 + ruin); long(lambda y, a=a: a(y) + .12, lambda y, e=e: e(y) - .12, round_, s, coat, (k[0] + 1.3 * (a is before[0]), k[1] - .2 * (e is behind[-1])))
        gap = 2.6 * ruin; long(still(X0 - .3), near(-.3 - gap), ledge, s, army); long(near(.3 + gap), still(X1 + .3), ledge, s, army, (.5, 0))
    for x, s in ((X0, -1), (X1, 1)): b.add(solid([[(x + s * q, y, z) for q, z in ((-.3, 17), (-.3, 19.1), (.45, 19.1), (.45, 17))] for y in (MID - 20.5, MID + 20.5)], .15), army)
    # The flat roof between them, whole or as two plates that lie on each other at that line
    y0, y1 = MID - 10.6, MID + 10.6; M = put((0, 0, 22.7)); torn_edge = lambda c: (roofing(c), c.lay(.75 * hurt * np.exp(-(c.edge / .55) ** 2) * (np.abs(c.y - MID) < 10.2), WALL * .8))
    if not hurt: b.add([panel(M, box(-41.6, 26.3, y0, y1))], roofing)
    else:
        ragged_ = [(y, g.uniform(-.8, .8)) for y in np.linspace(y0, y1, 9)]; holes = {'damaged': [(8.5, -7.5, (5.4, 4), 3)], 'ruin': [(12, -9, (6.4, 5), 3), (-30, -8, (5, 4), 6)]}[state]
        for plan, up, mine in (([(-41.6, y0)] + [(bent.line(y) - .6 + e, y) for y, e in ragged_] + [(-41.6, y1)], 0, [h for h in holes if h[0] < 0]), ([(26.3, y0), (26.3, y1)] + [(bent.line(y) + .1 + e * 1.3, y) for y, e in ragged_[::-1]], .9, [h for h in holes if h[0] > 0])):
            F = put((0, 0, 22.7 + up)); cuts = [ragged(x, y, r, n, 12) for x, y, r, n in mine]; b.add([panel(F, plan, cuts), rim(F, plan, 1.3)] + [rim(F, h, 1.3, False) for h in cuts], torn_edge)
    duct, k = lambda c: (metal(STEEL * .9)(c), joints(c, (4.3, c.x, 0), dark=.45, wide=.25)), -10.7
    for a, e in [(-28.5, 8.5)] if not hurt else [(-28.5, k - .6), (k + .8, 2.4)]: b.add(solid([box(a, e, -17.8, -14.8) @ np.eye(2, 3) + (0, 0, z) for z in (22, 25.3)], EDGE), duct)
    for x in (-41, 26.4): b.add(solid([box(x - .7, x + .7, y0 + .2, y1 - .2) @ np.eye(2, 3) + (0, 0, z) for z in (19, 25.1)], EDGE), lattice)
    if hurt: bent.take(b, since)
    # The foot, which still stands; what stood on the roof lies with the plate below it
    foot = concrete(FOOT, (11, 9), 5); b.walls([(30.8, 1), (30.8, 12), (-45.2, 12), (-45.2, -32.2), (30.8, -32.2), (30.8, -21)], (-2.5, 4.3 if not ruin else 3.2), 2.6, closed=False, lean=.9, paint=foot)
    for y in ((-2.4, 5.5), (-25.7, -17.8)): b.stack(box(29, 36.3, *y), [(-1, 0), (4.2, .9)], foot)
    case = lambda c: (metal(STEEL)(c), joints(c, (3.1, c.t, 0), dark=.35), c.lay((c.LN[:, 2] > .8) * step(.1, -.1, np.maximum(np.abs(c.a) - 3.4, np.abs(c.b) - 3.9)), rgb(70, 52, 40)), c.lay((c.LN[:, 0] < -.5) * band(-1.6, 2.3, c.c) * (.3 + .5 * ridges(c.c, 1.25)), DARK))
    b.on('body', lean=level(-32.6, -14.9)); b.box((-37.2, -28), (-20, -9.8), (22, 28.3), case); aerial(b, (-31.1, -13.4, 28.2), 52); aerial(b, (-33.7, -18.4, 28.2), 42.4); b.on('body', lean=level(18, -6.1)); ruin or b.vent((18 + 3 * hurt, -6.1, 22.7), (4.6, 4.6, 1.6), 0, steel)
    b.on('body', lean=level(-9.3, -14)); ruin or aerial(b, (-9.3, -14, 22.8), 42.5); b.on('body')
    for name, at, axis in it['fans']: b.on('body', lean=upon(at, axis, 27.8)); b.stack([(3.7 * math.cos(a), 3.7 * math.sin(a)) for a in np.radians(np.arange(8) * 45 + 22.5)], [(21 if hurt else 22, 0), (26.7, 0)], metal(SILVER * .96)); b.fan((0, 0, 26.7), 3.1, name, metal(SILVER * .96), high=1.7)
    b.on('body', lean=put((26, MID, 0), turned(('y', 4), ('x', -3))) @ put((-26, -MID, 0)) if ruin else None)
    # The front: a portal of steel with round shoulders, between concrete feet
    nose = [(s * y, z) for s, r in ((1, 1), (-1, -1)) for y, z in ((13.7, -1), (13.7, 18.6), (13, 20.6), (11.2, 22), (8.4, 22.7))[::r]]
    def portal(c): metal(PORTAL)(c); joints(c, (6.5, c.z, .6), dark=.25); top = c.N[:, 2] > .9; c.lay(top, SAND * .95); [c.lay(top * step(.1, -.1, np.maximum(np.abs(c.x - 29.6), np.abs(c.y - MID - q)) - 1), DARK) for q in (-5, 0, 5)]
    def doors(c):
        """Two leaves of dark glass in green steel, a yellow threshold. By night they are shut: only a narrow gleam where they meet"""
        y, z = c.y - MID, c.z - 1; u = y % 7.5; glass(c, u, z, 7.5, 15, (2, 4), False); c.lay(.3 * c.all, GREEN if not hurt else DARK); post = np.minimum(np.minimum(u, 7.5 - u), np.minimum(z, 15 - z)); c.lay(step(1.1, .9, post), GREEN * 1.3); c.glow = c.glow + LAMP * ((not hurt) * .55 * step(.34, .16, np.abs(y)) * band(1.6, 14, z, .4))[:, None]; c.lay(step(1.3, 1.1, z), YELLOW * .9); c.lay(step(.2, .1, np.abs(y)), DARK)
    def slit(c): on = c.LN[:, 0] > .5; c.lay(c.all, rgb(128, 126, 96)); c.glow = c.glow + rgb(250, 232, 130) * (1. * on)[:, None]; c.lies -= 1
    b.bar((26.2, MID, 0), (32.9, MID, 0), nose, portal); b.add([panel(put((32.95, MID, 1)) @ put((0, -AXIS, 0)) @ ACROSS(0), [(-7.5, 0), (7.5, 0), (7.5, 15), (-7.5, 15)])], doors)
    for s in (1, -1): b.box((32.6, 34), sorted((MID + s * 7.4, MID + s * 9.2)), (0, 17.4), portal); [b.box((32.7, 33.2), sorted((MID + s * 10.1, MID + s * 12.9)), (z, z + 3), DARKSTEEL, w=.1, fine=.6) for z in (8.5, 12.6)]; b.share(solid([[(x, y, z) for y, z in ((-1.15, -.72), (1.15, .1), (1.15, .7), (-1.15, -.12))] for x in (0, .35)], .06), slit, [put((33.1, MID + s * 11.5, z + k)) for z in (10, 14.1) for k in (-.92, .02, .96)], fine=4)
    b.box((32.6, 35.2), (MID - 9.2, MID + 9.2), (15.8, 17.6), portal); b.box((33, 35.4), (MID - 7.4, MID + 7.4), (0, 1.5), concrete(STONE, None)); b.on('body')
    if hurt:                                                             # inside: a dark floor, what fell down, bent steel at the torn edges
        b.floor(box(X0 + 1, 28, Y0 + 1, Y1 - 1), 1.2, fine=.4); strewn(b, (8, -7, 1), (12, 10) if ruin else (8, 7), 22 if ruin else 11, 3, concrete(WELL * 1.3, None), (1.6, 4)); strewn(b, (13.5, 14, 1), (8, 3.6) if ruin else (6, 2.6), 20 if ruin else 11, 2.2 if ruin else 1.4, seed=2)
        b.bent([(11, Y1, 8), (19, Y1, 9), (8, -4, 13), (13, -10, 13)] if not ruin else [(6, Y1, 5), (20, Y1, 7), (12, -4, 11), (17, -12, 12), (-30, -4, 8), (-22, Y0, 6), (-12, 6, 8)], 2, 3.6)
        for x, y in ((14.9, 7.4), (-25.5, -28), (4, -3.5)): b.bent([tuple(bent.go((x, y, 21.5)))], 3, 3.2)
    if ruin:                                                             # two plates of the shoulders that came off: one on the yard, one on the roof
        fallen = lambda at, *t: b.bar((-4, 0, 0), (4, 0, 0), [(q - 14.5, z - 21.5) for q, z in round_[1:-1]] + [(1.6, -2.6), (-4, 2.4)], lambda c: shoulder(c, 1), at=put(at, turned(*t))); fallen((-8, 16.4, 2.4), ('x', -28), ('z', 12)); fallen((20, -37, 2.2), ('x', 150), ('z', -16))

def hangar(b, state):
    hurt, ruin = state != 'whole', state == 'ruin'; holes = {'whole': [], 'damaged': [(-16, 28.5, 19, 5.6), (-.5, 46, 15, 3.6)], 'ruin': [(-15, 31.3, 18.6, 9.2), (-.5, 41, 19, 7.2), (-34, 42, 18, 5)]}[state]; dents = {'whole': [], 'damaged': [(-16, 31, 11, 3.2), (-2, 44, 7, 1.6)], 'ruin': [(-14, 28.5, 11, 6.5), (-1, 40, 9, 4.5)]}[state]
    a = np.linspace(0, np.pi, 21); stone, pale = concrete(SAND * 1.02, None, 12, 6), concrete(SAND * 1.06, None); tube = lambda r, h, foot: [(r, 0.)] + [(math.cos(t) * r, foot + math.sin(t) * h) for t in a] + [(-r, 0.)]; line_ = tube(14, 11.4, 9.8)
    def skin(x, i):
        y, z = line_[i]; y += AXIS; k = sum(d * math.exp(-((x - u) ** 2 + (y - v) ** 2) / r ** 2) for u, v, r, d in dents) * min(1, max(0, z - 4) / 8); return V(x, AXIS + (y - AXIS) * (1 - .02 * k), z - k)
    torn(b, [BACK, FRONT + .5] if not hurt else np.linspace(BACK, FRONT + .5, 18), range(len(line_)), skin, holes, tube_, inside, (AXIS, 8)); b.add([panel(ACROSS(BACK - 1.9), tube(13.4, 11, 9.8))], inside, fine=.5); b.floor(box(BACK - 2, 1, AXIS - 13, AXIS + 13), 1.06, lambda c: (c.lay(c.all, rgb(104, 100, 92) * (.45 if hurt else 1)), line(c, band(.3, .8, np.abs(np.abs(c.y - AXIS) - 9), .1), .3 if hurt else .75)), fine=.5)
    b.add([panel(ACROSS(-41.6, -1), tube(13.8, 10.2, 11.6))], lambda c: (metal(HANGAR * .72)(c), joints(c, (2.6, c.z, 0), (9, c.y, AXIS), dark=.25)))
    for x, left in (((-43, -37.8), {'whole': [(0, 1)], 'damaged': [(0, .52), (.7, 1)], 'ruin': [(0, .3), (.52, 1)]}[state]), ((-.2, 5), [(0, 1)] if not ruin else [(0, .22), (.5, 1)])): [arch(b, x, (16.1, 10.8), (13.5, 9.6), 12, pale, part, 16 if not ruin else 12) for part in left]
    for x in ((-43.3, -37.6), (-.4, 5.2)):
        for s in (1, -1): b.box(x, sorted((AXIS + s * 12.9, AXIS + s * 17)), (-1, 12.3), stone, top=.25)
    for y in (AXIS - 15.9, AXIS + 13.3): b.box((BACK, FRONT), (y, y + 2.6), (-1, 3.4), concrete(FOOT, (11, 9), 5), top=.5)
    # The walkway along its ridge
    rail = SILVER * .9; y = AXIS - 2.1
    for xa, za, xb, zb in {'whole': [(-43.2, 23.3, 4.9, 23.3)], 'damaged': [(-43.2, 23.3, -22, 21.2), (-10.5, 21.8, 4.9, 23.3)], 'ruin': [(-43.2, 23.3, -25, 17), (-9, 14.2, 2, 20.6)]}[state]:
        b.on('body', lean=tilt(xa, za, xb, zb, 23.3) if hurt else None); b.box((xa, xb), (AXIS - 2.3, AXIS + 2.3), (21, 23.3), grating); b.railing([(xa + .2, y, 23.2), (xb - .2, y, 23.2)], 5, 9.5, rail, .34); [b.railing([(x, y, 23.2), (x, AXIS + 2.1, 23.2)], 5, 9, rail, .34) for x in (xa + .2, xb - .2) if not -40 < x < 4]
    b.on('body')
    if hurt: strewn(b, (-17, 29.5, 1), 9 if ruin else 6, 18 if ruin else 8, 2.2, metal(HANGAR * .9), (1.6, 4.4), 3); b.bent([(-16, 24, 16), (-20, 31, 19)] + [(-3, 46, 15), (-8, 40, 19), (1, 44, 16), (-27, 30, 17)] * ruin, 3, 3.6)
    if ruin: strewn(b, (7, 42, 1), (7, 5), 16, 2, pale, (1.6, 4), 4); b.add(solid([[(p, math.cos(t) * w, math.sin(t) * h) for p, (w, h) in ((0, (13.5, 9.6)), (0, (16.1, 10.8)), (5.2, (16.1, 10.8)), (5.2, (13.5, 9.6)))] for t in np.linspace(.25 * np.pi, .45 * np.pi, 4)], EDGE), pale, put((5, 33, -5), turned(('x', -24), ('y', 12), ('z', 18))))

def block(b, state):
    """The flat block behind, with its two sheds, the shield, and the tallest aerials. In the ruin its walls are pressed down towards the hall, and its roof lies on them as one large slab, aslant, with the sheds still on it"""
    hurt, ruin = state != 'whole', state == 'ruin'; plan = box(-41.5, -8.6, -55, -30); since = len(b.pieces); bites = {'whole': [], 'damaged': [(-41.5, -50, 8, 10)], 'ruin': [(-8.6, -55, 7.5, 3), (-41.5, -34, 9, 7)]}[state]; holes = {'whole': [], 'damaged': [ragged(-15.5, -50, (4.4, 2.9), 5)], 'ruin': [ragged(-15, -47.5, (4.6, 3.4), 6)]}[state]
    b.walls(plan, (-.5, 17.4 - ruin), 1.2, [window(1, y, 4.2, 9.6, 13.4, (2, 1), not ruin, frame=.5) for y in (6.5, 14.5)] + [window(0, 6, 4.2, 9.6, 13.4, (2, 1), False, frame=.5), door(0, 13, 4, 1, 8.6, GREEN)], bites, paint=wall, trim=rgb(226, 222, 206), inside=rgb(104, 94, 78))
    if ruin: Sunk(lambda x, y: np.maximum(.44 * (y + 55) + .1 * (x + 41.5), 0), 17.4).take(b, since)
    slab_ = put((-41.5, -55.3, 17.6), turned(('x', -23.7), ('y', 5.7))) @ put((41.5, 55.3, -17)) if ruin else np.eye(4); b.on('body', lean=slab_)
    b.roof(box(-41.5, -8.6, -55, -30.6), 17, .9, 1, bites=bites if not ruin else [(-8.6, -55, 6)], holes=holes, paint=lambda c: (roofing(c), c.lay(.7 * hurt * np.exp(-(c.edge / .5) ** 2), WALL * .85)), edge=concrete(SAND * (1.3 if ruin else 1.08), None))
    if ruin: b.add([panel(put((0, 0, 15.9)), box(-41, -9.4, -54.6, -31), back=True)], WELL, fine=.4)
    slats = lambda x, y: lambda c: (metal(STEEL * .78)(c), c.lay((np.abs(c.LN[:, 2]) < .5) * band(-2.4, 2.7, c.c, .1) * (.3 + .5 * ridges(c.c, 1.25)), DARK), c.lay((c.LN[:, 2] > .9) * (x > 9) * step(.1, -.1, np.maximum(np.abs(c.a) - 3.4, np.abs(c.b - .4) - .8)), DARK))
    b.box((-30.3, -22), (-45.4, -33.7), (16.5, 24.4), slats(8, 11)); hurt and b.on('body', lean=slab_ @ put((-26.1, -40.4, 24.5), turned(('x', 16), ('y', -12))) @ put((26.1, 40.4, -24.5))); aerial(b, (-26.1, -40.4, 24.5), 50.8 if not ruin else 41); hurt or aerial(b, (-26.1, -36.9, 24.5), 42.6)
    b.on('body', lean=slab_ @ put((-13.5, -37.5, 17), turned(('z', 14))) @ put((16, 39.6, -17)) if ruin else None); b.box((-22.2, -10.8), (-43.6, -35.6), (16.5, 21.8), slats(11, 8))
    sign = lambda c: (c.lay(c.all, IRON), badge(c, np.abs(c.LN[:, 1]) > .5, c.a / 1.28, c.c / 1.28)); arc = [(x, 3.9 - .35 * abs(x) ** .5 + .12) for x in np.linspace(-3.7, 3.7, 9)]; rim_ = np.array(arc[::-1] + [(-3.7, .16)] + [(0, -5.3)] + [(3.7, .16)]) * 1.28      # the shield is a plate of its own shape
    b.on('body', lean=put((-21, -56.2, 8.2), turned(('x', 9), ('y', -17))) if ruin else put((-17, -55.5, 9.6))); b.add(solid([np.c_[rim_[:, 0], np.full(len(rim_), y), rim_[:, 1]] for y in (-.3, .3)], .12), sign, fine=1.5); b.on('body')
    if hurt: b.floor(box(-40, -10, -54, -31.5), 1.2, fine=.4); strewn(b, (-44, -48, 1), (5, 6), 14, 1.8, seed=5); strewn(b, (-15.5, -50, .8), 5, 9, 2.4, concrete(WELL * 1.3, None), (1.6, 4), 6)
    if ruin: strewn(b, (-5, -54, 1), (6, 6), 24, 2.4, seed=7); strewn(b, (-41, -32, 1), (4, 5), 14, 2, seed=14); b.bent([(-13, -55, 10), (-9, -49, 9), (-41, -36, 7), (-9, -31, 6)], 4, 4)

def make(state='whole'):
    hurt, ruin = state != 'whole', state == 'ruin'; b = Building(wall, state, HIDDEN[state].split(), pages=2); b.soot = [(x, y, z, r * 1.5) for x, y, z, r, _ in FIRES[state]]; b.look |= {'whole': dict(bright=.9), 'damaged': dict(bright=.97, dusty=.4), 'ruin': dict(bright=.94, dusty=.5)}[state]
    ground = lambda c: (paving(c), blasts(c, CRATERS[state])); b.slab(PLATE, 1, 3, paving, fine=.8) if not hurt else plate(b, PLATE, 1, CRATERS[state], ground, BROKEN_EDGE[state], fine=.8); hall(b, state); hangar(b, state); block(b, state); iron, stone = DARK * 1.5, concrete(SAND * 1.05, None, 7)
    # Between hall and hangar; the iron stair over the shoulder
    b.box((-32, -21.5), (9, 21), (-1, 14.6), lambda c: (metal(SILVER * .95)(c), joints(c, (5.2, c.t, 0), dark=.35), c.lay(band(8.5, 12.5, c.z) * band(-20.6, -12, -c.y) * (.5 + .4 * ridges(c.z, 1.3)), rgb(96, 62, 44)))); b.box((-32.4, -21.1), (9, 21.4), (14.4, 15.8), grating, at=[put((0, 0, -3), turned(('x', -9)))] if ruin else None)
    for a, e in (((-16, 12.4, 1), (-16, 12.4, 18.2)), ((-16, 12.4, 18.2), (-16, 8.2, 22.9)), ((-16, 8.2, 22.9), (-16, 3.4, 25.6)))[:1 if hurt else 3]:
        b.on('body', lean=put((-16, 12.4, 1), turned(('x', -22), ('y', 14 + 30 * ruin))) @ put((16, -12.4, -1)) if hurt else None); n = round(math.dist(a, e) / 1.7); b.rods([(V(*a) + V(q, 0, 0), V(*e) + V(q, 0, 0)) for q in (-1.9, 1.9)], .34, iron, 5); b.rods([(V(*a) + (V(*e) - V(*a)) * (i + .5) / n + V(-1.9, 0, 0), V(*a) + (V(*e) - V(*a)) * (i + .5) / n + V(1.9, 0, 0)) for i in range(n)], .24, iron, 3)
    b.on('body')
    # The radar's pit, the way down to the bunker
    b.walls(box(20.1, 39.7, -58.4, -39.6), (-2.5, 7.6), 2.5, [door(3, 9.4, 4.4, 1, 6.2, DARKSTEEL, frame=.4)], [(20.5, -58, 7, 2.5), (39, -44, 4.5, 4)] if ruin else [], lean=1.3, paint=concrete(SAND * 1.05, (9.5, 30), 7.6, 7), inside=concrete(FOOT, None)); b.floor(box(21, 39, -57.5, -40.5), 1.2, concrete(FOOT * .9, (6, 6)))
    # The painted board before the front: a block of concrete with a slanted face, and on it the crest. By night the game's own lamp stands before it
    low, high = V(51.8, 1.2), V(44.3, 11.1); rise = unit(high - low); board = lambda c: (stone(c), crest(c, (c.N[:, 0] > .5) * (c.N[:, 2] > .2), c.y + 27.65, (c.x - 48.05) * rise[0] + (c.z - 6.15) * rise[1], 5.1))
    b.hull([(43.1, -1), (43.1, 10.7), (43.5, 11.1), high, low, (51.8, -1)], (-33.9, -21.4), board, fine=1.7)
    # The flag; where its pole leans the cloth goes with it
    up, bones = V(*FLAG[state][0]), FLAG[state][1]; b.stack(box(9.8, 19.1, 54.1, 61.4), [(-1, 0), (7.5, 2.3)], stone); b.on('body', lean=(L := put((14.46, 57.75, 7.3), turned(('x', -math.degrees(math.atan2(up[1], up[2])))))) ); b.mast((0, 0, 0), 43.8, .55, rgb(190, 192, 188)); b.on('body')
    b.flag(dict(zip(('HOUSECOLOR04', 'HOUSECOLOR05', 'HOUSECOLOR06', None), bones)), 7.4); high = np.repeat(np.linspace(-3.7, 3.7, 4), len(b.pieces[-1].sheets[0].at) // 4)[:, None]
    for sh in b.pieces[-1].sheets:
        sh.at += high * (up - (0, 0, 1)); n = men.normals(sh.at.reshape(4, -1, 3), False).reshape(-1, 3); q = sh.at[sh.tri]; sh.normal = n * np.sign((np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]) * n[sh.tri[:, 0]]).sum())
    # Behind: the generator, a stack of beams, the fence
    b.box((-51.2, -46.8), (-29, -20), (0, 6), metal(rgb(132, 130, 96))); b.vent((-49, -26.4, 6), (3.2, 3.4, 1.4), 0, steel); b.pipe([(-49, -21.6, 6), (-49, -21.6, 9.6), (-50.4, -21.6, 10.8)], .5, DARKSTEEL)
    oxide = metal(rgb(124, 72, 58)); [beam(b, (-51.4 + 2 * i, -15, .9), (-51.4 + 2 * i, -1, .9), 1.5, 1.8, oxide) for i in range(3)]; beam(b, (-50.6, -14, 2.7), (-50.2, -2, 2.7), 1.5, 1.8, oxide)
    wire_ = lambda *path, z=1: b.fence([(*p, z) for p in path], 10.4, 11, rgb(168, 170, 166))
    if not hurt: wire_((-24.4, -55.6), (-24.4, -64), (-53.2, -64), (-53.2, 64), (3.2, 64), (3.2, 51.4))
    else:
        wire_((-24.4, -55.6), (-24.4, -64), (-37, -64)); wire_((-53.2, -40), (-53.2, 20 if ruin else 38)); wire_((-32, 64), (3.2, 64)) if not ruin else wire_((-8, 64), (3.2, 64), (3.2, 51.4))
        for at, turn, lean, long in (((-45, -63.6), 0, 40, 15), ((-53, -52), -90, 30, 22), ((-53, 50 if not ruin else 42), -90, 46 + 16 * ruin, 24), ((-42, 63.6), 180, 30, 18)): b.on('body', lean=put((*at, 1), turned(('x', -lean), ('z', turn)))); wire_((-long / 2, 0), (long / 2, 0), z=0); b.on('body')
        strewn(b, (21, 50, 1), 7, 10, seed=8); strewn(b, (24, 28, 1), (14, 9), 8, seed=9, size=(.9, 2.2)); strewn(b, (-46, 55, 1), 6, 9, seed=10)
    if ruin: strewn(b, (19, -58, 1), (6, 5), 14, 1.5, seed=11)
    if not hurt: [drift(b, path, paving, high, wide, seed=i) for i, (path, high, wide) in enumerate((([(-2, 50.2), (-37, 50.2)], 1, 2.6), ([(-52.6, 63.6), (2.6, 63.6)], 1.2, 3.6), ([(-52.8, -62), (-52.8, 62)], 1.3, 4.2), ([(-25, -63.6), (-52, -63.6)], 1.2, 3.6), ([(-41, -55.8), (-9, -55.8)], 1.1, 3.2), ([(-8.2, -54), (-8.2, -33)], 1.1, 3.4), ([(27, 12.3), (-9, 12.3)], 1, 3), ([(-5, -32.4), (19, -32.4)], 1, 3), ([(-45.4, 11), (-45.4, -30)], 1, 3), ([(-43.5, 47), (-43.5, 21)], 1, 3)))]
    # Snow lies on all that slopes gently; where it has burnt soot covers every paint. The toolbox's own soft spots are not wanted beside it
    for p in b.pieces: p.paint = frosted(p.paint) if not hurt else scorched(frosted(p.paint), FIRES[state], *((.55, .3) if not ruin else (.56, .26)), colour=.4 if not ruin else .7)
    b.soot = []
    # What throws the shadow
    high = 14 if ruin else 18; hurt or b.casts(box(X0 + .5, X1 - .5, Y0 + .5, Y1 - .5), (-1, high)); hurt or b.casts(box(X0 + 4, 26, MID - 16, MID + 16), (high - 1, 24)); b.casts(box(28, 33, MID - 13, MID + 13), (-1, 22)); ruin or b.casts(box(-41, -9, -54.5, -30), (-1, high - .4)); hurt or b.casts(box(-37, -28, -20, -10), (23, 28)); ruin or b.casts(box(-30, -22.3, -45, -34), (17, 24.2)); b.casts(box(20.8, 39, -57.7, -40.3), (-1, 7)); b.cast.append(solid([[(x, y, z) for x, z in ((43.4, -1), (43.4, 10.7), (44.2, 10.7), (51.4, 1))] for y in (-33.6, -21.7)], 0)); b.casts(box(-31.5, -22, 9, 21), (-1, 15.6)); b.cast.append(solid([[V(x, y, 7) + up * z for x, y in box(14.1, 14.9, 57.4, 58.2)] for z in (0, 43)], 0))
    bow = lambda x, k=1.: b.cast.append(solid([[(q, y, z) for y, z in [(AXIS + math.cos(t) * 13.6, 9.6 + math.sin(t) * 11 * k) for t in np.linspace(0, np.pi, 9)] + [(AXIS - 13.6, -1), (AXIS + 13.6, -1)]] for q in x], 0)); bow((-42.6, 4.6)) if not ruin else (bow((-42.6, -26)), bow((-27, -9), .4), bow((-10, 4.6), .8))
    if hurt:                                                             # the hall as it lies, down to its line from both sides; the slab of the block
        bent = SUFFERED[state]['bent']; down = lambda x, y, z: (x, y, z - float(bent.down(x, y)) * min(z / 17.6, 1))
        for a, e in ((lambda y: X0 + .5, lambda y: bent.line(y)), (lambda y: bent.line(y), lambda y: X1 - .5)):
            for y0, y1, z0, z1 in ((Y0 + .5, Y1 - .5, 0, 17.4), (MID - 16, MID + 16, 17, 23.6)): b.cast.append(solid([[down(x(y), y, z) for x, y in ((a, y0), (e, y0), (e, y1), (a, y1))] for z in (z0, z1)], 0))
    if ruin: b.cast.append(solid([[(-41, -54.5, 0), (-9, -54.5, 0), (-9, -31, 0), (-41, -31, 0)], [(-41, -54.5, 16.6), (-9, -54.5, 13), (-9, -31, 3.4), (-41, -31, 6.4)]], 0))
    return b
