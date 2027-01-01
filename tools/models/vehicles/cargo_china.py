# China's transport, which drops mines, men and the EMP bomb: heavy and green, a long flat roof with slanted shoulders that falls steeply to the windows, flat sides, a small cage of black panes in the nose, wings that sweep to their tips and hang a little, long pods for the wheels at both sides, a gunner's turret in the tail, a narrow red ring round the cones of its four engines, a pale crest on its fin and a red star.
from vehicles.cargo_parts import *
from vehicles.gattling_parts import RIM

REPLACES, DAMAGED = 'nvcargopln', 'nvcargopln_d'
GREEN, PALE, DEEP, BELLY = rgb(146, 154, 101), rgb(174, 181, 124), rgb(112, 121, 78), rgb(96, 104, 84); FLAP, DARKER = rgb(126, 116, 78), rgb(78, 86, 58)
BODY = [(41.5, .7, 5.35, .6, .75, 2, 2), (41.2, 1.1, 5.35, .9, 1.05, 2, 2), (38, 2.75, 5.2, 1.7, 2.3, 2, 2), (35, 4.15, 5, 2.3, 3.3, 2, 2), (33.2, 4.75, 5, 2.6, 3.8, 2, 2.1), (32.7, 4.9, 5.05, 2.75, 3.95, 2, 2.1), (30, 5.6, 5.3, 4.15, 4.6, 2.1, 2.2), (27.3, 6.2, 5.6, 5.45, 5.2, 2.1, 2.4), (26.7, 6.3, 5.65, 5.65, 5.35, 2.1, 2.5), (25, 6.45, 5.7, 5.6, 5.6, 2.2, 2.7),
        (-15, 6.45, 5.7, 5.6, 5.6, 2.2, 2.7), (-21, 6.3, 5.9, 5.4, 5.6, 2.2, 2.7), (-31, 5.6, 7.5, 3.8, 3.8, 2.2, 2.5), (-41, 4.3, 9.1, 2.2, 2.1, 2.1, 2.2), (-50, 3.1, 9.8, 1.45, 1.5, 2, 2), (-52, 2.6, 9.9, 1.3, 1.3, 2, 2)]
WING = [(0, 12.9, -2.7, 10.3, 1.7), (4, 12.2, -3.3, 10.3, 1.65), (21, 8.2, -5.3, 10, 1.3), (42.5, 3.8, -8.2, 9.25, .8), (52.6, -1.4, -9.5, 8.85, .5), (54, -3, -9.7, 8.8, .35), (54.6, -4.6, -9.6, 8.78, .2)]
TAIL = [(0, -40, -50.2, 9.7, 1), (4, -40.8, -50.2, 9.7, .9), (20, -45, -50.1, 9.7, .5), (21.4, -46.2, -50, 9.7, .35), (21.8, -47.4, -49.8, 9.7, .2)]
FIN = [(0, -20, -52.6, 0, 1.2), (5.8, -39.8, -51.4, 0, 1.5), (14.6, -44.2, -49.8, 0, 1), (16, -45, -49.6, 0, .7), (16.5, -46.2, -49.3, 0, .3)]
HULL = Hull(BODY, [(-52, .7, .7, 0), (-41, .68, .8, .5), (-31, .62, .94, .95), (-21, .6, .97, 1), (26.7, .57, .97, 1), (30, .58, .96, 1), (32.7, .62, .94, 1), (35.5, .66, .85, .5), (39, .7, .7, 0)], 38, hipped, HIPPED)
RAMP = (-30.4, -20.7), (-3.5, 3.5)
ENGINES = [(15.9, 19.25, 8.1), (12, 33.65, 7.65)]
FRONT = [[(-.98, 8.05), (.98, 8.05), (.94, 9.05), (-.94, 9.05)]] + [[(k * x, z) for x, z in ((1.32, 8.05), (2.95, 8.05), (2.85, 9.05), (1.28, 9.05))] for k in (1, -1)]          # its windscreen, seen from ahead
BESIDE = [[(32.5, 7.45), (31.35, 8.75), (30.35, 8.85), (30.9, 7.45)], [(30.5, 7.45), (30, 8.9), (28.8, 9), (29.1, 7.45)], [(28.7, 7.45), (28.45, 9), (27.5, 8.9), (27.5, 7.45)]]          # and from the side
FIN_LIGHT = 1.62                                                         # how bright an upright plate is painted, so that it shines as people know it: the light comes from above

def make(hurt=False, fallen=False):
    def main(c, paint=coat(GREEN, PALE, DEEP, size=.075)): paint(c); worn(c, PALE * 1.05, .25, .16, (.3, 1, 1), 9); c.rough = .88 * c.all
    v = Plane(main, off=.7); wing, tail, fins = Wing(WING), Wing(TAIL), Wing(FIN); left, right, HANGS = (), (), (27, 37.8)
    if hurt:                                                             # a long tear in its side behind the wing, and one along the right wing, whose flap hangs down; short ones behind the cockpit, in the left wing and at the fin's foot
        v.grime, v.singed, right, v.blazes = .3, .08, gone(wing, HANGS) if not fallen else (), [((-5, -24, 10.2), 1.8, (-1, 0, 0), 8), ((-12, 5.6, 7.6), 1.7, (-1, 0, .1), 15)]
        v.wounds = [((-16.4, 6.2, 7.2), 9, 2.1, (1, 0, -.2), 's', 35), ((1.4, -19, 10.2), 9.6, 2.1, (.28, 1, 0), 't', 43), ((2.4, 13.4, 10.3), 5, 1.2, (.9, 1, 0), 't', 41), ((20, 5.2, 8.8), 6.4, 1.4, (1, 0, .3), 's', 36), ((-40.4, 0, 14.4), 5.6, 1.6, (1, 0, -.35), 's', 47), ((-45, 11, 9.9), 3, .8, (.9, 1, 0), 't', 45), ((6, -6.4, 6), 5, 1.3, (1, 0, .2), 's', 39)]
    if fallen:
        v.blazes = [((8, -2, 11), 2.3, (-1, 0, 0), 17)]; v.wounds = v.wounds[:1] + v.wounds[3:] + [((18.4, -.8, 11.3), 4.8, 1.2, (1, .3, 0), 't', 51)]
    v.on('CHASSIS')
    def skin(c):
        main(c); c.lay(step(-.05, -.75, c.N[:, 2]) * .8, BELLY); roof, side = c.N[:, 2] > .72, (np.abs(c.N[:, 1]) > .5) & (c.N[:, 2] < .72); RINGS = (-45, -36, -13, 15, 26.4); tones(c, [np.digitize(c.x, RINGS), roof * 1], .08); seams(c, [c.x - x for x in RINGS], None, .45, lit=.22)
        c.col = c.col * (1 - .2 * side * step(2.4, 1, c.z) - .2 * roof)[:, None]
        slope = (c.N[:, 2] > .3) & side; low = side & ~slope; ridge = np.exp(-((c.edge - .3) / .17) ** 2) * (slope | roof) * (c.x < 33) * (c.x > -40); c.col = c.col * (1 + .2 * ridge)[:, None]
        for x, z, tone in (((16.2, 25.2), (8.7, 10.6), 1.06), ((.6, 13.6), (8.7, 10.6), .94), ((-12, -3), (8.7, 10.6), 1.06), ((-27, -19.6), (8.6, 10.7), .93)): panelled(c, c.x, c.z, x, z, slope, tone, .34, .5)
        for x, z, tone in (((15.8, 25.4), (4.4, 7.5), 1.06), ((3, 14.2), (5.4, 7.5), .93), ((-12.2, -2), (5.4, 7.6), 1.07), ((-26, -19.4), (3.2, 7.8), .92), ((-35.4, -27.4), (7, 9.4), .76), ((18.4, 24), (.8, 3.9), .95)): panelled(c, c.x, c.z, x, z, low, tone, .42, .6, .15)
        for x, y, tone in (((17.4, 24.6), (-2.1, 2.1), .95), ((-11, -5), (-2.3, .8), .93), ((-21, -14.6), (-1.8, 1.8), 1.04), ((3, 12), (-2.1, 2.1), 1.04)): panelled(c, c.x, c.y, x, y, roof, tone, .1, .22)
        c.col = c.col * (1 - .12 * ((c.N[:, 0] > .35) & (c.x > 26.8) & (c.x < 32.6)))[:, None]
        for x in (22.6, 18.6, -5): w = np.hypot(c.x - x, c.z - 6.5); c.lay(step(1.15, 1, w) * side * .7, PALE); c.lay(step(.9, .76, w) * side, DEPTH)
        for x in (5.4, 8.2): panelled(c, c.x, c.z, (x - .8, x + .8), (5.9, 7.2), low, .5, .4)
        front = c.N[:, 0] > np.abs(c.N[:, 1]); screens(c, c.y, c.z, FRONT, PALE * 1.12, front * (c.x > 28) * (c.N[:, 2] > 0), glints=(2,)); screens(c, c.x, c.z, BESIDE, PALE * 1.12, ~front * (c.N[:, 2] > -.1), glints=(1,))
        cage = step(37.9, 38.1, c.x) * step(41.3, 41.2, c.x); r = np.degrees(np.arctan2(c.y, c.z - 5.3)); bars(c, cage, [c.x - 38, c.x - 39.7, c.x - 41.25] + [(r - q) * .03 for q in (-152, -100, -52, 0, 52, 100, 152)] + [np.where(np.abs(r) > 160, 0, 9)], low=3, high=7, wide=.15, glass=rgb(38, 46, 52), deep=rgb(12, 14, 16), gleam=.3, bar=PALE * 1.05)
        c.lay(band(25.5, 25.9, c.x, .05) * low * .9, RED * .8); flight(c, c.z - 8.8, c.x + 31.4, 2., WHITE * 1.2, .97); c.col = c.col * (.9 - .08 * side)[:, None]; bay(c, *RAMP); c.lay(band(-18.4, -16.2, c.x, .06), ARMY, team=True)
    v.add(HULL.sheets(), skin)
    def gunner(c): c.lay(c.all, DARKER); bars(c, step(-52.3, -52.5, c.x), [c.y, c.z - 9.9, c.y - 1.4, c.y + 1.4], low=8.6, high=11, wide=.13)
    v.add(body([(-51.6, 2.2, 9.9, 1.25, 1.3, 2, 2), (-52.6, 2.1, 9.9, 1.2, 1.25, 2, 2), (-53.6, 1.4, 9.9, .8, .8, 2, 2), (-54, .3, 9.9, .2, .2, 2, 2)], 5, 12), gunner)
    for s in (1, -1): v.tube([(-53, .45 * s, 9.9), (-54.6, .45 * s, 9.9)], .13, INSIDE_DARK)
    def pod(c): main(c); c.col = c.col * 1.12; panelled(c, c.a, c.c, (-3, 5.6), (1, 3.1), np.abs(c.LN[:, 1]) > .5, 1.05); c.lay(step(.0, -.7, c.N[:, 2]) * .6, BELLY)
    v.add(halves(body([(14.2, .5, 2.1, .6, .9, 2.4, 2.4), (12.6, 1.35, 2, 1.4, 1.6, 3, 3), (9, 1.6, 2, 1.7, 1.8, 3.2, 3), (-4, 1.6, 2, 1.7, 1.8, 3.2, 3), (-8, .5, 2.1, .7, .8, 2.3, 2.3)], 9, 12)), pod, at=put((0, 5.7, 0)), both=True, fine=.7)
    aerial(v, 21, 11.3, 1, 1.8); aerial(v, -8, 11.3, .9, 1.4)
    def top(other):
        def paint(c, q):
            if c.LN[:, 2].mean() < 0: c.col = c.col * .86; return
            for (_, y, _), x in zip(ENGINES, (9, 6)): streak(c, y, x, 15, 1.5, .5)
            caps(c, c.a, c.b, [(6, 10.5), (5, 17), (2.6, 31), (-2.6, 15)]); c.lay(band(43, 53, c.b, .06) * band(.07, .5, q, .01), ARMY, team=True)
            if other: flight(c, c.a - .3, c.b - 26.5, 4.1, CREAM, .9)
            else: sign(c, .2, 26.5, 3.5, RIM * .9, k=.9); sign(c, .2, 26.5, 2.95, RED, k=1)
        return paint
    cuts = (7.5, 22, 38, 51.5), (12, 23, 38.6), DARKER, .5; flown = winged(wing, main, FLAP, *cuts, top(False), dim=.72); wings(v, WING, flown, left, right, other=winged(wing, main, FLAP, *cuts, top(True), dim=.72)) if not fallen else stubs(v, WING, flown, (8.4, 9.6))
    wings(v, TAIL, winged(tail, main, FLAP, (5, 19.6), (12,), DARKER, .45, back=.34))
    def finned(c): winged(fins, main, FLAP, (2, 14.8), (6,), DARKER, .45, back=.26, dim=FIN_LIGHT)(c); crest(c, c.b - 8.7, c.a + 46.2, 4.1, WHITE * 1.6, .97)
    v.add(fins.sheets, finned, fin((0, 0, 11.1)))
    for at, back in () if fallen else zip(ENGINES, ((-1, 1), (-3.2, 1))): engine(v, at, 2.35, back, main, cone=rgb(150, 150, 142), hoop=rgb(104, 34, 27), tip=1.7, both=True, slot=(.4, .2), edge=PALE)
    if hurt and not fallen: hanging(v, wing, HANGS, 24, flown, side=-1)
    return v
