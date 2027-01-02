# The Dragon tank, China's light tank that throws fire: a hull of slanting plates, on it a small turret of plates with a short thick nozzle, three great tanks of fuel lying behind, four drums at its bow.
from vehicles.kit import *
from vehicles.gattling_parts import *

REPLACES, DAMAGED = 'nvdragon', 'nvdragon_d'
ROAD, IDLER, DRIVE, SIDE = (-6.4, -3.2, 0, 3.2, 6.4), (9.4, 2.52, 1.05), (-9.4, 2.52, 1.05), (7.25, 10.85)
RING = (3.6, 0)
STORE, STORE2, PIPE = rgb(196, 188, 160), rgb(220, 213, 188), rgb(150, 122, 74)

def make(hurt=False):
    v = Light(main, ring=RING); hull = turret = None; v.look.update(side=.5, brass=PADS, bright=.93 if hurt else 1.01); store = coat(STORE, STORE2, STORE * .8, .16, 5)
    if hurt:
        v.hits = [(-3, .5, 10, 3.4), (-7.5, -4, 5, 3), (11.2, -5.4, 3.6, 2.8), (12.4, 4.6, 3, 2.2), (8.2, 5.4, 7.2, 2.1), (.3, 3.6, 8.2, 2.7), (.3, -4, 8, 2.2), (-8.8, 9.3, 4.4, 2.6), (-1.5, -8.8, 4.4, 2.6), (2.1, -2.2, 12, 1.7)]
        v.shots, v.singed = [(9.2, 2.85, 6.25, .7), (-3.4, -9.3, 4.35, .6)], .5
        hull = put((0, 0, .05), turned(('x', -1))); turret = put((0, .05, -.05), turned(('x', 1.5), ('y', 1)))

    # The hull: a tub between the tracks, a bed behind for the fuel, and in front slanting plates in two storeys with a ledge between
    v.on('CHASSIS', lean=hull)
    v.hull([(-10.6, 3.6), (-9.8, 1.2), (9.6, 1.2), (11.4, 2.6), (11, 3.6)], 7.1, dark, fine=.5)
    def skin(paint, k=.15): return lambda c: (paint(c), np.multiply(c.col, (1 + k * step(.8, .3, np.abs(c.N[:, 2])))[:, None], out=c.col))
    def foot(c): skin(dark, .3)(c); c.lay(.8 * (c.N[:, 2] > .9), PALE); gaps(c, np.where(np.abs(c.N[:, 1]) > .5, c.x - 5.4, 9)); bolts(c, [(x, s * 6.75, 4.2) for x in (.4, 4.6, 6.2, 9) for s in (1, -1)], .17)
    def upper(c): skin(main)(c); c.lay(.4 * (c.N[:, 2] > .9), PALE); gaps(c, np.where(np.abs(c.N[:, 2]) < .9, c.z - 8.85, 9))
    v.add(block([(2.4, -.6, 11.4, 7), (5.6, -.6, 10.7, 6.55)], (.9, 1.9)), foot)
    v.add(block([(5.4, -.2, 9.6, 5.95), (9.5, .1, 7.3, 4.45)], (.9, 1.9)), upper)
    guards(v, (-10.2, 3.6), (7, 10.85), 4.35, (-4.3, -.4))
    vent(v, (-3.7, -1), (7.9, 10), (4.3, 4.62), True, main, both=True); v.box((.2, 3), (8.9, 10.2), (4.3, 5), dark, top=.1, both=True)
    running(v, ('TREADSL01', 'TREADSR01'), ROAD, IDLER, DRIVE, 1.25, SIDE, lost=-3.2 if hurt else None); v.on('CHASSIS', lean=hull)
    slope = lambda y, z: put((9.6 - (z - 5.4) * .561, y, z), turned(('y', -29.3)))                # on its front
    flank = lambda x, z, s: (FLIP if s < 0 else np.eye(4)) @ put((x, 5.95 - (z - 5.4) * .366, z), turned(('x', 20.1)))           # on its sides
    slot(v, (1.3, .36), [slope(s * 1.7, 8.25) for s in (1, -1)], lid=.36)
    def plate(c): pale(c); c.lay(.5, GREEN); out = c.LN[:, 0] > .9; c.lay(~out * 1., DARK); c.col = c.col * (1 - .5 * step(.24, .1, c.edge))[:, None]; c.bare = c.all; red_star(c, c.b, c.c + .1, 1.22, out)
    v.box((-.1, .06), (-2, 2), (-1.15, 1.15), plate, at=[slope(0, 6.72)], w=.01)
    def door(c): pale(c); c.lay(.5, GREEN); out = c.LN[:, 1] > .9; c.lay(~out * 1., DARK); c.col = c.col * (1 - .5 * step(.24, .1, c.edge))[:, None]; c.bare = c.all; red_star(c, c.a, c.c + .1, 1.1, out)
    for both in (((1,), (-1,)) if hurt else ((1, -1),)): v.box((-1.7, 1.7), (-.1, .06), (-1.4, 1.4), door, at=[flank(4, 7.1, s) for s in both], w=.01)                                # doors, with a handle each
    for s in (1, -1): v.handle((1.25, .05, -.5), (1.25, .05, .5), (0, .35, 0), STEEL, at=flank(4, 7.1, s))
    for y in (5.3, -5.3): v.round([(-.9, .4), (.1, .62), (.15, .5), (.1, .42), (.1, 0)], put((10.1, y, 6.15)), lambda c: (pale(c), c.lay(step(.11, .05, np.abs(c.a - .1)) * step(.5, .44, np.hypot(c.b, c.c)), LAMP * 1.5, .2)), 10, w=.06)

    def sooted(c):                                                       # burnt black, and still round: bare where it has been scraped, along it and round its ribs and ends
        fuel(c); turn, round_ = np.arctan2(c.b, c.c), np.abs(c.LN[:, 0]) < .8; scrape = lambda f, k: np.where(round_, cloud(np.stack([c.a * f, 2.5 * np.cos(turn), 2.5 * np.sin(turn)], -1), .9, k, 3), cloud(c.P * V(0, .3, 1), .8, k, 3)); c.lay(.66 + .32 * step(.38, .6, scrape(.5, 51)), SOOT * 1.1)
        c.lay(.55 * step(.52, .66, scrape(.16, 52)), rgb(170, 166, 152)); ribs = np.min([np.abs(c.a - x) for x in (2.95, 5.45)], 0); c.lay(.6 * np.maximum(step(.5, .15, ribs), step(.55, .2, c.edge)) * step(.36, .5, scrape(.5, 53)), rgb(200, 195, 180)); c.spared = .9
    # The fuel: two tanks in the bed and one on top; from each a pipe into the hull; drums at the bow
    v.hull([(-10.9, 1.9), (-10.2, 1.9), (-10.2, 4.4), (-10.9, 4.2)], 6.7, dark)
    for s in (1, -1): v.round([(0, .5), (.4, .5), (.4, .36), (.1, .3), (.1, 0)], put((-10.45, s * 5.7, 3.1), turned(('z', 180))), rgb(150, 50, 36), cols=8, w=.06)
    fuel = warned(store, (7.35,), 2.55)
    for s in (1, -1): drum(v, (-10.5, s * 3.5, 4.95), (-2.1, s * 3.5, 4.95), 2.55, sooted if hurt and s > 0 else fuel, rings=2, cols=17 - hurt)
    if hurt:                                                                                         # the upper one has burst: a black hole, and plates of unlike size bent outwards round it
        ends = (-10.45, .9, 8.1), (-2.5, -.4, 8); hole = Burst(4.5, 8, (1.75, 1.5), 2.45); drum(v, *ends, 2.45, hole.paint(sooted), rings=2, cols=16); hole.plates(v, along(*ends), {1: (1, 38), 3: (1.5, 55), 5: (.8, 25), 7: (1.25, 42), 10: (1.05, 30), 12: (.75, 50)})
    else: drum(v, (-10.9, 0, 8.25), (-2.6, 0, 8.25), 2.5, fuel, rings=2, cols=17)
    into = put((.37, 4.915, 7), np.array([[-.675, -.707, .209], [.675, -.707, -.209], [.296, 0, .955]]))                      # the pipes go into the slanted corners of the hull, at right angles through a flange; hit, the right one is torn off, and one looks into both its ends
    way = [(-4.1, 3.6, 7.35), (-4.1, 3.9, 8), (-3.5, 4.7, 8.3), (-2.2, 5.7, 8.25), (-1, 6.1, 7.75), tuple((into @ (.8, 0, 0, 1))[:3]), tuple((into @ (-.1, 0, 0, 1))[:3])]
    mouth = lambda c: (c.lay(c.all, PIPE), c.lay(step(.44, .36, np.hypot(c.b, c.c)) * step(-.25, 0, c.a), DARK * .4), c.lay(.75 * step(-1.1, 0, c.a), SOOT))
    for s in (1, -1):
        M = FLIP if s < 0 else np.eye(4); torn = hurt and s < 0; v.round([(0, .7), (.35, .7), (.35, .45), (.6, .4)], M @ put((-4.1, 3.6, 7.3), UP), STEEL, 8); v.round([(-.1, .85), (.2, .85), (.2, .55), (.55, .48)], M @ into, STEEL, 10)
        ends = [(way[2], (-2.9, 5.3, 8.7)), (way[-1], way[-2])] if torn else []; back = lambda a, b: along(a, b) @ put((math.dist(a, b), 0, 0))
        for path in ([[*way[:3], tuple(back(*ends[0])[:3] @ (-.5, 0, 0, 1))], [way[-1], tuple(back(*ends[1])[:3] @ (-.5, 0, 0, 1))]] if torn else [way]): v.tube(path, .36, PIPE, 6, at=M)
        for q in ends: v.round([(-.9, .37), (.35, .56), (.35, .44), (-.3, .32), (-.3, 0)], M @ back(*q), mouth, 8, w=0)
    for i, y in enumerate((-4.7, -1.57, 1.57, 4.7)):
        if hurt and i == 2: continue
        drum(v, (11.55, y, 4.7), (13.2, y, 1.9) if not (hurt and i == 3) else (12.4, y - .9, 1.5), 1.22, warned(store, (.8,), 1.22, 1.05, 7), rings=1, cols=11 - hurt, rim=False)
    v.box((11, 11.5), (-6, 6), (3.2, 3.8), STEEL)

    # The army's colour: a ring round the turret, lids on the mudguards
    v.on('HOUSECOLOR01', lean=hull)
    deck = [(.1, 3.55), (1, 4.45), (5.4, 4.45), (7.3, 2.55)]; deck = np.array([(x, y, 0) for x, y in deck] + [(x, -y, 0) for x, y in deck[::-1]]); up = unit(area(deck))      # it follows the plates below the turret, inside their edge
    v.add(solid([inset(deck, up, k, False) + V(0, 0, z) for k, z in ((.28, 9.35), (.28, 9.9), (1, 9.9), (1, 9.35))], .1)[:1], army)
    def locker(c): army(c); top = c.N[:, 2] > .9; c.col = c.col * (1 - .5 * top * np.exp(-((c.edge - .3) / .07) ** 2))[:, None]; c.lay(top * band(-.85, .85, c.b) * band(-.2, .2, c.a), DARK)
    v.box((-8.3, -5.1), (7.6, 10.4), (4.3, 5.25), locker, top=.15, both=True)

    # The turret: small, of plates, with three narrow slits in front, slats on its sides and two boxes on its roof
    v.on('TURRET', turns=True, lean=turret)
    plan = [(7.1, 1.15), (5.3, 3.1), (1.8, 3.35), (.1, 1.6)]; plan += [(x, -y) for x, y in plan[::-1]]; low, high = (10.35, 0), (11.55, .6)
    v.round([(0, 2.4), (.7, 2.4), (.7, 0)], put((*RING, 9.4), UP), DARK, 16, fine=.3)
    v.stack(plan, [(10, .35), (10.35, 0), (11.55, .6), (11.95, 1.15)], skin(main, .1))
    out = lambda i: against(plan, i, low, high) @ put(turn=np.array([[0, 1, 0], [0, 0, 1], [1, 0, 0]]))
    slot(v, (.72, .17), [out(7)], .3, .3); slot(v, (.95, .17), [out(0), out(6)], .3, .3)
    def slats(c): dark(c); c.lay((c.LN[:, 0] < .9) * 1., DARK * 1.3); c.bare = c.all; on = (c.LN[:, 0] > .9) * step(.1, .16, c.edge); c.lay(on, DARK); c.lay(on * band(.35, .8, c.c / .4 % 1, .12), DEEP); c.lies -= on
    for i, a in ((1, 1.45), (5, 1.45), (2, .85), (4, .85), (3, 1.1)): v.box((-.1, .06), (-a, a), (-.42, .42), slats, w=.01, at=[out(i)])
    for x, y in (((1.5, 5.1), (1.15, 2.05)), ((1.3, 4.2), (-2.05, -1.15))): v.box(x, y, (11.9, 12.4), pale, top=.12, w=.1)
    v.on('HOUSECOLOR02', turns=True, lean=turret)
    v.hull([(1.9, 11.7), (5.2, 11.7), (4.6, 13.2), (2.5, 13.2)], .95, army)

    # What rises: the housing, a barrel in a jacket with holes, the nozzle with its soot, a bottle of gas and the small pipe that lights the fire
    v.on('HOUSECOLOR03', turns=True)
    gun = put((0, 0, 13.3)); v.round([(1.3, 0), (1.3, .7), (1.5, 1.05), (5.6, 1.05), (5.8, .8)], gun, army, 16)
    def nozzle(c): army(c); k = step(13, 14.1, c.a + .5 * cloud(c.P, .8, 9, 2)); c.col = mix(c.col, SOOT, k); c.team = c.team * (1 - k)
    v.round([(11.6, .85), (11.8, 1.15), (13, 1.28), (14.35, 1.28), (14.4, 1.05), (13.5, .7), (13.5, 0)], gun, nozzle, 18, w=.07)
    v.on('TURRETEL', turns=True)
    def jacket(c):
        c.lay(c.all, rgb(196, 196, 186), .45); q = np.arctan2(c.b, c.c) * 4 / np.pi % 1; long = (c.a - 6.2) / 2.35; c.lay(band(.16, .84, long % 1, .04) * band(.27, .73, q, .1) * band(0, 2, long, .01), DARK); c.lay(band(.16, .84, long % 1, .04) * band(.73, .88, q, .06) * band(0, 2, long, .01) * .45, rgb(240, 240, 232))
        c.lay(.5 * step(10.8, 12, c.a), SOOT); c.lies -= 1
    v.round([(5.5, .88), (11.9, .88)], gun, jacket, 16)
    drum(v, (1.6, 0, 14.55), (5, 0, 14.55), .5, pale, rings=1, cols=10, rim=False); v.tube([(4.8, 0, 14.5), (5.5, .5, 14.3), (6.2, 1.02, 13.6), (12.9, 1.1, 13.9), (14, .9, 14.25)], .17, STEEL, 5)
    return v

def various(hurt=False): from vehicles import finds, china_mended, rank_finds; v = rank_finds.dragon(make(hurt), hurt); china_mended.dragon(v); return finds.dealt(v)
