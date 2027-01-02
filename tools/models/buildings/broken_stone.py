# Masonry that has been hit and stays solid: it leans, its top hangs down in the middle, and where a shell has struck one sees broken stone and no hollow. A `walls` with `bites` is a house of thin sheets that one looks into; this is for what has no inside: posts, parapets, piers, steps.
from buildings.china_parts import *

class Wound:
    """Where a shell has struck: its middle, how wide, how deep the face is pushed in there, and the way out of the face, `out`. It is measured along the face, so what has been pushed in is still in it."""
    def __init__(w, at, r, deep, out, seed=3): w.at, w.r, w.deep, w.out, w.seed = V(*at), r, deep, unit(V(*out)), seed
    def far(w, P):
        """0 in its middle, 1 at its ragged edge"""
        u = P - w.at; h = u @ w.out; u = u - h[:, None] * w.out; return np.linalg.norm(u, axis=1) / w.r + .7 * (cloud(u + w.at, 1.1 / w.r ** .5, w.seed, 2) - .5) + 9 * (h < -1.4 * w.deep - 2.5)
def nearest(wounds, P): return np.min([w.far(P) for w in wounds], 0) if wounds else np.full(len(P), 9.)
def spots(a, e, middles, near=1.3, wide=5., keep=()):
    """Places from a to e, so many that a face can be dented: `near` from each other round the middles, far apart elsewhere"""
    u = [a]
    while u[-1] < e - .4 * near: u.append(u[-1] + (near if any(abs(u[-1] + near / 2 - m) < wide for m in middles) else 3.4))
    u[-1] = e; u = np.array(u); return np.unique(np.round(np.r_[u[[min(abs(x - k) for k in (*keep, 1e9)) > .4 for x in u]], keep, a, e], 4))

def lumps(c, base=rgb(136, 110, 78), size=1.15):
    """Broken stone: lumps, none like the next, with dark gaps"""
    P = c.P / size + 1.5 * np.stack([cloud(c.P / size, .5, k, 2) - .5 for k in (41, 42, 43)], -1); cell = np.floor(P); near = np.abs(P - cell - .5).max(1) * 2; tone = men.noise(cell * V(1.37, 2.11, 1.73), 1., 9); return np.clip(mix(base * .5, base * 1.36, step(.2, .8, tone)) * (1 - .4 * step(.72, 1., near) * step(.3, .55, cloud(c.P, .9, 23, 2)))[:, None], 0, 1)
def gravel(c): c.lay(c.all, lumps(c, rgb(112, 92, 66), .8), .95); c.edge = c.edge * 0 + 9; c.lies -= .45
def raw(c, far, base=rgb(136, 110, 78)):
    """The stone in a wound, darker the further in"""
    k = step(1.02, .94, far); c.col = mix(c.col, lumps(c, base) * (1.08 - .4 * step(.6, .1, far))[:, None], k); c.team = c.team * (1 - k); c.edge = np.where(k > .3, 9., c.edge); c.rough = np.where(k > .5, .95, c.rough); c.lies -= .5 * k; c.lay(.45 * band(.97, 1.1, far, .05), rgb(196, 166, 122))

def mass(b, net, paint, wounds=(), give=lambda P: P, hard=((), ()), broken=None, at=None, inner=None, **k):
    """A face, or several that go round a body, through rows by columns of points, seen from outside. give: f(places) -> places, how all of it leans or sags (its paint goes with it). hard: rows and columns that are edges. broken: paint of the wound, f(c, far), else `raw`. inner: a place within the body, if its middle is none."""
    P = np.asarray(net, float); R, C = P.shape[:2]; flat = P.reshape(-1, 3); far = nearest(wounds, flat); q = give(flat.copy())
    for w in wounds: q = q - w.out * (w.deep * step(1., .45, w.far(flat)) * (.8 + .5 * (cloud(flat, .9, w.seed + 5, 2))))[:, None]
    way = lambda axis: np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=axis), axis=-1).max(1 - axis))]; u, v = way(0), way(1); F = np.stack(np.meshgrid(u, v, indexing='ij'), -1).reshape(-1, 2); n = np.arange(R * C).reshape(R, C); a_, b_, c_, d_ = flat[n[:-1, :-1]], flat[n[:-1, 1:]], flat[n[1:, 1:]], flat[n[1:, :-1]]; sign = 1 if (np.cross(c_ - a_, d_ - b_) * ((a_ + c_) / 2 - (flat.mean(0) if inner is None else V(*inner)))).sum() > 0 else -1; at_, no, fl, tri = [], [], [], []
    for i in range(R - 1):
        for j in range(C - 1):
            c = n[[i, i, i + 1, i + 1], [j, j + 1, j + 1, j]]; hit = (far[c] < 1.05).any(); parts = ((0, 1, 2), (0, 2, 3)) if hit else ((0, 1, 2, 3),)
            for t in parts: m = c[list(t)]; s = len(at_); N = np.cross(q[m[1]] - q[m[0]], q[m[2]] - q[m[0]]) + (np.cross(q[m[2]] - q[m[0]], q[m[3]] - q[m[0]]) if len(t) == 4 else 0); N = unit(N + 1e-9) * sign; at_ += list(q[m]); no += [N] * len(t); fl += list(F[m]); tri += [(s, s + 1, s + 2)] + ([(s, s + 2, s + 3)] if len(t) == 4 else [])
    lines = [[u[i] for i in hard[0]], [v[j] for j in hard[1]]]
    def edge(p): return np.min([np.full(len(p), 9.)] + [np.abs(p[:, a] - x) for a in (0, 1) for x in lines[a]], 0)
    def skin(c, coat=b.painter(paint)): coat(c); wounds and (broken or raw)(c, nearest(wounds, c.L))
    b.add([Sheet(np.array(at_), np.array(no), np.array(fl), np.array(tri), edge)], skin, at, **k)

def chipped(b, rings, paint, wounds, near=1.2, wide=3.6, **k):
    """A body out of rings of equally many corners, as `solid` has them, from below to above, closed above: a block, a pier. Its faces are divided where a wound is"""
    R = [np.array(r, float) for r in rings]; n = len(R[0]); parts = lambda A, E: max(1, int(np.ceil(np.linalg.norm(E - A, axis=-1).max() / near))) if min(np.linalg.norm(A + (E - A) * t - w.at, axis=-1).min() - w.r for w in wounds for t in np.linspace(0, 1, 5)) < wide * .3 else 1
    cols = [parts(np.array([r[j] for r in R]), np.array([r[(j + 1) % n] for r in R])) for j in range(n)]; round_ = lambda r: np.concatenate([r[j] + (r[(j + 1) % n] - r[j]) * np.linspace(0, 1, m, endpoint=False)[:, None] for j, m in enumerate(cols)] + [r[:1]])
    R.append(R[-1].mean(0) + (R[-1] - R[-1].mean(0)) * .03); net = [round_(R[0])]
    for a, e in zip(R, R[1:]): net += [round_(a) + (round_(e) - round_(a)) * t for t in np.linspace(0, 1, parts(a, e) + 1)[1:]]
    mass(b, net, paint, wounds, **k)
