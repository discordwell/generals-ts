# What works are made of, on top of industry_parts.py: standing tanks, brick stacks, pipes on trestles, gratings; and each of them broken. Used by waterworks.py, chemical.py, refinery.py, gasworks.py, oiltank.py.
#
#   around      makes a paint run round a tank: c.t is the way round it, c.s the height
#   plates      the paint of a tank: courses of welded plates, rust that runs down from its rim
#   cistern     a standing tank with a flat cone for a lid, a rim, a hatch and a ladder; torn: what is left of it, open above, its lid fallen in
#   stack_      a chimney of brick or of painted steel; cut: where it has broken off. `felled`: a piece of one that lies
#   rack        pipes side by side on trestles of steel, from one place to another
#   tangle      the paint of a field full of bent pipes, `tray` a block that is full of them: a works between its houses
#   grate       a walk of steel grating with its rail
from houses.industry_parts import *
from buildings.china_parts import shell, casts_shell
from buildings import china_parts as china

def casts_round(b, *a, **k):
    """As in china_parts.py; it leans as what is built just now (b.on(lean=))"""
    china.casts_round(b, *a, **k)
    for sh in b.cast[-1]: sh.at = sh.at @ b.lean[:3, :3].T + b.lean[:3, 3]

WHITE, IRONRED = rgb(232, 222, 206), rgb(146, 84, 50)

def around(paint):
    def skin(c): c.t, c.s = np.arctan2(c.c, c.b) * np.hypot(c.c, c.b).mean(), c.a; paint(c)
    return skin
def plates(base=WHITE, course=8., high=None, rust=.6, seed=3, colour=IRONRED, gain=1.15, wide=.53, long=8.):
    """high: the height (along the tank) of the rim from which the rust runs down"""
    def paint(c):
        c.lay(c.all, base, .7); blotch(c, 1.06, .92, .07, seed); row = np.floor(c.s / course); c.col = c.col * (1 + .05 * (chances(seed, row, row * 0) - .5))[:, None]; joints(c, (course, c.s, 0), (course * 2.4, c.t + course * 1.2 * (row % 2), 0), dark=.12, wide=.22); up = upright(c)
        if high is not None:
            n = cloud(np.c_[np.cos(c.t / 21) * 7, np.sin(c.t / 21) * 7, c.s * .035] if np.ptp(c.t) > 40 else np.c_[c.t * .34, c.s * .035, c.t * 0], 1., seed + 2, 2); below = high - c.s; c.lay(rust * up * step(wide - .10, wide + .12, n) * np.exp(-np.maximum(below, 0) / (long * (.6 + 1.6 * chances(seed, np.floor(c.t / 3), c.t * 0)))), colour); c.lay(rust * .8 * up * step(1.3, .3, below + 1.6 * (cloud(c.P, .5, seed + 7, 2) - .5)), colour)
        c.lay(rust * .7 * step(.58, .72, cloud(c.P, .16, seed + 9, 3)), colour); c.col = c.col * (1 + (gain - 1) * up)[:, None]
    return paint
def lid_paint(base=WHITE, r=20., rust=.5, seed=5, ribs=10, colour=IRONRED):
    """Seen from above: plates like slices of a cake, rust at the seams and round the hatch. Painted a third darker than the sides"""
    def paint(c):
        q = np.hypot(c.b, c.c); a = np.arctan2(c.c, c.b) / (2 * np.pi) * ribs; c.lay(c.all, base * .76, .75); blotch(c, 1.06, .90, .07, seed); d = np.abs(a - np.round(a)) * 2 * np.pi / ribs * q; c.col = c.col * (1 - .16 * np.exp(-(d / .25) ** 2) - .12 * np.exp(-((q - r * .55) / .25) ** 2))[:, None]
        c.lay(rust * step(.50, .72, cloud(c.P, .13, seed + 2, 3)) * (.4 + .6 * step(r * .6, r, q)), colour * .8); c.lay(rust * .7 * step(r - .4, r - 1.6, q) * step(r - 3.4, r - 1.8, q), colour * .8)
    return paint
def bars(b, ends, t=.45, paint=None, wide=None, **k):
    """Straight square bars from (x, y, z) to (x, y, z), 8 triangles each, all with one picture: rails, posts, braces. wide: how deep they are, where that is not t"""
    w, h = t / 2, (wide or t) / 2; P = np.array([(x, y, z) for x in (0, 1) for y, z in ((-w, h), (-w, -h), (w, -h), (w, h))], float); sheets = [Sheet(P, unit(P * (0, 1, 1)), np.array([(x, i * t) for x in (0, 1) for i in range(4)], float), np.array([q for i in range(4) for j in [(i + 1) % 4] for q in ((i, j, 4 + j), (i, 4 + j, 4 + i))]))]; at = []
    for a, e in ends: M = along(a, e); M[:3, 0] *= math.dist(a, e); at.append(M)
    if at: b.share(sheets, paint if paint is not None else sheet_metal(rgb(84, 82, 78), .5), at, **{'fine': 2., **k})
def guard(b, path, high=3., gap=6.5, paint=None, t=.34, mid=True):
    """A rail along a path of (x, y, z)"""
    p = np.array(path, float); ends = []
    for a, e in zip(p, p[1:]): n = max(1, round(math.dist(a, e) / gap)); ends += [(a + (e - a) * i / n, a + (e - a) * i / n + up_ * high) for i in range(n + 1)] + [(a + up_ * h, e + up_ * h) for h in ((high, high * .5) if mid else (high,))]
    bars(b, ends, t, paint)
def cage(b, x, y, z, size=12., high=4.2, M=None, lid=True):
    """A platform of grating with a rail all round"""
    w = size / 2; held = b.lean; b.on('body', lean=M); coat = sheet_metal(rgb(84, 88, 84), .3)
    def skin(c): coat(c); d = np.maximum(np.abs(c.a), np.abs(c.b)); c.lay((c.LN[:, 2] > .5) * step(w - .5, w - .9, d) * (1 - np.maximum(ridges(c.a, 2.4), ridges(c.b, 2.4)) ** 3) * .8, DARK * 1.1); c.lies -= .5
    b.box((x - w, x + w), (y - w, y + w), (z - 1.4, z), skin, w=.2); guard(b, [(x + a * (w - .3), y + e * (w - .3), z) for a, e in ((-1, -1), (1, -1), (1, 1), (-1, 1), (-1, -1))], high, 13, coat, .46); b.on('body'); b.lean = held
def climb(b, a, e, wide=2., paint=None, out=None):
    """A ladder as one flat board with its rungs painted: nobody sees more of it from where one plays, and a real one has 300 triangles"""
    M = along(a, e); steel_ = rgb(104, 98, 90)
    def skin(c): q = np.abs(c.b); c.lay(c.all, DARK * 1.3); c.lay(np.maximum(step(wide / 2 - .55, wide / 2 - .4, q), band(-.24, .24, (c.a % 2.2) - 1.1, .1)), steel_ * 1.3); c.lies -= 1
    gla.plain_box(b, (0, math.dist(a, e)), (-wide / 2, wide / 2), (-.15, .15), skin, at=[M])
def cisterns(b, places, z, high, r, cone=1.4, base=WHITE, rust=.85, seed=3, cols=20, hatch=.34, ladder=0., rim_=.5, course=8., lid=None):
    """Standing tanks of one size, (x, y, degrees): each shows another side of the same rust. Those that a fire has reached (b.soot) are crumpled: (x, y, degrees, by how much)"""
    prof = [(high - 1.1, r), (high - 1.1, r + rim_), (high - .1, r + rim_), (high - .1, r - .5)]
    def net(dent=0, seed=3):
        side, top = lathe([(-2., r)] + [(high * t, r) for t in (.25, .5, .75)] * (dent > 0) + prof, cols, .22), lathe([(high - .1, r - .4), (high + cone * .5, r * .5), (high + cone, .6), (high + cone, 0)], cols, 0)
        for sh in (side + top) * (dent > 0): a = np.arctan2(sh.at[:, 2], sh.at[:, 1]); h = np.clip(sh.at[:, 0] / high, 0, 1); w = (.5 + .5 * np.sin(a * 3 + seed + 2.2 * h)) ** 2 * np.sin(np.pi * np.clip(h * .8 + .1, 0, 1)) + .35 * np.sin(a * 5 + seed * 2) * h; sh.at = np.c_[sh.at[:, 0] - dent * .7 * h ** 3 * (.5 + .5 * np.sin(a + seed)) * (1 + (np.hypot(sh.at[:, 1], sh.at[:, 2]) < r * .7) * .8), sh.at[:, 1:] * (1 - dent / r * np.clip(w, -.4, 1))[:, None]]
        return side, top
    at = lambda p: put((*p[:2], z), turned(('z', p[2]))) @ put((0, 0, 0), UP); calm = [p for p in places if len(p) < 4 or not p[3]]; coat, cover = around(plates(base, course, high, rust, seed)), lid if lid is not None else lid_paint(base, r, rust, seed)
    for group, dent in [(calm, 0)] * bool(calm) + [([p], p[3]) for p in places if len(p) > 3 and p[3]]: side, top = net(dent, seed + len(group)); b.share(side, coat, [at(p) for p in group]); b.share(top, cover, [at(p) for p in group])
    if hatch: b.share(lathe([(high + cone * .4, r * hatch), (high + cone + .5, r * hatch), (high + cone + .5, r * hatch - .5), (high + cone + .2, 0)], 12, .12), sheet_metal(base * .62, rust), [at(p) for p in places], fine=.8)
    for p in places:
        t = math.radians(p[2] + ladder); o = V(math.cos(t), math.sin(t)) * (r + .5); casts_round(b, *p[:2], [(z - 1, r - .3), (z + high - .4, r - .3)])
        if len(p) < 4 or not p[3]: climb(b, (*(V(*p[:2]) + o), z), (*(V(*p[:2]) + o), z + high + .5))
def torn(b, x, y, z, high, r, left=.35, base=WHITE, rust=.8, seed=3, cols=30, lean=None, lid=True, heap=BROWN_EARTH):
    """What is left of a tank: its wall torn to between `left` and all of its height, and its lid lying in it"""
    g = np.random.default_rng(seed); ph = g.uniform(0, 6, 3)
    wild = g.uniform(-1, 1, 40)
    def top(a): w = .5 + .30 * np.sin(a + ph[0]) + .16 * np.sin(2 * a + ph[1]); u = (a % (2 * np.pi)) * 2.3; i = np.floor(u).astype(int); tear = wild[i % 14] * (1 - (u - i)) + wild[(i * 3 + 20) % 40] * (u - i) ** 3; return high * np.clip(left + (1 - left) * w + .17 * tear, .12, 1)
    def wall(c): c.t, c.s = np.arctan2(c.y - y, c.x - x) * r, c.z - z; plates(base, 8., high, rust, seed)(c); k = top(np.arctan2(c.y - y, c.x - x)); c.lay(.85 * step(5, .5, k - (c.z - z) + 3 * (cloud(c.P, .3, seed, 2) - .5)) * (k < high * .97), IRONRED * .6)
    def inner(c): c.lay(c.all, base * .42, .8); c.lay(.7 * step(.42, .6, cloud(c.P, .12, seed, 3)), IRONRED * .62)
    held = b.lean; b.on('body', lean=lean)
    shell(b, (x, y, z), [(-1.5, r), (high * .33, r), (high * .66, r), (high, r)], .5, wall, inner, lambda a: np.maximum(top(a), 2.), cols, sheet_metal(base * .6, .7)); b.add(lathe([(.4, r - .6), (.4, 0)], 14, 0), heap * .8, put((x, y, z), UP), fine=.4)
    if lid: M = put((x + r * .12, y - r * .1, z + high * left * .62), turned(('x', g.uniform(8, 22)), ('y', g.uniform(-22, 22)))) @ put((0, 0, 0), UP); b.add(lathe([(0, r * .9), (r * .05, r * .5), (r * .03, 0)], 16, 0), lid_paint(base, r * .9, rust, seed), M)
    b.on('body'); b.lean = held; casts_shell(b, x, y, [(z, r - .25), (z + high * (left + .25), r - .25)], .6)

def stack_(b, x, y, z, high, r, top=None, paint=None, cols=14, lip=.5, cut=None, seed=3, crown=2.2):
    """cut: the height above z at which it has broken off"""
    t = top or r * .7
    if cut is None:
        coat = around(b.painter(paint))
        def skin(c): coat(c); q = np.hypot(c.b, c.c); inside = step(t - .1, t - .5, q) * (c.a > high - 3.6); c.lay(inside, DARK * .6); c.lies -= inside; c.lay(.5 * step(high - 6, high, c.a + 2 * (cloud(c.P, .5, 3, 2) - .5)) * (1 - inside), SOOT)
        b.add(lathe([(0, r), (high - 1.4, t), (high - 1.4, t + lip), (high, t + lip), (high, t - .6), (high - 3, t - .7), (high - 3, 0)], cols, 0), skin, put((x, y, z), UP)); casts_round(b, x, y, [(z, r - .2), (z + high - 1, max(t - .2, .4))], 10); return
    q = r + (t - r) * cut / high; g = np.random.default_rng(seed); ph = g.uniform(0, 6, 2)
    def wall(c): c.t, c.s = np.arctan2(c.y - y, c.x - x) * r, c.z - z; paint(c)
    shell(b, (x, y, z), [(0, r), (cut, q)], min(1.2, q * .32), wall, rgb(54, 46, 40), lambda a: cut * (1 - .5 * (q / cut) * (1.2 + np.sin(a + ph[0]) + .6 * np.sign(np.sin(a * 4 + ph[1])))), cols + 2, rgb(150, 110, 86)); casts_round(b, x, y, [(z, r - .2), (z + cut * .6, q - .2)], 10)
def felled(b, a, e, r0, r1, paint, cols=12, seed=2):
    """A piece of a chimney that lies, open at both ends"""
    long = math.dist(a, e); coat = around(paint)
    def skin(c): coat(c); q = np.hypot(c.b, c.c); c.lay(step(.9, .6, q / np.interp(c.a, (0, long), (r0, r1))) * (np.abs(c.LN[:, 0]) > .7), DARK * .7)
    b.add(lathe([(0, 0), (0, r0), (long * .5, (r0 + r1) / 2), (long, r1), (long, 0)], cols, .12), skin, along(a, e))
def bands(one=rgb(150, 148, 142), two=rgb(128, 52, 46), high=100., n=9, share=.5, start=0., rust=.35):
    """Painted steel with rings of a second colour, sooty above"""
    def paint(c): sheet_metal(one, rust)(c); c.lay(.85 * (c.s > start) * step(share - .02, share + .02, 1 - ((c.s - start) / (high - start) * n % 1)), two); c.lay(.6 * step(high * .8, high, c.s + 3 * (cloud(c.P, .5, 3, 2) - .5)), SOOT)
    return paint
def brick_stack(base=rgb(170, 112, 76), high=80., course=1.7):
    def paint(c): masonry(base, course, 3.4, gain=1.1)(c); joints(c, (high / 6, c.s, 1), dark=.3, wide=.5); c.lay(.75 * step(high * .72, high, c.s + 6 * (cloud(c.P, .3, 3, 2) - .5)), SOOT * 1.2); c.lay(.35 * step(.52, .7, cloud(c.P, .14, 5, 3)), SOOT * 1.3)
    return paint

PIPES = (rgb(126, 126, 124), rgb(108, 102, 96), rgb(138, 104, 72), rgb(92, 100, 106))
def rack(b, a, e, z, wide=9., n=4, r=1., every=13., colours=PIPES, post=.55, ground=0., deck=None, bend=0., seed=1, top=None):
    """n pipes side by side, at the height z from a (x, y) to e, on trestles each `every` units. bend: they sag so far in the middle, broken."""
    a, e = V(*a), V(*e); d = e - a; long = np.linalg.norm(d); d = d / long; s = V(-d[1], d[0]); k = max(1, round(long / every)); at = [a + d * long * (i + (.5 if k < 2 else 0)) / max(k, 1) for i in range(k + 1 if k > 1 else 1)]; steel_ = sheet_metal(rgb(88, 84, 80), .5); g = np.random.default_rng(seed)
    if not bend:
        at = [p + d * (.8 if i == 0 else -.8 if i == len(at) - 1 else 0) for i, p in enumerate(at)]; w = wide * .42; M = [put((*p, 0), np.stack([V(*d, 0), V(*s, 0), up_], 1)) for p in at]
        for y, h in (((-w - post, -w + post), (ground - 2, z - r)), ((w - post, w + post), (ground - 2, z - r)), ((-wide * .5, wide * .5), (z - r - post * 2, z - r)), ((-w, w), (ground + (z - ground) * .42, ground + (z - ground) * .42 + post))): gla.plain_box(b, (-post, post), y, h, steel_, at=M)
    for i in range(n):
        w = (i - (n - 1) / 2) * (wide * .86 / max(n, 1)); q = r * (1.25 if i == n // 2 else .9); m = (a + e) / 2 + s * w; col = colours[i % len(colours)]; off = g.uniform(-1, 1, 2) * bend * .3; path = [(*(a + s * w), z)] + ([(*(m + off), z - bend * g.uniform(.6, 1))] if bend else []) + [(*(e + s * w), z)]; b.tube(path, q, around_tube(col, i), 6 if r > .9 else 5)
    if top is not None: b.casts([(*(p + s * w * wide * .5),) for p, w in ((a, -1), (e, -1), (e, 1), (a, 1))], (z - r, z + r * .6))
def around_tube(colour, seed=1):
    """A pipe: bands of its clamps, rust in patches, lighter above"""
    def paint(c): c.lay(c.all, colour, .6); blotch(c, 1.1, .88, .1, seed); c.lay(.5 * step(.54, .72, cloud(c.P, .17, seed + 3, 3)), IRONRED * .9); c.lies -= .25; c.holds = .8
    return paint
@functools.cache
def _runs(wide, high, seed, pitch, along_):
    """Pipes on a grid of `pitch`, each with two to four bends: (colour, [(corner, corner), ..]), the lowest first. along_: how much likelier a run goes along u than along v"""
    g = np.random.default_rng(seed); n, m = int(wide / pitch) + 1, int(high / pitch) + 1; out = []
    for _ in range(int(n * m / 4.6) + 9):
        p = V(g.integers(0, n + 1), g.integers(0, m + 1)); way = g.uniform() < along_; line = [p]
        for _ in range(g.integers(2, 5)): p = p + (V(1, 0) if way else V(0, 1)) * g.choice((-1, 1)) * g.integers(2, 11 if way == (along_ >= .5) else 7); line.append(p); way = not way
        out.append((int(g.choice(5, p=(.26, .30, .10, .22, .12))), [(a * pitch, e * pitch) for a, e in zip(line, line[1:])]))
    return out
BLUISH, PALER = (rgb(84, 97, 110), rgb(92, 95, 94), rgb(134, 118, 74), rgb(60, 69, 79), rgb(104, 92, 78)), (rgb(176, 166, 140), rgb(144, 138, 124), rgb(158, 134, 76), rgb(112, 114, 112), rgb(128, 108, 86))
def tangle(c, u, v, wide, high, seed=1, pitch=2.7, along_=.5, r=.66, tones=BLUISH):
    """Pipes over pipes, seen from above or from the side: round and lit, each with its shadow on those below it, black between them. tones: five colours of pipes"""
    tones = np.array(tones); c.lay(c.all, rgb(17, 18, 19), 1.); q = np.c_[u, v]
    pipe = np.zeros(len(u))
    for tone, runs in _runs(round(wide), round(high), seed, pitch, along_):
        d = np.full(len(u), 99.); side = np.zeros(len(u))
        for a, e in runs: w = e - a; t = np.clip(((q - a) @ w) / max(w @ w, 1e-6), 0, 1); off = q - a - t[:, None] * w; l = np.linalg.norm(off, axis=1); new = l < d; d = np.where(new, l, d); side = np.where(new, off @ V(.45, .9), side)
        c.col = c.col * (1 - .6 * step(r + .75, r, d))[:, None]; on = step(r + .06, r - .1, d); pipe = np.maximum(on, pipe * (1 - .6 * step(r + .75, r, d))); c.lay(on, tones[tone]); c.col = c.col * (1 + on * (.62 * np.clip(1 - (d / r) ** 2, 0, 1) - .42 + .30 * np.clip(side / r, -1, 1)))[:, None]
    c.lay(.45 * step(.56, .70, cloud(c.P, .2, seed + 30, 3)), IRONRED * .6); c.lies -= 1 - .5 * pipe; c.holds = .9 * pipe; c.edge.fill(9.)          # snow lies on the pipes and not in the black between them, also when the works are hit
def tray(b, x, y, z, seed=1, along_=.5, legs=(), pitch=2.7, M=None, **k):
    """A block full of pipes: from above and from all sides one sees only them. legs: what it stands on, (x, y)"""
    l, w, h = x[1] - x[0], y[1] - y[0], z[1] - z[0]
    def paint(c): up = np.abs(c.N[:, 2]) > .5; face_ = np.abs(c.LN[:, 0]) > .5; tangle(c, np.where(up, c.a + l / 2, np.where(face_, c.b + w / 2, c.a + l / 2)), np.where(up, c.b + w / 2, c.c), max(l, w), max(w, h), seed, pitch, along_, **k); c.col = c.col * np.where(up, .84, 1.12)[:, None]
    gla.plain_box(b, (-l / 2, l / 2), (-w / 2, w / 2), (0, h), paint, at=[put(((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, z[0])) if M is None else M], fine=1.25); legs and bars(b, [((*q, -1), (*q, z[0] + .3)) for q in legs], 1.1, sheet_metal(rgb(60, 66, 72), .45))
def grate(b, a, e, wide=5., z=10., z1=None, rail=True, paint=None, both=True, thick=.5, pitch=1.3, high=3.):
    """A walk from a to e (x, y), at the height z, or rising to z1 as a stair does: bars one sees as bars, and a rail on both sides"""
    a, e = V(*a), V(*e); z1 = z if z1 is None else z1; M = along((*a, z), (*e, z1)); long = math.dist((*a, z), (*e, z1)); coat = sheet_metal(rgb(84, 86, 84), .35) if paint is None else paint
    def skin(c): coat(c); c.lay((c.LN[:, 2] > .5) * step(wide / 2 - .3, wide / 2 - .6, np.abs(c.b)) * (.25 + .5 * ridges(c.a, pitch)), DARK * 1.1); c.lies -= .5
    b.box((0, long), (-wide / 2, wide / 2), (-thick, 0), skin, at=[M], w=.12); s = V(*M[:2, 1]) * (wide / 2 - .2)
    if rail: [guard(b, [(*(a + s * w), z), (*(e + s * w), z1)], high, 7, coat) for w in ((1, -1) if both else (1,))]

# ---------------------------------------------------------------- the long low halls of a works
def long_hall(b, q, high, bays, wall, coping, roof, inside=None, window=(.62, 6., 16., 2.6), glass_=rgb(92, 98, 96), post=rgb(110, 84, 62), doors=(), blind=(), bites=(), holes=(), sink=None, floors=(), pier=(2., .7), rim_=1.9, lit=4, seed=0, every=1, level=1.5):
    """A hall of one storey, q its x and y from and to. bays: how many in its long and in its short sides; window: share of a bay, from, to, how round. doors: (side, at, wide, high, kind). blind: (side, bay) without a window. holes: (x, y, (rx, ry)) in its roof. level: how far its roof lies below the edge. every: a window only in each second, third .. bay. sink: f(x, y), how far its roof has come down."""
    plan = rect(*q); share, lo, hi, arch = window; since, casts = len(b.pieces), len(b.cast); long_x = q[1] - q[0] > q[3] - q[2]; n = [bays[0] if (s % 2 == 0) == long_x else bays[1] for s in range(4)]; taken = {(s, i) for s, at, wide, *_ in doors for i, m in enumerate(spread(side_of(plan, s), n[s])) if abs(m - at) < wide / 2 + (side_of(plan, s) - 4) / n[s] * share / 2 + .3} | set(blind) | {(s, i) for s in range(4) for i in range(n[s]) if i % every}
    open_ = [o for s in range(4) for o in storeys(b, plan, s, n[s], [(lo, hi)], share, lit=lit, seed=seed, skip=lambda i, j, s=s: (s, i) in taken, hollow=b.ruin and bool(bites), cols=3, rows=3, post=.55, stone=post, glass_=glass_, arch=arch)] + [door(s, at, wide, 0, h, rgb(92, 96, 94), kind, frame=.6) for s, at, wide, h, kind in doors]
    house(b, plan, (-2, high - 1.6), 1.2, open_, bites, wall, inside if inside is not None else masonry(OCHRE * .5, 1.7, 3.4), fine=.72); b.bites = bites
    for s in range(4): piers(b, plan, s, [m for m in [2 + (side_of(plan, s) - 4) * i / n[s] for i in range(n[s] + 1)] if not any(d[0] == s and abs(d[1] - m) < d[2] / 2 + 1 for d in doors)], pier[0], pier[1], (-1, high - 2), wall, fine=.8)
    p = EDGE_(q, .7); b.roof(p, high - level, rim_, level, 2.7 - level, bites, [ragged(x, y, r, i + 3 + seed, 13) for i, (x, y, r) in enumerate(holes)], roof, coping); b.casts(EDGE_(q, -.1), (-1, high - .6 - (4 if sink else 0)))
    if b.hurt and (bites or holes): inside_of(b, plan, (), bites)
    for x, y, (r, w) in holes: b.rods([((x - r - 3, y + k * w, high - 4), (x + r + 3, y + k * w * .8, high - 4.3)) for k in (-.5, .2, .8)], .45, rgb(64, 50, 40)) if sink is None else None
    if sink: sunk(b, sink, high * .35, high - 2, b.pieces[since:])
def hall_rubble(b, q, wall, inside, roof, colour, high=(3, 11), seed=1, gone=(), hills=3, size=10, plates_=2, doors=()):
    """The same hall as rubble: stumps, a row of hills along it, pieces of its roof on them"""
    g = np.random.default_rng(seed); plan = rect(*q); stumps(b, plan, high, paint=wall, inside=inside, gone=gone, seed=seed); b.floor(EDGE_(q, -1), .5, rgb(86, 78, 66), fine=.5); long_x = q[1] - q[0] > q[3] - q[2]; (a, e), (c, d) = (q[:2], q[2:]) if long_x else (q[2:], q[:2]); w = (d - c) / 2
    for i in range(hills):
        t = a + (e - a) * (i + .5) / hills + g.uniform(-4, 4); s = (c + d) / 2 + g.uniform(-.25, .25) * w; r = (e - a) / hills * g.uniform(.48, .68); at = (t, s, .4) if long_x else (s, t, .4); rubble(b, at, (r, w * .92) if long_x else (w * .92, r), size * g.uniform(.7, 1.1), colour, 14, seed * 7 + i)
        if i < plates_: l = r * .62; M = put((at[0] + g.uniform(-3, 3), at[1] + g.uniform(-3, 3), size * .8), turned(('x', g.uniform(-16, 16)), ('y', g.uniform(-16, 16)), ('z', g.uniform(-30, 30)))); k = (l, w * .62) if long_x else (w * .62, l); plate(b, rect(-k[0], k[0], -k[1], k[1]), M, 1.1, roof, (), [(k[0], k[1], w * .5), (-k[0], -k[1], w * .35)], seed=seed + i)
    b.casts(EDGE_(q, -1), (-1, high[1] * .5))

