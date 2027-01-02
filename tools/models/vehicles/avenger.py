# The Avenger: a Humvee with a flat bed, on which a turret with two lasers turns and watches the sky. The turret is a model of its own, which the game sets on the bed (avenger_laser.py); the car has the same one once more,
# hidden, for the lorry with a bomb that looks like an Avenger.
from vehicles.humvee_parts import *

REPLACES, DAMAGED = 'avavnger', 'avavnger_d'
WHEELS = {'TIRE01': (10.4, 5.85, 2.9), 'TIRE02': (10.4, -5.85, 2.9), 'TIRE03': (-9, 5.85, 2.9), 'TIRE04': (-9, -5.85, 2.9)}
SEAT, BED, FLOOR, TAIL = (-6.5, 0, 8.6), 8.5, 7.75, -12.8; DECK, HEAT, TEAL = rgb(30, 31, 31), rgb(134, 108, 79), rgb(24, 92, 108)

def laser(v, parts, seat, pitch, hurt, k=1.):
    """The turret: an armoured head like a helmet, with a wide visor that is pointed below, slots for air under it and a bow with a keel; a shoulder at each side, and the two lasers in them. parts: the names of its head, shoulders, lasers and their muzzles; seat: where its foot stands; pitch: how far it looks up, about its shoulders; k: how many faces round things have, and points."""
    main, dark = coat(IVORY, IVORY * 1.05, PALE * 1.06, .2), coat(SAND * .95, PALE, OLIVE); n = lambda cols: round(cols * k); head, shoulder, barrel, muzzle = parts; Y, Z = 4.25, 4.1; tip = turned(('x', -2.5), ('y', -1)) if hurt else None
    v.on(head, turns=True, lean=put(seat, tip)); v.round([(-.1, 4.3), (.3, 4.3), (.3, 0)], put(turn=UP), DARK, n(24), fine=.3)
    half = lambda first, *q: [first, *q, *[(x, -y, z) for x, y, z in q[::-1]]]; back, slant = V(4, 0, 3.4), unit(V(-3, 0, 2.65)); tipped = back - slant * 1.66                      # the slope of its face, and where its lower point lies
    rings = [half((5.35, 0, .25), (3.95, 2.75, .25), (2.6, 3.6, .25), (-3.2, 3.6, .25), (-4, 2.9, .25)), half(tuple(tipped), (4, 2.7, 3.4), (3, 3.2, 3.6), (-3.3, 3.05, 3.5), (-3.9, 2.4, 3.5)), half((1, 0, 6.05), (1, 2, 6.05), (.3, 2.3, 6.25), (-3.1, 2.15, 6.25), (-3.5, 1.7, 6.25))]
    def plates(c):                                                     # the two pale plates of the keel stand under the point of the visor
        main(c); worn(c, IVORY * 1.12, seed=8, stain=.45); up = step(.9, .96, c.LN[:, 2]); low = step(.5, .3, c.LN[:, 2]); bow = low * step(.5, .6, c.LN[:, 0]); d = np.abs(c.b) - 1.75 * np.clip((2.45 - c.c) / 2.2, 0, 2); c.lay(bow * step(.03, -.03, d), IVORY * 1.75); c.lay(bow * step(.1, .2, d), IVORY * 1.15); seam(c, bow, d, .1, .85); seam(c, bow, c.b, .09, .85)
        seam(c, (1 - bow) * low, c.c - 3.5, .09, .7); seam(c, up + (1 - bow) * low, c.a + .6, .1, .75)
        for x in (-2.7, .4, 1.9): c.col = c.col * (1 - .7 * low * (1 - bow) * step(.2, .12, np.hypot(c.a - x, c.c - .75)) - .7 * low * (1 - bow) * step(.2, .12, np.hypot(c.a - x, c.c - 2.9)))[:, None]
    v.add(solid(rings, .2), plates, fine=k)
    def face(c):                                                       # a plate that covers all the slope
        c.lay(c.all, IVORY * 1.14); worn(c, IVORY * 1.2, seed=15, stain=.3); x, y = c.a, c.b; low = .36 * np.abs(x)
        glass = within(x, y, [(0, 1), (2.2, 1.78), (1.98, 2.98), (-1.98, 2.98), (-2.2, 1.78)]); c.lay(step(.3, .2, glass), DARK * .8); high = np.clip((y - 1) / 2, 0, 1); c.lay(step(.02, -.05, glass), mix(TEAL * .5, TEAL * 1.5, step(.25, 1, high + .1 * np.sin(x * 2)))); c.lies -= step(.1, 0, glass); c.spared = .2 + .4 * step(.3, .2, glass)
        hurt and cracks(c, step(0, -.06, glass), x, y, ((.45, 2.15, 1.7), (-1.4, 2.4, .8)), .08)
        for w in (-1.5, -.5, .5, 1.5): c.lay(step(.04, -.04, rounded(x - w, y - low, (-.22, .22, -.34, .6), .2)), DARK * .7)
        for w in (-1.5, 1.5): c.lay(step(.2, .12, np.hypot(x - w, y - 3.58)), DARK)
    M = put(back, np.stack([V(0, 1, 0), slant, np.cross(V(0, 1, 0), slant)], 1)); v.stack([(-1.9, 3.85), (-2.6, .1), (0, -1.5), (2.6, .1), (1.9, 3.85)], [(-.1, 0), (.13, 0), (.2, .1)], face, at=M, w=.05, fine=1.3 * k)
    louvre(v, main, put((-1.95, 0, 6.14 if hurt else 6.24)), 1.05, 1.6, IVORY, 1 if hurt else 0, (-.55, 0, .55), .07 if k == 1 else 0)
    def case(c):                                                       # a pressed cross on its sides
        dark(c); worn(c, IVORY, seed=6); ends = np.abs(c.LN[:, 0]) > .6; u, lo, hi = np.where(ends, c.b, c.a), np.where(ends, c.b.min(), c.a.min()), np.where(ends, c.b.max(), c.a.max()); q, w = (u - lo) / (hi - lo) * 2 - 1, (c.c - .25) / (min(c.c.max(), 3.9) - .25) * 2 - 1
        c.lay(step(.5, .3, np.abs(c.LN[:, 2])) * step(.24, .12, np.minimum(np.abs(q - w), np.abs(q + w)) + 9 * (np.maximum(np.abs(q), np.abs(w)) > .88)) * .8, IVORY)
    if not hurt or k < 1: v.stack([(-3.7, -1.15), (-3.7, 1.15), (-5.3, 1.15), (-5.3, -1.15)], [(.25, 0), (3.9, 0), (4.8, .25)], case)
    else:                                                              # the box on its back has burst: a black inside, and its walls bent outwards
        def rag(c): case(c); torn = c.c - c.c.max() + 1.9 + .9 * (cloud(c.P, .9, 31, 2) - .5); sooty(c, step(-.5, .7, torn) * .95, CHAR * 1.2); c.lay(band(.72, 1.02, torn, .1) * .6, NAKED)
        v.box((-5.2, -3.7), (-1.05, 1.05), (.25, 2.3), lambda c: (c.lay(c.all, CHAR), np.subtract(c.lies, 1, out=c.lies)), w=.03, fine=.5)
        for a, b, at in (((-.1, .08), (-1.15, .6, 1.15), put((-5.12, 0, 0), turned(('y', -3)))), ((-.1, .08), (-.85, .2, .8), put((-4.5, 1.1, 0), turned(('z', 90), ('x', -9)))), ((-.1, .08), (-.8, -.5, .85), put((-4.5, -1.1, 0), turned(('z', 90), ('x', 15))))):
            v.hull([(b[0], .25), (b[2], .25), (b[2], 3.3), (b[1], 4.7), ((b[0] + b[1]) / 2, 2.9), (b[0], 4)], a, rag, at=at @ put(turn=turned(('z', 90))), w=.04)
    v.box((-.9, 1.7), (-4.7, -3.7), (.25, 1.9), case); v.round([(-3.05, 1), (3.05, 1)], put((-.6, 0, Z), LEFT), DARK, n(12), fine=.4)                        # the axle of both shoulders

    look = put(seat, tip) @ put((-.6, 0, Z), about('y', -pitch)) @ put((.6, 0, -Z)); bent = put((-.6, -Y, Z), turned(('y', 9), ('z', 4))) @ put((.6, Y, -Z))
    both = lambda x: [put((x, Y, Z)), (bent if hurt else np.eye(4)) @ put((x, -Y, Z))]
    hub = put(seat) @ put((-.6, 0, Z)); up = [hub @ put(turn=about('y', pitch - q)) @ np.linalg.inv(hub) for q in (0, 45, 85)]          # so it looks up when it fires
    v.on(shoulder, turns=True, lean=look, poses=up)
    def bracket(c):                                                    # open to the head; what one sees of it from where one plays is its front rim and its back, which are the brightest of the army's colour
        army(c); c.col = c.col * 1.3; c.lay((np.abs(c.LN[:, 0]) < .6) * band(-.75, -.35, c.a, .04) * (c.b > -1) * .9, DARK * .6); c.bare = c.all * .8
    shell = [(-1.25, 1.74), (.55, 1.74), (1.36, .85), (1.36, -.85), (.55, -1.74), (-1.25, -1.74), (-1.25, -1.14), (.3, -1.14), (.88, -.55), (.88, .55), (.3, 1.14), (-1.25, 1.14)]
    for M, side in zip(both(-.6), (1, -1)): M = M @ np.diag([1., side, 1, 1]); v.add(raised(solid([[(x, b, c) for b, c in shell] for x in (-1.4, .95)], .07), .35, look @ M), bracket, M, fine=k)
    v.on(barrel, turns=True, lean=look, poses=up)
    def pack(c): c.lay(c.all, HEAT); c.col = c.col * (.62 + .38 * step(-.5, .3, np.sin(c.a * 9.5)))[:, None]; c.lay(step(-3.3, -3.5, c.a) * step(.72, .66, np.hypot(c.b, c.c)), DARK); c.lies -= .5
    v.round([(-3.5, 0), (-3.4, .75), (-3.6, .8), (-3.6, 1.05), (-.95, 1.05), (-.5, .86), (1.3, .86)], both(-.6), pack, n(14), fine=k)
    def arm(c):                                                        # plain grey tubes, each step a slope and not an edge that shines
        c.lay(c.all, camo(c, IRON, IRON * 1.12, IRON * .8, .5, 17)); c.lay(.5 * step(.45, .62, cloud(c.P, .7, 18, 2)), EARTH * .9); [c.lay(band(a, b, c.a, .03) * .75, DARK) for a, b in ((.9, 1.12), (2.5, 2.66), (3.95, 4.1))]; c.bare = c.all
    v.round([(.9, .98), (2.1, .98), (2.7, .76), (3.9, .76), (4.25, .88), (4.7, .88), (5, .74), (5.4, .74)], both(-.6), arm, n(16), w=0, fine=k)
    v.on(muzzle, turns=True, lean=look, poses=up)
    def eye(c):
        army(c); q = np.hypot(c.b, c.c); way = np.arctan2(c.b, c.c) * 2 / np.pi; side = step(.5, .2, np.abs(c.LN[:, 0]))
        for a in (6.3, 7.5): c.lay(side * step(.04, -.04, rounded(c.a, ((way + .5) % 1 - .5) * np.pi / 2 * q, (a - .36, a + .36, -.24, .24), .12)), DARK)
        end = step(8.2, 8.3, c.a) + step(.5, .4, q); c.lay(end * step(.52, .46, q), DARK); c.lay(step(.4, .3, q), TEAL * 1.3, .15); c.lies -= 1
    v.round([(5.2, .5), (5.2, .9), (5.5, .97), (7.7, .84), (8.9, .68), (8.9, .5), (8.45, .42), (8.45, 0)], both(-.6), eye, n(16), w=.08, fine=k)
    v.on(barrel, turns=True, lean=look, poses=up); return both(-.6)          # where its two lasers lie, for what else belongs onto them

def make(hurt=False):
    main, dark, side, top = coat(CREAM, CREAM * 1.08, SAND), coat(OLIVE, SAND * .9, OLIVE * .85), coat(SAND * .92, SAND, OLIVE), coat(COOL * .68, COOL * .78, COOL * .56)
    v = Vehicle(main, ring=SEAT[:2]); v.look['side'] = .5; v.look['bright'] = 1.18 if hurt else 1.14; car = 'CHASSIS' if hurt else 'CHASSIS01'; PLATE = (-4.9, -.9, 4.6, 7.5)
    if hurt: v.fires = [(8.2, 3.2, 8.2, 2.8), (11, 2.2, 7.8, 1.3), (1.6, 3.4, 10.9, 4), (2.6, -6.6, 7.4, 3), (-2.9, 6.6, 6.6, 3.2), (-11.5, -6.5, 7.5, 3), (-6.3, 1.9, 14.7, 2.8), (-11, 0, 13.4, 1.6)]; v.holes = [(1.9, 3.2, 10.95, .9)]
    tilt = {'TIRE01': ('x', 4), 'TIRE02': ('z', 5), 'TIRE03': ('z', -4), 'TIRE04': ('x', -4)}
    tyres(v, {k: put(p, turned(tilt[k])) for k, p in WHEELS.items()} if hurt else WHEELS, paint=side)

    v.on(car); front(v, main, dark, hurt and dict(side=1, lamps=('cracked', 'lit'), pipe='burnt')); mirrors(v, main, (-1,), 60) if hurt else mirrors(v, main)
    v.hull([(TAIL + .6, 5.9), (TAIL + .6, 4.2), (-10.5, 3.5), (-8, 3.5), (-8, 5.9)], 4.2, UNDER, fine=.5)
    # The cabin with one door on each side, and behind it the bed: a dark tub with dark walls
    def lower(c):
        side(c); worn(c, seed=6); on = step(.6, .9, np.abs(c.N[:, 1])); door(c, on, .4, 5.3, 4.4, 8.4); d = rounded(c.x, c.z, PLATE, .5); seam(c, on, d, .1, .7); c.col = c.col * (1 + .05 * on * step(.05, -.1, d))[:, None]
        if hurt: gone = on * (c.N[:, 1] > 0); c.lay(gone * step(.05, -.05, d), CHAR); c.lay(gone * step(-.1, -.2, d) * step(.16, .08, np.minimum(np.abs(c.z - 6.1), np.abs(c.x + 2.9))), STEEL * .55); c.lay(gone * band(0, .2, d, .05) * step(.45, .55, cloud(c.P, .7, 19, 2)), NAKED); c.lies -= gone * step(.1, 0, d)          # the plate has gone that closed this hole: one sees the frame inside
        seam(c, step(-.6, -.9, c.N[:, 0]), np.abs(c.y) - 3); c.lay(step(.6, .9, c.N[:, 2]) * step(0, -.2, c.x), DECK)
    v.hull([(TAIL, FLOOR), (-.1, FLOOR), (-.1, BELT), (5.7, BELT), (5.7, SILL), (-5.3, SILL), (-6.4, 6.35), (-11.2, 6.35), (-11.9, 5.5), (TAIL, 5.5)], SIDE, lower)
    def wall(c): side(c); worn(c, seed=6); out = step(.6, .9, np.maximum(np.abs(c.N[:, 1]) * np.sign(c.N[:, 1] * c.y), -c.N[:, 0])); c.lay(1 - out, mix(np.broadcast_to(DECK, c.col.shape), DECK * 1.5, np.exp(-(c.edge / .2) ** 2))); rivets(c, [(x, s * SIDE, 8.1) for x in (-12.2, -10.6, -9, -7.4, -5.8, -4.2, -2.6) for s in (1, -1)], .2)
    v.box((TAIL, -.1), (5.85, SIDE), (FLOOR - .1, BED), wall, both=True, w=.1); v.box((TAIL, TAIL + .6), (-5.9, 5.9), (FLOOR - .1, BED), wall, w=.1)
    def upper(c):
        cabin(c, top, ((.75, 4.85),), hurt); on = step(.6, .9, np.abs(c.N[:, 1])); c.lay(on * .7, SAND * .95); pane(c, on, rounded(c.x, c.z, (.75, 4.85, 8.45, 10.35), .42), (c.z - 8.4) / 1.9); seam(c, on, rounded(c.x, c.z, (.4, 5.3, 6, 10.55), .3) * (c.z > 8.3) + 9 * (c.z <= 8.3), .1, .7); pane(c, step(-.6, -.9, c.N[:, 0]), rounded(c.y, c.z, (-2.4, 2.4, 9, 10.2), .3), (c.z - 9) / 1.3); seam(c, step(.6, .8, c.N[:, 2]), rounded(c.x, c.y, (.3, 5.4, -5.5, 5.5), .1), .15)
    o = [(6.2, BELT), (5.6, ROOF), (.1, ROOF), (-.1, BELT)]; v.hull(o, [wide(z) for _, z in o], upper)
    v.box((.4, 5.3), (-5.4, 5.4), (ROOF - .1, ROOF + .23), lambda c: lid(c, top, COOL * .95), top=.2); visor(v, COOL)
    def floor(c): c.lay(c.all, camo(c, DECK, DECK * 1.35, DECK * .8, .3, 5, .8)); [line(c, step(.8, .9, c.N[:, 2]), c.x - x) for x in (-10.4, -2.6)]; line(c, step(.8, .9, c.N[:, 2]), np.abs(c.y) - 5)
    v.box((TAIL + .5, -.3), (-5.9, 5.9), (FLOOR - .2, FLOOR + .05), floor, w=.08); v.round([(0, 4.6), (.75, 4.45), (.75, 0)], put((SEAT[0], 0, FLOOR), UP), DARK, 20, fine=.3)
    def torn(c): side(c); worn(c, rub=1); seam(c, 1, c.edge - .4, .1, .6); c.spared = .75
    if hurt: v.hull([(PLATE[0], PLATE[2]), (PLATE[1], PLATE[2]), (PLATE[1], PLATE[3]), (PLATE[0], PLATE[3])], (SIDE + .02, SIDE + .2), torn, at=hinged((PLATE[1] - .2, SIDE, PLATE[3] - .2), ('y', -24), ('x', 10)))          # it hangs on its upper corner in front and leans against the step
    v.box((-1.7, -.35), (4.3, 5.8), (FLOOR, BED + .5), dark, both=True, fine=.8)
    v.round([(0, .34), (.14, .3), (.14, 0)], [put((TAIL - .03, s * 6.25, 7.9), about('z', 180)) for s in (1, -1)], rgb(150, 50, 36), cols=8 - 2 * hurt, w=0)
    if not hurt: v.tube([(6.12, .9, 8.75), (5.86, 2.6, 9.7)], .07, DARK, 4); v.tube([(6.12, -4.6, 8.75), (5.86, -2.9, 9.7)], .07, DARK, 4)
    with v.aerial(): v.tube([(-.5, 6.05, 8.4), (-.55, 6.05, 10.1), (-.7, 6.05, 11.9), (-.9, 6.05, 13.6)], [.13, .1, .07, .05], DARK, 3)

    # In the army's colour: bumpers, steps, plates at its tail, and the foot of the lamp that marks the target
    v.on('HOUSECOLOR01')
    bumper(v, hurt)
    v.box((TAIL - .1, -12.2), (-6.7, 6.7), (4.7, 5.5), army); v.hull([(TAIL - .1, 5.7), (TAIL - .1, 8.3), (TAIL + .05, BED + .14), (-11.3, BED + .14), (-11.4, 8), (-12.5, 5.7)], (3.1, 6.45), army, both=True); v.hull([(-2.9, 3.5), (5.2, 3.5), (5.2, 4.05), (-2.9, 4.05)], (6.3, 7.25), army, both=True)
    lamp = put((3.9, .15, 12.2)); v.round([(-1.4, 1.75), (-.8, 1.7), (-.1, 1.35), (.7, 1.1), (1.15, .6), (1.15, 0)], put((3.9, .15, 12.2), UP), army, 12)
    v.on('BARREL02'); v.round([(-1.7, .3), (-1.7, .55), (3.7, .5), (3.75, .36), (4.6, .36)], lamp, lambda c: c.lay(c.all, PALE * 1.05), 8, w=.08)
    v.on('HOUSECOLOR02'); v.gun((7.4, .15, 12.2), (9.65, .15, 12.2), [(0, .34), (.03, .52), (1, .42)], pierced((.75, 1.5)), cols=8)
    v.on('LASER01'); v.round([(0, .5), (.22, .45), (.4, 0)], [put((2.8, s * 4.9, 10.85), UP) for s in (1, -1)], DARK, 8 - 2 * hurt, w=0)

    laser(v, ('TURRET01', *(('HOUSECOLOR02_TU', 'BARREL') if hurt else ('HOUSECOLOR04', 'BARREL01')), 'HOUSECOLOR03'), SEAT, 45, hurt, .36)
    return v

def various(hurt=False): from vehicles import brought, rank_finds; return brought.avenger(rank_finds.avenger(make(hurt), hurt), hurt)
