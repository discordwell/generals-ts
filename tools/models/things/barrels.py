# Drums and barrels.
from things.things import *
from things.supplies import drum

def steel(part, body, lid, at=(0, 0), high=6.7, r=2.2, ring=None):
    """A steel drum with two ribs and a raised rim round its lid."""
    def make():
        v = Thing(snow=.5); v.on(part); p = [(0, r), (high * .33, r), (high * .35, r * 1.07), (high * .38, r), (high * .63, r), (high * .65, r * 1.07), (high * .68, r), (high * .97, r), (high * .985, r * 1.06), (high, r * 1.02), (high, r * .93), (high * .965, r * .9), (high * .965, 0)]
        v.round(p, put((*at, 0), UP @ turned(('x', 17))), rusty(drum(body, lid, high, ring)), 12, 0.); return v
    return make

def rusty(paint):
    def skin(c): paint(c); worn(c, step(2.4, .2, c.z) * .9 + .25, rgb(112, 70, 42), 3, .55, .6)
    return skin

def casks():
    """A large wooden barrel with hoops, as they lie about in old towns."""
    v = Thing(); v.on('PMBARRELS02'); staves = lambda c: np.arctan2(c.b, c.c) * 14 / 2 / np.pi
    def skin(c):
        n = np.floor(staves(c)); t = staves(c) - n; top = c.LN[:, 0] > .7; c.lay(c.all, rgb(112, 76, 62)); c.col = c.col * ((1 + .3 * (chance(n, 3) - .5)) * (1 - .45 * np.exp(-(np.minimum(t, 1 - t) / .09) ** 2)))[:, None]
        for z in (1.1, 3.1, 7.6, 9.6): c.lay(band(z - .36, z + .36, c.a, .05) * ~top, rgb(150, 144, 140)); c.col = c.col * (1 - .3 * np.exp(-((c.a - z + .52) / .13) ** 2))[:, None]
        q = np.zeros(len(c.a)) + top; c.col = np.where(q[:, None] > 0, rgb(112, 76, 62) * (.84 + .24 * chance(np.floor(c.b / 1.15), 2))[:, None] * (1 - .45 * np.exp(-(((c.b / 1.15 + .5) % 1 - .5) / .1) ** 2))[:, None], c.col)
    v.round([(0, 2.9), (2.6, 3.5), (5.3, 3.72), (8., 3.5), (10.6, 2.9), (10.6, 2.6), (10.1, 2.55), (10.1, 0)], put((.4, 0, 0), UP), skin, 14, 0.); return v

ALL = {'pmbarrel01': steel('PMBARREL01', rgb(206, 138, 44), rgb(224, 170, 84), (.2, 0), 6.6, 2.15), 'pmgaldrum': steel('PMGALDRUM', rgb(52, 94, 74), rgb(108, 158, 158), (-.4, .4), 6.9, 2.15), 'pmbarrels02': casks}
