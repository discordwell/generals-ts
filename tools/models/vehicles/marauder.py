# The Marauder, the heavy tank of the GLA: a long low hull with a ram before it and a chimney behind, its plates from many others; and three turrets, a better gun with each piece of scrap: an upright drum under a flat notched lid, a welded box, and a tall wide block with two guns and a rail of pipe behind it.
from vehicles.kit import *
from vehicles.marauder_parts import Sets, against, bedroll, block, bordered, brake, cupola, disc, hatchbox, lamps, lid, notched, patch, pierced, ribbed, rusty, scorched, slats, sleeve, stained, tilt, turret, wall

REPLACES, DAMAGED = 'uvmarauder', 'uvmarauder_d'
SAND, PALE, EARTH, BRASS = rgb(199, 171, 108), rgb(216, 195, 140), rgb(146, 116, 68), rgb(176, 142, 88)
IRON, TIN, PRIMER, OLIVE = rgb(168, 163, 150), rgb(186, 183, 175), rgb(168, 122, 84), rgb(136, 128, 86)
SETS = dict(one=(('TURRET', 'BARREL01', 'HOUSECOLOR02'), (6.3, 0)), two=(('TURRETUP01', 'HOUSECOLOR03', 'BARRELUP0101', 'HOUSECOLOR04'), (7.4, .3)),
            three=(('TURRETUP02', 'HOUSECOLOR07', 'BARRELUP0201', 'HOUSECOLOR05', 'BARRELUP0202', 'HOUSECOLOR06'), (4.9, -.05)))
SEEN, BEHIND = [(x, 2.03) for x in (-7.3, -3.3)], [(x, 2.03) for x in (.7, 4.7, 8.7)]; IDLER, DRIVE = (11.9, 2.75, 1.2), (-10.3, 2.75, 1.15)          # wheels one sees whole, and those behind the skirts

def make(hurt=False):
    main, dark, pale = coat(SAND, PALE, EARTH), coat(EARTH, SAND * .9, EARTH * .85), coat(PALE, PALE * 1.06, SAND)
    iron, tin, primer, olive, brass = coat(IRON, TIN, IRON * .85), coat(TIN, TIN * 1.1, IRON * .9), coat(PRIMER, PRIMER * 1.15, RUST), coat(OLIVE, SAND * .9, OLIVE * .85), coat(BRASS, SAND, EARTH)
    def old(c, paint=main, much=.5): paint(c); rusty(c, much)
    def dull(c, paint, much=.5, k=.45): old(c, paint, much); c.col = c.col * (1 - k * np.exp(-(c.edge / .14) ** 2))[:, None]; c.bare = c.all          # of a thin plate on a dark wall: no light on its edges, which would be a row of dots from above
    sheet, worn = lambda c: old(c, iron, .6), lambda c: dull(c, main, .5, .1)
    def lidded(c): c.lay(c.all, mix(PALE, TIN, .45) * 1.1); rusty(c, .3)
    def hatch(c): c.lay(c.all, rgb(214, 208, 172)); c.lay(step(.52, .68, cloud(c.P, .5, 13, 2)) * .4, EARTH * 1.2)
    def frame(c): c.lay(c.all, TIN * 1.25)
    def pipe(c): c.lay(c.all, TIN * (.95 if hurt else 1.15)); rusty(c, .5 if hurt else .35)
    sooty = lambda a, b, k: scorched(tin, a, b, k) if hurt else tin                                                                   # soot drawn out along a barrel from its jacket on, and a burnt patch on a jacket
    burnt = lambda paint, at, r, k: scorched(paint, at - r, at + r, k, True) if hurt else paint
    v = Sets(main, SETS); right = lambda s: FLIP if s < 0 else np.eye(4); bent = lambda *k: tilt(*k) if hurt else np.eye(4)
    if hurt:
        v.singed = .15; v.burns = [(-14.2, 2, 7.3, 3.7), (1.2, 5.4, 7, 2.2), (11.4, -3, 6, 2), (-4.4, 8.6, 5.4, 2.9), (9.6, 10, 5.4, 1.2), (2.6, -9, 5.4, 2.3), (15.6, 5, 2, 1.4), (-16.5, -4, 5, 1.6), (4, -11, 3.4, 1.5), (-13.3, -7.6, 8.4, 1.3),
                                   (9.6, 3.6, 9.6, 2), (3.6, -4, 9.8, 2.1), (-3.4, 6.4, 11, 3.6), (7.4, -6.6, 11.4, 3.2), (-5.4, -4.4, 11.6, 1.5), (10.6, 1, 11.8, 1.5)]
        v.holes = [(-2.2, 5.65, 6.1, .5), (8.4, -7.2, 5.5, .6), (10.1, 8.2, 8.7, .6), (9.6, -2.6, 9, .5)]

    # The hull: a tub between the tracks, and a long box on it with a slanted front and an undercut stern
    v.on('CHASSIS')
    v.hull([(-15.2, 3.4), (-13.4, 2), (11.6, 2), (13.6, 3.2), (13.6, 4.2), (-15.2, 4.2)], 5.75, dark, fine=.4)
    def body(c):
        old(c); top, side = c.N[:, 2] > .9, np.abs(c.N[:, 1]) > .9; gaps(c, np.where(top, c.x - 12, 9), np.where(top, c.x + .9, 9), c.x + 8.4)
        for s, x, k in ((1, -12.6, IRON), (-1, 1.5, PRIMER), (1, 9, OLIVE)): patch(c, (np.where(side & (c.y * s > 0), c.x - x, 99), c.z - 6), k * 1.2, (1.9, .62))
        patch(c, (np.where(c.N[:, 0] < -.9, c.y - 2.5, 99), c.z - 5.9), OLIVE * 1.2, (1.7, .7))
    v.hull([(13.1, 3.4), (14.4, 4.9), (12.4, 7), (-17.4, 7), (-17.7, 6.9), (-17.7, 5), (-15, 3)], 5.65, body, w=.2, fine=.9)
    v.round([(0, 5), (.45, 5), (.45, 0)], put((6.3, 0, 6.9), UP), DARK, 18, fine=.4)                                                  # the ring on which each of the turrets stands
    # On its front: where the driver looks out, and spare links between the arms of the ram
    slope = lambda y, t: put((12.4 + 2 * t, y, 7 - 2.1 * t), turned(('y', 46.4)))
    v.box((-.5, .5), (-1.1, 1.1), (-.2, .45), lambda c: (pale(c), c.lay(step(.07, -.07, np.maximum(np.abs(c.b) - .8, np.abs(c.c - .15) - .14)) * (c.LN[:, 0] > .5), GLASS, .3)), at=[slope(0, .22)], top=.1)
    v.box((-.5, .5), (-1.9, 1.9), (-.1, .25), lambda c: (c.lay(c.all, STEEL), c.lay(np.exp(-((np.abs(c.b) - .63) / .1) ** 2), DARK)), at=[slope(0, .74)])
    # Fenders out of what there was: sheets of iron, and one of them corrugated on each side. Patches lie on them
    def plate(x, y, paint, s=1, at=np.eye(4)): v.box(x, y, (5.05, 5.45), lambda c: dull(c, paint, .5, .1), at=[at @ right(s)], w=.04)
    torn = bent((-.3, 8, 5.2), ('y', -5), ('x', 5)); loose = bent((5.4, -8, 5.2), ('y', -6), ('z', 7)); curled = (lambda a, t: 1.9 * np.maximum(0, 1 - t * .75 - a) ** 1.5) if hurt else None
    plate((-6.9, -.34), (5.6, 10.9), pale); ribbed(v, (-.45, 5.65), (5.7, 10.8), 5.27, 5, sheet, at=torn); plate((5.52, 9), (5.6, 10.9), old)
    ribbed(v, (-6.8, -.85), (-10.8, -5.7), 5.27, 5, sheet, lift=curled); plate((-.96, 5.36), (5.6, 10.9), old, -1); plate((5.4, 9), (5.6, 10.9), pale, -1, loose)
    for x, y, a, b, turn, k, on in ((-4.6, 8.9, 1.3, 1.1, 6, iron, np.eye(4)), (7.3, 7.4, 1.1, 1.3, -5, iron, np.eye(4)), (2.3, -7.6, 1.2, 1.2, 4, iron, np.eye(4)), (7.2, -8.8, 1.3, 1.1, -7, olive, loose)): v.box((-a, a), (-b, b), (0, .16), lambda c, k=k: dull(c, k, .4), at=[on @ put((x, y, 5.42), turned(('z', turn)))], top=.2, w=.04)
    # Skirts: three plates at each side, none like the other
    def skirt(x, z, paint, s, at=np.eye(4)): v.hull([(x[0], 5.1), (x[0] + .1, z[0]), (x[1] - .1, z[1]), (x[1], 5.1)], (10.55, 10.95), lambda c: (dull(c, paint, .5), np.multiply(c.col, 1.3, out=c.col)), at=right(s) @ at, w=.2)
    for s, kinds in ((1, (iron, main, primer)), (-1, (main, olive, iron))):
        for i, (x, z, k) in enumerate(zip(((-1.4, 2.3), (2.8, 6.5), (7.1, 10.8)), ((1.9, 1.5), (1.5, 1.3), (1.7, 1.4)), kinds)):
            if not (hurt and (s, i) == (-1, 2)): skirt(x, z, k, s, tilt((2.8, 10.7, 5), ('y', 13)) if hurt and (s, i) == (1, 1) else np.eye(4))          # one hangs by a corner, one is gone
    def dish(c): main(c); c.col = c.col * 1.8                                                                                         # what looks sideways comes out at half
    v.wheel([(x, 8.25, z) for x, z in SEEN], 1.6, 3.2, dish, cols=10); disc(v, [(x, 8.25, z) for x, z in BEHIND], 1.6, 3.2, dish, 6, bevel=0); disc(v, [(IDLER[0], 8.25, IDLER[1])], 1.2, 3.2, dish); disc(v, [(DRIVE[0], 8.25, DRIVE[1])], 1.15, 3.2, STEEL * 1.9, 8)
    v.track(('TREADSL01', 'TREADSR01'), [(x, z, 1.6) for x, z in SEEN + BEHIND] + [IDLER, DRIVE], (6.1, 10.4), pattern='bars')
    # The ram: a beam across, held by two arms (they have the army's colour)
    ram = bent((17.2, 3, 1.9), ('x', 5), ('z', -4))
    v.box((16.2, 17.8), (-8.3, 8.3), (1.1, 2.3), lambda c: (dull(c, tin, .6, .2), gaps(c, np.where(c.N[:, 2] > .8, c.x - 16.75, 9), np.where(c.N[:, 2] > .8, c.x - 17.25, 9))), at=[ram], w=.16)
    # The engine: a grille, the cage of pipes round it, cans beside it, and the chimney in its jacket
    v.box((-16.9, -11.5), (-4.3, 4.3), (6.9, 7.25), worn, top=.3, w=.05); slats(v, put((-14.2, 0, 7.25)), 4.8, 7.8, 5, STEEL * .7, STEEL * .5)
    r, dent, bare = .4, V(.5, -1, -1.3) * hurt, dict(cols=6, spare=True)                                                              # no soot on the pipes: bent, but one sees the cage all the way round
    v.tube([(-9, 5.3, 6.9), (-10.3, 5.3, 10), V(-14, 5.6, 10) + dent * (.9, -.6, .9), V(-17.3, 5.3, 10) + dent], r, pipe, **bare); v.tube([(-9, -5.3, 6.9), (-10.3, -5.3, 10), (-17.3, -5.3, 10)], r, pipe, **bare)
    v.tube([(-17.3, -5.3, 10), V(-17.3, 1, 10) + dent * (1.6, 0, 1.1), V(-17.3, 5.3, 10) + dent], r, pipe, **bare)          # open towards the turret: the barrel lies in it when he shoots behind him
    for s in (1, -1): foot, top = V(-17.3, 5.3 * s, 6.9), V(-17.3, 5.3 * s, 10) + dent * (s > 0); v.round([(0, r), (np.linalg.norm(top - foot), r)], along(foot, top), pipe, 7, spare=True)
    def chimney(c): brass(c); pierced(c, .9, 3, 4, (.4, .36), 1.35, 1.25); c.lay(step(5, 5.05, c.a), rgb(190, 190, 190) * 2.6); c.lay(step(8.3, 9, c.a) * .6, SOOT); c.lay((c.a > 8.2) * step(.62, .54, np.hypot(c.b, c.c)), DARK * .5)
    v.round([(0, .5), (.9, .9), (5, .9), (5, .78), (8.9, .78), (8.9, .58), (8.3, 0)], bent((-13.3, -7, 5.8), ('x', 15), ('y', -3)) @ put((-13.3, -7.6, 5), UP), chimney, 9); v.tube([(-13.3, -5.4, 5.8), (-13.3, -7.6, 5.8)], .45, iron, 6)
    for x, k in ((-15.6, olive), (-14, primer))[:1 if hurt else 2]: v.box((x - .65, x + .65), (5.8, 6.9), (4.9, 7), k, top=.12, w=.1)
    if not hurt: v.tube([(-16.5, 5.9, 5.5), (-13.1, 7.05, 5.7), (-13, 5.7, 5.9)], .12, CANVAS, 4)
    v.box((-7.1, -1.3), (-1.5, 1.5), (6.9, 7.3), iron)

    v.on('HOUSECOLOR01')
    for s in (1, -1): v.box((-7.2, -1.2), (1.8, 5.5), (6.9, 7.9), army, top=.2, at=[right(s) @ (bent((-4, 3.6, 7), ('z', -7), ('x', -3)) if s > 0 else np.eye(4))])
    arm = lambda s, k=0: v.hull([(12, 6.9), (12.5, 7.3), (17.6, 2.5 - k), (17.6, 1.8 - k), (16.9, 1.8 - k)], (2, 4.3), army, at=right(s))
    arm(1); arm(-1, .4 * hurt)
    bump = lambda s: bent((9.1, 5.6, 5.3), ('x', -5), ('y', -6)) if s > 0 else np.eye(4)
    for s in (1, -1): v.box((9.1, 12.75), (5.6, 10.9), (5.1, 5.5), army, at=[bump(s) @ right(s)], w=.1)
    # His eyes: at the front of each fender a pale lip, and under it a black box with two lamps
    v.on('CHASSIS')
    for s in (1, -1): lamps(v, bump(s) @ right(s), (5.6, 10.9), lambda c: (c.lay(c.all, PALE * 1.15), rusty(c, .3)), out=hurt and s > 0)

    # The first turret: an upright drum of rolled plate under a flat pale lid with four notches, a grille in its back
    v.on('TURRET', turns=True, lean=bent((6.3, 0, 7), ('x', -2.5), ('y', 1))); mid = V(6.3, 0, 0)
    def drum(c):
        old(c); a = np.arctan2(c.c, -c.b) * 4.1; c.col = c.col * 1.3; stained(c, 10.85, 7, .35, along_=a); patch(c, (a + 2.9, c.z - 8.6), PRIMER, (1.15, .8)); gaps(c, np.where(c.N[:, 2] < .8, np.abs(a) - 6.4, 9)); c.lay(c.N[:, 2] > .8, DARK)
    v.round([(0, 4.25), (3.8, 4.02), (3.8, 0)], put(mid + V(0, 0, 7.05), UP), drum, 16, w=.1)
    v.round([(0, 3.9), (0, 4.06), (.55, 3.98), (.55, 0)], put(mid + V(0, 0, 10.95), UP), lambda c: (old(c), c.lay(c.N[:, 2] > .8, DARK)), 16, w=0); notched(v, mid[:2], 3.96, (11.5, 11.95), .1, lambda c: (lidded(c), gaps(c, np.hypot(c.a - 2.08, c.b + 2.08) - .72)), .62, 2.6)
    cupola(v, mid + V(0, 0, 11.95), 1.8, 1.6, hatch); slats(v, wall(mid + V(-4.06, 0, 9.5), (-1, 0, .06)), 3.5, 2.4, 4, frame, IRON * 1.2, .5)
    if hurt: lid(v, mid + V(2.08, -2.08, 11.95), .7, lidded, True, 135)
    v.hull([(9, 8.2), (11.3, 8.7), (11.55, 9.4), (11.45, 11), (8.8, 10.95)], [1.8, 1.4, 1.4, 1.4, 1.8], lambda c: c.lay(c.all, TIN * 1.15), w=.16)
    sleeve(v, (10.8, 0, 9.85), (16.2, .03, 9.85), .92, 2, burnt(brass, 1.6, 1.9, 5))
    v.on('BARREL01', turns=True); gun = (9.5, 0, 9.85), (31.5, .1, 9.85)
    v.gun(*gun, [(0, .55), (.9, .52)], sooty(5.5, 13, 1), bore=0, fine=.7)
    v.on('HOUSECOLOR02', turns=True); brake(v, gun, .8, (1.02, .84), 2, .6)

    # The second: a box of welded plates, and a long gun in a wide jacket
    v.on('TURRETUP01', turns=True, lean=bent((7.4, .3, 7), ('x', 2.5), ('y', 1)))
    low, high, z = [(12.2, 4.9), (11, 6.75), (2.5, 6.75), (2, 6.1), (2, -5.7), (2.5, -6.25), (11, -6.25), (12.2, -4.5)], [(11.6, 4), (10.5, 5.2), (3.3, 5.2), (2.8, 4.7), (2.8, -4.2), (3.3, -4.75), (10.5, -4.75), (11.6, -3.5)], (7.3, 10.65, 11.75)
    def roof(c): old(c, pale, .4); bordered(c); on = (c.N[:, 2] > .95) & (c.edge > .62); gaps(c, np.where(on, c.x - 9, 9))
    turret(v, low, high, z, old, roof, seed=8); hatchbox(v, (7, -1.1, 11.75), 2.2, 1.85, hatch); lid(v, (6.6, 3, 11.75), .95, iron, hurt)
    for i in (1, 5): slats(v, against(low, high, z, i, .5, .47), 4.9, 2.6, 4, frame, IRON * 1.2)
    drop = -1.4 * hurt; v.tube([(2.6, 4.9, 9.7), (-.9, 4.9, 9.7 + drop), (-.9, -4.4, 9.7), (2.6, -4.4, 9.7)], .38, pipe, 6, spare=True); v.box((-.8, 2.6), (-4.2, 4.7), (8.3, 8.5), STEEL * .8, fine=.4)
    if not hurt: bedroll(v, (.5, -3.9, 9.2), (.5, 1.6, 9.2), .8); v.can((.5, 3.2, 8.5), None, olive, size=(1, 1.9, 2.1))
    sleeve(v, (12.5, .3, 9.6), (22.2, .3, 9.6), 1.5, 3, burnt(brass, 7.2, 2.6, 6), dent=hurt * (.64, 50))
    v.on('HOUSECOLOR03', turns=True)
    v.hull([(10.6, 7.4), (13.6, 7.6), (14.5, 8.6), (14.3, 10.6), (13.3, 11.4), (10.2, 11.5)], [3.9, 3.5, 2.6, 2.4, 2.9, 3.9], army, at=put((0, .25, 0)))
    v.on('BARRELUP0101', turns=True); gun = (10, .33, 9.6), (38.95, .3, 9.6)
    v.gun(*gun, [(0, .82), (.9, .78)], sooty(11, 19.5, 2), bore=0, fine=.7)
    v.on('HOUSECOLOR04', turns=True); brake(v, gun, .785, (1.52, 1.2), 3, .8)

    # The third: a tall block whose walls lean in from the deck to a narrow roof plate, and two guns; one half of it comes from another tank than the other, and a plate is hung on each flank
    v.on('TURRETUP02', turns=True, lean=bent((4.9, 0, 7), ('x', -1.2), ('y', .5)))
    low, high, z = [(12.2, 7), (8.9, 9.45), (-3.6, 9.45), (-7.1, 6.9), (-7.1, -7), (-3.6, -9.5), (8.9, -9.5), (12.2, -7.1)], [(11.3, 6), (8.5, 7.5), (-3.1, 7.5), (-6, 5.7), (-6, -5.8), (-3.1, -7.55), (8.5, -7.55), (11.3, -6.1)], (7.25, 10.55, 10.95, 11.72)
    top = [(10.7, 4.7), (10.1, 5.3), (-4.4, 5.3), (-5, 4.7), (-5, -4.8), (-4.4, -5.4), (10.1, -5.4), (10.7, -4.8)]
    def other(c): c.col = c.col * (1 - .2 * step(.1, -.1, c.y + 1.6)[:, None] * (1 - OLIVE / SAND))
    def walls(c):          # browner towards the deck; what looks back lies in the shade of most suns and is painted paler
        old(c); other(c); c.lay(step(.42, .62, cloud(c.P * V(.8, 1, 1), .3, 23, 2)) * .5, EARTH); c.col = c.col * (.86 + .42 * step(7, 10.2, c.z) + .3 * step(.5, .9, -c.N[:, 0]))[:, None]
        gaps(c, np.where(c.N[:, 0] < -.8, c.y - .6, 9), np.where(np.abs(c.N[:, 1]) > .8, c.x + 1.6, 9))
    def shoulders(c): old(c, lambda c: c.lay(c.all, rgb(214, 180, 108)), .5); other(c); c.lay(step(.48, .66, cloud(c.P, .3, 29, 2)) * .3, EARTH); gaps(c, np.where(np.abs(c.N[:, 1]) > .2, c.x - 4.6, 9))
    def roof(c): old(c, pale, .3); c.col = c.col * 1.06; gaps(c, np.where(c.edge > .3, c.x - 4.6, 9))
    def rusted(c): c.lay(step(4.9, 5.1, np.abs(c.y + .05)) * step(.42, .5, cloud(c.P * V(.5, 0, 0), .5, 8, 2)), rgb(138, 60, 38))
    v.round([(0, 4.9), (.6, 4.9)], put((4.9, 0, 7), UP), DARK, 12, fine=.3)
    block(v, low, high, top, z, walls, shoulders, roof, rusted, lift={3: .28, 4: .28}, long=2.9); hatchbox(v, (.2, .4, 11.87), 3.05, 2.45, hatch); lid(v, (7.5, 3.1, 11.87), 1.1, iron, hurt)          # its foot is cut only behind, where the boxes on the deck stand
    v.box((-1.5, 1.5), (-1.5, 1.5), (-.1, .18), lambda c: dull(c, iron, .5), at=[put((7.5, -2.9, 11.87), turned(('z', 8)))], top=.2, w=.04)
    spot = lambda i, t, up: against(low, high, (z[0] - .5, z[1]), i, t, up)
    for i, a, t in ((1, olive, .84), (5, primer, .16)):
        slats(v, spot(i, .5, .55), 5, 2.5, 4, frame, IRON * 1.2)
        v.box((-1.35, 1.35), (-1.3, 1.3), (-.15, .2), lambda c, k=a: dull(c, k, .5), at=[spot(i, t, .48) @ put(turn=turned(('z', 9 * hurt)))], top=.22, w=.05)
    # The rail of pipe behind it, which turns with it
    sag = V(.3, 0, -.8) * hurt; v.tube([(-5.8, 5, 10), V(-9.2, 5, 10) + sag, V(-9.2, -5, 10), (-5.8, -5, 10)], .46, pipe, 6, spare=True)
    for s in (1, -1): v.tube([V(-9, 5 * s, 9.9) + sag * (s > 0), (-6.7, 5 * s, 8)], .36, pipe, 5, spare=True)
    for y, at, r, k in ((-3.58, 1, 2, 7), (3.47, 5.2, 2.3, 8)): sleeve(v, (12.5, y, 8.8), (20.2, y, 8.8), 1.45, 2, burnt(brass, at, r, k), dent=hurt * (y > 0) * (.66, 60))
    v.on('HOUSECOLOR07', turns=True)
    for y in (-3.58, 3.47): v.hull([(10.8, 7.4), (13.9, 7.4), (14.5, 8), (14.4, 9.8), (13.6, 10.6), (10.6, 10.85)], [2.1, 2.1, 1.85, 1.85, 2.1, 2.1], army, at=put((0, y, 0)))
    for name, end, y, to in (('BARRELUP0201', 'HOUSECOLOR05', -3.58, 14), ('BARRELUP0202', 'HOUSECOLOR06', 3.47, 18)):
        gun = (10, y, 8.8), (36.97, y - .02, 8.78)
        v.on(name, turns=True); v.gun(*gun, [(0, .8), (.9, .76)], sooty(9.5, to, to), bore=0, fine=.7)
        v.on(end, turns=True); brake(v, gun, .77, (1.47, 1.15), 3, .78)
    return v

def various(hurt=False): from vehicles import finds, gla_ideas, gla_mended, rank_finds; v = rank_finds.marauder(make(hurt), hurt); gla_mended.marauder(v); gla_ideas.marauder(v, hurt); return finds.dealt(v)
