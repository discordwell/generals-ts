# The bunker for warheads: a block of concrete with sloping sides, before it three long barrels of concrete side by side, fences of crossed bars, a vent tower with its fan, and the sign of radiation on both flanks.
from houses.works_parts import *

CONC, SLAB_, BARS, AMBER = rgb(186, 180, 166), rgb(138, 130, 108), rgb(74, 58, 50), rgb(228, 170, 40)
BURNS = {'whole': [], 'damaged': [(0, -38, 14, 17), (20, -18, 15, 17), (-20, 8, 19, 13), (30, 30, 14, 14), (10, 28, 19, 15), (-24, -50, 8, 14), (42, 0, 0, 13), (-38, -40, 0, 10)], 'ruin': [(0, -34, 10, 20), (20, -24, 12, 17), (-18, -14, 14, 15), (14, 24, 16, 18), (-16, 34, 19, 13), (36, 10, 8, 14), (-20, 58, 12, 11), (40, -40, 0, 13)], 'rubble': [(-34, -58, 0, 15), (34, -52, 0, 15), (36, 58, 0, 14), (-42, 20, 0, 13), (0, -34, 4, 22), (-20, -40, 4, 15), (22, -26, 4, 17), (0, 16, 10, 24), (22, 34, 8, 16), (-24, 30, 8, 14), (42, 40, 0, 12)]}

def stained(base=CONC, seed=3, gain=1.12, top=None, flat=.66):
    """Shuttered concrete, with dark runs of rain. flat: how dark what looks up is painted"""
    def paint(c): concrete(base, (8, 5.5), top, seed, .4)(c); c.lay(.34 * step(.50, .74, cloud(np.c_[c.x * .3, c.y * .3, c.z * .06], 1., seed + 4, 3)), base * .6); u = np.clip(c.N[:, 2], 0, 1) ** 2; c.col = c.col * (gain * (1 - u) + flat * u)[:, None]
    return paint
def lattice_(b, path, high=7.4, bay=9.5, gone=()):
    """A fence of posts, two rails and crossed bars, a round sign on each second bay"""
    coat = sheet_metal(BARS, .45); p = np.array(path, float); ends, signs, n = [], [], 0
    for a, e in zip(p, p[1:]):
        k = max(1, round(math.dist(a, e) / bay)); d = (e - a) / k
        for i in range(k):
            n += 1; q, w = a + d * i, a + d * (i + 1)
            if n in gone: ends += [(q, q + up_ * high * .7)]; continue
            ends += [(q, q + up_ * high), (q + up_ * high * .96, w + up_ * high * .96), (q + up_ * high * .1, w + up_ * high * .1), (q + up_ * high * .1, w + up_ * high * .96), (q + up_ * high * .96, w + up_ * high * .1)]
            if n % 2: o = unit(V(d[1], -d[0], 0)); m = (q + w) / 2 + up_ * high * .53; signs.append(put(m, np.stack([o, unit(np.cross(up_, o)), up_], 1)))
        ends += [(e, e + up_ * high)]
    bars(b, ends, .62, coat)
    def sign_(c): q = np.hypot(c.b, c.c); c.lay(c.all, DARK * 1.4); c.lay(band(.95, 1.55, q, .1), AMBER); c.lay(step(.75, .6, q), rgb(158, 44, 34))
    if signs: b.share(lathe([(-.3, 1.85), (.3, 1.85), (.3, 0)], 10, .1), sign_, signs, fine=1.6)
def barrel_(b, x, sink=0., cut=None, seed=1, skin=None):
    """One of the three: a long loaf that gets lower and ends in a blunt nose"""
    r = 8.4; s = np.linspace(0, np.pi, 11); rows = [(-3, 1.06), (-10, 1.06), (-20, 1.05), (-31, 1.03), (-42, 1.0), (-50, .86), (-57, .62), (-61.5, .36), (-62.6, .06)]; rows = [q for q in rows if cut is None or q[0] > cut] + ([(cut, np.interp(-cut, [-y for y, _ in rows], [k for _, k in rows]))] if cut is not None else []); top = 17.2
    net = np.array([np.c_[x + np.cos(s) * r * min(1, .62 + .38 * k) * (1 if k > .5 else k / .5), np.full(11, y), np.maximum(np.sin(s), 0) ** .8 * top * k - sink * np.exp(-((y + 34) / 16) ** 2) * np.sin(s)] for y, k in rows]); coat = stained(CONC, 3 + seed, 1.1); torn_ = lambda c: step(*((.43, .49) if b.down else (.50, .56)), cloud(c.P, .11, 30 + seed, 3) + .2 * (cloud(c.P, .8, 31, 2) - .5))
    def paint(c): c.t = c.y; coat(c); c.col = c.col * (1 - .2 * np.exp(-((np.abs((c.y + 4) / 11 % 1 - .5) * 11 - 5.5) / .3) ** 2))[:, None]
    def crushed(c): paint(c); held = c.col.copy(); skin(c); k = torn_(c)[:, None]; c.col = held * (1 - k) + c.col * k; c.heap = .5
    b.add(soft(net), crushed if skin else paint); cut is not None and b.add([face(np.array([(*q[:2], q[2]) for q in net[-1]]), V(0, -1., 0))], rgb(36, 32, 30))
    c_ = [(y, k) for y, k in rows if k > .5]; b.cast.append(solid([np.array([(x - r + 1, y, 0), (x + r - 1, y, 0), (x + 5, y, top * k * .8 - sink), (x, y, top * k - .6 - sink), (x - 5, y, top * k * .8 - sink)]) for y, k in (c_[0], c_[len(c_) // 2], c_[-1])], 0))

def scree(c, much):
    """A slab strewn with black grit and pale splinters, thickest in its middle"""
    held = c.col.copy(); k = step(.60, .46, cloud(c.P, .08, 41, 4) + .25 * (cloud(c.P, .7, 42, 2) - .5) + .3 - .55 * much - .16 * step(70, 20, np.hypot(c.x, c.y)))[:, None]; shards(c, CONC * .9, rgb(62, 58, 54), 1.7, 15, .4); c.col = held * (1 - k) + c.col * k; c.heap = 0
def make(state):
    b = Works(stained(), state, 1024, BURNS[state]); b.grime = 1.9; b.look |= dict(dusty=.3, bright=b.look['bright'] * {'damaged': .89, 'ruin': .88}.get(state, 1.)); hurt, ruin = b.hurt, b.ruin; coat = stained(); wall = stained(CONC, 5, 1.12, 19); dark = rgb(44, 40, 36)
    def yard(c): concrete(SLAB_, (16, 16), seed=6)(c); inner = step(.4, 1.6, np.minimum(36 - np.abs(c.x), np.minimum(c.y + 64, 60 - c.y))); c.lay(.6 * inner * step(.35, .6, cloud(c.P, .07, 4, 3)), rgb(84, 78, 62)); b.hurt and scree(c, .66 if b.down else .30 if b.ruin else .16)
    b.stack([(-47, -57), (-37, -67), (37, -67), (47, -57), (47, 57), (37, 67), (-37, 67), (-47, 57)], [(-3, 0), (1, 0)], yard, w=.3)
    def sign_(b, M):
        def paint(c): d = np.maximum(np.abs(c.a), np.abs(c.b)); c.lay(c.all, AMBER * 1.02); c.lay(step(6.3, 6.6, d), DARK); c.col = np.where((np.abs(c.LN[:, 2]) > .5)[:, None], c.col, DARK); c.lay(step(6, 5.8, d) * _leaves(c.a, c.b, 4.9), rgb(176, 44, 34)); blotch(c, 1.06, .86, .2, 4); c.lies -= 1; c.bare = c.all
        b.add(solid([[(x, y, z) for x, y in rect(-7, 7, -7, 7)] for z in (-.3, .3)], .1), paint, M, fine=1.5)
    sides = [(-39.6, -21.6), (39, -21.6), (39, 56.6), (-39.6, 56.6)]; tops = [(-26, -8.6), (25.6, -8.6), (25.6, 43.8), (-26, 43.8)]
    def sign_at(x, y, s):                                                # on the slope of a flank
        m = V(13.2, 0, 18.4) / 22.6; n = V(s * 18.4, 0, 13.2) / 22.6; a = V(0, s * 1., 0); u = np.cross(n, a); u = u if u[2] > 0 else -u; a = np.cross(u, n); z = 10.4; X = (39.3 - 13.3 * (z - 1) / 18.3) * s; M = put((X + n[0] * .35, y, z + n[2] * .35), np.stack([a, u, n], 1))
        sign_(b, M)
    if not b.down:
        cave = [] if not hurt else [ragged(8, 26, (8, 9), 4, 13)] if not ruin else [ragged(8, 20, (15, 15), 4, 17)]
        b.add([face(np.array([(*sides[i], 1), (*sides[(i + 1) % 4], 1), (*tops[(i + 1) % 4], 19.2), (*tops[i], 19.2)]), unit(np.cross(V(*sides[(i + 1) % 4], 1) - V(*sides[i], 1), V(*tops[i], 19.2) - V(*sides[i], 1)))) for i in range(4)], wall, fine=.85); b.add([panel(put((0, 0, 19.2)), tops, cave)] + [rim(put((0, 0, 19.2)), h, 1.6, False) for h in cave], coat)
        hurt and (b.floor(rect(-20, 24, 0, 42), 10 if not ruin else 6, dark, fine=.3), b.rods([((-10, y, 17.6), (24, y, 17.2)) for y in (12, 20, 28)], .5, RUST * .8))
        ruin and (rubble(b, (8, 20, 6), (13, 13), 7, CONC * .8, 16, 4), plate(b, rect(-8, 8, -7, 7), put((14, 14, 14), turned(('x', 30), ('y', -16))), 1.4, coat, (), [(8, 7, 6)]))
        b.cast.append(solid([np.array([(*(V(*q) * .97), z) for q in ring]) for ring, z in ((sides, -1), (tops, 18.8))], 0))
        for i, x in enumerate((-18.5, 0, 18.5)): (lambda i, x: barrel_(b, x, 0 if not hurt else (0, 6.5, 2)[i] * (1 if not ruin else .7), None if not ruin or i != 2 else -30, i, None if not hurt else lambda c: shards(c, CONC * .92, rgb(74, 70, 66), 1.5, 5 + i, .4)))(i, x)
        if hurt: (b.add([panel(put((0, -34, 12.4 if not ruin else 11), turned(('x', -3))), ragged(0, 0, (6, 9), 5, 13))], dark)); rubble(b, (1, -36, 8.5), (5, 7), 3.6, CONC * .75, 8, 6, burnt=.7)
        if ruin: heaps(b, CONC * .85, ((18, -44, .8), (9, 14), 6, 20), ((-34, -30, .8), (5, 10), 3, 8), ((36, -6, .8), (6, 10), 3.4, 10))
        b.box((22, 42), (18, 42), (.5, 16.2), wall, w=.5); roll = sheet_metal(rgb(112, 112, 104), .4); b.box((41.4, 42.5), (22, 38), (.6, 11.4), lambda c: (roll(c), np.multiply(c.col, (.72 + .4 * ridges(c.z, 1.4))[:, None], out=c.col)), w=.15); b.box((40, 44.5), (19.6, 40.4), (11.8, 13.2), coat, w=.2); [b.box((40.5, 44), (y - .8, y + .8), (.5, 12), coat, w=.2) for y in (20.6, 39.4)]; b.casts(rect(23, 42, 18.5, 41.5), (-1, 16))
        slats = lambda c: (concrete(SLAB_ * .8, None)(c), c.lay((c.N[:, 2] > .6) * step(.2, -.1, np.maximum(np.abs(c.a) - 5.4, np.abs(c.b) - 7.6)) * (.5 + .5 * ridges(c.a, 2)), DARK), c.__dict__.update(lies=c.lies - .6 * (c.N[:, 2] > .6))); b.box((-22, -8), (19, 38), (18.8, 21.6), slats, w=.4); b.box((-21, -16), (34, 54), (15.2, 18.8), coat, w=.3)
        hurt and strewn(b, rect(-47, 47, -66, 66), 22 if not ruin else 40, 14, (CONC, rgb(74, 70, 66), rgb(196, 190, 178)), 9, (1., 3.)); sign_at(0, 3.6, 1); ruin or sign_at(0, 29.4, -1)
        t = (-18.5, 57.6); b.add(lathe([(-1, 8), (17, 8), (18.2, 8.6), (20.9, 8.6), (20.9, 6.4), (20.3, 6), (20.3, 0)], 16, .25), around(stained(CONC, 7, 1.12)), put((*t, 0), UP)); casts_round(b, *t, [(-1, 7.6), (20, 8)]); b.fan((*t, 20.6), 3.9, 'FAN01', sheet_metal(rgb(108, 110, 106), .2), 4, 3.2)
        lattice_(b, [(-34, -5, 1), (-34, -62.6, 1), (33.4, -62.6, 1), (33.4, -5, 1)], gone=() if not hurt else (8, 9) if not ruin else (3, 8, 9, 10, 11, 15)); lattice_(b, [(-25.4, -8, 19.2), (25, -8, 19.2), (25, 43.2, 19.2), (-25.4, 43.2, 19.2), (-25.4, -8, 19.2)], gone=() if not hurt else (4, 5) if not ruin else (3, 4, 5, 6, 7, 9, 10)); return b
    # Rubble: the block is a black heap of its own shards, before it the three barrels, crushed and torn; the signs still lie on both its flanks
    char = rgb(98, 92, 85); grit = lambda c: shards(c, CONC * .92, char, 2.1, 5, .5)
    b.add([face(np.array([(*sides[i], 1), (*sides[(i + 1) % 4], 1), (*(V(*sides[(i + 1) % 4]) * .86 + (0, 2.4)), 7), (*(V(*sides[i]) * .86 + (0, 2.4)), 7)]), unit(np.cross(V(*sides[(i + 1) % 4], 1) - V(*sides[i], 1), V(*(V(*sides[i]) * .86), 7) - V(*sides[i], 1)))) for i in range(4)], wall, fine=.7)
    heaps(b, CONC * 1.1, ((0, 17, 1), (43, 40), 25, 40), ((-20, 38, 3), (20, 20), 19, 16), ((20, 6, 3), (21, 20), 18, 16), ((-36, -24, .8), (6, 11), 4, 9), ((42, 20, .6), (6, 13), 5, 10), ((0, -66, 0), (18, 6), 4, 12), earth=char, burnt=.5, size=(1.6, 5)); [barrel_(b, x, q, None, i, grit) for i, (x, q) in enumerate(((-18.5, 7), (0, 10.5), (18.5, 6)))]; strewn(b, rect(-47, 47, -66, 66), 50, 16, (CONC, char, rgb(196, 190, 178), TIN * .8), 9, (1., 3.4)); sign_(b, put((38, 3, 6.4), turned(('y', 52), ('z', 8)))); sign_(b, put((-43, 28, 2.6), turned(('y', -24), ('z', 14))))
    plate(b, rect(-13, 13, -11, 11), put((-6, 20, 21), turned(('x', -12), ('y', 14), ('z', 20))), 1.6, coat, [ragged(3, 1, 4, 3)], [(13, 11, 9), (-13, -11, 7)]); plate(b, rect(-10, 10, -8, 8), put((20, 26, 15), turned(('x', 16), ('y', 20), ('z', -24))), 1.6, coat, (), [(10, -8, 7)], seed=6); plate(b, rect(-6, 6, -11, 11), put((4, -36, 9), turned(('x', 10), ('y', -28))), 1.4, coat, (), [(6, 11, 6)], seed=7)
    t = (-18.5, 57.6); b.add(lathe([(-1, 8), (14, 8), (15, 7), (15, 0)], 16, .25), around(stained(CONC, 7, 1.12)), put((*t, 0), UP)); b.bent([(0, 30, 21), (-14, 8, 17), (16, -24, 14), (24, 12, 13), (-18, -44, 12)], 3, 5); lattice_(b, [(-34, -5, 1), (-34, -62.6, 1), (33.4, -62.6, 1), (33.4, -5, 1)], gone=(2, 5, 7, 8, 9, 13, 14, 15))
    b.casts(rect(-36, 36, -18, 52), (-1, 7)); casts_round(b, 0, 16, [(5, 24), (17, 8)]); casts_round(b, *t, [(-1, 7.6), (14, 7)]); return b
def _leaves(u, v, r):
    """Three leaves and a middle"""
    q, a = np.hypot(u, v), np.degrees(np.arctan2(v, u)) + 90; d = np.abs((a + 60) % 120 - 60); return np.maximum(step(r, r - .2, q) * step(r * .30, r * .30 + .2, q) * step(31, 28, d), step(r * .2, r * .2 - .2, q))

KINDS = kinds(cbnukebunk2=make)
