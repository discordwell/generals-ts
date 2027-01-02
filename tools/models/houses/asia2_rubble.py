# What is left of the houses of the Asian towns' second half at the very end, on top of asia2_falls.py. As with the game's each is a heap of its own: walls a storey or two high that lean apart, in them a hill that rises in the middle, large plates tipped on it, and on top the one thing by which one knows whose it is: boards, girders, a tiled roof.
#
# front_of, walled               a side of a house as it was, each bay and storey in its place, blackened
# crown                          walls round a heap: torn along their top, leaning out, joined at the corners
# hill                           what fell between them: flat facets, full of pieces in the colours of the house, one height or several
# slab_of, lay_board, girders    a large piece of wall or roof, a board that lies askew, posts of iron
from houses.asia2_falls import *

EARTH, SLAG = rgb(112, 88, 60), rgb(50, 49, 50)


def part_of(c, on):
    """Some of the points of a piece, as a canvas of their own"""
    q = copy.copy(c)
    for k, v in c.__dict__.items():
        if k != 'M' and isinstance(v, np.ndarray) and v.shape[:1] == on.shape: setattr(q, k, v[on])
    return q
def sooted(c, dark, seed):
    """Burnt wall: torn black fields over what is left of its colours"""
    n_ = cloud(c.P * V(1, 1, .45), .16, seed, 4) + .45 * (cloud(c.P * V(1, 1, .2), .9, seed + 1, 2) - .5) + .2 * (cloud(c.P, 1.5, seed + 2, 2) - .5); k_ = step(.60 - .3 * dark, .72 - .3 * dark, n_); c.col = c.col * (1.02 - .25 * dark) * (1 - .1 * step(.4, .6, n_))[:, None]; c.lay(.9 * k_, CINDER * .62); c.glow = c.glow * 0; c.lies -= 1.5 * k_; c.soil = k_
def side_(plan, i): q = flatly(plan); a, e = q[i], q[(i + 1) % len(q)]; long = np.linalg.norm(e - a); d = (e - a) / long; return lambda c: np.clip((np.c_[c.x, c.y] - a) @ d, 0, long - 1e-3), long
def front_of(k, i, dark=.5, seed=3):
    """k: the block, i: which side. dark: how much of it is black"""
    along_, long = side_(k.plan, i); n = max(1, round(long / k.bay)); w = long / n
    def paint(c):
        s = along_(c); c.lay(c.all, BROKEN * .7); spared_ = []
        for m, (z, z2) in enumerate(zip(k.levels, k.levels[1:])):
            for j in range(n):
                kind = k.kind(i, j, n, m); on = (c.z >= (z if m else -9.)) & (c.z < z2) & (np.floor(s / w) == j)
                if kind is None or not on.any(): continue
                p = part_of(c, on); k.tiles[kind][0](p, s[on] - j * w, c.z[on] - z, w, z2 - z)
                for name in ('col', 'rough', 'lies', 'team', 'bare', 'glow'): getattr(c, name)[on] = getattr(p, name)
                if hasattr(p, 'after'): spared_.append((on, p))
        sooted(c, dark, seed)
        for on, p in spared_: p.col, p.soil = c.col[on], c.soil[on]; p.after(); c.col[on], c.soil[on] = p.col, p.soil
    return calm_(paint)
def walled(coat, holes=(), size=(4., 7.), frame=BROKEN * .8):
    """For `crown`: a wall that a house paints as one large picture, coat(i), with black openings: {side: [(along, its lower edge), ..]}"""
    def of(k, i, dark, seed):
        along_, long = side_(k.plan, i)
        def paint(c):
            s = along_(c); p = copy.copy(c); p.a, p.b = s, c.z; coat(i)(p); c.col, c.rough, c.lies = p.col, p.rough, p.lies
            for u, v in dict(holes).get(i, ()): w, h = size; c.lay(field(s, c.z, u - w / 2 - .5, u + w / 2 + .5, v - .6, v + h + .4), frame); c.lay(field(s, c.z, u - w / 2, u + w / 2, v, v + h), BLACK)
            sooted(c, dark, seed)
        return calm_(paint)
    return of
def crown(b, k, high, out=2.2, seed=3, corners=None, sides=None, mids=None, dark=.5, thick=1.3, teeth=4.4, rough=1.2, z0=None, fine=.7, paint=None, lip=None):
    """k: a block of the house. high: how high its walls still stand; corners, mids: {which: another height} for a corner or the middle of a side; sides: which are left. out: how far they lean apart for each ten units of height; paint: as front_of; lip: paint of its torn edge"""
    g = np.random.default_rng(seed); q = flatly(k.plan); n = len(q); d = np.roll(q, -1, 0) - q; long = np.linalg.norm(d, axis=1); d = d / long[:, None]; no = np.c_[d[:, 1], -d[:, 0]]; z0 = k.levels[0] if z0 is None else z0; H = high * g.uniform(.8, 1.15, n); M_ = high * g.uniform(.55, 1., n)
    for i, h in (corners or {}).items(): H[i % n] = h
    for i, h in (mids or {}).items(): M_[i % n] = h
    far = [(no[i - 1] + no[i]) / (1 + no[i - 1] @ no[i]) * out * g.uniform(.6, 1.3) for i in range(n)]; coat = paint or front_of
    for i in range(n) if sides is None else sides:
        e = (i + 1) % n; L = long[i]; m = max(2, round(L / teeth)); t = np.r_[0, np.sort(np.linspace(0, L, m + 1)[1:-1] + g.uniform(-.25, .25, m - 1) * L / m), L]; mid = L * g.uniform(.38, .62); h = np.interp((t[:-1] + t[1:]) / 2, [0, mid, L], [H[i], M_[i], H[e]]) + g.uniform(-rough, rough, m); slant = g.uniform(-1.6, 1.6, m) * rough; line = [(0, -.6), (L, -.6), (L, max(H[e], .5))]
        for r in range(m - 1, -1, -1):                                   # long slants, and here and there a step: no row of teeth
            line += [((t[r] + t[r + 1]) / 2 + g.uniform(-.3, .3) * L / m, max(h[r], .5))]
            if r and g.uniform() < .4: u = t[r] + g.uniform(-.1, .1) * L / m; line += [(u + .25, max(h[r] + slant[r], .5)), (u, max(h[r - 1] - slant[r], .5))]
        line += [(0, max(H[i], .5))]; line = [p for j, p in enumerate(line) if j < 2 or math.dist(p, line[j - 1]) > .15]; bow = no[i] * out * g.uniform(.1, 1.)
        def lay(sheets, s0=0.):
            for sh in sheets: p, nn = np.array(sh.at, float), np.array(sh.normal, float); s, w, y = p.T; r = (s / L)[:, None]; off = np.where(r < .5, far[i] + (bow - far[i]) * r * 2, bow + (far[e] - bow) * (r * 2 - 1)) * (w / 10)[:, None]; at = np.c_[q[i] + d[i] * p[:, :1] + no[i] * p[:, 2:] + off, z0 + w]; sh.at, sh.normal = at, unit(np.c_[d[i] * nn[:, :1] + no[i] * nn[:, 2:], nn[:, 1] - .1 * out * nn[:, 2]])
            return sheets
        b.add(lay([panel(np.eye(4), line)]), coat(k, i, dark, seed + i), fine=fine); b.add(lay([panel(put((0, 0, -thick)), [(np.clip(x, thick, L - thick), y) for x, y in line], (), True)]), coat(k, i, min(dark + .12, .8), seed + i + 40), fine=fine * .7); b.add(lay([rim(np.eye(4), line[2:] + line[:1] if len(line) > 4 else line, thick)]), lip if lip is not None else crumb_, fine=.6)
        a_ = [q[i] - no[i] * .2, q[e] - no[i] * .2, q[e] - no[i] * 1.1, q[i] - no[i] * 1.1]; top = min(H[i], M_[i], H[e]) - .8; top > 1.5 and b.cast.append(solid([np.c_[np.array(a_), np.full(4, h_)] for h_ in (z0 - 1, z0 + top)], 0))
def hill(b, x, y, z, peaks, tones, seed=1, cell=4.2, rough=1.4, base=SLAG, foot=0., fine=.72, within_=None, cast=.55, creased=.0):
    """x, y: from where to where; z: its height at the edge; peaks: [(x, y, how high above z, how wide)]; tones: the colours of the pieces in it; foot: how far below z its edge ends. creased: dark folds, as in earth. Out: its height at a place"""
    g = np.random.default_rng(seed); n, m = (max(4, round((q[1] - q[0]) / cell) + 1) for q in (x, y)); X, Y = np.meshgrid(np.linspace(*x, n), np.linspace(*y, m)); edge = np.minimum(np.minimum(X - x[0], x[1] - X), np.minimum(Y - y[0], y[1] - Y)); free = edge > .1; X, Y = X + g.uniform(-.34, .34, X.shape) * cell * free, Y + g.uniform(-.34, .34, X.shape) * cell * free; tones = np.array(tones); wild = g.uniform(-rough, rough, X.shape)
    def over(X, Y): return np.max([h * np.clip(1 - (np.hypot(X - px, Y - py) / r) ** 1.5, 0, 1) for px, py, h, r in peaks], 0)
    h = z + over(X, Y) + wild * free - foot * ~free; net = np.dstack([X, Y, h]); tri = []
    for i in range(m - 1):
        for j in range(n - 1): a, e, f, k = net[i, j], net[i, j + 1], net[i + 1, j + 1], net[i + 1, j]; tri += [(a, e, f), (a, f, k)] if abs(h[i, j] - h[i + 1, j + 1]) < abs(h[i, j + 1] - h[i + 1, j]) else [(a, e, k), (e, f, k)]
    def paint(c):
        c.lay(c.all, base, .95); c.col = c.col * (.25 + 1.9 * step(.3, .72, cloud(c.P, .5, seed + 2, 4)))[:, None]
        for size, share in ((1.3, .3), (2.4, .3), (4.4, .2)): near, who_ = splinters(c, size, seed + int(size * 7)); on = (who_ > 1 - share) * step(.9, .3, near); c.lay(.92 * on, tones[np.clip(((who_ - 1 + share) / share * len(tones)).astype(int), 0, len(tones) - 1)] * (.7 + 1. * cloud(c.P, .9, seed, 2))[:, None]); c.lay(.6 * step(.3, .9, near) * (who_ > 1 - share), DARK)
        creased and c.lay(creased * step(.1, .02, np.abs(cloud(c.P * V(1, .35, 1), .3, seed + 4, 3) - .5)), base * .4); c.lay(.7 * step(.58, .7, cloud(c.P, .13, seed + 5, 4)), CINDER * .6); c.bare = c.all * .8; c.lies -= .3; c.soil = step(.5, .7, cloud(c.P, .13, seed + 5, 4))
    faceted(b, tri, calm_(paint), fine); cast and peaks and [b.casts([(px + r * .5 * math.cos(t), py + r * .5 * math.sin(t)) for t in np.arange(6) * np.pi / 3], (-1, z + h * cast)) for px, py, h, r in peaks]
    return lambda x_, y_: float(z + over(np.array(x_, float), np.array(y_, float)))
def slab_of(b, at, size, tip, turn, paint, thick=.9, seed=None, fine=.85):
    """A large piece of wall, floor or roof: at, its middle; size; tip: how steep (about its long side, then about the other). paint: a colour, a paint, or a front f(c, u, v, wide, high). seed: its edge is broken"""
    w, h = size; M = put(at, turned(('x', tip[0]), ('y', tip[1]), ('z', turn))); flat_ = callable(paint) and paint.__code__.co_argcount == 5; o = oblong(-w / 2, w / 2, -h / 2, h / 2) if seed is None else torn_field(-w / 2, w / 2, -h / 2, h / 2, (0, 1, 2, 3), seed, 3.2, min(w, h) * .09)
    def skin(c):
        paint(c, np.clip(c.a + w / 2, 0, w), np.clip(c.b + h / 2, 0, h), w, h) if flat_ else b.painter(paint)(c); c.glow = c.glow * 0; n_ = cloud(c.P, .17, 9 + int(w), 4); c.col = c.col * .76; c.lay(.85 * step(.52, .62, n_), CINDER * .65); c.lay(.85 * (np.abs(c.LN[:, 2]) < .5), BROKEN * .9); c.lies -= step(.5, .6, n_)
    I = np.eye(4); b.add([panel(I, o), rim(I, o, thick), panel(put((0, 0, -thick)), o, (), True)], calm_(skin), M, fine=fine)
def lay_board(b, at, tilt, turn, w, h, *a, roll=0., **k):
    """A board that has come down. tilt: 0 upright, 90 on its back; turn: which way it looks, 0 towards -Y"""
    held, b.lean = b.lean, put(at, turned(('y', roll), ('x', -tilt), ('z', turn))); board(b, facing(-w / 2, 0, -h / 2, -90), w, h, *a, shine=0., **k); b.lean = held; p = b.pieces[-1]; clean_ = p.paint
    @functools.wraps(clean_)
    def dirty(c): clean_(c); n = cloud(c.P, .2, 7 + int(w), 4) + .3 * (cloud(c.P, 1.3, 8, 2) - .5); c.col = c.col * (.8 - .62 * step(.47, .62, n))[:, None]
    p.paint = dirty
def girders(b, ends, r=1.1, colour=rgb(104, 62, 44)):
    def paint(c): metal(colour, 4, .5)(c); blotch(c, 1.2, .55, .3, 6)
    b.rods(ends, r, calm_(paint), 4, fine=.7)
def stones(b, x, y, z, r, n, tone, seed=5, size=(1.8, 5.), high=3.): debris(b, (x, y, z), r, n, size, calm_(lambda c: (plaster(tone, 5)(c), blotch(c, 1.2, .5, .4, 7))), seed, high)
