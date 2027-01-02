# Two of the great pyramids in the desert: from afar one large calm slope the colour of sand, near by worn flat blocks in courses that one only just tells apart. Their feet are of a deep orange brown. The smaller one is flat above, where its last stones are gone; the larger one still has its coat round the tip, which stands out in steps and is torn off below.
from houses.landmarks_parts import *

SIZE, LIME, FOOT, WORN = 1024, rgb(198, 173, 121), rgb(162, 110, 54), rgb(130, 88, 44)
Form = namedtuple('Form', 'half run top cut course foot tile')           # half its base; how far it comes in for each unit of height; where the slope ends; how much its edges are worn, in parts of the half width; how high a course is; so high the brown foot goes
FORMS = {'cmsmpyra': Form(206.3, (206.3 - 15.6) / 199.6, 199.6, .073, 4.99, 72., None), 'cmgrpyra': Form(321.9, 1.2925, 236., .048, 5.5, 70., None)}
STEPS = [(z0 + k * (z1 - z0) * f, 67.5 - 1.117 * (z0 - 199.6) - q * 1.117 * (z1 - z0) * f) for z0, z1, h, r in ((199.6, 211.5, .74, .52), (211.5, 219.6, .56, .30), (219.6, 230.4, .72, .46), (230.4, 238.2, .54, .26), (238.2, 247.4, .68, .42), (247.4, 256., .56, .30)) for f, k, q in ((0., 1., 1.), (1., h, r))] + [(256.6, .4)]      # of the larger one's coat: how high, half how wide. Each of its steps is a steep course and a flat one, no two alike

def blocks(f, base=LIME, foot=True, seed=3):
    """Flat blocks with closed joints: a thin dark line under each course and a pale one on its edge, both broken off again and again; hardly any difference from stone to stone. Below, the brown that rain and sand have drawn up into the stone."""
    def paint(c):
        y, z = c.b, c.c; v = z / f.course + .11 * (cloud(np.c_[y * .07, z * .3, 0 * y], 1., seed, 2) - .5); k = np.floor(v); w = (v - k) * f.course; u = y / 6.4 + 9.7 * chance(k, seed=seed) + .5 * np.sin(y * .31 + 5 * chance(k, seed=seed + 1)); n = np.floor(u); near = np.minimum(u - n, n + 1 - u) * 6.4
        c.lay(c.all, base, .95); c.col = c.col * ((.94 + .12 * cloud(c.P, .011, seed + 2, 3)) * (.965 + .07 * cloud(c.P, .06, seed + 3, 3)) * (.985 + .03 * chance(k, seed=seed + 4)) * (.985 + .03 * chance(n, k, seed=seed + 5)))[:, None]; c.col = mix(c.col, c.col * V(1.03, .985, .92), step(.45, .7, cloud(c.P, .02, seed + 6, 3)))
        there = step(.30, .55, cloud(np.c_[y * .16, k * 3.1, 0 * y], 1., seed + 7, 2)); c.col = c.col * (1 - .15 * there * step(.5, .1, w))[:, None] * (1 + .09 * there * step(f.course - .9, f.course - .3, w))[:, None]; c.col = c.col * (1 - .06 * (chance(n, k, seed=seed + 8) > .62) * step(.30, .08, near))[:, None]
        c.col = c.col * (.84 + .32 * cloud(c.P, 1.5, seed + 9, 2))[:, None]; c.col = c.col * (1 - .10 * step(.64, .74, cloud(c.P, .8, seed + 10, 3)))[:, None]; run = cloud(np.c_[y * .2, z * .025, 0 * y], 1., seed + 11, 3); c.col = c.col * (1 - .06 * step(.55, .75, run))[:, None]
        if foot: h = z / f.foot + .8 * (cloud(c.P, .013, seed + 12, 2) - .5) + .30 * (cloud(c.P, .05, seed + 13, 3) - .5) + .18 * (run - .5); deep = step(1.35, .22, h); c.col = mix(c.col, c.col / LIME * FOOT, .90 * deep); c.col = mix(c.col, c.col / LIME * WORN, .5 * step(.55, .0, h + .35 * (cloud(c.P, .09, seed + 14, 3) - .5)))
        c.edge = c.edge * 0 + 9; c.bare = c.all * .7
    return paint
def slope(f, rows, half=False):
    """One face from the middle of one worn edge to the middle of the next, lit round these edges; half: from the middle of the face on"""
    N, side = unit(V(1, 0, f.run)), unit(V(.5, .5, f.run * .7071)); g = np.random.default_rng(5); at, no, flat = [], [], []; long = math.hypot(1, f.run)
    for i, z in enumerate(rows):
        r = f.half - f.run * z; cut = max(f.cut * r, .8) * (1 + .10 * g.uniform(-1, 1)); m = r - cut * .5 - (.35 * g.uniform(0, 1) if 0 < i < len(rows) - 1 else 0); a = r - cut; t = np.linspace(0, 1, 6)
        ys = a * t if half else np.r_[-a * t[:0:-1], a * t]; q = [(r, y, z) for y in ys] + [(m, m, z)]; n = [N] * (len(ys) - 1) + [unit(N * 3 + side), unit(side * 2 + N)]; u = [*ys, a + cut * .71]
        if not half: q, n, u = [(m, -m, z)] + q, [n[-1] * (1, -1, 1), n[-2] * (1, -1, 1)] + n[1:], [-a - cut * .71] + u
        at.append(q); no.append(n); flat.append([(x, z * long) for x in u])
    at, no = np.array(at), np.array(no); s = grid(at, no); return Sheet(s.at, s.normal, np.array(flat).reshape(-1, 2), s.tri)

def make(house):
    f = FORMS[house]; great = house == 'cmgrpyra'; b = Landmark(None, 'whole', points=1024); toolbox.tank.PAD = toolbox.PAD = 6; b.quality = 82, 60; b.look |= dict(dusty=.0, deep=.6); g = np.random.default_rng(7); sides = [put(turn=about('z', 90 * k)) for k in range(4)]; rows = np.r_[-5., np.arange(2, 999) * f.course * 2 - f.course * 4]; rows = np.r_[rows[rows < f.top - 4], f.top]
    b.add([slope(f, rows, great)], blocks(f, rgb(194, 161, 108) if great else LIME), sides, both=great); stone = lambda c: (c.lay(c.all, FOOT * 1.12, .95), blotch(c, 1.12, .78, .3, 4))
    if great: coat(b, f)
    else: e = f.half - f.run * f.top; b.add([panel(put((0, 0, f.top)), rect(e, e))], lambda c: (paved(LIME, (6.2, 5.), 3)(c), c.lay(.4 * step(.5, .62, cloud(c.P, .2, 3, 2)), rgb(214, 184, 130)))); b.share(solid([rect_(2.6, 2., z) for z in (0, 1.3)], .25), lambda c: (c.lay(c.all, LIME, .95), blotch(c, 1.08, .84, .3, 4)), [put((x, y, f.top - .2), about('z', t)) for x, y, t in ((-7, 6, 12), (9, -4, -20), (5, 10, 40), (-9, -8, 5))], fine=.8)
    spots = [side @ put((f.half + g.uniform(-2, 5), y, g.uniform(-.7, .4)), turned(('x', g.uniform(-25, 25)), ('y', g.uniform(-25, 25)), ('z', g.uniform(0, 180)))) @ np.diag([*g.uniform(.6, 1.4, 3), 1.]) for side in sides for y in g.uniform(-f.half * .9, f.half * .9, 9)]; b.add(solid([rect_(2.4, 1.9, z) for z in (-1.6, 1.6)], .3), stone, spots, fine=.8)
    b.cast.append(solid([rect_(f.half - 9, f.half - 9, -1), rect_(14. if not great else 24., 14. if not great else 24., f.top - 3.)], 0)); great and b.cast.append(solid([rect_(44, 44, 216), rect_(2, 2, 252)], 0)); return b
def rect_(a, e, z): return [(x, y, z) for x, y in rect(a, e)]

def coat(b, f):
    """What is left of the smooth coat: seven thick steps, steeper than the slope and standing out from it. Their lower edge is torn in waves, deepest in the middle of each side, and goes back to the slope below it, dark"""
    t = np.linspace(-1, 1, 37); paint, N = blocks(f._replace(course=4.1), COAT, False, 21), unit(V(1, 0, 1.117))
    for k in range(4):
        corner = lambda i: 216. + 8. * chance(np.array([i % 4]), seed=3)[0]; wave = cloud(np.c_[t * 2.6 + 7. * k, 0 * t, 0 * t], 1., 12, 2) - .5; low = 197. + (np.where(t < 0, corner(k), corner(k + 1)) - 197.) * np.abs(t) ** 1.4 + (24 * wave + 1.5 * np.random.default_rng(k).uniform(-1, 1, len(t))) * (1 - np.abs(t) ** 6); M = put(turn=about('z', 90 * k)); q, no, tri, flat, way = [], [], [], [], 0.
        for (z0, r0), (z1, r1) in zip(STEPS, STEPS[1:]):
            cols = t if low.max() > z0 else np.array([-1, 0, 1.]); L = np.clip(np.interp(cols, t, low), z0, z1); n = unit(unit(V(z1 - z0, 0, r0 - r1)) * 1.35 + N); long = math.hypot(z1 - z0, r1 - r0)
            for u, w, lu, lw in zip(cols, cols[1:], L, L[1:]):
                if min(lu, lw) > z1 - .2: continue
                i = len(q); tri += [(i, i + 1, i + 2), (i, i + 2, i + 3)]; no += [n] * 4
                for s, z in ((u, lu), (w, lw), (w, z1), (u, z1)): h = (z - z0) / (z1 - z0); r = r0 + (r1 - r0) * h; q.append((r, s * r, z)); flat.append((s * r, way + h * long))
            way += long
        q, tri, own = np.array(q), np.array(tri), blocks(f._replace(course=4.1), COAT, False, 21 + k); b.add([Sheet(q, np.array(no), np.array(flat), tri)], own, M, fine=1.3); key = lambda p: tuple(np.round(p, 1)); count = {}
        for a in tri:
            for i, j in ((0, 1), (1, 2), (2, 0)): e = key(q[a[i]]), key(q[a[j]]); e[0] != e[1] and count.setdefault(tuple(sorted(e)), []).append((q[a[i]], q[a[j]], q[a].mean(0)))
        inner = lambda p: V(f.half - f.run * p[2] - 1.2, p[1], p[2] - 1.5)
        for (p, r, mid), *other in count.values():
            if other or min(p[2], r[2]) > 226 or all(abs(abs(x[1]) - x[0]) < .1 for x in (p, r)): continue
            n = np.cross(r - p, V(1, 0, 0)); n = unit(n * (1 if n @ (p - mid) > 0 else -1)) + V(.35, 0, 0); n = unit(n); b.add([Sheet(np.array([p, r, inner(r), inner(p)]), np.broadcast_to(n, (4, 3)), np.array([(0, 0), (math.dist(p, r), 0), (math.dist(p, r), math.dist(r, inner(r))), (0, math.dist(p, inner(p)))]), np.array([(0, 1, 2), (0, 2, 3)]))], rgb(112, 86, 56), M, fine=.5)
COAT = rgb(214, 176, 116)
def replaces(house, state): return [house]
KINDS = {k: (lambda state, k=k: make(k)) for k in FORMS}
