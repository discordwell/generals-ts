# What is large and plain on the maps, or stands there by the hundred: docks, cranes, crates, barrels (docs/vehicles.md, "Docks, cranes and crates"). Each is a few faces, and all that is fine is in ONE picture that a family shares, as the chunks of an explosion have one (vehicles/debris.py).
#
# A family is a `Page`, which has the picture as fields of wall, deck or wood, each painted at its true scale, and a list of `Work`s, which lay faces on those fields. Nothing is measured out by hand: a field says how many units it is wide and high, `Page` finds a place for it.
import json, os, struct
import numpy as np
from vehicles.debris import Field as Points
from vehicles.kit import V, along, area, cloud, face, mix, put, rgb, step, turned, unit

GAP = 4                              # points between two fields, which go on into them
FACTS = 4                            # the second picture is so many times smaller


# ---------------------------------------------------------------- the picture
class Field(Points):
    """A field to be painted. x and y in units from its lower left corner; `lies`, `rough`, `metal` are for the second picture: how much snow or sand stays, how dull it is, how much of a metal; `glow` is the light of a window by night."""
    def __init__(f, wide, high, k, seed, up, rough, metal):
        super().__init__(round(wide * k), round(high * k), seed); f.wide, f.high, f.k = wide, high, k; f.x, f.y = f.u / k, high - f.v / k; f.lies, f.rough, f.metal = (np.full((f.h, f.w), float(q)) for q in (up, rough, metal)); f.col[:] = .5; f.glow = np.zeros((f.h, f.w, 3))
    def spots(f, share, size, seed=0, **k): """Ragged patches that cover this share; size in units."""; return f.patch(share, size * f.k, seed, **k)
    def fog(f, size, seed=0, n=3, stretch=(1, 1)): """Soft change between -1 and 1, size in units."""; q = f.soft(size * f.k, seed, n, stretch); return np.clip((q - q.mean()) / (2.2 * q.std() + 1e-9), -1, 1)
    def tone(f, colour, much=.08, size=6., stretch=(1, 1)): """One colour with large soft fields in it, and a little that is small."""; f.col = np.array(colour) * (1 + much * f.fog(size, 1, 3, stretch) + .35 * much * f.fog(size / 7, 2, 2, stretch))[..., None]
    def box(f, x0, y0, x1, y1, soft=.12): return step(soft, -soft, np.maximum(np.abs(f.x - (x0 + x1) / 2) - (x1 - x0) / 2, np.abs(f.y - (y0 + y1) / 2) - (y1 - y0) / 2))
    def disc(f, x, y, r, soft=.12): return step(r + soft, r - soft, np.hypot(f.x - x, f.y - y))
    def times(f, much, where=1.): """Lighter or darker by a factor."""; f.col = f.col * (1 + (much - 1) * np.asarray(where))[..., None] if np.ndim(where) else f.col * much
    def seam(f, way, wide=.14, dark=.62, light=1.12):
        """A joint where `way` is 0: a dark line with a pale edge on its far side."""
        f.times(dark, np.exp(-(way / wide) ** 2)); f.times(light, np.exp(-((way - 1.9 * wide) / wide) ** 2))
    def grid(f, every_x=0, every_y=0, **k):
        for q, n in ((f.x, every_x), (f.y, every_y)):
            if n: f.seam((q + n / 2) % n - n / 2, **k)
    def rim(f, wide=.3, light=1.22): """The light on a worn edge, all round."""; d = np.minimum(np.minimum(f.x, f.wide - f.x), np.minimum(f.y, f.high - f.y)); f.times(light, step(wide, wide * .3, d + .12 * wide * f.fog(1., 31)))
    def runs(f, colour, much=.5, long=8., every=5., seed=3, top=None, thin=.5):
        """Streaks that rain has drawn down a wall from its upper edge or from `top`."""
        top = f.high if top is None else top; g = np.random.default_rng(seed + f.seed)
        for i in range(max(1, int(f.wide / every))):
            x, l, w = (i + g.uniform(.1, .9)) * every, long * g.uniform(.35, 1.1), thin * g.uniform(.5, 1.5); d = top - f.y; on = (d > -.1) * step(l, 0, d) * np.exp(-((f.x - x - .25 * np.sin(d * .8 + i)) / (w * (.5 + .5 * d / l + .01))) ** 2); f.lay(much * on, colour)
    def boards(f, wide, colour, along='x', seam=.1, tone=.26, seed=0, grain=.1, ends=0):
        """Planks, each of a tone of its own, with the grain along them; ends: where they butt, so far apart."""
        a, b = (f.x, f.y) if along == 'x' else (f.y, f.x); n = np.floor(b / wide).astype(int); g = np.random.default_rng(seed + f.seed); k = g.uniform(-.5, .5, n.max() + 2)[n]; m = 0
        if ends: q = a / ends + g.uniform(0, 1, n.max() + 2)[n]; m = np.floor(q).astype(int) - int(np.floor(q).min()); k = k * .5 + .5 * g.uniform(-.5, .5, (n.max() + 2, m.max() + 2))[n, m]
        fine = cloud(np.stack([a * .18 + n * 9., b * 2.6, f.x * 0 + m * 5. + seed], -1).reshape(-1, 3), 1., f.seed + seed, 3).reshape(f.h, f.w) - .5
        f.col = np.array(colour) * (1 + tone * k + 2 * grain * fine)[..., None]; t = b % wide; f.times(.5, np.exp(-(np.minimum(t, wide - t) / seam) ** 2))
        if ends: t = (q % 1) * ends; f.times(.5, np.exp(-(np.minimum(t, ends - t) / seam) ** 2))

    def masonry(f, high, long, colours, joint, seed=0, gap=.16, rag=.25, much=.1, relief=.14, dark=.9):
        """Stones in courses, each with a colour of its own, light on its upper edge and dark below. rag: how uneven their edges are. Out: a number from 0 to 1 for each stone."""
        g = np.random.default_rng(seed + f.seed); ys = np.cumsum(np.r_[-g.uniform(0, high), g.uniform(.72, 1.28, int(f.high / high * 1.5) + 4) * high]); Y, X = f.y + rag * f.fog(1.6, seed + 51), f.x + rag * f.fog(1.6, seed + 52); r = np.clip(np.searchsorted(ys, Y) - 1, 0, len(ys) - 2); near = np.minimum(Y - ys[r], ys[r + 1] - Y); who = np.zeros_like(f.x); below, above = Y - ys[r], ys[r + 1] - Y; tone = np.zeros((*f.x.shape, 3))
        for i in np.unique(r):
            on = r == i; xs = np.cumsum(np.r_[-g.uniform(0, long), g.uniform(.55, 1.5, int(f.wide / long * 2) + 5) * long]); c = np.clip(np.searchsorted(xs, X[on]) - 1, 0, len(xs) - 2); near[on] = np.minimum(near[on], np.minimum(X[on] - xs[c], xs[c + 1] - X[on])); who[on] = g.uniform(0, 1, len(xs))[c]; tone[on] = np.array(colours)[g.integers(0, len(colours), len(xs))[c]]
        f.col = tone * (1 + .22 * (who - .5) + much * f.fog(2.2, seed + 53) + .5 * much * f.fog(.7, seed + 54))[..., None]; f.times(1 + relief, step(.55, .2, above)); f.times(1 - relief, step(.6, .2, below)); f.lay(dark * step(gap, gap * .4, near), joint); return who

class Page:
    """tiles: {name: (width and height in units, points a unit, paint, {up, rough, metal})}. up: how much snow or sand stays on it. size: of the picture. glows: it has a third one, for lit windows."""
    def __init__(p, name, size, tiles, seed=3, glows=False):
        p.name, p.size, p.tiles, p.seed, p.glows = name, size, tiles, seed, glows; points = {n: (round(t[0] * t[2]) + GAP, round(t[1] * t[2]) + GAP) for n, t in tiles.items()}
        for by in (lambda w, h: (h, w), lambda w, h: (w, h), lambda w, h: (w * h, h), lambda w, h: (max(w, h), w)):
            p.spot = p.packed(sorted(points.items(), key=lambda q: (*by(*q[1]), q[0]), reverse=True))
            if p.spot: return
        raise ValueError(f'{name}: no room, {sum(w * h for w, h in points.values()) / size ** 2:.2f} of it is wanted')
    def packed(p, points):
        """Each field as low as it goes on those before it, or None."""
        spot, free = {}, [(0, 0, p.size)]          # the upper border of what lies there: from x on so high, so wide
        for n, (w, h) in points:
            best = None
            for i, (x, *_) in enumerate(free):
                y = room = 0
                for a, b, c in free[i:]:
                    y = max(y, b); room += c
                    if room >= w: break
                if room >= w and y + h <= p.size and (best is None or y < best[1]): best = x, y
            if best is None: return None
            x, y = best; spot[n] = x + GAP // 2, y + GAP // 2; free = sorted([(a, b, min(c, x - a)) for a, b, c in free if a < x] + [(max(a, x + w), b, a + c - max(a, x + w)) for a, b, c in free if a + c > x + w] + [(x, y + h, w)])
        return spot
    def paint(p, folder, quality=86):
        from PIL import Image
        out, facts, glow = np.full((p.size, p.size, 4), .4), np.zeros((p.size, p.size, 3)), np.zeros((p.size, p.size, 3)); facts[..., 1] = .9
        for i, n in enumerate(sorted(p.tiles)):
            w, h, k, paint, *more = p.tiles[n]; f = Field(w, h, k, p.seed + i, **(dict(up=0, rough=.9, metal=0) | (more[0] if more else {}))); paint(f); x, y = p.spot[n]; g = GAP // 2; at = np.s_[max(0, y - g):y + f.h + g, max(0, x - g):x + f.w + g]; wide = lambda a: np.pad(a, [(min(g, y), g), (min(g, x), g)] + [(0, 0)] * (a.ndim - 2), 'edge')
            r = lambda q: q[:p.size - at[0].start, :p.size - at[1].start]; out[at] = r(wide(np.dstack([np.clip(f.col, 0, 1), 1 - np.clip(f.hole, 0, 1)]))); facts[at] = r(wide(np.dstack([f.lies, f.rough, f.metal]))); glow[at] = r(wide(f.glow))
        a = np.rint(out * 255); holes = a[..., 3].min() < 255; a[..., 3] = np.maximum(a[..., 3], 1); os.makedirs(folder, exist_ok=True); a = a.astype(np.uint8); Image.fromarray(a if holes else a[..., :3]).save(f'{folder}/{p.name}.webp', quality=quality, method=6)          # WebP forgets the colour of what has no alpha at all
        less = lambda a, n: Image.fromarray(np.rint(np.clip(a.reshape(p.size // n, n, p.size // n, n, 3).mean((1, 3)), 0, 1) * 255).astype(np.uint8)); less(facts, FACTS).save(f'{folder}/{p.name}-facts.webp', lossless=True)
        if p.glows: less(glow, 2).save(f'{folder}/{p.name}-glow.webp', quality=80, method=6)
        print(*(f'{q}: {os.path.getsize(f"{folder}/{q}.webp")} bytes' for q in p.pictures()))
    def pictures(p): return [p.name, f'{p.name}-facts'] + [f'{p.name}-glow'] * p.glows


# ---------------------------------------------------------------- shapes
class Work:
    """Faces on the fields of a page. `holes`: one sees through some of them. Who belongs to a part that the game moves stands under `on(part)`; the rest hangs on the foot of the model. `without`: the parts of the game's that go."""
    def __init__(w, page, without=(), replaces=None, holes=False, keep=()): w.page, w.without, w.replaces, w.holes, w.keep = page, list(without), replaces, holes, list(keep); w.parts, w.casts = {}, []; w.on('body')
    def on(w, part): w.now = w.parts.setdefault(part, []); return w
    def take(w, tri, uv, round_=25.): w.now.append((np.asarray(tri, float), np.asarray(uv, float), round_))
    def uv(w, tile, at):
        """Places on a field, in its units, as places in the picture."""
        W, H, k = w.page.tiles[tile][:3]; at = np.asarray(at, float); over = max(-at.min(), at[..., 0].max() - W, at[..., 1].max() - H)
        if over > .06: raise ValueError(f'{tile} is {W} by {H}: a face lies {over:.2f} outside')
        x, y = w.page.spot[tile]; at = np.clip(at, .4 / k, V(W, H) - .4 / k); return np.stack([x + at[..., 0] * k, y + (H - at[..., 1]) * k], -1) / w.page.size
    def quad(w, P, tile, u=None, v=None, flip=False, back=False, round_=25., turn=0):
        """Four corners against the clock, from the lower left: its field from u[0] to u[1] and v[0] to v[1] in units, or all of it. flip: mirrored. turn: the field lies on it turned by so many quarters. back: seen from behind too."""
        W, H = w.page.tiles[tile][:2]; u, v = u or (0, W), v or (0, H); u = u[::-1] if flip else u; q = np.roll(V((u[0], v[0]), (u[1], v[0]), (u[1], v[1]), (u[0], v[1])), turn, 0); P = np.asarray(P, float); q = w.uv(tile, q); t = [(0, 1, 2), (0, 2, 3)]; w.take(P[t], q[t], round_)
        if back: t = [(0, 2, 1), (0, 3, 2)]; w.take(P[t], q[t], round_)
    def run(w, a, b, c, d, tile, v=None, u0=0., flip=False, back=False, round_=25.):
        """A strip from a to b (below) and d to c (above), as long as it likes: the field again and again, each time mirrored, so nothing has a seam."""
        a, b, c, d = (V(*q) for q in (a, b, c, d)); long = np.linalg.norm(b - a); W = w.page.tiles[tile][0]; s = 0.
        while s < long - 1e-6:
            m = int((u0 + s) // W + 1e-9); rest = W - (u0 + s) % W; e = min(long, s + (rest if rest > 1e-6 else W)); k0, k1 = (u0 + s) - m * W, (u0 + e) - m * W; u = (k0, k1) if (m % 2 == 0) != flip else (W - k0, W - k1); w.quad([a + (b - a) * s / long, a + (b - a) * e / long, d + (c - d) * e / long, d + (c - d) * s / long], tile, u, v, back=back, round_=round_); s = e
    def poly(w, P, tile, at=(0, 0), x=None, flip=False, fit=False, round_=25., back=False):
        """A flat face of any outline at its true scale, its lower left at the place `at` of the field. x: which way along the field's width; else level. fit: as large as the field."""
        P = np.asarray(P, float); n = unit(area(P - P[0])); x = unit(np.cross((0, 0, 1), n)) if x is None and abs(n[2]) < .95 else unit(V(*(x or (1, 0, 0))) - n * (V(*(x or (1, 0, 0))) @ n)); q = np.c_[P @ x, P @ np.cross(n, x)]; q = q - q.min(0); W, H = w.page.tiles[tile][:2]; q = q * (V(W, H) / q.max(0)) if fit else q; q[:, 0] = q[:, 0].max() - q[:, 0] if flip else q[:, 0]; t = face(P, n).tri; q = w.uv(tile, q + V(*at)); w.take(P[t], q[t], round_)
        if back: w.take(P[t[:, ::-1]], q[t[:, ::-1]], round_)
    def box(w, size, at, paint, turn=None, whole=True, spot=(0, 0), lid=0., sides='xXyYz', lean=(0, 0)):
        """A box that stands on `at`. paint: a field for all of it, or (top, the two ends, the two long sides[, below]). whole: each face has all of its field; else its true scale from `spot` on. lid: how much smaller it is above. sides: which of them are there: x is the one that looks to -x, X to +x, Z below."""
        a, b, h = size[0] / 2, size[1] / 2, size[2]; M = put(at, turn); paint = [paint] * 4 if isinstance(paint, str) else [*paint, paint[0]][:4]; a1, b1 = a - lid, b - lid; lx, ly = lean
        lo = [(-a, -b, 0), (a, -b, 0), (a, b, 0), (-a, b, 0)]; hi = [(-a1 + lx, -b1 + ly, h), (a1 + lx, -b1 + ly, h), (a1 + lx, b1 + ly, h), (-a1 + lx, b1 + ly, h)]; F = dict(z=(hi, 0), y=([lo[0], lo[1], hi[1], hi[0]], 2), X=([lo[1], lo[2], hi[2], hi[1]], 1), Y=([lo[2], lo[3], hi[3], hi[2]], 2), x=([lo[3], lo[0], hi[0], hi[3]], 1), Z=(lo[::-1], 3))
        for s in sides:
            P, k = F[s]; P = np.array(P) @ M[:3, :3].T + M[:3, 3]; wide, high = np.linalg.norm(P[1] - P[0]), np.linalg.norm(P[3] - P[0]); w.quad(P, paint[k], None if whole else (spot[0], spot[0] + wide), None if whole else (spot[1], spot[1] + high), flip=s in 'XY' and whole)
    def bar(w, a, b, wide, high, tile, ends=None, sides='tbyY', u0=0., v=None, flat=False):
        """A beam from a to b, its field along it on all sides: t above, b below, y and Y beside. ends: the field of its two ends."""
        M = along(a, b); long = float(np.linalg.norm(V(*b) - V(*a))); p = lambda x, y, z: M[:3, :3] @ V(x, y, z) + M[:3, 3]; y, z = wide / 2, high / 2
        for s, c in dict(t=((-y, z), (y, z)), b=((y, -z), (-y, -z)), y=((-y, -z), (-y, z)), Y=((y, z), (y, -z))).items():
            if s in sides: (y0, z0), (y1, z1) = c; w.run(p(0, y0, z0), p(long, y0, z0), p(long, y1, z1), p(0, y1, z1), tile, v, u0) if s != 'Y' else w.run(p(long, y1, z1), p(0, y1, z1), p(0, y0, z0), p(long, y0, z0), tile, v, u0)
        if ends: w.quad([p(long, -y, -z), p(long, y, -z), p(long, y, z), p(long, -y, z)], ends); w.quad([p(0, y, -z), p(0, -y, -z), p(0, -y, z), p(0, y, z)], ends)
    def tube(w, a, b, profile, n, tile, ends=(None, None), start=0., round_=50., u=None, turn=None, oval=1., arc=360.):
        """Whatever is round, from a to b: profile is (way from 0 to 1, radius, height on the field from 0 to 1). The field goes once around it. arc: less than all of it."""
        M = along(a, b); M = M if turn is None else put(M[:3, 3], M[:3, :3] @ turn); long = float(np.linalg.norm(V(*b) - V(*a))); W, H = w.page.tiles[tile][:2]; u = u or (0, W); t = np.radians(start + np.arange(n + 1) * arc / n); R = [[M[:3, :3] @ V(q[0] * long, q[1] * np.cos(s), q[1] * oval * np.sin(s)) + M[:3, 3] for s in t] for q in profile]; up = [q[2] if len(q) > 2 else q[0] for q in profile]; us = np.linspace(*u, n + 1)
        for i in range(len(profile) - 1):
            for j in range(n):
                P = np.array([R[i][j], R[i][j + 1], R[i + 1][j + 1], R[i + 1][j]]); q = w.uv(tile, V((us[j], up[i] * H), (us[j + 1], up[i] * H), (us[j + 1], up[i + 1] * H), (us[j], up[i + 1] * H)))
                for k in ((0, 1, 2), (0, 2, 3)): w.take(P[[k]], q[[k]], round_)
        for ring, end, back in ((R[0][:-1], ends[0], True), (R[-1][:-1], ends[1], False)):
            if end: W, H = w.page.tiles[end][:2]; q = w.uv(end, np.c_[.5 + .5 * np.cos(t[:-1]), .5 + .5 * np.sin(t[:-1])] * V(W, H)); k = np.array([(0, i, i + 1) for i in range(1, n - 1)]); k = k[:, ::-1] if back else k; w.take(np.array(ring)[k], q[k], 20)
    def each(w, places, draw):
        """What `draw` draws, at each of these places (matrices)."""
        for M in places:
            old, w.now[:] = list(w.now), []; draw(); new = [(t @ M[:3, :3].T + M[:3, 3], q, r) for t, q, r in w.now]; w.now[:] = old + new
    def bent(w, f): """All that there is so far of this part, pushed about: f(places) -> places."""; w.now[:] = [(f(t.reshape(-1, 3)).reshape(-1, 3, 3), q, r) for t, q, r in w.now]; return w
    def cast(w, size, at, turn=None, lid=0.): """A box that only throws a shadow."""; M = put(at, turn); a, b, h = size[0] / 2, size[1] / 2, size[2]; c = lambda g, z: [(-a + g, -b + g, z), (a - g, -b + g, z), (a - g, b - g, z), (-a + g, b - g, z)]; P = np.array(c(0, 0) + c(lid, h), float) @ M[:3, :3].T + M[:3, 3]; w.casts.append((P, np.array([(0, 2, 1), (0, 3, 2), (4, 5, 6), (4, 6, 7)] + [q for i in range(4) for j in [(i + 1) % 4] for q in ((i, j, j + 4), (i, j + 4, i + 4))])))

def rows_of(faces):
    """Corners that look, lie and are painted alike are one. Faces that meet at less than `round_` degrees share the light between them."""
    T, uv, lim = np.concatenate([f[0] for f in faces]), np.concatenate([f[1] for f in faces]), np.cos(np.radians(np.concatenate([np.full(len(f[0]), f[2]) for f in faces]))); g = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); big = np.linalg.norm(g, axis=1) > 1e-5; T, uv, lim, g = T[big], uv[big], lim[big], g[big]; n = unit(g); _, at = np.unique(T.reshape(-1, 3).round(3), axis=0, return_inverse=True); at = at.reshape(-1, 3); N = np.zeros((len(T), 3, 3))
    for t in range(len(T)):
        for i in range(3): on = (at == at[t, i]).any(1) & (n @ n[t] >= lim[t] - 1e-6); N[t, i] = unit(g[on].sum(0))
    rows = np.c_[T.reshape(-1, 3), N.reshape(-1, 3), uv.reshape(-1, 2)]; _, first, tri = np.unique(np.rint(rows * V(1e3, 1e3, 1e3, 100, 100, 100, 1e4, 1e4)), axis=0, return_index=True, return_inverse=True); return rows[first], tri.reshape(-1, 3)


# ---------------------------------------------------------------- the file
PAINTED = set()
def finish(w, path, name, *more):
    """For make.py: the picture once, then each thing."""
    folder = os.path.dirname(path) or '.'
    if (w.page.name, folder) not in PAINTED and not os.environ.get('SHAPES'): w.page.paint(folder); PAINTED.add((w.page.name, folder))          # SHAPES=1: the picture is there already
    return write(w, path, name)

def write(w, path, name):
    """Its meshes; the pictures lie beside it. glTF has Y up: (x, y, z) -> (x, z, -y). Out: how many triangles, and its size."""
    lay = lambda P: np.c_[P[:, 0], P[:, 2], -P[:, 1]]; out, views, acc = bytearray(), [], []; page = w.page
    def put_(a, dtype, number, kind, most=0, **k):
        if most: q = np.zeros((len(a), 4 // np.dtype(dtype).itemsize), dtype); q[:, :a.shape[1]] = np.rint(a * most); a = q; k['normalized'] = True; views.append(dict(buffer=0, byteOffset=len(out), byteLength=a.nbytes, byteStride=4))
        else: a = np.ascontiguousarray(a, dtype); views.append(dict(buffer=0, byteOffset=len(out), byteLength=a.nbytes))
        out.extend(a.tobytes()); out.extend(bytes(-len(out) % 4)); acc.append(dict(bufferView=len(views) - 1, componentType=number, count=len(a), type=kind, **k)); return len(acc) - 1
    place = lambda P: put_(P := lay(P).astype('<f4'), '<f4', 5126, 'VEC3', min=P.min(0).tolist(), max=P.max(0).tolist()); meshes, nodes, number, at = [], [], 0, []
    for part, faces in w.parts.items():
        if not faces: continue
        rows, tri = rows_of(faces); number += len(tri); at.append(rows[:, :3]); nodes.append(dict(name=part, mesh=len(meshes))); meshes.append(dict(name=part, primitives=[dict(attributes=dict(POSITION=place(rows[:, :3]), NORMAL=put_(lay(rows[:, 3:6]), 'i1', 5120, 'VEC3', 127), TEXCOORD_0=put_(rows[:, 6:8], '<u2', 5123, 'VEC2', 65535)), indices=put_(tri.ravel(), '<u2', 5123, 'SCALAR'), material=0)]))
    paint = [dict(name=page.name, pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), metallicRoughnessTexture=dict(index=1), metallicFactor=1, roughnessFactor=1)) | (dict(alphaMode='MASK', alphaCutoff=.4) if w.holes else {}) | (dict(emissiveTexture=dict(index=2), emissiveFactor=[1, 1, 1]) if page.glows else {})]
    if w.casts: P = np.concatenate([c[0] for c in w.casts]); n = np.cumsum([0] + [len(c[0]) for c in w.casts]); T = np.concatenate([c[1] + k for c, k in zip(w.casts, n)]); nodes.append(dict(name='shadow', mesh=len(meshes))); meshes.append(dict(name='shadow', primitives=[dict(attributes=dict(POSITION=place(P), NORMAL=put_(lay(np.tile((0., 0., 1.), (len(P), 1))), 'i1', 5120, 'VEC3', 127)), indices=put_(T.ravel(), '<u2', 5123, 'SCALAR'), material=1)])); paint.append(dict(name='shadow'))
    top = [i for i, q in enumerate(nodes) if q['name'] != 'body']; foot = len(nodes); skins = {}          # what is no part of the game's model hangs on the bone at its foot, which all have
    if len(top) < foot: nodes.append(dict(name='ROOTTRANSFORM', children=[i for i in range(foot) if i not in top])); top.append(foot); skins = dict(skins=[dict(joints=[foot])])
    extras = dict(replaces=w.replaces or name, lies='red') | ({'without': w.without} if w.without else {}) | ({'keep': w.keep} if w.keep else {})
    text = json.dumps(dict(asset=dict(version='2.0', generator='tools/models/things'), scene=0, scenes=[dict(nodes=top, extras=extras)], nodes=nodes, meshes=meshes, **skins, materials=paint, textures=[dict(extensions=dict(EXT_texture_webp=dict(source=i))) for i in range(2 + page.glows)], images=[dict(uri=f'{q}.webp', mimeType='image/webp') for q in page.pictures()],
                           extensionsUsed=['EXT_texture_webp', 'KHR_mesh_quantization'], extensionsRequired=['EXT_texture_webp'], accessors=acc, bufferViews=views, buffers=[dict(byteLength=len(out))]), separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, len(text) + len(out) + 28) + struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(out), b'BIN\0') + bytes(out))
    return number, np.ptp(np.concatenate(at), axis=0).round(1)
