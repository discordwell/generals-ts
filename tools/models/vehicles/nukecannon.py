# The Nuke cannon, China's largest gun: a lorry's cab before a long bed on four short tracks, and on the bed a huge gun between four armoured blocks. To fire, the blocks slide together, the gun rises and four legs with posts in its army's colour swing out and stand on the ground.
from vehicles.kit import *
from vehicles.artillery_parts import *

REPLACES, DAMAGED = 'nvnukecn', 'nvnukecn_d'
# Packed and set up: x of the gun's pivot, its height; how far the blocks behind and in front have slid
PIVOT, LOW, MID, SLID = (-11.49, 0, 13.31), (-17.37, 0, 13.31), -2.38, (-5.88, 5.57)
UPRIGHT, FLAT, I = put(PIVOT, turned(('y', -35))), put(LOW), np.eye(4)
LEGS = ((1, 11.02, 0, (1, 2, 3)), (2, -10.98, 0, (4, 5, 6)), (3, 11.02, 180, (7, 8, 9)), (4, -10.98, 180, (10, 11, 12)))          # number, x, turn, toes: outside, behind and before as it sees them
TRACKS = (((5.5, 21.3), ('TREADSL01', 'TREADSR01')), ((-18.3, -2.4), ('TREADSL02', 'TREADSR02'))); SIDE = (6.85, 10.35)
SIGN = 2.1                                                               # how large the sign of radiation is on each side
STEEL_, GUNMETAL, CREAM, CHROME, ASH = rgb(206, 208, 200), rgb(198, 204, 188), rgb(218, 220, 188), V(1.6, 1.6, 1.5), rgb(202, 196, 182)

def vents(c, u, y, on, which):
    """A long dark field sunk into the roof of a block, in the roof's own green. u: along it, y: across; which: 0 to 3, for each block has its own openings in it."""
    low, high = ((-2.6, 2.7), (-2.6, 1.5), (-2.7, 2.6), (-1.5, 2.7))[which]; d = np.maximum(np.abs(u - (low + high) / 2) - (high - low) / 2, np.abs(y - 4.5) - .82); c.lay(.45 * on * np.exp(-((d - .2) / .12) ** 2), PALE * 1.2); c.lay(on * step(.05, -.05, d), DEEP * .9); c.lay(.6 * on * np.exp(-((d + .04) / .09) ** 2), BLACK * 2)
    inside = on * step(-.22, -.3, d); long = lambda n: band(.24, .7, (y - 3.9) / 1.2 * n % 1, .09); across = lambda a, k: band(.3, .68, (u - low) / k % 1, .1) * (u > a); c.lay(.75 * inside * (long(3), long(2) * step(.3, .2, np.abs(u - .2) - 1.5), across(-9, .52), np.where(u > 1.1, 0, long(3)))[which], BLACK * 1.5); c.lies -= .6 * inside
    if which in (1, 3): x = 2.5 if which == 1 else -2.35; q = np.maximum(np.abs(u - x) - .55, np.abs(y - 4.5) - .7); c.lay(on * step(.05, -.05, q), GREEN * 1.1); c.col = c.col * (1 - .6 * on * np.exp(-((q - .03) / .09) ** 2))[:, None]          # a small closed lid beside it

def make(hurt=False):
    v = Battery(main, ring=(MID, 0)); v.look.update(side=.46, teeth=(rgb(206, 178, 116), rgb(252, 238, 196), rgb(9, 8, 7)), pitch=1.3, bright=1.03, rim=.2); shut = None
    if hurt:                                                             # a shell went into the engine, one burnt out the left half of the cab, which has sagged, and one tore open the left block in front
        v.grime, shut = .85, about_((19.3, -5, 5), ('x', -2.2), ('y', 1.6), ('z', -1.2))
        v.blazes = [((27.8, 4, 13.2), 4.3, (-1, .05, .3), 10), ((30.3, 5.2, 9.4), 2.1, (0, .2, 1), 3.5), ((-27.6, 4.6, 11.6), 4.8, (.9, -.3, -.2), 11), ((8.5, 9.2, 7), 3, (-1, .05, 0), 11), ((-17, -9.5, 7), 2.8, (1, 0, 0), 9)]
    at_gun = lambda *q: tuple((UPRIGHT @ (*q, 1))[:3]); back = tuple(-UPRIGHT[:3, 0])          # a place on the gun as it is painted, and the way to its breech

    # The bed, its rails, the cab before it and the engine behind
    v.on('CHASSIS')
    def bed(c):
        lifted(main, .25)(c); top, side = c.N[:, 2] > .9, np.abs(c.N[:, 1]) > .7; c.col = c.col * np.where(top, .68, 1)[:, None]; rim = np.where(top & (np.abs(c.y) > 6.9), np.minimum(10.1 - np.abs(c.y), (13.2 - c.x) * .6 + (10.1 - np.abs(c.y)) * .8), 9); c.lay(.8 * step(1.3, 1.15, rim), PALE * 1.2); c.lay(side * 1., DEEP * .8); joint(c, rim - 1.35, *(np.where(top | side, c.x - x, 9) for x in (-19, -6.4, 6.2)), wide=.15)
        for x in (-21.6, -1.2, 1.9, 15.8): grate(c, c.y, c.x, (-3.9, 3.9), (x - 1.15, x + 1.15), 7, top, CREAM * .95, .28)
        for x in (-16.4, -8.6, 4.5, 10.3):
            for s in (1, -1): framed(c, np.maximum(np.abs(c.x - x) - 1.5, np.abs(c.y - s * 7.2) - 1.2), top, PALE * .9)
        for x in (11.02, -10.98): c.lay(side * step(1.75, 1.65, np.abs(c.x - x)) * band(5.95, 6.85, c.z, .04), BLACK)
        rivets(c, [(x, s * 9.5, 6.95) for x in (-22, -16, -13.5, -8.5, -3.9, -1, 3.6, 8.4, 12.4) for s in (1, -1)], .26); c.bare = np.maximum(c.bare, ~top)
    v.stack([(-24.05, 10.1), (13.2, 10.1), (17.5, 6.9), (19.4, 6.9), (19.4, -6.9), (17.5, -6.9), (13.2, -10.1), (-24.05, -10.1)], [(5.75, 0), (6.95, 0)], bed)          # thin, and its corners beside the cab cut off, so that one sees the upper run of the tracks
    v.hull([(-24.05, 5.8), (-26, 4.9), (-24, 2.5), (26, 2.5), (28, 4.9), (19, 5.8)], 6.3, dark, fine=.4)
    for y in (5.2, -5.2): v.box((-23.8, 18.8), (y - .5, y + .5), (6.9, 7.2), IRON * .6, w=0, fine=.5)

    v.on('CHASSIS', lean=shut)
    # The cab: a belt with a broad chrome grille below it that fills the front, over that a dark slope, low black windows set back between posts, and a heavy brow
    def broken(c, out, low, high, across):                               # a pane is out: a black hole, and a few unlike teeth of glass left in its frame
        way = across * .8 + .15 * np.sin(c.z * 3 + across); lean_ = way % 1; tooth = np.where(lean_ < .3, lean_ / .3, (1 - lean_) / .7) * (.1 + .6 * (np.sin(np.floor(way) * 2.3 + 1) * .5 + .5) ** 2); c.lay(out, BLACK * .5); c.lay(out * step(.04, -.04, np.minimum(c.z - low, (high - c.z) * 1.6) - tooth), rgb(128, 148, 150)); c.rough = np.where(out > .5, .95, c.rough); c.spared = np.maximum(getattr(c, 'spared', 0), out)
    def cab(c):
        lifted(main, .3)(c); front, side, y = c.N[:, 0] > .5, np.abs(c.N[:, 1]) > .7, np.abs(c.y); c.lay(.5 * front, PALE * 1.15); slope = (front | side) * step(11.85, 11.97, c.z)
        c.lay(slope, rgb(94, 101, 82) * np.where(front, 1.05, 1.3)[:, None]); c.lay((front | side) * band(11.3, 11.85, c.z, .05), CREAM * np.where(front, 1.5, 1.1)[:, None]); joint(c, *(np.where(slope * front > 0, d, 9) for d in (y - .5, y - 3.1)), np.where(slope > 0, c.z - 12.02, 9), wide=.12, deep=.7); c.lay(slope * front * band(.9, 2.7, y, .05) * band(12.55, 12.8, c.z, .04), BLACK)
        joint(c, np.where(side, c.x - 22.4, 9), np.where(side * (c.z < 11.4), c.x - 27.9, 9), np.where(side, c.z - 6.9, 9), wide=.13); c.lay(side * band(23, 24.1, c.x, .05) * band(10.1, 10.4, c.z, .04), BLACK)
        d = np.maximum(y - 5.72, np.abs(c.z - 8.7) - 2.5); on = front * step(.05, -.05, d); c.lay(front * np.exp(-((d - .14) / .13) ** 2), BLACK); c.lay(on, CHROME)
        for (a, b), (low, high), n in (((-1, 2.25), (6.65, 10.75), 6), ((2.85, 5.25), (6.65, 9.25), 4)):          # bright slats over black, in three fields
            field = front * step(.04, -.04, np.maximum(np.abs(y - (a + b) / 2) - (b - a) / 2, np.abs(c.z - (low + high) / 2) - (high - low) / 2)); c.lay(field, BLACK); way = (c.z - low) / (high - low) * n % 1; c.lay(field * band(.36, .78, way, .09), CHROME * (.62 + .3 * step(.4, .72, way))[:, None])
        if hurt: gone = on * (c.y > 0) * (d < -.3) * step(.5, .56, cloud(c.P * V(1, .55, 1.3), .7, 44, 2) + .1 * step(3, 5, c.y)); c.lay(gone, BLACK)          # slats knocked out of its left half
        lamp = front * step(.04, -.04, np.maximum(np.abs(y - 4.05) - 1.1, np.abs(c.z - 10.15) - .6)); c.lay(lamp, BLACK); glass = front * step(.04, -.04, np.maximum(np.abs(y - 4.05) - .72, np.abs(c.z - 10.15) - .42)); dead = glass * (hurt and c.y > 0); c.lay(glass, V(2.1, 1.85, 1)); c.lay(dead, rgb(58, 56, 46)); c.bare = np.maximum(c.bare, lamp); c.rough = np.where(glass - dead > .5, .4, c.rough); c.spared = on * np.where(c.y < 0, .8, .25); c.lies -= on
    ring_ = lambda z, b, y, k=.55: [(19.3, y, z), (b - k, y, z), (b, y - k, z), (b, k - y, z), (b - k, -y, z), (19.3, -y, z)]
    v.add(solid([ring_(4.3, 28.8, 6.5), ring_(6.1, 30.5, 6.75), ring_(11.75, 30.05, 6.45), ring_(13.3, 29.25, 5.85)], .18), cab, fine=1.15)
    def panes(c):
        front, side = c.N[:, 0] > .5, np.abs(c.N[:, 1]) > .5; c.lay(c.all, rgb(6, 7, 8)); c.lay(.5 * band(.42, .56, (c.y * .22 + c.z * .2 + c.x * .2) % 1, .1), rgb(40, 50, 52)); c.rough[:] = .75; c.lies -= 1; c.bare = c.all
        if hurt: broken(c, (c.y > 0) * 1., 13.35, 15.05, np.where(front, c.y, c.x))
        c.lay(side * band(25, 25.7, c.x, .05), DEEP)
    v.add(solid([ring_(13.2, 28.8, 5.5), ring_(15.3, 27.9, 4.65)], 0), panes, fine=1.1)
    def pillar(c): main(c); c.col = c.col * 1.5; c.bare = c.all
    def leaning(x, y, high=15.2): return solid([[(x[0], y[0], 13.25), (x[1], y[0], 13.25), (x[1], y[1], 13.25), (x[0], y[1], 13.25)], [(x[2], y[2], high), (x[3], y[2], high), (x[3], y[3], high), (x[2], y[3], high)]], 0)
    for s in (1, -1): v.add(leaning((28.45, 29.15, 27.7, 28.4), (4.95 * s, 5.8 * s, 4.15 * s, 5 * s)), pillar); v.add(leaning((19.3, 22.6, 19.3, 22.6), (4 * s, 5.82 * s, 4 * s, 5.05 * s)), lifted(main, .4))
    v.add(leaning((28.6, 29.2, 27.8, 28.45), (-.24, .24, -.24, .24)), pillar)
    def brow(c):
        lifted(main, .3)(c); roof, front = c.N[:, 2] > .9, c.N[:, 0] > .3; c.lay(.7 * roof, PALE * 1.05); c.lay(.8 * front, PALE * 1.3); joint(c, np.where(roof, c.x - 23.2, 9), wide=.12)
        for y in (-1.5, 0, 1.5): c.lay(roof * step(.32, .26, np.abs(c.y - y)) * band(24, 26, c.x, .05), BLACK)
    v.add(solid([ring_(15.05, 28.6, 5.2), ring_(15.5, 28.6, 5.1), ring_(16.35, 27.75, 4.55)], .14), brow)
    def bumper(c): lifted(dark, .4)(c); front = c.LN[:, 0] > .7; c.lay((front | (c.LN[:, 2] > .7)) * 1., CHROME * np.where(front, .95, .55)[:, None]); c.lay(front * band(.3, .72, c.b / 1.3 % 1, .06) * step(5.65, 5.55, np.abs(c.b)) * band(4.7, 5.4, c.c, .05), BLACK); c.spared = .6
    v.hull([(28.6, 4.75), (30.7, 4.75), (30.7, 5.8), (28.6, 5.8)], 6.35, bumper, w=.1, at=about_((29.6, 5.6, 5), ('x', 8), ('z', -3)) if hurt else None)          # hit, it hangs on one end
    def marker(c): c.lay(c.all, rgb(226, 104, 30) * 1.2); c.lay((c.LN[:, 2] < .5) * 1., BLACK); c.bare = c.all
    v.box((-.22, .22), (-.36, .36), (-.1, .2), marker, w=0, at=[put((28.22, y, 15.95), turned(('y', 42))) for y in (-2.7, 0, 2.7)])

    v.on('CHASSIS')
    def engine(c):
        lifted(main, .25)(c); roof, back, front, side = c.N[:, 2] > .8, c.N[:, 0] < -.8, c.N[:, 0] > .8, np.abs(c.N[:, 1]) > .8; c.lay(.5 * roof, PALE); joint(c, np.where(roof, c.x + 25.1, 9), np.where(roof, np.abs(c.y) - 5.2, 9), np.where(back | side, c.z - 9.6, 9), wide=.15)
        grate(c, c.y, c.z, (-6.5, 6.5), (7.9, 11.2), 12, front, PALE * 1.3, .3); grate(c, c.x, c.y, (-29.2, -26), (2.9, 4.7), 4, roof * (c.y > 0), GREEN, .2); grate(c, c.y, c.z, (-5.7, 5.7), (6.6, 9), 10, back, GREEN * 1.5, 0)
        for s in (1, -1): c.lay(back * step(.75, .65, np.abs(c.y - s * 4.6)) * band(9.9, 10.5, c.z, .05), rgb(214, 120, 40) * 1.6)
    plan = lambda x, y, low, high, k: [(x, y, low), (x, y, high - k), (x, y - k, high), (x, k - y, high), (x, -y, high - k), (x, -y, low)]
    v.add(solid([plan(-24, 10.1, 4.65, 12.1, .6), plan(-25.2, 9.6, 4.7, 12.1, .6), plan(-30.3, 6.7, 5.9, 10.7, .6)], .2), engine)
    if hurt: torn(v, put((-27.5, 4.1, 11.5), turned(('y', -15))), 1.7, ((20, 1.9, 30), (150, 1.2, 22), (260, 1.5, 40)), 4)
    v.on('HOUSECOLOR05')
    def plate(c): army(c); joint(c, np.where(c.LN[:, 2] > .9, np.abs(c.b) - 1.1, 9), wide=.12, deep=.55); c.lay((c.LN[:, 2] > .9) * band(-.25, .25, c.a, .04) * step(.9, .8, np.abs(c.b)), BLACK * 2)
    v.box((-1.9, 1.9), (-3.1, 3.1), (-.5, .55), plate, top=.3, at=[put((-27.6, -1.1, 11.4 + .35 * hurt), turned(('x', 8 * hurt), ('z', 5 * hurt), ('y', -15.3)))])
    v.on('HOUSECOLOR05', lean=shut); v.box((19.8, 22.9), (-3.5, 3.5), (16, 16.65), plate, top=.25)

    # Four short tracks, each with a frame between its wheels
    def dish(c): pale(c); c.col = c.col * 1.9
    v.on('CHASSIS')
    for (a, b), names in TRACKS:
        road = np.linspace(a + 2.5, b - 2.5, 4); wheels(v, [(x, 8.6, 1.52) for x in road if not (hurt and a > 0 and x == road[2])], 1.1, 3.2, dish, cols=8, flat=True); wheels(v, [(x, 8.6, 2.95) for x in (a, b)], 1.5, 3.3, dish, flat=True)
        v.track(names, [(x, 1.52, 1.1) for x in (road[0], road[-1])] + [(x, 2.95, 1.5) for x in (a, b)], SIDE); v.pieces.pop()
        wall = [(a - 1.45, 3), (a - .9, 1.85), (a + 2.2, .5), (b - 2.2, .5), (b + .9, 1.85), (b + 1.45, 3), (b + .9, 4.15), (b, 4.4), (a, 4.4), (a - .9, 4.15)]; v.add(solid([[(x, y, z) for x, z in wall] for y in (6.95, 7.35)], 0), DARK, both=True, fine=.2)          # the dark wall behind the wheels, of fewer corners than the toolbox's
        def beam(c): main(c); c.col = c.col * .8; c.bare = c.all; rivets(c, [(x, s * 10.15, 3) for x in np.linspace(a + 2.6, b - 2.6, 5) for s in (1, -1)], .2)
        v.hull([(a + 1.7, 2.6), (b - 1.7, 2.6), (b - 1.7, 3.35), (a + 1.7, 3.35)], (9.7, 10.15), beam, w=.08, at=[about_((a + 2, 9.9, 3), ('y', 7)) if hurt and a > 0 else I, FLIP])          # one hangs down
    v.treads = v.treads[:1]                                              # both roll in one rut

    # The gun's base: two halves of a low foot, on each two armoured blocks. Packed they lie apart, set up they meet and turn
    def foot(c):
        lifted(dark, .3)(c); top = c.N[:, 2] > .9; c.col = c.col * np.where(top, .6, 1)[:, None]; between = np.abs(c.x - MID) < 3.9; c.lay(top * between * step(.95, .8, c.edge), PALE * 1.1); c.lay(top * ~between, DEEP * .5); c.bare = np.maximum(c.bare, ~between); grate(c, c.x, c.y, (-6.2, 1.4), (-2.5, 2.5), 9, top, CREAM * .9, .28); [framed(c, np.maximum(np.abs(c.x - MID) - 3, np.abs(np.abs(c.y) - 5.7) - 1.7), top, GREEN * 1.05)]; joint(c, np.where(np.abs(c.N[:, 1]) > .7, c.z - 8.6, 9), wide=.12)
        for x in (-4.9, .2): q = np.hypot(c.x - x, c.z - 8.6); on = np.abs(c.N[:, 1]) > .7; c.lay(on * step(.95, .87, q), DARK); c.lay(on * step(.72, .64, q), STEEL_ * .8); c.lay(on * step(.3, .22, q), DARK)
    def armoured(c, s=1, sign=True):
        lifted(main, .12)(c); roof, out, across = c.N[:, 2] > .9, np.abs(c.N[:, 1]) > .6, np.abs(c.N[:, 0]) > .6; inner = out * (np.abs(c.y) < 3.3); u = (c.x - MID) * s - 9.3
        c.lay(.8 * roof, PALE * 1.12); c.lay(inner * .8, DEEP * .6); skirt = out * (1 - inner); joint(c, np.where((out | across) * ~(sign * out), c.z - 12.1, 9), np.where(skirt * (c.z < (11.2 if sign else 12.1)) > 0, np.abs(u) - 2.6, 9), wide=.13); framed(c, np.maximum(np.abs(u) - 2.5 + .12 * (c.z - 13), np.abs(c.z - 13.85) - 1.75) if not sign else np.maximum(np.abs(u) - 3.25 + .2 * (c.z - 13.2), np.abs(c.z - 13.65) - 2.35), skirt, mix(np.broadcast_to(PALE, c.col.shape), c.col, .45)); joint(c, *(np.where((out | across) * (1 - inner) * ~(sign * out) > 0, c.z - z, 9) for z in (11, 15.35)), wide=.09, deep=.5)
        vents(c, u, np.abs(c.y), roof, (s > 0) * 2 + (c.y.mean() > 0))
        if sign and hurt and c.y.mean() < 0: k = bitten(c); c.lay(step(1.25, .95, k), GLOWED * .9); c.lay(step(1.02, .8, k), SOOT); c.lay(step(.8, .55, k), BLACK); c.lay(.9 * step(.2, .1, c.edge) * step(1.15, .95, k) * step(.44, .5, cloud(c.P, .9, 92, 2)), NAKED * .8); c.bare = np.maximum(c.bare, k < 1.2); c.rough = np.where(k < 1.1, 1, c.rough)
    def bitten(c): return np.linalg.norm((c.P - V(MID - 12.6, -5.4, 16)) * V(1, .9, 1), axis=1) / 3.1 + .7 * (cloud(c.P, .75, 91, 3) - .5)          # how far from the corner that a shell has broken off, 1 where its soot ends
    def signed(c, burnt):                                                # the sign on a plate of its own, so that its yellow can look to the sky and lives on in the shade
        trefoil(c, c.b, c.c, SIGN, 1., .94); c.lay(.4 * step(.52, .66, cloud(c.P, .7, 93, 3)) * (c.col[:, 0] > .5), rgb(196, 160, 40)); c.bare = c.all
        if hurt: c.lay(.55 * step(.5, .66, cloud(c.P * V(1, 1, .5), .6, 94, 3)), SOOT * 1.5); c.spared = .6
        if burnt: k = np.hypot(c.b, c.c) / SIGN + .8 * (cloud(c.P, .8, 95, 3) - .5); k = np.maximum(k * .78, 1.85 - .8 * bitten(c)); c.lay(.85 * step(.72, .95, k), rgb(138, 88, 30)); c.lay(step(.92, 1.12, k), SOOT); c.spared = 1
    def plate_of_sign(side):
        M = np.eye(4); M[:3, 0], M[:3, 2] = (0, side * .939, .343), (0, -side * .343, .939); M[:3, 1] = np.cross(M[:3, 2], M[:3, 0]); M[:3, 3] = (MID - 9.2, side * 7.03, 13.65); sheets = lathe([(-.03, SIGN * 1.14), (.07, SIGN * 1.14), (.07, 0)], 18, 0); up = M[:3, :3].T @ V(0, 0, 1)
        for sh in sheets: sh.normal = unit(sh.normal * .4 + up * .6)
        v.add(sheets, lambda c: signed(c, hurt and side < 0), M, fine=1.3)
        if hurt and side < 0: t = np.radians(np.arange(0, 360, 30)); v.add([face(np.c_[0 * t, SIGN * 1.14 * np.cos(t), SIGN * 1.14 * np.sin(t)][::-1], V(-1, 0, 0))], BLACK * 2, M, fine=.2)          # its back, which one sees through the hole beside it
    def broken_off(lo, hi):
        """The right block behind after a hit: its upper corner behind is beaten in and broken off, each time it goes up by another way, so that no edge of it is straight. Also the corners of it, from below to above, for what is bent out there."""
        def ring(z, r0, r1, c, s1):                                      # how far in from the straight block: two places on its rear edge, the corner itself, one on its side
            t = (z - 9.8) / 6.85; a, b, y = lo[0] + (hi[0] - lo[0]) * t, lo[1] + (hi[1] - lo[1]) * t, 8.45 - 2.5 * t; return [(b, -3.1, z), (a + r0, -3.1, z), (a + r1[0], -y + r1[1], z), (a + c[0], -y + c[1], z), (a + s1[0], -y + s1[1], z), (b, -y, z)]
        rings = [ring(9.8, 0, (0, 1.8), (0, 0), (1.5, 0)), ring(13.1, 0, (.2, 2.1), (.5, .6), (1.5, 0)), ring(15, .5, (1.3, 2.3), (1.7, 2), (1.5, .6)), ring(16.65, .2, (.8, 1.2), (2.3, 2.2), (3.4, .35))]; return solid(rings, .09), np.array(rings)
    def shard(c): c.lay(c.all, SOOT * 1.1); c.lay(step(.34, .2, c.edge + .5 * (cloud(c.P, .9, 97, 2) - .5)), GLOWED * .8); c.lay(.9 * step(.15, .07, c.edge), NAKED * .85); c.bare, c.spared, c.rough[:] = c.all, 1, 1
    if hurt: v.blazes = [((MID + 9.6, 6.6, 13.4), 3.9, (-.8, -.25, .5), 9), ((MID - 11.8, -5.4, 16.2), 1.7, (.8, .5, .1), 5)]
    for s, parts in ((-1, 'TURRETBACK'), (1, 'TURRETFRONT')):
        standing(v, I, ('TURRET01', I), (parts, put((SLID[(s + 1) // 2], 0, 0))), turns=True); x = lambda *q: sorted(MID + s * k for k in q)
        v.box(x(.02, 14.65), (-8.35, 8.35), (7.25, 9.95), foot, w=0)
        for side in (1, -1):
            lo, hi = x(3.95, 14.55), x(6.3, 12.6); paint = lambda c, s=s: armoured(c, s, s < 0)
            if hurt and s < 0 and side < 0:
                body, R = broken_off(lo, hi); v.add(body, paint)
                for (i, j, k), (a, b) in (((3, 2, 3), (-.5, .9)), ((3, 3, 4), (.1, 1.15)), ((2, 2, 3), (-1.1, .25))): P = np.array([R[i, j], R[i, k], (R[i, j] * .4 + R[i, k] * .6) + (a, 0, b)]); P[:2] -= (0, 0, .12); n = unit(np.cross(P[1] - P[0], P[2] - P[0])); v.add([face(P, n), face(P[::-1], -n)], shard, fine=1.5)          # three pieces of its plates, bent out, each with its whole foot on a broken edge
            else: v.add(solid([[(a, 3.1, z), (b, 3.1, z), (b, y, z), (a, y, z)] for z, (a, b), y in ((9.8, lo, 8.45), (16.65, hi, 5.95))], .2), paint, FLIP if side < 0 else None)
            if s < 0: plate_of_sign(side)

        if hurt and s > 0: torn(v, put((MID + 9.6, 7.05, 13.45), turned(('x', -71))), 1.35, ((75, 1.5, 32), (190, 1.1, 24), (310, 1.3, 40)), 8)

    # The gun: a housing for its breech with a red star and the sign of radiation, a thick root, a collar on an axle, a barrel in pieces
    if hurt: v.blazes = [(at_gun(8.6, 2.6, 2.4), 2.5, back, 8), (at_gun(23.2, -1.4, 1), 1.9, back, 6.5), (at_gun(19, 1.6, 1), 1.5, back, 4)]          # its muzzle stays as pale as it was: by that one finds it
    standing(v, UPRIGHT, ('TURRETEL', UPRIGHT), ('ELEVATIONBARREL', FLAT), turns=True)
    def housing(c):
        lifted(main, .35)(c); top, side, back = c.LN[:, 2] > .9, np.abs(c.LN[:, 1]) > .9, c.LN[:, 0] < -.9; c.lay(.75 * top, PALE * 1.04); joint(c, np.where(top | side, c.a - 2.1, 9), np.where(top | side, c.a - 3.9, 9), wide=.15); c.col = c.col * (1 - .25 * top * band(2.1, 3.9, c.a, .05))[:, None]
        grate(c, c.b, c.a, (-2.2, 2.2), (2.5, 3.5), 5, top, PALE, 0, share=(.25, .7)); d = star(-c.b, c.a - 6.45, 2.45); c.lay(top * step(.2, .06, d) * .6, rgb(206, 196, 164)); c.lay(top * step(.03, -.05, d), rgb(186, 30, 22)); c.spared = .85 * top * step(.3, .1, d)
        trefoil(c, -c.b, c.a + .85, 1.95, top, 1.); c.spared = c.spared * (.55 if hurt else 1); c.lay(.5 * hurt * top * step(.5, .64, cloud(c.P, .6, 96, 3)) * (c.a < 1.4), SOOT * 1.4); grate(c, c.c, c.a, (-1.9, 1.9), (4.6, 8.2), 4, side, GREEN * .8, .25, .2, (.1, .5))
        ring = np.maximum(np.abs(c.b), np.abs(c.c - .15)); c.lay(back * step(2.45, 2.35, ring), BLACK); c.lay(back * band(2.35, 2.75, ring, .04) * .8, WARNING); c.lay(back * band(2.35, 2.75, ring, .04) * band(.25, .75, (c.b + c.c) * .7 % 1, .07), BLACK)
    v.add(solid([[(x, 2.3, 3.4), (x, 3, 2.7), (x, 3, -3.1), (x, -3, -3.1), (x, -3, 2.7), (x, -2.3, 3.4)] for x in (-3.9, 9.2)], .16), housing, fine=1.15)
    def breech(c): metal(STEEL_ * .9)(c); q = np.hypot(c.b, c.c); c.lay(step(1, .9, q) * (c.LN[:, 0] < -.7), IRON * .7); c.lay(step(.4, .32, q), BLACK)
    v.round([(-.35, 0), (-.35, 1.7), (.3, 1.9), (.3, 0)], put((-4, 0, .1)), breech, 11)
    def root(c): coat(GUNMETAL * .92, BRIGHT * .95, GREEN)(c); joint(c, c.a - 11.4, wide=.16); c.lay(.7 * step(1, 0, np.abs(c.a - 9.6)), DARK)
    v.round([(9, 2.85), (14.9, 2.62)], put(), root, 15, w=0)
    def collar(c): lifted(main, .35)(c); front = c.LN[:, 0] > .9; c.lay(front * step(2.3, 2.2, np.hypot(c.b, c.c)), BLACK); c.lay((c.LN[:, 2] > .9) * .8, PALE * 1.06); rivets(c, [], .2); c.lay((c.LN[:, 2] > .9) * band(-.35, .35, c.a - 16.1, .05) * band(.25, .75, c.b * .8 % 1, .07) * (np.abs(c.b) < 2), BLACK)
    v.add(solid([[(x, 2.2, 3.15), (x, 2.95, 2.4), (x, 2.95, -2), (x, 2.2, -2.75), (x, -2.2, -2.75), (x, -2.95, -2), (x, -2.95, 2.4), (x, -2.2, 3.15)] for x in (14.75, 17.5)], .16), collar)
    standing(v, UPRIGHT, ('BARREL01', UPRIGHT), ('GUNBARREL', FLAT), turns=True)
    seams = (19.6, 21.9, 24.2, 26.5, 28.7); tube_ = segments(used(coat(GUNMETAL, BRIGHT, GREEN * 1.1, .1), BRIGHT, .3, .25, (.3, 1, 1), 11), seams, (1.14, .9), .2)
    v.round([(9.6, 2.3), (17, 2.25), (30.7, 1.62)], put(), tube_, 15, w=0)
    def brake(c):                                                        # pale steel with short slots, soot only between these, and a narrow round rim of worn steel: bright on the lip that the sky falls on, dark on the other, and sooty where it has been hit
        metal(BRIGHT * .95, BRIGHT * 1.15)(c); turn, q = np.arctan2(c.b, c.c) / 2 / np.pi % 1, np.hypot(c.b, c.c); k = cloud(c.P * V(.5, 1, 1), .8, 23, 2) - .5; c.lay(.4 * step(31.8, 33, c.a + 2 * k) * step(35, 34.4, c.a + k), SOOT * 1.3); c.lay(band(32.6, 34.4, c.a, .06) * band(.25, .75, turn * 6 % 1, .07), BLACK)
        rim = step(35.1, 35.25, c.a); lit = step(-.75, .85, (c.c + .35 * c.b) / 1.6 + .9 * k); c.lay(rim, mix(np.broadcast_to(rgb(70, 67, 62), c.col.shape), rgb(190, 186, 174), lit)); c.lay(.5 * rim * step(.5, .62, cloud(c.P, 1.1, 24, 2)), rgb(116, 106, 92))
        if hurt: c.lay(.85 * rim * step(.62, .36, lit + .9 * (cloud(c.P, .9, 27, 2) - .5)), SOOT * .9); c.lay(.6 * step(33.4, 35, c.a + 2 * k), SOOT * 1.2)
        warned(c, c.a, turn, 30.55, 31.75, 8); joint(c, c.a - 32, wide=.17); c.bare = np.maximum(c.bare, rim); c.spared = .95 * step(29, 30, c.a)
    v.round([(30.35, 1.6), (30.5, 1.8), (31.8, 1.8), (32.3, 1.9), (35, 1.94), (35.45, 1.9)] + [(35.5 + .42 * np.cos(a), 1.5 + .36 * np.sin(a)) for a in np.radians((60, 31, 2, -27, -56))], put(), brake, 15, w=.1); mouth(v, put(), 35.75, 1.2, 4, 85, 15)
    axle = put((16.26, 0, -.13)); lifted_ = UPRIGHT @ axle @ put(turn=about('y', 110)); standing(v, lifted_, ('TURRETEL', lifted_), ('LIFTERS', FLAT @ axle), turns=True)
    v.round([(-4.6, 0), (-4.6, .66), (4.6, .66), (4.6, 0)], put(turn=LEFT), IRON * .7, 8, w=0)
    # Its two rams, all of steel: at each end an eye on a bolt, at the thick end a clamp round it, and rust only in the joints
    def ram(c): metal(ASH * 1.3, ASH * 1.5)(c); c.col = c.col * (1 - .2 * band(2.3, 8.2, c.a) + .2 * step(9, 9.1, c.a))[:, None]; joint(c, c.a - 1.6, c.a - 2.35, c.a - 5.2, c.a - 8, c.a - 9.1, wide=.14, deep=.8); c.lay(.5 * np.exp(-((c.a - 2.45) / .18) ** 2), RUST)
    v.round([(.6, .96), (1, 1.14), (2.2, 1.14), (2.6, .95), (8.9, .99), (8.95, .66), (13.4, .66)], [put((0, y, 0)) for y in (4.5, -4.5)], ram, 9, w=0)
    def eye(c): metal(ASH * 1.1, ASH * 1.25)(c); q = np.hypot(c.b, c.c); flat = np.abs(c.LN[:, 0]) > .8; bolt = flat * step(.5, .44, np.maximum(np.abs(c.b), np.abs(c.b) * .5 + np.abs(c.c) * .87)); c.lay(.85 * flat * step(.86, .72, q), RUST * .9); c.lay(flat * step(.62, .55, q), BLACK * 2); c.lay(bolt, STEEL_ * 1.3); joint(c, np.where(flat, 9, c.a), wide=.1, deep=.6)
    v.round([(-.85, 0), (-.85, 1.24), (.85, 1.24), (1.05, .55), (1.05, 0)], [put((x, s * 4.5, 0), about('z', 90 * s)) @ np.diag([k, k, k, 1]) for x, k in ((0, 1), (13.9, .8)) for s in (1, -1)], eye, 8, w=0)

    if hurt: v.blazes = [((11.5, 11, 6.5), 1.8, (.7, .7, 0), 6)]
    # Four legs: an arm that swings out of the bed, a post in the army's colour, three toes that unfold on the ground
    at = lambda x, y, z, turn: put((x, y, z), turned(('z', turn)))
    legs = [[q for q in LEGS if q[0] != 3], [q for q in LEGS if q[0] == 3]] if hurt else [LEGS]          # hit, one leg is burnt and bent, and has lost a toe
    poses = (at(11.02, -9.9, 6.49, 45), at(19.3, -18.19, 4.29, 45)), (at(11.02, 9.9, 6.49, 135), at(19.3, 18.19, 4.29, 135))
    def arm(c): lifted(pale, .5)(c); top = c.LN[:, 2] > .9; grate(c, c.b, c.a, (-9.9, -3.2), (-.75, .75), 7, top, PALE * 1.2, .2); q = np.hypot(c.a, c.b + 1.2); c.lay(top * step(.7, .6, q), rgb(178, 140, 62)); c.lay(top * step(.3, .22, q), DARK); joint(c, np.where(top, c.b + 2.5, 9), wide=.14); c.lay(top * (np.maximum(np.abs(c.a), np.abs(c.b + 11.72)) < 1.1), DARK)
    def post(c): army(c); c.col = c.col * (1.1 + .7 * step(.5, .2, np.abs(c.LN[:, 2])))[:, None]; wall = np.abs(c.LN[:, 2]) < .5; joint(c, *(np.where(wall, c.c - z, 9) for z in (-2.7, -1.2, .3)), wide=.12, deep=.55); across = np.where(np.abs(c.LN[:, 0]) > .7, c.b, c.a); [c.lay(wall * step(.3, .24, np.abs(across)) * step(.34, .28, np.abs(c.c - z)), BLACK * 2) for z in (1.4, 2.7)]; c.lay((c.LN[:, 2] > .9) * step(.55, .48, np.hypot(c.a, c.b)), BLACK * 2)
    sq = lambda r, z: [(r, r, z), (-r, r, z), (-r, -r, z), (r, -r, z)]
    for some, (arm_at, post_at) in zip(legs, poses):
        bent = len(some) == 1; standing(v, arm_at, *((f'ARM0{n}', at(x, 0, 6.84, t)) for n, x, t, _ in some)); v.add(solid([[(1.4, 0, z), (1.4, -12.9, z), (-1.4, -12.9, z), (-1.4, 0, z)] for z in (-.42, .05)], 0), arm)
        standing(v, post_at, *((f'HOUSECOLOR0{n}', at(x, -11.72 if t == 0 else 11.72, 9.64, t)) for n, x, t, _ in some)); v.add(solid([sq(1.3, -4.25), sq(1.2, -1.9), sq(.98, 3.9)], .1), post, about_((0, 0, -3), ('x', 7), ('y', -5)) if bent else None)
    toes = [(f'TOE{n:02}', at(x, 11.72 * (1 if t else -1), 5.38, t) @ at(a, b, 0, r)) for _, x, t, three in LEGS for n, (a, b, r) in zip(three, ((0, -1.07, 0), (-1.07, 0, -90), (1.07, 0, 90)))]; gone = [v.without.append(toes.pop(7)[0])] if hurt else []
    standing(v, toes[0][1], *toes)
    def toe(c): metal(BRIGHT, BRIGHT * 1.15)(c); joint(c, *(c.c + z for z in (.7, 1.25, 1.8)), wide=.12, deep=.6)
    v.add(solid([[(1, -.02, .1), (1, .22, .1), (-1, .22, .1), (-1, -.02, .1)], [(.62, -.1, -2.1), (.62, .1, -2.1), (-.62, .1, -2.1), (-.62, -.1, -2.1)]], 0), toe)
    return v

def various(hurt=False): from vehicles import finds, china_mended, rank_finds; v = rank_finds.nukecannon(make(hurt), hurt); china_mended.nukecannon(v); return finds.dealt(v)
