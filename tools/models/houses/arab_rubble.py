# What is left of a house of the Arab and African towns when it has fallen: no doll's house cut open, but a heap that covers its whole floor, slabs of its roof and long pieces of its edge lying across each other on it, a few posts, and two or three great pieces of its walls that still lean there, each with the one thing by which one knows the house.
#
#   at_wall   the plane of a wall from a to e, leaning and sunk at one end
#   shard     a piece of wall in such a plane, broken in steps along its courses, with gates and windows in their frames
#   mound     the heap; gives back how high it is at each place, for all that lies on it
#   slabs, beams, sticks   what lies on it: pieces of the roof, of the edge, rafters
from houses.arab_parts import *
RING = rgb(52, 76, 84)          # round an arch, on the side from which one looks through it

def at_wall(a, e, lean=0., twist=0., down=0.):
    """Its outer side to the right of whoever walks from a to e. lean: degrees outwards; twist: degrees in its own plane, its far end up; down: so far it has sunk"""
    a, e = flatly([a, e]); d = unit(e - a); M = np.eye(4); M[:3, :3] = np.array([(d[0], 0, d[1]), (d[1], 0, -d[0]), (0, 1, 0)]); M[:3, 3] = (*a, -down); return M @ put((0, 0, 0), turned(('z', twist), ('x', lean)))
def jagged(line, seed=1, rough=1., course=1.9):
    """A broken edge along (x, height) places: in steps of stones, no wave"""
    g = np.random.default_rng(seed); L = np.array(line, float); out = [L[0]]
    for a, e in zip(L, L[1:]):
        n = max(1, int(np.linalg.norm(e - a) / (course * 1.5)))
        for i in range(1, n + 1):
            p = a + (e - a) * i / n; before = out[-1]
            if i < n: p = p + g.uniform(-1, 1, 2) * rough * (.45, 1.)
            p[0] = max(p[0], before[0] + .12); d = p - before
            if rough and min(abs(d)) > .7 and g.uniform() < .8: out.append(np.array([before[0] + .1, p[1]] if (g.uniform() < .5) else [p[0] - .1, before[1] + .15 * np.sign(d[1])]))
            out.append(p)
    return np.array(out)
def pane_of(w, h, fill, low=0., frame=0., deep=.9, x=0.): return dict(holes=[Opening(0, x, w, low, low + h, 0., None, 0., None)], fill=lambda b: fill, size=None, deep=deep, frame=frame)          # a plain opening for `shard`
def hole_of(w, h, x=0., arch=0., frame=0.): return dict(holes=[Opening(0, x, w, .1, h, arch, None, 0., None)], through=True, size=None, deep=1., frame=frame)          # one through which one looks
def shard(b, M, line, parts=(), coat=None, brick=rgb(142, 96, 66), thick=1.4, foot=-2., seed=1, rough=1., inside=None, fine=1., cast=True):
    """line: (along, height) of its upper edge, from left to right as one sees it from outside. parts: (along, height, K): openings as in the lists of the houses (`gate`, `arcade`); K with through=True is an arch through which one looks"""
    up = jagged(line, seed, rough); outline = np.r_[[(up[0, 0], foot), (up[-1, 0], foot)], up[::-1]]; torn_ = toolbox.ways([np.r_[up, [(up[-1, 0], -60), (up[0, 0], -60)]]]); coat = b.painter(coat); I = np.eye(4); loops, through = [], []
    top = lambda x0, x1: np.interp(np.linspace(x0, x1, 9), up[:, 0], up[:, 1], -9, -9).min()
    parts = [(x, low, K) for x, low, K in parts if all(top(x + q.at - q.wide / 2, x + q.at + q.wide / 2) > low + q.high + .4 for q in K['holes'])]
    for x, low, K in parts:
        for q in K['holes']: l = toolbox.o_loop(q, 1) + (x + q.at, low + q.low); loops.append(l); K.get('through') and through.append(l)
    def broken(paint):
        def skin(c):
            paint(c); flat = np.abs(c.LN[:, 2]) > .5; d = torn_(np.c_[c.a, c.b]) + 4.2 * (cloud(c.L, .3, seed + 31, 3) - .5); row = np.floor(c.b / 1.9); stone = mix(brick, V(1, 1, 1) * brick.mean(), .35) * .74
            m = flat * step(1.9, 1.5, d); c.lay(.85 * m, stone); c.col = c.col * (1 - m + m * (.84 + .32 * men.noise(np.c_[np.floor(c.a / 3.4 + .5 * (row % 2)), row, row * 0] * 1., 1.37, seed)))[:, None]; c.col = c.col * (1 - .3 * m * step(.3, .1, np.abs(c.b / 1.9 - np.round(c.b / 1.9)) * 1.9))[:, None]; c.lay(.8 * (1 - flat), stone * (.66 + .5 * cloud(c.P, .5, seed + 33, 2))[:, None])
        return skin
    ringed_ = [l for l in through if len(l) > 6]; rings = toolbox.ways(ringed_) if ringed_ else None; inner = b.painter(inside) if inside is not None else coat
    def ringed(c):
        inner(c)
        if rings is not None: d = rings(np.c_[c.a, c.b]); c.lay(.85 * step(2.2, 2., d), RING); c.lay(step(.9, .75, d), rgb(26, 30, 32))
    b.add([panel(I, outline, loops), rim(I, outline, thick)], broken(coat), M, fine=fine); b.add([panel(put((0, 0, -thick)), outline, through, True)], broken(ringed), M, fine=fine * .7)
    for x, low, K in parts:
        for q in K['holes']:
            at, l = M @ put((x + q.at, low + q.low, 0)), toolbox.o_loop(q, 1); b.share([rim(I, l, thick if K.get('through') else K['deep'], False)], coat, [at]); wide = q.wide
            if not K.get('through'): fill = K['fill'](b); b.share([panel(put((0, 0, -K['deep'])), l)], lambda c, fill=fill, wide=wide: fill(c, c.a + wide / 2, c.b), [at], fine=1.25)
            if K.get('frame'): big = l + np.sign(l - l.mean(0)) * K['frame']; F = put((0, 0, .25)); b.share([panel(F, big, [l]), rim(F, big, .3)], lambda c: (coat(c), np.multiply(c.col, 1.15, out=c.col)), [at], fine=1.25)
        if K.get('size'): surround(b, [M @ put((x, low, 0))], *K['size'], K['holes'], K.get('one', INDIGO), K.get('two', MILK), edge=K.get('edge', 1.7), skin=K.get('skin'))
    if cast:
        L = np.array(line, float); L = L[np.r_[True, np.diff(L[:, 0]) > .3]]; poly = np.r_[[(L[0, 0], -1.), (L[-1, 0], -1.)], L[::-1] - (0, .6)]; b.cast.append([Sheet(toolbox.v_lean(M, s.at), s.normal @ M[:3, :3].T, s.flat, s.tri, s.edge) for s in solid([np.c_[poly, np.full(len(poly), z)] for z in (-thick + .15, -.15)], 0)])
def spoil(wall, brick, seed=1, dark=.5, size=1.):
    """What a heap is made of: dust of its plaster, and in it long pieces of wall and board that lie every way, with pale and dark sides, black between them"""
    def paint(c):
        dust = mix(wall, brick, .45) * .50; c.lay(c.all, dust, .95); blotch(c, 1.25, .62, .07, seed, .9); tones = np.array([wall * 1.04, mix(wall, brick, .6) * .74, wall * .70, brick * .66, mix(wall, V(.9, .88, .82), .4), wall * .52])
        for i, (big, long, way, part, hide) in enumerate(((5.2, 2.5, 24, .46, .8), (3.6, 2.9, -52, .44, .85), (2.3, 2.6, 81, .40, .8))):
            a = np.radians(way + 50 * (cloud(c.P, .045, seed + 40 + i, 2) - .5)); q = c.__class__.__new__(c.__class__); q.x, q.y = (c.x * np.cos(a) + c.y * np.sin(a)) / long, -c.x * np.sin(a) + c.y * np.cos(a); q.P = np.c_[q.x, q.y, c.z]
            joint, who = toolbox.splinters(q, big * size, seed + i * 7, .55); k = np.clip((who - 1 + part) / part, 0, .999); there = (who > 1 - part) * 1.; side = .5 + .5 * np.sin(q.y * 3.4 / big / size + k * 40)
            c.col = c.col * (1 - .62 * dark * there * step(.0, .9, joint))[:, None]; c.lay(hide * there * step(.75, .25, joint), tones[(k * 7.3 % 1 * len(tones)).astype(int)] * (.66 + .44 * side)[:, None])
        c.lay(.9 * dark * step(.58, .74, cloud(c.P, .15, seed + 9, 3)), dust * .28); c.lies -= .25
    return paint
def mound(b, fields, bumps, paint, level=1.2, over=4., gap=3.6, rough=1.3, seed=1, fine=1.15, fires=()):
    """One closed heap over all that the house stood on, and for it a larger picture, since here nothing is on that of the town. fields: rectangles ((x0, x1), (y0, y1)); bumps: (x, y, radius along x, along y, height); fires: (x, y, height, radius), where a fire of the game's burns: there the heap is a black hollow, or it covers the flames"""
    b.points = {512: 704, 768: 1024}.get(b.points, b.points); F = np.array(fields, float); lo, hi = F[:, :, 0].min(0) - over, F[:, :, 1].max(0) + over; n = np.ceil((hi - lo) / gap).astype(int) + 1; X, Y = np.meshgrid(*(np.linspace(lo[i], hi[i], n[i]) for i in (0, 1))); g = np.random.default_rng(seed); px, py = X.copy(), Y.copy(); px[:, 1:-1] += g.uniform(-.36, .36, px[:, 1:-1].shape) * gap; py[1:-1] += g.uniform(-.36, .36, py[1:-1].shape) * gap
    high = np.full(X.shape, float(level))
    for x, y, rx, ry, h in bumps: high = np.maximum(high, level + (h - level) * np.clip(1 - ((px - x) / rx) ** 2 - ((py - y) / ry) ** 2, 0, 1) ** .75)
    for x, y, z, r in fires: high = np.minimum(high, z + 7 * (np.hypot(px - x, py - y) / r) ** 2)
    e = np.max([np.minimum(np.minimum(px - q[0, 0], q[0, 1] - px), np.minimum(py - q[1, 0], q[1, 1] - py)) for q in F], 0) + over + g.uniform(-1.6, 1., X.shape); k = step(0, over * 1.5, e); Z = high * k + rough * g.uniform(-1, 1, X.shape) * k * (.5 + .5 * high / max(high.max(), 1)) - 1.1 * step(1.2, 0, e); Z[[0, -1]] = -1.2; Z[:, [0, -1]] = -1.2
    P = np.stack([px, py, Z], -1); sh = toolbox.sheet_up(P)[0]; stay = (sh.at[sh.tri][:, :, 2] > -.9).any(1); sh.tri = sh.tri[stay]; b.add([sh], lambda c: (paint(c), [c.lay(.9 * step(1.25, .7, np.hypot(c.x - x, c.y - y) / r + .7 * (cloud(c.P, .3, 12, 3) - .5)), SOOT * .7) for x, y, z, r in fires]), fine=fine)
    def at(x, y): u, v = ((q - lo[i]) / (hi[i] - lo[i]) * (n[i] - 1) for i, q in enumerate((x, y))); i, j = int(np.clip(u, 0, n[0] - 2)), int(np.clip(v, 0, n[1] - 2)); s, t = np.clip(u - i, 0, 1), np.clip(v - j, 0, 1); q = np.maximum(Z, 0); return float((q[j, i] * (1 - s) + q[j, i + 1] * s) * (1 - t) + (q[j + 1, i] * (1 - s) + q[j + 1, i + 1] * s) * t)
    return at
def slabs(b, on, places, paint, below, thick=1.1):
    """Pieces of a roof on the heap. places: (x, y, long, wide, turned, leans along its length, across it, lifted, seed): two sides of each are as they were, two are broken"""
    for x, y, l, w, t, tx, ty, up, seed in places:
        g = np.random.default_rng(seed); q = jagged([(0, w), (l * g.uniform(.25, .45), w * g.uniform(.78, .98)), (l * g.uniform(.55, .75), w * g.uniform(.66, .9)), (l * g.uniform(.86, .96), w * g.uniform(.4, .62)), (l, w * .12)], seed, .9); o = np.r_[[(0, 0), (l * .985, 0)], q[::-1]] - (l / 2, w / 2); I = np.eye(4); M = put((x, y, on(x, y) + up), turned(('x', tx), ('y', ty), ('z', t)))
        b.add([panel(I, o), rim(I, o, thick)], lambda c: (paint(c), c.lay(np.abs(c.LN[:, 2]) < .5, below * .9), c.lay(.7 * step(1.5, .9, c.edge + 2.5 * (cloud(c.L, .4, seed, 2) - .5)) * (c.LN[:, 2] > .5), below)), M); b.add([panel(put((0, 0, -thick)), o, (), True)], below * .6, M, fine=.3)
def beams(b, on, places, paint, size=(3.4, 3.8), seed=3):
    """Long pieces of the stone edge of a roof, broken at both ends: (x, y, over the heap, x, y, over the heap[, wide, high])"""
    g = np.random.default_rng(seed)
    for x0, y0, h0, x1, y1, h1, *s in places:
        w, h = s or size; a, e = V(x0, y0, on(x0, y0) + h0), V(x1, y1, on(x1, y1) + h1); l = np.linalg.norm(e - a); o = np.array([(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]); M = along(a, e); M[:3, :3] = M[:3, :3] @ about('x', g.uniform(-25, 25)); b.add(solid([np.c_[q + g.uniform(0, 1.5, 4) * s_, o * k] for q, s_, k in ((0, 1, 1), (l, -1, 1))], .25), paint, M, fine=.95)
def sticks(b, on, places, r=.5, paint=TIMBER * .6):
    """Rafters and posts of wood: (x, y, over the heap, x, y, over the heap)"""
    b.rods([((x0, y0, on(x0, y0) + h0), (x1, y1, on(x1, y1) + h1)) for x0, y0, h0, x1, y1, h1 in places], r, paint, 5)
def stones(b, on, fields, colours, n=30, size=(1.8, 4.2), seed=5, small=20, spread=5., scrap=15.):
    """Broken stones all over the heap, large ones in full and small ones at its edge, and flat scraps on the ground round it, `scrap` far"""
    g = np.random.default_rng(seed); F = np.array(fields, float); area_ = np.prod(F[:, :, 1] - F[:, :, 0], axis=1); places = [[] for _ in colours]
    for i in range(n + small):
        q = F[g.choice(len(F), p=area_ / area_.sum())]; out = spread if i >= n else 0; x, y = (g.uniform(q[k, 0] - out, q[k, 1] + out) for k in (0, 1)); s = g.uniform(*size) * (1 if i < n else .42); M = put((x, y, on(x, y) + .12 * s), turned(('x', g.uniform(-38, 38)), ('y', g.uniform(-38, 38)), ('z', g.uniform(0, 360)))); M[:3, :3] *= s * V(1, g.uniform(.5, .95), g.uniform(.5, 1)); places[i % len(colours)].append(M)
    for i, (at, colour) in enumerate(zip(places, colours)):
        o = ragged(0, 0, (.62, .5), seed + i, 5, .3); b.add(solid([np.c_[o * k, np.full(len(o), z)] for z, k in ((-.3, 1.05), (.3, .85))], 0), lambda c, colour=colour, i=i: (c.lay(c.all, colour, .9), blotch(c, 1.12, .8, .5, seed + i), c.lay(.5 * (c.LN[:, 2] < .5), colour * .7)), at, fine=1.8)
    lo, hi = F[:, :, 0].min(0), F[:, :, 1].max(0); inside = lambda x, y: any(q[0, 0] - 3 < x < q[0, 1] + 3 and q[1, 0] - 3 < y < q[1, 1] + 3 for q in F); b.litter((*(lo + hi) / 2, .1), (hi - lo) / 2 + scrap, int(1.6 * len(F) * small + 50), (1.4, 3.6), (colours[0], colours[1] * .8, rgb(60, 54, 46)), seed + 1, 22, .35, inside)
