# What lies on the ground of China's building sites (built_cn.py), and snow on all that stands there: the bare floor of slabs, the pits and the shaft out of which a house comes, the bed of earth for the bunker, the heap of stones.
#
# The pits are painted, since the map's own ground lies a hand below the floor and no hole can go deeper. So each point of the picture is followed as the eye goes that looks into the hole from where one plays (`first`): past the near edge, where one sees nothing but the bottom, to the
# far wall or down to the bottom. And the light falls in as it does on the sunny afternoon of most maps. Both are true as the game places a building when one does not turn it: `WAY` and `SUN` are for a house placed at -135 degrees, for one at -45 the field is laid a quarter turn
# further (`Site.turn`). Turned otherwise a pit is still dark and broken, only its lit wall lies elsewhere.
from buildings.china_parts import *

WINTER = [False]                                                         # whether what is being made and painted now lies in snow
GROUND, CEMENT, DEEP = rgb(124, 92, 60), rgb(196, 188, 166), rgb(60, 44, 31)
WAY, SUN = V(-.7073, -.7069), V(-.34, .94)                            # seen from above: where one looks, and where the sun stands, which is half as high as it is far


# ---------------------------------------------------------------- snow. It is painted, since the drawing's own does not stay on what is thin
SNOW, FROST = rgb(238, 242, 250), rgb(206, 208, 206)
def snowy(c, on, much=1.): c.col = mix(c.col, SNOW * (.9 + .12 * cloud(c.P, .5, 31, 2))[:, None], np.clip(on * much, 0, 1)); c.rough = np.where(on > .5, .95, c.rough)
def rimed(c, side=.3, seed=7, frost=.5):
    """A bar in winter: what looks up is white, in patches some way down its sides too; the rest is bleached by frost."""
    if WINTER[0]: c.col = mix(c.col, FROST * (.7 + .3 * cloud(c.P, .3, seed, 2))[:, None], frost); snowy(c, step(side - .1, side + .1, c.LN[:, 2] + .9 * (cloud(c.P, .42, seed, 2) - .5)))
def covered(paint, sheets):
    """What stands on the ground, in winter: one closed cover on all that is level, thinner towards its edges, where the colour below comes through, and here and there a soft lip that hangs a little over them."""
    P = np.concatenate([sh.at for sh in sheets]); lo, hi = P.min(0), P.max(0)
    def over(c):
        paint(c); up = c.LN[:, 2]; n = cloud(c.P, .28, 41, 3) - .5; e = np.minimum(np.minimum(c.a - lo[0], hi[0] - c.a), np.minimum(c.b - lo[1], hi[1] - c.b)); thin = min(1., .22 * min(hi[0] - lo[0], hi[1] - lo[1])); least = .25 if thin > .5 else .6; down = hi[2] - c.c
        snowy(c, np.maximum(step(.5, .75, up) * np.clip(least + .8 * step(-.1, 1.1 * thin + .1, e + 1.5 * thin * n), 0, .97), step(.5, .3, np.abs(up)) * .85 * step(.35, -.1, down - 1.5 * step(.5, .74, cloud(c.P * V(1, 1, 0), .16, 44, 2)))))
    return over


# ---------------------------------------------------------------- the floor
CAST = {3: ((0, 12.6, 0, 7.4), (0, 12.6, 7.4, 20), (12.6, 20, 0, 13.2), (12.6, 20, 13.2, 20)), 6: ((0, 20, 0, 12.2), (0, 8.2, 12.2, 20), (8.2, 20, 12.2, 20)), 9: ((0, 6.8, 0, 20), (6.8, 20, 0, 8.8), (6.8, 14.4, 8.8, 20), (14.4, 20, 8.8, 20))}          # how each of the three fields is parted: no two slabs alike
def poured(seed):
    """Concrete as it came out of the form: slabs of unlike size with open joints, the grain of the boards, damp patches, nothing painted on it yet."""
    def paint(c):
        x, y = c.a % 20, c.b % 20; who, off = np.zeros(len(x)), np.full(len(x), 9.); q = CAST[seed]
        for i, (x0, x1, y0, y1) in enumerate(q): on = (x >= x0) & (x <= x1) & (y >= y0) & (y <= y1); who[on] = ((i * 2 + seed) % 5) / 4; off[on] = np.minimum(np.minimum(x - x0, x1 - x), np.minimum(y - y0, y1 - y))[on]
        c.lay(c.all, mix(CEMENT, rgb(190, 176, 142), .5 * (who > .6)) * .78, .9); grain = cloud(np.c_[np.where(who > .4, x, y) * .06, np.where(who > .4, y, x) * .9, 0 * x + seed], 1., seed + 5, 2); c.col = c.col * (.84 + .2 * who + .2 * (grain - .5))[:, None]; blotch(c, 1.08, .8, .09, seed, .9); crumbled = off - .5 * step(.58, .8, cloud(c.P, .5, seed + 3, 2))
        c.col = c.col * (1 - .5 * np.exp(-(np.maximum(crumbled, 0) / .26) ** 2))[:, None]; c.lay(.5 * step(.6, .78, cloud(c.P, .2, seed + 2, 3)), rgb(126, 112, 90)); c.lies -= .55
    return paint


# ---------------------------------------------------------------- what one sees in a hole
def cross(a, b): return a[..., 0] * b[..., 1] - a[..., 1] * b[..., 0]
def first(P, o, way):
    """From each point along `way`: how far it is to the outline, which of its sides is met, how far along that side; and whether the point lies inside"""
    A = np.asarray(o, float); D = np.roll(A, -1, 0) - A; at = A[None] - P[:, None]; k = cross(np.broadcast_to(way, D.shape), D); k = np.where(np.abs(k) < 1e-9, 1e-9, k); t, s = cross(at, D[None]) / k, cross(at, way) / k; on = (t > 0) & (s >= 0) & (s <= 1); far = np.where(on, t, 1e9); i = far.argmin(1); r = np.arange(len(P)); return far[r, i], i, s[r, i] * np.linalg.norm(D, axis=1)[i], on.sum(1) % 2 == 1
def beside(P, o):
    """How far each point is from the outline"""
    A = np.asarray(o, float); D = np.roll(A, -1, 0) - A; t = np.clip(((P[:, None] - A) * D).sum(-1) / (D ** 2).sum(-1), 0, 1); return np.linalg.norm(P[:, None] - A - t[..., None] * D, axis=-1).min(1)
def sunlit(o): D = np.roll(np.asarray(o, float), -1, 0) - o; return np.clip(unit(np.c_[-D[:, 1], D[:, 0]]) @ SUN, 0, 1)          # of each side of a hole that goes round against the clock: how much light falls on its wall
def flatfield(w, h): return [panel(put((w / 2, h / 2, 0)), area_(-w / 2, w / 2, -h / 2, h / 2))]

# The pits: size of the field, the hole (whole and half slabs are gone, so its edge is straight and steps back and forth), earth that was thrown out (its middle, its size), slabs that have slid down (corners, on the bottom), cracks in the floor. Against the clock
PITS = {'broad': ((30, 30), [(6.2, 8.4), (11.6, 8.1), (11.8, 5.6), (20.4, 5.2), (20.6, 8.3), (24.6, 8.6), (24.3, 15.8), (22, 16), (22.3, 23.2), (15.2, 23.6), (15, 21.4), (9.2, 21.7), (8.9, 17.4), (5.9, 17.6)], ((25.2, 20.4), (4.6, 7.)), [[(12, 9), (16.5, 8), (17.6, 12), (13.4, 13.4)], [(18.4, 14.2), (21, 15), (20, 17.6)]], [((6.2, 8.4), (2.2, 5.8)), ((20.6, 8.3), (22.4, 3.4)), ((9.2, 21.7), (6.4, 26.8))]),
        'long': ((44, 24), [(5.4, 6.2), (15.8, 5.9), (16, 4), (29.2, 4.2), (29.4, 6.8), (38.4, 6.6), (38.1, 13.4), (35.4, 13.6), (35.6, 18.6), (23.2, 18.9), (23, 17), (12.4, 17.2), (12.1, 19.4), (7.4, 19.2), (7.6, 12), (5.2, 11.8)], ((29.6, 20.2), (9.4, 3.5)), [[(17, 5.4), (23, 5), (23.6, 8.8), (18.4, 9.6)], [(30, 11), (34, 10.4), (33.4, 13.6)]], [((38.4, 6.6), (41.6, 3.2)), ((7.4, 19.2), (4.2, 22)), ((5.2, 11.8), (1.4, 11))]),
        'tall': ((24, 44), [(4.6, 9.4), (4.8, 5.2), (11.2, 5), (11.4, 6.6), (18.8, 6.4), (18.6, 17.2), (20.4, 17.4), (20.2, 29.8), (17.4, 30), (17.6, 38.4), (8.6, 38.8), (8.4, 35.2), (5.6, 35), (5.8, 22.6), (3.8, 22.4), (4, 9.6)], ((19.6, 35.6), (3.6, 6.4)), [[(8, 8), (13, 7.4), (13.4, 12), (9.4, 12.8)], [(12, 25), (16, 24), (16.4, 27.6), (13, 28.4)]], [((18.8, 6.4), (21.6, 2.6)), ((5.6, 35), (2.4, 38.6))])}
def dug(name, deep=5.4):
    """A field of the floor in which slabs are gone and the earth below them is dug out. Nothing runs round it: on the far side one sees the thickness of the slabs and the earth under them, bright only where the sun gets at it, on the near side the floor simply ends; soot lies unevenly round it, and earth on one side."""
    (w, h), o, (heap, wide), slid, cracks = PITS[name]; seed = len(o) + w
    def paint(c):
        poured((3, 6, 9)[w % 3])(c); P = np.c_[c.a, c.b]; P = P + .32 * np.c_[cloud(c.P, .7, seed, 2) - .5, cloud(c.P, .7, seed + 1, 2) - .5]; t, side, along_, inside = first(P, o, WAY); d, lit = beside(P, o), sunlit(o)[side]; n, fine = cloud(c.P, .16, seed + 2, 3) - .5, cloud(c.P, .8, seed + 3, 2) - .5
        for a, e in cracks: a, e = V(*a), V(*e); k = np.clip((P - a) @ (e - a) / ((e - a) @ (e - a)), 0, 1); c.lay(.75 * step(.3 * 1.1, .1, np.linalg.norm(P - a - k[:, None] * (e - a), axis=1) + 1.1 * np.abs(fine) * (1 - .5 * k) + .22 * k), rgb(58, 48, 38))
        c.lay(np.clip(.95 * np.exp(-np.maximum(d - .2, 0) / np.clip(3.4 + 11 * n, .6, 9)) * (.62 + .9 * (fine + .4)), 0, .92), rgb(33, 26, 19))                                    # soot and trodden earth, here far, there hardly any
        high = lambda q: np.clip(1.15 - (((q[:, :2] - at2 - heap) / wide) ** 2).sum(1), 0, 2) ** .7 + .75 * (cloud(q * V(1, 1, 0), .42, seed + 5, 3) - .5); at2 = (c.P - np.c_[c.a, c.b, c.c]).mean(0)[:2]; up = high(c.P); falls = up - high(c.P + np.r_[SUN, 0] * .55)
        spoil = step(.16, .34, up) * step(.0, .22, 1.3 - (((P - heap) / wide) ** 2).sum(1)); c.lay(.45 * step(-.2, .5, up) * step(1.9, 1.2, (((P - heap) / wide) ** 2).sum(1)), GROUND * .6); c.col = mix(c.col, GROUND * np.clip(.84 + 2.1 * falls + .35 * fine, .34, 1.35)[:, None], spoil)
        # inside: the wall where the eye meets it before the bottom
        z = t; wall = z < deep; slab = (1. + .7 * fine) * (cloud(np.c_[along_ * .35, side * 7., along_ * 0], 1., seed + 6, 2) > .34)
        earth = mix(GROUND, DEEP, step(0, deep, z + 2.4 * fine)) * (.3 + 1. * lit * step(deep * 1.15, .1, z) + .25 * step(3, 0, z))[:, None] * (1 + .55 * (cloud(np.c_[along_ * .5, z * 1.4, side * 9.], .8, seed + 7, 2) - .5))[:, None]
        edge_ = CEMENT * (.34 + .62 * lit)[:, None] * (1 - .45 * step(.24, .05, np.abs((along_ + 3 * side) % 4.3 - 2.1)))[:, None]; walls = mix(earth, edge_, step(.1, -.1, z - slab))
        q = P + WAY * deep; sun, *_ = first(q, o, SUN); floor_ = DEEP * (.62 + .5 * step(.5, 1.5, sun * .5 / deep) + .5 * (cloud(np.c_[q, q[:, :1] * 0], .5, seed + 8, 3) - .5))[:, None]
        for i, s in enumerate(slid): _, _, _, on = first(q, s, WAY); m = beside(q, s); floor_ = mix(floor_, CEMENT * (.42 - .1 * i) * (1 - .4 * step(.35, .05, m))[:, None], .9 * on); floor_ = floor_ * (1 - .5 * (~on) * np.exp(-m / .8))[:, None]
        c.col = np.where(inside[:, None], np.where(wall[:, None], walls, floor_ * (1 - .35 * step(1.6, 0, z - deep))[:, None]), c.col); c.lies -= np.maximum(1. * inside, .9 * spoil if not WINTER[0] else 0); c.rough = np.where(inside | (spoil > .5), .97, c.rough)
    return lambda b: b.add(flatfield(w, h), paint, fine=.55)
def shaft(b, deep=9.):
    """A shaft in a frame of concrete: one looks down a wall of boards into the dark; steel girders lie over it (`beams` of the site)."""
    o = [(3.4, 3.4), (36.6, 3.4), (36.6, 20.6), (3.4, 20.6)]
    def paint(c):
        poured(6)(c); P = np.c_[c.a, c.b]; t, side, along_, inside = first(P, o, WAY); d, n = np.where(inside, 0, beside(P, o)), cloud(c.P, .25, 5, 3) - .5; c.lay(.7 * np.clip(1.3 - np.maximum(d - 1.6, 0) / (2.6 + 6 * n), 0, 1) ** 1.6 * (d > 1.5), rgb(40, 32, 23)); c.lay(band(0, 1.6, d, .06) * ~inside, CEMENT * .7); blotch(c, 1.1, .72, .3, 12, .8); c.lay(.6 * band(1.3, 1.6, d, .1), DARK)
        boards_ = rgb(112, 92, 66) * ((.42 + .4 * sunlit(o)[side]) * (.74 + .5 * chance(np.floor(along_ / 1.5), side, seed=4)) * (1 - .6 * step(.2, .05, np.abs(along_ % 1.5 - .75) * -1 + .75)) * (1 - .5 * band(4.2, 5., t, .1)))[:, None]; pit_ = mix(boards_, rgb(26, 20, 15), step(.5, deep, t)); pit_ = mix(pit_, CEMENT * (.3 + .5 * sunlit(o)[side])[:, None], step(.9, .7, t)); c.col = np.where(inside[:, None], pit_, c.col); c.lies -= step(3, 0, d)
    b.add(flatfield(40, 24), paint, fine=.6)


# ---------------------------------------------------------------- earth and stones
def trodden(c, seed=3, wet=.5):
    """Dug earth: lumps with a lit and a shaded side, darker where it is damp, and prints of boots"""
    high = lambda q: cloud(q, .34, seed, 3); relief = high(c.P) - high(c.P + V(-.34, .94, .3) * .6); c.lay(c.all, GROUND, .97); c.col = c.col * np.clip(1 + 2.4 * relief, .5, 1.5)[:, None]; c.lay(wet * step(.5, .68, cloud(c.P, .09, seed + 1, 3)), GROUND * .55); c.lay(.5 * step(.7, .78, cloud(c.P, .75, seed + 2, 2)), rgb(168, 146, 112))
BED = [(-24.2, 0), (-7.2, -22.6), (19.4, -14.6), (19.4, 14.6), (-7.2, 22.6)]          # the foot of the earth for the bunker: as the game's, two units wider
def bed(b):
    """The raised bed of earth out of which the bunker comes: five slanting banks, a trodden rim, and a hollow dug into its middle, two units deep, as deep as it can be above the map's own ground."""
    foot = np.array(BED, float); g = np.random.default_rng(5); ring = lambda w: inset(np.c_[foot, 0 * foot[:, :1]], V(0, 0, 1), w, False)[:, :2]; rows = [(ring(w), z) for w, z in ((-.5, -1.2), (0, 0), (2.9, 2.9), (3.9, 3.2), (6.4, 3.0), (8.8, 1.35))]; m = 7
    shape = np.array([[[*(a[i] + (a[(i + 1) % 5] - a[i]) * t), z] for z_i, (a, z) in enumerate(rows)] for i in range(5) for t in np.linspace(0, 1, m)[:-1]]).transpose(1, 0, 2); k = shape.shape[1]
    for r, much in ((1, .9), (2, .7), (3, .6), (4, 1.), (5, 1.1)): shape[r, :, :2] += g.uniform(-much, much, (k, 2)) * .6; shape[r, :, 2] += g.uniform(-.35, .35, k) * (r in (2, 3, 4))
    shape = np.concatenate([shape, shape[:, :1]], 1); N = men.normals(shape, False); N = N * np.where(N[..., 2:] < 0, -1, 1); N[:, 0] = N[:, -1] = unit(N[:, 0] + N[:, -1])
    def banks(c):
        trodden(c); c.lay(.45 * c.all, rgb(172, 138, 92)); steep_ = step(.93, .8, c.LN[:, 2]); c.col = c.col * (1.3 - .2 * steep_)[:, None]; hollow = step(2.9, 1.5, c.z) * (beside(np.c_[c.a, c.b], BED) > 5); c.lay(.62 * hollow, DEEP * .9); c.lay(.4 * step(1., -.4, c.z) * ~(hollow > .5), rgb(92, 70, 46)); c.lies -= .9
        if WINTER[0]: white(c, .44)
    def bottom(c):
        trodden(c, 8, .8); c.lay(.6 * c.all, DEEP); c.lay(.5 * step(4, 0, beside(np.c_[c.a, c.b], shape[5, :-1, :2])), DEEP * .6); c.lies -= .9
        if WINTER[0]: white(c, .6)
    def white(c, least): n = cloud(c.P, .15, 51, 3); ground = step(.45, .95, c.LN[:, 2]); snowy(c, step(least, least + .1, n + .2 * ground - .1), .92); c.col = c.col * (1 - .16 * step(.9, .6, c.LN[:, 2]))[:, None]
    for i in range(5): j = slice(i * (m - 1), (i + 1) * (m - 1) + 1); b.add([grid(shape[:, j], N[:, j])], banks, fine=.5)
    b.add([panel(put((0, 0, 1.35)), shape[5, :-1, :2])], bottom, fine=.5)
def stones(b):
    """Single stones thrown down, a low ragged heap on dark earth, some of them loose around it. Three stones, each in many places. In winter snow lies over several of them together and fills the gaps: a soft mound out of which a few dark flanks look."""
    g = np.random.default_rng(4); cold = WINTER[0]; b.heap((0, 0, 0), (9.4, 7.9) if cold else (8.4, 6.6), 3.5 if cold else 1.9, lambda c: (c.lay(c.all, rgb(96, 78, 60), .95), blotch(c, 1.2, .7, .5, 3), cold and snowy(c, step(.26, .4, cloud(c.P, .3, 61, 3) + .15 * step(.2, 1.4, c.z)), .95)), seed=3, n=13 if cold else 11, fine=.5 if cold else .35); places = [[], [], []]
    spots = [(0, 0, 2.2, 3.1), (-3.6, 1.2, 1.5, 2.9), (3.4, -.9, 1.4, 2.8), (.6, 3.2, 1.2, 2.6), (-.9, -3.1, 1.2, 2.7), (-6.3, -1.3, .6, 2.5), (6.3, 1.5, .6, 2.4), (-4.2, 4.3, .5, 2.3), (4.3, 4.2, .4, 2.3), (3.6, -4.6, .4, 2.5), (-4.4, -4.5, .4, 2.2), (1.3, .6, 3.5, 1.8), (-8.6, 2.1, .2, 1.9), (8.6, -2.2, .2, 2.), (.2, 6.4, .2, 1.9), (.3, -6.5, .2, 1.8), (7.4, 5.6, .1, 1.5), (-7.6, -5.2, .1, 1.5), (11.2, 1.3, .1, 1.3), (-10.9, -1.4, .1, 1.2), (5.2, -8.1, .1, 1.3), (-3.2, 8.4, .1, 1.2), (11.9, -5.2, 0, .9), (-9.9, 6.2, 0, 1.)]
    if cold: spots = [(x * 1.06, y * 1.06, z * .8 + .1, r * 1.04) for i, (x, y, z, r) in enumerate(spots) if i in (0, 2, 5, 6, 7, 8, 9, 10, 12, 15, 17, 18, 20)]
    for i, (x, y, z, r) in enumerate(spots): M = put((x + g.uniform(-.5, .5), y + g.uniform(-.5, .5), z + .28 * r), turned(('x', g.uniform(-22, 22)), ('y', g.uniform(-22, 22)), ('z', g.uniform(0, 360)))); M[:3, :3] = M[:3, :3] @ np.diag([r, r * g.uniform(.72, 1), r * g.uniform(.6, .9)]); places[i % 3].append(M)
    for k, at in enumerate(places):
        n = 6; t = (np.arange(n) + g.uniform(-.3, .3, n)) * 2 * np.pi / n; low = np.c_[np.cos(t), np.sin(t), np.full(n, -.55)]; up = np.c_[np.cos(t + .2) * g.uniform(.5, .82, n), np.sin(t + .2) * g.uniform(.5, .82, n), g.uniform(.5, .85, n)]; sheets = []
        for i in range(n): a, e, f, h = low[i], low[(i + 1) % n], up[(i + 1) % n], up[i]; net = np.array([[a, e], [h, f]]); out = unit(unit(np.cross(e - a, h - a)) + V(0, 0, 2.2) * cold); sheets.append(grid(net, np.broadcast_to(out, net.shape)))
        cap = panel(np.eye(4), up[:, :2]); cap.at, cap.normal = np.c_[cap.at[:, :2], up[:, 2]], np.broadcast_to(unit(V(.1, .05, 1)), cap.at.shape); sheets.append(cap); tone = (rgb(168, 150, 132), rgb(142, 126, 112), rgb(184, 164, 140))[k]
        def skin(c, tone=tone, k=k):
            c.lay(c.all, tone, .95); blotch(c, 1.16, .74, .9, 5 + k, .9); c.col = c.col * (.8 + .3 * cloud(c.P, 2.4, 9, 2))[:, None]
            if WINTER[0]: c.col = mix(c.col, FROST * .8, .5); c.col = c.col * (.45 + .55 * step(-.5, .3, c.c))[:, None]; snowy(c, step(-.1, .25, c.c + 1.1 * (cloud(c.P, .9, 12, 2) - .5)), .97)
        b.add(sheets, skin, at, fine=2.)
