# The Crusader, America's main tank: long and low, skirts before its tracks, a flat turret of plates with a long gun in a sleeve.
from vehicles.kit import *

REPLACES, DAMAGED = 'avleopard', 'avleopard_d'
SAND, PALE, OLIVE, SLEEVE = rgb(158, 151, 130), rgb(178, 171, 150), rgb(122, 117, 96), rgb(132, 110, 82)
MUZZLE = (28.9, 0, 9.7)

def make(damaged=False):
    v = Vehicle(coat(SAND, PALE, OLIVE), ring=(.5, 0), damaged=damaged)

    # The hull: a tub between the tracks, a slanted front, a raised deck over the engine
    v.on('CHASSIS')
    v.hull([(-14.6, 5.4), (-12.8, 2), (10.4, 2), (12.5, 3.9), (12.3, 4.5)], 5.3, fine=.5)
    v.hull([(-15, 6), (-14.6, 5.1), (12.5, 4.1), (12.5, 4.6), (8.3, 6.5), (-7.6, 6.6), (-8.8, 7), (-15, 6.9)], 5.35)
    v.hull([(-12, 5.2), (12.3, 5.2), (13.5, 4.3), (13.7, 4.5), (12.5, 5.6), (-12, 5.6)], (5.3, 8.6), both=True)                       # fenders
    for a, b in ((-11.7, -4.1), (-3.9, 3.7), (3.9, 11.7)): v.hull([(a, 5.45), (a, 3.5), (a + .5, 3), (b - .5, 3), (b, 3.5), (b, 5.45)], (8.15, 8.45), both=True)
    ROAD = [(x, 1.75) for x in (-8.4, -5.1, -1.8, 1.5, 4.8, 8.1)]
    v.wheel([(x, 6.9, z) for x, z in ROAD], 1.42, 2.4); v.wheel([(11.9, 6.9, 3.75)], 1.1, 2.4); v.cog((-10.6, 6.9, 3.7), 1.15, 2.4)
    v.track(('TREADSL01', 'TREADSR01'), [(x, z, 1.42) for x, z in ROAD] + [(11.9, 3.75, 1.1), (-10.6, 3.7, 1.15)], (5.6, 8.2))
    # Its front: the driver's lid, a strip against splashes, lamps, hooks
    front = turned(('y', 24.3)); slope = lambda x, y, up=0: put((x, y, 6.5 - (x - 8.3) * .452 + up), front)
    v.stack([(1, .9), (-.7, 1.3), (-.7, -1.3), (1, -.9)], [(-.1, 0), (.22, .05)], at=slope(10.5, -2.6)); v.box((-.12, .12), (-5, 5), (-.1, .3), at=[slope(8.9, 0)])
    v.box((-.6, .6), (-1.3, 1.3), (-.1, .25), STEEL * .8, at=[slope(10.8, 2.4)])
    v.round([(-.5, .3), (.1, .42), (.22, .34), (.22, 0)], [put((12.2, 4.5, 5.1))], both=True, cols=10); v.hull([(12.4, 2.9), (13.1, 2.9), (13.1, 3.5), (12.4, 3.7)], (3.2, 3.7), STEEL, both=True)
    # Boxes on the fenders, and the grille and plate behind
    for a, b in ((-11, -7.4), (-7.2, -3.6)): v.box((a, b), (5.5, 7.6), (5.5, 6.5), both=True)
    v.box((-14.2, -9.8), (-4.3, 4.3), (7.2, 7.5)); v.grille((-13.3, -10.7), (-3.5, 3.5), 7.5, 9, along='x')
    v.box((-15.3, -14.6), (-3.4, 3.4), (4.2, 5.4), DARK, turn=turned(('y', 22))); v.can((-13.9, 4.5, 2.6), both=True, size=(.8, 1.1, 1.7))

    v.on('HOUSECOLOR02')
    v.box((-15.1, -8.9), (-5.3, 5.3), (6.5, 7.3), army, top=.25)

    # The turret: plates, the commander's box with his lid, the gunner's sight, smoke, a rack behind
    v.on('TURRET', turns=True)
    plan = [(8.2, 1.9), (8.2, -1.9), (5.4, -5), (1.2, -5.6), (.4, -6.9), (-4.4, -6.9), (-6.6, -4.8), (-8.2, -3.2), (-8.2, 3.4), (-6.6, 5.4), (-4.6, 6.4), (.4, 6.4), (1.4, 5.6), (5.4, 5)]
    v.stack(plan, [(6.9, .35), (7.5, 0), (9.6, 1.2)], w=.2)
    v.stack([(.4, -.7), (.4, -4.4), (-.6, -5.5), (-4.4, -5.6), (-6.2, -4), (-6.2, -.7)], [(9.4, 0), (10.1, 0), (10.6, .5)]); v.hatch((-2.6, -3, 10.55), 1.25, .2)
    v.hatch((.9, 2.7, 9.55), 1.1)
    v.hull([(1.9, 9.5), (6, 9.5), (6, 9.9), (5.6, 10.3), (1.9, 10.3)], (-1.5, 1.3)); v.grille((2.3, 5.2), (-1.1, .9), 10.3, 6)
    for s in (1, -1): v.round([(0, .27), (.9, .27), (.8, .15), (.8, 0)], [put((4.9 - .62 * i, s * (4.95 + .12 * i), 8.5 + .1 * i), turned(('y', -25), ('z', s * 38))) for i in range(4)], STEEL, cols=8, w=0)
    v.box((-6.6, -2.2), (5.6, 7.1), (7.6, 9.1), OLIVE, turn=turned(('z', 22)))
    v.on('HOUSECOLOR03', turns=True)
    v.hull([(7.2, 7.1), (8.5, 7.1), (7.9, 9.5), (6.6, 9.5)], 1.9, army)
    v.on('HOUSECOLOR04', turns=True)
    v.box((-7, -2.2), (.4, 2.4), (9.4, 10.7), army, top=.15)
    gun = (7.6, 0, 8.4)
    v.on('BARREL01', turns=True)
    v.gun(gun, MUZZLE, [(0, 1.05), (.22, 1.05), (.235, .8)], SLEEVE, bore=0)
    v.gun(gun, MUZZLE, [(.2, .68), (.5, .66), (.505, .76), (.6, .76), (.605, .62), (.85, .58)], PALE * 1.05, bore=0)
    v.on('HOUSECOLOR05', turns=True)
    v.gun(gun, MUZZLE, [(.82, .6), (.83, .92), (1, .75)], army)
    return v
