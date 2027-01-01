# Groups of rocks. Each rock is a lump from which flat pieces have been knocked off (`stone`); snow and sand come to lie on them by the map.
from things.things import *

def group(part, rocks, base, pale, dark, seed=0, snowy=False):
    """rocks: (x, y, half its length, half its width, half its height, turn, how round: see `stone`)"""
    def make():
        v = Thing(size=512, side=.66, deep=.4, rim=.1, dusty=0.); v.on(part)
        def skin(c):
            fine, large = cloud(c.P * V(1, 1, .55), 1.1, seed, 3), cloud(c.P, .13, seed + 3, 2); c.lay(c.all, base * (1 + 2.1 * (fine[:, None] - .5) + .5 * (large[:, None] - .5))); c.lay(.7 * step(.52, .68, cloud(c.P * V(1, 1, .4), .42, seed + 4, 3)), dark); up = c.N[:, 2]; c.lay(.5 * step(.3, .9, up + .9 * (fine - .5)), pale)
            c.col = c.col * (1 + .3 * np.exp(-(c.edge / .4) ** 2) * step(.42, .6, cloud(c.P, .5, seed + 2, 2)))[:, None]; c.lay(.5 * step(2.6, -.6, c.z + 2.2 * (fine - .5)), dark * .8); c.rough[:] = .95
            if snowy: c.lay(step(-.05, .3, up + .9 * (fine - .5)), SNOW * (.94 + .12 * cloud(c.P, .3, seed + 20, 2))[:, None])
        for i, (x, y, a, b, h, turn, round_) in enumerate(rocks): v.add(stone(a, b, h, seed * 31 + i, blunt=round_), skin, put((x, y, -h * .05), turned(('z', turn))))
        return v
    return make

SNOW = rgb(226, 231, 238)
OCHRE = rgb(112, 99, 68), rgb(190, 174, 126), rgb(46, 39, 27)
LARGE = [(6., -7., 9., 9.8, 12.4, 15, .1), (-8., 8.4, 4.6, 8.4, 13.4, -24, .06), (4.6, 11.4, 6., 5., 7., 50, .25), (-8.4, -10.6, 4.4, 4., 3.6, 30, .5)]
SMALL = [(4., 4., 10.2, 8.2, 7.5, 18, .22), (-14.8, 1.6, 5.4, 5.4, 4.8, -20, .35), (11.6, -8.6, 7., 6.6, 6.2, 50, .25), (-4.6, -5.6, 3., 2.6, 2., 0, .5)]
MIDDLE = [(5., -.6, 12., 7.6, 3.9, 62, .6), (-7.8, -4.8, 5.8, 5.6, 4.6, 10, .35), (-5.4, 6.6, 3.8, 3.2, 2.8, 35, .4)]
ALL = {name: group(part, rocks, *OCHRE, seed, 'scluster' in name) for name, part, rocks, seed in (('pmlclusters', 'PMLCLUSTERS', LARGE, 3), ('pmlsclusters', 'PMLSCLUSTERS', LARGE, 3), ('pmcluster', 'PMCLUSTER', SMALL, 5), ('pmsscluster', 'PMSSCLUSTER', SMALL, 5), ('pmmcluster', 'PMMCLUSTER', MIDDLE, 7), ('pmmscluster', 'PMMSCLUSTER', MIDDLE, 7))}
