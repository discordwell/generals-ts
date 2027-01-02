# The Humvee, America's car on wheels: wide and low, four large tyres that stand out from it, a flat bonnet over its pale grille, a cooler roof, a back that slopes, a gun on a ring with a star on its lid. With the upgrade a launcher for rockets stands beside the gun.
from vehicles.humvee_parts import *

REPLACES, DAMAGED = 'avhummer', 'avhummer_d'
WHEELS = {'TIRE01': (10.4, 5.85, 2.9), 'TIRE02': (10.4, -5.85, 2.9), 'TIRE03': (-7.1, 5.85, 2.9), 'TIRE04': (-7.1, -5.85, 2.9)}
RING = (-1.2, 0); GUNS = ('TURRET', 'TURRETUP01')

def make(hurt=False, tones=(CREAM, SAND, OLIVE, COOL)):
    """tones: its two lighter and two darker colours (humvee_un.py has others)."""
    CREAM, SAND, OLIVE, COOL = tones; main, dark, side, top = coat(CREAM, CREAM * 1.08, SAND), coat(OLIVE, SAND * .9, OLIVE * .85), coat(SAND * .92, SAND, OLIVE), coat(COOL, COOL * 1.1, COOL * .84)
    v = Vehicle(main, ring=RING); v.look['side'] = .5; v.look['bright'] = 1.19 if hurt else 1.13
    if hurt:                                                           # the louvre has burnt out, a shell has gone through the roof behind the gun, one into the right door, and the left rear corner has burnt
        v.fires = [(8.2, -3.2, 8.2, 2.8), (11, -2.2, 7.8, 1.3), (-2.6, 4, 11, 4.3), (-7.6, .9, 9.6, 2.7), (3, -6.6, 9, 3.4), (-4, 6.6, 6, 3)]; v.holes = [(-2.9, 4.3, 10.95, 1.1)]

    tilt = {'TIRE01': ('z', 5), 'TIRE02': ('x', -4), 'TIRE03': ('x', 4), 'TIRE04': ('z', -3)}
    tyres(v, {k: put(p, turned(tilt[k])) for k, p in WHEELS.items()} if hurt else WHEELS, paint=side)

    v.on('CHASSIS'); plate = front(v, main, dark, hurt and dict(side=-1, lamps=('dead', 'lit'), pipe='gone'))
    def hole(c):
        if hurt: c.lay(step(.05, -.05, rounded(c.x, c.z, (.5, 5.2, 4.5, 10.5), .35)) * (c.N[:, 1] < -.6), DARK * (.6 + .5 * step(7.6, 5, c.z))[:, None])      # one door is open
    # The body: below the belt with its doors, above it the cabin and the sloping back in one
    def lower(c):
        side(c); worn(c, seed=6); on = step(.6, .9, np.abs(c.N[:, 1])); door(c, on, .4, 5.3, 4.4, 8.4); door(c, on, -4.3, .1, 4.4, 8.4); hole(c)
        seam(c, on, c.x + 4.9, .1); rivets(c, [(x, s * SIDE, 7.3) for x in (-10.2, -9, -7.8, -6.6, -5.6) for s in (1, -1)], .22)
        back = step(-.6, -.9, c.N[:, 0]); seam(c, back, np.abs(c.y) - 2.9); seam(c, back, c.z - 7.7, .1)
    v.hull([(-10.9, BELT), (5.7, BELT), (5.7, SILL), (-3.5, SILL), (-4.6, 6.35), (-9.3, 6.35), (-10, 5.5), (-10.9, 5.5)], SIDE, lower)
    def upper(c):
        cabin(c, top, ((.75, 4.85), (-4.1, -.3)), hurt and 'out'); up = step(.6, .8, c.N[:, 2]); slope = up * step(-4.9, -5.1, c.x); on = step(.6, .9, np.abs(c.N[:, 1])); c.lay(on * .75, SAND * .95)
        for a, b in ((.75, 4.85), (-4.1, -.3)): pane(c, on, rounded(c.x, c.z, (a, b, 8.45, 10.35), .42), (c.z - 8.4) / 1.9)
        for a, b in ((.4, 5.3), (-4.3, .1)): seam(c, on, rounded(c.x, c.z, (a, b, 6, 10.55), .3) * (c.z > 8.3) + 9 * (c.z <= 8.3), .1, .7)
        seam(c, on, c.x + 4.95, .1); seam(c, up * (1 - slope), rounded(c.x, c.y, (-4.6, 5.3, -5.5, 5.5), .1), .15)
        # The sloping back: a dark joint with pale hinges, and between the broad bands a darker plate with its window and five slanted slots
        c.lay(slope * step(3, 2.85, np.abs(c.y)) * .5, OLIVE); seam(c, slope, np.abs(c.y) - 2.85, .13); joint = slope * band(-5.5, -4.95, c.x, .04); c.lay(joint * .9, DARK); c.lay(joint * step(.3, .24, np.abs((c.y / 2.1) % 1 - .5)), IVORY * .9)
        pane(c, slope, rounded(c.y, c.x, (-2.1, 2.1, -7.75, -6.05), .2), .1)
        for i in range(5): c.lay(slope * step(.05, -.05, rounded(c.y - (c.x + 9.3) * .25, c.x, (i * .8 - 1.8, i * .8 - 1.4, -9.9, -8.55), .15)), DARK * .7)
        hole(c)
    def roof(c):                                                       # smoke of the gun has settled round its ring
        lid(c, top); up = step(.8, .9, c.N[:, 2]); q = np.hypot(c.x - RING[0], c.y); c.lay(up * step(5.4, 2.8, q) * .5, rgb(92, 96, 98)); [c.lay(up * step(.05, -.05, rounded(c.x, np.abs(c.y), (x, x + 1.5, 4.2, 4.95), .1)) * .95, DARK * .8) for x in (2.9, -3.9)]
    o = [(6.2, BELT), (5.6, ROOF), (-4.9, ROOF), (-10.9, 8.55), (-10.9, BELT)]; v.hull(o, [wide(z) for _, z in o], upper)
    v.box((-4.5, 5.2), (-5.4, 5.4), (ROOF - .1, ROOF + .23), roof, top=.2); visor(v)
    def tail(c): side(c); worn(c); [c.lay(step(.05, -.05, rounded(c.y, c.z, (i * .7 - 1.6, i * .7 - 1.25, 6.6, 7.4), .12)) * step(-.6, -.9, c.N[:, 0]), DARK) for i in range(5)]
    v.box((-11.02, -10.7), (-2.8, 2.8), (5.6, 7.6), tail); mirrors(v, main, (1,), 70) if hurt else mirrors(v, main)
    v.round([(0, .34), (.14, .3), (.14, 0)], [put((-10.95, s * 6.1, 6.2), about('z', 180)) for s in (1, -1)], rgb(150, 50, 36), cols=8, w=0)
    for y in (-1.9, 1.9): v.box((2.7, 3.9), (y - .6, y + .6), (10.85, 11.07), lambda c: (c.lay(c.all, IVORY), c.lay(step(.2, .28, c.edge) * step(.9, .97, c.N[:, 2]), DARK)), w=.1, fine=.7)
    v.box((-10.2, -9.6), (5.8, 6.3), (7.9, 8.8), dark, w=.1, fine=.6)
    v.tube([(6.12, .9, 8.75), (5.86, 2.6, 9.7)], .07, DARK, 4); v.tube([(6.12, -4.6, 8.75), (5.86, -2.9, 9.7)], .07, DARK, 4)      # wipers
    with v.aerial(): v.tube([(-9.9, 6.05, 8.6), (-9.95, 6.05, 10.3), (-10.1, 6.05, 12), (-10.3, 6.05, 13.6)] if not hurt else [(-9.9, 6.05, 8.6), (-10, 6, 9.9), (-10.9, 5.2, 10.6)], [.12, .07, .045] if hurt else [.13, .1, .07, .05], DARK, 4 if hurt else 3)

    if hurt:                                                           # the door, which hangs on its hinges
        def open_(c): side(c); worn(c); on = step(.6, .9, np.abs(c.LN[:, 1])); door(c, on, -4.9, 0, 4.4, 8.4, c.a); pane(c, on, rounded(c.a, c.c, (-4.5, -.5, 8.45, 10.15), .4), (c.c - 8.4) / 1.9)
        v.hull([(-4.85, 4.5), (-.1, 4.5), (-.1, 10.1), (-.5, 10.5), (-4.4, 10.5), (-4.85, 10.1)], (-.12, .14), open_, at=put((5.3, -6.6, -.5), turned(('x', 2), ('z', 13), ('y', 3))))

    # In the army's colour: broad bands down the sloping back, a plate on the bonnet, bumpers, steps below the doors
    v.on('HOUSECOLOR01'); fallen = bumper(v, hurt)
    drop = math.degrees(math.atan2(ROOF - 8.55, 6)); at = put((-7.9, 0, (ROOF + 8.55) / 2), turned(('y', -drop)))
    def strap(c): army(c); seam(c, step(.9, .95, c.LN[:, 2]), c.a - 1.9, .09, .6)
    for s in (1, -1): v.box((-3.15, 2.5), (s * 4.4 - 1.45, s * 4.4 + 1.45), (-.1, .22), strap, at=[at]); v.box((-11.05, -10.7), (s * 4.4 - 1.45, s * 4.4 + 1.45), (6.2, 8.4), army)
    v.stack([(2.4, -3.3), (2.4, 3.3), (.2, 4.1), (.2, -4.1)], [(-.1, 0), (.1, .05)], army, at=plate)
    v.box((-11.05, -10.4), (-6.7, 6.7), (4.7, 5.5), army); v.hull([(-2.9, 3.5), (5.2, 3.5), (5.2, 4.05), (-2.9, 4.05)], (6.3, 7.25), army, both=True)
    v.on('CHASSIS'); v.box((14.3, 14.45), (-.3, .3), (4.6, 5.1), DARK, at=[fallen @ put((0, y, 0)) for y in (-3, 3)], w=.05, fine=.5)

    # The gun's cupola: it stands off on a dark ring, slanted plates, and on its pale lid a dark disc with a star, which is America's sign on all our vehicles of it
    v.on(GUNS, turns=True)
    v.round([(0, 2.95), (.4, 2.95), (.4, 0)], put((*RING, 10.95), UP), DARK, 20, fine=.3)
    def drum(c): top(c); worn(c, IVORY * 1.08, seed=4); way = np.arctan2(c.b, c.c) * 4 / np.pi; seam(c, step(2.1, 2, c.a), ((way + .5) % 1 - .5) * 1.9, .1, .6); c.lay(step(2.1, 2.16, c.a), IVORY * 1.1); seam(c, step(2.1, 2.16, c.a), np.hypot(c.b, c.c) - 2.3, .1, .7)
    v.round([(0, 2.88), (2.2, 2.55), (2.2, 0)], put((*RING, 11.35), UP), drum, 20, w=.14)
    def sign(c):
        c.lay(c.all, IVORY * 1.14); q = np.hypot(c.b, c.c); c.lay(step(1.8, 1.72, q), DARK * .7); c.lay(step(.04, -.04, star(c.b, -c.c, 2)), IVORY * 1.16); c.lay(step(.36, .28, q), DARK * .8); c.bare, c.spared = c.all * .7, .45
    v.round([(-.1, 2.24), (.1, 2.24), (.1, 0)], put((*RING, 13.55), UP), sign, 20, w=.08, fine=1.8)
    v.box((.9, 2.4), (-.7, .7), (12.3, 13.4), dark, w=.12)
    v.gun((1.6, 0, 12.85), (8.7, 0, 12.85), [(0, .42), (.5, .4), (.505, .26), (1, .24)], lambda c: c.lay(c.all, GUN), bore=0, cols=10)
    v.on('HOUSECOLOR02', turns=True); muzzle = ((6.6, 0, 12.85), (8.75, 0, 12.85), [(0, .34), (.04, .5), (.9, .5), (1, .42)], pierced((.75, 1.45))); v.gun(*muzzle, cols=12)

    # With the upgrade: a tube for rockets on the right of the gun, with its sight
    v.on('TURRETUP01', turns=True, extra=True); tube = lambda c: c.lay(c.all, GUN)
    v.round([(0, .85), (.5, 1.05), (.6, .9), (8.6, .9), (8.7, .9)], put((-4.3, -2.6, 14.75)), tube, 14); v.box((-2.9, .9), (-3.2, -1.3), (13.3, 14.2), tube)
    v.box((-2.2, .6), (-3.55, -1.65), (15.3, 17.1), tube, top=.1); v.round([(0, .5), (3.2, .5), (3.25, .38), (3, 0)], put((-1.6, -2.6, 16.5)), tube, 12)
    v.on('HOUSECOLOR03', turns=True, extra=True); v.gun(*muzzle, cols=12); v.gun((4.2, -2.6, 14.75), (7.1, -2.6, 14.75), [(0, .95), (.04, 1.1), (1, 1.05)], pierced((.9, 2), .32, .24, 6), bore=.8)
    return v

def various(hurt=False): from vehicles import brought, rank_finds; return brought.humvee(rank_finds.humvee(make(hurt), hurt), hurt)
