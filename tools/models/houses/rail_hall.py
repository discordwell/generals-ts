# The hall over the rails (AsianTrainStation02): open at both ends, so that several make one long hall. Low pale walls with platforms inside, above them a row of arched windows in orange wood, and the great gable of orange timber: broad boards at both ends, between them fields of crossed bars over dark glass with a line of pale slats
from houses.asia_faces import *

SIZE = 1024; REPLACES = replaces('cbnbtraist'); WOOD_, DEEP_, GLASS__, STONE, SLAT, IRONS = rgb(218, 156, 88), rgb(150, 98, 54), rgb(50, 42, 38), rgb(206, 178, 152), rgb(172, 164, 104), rgb(74, 78, 82)
Y, IN = (-39.8, 40.8), 30.; EAVE, RIDGE, HALF = 31., 44.6, 32.8; LONG = math.hypot(HALF, RIDGE - EAVE)
def timber(base=WOOD_, wide=2.6, along_=False):
    def f(c): q = c.b if along_ else c.a; c.lay(c.all, base, .8); c.col = c.col * (.92 + .16 * one(np.floor(q / wide)))[:, None]; blotch(c, 1.08, .88, .12, 4); joints(c, (wide, q, 0), dark=.34, wide=.22)
    return f
def skin(c):
    """One slope, seen from outside: a along the hall, b from the eaves up to the ridge"""
    a, v = c.a, c.b; timber(WOOD_, 2.6, True)(c); mid = np.abs(a) < IN
    for v0, v1 in ((2.2, 14.6), (20.2, LONG - 1.6)):                     # crossed bars: squares with both diagonals, over dark glass
        on = mid * band(v0, v1, v, .1); n = 2; h = (v1 - v0) / n; w = 60 / 10; x, y = (a + IN) / w % 1, (v - v0) / h % 1; far = np.minimum.reduce([np.minimum(x, 1 - x) * w, np.minimum(y, 1 - y) * h, np.abs(x - y) * w * .7, np.abs(x + y - 1) * w * .7]); q = one(np.floor((a + IN) / w), np.floor((v - v0) / h), v0); c.lay(on * step(.9, .7, far), WOOD_ * V(.66, .58, .48)); c.lay(on * step(.34, .5, far), mix(GLASS__ * .8, GLASS__ * 1.5, y * .6 + .4 * q), .5); c.lay(on * step(.26, .0, np.abs(far - .5)) * .3, DARK); c.lies -= on * step(.5, .7, far) * .7
    on = mid * band(15.2, 19.6, v, .1); c.lay(on, GLASS__ * .9); c.lay(on * step(.5, .7, ridges(a, 2.)), SLAT, .6); c.lay(band(LONG - 1.1, LONG + 1, v, .1), WOOD_ * 1.1)
    for x in (-IN, IN): c.lay(.5 * band(x - .25, x + .25, a, .1), DARK)
def arches(c):
    """Over the wall: round windows side by side, their frames of orange wood"""
    a, v = c.a, c.b; timber(WOOD_ * .96)(c); w = 80.6 / 8; u = (a % w) - w / 2; r = 3.9; d = np.where(v < 9, np.abs(u) - r, np.hypot(u, v - 9) - r); on = step(.1, -.1, d) * (v > 1.6); c.lay(on, mix(GLASS__ * .62, GLASS__ * 1.3, v / 15), .4); c.lay(band(.0, .7, d, .1) * (v > 1), WOOD_ * 1.14); bar = np.minimum.reduce([np.abs(u), np.abs(np.abs(u) - 2.1), np.abs(v - 8.6)]); c.lay(on * step(.34, .2, bar), WOOD_ * .9); c.lay(.6 * on * step(1, .2, -d), DARK); c.lies -= on
    if now['much']: gone = on * (one(np.floor(u / 2.1), np.floor(a / w), v > 8.6) < .1 + .5 * now['much'] + heat(c.P, now['fires'])) * step(.1, .3, bar); c.lay(gone, DARK * .4)
def stone(c): concrete(STONE, (11.5, 5.2), 15.8, 4, .6)(c)
def lamps(c): stone(c); c.glow = c.glow + LAMP * (.6 * (c.N[:, 0] * c.x < 0) * np.exp(-((np.abs(c.y) - 24) / 5) ** 2 - ((c.z - 11) / 4) ** 2))[:, None]

def make(state='whole'):
    ruin, whole = state == 'ruin', state == 'whole'; keep, hidden = parts_of('cbnbtraist', state); b = Building(plaster(STONE), state, hidden, 1, keep); b.look |= BRIGHT.get(state, {}); b.grime = 1.6; b.quality = (76, 66) if b.hurt else b.quality; b.soot = b.fires = {'damaged': [(33, -12, 17, 10), (20, 16, 36, 12), (-16, -18, 38, 12), (-33, 16, 17, 10)], 'ruin': [(33, -10, 18, 14), (18, 8, 36, 19), (-16, -14, 38, 19), (-33, 16, 18, 14), (-20, 24, 34, 12)]}.get(state, [])
    flat = state == 'rubble'
    for s in (1, -1):                                                    # the wall and its platform
        x = (30, 33.7) if s > 0 else (-33.7, -30); bites = [] if whole else [(33 * s, -8 * s if not flat else -24 * s, 9 if not ruin else 12, 8)] + ([(33 * s, 20, 24, 2)] if flat else [])
        b.walls([(x[1], Y[0]), (x[1], Y[1]), (x[0], Y[1]), (x[0], Y[0])], (0, 15.8 if not flat else 11), 1.2, (), bites, low=0, paint=stone, inside=stone, seed=3 + s, fine=.7) if b.hurt else b.add(slabby(x, Y, (0, 15.8)), lamps, fine=.8)
        p = (19.2, 30) if s > 0 else (-30, -19.2); b.add(slabby(p, Y, (-.5, 6.4)), lambda c: (stone(c), c.lay((c.N[:, 2] > .5) * band(19.4, 20.6, np.abs(c.x), .1), rgb(206, 172, 62)), c.lay((c.N[:, 2] > .5) * band(20.6, 21., np.abs(c.x), .1), DARK * 2)), fine=.6); b.casts(oblong(min(x[0], p[0]) + .3, max(x[1], p[1]) - .3, Y[0] + .3, Y[1] - .3), (-1, 6)); b.casts(oblong(x[0] + .5, x[1] - .5, Y[0] + .5, Y[1] - .5), (5, 15 if not flat else 8))
    if flat:
        fallen(b, [(-4, 10, .3, 24, 22, 8, 24), (8, -22, .3, 18, 14, 6, 16)], STONE * .9); g = np.random.default_rng(4)
        for i in range(16): x, y, t = g.uniform(-22, 22), g.uniform(-30, 30), g.uniform(0, 180); d = V(math.cos(math.radians(t)), math.sin(math.radians(t)), g.uniform(-.1, .4)) * g.uniform(8, 15); b.bar(V(x, y, 3) - d, V(x, y, 6) + d, [(-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5)], timber(WOOD_ * (.6 if i % 2 else .95)), w=0, fine=.5)
        for x, y, l, t, k in ((-14, -6, 26, 20, 13), (10, 20, -22, 70, 11), (16, -12, 18, 130, 9)): b.add([grid(np.array([[(-k, -k * .7, 0), (k, -k * .7, 0)], [(-k, k * .7, 0), (k, k * .7, 0)]], float), np.broadcast_to(V(0, 0, 1.), (2, 2, 3)))], skin, put((x, y, 7), turned(('x', l), ('z', t))), fine=.8)
        b.casts(oblong(-24, 24, -26, 26), (-1, 6)); strew(b, oblong(-33, 33, *Y), 30, 4, (1, 3), (WOOD_ * .7, STONE * .8, SOOT)); return b
    first = b.now(); turn = lambda s: np.array([(0, -s, 0), (s, 0, 0), (0, 0, 1)], float); n = (9, 4) if b.hurt else (2, 2); tilt = math.atan2(RIDGE - EAVE, HALF); faces, under = [], []
    for s in (1, -1):                                                    # a wall of windows on each side, and a slope of the roof: X of each lies along the hall, from its left to its right as one sees it from outside
        W = np.eye(4); W[:3, :3] = np.stack([V(0, s, 0.), V(0, 0, 1.), V(s, 0, 0.)], 1); W[:3, 3] = (32.4 * s, .5, 15.8); b.add([panel(np.eye(4), oblong(-40.3, 40.3, 0, EAVE - 15.8))], arches, W); b.add([panel(put((0, 0, -.7)), oblong(-40.3, 40.3, 0, EAVE - 15.8), (), True)], arches, W, fine=.5)
        up = V(-s * math.cos(tilt), 0, math.sin(tilt)); R = np.eye(4); R[:3, :3] = np.stack([V(0, s, 0.), up, np.cross(V(0, s, 0.), up)], 1); R[:3, 3] = (HALF * s, .5, EAVE); faces.append(R); u, v = np.linspace(-40.3, 40.3, n[0]), np.linspace(-.6, LONG, n[1]); net = np.stack([*np.meshgrid(u, v), np.zeros((n[1], n[0]))], -1); b.add([grid(net, np.broadcast_to(V(0, 0, 1.), net.shape))], skin, R); net = net - (0, 0, .9); b.add([grid(net, np.broadcast_to(V(0, 0, -1.), net.shape))], lambda c: (c.lay(c.all, DEEP_ * .62, .8), c.col.__imul__((.7 + .5 * step(.5, .8, ridges(c.a, 6.)))[:, None])), R, fine=.45)
        b.add(slabby((-40.3, 40.3), (-1.2, -.3), (-1., .1)), timber(WOOD_ * .9), R, fine=.5)
        for y in (-40.3, 40.3): b.add(slabby((y - .4, y + .4), (-1.2, LONG), (-1.4, .25)), WOOD_ * 1.05, R, fine=.5)
    if b.hurt: holes = {'damaged': [(18, 14, 37, 6.5), (-14, -14, 39, 7), (-22, 20, 35, 4), (25, -20, 34, 3.6)], 'ruin': [(16, 7, 38, 9), (-13, -13, 39, 9), (-20, 20, 36, 5.5), (10, 25, 41, 5), (23, -20, 35, 6), (6, -23, 42, 4.5), (32, 14, 24, 6), (-25, -2, 34, 4), (-7, 10, 42, 4.5), (25, 24, 34, 4), (12, -9, 40, 3.5)]}[state]; tear(b, first[0], holes, 3)
    b.bar((0, Y[0] - .1, RIDGE - .2), (0, Y[1] + .1, RIDGE - .2), [(-1.3, -.3), (1.3, -.3), (.6, .6), (-.6, .6)], WOOD_ * 1.1, w=0, fine=.5)
    beam = lambda a, e, r=.5: b.bar(a, e, [(-r, -r), (r, -r), (r, r), (-r, r)], DEEP_ * 1.15, w=0, fine=.5)
    for y in (Y[0] + .6, *(() if ruin else (.5,)), Y[1] - .6):           # the trusses, seen from both ends
        beam((-32, y, EAVE - .4), (32, y, EAVE - .4), .7); at = [(x, EAVE + (HALF - abs(x)) / HALF * (RIDGE - EAVE) - 1.) for x in np.linspace(-24, 24, 7)]; [beam((x, y, EAVE), (x, y, z), .35) for x, z in at]
        if abs(y) > 10: [beam((x, y, EAVE), (x2, y, z), .3) for (x, _), (x2, z) in list(zip(at, at[1:]))[::1]] + [beam((x2, y, EAVE), (x, y, z), .3) for (x, z), (x2, _) in zip(at, at[1:])]
    b.rods([((22 * s, y, 6), (22 * s, y, 33.5)) for s in (1, -1) for y in (-29, -9.5, 10, 29.5)], .5, IRONS, 5)
    b.cast.append(solid([[(-32, y, EAVE - 6), (32, y, EAVE - 6), (32, y, EAVE - .6), (0, y, RIDGE - 1.2), (-32, y, EAVE - .6)] for y in (Y[0] + .6, Y[1] - .6)], 0))
    if b.hurt:
        if ruin: sag(b, [(-34, -40, 0), (34, -40, 0), (34, 41, 2), (-34, 41, 0), (2, 2, 9), (-34, 4, 5), (34, 4, 6)], [(0, 1, 4), (1, 6, 4), (6, 2, 4), (2, 3, 4), (3, 5, 4), (5, 0, 4)], 17, 36, first[0]); [beam((x, y, z), (x2, y2, z2), .5) for x, y, z, x2, y2, z2 in ((-26, -6, 9, 2, 8, 30), (20, 2, 8, 12, -10, 32), (-10, 20, 1, 6, 26, 30), (8, -14, 1, -12, -20, 26))]
        fallen(b, [(-10, -12, .3, 7, 8, 3., 12), (14, 8, .3, 6, 8, 2.6, 10)] if ruin else [(-12, -13, .3, 4, 5, 1.6, 8)], WOOD_ * .7); strew(b, oblong(-33.7, 33.7, *Y), 26 if not ruin else 30, 4, (1, 2.8), (WOOD_ * .7, STONE * .8, SOOT * 1.2))
    b.look |= dict(wide=.4); return b
