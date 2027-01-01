# America's battle drone: a rotor in the middle of a broad round lid on a round body, below it a square neck with its eye, a gun that turns, and two tubes for flares.
from vehicles.drones_parts import *

REPLACES, DAMAGED = 'avbattledr', 'avbattledr_d'

def make(hurt=False):
    v = Drone(drone()); bend = lambda P: P
    if hurt:
        v.patchy, v.smoky = 3., .1; v.burnt = [(.9, 1., 2.9, .7, 0), (1.2, 1.6, 5.2, 1.5, 0), (-1.5, -1.6, 5.3, 1.9, 0)]; at = np.radians(np.arange(0, 375, 15)); give = np.ones(25); drop = np.zeros(25)
        for d, g, z in ((30, .93, -.1), (45, .82, -.6), (60, .90, -.35), (75, 1, .12), (105, .93, 0), (120, .95, -.1), (165, 1, .1), (225, .9, -.55), (240, .96, -.3), (315, .9, -.3), (330, .97, .05)): give[d // 15], drop[d // 15] = g, z
        def bend(P):                                                     # the ring is pushed in where it was hit, and bent with corners all round
            x, y, z = P.T; k = step(2.3, 3.6, np.hypot(x, y)); a = np.arctan2(y, x) % (2 * np.pi); g = 1 - k * (1 - np.interp(a, at, give)); return np.c_[x * g, y * g, z + k * np.interp(a, at, drop) - .035 * x]
        def straight(c):                                                 # where a place on it was before, so that its paint is bent with it
            a = np.arctan2(c.y, c.x) % (2 * np.pi); far = np.hypot(c.x, c.y); q = far
            for _ in range(6): q = far / (1 - step(2.3, 3.6, q) * (1 - np.interp(a, at, give)))
            return q, c.z + .035 * c.x - step(2.3, 3.6, q) * np.interp(a, at, drop)

    # Ring and body are one round piece: a broad pale lid with a groove round it and a small opening in its middle, below it a funnel and the drum with the motor
    v.on('CHASSIS')
    def ring(c):
        v.coat(c); a = np.arctan2(c.y, c.x); q, h = straight(c) if hurt else (np.hypot(c.x, c.y), c.z); inside = (q < 1.98) & (h > 7); top = h > 7.7
        c.lay(inside * step(8.5, 8.1, h), TAN * .55); c.lay(inside * step(7.6, 7.3, h), rgb(26, 32, 24))
        notch = np.abs((a / (np.pi / 4)) % 1 - .5) * np.pi / 4 * q; c.lay(top * step(.27, .22, notch) * step(3.2, 3.26, q), DARK * 1.1)
        c.lay(top * band(2.62, 2.86, q, .05), DARK * 1.1); c.col = c.col * np.where(inside, 1, np.where(top, .88, np.where(h < 6.4, 2.1, 1.5)))[:, None]; seam(c, np.where(~top, h - 6.4, 9)); seam(c, np.where((h < 6.4) & (h > 4.2), (np.abs((a / (np.pi / 4)) % 1 - .5)) * np.pi / 4 * q, 9), deep=.35)
        under = np.abs((a / (np.pi / 4)) % 1 - .5); under = (.5 - under) * np.pi / 4 * q; c.lay((h < 6) * step(1.15, .8, np.hypot(under / .48, (h - 5.28) / .5)), DARK * .9); c.lay(.6 * band(4.35, 4.95, h, .14) * step(.5, .2, under), rgb(84, 66, 46)); c.lies -= inside
        if hurt:                                                         # smoke has drawn outwards over the lid, most of it at both sides of the hole in its rim, where the paint stays pale so that one sees it
            burn = cloud(np.c_[np.cos(a) * 3.6, np.sin(a) * 3.6, .3 * (q - h)], .8, 23, 3) + .1 * np.exp(-((a - .15) / .35) ** 2) + .1 * np.exp(-((a - 1.45) / .35) ** 2) - .14 * np.exp(-((a - .785) / .3) ** 2) + .05 * step(2.7, 3.6, q); on = h > 7; sooty(c, BROWNED * .9, .75 * on * step(.47, .62, burn)); sooty(c, CHAR * 2.2, .9 * on * step(.58, .70, burn))
            torn(c, (h > 7.5) * (q > 2.7), (a - .785) * 3.6, h - 8.47 + .9 * np.maximum(3.6 - q, 0), .58, 2, .2, 1.2, 1.5)
    body = lathe([(4.02, 0), (4.02, 1.72), (4.28, 2), (6.3, 2.4), (7.72, 3.64), (8.02, 3.8), (8.36, 3.76), (8.62, 3.46), (8.7, 3.1), (8.72, 2.2), (8.62, 1.98), (8.4, 1.9), (7.3, 1.86), (7.25, 0)], 24, .1)
    v.add(warped(body, lambda P: bend(P @ UP.T) @ UP) if hurt else body, ring, put(turn=UP))
    def scoop(c): v.coat(c); c.col = c.col * 1.5; c.lay(step(.9, .95, -c.LN[:, 2]), DARK)
    v.add(solid([[(2.05, -.34, 5.02), (2.05, .34, 5.02), (2.05, .2, 5.62), (2.05, -.2, 5.62)], [(2.44, -.25, 5.02), (2.44, .25, 5.02), (2.36, .15, 5.56), (2.36, -.15, 5.56)]], 0), scoop, [put(turn=about('z', 45 * i)) for i in range(8) if not (hurt and i == 7)])
    def neck(c): v.coat(c); c.col = c.col * 1.75
    r = lambda z, k: [(k, k, z), (-k, k, z), (-k, -k, z), (k, -k, z)]; v.add(solid([r(2.2, .9), r(4.1, .98)], .1), neck)
    def collar(c): v.coat(c); c.col = c.col * 1.2; c.lay(step(1.5, 1.35, c.a), GUN)
    v.round([(.95, .6), (.95, .86), (1.5, .9), (1.58, 1.46), (2.1, 1.5), (2.3, 1.2), (2.3, .7)], put(turn=UP), collar, 12, .05)
    eye(v, put((1.05, 0, 3.2), turned(('y', -12))), .62, PALE * 1.9, wide=.5)

    # The rotor, and the cone over its hub in the army's colour
    hub = put((0, 0, 8.4), UP); v.on('FAN', about=((0, 0, 8.4), 'z'))
    def white(c): c.lay(c.all, WHITE * 1.05); c.lay(step(1.5, 1.58, np.hypot(c.x, c.y)), GUN); c.lies -= 1
    rotor(v, hub, 4, (.4, 1.76), (.8, 1.0), (24, 14), white, broken=(3,) if hurt else ())
    if hurt:                                                             # one blade has come up over the ring, torn off at its end
        rows = [[(x + h + .3 * q, q, z) for q, h in ((w, 0), (w * .3, t), (-w * .5, t), (-w, 0), (-w * .5, -t), (w * .3, -t))] for x, z, w, t in ((0, .4, .4, .06), (.1, .8, .42, .06), (.48, 1.25, .45, .06), (.66, 1.9, .48, .06), (.76, 2.45, .5, .05), (.8, 2.7, .2, .04))]; v.add(loft(rows), lambda c: (c.lay(c.all, WHITE * (1.05 + .9 * step(.2, -.2, c.N[:, 2]))[:, None]), c.lay(step(2.15, 2.5, np.hypot(c.b, c.c) + .5 * (cloud(c.P, 2, 5, 2) - .5)), CHAR * 2), np.subtract(c.lies, 1, out=c.lies)), hub @ put(turn=about('x', 90 * 3)))
    v.round([(-1.16, .62), (.06, .62)], hub, GUN, 10)
    v.on('HOUSECOLOR01', about=((0, 0, 8.4), 'z'))
    v.round([(8.44, .78), (8.62, .84), (9.0, .78), (9.45, .6), (9.85, .32), (10.15, 0)], put(turn=UP), army, 12, 0)

    # Two tubes look back and up
    v.on('HOUSECOLOR02')
    for s in (1, -1):
        M = along((.52, 1.86 * s, 1.35), (-.86, 1.86 * s, 3.0))
        if hurt and s > 0: M = hinged((0, 1.5, 2), ('x', -28), ('y', 24)) @ M
        v.round([(-.1, 0), (-.08, .44), (2.2, .5), (2.2, .34), (1.5, .32), (1.5, 0)], M, lambda c: (c.lay(c.all, ARMY * 1.3, team=True), c.lay((np.hypot(c.b, c.c) < .38) * (c.a > 1.45), DARK * .5), c.lay(band(.5, .72, c.a), GUN)), 10, .03)
        v.box((-.3, .3), (1.05, 1.6), (1.75, 2.15), GUN, .05, at=[np.diag([1., s, 1, 1])])

    # The gun hangs on a cross axle, dark at its root with slots to cool it, and a pale barrel
    v.on('TURRETEL01')
    def case(c): c.lay(c.all, GUN); c.lay((np.abs(c.LN[:, 0]) < .5) * (c.LN[:, 2] > -.5) * band(.3, .62, (c.x - 2) / .6 % 1, .05) * band(2., 3.8, c.x), DARK * .3); worn(c, GREY, .25, 0)
    v.round([(-.85, 0), (-.85, .5), (.85, .5), (.85, 0)], put((.95, 0, 1.92), LEFT), GUN, 9, 0)
    v.hull([(1.1, 1.5), (3.7, 1.42), (3.95, 1.6), (3.95, 2.3), (3.7, 2.46), (1.3, 2.46)], .54, case, .07)
    def barrel(c): c.lay(c.all, PALE); seam(c, c.a - .75, c.a - 1.5, wide=.07); c.lay(step(2.75, 2.85, c.a), GUN)
    v.gun((3.8, 0, 1.9), (6.95, 0, 1.9), [(0, .42), (.06, .42), (.08, .3), (.84, .28), (.86, .38), (1, .38)], barrel, .55, 9)
    return v
