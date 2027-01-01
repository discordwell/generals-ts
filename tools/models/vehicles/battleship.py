# The battleship: long and slender, a pale house on a dark deck, a turret with three guns before it and one behind it, a lattice mast that stands higher than all else. A player fires its guns.
# What moves in the game: TURRET01 (aft) and TURRET02 (ahead) turn, their barrels TUR1BARREL0n and TUR2BARREL0n rise about the front of the turret and slide back by 8 when they fire; RADAR01 to 03 turn all the time; LIGHT01 and LIGHT02 blink.
from vehicles.boats_parts import *
from vehicles.crusader_parts import sides

REPLACES, DAMAGED = 'avbattlesh', 'avbattlesh_d'
DECK, DECK_DARK, SIDE, FOOT = rgb(103, 100, 104), rgb(82, 80, 85), rgb(172, 171, 148), rgb(128, 126, 102)
GUN, IRON, BLACK, SCREEN = rgb(150, 160, 166), rgb(104, 108, 108), rgb(22, 23, 25), rgb(128, 128, 130)
LATTICE = rgb(146, 152, 138)
PLAN = [(10.9, -6.2), (10.9, 6.2), (4, 10.6), (-10.4, 10.6), (-15.2, 8.5), (-15.2, -8.5), (-10.4, -10.6), (4, -10.6)]                # a turret from above; it looks ahead

# The rail, the bend below it and the waterline: (way from the stern to the stem, x, half the width, height)
RAIL = [(0, -168.4, 0, 18.5), (.5, -167.9, 5.6, 18.5), (1, -164.5, 9.4, 18.5), (2, -155, 13, 18.5), (3, -140, 15.6, 18.5), (4, -118, 18.6, 18.5), (5, -92, 21.2, 18.5), (6, -66, 22.2, 18.5), (7, -35, 22.3, 18.5), (8, 0, 22.3, 18.5), (9, 30, 22.2, 18.5), (10, 52, 21.6, 18.5), (11, 76, 18.4, 18.5), (12, 98, 14.4, 18.7), (13, 118, 10.6, 19.3), (14, 136, 7.4, 20.3), (15, 152, 4.6, 21.9), (16, 165, 2, 23.7), (17, 172.4, 0, 24.7)]
BEND = [(0, -163, 0, 11.6), (.5, -162.6, 4.4, 11.6), (1, -160, 7.8, 11.4), (2, -152.5, 11.6, 11), (3, -139, 14.6, 10.6), (4, -118, 18, 10.4), (5, -92, 20.8, 10.3), (6, -66, 22, 10.3), (7, -35, 22.2, 10.3), (8, 0, 22.2, 10.3), (9, 30, 22, 10.3), (10, 52, 21, 10.3), (11, 76, 17, 10.3), (12, 98, 12.6, 10.4), (13, 118, 8.6, 10.8), (14, 136, 5.5, 11.4), (15, 150, 3, 12.2), (16, 161, 1.2, 13), (17, 167.6, 0, 13.6)]
WATER = [(0, -141, 0, .1), (.5, -140.9, 3, .1), (1, -139.8, 5.6, .1), (2, -137, 9, .1), (3, -130, 12.2, .1), (4, -114, 16.4, .1), (5, -91, 19.8, .1), (6, -66, 21.4, .1), (7, -35, 21.8, .1), (8, 0, 21.8, .1), (9, 30, 21.4, .1), (10, 52, 19.8, .1), (11, 76, 15.2, .1), (12, 97, 10.6, .1), (13, 116, 6.8, .1), (14, 133, 4, .1), (15, 146, 2.1, .1), (16, 156, .8, .1), (17, 163, 0, .1)]
STEPS = np.r_[0, .25, .5, .75, 1, 1.5, 2:12, 12:17.1:.5]


# The one that sinks has a broken back: behind the mast, and before the turret ahead. (x where the part behind it ends, x where the one ahead begins)
BREAKS = [(-29.2, -25.2), (113, 117.4)]
SOUND = 3.2          # so far from a break the hull is whole; what is ragged stands in `torn_open`
STERN, MIDDLE, BOW = hinged((-27, 0, 4), ('y', -2.3), ('z', 1.4), ('x', 1.5)), hinged((0, 0, 0), ('x', -1.6)), put((-2.3, 0, 1.8)) @ hinged((114, 0, 3), ('x', 7), ('y', 9), ('z', -3.5))
def part_of(x): return STERN if x < -27 else MIDDLE if x < 115 else BOW

def cut(ways, lo, hi):
    """What of these ways along the hull lies between two breaks and is whole. lo, hi: None where the ship ends by itself."""
    lo, hi = -999 if lo is None else lo + SOUND, 999 if hi is None else hi - SOUND; top = ways[-1][:, 0]; on = (top > lo + .5) & (top < hi - .5); out = []
    for w in ways: o = np.argsort(w[:, 0]); at = lambda x: V(x, *(np.interp(x, w[o, 0], w[o, k]) for k in (1, 2))); out.append(np.array([at(lo)] * (lo > -999) + list(w[on]) + [at(hi)] * (hi < 999)))
    return out


def make(hurt=False, aft=180.):
    """hurt: 'wreck' for the one that sinks. aft: where the after turret looks."""
    wreck = hurt == 'wreck'
    steel = navy(17, 14)
    v = Ship(steel, mid=-5.75, pages=2, hurt=bool(hurt)); top, bend, water = (curve(k, STEPS) for k in (RAIL, BEND, WATER))
    v.on('CHASSIS')
    # Where it has been hit: fires over whole deckhouses and along the side, few large holes, and groups of small ones
    if hurt:
        v.burns = [(-86, 2.8, 31, 8.5, 1.9), (-1, 2.5, 60, 7.5, 1.4), (30, 1, 40, 8, 1.6), (60, .5, 31, 6.5, 1.7), (-35, 8.7, 29, 5.5, 1.6), (44, 21.5, 11, 8, 2.1), (-62, 22, 9, 7, 2.2), (-28, -21.5, 12, 9, 1.9), (78, -17, 12, 8, 2), (12, -21.8, 12, 8, 2.2), (26, -15, 23.3, 6, 1.8), (-6, -2, 47, 7, 1.4), (-9, 5, 36, 7, 1.3), (-69, 7, 24, 6.5, 1.3), (-37, -10, 27, 6, 1.4), (-60, -12, 21, 6, 1.5)]
        v.wounds = [(-88, 3.4, 30.9, 2.1), (41, 21.4, 12, 2.8), (-30, -22, 12.4, 3), (62.5, 1.2, 30.1, 1.9), (-4, -8, 42.5, 1.9), (47.8, 9, 23.1, 2), (27, -14.6, 23.2, 2.4), (-49, 2.6, 23.7, 2.1), (76, -17.4, 12.6, 2)]
        v.hits = [(x, s_ * np.interp(x, top[:, 0], top[:, 1]), z, w, n) for x, z, w, n, s_ in ((-136, 11, 5, 11, 1), (-104, 13, 3.4, 6, 1), (-60, 9, 5, 10, 1), (-12, 12, 3.6, 7, 1), (66, 11, 5.2, 12, 1), (92, 13, 3.4, 6, 1), (132, 15, 3.6, 7, 1), (156, 17, 3.2, 6, 1), (-142, 12, 4, 8, -1), (-88, 10, 5.4, 12, -1), (-52, 13, 3.4, 6, -1), (-6, 9, 4.4, 9, -1), (46, 11, 5, 11, -1), (104, 13, 4, 8, -1), (145, 16, 4, 8, -1))]
        v.hits += [(-130, 6, 17.2, 4, 8), (96, 5, 17.2, 4, 8), (-69, -7, 23.9, 3, 6), (12, 13, 25.3, 3, 5), (64, -4, 30, 3, 5), (-99, -4, 31, 3.4, 6), (30, -12, 23.1, 3, 6), (20, -9, 30, 3, 6), (8, 8.6, 32, 3.4, 7), (-36, -15.6, 21, 3, 6), (128, -3, 17.4, 3.4, 6)]
        v.smoke, v.charred = (.42, .86) if not wreck else (.52, 1.06)
    if wreck: v.zone = part_of; v.burns = [(x, y, z, r * 1.3, long) for x, y, z, r, long in v.burns] + [(114, 0, 14, 17, 1.05), (-27, 0, 14, 17, 1.05), (0, -12, 24, 13, 1.5), (-64, 0, 24, 10, 1.4), (20, 0, 30, 11, 1.6)]; v.wounds += [(-140, -14.6, 12, 3), (8, -21.9, 9, 3.2), (96, 13.2, 11, 2.8), (-50.2, 2, 23.7, 3), (36, -12.4, 23.1, 2.5), (-36, -3, 27.3, 2.6)]
    breaks = [None, *BREAKS, None]; parts = [(a and a[1], b and b[0]) for a, b in zip(breaks, breaks[1:])] if wreck else [(None, None)]

    # ---- the hull
    def side(c):
        h = c.z / 18.5; c.lay(c.all, mix(mix(np.broadcast_to(FOOT, c.col.shape), SIDE, step(.1, .85, h)), SIDE * 1.14, step(.84, .98, h))); stains = cloud(c.P * V(.35, 1, 1), .09, 14, 3); c.lay(.42 * step(.48, .68, stains), FOOT * 1.1); c.lay(.3 * step(.5, .34, stains), SIDE * 1.16); c.lay(.5 * step(.1, .0, h + .05 * (cloud(c.P, .2, 5, 2) - .5)), rgb(60, 56, 46))
        ahead = [-150, -128, -101, -72, -38, -8, 24, 56, 83, 108, 139]; dark(c, .34, sum(line(c.x - x, .2) for x in ahead)); dark(c, .26, line(c.z - 12.6, .2) + line(c.z - 5.6, .18)); dark(c, -.12, line(c.z - 12.1, .25) + sum(line(c.x - x - .5, .25) for x in ahead))
        c.t = c.x; scuttles(c, 15.2, 6.4, .5, at=2, on=(c.x > -132) * (c.x < 118) * (np.abs(c.x - 20) > 6.5)); scuttles(c, 9.2, 12.8, .5, at=5, on=(c.x > -118) * (c.x < 84) * (np.abs(c.x - 20) > 6.5), lit=.35); rain(c, 12.5, k=.42, long=8, wide=.4); rain(c, 18.2, k=.26, long=6, wide=.3, seed=8); sign(c, 20, 13)
        a, b = c.x - 154.5 - (c.z - 15) * .35, c.z - 15.6; dark(c, .9, step(1.15, .85, np.hypot(a, b))); c.lay(.6 * band(1., 1.5, np.hypot(a, b), .12), SIDE * 1.3); c.lay(.4 * step(1.2, 0, np.abs(a + .2)) * step(1, -9, b) * (b < -.8), STAIN * .8)          # the pipe of the anchor and its rust
    low = water * .55 + bend * .45 + V(0, .5, 0) * (water[:, 1:2] > 1); ways = [water, low, bend, top]
    for lo, hi in parts:
        P = cut(ways, lo, hi); v.add(shell(P, lo is None), side, both=True, fine=.9, keep=True)
        edge, inner = rail(P[-1], .9, 1.3, P[-2]); v.add([edge], lambda c: c.lay(c.all, PALE * .96), both=True, fine=.7); v.add([inner], lambda c: (c.lay(c.all, SIDE * .8), dark(c, .5, step(.5, 0, every(c.x, 5) * .3))), both=True, fine=.5)
    # The deck: dull grey-violet, planks along the ship, joints across it, two pale bars ahead and two behind
    def planks(c):
        c.lay(c.all, mix(np.broadcast_to(DECK, c.col.shape), DECK_DARK, .8 * step(.42, .66, cloud(c.P * V(.5, 1, 1), .07, 4, 3)))); c.col *= (.97 + .07 * men.noise(np.c_[np.floor(c.y / 1.1), np.floor((c.x + 7 * np.floor(c.y / 1.1)) / 19), c.y * 0] * 1. + .5, 1.3, 6))[:, None]; dark(c, .1, line(every(c.y, 1.1, .55), .12)); dark(c, .16, line(every(c.x, 23, 9), .2))
        for a, b in ((118, 121.4), (126, 129.4), (-137.5, -131.5), (-163.5, -157)): c.lay(band(a, b, c.x, .12) * (.72 + .2 * step(.4, .6, cloud(c.P, .25, 12, 3))), rgb(222, 222, 216)); dark(c, .25, line(c.x - a, .2) + line(c.x - b, .2))
        for x, y, r in ((95, 0, 2.2), (136, 0, 1.4), (-146, 4, 1.7), (-146, -4, 1.7)): d = np.maximum(np.abs(c.x - x), np.abs(c.y - y)) - r; c.lay(band(-.3, .2, d, .06), IRON * 1.3); c.lay(step(-.3, -.4, d), BLACK * 1.5); c.lay(step(-.3, -.4, d) * step(.1, .2, every(c.x, .9)), IRON * .8)
        rim = np.interp(c.x, top[:, 0], top[:, 1]) - np.abs(c.y); dark(c, .3, step(2.4, .8, rim)); c.lay(.25 * step(.55, .7, cloud(c.P * V(.3, 1, 1), .3, 31, 3)), STAIN)
    for x, y in (((53, 172.2), None), ((-44, 53), (12, 23)), ((-44, 53), (-23, -12)), ((-168.3, -44), None)):
        for lo, hi in parts:
            a, b = max(x[0], -999 if lo is None else lo + SOUND), min(x[1], 999 if hi is None else hi - SOUND)
            if b > a: v.add(deck(lower(top, bend, 1.3), 0, (a, b), y, 3 if y is None else 2), planks)

    if wreck: torn_open(v, ways, side, planks)
    for x in ((-10, -2), (50, 54.5)): v.add(deck(lower(top, bend, 1.3), .1, x, (-13.5, 13.5), 2), planks)          # in the slots between two houses there is deck too, and not the sea

    # ---- the house ahead: a broad low step, a second one on it, the bridge with its open roof, behind it the tower on a grey shelf
    def first(c): steel(c); scuttles(c, 20.6, 5.2, .5, at=2.4); dark(c, .25, c.roof * (line(c.y, .16) + line(every(c.x, 14, 3), .16))); [door(c, t, 17.6, 1.7, 3.6, WALL * .72, on=np.abs(c.N[:, 1]) > .8) for t in (9, 38, -9, -38)]
    v.stack([(52.5, -14.4), (52.5, 14.4), (50, 17), (-4.5, 17), (-4.5, -17), (50, -17)], [(17, 0), (22.5, .1), (23.1, .7)], first); v.stack([(21.5, -11), (21.5, 11), (17, 14), (-2.6, 14), (-2.6, -14), (17, -14)], [(23, 0), (24.9, .1), (25.3, .5)], lambda c: (steel(c), scuttles(c, 24, 4.6, .36, at=1)))
    if wreck: v.tilt = hinged((24, 0, 23), ('y', 4), ('x', 7))          # the bridge leans to the right, the tower to the left
    eight = lambda x0, x1, w, cut, front=None: [(x1, -w + (front or cut)), (x1, w - (front or cut)), (x1 - cut, w), (x0 + cut * .6, w), (x0, w - cut * .6), (x0, -w + cut * .6), (x0 + cut * .6, -w), (x1 - cut, -w)]
    def trunk(c): steel(c); windows(c, (31.2, 33.9), 2.1, .5, frame=WALL * 1.25, on=c.x > 17); scuttles(c, 27.6, 3.6, .42, at=1.8)
    v.stack(eight(14.5, 34.6, 9.6, 4.6), [(23, 0), (36.2, -.2)], trunk)
    def crown(c): steel(c); q = c.roof * (c.z < 40); c.lay(q, PALE * .86); dark(c, .35, c.wall * line(c.z - 38.1, .18))
    v.stack(eight(14.9, 37.4, 11.7, 5), [(35.4, 1.9), (36.6, 0), (40.5, 0), (40.5, .8), (39.1, .85)], crown, w=.26)
    v.stack([(35, -5), (35, 5), (33.2, 7), (31.8, 7), (33, 4.4), (33, -4.4), (31.8, -7), (33.2, -7)], [(39, 0), (40.3, 0)], lambda c: (c.lay(c.all, SCREEN), c.lay(c.roof * step(.3, .5, every(c.y, 2.2)) * (np.abs(c.y) < 4.6), BLACK * 2)), w=.12)          # desks along its front
    for y in (4.6, -4.6): director(v, (24, y, 39.1), 1.25, 2.6)
    v.hatch((19.2, 0, 39.1), 1.5, .5, PALE); v.box((27, 30.4), (-1.6, 1.6), (39, 40.4), lambda c: (c.lay(c.all, SCREEN * 1.1), c.lay(c.roof * band(-.9, .9, c.y) * band(27.6, 29.8, c.x), CREAM_)), w=.12)

    if wreck: v.tilt = hinged((3, 0, 23), ('x', -6.5), ('y', -4))
    # The tower: a block, a paler one on it, a grey shelf out to the left, and the room from which the guns are led
    def block(c): steel(c); scuttles(c, 28.4, 4.2, .42, at=2.1); scuttles(c, 34, 4.2, .42, at=2.1); dark(c, .25, c.wall * line(c.z - 31.2, .18)); door(c, 2, 25.3, 1.6, 3.2, WALL * .74, on=np.abs(c.N[:, 1]) > .8)
    v.box((-9, 14.9), (-8.8, 8.8), (23, 37.6), block, w=.3)
    v.box((-9, 8.8), (-4.6, 8.6), (37.4, 46.2), lambda c: (steel(c), c.lay(c.wall * .5, WALL * 1.3), scuttles(c, 42, 3.6, .42, at=1.8), dark(c, .3, c.wall * line(c.z - 38.9, .2))), w=.3)
    left = put((0, 2.1, 0))
    v.stack(eight(-12, 15.3, 8.2, 4.2), [(45, 1.6), (46.2, 0), (48.9, 0), (48.9, .6), (48.1, .65)], lambda c: (steel(c), c.lay(c.all * .8, mix(DECK * 1.15, DECK * 1.3, c.wall)), dark(c, .2, c.roof * (c.z < 48.5) * line(every(c.x, 4), .15))), at=left, w=.26)
    def eyes(c): steel(c); windows(c, (56.2, 58.8), 2.3, .5, frame=WALL * 1.3); dark(c, .3, c.wall * line(c.z - 54, .18)); scuttles(c, 51.8, 3.4, .36, at=1.7)
    if wreck: q = np.array(eight(-8.6, 6.1, 5.6, 2.6)); v.add(solid([np.c_[q * (1 - t), z] for t, z in ((0, np.full(8, 48.)), (.12, 57.6 + .32 * q[:, 1] + .12 * q[:, 0]), (.24, 57.5 + .32 * q[:, 1] + .12 * q[:, 0]), (.28, 54 + .2 * q[:, 1]))], .12), lambda c: (eyes(c), c.lay(c.roof * (c.edge > .2) * step(56, 54.6, c.z - .3 * (c.y - 2.1)), CHAR)), left); v.round([(0, 1.3), (3.4, 1), (3.4, 0)], put((-1.6, 1, 53.6), turned(('y', -58))), GUN * .7, 8, w=0)
    else: v.stack(eight(-8.6, 6.1, 5.6, 2.6), [(48, 0), (60.6, 1.1), (61.4, 1.7)], eyes, at=left, w=.3); v.round([(0, 2), (.4, 2), (1.2, 1.35), (3.6, 1.1), (4, 1.1), (4, 0)], put((.4, 2.1, 61.3), UP), GUN, 10, w=0)
    v.box((8, 13.6), (-1.6, 5.6), (48, 48.8), lambda c: (c.lay(c.all, IRON * 1.1), c.lay(c.roof * step(.3, .45, c.edge) * step(.2, .35, every(c.x, 2.8, 2.4)) * step(.3, .5, every(c.y, 1.2)), BLACK * 1.2)), w=.12, fine=1.2)
    def lamp_house(c): c.lay(c.all, IRON); c.lay(step(.9, .99, c.a), rgb(250, 248, 232))
    for y in (7.4, -3.4): v.round([(0, 0), (0, 1), (1.5, 1.15), (1.5, 0)], put((10.6, y, 50.3), turned(('z', 90 if y > 0 else -90))), lambda c: (c.lay(c.all, IRON * 1.2), c.lay((c.LN[:, 0] > .9) * step(1, .92, np.hypot(c.b, c.c)), rgb(250, 250, 240))), 9, w=0); v.box((10.1, 11.1), (y - .4, y + .4), (48, 49.8), IRON, w=0, fine=.5)

    v.tilt = np.eye(4)
    # The mast: three legs of lattice, a black table on top with the large radar and two long aerials
    v.stack([(-7.8, -19.3), (-7.8, 1), (-24.5, 1), (-24.5, -19.3)], [(17, 0), (24, .1), (24.6, .6)], lambda c: (steel(c), scuttles(c, 21, 4.2, .5, at=.4), door(c, 16, 17.6, 1.7, 3.6, WALL * .72, on=np.abs(c.N[:, 1]) > .8), dark(c, .2, c.roof * line(c.y + 8.5, .16))))
    mast(v, hurt)

    # ---- the house behind: the block with the two funnels, and the last one with its small radar
    if wreck: v.tilt = hinged((-35, 0, 17), ('x', 5), ('y', 3))
    def funnels(c): steel(c); scuttles(c, 22.6, 4.4, .5, at=2.2); dark(c, .25, c.roof * line(c.y, .18)); dark(c, .4, c.wall * line(c.z - 25, .2))
    v.stack([(-29.5, -14.4), (-29.5, 14.4), (-31, 15.9), (-40.5, 15.9), (-42, 14.4), (-42, -14.4), (-40.5, -15.9), (-31, -15.9)], [(17, 0), (26.6, .15), (27.2, .7)], funnels)
    def mouth(c): steel(c); q = np.maximum(np.abs(c.a) - 1.7, np.abs(c.b) - 3.6); c.lay(c.roof * step(.1, -.1, q), BLACK * .5); c.lay(c.roof * step(-.05, -.2, q) * step(.2, .32, every(c.b, 1.1)), IRON * .7); c.lay(.55 * c.wall * step(28, 29.6, c.z + 1.2 * (cloud(c.P, .5, 3, 2) - .5)), SOOT * 1.6)
    v.stack([(2.9, -4.8), (2.9, 4.8), (-2.9, 4.8), (-2.9, -4.8)], [(0, 0), (2.3, .25), (2.5, .5)], mouth, at=[put((-35.5, y, 27)) for y in (8.7, -8.7)], fine=1.2)
    if wreck: v.tilt = hinged((-67, 0, 17), ('x', -3.5))
    def last(c): steel(c); scuttles(c, 20.8, 4.4, .46, at=2.2); dark(c, .25, c.roof * (line(c.y, .16) + line(c.x + 67, .16)))
    v.stack([(-57, -12.4), (-57, 12.4), (-63.5, 14.4), (-77.5, 10.4), (-77.5, -10.4), (-63.5, -14.4)], [(17, 0), (23.3, .1), (23.9, .6)], last); v.stack([(-56.4, -14.3), (-56.4, 14.3), (-63.9, 14.3), (-63.9, -14.3)], [(17, 0), (24.7, .1), (25.2, .5)], lambda c: (steel(c), scuttles(c, 21, 2.9, .46, at=1.4)))
    v.box((-72.6, -65.6), (-4.6, 4.6), (23.6, 26.6), lambda c: (steel(c), c.lay(c.roof * .8, DECK * 1.3), scuttles(c, 25.2, 2.2, .3)), w=.3); v.round([(0, 2.2), (.6, 1.9), (3.4, 1.2), (4, 1.2), (4, 0)], put((-68.9, -.4, 26.5), UP), GUN, 10, w=0)
    v.stack([(-45.5, -9), (-45.5, 11.6), (-54.6, 11.6), (-54.6, -9)], [(22.4, 0), (23.3, 0), (23.6, .3)], lambda c: (steel(c), dark(c, .35, c.roof * (line(c.y - 1.3, .2) + line(c.x + 50, .2))))); v.hatch((-52.4, 7, 23.5), 1.5, .4, PALE)

    v.tilt = np.eye(4)
    # ---- the army's colour: seven large plates, as the game has them
    v.on('HOUSECOLOR01')
    def own(c): army(c); dark(c, .2, c.roof * (line(every(c.y, 8, 4), .16) + line(every(c.x, 8, 4), .16)))
    v.box((31.6, 42), (-13, 13), (22.8, 25.1), own, w=.3); v.box((-57, -41.6), (-13, 13), (17, 22.8), own, w=.3); v.box((-29.8 if not wreck else -25, -4.6), (.6, 13.4), (17, 22.6), own, w=.3)
    if not wreck: v.box((-29.8, -24), (-13, .8), (17, 22.6), own, w=.3)
    if wreck: v.tilt = hinged((3, 0, 23), ('x', -6.5), ('y', -4))
    v.box((8.5, 15.4), (-9.6, 9.6), (36, 38.3), own, w=.3); v.box((-6.5, 8.7), (-9.6, -4.4), (36, 38.3), own, w=.3); v.tilt = np.eye(4)

    # ---- small things on the deck
    v.on('CHASSIS')
    bollards(v, [(x, np.interp(x, top[:, 0], top[:, 1]) - 2.1, np.interp(x, top[:, 0], top[:, 2]) - 1.3) for x in (-150, -112, -84, 62, 92, 134)], both=True)
    raft(v, [(x, 19.6, 17.2) for x in ((-20, -16, -12, 4, 8, 12, 27, 31, 35, 39) if not hurt else (-16, 4, 8, 27, 39) if not wreck else (-12, 31))], both=True)
    launch(v, [put((-50, 17.3, 18))], 13.5, 4.3, 2.7); launch(v, [put((-50, -17.3, 18) if not hurt else (-51, -17.5, 17.6), turned(('x', 0 if not hurt else 26)))], 13.5, 4.3, 2.7)
    for s_ in (1, -1): tub(v, [(2.2, 10.4 * s_, 25.2)], 2.6, 50 * s_, coat=steel, guns=not (hurt and s_ > 0)); tub(v, [(45.8, 11.6 * s_, 23)], 2.9, 35 * s_, coat=steel, guns=not (wreck and s_ > 0)); tub(v, [(-73.6, 7.4 * s_, 23.8)], 2.3, 140 * s_, coat=steel, guns=not (hurt and s_ < 0))
    v.stack([(112.5, 0), (105, 10), (104.2, 10), (110.8, 0), (104.2, -10), (105, -10)], [(17, 0), (20.6, 0)], lambda c: (c.lay(c.all, PALE * .9), dark(c, .4, c.wall * step(18.6, 17.4, c.z))), w=.1)          # it breaks the seas that come over the bow
    for y in (2.4, -2.4): v.round([(0, 1.5), (.5, 1.7), (.9, 1), (1.7, 1), (2.1, 1.5), (2.3, 0)], put((123.6, y, 17.9), UP), IRON * 1.1, 10, w=0)
    def chain(c): c.lay(c.all, IRON * .62); c.lay(step(.2, .34, every(c.a, 1.3)) * .9, IRON * 1.3)
    for s in (1, -1): a, b = V(123.6, s * 3.9, 18.3), V(150.4, s * 3, 20.2); v.box((0, math.dist(a, b)), (-.36, .36), (-.2, .25), chain, w=0, at=[along(a, b)])
    for s in (1, -1): v.round([(0, 0), (0, 1.1), (.5, 1.1), (.5, 0)], put((150.9, s * 2.9, 20), UP), BLACK * 2, 8, w=0)
    # The anchors hang close in their pipes
    flank = lambda x, z: put((x, np.interp(x, bend[:, 0], bend[:, 1]) + (np.interp(x, top[:, 0], top[:, 1]) - np.interp(x, bend[:, 0], bend[:, 1])) * (z - 12.3) / 9.6, z), turned(('x', -62), ('z', -9)))
    v.box((-.45, .45), (-2.6, 1), (-.2, .55), IRON * .8, w=.1, at=flank(154.2, 14.6), both=True); v.stack([(-2.2, -1.4), (-1.3, -2.6), (1.3, -2.6), (2.2, -1.4), (1.2, -1.9), (-1.2, -1.9)], [(-.2, 0), (.6, 0)], IRON * .7, w=.1, at=flank(154.2, 14.6), both=True)

    # ---- the turrets
    turret(v, 'TURRET02', 'TUR2BARREL0', put((69.5, 0, 22.4)), (1, 2, 3), steel, {1: (-19, 3), 2: (5, -2), 3: (-5, -5)} if wreck else {}, (('x', 8), ('y', 4)) if wreck else ()); turret(v, 'TURRET01', 'TUR1BARREL0', put((-93.7, 0, 23.2), turned(('z', aft))), (3, 2, 1) if aft else (1, 2, 3), steel, {1: (-3, 2), 2: (5, 1), 3: (-15, -3)} if wreck else {}, (('x', -6), ('y', -2)) if wreck else ())
    for x, z in ((69.5, 22.9), (-93.7, 23.7)): v.on('CHASSIS'); v.round([(17, 10.6), (19, 10.4), (19.4, 9.6), (z, 9.4), (z, 0)], put((x, 0, 0), UP), lambda c: (steel(c), c.lay(c.wall * .5, LOW * 1.1), dark(c, .35, c.wall * line(every(np.arctan2(c.b, c.c), math.pi / 12) * 10, .18))), 24, w=.26)
    # Lamps behind: a red one and a white one, which the game lights in turn
    for n, y, z, colour in () if not aft else ((1, 8.65, 25.7, rgb(255, 60, 40)), (2, -8.55, 21.5, rgb(250, 250, 240))):
        v.on(f'LIGHT0{n}BASE'); v.box((-61.2, -57.4), (y - 1.9, y + 1.9), (24.9, 25.6), IRON * .7, w=.12); v.on(f'LIGHT0{n}'); v.box((-60.5, -58), (y - 1.25, y + 1.25), (z - .3, z + .06), lambda c, k=colour: (c.lay(c.all, k), np.add(c.glow, k, out=c.glow)), w=0, fine=2, keep=True)          # one of the two lies below the roof while the other is lit
    # What turns without end: the bar over the tower, the bar behind, and the wide screen on the mast
    bar = lambda c: (c.lay(c.all, GUN * 1.05), c.lay(step(.5, .7, every(c.t, 2.2)) * step(.1, .2, c.edge) * (1 - c.roof), BLACK * 2), dark(c, .3, c.roof * line(every(c.t, 2.2), .2)))
    if wreck: v.tilt = hinged((3, 0, 23), ('x', -6.5), ('y', -4))
    v.on('RADAR02' if not wreck else 'CHASSIS'); v.box((-6.2, 7), (1.5, 2.8), (65.2, 66.7), bar, w=.12, at=put((10.6, 2.6, 49.6), turned(('z', 64), ('x', 24), ('y', 17))) @ put((-.4, -2.1, -66)) if wreck else None); v.tilt = np.eye(4); v.on('RADAR01'); v.box((-69.6, -68.2), (-7, 6.2), (30.2, 31.7), bar, w=.12)
    if wreck: v.without = ['RADAR02']; return v
    v.on('RADAR03'); ys = np.linspace(-6.5, 6.5, 9); high, bow = 3.95 - 1.1 * (ys / 6.5) ** 2, 1.7 * (ys / 6.5) ** 2 - .9
    def screen(c): q = np.minimum(np.minimum(every(c.b, 2.17), every(c.c, 2.6, 1.3)), c.edge + .1); c.lay(c.all, rgb(60, 68, 72)); c.lay(step(.42, .3, q), GUN * 1.3); c.bare = c.all
    for s in (1, -1): net = np.array([np.c_[bow + s * .18, ys, f * high] for f in (-1, 0, 1)]); n = np.zeros_like(net); n[:] = unit(np.c_[np.ones(9), -3.4 * ys / 42, ys * 0]) * s; sh = grid(net, n); far = sh.flat.max(0); sh.edge = lambda q, far=far: np.minimum(q, far - q).min(1); v.add([sh], screen, put((-10.8, -2.3, 92)), fine=.9)
    v.box((-1.9, -1.1), (-1.1, 1.1), (-3.2, 2.6), IRON, w=.1, at=put((-10.8, -2.3, 92)), fine=.6)
    return v

def mast(v, hurt):
    """Three legs of lattice, a black table on top with the large radar and two long aerials. The one that sinks has another, see `fallen_mast`."""
    low, high = [V(-9.2, -2.6, 24.4), V(-22.2, 4.1, 24.4), V(-22.2, -9.4, 24.4)], [V(-9.6, -2.6, 81.4), V(-16.2, .6, 81.4), V(-16.2, -5.8, 81.4)]; bays = 1 - (1 - np.arange(9) / 8) ** 1.25; wreck = hurt == 'wreck'
    def at(i, t): return low[i % 3] + (high[i % 3] - low[i % 3]) * t
    gone = {(2, 0, 1), (5, 2, 0), (4, 1, 1), (1, 1, 0)} if hurt else set()          # bars that were shot away
    legs = [(at(i, 0), at(i, 1)) for i in range(3)]; cross = [(at(i, a), at(i + 1, b)) if k == 0 else (at(i + 1, a), at(i, b)) for n, (a, b) in enumerate(zip(bays, bays[1:])) for i in range(3) for k in (0, 1) if (n, i, k) not in gone]
    def bars(tone):          # burnt from its foot up, with rust where it was hottest
        def skin(c):
            c.lay(c.all, mix(LATTICE, LATTICE * .8, step(.4, .65, cloud(c.P, .12, 3, 2))) * tone)
            if hurt: k = step(.3, .55, cloud(c.P * V(1, 1, .5), .11, 6, 2) + .1 * (1 - 2 * wreck)) * (1 - .35 * wreck); c.lay(.96 * k, mix(CHAR * 1.6, STAIN * .5, .8 * step(.5, .7, cloud(c.P, .2, 7, 2)))); c.lay(.45 * (1 - k), SOOT * 1.6)
        return skin
    if wreck: v.on('TOWER'); fallen_mast(v, low, bars(1.1)); v.on('CHASSIS'); return
    v.on('TOWER'); v.add(strut(legs, .62), bars(1), fine=.5); v.add(strut(cross, .36), bars(1.08), fine=.35); v.add(strut([(at(i, a), at(i + 1, a)) for a in bays[1:-1] for i in range(3)], .36), bars(.9), fine=.35)
    v.on('CHASSIS'); v.stack([(-5.2, -2.6), (-6.4, -1.2), (-21, 4.6), (-22.4, 3.2), (-22.4, -8.4), (-21, -9.8), (-6.4, -4)], [(80.9, .5), (81.5, 0), (82.3, 0), (82.5, .2)], lambda c: (c.lay(c.all, BLACK * 1.7), c.lay(step(.7, .6, np.abs(c.LN[:, 2])), PALE * .8), c.lay(step(.8, .9, c.LN[:, 2]) * .5 * step(.35, .5, every(c.a, 1.4)), BLACK)), w=.1)
    v.round([(0, 1.7), (1, 1.5), (7.6, .8), (7.6, 0)], put((-11.9, -2.3, 82.3), UP), GUN, 8, w=0)
    for y, z, lean in ((3.2, 116.8, 0), (-8.2, 110, 0)) if not hurt else ((3.2, 112, -5), (-8.2, 97, 21)): v.round([(0, .6), (2.4, .5), (2.5, .3), (z - 82.3, .2), (z - 82.3, 0)], put((-18.6, y, 82.3), UP) @ put((0, 0, 0), turned(('y', lean))), lambda c: c.lay(c.all, mix(GUN * 1.2, IRON * .5, band(.4, .6, c.a / 7 % 1, .02))), 5, w=0, fine=.5)
    v.on('CHASSIS')

# The fallen mast, from its foot to its tip: the middle between the two legs on which it lies, half its width, how high the third leg stands above them. It is crushed where it lies on the funnels' house and on the rail.
LYING = [(-30, -7, 27.9, 5.7, 7), (-36, -10, 27.9, 5.2, 5), (-41.8, -12.9, 27.8, 5, 4), (-48, -16, 24.4, 4.5, 6), (-54.5, -19.2, 21.4, 4.1, 5.4), (-60.8, -21.6, 19.4, 4, 2.6), (-65.2, -22.7, 13.8, 3.2, 4.4)]
def fallen_mast(v, low, skin):
    """Its foot is torn and still stands on its base; the rest lies aft over the funnels' house and over the rail on the right, with its tip and the table down at the ship's side."""
    zone, v.zone = v.zone, lambda x: np.eye(4); to = lambda M, p: (M @ np.r_[p, 1])[:3]; house_ = STERN @ hinged((-35, 0, 17), ('x', 5), ('y', 3)); c = [to(house_ if i < 3 else STERN, p[:3]) for i, p in enumerate(LYING)]; s = unit(V(-.46, .89, 0))
    A, B, C = (to(MIDDLE, p) for p in low); a1, a2, a3, b1, c1 = (to(MIDDLE, V(*p)) for p in ((-9.8, -2.9, 31), (-11.6, -3.6, 37), (-14.4, -4.4, 39), (-22.9, 3.7, 30.6), (-23.1, -8.5, 29)))
    stump = [(A, a1), (a1, a2), (a2, a3), (B, b1), (C, c1)]; more = [(A, b1), (B, a1), (A, c1), (C, a1), (B, c1), (C, b1), (a1, b1), (a1, c1), (b1, c1), (a2, to(MIDDLE, V(-16.5, 1.2, 33.2))), (c1, to(MIDDLE, V(-17.2, -7.4, 33.6)))]
    ways = [d + V(0, 0, 0) for d in np.diff(np.array([(b1 + c1) / 2] + c), axis=0)]; ups = [np.cross(s, unit(d)) for d in ways]; left = [b1] + [p + s * q[3] for p, q in zip(c, LYING)]; right = [c1] + [p - s * q[3] for p, q in zip(c, LYING)]; top = [to(STERN, V(-24.6, -5.4, 36.4))] + [p + unit(ups[i] + (ups[i + 1] if i + 1 < len(ups) else ups[i])) * q[4] for i, (p, q) in enumerate(zip(c, LYING))]
    legs = stump + [pair for w in (left, right, top) for pair in zip(w, w[1:])]; gone = {(1, 2), (3, 0), (4, 3), (6, 1)}
    for i in range(len(left) - 1): more += [bar for k, bar in enumerate(((left[i], top[i + 1]), (top[i], left[i + 1]), (right[i], top[i + 1]), (top[i], right[i + 1]), (left[i], right[i + 1]))) if (i, k) not in gone] + [(left[i + 1], right[i + 1]), (left[i + 1], top[i + 1]), (right[i + 1], top[i + 1])]
    def seen(c): skin(c); c.spared = c.all * .75          # it stands out from the black houses, or nobody can tell what lies there
    v.add(strut(legs, .66), seen, fine=.5, keep=True); v.add(strut(more, .36), seen, fine=.35, keep=True)
    d = unit(ways[-1]); u = np.cross(s, d); M = put(c[-1] + d * .4, np.stack([u, s, d], 1)) @ put((0, 0, 0), turned(('y', 13), ('x', -9)))          # the table, one corner torn off, hangs askew on its end
    v.add(solid([[(x + g * .3, y, z) for x, y in ((6.6, 1.6), (3.8, 2.6), (1.4, 2), (-3.2, 4.6), (-4.6, 3.8), (-4.8, -3), (-3.4, -4), (6, -1.8))] for z, g in ((-.5, 0), (.6, 1))], .1), lambda c: (c.lay(c.all, BLACK * 1.9), c.lay(step(.7, .6, np.abs(c.LN[:, 2])), PALE * .6), c.lay(.6 * step(.5, .6, cloud(c.P, .4, 3, 2)), STAIN * .5)), M)
    v.zone = zone

def director(v, at, r, high):
    """A man-high instrument that looks for the target: a post and a wide pair of glasses across it."""
    v.round([(0, r), (.3, r), (.5, r * .5), (high * .6, r * .45), (high * .6, 0)], put(at, UP), IRON * 1.2, 8, w=0, fine=.7); v.box((-.5, .5), (-r * 1.5, r * 1.5), (high * .55, high * .55 + .9), lambda c: (c.lay(c.all, SCREEN * 1.2), c.lay(step(r * 1.1, r * 1.2, np.abs(c.b)), BLACK * 2.2)), w=.12, at=put(at), fine=.8)

def turret(v, part, barrel, M, numbers, steel, bent, lean):
    """A house of plates that looks along the X of M, and its three guns. Each gun's front bag of canvas belongs to the gun and goes in with it. bent: {which gun: (degrees up, to the left)}, of one that burnt out, lean: turns by which its house has tipped over."""
    v.on(part, lean=hinged((M @ (0, 0, 2, 1))[:3], *lean) if lean else None); rings = [sides(PLAN, [g + more for g in gives], z) for z, gives, more in ((.1, [1.9, 1.7, 1.5, 1.4, 1.3, 1.4, 1.5, 1.7], 0), (2, [0] * 8, 0), (7, [2.1, 1.6, .9, .9, .7, .9, .9, 1.6], 0), (7.7, [2.1, 1.6, .9, .9, .7, .9, .9, 1.6], .75))]
    def plates(c):
        steel(c); c.lay(c.wall, mix(LOW * 1.25, WALL * 1.02, step(1, 6.5, c.c))); dark(c, .32, c.roof * (line(c.a - 2.2, .17) + line(c.a + 7.4, .17) + (c.a < 2.2) * (c.a > -7.4) * line(c.b, .15))); dark(c, .3, c.wall * (line(c.a - 1.4, .17) + line(c.a + 6.8, .17)) * (np.abs(c.LN[:, 1]) > .8)); dark(c, .25, c.wall * line(c.c - 2.2, .17))
        face = step(.5, .7, c.LN[:, 0]); dark(c, .96, face * step(1.85, 1.6, every(c.b, 5.45)) * band(1.9, 6.9, c.c, .1) * (np.abs(c.b) < 8)); q = np.abs(c.LN[:, 1]) > .8; k = q * step(.08, -.08, np.maximum(np.abs(c.a + 2.6) - 1.1, np.abs(c.c - 4.9) - .8)); c.lay(q * .8 * step(.55, .4, np.maximum(np.abs(c.a + 2.6) - 1.1, np.abs(c.c - 4.9) - .8)), WALL * 1.3); c.lay(k, BLACK)
        back = step(-.5, -.7, c.LN[:, 0]); [c.lay(back * step(.08, -.08, np.maximum(np.abs(c.b - y) - 1.5, np.abs(c.c - 4.6) - 1.2)) * step(.18, .3, every(c.c, .8)), BLACK * 1.4) for y in (5, -5)]; was = c.t, c.z; c.t, c.z = c.b, c.c; door(c, 0, 1.9, 2, 3.9, WALL * .85, on=back); c.t, c.z = was
    v.add(solid(rings, .3), plates, M)
    def lid(c): steel(c); c.lay(c.wall, WALL)
    v.hull([(-14.2, 6.6), (-9.6, 6.9), (-9.6, 8.5), (-14.2, 8.3)], (-9.6, 9.6), lid, w=.26, at=M)          # the long glass that measures how far the target is lies across the roof
    for y in (8.3, -8.3): v.box((-9.7, -9.1), (y - .9, y + .9), (7.3, 8.3), lambda c: (c.lay(c.all, WALL), c.lay(step(.6, .8, c.LN[:, 0]) * step(.12, .2, c.edge), BLACK)), w=.1, at=M)
    for y in (5.2, 0, -5.2): v.box((-.6, .8), (y - .8, y + .8), (7.5, 8.6), lambda c: (lid(c), c.lay(step(.6, .8, c.LN[:, 0]) * step(.12, .22, c.edge), BLACK)), w=.26, at=M)
    v.add(lathe([(-.1, 1.4), (.35, 1.4), (.45, .95), (.6, .9), (.6, 0)], 12, .1), lid, M @ put((-4.6, 3.8, 7.65), UP))
    v.add(solid([[(-6.2, -5.4, z), (-3, -5.4, z), (-3, -2.2, z), (-6.2, -2.2, z)] for z in (7.5, 8.5)], .14), lambda c: (lid(c), c.lay(c.roof * step(.35, .5, c.edge), BLACK), c.lay(c.roof * step(.4, .5, c.edge) * step(.12, .22, every(c.a, .7)), IRON)), M)
    def bare(c, cut=0.):
        a = c.a + cut; c.lay(c.all, mix(GUN * 1.02, GUN * .88, step(.42, .62, cloud(c.P * V(.3, 1, 1), .3, 7, 2)))); c.rough = c.all * .5
        for x in (17.6, 19.4, 27.4): c.lay(band(x - .5, x + .5, a, .06), BLACK * 2.6)
        dark(c, .5, step(32, 34, a + .8 * (cloud(c.P, .7, 3, 2) - .5)))
    for n, y in zip(numbers, (5.45, 0, -5.45)):
        up, aside = bent.get(n, (0, 0)); N = M @ put((9.5, y, 5), turned(('y', -up), ('z', aside))); v.on(f'{barrel}{n}'); cut = 8.5 if up else 0          # the root of a gun that hangs would come out through the roof
        v.gun(*((N @ (x, 0, 0, 1))[:3] for x in (-10.5 + cut, 23.6)), [((t * 34.1 - cut) / (34.1 - cut), r) for t, r in ((cut / 34.1, 1.1 if not cut else 1.42), (.28, 1.42), (.53, 1.42), (.58, 1.22), (.9, 1.02), (.93, 1.16), (1, 1.1))], lambda c, cut=cut: bare(c, cut), bore=.6, cols=11 if not bent else 10)
        v.round([(0, 1.5), (1.8, 2.1), (3.2, 1.9), (4.3, 1.4)], N @ put((-1.2, 0, 0)), lambda c: (c.lay(c.all, rgb(74, 74, 72)), dark(c, .3, line(every(c.a, 1.1, .4), .2))), 11 if not bent else 10, w=0, fine=.8)

def ragged(r, lo, hi, least, most, tongues):
    """A torn edge between two heights (or from side to side): plates of unlike size broken off at unlike lengths, a few long ones among them. Out: (from, to, length at both ends, how far it is bent over), one for each. tongues: how long the long ones are."""
    cuts = [lo]
    while cuts[-1] < hi: cuts.append(cuts[-1] + r.uniform(least, most) * r.choice((.55, 1, 1.5)))
    cuts = np.array(cuts) * (hi - lo) / (cuts[-1] - lo) + lo * (1 - (hi - lo) / (cuts[-1] - lo)); long = list(r.permutation(len(cuts) - 1)[:len(tongues)]); out = []
    for i, (a, b) in enumerate(zip(cuts, cuts[1:])): n = tongues[long.index(i)] if i in long else r.uniform(-1.6, .9); out.append((a, b, n + r.uniform(-.7, .4), n + r.uniform(-.7, .4), min(r.uniform(.28, .5) * (n + 1.5), 2.2) * (1 if i in long else r.choice((.5, -.5)))))
    return out

def torn_open(v, ways, side, planks):
    """What one sees where its back is broken: on both sides the skin of the hull and the decks end in torn plates of unlike size, some long and bent; behind them a black wall, frames that follow the hull, and girders and pipes that stand into the gap."""
    def at(w, x): o = np.argsort(w[:, 0]); return V(*(np.interp(x, w[o, 0], w[o, k]) for k in (1, 2)))
    def half(x, z): q = np.array([at(w, x) for w in ways]); return float(np.interp(z, q[:, 1], q[:, 0]))          # half the hull's width there
    def inside(c): c.lay(c.all, CHAR * .7); [c.lay(step(.35, .25, np.abs(c.z - z)) * .8, GLOWED * .45) for z in (5.6, 11)]; c.lay(.6 * step(.2, .12, every(c.y, 4.2)), IRON * .35); c.bare = c.all
    def burnt_(tone): return lambda c: (c.lay(c.all, IRON * tone), c.lay(.7 * step(.42, .6, cloud(c.P, .45, 9, 2)), GLOWED * .55), c.lay(.6 * step(.5, .64, cloud(c.P, .4, 19, 2)), CHAR), setattr(c, 'spared', c.all * .7))
    zone = v.zone; r = np.random.default_rng(11)
    for n, (a, b) in enumerate(BREAKS):
        for x, s in ((a, 1), (b, -1)):          # s: where the gap lies, ahead or behind
            v.zone = lambda q, M=zone(x - 5 * s): M; whole, wall, high = x - SOUND * s, x - 2.2 * s, at(ways[-1], x)[1]
            left = [at(w, wall) - (0, 1.2 if w is ways[-1] else 0) for w in (ways[0], ways[2], ways[-1])]; ring = np.array([(wall, max(y - .25, .1), z) for y, z in left] + [(wall, -max(y - .25, .1), z) for y, z in left[::-1]]); m = V(s, 0, 0.); ring = ring if area(ring) @ m > 0 else ring[::-1]; v.add([face(ring, m)], inside, keep=True, fine=.7)
            for hand in (1, -1):          # the skin of each side
                rows = [(z, x + s * (long + turn), bent) for lo, hi, l0, l1, bent in ragged(r, .1, high, 1.5, 4.2, ((6.2, 3.1), (4.4, 2.6), (3.6, 5.2), (2.8, 6.8))[(n * 2 + (s < 0) + (hand < 0)) % 4]) for z, long, turn in ((lo + .01, l0, 0), (hi - .01, l1, 0))]
                net = np.array([[(q, hand * (half(q, z) + bent * ((q - whole) / (end - whole)) ** 2), z - (.12 * abs(bent) * (q - whole) / (end - whole) if k else 0)) for k, q in enumerate((whole, whole + (end - whole) * .55, end))] for z, end, bent in rows]); lean = lambda q, z: (half(q + 1, z) - half(q - 1, z)) / 2; rise = lambda q, z: (half(q, min(z + 1, high)) - half(q, max(z - 1, .1))) / (min(z + 1, high) - max(z - 1, .1)); normal = np.array([[unit(V(-lean(whole, z) - s * bent * t * .3, hand, -rise(whole, z))) for t in (0, .55, 1)] for z, end, bent in rows])
                for k, paint, on in ((1, side, [0, 1, 2]), (-1, inside, [0, 2])): sh = grid(net[:, on] - V(0, 0 if k > 0 else .14 * hand, 0), normal[:, on] * k); sh.edge = lambda q: np.full(len(q), 9.); v.add([sh], paint, keep=True, fine=.9 if k > 0 else .5)
                q = x + (1.3 - .8 * (hand < 0)) * s; rib = [V(q + s * .5 * i, hand * (half(q, z) - .7 - .12 * i), z) for i, z in enumerate((.4, 6, 12, high - 1.4))]; v.add(strut(list(zip(rib, rib[1:])), .5, 3), burnt_(.75), keep=True, fine=.5)          # frames
                for z in r.uniform(3, high - 2, 2): long, sink = r.uniform(1.5, 5.2), r.uniform(-.5, 1.6); y = hand * (half(x, z) * r.uniform(.35, .9)); v.add(strut([((x - 2.4 * s, y, z), (x + long * s * .5, y, z - .1)), ((x + long * s * .5, y, z - .1), (x + long * s, y + r.uniform(-.8, .8), z - sink))], r.uniform(.25, .45), 3), burnt_(.8), keep=True, fine=.4)          # girders and pipes
            for z, tongues, paint in ((high - 1.3, (4.6, 2.9), planks), (11, (3.4, 1.8), burnt_(.55)), (5.6, (2.4,), burnt_(.45))):          # the deck, and two below it
                wide = half(x, z) - .35; rows = [(y, x + s * long, bent) for lo, hi, l0, l1, bent in ragged(r, -wide, wide, 2.2, 7, tongues) for y, long in ((lo + .01, l0), (hi - .01, l1))]; net = np.array([[(whole, y, z), (end, y, z - .55 * abs(bent))] for y, end, bent in rows]); sh = grid(net, np.array([[V(0, 0, 1.), unit(V(s * .2 * abs(bent), 0, 1))] for y, end, bent in rows])); sh.edge = lambda q: np.full(len(q), 9.)
                v.add([sh], paint, keep=True, fine=.9); under = grid(net - V(0, 0, .3), np.broadcast_to(V(0, 0, -1.), net.shape)); v.add([under], inside, keep=True, fine=.3)
    v.zone = zone
