# What aircraft need beside kit.py: bodies whose cross-section changes, wings, glass, engines, rotors, propellers and what hangs below a wing. `from vehicles.air import *` brings all of kit.py too.
#
# X is ahead, Y to the left, Z up, as everywhere. An aircraft banks, so one sees it from below as well: whoever imports this keeps its underside, and has it painted nearly as bright as its back, since the light of the game darkens it once more. No snow, dust or mud comes to lie on it.
import math
import numpy as np
from vehicles import kit as base
from vehicles.kit import *
from vehicles.crusader_parts import CHAR, CREAM, GLOWED, NAKED, Tank, burn, hinged, sooty, star, struck

WHITE, GREY, HOT, INSIDE_DARK = rgb(226, 226, 220), rgb(150, 152, 148), rgb(150, 84, 44), rgb(20, 20, 21)
SKY, DEPTH = rgb(126, 150, 168), rgb(17, 23, 29)          # what glass shows: the sky in it, and the dark below


class AllRound(base.Sky):
    """One looks at an aircraft from all sides: nothing is thrown away for looking down, and its shade is only where things touch."""
    def __init__(s, v):
        super().__init__(v); far = max(np.abs(np.concatenate([s.hull.reshape(-1, 3), s.turret.reshape(-1, 3)])).max(0)); s.SCALE = min(9., s.ROOM * .47 / (far * 1.25))
    def of(s, at, normal, turns, n=90, low=0, near=.2, alone=False, reach=5.): return super().of(at, normal, turns, n, -.95, near, alone, reach)
base.Sky = AllRound          # kit.finish looks it up there

def settled(sheets, least=math.radians(.3)):
    """The same shapes, where no two neighbouring faces are bent by next to nothing: either they are flat or they are bent by `least`. Nobody sees that, a corner moves by some hundredths of a unit and the normals stay. But the drawing (rims_of in
    rust/draw/src/shadow.rs) takes two faces that are bent by less than .256 degrees for one, also where the sun lights only one of them. Then a wall of the shadow is not there, and since an aircraft flies high, a bright slit runs through its shadow and a dark line over all the picture."""
    at = np.concatenate([sh.at for sh in sheets]); first = np.cumsum([0] + [len(sh.at) for sh in sheets]); _, one, where = np.unique(at.round(5), axis=0, return_index=True, return_inverse=True); where = where.ravel(); P = at[one]; P0 = P.copy()
    T = np.concatenate([where[sh.tri + f] for sh, f in zip(sheets, first)]); half, pairs = {}, []
    for t in T:
        for k in range(3):
            a, b, c = t[k], t[(k + 1) % 3], t[(k + 2) % 3]; d = half.pop((b, a), None)
            if d is None: half[a, b] = c
            else: pairs.append((a, b, c, d))
    if not pairs: return sheets
    A, B, C, D = np.array(pairs).T; P = P + np.random.default_rng(3).normal(size=P.shape) * 2e-5          # a round disc would pull each corner both ways alike
    for turn in range(600):
        e = P[B] - P[A]; long = np.maximum(np.linalg.norm(e, axis=1), 1e-9); n, m = np.cross(e, P[C] - P[A]), np.cross(P[D] - P[A], e); a, b = (np.maximum(np.linalg.norm(q, axis=1), 1e-9) for q in (n, m)); n, m = n / a[:, None], m / b[:, None]
        bend = np.arctan2((np.cross(n, m) * e).sum(1) / long, (n * m).sum(1)); bad = np.nonzero((np.abs(bend) > 2e-6) & (np.abs(bend) < least * .95) & (a > 1e-5) & (b > 1e-5))[0]
        if not len(bad): break
        move, count = np.zeros_like(P), np.zeros(len(P))
        for k in bad:          # each pair turns its two outer corners about their edge, and its edge the other way
            want = (least * 1.05 if bend[k] > 0 else -least * 1.05) - bend[k]; hc, hd = a[k] / long[k], b[k] / long[k]; u, v = (float(np.clip((P[q] - P[A[k]]) @ e[k] / long[k] ** 2, 0, 1)) for q in (C[k], D[k])); gc, gd = -n[k] / hc, -m[k] / hd
            rows = ((C[k], gc), (D[k], gd), (A[k], -(1 - u) * gc - (1 - v) * gd), (B[k], -u * gc - v * gd)); s = want / max(sum(g @ g for _, g in rows), 1e-9)
            for q, g in rows: move[q] += s * g; count[q] += 1
        P = P + move / np.maximum(count, 1)[:, None] * 1.2
    far = np.linalg.norm(P - P0, axis=1).max()
    if far > .06 or turn == 599: print(f'settled: moved by {far:.3f}, {len(bad)} of {len(pairs)} pairs still bent too little')
    return [Sheet(P[where[f:f + len(sh.at)]] if len(T) else sh.at, sh.normal, sh.flat, sh.tri, sh.edge) for sh, f in zip(sheets, first)]


class Craft(Tank):
    """An aircraft. Has all of `Vehicle` and `Tank` (`fires`, `holes`, `burns`). under: how many points of the picture what looks down gets, against what looks up. size, shift: for a sister of another size out of the same list: all is so much larger, and then lies so far ahead; paint still sees the places of the list. `fires` are drawn out by the wind (`trail`). `singed`, 0 to 1: how much smoke has drawn over all of it; `charred`, 0 to 1: it is burnt black from nose to tail, and only few places are still pale. `seared`: few deep black burns beside paint that is as pale as ever (`sear`). Once it has fires or burns, what stands on both sides gets a piece of the picture for each, since it has burnt on one of them only."""
    def __init__(v, coat, under=.5, size=1., shift=0., **k): super().__init__(coat, **k); v.under, v.size, v.shift, v.charred, v.seared = under, size, shift, 0., []; v.look.update(dusty=0., side=.74, deep=.3, rim=.1)
    def add(v, sheets, paint=None, at=None, both=False, fine=1., under=None):
        sheets = settled(sheets); coat = v.painter(paint); under = v.under if under is None else under; S = put((v.shift, 0, 0), np.eye(3) * v.size); places = [S @ M for M in ([np.eye(4)] if at is None else [at] if np.shape(at) == (4, 4) else at)]
        def skin(c):
            own = c.P; c.P = (own - V(v.shift, 0, 0)) / v.size; c.x, c.y, c.z = c.P.T; coat(c); smoke(c, v.singed); blackened(c, v.charred); burn(c, v.burns); trail(c, v.fires, .55 - .45 * v.charred); sear(c, v.seared); struck(c, v.holes); c.lies -= 1; c.P = own
        down = lambda sh: (sh.normal @ places[0][:3, :3].T)[:, 2].mean() < -.35 * v.size; right = [FLIP @ M for M in places if both]
        for q, k in (([sh for sh in sheets if not down(sh)], 1), ([sh for sh in sheets if down(sh)], under)):
            for some in ([places, right] if v.fires or v.seared else [places + right]):
                if q and some: Vehicle.add(v, [Sheet(sh.at, sh.normal, sh.flat, sh.tri, sh.edge) for sh in q], skin, some, False, fine * k)


# ---------------------------------------------------------------- bodies
def between(keys, at):
    """A smooth way through (x, value, value, ..) that never swings beyond its keys. at: for which x."""
    k = np.array(sorted(map(tuple, keys)), float); x, v, at = k[:, 0], k[:, 1:], np.asarray(at, float); h = np.diff(x); d = np.diff(v, axis=0) / h[:, None]; m = np.zeros_like(v)
    if len(x) > 2: a, b = d[:-1], d[1:]; m[1:-1] = np.where(a * b > 0, 2 * a * b / np.where(a * b > 0, a + b, 1), 0)
    m[0], m[-1] = d[0], d[-1]; i = np.clip(np.searchsorted(x, at, side='right') - 1, 0, len(h) - 1); H = h[i][:, None]; t = ((at - x[i]) / h[i])[:, None]
    return (1 + 2 * t) * (1 - t) ** 2 * v[i] + t * (1 - t) ** 2 * H * m[i] + t * t * (3 - 2 * t) * v[i + 1] + t * t * (t - 1) * H * m[i + 1]

def oval(wide, up, down, n=2., m=None, cols=16):
    """A cross-section as (y, z), from the left over the top to the right and back below: half its width, how far up and down. n: its roundness above (1 a roof, 2 an ellipse, 4 nearly a box), m: below. The widest places are the columns 0 and cols / 2."""
    a = np.radians(np.arange(cols) * 360 / cols); s, c = np.sin(a), np.cos(a); k = np.where(s >= 0, n, n if m is None else m); f = lambda q: np.sign(q) * np.abs(np.round(q, 9)) ** (2 / k); return np.c_[wide * f(c), np.where(s >= 0, up, down) * f(s)]

def loft(rings, hard=(), ends=(True, True)):
    """A body through closed rings of equally many corners, one behind the other. hard: columns along which it has an edge; between them it is round. ends: whether its first and its last ring are closed by a flat plate."""
    P = np.array(rings, float); R, N = P.shape[:2]; mid = P.mean(1); out = []
    def strip(Q, loop):
        n = men.normals(Q, loop); n = n * np.sign(((Q - mid[:, None]) * n).sum() or 1.); Q, n = (np.concatenate([q, q[:, :1]], 1) for q in (Q, n)) if loop else (Q, n); sh = grid(Q, n)
        if not loop: far = sh.flat[:, 1].max(); sh.edge = lambda q: np.minimum(np.abs(q[:, 1]), np.abs(far - q[:, 1]))
        return sh
    h = sorted(k % N for k in hard)
    out += [strip(P, True)] if not h else [strip(P[:, np.arange(a, b + 1) % N], False) for a, b in zip(h, h[1:] + [h[0] + N])]
    for on, f, other in ((ends[0], P[0], mid[1]), (ends[1], P[-1], mid[-2])):
        n = area(f)
        if on and np.linalg.norm(n) > .01: n = unit(n); f, n = (f, n) if n @ (f.mean(0) - other) > 0 else (f[::-1], -n); out.append(face(f, n))
    return out

def body(stations, rows=18, cols=16, hard=(), ends=(True, True), power=1.):
    """A fuselage along X out of few stations: (x, half width, height of its middle, up, down, roundness above, roundness below). What lies between them is found smoothly. rows: how many rings, or where (a list of x). power: more than 1 puts more rings to both ends."""
    k = np.array(sorted(stations), float); x = np.array(rows, float) if np.ndim(rows) else np.unique(np.r_[np.linspace(k[0, 0], k[-1, 0], rows), k[:, 0]]); q = between(k, x)
    return loft([np.c_[np.full(cols, X), oval(w, u, d, n, m, cols) + V(0, z)] for X, (w, z, u, d, n, m) in zip(x, q)], hard, ends)

def mouth(ring, lip=.12, deep=2., way=(-1, 0, 0)):
    """An open hole: (its rim, its inside), two lists of sheets. ring: the corners of its rim, as the ring of a body; lip: how thick that is; deep: how far it goes, along `way`. Paint the inside with `hollow`."""
    P = np.array(ring, float); mid = P.mean(0); w = unit(V(*way)); far = np.linalg.norm(P - mid, axis=1); inner = mid + (P - mid) * (1 - np.minimum(lip / np.maximum(far, 1e-6), .6))[:, None]; loop = lambda q: np.concatenate([q, q[:1]])
    walls = np.array([inner, inner + w * deep * .5, mid + (inner - mid) * .92 + w * deep]); n = unit(np.cross(np.roll(P, -1, 0) - np.roll(P, 1, 0), w)); n = n * np.sign((n * (mid - P)).sum(1))[:, None]
    back = walls[-1]; f = area(back); back = back if f @ -w > 0 else back[::-1]
    return [grid(np.array([loop(P), loop(inner)]), np.broadcast_to(-w, (2, len(P) + 1, 3)))], [grid(np.array([loop(q) for q in walls]), np.array([loop(n)] * 3)), face(back, -w)]

def hollow(at, way=(-1, 0, 0), colour=GREY * .45, deep=2.):
    """Paint of the inside of a hole: some colour at its rim, black further in. at: a place on the rim."""
    w, o = unit(V(*way)), V(*at)
    def skin(c): t = (c.P - o) @ w / deep; c.lay(c.all, mix(np.broadcast_to(colour, c.col.shape), INSIDE_DARK * .6, step(0, .55, t)), .95); c.bare = c.all
    return skin


# ---------------------------------------------------------------- wings
class Wing:
    """Wing, tailplane, fin or blade, out of its outline from above: stations (y, x of its leading edge, x of its trailing edge, z, how thick), from root to tip. It lies to the left; a fin is the same, set upright by `fin(..)`. bite: [(y, how deep), ..]: what is gone from its trailing edge; edge: the same for the leading one.
    `v.add(w.sheets, paint, both=True)`. In the paint `w.lead(c)`, `w.trail(c)`, `w.tip(c)` and `w.root(c)` say how far a point is from each edge, in units, as if nothing were gone, and `w.chord(c)` how far back it lies, 0 to 1."""
    SHAPE = ((0, 0), (.012, .3), (.05, .58), (.16, .9), (.38, 1), (.7, .62), (1, .04))          # how thick it is along its depth
    FLAT = ((0, 0), (.3, 1), (1, .1))
    def __init__(w, stations, shape=SHAPE, bite=(), edge=(), close=None):          # close: a word of old, for programs that still give it
        s = np.array(stations, float); w.whole = s
        for k, sign, cuts in ((2, 1, bite), (1, -1, edge)):
            if len(cuts): c = np.array(sorted(cuts), float); y = np.unique(np.r_[s[:, 0], c[:, 0]]); s = np.stack([y] + [np.interp(y, s[:, 0], s[:, j]) for j in range(1, 5)], 1); s[:, k] += sign * np.interp(y, c[:, 0], c[:, 1], 0, 0)
        w.s, w.cuts = s, [s[(s[:, 0] >= min(q[0] for q in cuts) - 1e-6) & (s[:, 0] <= max(q[0] for q in cuts) + 1e-6)][:, [k, 0]] for k, cuts in ((2, bite), (1, edge)) if len(cuts)]; f = np.array(shape, float); t = np.r_[f[::-1, 0], f[1:, 0]]; h = np.r_[f[::-1, 1], -f[1:, 1]] / 2; y, lead, trail, z, thick = s.T
        P = np.stack([lead - t[:, None] * (lead - trail), np.broadcast_to(y, (len(t), len(y))), z + h[:, None] * thick], -1); n = men.normals(P, False); n = n * np.sign(n[:len(f) - 1, :, 2].sum() or 1.); k = len(f)
        up = lambda q, s: unit(np.dstack([q[..., :2] * .4, s * np.maximum(q[..., 2:] * s, .8)])); above, below = up(n[:k], 1), up(n[k - 1:], -1)          # a rounded front edge that turns away from the sun would be a black line along the wing
        # It lies flat in the picture as it is seen from above, so its strips stay straight when the drawing leaves out faces. Its two sides do not touch: an open edge stays where it is, while a thin plate whose sides meet shrinks from its tip when it is far away.
        flat = P[..., :2].reshape(-1, 2); P = P.copy(); P[k - 1:, :, 2] -= .004; outline = lambda q: np.min([np.interp(q[:, 1], y, lead) - q[:, 0], q[:, 0] - np.interp(q[:, 1], y, trail), y[-1] - q[:, 1]], 0)
        # Its tip is one straight edge from front to back, and no row of short ones: the program keeps a border by the length of its edges, and the front corner would slide away along the wing.
        def side(rows, n):
            sh = grid(P[rows], n); number = np.arange(len(t) * len(y)).reshape(len(t), -1)[rows]; own = np.arange(number.size).reshape(number.shape); own[:, -1] = np.where(t[rows] < .5, own[t[rows].argmin(), -1], own[t[rows].argmax(), -1]); return Sheet(sh.at, sh.normal, flat[number.ravel()], own.ravel()[sh.tri], outline)
        top = np.arange(k); P[top] += V(0, 0, .002); w.top = side(top, above); P[top] -= V(0, 0, .002); w.under = side(np.arange(k - 1, len(t)), below); w.sheets = [w.top, w.under]
    def _at(w, c, k): return np.interp(c.b, w.whole[:, 0], w.whole[:, k])
    def lead(w, c): return w._at(c, 1) - c.a
    def trail(w, c): return c.a - w._at(c, 2)
    def tip(w, c): return w.s[-1, 0] - c.b
    def root(w, c): return c.b - w.s[0, 0]
    def torn(w, c):
        """How far a point is from where something has been shot away."""
        q = np.c_[c.a, c.b]; out = np.full(len(q), 99.)
        for line in w.cuts:
            for a, b in zip(line, line[1:]): d = b - a; t = np.clip(((q - a) @ d) / max(d @ d, 1e-9), 0, 1); out = np.minimum(out, np.linalg.norm(q - a - t[:, None] * d, axis=1))
        return out
    def chord(w, c): return w.lead(c) / np.maximum(w._at(c, 1) - w._at(c, 2), 1e-6)

def raised(sheets, M, k=.6):
    """Faces that hang out of the light, such as the outer side of a fin that leans: their normals turned towards the sky by k, or they are a black hole whenever the aircraft banks. M: where it stands."""
    up = M[:3, :3].T @ V(0, 0, 1); return [Sheet(sh.at, unit(sh.normal + k * up), sh.flat, sh.tri, sh.edge) for sh in sheets]

def parted(sheets, x):
    """What of these sheets lies ahead of x, and the rest, with the normals that they had together: two pieces, so that one of them can have more points of the picture."""
    out = [], []
    for sh in sheets:
        ahead = sh.at[sh.tri][:, :, 0].mean(1) > x
        for some, on in zip(out, (ahead, ~ahead)):
            if on.any(): use, tri = np.unique(sh.tri[on], return_inverse=True); some.append(Sheet(sh.at[use], sh.normal[use], sh.flat[use], tri.reshape(-1, 3), sh.edge))
    return out

def fin(at, lean=0.): """Where an upright Wing stands: its foot at `at`, its tip leaning to the left by so many degrees."""; return put(at, turned(('x', 90 - lean)))

def flaps(c, w, edges, back=.26, deep=.5):
    """The seams of flaps and ailerons along the trailing edge. edges: y of their ends; back: how much of the wing's depth they take."""
    q = w.chord(c) - (1 - back); on = step(0, .01, q); inside = band(min(edges), max(edges), c.b, .02); long = np.maximum(w.lead(c) + w.trail(c), .1)
    c.col = c.col * (1 - deep * inside * np.exp(-(q * long / .09) ** 2))[:, None]
    for y in edges: c.col = c.col * (1 - deep * on * np.exp(-((c.b - y) / .09) ** 2))[:, None]


# ---------------------------------------------------------------- glass
def pane(c, tint=SKY, deep=DEPTH, low=0., high=1.5, gleam=.75, side=1):
    """Glass: dark below, the sky in it above, a long soft gleam at one side (1 left, -1 right). low, high: between which heights it goes over."""
    t = step(low, high, c.z); c.lay(c.all, mix(np.broadcast_to(deep, c.col.shape), tint, .15 + .6 * t ** 1.4), .16); up = c.N[:, 2]; g = np.exp(-((c.N[:, 1] * side - .42) / .13) ** 2) * step(.35, .7, up); c.lay(g * gleam, mix(tint, WHITE, .75)); c.bare = c.all

def canopy(v, x, wide, z, high, peak=.5, frames=(), frame=None, crew=(), tint=SKY, rows=11, cols=9, n=2.1, at=None, thick=.13, fine=1.4, drop=(0., 0.), gleam=.75):
    """A bubble of glass from x[0] to x[1], half its width, the height of its foot and how high it stands above that. peak: where it is highest, 0 behind to 1 ahead. frames: places along it with a bow; crew: where somebody sits under it. drop: how far its foot goes down behind and ahead."""
    t = .5 - .5 * np.cos(np.linspace(0, np.pi, rows)); q = np.where(t < peak, (t - peak) / peak, (t - peak) / (1 - peak)); h = np.sqrt(np.clip(1 - np.abs(q) ** 2.2, 0, 1)); a = np.radians(np.linspace(0, 180, cols)); f = lambda k: np.sign(k) * np.abs(np.round(k, 9)) ** (2 / n); X = x[0] + (x[1] - x[0]) * t; foot = z - drop[0] * (1 - t) - drop[1] * t
    net = np.stack([np.stack([np.full(cols, X[i]), wide * max(h[i], .02) ** .8 * f(np.cos(a)), foot[i] + high * h[i] * f(np.sin(a))], -1) for i in range(rows)])
    frame_ = v.painter(frame)
    def skin(c):
        frame_(c); own = c.col.copy(), c.team.copy(); pane(c, tint, low=z + high * .1, high=z + high, gleam=gleam)
        for p in crew: up = step(0, .5, c.N[:, 2]); c.lay(.45 * up * step(1.1, .6, np.maximum(np.abs(c.a - p + .8) / .75, np.abs(c.b) / .5)), DEPTH * .7); c.lay(.5 * up * step(1.25, .55, np.hypot((c.a - p) / .4, c.b / .36)), WHITE * .85)
        k = np.max([step(thick + .03, thick - .03, np.abs(c.a - p)) for p in frames] + [0 * c.a], 0); c.col = mix(c.col, own[0], k); c.team = own[1] * k; c.rough = c.rough + (.7 - c.rough) * k
    v.add(soft(net), skin, at, fine=fine)


def cockpit(v, stations, bows, bar=rgb(190, 198, 184), frame=DARK, crew=(), tint=rgb(104, 120, 132), deep=rgb(24, 29, 34), wide=.17, at=None, fine=1.6):
    """A cockpit of flat panes: hard edges, a flat windscreen, dark glass with a soft piece of sky in some panes and not in others. stations, from behind to ahead: ((x of its foot, x of its roof), (half its width at the foot, the shoulder, the roof), (height of the three)); the first is its hard rear edge, the last the foot of the windscreen.
    bows: which stations wear a pale bar; the other edges have a narrow one of `frame`. crew: where somebody sits. Glass in a round bubble has one smooth shine and is an egg from above."""
    ring = lambda q: [(x, s * w, z) for s in (1, -1) for x, w, z in (lambda t: t if s > 0 else t[::-1])([(q[0][0], q[1][0], q[2][0]), (q[0][0] + (q[0][1] - q[0][0]) * (q[2][1] - q[2][0]) / max(q[2][2] - q[2][0], .01), q[1][1], q[2][1]), (q[0][1], q[1][2], q[2][2])])]
    R = np.array([ring(q) for q in stations], float); mid = R.mean((0, 1)) - V(0, 0, 1); panes = []
    for a, b in zip(R, R[1:]):
        for j in range(5): f = np.array([a[j], a[j + 1], b[j + 1], b[j]]); n = unit(area(f)); panes.append(face(f, n) if n @ (f.mean(0) - mid) > 0 else face(f[::-1], -n))
    f = R[0]; n = unit(area(f)); end = face(f, n) if n[0] < 0 else face(f[::-1], -n); top = R[..., 2].max(); lines = [(V(*q[0], 0)[:2], V(q[2][0], q[2][2], 0)[:2]) for q in (stations[i] for i in bows)]
    def skin(c):
        side = np.abs(c.N[:, 1]); t = step(R[0, 0, 2], top, c.z); flow = c.x * .55 + c.z * .9 + .5 * (cloud(c.P, .7, 31, 2) - .5); c.lay(c.all, mix(np.broadcast_to(deep, c.col.shape), tint, .12 + .5 * t ** 1.5), .5)
        c.lay(.5 * np.maximum(band(.0, .5, (flow * .42) % 1, .12) * step(.35, .7, side) * t, .35 * step(.8, .2, side) * step(.2, .8, c.N[:, 0])), tint * 1.5)
        for p in crew: c.lay(.7 * step(1.15, .7, np.hypot((c.x - p) / .62, c.y / .42)) * step(.5, .8, c.N[:, 2]), rgb(150, 152, 140))
        c.lay(step(.1, .06, c.edge), frame, .8)
        for (x0, x1), (z0, z1) in lines: c.lay(step(wide + .04, wide - .02, np.abs(c.x - x0 - (x1 - x0) * np.clip((c.z - z0) / (z1 - z0), 0, 1)) * (z1 - z0) / math.hypot(x1 - x0, z1 - z0)), bar, .8)
        c.bare = c.all
    v.add(panes, skin, at, fine=fine); v.add([end], lambda c: (c.lay(c.all, frame), c.lay(step(.2, .14, c.edge), bar * .8)), at, fine=.8)


# ---------------------------------------------------------------- engines
AFT = about('z', 180)                                                    # X of a round body looks back
def petals(c, count, r, x):
    """The leaves of a nozzle, painted: dark joints from x[0] to x[1] along its axis."""
    a = np.arctan2(c.b, c.c) * count / (2 * np.pi) % 1; c.col = c.col * (1 - .5 * np.exp(-(np.minimum(a, 1 - a) * 2 * np.pi * r / count / .07) ** 2) * band(*x, c.a, .05))[:, None]

def nozzle(v, at, r, long, end=.78, paint=None, leaves=12, glow=.6, deep=None, cols=16, **k):
    """The back of a jet engine. at: where it begins, X looking out of it (`put(place, AFT)` for one that looks back); r: its radius there; end: that of its mouth, as a share; glow: how red it is inside. It is open."""
    d = long * 1.1 if deep is None else deep; coat = v.painter(STEEL * .62 if paint is None else paint); e = r * end
    def skin(c): coat(c); petals(c, leaves, r, (long * .3, long)); c.col = c.col * (1 - .35 * step(long * .55, long, c.a))[:, None]; c.rough = c.all * .5
    def inside(c): q = np.hypot(c.b, c.c) / e; t = (long - c.a) / d; c.lay(c.all, mix(np.broadcast_to(INSIDE_DARK, c.col.shape), HOT, glow * (band(.55, .98, q, .2) * step(.35, .9, t) + .25 * step(.3, 1, t))), .9); c.bare = c.all
    v.round([(0, r), (long * .35, r), (long, e), (long + .02, e * .97), (long, e * .9)], at, skin, cols, w=.03, **k); v.round([(long, e * .9), (long - d, e * .84), (long - d, 0)], at, inside, cols, w=0, **{**k, 'fine': k.get('fine', 1) * .8})          # a profile that goes back is seen from within

def fan(v, at, r, blades=18, lip=.1, deep=.8, paint=None, colour=STEEL * .8, cols=18, **k):
    """The front of a jet engine: a rim, a dark duct, the fan with its cone. at: X looking out of it."""
    i = r - lip; coat = v.painter(paint)
    def skin(c): q = np.hypot(c.b, c.c) / i; a = (np.arctan2(c.b, c.c) * blades / (2 * np.pi) + q * .9) % 1; c.lay(c.all, mix(np.broadcast_to(INSIDE_DARK, c.col.shape), colour, step(.62, .3, a) * band(.3, .96, q, .05))); c.lay(step(.34, .28, q), colour * 1.1); c.lay(step(.11, .07, q), WHITE); c.bare = c.all
    v.round([(-.02, r), (.12, r - lip * .45), (.02, i)], at, coat, cols, w=0, **k); v.round([(.02, i), (-deep, i)], at, lambda c: (c.lay(c.all, INSIDE_DARK * 1.4), setattr(c, 'bare', c.all)), cols, w=0, **k)
    v.round([(-deep + .03, i), (-deep + .09, i * .3), (-deep + .3, i * .2), (-deep + .45, 0)], at, skin, cols, w=0, **k)


# ---------------------------------------------------------------- what turns
def blade(y, chord, thick=.12, twist=0., droop=0., tip=.8, back=.3, shape=((0, 0), (.25, 1), (1, .1)), count=4):
    """One blade that lies to the left of its axis: from y[0] to y[1]. twist: by how many degrees it is turned at its root, and at its tip (two numbers); droop: how far its tip hangs; tip: its depth there, as a share; back: how much of it lies before the axis."""
    a, b = twist if np.ndim(twist) else (twist, twist); rows = []
    for t in np.linspace(0, 1, count): rows.append((y[0] + (y[1] - y[0]) * t, chord * back * (1 + (tip - 1) * t), -chord * (1 - back) * (1 + (tip - 1) * t), -droop * t * t, thick * (1 - .4 * t)))
    w = Wing(rows, shape); turn = np.radians(a + (b - a) * np.linspace(0, 1, count))
    for sh in w.sheets:
        q = np.radians(np.interp(sh.at[:, 1], np.array(rows)[:, 0], np.degrees(turn))); z0 = np.interp(sh.at[:, 1], np.array(rows)[:, 0], np.array(rows)[:, 3]); s, k = np.sin(q), np.cos(q)
        sh.at, sh.normal = (np.stack([A[:, 0] * k - (A[:, 2] - off) * s, A[:, 1], A[:, 0] * s + (A[:, 2] - off) * k + off], 1) for A, off in ((sh.at, z0), (sh.normal, 0 * z0)))
    return w

def rotor(v, at, r, blades=4, chord=.8, root=.9, twist=0., droop=.4, thick=.12, paint=None, tips=None, hub=.55, high=.5, turn=0., tip=.9, metal=STEEL * .6, fine=.8):
    """A rotor about the Z of `at`, which has to be the bone that turns: blades, all with one piece of the picture, and a hub with its grips. tips: the colour of the last unit of each. turn: how the first one stands."""
    coat = v.painter(rgb(46, 47, 46) if paint is None else paint); w = blade((root, r), chord, thick, twist, droop, tip)
    def skin(c): coat(c); tips is not None and c.lay(step(r - 1.05, r - .95, c.b), tips)
    stands = [at @ put((0, 0, 0), turned(('z', turn + k * 360 / blades))) for k in range(blades)]; v.add(w.sheets, skin, stands, fine=fine)
    v.round([(-high * .6, hub * .7), (-high * .2, hub), (high * .3, hub), (high * .6, hub * .5), (high, hub * .3), (high, 0)], at @ put((0, 0, 0), UP), metal, 12, w=.04)
    v.box((-chord * .22, chord * .22), (hub * .5, root + .5), (-thick * 1.1, thick * 1.1), metal, w=.04, at=stands, fine=.6)

def propeller(v, at, r, blades=3, chord=.7, spinner=.5, long=1.1, paint=None, tips=rgb(216, 176, 40), twist=(50, 18), turn=90., metal=None, fine=.8):
    """A propeller about the X of `at`, which has to be the bone that turns and looks ahead: blades and the cone over its hub."""
    coat = v.painter(rgb(44, 44, 43) if paint is None else paint); w = blade((spinner * .6, r), chord, .14, twist, 0, .7, .4)
    def skin(c): coat(c); tips is not None and c.lay(step(r - .75, r - .65, c.b), tips)
    v.add(w.sheets, skin, [at @ put((0, 0, 0), turned(('y', 90), ('x', turn + k * 360 / blades))) for k in range(blades)], fine=fine)
    v.round([(-.35, 0), (-.35, spinner), (long * .25, spinner * .95), (long * .65, spinner * .6), (long * .95, spinner * .18), (long, 0)], at, metal if metal is not None else coat, 12, w=.03)


# ---------------------------------------------------------------- what hangs below it
def store(v, at, profile, paint=None, fins=4, tail=(0, 1), reach=.5, sweep=.4, turn=45., front=None, cols=10, fin_paint=None, both=False, fine=.8):
    """A missile, a bomb, a tank: round about the X of `at`, by (x, radius) from its back to its front. fins: how many; tail: from which x to which x; reach: how far they stand out of it; sweep: how much shorter their outer edge is ahead. front: the same as (tail, reach, sweep) for a second set."""
    v.round(profile, at, paint, cols, w=.03, both=both, fine=fine); p = np.array(profile, float)
    for (a, b), out, back in [(tail, reach, sweep)] * bool(fins) + ([front] if front else []):
        q = np.interp((a + b) / 2, p[:, 0], p[:, 1]); w = Wing([(q * .7, b, a, 0, .09), (q + out, b - back, a, 0, .05)], Wing.FLAT); v.add(w.sheets, paint if fin_paint is None else fin_paint, [at @ put((0, 0, 0), turned(('x', turn + k * 360 / fins))) for k in range(fins)], both=both, fine=fine * .8)

def missile(v, at, long, r, paint=None, blunt=False, **k):
    """A slim missile, `at` its middle."""
    h = long / 2; nose = [(h - r * 2.2, r), (h - r, r * .82), (h - r * .25, r * .45), (h, 0)] if blunt else [(h - r * 5, r), (h - r * 2, r * .62), (h, 0)]
    store(v, at, [(-h, 0), (-h, r * .8), (-h + .1, r)] + nose, paint, **{**dict(tail=(-h + .1, -h + long * .16), reach=r * 1.7, sweep=long * .07), **k})

def bomb(v, at, long, r, paint=None, **k):
    """A fat bomb with a tail cone, `at` its middle."""
    h = long / 2; store(v, at, [(-h, 0), (-h, r * .42), (-h * .35, r * .96), (0, r), (h * .4, r * .9), (h * .75, r * .55), (h, 0)], paint, **{**dict(tail=(-h, -h * .45), reach=r * .8, sweep=long * .1), **k})

def pylon(v, x, y, z, wide=.16, paint=None, both=True, slant=.35, **k):
    """What holds a bomb: a narrow plate from z[0] up to z[1]."""
    a, b = x; s = (b - a) * slant; v.hull([(a, z[1]), (a + s * .4, z[0]), (b - s, z[0]), (b, z[1])], (y - wide, y + wide), paint, w=.04, both=both, **{'fine': .6, **k})

def gear(v, foot, r, wide, top, twin=0., paint=WHITE * .85, both=False, leg=.13):
    """A leg of the landing gear: its wheel stands at `foot` (the middle of the wheel), its strut goes up to `top`. twin: how far two wheels are apart. They press nothing into the ground."""
    f, t = V(*foot), V(*top); v.tube([f, f + (t - f) * .5, t], [leg * .8, leg, leg * 1.3], paint, 6, both=both)
    def skin(c): q = np.hypot(c.b, c.c) / r; c.lay(c.all, RUBBER); c.lay(step(.6, .52, q), WHITE * .7); c.lay(step(.2, .12, q), DARK)
    v.round([(-wide / 2, 0), (-wide / 2, r * .6), (-wide * .36, r), (wide * .36, r), (wide / 2, r * .6), (wide / 2, 0)], [put(f + V(0, s * twin / 2, 0), LEFT) for s in ((1, -1) if twin else (0,))], skin, 12, w=0, both=both, fine=.7)


# ---------------------------------------------------------------- paint
def smoke(c, much):
    """Smoke that has drawn backwards over all of it, in long soft streaks."""
    if much: sooty(c, SOOT * 1.3, much * step(.4, .64, cloud(c.P * V(.17, 1, .8), .55, 77, 3)) * (1 - .8 * c.team) * (1 - getattr(c, 'spared', 0)))

def blackened(c, much):
    """Burnt black all over, in clouds of soot, with few places where the paint still shows, a little more of them ahead, before the fire. The army's colour stays."""
    if much: sooty(c, mix(np.broadcast_to(CHAR * 1.5, c.col.shape), GREY * .42, step(.48, .72, cloud(c.P * V(.45, 1.1, 1), .5, 78, 4))), much * (1 - .6 * step(.54, .74, cloud(c.P * V(.4, 1, 1), .34, 79, 4) + .07 * step(4, 9, c.x))) * (1 - .9 * c.team) * (1 - getattr(c, 'spared', 0)))

def trail(c, fires, rust=.55):
    """What a fire leaves on an aircraft: black where it burns, drawn out backwards by the wind, a little rust beside it (`rust`, its share), and nothing elsewhere. fires: (x, y, z, radius, and how large the hole is that a shell has torn there, or 0), as for a tank."""
    for x, y, z, r, hole in fires:
        on = 1 - getattr(c, 'spared', 0); back = x - c.x; d = np.sqrt(np.where(back > 0, back / 2.4, back / .75) ** 2 + (c.y - y) ** 2 + ((c.z - z) * .6) ** 2) / r
        k = 1 - d + 1.1 * (cloud(c.P * V(.22, 1.5, 1), .9, 61, 3) - .5) * step(0, .5, d); c.lay(on * (1 - c.team) * rust * band(-.08, .2, k, .08) * step(.42, .58, cloud(c.P, .7, 64, 2)), GLOWED)
        team = c.team * (1 - .75 * step(.1, .5, k)); sooty(c, mix(np.broadcast_to(CHAR, c.col.shape), SOOT * 1.5, step(.45, .65, cloud(c.P * V(.3, 1.4, 1), 1, 65, 2))), on * step(-.05, .45, k) * (1 - .25 * c.team)); c.team = team; c.bare = np.maximum(c.bare, on * step(.1, .5, k))
        if hole: q = np.linalg.norm((c.P - V(x, y, z)) * V(.7, 1, 1), axis=1) / hole * (1 + 1.9 * (cloud(c.P, 1.1, 9, 3) - .5)); c.lay(band(.86, 1.16, q, .08) * step(.05, .6, (c.x - x) / hole + 1.1 * (cloud(c.P, 1.2, 11, 2) - .5)) * .9, NAKED * .85); c.lay(step(.92, .8, q), CHAR * .4)

def sear(c, burns):
    """Burns that one sees from afar: black, with a hard ragged edge ahead, drawn out backwards by the wind until they fade, flakes of bare paint beside them, and all the rest as pale as before. One even tone of soot over everything is another coat of paint; rust shows only as a thin rim at the hole.
    burns: (x, y, z, radius, how many of that radius it runs back, and how large the hole is, or 0). Few and unlike, each where one sees why. `c.spared` and most of the army's colour stay."""
    if not burns: return
    keep = np.maximum(.72 * c.team, getattr(c, 'spared', 0)); broad = cloud(c.P * V(.45, 1, .7), .62, 51, 3) - .5; fine = cloud(c.P * V(.7, 1.15, 1), 1.5, 52, 3) - .5; d, far = np.full(len(c.x), 9.), np.zeros(len(c.x))
    for x, y, z, r, long, _ in burns:
        back = np.clip((x - c.x) / (r * long), 0, 1); w = np.hypot(c.y - y, .8 * (c.z - z)) / (r * (1 - .5 * back)); q = np.hypot(np.where(c.x > x, (c.x - x) / (r * .75), (x - c.x) / (r * long)), w); far = np.where(q < d, back, far); d = np.minimum(d, q)
    d = d + 1.25 * broad + .9 * fine; black = step(1.02, .84 - .5 * far, d) * (1 - keep); c.col = c.col * (1 - .42 * step(1.5, 1, d) * (1 - keep))[:, None]
    c.lay(.55 * band(1.04, 1.42, d, .1) * step(.02, .12, fine) * step(.75, .4, far) * (1 - keep), NAKED * .86); sooty(c, CHAR, .97 * black); c.rough = np.maximum(c.rough, black); c.bare = np.maximum(c.bare, black)
    for x, y, z, _, _, hole in burns:
        if not hole: continue
        q = np.linalg.norm((c.P - V(x, y, z)) * V(.62, 1, 1), axis=1) / hole * (1 + 1.5 * (cloud(c.P, 1.2, 9, 3) - .5)); lit = step(-.1, .6, (c.x - x) / hole + 1.2 * (cloud(c.P, 1.2, 11, 2) - .5))
        c.lay(.7 * band(.98, 1.22, q, .1) * step(.42, .56, cloud(c.P, .9, 12, 2)) * (1 - lit) * (1 - keep), GLOWED * .6); c.lay(.7 * band(.92, 1.15, q, .07) * lit * step(.4, .5, cloud(c.P, .9, 13, 2)) * (1 - keep), NAKED * .75); c.lay(step(.95, .85, q) * (1 - getattr(c, 'spared', 0)), CHAR * .3)

def ragged(c, way, black=1.2, bare=.16):
    """Along an edge where something has been torn off: bare metal at the edge itself, then black that grows thin. way: how far a point is from it."""
    k = way + .5 * (cloud(c.P, .7, 71, 3) - .5); sooty(c, CHAR, .92 * step(black, black * .35, k)); c.lay(step(bare + .05, bare, way + .12 * (cloud(c.P, 2.2, 72, 1) - .5)), NAKED * .92); c.team = c.team * step(0, .3, k); c.bare = np.maximum(c.bare, step(black, 0, way))

def shield(x, y, wide, high):
    """How far a place is from a shield whose point lies at -y. Inside it is below 0."""
    q = np.array([(0, -.5), (.3, -.27), (.47, .02), (.5, .5), (-.5, .5), (-.47, .02), (-.3, -.27)]) * (wide, high); d = np.roll(q, -1, 0) - q; n = unit(np.c_[d[:, 1], -d[:, 0]]); return np.max([(x - a[0]) * m[0] + (y - a[1]) * m[1] for a, m in zip(q, n)], 0)

def mark(c, x, y, wide=2.4, field=rgb(60, 66, 66), sign=CREAM, k=.8, on=None):
    """America's made-up badge, painted flat: a star on a shield, its point astern. x, y: units ahead of its middle and to its left (arrays)."""
    on = c.N[:, 2] > 0 if on is None else on; d = shield(y, x, wide, wide * 1.08); c.lay(on * step(.05, -.05, d) * k, field); c.lay(on * step(.05, -.05, star(y, x - wide * .07, wide * .39)) * k, sign)

def plates(c, ways, deep=.28, wide=.1):
    """Joints between large plates, soft, where one of these ways is 0. Wide enough to be seen, and few."""
    for d in ways: c.col = c.col * (1 - deep * np.exp(-(d / wide) ** 2))[:, None]

def edged(c, way, wide, colour, soft=.06, team=False):
    """A strip of another colour along an edge: way is how far a point is from it."""
    c.lay(step(wide + soft, wide - soft, way), ARMY if team else colour, team=team)
