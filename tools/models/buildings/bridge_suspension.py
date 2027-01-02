# The great suspension bridge over the strait (docs/buildings.md, "Bridges"): a road more than two thousand units long between two towers, with its cables. The charges that lie on it in its mission stay the game's.
# In ruins it is the bridge of that mission's film, and nearly all the time still whole: then the game's movement takes the way between the towers from there and lets seven pieces of it fall, each with the tanks on it, while the cables swing down from both towers link by link. Each of ours has the name of the game's that moves so.
from buildings.bridge_concrete import *

REPLACES = dict(whole=['cmtsingma'], ruin=['cmtsingma_a'])
TAR, CREAM, TOWER, WIRE_ = rgb(110, 113, 119), rgb(176, 170, 150), rgb(146, 148, 146), rgb(142, 126, 102)
EACH, BROAD = 11.27, 1.35                                                # the ropes: how far apart they hang, and how broad they are. They are what one knows the bridge by from afar, so they are bands, dark brown with a pale middle
LONG, HALF, WAY, TOWERS = 1118.5, 31., 27.5, (839.5, -854.3)
PIERS = (1006.2, 1055.9, -1070., -1020.4)
ROPES = ['mesh04', 'mesh104']          # of the game's: what one sees through between its ropes. In the film they are hidden when the way breaks, and ours with them
INNER, LOW, GAP = 'MESH105', -162., 2.8  # the way between the towers, how far below it its pieces wait in the water for their moment, and how far their teeth stand out
PIECES = dict(MESH59=(-817, -621), MESH52=(-622, -360), MESH61=(-361, -99), MESH29=(-100, 162), MESH60=(162, 424), MESH51=(423, 685), MESH56=(685, 815))
LINKS = {-1: dict(MESH25=(-853, -693), MESH22=(-693, -529), MESH23=(-529, -334), MESH24=(-334, -132.5), BOX301=(-132.5, -11), BOX300=(-11, 113), BOX299=(113, 316), BOX298=(316, 514), BOX297=(514, 674), BOX302=(674, 840)),
         1: dict(BOX288=(-853, -693), BOX287=(-693, -529), BOX286=(-529, -334), BOX285=(-334, -131), BOX284=(-131, -7), BOX05=(-7, 116), MESH02=(116, 220.5), MESH48=(220.5, 318), MESH35=(318, 513), MESH46=(513, 676), MESH34=(676, 839))}
def sag(x):
    """How high the cables hang at x"""
    a, e = TOWERS
    if e <= x <= a: return 31.2 + 117.5 * abs((x + 7.4) / 847.) ** 2
    far = abs(x) - abs(a if x > 0 else e); return 148.7 - 147. * far / (1006 - 839.5 if x > 0 else 1020.4 - 854.3)

def make(state):
    n = 37; L = 2 * LONG / n; b = Bridge(lambda c: coat(c), (-L, 0., L, 2 * L), state, size=.8); f = Flyover(); b.without += ROPES; b.keep = [f'bomb0{i}' for i in range(1, 8)]; coat = lambda c: (concrete(TOWER, (14, 16), top=150)(c), c.lay(.5 * step(-62, -80, c.z), TOWER * V(.45, .5, .48)))
    def road(c):
        """Two lanes on each side: one row of dashes, a white line along the kerb, and in the middle two pairs of yellow lines with a strip of oil between them"""
        side = np.abs(c.y); P = b.loop(c); c.lay(c.all, TAR, .92); c.col = c.col * (1 + .20 * (cloud(P, .05, 4, 2) - .5) + .16 * (cloud(P * V(.3, 1, .3), .5, 5, 3) - .5))[:, None]; worn(b, c, [m * q for m in (-1, 1) for q in (6., 9.6, 15., 18.6)], 2.6, .10, .1); rutted(b, c, .7); line = lambda d, wide: np.exp(-(np.maximum(np.abs(side - d) - wide, 0) / .13) ** 2); u, v = b.turn(c.x, b.even(9.1)); dash = step(.05, .09, v) * step(.60, .56, v)
        oil = .6 * cloud(P * V(.2, 1, .2), .30, 16, 3) + .4 * cloud(P * V(.5, 1, .5), .8, 17, 2); c.lay(step(2.3, 1.9, side), mix(np.broadcast_to(rgb(122, 112, 62), c.col.shape), np.broadcast_to(rgb(70, 66, 62), c.col.shape), step(.42, .58, oil))); c.lay(.75 * line(2.2, .15), SOOT); c.lay(.95 * line(2.72, .24), YELLOW * 1.05); c.lay(.5 * line(1.6, .2), YELLOW * .8); c.lay(.45 * dash * line(12.3, .75), SOOT); c.lay(.95 * dash * line(12.3, .36), WHITE); c.lay(.85 * line(21.2, .22), WHITE); c.lay(.5 * step(25.2, 26.4, side), SOOT)
        d = np.minimum(np.abs(c.x % L), L - np.abs(c.x % L)); c.col = c.col * (1 - .22 * np.exp(-(d / .3) ** 2))[:, None]
    def kerb(c):
        """Old concrete, pale and mottled above, olive and streaked on its sides, with a row of dark slots that the water runs out of"""
        up = np.abs(c.N[:, 2]) > .6; P = b.loop(c); c.lay(c.all, CREAM * .86, .85); c.col = np.where(up[:, None], c.col, c.col * V(.95, .92, .80)) * (1 + .5 * (cloud(P, .16, 25, 3) - .5) + .4 * (cloud(P, .9, 26, 2) - .5))[:, None]; u, v = b.turn(c.x, b.even(7.3)); hole = step(1.35, 1.1, np.abs(v - .5) * 7.3) * np.where(up, band(27.7, 29.0, np.abs(c.y), .12) * (c.z > 3), band(2.4, 3.6, c.z, .12)); c.lay(.88 * hole, DARK); g = np.minimum(v, 1 - v) * 7.3; c.col = c.col * (1 - .22 * np.exp(-(g / .18) ** 2))[:, None]; c.lay(.35 * ~up * step(.5, .72, cloud(b.around(c.x, c.z * .05), .5, 27, 2)), DARK)
    def girder(c): c.lay(c.all, TOWER * V(1.15, 1.1, .90), .8); c.col = c.col * (1 - .42 * step(-4.2, -4.6, c.z) - .3 * np.exp(-((c.z + 4.3) / .25) ** 2) - .4 * step(-1.9, -1.2, c.z))[:, None]; u, v = b.turn(c.x, b.even(10.08)); g = np.minimum(v, 1 - v) * 10.08; c.col = c.col * (1 + .35 * np.exp(-(g / .6) ** 2))[:, None] * (1 + .2 * (cloud(b.loop(c), .2, 9, 2) - .5))[:, None]; c.lay(.35 * step(.5, .8, cloud(b.around(c.x, c.z * .05), .4, 7, 2)), RUST * .7)
    def below(c): c.lay(c.all, TOWER * V(1.5, 1.4, 1.16), .9); u, v = b.turn(c.x, b.even(10.08)); g = np.minimum(v, 1 - v) * 10.08; rib = np.abs(c.y % 15.1 - 7.5); c.col = c.col * (1.1 - .28 * step(1.5, .9, g) + .2 * np.exp(-((g - 1.7) / .4) ** 2) - .22 * step(1.1, .6, rib))[:, None] * (1 + .5 * (cloud(b.loop(c), .12, 19, 3) - .5))[:, None]; c.lay(.4 * step(.55, .7, cloud(b.loop(c), .2, 20, 3)), RUST * .6)
    def torn(c): joint, who = splinters(c, 2.6, 5); n = cloud(c.P, .35, 51, 3); c.lay(c.all, TOWER * .8, .95); c.col = c.col * (.45 + .9 * n + .25 * (who > .6))[:, None] * (1 - .45 * joint)[:, None]; c.lay(.7 * step(.54, .64, cloud(c.P, .16, 55, 3)), SOOT)
    def rope(c): c.lay(c.all, rgb(66, 51, 38), .8); c.lay(.8 * step(.22, .10, np.abs(c.a + .12)), rgb(150, 136, 116))
    # ---- the way, bay by bay
    def bays(x0, x1, z=0., skip=0):
        """So many bays as fit between these two, each a little longer or shorter. skip: without so many at both ends"""
        k = max(1, round((x1 - x0) / L)); return [put((x0 + (x1 - x0) * i / k, 0, z), np.diag([(x1 - x0) / k / L, 1, 1])) for i in range(skip, k - skip)]
    EDGE_ = [(WAY - .4, .1), (WAY - .2, 4.2), (HALF - .9, 4.3), (HALF - .5, 2.1), (HALF, 1.9), (HALF, -.9), (HALF - .8, -1.1), (HALF - 2.4, -7.6)]; FACE = [(-1, 0), (0, 1), (1, .3), (0, 1), (1, 0), (.1, -1), (1, -.2)]                                 # the kerb from the way outwards and down, and where each of its strips looks: (out, up)
    def deck(at, fine=1., hurt=0, film=False):
        """Bays of the way with their kerbs and girders. hurt: 1 cracked all over, 2 also burnt where it begins. film: seen from below too"""
        def own(paint):
            def f(c):
                c.x = c.a; paint(c)                                      # each bay has the picture of the same place, wherever it stands
                if hurt: paint is road and net(b, c, 38., .70); P = b.loop(c); q = 1.15 - 6. * (c.a / L if hurt == 2 else 1.) + 1.5 * (cloud(P, .09, 71, 3) - .5) + .5 * (cloud(P, .7, 75, 3) - .5); c.lay(.8 * step(.45, .60, q), SOOT * (.6 + .9 * cloud(P, 1.1, 76, 2))[:, None]); c.col = c.col * (1 - .28 * step(-.2, .8, q))[:, None]
            return f
        b.add([panel(put((0, 0, .1)), [(0, -WAY), (L, -WAY), (L, WAY), (0, WAY)])], own(road), at, fine=1.25 * fine)
        for m in (-1, 1):
            P = [[(x, m * y, z) for x in (0, L)] for y, z in EDGE_]; strips = lambda which: grid(np.array([P[i + k] for i in which for k in (0, 1)], float), np.array([[unit(V(0, m * FACE[i][0], FACE[i][1]))] * 2 for i in which for k in (0, 1)]), (range(1, 2 * len(which) - 1, 2), ()))
            b.add([strips((0, 1, 2, 3, 4))], own(kerb), at, fine=fine); b.add([seen(strips((5, 6))) if film else strips((6,))], own(girder), at, fine=.6 * fine)
        if film: P = np.array([[(x, y, -7.6) for y in (-HALF + 2.4, HALF - 2.4)] for x in (0, L)]); b.add([seen(grid(P, np.broadcast_to(V(0, 0, -1.), P.shape)))], own(below), at, fine=.35 * fine)
    def breaks(x0, x1, z, seed):
        """Both ends of a piece of the way, where it broke: teeth of concrete, and the steel that held it. It is built at the end that lies towards -X, and turned round for the other"""
        g = np.random.default_rng(seed); at = [put((x0, 0, z)), put((x1, 0, z), about('z', 180))]; ys = np.linspace(-HALF + .8, HALF - .8, 7); ys[1:-1] += g.uniform(-2.8, 2.8, 5); out = g.uniform(.2, GAP - .4, 7); rows = [[(.4, y, .1) for y in ys]] + [[(-o * k + g.uniform(-.7, .7), y, h) for y, o in zip(ys, out)] for k, h in ((1., -.1), (.55, -2.6), (.8, -5.4))] + [[(.4, y, -7.6) for y in ys]]
        b.add([seen(crag(rows, lambda P: np.c_[0 * P[:, 0] - 1, 0 * P[:, 0], .5 * (P[:, 2] - z + 3.8)]))], torn, at, fine=.45)
        for i in range(5): y, h = g.uniform(-28, 28), g.uniform(-6.5, -.8); M, l = laid([(1, y, h), (-g.uniform(6, 13), y + g.uniform(-3, 3), h + g.uniform(-5, 2))]); b.add(lath(l, sides(.5, .5, 'bltr')), rgb(74, 52, 42), [q @ M for q in at], fine=.3)
    b.on('body')
    if state == 'whole': deck(bays(-LONG, LONG))
    else:
        deck(bays(-LONG, TOWERS[1] + 37.3) + bays(TOWERS[0] - 24.5, LONG), .7); b.on(INNER); deck(bays(TOWERS[1] + 37.3, TOWERS[0] - 24.5), 1., 0, True)
        for i, (name, (x0, x1)) in enumerate(PIECES.items()):
            x0, x1 = x0 + GAP, x1 - GAP; b.on(name); k = len(bays(x0, x1)); k > 2 and deck(bays(x0, x1, LOW, 1), .5, 1, True); ends_ = bays(x0, x1, LOW); deck([ends_[0], ends_[-1] @ put((L, 0, 0), about('z', 180))], .6, 2, True); breaks(x0, x1, LOW, i + 3)
        b.on('body')
    # towers: two legs that draw nearer to each other above, tied by beams
    for t in TOWERS:
        for m in (-1, 1): b.add(solid([[(t + u * w, m * (y + v * d), z) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for z, w, y, d in ((-96, 9.4, 32.5, 3.4), (-60, 8., 31.6, 3.2), (147, 5.2, 26.6, 2.8))], .5), coat, fine=.6); b.box((t - 6.6, t + 6.6), tuple(sorted((m * 22.8, m * 30.6))), (146.5, 152.4), coat, w=0, top=.6, fine=.8); b.cast.append(solid([[(t + u * w, m * (y + v * d), z) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for z, w, y, d in ((-96, 8., 32.5, 2.8), (150, 4.6, 26.6, 2.4))], 0))
        [b.box((t - w, t + w), (-y, y), (z, z + h), coat, w=0, fine=.5) for z, h, w, y in ((-16, 7.5, 7., 31), (62, 9, 4.6, 29), (102, 8, 4.4, 28), (136, 9, 4.4, 27))]
    for x in PIERS:
        for m in (-1, 1): b.add(solid([[(x + u * 5.6, m * y_ , z) for u, y_ in ((-1, y - 3.6), (1, y - 3.6), (1, y + 3.6), (-1, y + 3.6))] for z, y in ((-80, 31.5), (-8, 29.5))], 0), coat, fine=.5); b.casts([(x - 5, m * 27), (x + 5, m * 27), (x + 5, m * 33), (x - 5, m * 33)][::m], (-80, -6))
        b.box((x - 4., x + 4.), (-29, 29), (-14, -7.6), coat, w=0, fine=.4)
    # cables, the ropes that hang from them
    xs = [*np.linspace(TOWERS[1], TOWERS[0], 41)]; cable = lambda c: (c.lay(c.all, WIRE_, .7), c.lay(.45 * step(.5, .8, ridges(c.x + c.a, 5.)), rgb(150, 136, 116)))
    for m in (-1, 1):
        y = m * 26.3
        if state == 'whole': hold = [('body', xs)]
        else: hold = [(name, [x0, *[x for x in xs if x0 + 12 < x < x1 - 12], x1]) for name, (x0, x1) in LINKS[m].items()]
        for name, path in [*hold, ('body', [TOWERS[0], 1006]), ('body', [-1020.4, TOWERS[1]])]: b.on(name); b.tube([(x, y, sag(x)) for x in path], .85, cable, 4, fine=.35); b.cast += [solid([np.array([(p, h, sag(p) - .8), (q, h, sag(q) - .8), (q, h, sag(q) + .8), (p, h, sag(p) + .8)]) for h in (y - .8, y + .8)], 0) for p, q in zip(path[::4], [*path[::4][1:], path[-1]]) if p != q]
        b.on('body'); [b.tube([(x, y, sag(x)), (e, m * 26, -54)], 1.1, cable, 4, fine=.3) for x, e in ((1006, 1061), (-1020.4, -1072.8))]
        # its two faces lie apart by a hair: back to back in one plane the drawing takes them for a body without thickness, and folds it up to a thread as soon as the middle of the bridge is far away
        band_ = lambda: [grid(np.array([[(-s * BROAD / 2, -.25 * s, z), (s * BROAD / 2, -.25 * s, z)] for z in (0, 1)]), np.broadcast_to(V(0, -s, 0.), (2, 2, 3))) for s in (-1, 1)]; hangs = [x for x in np.arange(-1008.5, 996, EACH) if sag(x) > 7]
        for part, those in (('body', hangs),) if state == 'whole' else ((ROPES[0].upper(), [x for x in hangs if TOWERS[1] <= x < TOWERS[0]]), ('body', [x for x in hangs if not TOWERS[1] <= x < TOWERS[0]])): b.on(part); b.add(band_(), rope, [put((x, y, 3.8), np.diag([1, 1, sag(x) - 3.8])) for x in those], fine=2.5)
        b.on('body')
    b.casts([(-LONG, -HALF + .6), (LONG, -HALF + .6), (LONG, HALF - .6), (-LONG, HALF - .6)], (-6.5, -.6))
    if state != 'whole': b.cast = []                                     # a body for the shadow stands still, and here all moves: so the faces throw it themselves
    return b
def after(path, b): pass
