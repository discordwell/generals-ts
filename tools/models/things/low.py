# What stands on the maps by the hundred: bodies of few faces, whose beauty comes out of one picture that a whole family shares (docs/vehicles.md, "By the hundred"). A family is a file beside this one with a `Page` and with ALL, a line or a few for each thing:
#
#   python3 tools/models/things/low.py garden FOLDER [NAME ...]
#
# makes FOLDER/NAME.glb for each, NAME being the game's model in whose place it stands, FOLDER/garden.webp, the one picture, garden-facts.webp (where snow lies, how dull it is, metal) and, where lamps shine, garden-light.webp. Needs numpy and Pillow.
import importlib, json, os, struct, sys
from contextlib import contextmanager
if __name__ == '__main__': sys.dont_write_bytecode = True; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:1] = [os.path.dirname(HERE), os.path.join(os.path.dirname(HERE), 'men')]           # so `kit` is that of the men, and ours is `vehicles.kit`
import numpy as np
from vehicles.kit import V, along, area, mix, put, rgb, step, turned, unit


# ---------------------------------------------------------------- paint
class Field:
    """A field of a page while it is painted: u to the right and v down, in points from its corner. col: its colour; hole: 1 where one sees through it; lies: how much snow or sand stays; rough, metal; glow: what shines at night, a colour. Noise goes on from its right edge to its left one, so a field may stand beside itself."""
    def __init__(f, w, h, seed): f.w, f.h, f.seed = w, h, seed; f.v, f.u = np.mgrid[0:h, 0:w] + .5; f.col = np.zeros((h, w, 3)); f.hole, f.lies, f.metal = (np.zeros((h, w)) for _ in range(3)); f.rough = np.full((h, w), .92); f.glow = np.zeros((h, w, 3)); f.all = np.ones((h, w))
    def noise(f, size, seed=0, octaves=3, stretch=(1, 1), fall=.55):
        """Soft spots about `size` points large, .5 in the middle and .16 away from it as a rule. stretch: how long they are along u and v, against that."""
        g = np.random.default_rng(f.seed * 1000 + seed); ky, kx = np.meshgrid(np.fft.fftfreq(f.h), np.fft.fftfreq(f.w), indexing='ij'); out = np.zeros((f.h, f.w))
        for i in range(octaves): s = size / 2 ** i; q = np.fft.ifft2(np.fft.fft2(g.normal(size=(f.h, f.w))) * np.exp(-.5 * (2.2 * s) ** 2 * ((kx * stretch[0]) ** 2 + (ky * stretch[1]) ** 2))).real; out += fall ** i * (q - q.mean()) / (q.std() + 1e-9)
        return np.clip(.5 + .16 * out / (out.std() + 1e-9), 0, 1)
    def lay(f, mask, colour): f.col = mix(f.col, np.asarray(colour, float), np.clip(mask, 0, 1)); return f
    def fill(f, colour, much=.16, size=9, stretch=(1, 1)): f.col = np.array(colour, float) * (1 + 2 * much * (f.noise(size, 1, 4, stretch) - .5) / .5)[..., None]; return f
    def dim(f, mask, k=.5): """Darker (k below 1) or lighter where the mask is. k may be a number for each point."""; f.col = f.col * (1 + (np.asarray(k) - 1) * np.clip(mask, 0, 1))[..., None]; return f
    def line(f, way, wide, k): """A seam (k < 1) or a light edge (k > 1) along way = 0."""; return f.dim(np.exp(-(way / wide) ** 2), k)
    def patch(f, share, size, seed=0, edge=.3, stretch=(1, 1)): """Ragged patches over this share of the field."""; q = f.noise(size, seed, 4, stretch, .6); q = (q - q.mean()) / q.std(); at = np.quantile(q, 1 - share); return step(at - edge, at + edge, q)
    def foot(f, k=.55, deep=.35): """Darker towards its lower edge, where it meets the ground."""; return f.dim(step(1 - deep, 1.02, f.v / f.h) ** 1.3, k)
    def rect(f, x0, y0, x1, y1, soft=.7, round_=0.): """1 inside of a field of this field, in points."""; dx, dy = np.maximum(x0 - f.u, f.u - x1) + round_, np.maximum(y0 - f.v, f.v - y1) + round_; d = np.hypot(np.maximum(dx, 0), np.maximum(dy, 0)) + np.minimum(np.maximum(dx, dy), 0) - round_; return step(soft, -soft, d)
    def disc(f, x, y, r, soft=.7): return step(soft, -soft, np.hypot(f.u - x, f.v - y) - r)
    def stones(f, size, seed=0, flat=1., jitter=.38):
        """Stones of all shapes side by side. Out: a number for each, and how far its edge is, in points."""
        g = np.random.default_rng(seed + 1); nx, ny = max(1, round(f.w / size)), max(1, round(f.h / size / flat)); sx, sy = f.w / nx, f.h / ny; J = g.uniform(-jitter, jitter, (ny, nx, 2)); T = g.uniform(0, 1, (ny, nx)); cx, cy = np.floor(f.u / sx).astype(int), np.floor(f.v / sy).astype(int); best = np.full((2, f.h, f.w), 1e9); who = np.zeros((f.h, f.w))
        for i in range(-2, 3):
            for j in range(-2, 3): x, y = cx + i, cy + j; m = (y % ny, x % nx); d = np.hypot(f.u - (x + .5 + J[m][..., 0]) * sx, (f.v - (y + .5 + J[m][..., 1]) * sy) / flat); first = d < best[0]; best[1] = np.where(first, best[0], np.minimum(best[1], d)); who = np.where(first, T[m], who); best[0] = np.minimum(best[0], d)
        return who, (best[1] - best[0]) / 2
    def courses(f, high, long, seed=0, shift=.5):
        """Bricks, blocks or boards in rows. Out: a number for each, and how far its edge is, in points."""
        g = np.random.default_rng(seed + 2); n = max(1, round(f.h / high)); m = max(1, round(f.w / long)); high, long = f.h / n, f.w / m; k = np.floor(f.v / high).astype(int); u = f.u + long * (shift * k + g.uniform(-.1, .1, n)[k]); i = np.floor(u / long).astype(int) % m; return g.uniform(0, 1, (n, m))[k, i], np.minimum(np.minimum(f.v % high, high - f.v % high), np.minimum(u % long, long - u % long))
    def leaves(f, tones, size=7, n=None, seed=0, long=1.9, deep=.42):
        """Leaves that lie over each other, each with a light side and a shade below it. tones: their colours, dark ones first: those that lie deepest."""
        g = np.random.default_rng(f.seed * 77 + seed); n = n or int(f.w * f.h / size ** 2 * 2.6); tones = np.array(tones)
        for i in range(n):
            x, y, a, r = g.uniform(0, f.w), g.uniform(0, f.h), g.uniform(0, np.pi * 2), size * g.uniform(.7, 1.25) / 2; t = i / n; c = tones[min(int((t * .75 + g.uniform(0, .25)) * len(tones)), len(tones) - 1)] * g.uniform(.86, 1.14); m = int(r * long + 3)
            for X in ((x, x - f.w, x + f.w) if x < m or x > f.w - m else (x,)):
                x0, x1, y0, y1 = max(0, int(X) - m), min(f.w, int(X) + m), max(0, int(y) - m), min(f.h, int(y) + m)
                if x1 <= x0 or y1 <= y0: continue
                dx, dy = f.u[y0:y1, x0:x1] - X, f.v[y0:y1, x0:x1] - y; p, q = dx * np.cos(a) + dy * np.sin(a), -dx * np.sin(a) + dy * np.cos(a); wide = lambda p: np.maximum(1 - np.abs(p / (long * r)) ** 1.7, .02); d = np.abs(q) / r / wide(p); low = np.abs(q - 1.1 * np.cos(a)) / r / wide(p - 1.1 * np.sin(a))
                f.col[y0:y1, x0:x1] = mix(f.col[y0:y1, x0:x1], f.col[y0:y1, x0:x1] * (1 - deep), step(1.25, .8, low)); light = 1 + .28 * np.clip(-(q * np.cos(a) + p * np.sin(a)) / r, -1, 1); f.col[y0:y1, x0:x1] = mix(f.col[y0:y1, x0:x1], c * (light + .12 * np.exp(-(q / .6) ** 2))[..., None], step(1.1, .8, d)); f.hole[y0:y1, x0:x1] *= 1 - step(1.05, .9, d)
        return f

def packed(fields, top, size, **more):
    """Further fields, each (width, height), each as high up below `top` as it finds room, in the order in which they are named: who adds one at the end moves none of the others."""
    low = np.full(size // 8, top)
    for name, (w, h) in more.items():
        k = -(-w // 8); y, i = min((low[i:i + k].max(), i) for i in range(len(low) - k + 1))
        if y + h > size: raise ValueError(f'no room for {name}')
        fields[name] = (i * 8, int(y), w, h); low[i:i + k] = y + h
    return fields

class Page:
    """The picture of a family. fields: {name: (x, y, width, height)} in points; a function of the field's name in `paint` paints each."""
    def __init__(p, name, size, fields, paint, holes=(), rough=.92): p.name, p.size, p.fields, p.paint, p.holes = name, size, fields, paint, set(holes); p.shines = False
    def draw(p):
        col, hole, facts, glow = np.zeros((p.size, p.size, 3)), np.zeros((p.size, p.size)), np.zeros((p.size, p.size, 3)), np.zeros((p.size, p.size, 3)); had = np.zeros((p.size, p.size), bool)
        for i, (name, (x, y, w, h)) in enumerate(p.fields.items()):
            if x + w > p.size or y + h > p.size or had[y:y + h, x:x + w].any(): raise ValueError(f'{p.name}: {name} lies outside or on another field')
            f = Field(w, h, i + 1); p.paint[name](f); on = np.s_[y:y + h, x:x + w]; col[on], hole[on], facts[on], glow[on], had[on] = f.col, f.hole, np.dstack([f.lies, f.rough, f.metal]), f.glow, True
        return np.clip(col, 0, 1), hole, np.clip(facts, 0, 1), np.clip(glow, 0, 1)
    def save(p, folder):
        from PIL import Image
        byte = lambda a: np.rint(a * 255).astype(np.uint8); col, hole, facts, glow = p.draw(); half = lambda a, k: a.reshape(a.shape[0] // k, k, a.shape[1] // k, k, -1).mean((1, 3)); a = np.maximum(byte(1 - hole), 1)          # WebP forgets the colour of what has no alpha at all
        made = {p.name: Image.fromarray(np.dstack([byte(col), a]) if p.holes else byte(col)), f'{p.name}-facts': Image.fromarray(byte(half(facts, 4)))} | ({f'{p.name}-light': Image.fromarray(byte(half(glow, 4)))} if glow.any() else {})
        for n, im in made.items(): im.save(f'{folder}/{n}.webp', quality=86, method=6); print(f'{n}.webp', os.path.getsize(f'{folder}/{n}.webp'), 'bytes')


# ---------------------------------------------------------------- bodies
class Body:
    """Faces that lie on fields of a page. Each call takes the name of a field and lays the face on it as large as it is, `k` points to a unit, upright and with its foot at the lower edge of the field when it stands on the ground; `whole` stretches it over all of the field, and `part` (left, top, right, bottom, in parts of one) over a piece of it."""
    def __init__(b, page, seed=1, k=8., round_=35.): b.page, b.g, b.k, b.round_ = page, np.random.default_rng(seed), k, round_; b.at, b.uv, b.limit, b.lean, b.name, b.M = [], [], [], [], [], np.eye(4); b.part_, b.up = None, 0.
    @contextmanager
    def placed(b, x=0, y=0, z=0, *turns, size=1.): """All that is made inside stands there, turned: ('z', 90), ('x', 10) .."""; old = b.M; b.M = b.M @ put((x, y, z), turned(*turns) if turns else np.eye(3)) @ np.diag([*(np.ones(3) * size), 1]); yield b; b.M = old
    @contextmanager
    def named(b, name): """What is made inside takes the place of this part of the game's model."""; old = b.part_; b.part_ = name; yield b; b.part_ = old
    def take(b, T, uv, round_=None):
        """Triangles (n, 3, 3) and their places on the field, in points of the page."""
        T = np.asarray(T, float) @ b.M[:3, :3].T + b.M[:3, 3]
        if np.linalg.det(b.M[:3, :3]) < 0: T, uv = T[:, ::-1], np.asarray(uv)[:, ::-1]
        b.at.append(T); b.uv.append(np.asarray(uv, float)); b.limit.append(np.full(len(T), b.round_ if round_ is None else round_)); b.lean.append(np.full(len(T), b.up)); b.name += [b.part_] * len(T)
    def box_of(b, field): x, y, w, h = b.page.fields[field]; return V(x, y) + 1.5, V(w, h) - 3.
    def spread(b, q, field, whole=False, part=None, k=None, spot=None, low=False, frame=None):
        """Places (n, 2) on the face, to the right and up, as places on the page. frame: (left, bottom, width, height) on the face that all of the field covers, for a face that is made of several pieces."""
        o, room = b.box_of(field); lo, size = q.min(0), np.maximum(np.ptp(q, axis=0), 1e-6)
        if frame: s = np.clip((q - frame[:2]) / frame[2:], 0, 1); return o + np.c_[s[:, 0], 1 - s[:, 1]] * room
        if whole or part: l, t, r, d = part or (0, 0, 1, 1); s = (q - lo) / size; return o + np.c_[l + s[:, 0] * (r - l), d - s[:, 1] * (d - t)] * room
        k = (k or b.k) * min(1, *(room / (size * (k or b.k)))); free = room - size * k; s = V(*(spot if spot is not None else b.g.uniform(0, 1, 2))); s = V(s[0], 1.) if low else s; return o + np.c_[(q[:, 0] - lo[0]) * k, (size[1] - (q[:, 1] - lo[1])) * k] + free * s
    def face(b, P, field, turn=0, both=False, round_=None, **lay):
        """A flat piece by its corners, against the clock as one sees it. turn: the paint is turned by so many degrees. both: it is seen from behind as well."""
        P = np.asarray(P, float); n = unit(area(P - P[0])); W = b.M[:3, :3] @ n; x = np.cross((0, 0, 1), n) if abs(W[2]) < .8 or abs(n[2]) < .8 else V(1, 0, 0) - n * n[0]; x = unit(x); y = np.cross(n, x); q = np.c_[P @ x, P @ y]
        if turn: a = np.radians(turn); q = np.c_[q[:, 0] * np.cos(a) - q[:, 1] * np.sin(a), q[:, 0] * np.sin(a) + q[:, 1] * np.cos(a)]
        low = not turn and abs(W[2]) < .5 and (P @ b.M[:3, :3].T + b.M[:3, 3])[:, 2].min() < .3; uv = b.spread(q, field, low=low and 'spot' not in lay, **lay); t = np.array([(0, i, i + 1) for i in range(1, len(P) - 1)]); b.take(P[t], uv[t], round_)
        if both: b.take(P[t][:, ::-1], uv[t][:, ::-1], round_)
    def prism(b, plan, z0, z1, side, top=None, below=None, top_=None, whole=False, lid=None, round_=None, k=None, parts=None, skip=(), tops={}):
        """A body over an outline (against the clock from above). top_: another outline for its upper end. side: a field, or one for each side. parts: a piece of the field for each side."""
        A = np.array([(x, y, z0) for x, y in plan], float); B = np.array([(x, y, z1) for x, y in (plan if top_ is None else top_)], float); n = len(A)
        for i in range(n):
            j = (i + 1) % n
            if i not in skip: b.face([A[i], A[j], B[j], B[i]], side if isinstance(side, str) else side[i], whole=whole, part=parts[i] if parts else None, round_=round_, k=k)
        if top: b.face(B, top, round_=round_, k=k, **(lid or tops))
        if below: b.face(A[::-1], below, round_=round_, k=k)
    def box(b, size, side, top=None, below=None, taper=1., whole=False, lid=None, round_=20, k=None, parts=None, skip=(), tops={}):
        """A box that stands on 0: long, wide, high. Its sides in turn: right (-y), front (+x), left (+y), back (-x)."""
        x, y, z = size[0] / 2, size[1] / 2, size[2]; t = taper if np.ndim(taper) else (taper, taper); p = V((-x, -y), (x, -y), (x, y), (-x, y)); b.prism(p, 0, z, side, top or (side if isinstance(side, str) else side[0]), below, p * V(*t), whole, lid, round_, k, parts, skip, tops)
    def net(b, P, field, part=None, both=False, round_=60, whole=True, k=None, closed=False):
        """A grid of places (rows, columns, 3) as one bent piece: row 0 is its lower edge, columns go to the right as one sees it from outside."""
        P = np.asarray(P, float); R, C = P.shape[:2]; across = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=1), axis=2).mean(0))]; along_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2).mean(1))]; q = np.stack(np.meshgrid(across, along_), -1).reshape(-1, 2); uv = b.spread(q, field, whole=whole, part=part, k=k, low=False).reshape(R, C, 2); T, U = [], []
        for i in range(R - 1):
            for j in range(C - 1): a, c, d, e = (i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j); T += [[P[a], P[c], P[d]], [P[a], P[d], P[e]]]; U += [[uv[a], uv[c], uv[d]], [uv[a], uv[d], uv[e]]]
        T, U = np.array(T), np.array(U); real = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1) > 1e-6; T, U = T[real], U[real]; b.take(T, U, round_)
        if both: b.take(T[:, ::-1], U[:, ::-1], round_)
    def lathe(b, profile, cols, field, lid=None, part=None, round_=60, arc=360., start=0., whole=True, k=None, squash=1., lids={}):
        """What is turned about its upright axis: (radius, height) from below to above. The field goes once round it. lid: the field that closes its upper end."""
        w = np.radians(start + np.arange(cols + 1) * arc / cols); P = np.array([np.c_[np.cos(w) * r, np.sin(w) * r * squash, np.full(len(w), z)] for r, z in profile]); b.net(P, field, part, round_=round_, whole=whole, k=k)
        if lid: b.face(P[-1, :-1] if arc == 360 else P[-1], lid, round_=round_, **lids)
    def rod(b, p, q, r, field, cols=4, r1=None, part=None, whole=False, start=45., k=None):
        """A post, a rail or a strut from p to q, open at its ends."""
        p, q = V(*p), V(*q); d = unit(q - p); x = unit(np.cross(d, (0, 0, 1) if abs(d[2]) < .9 else (0, 1, 0))); y = np.cross(d, x); w = np.radians(start + np.arange(cols + 1) * 360 / cols); ring = lambda o, r: o + np.outer(np.cos(w) * r, x) + np.outer(np.sin(w) * r, y); b.net(np.array([ring(p, r), ring(q, r if r1 is None else r1)]), field, part, round_=50 if cols > 4 else 20, whole=whole, k=k)
    def loft(b, rings, n, field, part=None, round_=70, ends=(False, True), start=0., both=False):
        """A body from ring to ring, such as an arm, a robe or a horse's neck: each (middle x, y, z, half its width along x, along y[, tilt of the ring about y in degrees]). ends: whether it is closed below and above."""
        w = np.radians(start + np.arange(n + 1) * 360 / n); P = []
        for x, y, z, r, s, *tilt in rings: q = np.c_[np.cos(w) * r, np.sin(w) * s, w * 0]; P.append((q @ turned(('y', tilt[0])).T if tilt else q) + V(x, y, z))
        P = np.array(P); b.net(P, field, part, both, round_)
        for on, ring, s in ((ends[0], P[0], -1), (ends[1], P[-1], 1)):
            if on: l, t, r, d = part or (0, 0, 1, 1); b.face(ring[:-1][::s], field, part=(l, t, r, t + (d - t) * .2), round_=round_)
    def hull(b, P, field, round_=20, skip=-.7, k=None, **lay):
        """The smallest body with flat faces round these places. What looks down more than `skip` goes."""
        from things.things import hull
        for sh in hull(np.asarray(P, float)):
            if sh.normal.mean(0)[2] > skip: b.face(sh.at, field, round_=round_, k=k, **lay)
    def done(b):
        """{part: (corners: place, normal, place on the page; triangles)}. Corners that look and lie alike are one."""
        T, uv, lim, lean = np.concatenate(b.at), np.concatenate(b.uv) / b.page.size, np.cos(np.radians(np.concatenate(b.limit))), np.concatenate(b.lean); names = np.array([q or '' for q in b.name]); out = {}
        for part in dict.fromkeys(names):
            on = names == part; t, u, l, e = T[on], uv[on], lim[on], lean[on]; g = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); big = np.linalg.norm(g, axis=1) > 1e-5; t, u, l, e, g = t[big], u[big], l[big], e[big], g[big]; n = unit(g); _, at = np.unique(t.reshape(-1, 3).round(3), axis=0, return_inverse=True); at = at.reshape(-1, 3); N = np.zeros((len(t), 3, 3)); who = [[] for _ in range(at.max() + 1)]
            for i, row in enumerate(at): [who[c].append(i) for c in row]
            for i in range(len(t)):
                for j in range(3): near = np.array(who[at[i, j]]); near = near[n[near] @ n[i] >= l[i] - 1e-6]; N[i, j] = unit(unit(g[near].sum(0)) + V(0, 0, e[i]))
            rows = np.c_[t.reshape(-1, 3), N.reshape(-1, 3), u.reshape(-1, 2)]; _, first, tri = np.unique(np.rint(rows * V(1e3, 1e3, 1e3, 60, 60, 60, 2e4, 2e4)), axis=0, return_index=True, return_inverse=True); out[part] = rows[first], tri.reshape(-1, 3)
        return out


# ---------------------------------------------------------------- the files
def write(path, name, page, parts, rough=.95, **more):
    """A mesh for each part, whose picture lies beside the file. glTF has Y up: (x, y, z) -> (x, z, -y). more: `replaces`, `without`, `keep`."""
    lay = lambda P: np.c_[P[:, 0], P[:, 2], -P[:, 1]]; out, views, acc, meshes, nodes, used = bytearray(), [], [], [], [], []
    def number(a, dtype, code, kind, most=0, **k):
        if most: w = np.zeros((len(a), 4 // np.dtype(dtype).itemsize), dtype); w[:, :a.shape[1]] = np.rint(np.clip(a, -1, 1) * most); a = w; k['normalized'] = True; views.append(dict(buffer=0, byteOffset=len(out), byteLength=a.nbytes, byteStride=4))
        else: a = np.ascontiguousarray(a, dtype); views.append(dict(buffer=0, byteOffset=len(out), byteLength=a.nbytes))
        out.extend(a.tobytes()); out.extend(bytes(-len(out) % 4)); acc.append(dict(bufferView=len(views) - 1, componentType=code, count=len(a), type=kind, **k)); return len(acc) - 1
    seen = lambda uv, t: any(((uv * page.size >= (x, y)) & (uv * page.size <= (x + w, y + h))).all(1).any() for x, y, w, h in (page.fields[q] for q in t)); holes = any(seen(rows[:, 6:8], page.holes) for rows, _ in parts.values())
    for part, (rows, tri) in parts.items():
        P = lay(rows[:, :3]).astype('<f4'); meshes.append(dict(primitives=[dict(attributes=dict(POSITION=number(P, '<f4', 5126, 'VEC3', min=P.min(0).tolist(), max=P.max(0).tolist()), NORMAL=number(lay(rows[:, 3:6]), 'i1', 5120, 'VEC3', 127), TEXCOORD_0=number(rows[:, 6:8], '<u2', 5123, 'VEC2', 65535)), indices=number(tri.ravel(), '<u2', 5123, 'SCALAR'), material=0)])); nodes.append(dict(name=part or name.upper(), mesh=len(nodes)))
    pictures = [page.name, f'{page.name}-facts'] + ([f'{page.name}-light'] if more.pop('shines', False) else [])
    paint = dict(name=page.name, pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), metallicRoughnessTexture=dict(index=1))) | (dict(alphaMode='MASK', alphaCutoff=.5) if holes else {}) | (dict(emissiveTexture=dict(index=2), emissiveFactor=[1, 1, 1]) if len(pictures) > 2 else {})
    text = json.dumps(dict(asset=dict(version='2.0', generator='tools/models/things'), scene=0, scenes=[dict(nodes=list(range(len(nodes))), extras=dict(replaces=more.pop('replaces', name), lies='red') | more)], nodes=nodes, meshes=meshes, materials=[paint], textures=[dict(extensions=dict(EXT_texture_webp=dict(source=i))) for i in range(len(pictures))], images=[dict(uri=f'{q}.webp', mimeType='image/webp') for q in pictures],
                           extensionsUsed=['EXT_texture_webp', 'KHR_mesh_quantization'], extensionsRequired=['EXT_texture_webp'], accessors=acc, bufferViews=views, buffers=[dict(byteLength=len(out))]), separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, len(text) + len(out) + 28) + struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(out), b'BIN\0') + bytes(out))

def main():
    family, folder, only = importlib.import_module(f'things.{sys.argv[1]}'), sys.argv[2], sys.argv[3:]; os.makedirs(folder, exist_ok=True)
    if not only or 'page' in only: family.PAGE.save(folder)
    for name, how in family.ALL.items():
        if only and name not in only: continue
        b = Body(family.PAGE, seed=sum(map(ord, name))); b.part_ = getattr(family, "PART", {}).get(name); more = how(b) or {}; parts = b.done(); path = f'{folder}/{name}.glb'; write(path, name, family.PAGE, parts, **more); at = np.concatenate([r[:, :3] for r, _ in parts.values()]); print(f'{name}: {sum(len(t) for _, t in parts.values())} triangles, {" x ".join(f"{q:.1f}" for q in np.ptp(at, axis=0))}, {os.path.getsize(path)} bytes')

if __name__ == '__main__': main()
