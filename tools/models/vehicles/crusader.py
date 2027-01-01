# The Crusader, America's main tank: long and low, skirts before its tracks, a flat turret of plates with a long gun in a sleeve.
from vehicles.kit import *

REPLACES, DAMAGED = 'avleopard', 'avleopard_d'
SAND, PALE, OLIVE, SLEEVE, BARREL = rgb(166, 157, 133), rgb(185, 177, 155), rgb(124, 117, 95), rgb(134, 108, 79), rgb(212, 206, 192)
ROAD = [(x, 1.75) for x in (-8.4, -5.1, -1.8, 1.5, 4.8, 8.1)]; IDLER, DRIVE = (11.9, 3.75, 1.1), (-10.6, 3.7, 1.15)
PLAN = [(8.2, 1.9), (8.2, -1.9), (5.4, -5), (1.2, -5.6), (.4, -6.9), (-4.4, -6.9), (-6.6, -4.8), (-8.2, -3.2), (-8.2, 3.4), (-6.6, 5.4), (-4.6, 6.4), (.4, 6.4), (1.4, 5.6), (5.4, 5)]          # of the turret, from above

def make(hurt=False):
    main, dark, side = coat(SAND, PALE, OLIVE), coat(OLIVE, SAND * .9, OLIVE * .85), coat(SAND * .92, SAND, OLIVE)
    v = Vehicle(main, ring=(.5, 0)); v.look['dusty'] = .5; hull, turret, gun = None, None, [(7.6, 0, 8.4), (28.9, 0, 9.7)]
    if hurt:
        v.soot = [(-11.5, 1.5, 7.4, 6.5), (-3, -5, 10, 5), (5, 5, 9, 4.5), (11, 7, 5, 4), (10, -6, 5, 5), (-4, 9, 4, 5), (16, 0, 9, 3), (-8, 7, 7, 4)]; hull = put((0, 0, .1), turned(('x', 1.5))); turret = put((.3, 0, -.05), turned(('x', -2), ('y', -1))); gun[1] = (28.9, 0, 10.1)

    # The hull: a tub between the tracks, a slanted front, a raised deck over the engine
    v.on('CHASSIS', lean=hull)
    v.hull([(-14.6, 5.4), (-12.8, 2), (10.4, 2), (12.5, 3.9), (12.3, 4.5)], 5.3, dark, fine=.5)
    v.hull([(-15, 6), (-14.6, 5.1), (12.5, 4.1), (12.5, 4.6), (8.3, 6.5), (-7.6, 6.6), (-8.8, 7), (-15, 6.9)], 5.35)
    def fender(c): main(c); c.lay(step(12.2, 12.5, c.x) * .7, PALE); gaps(c, c.x + 3.9, c.x - 3.8, c.x - 12.2); bolts(c, [(x, 8.15, 5.6) for x in range(-11, 12, 2)])
    flap = [(12.3, 5.2), (13.5, 4.3), (13.7, 4.5), (12.5, 5.6)]; bent = [(11.2, 5.2), (12.6, 5.7), (12.8, 6.2), (11.3, 5.6)]
    for s, end in ((1, bent if hurt else flap), (-1, flap)): v.hull([(-12, 5.2), *end, (-12, 5.6)], (5.3, 8.6), fender, at=FLIP if s < 0 else None)
    skirt = lambda a, b, **k: v.hull([(a, 5.45), (a, 3.5), (a + .5, 3), (b - .5, 3), (b, 3.5), (b, 5.45)], (8.15, 8.5), side, **k)
    skirt(-11.7, -4.2, both=True); skirt(4, 11.7, both=not hurt)
    if hurt: skirt(-3.8, 3.6, at=put((-.4, .2, -.7), turned(('x', -4), ('y', 8))))                                                    # one hangs, and two are gone on the right
    else: skirt(-3.8, 3.6, both=True)
    v.wheel([(x, 6.9, z) for x, z in ROAD], 1.42, 2.4); v.wheel([(IDLER[0], 6.9, IDLER[1])], 1.1, 2.4); v.cog((DRIVE[0], 6.9, DRIVE[1]), 1.15, 2.4)
    v.track(('TREADSL01', 'TREADSR01'), [(x, z, 1.42) for x, z in ROAD] + [IDLER, DRIVE], (5.6, 8.1))
    # On its slanted front: the driver's lid, a strip against splashes, spare links, lamps, hooks
    slope = lambda x, y: put((x, y, 6.5 - (x - 8.3) * .452), turned(('y', 24.3)))
    v.stack([(1, .9), (-.7, 1.3), (-.7, -1.3), (1, -.9)], [(-.1, 0), (.22, .05)], at=slope(10.5, -2.6)); v.box((-.12, .12), (-5, 5), (-.1, .3), at=[slope(8.9, 0)])
    v.box((-.5, .5), (-.5, .5), (-.1, .22), STEEL, at=[slope(10.9, y) for y in (1.5, 2.6, 3.7)])
    v.round([(-.5, .3), (.1, .42), (.22, .34), (.22, 0)], put((12, 4.5, 5)), lambda c: (main(c), c.lay(step(.2, .21, c.a), PALE * 1.2)), both=True, cols=10)
    v.hull([(11, 2.8), (12.5, 2.8), (12.5, 3.3), (11, 3.6)], (3.2, 3.7), STEEL, both=True)
    # Boxes on the fenders; behind, a vent and lamps
    for a, b in ((-11, -7.4), (-7.2, -3.6)): v.box((a, b), (5.5, 7.6), (5.5, 6.5), dark, both=True)
    v.box((-.2, .2), (-3.4, 3.4), (-.7, .7), lambda c: (c.lay(c.all, STEEL * .7), c.lay(.5 + .5 * np.sin(c.c * 13), DARK)), at=[put((-14.9, 0, 4.9), turned(('y', 21)))])
    v.round([(0, .3), (.15, .26), (.15, 0)], put((-14.9, 4.5, 6.2), turned(('z', 180))), rgb(150, 50, 36), both=True, cols=8, w=0)

    v.on('HOUSECOLOR02', lean=put((.2, 0, .25), turned(('x', -2), ('y', 1.5))) if hurt else None)
    v.hull([(-14.9, 5.9), (-8.9, 6.4), (-8.7, 6.9), (-9, 7.3), (-15, 7.3), (-15.25, 7)], 5.4, army); v.box((-13.9, -10.1), (-3.9, 3.9), (7.2, 7.5)); v.grille((-13.2, -10.8), (-3.3, 3.3), 7.5, 8, lie='x')

    # The turret: plates, the commander's box with his lid, the gunner's sight, smoke, and what the crew carries outside
    v.on('TURRET', turns=True, lean=turret)
    def plates(c): main(c); gaps(c, np.where((c.N[:, 2] > .9) & (c.y > -.7), c.x - 1.4, 9), np.where((c.N[:, 2] > .9) & (c.x > 1.4), np.abs(c.y + .1) - 2.3, 9))
    v.stack(PLAN, [(6.9, 1), (7.6, 0), (9.6, 1.2)], plates, w=.2); v.round([(0, 5.4), (.7, 5.4), (.7, 0)], put((.5, 0, 6.4), UP), DARK, 20, fine=.3)          # it stands off from the hull on a dark ring
    v.stack([(.2, -.7), (.2, -4), (-.8, -5.2), (-4.2, -5.3), (-5.6, -4), (-5.6, -.7)], [(8.3, 0), (10.1, 0), (10.6, .5)]); v.hatch((-3, -2.9, 10.55), 1.15, .15)
    v.box((-.2, .2), (-.35, .35), (0, .4), lambda c: (main(c), c.lay(step(.9, .95, c.N @ V(1, 0, 0)), GLASS)), at=[put((-1.3, y, 10.45)) for y in (-4, -3, -2)], w=.06)
    v.hatch((-.5, 3.5, 9.55), 1, .15)
    v.hull([(1.9, 9.5), (6, 9.5), (6, 9.9), (5.6, 10.3), (1.9, 10.3)], (-1.5, 1.3)); v.grille((2.3, 5.2), (-1.1, .9), 10.3, 5)
    def tubes(c): main(c); c.lay(step(.2, .15, np.hypot((c.b * 2 + 2) % 1 / 2 - .25, c.c)) * (c.LN[:, 0] > .9), DARK)
    for s in (1, -1): v.box((-.6, .5), (-1, 1), (-.35, .35), tubes, at=[put((3.9, s * 4.75, 8.5), turned(('y', -14), ('z', s * 55)))], w=.1)
    v.box((-6.6, -2.2), (5.6, 7.1), (7.6, 9.1), dark, turn=turned(('z', 22)))
    v.tube([(-7.8, -3.3, 7.9), (-9.3, -3.2, 7.9), (-9.3, 3.2, 7.9), (-7.8, 3.3, 7.9)], .1, OLIVE); v.roll((-8.7, -3, 8.45), (-8.7, 1.2, 8.45), .55); v.can((-8.7, 2.2, 7.9), turned(('z', 90)), dark, size=(.7, 1, 1.5))
    v.on('HOUSECOLOR03', turns=True, lean=turret)
    v.hull([(6.8, 7.1), (8.5, 7.1), (7.9, 9.5), (6.9, 9.9), (5.9, 9.7)], 2.1, army)
    v.on('HOUSECOLOR04', turns=True, lean=turret)
    v.box((-7.2, -2), (.2, 2.6), (9.4, 10.7), army, top=.15)

    # The gun: a thick sleeve, a long barrel with its smoke chamber, and the brake at its end
    v.on('BARREL01', turns=True)
    v.gun(*gun, [(0, 1.05), (.22, 1.05), (.235, .8)], SLEEVE, bore=0); v.gun(*gun, [(.2, .68), (.5, .66), (.505, .76), (.6, .76), (.605, .62), (.85, .58)], BARREL, bore=0)
    v.on('HOUSECOLOR05', turns=True)
    v.gun(*gun, [(.82, .6), (.83, .92), (1, .75)], lambda c: (army(c), c.lay(band(.3, .7, (c.a - 18.2) / 1.2 % 1, .08) * band(18.2, 20.6, c.a) * step(.3, .15, np.abs(c.c)), DARK)))
    return v
