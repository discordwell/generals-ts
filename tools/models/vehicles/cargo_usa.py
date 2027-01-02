# America's transport, which drops Rangers, fuel bombs and supplies: clean and grey, a straight wing on top of a round body, four engines with silver cones, a tall fin with a long foot, a small black knob of a nose that sticks out below the windscreen.
from vehicles.cargo_parts import *

REPLACES, DAMAGED = 'avcargopln', 'avcargopln_d'
GREY_, PALE, DEEP, BELLY = rgb(167, 165, 148), rgb(193, 191, 173), rgb(139, 138, 124), rgb(112, 111, 101); FLAP, NOSE = rgb(136, 126, 106), rgb(66, 64, 62)
BODY = [(31.9, 2.7, 5.05, 2.5, 2.55, 2, 2), (31.5, 3.1, 5.05, 2.75, 2.8, 2, 2), (29, 5.25, 5.3, 4.75, 4.6, 2.1, 2.2), (28.5, 5.55, 5.35, 4.95, 4.75, 2.1, 2.3), (27.3, 5.95, 5.5, 5.5, 5.2, 2.1, 2.3), (25, 6.2, 5.6, 5.6, 5.5, 2.15, 2.4),
        (-18, 6.2, 5.6, 5.6, 5.5, 2.15, 2.4), (-28, 6.1, 5.8, 5.4, 5.6, 2.15, 2.5), (-36, 5.5, 6.9, 4.3, 4.6, 2.15, 2.5), (-45, 4.4, 8.4, 2.8, 3.4, 2.1, 2.3), (-52, 3.5, 9.4, 1.8, 2.2, 2, 2), (-55.2, 2.3, 9.9, 1.1, 1.3, 2, 2)]
WING = [(0, 5.2, -7.9, 10.75, 1.5), (7, 5.2, -7.9, 10.7, 1.45), (21.5, 5.2, -7.8, 10.5, 1.2), (40, 5.2, -4.7, 10.3, .85), (53, 5.1, -2.8, 10.15, .55), (55.2, 4.5, -2.2, 10.12, .4), (55.9, 3.2, -1.2, 10.1, .2)]
TAIL = [(0, -42.4, -54.2, 10.3, 1), (4, -43, -54, 10.3, .95), (19.5, -46, -51.6, 10.3, .55), (21.3, -46.9, -51.2, 10.3, .4), (21.8, -48, -50.8, 10.3, .2)]
FIN = [(0, -25.5, -54.6, 0, 1.2), (2.9, -38.8, -54.1, 0, 1.5), (16.8, -45.7, -52, 0, .95), (18.4, -46.8, -51.7, 0, .7), (19, -48.2, -51.2, 0, .3)]
HULL = Hull(BODY, [(-55, .7, .7, 0), (-46, .7, .74, .4), (-37, .7, .8, .9), (-28, .7, .83, 1), (24, .7, .83, 1), (29, .66, .82, 1), (31.9, .7, .8, .7)])
RADOME = [(35.8, .5, 4.6, .45, .5, 2, 2), (35.4, 1.15, 4.65, 1., 1.15, 2, 2), (34.3, 1.75, 4.75, 1.6, 1.7, 2, 2), (33, 2., 4.9, 1.85, 1.95, 2, 2), (31.6, 2.1, 5, 1.95, 2.05, 2, 2)]
RAMP = (-37.4, -28.1), (-3, 3)
ENGINES = [(11.9, 13.55, 8.6), (11.9, 27.8, 8.6)]
FRONT = [[(k * x, z) for x, z in q] for q in ([(.13, 7.95), (1.3, 7.95), (1.2, 9.7), (.13, 9.7)], [(1.56, 7.95), (2.95, 7.95), (2.7, 9.6), (1.46, 9.7)]) for k in (1, -1)]          # its windscreen, seen from ahead
BESIDE = [[(31.1, 7.6), (30.2, 9.35), (28.9, 9.5), (29.4, 7.6)], [(29.1, 7.6), (28.6, 9.5), (27.5, 8.9), (27.1, 7.6)]]                                                                # and from the side

PLATES = ((-3.4, 3), (7.4, 11.2), 1.06), ((-4, 3.6), (15.6, 25.6), .9), ((-3.2, 3.2), (29.6, 34.6), 1.08), ((-2.2, 3.4), (43.4, 51.4), .93)          # large plates of each wing, ahead and outwards, and how bright
FIN_LIGHT = 1.12                                                         # how bright an upright plate is painted, so that it shines as people know it: the light comes from above

def make(hurt=False, fallen=False):
    def main(c, paint=coat(GREY_, PALE, DEEP, size=.07)): paint(c); worn(c, PALE, .2, .07, (.25, 1, 1), 5); c.rough = .88 * c.all
    v = Plane(main, off=.3); wing, tail, fins = Wing(WING), Wing(TAIL), Wing(FIN); left = ()
    if hurt:                                                             # a long tear in its side before the wing, and one along the left wing that runs out of its rear edge, behind an engine that burns; a few short ones at the tail
        v.grime, v.singed, left, v.blazes = .3, .08, torn((22, 29), 2.6, 3, 2), [((1, 23.4, 10.9), 1.7, (-1, .05, 0), 8), ((-15.4, 5.9, 6.6), 1.5, (-1, 0, .12), 12)]
        v.wounds = [((16.6, 5.9, 5.8), 8.4, 2.0, (1, 0, -.16), 's', 3), ((-1.6, 18.6, 11), 9, 2.2, (-.3, 1, 0), 't', 11), ((-24, 5.6, 6.8), 4.2, 1.0, (1, 0, -.35), 's', 4), ((-1, -33, 10.7), 3.6, 1.0, (.8, 1, 0), 't', 12), ((-42.6, 0, 14.6), 5.4, 1.6, (1, 0, -.5), 's', 17), ((-49, -11, 10.6), 2.4, .7, (1, .5, 0), 't', 16), ((12, -6, 6), 5, 1.2, (1, 0, .2), 's', 9)]
    if fallen:
        v.blazes = [((3, 2, 10.9), 2.2, (-1, 0, 0), 16)]; v.wounds = v.wounds[:1] + v.wounds[2:3] + v.wounds[4:] + [((-13, -1, 11), 5, 1.2, (1, .2, 0), 't', 22)]
    v.on('CHASSIS')
    def skin(c):
        main(c); c.lay(step(-.05, -.75, c.N[:, 2]) * .8, BELLY); roof, side = c.N[:, 2] > .72, (np.abs(c.N[:, 1]) > .5) & (c.N[:, 2] < .72); RINGS = (-46, -37.6, -20.3, 13, 24.8); tones(c, [np.digitize(c.x, RINGS), roof * 1], .07)
        seams(c, [c.x - x for x in RINGS], None, .45, lit=.22); c.col = c.col * (1 + side * (.3 * np.exp(-((c.edge - .22) / .16) ** 2) * (c.z > 8) - .2 * step(2.4, 1, c.z)) - roof * .12)[:, None]
        for x, z, tone in (((14.4, 22.6), (3, 8.9), 1.07), ((-25.6, -18.2), (3, 9.3), .93), ((-35.6, -27.6), (6.7, 10.2), .74), ((-14.6, -9.4), (4.6, 9), 1.05), ((7.4, 12), (4.2, 8.2), .94)): panelled(c, c.x, c.z, x, z, side, tone)
        for x, z in (((16, 18), (3.8, 8)), ((-24.2, -21.8), (3.8, 8.2))): panelled(c, c.x, c.z, x, z, side, .9, .4)
        c.col = c.col * (1 + .24 * np.exp(-((c.x - 31.35) / .2) ** 2))[:, None]
        for x, y, tone in (((15.2, 23.6), (-2.5, 2.5), .92), ((-6.6, 4.2), (-2.7, 2.7), .94), ((-17.4, -11), (-3, .8), 1.08), ((-27, -18.8), (-2.2, 2.6), .93), ((-36, -29.5), (-1.7, 1.7), 1.06)): panelled(c, c.x, c.y, x, y, roof, tone, .24, .45)
        for x in (20.6, 9.6, -11.8): c.lay(step(.62, .5, np.hypot(c.x - x, c.z - 7.4)) * side, DEPTH)
        screens(c, c.y, c.z, FRONT, PALE * 1.05, (np.abs(c.y) < 3.2) * (c.x > 28) * (c.N[:, 2] > 0), glints=(2,)); screens(c, c.x, c.z, BESIDE, PALE * 1.05, (np.abs(c.y) > 3.15) * (c.N[:, 2] > -.1), glints=())
        c.lay(step(2.5, 2.3, np.hypot(c.y, c.z - 5.)) * (c.x > 31.7), DARK)
        c.lay(band(12.1, 12.7, c.x, .05) * side * .8, rgb(140, 40, 32)); bolt(c, c.z - 8.5, c.x + 31.6, 2.1, WHITE * 1.2, .97); c.col = c.col * (.92 - .11 * side)[:, None]; bay(c, *RAMP); c.lay(step(.32, .22, np.abs(np.abs(c.y) - 3.8)) * (c.N[:, 2] > 0) * band(-25, 19, c.x, .1), ARMY * 1.14, team=True)
    v.add(HULL.sheets(), skin)
    def knob(c): c.lay(c.all, NOSE); c.col = c.col * (1 - .3 * step(5.4, 4, c.z) + .35 * step(.55, .95, c.N[:, 2]))[:, None]; c.rough = .6 * c.all
    v.add(halves(body(RADOME, 7, 16)), knob)
    saddle = lambda x, z, y, low: [(x, y, z), (x, y - .8, z + .42), (x, -y + .8, z + .42), (x, -y, z), (x, -y, low), (x, y, low)]; v.add(solid([saddle(11.6, 10.7, 4.5, 10), saddle(5.8, 11.22, 4.9, 10), saddle(-8.2, 11.22, 4.9, 10), saddle(-13, 10.7, 4.5, 10)], .1), skin)          # the roof goes on over the middle of the wing
    v.add(body([(11, .2, 1.9, .2, .2, 2, 2), (8.5, 1.3, 1.9, 1.3, 1.5, 3.4, 3), (-10, 1.3, 1.9, 1.3, 1.5, 3.4, 3), (-15, .2, 1.9, .2, .2, 2, 2)], 8, 12, (2, 4, 8, 10)), lambda c: (main(c), c.lay(c.all * .4, BELLY), panelled(c, c.a, c.c, (-6, 3), (.9, 2.8), c.LN[:, 1] > .5, 1.05)), at=put((0, 5.7, 0)), both=True, fine=.7)
    aerial(v, 20.5, 11.1); aerial(v, -15, 11.1, .9, 1.4)
    def top(other):
        def paint(c, q):
            if c.LN[:, 2].mean() < 0: c.col = c.col * .86; return
            for _, y, _ in ENGINES: streak(c, y, 4.4, 14, 1.2, .38)
            caps(c, c.a, c.b, [(3, 9), (3, 17.6), (2.8, 31.8), (-3.4, 16.4)]); c.lay(band(36.4, 41, c.b, .06) * band(.12, .46, q, .01), ARMY, team=True)
            for x, y, tone in PLATES: panelled(c, c.a, c.b, x, y, 1., tone, .62, .6, .15)
            if other: mark(c, c.a + .3, c.b - 20.7, 5.6, rgb(74, 76, 72), CREAM * .96, k=.8)
            elif not hurt: bolt(c, c.a, c.b - 20.7, 3.9)          # where it stood the wing is torn open
        return paint
    ribs = (7, 20.6, 34.6, 50.5), (), RUBBERY, .5; flown = [winged(wing, main, FLAP, *ribs, top(k), dim=.69, joint=.24) for k in (False, True)]; stubs(v, WING, flown[0], (9.6, 8.6), flown[1]) if fallen else wings(v, WING, flown[0], left, other=flown[1])
    v.add(tail.sheets, winged(tail, main, FLAP, (4.6, 19.4), (12,), RUBBERY, .45, back=.32), both=True)
    def finned(c): winged(fins, main, FLAP * 1.1, (1.5, 17), (4,), RUBBERY, .45, back=.24, dim=FIN_LIGHT)(c); shielded_star(c, c.b - 8.3, c.a + 47.2, 4.1, WHITE * 1.5, .97); edged(c, fins.tip(c), 1.1, ARMY, team=True)
    v.add(fins.sheets, finned, fin((0, 0, 11)))
    for at in () if fallen else ENGINES: engine(v, at, 2.25, (-5.5, 1.1), main, both=True)
    return v
