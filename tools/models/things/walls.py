# Walls of stone: low garden walls with their corners and arches, what stands of large walls of clay, pipes of concrete, and the walls of a fortress on which soldiers walk. Each as it was built, hit, and fallen.
from things.things import *

SANDSTONE, SAND_JOINT = [rgb(176, 160, 124), rgb(160, 146, 112), rgb(188, 172, 138), rgb(150, 138, 108)], rgb(104, 92, 68)
REDSTONE, RED_JOINT = [rgb(140, 78, 60), rgb(122, 66, 54), rgb(158, 96, 74), rgb(112, 74, 62)], rgb(148, 136, 124)

def face_of(c):
    """Along a wall and up it, whichever way it looks."""
    k = np.abs(c.N).argmax(1); return np.where(k == 0, c.y, c.x), np.where(k == 2, c.y + 40, c.z)

def set_stones(colours, joint, size=3., seed=0, burnt=0.):
    def skin(c):
        masonry(c, *face_of(c), size, colours, joint, seed); c.lay(.4 * step(1.6, 0., c.z + 1.4 * (cloud(c.P, .5, 4, 2) - .5)), joint * .8)
        if burnt: c.lay(burnt * step(.42, .66, cloud(c.P, .16, seed + 9, 3)), rgb(58, 50, 42))
    return skin

def rubble(v, a, b, h, colours, n, seed=1, mound=True, places=None, k=1.):
    """A heap of stones, half as long and wide as a and b: a low mound of small ones with larger ones on it."""
    g = np.random.default_rng(seed)
    if mound: v.add(boulder(a * .92, b * .92, h * .72, seed, top=.34, belt=.12, sides=9, deep=.4), lambda c: masonry(c, c.x, c.y, 1.9, [k * .8 for k in colours], colours[0] * .36, seed, 1., .16), fine=.8)
    for i in range(n):
        w = i * 2.39996; r = ((i + .5) / n) ** .5; x, y = (np.cos(w) * r * a * .88, np.sin(w) * r * b * .88) if places is None else places[i]; s = k * g.uniform(1., 2.1); tone = colours[i % len(colours)] * g.uniform(.8, 1.1)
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

CLAY_WALL, CLAY_BRICKS, CLAY_JOINT, CLAY_CORE, CLAY_DAMP = rgb(214, 190, 128), [rgb(190, 148, 94), rgb(176, 132, 82), rgb(202, 162, 104), rgb(166, 126, 82)], rgb(112, 84, 54), rgb(212, 184, 128), rgb(142, 102, 62)
def ruin_of_clay(part, top, seed):
    """What stands of a large wall of clay: worn plaster, stained and cracked, which has come off along the break and in a few places beside it, so that one sees the bricks; a thick, rounded, ragged edge with loose bricks on it. top: that edge, (x, z) from left to right."""
    def make():
        v = Thing(size=512, side=.84, deep=.46, rim=.1, dusty=.12, bright=.77); v.on(part); edge_ = np.array(top, float); g = np.random.default_rng(seed); way_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(edge_, axis=0), axis=1))]; n = round(way_[-1] / 1.5); t = np.linspace(0, way_[-1], n + 1); t[1:-1] += g.uniform(-.45, .45, n - 1); xs, hs = np.interp(t, way_, edge_[:, 0]), np.interp(t, way_, edge_[:, 1]); course = 1.7
        hs = np.minimum(.45 * hs + .55 * np.round(hs / course + g.uniform(-.25, .25, n + 1)) * course + g.uniform(-.35, .25, n + 1), hs + .35); net = []          # it has broken brick by brick
        for i, (x, h) in enumerate(zip(xs, hs)):
            end = i in (0, n); d = min(2.4, .45 * h); k = g.uniform(-.3, .3, 9) * (not end); up = [(2.8, -.3), (2.75, .3 * h), (2.7 + .3 * k[0], .62 * h), (2.62 + .5 * k[1], h - d), (2.25 + .8 * k[2], h - .75), (1.2, h - .05 + k[3]), (0, h + k[4]), (-1.1, h - .05 + k[5]), (-2. + .8 * k[6], h - .75), (-2.35 + .5 * k[7], h - d), (-2.45 + .3 * k[8], .62 * h), (-2.5, .3 * h), (-2.55, -.3)]; net.append([(x + .25 * k[j % 9] * (0 < j < 12), y, z) for j, (y, z) in enumerate(up)])
        line = np.c_[xs, hs]; cracks = []
        for x0 in g.permutation([-12.5, -7., -1., 5., 11.])[:3]:          # each crack begins in the broken edge, goes down in jags and forks once
            z0 = np.interp(x0, xs, hs); far = z0 * g.uniform(.45, .8); lean = g.uniform(-.5, .5); p = [V(x0, z0)]
            while z0 - p[-1][1] < far: p.append(p[-1] + V(lean * 2 + g.choice((-1, 1)) * g.uniform(.3, 1.5), -g.uniform(1.2, 2.6)))
            cracks += [(a, b, .3 * (1 - i / len(p)) + .1) for i, (a, b) in enumerate(zip(p, p[1:]))]; q = p[len(p) // 2]
            for i in range(3): r = q + V((1 if lean < 0 else -1) * g.uniform(1., 1.9), -g.uniform(.3, 1.5)); cracks.append((q, r, .2 - .04 * i)); q = r
        def off(P, a, b): s = np.clip((P - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)[:, None]; return np.linalg.norm(P - a - s * (b - a), axis=1)
        def skin(c):
            P = np.c_[c.x, c.z]; face_ = step(.75, .5, c.N[:, 2]) * (np.abs(c.y) > 1.5); way = np.min([off(P, a, b) for a, b in zip(line, line[1:])], 0); side = 20
            c.lay(c.all, CLAY_WALL * (1 + .3 * (cloud(c.P * V(1, 1, .7), .13, seed + side, 3)[:, None] - .5))); c.lay(.45 * step(.48, .7, cloud(c.P * V(1, 1, .22), .42, seed + 2 + side, 3)), rgb(168, 130, 80)); c.lay(.6 * step(.54, .66, cloud(c.P * V(.7, 1, 1.5), .2, seed + 23 + side, 3)), rgb(150, 110, 68)); c.lay(.3 * step(.55, .7, cloud(c.P, .16, seed + 31 + side, 3)), rgb(206, 200, 158))
            wet = c.z - 4.2 - 7 * (cloud(c.P, .17, seed + 3 + side, 3) - .5); c.lay(.85 * step(1.2, -1.2, wet), CLAY_DAMP * (1 + .6 * (cloud(c.P, .35, seed + 6, 2)[:, None] - .5)))
            gone = np.maximum(3.1 - way + 5.5 * (cloud(c.P, .24, seed + 4 + side, 3) - .5), 13 * (cloud(c.P * V(.8, 1, 1.2), .15, seed + 8 + side, 3) - .665)); bare = step(-.15, .2, gone); row = np.floor(c.z / course); u = c.x / 3.3 + .5 * (row % 2) + .2 * (chance(row, seed) - .5); d = np.minimum(np.minimum(u % 1, 1 - u % 1) * 3.3, np.minimum(c.z / course % 1, 1 - c.z / course % 1) * course)
            tone = np.array(CLAY_BRICKS)[(chance(np.floor(u), row, seed) * 4).astype(int) % 4] * (1 + .22 * (chance(np.floor(u), row, seed + 4)[:, None] - .5) + .3 * (cloud(c.P, .5, 5, 2)[:, None] - .5)); tone = mix(tone, CLAY_JOINT, .42 * step(.34, .1, d)); c.lay(bare * face_, tone)
            c.lay(.4 * face_ * band(0., .7, gone, .25) * (.5 + .5 * cloud(c.P, .5, 9, 2)), rgb(84, 62, 42)); c.lay(.25 * face_ * band(-.9, -.1, gone, .3), rgb(232, 214, 160))          # below the plaster's edge it is dark, and that edge itself is pale
            for a, b, r in cracks: c.lay(.62 * face_ * step(r + .16, r - .1, off(P, a, b) + .3 * (cloud(c.P, .7, 14, 2) - .5)), rgb(84, 60, 40))
            core = CLAY_CORE * (1 + .5 * (cloud(c.P, .3, seed + 12, 3)[:, None] - .5)); c.lay(1 - face_, core); c.lay(.6 * (1 - face_) * step(.5, .66, cloud(c.P, .28, seed + 15, 3)), rgb(176, 116, 62)); s = (c.x + .5 * c.z) / 2.4; c.lay(.45 * (1 - face_) * step(.3, .1, np.minimum(s % 1, 1 - s % 1) * 2.4), rgb(128, 92, 58)); c.rough[:] = .95; c.lies -= .85
        v.add(soft(net), skin)
        for end in (0, -1): at = np.array(net[end]); v.add([face(at if end else at[::-1], V(-1. if end == 0 else 1., 0, 0))], skin)
        for i in range(3): x = g.uniform(xs[0] + 2, xs[-1] - 2); z = np.interp(x, xs, hs); tilt = np.degrees(np.arctan2(np.interp(x + 1, xs, hs) - np.interp(x - 1, xs, hs), 2)); v.add(block(3.3, 2.3, 1.6, .45, .15), mix(CLAY_BRICKS[i], CLAY_CORE, .55), put((x, g.uniform(-.9, .9), min(z - .8, edge_[:, 1].max() - 1.5)), turned(('y', -tilt + g.uniform(-9, 9)), ('z', g.uniform(-14, 14)))), fine=.8)
        for i in range(7): w = g.uniform(.8, 1.35); v.add(stone(w * 1.3, w, w * .8, seed * 9 + i, 6), [CLAY_CORE * .84, *CLAY_BRICKS][i % 4], put((g.uniform(-15, 14), g.choice((-1, 1)) * g.uniform(2.5, 2.9), -.2), turned(('z', g.uniform(0, 180)))), fine=.7)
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
def rough_wall(c, seed=0, burnt=0., tone=.64):
    """Pale rough stones of all sizes, laid flat, with dark gaps between them"""
    u, w = face_of(c); masonry(c, u + 1.6 * (cloud(c.P, .35, seed, 2) - .5), w + 1.3 * (cloud(c.P, .5, seed + 1, 2) - .5), 4.1, [mix(k * V(1.58, 1.62, 1.72), rgb(162, 156, 152), .4) for k in OLD_STONE], OLD_JOINT * .62, seed, .5, .13, .5, .95); c.col = c.col * (tone * (.72 + .56 * cloud(c.P, .9, seed + 3, 2)))[:, None]; c.col = c.col * (1 - .45 * step(.5, .66, cloud(c.P, .15, seed + 9, 3)))[:, None]; c.lay(.5 * step(.58, .68, cloud(np.c_[u, w * .8, c.P[:, 0] * 0], .11, seed + 4, 3)), IVY[0]); c.rough[:] = .92
    if burnt: c.lay(burnt * step(.46, .62, cloud(c.P, .08, seed + 8, 3)), rgb(44, 40, 36))

def skyward(sheets, lean=.6):
    """Upright faces that take the light as if they leaned back a little: with a low sun behind it a wall of ours is darker than one of the game's, and on other maps it is not."""
    for sh in sheets: up = np.abs(sh.normal[:, 2]) < .5; sh.normal = np.where(up[:, None], unit(sh.normal + V(0, 0, lean)), sh.normal)
    return sheets

def old_wall(c, seed=0, burnt=0., size=5.):
    """A very old wall: rough stones, ivy that has grown over a part of it, thickest along the foot."""
    u, w = face_of(c); masonry(c, u + 1.2 * (cloud(c.P, .35, seed + 21, 2) - .5), w + (cloud(c.P, .5, seed + 22, 2) - .5), size, [k * V(.66, .7, .62) for k in OLD_STONE], OLD_JOINT * .35, seed, .55, .14, .9, 1.); c.col = c.col * (1 - .4 * step(.5, .64, cloud(c.P, .2, seed + 9, 3)))[:, None]; k = .035 + cloud(np.c_[u, w * .8, c.P[:, 0] * 0], .11, seed + 4, 3) + .12 * step(14., 1., c.z - c.z.min()) - .5 * burnt; leaf = np.floor(cloud(c.P, .8, seed + 6, 2) * 8).astype(int) % 3; c.lay(.85 * step(.6, .67, k + .1 * (cloud(c.P, .7, seed + 7, 2) - .5)), np.array(IVY)[leaf] * (.4 + .62 * cloud(c.P, .55, seed + 11, 2)[:, None])); c.rough[:] = .92
    if burnt: c.lay(burnt * step(.44, .62, cloud(c.P, .05, seed + 8, 3)), rgb(50, 46, 42))

def walk(c, a, burnt=0.):
    """What soldiers walk on: rows of narrow dark slabs across, darker along the battlements."""
    row = np.floor(c.y / 2.3); n = np.floor(c.x / 7. + .5 * (row % 2)); d = np.minimum(c.y / 2.3 - row, 1 - c.y / 2.3 + row) * 2.3; c.lay(c.all, rgb(74, 62, 44) * (1 + .3 * (chance(n, row, 3)[:, None] - .5) + .28 * (cloud(c.P, .09, 2, 3)[:, None] - .5))); c.lay(.75 * step(.5, .2, d), rgb(48, 40, 28)); c.col = c.col * (1 - .35 * step(3.4, .6, a - np.abs(c.x) - 2.4))[:, None]; c.lay(.25 * step(.56, .68, cloud(c.P, .06, 9, 3)), IVY[0]); c.rough[:] = .92
    if burnt: c.lay(burnt * step(.44, .62, cloud(c.P, .05, 8, 3)), rgb(46, 42, 36))

def squared(c, burnt=0., seed=7):
    """The battlements of the fortress: even courses of pale squared stones, no two alike, dark joints between them, bleached on top."""
    u, w = face_of(c); high, long = 1.95, 4.2; row = np.floor(w / high); k = u / long + .5 * (row % 2) + .3 * (chance(row, 0 * row, seed) - .5); d = np.minimum(np.minimum(k % 1, 1 - k % 1) * long, np.minimum(w / high % 1, 1 - w / high % 1) * high); up = c.N[:, 2] > .7
    c.lay(c.all, np.array([rgb(188, 176, 146), rgb(168, 158, 134), rgb(202, 190, 160), rgb(150, 142, 118)])[(chance(np.floor(k), row, seed + 1) * 4).astype(int) % 4] * (1 + .3 * (cloud(c.P, .6, seed, 3)[:, None] - .5))); c.lay(.3 * step(.5, .7, cloud(c.P, .2, seed + 3, 3)), rgb(104, 106, 74)); c.lay(.75 * ~up * step(.34, .14, d), rgb(74, 70, 54)); c.lay(.5 * up, rgb(206, 196, 168)); c.rough[:] = .92
    c.lay(burnt * step(.4, .6, cloud(c.P, .08, 8, 3)), rgb(56, 50, 44))

def rampart(part, long, top=36.7, arch=0., state='whole', floor=0., crown=None):
    """A wall 59 deep, with battlements along both sides. Soldiers walk between them, 3.95 below `top`: a floor that is higher would hide their legs. arch: how wide the gate through it is. crown: the paint of its battlements (`squared` for the fortress, whose walk is paler too). damaged: battlements are gone, holes and soot. ruin: more of it, and its edges have slid down."""
    def make():
        v = Thing(size=1024, side=.74, deep=.38, rim=.08, dusty=.05); v.on(part); a, b = 29.2, long / 2; burnt = {'whole': 0., 'damaged': .5, 'ruin': .75}[state]; g = np.random.default_rng(3); deck = top - 3.95; high = deck - floor
        def wall(c):
            flat = c.N[:, 2] > .7; end = ~flat & (np.abs(c.N[:, 1]) > np.abs(c.N[:, 0])); coat = np.zeros_like(c.col)
            for on, paint in ((~flat & ~end, lambda: old_wall(c, 1, burnt * .7, 4.2)), (end, lambda: rough_wall(c, 4, burnt * .7)), (flat, lambda: walk(c, a, burnt))): paint(); coat[on] = c.col[on]          # rubble at its ends, as the towers have it; along its sides ivy
            if crown: coat = mix(coat, rgb(72, 68, 44) * (.5 + .9 * cloud(c.P * V(1, .2, 1), .5, 31, 2)[:, None]), .3 * flat); coat = mix(coat, rgb(158, 150, 110), .18 * flat * np.exp(-((np.abs(c.x) - 8.) / 2.4) ** 2) * (.5 + .8 * cloud(c.P * V(1, .1, 1), .6, 33, 2)))          # two pale tracks where men have walked
            c.col = coat; c.lies -= 1. * ~flat + flat * (.86 - .4 * (cloud(c.P, .09, 71, 2) - .5))
        pale = (lambda c: crown(c, burnt)) if crown else lambda c: (masonry(c, *face_of(c), 3.4, [k * 1.22 for k in OLD_STONE], OLD_JOINT, 7, .6, .1), c.lay(burnt * step(.4, .6, cloud(c.P, .08, 8, 3)), rgb(56, 50, 44)))
        if arch:
            w = arch / 2; r = np.radians(np.linspace(0, 180, 11)); bow = [(w * np.cos(q), floor + high * .3 + min(w, high * .52) * np.sin(q)) for q in r]; v.add(skyward(solid([[(x, y, z) for y, z in [(b, floor), (b, deck), (-b, deck), (-b, floor), (-w, floor), *bow[::-1], (w, floor)]] for x in (-a, a)], .4)), wall)
            stone_ = lambda c: c.lay(c.all, rgb(146, 138, 112) * (1 + .3 * (cloud(c.P, .3, 2, 2)[:, None] - .5))); mid = [((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, np.degrees(np.arctan2(q[1] - p[1], q[0] - p[0]))) for p, q in zip(bow, bow[1:])]; v.add(block(1.2, 4.6, 2.6, .25), stone_, [put((s * (a + .1), y, z), turned(('x', t))) @ put((0, 0, -2.4)) for y, z, t in mid for s in (1, -1)])
        else: v.add(skyward(block(2 * a, long, high, .5)), wall, put((0, 0, floor)))
        v.add(block(2.3, long, top - deck + .3, .2), pale, [put((k * (a - 1.1), 0, deck - .3)) for k in (1, -1)], fine=.7); n = round(long / 16.4); gone = {'whole': set(), 'damaged': {(1, 1), (0, 4), (1, 5)}, 'ruin': {(1, 1), (0, 4), (1, 5), (0, 1), (0, 2), (1, 3)}}[state]
        for k in (0, 1):
            for i in range(n):
                y = -b + long * (i + .5) / n; x = (a - 1.2) * (1 if k else -1)
                if (k, i) not in gone: h = 6.9 if not burnt else g.uniform(5., 6.9); form = ((-6.3, 0), (6.3, 0), (4.3, h), (-4.3, h)) if crown else ((-6.3, 0), (6.3, 0), (6.3, h * .55), (4.6, h), (-4.6, h), (-6.3, h * .55)); body = solid([[(s * 1.15, w, z) for w, z in form] for s in (1, -1)], .3); v.add(skyward(body, .5) if crown else body, pale, put((x, y, top - .1)))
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

MARBLE, FIELD, FIELD_JOINT, PURPLE, PURPLE_JOINT, MOSS_ = rgb(206, 206, 204), [rgb(158, 128, 104), rgb(142, 120, 106), rgb(170, 142, 116), rgb(134, 108, 90)], rgb(50, 42, 36), [rgb(116, 56, 56), rgb(98, 46, 50), rgb(130, 68, 64), rgb(108, 60, 62)], rgb(176, 150, 138), [rgb(52, 82, 38), rgb(70, 104, 48), rgb(40, 62, 32)]
SMOOTH = dict(size=512, side=.92, deep=.5, rim=.03, bright=1.08)

def marble(high, hurt=False, big=1.72, seed=1):
    """Square blocks of pale stone below a moulding of dark grooves; hurt: some blocks are gone, and it is sooty."""
    def skin(c):
        u, w = face_of(c); row, n = np.floor(w / big), np.floor(u / big); c.lay(c.all, MARBLE * (1 + .12 * (chance(n, row, seed)[:, None] - .5) + .14 * (cloud(c.P, .4, seed, 3)[:, None] - .5))); d = np.minimum(np.abs(u / big - np.round(u / big)), np.abs(w / big - np.round(w / big))) * big; up = np.abs(c.N[:, 2]) > .7; c.lay(.5 * step(.16, .05, d) * ~up * (w < high - 2.), rgb(112, 110, 108))
        for z, t in ((high - 1.9, .22), (high - 1.25, .13), (high - .75, .2)): c.lay(.75 * step(t + .08, t - .05, np.abs(w - z)) * ~up, rgb(66, 64, 66))
        c.lay(.45 * step(2.2, .1, w + 1.6 * (cloud(c.P, .5, 4, 2) - .5)) * ~up, rgb(132, 126, 112)); c.lay(.35 * step(.5, .7, cloud(np.c_[u * 1.2, w * .12, u * 0], 1., 8, 2)) * ~up, rgb(140, 138, 134)); c.rough[:] = .8
        if hurt: c.lay(.8 * (chance(n, row, 6.) > .8) * ~up * (w < high - 2.), rgb(78, 74, 72)); c.lay(.5 * step(.45, .66, cloud(c.P, .16, seed + 9, 3)), rgb(66, 60, 56))
    return skin

IN_SNOW = ['PMWALLSTN3', 'PMWALLSTN4', 'PMWALLSTN5', 'PMWALLBRK1', 'PMWALLBRK2', 'PMWALLBRK3']          # of these the game has another form under snow, of the last three also when they are hit

def straight(part, long, wide, high, paint, hurt=False, cap=None, extra=None, mid=None, **look):
    """A straight wall with no more to it than its stones: whole, or broken down to a third in its middle with the stones before it. cap: paint of the flat stones on it. extra: what hangs on it. mid: where its middle lies along it."""
    def make():
        v = Thing(**(SMOOTH | look)); v.on('body'); v.without = ['solid']; v.replaces = [part.lower()] + ([part.lower() + 's'] if part[:10] in IN_SNOW[3:] else []) if hurt else [part.lower()] + ([part.lower() + '_s'] if part in IN_SNOW else []); a = long / 2; body, over = paint(hurt), cap(hurt) if cap else paint(hurt); o = (mid or 0.); M = put((o, 0, 0)); low = high - (.95 if cap else 0.)
        if not hurt:
            v.add(block(long, wide - .3 * bool(cap), low, .12), body, M)
            if cap: v.add(block(long, wide, 1.05, .2), over, put((o, 0, high - 1.05)))
        else:
            g = np.random.default_rng(sum(map(ord, part)) % 97); top, x = [(-a, low)], -a + g.uniform(2, 5)          # some stones are off its top, in two or three places, nowhere down to half
            while x < a - 6: w = g.uniform(3, 6.5); d = high * g.uniform(.12, .3); top += [(x, low), (x + .7, low - d), (x + w * .5, low - d * g.uniform(.8, 1.1)), (x + w - .8, low - d * .55), (x + w, low)]; x += w + g.uniform(3, 9)
            top.append((a, low)); v.hull([(o + x, z) for x, z in [(-a, 0), *top, (a, 0)]], (wide - .3 * bool(cap)) / 2, body, .15)
            whole_ = [(p[0], q[0]) for p, q in zip(top, top[1:]) if q[0] - p[0] > 1.5 and min(p[1], q[1]) > low - .01]
            if cap: [v.add(block(q - p, wide, 1.05, .2), over, put((o + (p + q) / 2, 0, high - 1.05))) for p, q in whole_]
            low_at = [p[0] for p in top if p[1] < low - .5][1::3]; rubble(v, 0, 0, 0, TONES[part[:10]], 3 * len(low_at), 3 + len(part), False, [(o + x + g.uniform(-1.5, 1.5), s * g.uniform(1.5, 2.6)) for x in low_at for s in (-1, 1, 1)], .62)
        if extra: extra(v, hurt)
        return v
    return make

def gap_piece(part, high=8.6, paint=None, hurt=False):
    """The piece for a gap in a wall: whole at both ends, in its middle only a little more than half as high, in steps of its stones, with a few of them before it."""
    def make():
        v = Thing(**(SMOOTH | {})); v.on('body'); v.without = ['solid']; a = 18.8; top = [(-a, high), (-12., high), (-11.1, 6.8), (-6., 6.7), (-5.5, 5.3 - .9 * hurt), (1.5, 5.2 - 1.2 * hurt), (8.6, 5.2), (11., 6.8), (13.8, high - .1), (a, high)]; v.hull([(-a, 0), *top, (a, 0)], .45, paint(hurt), .1); rubble(v, 0, 0, 0, TONES[part[:10]], 4 + 3 * hurt, 7, False, [(-2., 1.9), (3.4, -1.8), (6.5, 2.1), (-7., -1.9), (1., 2.9), (-4., 2.4), (4., 2.8)], .7); return v
    return make

def column():
    """The square pillar between two pieces of the marble wall."""
    def make(hurt):
        v = Thing(**(SMOOTH | dict(size=256))); v.on('body'); v.without = ['solid']; v.replaces = ['pmwalstn1e_d'] if hurt else ['pmwalstn1e', 'pmwalstn1e_s']; skin = marble(11.5, hurt, 1.64, 3); M = put((-.25, 0, 0))
        v.add(block(3.0, 3.1, 9.3, .12), skin, M); v.add(block(3.3, 3.4, 2.3, .16), skin, put((-.25, 0, 9.2)) if not hurt else put((-.1, .1, 8.9), turned(('y', 7), ('z', 9)))); v.add(block(3.3, 3.4, 1.2, .16), skin, M); hurt and rubble(v, 0, 0, 0, TONES['PMWALSTN1E'], 4, 3, False, [(-2.6, 1.5), (1.9, -2.1), (2.4, 1.1), (-1.5, -2.7)]); return v
    return lambda: make(False), lambda: make(True)

def grown(hurt):
    """Plaster over a wall of cement, stained, with ivy along its top and its foot that hangs down in places."""
    def skin(c):
        u, w = face_of(c); c.lay(c.all, rgb(134, 124, 130) * (1 + .3 * (cloud(c.P * V(.5, 1, 1), .22, 3, 3)[:, None] - .5))); c.lay(.5 * step(.52, .7, cloud(np.c_[u, w * .16, u * 0], .5, 5, 3)), rgb(92, 84, 88)); hang = 1.5 + 2.6 * step(.58, .74, cloud(np.c_[u, u * 0, u * 0], .17, 9, 2)); leaf = np.array(MOSS_)[np.floor(cloud(c.P, .9, 6, 2) * 8).astype(int) % 3] * (.66 + .7 * cloud(c.P, .8, 11, 2)[:, None])
        on = np.maximum(step(-.35, .25, w - 8.6 + hang + 1.4 * (cloud(c.P, .6, 7, 3) - .5)), step(.4, -.3, w - 1.7 + 1.8 * (cloud(c.P, .5, 17, 3) - .5))); c.lay(.95 * np.maximum(on, np.abs(c.N[:, 2]) > .7), leaf); c.rough[:] = .95
        if hurt: c.lay(.55 * step(.42, .62, cloud(c.P, .14, 19, 3)), rgb(54, 48, 44))
    return skin
TONES = dict(PMWALLSTN1=[MARBLE, MARBLE * .86], PMWALSTN1E=[MARBLE, MARBLE * .86], PMWALLSTN3=FIELD, PMWALLSTN4=PURPLE, PMWALLSTN5=[rgb(134, 124, 130), rgb(112, 104, 108)], PMWALLBRK1=[rgb(178, 112, 66)], PMWALLBRK2=[rgb(160, 132, 100)], PMWALLBRK3=[rgb(150, 110, 92)], PMWALLBRK4=[rgb(132, 134, 124)], PMWALLBRK5=[rgb(132, 134, 124)])
fieldstone = lambda hurt: set_stones(FIELD, FIELD_JOINT, 3.6, 11, .5 * hurt); crazy = lambda hurt: set_stones(PURPLE, PURPLE_JOINT, 3.3, 12, .5 * hurt); pink = lambda hurt: lambda c: (c.lay(c.all, rgb(186, 132, 120) * (1 + .5 * (cloud(c.P, .5, 3, 3)[:, None] - .5))), c.lay(.45 * hurt * step(.45, .65, cloud(c.P, .15, 5, 3)), rgb(66, 50, 48)))

def rings(v, hurt):
    """Two small plates with a ring on the marble wall, on both its sides."""
    for x in (-5.4, 4.3):
        for s in (1, -1): v.add(block(1.9, .34, 2.2, .1), rgb(168, 166, 164), put((x, s * .42 - .1, 5.9))); hurt or v.tube([(x + 1.1 * np.cos(w), s * .72 - .1, 5.4 + 1.2 * np.sin(w)) for w in np.linspace(np.pi, 2 * np.pi, 6)], .2, rgb(104, 102, 102), 4)

def brickwork(tones, joint, size, seed, gap=.13, rough=.2):
    """Courses of bricks, no two alike."""
    def paint(hurt):
        def skin(c):
            u, w = face_of(c); row = np.floor(w / size[1]); t = u / size[0] + .5 * (row % 2) + .18 * (chance(row, seed) - .5); n = np.floor(t); d = np.minimum(np.minimum(t - n, 1 - t + n) * size[0], np.minimum(w / size[1] - row, 1 - w / size[1] + row) * size[1]); c.lay(c.all, np.array(tones)[(chance(n, row, seed) * len(tones)).astype(int) % len(tones)] * (1 + rough * (chance(n, row, seed + 4)[:, None] - .5) + .3 * (cloud(c.P, .6, seed, 3)[:, None] - .5)))
            c.lay(.75 * step(gap * 1.7, gap * .4, d), joint); c.lay(.4 * step(1.9, .1, w + 1.4 * (cloud(c.P, .5, 4, 2) - .5)) * (c.N[:, 2] < .7), rgb(92, 90, 50)); c.rough[:] = .92
            if hurt: c.lay(.55 * step(.43, .64, cloud(c.P, .15, seed + 9, 3)), rgb(52, 46, 42))
        return skin
    return paint
BRICK = {'1': (30., 1., 10., None, brickwork([rgb(184, 118, 70), rgb(172, 106, 62), rgb(194, 130, 82)], rgb(112, 68, 40), (3.3, 1.66), 2)), '2': (26.3, 1.3, 10.6, None, brickwork([rgb(168, 140, 108), rgb(150, 122, 94), rgb(182, 156, 122), rgb(140, 112, 84)], rgb(74, 58, 44), (3.1, 1.5), 5, .17)), '3': (30., 2.1, 10., None, brickwork([rgb(150, 108, 92), rgb(132, 92, 84), rgb(164, 128, 100), rgb(120, 88, 84), rgb(170, 138, 88)], rgb(76, 62, 52), (3., 1.1), 7)),
         '4': (37.6, .9, 8.6, None, brickwork([rgb(138, 142, 130), rgb(122, 126, 118), rgb(150, 152, 138)], rgb(74, 78, 72), (3.4, 1.4), 8)), '5': (37.6, .9, 8.6, None, brickwork([rgb(138, 142, 130), rgb(122, 126, 118), rgb(150, 152, 138)], rgb(74, 78, 72), (3.4, 1.4), 9))}

def tower(part, sides, state='whole', walk_=rgb(106, 86, 50), corner=False, ends=(28.6, 25.6), mid=(0., 0.)):
    """What stands where walls of the fortress meet: a block as high as they are, with ivy on its corners; one walks over it on old planks. sides: (0 for x or 1 for y, 1 or -1), where it has battlements, and below them a green door in an arch, which nobody opens. corner: it stands where two walls meet, and its poles hang otherwise. The flags at its corners are the game's, as long as they stand."""
    def make():
        v = Thing(size=1024, side=.74, deep=.38, rim=.08, dusty=.05); v.on('body'); v.without = ['solid']; hurt = state != 'whole'; burnt = {'whole': 0., 'damaged': .5, 'ruin': .75}[state]; v.keep = [f'HOUSECOLOR{n}' for n in (183, 184, 185, *range(189, 198))]          # those that it has: in each state the game hangs them where its poles lean
        (a, b), (mx, my), g = ends, mid, np.random.default_rng(5); deck = 32.9
        def planks_(c, flat):
            u = c.x / 2.9; n = np.floor(u); tone = chance(n, 0 * n, 3)[:, None]; c.lay(flat * 1., walk_ * (.76 + .44 * tone + .4 * (cloud(np.c_[c.x * 1.4, c.y * .12, c.x * 0], 1., 4, 2)[:, None] - .5))); c.lay(flat * .85 * step(.34, .12, np.abs(u - np.round(u)) * 2.9), rgb(34, 29, 22))
            cut = np.floor((c.y + 40) / 9. + 5 * chance(n, 1 + 0 * n, 4)); c.lay(flat * .9 * (chance(n, cut, 11) > .95 - .08 * burnt) * (np.abs((u % 1) - .5) < .42), rgb(28, 23, 18))          # long boards from wall to wall; here and there a piece of one is gone
            c.lay(flat * burnt * step(.44, .62, cloud(c.P, .05, 8, 3)), rgb(36, 31, 26))
        def wall(c):
            rough_wall(c, 4, burnt * .7, .7); flat = c.N[:, 2] > .7; coat = c.col; old_wall(c, 1, burnt * .7, 3.6); face_ = np.any([c.N[:, k] * s > .7 for k, s in sides], 0); c.col = np.where(face_[:, None], c.col * 1.12, coat); c.lies -= ~flat          # mossy where the door is, bare rubble where walls join on
            for k, s in sides:                                           # a door of green planks in an arch with ivy about it, two slits beside it, a row of notches below the battlements
                u, z = (c.x - mx if k == 1 else c.y - my), c.z; on = c.N[:, k] * s > .7; r = np.where(z < 10.6, np.abs(u), np.hypot(u, z - 10.6)) - 5.3; c.lay(on * step(4.6, 2.4, r + 3.6 * (cloud(c.P, .55, 41, 3) - .5)) * (r > 1.4) * .85, np.array(IVY)[np.floor(cloud(c.P, .8, 16, 2) * 8).astype(int) % 3] * (.3 + .9 * cloud(c.P, .5, 21, 3)[:, None]))
                c.lay(on * band(0, 1.6, r, .2) * (.55 + .4 * step(.35, .5, cloud(c.P, .5, 47, 2))), OLD_STONE[2] * (.72 + .5 * chance(np.floor(np.where(z < 10.6, z / 2.4, 9 + np.arctan2(z - 10.6, u) * 3)), u * 0, 5)[:, None])); leaf_ = on * step(.1, -.1, r); c.lay(leaf_, rgb(72, 126, 100) * (.76 + .44 * chance(np.floor(u / 1.75 + .5), 0 * u, 2)[:, None]) * (.86 + .3 * cloud(c.P * V(1, 1, .3), .9, 44, 2)[:, None]))
                c.lay(leaf_ * np.maximum(step(.24, .1, np.abs((u / 1.75 + .5) % 1 - np.round((u / 1.75 + .5) % 1)) * 1.75), .8 * step(.3, .12, np.abs(np.abs(z - 7.) - 4.2))), rgb(26, 44, 38)); c.lay(leaf_ * .6 * band(-.6, .6, np.abs(z - 7.) - 4.9, .1), rgb(120, 172, 148)); c.lay(on * band(-.8, 0, r, .15), rgb(26, 30, 26))
                for w in (-15.5, 15.5): q = np.maximum(np.abs(u - w) - 1.1, np.abs(z - 15) - 2.4); c.lay(on * step(1., .8, q), OLD_STONE[2] * .95); c.lay(on * step(.1, -.1, q), rgb(20, 18, 16))
                c.lay(on * step(27.2, 27.5, z), rgb(134, 124, 100)); c.lay(on * band(28, 30.6, z, .15) * (np.abs(u / 4.4 % 1 - .5) < .2), rgb(34, 30, 24)); c.lay(on * band(30.9, 31.7, z, .1), OLD_STONE[2] * 1.15)
            planks_(c, flat); c.lies -= flat * (.86 - .4 * (cloud(c.P, .09, 71, 2) - .5)); c.rough[:] = .92
        def pale(c): squared(c, burnt)
        def ivy(c): old_wall(c, 6, 0.); leaf = np.array(IVY)[np.floor(cloud(c.P, .8, 16, 2) * 8).astype(int) % 3] * (.1 + 1.05 * cloud(c.P, .5, 21, 3)[:, None]); c.lay(.9 * step(.50, .60, cloud(c.P, .26, 24, 3)) * (1 - .6 * burnt), leaf)
        body = block(2 * a, 2 * b, deck, .5)
        v.add(skyward(body), wall, put((mx, my, 0))); v.add(skyward(block(6., 6., 31.5, .5, .4)), ivy, [put((mx + x * (a - 1.7), my + y * (b - 1.7), 0)) for x in (1, -1) for y in (1, -1)])
        for m, (k, s) in enumerate(sides):
            half, off = (a, b) if k == 1 else (b, a); M = put((mx, my, 0)) @ put((0, 0, 0), None if k == 1 else about('z', 90)); y = (off - 1.1) * s * (1 if k == 1 else -1); v.add(block(2 * half, 2.3, 4.6, .2), pale, M @ put((0, y, deck - .3)), fine=.7)
            for i, (x, w, h) in enumerate(((-17.4, 5.8, 8.6), (0., 6.2, 10.6), (17.4, 5.8, 8.6))):
                if state == 'ruin' and (i + m) % 3 != 1 or state == 'damaged' and i == 2 * (m % 2):          # what is left of it, and its stones on the walk
                    v.add(block(9.5, 2.1, 2.2, .5, .4), pale, M @ put((x, y, deck + 4.2), turned(('y', g.uniform(-5, 5))))); [v.add(stone(*g.uniform(1.4, 3., 2), g.uniform(1., 2.), i * 7 + j + m, 5), OLD_STONE[j % 4] * 1.05, M @ put((x + g.uniform(-6, 6), y * g.uniform(.6, .88), deck), turned(('z', g.uniform(0, 360)))), fine=.7) for j in range(4)]; continue
                v.add(skyward(solid([[(q, yy, z) for q, z in ((-w, 0), (w, 0), (w, h * .66), (w * .72, h * .7), (w * .72, h), (-w * .72, h), (-w * .72, h * .7), (-w, h * .66))] for yy in (-1.05, 1.05)], .25), .5), pale, M @ put((x, y, deck + 4.2)))
        poles = [((-25.8, -33.1, 33.), (-25.8, -33.1, 47.4)), ((31.6, 22.1, 33.), (31.6, 22.1, 47.4)), ((29., -32.6, 26.), (47.8, -33.1, 33.6))] if corner else [((x, y, 33.), (x, y, 47.4)) for x in (-30.6, 31.6) for y in (-22.5, 22.1)]
        if state == 'ruin': poles = [((-22.5, -31, 24.), (-27.4, -42.7, 33.)), ((31.2, 26., 31.), (32.9, 29.9, 44.6))] if corner else [((-30., -22.4, 33.), (-33.7, -22.6, 47.2)), ((-30.6, 22.1, 33.), (-30.6, 22.1, 47.4)), ((31.6, -22.5, 33.), (31.6, -22.5, 47.4)), ((30.6, 23., 24.), (43.3, 24.3, 33.4))]
        v.rods(poles, .3, rgb(112, 92, 62), 5)
        for i in range({'whole': 0, 'damaged': 2, 'ruin': 3}[state]): x, y = mx + [-9, 11, 1][i], my + [8, -10, 13][i]; v.soot.append((x, y, deck, g.uniform(9, 13))); [v.add(stone(*g.uniform(1.6, 3.2, 2), g.uniform(1., 2.2), i * 11 + j, 6), OLD_STONE[j % 4] * .85, put((x + g.uniform(-6, 6), y + g.uniform(-6, 6), deck - .4), turned(('z', g.uniform(0, 360)))), fine=.7) for j in range(5)]
        return v
    return make

ALL = {'pmdrnpipe': drain,
       'pmwallstn6': garden('PMWALLSTN6', SANDSTONE, SAND_JOINT), 'pmwallstn6_d': garden('PMWALLSTN6_D', SANDSTONE, SAND_JOINT, hurt=True), 'pmwallstn6_c': corner('PMWALLSTN6_C'), 'pmwallstn6_cd': corner('PMWALLSTN6_CD', True), 'pmwallstn6_a': gateway('PMWALLSTN6_A'), 'pmwallbrk2_r': fallen('PMWALLBRK2_R', SANDSTONE),
       'pmwallstn2': garden('PMWALLSTN2', REDSTONE, RED_JOINT, wide=1.5, high=10., seed=2), 'pmwallstn2_d': garden('PMWALLSTN2_D', REDSTONE, RED_JOINT, wide=1.5, high=10., seed=2, hurt=True),
       'pmwalarcd2': ruin_of_clay('PMWALARCD2', [(-18, 29.5), (-14.5, 29), (-8.5, 16), (-2, 18.5), (3, 21), (6.5, 17), (9, 15.5), (13, 19), (18, 25)], 2), 'pmwalarcd3': ruin_of_clay('PMWALARCD3', [(-17.8, 30), (-15, 31), (-10.5, 30), (-6.5, 21.5), (0, 20.5), (7, 23.5), (12, 25.5), (18, 24)], 3),
       'pmwalarcd4': ruin_of_clay('PMWALARCD4', [(-19, 7), (-16, 9), (-11, 9.5), (-4, 13), (2, 15), (8, 22), (13, 29), (16.8, 29.5)], 4), 'pmwalarcd5': ruin_of_clay('PMWALARCD5', [(-19, 30), (-15, 31.5), (-11, 28.5), (-5, 20), (0, 11.5), (5, 10), (11, 8), (16.8, 2.5)], 5),
       **{f'cmwalakml{n}{end}': rampart(f'CMWALAKML{n}{end}'.upper(), long, top, arch, state, floor, squared) for n, long, top, arch, floor in ((1, 113.5, 36.7, 0, 0.), (2, 64.4, 3.9, 30., -32.8), (3, 84.4, 3.9, 62., -32.8)) for end, state in (('', 'whole'), ('_d', 'damaged'), ('_e', 'ruin'))}, 'cmwalakml1_r': collapsed(112), 'cmwalakml2_r': strewn(33, 27, -32.),
       'pmwallstn1': straight('PMWALLSTN1', 20.5, .8, 10.2, lambda h: marble(10.2, h), extra=rings), 'pmwallstn1_d': straight('PMWALLSTN1_D', 20.5, .8, 10.2, lambda h: marble(10.2, h), True, extra=rings), **dict(zip(('pmwalstn1e', 'pmwalstn1e_d'), column())),
       **{name + '_d' * h: straight((name + '_d' * h).upper(), long, wide, high, paint, h, cap) for name, long, wide, high, paint, cap in (('pmwallstn3', 30., 2.1, 10., fieldstone, None), ('pmwallstn4', 30., 2.1, 10., crazy, pink), ('pmwallstn5', 33.2, 2.4, 8.6, grown, None)) for h in (False, True)},
       **{f'pmwallbrk{n}' + '_d' * h: straight(f'PMWALLBRK{n}' + '_D' * h, *BRICK[n][:3], BRICK[n][4], h) for n in '1234' for h in (False, True)}, 'pmwallbrk5': gap_piece('PMWALLBRK5', paint=BRICK['5'][4]), 'pmwallbrk5_d': gap_piece('PMWALLBRK5_D', paint=BRICK['5'][4], hurt=True),
       **{f'cmwalakml{n}{end}': tower(f'CMWALAKML{n}{end}'.upper(), *more, state=state, **k) for n, more, k in ((4, [((0, 1), (0, -1))], {}), (5, [((1, -1), (0, 1))], dict(corner=True, ends=(28., 29.), mid=(.9, -3.)))) for end, state in (('', 'whole'), ('_d', 'damaged'), ('_e', 'ruin'))}}
