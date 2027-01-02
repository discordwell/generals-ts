# Containers for ships, in three colours, and as a shell leaves them: the roof pressed in, a wall bulged, soot.
from things.things import *
from things.supplies import container

def freighter(u, w):
    """What tells from afar that it goes by sea, without a word: a freighter with boxes on its deck, above a long wave."""
    edge = .25 * (w - 1); hull_ = band(-1.7, .9, w, .12) * step(-13.2 - edge, -12.9 - edge, u) * step(13.6 + 5 * edge, 13.3 + 5 * edge, u); boxes = sum(band(a, b, u, .12) * band(1.5, top, w, .12) for a, b, top in ((-12.4, -8.6, 5.5), (-7.4, -3.4, 4.), (-2.5, 1.5, 4.), (2.4, 6.4, 4.), (7.3, 11.3, 3.)))
    return np.clip(hull_ + boxes + band(-.7, .7, w + 3.5 - .7 * np.sin(u * np.pi / 5.6), .12) * step(23., 22.6, np.abs(u)), 0, 1)

def ship(part, colour, hurt=False, drift=0):
    def make():
        v = Thing(size=512, snow=.5, drift=drift); v.on(part); a, b, h = 56., 13.4, 14.3; skin = lambda c: container(c, (a / 2, b / 2, h / 2), colour, .9, 2.3, freighter)
        def frame(c): c.lay(c.all, colour); worn(c, c.all, rgb(110, 62, 40), 3, .5, .5); c.rough[:] = .6
        if hurt: v.add(solid([[(x, y * b / 2 + out * (y > 0) * (.4 + .6 * (z > 0)), z * h - (z > 0) * down * (1 if y > 0 else .7)) for y, z in ((1, 0), (1, 1), (-1, 1), (-1, 0))] for x, down, out in ((-a / 2, 0, 0), (-12., .3, 0), (-3., 2.6, .5), (7., 3., .9), (15., .5, .1), (a / 2, 0, 0))], .12), skin, put((0, .1, .3))); v.soot += [(3., 1.5, 12., 7.), (16., -6.5, 5., 4.5)]
        else: v.add(block(a, b, h, .12), skin, put((0, .1, .3)))
        v.add(block(1.1, 1.1, h - .3, .18), frame, [put((x, y + .1, .4)) for x in (a / 2 - .4, -a / 2 + .4) for y in (b / 2 - .4, -b / 2 + .4)], fine=.6); v.add(block(a - 1.4, .9, .9, .15), frame, [put((0, y + .1, z)) for y in (b / 2 - .3, -b / 2 + .3) for z in ((.3,) if hurt else (.3, h - .6))], fine=.6)
        v.add(block(.9, b - 1.4, .9, .15), frame, [put((x, .1, z)) for x in (a / 2 - .3, -a / 2 + .3) for z in (.3, h - .6)], fine=.6); v.add(block(1.5, 1.5, 1.2, .12), colour * .62, [put((x, y + .1, z)) for x in (a / 2 - .45, -a / 2 + .45) for y in (b / 2 - .45, -b / 2 + .45) for z in (0, h - .7)], fine=.7)
        v.round([(0, 0), (0, .2), (h - 2.4, .2), (h - 2.4, 0)], [put((a / 2 + .25, y, 1.3), UP) for y in (-4.4, -1.8, 2., 4.6)], rgb(178, 176, 170), 5, 0., fine=.6); v.add(block(.3, .9, .5, .06), rgb(190, 188, 182), [put((a / 2 + .35, y, 5.4)) for y in (-3.6, 2.8)]); return v
    return make

ALL = {f'pmcontainr{n}' + '_d' * hurt: ship(f'PMCONTAINR{n}' + '_D' * hurt, rgb(*colour), hurt, n) for n, colour in ((1, (186, 66, 62)), (2, (84, 134, 180)), (3, (84, 156, 104))) for hurt in (False, True)}
