# The Inferno cannon, China's howitzer that throws fire: a low tracked carrier with two horns at its bow, on it far behind a high cabin with two cheeks, and between them one very long gun, black at its mouth.
from vehicles.kit import *
from vehicles.artillery_parts import *

REPLACES, DAMAGED = 'nvinferno', 'nvinferno_d'
ROAD, IDLER, DRIVE, SIDE = (-11, -7.55, -4.1, -.65, 2.8, 6.25), (9.5, 3.15, 1.25), (-14.3, 3.15, 1.25), (5.75, 9.15)
RING, AXIS = (-4.85, 0), 12.8                                             # about which the turret turns; how high the gun lies
CUPOLA = (-8.3, 4.55)

def hanging():
    """The left horn after a hit: it hangs on its inner corner, bent the more the further out and the nearer to its tip, and torn off askew."""
    def row(y, root, droop, curl, sag):
        out = []
        for x, z in ((root, 7.4), (13.1, 6.95), (15.5, 6.5), (15.6, 6.15), (13.1, 5.3), (root, 6.5)):
            a = np.radians(droop + curl * step(12.6, 15.5, x)); dx, dz = x - 10.6, z - 7.3; out.append((10.6 + dx * np.cos(a) + dz * np.sin(a), y, 7.3 - sag - dx * np.sin(a) + dz * np.cos(a)))
        return out
    return solid([row(4.8, 10.5, 13, 5, 0), row(5.7, 10.9, 17, 12, .1), row(6.7, 11.6, 25, 9, .35), row(7.6, 11.2, 29, 21, .6)], .12)
def wrung(c):
    """Its paint: black where it broke, rust beside that, scraped to the metal along its edges, and a little green left on the way to the tip."""
    dark(c); far = c.a - 11 + 2.2 * (cloud(c.P * V(.7, 1, 1), .7, 61, 3) - .5); c.lay(.8 * step(3.6, 2.2, far), rgb(150, 92, 44)); c.lay(step(2.3, 1, far), SOOT * .6); c.lay(.9 * np.exp(-(c.edge / .17) ** 2) * step(.38, .5, cloud(c.P, .8, 62, 2)) * step(.6, 1.8, far), NAKED * 1.2)
    c.lay(.7 * band(.46, .56, cloud(c.P * V(.35, 1.6, 1), .9, 63, 2), .03) * step(1.5, 3, far) * (c.N[:, 2] > .3), NAKED * .75); c.bare, c.spared = c.all, .8

def make(hurt=False):
    v = Battery(main, ring=RING); hull = turret = None; v.look.update(side=.45, brass=PADS, band=(1.25, .5), bright=.92 if hurt else 1., rim=.2)
    if hurt:                                                             # a shell went in at the cabin's roof, one at the left side of the bow, and the engine has burnt at the right of the stern
        hull, turret, v.grime = put((0, 0, .05), turned(('x', 1.2))), put((.1, 0, .3), turned(('x', -1.4), ('y', -.6))), .7
        v.blazes = [((3.4, 6.4, 8.8), 2.7, (-1, .05, 0), 10), ((9.6, 7, 6.6), 1.7, (.3, .2, -1), 3), ((-12.6, -4.6, 8.8), 3.9, (.95, -.2, -.1), 9.5), ((6.4, -3.6, 9), 2.7, (-1, -.1, .1), 6), ((-15, -6, 6), 2.4, (.2, 1, .1), 7)]

    # The hull: a tub, a belt whose sides stand over the inner half of the tracks, slanting plates on it, a low nose between two horns
    v.on('CHASSIS', lean=hull)
    v.hull([(-14.6, 5), (-13.4, 1.8), (9.5, 1.8), (12.4, 4), (12, 5)], 5.1, dark, fine=.5)
    def plates(c, tones=(.8, 1.08, .88, 1.)): c.col = c.col * np.array(tones)[np.searchsorted((-9.9, -.6, 5.6), c.x)][:, None]
    DUST, BOOTS, WORN = rgb(168, 150, 112), rgb(142, 136, 98), rgb(210, 214, 186)
    def deck(c):                                                         # one body: a dark upright belt, over it slopes that rain has washed and dust has settled on, a darker roof that boots have worn, a pale bow, a dark stern
        main(c); top, wall, bow, stern = c.N[:, 2] > .97, c.N[:, 2] < .3, (c.N[:, 0] > .3) * (c.N[:, 2] > .3) * (c.N[:, 2] < .97), (c.N[:, 0] < -.5) * (c.N[:, 2] > .3); side = (np.abs(c.N[:, 1]) > .3) * (c.N[:, 2] > .3) * (c.N[:, 2] < .97); cross = np.where(np.abs(c.N[:, 1]) > .3, c.x, c.y); down = (9.4 - c.z) * 1.22; plates(c)
        c.col = c.col * np.select([top, wall, bow, stern, side], [.74, .9, 1.02, 1.1, 1.12], 1)[:, None] * np.where(top[:, None], V(.97, .98, 1.1), V(1, 1, 1))
        slope = (side | stern) * 1.; washed(c, cross, down, 2.5, DEEP * .8, .75, .6, 3, slope, .55); washed(c, cross + 40, down, 2.3, PALE * 1.12, .7, .62, 11, np.maximum(slope, .6 * bow), .55); c.lay(.62 * slope * step(1.5, 2.7, down + 1.1 * (cloud(c.P, .5, 19, 2) - .5)), DUST * .92); c.lay(.7 * wall * step(6.5, 5, c.z + 1.6 * (cloud(c.P, .5, 19, 2) - .5)), rgb(112, 98, 68))
        c.lay(.75 * top * step(3.1, .9, np.hypot(c.x - 4.4, (c.y - 3.6) * .8) + 1.8 * (cloud(c.P, .6, 52, 2) - .5)), BOOTS); c.lay(.7 * bow * step(1.5, .3, np.abs(c.y - 3.4 - .1 * (c.x - 6)) + 1.3 * (cloud(c.P * V(1, 1, .5), .7, 53, 2) - .5)) * (c.y > 0), BOOTS * 1.16); c.lay(.6 * stern * step(3.9, 2.6, np.abs(c.y)) * step(1.5, .2, down + .9 * (cloud(c.P, .8, 54, 2) - .5)), STRAW * .9)
        joint(c, *(np.where(top | side | wall * (np.abs(c.N[:, 1]) > .7), c.x - x, 9) for x in (-9.9, -.6, 5.6)), wide=.15); c.lay(.45 * top * step(5.3, 5.5, np.abs(c.y)), PALE); c.col = c.col * (1 - .3 * top * step(7.4, 5.4, np.hypot(c.x - RING[0], c.y)))[:, None]; joint(c, np.where(top, np.abs(c.y) - 5.35, 9), np.where(bow, np.abs(c.y) - 4.7, 9), wide=.15); sunk(c, (1.7, 5.1), (-3.6, 3.6), 1.15, .22, top); chipped(c, WORN, .52, .9, 41, np.select([top | bow, side | stern], [1., .9], 0) * ((c.z > 8.8) | bow))
        for s in (1, -1): grate(c, c.x + .7 * (c.z - 8.4), c.z, (-10.1, -5.4), (7.85, 9.05), 4, c.N[:, 1] * s > .5, PALE * 1.1, 0, share=(.2, .62))
        grate(c, c.y, c.z, (-3.5, 3.5), (7.75, 9.05), 4, stern, PALE * 1.1, .24, share=(.25, .75)); grate(c, c.y, c.x, (-2.2, 2.2), (7.45, 9.45), 5, bow, STRAW, .28, .8)
        rivets(c, [(x, s * 7.1, 8.3) for x in (-13.6, -11, -1.8, .8, 4.4, 7.2) for s in (1, -1)], .24); c.bare = np.maximum(c.bare, 1. * (c.z < 8.6) * ~bow)          # no light on its lower edges: narrower than a point of the screen they break up into dashes
    v.add(solid([[(a, y, z), (b, y, z), (b, -y, z), (a, -y, z)] for z, a, b, y in ((4.75, -15.4, 10.45, 7.7), (6.1, -16.25, 10.45, 7.7), (7.35, -15.65, 10.5, 7.7), (9.5, -13.3, 6.4, 6.2))], .24), deck)
    v.add(solid([[(9.5, y, 4.4), (12.4, y, 3.9), (13.8, y, 5.5), (13.7, y, 6.35), (10.3, y, 7.4), (9.5, y, 7.4)] for y in (-4.7, 4.7)]), lambda c: lip(c))
    def lip(c):                                                          # its face: a brown plate with five dark slots, over an upright front
        tan(c); c.col = c.col * .84; up = c.N[:, 2] > .8; c.lay(up * band(.27, .77, (c.y + 4.25) / 1.7 % 1, .07) * step(4.3, 4.2, np.abs(c.y)) * band(11, 13.35, c.x, .08), BLACK); c.col = c.col * (1 + .6 * (c.N[:, 0] > .7))[:, None]
    for s in (1, -1):
        def horn(c, s=s):
            lifted(pale)(c); top = c.N[:, 2] > .7; c.lay(.9, rgb(120, 138, 84)); washed(c, c.y * 1.2 + 9, 16 - c.x, 4.5, DEEP * .85, .7, .6, 61, top * 1., .55); c.lay(.5 * top * step(13.2, 15.2, c.x + 1.3 * (cloud(c.P, .6, 62, 2) - .5)), DUST); chipped(c, WORN, .5, .9, 63, top * 1., .7); joint(c, np.where(c.N[:, 2] > .7, c.x - 11.6, 9))
        bow = [(9.5, 4.75), (13, 3.9), (15.75, 6.2), (15.65, 6.5), (10.4, 7.45), (9.5, 7.45)]
        if hurt and s > 0: v.hull([(9.5, 4.75), (10.6, 4.5), (10.9, 7.35), (10.4, 7.45), (9.5, 7.45)], (4.75, 7.7), BLACK * 2); v.add(hanging(), wrung)
        else: v.hull(bow, (4.75, 7.7), horn, at=FLIP if s < 0 else None)
    carried(v, ('TREADSL01', 'TREADSR01'), ROAD, IDLER, DRIVE, 1.35, SIDE, lambda c: (pale(c), np.multiply(c.col, 3.1, out=c.col)), lost=2.8 if hurt else None); v.on('CHASSIS', lean=hull)
    lid(v, (3.4, 3.95, 9.45), 1.15, .22)                                 # the driver's

    if hurt: M = np.eye(4); M[:3] = np.c_[(-1, 0, 0), (0, -.572, .82), (0, .82, .572), (8.7, 7.4, 7.78)]; peeled(v, M, [(0, 0), (.3, .95), (1.05, 1.15), (1.5, 1.75), (2.5, 1.5), (3.2, .85), (3.7, 0)], 152)

    # The turret: a cabin behind, two cheeks before it, the gun's black well between them
    v.on('TURRET', turns=True, lean=turret)
    if hurt: v.blazes = [((-8.3, .4, 17.5), 3.3, (-.6, -.55, -.5), 7.5), ((-1.8, 4.9, 11.4), 2.5, (-1, .1, .35), 7)]
    v.round([(0, 5.55), (1.05, 5.55), (1.05, 0)], put((*RING, 9.3), UP), DARK, 24, fine=.3)
    def cabin(c):                                                        # a roof bleached grey, a pale front with the gunner's slit, walls that are darker than both and that the rain has washed
        main(c); roof, front, side = c.N[:, 2] > .97, c.N[:, 0] > .5, np.abs(c.N[:, 1]) > .5; back = c.N[:, 0] < -.5; down = (17.4 - c.z) * 1.05; wall = (side | back) * 1.; c.col = c.col * np.select([front, side, back], [1.08, 1., 1.16], 1)[:, None]; c.lay(.8 * roof, rgb(150, 156, 134)); c.lay(.35 * front, PALE)
        washed(c, np.where(side, c.x, c.y), down, 4.2, DEEP * .72, .8, .62, 23, wall, .6); washed(c, np.where(side, c.x, c.y) + 30, down, 3.6, PALE * 1.05, .7, .5, 27, np.maximum(wall, .7 * front), .5); washed(c, c.y * 1.2, down - 1.5, 4, DEEP * .9, .8, .6, 31, front * 1., .6); c.lay(.5 * (wall + front) * step(11.6, 10.2, c.z + 1.4 * (cloud(c.P, .5, 29, 2) - .5)), DUST * .8)
        c.lay(.7 * roof * step(3, 1.2, np.hypot(c.x + 8.6, c.y - 2.6) + 1.6 * (cloud(c.P, .6, 55, 2) - .5)), BOOTS * .94); chipped(c, CREAM * 1.04, .55, .9, 45, np.select([front, roof, wall > 0], [1., 1., .5], 0), .75); slit(c, c.y, (c.z - 15.5) * 1.15, (2.1, .55), front, PALE * 1.22, .3)
        sunk(c, (-10.9, -6.7), (-.9, 2.1), 1.05, .2, roof); joint(c, np.where(side, c.z - 13.4, 9), wide=.12)
    v.add(solid([[(a, y, z), (b, y, z), (b, -y, z), (a, -y, z)] for z, a, b, y in ((9.95, -12.65, -4.2, 5.7), (13.4, -12.5, -4.3, 5.1), (17.45, -11.3, -6.3, 3.75))], .2), cabin)
    # Its army's colour for whoever looks from above: a plate across a hatch in the roof, bent up where the shell went in
    def sign(c): army(c); joint(c, c.a - .35, wide=.1, deep=.5); c.lay((c.LN[:, 2] > .9) * band(.75, 1.05, c.a, .04) * step(.75, .68, np.abs(c.b)), BLACK * 2); c.bare = c.all * .5
    v.box((-8.05, -6.55) if hurt else (-11, -6.6), (-.95, 2.05), (17.35, 17.62), sign, top=.1, w=.08, at=[about_((-6.6, .5, 17.35), ('y', 17), ('x', 6)) if hurt else np.eye(4)])
    def cheek(c):                                                        # a broad shoulder: a brown roof to its edge, a front of olive green whose border is worn pale, a darker outer wall with a slit
        main(c); roof, front, side = c.N[:, 2] > .97, (c.N[:, 0] > .4) * (c.N[:, 2] > .3), np.abs(c.N[:, 1]) > .97; inner = side * (np.abs(c.y) < 2); outer = side * ~inner * 1.; down = 15 - c.z; c.col = c.col * np.select([front, side], [.98, .98], 1)[:, None]
        c.lay(.75 * front, rgb(126, 140, 74)); washed(c, c.y * 1.3, down, 3.6, DEEP * .85, .7, .55, 33, front * 1., .5); washed(c, c.x, down, 3.8, DEEP * .7, .75, .6, 35, outer, .6); washed(c, c.x + 20, down, 3, PALE * 1.05, .7, .5, 37, outer, .45); c.lay(.5 * (outer + front) * step(11.5, 10.1, c.z + 1.3 * (cloud(c.P, .5, 39, 2) - .5)), DUST * .84)
        c.lay(roof * 1., TAN * .8); c.lay(roof * .6 * step(.44, .58, cloud(c.P, .5, 21, 2)), STRAW * .88); c.lay(roof * .5 * step(.5, .62, cloud(c.P * V(.5, 1, 1), .5, 24, 2)), EARTH * .8); joint(c, np.where(roof, c.x + 2.3, 9), np.where(roof, np.abs(c.y) - 2.35, 9), wide=.12, deep=.6)
        chipped(c, WORN * 1.04, .7, .95, 47, front * 1., .95); chipped(c, WORN * .92, .45, .8, 48, roof | (outer > 0), .6); joint(c, np.where(front, c.z - 11.5, 9), wide=.11, deep=.55)
        c.lay(inner * 1., DARK * .8); slit(c, c.x + 2.4, c.z - 13.35, (1, .36), outer, DEEP * .8, .22); rivets(c, [(2.2, s * y, 12.1) for s in (1, -1) for y in (4.75, 2.4)], .24)
    for s in (1, -1):
        v.add(solid([[(-5, 1.78, z), (b, 1.78, z), (b, y, z), (-5, y, z)] for z, b, y in ((9.95, 3.1, 5.6), (10.6, 3.05, 5.52), (15, .65, 4.62))], .2), cheek, FLIP if s < 0 else None)
    v.box((-4.5, 1.8), (-1.9, 1.9), (9.95, 10.9), BLACK * 1.5, w=.05)
    # The commander's round turret, grown out of its left side, with six black notches round its lid
    def drum_(c):
        lifted(main, .4)(c); q, turn = np.hypot(c.b, c.c), np.arctan2(c.b, c.c) * 3 / np.pi % 1; top = c.LN[:, 0] > .9; round_ = np.arctan2(c.b, c.c) * 2.4; wall = (~top) * 1.; c.lay(wall * np.where(c.a > 4.75, .5, .6), np.where((c.a > 4.75)[:, None], rgb(176, 186, 152), DEEP)); washed(c, round_, 7.3 - c.a, 3.4, DEEP * .8, .75, .6, 57, wall, .6); washed(c, round_ + 9, 7.3 - c.a, 2.8, PALE * 1.1, .7, .55, 59, wall, .5); c.lay(top * .8, rgb(158, 166, 134)); c.lay(top * band(1.2, 1.42, q, .05) * .8, DEEP * .6); c.lay((top | (c.a > 7.3)) * band(.38, .62, turn, .05) * step(1.75, 1.85, q), BLACK)
        joint(c, np.where(top, 9, c.a - 4.75), wide=.13)
    v.round([(.4, .9), (4.4, 2.3), (5.1, 2.45), (7.35, 2.35), (7.6, 2.1), (7.6, 0)], put((*CUPOLA, 10.5), UP), drum_, 20)
    if hurt: v.round([(0, 1.3), (.16, 1.3), (.16, 1.05), (.02, 1), (.02, 0)], put((*CUPOLA, 18.05), UP), lambda c: (c.lay(c.all, BLACK), c.lay(step(.9, 1.05, np.hypot(c.b, c.c)), IRON * .7)), 16, w=.03)          # its lid is gone
    else: lid(v, (*CUPOLA, 18), 1.15, .2)
    if hurt: torn(v, put((-8.4, .75, 17.47)), 1.6, ((205, 1.9, 24), (110, 1.1, 18), (330, 1.4, 34)), 5)
    # Boxes: a sight on the roof, stowage on the right
    def chest(c): tan(c); rivets(c, [(x, -3.3, 18.2) for x in (-9.9, -7.4)], .2)
    v.box((-10.6, -6.9), (-3.5, -1.2), (17.2, 18.4), chest, top=.25)
    v.box((-.2, .1), (-.75, .75), (-.35, .35), lambda c: (c.lay(c.all, DEEP), c.lay(step(.14, .2, c.edge) * (c.LN[:, 0] > .9), GLASS)), at=[put((-6.95, -2.35, 17.85), turned(('y', -12)))], w=.03)
    def locker(c): lifted(tan)(c); joint(c, np.where(np.abs(c.N[:, 1]) > .7, c.z - 13.2, 9), wide=.11); rivets(c, [(x, -6.85, 12.7) for x in (-9.7, -7.7)], .22)
    if hurt: inlay(v, (-8.7, -5.45, 12.3), (0, -1, .13), (1.75, 1.5), lambda c: (c.lay(c.all, BLACK), c.lay(step(.2, .1, c.edge) * step(.4, .55, cloud(c.P, .8, 5, 2)), IRON)))          # torn off, and there is a black hole
    else: v.box((-10.4, -7), (-6.8, -5), (11, 14.2), locker, top=.12)
    inlay(v, (-8.7, -4.5, 15.35), (0, -4.1, 1.35), (1.55, .75), lambda c: (lifted(tan)(c), c.col.__imul__((1 - .7 * step(.3, .16, c.edge))[:, None])))
    # Behind, over the packs, an open port with shells
    def port(c):
        lifted(tan, .7)(c); inside = step(.24, .32, c.edge); c.lay(inside, BLACK); t = (c.b + 2.65) / 1.06 % 1 * 1.06 - .53; up = c.c + .62; wide = .36 * np.sqrt(np.clip(1 - (np.maximum(up - .45, 0) / .8) ** 2, 0, 1)); shell = inside * step(.04, -.04, np.abs(t) - wide)
        c.lay(shell, mix(np.broadcast_to(rgb(190, 152, 84) * 1.5, c.col.shape), rgb(214, 92, 34) * 1.5, step(.4, .5, up))); c.lay(shell * step(.1, .3, t), EARTH * .8); c.lies -= inside
    inlay(v, (-11.9, 0, 15.5), (-4.05, 0, 1.2), (2.9, .9), port)
    v.on('HOUSECOLOR02', turns=True, lean=turret)
    if hurt: v.blazes = [(at, r * .6, way, long * .6) for at, r, way, long in v.blazes]
    def packs(c):                                                        # three full packs side by side on a rail, held by two straps
        army(c); c.col = c.col * ((.9 + .26 * cloud(c.P * V(1, .8, 1), .9, 5, 2)) * (1 + .4 * step(.6, .2, c.LN[:, 2])))[:, None]; [c.lay(band(z - .17, z + .17, c.c, .04) * .9, rgb(26, 26, 26)) for z in (12, 13.35)]; c.spared = 1
    for y in (-2.04, 0, 2.04): v.stack([(-12.3, y + .98), (-14.7, y + .98), (-14.7, y - .98), (-12.3, y - .98)], [(10.95, .2), (11.3, 0), (14, 0), (14.35, .3)], packs, w=.24, at=about_((-12.4, y, 14.3), ('y', -16), ('x', 9)) @ put((-.1, 0, -.5)) if hurt and y > 1 else None)
    # The gun: a breech in the army's colour that fills the well, a long barrel in pieces, a jacket full of holes, thin before a long bright brake with slots
    a, b = (-.9, 0, AXIS), (33, 0, AXIS); t = lambda x: (x + .9) / 33.9; way = lambda *rows: [(t(x), r) for x, r in rows]
    v.on('BARREL01', turns=True, whole=True)
    steel = segments(metal(IRON * 1.1, BRIGHT), (7.1, 10.7), (1, .84))
    def blued(x):                                                        # how steel runs that has been hot again and again: straw, plum, blue, and at last soot
        k = np.clip(x, 21, 33); ways = ((21, IRON), (22.6, rgb(170, 150, 112)), (24.3, rgb(122, 98, 90)), (26, rgb(96, 101, 113)), (29, rgb(116, 120, 126)), (33, rgb(84, 82, 80))); return np.stack([np.interp(k, [w[0] for w in ways], [w[1][i] for w in ways]) for i in range(3)], -1)
    def hot(c): x = c.a - .9 + 1.6 * (cloud(c.P * V(.4, 1, 1), .8, 25, 2) - .5); c.lay(c.all, blued(x)); c.col = c.col * (1.13 + .3 * (cloud(c.P * V(.3, 1.2, 1.2), .7, 26, 2) - .5))[:, None]; c.bare = c.all * .6
    v.gun(a, b, way((1.5, 1.2), (7.9, 1.16), (14.2, 1.1)), steel, bore=0, cols=16)
    v.gun(a, b, way((19.8, .86), (23.6, .86), (23.8, .95), (24.3, .95), (24.5, .84), (27.2, .8)), segments(hot, (22,), (.96, 1.1)), bore=0, cols=14)
    def brake(c):                                                        # six black slots that one can count, between them bars of blued steel, and soot that the fire has left: in tongues behind each slot, and over all of it towards the mouth
        hot(c); x, turn = c.a - .9, np.abs(np.arctan2(c.b, c.c) * 3 / np.pi % 1 - .5); k = cloud(c.P * V(.35, 1, 1), .8, 23, 3) - .5; bar = band(27.75, 31.4, x, .12) * step(.32, .4, turn); c.lay(.85 * bar * step(31.8, 29.8, x + 3 * k), rgb(204, 194, 178)); c.lay(.8 * step(30.6, 32.4, x + 2.4 * k), SOOT * 1.1); c.lay(.8 * step(.42, .2, turn) * step(26.7, 27.7, x + 1.6 * k) * step(28, 27.8, x), SOOT)
        c.lay(band(27.75, 31.6, x, .12) * step(.265, .215, turn), BLACK * .5); mouth_ = step(32.3, 32.42, x) * (np.hypot(c.b, c.c) > .7); c.lay(mouth_, mix(np.broadcast_to(rgb(64, 60, 56), c.col.shape), rgb(172, 168, 158), step(-.2, .8, c.c + .8 * k))); c.bare, c.spared = c.all * .8, .8
    v.gun(a, b, way((26.7, .85), (26.85, 1.12), (27.5, 1.16), (32.25, 1.2), (33, 1.08), (33, .72)), brake, bore=0, cols=18); mouth(v, along(a, b), 33.9, .72, 2.5, 65)
    # Over the barrel's root the cradle in which it slides: a square dark box that ends in a slope, and a bracket that holds both together
    if hurt: v.blazes = [((7.6, -.4, 16), 1.6, (-1, .1, -.1), 4)]
    def cradle(c):                                                       # dark steel; its front a closed slope, nearly black, with one seam: bolts beside it would be eyes
        metal(IRON * .72, IRON * .9)(c); top, side, front = c.N[:, 2] > .9, np.abs(c.N[:, 1]) > .9, c.N[:, 0] > .4; c.col = c.col * np.where(top, 1.1, 1.05)[:, None]; joint(c, c.x - 4.3, np.where(top, np.abs(c.y) - .45, 9), wide=.12, deep=.7); c.lay(side * band(4.4, 6.5, c.x, .05) * band(14.55, 15.15, c.z, .05), BLACK); c.lay(.35 * np.exp(-(c.edge / .3) ** 2) * top, BRIGHT * .9)
        c.lay(front * 1., IRON * .13); c.lay(front * step(15.1, 15.2, c.z), IRON * .19); c.spared = front * 1.; c.lay(front * band(-.17, .17, c.z - 15.1, .05), BLACK * .5); c.rough = np.where(front, 1, c.rough); c.bare = np.maximum(c.bare, 1. * ~top)
    section = lambda x, low, high, y, k: [(x, y, low), (x, y, high - k), (x, y - k, high), (x, k - y, high), (x, -y, high - k), (x, -y, low)]
    v.add(solid([section(2.3, 13.3, 16.55, 1.22, .45), section(8.9, 13.3, 16.45, 1.22, .45), section(9.75, 13.3, 14.5, 1.14, .3)], .12), cradle)
    def bracket(c):                                                      # a clamp nearly two units thick round cradle and barrel, all of one dark tone, so that no edge of it stands there as a wire
        metal(IRON * .84, IRON)(c); top, front = c.N[:, 2] > .5, c.N[:, 0] > .7; c.col = c.col * np.select([top, front], [1.2, .5], .95)[:, None]; c.lay((np.abs(c.N[:, 1]) > .7) * step(.36, .28, np.hypot(c.x - 7.95, np.minimum(np.abs(c.z - 12.1), np.abs(c.z - 14.9)))), BLACK * 2); c.bare = c.all
    v.add(solid([section(x, 11.3, 16.95, 1.72, .6) for x in (7.05, 8.85)], .16), bracket)
    if hurt: torn(v, put((5.9, .1, 16.47)), .85, ((200, .9, 30), (80, .7, 20)), 6)
    v.on('HOUSECOLOR01', turns=True, whole=True)
    def breech(c): army(c); joint(c, np.where(c.N[:, 2] > .5, c.x - .6, 9), wide=.13); front = c.N[:, 0] > .8; c.lay(front * step(1.5, 1.38, np.hypot(c.y, c.z - AXIS)), BLACK)
    v.hull([(-2.6, 11.5), (2.55, 11.5), (2.55, 16.85), (-1.1, 16.85), (-2.7, 13.9)], 1.68, breech, w=.2)
    def jacket(c):
        army(c); x, turn = c.a - .9, np.arctan2(c.b, c.c) * 4 / np.pi; c.lay(band(.25, .75, (x - 16.6) / 1.5 % 1, .07) * band(16.6, 19.6, x, .02) * band(.24, .76, turn % 1, .08), BLACK); c.col = c.col * (1 - .6 * np.max([np.exp(-((x - s) / .11) ** 2) for s in (14.2, 15, 15.8)], 0))[:, None]
    v.gun(a, b, way((12.4, 1.1), (12.6, 1.52), (20.85, 1.52), (21.1, .9)), jacket, bore=0, cols=18)
    return v

def various(hurt=False): from vehicles import finds, china_mended, ideas_china, rank_finds; v = rank_finds.inferno(make(hurt), hurt); china_mended.inferno(v); ideas_china.inferno(v, hurt); return finds.dealt(v)
