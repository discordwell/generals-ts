# The piece of the old fortress wall that turns it by 45 degrees: a block with three sides, battlements on the long one, in the same hand as its neighbours in walls.py, whose stones, walk and battlements it takes. And what is left of the towers and of this piece when they have fallen.
from things.walls import *

CORNERS, DECK, LOW_TOP = np.array([(-29.3, -29.3), (22.6, 1.8), (-29.3, 29.3)]), 32.9, 36.8      # against the clock; so high one walks, and so high is the wall between the teeth

# the stones of the wall itself, as they lie when they have fallen: grey, a little green, worn round, one side torn
GREY = [mix(k * 1.25, rgb(136, 141, 146), .76) * t for k, t in zip(OLD_STONE * 2, (1.0, .78, 1.14, .92, 1.06, .7, .88, 1.2))]
def old_stone(tone, seed):
    def skin(c): c.lay(c.all, tone, .95); c.col = c.col * (.62 + .76 * cloud(c.L * 2.2, .9, seed, 3))[:, None] * (.72 + .36 * step(-.3, .8, c.N[:, 2]))[:, None]; c.lay(.5 * step(.56, .66, cloud(c.L, .8, seed + 3, 3)), rgb(64, 62, 54)); c.lay(.32 * step(.58, .7, cloud(c.L, .55, seed + 5, 3)), IVY[0]); c.lay(.3 * step(.6, .7, cloud(c.L, 1.4, seed + 7, 2)), rgb(176, 174, 162)); c.lies -= .4; c.rough[:] = .94
    return skin
def spill(v, places, z, sizes, seed=1, light=1.):
    """Stones of very unlike size at these places (x, y, how far they lie apart): a few as large as a man, more as a head, and crumbs. sizes: how many of each at every place"""
    g = np.random.default_rng(seed)
    for i, (n, (lo, hi)) in enumerate(zip(sizes, ((2.7, 4.2), (1.3, 2.2), (.5, 1.)))):
        for k in range(3 if i < 2 else 2):
            at = [(x + far * (.55 + .3 * i) * g.normal(), y + far * (.55 + .3 * i) * g.normal()) for x, y, far in places for _ in range(n)][k::3 if i < 2 else 2]
            if at: v.add(stone(1.25, g.uniform(.74, 1.), g.uniform(.6, .8), seed * 17 + i * 5 + k, 9 if i < 2 else 5), old_stone(GREY[(i * 3 + k) % 8] * light, seed + i * 3 + k), [put((x, y, z(x, y) - .12), turned(('x', g.uniform(-24, 24)), ('y', g.uniform(-24, 24)), ('z', g.uniform(0, 360)))) @ np.diag([*([g.uniform(lo, hi)] * 3), 1]) for x, y in at], fine=2.4 if i < 2 else 1.)
def notched(P, where, seed=3):
    """An outline with pieces broken out of its sides: (side, from, to along it from 0 to 1, how deep)"""
    g = np.random.default_rng(seed); out = []
    for i, a in enumerate(P):
        e = P[(i + 1) % len(P)]; d = e - a; inn = V(-d[1], d[0]) / np.linalg.norm(d); out.append(a)
        for side, u, v_, deep in where:
            if side == i: t = np.linspace(u, v_, 7); k = np.r_[0, g.uniform(.5, 1.05, 5), 0] * deep; out += [a + d * q + inn * h for q, h in zip(t + np.r_[0, g.uniform(-.02, .02, 5), 0], k)]
    return np.array(out)
def inside(P, x, y): return all((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) > 0 for a, b in zip(P, np.roll(P, -1, 0)))

def diagonal(name, state='whole'):
    def make():
        v = Thing(size=1024, side=.74, deep=.38, rim=.08, dusty=.05); v.on('body'); v.without = ['solid']; burnt = {'whole': 0., 'damaged': .5, 'ruin': .75}[state]; hits = {'whole': (), 'damaged': ((-4.5, -9.5, 6.5), (-22, 2, 4.)), 'ruin': ((-4.5, -9.5, 7.), (-8, 12, 7.), (-22, -9, 5.5))}[state]; notches = {'whole': (), 'damaged': ((0, .36, .62, 6.5),), 'ruin': ((0, .30, .62, 8.), (1, .34, .64, 8.5))}[state]; g = np.random.default_rng(6); P = CORNERS
        def body(c):
            rough_wall(c, 3, burnt * .7, .74); kept = c.col, c.rough; flat = c.N[:, 2] > .7; walk(c, 60., burnt); c.col = c.col * (1 - .35 * step(3.4, .6, c.x + 27.))[:, None]; c.col = np.where(flat[:, None], c.col, kept[0]); c.rough = np.where(flat, c.rough, kept[1]); [c.lay(.62 * flat * step(1.15, .35, np.hypot(c.x - x, c.y - y) / (r * 1.7) + 1.3 * (cloud(c.P, .22, 31, 3) - .5)), rgb(132, 128, 116) * (.55 + .7 * cloud(c.P, .9, 32, 2))[:, None]) for x, y, r in hits]; c.lies -= flat * (.86 - .4 * (cloud(c.P, .09, 71, 2) - .5))
        def pale(c): masonry(c, *face_of(c), 3.3, [k * 1.2 for k in OLD_STONE], OLD_JOINT, 7, .6, .1); c.lay(burnt * step(.4, .6, cloud(c.P, .08, 8, 3)), rgb(56, 50, 44))
        prism = solid([[(x, y, z) for x, y in P] for z in (0., DECK)], .4) if not notches else solid([[(x, y, z) for x, y in P] for z in (0., DECK - 5.)], .2) + solid([[(x, y, z) for x, y in notched(P, notches)] for z in (DECK - 5.05, DECK)], .25)
        skyward(prism)
        for sh in prism: up = sh.normal[:, 2] > .965; sh.normal = np.where(up[:, None], unit(sh.normal + V(.27, .31, 0)), sh.normal)          # snow lies as an even veil on what leans a little
        v.add(prism, body); low = {'whole': [], 'damaged': [(-6.2, 3.9), (-4.6, 1.7), (-2.2, 2.3), (-.4, .8), (2.6, 1.1), (4.4, 2.6), (6., 2.9), (7.6, 3.9)], 'ruin': [(-24.4, 3.9), (-22.6, 2.2), (-19.8, 2.7), (-17., .8), (-13.6, 1.2), (-11.2, .4), (-7.6, 1.9), (-4.2, 1.1), (-.6, .5), (3.2, 1.3), (5.4, 2.8), (7.8, 3.9)]}[state]
        v.add(block(2.3, 58.6, LOW_TOP - DECK + .3, .2) if not low else solid([[(x, y, z) for y, z in [(29.3, 0), (29.3, 4.2)] + [(y, z + .3) for y, z in low[::-1]] + [(-29.3, 4.2), (-29.3, 0)]] for x in (-1.15, 1.15)], .15), pale, put((-28.15, 0, DECK - .3)), fine=.7)
        pier = solid([[(x * r, y * r, z) for x, y in ((1, 1), (-1, 1), (-1, -1), (1, -1))] for z, r in ((0, 2.5), (DECK - 3, 2.), (LOW_TOP + .2, 2.))], .3); v.add(pier, pale, [put((-27.2, -27., 0)), put((-27.2, 27., 0)), put((20., 1.8, 0), about('z', 45))], fine=.8)          # where it meets its neighbours
        gone = {'whole': (), 'damaged': (1,), 'ruin': (0, 1)}[state]
        for i, y in enumerate((-17.2, .8, 18.8)):
            if i in gone: continue
            h = 6.9 if not burnt else g.uniform(5.2, 6.9); v.add(solid([[(s * 1.15, w, z) for w, z in ((-6.3, 0), (6.3, 0), (6.3, h * .55), (4.6, h), (-4.6, h), (-6.3, h * .55))] for s in (1, -1)], .3), pale, put((-28.15, y, LOW_TOP - .1)))
        for x, y, r in hits[:2]: v.soot.append((x, y, DECK, r * 1.5))
        if hits: rim_ = notched(P, notches); on = lambda x, y: DECK if inside(P, x, y) and not any(np.hypot(x - (P[i] + (P[(i + 1) % 3] - P[i]) * (u + w) / 2)[0], y - (P[i] + (P[(i + 1) % 3] - P[i]) * (u + w) / 2)[1]) < d * .8 for i, u, w, d in notches) else DECK - 5.; spill(v, [(min(x, -3.), y * .8, r * .55) for x, y, r in hits], on, (1, 4, 9), 5, 1.4)
        return v
    return make

def tumbled():
    """What falls from a tower or from this piece: the same stones, in two low heaps that run into each other, the large ones in their middle"""
    v = Thing(size=512, side=.7, deep=.4, rim=.05); v.on('body'); v.without = ['solid']; spill(v, [(19, 14, 5.), (5, 17, 5.), (-9, 14, 5.), (-22, 15, 4.), (16, -13, 5.), (1, -16, 5.5), (-14, -14, 5.)], lambda x, y: .55 + 1.9 * np.exp(-((abs(y) - 14) / 7) ** 2 - (x / 17) ** 2), (2, 5, 8), 9); return v
ALL = {**{f'cmwalakml6{end}': diagonal(f'CMWALAKML6{end}'.upper(), state) for end, state in (('', 'whole'), ('_d', 'damaged'), ('_e', 'ruin'))}, 'cmwalakml7_r': tumbled}
