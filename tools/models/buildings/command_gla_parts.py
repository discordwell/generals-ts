# What the GLA's command center has beside gla_parts.py, and what others of their houses could use. Each takes the building `b` first.
#
#   shell    a dome or any other round vault that can be broken open: one sees how thick it is, and its inner side
#   hoop     a ring or cornice round a dome, which a hit has broken in places
#   coping   a wall's cap of brown tiles, left out where the wall is down
#   shade    a cloth between the four posts of a tower, which the game's bones can wave
#   rug      a carpet on the ground or over a wall
#   weathered   its paint: old cloth, bleached in the middle, dark in its folds and along its edges, with patches sewn on
#   gateway, arched   a great door in a round arch of pale stones, which stands in a dark field full of golden stars; and the same arch, smaller and without the field, for doors at the side. `wings`: the door itself, of golden wood
#   carved, lattice   what closes an opening: a double door of dark wood with brass on it, a window behind a lattice of wood
#   planked, across   boards over windows and doors, one or two to each and no two windows alike
#   bronze      paint of an old dome of metal: clouds of gold and dark, black where it meets its ring
#   thorn       the one slim black thorn on a great dome, which widens in a single sweep to a small bright foot; whole, or with its point bent over
#   rosettes    paint of a drum: a dark frieze with a row of pale roses, which here and there have come off
#   battered    a `hoop` that is a hundred years old: no edge quite round, dents, dirt in its joints and below it
#   sunned      paint over a wall of clay: patches that the sun has bleached beside ochre ones, and rust-brown runs from the edge of its roof
#   slipped     single sandbags that lie across a wall of them or have slid off it
#   thin        a body for the shadow of what is thin: a mast, a plate, a flag
#   smaller_pictures   for a file that is too heavy
#   jar      a water jar
from buildings.gla_parts import *

TILED, SPICE, EBONY, INLAY, GREEN = rgb(142, 100, 62), rgb(206, 112, 42), rgb(58, 44, 34), rgb(190, 152, 86), rgb(88, 98, 62)
box = lambda x0, x1, y0, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


# ---------------------------------------------------------------- round and broken
def torn(P, holes, seed=3, rough=.22):
    """How far each place lies outside of all holes, in units; below 0 it is gone. holes: (x, y, z, radius)"""
    far = np.full(len(P), 99.); wild = cloud(P, .32, seed, 2) - .5 + .6 * (men.noise(P, .9, seed + 1) - .5)
    for x, y, z, r in holes: far = np.minimum(far, np.linalg.norm(P - V(x, y, z), axis=1) + 2 * rough * r * wild - r)
    return far
def shell(b, at, profile, paint=None, inside=None, holes=(), thick=1., cols=36, rows=12, seed=3, rough=.3, broken=BRICK * 1.15, **k):
    """profile: (radius, height) from below to above, about the upright line through at (x, y), in many small steps. holes: as of `torn`."""
    p = np.array(profile, float); way = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; long = way[-1]; wide = p[:, 0].max() * .8
    def place(q, deep=0.):
        """q: (height along the curve, turn) -> place and normal"""
        v, a = np.asarray(q, float).T; at_ = lambda v: np.stack([np.interp(v, way, p[:, 0]), np.interp(v, way, p[:, 1])], -1); r, z = at_(v).T; d = unit(at_(np.minimum(v + .4, long)) - at_(np.maximum(v - .4, 0))); n = np.stack([d[:, 1] * np.cos(a), d[:, 1] * np.sin(a), -d[:, 0]], -1); return np.stack([at[0] + r * np.cos(a), at[1] + r * np.sin(a), z], -1) - n * deep, n
    vs, turns = np.linspace(0, long, rows + 1), np.linspace(0, 2 * np.pi, cols + 1); q = np.stack(np.meshgrid(vs, turns, indexing='ij'), -1).reshape(-1, 2); s = torn(place(q)[0], holes, seed, rough) if holes else np.full(len(q), 9.); q, s = list(map(tuple, q)), list(s); tri, cuts, cut_at = [], [], {}
    def between(i, j):
        key = (min(i, j), max(i, j))
        if key not in cut_at: t = s[i] / (s[i] - s[j]); cut_at[key] = len(q); q.append(tuple(V(*q[i]) * (1 - t) + V(*q[j]) * t)); s.append(0.)
        return cut_at[key]
    for i in range(rows):
        for j in range(cols):
            c = [i * (cols + 1) + j, i * (cols + 1) + j + 1, (i + 1) * (cols + 1) + j + 1, (i + 1) * (cols + 1) + j]; ring, edge = [], []
            if all(s[m] <= 0 for m in c): continue
            for m, n in zip(c, c[1:] + c[:1]):
                if s[m] > 0: ring.append(m)
                if (s[m] > 0) != (s[n] > 0): w = between(m, n); ring.append(w); edge.append(w)
            tri += [(ring[0], ring[m], ring[m + 1]) for m in range(1, len(ring) - 1)]; cuts += [tuple(edge[:2])] * (len(edge) > 1)
    q, tri = np.array(q), np.array(tri); flat = np.c_[q[:, 0], q[:, 1] * wide]; out, n = place(q); coat = b.painter(paint)
    def skin(c): coat(c); w = torn(c.P, holes, seed, rough) if holes else 9.; c.col = c.col * (1 + .18 * step(1.3, .5, w))[:, None] if holes else c.col
    b.add([Sheet(out, n, flat, tri)], skin, **k)
    if holes:
        low, _ = place(q, thick); b.add([Sheet(low, -n, flat, tri)], inside if inside is not None else lambda c: c.lay(c.all, BRICK * .5), **{'fine': .5, **k})
        mid = np.array([(x, y, z) for x, y, z, r in holes]); at4, no4 = [], []
        for i, j in cuts: e = np.stack([out[[i, j]], low[[i, j]]]); m = unit(mid[np.linalg.norm(mid - e.mean((0, 1)), axis=1).argmin()] - e.mean((0, 1))); g = unit(np.cross(e[0, 1] - e[0, 0], e[1, 0] - e[0, 0])); b.add([grid(e, np.broadcast_to(g * (1 if g @ m > 0 else -1), e.shape))], lambda c: (c.lay(c.all, broken), blotch(c, 1.1, .85, .6, 2)), **{'fine': .8, **k})
def hoop(b, at, profile, paint, gaps=(), cols=36, w=.25, **k):
    """profile: (height, radius) from its lower inner edge round to its upper inner one. gaps: (x, y, z, radius) where it is gone."""
    M = put(at, UP); sheet_ = lathe(profile, cols, w)[0]
    if gaps:
        mid = sheet_.at[sheet_.tri].mean(1) @ M[:3, :3].T + M[:3, 3]; turn = np.arctan2(mid[:, 1] - at[1], mid[:, 0] - at[0]); cell = np.floor(turn / (2 * np.pi) * cols + 1e-6); big = max(r for _, r in profile); edge = lambda i: 2 * np.pi * i / cols
        gone = lambda i: any(np.linalg.norm(V(at[0] + big * math.cos(edge(i + .5)), at[1] + big * math.sin(edge(i + .5)), at[2] + profile[1][0]) - V(*g[:3])) < g[3] for g in gaps); lost = {i: gone(i) for i in range(-cols, cols)}; sheet_.tri = sheet_.tri[~np.array([lost[int(i)] for i in cell])]
        for i in range(cols):
            if lost[i] != lost[i - 1]: a = edge(i); d = V(-math.sin(a), math.cos(a), 0) * (1 if lost[i] else -1); ring = np.array([(at[0] + r * math.cos(a), at[1] + r * math.sin(a), at[2] + z) for z, r in profile]); ring = ring if area(ring - ring[0]) @ d > 0 else ring[::-1]; b.add([face(ring, d)], BRICK * .9, fine=.8)
    b.add([sheet_], paint, M, **k)
def over(r, high, z, n=24, point=0.): return [(r * math.cos(t), z + high * math.sin(t) + point * (t / np.pi * 2) ** 5) for t in np.linspace(0, np.pi / 2, n)]          # the curve of a dome for `shell`


# ---------------------------------------------------------------- caps, cloth, carpets
def tiled(base=TILED, pitch=2., seed=3):
    """Old roof tiles laid across a wall, seen from above: brown, each a little other"""
    def paint(c): who = np.floor(c.a / pitch); c.lay(c.all, base, .9); c.col = c.col * ((.86 + .26 * men.noise(np.c_[who, who * 0, who * 0] * 1., 1.37, seed)) * (.80 + .3 * ridges(c.a, pitch)))[:, None]; blotch(c, 1.12, .88, .12, seed)
    return paint
def coping(b, path, z, wide=2.8, high=.9, bites=(), paint=None, w=.15):
    for a, e in zip(path, path[1:]):
        a, e = V(*a), V(*e); long = np.linalg.norm(e - a); t = np.linspace(0, long, int(long / .5) + 1); p = a + (e - a) * (t / long)[:, None]; on = ~np.any([np.linalg.norm(p - g[:2], axis=1) < g[2] * 1.08 for g in bites], 0) if bites else np.ones(len(t), bool)
        for i, j in np.nonzero(np.diff(np.r_[0, on, 0]))[0].reshape(-1, 2):
            if j - i > 3: b.bar((*p[i], z), (*p[j - 1], z), [(-wide / 2, 0), (wide / 2, 0), (wide / 2, .25), (.3, high), (-.3, high), (-wide / 2, .25)], paint if paint is not None else tiled(), w=w)
def dyed(colour=SPICE, seed=4, snow=1.05):
    """Orange cloth, paler where the sun has had it, sewn out of four pieces, with one patch"""
    def paint(c): c.lay(c.all, colour, .95); blotch(c, 1.16, .84, .13, seed); joints(c, (5.9, c.x, seed), dark=.16, wide=.22); c.col = c.col * (.93 + .14 * cloud(c.P * V(.25, 1, 1), .6, seed + 2, 2))[:, None]; drift(c, snow, seed, .11)
    return paint
def weathered(x, y, colour=rgb(178, 96, 38), seed=4, snow=1.05, patches=()):
    """Old cloth over the rectangle x, y: folds run from its corners, where it is tied, into the middle, which the sun has bleached; its edges are dark with soot and sweat, and here and there another piece is sewn on. patches: (x, y, half its length, half its width, degrees, colour)"""
    (x0, x1), (y0, y1) = x, y; corners = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]; mid = V(x0 + x1, y0 + y1) / 2; g = np.random.default_rng(seed); ways_ = [(V(*q), math.atan2(*(mid - q)[::-1]) + math.radians(t), long, w, k) for q in corners for t, long, w, k in zip(g.uniform(-34, 34, 3), g.uniform(7, 15, 3), g.uniform(.45, .8, 3), g.uniform(.30, .55, 3))]
    def paint(c):
        px, py = c.L[:, 0], c.L[:, 1]; n = cloud(c.L * V(1, 1, 0) + seed * 7., .15, seed, 3); m = cloud(c.L * V(1, 1, 0), .42, seed + 2, 3); e = np.minimum(np.minimum(px - x0, x1 - px), np.minimum(py - y0, y1 - py)); q = np.hypot((px - mid[0]) / (x1 - x0), (py - mid[1]) / (y1 - y0)) * 2
        c.lay(c.all, colour, .95); c.lay(.85 * step(.47, .66, n + .14 * (1 - q)), colour * (1.20, 1.38, 1.5)); c.lay(.75 * step(.50, .34, n + .10 * (1 - q)), colour * (.66, .56, .52)); c.col = c.col * (.80 + .40 * m)[:, None]
        for a, t, long, w, k in ways_: dx, dy = px - a[0], py - a[1]; u = dx * math.cos(t) + dy * math.sin(t); v = dy * math.cos(t) - dx * math.sin(t) + .5 * np.sin(u * .6 + t); fold = step(-.5, .8, u) * step(long, long * .35, u); w_ = w * (.7 + .07 * np.maximum(u, 0)); c.col = c.col * (1 - k * fold * np.exp(-(v / w_) ** 2) + .32 * k * fold * np.exp(-((v - 1.6 * w_) / w_) ** 2))[:, None]
        for x_, y_, a, h, t, tone in patches: t = math.radians(t); u, v = (px - x_) * math.cos(t) + (py - y_) * math.sin(t), (py - y_) * math.cos(t) - (px - x_) * math.sin(t); d = np.maximum(np.abs(u) - a, np.abs(v) - h) + .25 * (m - .5); c.lay(.88 * step(.08, -.08, d), tone * (.82 + .36 * m)[:, None]); c.lay(.6 * np.exp(-((d + .12) / .16) ** 2), colour * .28)
        joints(c, (5.9, px, seed), dark=.13, wide=.2); c.lay(.88 * step(1.9, .1, e + 3.4 * (n - .5) + 1.6 * (m - .5)), rgb(58, 36, 24)); drift(c, snow, seed, .11)
    return paint
def shade(b, x, y, z, bones=None, paint=None, sag=1.6, hem=1., cols=8, rows=8, holes=(), seed=3, low=()):
    """Over the rectangle x, y at the height z, hanging through. bones: {name: place}, one behind the other along Y, which wave it. holes: (x, y, z, radius), burnt. low: (x, y, radius, how far) where it has come down."""
    u, v = np.meshgrid(np.linspace(0, 1, rows + 1), np.linspace(0, 1, cols + 1), indexing='ij'); X, Y = x[0] + (x[1] - x[0]) * v, y[0] + (y[1] - y[0]) * u; Z = z - sag * (4 * u * (1 - u) + 4 * v * (1 - v)) * .5 + .12 * np.sin(u * 9 + seed) * np.sin(v * 7)
    for lx, ly, r, d in low: Z = Z - d * step(r, 0, np.hypot(X - lx, Y - ly))
    net = np.stack([X, Y, Z], -1); coat = paint if paint is not None else dyed(seed=seed); top = sheet_up(net)[0]; round_ = np.concatenate([net[0], net[1:, -1], net[-1, -2::-1], net[-2::-1, 0]]); out = unit((round_ - net.mean((0, 1))) * (1, 1, 0)); drop = hem * np.random.default_rng(seed + 3).uniform(.15, 1.15, len(round_)) * (1 - .3 * (np.arange(len(round_)) % 2)); edge = np.stack([round_, round_ + out * .15 - up_ * drop[:, None]]); skirt = grid(edge, np.stack([out, out]))
    if holes: keep = torn(net.reshape(-1, 3), holes, seed, .3)[top.tri].max(1) > 0; top.tri = top.tri[keep]; skirt.tri = skirt.tri[torn(edge.reshape(-1, 3), holes, seed, .3)[skirt.tri].max(1) > 0]
    def skin(c): coat(c); holes and c.lay(.95 * step(2.6, .4, torn(c.P, holes, seed, .3)), SOOT)
    both = [top, skirt]; both += [Sheet(q.at, -q.normal, q.flat, q.tri, q.edge) for q in both]; both[2].tri, both[3].tri = top.tri[:, ::-1], skirt.tri[:, ::-1]; held = b.part
    if bones: names, rest = list(bones), np.array(list(bones.values()), float); hold = lambda P: np.stack([np.interp(P.reshape(-1, 3)[:, 1], rest[:, 1], np.eye(len(names))[i]) for i in range(len(names))], -1); b.on(names[0], lean=b.lean); b.add(both, skin, fine=.9); b.cloths.append((names, rest, [(s, hold(s.at)) for s in both])); b.without += names[1:]; b.on(held)
    else: b.add(both, skin, fine=.9)
def rug(b, at, long, wide, turn=0., one=rgb(150, 62, 44), two=CREAM, three=rgb(64, 58, 66)):
    """A carpet: a border, and diamonds along its middle"""
    def paint(c):
        e = np.minimum(long / 2 - np.abs(c.a), wide / 2 - np.abs(c.b)); c.lay(c.all, one, .95); c.lay(band(.35, .8, e, .08), two, .95); pitch = wide * .9; d = np.abs((c.a / pitch + .5) % 1 - .5) * 2 + np.abs(c.b) / (wide * .36); c.lay(step(1.02, .94, d) * (e > 1), three); c.lay(step(.66, .58, d) * (e > 1), two, .95); c.lay(step(.34, .26, d), one); blotch(c, 1.06, .9, .2, 3)
    b.box((-long / 2, long / 2), (-wide / 2, wide / 2), (-.1, .22), paint, at=[put(at, turned(('z', turn)))], w=.08, fine=1.2)
def jar(b, at, high=3.2, colour=rgb(176, 112, 74)): b.round([(0, .2 * high), (.2 * high, .3 * high), (.55 * high, .34 * high), (.82 * high, .17 * high), (high, .21 * high), (high, .1 * high), (high * .85, 0)], put(at, UP), lambda c: (clay(colour)(c), c.lay(band(high * .5, high * .6, c.a, .05), CREAM, .9)), 9, w=.08, fine=.8)


# ---------------------------------------------------------------- doors and windows
def door_skin(c, u, v, wide, high, ajar=0., share=.68):
    """A field of dark carved wood with a round arch in it, and below that a double door with panels of brass; a fan of coloured glass above it. ajar: so wide a gap stands open between its wings. share: how much of the width the door takes"""
    w = wide * share; h = high * .93 - w / 2; half = np.abs(u - wide / 2); line = lambda d, k=.16: np.exp(-(d / k) ** 2); q = np.hypot(half, np.maximum(v - h, 0)); e = q - w / 2; within = step(.05, -.05, e) * (v < high)
    c.lay(c.all, rgb(56, 42, 32), .8); far = lambda a, g: np.abs((a / g + .5) % 1 - .5) * 2; star = far(u - wide / 2, 1.7) + far(v, 1.7); c.lay(.5 * step(.80, .62, star) * step(.5, .7, e), INLAY * .85); c.lay(step(.22, .12, np.minimum(np.minimum(u, wide - u), high - v)), INLAY * .7)
    c.lay(band(0, .7, e, .08), INLAY * 1.1); c.lay(within, rgb(78, 56, 34)); low = within * (v < h - .1); side = w / 2 - half; row = v % (h / 3); panel_ = np.maximum(np.abs(half - w * .25) / (w * .17), np.abs(row - h / 6) / (h / 6 * .78)); c.lay(.85 * low * band(.72, 1., panel_, .07), INLAY * 1.1); c.lay(low * step(.66, .6, panel_), rgb(48, 34, 24)); c.lay(.7 * low * line((half - w * .25) * .8, .14) * (panel_ < .6), INLAY)
    up = within * (v >= h + .25); turn = np.arctan2(v - h, u - wide / 2); fan = up * step(w * .42, w * .38, q) * step(.14, .26, np.abs((turn / np.pi * 6 + .5) % 1 - .5) * 2 * q * .5) * step(w * .08, w * .12, q); c.lay(up, INLAY * .8); c.lay(fan, rgb(66, 78, 86)); c.lay(within * band(-.1, .25, v - h, .06), INLAY * 1.1)
    gap = low * step(ajar / 2 + .08, ajar / 2 - .08, half) if ajar else low * line(half, .15) * .8; c.lay(gap, DARK * .5); c.glow = c.glow + LIGHT_ * (fan + (gap * .8 * np.exp(-(v / high) ** 2) if ajar else 0))[:, None]; c.lies -= 1
def carved(side, at, wide, low, high, ajar=0., **k): return opening(side, at, wide, low, high, fill=lambda c, u, v: door_skin(c, u, v, wide, high - low, ajar), **{'deep': 1.2, 'frame': .7, **k})
def wings(c, u, v, wide, high, gain=1.3):
    """A double door of golden wood in a round arch: carved panels, dark joints and nails, and in the arch above it a fan of wood with coloured glass, which shines by night. u from the left, v from below; high: the top of the arch"""
    r = wide / 2; sill = high - r; half = np.abs(u - r); q = np.hypot(half, np.maximum(v - sill, 0)); wood, gold, deep = rgb(190, 126, 50), rgb(226, 172, 84), rgb(104, 62, 28); grain = men.noise(np.c_[u * 5, v * .5, u * 0], 1., 4)
    c.lay(c.all, wood, .9); c.col = c.col * (.86 + .28 * grain)[:, None]; rows = 3; k = sill / rows; row = v % k; x = (half - r * .5) / (r * .36); y = (row - k / 2) / (k * .38); box_ = np.maximum(np.abs(x), np.abs(y)); low = v < sill - .1; star = np.abs(x) + np.abs(y)
    c.lay(low * band(.84, 1.06, box_, .05), gold); c.lay(.85 * low * step(.84, .78, box_), deep); c.lay(low * step(.70, .62, star), gold * .94); c.lay(low * step(.36, .28, star), deep); c.lay(.8 * low * step(.22, .12, half), rgb(40, 24, 14)); c.lay(.6 * low * step(.3, .15, r - half), deep)
    c.lay(band(-.35, .5, v - sill, .08), gold * 1.05); up = v > sill + .5; turn = np.arctan2(v - sill - .5, u - r); rays = np.abs((turn / np.pi * 7 + .5) % 1 - .5) * 2 * np.maximum(q, .1) * np.pi / 14; glass_ = up * step(r * .30, r * .34, q) * step(.14, .28, rays) * step(r * .86, r * .82, q); c.lay(up * step(r * .30, r * .34, q), wood * .8); c.lay(glass_, mix(rgb(38, 56, 66), rgb(92, 58, 36), np.floor(turn / np.pi * 7 + .5) % 2)); c.lay(up * band(r * .24, r * .34, q, .05), gold)
    c.col = c.col * gain * (1 - .30 * step(1.4, 0, v))[:, None]; c.glow = c.glow + LIGHT_ * (glass_ * .62 + .5 * low * step(.3, .1, half))[:, None]; c.lies -= 1; c.rough = c.all * .6
def arch_of(wide, high, n=12, out=0.):
    """The line of a round arch, its foot at 0; out: so much wider on all sides but below"""
    r = wide / 2 + out; sill = high - wide / 2; t = np.linspace(0, np.pi, n + 1); return np.r_[[(-r, 0), (r, 0)], np.c_[r * np.cos(t), sill + r * np.sin(t)]]
def stones(wide, high, deep=1.2, base=rgb(224, 208, 164)):
    """Paint of the stones of an arch: pale, every other one a little more ochre, with narrow joints and a carved line along the middle"""
    sill = high - wide / 2
    def paint(c):
        turn = np.arctan2(c.b - sill, c.a); above = c.b > sill; n = max(7, int(np.pi * (wide / 2 + deep / 2) / 2.1) | 1); s = np.where(above, turn / np.pi * n, c.b / 2.3); f = np.abs(s % 1 - .5) * 2; who = (np.floor(s) + (c.a > 0) * ~above) % 2; q = np.where(above, np.hypot(c.a, c.b - sill), np.abs(c.a)) - wide / 2; face_ = c.LN[:, 2] > .6
        c.lay(c.all, mix(base * 1.06, mix(base, OCHRE, .34), who)); blotch(c, 1.07, .90, .3, 6); c.col = c.col * (1 - .30 * step(.89, .97, f) - .26 * face_ * np.exp(-((q - deep * .36) / .13) ** 2) + .10 * face_ * np.exp(-((q - deep * .58) / .16) ** 2))[:, None] * 1.36; c.lay(.35 * step(2.5, .2, c.z), EARTH * .8)
    return paint
def arched(b, M, wide, high, band_=1.1, out=.75, back=0., fine=1.3, paint=None):
    """The stones round an arch, in the plane of a wall: M: (along it, up, out of it), 0 in the middle of its foot. They stand out by `out` and reach back to -back, where the door is"""
    o, i = arch_of(wide, high, out=band_), arch_of(wide, high); f = put((0, 0, out)); b.add([panel(f, o, [i]), rim(f, o, out + .3), rim(f, i, out + back, False)], paint if paint is not None else stones(wide, high, band_), M, fine=fine)
def gateway(b, M, wide, high, field, band_=1.3, out=.8, back=1., sink=.3):
    """The great door of a house: `arched`, in a dark field as large as `field` (wide, high) with a golden net in it and a row of pale roses round it, which lies `sink` before the wall"""
    w, h = field; big = np.array([(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)]); f = put((0, 0, sink)); sill = high - wide / 2
    def tracery(c):
        e = np.minimum(w / 2 - np.abs(c.a), h - c.b); side = h - c.b > w / 2 - np.abs(c.a); n = round((w - 1.6) / 1.5); s = (w - 1.6) / n; u = np.where(side, h - .8 - c.b, c.a + w / 2 - .8) / s; x, y = (u % 1 - .5) * s, e - .8 - s / 2; q, a = np.hypot(x, y), np.arctan2(y, x); pale, gold, night = rgb(232, 212, 168), rgb(206, 152, 72), rgb(46, 32, 25)
        c.lay(c.all, night); blotch(c, 1.25, .8, .3, 5); inner = step(.8 + s, 1. + s, e); gx, gy = c.a / 1.9, (c.b - h) / 1.9; net = np.minimum(np.abs((gx + gy + .5) % 1 - .5), np.abs((gx - gy + .5) % 1 - .5)) * 1.34; c.lay(.8 * inner * step(.20, .09, net), gold * .85); c.lay(inner * step(.42, .34, np.hypot((gx + gy + .5) % 1 - .5, (gx - gy + .5) % 1 - .5) * 1.34), pale * .9)
        c.lay((1 - inner) * step(.06, -.06, q - s * .36 * (.80 + .20 * np.cos(8 * a))), pale); c.lay((1 - inner) * step(s * .13, s * .08, q), night); c.lay(band(.0, .36, e, .06) + band(.66 + s, .96 + s, e, .06), gold)          # a row of pale roses round it, as one knows it from the original
        c.col = c.col * 1.34; c.lay(.3 * step(3, .3, c.b), EARTH * .7); c.lies -= .6
    b.add([panel(f, big, [arch_of(wide, high, out=band_ * .6)]), rim(f, big, sink + .5)], tracery, M, fine=1.5); arched(b, M, wide, high, band_, out, back)
def lattice(side, at, wide, low, high, arch=0., **k):
    """Crossed laths before a dark room in which a lamp burns by night"""
    def fill(c, u, v): d = np.minimum(*(np.abs((q / 1.25 + .5) % 1 - .5) * 1.25 for q in (u - wide / 2 + v, u - wide / 2 - v))) / math.sqrt(2); open_ = step(.10, .2, d); c.lay(c.all, rgb(118, 70, 42)); c.lay(open_, DARK * .7); edge = np.minimum(np.minimum(u, wide - u), v); c.lay(step(.35, .25, edge), TIMBER * .9); c.glow = c.glow + rgb(255, 234, 146) * ((.66 + .34 * open_) * step(.15, .3, edge))[:, None]; c.lies -= 1
    return opening(side, at, wide, low, high, arch=arch, fill=fill, **{'deep': .3, 'frame': .6, **k})


# ---------------------------------------------------------------- boards
NAILED = (((.06, 13, 1.25),), ((.26, -7, 1.1), (-.20, 11, 1.4)), (), ((-.10, -24, 1.35),), ((.10, 27, 1.2),), ((.30, 5, 1.3), (-.02, -9, 1.05)), ((-.22, 8, 1.15),), (), ((.18, -15, 1.45), (-.26, -4, 1.1)), ((.02, -33, 1.3),), ((.22, 18, 1.2), (-.24, 6, 1.3)))          # for one window after the other: (how high, as a share of it, degrees, how long as a share of the usual)
def planked(b, path, z, openings, lean=0., bites=(), first=0, most=5., colour=rgb(190, 152, 102)):
    """One or two boards nailed over each window (openings up to `most` wide), slanting as they came to hand, and some windows with none. No two that stand beside each other are alike: three boards to each, two level and one between them, are letters from afar. first: where in the list it begins"""
    o = toolbox.Outline(path, z, True, lean, bites, 1); places = {}
    for i, q in enumerate(q for q in openings if q.wide <= most and (o.top(q.side, np.array([q.at])) > q.high + .5).all()):
        M = o.frame(q.side) @ put((q.at, ((q.low + q.high) / 2 - z[0]) * o.slope, .32))
        for k, (up, turn, far) in enumerate(NAILED[(i * 3 + first) % len(NAILED)]): places.setdefault(round((q.wide + 1.7) * far * 1.25) / 1.25, []).append(M @ put((.25 * (-1) ** i, up * (q.high - q.low), .1 * k), about('z', turn)))
    for long, at in places.items(): board_(b, long, 1.15, at, colour)
def board_(b, long, wide, at, colour, seed=3):
    n_ = unit(np.array([(0, -1, .25), (0, -.5, 1), (0, .5, 1), (0, 1, .25)])); h = wide / 2; net = np.array([[(x, y, v) for y, v in ((-h, -.1), (-h * .92, .34), (h * .92, .34), (h, -.1))] for x in (-long / 2, long / 2)]); net[0, :, 0] += (0, .1, .35, .4); net[1, :, 0] -= (.3, .25, 0, 0)
    def paint(c): c.lay(c.all, colour, .9); c.col = c.col * (.80 + .34 * men.noise(np.c_[c.a * .25, c.b * 3.2, c.b * 0], 1., seed))[:, None]; c.lay(.8 * step(.24, .12, np.hypot(np.abs(c.a) - long / 2 + .7, c.b)), DARK); c.lay(.3 * step(.5, .1, long / 2 - np.abs(c.a)), TIMBER * .6)
    b.share([grid(net, np.stack([n_, n_]))], paint, at, fine=1.2)
def across(b, M, boards, colour=rgb(184, 118, 62)):
    """Long boards nailed right across a door. M: as of `arched`; boards: (along the wall, up, degrees, long, wide), the later ones over the earlier ones"""
    for i, (x, y, turn, long, wide) in enumerate(boards): board_(b, long, wide, [M @ put((x, y, .95 + .36 * i), about('z', turn))], colour * (1 - .08 * (i % 2)), 3 + i)


# ---------------------------------------------------------------- an old dome
def bronze(at, low, high, bright=100., seed=3, seams=16):
    """Old metal: polished where wind and sand rub it, else cloudy, dark and green, black above the ring round its foot and below its spire. at: its middle (x, y); low, high: where it begins and its crown; bright: towards which side (degrees) it shines most"""
    ramp = np.array([rgb(58, 34, 16), rgb(112, 62, 22), rgb(160, 92, 30), rgb(208, 130, 34), rgb(248, 178, 50), rgb(255, 202, 88)])
    def paint(c):
        x, y = c.P[:, 0] - at[0], c.P[:, 1] - at[1]; a = np.arctan2(y, x); q = np.hypot(x, y); h = (c.z - low) / (high - low); big, mid, fine_ = cloud(c.P, .055, seed, 2), cloud(c.P * V(1, 1, .6), .12, seed + 4, 3), cloud(np.c_[np.cos(a) * 9, np.sin(a) * 9, c.z * .12], .55, seed + 6, 3); near = np.maximum(np.cos(a - math.radians(bright)), -.35)
        k = .44 + 1.35 * (big - .5) + 1.15 * (mid - .5) + .5 * (fine_ - .5) + .24 * near * step(.1, .5, h) + .12 * np.exp(-((h - .55) / .22) ** 2); k = np.clip(k, 0, .999) * 5; i = k.astype(int); c.lay(c.all, mix(ramp[i], ramp[i + 1], k - i), .6); green = step(.52, .66, cloud(c.P, .09, seed + 9, 3)) * step(.9, .2, near); c.col = mix(c.col, c.col * (.82, .90, .74), green)
        black = step(.36, .10, h + .34 * (fine_ - .5) + .30 * (mid - .5)); c.lay(.94 * black, rgb(34, 23, 16)); c.lay(.9 * step(4.6, 2.9, q + 1.6 * (mid - .5)) * (h > .5), rgb(34, 24, 18)); s = np.abs((a / (2 * np.pi) * seams + .5) % 1 - .5) * 2 * np.pi * q / seams; c.col = c.col * (1 - .09 * step(.44, .62, cloud(c.P, .16, seed + 12, 2)) * np.exp(-(s / .2) ** 2))[:, None]
        c.rough = .50 + .25 * black; c.lies += .9 * step(.15, .6, c.N[:, 2]) * step(.34, .56, fine_ + .5 * (cloud(c.P, .14, 9, 2) - .5)) * step(.10, .32, h)          # snow slides down it in streaks
    return paint


# ---------------------------------------------------------------- what is left of a house
def parapet(b, path, z, bites=(), wide=1.05, **k):
    """`worn` round a roof, closed, which is gone wherever the wall below it is: bites: (x, y, radius, ..)"""
    left = runs(path, [(x, y, r * wide) for x, y, r, *_ in bites]) if bites else None
    if left is None: return worn(b, path, z, closed=True, **k)
    for p in left:
        if np.linalg.norm(np.diff(p, axis=0), axis=1).sum() > 2.5: worn(b, p, z, closed=False, bites=[(*p[i], 2.2, z[0] + .35 * (z[1] - z[0])) for i in (0, -1)], **k)
def bricks_of(b, at, r, n, size=(1.3, 3.), paint=None, high=0., seed=2):
    """Broken bricks and lumps of clay strewn round `at`, most near the middle; half the triangles of `chunks`"""
    g = np.random.default_rng(seed); rx, ry = np.broadcast_to(r, 2); places = [[], []]
    for i in range(n): q, t, s = g.uniform(0, 1) ** .7, g.uniform(0, 2 * np.pi), g.uniform(*size); M = put((at[0] + rx * q * math.cos(t), at[1] + ry * q * math.sin(t), at[2] + high * (1 - q) + .12 * s), turned(('x', g.uniform(-35, 35)), ('y', g.uniform(-35, 35)), ('z', g.uniform(0, 360)))); M[:3, :3] *= s; places[i % 2].append(M)
    for i, q in enumerate(places):
        o = np.array([(-.5, -.34), (.42, -.4), (.54, .3), (-.4, .38)]) * (1, -1 if i else 1)
        if q: b.add(solid([np.c_[o * k, np.full(4, z)] for z, k in ((-.26, 1), (.26, .86))], 0), paint, q, fine=1.6)
def ruins(b, at, r, high, n=14, seed=1, colour=WALL * .8, size=(1.3, 3.2)):
    """As `rubble`, of fewer triangles"""
    b.heap(at, r, high, lambda c: (c.lay(c.all, colour * .88, .95), blotch(c, 1.12, .82, .3, seed)), seed, 12); bricks_of(b, at, r, n, size, mud(colour * 1.12, bare=0, seed=seed), high, seed + 3)


# ---------------------------------------------------------------- what stands out against the sky, and what runs round a dome
def thorn(b, M, high=16.5, r=1.35, foot=2.6, paint=None, bent=(), cols=8):
    """M: where the dome ends, X up. foot: how wide its bright foot is; r: how wide the thorn is above its sweep. bent: (way out of its line, up) from where it is bent on: places of its point"""
    def dark(c): metal(rgb(33, 33, 38), rust=.06)(c); c.lies -= 1; c.bare = c.all * .5
    def skin(c): dark(c); c.lay(band(.12, .72, c.a, .07), rgb(222, 192, 164), .45)
    sweep = [(-.8, foot * 1.05), (.1, foot), (.75, foot * .86), (.95, foot * .74), (1.7, r * 1.46), (2.8, r * 1.14), (4., r)]
    if not bent: return b.round(sweep + [(high * .55, r * .56), (high, .06), (high, 0)], M, skin, cols, w=0, fine=1.1)
    b.round(sweep + [(4.1, 0)], M, skin, cols, w=0, fine=1.1); at = [M[:3, 3] + M[:3, 0] * z + M[:3, 1] * u for u, z in ((0, 3.9), *bent)]; b.tube(at, [r, *np.linspace(r * .94, .08, len(bent))], dark, cols, fine=1.)
def rosettes(coat, at, r, low, n=64, high=2.8, pale=rgb(236, 220, 184), dark=rgb(46, 34, 28), seed=4):
    """Round a drum of the radius r about at (x, y), from the height `low` on, `high` wide: n roses"""
    def paint(c):
        coat(c); a = np.arctan2(c.P[:, 1] - at[1], c.P[:, 0] - at[0]) / (2 * np.pi) * n; s = 2 * np.pi * r / n; u, v = (a % 1 - .5) * s, c.z - low - high / 2; q, t = np.hypot(u, v), np.arctan2(v, u); on = band(low, low + high, c.z, .07); left = 1 - .85 * step(.60, .68, cloud(c.P, .22, seed, 3)); big = s * .46
        c.lay(on * .96, dark); c.lay(on * left * step(.09, -.09, q - big * (.80 + .20 * np.cos(8 * t))), pale * (.84 + .3 * cloud(c.P, .8, seed + 2, 2))[:, None]); c.lay(on * left * band(big * .30, big * .52, q, .06), dark); c.lay(.8 * left * (band(low, low + .24, c.z, .05) + band(low + high - .24, low + high, c.z, .05)), INLAY * .8)
        c.col = c.col * (1 - .38 * step(low + high + 1.6, low + high - .2, c.z) * (c.z > low + high) - .20 * np.exp(-np.maximum(low - c.z, 0) / .8) * (c.z < low))[:, None]; c.lay(.5 * step(.52, .66, cloud(np.c_[a * .9, c.z * .16, a * 0], 1., seed + 5, 3)) * (c.z < low), TILED * .62)          # dirt under it, which the rain has drawn down
    return paint
def battered(b, at, profile, paint, gaps=(), cols=40, seed=5, much=.2, sections=7, **k):
    """As `hoop`. sections: of so many pieces it was put together"""
    first = len(b.pieces); wide = max(r for _, r in profile)
    cuts = np.cumsum(np.random.default_rng(seed).uniform(.35, 1.65, sections)); cuts = cuts / cuts[-1] * 2 * np.pi; weak = np.random.default_rng(seed + 1).uniform(.15, .8, sections)
    def skin(c):
        paint(c); a = np.arctan2(c.P[:, 1] - at[1], c.P[:, 0] - at[0]) % (2 * np.pi); gap = np.abs((a[:, None] - cuts + np.pi) % (2 * np.pi) - np.pi) * wide; who = gap.argmin(1); d = gap[np.arange(len(a)), who] + .35 * (cloud(c.P, .9, seed + 8, 2) - .5); n, fine_ = cloud(c.P, .42, seed, 3), cloud(c.P, 1.1, seed + 3, 2); grime = np.clip(weak[who] * np.exp(-(d / .7) ** 2) + 1.3 * (n - .55), 0, .5); c.col = c.col * (1 - grime * .5)[:, None] * (.95 + .14 * fine_)[:, None]
        c.lay(.8 * weak[who] * np.exp(-(d / .12) ** 2), rgb(60, 44, 28)); c.lay(.85 * step(.16, .04, c.edge + 1.25 * np.maximum(n - .36, 0) + .3 * (fine_ - .4)), rgb(120, 86, 52)); c.lay(.8 * step(.72, .75, n + .12 * (fine_ - .5)), rgb(138, 98, 58))          # joints at unlike places, edges that are worn through, a few spots where the paint has come off
    hoop(b, at, profile, skin, gaps, cols, **k)
    for p in b.pieces[first:]:
        M = p.places[0]; turn = np.linalg.inv(M)
        for sh in p.sheets:
            P = sh.at @ M[:3, :3].T + M[:3, 3]; d = (P - V(*at)) * (1, 1, 0); a = np.arctan2(d[:, 1], d[:, 0]); ring = np.c_[np.cos(a) * 3.1, np.sin(a) * 3.1, a * 0]; out, up = men.noise(ring, 1.7, seed) - .5, men.noise(ring, 1.3, seed + 4) - .5; edge = step(wide * .90, wide * .97, np.linalg.norm(d, axis=1)); P = P + unit(d + 1e-9) * (2 * much * out * edge)[:, None] + up_ * (1.5 * much * up * edge)[:, None]; sh.at = (P - M[:3, 3]) @ turn[:3, :3].T


# ---------------------------------------------------------------- walls in the sun, bags that have slid, shadows
def sunned(coat, top=None, much=1., seed=41):
    """top: where the edge of the roof is, from which rust-brown runs come down"""
    def paint(c):
        coat(c); upright = step(.7, .4, np.abs(c.N[:, 2])); big, mid, pebble = cloud(c.P, .16, seed, 3), cloud(c.P, .5, seed + 3, 3), cloud(c.P, 1.25, seed + 6, 2); c.lay(.40 * much * upright * step(.50, .68, .5 * big + .5 * mid), rgb(222, 166, 74)); c.lay(.45 * much * upright * step(.50, .36, .55 * big + .45 * mid), rgb(255, 246, 196)); c.lay(.42 * much * step(.53, .64, pebble + .3 * (mid - .5)), rgb(206, 146, 66)); c.lay(.5 * much * step(.46, .36, pebble), rgb(255, 248, 206)); c.col = c.col * (1 + much * (.40 * (mid - .5) + .2 * (pebble - .5)))[:, None]          # coarse plaster, each grain of it cream or ochre
        if top is not None: run = cloud(np.c_[c.t * .8, c.s * .05, c.t * 0], .8, seed + 9, 3); deep = top - c.z; c.lay(.42 * upright * (deep > 0) * step(.0, .22, run - .38 - .05 * deep + .22 * (mid - .5)), rgb(184, 112, 52)); c.lay(.45 * upright * step(.9, .2, deep) * (deep > 0), rgb(120, 66, 34))
    return paint
def slipped(b, places, colour, long=2.3, wide=1.5, high=.85):
    """places: (x, y, z, degrees to the left, leaning forward, leaning to its side)"""
    o = np.array([(-.5, -.28), (-.36, -.5), (.36, -.5), (.5, -.28), (.5, .28), (.36, .5), (-.36, .5), (-.5, .28)]) * (long, wide); rings = [np.c_[o * k, np.full(8, z * high)] for z, k in ((-.5, .74), (-.05, 1.), (.5, .70))]
    def paint(c): c.lay(c.all, colour, .95); c.col = c.col * (.80 + .36 * cloud(c.L, .9, 5, 2) - .34 * step(.40, .5, np.abs(c.a) / long) - .22 * step(.1, -.35, c.c / high))[:, None]; c.bare = c.all * .8; c.lies -= .2
    b.add(soft(np.array(rings), True) + [face(rings[2], up_)], paint, [put((x, y, z), turned(('y', pitch), ('x', roll), ('z', turn))) for x, y, z, turn, pitch, roll in places], fine=1.2)
def thin(b, corners, thick=.16):
    """corners: a flat outline in space, three or more; it gets a little thickness and goes into the shadow"""
    q = np.array(corners, float); n = unit(area(q)) * thick / 2; b.cast.append(solid([q - n, q + n], 0))
def thin_rod(b, a, e, r0, r1):
    """A rod of three sides for the shadow, r0 thick at a and r1 at e"""
    M = along(a, e); long = np.linalg.norm(V(*e) - V(*a)); ring = lambda x, r: [tuple(v_lean(M, V(x, r * math.cos(t), r * math.sin(t))[None])[0]) for t in (.5, 2.6, 4.7)]; b.cast.append(solid([ring(0, r0), ring(long, r1)], 0))


# ---------------------------------------------------------------- the file
def smaller_pictures(size=896):
    """Together with `lighter_pictures`: pictures of 1,024 points are written with so many, a quarter less to load at 896. For what is broken and fortified at once"""
    write = toolbox.men.webp
    def webp(a, q=90):
        if len(a) != 1024: return write(a, q)
        from PIL import Image
        return write(np.dstack([np.asarray(Image.fromarray(np.asarray(a[..., i], np.float32)).resize((size, size), Image.LANCZOS)) for i in range(a.shape[2])]).clip(0, 1), q)
    toolbox.men.webp = webp
