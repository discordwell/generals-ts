# The hole that stays where a building of the GLA has fallen: a round shaft of clay bricks in a heap of earth, closed by a lid of two leaves, round it a thick ring in the army's colour. A worker comes out of it and builds the house again, so the other side looks for it: ring and sign are kept free of sand, snow and most of the soot.
#   states: whole, damaged (one leaf has broken in), ruin (the lid is gone, the shaft is open); lid, lid_damaged: the two leaves as they open, for the one hole of the game that has them as a model of their own
from buildings.gla_defense_parts import *
from vehicles import kit as tank

REPLACES = {'whole': ['ubhole'], 'damaged': ['ubhole_d'], 'ruin': ['ubhole_e'], 'lid': ['ubhole_a1'], 'lid_damaged': ['ubhole_a1d']}
# What is half seen through in the game's models and goes: its heap of earth, the picture on its lid, the scrap on the ground
GONE = ['PLANE01', 'PLANE02', 'PLANE03', 'MESH01', 'MESH02', 'ARC01', 'ARC02', 'ARC03']
MID, IN, OUT = V(4., 0, 9.9), 8.7, 11.25                                     # the middle of the lid; the ring from and to
TILT = put(MID, turned(('y', 5)))                                         # it leans a little towards its front
FLOOR = 1.3                                                                 # how high the black lies in which one looks where the shaft is open: below the ground the map's sand or snow would show
DUG = rgb(148, 109, 76)                                                     # earth out of the deep, darker than what lies on top
PAINTED, MARK, BRICKS = rgb(128, 56, 40), rgb(246, 226, 176), rgb(206, 170, 122)
rim_of = lambda way: 23.4 + 3.1 * (cloud(np.c_[np.cos(np.ravel(way)) * 2, np.sin(np.ravel(way)) * 2, 0 * np.ravel(way)], .9, 5, 3) - .5) * 2 + 1.6 * (men.noise(np.c_[np.cos(np.ravel(way)) * 9, np.sin(np.ravel(way)) * 9, 0 * np.ravel(way)], 1., 8) - .5) * 2


def diggers(u, v):
    """The sign of the holes: a spade and a pick, crossed. 13 units wide, its middle at 0. Out: how far each place is from it, below 0 on it"""
    def bar(p, q, r, r2=None): p, q = V(*p), V(*q); d = q - p; w = np.stack([u, v], -1) - p; t = np.clip((w @ d) / (d @ d), 0, 1); return np.linalg.norm(w - t[:, None] * d, axis=1) - (r + ((r2 or r) - r) * t)
    a, c = (u + v) / math.sqrt(2), (v - u) / math.sqrt(2)                 # along the spade, across it
    blade = np.maximum(np.maximum(np.abs(c) - np.interp(a, (2.2, 2.8, 5.2, 7.6), (1.3, 1.75, 1.6, 0)), 2.1 - a), a - 7.6); spade = np.minimum(np.minimum(bar((-4.3, -4.3), (1.7, 1.7), .42), blade), bar((-5.1, -3.5), (-3.5, -5.1), .42))
    along_, over = (v - u) / math.sqrt(2), (u + v) / math.sqrt(2); head = np.maximum(np.abs(along_ - (4.9 - .085 * over ** 2)) - np.interp(np.abs(over), (0, 5.2), (.85, .12)), np.abs(over) - 5.2); return np.minimum(spade, np.minimum(bar((4.5, -4.5), (-3.2, 3.2), .42), head))
def boards_(c, hurt, rim_=False):
    """The leaves: planks in dark red with the sign daubed over them, iron straps across; rim_: a band of the army's colour along their edge, where the ring does not stand round them"""
    u, v = c.c * 0 + c.a, c.b; i = np.floor(v / 1.72 + .5); c.lay(c.all, PAINTED, .85); c.col = c.col * (.84 + .3 * chances(4, i))[:, None] * (.78 + .44 * cloud(np.c_[u * .22, v * 1.6, 0 * u], 1., 6, 3))[:, None]; c.lay(.62 * step(.54, .66, cloud(np.c_[u * .5, v * 1.1, 0 * u], .55, 9, 3)), rgb(166, 112, 62)); joints(c, (1.72, v - .86, 0), dark=.5, wide=.13)
    d = diggers(-v, u) + .30 * (cloud(np.c_[u, v, 0 * u], .9, 3, 2) - .5); worn_ = .55 + .45 * step(.34, .46, cloud(np.c_[u * .6, v * 1.4, 0 * u], .8, 12, 2)); c.col = c.col * (1 - .62 * step(.75, .25, d))[:, None]; c.lay(step(.12, -.1, d) * worn_, MARK)
    c.lay(step(.5, .4, np.abs(u - 6.9)), IRON * .62); c.lay(step(.24, .12, np.hypot(u - 6.9, (v % 2.4) - 1.2)), IRON * 1.3)
    if rim_: r = np.hypot(u, v); on = r > IN - 1.9; held = c.col.copy(); sign(c); c.col = np.where(on[:, None], c.col, held); c.team = c.team * on; c.col = c.col * (1 - .6 * np.exp(-((r - IN + 1.9) / .14) ** 2))[:, None]
    if hurt: c.lay(.92 * step(.47, .58, cloud(c.P, .24, 9, 3)), ASH)
    c.col = c.col * (1 - .35 * step(IN - 1.3, IN, np.hypot(u, v)))[:, None]; c.lies -= 1.2; c.bare = c.all * .5
def leaf(side, r=IN - .12, gap=.28, cut=()):
    """Half of the lid, in the plane of the lid; side: 1 the one of larger Y. cut: what has broken off its free edge, (x, y) in its place"""
    w = np.linspace(0, np.pi, 11); arc = np.c_[np.cos(w) * r, np.maximum(np.sin(w) * r, gap)]; q = np.r_[arc, np.array(cut, float).reshape(-1, 2)]; return q if side > 0 else (q * (1, -1))[::-1]
def leaves(b, M, sides=(1, -1), cut={}, lift=0., hurt=False, both=False, parts=None):
    for s in sides:
        q = leaf(s, cut=cut.get(s, ())); parts and b.on(parts[s]); P = M @ put((0, 0, lift)); b.add([panel(P, q), rim(P, q, .7)] + ([panel(P @ put((0, 0, -.7)), q, back=True)] if both else []), lambda c: boards_(c, hurt, parts is not None), fine=1.5)
        h = (-7.2, s * 1.9)
        b.tube([move(P, V(h[0], h[1] + d, z)[None])[0] for d, z in ((-1.1, -.1), (-.9, .55), (.9, .55), (1.1, -.1))], .2, IRON * .9, 5)

def ring(b, M, left=None, blacken=0., sag=None, seed=3):
    """The collar of thick timber in the army's colour. left: f(angle in degrees) -> is this piece of the twelve still there; sag: f(x, y) -> how far it has come down"""
    n = 12
    def skin(c):
        sign(c); way = np.degrees(np.arctan2(c.b, c.a)) % 360; r = np.hypot(c.a, c.b); i = np.floor(way / 30); gap = np.abs((way + 15) % 30 - 15) * np.pi / 180 * r; c.col = c.col * (.93 + .14 * chances(seed, i))[:, None] * (.93 + .14 * cloud(c.L, .5, 4, 2))[:, None] * (1 - .6 * np.exp(-(gap / .16) ** 2))[:, None]; top = c.LN[:, 2] > .6
        c.lay(top * step(.3, .2, np.hypot(gap - .8, r - (IN + OUT) / 2)), IRON * .8); c.lay(.8 * step(.66, .72, cloud(np.c_[way * .2, r * 2.2, 0 * r], .8, 5, 3) + .12 * np.exp(-(c.edge / .4) ** 2)), TIMBER * .8)
        if blacken: c.lay(blacken * step(.54, .64, cloud(c.P, .2, 9, 3)), ASH)
        c.bare = c.all * .85; c.lies -= 1
    for i in range(n):
        if left and not left(i * 30 + 15): continue
        w = np.radians(np.linspace(i * 30 + .6, i * 30 + 29.4, 4)); drop = sag(*(np.array([math.cos(w.mean()), math.sin(w.mean())]) * 10)) if sag else 0; net = np.array([[(math.cos(t) * r, math.sin(t) * r, z - drop) for t in w] for r, z in ((OUT, -1.1), (OUT, .45), (OUT - .3, .8), (IN + .3, .8), (IN, .5), (IN, -1.))]); rows = []
        for (r0, r1), no in zip(((0, 1), (1, 2), (2, 3), (3, 4), (4, 5)), ((1, 0), (.7, .7), (0, 1), (-.7, .7), (-1, 0))): rows.append(grid(net[[r0, r1]], np.array([[unit(V(math.cos(t) * no[0], math.sin(t) * no[0], no[1])) for t in w]] * 2), ((), ())))
        for k, s in ((0, -1), (3, 1)): d = V(-math.sin(w[k]) * s, math.cos(w[k]) * s, 0); rows.append(face(net[:, k][::1 if s > 0 else -1], d))
        b.add(rows, skin, M, fine=1.1)
def shaft(b, top=None, low=-3., inside=True, hurt=False):
    """Its wall of clay bricks, and the dark inside. top: f(angle) -> how high it still stands"""
    n = 24; w = np.linspace(0, 2 * np.pi, n + 1); g = np.random.default_rng(3); high = np.array([(top(math.degrees(t)) if top else 9.) for t in w]); high[-1] = high[0]; P = lambda r, z: np.stack([MID[0] + np.cos(w) * r, MID[1] + np.sin(w) * r, np.broadcast_to(z, w.shape)], -1); N = lambda s, z=0.: np.stack([np.cos(w) * s, np.sin(w) * s, np.full(w.shape, z)], -1)
    def skin(c):
        way = np.arctan2(c.y - MID[1], c.x - MID[0]) * 10.5; row = np.floor(c.z / 1.5); i = np.floor(way / 2.9 + .5 * (row % 2)); c.lay(c.all, BRICKS, .95); c.col = c.col * (.78 + .42 * chances(6, i, row))[:, None]; joints(c, (1.5, c.z, 0), (2.9, way + 1.45 * (row % 2), 0), dark=.45, wide=.17)
        edge_ = c.LN[:, 2] > .5; hurt and c.lay((.9 - .6 * edge_) * step(.46, .58, cloud(c.P, .22, 9, 3)), ASH); c.lies -= .6 * edge_; c.col = c.col * (1 + .22 * edge_)[:, None]          # its broken edge stays pale round the black, or nobody finds it
    b.add([grid(np.stack([P(11., low), P(10.6, high)]), np.stack([N(1), N(1)])), grid(np.stack([P(10.6, high), P(8.8, high)]), np.stack([N(0, 1), N(0, 1)]))], skin)
    def down(c): skin(c); k = np.clip((c.z - FLOOR - .6) / (8. - FLOOR), 0, 1) ** 1.9; c.col = c.col * (.50 * k)[:, None]; c.lies -= 3; c.bare = c.all
    if inside: b.add([grid(np.stack([P(8.8, high), P(8.6, FLOOR)]), np.stack([N(-1), N(-1)]))], down, fine=.6); b.floor([(MID[0] + math.cos(t) * 8.9, MID[1] + math.sin(t) * 8.9) for t in w[:-1:2]], FLOOR + .05, lambda c: (c.lay(c.all, rgb(5, 4, 4)), np.subtract(c.lies, 3, out=c.lies), setattr(c, 'bare', c.all)), fine=.2)          # the black at its bottom lies above the ground, or the map would show in it

def fresh(c, much, far):
    """Earth that came up an hour ago: only here and there sand or snow lies on it, so it is a dark field on both. far: how far each point is from its middle, 1 at its rim, where the map begins to cover it"""
    c.lies -= much * (1 - .78 * step(.80, 1.04, far + .5 * (cloud(c.P, .3, 23, 2) - .5))) * (.80 + .40 * step(.36, .56, cloud(c.P, .16, 21, 3)))
def heap(b, spots=(), top=8.3, seed=4):
    """The earth that came out of it: steep at the shaft, then flat, and lost in clods at its rim"""
    rings, n = (10.3, 11.4, 12.9, 15.2, 18.2, 21.4, 24.4, 27.5), 36; w = np.linspace(0, 2 * np.pi, n + 1); rows = []
    for k, r in enumerate(rings):
        t = (r - rings[0]) / (rings[-1] - rings[0]); x, y = MID[0] * (1 - t) + np.cos(w) * r * np.interp(t, (0, .4, 1), (1, 1, 0) ) + np.cos(w) * rim_of(w) * r / rings[-1] * np.interp(t, (0, .4, 1), (0, 0, 1)), np.sin(w) * r * np.interp(t, (0, .4, 1), (1, 1, 0)) + np.sin(w) * rim_of(w) * r / rings[-1] * np.interp(t, (0, .4, 1), (0, 0, 1)); P = np.c_[x, y, 0 * x]
        z = np.interp(r, (10, 11.4, 13.2, 17, 21.5, 25, 27.5), (top, top - 1.1, top - 3.6, 2.7, 1.1, .5, -1.)) + (k not in (0, 7)) * ((cloud(P, .16, seed, 2) - .5) * 5.4 + (cloud(P, .6, seed + 1, 2) - .5) * 3.) * np.interp(r, (10, 14, 20, 27), (.35, 1, 1, .2)); z[-1] = z[0]; rows.append(np.c_[x, y, np.maximum(z, .25) if k < 7 else z])
    net = np.array(rows); no = men.normals(net[:, :-1], True); no = np.concatenate([no, no[:, :1]], 1); no = no * np.sign(no[..., 2:]); paint = soil(DUG, seed, .30, .8, more=lambda c: (fading(c, rim_of), fresh(c, .9, np.hypot(c.x, c.y) / rim_of(np.arctan2(c.y, c.x))), ashes(c, spots, 7, .5) if spots else None)); b.add([grid(net, no)], paint, fine=.8)
    crumbs(b, paint); b.mound = net; lumps(b, rim_of, 46, seed=seed); lumps(b, rim_of, 20, (.5, 1.5), (.94, 1.16), seed + 9)
def crumbs(b, paint, half=31.):
    """What the heap loses at its edge: it comes apart into clods, crumbs and grains, fewer and fewer, until the map is free. Without it the heap ends in a cut line, like a mat"""
    apron(b, paint, half, lambda a: rim_of(a) * 1.11, 17.9, (1.25, .95), 14, 224, 6)
def lumps(b, rim, n=46, size=(.9, 2.4), within=(.56, 1.04), seed=2, base=DUG * 1.06, mid=(0, 0)):
    """What has rolled off a heap and lies round its foot: round clods, the larger ones nearer to it. rim: f(angle) -> radius; within: from where to where, in parts of it"""
    g = np.random.default_rng(seed); places = [[], [], []]
    for i in range(n): a, t = g.uniform(0, 2 * np.pi), g.uniform() ** 1.2; r = (within[0] + (within[1] - within[0]) * t) * float(np.ravel(rim(a))[0]); x, y = mid[0] + r * math.cos(a), mid[1] + r * math.sin(a); s = (size[1] - (size[1] - size[0]) * t) * g.uniform(.6, 1.1); M = put((x, y, max(height(b, x, y), .3) + .05 * s), turned(('x', g.uniform(-16, 16)), ('y', g.uniform(-16, 16)), ('z', g.uniform(0, 360)))); M[:3, :3] *= s * V(1, g.uniform(.65, 1), g.uniform(.7, 1.15)); places[i % 3].append(M)
    for i, q in enumerate(places):
        g = np.random.default_rng(seed + i); a = np.arange(6) * np.pi / 3 + g.uniform(-.2, .2, 6); circle = lambda r, z: np.c_[np.cos(a) * r, np.sin(a) * r, np.full(6, z)] * g.uniform(.8, 1.1, 6)[:, None]; net = np.array([circle(.52, -.3), circle(.46, .16), np.tile((.04, .02, .40), (6, 1))]); b.add(soft(net, True), lambda c, i=i: (c.lay(c.all, base * (.78, .9, 1.04)[i], .95), np.multiply(c.col, (1 + .5 * (cloud(c.L, 3.1, seed + i, 3) - .5) + .12 * step(.1, .35, c.c))[:, None], out=c.col)), q, fine=1.5)
def height(b, x, y): P = b.mound.reshape(-1, 3); d = np.hypot(P[:, 0] - x, P[:, 1] - y); k = np.argsort(d)[:3]; q = 1 / (d[k] + .05); return float((P[k, 2] * q).sum() / q.sum())
def lies(b, x, y, long, wide, turn, tilt=0., paint=None, thick=.5): plain_box(b, (-long / 2, long / 2), (-wide / 2, wide / 2), (-thick, thick), paint, at=[put((x, y, height(b, x, y) + .35), turned(('y', tilt), ('z', turn)))])
def around(b, hurt=False):
    """What the diggers have left: a spade in the earth, planks, bricks, a bucket, a coil of rope"""
    plank = lambda c: (c.lay(c.all, rgb(172, 138, 94), .9), np.multiply(c.col, (.62 + .7 * cloud(np.c_[c.a * .25, c.b * 2, c.c], 1., 5, 2))[:, None], out=c.col), hurt and c.lay(.9 * step(.42, .52, cloud(c.P, .3, 4, 2)), ASH)); brick = lambda c: (c.lay(c.all, BRICKS, .95), np.multiply(c.col, (.8 + .4 * cloud(c.P, .6, 3, 2))[:, None], out=c.col))
    for x, y, l, w, t, s in ((17.5, -11.5, 11, 2., 62, 9), (15.6, -12.9, 10, 1.9, 74, 12), (-8.5, 15.5, 9, 2., 20, -4), (19.5, 8.5, 8, 1.8, -38, 8)): lies(b, x, y, l, w, t, s, plank)
    for x, y, t in ((-13, -9, 20), (-11.4, -11.6, 70), (-14.8, -12, 130), (-3, -17.5, 40), (11, 16.5, 15), (13.4, 15.2, 80), (-15, 8, 50), (20, -1, 100)): lies(b, x, y, 2.9, 1.5, t, 8, brick, .7)
    if hurt: return
    x, y = -6.4, -14.2; z = height(b, x, y); poles_ = [((x, y, z - 1.), (x - 1.6, y - .8, z + 8.2)), ((x - 2.4, y - .2, z + 8.4), (x - .9, y - 1.5, z + 8.1))]; b.rods(poles_, .3, rgb(206, 168, 106), 5); M = along(V(x, y, z - .6), V(x - 1.6, y - .8, z + 8.2)); b.hull([(-.4, -1.1), (2.4, -1.1), (2.4, 1.1), (-.4, 1.1)], (-.12, .12), IRON * 1.1, w=.05, at=M)
    x, y = 12.5, -16.8; z = height(b, x, y); b.round([(-.3, 1.1), (2.3, 1.5), (2.3, 1.25), (1.7, 1.1), (1.7, 0)], put((x, y, z), UP), lambda c: (metal(rgb(120, 116, 106), 3, .5)(c), c.lay(step(1.15, 1.05, np.hypot(c.b, c.c)) * (c.a > 1.6), rgb(150, 104, 62))), 10, w=.06)

def piece(b, at, turn, tilt, which):
    """A piece of the ring that lies on the heap; which: the angle it had in the ring"""
    x, y = at; M = put((x, y, height(b, x, y) + 1.), turned(('x', tilt[0]), ('y', tilt[1]), ('z', turn))) @ put((-10 * math.cos(math.radians(which)), -10 * math.sin(math.radians(which)), 0)); ring(b, M, lambda w: abs(w - which) < 15.5, .3)
def splinter(b, x, y, turn): lies(b, x, y, 6.5, 1.5, turn, 7, lambda c: (c.lay(c.all, PAINTED, .85), np.multiply(c.col, (.6 + .8 * cloud(np.c_[c.a * .3, c.b * 2, c.c], 1., 5, 2))[:, None], out=c.col), c.lay(step(.52, .6, cloud(c.L, .5, 5, 2)) * (np.abs(c.b) < .5), MARK * .9)), .25)

def make(state='whole'):
    b = Building(soil(), state, hidden=GONE); tank.SIZE = 768; lighter_pictures(74); b.hurt = state not in ('whole', 'lid'); b.look |= dict(dusty=.12, deep=.42, bright=1.)
    if state.startswith('lid'): leaves(b, TILT, (-1,) if b.hurt else (1, -1), lift=-.12, both=True, parts={1: 'HOUSECOLOR01', -1: 'HOUSECOLOR02'}); tank.SIZE = 512; b.on('body'); return b
    if state == 'whole':
        heap(b); shaft(b, inside=False); ring(b, TILT); leaves(b, TILT); b.add([panel(TILT @ put((0, 0, -.5)), leaf(1, gap=-.3))], lambda c: (c.lay(c.all, DARK * .3), np.subtract(c.lies, 3, out=c.lies), np.add(c.glow, LIGHT_ * .5, out=c.glow)), fine=.5); around(b)
    elif state == 'damaged':
        heap(b, [(6, 10, 12), (-9, -6, 7), (14, -8, 8)], 8.); shaft(b, lambda w: 8.8 - 3.6 * band(50, 118, w, 12), hurt=True); gone = lambda w: not 40 < w < 140; slipped = lambda x, y: 1.6 * step(1, 9, y); ring(b, TILT, gone, .75, slipped); leaves(b, TILT, (-1,), hurt=True)
        fallen = TILT @ put((0, IN, -.9), turned(('x', 30))) @ put((0, -IN, 0)); leaves(b, fallen, (1,), {1: [(-6.6, .9), (-5.2, 3.6), (-3.4, 2.4), (-1.7, 5.2), (.2, 3.5), (1.9, 4.6), (3.6, 1.4), (5.4, 2.2), (6.8, .5)]}, hurt=True, both=True); around(b, True)
        piece(b, (9.5, 19.5), 15, (7, -5), 105); [splinter(b, *q) for q in ((20, 3, 35), (13.5, 17.5, -50), (18, -7, 80))]
    else:
        heap(b, [(3, 1, 17), (12, 13, 11), (-10, -9, 11), (14, -12, 9)], 7.2); jag = lambda w: 7.4 - 3.4 * band(20, 95, w, 14) - 2. * band(190, 235, w, 10) + 1.2 * math.sin(w * .17); shaft(b, jag, hurt=True); ring(b, TILT @ put((0, 0, -1.9)), lambda w: w in (285, 105), .35, lambda x, y: .05 * x + .9 * (x > 2) * (y < 0)); around(b, True)
        lid = put((9.6, 11.4, 6.6), turned(('x', -24), ('y', 4), ('z', -24))); ring(b, lid, lambda w: 60 < w < 120, .3); leaves(b, lid, (1,), {1: [(-5.2, 1.6), (-3.2, .6), (-1.2, 3.1), (1.1, 1.2), (2.9, 2.9), (4.8, .9)]}, hurt=True); [splinter(b, *q) for q in ((21, 1, 35), (3, 19.5, -50), (17, -13, 80), (-4, -16, 10), (-15, -3, 60))]; rubble(b, (-6.5, 11.5, 2.4), (4.5, 3.6), 2.2, 8, 3, BRICKS)
    b.casts([(MID[0] + 10.6 * math.cos(t), MID[1] + 10.6 * math.sin(t)) for t in np.linspace(0, 2 * np.pi, 13)[:-1]], (0, 9 if state != 'ruin' else FLOOR - .1)); return b          # where one looks into the shaft its body ends below the black
