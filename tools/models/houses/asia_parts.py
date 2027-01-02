# What the houses of the Asian towns have in common, on top of ../buildings/kit.py. Each keeps the ground plan, height, roof, colour and the one thing by which people know the game's, drawn anew by us: no real sign, no writing. Fronts, boards and fire: asia_faces.py.
#
# A house is made of blocks. A block is an outline with storeys, and each storey is a row of bays: a bay is two triangles with a painted front, and what is alike shares one piece of the picture. What stands out of the wall (balconies, air conditioners, awnings) is real.
#
# block                       walls in bays, torn by `bites` down to a height, with the storeys, rooms and broken edges that one sees then; its roof
# pane, shutter, rail         painted on a bay: a window, a roller shutter, a railing
# balcony, cooler, awning     what hangs on a bay
# drum, heater, hut, washing, aerial, bush, planter   what stands on roofs
# fallen                      what lies before the foot of a broken wall
from buildings.kit import *
from buildings.china_parts import debris, pierce, tiled
from houses.asia_fits import MASTS, parts_of

HOUSES = dict(cbnaptsingle='gallery_flats whole damaged ruin rubble held', cbnaptbuil='sandstone_block', cbnbank='banded_tower', cbnhotel01='yellow_hotel', cbnretal05='corner_store', cbnretal02='narrow_store', cbnhongk03='framed_tower', cbnmegamal='cube_mall', cbnbtraist='rail_hall', cbnarcade='game_house', cbnoffice1='grid_office', cbnfcitywh='palace_wall', cbnfcitysh='palace_gate', cbnhongk02='court_hotel')          # the house, by the name of the game's model, and its program
RENDER, STONE_, SLATE, GLASS_, ROOM, BROKEN = rgb(206, 198, 180), rgb(168, 164, 154), rgb(122, 122, 118), rgb(52, 66, 74), rgb(150, 138, 116), rgb(182, 172, 152)
oblong = lambda x0, x1, y0, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
field = lambda u, v, u0, u1, v0, v1, s=.1: band(u0, u1, u, s) * band(v0, v1, v, s)
dice = lambda *q: (math.sin(sum(x * k for x, k in zip(q, (12.9898, 78.233, 37.719, 9.131)))) * 43758.5453) % 1                       # 0 to 1, always the same for the same place

def names(m):
    """Which models of the game one of our files stands for, for a house that has them by day, night, snow and night in snow, and once more with men at its windows."""
    return {s: [f'{m}_{k}{n}'.rstrip('_') for n in ('', 's', 'n', 'sn')] + ([f'{m}_{k}g', f'{m}_{k}sg', f'{m}_{k}ng', f'{m}_{k}sng'] if s in ('whole', 'damaged') else []) for s, k in (('whole', ''), ('damaged', 'd'), ('ruin', 'e'), ('rubble', 'r'))}


# ---------------------------------------------------------------- painted on a bay: u from its left, v from below, in units
def pane(c, u, v, u0, u1, v0, v1, bars=2, lit=False, frame=rgb(190, 190, 182), curtain=None, glass=GLASS_, across=0, colour=LAMP):
    """A window: its frame, the shade of the wall on its glass, a sill that catches light with the shade below it."""
    on = field(u, v, u0, u1, v0, v1); a, h = (u - u0) / (u1 - u0), (v - v0) / (v1 - v0); rim_ = field(u, v, u0 - .35, u1 + .35, v0 - .35, v1 + .35)
    c.lay(rim_, frame, .8); sky = mix(glass * .72, glass * 1.6, step(.1, 1., h + .25 * a)); c.lay(on, sky, .45)
    if curtain is not None: c.lay(on * step(.62, .7, np.abs(a - .5) * 2 + .1 * np.sin(u * 5)) * .85, curtain, .8)
    c.lay(on * step(.75, .97, h) * .55, DARK); gap = np.minimum(*(np.abs((x * n + .5) % 1 - .5) * size / n for x, n, size in ((a, max(bars, 1), u1 - u0), (h, across + 1, v1 - v0)))); inner = (a > .06) * (a < .94) * (h > .05) * (h < .95)
    c.lay(on * inner * step(.22, .1, gap) * (bars > 1 or across > 0), frame * .92, .8); c.lay(field(u, v, u0 - .5, u1 + .5, v0 - .75, v0 - .3), np.minimum(frame * 1.12, 1), .8); c.lay(.35 * field(u, v, u0 - .4, u1 + .4, v0 - 1.5, v0 - .8, .25), DARK); c.lies = c.lies - on
    if lit: c.glow = c.glow + colour * (on * inner * step(.1, .24, gap + 9 * (bars < 2 and not across)) * (.55 + .35 * h))[:, None]
def shutter(c, u, v, u0, u1, v0, v1, colour=rgb(150, 156, 158), up=0.):
    """A roller shutter, drawn up by the share `up`: behind it the dark shop."""
    on = field(u, v, u0, u1, v0, v1); low = v0 + (v1 - v0) * up; c.lay(on, DARK * .9, .6); c.lay(on * step(low - .08, low + .08, v), colour, .6); c.col = c.col * (1 - .18 * (on * (v > low))[:, None] * ridges(v, 1.1)[:, None]); c.lay(.5 * on * step(v1 - 1.2, v1 - .1, v), DARK)
    c.glow = c.glow + LAMP * (.5 * on * (v < low - .1))[:, None]
def wall(c, base, seed=3, gap=None, top=None): plaster(base, seed, top, .3)(c); gap and joints(c, (gap[0], c.a, 0), (gap[1], c.b, 0), dark=.16, wide=.2)
def rail(c, u, v, u0, u1, v0, v1, colour):
    """Upright bars before a dark ground"""
    on = field(u, v, u0, u1, v0, v1); c.lay(on * .8, DARK * 1.3); c.lay(on * np.maximum(step(.5, .8, ridges(u, 1.1)), step(v1 - .5, v1 - .35, v)), colour)


# ---------------------------------------------------------------- blocks
class Torn(Outline):
    """As of the toolbox, but for tall houses: the edge of a break is uneven by a few units only, however high the wall is, and it holds on to each storey for a while."""
    def __init__(o, plan, levels, bites, seed): super().__init__(plan, (levels[0], levels[-1]), True, 0, bites, seed); o.levels = np.array(levels, float)
    def top(o, i, u): return o.height(o.P[i] + o.d[i] * np.atleast_1d(u)[:, None])
    def height(o, p):
        p = np.asarray(p, float).reshape(-1, 2); flat = np.c_[p, p[:, :1] * 0]; h = np.full(len(p), float(o.z1))
        for x, y, r, least in o.bites: q = np.linalg.norm(p - (x, y), axis=1) / r; h = np.minimum(h, np.where(q < 1, least + (o.z1 - least) * step(.45, 1, q) + 5 * (men.noise(flat, .23, o.seed) - .5) + 3 * (men.noise(flat, .8, o.seed + 4) - .5), h))
        near = o.levels[np.abs(h[:, None] - o.levels).argmin(1)]; return np.clip(np.where(h < o.z1, near + (h - near) * step(0, 4, np.abs(h - near)), h), o.z0 + .4, o.z1)
def torn_plan(plan, cuts, seed=1, jag=1.6):
    """An outline without the circles (x, y, radius), their edge uneven by `jag`. Where a circle goes right through it, the larger piece stays."""
    q = flatly(plan); d = np.roll(q, -1, 0) - q; n = [max(2, int(np.linalg.norm(b) / 1.)) for b in d]; p = np.concatenate([a + b * np.linspace(0, 1, k, endpoint=False)[:, None] for a, b, k in zip(q, d, n)]); corner = np.concatenate([np.arange(k) == 0 for k in n]); g = np.random.default_rng(seed)
    for x, y, r in cuts:
        inside = np.linalg.norm(p - (x, y), axis=1) < r
        if inside.all(): return None
        if not inside.any(): continue
        k = np.nonzero(inside)[0][0]; p, corner, inside = np.roll(p, -k, 0), np.roll(corner, -k), np.roll(inside, -k); ends = np.nonzero(np.diff(np.r_[1, inside, 1]))[0].reshape(-1, 2); pieces = []
        for a, e in ends:
            if e - a < 3: continue
            left, kept = p[a:e], corner[a:e].copy(); kept[[0, -1]] = True; a0, a1 = (math.atan2(*(t - (x, y))[::-1]) for t in (left[-1], left[0])); turn = (a1 - a0) % (2 * np.pi)
            way = max((turn, turn - 2 * np.pi), key=lambda t: sum(within((x + math.cos(a0 + t * f) * r, y + math.sin(a0 + t * f) * r), plan) for f in np.linspace(.05, .95, 19))); m = max(3, int(abs(way) * r / 2.2)); t = a0 + way * np.arange(1, m) / m; rr = r + g.uniform(-jag, jag * .6, m - 1); arc = np.c_[x + np.cos(t) * rr, y + np.sin(t) * rr]; arc = arc[[within(k, plan) for k in arc]]
            piece = np.concatenate([left, arc]); pieces.append((abs(turning(piece)), piece, np.r_[kept, np.ones(len(arc), bool)]))
        if not pieces: return None
        _, p, corner = max(pieces, key=lambda t: t[0])
    return p[corner]
def torn_at(q, z, z1):
    """How wide the bite q is at the height z (kit.Outline.top, the other way round)"""
    x, y, r, least = q[:4]; t = np.linspace(.45, 1, 60); return 0. if z <= least else r * float(np.interp((z - least) / max(z1 - least, .1), step(.45, 1, t), t))
def within(p, plan): q = flatly(plan); d = np.roll(q, -1, 0) - q; return bool(((d[:, 0] * (p[1] - q[:, 1]) - d[:, 1] * (p[0] - q[:, 0])) > 1e-6).all())      # of an outline without inward corners
def upright(P, d): M = np.eye(4); M[:3, :3] = np.stack([V(*d, 0), V(0, 0, 1), V(d[1], -d[0], 0)], 1); M[:3, 3] = P; return M       # X along the wall, Y up, Z out of it
Building.module = None                                                   # (wide, high): bays of about this size are all drawn as one of this size
def block(b, plan, levels, kind, tiles, bay=8., bites=(), holes=(), roof=None, rim_=None, high=1.5, skip=(), inside=ROOM, seed=1, thick=1.1, rooms=True, flat=.55, lid=True, floors=True):
    """levels: heights of the storeys, from the foot to the roof. kind(side, bay, bays, storey) -> the name of a bay, None for none. tiles: {name: (paint(c, u, v, wide, high), f(b, places, wide, high) or None)}.
    bites: (x, y, radius, height), down to that height. skip: (outline, height) of blocks in which bays would stand unseen. roof, rim_: paint of the roof and of its parapet, `high` above it."""
    o, z1 = Torn(plan, levels, bites, seed), levels[-1]; places, torn = {}, []
    for i in range(o.n):
        n = max(1, round(o.long[i] / bay)); w = o.long[i] / n; F = upright((*o.P[i], 0), o.d[i])
        for s, (z, z2) in enumerate(zip(levels, levels[1:])):
            for j in range(n):
                name = kind(i, j, n, s); mid = o.P[i] + o.d[i] * (j + .5) * w - o.inn[i] * .3; h = o.top(i, np.linspace(j * w, (j + 1) * w, 9))
                if name is None or any(within(mid, q) and z2 <= up + .1 for q, up in skip) or h.max() < z + .5: continue
                M, key = F @ put((j * w, z, 0)), (name, round(w, 2), round(z2 - z, 2))
                if (h >= z2 - .05).all():
                    if b.module and abs(w / b.module[0] - 1) < .3 and abs((z2 - z) / b.module[1] - 1) < .3: M, key = M @ np.diag((w / b.module[0], (z2 - z) / b.module[1], 1, 1)), (name, *b.module)          # a large house has each front once, a little stretched where it has to be
                    places.setdefault(key, []).append(M)
                else: torn.append((key, M, [(u, min(z2, t) - z) for u, t in zip(np.linspace(0, w, 9), h)]))
    front = lambda name, w, h: lambda c: tiles[name][0](c, c.a, c.b, w, h); calm = lambda q: np.full(len(q), 9.)
    for (name, w, h), at in places.items():
        at = sorted(at, key=lambda M: M[2, 3]); k = len(at) * 3 // 4; at = at[k:] + at[:k]; sh = panel(np.eye(4), oblong(0, w, 0, h)); sh.edge = calm; b.share([sh], front(name, w, h), at); tiles[name][1] and tiles[name][1](b, at, w, h)
    for (name, w, h), M, line in torn: sh = panel(np.eye(4), [(0, 0), (w, 0)] + [(u, max(t, .06 + .01 * k)) for k, (u, t) in enumerate(line[::-1])]); b.add([sh], front(name, w, h), M)
    if bites:                                                            # what one sees where it is torn: the other side of the walls, their broken edge, the storeys, the walls between the rooms
        for i in range(o.n):
            u, H = o.columns(i, 0, 0)
            if (H > z1 - .1).all(): continue
            F = upright((*o.P[i], 0), o.d[i]); cut = lambda t: np.clip(u, *((t, o.long[i] - t))); H = np.where(H < levels[0] + .5, levels[0] + .01, H)
            if H.max() > levels[0] + 1: b.add([panel(F @ put((0, 0, -thick)), [(thick, levels[0]), (o.long[i] - thick, levels[0])] + list(zip(cut(thick)[::-1], H[::-1])), (), True)], rooms_(levels, inside), fine=.5)
            edge = lambda t: F[:3, 3] + np.outer(cut(max(t, 0)), F[:3, 0]) + np.outer(H, F[:3, 1]) - t * F[:3, 2]; lip = grid(np.stack([edge(0), edge(thick)]), np.broadcast_to(V(0, 0, 1.), (2, len(u), 3))); lip.tri = lip.tri[lip.at[lip.tri][..., 2].max(1) > levels[0] + .7]; len(lip.tri) and b.add([lip], lambda c: (c.lay(c.all, BROKEN), blotch(c, 1.15, .7, .6)), fine=.8)
        inner = inset(np.c_[flatly(plan), np.zeros(len(plan))], V(0, 0, 1), thick * .5, False)[:, :2]
        for k, z in enumerate(levels[:-1] if floors else levels[:1]):
            cuts = [(q[0], q[1], torn_at(q, z + 1., z1)) for q in bites]; cuts = [q for q in cuts if q[2] > 1]
            left = torn_plan(inner, cuts, seed + k) if cuts else inner
            if left is None or len(left) < 3: continue
            M = put((0, 0, z + .1)); b.add([panel(M, left)] + ([rim(M, left, .9)] if cuts and k else []), lambda c: (c.lay(c.all, inside * .62), blotch(c, 1.2, .7, .2), c.lay(.8 * step(.7, .1, c.edge), BROKEN)), fine=.4)
        if rooms: partitions(b, o, levels, bites, inside, seed)
    if lid: cover(b, plan, z1, high, [(*q[:2], torn_at(q, z1 - .5, z1)) for q in bites], holes, roof, rim_, seed, flat)
def cover(b, plan, z, high, cuts=(), holes=(), paint=None, edge=None, seed=1, flat=.55):
    """A flat roof with its parapet, as `roof`; where it is torn the slab shows its thickness, and no piece hangs in the air."""
    if not cuts: return b.roof(plan, z, .9, high, 1., (), holes, paint, edge, seed=seed, fine=flat)
    left = torn_plan(plan, cuts, seed)
    if left is None or len(left) < 3: return
    M = put((0, 0, z)); b.add([panel(M, left, holes), rim(M, left, 1.1)] + [rim(M, h, 1., False) for h in holes], lambda c: (b.painter(paint)(c), c.lay(.8 * step(.8, .1, c.edge), BROKEN)), fine=flat)
    for path in runs(plan, cuts) or []:
        mid = path[len(path) // 2]
        if np.linalg.norm(np.diff(path, axis=0), axis=1).sum() > 4 and min(np.linalg.norm(left - p, axis=1).min() for p in (path[0], path[-1])) < 6: b.walls(path, (z - 1, z + high), 1., closed=False, bites=[(*path[k], 2.5, z) for k in (0, -1)], low=z, paint=edge, seed=seed, fine=flat)
def holds(x, y, bites, r=3.): return all(math.hypot(x - q[0], y - q[1]) > q[2] + r for q in bites)          # whether what stands on a roof there still stands
def rooms_(levels, inside):
    """Paint of the inner side of walls: each room has another faded colour, with the line of each floor."""
    hues = np.array([(1, 1, 1), (.86, .98, .96), (1.06, .94, .84), (.9, .92, .8)])
    def paint(c):
        s = np.searchsorted(levels, c.z, 'right'); r = (np.floor((c.x + c.y) / 11.3) * 3 + s * 5).astype(int) % 4; c.lay(c.all, inside, .9); c.col = c.col * hues[r]; blotch(c, 1.05, .8, .2)
        for z in levels[1:-1]: c.lay(band(z - .9, z + .1, c.z, .08), BROKEN * .8)
    return paint
def partitions(b, o, levels, bites, inside, seed):
    """Walls across the longer way of the house, near where it is torn, lower the nearer they stand to the break."""
    lo, hi = o.P.min(0), o.P.max(0); k = int((hi - lo)[1] > (hi - lo)[0]); z0, z1 = levels[0], levels[-1]
    for t in np.arange(lo[k] + 11, hi[k] - 6, 11.3):
        if all(abs(q[k] - t) > q[2] * .97 for q in bites): continue
        v = np.linspace(lo[1 - k] + 1.2, hi[1 - k] - 1.2, 9); p = np.stack([np.full(9, t), v] if k == 0 else [v, np.full(9, t)], -1)
        if not within(p[4], o.P): continue
        h = np.maximum(np.minimum(o.height(p), z1 - .6), z0 + .4)
        if h.max() < z0 + 2: continue
        d = (0., 1.) if k == 0 else (1., 0.); F = upright((*p[0], 0), d); line = [(v[0] - v[0], z0), (v[-1] - v[0], z0)] + list(zip((v - v[0])[::-1], h[::-1])); b.add([panel(F, line), panel(F @ put((0, 0, -.6)), line, (), True)], rooms_(levels, inside * .95), fine=.4)


# ---------------------------------------------------------------- what hangs on a bay: its places are those of the bay, X along the wall, Y up, Z out
slabby = lambda x, y, z: solid([[(a, e, w) for a, e in ((x[0], y[0]), (x[1], y[0]), (x[1], y[1]), (x[0], y[1]))] for w in z], 0)         # a box without cut edges: 12 triangles
def balcony(colour, deep=2.6, high=3., side=.8, rail_=None, low=.2, green=True):
    """A box that one looks into from above: a painted floor, washing and pots, its parapet light above."""
    def f(b, at, w, h):
        def paint(c):
            top = c.LN[:, 1] > .5; u, d = c.a - w / 2, c.c; plaster(colour, 5)(c); c.lay(top * step(.3, .45, np.minimum(np.minimum(w / 2 - side - np.abs(u), deep - d), 9)), DARK * 1.6); c.col = c.col * (1 + .12 * top * step(.45, .3, np.minimum(w / 2 - side - np.abs(u), deep - d)))[:, None]
            if green: c.lay(top * (step(.55, .7, cloud(np.c_[c.a, c.c, c.a * 0] + len(at), .9, 7, 2)) * step(.5, .7, deep - d) * (d > deep * .4)), rgb(84, 104, 62))
            if rail_ is not None: f_ = c.LN[:, 1] < .5; c.lay(f_ * step(.8, 1., c.b - low) * (c.b < low + high - .35), DARK * 1.2); c.lay(f_ * step(.8, 1., c.b - low) * step(.5, .8, ridges(np.where(np.abs(c.LN[:, 0]) > .5, c.c, c.a), 1.2)), rail_)
            c.lies = c.lies - top * .8
        b.share(slabby((side, w - side), (low, low + high), (-.1, deep)), paint, at, fine=.9)
    return f
def cooler(x, y, size=(2., 1.5, 1.)):
    """An air conditioner on the wall: a pale box with its round fan."""
    def f(b, at, w, h):
        def paint(c): c.lay(c.all, rgb(204, 202, 192), .7); front = c.LN[:, 2] > .5; c.lay(front * step(.62, .5, np.hypot(c.a - x - size[0] * .6, c.b - y - size[1] / 2)) * .8, DARK); streaks(c, 99, .2)
        b.share(slabby((x, x + size[0]), (y, y + size[1]), (-.1, size[2])), paint, at, fine=.9)
    return f
def awning(colour, y=8., deep=4., drop=2.2, side=.3, stripe=None):
    """Cloth over a shop, plain or in two colours."""
    def f(b, at, w, h):
        P = lambda y, z: [(side, y, z), (w - side, y, z)]; n = unit(V(0, deep, drop)); top = grid(np.array([P(y, 0), P(y - drop, deep)], float), np.broadcast_to(n, (2, 2, 3))); hem = grid(np.array([P(y - drop, deep), P(y - drop - .9, deep)], float), np.broadcast_to(V(0, 0, 1.), (2, 2, 3)))
        cheek = [Sheet(np.array([(x, y, 0), (x, y - drop, deep), (x, y - drop - .9, deep), (x, y - .9, 0)], float), np.broadcast_to(V(s, 0, 0.), (4, 3)), np.array([(0, y), (deep, y - drop), (deep, y - drop - .9), (0, y - .9)], float), np.array([(0, 1, 2), (0, 2, 3)])) for x, s in ((side, -1), (w - side, 1))]
        b.share([top, hem] + cheek, lambda c: (c.lay(c.all, colour, .9), c.lay(step(.45, .55, np.abs((c.a / 3.) % 1 - .5) * 2) * (stripe is not None), stripe if stripe is not None else colour), blotch(c, 1.08, .86, .25, 4)), at, fine=.8)
    return f
def blade(colour, x=.6, low=.6, top=.6, deep=2.8, edge=None):
    """A plain panel of colour that stands out from the wall, where others have a sign: no writing on it, only a pale rim. One above the other they make one long panel. By night it shines a little."""
    def f(b, at, w, h):
        def paint(c): c.lay(c.all, colour, .7); side_ = np.abs(c.LN[:, 0]) > .5; d = np.minimum(c.c - .1, deep - c.c); c.lay(side_ * step(.5, .35, d), edge if edge is not None else np.minimum(colour * 1.5, .86)); blotch(c, 1.06, .9, .2, 6); c.glow = c.glow + colour * (.5 * side_ * step(.4, .6, d))[:, None]; c.lies -= side_
        b.share(slabby((x, x + .6), (low, h - top), (-.1, deep)), paint, at, fine=.9)
    return f
def both(*fs):
    def f(b, at, w, h): [g(b, at, w, h) for g in fs if g]
    return f


# ---------------------------------------------------------------- on the roofs
def drum(b, at, r, high, paint=None, legs=1.2, cols=12):
    """A round water tank on a low frame."""
    x, y, z = at; coat = b.painter(paint if paint is not None else rgb(150, 164, 168)); b.round([(0, r), (high, r), (high + r * .3, r * .3), (high + r * .32, 0)], put((x, y, z + legs), UP), lambda c: (coat(c), blotch(c, 1.06, .88, .3), c.lay(.45 * np.maximum(band(high * .3, high * .3 + .5, c.a, .1), band(high * .7, high * .7 + .5, c.a, .1)), DARK)), cols, w=0, fine=.7)
    legs > .3 and b.box((x - r * .75, x + r * .75), (y - r * .75, y + r * .75), (z - .2, z + legs), SLATE * .8, w=0, fine=.5)
def heater(b, places, tilt=35):
    """Glass tubes that warm water, with their tank above: (x, y, z, degrees)."""
    at = [put(q[:3], turned(('z', q[3]))) for q in places]; lean = put((0, 0, .6), turned(('y', -tilt))); b.share(slabby((-1.9, 1.9), (-2.2, 2.2), (0, .3)), lambda c: (c.lay(c.all, rgb(60, 74, 96), .4), c.lay(.5 * step(.5, .8, ridges(c.b, .9)), rgb(120, 140, 164)), c.lay(step(1.6, 1.75, np.abs(c.a)), rgb(190, 192, 190))), [M @ lean for M in at], fine=.9)
    b.share(lathe([(-2.5, 0), (-2.5, .7), (2.5, .7), (2.5, 0)], 8, 0), rgb(200, 202, 200), [M @ put((1.6, 0, 2.3), turned(('z', 90))) for M in at], fine=.7)
def hut(b, x, y, z, high, wall_, roof=SLATE, door_=None, over=.5):
    """The head of the stairs. door_: the side (0: y below, 1: x above, 2: y above, 3: x below)."""
    plan = oblong(*x, *y); doors = [] if door_ is None else [door(door_, (x[1] - x[0] if door_ % 2 == 0 else y[1] - y[0]) / 2, 2.8, z + .3, z + min(high - 1, 6.5), rgb(92, 100, 98), frame=.35, deep=.4)]
    b.walls(plan, (z - .5, z + high), .8, doors, paint=plaster(wall_, 7, z + high), fine=.7); b.box((x[0] - over, x[1] + over), (y[0] - over, y[1] + over), (z + high - .2, z + high + .7), plaster(roof, 4), w=.25, fine=.6)
def washing(b, a, e, high=4.5, seed=1, n=5):
    """A line between two poles with cloth on it."""
    a, e = V(*a), V(*e); b.rods([(a - (0, 0, .3), a + (0, 0, high)), (e - (0, 0, .3), e + (0, 0, high))], .2, SLATE, 3); g = np.random.default_rng(seed); M = along(a, e); long = np.linalg.norm(e - a); w = long / n; hues = [rgb(214, 210, 200), rgb(150, 166, 180), rgb(190, 142, 128), rgb(206, 190, 150)]
    for i in range(n): x, h = w * (i + .1), g.uniform(1.8, 3.); at = np.array([[(x, .0, high), (x + w * .8, 0, high)], [(x, .25, high - h), (x + w * .8, .25, high - h)]]); b.add([grid(at, np.broadcast_to(V(0, s, .2), (2, 2, 3))) for s in (1., -1.)], hues[int(g.integers(4))], M, fine=.5)
def aerial(b, at, high=7., turn=0):
    x, y, z = at; d = V(math.cos(math.radians(turn)), math.sin(math.radians(turn)), 0); p = V(x, y, z); b.rod(p - (0, 0, .3), p + (0, 0, high), .2, SLATE, 3); b.rods([(p + (0, 0, h) - d * l, p + (0, 0, h) + d * l) for h, l in ((high, 1.6), (high - 1.3, 2.2))], .15, SLATE * 1.2, 3)
def bush(b, at, r, high=None, colour=rgb(96, 116, 70), seed=1, n=8):
    """A plant in a pot or a bed: a low uneven dome."""
    g = np.random.default_rng(seed); high = high or r * 1.2; a = np.arange(n) * 2 * np.pi / n; net = np.array([[(at[0] + math.cos(t) * r * k * w, at[1] + math.sin(t) * r * k * w, at[2] + high * h) for t, w in zip(a, g.uniform(.75, 1.15, n))] for k, h in ((.7, 0), (1., .45), (.65, .85), (0., 1.))]); b.add(soft(net, True), lambda c: (c.lay(c.all, colour, .95), blotch(c, 1.3, .62, .6, seed)), fine=.7)
def planter(b, x, y, z, high=1.2, seed=1, green=True):
    b.box(x, y, (z - .2, z + high), lambda c: (c.lay(c.all, STONE_), c.lay((c.N[:, 2] > .8) * step(.4, .55, c.edge), rgb(104, 88, 66))), w=.15, fine=.7); n = max(1, int(max(x[1] - x[0], y[1] - y[0]) / 3.2)); long = x[1] - x[0] > y[1] - y[0]
    if green: [bush(b, (x[0] + (x[1] - x[0]) * (t if long else .5), y[0] + (y[1] - y[0]) * (.5 if long else t), z + high - .2), min(x[1] - x[0], y[1] - y[0]) * .55, 2.2, seed=seed + i, n=7) for i, t in enumerate((np.arange(n) + .5) / n)]

def coarsen(b, k):
    """For a house so large that its broken walls find no room in the picture: all of it is painted with fewer points."""
    for p in b.pieces: p.fine *= k


# ---------------------------------------------------------------- what is broken
def fallen(b, lots, colour=BROKEN, size=(1.4, 3.6)):
    """Heaps of broken wall: (x, y, z, radius along x, along y, height, pieces)."""
    for i, (x, y, z, rx, ry, high, n) in enumerate(lots): b.heap((x, y, z), (rx, ry), high, lambda c: (c.lay(c.all, colour * .72), blotch(c, 1.25, .6, .35, 5), c.__dict__.update(bare=c.all * .45)), seed=i + 3, n=12, fine=.7); debris(b, (x, y, z), (rx * 1.1, ry * 1.1), n, size, plaster(colour), high=high, seed=i + 11)


# ---------------------------------------------------------------- fronts: f(c, u, v, wide, high)
def front(base, hole, bars=2, lit=False, curtain=None, band_=None, brick=False, frame=rgb(184, 184, 176), across=0, seed=3, glass=GLASS_):
    """A wall with one window. hole: what of the bay is left and right of it, below and above it. band_: the colour of the edge of the floor above."""
    def f(c, u, v, w, h):
        bricks(base, (2.6, 1.3), seed)(c) if brick else wall(c, base, seed)
        if brick: c.col = mix(c.col, np.broadcast_to(base, c.col.shape), .55)
        if band_ is not None: c.lay(band(h - .8, h + 1, v, .1), band_)
        if hole: pane(c, u, v, hole[0], w - hole[1], hole[2], h - hole[3], bars, lit, frame, curtain, glass, across)
    return f
def ribbon(base, low=2.6, high=1., lit=False, glass=GLASS_, n=3, frame=rgb(150, 152, 148), seed=3):
    """A band of glass from one end of the house to the other, the wall below it calm."""
    def f(c, u, v, w, h):
        wall(c, base, seed); on = band(low, h - high, v, .1); a = (v - low) / (h - high - low); c.lay(on, mix(glass * .7, glass * 1.55, step(.1, 1, a)), .4); c.lay(on * step(.7, .95, a) * .5, DARK); post = np.abs((u / w * n + .5) % 1 - .5) * w / n; c.lay(on * step(.28, .14, post), frame); c.lay(band(low - .5, low - .1, v, .08), np.minimum(base * 1.15, 1)); c.lies = c.lies - on
        if lit: room = dice_row(u / w * n, lit); c.glow = c.glow + LAMP * (on * room * step(.14, .3, post) * (.5 + .3 * a))[:, None]
    return f
def dice_row(q, share): k = np.floor(q); return (np.modf(np.abs(np.sin(k * 12.9898 + 4.1) * 43758.5453))[0] < share) * 1.
def curtain_wall(glass=rgb(74, 96, 108), bar=rgb(140, 148, 150), n=(3, 2), lit=.0, tone=1.5, panel_=None, seed=3):
    """All of glass, with a soft sky in it. n: panes along and up. panel_: the colour of the blind field at each floor."""
    def f(c, u, v, w, h):
        k = step(-.1, 1., v / h + .12 * np.sin(u / w * 3.1 + seed)); c.lay(c.all, mix(glass * .78, glass * tone, k), .35); x, y = (np.abs((q * m + .5) % 1 - .5) * s / m for q, m, s in ((u / w, n[0], w), (v / h, n[1], h)))
        if panel_ is not None: c.lay(band(-1, h * .2, v, .1), panel_, .6)
        c.lay(step(.26, .12, np.minimum(x, y)) * .75, bar, .6); c.lay(band(-1, .45, v, .1), bar * .8)
        if lit: room = dice_row(u / w * n[0] + 7 * np.floor(v / h * n[1]) + seed, lit); c.glow = c.glow + LAMP * (room * step(.12, .3, np.minimum(x, y)) * (v > h * .2) * .6)[:, None]
    return f
def shopfront(colour, up=0., base=STONE_, glass=False):
    """Ground floor of 8 to 14 units: a shutter drawn up by `up`, or a window, and above it a plain field of colour where others have a sign."""
    def f(c, u, v, w, h):
        wall(c, base, 5); top = h * .64
        if glass: pane(c, u, v, .9, w - .9, 1.3, top, 3, True, rgb(120, 124, 120))
        else: shutter(c, u, v, .9, w - .9, .6, top, rgb(150, 152, 146), up)
        c.lay(field(u, v, .5, w - .5, h * .7, h * .93), colour); c.lay(.45 * field(u, v, .5, w - .5, h * .7, h * .73), DARK); c.lay(band(h - .5, h + 1, v, .1), np.minimum(base * 1.1, 1))
    return f


# ---------------------------------------------------------------- roofs with a slope
def gable(b, x, y, z, high, over=1.2, paint=None, cuts=(), ends=None, seed=1, past=None, flat=.6):
    """A roof with its ridge along the longer side of the rectangle x, y; where a circle of `cuts` reaches the ridge it has fallen in, and its rafters stick out. ends: paint of the walls below it. past: how far it reaches over its two ends, as `over` if nothing is said."""
    past = over if past is None else past
    turn = (y[1] - y[0]) > (x[1] - x[0]); lo, hi, a, e = (*y, *x) if turn else (*x, *y); mid, half = (a + e) / 2, (e - a) / 2; M = put((mid, 0, 0), turned(('z', 90))) if turn else put((0, mid, 0)); g = np.random.default_rng(seed); at = (lambda t, s: (mid - s, t)) if turn else (lambda t, s: (t, mid + s))
    t = np.linspace(lo - past, hi + past, max(3, int((hi - lo) / 3))); ok = np.array([all(np.linalg.norm(V(*at(q, 0)) - c[:2]) > c[2] for c in cuts) for q in t]); edges = np.nonzero(np.diff(np.r_[0, ok, 0]))[0].reshape(-1, 2); coat = b.painter(paint)
    for i, j in edges:
        if j - i < 2: continue
        p0, p1 = t[i], t[j - 1]; rough0, rough1 = i > 0, j < len(t); rows = np.linspace(0, 1, 5); jag = lambda on: g.uniform(-1.6, 1.2, 5) if on else np.zeros(5); l, r = p0 + jag(rough0), p1 + jag(rough1)
        for s in (-1, 1):
            net = np.array([[(l[k] if c == 0 else r[k], s * (half + over) * (1 - q), z - over * high / half + (high + over * high / half) * q) for c in (0, 1)] for k, q in enumerate(rows)]); n = unit(V(0, s * high, half)); sh = grid(net, np.broadcast_to(n, net.shape))
            def skin(c, s=s): c.t, c.s = c.a, np.hypot(c.b, 0 * c.b) * math.hypot(half, high) / half; coat(c); c.lay(.5 * step(.9, .2, np.abs(np.abs(c.b) - half - over)), DARK * 1.5)
            b.add([sh], skin, M, fine=flat); low = net[0]; b.add([grid(np.stack([low, low - (0, 0, .7)]), np.broadcast_to(V(0, s, 0.), (2, 2, 3)))], SLATE * .8, M, fine=.5)
        b.bar((l[-1], 0, z + high - .25), (r[-1], 0, z + high - .25), [(-.7, 0), (.7, 0), (.4, .8), (-.4, .8)], lambda c: (coat(c), np.multiply(c.col, 1.12, out=c.col)), w=.1, at=M, fine=.6)
        for q, rough, s in ((p0, rough0, -1), (p1, rough1, 1)):
            if rough: b.rods([(move(M, V(q - s, k * half * .9, z + .2)[None])[0], move(M, V(q + s * g.uniform(.5, 4), k * half * .25, z + high * .7)[None])[0]) for k in (-1, 1)], .3, WOOD * .5, 3)
            else: tri = [(-half, z - .3), (half, z - .3), (0, z + high - .2)]; E = np.eye(4); E[:3, :3] = np.stack([V(0, s, 0.), V(0, 0, 1.), V(s, 0, 0.)], 1); E[:3, 3] = (q - s * past, 0, 0); b.add([panel(M @ E, tri)], ends if ends is not None else RENDER, fine=.5)


# ---------------------------------------------------------------- a house out of its blocks, in all its states
LOOKS = {'whole': dict(bright=1.), 'damaged': dict(bright=.92, dusty=.45), 'ruin': dict(bright=.86, dusty=.6), 'rubble': dict(bright=.86, dusty=.7)}
Block = namedtuple('Block', 'plan levels kind tiles bay roof rim high rooms seed inside', defaults=(8., None, None, 1.5, True, 1, ROOM))
def house(plot, state, blocks, wounds, ground, burnt=(), look=(), colour=BROKEN, pages=1):
    """plot: the game's model in whose place it stands (asia_fits.py). blocks: {name: Block}, the lower ones first. wounds: {state: {name: bites}}. ground: (plan, paint) of the plate it stands on; without paint only how far the plot reaches. Soot, the heaps of what has fallen, the shadow, and the rubble that is left at the end, all follow from these. Gives the building and up(name, x, y, r): whether that piece of its roof still stands."""
    hurt = wounds.get(state, {}); keep, hidden = parts_of(plot, state); b = Building(plaster(RENDER), state, hidden, pages, keep); g = np.random.default_rng(7); b.look |= LOOKS[state] | dict(look); gone = state == 'rubble'; slabs = [(k.plan, k.levels[0], k.levels[-1]) for k in blocks.values()]
    b.soot = [*burnt] + [(x, y, (least + blocks[n].levels[-1]) / 2, max(r * .8, 9)) for n, q in hurt.items() for x, y, r, least in q] + ([(*(flatly(k.plan).mean(0) + np.ptp(flatly(k.plan), axis=0) * (.16, -.14)), 4., min(.22 * np.linalg.norm(np.ptp(flatly(k.plan), axis=0)), 20)) for k in blocks.values() if abs(turning(flatly(k.plan))) > 700] if gone else [])
    ground and ground[1] is not None and b.slab(ground[0], .35, 3, ground[1], fine=.35); big = max(blocks.values(), key=lambda k: abs(turning(flatly(k.plan)))); rest = []
    tall = 3 if len(blocks) > 6 else 2
    for name, k in blocks.items():
        q = plan = flatly(k.plan); z0, z1 = k.levels[0], k.levels[-1]; size = np.ptp(q, axis=0); mid = q.mean(0); over = [(p, top) for p, low, top in slabs if p is not k.plan and low <= z0 + .1]
        if gone:                                                        # the foot of the walls stands, two corners higher; in and round it lies what was above
            if z0 > 40: continue
            stand = [z - z0 for z in k.levels if z <= z0 + 24]; stand = stand if len(stand) > 1 else [z - z0 for z in k.levels[:2]]; s = 1 if g.uniform() > .5 else -1; r = .5 * np.linalg.norm(size); bites = [(mid[0] + s * size[0] * .12, mid[1] - size[1] * .1, r * .96, .5), (mid[0] - s * size[0] * .3, mid[1] + size[1] * .3, r * .5, 3.)]; rest.append((mid, size, 0., z1 - z0))
            block(b, k.plan, stand, k.kind, k.tiles, k.bay, bites, inside=k.inside, rooms=False, seed=k.seed, lid=False, floors=False); continue
        block(b, k.plan, k.levels, k.kind, k.tiles, k.bay, hurt.get(name, ()), (), k.roof, k.rim, k.high, over, k.inside, k.seed, rooms=k.rooms, flat=.55 if (room := abs(turning(q))) < 5000 else .42 if room < 20000 else .26)
        for i, (x, y, r, least) in enumerate(hurt.get(name, ())):       # what has fallen out of a wound lies in it, and before it where the plot has room
            level = max([z for z in k.levels if z <= least + 1] + [z0]); need = torn_at((x, y, r, least), level + 1., z1) + 4; far = np.linalg.norm(mid - (x, y)); x_, y_ = V(x, y) + (mid - (x, y)) * max(.28, need / max(far, 1)); rx, ry = (max(3, min(r * .5, s * .4, c - lo + 1, hi - c + 1)) for s, c, lo, hi in zip(size, (x_, y_), plan.min(0), plan.max(0))); z = level; share = .5 if state == 'damaged' else 1; (z < 1 or within((x_, y_), q)) and fallen(b, [(x_, y_, z, *((rx, ry) if z < 1 else (min(rx, 6), min(ry, 6))), min(r * .3, 9 if z < 20 else 3.5) * share, int(8 + 12 * share))], colour)
            e = flatly(ground[0] if ground else big.plan); w = 3 + min(r, 30) * .16; out = np.clip(V(x, y) + unit(V(x, y) - mid) * 3, e.min(0) + w * .9, e.max(0) - w * .9); under = max([t.levels[-1] for m, t in blocks.items() if m != name and t.levels[-1] <= z0 + .1 and within(out, t.plan) and holds(*out, [(*c[:2], torn_at(c, t.levels[-1] - .5, t.levels[-1])) for c in hurt.get(m, ())], w * .7)] + [.3]); fallen(b, [(*out, under, w, w, (1.5 + r * .07) * share, int(6 + 8 * share))], colour)
        for a, e in zip(k.levels[::tall], list(k.levels[tall::tall]) + [z1]):      # the shadow: what still stands, two storeys at a time, three where there are many blocks
            if e <= a: continue
            cuts = [(x, y, torn_at((x, y, r, least), e, z1)) for x, y, r, least in hurt.get(name, ()) if least < e]; left = torn_plan(k.plan, [c for c in cuts if c[2] > 2], k.seed, .5) if cuts else q
            if left is not None and len(left) > 2 and (cuts or a == z0): c = left.mean(0); b.casts(c + (left - c) * (1 - 1.2 / max(size.min() / 2, 3)), (a - (1 if a < 1 else 0), e if cuts else z1 + .5))
            if not cuts and not hurt.get(name): break
    for mid, size, z0, z1 in rest:
        m = min((z1 - z0) * .22, 11); fallen(b, [(mid[0] + size[0] * .14, mid[1] - size[1] * .12, max(z0 * .3, .3), size[0] * .34, size[1] * .34, m + z0 * .5, 20), (mid[0] - size[0] * .24, mid[1] + size[1] * .16, max(z0 * .3, .3), size[0] * .26, size[1] * .3, m * .7 + z0 * .5, 12)], colour)
        for i in range(3): t, w = g.uniform(0, 360), g.uniform(5, 9); plates = put((mid[0] + size[0] * g.uniform(-.3, .3), mid[1] + size[1] * g.uniform(-.3, .3), z0 * .6 + m * .6), turned(('x', g.uniform(-32, 32)), ('y', g.uniform(-22, 22)), ('z', t))); b.add(slabby((-w, w), (-w * .6, w * .6), (-.5, .5)), lambda c: (c.lay(c.all, colour), blotch(c, 1.15, .72, .3, 4), joints(c, (4, c.a, 0), dark=.2)), plates, fine=.7)
        b.casts(oblong(mid[0] - size[0] * .42, mid[0] + size[0] * .42, mid[1] - size[1] * .42, mid[1] + size[1] * .42), (-1, z0 * .6 + 4))
    if plot in MASTS and state in ('whole', 'damaged'): x, y, z, top = MASTS[plot]; b.tube([(x, y, z - .5), (x, y, top)], .45 if top - z < 20 else .7, SLATE * 1.1, 6, fine=.5); b.box((x - 1.2, x + 1.2), (y - 1.2, y + 1.2), (z - .3, z + .9), plaster(STONE_), w=.15, fine=.5)
    def up(name, x, y, r=3.): k = blocks[name]; return not gone and holds(x, y, [(q[0], q[1], torn_at(q, k.levels[-1] - .5, k.levels[-1])) for q in hurt.get(name, ())], r)
    return b, up
