# What happens to the houses of Central Asia: snow lies on them, soldiers move in, they are hit, burn out and come down. On top of stan_parts.py; whoever draws a house of this town may use it.
#   Home(house, coat, state, ..)    a house in one of six states: whole, damaged, ruin, rubble, and held and held_damaged, with soldiers inside: then b.held, and b.state says whole or damaged as ever
#   b.fires = [..]                  before the first wall: where it has burnt (`burnt`)
#   raise_(b, [block(..), ..])      walls and flat roofs, hale or broken; a block with `left` has burnt out: its walls stand so high, crumbled above, its windows are holes, `bed` is the floor of what has come down inside
#   gives(b, ..)                    the whole house sinks, leans and folds
#   settle(b, ..)                   the last word in every house: soot, snow, no sand, the colour of its light by night (lamp)
#   awning(b, ..)                   as of stan_parts; where it has burnt the cloth is torn and sooty on bent irons
#   stumps, pebbled, chillers, toothed   burnt ends of columns, fields of small loose stones, air conditioners with grilles, corners bound by stones
from houses.stan_parts import *
from buildings import kit as toolbox
from houses import stan_parts

BOARDS, CHAR, BURNT, EARTH = rgb(178, 128, 62), rgb(38, 34, 31), rgb(84, 64, 48), rgb(112, 84, 58)
plain = lambda state: {'held': 'whole', 'held_damaged': 'damaged'}.get(state, state)
class Home(House):
    def __init__(b, house, coat, state, *a, **k):
        super().__init__(house, coat, plain(state), *a, **k); b.held, b.fires, b.folds, b.blown, b.scars, b.stiff, b.wind = state.startswith('held'), [], [], [], [], [], (.55, .83)
        b.replaces = [q for q in b.replaces if b.state in ('ruin', 'rubble') or q.endswith('g') == b.held]


# ---------------------------------------------------------------- stones, roofs and windows that several have
def rugged(base, size=(3.1, 1.95), seed=3, rough=.34, joint=.5, odd=None, share_=.16):
    """A wall of rough-hewn stones: no two alike in tone, each pale above and dark below, in uneven dark joints. odd: the colour of a few that stand out, share_: how many"""
    def paint(c):
        flat_ = np.abs(c.N[:, 2]) < .5; n = cloud(c.P, .5, seed + 3, 2) - .5; s = c.z + .5 * n; row = np.floor(s / size[1]); t = c.t + size[0] * .5 * (row % 2) + 1.1 * (men.noise(np.c_[row, row * 0, row * 0] * 1., 1.37, seed + 5) - .5) + .6 * n; k = np.floor(t / size[0]); tone = chance(k, row, np.floor(c.N[:, 0] * 2 + .5) + 3 * np.floor(c.N[:, 1] * 2 + .5), seed=seed); u, v = np.abs(t / size[0] % 1 - .5) * size[0], s / size[1] % 1
        c.lay(c.all, base, .95); blotch(c, 1.08, .88, .05, seed); c.col = c.col * (1 + flat_ * (2 * rough * (tone - .5) + .16 * (v - .5)))[:, None]; odd is not None and c.lay(.8 * flat_ * (tone < share_), V(*odd) * (.85 + 1.5 * tone)[:, None]); gap = np.maximum(step(size[0] / 2 - .3, size[0] / 2 - .05, u), step(.5 - .17 / size[1] * 1.6, .5 - .02, np.abs(v - .5))); c.lay(joint * flat_ * gap, V(*base) * .4)
    return paint
def scaled(c, t, s, base, seed=4, line=rgb(30, 38, 34), pale=rgb(150, 156, 132), much=.62, rough=.6, wide=.09):
    """Plates with round ends, row over row, each of its own tone; the lower edge of each throws a dark line. t, s: for each point how many plates along and how many rows up it lies"""
    best, tone, edge = np.full(len(t), -9.), np.zeros(len(t)), np.zeros(len(t))
    for k in (1, 0):                                                     # the row above lies over this one: a point belongs to the upper of two whose round end still reaches it
        row = np.floor(s) + k; u = t + .5 * (row % 2); mid = np.floor(u) + .5; d = np.hypot((u - mid) * 1.02, np.minimum(s - row, 0) * 1.1) - .51; new = ((s - row > 0) | (d < 0)) & (best < row); best = np.where(new, row, best); tone = np.where(new, men.noise(np.c_[mid * 1.3, row, row * 0], 1.37, seed), tone); edge = np.where(new, np.exp(-(np.maximum(-d, 0) / wide) ** 2) * (s - row <= 0), edge)
    c.lay(c.all, base, rough); blotch(c, 1.14, .82, .12, seed); c.col = c.col * (1 - much / 2 + much * tone)[:, None]; c.lay(.35 * step(.72, .8, tone), pale); c.lay(.8 * edge, line)
@functools.cache
def tracery(wide, tall, kind, stone_=(.78, .72, .6), glass_=(.34, .3, .24), lights=3, rows=3.2):
    """A great window under a round arch: lights with round heads side by side, a lattice in them, over all a ring"""
    pale, pane = V(*stone_), V(*glass_); inner = niche(wide, tall, 'dark' if kind == 'lit' else kind, tuple(pane * .5), tuple(pale), True, .5, False)
    def paint(c, u, v):
        inner(c, u, v); r = wide / 2 - .42; x = u - wide / 2; y = v - (tall - .42) + r; inside = step(.05, -.05, np.maximum(np.where(y > 0, np.hypot(x, y) - r, np.abs(x) - r), .6 - v)); w = 2 * r / lights; a = (x + r) % w - w / 2; head = tall - .42 - r * .75; h = np.where(v > head - w / 2, np.hypot(a, np.minimum(v - head + w / 2, 9)), np.abs(a)); low = v < head + .1; frame = np.where(low, step(w / 2 - .42, w / 2 - .26, h), step(.42, .26, np.abs(np.hypot(x, v - head - r * .36) - r * .3))) ; bars = step(.15, .07, np.minimum(np.abs(v % rows - rows / 2), np.abs(a))) * low
        if kind != 'out': c.lay(inside * .75, mix(pane * .55, pane * 1.25, step(0, tall, v))); c.lay(inside * np.maximum(frame, .8 * bars), pale * .92); c.lay(.5 * inside * np.exp(-np.maximum(np.where(y > 0, r - np.hypot(x, y), r - np.abs(x)), 0) / .7), DARK)
        else: c.lay(inside * frame * step(.35, .6, cloud(c.P, .3, 9, 2)), pale * .45)
        if kind == 'lit': c.glow = c.glow + EVENING * (inside * (1 - np.maximum(frame, bars)) * .85)[:, None]
    return paint


# ---------------------------------------------------------------- walls that crumble
class Crumbled(list):
    """The `bites` of a wall that is not bitten: it has lost its upper stones, in steps. Of its own, as of any bites, (x, y, radius, height): there it slopes down to that height. size: of its stones; rough: how uneven it is where there is no bite, 0: hale; sag: f(x, y), so much lower it is there. ragged: no steps but an uneven line, as where a whole house has come down; so are all with stones of more than 3: steps of that size are battlements."""
    def __init__(q, bites=(), size=1.5, rough=1., sag=None, ragged=None): super().__init__(bites); q.ragged = size > 3 if ragged is None else ragged; q.size, q.rough, q.sag = size * (.62 if size > 3 else 1), rough, sag
def still(o, p):
    """How high such a wall still is at these places"""
    q, flat, near = o.bites, np.c_[p, p[:, :1] * 0], np.zeros(len(p)); h = np.full(len(p), float(o.z1)) - (0 if q.sag is None else np.array([q.sag(*a) for a in p]))
    for x, y, r, least, *_ in q: d = np.linalg.norm(p - (x, y), axis=1) / r; h = np.minimum(h, least + (o.z1 - least) * np.clip((d - .25) / .75, 0, 1) ** .8); near = np.maximum(near, step(1.2, .9, d))
    return np.clip(h + np.maximum(q.rough, near) * (4.2 * (cloud(flat, .12, o.seed, 2) - .5) - 1.5 * men.noise(flat * 1., 1.7, o.seed + 3) + .3), o.z0 + .4, o.z1)
def courses(o, i):
    """The steps of its side i: where each begins, and how high it is"""
    rows = o.__dict__.setdefault('rows', {})
    if i not in rows:
        q, L = o.bites, o.long[i]; g = np.random.default_rng(o.seed * 17 + i); cuts = np.cumsum(np.r_[0, q.size * g.uniform(.55, 1.5, int(L / q.size * 2) + 2)]); cuts = np.r_[0, cuts[(cuts > 0) & (cuts < L - .5 * q.size)], L]; mid = (cuts[1:] + cuts[:-1]) / 2; mid[0], mid[-1] = 0, L
        if q.ragged: rows[i] = cuts, np.minimum(still(o, o.P[i] + o.d[i] * cuts[:, None]) + np.r_[0, g.uniform(-.3, .3, len(cuts) - 2), 0] * q.size, o.z1); return rows[i]
        s = .5 * q.size; h = np.minimum(np.round(still(o, o.P[i] + o.d[i] * mid[:, None]) / s) * s, o.z1); new = np.r_[True, np.abs(np.diff(h)) > .01]; rows[i] = cuts[:-1][new], h[new]
    return rows[i]
hale_columns, hale_top = toolbox.Outline.columns, toolbox.Outline.top
def height_at(o, i, u):
    if not isinstance(o.bites, Crumbled): return hale_top(o, i, u)
    start, h = courses(o, i)
    if o.bites.ragged: return np.interp(np.atleast_1d(u), start, h)
    return h[np.clip(np.searchsorted(start, np.atleast_1d(u), 'right') - 1, 0, len(h) - 1)]
def steps_of(o, i, a, b):
    if not isinstance(o.bites, Crumbled): return hale_columns(o, i, a, b)
    L = o.long[i]; s = courses(o, i)[0][1:]; s = s[(s > a + .4) & (s < L - b - .4)]
    if o.bites.ragged: u = np.unique(np.r_[a, s, L - b]); return u, height_at(o, i, u)
    u = np.unique(np.r_[a, s - .06, s + .06, L - b]); return u, height_at(o, i, u)
toolbox.Outline.top, toolbox.Outline.columns = height_at, steps_of
def edged(paint, o, soft=3.):
    """A wall's paint, dark and brown where it has broken off: no pale line runs along a break"""
    def skin(c):
        paint(c); q, far, high = c.P[:, :2], np.full(len(c.P), 1e9), np.full(len(c.P), 99.)
        for i in range(o.n): rel = q - o.P[i]; u = rel @ o.d[i]; off = np.abs(rel @ o.inn[i]) + np.maximum(-u, 0) + np.maximum(u - o.long[i], 0); near = off < far; high[near] = height_at(o, i, np.clip(u[near], 0, o.long[i])); far = np.minimum(far, off)
        gone = np.max([step(.3, 1.2, o.z1 - high), high * 0 + float(getattr(o.bites, 'rough', 0) > 0), *[step(1.55, 1.25, np.hypot(c.x - x, c.y - y) / r) for x, y, r, *_ in o.bites]], axis=0); under = high - c.z + 3. * (cloud(c.P, .45, 5, 2) - .5); flat = c.N[:, 2] > .5; c.lay(gone * .62 * step(soft, .2, under), BURNT * .8); c.lay(gone * .94 * flat, mix(BURNT * .7, CHAR * .8, .35 + .6 * cloud(c.P, .5, 9, 2))); c.lies -= .5 * gone * flat
    return skin
class Gap(Hole):
    """A window that has burnt out: a real hole in the wall, its corners eaten. fill: which of three shapes"""
def gap_loop(o, slope):
    if not isinstance(o, Gap): return any_loop(o, slope)
    a, h, g = o.wide / 2, o.high - o.low, np.random.default_rng(7 + int(o.fill)); q = [(-a, 0), (a * .2, .3), (a, 0), (a, h * .6), (a * .72, h * .93), (0, h), (-a * .8, h * .9), (-a, h * .5)] if o.arch else [(-a, 0), (a * .3, .25), (a, 0), (a, h * .55), (a * .95, h), (-a * .1, h * .96), (-a, h)]
    return flatly(np.array(q) + g.uniform(-.3, .3, (len(q), 2))) * (1, slope)
any_loop = toolbox.o_loop; toolbox.o_loop = gap_loop
def gaps(plan, spots, wide, tall, round_=False):
    """Burnt-out windows in walls round `plan`. spots: matrices as `wall_spots` gives them"""
    P, out = flatly(plan), []
    for k, M in enumerate(spots):
        for i, (a, e) in enumerate(zip(P, np.roll(P, -1, 0))):
            L = np.linalg.norm(e - a); d = (e - a) / L; away, rel = V(d[1], -d[0]), M[:2, 3] - a
            if away @ -M[:2, 1] > .9 and abs(rel @ away) < .6 and wide / 2 + .8 < rel @ d < L - wide / 2 - .8: out.append(Gap(i, rel @ d, wide, M[2, 3], M[2, 3] + tall, wide / 2 if round_ else 0., None, 0., k % 3)); break
    return out


# ---------------------------------------------------------------- houses out of blocks
def block(plan, top, **k):
    """As of stan_parts. sizes: (size, rough) of the stones along a break; tears: outlines of holes in the roof, each of its own shape; sag: f(x, y), how much lower the burnt-out walls are there; bed: (height, how uneven, slope along X, along Y) of the floor of rubble inside, ground: its colour; fires of one's own say `b.fires`."""
    return types.SimpleNamespace(**(dict(plan=[tuple(map(float, q)) for q in plan], top=top, low=-.5, deep=1.3, rim=.7, skirt=1., coat=None, edge=None, cover=None, trim=None, openings=(), bites=(), tears=(), left=None, sag=None, sizes=(1.5, 1.), bed=None, ground=None, slabs=2, floors=(), fine=.6, seed=3, casts=True, roofed=True, below=7.) | k))
def falls(o, z, top_):
    """Where a broken wall is lower than z: the bites as circles of that size"""
    return [(x, y, r * (.25 + .75 * (max(z - h, 0) / max(top_ - h, 1e-6)) ** 1.25)) for x, y, r, h, *_ in o.bites if h < z - .2]
def deck(b, o, seed):
    """A flat roof and its parapet, which crumbles at the bites; the field ends where the wall below is gone"""
    z, edge = o.top - o.deep, o.edge if o.edge is not None else o.coat; out = inside_(o.plan, -.25); bites = Crumbled([(x, y, r * 1.1, max(h, z - o.skirt)) for x, y, r, h, *_ in o.bites], o.sizes[0], 0); gone = falls(o, z - o.skirt + .2, o.top); paths = toolbox.runs(out, [(x, y, r * 1.1) for x, y, r in gone]) if gone else None
    for path in [out] if paths is None else paths:
        high = (z - o.skirt, z + o.deep); line = toolbox.Outline(path, high, paths is None, 0., bites, seed); b.walls(path, high, o.rim + .25, closed=paths is None, bites=bites if o.bites else (), low=z, paint=edged(b.painter(edge), line, 1.5) if o.bites else edge, seed=seed, fine=.55)
    low = falls(o, z, o.top); field = bitten(inside_(o.plan, o.rim * .6), [(x, y, r) for x, y, r in low], seed) if low else inside_(o.plan, o.rim * .6); M = put((0, 0, z)); holes, burnt_in = [flatly(q) for q in o.tears if not b.held], [flatly(q) for q in o.tears if b.held]          # through a real hole one would see the strip of colour that soldiers bring
    b.add([panel(M, field, holes)] + [rim(M, h, .8, False) for h in holes] + ([rim(M, field, 1.)] if low else []), torn_field(b.painter(o.cover), holes), fine=.55)
    if low or holes: b.floor(inside_(o.plan, 1.1), z - o.below, lambda c: cinders(c, BURNT * .8), fine=.35)
    for q in holes: ribs(b, q, z - .9)
    for q in burnt_in: burst_in(b, put((*q.mean(0), z)), q - q.mean(0), 3, BURNT * 1.1)
def torn_field(paint, holes):
    """Round a tear the roof is black, and its edge a brown line"""
    far = ways(holes) if holes else None
    def skin(c):
        paint(c)
        if far is not None: d = far(c.P[:, :2]); n = cloud(c.P, .5, 3, 3); c.lay(.85 * step(3.4, .6, d + 5 * (n - .5)), CHAR); c.lay(.6 * step(.7, .2, d + .8 * (n - .5)), BURNT); c.lies -= .6 * step(3., .8, d + 4 * (n - .5))
    return skin
def ribs(b, hole, z, r=.3, colour=rgb(70, 54, 42)):
    """Charred joists in a hole of a roof, two of them snapped"""
    lo, hi = hole.min(0), hole.max(0); k = int((hi - lo).argmin()); at, l = np.linspace(lo[1 - k], hi[1 - k], 5)[1:-1], hi[k] - lo[k]; g = np.random.default_rng(int(abs(lo[0] * 7) + l)); e = lambda t, u, h: (u, t, h) if k == 1 else (t, u, h)
    for i, u in enumerate(at): b.rods([(e(lo[k] - .8, u, z), e(hi[k] + .8, u, z)) if i == 1 else (e(lo[k] - .8, u, z), e(lo[k] + l * g.uniform(.45, .8), u + g.uniform(-1, 1), z - g.uniform(2, 5)))], r, colour, 4)
def burst_in(b, M, outline, sticks=5, pale=None, seed=3):
    """A hole in a roof that is no flat field: black inside, its edge torn up, broken laths across it. M: a matrix that lies on the roof, Z away from it; outline: round its middle"""
    q, g = flatly(outline), np.random.default_rng(seed); far = ways([q]); b.add([panel(M @ put((0, 0, .12)), q)], lambda c: (c.lay(c.all, CHAR * .55, .95), blotch(c, 1.7, .7, .4, 5), c.lay(.75 * step(1.1, .3, c.edge + 1.1 * (cloud(c.P, .8, 4, 2) - .5)), BURNT), c.__dict__.update(lies=c.lies - 1)), fine=.7); lo, hi = q.min(0), q.max(0); k = int((hi - lo).argmin()); laths = pale if pale is not None else BURNT * 1.3
    for i, u in enumerate(np.linspace(lo[1 - k], hi[1 - k], sticks + 2)[1:-1]):
        l, h, far_side = (hi - lo)[k] * g.uniform(.3, .85), g.uniform(-.2, 1.2), g.uniform() < .4; u += g.uniform(-.35, .35) * (hi - lo)[1 - k] / sticks; w = g.uniform(.18, .36); p, q_ = (hi[k] + .3, hi[k] - l) if far_side else (lo[k] - .3, lo[k] + l); v = u + g.uniform(-.34, .34) * l; a, e = ((u, p, .15), (v, q_, h)) if k == 1 else ((p, u, .15), (q_, v, h)); b.bar(a, e, [(-w, 0), (w, 0), (w, .3), (-w, .3)], laths, at=M, w=0)
def cinders(c, base=EARTH, seed=3, pale=.5):
    """What has burnt and come down, seen from above: brown earth and black ash full of broken pieces"""
    c.lay(c.all, base, .95); blotch(c, 1.24, .66, .09, seed, .9); blotch(c, 1.25, .7, .5, seed + 1, .8); n = .5 * cloud(c.P * V(.5, 1, 1), .16, seed + 5, 3) + .5 * cloud(c.P, .5, seed + 6, 2); c.lay(.72 * step(.46, .66, n), CHAR)
    for size, part in ((2.3, .42), (1.1, .3)): joint, who = toolbox.splinters(c, size, seed + int(size * 7)); there = (who > 1 - part) * 1.; c.col = c.col * (1 - .3 * there * joint)[:, None]; c.lay(.6 * pale * there * step(.6, .2, joint) * (c.N[:, 2] > .3), (base * 1.1 + .05) * (.55 + .9 * (who - 1 + part) / part)[:, None])
    c.lies -= .85                                                       # warm and black still: in snow it stays what it is, or the house is an empty white frame
def bed(b, plan, z, high=2.6, along_x=0., along_y=0., seed=1, base=EARTH * .85, pieces=8, slabs=2, flags=None, bites=()):
    """The floor inside a burnt-out house: all that has come down, from wall to wall, uneven and higher along the walls, with stones and pieces of its roof on it. Where the wall is lower (bites) it slopes down to the break. flags: paints of the pieces. Out: f(x, y), how high it lies"""
    q = flatly(plan); (x0, y0), (x1, y1) = q.min(0) + .6, q.max(0) - .6; w, d, mx, my = (x1 - x0) / 2, (y1 - y0) / 2, (x0 + x1) / 2, (y0 + y1) / 2; g = np.random.default_rng(seed); n, m = (int(np.clip(s / 1.9, 4, 9)) for s in (w, d))
    def over(x, y):
        x, y = np.atleast_1d(x).astype(float), np.atleast_1d(y).astype(float); u = np.maximum(np.abs(x - mx) / w, np.abs(y - my) / d); h = z + along_x * (x - mx) + along_y * (y - my) + high * (2.2 * (cloud(np.c_[x, y, x * 0], .11, seed, 2) - .5) + .5 * step(.6, 1., u))
        for px, py, r, least, *_ in bites: h = np.minimum(h, least - .6 + (max(z + high - least, 0) + 2) * np.clip(np.hypot(x - px, y - py) / r - .2, 0, 2) ** .9)
        return h
    X, Y = np.meshgrid(np.linspace(x0, x1, n + 1), np.linspace(y0, y1, m + 1), indexing='ij'); X[1:-1, 1:-1] += g.uniform(-.3, .3, (n - 1, m - 1)) * 2 * w / n; Y[1:-1, 1:-1] += g.uniform(-.3, .3, (n - 1, m - 1)) * 2 * d / m; net = np.dstack([X, Y, over(X.ravel(), Y.ravel()).reshape(X.shape)]); b.add(sheet_up(net), lambda c: cinders(c, base, seed, .8), fine=.6)
    p = np.c_[g.uniform(x0 + 1.5, x1 - 1.5, pieces), g.uniform(y0 + 1.5, y1 - 1.5, pieces)]; stones(b, np.c_[p, over(*p.T) + .1], (1.3, 2.8), lambda c: (c.lay(c.all, base * .95), blotch(c, 1.2, .7, .3, seed)), seed)
    for i in range(slabs): a = g.uniform(0, 2 * np.pi); L = min(11, .8 * min(w, d) * 2) * g.uniform(.6, 1); e = V(math.cos(a), math.sin(a)) * L / 2; c = V(mx + g.uniform(-.4, .4) * w, my + g.uniform(-.4, .4) * d); u, v = c - e, c + e; fallen(b, (*u, over(*u)[0] + .5), (*v, over(*v)[0] + g.uniform(1, .24 * L + 1)), L * g.uniform(.5, .75), flags[i % len(flags)] if flags else lambda c: cinders(c, base * .9, 4), twist=g.uniform(-8, 8))
    return lambda x, y: over(x, y)[0]
def corners(plan, deep, lower=()):
    """`sag` of low walls of which the corners stand highest: in the middle of each side they are `deep` lower. lower: (number of a corner, how much lower it is itself)"""
    q = flatly(plan); lo, hi = q.min(0), q.max(0); half = (hi - lo) / 2
    def f(x, y): u = np.abs(((x, y) - lo - half) / half); return deep * min(max((1 - min(u)) * 1.5 - .36, 0), 1) + sum(d * max(1 - np.hypot(x - q[i][0], y - q[i][1]) / (1.3 * max(half)), 0) for i, d in lower)
    return f
def mound(b, at, r, high, seed=1, base=EARTH, n=14, flags=None):
    """A heap of what was a wall: brown, lumpy, steep, full of broken stones, with larger ones on it and about"""
    g = np.random.default_rng(seed); (x, y, z), (rx, ry), cols = at, np.broadcast_to(r, 2), 13; a = np.arange(cols) * 2 * np.pi / cols; net = []
    for i, q in enumerate((1, .8, .55, .28, 0)): k = q * (g.uniform(.8, 1.16, cols) if 0 < i < 4 else g.uniform(.86, 1.08, cols)); h = high * (1 - q ** 1.3) * (g.uniform(.6, 1.2, cols) if 0 < i < 4 else 1) - .6 * (i == 0); net.append(np.stack([x + np.cos(a) * rx * k, y + np.sin(a) * ry * k, z + np.broadcast_to(h, cols)], -1))
    b.add(soft(np.array(net), True), lambda c: cinders(c, base, seed, .8), fine=.7); t, k = g.uniform(0, 2 * np.pi, n), np.sqrt(g.uniform(.1, 1.15, n)); p = np.c_[x + np.cos(t) * rx * k, y + np.sin(t) * ry * k, z + high * np.clip(1 - k ** 1.3, 0, 1) * .95 + .1]; stones(b, p, (1., 2.9), lambda c: (c.lay(c.all, base * .95), blotch(c, 1.25, .66, .3, seed)), seed + 3)
def casts_ridge(b, x, y, low, top, along_='y'):
    """`casts` for a roof of two slopes over the rectangle x, y"""
    mid, half, ends = (sum(x) / 2, (x[1] - x[0]) / 2, y) if along_ == 'y' else (sum(y) / 2, (y[1] - y[0]) / 2, x); b.cast.append(solid([[(mid + u, e, z) if along_ == 'y' else (e, mid + u, z) for u, z in ((-half, low), (half, low), (0, top))] for e in ends], 0))
def casts_along(b, M, x, r):
    """`casts` for what leans or lies: a bar from x[0] to x[1] along X of M, r to each side"""
    b.cast.append(solid([[move(M, V(a, y, z)) for y, z in ((-r, -r), (r, -r), (r, r), (-r, r))] for a in x], 0))
def scrap(b, x, y, n, paint, seed=3, size=(1.6, 3.2)):
    """Thin pieces that lie about on the ground before a broken house, in a field x, y: (from, to)"""
    g = np.random.default_rng(seed); places = [put((g.uniform(*x), g.uniform(*y), .1), turned(('z', g.uniform(0, 360)))) @ np.diag([*(g.uniform(.6, 1.2, 2)), 1, 1]) for _ in range(n)]; q = np.array([(-.5, -.4), (.2, -.5), (.5, .1), (.1, .5), (-.45, .3)]) * size; skin = b.painter(paint); b.share(solid([np.c_[q, np.full(5, z)] for z in (0, .25)], 0), lambda c: (skin(c), c.col.__imul__(.62)), places, fine=.7)

def raise_(b, blocks):
    """Builds them, whole or as they are broken. Say before it where it has burnt (b.fires)."""
    smoke(b)
    for n, o in enumerate(blocks):
        seed = o.seed + n; high = (o.top - o.deep if o.roofed else o.top) if o.left is None else o.left; bites = Crumbled(o.bites, o.sizes[0], o.sizes[1] if o.left is not None else 0, o.sag) if o.bites or o.left is not None else (); line = toolbox.Outline(o.plan, (o.low, high), True, 0., bites, seed); coat = b.painter(o.coat); mine = list(o.openings)
        b.blown += [(*(line.P[q.side] + line.d[q.side] * q.at), (q.low + q.high) / 2, (q.high - q.low) / 2) for q in mine if isinstance(q, Gap)]
        b.walls(o.plan, (o.low, high), 1, mine, bites, paint=edged(coat, line) if bites else coat, trim=o.trim, inside=(lambda c: (c.lay(c.all, INSIDE * .8), blotch(c, 1.15, .8, .1, 5), c.lay(.75 * step(.38, .6, cloud(c.P * V(1, 1, .3), .13, 8, 3)), CHAR))) if o.left is not None else INSIDE * .7, fine=o.fine, low=max(o.low, high - 16) if o.left is None else max(o.low, min([o.bed[0] - 3] + [h - 2 for *_, h in o.bites]) if o.bed else o.low), seed=seed)
        if o.left is not None:
            for z, *holes in o.floors: storey(b, inside_(o.plan), z, holes, lambda c: cinders(c, INSIDE * .8, 6), seed=seed)
            if o.bed: o.over = bed(b, o.plan, *o.bed, seed=seed, base=EARTH * .85 if o.ground is None else o.ground, slabs=o.slabs, pieces=int(min(8 + np.prod(np.ptp(flatly(o.plan), axis=0)) / 110, 30)), flags=[o.cover] if o.cover is not None else None, bites=[(x, y, r, h) for x, y, r, h, *_ in o.bites])
        elif o.roofed: deck(b, o, seed)
        if o.casts: b.casts(o.plan, (-1 if o.low < 1 else o.low, max(high + {'damaged': -1.5, 'ruin': -6}.get(b.state, .5), o.low + 1) if o.left is None else high - 2.5))          # under the roof, also where it has sunk


def rent(x, y, long, wide, turn=0, seed=1, n=13):
    """The outline of a tear in a roof, `long` and `wide` from its middle, drawn out along `turn` degrees: uneven, no star and no disc"""
    g = np.random.default_rng(seed); a = (np.arange(n) + g.uniform(-.35, .35, n)) * 2 * np.pi / n; k = .82 + .26 * np.sin(a * 2 + seed) * g.uniform(.3, 1) + g.uniform(-.17, .17, n); q = np.c_[np.cos(a) * long * k, np.sin(a) * wide * k]; c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn)); return q @ np.array([(c, s), (-s, c)]) + (x, y)
def fallen(b, a, e, wide, paint=None, thick=.8, twist=0.):
    """As of stan_parts, burnt: what has come down is darker than what stands"""
    skin = b.painter(paint if paint is not None else b.coat); stan_parts.fallen(b, a, e, wide, lambda c: (skin(c), c.col.__imul__(.5), c.lay(.7 * step(.45, .62, cloud(c.P, .2, 5, 3)), CHAR), c.__dict__.update(lies=c.lies - .8)), thick, twist)


def alone(b, path, high, bites=(), openings=(), coat=None, sizes=(1.6, 1.4), sag=None, seed=5):
    """A piece of wall that stands by itself when the rest is down, along a path and broken at both ends"""
    P = flatly(path); bites = Crumbled([*bites, (*P[0], 7, high * .45), (*P[-1], 8, high * .3)], *sizes, sag); line = toolbox.Outline(P, (-1, high), False, 0., bites, seed); b.blown += [(*(line.P[q.side] + line.d[q.side] * q.at), (q.low + q.high) / 2, (q.high - q.low) / 2) for q in openings]
    b.walls(P, (-1, high), 1, list(openings), bites, False, paint=edged(b.painter(coat), line), inside=lambda c: (c.lay(c.all, INSIDE * .8), blotch(c, 1.15, .8, .1, 5), c.lay(.5 * step(.42, .64, cloud(c.P * V(1, 1, .3), .13, 8, 3)), CHAR)), seed=seed, fine=.7)
def posts(b, *at, r=.85, colour=CHAR * 1.2):
    """Charred posts that still stand: (x, y, from, to, how far its head has gone along X, along Y)"""
    for x, y, lo, hi, dx, dy in at: beam(b, (x, y, lo), (x + dx, y + dy, hi), r, colour)


# ---------------------------------------------------------------- soldiers inside
PLANKS = [[(0, .18, 3), (0, .47, -5), (.04, .77, 4)], [(.12, .28, 33), (0, .52, 30), (-.12, .78, 35)], [(-.05, .5, 38), (.05, .4, -28)], [(0, .5, 82), (.27, .5, 88), (-.27, .5, 95)], [(0, .34, -9), (0, .68, 6)], [(-.1, .3, -27), (.1, .62, -31)]]; ODDS = .24, .22, .07, .16, .17, .14
def boarded(b, spots, wide, tall, much=.62, seed=2, colour=BOARDS, out=.45):
    """Boards that soldiers have nailed over windows, each a little otherwise than the next, and some windows left free. spots: matrices as `wall_spots` gives them"""
    g = np.random.default_rng(seed); places = []; last = -1; long = np.hypot(wide, tall)
    for M in spots:
        if g.uniform() > much: last = -1; continue
        k = int(g.choice(len(PLANKS), p=ODDS)); k = (k + 1) % len(PLANKS) if k == last else k; last = k; s = g.choice((-1, 1))
        for i, (u, v, t) in enumerate(PLANKS[k]): l = (wide + 1.3) / max(abs(math.cos(math.radians(t))), .5) if t < 60 else tall + 1.1; places.append(M @ put((s * u * wide, -out - .12 * i, v * tall), turned(('y', s * (t + g.uniform(-4, 4))))) @ np.diag([min(l, long + 1) / 6, 1, 1, 1]))
    def wood(c): c.lay(c.all, colour, .9); blotch(c, 1.16, .74, .5, 4, .9); c.col = c.col * (.86 + .28 * ridges(c.c, .62))[:, None]; c.lay(.5 * step(.35, .2, np.abs(np.abs(c.a) - 2.5) + np.abs(c.c)), DARK); c.lay(.75 * step(-w / 2 + .32, -w / 2 + .12, c.c), DARK); c.lies -= 1
    w = min(1.9, tall * .3); places and b.share([panel(put((0, -.18, 0), about('x', 90)), [(-3, -w / 2), (3, -w / 2), (3, w / 2), (-3, w / 2)])], wood, places, fine=1.2)


def many(b, places, wide, tall, kinds, make=niche, nail=True, **k):
    """As of stan_parts; round each that has burnt out a brown ring comes (`burnt`), and where soldiers are inside boards"""
    b.blown += [(*(M[:3, 3] + (0, 0, tall * .52)), tall * .5) for M, q in zip(places, itertools.cycle(kinds)) if q == 'out']; plain_many(b, places, wide, tall, kinds, make, **k)
    if b.held and nail: boarded(b, places, wide, tall, seed=len(places) + int(tall * 3))
def burst(o, spots, wide, tall, round_=False):
    """Windows of a block that has burnt out are holes, as far as they lie above its floor of rubble. Say it before `raise_`. Out: the others, for `many`"""
    if o.left is None: return spots
    free = o.bed[0] + .8 if o.bed else 0; o.openings = [*o.openings, *gaps(o.plan, [M for M in spots if M[2, 3] >= free], wide, tall, round_)]; return [M for M in spots if M[2, 3] < free and M[2, 3] + tall < o.left - (o.sag(*M[:2, 3]) if o.sag else 0) - 1]
plain_many = stan_parts.many


# ---------------------------------------------------------------- cloth, stumps, small stones, machines on roofs
hale_awning = stan_parts.awning
def bare_of_snow(paint):
    """Cloth over a shop keeps its colour in winter, by which one knows the shop"""
    def skin(c): paint(c); c.lies = c.lies - 1
    return skin
def awning(b, spots, wide, deep=2.5, drop=2.2, colour=WINE, valance=.7, stripes=None, hem=None):
    """As of stan_parts; where the house has burnt it is a rag on bent irons: torn off along its front, with holes, brown and black at every edge and sooty all over"""
    if not b.hurt:
        n = len(b.pieces); hale_awning(b, spots, wide, deep, drop, colour, valance, stripes, hem)
        for p in b.pieces[n:]: p.paint = bare_of_snow(p.paint)
        return
    worst = {'damaged': .5, 'ruin': .85, 'rubble': 1.}[b.state]; n = int(np.clip(round(wide / 1.9), 5, 12)); t = np.array([0, .34, .67, 1, 1.18]); tone = V(*colour)
    for s, M in enumerate(spots):
        g = np.random.default_rng(int(wide * 7) + 31 * s + len(b.pieces)); k = np.clip(1.04 - worst * 1.25 * g.uniform(0, 1, n + 1) ** 2.2, .16, 1); k[g.integers(1, n)] = .3 if worst < .8 else .16; x = np.linspace(-wide / 2, wide / 2, n + 1); x[1:-1] += g.uniform(-.28, .28, n - 1) * wide / n
        q = np.minimum(t[:, None], 1) * k; droop = .5 * np.sin(np.pi * np.clip(q, 0, 1)) + (1 - k) * .9 * t[:, None] ** 2; hang = (t[:, None] > 1) * np.where(k > .93, valance, .7 * g.uniform(.3, 1, n + 1)); net = np.stack([np.broadcast_to(x, q.shape) + .5 * (1 - k) * t[:, None] * g.uniform(-1, 1, n + 1), .3 - (deep + .3) * q, -drop * q - droop - hang], -1); sheet = soft(net)[0]
        gone = g.uniform(0, 1, (4, n)) < .07 + .16 * (worst > .8); gone[0] = gone[3] = False; keep = ~np.tile(gone.ravel(), 2); sheet.tri = sheet.tri[keep]; back = Sheet(sheet.at - sheet.normal * .07, -sheet.normal, sheet.flat, sheet.tri[:, ::-1], sheet.edge); torn_ = np.stack(np.nonzero(gone), -1)
        def cloth_(c, x=x, k=k, torn_=torn_):
            u, v = c.a, (.3 - c.b) / (deep + .3); c.lay(c.all, tone * .8, .95); stripes and c.lay(.8 * step(.24, .22, np.abs((u / stripes[1]) % 1 - .5)), V(*stripes[0]) * .74); hem is not None and c.lay(.7 * step(.14, .1, np.abs(v - .84)), V(*hem) * .7); c.col = c.col * (.62 + .62 * cloud(c.L * V(.5, .5, .5), .5, 7, 3))[:, None]; far = (np.interp(u, x, k) - v) * deep + .8 * (np.interp(u, x, k) > .95)
            for i, j in torn_: far = np.minimum(far, np.hypot((u - (x[j] + x[j + 1]) / 2) / (wide / n), (v - (t[i] + t[i + 1]) / 2 * k[j]) / .34) * 1.9 - 1.)
            far = far + 1.5 * (cloud(c.L, .8, 5, 2) - .5); c.lay(.8 * step(1.9, .5, far), BURNT * .8); c.lay(.85 * step(.8, .1, far), CHAR); c.lay(.5 * step(.44, .62, cloud(c.L, .22, 9, 3)), SOOT); c.lies -= .5
        b.add([sheet, back], cloth_, M, fine=1.3); P = lambda *q, M=M: tuple(men.move(M, V(*q))); bow = lambda: g.uniform(-1, .3) * worst; mid = P(0, -deep, -drop + bow() - .25); b.rods([(P(-wide / 2, -deep, -drop - .2), mid), (mid, P(wide / 2, -deep, -drop - .2 + bow()))] + [(P(q, .2, -drop - .6), P(q, -deep, -drop - .2)) for q in (-wide / 2, 0, wide / 2)] + [(P(q, .2, -.3), P(q, -deep, -drop - .2)) for q in (-wide / 2, wide / 2)], .14, CHAR * 1.3, 3)
def stumps(b, spots, r=1., high=(4., 16.), colour=rgb(150, 144, 130), seed=3, casts=True):
    """What is left of columns when all has burnt and come down: thin black ends of unlike height, pointed where they have snapped. spots: (x, y, z)"""
    near, b.soot = b.soot, []; g = np.random.default_rng(seed); ways = [[], [], []]
    for i, (x, y, z) in enumerate(spots):
        h = high[0] + (high[1] - high[0]) * g.uniform() ** 1.3; ways[i % 3].append(put((x, y, z), turned(('x', g.uniform(-5, 5)), ('y', g.uniform(-5, 5)), ('z', g.uniform(0, 360)))) @ np.diag([1, 1, h / 10, 1]))
        if casts: a = np.arange(3) * 2.1 + i; b.stiff.append(solid([np.c_[x + .8 * r * np.cos(a), y + .8 * r * np.sin(a), np.full(3, z + q)] for q in (-1, h * .9)], 0))
    for i, M in enumerate(ways):
        a = np.arange(6) * np.pi / 3; ring = lambda k, z, dx=0., dy=0., rough=0.: np.c_[dx + r * k * np.cos(a), dy + r * k * np.sin(a), z + rough * g.uniform(-1, 1, 6)]; M and b.share(soft(np.array([ring(1.5, -1), ring(1.45, .5), ring(1, .9), ring(.95, 6), ring(.8, 8., .1, 0, .7), ring(.12, 10, .3 * r, .2 * r, .3)]), True), lambda c: (c.lay(c.all, colour * .5, .95), blotch(c, 1.3, .6, .5, 5), c.lay(.92 * step(.5, 3.4, c.c + 3 * (cloud(c.P, .5, 6, 2) - .5)), CHAR * .75), c.__dict__.update(lies=c.lies - .6)), M, fine=.9)
    b.soot = near
def heaped(b, at, r, high, seed=1, **k):
    """`mound` with its shadow"""
    mound(b, at, r, high, seed, **k); (x, y, z), (rx, ry) = at, np.broadcast_to(r, 2); a = np.arange(6) * np.pi / 3; b.stiff.append(solid([np.c_[x + np.cos(a) * rx * k_, y + np.sin(a) * ry * k_, np.full(6, z + h)] for k_, h in ((.8, -.5), (.5, high * .5), (.14, high * .8))], 0))
LOOSE = rgb(150, 142, 122)
def pebbled(b, blocks, size=10.5, seed=2, base=LOOSE, free=(), fine=3.8):
    """A field of small loose stones, pale ones and black gaps between them, over the rubble in a house: one sharp piece of the picture that lies many times, each turned otherwise. blocks: as `raise_` has built them, with their floors of rubble. free: (x, y, r) where none lies."""
    g = np.random.default_rng(seed); places = []
    for o in blocks:
        q, over = inside_(o.plan, 1.2), o.over; (x0, y0), (x1, y1) = q.min(0), q.max(0); n, m = (max(1, round((e - a) / (size * .7))) for a, e in ((x0, x1), (y0, y1)))
        for i, j in np.ndindex(n, m):
            x, y = x0 + (i + .5) * (x1 - x0) / n + g.uniform(-.8, .8), y0 + (j + .5) * (y1 - y0) / m + g.uniform(-.8, .8); s = size * .36; x, y = np.clip(x, x0 + size * .5, max(x1 - size * .5, x0 + size * .5)), np.clip(y, y0 + size * .5, max(y1 - size * .5, y0 + size * .5))
            if any(np.hypot(x - u, y - v) < r for u, v, r in free): continue
            h = [over(x + dx, y + dy) for dx, dy in ((s, 0), (-s, 0), (0, s), (0, -s))]; no = unit(V(-(h[0] - h[1]) / (2 * s), -(h[2] - h[3]) / (2 * s), 1)); u = unit(np.cross(V(0, 1., 0), no)); M = np.eye(4); M[:3, :3] = np.stack([u, np.cross(no, u), no], 1); M[:3, 3] = (x, y, max(np.mean(h), over(x, y)) + .25); places.append(M @ put((0, 0, 0), turned(('z', 90 * g.integers(4)))))
    k = np.linspace(-.5, .5, 4) * size; X, Y = np.meshgrid(k, k, indexing='ij'); rim_ = np.maximum(np.abs(X), np.abs(Y)) > .49 * size; edge = np.hypot(X, Y) / (.6 * size); net = np.stack([X * np.where(rim_, 1 / np.maximum(edge, .8), 1), Y * np.where(rim_, 1 / np.maximum(edge, .8), 1), np.where(rim_, -1.5, g.uniform(.2, 1., X.shape))], -1)
    def paint(c):
        c.lay(c.all, CHAR * .75, .95)
        for w, part in ((1.7, .62), (1., .55)): joint, who = toolbox.splinters(c, w, seed + int(w * 7)); tone = (who * 7.3) % 1; c.lay((who > 1 - part) * step(.45, .12, joint), base * (.34 + .86 * tone ** 1.4)[:, None])
        c.lies -= .25
    near, b.soot = b.soot, []; places and b.share(soft(net), paint, places, fine=fine); b.soot = near             # near a fire the toolbox would paint each of them anew
def chillers(b, *spots, paint=rgb(124, 110, 90), tipped=()):
    """Air conditioners on a roof, each with two dark grilles on its top and slots along its sides, and a duct that goes down into the roof: (x, y, z, length along X, along Y, height, where its duct goes: 0, 90, 180, -90 or None, how far). tipped: numbers of those that the blow has shifted"""
    grey = metal(paint, rust=.3)
    def box_(c):
        grey(c); hx, hy = np.abs(c.a).max(), np.abs(c.b).max(); u, v, p, q = (c.a, c.b, hx, hy) if hx > hy else (c.b, c.a, hy, hx); flat_ = c.LN[:, 2] > .5; d = np.maximum(np.abs(np.abs(u) - p * .48) - p * .36, np.abs(v) - q * .66); c.lay(.35 * flat_ * np.exp(-(d / .2) ** 2), DARK); c.lay(flat_ * step(.05, -.05, d), mix(rgb(34, 33, 32), rgb(78, 74, 66), .8 * step(.3, .1, np.abs((u / .9) % 1 - .5))))
        along_ = np.where(np.abs(c.LN[:, 0]) > .5, c.b, c.a); side = np.abs(c.LN[:, 2]) < .5; h = c.c - c.c.min(); H = max(np.ptp(c.c), 1e-3); c.lay(.9 * side * band(H * .3, H * .78, h, .12) * (np.abs((along_ / 2.1) % 1 - .5) < .4), mix(rgb(30, 29, 28), rgb(70, 66, 58), .6 * ridges(h, .7)))
    for i, (x, y, z, l, w, h, turn, far) in enumerate(spots):
        t = turned(('x', 7), ('y', -5), ('z', 11)) if i in tipped else None; b.box((x - l / 2, x + l / 2), (y - w / 2, y + w / 2), (z - .5, z + h), box_, top=.12, **({'turn': t} if t is not None else {}))
        if turn is not None: d = V(math.cos(math.radians(turn)), math.sin(math.radians(turn)), 0); s = V(-d[1], d[0], 0); half = (l if turn in (0, 180) else w) / 2; ring = lambda f, top: [V(x, y, z - .5) + d * f + s * e for e in (-1.7, 1.7)] + [V(x, y, z + top) + d * f + s * e for e in (1.7, -1.7)]; b.add(solid([ring(half - .3, h * .8), ring(half + (far - half) * .5, h * .74), ring(far, .1)], .1), lambda c: (grey(c), joints(c, (2.2, (c.x * d[0] + c.y * d[1]), .3), dark=.45, wide=.2)))
def toothed(paint, corners, pale, wide=(3.1, 1.8), row=2.4, dark=.45, seed=4, other=None):
    """A wall whose corners (x, y) are bound by stones that stand out, long and short in turn, with dark joints and a shade beside them: one knows the house by them. other: the colour of each second one"""
    def bound(c):
        paint(c); n = np.floor(c.z / row); up = np.abs(c.N[:, 2]) < .5; d = np.min([np.maximum(np.abs(c.x - x), np.abs(c.y - y)) for x, y in corners], 0) - np.where(n % 2, *wide); f = np.abs(c.z / row % 1 - .5) * row; on = up * step(.12, -.06, d); tone = .9 + .2 * men.noise(np.c_[n, np.floor(c.x / 9), np.floor(c.y / 9)] * 1., 1.37, seed)
        c.lay(.45 * up * step(.9, .1, d) * (d > 0), DARK); c.lay(.94 * on, V(*pale) * tone[:, None]); other is not None and c.lay(.94 * on * (n % 2), V(*other) * tone[:, None]); c.lay(dark * on * np.maximum(step(row / 2 - .34, row / 2 - .12, f), step(-.34, -.1, d)), V(*pale) * .32)
    return bound


# ---------------------------------------------------------------- soot, snow
def smoke(b):
    """Where it has burnt, for the toolbox: a piece there has a picture of its own"""
    b.soot = [q for x, y, z, r, up in b.fires for q in ((x, y, z, r), (x, y, z + .55 * up, r * .8))]
def haze(P, way, fires, seed=8):
    """How much thin soot hangs at each place of a house that has burnt, 0 to 1: broad clouds all over it, drawn out aslant as smoke goes, thicker about its fires"""
    d = unit(V(*way, .8)); q = P - .62 * (P @ d)[:, None] * d; near = np.zeros(len(P))
    for x, y, z, r, up in fires: near = np.maximum(near, step(3.2, .6, np.linalg.norm((P - (x, y, z + .35 * up)) * (1, 1, .8), axis=1) / max(r, 4.5)))
    return step(.41 - .11 * near, .66 - .08 * near, .74 * cloud(q * V(1, 1, .7), .07, seed + 11, 3) + .26 * cloud(P * V(1, 1, .4), .42, seed + 12, 2))
def burnt(b, top_, much=.5, level=.36, seed=8, veil=0., ring=None, smut=None):
    """Soot on all that stands now. b.fires: (x, y, z, r, up): a fire at a window, a breach or in a roof. On a wall a tongue rises from there, `up` high and about `r` wide, and b.wind bends it; on what is level it is drawn out with the wind, 1.7 r long; splinters have struck about it. Round each window that has burnt out (b.blown) a brown ring.
    b.scars: (x, y, z, r), where a shell has gone into a wall. much: of the dirt that lies all over, which has run down from the edge of the roof; level: of it on what is level. top_: how high that edge is, a number or f(P). veil: so much darker and greyer it has become everywhere. ring: how black it is round a burnt-out window. smut: how dark the thin soot is that hangs over walls, roofs, domes and cloth (`haze`); black are only the openings and what lies beside them."""
    fires, b.soot = list(b.fires), []; way = V(*b.wind) / np.hypot(*b.wind); side = V(-way[1], way[0]); g = np.random.default_rng(seed); shots = [(V(x, y, z) + g.normal(0, .45, 3) * (r, r, .5 * up), g.uniform(.3, .7)) for x, y, z, r, up in fires for _ in range(3 + int(r / 3))]; blown = np.array(b.blown, float).reshape(-1, 4); ring = ring if ring is not None else .62 if b.state == 'damaged' else .8; smut = smut if smut is not None else dict(damaged=.85, ruin=.62, rubble=.3)[b.state]
    def over(paint):
        def skin(c):
            paint(c); P, w = c.P, step(.8, .5, np.abs(c.N[:, 2])); run, wave, fine = cloud(P * V(1, 1, .09), .5, seed, 3), cloud(P * V(1, 1, .42), .16, seed + 3, 3), cloud(P, .9, seed + 6, 2); a, s = P[:, :2] @ way, P[:, :2] @ side; blown_ = cloud(np.c_[a * .2, s, a * 0], .42, seed + 9, 3); k = np.full(len(a), -1.); high = top_(P) if callable(top_) else top_; before = c.glow.copy()
            for x, y, z, r, up in fires:
                d = P - (x, y, z); h = np.maximum(d[:, 2], 0); rise = d[:, 2] / up; m = np.hypot(d[:, 0] - .2 * way[0] * h, d[:, 1] - .2 * way[1] * h) / (r * (.46 + .5 * np.clip(rise, 0, 1))); tongue = np.minimum(1 - m ** 2, np.where(rise > 0, 1.1 - rise, 1 + 2.2 * d[:, 2] / r)); t, u = d[:, :2] @ way / r, d[:, :2] @ side / r
                k = np.maximum(k, np.where(w > .5, tongue, 1 - np.hypot(np.hypot(np.where(t > 0, t / 1.7, t / .6), u / .5), d[:, 2] / (.9 * r))))
            k = np.clip(k, -1, .85) + np.where(w > .5, 2. * (run - .5), 2.1 * (blown_ - .5)) + .55 * (fine - .5); film, core = step(-.1, .7, k), np.where(w > .5, .36, .62) * step(.36, .85, k); mist = smut * (.55 + .45 * w) * haze(P, way, fires, seed)
            for x, y, z, r in blown:
                near = np.nonzero((np.abs(P[:, 0] - x) < 3.2 * r) & (np.abs(P[:, 1] - y) < 3.2 * r) & (np.abs(P[:, 2] - z) < 4.5 * r))[0]
                if len(near): d = P[near] - (x, y, z); m = np.hypot(np.hypot(d[:, 0], d[:, 1]) / .85, np.where(d[:, 2] > 0, d[:, 2] / 2.5, d[:, 2] / 1.05)) / r + 2. * (run[near] - .5) + .6 * (fine[near] - .5); q = step(1.75, .95, m); film[near] = np.maximum(film[near], q * ring); core[near] = np.maximum(core[near], .7 * ring * step(1.45, .8, m))
            rain = step(15, 0, high - c.z + 22 * (run - .42)) * (c.z > 2); clouds = np.clip(.46 + 2.7 * (wave - .48) + .7 * (fine - .5), 0, 1); foot_ = step(7, 0, c.z + 5 * (wave - .5)); dirt = much * np.clip(w * (.4 * clouds + .6 * rain + .3 * foot_) + (1 - w) * level * (.34 + .5 * clouds + 1.2 * (blown_ - .5)), 0, 1.05)
            c.col = mix(c.col, c.col.mean(1, keepdims=True) * V(.98, .97, .93), veil) * (1 - .8 * veil * (.7 + .6 * clouds))[:, None]
            c.col = c.col * (1 - dirt[:, None] * V(.56, .60, .64)) * (1 - film[:, None] * V(.50, .55, .59)) * (1 - mist[:, None] * V(.56, .585, .60)); c.col = mix(c.col, np.minimum(SOOT * (.7 + .8 * fine)[:, None], c.col), core); c.glow = before * (1 - step(.25, .6, core))[:, None]
            for i, (x, y, z, r) in enumerate(b.scars): u, v = (P[:, 1] - y) * c.N[:, 0] - (P[:, 0] - x) * c.N[:, 1], P[:, 2] - z; far = np.hypot(np.hypot(P[:, 0] - x, P[:, 1] - y), v) / r; rays = men.noise(np.c_[np.arctan2(v, u) * 3.2, 0 * u, 0 * u + i], 1., 31 + i); c.lay(.6 * step(3.8 * (.25 + .9 * rays), .5, far), SOOT); d = np.hypot(np.hypot(P[:, 0] - x, P[:, 1] - y) * (.82, 1.15)[i % 2], v * (1.1, .8)[i % 2]) / (.74 * r) + 2.3 * (cloud(P, 1.3 / r, 31 + i, 3) - .5); c.lay(.8 * step(1.35, 1.1, d), BURNT * 1.1); c.lay(.74 * step(.95, .8, d), DARK * .7); c.glow *= step(.9, 1.4, d)[:, None]
            for p, r in shots: d = np.linalg.norm(P - p - c.N * ((P - p) * c.N).sum(1, keepdims=True), axis=1); on = np.abs(((P - p) * c.N).sum(1)) < 2.5; c.lay(.45 * on * step(2.1 * r, 1.3 * r, d), np.minimum(c.col * 1.5 + .05, .8)); c.lay(.9 * on * step(1.2 * r, .8 * r, d), DARK * .8)
            c.rough = np.where(w < .5, np.maximum(c.rough, .92), c.rough); c.lies -= .5 * film + .6 * core + .16 * dirt + .2 * mist             # burnt sheet no longer mirrors the sky
        return skin
    for p in b.pieces: p.paint = over(p.paint)
def calm(paint):
    def skin(c): paint(c); c.calm = True
    return skin
def lamplit(paint, lamp):
    def skin(c): paint(c); c.glow = c.glow[:, :1] / EVENING[0] * lamp
    return skin
def settle(b, top_=40., gain=1., lamp=None, **k):
    """The last word in a house: where it has burnt (`burnt`), and that snow lies closed on it and no sand. gain: so much brighter it is, as a match has shown. lamp: the colour of its light by night, if it is not the yellow of flats (EVENING)"""
    if b.hurt: b.look |= dict(rim=.03, bright=b.look['bright'] * HARM[b.state] * gain); burnt(b, top_, **k)
    for p in b.pieces: p.paint = calm(p.paint if lamp is None else lamplit(p.paint, lamp))
    b.soot, b.settled = [], True; return b
HARM = dict(damaged=1.1, ruin=1.34, rubble=1.4)                             # the dirt makes it darker than the numbers of stan_parts reckon with
def wet(c): return .385 - .15 * step(.44, .6, .7 * cloud(c.P * V(1, 1, .6), .13, 21, 3) + .3 * cloud(c.P, .6, 23, 2))
def lying(c, a):
    """Snow on a house of these towns is trodden and wet as in 2003: a thin grey cover that lets the roof through in soft patches (`wet`), never a white card beside grey ground. A paint takes some of it away with c.lies. Nothing leans its normals for it: a map turns houses as it likes, and a level roof that leaned was grey on one house and glaring on its neighbour (director, 2 January)."""
    if not getattr(c, 'calm', False): return any_lying(c, a)
    return np.clip(wet(c) * step(.55, .9, c.N[:, 2]) * step(.06, .3, a) * (1 - .2 * np.exp(-(c.edge / .2) ** 2)) + np.minimum(c.lies, 0), 0, 1)
any_lying = toolbox.lying; toolbox.lying = lying


# ---------------------------------------------------------------- a house that gives way, and how it is written. The way of arab_parts.py, whose maker found it
def table(xs, ys, *rows):
    """f(x, y) out of numbers at the crossings of a few lines; rows: one for each of ys. Beside them it goes on as at the edge."""
    T = np.array(rows, float); return lambda x, y: float(np.interp(y, ys, [np.interp(x, xs, r) for r in T]))
def gives(b, xs, ys, zs, f, rough=0., seed=1):
    """The whole house gives way: it is built and painted upright, and when it is written all that lies between these planes moves as f(x, y, z) says for their crossings, (dx, dy, dz), in straight folds from one plane to the next. So a roof sinks with its edge and all that stands on it, walls lean, and nothing comes apart. Beside the first and last planes all goes along with them. rough: how unlike its corners are. Several of them work one after the other."""
    g = np.random.default_rng(seed); D = np.array([[[np.array(f(x, y, z), float) + rough * (z > 4) * g.uniform(-1, 1, 3) * (.6, .6, 1) for z in zs] for y in ys] for x in xs]); b.folds.append(([np.array(q, float) for q in (xs, ys, zs)], D))
GENTLE = .15                                                             # where soldiers are inside the bags, wire and colours of the game stand on the roof, and it sinks no more than so much of that
def sinks(b, xs, ys, top_, *rows, aside=(0, 0), rough=.3, seed=3, from_=.45, more=20):
    """The usual case: the roof has come down by rows (at the crossings of xs and ys), the walls below it from `from_` of their height; what stands higher goes along. aside: so far it is pushed along X and Y up there, or f(x, y)."""
    T = table(xs, ys, *(np.array(rows) * (GENTLE if b.held else 1))); push = aside if callable(aside) else lambda x, y: aside
    def f(x, y, z): k = np.clip((z - from_ * top_) / ((1 - from_) * top_), 0, 1); q = push(x, y); return q[0] * k, q[1] * k, -T(x, y) * k
    gives(b, xs, ys, (0, from_ * top_, top_, top_ + more), f, rough, seed)
def folded_(at, no, uv, tri, fold, cut_=True):
    lines, D = fold; at, no, uv = (np.asarray(q, float) for q in (at, no, uv)); tri = np.asarray(tri); inner = [l[1:-1] for l in lines]
    cells = lambda P: np.stack([np.searchsorted(l, P[:, a]) for a, l in enumerate(inner)], 1)
    def shift(P):
        c = cells(P); lo, hi = (np.stack([l[c[:, a] + k] for a, l in enumerate(lines)], 1) for k in (0, 1)); q = np.clip((P - lo) / (hi - lo), 0, 1); return sum(D[c[:, 0] + s[0], c[:, 1] + s[1], c[:, 2] + s[2]] * np.prod(np.where(s, q, 1 - q), 1)[:, None] for s in np.ndindex(2, 2, 2))
    def bends(T):
        """Which triangles would lie beside their place if only their corners moved: the others need no cut"""
        S = np.stack([shift(T[:, k]) for k in range(3)], 1); off = np.zeros(len(T))
        for w in ((.5, .5, 0), (0, .5, .5), (.5, 0, .5), (.25, .75, 0), (.75, .25, 0), (0, .25, .75), (0, .75, .25), (.25, 0, .75), (.75, 0, .25), (1 / 3, 1 / 3, 1 / 3)): off = np.maximum(off, np.linalg.norm(shift(np.einsum('nka,k->na', T, w)) - np.einsum('nka,k->na', S, w), axis=1))
        return off > .15
    for a in range(3):
        for v in inner[a]:                                               # small ones are not cut: their corners go where they have to go all the same
            T = at[tri]; big = (np.linalg.norm(T - np.roll(T, 1, 1), axis=2).max(1) > 3.4) & (T[:, :, a].max(1) > v + .4) & (T[:, :, a].min(1) < v - .4)
            if cut_ and big.any(): big[big] = bends(T[big])
            if cut_ and big.any(): (at, no, uv), cut = toolbox.parted((at, no, uv), tri[big], at[:, a] - v); tri = np.r_[tri[~big], cut]
    def where(P, c): lo, hi = (np.stack([l[c[:, a] + k] for a, l in enumerate(lines)], 1) for k in (0, 1)); q = (P - lo) / (hi - lo); return np.clip(q, 0, 1), (q > -1e-4) & (q < 1 + 1e-4), hi - lo
    mid = cells(at[tri].mean(1)); key = np.ravel_multi_index(mid.T, [len(l) - 1 for l in lines]).repeat(3); use, first, new = np.unique(np.stack([tri.ravel(), key], 1), axis=0, return_index=True, return_inverse=True)
    at, no, uv, c, tri = at[use[:, 0]], no[use[:, 0]], uv[use[:, 0]], mid[first // 3], new.reshape(-1, 3); own = cells(at); (t, _, _), (k, free, wide) = where(at, own), where(at, c); move_, J = np.zeros_like(at), np.zeros((len(at), 3, 3))
    for s in np.ndindex(2, 2, 2):
        part, slope = ([np.where(s[a], q[:, a], 1 - q[:, a]) for a in range(3)] for q in (t, k)); d = D[c[:, 0] + s[0], c[:, 1] + s[1], c[:, 2] + s[2]]; move_ += D[own[:, 0] + s[0], own[:, 1] + s[1], own[:, 2] + s[2]] * (part[0] * part[1] * part[2])[:, None]
        for a in range(3): J[:, :, a] += d * ((1 if s[a] else -1) * slope[(a + 1) % 3] * slope[(a + 2) % 3] / wide[:, a] * free[:, a])[:, None]
    at, no = at + move_, unit(np.linalg.solve(np.swapaxes(J + np.eye(3) * 1.0001, 1, 2), no[..., None])[..., 0]); _, first, new = np.unique(np.c_[np.rint(at * 200), np.rint(no * 50), np.rint(uv * 8192)], axis=0, return_index=True, return_inverse=True); return at[first], no[first], uv[first], new.ravel()[tri]
def coarse(fold):
    """The same for the body that throws the shadow: fewer lines, fewer triangles"""
    lines, D = fold; keep = [np.unique(np.r_[0, np.linspace(0, len(l) - 1, 3 if a < 2 else 4).round().astype(int)]) for a, l in enumerate(lines)]; return [l[k] for l, k in zip(lines, keep)], D[np.ix_(*keep)]
def write(path, b, made, name, extras):
    """As of the toolbox; what gives way does so now, and all materials say that they have holes, of which they have none: on such things the drawing lays snow but no sand, and the roofs keep their colour in the desert, as in 2003."""
    if not getattr(b, 'settled', False): return any_write(path, b, made, name, extras)
    out = []
    for parts, (colour, *more) in made:
        q = {}
        for part, (at, no, uv, tri) in parts.items():
            for fold in b.folds: at, no, uv, tri = folded_(at, no, uv, tri, fold)
            tri = tri[(at[tri][:, :, 2] > -3).any(1)]; q[part] = at, no, uv, tri
        if colour.shape[-1] > 3: colour = colour.copy(); colour[..., 3] = 1
        out.append((q, (colour, *more)))
    def sink_(cut):
        sunk = b.cast
        for fold in b.folds: sunk = [[Sheet(*folded_(s.at, s.normal, s.at[:, :2], s.tri, coarse(fold), cut), s.edge) for s in body] for body in sunk]
        return sunk
    size = lambda bodies: sum(len(s.tri) for body in bodies for s in body)
    sunk = sink_(True); b.cast = [*(sunk if size(sunk) + size(b.stiff) < 960 else sink_(False)), *b.stiff]             # a shadow has room for 1,000 triangles: where there are more, only its corners sink
    any_write(path, b, out, name, extras)
    with open(path, 'rb') as f: q = f.read()
    n = toolbox.struct.unpack('<I', q[12:16])[0]; top_ = toolbox.json.loads(q[20:20 + n])
    for m in top_['materials']: m |= dict(name=m['name'].removesuffix('_army'), alphaMode='MASK', alphaCutoff=.35)
    text = toolbox.json.dumps(top_, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4); rest = q[20 + n:]
    with open(path, 'wb') as f: f.write(toolbox.struct.pack('<4sII', b'glTF', 2, len(text) + len(rest) + 20) + toolbox.struct.pack('<I4s', len(text), b'JSON') + text + rest)
any_write = toolbox.write; toolbox.write = write
