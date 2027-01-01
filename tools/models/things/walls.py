# Walls of stone: low garden walls with their corners and arches, what stands of large walls of clay, pipes of concrete, and the walls of a fortress on which soldiers walk. Each as it was built, hit, and fallen.
from things.things import *

SANDSTONE, SAND_JOINT = [rgb(176, 160, 124), rgb(160, 146, 112), rgb(188, 172, 138), rgb(150, 138, 108)], rgb(104, 92, 68)
REDSTONE, RED_JOINT = [rgb(140, 78, 60), rgb(122, 66, 54), rgb(158, 96, 74), rgb(112, 74, 62)], rgb(148, 136, 124)
CLAY_WALL, BRICKS = rgb(204, 176, 112), rgb(182, 146, 92)

def face_of(c):
    """Along a wall and up it, whichever way it looks."""
    k = np.abs(c.N).argmax(1); return np.where(k == 0, c.y, c.x), np.where(k == 2, c.y + 40, c.z)

def set_stones(colours, joint, size=3., seed=0, burnt=0.):
    def skin(c):
        masonry(c, *face_of(c), size, colours, joint, seed); c.lay(.4 * step(1.6, 0., c.z + 1.4 * (cloud(c.P, .5, 4, 2) - .5)), joint * .8)
        if burnt: c.lay(burnt * step(.42, .66, cloud(c.P, .16, seed + 9, 3)), rgb(58, 50, 42))
    return skin

def rubble(v, a, b, h, colours, n, seed=1, mound=True, places=None):
    """A heap of stones, half as long and wide as a and b: a low mound of small ones with larger ones on it."""
    g = np.random.default_rng(seed)
    if mound: v.add(boulder(a * .92, b * .92, h * .72, seed, top=.34, belt=.12, sides=9, deep=.4), lambda c: masonry(c, c.x, c.y, 1.9, [k * .8 for k in colours], colours[0] * .36, seed, 1., .16), fine=.8)
    for i in range(n):
        w = i * 2.39996; r = ((i + .5) / n) ** .5; x, y = (np.cos(w) * r * a * .88, np.sin(w) * r * b * .88) if places is None else places[i]; s = g.uniform(1., 2.1); tone = colours[i % len(colours)] * g.uniform(.8, 1.1)
        v.add(stone(s * 1.25, s, s * .62, seed * 50 + i, 5), tone, put((x, y, h * .7 * max(0, 1 - r ** 2) if places is None else 0.), turned(('x', g.uniform(-20, 20)), ('z', g.uniform(0, 360)))), fine=.7)

def coping(v, a, b, z, wide, paint, seed, skip=()):
    """Flat stones along the top of a wall, no two alike."""
    g = np.random.default_rng(seed); n = max(2, round((b - a) / 4.2)); cuts = np.linspace(a, b, n + 1) + np.r_[0, g.uniform(-.7, .7, n - 1), 0]
    for i, (p, q) in enumerate(zip(cuts, cuts[1:])):
        if i not in skip: v.add(block(q - p, wide, 1. + g.uniform(-.12, .12), .2), paint, put(((p + q) / 2, 0, z - 1.05)))

def garden(part, colours, joint, long=30., wide=2.1, high=6.6, seed=1, hurt=False):
    """A straight piece; the next one goes on where it ends."""
    def make():
        v = Thing(size=512, side=.9, deep=.5, rim=.04, bright=1.12); v.on(part); a = long / 2; body = set_stones(colours, joint, 3., seed, .5 * hurt); cap = set_stones([k * .9 for k in colours], joint, 6., seed + 3, .45 * hurt)
        if not hurt: v.add(block(long, wide - .3, high - .9, .12), body); coping(v, -a, a, high, wide, cap, seed); return v
        top = [(-a, high - .9), (-7., high - 1.), (-4.6, high * .62), (-1.6, high * .4), (2.4, high * .34), (4.2, high * .58), (7.4, high - 1.1), (a, high - .9)]; v.hull([(-a, 0), *top, (a, 0)], wide / 2 - .15, body, .15); coping(v, -a, -7.2, high, wide, cap, seed); coping(v, 7.6, a, high, wide, cap, seed + 1)
        rubble(v, 0, 0, 0, colours, 9, seed, False, [(-2.5, 2.4), (.6, 3.3), (3.4, 2.3), (-.6, -2.6), (2.6, -3.4), (5.6, -2.2), (-4.8, -2.3), (1.2, 1.4), (-1.4, 4.9)]); return v
    return make

def corner(part, hurt=False):
    """Two arms that are highest where they meet."""
    def make():
        v = Thing(size=256, side=.95, deep=.5, rim=.04, bright=1.2); v.on(part); body = set_stones(SANDSTONE, SAND_JOINT, 3., 4, .5 * hurt); arm = lambda w, drop: solid([[(x, y, z) for x, z in ((-4.4, 0), (-4.4, 9.2 - drop), (-2.2, 9.2 - drop), (4.3, 6.6 - drop), (4.3, 0))] for y in (-1.05, 1.05)], .2)
        v.add(arm(0, 0), body, put((0, -3.35, 0))); v.add(arm(0, 0), body, put((-3.35, 0, 0), about('z', 90)))
        if hurt: rubble(v, 0, 0, 0, SANDSTONE, 6, 3, False, [(-1.2, 0.), (.8, -.9), (2.6, 1.2), (-.4, 2.4), (1.6, -5.2), (-5.6, 1.)])
        return v
    return make

def gateway(part):
    """An arch of stone over a path."""
    def make():
        v = Thing(size=512, side=.95, deep=.5, rim=.04, bright=1.2); v.on(part); skin = set_stones(SANDSTONE, SAND_JOINT, 3.2, 6); out, inn = [(15., 0), (15., 5.5), (12.6, 10.8), (8.6, 18.2), (4.2, 24.2)], [(8.6, 0), (8.8, 5.2), (8.2, 10.6), (5.8, 15.8), (2.8, 18.8)]; flip = lambda way: way + [(-x, z) for x, z in way[::-1]]; out, inn = flip(out), flip(inn)
        v.add([s for i in range(len(out) - 1) for s in solid([[(x, y, z) for x, z in (out[i], out[i + 1], inn[i + 1], inn[i])] for y in (-1.05, 1.05)], .1)], skin); return v
    return make

def fallen(part, colours, a=16.5, b=8., parts=None, n=22, planks=False):
    def make():
        v = Thing(size=256, side=.66, deep=.34, rim=.06); v.without = list(parts or ()); v.on(part); rubble(v, a, b, 2.8, colours, n, 5)
        if planks: g = np.random.default_rng(2); v.add(block(9., 1.3, .4, .06), lambda c: boards(c, c.b, c.a, 1.3, DARK_WOOD, 2, .1), [put((g.uniform(-10, 10), g.uniform(-5, 5), 1.2), turned(('y', g.uniform(-10, 10)), ('z', g.uniform(0, 180)))) for _ in range(7)])
        return v
    return make

def ruin_of_clay(part, top, seed):
    """What stands of a large wall of clay bricks: plaster with a few long cracks, and bare bricks along its broken edge. top: that edge, (x, z) from left to right."""
    def make():
        v = Thing(size=512, side=.7, deep=.34, rim=.08, dusty=.2); v.on(part); edge_ = np.array(top, float); g = np.random.default_rng(seed); fine = [edge_[0]]
        for p, q in zip(edge_, edge_[1:]): n = max(1, round(np.linalg.norm(q - p) / 3.2)); fine += [p + (q - p) * i / n + (g.uniform(-.35, .35, 2) if i < n else 0) for i in range(1, n + 1)]
        fine = np.array(fine)
        def skin(c):
            way = np.min([np.linalg.norm(np.c_[c.x, c.z] - p - np.clip(((np.c_[c.x, c.z] - p) @ (q - p)) / ((q - p) @ (q - p)), 0, 1)[:, None] * (q - p), axis=1) for p, q in zip(fine, fine[1:])], 0); up = np.abs(c.N[:, 1]) < .7; row = np.floor(c.z / 1.15); u = (c.x + (row % 2) * 1.2) / 2.4
            c.lay(c.all, CLAY_WALL * (1 + .34 * (cloud(c.P * V(1, 1, .6), .12, seed, 3)[:, None] - .5))); c.lay(.5 * step(5.5, .3, c.z + 4 * (cloud(c.P, .2, 3, 2) - .5)), rgb(142, 108, 66)); bare = np.maximum(step(2.6, 1.7, way + 3.4 * (cloud(c.P, .28, seed + 4, 2) - .5)), up); joint = np.maximum(step(.13, .05, np.abs(c.z / 1.15 - row - .5) * -1 + .5), step(.07, .03, .5 - np.abs(u % 1 - .5)))
            c.lay(bare, BRICKS * (1 + .16 * (chance(np.floor(u), row, seed)[:, None] - .5))); c.lay(up, CLAY_WALL * (1.02 + .5 * (cloud(c.P, .3, seed + 12, 3)[:, None] - .5))); c.lay(.35 * bare * joint * ~up, rgb(118, 92, 62)); c.lay(.45 * step(.6, .2, np.abs(way - 2.1)) * ~up * step(.5, .6, cloud(c.P, .3, 8, 2)), rgb(120, 92, 58))
            for i in range(2): x0 = [-7., 6.][i] + g_[i]; z0 = np.interp(x0, edge_[:, 0], edge_[:, 1]) if (np.diff(edge_[:, 0]) > 0).all() else 20.; line = x0 + (z0 - c.z) * (.35 - .6 * i) + 1.3 * np.sin(c.z * .7 + i) + .5 * np.sin(c.z * 1.9); c.lay(.7 * step(.28, .1, np.abs(c.x - line)) * ~up * step(z0 * .35, z0 * .5, c.z), rgb(96, 72, 46))
            c.rough[:] = .95
        g_ = g.uniform(-2, 2, 2); v.hull([(fine[0][0], -.2), *map(tuple, fine), (fine[-1][0], -.2)], (-2.6, 2.9), skin, .22)
        for i in range(5): x = g.uniform(-15, 15); s = g.uniform(1., 1.9); v.add(block(s * 1.5, s, s * .7, .15), BRICKS * g.uniform(.9, 1.2), put((x, g.choice((-1, 1)) * g.uniform(3.4, 4.6), -.15), turned(('z', g.uniform(0, 180)))), fine=.7)
        return v
    return make

def drain():
    """A piece of a large pipe of concrete, hollow: one looks into it. Rust where the water ran, damp at the foot."""
    v = Thing(size=512, side=.62, deep=.3, rim=.1, dusty=.1); v.on('CYLINDER01'); r, t, a = 21.3, 3.3, 25.5
    def skin(c):
        q = np.hypot(c.b, c.c); inside = q < r - t + .25; w = np.arctan2(c.b, c.c); c.lay(c.all, rgb(176, 178, 170) * (1 + .26 * (cloud(c.L * V(.5, 1, 1), .1, 3, 3)[:, None] - .5))); c.lay(.3 * step(.5, .68, cloud(np.c_[c.a * .6, w * 9, 0 * w], .3, 7, 3)), rgb(122, 120, 108))
        for x in (-9., 8.): c.col = c.col * (1 - .3 * np.exp(-((c.a - x) / .3) ** 2) + .1 * np.exp(-((c.a - x - .8) / .4) ** 2))[:, None]
        c.lay(.55 * step(-r * .45, -r * .95, c.c + 5 * (cloud(c.L, .15, 9, 2) - .5)), rgb(106, 98, 78)); c.lay(inside * .55, rgb(92, 90, 82)); c.lay(inside * .8 * step(-11., -15., c.c + 3 * (cloud(c.L, .2, 11, 2) - .5)), rgb(104, 70, 44)); rim = np.abs(c.LN[:, 0]) > .8; c.lay(.35 * rim, rgb(208, 208, 198)); c.lay(.6 * rim * step(-11, -17, c.c), rgb(112, 78, 52)); c.rough[:] = .85
    v.round([(-a, r - t), (-a, r), (a, r), (a, r - t), (-a, r - t)], put((0, 0, 25.6)), skin, 26, .5); bars = np.linspace(-13.5, 13.5, 7)
    x = a - 4.5; v.rods([w for q in bars for w in (((x, q, 25.6 - (17.6 ** 2 - q * q) ** .5), (x, q, 25.6 + (17.6 ** 2 - q * q) ** .5)), ((x, -(17.6 ** 2 - q * q) ** .5, 25.6 + q), (x, (17.6 ** 2 - q * q) ** .5, 25.6 + q)))], .5, rgb(92, 96, 104))          # a grating a little way in at the one end,
    for s in (1, -1): v.add(lathe([(0, 17.8), (.1, 17.8), (.1, 0)], 20, 0.), rgb(40, 40, 44), put((s * (x - 1.6) if s > 0 else -4., 0, 25.6), None if s > 0 else about('z', 180)), fine=.3)          # and the dark behind it; the other is open
    return v

OLD_STONE, OLD_JOINT, IVY = [rgb(112, 100, 80), rgb(94, 86, 70), rgb(130, 116, 92), rgb(106, 102, 90)], rgb(58, 54, 40), [rgb(88, 102, 40), rgb(112, 124, 52), rgb(64, 78, 32)]
def old_wall(c, seed=0, burnt=0.):
    """A very old wall: rough stones, ivy that has grown over a part of it, thickest along the foot."""
    u, w = face_of(c); masonry(c, u, w, 5., OLD_STONE, OLD_JOINT, seed, .6, .1, .6, .9); k = cloud(np.c_[u, w * .8, c.P[:, 0] * 0], .11, seed + 4, 3) + .12 * step(14., 1., c.z - c.z.min()) - .5 * burnt; leaf = np.floor(cloud(c.P, .8, seed + 6, 2) * 8).astype(int) % 3; c.lay(.85 * step(.6, .67, k + .1 * (cloud(c.P, .7, seed + 7, 2) - .5)), np.array(IVY)[leaf] * (.72 + .56 * cloud(c.P, .55, seed + 11, 2)[:, None])); c.rough[:] = .92
    if burnt: c.lay(burnt * step(.44, .62, cloud(c.P, .05, seed + 8, 3)), rgb(50, 46, 42))

def walk(c, a, burnt=0.):
    """What soldiers walk on: rows of narrow dark slabs across, darker along the battlements."""
    row = np.floor(c.y / 2.3); n = np.floor(c.x / 7. + .5 * (row % 2)); d = np.minimum(c.y / 2.3 - row, 1 - c.y / 2.3 + row) * 2.3; c.lay(c.all, rgb(74, 62, 44) * (1 + .3 * (chance(n, row, 3)[:, None] - .5) + .28 * (cloud(c.P, .09, 2, 3)[:, None] - .5))); c.lay(.75 * step(.5, .2, d), rgb(48, 40, 28)); c.col = c.col * (1 - .35 * step(3.4, .6, a - np.abs(c.x) - 2.4))[:, None]; c.lay(.25 * step(.56, .68, cloud(c.P, .06, 9, 3)), IVY[0]); c.rough[:] = .92
    if burnt: c.lay(burnt * step(.44, .62, cloud(c.P, .05, 8, 3)), rgb(46, 42, 36))

def rampart(part, long, top=36.7, arch=0., state='whole', floor=0.):
    """A wall 59 deep, with battlements along both sides. Soldiers walk between them, 3.95 below `top`: a floor that is higher would hide their legs. arch: how wide the gate through it is. damaged: battlements are gone, holes and soot. ruin: more of it, and its edges have slid down."""
    def make():
        v = Thing(size=1024, side=.74, deep=.38, rim=.08, dusty=.05); v.on(part); a, b = 29.2, long / 2; burnt = {'whole': 0., 'damaged': .5, 'ruin': .75}[state]; g = np.random.default_rng(3); deck = top - 3.95; high = deck - floor
        def wall(c):
            old_wall(c, 1, burnt * .7); kept = c.col, c.rough; flat = c.N[:, 2] > .7; walk(c, a, burnt); c.col = np.where(flat[:, None], c.col, kept[0]); c.rough = np.where(flat, c.rough, kept[1])
        pale = lambda c: (masonry(c, *face_of(c), 3.4, [k * 1.22 for k in OLD_STONE], OLD_JOINT, 7, .6, .1), c.lay(burnt * step(.4, .6, cloud(c.P, .08, 8, 3)), rgb(56, 50, 44)))
        if arch:
            w = arch / 2; r = np.radians(np.linspace(0, 180, 11)); bow = [(w * np.cos(q), floor + high * .3 + min(w, high * .52) * np.sin(q)) for q in r]; v.add(solid([[(x, y, z) for y, z in [(b, floor), (b, deck), (-b, deck), (-b, floor), (-w, floor), *bow[::-1], (w, floor)]] for x in (-a, a)], .4), wall)
            stone_ = lambda c: c.lay(c.all, rgb(146, 138, 112) * (1 + .3 * (cloud(c.P, .3, 2, 2)[:, None] - .5))); mid = [((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, np.degrees(np.arctan2(q[1] - p[1], q[0] - p[0]))) for p, q in zip(bow, bow[1:])]; v.add(block(1.2, 4.6, 2.6, .25), stone_, [put((s * (a + .1), y, z), turned(('x', t))) @ put((0, 0, -2.4)) for y, z, t in mid for s in (1, -1)])
        else: v.add(block(2 * a, long, high, .5), wall, put((0, 0, floor)))
        v.add(block(2.3, long, top - deck + .3, .2), pale, [put((k * (a - 1.1), 0, deck - .3)) for k in (1, -1)], fine=.7); n = round(long / 16.4); gone = {'whole': set(), 'damaged': {(1, 1), (0, 4), (1, 5)}, 'ruin': {(1, 1), (0, 4), (1, 5), (0, 1), (0, 2), (1, 3)}}[state]
        for k in (0, 1):
            for i in range(n):
                y = -b + long * (i + .5) / n; x = (a - 1.2) * (1 if k else -1)
                if (k, i) not in gone: h = 6.9 if not burnt else g.uniform(5., 6.9); v.add(solid([[(s * 1.15, w, z) for w, z in ((-6.3, 0), (6.3, 0), (6.3, h * .55), (4.6, h), (-4.6, h), (-6.3, h * .55))] for s in (1, -1)], .3), pale, put((x, y, top - .1)))
                else: v.add(block(2.2, 11.6, 1.7, .5, .4), pale, put((x, y, top - .1), turned(('x', g.uniform(-4, 4))))); [v.add(stone(*g.uniform(1.4, 3., 2), g.uniform(1., 2.), i * 7 + j + k, 5), OLD_STONE[j % 4] * 1.05, put((x * g.uniform(.7, .88), y + g.uniform(-6, 6), deck), turned(('z', g.uniform(0, 360)))), fine=.7) for j in range(4)]
        for i in range({'whole': 0, 'damaged': 2, 'ruin': 4}[state]):          # where shells have hit
            x, y = g.uniform(-16, 16), (i + .5) * long / {2: 2, 4: 4}[2 if state == 'damaged' else 4] - b; v.soot.append((x, y, deck, g.uniform(9, 13))); [v.add(stone(*g.uniform(1.8, 3.6, 2), g.uniform(1.2, 2.6), i * 11 + j, 6), OLD_STONE[j % 4] * .85, put((x + g.uniform(-7, 7), y + g.uniform(-7, 7), deck - .4), turned(('z', g.uniform(0, 360)))), fine=.7) for j in range(6)]
        return v
    return make

def collapsed(long, high=17.):
    """One long heap of broken stones, higher along its rim and at one end, where a stump of the wall still stands."""
    def make():
        v = Thing(size=1024, side=.66, deep=.36, rim=.05); v.on('body'); v.without = ['solid']; g = np.random.default_rng(8); b = long / 2; xs, ys = np.linspace(-31, 31, 9), np.linspace(-b, b, 15); tones = [OLD_STONE[0], OLD_STONE[2] * 1.1, rgb(130, 100, 74), rgb(142, 136, 124), OLD_STONE[1] * .8]; net = []
        for i, y in enumerate(ys): net.append([(x + g.uniform(-2, 2), y + g.uniform(-2, 2), -.6 if i in (0, 14) or j in (0, 8) else high * (.34 + .3 * (j in (1, 7)) + .5 * np.exp(-((y + b * .62) / 13) ** 2)) * g.uniform(.55, 1.15)) for j, x in enumerate(xs)])
        def heap_(c): masonry(c, c.x + .6 * c.z, c.y + .5 * c.z, 3.1, tones, OLD_JOINT * .55, 3, .75, .12, .4); c.lay(.65 * step(.44, .62, cloud(c.P, .07, 9, 3)), rgb(52, 47, 42)); c.lay(.5 * step(.58, .7, cloud(c.P, .09, 15, 3)), IVY[0])
        v.add(soft(net), heap_); v.hull([(-26, 0), (26, 0), (24, high * .6), (12, high * 1.), (0, high * .8), (-14, high * 1.45), (-26, high)], (-b, -b + 8), lambda c: old_wall(c, 2, .6), .4)
        for k in range(5): rock = solid([[(x, y, z) for x, y in ((1, .7), (-1, .8), (-.9, -.7), (1, -.6))] for z in (-.5, .5)], .12); v.add(rock, tones[k], [put((x, y, high * (.12 + .5 * max(0, 1 - abs(x) / 32))), turned(('x', g.uniform(-30, 30)), ('y', g.uniform(-30, 30)), ('z', g.uniform(0, 180)))) @ np.diag([*(g.uniform(1.6, 3.8) * V(1, 1, .8)), 1]) for x, y in zip(g.uniform(-33, 33, 11), g.uniform(-b, b, 11))], fine=3.)
        return v
    return make

def strewn(a, b, floor):
    """What falls from a gate: hewn stones of all sizes in two low heaps, one on each side of the way through."""
    def make():
        v = Thing(size=512, side=.68, deep=.4, rim=.06); v.on('body'); v.without = ['solid']; g = np.random.default_rng(4)
        for k in range(6):
            places = [(s * a * .3 + g.normal(0, a * .3), g.choice((-1, 1)) * b * .55 + g.normal(0, b * .2)) for s in (1, -1) for _ in range(5)]; v.add(solid([[(x, y, z) for x, y in ((1, .7), (-1, .8), (-.9, -.7), (1, -.6))] for z in (-.5, .5)], .12), OLD_STONE[k % 4] * g.uniform(.85, 1.25), [put((float(np.clip(x, -a, a)), float(np.clip(y, -b, b)), floor + .8), turned(('x', g.uniform(-24, 24)), ('y', g.uniform(-24, 24)), ('z', g.uniform(0, 180)))) @ np.diag([*(g.uniform(1.6, 4.4) * V(1, 1, .8)), 1]) for x, y in places], fine=3.)
        return v
    return make

ALL = {'pmdrnpipe': drain,
       'pmwallstn6': garden('PMWALLSTN6', SANDSTONE, SAND_JOINT), 'pmwallstn6_d': garden('PMWALLSTN6_D', SANDSTONE, SAND_JOINT, hurt=True), 'pmwallstn6_c': corner('PMWALLSTN6_C'), 'pmwallstn6_cd': corner('PMWALLSTN6_CD', True), 'pmwallstn6_a': gateway('PMWALLSTN6_A'), 'pmwallbrk2_r': fallen('PMWALLBRK2_R', SANDSTONE),
       'pmwallstn2': garden('PMWALLSTN2', REDSTONE, RED_JOINT, wide=1.5, high=10., seed=2), 'pmwallstn2_d': garden('PMWALLSTN2_D', REDSTONE, RED_JOINT, wide=1.5, high=10., seed=2, hurt=True),
       'pmwalarcd2': ruin_of_clay('PMWALARCD2', [(-18, 29.5), (-14.5, 29), (-8.5, 16), (-2, 18.5), (3, 21), (6.5, 17), (9, 15.5), (13, 19), (18, 25)], 2), 'pmwalarcd3': ruin_of_clay('PMWALARCD3', [(-17.8, 30), (-15, 31), (-10.5, 30), (-6.5, 21.5), (0, 20.5), (7, 23.5), (12, 25.5), (18, 24)], 3),
       'pmwalarcd4': ruin_of_clay('PMWALARCD4', [(-19, 7), (-16, 9), (-11, 9.5), (-4, 13), (2, 15), (8, 22), (13, 29), (16.8, 29.5)], 4), 'pmwalarcd5': ruin_of_clay('PMWALARCD5', [(-19, 30), (-15, 31.5), (-11, 28.5), (-5, 20), (0, 11.5), (5, 10), (11, 8), (16.8, 2.5)], 5),
       **{f'cmwalakml{n}{end}': rampart(f'CMWALAKML{n}{end}'.upper(), long, top, arch, state, floor) for n, long, top, arch, floor in ((1, 113.5, 36.7, 0, 0.), (2, 64.4, 3.9, 30., -32.8), (3, 84.4, 3.9, 62., -32.8)) for end, state in (('', 'whole'), ('_d', 'damaged'), ('_e', 'ruin'))}, 'cmwalakml1_r': collapsed(112), 'cmwalakml2_r': strewn(33, 27, -32.)}
