# What China's buildings have in common, on top of kit.py: heavy pale concrete on a dark stone foot, brown tiles on curved roofs, red posts and beams, a red railing of crossed bars with a black and yellow sign, lamps, insulators and wires. First made for the power plant.
#
# heavy, rubble, tiled, lacquer, steel   paint: pale concrete, the rough stones of a foot, brown tiles, red wood, painted steel
# specks, pitted, riddled                round spots strewn over any surface; concrete with pits and chipped places; what shots and rust have eaten full of holes
# scorch                                 a burn on the ground, drawn out to one side, with a black heart
# wound, own                             the same paint laid round a tower; paint that goes with what leans
# trefoil, dashes                        the sign for radiation; a border of dashes on the ground
# shell                                  a round wall that is open above and may be broken there: a cooling tower, a silo, a burst chimney
# debris                                 broken pieces as of `chunks`, with a quarter of the triangles
# pierce                                 a hole with a ragged edge in what was made last: a curved roof, a vault
# barrel                                 half a tube that one can look into through its holes
# pagoda                                 a curved roof with a red beam below it and a golden knob
# casts_round, arc                       of the unseen body that throws the shadow: what is round, and a piece of a round wall
# casts_tower                            the same for a tower with a waist, whole or broken: the edge of the shade runs down it without a nose
# brink, torn_top, torn_iron             places on the broken edge of a `shell` and of `walls`, and bare iron that begins in it
# gate                                   a tall gate of two wings of sheet steel
# post                                   red wood on a stone foot
# rhombs, wheel, column                    China's sign, no country's: a rhomb in a line, and it in a wheel with teeth (`cog`); for red cloths a column of them
# lattice, star_disc                     the railing of crossed bars round a flat roof, and the sign in its middle: black, a yellow toothed ring, a small red middle
# banner, posters, on_wall               a red board with golden ornaments, torn posters in all colours, and where such a thing hangs. Neither has writing, or a star alone on red: that is a flag
# casts_shell                            of the unseen body: a round wall, hollow, so that the sun falls into it
# lamplit                                a window whose yellow light one sees from above by night
# flood, uplight, lantern                a lamp that looks at something, and what it throws up a tower by night; a red one under the eaves
# insulator, wire, plumbing, snapped     what the current comes along, pipes in clamps, and pipes that are torn off
from buildings.kit import *
from vehicles.crusader_parts import star

CONCRETE_, FOOT, RED, ROOF, GREEN, GOLD, STEEL_, BLACK_ = rgb(214, 204, 178), rgb(194, 164, 114), rgb(160, 46, 36), rgb(150, 102, 68), rgb(112, 138, 84), rgb(230, 184, 70), rgb(176, 178, 174), rgb(74, 72, 74)
area_ = lambda x0, x1, y0, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


# ---------------------------------------------------------------- paint
def heavy(base=CONCRETE_, gap=(7, 4.5), top=None, seed=5, stain=.34):
    """Pale concrete with wide soft joints. top: where rain begins to run down it."""
    def paint(c): concrete(base, None, top, seed, stain)(c); gap and joints(c, (gap[0], c.t, 0), (gap[1], c.s, 0), dark=.15, wide=.24)
    return paint
def dice(q, k=0):
    """A number from 0 to 1 for each cell q (whole numbers, rows of 2 or 3), another one for each k."""
    return np.modf(np.abs(np.sin(q @ V(127.1, 311.7, 74.7)[:q.shape[1]] + 1.7 * k) * 43758.5453))[0]
def rubble(base=FOOT, size=(2.9, 1.7), seed=3):
    """Rough blocks, no two alike in size, colour and height, with deep dark gaps between them: the foot of China's walls."""
    def paint(c):
        rough = lambda n, k: cloud(c.P, n, seed + k, 2) - .5; g = np.stack([c.t / size[0] + .22 * rough(.5, 11), c.s / size[1] + .3 * rough(.5, 12)], -1); at = np.floor(g); near, next_, which, high = np.full(len(g), 9.), np.full(len(g), 9.), np.zeros(len(g)), np.zeros(len(g))
        for i in (-1, 0, 1):
            for j in (-1, 0, 1):
                q = at + (i, j); d = g - q - .5 - .38 * (np.stack([dice(q, seed), dice(q, seed + 7)], -1) * 2 - 1); far = (np.abs(d) ** 3).sum(1) ** (1 / 3) * (.78 + .5 * dice(q, seed + 2)); first = far < near
                next_ = np.where(first, near, np.minimum(next_, far)); which, high, near = np.where(first, dice(q, seed + 3), which), np.where(first, d[:, 1], high), np.minimum(near, far)
        gap = step(.15, .04, next_ - near + .12 * rough(1.3, 5)); kind = which * 7.3 % 1; c.lay(c.all, mix(base * .62, base * 1.3, which), .92); c.col = mix(c.col, rgb(146, 138, 122), .55 * (kind > .74)); c.col = mix(c.col, rgb(116, 84, 56), .5 * (kind < .2))
        c.col = c.col * (1 + .34 * np.clip(high, -.6, .6) + .34 * rough(.9, 1) + .2 * rough(2.6, 2))[:, None] * (1 - .54 * gap)[:, None]; blotch(c, 1.06, .86, seed=seed)
    return paint
def tiled(base=ROOF, pitch=1.7, seed=3):
    """Brown clay tiles in rows that run down a slope, some rows paler."""
    def paint(c): c.lay(c.all, base, .75); blotch(c, 1.12, .86, .13, seed); c.col = c.col * (.84 + .24 * ridges(c.t, pitch) + .16 * (men.noise(np.c_[np.round(c.t / pitch), c.t * 0, c.t * 0] * 1., 1.7, seed) - .5))[:, None]; joints(c, (4.6, c.s, 0), dark=.1, wide=.3)
    return paint
def lacquer(base=RED): return lambda c: (c.lay(c.all, base, .6), blotch(c, 1.1, .88, .14, 4))
def steel(base=STEEL_, rust=.35, seed=4): return lambda c: (c.lay(c.all, base, .55), blotch(c, 1.06, .9, .16, seed), c.lay(rust * step(.56, .74, cloud(c.P, .3, seed + 5, 2)), rgb(140, 104, 74)))
def wound(paint, x, y):
    """The same paint laid round an upright axis at x, y: c.t goes round, c.s up."""
    def skin(c): c.t, c.s = np.arctan2(c.y - y, c.x - x) * np.hypot(c.y - y, c.x - x).mean(), c.z; paint(c)
    return skin
def own(paint):
    """Paint that goes with what leans: it finds c.x, c.y and c.z where they were before all of it was moved."""
    def skin(c): held = c.x, c.y, c.z; c.x, c.y, c.z = c.a, c.b, c.c; paint(c); c.x, c.y, c.z = held
    return skin
def specks(P, cell, share, seed=1, size=(.16, .42)):
    """Round spots strewn through space, one in each cell of this length or (1 - share) none, each of its own size. Out: how far a place is from the middle of its spot, 1 at its edge."""
    g = P / cell + 50.5; q = np.floor(g); r = size[0] + (size[1] - size[0]) * dice(q, seed) ** 2; at = .5 + (.5 - r)[:, None] * (np.stack([dice(q, seed + k) for k in (1, 2, 3)], -1) * 2 - 1); return np.where(dice(q, seed + 4) < share, np.linalg.norm(g - q - at, axis=1) / r, 9.)
def pitted(c, on=1., seed=3):
    """Weather on concrete: small pits with a light lower edge, and chipped places where the darker stone inside shows."""
    wild = 1.5 * (cloud(c.P, 1.9, seed, 2) - .5); below = V(0, 0, .28)
    for cell, share, size, dark, edge in ((2.3, .6, (.1, .22), .55, .1), (6.5, .5, (.1, .2), .34, .16)): d, e = (specks(c.P + o, cell, share, seed + int(cell), size) + wild for o in (0, below)); c.col = c.col * (1 - on * dark * step(1.05, .75, d) + on * edge * step(1.1, .8, e) * step(.8, 1.1, d))[:, None]
def riddled(paint, cell=3.2, share=.6, seed=5, size=(.14, .36), rust=rgb(132, 78, 48)):
    """The same paint, eaten full of ragged holes: black inside, a pale torn edge, rust that runs out of them."""
    def skin(c): paint(c); wild = .8 * (cloud(c.P, .9, seed, 2) - .5); d = specks(c.P, cell, share, seed, size) + wild; above = specks(c.P + (0, 0, .9), cell, share, seed, size) + wild; c.lay(.55 * np.maximum(step(2.1, 1.1, d), step(1.5, .8, above)), rust); c.lay(.6 * step(1.5, 1.2, d), rgb(196, 184, 164)); c.lay(step(1.15, .95, d), DARK * .5); c.lies -= step(1.2, 1, d)
    return skin
def scorch(c, x, y, r, turn=0., seed=1, much=1.):
    """A burn on the ground: a ragged black heart, drawn out towards `turn` (degrees), thin smoke round it, grey ash in the middle. No snow lies there."""
    a = math.radians(turn); u, v = (c.x - x) * math.cos(a) + (c.y - y) * math.sin(a), (c.y - y) * math.cos(a) - (c.x - x) * math.sin(a); u = np.where(u > 0, u / 1.7, u); t = np.arctan2(v, u); way = np.stack([np.cos(t), np.sin(t), 0 * t], -1)
    edge = .5 + .5 * men.noise(way * 1.9 + 5, 1., seed) + .22 * (men.noise(way * 5.5 + 9, 1., seed + 1) - .5); k = np.hypot(u, v) / (r * edge) + .5 * (cloud(c.P, .55, seed, 2) - .5); heart, smoke = step(1, .6, k), step(1.75, .75, k); c.col = mix(c.col, np.minimum(c.col, rgb(66, 56, 46)), .62 * much * smoke); c.col = mix(c.col, np.minimum(c.col, SOOT * .55), .95 * much * heart); c.lay(.5 * much * step(.3, .12, k), rgb(112, 104, 94)); c.lies -= 1.2 * smoke
def trefoil(c, u, v, r, on=1.):
    """The sign for radiation: black on a yellow disc with a black rim."""
    q, a = np.hypot(u, v), np.degrees(np.arctan2(v, u)) % 120; blade = band(.3 * r, .78 * r, q, .06 * r) * step(32, 27, np.abs(a - 90)); c.lay(on * step(r * 1.02, r * .96, q), rgb(240, 200, 40), .7); c.lay(on * np.maximum(np.maximum(blade, step(.2 * r, .14 * r, q)), band(.87 * r, .99 * r, q, .03 * r)), DARK)
def dashes(c, x, y, wide=.9, long=1.7, colours=(rgb(206, 104, 54), rgb(216, 208, 190))):
    """A border on the ground round the field x, y, of dashes in two colours."""
    dx, dy = np.minimum(c.x - x[0], x[1] - c.x), np.minimum(c.y - y[0], y[1] - c.y); d = np.minimum(dx, dy); on = band(-wide / 2, wide / 2, d, .1); k = np.floor(np.where(dx < dy, c.y, c.x) / long) % 2; worn = .55 + .35 * step(.4, .6, cloud(c.P, .35, 9, 2)); [c.lay(on * worn * (k == i), q) for i, q in enumerate(colours)]


# ---------------------------------------------------------------- shapes
def shell(b, at, profile, thick, paint, inner=None, top=None, cols=36, lip=None, **k):
    """A round wall, hollow, about the upright axis through `at`. profile: (height over `at`, radius) from below to above. top: f(angles) -> up to what height it still stands there. lip: paint of its upper edge, or of where it broke."""
    p = np.array(profile, float); a = np.linspace(0, 2 * np.pi, cols + 1) - np.pi / 2; high = np.full(len(a), p[-1, 0]) if top is None else np.minimum(top(a), p[-1, 0]); high[-1] = high[0]
    h = p[0, 0] + (high - p[0, 0])[None] * ((p[:, 0] - p[0, 0]) / np.ptp(p[:, 0]))[:, None]; r = np.interp(h, p[:, 0], p[:, 1]); lean = np.interp(h, p[:, 0], np.gradient(p[:, 1], p[:, 0])); ring = np.stack([np.cos(a), np.sin(a), 0 * a], -1); up = V(0, 0, 1.)
    net = lambda off: V(*at) + ring[None] * (r - off)[..., None] + up * h[..., None]; n = unit(ring[None] - up * lean[..., None]); b.add([grid(net(0), n)], paint, **k); b.add([grid(net(thick), -n)], inner if inner is not None else paint, **{'fine': .6, **k})
    b.add([grid(np.stack([net(0)[-1], net(thick)[-1]]), np.broadcast_to(up, (2, cols + 1, 3)))], lip if lip is not None else paint, **{'fine': .8, **k})
def debris(b, at, r, n, size=(1.2, 3.2), paint=None, seed=2, high=0., **k):
    """Broken pieces of wall strewn round `at`, as `chunks` does it, but each of 10 to 13 triangles: their undersides and cut edges are left out."""
    g = np.random.default_rng(seed); rx, ry = np.broadcast_to(r, 2); places = [[], [], []]
    for i in range(n): q, t, s = g.uniform(0, 1) ** .7, g.uniform(0, 2 * np.pi), g.uniform(*size); M = put((at[0] + rx * q * math.cos(t), at[1] + ry * q * math.sin(t), at[2] + high * (1 - q) + .12 * s), turned(('x', g.uniform(-28, 28)), ('y', g.uniform(-28, 28)), ('z', g.uniform(0, 360)))); M[:3, :3] *= s; places[i % 3].append(M)
    for i, q in enumerate(places):
        if not q: continue
        o = ragged(0, 0, (.55, .42), seed + i, 4 + i % 2, .3); m = len(o); top, low = np.c_[o * .92, np.full(m, .2)], np.c_[o, np.full(m, -.22)]; d = np.roll(o, -1, 0) - o; no = unit(np.c_[d[:, 1], -d[:, 0], 0 * d[:, 0]]); cols = np.repeat(np.arange(m), 2), np.c_[np.arange(m), (np.arange(m) + 1) % m].ravel()
        b.add([face(top, V(0, 0, 1.)), grid(np.stack([top[cols[1]], low[cols[1]]]), np.broadcast_to(no[cols[0]], (2, 2 * m, 3)))], paint, q, **{'fine': 1.4, **k})
def pierce(b, since, holes, seed=1):
    """Takes out of all pieces from number `since` on (len(b.pieces) before they were made) what lies in these holes: (x, y, z, radius). The edge is as ragged as the net is fine."""
    for p in b.pieces[since:]:
        for sh in p.sheets:
            M = p.places[0]; mid = (sh.at[sh.tri] @ M[:3, :3].T + M[:3, 3]).mean(1); gone = np.zeros(len(mid), bool)
            for *q, r in holes: gone |= np.linalg.norm(mid - V(*q), axis=1) < r * (.8 + .4 * men.noise(mid * 1., 1.3, seed))
            sh.tri = sh.tri[~gone]
        p.sheets = [sh for sh in p.sheets if len(sh.tri)]
    b.pieces[since:] = [p for p in b.pieces[since:] if p.sheets]
def barrel(b, a, e, r, rows=9, cols=18, paint=None, inner=None):
    """Half a tube from a to e with an inner side of its own, in a net so fine that `pierce` can tear it."""
    M, long, s = along(a, e), math.dist(a, e), np.linspace(0, np.pi, cols + 1); net = np.array([np.c_[np.full(cols + 1, x), np.cos(s) * r, np.sin(s) * r] for x in np.linspace(0, long, rows + 1)]); n = np.stack([0 * net[..., 0], net[..., 1], net[..., 2]], -1) / r; coat = b.painter(paint)
    b.add([grid(net, n)], lambda c: (c.__dict__.update(t=c.a, s=np.arctan2(c.c, c.b) * r), coat(c)), M); b.add([grid(net * (1, .95, .95), -n)], inner if inner is not None else DARK * 1.4, M, fine=.5)
def pagoda(b, x, y, z, high, over=2., lift=1.4, ridge=.12, paint=None, beam=None, knob=True, holes=(), n=9, **k):
    """A curved roof over the rectangle x, y, with a red beam below its eaves. holes: (x, y, radius) where it is broken in; what lies below is yours."""
    since = len(b.pieces); paint, beam = paint or tiled(), beam if beam is not None else lacquer(); M = b.lean; b.sweep(x, y, z, high, ridge, over, lift, 1.45, paint, men.plain(ROOF * .62), eave=.7, n=n, **k); holes and pierce(b, since, [(*(M @ (hx, hy, z + high * .5, 1))[:3], r) for hx, hy, r in holes]); cx, cy = sum(x) / 2, sum(y) / 2
    b.walls(area_(x[0] - .5, x[1] + .5, y[0] - .5, y[1] + .5), (z - 1.4, z - .15), 1., bites=[(hx, hy, r * .8, z - 1.4) for hx, hy, r in holes], paint=beam)
    if knob: b.round([(0, .8), (.4, .8), (.6, .4), (1., .65), (1.5, .5), (2., 0)], put((cx, cy, z + high + .6), UP), GOLD * .8, 10, w=.05)
def casts_shell(b, x, y, levels, thick=.6, start=0, end=360, M=np.eye(4), n=8):
    """As `casts`, for a round wall that one looks into: levels (height, outer radius) from below to above, from start to end in degrees. The sun falls into it, and its rim throws a shade on the far side. M: how it leans."""
    k = max(1, math.ceil((end - start) / 181)); cuts = np.linspace(start, end, k + 1)
    for a, e in zip(cuts, cuts[1:]): b.cast.append(solid([v_lean(M, np.array([(*p, z) for p in arc(x, y, r - thick, r, a, e, n)])) for z, r in levels], 0))
def casts_tower(b, x, y, profile, top=None, M=np.eye(4), much=.94, thick=.14, n=22, levels=5):
    """As `casts_shell`, for a tower with a waist, all round and up to where it still stands. profile, top: as of `shell`. much: how wide the body is against the tower.
    What the sun does not reach of the tower itself lies in this body's shade. Its edge follows the waist, as a hard patch with a nose, and a rim that stands out lays a ring of shade where the sun is high: so above the waist the body grows no wider again.
    A whole tower has a sleeve too: a straight cone close round it, open at both ends and turned inside out. Turned so, only its half behind the tower throws a shadow, on all that lies behind, and what one sees through that half is dark. So light and dark part in one straight line from foot to rim, like the faces of a tower with eight sides."""
    z, r = np.array(profile, float).T; a = np.arange(n + 1) * 2 * np.pi / n; a[-1] = a[0]; high = np.full(n + 1, z[-1] - .05) if top is None else np.minimum(top(a) - .3, z[-1] - .05); out = lambda h: much * np.interp(h, z, np.minimum.accumulate(r)); h = z[0] + .5 + (high - z[0] - .5) * np.linspace(0, 1, levels)[:, None]
    ring = lambda h, r: np.stack([x + r * np.cos(a), y + r * np.sin(a), h], -1); net = [ring(q, out(q)) for q in h]; net = np.array([*net, ring(h[-1], out(h[-1]) - thick), ring(h[0], out(h[0]) - thick), net[0]])
    flat = lambda q, no: grid(v_lean(M, q), no @ M[:3, :3].T); way = np.stack([np.cos(a), np.sin(a), 0 * a], -1); up = np.broadcast_to(V(0, 0, 1.), way.shape); twice = lambda q: np.stack([q, q])
    b.cast.append([flat(net[:levels], np.broadcast_to(way, (levels, *way.shape))), flat(net[levels - 1:levels + 1], twice(up)), flat(net[levels:levels + 2], twice(-way)), flat(net[levels + 1:], twice(-up))])
    if top is None: w = 1.01 / math.cos(np.pi / n); b.cast.append([flat(np.stack([ring(0 * a + z[i], r[i] * w) for i in (0, -1)]), twice(-way))])
def casts_round(b, x, y, levels, n=14):
    """As `casts`, for what is round: levels (height, radius) from below to above."""
    a = np.arange(n) * 2 * np.pi / n; b.cast.append(solid([np.c_[x + r * np.cos(a), y + r * np.sin(a), np.full(n, float(z))] for z, r in levels], 0))
def arc(x, y, inner, outer, start, end, n=9):
    """The plan of a piece of a round wall, from start to end in degrees: what of a broken tower still throws a shadow."""
    t = np.radians(np.linspace(start, end, n)); return [(x + outer * math.cos(k), y + outer * math.sin(k)) for k in t] + [(x + inner * math.cos(k), y + inner * math.sin(k)) for k in t[::-1]]
def brink(at, profile, thick, top, degrees, cols=36):
    """Places in the middle of the broken edge of a `shell`, each at the corner of its net next to one of these directions. at, profile, thick, top, cols: as of that."""
    p = np.array(profile, float); a = np.radians([round((d + 90) % 360 * cols / 360) * 360 / cols - 90 for d in degrees]); h = np.minimum(top(a), p[-1, 0]); r = np.interp(h, *p.T) - thick / 2; return [V(at[0] + q * math.cos(t), at[1] + q * math.sin(t), at[2] + z) for t, q, z in zip(a, r, h)]
def torn_top(plan, z, bites, thick, w=EDGE, seed=1):
    """Places in the middle of the edge where closed `walls` have been broken down: plan, z, bites, thick, seed as of those. From one break to the next, closer than two units."""
    o = Outline(plan, z, True, 0, bites, seed); out = []
    for i in range(o.n): u, high = o.columns(i, *[min(w, .3 * o.long[i])] * 2); out += [V(*(o.P[i] + o.d[i] * s + o.inn[i] * thick / 2), h) for s, h in zip(u[1:-1], high[1:-1]) if h < z[1] - .8]
    return out
def torn_iron(b, at, long=2.2, seed=3, paint=None, r=.13):
    """Bare iron in a broken edge, a bar at each of these places: it begins inside the wall, goes up out of it and is bent over. (`bent` of the toolbox strews its bars beside the places: next to a thin wall they hang in the air.)"""
    g = np.random.default_rng(seed)
    for p in at: d = unit(V(*g.uniform(-.7, .7, 2), 1)); t = g.uniform(0, 2 * np.pi); l = long * g.uniform(.55, 1); side = V(math.cos(t), math.sin(t), 0) * l * g.uniform(.5, 1); b.tube([V(*p) + d * (l * 1.05 * math.sin(k * 1.9) - .7 * (k == 0)) + side * k ** 2 * .8 for k in (0, .3, .55, .78, 1)], r, paint if paint is not None else RUST * .7, 3, fine=.4)
def gate(side, at, wide, low, high, colour=GREEN, much=1.):
    """A `door` as high as its wall: two wings of green sheet steel, each with a frame, rails across and one slanting, a dark gap between them."""
    def leaf(c, u, v):
        half = wide / 2; q = np.where(u < half, u, wide - u); tall = high - low; steel(colour * much, .4)(c); c.rough[:] = .6; rail = np.minimum(np.minimum(q, half - q), np.minimum(v, tall - v)); k = tall / 3; bar = np.minimum(np.abs((v + k / 2) % k - k / 2) + 9 * ((v < k / 2) | (v > tall - k / 2)), np.abs(v % k - q / half * k) * half / math.hypot(half, k))
        on = np.maximum(step(.5, .36, rail), step(.3, .2, bar)); c.col = c.col * (.78 + .5 * on)[:, None] * (1 - .6 * np.exp(-((u - half) / .14) ** 2))[:, None]; c.lay(.4 * step(2.6, 0, v), rgb(96, 84, 60)); c.lies -= .6
    return opening(side, at, wide, low, high, fill=leaf, frame=.7, deep=.4)
def post(b, x, y, z, r=.6, paint=None, foot=True):
    """A red round post from z[0] to z[1], on a stone."""
    b.round([(0, r), (z[1] - z[0], r * .92), (z[1] - z[0], 0)], put((x, y, z[0]), UP), paint if paint is not None else lacquer(), 10, w=0)
    if foot: b.round([(-.3, r * 1.7), (.7, r * 1.5), (.7, 0)], put((x, y, z[0]), UP), FOOT * 1.1, 10, w=.12, fine=.6)
def rhombs(u, v, r):
    """How far a place is from a filled rhomb with one thin line round it, half as wide again as high; inside it is below 0. r: half as wide as they are."""
    d = (np.abs(u) / 1.5 + np.abs(v) - r / 1.5) * .83; return np.minimum(np.abs(d + .065 * r) - .065 * r, d + .27 * r)
def cog(q, a, n=18):
    """A ring with teeth: 1 on it. q: the distance from its middle, 1 at the ends of the teeth; a: the angle"""
    return step(.72, .74, q) * step(.03, -.03, q - .9 - .1 * step(-.25, .25, np.cos(a * n)))
def wheel(c, u, v, r, on=1., ring=GOLD, middle=rgb(30, 28, 25), sign=GOLD, n=18):
    """China's sign, the same on all that is China's: a filled rhomb in a thin line in a wheel with teeth. Made up, and no country's: a star on a cloth, or on red in a wreath, is a flag or a state's arms. middle: None, the ground shows through"""
    q, a = np.hypot(u, v) / r, np.arctan2(v, u)
    if middle is not None: c.lay(on * step(.8, .76, q), middle)
    c.lay(on * cog(q, a, n), ring); c.lay(on * step(.05, -.05, rhombs(u, v, r * .62)), sign)
def column(c, t, s, wide, long, colour=GOLD, n=3):
    """China's red cloths: filled rhombs one below another and a golden foot with teeth, and no round field. t: across the cloth from its middle, s: down from its upper edge"""
    foot = wide * .36; pitch = (long - foot) / n; c.lay(c.all * step(.06, -.06, long - s - foot * (.4 + 1.2 * np.abs(t / (wide / 4) % 1 - .5))), colour)
    k = np.clip(np.floor(s / pitch), 0, n - 1); c.lay(c.all * step(.05, -.05, rhombs(t, (k + .53) * pitch - s, min(wide * .34, pitch * .6))), colour)
def star_disc(b, M, r, gap=.5):
    """A round sign as on all of China's buildings: black, a broad yellow ring with teeth, in its middle a small red field with a tiny star. Its faces towards the X of M and away from it, so thick that a post goes through it unseen."""
    def face_(c):
        q, t = np.hypot(c.b, c.c), np.arctan2(c.c, c.b); teeth = .83 + .09 * step(-.25, .25, np.cos(t * 14)); flat = np.abs(c.LN[:, 0]) > .5; c.lay(c.all, DARK * 1.1, .7); c.lay(flat * step(r * (teeth + .03), r * (teeth - .02), q) * step(r * .5, r * .56, q), rgb(236, 196, 58) * 1.1)
        c.lay(flat * step(r * .42, r * .36, q), rgb(176, 40, 32) * 1.15); c.lay(flat * step(.07, -.07, star(c.b, c.c, r * .25)), rgb(255, 240, 206)); c.col = c.col * 1.15; c.lies -= 1
    b.round([(-gap, 0), (-gap, r), (gap, r), (gap, 0)], M, face_, 18, w=.08, fine=1.5)
def lattice(b, a, e, z, bays=2, r=.28, rail=None, cross=None, sign=0., gone=()):
    """A railing from a to e, (x, y), between the heights z: pale rails, dark red posts and crossed bars. sign: the radius of the star in its middle. gone: numbers of bays that are torn away."""
    a, e = V(*a), V(*e); at = lambda t, h: (*(a + (e - a) * t), h); lo, hi = z; rail, cross = rail if rail is not None else steel(rgb(250, 244, 230), .15), cross if cross is not None else lacquer(rgb(132, 52, 44)); q = np.linspace(0, 1, bays + 1)
    left = [(s, t) for i, (s, t) in enumerate(zip(q, q[1:])) if i not in gone]; b.rods([(at(s, h), at(t, h)) for s, t in ([(0, 1)] if not gone else left) for h in (lo + .4, hi - r)], r, rail); b.rods([(at(t, lo), at(t, hi)) for t in sorted({t for p in left for t in p})], r * 1.3, cross); b.rods([c for s, t in left for c in ((at(s, lo + .5), at(t, hi - r)), (at(s, hi - r), at(t, lo + .5)))], r * .7, cross)
    if sign: d = unit(e - a); m = V(*at(.5, (lo + hi) / 2)); star_disc(b, along(m, m + V(d[1], -d[0], 0)), sign)
def flood(b, at, turn, pitch=35, size=1.):
    """A lamp in a box that looks turn degrees to the left and pitch up."""
    def skin(c): c.lay(c.all, IRON); on = step(.55, .8, c.LN[:, 0]); c.lay(on, rgb(236, 232, 208)); c.glow = c.glow + on[:, None] * V(1., .9, .66); c.lies -= on
    b.rod(V(*at) - (0, 0, .3), V(*at) + (0, 0, 1.1 * size), .2 * size, IRON); b.hull([(-.6 * size, -.45 * size), (.6 * size, -.7 * size), (.6 * size, .7 * size), (-.6 * size, .45 * size)], .9 * size, skin, at=put(V(*at) + (0, 0, 1.2 * size), turned(('y', -pitch), ('z', turn))), w=.1)
def lantern(b, at, r=.75):
    """A round red lantern that hangs at `at`, as at the corners of China's roofs. By night it shines."""
    def skin(c): q = np.abs(c.a) / r; c.lay(c.all, rgb(206, 52, 34), .6); c.col = c.col * (.86 + .22 * ridges(np.arctan2(c.c, c.b), np.pi / 4))[:, None]; c.lay(step(.66, .72, q), GOLD); c.glow = c.glow + V(1., .42, .16) * (step(.75, .6, q) * .9)[:, None]; c.lies -= 1
    b.round([(-r * .95, 0), (-r * .95, r * .42), (-r * .7, r * .5), (-r * .3, r * .96), (r * .3, r * .96), (r * .7, r * .5), (r * .95, r * .42), (r * .95, 0)], put(V(*at) - (0, 0, r), UP), skin, 8, w=0, fine=.7)
def uplight(c, x, y, z, at, colour=V(1., .84, .58), high=9., wide=3.2, mid=None):
    """What lamps at the directions `at` (degrees) throw up a tower that stands at x, y, from the height z on, by night. mid: they stand apart from it, so it is brightest so far above z, and not at its foot."""
    a, q = np.degrees(np.arctan2(c.y - y, c.x - x)), np.hypot(c.x - x, c.y - y); up = np.maximum(c.z - z, 0)
    for t in at: d = np.radians((a - t + 180) % 360 - 180) * q; c.glow = c.glow + colour * (.62 * np.exp(-(d / (wide + .22 * up)) ** 2 - (up / high if mid is None else ((up - mid) / high) ** 2)) * (c.z > z - .5))[:, None]
LAMPLIGHT = rgb(252, 222, 112)
@functools.cache
def _lit(wide, high, panes): return lambda c, u, v: (glass(c, u, v, wide, high, panes, True, LAMPLIGHT), np.maximum(c.glow, LAMPLIGHT * .28, out=c.glow))
def lamplit(side, at, wide, low, high, panes=(2, 1), lit=True):
    """A `window` as China's houses have them by night: yellow, its bars lit too, and so little deep that one sees the light from above."""
    o = window(side, at, wide, low, high, panes, lit, deep=.25); return o._replace(fill=_lit(wide, high - low, panes)) if lit else o
def insulator(b, at, r=.85, high=1.9, n=2, paint=None):
    """Discs one above the other, in the army's colour."""
    s = high / n; b.round([q for i in range(n) for q in ((i * s, r * .5), (i * s + s * .25, r), (i * s + s * .6, r), (i * s + s * .85, r * .5))] + [(high, r * .4), (high, 0)], put(at, UP), paint if paint is not None else army, 7, w=0, fine=.7)
def wire(b, a, e, sag=1., r=.26, n=7, paint=None): t = np.linspace(0, 1, n)[:, None]; b.tube(V(*a) + (V(*e) - V(*a)) * t - V(0, 0, 4 * sag) * t * (1 - t), r, paint if paint is not None else rgb(196, 194, 186), 4, fine=.4)
def snapped(b, path, r, paint=None):
    """A pipe that is torn off at both ends: one looks into it through its rings."""
    paint = paint or steel(); q = [V(*p) for p in path]; cut = lambda p, n: p + unit(n - p) * min(r * .7, np.linalg.norm(n - p) * .4); b.pipe([cut(q[0], q[1]), *q[1:-1], cut(q[-1], q[-2])], r, paint, 9, flanges=False)
    for p, q in ((path[0], path[1]), (path[-1], path[-2])): b.round([(-.15, 0), (-.15, r * 1.42), (.3, r * 1.42), (.3, 0)], along(p, q), lambda c: (paint(c), c.lay((c.LN[:, 0] < -.9) * step(r * .86, r * .74, np.hypot(c.b, c.c)), DARK * .5)), 10, w=.05, fine=.8)
def plumbing(b, path, r, paint=None, clamps=(), torn=False):
    """A pipe along a path, held by dark clamps: (x, y, turn) where it passes them. torn: as `snapped`."""
    (snapped(b, path, r, paint) if torn else b.pipe(path, r, paint or steel(), 10)); [b.round([(-.35, r), (-.35, r + .28), (.35, r + .28), (.35, r)], put((x, y, path[0][2]), turned(('z', t))), BLACK_, 10, w=0, fine=.6) for x, y, t in clamps]
def banner(b, M, wide, high, torn=0., seed=1):
    """A red board in a frame with golden ornaments: two rhombs one in the other, as people hang them up for luck, and a small one on each side. No writing (upright strokes beside them were read as signs), and no flag. M: its middle, X to its right and Z out of the wall. torn: how much of it is burnt and ripped away, 0 to 1."""
    n = max(1, round(wide / (high * 1.5))); pitch = (wide - 1.2) / n; k = min(high * .22, pitch * .172)
    def cloth_(c):
        d = np.minimum(wide / 2 - np.abs(c.a), high / 2 - np.abs(c.b)); c.lay(c.all, rgb(186, 42, 30) * 1.25); c.col = c.col * (.9 + .2 * cloud(c.L * (1.2, .25, 1), .8, 3, 2))[:, None]; c.lay(band(.3, .62, d, .06), GOLD)
        u = (c.a + pitch * n / 2) % pitch - pitch / 2; v = c.b; rhomb = np.minimum(*(np.abs(np.abs(u - s * k * .42) + np.abs(v) - k) for s in (1, -1))) / 1.41; small = np.abs(np.abs(np.abs(u) - k * 2.28) + np.abs(v) - k * .5) / 1.41; c.lay(np.maximum(step(.3, .18, rhomb), step(.27, .15, small)) * (d > .8), GOLD * 1.12)
        dirt = cloud(c.L * (1, .6, 1), .45, seed + 8, 2); c.lay((.16 + .3 * torn) * step(.45, .7, dirt), rgb(96, 50, 38)); torn and c.lay(.95 * step(.62, .4, (c.b / high + .5) + .5 * (c.a / wide) + .5 * (dirt - .5) + .5 * (1 - torn)), SOOT); c.lies -= 1
    o = [(-wide / 2, -high / 2), (wide / 2, -high / 2), (wide / 2, high / 2), (-wide / 2, high / 2)]; b.add([panel(put((0, 0, .22)), o if not torn else bitten(o, [(-wide / 2, -high / 2, high * .75 * torn), (wide * .22, -high / 2, high * .45 * torn)], seed))], cloth_, M, fine=1.3)
    q = [(M @ (x * wide / 2, y * high / 2, .2, 1))[:3] for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; b.rods([e for i, e in enumerate(zip(q, q[1:] + q[:1])) if not torn or i in (1, 2)], .22, BLACK_)
PAPER = (rgb(188, 44, 32), rgb(222, 216, 200), rgb(70, 124, 78), rgb(226, 178, 58), rgb(206, 196, 172), rgb(196, 58, 74), rgb(84, 92, 96))
def posters(b, M, wide, high, seed=1):
    """Old posters pasted over each other, torn, in red, white, green and yellow, with fields, discs and waves of colour: no writing (two upright strokes and one between them are a letter), no faces, no disc alone in a white or green field (flags). M: as of `banner`."""
    g = np.random.default_rng(seed); at, i = -wide / 2, 0
    def sheet_(kind, w, h, k):
        ink, other = PAPER[kind], PAPER[(kind * 3 + 1 + k) % 7]
        def paint(c):
            u, v = c.a / w + .5, c.b / h + .5; c.lay(c.all, ink * 1.1, .9)
            if kind in (1, 4): c.lay(step(.02, -.02, np.hypot((u - .3) * w, (v - .74) * h) - .16 * min(w, h)), PAPER[(2, 3, 6)[k % 3]]); c.lay(step(.02, -.02, v - .18 - .5 * (u if k % 2 else 1 - u)), other); c.lay(step(.02, -.02, v - .32 + .3 * (u if k % 2 else 1 - u)), PAPER[(k + 3) % 7])
            elif kind in (0, 5): [c.lay(step(.34, .2, np.abs((v - at_) * h - .5 * np.sin(u * w * 1.5 + k))), GOLD * 1.1) for at_ in (.36, .56)]; c.lay(step(.03, -.03, np.hypot((u - .5) * w, (v - .78) * h) - .12 * min(w, h)), GOLD * 1.1)
            elif kind == 2: c.lay(step(.4, .6, ridges(u * w - v * h * .5, 1.9)) * band(.2, .7, v, .02), rgb(232, 214, 140)); c.lay(band(.8, .92, v, .02), rgb(236, 230, 210))
            elif kind == 3: c.lay(step(.3, .27, v) + 0., PAPER[0]); c.lay(band(.36, .4, v, .015), PAPER[0]); c.lay(step(.03, -.03, np.hypot((u - .5) * w, (v - .67) * h) - .17 * min(w, h)), PAPER[2])
            else: c.lay(step(.45, .6, cloud(c.L, .42, k, 2)), rgb(168, 160, 142)); c.lay(step(.14, .1, v) + 0., PAPER[3])
            blotch(c, 1.1, .8, .22, k + 3); c.lay(.45 * step(.56, .74, cloud(c.P, .35, k + 5, 2)), rgb(150, 128, 92)); edge = np.minimum(w / 2 - np.abs(c.a), h / 2 - np.abs(c.b)); c.col = c.col * (1 - .25 * step(.35, 0, edge))[:, None]; c.lies -= 1
        return paint
    while at < wide / 2 - 1.2:
        w = min(g.uniform(3.2, 6.6), wide / 2 - at + .4); rows = [(0, high * g.uniform(.84, 1))] if g.uniform() < .4 else [(high * s, high * g.uniform(.42, .52)) for s in (-.25, .25)]
        for y, h in rows:
            o = np.array([(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]) * (1.04, 1); corner = o[g.integers(4)]; o = bitten(o, [(*corner, min(w, h) * g.uniform(.25, .5))], seed + i) if g.uniform() < .6 else o
            b.add([panel(put((at + w / 2, y + g.uniform(-.2, .2), .16 + .035 * (i % 6)), turned(('z', g.uniform(-3.5, 3.5)))), o)], (lambda p, X: lambda c: (c.__dict__.update(a=c.a - X[0], b=c.b - X[1]), p(c)))(sheet_(int(g.permutation(7)[0]) if i % 3 else (1, 0, 4, 2, 3)[i // 3 % 5], w, h, i), (at + w / 2, y)), M, fine=.9); i += 1
        at += w * .93
def on_wall(at, out):
    """Where something hangs on a wall: X to its right, Y up, Z out of it towards `out`, (x, y)."""
    n = unit(V(*out, 0)); return put(at, np.stack([np.cross(V(0, 0, 1), n), V(0, 0, 1), n], 1))
