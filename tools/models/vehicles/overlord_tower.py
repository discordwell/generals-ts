# What stands on the Overlord with his speaker tower: a mast with three large horns, a thin aerial over it, and the low house of whoever speaks.
from vehicles.overlord_parts import *

REPLACES, DAMAGED = 'nvovrlrd_s', 'nvovrlrd_sd'

def make(hurt=False):
    v = Giant(main); v.look.update(RIDES, bright=.95); lean = None
    if hurt: v.hits, v.haze = [(5, 2.2, 2.6, 2.7, 1.2), (-3, -1.6, 8, 2.2, 0), (3.4, -7.4, 2.4, 1.8, 0)], .5; v.look['bright'] = .96; lean = about_((-3, 0, 0), ('x', 6), ('y', 3)) @ put((.5, 0, .4))
    v.on('SPEAKER01')
    def deck(c): main(c); top = c.N[:, 2] > .9; [tile(c, (-1, 9), y, tint, top, .7) for y, tint in (((-2.9, 2.9), DEEP), ((2.9, 9), FRESH), ((-9, -2.9), FRESH))]; c.lay(.5 * (c.N[:, 2] < .9) * step(3.4, 3.5, np.abs(c.y)) * step(5.6, 5.5, np.abs(c.y)), DEEP); rivets(c, [(x, y, 2.6) for x in (2.3, 6.3) for y in (-7, 7)], .24)
    casemate(v, [(8.1, 8.9), (.6, 8.9), (.6, -8.9), (8.1, -8.9)], [(-.3, 0), (1.9, .9), (2.6, 1.7)], [(7.7, y, 3.6, 0) for y in (4.1, -4.1)] + [(4.3, s * 8.5, 2.6, s * 90) for s in (1, -1)], deck)
    for y in (5, -5): lid(v, put((4.3, y, 2.55)), 1.3)
    v.box((2.2, 6.4), (-2.3, 2.3), (2.5, 2.72), lambda c: (light(c), slots(c, (2.6, 6), (-1.9, 1.9), 5, 'y', frame=.05, colour=PALE * 1.1)), top=.08)
    if hurt: crater(v, put((5, 1.6, 2.6)), 1.2, 5)
    v.on('SPEAKER01', lean=lean); r = lambda a, b, y, z: [(a, y, z), (b, y, z), (b, -y, z), (a, -y, z)]
    def foot(c): light(c); wall = np.abs(c.N[:, 1]) > .7; c.col = c.col * (1 + .3 * wall)[:, None]; red_star(c, c.a + 3.2, c.c - 2.75, 1.95, wall, 1.6)
    v.add(solid([r(1.4, -7.8, 3.7, -.3), r(-.9, -6, 2.1, 6)], .24), foot); plate(v, (-6.93, 0, 2.75), (1.15, 2.75), lambda c: (c.lay(c.all, GREEN * 1.5), ladder(c, c.b, c.c, .9, (-2.5, 2.5), c.LN[:, 0] > .7, 1.)), (-.962, 0, .275), .12, w=.04)
    loudspeakers(v, -3, 6, 20.9, hurt, (1.2, -2.6, 20.4) if hurt else None)
    return v
