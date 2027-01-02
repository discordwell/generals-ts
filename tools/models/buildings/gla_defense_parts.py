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
#   fading   makes both as calm and as pale as sand towards their rim
#   scar     paint for a slope that has burnt: one or two large soft burns
#   frozen   how much snow lies on trodden earth; any paint may say it itself, as `c.snow`
#   holed    any picture with holes on flat pieces: crumbs, nets, leaves
#   net      a camouflage net, a picture with holes, which hangs through between its poles and has a hem in the army's colour; it can be torn
#   net_cast its shadow, without a hole
#   ammo     a box of sheet steel with a lid, in the army's colour
#   rocket   a rocket or a launcher's tube that lies somewhere
import json, struct
from buildings.gla_parts import *

SACKS = [rgb(172, 166, 130), rgb(160, 156, 120), rgb(180, 172, 136), rgb(152, 150, 118), rgb(170, 160, 122)]                         # hemp, each another age
SAND = rgb(188, 154, 104)
LEAVES = [rgb(118, 122, 46), rgb(98, 108, 42), rgb(136, 126, 60), rgb(84, 84, 42)]                                                  # the cloth in a net


def lying(c, a, rule=toolbox.lying):
    """Where snow and sand come to lie: by the rule of the toolbox, or where a paint has said it itself, `c.snow`, from 0 to 1. Snow lies there as closed as it says, sand as a film of a third at most"""
    own = getattr(c, 'snow', None); return rule(c, a) if own is None else np.where(np.isnan(own), rule(c, a), np.clip(own, 0, 1))
toolbox.lying = lying


def rounder(path, times=2):
    """A path with its corners cut off twice, so that a wall runs in a bow"""
    P = flatly(path)
    for _ in range(times): P = np.r_[P[:1], np.stack([P[:-1] * .75 + P[1:] * .25, P[:-1] * .25 + P[1:] * .75], 1).reshape(-1, 2), P[-1:]]
    return P
def burnt_at(b, p):
    """How black it is at a place, 0 to 1"""
    return max([float(step(1.25, .45, np.linalg.norm(V(*p) - V(*q[:3])) / q[3])) for q in b.soot] or [0.])


# ---------------------------------------------------------------- sandbags
LONG = (.80, 1.16, .94, 1.30, 1.04, .88)                                 # how long each kind of sack is beside the others: no two that lie beside each other are alike
def sack(size, who):
    """One sandbag, its middle at 0, its length along X: 40 triangles, open below, where no one looks. It is limp: its ends hang down over those below, and it is full at one end and slack at the other"""
    l, d, h = size; g = np.random.default_rng(40 + who); a = np.radians((-34, 14, 60, 118, 164, 214)); round_ = lambda q: np.sign(q) * np.abs(q) ** .9; rows = []; slack = g.uniform(-.16, .16); off = g.uniform(-.10, .10)
    for x, wide, high in ((-.5, .52, .50), (-.33, .93, .92), (off, 1, 1), (.33, .93, .92), (.5, .52, .50)):
        k = 1 + slack * x * 2; y, z = round_(np.cos(a)) * d / 2 * wide * k, round_(np.sin(a)) * h / 2 * high * k; rows.append(np.c_[np.full(6, x * l), y + .07 * d * np.sin(3 * x + who), z - .30 * h * (2 * x) ** 2])
    sheets = soft(np.array(rows))
    for sh in sheets: sh.normal = unit(sh.normal + V(0, 0, .25))          # its light is softer than its form, and snow finds more hold
    return sheets
def hemp(size, tone, seed, burnt=0., low=0., top=False):
    """Coarse cloth, full of sand: it bulges softly, a little darker below and where two of them touch, with a crease or two and sewn up at one end"""
    l, d, h = size
    def paint(c):
        u, v = c.a / l * 2, (c.c + .30 * h * (c.a / l * 2) ** 2) / h * 2; c.lay(c.all, tone, .95); blotch(c, 1.07, .92, .5, seed); fold = cloud(np.c_[c.a * .5, c.c * 2.2, c.b * .5], 1., seed + 5, 2)
        c.col = c.col * (1 + .10 * step(.1, .9, v) - .40 * step(.10, -.85, v) - .30 * step(.74, 1.0, np.abs(u)) + .22 * (fold - .5) - .10 * band(.72, .78, u, .03) - .10 * low - .25 * top * step(.55, .95, c.N[:, 2]))[:, None]
        if burnt: n = cloud(c.L, .55, seed + 3, 3); c.lay(burnt * step(.72 - .5 * burnt, .86 - .5 * burnt, n + .1 * v), ASH * 1.1)
        c.bare = c.all * (.7 + .25 * burnt); c.snow = (.68 if top else .40) * step(.32, .62, c.N[:, 2]) * (1 - .9 * burnt)          # snow lies on the upper row, and a little on the shoulders of those below
    return paint
def sacks(b, path, rows, ground=None, size=(3.5, 3.0, 1.72), foot=1.35, seed=1, rake=.5, left=None, smooth=2, deep=.35, level=None, wave=.34):
    """A wall of sandbags along a path. rows: how many lie on each other, a number or f(t), t from 0 to 1 along it. ground: f(x, y), what it stands on. foot: so much wider the lowest row is. rake: so many bags each row is shorter than the one below it at both ends. left: f(x, y) -> how many rows are left there, where it has been hit. level: all rows begin at this height, and where the ground is higher they run into it. wave: so much its courses rise and sink: no row is straight, and each bag lies as those below it let it.
    All bags that lie alike, and are burnt alike, share one of a few pictures. `lay_sacks(b)` has to follow."""
    P = rounder(path, smooth); g = np.random.default_rng(seed); way = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; whole = way[-1]; l, d, h = size; up = h * .79; most = rows if callable(rows) else lambda t: rows; n = int(math.ceil(max(most(t) for t in np.linspace(0, 1, 40)))); kinds = b.__dict__.setdefault('sacked', {}); heave = lambda s, r: wave * min(r + .6, 3) / 3 * (2.2 * (float(cloud(np.array([[s * .11, seed * 3.1, r * .22]]), 1., 5, 2)[0]) - .5) * 1.6)
    for r in range(n):
        start, end = rake * r * l, whole - rake * r * l; who, room = [], 0.
        while room < end - start - .4 * l: k = int(g.integers(len(LONG))); k = (k + 1) % len(LONG) if who and who[-1] == k else k; who.append(k); room += LONG[k] * l * .90          # unlike bags, one after the other, until the row is full
        if not who: continue
        k = (end - start) / room; s = start
        for w in who:
            long = LONG[w] * l * .90 * k; s, mid = s + long, s + long / 2; t = mid / whole; x, y = (np.interp(mid, way, P[:, q]) for q in (0, 1)); e = V(*(np.interp(min(mid + 1, whole), way, P[:, q]) - np.interp(max(mid - 1, 0), way, P[:, q]) for q in (0, 1)))
            if r >= most(t) + .01 or left is not None and r >= left(x, y) + g.uniform(-.5, .5): continue
            z = ((ground(x, y) if ground else 0) if level is None else level) - deep + (r + .5) * up + heave(mid, r)
            if level is not None and z + up / 2 < ground(x, y) - .2: continue
            top = r + 1 >= most(t); wide = foot + (1 - foot) * r / max(n - 1, 1); j = g.uniform(-1, 1, 6); lean = math.degrees(math.atan2(heave(mid + 1, r) - heave(mid - 1, r), 2)); out = V(-e[1], e[0]) / np.hypot(*e) * .26 * j[5]
            M = put((x + out[0], y + out[1], z), turned(('x', 7 * j[2]), ('y', -lean + (9 if top else 6) * j[3]), ('z', math.degrees(math.atan2(e[1], e[0])) + (12 if top else 7) * j[4]))) @ np.diag([k * 1.03, wide * (1 + .09 * j[0]), 1 + .10 * j[1], 1]); char = int(round(2 * burnt_at(b, (x, y, z)))); kinds.setdefault(((0 if r == 0 else 2 if top else 1, w, char), size), []).append(M)
def lay_sacks(b):
    """Once, when all `sacks` and `loose` are said: each kind of bag with all its places"""
    for ((row, who, char), size), places in sorted(b.__dict__.pop('sacked', {}).items(), key=lambda q: q[0]): one = (size[0] * LONG[who], *size[1:]); b.add(sack(one, who), hemp(one, SACKS[(2 * who + row) % len(SACKS)], 7 * who + row, char / 2, row == 0, row == 2), places, fine=1.25)
def loose(b, places, ground=None, size=(3.5, 3.0, 1.72), seed=5, flat=.62):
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
def soil(base=SAND, seed=4, crack=.70, stones=.5, more=None, calm=1.):
    """Dry earth out of a deep hole: crumbs and grain, a few deep cracks, each of another width, which end somewhere, fine ones that branch off them, and pale stones. Darker and finer towards its foot, where the dust of the map lies on it. more: f(c), painted over it. calm: how strong its grain and its spots are, 1 as on a heap just dug."""
    def paint(c):
        P, at = c.P, unrolled(c.P); n = lambda size, k, deep=2: cloud(P, size, seed + k, deep); c.lay(c.all, base, .95); blotch(c, 1 + .10 * calm, 1 - .10 * calm, .10, seed); blotch(c, 1 + .07 * calm, 1 - .08 * calm, .33, seed + 2); up = c.N[:, 2]; loose_ = step(.36, .56, n(.15, 30))          # where it is loose there are crumbs, elsewhere it is baked and has cracks
        c.col = c.col * (1 + calm * (.95 * (n(2.6, 5, 2) - .5) + .34 * (n(1.1, 33) - .5) + .22 * (n(.5, 31) - .5)) - .04 * step(.9, .6, up))[:, None]; wild = np.stack([n(1.1, k) - .5 for k in (41, 42)], -1)
        for size, k, tone, dark in ((1.7, 40, .30, .16), (.95, 43, .30, .10)): gap, who = gaps(at + .9 * size * wild, size, seed + k); c.col = c.col * (1 + calm * (.35 + .65 * loose_) * (tone * (who - .5) - dark * step(.22, .02, gap) * (who > .35)))[:, None]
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
        def skin(c, i=i): c.lay(c.all, (base * .92, base * .99, base * 1.05, mix(base, CHAR, .6))[i], .95); c.col = c.col * (1 + .5 * (cloud(c.L, 3.1, seed + i, 3) - .5) + .12 * step(.1, .35, c.c))[:, None]; c.lies += .2 * (c.N[:, 2] > .5)
        b.add(soft(np.concatenate([net, net[:, :1]], 1)), skin, q, fine=1.6)

def fading(c, rim):
    """Towards its rim, f(angle) -> radius, strewn earth gets as calm and as pale as the sand on which it ends: nothing darker than that lies like a plate on the map"""
    far = step(.60, .88, np.hypot(c.x, c.y) / rim(np.arctan2(c.y, c.x))) * step(3.5, 1.6, c.z); c.col = mix(c.col, SAND * V(.95, .91, .84) * (1 + .22 * (cloud(c.P, .9, 51, 2) - .5))[:, None], .25 * far); c.lies += .2 * far; c.glow = c.glow + c.col * NIGHTLY * far[:, None]
def frozen(c, much=.62):
    """How much snow lies on trodden earth: in soft patches, and the earth shows between them. Quite white it was a plate on the map"""
    return .10 + much * step(.40, .64, .6 * cloud(c.P, .13, 61, 2) + .4 * cloud(c.P, .5, 62, 2))
def swept(c, k): c.snow = c.snow * (1 - .8 * k)                          # k: how much of it has burnt there
def scar(c, burns, seed=7):
    """One or two large burns on a slope, each from where it began to where it is lost: (x, y, radius there, x, y, radius here). Black and broken open in the middle, then brown, and it fades out softly. Nothing lies on it: sand and snow come in patches, and with those a burnt hill looks like a camouflage cloth"""
    k = np.zeros(len(c.x)); rough = .95 * (cloud(c.P, .12, seed, 2) - .5) + .40 * (cloud(c.P, .45, seed + 1, 2) - .5)
    for x, y, r, u, v, e in burns:
        d = V(u - x, v - y); t = np.clip(((c.x - x) * d[0] + (c.y - y) * d[1]) / max(d @ d, 1e-6), 0, 1); far = np.hypot(c.x - x - t * d[0], c.y - y - t * d[1]) / (r + (e - r) * t); k = np.maximum(k, (1 - .62 * t ** 1.3) * step(1.35, .15, far + rough))
    core = step(.38, .90, k); c.col = c.col * (1 - .66 * step(0, .70, k))[:, None] * (1 - np.outer(k, (0, .05, .09))); c.lay(.90 * core, ASH * V(1, .92, .82) * (.35 + .75 * cloud(c.P, 1.1, seed + 2, 2))[:, None]); c.col = c.col * (1 + step(.1, .5, k) * (1.5 * (cloud(c.P * (1, 1, 1.6), .75, seed + 12, 3) - .5)))[:, None]
    clod, who = gaps(c.P[:, :2] + .8 * np.stack([cloud(c.P, .6, seed + j, 2) - .5 for j in (3, 4)], -1), 1.7, seed + 5); c.lay(.55 * step(.75, 1., k) * (who > .74) * step(.10, .34, clod), SAND * .50); c.lies -= 1.3 * step(.06, .30, k); c.snow = c.snow * step(.34, .06, k); c.bare = np.maximum(c.bare, .6 * k); return k          # in its middle lumps of raw earth lie open in the black
def cinders(c, spots, seed=7, flecks=.45):
    """`ashes` for what is not level: on a slope lies no scrap, there the earth is burnt black in crumbs, with the raw earth between them"""
    steep = step(.93, .80, c.N[:, 2]); was = c.col.copy(); k = ashes(c, spots, seed, flecks); way = np.arctan2(c.y, c.x + 4) * 15; raw = step(.50, .66, cloud(np.c_[way, c.z * .8, way * 0], 1.0, seed + 31, 3)); black = ASH * (.55 + .8 * cloud(c.P, 1.9, seed + 32, 2))[:, None]; c.col = mix(c.col, mix(was, mix(black, was * .9, raw), .95 * k), steep); c.bare = c.all * .55; return k
def slide(b, at, r, high, n=10, seed=1, base=SAND):
    """Earth that has slid down and lies in a heap, with clods in it. r: one number, or (along x, along y)"""
    b.heap(at, r, high, soil(base * .84, seed, .2, 1.), seed, 14); litter(b, at, r, n, (.9, 2.6), (base * .58, base * .80, mix(base, CHAR, .7)), high, seed + 3, thick=.75)
def apron(b, paint, half, rim, inner, z=(1.35, 1.1), pieces=12, n=768, seed=6, low=lambda a: 0 * a, closed=.84, ends=1.12, pale=SAND * V(.93, .89, .80)):
    """Earth strewn round what `earth` has thrown up. It is closed as far as `closed` of `rim`, f(angle) -> radius; from there on it comes apart into crumbs, fewer and smaller the further out, each by itself, until at `ends` the map is free; and the further out, the more it is as pale as sand. half: half the side of its picture; inner: how far from the middle it begins, below the other; z: how high it lies there and at its end; low: f(angle), how much of that is taken away, where units walk over it. The map rises and falls by steps of .625 even where the game has made it level, so below .7 it comes through."""
    q = ((np.arange(n) + .5) / n * 2 - 1) * half; X, Y = np.meshgrid(q, q); P = np.c_[X.ravel(), Y.ravel(), np.full(n * n, z[1])]; c = toolbox.Canvas(np.eye(4), P, np.broadcast_to(up_, P.shape).copy(), np.full(n * n, 9.)); paint(c); far = np.hypot(c.x, c.y) / rim(np.arctan2(c.y, c.x)) + .24 * (cloud(P, .20, seed, 2) - .5); there = step(closed + .01, closed - .03, far); grain = c.all * 0
    for size, k, from_, most in ((1.0, 0, closed - .02, ends - .12), (.70, 3, closed, ends - .04), (.50, 5, closed + .02, ends)):          # crumbs of three sizes: the larger ones end first
        gap, who = gaps(P[:, :2] + .8 * size * (np.stack([cloud(P, 1.2 / size, seed + k + j, 2) for j in (11, 12)], -1) - .5), size, seed + k); t = np.clip((far - from_) / (most - from_), 0, 1); on = (who > .12 + .89 * t ** .72) * step(size * (.04 + .15 * t), size * (.10 + .17 * t), gap); there = np.maximum(there, on); grain = np.where(on > .5, who, grain)
    c.col = mix(c.col, pale * (.90 + .20 * grain)[:, None], .75 * step(closed - .06, closed + .12, far)); col = toolbox.light(b, c, np.full(n * n, .96)); picture = np.dstack([col.reshape(n, n, 3), there.reshape(n, n)]); pieces_ = []
    for i in range(pieces):
        a = np.array([i, i + 1]) * 2 * np.pi / pieces; u = np.stack([np.cos(a), np.sin(a)], 1); r = np.ravel(rim(a)) * (ends + .03) / math.cos(np.pi / pieces); at = np.stack([np.c_[u * inner, z[0] - low(a)], np.c_[np.clip(u * r[:, None], -half * .995, half * .995), z[1] - low(a)]]); pieces_.append((at, np.broadcast_to(up_, at.shape), (at[..., :2] + half) / (2 * half)))
    snow = getattr(c, 'snow', None); holed(b, picture, pieces_, (frozen(c) if snow is None else snow).reshape(n, n))


# ---------------------------------------------------------------- what has holes
def finished(path, much, facts):
    """The file once more, with two things that the toolbox does not write for what has holes. By night it gets `much` of its own colour: the drawing lights the map's own ground more then than anything that stands on it, and strewn earth lay there as a dark plate. And `facts`, a small picture, says how much snow lies on it, red, and how rough it is, green"""
    q = open(path, 'rb').read(); n = struct.unpack('<I', q[12:16])[0]; J, out = json.loads(q[20:20 + n]), bytearray(q[28 + n:]); kind, a = toolbox.men.webp(facts, 90); J['bufferViews'].append(dict(buffer=0, byteOffset=len(out), byteLength=len(a))); out.extend(a); out.extend(bytes(-len(out) % 4)); J['buffers'][0]['byteLength'] = len(out)
    J['images'].append(dict(mimeType=kind, bufferView=len(J['bufferViews']) - 1)); J['textures'].append(dict(extensions=dict(EXT_texture_webp=dict(source=len(J['images']) - 1))))
    for m in J['materials']:
        if m['name'] == 'wire': m['pbrMetallicRoughness'] |= dict(metallicRoughnessTexture=dict(index=len(J['textures']) - 1), roughnessFactor=1); m |= dict(emissiveTexture=m['pbrMetallicRoughness']['baseColorTexture'], emissiveFactor=much)
    text = json.dumps(J, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, len(text) + len(out) + 28) + struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(out), b'BIN\0') + bytes(out))
NIGHTLY = V(.115, .095, .09)                                              # so much of its own colour it gets by night
def holed(b, picture, pieces, snow=1.):
    """Four-cornered pieces that show a picture with holes: (rows of points, which go up with v; red, green, blue, alpha), and for each piece its places, normals, (u, v), all (2, 2, ..). snow: how much of it stays on them, one number or one for each point. No sand of the map's lies there, and they throw no shadow. All such pictures of a building come side by side into the one that the toolbox has for the wire of fences, when its file is written."""
    if not hasattr(b, 'holed'): b.holed = []; write = toolbox.write; toolbox.write = lambda path, *k: (lambda facts: (write(path, *k), finished(path, NIGHTLY.tolist(), facts)))(side_by_side(b))
    b.holed.append((picture, pieces, snow))
def side_by_side(b):
    W, H = sum(q[0].shape[1] for q in b.holed), max(q[0].shape[0] for q in b.holed); sheet, facts, x = np.zeros((H, W, 4)), np.zeros((H // 8, W // 8, 3)) + V(0, .7, 0), 0
    for q, pieces, snow in b.holed: h, w = q.shape[:2]; sheet[:h, x:x + w] = q; sheet[h:, x:x + w, :3] = q[..., :3].mean((0, 1)); facts[:h // 8, x // 8:(x + w) // 8, 0] = np.broadcast_to(snow, (h, w)).reshape(h // 8, 8, w // 8, 8).mean((1, 3)); at, no, uv = (np.stack(k) for k in zip(*pieces)); b.wires.append(('body', at, no, np.clip(uv, .5 / w, 1 - .5 / w) * (w / W, h / H) + (x / W, 0))); x += w
    toolbox.wire = lambda: sheet; return facts
def cloth(U, V_, side, seed, open_, size=1.25):
    """Strips and leaves knotted into a net, for each place of it: above 0 where there is cloth, and a chance for each leaf. open_: how much is hole, one number or one for each place. They are small and lie evenly, so that what stands below is seen whole"""
    q = np.c_[U.ravel(), V_.ravel()] * side; P = np.c_[q, q[:, :1] * 0]; bent = q + np.stack([cloud(P, .55, seed + k, 2) - .5 for k in (3, 4)], -1) * 1.7; joint, who = gaps(bent * (1, 1.25), size, seed); wide = np.ravel(open_) * np.ones(len(q)); clump = .16 * (cloud(P, .30, seed + 9, 2) - .5)
    f = np.where(who > wide + clump, np.minimum(joint, .3) + .02, -.02 - np.minimum(joint, .3)); return f.reshape(U.shape), who.reshape(U.shape)
def net(b, lay, side=32.4, hem=1.35, seed=2, torn=None, burnt=0., colours=LEAVES, rim=None, open_=.50, n=13, dots=512, bright=1.):
    """A square net. lay(u, v) -> its places (x, y, z), u and v from 0 to 1. hem: how wide the strip of the army's colour is that is sewn round it. torn(u, v): above 0 where it is still there. rim(t): the same along the hem, t from 0 to 4 round it. open_: how much of it is hole, a number or f(u, v). n: so many pieces on each side; dots: points of its picture"""
    q = (np.arange(dots) + .5) / dots; U, W = np.meshgrid(q, q); P = lay(U.ravel(), W.ravel()); f, who = cloth(U, W, side, seed, open_(U, W) if callable(open_) else open_)
    if torn: f = np.minimum(f, np.asarray(torn(U, W)).reshape(U.shape) * .5)
    flat = np.c_[U.ravel() * side, W.ravel() * side, U.ravel() * 0]; k = (.70 * cloud(flat, .17, seed + 1, 2) + .30 * who.ravel()); col = np.array(colours)[np.digitize(k, (.43, .53, .60))] * (.80 + .42 * cloud(flat, 1.4, seed + 7, 2))[:, None] * (.86 + .28 * who.ravel())[:, None]
    if burnt: m = (burnt * step(.36, .52, cloud(flat, .20, seed + 9, 3)))[:, None]; col = col * (1 - m) + m * ASH * .8
    e = .004; norm = lambda q: (lambda w: w * np.where(w[:, 2:] < 0, -1, 1))(unit(np.cross(lay(q[:, 0] + e, q[:, 1]) - lay(q[:, 0] - e, q[:, 1]), lay(q[:, 0], q[:, 1] + e) - lay(q[:, 0], q[:, 1] - e)))); picture = np.dstack([np.clip(col * bright, 0, 1).reshape(dots, dots, 3), step(-.04, .05, f)])
    at = np.stack(np.meshgrid(np.linspace(.006, .994, n + 1), np.linspace(.006, .994, n + 1)), -1); places, no = lay(at[..., 0].ravel(), at[..., 1].ravel()).reshape(n + 1, n + 1, 3), norm(at.reshape(-1, 2)).reshape(n + 1, n + 1, 3); holed(b, picture, [(places[i:i + 2, j:j + 2], no[i:i + 2, j:j + 2], at[i:i + 2, j:j + 2]) for i in range(n) for j in range(n)], .22)
    # Its hem: a strip along each side, which hangs down a little outside
    m = 17; t = np.linspace(0, 1, m); w = hem / side; place = lambda q: lay(q[:, 0], q[:, 1])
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
OLD = rgb(138, 118, 92)                                                  # the wood of crates that have stood outside for years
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
