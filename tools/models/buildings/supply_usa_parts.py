# What America's supply center has beside the toolbox, and what others could use: a tank whose white paint is old, worn roof sheet with its streaks along the roof, wire that is dark on its shaded side, a badge with wings, a tank that has been struck, and a cut that keeps one body out of another.
from buildings.airfield_usa_parts import *
from buildings.command_usa_parts import BLACK, CREAM as IVORY, GOLD as GILT, crest

OLDPAINT, LICHEN, MOULD, OCHRE, OLD = rgb(228, 220, 196), rgb(122, 114, 74), rgb(44, 42, 34), rgb(150, 106, 52), rgb(124, 68, 54)


# ---------------------------------------------------------------- old paint
def flecked(c, q, much, seed=5):
    """What ten years outside do to white paint: dull patches, lichen, and sharp flecks of rust and black mould, which stand close together in some places and hardly at all in others. q: places on the surface, drawn out along the way in which the water runs. much: for each point, how far gone it is, 0 to 1"""
    wide, mid, fine, dots = cloud(q, .13, seed, 2), cloud(q, .42, seed + 3, 3), cloud(q, 1.5, seed + 6, 3), cloud(q, 2.9, seed + 9, 2); near = much + .9 * (wide - .5) + .6 * (mid - .5)
    c.col = c.col * (.9 + .2 * mid)[:, None]; c.lay(.42 * step(.3, .85, near + .5 * (fine - .5)), LICHEN); c.lay(.45 * step(.62, .74, fine + .5 * (near - .5)), OCHRE); c.lay(.62 * step(.69, .77, fine + .55 * (near - .5)), OLD * .75); c.lay(.72 * step(.66, .75, dots + .66 * (near - .5)), MOULD)
def tankskin(mid, top, foot):
    """The side of an upright tank at `mid`, rusty below its rim and mouldy at its foot"""
    def skin(c):
        u, z = np.arctan2(c.y - mid[1], c.x - mid[0]) * 8.4, c.z; c.lay(c.all, OLDPAINT, .88); q = np.c_[u, z * .55, u * 0]; flecked(c, q, .38 + .24 * np.exp(-np.maximum(top - z, 0) / 3.) + .5 * np.exp(-np.maximum(z - foot, 0) / 3.2))
        joints(c, (4.55, z - foot, 0), dark=.16, wide=.14); runs_ = step(.56, .68, cloud(np.c_[u, z * .035, u * 0], .75, 21, 2)) * np.exp(-np.maximum(top - z, 0) / 7); c.lay(.3 * runs_, OLD * .9); c.lay(.45 * step(3.2, .2, z - foot + 2.2 * (cloud(q, .5, 31, 3) - .5)), OCHRE * .7); c.lay(.5 * step(1., 0, z - foot + .8 * (cloud(q, .9, 33, 2) - .5)), MOULD); c.col = c.col * 1.2
    return skin
def tanklid(mid, r):
    """Its top, where rain stands: thick with lichen round the edge, a paler field where it dries first"""
    def skin(c):
        c.lay(c.all, OLDPAINT * .86, .9); u, v = c.x - mid[0], c.y - mid[1]; far = np.hypot(u, v) / r; flecked(c, c.P, .45 + .16 * step(.35, 1., far + .5 * (cloud(c.P, .22, 41, 2) - .5)), 45); a = np.arctan2(v, u); d = np.abs((a * 10 / (2 * np.pi) + .5) % 1 - .5) * 2 * np.pi / 10 * far * r; c.col = c.col * (1 - .2 * np.exp(-(d / .13) ** 2))[:, None]; c.lies -= .55
    return skin

def worn(paint, mid, foot, seams=6.05):
    """Roof sheet that has lain in the rain for years: streaks of light and dark along the roof (X), pale where it is nearly level, dark along its lower edge, thin seams across. mid: y of the ridge; foot: how far from there its lower edge is"""
    def skin(c):
        paint(c); q = np.abs(c.y - mid); way = np.c_[c.x * .045, c.y * 1. + c.z * .6, c.x * 0]; n, fine = cloud(way, .55, 71, 3), cloud(way * (3.2, 1, 1), 1.5, 74, 2); k = step(foot - 2.9, foot - .4, q + 1.1 * (n - .5))
        c.col = c.col * (1.0 + 1.5 * (n - .5) + .4 * (fine - .5))[:, None]; c.col = c.col * (1 - .46 * k)[:, None]; c.lay(.3 * step(.55, .68, n) * step(foot - 7, foot - 1, q), rgb(112, 98, 78)); joints(c, (seams, c.x - 3.1, 0), dark=.22, wide=.15)
    return skin


def tankinside(mid, top):
    """Its other side, which one sees through a hole: brown with rust, lit from above, black where it has burnt below"""
    def skin(c):
        u = np.arctan2(c.y - mid[1], c.x - mid[0]) * 8.4; c.lay(c.all, rgb(112, 84, 64), .95); c.col = c.col * (.7 + .6 * cloud(np.c_[u, c.z * .3, u * 0], .5, 81, 3))[:, None]; joints(c, (4.55, c.z, 0), dark=.3, wide=.25); c.lay(.8 * step(top - 2, top - 15, c.z + 5 * (cloud(c.P, .25, 83, 2) - .5)), SOOT); c.lies -= 1
    return skin


# ---------------------------------------------------------------- wire
def two_sided(b):
    """All wire of the building takes its light from the side on which one stands: bright in the sun, dark grey in the shade. Two nets, a hand's breadth apart, one for each side"""
    new = []
    for part, at, no, uv in b.wires:
        at, uv = np.asarray(at, float).reshape(-1, 2, 2, 3), np.asarray(uv, float).reshape(-1, 2, 2, 2); n = unit(np.cross(at[:, 0, 1] - at[:, 0, 0], at[:, 1].mean(1) - at[:, 0].mean(1)))[:, None, None]
        for s in (1, -1): new.append((part, at + n * .04 * s, np.broadcast_to(n * s, at.shape).copy(), uv))
    b.wires = new


# ---------------------------------------------------------------- a badge with wings
FEATHERS = (.5, 1.55, 5.2, GILT, GILT), (-.4, .45, 4.3, IVORY, IVORY), (-1.3, -.45, 3.4, rgb(50, 92, 158), rgb(188, 44, 36))     # of each wing, one above the other: from, to (up), how far out, colours on the left and on the right
def badge(b, at, r=2.1, lean=0, sooty=0):
    """America's board with the rays and the golden star, as at its command center but small, between golden wings. Made up; it is nobody's sign. By night it does not shine. at: its middle, on a wall that looks along Y; lean: how far it hangs askew, sooty: how black it is"""
    half = [(0, -2.35), (1.5, -1.6), (3.5, -1.4), (3.9, -.5), (4.6, -.4), (5., .5), (5.6, .65), (6.1, 2.1), (2.2, 1.95), (2., 2.1), (0, 2.2)]; o = np.array(half + [(-x, y) for x, y in half[-2:0:-1]], float)
    def paint(c):
        x, y, out = c.a, c.b, np.abs(c.a); metal(BLACK * 1.1)(c)
        for low, high, far, left, right in FEATHERS: d = np.maximum(np.maximum(low + .07 * out - y, y - high - .07 * out), np.maximum(out - far - .5 * (y - low), 1.4 - out)); c.col = mix(c.col, np.where(x[:, None] < 0, left, right), step(.07, -.07, d))
        glow = c.glow.copy(); crest(c, c.all * 1., x, y - .05, r); c.glow = glow; c.lies -= 1; c.col = c.col * 1.75; c.lay(sooty * step(.35, .65, cloud(c.P, .35, 91, 3)), SOOT)     # it hangs in the shade of the eaves
    b.add(solid([np.c_[o, np.full(len(o), z)] for z in (-.3, .3)], .1), paint, put(at, np.stack([V(-1, 0, 0), V(0, 0, 1), V(0, 1, 0)], 1)) @ put((0, 0, 0), turned(('z', lean))), fine=1.9)


# ---------------------------------------------------------------- what is crushed, and one body inside another
def crushed(b, first, mid, r, way, deep, low, high, ridge=.55, drop=.35, fine=2.4):
    """All that has been built since b.pieces had `first` entries belongs to an upright tank, and something has struck its rim: side, rim and lid are folded in there along a crease that runs down to a point. mid, r: its middle, its radius; way: to which side, in degrees; deep: how far in at the height `high` and above, nothing below `low`; ridge: how steeply the two halves of the fold rise to both sides; drop: how much of that way it also comes down. Call it before `broken`, which tears holes"""
    d = V(math.cos(math.radians(way)), math.sin(math.radians(way))); n = V(-d[1], d[0])
    def moved(P):
        q = P[:, :2] - mid; s, t = q @ d, q @ n; round_ = np.sqrt(np.maximum(r * r - t * t, 1e-6)); k = np.maximum(round_ - (r - deep * np.clip((P[:, 2] - low) / (high - low), 0, 1.1) + ridge * np.abs(t + .6 * np.sin(P[:, 2] * .9))), 0) * np.clip(s / round_, 0, 1.1); return np.c_[P[:, :2] - k[:, None] * d, P[:, 2] - drop * k]
    def near(P): return np.where((np.linalg.norm(moved(P) - P, axis=1) > .05) | ((P[:, :2] - mid) @ d > r - deep) & (P[:, 2] > low), fine, 99.)
    for p in b.pieces[first:]:
        M = p.places[0]
        if len(p.places) > 1: continue
        new = []
        for sh in p.sheets: sh = finer(sh, M, near); P = world(M, sh.at); J = np.stack([(moved(P + e) - moved(P - e)) / .2 for e in np.eye(3) * .1], -1); N = np.asarray(sh.normal, float) @ M[:3, :3].T; N = unit(np.einsum('nij,ni->nj', np.linalg.inv(J), N)); q = object.__new__(Sheet); q.__dict__ = dict(at=world(np.linalg.inv(M), moved(P)), normal=N @ M[:3, :3], flat=sh.flat, tri=sh.tri, edge=sh.edge); new.append(q)
        p.sheets = new
def kept_out(b, pieces, mid, r, sides=24):
    """What of these pieces (a slice of b.pieces) stands inside an upright round body (a tank, a chimney) is cut away, so that one does not see it through a hole in that body. mid: (x, y) of its middle; r: between its inner and its outer side"""
    turns = np.arange(sides) * 2 * np.pi / sides; way, r = np.stack([np.cos(turns), np.sin(turns)], 1), r * math.cos(math.pi / sides); mid = V(*mid)
    for p in b.pieces[pieces]:
        M, left = p.places[0], []
        if len(p.places) > 1: p.places = [M for M in p.places if np.linalg.norm(world(M, p.sheets[0].at).mean(0)[:2] - mid) > r]; continue
        for sh in p.sheets:
            P = world(M, sh.at); q = P[sh.tri][..., :2] - mid; near = (q.min(1) < r).all(1) & (q.max(1) > -r).all(1)
            if not near.any(): left.append(sh); continue
            corners, inside, done = (sh.at, np.asarray(sh.normal, float), sh.flat), sh.tri[near], [sh.tri[~near]]
            for w in way:
                if not len(inside): break
                corners, inside = parted(corners, inside, (world(M, corners[0])[:, :2] - mid) @ w - r); out = ((world(M, corners[0][inside].mean(1))[:, :2] - mid) @ w) > r; done.append(inside[out]); inside = inside[~out]
            at, normal, flat = corners; tri = np.concatenate(done); new = object.__new__(Sheet); new.__dict__ = dict(at=at, normal=unit(normal), flat=flat, tri=tri, edge=sh.edge)
            if len(tri): left.append(new)
        p.sheets = left
    b.pieces[pieces] = [p for p in b.pieces[pieces] if p.sheets and p.places]
