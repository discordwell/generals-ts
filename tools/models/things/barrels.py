# Drums and barrels.
from things.things import *
from things.supplies import drum

def steel(part, body, lid, at=(0, 0), high=6.7, r=2.2, ring=None, hurt=False):
    """A steel drum with two ribs and a raised rim round its lid. hurt: crushed from one side, burnt, its top askew."""
    def make():
        v = Thing(); v.on(part); p = [(0, r), (high * .33, r), (high * .35, r * 1.07), (high * .38, r), (high * .63, r), (high * .65, r * 1.07), (high * .68, r), (high * .97, r), (high * .985, r * 1.06), (high, r * 1.02), (high, r * .93), (high * .965, r * .9), (high * .965, 0)]
        def crush(P): a, b, c = P.T; t = np.clip(a / high, 0, 1); dent = .75 * np.exp(-((a - high * .6) / 1.3) ** 2) * step(-.5, 1.9, b); return np.stack([a * (1 - .05 * t) + .42 * t ** 3 * b - .12 * t * c, b - dent - .5 * t, c * (1 + .12 * dent) + .3 * t], 1)
        paint = rusty(drum(body * (.55 if hurt else 1), lid * (.55 if hurt else 1), high, ring), hurt); M = put((*at, 0), UP @ turned(('x', 17)))
        if hurt: v.add(warped(lathe(p, 12, 0.), crush), paint, M)
        else: v.round(p, M, paint, 12, 0.)
        return v
    return make

def rusty(paint, burnt=False):
    def skin(c): paint(c); worn(c, step(2.4, .2, c.z) * .9 + .25 + .4 * burnt, rgb(112, 70, 42), 3, .55, .6); c.lay(.8 * burnt * step(.42, .62, cloud(c.P, .3, 8, 3)), rgb(34, 31, 29))
    return skin

def casks():
    """A large wooden barrel with hoops, as they lie about in old towns."""
    v = Thing(); v.on('PMBARRELS02'); staves = lambda c: np.arctan2(c.b, c.c) * 14 / 2 / np.pi
    def skin(c):
        n = np.floor(staves(c)); t = staves(c) - n; top = c.LN[:, 0] > .7; c.lay(c.all, rgb(112, 76, 62)); c.col = c.col * ((1 + .3 * (chance(n, 3) - .5)) * (1 - .45 * np.exp(-(np.minimum(t, 1 - t) / .09) ** 2)))[:, None]
        for z in (1.1, 3.1, 7.6, 9.6): c.lay(band(z - .36, z + .36, c.a, .05) * ~top, rgb(150, 144, 140)); c.col = c.col * (1 - .3 * np.exp(-((c.a - z + .52) / .13) ** 2))[:, None]
        q = np.zeros(len(c.a)) + top; c.col = np.where(q[:, None] > 0, rgb(112, 76, 62) * (.84 + .24 * chance(np.floor(c.b / 1.15), 2))[:, None] * (1 - .45 * np.exp(-(((c.b / 1.15 + .5) % 1 - .5) / .1) ** 2))[:, None], c.col)
    v.round([(0, 2.9), (2.6, 3.5), (5.3, 3.72), (8., 3.5), (10.6, 2.9), (10.6, 2.6), (10.1, 2.55), (10.1, 0)], put((.4, 0, 0), UP), skin, 14, 0.); return v

def burst():
    """What is left of it: its foot with a few staves still up, and staves round about."""
    v = Thing(); v.on('PMBARRELS02_D'); wood = lambda k: lambda c: (boards(c, c.b, c.a, 1.3, rgb(76, 54, 42) * k, 3, .1), c.lay(.6 * step(.5, .7, cloud(c.P, .4, 5, 2)), rgb(40, 34, 30)))
    v.round([(0, 2.7), (.9, 3.1), (.9, 2.7), (.4, 2.5), (.4, 0)], put((-.6, 0, 0), UP), wood(.9), 12, 0.); g = np.random.default_rng(3)
    v.add(solid([[(0, y, z) for y, z in ((-.7, -.14), (.7, -.14), (.7, .14), (-.7, .14))], [(3.6, y, z) for y, z in ((-.85, -.14), (.85, -.14), (.5, .14), (-.5, .14))]], 0.), wood(1.1), [put((-.6 + 2.7 * np.cos(w), 2.7 * np.sin(w), .3), turned(('y', -66 + g.uniform(-16, 8)), ('z', np.degrees(w)))) for w in (.3, 1.5, 2.9, 3.6)] + [put((x, y, .35), turned(('x', g.uniform(-14, 14)), ('y', g.uniform(-8, 3)), ('z', g.uniform(0, 360)))) for x, y in ((4.2, 3.6), (-4.6, 4.2), (2.6, -4.6), (-5., -3.4), (4.4, -1.2), (-1.4, 5.))])
    return v

ALL = {'pmbarrel01': steel('PMBARREL01', rgb(206, 138, 44), rgb(224, 170, 84), (.2, 0), 6.6, 2.15), 'pmgaldrum': steel('PMGALDRUM', rgb(52, 94, 74), rgb(108, 158, 158), (-.4, .4), 6.9, 2.15), 'pmgaldrum_d': steel('PMGALDRUM_D', rgb(52, 94, 74), rgb(108, 158, 158), (-.4, .6), 6.9, 2.15, hurt=True), 'pmbarrels02': casks, 'pmbarrels02_d': burst}
