# Sheet metal that has been torn open, for the halls that are hit: long tears along its waves with what lies below them, strips of black in place of round clouds, rubble that fills a house.
#
#   slit        the outline of a tear that follows the waves of a sheet: long, its ends pointed, its sides in steps
#   torn_top    a flat roof with tears and broken eaves: a bright edge round each, pieces of sheet that stand up beside it, black below
#   lifted      bends what was built flat at the height FLAT to the height(x, y) of a roof that is not flat
#   bones       what shows through the tears of a roof: its ribs and purlins
#   charred     paint: black that has run along the waves from each tear, with shredded edges, and smoke over all of it
#   split       bites of walls.. that go down in a narrow cleft
#   fill_       rubble that fills a room up to its walls: a field of heaps
#   flakes      flat scraps of sheet, board and plaster all round a ruin, three triangles each
#   ruptured    a tank that lies and has burst open above: one looks into it
#   on_slope    a roof that falls to one side, torn open where it lies: torn_top, scraps on it, lifted into place
#   blasted     paint: a burn on a roof that one wind has drawn out, quite black in its middle
from houses.yards_parts import *

CHAR, TORN_EDGE, FLAT = rgb(25, 22, 20), rgb(116, 106, 94), 70.
def slit(x, y0, y1, wide, seed=1, way='y'):
    g = np.random.default_rng(seed); n = max(3, round((y1 - y0) / 3.6)); t = np.linspace(0, 1, n + 1); body = np.clip(np.sin(np.pi * t), 0, 1) ** .4 * wide / 2; y = y0 + (y1 - y0) * np.clip(t + np.r_[0, g.uniform(-.32, .32, n - 1), 0] / n, 0, 1)
    right, left = (body * g.uniform(.45, 1.25, n + 1) for _ in range(2)); q = np.r_[np.c_[x + right, y], np.c_[x - left, y][-2:0:-1]]; return q if way == 'y' else q[:, ::-1][::-1]
def flaps(b, holes, z, paint, seed=3, share=.45, high=2.8):
    """Sheet that has been torn off on one side and stands up: one for some of the sides of each hole"""
    g = np.random.default_rng(seed); up, down = [], []
    for q in map(flatly, holes):
        mid = q.mean(0)
        for a, e in zip(q, np.roll(q, -1, 0)):
            long = np.linalg.norm(e - a)
            if long < 1.6 or g.uniform() > share: continue
            d = (e - a) / long; out = V(d[1], -d[0]); h = high * g.uniform(.5, 1.1) * min(long / 3.4, 1.2); k = g.uniform(-.1, 1.); t0, t1 = np.sort(g.uniform(.1, .9, 2)); p = [V(*a, z), V(*e, z), V(*(a + d * long * (.35 + .65 * t1) + out * h * k * .5), z + h * .6), V(*(a + d * long * (.1 + .5 * t0) + out * h * k), z + h)]
            n = unit(np.cross(p[1] - p[0], p[3] - p[0])); n = n * (1 if n @ V(*out, .8) > 0 else -1); P = np.array(p); up.append(face(P, n)); down.append(face(P[::-1], -n))
    if up: b.add(up, paint, fine=.8); b.add(down, CHAR * 1.6, fine=.5)
def torn_top(b, plan, z, paint, holes=(), bites=(), thick=.7, edge=None, deep=3.6, seed=3, share=.45, high=2.8, lining=None, burn=2.8):
    """burn: how wide it is black round each hole. edge: the paint of its outer side, `thick` high. deep: so far below it all is black. Where a bite is taken from it one sees what stands below, not the black"""
    q = bitten(plan, bites, seed) if len(bites) else flatly(plan); holes = list(map(flatly, holes)); M = put((0, 0, z))
    def skin(c): paint(c); near = ways(holes)(c.L[:, :2]) if holes else c.edge * 0 + 9; c.lay(.9 * step(burn, burn * .15, near + burn * 1.1 * (cloud(c.P, 1.4 / burn, seed, 3) - .5)), CHAR); c.lay(.75 * step(.36, .18, near) * step(.50, .60, cloud(c.P, .32, seed + 2, 2)), TORN_EDGE)          # bright only here and there, or all holes have an outline as if drawn with a pencil
       
    b.add([panel(M, q, holes)], skin)
    if holes: b.add([rim(M, h, .55, False) for h in holes], lambda c: (c.lay(c.all, CHAR * 1.5), c.lay(.8 * step(.50, .60, cloud(c.P, .32, seed + 2, 2)), TORN_EDGE * .8)), fine=.5); flaps(b, holes, z, paint, seed, share, high)
    b.add([rim(M, q, thick)], edge if edge is not None else paint, fine=.7)
    if deep: x0, y0 = flatly(plan).min(0); x1, y1 = flatly(plan).max(0); b.floor(bitten(rect(x0 + 1.5, x1 - 1.5, y0 + 1.5, y1 - 1.5), [(*p[:2], p[2] + 2.) for p in bites], seed), z - deep, lining if lining is not None else black_below(seed), fine=.3)
def black_below(seed=3):
    def paint(c): c.lay(c.all, CHAR * .7, .95); c.lay(.6 * step(.56, .68, cloud(c.P, .22, seed, 3)), rgb(66, 54, 44)); c.lies -= 1.5
    return paint
def lifted(b, since, height): gla.sunk(b, lambda x, y: FLAT - height(x, y), FLAT - 50, FLAT - 12, b.pieces[since:], fine=.35)
def near_any(p, holes, much=2.):
    return any((p[0] > h[:, 0].min() - much) and (p[0] < h[:, 0].max() + much) and (p[1] > h[:, 1].min() - much) and (p[1] < h[:, 1].max() + much) for h in map(flatly, holes))
def bones(b, holes, height, xs=(), ys=(), ranges=((-39, 51), (-38, 38)), t=.9, below=1.5, paint=None, n=9):
    """Ribs at each x, along y, and purlins at each y, along x; only where there is a hole above them"""
    ends = []; at = lambda x, y, k=1.: V(x, y, float(height(x, y)) - below * k)
    for x in xs: s = np.linspace(*ranges[1], n + 1); ends += [(at(x, a), at(x, e)) for a, e in zip(s, s[1:]) if near_any((x, (a + e) / 2), holes, 2.4)]
    for y in ys: s = np.linspace(*ranges[0], n + 1); ends += [(at(a, y, .55), at(e, y, .55)) for a, e in zip(s, s[1:]) if near_any(((a + e) / 2, y), holes, 3.2)]
    bars(b, ends, t, paint if paint is not None else lambda c: (c.lay(c.all, rgb(60, 51, 44), .9), blotch(c, 1.3, .5, .3, 4), c.lies.__isub__(1)))
def charred(c, tears, seed=5, smoke=.34, way='y', much=1., wide=1.):
    """tears: (x, y0, y1, half the width of the black); `way`: along which the waves run. The black has the form of the sheet: it stops at one wave here and at the next there"""
    u, v = (c.x, c.y) if way == 'y' else (c.y, c.x); comb = cloud(np.c_[u * .62, v * .05, 0 * u], 1., seed, 3); rag = cloud(c.P * V(1, 1, .6), .26, seed + 2, 4); fog = cloud(np.c_[u * .11, v * .035, c.z * .05], 1., seed + 4, 3); k = np.zeros(len(u))
    for x, a, e, w in tears: w = w * wide; d = np.hypot(np.abs(u - x) / w, np.maximum(np.maximum(a - v, v - e), 0) / (w * 2.2)); k = np.maximum(k, 1.25 - .72 * d)
    k = np.clip(k, 0, 2) * much + .95 * (comb - .5) + .8 * (rag - .5); film = np.clip(step(-.05, .75, k) * .72 + smoke * step(.30, .62, fog), 0, .86); core = step(.52, .84, k); c.col = c.col * (1 - film[:, None] * V(.62, .66, .69)); c.lay(.93 * core, toolbox.SOOT * (1. + 1.1 * cloud(c.P, .7, seed + 6, 2))[:, None]); c.lies -= .9 * film; c.glow = c.glow * (1 - core)[:, None]; return k
def fill_(b, x, y, height, paint, n=(13, 9), seed=3, keep=None, fine=1.):
    """A field of rubble over a rectangle, as high as height(x, y) says, rough; keep(x, y): False where there is none"""
    g = np.random.default_rng(seed); X, Y = np.meshgrid(np.linspace(*x, n[0]), np.linspace(*y, n[1]), indexing='ij'); dx, dy = (x[1] - x[0]) / (n[0] - 1), (y[1] - y[0]) / (n[1] - 1); inn = np.zeros(X.shape); inn[1:-1, 1:-1] = 1; X = X + g.uniform(-.34, .34, X.shape) * dx * inn; Y = Y + g.uniform(-.34, .34, Y.shape) * dy * inn; P = np.stack([X, Y, height(X, Y) + g.uniform(-1, 1, X.shape) * min(dx, dy) * .22], -1); b.add(sheet_up(P), paint, fine=fine)
    b.add([grid(np.stack([P[:, 0], P[:, 0] * (1, 1, 0)]), np.broadcast_to(unit(V(0, -1., .6)), (2, n[0], 3)))], paint, fine=fine * .7)          # its front, where the wall before it is low
def debris(earth, stones, seed=3, burnt=.4, size=1.5, share=.3):
    """Rubble as one sees it from where one plays: dust between broken pieces of wall, each with a light and a dark side"""
    def paint(c):
        c.lay(c.all, earth, .95); blotch(c, 1.3, .62, .16, seed); joint, who = cells(c, size, seed, .26); joint2, who2 = cells(c, size * 2.1, seed + 7, .3); c.col = c.col * (.86 + .22 * who)[:, None]          # the dust has no joints, or from afar it is a pavement of cobbles
        for w, j, s in ((who, joint, .9), (who2, joint2, 1.05)): k = (w > 1 - share) * step(.75, .3, j); c.lay(.92 * k, stones * (s * (.5 + .8 * chances(seed + 3, w * 91, w * 0)))[:, None])
        stone_ = np.maximum(who > 1 - share, who2 > 1 - share); c.col = c.col * (1 - (.12 + .5 * stone_) * joint - .10 * joint2)[:, None] * (.72 + .56 * cloud(c.P, .9, seed + 9, 3))[:, None]; c.lay(burnt * step(.44, .62, cloud(c.P, .09, seed + 4, 3)), toolbox.SOOT * 1.7); c.bare = c.all * .6; c.lies -= 1.
    return paint
def hanging(b, places, paint, seed=3):
    """Pieces of an eave that hang down before a wall, bent: (x, y, z, how wide, how long, 1 or -1: the side to which the wall looks)"""
    g = np.random.default_rng(seed)
    for x, y, z, wide, long, s in places:
        q = g.uniform(-1, 1, 4); P = np.array([[(x + (u - .5) * wide * (1 - .25 * t) + q[0] * t * 2, y + s * (1.6 * math.sin(t * 2.6) + .5 * q[1] * t), z - long * t * (1 + .14 * q[2] * (u - .5))) for u in (0, .5, 1)] for t in (0, .3, .6, 1)]); n = np.broadcast_to(V(0, s, .25) / math.hypot(1, .25), P.shape); b.add([grid(P, n)], paint, fine=.8); b.add([grid(P - V(0, s * .1, 0), -n)], CHAR * 1.5, fine=.4)
def sinking(xs, ys, deep):
    """For gla.sunk: how far a roof has come down at each x (columns) and y (rows), straight between them, so that it breaks along these lines"""
    D = np.array(deep, float)
    def f(x, y): x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float)); rows = np.stack([np.interp(x, xs, r) for r in D]); i = np.clip(np.searchsorted(ys, y) - 1, 0, len(ys) - 2); t = np.clip((y - np.take(ys, i)) / (np.take(ys, i + 1) - np.take(ys, i)), 0, 1); return np.take_along_axis(rows, i[None], 0)[0] * (1 - t) + np.take_along_axis(rows, i[None] + 1, 0)[0] * t
    return f
def strewn_on(b, spots, height, colours, seed=5, size=(1.6, 4.2), thick=.6):
    """Broken pieces on a field of rubble: (x from, to, y from, to, how many)"""
    g = np.random.default_rng(seed); places = [[] for _ in colours]
    for x0, x1, y0, y1, n in spots:
        for i in range(n): x, y, s_ = g.uniform(x0, x1), g.uniform(y0, y1), g.uniform(*size); M = put((x, y, float(height(np.array(x), np.array(y))) + .12 * s_), turned(('x', g.uniform(-38, 38)), ('y', g.uniform(-38, 38)), ('z', g.uniform(0, 360)))); M[:3, :3] *= s_; places[i % len(colours)].append(M)
    for i, (q, tone) in enumerate(zip(places, colours)):
        def skin(c, tone=tone, i=i): c.lay(c.all, tone, .95); c.col = c.col * (.8 + .4 * cloud(c.L, 2.6, seed + i, 2))[:, None] * (1 + .2 * step(.3, .9, c.LN[:, 2]))[:, None]; c.bare = c.all * .8; c.lies -= 1
        if q: b.add([gla.shard(seed + i, 4, thick)], skin, q, fine=2.)
def flakes(b, where, n, colours, seed=5, size=(1.6, 4.6), z=.26, avoid=None):
    """Small flat pieces that lie about on the ground. where: (x from, to, y from, to); none within `avoid`, a rectangle like it. They are what one sees of a wreck from afar; round stones are not"""
    g = np.random.default_rng(seed); places = [[] for _ in colours]; i = 0
    while i < n:
        x, y = g.uniform(*where[:2]), g.uniform(*where[2:])
        if avoid is not None and avoid[0] < x < avoid[1] and avoid[2] < y < avoid[3]: continue
        k = g.uniform(*size) * (.7 if i % 3 else 1.2); M = put((x, y, z + .10 * k), turned(('x', g.uniform(-9, 9)), ('y', g.uniform(-9, 9)), ('z', g.uniform(0, 360)))); M[:3, 0] *= k * g.uniform(.7, 1.5); M[:3, 1] *= k; places[i % len(colours)].append(M); i += 1
    for i, (q, tone) in enumerate(zip(places, colours)):
        r = g.uniform(.72, 1.05, 5); a = (np.arange(5) + g.uniform(-.2, .2, 5)) * 2 * np.pi / 5
        def skin(c, tone=tone, i=i): c.lay(c.all, tone, .95); c.col = c.col * (.82 + .36 * cloud(c.L, 2.2, seed + i, 2))[:, None]; c.lay(.5 * step(.55, .7, cloud(c.P, .5, seed + 9, 2)), toolbox.SOOT * 1.6); c.lies -= .4
        if q: b.add([face(np.c_[np.cos(a) * r * .6, np.sin(a) * r * .6, 0 * a], up_)], skin, q, fine=2.)
def ruptured(b, a, e, r, paint, inside, open_=130, at=90, seed=3, rows=11, cols=13, dome=2.6):
    """A tank that lies from a to e and has burst along its upper side: open_, at: degrees, how wide its mouth is in the middle and where (90 above). Ragged, its lips bent outwards"""
    g = np.random.default_rng(seed); long = math.dist(a, e); M = along(a, e); xs = np.linspace(dome, long - dome, rows); net = []; lips = g.uniform(-1, 1, (rows, 2))
    for x, (q0, q1) in zip(xs, lips): half = open_ / 2 * np.sin(np.pi * np.clip((x - dome) / (long - 2 * dome), .04, .96)) ** .5; t = np.radians(np.linspace(at + half + 11 * q0, at + 360 - half + 11 * q1, cols)); k = np.ones(cols) * r; k[[0, -1]] *= 1.10 + .10 * g.uniform(-1, 1, 2); k[[1, -2]] *= 1.03; net.append(np.c_[np.full(cols, x), k * np.cos(t), k * np.sin(t)])
    P = np.array(net); flat = P @ M[:3, :3].T + M[:3, 3]; n = np.stack([0 * P[..., 0], P[..., 1], P[..., 2]], -1); n = unit(n) @ M[:3, :3].T; skin = lambda c: (c.__dict__.update(lie=(lambda q: (q[:, 0], q[:, 1], q[:, 2]))((c.P - M[:3, 3]) @ M[:3, :3])), paint(c)); b.add([grid(flat, n)], skin); b.add([grid(flat - n * .35, -n)], inside, fine=.7)
    for x0, s_ in ((dome, -1), (long - dome, 1)): cap = [(x0, r), (x0 + s_ * dome * .58, r * .84), (x0 + s_ * dome * .88, r * .5), (x0 + s_ * dome, .02)]; b.add(skinned(cap if s_ > 0 else cap[::-1], 16, M), skin); b.add([face((np.c_[0 * (w := np.arange(12) * np.pi / 6) + x0 - s_ * .1, r * .96 * np.cos(w), r * .96 * np.sin(w)][::-s_]) @ M[:3, :3].T + M[:3, 3], M[:3, 0] * -s_)], inside, fine=.5)
    b.cast.append(solid([np.c_[0 * (w := np.arange(10) * np.pi / 5) + x, r * .84 * np.cos(w), r * .84 * np.minimum(np.sin(w), .35)] @ M[:3, :3].T + M[:3, 3] for x in (1., long - 1)], 0))
def on_slope(b, plan, height, paint, holes, bites=(), lying=(), colours=(), seed=3, **k):
    """height(x, y): that of the roof. lying: scraps on it, (x, y, degrees, how long, how wide)"""
    first = len(b.pieces); torn_top(b, plan, FLAT, paint, holes, bites, seed=seed, **k)
    if len(lying): gla.scraps(b, [(x, y, FLAT + .12, *q) for x, y, *q in lying], seed + 2, colours, .55)
    lifted(b, first, height)
def blasted(c, spots, seed=5, way=(1., .0), much=1.):
    """spots: (x, y, along the wind, across it). Seen from afar: black in its middle and not grey, with long frayed ends on both sides; clean roof between two of them"""
    d = unit(V(*way)); u, v = c.x * d[0] + c.y * d[1], c.y * d[0] - c.x * d[1]; rag, comb = cloud(c.P, .20, seed, 4), cloud(np.c_[u * .05, v * .42, 0 * u], 1., seed + 3, 3); k = np.zeros(len(u))
    for x, y, rx, ry in spots: a, e = x * d[0] + y * d[1], y * d[0] - x * d[1]; k = np.maximum(k, 1.18 - np.hypot((u - a) / rx, (v - e) / ry) + .9 * (comb - .5) + .55 * (rag - .5))
    film, core = step(.0, .62, k) * much, step(.34, .78, k) * much; c.col = c.col * (1 - .66 * film)[:, None]; c.lay(.95 * core, CHAR * (.42 + .5 * rag)[:, None]); c.lies -= film; c.glow = c.glow * (1 - core)[:, None]
