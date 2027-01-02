# The dam: a wall of concrete in a bow across the whole valley, a road with red kerbs and nine lamps on its crest, below it the power house with six buttresses and three pipes as thick as a tank. When it breaks its pieces fly out of it, and then the whole middle comes down: each piece is a part of its own on the bone of the game's.
from houses.works_parts import *

TANC, KERB, RUSTC = rgb(142, 116, 86), rgb(104, 64, 50), rgb(150, 112, 78)
LEFT_, RIGHT_, MID, HALF, CREST = -159., 149., -5., 154., 145.8
LAMPS = (-130, -97, -65, -36, -4, 26, 58, 87, 121); LEGS = (-66, -43, -19, 6, 31, 56.5); PIPES_ = (-52.5, -3.5, 45)
BURNS = {'whole': [], 'damaged': [], 'ruin': [(24, -64, 33, 9)], 'rubble': [(-20, -66, 20, 12), (40, -66, 20, 10)]}          # water breaks it, not fire: no soot on the wall
bow = lambda x: 28 * (1 - ((np.asarray(x, float) - MID) / HALF) ** 2)
front_y = lambda x, z: -45 + bow(x) + np.interp(z, (0, 47, 93, 127, 131, 138, 146), (-24, -7, 3, 7, 6, 0, 0))
back_y = lambda x, z: -16 + bow(x) + np.interp(z, (0, 127, 138, 146), (-3, -3, 0, 0))
COLS, LEVELS = np.linspace(LEFT_, RIGHT_, 29), np.array([0, 16, 32, 47, 62, 78, 93, 110, 127, 138, CREST])

def poured(c, cracks=()):
    """Brown concrete poured in courses of unlike height, each of which stands out a little over the one below: a light edge and a dark line under it, all along the bow. Stains below the crest, runs of lime, dark and green where it is wet below"""
    up = np.clip(c.N[:, 2], 0, 1) ** 2; side = 1 - up; c.lay(c.all, TANC, .9); blotch(c, 1.10, .86, .022, 4); blotch(c, 1.06, .93, .2, 5); way = c.x + 9 * (cloud(np.c_[c.x * .02, c.x * 0, c.x * 0], 1., 8, 2) - .5)
    for z, deep in LEDGES: d = c.z - z - 1.6 * (cloud(np.c_[way * .03, c.x * 0 + z, c.x * 0], 1., 3, 2) - .5); c.col = c.col * (1 - side * (deep * .46 * np.exp(-((d + .6) / .6) ** 2) + deep * .10 * step(-7, -1, d) * (d < -.3) - deep * .15 * np.exp(-((d - .6) / .6) ** 2)))[:, None]
    n = cloud(np.c_[c.x * .13, c.z * .012, c.x * 0], 1., 5, 3); c.lay(.40 * side * step(.50, .68, n) * step(CREST, 90, c.z) ** .5, TANC * .52); c.lay(.22 * side * step(.58, .72, cloud(np.c_[c.x * .2, c.z * .02, c.x * 0], 1., 9, 3)) * step(130, 60, c.z), rgb(196, 176, 142)); c.lay(.5 * side * step(.55, .72, cloud(np.c_[c.x * .05, c.z * .03, c.x * 0], 1., 15, 4)), TANC * .7); c.lay(.55 * side * step(34, 4, c.z + 16 * (cloud(c.P, .05, 7, 2) - .5)), rgb(96, 86, 60)); c.col = c.col * (1.12 * side + .72 * up)[:, None]
    if cracks: cracked(c, side, cracks)
LEDGES = [(23, .55), (46, 1.), (50, .5), (76, .6), (94, 1.), (113, .55), (122, .8)]          # heights, few and far apart, and how deep the line under each is
def cracked(c, side, nets):
    """Cracks over the wall where the water presses: a fine brown net like that of dried mud, in it a few longer ones that fork, no wider than the rest. One finds them at the second look; black boughs were a dead bush. nets: (x, z, how far along, how high, half the width of the cracks)"""
    for x, z, rx, rz, wide in nets:
        q = np.hypot((c.x - x) / rx, (c.z - z) / rz); on = np.nonzero((side > .5) & (q < 1.3))[0]; at = np.c_[c.x, c.z][on]; d = np.full(len(on), 99.); jag = np.c_[cloud(np.c_[at * .35, 0 * on], 1., 31, 2), cloud(np.c_[at * .35, 0 * on + 9], 1., 32, 2)] * 2.6 - 1.3
        for a, e, w in _branches(x, z, rx, rz, wide): v = e - a; near = np.nonzero(np.abs(at - (a + e) / 2).max(1) < np.abs(v).max() / 2 + 4)[0]; p = at[near] + jag[near] - a; t = np.clip(p @ v / (v @ v), 0, 1)[:, None]; d[near] = np.minimum(d[near], np.linalg.norm(p - t * v, axis=1) - w)
        film = np.zeros(len(c.x)); net = np.zeros(len(on)); w = 5 * np.c_[cloud(np.c_[at * .12, 0 * on], 1., 51, 3) - .5, cloud(np.c_[at * .12, 0 * on + 5], 1., 52, 3) - .5]
        for size, seed, far_ in ((12, 3, 1.05), (6.4, 5, .85)): joint, _ = cells(None, size, seed, .42, (at + w) * (.85, 1.2)); net = np.maximum(net, step(.25, .8, joint) * step(.40, .54, cloud(np.c_[at * .075, 0 * on + seed], 1., 60 + seed, 2)) * step(far_, far_ * .6, q[on] + .35 * (cloud(np.c_[at * .05, 0 * on], 1., 61, 2) - .5)))
        film[on] = np.maximum(.9 * step(.34, -.14, d), .95 * net); wet = np.zeros(len(c.x)); wet[on] = step(2.4, .2, d); near = np.zeros(len(c.x)); near[on] = step(1.05, .3, q[on]); c.col = c.col * (1 - .22 * near * step(.35, .65, cloud(c.P, .12, 6, 3)) - .07 * wet)[:, None]; c.lay(.54 * film, TANC * .40); c.lay(.4 * near * step(.64, .68, cloud(c.P, .26, 16, 3)) * (film < .3), TANC * 1.3)
@functools.cache
def _branches(x, z, rx, rz, wide):
    """(from, to, half the width), each crack a way of short straight pieces that turns little, forks often and ends as a hair"""
    g = np.random.default_rng(int(rx)); out = []
    def run(p, a, left, w, deep=0):
        turn = g.uniform(-.06, .06)
        while left > 0:
            l = g.uniform(3.5, 8.5); a += turn + g.uniform(-.55, .55); e = p + V(math.cos(a), math.sin(a) * rz / rx * 1.25) * l; out.append((p, e, max(w, .12))); p, left, w = e, left - l, w * .955
            if deep < 4 and g.uniform() < .36: run(p, a + g.choice((-1, 1)) * g.uniform(.5, 1.25), left * g.uniform(.3, .75), w * .72, deep + 1)
    for i in range(3):
        for s in (0, 1): run(V(x + g.uniform(-.1, .1) * rx, z + (i - 1) * .42 * rz), s * np.pi + g.uniform(-.25, .25), rx * g.uniform(.8, 1.05), wide)
    for s in (1, -1, 1): run(V(x + g.uniform(-.35, .35) * rx, z), s * np.pi / 2 + g.uniform(-.3, .3), rz * 1.0, wide * .8)
    return out
def road(c):
    c.lay(c.all, rgb(112, 102, 86), .95); blotch(c, 1.08, .9, .06, 6); d = c.y - (front_y(c.x, 146) + back_y(c.x, 146)) / 2; c.lay(.7 * band(-.5, .5, d, .15) * (np.abs(c.x / 9 % 1 - .5) < .28), rgb(176, 166, 140)); c.lay(.35 * step(7.5, 10.5, np.abs(d)), rgb(86, 78, 64))
def broken(c): concrete(TANC * .74, None)(c); c.lay(.5 * step(.5, .64, cloud(c.P, .16, 6, 3)), TANC * .45); c.col = c.col * (1 + .35 * np.clip(c.N[:, 2], 0, 1))[:, None]

def wall_(b, name_of, cracks=()):
    """The wall, cut into cells between COLS and LEVELS. name_of(x, z): the part that a cell belongs to, or None where nothing is left"""
    g = np.random.default_rng(6); nx, nz = len(COLS) - 1, len(LEVELS) - 1; X, Z = (q.copy() for q in np.meshgrid(COLS, LEVELS, indexing='ij')); own = [[name_of((COLS[i] + COLS[i + 1]) / 2, (LEVELS[k] + LEVELS[k + 1]) / 2) for k in range(nz)] for i in range(nx)]
    at = lambda i, k: own[i][k] if 0 <= i < nx and 0 <= k < nz else None
    for i in range(1, nx):
        for k in range(1, nz):
            if len({at(a, e) for a in (i - 1, i) for e in (k - 1, k)}) > 1 and LEVELS[k] < 130: X[i, k] += g.uniform(-3.6, 3.6); Z[i, k] += g.uniform(-4.5, 4.5)
    F, B = np.stack([X, front_y(X, Z), Z], -1), np.stack([X + g.uniform(-2, 2, X.shape) * (np.abs(X - LEFT_) > 1) * (np.abs(X - RIGHT_) > 1), back_y(X, Z), Z], -1); ahead = np.r_[0, np.cumsum(np.hypot(np.diff(front_y(0, LEVELS)), np.diff(LEVELS)))]; e = .5; slope = lambda f, s: unit(np.stack([-(f(X + e, Z) - f(X - e, Z)) / (2 * e), np.ones_like(X), -(f(X, Z + e) - f(X, Z - e)) / (2 * e)], -1)) * s; NF, NB = slope(front_y, -1.), slope(back_y, 1.); flat = np.stack([X, np.interp(Z, LEVELS, ahead)], -1)
    for name in sorted({n for col in own for n in col if n}):
        b.on(name); cells_ = [(i, k) for i in range(nx) for k in range(nz) if own[i][k] == name]; quads = lambda P, N, some: (lambda v: Sheet(P[v[:, 0], v[:, 1]], N[v[:, 0], v[:, 1]], flat[v[:, 0], v[:, 1]], np.arange(len(v)).reshape(-1, 4)[:, [0, 1, 2, 0, 2, 3]].reshape(-1, 3)))(np.array([p for i, k in some for p in ((i, k), (i + 1, k), (i + 1, k + 1), (i, k + 1))]))
        def joined(P, N, some): sh = quads(P, N, some); key = {}; to = np.array([key.setdefault(tuple(np.round(q, 3)), len(key)) for q in np.c_[sh.at, sh.normal]]); first = np.unique(to, return_index=True)[1]; return Sheet(sh.at[first], sh.normal[first], sh.flat[first], to[sh.tri])
        for lo in range(0, nx, 7):
            some = [q for q in cells_ if lo <= q[0] < lo + 7]
            if some: b.add([joined(F, NF, some)], lambda c: poured(c, cracks), fine=.66); b.add([joined(B, NB, some)], poured, fine=.16)
            crest = [i for i, k in some if k == nz - 1]
            if crest: P = [(F[i, -1], F[i + 1, -1], B[i + 1, -1], B[i, -1]) for i in crest]; b.add([Sheet(np.array(P).reshape(-1, 3), np.broadcast_to(up_, (4 * len(P), 3)), np.array(P).reshape(-1, 3)[:, :2], np.array([(4 * j + a, 4 * j + c, 4 * j + d) for j in range(len(P)) for a, c, d in ((0, 1, 2), (0, 2, 3))]))], road, fine=.45)
        rims, run = [], 0.
        for i, k in cells_:
            for (di, dk), (p, q) in (((1, 0), ((i + 1, k), (i + 1, k + 1))), ((-1, 0), ((i, k + 1), (i, k))), ((0, 1), ((i, k + 1), (i + 1, k + 1))), ((0, -1), ((i + 1, k), (i, k)))):
                if at(i + di, k + dk) == name or (dk == 1 and k == nz - 1) or (dk == -1 and k == 0): continue
                P = np.array([F[p], F[q], B[q], B[p]]); n = unit(np.cross(P[1] - P[0], P[3] - P[0])); n = n * (1 if n @ V(di, 0, dk) > 0 else -1); rims.append(Sheet(P, np.broadcast_to(n, (4, 3)), np.c_[(P - P[0]) @ unit(P[1] - P[0]), (P - P[0]) @ unit(np.cross(n, P[1] - P[0]))], np.array([(0, 1, 2), (0, 2, 3)])))
        if rims: b.add(rims, broken if any(at(i, k) != name and at(i, k) is not None for i in range(nx) for k in range(nz)) or b.hurt else poured, fine=.2)
        tops = [i for i, k in cells_ if k == nz - 1]
        for f, s in ((front_y, 1), (back_y, -1)): bars(b, [((COLS[i], f(COLS[i], 146) + s * 1, CREST + 1), (COLS[i + 1], f(COLS[i + 1], 146) + s * 1, CREST + 1)) for i in tops], 2., lambda c: (c.lay(c.all, KERB), blotch(c, 1.15, .8, .2, 4)), 2.4)
        lamps = [put((x, float(front_y(x, 146)), 0)) for x in LAMPS if any(COLS[i] <= x < COLS[i + 1] for i in tops)]
        if lamps: b.share(solid([[(x, y, z) for x, y in rect(-2, 2, -a, 7)] for z, a in ((129, -5), (135, 1.4), (151.8, 1.4))], .25), lambda c: (concrete(RUSTC * .9, None)(c), c.lay(.5 * step(146, 147, c.z), KERB)), lamps); b.share(lathe([(0, .5), (6.5, .4), (6.5, 1.3), (8.3, 1), (8.3, 0)], 7, .1), lambda c: (c.lay(c.all, IRON), c.lay(step(6.4, 6.6, c.a), rgb(224, 216, 190)), c.__dict__.update(glow=c.glow + NIGHTLIGHT * step(6.4, 6.6, c.a)[:, None])), [M @ put((0, 2, 151.6), UP) for M in lamps])
    b.on('body')
    for i in range(0, nx, 4):
        tall = max([LEVELS[k + 1] for a in range(i, min(i + 4, nx)) for k in range(nz) if own[a][k] == 'body'] + [0]); gap_ = any(own[a][k] != 'body' for a in range(i, min(i + 4, nx)) for k in range(nz)); tall = tall if not gap_ else min([LEVELS[k] for a in range(i, min(i + 4, nx)) for k in range(nz) if own[a][k] != 'body'])
        if tall > 1: a, e = COLS[i], COLS[min(i + 4, nx)]; zs = [0, *[z for z in (47, 93, 138) if z < tall - 1], tall - 1.2]; b.cast.append(solid([np.array([(x, float(front_y(x, z)) + 1.2, z) for z in zs] + [(x, float(back_y(x, z)) - 1.2, z) for z in zs[::-1]]) for x in (a, e)], 0))

def plant(b, names, low=False):
    """The power house: a long block between buttresses, tall windows, a crane rail on its roof. names: of the game's parts, for the house, its six legs and its three pipes"""
    since = len(b.pieces); wall, roof, sill = masonry(TANC, 6, 12, 32, 4, .1, 1.15), felt(rgb(112, 98, 76), 6, 12), masonry(rgb(126, 108, 78), 12, 12); b.on(names[0]); q = (-70.6, 61.6, -80.6, -49.4); p = rect(*q)
    house(b, p, (2, 33.2), 1.5, [o for lo, hi, r in ((20, 29.5, 2.6),) for o in front(b, p, 0, [spread(132.2, 15, 3)[i] for i in range(15) if i not in ()], 5.6, lo, hi, 2, 2, lambda i: ((0, 0), (1, 0), (0, 1), (1, 1)) if i % 4 == 1 else (), .6, r, post=.7, stone=TANC * .8, glass_=rgb(96, 98, 92))], [] if not b.ruin else [(-40, -80.6, 12, 22)], wall, masonry(TANC * .5, 6, 12)); b.roof(EDGE_(q, .6), 33.4, 2, 1.6, 1.2, [] if not b.ruin else [(-40, -81.2, 12, 22)], [] if not b.hurt else [ragged(18, -66, (9, 7), 5, 13)], roof, sill); b.hurt and b.floor(EDGE_(q, -2), 24, rgb(44, 40, 34), fine=.3); [b.box((x - 4, x + 4), (-70, -60), (33, 36.6), sheet_metal(rgb(112, 112, 104), .3), w=.3) for x in (-52.5, -3.5, 45)]; bars(b, [((-68, y, 34.4), (59, y, 34.4)) for y in (-76, -56)], .9, sheet_metal(rgb(96, 84, 70), .6))
    for i, x in enumerate(LEGS): b.on(names[1][i]); b.add(solid([[(x + s, y, z) for y, z in ((-78, 2), (-86, 2), (-86, 9), (-81.4, 20.5), (-78, 20.5))] for s in (-1.9, 1.9)], .35), wall)
    for i, x in enumerate(PIPES_): b.on(names[2][i]); b.add(lathe([(2, 6.8), (20, 6.8), (20.3, 7.5), (22.3, 7.5), (22.6, 6.8), (34, 6.8)], 14, .15), around(plates(rgb(168, 146, 108), 12, None, .6)), along((x, -18, 26), (x, -30, 26)))
    b.on('body')
    for p in b.pieces[since:]: p.fine *= .55                             # the picture is for the wall

def make(state):
    cracks = {'whole': [], 'damaged': [(0, 63, 58, 27, .08)], 'ruin': [(-2, 82, 108, 42, .12)], 'rubble': [(-4, 84, 140, 56, .22)]}[state]
    b = Works(masonry(TANC), state, 2048, BURNS[state]);          # so large since one looks at a whole valley of it, and its cracks are all that tells that it breaks
    b.grime = 0.; b.look |= dict(dusty=.1, bright=1.07); breaks(3, 6, TANC)
    body = ('body', ['body'] * 6, ['body'] * 3)
    if state == 'whole' or state == 'damaged': wall_(b, lambda x, z: 'body', cracks); plant(b, body)
    elif b.ruin:                                                         # a hole low in its middle; what was in it flies out on the bones of the game's pieces
        def name(x, z):
            if not (-27.5 < x < 28.5 and 32 < z < 78): return 'body'
            return ('CBDAM_FRAG01' if z < 47 else 'CBDAM_FRAG03' if z < 62 or x > -16 else 'CBDAM_FRAG02') if x < -5 else 'CBDAM_FRAG04' if x < 6 and z < 47 else 'CBDAM02'
        wall_(b, name, cracks); plant(b, ('OBJECT01', ['body', 'body', 'OBJECT07', 'OBJECT02', 'OBJECT04', 'OBJECT03'], ['body', 'OBJECT06', 'OBJECT05']))
    else:                                                                # and then all of its middle comes down
        def name(x, z):
            if -27.5 < x < 17.5 and 32 < z < 47: return None
            if -38.5 < x < 28.5 and z > 78: return 'CBDAM06'
            if (-61 < x < -38.5 and 47 < z < 93) or (-38.5 < x < -5 and 47 < z < 78): return 'CBDAM04'
            if (28.5 < x < 72.5 and z > 62) or (-5 < x < 28.5 and 47 < z < 78): return 'CBDAM05'
            return 'body' if not (-61 < x < -38.5 and z > 93) else 'CBDAM06'
        wall_(b, name, cracks); b.on('body', lean=put((-5, -65, 0), turned(('x', 9), ('y', 5))) @ put((5, 65, -6))); 
        b.ruin = True; held = b.on; b.on = lambda part, **k: held(part, lean=k.get('lean', put((-5, -65, 0), turned(('x', 9), ('y', 5))) @ put((5, 65, -6)))); plant(b, body); del b.on; b.on('body'); b.ruin = False
        for i, (at, r, high, n) in enumerate((((-46, -150, 0), (20, 16), 11, 18), ((-14, -138, 0), (20, 18), 15, 22), ((8, -106, 0), (22, 16), 16, 22), ((22, -44, 0), (26, 16), 26, 22), ((-34, -48, 0), (18, 14), 16, 16), ((54, -96, 0), (16, 12), 8, 12))): rubble(b, at, r, high, TANC, n, i + 1, rgb(112, 90, 62), .3, (3, 8))
        for at, t, size in (((-40, -148, 12), (24, -14, 20), (15, 12, 7)), ((-12, -140, 15), (-20, 16, -30), (16, 11, 8)), ((12, -108, 16), (18, 20, 50), (13, 17, 9)), ((24, -40, 30), (-34, 12, 14), (18, 14, 10))): b.add(solid([np.c_[ragged(0, 0, size[:2], int(at[0]) + 60, 7, .25), np.full(7, z)] for z in (-size[2] / 2, size[2] / 2)], .5), broken, put(at, turned(('x', t[0]), ('y', t[1]), ('z', t[2]))))
    if b.hurt and not b.down: heaps(b, TANC, ((-26, -92, 0), (10, 6), 3, 12), ((52, -92, 0), (9, 5), 3, 10), *([((0, -92, 0), (18, 9), 6, 18)] if b.ruin else []))
    b.casts(rect(-69, 60, -79.6, -51), (-1, 34 if not b.down else 22)); return b

KINDS = kinds(cbdam=make)
