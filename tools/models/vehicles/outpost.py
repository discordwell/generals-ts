# The Listening outpost, China's lorry that hears everything: a pale cab before a tall green box that has a step in its roof. On the step stands what it is known by, its large dish: that is drawn by itself, outpost_dish.py.
from vehicles.carriers_parts import *

REPLACES, DAMAGED = 'nvloutpost', 'nvloutpost_d'
FLOOR, STEP, TOP, SIDE, FORE = 7.4, 14.2, 17.55, 5.6, 7.75                           # how high the box begins, its lower and its higher roof, half its width, and where its front wall stands: what juts out over the cab is a box of its own
AXLES, WHEEL = (13.1, -10.35), 2.28
WHEELS = {**{k: (x, 4.62, 2.25) for k, x in zip(('TIRE01', 'TIRE03'), AXLES)}, **{k: (x, -4.62, 2.25) for k, x in zip(('TIRE02', 'TIRE04'), AXLES)}}
MILK, GREY = rgb(190, 199, 160), rgb(164, 170, 150)
cab, box, band_ = used(coat(MILK, MILK * 1.08, GREEN * 1.25, .17), CREAM, .5, .35, seed=14), used(coat(GREEN, GREEN * 1.14, GREEN * .86, .13), PALE * 1.1, .5, .16, (1, 1, .4), 15), used(coat(GREY, GREY * 1.1, GREEN * 1.1, .2), CREAM, .4, .3, seed=16)

def make(hurt=False):
    v = Carrier(box); v.look.update(side=.44, deep=.26, dusty=0); v.on('CHASSIS')
    if hurt:                                                             # the cooler under the vents has burnt, a shell has gone in through the high roof, others into the sides, the cab and the stern
        v.fires = [((-3.3, 1, 17.1), 2.4, (-1, .1, -.25), 9), ((3.6, 1.4, 17.6), 1.7, (-1, -.2, 0), 5), ((-9.5, 5.6, 9.6), 2., (.25, 0, 1), 5), ((5.9, 5.6, 10), 2., (-.4, 0, 1), 6.5), ((6.2, -5.6, 9), 2., (-.3, 0, 1), 6), ((-13, -5.6, 9), 2.1, (-.2, 0, 1), 5), ((18.1, -3.4, 6), 1.5, (-.1, .2, 1), 3.5), ((15.2, 2.9, 13.7), 1.6, (-1, -.1, 0), 5), ((-19.3, 2.5, 9), 1.1, (0, .1, 1), 3.5)]
        v.shots = [(-9.5, 5.6, 9.6, 1.), (-6.7, 5.6, 11.9, .7), (5.9, 5.6, 10.2, 1.1), (2.6, 5.6, 8.9, .65), (-17.6, 5.6, 12.6, .8), (5.9, -5.6, 9.2, 1.1), (-1.3, -5.6, 12.4, .8), (-12.6, -5.6, 9.3, 1.1), (-17.4, -5.6, 11.6, .75), (-19.3, -3.3, 12.2, .7), (-19.3, 2.3, 8.9, .9), (15, 2.9, 13.75, .75), (11.4, -3.6, 13.75, .6), (-14.6, 2.8, 14.2, .9), (10.9, 5.3, 7.4, .7), (14, -5.3, 7.6, .75)]; v.on('CHASSIS', lean=put((0, 0, -.04), turned(('x', 1.1))))
    frame(v); house(v, hurt); driver(v, hurt); arches(v, hurt); wheels(v); return v

def frame(v):
    """What lies under it: the tub between the wheels, lockers before the hind wheels, and behind them the engine that feeds the dish."""
    v.hull([(-18.8, 7), (-17.4, 2.3), (17.2, 2.3), (17.6, 4.6), (17.6, 7)], 3.4, UNDER, fine=.3)
    def back(c): box(c); c.col = c.col * 1.5; on = c.N[:, 0] < -.8; plate(c, on, rounded(c.y, c.z, (-1.9, 1.9, 3.6, 5.3), .2), .8); rivets(c, [(-19.1, y, 4.4) for y in (-2.7, 2.7)], .25)
    v.hull([(-19.15, 6), (-19.15, 3.6), (-18.3, 2.6), (-17.8, 6)], 3.3, back, w=.1)
    def locker(c): box(c); c.col = c.col * 1.25; on = np.abs(c.N[:, 1]) > .8; [plate(c, on, rounded(c.x, c.z, (x, x + 2.1, 2.9, 5.3)), 1.12) for x in (-5.4, -2.9)]; [c.lay(on * step(.05, -.05, rounded(c.x, c.z, (x + .75, x + 1.35, 4.5, 4.8), .1)), BLACK) for x in (-5.4, -2.9)]
    v.box((-5.8, -.5), (3.2, 5.5), (2.4, 6.1), locker, both=True, fine=.8)
    def engine(c): box(c); c.col = c.col * 1.25; on = np.abs(c.N[:, 1]) > .8; louvre(c, on, c.x, c.z, (-18.6, -15.4, 3.3, 5.3), 7, GREY)
    v.hull([(-19.1, 6.1), (-19.1, 4.2), (-17.9, 2.5), (-15, 2.5), (-14.6, 6.1)], (3.2, 5.5), engine, both=True, fine=.8)
    def band(c): band_(c); c.col = c.col * (1 + .35 * (np.abs(c.N[:, 2]) < .5))[:, None]; wall = np.abs(c.N[:, 2]) < .5; joint(c, c.z - 6.75, on=wall, wide=.1); joint(c, *(c.x - x for x in (-13.8, -4.6, 2.1)), on=wall * (c.z > 6.75), wide=.1); joint(c, *(c.x - x for x in (-9.4, -1.2)), on=wall * (c.z < 6.75), wide=.1)
    v.box((-19.3, 8.2), (-5.72, 5.72), (5.95, 7.5), band, w=.12, fine=.8)

SOCKET = (-19., -14., 2.5)                                               # the square frame in which the dish stands: from, to, half as wide
def roof(c, on):
    """The lower roof: plates of worn ochre, sand and grey, each with a tone of its own, two of them ribbed, dark seams between them and a pale edge, and round the hole for the dish a dark square."""
    for (a, b, *y), tone, ribs in (((-19.3, -13.3, 2.6, 5.6), rgb(168, 170, 108), 0), ((-19.3, -13.3, -5.6, -2.6), rgb(150, 158, 114), 0), ((-19.3, -13.3, -2.6, 2.6), rgb(112, 120, 86), 0), ((-13.3, -8.9, .4, 5.6), rgb(146, 154, 106), 1), ((-13.3, -8.9, -5.6, .4), rgb(166, 168, 106), 1), ((-8.9, -7., -5.6, 5.6), rgb(128, 138, 110), 0), ((-7., -5., -5.6, 2.2), rgb(138, 148, 118), 0), ((-7., -5., 2.2, 5.6), rgb(172, 162, 112), 0)):
        k = on * (c.x > a) * (c.x <= b) * (c.y > y[0]) * (c.y <= y[1]); wear = cloud(c.P, .38, 34, 3); c.lay(k, mix(np.broadcast_to(tone, c.P.shape), tone * V(.84, .84, .8), step(.45, .65, wear))); c.lay(.25 * k * step(.5, .36, wear), CREAM)
        if ribs: t = (c.y + .2) / .62 % 1; c.col = c.col * (1 - k * step(.25, .4, np.minimum(c.x - a, b - c.x)) * (.2 * band(.0, .36, t, .14) - .08 * band(.5, .8, t, .14)))[:, None]          # ridges, pressed into the sheet
        plate(c, k, rounded(c.x, c.y, (a, b, *y), .05), 1, .15, .78)
    c.lay(.85 * on * step(.34, .2, np.minimum(5.6 - np.abs(c.y), np.minimum(c.x + 19.3, 9))), CREAM * .95); a, b, w = SOCKET; c.lay(on * step(.04, -.04, rounded(c.x, c.y, (a, b, -w, w), .05)), rgb(58, 60, 46)); q = np.hypot(c.x + 16.5, c.y); c.lay(on * band(1.75, 2.05, q, .06), rgb(112, 112, 92)); c.lay(on * step(1.75, 1.68, q), BLACK)

def house(v, hurt):
    """The box: plates on all sides, a door and dark windows on both, a red star by the stern, and where the roof steps down five vents."""
    def skin(c):
        box(c); wall, up, aft, s = np.abs(c.N[:, 1]) > .7, c.N[:, 2] > .9, c.N[:, 0] < -.7, np.sign(c.y); c.col = c.col * (1 + .46 * wall + .3 * aft)[:, None]
        for at, tone in (((-19., -12.3, 7.8, 10.6), 1.05), ((-19., -12.3, 10.9, 13.9), 1.15), ((-11.6, -8.9, 7.8, 13.6), .92), ((-8.5, -5.4, 7.8, 10.5), 1.1), ((-8.5, -5.4, 10.8, 13.8), 1.), ((-4.8, -1.7, 7.8, 10.9), .98), ((-4.8, -1.7, 12.9, 17.1), 1.1), ((-1.3, 3.6, 7.6, 16.1), 1.), ((4.1, 8.1, 7.8, 10.9), 1.1), ((4.1, 8.1, 11.2, 17.1), 1.02)): plate(c, wall, rounded(c.x, c.z, at, .2), tone)
        for at in ((-18.4, -15.9, 12.1, 13.2), (-15.3, -12.9, 12.1, 13.2), (-4.6, -1.9, 11.35, 12.45), (4.4, 7.1, 11.9, 13.0)): hole(c, wall, rounded(c.x, c.z, at, .1), .25)
        plate(c, wall, rounded(c.x, c.z, (-.6, 2.9, 7.7, 15.4), .5), 1.14); hole(c, wall, rounded(c.x, c.z, (.1, 2.2, 13.5, 14.6), .1), .25); c.lay(wall * step(.05, -.05, rounded(c.x, c.z, (-.2, .3, 10.6, 11.8), .1)), BLACK)
        red_star(c, c.x + 15.3, c.z - 10.15, 1.95, wall, burnt=hurt)
        # the stern: a door, and lamps at the upper corners; above the step the black grille of the cooler
        low = aft * (c.x < -15); d = rounded(c.y, c.z, (-3.9, 3.9, 7.7, 12.5), .3); c.lay(hurt * low * step(.05, -.05, d), BLACK); plate(c, low, d, 1.15, .22, .8); hole(c, low, rounded(c.y, c.z, (-1.3, 1.3, 10.9, 11.5), .1), .25); c.lay(low * step(.05, -.05, rounded(c.y, c.z, (-2.9, -2.3, 9., 10.1), .1)), BLACK)
        c.lay(low * step(12.85, 12.95, c.z), BLACK * 1.8); c.lay(low * step(.08, -.02, rounded(np.abs(c.y), c.z, (3.75, 5.35, 13.1, 13.95), .12)), PALE * 1.2)
        for q in (1, -1): dead = hurt and q < 0; c.lay(low * step(.05, -.05, rounded(c.y, c.z, (min(3.95 * q, 5.15 * q), max(3.95 * q, 5.15 * q), 13.25, 13.8), .1)), rgb(60, 14, 10) if dead else V(1.6, .13, .07))
        front = (c.N[:, 0] > .7) * (c.x > 5); c.lay(front, BLACK)          # the gap over the cab: what juts out above it throws its shade there
        # the roofs
        low = up * (c.x < -5); roof(c, low)
        high = up * (c.x > -4); c.lay(.7 * high, GREY * .9); joint(c, c.x - 2.7, c.x - 7.9, on=high); plate(c, high, rounded(c.x, c.y, (3.4, 7.4, -2.6, 2.6), .2), 1.12); rivets(c, [(1.6, y, TOP) for y in (-4, -1.4, 1.4, 4)], .27)
    v.hull([(-19.3, FLOOR), (FORE, FLOOR), (FORE, TOP), (-1.2, TOP), (-1.35, 17.25), (-4.9, 16.75), (-5.1, STEP), (-19.3, STEP)], SIDE, skin, w=.2)
    def frame_(c): c.lay(c.all, rgb(78, 80, 58)); up = c.LN[:, 2] > .8; c.lay(.5 * up * step(.16, .06, c.edge), CREAM * .8); rivets(c, [(x, y, 14.45) for x in (-18.75, -14.25) for y in (-2.25, 2.25)], .17)
    a, b, w = SOCKET; [v.box(x, y, (14.1, 14.46), frame_, w=.07, fine=1.3) for x, y in (((a, b), (w - .5, w)), ((a, b), (-w, .5 - w)), ((a, a + .5), (.5 - w, w - .5)), ((b - .5, b), (.5 - w, w - .5)))]
    if hurt:
        def door(c): box(c); c.col = c.col * 2.; on = c.LN[:, 0] > .8; plate(c, on, rounded(c.b, c.c, (-3.3, 3.3, -2.1, 2.1), .3), 1.12); hole(c, on, rounded(c.b, c.c, (-1.3, 1.3, .9, 1.5), .1), .25)
        v.box((-.14, .14), (-3.85, 3.85), (-2.65, 2.65), door, at=[hinged((-19.3, -3.8, 7.8), ('x', -5), ('z', 4)) @ put((-19.45, 0, 10.4), about('z', 180))], w=.1)
        pit(v, put((3.6, 1.4, TOP)), [(1.7, -.5), (1.2, .9), (.2, 1.5), (-.9, 1.1), (-1.8, .2), (-1.1, -1.1), (.3, -1.5)], ((0, 1., 40), (2, 1.3, 30), (4, .9, 65)))
    def brow(c):
        box(c); fore, up = c.N[:, 0] > .7, c.N[:, 2] > .9; c.lay(.7 * up, GREY * .9); c.lay(fore, GREEN * 2.7); c.lay(fore * .3 * step(.4, .65, cloud(c.P * V(1, .6, 1), .5, 18, 2)), DEEP * 1.6); d = rounded(c.y, c.z, (-4.95, 4.95, 15.02, 17.18), .15); c.lay(fore * step(0, .1, d), PALE * 2.2); plate(c, fore, d, 1, .2, .75); c.col = c.col * (1 + .46 * (np.abs(c.N[:, 1]) > .7))[:, None]; c.bare = np.maximum(c.bare, fore)
        if hurt: c.lay(fore * .8 * step(.3, -.5, np.hypot(c.y + 3.2, (c.z - 15.3) * 1.3) - 1.9 + 2 * (cloud(c.P, .7, 19, 2) - .5)), BLACK * 2)
    v.box((FORE - .3, 8.5), (-SIDE, SIDE), (14.65, TOP), brow, w=.14)          # the large light panel over the cab
    vents(v, hurt)

def vents(v, hurt):
    """Five black mouths in a slanting strip, each with a hood behind it, and below them, over the step, the cooler behind its bars."""
    M, ROW = put((-3.05, 0, 17.), turned(('y', -8.3))), (-4.2, -2.1, 0, 2.1, 4.2)
    def strip(c): c.lay(c.all, CREAM * .95); up = c.LN[:, 2] > .9; c.lay(.4 * step(.5, .64, cloud(c.P, .6, 17, 2)), STAIN); [hole(c, up, rounded(c.a, c.b, (-.3, 1.5, y - .72, y + .72), .12), .12) for y in ROW]
    def hood(c): cab(c); c.lay((c.LN[:, 0] > .6) * step(.08, .14, c.edge), BLACK, 1.); c.bare, c.spared = c.all, .4
    v.box((-1.75, 1.75), (-5.3, 5.3), (-.1, .14), strip, w=.12, at=[M]); v.hull([(-1.5, .05), (.1, .05), (-.05, .62), (-.9, .55)], .84, hood, at=[M @ put((0, y, 0)) for y in ROW], w=.08)
    def cooler(c): on = c.LN[:, 0] < -.9; c.lay(c.all, GREY); louvre(c, on, c.b, c.c, (-4.4, 4.4, -.97, .97), 14, GREY, (.35, .8)); c.spared = .3
    v.box((-.18, .1), (-4.7, 4.7), (-1.2, 1.2), cooler, at=[put((-5.05, 0, 15.5), turned(('y', -4)))], w=.1)

STEEL_ = rgb(206, 212, 200)
def driver(v, hurt):
    """The cab of a heavy lorry: dark panes under a brow, pale posts at its corners, and below a broad face of steel bars between two upright rows of lamps, close over a heavy bumper."""
    o = [(8.8, 4.3), (18.1, 4.3), (18.45, 8.5), (17.25, 13.), (16.4, 13.75), (10, 13.75), (9.1, 13.1), (8.8, 9)]; wide = [5.1, 5.1, 5.45, 5.05, 4.75, 4.75, 5., 5.45]; back = [0, .8, .8, .8, .5, 0, 0, 0]
    def skin(c):
        c.edge = np.where(((c.N[:, 2] > .9) | (c.N[:, 0] < -.7)) & (np.abs(np.abs(c.y) - 4.2) < .5), 9, c.edge); cab(c); fore, side, up, post = c.N[:, 0] > .9, np.abs(c.N[:, 1]) > .8, c.N[:, 2] > .9, (np.abs(c.N[:, 1]) > .4) * (c.N[:, 0] > .4); c.col = c.col * (1 + .25 * side + .12 * fore)[:, None]; c.lay(.8 * post * step(8., 8.3, c.z), CREAM * 1.25); c.lay(.75 * (post | fore) * step(8.2, 8., c.z), GREEN * 1.35)
        # on each side two panes with hard corners in a pale frame with a post between them, below them a pale belt line, a seam round the door, a handle
        ahead = c.x + .24 * (c.z - 9.5); near_, far_ = rounded(c.x, c.z, (9.95, 12.55, 9.75, 12.3), .05), rounded(np.where(c.x < 13.6, c.x, ahead), c.z, (13.25, 16.3, 9.75, 12.3), .05); d = np.minimum(near_, far_); plate(c, side, rounded(c.x, c.z, (9.6, 16.9, 4.6, 8.9), .2), 1.); joint(c, c.x - 12.9, on=side * (c.z < 8.9) * (c.z > 4.6))
        c.lay(side * step(.5, .4, np.maximum(np.maximum(9.6 - c.x, ahead - 16.65), np.abs(c.z - 11.02) - 1.2)), CREAM * 1.55); c.col = c.col * (1 - .8 * side * band(.02, .14, d, .05))[:, None]; c.lay(side * step(.02, -.03, d), BLACK, .8); c.lay(side * step(-.12, -.2, d), mix(np.broadcast_to(rgb(16, 18, 18), c.P.shape), rgb(64, 50, 38), .7 * step(.5, .1, (c.z - 9.75) / 2.55))); c.lay(side * step(-.12, -.2, d) * band(-.35, .35, c.x + .5 * c.z - np.where(c.x < 13, 17.7, 21.6), .1), rgb(78, 88, 86)); c.lies -= side * (d < 0); c.bare = np.maximum(c.bare, side * (d < .2))
        c.lay(side * band(9.0, 9.32, c.z, .04) * (c.x > 9.3), CREAM * 1.7); c.col = c.col * (1 - .6 * side * band(8.82, 8.96, c.z, .05))[:, None]; c.lay(side * step(.05, -.05, rounded(c.x, c.z, (11.4, 12.4, 8.2, 8.5), .1)), BLACK)
        # the front: two panes with their wipers, and below the steel face
        d = np.minimum(rounded(c.y, c.z, (.16, 3.85, 9.55, 12.35), .12), rounded(c.y, c.z, (-3.85, -.16, 9.55, 12.35), .12)); glass(c, fore, d, (c.z - 9.55) / 2.8, np.abs(c.y) - 2.1)
        for q in (1, -1): c.lay(fore * step(.05, -.04, rounded(c.y, c.z + .1 * q * c.y, (min(.4 * q, 2.4 * q), max(.4 * q, 2.4 * q), 9.62 + .1, 9.82 + .1), .05)), STEEL_ * .8)
        if hurt: cracked(c, fore * (d < 0) * (c.y > 0), c.y, c.z, (2.7, 10.7), 3.2, 4); cracked(c, fore * (d < 0) * (c.y < 0), c.y, c.z, (-1.5, 11.5), 3.6, 8); cracked(c, side * (near_ < 0), c.x, c.z, (11.7, 11.3), 2.4, 5); cracked(c, side * (far_ < 0), c.x, c.z, (14.6, 10.8), 2.6, 6)
        face_ = fore * (c.z < 8.05); c.lay(face_ * step(.06, -.04, rounded(c.y, c.z, (-4.25, 4.25, 4.35, 7.95), .1)), STEEL_ * 1.45); field = rounded(c.y, c.z, (-2.75, 2.75, 4.65, 7.65), .08); k = face_ * step(.04, -.04, field); t = (c.z - 4.65) / 3. * 4 % 1; c.lay(k, BLACK, 1.); c.lay(k * band(.24, .76, t, .07), mix(np.broadcast_to(STEEL_ * 1.5, c.P.shape), STEEL_ * .8, step(.62, .3, t))); c.lies -= k
        for q in (1, -1):
            row = rounded(q * c.y, c.z, (3.1, 3.95, 4.65, 7.65), .08); k = face_ * step(.04, -.04, row); c.lay(k, BLACK, 1.); u = (c.z - 4.65) % 1.; lit = c.z < 5.65; dead = hurt and q < 0
            c.lay(k * step(.06, -.04, np.maximum(np.abs(q * c.y - 3.52) - .3, np.abs(u - .5) - .32)), np.where(lit[:, None], rgb(70, 70, 64) if dead else V(3, 2.8, 2.), rgb(150, 158, 150) * (.5 if dead else 1.15)))
        if hurt: c.lay(.9 * face_ * step(.35, -.25, np.hypot((c.y - 1.2) * .8, c.z - 6.6) - 1.1 + 1.5 * (cloud(c.P, .9, 20, 2) - .5)), BLACK)
        c.bare = np.maximum(c.bare, face_ * (np.abs(c.y) < 4.3)); c.lay(.5 * up, MILK * 1.08); plate(c, up, rounded(c.x, c.y, (13.9, 15.5, -3.2, 3.2), .2), .68); red_star(c, -c.y, c.x - 11.5, 1.3, up, burnt=hurt)          # behind the foot of the small dish
    v.add(solid([[(x - b * (k in (0, 3)), y, z) for (x, z), y, b in zip(o, ([s * w for w in wide] if k in (0, 3) else [s * (w - .85) for w in wide]), back)] for k, s in ((0, -1), (1, -1), (2, 1), (3, 1))], .2), skin)
    def amber(c): c.lay(c.all, rgb(255, 150, 50) * 1.3); c.lay(step(.16, .05, c.edge), rgb(120, 40, 20)); c.bare = c.all; c.lies -= 1
    v.box((-.2, .25), (-.36, .36), (-.16, .16), amber, at=[put((17, y, 13.3), about('y', -25)) for y in (-2.1, 0, 2.1)], w=.06)
    def ledge(c): cab(c); c.lay(.6 * c.all, CREAM * 1.1); fore = c.LN[:, 0] > .8; c.lay(fore * step(.05, -.05, rounded(c.b, c.c, (-3, 3, -.14, .1), .05)), BLACK)
    v.hull([(18, 8.05), (18.72, 8.2), (18.62, 8.85), (18, 9.05)], 4.5, ledge, w=.08); v.hull([(17., 12.45), (17.85, 12.5), (17.8, 12.72), (17., 13.05)], 4.1, lambda c: (cab(c), c.lay(.5 * c.all, GREEN)), w=.06)
    def apron(c): cab(c); c.lay(.85 * c.all, GREEN * 1.2); fore = c.N[:, 0] > .8; joint(c, c.z - 4.2, on=fore + 0.)
    v.box((16.6, 18.05), (-4.7, 4.7), (2.4, 4.5), apron, w=.12)
    def bumper(c): box(c); fore = c.LN[:, 0] > .8; c.col = c.col * (1 + .35 * fore)[:, None]; plate(c, fore, rounded(c.b, c.c, (-3.5, 3.5, -.6, .45), .15), .82); [c.lay(fore * step(.05, -.05, rounded(np.abs(c.b), c.c, (q, q + .5, -.45, .3), .08)), BLACK) for q in (1., 2.4)]; c.lay(.7 * (c.LN[:, 2] > .9), CREAM * .9)
    M = put((18.6, 0, 2.5)); M = hinged((18.6, 5.2, 2.6), ('x', -5), ('z', -3)) @ M if hurt else M
    v.box((-.5, .5), (-5.5, 5.5), (-1.05, .95), bumper, at=[M], w=.16); v.box((-1.9, -.3), (4.95, 5.5), (-1.05, .95), bumper, at=[M, M @ put((0, -10.45, 0))], w=.14)
    v.box((7.6, 9.2), (-4.4, 4.4), (4.4, 13.2), UNDER, w=.05, fine=.3)          # the gap between cab and box

def arches(v, hurt):
    """Broad mudguards in the army's colour over all four wheels."""
    if v.part == 'CHASSIS': v.on('HOUSECOLOR02')
    o = [(-3.9, 2.1), (-2.55, 5.9), (2.7, 5.9), (4.1, 2.1), (3.3, 2.1), (2.45, 4.35), (1.3, 5.1), (-1.25, 5.1), (-2.4, 4.35), (-3.2, 2.1)]
    def guard(c): army(c); c.col = c.col * (1 + .35 * (np.abs(c.N[:, 2]) < .6))[:, None]; rivets(c, [(x + q, s * 6.05, 5.45) for x in AXLES for q in (-2, 0, 2) for s in (1, -1)], .2)
    for x in AXLES:
        for s in (1, -1): M = put((x, 0, 0)); M = hinged((x - 2.6, 5.5, 5.9), ('y', 9)) @ M if hurt and x < 0 and s > 0 else M; v.hull(o, (4.7, 6.02), guard, at=M if s > 0 else FLIP @ M, w=.12)

def wheels(v, **k):
    def dish(c, q, way):
        c.lay(c.all, GREEN * 1.25); c.lay(band(.82, .97, q, .03), MILK * 1.5); hole_ = np.hypot((q - .62) * 1.4, ((way * 4 / np.pi + .5) % 1 - .5) * np.pi / 4 * q * 1.4); c.lay(step(.2, .14, hole_), BLACK); c.col = c.col * (1 - .6 * np.exp(-((q - .38) / .07) ** 2) + .4 * step(.3, .2, q))[:, None]
    v.on('CHASSIS'); tyres(v, WHEELS, WHEEL, 1.95, dish, lugs=12, rim=.58, high=.2, deep=.42, **k)
