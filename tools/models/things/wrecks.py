# Cars that nobody drives any more: one that has been taken to pieces, and what a fire leaves of one.
from things.things import *

GREY, PALE, RED, GLASS_, TIN, BLACK = rgb(92, 99, 101), rgb(146, 152, 150), rgb(158, 44, 38), rgb(40, 46, 50), rgb(164, 156, 146), rgb(34, 32, 31)

def car(v, paint, roof, glass, tyre, bonnet=None, s=1., burnt=False, at=(0, 0, 0)):
    """A saloon, 27 long: its tub with an open front, the wings beside it, doors, boot, cabin and four wheels. bonnet: by how many degrees it stands open, or None: it is gone."""
    M = put(at) @ np.diag([s, s, s, 1.]); add = lambda sheets, p, at=np.eye(4), **k: v.add(sheets, p, [M @ A for A in (at if isinstance(at, list) else [at])], **k); side = lambda o, a, b: solid([[(x, y, z) for x, z in o] for y in (a, b)], .3)
    low = [(-13.2, 2.1), (13.1, 2.1), (13.5, 3.2), (13.1, 4.9), (4.6, 5.9), (-7.6, 6.2), (-12.9, 5.9), (-13.5, 4.6)]; wing = [(3.6, 2.2), (13.1, 2.2), (13.5, 3.2), (13.2, 5.), (4.4, 6.)]
    add(side([(-13.2, 2.1), (4.4, 2.1), (4.4, 5.95), (-7.6, 6.2), (-12.9, 5.9), (-13.5, 4.6)], -5.7, 5.7), paint); add(side(wing, 4.3, 5.7), paint); add(side(wing, -5.7, -4.3), paint); add(solid([[(13.5, y, z) for y, z in ((-5.5, 2.2), (5.5, 2.2), (5.5, 4.7), (-5.5, 4.7))], [(12.3, y, z) for y, z in ((-5.5, 2.2), (5.5, 2.2), (5.5, 5.), (-5.5, 5.))]], .25), paint)
    add(block(8.6, 8.7, .4, .05), BLACK, put((8.2, 0, 2.3))); add(block(3.6, 3., 2.4, .3), rgb(120, 116, 108) * (.4 if burnt else 1), put((8.6, .2, 2.6))); add(block(4., 1.2, .8, .2), rgb(172, 168, 158) * (.4 if burnt else 1), [put((8.6, .2 + y, 4.8)) for y in (-.9, .9)]); add(block(1.8, 2.4, 1.9, .2), rgb(52, 50, 48), put((11., 3., 2.6))); add(lathe([(0, 1.1), (.7, 1.1), (.7, 0)], 8, 0.), rgb(150, 92, 52) * (.5 if burnt else 1), put((6.3, -3., 4.4), UP))
    def cabin(c): glass(c)
    ring = lambda x0, x1, y, z: [(x1, y, z), (x0, y, z), (x0, -y, z), (x1, -y, z)]; add(solid([ring(-8.4, 4.3, 5.25, 5.9), ring(-5.5, .9, 4.35, 8.5)], .2), cabin); add(solid([ring(-5.9, 1.2, 4.55, 8.25), ring(-5.4, .7, 4.3, 8.75)], .25), roof)
    for y in (1, -1): [add(lathe([(0, .24), (1, .24), (1, 0)], 5, 0.), paint, along(p, q) @ np.diag([float(np.linalg.norm(V(*q) - V(*p))), 1, 1, 1]), fine=.5) for p, q in (((4.2, y * 5.15, 5.9), (.9, y * 4.35, 8.4)), ((-1.9, y * 5.25, 5.9), (-2.1, y * 4.4, 8.4)), ((-8.3, y * 5.15, 5.9), (-5.6, y * 4.35, 8.4)))]
    wheel = lambda c: (c.lay(c.all, tyre[0]), c.lay(step(1.45, 1.35, np.hypot(c.b, c.c)), tyre[1]), c.lay(step(.5, .4, np.hypot(c.b, c.c)), tyre[0]))
    for x in (8.3, -8.4): add(lathe([(0, 2.15), (1.3, 2.15), (1.5, 1.8), (1.45, 1.4), (1.1, 1.3), (1.1, 0)], 11, 0.), wheel, [put((x, 4.45, 2.15), LEFT), put((x, -4.45, 2.15), LEFT @ about('z', 180))])
    if bonnet is not None: add(block(8.2, 9.6, .35, .12), paint, put((4.6, 0, 6.1), turned(('y', -bonnet))) @ put((4.1, 0, 0)))
    for y in (4.2, -4.2): add(block(.5, 1.5, .9, .1), rgb(210, 208, 196) * (.25 if burnt else 1), put((13.3, y, 3.5)))

def scrap():
    """Grey filler and rust, a red door from another car, a roof of tin, and no bonnet: one sees the engine."""
    v = Thing(size=512, side=.8); v.on('CVSCRPCAR1')
    def paint(c):
        c.lay(c.all, GREY * (1 + .2 * (cloud(c.P, .2, 2, 2)[:, None] - .5))); c.lay(.8 * step(.5, .6, cloud(c.P * V(.6, 1, 1), .16, 9, 2)), PALE); c.lay(.75 * step(.56, .66, cloud(c.P * V(.6, 1, 1), .2, 31, 2)), rgb(58, 62, 64)); wall = np.abs(c.N[:, 1]) > .6; c.lay(wall * (c.y < 0) * band(-1.8, 3.6, c.x, .05), RED); c.lay(wall * (c.y > 0) * band(-7.2, -2.2, c.x, .05), RED * .8)
        for x in (3.7, -1.9, -7.3): c.col = c.col * (1 - .6 * wall * np.exp(-((c.x - x) / .13) ** 2))[:, None]
        for x in (8.3, -8.4): c.lay(wall * step(2.75, 2.6, np.hypot(c.x - x, c.z - 2.1)), BLACK)
        worn(c, c.all * (.5 + .5 * step(4.2, 2.4, c.z)), rgb(124, 74, 42), 6, .3, .7, .5); c.rough[:] = .7
    def roof(c): c.lay(c.all, TIN * (1 + .12 * (cloud(c.P, .4, 3, 2)[:, None] - .5))); c.col = c.col * (1 + .2 * np.sin(c.y * 2 * np.pi / 1.05) * (c.N[:, 2] > .8))[:, None]; worn(c, c.all, rgb(138, 84, 52), 4, .4, .5, .4)
    def glass(c): c.lay(c.all, GLASS_); c.lay(.35 * band(.1, .5, (c.x + c.z * 1.2) / 3.4 % 1, .1), rgb(104, 118, 124)); c.rough[:] = .3
    car(v, paint, roof, glass, (rgb(40, 39, 38), rgb(150, 150, 146))); return v

def burnt():
    """What is left of a car that has burnt: black, its bonnet open, ash and rust on its roof, no glass."""
    v = Thing(size=256, side=.8); v.on('CVCARWRECK')
    def paint(c): c.lay(c.all, rgb(36, 35, 36)); c.lay(.6 * step(.5, .64, cloud(c.P, .5, 3, 3)) * step(.2, .8, c.N[:, 2]), rgb(92, 90, 90)); c.lay(.34 * step(.5, .72, cloud(c.P, .3, 8, 3)), rgb(98, 66, 46)); c.col = c.col * (1 - .6 * (np.abs(c.N[:, 1]) > .6) * np.max([np.exp(-(((c.x + .7) / .67 - x) / .2) ** 2) for x in (3.7, -1.9, -7.3)], 0))[:, None]; c.rough[:] = .95
    car(v, paint, paint, lambda c: c.lay(c.all, rgb(17, 16, 16)), (rgb(38, 35, 33), rgb(74, 56, 44)), 21, .67, True, (-.7, 0, -2.1)); return v

ALL = {'cvscrpcar1': scrap, 'cvcarhulk': burnt}
