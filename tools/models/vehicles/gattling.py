# The Gattling tank, China's light tank against men and aircraft: a low hull, on it an ochre tub whose thick wall with its cream rim is closed behind and open in front, and high above it one thick bundle of six barrels, which turns.
from vehicles.kit import *
from vehicles.gattling_parts import *
from vehicles.hits_parts import hangs, open_lid, torn_hole

REPLACES, DAMAGED = 'nvgatttank', 'nvgatttank_d'
ROAD, IDLER, DRIVE, SIDE = (-7.6, -2.9, 1.8, 6.5), (11.5, 3.75, 1.6), (-11.9, 3.45, 1.5), (5.95, 9.35)
RING, AXIS = (-5.8, .1), (.1, 17.7)
PLAN = [(0, 1.6), (-1.1, 4.3), (-2.9, 5.7), (-5.5, 5.95), (-8.2, 5.6), (-10.4, 4.2), (-11.7, 1.9)]; PLAN = PLAN + [(x, .2 - y) for x, y in PLAN[::-1]]          # of the turret, from above
CREAM, PALEST, NAILS = rgb(255, 232, 150) * 1.35, rgb(255, 248, 210) * 1.4, [(-5.6, 5), (-9.5, 3.6), (-9.5, -3.4), (-5.6, -4.8)]                # its rim

def make(hurt=False):
    v = Light(main, ring=RING); hull = turret = None; Y, Z = AXIS; v.look.update(side=.5, brass=PADS, bright=.97 if hurt else .99)
    if hurt:
        v.hits = [(12.1, -4.4, 6, 2.7), (-4.9, 6.2, 12.9, 1.8), (-10.8, -2.9, 12.8, 2.6), (-7.2, 5.6, 7.6, 2.6), (-10.4, -7.3, 6.5, 2.6), (5.3, -2.9, 8.3, 1.8), (-6.8, 8, 6.5, 2)]
        v.shots, v.singed = [(12, -3.6, 6.2, .6), (-1.95, 4.95, 11.9, .62), (5.3, -2.6, 8.3, .5)], .22
        hull = put((0, 0, .1), turned(('x', 4.5))); turret = put((-.1, .2, .25), turned(('x', 5.5), ('y', -2)))          # he hangs to the right
    v.leans = dict(hull=hull)                                            # for what it has earned

    # The hull: a tub between the tracks, a cab with two slits, a low nose, and a raised place for the turret
    v.on('CHASSIS', lean=hull)
    v.hull([(-13.2, 5.6), (-11.8, 2), (10.4, 2), (13.7, 4.3), (13.7, 5)], 5.5, dark, fine=.5)
    def nose(c): main(c); top = c.N[:, 2] > .8; c.lay(.45 * top, PALE); joint(c, np.abs(c.y) - 2.25, on=top); rivets(c, [(13.5, s * y, 5.98) for s in (1, -1) for y in (2.85, 4.85)], .24); red_star(c, c.y, 11.55 - c.x, 1.55, top)
    v.hull([(8, 4.3), (13.9, 4.3), (14.4, 5), (14.1, 5.9), (9.2, 6.7), (8, 6.7)], 5.35, nose)
    def cab(c): main(c); top = c.N[:, 2] > .9; c.lay(.3 * top * (np.abs(c.y) < 3.7), PALE); sunk(c, (2.55, 7.15), (-3.75, 3.75), 1.04, .24, top); joint(c, np.abs(c.y) - 1.9, on=top * (c.x > 2.6) * (c.x < 7.1) * .6); c.lay(.45 * (c.N[:, 2] > .4) * step(7.35, 7.6, c.x), PALE)
    v.hull([(0, 5), (9.2, 5), (9.2, 6.75), (7.9, 8.3), (0, 8.3)], 5.1, cab)
    def place(c):
        main(c); c.col = c.col * mix(V(1, 1, 1), DEEP / GREEN * .84, .85 + 0 * c.x); side = (np.abs(c.N[:, 1]) > .5) * band(-8.6, -4, c.x) * band(7.05, 8.5, c.z); c.lay(side, DARK * 1.3); c.lay(side * band(.3, .75, c.x * 1.3 % 1, .1), GREEN * .9); c.lies -= side; c.lay(.55 * band(.3, .75, c.N[:, 2], .1), GREEN)
    v.stack([(1.9, 5.9), (-13.3, 5.9), (-13.3, -5.9), (1.9, -5.9)], [(6.1, 0), (6.9, 0), (9.05, 1.15)], place)
    guards(v, (-12.9, 5.6), (5.3, 8.6), 6.5, (-9.3, -4.6, .9), ((-8.7, -5.2), (1.5, 5)))
    running(v, ('TREADSL01', 'TREADSR01'), ROAD, IDLER, DRIVE, 1.72, SIDE, lost=1.8 if hurt else None); v.on('CHASSIS', lean=hull)
    slot(v, (1.75, .42), [put((8.6, s * 2.4, 7.55), turned(('y', -40))) for s in (1, -1)])
    if hurt:                                                             # what one sees through smoke: the crew's hatch thrown open, the nose torn up, and a mudguard that hangs over the track
        open_lid(v, (4.2, 0, 8.3), 1.75, pale, 98, 180); torn_hole(v, put((11.9, -3.5, 6.3), turned(('y', 9))), 1.5, 6, 4, 1.2); hangs(v, (-9.4, 9.5, 6.6), 8.6, 3.3, lambda c: (pale(c), np.multiply(c.col, 1.35, out=c.col)), 20, 30)
    else: v.hatch((4.2, 0, 8.3), 1.65, .25, pale)
    for s in (1, -1): vent(v, (-1.55, 1.3), (-1.1, 1.1), (-.1, .2), True, at=[put((11.5, s * 3.85, 6.28), turned(('y', 9.3)))])
    v.box((14, 14.5), (-2.2, 2.2), (4.5, 5), dark)                       # what it may push with, hooks and housings of the lamps
    v.hull([(13.2, 3.6), (14.3, 3.6), (14.3, 4.1), (13.2, 4.4)], (2.4, 2.9), STEEL, both=True)
    for y in (4.1, -3.6): v.round([(-.6, .75), (.1, 1), (.2, .95), (.2, .72), (.05, .7), (.05, 0)], put((14.3, y, 4.95)), lambda c: (dark(c), c.lay(step(-.1, .1, c.a), DARK)), 14, w=.06)
    for s in (1, -1): v.round([(0, .55), (.5, .6), (.5, .42), (.2, .4), (.2, 0)], put((-13.1, s * 3.9, 5), turned(('z', 180))), lambda c: (c.lay(c.all, RUST * .8), c.lay(step(.42, .36, np.hypot(c.b, c.c)), DARK)), 10, w=.06)
    v.box((-.15, .15), (-2.3, 2.3), (-.6, .6), lambda c: (dark(c), c.lay(band(.3, .8, c.c * 2.4 % 1, .1), DARK)), at=[put((-13.35, 0, 5.6), turned(('y', 5)))])
    # On the mudguards: boxes, a roll, cans
    if not hurt: v.box((-12.5, -9.9), (-7.9, -6.2), (6.5, 7.4), main, top=.12)
    v.roll((-4.2, 7.1, 7.05), (.5, 7.1, 7.05), .62); v.box((-4.1, .4), (-7.6, -6.4), (6.5, 7.15), dark, top=.1)
    v.can((-10.3, 7, 6.5), paint=dark, size=(.8, 1.7, 1.7)); v.can((-11.5, 7, 6.5), paint=pale, size=(.8, 1.7, 1.7))

    lens = lambda c: (c.lay(c.all, LAMP * 1.15, .3), c.lay(step(.5, .2, np.hypot(c.b - .15, c.c - .2)), LAMP * 1.9))
    for part, y in (('HEADLIGHT01', 4.1), ('HEADLIGHT02', -3.6)):           # parts of their own, which the damaged one of the game has not
        if not (hurt and y < 0): v.on('CHASSIS' if hurt else part, lean=hull); v.round([(0, .76), (.2, .6), (.28, 0)], put((14.35, y, 4.95)), lens, 12, w=0)
    v.on('HOUSECOLOR01', lean=hull)
    flap = [(5.7, 6.1), (5.7, 6.55), (10.6, 6.5), (11.6, 6.25), (11.5, 5.95), (10.5, 6.15)]
    def lid(*rows): return solid([[(x - back * (i in (3, 4)), y, z + up * (0, 0, .35, 1, 1, .35)[i]) for i, (x, z) in enumerate(flap)] for y, up, back in rows])        # up, back: how far its front corners are bent
    v.add(lid((5.4, 0, 0), (8.7, 0, .7)), army); v.add(lid((5.4, 0, 0), (7.1, 1.1, .5), (8.9, 3.4, 2.2)) if hurt else lid((5.4, 0, 0), (8.7, 0, .7)), army, FLIP)

    # The turret: a tub. Behind, a high thick wall with a cream rim goes round from side to side; before it a lower one that is open under the gun, with a shield on each side of it. In it a block, a post and two arms that hold the gun, and its cartridges
    v.on('TURRET01', turns=True, lean=turret)
    v.round([(0, 4.3), (1.2, 4.3), (1.2, 0)], put((*RING, 9), UP), DARK, 20, fine=.3)
    v.stack(PLAN, [(9.85, .5), (10.3, .02), (10.9, .02)], lambda c: (ochre(c), c.lay(c.N[:, 2] > .9, DEEP * .8)), w=.1)
    def plates(c):
        ochre(c); top = c.N[:, 2] > .8; turn = np.degrees(np.arctan2(c.y - .1, c.x + 5.8)); out = ((c.P - V(*RING, 0)) * c.N * V(1, 1, 0)).sum(1) > 0; gaps(c, np.where(top | ~out, 9, (np.abs(turn) % 60 - 30) * .09))
        cell = out * ~top * band(-5.9, -3.1, c.x) * band(10.9, 12.2, c.z); c.lay(cell, EARTH * .7); c.lay(cell * band(.2, .8, (c.x + 5.9) / .93 % 1, .08) * band(11.1, 12, c.z), STRAW)
    def rim(c):
        plates(c); top, d = c.N[:, 2] > .8, beside(c, back); c.lay(top, CREAM); c.lay(.35 * top * step(.48, .64, cloud(c.P, .4, 14, 2)), OCHRE); c.lay(top * (step(.34, .14, d) + step(1.35, 1.55, d)), PALEST); rivets(c, [(x, y, 13.9) for x, y in NAILS], .3)
    def cheek(c): main(c); c.col = c.col * .82; out = c.N[:, 1] * np.sign(c.P[:, 1].mean()) > .8; c.lay(.5 * out * step(.55, .25, c.edge), PALE); rivets(c, [(x, s * 2.95 + .1, z) for s in (1, -1) for x, z in ((-5.4, 15.4), (-2.3, 15.4))], .26)
    def rounds(c): c.lay(c.all, rgb(222, 184, 96), .4); c.col = c.col * (1 - .6 * band(.35, .65, np.linalg.norm(c.P, axis=1) * 2.1 % 1, .1))[:, None]; c.bare = c.all
    back = [(-4.6, 5.86), *PLAN[4:10], (-4.6, -5.66)]; high = [13.9] * len(back)
    if hurt: back, high = back[:4] + [(-11.6, -1), (-11, -2.7), (-9.7, -4.5)] + back[6:], [13.9] * 4 + [13.6, 12.2, 11.7, 13.1, 13.5]
    v.add(wall(back, 1.65, 10.5, high, w=.2), rim)
    for s in (1, -1):
        at = put((0, .2 if s < 0 else 0, 0)) @ (FLIP if s < 0 else np.eye(4)); torn = hurt and s > 0
        v.add(wall([(.05, 1.35), (-1.1, 4.3), (-2.9, 5.7), (-4.7, 5.87)], .5, 10.5, [12.9, 13.1, 13.3, 13.6]), lambda c: (plates(c), c.lay(.6 * (c.N[:, 2] > .8), STRAW)), at)
        v.add(wall([(-.5, 2.1), (-1.4, 4.2)], .4, 12.6, [14.9, 14] if torn else [15.9, 14.6], [-1.1, -.7] if torn else .5), lambda c: (ochre(c), rivets(c, [(-1.05, 2.75, 14.5)], .3)), at)
        v.hull([(-6.3, 10.9), (-1.2, 10.9), (-1.9, 16.2), (-2.7, 18.4), (-4.7, 18.4), (-5.8, 16.6)], (2.3, 2.95), cheek, at=at)
        v.round([(0, .95), (.3, .95), (.3, .5), (.5, .45), (.5, 0)], at @ put((-3.7, 2.85, 17), LEFT), STEEL, 10)
        way = [(-7.5, 2.1, 13.2), (-7.3, 1.9, 14.2), (-6.7, 1.7, 15), (-5.8, 1.6, 15.7), (-4.9, 1.5, 16.1)]
        if torn: chute(v, [(-7.9, 3.1, 11.9), (-7.5, 2.7, 13.1), *way[2:]], (.9, .45), rounds, at=at)                                              # its drum is gone, and the chute hangs
        else: drum(v, (-9.2, 2.3, 12.3), (-6.5, 2.3, 12.3), 1.3, dark, rings=1, cols=10, at=at); chute(v, way, (.9, .45), rounds, at=at)
    v.box((-6, -1.6), (-1.5, 1.7), (10.8, 12.7), main, top=.3); v.round([(0, 1.05), (.6, .8), (3.6, .8)], put((-3.6, Y, 12.6), UP), STEEL, 12)

    v.on('HOUSECOLOR02', turns=True, lean=turret)
    def rail(a, b, **k): v.add(solid([[V(*p) + V(*(along(a, b)[:3, 1] * y)) + V(0, 0, z) for y, z in ((.38, -.42), (.38, .42), (-.38, .42), (-.38, -.42))] for p in (a, b)]), army, **k)
    corner = [(-14.75, 5.1, 11.2), (-14.75, -5.1, 11.2)]
    if hurt: corner[1] = (-13.6, -5.9, 9.9)
    rail(*corner); rail((-7, 5.1, 11.2), corner[0]); rail((-7, -5.1, 11.2), corner[1])
    v.on('TURRET01', turns=True, lean=turret)
    for y in (-3, 0, 3): v.box((-14.6, -10.5), (y - .2, y + .2), (10.5, 10.75), STEEL)
    v.roll(*(((-13.2, -4.3, 10.9), (-13.4, 1.6, 11.3)) if hurt else ((-13.4, -3.9, 11.35), (-13.4, 2.6, 11.35))), .72)

    # What rises with the gun: its cradle, the drum behind it; and what turns: rotor, barrels, the clasp at their end
    v.on('TURRETEL01', turns=True)
    def cradle(c):
        main(c); top, front = c.N[:, 2] > .8, c.N[:, 0] > .8; c.col = c.col * np.where(top, 1.05, .8)[:, None]; joint(c, c.x + 2.9, on=top); rivets(c, [(x, s * 1.55 + Y, 19.5) for x in (-4.1, -2.2) for s in (1, -1)], .24); c.lay(front * step(2.15, 2, np.hypot(c.y - Y, c.z - Z)), DARK)
    v.hull([(-5.5, 15.8), (-1.7, 15.8), (-1.7, 19.5), (-4.5, 19.5), (-5.5, 18.4)], (Y - 2.08, Y + 2.08), cradle)
    v.on('HOUSECOLOR03', turns=True)
    def case(c): army(c); d, back = np.abs(c.z - 18), c.N[:, 2] < .8; c.col = c.col * (1 - .6 * step(.17, .07, d) * back)[:, None]; c.lay(step(.34, .26, d) * step(.3, .22, np.abs(np.abs(c.y - Y) - .62)) * (c.N[:, 0] < -.5), DARK * 1.5)          # of cartridges: a lid with two locks
    v.hull([(-6.7, 15.7), (-5.2, 15.7), (-5.2, 18.9), (-6.3, 18.9), (-6.7, 18.4)], (Y - 1.2, Y + 1.2), case)
    v.on('BARREL01', turns=True)
    def rotor(c): c.lay(c.all, BLUE, .4); turn = np.arctan2(c.b, c.c) * 3 / np.pi % 1; c.lay(.7 * band(-1.2, 1.2, c.a) * band(.3, .7, turn, .08), BLUE * .32); c.lay(band(1.35, 2.5, c.a, .05) * (np.hypot(c.b, c.c) > 1.42), FLASH); c.lay((c.a > 2) * (np.hypot(c.b, c.c) < 1.35), DARK)
    v.round([(-1.8, 1.5), (-1.5, 1.72), (1.3, 1.72), (1.4, 1.82), (2.05, 1.82), (2.2, 1.66), (2.2, 0)], put((0, Y, Z)), rotor, 18, w=.05)
    v.round([(0, .55), (8, .55)], put((2, Y, Z)), IRON * .7, 8, w=0, fine=.4)
    bundle(v, (2, Y, Z), (10.5, Y, Z), .42, 1.18, lambda c: c.lay(c.all, GUN * 1.35, .4), cols=8)
    if hurt: v.tube([(3.6, Y, Z + 1.3), (6.2, Y, Z + 2), (9.4, Y, Z + 3.5)], .46, lambda c: (c.lay(c.all, GUN * 1.35, .4), c.lay(1. * (c.x > 9), FLASH)), 8)          # one of the six has split off from the bundle
    clasp(v, (8.1, Y, Z), (9, Y, Z), .72, 1.18, lambda c: (c.lay(c.all, np.where((c.LN[:, 0] > .8)[:, None], IRON, BLUE), .45), c.lay((c.LN[:, 0] > .3) * step(.5, .3, c.edge), FLASH * .85)))
    return v

def various(hurt=False): from vehicles import finds, china_mended, rank_finds; v = rank_finds.gattling(make(hurt), hurt); china_mended.gattling(v); return finds.dealt(v)
