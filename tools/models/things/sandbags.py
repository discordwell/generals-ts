# Walls of sandbags: real sacks, laid in courses like bricks, and a row across on top.
from things.things import *

SAND = rgb(160, 148, 116)

def wall(part, a, b, slope=None, courses=3, base=0., deep=4.35, seed=1):
    """From a to b along x. slope: where its top begins to go down to the ground at a. What lies on top lies across."""
    def make():
        v = Thing(size=512, deep=.1, side=.62, dusty=.05, rim=.05); v.on(part); g = np.random.default_rng(seed); high, n = 2.3, 0
        def skin(k):
            tone = V(1, 1, 1) * g.uniform(.86, 1.1) * (1, g.uniform(.97, 1.01), g.uniform(.9, 1.04))
            def paint(c): c.lay(c.all, SAND * tone * (1 + .16 * (cloud(c.L * V(.7, 1, 1), .5, k, 3)[:, None] - .5))); c.col = c.col * (1 - .16 * band(-.1, .1, c.c + .1, .1) - .4 * step(c.a.max() - .7, c.a.max() - .15, np.abs(c.a)) - .45 * step(-.25, -1.1, c.c))[:, None]; c.rough[:] = .95
            return paint
        def lay(x, y, z, long, wide, h, turn, k): v.add(sack(long, wide, h, k, (0, .18, .82, 1), 6), skin(k), put((x, y, z + h / 2), turned(('z', turn + g.uniform(-3, 3)), ('x', g.uniform(-3, 3)))))
        for j in range(courses):
            lo = a if slope is None else a + (slope - a) * j / courses; z = base + j * high; y = 2.4 - .62 * j; deep_ = deep - .25 * j; count = max(1, round((b - lo) / 5.4)); long = (b - lo) / count; off = (j % 2) * .5
            for s in (1, -1):
                for i in np.arange(-off, count, 1):
                    x0, x1 = max(lo, lo + i * long), min(b, lo + (i + 1) * long)
                    if x1 - x0 > 1.2: n += 1; lay((x0 + x1) / 2, s * y, z, x1 - x0 + .35, deep_, high + .28, 0, n)
        lo = a if slope is None else slope; count = round((b - lo) / 3.); wide = (b - lo) / count; z = base + courses * high
        for i in range(count): n += 1; lay(lo + (i + .5) * wide, 0, z - .12, 5.9, wide + .25, high - .05, 90, n)
        if slope is not None:
            for i in range(7): t = (i + .5) / 7; n += 1; lay(a + .6 + (slope - a) * t, 0, base - .2 + (courses * high + .1) * t, 7.8 - 1.9 * t, (slope - a) / 7 + .5, high * .9, 90, n)
        return v
    return make

ALL = {'cbsandbw1': wall('CBSANDBW1', -13.7, 13.5), 'cbsandbw2': wall('CBSANDBW2', -13.6, 13.7, seed=5), 'cbsandbw3s': wall('CBSANDBW3S', -8.2, 8.2, seed=9), 'cbsandbw4c': wall('CBSANDBW4C', -17.9, 6.2, slope=2., base=-.9, seed=3)}
