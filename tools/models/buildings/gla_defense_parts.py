# What the GLA digs itself in with, beside gla_parts.py: for stinger_site.py and tunnel.py. Each takes the building `b` first.
#
#   sacks    a wall of sandbags of which each is a sack of its own, with a bulge and two ends: for what is small and consists of little else. `gla_parts.bags` is the cheap one, for a whole yard
#   loose    sacks that have rolled away, full or slit open
#   earth    ground that has been thrown up, as a height over each place: a mound, a heap along a wall, and its foot, which runs out into the map with a ragged edge
#   soil     its paint
#   clods    lumps that have rolled off it and lie round its foot
#   slide    a heap of it that has come down, with clods
#   cinders  paint for where it has burnt, level or steep
#   apron    the same earth strewn thinly round it, until it is lost between clods on the map
#   fading   darkens both towards their rim
#   net      a camouflage net with real holes, which hangs through between its poles and has a hem in the army's colour; it can be torn
#   net_cast its shadow, without a hole
#   ammo     a box of sheet steel with a lid, in the army's colour
#   rocket   a rocket or a launcher's tube that lies somewhere
from buildings.gla_parts import *

SACKS = [rgb(188, 172, 124), rgb(164, 154, 110), rgb(206, 186, 136), rgb(150, 146, 110), rgb(194, 166, 110)]                         # hemp, each another age
SAND = rgb(188, 152, 104)
LEAVES = [rgb(92, 104, 40), rgb(142, 126, 62), rgb(80, 74, 40), rgb(166, 136, 82)]                                                  # the cloth in a net


def rounder(path, times=2):
    """A path with its corners cut off twice, so that a wall runs in a bow"""
    P = flatly(path)
    for _ in range(times): P = np.r_[P[:1], np.stack([P[:-1] * .75 + P[1:] * .25, P[:-1] * .25 + P[1:] * .75], 1).reshape(-1, 2), P[-1:]]
    return P
def burnt_at(b, p):
    """How black it is at a place, 0 to 1"""
    return max([float(step(1.25, .45, np.linalg.norm(V(*p) - V(*q[:3])) / q[3])) for q in b.soot] or [0.])


# ---------------------------------------------------------------- sandbags
def sack(size, seed):
    """One sandbag, its middle at 0, its length along X: 40 triangles, open below, where no one looks"""
    l, d, h = size; g = np.random.default_rng(seed); a = np.radians((-32, 18, 64, 116, 162, 212)); round_ = lambda q: np.sign(q) * np.abs(q) ** .84; rows = []
    for x, wide, high in ((-.5, .40, .26), (-.39, .88, .78), (g.uniform(-.06, .06), 1, 1), (.39, .88, .78), (.5, .40, .26)): k = g.uniform(.95, 1.05); rows.append(np.c_[np.full(6, x * l), round_(np.cos(a)) * d / 2 * wide * k, round_(np.sin(a)) * h / 2 * high * k])
    return soft(np.array(rows))
def hemp(size, tone, seed, burnt=0., low=0.):
    """Coarse cloth, full of sand: bright where it bulges, dark where two of them touch, sewn up at one end"""
    l, d, h = size
    def paint(c):
        u, v, w = c.a / l * 2, c.c / h * 2, np.abs(c.b) / d * 2; c.lay(c.all, tone, .95); blotch(c, 1.08, .9, .5, seed); c.col = c.col * (1 + .14 * step(.2, 1, v) - .56 * step(.0, -.75, v) - .52 * step(.78, 1.0, np.abs(u)) - .10 * band(.66, .72, u, .03) - .12 * low)[:, None]
        if burnt: n = cloud(c.L, .55, seed + 3, 3); c.lay(burnt * step(.72 - .5 * burnt, .86 - .5 * burnt, n + .1 * v), ASH * 1.1)
        c.bare = c.all * (.55 + .4 * burnt); c.lies -= .25 + .5 * burnt
    return paint
def sacks(b, path, rows, ground=None, size=(3.7, 3.0, 1.62), foot=1.35, seed=1, rake=.5, left=None, smooth=2, deep=.35, level=None):
    """A wall of sandbags along a path. rows: how many lie on each other, a number or f(t), t from 0 to 1 along it. ground: f(x, y), what it stands on. foot: so much wider the lowest row is. rake: so many bags each row is shorter than the one below it at both ends. left: f(x, y) -> how many rows are left there, where it has been hit. level: all rows begin at this height, and where the ground is higher they run into it.
    All bags that lie alike, and are burnt alike, share one of a few pictures. `lay_sacks(b)` has to follow."""
    P = rounder(path, smooth); g = np.random.default_rng(seed); way = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; whole = way[-1]; l, d, h = size; pitch, up = l * .93, h * .84; most = rows if callable(rows) else lambda t: rows; n = int(math.ceil(max(most(t) for t in np.linspace(0, 1, 40)))); kinds = b.__dict__.setdefault('sacked', {})
    for r in range(n):
        at = np.arange(l / 2 + rake * r * l + (r % 2) * l * .5 * (rake == 0), whole - l / 2 - rake * r * l + .6, pitch); at = at + (whole - at[0] - at[-1]) / 2 if len(at) else at
        for s in at:
            t = s / whole; x, y = (np.interp(s, way, P[:, k]) for k in (0, 1)); e = V(*(np.interp(min(s + 1, whole), way, P[:, k]) - np.interp(max(s - 1, 0), way, P[:, k]) for k in (0, 1)))
            if r >= most(t) + .01 or left is not None and r >= left(x, y) + g.uniform(-.5, .5): continue
            z = ((ground(x, y) if ground else 0) if level is None else level) - deep + (r + .5) * up
            if level is not None and z + up / 2 < ground(x, y) - .2: continue
            top = r + 1 >= most(t); wide = foot + (1 - foot) * r / max(n - 1, 1); j = g.uniform(-1, 1, 5)
            M = put((x + .2 * j[0], y + .2 * j[1], z), turned(('x', 5 * j[2]), ('y', 5 * j[3]), ('z', math.degrees(math.atan2(e[1], e[0])) + (11 if top else 6) * j[4]))) @ np.diag([1 + .05 * j[1], wide * (1 + .07 * j[0]), 1 + .07 * j[3], 1]); char = int(round(2 * burnt_at(b, (x, y, z)))); kind = (0 if r == 0 else 2 if top else 1, int(g.integers(5)), char); kinds.setdefault((kind, size), []).append(M)
def lay_sacks(b):
    """Once, when all `sacks` and `loose` are said: each kind of bag with all its places"""
    for ((row, who, char), size), places in sorted(b.__dict__.pop('sacked', {}).items(), key=lambda q: q[0]): b.add(sack(size, who), hemp(size, SACKS[who], 7 * who + row, char / 2, row == 0), places, fine=1.25)
def loose(b, places, ground=None, size=(3.7, 3.0, 1.62), seed=5, flat=.62):
    """Sacks that have rolled away: (x, y, degrees). They have lost some of their sand and lie flat."""
    g = np.random.default_rng(seed); kinds = b.__dict__.setdefault('sacked', {})
    for i, (x, y, turn) in enumerate(places): z = (ground(x, y) if ground else 0) + size[2] * .26; kinds.setdefault(((2, i % 5, int(round(2 * burnt_at(b, (x, y, z))))), size), []).append(put((x, y, z), turned(('x', g.uniform(-9, 9)), ('y', g.uniform(-7, 7)), ('z', turn))) @ np.diag([1.04, 1.1, flat, 1]))


# ---------------------------------------------------------------- earth
def earth(b, high, x, y, gap=2., hole=None, paint=None, low=-1.3, seed=3, **k):
    """Ground that has been thrown up: high(x, y) says how high it lies at each place (arrays). x, y: from, to. What lies deeper than `low` is left out: so it runs out into the map, and its edge is where both meet. hole: (x0, x1, y0, y1), a field without it."""
    lines = []
    for (a, e), cuts in ((x, hole[:2] if hole else ()), (y, hole[2:] if hole else ())): q = np.linspace(a, e, int(round((e - a) / gap)) + 1); [q.__setitem__(np.abs(q - c).argmin(), c) for c in cuts]; lines.append(q)
    X, Y = np.meshgrid(*lines, indexing='ij'); g = np.random.default_rng(seed); free = np.ones(X.shape, bool); free[[0, -1]] = free[:, [0, -1]] = False
    if hole: inside = (X > hole[0] - .01) & (X < hole[1] + .01) & (Y > hole[2] - .01) & (Y < hole[3] + .01); free &= ~inside
    X, Y = X + free * g.uniform(-.28, .28, X.shape) * gap, Y + free * g.uniform(-.28, .28, X.shape) * gap; f = lambda u, v: np.asarray(high(u.ravel(), v.ravel()), float).reshape(u.shape); Z, e = f(X, Y), .35; N = unit(np.stack([f(X - e, Y) - f(X + e, Y), f(X, Y - e) - f(X, Y + e), np.full(X.shape, 2 * e)], -1))
    r, s = X.shape; n = np.arange(r * s).reshape(r, s); a, c, d, h = n[:-1, :-1], n[:-1, 1:], n[1:, :-1], n[1:, 1:]; on = np.ones(a.shape, bool)
    if hole: on = ~(inside[:-1, :-1] & inside[1:, 1:] & inside[:-1, 1:] & inside[1:, :-1])
    z = Z.ravel(); cut = np.abs(z[a] - z[h]) < np.abs(z[c] - z[d]); tri = np.concatenate([np.stack([a, c, h], -1)[on & cut], np.stack([a, h, d], -1)[on & cut], np.stack([a, c, d], -1)[on & ~cut], np.stack([c, h, d], -1)[on & ~cut]]); tri = tri[(z[tri] > low).any(1)]
    at = np.stack([X, Y, Z], -1).reshape(-1, 3); b.add([Sheet(at, N.reshape(-1, 3), at[:, :2].copy(), tri)], paint if paint is not None else soil(), **k)
def unrolled(P, mid=(-4., 0)):
    """Places on a mound as on a map that has been laid on it: on a slope further apart than seen from above, so that nothing painted by them is drawn out downhill"""
    q = P[:, :2] - mid; far = np.hypot(*q.T); return P[:, :2] - q / np.maximum(far, 1e-6)[:, None] * (.75 * np.maximum(P[:, 2] - 2.2, 0) * step(2, 9, far))[:, None]
@functools.lru_cache(64)
def strewn(seed, n=96): g = np.random.default_rng(seed); return g.uniform(.0, 1., (n, n, 2)), g.uniform(0, 1, (n, n))
def gaps(at, size, seed):
    """Flat stones, crumbs or baked clay: how far each place (u, v) is from the next joint, in units, and the chance of its stone, 0 to 1. As `cells` of gla_parts.py, much faster"""
    spots, luck = strewn(seed); n = len(luck); q = at / size; i = np.floor(q).astype(int); best, second, who = np.full(len(q), 9.), np.full(len(q), 9.), np.zeros(len(q)); mine, other = np.zeros((len(q), 2)), np.zeros((len(q), 2))
    for d in np.stack(np.meshgrid((-1, 0, 1), (-1, 0, 1)), -1).reshape(-1, 2):
        j = i + d; k = tuple((j % n).T); p = j + spots[k] - q; far = (p * p).sum(1); new = far < best; next_ = ~new & (far < second); other = np.where(new[:, None], mine, np.where(next_[:, None], p, other)); second = np.where(new, best, np.where(next_, far, second)); mine = np.where(new[:, None], p, mine); best = np.where(new, far, best); who = np.where(new, luck[k], who)
    return (second - best) / np.maximum(2 * np.linalg.norm(other - mine, axis=1), 1e-6) * size, who
def soil(base=SAND, seed=4, crack=.70, stones=.5, more=None):
    """Dry earth out of a deep hole: crumbs and grain, a few deep cracks, each of another width, which end somewhere, fine ones that branch off them, and pale stones. Darker and finer towards its foot, where the dust of the map lies on it. more: f(c), painted over it."""
    def paint(c):
        P, at = c.P, unrolled(c.P); n = lambda size, k, deep=2: cloud(P, size, seed + k, deep); c.lay(c.all, base, .95); blotch(c, 1.10, .90, .10, seed); blotch(c, 1.07, .92, .33, seed + 2); up = c.N[:, 2]; loose_ = step(.36, .56, n(.15, 30))          # where it is loose there are crumbs, elsewhere it is baked and has cracks
        c.col = c.col * (1 + 1.35 * (n(2.6, 5, 2) - .5) + .34 * (n(1.1, 33) - .5) + .22 * (n(.5, 31) - .5) - .06 * step(.9, .6, up))[:, None]; wild = np.stack([n(1.1, k) - .5 for k in (41, 42)], -1)
        for size, k, tone, dark in ((1.7, 40, .30, .16), (.95, 43, .30, .10)): gap, who = gaps(at + .9 * size * wild, size, seed + k); c.col = c.col * (1 + (.35 + .65 * loose_) * (tone * (who - .5) - dark * step(.22, .02, gap) * (who > .35)))[:, None]
        bend = at + np.stack([n(.6, k, 3) - .5 for k in (21, 22)], -1) * 2.4; gap, _ = gaps(bend, 5.6, seed); wide = .25 * step(.42, .68, n(.13, 8)) * (.45 + 1.1 * n(.8, 9)) * (1 - .3 * step(.9, .6, up)); k = step(wide + .08, wide * .5, gap) * step(.05, .11, wide); lip = np.exp(-((gap - wide - .24) / .18) ** 2) * step(.08, .2, wide); c.col = c.col * (1 + .10 * lip - crack * k)[:, None] * (1 - np.outer(k, (0, .04, .10)))
        gap, _ = gaps(bend, 2.6, seed + 1); wide = .12 * step(.46, .66, n(.17, 18)); c.col = c.col * (1 - .52 * crack * step(wide + .05, wide * .4, gap) * step(.03, .08, wide))[:, None]
        gap, who = gaps(at + .6 * wild, 1.5, seed + 3); there = stones * (who > .88) * step(.10, .26, gap) * step(.42, .56, n(.16, 9)); c.col = c.col * (1 - .35 * stones * (who > .88) * step(.16, .04, gap))[:, None]; c.lay(there, base * (1.02 + 1.6 * (who - .84))[:, None] * V(1.03, 1.05, 1.1))
        c.lies += .42 * step(.42, .72, up) * step(.9, .7, up) * step(.40, .58, n(.2, 12, 3)); more and more(c)          # snow and sand also lie on what is a little steep
    return paint
def clods(b, high, rim, n=70, size=(.9, 2.5), within=(.70, 1.04), seed=2, base=SAND, free=None):
    """What has rolled off a mound and lies round its foot: round lumps, the larger ones nearer to it, the smallest outside. high: f(x, y), what they lie on; rim: f(angle) -> radius; within: from where to where, in parts of it. free: f(x, y), true where none may lie."""
    g = np.random.default_rng(seed); places = [[] for _ in range(4)]
    for i in range(n):
        a, t = g.uniform(0, 2 * np.pi), g.uniform() ** 1.2; r = (within[0] + (within[1] - within[0]) * t) * float(np.ravel(rim(a))[0]); x, y = r * math.cos(a), r * math.sin(a); s = (size[1] - (size[1] - size[0]) * t) * g.uniform(.6, 1.1)
        if free is None or not free(x, y): M = put((x, y, max(float(high(x, y)), .2) + .05 * s), turned(('x', g.uniform(-16, 16)), ('y', g.uniform(-16, 16)), ('z', g.uniform(0, 360)))); M[:3, :3] *= s * V(1, g.uniform(.65, 1), g.uniform(.7, 1.15)); places[i % 3 if burnt_at(b, (x, y, 1)) < .4 else 3].append(M)
    for i, q in enumerate(places):
        if not q: continue
        g = np.random.default_rng(seed + i); a = np.arange(6) * np.pi / 3 + g.uniform(-.2, .2, 6); ring = lambda r, z: np.c_[np.cos(a) * r, np.sin(a) * r, np.full(6, z)] * g.uniform(.8, 1.1, 6)[:, None]; net = np.array([ring(.52, -.3), ring(.46, .16), np.tile((.04, .02, .40), (6, 1))])
        def skin(c, i=i): c.lay(c.all, (base * .80, base * .92, base * 1.02, mix(base, CHAR, .8))[i], .95); c.col = c.col * (1 + .5 * (cloud(c.L, 3.1, seed + i, 3) - .5) + .12 * step(.1, .35, c.c))[:, None]; c.lies += .2 * (c.N[:, 2] > .5)
        b.add(soft(np.concatenate([net, net[:, :1]], 1)), skin, q, fine=1.6)

def fading(c, rim):
    """Towards its rim, f(angle) -> radius, strewn earth is thinner and darker: no pale disc lies on the map"""
    far = step(.66, 1., np.hypot(c.x, c.y) / rim(np.arctan2(c.y, c.x))); c.col = c.col * (1 - .13 * far * step(2.5, 1., c.z))[:, None] * (1 - np.outer(far, (0, .05, .10)))
def cinders(c, spots, seed=7, flecks=.45):
    """`ashes` for what is not level: on a slope lies no scrap, there the earth is burnt black in crumbs, with the raw earth between them"""
    steep = step(.93, .80, c.N[:, 2]); was = c.col.copy(); k = ashes(c, spots, seed, flecks); way = np.arctan2(c.y, c.x + 4) * 15; raw = step(.50, .66, cloud(np.c_[way, c.z * .8, way * 0], 1.0, seed + 31, 3)); black = ASH * (.55 + .8 * cloud(c.P, 1.9, seed + 32, 2))[:, None]; c.col = mix(c.col, mix(was, mix(black, was * .9, raw), .95 * k), steep); c.bare = c.all * .55; return k
def slide(b, at, r, high, n=10, seed=1, base=SAND):
    """Earth that has slid down and lies in a heap, with clods in it. r: one number, or (along x, along y)"""
    b.heap(at, r, high, soil(base * .84, seed, .2, 1.), seed, 14); litter(b, at, r, n, (.9, 2.6), (base * .58, base * .80, mix(base, CHAR, .7)), high, seed + 3, thick=.75)
def apron(b, paint, half, rim, inner, z=(1.35, 1.1), pieces=12, n=640, seed=6, low=lambda a: 0 * a):
    """Earth strewn round what `earth` has thrown up. Towards `rim`, f(angle) -> radius, it comes apart into clods and crumbs, fewer and fewer, until the map is free: a picture with holes, in the place of that of the toolbox's wire. half: half the side of the picture; inner: how far from the middle it begins, below the other; z: how high it lies there and at its end; low: f(angle), how much of that is taken away, where units walk over it. The map rises and falls by steps of .625 even where the game has made it level, so below .7 it comes through."""
    q = ((np.arange(n) + .5) / n * 2 - 1) * half; X, Y = np.meshgrid(q, q); P = np.c_[X.ravel(), Y.ravel(), np.full(n * n, z[1])]; c = toolbox.Canvas(np.eye(4), P, np.broadcast_to(up_, P.shape).copy(), np.full(n * n, 9.)); paint(c); col = toolbox.light(b, c, np.full(n * n, .96)); far = np.hypot(c.x, c.y) / rim(np.arctan2(c.y, c.x)) + .30 * (cloud(P, .16, seed, 2) - .5) + .12 * (cloud(P, .6, seed + 1, 2) - .5); there = step(.86, .79, far)          # what `earth` has under it has to go below the map before that, or its cut edge is seen between the crumbs
    for size, k, from_, most in ((2.3, 0, .82, .98), (1.25, 3, .86, 1.04), (.75, 5, .90, 1.09)): gap, who = gaps(P[:, :2] + .7 * size * (np.stack([cloud(P, 1.3 / size, seed + k + j, 2) for j in (11, 12)], -1) - .5), size, seed + k); there = np.maximum(there, step(.0, .05, 1 - step(from_ - .1, most, far) - who) * step(.05 * size, .15 * size, gap))
    picture = np.dstack([col.reshape(n, n, 3) * (1 - .22 * step(.9, .2, blur_(there.reshape(n, n), 1.4)))[..., None], there.reshape(n, n)]); toolbox.wire = lambda: picture
    for i in range(pieces):
        a = np.array([i, i + 1]) * 2 * np.pi / pieces; u = np.stack([np.cos(a), np.sin(a)], 1); r = np.ravel(rim(a)) * 1.1 / math.cos(np.pi / pieces); at = np.stack([np.c_[u * inner, z[0] - low(a)], np.c_[np.clip(u * r[:, None], -half * .995, half * .995), z[1] - low(a)]]); b.wires.append(('body', at, up_, (at[..., :2] + half) / (2 * half)))
blur_ = men.blur


# ---------------------------------------------------------------- a net
def web(seed, wide=34., size=3.0, line=.40, open_=.80):
    """f(u, v) -> above 0 where there is cloth: a net into which strips are knotted, so that holes of any shape are left between them; some are closed. (u, v) from 0 to wide"""
    n = int(wide / size) + 3; g = np.random.default_rng(seed); p = (np.stack(np.meshgrid(np.arange(n), np.arange(n), indexing='ij'), -1).reshape(-1, 2) - .5 + g.uniform(-.38, .38, (n * n, 2))) * size; hole = g.uniform(0, 1, n * n) < open_
    def f(u, v):
        q = np.stack([u, v], -1).reshape(-1, 2); q = q + np.stack([cloud(np.c_[q, q[:, :1] * 0], .5, seed + k, 2) - .5 for k in (3, 4)], -1) * 1.5; d = np.linalg.norm(q[:, None] - p[None], axis=-1); k = np.argsort(d, axis=1)[:, :3]; i = np.arange(len(q)); a = p[k[:, 0]]
        gap = np.min([((d[i, k[:, m]] ** 2 - d[i, k[:, 0]] ** 2) / (2 * np.linalg.norm(p[k[:, m]] - a, axis=1))) for m in (1, 2)], 0); return np.where(hole[k[:, 0]], line - gap, .6).reshape(np.shape(u))
    return f
def clipped(P, f, tri):
    """Triangles cut off where f, a number at each corner, is below 0. Out: places with more corners, triangles"""
    P, more, out, n = list(P), {}, [], len(P)
    def cut(i, j):
        k = (min(i, j), max(i, j))
        if k not in more: t = f[k[0]] / (f[k[0]] - f[k[1]]); t = min(max(t, .06), .94); more[k] = len(P); P.append(P[k[0]] * (1 - t) + P[k[1]] * t)
        return more[k]
    for t in tri:
        ring = []
        for i, j in zip(t, np.roll(t, -1)):
            if f[i] > 0: ring.append(i)
            if (f[i] > 0) != (f[j] > 0): ring.append(cut(i, j))
        out += [(ring[0], ring[k], ring[k + 1]) for k in range(1, len(ring) - 1)]
    return np.array(P), np.array(out)
def net(b, lay, side=32.4, hem=1.35, seed=2, gap=.95, torn=None, burnt=0., both=False, colours=LEAVES, rim=None, open_=.8, clean=.25, rags=1., **k):
    """A square net. lay(u, v) -> its places (x, y, z), u and v from 0 to 1. hem: how wide the strip of the army's colour is that is sewn round it. torn(u, v): above 0 where it is still there. rim(t): the same along the hem, t from 0 to 4 round it. open_: how many of its holes are open. both: also seen from below. clean: so little snow and sand lie on it, 0 to 1: when it is down sand would make it as brown as the ground. rags: above which number of a soft noise a piece of the hem's cloth hangs in it, 1: none."""
    n = int(side / gap) + 1; g = np.random.default_rng(seed); u, v = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, n), indexing='ij'); free = np.zeros((n, n)); free[1:-1, 1:-1] = 1; u, v = u + free * g.uniform(-.25, .25, u.shape) / n, v + free * g.uniform(-.25, .25, u.shape) / n; f = web(seed, side, open_=open_)(u * side, v * side)
    if torn: f = np.minimum(f, torn(u, v))
    i = np.arange(n * n).reshape(n, n); a, c, d, h = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, :-1].ravel(), i[1:, 1:].ravel(); odd = np.add(*np.indices((n - 1, n - 1))).ravel() % 2 == 0
    flat, tri = clipped(np.stack([u, v], -1).reshape(-1, 2), f.ravel(), np.concatenate([np.stack([a, c, h], 1)[odd], np.stack([a, h, d], 1)[odd], np.stack([a, c, d], 1)[~odd], np.stack([c, h, d], 1)[~odd]])); place = lambda q: lay(q[:, 0], q[:, 1]); e = .004; norm = lambda q: (lambda w: w * np.where(w[:, 2:] < 0, -1, 1))(unit(np.cross(place(q + (e, 0)) - place(q - (e, 0)), place(q + (0, e)) - place(q - (0, e)))))
    def leaf(c):
        q = cloud(c.P, .16, seed + 1, 2); w = cloud(c.P, .34, seed + 2, 2); c.lay(c.all, colours[0], .95); [c.lay(m, col) for m, col in ((step(.50, .53, q), colours[1]), (step(.56, .59, w), colours[2]), (step(.60, .63, cloud(c.P, .27, seed + 5, 2)), colours[3]))]
        c.col = c.col * (.56 + .68 * cloud(c.P, 1.3, seed + 7, 2))[:, None]; c.lay(burnt * step(.34, .50, cloud(c.P, .22, seed + 9, 3)), ASH * .8); rags < 1 and c.lay(step(rags, rags + .03, cloud(c.P, .24, seed + 20, 2)), ARMY, team=True); c.lies -= clean; c.bare = c.all * .5
    at, no = place(flat), norm(flat); sheet_ = lambda s, lift: Sheet(at + no * lift, no * s, flat * side, tri); b.add([sheet_(1, 0)] + ([sheet_(-1, -.05)] if both else []), leaf, **{'fine': .9, **k})
    # Its hem: a strip along each side, which hangs down a little outside
    m = 17; t = np.linspace(0, 1, m); w = hem / side
    for q in range(4):
        row = lambda into: (lambda s: [np.stack([s, 0 * s + into], -1), np.stack([0 * s + 1 - into, s], -1), np.stack([1 - s, 0 * s + 1 - into], -1), np.stack([0 * s + into, 1 - s], -1)][q])(into + t * (1 - 2 * into) if into > 0 else t); out = row(0); in_ = row(w); A, B_ = place(out), place(in_); n_ = norm(np.clip(out, .01, .99)); down = A + unit((A - B_) * (1, 1, 0)) * .15 - up_ * .55
        keep = np.array([rim is None or (rim(q + (x + y) / 2) > 0) for x, y in zip(t, t[1:])]); strip = grid(np.stack([B_ + n_ * .10, A + n_ * .10, down]), np.stack([n_, unit(n_ + unit((A - B_) * (1, 1, 0)) * .5), unit((A - B_) * (1, 1, 0) + up_ * .3)])); col = strip.tri.min(1) % m; col = np.where(strip.tri.max(1) % m == 0, m - 2, np.min(strip.tri % m, 1)); strip.tri = strip.tri[keep[np.clip(col, 0, m - 2)]]
        if len(strip.tri): b.add([strip], lambda c: (sign(c), np.multiply(c.col, (.92 + .16 * cloud(c.P, .5, 4, 2))[:, None], out=c.col)), fine=1.)
def net_cast(b, lay, n=7, thick=.5):
    """The shadow of a net: one closed cloth, since light that falls through a hole in it draws a figure on the ground"""
    u, v = np.meshgrid(np.linspace(.01, .99, n), np.linspace(.01, .99, n), indexing='ij'); P = lay(u.ravel(), v.ravel()); m = n * n; i = np.arange(m).reshape(n, n); a, c, d, h = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, :-1].ravel(), i[1:, 1:].ravel(); top = np.r_[np.c_[a, h, c], np.c_[a, d, h]]; flip = np.cross(P[top[0, 1]] - P[top[0, 0]], P[top[0, 2]] - P[top[0, 0]])[2] < 0; top = top[:, ::-1] if flip else top
    ring = np.r_[i[:-1, 0], i[-1, :-1], i[:0:-1, -1], i[0, :0:-1]]; next_ = np.roll(ring, -1); side = np.r_[np.c_[ring, ring + m, next_ + m], np.c_[ring, next_ + m, next_]]; A = np.r_[P, P - (0, 0, thick)]; out = unit((A - A.mean(0)) * (1, 1, 0) + (0, 0, 1e-9))
    b.cast.append([Sheet(A, no, A[:, :2], tri) for no, tri in ((np.broadcast_to(up_, A.shape), top), (np.broadcast_to(-up_, A.shape), top + m), (out, side))])          # a sheet turns its triangles to where its normals look


# ---------------------------------------------------------------- what lies there
def ammo(b, at, turn=0, size=(3.6, 2.9, 2.5), tilt=None, burnt=0.):
    """A steel box with a lid and two latches, in the army's colour."""
    x, y, h = size
    def paint(c):
        sign(c); k = np.abs(c.LN[:, 2]) < .5; c.col = c.col * (1 - .42 * k * np.exp(-((c.c - h * .18) / .11) ** 2) - .22 * (1 - k) * step(.34, .22, np.minimum(x / 2 - np.abs(c.a), y / 2 - np.abs(c.b))) * step(.05, .16, np.minimum(x / 2 - np.abs(c.a), y / 2 - np.abs(c.b))))[:, None]; c.lay(k * (np.abs(c.LN[:, 1]) > .5) * band(x * .18, x * .28, np.abs(c.a), .03) * band(-.1, h * .32, c.c, .04), IRON * .7)
        if burnt: k = step(.62 - .4 * burnt, .74 - .4 * burnt, cloud(c.P, .42, 3, 3)); c.lay(min(1.6 * burnt, .95) * k, ASH)
        c.bare = c.all * .8                                              # no light edges, or it is a toy block
    b.box((-x / 2, x / 2), (-y / 2, y / 2), (0, h), paint, at=[put(at, turned(('z', turn)) if tilt is None else turned(('x', tilt[0]), ('y', tilt[1]), ('z', turn)))], w=.2, fine=1.4)
def rocket(b, a, e, r=.62, colour=OLIVE * 1.05, head=None, caps=True):
    """A launcher's tube from a to e, with rings at its ends; head: the colour of a rocket's tip, which makes it one."""
    l = np.linalg.norm(V(*e) - V(*a)); tip = [(l - 2.4, r), (l - 2.3, r * 1.18), (l - 1.5, r * 1.1), (l, 0)] if head is not None else [(l - .9, r), (l - .85, r * 1.3), (l, r * 1.3), (l, r * .8), (l - .5, 0)]
    def skin(c): metal(colour, 5, .1)(c); (c.lay(step(l - 2.5, l - 2.3, c.a), head) if head is not None else c.lay(step(r * .85, r * .7, np.hypot(c.b, c.c)) * (np.abs(c.LN[:, 0]) > .6), DARK * .6)); c.lay(band(l * .30, l * .36, c.a, .05) + band(l * .62, l * .68, c.a, .05), IRON * .75)
    b.round(([(0, 0), (.3, r * .8), (0, r * .8), (0, r * 1.3), (.8, r * 1.3), (.85, r)] if caps else [(0, 0), (0, r)]) + tip, along(a, e), skin, 9, w=.06, fine=1.2)
