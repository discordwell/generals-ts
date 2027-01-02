# The SCUD launcher of the GLA: a carrier on eight wheels, as long as two tanks, with a cab on each side and between them the missile on its back. Before it fires, the cradle rises upright with the missile about the axle at the rear.
#
# Scrap brings it a better missile. The game shows one of three, each with its cradle: TURRET, TURRETEL and WEAPONA01 | TURRETUP01, .. | TURRETUP02, .. It hides the missile once it has flown, so the cradle has to be whole below it ('empty').
from vehicles.convoy_parts import *
from vehicles import convoy_parts

WALL, CABIN = rgb(240, 216, 156), rgb(208, 180, 116)          # its walls are seen from as near as a wheel in two films: pale sand with little dirt, or all of it is brown; those of its cabs, which stand in the light, are of a deeper ochre
def weathered(top, wall, stain=.6, seed=1): return convoy_parts.weathered(top, wall, stain * .85, seed, soil=rgb(140, 112, 74))

REPLACES, DAMAGED = ['uvscudlchr', 'uvscudlchrhd'], 'uvscudlchr_d'
AXIS, AXLE = 11.83, (-23.2, 9.15)          # how high the middle of the missile lies; what the cradle turns about
BODY, BAND, FLAKE, RUSTY = rgb(218, 224, 200), rgb(136, 136, 104), rgb(250, 250, 240), rgb(150, 96, 52)
STATES = 's0', 's1', 's2'


def make(hurt=False):
    v = Vehicle(weathered(SAND, WALL)); v.look.update(side=.68, bright=.87 if hurt else .93); v.on('CHASSIS'); dark = lambda c: c.lay(c.all, DARK, .95); CAB, MID, TAIL = (weathered(top, wall, .7, s) for top, wall, s in ((SAND, CABIN, 3), (SAND, WALL, 9), (PALE, WALL, 15)))
    if hurt: v.fires, v.singed = [(-22, 5.8, 10.9, 3.7), (3.3, -5.4, 9.6, 4.8), (21, -5, 12.7, 3.6), (-3.6, 6.6, 9.4, 2.9)], .44

    # Below: one dark body behind the wheels, and over them a sill from end to end
    v.hull([(-24.2, 2.7), (-24.8, 6.7), (26.6, 6.7), (27.6, 5), (26, 3.2), (23, 2.5)], 4.6, dark, fine=.3); v.box((-25, 27.8), (4.6, 7.7), (6.35, 6.95), MID, both=True, fine=.6)
    for x in (12.72, -12.5): v.hull([(x - 2.25, 6.6), (x + 2.25, 6.6), (x + 1.35, 4.7), (x - 1.35, 4.7)], (5.1, 7.45), MID, both=True)
    def trough(c):
        """The floor below the missile: dark and rusty, rails along it, a joint where two plates meet."""
        c.lay(c.all, rgb(104, 78, 50)); c.lay(.6 * step(.44, .62, cloud(c.P * V(.5, 1, 1), .4, 5, 3)), rgb(66, 50, 36)); c.lay(.5 * step(.56, .7, cloud(c.P * V(.6, 1, 1), .5, 8, 2)), RUSTY)
        for x in (-8, -1.6, 6.3, 12.9, 20): c.lay(band(x - .12, x + .12, c.x, .05), BLACK); c.lay(band(x + .15, x + .35, c.x, .05) * .6, IRON)
    v.box((-22.9, 26.5), (-3.45, 3.45), (6.6, 7.6), trough, w=0)
    for y in (2.45, -2.45): v.round([(-15, 0), (-15, .48), (-3, .48), (-3, .3), (5, .3), (5, 0)], put((0, y, 8.1)), lambda c: (c.lay(c.all, mix(BAND * .7, IRON * 1.15, step(-3.05, -2.95, c.a))), c.lay(.5 * step(.55, .68, cloud(c.P, .6, 4, 2)), RUSTY)), 7, w=0, fine=.6)

    # Boxes along both sides with their lids: behind the cabs slanted, in the army's colour, and in the middle deep ones that reach down between the wheels
    for s, M in ((1, np.eye(4)), (-1, FLIP)):
        v.on('CHASSIS'); front = [(2.9, 6.8), (2.9, 10.3), (5.9, 10.3), (7.1, 9.35), (7.1, 6.8)]; v.add(solid([[(x, y, z) for y, z in front] for x in (6.6, 18.3)]), jointed(MID, 10.1), M)
        for i, (x, tone) in enumerate((((6.7, 11.3), SAND), ((11.6, 14.7), PALE), ((15, 18.2), OLIVE))): lid(v, x, (2.95, 5.85), 10.3, tone, 30 + 7 * i + s, at=M)
        v.hull([(-7.25, 9.55), (-7.25, 7.4), (-5.2, 6.6), (-3.5, 4.9), (-3.5, 1.75), (3.5, 1.75), (3.5, 4.9), (4.9, 6.6), (6.5, 7.2), (6.5, 9.55)], (3.45, 7.45), chest(s, hurt), at=M)
        tops = (((-7.2, -1.55), SAND), ((-1.25, 2.55), PALE), ((2.85, 6.45), OLIVE)) if s > 0 else (((-7.2, -3.85), OLIVE), ((-3.55, .35), PALE), ((.65, 6.45), SAND))
        for i, (x, tone) in enumerate(tops):
            if hurt and s < 0 and i == 2: burst(v, x, M); continue
            lid(v, x, (3.5, 7.45), 9.55, tone, 50 + 7 * i + s, at=M)
        v.box((-3.4, 3.4), (7.3, 7.75), (1.8, 4.75), louvre, at=[M @ hinge((3.3, 7.5, 4.7), ('y', -9), ('x', 7)) if hurt and s > 0 else M], w=.2)
        v.on('HOUSECOLOR01'); v.add(raised(solid([[(x, y, z) for y, z in ((5.95, 10.5), (7.4, 9.5), (7.4, 6.98), (7.05, 6.98), (7.05, 9.3), (5.9, 10.2))] for x in (6.62, 18.28)], .12), .5, lambda n: n[:, 2] > .3), panel(s), M)

        # Behind: a deck of ribbed iron, a crate with three lids, and a chest in the army's colour
        v.box((-16.05, -13.35), (4.1, 7.4), (7.85, 9.5), painted(4 + s, 1.3), at=[M]); v.box((-16.2, -13.2), (3.95, 7.55), (9.4, 10.25), painted(6 + s, 1.05), at=[M], w=.2); v.on('CHASSIS')
        v.box((-25, -7.3), (3.5, 8), (6.95, 7.85), deck, at=[M], w=.08); v.box((-22.6, -16.3), (4, 7.5), (7.8, 11), crate, at=[M])
        for i, (x, tone) in enumerate((((-22.6, -20.6), SAND), ((-20.35, -18.15), OLIVE), ((-17.9, -16.3), PALE))): lid(v, x, (4, 7.5), 11, tone, 70 + 7 * i + s, .22, at=M @ hinge((x[0], 4, 11), ('x', 9), ('z', 4)) if hurt and s > 0 and i == 1 else M)
        v.box((-25.3, -23.9), (4.1, 7.5), (4.75, 6.7), rear_lamps, at=[M], w=.1); cab(v, s, M, CAB, hurt)

    # The rear: a pale plate under the cradle's axle, and below it, where one looks at it from behind, the grille of the motor
    def rear(c):
        TAIL(c); back = step(.4, .7, -c.N[:, 0]); d = rounded(c.y, c.z, (-2.55, 2.55, 3.3, 8.2), .2); c.col = c.col * (1 + .7 * back)[:, None]; c.lay(back * step(.06, -.06, d), BLACK * .5); c.lay(back * step(-.1, -.2, d) * band(.3, .7, (c.z / .82) % 1, .1), IRON * .75)
    v.hull([(-25.9, 8.75), (-24.3, 2.75), (-20, 2.75), (-19, 6.6), (-17.8, 6.6), (-17.8, 8.75)], 3.3, rear); lid(v, (-25.7, -17.9), (-3.2, 3.2), 8.68, PALE, 81, .2, stain=.9)
    nose(v, MID); stack(v, hurt)
    at = {f'TIRE0{i + 1 + (4 if s < 0 else 0)}': (x, s * 5.9, 3.05) for s in (1, -1) for i, x in enumerate((17.67, 7.7, -7.56, -17.53))}; tyres(v, at, 3.22, 2.4, skew={'TIRE01': -7, 'TIRE05': -4} if hurt else {}, white=rgb(238, 234, 222) * (1.4 if hurt else 3))
    missiles(v, hurt); return v


# ---------------------------------------------------------------- the carrier
def jointed(coat_, z):
    """What lies between its lids is black."""
    return lambda c: (coat_(c), c.lay(step(.7, .9, c.N[:, 2]) * (c.z > z), BLACK * .6))
def chest(s, hurt=False):
    """Deep boxes with doors, a handle on each, and below them a tank."""
    coat_ = jointed(weathered(SAND, WALL, .6, 11 + s), 9.4)
    def paint(c):
        coat_(c); side = step(.5, .8, c.LN[:, 1]); seam(c, side, np.abs(c.x) - 3.45, .12, .7); seam(c, side * (c.z > 5), c.x, .12, .7); seam(c, side, c.z - 8.55, .1, .6); seam(c, side, c.z - 4.95, .12, .7)
        c.lay(side * step(.05, -.05, rounded(np.abs(c.x), c.z, (1.2, 2.3, 5.6, 5.95), .1)), BLACK); patch(c, -4.9 if s > 0 else 2.1, s, 7.6 if s > 0 else 7.2, (1.5, .85), OLIVE * .8, -7 * s, 4); s < 0 and patch(c, -1.6, s, 6.6, (.9, 1.1), OCHRE * .8, 5, 6)
        if hurt and s > 0: shots(c, [(-1.1, 7.45, 7.8), (.6, 7.45, 6.4), (1.9, 7.45, 7.6), (4.3, 7.45, 8.1)], .42)
    return paint
def louvre(c):
    weathered(OLIVE, rgb(142, 138, 96), .4, 13)(c); side = step(.5, .8, c.LN[:, 1]); slots(c, side, c.a, c.c, (1.9, .75), 5); c.lay(side * step(.24, .16, np.hypot(np.abs(c.a) - 2.7, np.abs(c.c) - .8)), BLACK)
def crate(c): jointed(weathered(PALE, rgb(192, 176, 130), .5, 17), 10.8)(c); side = step(.5, .8, np.abs(c.LN[:, 1])); c.lay(side * step(.06, -.04, rounded(np.abs(c.a), c.c, (1.5, 2.1, .7, 1.5), .1)), BLACK); seam(c, side, c.c - .5, .1, .5)
def deck(c):
    """Ribbed iron, its ribs along the vehicle."""
    grooves(c, c.b, .74, rgb(206, 198, 194), .55, .3); c.lay(.75 * step(.1, -.3, rounded(c.x, np.abs(c.y), (-23, -12.8, 3.8, 7.7), .4)), DARK)
def panel(s):
    """The slanted plate in the army's colour: three fields, a dark joint between them."""
    coat_ = painted(20 + s, 1.12)
    def paint(c): coat_(c); [seam(c, c.all, c.x - x, .1, .5) for x in (10.5, 14.4)]
    return paint
def rear_lamps(c):
    c.lay(c.all, BROWN); back = step(.5, .8, -c.LN[:, 0])
    for y, colour in ((-.85, rgb(214, 66, 40) * 1.6), (.85, rgb(232, 226, 206) * 1.5)): d = np.hypot(c.b - y, c.c); c.lay(back * step(.74, .68, d), BLACK); c.lay(back * step(.56, .5, d), colour, .3)
def cab(v, s, M, coat_, hurt):
    """A cab for two behind each other, narrow and high: black panes that lean forward, a door, a lid on its roof, below it two lamps."""
    out, broken = [(18.4, 12.5), (25.8, 12.55), (28.5, 11.9), (27.95, 8.3), (28.15, 7.9), (28.15, 5.3), (27, 3.9), (22, 3.9), (20.3, 6.8), (18.4, 6.8)], hurt and s < 0
    def paint(c):
        """Its side is pale sheet like the edge of its roof: a door in a dark joint whose lower half is plain, a window in it no larger than it has to be, a broad post, and a second small pane ahead. Glass from post to post is one black block from where one plays."""
        coat_(c); ahead = step(.5, .8, c.N[:, 0]); side = step(.5, .8, np.abs(c.LN[:, 1])); up = (c.z - 8.6) / 3.2; c.col = c.col * (1 + .25 * ahead + .42 * side)[:, None]; door = rounded(c.x, c.z, (20.7, 25.2, 4.6, 12.1), .4); c.lay(side * step(0, -.1, door) * (.5 - .3 * step(.5, .66, cloud(c.P * V(1, 1, .3), .6, 7, 2))), mix(SAND, PALE, .5) * (1.3 + .35 * step(8.8, 8.4, c.z))[:, None])
        for k, lo, hi, low, high, part in ((ahead, 3.85, 5.4, 8.65, 11.75, c.b), (ahead, 5.6, 7.15, 8.65, 11.75, c.b), (side, 21.35, 24.55, 9.1, 11.55, c.x), (side, 26.05, 27.35, 9.3, 11.35, c.x)):
            d = rounded(part, c.z, (lo, hi, low, high), .3); part is c.x and c.lay(side * .8 * band(.1, .42, d, .06), PALE * 1.3); pane(c, k, d, up, rgb(40, 50, 52)); a, b = (part - (lo + hi) / 2) / ((hi - lo) / 2), up * 2 - 1
            if broken: smashed(c, k, d, a, b, .35, int(lo))
            elif part is c.b: star(c, k * step(0, -.1, d), (a - .2) * .8, (b - .1) * 1.5, .3, 3 + int(lo)) if lo > 5 else None
        seam(c, side, door, .14, .85); seam(c, side * (door < 0), c.z - 8.65, .09, .45); c.lay(side * step(.05, -.05, rounded(c.x, c.z, (21.1, 22.3, 7.7, 8.1), .1)), BLACK); c.lay(ahead * step(.06, -.06, rounded(c.b, c.z, (3.6, 7.4, 5.5, 7.6), .3)), BLACK)
    v.hull(out, (3.4, 7.65), paint, w=.2, at=M); lean = hinge((18.5, 5.5, 12.4), ('y', -2), ('x', 3)) if broken else np.eye(4)
    lid(v, (18.5, 25.7), (3.5, 7.55), 12.5, SAND, 90 + s, .28, stain=.9, at=M @ lean); s < 0 and hatch(v, M @ lean @ put((21.6, 5.5, 12.78))); lid(v, (-1.3, 1.3), (-2.02, 2.02), 0, OLIVE, 96 + s, .24, at=M @ put((27.1, 5.52, 12.22), turned(('y', 13.5))))
    for y in (4.55, 6.45): lamp(v, M @ put((28.15, y, 6.55)), (.68, .68), 'dead' if broken or hurt and y < 5 else 'lit')
def hatch(v, M):
    """A way out through the roof of the right cab: a plate that lies on it, two hinges behind, a handle."""
    def plate(c): weathered(OLIVE * 1.06, WALL, .5, 97)(c); up = c.LN[:, 2] > .8; seam(c, up, rounded(c.a, c.b, (-.92, .92, -.92, .92), .1), .09, .45); c.bare = c.all * .8
    v.box((-1.4, 1.4), (-1.4, 1.4), (0, .05), BLACK * .6, w=0, at=[M]); v.box((-1.2, 1.2), (-1.2, 1.2), (0, .34), plate, w=0, at=[M]); v.box((-1.55, -.95), (-.22, .22), (0, .46), IRON * .8, w=0, at=[M @ put((0, y, 0)) for y in (.7, -.7)]); v.handle((.6, -.45, .34), (.6, .45, .34), (0, 0, .3), IRON * .7, .1, at=M)
def nose(v, coat_):
    """Between the cabs the cooler under a pale plate, and along the whole front a bumper."""
    def grille(c): coat_(c); ahead = step(.5, .8, c.N[:, 0]); c.col = c.col * (1 + .5 * ahead)[:, None]; d = rounded(c.y, c.z, (-2.45, 2.45, 5.7, 8.3), .2); c.lay(ahead * step(.06, -.06, d), BLACK * .5); c.lay(ahead * step(-.1, -.2, d) * band(.3, .7, (c.z / .65) % 1, .1), IRON * 1.2)
    v.box((26.4, 28.6), (-3.15, 3.15), (5.2, 8.65), grille); lid(v, (26.5, 28.7), (-3.15, 3.15), 8.6, SAND, 84, .24)
    v.hull([(27.2, 5.2), (28.75, 5.2), (28.75, 4.1), (27.9, 3.5), (26.6, 3.5)], 7.65, dull(weathered(SAND, WALL * .9, .5, 21)), fine=.8, w=.3)
def stack(v, hurt):
    """The exhaust, which only the left cab has: bright iron, rusty at its foot, black at its mouth."""
    def paint(c): c.lay(c.all, IRON * 1.1, .45); c.lay(step(1.6, .3, c.a + cloud(c.P, .8, 3, 2)) * .9, RUSTY); c.lay(step(3.4, 4.1, c.a + .6 * cloud(c.P, .9, 6, 2)) * .9, BLACK); c.lay(step(.5, .42, np.hypot(c.b, c.c)) * (c.a > 3), BLACK * .3); c.lies -= 1
    v.round([(-.1, 1), (.25, 1), (.3, .66), (4.15, .66), (4.15, .48), (3.5, .45), (3.5, 0)], put((21.1, 5.5, 12.75), turned(('y', -90), ('x', -9), ('y', -13)) if hurt else UP), paint, 12, w=.06)
def burst(v, x, M):
    """Where a shell has gone into a box: its lid is torn off and stands on edge, and one looks into a black hole."""
    (a, b), mid = x, (x[0] + x[1]) / 2; v.box((a + .2, b - .2), (3.8, 7.2), (9.5, 9.64), lambda c: c.lay(c.all, BLACK * .3, .95), at=[M], w=0)
    lid(v, (-2.6, 2.5), (-1.9, 1.9), 0, SAND, 57, .2, at=M @ put((mid + .3, 4.7, 10.6), turned(('x', -38), ('z', 9), ('y', 5))), marks=False)


# ---------------------------------------------------------------- the missiles
def missile(c_paint):
    """It rises, and then one sees its belly: that has the same shade as its back."""
    def paint(c): c_paint(c); low = c.N[:, 2] < 0; c.P = np.where(low[:, None], c.P * V(1, 1, -1) + V(0, 0, 2 * AXIS), c.P); c.N = np.where(low[:, None], c.N * V(1, 1, -1), c.N); c.z = c.P[:, 2]
    return paint
SEAMS = [(.25, (-21.6, -17.1), (-15.4, -11.6), (-4.4, -1.7), (8, 11.4)), (1.2, (-20.4, -14.6), (-10.2, -6.4), (6, 9.2)), (-.75, (-19, -16.4), (-12.8, -5.6), (-4, -2), (7.4, 11.2)), (2.1, (-21, -12), (-9, -2)), (-1.7, (-18, -11.4), (-8, -3), (5.8, 10))]
def skin(rings, bands, seed=1, mark=2.65, deep=.55):
    """Pale green paint in sections, with dark bands, white collars and, lengthwise, the joints of its plates, each broken off here and there. Round the middle of the dark band goes one wide pale ring, which is the same from all sides: no number, since nothing of ours has writing on it, and no sign that one reads as one from afar."""
    @missile
    def paint(c):
        t = np.arctan2(c.P[:, 1], c.P[:, 2] - AXIS); c.lay(c.all, BODY); c.col = c.col * (.84 + .3 * cloud(c.P * V(.5, 1, 1), .5, seed, 3))[:, None]; c.lay(.35 * step(.5, .7, cloud(c.P * V(.4, 1, 1), .5, seed + 4, 2)), OLIVE)
        for a, b, colour in bands: c.lay(band(a, b, c.x, .06) * .92, colour)
        for x in rings: c.col = c.col * (1 - .7 * np.exp(-((c.x - x) / .12) ** 2))[:, None]
        for at, *parts in SEAMS:
            on = np.max([band(a, b, c.x, .05) for a, b in parts], 0); off = (t - at) * 2; c.col = c.col * (1 - deep * on * np.exp(-(off / .13) ** 2) + .2 * deep * on * np.exp(-((off - .24) / .1) ** 2))[:, None]
        c.lay(band(mark - .8, mark + .8, c.x, .06) * (.92 if deep > .4 else .6) * (1 - .5 * step(.56, .68, cloud(c.P, .8, seed + 12, 2))), FLAKE)
        c.lay(.4 * step(.58, .7, cloud(c.P * V(.7, 1, 1), .7, seed + 9, 2)), RUSTY)
    return paint
def fins(v, part, set, x, bent=False):
    """Four blades on a cross, each a piece of its own, so that each is lit as it stands."""
    v.on(part, set=set, lifts=AXLE)
    for a in (45, 135, 225, 315):
        out = np.array([(x[0], 1.5), (x[0], 4), (x[0] + (x[1] - x[0]) * .46, 4), (x[1], 1.75), (x[1], 1.5)]); blade = solid([np.c_[out[:, 0], out[:, 1], np.full(5, q)] for q in (-.13, .13)], 0); M = put((0, 0, AXIS), about('x', a))
        v.add(blade, missile(dull(painted(a, 1.35 if a in (45, 315) else 1.15, 0))), M @ hinge((x[1], 1.7, 0), ('x', 24), ('z', 5)) if bent and a == 45 else M)
def missiles(v, hurt):
    cradle, axle = ('TURRETEL', 'TURRETEL01', 'TURRETEL02'), ('TURRET', 'TURRETUP01', 'TURRETUP02'); iron = weathered(rgb(150, 142, 104), rgb(122, 112, 78), .5, 25); both = 's1', 's2'; line = put((0, 0, AXIS))
    # The axle between its two bearings, and the cradle: a plate behind the nozzle, two beams, and yokes that hold the missile
    v.on(axle, set=(*STATES, 'empty')); v.box((-24.3, -22.1), (2.5, 3.15), (8.8, 10.05), iron, both=True, w=.12); v.round([(-3.1, 0), (-3.1, .5), (3.1, .5), (3.1, 0)], put((-23.2, 0, 9.3), LEFT), IRON * .8, 8, w=.1)
    v.on(cradle, set=(*STATES, 'empty'), lifts=AXLE)
    def plate(c): iron(c); flat = step(.5, .8, np.abs(c.N[:, 0])); c.col = c.col * (1 - .35 * flat * step(4, 1, np.hypot(c.y, c.z - AXIS)))[:, None]; [c.lay(flat * step(.52, .44, np.maximum(np.abs(c.y), np.abs(c.z - z))), BLACK * .5) for z in (11.4, 13.6)]; seam(c, flat, c.z - 9.9, .1, .5); c.bare = flat * .5
    v.add(solid([[(x, y, z) for y, z in ((3.6, 9.2), (3.6, 9.9), (2.55, 15), (-2.55, 15), (-3.6, 9.9), (-3.6, 9.2))] for x in (-23.55, -22.85)]), plate); beam = weathered(SAND, WALL * 1.1, .6, 27)
    v.hull([(-22.9, 8.9), (-22.9, 9.8), (9.6, 9.8), (9.6, 9.5), (-2, 9)], (.7, 1.35), beam, both=True, fine=.7)
    for x in (-18, -11.5, -4, 2.2, 8.6): v.box((x, x + .7), (-.8, .8), (9.1, 9.65), beam, w=0, fine=.6)
    a = np.radians([-196, -194, -165, -135, -105, -75, -45, -15, 14, 16])
    for x in (-7.2, 3.1): v.tube([(x, 2.3 * np.cos(q), AXIS + 2.3 * np.sin(q)) for q in a], [.1] + [.3] * (len(a) - 2) + [.1], lambda c: (c.lay(c.all, BROWN * .8), c.lay(.4 * step(.5, .65, cloud(c.P, .8, 3, 2)), IRON)), 4)

    # As it comes from the factory
    v.on('WEAPONA01', set='s0', lifts=AXLE); long = [(-22.2, 0), (-22.2, 1.7), (-21.6, 2.15), (-10, 2.15), (2, 2.15), (12.7, 2.15)]
    v.round(long + [(12.7, 0)], line, skin((-16.2, -11, -5, 0, 6.9), ((-22.3, -13.2, BAND), (-1.3, -.1, FLAKE), (.1, 5.2, BAND * .85), (11.9, 12.8, FLAKE)), 3), 16, w=0)
    v.on('HOUSECOLOR02', set='s0', lifts=AXLE); v.round([(12.7, 0), (12.7, 2.17), (16.4, 1.62), (20, .87), (23.6, .05)], line, missile(painted(31, 1.1, 0)), 16, w=.05); fins(v, 'HOUSECOLOR02', 's0', (-22.1, -15.3), hurt)

    # With scrap: a ring that holds more rockets round its tail, and more round its nose
    def ribbed(c): c.lay(c.all, rgb(66, 64, 60)); c.col = c.col * (1 + .5 * band(.55, .95, (c.a / .6) % 1, .1) * (c.LN[:, 2] * c.c + c.LN[:, 1] * c.b > 0))[:, None]; c.lay(step(.18, .1, c.a), FLAKE); missile(lambda c: None)(c)
    for part, blue, set, at in ((('TURRETEL01', 'TURRETEL02'), ('HOUSECOLOR00', 'HOUSECOLOR06'), both, -13.4), ('TURRETEL02', 'HOUSECOLOR06', 's2', -2.2)):
        M = put((at, 0, AXIS)); v.on(part, set=set, lifts=AXLE); v.round([(0, 3.3), (0, 3.74), (2.1, 3.74)], M, ribbed, 20, w=0); v.round([(3.9, 3.3), (0, 3.3)], M, BLACK, 20, w=0, fine=.4)
        for q in (45, 135, 225, 315): v.box((1, 3.2), (1.8, 3.4), (-.25, .25), BROWN, w=0, at=[M @ put((0, 0, 0), about('x', q))], fine=.5)
        v.on(blue, set=set, lifts=AXLE); v.round([(2.1, 3.74), (3.9, 3.74), (3.9, 3.25)], M, missile(dull(painted(33, 1.15, 0))), 20, w=0)
    v.on(('WEAPONB01', 'WEAPONC01'), set=both, lifts=AXLE); round_ = [line @ put((0, 0, 0), about('x', q)) @ put((0, 1.93, 0)) for q in np.arange(22.5, 360, 45)]
    def rocket(c): c.lay(c.all, BODY * .96); c.col = c.col * (.9 + .2 * cloud(c.P, .6, 7, 2))[:, None]; c.lay(step(-20.9, -21.2, c.a), BROWN); c.lay(band(-17.6, -16.9, c.a, .06) * .6, BAND); c.lay(step(12.2, 12.9, c.a) * .5, FLAKE); c.lay(band(5.6, 6.2, c.a, .06) * .6, BAND); missile(lambda c: None)(c)
    v.round([(-22.2, 0), (-22.2, .6), (-21.9, .8), (-16.4, .8), (-14.2, .1)], round_, rocket, 8, w=0, fine=.8); v.round([(4.8, 0), (4.8, .78), (12.7, .78), (16.2, .05)], round_, rocket, 8, w=0, fine=.8)
    v.round([(-22, 1.5), (-14, 1.9), (2, 1.9), (12.7, 1.6), (12.7, 0)], line, skin((-8.5, -5, 3.2), ((-1.3, -.1, FLAKE), (.1, 4.7, BAND * .85)), 5, 2.6, .3), 14, w=0)
    v.on('HOUSECOLOR03', set='s1', lifts=AXLE); v.round([(12.7, 1.45), (16.5, 1.15), (20, .7), (23.6, .05)], line, missile(painted(35, 1.15, 0)), 14, w=0)
    for part, set in (('HOUSECOLOR03', 's1'), ('HOUSECOLOR04', 's2')): fins(v, part, set, (-22.1, -15.5), hurt); fins(v, part, set, (4.8, 11.2))

    # With more scrap: a second ring, and a head as thick as a barrel that reaches out over the cabs
    v.on('WEAPONC01', set='s2', lifts=AXLE); white = missile(lambda c: (c.lay(c.all, FLAKE), c.lay(.5 * step(.5, .66, cloud(c.P, .5, 12, 3)), BODY * .9), c.lay(band(16.6, 18.5, c.a, .05) * .9, BAND), c.lay(band(17.2, 17.5, c.a, .04) * .6, BLACK)))
    v.round([(12.7, 1.9), (16.5, 1.5), (16.6, 1.3), (18.5, 1.3), (18.7, 2.3), (19.2, 2.3)], line, white, 16, w=.05); v.on('HOUSECOLOR04', set='s2', lifts=AXLE); v.round([(19.15, 0), (19.15, 2.34), (22.5, 1.72), (26, .9), (29.8, .05)], line, missile(painted(37, 1.1, 0)), 16, w=.05)

def various(hurt=False): from vehicles import finds, gla_mended, ideas_gla2, rank_finds; v = rank_finds.scudlauncher(make(hurt), hurt); gla_mended.scudlauncher(v); ideas_gla2.scudlauncher(v, hurt); return finds.dealt(v)
