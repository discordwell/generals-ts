# The GLA's Toxin tractor: an old farm tractor with tall ribbed wheels behind and small ones in front, three drums of poison with a green glow behind their glass, and a spray lance on the roof of its cab, which salvage makes longer twice.
from vehicles.buggy_parts import *

REPLACES, DAMAGED = 'uvtoxintrk', 'uvtoxintrk_d'
CREAM, IVORY, OCHRE, SAGE, BONE = rgb(206, 186, 126), rgb(230, 216, 172), rgb(176, 138, 76), rgb(158, 147, 102), rgb(214, 208, 192)
CHALKY, FADED, BARS = rgb(250, 238, 204), rgb(238, 220, 172), rgb(188, 170, 120)          # paint that the sun has bleached nearly white, and the bars of the tall wheels, pale with the dust of the field
CHROME, HOSE, GREEN, CORE = rgb(206, 203, 194), rgb(96, 118, 118), rgb(122, 214, 46), V(1.1, 1.7, .6)          # core: poison where it shines most, more than the picture can hold, since it is shaded
HUB, AXLE = (-7.6, 5.1), (9.8, 2.6)            # x and z of the axles

def make(hurt=False):
    main, cab, dark, bone = worn(mix(CREAM, IVORY, .4), FADED, mix(CREAM, OCHRE, .5), .4), worn(SAGE, CREAM * .9, SAGE * .82, .6, 7), worn(SAGE * .7, SAGE * .8, SAGE * .55, .8, 11), worn(BONE, BONE * 1.08, OCHRE, .5, 13); plaster = worn(CHALKY, CHALKY * 1.04, FADED, .15, 13); ivory = worn(CHALKY * .97, CHALKY, FADED, .2, 19)
    v = Vehicle(cab, ring=(-3.9, 0), states=('plain', 'one', 'two')); v.look['side'] = .6; v.look['bright'] = 1.01; flat = lambda c: step(.7, .9, c.N[:, 2])
    BROWN = mix(OCHRE, RUST, .4)

    if hurt:
        v.look['bright'] = .9; v.burns = [(-1, 4.3, 14, 2.6), (-6.5, 4.3, 12.2, 2.2), (-7.5, -3, 16.5, 3.4), (-1, 3, 16.4, 2.2), (1, -2.5, 13.2, 2.8), (7, 1.5, 10.8, 2.6), (10.8, -1.6, 9, 2.2), (3, -2.2, 11, 2), (11.6, 1.5, 6, 2), (-9, 5.5, 11.2, 2.6), (-3.5, 5.3, 9.6, 1.6), (-4, -5.3, 11, 2.6), (-12.5, 1, 15, 2), (1.6, 5.8, 10.9, 1.3), (-2.4, 1.9, 18.6, 1.5), (-6.2, -1.2, 18.8, 1.7), (2.5, 0, 17.6, 1.8), (8, 0, 17.8, 1.6), (-7.6, 8.7, 8, 2.6), (-9.2, 5.2, 16.4, 1.5), (-9.8, -5.8, 16.6, .9), (2.3, 5.5, 15.1, 1), (2, -5.3, 16.3, 1.3)]

    # Below: a beam from the rear axle to the engine, the shelf for the drums, the tray behind
    v.on('CHASSIS')
    v.hull([(-9.4, 4), (-8.6, 3.2), (11, 3.4), (11, 5.4), (1, 6.9), (-9.4, 6.9)], 1.45, dark, fine=.5); v.round([(-6.55, .95), (-3, 1.1), (-2.6, 1.6), (2.6, 1.6), (3, 1.1), (6.55, .95)], put((HUB[0], 0, HUB[1]), LEFT), dark, 10)
    v.stack([(-1.2, 6.9), (-1.2, -6.9), (4.6, -6.9), (7, -2.4), (7, 2.4), (4.6, 6.9)], [(3.5, .2), (4.05, 0)], dark)
    v.stack([(-8.3, 2.75), (-13.2, 2.75), (-13.2, -2.75), (-8.3, -2.75)], [(8.3, .5), (9, 0)], main); v.hull([(-12.9, 8.5), (-12.3, 4), (-9.2, 3.6), (-9.2, 8.5)], 2.55, lambda c: (cab(c), gaps(c, np.where(np.abs(c.N[:, 0]) > .6, np.abs(c.y) - .9, 9))))
    # The engine, open at its sides, and the front axle
    def block(c): c.lay(c.all, STEEL * .62); c.lay(band(.5, .8, (c.x * .95) % 1, .08) * step(.7, .9, np.abs(c.N[:, 1])), DARK)
    v.box((5.6, 10.6), (-1.9, 1.9), (4.6, 8.4), block); [v.tube([(x, 1.8, 7.5), (x + .1, 2.35, 7.2), (x + .5, 2.5, 6.4)], .2, RUST, 5, both=True) for x in (6.5, 7.6, 8.7)]; v.tube([(6, 2.5, 6.35), (10, 2.5, 6.2)], .3, RUST * .9, 6, both=True)
    v.round([(-4.55, .3), (4.55, .3)], put((AXLE[0], 0, AXLE[1]), LEFT), STEEL * .8, 8); v.box((9.2, 10.4), (-.9, .9), (2.2, 4.4), dark); v.tube([(8.9, -4, 2.9), (8.9, 4, 2.9)], .13, STEEL, 4)
    v.hull([(11, 3.3), (12.2, 3.1), (12.6, 3.7), (12.5, 4.6), (11, 4.9)], [1.7, 1.7, 1.5, 1.5, 1.7], bone)

    # The bonnet with its ribs, the grille between two lamps, the exhaust
    lid = hinged((.6, 1, 10), ('y', -5), ('x', 2)) if hurt else None
    sect = lambda x, w, top, low: [(x, w, low), (x, w, top - 1.5), (x, w * .74, top - .45), (x, w * .3, top), (x, -w * .3, top), (x, -w * .74, top - .45), (x, -w, top - 1.5), (x, -w, low)]
    def bonnet(c):          # bleached at its front edge and along its back, with rust that runs down both sides of it
        main(c); nose = step(9.4, 10.3, c.x + .9 * (cloud(c.P, .7, 31, 2) - .5)) * step(.1, .4, c.N[:, 2]); c.lay(.9 * nose, CHALKY); c.lay(.6 * step(.5, .8, c.N[:, 2]) * step(.42, .6, cloud(c.P * V(.5, 1, 1), .6, 33, 2)), CHALKY)
        runs(c, np.abs(c.y) - .35, c.x, 2.8, .9, .6, BROWN, 41, step(.15, .4, c.N[:, 2])); runs(c, 11.2 - c.x, c.y, 3, .7, .5, BROWN, 43, step(.5, .8, c.N[:, 2]))
        gaps(c, np.where(c.N[:, 2] > .3, np.abs(c.y) - .28, 9), np.where(c.N[:, 2] > -.5, c.x - 5.6, 9)); c.col = c.col * (1 + .1 * step(.5, .8, c.N[:, 2]) * band(-.28, .28, c.y))[:, None]
    v.add(solid([sect(.6, 2.65, 10.9, 7.9), sect(5.4, 2.65, 10.9, 7.9), sect(10.2, 2.6, 10.6, 7.9), sect(11.3, 2.25, 10, 7.9)], .14), bonnet, lid)
    def front(c): main(c); n = step(.8, .95, c.N[:, 0]); c.lay(n * band(4.9, 9, c.z, .06) * step(2.05, 1.95, np.abs(c.y)), DARK)
    v.hull([(10.2, 4.2), (11.45, 4.2), (11.55, 9.3), (11.2, 9.75), (10.2, 9.9)], [2.5, 2.3, 2.3, 2.1, 2.5], front)
    for y in (-1.74, -.87, 0, .87, 1.74): v.box((11.4, 11.74), (y - .2, y + .2), (4.9, 9.1), lambda c: (main(c), c.lay(c.all, IVORY * 1.2)), w=.08)
    for s, state in ((1, 'dull' if hurt else 'lit'), (-1, 'dead' if hurt else 'lit')):          # lamps: a bowl, a wide dark rim, glass that is white in its middle; on the damaged one the right one is broken, the left one dim behind soot
        def lamp(c, state=state):
            bone(c); q, turn = np.hypot(c.b, c.c), np.arctan2(c.b, c.c); glass = (c.LN[:, 0] > .3) * step(.62, .55, q); c.lay(step(.5, .58, q) * (c.a > .05), DARK * .7)
            if state == 'dead': c.lay(glass, DARK * .4, .95); c.lay(glass * step(.3, .34, q + .1 * np.sin(turn * 3 + 1) + .05 * np.sin(turn * 7)) * (np.sin(turn - .6) > .1), rgb(160, 164, 156), .95)
            else: lit = V(1, 1, .95) if state == 'lit' else rgb(176, 164, 132); c.lay(glass, mix(lit * .5, lit, step(.5, .22, q)), .3 if state == 'lit' else .95); shines(c, glass > 0)
        v.add(raised(lathe([(-.95, 0), (-.5, .58), (.15, .74), (.26, .74), (.26, .6), (.16, 0)], 9, 0), .6, lambda n: n[:, 0] > .6), lamp, put((11, s * 2.78, 9.05), turned(('y', -6), ('z', 9))) if s > 0 else put((11, -2.78, 9.05), turned(*([('y', 16), ('z', -24)] if hurt else [('y', -6), ('z', -9)]))))
        v.tube([(10.7, s * 2.1, 8.2), (10.8, s * 2.75, 8.5)], .17, STEEL, 4)
    pipe = [(8.6, 1.3, 10.2), (8.6, 1.3, 12), (8.45, 1.3, 13.1), (8, 1.3, 13.6)] if not hurt else [(8.6, 1.3, 10.2), (8.7, 1.6, 11.4), (9.3, 2.3, 11.9), (9.9, 3, 11.8)]
    v.tube(pipe, [.34, .36, .3, .3], RUST * .85, 8); v.round([(0, .5), (1.1, .5), (1.1, .3)], along(pipe[0], pipe[1]), STEEL * .8, 8)

    # The cab: plates, narrow panes, a door that reaches down before the wheel
    def walls(c):
        cab(c); side, ahead = step(.7, .9, np.abs(c.N[:, 1])), step(.7, .9, np.abs(c.N[:, 0])); c.col = c.col * 1.42
        for a, b in ((-6.9, -4.1), (-3.3, -.5)): pane(c, side, rounded(c.x, c.z, (a, b, 12.6, 14.6), .35))
        pane(c, ahead, rounded(c.y, c.z, (-2.7, 2.7, 13, 14.5), .35)); gaps(c, np.where(side > .5, np.where(c.z < 15.1, c.x + 7.6, 9), 9), np.where(side > .5, c.x + .05, 9), np.where((side > .5) | (ahead > .5), c.z - 15.1, 9))
        c.lay(side * step(.05, -.05, rounded(c.x, c.z, (-3.9, -2.9, 11.7, 12), .1)), DARK); bolts(c, [(x, s * 4.3, 15.4) for x in (-7.5, -5.6, -3.7, -1.8, .1) for s in (1, -1)] + [(.9, y, 15.4) for y in (-3, -1, 1, 3)], .17)
    v.hull([(-8.1, 11), (-5.5, 10.4), (-2.4, 8.4), (-1.5, 6.6), (.7, 6.6), (.85, 15.9), (-8.5, 15.9)], [3.9, 3.9, 4, 4.1, 4.1, 4.25, 4.15], walls)
    def apron(c):
        plaster(c); c.col = c.col * 1.45; heads = [(1.2, y, z) for y in (-3.3, -1.1, 1.1, 3.3) for z in (10.95, 12.15)]; runs(c, 12.5 - c.z, c.y, 1.5, .5, .5, BROWN * 1.3, 47); weeps(c, heads, (0, 0, -1), 1.3, .8, RUST * 1.3); bolts(c, heads, .22)
    v.box((.8, 1.2), (-3.8, 3.8), (10.6, 12.5), apron)
    def plate(c): bone(c); c.col = c.col * 1.1; c.lay(flat(c) * step(1, .96, np.maximum(np.abs(c.x + 3.85) / 4.6, np.abs(c.y) / 3.95)), SAGE * .85)
    v.stack([(1.5, 4.7), (-9.1, 4.6), (-9.1, -4.6), (1.5, -4.7)], [(15.75, .45), (16.1, 0), (16.35, .1)], plate)
    def spike(c):          # bleached, rusty where it is fixed; on the damaged one burnt from the point on
        plaster(c); c.col = c.col * 1.25; runs(c, c.a, c.b, 1.2, .35, .6, BROWN, 51)
    for x, k in ((-9.9, 1), (2.7, -1)):          # the four horns at the corners of its roof: plates that run to a point, out of which the poison sprays
        for s in (1, -1):
            root, end, torn = V(x + k * 2, s * 3.9, 16.5), V(x + k * .15, s * 5.75, 16.2), 0.
            if hurt: end, torn = {(1, 1): (end, .25), (1, -1): (end + V(.55, .3, .3), 0.), (-1, 1): (V(2.35, 5.65, 15.3), 0.), (-1, -1): (end, .12)}[k, s]
            horn(v, root, end, 1.25, .8, spike, torn)
    # Mudguards round the upper half of the rear wheels, steps to the door
    def guard(c):          # pale, browner at its lower ends, with a seam where its edge is rolled, and rust that runs from there
        ivory(c); t = np.arctan2(c.z - HUB[1], c.x - HUB[0]) * 6.3; c.lay(.8 * step(4, .5, c.z - 4.5 + 1.8 * (cloud(c.P, .4, 23, 2) - .5)), OCHRE)
        runs(c, np.abs(c.y) - 4.1, t, 2.1, .9, .7, BROWN, 55); runs(c, 6.45 - np.abs(c.y), t, .9, .7, .5, BROWN, 53); gaps(c, np.abs(np.abs(c.y) - 5.3) - .95)
    for s in (1, -1):
        whole, at = not (hurt and s > 0), put((.1, -.2, -.35), turned(('x', -4), ('z', 2))) if hurt and s < 0 else None; v.add(sickle(HUB, 6.35, .3, s, (4.1, 6.5), 8 if whole else 74, 148), guard, at)
    if hurt: v.add(sickle(HUB, 6.35, .3, 1, (4.1, 6.5), 8, 77, False), guard, hinged((-6.3, 5.3, 11.3), ('y', 15), ('x', 4)))          # torn: its front half hangs on the other one
    v.box((-1.1, .7), (4, 5.4), (5.2, 5.5), dark, both=True)
    v.box((-8.9, -8.3), (-2.9, 2.9), (11.2, 15.6), dark)

    # Three drums. Poison glows behind the glass in their sides and in their lids
    DRUM = [(0, 2.5), (2.15, 2.55), (2.3, 2.68), (2.5, 2.55), (4.35, 2.55), (4.5, 2.68), (4.7, 2.55), (6.7, 2.5)]
    def drum(look):
        """look: the way in which its glass looks, in degrees from ahead to the left."""
        def skin(c):
            bright(1.42 if hurt else 1.27)(c); c.col = c.col * (1 - .5 * step(.42, .8, c.N[:, 2]))[:, None]; gaps(c, c.a - 2.1, c.a - 2.58, c.a - 4.3, c.a - 4.78); w = (np.degrees(np.arctan2(c.b, -c.c)) - look + 180) % 360 - 180; d = rounded(np.radians(w) * 2.6, c.a, (-.58, .58, 1.28, 5.62), .5); c.lay(.55 * step(.95, .1, d) ** 2, V(.3, .8, .12)); c.lay(step(.09, .03, d), DARK)
            c.P = c.P + unit(c.L * V(0, 1, 1)) @ UP.T * .3          # its shade as if the ribs did not stand out: else each of them would throw a hard one on what lies below
        return skin
    def gauge(look, at, of):
        """The poison behind that glass, a pane that stands out a little and shines, pale in its middle."""
        mid = math.radians(look); v.add(raised(soft([[(h, (2.6 + .17 * w * (1 - q * q)) * math.sin(mid + q * w * .22), -(2.6 + .17 * w * (1 - q * q)) * math.cos(mid + q * w * .22)) for q in np.linspace(-1, 1, 5)] for h, w in ((1.3, .5), (1.5, .88), (2.1, 1), (4.8, 1), (5.4, .88), (5.6, .5))]), .85, lambda n: n[:, 0] > -1, V(1, 0, 0)),
                                        lambda c: poison(c, np.hypot(((np.arctan2(c.b, -c.c) - mid + np.pi) % (2 * np.pi) - np.pi) / .235, (c.a - 3.3) / 2.2)), at, of=of)
    body = lambda: raised(lathe(DRUM, 16, 0), .3, lambda n: n[:, 0] > -.5, V(1, 0, 0))          # its sides look up a little, for the army's colour on them
    low, high = [put((3, 4.95, 4.05), UP), FLIP @ put((3, 4.95, 4.05), UP)], put((-10.8, 0, 8.95), UP)
    if hurt: low[1] = FLIP @ put((3.3, 4.95, 4.05), turned(('x', 7), ('y', 5)) @ UP)
    v.on('HOUSECOLOR01'); v.add(body(), drum(20), low, of=['HOUSECOLOR01', 'HOUSECOLOR02'], fine=.8); gauge(20, low, ['HOUSECOLOR01', 'HOUSECOLOR02'])
    v.on('HOUSECOLOR04'); v.add(body(), drum(180), high, fine=.8); gauge(180, high, None)
    if hurt:          # the left drum leaks: down its side, onto the shelf, and over its edge
        v.on('HOUSECOLOR01'); run = lambda path, r: v.add(raised(soft(men.pipe(path, r, 4, up=(.01, .02, 1), close=(True, True)), True), .7, lambda n: n[:, 2] > -1), lambda c: poison(c, .5 * c.all), fine=.6); side = lambda t, z, r=2.58: (3 + r * math.cos(math.radians(t)), 4.95 + r * math.sin(math.radians(t)), z)
        run([side(20, 5.5), side(13, 4.7), side(10, 4.35), side(7, 4.1)], [.2, .15, .17, .3])
        t = np.radians(np.arange(0, 360, 45)); far = V(1, 1.15, .85, 1.1, 1.2, .9, 1.15, .85); way, out = V(.47, -.88, 0), V(.88, .47, 0)          # along the edge of the shelf, and over it
        pool = np.array([[V(5.6, 4.15, 4.05 + h) + k * far[i] * (way * 1.5 * math.cos(a) + out * .42 * math.sin(a)) for i, a in enumerate(t)] for k, h in ((1, .01), (.8, .08), (.02, .09))])
        v.on('CHASSIS'); v.add(raised(soft(pool, True), .9, lambda n: n[:, 2] > -1), lambda c: poison(c, .75 * step(0, 1, np.hypot((c.P - V(5.6, 4.15, 4.05)) @ way / 1.5, (c.P - V(5.6, 4.15, 4.05)) @ out / .42))))
        run([(5.9, 4.25, 4.08), (6.1, 4.36, 3.97), (6.12, 4.37, 3.3), (6.1, 4.36, 2.8)], [.14, .15, .09, .19])
    def lid(c): main(c); q = np.hypot(c.b, c.c); c.lay(.8 * step(.42, .58, cloud(c.P, .6, 17, 2)), OCHRE); c.lay(step(1.98, 2.06, q), ARMY * .65, team=True); gaps(c, q - 2.1); glow(c, q - 1.15, 1.15, GREEN * 1.5, .5); c.col = mix(c.col, CORE, .7 * step(.8, .1, q)); c.lay(step(.16, .12, np.hypot(c.b - 1.72, c.c)), DARK)
    LID = [(6.7, 2.5), (6.86, 2.36), (6.74, 1.36), (6.95, 1.24), (7.2, .8), (7.3, 0)]
    v.on('TOXTANKS01'); v.add(lathe(LID, 16, 0), lid, low, of=['TOXTANKS01'] * 2); v.on('TOXTANKS03'); v.add(lathe(LID, 16, 0), lid, high)
    v.on('TOXTANKS00'); v.tube([(2.2, 6, 10.7), (2, 6.1, 11.3), (1.3, 5.6, 11.7), (.9, 4.6, 11.5), (.7, 4, 11.3)], .24, HOSE, 6, both=True); v.tube([(-9.6, 1.3, 15.6), (-9.3, 1.5, 16.25), (-8.8, 1.5, 16.45), (-8.4, 1.5, 16.25)], .22, HOSE, 6)

    # The lance on the roof, and the two that salvage makes of it
    def mouth(c, r): c.lay(step(r, r - .08, np.hypot(c.b, c.c)) * step(.3, .8, np.abs(c.LN[:, 0])), DARK)
    def lance(a, b, profile, marks, cols=9, **k):
        long = np.linalg.norm(V(*b) - V(*a))
        def skin(c):
            c.lay(c.all, CHROME); c.col = c.col * (.92 + .16 * step(.4, .6, cloud(c.P, .4, 3, 2)))[:, None]
            for x, w in marks: c.lay(band(x - w, x + w, c.a / long, .006), rgb(84, 82, 74))
        def hollow(c): skin(c); q = np.maximum(np.hypot(c.b, c.c), 1e-6); c.lay(np.maximum((c.LN[:, 1] * c.b + c.LN[:, 2] * c.c) / q < -.3, (c.a > long - 1) * (q < r * .78) * (c.LN[:, 0] > .5)), DARK); c.lies -= 1          # dark inside only: a neck may be thinner than the mouth
        r = profile[-1][1]; v.round([(t * long, q) for t, q in profile] + [(long, r * .8), (long - .7, r * .72), (long - .7, 0)], along(a, b), hollow, cols, w=.1, **k)
    def house(part, plan, top, inset_, set):
        v.on(part, turns=True, set=set); v.round([(0, 2.3), (.5, 2.3), (.5, 0)], put((-3.9, 0, 16.2), UP), DARK, 12, fine=.3)
        front, high = max(x for x, _ in plan), dict(plain=17.5, one=17.7, two=17.8)[set]; wide, tall = dict(plain=(.95, .95), one=(1.2, 1.12), two=(1.95, 1.08))[set]
        def skin(c):
            plaster(c); up, ahead = step(.9, .97, c.N[:, 2]), step(.5, .6, c.N[:, 0]) * (np.abs(c.N[:, 1]) < .1); c.col = c.col * (1 + .6 * ahead)[:, None]
            heads = [(front - x, y, top) for x in (1.4, 4.6) for y in (1.3, -1.3)]; runs(c, front - .6 - c.x, c.y, 3.4, .75, .7, BROWN, 61, up); runs(c, 2.3 - np.abs(c.y), c.x, 1.3, .8, .6, BROWN, 65, up); weeps(c, heads, (-1, 0, 0), 2.1, .8, BROWN, up)          # rust out of its edges and bolts
            runs(c, top - .3 - c.z, c.x + c.y * 1.3, 1.9, .5, .7, BROWN, 63, (1 - up) * (1 - ahead)); c.col = c.col * (1 - .3 * np.exp(-(c.edge / .1) ** 2) * (1 - ahead))[:, None]
            d = (np.abs(c.y / wide) ** 3 + np.abs((c.z - high) / tall) ** 3) ** (1 / 3); c.col = c.col * (1 - .35 * ahead * np.exp(-((d - 1.12) / .07) ** 2))[:, None]; c.lay(ahead * step(1.06, 1, d), DARK * .45); c.lies -= ahead; c.bare = np.maximum(c.bare, ahead)
            bolts(c, heads, .22)
        v.stack(plan, [(16.55, 0), (top, inset_)], skin, w=.1); raised(v.pieces[-1].sheets, .45, lambda n: n[:, 0] > .9)          # its bright front says from afar which way it looks
    hexa = lambda a, b, w, k: [(a, k), (a, -k), (a - (a - b) * .33, -w), (b + (a - b) * .27, -w), (b, -k), (b, k), (b + (a - b) * .27, w), (a - (a - b) * .33, w)]
    house('TURRET', hexa(-1.15, -6.75, 2.75, 1.7), 18.6, .55, 'plain')
    v.on('TURRETEL', turns=True, set='plain'); lance((-2, 0, 17.5), (6.7, 0, 17.5), [(0, .66), (.34, .66), (.36, .48), (.84, .48), (1, .8)], [(.37, .012), (.52, .012), (.65, .03), (.85, .01)]); v.tube([(-1.4, .55, 16.95), (1, .5, 16.85), (3.6, .1, 16.95)], .14, HOSE, 5)
    house('TURRETUP01', hexa(-.7, -7.3, 3.2, 2), 19.1, .6, 'one')
    v.on('TURRETEL01', turns=True, set='one'); lance((-1.6, 0, 17.7), (9.5, 0, 17.7), [(0, .9), (.36, .9), (.38, .68), (.82, .7), (1, 1.2)], [(.39, .012), (.5, .012), (.64, .03), (.83, .01)]); v.tube([(-1, .8, 17), (2, .8, 16.8), (4.8, .3, 16.95)], .17, HOSE, 5)
    house('TURRETUP02', hexa(-.4, -7.3, 3.2, 2.45), 19.1, .6, 'two')
    for s in (1, -1): v.tube([(-3.6, s * 2.6, 18.2), (-4.2, s * 4.6, 18.9), (-6, s * 5.7, 18.9), (-7.9, s * 4.8, 18.4), (-8.4, s * 2.9, 18)], .36, HOSE, 7)
    v.round([(-3.1, 0), (-3, .55), (-2.7, .72), (2.7, .72), (3, .55), (3.1, 0)], put((-8.15, 0, 17.6), LEFT), lambda c: (bone(c), c.lay(band(.55, 1, np.abs(c.a), .03) + band(2.1, 2.35, np.abs(c.a), .03), DARK * 1.6)), 12); v.box((-8.6, -6.8), (-2, 2), (16.8, 17.3), dark)
    v.on('TURRETEL02', turns=True, set='two'); lance((-1.4, 0, 17.95), (10.6, 0, 17.95), [(0, .9), (.36, .9), (.38, .7), (.82, .72), (1, 1.15)], [(.39, .012), (.5, .012), (.64, .03), (.83, .01)])
    lance((-1.9, 1.35, 17.35), (7.6, 1.35, 17.35), [(0, .55), (.38, .55), (.39, .4), (.84, .4), (1, .7)], [(.41, .014), (.6, .014)], 6, both=True)
    for x, r in ((2.5, 1), (5.4, .8)):          # clasps that hold all three
        o = [(1.35 + .52 * math.cos(a), 17.35 + .52 * math.sin(a)) for a in np.radians((-90, -35, 20))] + [(r * math.cos(a), 17.95 + r * math.sin(a)) for a in np.radians((40, 90))]; o += [(-y, z) for y, z in o[-2::-1]]
        v.add(solid([[(x + k, y, z) for y, z in o] for k in (-.22, .22)], .06), STEEL * .8, fine=.6)

    # Tall wheels behind with slanted bars, small ones in front with ribs
    def dish(c, q, way):
        main(c); c.col = c.col * 1.15; c.lay(band(.4, .74, q, .03), mix(CREAM, RUST, .5) * 1.1); c.lay(step(.16, .1, np.hypot(q - .57, ((way * 2 / np.pi + .5) % 1 - .5) * np.pi / 2 * q)), DARK); c.lay(step(.14, .1, q), DARK); c.col = c.col * (1 - .3 * np.exp(-((q - .33) / .04) ** 2))[:, None]
    dust = LUG * (.75 if hurt else 1)
    v.on('TIRE03'); tyres(v, {'TIRE03': (HUB[0], 7.5, HUB[1]), 'TIRE04': (HUB[0], -7.5, HUB[1])}, 5.25, 2.35, dish, lugs=14, slant=10, rim=.55, high=.36, long=.58, deep=.5, dust=BARS * (.8 if hurt else 1))
    v.on('TIRE01'); tyres(v, {'TIRE01': (AXLE[0], 5.1, AXLE[1]), 'TIRE02': ((AXLE[0], -5.1, AXLE[1]), turned(('x', 5))) if hurt else (AXLE[0], -5.1, AXLE[1])}, 2.65, 1.55, dish, rim=.56, high=.1, deep=.3, ribs=3, dust=dust * 1.25)
    return v

def various(hurt=False): from vehicles import finds, gla_mended, ideas_gla2, rank_finds; v = rank_finds.toxintractor(make(hurt), hurt); gla_mended.toxintractor(v); ideas_gla2.toxintractor(v, hurt); return finds.dealt(v)
