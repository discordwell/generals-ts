# What America's command center, its door and its radar have beside the toolbox, and what others could use: soot that is drawn up a wall, hits, craters in a slab, a roof that is bent over one line, steel that keeps its paint when it is dented, the shield with the star, the painted board, drifts at the foot of walls.
from buildings.barracks_usa import SAND, WALL, FOOT, STONE, SILVER, WELL, box
from buildings.kit import *

GOLD, RED_, BLUE, CREAM, BLACK, OCHRE = rgb(232, 178, 62), rgb(188, 44, 36), rgb(50, 92, 158), rgb(232, 226, 206), rgb(34, 38, 42), rgb(226, 176, 62)


# ---------------------------------------------------------------- signs
def star(x, y, r):
    """How far a place lies outside a star with five points, its tip towards y"""
    a = np.abs((np.arctan2(x, y) + np.pi / 5) % (2 * np.pi / 5) - np.pi / 5); q = np.hypot(x, y); u, v = q * np.cos(a), q * np.sin(a); e = r * .41 * V(math.cos(np.pi / 5), math.sin(np.pi / 5)) - V(r, 0); n = V(e[1], -e[0]) / np.hypot(*e); return (u - r) * n[0] + v * n[1]
def shielded(x, y): return np.maximum(np.maximum(np.abs(x) - 3.6, y - 3.9 + .35 * np.abs(x) ** .5), np.abs(x) * .8 - y * .6 - 3.1)      # outside above 0
def badge(c, on, x, y):
    """The shield of the house: black, a white star, a pale rim. In every army's colour the same"""
    d = shielded(x, y); c.lay(on * step(.25, .1, d), rgb(206, 204, 190)); c.lay(on * step(-.2, -.35, d), BLACK); c.lay(on * step(.06, -.06, star(x, y - .45, 2.65)), rgb(238, 236, 224)); c.lies -= on * step(.3, 0, d)
def crest(c, on, x, y, r=4.6):
    """The painted board: a shield full of coloured rays, blue to the left and red to the right, and a golden star in relief before them. Made up; it is nobody's sign"""
    x, y = x / r * 4.6, y / r * 4.6; d = np.maximum(np.maximum(np.abs(x) - 4.5, y - 4.1 - .1 * np.abs(x)), np.abs(x) * .76 - (y + 5.3) * .65); v = y - .25; a = np.arctan2(x, v) / (np.pi / 5); k = np.floor(a + .5).astype(int) % 10; off = np.abs((a + .5) % 1 - .5); gap = (.5 - off) * np.pi / 5 * np.hypot(x, v)
    rays = np.array([CREAM, RED_, CREAM, RED_, CREAM, OCHRE, CREAM, BLUE, CREAM, BLUE])[k]; old = .9 + .1 * step(.3, .6, cloud(c.P, .6, 8, 2))
    c.lay(on * step(.34, .2, d), BLACK); m = on * step(-.1, -.24, d) * old; c.col = mix(c.col, rays, m * step(.07, .17, gap)); s = star(x, v, 3.35); c.lay(on * step(.3, .16, s), BLACK)
    arm = (np.arctan2(x, v) / (2 * np.pi / 5) + .5) % 1 - .5; c.lay(on * step(.06, -.06, s), GOLD); c.col = c.col * (1 + on * step(.06, -.06, s) * np.where(arm > 0, -.3, .12))[:, None]; c.lies -= on * step(.9, .2, d); c.glow = c.glow + c.col * (.34 * on * step(.3, .1, d))[:, None]


# ---------------------------------------------------------------- fire
def chance(q, seed=0):
    """Five even numbers from 0 to 1 for each row of whole numbers"""
    n, out = (q.astype(np.int64) * np.array([374761393, 668265263, 1440662683])).sum(-1) + seed * 1274126177, []
    for _ in range(5): n = (n ^ (n >> 13)) * 1274126177 & 0x7fffffff; n = n ^ (n >> 16); out.append((n & 0xffff) / 65535.)
    return out
def hits(P, cell, share, size=(.45, 1.1), seed=1):
    """How far each place is from the nearest mark of a shell, in radii of that mark; 9: there is none. One in each cube of `cell` units, in `share` of them"""
    q = P / cell; low = np.floor(q - .5); best = np.full(len(P), 9.)
    for k in range(8): i = low + (k & 1, k >> 1 & 1, k >> 2); *at, there, s = chance(i, seed); d = np.linalg.norm(q - i - .5 - (np.stack(at, -1) - .5) * .5, axis=1) * cell / (size[0] + (size[1] - size[0]) * s); best = np.where(there < share, np.minimum(best, d), best)
    return best
def scorched(paint, fires, clouds=.5, struck=.3, seed=3, cell=6.5, colour=.4):
    """The same paint after a fire. fires: (x, y, z, radius, rise): black at its heart, paler and ragged outwards, drawn up `rise` times as high as it is wide. clouds: how dark the thin soot everywhere else is. struck: in so many of its places a shell has hit: a black hole, a pale chipped ring. colour: how much of the soot the army's colour takes. Where it is black no snow lies and nothing shines"""
    def skin(c):
        paint(c); P = c.P; n = cloud(P * (1, 1, .34), .2, seed, 3) - .5; f = cloud(P * (1, 1, .5), .8, seed + 5, 2) - .5; d = np.full(len(P), 9.); keep = 1 - (1 - colour) * c.team
        for x, y, z, r, rise in fires: u = P - V(x, y, z); h = u[:, 2]; d = np.minimum(d, np.sqrt(u[:, 0] ** 2 + u[:, 1] ** 2 + np.where(h > 0, h / rise, h * 1.25) ** 2) / r)
        d = d + 1.35 * n + .45 * f; wide = clouds * step(-.02, .24, cloud(P * (1, 1, .55), .1, seed + 9, 3) - .5 + .3 * f); c.lay(wide * keep, SOOT); c.lay(.42 * step(1.45, .8, d) * keep, rgb(62, 53, 45)); black = step(1.08, .5, d); c.lay(.95 * black * keep, SOOT * .45)
        if struck: h = hits(P, cell, struck, seed=seed) + .7 * f; c.lay(.6 * band(.8, 1.4, h, .1), WALL * .84); c.lay(.9 * step(.95, .75, h), DARK * .55)
        c.lies -= 1.1 * step(1.1, .75, d) + .6 * wide; c.glow = c.glow * (1 - step(1.15, .9, d))[:, None]
    return skin
def blasts(c, craters):
    """On the ground round each crater (x, y, radius): a black ring, its rays ragged, earth and dust thrown out, cracks that run away from it through the plates"""
    for i, (x, y, r) in enumerate(craters):
        u, v = c.x - x, c.y - y; q, a = np.hypot(u, v) / r, np.arctan2(v, u); ray = men.noise(np.c_[np.cos(a) * 2.2, np.sin(a) * 2.2, a * 0 + i * 3.7], 1., i) + .6 * men.noise(np.c_[np.cos(a) * 6.5, np.sin(a) * 6.5, a * 0 + i * 1.3], 1., i + 4) - .8; d = q - 1.5 * ray - .9 * (cloud(c.P, .5, 7 + i, 3) - .5)
        c.lay(.5 * step(3.6, 2.2, d), rgb(98, 83, 63)); c.lay(.95 * step(2.5, 1.35, d), SOOT * .45); g = np.random.default_rng(40 + i)
        for t, long in zip(np.arange(5) * 2 * np.pi / 5 + g.uniform(-.4, .4, 5), g.uniform(2.4, 4.2, 5)): w = (a - t - .34 * (cloud(c.P, .28, 20 + i, 2) - .5) + np.pi) % (2 * np.pi) - np.pi; c.col = c.col * (1 - .55 * np.exp(-(w * q * r / .15) ** 2) * (q > .9) * step(long, long - .6, q))[:, None]
        c.lies -= step(2.7, 1.9, d)


# ---------------------------------------------------------------- what breaks
def crater(b, x, y, r, top, paint, seed=1, n=7):
    """The broken plates round a hole in a slab whose upper side is `top`: each is thrown up at its inner end; earth and pieces in the hole"""
    g = np.random.default_rng(seed); dark = lambda c: (paint(c), c.lay(1. * (c.LN[:, 2] < .7), rgb(92, 80, 64)), c.lay(.85 * step(r * 1.45, r * .95, np.hypot(c.x - x, c.y - y) + 2 * (cloud(c.P, .5, 4, 2) - .5)), SOOT * .6))
    for i in range(n):
        if g.uniform() < .2: continue
        t = (i + g.uniform(-.2, .2)) * 2 * np.pi / n; long, wide = r * g.uniform(.5, .85), r * g.uniform(.34, .46); b.add(solid([np.c_[np.array([(0, -.8 * wide), (long, -wide * g.uniform(.9, 1.25)), (long * g.uniform(.8, 1.1), wide), (0, .7 * wide)]), np.full(4, z)] for z in (-.8, 0)], 0), dark, put((x + math.cos(t) * r * .98, y + math.sin(t) * r * .98, top), None) @ put((0, 0, 0), turned(('z', math.degrees(t)))) @ put((long, 0, .12), turned(('y', g.uniform(12, 27)))) @ put((-long, 0, 0)))
    b.heap((x, y, top - .8), r * .9, .9, lambda c: (c.lay(c.all, rgb(58, 47, 37)), np.subtract(c.lies, 1, out=c.lies)), seed=seed, n=7, fine=.7); b.chunks((x, y, top - .3), r * .8, 3, (.8, 1.8), plaster(WALL * .6), seed=seed + 3)
def plate(b, plan, top, craters, paint, edge=(), low=-3., bed=.25, **k):
    """A slab with craters (x, y, radius) in it, its edge broken off at `edge` (x, y, radius): they go down to the burnt earth below it"""
    b.stack(plan, [(low, 0), (bed, 0)], lambda c: (paint(c), c.lay(1. * (c.N[:, 2] > .7), rgb(56, 46, 37)), np.subtract(c.lies, .8 * (c.N[:, 2] > .7), out=c.lies)), fine=.5); M = put((0, 0, top)); o = bitten(plan, edge, 5); holes = [ragged(x, y, r, 30 + i, 13, .28) for i, (x, y, r) in enumerate(craters)]
    b.add([panel(M, o, holes), rim(M, o, top - bed + .2)] + [rim(M, h, top - bed, False) for h in holes], paint, **k); [crater(b, x, y, r, top, paint, 11 + i) for i, (x, y, r) in enumerate(craters)]

class Sunk:
    """What has come down, and what stood on it: build it straight, then `take` it. down(x, y): how far what lay up there is sunk; high: below this height walls are pressed together, above it all goes down as it is. Paint sees each place as it was before, so seams and girders go with the steel."""
    def __init__(s, down, high, line=None): s.down, s.high, s.line = down, high, line
    def go(s, P): P = np.asarray(P, float); q = P.copy(); q[..., 2] = P[..., 2] - s.down(P[..., 0], P[..., 1]) * np.clip(P[..., 2] / s.high, 0, 1); return q
    def back(s, P): q, S = P.copy(), s.down(P[:, 0], P[:, 1]); q[:, 2] = np.where(P[:, 2] < s.high - S, P[:, 2] / np.maximum(1 - S / s.high, .05), P[:, 2] + S); return q
    def slope(s, P):
        """At each place the matrix by which a small thing there is pulled along"""
        x, y, z, e = P[:, 0], P[:, 1], P[:, 2], .05; J = np.tile(np.eye(3), (len(P), 1, 1)); g = np.clip(z / s.high, 0, 1); J[:, 2, 0] = -(s.down(x + e, y) - s.down(x - e, y)) / 2 / e * g; J[:, 2, 1] = -(s.down(x, y + e) - s.down(x, y - e)) / 2 / e * g; J[:, 2, 2] = 1 - s.down(x, y) / s.high * (z < s.high); return J
    def frame(s, x, y, z=None):
        """Where a stiff thing that stood at (x, y) stands now, upright on the plate there"""
        J = s.slope(np.array([[x, y, 99.]]))[0]; a = unit(J[:, 0]); n = unit(np.cross(a, J[:, 1])); h = s.high if z is None else z; return put((x, y, h - float(s.down(x, y))), np.stack([a, np.cross(n, a), n], 1)) @ put((-x, -y, -h))
    def take(s, b, since):
        """All pieces from the number `since` on"""
        for p in b.pieces[since:]:
            if len(p.places) == 1 and np.allclose(p.places[0], np.eye(4)):
                for sh in p.sheets: N = np.einsum('nij,ni->nj', np.linalg.inv(s.slope(sh.at)), sh.normal); sh.at, sh.normal = s.go(sh.at), unit(N)
                p.paint = s.before(p.paint)
            else:
                mid = np.concatenate([sh.at for sh in p.sheets]).mean(0)
                for i, M in enumerate(p.places): at = (M @ (*mid, 1))[:3]; A = np.eye(4); A[:3, :3] = s.slope(at[None])[0]; A[:3, 3] = s.go(at) - A[:3, :3] @ at; p.places[i] = A @ M
    def before(s, paint):
        def skin(c): P, t = c.P, c.s; c.P = s.back(P); c.s = t + (np.abs(c.N[:, 2]) < .9) * (c.P[:, 2] - P[:, 2]); c.x, c.y, c.z = c.P.T; paint(c); c.P, c.s = P, t; c.x, c.y, c.z = P.T
        return skin
def bent_over(x, y, line, deep, rear=(0, 0), more=0., flat=10.5, wide=7.5, high=17.6):
    """A long roof that is broken over one line, as sheet and girders break: straight down to it, and straight up again. x, y: where the roof begins and ends; line: its places along X at both ends of y; deep: how far it is down there; rear: how far its beginning is down; more: so much deeper, in parts, is the flat field in the middle."""
    def part(v): return np.clip((v - y[0]) / (y[1] - y[0]), 0, 1)
    def at(v): return line[0] + (line[1] - line[0]) * part(v)
    def down(u, v):
        t, k = part(v), at(v); D, R = deep[0] + (deep[1] - deep[0]) * t, rear[0] + (rear[1] - rear[0]) * t; u = np.clip(u, *x); s = np.where(u < k, R + (D - R) * (u - x[0]) / (k - x[0]), D * (x[1] - u) / (x[1] - k)); return s * (1 + more * (1 - np.clip((np.abs(v - sum(y) / 2) - flat) / wide, 0, 1)))
    return Sunk(down, high, at)

def torn(b, rows, cols, at, holes, paint, inner, mid, seed=5, **k):
    """A skin of steel, at(u, v) for each of these rows and columns -> place, with holes (x, y, z, radius) whose edges are bent in towards `mid` (y, z). inner: paint of its other side. Its paint finds in c.u and c.v the row and the column, so that what is painted on it is dented with it."""
    P = np.array([[at(u, v) for v in cols] for u in rows]); g = np.random.default_rng(seed); gone = np.zeros(P.shape[:2], bool); axis = V(0, mid[0], mid[1])
    for x, y, z, r in holes:
        q = np.linalg.norm(P - (x, y, z), axis=-1) / r + g.uniform(-.16, .16, P.shape[:2]); gone |= q < 1; to = 1 - g.uniform(.9, 1.1, q.shape) / np.maximum(q, 1); P = P + (V(x, y, z) - P) * (to * (q >= 1) * (q < 1.45))[..., None]; near = np.exp(-(np.maximum(q - 1, 0) / .22) ** 2)[..., None] * (q >= 1)[..., None]; P = P + near * (axis * (0, 1, 1) + P * (1, 0, 0) - P) * .1 + near * g.uniform(-.35, .35, P.shape) * (.9, .6, .6)
    N = men.normals(P, False); N = N * np.where(((P - axis) * N * (0, 1, 1)).sum(-1, keepdims=True) < 0, -1, 1); whole = (gone[:-1, :-1].astype(int) + gone[1:, :-1] + gone[:-1, 1:] + gone[1:, 1:] < 2).ravel()
    for s, coat, deep in ((1, paint, 0), (-1, inner, .5)):
        sh = grid(P - N * deep, N * s); way = sh.flat.reshape(*P.shape[:2], 2); sh.tri = sh.tri[np.r_[whole, whole]] if len(sh.tri) == 2 * len(whole) else sh.tri; seen, edge = [], sh.edge
        def noted(q, seen=seen, edge=edge, way=way): seen.append((np.interp(q[:, 0], way[:, 0, 0], rows), np.interp(q[:, 1], way[0, :, 1], cols))); return edge(q)
        def skin(c, seen=seen, coat=coat): c.u, c.v = (np.concatenate(q) for q in zip(*seen)); seen.clear(); coat(c)
        sh.edge = noted; b.add([sh], skin, **({'fine': .5, **k} if s < 0 else k))


# ---------------------------------------------------------------- snow and sand
def frosted(paint):
    """The same paint, and snow lies on slopes too: on the upper half of round roofs and arches, not only on what is level. But as much as lies there in winter, so much sand lies there in the desert: on steel, which has to shine, a little less. What its paint keeps bare stays so"""
    def skin(c): paint(c); most = np.where(c.rough < .7, .64 + .2 * step(.72, .92, c.N[:, 2]), .9); c.lies = c.lies + (c.lies > -.05) * (most * step(.42, .66, c.N[:, 2]) - .8 * step(.55, .92, c.N[:, 2]))
    return skin
def drift(b, path, paint, high=1.4, wide=4., z=1., seed=3, gap=5.):
    """What the wind has laid at the foot of a wall: sand on a dry map, and deep snow in winter, since it lies best on a slope. path: along the wall, the open side to its right; where it ends it runs out"""
    p = flatly(path); long = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; s = np.linspace(0, long[-1], max(3, int(long[-1] / gap) + 1)); g = np.random.default_rng(seed); at = np.stack([np.interp(s, long, p[:, k]) for k in (0, 1)], -1); d = unit(np.gradient(at, axis=0)); out = np.c_[d[:, 1], -d[:, 0]]
    k = g.uniform(.62, 1.15, len(s)) * np.clip(np.minimum(s, long[-1] - s) / gap / 1.3, .05, 1) ** .6; net = np.array([np.c_[at + out * (wide * t * k)[:, None], z - .06 + high * k * h] for t, h in ((-.12, 1.02), (.2, .74), (.5, .36), (.8, .09), (1.1, -.1))]); b.add(sheet_up(net), lambda c: (paint(c), c.lay(.55 * step(.05, .7, (c.z - z) / high), rgb(176, 156, 118)), np.add(c.lies, .5, out=c.lies)), **{'fine': .7, 'at': None, **{}})
