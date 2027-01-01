# Containers for ships, in three colours.
from things.things import *
from things.supplies import container

def ship(part, colour):
    def make():
        v = Thing(size=512); v.on(part); a, b, h = 56., 13.4, 14.3
        v.add(block(a, b, h, .12), lambda c: container(c, (a / 2, b / 2, h / 2), colour, .9, 2.3), put((0, .1, .3))); frame = lambda c: (c.lay(c.all, colour), worn(c, c.all, rgb(110, 62, 40), 3, .5, .5), c.__setattr__('rough', np.full(len(c.a), .6)))
        v.add(block(1.1, 1.1, h - .3, .18), frame, [put((x, y + .1, .4)) for x in (a / 2 - .4, -a / 2 + .4) for y in (b / 2 - .4, -b / 2 + .4)], fine=.6); v.add(block(a - 1.4, .9, .9, .15), frame, [put((0, y + .1, z)) for y in (b / 2 - .3, -b / 2 + .3) for z in (.3, h - .6)], fine=.6)
        v.add(block(.9, b - 1.4, .9, .15), frame, [put((x, .1, z)) for x in (a / 2 - .3, -a / 2 + .3) for z in (.3, h - .6)], fine=.6); v.add(block(1.5, 1.5, 1.2, .12), colour * .62, [put((x, y + .1, z)) for x in (a / 2 - .45, -a / 2 + .45) for y in (b / 2 - .45, -b / 2 + .45) for z in (0, h - .7)], fine=.7)
        v.round([(0, 0), (0, .2), (h - 2.4, .2), (h - 2.4, 0)], [put((a / 2 + .25, y, 1.3), UP) for y in (-4.4, -1.8, 2., 4.6)], rgb(178, 176, 170), 5, 0., fine=.6); v.add(block(.3, .9, .5, .06), rgb(190, 188, 182), [put((a / 2 + .35, y, 5.4)) for y in (-3.6, 2.8)]); return v
    return make

ALL = {'pmcontainr1': ship('PMCONTAINR1', rgb(232, 92, 84)), 'pmcontainr2': ship('PMCONTAINR2', rgb(108, 168, 214)), 'pmcontainr3': ship('PMCONTAINR3', rgb(108, 200, 132))}
