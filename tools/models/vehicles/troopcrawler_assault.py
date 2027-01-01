# The infantry general's Troop crawler: the same carrier, made for eight men who shoot out of it. Two long armoured rails along its roof with a lamp at each end, a long slit in each side, and before its nose four claws with which it rams.
from vehicles.carriers_parts import *
from vehicles.troopcrawler import SIDE, begun, body, dusted, framed, locker, tanks, wheels

REPLACES, DAMAGED = 'nvtclri', 'nvtclri_d'

def make(hurt=False):
    v = begun(hurt, 'GENERALS MOD')
    if hurt:                                                             # his rails, his doors and the rooms over the hind wheels have holes of their own
        v.fires += [((-3, 5.6, 13), 1.9, (-1, .05, .1), 8), ((3.5, -5.8, 13), 1.6, (-1, 0, .1), 7), ((-12.5, 9, 10.2), 1.9, (-.7, 0, .6), 6), ((-16, -9, 10.2), 1.9, (-.7, 0, .6), 6), ((22.5, -6, 6), 1.4, (-.3, 0, 1), 4)]
        v.shots = [q for q in v.shots if q[1] not in (8.4, -8.4, 8.3, -8.2) and q[0] > -20] + [(6.6, 6.05, 13, .85), (-9.3, 6.05, 13, .75), (-16.6, 5.2, 14.1, .7), (4.1, -6., 13, .95), (-7.2, -6.1, 13, .7), (-1.5, 8.9, 5.4, 1.05), (-3.6, 8.5, 8.9, .55), (-2.9, -8.9, 6.2, 1.1), (-.3, -8.5, 8.9, .5), (-21.6, 3.9, 10.2, .8), (-22.5, -1.6, 8.9, .9), (-22.7, 5.6, 6.3, .6), (-22.1, -2.6, 4.5, 1.),
                                                                         (-12.3, 8.9, 10., 1.2), (-19.2, 8.9, 9.6, .8), (-15.4, -8.9, 10.1, 1.25), (-8.6, -8.9, 9.6, .8), (21.3, 0, 5.4, 1.1), (23, 5.9, 6.6, .8), (12.9, -1.5, 11.95, .7)]
    body(v, hurt, False); brow(v); shelves(v, hurt); stern(v, hurt); rails(v, hurt); ram(v, hurt); tanks(v, hurt, 7.1, 12.7, 1.2); wheels(v, hurt, 12); return v

LEAF = [(-5.6, 8.3), (-4.5, 9.7), (.8, 9.7), (1.9, 8.3), (.7, 2.8), (-4.3, 2.8)]
def striped(c, on, way, wide=.8):
    """Broad dark stripes on a plate, as people know them from him."""
    c.lay(on * band(.24, .76, way / wide / 2 % 1, .07), DEEP * .32)

def brow(v):
    """A step over the bow, with one long slit for those who steer, and low down a plate that stands out at each corner."""
    def skin(c):
        pale(c); up, fore = c.N[:, 2] > .9, c.N[:, 0] > .6; striped(c, up * step(.35, .45, c.edge), c.x * .55 + np.abs(c.y) * .9, .62); c.lay(fore, DEEP * 1.5); hole(c, fore, rounded(c.y, c.z, (-3.9, 3.9, 10.95, 11.55), .1), .25)
    v.hull([(10.6, 11.9), (14.3, 11.95), (15.1, 11.7), (14.7, 10.3), (10.6, 10.3)], [5.2, 5.2, 5, 5.2, 5.2], skin, w=.2)
    v.stack([(13, 8.4), (15.9, 8.95), (21.9, 5.2), (21, 4.4), (13, 6.5)], [(7.3, .25), (8.2, 0), (8.75, .35)], main, both=True)

def shelves(v, hurt):
    """Over the hind wheels a room for those who shoot, as high as the roof, and on it lies the tank; between the wheels a door that lies close to the flank, bent as that is."""
    def skin(c):
        main(c); wall, up = np.abs(c.N[:, 1]) > .7, c.N[:, 2] > .9; c.lay(.7 * wall, DEEP * 1.1); c.col = c.col * (1 + .2 * wall)[:, None]; striped(c, up * step(.3, .4, c.edge), c.x + np.abs(c.y) * .9, .75)
        d = rounded(c.x, c.z, (-19.3, -7.3, 9.15, 11.5), .2); plate(c, wall, d, .72, .16); hole(c, wall, rounded(c.x, c.z, (-18.2, -8.4, 9.95, 10.75), .1), .2)
    v.add(solid([[(-22, 8.35, 8.3), (-4.9, 8.35, 8.3), (-4.9, 5, 8.3), (-22, 5, 8.3)], [(-21, 9.1, 12.1), (-6.3, 9.1, 12.1), (-6.3, 5, 12.1), (-21, 5, 12.1)]], .22), skin, both=True)
    def leaf(c):
        main(c); on = np.abs(c.LN[:, 1]) > .8; framed(c, on, inner=DEEP * 1.25, rim=GREEN * 1.3); hole(c, on, rounded(c.x, c.z, (-3.3, -.3, 6.5, 7.4), .1), .14); c.lay(on * step(.06, -.04, rounded(c.x, c.z, (-3.2, -.4, 6.1, 6.35), .08)), PALE * 1.5); joint(c, np.where(c.z < 7, c.z - 5.7, 9), on=on * (c.edge > .6))
        c.lay(on * step(.06, -.06, rounded(c.x, c.z, (-1.05, -.3, 3.9, 5.3), .15)), BLACK); c.lay(on * step(.05, -.05, rounded(c.x, c.z, (-.85, -.5, 4.2, 5.), .1)), PALE * 2); dusted(c, on + 0., 3.2, 6.2)
    v.hull([(-5.6, 8.25), (1.9, 8.25), (.7, 2.8), (-4.3, 2.8)], (5.3, 8.9), leaf, both=True, w=.1)
    def high(c): main(c); c.lay(.85 * c.all, DEEP * 1.02); up = c.LN[:, 2] > .9; framed(c, up, inner=DEEP * .95, rim=GREEN * .95); c.bare = c.all
    v.stack([(-3.75, -.6), (3.75, -.6), (2.7, 1.15), (-2.7, 1.15)], [(-.1, 0), (.32, .03)], high, at=SIDE(-1.85, 9.), both=True, w=.08)
    v.box((-3.7, .1), (7.9, 9.), (2.5, 2.86), lambda c: (c.lay(c.all, IRON * 1.3), c.lay((c.LN[:, 2] > .9) * band(.3, .7, c.a * 1.6 % 1, .1), IRON * .5)), both=True, w=.08, fine=.7); locker(v)

def stern(v, hurt):
    """One face that is bent along its middle: from the roof it comes out to the bend, and from there goes in again down to the ground, its corners cut off. The ramp in its frame runs through both halves, and two orange lamps look out of the upper one, where the light falls."""
    def skin(c):
        main(c); aft = c.N[:, 0] < -.5; low = c.N[:, 2] < 0; c.col = c.col * (1 + .25 * aft + 1. * low)[:, None]; frame = rounded(c.y, c.z, (-4.5, 4.5, 3.4, 11.3), .5)
        c.lay(.8 * aft * step(.06, -.06, frame), GREEN * np.where(low, 1.95, 1.15)[:, None]); c.lay(aft * step(.36, .28, np.abs(frame + .1)), PALE * np.where(low, 1.9, 1.08)[:, None]); c.col = c.col * (1 - .8 * aft * step(.2, .08, np.minimum(np.abs(frame - .36), np.abs(frame + .58))))[:, None]
        hole(c, aft, rounded(c.y, c.z, (-1.5, 1.5, 9.5, 10.15), .1), .25); plate(c, aft, rounded(c.y, c.z, (-3.1, 3.1, 4.5, 6.9), .2), .9); c.lay(aft * step(.06, -.06, rounded(c.y, c.z, (1.7, 2.5, 5., 6.3), .15)), BLACK); c.lay(aft * step(.05, -.05, rounded(c.y, c.z, (1.95, 2.25, 5.25, 6.05), .1)), PALE * 2.4)
        [plate(c, aft, rounded(s * c.y, c.z, (5.4, 7.1, 3.6, 5.8), .2), .85) for s in (1, -1)]; c.lay(.6 * aft * step(.3, .1, np.abs(c.z - 7.95)) * step(.34, .5, cloud(c.P, .6, 48, 2)), CREAM * .95); rivets(c, [(-22.9, y, 7.35) for y in (-5.4, 5.4)] + [(-21.4, y, 10.6) for y in (-5.1, 5.1)], .25)
    v.add(solid([[(x, y, z) for x, y in q] for z, q in ((2.8, [(-21.6, 7.), (-20.6, 8.1), (-18.5, 8.1), (-18.5, -8.1), (-20.6, -8.1), (-21.6, -7.)]), (7.95, [(-23.2, 7.5), (-21.9, 8.9), (-18.5, 8.9), (-18.5, -8.9), (-21.9, -8.9), (-23.2, -7.5)]), (9.8, [(-21.95, 6.4), (-21.3, 7.6), (-18.5, 7.6), (-18.5, -7.6), (-21.3, -7.6), (-21.95, -6.4)]), (12.02, [(-20.45, 5.05), (-20.2, 5.3), (-18.5, 5.3), (-18.5, -5.3), (-20.2, -5.3), (-20.45, -5.05)]))], .18), skin)
    def orange(c): q = np.hypot(c.b, c.c); c.lay(c.all, DARK); dead = hurt and c.P[0, 1] < 0; c.lay(step(.66, .58, q), rgb(90, 40, 24) if dead else rgb(255, 104, 30) * 1.7); c.col = c.col * (1 + .6 * step(.35, .1, q))[:, None]; c.bare = c.all; c.lies -= 1
    for s in (1, -1): v.round([(-.2, .78), (.16, .78), (.26, .62), (.26, 0)], put((-22.57, s * 6.1, 8.85), turned(('z', 180), ('y', 34))), orange, 12, fine=1.4)
    v.box((-22., -21.3), (-3., 3.), (2.75, 3.1), IRON * .9, w=.08, fine=.6)

def rails(v, hurt):
    def skin(c):
        main(c); c.lay(.5 * step(.3, .1, c.edge), PALE)
        for a, b in ((-20.3, -19.1), (-18.4, -12), (-11.2, -3.4), (-2.6, 4.2), (5, 9.4), (10, 11.3)):
            for on, q, z in ((c.LN[:, 2] > .9, c.b, (-.55, .55)), (np.abs(c.LN[:, 1]) > .9, c.c - 1.05, (-.58, .58))): d = rounded(c.a, q, (a, b, *z), .1); c.lay(on * step(.05, -.05, d), DEEP * .62); plate(c, on, d, 1, .13, .7)
    def torn(c): skin(c); end = np.minimum(np.abs(c.a + 1.6), np.abs(c.a + 4.4)) + .9 * (cloud(c.L, .9, 46, 2) - .5); c.lay(step(1.1, .6, end), BLACK * 1.5); c.lay(.8 * step(.3, .2, end) * (c.edge < .4), NAKED)
    rail = lambda x0, x1, a=0, b=0: solid([[(x0 + q * a, y, z), (x1 - q * b, y, z)][::k] + [(x1 - q * b, -y, z), (x0 + q * a, -y, z)][::k] for z, q, y, k in ((0, 0, .92, 1), (2.1, 1, .92, 1))], .16)
    for s in (1, -1):
        M = put((0, s * 5.15, 11.95), turned(('z', -1.6)) if hurt and s < 0 else None)
        if hurt and s > 0:                                               # a shell has cut the left one in two, and its front half has been lifted out of its seat
            F = M @ hinged((12.5, 0, 0), ('z', -2.6), ('y', .9)); v.add(rail(-21.5, -4.3, .6, .7), torn, M); v.add(rail(-2, 12.9, -.6, 1), torn, F); v.box((-4.9, -1.2), (-.5, .5), (-.1, .5), BLACK * 1.5, at=[M], w=.05)
        else: F = M; v.add(rail(-21.5, 12.9, .6, 1), skin, M)
        lamp(v, [F @ put((12.45, 0, 1.05), about('y', -25))] + [M @ put((-21.25, 0, 1.05), turned(('z', 180), ('y', 16)))], .78, V(2.2, 1.9, .9), True, not (hurt and s < 0))

def ram(v, hurt):
    """His ram: an upright plate that closes the whole bow, and before it, grown together with it, four short broad ribs, of which the outer ones stand higher and spread like wings."""
    def wall(c):
        main(c); fore = c.N[:, 0] > .7; c.col = c.col * (1 + .25 * fore)[:, None]; [plate(c, fore, rounded(c.y, c.z, (y - 1.2, y + 1.2, 3.7, 7.5), .25), .72, .2) for y in (-3.95, 0, 3.95)]; joint(c, c.z - 8.05, on=fore + 0.); rivets(c, [(21.3, y, 7.8) for y in (-5.3, -2.6, -1.2, 1.2, 2.6, 5.3)], .25); dusted(c, fore + 0., 3, 6.5)
    v.add(solid([[(14.6, 6.2, 2.9), (20.7, 5.5, 2.9), (20.7, -5.5, 2.9), (14.6, -6.2, 2.9)], [(14.6, 7.2, 8.3), (21.75, 5.5, 8.3), (21.75, -5.5, 8.3), (14.6, -7.2, 8.3)]], .16), wall)
    def rib(c):
        main(c); side, fore, up = np.abs(c.LN[:, 1]) > .9, c.LN[:, 0] > .7, c.LN[:, 2] > .7; c.lay(.25 * (fore | up), PALE); c.col = c.col * (1 + .3 * fore + .3 * side - .12 * up)[:, None]; k = fore * step(.34, .44, c.edge); c.lay(k, DEEP * .5); c.lay(side * band(.34, .5, c.edge, .05), BLACK); c.lay(.75 * fore * step(.3, .2, c.edge) * step(.46, .6, cloud(c.L, .8, 47, 2)) * step(7.4, 4, c.c), IRON * 1.3); c.bare = c.all; dusted(c, side + fore * 1. - k, 2.4, 5)
    def broken(c): rib(c); d = 6.4 - c.c - .5 * (2.4 - c.a) + 1.1 * (cloud(c.L, .9, 48, 2) - .5); c.lay(step(1.2, .5, d), BLACK * 2); c.lay(.7 * step(.3, .15, c.edge) * step(.9, .6, d) * step(.45, .6, cloud(c.L, 1.1, 49, 2)), NAKED * .45)
    for i, (y, lift, out) in enumerate(((5.95, .95, 16), (1.95, 0, 0), (-1.95, 0, 0), (-5.95, .95, -16))):
        M = put((20, y, lift), turned(('z', out)))
        if hurt and i == 1: M = M @ hinged((0, 0, 3), ('y', -7), ('z', 11), ('x', 6))          # pushed aside, and a piece of its head is gone
        o = [(-1.2, 2.6), (1.9, 2.2), (2.35, 2.5), (3.55, 7.9), (3.1, 8.5), (-.6, 8.5)] if not (hurt and i == 1) else [(-1.2, 2.6), (1.9, 2.2), (2.35, 2.5), (3.1, 5.9), (1.9, 6.8), (1.4, 8.2), (-.6, 8.5)]
        v.hull(o, .92, broken if hurt and i == 1 else rib, at=M, w=.1)
