# What stands round each building of the GLA while it is built: `site`, a fence of old planks and what lies ready behind it (the game's _a4), and `scaffold` (_a6), blocks of poles tied together with rope, which rise one after the other round the house that grows inside. Workers build here with what they find: crooked poles, cloth, clay, old sheets.
#   make.py gla_site OUT.glb --state barracks_site        make.py gla_site OUT.glb --state barracks_scaffold
# One line for each building in SITES. In the game all of a site comes up at once, so all of ours hangs on one part of it, the fence; each block of the scaffold on its own. Where one of the game's models begins elsewhere in the ground there is a file of the same with one word more (`_low`, `_up`): the table says how far each part has come when it stands.
# A word more as well for winter, whose wood is bleached and hung with ice (`_snow`), and where the fence runs elsewhere by night (`_night`). `REPLACES` at the end of the table has them all.
from buildings.gla_parts import *
from vehicles import kit as tank

# What wood looks like, by season: poles are peeled and golden, the battens across them brown and rust-red; in winter all of it is bleached and grey with frost, as people know these sites on snow
SUMMER = dict(poles=[rgb(240, 200, 92), rgb(216, 170, 72), rgb(178, 135, 70)], battens=[rgb(200, 158, 84), rgb(170, 116, 64)], planks=[rgb(204, 186, 154), rgb(140, 122, 98), rgb(104, 88, 70), rgb(216, 192, 150), rgb(160, 114, 72)], frost=0., shine=V(.34, .28, .15), fence=V(.27, .25, .21))
WINTER = dict(poles=[rgb(216, 202, 188), rgb(198, 182, 168), rgb(178, 160, 146)], battens=[rgb(196, 168, 146), rgb(182, 142, 112)], planks=[rgb(224, 208, 194), rgb(196, 178, 162), rgb(172, 150, 134), rgb(232, 220, 206), rgb(200, 158, 130)], frost=.8, shine=V(.32, .31, .29), fence=V(.27, .26, .24))
AGE = dict(SUMMER)                                                             # the one for the file that is being made
GREY = SUMMER['planks']
FROST = rgb(226, 232, 240)
ROPE, BURLAP, CLAY_, LOAM = rgb(222, 200, 150), rgb(190, 162, 112), rgb(190, 142, 92), rgb(160, 120, 77)
LONG = (4., 7., 11., 17., 25., 36.)                                                                                # poles are cut to these lengths, and drawn a little longer or shorter


# ---------------------------------------------------------------- poles
def frosted(c, much=1.):
    """Hoar frost in winter: a pale veil over the upper sides, thicker here than there"""
    k = AGE['frost'] * much
    if k: c.lay(k * (.25 + .6 * step(.1, .8, np.abs(c.N[:, 2]))) * step(.36, .60, cloud(c.P, .45, 77, 3)), FROST)
def wood(tone, long, shine=0.):
    """A peeled pole: knots, a darker end, and rope round it where it is tied to others"""
    def paint(c):
        c.lay(c.all, tone, .85); c.col = c.col * (.90 + .20 * cloud(np.c_[c.a * .35, c.b * 2, c.c * 2], 1., int(long), 2))[:, None]; near = np.minimum(c.a, long - c.a); c.lay(.5 * step(1.1, .2, near), tone * .5)
        for at in (1.3, long - 1.3, *np.arange(17., long - 6, 17.)): q = np.abs(c.a - at); c.lay(.6 * step(.72, .52, q), ROPE * (.72 + .28 * np.abs(np.sin(c.a * 9)))[:, None]); c.col = c.col * (1 - .28 * np.exp(-((q - .85) / .2) ** 2))[:, None]
        frosted(c); c.lies -= .6; c.glow = c.glow + shine * c.col; c.free = c.all * .8
    return paint
def sawn(tone, long, wide, shine=0.):
    """A batten: a rough board with a nail at each end, its edges lighter, its tone another one every few units"""
    def paint(c):
        c.lay(c.all, tone, .9); c.col = c.col * (.80 + .40 * cloud(np.c_[c.a * .22, c.b * 1.6, c.c], 1., 5 + int(long), 2))[:, None] * (1 - .16 * step(.50, .62, cloud(np.c_[c.a * .12, c.a * 0, c.a * 0], 1., 9, 2)))[:, None]; flat = np.abs(c.LN[:, 2]) > .5; c.col = c.col * (1 + .16 * flat * step(.5, .15, wide / 2 - np.abs(c.b)))[:, None]; near = np.minimum(c.a, long - c.a); c.lay(.8 * flat * step(.30, .18, np.hypot(near - .9, c.b)), DARK); c.lay(.35 * step(1., .1, near), tone * .5)
        frosted(c); c.lies -= .5; c.glow = c.glow + shine * c.col; c.free = c.all * .8
    return paint
def pole(long, r, cols):
    """A pole along X in as few corners as there can be: its picture goes round half of it and back again, so no corner is there twice"""
    w = np.arange(cols) * 2 * np.pi / cols + np.pi / 4; n = np.stack([0 * w, np.cos(w), np.sin(w)], 1); round_ = np.minimum(np.arange(cols), cols - np.arange(cols) if cols > 3 else 9) * 2 * r * math.sin(np.pi / cols); i, j = np.arange(cols), (np.arange(cols) + 1) % cols
    return [Sheet(np.r_[n * r, n * r * .86 + V(long, 0, 0)], np.r_[n, n], np.r_[np.c_[0 * w, round_], np.c_[0 * w + long, round_]], np.r_[np.c_[i, j, j + cols], np.c_[i, j + cols, i + cols]])]
def poles(b, ends, r=.45, tone=0, cols=4, shine=0.):
    """Poles from a to e, each from one of a few pictures. Hundreds of them stand on one site. shine: how much of them one still sees by night, when lamps hang on the fence"""
    kinds = {}
    for a, e in ends: l = math.dist(a, e); k = min(LONG, key=lambda q: abs(math.log(q / l))); kinds.setdefault(k, []).append(along(a, e) @ np.diag([l / k, 1, 1, 1]))
    for k, places in kinds.items(): b.add(pole(k, r, cols), wood(AGE['poles'][tone], k, shine), places, fine=.8)
def batten(long, wide, thick):
    """A board along X whose broad side looks along Z, in eight corners: both its sides have the same picture"""
    y, z = np.array([(1, -1), (1, 1), (-1, 1), (-1, -1)], float).T * .5; P = np.stack([0 * y, y * wide, z * thick], 1); n = unit(np.c_[0 * y, y * .9, z * 2.4]); i = np.array([1, 2, 3, 0]); j = (i + 1) % 4
    return [Sheet(np.r_[P, P + V(long, 0, 0)], np.r_[n, n], np.r_[P[:, :2], P[:, :2] + V(long, 0)], np.r_[np.c_[i, j, j + 4], np.c_[i, j + 4, i + 4]][:, ::-1], lambda q: wide / 2 - np.abs(q[:, 1]))]
def battens(b, rows, wide=1.9, thick=.5, shine=0.):
    """Flat boards: (from, to, which way their broad side looks, which of the two tones)"""
    kinds = {}
    for a, e, out, tone in rows: a, e = V(*a), V(*e); l = math.dist(a, e); k = min(LONG, key=lambda q: abs(math.log(q / l))); x = (e - a) / l; o = unit(V(*out) - x * (V(*out) @ x)); kinds.setdefault((k, tone), []).append(put(a, np.stack([x, np.cross(o, x), o], 1)) @ np.diag([l / k, 1, 1, 1]))
    for (k, tone), places in kinds.items(): b.add(batten(k, wide, thick), sawn(AGE['battens'][tone], k, wide, shine), places, fine=.7)
def icicles(b, spans, seed=1):
    """Ice that hangs from beams, below a rim of snow: (from, to, which way one sees it), each one of three pieces, drawn longer or shorter"""
    L = 16.; kinds = [[], [], []]
    for i, (a, e, out) in enumerate(spans): d = (e - a) / math.dist(a, e); kinds[i % 3].append(put(a + V(*out) * .75, np.stack([d, V(0, 0, 1.), np.cross(d, V(0, 0, 1.))], 1)) @ np.diag([math.dist(a, e) / L, 1, 1, 1]))
    def ice(c): c.lay(c.all, mix(rgb(236, 246, 255), rgb(192, 216, 242), step(-1., -4.2, c.b)), .5); c.glow = c.glow + .26 * c.col; c.bare = c.all; c.lies -= 1; c.free = c.all
    for k, places in enumerate(kinds):
        g = np.random.default_rng(seed + k); n = 7; x = np.linspace(0, L, n + 1); low = [(u, -.9 - .5 * g.uniform()) for u in x]; tips = [((x[i] + x[i + 1]) / 2 + g.uniform(-.3, .3), -g.uniform(1.8, 3.2) - (2.2 if g.uniform() < .35 else 0)) for i in range(n)]; q = panel(np.eye(4), [(0, .9), *[q for i in range(n) for q in (low[i], tips[i])], low[-1], (L, .9)]); q.normal = np.broadcast_to(unit(V(0, 1., .7)), q.normal.shape); q.tri = np.r_[q.tri, q.tri[:, ::-1]]
        if places: b.add([q], ice, places, fine=.5)
def on_wall(at, out):
    """A plane at this place that looks along `out` (x, y): X to the right, Y up"""
    o = unit(V(*out, 0)); M = np.eye(4); M[:3, :3] = np.stack([V(-o[1], o[0], 0), up_, o], 1); M[:3, 3] = at; return M
def cloth(b, M, wide, high, paint, belly=1., seed=1, torn=.25):
    """Cloth that hangs from a pole: its upper edge through the middle of M, X along it, Y up, Z outwards. Its lower edge is uneven; one sees both sides"""
    g = np.random.default_rng(seed); u = np.linspace(-.5, .5, 6); v = np.linspace(0, 1, 4)[:, None]; low = 1 - torn * g.uniform(0, 1, 6); net = np.stack([u * wide * (1 - .05 * v), -v * high * low - .8 * (1 - (2 * u) ** 2) * (1 - v) * .9, belly * np.sin(np.pi * v ** .8) * (1 - (1.6 * u) ** 2) + .35 * np.sin(u * 17 + seed) * v], -1)
    for s in (1, -1): q = net if s > 0 else net[:, ::-1]; n = men.normals(q, False); n = n * np.sign((n[..., 2] * s).sum()); b.add([grid(q, n)], paint, M, fine=.9)
def stripes_(one, two, wide=2.8): return lambda c: (c.lay(c.all, one, .95), c.lay(band(0, .42, c.a / wide % 1, .05), two), blotch(c, 1.1, .82, .25, 5), np.multiply(c.col, (.86 + .28 * cloud(c.P * V(1.4, 1.4, .3), .5, 4, 2))[:, None], out=c.col))
def sacking(tone=BURLAP): return lambda c: (c.lay(c.all, tone, .95), blotch(c, 1.12, .82, .2, 8), c.lay(.7 * step(.60, .62, cloud(c.P, .16, 3, 2)), tone * V(.8, .74, .66)), np.multiply(c.col, (.84 + .32 * cloud(c.P * V(1.6, 1.6, .3), .5, 4, 2))[:, None], out=c.col))

def slanting(m, n, free=lambda u, v: True, most=2.):
    """Long lines that cross a field of m by n bays from edge to edge, aslant to the left and to the right: with the frame round each bay they make the large rhombs by which one knows this scaffold. Out: (which way, from, to) in bays, each at most so many bays long"""
    rows = []
    for s in (1, -1):
        for k in range(-n - 1, m + n + 1):
            half = [(t, t + .5) for t in np.arange(0, n, .5)]; line = []          # along v, in halves of a bay
            for v0, v1 in half:
                u0, u1 = (k + .5 + s * v for v in (v0, v1)); inside = min(u0, u1) > -1e-6 and max(u0, u1) < m + 1e-6 and free((u0 + u1) / 2, (v0 + v1) / 2)
                if inside and line and len(line) < most * 2: line.append((u1, v1))
                else:
                    if len(line) > 1: rows.append((s, line[0], line[-1]))
                    line = [(u0, v0), (u1, v1)] if inside else []
            if len(line) > 1: rows.append((s, line[0], line[-1]))
    return rows
def scaffold(b, x, y, z, seed=0, foot=False, covered=(), beside=()):
    """A block of it: a cage of thick golden poles, tied and nailed with broad brown battens that run aslant over several bays, on its four sides and on its top. foot: it stands on the ground; covered: fields (x, y) of it on which another block stands; beside: those of blocks as high as it: where they meet there are poles and no battens, or it is a thicket inside"""
    BAY = 17.5; g = np.random.default_rng(seed); P = np.array([(x[0], y[0]), (x[1], y[0]), (x[1], y[1]), (x[0], y[1])], float); hi = z[1] - .6; n = max(1, round((hi - z[0]) / 19)); levels = np.linspace(z[0], hi, n + 1); up, rails, joists, slant, ice = [], [], [], [], []; shake = lambda s=.4: g.uniform(-s, s); tone = lambda: int(g.uniform() < .36); wild = lambda a, e, by=.6: (a - (e - a) / np.linalg.norm(e - a) * g.uniform(.1, by), e + (e - a) / np.linalg.norm(e - a) * g.uniform(.1, by))
    cut = lambda a, e, most=36.: [(a + (e - a) * s, a + (e - a) * t) for m in [max(1, math.ceil(math.dist(a, e) / most))] for s, t in [(i / m, (i + 1) / m) for i in range(m)]]
    for i, (a, e) in enumerate(zip(P, np.roll(P, -1, 0))):
        long = math.dist(a, e); m = max(1, round(long / BAY)); d = (e - a) / long; out = V(d[1], -d[0], 0); at = lambda u, v, by=0.: V(*(a + (e - a) * u / m), levels[0] + (levels[-1] - levels[0]) * v / n) + out * by
        up += [((p[0] + shake(.3), p[1] + shake(.3), z[0] - (1.5 if foot else .6)), (p[0] + shake(), p[1] + shake(), z[1] + g.uniform(-.2, 1.8))) for p in [a + (e - a) * t for t in np.linspace(0, 1, m + 1)[:-1]]]
        for h in levels[1:]:
            for j, (s, t) in enumerate(cut(a - d * g.uniform(1., 2.4), e + d * g.uniform(1., 2.4))): over = d * (1.8 if j else 0); rails.append(((*(s - over + out[:2] * .8), h + shake(.3) + .7 * (j % 2)), (*(t + out[:2] * .8), h + shake(.3) + .7 * (j % 2))))
        if any(u[0] < (a + e)[0] / 2 + out[0] * 2 < u[1] and v[0] < (a + e)[1] / 2 + out[1] * 2 < v[1] for u, v in beside): continue
        for s, q, r in slanting(m, n): q, r = wild(at(*q, 1.5 if s > 0 else -.9), at(*r, 1.5 if s > 0 else -.9)); slant.append((q + V(0, 0, shake()), r + V(0, 0, shake()), out, tone()))
        if AGE['frost']:
            for h in levels[1:]:
                for j in range(m):
                    if g.uniform() < (.9 if h == levels[-1] else .25): ice.append((at(j + .04, 0, .8) * (1, 1, 0) + V(0, 0, h - .6), at(j + .96, 0, .8) * (1, 1, 0) + V(0, 0, h - .6), out))
    m, k = (max(1, round((q[1] - q[0]) / BAY)) for q in (x, y)); at = lambda u, v, h: V(x[0] + (x[1] - x[0]) * u / m, y[0] + (y[1] - y[0]) * v / k, hi + h); open_ = lambda u, v: not any(p[0] < at(u, v, 0)[0] < p[1] and q[0] < at(u, v, 0)[1] < q[1] for p, q in covered)
    for i in range(1, m): joists += [(s, t) for s, t in cut(at(i, 0, .2) - (shake(), 1.2, 0), at(i, k, .2) + (shake(), 1.2, 0))]
    for j in range(1, k): joists += [(s, t) for s, t in cut(at(0, j, 1.1) - (1.2, shake(), 0), at(m, j, 1.1) + (1.2, shake(), 0))]
    for s, q, r in slanting(m, k, open_): q, r = wild(at(*q, 1.9 if s > 0 else 1.45), at(*r, 1.9 if s > 0 else 1.45)); slant.append((q, r, (0, 0, 1.), tone()))
    shine = AGE['shine']; poles(b, up, .84, seed % 2, 4, shine); poles(b, rails, .74, 0, 4, shine); poles(b, joists, .68, (seed + 1) % 2, 4, shine); battens(b, slant, shine=(.95 if AGE['frost'] else .55) * shine); icicles(b, ice, seed)
def walk(b, a, e, wide=2.4, seed=1):
    """Planks side by side from a to e (x, y, z), one laid over the next, as somebody has thrown them there"""
    a, e = V(*a), V(*e); long = np.linalg.norm(e - a); m = max(1, round(long / 13)); g = np.random.default_rng(seed); places = [along(a + (e - a) * i / m, a + (e - a) * (i + 1) / m) @ put((0, g.uniform(-.3, .3), .12 * (i % 2)), about('z', g.uniform(-1.6, 1.6))) @ np.diag([long / m / 13, 1, 1, 1]) for i in range(m)]; l = 13.
    def skin(c): i = np.floor((c.b + wide / 2) / (wide / 2)); c.lay(c.all, AGE['planks'][1] * 1.12, .9); c.glow = c.glow + .55 * AGE['shine'] * c.col; c.lies -= .45; c.col = c.col * (.9 + .16 * i)[:, None] * (.84 + .3 * cloud(np.c_[c.a * .3, c.b * 2.5, c.c], 1., 5, 2))[:, None]; joints(c, (wide / 2, c.b, 0), dark=.5, wide=.14)
    plain_box(b, (-.5, l + .5), (-wide / 2, wide / 2), (-.15, .15), skin, at=places)
def ladder(b, a, e, wide=2.2):
    a, e = V(*a), V(*e); s = unit(np.cross(e - a, (0, 0, 1.)) + 1e-9) * wide / 2; n = int(np.linalg.norm(e - a) / 2.2); poles(b, [(a + s, e + s), (a - s, e - s)] + [(a + (e - a) * (i + .7) / n - s, a + (e - a) * (i + .7) / n + s) for i in range(n)], .26, 0, 3)
def hoist(b, at, turn, out=7., deep=14.):
    """A beam that looks out over the edge, with a wheel, a rope and a bucket of clay on it"""
    M = put(at, turned(('z', turn))); p = lambda *q: move(M, V(*q)[None])[0]; poles(b, [(p(-7, 0, .6), p(out, 0, 2.)), (p(-.5, 1.6, -.5), p(out - 2, 0, 1.6)), (p(-.5, -1.6, -.5), p(out - 2, 0, 1.6))], .4, 1); b.rods([(p(out - .8, 0, 1.6), p(out - .8, 0, -deep))], .16, ROPE * .8, 3)
    b.round([(-2.6, 0), (-2.6, .9), (-.3, 1.25), (-.3, 1.05), (-.7, 0)], put(p(out - .8, 0, -deep), UP), lambda c: (c.lay(c.all, rgb(96, 92, 84)), c.lay(step(-1, -.8, c.a) * step(1.1, 1., np.hypot(c.b, c.c)), CLAY_)), 9, w=0)

# ---------------------------------------------------------------- the fence
def plank_wall(kind, wide=18., high=17.3):
    """One piece of the fence as an outline: planks of unlike height side by side, some broken off. Out: the joints between them, the outline"""
    g = np.random.default_rng(40 + kind); n = 8; cuts = np.r_[0, np.cumsum(g.uniform(.75, 1.25, n))]; cuts = cuts / cuts[-1] * wide - wide / 2; tops = high - g.uniform(0, 1.3, n); tops[g.integers(1, n - 1)] -= g.uniform(.8, 2.2); top = []
    for a, e, h in zip(cuts, cuts[1:], tops): s = g.uniform(-.35, .35); top += [(a + .02, h - s), (e - .02, h + s)]
    return cuts, [(-wide / 2, -2.5), (wide / 2, -2.5)] + top[::-1]
def weathered(cuts, top, kind):
    """Old boards: each grey or brown in another way, rust under the nails, their feet dark"""
    def paint(c):
        i = np.clip(np.searchsorted(cuts, c.a) - 1, 0, len(cuts) - 2); tone = np.array(AGE['planks'])[(i * 7 + kind * 3 + i // 3) % len(GREY)]; grain = cloud(np.c_[c.a * 2.6, c.b * .10, i * 3.], 1., 7 + kind, 3); c.lay(c.all, tone, .92); c.col = c.col * ((.50 + 1.0 * grain) if not AGE['frost'] else (.60 + .80 * grain))[:, None]
        gap = np.abs(c.a[:, None] - cuts[None]).min(1); c.col = c.col * (1 - .72 * np.exp(-(gap / .17) ** 2))[:, None]; side = np.abs(c.LN[:, 2]) > .5
        for h in (4.2, 12.2): c.lay(.55 * side * band(h - 3.4, h + .1, c.b, .5) * np.exp(-((c.a - cuts[i] - 1.1) / .35) ** 2), rgb(104, 62, 36)); c.lay(side * (np.hypot(c.a - cuts[i] - 1.1, c.b - h) < .3), DARK)
        c.lay((.6 - .35 * AGE['frost']) * step(3.2, 0, c.b + 2.4 * (cloud(c.L, .4, 3, 2) - .5)), rgb(92, 72, 50)); frosted(c, .55); c.col = c.col * (1 + .75 * step(.55, .15, np.interp(c.a, *top.T) - c.b))[:, None]; c.lies -= .3; c.glow = c.glow + AGE['fence'] * c.col          # the light lies on the upper end of each
    return paint
def board_fence(b, path, high=17.3, piece=18., seed=1):
    """Along a path (x, y): pieces of a few kinds, leaning a little this way and that, held by poles and rails on the inner side, which is to the left of whoever walks along it. Here and there an old sheet or a cloth is nailed over it"""
    g = np.random.default_rng(seed); p = np.array(path, float); kinds = [[] for _ in range(4)]; back, sheets, rags, stand, lie = [], [], [], [], []; count = 0
    for a, e in zip(p, p[1:]):
        long = math.dist(a, e); n = max(1, round(long / piece)); d = (e - a) / long; out = V(d[1], -d[0])
        for i in range(n):
            m = a + d * long * (i + .5) / n; M = on_wall((*m, 0), out) @ put(turn=turned(('x', g.uniform(-1.6, 1.6)), ('z', g.uniform(-.9, .9)))) @ np.diag([long / n / piece, 1, 1, 1]); k = count % 4; kinds[k] += [M @ put((0, 0, .05)), M @ put((0, 0, -.05), about('y', 180))]
            if count % 5 == 2: sheets.append(M @ put((g.uniform(-2, 2), 6.2 + g.uniform(-1, 1), .25), about('z', g.uniform(-4, 4)))); sheets.append(sheets[-1] @ put((0, 0, -.5), about('y', 180)))
            if count % 7 == 4: rags.append((M, count))
            count += 1; stand += [((*(a + d * long * i / n - out * .75), -2.), (*(a + d * long * i / n - out * .75 + d * g.uniform(-.3, .3)), high - g.uniform(0, 1.6)))]
        stand.append(((*(e - out * .75 - d * .4), -2.), (*(e - out * .75 - d * .4), high - .4))); lie += [((*(a - out * .62 + d * long * s), h + g.uniform(-.3, .3)), (*(a - out * .62 + d * long * t), h + g.uniform(-.3, .3))) for h in (4.2, 12.2) for s, t in zip(np.linspace(0, 1, math.ceil(long / 34) + 1), np.linspace(0, 1, math.ceil(long / 34) + 1)[1:])]
    for k, places in enumerate(kinds):
        if not places: continue
        cuts, outline = plank_wall(k, piece, high); face_ = panel(np.eye(4), outline); face_.normal = np.broadcast_to(unit(V(0, .55, .85) if AGE['frost'] else V(0, .2, 1.)), face_.normal.shape); b.add([face_], weathered(cuts, np.array(outline[2:][::-1]), k), places)          # upright it would be dark in a match
    poles(b, stand, .55, 2); poles(b, lie, .42, 2, 3)
    if sheets: w, h = 10., 9.; u = np.linspace(-w / 2, w / 2, 9); b.add([panel(np.eye(4), [(-w / 2, -h / 2), (w / 2, -h / 2 + .4), (w / 2, h / 2), (1.2, h / 2 + .3), (-w / 2, h / 2 - .2)])], lambda c: (c.lay(c.all, ZINC * .92, .6), np.multiply(c.col, (.72 + .42 * ridges(c.a, 1.7))[:, None], out=c.col), c.lay(.85 * step(.50, .60, cloud(c.L * V(1, .35, 1), .22, 6, 3)), RUSTY * .8), c.lay(step(.4, .2, c.edge), RUSTY * .6)), sheets, fine=.9)
    for M, k in rags: cloth(b, M @ put((0, high - 1.2, .5)), 9 + k % 3, 8.5, (stripes_(CREAM * .9, BURNT * .9), sacking())[k % 2], .5, k)

# ---------------------------------------------------------------- what lies ready. Each stands at 0 and looks along X; `at` is its place
def things(b, kind, x, y, turn, z=0.):
    M = put((x, y, z), turned(('z', turn))); held = b.part, b.lean; b.on(held[0], lean=held[1] @ M); READY[kind](b, int(abs(x) + 3 * abs(y))); b.on(held[0], lean=held[1])
def ends(tone, long, rings=True):
    """Round timber: bark along it, at its ends the rings"""
    def paint(c): c.lay(c.all, tone, .9); c.col = c.col * (.72 + .56 * cloud(np.c_[c.a * .18, c.b * 1.8, c.c * 1.8], 1., 5, 2))[:, None]; cut = np.abs(c.LN[:, 0]) > .7; r = np.hypot(c.b, c.c); c.lay(cut * 1., rgb(222, 184, 124)); c.col = c.col * (1 - .22 * cut * ridges(r, .7))[:, None]
    return paint
def clay_bricks(b, seed):
    """Bricks of clay, stacked to dry with gaps between them, and some that have fallen off"""
    def skin(c): row = np.floor(c.c / 1.3); k = np.where(np.abs(c.LN[:, 0]) > .5, c.b, c.a); up = c.LN[:, 2] > .5; col = np.floor(k / 2.6 + .5 * (row % 2)); c.lay(c.all, rgb(214, 178, 128), .95); c.col = c.col * (.80 + .36 * chances(5, col, row + 20 * up * np.floor(c.b / 1.5)))[:, None]; joints(c, (1.3, np.where(up, c.b, c.c), 0), (2.6, k + 1.3 * (row % 2), 0), dark=.52, wide=.2)
    b.box((-7.4, 7.4), (-4.6, 4.6), (-.6, .7), planks(rgb(150, 122, 84), 1.5), w=.1); b.box((-6.8, 6.8), (-4.2, 4.2), (.7, 5.2), skin, w=.1); b.box((-6.8, 3.2), (-4.2, 4.2), (5.2, 6.5), skin, w=.1); b.box((-6.8, -.8), (-4.2, 1.2), (6.5, 7.8), skin, w=.1)
    g = np.random.default_rng(seed); places = [put((g.uniform(-8, 8), g.choice((-1, 1)) * g.uniform(5, 7.4), .4), turned(('x', g.uniform(-14, 14)), ('z', g.uniform(0, 180)))) for _ in range(6)] + [put((5 + g.uniform(-1, 1), g.uniform(-3, 3), 5.9), turned(('z', g.uniform(0, 180)))) for _ in range(3)]; plain_box(b, (-1.25, 1.25), (-.7, .7), (-.6, .65), rgb(210, 172, 122), at=places)
def small_tent(b, seed, long=12., wide=12., high=12.6):
    """Old canvas over a ridge pole, its door open"""
    a = long / 2; coat = sacking(rgb(164, 126, 82)); ridge = V(0, 0, high); net = lambda s: np.array([[(x, s * wide / 2 * w * (1 + .03 * math.sin(x)), high * (1 - w) ** 1.12 + .2 - .7 * math.sin(math.pi * (x + a) / long) * (1 - w)) for x in np.linspace(-a, a, 5)] for w in (1.04, .7, .35, 0)])
    for s in (1, -1): b.add(sheet_up(net(s)), coat, fine=.9)
    back = np.array([(-a, -wide / 2, 0), (-a, wide / 2, 0), (-a, 0, high)]); b.add([face(back, V(-1., 0, 0))], coat, fine=.8); inner = lambda c: (c.lay(c.all, DARK * .7), np.subtract(c.lies, 1, out=c.lies)); b.add([face(np.array([(a - 1.4, -wide / 2, 0), (a - 1.4, wide / 2, 0), (a - 1.4, 0, high)]), V(1., 0, 0))], inner, fine=.5)
    for s in (1, -1): b.add([face(np.array([(a, s * wide / 2, .1), (a + .5, s * 2.3, .1), (a, 0, high - .2)])[::s], V(1., 0, 0))], coat, fine=.8)
    poles(b, [((a + .3, 0, -.5), (a + .3, 0, high + .5)), ((-a - .6, 0, high), (a + 1.2, 0, high))], .32, 1); b.rods([((a, 0, high), (a + 5, 0, 0)), ((-a, 0, high), (-a - 4, 0, 0))] + [((x, s * wide * .36, high * .28), (x, s * (wide / 2 + 2.4), 0)) for x in (-a, a) for s in (1, -1)], .12, ROPE, 3)
def long_tent(b, seed): small_tent(b, seed, 24., 15., 11.8)
def water(b, seed):
    """A tank of sheet steel on a stand of poles, with a pipe down from it"""
    q = [(3.6 * s, 3.6 * t) for s, t in ((1, 1), (-1, 1), (-1, -1), (1, -1))]; poles(b, [((x * 1.15, y * 1.15, -1), (x, y, 6.4)) for x, y in q] + [((*a, h), (*e, h2)) for a, e in zip(q, q[1:] + q[:1]) for h, h2 in ((.8, 5.6), (5.8, 5.8))], .42, 1, 5); b.box((-4.4, 4.4), (-4.4, 4.4), (5.9, 6.5), planks(rgb(150, 122, 84), 1.5), w=.1)
    def skin(c): metal(rgb(150, 138, 116), 4, .5)(c); [c.lay(.5 * band(h - .25, h + .25, c.a, .1), IRON * .7) for h in (.5, 4.4, 8.4)]; streaks(c, 15., .5, RUSTY * .7, 6); up = c.LN[:, 0] > .6; c.col = c.col * (1 + .12 * up)[:, None]
    b.round([(0, 4.7), (8.7, 4.7), (9.1, 4.3), (9.4, 1.4), (9.9, 1.3), (9.9, 0)], put((0, 0, 6.5), UP), skin, 14, w=.1); b.pipe([(4.9, 0, 9), (5.6, 0, 9), (5.6, 0, 1)], .36, RUSTY, 5, flanges=False)
def logs(b, seed): r = .95; b.round([(0, 0), (0, r), (13, r * .9), (13, 0)], [put((-6.5 + s, y, z), turned(('z', t))) for s, y, z, t in ((0, -1.3, r, -2), (.5, 1.1, r, 3), (-.4, 0, r * 2.72, 1))], ends(rgb(176, 112, 68), 13), 8, w=.1)
def beams_(b, seed):
    """Squared timber in layers, with laths between"""
    g = np.random.default_rng(seed); coat = lambda c: (planks(rgb(132, 104, 72), 3.1)(c), np.multiply(c.col, (.7 + .6 * cloud(np.c_[c.a * .2, c.b * 2, c.c * 2], 1., 5, 2))[:, None], out=c.col), c.lay((np.abs(c.LN[:, 0]) > .6) * .8, rgb(206, 170, 116)))
    b.box((-10, 10), (-1.15, 1.15), (0, 1.9), coat, at=[put((g.uniform(-.8, .8), y, z), turned(('z', g.uniform(-1.6, 1.6)))) for z, n in ((.2, 3), (2.3, 3), (4.4, 2)) for y in (np.arange(n) - (n - 1) / 2) * 2.55], w=.12)
def steel_box(b, seed):
    """A steel box from a lorry, painted for the desert by somebody with a broom: brown patches on cream, doors at its end"""
    def skin(c):
        up = np.abs(c.LN[:, 2]) > .6; c.lay(c.all, rgb(222, 206, 168), .6); n = cloud(c.P, .09, 6, 2); c.lay(step(.50, .52, n), rgb(176, 104, 48)); c.lay(step(.60, .615, cloud(c.P, .11, 16, 2)), rgb(118, 78, 48)); k = np.where(np.abs(c.LN[:, 0]) > .6, c.b, c.a); c.col = c.col * np.where(up, .96 + .06 * ridges(c.a, 2.4), .78 + .28 * ridges(k, 1.7))[:, None]
        c.lay(.7 * step(.62, .72, cloud(c.P, .4, 9, 3)), RUSTY * .8); c.lay((np.abs(c.LN[:, 0]) > .6) * (np.abs(c.b) < .18), DARK); c.lay(.7 * step(.45, .2, c.edge), RUSTY * .7)
    b.box((-9.8, 9.8), (-5.3, 5.3), (.3, 11), skin, w=.25); [b.box((-9.6, 9.6), (s * 4.6 - .5, s * 4.6 + .5), (-.5, .4), DARK, w=0) for s in (1, -1)]
def crate_(b, x, y, z, turn, size, tone):
    """A crate of slats in a frame"""
    h = size / 2
    def skin(c):
        q = np.stack([np.abs(c.a) - h, np.abs(c.b) - h, np.abs(c.c) - h], 1); n = np.abs(c.LN).argmax(1); near = -np.where(np.arange(3)[None] == n[:, None], -9., q).max(1); way = np.where(n == 2, c.b, c.c); long = np.where(n == 0, c.b, c.a); wide = size / 6; i = np.floor(way / wide); frame = near < size * .11; c.lay(c.all, tone, .9); c.col = c.col * (.74 + .3 * chances(3, i + 20 * n) * ~frame + .22 * frame)[:, None] * (.8 + .4 * cloud(np.c_[long * .4, way * 2, n * 3.], 1., 5, 2))[:, None]; joints(c, (wide, way, 0), dark=.5, wide=.12 * size / 6); c.col = c.col * (1 - .5 * np.exp(-((near - size * .11) / .1) ** 2))[:, None]
    at = [put((x, y, z), turned(('z', turn)))]; plain_box(b, (-h, h), (-h, h), (0, size), skin, at=at) if size < 5 else b.box((-h, h), (-h, h), (0, size), skin, at=at, w=.15)
def big_crate(b, seed): crate_(b, 0, 0, 0, 0, 11.2, rgb(182, 126, 84))
def crates(b, seed): [crate_(b, x, y, z, t, s, rgb(206, 168, 112)) for x, y, z, t, s in ((-6.6, -2.4, 0, 10, 3.3), (-3, 2.2, 0, 34, 3.), (-4.6, -.9, 3.1, 50, 2.7), (1.4, -2.6, 0, -12, 3.2), (6.8, 1.6, 0, 24, 3.4))]
def tin_sheets(b, seed):
    """Old corrugated sheets, one lot lying, three leaning on it"""
    def skin(tone, k): return lambda c: (c.lay(c.all, tone, .6), np.multiply(c.col, (.66 + .5 * ridges(c.a, 1.9))[:, None], out=c.col), c.lay(.85 * step(.50, .58, cloud(c.P, .25, 4 + k, 3)), RUSTY * .8), c.lay(.6 * step(.5, .2, c.edge), RUSTY * .6))
    b.box((-9.8, 9.8), (-2.2, 3.4), (-.2, 2.2), lambda c: (skin(ZINC, 1)(c), joints(c, (.6, c.c, 0), dark=.5 * (np.abs(c.LN[:, 2]) < .5), wide=.12)), w=.1)
    for i, (tone, x, y, lean, turn) in enumerate(((FADED, -1, -3.2, 28, 2), (RUSTY * 1.2, 2.2, -3.9, 33, -4))): M = put((x, y, -.2), turned(('x', 90 - lean), ('z', turn))); b.add([panel(M @ put((0, 0, s * .1)), [(-8.6, 0), (8.6, 0), (8.6, 6.9), (-8.6, 6.9)], back=s < 0) for s in (1, -1)], skin(tone, i + 2))
def clay_heap(b, seed):
    """Clay that has been dug for the walls, wet in its middle, with the hoe still in it, and a trough to mix it in"""
    def skin(c): c.lay(c.all, CLAY_, .95); c.col = c.col * (.66 + .62 * cloud(c.P, .5, 4, 3))[:, None]; c.lay(.55 * step(2.5, 5, c.z + 1.4 * (cloud(c.P, .3, 6, 2) - .5)), CLAY_ * .62); c.lies -= .2
    b.heap((-1.5, 0, 0), (7.6, 7.2), 6.2, skin, 3 + seed % 5, 12); b.heap((5.6, -3.6, 0), (3.6, 3.2), 2.4, skin, 5, 9); poles(b, [((-4.5, 3.4, 1.5), (1.2, 7.4, 9.6))], .26, 0)
    b.hull([(3, 0), (9, 0), (9.6, 2), (2.4, 2)], (3.2, 7.4), planks(rgb(140, 112, 78), 1.), w=.15); b.floor([(2.9, 3.6), (9.1, 3.6), (9.1, 7), (2.9, 7)], 2.04, CLAY_ * .7)
def plank_heap(b, seed):
    """Planks thrown on a heap, and some that lean on it"""
    g = np.random.default_rng(seed); coat = lambda i: lambda c: (c.lay(c.all, GREY[i] * 1.25, .9), np.multiply(c.col, (.68 + .62 * cloud(np.c_[c.a * .2, c.b * 2, c.c], 1., 5 + i, 2))[:, None], out=c.col), joints(c, (1.5, c.b, 0), dark=.5, wide=.15)); kinds = [[], [], []]
    for r, (z, n) in enumerate(((0, 4), (1.7, 4), (3.4, 3), (5.1, 2), (6.8, 1))):
        for i in range(n): kinds[(r + i) % 3].append(put((g.uniform(-1, 1), (i - (n - 1) / 2) * 3.1, z), turned(('z', g.uniform(-4, 4)))))
    for s in (1, -1): kinds[1].append(put((g.uniform(-3, 3), s * 3.6, 5.2), turned(('z', 90 + g.uniform(-14, 14)))) @ put(turn=about('y', s * 38)))
    for i, places in enumerate(kinds): plain_box(b, (-9.6, 9.6), (-1.5, 1.5), (0, 1.6), coat(i), at=places)
def mortar(b, seed): b.heap((0, 0, 0), (5.4, 5), 3, lambda c: (c.lay(c.all, rgb(184, 168, 138), .95), blotch(c, 1.1, .8, .3, 4)), 4, 12)
READY = dict(bricks=clay_bricks, tent=small_tent, long_tent=long_tent, water=water, logs=logs, beams=beams_, steel=steel_box, crate=big_crate, crates=crates, sheets=tin_sheets, clay=clay_heap, planks=plank_heap, mortar=mortar)

# ---------------------------------------------------------------- the ground
PALE, MOSS = rgb(204, 186, 150), rgb(128, 116, 80)
def yard(b, plan, rooms, pits=(), z=.42, seed=3, middle=None):
    """The ground inside from the first day on, as it is below the finished house: old pale slabs of unlike size, sunk here and there under gravel and dirt, with the trenches in which its walls will stand. rooms: outlines of its walls; pits: (x, y, turned, long, wide), which are dug already; middle: (x, y, radius) where oil has run"""
    far = ways([np.array(r, float) for r in rooms]) if rooms else None
    def paint(c):
        n = lambda size, k, deep=2: cloud(c.P, size, seed + k, deep); c.lay(c.all, PALE * .86, .95); c.col = c.col * (1 + .34 * (n(.8, 4) - .5) + .42 * (n(1.9, 5) - .5))[:, None]; small = step(.46, .56, n(.055, 21))          # gravel, and on it slabs, larger ones and smaller ones
        for size, k, wide, here in ((7.6, 4, .30, 1 - small), (4.4, 9, .24, small)): joint, who = cells(c, size, seed + k, wide); there = here * step(.20, .32, n(.10, k + 13, 3) + .22 * (who - .5)) * step(.62, .30, joint); c.lay(there, (PALE * (.90 + .34 * who)[:, None]) * (1 + .22 * (n(.7, k + 2) - .5))[:, None]); c.col = c.col * (1 - .40 * here * step(.25, .9, joint) * step(.16, .30, n(.10, k + 13, 3)))[:, None]
        c.lay(.50 * step(.52, .68, n(.07, 31, 3)), MOSS); c.lay(.45 * step(.58, .72, n(.045, 35, 3)), LOAM * .62)
        if far: d = far(c.P[:, :2]) + .8 * (n(.5, 8) - .5); c.lay(.7 * band(1.3, 2.9, d, .35) * (.5 + .5 * n(.3, 9)), PALE * 1.1); c.lay(.92 * step(1.25, .8, d), rgb(62, 46, 34))
        if middle: r = np.hypot(c.x - middle[0], c.y - middle[1]) / middle[2]; c.lay(.85 * step(1.05, .55, r + .9 * (n(.13, 41, 3) - .5)), rgb(44, 44, 30))
        for x, y, turn, long, wide in pits:
            d = V(math.cos(math.radians(turn)), math.sin(math.radians(turn))); u, v = (c.x - x) * d[0] + (c.y - y) * d[1], (c.y - y) * d[0] - (c.x - x) * d[1]; a, e = np.maximum(-u, u - long), np.abs(v) - wide / 2 + .7; off = np.where((a > 0) & (e > 0), np.hypot(a, e), np.maximum(a, e)) + .5 * (n(.5, 8) - .5)
            c.lay(.6 * band(.9, 2.3, off, .35), PALE * 1.22); k = step(1.3, -1.7, off); c.col = c.col * (1 - step(0, .62, k))[:, None]; c.lies -= 2 * step(.1, .5, k); c.bare = np.maximum(c.bare, step(.1, .5, k))          # deep black, and only at its edge a little light
        c.lies -= .42; c.glow = c.glow + .10 * AGE['shine'] * c.col
    q = flatly(plan); rim_ = [new for a, e in zip(q, np.roll(q, -1, 0)) for new in a + (e - a) * np.linspace(0, 1, max(2, int(math.dist(a, e) / 7)), endpoint=False)[:, None]]; g = np.random.default_rng(seed); rim_ = np.array(rim_) + g.uniform(-1.1, 1.1, (len(rim_), 2)); b.add([panel(put((0, 0, z)), rim_)], paint, fine=.55); b.add([rim(put((0, 0, z)), rim_, 1.6)], lambda c: c.lay(c.all, PALE * .6), fine=.1)          # its edge is one long strip: as fine as the rest it would leave no room for the picture
def launching_ground(b, z=.42):
    """By what one knows the yard of the SCUD storm while it is built: the iron grate in one corner, the round drain in the other, rails beside a pit, and the hoses that already lie from its middle to the pits"""
    iron = lambda c: (metal(rgb(124, 116, 104), 3, .4)(c), np.subtract(c.lies, .6, out=c.lies)); x, y, a, e = -49., -46., 11.5, 10.
    def holes(c): u, v = (c.a + 30) / 2.3, (c.b + 30) / 2.; i = np.floor(v); d = np.hypot(((u + .5 * (i % 2)) % 1 - .5) * 2.3, (v % 1 - .5) * 2.); iron(c); c.lay(step(.86, .66, d), DARK * .35); c.lies -= .5
    b.floor([(x - a, y - e), (x + a, y - e), (x + a, y + e), (x - a, y + e)], z + .5, lambda c: (c.__dict__.update(a=c.x - x, b=c.y - y), holes(c)), fine=1.); [b.box(*q, (z - .2, z + 1.1), iron, w=.15, fine=.7) for q in (((x - a - 1.1, x + a + 1.1), (y - e - 1.1, y - e)), ((x - a - 1.1, x + a + 1.1), (y + e, y + e + 1.1)), ((x - a - 1.1, x - a), (y - e, y + e)), ((x + a, x + a + 1.1), (y - e, y + e)))]
    def drain(c): r, w = np.hypot(c.b, c.c), np.arctan2(c.c, c.b); iron(c); c.lay(step(.34, .2, np.abs((r + .2) % 1.5 - .75)) * (r < 4.6) * step(.12, .2, np.abs((w / (np.pi / 3)) % 1 - .5)), DARK * .4); c.lay(.9 * (r > 5.) * (r < 5.35), DARK * .6)
    b.round([(0, 6.2), (.7, 6.1), (.7, 0)], put((56.5, -52.5, z), UP), drain, 18, w=.15, fine=1.1)
    for u in (6.1, 8.3): b.box((u - .32, u + .32), (-61, -19), (z, z + 1.1), lambda c: (metal(rgb(150, 138, 112), 3, .5)(c), np.subtract(c.lies, .6, out=c.lies)), w=.1, fine=.6)
    plain_box(b, (5.2, 9.2), (-.55, .55), (z - .1, z + .35), planks(rgb(128, 100, 70), 1.), at=[put((0, v, 0)) for v in np.arange(-59, -19, 4.6)], fine=.7)
    for p in (((-5, 8), (-11, 15), (-14, 22)), ((9, 9), (11, 17), (12, 25), (17, 31), (23, 29)), ((-8, 1), (-20, 2), (-28, 3.5), (-34, 2), (-35, -4)), ((12, 0), (20, -3), (27, -5), (33, -10), (31, -14)), ((-2, -6), (-3, -14), (-5, -22), (-8, -30), (-6, -37), (-1, -40))): q = rounder(p); b.tube([(*v, z + .75) for v in q], .62, lambda c: (c.lay(c.all, rgb(96, 92, 82), .6), joints(c, (3.1, c.x + c.y, 0), dark=.35, wide=.3), np.subtract(c.lies, .8, out=c.lies)), 5, fine=.7)
def rounder(path, times=2):
    """A path with its corners cut off twice"""
    P = flatly(path)
    for _ in range(times): P = np.r_[P[:1], np.stack([P[:-1] * .75 + P[1:] * .25, P[:-1] * .25 + P[1:] * .75], 1).reshape(-1, 2), P[-1:]]
    return P


# ---------------------------------------------------------------- the buildings
def box_(x, y): return [(x[0], y[0]), (x[1], y[0]), (x[1], y[1]), (x[0], y[1])]
ALL, LOW = ('', 'n', 's', 'sn'), 21.5
# model: the game's name. through: its parts that are half seen through and go, among them the snow on its scaffold, for which the drawing lays its own. fence: along which it runs, its inner side to the left. ready: what lies there: kind, place, how it is turned (and how high it lies). blocks: of the scaffold (x, y, height, each from and to), in the order in which they rise.
# yard: the ground inside; rooms: where walls will stand; pits: what is dug already. cloths: for each block (side, 0 to 3 from -Y on against the clock; place along it, 0 to 1; width, height, which cloth); ladders: (from, to); hoists: (place, whither, how long its rope).
# fences: for the site's models whose fence runs elsewhere (by night the SCUD storm's is wider, and the game's lamps sit on it).
# site, scaffold: {a word more: (for which of the game's four, day, night, snow, night in snow; how far each part has come up when it stands)}
SITES = {
    'command': dict(model='ubcmdhq', through='CYLINDER01 MESH01 SCAFF02 SCAFF03', fence=[(27, 77), (-69, 77), (-69, -76), (76, -76), (76, 3)],
        ready=[('bricks', -58.5, -40, 82), ('tent', -57.5, 69, -17), ('water', 37.5, -68, 20), ('logs', -47, -69.5, 20), ('beams', -10.5, 68.5, 167), ('steel', 67, -51, 89), ('crates', 4, -66, 35), ('sheets', -61, 24, 98), ('clay', 65.5, -23, 70), ('logs', -35, 69, 37)],
        blocks={'BOX02': ((-50.5, 57), (-58.5, 60.5), (0, 18)), 'BOX730': ((-33, 38), (-33.5, 35.5), (18, 60.5)), 'BOX731': ((38.5, 56.5), (36.5, 60), (18, 61)), 'BOX732': ((-50, -32.5), (36.5, 60), (18, 61)), 'BOX733': ((38.5, 56.5), (-57.5, -34), (18, 61)), 'BOX734': ((-51, -33), (-57.5, -34), (18, 61))},
        cloths={'BOX730': [(1, .3, 11, 12, 0), (2, .72, 10, 9, 1)], 'BOX731': [(2, .5, 11, 13, 2)], 'BOX732': [(2, .4, 10, 9, 0)], 'BOX733': [(1, .5, 12, 10, 1)]}, hoists={'BOX730': [((38, 10, 60.5), 0, 22)]}, ladders={'BOX02': [((60.5, 28, 0), (57.5, 28, 20))]},
        yard=box_((-49, 54.5), (-55, 55)), rooms=[box_((-29, 23), (-26, 27)), box_((35, 55), (38, 56)), box_((35, 55), (-56, -37)), box_((-48, -29), (-56, -37)), box_((-48, -29), (38, 56))],
        site={'': (ALL, 21)}, scaffold={'': (('', 'n', 'sn'), dict(BOX02=54, BOX730=84.9, BOX731=69.8, BOX732=69.8, BOX733=69.8, BOX734=69.8)), '_up': (('s',), {})}),
    'barracks': dict(model='ubbarracks', through='SCAFF1 SCAFF03', fence=[(10, 66), (-59.5, 66), (-59.5, -64.5), (59, -64.5), (59, 3)],
        ready=[('bricks', -24, -56.5, 174), ('crate', 6, 56.5, 35), ('logs', -34.5, 59.5, 137), ('steel', 51.3, -11, 90), ('beams', -46, -53.5, 131), ('planks', 49.5, 33.5, 48), ('crates', 48.5, 9.5, 35), ('sheets', -51, 47, 95)],
        blocks={'BOX02': ((-38, 11.5), (-47.5, 46), (0, 34.5)), 'BOX68': ((12, 37), (-47.5, 46), (0, 24))},
        cloths={'BOX02': [(2, .3, 11, 12, 0)], 'BOX68': [(1, .25, 11, 10, 1), (1, .62, 9, 8, 2)]}, hoists={'BOX02': [((11.5, 20, 34.5), 0, 12)]}, ladders={'BOX68': [((41, -8, 0), (37.6, -8, 26))]},
        yard=box_((-35, 35), (-41, 42)), rooms=[box_((-32, -2), (-13, 12)), box_((-33, -9), (29, 41)), box_((16, 30), (-38, -21)), box_((16, 32), (23, 38))],
        site={'': (ALL, LOW)}, scaffold={'': (ALL, {})}),
    'armsdealer': dict(model='ubarmdeal', through='SCAFF02 SCAFF03 SCAFF04 SCAFF05', fence=[(10, 78), (-61, 78), (-61, -76), (59.5, -76), (59.5, 3)],
        ready=[('bricks', 0, 70, 169), ('logs', 6.5, -70, 0), ('beams', -49.5, 4.5, 78), ('steel', 51.3, -11, 90), ('crate', 43.5, -64.5, 35), ('crates', 48.5, 9.5, 35), ('sheets', -53, -26, 116), ('planks', -43.5, 67, 165), ('clay', -49.5, -54.5, 53)],
        blocks={'BOX684': ((-44.5, 40.5), (-55, 59.5), (0, 9)), 'BOX02': ((-44.5, 11.5), (-42.5, 59.5), (9, 41.5)), 'BOX68': ((11.5, 40.5), (8, 59.5), (9, 30.5)), 'BOX683': ((13.5, 40.5), (-55, -29.5), (9, 30.5))},
        cloths={'BOX02': [(2, .6, 12, 12, 1), (1, .25, 10, 11, 0)], 'BOX68': [(1, .7, 11, 10, 2)], 'BOX683': [(1, .4, 10, 9, 0)]}, hoists={'BOX02': [((11.5, -10, 41.5), 0, 20)]}, ladders={'BOX684': [((44.5, -8, 0), (41, -8, 11))]},
        yard=box_((-38.5, 38), (-52.5, 54)), rooms=[box_((-33, 9), (-31, 28)), box_((-24, 13), (33, 51)), box_((21, 35), (-49, -31))],
        site={'': (ALL, 21.1)}, scaffold={'': (('', 's', 'sn'), {}), '_low': (('n',), dict(BOX02=54, BOX683=54, BOX684=11.9, BOX68=39.2))}),
    'supply': dict(model='ubsupply', through='MESH01 BOX01D SCAFF02 SCAFF03', fence=[(30, 65.5), (-44, 65.5), (-44, -67), (45, -67), (45, -5)],
        ready=[('logs', 41, -32, 91), ('clay', -33.5, 53, 51), ('sheets', -16.5, -60.5, 178), ('crates', 41, 50, 160), ('crate', 32.5, -56, 35), ('crate', 32.5, -56, 88, 10.4), ('beams', 10, -58, 178), ('logs', -30.5, -55, 20), ('water', 19.5, 56.5, 20), ('mortar', -9, 58.5, 0)],
        blocks={'BOX684': ((-39, 39), (-45, -22), (0, 21)), 'BOX683': ((-39, 39), (-22, 10), (0, 32)), 'BOX02': ((-38.5, 39), (10, 44), (0, 43))},
        cloths={'BOX684': [(1, .5, 10, 9, 1)], 'BOX683': [(1, .5, 12, 12, 0)], 'BOX02': [(2, .25, 11, 12, 2), (2, .8, 11, 10, 1)]}, hoists={'BOX02': [((39, 24, 43), 0, 20)]}, ladders={'BOX683': [((43, -14, 0), (39.6, -14, 33))]},
        yard=box_((-35, 34), (-42, 42)), rooms=[box_((-15, 23), (-19, 11)), box_((10, 29), (18, 38)), box_((-26, -13), (-39, -27))],
        site={'': (ALL, 0)}, scaffold={'': (('', 'sn'), dict(BOX684=36.5, BOX683=42.7, BOX02=54)), '_up': (('n', 's'), {})}),
    'stinger': dict(model='ubstingers', through='SCAFF02 SCAFF03 SCAFF04 SCAFF05', fence=[(41.5, 1), (41.5, 40.5), (-40.5, 40.5), (-40.5, -41), (6, -41)], ready=[],
        blocks={'BOX02': ((-37.3, -.6), (.3, 35.6), (0, 27.7)), 'BOX04': ((-37.3, -.6), (-35.6, -.3), (0, 27.7)), 'BOX05': ((.2, 36.6), (-35.6, -.3), (0, 27.7)), 'BOX03': ((.2, 36.6), (.3, 35.6), (0, 27.7))},
        cloths={'BOX03': [(2, .4, 11, 11, 0)], 'BOX05': [(1, .5, 11, 9, 1)]}, hoists={'BOX05': [((36.5, -6, 27.7), 0, 12)]}, rooms=[],
        fences={'n': [(42.8, 1), (42.8, 40.3), (-41.9, 40.3), (-41.9, -38.8), (6, -38.8)], 's': [(41.9, 1), (41.9, 41.7), (-42.4, 41.7), (-42.4, -40.5), (6, -40.5)], 'sn': [(38.8, 1), (38.8, 50.2), (-40.3, 50.2), (-40.3, -38.4), (6, -38.4)]},
        site={'': (('', 'sn'), 0), '_low': (('n', 's'), LOW)}, scaffold={'': (('', 's'), {}), '_low': (('n',), dict(BOX05=30.3, BOX04=37.3, BOX02=42.8, BOX03=45.4)), '_mixed': (('sn',), dict(BOX05=30.3, BOX04=37.3, BOX03=45.4))}),
    'tunnel': dict(model='ubundtunn', through='SCAFF02 SCAFF03 SCAFF04 SCAFF05', fence=[(6, 27), (-22, 27), (-22, -27), (37, -27), (37, 4)], ready=[],
        blocks={'BOX02': ((-20.5, 7), (.2, 26.7), (0, 24.2)), 'BOX04': ((-20.5, 7), (-26.8, -.3), (0, 24.2)), 'BOX05': ((7.6, 35), (-26.8, -.3), (0, 24.2)), 'BOX03': ((7.6, 35), (.2, 26.7), (0, 24.2))},
        cloths={'BOX03': [(2, .5, 11, 9, 1)], 'BOX05': [(1, .4, 10, 9, 0)]}, rooms=[],
        site={'': (('',), 0), '_low': (('n', 's', 'sn'), LOW)}, scaffold={'': (('', 'n', 's'), {}), '_low': (('sn',), dict(BOX05=30.3, BOX04=37.3, BOX02=42.8, BOX03=45.4))}),
    'palace': dict(model='ubpalace', through='PMTENT01 MESH01B SCAFF02', fence=[(27, 79), (-62, 79), (-62, -77.5), (61.5, -77.5), (61.5, 3)],
        ready=[('bricks', -54, 69, 82), ('long_tent', -52.5, -62.5, 89), ('water', 22.5, -68, 20), ('logs', -36, -70, 20), ('beams', -10.5, 65.5, 178), ('steel', 45.8, -66.5, 6), ('logs', 46.5, -65.5, 18, 11), ('crate', 48.5, 16.5, 35), ('planks', -49.5, -17, 88), ('crates', 12.5, 66, 160), ('sheets', -1.5, -65.5, 178), ('planks', 50.5, -26, 92), ('clay', -50.5, 17, 76)],
        blocks={'BOX02': ((-42.5, 41), (-56.5, 56), (0, 17)), 'BOX734': ((-42.5, 13.5), (-13.6, 13.4), (17, 50.5)), 'BOX735': ((-29, 12), (-43, -13.8), (17, 33.5)), 'BOX740': ((-29, 12), (13.6, 42.5), (17, 33.5)), 'BOX737': ((13.6, 41), (-56.5, -28), (17, 32)), 'BOX739': ((13.6, 41), (29, 56), (17, 32))},
        cloths={'BOX734': [(1, .5, 11, 13, 0)], 'BOX740': [(2, .3, 11, 11, 1)], 'BOX739': [(1, .5, 11, 10, 2)], 'BOX737': [(1, .4, 10, 10, 1)]}, hoists={'BOX734': [((13.5, 3, 50.5), 0, 22)]}, ladders={'BOX02': [((45, 8, 0), (41.6, 8, 19))]},
        yard=box_((-38, 37.5), (-53, 52)), rooms=[box_((-31, 7), (-9, 10)), box_((-21, 1), (25, 42)), box_((-21, 1), (-41, -24)), box_((22, 38), (36, 52)), box_((22, 38), (-54, -37))],
        site={'': (ALL, 21)}, scaffold={'': (('', 's'), {}), '_low': (('n', 'sn'), dict(BOX02=54, BOX734=72.3, BOX735=69.5, BOX740=69.5, BOX737=(0, -12.9, 55.1), BOX739=(0, 17.9, 55.1)))}),
    'market': dict(model='ubblackmkt', through='CYLINDER01 SCAFF02 SCAFF03 SCAFF04', fence=[(17, 57), (-57, 57), (-57, -56), (57, -56), (57, 8)],
        ready=[('logs', 9, 47, 20), ('clay', 46, -44, 72), ('planks', 46, -23, 165), ('sheets', -10, 46.5, 178), ('crates', -44.5, -46, 35), ('planks', 19.5, -47, 8), ('crate', -45.5, -1, 35), ('steel', 42, 46, 125), ('beams', -40, 47, 172), ('logs', -25, -45.5, 178), ('tent', -7, -47.5, 0)],
        blocks={'BOX02': ((-35, -3.8), (-39.5, 37), (0, 39)), 'BOX68': ((-3.6, 18.3), (-39.5, 37), (0, 29)), 'BOX730': ((18.5, 36), (-10.5, 37), (0, 28.5)), 'BOX731': ((-3.6, 18), (-9.3, 9.7), (29, 49.8))},
        cloths={'BOX02': [(2, .4, 11, 12, 0)], 'BOX68': [(0, .5, 10, 10, 2)], 'BOX730': [(1, .3, 10, 10, 1), (1, .75, 9, 9, 0)], 'BOX731': [(1, .5, 9, 11, 2)]}, ladders={'BOX730': [((40, 24, 0), (36.6, 24, 30))]},
        yard=box_((-34, 33.5), (-36.5, 33)), rooms=[box_((-31, 12), (-30, 28))],
        site={'': (ALL, LOW)}, scaffold={'': (('',), dict(BOX731=72.8, BOX730=76.6, BOX68=76.3, BOX02=42.1)), '_up': (('n', 's', 'sn'), dict(BOX731=-2.7))}),
    'scud': dict(model='ubscudstrm', through='MESH01B MESH01B01 SCAFF02 SCAFF03', site_model='_ab', scaffold_model='_ac', fence=[(27, 79), (-83, 79), (-83, -85), (82, -85), (82, 3)],
        ready=[('logs', -74.5, -26, 99), ('water', -65.5, -76, 20), ('water', -7, -74.5, 60), ('logs', -37, -77, 20), ('beams', -23, 67, 178), ('steel', 45.8, -74, 6), ('logs', 46.5, -73, 18, 11), ('crate', 55.5, 65, 35), ('crates', 31.5, 67, 160), ('sheets', 5.5, 68.5, 178), ('planks', -73, 67, 92), ('clay', 73, -42, 80)],
        blocks={'BOX02': ((-67.5, 68.5), (-63, 54.5), (0, 18)), 'BOX730': ((-45, 46.5), (-40, 30), (18, 61)), 'BOX06': ((-67.5, -45), (31, 54.5), (18, 61)), 'BOX731': ((45, 67.5), (31, 54.5), (18, 61))},
        cloths={'BOX730': [(1, .3, 12, 13, 0), (2, .3, 11, 11, 1)], 'BOX731': [(1, .5, 12, 12, 2)], 'BOX06': [(2, .5, 11, 12, 0)]}, hoists={'BOX730': [((46.5, -12, 61), 0, 24)]}, ladders={'BOX02': [((72, 8, 0), (69, 8, 20))]},
        yard=box_((-65.5, 67), (-62, 53.5)), rooms=[box_((-64, -47), (33, 52)), box_((47, 65), (33, 52))], pits=[(x, y, turn, 34, 9) for x, y, turn in ((1, -22, -88), (-12, -22, -116), (-24, -6, -173), (-23, 7, 164), (-13, 19, 124), (15, 18, 56), (25, 7, 16), (24, -11, -30), (16, -20, -47))],
        fences=dict.fromkeys(('n', 's', 'sn'), [(10, 74.3), (-87.4, 74.3), (-87.4, -85.7), (89.3, -85.7), (89.3, 3)]), middle=(1, 0, 24),
        site={'': (('', 'n', 'sn'), LOW), '_up': (('s',), 0)}, scaffold={'': (('', 'n', 'sn'), dict(BOX02=54, BOX730=84.9, BOX731=69.8, BOX06=69.8)), '_up': (('s',), {})}),
}
REPLACES, KINDS = {}, {}
for name, q in SITES.items():
    for kind, end in (('site', q.get('site_model', '_a4')), ('scaffold', q.get('scaffold_model', '_a6'))):
        for word, (which, rise) in q[kind].items():
            for w in which:                                              # one file for day and night, one for snow by day and by night, unless the fence runs elsewhere
                path = q.get('fences', {}).get(w, q['fence']) if kind == 'site' else None; winter = 's' in w; state = f'{name}_{kind}{"_snow" * winter}{word}'
                if state in KINDS and KINDS[state][3] != path: state += '_night'
                REPLACES.setdefault(state, []).append(q['model'] + end + w); KINDS[state] = (q, kind, rise, path, winter)
make_picture = toolbox.finish
def finish(b, grey=False):
    """All is painted as it stands in the end, and then moved to where the game has it before it rises: deep in the ground, one in another, it would be black"""
    made = make_picture(b, grey)
    for parts, _ in made:
        for part, rows in parts.items(): rows[0] = rows[0] - V(*getattr(b, 'rise', {}).get(part, (0, 0, 0)))
    return made
toolbox.finish = finish
shaded = toolbox.light
toolbox.light = lambda b, c, a: shaded(b, c, np.maximum(a, getattr(c, 'free', 0.)))          # ice is no darker under a beam

def make_site(b, q, path):
    b.on('LINE03'); board_fence(b, path, seed=len(q['ready']) + 3); [things(b, *t) for t in q['ready']]
def make_scaffold(b, q, _):
    for i, (part, (x, y, z)) in enumerate(q['blocks'].items()):
        b.on(part); low = z[0] < 4
        if i == 0 and q.get('yard'): yard(b, q['yard'], q.get('rooms', ()), q.get('pits', ()), middle=q.get('middle')); q.get('pits') and launching_ground(b)
        scaffold(b, x, y, z, i, low, [(u, v) for u, v, w in q['blocks'].values() if abs(w[0] - z[1]) < 2], [(u, v) for k, (u, v, w) in q['blocks'].items() if k != part and w[0] < z[0] + 1 and w[1] > z[1] - 1]); g = np.random.default_rng(i + 3); hi = z[1] + 1.9; walk(b, (x[0], y[0] + 1.6, hi), (x[1], y[0] + 1.6, hi), 2.3, seed=i); walk(b, (x[1] - 1.6, y[0], hi + .25), (x[1] - 1.6, y[1], hi + .25), 2.3, seed=i + 5)
        sides = [((x[0], y[0]), (x[1], y[0])), ((x[1], y[0]), (x[1], y[1])), ((x[1], y[1]), (x[0], y[1])), ((x[0], y[1]), (x[0], y[0]))]
        for side, t, wide, high, which in q.get('cloths', {}).get(part, ()): a, e = (V(*p) for p in sides[side]); d = unit(e - a); cloth(b, on_wall((*(a + (e - a) * t + V(d[1], -d[0]) * 2.), hi - 2.4), (d[1], -d[0])), wide, high, [sacking(), stripes_(CREAM * .95, BURNT), sacking(rgb(132, 124, 88))][which], 1.2, side + 3)
        for a, e in q.get('ladders', {}).get(part, ()): ladder(b, a, e)
        for at, turn, deep in q.get('hoists', {}).get(part, ()): hoist(b, at, turn, deep=deep)
def make(state='barracks_site'):
    q, kind, rise, path, winter = KINDS[state]; AGE.update(WINTER if winter else SUMMER); tank.SIZE = 768; lighter_pictures(72); b = Building(WOOD, state, hidden=[w for w in q['through'].split() if w.startswith('SCAFF') == (kind == 'scaffold')]); b.hurt = False; b.look |= dict(dusty=.2 if not winter else .05, deep=.5, rim=.1, bright=.95 if kind == 'site' else .90); dict(site=make_site, scaffold=make_scaffold)[kind](b, q, path); b.on('body'); b.casts([(-1, -1), (1, -1), (1, 1), (-1, 1)], (-25, -24) if max(map(np.max, rise.values()), default=0) > 20 else (-1.2, -.6)) if kind == 'scaffold' else None          # its poles throw no shadow, as the game's do not: it would lie as a net over the ground
    b.rise = {p.part: (0, 0, rise) for p in b.pieces} if kind == 'site' else {k: (0, 0, w) if np.ndim(w) == 0 else w for k, w in rise.items()}; return b
