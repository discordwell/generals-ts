# China's carpet bomber: a long thin body, great wings swept back with the army's colour along their whole front edge and China's sign, a golden rhomb in a line on red in a yellow wheel with teeth, eight jets in four pairs that hang far before the wing, a tall swept fin, two bays below. Shot down, it falls with its left wing folded back along the body.
from vehicles.cargo_parts import *

REPLACES, DAMAGED = 'nvcbomber', 'nvcbomber_d'
GREEN, PALE, DEEP, BELLY = rgb(138, 150, 108), rgb(165, 176, 132), rgb(108, 120, 84), rgb(92, 102, 84); FLAP, DARKER = rgb(108, 116, 84), rgb(72, 82, 60)
BODY = [(52.5, .35, 4, .4, .5, 2, 2), (51.4, 1.3, 4, 1.15, 1.2, 2, 2), (49, 2.7, 4.1, 2, 2.3, 2, 2), (46, 4, 4.3, 2.75, 3.2, 2, 2), (45.3, 4.3, 4.35, 2.85, 3.45, 2, 2), (43, 5, 4.6, 3.85, 4.1, 2, 2.1), (41.2, 5.45, 4.75, 4.75, 4.45, 2.1, 2.2), (40, 5.7, 4.8, 4.8, 4.6, 2.1, 2.2), (36, 5.9, 4.9, 4.85, 4.8, 2.1, 2.3),
        (-20, 5.9, 4.7, 4.6, 4.6, 2.1, 2.4), (-33, 5.7, 4.7, 4.5, 4.5, 2.1, 2.3), (-46, 4.8, 5.9, 3.1, 3.6, 2, 2.1), (-58, 3.8, 6.7, 2.15, 2.4, 2, 2), (-66.5, 3, 7, 1.7, 1.9, 2, 2), (-68.5, 2.3, 7, 1.3, 1.5, 2, 2)]
WING = [(0, 20.8, -5.9, 8.2, 1.9), (4.5, 18, -7.4, 8.2, 1.8), (20.6, 8.1, -13, 7.95, 1.4), (40.2, -4.2, -19.9, 7.7, 1), (60, -17, -26.8, 7.45, .6), (63.4, -19.4, -28, 7.4, .45), (64.6, -21.4, -28.3, 7.38, .3), (65, -23.6, -28.2, 7.37, .2)]
TAIL = [(0, -43.5, -64, 6.9, 1.1), (3.5, -46.4, -64, 6.9, 1), (17.2, -57.6, -63.9, 6.9, .5), (18.6, -59, -63.8, 6.9, .35), (19.1, -60.6, -63.5, 6.9, .2)]
FIN = [(0, -45.2, -60.8, 0, 1.3), (14, -58.2, -65.9, 0, .8), (15.6, -59.8, -66.5, 0, .55), (16.2, -61.6, -66.6, 0, .25)]
PAIRS = [(21, 7.6, 20.6), (9.2, -4.2, 40.25)]                             # front, back, and how far out

HULL = Hull(BODY)
PANES = [[(k * y, x) for y, x in q] for q in ([(.13, 45.1), (2.15, 44.7), (2.35, 41.4), (.13, 41.4)], [(2.7, 44.3), (4.45, 42.3), (4.6, 40.3), (2.9, 41.2)]) for k in (1, -1)]          # seen from above: two large ones ahead, one to each side
FIN_LIGHT = 1.62                                                         # how bright an upright plate is painted, so that it shines as people know it: the light comes from above

def make(hurt=False, fallen=False):
    def main(c, paint=coat(GREEN, PALE, DEEP, size=.07)): paint(c); worn(c, PALE * 1.05, .2, .1, (.3, 1, 1), 6); c.rough = .88 * c.all
    v = Plane(main, off=-.45); v.shots = []; wing, tail, fins = Wing(WING), Wing(TAIL), Wing(FIN); left, right = (), ()
    if hurt:                                                             # a long tear along each wing and one behind the cockpit; a gun has drawn a row of holes over the body and one along the left wing
        v.singed = .12; v.grime, left, right, v.blazes = .3, (), torn((30, 37), 3, 5, 2), [((9, -20, 8.6), 1.7, (-1, -.3, 0), 10), ((-9, 3.6, 8.4), 1.6, (-1, 0, 0), 15)]
        v.wounds = [((-2, 22, 8.6), 10, 2.2, (-.5, 1, 0), 't', 101), ((-7.4, -33, 8.1), 8.4, 2.0, (.72, 1, 0), 't', 105), ((27, 3.4, 8.2), 7, 1.6, (1, .12, 0), 't', 93), ((-17, 1.6, 9), 4.6, 1.2, (1, -.3, 0), 't', 96), ((-58, 8, 7.1), 3.4, .9, (-.4, 1, 0), 't', 106), ((-61, 0, 20.6), 3.6, 1.2, (.5, 0, 1), 's', 108), ((20, -5, 6.4), 5, 1.3, (1, 0, .2), 's', 99)]
        v.shots = [((13, -3.4, 9), (-12, 4.4, 8.6), 7, 5), ((3, 9, 8.9), (-15, 46, 8), 9, 7), ((2, -12, 8.8), (-4, -25, 8.4), 4, 8)]
    if fallen:
        v.blazes = [((18, -2, 9), 2.3, (-1, 0, 0), 18)]; v.wounds = [w for w in v.wounds if abs(w[0][1]) < 10] + [((2, -3.2, 9), 4.6, 1.2, (1, .2, 0), 't', 111)]
    v.on('CHASSIS')
    def skin(c):
        main(c); c.lay(step(-.05, -.75, c.N[:, 2]) * .8, BELLY); up = c.N[:, 2] > .1; side = (np.abs(c.N[:, 1]) > .6) & (c.z > 2)
        RINGS = (-57, -46, -33, -21, 20.5, 38.8); tones(c, [np.digitize(c.x, RINGS), (c.z > 6.4) + up * (np.abs(c.y) < 2.6)], .09); seams(c, [c.x - x for x in RINGS] + [np.where(np.abs(c.y) > 3, c.z - 6.4, 9)], None, .5, lit=.26)
        for x, y, tone in (((23, 34.4), (-2.3, 2.3), .88), ((-18.6, -9.6), (-2.5, 1), 1.08), ((-31, -24), (-1.8, 2.2), .9), ((2, 12), (-2, 2), 1.06)): panelled(c, c.x, c.y, x, y, c.N[:, 2] > .6, tone, .28, .45)
        for x, z, tone in (((24, 33), (2.6, 5.9), 1.05), ((-30, -22.4), (2.8, 5.8), .93)): panelled(c, c.x, c.z, x, z, side, tone, .36)
        screens(c, c.y, c.x, PANES, PALE * 1.62, c.N[:, 2] > .05, glints=(1,))
        c.lay(step(49.8, 50, c.x), DARKER); c.col = c.col * .52; [strafed(c, *q) for q in v.shots]
        c.lay(step(-33.2, -33.3, c.x) * step(5.5, 5.6, c.z + .065 * (c.x + 33)) * (np.abs(c.y) > 1.6), ARMY, team=True)
    v.add(HULL.sheets(), skin)
    aerial(v, 24, 9.7, 1.2, 1.9); aerial(v, -24, 9.2, 1, 1.5)
    def top(c, q):
        if c.LN[:, 2].mean() < 0: c.col = c.col * .86
        else:
            caps(c, c.a, c.b, [(10, 9.4), (3, 26.4), (-4, 31), (-4, 11)]); seal(c, c.a - 1.2, c.b - 15.4, 5)
            for _, x, y in PAIRS: streak(c, y, x - 3, 13, 2.3, .32)
            for q in v.shots: strafed(c, *q)
        edged(c, wing.lead(c), 5.6 - .055 * c.b, ARMY, team=True)
    flown = winged(wing, main, FLAP, (8, 26, 44, 61), (10, 24, 34, 49), None, .5, top, dim=.88)
    if fallen:                                                           # the left wing has broken at its root and lies back along the body, its tip lower; of the right one a stump is left
        stubs(v, WING, flown, (None, 9.5)); s = np.array(WING); y = np.array([5.6, 10, 15, 20.6, 27, 33, 40.2, 50, 60, 63.4, 64.6, 65]); lead, trail, z, t = (np.interp(y, s[:, 0], s[:, k]) for k in (1, 2, 3, 4)); folded = Wing(np.stack([y, lead, lead - np.minimum(lead - trail, 9 + .34 * (y - 6)), 8.2 + (z - 8.2) * .2, t], 1), bite=torn((26, 34), 4, 41, 3), edge=[(5.5, 5), (7.4, 1.6), (8.6, 2.6), (10.4, 0)])          # where it goes into the body, its rear is gone
        root = V(17, 5.4, 7.2)
        own = [((-5, 24, 8.4), 9, 2.0, (-.6, 1, 0), 't', 114), ((-19, 50, 8.2), 4, 1.0, (-.5, 1, 0), 't', 116)]
        def burnt(c): keep = c.P; c.P = c.L.copy(); c.x, c.y, c.z = c.P.T; flown(c); gash(c, own); frayed(c, np.minimum(folded.torn(c), folded.root(c)), 2.6); c.P = keep; c.x, c.y, c.z = keep.T; c.spared = .75
        v.add(folded.sheets, burnt, put(root, turned(('x', -4), ('y', -3), ('z', 47))) @ put(-V(17, 5.4, 8.2)))
    else: wings(v, WING, flown, left, right)
    wings(v, TAIL, winged(tail, main, FLAP, (4.5, 17), (11,), DARKER, .5, back=.3))
    def finned(c): winged(fins, main, FLAP, (1, 14.4), (7,), DARKER, .5, back=.3, dim=FIN_LIGHT)(c); seal(c, c.b - 6.6, c.a + 57.2, 3.3, .95, 1.5)
    v.add(fins.sheets, finned, fin((0, 0, 8.7)))
    tin = coat(rgb(124, 129, 108), rgb(150, 153, 132), rgb(96, 102, 84), .12)
    for a, b, y in () if fallen else PAIRS:
        for s in (-1.9, 1.9):
            def pod(c, a=a, b=b): tin(c); edged(c, a - .3 - c.a, .5, BARE); plates(c, [c.a - (a - 4.4), c.a - (a - 8)], .35, .12); c.lay(step(b + 2.2, b + .6, c.a) * .7, SOOT)
            v.round([(b, .95), (b + 1.6, 1.2), (a - 4.5, 1.5), (a - 1.2, 1.5), (a - .3, 1.38)], put((0, y + s, .95)), pod, 12, w=.02, both=True, fine=.8)
            fan(v, put((a - .3, y + s, .95)), 1.38, 10, .14, 1, BARE, cols=12, both=True, fine=.6); v.round([(0, .95), (.9, .62), (.9, 0)], put((b + .9, y + s, .95), AFT), lambda c: (c.lay(c.all, mix(np.broadcast_to(HOT, c.col.shape), CHAR, step(.55, .1, np.hypot(c.b, c.c)))), setattr(c, 'bare', c.all)), 10, w=0, both=True, fine=.5)
        v.hull([(b - 9, 7.3), (b + 1.5, 1.6), (a - 3.6, 1.6), (a - 5.4, 3), (b + 4.4, 7.3)], (y - .32, y + .32), tin, w=.06, both=True, fine=.6); v.box((b + 2.6, a - 3.2), (y - 1.2, y + 1.2), (1, 1.9), tin, both=True, fine=.5)
    for name, y in (('DOOR01', (.08, 5.2)), ('DOOR02', (-5.2, -.08))):
        v.on(name)
        def leaf(c): c.lay(c.all, BELLY * 1.12); plates(c, [c.x + 17.6, c.x + 23.3, c.x + 29], .35, .13); c.col = c.col * (1 - .5 * np.exp(-(np.minimum(np.abs(c.x + 14.7), np.abs(c.x + 31.9)) / .2) ** 2))[:, None]
        flap(v, HULL, (-32, -14.6), y, leaf, .08, .2)
    v.on('CHASSIS')
    return v
