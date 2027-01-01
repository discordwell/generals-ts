# What is painted on the ground of China's airfield: the plates on which jets roll, the star between the runways, the place for helicopters, what has burnt on them, and where snow and sand stay. airfield_china.py lays it.
from buildings.airfield_china_parts import *
from buildings.airfield_usa_plate import cracked, smeared, strewn

PLATE, RUNWAY, FLOOR, HELI, DISC = .8, 1.1, .2, .8, 1.2                   # heights: the plate, the runways, the ground of the small hangar, the place for helicopters
LANES = (9.05, -48.95); HALF = 17.35                                      # the middle of both runways, and half their width
MIDDLE = -19.95                                                           # between them
X = -13.6                                                                 # the middle of the small hangar
PAD = (46.75, 56.05)
CEMENT, ASHEN, WORN, EARTH = rgb(150, 141, 120), rgb(128, 124, 114), rgb(132, 123, 104), rgb(92, 76, 56)
LEMON, NIGHTGREEN, OIL = rgb(240, 200, 52), rgb(46, 52, 32), rgb(34, 31, 28)
STATE = ['whole']                                                         # of the building that is being painted

# ---------------------------------------------------------------- old concrete
# Joints that run along the runways, from the middle of each, and the long and short slabs between them: no two strips alike
STRIPS = {1: ((-17.4, -11.4, -3.1, 2.6, 11.9, 17.4), 21.), -1: ((-17.4, -9.2, -4.1, 4.4, 9.8, 17.4), 24.), 0: ((-11.8, -4.2, 5.4, 11.8), 17.)}
BLOCKS = {1: (-17.4, -8.3, -.6, 9.6, 17.4), -1: (-17.4, -10.1, .4, 8.1, 17.4), 0: (-11.8, -3.1, 4.3, 11.8)}         # the row of large ones before the gates, along Y
MENDED = [(22, 37, 2.6, 11.9, .74), (51, 61.5, -3.1, 2.6, .8), (-25, -14, 15, 26, .84), (13, 29, -58, -53, .78), (44, 60, -64, -58.1, 1.14), (-16, -7, -64, -52, .8), (62, 71, -44.5, -39.1, 1.12), (34, 41, 20.9, 26, .8)]      # where it has been mended: along X, along Y, how dark
DRIPS = [(-19.5, 10.6, 1.9), (-19.1, -50.2, 2.1), (-18.4, -19.2, 1.7), (-13.5, 43.3, 1.8), (-26, 8.4, 1.1), (-12.6, -47.6, 1.2), (-6, 61, 1.5)]      # oil, below the places of the jets: x, y, how wide
def slabs(x, u, strips, long, seed):
    """Concrete cast in strips along x, each parted across at places of its own. Out: how far the next joint is, a chance for each slab, one for each strip"""
    edges = np.array(strips); k = np.clip(np.searchsorted(edges, u) - 1., 0, len(edges) - 2); off = long * chance(k, seed=seed); g = np.floor((x - off) / long); near, cell = np.full(len(x), 99.), g - 1
    for i in (-1, 0, 1, 2): at = off + long * (g + i + .8 * (chance(g + i, k, seed=seed + 1) - .5)); near = np.minimum(near, np.abs(x - at)); cell = cell + (x > at)
    return np.minimum(near, np.abs(u[:, None] - edges).min(1)), chance(cell, k, seed=seed + 2), chance(k, seed=seed + 3)
def cast(c, u, on, kind, seed):
    """Its slabs: each strip and each slab of a tone of its own, tar in the joints, corners that have crumbled"""
    near, who, strip = slabs(c.x, u, *STRIPS[kind], seed); crumbled = near - .6 * step(.6, .8, cloud(c.P, .42, seed + 4, 2)); tone = mix(mix(CEMENT, ASHEN, .9 * step(.35, .75, strip)), WORN * .84, .8 * (who > .8)); c.col = mix(c.col, tone * (.84 + .22 * who + .12 * strip)[:, None], on)
    c.col = c.col * (1 - on * (.16 + .26 * strip) * np.exp(-(np.maximum(crumbled, 0) / .24) ** 2))[:, None]
def blocks(c, u, on, kind, seed):
    """The row of large worn blocks before each gate: wide dark joints, a light edge above, corners worn round"""
    edges = np.array(BLOCKS[kind]); k = np.clip(np.searchsorted(edges, u) - 1., 0, len(edges) - 2); who = chance(k, seed=seed); end = -31 + 3.4 * (who - .5); d = np.minimum(np.abs(u[:, None] - edges).min(1), end - c.x) - .8 * step(.5, .8, cloud(c.P, .4, seed + 2, 2)); on = on * (c.x < end + .3)
    c.col = mix(c.col, mix(CEMENT, ASHEN, .5 * chance(k, seed=seed + 5)) * (.86 + .34 * chance(k, seed=seed + 1))[:, None] * (.9 + .2 * cloud(c.P, .3, seed, 3))[:, None], .9 * on); c.col = c.col * (1 + .2 * on * band(.45, 1.1, d, .2))[:, None] * (1 - .66 * on * np.exp(-(np.maximum(d, 0) / .32) ** 2))[:, None]

# ---------------------------------------------------------------- what it has suffered
# Few that have gone off, and no two alike: (x, y, how wide, where its soot is drawn out to, how long, seed). Soot drawn along: (path, how wide, how much, seed). On the place for helicopters: (x, y, half its width, half its depth)
CRACKS = {'whole': [], 'damaged': [(49, -46.5, 11.5, 172, 2., 3), (-14, 14, 8, -38, 1.6, 8)], 'ruin': [(50, -47, 12, 174, 2., 3), (-21, -53, 7.5, 28, 1.7, 14), (32, 14, 8.5, 8, 2.4, 21)]}
SMEARS = {'whole': [], 'damaged': [([(82, 13), (16, 6)], 8, .9, 1), ([(-34, 4), (22, 10)], 7, .75, 2), ([(-38, -58), (12, -61)], 6, .85, 3), ([(44, -54), (-14, -44)], 8, .85, 4), ([(-34, -15), (12, -23)], 7, .8, 5), ([(82, -43), (52, -39)], 5, .65, 6)],
          'ruin': [([(84, 13), (34, 6)], 8, .9, 1), ([(-38, 3), (18, 12)], 8, .85, 2), ([(-40, -59), (10, -57)], 7, .85, 3), ([(20, -55), (-20, -43)], 7, .9, 4), ([(-38, -12), (-2, -26)], 7, .85, 5), ([(84, -43), (44, -38)], 5, .8, 6), ([(2, 40), (-30, 41)], 5, .7, 7)]}
TORN = {'whole': [], 'damaged': [(27, 79, 12, 6), (52, 78, 17, 7.5), (74, 72, 7, 9), (19, 60, 7, 6)], 'ruin': [(27, 79, 13, 6.5), (56, 79, 17, 9), (77, 60, 6, 11), (18, 56, 6, 10), (67, 33, 13, 5.5), (36, 36, 9, 5), (63, 68, 6, 4)]}
def blackened(c, spots, seed=5):
    """Burnt down to the gravel, with a torn edge"""
    far = np.min([np.hypot((c.x - x) / u, (c.y - y) / v) for x, y, u, v in spots], 0) + 1.5 * (cloud(c.P, .085, seed + 11, 3) - .5); k = ash(c, far, seed, tones=(rgb(150, 142, 126), rgb(96, 92, 86), rgb(58, 54, 50), rgb(112, 92, 74))); c.lay(.7 * k, SOOT * .55); c.lay(.24 * step(1.6, 1., far + 1.2 * (cloud(c.P, .14, seed + 3, 3) - .5)) * (1 - k), SOOT); return k
def blasted(c):
    """A veil of soot over all of it, streaks that run along, and what has gone off"""
    state = STATE[0]
    if state == 'whole': return
    n = cloud(c.P * V(.4, 1, 1), .06, 41, 4); c.col = c.col * (1 - (.3 if state == 'damaged' else .34) * step(.46, .7, n))[:, None]; c.lies -= .2 * step(.5, .68, n)
    for path, wide, much, seed in SMEARS[state]: smeared(c, path, wide, much, seed)
    for q in CRACKS[state]: cracked(c, *q)
def shredded(c, u, v):
    """How much of a sign on the ground is still there: torn off in rays when something has gone off beside it"""
    if STATE[0] == 'whole': return 1
    a, r = np.arctan2(v, u), np.hypot(u, v); n = .55 * cloud(np.c_[np.cos(a) * 3.2, np.sin(a) * 3.2, r * .12], 1., 33, 3) + .45 * cloud(c.P, .38, 12, 3); lost = .44 if STATE[0] == 'damaged' else .49; return step(lost - .03, lost + .04, n)

# ---------------------------------------------------------------- where snow and sand stay
def drifts(c):
    """Where the wind lays it, drawn along the runways. The concrete is a little paler and cooler there: a film of sand would make it as brown as the desert. To be called before anything is painted on the concrete"""
    drawn = step(.38, .6, cloud(c.P * V(.13, 1, 1), .2, 18, 3)); c.lay(.34 * drawn * (c.N[:, 2] > .8), rgb(156, 162, 162)); return drawn
def frosted(c, drawn, tyres, much=.8):
    """A thin torn frost there, which the wheels have rubbed off again"""
    fine = cloud(c.P * V(.3, 1, 1), 1., 19, 2); return (.06 + much * drawn) * (.55 + .9 * fine) * (1 - .8 * np.clip(tyres, 0, 1))

# ---------------------------------------------------------------- the ground and its marks
def apron(c):
    """Old concrete in strips, a row of large blocks before the gates; yellow and white that has been driven over, long dark ways of wheels, oil where jets stand"""
    x, y = c.x, c.y; near_ = y > MIDDLE; lane = np.where(near_, y - LANES[0], y - LANES[1]); way = np.abs(lane) < HALF + .2; flat = c.N[:, 2] > .8; c.lay(c.all, CEMENT * .9, .9)
    for kind, on in ((1, near_), (-1, ~near_)): cast(c, np.clip(lane, -17.3, 17.3), 1. * on * flat, kind, 5 + kind); blocks(c, lane, on * way * flat * 1., kind, 15 + 3 * kind)
    for x0, x1, y0, y1, k in MENDED: d = np.minimum(np.minimum(x - x0, x1 - x), np.minimum(y - y0, y1 - y)) + .8 * (cloud(c.P, .4, 19, 2) - .5); on = flat * step(-.1, .1, d); c.col = c.col * (1 - (1 - k) * on - .3 * flat * np.exp(-(d / .28) ** 2))[:, None]
    blotch(c, 1.08, .84, .07, 6, .8); hair = cloud(c.P * V(.04, 1, 1), .75, 12, 3); c.lay(.34 * flat * step(.56, .74, hair), WORN * .6); c.lay(.24 * flat * step(.46, .3, hair), rgb(182, 172, 146))                           # grit that wheels and wind have drawn along
    drawn = drifts(c); worn = (.66 + .32 * step(.62, .42, cloud(c.P, .15, 5, 3))) * flat; run = way * (x > 8)
    c.lay(worn * way * band(16, 16.9, np.abs(lane), .1) * (x > -28), YELLOW); [slanted(c, q, (LANES[i] - 16.9, LANES[i] + 16.9), k=worn) for q in ((-.2, 8.2), (73.6, 82)) for i in (0, 1)]
    c.lay(worn * way * band(-.5, .5, lane, .1) * band(-30, -4.5, x, .1), YELLOW); c.lay(worn * way * band(-2.4, 2.4, lane, .1) * band(-5.3, -4.3, x, .1), YELLOW); c.lay(worn * run * band(7.7, 8.9, np.abs(lane), .1) * dashed(x, 14, 5.6, 9.2) * (x < 72), WHITE)
    tyres = way * (wheels(lane, 3.3, 1.5) * (.55 * step(-34, -22, x) + .7 * step(2, 18, x)) + .5 * step(6, 26, x) * (np.exp(-((lane + 10.6) / 1.1) ** 2) + np.exp(-((lane - 10.9) / .9) ** 2))); c.lay(.86 * np.clip(tyres, 0, 1) * (.42 + .58 * step(.34, .6, cloud(c.P * V(.05, 1, 1), .9, 13, 3))) * (.7 + .3 * step(.3, .6, cloud(c.P * V(.2, 1, 1), .12, 14, 2))), TYRE)
    oiled(c, flat); rim_ = np.minimum(np.where(way, HALF - np.abs(lane), 99), np.where(way, 82.5 - x, 99)); c.lay(.8 * flat * step(1.5, .5, rim_ + 2.6 * (cloud(c.P, .32, 21, 3) - .42)), EARTH * .8)                            # broken edges
    wall_ = np.where(way, np.minimum(np.where(x > 8, np.abs(y - 25.3), 99), np.abs(y + 65.5)), 0); soft_ = cloud(c.P, .14, 15, 2) - .5; strewn(c, np.where(way, np.maximum(frosted(c, drawn, 1.2 * tyres) * step(-38, -30, x), .9 * step(3.4, .8, wall_ + 2.6 * soft_)), .8)); blasted(c)
def oiled(c, on):
    for i, (x, y, r) in enumerate(DRIPS): q = np.hypot((c.x - x) / 2.4, c.y - y) / r + 1.3 * (cloud(c.P, .5, 51 + i, 3) - .5); c.lay(.5 * on * step(1.1, .3, q), OIL); c.lay(.3 * on * step(2., .7, q), OIL); c.lies -= .5 * on * step(1, .6, q)
def middle(c):
    """Between the runways: darker, a red star with white wings that the jets roll beside, an orange border"""
    flat = c.N[:, 2] > .8; u, v = c.y - MIDDLE, 4.6 - c.x; c.lay(c.all, CEMENT * .78, .9); cast(c, u, flat * 1., 0, 9); c.lay(.45 * flat, rgb(104, 96, 80)); blocks(c, u, flat * 1., 0, 27); blotch(c, 1.07, .86, .07, 9); hair = cloud(c.P * V(.05, 1, 1), .7, 16, 3); c.lay(.35 * flat * step(.56, .74, hair), WORN * .55)
    drawn = drifts(c); worn = (.78 + .22 * step(.62, .42, cloud(c.P, .2, 8, 3))) * flat; c.lay(worn * band(-.5, .5, u, .1) * band(-30, -8, c.x, .1), YELLOW); left = shredded(c, u, v)
    wing = feathers(u, v - .2, 2.6, 11.2, 8.4, 3, .2, .2); c.lay(worn * left * step(.1, -.1, wing), rgb(214, 206, 188)); d = star(u, v, 8.); c.lay(worn * left * step(.1, -.1, d - .75), rgb(214, 206, 188)); c.lay(worn * left * step(.1, -.1, d), rgb(200, 34, 24))
    for k, colour in ((band(16.8, 18, c.x, .1), rgb(216, 126, 38)), (band(18, 18.9, c.x, .1), YELLOW)): c.lay(worn * k, colour)
    oiled(c, flat); strewn(c, frosted(c, drawn, wheels(u) * .6, .5) * step(-30, -20, c.x) * (.1 + .9 * step(9, 14, np.hypot(u, v)))); blasted(c)
def helipad(c):
    """A border of dark red and white, a faint yellow circle; the dark disc is a piece of its own"""
    heavy(CEMENT * (.62 if STATE[0] != 'ruin' else .76), None, None, 8)(c); flat = c.N[:, 2] > .8; cast_ = slabs(c.y, c.x - PAD[0], (-31.5, -17, -5.4, 8.8, 20, 31.5), 19., 31); c.col = c.col * (.92 + .16 * cast_[1])[:, None] * (1 - .3 * flat * np.exp(-(cast_[0] / .24) ** 2))[:, None]; blotch(c, 1.1, .84, .06, 5)
    x, y = np.abs(c.x - PAD[0]), np.abs(c.y - PAD[1]); rim_ = np.maximum(x - 31.4, y - 25.3); worn = (.74 + .24 * step(.62, .42, cloud(c.P, .16, 9, 3))) * flat; side = band(-4.9, -1.5, rim_, .1); red = step(.3, .4, np.abs((c.x + c.y * np.where(x - 31.4 > y - 25.3, 1, -1)) / 4.4 % 1 - .5) * 2)
    c.lay(.95 * side * flat, rgb(138, 104, 92)); c.lay(worn * side * red, rgb(88, 24, 22)); c.lay(worn * (band(-6, -5, rim_, .1) + band(-1.4, -.4, rim_, .1)), rgb(206, 192, 176)); u, v = c.x - PAD[0], c.y - PAD[1]; r = np.hypot(u, v); c.lay(.62 * worn * np.maximum(band(15.7, 16.5, r, .1), band(-.5, .5, np.minimum(np.abs(u), np.abs(v)), .1) * band(16.4, 19.4, r, .1)), YELLOW)
    soft_ = cloud(c.P, .07, 15, 4) - .5; c.lay(.25 * flat * step(0, .2, soft_), rgb(146, 150, 150)); strewn(c, np.clip(.56 + 2.1 * soft_ + .1 * step(-11, -3, rim_ + 9 * soft_), .1, .9) * (.7 + .6 * cloud(c.P, .5, 17, 2))); blasted(c)
    if TORN[STATE[0]]: k = blackened(c, TORN[STATE[0]]); c.lies -= k
def disc(c):
    """The strongest sign of the base from above: a broad dark ring, a thick toothed wreath of gold round black, a golden star"""
    c.lay(c.all, NIGHTGREEN, .92); blotch(c, 1.14, .84, .14, 4); u, v = c.y - PAD[1], PAD[0] - c.x; on = c.N[:, 2] > .8; c.lay(.4 * on * band(12.5, 13., np.hypot(u, v), .1), rgb(150, 132, 60)); toothed(c, u, v, 10.4, on); strewn(c, .05 + .34 * step(.54, .72, cloud(c.P * V(.4, 1, 1), .22, 6, 3))); blasted(c)
    if TORN[STATE[0]]: k = blackened(c, [(PAD[0] - 9, PAD[1] + 12, 9, 4)] if STATE[0] == 'damaged' else [(PAD[0] - 7, PAD[1] + 11, 12, 7), (PAD[0] + 12, PAD[1] - 7, 6, 8)], 9); c.lies -= k
def hangarfloor(c): heavy(CEMENT * (.62 if STATE[0] == 'whole' else .3), (9, 9), None, 7)(c); c.lay(.4 * step(.5, .7, cloud(c.P, .16, 3, 2)), SOOT); c.lies -= 1; c.glow = c.glow + LAMP * .1 * (STATE[0] == 'whole')
def smallground(c):
    heavy(CEMENT * .95, None, None, 6)(c); near, who, strip = slabs(c.x, c.y, (28, 36.8, 46, 58, 67, 77), 12., 41); flat = c.N[:, 2] > .8; c.col = c.col * (.9 + .2 * who)[:, None] * (1 - .34 * flat * np.exp(-(near / .25) ** 2))[:, None]; blotch(c, 1.08, .84, .08, 9, .8); slanted(c, (X - 15.6, X + 15.6), (30, 36.6), 5.2, k=.8 * flat * (.7 + .3 * step(.6, .4, cloud(c.P, .2, 9, 2)))); oiled(c, flat)
    inside = (np.abs(c.x - X) < 15.6) * (c.y > 36); strewn(c, np.where(inside, 0, .25 + .6 * step(.4, .6, cloud(c.P, .11, 4, 3)))); blasted(c)
def coping(c): heavy(rgb(140, 130, 106), None, None, 7)(c); streaks(c, 4, .4, long=2); c.col = c.col * (1 - .2 * step(3, 0, c.z))[:, None]
