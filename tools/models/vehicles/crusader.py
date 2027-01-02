# The Crusader, America's main tank: long and low, skirts before its tracks, a flat turret of plates with a long gun in a sleeve.
from vehicles.kit import *
from vehicles.crusader_parts import CHAR, STAIN, Tank, against, armour, badge, chevron, hinged, panel, rivets, sides, singe, smashed, straps, worn

REPLACES, DAMAGED = 'avleopard', 'avleopard_d'
SAND, PALE, OLIVE, SLEEVE, BARREL = rgb(166, 157, 133), rgb(185, 177, 155), rgb(124, 117, 95), rgb(134, 108, 79), rgb(212, 206, 192); WALL = rgb(92, 86, 68)
ROAD = [(x, 1.75) for x in (-8.4, -5.1, -1.8, 1.5, 4.8, 8.1)]; IDLER, DRIVE = (11.9, 3.75, 1.1), (-10.6, 3.7, 1.15)
PLAN = [(8.2, 1.9), (8.2, -1.9), (5.4, -5), (1.2, -5.6), (.4, -6.9), (-4.4, -6.9), (-6.6, -4.8), (-8.2, -3.2), (-8.2, 3.2), (-7.5, 4.6), (-4.3, 6.4), (.4, 6.4), (1.4, 5.6), (5.4, 5)]          # of the turret, from above

LEVELS = [(6.9, 1), (7.4, 0), (9.44, .82), (9.6, 1.04)]                   # of its height, and how far its sides have moved inwards there; the last step is the pale edge of the roof

def make(hurt=False):
    main, dark, side = coat(SAND, PALE, OLIVE), coat(OLIVE, SAND * .9, OLIVE * .85), coat(SAND * .92, SAND, OLIVE)
    v = Tank(main, ring=(.5, 0)); hull, turret, gun = None, None, [(7.6, 0, 8.4), (28.9, 0, 9.7)]
    if hurt:
        v.fires = [(3.2, 3.6, 9.6, 3.4, .95), (4.4, 7, 5.7, 3.1, 0), (-12.8, 1.8, 7.5, 3.8, 0), (11.4, -6.1, 5.5, 1.9, 0)]          # a shell has gone in through the turret's roof and burnt down to the fender, the engine has burnt, and the right front corner is scorched
        hull = put((0, 0, .1), turned(('x', 1.5))); turret = put((.3, 0, .3), turned(('x', -1.2), ('y', -.8))); gun = [(7.6, 0, 8.65), (28.9, 0, 10.1)]

    v.leans = dict(hull=hull, turret=turret, gun=gun)                    # for what its crew brings along
    def wear(c, pale, rub=.6, stain=.45, *more, **k): worn(c, pale, rub, stain * (.3 if hurt else 1), *more, **k)          # brown stains beside soot look like camouflage

    # The hull: a tub between the tracks, a ledge before the turret, below it a step with two lids, a raised deck over the engine
    v.on('CHASSIS', lean=hull)
    v.hull([(-14.6, 5.4), (-12.8, 2), (10.4, 2), (12.5, 3.9), (12.3, 4.5)], 5.3, dark, fine=.5)
    def deck(c): main(c); wear(c, PALE * 1.1, .8, .6, (.5, 1, 1)); gaps(c, np.where(c.x > 9.3, c.y, 9))
    v.hull([(-15, 6), (-14.6, 5.1), (12.5, 4.1), (12.65, 4.9), (9, 5.6), (8.4, 6.5), (-7.6, 6.6), (-8.8, 7), (-15, 6.9)], 5.35, deck)
    v.hull([(7.7, 6.4), (9.2, 5.5), (9.3, 5.85), (8.75, 6.72), (7.7, 6.72)], 5.3, lambda c: (c.lay(c.all, PALE * 1.28), wear(c, PALE * 1.3, .4, .3, (1, .5, 1), 9)))
    def fender(c):
        main(c); c.col *= 1.08; wear(c, PALE * 1.2, .9, .85, (.55, 1, 1), more=1.3 * sum(np.exp(-((c.x - x) / 1.2) ** 2) for x in (-3.9, 3.8, 11.4)) + .9 * step(6.5, 5.6, np.abs(c.y)) + .5, fade=.8); gaps(c, c.x + 3.9, c.x - 3.8); rivets(c, [(x, s * 8.1, 5.6) for x in range(-11, 12, 2) for s in (1, -1)])
        # The flaps in front are pale above and rusty below, with a dark edge all round and a bolt
        on = step(12.25, 12.4, c.x); low = step(5.35, 4.6, c.z + 1.3 * (cloud(c.P * V(1, 1, .5), .7, 12, 3) - .5)); c.lay(on, mix(np.broadcast_to(PALE * 1.12, c.col.shape), STAIN * 1.15, .8 * low))
        d = np.min([np.abs(c.x - 12.35), np.abs(c.x - 13.62), np.abs(np.abs(c.y) - 5.38), np.abs(np.abs(c.y) - 8.52)], 0); c.lay(on * .75 * np.exp(-(d / .13) ** 2), DARK); rivets(c, [(13.05, s * 7.75, 5.1) for s in (1, -1)], .3)
    flap = [(12.3, 5.2), (13.5, 4.3), (13.7, 4.5), (12.5, 5.6)]; bent = [(11.2, 5.2), (12.6, 5.7), (12.8, 6.2), (11.3, 5.6)]
    for s, end in ((1, bent if hurt else flap), (-1, flap)): v.hull([(-12, 5.2), *end, (-12, 5.6)], (5.3, 8.6), fender, at=FLIP if s < 0 else None)
    def apron(c): side(c); wear(c, PALE, .6, .5, (1, 1, .5), 12); chevron(c, 7.9, 5.3, 3.3, 2.15, .8); bolts(c, [(x + .5, 8.5, 3.3) for x in range(-11, 12, 2)])
    skirt = lambda a, b, **k: v.hull([(a, 5.45), (a, 3.5), (a + .5, 3), (b - .5, 3), (b, 3.5), (b, 5.45)], (8.15, 8.5), apron, **k)
    skirt(-11.7, -4.2, both=True); skirt(4, 11.7, both=not hurt)
    if hurt: skirt(-3.8, 3.6, at=hinged((3.4, 8.3, 5.3), ('y', -13), ('x', 4)))                                                        # one hangs on its front corner, and two are gone on the right
    else: skirt(-3.8, 3.6, both=True)
    v.on('CHASSIS')                                                      # wheels stand in their track, however the hull leans
    def disc(c): c.lay(c.all, PALE * 1.7); c.spared = .75
    v.wheel([(x, 6.9, z) for x, z in ROAD], 1.42, 2.4, disc, tyre=.3, deep=.14); v.wheel([(IDLER[0], 6.9, IDLER[1])], 1.1, 2.4); v.cog((DRIVE[0], 6.9, DRIVE[1]), 1.15, 2.4)
    v.track(('TREADSL01', 'TREADSR01'), [(x, z, 1.42) for x, z in ROAD] + [IDLER, DRIVE], (5.6, 8.1))
    v.on('CHASSIS', lean=hull)
    # On the step two large lids, the driver's with his periscopes; on the nose lamps and hooks
    slope = lambda x, y: put((x, y, 5.6 - (x - 9) * .192), turned(('y', 10.9)))
    def lid(c): c.lay(c.all, PALE); wear(c, PALE * 1.12, .5, .5, seed=14); c.lay(step(.14, .08, c.c), DARK)
    for y in (2.75, -2.75): v.stack([(1.15, 1.25), (.7, 1.75), (-1.05, 1.75), (-1.05, -1.75), (.7, -1.75), (1.15, -1.25)], [(-.1, 0), (.26, 0), (.34, .12)], lid, at=slope(10.85, y))
    v.box((-.2, .25), (-.38, .38), (.3, .62), lambda c: (main(c), c.lay(step(.9, .95, c.LN[:, 0]), GLASS)), at=[slope(11.1, 2.75 + y) for y in (-1, 0, 1)], w=.06)
    v.handle((10.3, -3.6, 5.6), (10.3, -1.9, 5.6), (0, 0, .35), OLIVE)
    v.round([(-.5, .3), (.1, .42), (.22, .34), (.22, 0)], put((12.2, 4.6, 5.3)), lambda c: (main(c), c.lay(step(.2, .21, c.a), PALE * 1.2)), both=True, cols=10)
    v.hull([(11, 2.8), (12.5, 2.8), (12.5, 3.3), (11, 3.6)], (3.2, 3.7), STEEL, both=True)
    # Boxes on the fenders; behind, a vent and lamps
    def chest(c): dark(c); wear(c, SAND, .7, .3, seed=17)
    for a, b in ((-11, -7.4), (-7.2, -3.6)): v.box((a, b), (5.5, 7.5), (5.5, 6.5), chest, both=True)
    v.box((-.2, .2), (-3.4, 3.4), (-.7, .7), lambda c: (c.lay(c.all, STEEL * .7), c.lay(.5 + .5 * np.sin(c.c * 13), DARK)), at=[put((-14.9, 0, 4.9), turned(('y', 21)))])
    v.round([(0, .3), (.15, .26), (.15, 0)], put((-14.9, 4.5, 6.2), turned(('z', 180))), rgb(150, 50, 36), both=True, cols=8, w=0)

    # Over the engine a broad frame in the army's colour, in it a pale step, and in that a narrow dark slot with fine bars
    v.on('HOUSECOLOR02', lean=put((.1, 0, .06), turned(('x', -1), ('y', .5))) if hurt else None)
    def slot(c):
        main(c); d = np.maximum(np.abs(c.x + 12.65) - .95, np.abs(c.y) - 3.5); bar = step(.44, .48, cloud(np.c_[c.x * .5, np.floor(c.y / .5) * 2.7, c.x * 0], 1, 6, 1)) if hurt else 1; on = (c.N[:, 2] > .9) * step(.06, -.06, d); t = c.y / .5 % 1
        c.lay(on, DARK * .7); c.lay(on * bar * step(-.02, -.16, d) * band(.4, .8, t, .1), mix(STEEL * 1.15, STEEL * .6, step(.35, .85, t)) * (1.25 if hurt else 1)); c.col = c.col * (1 - .4 * np.exp(-(d / .14) ** 2))[:, None]; c.lies -= on; c.spared = on
    v.hull([(-14.95, 6.2), (-9.2, 6.4), (-9, 6.9), (-9.3, 7.3), (-15, 7.3), (-15.25, 7)], 5.3, army); v.box((-14.4, -10.85), (-4.25, 4.25), (7.2, 7.46), lambda c: (main(c), wear(c, PALE))); v.box((-13.95, -11.35), (-3.9, 3.9), (7.4, 7.6), slot, fine=1.5)

    # The turret: plates with a badge on both cheeks, the commander's box with his lid, the gunner's sight, smoke, and what the crew carries outside
    v.on('TURRET', turns=True, lean=turret)
    def plates(c):
        main(c); wear(c, PALE * 1.17, .5, .75, (.6, .9, 1), 8, more=1.2 * np.exp(-((c.x - 1.4) / 1.1) ** 2) + .45, fade=.7); gaps(c, np.where((c.N[:, 2] > .97) & (c.y > -.7), c.x - 1.4, 9), np.where((c.N[:, 2] > .97) & (c.x > 1.4), np.abs(c.y + .1) - 2.3, 9))
        panel(c, (2.1, 4.7), (2.7, 4), .84, soft=.13); panel(c, (-5.6, -2.3), (3, 4.9), 1.13, soft=.13); armour(c, WALL, PALE * 1.18)
    v.stack(PLAN, LEVELS, plates, w=.07); v.round([(0, 4.6), (.9, 4.6), (.9, 0)], put((.5, 0, 6.2), UP), DARK, 20, fine=.3)          # it stands off from the hull on a dark ring
    # The commander's box: a large block whose outer wall goes on upwards from the turret's own
    def box(c): main(c); wear(c, PALE * 1.17, .5, .6, seed=3); c.lay((c.N[:, 2] > .97) * step(.06, -.06, np.maximum(np.abs(c.x + 5.3), np.abs(c.y + 1.6)) - .5), DARK); armour(c, WALL, PALE * 1.18)
    v.add(solid([sides([(.1, -.35), (.1, -6.9), (-4.4, -6.9), (-6.75, -4.66), (-6.75, -.35)], g, z) for z, g in ((7.5, (0, 0, 0, 0, 0)), (10.42, (.15, .74, .74, .15, .1)), (10.58, (.37, .96, .96, .37, .32)))], .07), box); v.hatch((-2.5, -3.1, 10.46), 1.45, .1)
    for i in (1, len(PLAN) - 1): badge(v, against(PLAN, i, *LEVELS[1:3]) @ put((.16 if i == 1 else -.16, 0, .03)), 2.55, 2.25, .65)
    v.box((-.2, .2), (-.35, .35), (0, .4), lambda c: (main(c), c.lay(step(.9, .95, c.N @ V(1, 0, 0)), GLASS, .15)), at=[put((-.75, y, 10.5)) for y in (-4.1, -3.1, -2.1)], w=.06)
    v.hatch((-.5, 3.5, 9.55), 1, .15)
    v.stack([(3.9, -2.2), (3.9, -3.6), (3.3, -4.1), (1.6, -4.1), (1.6, -2.2)], [(9.4, 0), (9.78, 0), (9.88, .12)], lambda c: (main(c), wear(c, PALE * 1.1, .7, 1, seed=11, more=.6)))
    v.hull([(1.9, 9.5), (6, 9.5), (6, 9.9), (5.6, 10.3), (1.9, 10.3)], (-1.5, 1.3))
    if hurt: smashed(v, (2.3, 5.2), (-1.1, .9), 10.3, 5, {0: (.55, 6), 1: (1, -4), 4: (.4, 14)})
    else: v.grille((2.3, 5.2), (-1.1, .9), 10.3, 5)
    def tubes(c): main(c); c.lay(step(.2, .15, np.hypot((c.a * 2 + 2) % 1 / 2 - .25, c.b)) * (c.LN[:, 2] > .9), DARK)
    for i in (2, 12): v.box((-1, 1), (-.35, .35), (-.2, .5), tubes, at=[against(PLAN, i, *LEVELS[1:3]) @ put((0, .1, 0))], w=.1)
    # His stowage lies along the slanted corner on the left: brown ends, two straps, and the seam of a lid
    def stowage(c): c.lay(c.all, SAND * 1.02); wear(c, PALE, .6, .4, seed=17); c.lay(step(1.18, 1.26, np.abs(c.a)) * .9, STAIN * 1.1); gaps(c, np.where(np.abs(c.a) < 1.2, c.b - .42, 9)); straps(c, [np.abs(c.a) - .62], STAIN * .55); c.spared = .5
    v.box((-1.7, 1.7), (-.78, .78), (-.1, 1.1), stowage, at=[against(PLAN, 9, *LEVELS[1:3])], w=.13)
    v.tube([(-7.8, -3.3, 7.9), (-9.3, -3.2, 7.9), (-9.3, 3.2, 7.9), (-7.8, 3.3, 7.9)], .1, OLIVE); v.roll((-8.7, -3, 8.45), (-8.7, 1.2, 8.45), .55); v.can((-8.7, 2.2, 7.9), turned(('z', 90)), dark, size=(.7, 1, 1.5))
    v.on('HOUSECOLOR03', turns=True, lean=turret)
    v.hull([(6.8, 7.1), (8.5, 7.1), (7.9, 9.5), (6.9, 9.9), (5.9, 9.7)], 2.1, army)
    v.on('HOUSECOLOR04', turns=True, lean=turret)                        # the gunner's housing: its mouth is open in front, and behind it is a lid
    def housing(c): army(c); c.lay(step(.7, .8, c.LN[:, 0]) * step(.98, .92, np.abs(c.y - 1.4) - .12) * band(9.55, 10.5, c.z, .03), DARK * .6); gaps(c, np.where(c.N[:, 2] > .9, c.x + 4.2, 9), np.where(c.N[:, 2] > .9, c.x + 6.6, 9))
    v.hull([(-7.2, 9.4), (-1.9, 9.4), (-2.8, 10.72), (-7, 10.72)], (.05, 2.75), housing)
    v.hull([(-4.1, 10.6), (-2.75, 10.6), (-2.7, 10.86), (-4.1, 10.86)], (0, 2.8), army)

    # The gun: a thick sleeve, brown at the turret and sand before it, a long barrel with its smoke chamber, and the brake at its end
    v.on('BARREL01', turns=True)
    smoke = lambda c: singe(c, .8) if hurt else None
    def sleeve(c): c.lay(c.all, SLEEVE); c.lay(step(1.3, 3.9, c.a + 1.6 * (cloud(c.P, .8, 6, 2) - .5)), SAND * 1.16); c.lay(band(4.2, 4.5, c.a, .06), SLEEVE * .45); smoke(c)
    v.gun(*gun, [(0, 1.05), (.22, 1.05), (.235, .8)], sleeve, bore=0)
    v.gun(*gun, [(.2, .68), (.47, .66), (.51, .75), (.585, .75), (.625, .62), (.85, .58)], lambda c: (c.lay(c.all, BARREL * 1.04), gaps(c, c.a - 10.2, c.a - 13.2, c.a - 16.6), smoke(c)), bore=0)
    v.on('HOUSECOLOR05', turns=True)
    def brake(c):                                                        # two slots on each side reach up over its shoulder, and the mouth is burnt
        army(c); up = c.c / np.hypot(c.b, c.c); c.lay(band(.25, .72, (c.a - 18.35) / 1.15 % 1, .07) * band(18.35, 20.6, c.a) * band(-.5, .9, up, .05), CHAR); c.lay(step(20.85, 21.05, c.a + .5 * (cloud(c.P, 1, 4, 2) - .5)), CHAR)
    v.gun(*gun, [(.82, .62), (.835, .95), (.9, 1), (.962, .8), (1, .74)], brake)
    return v

def various(hurt=False): from vehicles import brought, rank_finds; return brought.crusader(rank_finds.crusader(make(hurt), hurt), hurt)
