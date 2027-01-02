# What all our vehicles are made with (docs/vehicles.md): shapes, wheels and tracks, paint, shade, and the file. Any Python with numpy and Pillow, and a C compiler for draw.c.
#
# X is ahead, Y to the left, Z up, one unit is one of the game's. A vehicle is a list of calls on `Vehicle`. Every shape is cut into pieces of surface that lie flat in the picture (`Sheet`); paint is a function of the place in
# space, so nothing has to be fitted. Hard things have all edges cut off narrowly, and each corner looks where the large face beside it does: faces stay flat and only the edge is round.
import contextlib, ctypes, json, math, os, struct
import numpy as np
import kit as men           # tools/models/men/kit.py: make.py sees to it that `kit` is that one
import stage
from kit import ARMY, QUALITY, V, about, band, camo, cloud, mix, rgb, step, unit

SIZE, PAD, STRIP = 1024, 3, 64       # points of the picture, around each piece in it, and how high the strip of the tracks is
EDGE = .16                           # how wide edges are cut off
OUTSIDE, BESIDE, INSIDE = (0, .6), (.6, .75), (.75, 1)       # of a track, in parts of the strip's height
FLIP = np.diag([1., -1, 1, 1])
RUBBER, STEEL, DARK = rgb(52, 50, 46), rgb(112, 108, 98), rgb(30, 29, 27)
CANVAS, GLASS, SOOT, RUST = rgb(122, 112, 84), rgb(44, 58, 64), rgb(32, 29, 26), rgb(112, 76, 48)


# ---------------------------------------------------------------- pieces of surface
class Sheet:
    """Corners with normals, their places when it lies flat (`flat`, in units), triangles, and `edge`: how far a flat place is from the next hard edge."""
    def __init__(s, at, normal, flat, tri, edge=None):
        s.at, s.normal, s.flat, s.edge = at, normal, flat, edge or (lambda q: np.full(len(q), 9.))
        g = np.cross(at[tri[:, 1]] - at[tri[:, 0]], at[tri[:, 2]] - at[tri[:, 0]]); big = np.linalg.norm(g, axis=1) > 1e-5
        s.tri = np.where(((g * normal[tri].sum(1)).sum(1) < 0)[:, None], tri[:, ::-1], tri)[big]

def grid(at, normal, hard=((), ())):
    """Rows by columns of corners. hard: the rows and the columns behind which an edge is cut off."""
    r, c = at.shape[:2]; way = lambda axis: np.r_[0, np.cumsum(np.linalg.norm(np.diff(at, axis=axis), axis=-1).mean(1 - axis))]; u, v = way(0), way(1)
    lines = [[(w[i] + w[i + 1]) / 2 for i in h] for w, h in ((u, hard[0]), (v, hard[1]))]; lines[1] += [x - v[-1] for x in lines[1]]      # the columns may close to a ring
    def edge(q): return np.min([np.full(len(q), 9.)] + [np.abs(q[:, k] - x) for k in (0, 1) for x in lines[k]], 0)
    n = np.arange(r * c).reshape(r, c); a, b, d, e = n[:-1, :-1].ravel(), n[:-1, 1:].ravel(), n[1:, :-1].ravel(), n[1:, 1:].ravel()
    return Sheet(at.reshape(-1, 3), normal.reshape(-1, 3), np.stack(np.meshgrid(u, v, indexing='ij'), -1).reshape(-1, 2), np.r_[np.c_[a, b, e], np.c_[a, e, d]], edge)

def area(P): return .5 * np.cross(P, np.roll(P, -1, 0)).sum(0)           # of a polygon, as a vector on it
def inset(P, n, w, give=True):
    """The corners of a polygon, each moved inwards from its two sides by w. give: less beside short sides."""
    d = np.roll(P, -1, 0) - P; long = np.linalg.norm(d, axis=1); m = np.cross(n, unit(d)); before = np.roll(m, 1, 0)
    return P + (m + before) / np.maximum(1 + (m * before).sum(1), .35)[:, None] * (np.minimum(w, .4 * np.minimum(long, np.roll(long, 1)))[:, None] if give else w)
def face(P, n):
    """A flat polygon, which may have inward corners."""
    x = unit(V(1, 0, 0) - n * n[0]) if abs(n[0]) < .9 else unit(V(0, 1, 0) - n * n[1]); q = np.c_[P @ x, P @ np.cross(n, x)]; turn = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    left, tri = list(range(len(q))), []
    while len(left) > 2:                                                 # cut off one ear after the other
        for i in range(len(left)):
            a, b, c = (left[(i + k) % len(left)] for k in (-1, 0, 1)); t = q[[a, b, c]]
            if turn(*t) > -1e-9 and not any(min(turn(t[0], t[1], q[k]), turn(t[1], t[2], q[k]), turn(t[2], t[0], q[k])) > 1e-9 for k in left if k not in (a, b, c)): break
        tri.append((a, b, c)); left.remove(b)
    def edge(p):
        a, d = q, np.roll(q, -1, 0) - q; t = np.clip(((p[:, None] - a) * d).sum(-1) / np.maximum((d * d).sum(-1), 1e-9), 0, 1); return np.linalg.norm(p[:, None] - a - t[..., None] * d, axis=-1).min(1)
    return Sheet(P, np.broadcast_to(n, P.shape), q, np.array(tri), edge)

def solid(rings, w=EDGE):
    """A body with flat faces: rings of equally many corners, one behind the other, closed at both ends. All its edges are cut off by w."""
    P = np.array(rings, float); R, N = P.shape[:2]; quad = lambda i, j: np.array([P[i, j], P[i, (j + 1) % N], P[i + 1, (j + 1) % N], P[i + 1, j]])
    faces = [quad(i, j) for i in range(R - 1) for j in range(N)] + [P[0, ::-1], P[-1]]
    if sum(area(f - P[0, 0]) @ (f.mean(0) - P[0, 0]) for f in faces) < 0: return solid(P[:, ::-1], w)
    at, no = np.zeros((2 * R, 2 * N + 1, 3)), np.zeros((2 * R, 2 * N + 1, 3)); left, right = np.arange(N) * 2, np.arange(N) * 2 + 1; ends = []
    for i in range(R - 1):
        for j in range(N):
            f = quad(i, j); n = unit(area(f)); q = inset(f, n, w); at[2 * i + 1, 2 * j:2 * j + 2] = q[:2]; at[2 * i + 2, 2 * j:2 * j + 2] = q[3], q[2]; no[2 * i + 1:2 * i + 3, 2 * j:2 * j + 2] = n
    for row, f, back in ((0, P[0, ::-1], True), (-1, P[-1], False)):
        n = unit(area(f)); q = inset(f, n, w); ends.append(face(q, n)); q = q[::-1] if back else q; at[row, left], at[row, right] = q, np.roll(q, -1, 0); no[row, :] = n
    at[:, -1], no[:, -1] = at[:, 0], no[:, 0]
    sharp = lambda a, b: ((a * b).sum(-1) < .94).mean() > .3
    return [grid(at, no, ([i for i in range(0, 2 * R - 1, 2) if sharp(no[i], no[i + 1])], [j for j in range(1, 2 * N, 2) if sharp(no[1:-1, j], no[1:-1, j + 1])]))] + ends

def lathe(profile, cols=16, w=EDGE):
    """A round body about X: (x, radius) from its back to its front. Corners of more than 30 degrees are edges and cut off."""
    p = np.array(profile, float); d = np.diff(p, axis=0); long = np.linalg.norm(d, axis=1); t = d / long[:, None]; n = np.c_[-t[:, 1], t[:, 0]]; rows, hard = [(p[0], n[0])], []
    for i in range(1, len(p) - 1):
        if n[i - 1] @ n[i] > .87: rows.append((p[i], unit(n[i - 1] + n[i]))); continue
        hard.append(len(rows)); rows += [(p[i] - t[i - 1] * min(w, .4 * long[i - 1]), n[i - 1]), (p[i] + t[i] * min(w, .4 * long[i]), n[i])]
    rows.append((p[-1], n[-1])); a = np.radians(np.linspace(-90, 270, cols + 1)); ring = np.stack([np.zeros_like(a), np.cos(a), np.sin(a)], -1); X = V(1, 0, 0)
    return [grid(np.array([X * q[0] + ring * q[1] for q, _ in rows]), np.array([X * m[0] + ring * m[1] for _, m in rows]), (hard, ()))]

def soft(net, loop=False):
    """A smooth surface through rows by columns of points: cloth, cast steel, cables."""
    P = np.asarray(net, float); n = men.normals(P, loop); mid = P.mean((0, 1)) if not loop else P.mean(1, keepdims=True); n = n * (1 if ((P - mid) * n).sum() > 0 else -1)
    return [grid(*(np.concatenate([q, q[:, :1]], 1) for q in (P, n))) if loop else grid(P, n)]


# ---------------------------------------------------------------- places
def put(at=(0, 0, 0), turn=None): M = np.eye(4); M[:3, 3] = at; M[:3, :3] = np.eye(3) if turn is None else turn; return M
def along(a, b):
    """From a, with X to b and Z as far up as it goes."""
    x = unit(V(*b) - V(*a)); y = unit(np.cross(V(0, 0, 1), x)) if abs(x[2]) < .999 else V(0, 1, 0); return put(a, np.stack([x, y, np.cross(x, y)], 1))
def turned(*turns):
    """('z', 20), ('x', 5): turns in degrees, one after the other."""
    R = np.eye(3)
    for axis, degrees in turns: R = about(axis, degrees) @ R
    return R
UP, LEFT = about('y', -90), about('z', 90)                               # X of a round body looks up, to the left


# ---------------------------------------------------------------- the vehicle
class Piece:
    def __init__(p, part, turns, sheets, places, paint, fine): p.part, p.turns, p.sheets, p.places, p.paint, p.fine = part, turns, sheets, places, paint, fine

class Canvas(men.Canvas):
    """The points of the picture on one piece. x, y, z: place on the vehicle; N: where it looks; a, b, c and LN: the same in the shape's own space; edge: way to the next hard edge; col, team (the army's share) and rough are painted, with `lay`.
    lies: where snow, dust and mud stay is found by a rule (`lying`); `c.lies -= mask` keeps a place bare that the rule would cover (glass, an exhaust), `+=` covers it. c.most, if a paint sets it: never more than that."""
    def __init__(c, M, own, normal, edge):
        c.L, c.LN, c.edge = own, unit(normal), edge; c.P, c.N = own @ M[:3, :3].T + M[:3, 3], unit(normal @ M[:3, :3].T); c.x, c.y, c.z = c.P.T; c.a, c.b, c.c = own.T; c.col = np.zeros_like(own) + .5; c.team, c.H, c.bare, c.lies = np.zeros((4, len(own))); c.rough = np.full(len(own), .8); c.all = np.ones(len(own))

class Vehicle:
    """coat: f(Canvas), the paint of all that has none of its own. ring: x and y of the axis about which the turret turns. look: `LOOK`, for who wants another. soot: (x, y, z, radius) where it has burnt."""
    def __init__(v, coat, ring=(0, 0)): v.coat, v.ring, v.look, v.soot, v.pieces, v.tracks = coat, ring, dict(LOOK), [], [], []; v.treads, v.tyres, v.without = [], [], []
    def on(v, part, turns=False, lean=None):
        """What follows belongs to this part of the game's model. turns: it goes with the turret. lean: all of it is moved so, a matrix."""
        v.part, v.turns, v.lean = part, turns, np.eye(4) if lean is None else lean
    @contextlib.contextmanager
    def aerial(v):
        """What is made here is the aerial of this part, or hangs on it, and bends as the vehicle starts, stops, turns and shoots (docs/own-models.md)."""
        part, v.part = v.part, v.part + '_aerial'; yield; v.part = part
    def painter(v, paint): return paint if callable(paint) else v.coat if paint is None else men.plain(paint)
    def add(v, sheets, paint=None, at=None, both=False, fine=1.):
        """paint: f(Canvas), a colour, or None for the coat. at: where it stands, a matrix (`put`, `along`), or several that share one piece of the picture. both: also on the other side. fine: points of the picture for a length."""
        places = [v.lean @ M for M in ([np.eye(4)] if at is None else [at] if np.shape(at) == (4, 4) else at)]
        v.pieces.append(Piece(v.part, v.turns, sheets, places + [FLIP @ M for M in places if both], v.painter(paint), fine))

    # ---- plates and boxes
    def hull(v, outline, wide, paint=None, w=EDGE, **k):
        """A body out of its outline from the side, (x, z), and half its width: one number, one for each corner, or (from, to) for what lies at one side."""
        o = np.array(outline, float); ends = wide if isinstance(wide, tuple) else (-np.array(wide), np.array(wide))
        v.add(solid([np.c_[o[:, 0], np.ones(len(o)) * y, o[:, 1]] for y in ends], w), paint, **k)
    def stack(v, plan, levels, paint=None, w=EDGE, **k):
        """A body out of its outline from above, (x, y): a turret of plates, a hatch. levels: (z, how far all sides have moved inwards there), from below to above."""
        o = np.array(plan, float); o = np.c_[o, np.zeros(len(o))]; up = unit(area(o)); v.add(solid([inset(o, up, g, False) + V(0, 0, z) for z, g in levels], w), paint, **k)
    def box(v, x, y, z, paint=None, w=EDGE, top=0., turn=None, at=None, **k):
        """From x[0] to x[1] and so on. top: its upper face is smaller by so much on each side. turn: about its own middle. at: several places, as matrices."""
        m = V(sum(x), sum(y), sum(z)) / 2; a, b, c = V(x[1] - x[0], y[1] - y[0], z[1] - z[0]) / 2; r = lambda a, b, z: [(a, b, z), (-a, b, z), (-a, -b, z), (a, -b, z)]
        v.add(solid([r(a, b, -c), r(a - top, b - top, c)], w), paint, at=[M @ put(m, turn) for M in at or [np.eye(4)]], **k)
    def grille(v, x, y, z, bars, paint=None, lie='y'):
        """So many bars over a dark hole, in a field that lies at the height z. lie: the axis along which each of them goes. It is warm: no snow stays."""
        def warm(c): v.painter(paint)(c); c.lies -= 1
        v.box(x, y, (z - .3, z + .03), lambda c: (c.lay(c.all, DARK), np.subtract(c.lies, 1, out=c.lies)), w=.02, fine=.4); lo, hi = x if lie == 'y' else y; s = (hi - lo) / bars
        for a, b in ((lo + s * (n + .2), lo + s * (n + .8)) for n in range(bars)): v.box(*(((a, b), y) if lie == 'y' else (x, (a, b))), (z - .1, z + .16), warm, w=.07, fine=.7)

    # ---- round things
    def round(v, profile, at, paint=None, cols=16, w=EDGE, **k):
        """A round body, its axis the X of `at`: (x, radius) from its back to its front."""
        v.add(lathe(profile, cols, w), paint, at, **k)
    def tube(v, path, r, paint=None, cols=5, **k):
        """A handle, a cable, an aerial: round along a path, r thick, or so thick at each of its points."""
        v.add(soft(men.pipe(path, np.broadcast_to(r, len(path)), cols, up=(.01, .02, 1), close=(True, True)), True), paint, fine=k.pop('fine', .5), **k)
    def handle(v, a, b, high, paint=None, r=.08, **k): a, b = V(*a), V(*b); h = V(*high); d = (b - a) * .12; v.tube([a, a + h * .7 + d * .2, a + h + d, b + h - d, b + h * .7 - d * .2, b], r, paint, 4, **k)
    def gun(v, a, b, profile, paint=None, bore=.5, cols=14, **k):
        """A barrel from a to where shots start, b. profile: (way from a to b from 0 to 1, radius). Its end is open, `bore` of its last radius."""
        M = along(a, b); long = np.linalg.norm(V(*b) - V(*a)); p = [(t * long, r) for t, r in profile]; x, r = p[-1]; coat = v.painter(paint)
        def hollow(c): coat(c); c.lay(step(r * bore + .06, r * bore - .02, np.hypot(c.b, c.c)) * (c.a > x - 1), DARK); c.bare = np.maximum(c.bare, 1. * (c.a > x - 1)); c.lies -= 1
        v.round(p + ([(x, r * bore), (x - .7, r * bore * .9), (x - .7, 0)] if bore else []), M, hollow, cols, w=.1, **k)
    def hatch(v, at, r, high=.3, paint=None):
        """A round lid with a raised middle and a handle."""
        v.round([(-.1, r), (high, r), (high, r * .72), (high + .1, r * .66), (high + .12, 0)], put(at, UP), paint, 14)
        x, y, z = at; v.handle((x - r * .5, y - r * .3, z + high), (x - r * .5, y + r * .3, z + high), (0, 0, .3), paint)

    # ---- what it goes on
    def wheel(v, at, r, wide, paint=None, tyre=.2, cols=14, deep=.25, both=True, **k):
        """Wheels that look to the left, at each place in `at`: a tyre, `tyre` of the radius thick, and a dish with a hub, `deep` inside of it."""
        h, rim, hub = wide / 2, r * (1 - tyre), r * .3; coat = v.painter(paint); v.tyres += [(x, abs(y), wide, r) for x, y, _ in at]
        def skin(c):
            q, turn = np.hypot(c.b, c.c), np.arctan2(c.b, c.c) * 3 / np.pi; coat(c); c.lay(step(rim - .03, rim + .03, q), RUBBER); holes = np.hypot(q - r * .54, ((turn + .5) % 1 - .5) * np.pi / 3 * q)
            c.col = c.col * (1 - .35 * np.exp(-((q - rim) / .1) ** 2) - .25 * np.exp(-((q - hub) / .1) ** 2) + .25 * np.exp(-((q - rim * .86) / .09) ** 2) - .5 * step(r * .13, r * .08, holes))[:, None]
        v.round([(0, r), (h - r * tyre * .5, r), (h, r * (1 - tyre * .4)), (h, rim), (h - deep, rim * .92), (h - deep, hub), (h - deep * .2, 0)], [put(p, LEFT) for p in at], skin, cols, w=0, both=both, **k)
    def cog(v, at, r, wide, teeth=11, paint=None, **k):
        """A drive wheel with teeth, which reach into the track."""
        a = (np.arange(4 * teeth) + .5) * np.pi / 2 / teeth; q = np.where(np.arange(4 * teeth) % 4 < 2, r + .22, r - .18); o = np.c_[q * np.cos(a), q * np.sin(a)]
        v.add(solid([np.c_[o[:, 0], np.full(len(o), s * wide * .12), o[:, 1]] for s in (-1, 1)], .03), STEEL * .8, [put(at)], both=True, fine=.5); v.wheel([at], r - .1, wide, paint, tyre=.05, **k)
    def track(v, parts, wheels, y, thick=.42, pattern='pads'):
        """A track round wheels (x, z, radius), from y[0] to y[1], on the left and mirrored on the right; parts: the game's names of both, which are no longer seen. pattern: what it prints on the ground, `pads`, `bars` or `chevrons`. Its links are painted, since only its picture moves. A dark wall stands behind the wheels, so that their shadow is a calm one."""
        p = belt(wheels); after = np.roll(p, -1, 0); p = np.concatenate([a + (b - a) * np.linspace(0, 1, 4 if math.dist(a, b) > 3 else 1, endpoint=False)[:, None] for a, b in zip(p, after)]); after = np.roll(p, -1, 0)
        d = unit(after - np.roll(p, 1, 0)); n = np.c_[-d[:, 1], d[:, 0]]; way = np.r_[0, np.cumsum(np.linalg.norm(after - p, axis=1))]; count = round(way[-1] / v.look['pitch']); u = way / way[-1] * count / v.look['links']
        v.treads.append(dict(width=y[1] - y[0], apart=y[0] + y[1], link=way[-1] / count, pattern=pattern, links=v.look['links'])); v.without += [q for q in parts if q not in v.without]
        v.add(solid([np.c_[p[:, 0], np.full(len(p), y[0] + k), p[:, 1]] for k in (.1, .5)], 0), DARK, both=True, fine=.2)
        ring = lambda q, y: np.c_[q[:, 0], np.full(len(q), y), q[:, 1]][np.r_[:len(q), 0]]; out, side = ring(n, 0), np.broadcast_to(V(0, 1., 0), (len(p) + 1, 3)); q = p + n * thick
        for a, b, normal, (lo, hi) in ((ring(q, y[0]), ring(q, y[1]), out, OUTSIDE), (ring(q, y[1]), ring(p, y[1]), side, BESIDE), (ring(q, y[0]), ring(p, y[0]), -side, BESIDE), (ring(p, y[0]), ring(p, y[1]), -out, INSIDE)):
            v.tracks.append((('track_left', 'track_right'), grid(np.stack([a, b], 1), np.stack([normal, normal], 1)), np.stack([np.c_[u, np.full(len(u), k)] for k in (lo + .03, hi - .03)], 1).reshape(-1, 2) * (1, STRIP / SIZE)))

    # ---- what hangs on it
    def roll(v, a, b, r, colour=CANVAS, straps=2, **k):
        """A rolled tarpaulin or blanket with straps."""
        long = np.linalg.norm(V(*b) - V(*a)); x = np.linspace(0, long, 9); g = np.random.default_rng(7); q = r * (1 + .05 * g.uniform(-1, 1, 9)); at = [(i + .5) / straps * long for i in range(straps)]
        def skin(c): cloth(c, colour); [c.lay(band(t - .14, t + .14, c.a, .03), colour * .5) for t in at]
        v.round([(0, 0), (.02, r * .75)] + [(t, k_) for t, k_ in zip(x, q)][1:-1] + [(long - .02, r * .75), (long, 0)], along(a, b), skin, 10, **k)
    def can(v, at, turn=None, paint=None, size=(.55, 1.5, 2.), **k):
        """A petrol can, standing."""
        (a, b, c), coat = size, v.painter(paint)
        def skin(q): coat(q); d = np.minimum(np.abs(q.b / b - q.c / c), np.abs(q.b / b + q.c / c)); q.col = q.col * (1 - .18 * np.exp(-(d / .06) ** 2) * (np.maximum(np.abs(q.b / b), np.abs(q.c / c)) < .38))[:, None]
        r = lambda z, g: [(a / 2, b / 2 - g, z), (-a / 2, b / 2 - g, z), (-a / 2, -b / 2 + g, z), (a / 2, -b / 2 + g, z)]; v.add(solid([r(-c / 2, 0), r(c * .36, 0), r(c / 2, .28)], .13), skin, put(V(*at) + V(0, 0, c / 2), turn), **k)
    def tarp(v, net, colour=CANVAS, **k): v.add(soft(net), lambda c: cloth(c, colour), **k)

def belt(wheels):
    """The way of a belt round circles (x, z, radius), clockwise as one sees it from the right: the corners of the hull round all of them."""
    a = np.radians(np.arange(0, 360, 15)); q = np.concatenate([np.c_[x + r * np.cos(a), z + r * np.sin(a)] for x, z, r in wheels]); q = q[np.lexsort((q[:, 1], q[:, 0]))]
    def half(points):
        out = []
        for p in points:
            while len(out) > 1 and np.linalg.det([out[-1] - out[-2], p - out[-1]]) <= 1e-6: out.pop()
            out.append(p)
        return out[:-1]
    return np.array(half(q) + half(q[::-1]))[::-1]
def bolts(c, places, r=.13):
    """Round heads at these places on the vehicle, painted."""
    for p in places: d = np.linalg.norm(c.P - V(*p), axis=1) / r; c.col = c.col * (1 + .22 * step(1, .5, d) - .35 * band(.9, 1.7, d, .25))[:, None]
def gaps(c, *ways):
    """Narrow seams between plates where one of these ways is 0, painted."""
    for d in ways: c.col = c.col * (1 - .45 * np.exp(-(d / .07) ** 2))[:, None]
def cloth(c, colour): c.lay(c.all, colour); c.col = c.col * (.86 + .28 * cloud(c.P * V(.6, 1, 1), .8, 5, 2))[:, None]; c.bare = c.all * .6
def army(c):
    """A field in the army's colour."""
    c.lay(c.all, ARMY, team=True)
def coat(base, light, dark, size=.16, seed=3):
    """The paint of a vehicle: one calm colour with large soft fields of a lighter and a darker one."""
    return lambda c: (c.lay(c.all, camo(c, base, light, dark, size, seed, .8)))


# ---------------------------------------------------------------- shade
def sights(n, low):
    """Directions from which one looks at it, evenly spread, down to `low` (the sine of the angle over the ground)."""
    z = low + (1 - low) * (np.arange(n) + .5) / n; a = np.arange(n) * 2.39996; r = np.sqrt(1 - z * z); return np.c_[r * np.cos(a), r * np.sin(a), z]

def draw(S, W, H):
    """draw.c: which triangle each point sees, and its share of the first two corners."""
    S = np.ascontiguousarray(S, np.float32); out = np.empty(W * H, np.int32), np.zeros((W * H, 2), np.float32), np.empty(W * H, np.float32); stage.drawer().draw(len(S), *(a.ctypes.data_as(ctypes.c_void_p) if isinstance(a, np.ndarray) else a for a in (S, W, H, *out))); return out

class Sky:
    """How much of the sky a place sees. Places on the hull have the turret turned another way each time, so that its shade lies softly round it and is no print of it."""
    SCALE, ROOM = 9., 560
    def __init__(s, v):
        soup = lambda turns: np.concatenate([(sh.at @ M[:3, :3].T + M[:3, 3])[sh.tri] for p in v.pieces if p.turns == turns for sh in p.sheets for M in p.places] + [sh.at[sh.tri] * m for _, sh, _ in v.tracks for m in (1, V(1, -1, 1)) if not turns] + [np.zeros((0, 3, 3))]); s.hull, s.turret, s.ring = soup(False), soup(True), V(*v.ring, 0)
    def of(s, at, normal, turns, n=90, low=-.25, near=.2, alone=False, reach=5.):
        """alone: as if the turret were not there."""
        light, all_ = np.zeros(len(at)), np.zeros(len(at)); at = at + normal * near * .5; R = s.ROOM
        for i, d in enumerate(sights(n, low)):
            T = s.turret if turns else (s.turret - s.ring) @ about('z', i * 137.5 % 360).T + s.ring; P = np.concatenate([s.hull] + ([] if alone else [T])); x = unit(np.cross((0, 0, 1), d)); y = np.cross(d, x)
            lay = lambda q: np.stack([(q @ x) * s.SCALE + R / 2, (q @ y) * s.SCALE + R / 2, 1 + (q @ d) / 1000], -1); depth = draw(lay(P), R, R)[2]; on = np.nonzero(normal @ d > .03)[0]; q = lay(at[on]); i_ = np.clip(q[:, :2], 0, R - 1).astype(int)
            over = (depth[i_[:, 1] * R + i_[:, 0]] - q[:, 2]) * 1000 - near; cos = normal[on] @ d; light[on] += cos * np.where(over > 0, 1 - np.exp(-np.maximum(over, 0) / reach), 1); all_[on] += cos
        return np.where(all_ > 0, light / np.maximum(all_, 1e-9), 0)

def drop_hidden(v, sky):
    """Takes away the triangles of which nobody can see any spot from above: what stands in something else, and what looks down. Spots lie closer than half a unit, so a large face with something on it stays."""
    for turns in (False, True):
        items = [(sh, M) for p in v.pieces if p.turns == turns for sh in p.sheets for M in p.places]
        if not items: continue
        T, N = (np.concatenate([q[sh.tri] for sh, M in items for q in [sh.at @ M[:3, :3].T + M[:3, 3] if k else sh.normal @ M[:3, :3].T]]) for k in (1, 0))
        parts = np.clip(np.ceil(np.linalg.norm(T - np.roll(T, 1, 1), axis=2).max(1) / .4), 2, 60).astype(int); at, no, of = [], [], []
        for k in np.unique(parts):
            b = np.array([(i, j, k - i - j) for i in range(k + 1) for j in range(k + 1 - i)]) / k * .94 + .02; on = np.nonzero(parts == k)[0]
            at.append(np.einsum('sk,tkj->tsj', b, T[on]).reshape(-1, 3)); no.append(np.einsum('sk,tkj->tsj', b, N[on]).reshape(-1, 3)); of.append(np.repeat(on, len(b)))
        seen = np.bincount(np.concatenate(of), sky.of(np.concatenate(at), unit(np.concatenate(no)), turns, 70, .03, .04, alone=not turns, reach=np.inf) > 0, len(T)) > 0; i = 0; kept = {}
        for sh, _ in items: n = len(sh.tri); kept[sh] = kept.get(sh, False) | seen[i:i + n]; i += n
        for sh, on in kept.items(): sh.tri = sh.tri[on]
    for p in v.pieces: p.sheets = [sh for sh in p.sheets if len(sh.tri)]
    v.pieces = [p for p in v.pieces if p.sheets]


# ---------------------------------------------------------------- the picture
def pack(v, top):
    """Lays all sheets into the picture, in rows above the strip of the tracks, as large as they fit. Each gets `spot`: f(flat) -> points."""
    items = [(p, sh, sh.flat[sh.tri].reshape(-1, 2).min(0), np.ptp(sh.flat[sh.tri].reshape(-1, 2), axis=0) * p.fine) for p in v.pieces for sh in p.sheets]
    def fit(k):
        rows = sorted(((max(s), min(s), i) for i, (*_, s) in enumerate(items)), key=lambda r: (-r[1], -r[0])); x, y, high, out = 0, top, 0, {}
        for long, short, i in rows:
            w, h = math.ceil(long * k) + 2 * PAD, math.ceil(short * k) + 2 * PAD
            if w > SIZE: return None
            if x + w > SIZE: x, y, high = 0, y + high, 0
            high = max(high, h); out[i] = x + PAD, y + PAD; x += w
            if y + high > SIZE: return None
        return out
    lo, hi = 4., 80.
    for _ in range(14): m = (lo + hi) / 2; lo, hi = (m, hi) if fit(m) else (lo, m)
    where = fit(lo); print(f'picture: {lo:.0f} points a unit')
    for i, (p, sh, least, size) in enumerate(items): sh.spot = lambda q, o=V(*where[i]), least=least, k=lo * p.fine, lying=size[1] >= size[0]: o + (q - least)[:, ::-1 if lying else 1] * k

def lying(c, a):
    """Where snow, dust and mud come to lie and stay, 0 to 1: on what is flat and sees the sky, more in corners, less on edges, where they are rubbed off."""
    flat = step(.55, .92, c.N[:, 2]) * step(.25, .6, a); return np.minimum(np.clip(flat * (.75 + .25 * step(.95, .7, a)) * (1 - .5 * np.exp(-(c.edge / .22) ** 2)) + c.lies, 0, 1), getattr(c, 'most', 1))

def links(h, v):
    """The strip with the links of all tracks, over all the width of the picture, h points high."""
    y, x = np.meshgrid((np.arange(h) + .5) / h, (np.arange(SIZE) + .5) / SIZE * v.look['links'], indexing='ij'); t = np.abs(x % 1 - .5) * 2; d = np.abs(y / OUTSIDE[1] - .5) * 2; out, side = y < OUTSIDE[1], y < BESIDE[1]
    pad = step(.84, .66, t) * step(.97, .84, d) * step(.04, .2, d); rib = np.exp(-((x % 1 - .2) / .07) ** 2) * pad
    k = np.where(out, .34 + .66 * pad + .25 * rib, np.where(side, .22 + .9 * step(.86, .66, t), .30 + .3 * step(.9, .5, t)))
    return np.array(v.look['track'])[None, None] * k[..., None], np.where(out, .9 - .9 * pad, np.where(side, .5 * step(.66, .86, t), .6))

def finish(v, grey=False):
    """Paints all pieces point by point, with shade, light edges, dust below and soot. Out: the picture with the army's share as its alpha; and one that has in its red where snow and dust come to lie, and in its green how rough all is."""
    drop_hidden(v, Sky(v)); strip = STRIP if v.tracks else 0; pack(v, strip); sky = Sky(v); C = np.zeros((SIZE, SIZE, 6)); flat, full = C.reshape(-1, 6), np.zeros(SIZE * SIZE, bool)          # red, green, blue, army, lies, rough
    sheets = [sh for p in v.pieces for sh in p.sheets]; which, share, _ = draw(np.concatenate([np.dstack([sh.spot(sh.flat)[sh.tri], np.ones((len(sh.tri), 3))]) for sh in sheets]), SIZE, SIZE)
    first = np.cumsum([0] + [len(sh.tri) for sh in sheets]); points = np.nonzero(which >= 0)[0]; points = points[np.argsort(which[points], kind='stable')]; cuts = np.searchsorted(which[points], first); made, i = [], 0
    for p in v.pieces:
        M, rows = p.places[0], []
        for sh in p.sheets: on = points[cuts[i]:cuts[i + 1]]; t = sh.tri[which[on] - first[i]]; b = np.c_[share[on], 1 - share[on].sum(1)][..., None]; rows.append((on, (sh.at[t] * b).sum(1), (sh.normal[t] * b).sum(1), sh.edge((sh.flat[t] * b).sum(1)))); i += 1
        on, own, normal, edge = (np.concatenate(q) for q in zip(*rows)); c = Canvas(M, own, normal, edge); p.paint(c); made.append((p, on, c))
    for turns in (False, True):
        mine = [(on, c) for p, on, c in made if p.turns == turns]
        if not mine: continue
        a = np.split(sky.of(np.concatenate([c.P for _, c in mine]), np.concatenate([c.N for _, c in mine]), turns), np.cumsum([len(on) for on, _ in mine])[:-1])
        for (on, c), q in zip(mine, a): flat[on] = np.c_[light(v, c, q), c.team, lying(c, q), c.rough] if not grey else (.55, .55, .52, 0, 0, .8); full[on] = True
    full = full.reshape(SIZE, SIZE)
    for _ in range(PAD + 1):                                             # what lies beside a piece takes the colour of its neighbours
        near, count = np.zeros_like(C), np.zeros((SIZE, SIZE))
        for axis in (0, 1):
            for s in (1, -1): f = np.roll(full, s, axis); near += np.roll(C, s, axis) * f[..., None]; count += f
        new = ~full & (count > 0); C[new] = near[new] / count[new][:, None]; full = full | new
    C[~full, :3] = C[full, :3].mean(0)
    if strip:
        colour, lies = links(strip, v); C[:strip, :, :3], C[:strip, :, 3], C[:strip, :, 4], C[:strip, :, 5] = .35 if grey else colour, 0, lies, .9
    C = np.clip(C, 0, 1); facts = np.dstack([C[..., 4], C[..., 5], np.zeros((SIZE, SIZE)), np.ones((SIZE, SIZE))]); return C[..., :4], facts.reshape(SIZE // 2, 2, SIZE // 2, 2, 4).mean((1, 3))

def light(v, c, a):
    """Shade where things touch, light on edges, dust below."""
    L = v.look; bare = np.clip(c.bare, 0, 1); col = c.col
    col = mix(col, L['dust'], L['dusty'] * (1 - step(0, 5, c.z + 1.2 * (cloud(c.P, .5, 21, 2) - .5))) * (1 - .6 * c.team))
    for *p, r in v.soot: k = step(1.25, .25, np.linalg.norm(c.P - V(*p), axis=1) / r + .9 * (cloud(c.P, .35, 40, 3) - .5)); col = mix(col, mix(np.broadcast_to(RUST, col.shape), SOOT, step(.3, .8, k)), .88 * k); c.team = c.team * (1 - .5 * k)
    rim = np.exp(-(c.edge / .2) ** 2) * step(.35, .8, a) * (.4 + .6 * step(-.2, .6, c.N[:, 2])) * (1 - bare); col = col * (1 + L['rim'] * rim)[:, None]
    shade = (L['deep'] + (1 - L['deep']) * a) * (L['side'] + (1 - L['side']) * step(-.3, .95, c.N[:, 2])); return np.clip(col * L['bright'] * shade[:, None] * (1 - (1 - shade)[:, None] * V(0, .03, .08)), 0, 1)
# Colour and share of the dust, a hint, since the drawing lays on that of the map; how light edges are; how dark what lies deep and what looks down gets; how bright all is. Of a track: its colour, how long a link is, and how many lie on the width of the picture. The drawing moves that
# by as many links as go over the ground.
LOOK = dict(dust=rgb(150, 138, 112), dusty=.12, rim=.18, deep=.28, side=.40, bright=1.05, track=rgb(112, 106, 94), pitch=1.5, links=4)


# ---------------------------------------------------------------- the file
def meshes(v):
    """{part: (places, normals, coordinates in the picture, triangles)}. v.stands, if there is one: a matrix by which all of it is moved when it has been painted, for an aircraft that stands on another model's lift"""
    out, stands = {}, getattr(v, 'stands', np.eye(4))
    def add(part, M, at, normal, uv, tri):
        rows = out.setdefault(part, [[], [], [], [], 0]); use, tri = np.unique(tri, return_inverse=True); tri = tri.reshape(-1, 3); rows[0].append(at[use] @ M[:3, :3].T + M[:3, 3]); rows[1].append(unit(normal[use] @ M[:3, :3].T)); rows[2].append(uv[use]); rows[3].append((tri[:, ::-1] if np.linalg.det(M[:3, :3]) < 0 else tri) + rows[4]); rows[4] += len(use)
    for p in v.pieces:
        for sh in p.sheets:
            for M in p.places: add(p.part, stands @ M, sh.at, sh.normal, sh.spot(sh.flat) / SIZE, sh.tri)
    for parts, sh, uv in v.tracks:
        for part, M in zip(parts, (np.eye(4), FLIP)): add(part, M, sh.at, sh.normal, uv, sh.tri)
    return {k: [np.concatenate(q) for q in rows[:4]] for k, rows in out.items()}

def extras(v, replaces):
    """What the drawing has to know of it (docs/own-models.md): whose place it takes, and what goes over the ground. Wheels that stand in a track have no tyres."""
    near = lambda q: round(float(q), 3); tyres = {}
    for x, y, wide, r in v.tyres:
        if not any(abs(y * 2 - t['apart']) < t['width'] for t in v.treads): tyres.setdefault((wide, y, r), set()).add(near(x))
    treads = [{k: near(q) if isinstance(q, float) else q for k, q in t.items()} for t in v.treads] + [dict(width=near(wide), apart=near(2 * y), link=near(r * math.pi / 12), pattern='tyre', axles=sorted(at, reverse=True)) for (wide, y, r), at in tyres.items()]
    return dict(replaces=replaces, lies='red', **({'without': v.without} if v.without else {}), **({'tread': treads[0]} if len(treads) == 1 else {'treads': treads} if treads else {}))

TINTS = {}          # {name of a mesh: three numbers by which its picture is multiplied}: finds.py, `patchwork`
def write(path, parts, picture, facts, name, extras, tight=False):
    """glTF has Y up: (x, y, z) -> (x, z, -y). The tracks are no parts of the game's model, so they hang on the bone at its foot, which all of them have. tight: where a corner stands takes eight bytes and not twelve, a thousandth of a unit beside it at most: a fifth less of a file with many things to choose from; and wheels that are alike lie in it once."""
    lay = lambda P: np.c_[P[:, 0], P[:, 2], -P[:, 1]]; out = bytearray(); views, acc = [], []
    def store(b): views.append(dict(buffer=0, byteOffset=len(out), byteLength=len(b))); out.extend(b); out.extend(bytes(-len(out) % 4)); return len(views) - 1
    def put_(a, kind, dtype, **k): a = np.ascontiguousarray(a, dtype); acc.append(dict(bufferView=store(a.tobytes()), componentType={'<f4': 5126, '<u2': 5123}[dtype], count=len(a), type=kind, **k)); return len(acc) - 1
    far = math.ceil(max(np.abs(q[0]).max() for q in parts.values()) * 8) / 8          # a short number, since each mesh says it
    def places(P):
        if not tight: P = P.astype('<f4'); return put_(P, 'VEC3', '<f4', min=P.min(0).tolist(), max=P.max(0).tolist())
        q = np.rint(P / far * 32767).astype('<i2'); acc.append(dict(bufferView=store(np.pad(q, ((0, 0), (0, 1))).tobytes()), componentType=5122, normalized=True, count=len(q), type='VEC3', min=q.min(0).tolist(), max=q.max(0).tolist())); views[-1]['byteStride'] = 8; return len(acc) - 1
    made, nodes, had = [], [], []; tints = [None, *dict.fromkeys(TINTS[k] for k in parts if k in TINTS)]
    if len(tints) > 8: raise ValueError(f'{len(tints) - 1} paints by `patchwork`: a file may have 8 materials, one of them the plain one, or the drawing leaves it out and the original stands there')
    def again(at, normal, uv, tri, tint):
        """(which mesh, how it lies) if these corners are there already, elsewhere or as in a mirror across the vehicle, as those of one wheel are those of all: then they lie in the file once."""
        mid = (at.min(0) + at.max(0)) / 2
        for i, (P, N, U, T, C, _) in enumerate(had):
            if C != tint or len(P) != len(at) or len(T) != len(tri) or np.abs(U - uv).max() > 1e-6 or (np.sort(T, 1) != np.sort(tri, 1)).any(): continue
            for side in (1, -1):
                if np.abs(P * (1, side, 1) - (at - mid)).max() < 2e-3 and np.abs(N * (1, side, 1) - normal).max() < 1e-3: return i, mid, side
        had.append((at - mid, normal, uv, tri, tint)); return None, mid, 1
    for part, (at, normal, uv, tri) in parts.items():
        i, mid, side = again(at, normal, uv, tri, TINTS.get(part)) if tight and len(tri) > 99 and not part.startswith('track_') else (None, None, 1); x, y, z = (0, 0, 0) if mid is None else mid
        if i is None:
            made.append(dict(name=part, primitives=[dict(attributes=dict(POSITION=places(lay(at - (x, y, z))), NORMAL=put_(lay(normal), 'VEC3', '<f4'), TEXCOORD_0=put_(np.c_[uv[:, 0], 1 - uv[:, 1]], 'VEC2', '<f4')), indices=put_(tri.ravel(), 'SCALAR', '<u2'), material=tints.index(TINTS.get(part)))])); i = len(made) - 1
            if mid is not None: had[-1] += (i,)
        else: i = had[i][5]
        nodes.append(dict(name=part, mesh=i, **(dict(scale=[far, far, far * side]) if tight else {}), **({'translation': [round(float(q), 4) for q in (x, z, -y)]} if mid is not None else {})))
    kind, paint = men.webp(picture, QUALITY); _, other = men.webp(facts, 80); is_webp = kind == 'image/webp'; webp = dict(extensionsUsed=['EXT_texture_webp'], extensionsRequired=['EXT_texture_webp']) if is_webp else {}
    free = [i for i, m in enumerate(nodes) if m['name'].startswith('track_')]; foot = len(nodes)
    nodes += [dict(name='ROOTTRANSFORM', children=free)] if free else []; skins = dict(skins=[dict(joints=[foot])]) if free else {}
    text = json.dumps(dict(asset=dict(version='2.0', generator='tools/models/vehicles'), scene=0, scenes=[dict(nodes=[i for i in range(len(nodes)) if i not in free], extras=extras)], nodes=nodes, meshes=made, **skins,
                           materials=[dict(name=f'{name}{i or str()}_army', pbrMetallicRoughness=dict(**({'baseColorFactor': [*map(float, t), 1]} if t else {}), baseColorTexture=dict(index=0), metallicRoughnessTexture=dict(index=1), metallicFactor=0, roughnessFactor=1)) for i, t in enumerate(tints)], textures=[dict(extensions=dict(EXT_texture_webp=dict(source=i))) if is_webp else dict(source=i) for i in (0, 1)], **webp,
                           images=[dict(name=f'{name}-colour', mimeType=kind, bufferView=store(paint), extras=dict(quality=QUALITY)), dict(name=f'{name}-facts', mimeType=kind, bufferView=store(other))], accessors=acc, bufferViews=views, buffers=[dict(byteLength=len(out))]), separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, len(text) + len(out) + 28) + struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(out), b'BIN\0') + bytes(out))
