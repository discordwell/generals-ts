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
    """The shield of the house: steel blue, a white star over a short bar, a pale rim. In every army's colour the same"""
    d = shielded(x, y); c.lay(on * step(.25, .1, d), rgb(206, 204, 190)); c.lay(on * step(-.2, -.35, d), rgb(62, 88, 120)); c.lay(on * step(.06, -.06, np.minimum(star(x, y - .95, 2.15), np.maximum(np.abs(x) - 1.2, np.abs(y + 1.75) - .3))), rgb(238, 236, 224)); c.lies -= on * step(.3, 0, d)
def burnt_half(c, on, x, y):
    """The half of a shield that looks ahead: its paint has burnt off in hard shreds, down to black steel with a brown rim"""
    d = x * .9 + y * .22 - 1.05 + 2.6 * (cloud(c.P, .32, 12, 3) - .5); c.lay(.8 * on * step(-.5, -.3, d), rgb(104, 76, 52)); c.lay(.96 * on * step(-.12, .1, d), SOOT * .6); c.lies -= on * step(-.4, 0, d)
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
def scorched(paint, fires, clouds=.5, struck=.3, seed=3, cell=6.5):
    """The same paint after a fire. fires: (x, y, z, radius, rise): black at its heart, paler and ragged outwards, drawn up `rise` times as high as it is wide. clouds: how dark the thin soot everywhere else is. struck: in so many of its places a shell has hit: a black hole, a pale chipped ring. The army's colour stays full and burns in hard patches, brown and then black, as paint on steel does: thinned by soot it is milky. Where it is black no snow lies and nothing shines"""
    def skin(c):
        paint(c); P = c.P; n = cloud(P * (1, 1, .34), .2, seed, 3) - .5; f = cloud(P * (1, 1, .5), .8, seed + 5, 2) - .5; d = np.full(len(P), 9.); own, his = c.col.copy(), c.team.copy()
        for x, y, z, r, rise in fires: u = P - V(x, y, z); h = u[:, 2]; d = np.minimum(d, np.sqrt(u[:, 0] ** 2 + u[:, 1] ** 2 + np.where(h > 0, h / rise, h * 1.25) ** 2) / r)
        d = d + 1.35 * n + .45 * f; wide = clouds * step(-.02, .24, cloud(P * (1, 1, .55), .1, seed + 9, 3) - .5 + .3 * f); c.lay(wide, SOOT); c.lay(.42 * step(1.45, .8, d), rgb(62, 53, 45)); black = step(1.08, .5, d); c.lay(.95 * black, SOOT * .45)
        if struck: h = hits(P, cell, struck, seed=seed) + .7 * f; c.lay(.6 * band(.8, 1.4, h, .1), WALL * .84); c.lay(.9 * step(.95, .75, h), DARK * .55)
        q = np.minimum(1.35 * d, 1.25 - 3.2 * (cloud(P * (1, 1, .7), .3, seed + 13, 2) - .58)) + .5 * (cloud(P, 1.5, seed + 11, 2) - .5); burnt = mix(own * .86, own * V(.5, .36, .24), .95 * step(1.12, 1.02, q)); burnt = mix(burnt, SOOT * .55, .96 * step(.86, .76, q)) * (1 - .3 * wide)[:, None]; on = step(.3, .6, his); c.col = mix(c.col, burnt, on); c.team = np.maximum(c.team, his * on)
        c.lies -= 1.1 * step(1.1, .75, d) + .6 * wide; c.glow = c.glow * (1 - step(1.15, .9, d))[:, None]
    return skin
def slabs(c, size, seed):
    """Broken plates, no two alike: how far each place is from the next crack, and five numbers from 0 to 1 that belong to its plate"""
    q = np.c_[c.x, c.y] / size; low = np.floor(q); best, other, who = np.full(len(q), 9.), np.full(len(q), 9.), np.zeros((len(q), 2))
    for i in (-1, 0, 1):
        for j in (-1, 0, 1): cell = low + (i, j); u, v, *_ = chance(np.c_[cell, cell[:, 0] * 0], seed); d = np.hypot(*(q - cell - .5 - (np.c_[u, v] - .5) * .9).T); near = d < best; other = np.where(near, best, np.minimum(other, d)); who[near] = cell[near]; best = np.minimum(best, d)
    return (other - best) * size, chance(np.c_[who, who[:, 0] * 0 + 5], seed)
def blasts(c, craters):
    """Where shells have struck the yard, (x, y, radius) of each hole: one burnt field round all that lie near each other, uneven, its plates broken to pieces of which some show clean concrete; a few short rays, each torn off somewhere; earth thrown out"""
    if not craters: return
    heat = sum(np.exp(-(np.hypot(c.x - x, c.y - y) / (2.15 * r)) ** 2) for x, y, r in craters); broad, fine = cloud(c.P, .13, 7, 2) - .5, cloud(c.P, .5, 8, 3) - .5; edge = heat + 1.1 * broad * step(0, .22, heat) + .3 * fine
    ray = np.zeros(len(c.x))
    for i, (x, y, r) in enumerate(craters):
        g = np.random.default_rng(40 + i); u, v = c.x - x, c.y - y; q, a = np.hypot(u, v) / r, np.arctan2(v, u)
        for t, long, wide in zip(g.uniform(0, 2 * np.pi, 7), g.uniform(1.5, 2.7, 7), g.uniform(.1, .26, 7)): off = np.abs((a - t + .5 * fine + np.pi) % (2 * np.pi) - np.pi); ray = np.maximum(ray, step(wide, wide * .4, off) * step(long, long - .5, q) * (q > .8) * step(-.06, .1, fine + .6 * broad))
    crack, (tone, clean, *_) = slabs(c, 2.3, 5); broken = step(.3, .5, edge)
    c.lay(.42 * step(.04, .3, edge), rgb(98, 83, 63)); c.lay(np.maximum(step(.3, .62, edge) * (.62 + .33 * step(-.16, .1, fine)), .75 * ray), SOOT * .6); c.lay(.5 * broken * (clean > .72) * step(.1, .35, crack), rgb(120, 106, 84))
    c.col = c.col * ((1 + .55 * broken * (tone - .5)) * (1 - .72 * broken * np.exp(-(crack / .17) ** 2)))[:, None]; c.lies -= 1.1 * step(.16, .42, edge) + .5 * ray


# ---------------------------------------------------------------- what breaks
def crater(b, x, y, r, top, paint, seed=1, n=None):
    """The broken plates round a hole in a slab whose upper side is `top`: each is thrown up at its inner end; earth and pieces in the hole"""
    g, n = np.random.default_rng(seed), n or 4 + round(r * .7); dark = lambda c: (paint(c), c.lay(1. * (c.LN[:, 2] < .7), rgb(92, 80, 64)), c.lay(.85 * step(r * 1.45, r * .95, np.hypot(c.x - x, c.y - y) + 2 * (cloud(c.P, .5, 4, 2) - .5)), SOOT * .6))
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
    """The same paint, and snow lies on slopes too: on the upper half of round roofs and arches, not only on what is level. But as much as lies there in winter, so much sand lies there in the desert. Concrete takes it, bare steel two thirds of it, and what has to shine says itself how much lies where: c.holds. What its paint keeps bare stays so"""
    def skin(c): paint(c); up = c.N[:, 2]; most = c.holds if hasattr(c, 'holds') else np.where(c.rough > .74, 1., .66); c.lies = c.lies + step(-.3, 0, c.lies) * (.9 * step(.42, .66, up) - .8 * step(.55, .92, up)); c.lies = np.minimum(c.lies, most - (most < 1) * .9 * step(.55, .92, up))
    return skin
def drift(b, path, paint, high=1.4, wide=4., z=1., seed=3, gap=5.):
    """What the wind has laid at the foot of a wall: sand on a dry map, and deep snow in winter, since it lies best on a slope. path: along the wall, the open side to its right; where it ends it runs out"""
    p = flatly(path); long = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; s = np.linspace(0, long[-1], max(3, int(long[-1] / gap) + 1)); g = np.random.default_rng(seed); at = np.stack([np.interp(s, long, p[:, k]) for k in (0, 1)], -1); d = unit(np.gradient(at, axis=0)); out = np.c_[d[:, 1], -d[:, 0]]
    k = g.uniform(.62, 1.15, len(s)) * np.clip(np.minimum(s, long[-1] - s) / gap / 1.3, .05, 1) ** .6; net = np.array([np.c_[at + out * (wide * t * k)[:, None], z - .06 + high * k * h] for t, h in ((-.12, 1.02), (.2, .74), (.5, .36), (.8, .09), (1.1, -.1))]); b.add(sheet_up(net), lambda c: (paint(c), c.lay(.55 * step(.05, .7, (c.z - z) / high), rgb(176, 156, 118)), np.add(c.lies, .5, out=c.lies)), **{'fine': .7, 'at': None, **{}})


# ---------------------------------------------------------------- what hangs, leans and has snapped
def cloth(b, bones, up, high, limp=0., n=13, rows=7):
    """The flag on the game's bones, its edge tied along the pole, which looks along `up`. bones: as with the toolbox's `flag`. limp: how deep its folds hang, in units; a limp one is drawn together towards its end, and its end is torn. Beside it, away from the sun, the body that throws its shadow, for the drawing takes none from what hangs on bones"""
    names, at = [k for k in bones if k], [V(*p) for p in bones.values()]; x = np.r_[0, np.cumsum([np.linalg.norm(q - p) for p, q in zip(at, at[1:])])]; s = np.linspace(0, x[-1], n); t = s / x[-1]; up = unit(V(*up)); out = unit(np.cross(at[-1] - at[0], up)); g = np.random.default_rng(6); lines = []
    for v in np.linspace(-1, 1, rows): end = s * (1 - (.03 + .2 * g.uniform()) * min(limp, 1)); mid = np.stack([np.interp(end, x, [p[k] for p in at]) for k in range(3)], -1); lines.append(mid + np.outer(v * (1 - .3 * min(limp, 1) * t ** .7), up) * high / 2 + np.outer(.5 * np.sin(t * 7) * t + limp * np.cos(v * 7.3 + .9 * t) * np.minimum(.25 + t, 1), out))
    net = np.array(lines); hold = np.stack([np.interp(s, [(x[i] + x[i + 1]) / 2 for i in range(len(names))], np.eye(len(names))[k]) for k in range(len(names))], -1); held = b.part; b.on(names[0]); normal = men.normals(net, False); normal = normal * np.sign((normal @ out).sum())
    both = [Sheet(q.at.copy(), q.normal, q.flat, q.tri, q.edge) for q in (grid(net, normal * m) for m in (1, -1))]; b.add(both, army); b.on(held); b.without += names[1:]; b.cloths.append((names, at[:-1], [(q, np.tile(hold, (rows, 1))) for q in both]))
    P = [net[:, i] for i in (0, n // 2, n - 1)]; b.cast.append(solid([[q[0] + out * (1.1 + w), q[-1] + out * (1.1 + w), q[-1] + out * (1.3 + w), q[0] + out * (1.3 + w)] for q, w in zip(P, (0, limp, limp))], 0))
def snapped(b, a, e, kink=.5, off=(0, 0, 0), r=.42, paint=None):
    """An aerial that a blast has bent over: from its foot `a` to its tip `e`, broken at the share `kink` of its length, which lies so far beside the straight line"""
    a, e = V(*a), V(*e); m = a + (e - a) * kink + V(*off); pale = rgb(150, 150, 144) if paint is None else paint; b.tube([a, a + (m - a) * .9, m], [r, r * .9, r * .7], pale, 5, fine=.4); b.tube([m, m + (e - m) * .1, e], [r * .7, r * .6, r * .4], pale, 4, fine=.4)
