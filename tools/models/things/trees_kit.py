# The toolbox of our trees (trees.py has the kinds). A family of kinds shares one picture of 512 by 512 points, a Page: sprays of leaves, boughs or fronds and some bark, painted here out of single leaves. A Tree is a trunk, some
# branches and bent sheets with such a spray on each, whose light is that of the round crown and not that of the sheet, and its simpler form for afar. `write` makes the file that docs/own-models.md describes under "Trees".
import io, json, math, os, struct, sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [p for p in (HERE, os.path.dirname(HERE)) if p not in sys.path]
import trees_look as looks

unit = lambda v: np.asarray(v, float) / max(np.linalg.norm(v), 1e-9)
mix = lambda a, b, t: np.asarray(a, float) + (np.asarray(b, float) - np.asarray(a, float)) * t
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
def turned(axis, angle):
    """The matrix that turns by so much round an axis."""
    x, y, z = unit(axis); c, s = math.cos(angle), math.sin(angle); K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]]); return np.eye(3) + s * K + (1 - c) * K @ K

# ---------------------------------------------------------------- painting
def gone_on(colours, known):
    """The colours of what is known go on into what is not, the mean of those around each point."""
    full, known = colours * known[..., None], known.copy()
    around = lambda m: (lambda p: sum(p[1 + i:m.shape[0] + 1 + i, 1 + j:m.shape[1] + 1 + j] for i in (-1, 0, 1) for j in (-1, 0, 1)))(np.pad(m, ((1, 1), (1, 1), (0, 0))))
    while not known.all(): g = around(known.astype(float)[..., None]); new = ~known & (g[..., 0] > 0); full[new] = (around(full) / np.maximum(g, 1))[new]; known |= new
    return full

class Canvas:
    """A field of the picture, painted with little faces in space: x to the right, y up, z towards who looks, all from -1 to 1 along its shorter side."""
    def __init__(self, width, height, fine=4): self.w, self.h, self.fine = width, height, fine; self.P, self.C = [], []
    def faces(self, points, triangles, colours):
        """colours: one for each corner"""
        p, c = np.asarray(points, float), np.asarray(colours, float); t = np.asarray(triangles, int); self.P.append(p[t]); self.C.append(np.broadcast_to(c, (len(p), 3))[t])
    def done(self):
        """Red, green, blue and alpha, 0 to 255. Where nothing is the colours of the edge go on, or each leaf would have a rim."""
        import ctypes
        f = self.fine; w, h = self.w * f, self.h * f; k = min(w, h) / 2; P, C = np.concatenate(self.P), np.concatenate(self.C); n = len(P)
        V = np.zeros((n, 3, 8), 'f4'); V[..., 0] = w / 2 + P[..., 0] * k; V[..., 1] = h / 2 - P[..., 1] * k; V[..., 2] = 4 + P[..., 2]; V[..., 5:] = C; V = np.ascontiguousarray(V)
        white = np.ones((1, 1, 4), 'f4'); near, out = np.zeros((h, w), 'f4'), np.zeros((h, w, 4), 'f4'); q = lambda a: a.ctypes.data_as(ctypes.c_void_p)
        looks.lib().draw_trees(n, q(V), 1, (ctypes.c_void_p * 1)(white.ctypes.data), (ctypes.c_int * 1)(1), (ctypes.c_float * 1)(.5), f, w, h, 0, q(near), q(out), ctypes.byref(ctypes.c_double(0)))
        s = out.reshape(self.h, f, self.w, f, 4).sum((1, 3)); a = s[..., 3:] / f ** 2; c = s[..., :3] / np.maximum(s[..., 3:], 1); there = a[..., 0] > 0
        return np.concatenate([gone_on(c, there).clip(0, 1), a], -1) * 255

def exposed(field, share=.88, bright=.97):
    """As bright as it can be: so large a share of its points is darker than `bright`. A tree's colour can only take away from it."""
    on = field[..., 3] > 128; field[..., :3] = (field[..., :3] * (bright * 255 / np.quantile(field[on][:, :3].max(-1), share))).clip(0, 255); return field

def leaf(canvas, foot, along, face, long, wide, colour, fold=.35, bend=.25, blunt=.9, rib=.14, light=(.25, .62, .74), steps=5):
    """A single leaf with a fold along its rib, lit: `face` is the side that one sees."""
    along = unit(along); side = unit(np.cross(along, face)); face = np.cross(side, along); light = unit(light); P, C, T = [], [], []
    for i in range(steps + 1):
        t = i / steps; half = wide * math.sin(math.pi * t ** blunt) if 0 < i < steps else 0; mid = np.asarray(foot) + along * long * t - face * bend * long * t * t
        for s in (-1, 1):
            n = unit(face - side * s * fold + along * bend * t); shine = .46 + .54 * max(float(n @ light), 0) + .10 * max(float(n[1]), 0)
            P += [mid, mid + side * s * half + face * fold * half]; C += [np.asarray(colour) * shine * (1 + rib), np.asarray(colour) * shine * (.94 if t < .5 else .86)]
    for i in range(steps):
        for s in (0, 2): a, b = 4 * i + s, 4 * i + 4 + s; T += [(a, a + 1, b), (b, a + 1, b + 1)]
    canvas.faces(P, T, C)

def twig(canvas, a, b, thick, colour, thin=.5):
    """A straight piece of wood"""
    a, b = np.asarray(a, float), np.asarray(b, float); s = unit(np.cross(b - a, (0, 0, 1))) * thick; lit = np.asarray(colour)
    canvas.faces([a - s, a + (0, 0, thick * .6), a + s, b - s * thin, b + (0, 0, thick * .6), b + s * thin], [(0, 1, 3), (3, 1, 4), (1, 2, 4), (4, 2, 5)], [lit * .6, lit, lit * .8] * 2)

class Page:
    """The picture of a family. `put` lays a field into it and says where it lies. Wood lies apart from all else (FREE), and a sheet of it keeps inside of its edge (BARK): in the smaller forms of the picture neighbours run into each other, and then a thin
    line of bark stands beside a leaf. No point has less alpha than HOLE: one browser (WebKit) forgets the colour of what has none, and leaves get black edges."""
    SIDE, FREE, BARK, HOLE = 512, 16, 4, 28
    def __init__(self): self.fields, self.at, self.wood, self.fitted, self._points = [], {}, [], None, None
    def put(self, name, x, y, field, is_wood=False):
        h, w = field.shape[:2]; self.fields.append((x, y, field, is_wood)); self._points = None; self.at[name] = (x, y, w, h, self.BARK if is_wood else .75)
        if is_wood: self.wood.append((x, y, w, h))
        return self
    @property
    def points(self):
        """All of it. What is empty has the colours of the leaves beside it."""
        if self._points is None:
            p, known = np.zeros((self.SIDE, self.SIDE, 4)), np.zeros((self.SIDE, self.SIDE), bool)
            for x, y, f, is_wood in self.fields:
                if not is_wood: h, w = f.shape[:2]; p[y:y + h, x:x + w] = f; known[y:y + h, x:x + w] = True
            p[..., :3] = gone_on(p[..., :3], known)
            for x, y, f, is_wood in self.fields:
                if is_wood: h, w = f.shape[:2]; p[y:y + h, x:x + w] = f
            p[..., 3] = np.maximum(p[..., 3], self.HOLE); self._points = p
        return self._points
    def uv(self, name, s, t):
        """s from left to right, t from below to above, 0 to 1"""
        x, y, w, h, e = self.at[name]; s, t = np.asarray(s, float), np.asarray(t, float); return np.stack([x + e + s * (w - 2 * e), y + h - .75 - t * (h - 1.5)], -1) / self.SIDE
    def beside_wood(self, mesh):
        """So many points lie free between the wood in the picture and the nearest sheet of leaves of this mesh"""
        y, x = np.mgrid[0:self.SIDE, 0:self.SIDE] + .5; uv = mesh['uv'][mesh['T']] * self.SIDE; leaves = np.zeros((self.SIDE,) * 2, bool)
        for a, b, c in uv:
            m = (a + b + c) / 3
            if any(X <= m[0] <= X + w and Y <= m[1] <= Y + h for X, Y, w, h in self.wood): continue
            side = lambda p, q: (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]); q = np.stack([side(a, b), side(b, c), side(c, a)]); leaves |= (q >= 0).all(0) | (q <= 0).all(0)
        at = np.argwhere(leaves); return min((int(np.maximum(np.maximum(Y - 1 - at[:, 0], at[:, 0] - Y - h), np.maximum(X - 1 - at[:, 1], at[:, 1] - X - w)).min()) for X, Y, w, h in self.wood), default=self.SIDE) if len(at) else self.SIDE
    def levels(self): return looks.levels(self.points.round())
    def cuts(self):
        """How much alpha a point has to have in each smaller form of the picture, so that as large a share of it stays as in the large one: else trees grow thick, or thin, with distance. `fit` has it more exactly, for one tree."""
        if self.fitted: return self.fitted
        L = self.levels(); share = (L[0][..., 3] >= looks.CUT).mean(); out = [looks.CUT]
        for l in L[1:]: a = np.sort(l[..., 3].ravel())[::-1]; out.append(float(a[min(int(share * len(a)), len(a) - 1)]) if len(a) >= 64 else out[-1])
        return [round(float(np.clip(c, .2, .8)), 3) for c in out]
    def fit(self, mesh, middle, rounds=7):
        """From now on `cuts` are those with which this tree covers as much for its size from every distance, as it is drawn."""
        self.fitted = None; cuts = np.array(self.cuts()); fine, ks = fineness(mesh), range(1, 7); covers = lambda s, cuts: np.mean([looks.look([(dict(mesh, cuts=list(cuts)), (0, 0, 0), 0, 1)], turn=90 * k + 20, middle=middle, scale=s, far=looks.FAR * 3.4 / s, size=(int(60 * s) + 8, int(75 * s) + 8), fine=max(2, min(6, round(8 / s))), is_bare=True)[1][0] for k in range(4)]) / s ** 2
        want = covers(fine * .75, cuts)
        for _ in range(rounds):
            for k in ks: cuts[k] = np.clip(cuts[k] + .30 * (covers(fine / 2 ** k, cuts) / want - 1), .2, .8)
            cuts[7:] = cuts[6]
        self.fitted = [round(float(c), 3) for c in cuts]; return self

# ---------------------------------------------------------------- building
class Tree:
    """Corners with place, normal, place in the picture and colour (what is multiplied with the light: dark inside, and the colour of the kind). `bough`: the number of the bough to which what comes next belongs, which sways by itself; 255 for wood."""
    def __init__(self, page): self.page, self.bough = page, 255; self.L = []; self.P, self.N, self.uv, self.C, self.T, self.n = [], [], [], [], [], 0
    def add(self, P, N, uv, C, T):
        P = np.asarray(P, float); self.P.append(P); self.N.append(np.asarray(N, float) / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)); self.uv.append(np.asarray(uv, float)); self.C.append(np.broadcast_to(np.asarray(C, float), (len(P), 3))); self.T.append(np.asarray(T, int) + self.n); self.L += [self.bough] * len(P); self.n += len(P)
    def tube(self, path, thick, part, sides=5, colour=(1, 1, 1), along=(0, 1), cap=False):
        """Wood along a path. `along`: which part of the bark's length it has"""
        path = np.asarray(path, float); k = len(path); P, N, uv, C, T = [], [], [], [], []; side = np.array([1., 0, 0]); colour = np.broadcast_to(np.asarray(colour, float), (k, 3))
        for i in range(k):
            ahead = unit(path[min(i + 1, k - 1)] - path[max(i - 1, 0)]); side = unit(side - ahead * (side @ ahead)) if abs(side @ ahead) < .95 else unit(np.cross(ahead, (0, 0, 1))); other = np.cross(ahead, side)
            for j in range(sides + 1): a = 2 * math.pi * j / sides; n = side * math.cos(a) + other * math.sin(a); P.append(path[i] + n * thick[i]); N.append(n + (0, 0, .15)); uv.append(self.page.uv(part, j / sides, along[0] + (along[1] - along[0]) * i / (k - 1))); C.append(colour[i])
        for i in range(k - 1):
            for j in range(sides): a, b = i * (sides + 1) + j, (i + 1) * (sides + 1) + j; T += [(a, a + 1, b), (b, a + 1, b + 1)]
        self.add(P, N, uv, C, T)
    def sheet(self, middle, out, up, wide, high, part, bend, light, shade, flip=False):
        """A bent sheet, two triangles: two of its corners hang back by `bend`. `light` and `shade` say for a place which way its leaves look and what colour they have."""
        out = unit(out); right = unit(np.cross(up, out)); up = np.cross(out, right); S = np.array([(-1, -1), (1, -1), (1, 1), (-1, 1)]) * .5; back = np.array([(1, 0, 1, 0), (0, 1, 0, 1)][flip]) * -bend + bend / 2
        P = np.asarray(middle, float) + S[:, :1] * wide * right + S[:, 1:] * high * up + back[:, None] * out
        self.add(P, [light(p) for p in P], self.page.uv(part, (.5 - S[:, 0]) if flip else (.5 + S[:, 0]), .5 + S[:, 1]), [shade(p) for p in P], [(0, 1, 3), (1, 2, 3)] if flip == 0 else [(0, 1, 2), (0, 2, 3)])
    def strip(self, path, side, wide, part, light, shade, flip=False, droop=0):
        """A sheet along a path, as a bough or a frond: two corners for each place, or three with `droop`, which lets its sides hang from its middle."""
        path = np.asarray(path, float); k = len(path); P, N, uv, C, T = [], [], [], [], []; rows = (-1, 0, 1) if droop else (-1, 1); r = len(rows)
        for i in range(k):
            ahead = unit(path[min(i + 1, k - 1)] - path[max(i - 1, 0)]); s = unit(np.asarray(side, float) - ahead * np.dot(side, ahead)); over = np.cross(ahead, s); over = over if over[2] > 0 else -over; w = wide if np.isscalar(wide) else wide[i]
            for j in rows: p = path[i] + s * j * w / 2 - over * abs(j) * droop * w / 2; P.append(p); N.append(light(p)); C.append(shade(p)); uv.append(self.page.uv(part, .5 + (-j if flip else j) * .5, i / (k - 1)))
        for i in range(k - 1):
            for j in range(r - 1): a, b = i * r + j, (i + 1) * r + j; T += [(a, a + 1, b), (b, a + 1, b + 1)]
        self.add(P, N, uv, C, T)
    def mesh(self):
        """All of it, for trees_look.py and for the file"""
        return dict(P=np.concatenate(self.P), N=np.concatenate(self.N), uv=np.concatenate(self.uv), C=np.concatenate(self.C).clip(0, 1), T=np.concatenate(self.T), L=np.array(self.L), levels=self.page.levels(), cuts=self.page.cuts())

def bark(seed, width, height, colour=(.50, .44, .38), rough=.35, across=False, scale=6):
    """Bark: ridges along the trunk, or rings across it"""
    r = np.random.default_rng(seed); y, x = np.mgrid[0:height, 0:width].astype(float); v = np.zeros((height, width))
    for k in range(5): f = scale * 1.7 ** k; fx, fy = (f * .35, f * 1.6) if across else (f, f * .22); gx, gy = max(int(fx), 1), max(int(fy * height / width), 1); g = r.normal(0, 1, (gy + 2, gx + 1)); g[:, -1] = g[:, 0]; u, w = x / width * gx, y / height * gy; i, j = u.astype(int) % gx, w.astype(int); u, w = u % 1, w % 1; u, w = u * u * (3 - 2 * u), w * w * (3 - 2 * w); v += ((g[j, i] * (1 - u) + g[j, i + 1] * u) * (1 - w) + (g[j + 1, i] * (1 - u) + g[j + 1, i + 1] * u) * w) * .62 ** k
    v = v / v.std(); tone = 1 + rough * np.tanh(v * .8) * .6; tone *= np.where(v < -1, .72, 1); out = np.ones((height, width, 4)) * 255; out[..., :3] = (np.asarray(colour) * tone[..., None] * 255).clip(0, 255); return out

# ---------------------------------------------------------------- a leaf tree
RHOMB = .52     # how far out a bough of leaves is widest
def leafy_bough(seed, points=256, bare=.20, size=.084, wide=.36, twigs=6, gap=.042, odd=.24, ragged=.36, under=.30, stem=.030, forks=0, wood=(.50, .42, .36)):
    """A bough of a leaf tree from above, its root below and its tip on top, inside of a rhomb: a stem, twigs to both sides and small leaves along them, lighter towards the ends; darker ones lie under them. The stem is bare near the trunk, so one
    sees through there. `odd`: so many leaves are redder or greener than the others. `forks`: in place of twigs so many small boughs to each side, with twigs of their own, so that one sheet looks like several."""
    r = np.random.default_rng(seed); c = Canvas(points, points); room = lambda t: (t / RHOMB if t < RHOMB else (1 - t) / (1 - RHOMB)) * .95; bow = r.normal(0, .05); mid = lambda t: np.array([bow * math.sin(math.pi * t), (2 * t - 1) * .97])
    for a, b in zip(np.linspace(0, .96, 9), np.linspace(.12, 1, 9)): twig(c, (*mid(a), .0), (*mid(b), .0), stem * (1.1 - a), wood, .8)
    def one(foot, d, z, long, tone):
        tip = foot + d * long; t = (tip[1] / .97 + 1) / 2
        if abs(tip[0]) > room(min(max(t, 0), 1)) + .03 or abs(tip[1]) > .985: return
        k = r.random(); hue = (1.0, .60, .46) if k < odd * .55 else (.74, 1.0, .72) if k < odd else 1 + r.normal(0, .04, 3); leaf(c, (*foot, z), (*d, r.uniform(-.45, .25)), (r.normal(0, .35), .15 + r.normal(0, .35), 1), long, long * wide * r.uniform(.85, 1.15), np.ones(3) * tone * hue, steps=4, blunt=.84, rib=.10)
    ways = [(mid(bare * .8), mid(1.), 0., 1)]
    for i in range(forks or twigs):
        for side in (-1, 1):
            t = mix(bare, .86 if forks else .93, (i + .5 * (side > 0) + r.uniform(-.2, .2)) / (forks or twigs)); a = mid(t); lean = r.uniform(.55, .95) * mix(.85, 1.2, t); d = np.array([side * math.cos(lean), math.sin(lean)]); far = 0
            while far < 1.4 and abs((a + d * far)[0]) < room(min((a + d * far)[1] / 1.94 + .5, 1)): far += .02
            far *= 1 - abs(r.normal(0, ragged)); ways.append((a, a + d * far, r.uniform(-.12, .12), 0)); twig(c, (*a, .0), (*(a + d * far), ways[-1][2]), .011, wood, .5)
            for j in range(int(far / .16) if forks else 0):
                u = (j + .8 + r.uniform(-.2, .2)) * .16; w = (-1) ** j * r.uniform(.6, 1.0); e = np.array([d[0] * math.cos(w) - d[1] * math.sin(w), d[0] * math.sin(w) + d[1] * math.cos(w)]); long = .30 * (1 - .55 * u / far) * r.uniform(.7, 1.15); ways.append((a + d * u, a + d * u + e * long, ways[-1 - j][2], 0))
    for a, b, z, is_stem in ways:
        d = b - a; l = float(np.hypot(*d)); d = d / max(l, 1e-6); side = np.array([-d[1], d[0]]); n = max(int(l / gap), 2)
        for j in range(n + 1):
            t = (j + r.uniform(0, .7)) / (n + .5); p = a + d * l * t
            for s in ((-1, 1) if j < n else (0,)):
                way = d * r.uniform(.5, 1.3) + side * s * r.uniform(.5, 1.3); one(p + r.normal(0, .012, 2), way / np.hypot(*way), z * t + r.uniform(.02, .16), size * r.uniform(.75, 1.2), mix(.70, 1.08, t) * r.uniform(.52, 1.24))
                if r.random() < under: way = d * r.uniform(-.2, 1.2) + side * s * r.uniform(.4, 1.5); one(p + r.normal(0, .03, 2), way / np.hypot(*way), z * t - r.uniform(.15, .40), size * r.uniform(.9, 1.3), r.uniform(.26, .46))
    return exposed(c.done(), .71)

def boughs(tree, seed, count, middle, wide, high, colours, parts, plump=.88, rise=(-.22, .55), astray=.42, between=3, droop=.16, roll=.30, deep=.46, far_out=.18, hue=.03, lift=.75, low=-.77, ragged=.12, spin=0):
    """An airy crown in the shape of an egg: boughs in a spiral up the trunk, level or hanging a little below and steep at the top, each two triangles with the stem between them. `wide` and `high` are half of its breadth and height; every fifth bough
    stands out beyond the others by `far_out`. `astray`: so far they look past the trunk; two of `between` go out from it, and the third is a smaller one that fills the crown between them."""
    r = np.random.default_rng(seed + 1000 * spin); mid = np.asarray(middle, float); colours = np.atleast_2d(np.asarray(colours, float)); egg = lambda q: wide * max(1 - abs(q + .18) ** 2.2 / (1.18 if q > -.18 else .82) ** 2.2, .02) ** .62
    def light(p): return unit(unit((p - mid) / (wide, wide, high)) * .8 + (0, 0, lift))
    for i in range(count):
        q = mix(low, .97, ((i + .5) / count) ** .88) + r.uniform(-.05, .03); steep = mix(*rise, smooth(-.6, 1, q) ** 1.4) + r.normal(0, .10) + .6 * (i >= count - 2); a = math.pi * (3 - 5 ** .5) * i + r.uniform(-.3, .3); small = between and i % between == between - 1; reach = egg(q) * (1 - abs(r.normal(0, ragged)) + (far_out if i % 5 == 2 else 0)); tip = mid + np.array([math.cos(a), math.sin(a), 0]) * max(reach, 2.5) * (r.uniform(.55, .92) if small else 1) + (0, 0, q * high); a += r.normal(0, astray) * (1.5 if small else 1); out = np.array([math.cos(a), math.sin(a), 0]); side = np.array([-math.sin(a), math.cos(a), 0])
        long = max(reach / max(math.cos(steep), .30), 7.) * (.62 if small else 1); root = tip - (out * math.cos(steep) + np.array([0, 0, math.sin(steep)])) * long; root[:2] *= min(1, .42 * reach / max(math.hypot(*root[:2]), .1)); root[2] = max(root[2], 6.5); long = float(np.linalg.norm(tip - root)); broad = long * plump * r.uniform(.88, 1.12) * (1.15 if q > .5 else 1); x = r.normal(0, roll); s = side * math.cos(x) + np.array([0, 0, math.sin(x)]); rib = mix(root, tip, RHOMB) + (0, 0, long * .05); sag = np.array([0, 0, -broad * droop])
        own = colours[i % len(colours)] * (1 + r.normal(0, hue, 3)) * r.uniform(.93, 1.05)
        def shade(p): o = np.linalg.norm((p - mid) / (wide, wide, high)); return own * mix(deep, 1, smooth(.15, .85, o)) * mix(.80, 1, smooth(-1, .5, (p[2] - mid[2]) / high))
        P = np.array([root, rib + s * broad / 2 + sag, tip, rib - s * broad / 2 + sag]); flip = r.random() < .5; tree.bough = i % 10
        tree.add(P, [light(p) for p in P], tree.page.uv(parts[r.integers(len(parts))], (.5, 1 - flip, .5, 0 + flip), (0, RHOMB, 1, RHOMB)), [shade(p) for p in P], [(0, 1, 2), (0, 2, 3)])
    tree.bough = 255

# ---------------------------------------------------------------- which one is best
def holes(there, cell=7):
    """How much of its outline is empty: fields of `cell` points that see nothing, between others that do in their row and in their column"""
    h, w = (k // cell * cell for k in there.shape); g = there[:h, :w].reshape(h // cell, cell, w // cell, cell).mean((1, 3)) > .12; a = lambda m, k: np.maximum.accumulate(m, k) & np.flip(np.maximum.accumulate(np.flip(m, k), k), k); inside = a(g, 0) & a(g, 1); return float((inside & ~g).sum()) / max(inside.sum(), 1)

def best(make, seeds, covers, middle, turns=10):
    """Of the trees that `make` makes of these seeds the one with the fewest large gaps from all sides, that covers no more points than `covers` and costs the card little. Comes back with its seed and what was measured."""
    found = []
    for seed in seeds:
        m = make(seed).mesh(); rows = [looks.look([(m, (0, 0, 0), 0, 1)], turn=360 * k / turns, size=(200, 240), middle=middle, is_bare=True, fine=2) for k in range(turns)]; c = np.array([q[1] for q in rows]); gap = [holes(q[0]) for q in rows]
        found.append((2.5 * max(gap) + 1.5 * np.mean(gap) + .12 * (c[:, 1] / c[:, 0]).mean() + 6 * max(c[:, 0].mean() / covers - 1, 0) + 2 * max(1 - c[:, 0].mean() / covers - .04, 0) + .8 * np.ptp(c[:, 0]) / covers, seed, c[:, 0].mean(), (c[:, 1] / c[:, 0]).mean(), max(gap)))
    return min(found)

# ---------------------------------------------------------------- the file
def fineness(mesh):
    """So many points of the picture lie along a unit of length: of the faces the middle one"""
    P, uv = mesh['P'][mesh['T']], mesh['uv'][mesh['T']] * mesh['levels'][0].shape[0]; a, b = P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]; c, d = uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]; return float(np.median(np.sqrt(np.abs(c[:, 0] * d[:, 1] - c[:, 1] * d[:, 0]) / np.maximum(np.linalg.norm(np.cross(a, b), axis=1), 1e-9))))

def write(path, near, far, page, picture, replaces=None, hue=(0, 0, 0), loose=0, afar=None, without=None):
    """The .glb. `picture`: the name of the family's picture, which lies beside it. Without `far` it is an ordinary model, as the game has its palms: the drawing makes the simpler forms, and the parts `without` of the game's go.
    `afar`: below so many points of the screen for a unit of length it has its simpler form; 2 if it is not said."""
    free = min(page.beside_wood(m) for m in (near, far) if m)
    if free < page.FREE: raise SystemExit(f'{path}: a sheet of leaves lies {free} points beside wood in the picture, and {page.FREE} have to be free, or a line of bark stands beside it from afar.')
    parts, views, accessors, nodes, meshes = [], [], [], [], []; at = 0
    def put(a, kind, component, normal=False, target=34962, ends=False):
        nonlocal at
        b = a.tobytes(); b += bytes(-len(b) % 4); views.append(dict(buffer=0, byteOffset=at, byteLength=len(b), target=target, **({'byteStride': a.strides[0]} if target == 34962 else {}))); parts.append(b); at += len(b)
        accessors.append(dict(bufferView=len(views) - 1, componentType=component, count=len(a) if a.ndim > 1 else a.size, type=kind, **({'normalized': True} if normal else {}), **({'min': [float(q) for q in a.min(0)], 'max': [float(q) for q in a.max(0)]} if ends else {}))); return len(accessors) - 1
    up = lambda v: np.stack([v[:, 0], v[:, 2], -v[:, 1]], -1)
    for name, m in (('near', near), ('far', far)) if far else (('tree', near),):
        n = len(m['P']); N = np.zeros((n, 4), 'i1'); N[:, :3] = np.round(up(m['N']) * 127); C = np.zeros((n, 4), 'u1'); C[:, :3] = np.round(m['C'] * 255); C[:, 3] = m['L']
        meshes.append(dict(name=name, primitives=[dict(attributes=dict(POSITION=put(up(m['P']).astype('<f4'), 'VEC3', 5126, ends=True), NORMAL=put(N, 'VEC3', 5120, True), TEXCOORD_0=put(np.round(m['uv'] * 65535).astype('<u2'), 'VEC2', 5123, True), **({'COLOR_0': put(C, 'VEC4', 5121, True)} if far else {})), indices=put(m['T'].astype('<u2').ravel(), 'SCALAR', 5123, target=34963), material=0)])); nodes.append(dict(name=name, mesh=len(meshes) - 1))
    extras = {**({'tree': dict(cuts=page.cuts(), hue=list(hue), loose=loose, fine=round(fineness(near), 1), **({'afar': afar} if afar else {}))} if far else {}), **({'replaces': replaces} if replaces else {}), **({'without': without} if without else {})}
    J = dict(asset=dict(version='2.0', generator='tools/models/things/trees.py'), scene=0, scenes=[dict(nodes=list(range(len(nodes))), extras=extras)], nodes=nodes, meshes=meshes, accessors=accessors, bufferViews=views, buffers=[dict(byteLength=at)], images=[dict(uri=picture)], samplers=[dict(wrapS=33071, wrapT=33071)], extensionsUsed=['EXT_texture_webp'],
        textures=[dict(sampler=0, extensions=dict(EXT_texture_webp=dict(source=0)))], materials=[dict(name='leaves', doubleSided=True, alphaMode='MASK', alphaCutoff=round(looks.CUT, 3), pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), metallicFactor=0, roughnessFactor=1))])
    text = json.dumps(J, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4); body = b''.join(parts)
    with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(text) + len(body)) + struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(body), b'BIN\0') + body)

def save(page, path, quality=86):
    """The picture of a family as WebP; its alpha keeps every step. What has been written is read again: no point may be quite empty."""
    Image.fromarray(page.points.round().astype('u1')).save(path, quality=quality, alpha_quality=100, method=6, exact=True); least = int(np.asarray(Image.open(path).convert('RGBA'))[..., 3].min())
    if least < page.HOLE: raise SystemExit(f'{path}: alpha goes down to {least}, and below {page.HOLE} WebKit forgets the colour.')

def afar(make, near, middle, light='green', start=1.1, scale=2.0, tries=32, turns=6):
    """The simpler form that one cannot tell from the one for near by where it takes its place: as many points covered, and of so many tries the one that looks most like it from all sides. `make(sheet, k)` makes the k-th with sheets of this size."""
    ambient, suns = looks.LIGHTS[light]; say = dict(middle=middle, scale=scale, far=looks.FAR * 3.4 / scale); want = looks.covers(near.mesh(), **say)[:, 0].mean()
    def seen(t): m = t.mesh(); return np.array([looks.look([(m, (0, 0, 0), 0, 1)], turn=360 * k / turns, size=(80, 100), fine=3, ambient=ambient, suns=suns, **say)[0].reshape(50, 2, 40, 2, 3).mean((1, 3)) for k in range(turns)])
    goal, found = seen(near), []
    for k in range(tries):
        sheet = start
        for _ in range(5): t = make(sheet, k); sheet *= float(np.clip(want / looks.covers(t.mesh(), turns=4, **say)[:, 0].mean(), .8, 1.25)) ** .6
        t = make(sheet, k); found.append((float(np.abs(seen(t) - goal).mean()), k, sheet))
    return make(min(found)[2], min(found)[1])

# ---------------------------------------------------------------- a conifer
KITE = .40      # how far out a bough is widest
def bough(seed, width=192, height=256, needles=1500, long=.10, pairs=10, colour=(1.0, 1.06, .74), old=(.60, .68, .46), snow=0., wood=(.36, .29, .22)):
    """A bough of a fir from above, its root below and its tip on top, in the shape of a kite. `snow`: how much lies on it"""
    r = np.random.default_rng(seed); c = Canvas(width, height); tall = height / width; colour, old = np.asarray(colour), np.asarray(old); wide = lambda t: (t / KITE if t < KITE else (1 - t) / (1 - KITE)) * .97
    y = lambda t: (2 * t - 1) * tall * .985; twig(c, (0, y(0), 0), (0, y(.96), .05), .035, wood, .3); twigs = [((0, y(.02)), (0, y(1)), .0)]
    for i in range(pairs):
        t = .05 + .84 * i / (pairs - 1) + r.uniform(-.02, .02)
        for side in (-1, 1):
            lean = r.uniform(.50, .72); far = 0
            while far < 2 and abs(far * math.cos(lean)) < wide(min(t + far * math.sin(lean) / (2 * tall), 1)) * r.uniform(.82, 1.0): far += .02
            a, b = np.array([0, y(t)]), np.array([side * far * math.cos(lean), y(t) + far * math.sin(lean)]); twigs.append((a, b, r.uniform(-.25, .1))); twig(c, (*a, -.02), (*b, twigs[-1][2]), .016, wood, .3)
    size = np.array([math.hypot(b[0] - a[0], b[1] - a[1]) for a, b, _ in twigs]); share = size / size.sum(); lumps = r.normal(0, 1, (9, 9))
    for i in range(needles):
        a, b, z = twigs[r.choice(len(twigs), p=share)]; u = r.uniform(.04, 1); p = mix(a, b, u); way = unit(np.subtract(b, a)); side = r.choice((-1, 1)) * r.uniform(.45, 1.05); d = way * math.cos(side) + np.array([-way[1], way[0]]) * math.sin(side); high = z * u + r.uniform(-.12, .1); l = long * r.uniform(.7, 1.2) * (1.15 - .35 * u)
        tip = p + d * l; inside = abs(tip[0]) < wide(min(max((tip[1] / tall / .985 + 1) / 2, 0), 1)) + .03
        if not inside: l *= .55
        tone = mix(old, colour, smooth(.25, 1, u) * .8 + .2 * r.random()) * mix(.50, 1.05, smooth(-.3, .12, high)) * r.uniform(.85, 1.12)
        leaf(c, (*p, high), (*d, r.uniform(-.2, .25)), (0, 0, 1), l, l * .12, tone * (np.array([.22, .36, .15]) if snow else 1), fold=.2, steps=2, blunt=1, rib=.03)
    if snow:                                                                    # on top of the twigs, in heaps that come and go, white above and blue at their feet; green stays between them and at the edge
        for (a, b, z), l in zip(twigs, size):
            for u in np.arange(.06, .9, .030 / max(l, .05)):
                p = mix(a, b, u) + r.normal(0, .016, 2); g = ((p / (1, tall) + 1) / 2 * 7.99).clip(0, 7.99); j = g.astype(int)
                if (p[1] / tall + 1) / 2 < .30 + .10 * lumps[j[0], j[1]]: continue      # none near the trunk, under the boughs above
                if lumps[j[1], j[0]] * .55 + r.normal(0, .45) > 2.4 * (snow - .5) + .5 - 1.3 * u * (l < 1.2): continue
                big = r.uniform(.038, .088) * (1.15 - .6 * u); n = 9; w = 2 * math.pi * np.arange(n) / n; k = big * r.uniform(.7, 1.25, n); high = z * u + .16 + r.uniform(0, .05); P = [(*p, high + big * .7)] + [(p[0] + k[i] * .75 * math.cos(w[i]), p[1] + k[i] * .75 * math.sin(w[i]), high + big * .45) for i in range(n)] + [(p[0] + k[i] * 1.25 * math.cos(w[i]), p[1] + k[i] * 1.25 * math.sin(w[i]), high) for i in range(n)]
                lit = [.98] + [.93 + .09 * math.sin(q + .5) for q in w] + [.66 + .16 * math.sin(q + .5) for q in w]; C = [mix((.84, .91, 1.0), (1.0, 1.0, .97), smooth(.55, .95, v)) * v for v in lit]
                c.faces(P, [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)] + [(1 + i, 1 + n + i, 1 + (i + 1) % n) for i in range(n)] + [(1 + (i + 1) % n, 1 + n + i, 1 + n + (i + 1) % n) for i in range(n)], C)
    return exposed(c.done(), .62 if snow else .88)

def spire(tree, foot, high, wide, part, light, shade, turns=2):
    """The top of a conifer: narrow sheets that cross"""
    for i in range(turns): a = math.pi * i / turns + .4; tree.sheet(np.asarray(foot) + (0, 0, high / 2), (math.cos(a), math.sin(a), .15), (0, 0, 1), wide, high, part, 0, light, shade)

def conifer(tree, seed, high, wide, colour, parts, top, low=7.5, tiers=8, most=9, least=4, droop=(.50, .30), plump=.56, deep=.34, warm=(1.05, 1.02, .86), hue=.05, slim=1.0, spread=.10, lift=.5, dim=.72, turn=0, peak=(10.5, 5.2)):
    """Whorls of boughs, each two triangles with the rib between them, long and hanging below, short and lifted above. `wide` is half of its breadth."""
    r = np.random.default_rng(seed + 1000 * turn); colour = np.asarray(colour, float); axis = lambda p: np.array([0, 0, p[2] - .25 * wide])
    def light(p): return unit(unit((p - axis(p)) * (1, 1, .6)) + (0, 0, lift))
    def shade_by(own):
        def shade(p): q = math.hypot(p[0], p[1]); edge = wide * (1 - (p[2] - low) / (high - low + 4)) + 1; k = mix(deep, 1, smooth(.15, .95, q / edge)) * mix(dim, 1, smooth(0, 1, p[2] / high)); return own * k * mix((1, 1, 1), warm, smooth(.5, 1, q / edge))
        return shade
    for i in range(tiers):
        t = i / (tiers - 1); z = mix(low + 4.4, high - 7, t ** .92); n = round(mix(most, least, t)); reach = wide * mix(1, .24, t ** .9) * slim; a0 = r.uniform(0, 7); tree.bough = (3 * i) % 10
        for j in range(n):
            a = a0 + 2 * math.pi * (j + r.uniform(-.16, .16)) / n; long = reach * r.uniform(.78, 1.05); hang = mix(droop[0], droop[1], t) + r.normal(0, .09); out = np.array([math.cos(a), math.sin(a), 0]); side = np.array([-math.sin(a), math.cos(a), 0]) ; root = np.array([0, 0, z + r.uniform(-1.3, 1.3)]) + out * .3
            tip = root + out * long * math.cos(hang * .9) - (0, 0, long * math.sin(hang)); broad = long * plump if plump > .7 else min(long * plump, 2 * math.pi * long * KITE / n * 1.35) * r.uniform(.92, 1.1) * 2 * .78; rib = mix(root, tip, KITE) + (0, 0, long * .10); roll = r.normal(0, spread); s = side * math.cos(roll) + np.array([0, 0, math.sin(roll)]); low_edge = (0, 0, -broad * .13)
            own = colour * (1 + r.normal(0, hue, 3)) * r.uniform(.90, 1.06); shade = shade_by(own); P = np.array([root, rib + s * broad / 2 + low_edge, tip, rib - s * broad / 2 + low_edge]); flip = r.random() < .5
            uv = tree.page.uv(parts[r.integers(len(parts))], (.5, 1 if flip else 0, .5, 0 if flip else 1), (0, KITE, 1, KITE)); N = [light(p) for p in P]; N[1] = unit(N[1] + side * .35); N[3] = unit(N[3] - side * .35); tree.add(P, N, uv, [shade(p) for p in P], [(0, 1, 2), (0, 2, 3)])
    tree.bough = 7; spire(tree, (0, 0, high - peak[0]), *peak, top, light, shade_by(colour)); tree.bough = 255


# ---------------------------------------------------------------- a palm
def frond(seed, width=64, height=512, pairs=46, colour=(.62, .74, .36), tip=(.86, .88, .48), rib=(.72, .70, .42), lean=.95, torn=.06, thick=.075, dim=1., loose=.10):
    """A frond of a palm, its stem below: a rib and leaves on both sides that lie forward"""
    r = np.random.default_rng(seed); c = Canvas(width, height); tall = height / width; y = lambda t: (2 * t - 1) * tall * .99; colour, tip = np.asarray(colour), np.asarray(tip)
    c.faces([(-.07, y(0), .1), (.07, y(0), .1), (.05, y(.5), .12), (-.05, y(.5), .12), (.012, y(.97), .1), (-.012, y(.97), .1)], [(0, 1, 2), (0, 2, 3), (3, 2, 4), (3, 4, 5)], [np.asarray(rib) * q * dim for q in (.7, .9, 1, .8, 1.1, 1.0)])
    for i in range(pairs):
        t = .10 + .87 * (i + .5) / pairs
        for s in (-1, 1):
            if r.random() < torn: continue
            a = lean * mix(.78, 1.25, t) + r.normal(0, loose); room = .97 / max(math.cos(a), .2); long = min(room, 1.25 * mix(.55, 1, smooth(0, .3, t)) * (1 - .62 * smooth(.62, 1, t))) * r.uniform(.84, 1.0); d = np.array([s * math.cos(a), math.sin(a), r.uniform(-.25, .05)])
            long = min(long, (tall * .995 - y(t)) / max(d[1], .1)); tone = mix(colour, tip, smooth(.2, 1, t) * .7 + .3 * r.random()) * r.uniform(.72, 1.12) * dim; leaf(c, (0, y(t) + r.normal(0, .02), .05 + .002 * i), d, (-s * .25, 0, 1), long, thick * r.uniform(.8, 1.2) * 1.5, tone, fold=.5, steps=5, blunt=.62, rib=.16)
    return c.done()

def fan(seed, width=64, height=512, rays=19, colour=(.42, .42, .12), tip=(.72, .66, .24), rib=(.66, .60, .30), start=.36):
    """A leaf of a fan palm, its stem below: bare up to `start`, and then a fan of stiff rays, each with a point of its own"""
    r = np.random.default_rng(seed); c = Canvas(width, height); tall = height / width; y = lambda t: (2 * t - 1) * tall * .99; colour, tip = np.asarray(colour), np.asarray(tip); foot = np.array([0, y(start)])
    c.faces([(-.10, y(0), .1), (.10, y(0), .1), (.07, y(start), .12), (-.07, y(start), .12)], [(0, 1, 2), (0, 2, 3)], [np.asarray(rib) * q for q in (.6, .8, 1, .75)])
    for i in range(rays):
        q = 2 * i / (rays - 1) - 1; a = q * 1.9; d = np.array([math.sin(a), max(math.cos(a), -.4) * 4.6]); d *= min(1, .96 / max(abs(d[0]), .05)) if abs(d[0]) > .96 else 1; d *= r.uniform(.86, 1.0); long = float(np.hypot(*d)); long = min(long, (tall * .99 - foot[1]) / max(d[1] / long, .05)); way = d / np.hypot(*d)
        leaf(c, (*foot, .05 + .1 * (i % 2)), (*way, 0), (-.5 * q, 0, 1), long, .13 + .05 * (1 - abs(q)), mix(colour, tip, r.random()) * r.uniform(.68, 1.12), fold=.6, steps=6, blunt=1.15, rib=.2)
    return c.done()

def arch(foot, turn, long, first, last, steps=3, sway=0.):
    """A way that begins with one slope and ends with another, as a frond hangs"""
    P = [np.asarray(foot, float)]
    for i in range(steps): a = mix(first, last, (i + .5) / steps); b = turn + sway * (i + .5) / steps; P.append(P[-1] + long / steps * np.array([math.cos(b) * math.cos(a), math.sin(b) * math.cos(a), math.sin(a)]))
    return P
