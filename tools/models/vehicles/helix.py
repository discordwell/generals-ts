# The Helix, China's heavy helicopter: an armoured green hull of flat plates with hard folds, a low band of grey panes under a brow, two black intakes side by side under one wide casing, two rotors one above the other on one mast, twin fins at its tail, and wheels on struts far out to both sides.
from vehicles.helix_parts import *

REPLACES, DAMAGED = 'nvhelix', 'nvhelix_d'
MAST = (-.75, -.07, 20.13); UPRIGHT = put(MAST, turned(('y', 3.58))); TILT = UPRIGHT @ put(turn=UP)          # the mast leans a little ahead. Z of the first and X of the second go up it
LOW, HIGH = (13.4, 133.4, 253.4), (86.4, 206.4, 326.4)                    # where the blades of both rotors stand
# The cabin, from its belly up: height, and of its front, of the corner behind it and of its back how far ahead and how far out. The fourth and the fifth are the sill, set in; the sixth and seventh the brow, which stands out over the panes.
CAB = [(1.3, (15.8, 3.2), (15, 4.5), (14.1, 4.9)), (2.4, (21.8, 3.4), (18.8, 5.2), (14.1, 5.7)), (5.1, (26.5, 3.5), (22.9, 5.9), (14.1, 6.5)), (7.5, (26.85, 3.8), (23.1, 6.05), (14.1, 6.5)), (8.2, (26.2, 3.9), (22.8, 6.05), (14.1, 6.5)),
       (8.3, (25.75, 3.75), (22.5, 5.85), (14.1, 6.4)), (10.35, (23.5, 4.1), (21.1, 5.85), (14.1, 6.4)), (10.45, (24.05, 4.3), (21.5, 6.15), (14.1, 6.5)), (11, (23.6, 4.4), (21.2, 6.2), (14.1, 6.5)), (12.9, (21.3, 4.75), (19.5, 6.05), (14.1, 6.35)), (13.2, (20.7, 4.5), (19.1, 5.7), (14.1, 6))]
# The casing over both engines, from ahead: how far ahead; the valley in its middle; its roof plate, how high, and from where to where out; its fold, how high and how far out; its foot, how far out
CASING = [(14.2, 15.5, 17.55, 3.2, 5., 16.2, 6.72, 6.6), (11, 16, 17.85, 3.2, 5., 16.3, 6.72, 6.6), (4.6, 16.3, 18.1, 3.2, 5., 16.4, 6.72, 6.6), (-5.9, 16, 17.5, 3.1, 4.9, 15.7, 6.72, 6.5), (-11.5, 15.45, 15.55, 2.6, 3, 14.85, 3.7, 3.1), (-14.6, 14.5, 14.45, .6, .9, 14.1, 1.3, 1.1)]
def casing(x, v, p, a, b, f, y, foot): return [(x, 0, v), (x, a, p), (x, b, p), (x, y, f), (x, foot, 12.9), (x, -foot, 12.9), (x, -y, f), (x, -b, p), (x, -a, p)]
TAIL = [(-18.8, 3.25, 5, 12.6, 1.6, 1.8), (-22, 2.8, 6, 12.45, 1.4, 1.7), (-33.7, 1.6, 9.2, 12, 1, 1), (-38.6, .95, 10.4, 11.9, .7, .6), (-39.6, .8, 10.6, 11.8, .6, .5)]

# The loud paint that people remember: large soft fields of lilac grey and dark green, which run slanting over casing, shoulder and the front of the tail; and the last quarter of the tail, from pale through yellow to red.
LILAC, MOSS, LIME = rgb(178, 174, 190), rgb(72, 88, 42), rgb(108, 134, 28)
def livery(c, on=1.):
    for k, (at, way, long, wide, colour, share) in enumerate((((6.4, 6.3), 20, 6.4, 2.1, MOSS, .84), ((-.6, -5.9), 24, 6.6, 2.3, MOSS, .84), ((-11.6, 4.6), 30, 5.6, 2.3, MOSS, .78), ((-16.4, -2.2), 35, 5, 2.1, LILAC, .8), ((-23.8, .6), 30, 4, 2, MOSS, .72))): field(c, at, way, long, wide, colour, share, k, on)
def run_out(c):
    up = step(-.6, .5, c.N[:, 2]); c.lay(step(-27, -34, c.x) * (.45 + .5 * up), rgb(212, 210, 178)); c.lay(.95 * step(-34.6, -38.2, c.x), rgb(198, 152, 62)); c.lay(.95 * step(-38, -40.4, c.x), rgb(158, 82, 32)); c.lay(step(-40.3, -42, c.x), rgb(104, 38, 24))

def seam(c, *ways, wide=.17): joint(c, *ways, wide=wide, deep=.55)

def make(hurt=False):
    main = used(coat(GREEN, PALE, DEEP, .09), PALE * 1.08, .45, .22, (.6, 1, 1)); dark = coat(DEEP, GREEN, DEEP * .8, .2); v = Heavy(main, ring=MAST[:2]); base.Sky = Loose
    if hurt:                                                             # a shell in the left engine, whose smoke draws back over casing and tail; one in the right side; the right fin and the tip of the right wing shot to pieces; the left door torn off behind, and half of the panes gone
        v.blazes = [((5, 4, 17.9), 4.2, (-1, -.08, -.13), 30), ((9.4, -6.5, 8.6), 2.8, (-1, 0, .1), 15), ((-8, -14.6, 8.9), 2, (-1, .2, 0), 5)]
        v.dents = [((5.2, 4, 18.1), .8), ((9, -6.5, 8.4), .7)]; v.grime = .75
        v.wounds = [((17.9, 2.6, 13.8), 2.3, (.3, 1, 0), 1.3), ((3.9, 4.1, 17.8), 3.3, (1, -.4, 0), 1.2), ((9.3, -4.9, 17.6), 2.2, (.5, 1, 0), 1.3), ((-6.6, -3.2, 17.2), 2.6, (.8, .7, 0), 1.3), ((-16.4, 2.4, 13.2), 1.6, (.4, 1, 0), 1.5),
                    ((6.6, 6.5, 5.9), 1.7, (1, 0, .25), 1.8), ((7.6, -6.5, 7), 2.1, (1, 0, -.3), 1.6), ((-7.4, -6.5, 6.4), 1.5, (1, 0, .5), 1.5), ((-25.2, .6, 12.4), 1.75, (1, .6, 0), 1.2), ((-31.8, -.5, 11.8), 1.05, (.2, 1, 0), 1.3),
                    ((-37.9, 4.9, 11.6), 1.7, (.3, 1, 0), 1.6), ((-36.3, -3.6, 11.6), .95, (1, .5, 0), 1.3), ((-36.9, 9.2, 8.4), 1.5, (.5, 0, 1), 1.5), ((-35.5, -8.7, 12.9), 1.7, (.7, 0, -1), 1.5), ((-7.2, 12.4, 8.9), 1.35, (.4, 1, 0), 1.4), ((-10.4, -9.2, 8.9), 1.3, (1, .5, 0), 1.3), ((-.1, .5, 24.5), 1.15, (1, .6, 0), 1.3), ((-.9, -1.2, 20.6), .95, (1, .2, 0), 1.3)]
    v.on('CHASSIS')
    def plated(c):
        """What cab and hull share: its flanks a little paler, since they stand in the shade, and along its lower edge a belt of riveted armour."""
        main(c); flank = step(.55, .8, np.abs(c.N[:, 1])); c.col = c.col * (.95 + .32 * flank)[:, None]; return flank

    # The cabin: a broad green chin, above it the panes, set in under the brow, and a roof plate that stands a step higher
    def cab(c):
        flank = plated(c); up, y = c.N[:, 2], np.abs(c.y); glassed = (c.z > 8.25) & (c.z < 10.42)
        d = np.min([np.where(glassed & (c.x > 21.3) & (flank < .7), window(y, c.z, (-1, 1.35), (8.45, 10.2), .2), 9), np.where(glassed & (c.x > 21.3), window(y, c.z, (1.75, 3.7), (8.45, 10.2), .2), 9),
                    np.where(glassed & (y > 3.95), window(y, c.z, (4.25, 5.6), (8.45, 10.2), .2), 9), np.where(glassed & (flank > .5) & (c.x < 20.9), window(c.x, c.z, (15.9, 20.4), (8.45, 10.2), .2), 9)], 0)
        glass(c, d, broken=step(.2, 0, c.y) if hurt else 0.)
        seam(c, c.z - 7.45, np.where((y > 1.4) & (c.z < 7.4) & (c.x > 21), np.where(c.z > 3, y - 3.1, 9), 9), np.where((c.z > 11) & (c.x < 23), y - 2.6, 9), wide=.13)
        sheeted(c, c.x, c.z, (15.2, 19.3), (3.6, 7), .88, flank); sheeted(c, c.x, c.z, (19.9, 22), (4.6, 7), 1.1, flank)
        for s in (1, -1):                                                # a pair of small lamps at each corner of the chin
            for k in (2.15, 3.15): r = np.hypot(c.y - s * k, c.z - 6.2); ahead = (c.N[:, 0] > .5); c.lay(ahead * step(.44, .36, r), BLACK); c.lay(ahead * step(.3, .2, r), rgb(206, 206, 190), .3)
    v.add(lifted(solid([[(*a, z), (*b, z), (*e, z), (e[0], -e[1], z), (b[0], -b[1], z), (a[0], -a[1], z)] for z, a, b, e in CAB], 0), .4, -.85), cab)
    v.box((-1.05, 1.05), (-1.3, 1.3), (-.1, .14), main, w=.05, at=[put((22.35, s * 2.45, 12.05), turned(('y', 39.5))) for s in (1, -1)], fine=.9)
    def roof(c):
        main(c); top = step(.8, .95, c.N[:, 2]); c.col = c.col * 1.06; sheeted(c, c.x, c.y, (14.7, 20.1), (-4.9, 4.9), 1.05, top); rivets(c, [(x, s * 4.5, 13.9) for x in (15.2, 17.4, 19.6) for s in (1, 0, -1)], .2); seam(c, np.where(c.z < 13.3, c.z - 13.2, 9), wide=.12)
    v.add(solid([[(14.15, y, 12.7), (20.5, y * .93, 12.7), (20.3, y * .93, 13.5), (14.15, y, 14.15)] for y in (-5.6, 5.6)], .12), roof)
    def vent(c): r = np.hypot(c.b, c.c); main(c); k = step(.84, .74, r) * (c.a > 0); c.lay(k, BLACK * .6, .95); c.bare = c.all; c.spared = 1
    v.round([(-.4, 1.05), (.45, .98), (.46, 0)], [put((16.6, s * 2.2, 14), UP) for s in (1, -1)], vent, 10, w=0)
    v.add(solid([[(x, y, z) for x, z in ((26.1, 4.9), (27.15, 5.1), (27.3, 7.1), (26.4, 7.9))] for y in (-.75, .75)], .15), main)          # the rib that holds his machine gun

    # The hull behind it: upright walls, a belly that leans in, and a back that falls away to the tail in flat plates
    def body(c):
        flank = plated(c); up, y = c.N[:, 2], np.abs(c.y); wall = flank * (c.x > -15.2); seam(c, c.x - 14.15, c.x + 15.2, c.x + 19.1, np.where(flank > .5, c.z - 12.5, 9))
        # Plates: a dark belly strake, the cargo door with its rails, hatches, and a few sheets of another green
        for x, z, tone in (((-15, 13.9), (1.7, 4.3), .78), ((-15, -10.6), (4.7, 9.6), 1.12), ((1.5, 13.8), (4.7, 10.3), 1.1), ((1.5, 6.9), (10.5, 12.3), .84), ((7.1, 13.8), (10.5, 12.3), .96), ((-15, -10.6), (9.8, 12.3), .9)): sheeted(c, c.x, c.z, x, z, tone, wall)
        door = sheeted(c, c.x, c.z, (-9.8, .9), (4.8, 12.2), .8, wall); c.lay(wall * .5 * step(.1, -.1, door) * step(.44, .6, cloud(c.P * V(.5, 1, 1.2), .5, 31, 3)), rgb(150, 118, 74)); c.lay(wall * step(.15, .06, np.abs(c.z - 11.9)) * step(11.2, 11, np.abs(c.x + 9.1)), IRON * 1.3)
        for x in (9.9, 5): r = np.hypot(c.x - x, c.z - 7.6); c.lay(wall * step(1.3, 1.18, r), PALE * 1.5); c.lay(wall * step(.95, .85, r), BLACK * .6, .95)
        glass(c, np.where(wall > .5, np.min([window(c.x, c.z, (x, x + 1.9), (8.5, 10)) for x in (-8, -5.3, -2.6)], 0), 9), low=8.4, high=10.4)
        if hurt: gap = wall * (c.y > 0) * step(.06, -.06, door); c.lay(gap, BLACK * .8, .95); c.lay(gap * .5 * band(.1, .24, (c.x + 9) / 2.1 % 1, .04), DEEP); c.spared = gap; c.bare = np.maximum(c.bare, gap)
        rivets(c, [(x, s * 6.5, 4.55) for x in range(-14, 14, 2) for s in (1, -1)], .2)
        # Four black slots on each of the plates that fall in to the tail, and behind the casing the smoke of both engines
        slant = (c.x < -15.3) * step(.35, .5, np.abs(c.N[:, 1])) * (c.N[:, 0] < -.2); d = np.min([window(c.x, c.z, (x, x + 1.25), (z, z + 1), .12) for x in (-18.5, -17) for z in (6.7, 8.1)], 0); c.lay(slant * step(.28, .2, d), PALE * 1.3); c.lay(slant * step(.05, -.03, d), BLACK, .9)
        c.col = c.col * (1 - .6 * step(-5.5, -8, c.x) * step(.3, .7, up) * np.exp(-((y - np.interp(c.x, (-19, -6), (1.4, 5.6))) / 1.6) ** 2) * (.7 + .6 * cloud(c.P * V(.3, 1, 1), .6, 44, 2)))[:, None]
    half = lambda x, w, lo, hi, a, b, e, f: [(x, w - a, lo), (x, w, lo + b), (x, w, hi - f), (x, w - e, hi)]
    v.add(solid([(lambda q: q + [(x, -y, z) for x, y, z in q[::-1]])(half(*s)) for s in ((14.1, 6.5, 1.28, 13.2, 1.6, 3.1, .8, .7), (-15.2, 6.5, 1.28, 13.05, 1.6, 3.1, .8, .7), (-19.1, 3.5, 4.7, 12.75, .8, 1.3, .6, .6))], 0), body)
    if hurt:                                                             # the door has come off its rear rail and hangs on the front one
        def door(c): main(c); glass(c, np.min([window(c.a, c.c, (x, x + 1.9), (8.5, 10)) for x in (-8, -5.3, -2.6)], 0), low=8.4, high=10.4); sheeted(c, c.a, c.c, (-9.3, -1.3), (5.2, 11.8), .86)
        v.box((-9.8, -.8), (6.62, 6.9), (4.8, 12.2), door, w=.08, at=[hinged((-1, 6.7, 12.1), ('y', -12), ('x', 7), ('z', -4))])
    def boom(c): main(c); livery(c); run_out(c); seam(c, *(c.x + x for x in (24.4, 29.4, 34.4)), wide=.2)
    def point(c): c.x = -39.5 - c.a; run_out(c)
    v.add(trunk(TAIL), boom); v.round([(0, .78), (1.4, .5), (3, 0)], put((-39.5, 0, 11.2), turned(('z', 180), ('y', 3))), point, 10)

    # One wide casing over both engines: pale roof plates that shine through from end to end and fall to a valley in the middle, yellow-green on its sides and black at its foot; a hard fold along its outer edge; and behind it runs out into two points, under which the smoke comes out of black slits
    def hood(c):
        main(c); up, y = c.N[:, 2], np.abs(c.y); inner = np.interp(c.x, (-16, -11.7, -5.9, 14), (.3, 1.9, 3.1, 3.2)); outer = np.interp(c.x, (-16, -11.7, -5.9, 14), (.6, 3.2, 5.9, 5.9)); upper = step(.3, .5, up); wet = cloud(c.P * V(.22, .9, .8), .8, 15, 3)
        fall = 1 - y / inner; c.lay(.9 * upper * band(inner - .6, outer - .2, y, .5) * step(-14.5, -9.5, c.x), LILAC * 1.14); livery(c, upper * step(.25, -.05, fall)); c.lay(.72 * upper * np.exp(-((y - inner - .6) / .62) ** 2) * step(-13.5, -8, c.x), rgb(228, 227, 232))
        c.lay(upper * step(-.02, .3, fall) * .95, mix(np.broadcast_to(LIME, c.col.shape), rgb(70, 92, 24), step(.38, .58, wet))); oil = upper * step(.42, .8, fall + .5 * (wet - .5)) * (.5 + .5 * step(-9, -3, c.x)); c.lay(.95 * oil, rgb(18, 21, 10), .5)
        for x in (10.9, 7.4, 3.9, .4, -3.1): c.col = c.col * (1 + upper * (.13 * np.exp(-((c.x - x - .16) / .1) ** 2) - .2 * np.exp(-((c.x - x + .1) / .11) ** 2)) * (1 - .6 * oil))[:, None]
        wall = step(.45, .3, np.abs(up)) * (c.x < -5.9) * (c.z < np.interp(c.x, (-16.6, -11.7, -5.9), (13.8, 14.85, 15.55))); c.lay(wall, BLACK * .7, .95); c.lay(wall * band(.55, .8, c.x / 1.1 % 1, .1) * .8, IRON * .8); c.bare = np.maximum(c.bare, wall)
        c.lay(step(13.7, 13.85, c.x), IRON * .42); c.lay((c.N[:, 0] > .7), BLACK * .6, .95)
    rings = [casing(*q) for q in CASING]; hull = loft(rings[:4], range(9), (True, False)); hull[-1].at = hull[-1].at - V(1.3, 0, 0)          # its front is open, and black further in. Its folds run along it and none across, or each plate has a brightness of its own, like tiles
    for sh in (hull[0], hull[8]): sh.normal = sh.normal * np.sign(sh.normal[:, 2].mean())          # the sides of the valley look up
    v.add(hull + loft(rings[3:], range(9), (False, True)), hood)
    def deck(c): main(c); livery(c, step(.2, .5, c.N[:, 2])); up, y = c.N[:, 2], np.abs(c.y); edge_ = np.interp(c.x, (-15, -11.5, -5.9), (2, 3.9, 6.7)); c.col = c.col * (1 - .74 * step(-15.5, -11.5, c.x) * step(.3, .7, up) * np.exp(-(np.maximum(y - edge_, 0) / .7) ** 2) * (.7 + .6 * cloud(c.P * V(.3, 1, 1), .6, 44, 2)))[:, None]; seam(c, c.x + 15.2)
    v.add(solid([[(x, a, lo), (x, b, hi), (x, 0, mid), (x, -b, hi), (x, -a, lo)] for x, a, lo, b, hi, mid in ((-5.5, 6.3, 12.8, 5.8, 14.8, 15.2), (-11.5, 6.2, 12.8, 5.1, 14.2, 15.4), (-15.2, 6.1, 12.8, 4.3, 13.6, 14.6), (-19, 3.2, 12.3, 2.7, 12.7, 12.9))], 0), deck)          # the deck behind it rises to its edge
    v.round([(-4.6, 2.2), (-3, 2.05), (-2.6, 1.4), (-1.6, 1.25), (-1.6, 0)], TILT, dark, 16)
    def lip(c): r = np.hypot(c.b, c.c); c.lay(c.all, IRON * .74, .6); c.lay((c.a > .4) * step(2.36, 2.28, r), CHROME * .62, .5); k = step(2, 1.9, r); c.lay(k, BLACK * .4, .95); c.bare = c.all; c.spared = k          # one even ring of steel lies round each mouth, all of it ahead of the casing: what comes through a roof plate is a comb from above
    for s in (1, -1): v.round([(.02, 2.5), (.45, 2.46), (.5, 2.3), (.45, 2), (-1.2, 1.85), (-1.2, 0)], put((14.2, s * 4.08, 15.3)), lip, 18, w=0)

    # Stabilizer and twin fins, whose rudders have the army's colour
    flat = Wing([(0, -34.5, -41.4, 11.5, .8), (8.7, -34.5, -41.4, 11.5, .7)], close=False)
    def tail(c): main(c); c.col = c.col * .64; seam(c, np.where(flat.root(c) > .5, c.x + 38.9, 9)); edged(c, flat.lead(c), .5, DEEP * .7); edged(c, flat.trail(c), .7, rgb(128, 128, 118))
    v.add(flat.sheets, tail, both=True)
    def rudder(c): army(c); c.team *= step(-2.3, -2.4, c.a); k = step(-2.25, -2.15, c.a); own = c.col; main(c); c.col = own * (1 - k)[:, None] + c.col * k[:, None]; c.team = 1 - k; seam(c, c.a + 2.2)
    for s in (1, -1):
        M = put((-38.6, s * 8.95, 0), turned(('z', -s * 5)))
        def side(c):
            main(c); shade = step(.3, .8, c.N[:, 1]); c.lay(.45, rgb(166, 172, 148)); c.col = c.col * ((.9 + .85 * shade) * (1 - .4 * step(.6, .9, c.N[:, 0])))[:, None]; edged(c, c.edge, .2, PALE * 1.08); war_star(c, c.a - 2.35, c.c - 10.3, 2.75, np.abs(c.LN[:, 1]) > .7, 1 - .1 * shade, (.6, 1) if hurt and c.y.mean() < 0 else None)
            if hurt and c.y.mean() < 0: sooty(c, CHAR, .95 * step(1.25, .35, (4.9 * .72 + 11.2 * .69) - (c.a * .72 + c.c * .69) + 1.1 * (cloud(c.P, .8, 35, 2) - .5)))          # the slant along which it was torn off
        o = [(4.9, 5), (4.9, 11), (3.9, 12.9), (3.5, 12.7), (1.7, 14.2), (1.2, 15.4), (0, 15.7), (0, 4.5), (4.5, 4.6)] if hurt and s < 0 else [(4.9, 5), (4.9, 15.9), (4.5, 16.2), (0, 16.2), (0, 4.5), (4.5, 4.6)]
        v.add(lifted(solid([[(x, y, z) for x, z in o] for y in (-.55, .55)], .22)), side, M)
        v.on('HOUSECOLOR01'); R = put((-38.7, s * 8.95, 0), turned(('z', -s * 11)))
        o, wide = ([(0, 4.6), (0, 15.6), (-1.1, 14.8), (-1.9, 14), (-3.6, 14.2), (-5.3, 13.4), (-5.3, 6.1), (-4.6, 5.5)], [.5, .5, .42, .36, .24, .12, .12, .2]) if hurt and s < 0 else ([(0, 4.6), (0, 16.2), (-4.6, 15.2), (-5.3, 14.6), (-5.3, 6.1), (-4.6, 5.5)], [.5, .5, .2, .12, .12, .2])
        v.add(lifted(solid([[(x, k * w, z) for (x, z), w in zip(o, wide)] for k in (-1, 1)], .1)), rudder, R); v.on('CHASSIS')
    # A tall slab along both sides of the casing in the army's colour. Its upper edge lies over the fold, so that one sees it from above, and it looks up a little, so that it is not dull on the side away from the sun
    v.on('HOUSECOLOR01'); slab = [((6.9, 13.8), (1, .35)), ((6.9, 16.1), (1, .6))]
    fit = lambda x, z: z + (np.interp(x, [q[0] for q in CASING[::-1]], [q[5] for q in CASING[::-1]]) - 16.4 if z > 15 else 0); xs = (13.6, 4.6, -5.8)
    v.add([grid(np.array([[(x, y, fit(x, z)) for (y, z), _ in slab] for x in xs]), np.array([[unit(V(0, *n)) for _, n in slab]] * len(xs)))], army, both=True)
    v.on('CHASSIS')
    if hurt: breach(v, put((5, 4, 18.12)), 3.8, 2.6, petals=((2, 1.1), (6, .7), (10, .9))); breach(v, put((9, -6.52, 8.4), turned(('x', 90))), 3, 2.4, petals=((3, .9), (8, .7), (12, .6)), lit=(0, -1))

    # Wheels on struts far out, in the dull green of the machine, with bare metal only where they slide in above the wheel; a pair below the nose. No soot makes dashes of them
    def legs(c): c.lay(c.all, rgb(108, 116, 92) if not hurt else rgb(92, 98, 80)); c.lay(band(1.7, 2.7, c.z, .06) * (np.abs(c.y) > 11), CHROME * .85); c.spared = c.all
    for s in (1, -1):
        for path, r in (([(-.2, 6.3, 11.4), (-.2, 12.1, 6.6), (-.2, 12.2, 5.9)], .3), ([(-.2, 6.3, 6), (-.2, 12.2, 6)], .26), ([(-.2, 6.3, 2.4), (-.2, 12.2, 2.4)], .26)): v.tube([(x, s * y, z) for x, y, z in path], r, legs, 6)
        gear(v, (-.2, s * 12.2, .85), 1.45, .8, (-.2, s * 12.2, 6.3), leg=.34, paint=legs)
    gear(v, (17.7, 0, .35), .95, .55, (17.9, 0, 2.2), twin=1.3, leg=.24, paint=legs)

    # The machine gun under the nose
    v.on('MINIGUN'); v.round([(-.7, 0), (-.5, .45), (0, .65), (.5, .45), (.7, 0)], put((26.8, 0, 4.55)), IRON, 10)
    v.gun((26.9, 0, 4.4), (28.12, -.03, 1.97), [(0, .32), (.45, .3), (.5, .2), (1, .18)], IRON, cols=8)

    # Two rotors, one above the other, that turn against each other. In the air one sees only the blur of their blades, which is the game's: of ours there are the hub and short roots that run out into it
    for part, h, ways in (('PROPELLER01', 0, LOW), ('PROPELLER02', 3.85, HIGH)):
        v.on(part, turns=True); H = TILT @ put((h, 0, 0))
        if h == 0: v.round([(-2.6, .75), (-1.3, .7), (-1.3, 1.25), (-.9, 1.25), (-.9, .62), (3.8, .5)], TILT, IRON, 12)
        v.round([(-.75, .9), (-.55, 2.15), (-.3, 2.3), (.05, 2.15), (.4, 1.3), (.56, 0)], H, lambda c: (main(c), c.lay(.35, rgb(128, 132, 104))), 14, w=0)
        ways = [UPRIGHT @ put((0, 0, h), turned(('z', q - 90))) for q in ways]; w = Wing([(1.2, .3, -.3, 0, .5), (2.6, .4, -.45, 0, .4), (4.2, .5, -.75, 0, .3), (9.4, .02, -.12, 0, .06)], Wing.FLAT)
        def root(c): c.lay(c.all, mix(np.broadcast_to(IRON * .8, c.col.shape), rgb(74, 74, 62), step(3, 6, c.b))); c.spared = c.all
        v.add(w.sheets, root, ways, fine=.5)

    # The wings that come with his bombs: a star on each, and below it a canister of fire
    v.on('BOMBWING', turns=True)
    w = Wing([(6.1, -4.8, -14, 8.9, 1.5), (15.6, -6.6, -12, 8.9, .9)]); hit = Wing([(6.1, -4.8, -14, 8.9, 1.5), (15.6, -6.6, -12, 8.9, .9)], bite=[(11.6, 0), (12.6, 1.8), (13.3, 1.2), (14.2, 2.4), (15, 1.4), (15.6, 2)], edge=[(13.9, 0), (14.8, .9), (15.6, 1.6)])
    def wing(c): main(c); c.col = c.col * .88; seam(c, c.x + 11.6); edged(c, np.minimum(w.lead(c), w.tip(c)), .3, PALE * 1.02); right = hurt and c.y.mean() < 0; war_star(c, np.abs(c.y) - 10.4, c.x + 8.9, 2.3, c.N[:, 2] > .5, 1., (1, -.4) if right else (-.3, -1) if hurt else None)
    v.add(w.sheets, wing, both=not hurt)
    if hurt: v.add(hit.sheets, lambda c: (wing(c), ragged(c, hit.torn(c), .8)), FLIP)
    def fire(c): c.lay(c.all, rgb(186, 190, 184)); c.lay(step(2.2, 2.35, c.a), RED * 1.3); c.lay(band(-1.9, -1., c.a, .06), rgb(214, 176, 48)); seam(c, c.a - .2); c.spared = .8
    store(v, put((-9.3, 13.4, 7)), [(-3.6, 0), (-3.5, .5), (-2.4, .95), (2.2, 1), (3.1, .7), (3.6, 0)], fire, tail=(-3.5, -1.9), reach=.5, sweep=.5, cols=12, fin_paint=rgb(150, 40, 30), both=True); pylon(v, (-11, -7.4), 13.4, (7.7, 8.7), .2, dark)
    return v

def various(hurt=False): from vehicles import finds, rank_finds; return finds.dealt(rank_finds.helix(make(hurt), hurt))
