# The Ambulance: the Humvee's front on its four large tyres, behind it a high canvas roof over hoops with a red heart in a red ring in a white field, on which the nozzle turns that washes poison away.
from vehicles.service_parts import *

REPLACES, DAMAGED = 'avambulance', 'avambulance_d'
WHEELS = {'TIRE01': (10.4, 5.7, 2.9), 'TIRE02': (10.4, -5.7, 2.9), 'TIRE03': (-7.1, 5.7, 2.9), 'TIRE04': (-7.1, -5.7, 2.9)}
HOOPS = (5.25, 1.1, -2.6, -6.3, -10.75); EAVE = 10.5                   # where the hoops stand; how high the canvas begins over the doors
def crest(x): return 11.35 + .65 * np.clip((5.3 - x) / 12, 0, 1)       # the roof rises to the back

def make(hurt=False):
    main, dark, side = coat(CREAM, CREAM * 1.08, SAND), coat(OLIVE, SAND * .9, OLIVE * .85), coat(SAND * .92, SAND, OLIVE)
    v = Vehicle(main); v.look['side'] = .5; v.look['bright'] = 1.1 if hurt else .99
    if hurt: v.fires = [(8.4, 3.3, 8.2, 2.9), (-7.6, 4.9, 11.8, 3.7), (-10.9, 5.6, 9.6, 2), (-1.4, 6.7, 7.4, 2.2), (2.4, -4.9, 11.3, 2.9)]; v.holes = [(-1.9, 6.6, 6.4, .9)]          # the canvas has burnt through behind on the left, and before on the right from the windscreen that is gone; the louvre on the bonnet has burnt, and a shell has gone into a door
    tilt = {'TIRE01': ('z', 4), 'TIRE02': ('z', 6), 'TIRE03': ('x', 4), 'TIRE04': ('x', -4)}
    tyres(v, {k: put(p, turned(tilt[k])) for k, p in WHEELS.items()} if hurt else WHEELS, paint=side); wheels_lit(v, 0, 2.8, 1.6)

    v.on('CHASSIS'); plate = front(v, main, dark, hurt and dict(side=1, lamps=('lit', 'dead'), pipe='gone'))
    if hurt: bent_pipe(v, put((8.1, -5.4, 7.8)), ('x', 44), ('z', -14))
    # Below the belt the doors and the box behind them
    def lower(c):
        side(c); worn(c, seed=6); on = step(.6, .9, np.abs(c.N[:, 1])); door(c, on, .4, 5.3, 4.4, 8.4); door(c, on, -4.3, .1, 4.4, 8.4); seam(c, on, c.x + 4.9, .1); seam(c, on * (c.x < -5), c.z - 7.5, .09)
        rivets(c, [(x, s * SIDE, 7) for x in (-10.2, -9, -7.8, -6.6, -5.6) for s in (1, -1)], .2); seam(c, step(-.6, -.9, c.N[:, 0]), c.z - 7.7, .1)
        for a, b in ((.4, 5.3), (-4.3, .1)): drawn(c, on, c.x, c.z, (a, b, 4.4, 8.4), CREAM * 1.1, 7.3)
        evened(c, 1.15); c.lit = .4 * c.all; c.spared = .45
    v.hull([(-10.9, BELT), (5.7, BELT), (5.7, SILL), (-3.5, SILL), (-4.6, 6.35), (-9.3, 6.35), (-10, 5.5), (-10.9, 5.5)], SIDE, lower)
    # The cabin of steel with its panes, and behind it canvas down to the belt with a red heart on each side
    def upper(c):
        c.edge = np.where(np.abs(c.y) > 5.6, 9, c.edge); cabin(c, side, ()); ahead = step(.6, .9, c.N[:, 0]); on = step(.6, .9, np.abs(c.N[:, 1])); c.lay(on * .75, SAND * .95)
        if hurt: fallen_out(c, ahead * (c.y < 0), rounded(-c.y, c.z, (.3, 5.35, 8.75, 10.4), .35), c.y + c.z); cracks(c, ahead * step(.05, -.05, rounded(c.y, c.z, (.3, 5.35, 8.75, 10.4), .35)), c.y, c.z, ((5, 8.95, 3.6),), .09, 9)          # from the corner: a whole star of cracks looks like a little man
        for a, b in ((.75, 4.85), (-4.1, -.3)): pane(c, on, rounded(c.x, c.z, (a, b, 8.45, 10.15), .42), (c.z - 8.4) / 1.9)
        for a, b in ((.4, 5.3), (-4.3, .1)): seam(c, on, rounded(c.x, c.z, (a, b, 6, 10.4), .3) * (c.z > 8.3) + 9 * (c.z <= 8.3), .1, .7)
        for a, b in ((.75, 4.85), (-4.1, -.3)): c.lay(on * band(.05, .24, rounded(c.x, c.z, (a, b, 8.45, 10.15), .42), .05) * .8, SAND * 1.25)
        c.col = c.col * (1 + .8 * on)[:, None]; c.lit = .25 * on
    o = [(6.2, BELT), (5.55, EAVE + .25), (-4.7, EAVE + .25), (-4.7, BELT)]; v.hull(o, [wide(z) for _, z in o], upper)
    def wall(c):
        canvas(c, HOOPS); c.lay(.55 * step(.45, .6, cloud(np.c_[c.x * 1.6, c.y * 1.6, c.z * .25], .8, 86, 2)), CLOTH * .6); c.lay(step(8.45, 8.3, c.z) * .8, CLOTH * .55); c.edge = np.maximum(c.edge, 1)
        sides_ = step(.6, .9, np.abs(c.N[:, 1])); healing(c, sides_, c.x + 7.9, c.z - 9.4, 1.1, 1.36, .2, 2.5, ring=False); back = step(-.6, -.9, c.N[:, 0])
        for y in (-4.85, 4.85): pane(c, back, rounded(c.y, c.z, (y - .85, y + .85, 8.75, 10.15), .2), .2)
        seam(c, back, np.abs(c.y) - 3.35, .12)
    v.hull([(-4.6, BELT), (-4.6, EAVE + .6), (-10.75, EAVE + .7), (-10.95, BELT)], [SIDE + .04, 6.38, 6.34, SIDE + .04], wall, w=.12)

    # The roof: canvas that hangs a little between its hoops, with soft shoulders
    xs = np.unique(np.concatenate([np.linspace(a, b, 5) for a, b in zip(HOOPS[1:], HOOPS[:-1])]))[::-1]; cross_ = lambda x: [(y * s, z) for s, part in ((1, 1), (-1, -1)) for y, z in [(6.46, EAVE - .1), (6.4, EAVE + .25), (5.9, crest(x) - .25), (5.3, crest(x) - .02), (2.6, crest(x) + .06)][::part]]
    def roof_net(fine=1):                                                # fine: so many times the corners
        rows = [xs[0] + .35, *xs, xs[-1] - .25]; rows = np.interp(np.arange((len(rows) - 1) * fine + 1) / fine, np.arange(len(rows)), rows); net = np.array([[(x, y, z + sagging(x, sorted(HOOPS)) * (.3 if abs(y) > 6.3 else 1)) for y, z in cross_(x)] for x in rows])
        if hurt: net[..., 2] -= 1.1 * np.exp(-((net[..., 0] + 10.4) / 2.6) ** 2 - ((net[..., 1] - 5.6) / 2.6) ** 2)          # a corner has sunk in
        k = np.arange((net.shape[1] - 1) * fine + 1) / fine; i = np.minimum(k.astype(int), net.shape[1] - 2); return soft(net[:, i] + (net[:, i + 1] - net[:, i]) * (k - i)[:, None])
    def charred(c):
        """The canvas round the hole: a pale edge where it has curled back, brown beside it."""
        q, _ = hole(c.P); q = q + .25 * (cloud(c.P, 1, 77, 2) - .5); ring = band(.85, 1.2, q, .06) * (c.z > EAVE); c.lay(band(1.15, 1.5, q, .1) * (c.z > EAVE), BROWNED * .9); c.lay(ring, CLOTH * 1.2); c.spared = np.maximum(.9 * ring, .5 * band(1.1, 1.5, q, .1))
    def scoured(c):
        """Round the nozzle the canvas stays clean and pale, or a black nozzle stands on black soot and is gone."""
        on = step(1.15, .75, np.hypot((c.x - 3.7) / 2.9, c.y / 3.3) + .7 * (cloud(c.P, .6, 79, 2) - .5)) * (c.z > EAVE); c.lay(.8 * on, CLOTH * 1.3); c.spared = np.maximum(getattr(c, 'spared', 0), .95 * on)
    def top(c): canvas(c, HOOPS); hurt and (charred(c), scoured(c)); c.lay(step(.7, .35, c.N[:, 2]) * .45, CLOTH * .62); c.lay(np.exp(-((c.z - EAVE - .1) / .12) ** 2) * (c.x > -5), DARK * .8)
    def hole(P): d = (P - V(-8.55, 4.5, 0)) * V(1, 1, 0); return np.hypot(d[:, 0] / 2.05, d[:, 1] / 1.7) / ragged(np.arctan2(d[:, 1], d[:, 0])), np.c_[np.full(len(P), -8.55), np.full(len(P), 4.5), P[:, 2]]
    if hurt:                                                             # a hole in the canvas, and a bare hoop in it
        v.add(torn(roof_net(2), hole), top); v.box((-10.6, -5.6), (1.8, 6.3), (EAVE, EAVE + .12), lambda c: (c.lay(c.all, CHAR * .4), np.subtract(c.lies, 1, out=c.lies)), w=0, fine=.3)
        v.tube([(-8.5, 6.25, EAVE), (-8.5, 6, crest(-8.5) - .6), (-8.4, 5, crest(-8.5) - .2), (-8.5, 2, crest(-8.5) - .15)], .34, lambda c: (c.lay(c.all, rgb(150, 112, 78)), c.lay(step(.34, .5, cloud(c.P, .9, 78, 2)) * .9, IRON * 1.45), setattr(c, 'spared', .9), setattr(c, 'bare', c.all)), 6)
    else: v.add(roof_net(), top)
    for x in (HOOPS[0] + .35, HOOPS[-1] - .25):                          # closed in front and behind
        v.hull([(x - .05, EAVE - .1), (x + .05, EAVE - .1), (x + .05, crest(x) - .05), (x - .05, crest(x) - .05)], [6.4, 6.4, 5.4, 5.4], lambda c: canvas(c, HOOPS), w=0, fine=.5)
    visor(v, IVORY * .96); mirrors(v, main, (1,), 70) if hurt else mirrors(v, main)
    # The white field: a board that lies on the canvas, large enough to be read from wherever one plays
    tilt_ = np.degrees(np.arctan2(.65, 12)); board = put((-4.35, 0, crest(-4.35) + .02), turned(('y', tilt_)))
    def field(c):
        c.lay(c.all, DARK); healing(c, c.all, -c.b, c.a, 2.95, 3.3, .5)
        if not hurt: return
        c.lay(.5 * step(.46, .66, cloud(c.P * V(.5, 1, 1), .5, 88, 3)), rgb(138, 122, 92)); rag = 1.1 * (cloud(c.P, .7, 89, 3) - .5)          # the sign stays whole; the field has burnt with the roof round it
        for a, b, r, wide_, turn in ((-3.8, 3.8, 2.5, 1, 0), (3.8, -3.7, 2.2, 1, 0), (-3.7, -3.5, 1.7, .6, .5), (1.95, 2.2, .85, 2.6, .9), (-1.7, -1.5, .3, 1.5, 2)):
            x, y = (c.a - a) * np.cos(turn) + (c.b - b) * np.sin(turn), (c.b - b) * np.cos(turn) - (c.a - a) * np.sin(turn); d = np.hypot(x, y * wide_) / r + rag * (.9 if r > 1 else .55); c.lay(step(1.35, 1.02, d) * .85, BROWNED); c.lay(step(1.06, .9, d), CHAR * .8)
    v.box((-3.75, 3.75), (-3.75, 3.75), (-.12, .1), field, at=[board], w=.08, fine=1.3)
    v.round([(-.2, 1.5), (.14, 1.5), (.14, 1.05), (.06, 1), (.06, 0)], put((2.64, 0, crest(2.64) - .02), UP), lambda c: (c.lay(c.all, CLOTH * .95), c.lay(np.exp(-((np.hypot(c.b, c.c) - 1.3) / .12) ** 2) * step(.5, .2, np.abs((np.arctan2(c.b, c.c) * 9 / np.pi) % 1 - .5)) * .6, DARK), c.lay(step(1.08, 1.02, np.hypot(c.b, c.c)), DARK * .7)), 18, w=.06)          # a dull ring: a pale one is what one sees of the nozzle from where one plays
    v.round([(0, .34), (.14, .3), (.14, 0)], [put((-10.95, s * 5.9, 6.2), about('z', 180)) for s in (1, -1)], rgb(190, 40, 28), cols=8, w=0)
    v.tube([(6.12, .9, 8.75), (5.86, 2.6, 9.7)], .07, DARK, 4); v.tube([(6.12, -4.6, 8.75), (5.86, -2.9, 9.7)], .07, DARK, 4)

    v.on('BACKDOOR01')
    def door_(c):
        c.c = c.c + 8.025
        side(c); worn(c, CREAM * 1.2, seed=12); c.col = c.col * 1.9; c.lit = .25 * c.all; c.spared = .8; on = step(.5, .8, np.abs(c.LN[:, 0])); pane(c, on, rounded(c.b, c.c, (-2.4, 2.4, 8.55, 9.95), .25), .2); d = rounded(c.b, c.c, (-3.05, 3.05, 5.8, 10.3), .2); seam(c, on, d + .05, .12)
        drawn(c, on, c.b, c.c, (-3.0, 3.0, 5.8, 10.3), CREAM * 2.5, 8.2)
    M = np.eye(4)
    if hurt:                                                             # it has come open and hangs on its left hinges, black behind it; tilted in its own plane only it would sink into the wall
        M = hinged((-10.98, 3.1, 8), ('x', 3), ('z', -14)); v.on('CHASSIS'); v.box((-10.995, -10.9), (-3.05, 3.05), (5.75, 10.3), lambda c: (c.lay(c.all, CHAR * .25), setattr(c, 'bare', c.all), setattr(c, 'spared', 1), np.subtract(c.lies, 1, out=c.lies), c.rough.fill(1)), w=0, fine=.3); v.on('BACKDOOR01')
        holes_ = [(-.5, 7.2, 1.15, .95, 12), (1.55, 6.5, .8, .7, 17)]; spots = [(*(M @ V(-11.2, y, z, 1))[:3], (w + h) / 4) for y, z, w, h, _ in holes_]; whole_ = door_; door_ = lambda c: (whole_(c), blown(c, spots))
        for y, z, w, h, k in holes_: shot_through(v, M @ put((-11.2, y, z), np.stack([V(0, 1, 0), V(0, 0, -1), V(-1, 0, 0)], 1)), w, h, k, bent=.22)
    v.box((-11.2, -10.9), (-3.15, 3.15), (5.7, 10.35), door_, w=.1, at=[M])

    # In the army's colour: bumpers, the sill of the windscreen, the steps, the can at the back
    v.on('HOUSECOLOR01'); bumper(v, hurt)
    v.hull([(5.6, 8.35), (7.1, 8.2), (7.1, 8.55), (6.15, 8.85), (5.6, 8.85)], [5.4, 4.9, 4.9, 5.4, 5.4], army)
    v.box((-11.4, -10.6), (-6.9, 6.9), (4.6, 5.55), army); v.add(solid([[(x0, y0, 4.75), (x1, y1, 4.5), (x2, y1 + .5, 3.25), (x3, y0, 3.2)] for x0, x1, x2, x3, y0, y1 in ((-3.7, -3.7, -2.5, -2.5, 6.3, 6.66), (5.6, 5.6, 5.1, 5.1, 6.3, 6.66))], .08), lambda c: (army(c), hurt and eaten(c, [((3.9, 6.9, 3.9), 1.1, 51)]), evened(c, 1.7)), both=True)          # a broad plate against the sill, from wheel to wheel
    def can(c): army(c); up = step(.8, .95, c.LN[:, 2]); q = np.hypot(c.a, c.b); c.lay(up * band(.28, .46, q, .05), DARK); seam(c, step(.6, .9, 1 - np.abs(c.LN[:, 2])), np.abs(c.c) - 1.1, .09, .6)
    v.box((-.85, .85), (-1.3, 1.3), (-1.65, 1.65), can, w=.16, at=[put((-11.85, -4.9, 7.3), turned(('x', 8)) if hurt else None)])

    # The nozzle
    v.on('TURRETEL', turns=True)
    def metal(c): c.lay(c.all, rgb(8, 8, 9)); c.lay(step(.3, .1, c.edge) * .2, IRON * .6); c.bare = c.all; c.rough[:] = .95          # a bold black stroke over the windscreen, by which one knows what washes poison away
    v.box((-.95, .95), (-.78, .78), (-.55, .5), metal, at=[put((2.35, 0, 12.1))], w=.14)
    v.gun((2.5, 0, 12.1), (6.9, 0, 12.15), [(0, .56), (.5, .48), (.53, .64), (.66, .64), (.69, .46), (.82, .46), (1, .8)], metal, bore=.74, cols=12)
    return v

def various(hurt=False): from vehicles import brought; return brought.ambulance(make(hurt), hurt)
