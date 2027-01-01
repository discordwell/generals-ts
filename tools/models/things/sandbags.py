# Walls of sandbags: filled sacks that lie as somebody has thrown them, each sunk a little into those below it, and what an explosion leaves of such a wall.
from things.things import *

SAND = rgb(142, 131, 102)

def cover(g, k, sooty=0.):
    """One sack's cloth: a tone of its own, folds towards its drawn ends, dark only where it lies on another."""
    tone = V(1, 1, 1) * g.uniform(.84, 1.1) * (1, g.uniform(.97, 1.01), g.uniform(.88, 1.04))
    def paint(c):
        long = np.abs(c.a) / max(c.a.max(), .1); c.lay(c.all, SAND * tone * (1 + .3 * (cloud(c.L * V(.5, 1, 1), .42, k, 3)[:, None] - .5))); c.col = c.col * (1 - .22 * step(.62, .95, long) * (.5 + .5 * np.sin(np.arctan2(c.c, c.b) * 7)) - .18 * step(.86, 1., long) - .16 * step(-.3, -1.1, c.c))[:, None]; c.rough[:] = .95
        if sooty: c.lay(sooty * step(.4, .7, cloud(c.P, .16, 5, 2)), rgb(52, 46, 40))
    return paint

def wall(part, a, b, slope=None, base=0., seed=1, hurt=False):
    """From a to b along x, some nine high and wide. slope: where its top begins to go down to the ground at a. hurt: its middle has been blown out, and the sacks lie before it."""
    def make():
        v = Thing(size=512, deep=.4, side=.7, dusty=.05, rim=.04); v.on(part); g = np.random.default_rng(seed); wave = g.uniform(0, 6, 3); mid = (a + b) / 2 + 1.5; n = 0
        sag = lambda x: .45 * np.sin(x * .36 + wave[0]) + .3 * np.sin(x * .81 + wave[1]); aside = lambda x: .35 * np.sin(x * .3 + wave[2])
        height = lambda x: (1. if slope is None else float(np.clip((x - a + 1.2) / (slope - a + 1.2), .12, 1))) * (1. if not hurt else float(1 - .8 * np.exp(-((x - mid) / 5.2) ** 2)))
        def lay(x, y, z, long, wide, h, turn, roll=0., tip=0.): nonlocal n; n += 1; v.add(sack(long, wide, h, n + seed * 50, (0, .22, .78, 1), 6), cover(g, n, .7 * np.exp(-((x - mid) / 6) ** 2) * hurt), put((x, y, z + h / 2), turned(('x', roll), ('y', tip), ('z', turn))))
        core = lambda c: c.lay(c.all, SAND * .78); xs = np.linspace(a + 1.2, b - 1.2, 9 if hurt or slope is not None else 2)          # what lies inside, so that one sees through no gap
        v.add(solid([[(x, y * (3.3 - .9 * (z > 0)), base + z * 7.4 * height(x)) for y, z in ((1, 0), (1, 1), (-1, 1), (-1, 0))] for x in xs], .3), core, fine=.5)
        for j in range(3):                                               # three courses, none of them even; at the ends a sack lies across in every other one
            full = lambda x: base + 2.55 * (j + 1) - .6 < base + 7.6 * height(x); across = j % 2 == 0; low, far = a + 1.7 * across, b - 1.7 * across
            for e in (a + 1.5, b - 1.5):
                if across and full(e): lay(e, aside(e), base + 2.5 * j - .1, 8.2 - .9 * j, 3.6, 2.9, 90 + g.uniform(-6, 6), 0., g.uniform(-3, 3))
            n_ = max(1, round((far - low) / 4.9))
            for s in (1, -1):
                cuts = np.linspace(low, far, n_ + 1) + np.r_[0, g.uniform(-.8, .8, n_ - 1), 0]
                for x0, x1 in zip(cuts, cuts[1:]):
                    m = (x0 + x1) / 2
                    if full(m): lay(m, s * (2.75 - .5 * j) + aside(m) + g.uniform(-.2, .2), base + 2.5 * j + .35 * sag(m) * (j > 0) - .1, x1 - x0 + 1.5, 4.1 - .2 * j, g.uniform(3.1, 3.4), g.uniform(-4, 4), -s * g.uniform(5, 12), g.uniform(-4, 4))
        x = a + .2
        while x < b - 1.:                                                # on top they lie across, now and then one askew
            wide = g.uniform(3., 4.); m = min(x + wide / 2, b - wide / 2); k = height(m)
            if k > .3 or slope is not None and not hurt: lay(m, aside(m) + g.uniform(-.3, .3), base + 7. * k - .35 + .7 * sag(m), g.uniform(6., 6.9) + 1.6 * (1 - k), wide + 1.2, g.uniform(2.5, 2.8), 90 + g.uniform(-8, 8), 0., g.uniform(-4, 4))
            x += wide
        if hurt:
            for i in range(6): w = g.uniform(0, 6.3); lay(mid + 4.6 * np.cos(w) * g.uniform(.3, 1.3), 5.4 * np.sign(np.sin(w)) * g.uniform(.9, 1.3), base - .3, g.uniform(4.4, 5.6), 3.4, 1.9, g.uniform(0, 180), g.uniform(-8, 8))
            v.soot.append((mid, 0, base + 1., 5.))
        return v
    return make

def scattered(part, places, seed=2):
    """What is left at the end: a few sacks, burst and flat."""
    def make():
        v = Thing(size=256, deep=.2, side=.66, dusty=.1, rim=.04); v.on(part); g = np.random.default_rng(seed)
        for n, (x, y, turn) in enumerate(places): v.add(sack(g.uniform(4.2, 5.6), 3.5, 1.5, n + 300, (0, .2, .5, .8, 1), 6), cover(g, n, .6), put((x, y, .8), turned(('y', g.uniform(-5, 5)), ('z', turn))))
        return v
    return make

ALL = {'cbsandbw1': wall('CBSANDBW1', -13.7, 13.5), 'cbsandbw2': wall('CBSANDBW2', -13.6, 13.7, seed=5), 'cbsandbw3s': wall('CBSANDBW3S', -8.2, 8.2, seed=9), 'cbsandbw4c': wall('CBSANDBW4C', -17.9, 6.2, slope=2., base=-.9, seed=3),
       'cbsandbw1_d': wall('SB DA', -13.6, 13.6, hurt=True), 'cbsandbw3s_d': wall('SB SM D', -7.2, 8.2, seed=9, hurt=True), 'cbsandbw1_e': scattered('SB E', [(-3, 2, 20), (1.5, -2.6, 110), (6, 3, 65), (-7, -2, 150), (9.5, 11, 30)]), 'cbsandbw3s_e': scattered('BOX24', [(1.6, .6, 30), (-1, -1.6, 100)])}
