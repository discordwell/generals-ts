# What America's supply center has beside the toolbox, and what others could use: a tank whose white paint is old, worn roof sheet, soot with a ragged edge, snow as a veil, wire that is dark on its shaded side, a badge with wings, a tank that has been struck, one that has burst, a shed with a louvre, what lies under a torn roof, and a cut that keeps one body out of another.
from buildings.airfield_usa_parts import *
from buildings.command_usa_parts import BLACK, CREAM as IVORY, GOLD as GILT, crest

OLDPAINT, LICHEN, MOULD, OCHRE, OLD = rgb(226, 229, 224), rgb(110, 116, 92), rgb(40, 42, 36), rgb(138, 104, 62), rgb(124, 68, 54)
CHAR, TIN, SEAM, LOUVRE = rgb(30, 29, 30), rgb(201, 208, 225), rgb(58, 58, 62), rgb(56, 60, 52)


# ---------------------------------------------------------------- old paint
def flecked(c, q, much, seed=5):
    """What ten years outside do to white paint: dull patches, lichen, and sharp flecks of rust and black mould, which stand close together in some places and hardly at all in others. q: places on the surface, drawn out along the way in which the water runs. much: for each point, how far gone it is, 0 to 1"""
    wide, mid, fine, dots = cloud(q, .13, seed, 2), cloud(q, .42, seed + 3, 3), cloud(q, 1.35, seed + 6, 2), cloud(q, 2.1, seed + 9, 2); near = much + .9 * (wide - .5) + .6 * (mid - .5)
    c.col = c.col * (.9 + .2 * mid)[:, None]; c.lay(.42 * step(.3, .85, near + .5 * (fine - .5)), LICHEN); c.lay(.4 * step(.60, .80, fine + .5 * (near - .5)), OCHRE); c.lay(.55 * step(.68, .84, fine + .55 * (near - .5)), OLD * .75); c.lay(.62 * step(.64, .80, dots + .66 * (near - .5)), MOULD)
def tankskin(mid, top, foot, clean=1.):
    """The side of an upright tank at `mid`, rusty below its rim and mouldy at its foot. clean: below 1 all of it is dull"""
    def skin(c):
        u, z = np.arctan2(c.y - mid[1], c.x - mid[0]) * 8.4, c.z; c.lay(c.all, OLDPAINT, .88); q = np.c_[u, z * .55, u * 0]; flecked(c, q, .38 + .24 * np.exp(-np.maximum(top - z, 0) / 3.) + .5 * np.exp(-np.maximum(z - foot, 0) / 3.2))
        joints(c, (4.55, z - foot, 0), dark=.16, wide=.14); runs_ = step(.56, .68, cloud(np.c_[u, z * .035, u * 0], .75, 21, 2)) * np.exp(-np.maximum(top - z, 0) / 7); c.lay(.3 * runs_, OLD * .9); c.lay(.5 * step(.5, .72, cloud(np.c_[u, z * .06, u * 0], .5, 24, 3)) * (.5 + .9 * cloud(q, .6, 27, 2)), LICHEN * (.86, .92, .96)); c.lay(.45 * step(3.2, .2, z - foot + 2.2 * (cloud(q, .5, 31, 3) - .5)), OCHRE * .7); c.lay(.5 * step(1., 0, z - foot + .8 * (cloud(q, .9, 33, 2) - .5)), MOULD); c.col = c.col * (.74 + .52 * cloud(np.c_[u, z * .07, u * 0], 1.2, 35, 3))[:, None] * (1.25, 1.28, 1.34) * clean
    return skin
def tanklid(mid, r):
    """Its top, where rain stands: thick with lichen round the edge, a paler field where it dries first"""
    def skin(c):
        c.lay(c.all, OLDPAINT * (.75, .82, .92), .9); u, v = c.x - mid[0], c.y - mid[1]; far = np.hypot(u, v) / r; flecked(c, c.P, .56 + .2 * step(.35, 1., far + .5 * (cloud(c.P, .22, 41, 2) - .5)), 45); a = np.arctan2(v, u); d = np.abs((a * 10 / (2 * np.pi) + .5) % 1 - .5) * 2 * np.pi / 10 * far * r; c.col = c.col * (1 - .2 * np.exp(-(d / .13) ** 2))[:, None]; snowed(c, .36, (.25, .25), 46)
    return skin

def worn(c, mid, foot, seams=6.05):
    """Roof sheet that has lain in the rain for years: pale grey metal, no two sheets alike, broad dark seams across the roof, a few faint stains along it, dark along its lower edge. mid: y of the ridge; foot: how far from there its lower edge is"""
    c.lay(c.all, TIN, .62); q = np.abs(c.y - mid); who = np.floor((c.x - 3.1) / seams + .5); stain, fine = cloud(np.c_[c.x * .22, c.y * .8 + c.z * .5, c.x * 0], .34, 71, 3), cloud(c.P, 1.4, 74, 2); k = step(foot - 2.9, foot - .5, q + 1.5 * (stain - .5))
    c.col = c.col * ((.93 + .12 * chance(who, seed=77)) * (1 + .55 * (stain - .5) + .16 * (fine - .5)) * (1 - .42 * k))[:, None]; c.lay(.34 * step(.57, .68, cloud(np.c_[c.x * .5, c.y, c.z], .4, 79, 3)), rgb(116, 112, 108)); d = np.abs(((c.x - 3.1) / seams + .5) % 1 - .5) * seams
    c.lay(.3 * step(1.3, .2, d), SEAM * 1.3); c.lay(.72 * step(.42, .26, d), SEAM); snowed(c, .31, (.55, .12), 48)
def seam(c): c.lay(c.all, SEAM * 1.25, .7); c.bare = c.all * 1.; c.lies -= 1


def tankinside(mid, top):
    """Its other side, which one sees through a hole: brown with rust, lit from above, black where it has burnt below"""
    def skin(c):
        u = np.arctan2(c.y - mid[1], c.x - mid[0]) * 8.4; c.lay(c.all, rgb(112, 84, 64), .95); c.col = c.col * (.7 + .6 * cloud(np.c_[u, c.z * .3, u * 0], .5, 81, 3))[:, None]; joints(c, (4.55, c.z, 0), dark=.3, wide=.25); c.lay(.93 * step(top + 1, top - 9, c.z + 6 * (cloud(c.P, .25, 83, 2) - .5)), SOOT * .5); c.lies -= 1; c.bare = c.all
    return skin


# ---------------------------------------------------------------- soot and snow
def torn_(q): return .62 * cloud(q, .3, 61, 3) + .38 * cloud(q, .09, 64, 2) + .1 * (cloud(q, 1.5, 67, 2) - .5)
@functools.cache
def above(share): return float(np.quantile(torn_(np.random.default_rng(1).uniform(-60, 60, (20000, 3))), 1 - share))
def seared(paint, walls, tops, fires=(), low=.0, pale=.0):
    """The same paint after a fire: black with a sharp, ragged edge, in tongues up the walls and in blots on what lies level, a grey veil beside it, and the paint as it was between them. walls, tops: which share of them is black. fires: (x, y, z, radius), where it is most. low: how much more of it there is on what stands below 5, a foot; pale: how much of its colour the rest has lost, 0 to 1. What lies on the ground stays as it is: it has marks that are to be read."""
    def burnt(c):
        paint(c); level = np.abs(c.N[:, 2]) > .6; n = torn_(c.P * np.where(level[:, None], (1., 1., 1), (1.35, 1.35, .4))); near = np.max([step(1.25, .3, np.linalg.norm(c.P - V(*f[:3]), axis=1) / f[3]) for f in fires] + [c.all * 0], 0); n = n + .05 * near - .2 * (level & (c.z < 1.4)) - .09 * c.team + low * step(5.6, 4.6, c.z) * (c.z < 5.6) - np.where(level, above(tops), above(walls))
        c.col = mix(c.col, c.col.mean(1, keepdims=True) * V(.99, 1, .99), pale * (1 - c.team)); k, veil = step(-.006, .022, n), step(-.10, .01, n + .1 * (cloud(c.P, .9, 69, 2) - .5)); c.col = c.col * (1 - veil[:, None] * V(.53, .53, .52)); c.lay(.96 * k, CHAR * (.2 + .9 * cloud(c.P, 1.1, 68, 2))[:, None]); c.bare = np.maximum(c.bare, veil); c.lies -= .8 * k + .2 * veil; c.team = c.team * (1 - .5 * k); c.glow = c.glow * (1 - .6 * k)[:, None]
    return burnt
def snowed(c, much, way=(.5, .1), seed=3, loose=.8):
    """How much snow lies on what is level, and half as much sand: a soft veil with streaks, for a building that says EVENLY (evenly.py). much: in the open, 0 to 1; more of it lies in corners. way: how quickly it changes along X and along Y"""
    n = cloud(np.c_[c.x * way[0], c.y * way[1], c.x * 0], 1., seed, 3); c.lies = c.lies + much * np.clip(1 + loose * 4 * (n - .5), .1, 1.7) - .75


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
def flatwise(at, flat, tri, out, smooth=None, pairs=False):
    """A piece of surface whose triangles are each flat, with hard bends between them. at, flat: places, and where they lie when it is rolled out; out: to which side it looks at each of them; smooth: for which triangles `out` stays as it is; pairs: the second half of the triangles completes the first to squares, and each square is one flat field"""
    n = np.cross(at[tri[:, 1]] - at[tri[:, 0]], at[tri[:, 2]] - at[tri[:, 0]]); n = unit((n + np.roll(n, len(n) // 2, 0) if pairs else n) + 1e-12); n = n * np.sign((n * out[tri].sum(1)).sum(1))[:, None]; N = np.repeat(n[:, None], 3, 1); N = N if smooth is None else np.where(smooth[:, None, None], out[tri], N); return Sheet(at[tri].reshape(-1, 3), N.reshape(-1, 3), flat[tri].reshape(-1, 2), np.arange(3 * len(tri)).reshape(-1, 3))
def snowy(paint, more): return lambda c: (paint(c), setattr(c, 'lies', c.lies + more))
def burst(b, mid, r, foot, tear, creases, skin, inside, lid, ring):
    """An upright tank that has burst: its wall ends above in a torn line with deep clefts, and one sees into it. Beside each cleft the wall is folded in along a hard crease; what stands between them keeps its rim, and a piece of the lid that hangs down into the dark. mid, r: its middle and radius; tear: (side in degrees, height) all round, against the clock; creases: (side, how deep in, how wide to each side, from which height); skin, inside, lid, ring: paints"""
    tear = np.array(tear, float); a = np.unique(np.concatenate([tear[:, 0], *[np.arange(p, q, 9)[1:] for p, q in zip(tear[:, 0], tear[1:, 0]) if q - p > 12]])); a = np.r_[a, a[0] + 360]; top = np.interp(a, np.r_[tear[:, 0], tear[0, 0] + 360], np.r_[tear[:, 1], tear[0, 1]]); hinge = min(z for *_, z in creases); low = np.stack([top * 0 + foot, top * 0 + hinge] + [hinge + k * (top - hinge) for k in (.35, .68, 1)]); full = top.max(); away = lambda a, q: np.abs((a - q + 180) % 360 - 180); dent = np.max([deep * np.clip(1 - away(a, q) / wide, 0, 1) * np.clip((low - z) / (top[away(a, q).argmin()] - z), 0, 1.1) for q, deep, wide, z in creases], 0)
    ray = np.stack([np.cos(np.radians(a)), np.sin(np.radians(a)), a * 0], -1); wall = lambda thick: np.concatenate([V(*mid)[None, None] + ray[None, :, :2] * (r - thick - dent)[..., None], low[..., None]], -1); R, C = low.shape; n = np.arange(R * C).reshape(R, C); q = np.stack([n[:-1, :-1], n[:-1, 1:], n[1:, 1:], n[1:, :-1]], -1).reshape(-1, 4); tri = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]); flat = np.stack([np.broadcast_to(np.radians(a) * r, low.shape), low], -1).reshape(-1, 2); out = np.broadcast_to(ray, (R, C, 3)).reshape(-1, 3); still = (dent.reshape(-1)[q] < .05).all(1); still = np.r_[still, still]
    b.add([flatwise(wall(0).reshape(-1, 3), flat, tri, out, still, True)], skin); b.add([flatwise(wall(.4).reshape(-1, 3), flat, tri, -out, still, True)], inside, fine=.8)
    o, i = wall(0)[-1], wall(.4)[-1]; b.add([grid(np.stack([o, i]), np.broadcast_to(V(0, 0, 1.), (2, C, 3)))], lambda c: (c.lay(c.all, rgb(150, 142, 128), .6), setattr(c, 'lies', c.lies - .5)), fine=.8)
    for p, q in zip(tear, tear[1:]):                                       # between two clefts
        if min(p[1], q[1]) < full - .01 or q[0] - p[0] < 20: continue
        side = np.r_[p[0] - 6, np.linspace(p[0] + 4, q[0] - 4, 5), q[0] + 6]; give = np.r_[1., .2, 0, 0, 0, .1, .7]; ring_ = []
        for s, g in zip(side, give): u = V(math.cos(math.radians(s)), math.sin(math.radians(s))); ring_.append([(*(V(*mid) + u * (k - 1.1 * g)), full - h - 1.7 * g) for k, h in ((r - .05, 2.8), (r + .45, 2.8), (r + .45, 0), (r - .8, 0), (r - .8, 1.5), (r - .05, 1.5))])
        b.add(solid(ring_, .14), ring)
def hanging(b, mid, r, high, side, half, chord, deep, drop, paint, under, seed=1):
    """A piece of a round lid: its edge still sits below the rim, towards `side` and `half` so many degrees to both sides; along a chord, `chord` from the middle, it is bent and hangs down `drop` degrees, `deep` long, with a torn end"""
    g = np.random.default_rng(seed); M = put((*mid, high), about('z', side)); a = np.radians(np.linspace(-half, half, 8)); edge = np.c_[np.cos(a), np.sin(a)] * r; w = math.sqrt(max(r * r - chord * chord, 0)); edge = edge[edge[:, 0] > chord + .1]; plan = np.r_[[(chord, -w * .96)], edge, [(chord, w * .96)]]; y = np.linspace(-w * .96, w * .96, 9); far = deep * (1 - (y / w) ** 2 * .5) * g.uniform(.62, 1.1, 9); far[1::2] *= .8; torn = np.r_[[(0, y[0])], np.c_[far, y * .93], [(0, y[-1])]]; d = math.radians(drop); D = put((chord, 0, 0), np.stack([V(-math.cos(d), 0, -math.sin(d)), V(0, -1, 0), V(-math.sin(d), 0, math.cos(d))], 1))
    for m, o in ((M, plan), (M @ D, torn * (1, -1))): b.add([panel(m, o)], paint); b.add([panel(m @ put((0, 0, -.25)), o, back=True)], under, fine=.6)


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


# ---------------------------------------------------------------- a shed, and what lies under a torn roof
def louvred(b, x, y, z, foot, wall, mouth, pitch=1.1):
    """A lean-to whose whole steep roof is one dark louvre, its slats running down the slope. x: from, to; y: front, back; z: how high the roof is at each of the two; mouth: (x from, to, z from, to) of the opening in front"""
    outline = [(y[0], foot), (y[1], foot), (y[1], z[1]), (y[0], z[0])]; dim = lambda c: (wall(c), [c.lay((np.abs(c.N[:, 0]) > .7) * step(.95, .75, np.hypot(c.y - u, c.z - v)), DARK) for u, v in ((y[0] + 3.9, z[0] - 2.7), (y[0] + 6.5, z[0] - 1.5))])
    for a, e in ((x[0], mouth[0]), (mouth[1], x[1])): b.bar((a, 0, 0), (e, 0, 0), outline, dim)
    b.bar((mouth[0], 0, 0), (mouth[1], 0, 0), [(y[0] + .1, mouth[3]), (y[0] + 1.3, mouth[3]), (y[0] + 1.3, z[0] + .4), (y[0] + .1, z[0] - .1)], dim); long = math.hypot(y[1] - y[0], z[1] - z[0]); M = put((0, y[0], z[0]), about('x', math.degrees(math.atan2(z[1] - z[0], y[1] - y[0]))))
    def frame(c): c.lay(c.all, LOUVRE * (.95, .86, .74), .8); c.lies -= .75
    def slat(c): c.lay(c.all, LOUVRE, .7); c.col = c.col * (.85 + .5 * cloud(c.P, .5, 31, 2))[:, None]; c.lies -= .85
    def gap(c): c.lay(c.all, DARK * .5, .9); c.lies -= 1; c.bare = c.all
    a, e = x[0] - .25, x[1] + .25; b.box((a, e), (-.35, long), (-.1, .3), gap, at=[M]); [b.box(p, q, (.1, .85), frame, at=[M], w=.15) for p, q in (((a, a + .9), (-.4, long + .1)), ((e - .9, e), (-.4, long + .1)), ((a + .9, e - .9), (-.4, .5)), ((a + .9, e - .9), (long - .8, long + .1)))]
    n = round((e - a - 2.2) / pitch); b.share(solid([[(u, v, w) for u, w in ((-.3, 0), (.3, 0), (.2, .42), (-.2, .42))] for v in (.5, long - .8)], .08), slat, [M @ put((q, 0, .25)) for q in np.linspace(a + 1.6, e - 1.6, n)])
def wreckage(b, at, r, high, sheet, beam, seed, sheets=4, beams=3):
    """What one sees through a hole in a roof: torn sheets, each bent once, and beams that lean on each other, over a floor that is to be dark. No mound: that looks like a sack"""
    g = np.random.default_rng(seed); x, y, z = at; spin = g.uniform(0, 360)
    for i in range(sheets):
        turn = spin + 360 * i / sheets; a = math.radians(turn); l, w = r * g.uniform(.5, .8), r * g.uniform(.32, .5); u = np.array([(-l, -w), (-l, w), (g.uniform(-.3, .3) * l, -w), (0, w), (l, -w), (l, w)]) * g.uniform(.72, 1.1, (6, 2)); up = np.r_[0, 0, [g.uniform(.2, .4) * l * g.choice((-1, 1))] * 2, 0, 0]; M = put((x + .45 * r * math.cos(a), y + .45 * r * math.sin(a), z + high * g.uniform(.35, .7)), turned(('x', g.uniform(-40, 40)), ('y', g.uniform(14, 42)), ('z', turn + 180)))
        P, tri = np.c_[u, up], np.array([(0, 2, 3), (0, 3, 1), (2, 4, 5), (2, 5, 3)]); b.add([flatwise(P + (0, 0, h), u + (0, k), tri, np.broadcast_to(V(0, 0, s), P.shape)) for s, h, k in ((1., .1, 0), (-1., -.1, 2.4 * w))], sheet, M, fine=.6)
    way = np.radians(spin + 60 + 360 * np.arange(beams) / beams + g.uniform(-20, 20, beams)); b.rods([((x - .8 * r * math.cos(a), y - .8 * r * math.sin(a), z), (x + .8 * r * math.cos(a), y + .8 * r * math.sin(a), z + high * g.uniform(1.1, 1.7))) for a in way], .6, beam, 4, fine=.6)
