# The trains that drive through the middle of some maps and run over whoever stands there: a steam engine, a guard's van, three box cars, cars for coal, oil and heavy things, and the transporter that carries a rocket to its pad. Long, heavy, rusty; the roofs count most.
from things.train_parts import *

COALS = rgb(52, 80, 90)
AXLES = (-19.9, -14.2, 14.2, 19.9)


def car(coat, hides=HIDDEN, **look):
    """What all cars have: two bogies, what hangs below the floor, and a coupling at each end."""
    v = Train(coat, hides=hides, **look); v.rims = [(WHEEL, 0, 1, (9, False))]; v.on('CHASSIS'); under = rusted(BOGIE, .4, 31, dirt=.3)
    v.roll(AXLES); [v.bogie(x, under) for x in (-17.05, 17.05)]; v.sill(-10.7, 10.7, under); [v.coupling(x) for x in (-27.35, 27.35)]; return v


# ---------------------------------------------------------------- box cars
def boxcar(wall, roof, door, lie, posts=(), rail=None):
    """A box with a gabled roof, sliding doors on both sides, a walk of planks along the ridge, a vent, ladders and a brake wheel. lie: where its door begins and ends. posts: where upright ribs stand on its walls. rail: the paint of the bars across its ends, if not that of the wall."""
    v = car(wall); half, eave, ridge = 6.75, 18.75, 20.55
    v.box((-25.1, 25.1), (half - .6, half), (5, 18.8), wall, both=True); v.box((-25.1, 25.1), (-half, half), (5, 5.4), DARK, fine=.1)
    for s in (-1, 1): v.box((24.5, 25.1), (-half, half), (5, 18.8), wall, at=[put(turn=None if s > 0 else turned(('z', 180)))])
    v.add(loft([at_x(x, [(-7.05, eave - .35), (-7.05, eave), (0, ridge), (7.05, eave), (7.05, eave - .35)]) for x in (-25.25, 25.25)], crease=12), roof)
    for s in (-1, 1): v.long([(-.42, 0), (.42, 0), (.42, .22), (-.42, .22)], -24.7, 24.7, lambda c: (planks(c, c.b, c.a, .9, rgb(104, 82, 72), 3, .2), seams(c, every(c.a, 6.1, 1.), .1, .4, 0)), at=[put((0, s * .48, 20.72))])
    vent = rusted(rgb(160, 160, 154), .3, 9, ridge=False, rust=rgb(120, 104, 92)); v.box((-20.3, -14.9), (-2.2, 2.2), (20.1, 21.1), lambda c: (vent(c), slats(c, np.where(c.N[:, 2] > .9, inside(c.x + 17.6, c.y, (2.2, 1.7)), 9), c.y)))
    if posts:
        v.box((-.3, .3), (-.2, .26), (5.1, 18.5), dull(wall), at=[put((x, half, 0)) for x in posts], both=True, fine=.8)
        for sh in v.pieces[-1].sheets: sh.normal = np.broadcast_to(V(0, 1., 0), sh.normal.shape)          # their narrow sides would glint in a row, as a barcode does
    v.casts(*[[(x, -half + .1, 5.1), (x, half - .1, 5.1), (x, half - .1, 18.5), (x, 0, 20.3), (x, -half + .1, 18.5)] for x in (-25, 25)]); v.cast_box((-20.3, -14.9), (-2.2, 2.2), (19.9, 21.1))
    a, b = lie; v.box((a, b), (half - .1, half + .22), (5.9, 17.6), door, both=True)
    v.box((2 * a - b - .3, b + .3), (half - .1, half + .32), (17.6, 18.15), IRON, both=True, fine=.6); v.box((2 * a - b - .3, b + .3), (half - .1, half + .32), (5.4, 5.9), IRON, both=True, fine=.6)
    for s in (-1, 1):
        M = put(turn=None if s > 0 else turned(('z', 180)))
        v.box((-.25, .3), (-6.9, 6.9), (-.35, .35), dull(rail or wall), at=[M @ put((25.1, 0, z)) for z in (7.6, 10.4, 13.2, 16.)], fine=.6)
        foot = M[:3, :3] @ V(25.75, 4.1, 5.6); v.ladder(foot, 13.4, M[:3, :3] @ V(0, 1.1, 0), 8, rgb(176, 148, 138), .15); ring = M[:3, :3] @ V(25.95, -2.6, 15.4)
        v.tube([ring + V(0, np.cos(t) * 1.25, np.sin(t) * 1.25) for t in np.linspace(0, 2 * np.pi, 11)], .17, rgb(128, 116, 104), 4); v.rods([(ring - V(0, 1.2, 0), ring + V(0, 1.2, 0)), (ring - V(0, 0, 1.2), ring + V(0, 0, 1.2))], .12, rgb(128, 116, 104))
    return v

def door_of(base, a, b, seed=7, frame=None):
    """A sliding door: a frame, upright grooves, a long bar with its lock."""
    old = rusted(base, .5, seed, dirt=.35); m = (a + b) / 2, (b - a) / 2; edge = base * .78 if frame is None else frame
    def paint(c):
        old(c); d = inside(c.x - m[0], c.z - 11.75, (m[1] - .75, 5.1)); c.col = c.col * (1 + .13 * np.sin((c.x - a) * 2 * np.pi / 1.9) * step(0, -.3, d))[:, None]; c.lay(step(-.1, .1, d), edge); seams(c, d, .16, .45)
        on = band(-.3, .3, c.z - 11.4, .06) * band(a + 1, a + 5.2, c.x); c.lay(on, IRON * 1.3); seams(c, c.z - 11, .14, .45 * band(a + 1, a + 5.2, c.x), 0)
    return paint

RUSTS = rgb(150, 76, 60), rgb(172, 100, 62), rgb(194, 162, 142), rgb(130, 84, 78), rgb(160, 118, 106), rgb(112, 56, 46)          # the ribs of all their roofs: red lead, rust, worn cream, mauve
DEEP, IRON_GREY = rgb(66, 32, 28), rgb(160, 148, 160)
def box_ribbed():
    """The first: walls of corrugated iron too, mauve and brown."""
    def rust(c): runs(c, rgb(132, 74, 52), .34, 21, (18.6, 13.4), 1.7, 6.); runs(c, rgb(64, 42, 40), .22, 31, (18.6,), 2.2, 9.)          # weak and below the ribs, each of which is one line from end to end; posts over them would be basketwork
    wall = ribbed((rgb(150, 112, 106), rgb(124, 84, 76), rgb(172, 142, 134), rgb(138, 98, 92)), rgb(66, 40, 37), rgb(150, 138, 152), 2, 1.3, much=.34, soot=.25, crest=.45, under=rust)
    return boxcar(wall, ribbed(RUSTS, DEEP, IRON_GREY, 12, much=.42), door_of(rgb(146, 104, 96), -5, 5, 7, rgb(96, 64, 60)), (-5, 5), rail=rusted(rgb(122, 88, 84), .4, 22, rust=rgb(112, 62, 46), ridge=False))

def box_plates():
    """The second: smooth plates of unlike width, worn to a pale mauve in large fields, and rust that has run down over them."""
    old = rusted(rgb(150, 116, 106), .4, 6, rust=rgb(160, 102, 74)); joints = V(-18.9, -8.3, 17.6)
    def wall(c):
        old(c); ahead = np.abs(c.N[:, 0]) > .7; up = step(.4, .8, c.N[:, 2]); u = np.where(ahead, c.y + 40, c.x); d = np.where(ahead, 9, np.min([np.abs(c.x - q) for q in joints], 0)); field = lambda a, b, k: cloud(np.c_[u * a, c.z * b, 0 * u], 1, 60 + k, 4)
        c.lay((.8 - .5 * ahead) * step(.46, .55, field(.13, .07, 1)), rgb(198, 172, 172)); c.col = c.col * (1 - .22 * ahead)[:, None]; c.lay(.5 * step(.53, .6, field(.3, .05, 3)), rgb(166, 108, 78)); c.lay(.5 * step(.44, .36, field(.24, .1, 5)), rgb(92, 70, 66))
        runs(c, rgb(150, 88, 60), .55, 61, (18.6, 15.2, 11.), .9, 9.); runs(c, rgb(66, 50, 48), .6, 71, (18.6,), 1.3, 7.); rim = np.minimum(np.where(ahead, 6.75 - np.abs(c.y), 25.1 - np.abs(c.x)), np.minimum(c.z - 5.2, 18.6 - c.z)) + .7 * (cloud(c.P, .5, 66, 2) - .5)
        c.lay((1 - up) * .7 * step(1., .3, rim), rgb(62, 72, 74)); seams(c, d, .2, .5); rivets(c, d - .55, c.z, .5 * (1 - up)); seams(c, np.where(ahead, np.abs(c.y), 9), .2, .4)
    plate = door_of(rgb(142, 112, 108), 0, 10.4, 8, rgb(72, 84, 88))
    return boxcar(wall, ribbed(RUSTS[1:] + (RUSTS[2],), DEEP, IRON_GREY, 16, much=.4), lambda c: (plate(c), c.lay(.6 * step(.52, .6, cloud(c.P * V(.2, 1, .07), 1, 63, 4)), rgb(182, 160, 166)), runs(c, rgb(140, 78, 52), .6, 64, (17., 11.2), .9, 7.)), (0, 10.4), (-24.4, 24.4))

def box_framed():
    """The third: blue, its walls of sunk panels between posts, as a container has them."""
    blue = rusted(rgb(90, 112, 146), .3, 3, rust=rgb(104, 92, 96), dirt=.25); pale = rusted(rgb(78, 98, 134), .35, 5, rust=rgb(120, 96, 92), dirt=.2)
    def wall(c):
        ahead = np.abs(c.N[:, 0]) > .7; blue(c); k = c.col.copy(); pale(c); c.col = mix(k, c.col, 1. * ahead); u = np.where(ahead, every(c.y, 3.45, 1.7), every(c.x, 4.1, 2.05)); low = every(c.z - 5.2, 3.4, 1.7); d = inside(u, low, (np.where(ahead, 1.3, 1.6), 1.25)); d = np.where(c.N[:, 2] > .5, 9, d)
        field = cloud(c.P * V(.16, .16, .1), 1, 33, 4); c.lay(.4 * step(.54, .62, field), rgb(142, 158, 186)); c.lay(.35 * step(.45, .37, field), rgb(52, 62, 84)); c.col = c.col * (1 - .2 * step(.1, -.1, d))[:, None]; seams(c, d, .15, .45, .35); runs(c, rgb(112, 80, 70), .45, 35, (18.5, 15.3, 12.), .8, 5.); runs(c, rgb(38, 42, 52), .5, 45, (18.5,), 1.5, 8.)
    return boxcar(wall, ribbed(RUSTS, DEEP, IRON_GREY, 27, much=.45), door_of(rgb(96, 116, 148), -4.1, 4.1, 18, rgb(52, 64, 88)), (-4.1, 4.1), (-24.6, -20.5, -16.4, -12.3, -8.2, 8.2, 12.3, 16.4, 20.5, 24.6))


# ---------------------------------------------------------------- coal, oil, heavy things
def coal():
    """An open car whose ends lean outwards, heaped with coal."""
    blue = rusted(rgb(152, 155, 172), .5, 8, rust=rgb(118, 92, 96), tone=.3); v = car(blue); rim = rusted(rgb(146, 148, 160), .35, 9)
    low, high = [(-19.9, 5.2, 6.7), (19.2, 5.2, 6.7)], [(-24.04, 18.5, 7.39), (23.45, 18.5, 7.39)]          # the walls lean out all the way up to the rim
    def ring(q): (a, z, h), (b, *_) = q; return [(a, -h, z), (b, -h, z), (b, h, z), (a, h, z)]
    def side(c):
        blue(c); w = 1 - step(.4, .8, c.N[:, 2]); k = cloud(c.P * V(.16, .16, .9), 1, 72, 4); c.lay(.55 * w * step(.46, .68, k), rgb(192, 194, 208)); c.lay(.5 * w * step(.5, .32, k), rgb(84, 84, 98)); seams(c, c.z - 7.9, .2, .4 * w); u = np.where(np.abs(c.N[:, 1]) > .7, np.min([np.abs(np.abs(c.x - q) - 1.15) for q in (-12.6, 0, 12.6)], 0), 9); c.lay(.55 * step(.7, .1, u), rgb(56, 56, 66)); c.lay(.6 * w * step(16.9, 18, c.z), rgb(48, 48, 58))
    v.add(loft([ring(low), ring(high)], 20, (True, False)), side)
    for x in (-12.6, 0, 12.6): v.add(solid([[(x - 1, 6.7, 5.3), (x + 1, 6.7, 5.3), (x + 1, 7.4, 18.6), (x - 1, 7.4, 18.6)], [(x - .6, 7.25, 5.3), (x + .6, 7.25, 5.3), (x + .6, 7.66, 18.6), (x - .6, 7.66, 18.6)]], 0), rim, both=True, fine=.8)
    for s, a, b in ((-1, -19.9, -23.7), (1, 19.2, 23.1)):
        v.add(solid([[(a + s * k, -w, 5.3), (a + s * k, w, 5.3), (b + s * k, w, 18.5), (b + s * k, -w, 18.5)] for k, w in ((-.1, .8), (.4, .5))], 0), rim, [put((0, y, 0)) for y in (-6.1, 0, 6.1)], fine=.8)
    v.box((-24.1, 23.5), (7.05, 7.65), (18.3, 19.1), rim, both=True)
    for x in (-23.8, 23.2): v.box((x - .35, x + .35), (-7.1, 7.1), (18.3, 19.1), rim)
    hold = ring([(-23.2, 16.6, 6.95), (22.6, 16.6, 6.95)]), ring([(-23.55, 18.6, 7.1), (22.95, 18.6, 7.1)]); v.add([face(q, unit(kit.area(q))) for k in range(4) for q in [np.array([hold[0][k], hold[1][k], hold[1][k - 3], hold[0][k - 3]])]], lambda c: (c.lay(c.all, rgb(60, 54, 52)), np.subtract(c.lies, 1, out=c.lies)), fine=.5)
    v.casts(ring([(-19.8, 5.3, 6.6), (19.1, 5.3, 6.6)]), ring([(-23.5, 17.2, 7.2), (22.9, 17.2, 7.2)])); [v.cast_box(*q) for q in (((-24, 23.4), (6.95, 7.65), (17, 19.1)), ((-24, 23.4), (-7.65, -6.95), (17, 19.1)), ((-24.1, -23.4), (-7.1, 7.1), (17, 19.1)), ((22.8, 23.5), (-7.1, 7.1), (17, 19.1)))]
    # The heap: three loads that ran together, each lump of it a field that looks its own way
    g = np.random.default_rng(4); X, Y = np.linspace(-23.5, 22.9, 27), np.linspace(-7.1, 7.1, 9); x, y = np.meshgrid(X, Y, indexing='ij'); hump = .35 + .65 * np.exp(-((x - .2) / 11.5) ** 2) + .16 * np.exp(-((x + 15) / 4.2) ** 2) + .16 * np.exp(-((x - 15) / 4.2) ** 2)
    z = 17.7 + 3.65 * hump * (1 - np.abs(y / 7.1) ** 1.35) * np.clip((23.7 - np.abs(x)) / 5, 0, 1) ** .6; k = (slice(1, -1),) * 2; z[k] += g.uniform(-.3, .25, z[k].shape); x[k] += g.uniform(-.5, .5, x[k].shape); y[k] += g.uniform(-.45, .45, y[k].shape)
    def lumps(c): heap_of(c, COALS, rgb(190, 222, 230), .85, 8)
    v.add(facets(np.stack([x, y, np.minimum(z, 21.35)], -1), .55), lumps, fine=.95)
    for s in (-1, 1): v.box(sorted((s * 20, s * 25.2)), (-4.5, 4.5), (4.1, 5.1), rusted(rgb(104, 74, 70), .4, 77, dirt=.3), fine=.7); v.cast_box(sorted((s * 20, s * 25.2)), (-4.5, 4.5), (4.1, 5.1)); v.ladder((s * 25.1, s * 4, 7), 12, (0, 1.1, 0), 7, rgb(132, 128, 124))
    return v

def heap_of(c, colour, shine, size=1., seed=1):
    """Coal: round lumps of all sizes, lit on top and dark where they meet, a few with a side that shines. Flat fields with sharp corners would be camouflage."""
    light = np.zeros(len(c.P)); glint = light.copy()
    for k, wide in enumerate((size, size * 1.9)):
        p = c.P / wide + 7.3 * k; cell = np.floor(p); least, who = np.full(len(p), 9.), np.zeros(len(p)); way = np.zeros((len(p), 3))
        for i in range(27):
            q = cell + (i % 3 - 1, i // 3 % 3 - 1, i // 9 - 1); at = q + .5 + .8 * (np.stack([chance(q[:, 0] + seed, q[:, 1], q[:, 2] + 9 * j) for j in range(3)], 1) - .5); d = np.linalg.norm(p - at, axis=1); near = d < least; way[near] = (p - at)[near]; who = np.where(near, chance(q[:, 0], q[:, 1] + 3, q[:, 2] + seed), who); least = np.minimum(least, d)
        round_ = 1 - step(.15, .75, least); up = (way @ unit(V(.35, -.5, .8))); light += (.2 + .95 * round_ + .55 * up) * (.55 + .9 * who) * (.62, .38)[k]; glint = np.maximum(glint, step(.72, .95, who) * step(-.05, .3, up) * round_ * (1, .6)[k])
    c.lay(c.all, colour); c.col = c.col * light[:, None]; c.lay(.72 * glint, shine); c.rough[:] = .9 - .45 * glint

def oil():
    """A round tank with domed ends, a dome with its lid, and along its top a walk between two rails."""
    old = rusted(rgb(84, 86, 92), .4, 14, rust=rgb(108, 88, 80), foot=7.5); v = car(old, bright=.92); steel = rusted(rgb(104, 100, 98), .35, 15); high, wide, mid = 7.45, 8.25, 12.35
    a = np.radians(np.arange(32) * 11.25); round_ = lambda x, k: [(x, np.cos(t) * wide * k, mid + np.sin(t) * high * k) for t in a]
    def skin(c):
        old(c); q = cloud(c.P * V(.8, 1, 1), .12, 74, 4); c.lay(.4 * step(.52, .66, q), rgb(132, 120, 112)); c.lay(.35 * step(.46, .34, q), rgb(48, 50, 54)); k = step(.5, .75, np.abs(c.N[:, 0])); flow = cloud(np.c_[c.y * .1, c.z * .55, c.x * .01], 1, 73, 3); c.lay(k, rgb(112, 114, 120)); c.col = c.col * (1 + k * .5 * (flow - .5))[:, None]; c.lay(.4 * k * step(.55, .68, flow), rgb(148, 142, 142)); seams(c, every(c.x, 11.9, 5.95), .2, .4); rivets(c, every(c.x, 11.9, 5.95) - .55, np.arctan2(c.z - mid, c.y) * 8, .5, 1.1); k = np.exp(-((c.x + .5 - .8 * np.sin(c.z)) / 2.6) ** 2) * step(17.5, 15, c.z) * step(7, 12, c.z); c.lay(.6 * k * step(.42, .6, cloud(c.P * V(1, 1, .12), .55, 71, 2)), rgb(44, 40, 38))
    v.add(loft([round_(x, k) for x, k in ((-27, .05), (-26.75, .4), (-26.1, .68), (-25.1, .88), (-23.6, 1), (23.6, 1), (25.1, .88), (26.1, .68), (26.75, .4), (27, .05))], 40), skin)
    for x in (-23.4, 23.4): v.add(loft([round_(x + d, k) for d, k in ((-.3, 1.002), (-.3, 1.025), (.3, 1.025), (.3, 1.002))], 30, (False, False)), dull(lambda c: (old(c), np.multiply(c.col, .8, out=c.col))), fine=.6)
    for x in (-17, 17): v.add(solid([[(x - 1.6, -5.6, 4.9), (x + 1.6, -5.6, 4.9), (x + 1.6, 5.6, 4.9), (x - 1.6, 5.6, 4.9)], [(x - 1.1, -7.2, 9.4), (x + 1.1, -7.2, 9.4), (x + 1.1, 7.2, 9.4), (x - 1.1, 7.2, 9.4)]], 0), steel, fine=.5)
    v.long([(-4.2, 4.5), (4.2, 4.5), (4.2, 5.6), (-4.2, 5.6)], -23.6, 23.6, steel, fine=.5)
    v.round([(0, 3.5), (1.9, 3.5), (2.3, 3.1), (2.3, 2.3), (2.75, 2.1), (2.9, 0)], put((-.5, 0, 19.6), UP), lambda c: (old(c), rivets(c, c.a - 1.4, np.arctan2(c.c, c.b) * 3.5, .7, 1.2)), 16); v.rods([((-.5, -1, 22.1), (-.5, 1, 22.1))], .22, steel)
    # Its shadow ends before the round ends begin, or the lower half of the one in the sun lies behind a hard line
    v.cast_round([(-23.7, .988), (23.7, .988)], cols=24, M=put((0, 0, mid)) @ np.diag([1, wide, high, 1])); v.cast_round([(-3, 3.3), (1.85, 3.4), (2.2, 2.9), (2.75, 1.9)], cols=10, M=put((-.5, 0, 19.6), UP)); v.cast_box((-23.6, 23.6), (-4, 4), (4.2, 7)); [v.cast_box((lo, hi), (-1.5, 1.5), (19.4, 20.25), g=.05) for lo, hi in ((-23.4, -3.6), (2.6, 23.4))]
    # The walk, its rails, the ladders up to it
    boards = lambda c: (planks(c, c.P[:, 1], c.P[:, 0], .75, rgb(128, 124, 118), 5), None)
    for lo, hi in ((-23.6, -4.2), (3.2, 23.6)): v.box((lo, hi), (-1.5, 1.5), (19.95, 20.2), boards); n = np.linspace(lo + .4, hi - .4, 4); v.rods([((x, s * 1.5, 20.1), (x, s * 1.5, 21.6)) for x in n for s in (-1, 1)], .12, steel); v.rods([((n[0], s * 1.5, 21.6), (n[-1], s * 1.5, 21.6)) for s in (-1, 1)], .14, steel)
    for s in (-1, 1): v.ladder((s * 27, s * 2.1, 7.2), 11.4, (0, 1, 0), 7, rgb(150, 140, 130))
    v.rods([((-1.6 + k, -4.2, 20), (-1.6 + k, -8.9, 15.2)) for k in (0, 2.3)] + [((-1.6 + k, -8.9, 15.2), (-1.6 + k, -8.9, 3.4)) for k in (0, 2.3)], .14, steel); v.rods([((-1.6, -8.9, z), (.7, -8.9, z)) for z in np.arange(4.2, 15.4, 1.6)] + [((-1.6, -8.9 + 4.7 * t, 15.2 + 4.8 * t), (.7, -8.9 + 4.7 * t, 15.2 + 4.8 * t)) for t in (.3, .6, .9)], .12, steel)
    return v


SOOTY = rusted(rgb(44, 40, 38), .35, 4, rust=rgb(88, 60, 48))          # couplings that are greased and black
def flat(v=None, at=0., cols=12):
    """A low car for heavy things, its floor of planks sunk between the bogies. at: where its middle stands, when it is a part of something longer."""
    teal = rusted(rgb(76, 94, 90), .4, 41, rust=rgb(112, 90, 74), dirt=.25); x = lambda *q: tuple(a + at for a in q); alone = v is None
    if alone: v = Train(teal, bright=.9, hides=()); v.rims = [(WHEEL, 0, 1, (9, False))]; v.on('FLATCAR')
    v.roll(x(-24.9, -18.4, 14.3, 20.9), cols=cols, hub=alone); under = rusted(rgb(78, 62, 56), .4, 42, dirt=.3); [v.bogie(q, under, half=3.25, wide=5.7) for q in x(-21.65, 17.6)]
    v.hull([(a + at, z) for a, z in ((-28.2, 2.9), (24.6, 2.9), (24.6, 5.4), (9.8, 5.4), (9.2, 4), (-12, 4), (-12.8, 5.4), (-28.2, 5.4))], 3., under, fine=.5)
    FIELDS = (-21.15, 7.4), (-1.35, 10.35), (18.8, 7.65)          # the middle of each field of boards, and half its length
    def deck(c):
        """Dark boards with black gaps between them, in three fields, and a pale frame round each: by that one knows it from above."""
        teal(c); k = c.col * 1.1; u = c.x - at; up = step(.9, .95, c.N[:, 2]); out = np.min([inside(u - m, c.y, (h, 6.85)) for m, h in FIELDS], 0); n = np.floor(c.x / 1.06); worn = cloud(np.c_[c.y * .3, n * 5.1, 0 * c.y], 1, 48, 4)
        c.col = rgb(62, 82, 74) * (.72 + .5 * chance(n, 7))[:, None]; c.lay(.55 * step(.53, .62, worn), rgb(108, 132, 120)); c.lay(.6 * step(.46, .38, worn), rgb(44, 46, 40)); c.lay(.45 * step(.55, .64, cloud(c.P * V(.5, 1, 1), .45, 46, 4)), rgb(58, 48, 38)); c.lay(.68 * step(.28, .15, np.abs(every(c.x, 1.06, .53))), rgb(18, 22, 20)); c.lay(.5 * step(-1.1, -.1, out), rgb(24, 30, 28))
        c.col = mix(k, c.col, up * step(.06, -.06, out)); c.lay(up * step(-.06, .06, out) * (.35 + .5 * step(.35, .55, cloud(c.P, .5, 49, 2))), rgb(104, 132, 126)); c.lay(.7 * band(.5, .92, c.N[:, 2], .05) * (.5 + .5 * step(.4, .55, cloud(c.P * V(1, .4, 1), .8, 45, 2))), rgb(118, 146, 142))
    def edge(c): deck(c); low = (1 - step(.4, .8, np.abs(c.N[:, 2]))) * band(-.1, .85, c.z - np.where((c.x - at > -12.6) & (c.x - at < 9.6), 3.7, 5.65)); q = (c.x + c.z) / 1.7 % 1; c.lay(low * .75 * step(.44, .5, np.abs(q - .5) * 2), rgb(176, 148, 74)); c.lay(low * .75 * step(.5, .44, np.abs(q - .5) * 2), rgb(52, 54, 52))
    P = [(-29.1, 5.5), (-12.9, 5.5), (-12, 3.6), (9.2, 3.6), (10.2, 5.5), (27, 5.5), (27, 7.6), (10.6, 7.6), (9.6, 5.8), (-12.3, 5.8), (-13.2, 7.6), (-29.1, 7.6)]; v.hull([(a + at, z) for a, z in P], 7.65, edge)
    lip = lambda c: (teal(c), c.lay(.7 * step(.35, .6, cloud(c.P, .6, 47, 2)), rgb(108, 136, 130)))
    for (m, h), z in zip(FIELDS, (7.55, 5.75, 7.55)): v.box((m - h - .5 + at, m + h + .5 + at), (6.95, 7.6), (z, z + .3), lip, both=True, fine=.8); v.box((-.25, .25), (-6.95, 6.95), (0, .3), lip, at=[put((m + at + k * (h + .25), 0, z)) for k in (-1, 1)], fine=.8)
    for a, b, lo, hi in ((-29, -13.4, 5.5, 7.5), (-12.6, 9.4, 3.7, 5.7), (10.8, 26.9, 5.5, 7.5)): v.cast_box(x(a, b), (-7.6, 7.6), (lo, hi))
    v.cast_box(x(-28.2, 24.6), (-3.1, 3.1), (2.9, 5.6))
    if alone: [v.coupling(q, paint=SOOTY, back=8) for q in (-31.7, 31.7)]
    return v


# ---------------------------------------------------------------- the guard's van
def van():
    """The last of a train: a red house with a cream band, a lookout on its roof, a fan, and a deck with rails and steps at each end."""
    red, cream, steel = rgb(134, 44, 38), rgb(212, 202, 184), rusted(rgb(112, 70, 60), .4, 52, dirt=.3)
    green = rusted(rgb(74, 84, 76), .3, 56, rust=rgb(98, 78, 66), dirt=.2); old = rusted(red, .35, 51, rust=rgb(158, 84, 54)); pale = rusted(cream, .4, 53, rust=rgb(190, 150, 104), dirt=0)
    def boards(c): u = np.where(np.abs(c.N[:, 0]) > .7, c.y, c.x); seams(c, every(u, 1.3), .11, .3, 0)
    def glass(c, places, z, half): u = np.where(np.abs(c.N[:, 0]) > .7, c.y, c.x); d = np.min([inside(u - p, c.z - z, half) for p in places], 0); pane(c, d, wide=.4); on = step(.05, -.05, d); c.lay(on * np.maximum(step(.14, .1, np.abs(c.z - z)), step(.5, .9, (c.z - z + (u % 2) * .4) / half[1]) * .5), rgb(150, 160, 170))
    def wall(c):
        old(c); k = c.col.copy(); pale(c); on = step(12.35, 12.5, c.z); c.col = mix(k, np.minimum(c.col * 1.45, 1), on); seams(c, c.z - 12.3, .2, .45); c.lay(.8 * band(13.95, 14.35, c.z, .05), red * .8); boards(c)
        ahead = np.abs(c.N[:, 0]) > .7; d = np.where(ahead, np.maximum(np.abs(c.y) - 1.5, c.z - 15.2), 9); c.lay(step(.4, .3, d), cream * .8); c.lay(step(.05, -.05, d), rgb(40, 34, 32)); glass(c, (-11, 10.8), 14.5, (1.5, 1.35)); k = ahead & (c.z > 11); u = np.where(k, c.y, 99); d = np.min([inside(u - p, c.z - 14.3, (.9, 1.25)) for p in (-4.6, 0, 4.6)], 0); pane(c, d, wide=.35)
    v = Train(old, bright=.92, hides=('TRANSPARENT',)); v.rims = [(WHEEL, 0, 1, (9, False))]; v.on('CHASSIS'); v.roll(AXLES_OF_VAN); [v.bogie(x, steel) for x in (-16.6, 16.6)]; v.sill(-10.5, 10.5, steel); [v.coupling(x) for x in (-27.2, 27.2)]
    v.box((-15.8, 15.6), (-6.7, 6.7), (5, 16.9), wall); v.long([(-7, 4.7), (7, 4.7), (7, 5.15), (-7, 5.15)], -20.6, 20.5, lambda c: (planks(c, c.y, c.x, 1, rgb(92, 84, 74), 3), c.lay(1 - step(.6, .9, np.abs(c.N[:, 2])), red * .8)), fine=.6)
    # The roof
    def roofing(c, half=7.95, end=20.55, mid=-.05):
        """Old tin under red paint: each sheet with a tone of its own, short scratches down the slope, chips down to grey iron with a rusty rim, and along seams and eaves the paint is gone to pale rust. All of it small and with hard edges: soft clouds would be a watercolour."""
        y = np.abs(c.y); lane = 1. * (y > 2.75) * np.sign(c.y); wide = 5.1; n = np.floor((c.x + 30 + 1.7 * lane) / wide); hue = chance(n, 7 * lane, 131); c.lay(c.all, rgb(122, 35, 31)); c.col = mix(c.col, rgb(102, 31, 30) * c.all[:, None], .9 * (hue < .3)) * (.9 + .2 * chance(n, 3 * lane, 133) + .22 * (cloud(c.P * V(1.4, .35, 0), 1, 132, 3) - .5))[:, None]
        scratch = cloud(np.c_[c.x * 2.3, c.y * .55, 0 * y], 1, 134, 3); c.lay(.38 * step(.63, .7, scratch), rgb(156, 66, 50)); c.lay(.45 * step(.38, .32, scratch), rgb(74, 24, 26)); fine = cloud(np.c_[c.x * 3.2, c.y * .9, 0 * y + 7], 1, 135, 2); c.lay(.5 * step(.79, .83, fine), rgb(196, 128, 96))
        chip = cloud(np.c_[c.x * .95, c.y * .6, 0 * y + 3], 1, 136, 3) + .14 * (cloud(np.c_[c.x * 2.8, c.y * 1.4, 0 * y], 1, 137, 2) - .5); c.lay(.75 * step(.72, .735, chip), rgb(188, 112, 78)); c.lay(.9 * step(.75, .765, chip), rgb(116, 108, 98))
        torn = .5 * (cloud(np.c_[c.x * .9, c.y * 1.2, 0 * y], 1, 138, 3) - .5); d = y - 2.75; c.lay(.8 * step(.2, .08, np.abs(d + .2) + 1.3 * torn), rgb(186, 124, 92)); seams(c, d - .1, .13, .65, 0)
        rim = np.where(c.N[:, 2] > .4, np.minimum(half - y, end - np.abs(c.x - mid)), 9); c.lay(.8 * step(.36, .22, rim + 1.6 * torn), rgb(178, 118, 88)); seams(c, c.y, .12, .25, .3); seams(c, np.where(lane != 0, every(c.x + 30 + 1.7 * lane, wide, wide / 2), 9), .1, .3); c.col = np.where((c.N[:, 2] > .4)[:, None], c.col, rgb(92, 34, 30))
    low = [(-7.95, 16.65), (-7.95, 17.05), (-5.4, 18.1), (0, 19), (5.4, 18.1), (7.95, 17.05), (7.95, 16.65)]
    v.add(loft([at_x(x, low) for x in (-20.6, 20.5)], crease=17), roofing)
    # The lookout
    def look(c): old(c); boards(c); glass(c, (-4.6, 4.3), 19.9, (1.05, 1.1)); k = np.abs(c.N[:, 0]) > .7; d = np.min([inside(np.where(k, c.y, 99) - p, c.z - 20, (1.5, 1.)) for p in (-3.6, 0, 3.6)], 0); pane(c, d, wide=.35)
    v.box((-6.5, 6.2), (-6.1, 6.1), (17, 21.5), look)
    v.add(loft([at_x(x, [(-7, 21.25), (-7, 21.7), (-4.8, 22.6), (0, 23.5), (4.8, 22.6), (7, 21.7), (7, 21.25)]) for x in (-8.2, 8)], crease=17), lambda c: roofing(c, 7, 8.1, -.1))
    for s in (-1, 1): v.rods([((-14 * s, 0, 18.5), (-14 * s, 0, 20.9))], .5, steel, 8); v.round([(0, .5), (.1, .95), (.55, .8), (.8, 0)], put((-14 * s, 0, 20.5), UP), steel, 8, fine=.6)
    v.round([(0, 2.1), (1.1, 2.1), (1.1, 1.7), (.5, 1.65), (.5, 0)], put((3.24, .03, 23), UP), lambda c: (steel(c), np.multiply(c.col, .45, out=c.col), c.lay(step(1.75, 1.6, np.hypot(c.b, c.c)), BLACK * .5), np.subtract(c.lies, step(1.8, 1.6, np.hypot(c.b, c.c)), out=c.lies)), 14)
    # The decks: rails with slanted struts, posts up to the roof, steps down at each side, a brake wheel
    for s, e in ((-1, -20.35), (1, 20.2)):
        v.rods([((e, y, 5), (e, y, 16.9)) for y in (-6.75, 6.75)], .22, rgb(196, 186, 170), 5); v.rods([((e, y, 5), (e, y, 9.8)) for y in (-2.25, 2.25)] + [((e, -6.75, z), (e, 6.75, z)) for z in (9.8, 7.5)], .17, rgb(206, 198, 184)); v.rods([((e, y, a), (e, y + 4.5, b)) for y in (-6.75, -2.25, 2.25) for a, b in ((5.2, 9.7),)], .1, rgb(206, 198, 184))
        v.rods([((e - s * .3, 3.6, 5), (e - s * .3, 3.6, 11.6))], .17, steel); v.tube([(e - s * .3 + np.cos(t) * .95, 3.6 + np.sin(t) * .95, 11.6) for t in np.linspace(0, 2 * np.pi, 9)], .14, rgb(190, 180, 166), 4)
        m = e - s * 2.3; tread = lambda c: (green(c), c.lay(step(.8, .95, c.N[:, 2]), rgb(112, 124, 114)), c.lay(.6 * step(-.15, -.4, np.abs(c.c)), DARK))          # three steps that go down and outwards, with nothing between them, hung on two slanted bars
        for i in range(3): v.box((m - 1.8, m + 1.8), (6.9 + .82 * i, 7.8 + .82 * i), (4.15 - 1.1 * i, 4.45 - 1.1 * i), tread, both=True, fine=.7)
        for k in (-1.75, 1.75): v.add(solid([[(m + k + w, y, z) for y, z in ((6.8, 4.15), (6.8, 3.5), (9.1, 1.55), (9.35, 1.55), (9.35, 2.))] for w in (-.09, .09)], 0), rgb(84, 92, 86), both=True, fine=.5)
        v.casts(*[[(m + k, y, z) for y, z in ((6.8, 4.1), (6.8, 3.2), (9.3, 1.5), (9.3, 1.9))] for k in (-1.7, 1.7)]); v.casts(*[[(m + k, -y, z) for y, z in ((6.8, 4.1), (6.8, 3.2), (9.3, 1.5), (9.3, 1.9))] for k in (-1.7, 1.7)])
        v.box(sorted((e + s * .1, e + s * 1.1)), (-4.8, 4.8), (3.3, 4.7), rusted(rgb(146, 104, 100), .4, 57, dirt=.3), fine=.7); [v.cast_box((e - .22, e + .22), (y - .22, y + .22), (5, 16.8), g=0) for y in (-6.75, 6.75)]; v.cast_box((e - .15, e + .15), (-6.7, 6.7), (9.6, 9.95), g=0)
    v.cast_box((-15.8, 15.6), (-6.7, 6.7), (5, 16.9)); v.cast_box((-20.5, 20.4), (-6.9, 6.9), (4.4, 5.15), g=.03); v.cast_long([(-7.8, 16.7), (-7.8, 16.95), (-5.4, 17.95), (0, 18.85), (5.4, 17.95), (7.8, 16.95), (7.8, 16.7)], -20.5, 20.4); v.cast_box((-6.5, 6.2), (-6.1, 6.1), (17, 21.6)); v.cast_long([(-6.9, 21.3), (-6.9, 21.6), (-4.8, 22.45), (0, 23.35), (4.8, 22.45), (6.9, 21.6), (6.9, 21.3)], -8.1, 7.9)
    v.cast_round([(-.5, 2), (1.05, 2)], cols=10, M=put((3.24, .03, 23), UP)); [v.cast_box((-14 * s - .8, -14 * s + .8), (-.8, .8), (18, 21.1)) for s in (-1, 1)]
    v.on('MESH04')                                                       # the fan: the game may turn it
    v.fan((3.24, .03, 23.72), 1.64)
    return v
AXLES_OF_VAN = (-19.6, -14, 14.2, 19.8)


# ---------------------------------------------------------------- the engine
def engine():
    """A steam engine in a casing of steel: a red band along its sides, three chimneys, a round front with one great lamp, a plough of bars before it, six tall wheels, and the driver's cab behind."""
    steel, pale, deep = rusted(rgb(94, 104, 98), .4, 61, rust=rgb(104, 92, 78), dirt=.2), rusted(rgb(108, 116, 106), .5, 62, rust=rgb(104, 104, 90), tone=.24), rusted(rgb(58, 68, 66), .35, 63, rust=rgb(88, 76, 64), dirt=.3); RED, LINE = rgb(168, 24, 18), rgb(206, 202, 188); blue = rusted(rgb(92, 106, 134), .25, 64, rust=rgb(92, 84, 82), dirt=.2)
    v = Train(steel, bright=.9, strip=128, hides=('MESH06', 'MESH26', 'PLANE16', 'PLANE26')); tall = 4.25; v.rims = [(tall, 0, .6, (15, True)), (tall, .62, 1, (15, False))]; v.on('NGON02')
    v.roll((-12.1, -1, 9.9), tall, (4.9, 6.5), 20); v.roll((-28.5, -22.1, 18.3, 27.6), tall * .6, (4.7, 6.1), 12, rim=1)
    # The casing: upright walls, a round back; before it a wider one that is cut off aslant; then the nose
    def skin(c):
        steel(c); k = c.col.copy(); pale(c); high = step(17.6, 18.3, c.z + .4 * (cloud(c.P, .3, 65, 2) - .5)); c.col = mix(k, c.col, high); k = c.col.copy(); deep(c); c.col = mix(c.col, k, step(12.6, 12.8, c.z))
        wall = 1 - step(.5, .7, c.N[:, 2]); c.lay(wall * band(13.3, 16.4, c.z, .05), LINE); c.lay(wall * band(13.62, 16.08, c.z, .05), RED * (1 + .2 * (cloud(c.P * V(1, 1, .2), .3, 66, 2)[:, None] - .5))); seams(c, c.z - 18.6, .2, .4 * wall); rivets(c, c.z - 19.25, c.x, .8 * wall, 1.15, .24)
        c.lay(.4 * step(2.4, .6, np.abs(c.y)) * step(.8, .95, c.N[:, 2]), rgb(176, 180, 170)); c.lay(.7 * band(18.2, 21.2, c.z, .6) * step(.48, .66, cloud(c.P * V(.3, 0, .16), 1, 69, 4)), rgb(56, 64, 58)); k = np.min([np.hypot((c.x - x + 1.6) / 2.2, c.y) for x in (19.2, .4, -15.6)], 0); c.lay(.45 * step(3.6, 1.6, k), rgb(66, 64, 62))
    def sooted(c):
        """Soot and rain have run down its round back, in short ragged streaks that end above the red band."""
        top = step(.1, .3, c.N[:, 2]); u = np.c_[c.x * 1.3, c.z * .07, 0 * c.x + 50. * (c.y > 0)]; n = step(.5, .74, cloud(u, 1, 126, 3)); c.lay(.6 * top * step(.08, .3, n - np.abs((c.z - 19.9) / 3.)), rgb(44, 54, 50)); c.lay(.35 * top * step(.56, .7, cloud(u * V(.8, 1, 1), 1, 127, 3)) * step(23, 20.5, c.z), rgb(150, 158, 146))
    def casing(c): skin(c); sooted(c); seams(c, np.where(c.z > 17, every(c.x, 7.9, -2.), 9), .18, .32)
    back = lambda g=0.: arch(7.5 + g, 9.4, 16.6, 22.3 + g, 5, 2.2); v.add(loft([at_x(x, back()) for x in (-26.8, 21)], 40, (False, False)), casing)
    front = arch(8.35, 9.4, 17.6, 23.75, 5, 2.9); low_ = np.array([(y, z if z < 17.6 else 17.6 + (z - 17.6) * .8) for y, z in front]); slant = lambda q, x0: np.array([(x0 + .85 * max(0, 23.7 - max(z, 12.7)) + max(0, 12.7 - z) * 2.6, y, z) for y, z in q]); v.add(loft([slant(back(-.1), 4.8), slant(front, 4.8), slant(front, 5.6), at_x(24.2, front), at_x(28.8, low_)], 24, (False, False)), lambda c: (skin(c), sooted(c), c.lay(.8 * (c.N[:, 0] < -.5), rgb(40, 46, 44)), seams(c, np.where(c.z > 17, c.x - 24.2, 9), .2, .35)))
    v.add([face(at_x(28.8, low_)[::-1], V(1., 0, 0))], deep); t = np.radians(np.arange(20) * 18); v.add(loft([[(x, .1 + np.cos(q) * r * w, m + np.sin(q) * r) for q in t] for x, r, w, m in ((28.6, 6.9, 1.08, 15.4), (30.2, 6.7, 1.05, 15.4), (31.7, 6.2, 1.02, 15.2), (33, 5.2, 1, 15))], 40, (False, False)), lambda c: (pale(c), np.multiply(c.col, 1.24, out=c.col), c.lay(.45 * step(14, 9, c.z), rgb(56, 64, 62)), seams(c, c.x - 29.1, .2, .4)))
    v.round([(-1, 5.25), (.1, 5.25), (.35, 4.9), (.35, 4.3), (.05, 4.2), (.3, 2.6), (.3, 0)], put((32.9, .1, 15)), lambda c: (c.lay(c.all, rgb(44, 46, 46)), c.lay(band(4.35, 5.3, np.hypot(c.b, c.c), .05), rgb(112, 114, 110)), rivets(c, np.hypot(c.b, c.c) - 4.65, np.arctan2(c.c, c.b) * 4.65, 1, 1.2, .25)), 20)
    def lens(c): q = np.hypot(c.b, c.c); c.lay(c.all, rgb(168, 170, 166)); on = step(2.05, 1.95, q) * step(.9, .95, c.LN[:, 0]); c.lay(on, rgb(250, 248, 236)); c.col = c.col * (1 - .2 * on * np.exp(-((q - 1.1) / .12) ** 2))[:, None]; c.bare = np.maximum(c.bare, on); c.rough = np.where(on > .5, .3, c.rough)
    v.round([(-.5, 2.5), (.75, 2.5), (.9, 2.3), (.9, 2.05), (.7, 2), (.85, 1), (.9, 0)], put((33.1, .1, 15.7)), lens, 18)
    # Three chimneys with open mouths
    for x in (19.23, .41, -15.56): v.round([(-.7, 2.5), (.7, 1.75), (2.1, 1.75), (2.25, 1.95), (2.85, 1.95), (2.85, 1.35), (.9, 0)], put((x, .08, 22.5), UP), lambda c: (pale(c), c.lay(step(1.38, 1.3, np.hypot(c.b, c.c)), BLACK * .4), c.lay(.6 * band(2.2, 3, c.a), rgb(84, 80, 76)), np.subtract(c.lies, step(1.5, 1.3, np.hypot(c.b, c.c)), out=c.lies)), 14)
    v.add(loft([at_x(x, arch(6.4, 19.8, 19.8, 22.95, 5, 2.3)) for x in (-.3, .3)], 50, (True, True)), pale, [put((x, 0, 0)) for x in (-25.4, -24.2, -23)], fine=.7)
    # The frame, a board to walk on along each side, pipes, steps
    v.box((-31, 27), (-4.6, 4.6), (2.6, 9.5), DARK * 1.1, fine=.25); v.box((-31.2, 20), (4.5, 5.9), (6.6, 9.4), rusted(rgb(58, 66, 74), .3, 67), both=True, fine=.6)
    def board(c): deep(c); c.lay((1 - step(.5, .8, np.abs(c.N[:, 2]))) * .8, LINE * .7)
    v.box((-26.6, 20.2), (7.2, 7.95), (9.1, 9.5), board, both=True, fine=.7)
    v.tube([(-26, 7.8, 10.6), (13, 7.8, 10.6), (19.5, 7.9, 10)], .28, rgb(112, 98, 80), 5, both=True)
    # Cylinders. No rod joins the tall wheels: only their pictures turn, and a rod that stands still says that nothing drives them; the weight on each wheel goes round.
    v.round([(-.9, 0), (-.9, .7), (-.3, .8), (-.3, 2.35), (9.6, 2.35), (9.6, 1.9), (9.95, 1.75), (9.95, 0)], put((19.95, 7.5, 7.35)), lambda c: (blue(c), rivets(c, c.a - .5, np.arctan2(c.c, c.b) * 2.35, .8, .95), rivets(c, c.a - 9., np.arctan2(c.c, c.b) * 2.35, .8, .95), seams(c, c.a - 1.1, .16, .4), seams(c, c.a - 8.5, .16, .4)), 16, both=True)
    v.round([(0, 0), (0, 1), (7.4, 1), (7.4, 0)], put((20.9, 7.5, 10.4)), blue, 10, both=True); v.rods([((16.2, s * 7.3, 6.7), (19.5, s * 7.4, 7.2)) for s in (-1, 1)], .3, rgb(70, 70, 68), 5)
    v.round([(0, .95), (.5, .9), (.6, 0)], [put((x, 6.4, tall), LEFT) for x in (-12.1, -1, 9.9)], rgb(98, 100, 98), 8, both=True, fine=.7)
    # The plough
    v.add(solid([[(29.2, -4.7, 8), (29.2, 4.7, 8), (30.2, 4.7, 8), (30.2, -4.7, 8)], [(29.2, -4.9, 2.8), (29.2, 4.9, 2.8), (33.4, 4.5, 2.8), (33.4, -4.5, 2.8)]], 0), DARK, fine=.3); v.add(solid([[(30, -4.5, 7.7), (30, 4.5, 7.7), (30.6, 4.5, 7.7), (31.2, 0, 7.7), (30.6, -4.5, 7.7)], [(30, -4.9, 2.8), (30, 4.9, 2.8), (33.2, 4.8, 2.8), (36.9, 0, 2.8), (33.2, -4.8, 2.8)]], 0), DARK * 1.3, fine=.4)
    bar = rgb(132, 136, 120); v.rods([((30.8 + .7 * (1 - abs(y) / 4.8), y * .95, 7.8), (33.3 + 3.9 * (1 - abs(y) / 4.8), y, 2.9)) for y in np.linspace(-4.8, 4.8, 11)], .3, lambda c: (c.lay(c.all, bar), c.lay(.4 * step(.55, .9, c.a), SOIL)), 5, fine=.8)
    v.tube([(33.2, 4.9, 2.95), (37.2, 0, 2.95), (33.2, -4.9, 2.95)], .4, bar, 5); v.tube([(30.7, 4.7, 7.9), (31.4, 0, 7.9), (30.7, -4.7, 7.9)], .42, bar, 5)
    # The cab: dark walls, lit windows, a broad roof with slanted sides
    def cabin(c):
        deep(c); ahead = np.abs(c.N[:, 0]) > .7; u = np.where(ahead, c.y, c.x + 32.5); d = inside(np.abs(u) - 2.05, c.z - 15.1, (1.75, 2.1)); d = np.where(ahead & (c.N[:, 0] > 0), 9, d); pane(c, d, rgb(150, 122, 84), rgb(198, 194, 180), .42); on = step(.04, -.04, d); c.lay(on * (.45 + .4 * step(13.4, 16.6, c.z)) * step(.1, .2, np.abs((c.z - 13) % 1.05 - .5) + .1), rgb(206, 172, 116)); seams(c, c.z - 11.3, .16, .35); rivets(c, c.z - 10.3, u, .6, 1.2)
    v.box((-38.8, -26.6), (-8.1, 8.1), (9.7, 20.3), cabin)
    def cover(c):
        """Pale and worn at both sides; along the top a field of dark blue-green, and from its ragged edges soot has run down in streaks."""
        pale(c); y = np.abs(c.y); left = 60. * (c.y > 0); flow = lambda often, k, slow=.07: cloud(np.c_[c.x * often, y * slow, 0 * y + left], 1, 120 + k, 3); drip = flow(1.5, 1); end = 4.5 + 1.2 * (cloud(np.c_[c.x * .9, 0 * y + left, 0 * y], 1, 124, 3) - .5); gone = (y - end) / 7.
        c.lay(.45 * step(.5, .68, flow(.5, 2, .12)), rgb(150, 158, 146)); c.lay(.85 * step(.14, .26, step(.46, .72, drip) - gone) * step(0, .3, y - end), rgb(38, 50, 48)); c.lay(.5 * step(.55, .7, flow(2.2, 3, .05)) * step(4, 6, y), rgb(58, 66, 60))
        c.lay(.94 * step(.25, -.25, y - end), rgb(30, 46, 48) * (.8 + .5 * flow(.35, 4, .5))[:, None]); c.lay(.4 * step(.25, -.25, y - end) * step(.54, .7, flow(1.1, 5, .3)), rgb(62, 82, 80)); seams(c, every(c.x, 6.15, -32.8), .16, .25); c.lay(.5 * step(9.7, 10.4, y) * step(.35, .6, drip), rgb(44, 50, 48))
    over = np.linspace(-1, 1, 15); v.add(loft([at_x(x, [(-10.55, 19.9), *[(q * 10.55, 24 - 3.65 * abs(q) ** 2.2) for q in over], (10.55, 19.9)]) for x in (-39.1, -26.3)], 28), cover)
    for s in (-1, 1): v.ladder((-33, s * 7.5, 2.9), 7, (1.3, 0, 0), 4, rgb(176, 172, 162), .17)
    v.box((-38.2, -27), (-5.4, 5.4), (4.2, 9.8), deep, fine=.5); v.coupling(-39.9, 3.8)
    v.cast_long(arch(7.35, 9.5, 16.6, 22.1, 3, 2.2), -26.7, 20.9); v.cast_long(arch(8.2, 9.5, 17.6, 23.5, 3, 2.9), 14.3, 28.6); v.cast_round([(28.3, 6.6), (30.1, 6.4), (31.6, 5.9), (33.2, 4.9)], (.1, 15.3), 14); [v.cast_round([(-.7, 1.7), (2.8, 1.7)], cols=8, M=put((x, .08, 22.5), UP)) for x in (19.23, .41, -15.56)]
    v.cast_box((-31, 27), (-4.6, 4.6), (2.6, 9.5)); v.cast_side([(-15.2, 1.2), (13, 1.2), (13.8, 4), (13, 8), (-15.2, 8), (-16, 4)], (4.5, 6.3), True); [v.cast_side([(a, 1.2), (b, 1.2), (b, 4.4), (a, 4.4)], (4.3, 5.9), True) for a, b in ((-30.4, -20.2), (16.4, 29.5))]; v.cast_box((-26.6, 20.2), (5, 7.95), (9.1, 9.5), True, .05)
    [v.cast_round([(-.3, 2.2), (9.6, 2.2)], cols=8, M=put((19.95, s * 7.5, 7.35))) for s in (-1, 1)]; v.cast_box((-38.8, -26.6), (-8.1, 8.1), (9.7, 20.3)); v.cast_box((-38.2, -27), (-5.4, 5.4), (4.2, 9.8)); v.cast_long([(-10.4, 19.95), (-10.4, 20.25), (-7.8, 21.95), (-4, 23.4), (0, 23.85), (4, 23.4), (7.8, 21.95), (10.4, 20.25), (10.4, 19.95)], -39, -26.4);
    v.casts([(29.4, -4.7, 2.9), (33, -4.6, 2.9), (36.5, 0, 2.9), (33, 4.6, 2.9), (29.4, 4.7, 2.9)], [(29.4, -4.3, 7.6), (30.4, -4.3, 7.6), (31, 0, 7.6), (30.4, 4.3, 7.6), (29.4, 4.3, 7.6)])
    return v


# ---------------------------------------------------------------- the rocket and what carries it
YELLOW, ARM = rgb(186, 130, 30), rgb(50, 50, 54)

def half_round(x_r, mid, cols=9):
    """The left half of a round body along X, for what has both sides alike: (x, radius) from behind to ahead."""
    a = np.radians(np.linspace(-90, 90, cols)); return loft([[(x, np.cos(t) * r, mid + np.sin(t) * r) for t in a] for x, r in x_r], 24, (False, False), False)

def rocket(v, d=0., cols=10):
    """A rocket of white and grey steel with red bands: six long boosters that run to points around its body, a cone, and the tower that would save its crew. d: how far along the track."""
    v.on('ROCKET_4_TRANS'); mid = 26.35; white, grey, dark, red = rgb(192, 194, 199), rgb(114, 116, 120), rgb(64, 66, 70), rgb(158, 24, 20)
    def steel(c, tone):
        """Old metal that has flown: streaks along it, pale and brown."""
        q = cloud(c.P * V(.16, 1, 1), .5, 81, 4); c.lay(c.all, tone); c.col = c.col * (.74 + .52 * q)[:, None]; c.lay(.35 * step(.54, .64, cloud(c.P * V(.12, 1, 1), .6, 84, 3)), tone * 1.25 + .04); c.lay(.35 * step(.45, .36, cloud(c.P * V(.2, 1, 1), .5, 86, 3)), rgb(104, 94, 88))
    def scorched(c, amount, seed, black=rgb(38, 37, 39)):
        """Soot that breaks up: wholly black where amount is 1, torn into large ragged spots where it is .5, gone at 0."""
        k = .45 * cloud(c.P * V(.3, 1, 1), .3, seed, 2) + .55 * cloud(c.P * V(.3, 1, 1), 1., seed + 2, 4) + .5 * (amount - .5); c.lay(.6 * step(.33, .5, k), rgb(112, 104, 100)); c.lay(.88 * step(.43, .61, k), black)          # with a hard edge, or of one size, it would be a camouflage
    def bands(c):
        x = c.x - d; steel(c, white); turn = np.arctan2(c.z - mid, c.y) * 4.4
        for a, b, tone in ((-80, -7.5, rgb(158, 154, 152)), (-7.5, -1.5, dark), (-1.5, 10, red), (17, 31, dark), (41.5, 45.2, red)): k = c.col.copy(); steel(c, tone); c.col = mix(k, c.col, band(a, b, x, .06))
        on = lambda a, b: band(a, b, x, .05); scorched(c, .62 * on(-16, -7.5) + .1 * on(-80, -16) + .28 * on(-1.5, 10) + .42 * on(10, 17) + .34 * on(31, 41.5) + .22 * on(41.5, 45.2) + .2 * on(45.2, 54), 82); k = on(17, 31) + on(-7.5, -1.5); c.lay(.55 * k * step(.53, .6, cloud(c.P * V(.5, 1, 1), .55, 88, 3)), rgb(150, 146, 144))
        hatched(c, x + .4, turn, on(-16, -7.7) + on(10.3, 17) + on(31.3, 41.3), 91); hatched(c, x, turn, on(17.2, 30.8) + on(-7.3, -1.7), 92, 2.3, 2.7, rgb(14, 14, 16), .7);
        for q in (-7.5, -1.5, 10, 17, 31, 41.5, 45.3): seams(c, x - q, .16, .45)
    v.add(half_round([(a + d, r) for a, r in ((-69.5, 3.4), (-30, 4.3), (-17, 4.5), (45.3, 4.5), (47, 4.05), (52.6, .95), (53.4, .5))], mid, 9), bands, both=True)
    v.round([(0, .62), (5, .5), (5.2, .34), (11, .3), (17.5, .12), (17.6, 0)], put((53.2 + d, 0, mid)), lambda c: (c.lay(c.all, mix(rgb(64, 64, 66), rgb(176, 178, 182), step(6, 12, c.a)))), 6, fine=.6)
    # The boosters have one picture, that of an upper one. Each leans inwards, to its point
    def booster(c):
        x = c.x - d; steel(c, rgb(176, 175, 180)); low = step(-.2, 1, c.N[:, 2]); scorched(c, .88 * step(-43, -64, x) + .46 * step(-20, -50, x) - .1 * low + .1, 95); c.lay(.5 * step(-38, -52, x) * step(.52, .64, cloud(c.P * V(.35, 1, 1), .8, 97, 4)), rgb(118, 112, 112));
        k = c.col.copy(); steel(c, red); scorched(c, .2 + .35 * step(-66.5, -69.5, x), 98, rgb(52, 14, 14)); c.col = mix(k, c.col, step(-63.1, -63.4, x))
        for q in (-63.3, -46, -32): seams(c, x - q, .17, .45)
        c.lay(.8 * step(-69.4, -69.6, x), rgb(40, 36, 34))
    a = np.radians(np.arange(10) * 36); rings = [[(x + d, r * np.sin(t), q + r * np.cos(t)) for t in a] for x, q, r in ((-69.7, 6.2, 3.75), (-63.3, 6., 3.55), (-46, 5.2, 2.9), (-31, 4.3, 1.9), (-16.6, 4.45, .12))]; axis = put((0, 0, mid)); turns = [axis @ put(turn=about('x', 30 + 60 * i)) for i in range(6)]
    v.add(loft(rings, 50, (True, False)), booster, turns); v.cast_round([(x + d, r) for x, r in ((-69.3, 3.3), (-30, 4.2), (-17, 4.35), (45.3, 4.35), (47, 3.95), (52.6, .85), (53.3, .4))], (0, mid), 12 if cols > 8 else 9); v.cast_round([(53 + d, .45), (58 + d, .35), (70.5 + d, .07)], (0, mid), 5)
    for i in range(6): t = np.radians(np.arange(6) * 60) if cols > 8 else np.radians(np.arange(5) * 72); v.casts(*[np.array([(x + d, r * np.sin(q), m + r * np.cos(q)) for q in t]) @ about('x', 30 + 60 * i).T + V(0, 0, mid) for x, m, r in ((-69.5, 6.2, 3.6), (-63.3, 6., 3.4), (-31, 4.3, 1.75), (-17, 4.45, .08)) if cols > 8 or x != -63.3])
    bell = [(0, .8), (1.35, 1.3), (.5, .15)]; v.round(bell, [axis @ put((-69.6 + d, 0, 0)) @ M @ put(turn=turned(('z', 180))) for M in [put(turn=about('x', 30 + 60 * i)) @ put((0, 1.75 * np.sin(t), 6.2 + 1.75 * np.cos(t))) for i in range(6) for t in (0, 2.09, 4.19)] + [put((0, 1.5 * np.sin(t), 1.5 * np.cos(t))) for t in (0, 2.09, 4.19)]], lambda c: (c.lay(c.all, rgb(132, 118, 116)), c.lay(step(.02, -.1, np.hypot(c.b, c.c) - 1.06) * (c.LN[:, 0] > .1), rgb(150, 24, 22)), c.lay(.85 * step(.95, .3, np.hypot(c.b, c.c)) * (c.LN[:, 0] > .1), rgb(30, 12, 12))), 7 if cols > 8 else 5, fine=.6)
    v.add([face(np.array([(-69.35 + d, 3.5 * np.cos(t), mid + 3.5 * np.sin(t)) for t in np.radians(np.arange(12) * -30)]), V(-1., 0, 0))], rgb(58, 46, 46), fine=.5)          # between the boosters one would look into an empty body
    # Six broad red plates that lie folded round the upper stage, each hinged ahead and standing off behind: thin ones on edge are thorns
    def plate(c): x = c.x - d; e = np.minimum(np.minimum(x - 24, 28.3 - x), 1.7 - np.abs(c.b)); c.lay(c.all, rgb(160, 25, 20)); c.col = c.col * (.8 + .4 * cloud(c.P * V(.3, 1, 1), .7, 99, 3))[:, None]; c.lay(.4 * step(.4, .15, e), rgb(196, 76, 62)); c.lay(.5 * step(.58, .7, cloud(c.P * V(.4, 1, 1), 1., 98, 3)), rgb(70, 22, 20))
    v.add(solid([[(24 + d, -1.7, 5.25), (28.3 + d, -1.7, 4.3), (28.3 + d, 1.7, 4.3), (24 + d, 1.7, 5.25)], [(24 + d, -1.7, 5.5), (28.3 + d, -1.7, 4.6), (28.3 + d, 1.7, 4.6), (24 + d, 1.7, 5.5)]], 0), plate, [axis @ put(turn=about('x', 60 * i)) for i in range(6)], fine=.9)

def transporter(v, d=0., cols=10):
    """The car under the rocket: a yellow girder on four bogies, engines in grey housings at both sides, three forks in which the rocket lies, a cage for who works them. d: how far along the track."""
    v.on('ROCKET_TRANS'); P = lambda *q: [(x + d, z) for x, z in q]; under = rusted(rgb(78, 64, 58), .35, 91, dirt=.3); old, lighter = rusted(rgb(74, 76, 80), .5, 92, rust=rgb(84, 68, 56), dirt=.55, foot=8.5, ridge=False, tone=.4), rusted(rgb(84, 87, 91), .5, 93, rust=rgb(92, 76, 62), dirt=.55, foot=7.6, ridge=False, tone=.4)
    def worn(coat):
        """Dark steel, oily in patches, and rubbed to bare metal along its edges in lengths: that is what makes it heavy."""
        def paint(c): coat(c); q = cloud(c.P * V(.35, 1, 1), .5, 141, 4); c.lay(.5 * step(.5, .64, q), rgb(40, 41, 44)); c.lay(.35 * step(.42, .32, q), rgb(112, 114, 116)); c.lay(.75 * step(.34, .16, c.edge + .5 * (cloud(c.P, .7, 142, 3) - .5)) * step(.4, .52, cloud(c.P, .35, 143, 2)), rgb(164, 166, 166))
        return paint
    grey, pale = worn(old), worn(lighter); paint = rusted(YELLOW, .4, 94, rust=rgb(158, 104, 40), dirt=0, ridge=False)
    v.roll([x + d for x in (-44.8, -38.3, -16.3, -9.8, -3.3, 3.4, 25.7, 32.2)], cols=cols, hub=False); [v.bogie(x + d, under, half=3.28) for x in (-41.55, -13.05, .05, 28.95)]
    v.hull(P((-47.6, 2.4), (36.2, 2.4), (36.2, 5.6), (-47.6, 5.6)), 4.2, under, fine=.35)
    # The girder, deepest in its middle
    def beam(c):
        paint(c); x = c.x - d; up = c.N[:, 2] > .9; hatch = np.min([inside(x - m, c.y - y, h) for m, y, h in ((-32.5, 1., (8.6, 1.5)), (-41, -2.9, (7.4, .8)), (-25, -2.6, (3.3, 1.)), (9.5, 1.6, (4., 1.1)), (9.5, -1.6, (4., 1.1)), (31, .9, (4, .8)), (31, -1.6, (5, .9)), (48.3, 0, (1.7, 1.8)))], 0); hatch = np.where(up, hatch, 9)
        c.lay(.55 * step(.05, -.1, hatch), YELLOW * 1.14); seams(c, hatch, .2, .62, .3); seams(c, np.where(up, np.min([np.abs(x - q) for q in (-56, -52, -16, 4, 16, 37)], 0), 9), .17, .35); c.lay(.5 * step(.75, .4, 4.75 - np.abs(c.y)) * up, rgb(238, 196, 92)); wall = ~up; seams(c, np.where(wall, c.z - 14.2, 9), .18, .4); seams(c, np.where(wall, every(x, 7.2), 9), .14, .22); c.lay(.35 * wall * step(14, 9, c.z), YELLOW * .55)
        q = cloud(c.P * V(.14, .5, .5), 1, 89, 4); c.lay(.4 * step(.53, .61, q), rgb(112, 74, 26)); c.lay(.3 * step(.45, .37, q), rgb(206, 156, 56))
        for m in (-61.8, 21.5, 42.4): q = inside(x - m, c.y, (2.9, 3.3)); c.lay(.85 * up * step(.05, -.05, q), rgb(118, 116, 120)); seams(c, np.where(up, q, 9), .17, .4)
    v.hull(P((-64.4, 12.8), (-25, 8.6), (6, 8.6), (50.5, 11.9), (52.1, 13.4), (52.1, 15.25), (-64.4, 15.25)), 4.9, beam); v.box((-63 + d, 51 + d), (4.7, 5.25), (14.6, 15.15), rusted(YELLOW * 1.05, .3, 95, rust=rgb(158, 104, 40), dirt=0), both=True, fine=.7)
    # The bed: one closed dark block under the girder from side to side, behind as high as the housings, before low and narrow
    def bed(c): grey(c); c.col = c.col * .5; x = c.x - d; seams(c, np.where(np.abs(c.N[:, 0]) > .7, np.minimum(np.abs(c.z - 8.4), np.abs(np.abs(c.y) - 2.1)), 9), .2, .6, .5)
    v.hull(P((-48.65, 5.5), (-13, 5.5), (-13, 8.3), (-25, 8.3), (-48.65, 10.9)), 4.5, bed, fine=.6); v.hull(P((-13.1, 5.5), (37.8, 5.5), (37.8, 7.9), (-13.1, 7.9)), 3.6, bed, fine=.5)
    v.cast_side(P((-64.3, 12.9), (-25, 8.8), (6, 8.8), (50.4, 12.1), (52, 13.5), (52, 15.15), (-64.3, 15.15)), 4.8); v.cast_side(P((-48.6, 5.6), (-13.1, 5.6), (-13.1, 7.9), (-24, 12.55), (-42, 12.55), (-48.6, 11.1)), (4.3, 9.6), True); v.cast_side(P((-48.3, 2.6), (-13, 2.6), (-13, 8.2), (-25, 8.2), (-48.3, 10.8)), 4.4); v.cast_side(P((-13.2, 2.6), (37.8, 2.6), (37.8, 7.9), (-13.2, 7.9)), 5.3); v.cast_box((-13.1 + d, 5.5 + d), (-8.1, 8.1), (5.4, 8))
    v.cast_box((-7.6 + d, 5.5 + d), (4.5, 10.85), (8, 15.1), True); v.cast_box((-14.1 + d, -1.5 + d), (5.1, 9.3), (14.5, 15.3), True)
    # The housings: behind a long one with three fans, a step that runs out in a point, a block in the middle
    def motor(c):
        grey(c); x = c.x - d; wall = c.N[:, 1] * np.sign(c.y) > .7; top = c.N[:, 2] > .8; side = lambda q: np.where(wall, q, 9.)
        for q, z in ((-44.2, 9.2), (-37.6, 9.2)): seams(c, side(inside(x - q, c.z - z, (2.7, 2.)) - .1), .16, .6, .5)
        seams(c, side(np.abs(x + 20)), .15, .5, .4); seams(c, side(c.z - 6.7), .17, .55, .4); rivets(c, side(c.z - 6.1), x, .6, 1.3)
        seams(c, np.where(top, np.minimum(inside(x + 43, np.abs(c.y) - 7.4, (3.8, .9)), inside(x + 32, np.abs(c.y) - 7.4, (5.4, .9))), 9), .16, .5, .4)
        # three vents: a dark hole with a worn rim, and in it dull blades that one only makes out near by
        k = side(np.min([np.hypot(x - q, c.z - 8.9) for q in (-32.4, -28., -23.6)], 0)); t = np.arctan2(c.z - 8.9, every(x, 4.4, -28.)); c.lay(.55 * band(1.6, 1.95, k, .1), rgb(150, 150, 148)); c.lay(step(1.68, 1.5, k), rgb(20, 20, 22)); c.lay(.5 * step(1.4, 1.2, k) * step(-.2, .6, np.sin(t * 4 + k)), rgb(106, 108, 108)); c.lay(.7 * step(.45, .3, k), rgb(96, 97, 98))
    v.hull(P((-48.7, 5.5), (-13, 5.5), (-13, 8), (-24, 12.7), (-42, 12.7), (-48.7, 11.2)), (4.4, 9.7), motor, both=True)
    v.add(solid([[(-13.2 + d, y0, z), (5.6 + d, y0, z), (38 + d, y0, z), (38 + d, y1 - 2.7, z), (5.6 + d, y1, z), (-13.2 + d, y1, z)] for z, y0, y1 in ((5.4, 3.5, 8.25), (8.05, 3.5, 8.25))], 0), pale, both=True, fine=.9)
    def block_(c): pale(c); x = c.x - d; top = c.N[:, 2] > .8; side = c.N[:, 1] * np.sign(c.y) > .7; seams(c, np.where(top, inside(x - 2.4, np.abs(c.y) - 7.7, (1.7, 1.6)), 9), .17, .4); seams(c, np.where(side, np.abs(x + 1) - .05, 9), .17, .4); seams(c, np.where(side, inside(every(x, 6.5, -4.2), c.z - 11.8, (2.7, 2.5)), 9), .15, .35)
    v.box((-7.6 + d, 5.5 + d), (4.5, 10.85), (8.3, 15.1), block_, both=True); v.box((-11.6 + d, -1.6 + d), (5.2, 9.1), (14.6, 15.5), paint, both=True, fine=.8)
    # The forks: a post, an arm to both sides, and pale jaws that hold it
    def arm(c): c.lay(c.all, ARM); c.col = c.col * (.85 + .3 * cloud(c.P, .5, 96, 2))[:, None]; c.lay(.5 * np.exp(-(c.edge / .25) ** 2), rgb(112, 112, 116))
    for x, low, knee, top, wide in ((-61.8, 13.4, 16.4, 23.4, 7.2), (21.5, 15, 21.3, 28.5, 5), (42.4, 15, 21.3, 28.5, 5)):
        m = x + d; v.box((m - 1, m + 1), (-.95, .95), (low, knee + .6), lambda c: (arm(c), c.lay(.8 * band(.35, .65, (c.P[:, 2] / 2.4) % 1, .05), rgb(96, 64, 58))), fine=.8)
        o = [(0, knee - .5), (wide - .6, knee + 1.9), (wide, knee + 2.6), (wide, top - 1.6), (wide - 1.2, top - 1.6), (wide - 1.2, knee + 3.1), (0, knee + .9)]; v.add(solid([[(q, y, z) for y, z in o] for q in (m - .85, m + .85)], 0), arm, both=True, fine=.8)
        v.box((m - 1.05, m + 1.05), (wide - 1.35, wide + .12), (top - 1.8, top), lambda c: (c.lay(c.all, rgb(104, 106, 112)), c.lay(.6 * step(.5, .9, c.c), rgb(176, 178, 182))), both=True, fine=.8)
        v.cast_box((m - .95, m + .95), (-.9, .9), (low, knee + .5), g=0)
        for s in (-1, 1): v.casts(*[[(q, s * y, z) for y, z in ((.06, knee - .4), (wide - .6, knee + 1.95), (wide - .1, knee + 2.6), (.06, knee + .8))] for q in (m - .75, m + .75)]); v.cast_box((m - .8, m + .8), sorted((s * (wide - 1.15), s * (wide - .05))), (knee + 2, top - .1), g=0)          # from .06 on: where both arms met in the same corners the shadow had a pillar down to the ground (t/leaks.py)
    # The cages with a ladder each, and behind two racks that stand out at the sides
    v.on('RTRANS_RAILS'); gold = YELLOW * 1.06; a, b = -14.2 + d, -1.4 + d
    v.rods([((x, y, 15.2), (x, y, 21.9)) for x in (a, a + 4.3, b) for y in (5.3, 9.1)], .22, gold, 4, both=True, fine=.6); v.rods([((a, y, z), (b, y, z)) for y in (5.3, 9.1) for z in (18.6, 21.9)] + [((x, 5.3, z), (x, 9.1, z)) for x in (a, b) for z in (18.6, 21.9)] + [((a + 4.3, 9.1, 15.4), (b, 9.1, 21.9))], .2, gold, 4, both=True, fine=.6)
    v.ladder((a - .35, 7.3, 8.1), 9.5, (0, .8, 0), 6, gold, .16, both=True); v.box((a + .9, a + 3.7), (5.9, 8.3), (15.1, 19.4), grey, both=True, fine=.8); v.cast_box((a + .9, a + 3.7), (5.9, 8.3), (15.1, 19.4), True); v.box((a - .2, b + .2), (5.1, 9.3), (14.95, 15.2), rgb(92, 84, 70), both=True, fine=.5)
    a, b = -47.2 + d, -34.9 + d; q = np.linspace(a, b, 7); v.rods([((a, 13.9, 6.3), (b, 13.9, 6.3)), ((a, 9.9, 6.3), (b, 9.9, 6.3)), ((a, 9.7, 6.3), (a, 13.9, 6.3)), ((b, 9.7, 6.3), (b, 13.9, 6.3))] + [((q[i], 9.9 if i % 2 else 13.9, 6.3), (q[i + 1], 13.9 if i % 2 else 9.9, 6.3)) for i in range(6)], .24, rgb(104, 106, 106), 4, both=True, fine=.6)

def diesel(v, d=0., cols=10):
    """The engine before the transporter: a long rusty body with a cream band of windows, a round front with two panes in cream and one great lamp over them, whose beam is the game's own, a deck with rails behind its plough, a fan and two vents on its roof."""
    v.on('CHASSIS'); brown, plum, cream = rgb(130, 66, 54), rgb(112, 84, 88), rgb(196, 188, 166); old = rusted(brown, .6, 101, rust=rgb(156, 80, 54)); dull = rusted(plum, .4, 102, rust=rgb(130, 80, 62), dirt=.3); pale = rusted(cream, .45, 105, rust=rgb(156, 124, 92), dirt=0); under = rusted(BOGIE * .9, .4, 103, dirt=.3); X = lambda *q: [x + d for x in q]
    v.roll(X(60.4, 65.2, 70, 95.6, 100.4, 105.2), cols=cols, hub=False)
    for m in X(65.2, 100.4):
        o = [(-7, 3.3), (-7, 4.2), (-5.6, 4.8), (5.6, 4.8), (7, 4.2), (7, 3.3), (3.4, 2.9), (-3.4, 2.9)]; v.hull([(m + a, b) for a, b in o], (5.5, 6.05), under, both=True, fine=.8); v.add([face(np.array([(m + k + x, 6.1, WHEEL + z) for k in (0,) for x, z in ((-.7, -.7), (.7, -.7), (.7, .8), (-.7, .8))])[::-1], V(0, 1., 0)) for k in (-4.8, 0, 4.8)], BOGIE * .6, both=True, fine=.6); v.box((m - 7, m + 7), (-3.6, 3.6), (1.3, 5), DARK, fine=.12)
    v.round([(-9, 0), (-8.9, 1.5), (-8.3, 1.9), (8.3, 1.9), (8.9, 1.5), (9, 0)], put((82.9 + d, 2.6, 3.5)), rusted(rgb(66, 62, 64), .4, 106, dirt=.3), 9, fine=.5, both=True)
    def wall(c):
        old(c); k = c.col.copy(); pale(c); x = c.x - d; side = np.abs(c.N[:, 1]) > .75; ahead = (x > 106.9) & ~side; high = band(14.6, 20.5, c.z, .06); c.col = mix(k, c.col * np.where(side, 1.15, 1)[:, None], high); k = c.col.copy(); dull(c); c.col = mix(k, c.col * 1.25, 1. * (ahead & (c.z < 14.6)))
        q = .4 * cloud(c.P * V(.5, .5, 1), .3, 113, 2) + .6 * cloud(c.P * V(.8, .8, 1), .8, 115, 4); low = step(14.8, 14.3, c.z) * np.where(ahead, .4, 1); c.lay(.72 * low * step(.47, .6, q), rgb(58, 36, 34)); c.lay(.55 * low * step(.42, .34, q), rgb(176, 88, 50)); runs(c, rgb(112, 70, 54), .7, 117, (20.5, 14.4), 1., 6.)
        rear = np.where((c.N[:, 0] < -.9), inside(np.abs(c.y) - 2.4, c.z - 17.4, (1.5, 1.35)), 9); pane(c, rear, rgb(36, 38, 42), rgb(92, 86, 78), .36); c.lay(step(.05, -.05, rear) * step(.3, .15, np.abs(every(c.z, .9, 17.4))) * .7, rgb(96, 90, 82))
        seams(c, c.z - 14.5, .2, .45); seams(c, np.where(side, c.z - 20.5, 9), .18, .35); seams(c, np.where(side, c.z - 7.4, 9), .18, .35); seams(c, np.where(side, every(x, 8.5, 59.2), 9), .14, .2)
        f = np.where(side, np.min([inside(x - m, c.z - 17.4, (1.9, 1.35)) for m in (63.5, 72, 80.5, 89, 97.5)], 0), 9); pane(c, f, rgb(36, 38, 42), rgb(92, 86, 78), .36); c.lay(step(.05, -.05, f) * step(.3, .15, np.abs(every(c.z, .9, 17.4))) * .7, rgb(96, 90, 82)); f2 = np.where(side, inside(x - 104, c.z - 17.6, (1.7, 1.7)), 9); pane(c, f2, wide=.4)
        u = np.where(ahead, np.abs(c.y) - 3.1, 99); w = np.maximum(inside(u, c.z - 17.4, (2.35, 1.95)), (c.z - 17.4) * .8 + u * .5 - 1.9); pane(c, w, rgb(52, 84, 98), rgb(150, 138, 118), .4); on = step(.05, -.05, w); c.lay(on * .7 * step(.35, .6, np.sin(c.y * .8 - c.z * .9 + 1)), rgb(150, 186, 196)); c.lay(on * .5 * step(16.3, 15.6, c.z), rgb(24, 32, 38))
        g = np.where(ahead, np.minimum(np.abs(c.z - 12.9 - .05 * np.abs(c.y)), np.abs(c.z - 10.4)), 9); c.lay(step(.34, .24, g), rgb(206, 200, 196)); seams(c, g - .5, .16, .4, 0); c.lay(np.where(ahead, step(.05, -.05, inside(c.y, c.z - 11.7, (2.7, .5))), 0), rgb(36, 32, 34)); q = np.where(ahead, np.hypot(np.abs(c.y) - 4.3, c.z - 11.6), 9); c.lay(step(.85, .78, q), rgb(70, 60, 60)); c.lay(step(.66, .58, q), rgb(238, 232, 210)); c.bare = np.maximum(c.bare, (q < .7) * 1.)
    v.stack([(x + d, y) for x, y in [(56, -4.4), (58.6, -6.85), (106.9, -6.85), (108.5, -5.1), (109.3, -2.6), (109.3, 2.6), (108.5, 5.1), (106.9, 6.85), (58.6, 6.85), (56, 4.4)]], [(5, 0), (20.9, 0)], wall)
    top = rusted(rgb(98, 60, 52), .7, 104, rust=rgb(134, 72, 48), tone=.4)
    def roof(c): top(c); q = .4 * cloud(c.P * V(.4, 1, 1), .4, 111, 2) + .6 * cloud(c.P * V(.6, 1, 1), .9, 112, 4); c.lay(.68 * step(.48, .6, q), rgb(58, 38, 40)); c.lay(.5 * step(.43, .34, q), rgb(164, 92, 62)); k = c.col.copy(); dull(c); c.col = mix(k, c.col * 1.05, step(2.5, 2.3, np.abs(c.y)) * .8); x = c.x - d; seams(c, np.abs(c.y) - 2.5, .18, .45); seams(c, np.abs(c.y) - 5.3, .16, .35); seams(c, every(x, 8.5, 59.2), .17, .3); c.lay(.6 * step(99, 107, x + 3 * (cloud(c.P, .3, 107, 2) - .5)), rgb(150, 80, 56)); c.lay(.5 * step(3.4, 1.2, np.hypot((x - 67) / 2.4, c.y)), rgb(40, 36, 36))
    ring = lambda k, z, a=0.: [(x + (1 - k) * (3 if x < 60 else -a) + d, y * k, z) for x, y in [(55.9, -4.4), (58.5, -6.9), (106.9, -6.9), (108.6, -5.1), (109.5, -2.6), (109.5, 2.6), (108.6, 5.1), (106.9, 6.9), (58.5, 6.9), (55.9, 4.4)]]
    v.add(loft([ring(1.01, 20.6), ring(1.01, 21.05), ring(.8, 22.15, 2), ring(.42, 22.75, 2)], 22, (False, True)), roof)
    vent = rusted(rgb(150, 150, 146), .3, 108, ridge=False, rust=rgb(112, 100, 92))
    def grille(c, a, b): vent(c); x, up = c.x - d, c.N[:, 2] > .9; c.lay(.75 * up * step(1.7, .6, np.hypot(x - 69.15, c.y)), rgb(70, 68, 66)); slats(c, np.where(up, inside(x - (a + b) / 2, c.y, ((b - a) / 2, 1.75)), 9), c.y)
    for a, b, x0, x1 in ((65, 71.1, 65.5, 67.9), (74.6, 80.7, 75.2, 80.1)): v.box((a + d, b + d), (-2.2, 2.2), (22.2, 23.9), lambda c, x0=x0, x1=x1: grille(c, x0, x1))          # the pipe stands on a plain plate beside the slats
    v.round([(-1, .5), (.9, .5), (.9, .36), (0, 0)], put((69.15 + d, 0, 23.5), UP), rgb(128, 124, 120), 8, fine=.7); v.round([(0, 2.6), (1.9, 2.5), (1.9, 2.1), (1.1, 2.05), (1.1, 0)], put((94.7 + d, .04, 22.4), UP), lambda c: (dull(c), c.lay(step(2.15, 2., np.hypot(c.b, c.c)), BLACK * .5), np.subtract(c.lies, step(2.1, 1.95, np.hypot(c.b, c.c)), out=c.lies)), 11)
    def lens(c): q = np.hypot(c.b, c.c); c.lay(c.all, rgb(74, 68, 66)); on = step(1.42, 1.34, q) * (c.LN[:, 0] > .3); c.lay(step(1.66, 1.6, q) * (c.LN[:, 0] > .3), rgb(150, 144, 138)); c.lay(on, rgb(255, 250, 232)); c.col = c.col * (1 - .15 * on * np.exp(-((q - .75) / .1) ** 2))[:, None]; c.bare = np.maximum(c.bare, on)
    v.round([(-2.5, 1.5), (.3, 1.85), (.45, 1.7), (.45, 1.45), (.2, 1.4), (.35, 0)], put((109.3 + d, 0, 20.9)), lens, 16)
    # Ahead a deck with its rails behind a plough with worn slanted bands, and the couplings
    def apron(c): under(c); up = step(.6, .9, c.N[:, 2]); q = (np.abs(c.y) - c.z * .9) / 2.6 % 1; k = (1 - up) * step(.35, .6, cloud(c.P, .45, 109, 3) + .12); c.lay(1 - up, rgb(44, 38, 36)); c.lay(k * step(.46, .52, np.abs(q - .5) * 2), rgb(206, 186, 156)); c.lay((1 - up) * .5 * step(.5, .68, cloud(c.P, .4, 110, 3)), rgb(148, 84, 58)); c.lay(up * .5, plum)
    v.stack([(105.4 + d, -7.6), (110.4 + d, -7.6), (112 + d, -5), (112.5 + d, 0), (112 + d, 5), (110.4 + d, 7.6), (105.4 + d, 7.6)], [(2.2, .35), (2.8, 0), (6.5, 0)], apron); rail = rgb(150, 140, 128); R = [(106.4, 7.15), (110.2, 7.15), (111.7, 4.9), (112.1, 1.9)]
    v.rods([((x + d, s * y, z), (u + d, s * w, z)) for s in (-1, 1) for z in (10, 8.3) for (x, y), (u, w) in zip(R, R[1:])] + [((x + d, s * y, 6.4), (x + d, s * y, 10)) for s in (-1, 1) for x, y in R], .17, rail, fine=.6)
    v.coupling(113.8 + d, paint=SOOTY); v.box((54 + d, 59 + d), (-4.2, 4.2), (2.3, 5.2), under, fine=.5)          # behind, `drawn` runs into the beam under its rear wall
    v.casts(*[[(x + d, y, z) for x, y in ((56.1, -4.3), (58.7, -6.75), (106.8, -6.75), (108.4, -5.05), (109.2, -2.5), (109.2, 2.5), (108.4, 5.05), (106.8, 6.75), (58.7, 6.75), (56.1, 4.3))] for z in (5.1, 20.8)]); v.cast_long([(-6.7, 20.5), (-6.7, 20.9), (-5.3, 21.9), (-2.8, 22.55), (2.8, 22.55), (5.3, 21.9), (6.7, 20.9), (6.7, 20.5)], 59.5 + d, 106.2 + d)
    [v.cast_box((a + d, b + d), (-2.2, 2.2), (22, 23.9)) for a, b in ((65, 71.1), (74.6, 80.7))]; v.cast_round([(-1, 2.45), (1.85, 2.4)], cols=10, M=put((94.7 + d, .04, 22.4), UP)); v.cast_round([(-2.5, 1.4), (.1, 1.7)], cols=8, M=put((109.3 + d, 0, 20.9))); v.casts(*[[(x + d, y, z) for x, y in ((105.4, -7.4), (110.3, -7.4), (111.8, -4.9), (112.3, 0), (111.8, 4.9), (110.3, 7.4), (105.4, 7.4))] for z in (2.4, 6.4)])
    for m in X(65.2, 100.4): v.cast_side([(m - 7.1, 2.5), (m - 6.1, .6), (m + 6.1, .6), (m + 7.1, 2.5), (m + 6.8, 5), (m - 6.8, 5)], 5.3)
    v.cast_box((74 + d, 91.8 + d), (-4.3, 4.3), (1.8, 5.2))
    v.on('MESH03')
    v.fan((94.71 + d, .04, 23.95), 2.04)

def carrier(ahead, loaded):
    """The transporter: by itself at the end of a train (ahead: False), or with the flat car and the diesel before it, all in one; with its rocket or without."""
    v = Train(rusted(rgb(112, 116, 122), .35, 92), bright=.95, strip=48, quality=66 if ahead else 82, hides=('STEAM02',) if ahead else ()); v.rims = [(WHEEL, 0, 1, (9, False))]; d = -51.72 if ahead else 0.; cols = 8 if ahead else 10
    transporter(v, d, cols); v.coupling(-54.5 + d, paint=SOOTY, back=8)
    if loaded: rocket(v, d, cols)
    if ahead: v.on('ROCKET_TRANS'); flat(v, 22.3, cols); v.drawn(-13.3, -7.6); v.drawn(50.2, 54.3); diesel(v, 0., cols)
    else: v.on('ROCKET_TRANS'); v.coupling(43, paint=SOOTY, back=8)
    return v


ALL = dict(cvtrneng2=engine, cvtrncab=van, cvtrnbox01=box_ribbed, cvtrnbox02=box_plates, cvtrnbox03=box_framed, cvtrncoal=coal, cvtrntank=oil, cvbaikflat=flat,
           cvbaikrcar=lambda: carrier(False, True), cvbaiktrans=lambda: carrier(True, True), cvbaiktransnr=lambda: carrier(True, False))
