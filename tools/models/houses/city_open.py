# How a house of storeys is torn open, on top of city_wreck.py: bay by bay and storey by storey, so that one looks into it as into a doll's house: broken floors with a thick pale edge, between them dark rooms with their walls and doors, a pillar that still carries, plates that hang by their iron. Each house has its own break: a list of cuts.
from houses.city_wreck import *

def corner_cut(j, a, e, deep=.85): return lambda more: ('corner', j, max(a + more, .6), max(e + more, .6), deep)          # the corner j is gone, a units along the side before it and e along the one after it; deep: .5 cuts straight across, 1 takes the whole corner room
def side_cut(i, a, e, deep): return lambda more: ('side', i, min(a - more, (a + e) / 2 - .4), max(e + more, (a + e) / 2 + .4), max(deep + more, .6))            # a piece out of the side i, from a to e along it, so far into the house
class Hollow(Blast):
    """A corner that is gone between some heights, for what runs round a house in bands: {from which height: (so far before the corner, so far after it)}, each up to the next; None: nothing"""
    def __init__(w, at, table, balls=(), falls=()): super().__init__(balls, falls); w.corner, w.table = at, sorted(table.items())
    def at(w, z, more=0.):
        cut = ([c for h, c in w.table if z >= h] or [None])[-1]; out = super().at(z, more)
        if cut: a, e = cut; t = (a * a - e * e) / (2 * max(a, e)); x, y = w.corner; out = out + [(x - max(t, 0), y + max(-t, 0), (max(a, e) - abs(t)) / .9 + more)]
        return out
class Opened(Wound):
    """In the place of a Wound: the outline of the walls, the heights between which they stand, how high a storey is, and cuts {number of the storey: what is gone there}"""
    def __init__(w, plan, z, floor, cuts, holes=None, seed=1, bay=None, stump=.28):
        super().__init__(plan, z, (), holes); w.floor, w.cuts, w.seed, w.bay, w.stump = floor, cuts, seed, bay, stump; w.start = np.r_[0, np.cumsum(w.o.long)]; w.holes = {i: [q for q in hs if not any(w.gap(i, k) and w.gap(i, k)[0] - 2 < w.o.long[i] / 2 + q[0] < w.gap(i, k)[1] + 2 for k in cuts if abs(w.level(k) + floor / 2 - q[1]) < q[2][1] + floor / 2)] for i, hs in w.holes.items()}
    def level(w, k): return w.z[0] + w.floor * k
    def storey(w, h): return int((h - w.z[0]) // w.floor)
    def at(w, s): s = s % w.start[-1]; i = min(int(np.searchsorted(w.start, s, 'right')) - 1, w.o.n - 1); return w.o.P[i] + w.o.d[i] * (s - w.start[i])
    def ways(w, cut, more=0.):
        """Where the break begins and ends along the outline, and its corners inside the house"""
        kind, i, a, e, deep = cut(more)
        if kind == 'corner': p, back, on = w.o.P[i], -w.o.d[i - 1], w.o.d[i]; return w.start[i] - a, w.start[i] + e, [p + (back * a + on * e) * deep] if deep < .7 else [p + back * a + on * e * .74, p + (back * a + on * e) * deep, p + on * e + back * a * .8]
        p, n = lambda u: w.o.P[i] + w.o.d[i] * u, w.o.inn[i]; return w.start[i] + a, w.start[i] + e, [p(a + .05 * (e - a)) + n * deep * .9, p(a + .55 * (e - a)) + n * deep, p(e) + n * deep * .75]
    def broad(w, cut): s0, s1, _ = w.ways(cut); return (s1 - s0) / 2
    def line(w, cut, more=0., rough=0., seed=1, each=4.6):
        """The way of the break through the house, from where it begins to where it ends"""
        s0, s1, mid = w.ways(cut, more); g = dice(seed); p = [w.at(s0), *mid, w.at(s1)]; out = [p[0]]
        for a, e in zip(p, p[1:]):
            n = max(1, round(np.linalg.norm(e - a) / each)) if rough else 1; u = unit(e - a + 1e-9); out += [a + (e - a) * (i + g.uniform(-.3, .3)) / n + V(-u[1], u[0]) * g.uniform(-rough, rough) for i in range(1, n)] + [e]
        return np.array(out)
    def outer(w, cut, more=0.):
        """What is left of the outline, from the end of the break round the house to its beginning"""
        s0, s1, _ = w.ways(cut, more); s0 += w.start[-1]; return np.array([w.at(s1)] + [w.o.P[i % w.o.n] for i, s in enumerate(np.r_[w.start[:-1], w.start[:-1] + w.start[-1]]) if s1 + .1 < s < s0 - .1] + [w.at(s0)])
    def rest(w, k, more=0., rough=1.1, seed=0):
        """The outline of the floor k: the whole plan where nothing is gone"""
        return np.r_[w.outer(w.cuts[k], more), w.line(w.cuts[k], more, rough, w.seed * 31 + k + seed)[1:-1]] if k in w.cuts else w.o.P.copy()
    def gap(w, i, k):
        """From where to where along the side i the storey k is gone, or None"""
        if k not in w.cuts: return None
        s0, s1, _ = w.ways(w.cuts[k]); a, e = w.start[i], w.start[i + 1]
        for t in (-w.start[-1], 0, w.start[-1]):
            lo, hi = max(s0 + t, a), min(s1 + t, e)
            if hi - lo > .3: return lo - a, hi - a
    def gaps(w, i): return {k: w.gap(i, k) for k in sorted(w.cuts) if w.gap(i, k)}
    def whole(w, i): return not w.holes.get(i) and not w.gaps(i)
    def top(w, i, u):
        u = np.atleast_1d(np.asarray(u, float)); h = np.full(len(u), float(w.z[1]))
        for k, (a, e) in w.gaps(i).items(): h = np.where((u > a) & (u < e), np.minimum(h, w.level(k)), h)
        return h
    def spans(w, i, h, a, e, least=1.6):
        u = np.arange(a, e + .2, .4); on = np.ones(len(u), bool); gap = w.gap(i, w.storey(h)) or w.gap(i, w.storey(h - .3 * w.floor))
        if gap: on &= (u < gap[0] - .4) | (u > gap[1] + .4)
        for p, v, (rx, ry) in w.holes.get(i, ()): on &= ((u - w.o.long[i] / 2 - p) / rx) ** 2 + ((h - v) / ry) ** 2 > .8
        k = np.nonzero(np.diff(np.r_[0, on, 0]))[0].reshape(-1, 2); return [(u[s] if s else a, u[t - 1] if t < len(u) else e) for s, t in k if u[t - 1] - u[s] > least]
    def edge(w, i):
        """What is left of the wall i, its foot at 0: torn off at each storey where that is gone, with a stump of the wall below the window"""
        L, H, gaps = w.o.long[i], w.z[1] - w.z[0], w.gaps(i); g = dice(w.seed * 7 + i)
        if not gaps: return np.array(box(0, L, 0, H)), []
        def tear(side, ks):                                              # upwards along one side of the gap
            out = []
            for k in ks:
                x = gaps[k][side]; to = 1 if side == 0 else -1; z = k * w.floor; stub = g.uniform(.4, 2.6) * to; low = w.stump * g.uniform(.7, 1.1)
                out += [(x + stub, z + .12), (x + stub * .8, z + w.floor * low), (x + g.uniform(-.2, .3) * to, z + w.floor * (low + .05)), (x - g.uniform(-.2, .5) * to, z + w.floor * g.uniform(.5, .66)), (x + g.uniform(-.1, .8) * to, z + w.floor * .97)]
            return [(min(max(u, 0), L), min(v, H)) for u, v in out]
        ks = list(gaps); z0, z1 = ks[0] * w.floor, (ks[-1] + 1) * w.floor; ends = gaps[ks[0]][0] < .01 or any(a < .01 for a, _ in gaps.values()), any(e > L - .01 for _, e in gaps.values()); up = z1 > H - 1
        if ends[1]: p = [(0, 0), (L, 0), *([(L, z0)] if z0 > .5 else []), *tear(0, ks)] + ([(L, z1), (L, H)] if not up else []) + [(0, H)] if z0 > .5 else [(0, 0), *tear(0, ks)] + ([(L, z1), (L, H)] if not up else []) + [(0, H)]; return np.array(p), []
        if ends[0]: p = ([(0, 0)] if z0 > .5 else []) + [(L, 0), (L, H)] + ([(0, H), (0, z1)] if not up else []) + tear(1, ks)[::-1] + ([(0, z0)] if z0 > .5 else []); return np.array(p), []
        hole = tear(1, ks) + tear(0, ks)[::-1]
        return (np.array([(0, 0), (L, 0), (L, H), *tear(1, ks)[::-1], *tear(0, ks), (0, H)]), []) if up else (np.array(box(0, L, 0, H)), [np.array(hole)])


# ---------------------------------------------------------------- paint
def broken_floor(tone=rgb(146, 142, 138), seed=5, dark=.34):
    """A floor that has broken off: its edge thick and pale, its field darker the further one sees in. What burns round it has no part in it (city_parts.py, roomy), or edge and room would be one black"""
    def paint(c):
        up = np.abs(c.N[:, 2]) > .5; c.lay(c.all, tone, .95); blotch(c, 1.06, .88, .2, seed, .6); far = c.edge + .9 * (cloud(c.P, .45, seed + 1, 2) - .5); c.col = c.col * (1 - up * ((1 - dark) * step(.5, 1.1, far) + .5 * dark * step(3, 7, far)))[:, None]; c.lay(up * .5 * step(.72, .78, men.noise(c.P * 1.1, 1., seed + 3)) * step(8, 4, far), tone * .8)
        c.lay(~up * .5 * step(.58, .7, cloud(c.P * V(1, 1, .3), .16, seed + 4, 3)), COAL * 2); c.lies -= 1.2
    paint.burnt = True; return paint
WALLS = [rgb(150, 132, 108), rgb(112, 116, 120), rgb(158, 146, 128), rgb(116, 96, 78), rgb(134, 138, 132)]
def room_wall(base, floor, dark=.62, wide=8.5, seed=3, tones=WALLS):
    """A wall within the house, open now: each room has a tone of its own, a dark door in some, soot under the ceiling"""
    def paint(c):
        k, i = np.floor((c.z - base) / floor), np.floor(c.t / wide); who = np.clip(men.noise(np.c_[i, k, np.round(c.N[:, 0])] * 1., 1.73, seed), 0, .999); c.lay(c.all, np.array(tones)[((who * 7.7) % 1 * len(tones)).astype(int)] * dark, .9); blotch(c, 1.1, .7, .16, seed, .8); w = (c.z - base) / floor - k; u = c.t - i * wide
        c.lay(.95 * (who > .42) * step(-.12, .12, np.minimum(u - wide * .38, wide * .74 - u)) * step(.72, .69, w), rgb(18, 16, 16)); c.col = c.col * (1 - .62 * step(.45, 1.05, w + .5 * (cloud(c.P, .2, seed + 2, 2) - .5)))[:, None]; c.lay(.85 * step(.52, .66, cloud(c.P * V(1, 1, .5), .15, seed + 6, 3)), COAL); c.lies -= 1.2
    paint.burnt = True; return paint

def as_it_stood(M, coat):
    """The paint of something that leans as M says, laid on as if it stood upright: so its windows lean with it"""
    back = np.linalg.inv(M)
    def paint(c):
        was = c.P, c.N, c.x, c.y, c.z, c.t, c.s; c.P, c.N = v_lean(back, c.P), c.N @ back[:3, :3].T; c.x, c.y, c.z = c.P.T; flat = np.abs(c.N[:, 2]) > .9; a = np.where(flat[:, None], V(1., 0, 0), unit(np.cross(V(0, 0, 1), c.N) + 1e-12)); e = np.where(flat[:, None], V(0, 1., 0), np.cross(c.N, a)); c.t, c.s = (c.P * a).sum(1), (c.P * e).sum(1)
        try: coat(c)
        finally: c.P, c.N, c.x, c.y, c.z, c.t, c.s = was
    return paint


# ---------------------------------------------------------------- what one sees in it
def storeys(b, w, ks, tone=rgb(146, 142, 138), thick=1.6, jut=(0, 2.2), deep=4.6, tones=WALLS, dark=.85, seed=1, fine=.6, pillars=True, leaning=(), cross=8.5):
    """The floors `ks` of a house that is torn open, and its rooms. jut: so far the floors stick out of the torn walls; deep: how far behind their edge the next wall stands; leaning: {floor: (degrees, how much lower)}, floors that have given way and hang down to the break."""
    g = dice(seed); coat, wall = broken_floor(tone, seed + 4), room_wall(w.z[0], w.floor, dark, seed=seed + 2, tones=tones); posts = []; middle = w.o.P.mean(0); shrink = 1 - 1 / np.ptp(w.o.P, axis=0).min() * 2                      # a little inside the walls, or floor and wall would lie in one plane
    for k in ks:
        z, cut, M = w.level(k), w.cuts.get(k), np.eye(4); q = w.rest(k, -g.uniform(*jut) if k - 1 in w.cuts else -.45 * min(w.broad(cut), 24)) if cut else w.o.P.copy()                  # where the storey below still stands its ceiling reaches further out
        if cut and k in dict(leaning): tip, low = dict(leaning)[k]; l = w.line(cut); m = l.mean(0); way = unit(w.o.P.mean(0) - m); ax = V(way[1], -way[0]); far = np.ptp((q - m) @ way); hinge = m + way * min(far * .6, 26); K = np.array([[0, 0, ax[1]], [0, 0, -ax[0]], [-ax[1], ax[0], 0]]); t = math.radians(-tip); R = np.eye(3) + math.sin(t) * K + (1 - math.cos(t)) * K @ K; M = put((*hinge, z - low), R) @ put((-hinge[0], -hinge[1], -z))
        q = middle + (q - middle) * shrink; b.add([panel(put((0, 0, z)), q), rim(put((0, 0, z)), q, thick)], coat, M, fine=fine)
        if not cut: continue
        over = max((w.cuts[j] for j in (k, k + 1) if j in w.cuts), key=w.broad); p = w.line(over, deep); h = min(w.floor - (thick if k + 1 in ks else 0), w.z[1] - z - 1.5); cells = []
        for a, e in zip(p, p[1:]):
            long = np.linalg.norm(e - a)
            if long < 1: continue
            d = (e - a) / long; n = V(d[1], -d[0]); F = np.eye(4); F[:3, :3] = np.stack([V(*d, 0), V(0, 0, 1), V(*n, 0)], 1); F[:3, 3] = (*a, z); cells.append(panel(F, box(0, long, 0, h)))
            for u in np.arange(cross * g.uniform(.3, .8), long - 1, cross) if long > cross * .8 else []:                                       # a wall between two rooms, broken off at its outer end
                m = a + d * u; out = deep * g.uniform(.75, 1.05); C = np.eye(4); C[:3, :3] = np.stack([V(*n, 0), V(0, 0, 1), np.cross(V(*n, 0), V(0, 0, 1))], 1); C[:3, 3] = (*m, z); o = [(0, 0), (out * g.uniform(.8, 1), 0), (out * g.uniform(.5, .9), h * .45), (out, h), (0, h)]; cells += [panel(C, o), panel(C @ put((0, 0, -.8)), o, back=True), rim(C, o, .8)]
        if cells: b.add(cells, wall, fine=fine * .8)
        if pillars and k + 1 in ks:
            l = w.line(over, 2.2); posts += [put((*(l[i] + (l[i + 1] - l[i]) * .5), z)) for i in range(len(l) - 1) if np.linalg.norm(l[i + 1] - l[i]) > 7][:2]
    if posts: b.share(solid([np.c_[flatly(box(-.9, .9, -.9, .9)), np.full(4, h)] for h in (0, w.floor - thick)], 0), crumbled(tone * .9, seed + 7), posts, fine=.6)
def hanging(b, w, spots, tone=rgb(146, 142, 138), seed=2, size=((6, 10), (4, 7)), thick=1.3):
    """Pieces of floor that hang from the edge of the one they belonged to. spots: (floor, how far along the break from 0 to 1, how steep)"""
    g = dice(seed); iron = []
    for k, t, steep in spots:
        l = w.line(w.cuts[k], -1.2); far = np.r_[0, np.cumsum(np.linalg.norm(np.diff(l, axis=0), axis=1))]; s = t * far[-1]; i = min(int(np.searchsorted(far, s, 'right')) - 1, len(l) - 2); d = unit(l[i + 1] - l[i]); p = l[i] + d * (s - far[i]); n = V(d[1], -d[0]); wide, long = g.uniform(*size[0]), g.uniform(*size[1]); M = np.eye(4); M[:3, :3] = np.stack([V(*d, 0), V(*n, 0), np.cross(V(*d, 0), V(*n, 0))], 1); M[:3, 3] = (*p, w.level(k) - .4)
        M = M @ put((0, .4, 0), turned(('x', -steep), ('z', g.uniform(-9, 9)))); M = M if (M[:3, :3] @ V(0, 1, 0))[2] < 0 else M @ put((0, 0, 0), turned(('x', 2 * steep))); o = np.array([(-wide / 2, 0), (wide * .2, -.3), (wide / 2, 0), (wide * .48, long * .8), (wide * .2, long * .7), (0, long), (-wide * .3, long * .86), (-wide / 2, long * .95)]); o = o if turning(o) > 0 else o[::-1]
        b.add([panel(np.eye(4), o), panel(put((0, 0, -thick)), o, back=True), rim(np.eye(4), o, thick)], broken_floor(tone * .86, seed + 3, .7), M, fine=.7); iron += [(v_lean(M, V(x, -.6, 0)[None])[0], v_lean(M, V(x, .8, -.5)[None])[0]) for x in (-wide * .3, wide * .25)]
    iron and b.rods(iron, .22, rgb(96, 62, 46), 3)
def iron_ends(b, w, ks, each=3, seed=4, long=3.4):
    """Bent iron that sticks out of the broken edges"""
    g = dice(seed); at = []
    for k in ks:
        if k in w.cuts: l = w.line(w.cuts[k], -1., .8, k, 4.); at += [(*l[i], w.level(k) - .7) for i in g.choice(len(l), min(each, len(l)), replace=False)]
    b.bent(at, 2, long, seed)
def roof_open(b, w, k, plan, z, rim_, high, skirt, holes, paint, edge, thick=1.4, more=0., rough=1.2, seed=3, **q):
    """The roof of the house: gone where the cut k says, with its parapet up to the break. plan: its own outline, with as many corners as that of the walls"""
    r = Opened(plan, (z - skirt, z), w.floor, {0: w.cuts[k]}, seed=w.seed); path = r.outer(r.cuts[0], more); b.walls(path, (z - skirt, z + high), rim_, closed=False, bites=[(*path[i], 3, z - .4) for i in (0, -1)], low=z, paint=edge, seed=seed, **q); field = np.r_[path, r.line(r.cuts[0], more, rough, seed)[1:-1]]
    M = put((0, 0, z)); b.add([panel(M, field, holes), rim(M, field, thick)] + [rim(M, h, thick, False) for h in holes], paint, **q); return r, field
def shades(b, w, inner=.6):
    """The bodies that throw its shadow: storeys that are cut alike are one"""
    last = None; n = int(round((w.z[1] - w.z[0]) / w.floor))
    for k in range(n + 1):
        now = w.cuts[k](1.5) if k in w.cuts else None
        if k == n or now != last and k:
            q = np.r_[w.outer(w.cuts[k - 1], 1.5), w.line(w.cuts[k - 1], 1.5)[1:-1]] if k - 1 in w.cuts else w.o.P; m = w.o.P.mean(0); b.casts(m + (q - m) * (1 - inner / 25), (w.level(first), min(w.level(k), w.z[1] - .6)))
        if k == 0 or now != last: first = k
        last = now


# ---------------------------------------------------------------- walls of the toolbox, torn by storeys
class Stepped(kit.Outline):
    """The toolbox's outline of walls, but broken down in steps, as an Opened says, and not along a slope. Each storey has to be gone as far as the one below it, or further."""
    torn = None
    def top(o, i, u):
        h = super().top(i, u); cut = Stepped.torn.top(i, np.atleast_1d(u)); n = (cloud(np.c_[np.atleast_1d(u) * 1., cut * .7, cut * 0 + i], .5, 5, 2) - .5) * 5; return np.minimum(h, np.maximum(np.where(cut < Stepped.torn.z[1] - .1, cut + .4 + n, 1e9), o.z0 + .4))
    def columns(o, i, a, b):
        u, _ = super().columns(i, a, b); more = [q for cut in Stepped.torn.gaps(i).values() for x in cut for q in (x - .15, x + .15)]; span_ = [(min(g), max(e)) for g, e in [zip(*Stepped.torn.gaps(i).values())]] if more else []; more += [q for g, e in span_ for q in np.arange(g, e, 1.7)]; u = np.unique(np.clip(np.r_[u, more], a, o.long[i] - b)); u = u[np.r_[True, np.diff(u) > .12]]; u[-1] = o.long[i] - b; return u, o.top(i, u)
def walls_open(b, w, *a, **k):
    """b.walls with the openings of a house of stone, torn as w says"""
    was, Stepped.torn, kit.Outline = kit.Outline, w, Stepped
    try: b.walls(*a, **k)
    finally: kit.Outline = was
def blown(b, plan, spots, rim_=rgb(150, 138, 122), seed=1, out=.07):
    """Holes that shells have knocked into walls that else stand whole: black, in it broken stone, a pale torn edge round it. spots: (side, how far along it, height, (half its width, half its height))"""
    w = Wound(plan, (0, 1)); g = dice(seed)
    for n, (i, u, h, size) in enumerate(spots):
        M = w.frame(i) @ put((u, h, out)); hole = ragged(0, 0, size, seed * 7 + n, 13, .42); edge = hole * (1.16 + .16 * g.uniform(0, 1, len(hole)))[:, None] + np.sign(hole) * .25; b.add([panel(M, hole)], lambda c: (c.lay(c.all, rgb(17, 15, 15)), c.lay(.5 * step(.6, .72, cloud(c.P, .55, seed + 3, 2)) * step(h, h - size[1], c.z), rgb(92, 82, 72)), np.subtract(c.lies, 1.5, out=c.lies)), fine=.7)
        b.add([panel(M @ put((0, 0, .12)), edge, [hole]), rim(M @ put((0, 0, .12)), edge, .2)], lambda c: (c.lay(c.all, rim_), blotch(c, 1.2, .6, .3, seed, .8), c.lay(.6 * step(.5, .62, cloud(c.P, .3, seed + 9, 2)), COAL * 1.5)), fine=.7)
def cloth(b, corners, colour, pale=rgb(182, 172, 156), stripes=7, fold=1.2, sag=0., torn=0, seed=1, dirt=.5):
    """An awning that has come off: striped cloth between four corners, the first two its upper edge; it lies in folds, one end of it torn"""
    g = dice(seed); A, B, C, D = (V(*q) for q in corners); n, m = 13, 5; net = np.array([[(A * (1 - s) + B * s) * (1 - t) + (D * (1 - s) + C * s) * t for s in np.linspace(0, 1, n)] for t in np.linspace(0, 1, m)]); t = np.linspace(0, 1, m)[:, None]; s = np.linspace(0, 1, n)[None]; net[..., 2] += fold * (.5 + .5 * np.sin(s * 15 + 3 * t + seed)) * (.4 + .6 * t) + g.uniform(0, .25 * fold, (m, n)) - sag * np.sin(np.pi * s) * np.sin(np.pi * t); net[-1, :, :2] += g.uniform(-.5, .5, (n, 2))
    if torn: net[-1, -4:] = net[-1, -4:] * .45 + net[-2, -4:] * .55; net[:, -1] += (net[:, -2] - net[:, -1]) * g.uniform(0, .7, m)[:, None]
    along_, long = unit(B - A), np.linalg.norm(B - A); deep = np.linalg.norm(D - A)
    def skin_(c): u = (c.P - A) @ along_ / long * stripes; c.lay(c.all, pale * 1.12, .95); c.lay(band(0, .5, u % 1, .06), colour * 1.15); blotch(c, 1.05, .7, .22, seed, .8); c.lay(dirt * step(.5, .68, cloud(c.P, .16, seed + 3, 3)), COAL * 1.6); c.lay(.8 * step(.12, .03, 1 - np.clip((c.P - A) @ along_ / long, 0, 1) + .12 * (cloud(c.P, .6, 4, 2) - .3)), COAL * 1.5) if torn else None; c.lies -= .6
    skin_.burnt = True; b.add(sheet_up(net), skin_, both=True, fine=1.1)
def lowered(fold, share=1.): return lambda x, y: fold[0](np.c_[x, y])[0] * share          # for the band in the army's colour round a house whose roof has sunk (held, city_parts.py)
def sag(b, since, fold, low, high): b.pieces[since[0]:] = [p for p in b.pieces[since[0]:] if p.sheets]; b.sink(since, fold, low, high)
