# What hangs below the nose of the Helix with his gattling cannon: a post, and on it two bundles of six barrels under full boxes of cartridges, as they stand on the Overlord.
from vehicles.helix_parts import *

REPLACES, DAMAGED = 'nvhelix_g', 'nvhelix_gd'
AIM = put((22.19, 0, -.06), turned(('y', 19.9)))                         # X ahead along the barrels, which look down at the ground
SIDES = ((1, -2.07), (2, 2.19)); BRIGHT = used(coat(rgb(198, 200, 200), rgb(216, 218, 218), rgb(176, 180, 184), .3), rgb(232, 232, 230), .6, .1); POST = used(coat(rgb(184, 184, 158), rgb(204, 204, 180), rgb(156, 158, 128), .25), rgb(220, 220, 200), .6, .2); BOX = used(coat(rgb(200, 172, 112), rgb(220, 194, 138), rgb(170, 142, 90), .2), rgb(236, 216, 166), .6, .3)

def make(hurt=False):
    main = used(coat(GREEN, PALE, DEEP, .2), PALE * 1.1, .5, .25); dark = coat(DEEP, GREEN, DEEP * .8, .2); v = Heavy(main, ring=(25.71, 0)); tilt = AIM
    if hurt: v.blazes, v.grime = [((23.9, -2.9, 1.4), 1.6, (-.4, 0, 1), 2), ((23.4, 0, -1), 1.3, (0, 0, 1), 4), ((27, 2.2, -1.6), .9, (-.9, 0, .3), 4)], .7; tilt = AIM @ put(turn=turned(('x', 3)))
    # The post out of his chin, with the belt that runs down it
    v.on('TURRET01', turns=True)
    def post(c):                                                         # pale, with a ladder of black slots down its front and both sides
        POST(c); q = np.where(np.abs(c.LN[:, 0]) > .6, c.y, c.x - np.interp(c.z, (-1.5, 5.6), (22.4, 23.7))); c.lay(band(-.36, .36, q, .05) * band(.25, .8, c.z / .95 % 1, .06), BLACK, .9)
    v.hull([(21.9, -1.5), (22.9, -1.6), (24.5, 5.6), (22.9, 5.6)], .62, post, w=.1, fine=1.3); v.round([(-.5, 1.1), (.3, 1.25), (.3, 0)], put((23.9, 0, 4.6), UP), main, 14)
    v.on('TURRETEL', turns=True)
    v.round([(-3.3, 0), (-3.3, .42), (3.3, .42), (3.3, 0)], put((23.1, .06, -.1), LEFT), STEEL * 1.25, 10); v.box((22.4, 23.9), (-.95, 1.05), (-.95, .75), POST, top=.12)
    def crossed(c): BOX(c); side = np.abs(c.LN[:, 1]) > .8; d = np.minimum(np.abs(c.a - c.c), np.abs(c.a + c.c)); c.lay(side * step(.2, .1, d) * (c.edge > .2), rgb(150, 116, 66)); c.lay(step(.2, .12, np.abs(c.edge - .24)) * .5, rgb(150, 116, 66))
    def breech(c): BRIGHT(c); back = c.LN[:, 0] < -.8; c.lay(back * band(.14, .42, np.abs(c.b), .05) * band(.3, .75, np.abs(c.c), .05), BLACK)
    def housing(c): BRIGHT(c); joint(c, c.a - 1.1, c.a - 2.3, wide=.1, deep=.5); c.lay(band(1.3, 2.1, c.a, .06) * band(-.28, .28, c.b, .06) * (c.c > 0), BLACK)
    for n, y in SIDES:
        M = tilt @ put((0, y, 0)); s = np.sign(y); v.round([(-.3, 0), (-.3, .95), (0, 1.1), (2.5, 1.1), (2.75, .85), (2.75, 0)], M, housing, 14); v.add(solid([[(x, r * math.sin(q), r * math.cos(q)) for q in np.radians(np.arange(6) * 60 + 30)] for x, r in ((-.45, 1.), (-.1, 1.14))], .08), breech, M)
        v.add(solid([[(x, y_, z) for x, y_ in ((-1.05, -.85), (1.05, -.85), (1.05, .85), (-1.05, .85))] for z in (-.85, .85)], .12), crossed, put((23.9, s * 2.92, 1.35), turned(('y', 12)))); v.tube([(23.2, s * 2.6, .7), (22.9, s * 2.3, .2)], .3, IRON, 6)
    for n, y in SIDES:
        M = tilt @ put((0, y, 0), turned(('y', 5)) if hurt and n == 2 else None); v.on(f'BARREL0{n}', turns=True); a = np.radians(np.arange(6) * 60 + 30)
        v.round([(2.7, .24), (7.75, .22), (7.75, .12), (7.5, 0)], [M @ put((0, .58 * math.cos(q), .58 * math.sin(q))) for q in a], lambda c: (BRIGHT(c), c.lay(.2 * step(7.2, 7.7, c.a), rgb(126, 100, 66)), c.lay(step(.15, .11, np.hypot(c.b, c.c)) * (c.a > 7.5), DARK)), 7, w=.03)
        v.round([(2.6, .88), (3.3, .88), (3.45, .75), (3.45, 0)], M, STEEL * 1.3, 12); v.round([(3.4, .3), (7.2, .3), (7.2, 0)], M, DARK, 6, w=0, fine=.4)
        v.on(f'HOUSECOLORUP0{n}', turns=True); v.round([(6, .36), (6, .9), (6.9, .9), (6.9, .36)], M, army, 12, w=.06)
    return v
