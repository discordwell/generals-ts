# The Paladin, America's heavy tank: higher and broader than the Crusader, two prongs in front, heavy boxes before its rear wheels, a large turret in two blocks with the army's colour between them, a long gun, and behind on the roof the laser that shoots down missiles: an upright drum with a ring of dark panes under a pale cap.
from vehicles.crusader_parts import against, armour, badge, rivets, worn
from vehicles.kit import *
from vehicles.paladin_parts import Burnt, askew, breach, lens, lid, slot

REPLACES, DAMAGED = 'avpaladin', 'avpaladin_d'
SAND, PALE, OLIVE, SLEEVE, BARREL = rgb(181, 173, 146), rgb(214, 207, 182), rgb(126, 120, 97), rgb(146, 126, 98), rgb(214, 209, 196); WALL = rgb(104, 98, 78)
ROAD = [(x, 2.05) for x in (-9.9, -6.2, -2.5, 1.2, 4.9, 8.6)]; IDLER, DRIVE = (12.2, 3.5, 1.25), (-13, 3.4, 1.25)
FRONT = [(7.7, 2.5), (7.7, -2.5), (4.2, -7.7), (-2.6, -7.7), (-2.6, 7.7), (4.2, 7.7)]; REAR = [(-7.3, 6.1), (-7.3, -6.1), (-14.7, -6.1), (-16.1, -1.8), (-16.1, 1.8), (-14.7, 6.1)]          # the two blocks of the turret, from above
FRONT_UP, REAR_UP = [(7.7, 1), (8.4, 0), (10.92, 1.3), (11.1, 1.56)], [(7.7, .9), (8.4, 0), (11.72, 1.3), (11.9, 1.56)]          # and how far their sides have moved inwards at each height; the last step is the pale edge of the roof

def make(hurt=False):
    X = -1.1 if hurt else 0                                              # the game's damaged one stands a little further back, with all its bones
    main, dark, side, cream = coat(SAND, PALE, OLIVE), coat(OLIVE, SAND * .85, OLIVE * .85), coat(SAND * .96, PALE, OLIVE), coat(PALE * 1.1, PALE * 1.15, PALE)
    v = Burnt(main, ring=(X - 1.1, 0)); v.look['side'] = .46; v.look['rim'] = .1; v.look['bright'] = 1.085; hull = turret = laser = put((X, 0, 0)); gun = [(5.5, 0, 9.3), (31.7, 0, 10.9)]
    if hurt:
        v.grime = .55; out = lambda i, x, y: tuple((against(*i) @ put((x, y, 0)))[:3, 3] + V(X, 0, 0)); back, cheek = (REAR, 2, *REAR_UP[1:3]), (FRONT, 5, *FRONT_UP[1:3])
        v.blazes = [((X + 1, -4.2, 11.1), 3.5, (-1, .42, .05), 18), (out(back, 0, .6), 3.2, (.35, .1, 1), 7), (out(cheek, 1.6, .2), 2.2, (-1, .15, .05), 8)]          # the lid that has blown open, its smoke drawn over the spine to the rear block; the hole behind; the shell in the left cheek
        v.dents = [(out(back, 0, 0), 1.9), (out(cheek, .2, .1), 1.45)]
        turret = hull @ askew((-1.1, 0, 8), (0, 0, 0), ('x', -1.5)); laser = turret @ askew((-10.2, 0, 12), (0, .3, -.35), ('x', -12), ('y', -5))
    v.leans = dict(hull=hull, turret=turret)                             # for what its crew brings along
    def studs(c, *places, r=.23): rivets(c, [(X + x, s * y, z) for x, y, z in places for s in (1, -1)], r)

    def wear(c, pale, rub, stain, *more, **k): worn(c, pale, rub, stain * (.3 if hurt else 1), *more, **k)          # brown stains beside soot look like camouflage

    # The hull: a tub between the tracks, a broad deck over them, its front slanted between two prongs
    v.on('CHASSIS', lean=hull)
    v.hull([(-16, 5.6), (-15.6, 2.9), (-14.6, 2.1), (9.2, 2.1), (11.1, 3.9), (11.3, 4.9)], 5.8, dark, fine=.5)
    def ledge(c): main(c); wear(c, PALE, .5, .3, (.6, .8, 1), 4); c.col = c.col * (1 - .7 * band(10.5, 10.95, c.a, .12) * (c.c > 5.9))[:, None]; studs(c, (11.45, 2.1, 6.05), (11.45, 4.9, 6.05))
    v.hull([(-16.3, 5.9), (-16, 5), (11.2, 4.5), (11.8, 5.1), (11.9, 5.7), (11.6, 6.05), (8.4, 6.05), (7.8, 7.1), (-13.4, 7.2), (-16.3, 6.5)], 5.9, ledge, w=.25)
    def wing(c): main(c); wear(c, PALE * 1.04, .6, .35, (.5, 1, 1), 6); gaps(c, c.a - 7.1, c.a + 9.6); studs(c, *((x, 8.36, 6.42) for x in range(-15, 14, 3)))
    def prong(c): wing(c); c.col = c.col * (1 + .12 * step(.5, .9, c.N[:, 0]))[:, None]; studs(c, *((15.3, y, z) for y in (6.25, 8.15) for z in (3.7, 5.9)), r=.26)
    for s in (1, -1):                                                    # over each track, and before it the prong: a square block with an upright face, between both a deep notch
        M = FLIP if s < 0 else np.eye(4); bent = askew((12, 7, 6), (0, .15, -.1), ('y', -11), ('x', 7)) if hurt and s > 0 else M
        v.hull([(-16.4, 5.8), (-16.1, 5.1), (11.7, 5.1), (11.7, 6.36), (-16, 6.45)], (5.7, 8.75), wing, at=M)
        v.hull([(11.5, 6.55), (11.5, 5.2), (13.7, 5.2), (14, 4.7), (14, 3), (14.3, 2.6), (14.9, 2.6), (15.35, 3.1), (15.35, 6.2), (15, 6.55)], (5.6, 8.85), prong, at=bent, w=.2)
    def deck(c): main(c); wear(c, PALE * 1.06, .7, .34, (.6, .8, 1), 11, more=.3); c.col = c.col * (1 + .35 * step(.35, .6, c.N[:, 0]))[:, None]; gaps(c, np.where(c.N[:, 2] > .9, np.minimum(np.abs(c.a - 7.2), np.abs(c.a + 8)), 9)); studs(c, *((x, y, 7.45) for x, y in ((9.1, 6.9), (9.1, 2.4), (5.6, 6.9), (-9.4, 6.8), (-12.3, 6.8), (-12.3, 2.4))))
    v.hull([(-13.9, 5.9), (10.75, 5.9), (10.15, 7.45), (-13, 7.3)], (8.1, 8.1, 7.45, 7.45), deck, w=.25)          # the thick plate that the turret turns over, a step above the bow
    lid(v, (8, -5.5, 7.4), .95, high=.08)                                # the driver's
    plate = lambda a, b, low=3.5, lead=0., **k: v.hull([(a, 5.4), (a, low + .4), (a + .4, low), (b - .4 - lead, low), (b - lead, low + .4), (b, 5.4)], (8.3, 8.75), side, **k)
    plate(1.9, 5.9, both=True); plate(6.1, 10.1, both=not hurt); plate(10.3, 14, 3.5, .8, both=not hurt); plate(-15.9, 1.7, 3.9, both=True)
    # Before the rear wheels a heavy box in two halves; its upper side has the army's colour
    halves = [(x, FLIP if s < 0 else askew((-6.4, 9, 4.4), (.3, .1, -.2), ('y', 11), ('x', -5)) if hurt and x[0] > -7 else np.eye(4)) for x in ((-13.6, -6.6, .9, 0), (-6.4, 1.5, 0, .9)) for s in (1, -1)]
    for (a, b, p, q), M in halves: v.hull([(a, 4.4), (a + p, 1.5), (b - q, 1.5), (b, 4.4)], (8.7, 10.2), side, at=M)
    def disc(c): c.lay(c.all, PALE * 1.45); c.spared = .7
    v.wheel([(x, 7.35, z) for x, z in ROAD], 1.7, 2.5, disc, cols=12, tyre=.28, deep=.16); v.wheel([(IDLER[0], 7.35, IDLER[1])], 1.25, 2.5, cols=12); v.cog((DRIVE[0], 7.35, DRIVE[1]), 1.3, 2.5, 8)
    v.track(('TREADSL01', 'TREADSR01'), [(X + x, z, 1.7) for x, z in ROAD] + [(X + x, z, r) for x, z, r in (IDLER, DRIVE)], (5.95, 8.3))
    # Hooks in front; on the sides boxes and a cable; behind, a vent and lamps
    v.hull([(10.8, 3.1), (12.3, 3.2), (12.3, 3.75), (11, 4.1)], (3.3, 3.9), STEEL, both=True)
    v.box((-14.9, -8.4), (6.9, 8.4), (6.4, 7.3), dark, both=True); v.tube([(9.6, -7.9, 6.5), (4, -8.45, 6.6), (-3, -8.4, 6.6), (-7.6, -8.1, 6.55)], .15, STEEL * 1.3, 4)
    v.box((-.15, .2), (-3.8, 3.8), (-.95, .95), lambda c: (c.lay(c.all, STEEL * 1.1), c.lay(band(.3, .8, (c.c / .5) % 1, .1) * (np.abs(c.b) < 3.5) * (np.abs(c.c) < .8), DARK)), at=[put((-15.9, 0, 4.1), turned(('y', 8), ('z', 180)))])
    v.round([(0, .36), (.15, .3), (.15, 0)], put((-16.3, 7.6, 5.8), turned(('z', 180))), rgb(150, 50, 36), both=True, cols=8, w=0)
    v.on('HOUSECOLOR03', lean=hull)
    for (a, b, *_), M in halves: v.hull([(a, 4.35), (b, 4.35), (b, 4.65), (a, 4.65)], (8.6, 10.3), army, at=M)

    # The turret: two blocks, and between them a saddle in the army's colour
    v.on('TURRET01', turns=True, lean=turret)
    def old(c, seed): main(c); wear(c, PALE * 1.08, .5, .3, (.7, .9, 1), seed, more=.2); armour(c, WALL, PALE * 1.06, seed)
    def block(c): old(c, 8); gaps(c, np.where(c.a > -2, np.abs(c.b) - 5.2, 9) if hurt else 9 * c.all); studs(c, (3.3, 2.9, 11.1), (3.3, 5.6, 11.1), (-1.9, 5.6, 11.1))
    def tail(c): old(c, 15); studs(c, (-8.3, 4, 11.9), (-13.9, .8, 11.9))
    v.round([(0, 6.3), (.9, 6.3), (.9, 0)], put((-1.1, 0, 7.1), UP), DARK, 18, fine=.3)
    v.stack(FRONT, FRONT_UP, block, w=.1); v.stack(REAR, REAR_UP, tail, w=.1)
    for i in (2, 4): badge(v, against(FRONT, i, *FRONT_UP[1:3]) @ put((0, .02, .03)), 2.75, 2.75, .92)                                     # a plain star on a plain shield, on both cheeks
    if hurt:
        def frame(c): c.lay(c.all, PALE * 1.6); c.spared = .8
        for x, y, long, t in ((-1.5, 0, 2.9, 2), (-.05, -1.42, 3.2, 96), (-1.1, 1.5, 1.1, 66)): v.box((-.22, .22), (-long / 2, long / 2), (-.05, .24), frame, at=[against(*back) @ put((x, y, 0), turned(('z', t)))], w=.06, fine=.8)          # what is left of the vent's pale frame
        breach(v, against(*back) @ put((.35, .15, .03)), 3.9, 2.9); breach(v, against(*cheek) @ put((.2, .1, .03)), 3, 2.3, (.8, 1.05, .62, .9, .7, 1, .58, .84, .95, .66), ((1, .8), (6, .5)))
    v.hull([(-8, 9), (5.6, 9), (7.7, 9.4), (6.6, 11.4), (-8, 11.4)], 2.3)                                                             # the spine
    v.hull([(6, 7.8), (8.5, 7.9), (8.8, 9.4), (7.5, 11.15), (6, 11.15)], 2.1, cream)                                                  # the shield round the gun
    v.hull([(-2.4, 11.2), (3.9, 11.2), (2.9, 12.35), (-2.4, 12.35)], 1.7, lambda c: (main(c), gaps(c, np.where(c.LN[:, 2] > .9, c.a + 1, 9)), c.lay(step(.3, .5, c.N[:, 0]) * step(1.35, 1.2, np.abs(c.b)) * band(11.55, 12.05, c.c), GLASS)))
    for s in (1, -1): lid(v, (-5.2, s * 1.1, 11.4), .95)
    for s in (1, -1):
        if hurt and s < 0: v.box((-1.3, 2.6), (-5.2, -3.2), (10.9, 11.15), DARK * .5, fine=.5); v.box((-1.7, 1.7), (-.06, .1), (-1.1, 1.1), dark, at=[put((.9, -5.9, 11.7), turned(('x', -38), ('z', 9)))])          # a lid blown open
        else: slot(v, (-1.4, 2.7), (s * 4.2 - .95, s * 4.2 + .95), 11.1, 5, main)
        slot(v, (-13.3, -11.2), (s * 3.1 - .8, s * 3.1 + .8), 11.9, 3, main, frame=.26)
    for i in (4,) if hurt else (2, 4): slot(v, (-1.45, 1.45), (-1.35, 1.35), 0, 4, PALE * 1.6, lie='x', frame=.42, high=.14, at=[against(REAR, i, *REAR_UP[1:3]) @ put((0, .05, 0))], tone=1.7)          # two large vents in pale frames, by which one knows him from behind
    def tubes(c): main(c); c.lay(step(.24, .18, np.hypot((c.a * 1.6 + 2) % 1 / 1.6 - .31, c.b)) * (c.LN[:, 2] > .9), DARK)
    v.box((-1.25, 1.25), (-.42, .42), (-.2, .5), tubes, at=[against(REAR, 1, *REAR_UP[1:3]) @ put((0, .2, 0))], w=.1)                                         # smoke
    v.roll((-12.6, 6.1, 9.1), (-8.3, 6.1, 9.1), .58)
    v.on('HOUSECOLOR01', turns=True, lean=turret)
    def saddle(c): army(c); gaps(c, np.where(c.LN[:, 2] > .9, c.a + 5, 9)); studs(c, *((x, y, 10.9) for x in (-6.7, -3.3) for y in (2.9, 5.3)))
    for s in (1, -1): v.stack([(-7.5, s * 1.9), (-2.5, s * 1.9), (-2.5, s * 6.3), (-7.5, s * 6.3)], [(8, .3), (8.5, 0), (10.2, 0), (10.9, .35)], saddle)

    # The laser, an upright drum: a pale foot, a ring, dark panes between pale bars, a ring, a dark joint, a domed cap. A small lens looks out of the pane in front.
    v.on('LASER', turns=True, lean=laser); M = put((-10.2, 0, 11.8), UP)
    def head(c): cream(c); c.col = c.col * (1 + .45 * step(.5, .1, c.N[:, 2]))[:, None]; c.lay(band(1.72, 3.28, c.a, .03) + band(3.66, 3.9, c.a, .03) + band(1.3, 1.44, c.a, .03) * .6, rgb(16, 18, 19)); c.lay(.5 * band(2.3, 2.9, c.a, .25) * band(-.35, .1, np.sin(np.arctan2(c.b, c.c) * 3.5 + 1), .3), rgb(74, 88, 90)); c.lies -= band(1.6, 3.9, c.a, .05); c.spared = .45
    v.round([(0, 2.05), (1.3, 1.82), (1.36, 1.94), (1.68, 1.92), (1.72, 1.6), (3.28, 1.5), (3.32, 1.8), (3.64, 1.78), (3.72, 1.55), (3.88, 1.7), (4.15, 1.62), (4.55, 1.2), (4.9, 0)], M, head, 16, w=.05)
    v.box((-.25, .25), (-.1, .3), (1.66, 3.36), lambda c: (c.lay(c.all, PALE * 1.9), setattr(c, 'spared', .6)), at=[put((-10.2, 0, 11.8), turned(('z', 360 * (i + .5) / 7))) @ put((1.55, 0, 0), turned(('z', -90))) for i in range(7)], w=.06)
    v.gun((-9.2, 0, 14.3), (-8.15, 0, 14.38), [(0, .68), (.9, .68), (1, .6)], STEEL * .7, bore=0); lens(v, (-8.15, 0, 14.38), (-5.5, 0, 14.5), .5)

    # The gun: its pale root, a thick worn sleeve in bands with a pale ring before it, a long barrel, the brake at its end
    v.on('BARREL01', turns=True, lean=hull)
    def sleeve(c): c.lay(c.all, SLEEVE); c.lay(.75 * step(.42, .6, cloud(c.P * V(1.6, .5, .5), .5, 12, 2)), SAND); c.lay(.8 * (band(5.9, 7.1, c.a, .25) + band(8.8, 9.7, c.a, .2)), SLEEVE * V(.66, .6, .54)); c.lay(step(11.15, 11.2, c.a), PALE * 1.05); gaps(c, (c.a - 11.15) * .8, c.a - 7.1)
    v.gun(*gun, [(.19, .9), (.2, 1.4), (.425, 1.45), (.43, 1.55), (.455, 1.55), (.46, 1)], sleeve, bore=0); v.gun(*gun, [(0, 1.02), (.3, 1.02), (.4, .9), (.62, .85), (.8, .8)], lambda c: (c.lay(c.all, BARREL), c.lay(step(5.4, 3.6, c.a) * .25, SAND)), bore=0)
    v.on('HOUSECOLOR02', turns=True, lean=hull)
    v.gun(*gun, [(.735, .8), (.74, 1.2), (.9, 1.25), (1, .9)], lambda c: (army(c), c.lay(band(.3, .8, (c.a - 20.9) / 1.6 % 1, .08) * band(20.9, 24.1, c.a) * step(.5, .68, np.abs(c.b)) * step(-.75, -.5, c.c), DARK * .8), c.lay(.6 * step(25.3, 26.1, c.a), DARK)))
    return v

def various(hurt=False): from vehicles import brought, rank_finds; return brought.paladin(rank_finds.paladin(make(hurt), hurt), hurt)
