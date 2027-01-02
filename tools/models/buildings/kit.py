# What all our buildings are made with (docs/buildings.md), on top of what the vehicles have (../vehicles/kit.py): walls with openings, roofs, what stands on them, what breaks, paint, lit windows, the file.
#
# X is ahead, Y to the left, Z up, one unit is one of the game's, 0 is the ground. A building is a list of calls on `Building`. An outline from above goes round against the clock, and so the outside of a wall lies to the right of whoever walks along it.
# Paint is a function of the place in space: c.x, c.y, c.z, and on each surface c.t (level, along it) and c.s (up it; on what is flat they are x and y).
import copy, functools, json, struct
from collections import namedtuple
from kit import inv, move           # tools/models/men/kit.py
from vehicles.kit import *
from vehicles import kit as tank

EDGE = .3                                                                # how wide edges are cut off: on the screen a building's unit is 3 to 8 points
GLOW = 256                                                               # points of the picture of what shines at night
CONCRETE, PLASTER, CLAY, TILE, WOOD, SAND_BAG, IRON, LAMP = rgb(196, 186, 160), rgb(206, 196, 172), rgb(186, 150, 108), rgb(74, 104, 74), rgb(140, 110, 76), rgb(196, 180, 138), rgb(96, 98, 100), rgb(255, 196, 110)
flatly = lambda P: np.array(P, float).reshape(-1, 2)


# ---------------------------------------------------------------- flat pieces with holes
def ways(loops):
    """f(places) -> how far each is from the nearest side of these loops"""
    sides = np.concatenate([np.c_[q, np.roll(q, -1, 0)] for q in map(flatly, loops)])
    def edge(p):
        least = np.full(len(p), 9.)
        for x, y, u, v in sides: d = V(u - x, v - y); t = np.clip(((p - (x, y)) @ d) / max(d @ d, 1e-9), 0, 1)[:, None]; least = np.minimum(least, np.linalg.norm(p - (x, y) - t * d, axis=1))
        return least
    return edge
def turning(q): x, y = q.T; return .5 * (x * np.roll(y, -1) - np.roll(x, -1) * y).sum()          # above 0: against the clock
def triangles(outline, holes=()):
    """A flat shape with holes as (places, triangles). Each hole is joined to the outline by a cut, then one ear after the other comes off."""
    loops = [flatly(outline)] + [flatly(h) for h in holes]; loops = [q if (turning(q) > 0) == (i == 0) else q[::-1] for i, q in enumerate(loops)]; q = np.concatenate(loops); first = np.cumsum([0] + [len(l) for l in loops]); rings = [list(range(a, b)) for a, b in zip(first, first[1:])]
    cross = lambda a, b, c: (b[..., 0] - a[..., 0]) * (c[..., 1] - a[..., 1]) - (b[..., 1] - a[..., 1]) * (c[..., 0] - a[..., 0]); ring = rings[0]; left = sorted(rings[1:], key=lambda r: -q[r, 0].max())
    while left:
        hole = left.pop(0); a = np.array([x for r in [ring, hole, *left] for x in r]); b = np.array([x for r in [ring, hole, *left] for x in r[1:] + r[:1]])
        for k in np.argsort(np.linalg.norm(q[ring][:, None] - q[hole][None], axis=-1), axis=None):
            i, j = divmod(k, len(hole)); u, v = q[ring[i]], q[hole[j]]
            if not ((cross(u, v, q[a]) * cross(u, v, q[b]) < -1e-9) & (cross(q[a], q[b], u) * cross(q[a], q[b], v) < -1e-9)).any(): break
        ring = ring[:i + 1] + hole[j:] + hole[:j + 1] + ring[i:]
    tri, at = [], 0
    while len(ring) > 3:
        for k in range(len(ring)):
            i = (at + k) % len(ring); a, b, c = (ring[(i + n) % len(ring)] for n in (-1, 0, 1)); p = q[ring]; other = ~((p == q[a]).all(1) | (p == q[b]).all(1) | (p == q[c]).all(1)); p = p[other]
            if cross(q[a], q[b], q[c]) > 1e-9 and not ((cross(q[a], q[b], p) > -1e-9) & (cross(q[b], q[c], p) > -1e-9) & (cross(q[c], q[a], p) > -1e-9)).any(): break
        else: i = at % len(ring); a, b, c = (ring[(i + n) % len(ring)] for n in (-1, 0, 1))
        tri.append((a, b, c)); ring.pop(i); at = i + 1
    return q, np.array(tri + [tuple(ring)])
def panel(M, outline, holes=(), back=False):
    """A flat piece with holes in the plane of M, seen from its Z (back: from the other side)."""
    q, tri = triangles(outline, holes); at = np.c_[q, 0 * q[:, :1]] @ M[:3, :3].T + M[:3, 3]; return Sheet(at, np.broadcast_to(M[:3, 2] * (-1 if back else 1), at.shape), q, tri, ways([outline, *holes]))
def rim(M, loop, deep, out=True):
    """What one sees of the thickness of a piece along its outline, or (out=False) inside one of its holes."""
    q = flatly(loop); q = q if turning(q) > 0 else q[::-1]; n = len(q); d = unit(np.roll(q, -1, 0) - q); no = np.c_[d[:, 1], -d[:, 0], 0 * d[:, 0]] * (1 if out else -1); cols = np.repeat(np.arange(n), 2), np.c_[np.arange(n), (np.arange(n) + 1) % n].ravel()
    lay = lambda P: P @ M[:3, :3].T; P = np.stack([np.c_[q[cols[1]], np.full(2 * n, z)] for z in (0, -deep)]); return grid(lay(P) + M[:3, 3], np.broadcast_to(lay(no[cols[0]]), P.shape), ((), ()))

def ragged(x, y, r, seed=1, n=11, deep=.35):
    """The outline of a hole that a shell has torn. r: one number, or (along x, along y)."""
    g = np.random.default_rng(seed); a = (np.arange(n) + g.uniform(-.3, .3, n)) * 2 * np.pi / n; k = 1 - deep * g.uniform(0, 1, n); return np.c_[x + np.cos(a) * k * np.broadcast_to(r, 2)[0], y + np.sin(a) * k * np.broadcast_to(r, 2)[1]]
def bitten(plan, bites, seed=1):
    """An outline of which pieces are broken off: bites (x, y, radius, ..) at its sides or corners."""
    q = flatly(plan)
    for k, (x, y, r, *_) in enumerate(bites):
        g = np.random.default_rng(seed + k); d = np.roll(q, -1, 0) - q; long = np.linalg.norm(d, axis=1); p = np.concatenate([a + b * np.linspace(0, 1, max(1, int(l / (r * .05))), endpoint=False)[:, None] if min(np.linalg.norm(a + b * t - (x, y)) for t in np.linspace(0, 1, 40)) < r else a[None] for a, b, l in zip(q, d, long)]); inside = np.linalg.norm(p - (x, y), axis=1) < r
        if not inside.any() or inside.all(): continue
        start = np.nonzero(inside & ~np.roll(inside, 1))[0][0]; p, inside = np.roll(p, -start, 0), np.roll(inside, -start); n = np.argmin(inside) if not inside.all() else len(p); a0, a1 = (math.atan2(*(p[i] - (x, y))[::-1]) for i in (0, n)); mid = V(x, y) - p[:n].mean(0); turn = (a1 - a0) % (2 * np.pi); gone = a0 + turn / 2
        if np.cos(gone) * (p[n:].mean(0) - (x, y))[0] + np.sin(gone) * (p[n:].mean(0) - (x, y))[1] < 0: turn -= 2 * np.pi
        m = max(3, int(abs(turn) * r / 1.6)); a = a0 + turn * (np.arange(1, m) + g.uniform(-.3, .3, m - 1)) / m; arc = np.c_[x + np.cos(a) * r * g.uniform(.72, 1.05, m - 1), y + np.sin(a) * r * g.uniform(.72, 1.05, m - 1)]; q = np.concatenate([p[:1], arc, p[n:]]); d = np.roll(q, -1, 0) - q; b = q - np.roll(q, 1, 0); q = q[np.abs(d[:, 0] * b[:, 1] - d[:, 1] * b[:, 0]) > 1e-6]
    return q

def runs(plan, bites):
    """What is left of a closed outline where pieces are broken off: paths, each from one break to the next."""
    q = flatly(plan); d = np.roll(q, -1, 0) - q; p = np.concatenate([a + b * np.linspace(0, 1, max(2, int(np.linalg.norm(b) / .5)), endpoint=False)[:, None] for a, b in zip(q, d)]); at = np.concatenate([np.r_[True, np.zeros(max(2, int(np.linalg.norm(b) / .5)) - 1, bool)] for b in d]); gone = np.any([np.linalg.norm(p - b[:2], axis=1) < b[2] * .9 for b in bites], 0)
    if not gone.any(): return None
    start = np.nonzero(gone)[0][0]; p, at, gone = np.roll(p, -start, 0), np.roll(at, -start), np.roll(gone, -start); cuts = np.nonzero(np.diff(np.r_[1, gone, 1]))[0].reshape(-1, 2); return [p[[i for i in range(a, e) if at[i] or i in (a, e - 1)]] for a, e in cuts if e - a > 2]
def sheet_up(net):
    """A smooth surface that one sees from above: cloth, a curved roof."""
    P = np.asarray(net, float); n = men.normals(P, False); return [grid(P, n * np.where(n[..., 2:] < 0, -1, 1))]

class Outline:
    """The line on which walls stand: P its corners, d the way of each side, inn what is inwards of it, long its length. Heights are those of the ground."""
    def __init__(o, path, z, closed, lean, bites, seed):
        o.P, (o.z0, o.z1), o.closed, o.bites, o.seed, o.by = flatly(path), z, closed, bites, seed, lean; o.n = len(o.P) - (not closed); o.after = np.roll(o.P, -1, 0); o.d = unit(o.after - o.P)[:o.n]; o.long = np.linalg.norm(o.after - o.P, axis=1)[:o.n]; o.inn = np.c_[-o.d[:, 1], o.d[:, 0]]; o.slope = math.hypot(1, lean / (o.z1 - o.z0))
        if closed and turning(o.P) < 0: raise ValueError('the outline of walls has to go round against the clock')
    def is_end(o, j): return not o.closed and j in (0, o.n)
    def lean(o, h): return o.by * (h - o.z0) / (o.z1 - o.z0)             # so far inwards it stands at this height
    def corner(o, j, t):
        """The corner j, moved inwards by t from both its sides"""
        i, h = (j % o.n, (j - 1) % o.n) if o.closed else (min(j, o.n - 1), max(j - 1, 0)); return o.P[j % len(o.P)] + (o.inn[i] + o.inn[h]) / max(1 + o.inn[i] @ o.inn[h], .35) * t
    def along(o, i, j, t): return (o.corner(j, t) - o.P[i]) @ o.d[i]     # the same as a way along the side i
    def frame(o, i): x = V(*o.d[i], 0); y = unit(V(*(o.inn[i] * o.by), o.z1 - o.z0)); M = np.eye(4); M[:3, :3] = np.stack([x, y, np.cross(x, y)], 1); M[:3, 3] = (*o.P[i], o.z0); return M
    def top(o, i, u):
        """How high the wall still is at these places along its side i: torn where a bite has been taken"""
        p = o.P[i] + o.d[i] * np.atleast_1d(u)[:, None]; flat = np.c_[p, p[:, :1] * 0]; h = np.full(len(p), float(o.z1))
        for x, y, r, least in o.bites: q = np.linalg.norm(p - (x, y), axis=1) / r; h = np.minimum(h, np.maximum(least + (o.z1 - least) * step(.45, 1, q) + np.where(q < 1, (cloud(flat, .4, o.seed, 2) - .5) * .6 * (o.z1 - least) + (men.noise(flat, 1.9, o.seed) - .5) * 4, 0), o.z0 + .4))
        return h
    def columns(o, i, a, b):
        """Places along the side i, a from its beginning and b from its end, close to each other where it is torn, and its height there"""
        L = o.long[i]; near = [u for q in o.bites for u in np.arange(0, L, 1.3) if np.linalg.norm(o.P[i] + o.d[i] * u - q[:2]) < q[2] * 1.1]; g = np.random.default_rng(o.seed + i); u = np.unique(np.clip(np.array([a, *near, L - b]) + np.r_[0, g.uniform(-.4, .4, len(near)), 0], a, L - b))
        u = np.r_[u[0], u[1:-1][(u[1:-1] - u[0] > .3) & (u[-1] - u[1:-1] > .3)], u[-1]]; u = u[np.r_[True, np.diff(u)[:-1] > .25, True]]; return u, o.top(i, u)

# ---------------------------------------------------------------- openings in walls
Opening = namedtuple('Opening', 'side at wide low high arch deep frame fill')
def opening(side, at, wide, low, high, arch=0., deep=.8, fill=None, frame=0.):
    """In the side number `side` of a wall, its middle `at` along it from where the side begins; low, high: heights. arch: so much of its height is round above. deep: where it is closed, None: one sees through. fill: f(c, u, v), paint of what closes it, u from the left and v from below, in units.
    frame: it stands out of the wall, so wide. Openings that are alike share one piece of the picture."""
    return Opening(side, at, wide, low, high, arch, deep, frame, fill)
@functools.cache
def pane(*a): return lambda c, u, v: glass(c, u, v, *a)
def o_loop(o, slope):
    """Its outline, from the middle of its lower edge"""
    a, h, r = o.wide / 2, o.high - o.low, o.arch; return flatly([(-a, 0), (a, 0)] + ([(a * math.cos(s), h - r + r * math.sin(s)) for s in np.linspace(0, np.pi, 9)] if r else [(a, h), (-a, h)])) * (1, slope)
def window(side, at, wide, low, high, panes=(2, 1), lit=True, **k): return opening(side, at, wide, low, high, fill=pane(wide, high - low, panes, lit), **{'frame': .5, **k})
def door(side, at, wide, low, high, colour=IRON, kind='plain', **k):
    """kind: `plain`, two wings `double`, `roller` (rises), `open` (dark inside)"""
    def leaf(c, u, v):
        c.lay(c.all, colour if kind != 'open' else DARK * .6); c.rough[:] = .6
        if kind == 'roller': c.col = c.col * (.9 + .2 * ridges(v, 1.1))[:, None]
        if kind in ('plain', 'double'): mid = np.abs(u - wide / 2) if kind == 'double' else 9.; c.col = c.col * (1 - .5 * np.exp(-(np.minimum(mid, 9) / .12) ** 2) - .25 * step(.7, .4, np.minimum(np.minimum(u, wide - u), high - low - v)))[:, None]
        if kind == 'open': c.glow = c.glow + LAMP * .55 * np.exp(-(v / (high - low)) ** 2)[:, None]; c.lies -= 1
    return opening(side, at, wide, low, high, fill=leaf, **{'frame': .6, 'deep': 1., **k})
def glass(c, u, v, wide, high, panes=(2, 1), lit=True, colour=LAMP):
    """Dark by day with a soft sky in it, its bars painted; lit: at night it shines."""
    a, b = u / wide * panes[0] % 1, v / high * panes[1] % 1; bar = np.minimum(np.minimum(a, 1 - a) * wide / panes[0], np.minimum(b, 1 - b) * high / panes[1]); pane = step(.12, .3, bar); k = step(.1, 1, v / high + .15 * u / wide)
    c.lay(c.all, mix(rgb(38, 48, 56), rgb(96, 114, 124), .8 * k)); c.lay(1 - pane, IRON * .75); c.rough = .7 - .28 * pane; c.lies -= 1
    if lit: c.glow = c.glow + colour * (pane * (.75 + .25 * k))[:, None]


# ---------------------------------------------------------------- the building
class Canvas(tank.Canvas):
    """As of the vehicles; beside that c.t and c.s, places on the surface, and c.glow: what shines at night, red, green, blue."""
    def __init__(c, M, own, normal, edge):
        super().__init__(M, own, normal, edge); flat = np.abs(c.N[:, 2]) > .9; a = np.where(flat[:, None], V(1., 0, 0), unit(np.cross(V(0, 0, 1), c.N) + 1e-12)); b = np.where(flat[:, None], V(0, 1., 0), np.cross(c.N, a)); c.t, c.s, c.glow = (c.P * a).sum(1), (c.P * b).sum(1), np.zeros_like(c.P)

class Building(tank.Vehicle):
    """coat: the paint of all that has none of its own. state: 'whole', 'damaged' or 'ruin'. All that is solid in the game's model is no longer seen; hidden: what else goes, such as the wire of a fence, which is no solid part; keep: what of the game's stays. pages: how many pictures of 1,024 points it has, 2 for a large one.
    b.soot, before all else: (x, y, z, radius) where it has burnt. b.wiring: another wire for its fences, `mesh`, `thick`, `colour` of `wire`. b.quality: how finely its pictures are written, colour and the rest, of 100: soot and rubble weigh a lot and show little of it."""
    def __init__(b, coat, state='whole', hidden=(), pages=1, keep=()): super().__init__(coat); b.state, b.hurt, b.look, b.without, b.wires, b.cast, b.cloths, b.wiring = state, state != 'whole', dict(LOOK), ['solid', *hidden], [], [], [], {}; b.pages, b.keep, b.quality = pages, list(keep), (88, 80); b.on('body')
    def share(b, sheets, paint, places, **k):
        """The same piece at several places, with one picture for all that no fire has reached. So say where it has burnt (soot) before you build."""
        at = sheets[0].at.mean(0); burnt = [any(np.linalg.norm((b.lean @ M @ (*at, 1))[:3] - V(*q[:3])) < 1.3 * q[3] + 1 for q in b.soot) for M in places]; new = lambda: [Sheet(sh.at, sh.normal, sh.flat, sh.tri, sh.edge) for sh in sheets]
        for group in [[M for M, on in zip(places, burnt) if not on]] + [[M] for M, on in zip(places, burnt) if on]:
            if group: b.add(new(), paint, group, **k)
    # The same as of the vehicles, with wider edges
    def hull(b, *a, w=EDGE, **k): super().hull(*a, w=w, **k)
    def stack(b, *a, w=EDGE, **k): super().stack(*a, w=w, **k)
    def box(b, *a, w=EDGE, **k): super().box(*a, w=w, **k)
    def round(b, *a, w=EDGE, **k): super().round(*a, w=w, **k)
    def bar(b, a, e, outline, paint=None, w=EDGE, at=None, **k):
        """An outline (to the left, up) swept straight from a to e: a beam, a sloping or broken roof. at: all of it moved so, a matrix."""
        M = (np.eye(4) if at is None else at) @ along(a, e); long = np.linalg.norm(V(*e) - V(*a)); o = flatly(outline); b.add(solid([np.c_[np.full(len(o), x), o] for x in (0, long)], w), paint, M, **k)

    # ---- ground and walls
    def slab(b, plan, high=.4, foot=3., paint=None, bank=0., earth=None, **k):
        """The ground plate: it goes `foot` into the earth, since ground is never quite even. bank: it has no upright edge that shows where the ground falls away, but earth lies against it, a slope so wide within the plan: snow and sand stay on it as on the ground. earth: its paint."""
        if not bank: b.stack(plan, [(-foot, 0), (high, 0)], paint, **k); return
        q = flatly(plan); top = inset(np.c_[q, 0 * q[:, :1]], V(0, 0, 1), bank, False)[:, :2]; b.floor(top, high, paint, **k)
        for i, j in zip(range(len(q)), np.roll(np.arange(len(q)), -1)): out = unit(V(q[j, 1] - q[i, 1], q[i, 0] - q[j, 0], 0)); b.add([grid(np.array([[(*top[i], high), (*top[j], high)], [(*(q[i] * .6 + top[i] * .4), high * .2 - .1), (*(q[j] * .6 + top[j] * .4), high * .2 - .1)], [(*q[i], -foot), (*q[j], -foot)]]), np.broadcast_to(unit(out * .62 + (0, 0, 1)), (3, 2, 3)))], earth if earth is not None else paint, fine=.6)
    def floor(b, plan, z, paint=None, holes=(), **k):
        """A level field with no edge: a roof inside its rim, sand in a yard, the dark floor that one sees through a hole."""
        b.add([panel(put((0, 0, z)), plan, holes)], paint if paint is not None else men.plain(rgb(66, 58, 48)), **k)
    def steps(b, a, e, wide, n=3, paint=None, **k):
        """Steps from the lower edge a up to e."""
        a, e = V(*a), V(*e); M = along((*a[:2], 0), (*e[:2], 0)); long = np.linalg.norm((e - a)[:2])
        for i in range(n): b.box((long * i / n, long), (-wide / 2, wide / 2), (min(a[2], 0) - 1, a[2] + (e[2] - a[2]) * (i + 1) / n), paint, at=[M], **k)
    def walls(b, path, z, thick=1.2, openings=(), bites=(), closed=True, lean=0., low=None, paint=None, inside=None, trim=None, w=EDGE, seed=1, **k):
        """Walls round an outline (or, closed=False, along a path) from z[0] to z[1], with real openings. lean: so much nearer to each other above. bites: (x, y, radius, height) where they are broken down to that height. low: the inner side begins there. inside: its paint; trim: that of the frames. A house, a parapet, a yard wall and a ruin are all this."""
        o, coat = Outline(path, z, closed, lean, bites, seed), b.painter(paint); z0, floor = z[0], z[0] if low is None else low; outer, inner, places, upper = [], [], {}, [[], [], [], []]
        for i in range(o.n):
            M, d, inn = o.frame(i), o.d[i], o.inn[i]; cut = [0 if o.is_end(j) else min(w, .3 * o.long[i]) for j in (i, i + 1)]; u, H = o.columns(i, *cut); last = len(u) - 1
            # Its outer and inner face: between the corners, which draw nearer to each other where the wall leans, up to what is left of it
            def line(t, edge=(0, 0), less=0.): return np.c_[np.r_[o.along(i, i, o.lean(H[0]) + t) + edge[0], u[1:-1], o.along(i, i + 1, o.lean(H[-1]) + t) - edge[1]], H - less][::-1]
            def foot(t, edge=(0, 0), h=z0): return [(o.along(i, i, t) + edge[0], h), (o.along(i, i + 1, t) - edge[1], h)]
            mine = [q for q in openings if q.side == i and (o.top(i, np.linspace(q.at - q.wide / 2, q.at + q.wide / 2, 9)) > q.high + .5).all()]; loops = [o_loop(q, o.slope) + (q.at, (q.low - z0) * o.slope) for q in mine]; flat = lambda q: (q - (0, z0)) * (1, o.slope)
            outer.append(panel(M, flat(np.r_[foot(0, cut), line(0, cut, w)]), loops)); [places.setdefault(q._replace(side=0, at=0), []).append(M @ put((q.at, (q.low - z0) * o.slope, 0))) for q in mine]
            if (H > floor + .1).all(): inner.append(panel(M @ put((0, 0, -thick)), flat(np.r_[foot(thick, h=floor), line(thick)]), [l for q, l in zip(mine, loops) if q.deep is None], True))
            # Its upper edge: cut off outside, level above
            def spot(m, h, t, edge=False): t += o.lean(h); return o.P[i] + d * u[m] + inn * t if 0 < m < last else o.corner(i + (m > 0), t) + (d * (cut[0] if m == 0 else -cut[1]) if edge else 0)
            for m, h in enumerate(H): [row.append(q) for row, q in zip(upper, ((*spot(m, h, 0, True), h - w), (*spot(m, h, w), h), (*spot(m, h, thick), h), M[:3, 2]))]
            # Where it begins and ends, if it is open, and the cut edge to the next side
            for at, h, s in ((o.P[i], H[0], -1), (o.after[i], H[-1], 1)):
                if o.is_end(i if s < 0 else i + 1): E = np.eye(4); E[:3, :3] = np.stack([V(*inn * s, 0), V(0, 0, 1), V(*d * s, 0)], 1); E[:3, 3] = (*at, z0); outer.append(panel(E, np.array([(0, 0), (thick, 0), (thick, h - z0), (w, h - z0), (0, h - z0 - w)]) * (s, 1)))
            if not o.is_end(i + 1): next_ = (i + 1) % o.n; outer.append(grid(np.array([[(*(o.corner(i + 1, o.lean(h)) + e), h) for e in (-d * w, o.d[next_] * w)] for h in (z0, H[-1] - w)]), np.array([[M[:3, 2], o.frame(next_)[:3, 2]]] * 2), ((), (0,))))
        upper = [np.array(q + (q[:1] if closed else []), float) for q in upper]; up = np.broadcast_to(V(0, 0, 1.), upper[0].shape); outer.append(grid(np.stack(upper[:3]), np.stack([upper[3], up, up]), ((0,), ())))
        # Openings: each kind once, at all its places
        for q, at in places.items():
            loop = o_loop(q, o.slope); b.share([rim(np.eye(4), loop, thick if q.deep is None else q.deep, False)], coat, at, **k)
            if q.frame: out = loop - loop.mean(0); big = loop + (unit(out) if q.arch else np.sign(out)) * q.frame; F = put((0, 0, .25)); b.share([panel(F, big, [loop]), rim(F, big, .3)], trim if trim is not None else lambda c: (coat(c), np.multiply(c.col, 1.1, out=c.col)), at, **k)
            if q.deep is not None: b.share([panel(put((0, 0, -q.deep)), loop)], lambda c, q=q: (q.fill or (lambda c, u, v: c.lay(c.all, DARK)))(c, c.a + q.wide / 2, c.b / o.slope), at, **k)
        b.add(outer, coat, **k); b.add(inner, inside if inside is not None else coat, **{'fine': .6, **k})
    def casts(b, plan, z):
        """A simple closed body, a little inside the walls, that throws the shadow for all that stands there; nobody sees it. All of them together up to 1,000 triangles. Without any our own faces throw it, which costs more and is less calm."""
        p = flatly(plan); b.cast.append(solid([np.c_[p, np.full(len(p), h)] for h in z], 0))

    # ---- roofs
    def roof(b, plan, z, rim_=1.2, high=1.2, skirt=1., bites=(), holes=(), paint=None, edge=None, thick=1., seed=1, lean=0., **k):
        """A flat roof at the height z with a parapet `high` above it, which leans inwards by `lean`. bites: as of walls. holes: outlines (`ragged`) through which one sees what is below."""
        q = np.c_[flatly(plan), 0 * flatly(plan)[:, :1]]; out = inset(q, V(0, 0, 1), -.25, False)[:, :2]; torn = runs(out, bites) if bites else None; k_ = dict(low=z, paint=edge if edge is not None else paint, seed=seed, **k)
        k_['lean'] = lean
        if torn is None: b.walls(out, (z - skirt, z + high), rim_ + .25, **k_)
        else: [b.walls(path, (z - skirt, z + high), rim_ + .25, closed=False, bites=[(*path[i], 2.5, z) for i in (0, -1)], **k_) for path in torn]
        field = bitten(inset(q, V(0, 0, 1), rim_ * .6, False)[:, :2], bites, seed); M = put((0, 0, z)); b.add([panel(M, field, holes)] + [rim(M, h, thick, False) for h in holes] + ([rim(M, field, thick)] if bites else []), paint, **k)
    def vault(b, a, e, r, high=None, paint=None, ends=None, cols=14, **k):
        """Half a tube from a to e: a hangar. high: its height, where that is not r. ends: paint of both closed ends."""
        M, long, s = along(a, e), np.linalg.norm(V(*e) - V(*a)), np.linspace(0, np.pi, cols + 1); arc = np.c_[np.cos(s) * r, np.sin(s) * (high or r)]; coat = b.painter(paint); b.add(soft(np.array([np.c_[np.full(len(arc), x), arc] for x in (0, long)])), lambda c: (c.__dict__.update(t=c.a, s=np.arctan2(c.c, c.b) * r), coat(c)), M, **k)
        for x, turn in ((0, -90), (long, 90)): b.add([panel(put((x, 0, 0), about('z', turn) @ about('x', 90)), arc * (1 if x else -1, 1))], ends if ends is not None else paint, M, **k)
    def sweep(b, x, y, z, high, ridge=.5, over=2.5, lift=2., bend=1.5, paint=None, beam=None, eave=.9, n=9):
        """A curved roof as China's: over the rectangle x, y with its eaves at the height z and its ridge (along x, `ridge` of its length) `high` above them. over: how far it stands out; lift: how much its corners rise; bend: 1 is a straight slope. beam: paint of ridges and eaves."""
        cx, cy, a, c = sum(x) / 2, sum(y) / 2, (x[1] - x[0]) / 2 + over, (y[1] - y[0]) / 2 + over; rows = np.linspace(0, 1, 7)[:, None]; s = np.linspace(-1, 1, n)[None]; beam = beam if beam is not None else paint
        def slope(side):
            e = np.stack([s * a, 0 * s - c], -1) if side % 2 == 0 else np.stack([0 * s + a, s * c], -1); r = np.stack([s * a * ridge, 0 * s], -1) if side % 2 == 0 else np.stack([0 * s + a * ridge, 0 * s], -1); q = (e + (r - e) * rows[..., None]) * (1 if side < 2 else -1); return np.dstack([q + (cx, cy), z + high * rows ** bend + lift * np.abs(s) ** 4 * (1 - rows) ** 2])
        coat = b.painter(paint)
        for i, net in enumerate(map(slope, range(4))):
            def level(q, i=i): q.t, up = (q.a - cx, q.b - cy) if i % 2 == 0 else (q.b - cy, q.a - cx); q.s = ((c, a)[i % 2] - np.abs(up)) * 1.25; coat(q)
            b.add(sheet_up(net), level); line = net[0]; out = V(*[(0, -1, 0), (1, 0, 0), (0, 1, 0), (-1, 0, 0)][i]); b.add([grid(np.stack([line + (0, 0, .1), line - (0, 0, eave)]), np.broadcast_to(out, (2, n, 3)))], beam, fine=.6); b.tube(net[:, -1] + (0, 0, .25), .45, beam, 6)
        b.bar((cx - a * ridge - .6, cy, z + high - .3), (cx + a * ridge + .6, cy, z + high - .3), [(-.6, 0), (.6, 0), (.45, 1.3), (-.45, 1.3)], beam, w=.2)
    def dome(b, at, r, high=None, paint=None, cols=22, foot=0., point=0., **k):
        """high: where it is no half ball. foot: an upright ring below it. point: its tip is drawn up so much (an onion)."""
        high = high or r; s = np.linspace(0, np.pi / 2, 9); b.round(([(-foot, r)] if foot else []) + [(math.sin(t) * high + point * (t / np.pi * 2) ** 6, max(r * math.cos(t), 0)) for t in s], put(at, UP), paint, cols, w=0, **k)

    # ---- what stands on it and beside it
    def rods(b, ends, r=.2, paint=None, cols=4, **k):
        """Straight round bars, each from (x, y, z) to (x, y, z). Those of one length share their picture."""
        long = {}; [long.setdefault(round(math.dist(a, e), 1), []).append(along(a, e)) for a, e in ends]
        for l, places in long.items(): b.share(soft(men.pipe([(0, 0, 0), (l, 0, 0)], [r, r], cols, up=(.01, .02, 1), close=(True, True)), True), paint if paint is not None else IRON, places, **{'fine': .5, **k})
    def rod(b, a, e, r=.2, paint=None, cols=4, **k): b.rods([(a, e)], r, paint, cols, **k)
    def truss(b, a, e, wide, top=None, bays=4, r=.25, paint=None, **k):
        """A tower of four legs and crossed bars from a up to e. wide, top: below and above."""
        a, e = V(*a), V(*e); q = lambda t, i: a + (e - a) * t + V(*[(1, 1), (-1, 1), (-1, -1), (1, -1)][i % 4], 0) * (wide + ((top or wide) - wide) * t) / 2
        b.rods([(q(0, i), q(1, i)) for i in range(4)], r, paint, **k); b.rods([(q(j / bays, i + j % 2), q((j + 1) / bays, i + 1 - j % 2)) for i in range(4) for j in range(bays)] + [(q((j + 1) / bays, i), q((j + 1) / bays, i + 1)) for i in range(4) for j in range(bays)], r * .65, paint, 3, **k)
    def chimney(b, at, high, r, top=None, paint=None, cols=18, lip=.5, **k):
        """Round, open and black above. top: its radius there."""
        t = top or r; coat = b.painter(paint)
        def skin(c): coat(c); q = np.hypot(c.b, c.c); inside = step(t - .1, t - .5, q) * (c.a > high - 3.5); c.lay(inside, DARK * .6); c.lies -= inside; c.lay(.5 * step(high - 5, high, c.a + 2 * (cloud(c.P, .5, 3, 2) - .5)) * (1 - inside), SOOT)
        b.round([(0, r), (high - 1.4, t), (high - 1.4, t + lip), (high, t + lip), (high, t - .7), (high - 3, t - .8), (high - 3, 0)], put(at, UP), skin, cols, **k)
    def tank(b, a, e, r, paint=None, cols=18, bands=2, **k):
        """Standing or lying, its ends round, with bands painted round it."""
        long = np.linalg.norm(V(*e) - V(*a)); coat = b.painter(paint); at = [(i + .5) / bands * long for i in range(bands)]
        def skin(c): coat(c); [c.lay(.5 * band(x - .35, x + .35, c.a, .08), IRON) for x in at]
        b.round([(0, 0), (.1 * r, r * .6), (.35 * r, r * .9), (.6 * r, r), (long - .6 * r, r), (long - .35 * r, r * .9), (long - .1 * r, r * .6), (long, 0)], along(a, e), skin, cols, w=0, **k)
    def pipe(b, path, r=.5, paint=None, cols=7, flanges=True, **k):
        """Along a path, its bends round, with a ring where it begins and ends."""
        p = np.array(path, float); q = [p[0]]
        for a, m, e in zip(p, p[1:], p[2:]): u, v = (unit(x - m) * min(2.2 * r, np.linalg.norm(x - m) * .45) for x in (a, e)); q += [m + u, m + (u + v) * .3, m + v]
        q.append(p[-1]); b.tube(q, r, paint if paint is not None else IRON * 1.25, cols, **{'fine': .6, **k})
        if flanges: [b.round([(0, 0), (0, r * 1.5), (.35, r * 1.5), (.35, 0)], along(x, y), paint if paint is not None else IRON, cols + 1, w=.08, fine=.5) for x, y in ((p[0], p[1]), (p[-1], p[-2]))]
    def ladder(b, a, e, wide=1.8, paint=None, gap=1.5, **k):
        a, e = V(*a), V(*e); M = along(a, e); s = M[:3, 1] * wide / 2; n = max(2, int(np.linalg.norm(e - a) / gap)); b.rods([(a + m * s, e + m * s) for m in (1, -1)], .16, paint, **k); b.rods([(a + (e - a) * (i + .5) / n - s, a + (e - a) * (i + .5) / n + s) for i in range(n)], .13, paint, 3, **k)
    def railing(b, path, high=3., gap=5., paint=None, r=.16, **k):
        """Posts and two rails along a path of (x, y, z)."""
        p = np.array(path, float); n = [max(1, round(math.dist(a, e) / gap)) for a, e in zip(p, p[1:])]; b.rods([(q, q + (0, 0, high)) for a, e, n in zip(p, p[1:], n) for q in a + (e - a) * np.linspace(0, 1, n + 1)[:, None]] + [(a + (0, 0, h), e + (0, 0, h)) for a, e in zip(p, p[1:]) for h in (high, high * .5)], r, paint, **k)
    def fence(b, path, high, gap=8., paint=None, r=.28):
        """Posts, a rail, and between them wire that one sees through."""
        p = np.array(path, float); posts = []
        for a, e in zip(p, p[1:]):
            long = np.linalg.norm(e - a); posts += list(a + (e - a) * np.linspace(0, 1, max(1, round(long / gap)) + 1)[:, None]); b.rod(a + (0, 0, high), e + (0, 0, high), r * .7, paint)
            at = v_lean(b.lean, np.array([[a, e], [a + (0, 0, high), e + (0, 0, high)]])); b.wires.append((b.part, at, upright(at), np.array([[(0, 0), (long, 0)], [(0, high), (long, high)]]) / WIRE))
        b.rods([(q, q + (0, 0, high + .4)) for q in np.unique(np.round(posts, 2), axis=0)], r, paint)
    def vent(b, at, size=(4, 3, 2.2), turn=0, paint=None, **k):
        """A box on a roof with slats on all sides and a lid."""
        x, y, h = V(*size) / (2, 2, 1); coat = b.painter(paint)
        def slats(c): coat(c); on = band(.35, h - .45, c.c + h / 2, .05) * (np.abs(c.LN[:, 2]) < .5) * step(.3, .5, np.minimum(np.abs(np.abs(c.a) - x) + 9 * (np.abs(c.LN[:, 0]) > .5), np.abs(np.abs(c.b) - y) + 9 * (np.abs(c.LN[:, 1]) > .5))); c.lay(on * (.35 + .4 * ridges(c.c, .7)), DARK)
        M = put(at, turned(('z', turn))); b.box((-x, x), (-y, y), (-.5, h), slats, at=[M], **k); b.box((-x - .25, x + .25), (-y - .25, y + .25), (h, h + .4), paint, at=[M], w=.15, **k)
    def fan(b, at, r, part=None, paint=None, blades=4, high=1.6):
        """An air fan that looks up. part: the game's name of the blades, if they turn."""
        coat = b.painter(paint); x, y, z = at
        def drum(c): coat(c); q = np.hypot(c.b, c.c); inside = step(r - .1, r - .35, q); c.lay(inside, DARK * .8); c.lies -= inside
        b.round([(-.5, r + .3), (high, r + .3), (high, r - .25), (.3, r - .3), (.3, 0)], put(at, UP), drum, 16, w=.15); held = b.part, b.lean
        if part: b.on(part, lean=b.lean)
        for i in range(blades): b.box((.3, r * .86), (-r * .2, r * .2), (-.07, .07), lambda c: (c.lay(c.all, IRON * 1.5), np.subtract(c.lies, 1, out=c.lies)), at=[put((x, y, z + high * .62), turned(('x', 24), ('z', i * 360 / blades)))], w=.04, fine=.6)
        b.round([(-.3, r * .22), (.35, r * .2), (.35, 0)], put((x, y, z + high * .62), UP), IRON, 8, w=.06, fine=.5); b.on(held[0], lean=held[1])
    def sandbags(b, path, rows=3, z=0., paint=None, size=(3., 1.7, 1.05), closed=False, seed=4):
        """Rows of sandbags along a path (x, y), each row moved by half a bag."""
        g = np.random.default_rng(seed); P = flatly(path); P = np.r_[P, P[:1]] if closed else P; long = np.linalg.norm(np.diff(P, axis=0), axis=1); s = np.r_[0, np.cumsum(long)]; l, d, h = size; places = []
        for row in range(rows):
            n = int((s[-1] - (row % 2) * l / 2) / l + .3)
            for i in range(n): t = (i + .5 + .5 * (row % 2)) * l; k = min(np.searchsorted(s, t, 'right') - 1, len(long) - 1); u = (P[k + 1] - P[k]) / long[k]; x, y = P[k] + u * (t - s[k]) + g.uniform(-.12, .12, 2); places.append(put((x, y, z + (row + .5) * h * .9), turned(('x', g.uniform(-4, 4)), ('z', math.degrees(math.atan2(u[1], u[0])) + g.uniform(-7, 7)))))
        ring = lambda x, k: [(x * l, d / 2 * k * math.cos(a), h * .56 * k * math.sin(a)) for a in np.radians((15, 90, 165, 195, 270, 345))]; net = np.array([ring(x, k) for x, k in ((-.5, .4), (-.41, .86), (0, 1), (.41, .86), (.5, .4))]); bag = soft(net, True)
        def cloth_(c): (b.painter(paint) if paint is not None else lambda c: c.lay(c.all, SAND_BAG))(c); c.col = c.col * (.9 + .2 * cloud(c.L, .7, 5, 2) - .25 * step(.42, .5, np.abs(c.a) / l))[:, None]
        for k in range(min(3, len(places))): b.add(bag + [face(net[0][::-1], V(-1., 0, 0)), face(net[-1], V(1., 0, 0))], lambda c, k=k: (cloth_(c), np.multiply(c.col, (.93, 1., 1.07)[k], out=c.col)), places[k::3], fine=.7)
    def crate(b, at, size=(3, 3, 3), turn=0, paint=None, **k):
        """Planks with a frame, standing at `at`."""
        x, y, h = size
        def skin(c): planks(WOOD if paint is None else paint)(c); q = [np.abs(c.a) - x / 2, np.abs(c.b) - y / 2, np.abs(c.c) - h / 2]; n = np.abs(c.LN).argmax(1); e = np.min([np.where(n == i, -9., q[i]) * -1 * np.where(n == i, -1, 1) for i in range(3)], 0); c.col = c.col * (1 + .16 * step(.55, .45, e) - .3 * np.exp(-((e - .55) / .1) ** 2))[:, None]
        b.box((-x / 2, x / 2), (-y / 2, y / 2), (0, h), skin, at=[put(at, turned(('z', turn)))], w=.15, **k)
    def canopy(b, corners, sag=1., paint=None, poles=True, hem=.8, n=7, r=.22, **k):
        """Cloth over poles: four corners (x, y, z) against the clock. hem: how far it hangs over its edges."""
        a, e, f, g = (V(*q) for q in corners); u, v = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, n), indexing='ij'); u, v = u[..., None], v[..., None]; net = (a * (1 - v) + e * v) * (1 - u) + (g * (1 - v) + f * v) * u - V(0, 0, 1) * sag * 4 * (u * (1 - u) + v * (1 - v)) / 2
        b.add(sheet_up(net), paint if paint is not None else CANVAS, **k); edge = np.concatenate([net[0], net[1:, -1], net[-1, -2::-1], net[-2:0:-1, 0], net[:1, 0]]); mid = net.mean((0, 1)); out = unit((edge - mid) * (1, 1, 0)); g_ = np.random.default_rng(2); b.add([grid(np.stack([edge, edge + out * .15 - V(0, 0, 1) * hem * g_.uniform(.6, 1.1, len(edge))[:, None]]), np.stack([out, out]))], paint if paint is not None else CANVAS, **k)
        if poles: [b.rod((q[0], q[1], -.5), q + (0, 0, .5), r, WOOD * .8) for q in map(lambda q: V(*q), corners)]
    def mast(b, at, high, r=.25, paint=None, arms=(), ball=True, **k):
        """A pole that gets thinner. arms: (height, length, degrees), cross bars."""
        x, y, z = at; b.tube([(x, y, z - .5), (x, y, z + high * .5), (x, y, z + high)], [r, r * .85, r * .6], paint if paint is not None else IRON * 1.5, 6, **{'fine': .4, **k}); [b.rod(V(x, y, z + h) - V(math.cos(math.radians(t)), math.sin(math.radians(t)), 0) * l / 2, V(x, y, z + h) + V(math.cos(math.radians(t)), math.sin(math.radians(t)), 0) * l / 2, r * .5, paint, **k) for h, l, t in arms]
        if ball: b.round([(0, 0), (r * .5, r * 1.3), (r * 1.6, r * 1.3), (r * 2.2, 0)], put((x, y, z + high), UP), paint if paint is not None else IRON * 1.5, 8, w=0, fine=.4)
    def dish(b, at, r, turn=0, pitch=35, deep=.3, paint=None, back=None, cols=22, horn=True):
        """A dish whose middle lies at `at` and which looks turn degrees to the left and pitch up. Its foot is yours."""
        M = put(at, turned(('y', -pitch), ('z', turn))); s = np.linspace(0, 1, 6); bowl = [(deep * r * t * t, r * t) for t in s]; b.round([(x + .02, q) for x, q in bowl[::-1]], M, paint, cols, w=0); b.round([(-.55, 0), (-.5, .6)] + [(x - .35, q) for x, q in bowl[1:]] + [(deep * r + .05, r)], M, back if back is not None else paint, cols, w=0, fine=.5)
        if horn: f = r * .8; tip = move(M, V(f, 0, 0)[None])[0]; [b.rod(move(M, V(deep * r * .6, r * .78 * math.cos(a), r * .78 * math.sin(a))[None])[0], tip, .13, IRON, 3) for a in np.radians((90, 210, 330))]; b.round([(f - .9, .25), (f - .5, .6), (f + .5, .5), (f + .5, 0)], M, IRON, 8, w=.08, fine=.5)
    def flag(b, bones, high, paint=None, n=13, wave=.5):
        """Cloth that the game's bones wave, one behind the other from the pole on. bones: {name: where it lies at rest}, and in the end None: where the cloth ends. The first names the part, the others are hidden."""
        names, at = [k for k in bones if k], [V(*p) for p in bones.values()]; x = np.r_[0, np.cumsum([np.linalg.norm(q - p) for p, q in zip(at, at[1:])])]; s = np.linspace(0, x[-1], n); mid = np.stack([np.interp(s, x, [p[k] for p in at]) for k in range(3)], -1); out = unit(np.cross(at[-1] - at[0], (0, 0, 1))); mid = mid + out * (wave * np.sin(s / x[-1] * 7) * s / x[-1])[:, None]
        net = np.stack([mid + V(0, 0, 1) * h for h in np.linspace(-high / 2, high / 2, 4)]); hold = np.stack([np.interp(s, [(x[i] + x[i + 1]) / 2 for i in range(len(names))], np.eye(len(names))[k]) for k in range(len(names))], -1); held = b.part; b.on(names[0]); b.add(both := [Sheet(*(lambda g: (g.at, g.normal * m, g.flat, g.tri, g.edge))(grid(net, men.normals(net, False)))) for m in (1, -1)], paint if paint is not None else army); b.on(held); b.without += names[1:]
        b.cloths.append((names, at[:-1], [(sh, np.tile(hold, (4, 1))) for sh in both]))

    # ---- what is broken
    def heap(b, at, r, high, paint=None, seed=1, n=16, **k):
        """A low mound of rubble, earth or sand. r: one number, or (along x, along y)."""
        g = np.random.default_rng(seed); rx, ry = np.broadcast_to(r, 2); a = np.arange(n) * 2 * np.pi / n; rows = [(1.05, -.6), (1, .0), (.8, .3), (.5, .72), (.2, .95), (0., 1.)]; net = np.array([[(at[0] + math.cos(t) * q * rx * w, at[1] + math.sin(t) * q * ry * w, at[2] + h * high * e) for t, w, e in zip(a, g.uniform(.8, 1.1, n) if 0 < i < 5 else np.full(n, 1.), g.uniform(.75, 1.2, n) if 1 < i < 4 else np.full(n, 1.))] for i, (q, h) in enumerate(rows)]); b.add(soft(net, True), paint, **k)
    def chunks(b, at, r, n, size=(1.2, 3.2), paint=None, seed=2, high=0., **k):
        """Broken pieces of wall strewn round `at`, most of them near it; high: how high the heap is on which they lie."""
        g = np.random.default_rng(seed); rx, ry = np.broadcast_to(r, 2); places = [[], [], []]
        for i in range(n): q, t, s = g.uniform(0, 1) ** .7, g.uniform(0, 2 * np.pi), g.uniform(*size); M = put((at[0] + rx * q * math.cos(t), at[1] + ry * q * math.sin(t), at[2] + high * (1 - q) + .15 * s), turned(('x', g.uniform(-40, 40)), ('y', g.uniform(-40, 40)), ('z', g.uniform(0, 360)))); M[:3, :3] *= s; places[i % 3].append(M)
        for i, q in enumerate(places):
            if q: o = ragged(0, 0, (.55, .42), seed + i, 6, .4); b.add(solid([np.c_[o * k_, np.full(6, z)] for z, k_ in ((-.24, .9), (.24, 1))], 0), paint, q, **{'fine': 1.6, **k})
    def bent(b, at, n=4, long=3., seed=3, paint=None):
        """Bent steel that sticks out of broken concrete at these places."""
        g = np.random.default_rng(seed)
        for p in at:
            for _ in range(n): d = unit(V(*g.uniform(-1, 1, 2), g.uniform(-.2, 1))); q = V(*p) + V(*g.uniform(-.8, .8, 2), 0); l = long * g.uniform(.5, 1); b.tube([q, q + d * l * .6, q + d * l + V(0, 0, -.35 * l * g.uniform(0, 1))], .12, paint if paint is not None else RUST * .8, 3, fine=.3)

    # ---- what gives way
    def sink(b, since, fold, low, high):
        """What has been built since `since` (`b.now()`, taken before) comes down, as a roof that falls in: `fold` (`folded`) says by how much at each place what lies at the height `high` or above, nothing below `low`, and between them its share. So a house keeps its edges, its strip of colour and what stands on its roof, but sunken: that is how one knows a ruin from above.
        Large pieces are cut where they bend; small ones on the roof stay stiff and lean as it does."""
        f, sides = fold; part = lambda z: np.clip((z - low) / (high - low), 0, 1); pieces = []
        def give(sh, M):
            P = v_lean(M, sh.at); N = np.asarray(sh.normal, float) @ M[:3, :3].T; flat, tri = sh.flat, sh.tri
            for far in [lambda q: q[:, 2] - low, lambda q: q[:, 2] - high] + [lambda q, a=a, n=n: (q[:, :2] - a) @ n for a, n in sides]: (P, N, flat), tri = parted((P, N, flat), tri, far(P))
            if not len(tri): return sh
            mid = P[tri].mean(1); _, slope, which = f(mid); inside = (mid[:, 2] > low) & (mid[:, 2] < high); key = np.repeat(which * 3 + inside + 2 * (mid[:, 2] >= high), 3); both = np.stack([tri.ravel(), key], 1); use, first, new = np.unique(both, axis=0, return_index=True, return_inverse=True); own = use[:, 0]; P, N, flat = P[own], N[own], flat[own]
            g, w = slope[first // 3], part(P[:, 2]); down = f(P)[0]; up = N[:, 2] / np.maximum(1 - down * inside[first // 3] / (high - low), .15); on = mid[first // 3, 2] > low; N = unit(np.c_[N[:, :2] + g * (w * up * on)[:, None], np.where(on, up, N[:, 2])]); back = np.linalg.inv(M); return Sheet(v_lean(back, P - np.c_[0 * P[:, :2], down * w]), N @ M[:3, :3], flat, new.reshape(-1, 3), sh.edge)
        for p in b.pieces[since[0]:]:
            stay = []
            for M in p.places:
                P = np.concatenate([v_lean(M, sh.at) for sh in p.sheets]); lo, hi = P.min(0), P.max(0); m = (lo + hi) / 2
                if hi[2] <= low or f(P)[0].max() < .02: stay.append(M); continue
                if lo[2] > high - 1.6 and max(hi[:2] - lo[:2]) < 10:
                    down, g, _ = f(m[None]); n = unit(V(*g[0], 1)); x = unit(V(1, 0, 0) - n * n[0]); foot = V(*m[:2], high); stay.append(put(foot - V(0, 0, down[0]), np.stack([x, np.cross(n, x), n], 1)) @ put(-foot) @ M); continue
                new = copy.copy(p); new.places, new.sheets = [M], [give(sh, M) for sh in p.sheets]; pieces.append(new)
            if stay: p.places = stay; pieces.append(p)
        b.pieces[since[0]:] = pieces; b.cast[since[1]:] = [[give(sh, np.eye(4)) for sh in body] for body in b.cast[since[1]:]]
    def now(b): return len(b.pieces), len(b.cast)
    def crumpled(b, path, high, paint=None, gap=5.5, low=.35, seed=1, r=.26, least=.5, swing=.8, most=2., gone=()):
        """A fence that a blast has gone over: each post leans another way, the wire sags between them, here and there it lies nearly flat. high: as it was; least: how much of that is left at the lowest places; swing: how far it leans, in parts of its height, to its left side (walking along the path) no more than `most` units; gone: pieces (their numbers along the path) that are torn out."""
        g = np.random.default_rng(seed); p = flatly(path); foot, out, far = [], [], 0.
        for a, e in zip(p, p[1:]): n = max(1, round(math.dist(a, e) / gap)); d = unit(e - a); foot += [a + (e - a) * i / n for i in range(n)]; out += [V(-d[1], d[0])] * n
        foot.append(p[-1]); out.append(out[-1]); foot, out = np.array(foot), np.array(out); n = len(foot); up = np.clip(g.uniform(least, 1.12, n), 0, 1); up[[0, -1]] = np.maximum(up[[0, -1]], .85); way = np.cumsum(g.uniform(-1, 1, n)); way = (way - way.mean()) * .5 + g.uniform(-.5, .9, n); lean = np.clip(np.clip(way, -1, 1) * swing * high * (1.3 - up), None, most); foot, top = np.c_[foot, np.full(n, low)], np.c_[foot + out * lean[:, None], low + high * up]; x = np.r_[0, np.cumsum(np.linalg.norm(np.diff(foot, axis=0), axis=1))]; nets = []
        for i in range(n - 1):
            if i in gone: continue
            at = v_lean(b.lean, np.array([[foot[i], foot[i + 1]], [top[i], top[i + 1]]])); nets.append((at, upright(at), np.array([[(x[i], 0), (x[i + 1], 0)], [(x[i], high), (x[i + 1], high)]]) / WIRE)); b.rod(top[i], top[i + 1], r * .7, paint, 3)
        b.wires.append((b.part, *(np.stack(q) for q in zip(*nets)))); b.rods([(foot[i], top[i] + (0, 0, .3)) for i in range(0, n, 2)], r, paint)
    def breastwork(b, path, rows=3, z=0., high=1.25, long=2.5, thick=2.6, lean=.22, paint=None, seed=3, sag=(), **k):
        """A wall of sandbags that stands free, its courses full and their joints offset, with a flat top: each straight side is one body, bulging where a bag is, its joints painted. path: the middle of its foot, its outer side to the right. lean: so much further in each course lies, on all sides. sag: (x, y, radius, how far down) where it has been blown apart."""
        P = flatly(path); base = SAND_BAG if paint is None else paint
        for i, (A, E) in enumerate(zip(P, P[1:])):
            d = unit(E - A); first, last = i > 0, i < len(P) - 2; A, E = A - d * thick * .5 * first, E + d * thick * .5 * last; whole = np.linalg.norm(E - A); n = max(2, round(whole / long)); long_ = whole / n; h = np.linspace(0, whole, 4 * n + 1); g = np.random.default_rng(seed + i)
            bulge = lambda r: .26 * np.abs(np.sin((h / long_ + r / 2) * np.pi)) ** .6 * g.uniform(.7, 1.2); ends = lambda r: np.clip(h, lean * r * 1.4, whole - lean * r * 1.4); half = thick / 2; rings = []
            for r in range(rows): rings += [(r, r * high + (.0 if r else -1.), half - lean * r - .2, 0), (r, (r + .5) * high, half - lean * r, 1)]
            rings.append((rows - 1, rows * high - .18, half - lean * (rows - 1) - .3, 1)); crown = rows * high + .42 * bulge(rows - 1); net = [np.c_[ends(r), -(q + k_ * bulge(r)), np.full(len(h), u)] for r, u, q, k_ in rings] + [np.c_[ends(rows), 0 * h - half * .35, crown + .05], np.c_[ends(rows), 0 * h + half * .35, crown + .05]] + [np.c_[ends(r), q + k_ * bulge(r), np.full(len(h), u)] for r, u, q, k_ in rings[::-1]]; net = np.array(net); M = put((*A, z), np.stack([V(*d, 0), V(-d[1], d[0], 0), V(0, 0, 1)], 1))
            for x, y, rad, down in sag: W = v_lean(M, net); k_ = step(rad, rad * .35, np.hypot(W[..., 0] - x, W[..., 1] - y) + .8 * np.sin(net[..., 0] * 2.1)); net[..., 2] = np.minimum(net[..., 2], net[..., 2] * (1 - k_) + np.minimum(net[..., 2], rows * high - down) * k_)
            def skin(c, n=n, L=long_, whole=whole):
                end = np.abs(c.LN[:, 0]) > .8; top = (c.LN[:, 2] > .72) & (c.c > high * .8); r = np.where(top, rows - 1, np.clip(np.floor(c.c / high), 0, rows - 1)); q = np.where(end, c.b / L + .5 * r + .5, c.a / L + r / 2); who = np.floor(q); u = (q - who - .5) * 2; v = np.where(top, c.b / (thick / 2 - lean * rows), np.clip((c.c / high - r - .5) * 2, -1, 1)); tone = men.noise(np.c_[who * 1., r, np.full(len(r), i)], 1.37, seed)
                far = (np.abs(u) ** 2.5 + np.abs(np.where(top, v * .9, v + .26 * u * u - .08)) ** 2.5) ** (1 / 2.5); joint = step(.74, 1.08, far); c.lay(c.all, base, .95); c.col = c.col * ((.80 + .34 * tone) * (1 + .20 * top + .10 * np.where(top, 0, v)) * (1 - .78 * joint))[:, None]; c.bare = c.all * .7; c.lies += .4 * top; c.edge = c.edge * 0 + 9
            sheet = soft(net)[0]; caps = [face(q if area(q) @ w > 0 else q[::-1], w) for q, w in ((net[:, 0], V(-1., 0, 0)), (net[:, -1], V(1., 0, 0)))]; b.add([sheet, *caps], skin, M, **{'fine': 1.1, **k}); b.casts([A + (-d[1] * s * (thick / 2 - .3) + d[0] * t, d[0] * s * (thick / 2 - .3) + d[1] * t) for s, t in ((-1, 0), (-1, whole), (1, whole), (1, 0))], (z - .5, z + rows * high - .2))
    def trampled(b, path, high, stands, paint=None, seed=1, gap=3.2, low=(.06, .3), r=.26, gone=(), posts=11., most=2.2):
        """A fence that a blast has laid low: the wire hangs in a tangle between leaning posts, falls over and rolls up at its own foot. stands: (way along the path, half so wide, share of its height) where a piece of it still stands; low: as high it is elsewhere, least and most. gone: (from, to) along the path, where nothing is left. most: so far it leans out at most."""
        g = np.random.default_rng(seed); P = flatly(path); long = np.linalg.norm(np.diff(P, axis=0), axis=1); s = np.r_[0, np.cumsum(long)]; d = unit(np.diff(P, axis=0)); t = np.unique(np.concatenate([np.linspace(a, e, max(1, round((e - a) / gap)) + 1) for a, e in zip(s, s[1:])])); n = len(t)
        def spot(x): k = min(np.searchsorted(s, x, 'right') - 1, len(d) - 1); return P[k] + d[k] * (x - s[k]), V(-d[k][1], d[k][0])
        soft_ = lambda: np.convolve(np.pad(g.uniform(-1, 1, n), 1, 'edge'), (.25, .5, .25), 'valid') * 1.5; up = low[0] + (low[1] - low[0]) * g.uniform(0, 1, n)
        for x, w, much in stands: up = np.maximum(up, much * step(1.5, .7, np.abs(t - x) / w) * g.uniform(.86, 1., n))
        lean, side = np.clip(soft_() * most, -most, most), np.where(np.cumsum(g.uniform(-1, 1, n)) > 0, 1., -1.); rows = []
        for i in range(n): p, o = spot(t[i]); h = up[i] * high; rest = (1 - up[i]) * high; f = lambda y, z: np.r_[p + o * y, z]; a, m = lean[i] * (.4 + .6 * up[i]), side[i]; rows.append([f(0, .1), f(a, h), f(a + m * min(.24 * rest, 2.3) * g.uniform(.6, 1.2), h * g.uniform(.45, .8) + .2), f(a * .5 - m * min(.16 * rest, 1.6) * g.uniform(.4, 1.2), .25 + .5 * g.uniform(0, 1) * min(h, 2.))])
        rows = np.array(rows); nets = []
        for i in range(n - 1):
            mid = (t[i] + t[i + 1]) / 2
            if any(a < mid < e for a, e in gone): continue
            for k in range(3 if min(up[i], up[i + 1]) < .8 else 1): q = np.array([[rows[i, k], rows[i + 1, k]], [rows[i, k + 1], rows[i + 1, k + 1]]]); v = V(0, .5, .78, 1.)[[k, k + 1]] * high * 1.1; q = v_lean(b.lean, q); nets.append((q, upright(q), np.array([[(t[i], v[0]), (t[i + 1], v[0])], [(t[i], v[1]), (t[i + 1], v[1])]]) / WIRE))
        b.wires.append((b.part, *(np.stack(q) for q in zip(*nets)))); ends = []
        for x in np.linspace(0, s[-1], max(2, round(s[-1] / posts)) + 1):
            if any(a < x < e for a, e in gone): continue
            i = np.abs(t - x).argmin(); p, o = spot(x); h = np.clip(up[i] * 1.5 + g.uniform(.1, .45), .2, 1.); k = spot(min(x + 1, s[-1]))[0] - spot(max(x - 1, 0))[0]; far = .95 * high * math.sqrt(1 - h * h); out = min(most, .7 * far); ends.append(((*p, -.3), (*(p + o * out * np.sign(lean[i] + 1e-6) + unit(k) * g.choice((-1, 1)) * math.sqrt(far * far - out * out)), .35 + high * h)))
        b.rods(ends, r, paint, 5)
    def bagwall(b, path, rows=3, z=0., high=1.2, thick=3.5, lean=.3, long=(1.7, 3.3), paint=None, seed=3, sag=(), loose=0, **k):
        """Sandbags that have lain for long: each sags and is pressed into its neighbours, no two are as wide, and the joints of a course go up and down; a few lie across on top (loose: how many). path: the middle of its foot, its outer side to the right. sag: (x, y, radius, how far down) where it has been blown apart. Its body is in `shadow`."""
        P = flatly(path); base = SAND_BAG if paint is None else paint; half = thick / 2; tops = []
        for i, (A, E) in enumerate(zip(P, P[1:])):
            d = unit(E - A); A, E = A - d * half * (i > 0), E + d * half * (i < len(P) - 2); whole = np.linalg.norm(E - A); g = np.random.default_rng(seed + 7 * i); cuts = []
            for r in range(rows + 1): c_ = np.cumsum(g.uniform(*long, int(whole / long[0]) + 3)) - g.uniform(0, long[1]); cuts.append(np.r_[-1., c_[(c_ > .9) & (c_ < whole - .9)], whole + 1.])
            tone, out, sink = g.uniform(0, 1, (rows + 1, 99)), g.uniform(-.16, .14, (rows + 1, 99)), g.uniform(0, .2, (rows + 1, 99)); phase = g.uniform(0, 6.3, rows + 2)
            def bag(r, h, cuts=cuts, whole=whole): q = cuts[r]; n = np.clip(np.searchsorted(q, h, 'right') - 1, 0, len(q) - 2); a, e = np.maximum(q[n], 0), np.minimum(q[n + 1], whole); return n, np.minimum(h - a, e - h), (h - a) / (e - a) * 2 - 1
            def joint(r, h, bag=bag, sink=sink, phase=phase):
                """The height at which the course r begins: its bags hang down in their middle, the ends of the topmost ones hang too"""
                if not r: return 0 * h - 1
                n, _, u = bag(min(r, rows - 1), h); return r * high - sink[r, n] * (u * u if r == rows else 1 - u * u) + (0 if r == rows else .12 * np.sin(h * 1.1 + phase[r]))
            def swell(r, h): n, near, u = bag(r, h); return .3 * np.clip(near / .55, 0, 1) ** .6 + out[r, n]
            h = np.unique(np.clip(np.concatenate([np.linspace(0, whole, max(2, int(whole / 1.4)))] + [c_ for c_ in cuts[:rows]]), 0, whole)); h = h[np.r_[True, np.diff(h) > .36]]; h[-1] = whole; ends = lambda q: np.clip(h, lean * q, whole - lean * q); up = joint(rows, h)
            def side(m):
                w = []
                for r in range(rows): a, e = joint(r, h), joint(r + 1, h); w += [(r, a, half - lean * r - .16), (r, a * .5 + e * .5, half - lean * r + swell(r, h))]
                return [np.c_[ends(r), m * y * np.ones(len(h)), q] for r, q, y in w + [(rows, up - .1, half - lean * (rows - 1) - .1 + .5 * swell(rows - 1, h))]]
            net = np.array(side(-1) + [np.c_[ends(rows), 0 * h, up + .06 + .2 * swell(rows - 1, h)]] + side(1)[::-1]); M = put((*A, z), np.stack([V(*d, 0), V(-d[1], d[0], 0), V(0, 0, 1)], 1))
            for x, y, rad, down in sag: W = v_lean(M, net); k_ = step(rad, rad * .35, np.hypot(W[..., 0] - x, W[..., 1] - y) + .8 * np.sin(net[..., 0] * 2.1)); net[..., 2] = np.minimum(net[..., 2], net[..., 2] * (1 - k_) + np.minimum(net[..., 2], rows * high - down) * k_)
            def skin(c, bag=bag, joint=joint, whole=whole, tone=tone, i=i):
                end = np.abs(c.LN[:, 0]) > .8; x = np.clip(np.where(end, c.b + half + 1, c.a), 0, whole); J = [joint(r, x) for r in range(rows + 1)]; r = np.clip(sum((c.c > J[q]) * 1 for q in range(1, rows)), 0, rows - 1); lo, hi = np.choose(r, J[:-1]), np.choose(r, J[1:]); top = (c.LN[:, 2] > .55) & (c.c > hi - .45)
                who, near, u = (np.choose(r, q) for q in zip(*(bag(q, x) for q in range(rows)))); level = np.where(top, 9., np.minimum(c.c - np.maximum(lo, 0), hi - c.c)); v = np.clip((c.c - lo) / np.maximum(hi - lo, .3), 0, 1); far = -.28 * np.log(np.exp(-near / .28) + np.exp(-level / .28)); wrinkle = cloud(np.c_[x * 1.5 + who * 7, c.c * .8 + c.b * .8, r * 5. + i], 1., seed, 2) - .5
                c.lay(c.all, base, .95); t_ = tone[r, who]; c.col = c.col * (V(1, 1, 1) + (t_ - .5)[:, None] * V(.20, .16, .05)) * ((.84 + .22 * ((t_ * 7) % 1)) * (1 + .16 * top + .18 * np.where(top, 0, v - .5) + .22 * wrinkle) * (1 - np.where(top, .42, .52) * step(np.where(top, .26, .34), -.02, far)) * (1 - .05 * np.minimum(u * u, 1)))[:, None]; c.bare = c.all * .7; c.lies += .4 * top; c.edge = c.edge * 0 + 9
            caps = [face(q if area(q) @ w > 0 else q[::-1], w) for q, w in ((net[:, 0], V(-1., 0, 0)), (net[:, -1], V(1., 0, 0)))]; b.add([soft(net)[0], *caps], skin, M, **{'fine': 1.2, **k}); b.casts([A + (-d[1] * s * (half - .3) + d[0] * t, d[0] * s * (half - .3) + d[1] * t) for s, t in ((-1, 0), (-1, whole), (1, whole), (1, 0))], (z - .5, z + rows * high - .25))
            tops += [(A + d * x + V(-d[1], d[0]) * g.uniform(-.35, .35), math.degrees(math.atan2(d[1], d[0])) + g.uniform(-16, 16)) for x in (np.arange(int(round(loose * whole / 60))) + g.uniform(.2, .8)) * 60 / max(loose, 1) if 1.5 < x < whole - 1.5]
        spots = [put((*p, z + rows * high + .3 - next((.9 * q[3] for q in sag if np.hypot(*(p - q[:2])) < q[2]), 0)), turned(('x', 3), ('z', a))) for p, a in tops]; b.sandbag(spots, base)
    def sandbag(b, places, paint=None, size=(3., 2.1, .8), **k):
        """One bag that lies by itself, at each of `places` (matrices, its middle): flat below, hanging at its ends."""
        l, w, h = size; ring = lambda x, m, e, sag: [(x * l, w / 2 * m * math.cos(a), h / 2 * e * math.copysign(abs(math.sin(a)) ** .7, math.sin(a)) - sag) for a in np.radians((15, 60, 120, 165, 200, 270, 340))]; net = np.array([ring(x, m, e, q) for x, m, e, q in ((-.5, .6, .35, .12), (-.4, .96, .85, .03), (-.1, 1, 1, .02), (.2, .97, .9, .05), (.42, .92, .8, .05), (.5, .55, .3, .14))]); base = SAND_BAG if paint is None else paint
        if places: b.add(soft(net, True) + [face(net[0][::-1], V(-1., 0, 0)), face(net[-1], V(1., 0, 0))], lambda c: (c.lay(c.all, base, .95), np.multiply(c.col, ((.94 + .3 * (cloud(c.L * V(.5, 2, 1), 1.1, 5, 2) - .5)) * (1 - .3 * step(.41, .5, np.abs(c.a) / l)))[:, None], out=c.col), setattr(c, 'bare', c.all * .7)), places, **{'fine': 1.1, **k})
    def litter(b, at, r, n, size=(1.1, 2.8), tones=(CONCRETE * .8, IRON, SOOT), seed=2, flat=35., thick=.4, free=None, **k):
        """Small broken pieces strewn on the ground, 10 triangles each, where `chunks` are 20. r: one number, or (along x, along y). tones: their colours by turns. flat: how steeply they lie. free: f(x, y), true where none may lie."""
        g = np.random.default_rng(seed); rx, ry = np.broadcast_to(r, 2); places = [[] for _ in tones]
        for i in range(n):
            q, t, s = g.uniform(0, 1) ** .6, g.uniform(0, 2 * np.pi), g.uniform(*size); x, y = at[0] + rx * q * math.cos(t), at[1] + ry * q * math.sin(t); M = put((x, y, at[2] + .1 * s), turned(('x', g.uniform(-flat, flat)), ('y', g.uniform(-flat, flat)), ('z', g.uniform(0, 360)))); M[:3, :3] *= s * V(1, g.uniform(.5, 1), 1)
            if free is None or not free(x, y): places[i % len(tones)].append(M)
        for i, (q, tone) in enumerate(zip(places, tones)):
            if q: g = np.random.default_rng(seed + i); a = (np.arange(4) + .5 + g.uniform(-.18, .18, 4)) * np.pi / 2; ring = np.c_[np.cos(a) * .66, np.sin(a) * .5] * g.uniform(.72, 1, 4)[:, None]; o = np.r_[np.c_[ring * .86, 0 * a + thick / 2], np.c_[ring * 1.08, 0 * a - thick / 2]]; out = unit(np.c_[ring, 0 * a]); j = np.arange(4); m = (j + 1) % 4; b.add([Sheet(o, np.r_[unit(out * .35 + (0, 0, 1)), unit(out + (0, 0, .05))], np.r_[ring * .86, ring * 1.08 + unit(ring) * thick], np.r_[[(0, 1, 2), (0, 2, 3)], np.c_[j, 4 + j, 4 + m], np.c_[j, 4 + m, m]])], lambda c, tone=tone, i=i: (c.lay(c.all, tone, .9), np.multiply(c.col, (.84 + .34 * cloud(c.L, 2.6, seed + i, 2))[:, None], out=c.col), np.subtract(c.lies, .5, out=c.lies), setattr(c, 'bare', c.all * .7)), q, **{'fine': 1.3, **k})

def parted(corners, tri, far):
    """Triangles cut along the line where `far`, a number for each corner, is 0. corners: arrays with a row for each corner; those of the new ones lie between."""
    far = np.where(np.abs(far) < 1e-3, 0, far); s = np.sign(far)[tri]; cut = (s.max(1) > 0) & (s.min(1) < 0)
    if not cut.any(): return corners, tri
    new, known, out, n = [], {}, [], len(far)
    def at(i, j):
        k = (min(i, j), max(i, j))
        if k not in known: known[k] = n + len(new); t = far[k[0]] / (far[k[0]] - far[k[1]]); new.append([q[k[0]] * (1 - t) + q[k[1]] * t for q in corners])
        return known[k]
    for t in tri[cut]:
        for side in (1, -1):
            ring = []
            for i, j in zip(t, np.roll(t, -1)):
                if far[i] * side >= 0: ring.append(i)
                if far[i] * far[j] < 0: ring.append(at(i, j))
            out += [(ring[0], ring[k], ring[k + 1]) for k in range(1, len(ring) - 1)]
    return tuple(np.concatenate([q, np.array(r)]) for q, r in zip(corners, zip(*new))), np.r_[tri[~cut], np.array(out)]
def folded(corners, tri):
    """For `Building.sink`: corners (x, y, how far it comes down there) of a plan, and triangles between them, each three numbers of corners: a roof that has broken along their sides. What lies beside them goes with the nearest edge."""
    P = np.array(corners, float); planes = np.array([np.linalg.solve(np.c_[P[list(t), :2], np.ones(3)], np.c_[P[list(t), 2], np.eye(3)]) for t in tri]); lo, hi = P[:, :2].min(0), P[:, :2].max(0); sides = {}          # planes: for each triangle and number of a corner what it takes to get the height, and the share of each corner
    for t in tri:
        for i, j in zip(t, (*t[1:], t[0])): sides.setdefault((min(i, j), max(i, j)), []).append(t)
    def f(at): xy = np.asarray(at)[:, :2]; q = np.clip(xy, lo, hi); all_ = np.einsum('nk,tkj->ntj', np.c_[q, np.ones(len(q))], planes); which = all_[..., 1:].min(-1).argmax(1); return all_[np.arange(len(q)), which, 0], planes[which, :2, 0] * (np.abs(q - xy) < 1e-6), which
    return f, [(P[i, :2], unit(V(P[j, 1] - P[i, 1], P[i, 0] - P[j, 0]))) for (i, j), q in sides.items() if len(q) > 1]

def v_lean(M, P): return P @ M[:3, :3].T + M[:3, 3]
def upright(at):
    """Where the wire of a fence looks, which hangs between two corners at its foot and two above, (2, 2, 3): to its side, also where it leans or has been laid flat. Wire that looks up is lit as a roof, and snow lies on it as a white curtain"""
    return np.broadcast_to(unit(unit(np.cross(at[:1, 1:] - at[:1, :1], V(0, 0, 1))) + (0, 0, .2)), at.shape)


# ---------------------------------------------------------------- paint
def ridges(q, pitch): return .5 + .5 * np.cos(q * 2 * np.pi / pitch)     # 0 to 1 and back, each `pitch` units
def joints(c, *grids, dark=.28, wide=.16):
    """Narrow joints, one each so many units: (distance, its place on the surface: c.t, c.s or any other, where one of them lies)"""
    for gap, way, at in grids: d = np.abs((way - at + gap / 2) % gap - gap / 2); c.col = c.col * (1 - dark * np.exp(-(d / wide) ** 2))[:, None]
def streaks(c, top, amount=.25, colour=rgb(96, 84, 64), long=6., seed=3):
    """Stains that run down a wall from the height `top`."""
    n = cloud(np.c_[c.t * .9, c.z * .07, c.t * 0], 1., seed, 2); below = top - c.z; c.lay(amount * (np.abs(c.N[:, 2]) < .5) * step(.45, .72, n) * step(-.1, .4, below) * np.exp(-np.maximum(below, 0) / long), colour)
def blotch(c, light, dark, size=.09, seed=3, k=.6): c.col = mix(mix(c.col, c.col * light, k * step(.5, .66, cloud(c.P, size, seed, 2))), c.col * dark, k * step(.52, .68, cloud(c.P, size * 1.3, seed + 7, 2)))
def concrete(base=CONCRETE, gap=(9, 6), top=None, seed=3, stain=.3):
    """Calm grey or sand with large soft fields and the joints of its boards. top: where rain stains begin to run down."""
    def paint(c): c.lay(c.all, base, .85); blotch(c, 1.07, .92, seed=seed); gap and joints(c, (gap[0], c.t, 0), (gap[1], c.s, 0)); top is not None and streaks(c, top, stain, seed=seed)
    return paint
def plaster(base=PLASTER, seed=3, top=None, stain=.35): return lambda c: (c.lay(c.all, base, .9), blotch(c, 1.06, .93, .07, seed), streaks(c, top, stain, seed=seed) if top is not None else None)
def clay(base=CLAY, seed=3, top=None):
    """Smeared by hand, paler where it has dried, its foot washed out."""
    return lambda c: (c.lay(c.all, base, .95), blotch(c, 1.1, .88, .12, seed), blotch(c, 1.04, .96, .5, seed + 3), c.lay(.35 * step(3.5, 0, c.z + 2 * (cloud(c.P, .4, seed, 2) - .5)) * (c.N[:, 2] < .5), base * .72), streaks(c, top, .3, base * .6, seed=seed) if top is not None else None)
def metal(base=IRON, seed=3, rust=.0): return lambda c: (c.lay(c.all, base, .6), blotch(c, 1.07, .93, .12, seed), c.lay(rust * step(.55, .75, cloud(c.P, .35, seed + 5, 3)), RUST))
def corrugated(base=IRON * 1.4, pitch=1.4, upright=True, seed=3, rust=.25):
    """Sheet with waves; upright: they run up the surface. A wave has to be wider than one unit, or it flickers from afar."""
    return lambda c: (metal(base, seed, rust)(c), np.multiply(c.col, (.88 + .2 * ridges(c.t if upright else c.s, pitch))[:, None], out=c.col), joints(c, (8, c.s if upright else c.t, 2), dark=.2))
def tiles(base=TILE, pitch=1.6, row=1.9, seed=3):
    """Round tiles in rows that run down a slope."""
    return lambda c: (c.lay(c.all, base, .7), blotch(c, 1.12, .88, .12, seed), np.multiply(c.col, (.80 + .32 * ridges(c.t, pitch))[:, None], out=c.col), joints(c, (row, c.s, 0), dark=.18, wide=.2))
def bricks(base=rgb(158, 104, 78), size=(3., 1.3), seed=3):
    def paint(c): row = np.floor(c.s / size[1]); q = np.c_[np.floor(c.t / size[0] + .5 * (row % 2)), row, row * 0]; c.lay(c.all, base, .9); c.col = c.col * (.9 + .2 * men.noise(q * 1., 1.37, seed))[:, None]; joints(c, (size[1], c.s, 0), (size[0], c.t + size[0] / 2 * (row % 2), 0), dark=.22)
    return paint
def planks(base=WOOD, wide=1.1, seed=3, level=True):
    def paint(c): q = c.s if level else c.t; c.lay(c.all, base, .9); c.col = c.col * (.9 + .2 * men.noise(np.c_[np.floor(q / wide), q * 0, q * 0] * 1., 1.7, seed))[:, None]; joints(c, (wide, q, 0), dark=.3)
    return paint
def boarding(base=WOOD, wide=2., seed=3, seam=.5, grain=.1):
    """Upright planks, no two as wide, with thin dark seams, a light edge beside each, and grain that runs up them."""
    def paint(c):
        at = lambda n: (n + .8 * (chance(n, seed=seed) - .5)) * wide; n = np.floor(c.t / wide); q = np.stack([at(n + k) for k in (-1, 0, 1, 2)]); who = n - 1 + (c.t >= q).sum(0) - 1; off = c.t - at(who); next_ = at(who + 1) - c.t; near = np.minimum(off, next_); own, deep = chance(who, seed=seed + 1), chance(np.where(off < next_, who, who + 1), seed=seed + 2)
        c.lay(c.all, base, .9); c.col = c.col * ((.93 + .14 * own) * (1 + grain * 2 * (cloud(np.c_[c.t * 1.6, c.z * .14 + who * 3.7, who * 1.9], 1., seed, 3) - .5)) * (1 - seam * (.45 + .75 * deep) * np.exp(-(near / .14) ** 2)) * (1 + .07 * np.exp(-((off - .42) / .17) ** 2)))[:, None]
    return paint
def fabric(base=CANVAS, stripe=None, wide=3.):
    """Cloth; stripe: a second colour, in stripes across."""
    return lambda c: (c.lay(c.all, base, .95), c.lay(band(.0, .5, c.t / wide % 1, .04), stripe) if stripe is not None else None, blotch(c, 1.07, .9, .2, 5))
def warning(c, mask, wide=1.6): c.lay(mask * step(.45, .55, np.abs(((c.t + c.s) / wide / 2) % 1 - .5) * 2), rgb(244, 206, 30)); c.lay(mask * step(.55, .45, np.abs(((c.t + c.s) / wide / 2) % 1 - .5) * 2), DARK)

def shining(paint, much=.3, most=7., colour=LAMP):
    """For `walls(trim=..)`: the frames of windows, up to `most` wide, take some of the light that stands in them by night."""
    def trim(c): paint(c); c.glow = c.glow + colour * (much if np.ptp(c.a) < most else 0)
    return trim
def chance(*numbers, seed=1):
    """For each stone, plate or bag with these numbers (one or two, whole) a chance of its own, 0 to 1"""
    return np.clip((men.noise(np.stack([*numbers, *[numbers[0] * 0] * (3 - len(numbers))], 1) * 1., 1.73, seed) - .5) * 1.8 + .5, 0, 1)
def splinters(c, size, seed=1, wide=.2):
    """A level field broken into crooked pieces: how near the next joint is (1 in it), and a chance for each piece"""
    q = np.c_[c.x, c.y] / size + .5 * (np.stack([men.noise(c.P * .9 / size, 1., seed + i) for i in (1, 2)], 1) - .5); cell = np.floor(q); near, next_, who = np.full(len(q), 9.), np.full(len(q), 9.), np.zeros(len(q))
    for i in (-1, 0, 1):
        for j in (-1, 0, 1): k = cell + (i, j); at = k + .5 + .7 * (np.stack([chance(*k.T, seed=seed + 11), chance(*k.T, seed=seed + 12)], 1) - .5); d = np.linalg.norm(q - at, axis=1); new = d < near; next_ = np.where(new, near, np.minimum(next_, d)); near = np.where(new, d, near); who = np.where(new, chance(*k.T, seed=seed + 13), who)
    return step(wide, 0, (next_ - near) * size / 2), who
def ash(c, far, seed=7, much=1., tones=(rgb(206, 198, 180), rgb(138, 136, 132), rgb(72, 68, 64), rgb(150, 126, 102), rgb(112, 108, 102))):
    """What has burnt and broken on the ground, painted: black cinders with a ragged edge, full of splinters. far: for each point how far from the fire it is, 0 in its middle and 1 where it ends. No dust and little snow lies there, or it would be as pale as the yard. Out: how much of it is at each point."""
    n = cloud(c.P, .16, seed, 4); wild = far + 1.3 * (n - .5) + .5 * (cloud(c.P, .7, seed + 4, 2) - .5); k = much * step(1.06, .78, wild); c.col = c.col * (1 - .5 * much * step(1.55, .95, wild))[:, None]; c.lay(.93 * k, SOOT * (.72 + 1.1 * cloud(c.P, .6, seed + 2, 3))[:, None])
    for size, part in ((.95, .34), (1.7, .16)):
        joint, who = splinters(c, size, seed + int(size * 9)); there = k * (who > 1 - part) * step(.9, .35, joint) * step(1., .75, wild); tone = np.array(tones)[np.clip((who - 1 + part) / part * len(tones), 0, len(tones) - 1).astype(int)]; c.col = mix(c.col, tone * .85, .8 * there)
    c.lies -= .9 * k; c.rough = np.where(k > .5, .95, c.rough); return k
def scorch(c, low=6., holes=(), much=1., seed=5, top=22.):
    """Soot on what stands upright: ragged tongues that go up from the ground, `low` high in the middle, and from each of `holes` (x, y, height, half its width), a window or a breach, up to the eaves, or as high as a fifth number says. The wall between them stays as it was. Each is black at its root and ends as a grey veil, drawn upwards. Out: how black it is."""
    wave, run, fine = cloud(c.P * V(1, 1, .10), .17, seed, 3), cloud(c.P * V(1, 1, .16), .8, seed + 3, 3), cloud(c.P, .7, seed + 6, 2); rough = .75 * (run - .5) + .6 * (fine - .5); k = np.clip(.45 + 2.2 * (wave - .47) - .55 * (c.z / low - 1) + rough, 0, 1)
    for i, (x, y, z, w, *end) in enumerate(holes): up = (c.z - z) / ((end[0] if end else top) - z); u = np.hypot(c.x - x, c.y - y) / (w * (1.2 + .45 * np.sin(3.1 * i + seed) * np.clip(up, 0, 1))); k = np.maximum(k, np.clip(1.5 - 1.05 * u - .7 * np.clip(up, 0, 2) + rough, 0, 1) * step(-.25, .0, up + .1 * rough))
    k = k * much; film, core = step(.08, .62, k), step(.42, .86, k); c.col = c.col * (1 - film[:, None] * V(.50, .55, .58)); c.lay(.9 * core, SOOT * (.85 + .6 * fine)[:, None]); c.team = c.team * (1 - .7 * core); c.lies -= .9 * film; c.glow = c.glow * (1 - step(.3, .6, k))[:, None]; return k


# ---------------------------------------------------------------- shade, the picture
class Sky(tank.Sky):
    """As of the vehicles, for a thing as large as a house."""
    def __init__(s, b): super().__init__(b); s.ROOM = 1000; q = s.hull.reshape(-1, 3); s.mid = (q.min(0) + q.max(0)) / 2; s.hull = s.hull - s.mid; s.SCALE = (s.ROOM - 8) / np.linalg.norm(np.ptp(q, axis=0))
    def of(s, at, normal, turns, n=90, low=-.25, near=.45, **k): return super().of(at - s.mid, normal, turns, n, low, max(near, .2), **k)

LOOK = dict(tank.LOOK, dust=rgb(168, 150, 116), dusty=.3, dusthigh=5., rim=.16, wide=.34, deep=.36, side=.97, bright=1., reach=9.)
def light(b, c, a):
    """Shade where things touch, light on edges, dust below."""
    L = b.look; bare = np.clip(c.bare, 0, 1); upright = np.abs(c.N[:, 2]) < .7; col = mix(c.col, L['dust'], L['dusty'] * upright * step(L['dusthigh'], 0, c.z + 2.4 * (cloud(c.P, .3, 21, 2) - .5)) * (1 - .6 * c.team) * (1 - bare))
    for *p, r in b.soot: k = step(1.2, .2, np.linalg.norm(c.P - V(*p), axis=1) / r + 1.3 * (cloud(c.P, .2, 40, 3) - .5)) * (1 - bare); col = mix(col, np.minimum(mix(np.broadcast_to(RUST, col.shape), SOOT, step(.25, .7, k)), col), .9 * k); c.team = c.team * (1 - .5 * k); c.glow = c.glow * (1 - step(.3, .5, k))[:, None]
    edge = np.exp(-(c.edge / L['wide']) ** 2) * step(.35, .8, a) * (.35 + .65 * step(-.2, .6, c.N[:, 2])) * (1 - bare); col = col * (1 + L['rim'] * edge)[:, None]
    shade = (L['deep'] + (1 - L['deep']) * a) * (L['side'] + (1 - L['side']) * step(-.3, .95, c.N[:, 2])); return np.clip(col * L['bright'] * shade[:, None] * (1 - (1 - shade)[:, None] * V(0, .03, .08)), 0, 1)

def shorter(sh, most=75.):
    """A strip round a whole building as several pieces, or the picture would have no room for its length."""
    q = sh.flat[sh.tri]; size = np.ptp(q.reshape(-1, 2), axis=0); k = size.argmax(); mid = q[..., k].mean(1); order = np.argsort(mid, kind='stable'); gaps_ = [i for i in range(1, len(order)) if q[order[:i], :, k].max() <= q[order[i:], :, k].min() + 1e-6] if size[k] > most else []
    if not gaps_: return [sh]
    i = min(gaps_, key=lambda i: abs(q[order[i:], :, k].min() - q[..., k].min() - size[k] / 2)); out = []
    for part in (order[:i], order[i:]): new = object.__new__(Sheet); new.__dict__ = {**sh.__dict__, 'tri': sh.tri[np.sort(part)]}; out += shorter(new, most)
    return out

def finish(b, grey=False):
    """Paints all pieces point by point, on b.pages pictures. Out, for each: its pieces as {part: (places, normals, coordinates, triangles)}, the picture with the army's share as its alpha; where snow and dust lie (red) and how rough all is (green); what shines at night."""
    tank.drop_hidden(b, Sky(b)); sky, room, pages, out = Sky(b), lambda p: sum(np.prod(np.ptp(sh.flat[sh.tri].reshape(-1, 2), axis=0) * p.fine + 1.2) for sh in p.sheets), [[] for _ in range(b.pages)], []
    for p in b.pieces: p.sheets = [new for sh in p.sheets for new in (shorter(sh) if p.part == 'body' else [sh])]
    day = [p for p in b.pieces if getattr(p, 'shines', 0)]
    for p in sorted((p for p in b.pieces if p not in day), key=room, reverse=True): min(pages, key=lambda q: sum(map(room, q))).append(p)
    for b.pieces in pages: tank.pack(b, 0); pictures = page(b, sky, grey); out.append((tank.meshes(b), pictures))
    if day:
        full, tank.SIZE, b.pieces = tank.SIZE, GLOW, day
        try: tank.pack(b, 0); pictures = page(b, sky, grey); out.append((tank.meshes(b), pictures)); b.days = {len(pages): day[0].shines}
        finally: tank.SIZE = full
    b.pieces = [p for q in (*pages, day) for p in q]; return out
def always(b, since, share=1.):
    """What has been built since `since` (a number of pieces) shines by day too, with so much of its c.glow: the eye of a reactor, a tank of poison. It gets a small picture and a material of its own, since a material says it for all that lies on it. One share for a house."""
    for p in b.pieces[since:]: p.shines = share

def page(b, sky, grey):
    N = tank.SIZE; C = np.zeros((N * N, 9)); full = np.zeros(N * N, bool); sheets = [sh for p in b.pieces for sh in p.sheets]
    which, share, _ = draw(np.concatenate([np.dstack([sh.spot(sh.flat)[sh.tri], np.ones((len(sh.tri), 3))]) for sh in sheets]), N, N); first = np.cumsum([0] + [len(sh.tri) for sh in sheets]); points = np.nonzero(which >= 0)[0]; points = points[np.argsort(which[points], kind='stable')]; cuts = np.searchsorted(which[points], first); made, i = [], 0
    for p in b.pieces:
        rows = []
        for sh in p.sheets: on = points[cuts[i]:cuts[i + 1]]; t = sh.tri[which[on] - first[i]]; w = np.c_[share[on], 1 - share[on].sum(1)][..., None]; rows.append((on, (sh.at[t] * w).sum(1), (sh.normal[t] * w).sum(1), sh.edge((sh.flat[t] * w).sum(1)))); i += 1
        on, own, normal, edge = (np.concatenate(q) for q in zip(*rows)); c = Canvas(p.places[0], own, normal, edge); p.paint(c); made.append((on, c))
    seen = np.split(sky.of(np.concatenate([c.P for _, c in made]), np.concatenate([c.N for _, c in made]), False, reach=b.look['reach']), np.cumsum([len(on) for on, _ in made])[:-1])
    for (on, c), a in zip(made, seen): C[on] = np.c_[light(b, c, a), c.team, lying(c, a), c.rough, c.glow] if not grey else np.c_[np.broadcast_to((.62, .61, .57), c.P.shape) * (.45 + .55 * a)[:, None], c.team, a * 0, a * 0 + .8, c.P * 0]; full[on] = True
    C, full = C.reshape(N, N, 9), full.reshape(N, N)
    for _ in range(PAD + 1):                                             # what lies beside a piece takes the colour of its neighbours, and shines no more
        near, count = np.zeros_like(C), np.zeros((N, N))
        for axis in (0, 1):
            for s in (1, -1): f = np.roll(full, s, axis); near += np.roll(C, s, axis) * f[..., None]; count += f
        new = ~full & (count > 0); C[new] = near[new] / count[new][:, None] * ([1] * 6 + [0] * 3); full = full | new
    C[~full, :3] = C[full, :3].mean(0); C = np.clip(C, 0, 1); less = lambda a, k: a.reshape(N // k, k, N // k, k, -1).mean((1, 3)); return C[..., :4], less(np.dstack([C[..., 4:6], np.zeros((N, N)), np.ones((N, N))]), 2), less(C[..., 6:], N // GLOW)

WIRE = 8.                                                                # so many units the picture of the wire is wide
HOLE = 28 / 255                                                          # the alpha of a hole, and nowhere less: where it is nearly 0 Safari's engine forgets the colour, and the edges of holes get dark
def wire(n=128, mesh=4, thick=.085, colour=rgb(206, 208, 204)):
    """Chain link: wires that cross, and holes between them."""
    y, x = (np.mgrid[:n, :n] + .5) / n * mesh; d = np.minimum(*(np.abs((q + .5) % 1 - .5) for q in (x + y, x - y))) / math.sqrt(2); return np.dstack([np.broadcast_to(colour, (n, n, 3)) * (1 - .3 * step(0, thick, d))[..., None], np.maximum(step(thick * 1.6, thick * .4, d), HOLE)])

LEAST = 28 / 255
def filled(a):
    """A picture with holes, none of them emptier than LEAST: below that Safari takes the colour away as well, and what stands beside the hole gets a dark edge. A hole it is all the same, up to .35."""
    a = np.array(a, float); a[..., 3] = np.maximum(a[..., 3], LEAST); return a


# ---------------------------------------------------------------- the file
def extras(b, replaces): return tank.extras(b, replaces) | (dict(keep=b.keep) if b.keep else {})
def write(path, b, made, name, extras):
    """All that is not one of the game's parts hangs on the bone at its foot, which all models have. A flag hangs on its bones; the wire of a fence has a material with holes; `shadow` is never seen and throws the shadow."""
    lay = lambda P: np.c_[P[..., 0].ravel(), P[..., 2].ravel(), -P[..., 1].ravel()]; out, views, acc, nodes, meshes_, images, materials, skins = bytearray(), [], [], [], [], [], [], [dict(joints=[0])]
    def store(q, **k): views.append(dict(buffer=0, byteOffset=len(out), byteLength=len(q), **k)); out.extend(q); out.extend(bytes(-len(out) % 4)); return len(views) - 1
    def give(a, kind, dtype, **k): a = np.ascontiguousarray(a, dtype); acc.append(dict(bufferView=store(a.tobytes()), componentType={'<f4': 5126, '<u2': 5123, 'u1': 5121}[dtype], count=len(a), type=kind, **k)); return len(acc) - 1
    def mesh(part, at, normal, uv, tri, material, hold=None, skin=None):
        def small(a, kind, dtype, number, most): w = np.zeros((len(a), 4 // np.dtype(dtype).itemsize), dtype); w[:, :a.shape[1]] = np.rint(a * most); acc.append(dict(bufferView=store(w.tobytes(), byteStride=4), componentType=number, normalized=True, count=len(a), type=kind)); return len(acc) - 1
        P = lay(at).astype('<f4'); uv = np.c_[uv[:, 0], 1 - uv[:, 1]]; q = dict(POSITION=give(P, 'VEC3', '<f4', min=P.min(0).tolist(), max=P.max(0).tolist()), NORMAL=small(lay(normal), 'VEC3', 'i1', 5120, 127), TEXCOORD_0=small(uv, 'VEC2', '<u2', 5123, 65535) if uv.min() >= 0 and uv.max() <= 1 else give(uv, 'VEC2', '<f4'))
        if hold is not None: q |= dict(JOINTS_0=give(np.broadcast_to(np.arange(4) * (np.arange(4) < hold.shape[1]) * (skin > 0), (len(P), 4)), 'VEC4', 'u1'), WEIGHTS_0=give(np.pad(hold, ((0, 0), (0, 4 - hold.shape[1]))), 'VEC4', '<f4'))
        meshes_.append(dict(name=part, primitives=[dict(attributes=q, indices=give(tri.ravel(), 'SCALAR', '<u2'), material=material)])); nodes.append(dict(name=part, mesh=len(meshes_) - 1, **({'skin': skin} if skin is not None else {})))
    nodes.append(dict(name='ROOTTRANSFORM', children=[])); game = lambda part: part.lower() not in ('body', 'shadow', 'wire'); holds = {id(sh.at): h for _, _, h_ in b.cloths for sh, h in h_}
    for number, (parts, _) in enumerate(made):
        for part, (at, normal, uv, tri) in parts.items():
            cloth = next((q for q in b.cloths if q[0][0] == part), None); hold = None
            if cloth:
                names, rest, _ = cloth; joints_ = [len(nodes) + i for i in range(len(names))]; nodes.extend(dict(name=n, translation=[float(p[0]), float(p[2]), float(-p[1])]) for n, p in zip(names, rest)); skins.append(dict(joints=joints_, inverseBindMatrices=give(np.array([np.block([[np.eye(3), -lay(p[None])[0][:, None]], [np.zeros(3), 1]]).T.ravel() for p in rest]), 'MAT4', '<f4'))); hold = np.concatenate([holds[id(sh.at)][np.unique(sh.tri)] for p in b.pieces if p.part == part for sh in p.sheets])
            mesh(part, at, normal, uv, tri, number, hold, len(skins) - 1 if cloth else None); (None if game(part) else nodes[0]['children'].append(len(nodes) - 1))
    for part, at, no, uv in b.wires: mesh('wire' if not game(part) else part, at, np.broadcast_to(no, at.shape), uv.reshape(-1, 2), (np.array([(0, 1, 3), (0, 3, 2), (0, 3, 1), (0, 2, 3)]) + np.arange(0, at.size // 3, 4)[:, None, None]).reshape(-1, 3), len(made), *((np.broadcast_to(V(254, 1) / 255, (at.size // 3, 2)), 0) if not game(part) else ()));          # what hangs on two bones throws no shadow: a wall's would fall from wire (None if game(part) else nodes[0]['children'].append(len(nodes) - 1))
    if b.cast: q = [s for body in b.cast for s in body]; i = np.cumsum([0] + [len(s.at) for s in q]); at = np.concatenate([s.at for s in q]); mesh('shadow', at, np.concatenate([s.normal for s in q]), at[:, :2] * 0, np.concatenate([s.tri + k for s, k in zip(q, i)]), 0); nodes[0]['children'].append(len(nodes) - 1)
    def picture(a, quality, **k): kind, q = men.webp(a, quality); images.append(dict(mimeType=kind, bufferView=store(q), **k)); return dict(index=len(images) - 1)
    colour_ = lambda a: picture(a, min(QUALITY, b.quality[0]), extras=dict(quality=QUALITY))
    for number, (_, (colour, facts, glow)) in enumerate(made):
        materials.append(dict(name=f'{name}{number or ""}_army', pbrMetallicRoughness=dict(baseColorTexture=colour_(colour), metallicRoughnessTexture=picture(facts, b.quality[1]), metallicFactor=0, roughnessFactor=1)))
        if number in getattr(b, 'days', {}): materials[-1] |= dict(name=f'{name}_shines', extras=dict(always=b.days[number]))
        if glow.max() > 0: materials[-1] |= dict(emissiveTexture=picture(np.dstack([glow, np.ones(glow.shape[:2])]), 85), emissiveFactor=[1, 1, 1])
    if b.wires: materials.append(dict(name='wire', alphaMode='MASK', alphaCutoff=.35, pbrMetallicRoughness=dict(baseColorTexture=colour_(filled(wire(**b.wiring))), metallicFactor=0, roughnessFactor=.7)))
    used = [i for n in nodes for i in n.get('children', ())]; text = json.dumps(dict(asset=dict(version='2.0', generator='tools/models/buildings'), scene=0, scenes=[dict(nodes=[i for i in range(len(nodes)) if i not in used], extras=extras)], nodes=nodes, meshes=meshes_, skins=skins, materials=materials, textures=[dict(extensions=dict(EXT_texture_webp=dict(source=i))) for i in range(len(images))],
                           extensionsUsed=['EXT_texture_webp', 'KHR_mesh_quantization'], extensionsRequired=['EXT_texture_webp'], images=images, accessors=acc, bufferViews=views, buffers=[dict(byteLength=len(out))]), separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, len(text) + len(out) + 28) + struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(out), b'BIN\0') + bytes(out))
