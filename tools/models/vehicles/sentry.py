# The Sentry drone: a low robot on two short tracks, on it a turning plate with two armoured cheeks, between them a wide head with one large eye, behind a curved radar that looks about. The gun below the head comes with an upgrade.
from vehicles.service_parts import *

REPLACES, DAMAGED = 'avsentry', 'avsentry_d'
BONE, KHAKI, STEELY = rgb(222, 211, 184), rgb(136, 125, 86), rgb(212, 212, 214)        # the turret, the housings over the tracks, the gun
ASH = V(.68, .65, .62)                                                                  # what a fire leaves of a colour
ROAD = [(5.15 - 1.9 * i, 1.28) for i in range(6)]; ROUND = [(6.5, 2.75, .85), (-4.95, 1.75, .8), (-3.7, 2.95, .65)]
PLATE = [(2.3, 2.3), (1.4, 4.3), (-5.2, 4.3), (-7, 2.6), (-10.5, 2.45), (-11.1, 1.6), (-11.1, -1.6), (-10.5, -2.45), (-7, -2.6), (-5.2, -4.3), (1.4, -4.3), (2.3, -2.3)]
TURRET = (-2.56, 0); I = np.eye(4)
OTHERS = {'CHASSIS': 'CHASSIS02', 'HOUSECOLOR03': 'HOUSECOLOR01', 'OBJECT01': 'OBJECT04'}          # how the game calls the parts of the dead one

def make(hurt=False, wreck=False):
    """wreck: what is left of it when it is dead: it lies on the side whose track it has thrown, the plate has slid off its ring, the radar lies behind it on the ground."""
    k = ASH if wreck else 1; main, khaki = coat(BONE * k, BONE * 1.1 * k, BONE * .84 * k), coat(KHAKI * k, KHAKI * 1.2 * k, KHAKI * .78 * k); pale = .7 if wreck else 1
    v = Vehicle(main, ring=TURRET); v.look['side'] = .5; v.look['rim'] = .1; v.look['bright'] = .91 if hurt else 1.1 if wreck else .93; v.look['track'] = rgb(128, 110, 80); v.look.update(pitch=.82, links=8); hull = plate_ = gun = radar = I
    if hurt: v.fires = [(-3.4, 4.4, 5, 3.4), (5.4, -4.4, 4.8, 2.6), (-3.2, 1.6, 12.6, 2.8), (-8, -1.6, 6, 2.6), (1.4, .5, 9.6, 2.5)]; v.holes = [(.7, -3.4, 5.9, .7)]; plate_ = put((0, 0, .22), turned(('x', -1.2), ('y', -.8))); gun = plate_; radar = plate_ @ put((-.1, .7, .5)) @ hinged((-10.4, 0, 6.6), ('y', 4), ('x', -11), ('z', 9))          # askew, but so little that one still sees its face from every side
    if wreck:
        v.fires = [(-2, -1, 6, 4.6), (4.6, 2, 4, 2.8), (-9, .6, 7, 2.6)]; v.holes = []; hull = put((0, 0, .6)) @ hinged((0, 6, 0), ('x', 11)); plate_ = hull @ put((-1.9, -.9, .1)) @ hinged((-2.56, 0, 5.2), ('y', 11), ('z', -7)); gun = plate_ @ hinged((-3, 0, 9), ('y', 7)); radar = put((-12, 5.6, .75), turned(('y', -80), ('x', 5), ('z', 40))) @ put((10.1, 0, -7.7))
    def on(part, **a): v.on(OTHERS.get(part, part) if wreck else part, **a)

    # What it goes on
    on('CHASSIS', lean=hull); v.without += ['WHEELSL09', 'OBJECT01'] if wreck else ['WHEELSL01', 'WHEELSR01']
    def disc(c, q): dished(rgb(196, 168, 126) * 1.5 * k, rgb(150, 104, 74) * 1.3 * k)(c, q); c.spared = 0 if wreck else .6
    belt_ = [(x, z, 1.02) for x, z in ROAD] + ROUND
    if wreck:                                                            # the left track has burnt on its wheels, the right one lies stretched out behind
        discs(v, belt_[:7], None, 5.9, disc, both=False); v.without += ['TREADSL10']; p = belt(belt_); out = np.array([q + unit(q - p.mean(0)) * .3 for q in p])
        def iron(c): bar = band(.3, .72, np.where(np.abs(c.LN[:, 2]) > .6, c.a, c.c) / 1.4 % 1, .07) * step(.6, .9, 1 - np.abs(c.LN[:, 1])); c.lay(c.all, DARK * .45); c.lay(bar * .8, rgb(120, 92, 62) * .8); c.rough[:] = .9
        p, out = (np.r_[q, q[:1]] for q in (p, out)); ring = lambda q, y: np.c_[q[:, 0], np.full(len(q), y), q[:, 1]]; away = np.c_[out - p, p[:, 0] * 0][:, [0, 2, 1]] / .3; flat = np.broadcast_to(V(0, 1., 0), away.shape)
        for a, b, n in ((ring(out, 2.85), ring(out, 6), away), (ring(p, 6), ring(out, 6), flat), (ring(p, 2.85), ring(p, 6), -away)): v.add([grid(np.stack([a, b], 1), np.stack([n, n], 1))], iron)
        v.add(solid([ring(p[:-1], y) for y in (2.9, 3.1)], 0), DARK * .6, fine=.3); on('CHASSIS'); x = np.linspace(0, 1, 9); top = np.stack([-3.4 - 11.2 * x, -5.6 - 1.1 * np.sin(x * 2.6), .34 + .5 * np.exp(-((x - .3) / .1) ** 2) + 1.3 * np.maximum(x - .86, 0) * 6], -1)
        strip = np.stack([top + V(0, s * 1.5, 0) for s in (1, -1)], 1); v.add([grid(strip, np.broadcast_to(V(0, 0, 1.), strip.shape)), grid(strip - V(0, 0, .34), np.broadcast_to(V(0, 0, -1.), strip.shape))], iron, fine=.8); v.add([grid(np.stack([top + V(0, s, h) for h in (0, -.34)], 1), np.broadcast_to(V(0, np.sign(s), 0), (9, 2, 3))) for s in (1.5, -1.5)], DARK * .6, fine=.5); on('CHASSIS', lean=hull)
    else: running(v, ('TREADSL01', 'TREADSR01'), belt_[:7], None, (2.85, 6.2), disc, thick=.26, lip=.34, unseen=ROUND[1:]); v.round([(-.3, .36), (0, .36), (0, 0)], [put((x, 5.95, 2.75), LEFT) for x in (4.1, 1.3, -1.5)], lambda c: (c.lay(c.all, rgb(150, 112, 78) * 1.6), c.lay(step(.2, .15, np.hypot(c.b, c.c)), DARK)), 8, w=0, both=True)
    # The housings over the tracks, which one sees run before and behind them, and the body between with its slots in front
    def housing(c):
        khaki(c); worn(c, KHAKI * 1.6 * k, .6, .35, 7, .26); up = step(.6, .9, c.N[:, 2]); [seam(c, up, c.a - x, .1) for x in (-3.3, 3.6)]; rivets(c, [(x, s * y, 4.78) for x in (-2, 4.1, 6.4) for y in (3.2, 5.8) for s in (1, -1)], .22)
    v.hull([(7.0, 4.15), (6.75, 4.78), (-3.9, 4.78), (-4.35, 4.3), (-4.3, 4.0), (6.7, 4.0)], (2.55, 6.4), housing, both=True)
    def body(c):
        main(c); worn(c, BONE * 1.2 * k, .6, .4, 9); ahead = step(.5, .8, c.LN[:, 0]); c.col = c.col * (1 + .3 * ahead)[:, None]
        for i in range(3): c.lay(ahead * step(.04, -.04, rounded(c.b, c.c, (-1.75, 1.75, 2.6 + i * .6, 2.94 + i * .6), .12)), DARK * .4)
        up = step(.6, .9, c.N[:, 2]); c.lay(up * step(.04, -.04, rounded(c.a, np.abs(c.b), (4.9, 6, .5, 1.7), .1)) * .9, DARK * .6); seam(c, up, c.a - 4.3, .09)
    v.hull([(-5.6, 2.3), (-5.6, 4.9), (4.6, 4.95), (6.5, 4.5), (6.85, 4.2), (6.75, 2.5), (6.2, 2.1)], 2.42, body)
    v.hull([(-6.7, 2.5), (-5.9, 4.7), (-5.5, 4.8), (-5.5, 2.3)], 2.2, lambda c: (khaki(c), c.lay(step(-.5, -.8, c.LN[:, 0]) * band(.3, .75, c.c / .62 % 1, .08) * step(.2, .3, c.edge), DARK * .5)))
    # Two small grey lamps in cones: the large one is its face, and no other may shine beside it
    def hood(c): main(c); c.col = c.col * .82; worn(c, BONE * 1.05 * k, .5, .2); c.lay(step(.4, .46, c.a), DARK * .5)
    for s in (1, -1):
        M = put((6.0, s * 4.65, 5.3), turned(('y', -12), ('z', -14 if hurt and s < 0 else 0)))
        v.round([(-.85, 0), (-.8, .24), (-.1, .58), (.46, .7), (.46, 0)], M, hood, 12, w=.05)
        def glass(c, s=s):
            q = np.hypot(c.b, c.c); c.bare, c.spared = c.all, c.all; c.lies -= 1
            if not (hurt or wreck): c.lay(c.all, rgb(150, 150, 146)); c.lay(step(.2, .5, q) * .5, rgb(96, 96, 94)); c.rough[:] = .7; return
            c.lay(c.all, rgb(150, 148, 138) if s > 0 and not wreck else rgb(66, 64, 60)); c.lay(step(.3, .56, q) * .3, DARK); cracks(c, c.all, c.b, c.c, ((.12 * s, -.1, .65),), .05, 6)          # both dim and cracked: one white ball beside a black one is a pop eye
            c.col = np.minimum(c.col, .72 if s > 0 else .5); c.rough[:] = .95
        v.round([(0, .58), (.07, .5), (.12, 0)], M @ put((.44, 0, 0)), glass, 12, w=0)

    # In the army's colour: a broad saddle over each track
    on('HOUSECOLOR02', lean=hull)
    def saddle(c):
        army(c); hurt and eaten(c, [((3.2, -5.6, 4.98), 1.05, 91), ((3.1, 6.1, 4.98), 1.1, 93)]); up = step(.6, .9, c.N[:, 2]); seam(c, up, np.abs(c.a - 1.2) - 1.6, .07, .5)
        for y in (3.35, 4.1): c.lay(up * step(.04, -.04, rounded(c.a, np.abs(c.b), (.2, 2.2, y, y + .34), .1)), DARK * .9)
    v.add(solid([[(x, y, z) for y, z in ((2.7, 4.6), (2.7, 4.98), (6.3, 4.98), (6.5, 4.75), (6.5, 3.95), (6.2, 3.95))] for x in (-.85, 3.25)], .08), saddle, both=not wreck)

    # The turret: a plate on a dark ring, cheeks with a star, two posts, the head between them
    on('TURRET01', turns=True, lean=hull if wreck else plate_); v.round([(0, 2.1), (.9, 2.1), (.9, 0)], put((*TURRET, 4.5), UP), DARK, 18, fine=.3); on('TURRET01', turns=True, lean=plate_)
    def plate(c):
        main(c); rusty(c, (), .5, 5); up = c.LN[:, 2] > .97; worn(c, BONE * 1.2 * k, .45, .15, 6); c.lay(1. - up, KHAKI * 1.12 * k); c.lay((1. - up) * np.exp(-(c.edge / .16) ** 2) * .5, KHAKI * 1.7 * k)
        well = up * step(.06, -.06, rounded(c.a, c.b, (-4.6, 2.6, -1.25, 1.25), .2)); c.lay(well, DARK * .7); c.lies -= well * .5
        for a, b in ((-4.6, -3.4), (-3, -1.8), (-1.4, -.2)): c.lay(up * step(.04, -.04, rounded(c.a, np.abs(c.b), (a, b, 1.75, 2.1), .08)), DARK * .8)
        seam(c, 1. * up, np.where(np.abs(c.b) < 2.6, c.a + 6.5, 9), .09)
    v.stack(PLATE, [(5.0, .35), (5.25, 0), (5.72, .28), (5.84, .42)], plate, w=.07)
    bent = hinged((-2.2, -3.9, 5.9), ('x', 9), ('z', -3)) if hurt else hinged((-2.2, -3.9, 5.9), ('x', 26)) if wreck else I
    def cheek(c): main(c); c.col = c.col * np.where(np.abs(c.LN[:, 2]) < .6, 1.3, 1)[:, None]; rusty(c, (), .45, 12); worn(c, BONE * 1.3 * k, .8, .1, 11); c.lay(step(.45, .35, c.edge) * step(.6, .9, np.abs(c.LN[:, 1])) * .55, KHAKI * 1.35 * k)
    for s in (1, -1):
        M = bent if s < 0 else I; v.add(solid([[(a, s * y, z) for a, z in o] for y, o in ((4.28, [(.35, 5.8), (-.7, 9.05), (-3.9, 9.05), (-4.85, 5.8)]), (3.55, [(.2, 5.8), (-.75, 9.1), (-3.85, 9.1), (-4.7, 5.8)]))], .1), cheek, at=M)
        badge(v, M @ put((-2.25, s * 4.31, 7.35), np.stack([V(-s, 0, 0), V(0, 0, 1), V(0, s, 0)], 1)), 2.35, 2.3, .6)
    def post(c): main(c); c.col = c.col * 1.1; worn(c, BONE * 1.25 * k, .7, .2, 13); c.lay(step(.6, .9, np.abs(c.LN[:, 0])) * step(.04, -.04, rounded(np.abs(c.b), c.c, (2.99, 3.36, 8.9, 11.6), .05)), DARK * .6)
    for s in (1, -1): v.hull([(-3.3, 5.9), (-1.0, 5.9), *([(-1.0, 9.3), (-1.7, 9.9), (-2.1, 9.5), (-3.3, 10.3)] if wreck else [(-1.0, 11.7), (-1.7, 12.45), (-2.5, 12.45), (-3.3, 11.7)])], tuple(sorted((s * 2.85, s * 3.5))), post, at=hinged((-2.2, 2.9, 6), ('x', -11)) if wreck and s > 0 else None)
    # The head: wide and flat, its eye in a dark rim, a round vent behind
    HEAD = (hinged((-2.15, 0, 11.9), ('y', 7), ('x', -5)) if hurt else put((.9, -.5, -2.6)) @ hinged((-2.15, 0, 11.9), ('y', 24), ('x', 13)) if wreck else I) @ put((0, 0, 11.95))
    def oval(x, y, z, n=20, p=2.6): a = np.linspace(0, 2 * np.pi, n, endpoint=False); f = lambda q: np.sign(q) * np.abs(q) ** (2 / p); return np.stack([np.full(n, x), y * f(np.cos(a)), z * f(np.sin(a))], -1)
    def skull(c): main(c); worn(c, BONE * 1.2 * k, .5, .5, 17, runs=(.8, .6, 1)); [seam(c, 1., c.a - x, .08, .6) for x in (-2.9, -.35)]; c.lay(step(-.05, .1, c.a) * .75, BONE * 1.25 * k)
    v.add(soft([oval(*q) for q in ((-3.85, 1.5, .7), (-3.75, 1.75, .85), (-3.1, 2.35, 1.2), (-2, 2.66, 1.33), (-.6, 2.72, 1.35), (.45, 2.7, 1.34), (.62, 2.66, 1.3), (.62, 2.52, 1.19), (.44, 2.5, 1.17))], True), skull, at=HEAD)
    v.add(soft([oval(-3.8, 1.75, .85), oval(-3.84, .9, .42), oval(-3.84, .02, .01)], True), lambda c: (main(c), c.lay(step(.62, .56, np.hypot(c.b * .8, c.c)), DARK * .5), c.lay(step(.4, .34, np.hypot(c.b * .8, c.c)), BONE * k)), at=HEAD)
    def eye_(c):          # white to its edge, in a thin dark frame, without shade, before the rim of the head and leaning back, or the sun leaves half of it in shadow: it is the drone's face, and its beam comes out of it
        q = (np.abs(c.b / 2.5) ** 2.6 + np.abs(c.c / 1.17) ** 2.6) ** (1 / 2.6); c.lay(c.all, DARK * .9 if wreck else mix(np.broadcast_to(V(1.3, 1.3, 1.32), c.col.shape), V(.74, .75, .81), step(.4, 1, q)) * (.74 if hurt else 1)); c.lay(step(.93, .97, q), DARK * .4); c.bare, c.spared, c.lit = c.all, .95, c.all; c.rough[:] = .5; c.lies -= 1
        if hurt and not wreck: c.lay(.55 * step(.42, .66, cloud(c.P * V(1, .6, 1), .7, 61, 2)) * step(.97, .93, q), rgb(84, 82, 80))
        if hurt or wreck: cracks(c, c.all, c.b, c.c, ((-.9, .2, 1.9),), .09)
    lean = .22 if hurt else .09; pane_ = lambda x, y, z: oval(x, y, z) - V(lean, 0, 0) * oval(0, 0, z)[:, 2:]
    v.add(soft([pane_(.5, 2.52, 1.19), pane_(.7, 2.44, 1.13)], True), DARK * .4, at=HEAD, fine=.5); v.add([face(pane_(.7, 2.44, 1.13), unit(V(1, 0, lean)))], eye_, at=HEAD, fine=1.2)

    # In the army's colour: the lid of the engine on the back of the plate, and the hose from there to the head
    on('HOUSECOLOR01', turns=True, lean=plate_)
    def engine(c): army(c); hurt and eaten(c, [((-7.2, -2, 6.3), .8, 95)]); up = step(.8, .95, c.LN[:, 2]); [c.lay(up * step(.04, -.04, rounded(c.a, c.b, (x, x + .42, -1.35, 1.35), .15)), DARK * .9) for x in (-9.9, -9.15, -8.4)]; seam(c, up, c.a + 7.5, .08, .6)
    v.stack([(-6.55, 2.2), (-10.3, 2.1), (-10.75, 1.5), (-10.75, -1.5), (-10.3, -2.1), (-6.55, -2.2)], [(5.75, 0), (6.15, .05), (6.3, .2)], engine, w=.08)
    v.tube([(-3.3, -1.5, 11.6), (-4.5, -1.9, 11.35), (-5.35, -2.5, 10.3), (-5.55, -3.1, 8.5), (-5.2, -3.5, 7), (-4.9, -3.6, 5.8)] if not wreck else [(-3.3, -1.5, 9.6), (-4.6, -2.2, 9.7), (-6, -3.4, 8.8), (-6.6, -4.4, 7)], .2, army, 6)
    on('HOUSECOLOR03', turns=True, lean=plate_)                            # the aerial, which sways
    v.tube([(-4.5, 3.2, 5.7), (-4.6, 3.2, 8), (-5.1, 3.2, 11.3), (-6.3, 3.2, 14.6), (-8.2, 3.2, 17.3), (-10.3, 3.2, 19.1)] if not wreck else [(-4.5, 3.2, 5.7), (-4.9, 3.2, 7.2), (-6, 3.4, 8.5), (-7.9, 3.7, 9.1), (-10.3, 4.1, 8.8), (-12.4, 4.6, 7.2)], [.3, .26, .21, .18, .15, .11], lambda c: (army(c), c.lay(c.all if wreck else step(18.2, 17.9, c.c), DARK)), 5)

    # The radar: a curved shield with slots, which looks about on its post
    on('OBJECT01', turns=not wreck, lean=radar)
    low = lambda y: 1 - .42 * np.maximum(np.abs(y) - .36, 0)               # it gets lower to both ends
    def grate(c):          # broad pale bars that one sees as a light lattice from every side
        c.lay(c.all, rgb(180, 205, 215) * (.7 if wreck else 1)); z_ = (c.c - 7.8) / low(c.b / 4.35); d = np.min([rounded(c.b, z_, (y - 1.05, y + 1.05, z - .29, z + .29), .1) for y in (-2.68, 0, 2.68) for z in (-.95, 0, .95)], 0); c.lay(step(.06, -.06, d), DARK * .6); c.rough[:] = .6; c.spared, c.bare = .6, c.all; c.lit = .8 * step(-.06, .06, d)
    way = np.linspace(-1, 1, 9); bow = lambda y, z, t: (-10.5 + 1.7 * y * y + t - .18 * z, 4.35 * y * (1 - .035 * abs(z)), 7.8 + z * low(y))
    if hurt: flat_ = bow; bow = lambda y, z, t: tuple(V(*flat_(y, z, t)) + max(-y - .35, 0) ** 1.5 * V(-1.1, .3, .7 + .2 * z))          # its right wing is bent up and back
    for t, s in ((0, 1), (-.22, -1)):                                      # a face to each side
        g = soft([[bow(y, z, t) for z in (-1.5, -.5, .5, 1.5)] for y in way])[0]; g.normal = g.normal * np.sign(g.normal[:, :1] * s); f = np.cross(g.at[g.tri[:, 1]] - g.at[g.tri[:, 0]], g.at[g.tri[:, 2]] - g.at[g.tri[:, 0]]); g.tri = np.where(((f * g.normal[g.tri].sum(1)).sum(1) < 0)[:, None], g.tri[:, ::-1], g.tri); v.add(lifted([g], .45), grate, fine=1.1)
    o = np.array([bow(y, z, 0) for y, z in [(y, 1.5) for y in way] + [(y, -1.5) for y in way[::-1]]]); v.add(soft(np.stack([o, o - V(.22, 0, 0)], 1).transpose(1, 0, 2), True), lambda c: (c.lay(c.all, rgb(198, 222, 232) * k), setattr(c, 'bare', c.all), setattr(c, 'lit', .6 * c.all)), fine=.5)
    if not wreck: v.tube([(-10.4, 0, 6.1), (-10.4, 0, 8.1)], .3, DARK, 8)

    # With the upgrade: the gun, a pierced jacket on its edge, a slim barrel, the box of cartridges below
    on('TURRETUP09', turns=True, lean=gun, extra=True)
    def blued(c, x, far):
        """Steel that has been in the fire: black at its heart, brown and blue beside it."""
        d = np.abs(c.x - x) / far + .9 * (cloud(c.P * V(.5, 1, 1), .8, 97, 3) - .5); sooty(c, step(1.1, .6, d) * .85, rgb(96, 78, 66)); sooty(c, step(.75, .3, d) * .93, CHAR * 1.5); c.rough[:] = .8; c.bare = np.maximum(c.bare, step(.9, .5, d)); c.spared = .8
    def jacket(c):
        c.lay(c.all, camo(c, STEELY * k, STEELY * 1.12 * k, STEELY * .86 * k, .3, 5, .8)); flat = np.abs(c.LN[:, 2]) * np.abs(c.LN[:, 1]) > .3
        c.lay(flat * step(.04, -.04, rounded((((c.a + 1.1) / 2.3) % 1 - .5) * 2.3, np.abs(c.b) - np.abs(c.c), (-.68, .68, -.52, .52), .3)) * band(-1.1, 5.8, c.a), DARK * .7); seam(c, 1., c.a + 2.4, .09, .7); worn(c, STEELY * 1.25 * k, .6, 0, 3); c.rough[:] = .55; hurt and blued(c, 1.6, 3.6)
    r = 1.34; v.add(solid([[(x, *q) for q in ((0, w), (w, 0), (0, -w), (-w, 0))] for x, w in ((-5.1, r * .9), (-4.9, r), (5.1, r), (5.5, r * .72))], .12), jacket, at=put((0, 0, 9.0)))
    def steel(c): c.lay(c.all, STEELY * 1.08 * k); c.lay(step(7.1, 6.9, c.x) * .3, STEELY * .6 * k); c.rough[:] = .55; hurt and blued(c, 9.9, 2.4)
    v.box((5.2, 6.6), (-.72, .72), (8.35, 9.6), steel, w=.14); v.gun((5, 0, 8.95), (10.8, 0, 8.9), [(0, .46), (1, .42)], steel, bore=0, cols=12)
    def ammo(c): c.lay(c.all, rgb(74, 74, 76)); c.lay(step(.5, .9, np.abs(c.LN[:, 1])) * step(.04, -.04, np.abs((c.a / .9) % 1 - .5) - .34) * band(-1.0, .8, c.c), rgb(120, 118, 112)); worn(c, rgb(150, 148, 140) * k, .7, .1)
    v.box((-3.4, .6), (-.85, .85), (5.7, 8.2), ammo, w=.12)
    on('HOUSECOLOR04', turns=True, lean=gun, extra=True); v.gun((9.9, 0, 8.92), (14.1, 0, 8.86), [(0, .46), (.04, .7), (.34, .7), (.37, .6), (.42, .6), (.45, .76), (.78, .76), (1, .5)], pierced((2.35, 2.95), .2, .2, 5), bore=.7, cols=12)
    return v

def various(hurt=False): from vehicles import brought, rank_finds; return brought.sentry(rank_finds.sentry(make(hurt), hurt), hurt)
