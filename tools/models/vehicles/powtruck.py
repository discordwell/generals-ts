# The truck for prisoners: a cab with a short nose, behind it a closed box of steel plates, widest in its middle under a broad hoop in the army's colour, with four barred windows on each side and a door behind; six tyres.
from vehicles.service_parts import *
from vehicles.crusader_parts import STEELBLUE

REPLACES, DAMAGED = 'avpowtruck', 'avpowtruck_d'
WHEELS = {'TIRE01': (11.5, 6.04, 2.99), 'TIRE02': (11.5, -6.04, 2.99), 'TIRE03': (-4.68, 6.5, 2.99), 'TIRE05': (-4.68, -6.5, 2.99), 'TIRE04': (-12, 6.5, 2.99), 'TIRE06': (-12, -6.5, 2.99)}
PALE_, GREY, LID = rgb(232, 230, 211), rgb(180, 181, 163), rgb(178, 194, 208)          # the box, the cab, the lid on its roof
PANES = [-.4 - i * 2.05 for i in range(4)]                                               # the middle of each barred window
def outline(x, y, wide, high):
    """How far a place is from a shield whose point lies at -y, as `shield` of air.py, which this file cannot take from there: to import it changes the toolbox."""
    q = np.array([(0, -.5), (.3, -.27), (.47, .02), (.5, .5), (-.5, .5), (-.47, .02), (-.3, -.27)]) * (wide, high); d = np.roll(q, -1, 0) - q; n = unit(np.c_[d[:, 1], -d[:, 0]]); return np.max([(x - a[0]) * m[0] + (y - a[1]) * m[1] for a, m in zip(q, n)], 0)

def section(x, flat, wide, top, edge, low=8.5): return [(x, y, z) for y, z in ((flat, top), (wide, edge), (wide, low), (-wide, low), (-wide, edge), (-flat, top))]

def make(hurt=False):
    main, cab, dark = coat(PALE_, PALE_ * 1.06, PALE_ * .86), coat(GREY, GREY * 1.14, GREY * .84), coat(OLIVE, OLIVE * 1.15, OLIVE * .84)
    v = Vehicle(main); v.look['side'] = .5; v.look['rim'] = .12; v.look['bright'] = 1.02 if hurt else .92
    BURNT = []
    if hurt: v.fires = [(-7.4, 4.8, 16.6, 2), (6.2, -3.6, 13.6, 2), (-18.6, -3.4, 15, 2), (-13, 6.6, 7, 2.2)]; BURNT = [((1.6, -3.6, 15.9), 2.9, 21), ((6, -3.9, 13.6), 2.2, 24), ((-7, 6.6, 15.6), 2.3, 29), ((-17.4, -3.4, 15), 2.7, 33), ((18.9, 3, 9.6), 1.5, 36), ((4.6, 5.1, 9.5), 1.6, 39), ((-7.4, -6.9, 15.4), 1.5, 43)]
    tilt = {'TIRE01': ('z', 6), 'TIRE02': ('z', 6), 'TIRE04': ('x', 5), 'TIRE05': ('x', -4)}
    tyres(v, {k: put(p, turned(tilt[k])) if hurt and k in tilt else put(p) for k, p in WHEELS.items()}, r=2.88, wide=2.3, paint=cab); wheels_lit(v, 0, 2.88, 2.1)
    # Where shells have gone through the box: (place, X of the hole, its outside, how wide and high)
    def on_plate(p, x, out): z = unit(V(*out)); x = unit(V(*x) - z * (V(*x) @ z)); return put(p, np.stack([x, np.cross(z, x), z], 1))
    SHOTS = [((2.45, 2.3, 15.77), (0, 1, 0), (1.8, 0, 3.15), 4.0, 2.3), ((-3.4, 7.55, 14.62), (1, 0, 0), (0, 3.7, 1.95), 3.3, 2.7), ((-2.4, -7.45, 14.8), (1, 0, 0), (0, -3.7, 1.95), 3.5, 2.6), ((-15.7, 2.7, 15), (1, .3, 0), (0, 0, 1), 2.9, 2.0), ((-1.1, 1.4, 16.64), (1, 1, 0), (0, 0, 1), 1.5, 1.2)] if hurt else []

    # The frame, and the cab: doors and panes, a slanted windscreen, a short nose with four lamps, a grille below it
    v.on('CHASSIS'); v.hull([(-18.9, 8.6), (-18.9, 5), (-17.6, 3.7), (4.4, 3.7), (4.4, 8.6)], 5.15, lambda c: (dark(c), worn(c, GREY, .4, .3), seam(c, step(.6, .9, np.abs(c.N[:, 1])), c.z - 7, .1, .6)), fine=.6)
    v.hull([(-17, 3.8), (-17, 2.2), (17, 2.2), (17, 3.8)], 3.4, UNDER, fine=.4)
    CAB = [(4.2, 2.6), (4.2, 13.4), (14.5, 13.55), (17, 10.5), (16.6, 9), (16.6, 2.6)]
    def steel(c):
        cab(c); c.col = c.col * np.where(np.abs(c.N[:, 1]) > .6, 1.75, 1)[:, None]; rusty(c, (), .5, 21); worn(c, GREY * 1.35, .7, .1, 22); on, ahead, up = step(.6, .9, np.abs(c.N[:, 1])), step(.3, .6, c.N[:, 0]) * (c.z > 10.4), step(.9, .97, c.N[:, 2])
        for a, b, front_ in ((11.2, 16, 1), (5.9, 10.3, 0)):
            d = rounded(c.x, c.z, (a, b, 5.9, 10.35), .5); seam(c, on, d, .11, .85); c.col = c.col * (1 + .2 * on * np.exp(-((d - .28) / .13) ** 2))[:, None]
            d = rounded(c.x, c.z, (a + .1, b + (.1 if front_ else 0), 10.75, 12.95), .3); d = np.maximum(d, (c.x - 15.95) * .78 + (c.z - 10.9) * .62 - .05) if front_ else d; c.lay(on * step(.04, -.04, d), DARK * .35); c.rough = np.where(on * (d < .05) > .5, .9, c.rough); c.lies -= on * step(.1, 0, d); c.lay(on * band(.05, .28, d, .05) * .6, GREY * 1.5)
            c.lay(on * step(.04, -.04, rounded(c.x, c.z, (a + .3, a + 1.1, 9.2, 9.5), .1)), DARK)
        d = rounded(np.abs(c.y), c.z, (.62, 3.95, 11.1, 12.45), .12); c.lay(ahead * .6, GREY * .92); c.lay(ahead * band(.04, .26, d, .05), GREY * 1.18); c.lay(ahead * step(.04, -.04, d), DARK * .3); c.rough = np.where(ahead * (d < .05) > .5, .9, c.rough); c.lies -= ahead * step(.1, 0, d)
        if hurt: on_ = ahead * step(.04, -.04, d) * (c.y > 0); q = np.hypot((c.y - 2.9) * .8, c.z - 11.7); ray = np.abs(((np.arctan2(c.z - 11.7, c.y - 2.9) * 9 / 2 / np.pi + .25 * np.sin(q * 4)) % 1) - .5); c.lay(on_, rgb(150, 158, 156) * .62); c.lay(on_ * step(.12, .05, ray * np.minimum(q, 1.2)), DARK * .5); c.lay(on_ * step(1.1, .95, q / .5 + .9 * (cloud(c.P, 1.5, 9, 2) - .5)), DARK * .2)          # one pane is milky with cracks round a hole
        seam(c, up, np.abs(c.y) - 4.6, .1, .7); c.lay(step(4.6, 4.4, c.z) * .5, OLIVE); c.col = c.col * np.where((c.N[:, 0] > .5) & (c.z < 9), 1.5, 1)[:, None]          # the front below the nose, which lies in shade
    v.hull(CAB, 5.05, lambda c: (steel(c), eaten(c, BURNT)), w=.14)
    # The nose: a broad bow with round cheeks, which runs back under the chin to the grille
    PLAN = [(16.35, 5.06), (17.3, 5.0), (18.35, 4.72), (19.2, 4.18), (19.75, 3.45), (20.02, 2.6)]; PLAN = PLAN + [(20.06, 0)] + [(x, -y) for x, y in PLAN[::-1]]; hood = lambda x: 10.62 - (x - 16.35) * .15
    def nose(c):
        cab(c); rusty(c, (), .4, 25); worn(c, GREY * 1.35, .6, .1, 26); up, low = step(.6, .9, c.N[:, 2]), step(5.2, 3.2, c.z); d = rounded(c.x, np.abs(c.y), (16.9, 19.3, -4, 3), .2); seam(c, up, d, .12, .85); c.col = c.col * (1 + .1 * up * step(.05, -.05, d))[:, None]
        c.lay((1 - up) * step(.1, .0, np.abs(c.z - 7.35)) * step(4.3, 4.1, np.abs(c.y)) * .8, DARK); c.lay(.5 * low, OLIVE); evened(c, 1.6, 1.05); c.edge = np.where(up > .5, c.edge, 9); eaten(c, BURNT)
    rows = [[(16.35 + (x - 16.35) * g, y, z if z else hood(x)) for x, y in PLAN] for g, z in ((1, 0), (1.01, 9.2), (1, 7.4), (.9, 5.6), (.66, 4.2), (.4, 2.8))]; n = men.normals(np.array(rows), False); n = n * np.sign((n * V(1, 0, 0)).sum(-1).sum()); n[:, 0], n[:, -1] = V(0, 1, 0), V(0, -1, 0); n[..., 2] = np.maximum(n[..., 2], -.25)          # its chin takes the light as a wall does, or it is a black hole
    v.add([grid(np.array(rows), unit(n))], nose); top = np.array([(x, y, hood(x)) for x, y in PLAN[::-1]]); v.add([face(top, unit(V(.15, 0, 1)))], nose)
    def brow(c): cab(c); c.col = c.col * .84; worn(c, GREY * 1.2, .6, 0, 27); evened(c, 1.3)
    v.hull([(13.7, 13.5), (13.7, 13.72), (14.75, 13.72), (15.75, 12.75), (15.55, 12.45), (14.6, 13.3)], 4.75, brow, w=.1)          # a heavy brow over the two slots
    for i, y in enumerate((-2.45, -1.15, 1.15, 2.45)): eye(v, put((20.02, y, 8.75), np.diag([1, .74, .68]) @ about('y', -12)), ('dead' if i == 0 else 'cracked') if hurt else 'lit')
    def jaw(c): cab(c); evened(c, 1.6); c.lay(step(.6, .9, c.LN[:, 0]), GREY * 1.75); [c.lay(step(.6, .9, c.LN[:, 0]) * step(.05, -.05, rounded(c.b, c.c, (y - .36, y + .36, -.42, .42), .2)), DARK * .35) for y in (-2.6, -1.3, 0, 1.3, 2.6)]
    v.box((-.9, .2), (-3.5, 3.5), (-.75, .75), jaw, w=.08, at=[put((19.15, 0, 3.95), about('y', -6))]); v.box((17.2, 19.1), (-2.1, 2.1), (2.45, 3.0), lambda c: (c.lay(c.all, GUN), worn(c, IRON, .6, 0)), w=.1)
    # On its roof a cool grey lid with America's star over a short bar on a steel blue shield with a pale rim, and three small panes
    def lid_(c):
        c.lay(c.all, camo(c, LID, LID * 1.1, LID * .84, .2, 6, .9)); up = step(.9, .97, c.N[:, 2]); c.lay(step(.5, .2, c.edge) * .35, LID * .7); c.bare = c.all; c.lay(1 - up, DARK); x, y = c.x - 8.3, c.y; q = np.hypot(x, y)
        c.lay(up * step(.05, -.05, rounded(c.x, y, (8.6, 13.1, -2.1, 2.1), .2)), IVORY); d = outline(y, x, 4.9, 5.2); c.lay(up * step(.04, -.04, d), IVORY * 1.1); c.lay(up * step(.04, -.04, d + .36), STEELBLUE); c.lay(up * step(.04, -.04, np.minimum(star(y, x - .62, 1.35, .48), np.maximum(np.abs(y) - .8, np.abs(x + 1.02) - .2))), IVORY * 1.15); c.spared = .75 * up * (d < .05); eaten(c, BURNT); [c.lay(up * step(.04, -.04, rounded(c.x, y, (11.3, 12.05, a - .38, a + .38), .1)), DARK * .6) for a in (-1.3, 0, 1.3)]
    v.box((4.75, 13.5), (-4.1, 4.1), (13.35, 13.66), lid_, w=.08, fine=1.1)
    for s in (1, -1):
        if hurt and s > 0: continue
        v.box((15, 15.3), sorted((s * 5.8, s * 7.1)), (10.5, 13), lambda c: (c.lay(c.all, rgb(200, 212, 222)), c.lay(step(-.8, -.95, c.LN[:, 0]) * step(.12, .2, c.edge), rgb(150, 170, 186), .2), setattr(c, 'lit', .8 * c.all)), w=.1); v.tube([(14.9, s * 5, 11), (15.1, s * 6, 11.4)], .11, DARK, 4); v.tube([(14.9, s * 5, 12.6), (15.1, s * 6, 12.4)], .11, DARK, 4)

    # The box: plates with bolts and a dark joint at each bend, four windows with bars, a hatch with two grilles on top
    def box_(c):
        main(c); up, on = c.N[:, 2], step(.6, .9, np.abs(c.N[:, 1])); ways = (c.x - 1, c.x + 8.6, c.x + 12.7); rusty(c, ways + (c.z - 12.9,), .42, 31); worn(c, PALE_ * 1.14, .55, .08, 32); [seam(c, 1., w, .1, .8) for w in ways]; seam(c, on, c.z - 12.75, .1, .8)
        for x in PANES: c.lay(on * step(.25, .0, rounded(c.x, c.z, (x - .77, x + .77, 9.4, 12.2), .2)) * .55, DARK)
        rivets(c, [(x, s * y, z) for s in (1, -1) for x in (.2, -2, -4.2, -6.4, -8) for y, z in ((8.5, 9), (8.5, 12.4), (7, 16))] + [(x, s * 7.15, 9) for s in (1, -1) for x in (-13.5, -18)] + [(x, s * y, z) for s in (1, -1) for x in (-13.4, -15.6, -17.8, -19.8) for y, z in ((6.9, 13.4),)], .24); rivets(c, [(2.6, y, 15.8) for y in (-5, -2.5, 0, 2.5, 5)] + [(-19.9, y, 15) for y in (-4.6, -2.3, 0, 2.3, 4.6)], .24)
        c.col = c.col * np.where(c.N[:, 0] < -.6, 1.15, 1)[:, None]; flat = step(.9, .97, up)          # the back stands in the shade
        for x, y in ((-14.3, 4), (-14.3, 2.5), (-17.9, 4), (-17.9, 2.5), (-1.4, 4.9), (-2.9, 4.9)):
            for s in ((1, -1) if x < -5 else (1,)): fitting(c, flat, c.x - x, c.y - s * y)
    plain = box_
    def box_(c): plain(c); evened(c, 1.36); c.col = c.col * (.93 if hurt else 1); blown(c, [(*p, (w + h) / 4) for p, _, _, w, h in SHOTS]); eaten(c, BURNT)
    for i, (p, x, out, w, h) in enumerate(SHOTS): shot_through(v, on_plate(p, x, out), w, h, 3 + i, teeth=11, bent=.1 if p[2] > 16 else .38)
    shape = [section(4.15, 5.6, 6.7, 14.8, 12.2), section(1, 6.5, 8.45, 16.6, 12.9), section(-8.6, 6.5, 8.45, 16.6, 12.9), section(-12.7, 5.6, 7.15, 15, 12.9), section(-19.1, 5.6, 7.15, 15, 13), section(-20.35, 5.6, 7.15, 15, 13.05, 12.7)]
    v.add(lifted(solid(shape, .12), .3), box_); wall = lambda x, s, y, z: put((x, s * y, z), np.stack([V(-s, 0, 0), V(0, 0, 1), V(0, s, 0)], 1))
    window(v, [wall(x, s, 8.49, 10.8) for x in PANES for s in (1, -1)], 1.1, 2.4)
    for s in (1, -1): shield(v, wall(-15.6, s, 7.17, 11.0), 2.9, 3.0)
    def hatch_(c):
        main(c); rusty(c, (), .4, 41); worn(c, PALE_ * 1.12, 0, .05, 42); up = step(.9, .97, c.N[:, 2]); c.bare = c.all; d = rounded(c.x, c.y, (-7.1, -.3, -4.1, 4.1), .3); c.lay(up * step(-.32, -.2, d) * np.where((c.x > -.7) | (c.y < -3.7), .92, .6), DARK * 1.1); c.lay(1 - up, DARK * .8)          # the joint lies on it and is a third of a unit wide: the edge of a plate this low is a row of dots
        c.lay(up * np.exp(-((d + .5) / .14) ** 2) * .5, PALE_ * 1.15)
        for s in (1, -1): d = rounded(c.x, c.y, (-5.2, -1.9, s * 2 - .9, s * 2 + .9), .1); c.lay(up * step(.26, .2, d), IRON); c.lay(up * step(.04, -.04, d), DARK * .4); c.lay(up * step(-.06, -.12, d) * band(.32, .68, c.x / .58 % 1, .08), PALE_ * 1.1); c.lies -= up * step(.04, -.04, d)
    v.stack([(-.2, 4.2), (-7.2, 4.2), (-7.2, -4.2), (-.2, -4.2)], [(16.4, 0), (16.64, 0)], lambda c: (hatch_(c), eaten(c, BURNT)), w=.02)
    def stern(c): cab(c); c.col = c.col * 1.5; rusty(c, (c.z - 8.4,), .4, 45); worn(c, GREY * 1.9, .6, .2, 44); seam(c, 1., np.abs(c.y) - 2.6, .1); seam(c, 1., c.z - 8.3, .1)
    v.hull([(-19.15, 3.7), (-19.15, 9), (-18, 9), (-18, 3.7)], 5.16, stern); 
    # Below the door the foot of the frame with a sill, and to both sides of it a short thick step that has grown out of it
    def foot(c): dark(c); worn(c, GREY, .6, .3); up = step(.8, .95, c.N[:, 2]); c.lay(up, camo(c, PALE_ * .96, PALE_ * 1.06, PALE_ * .84, .4, 46)); seam(c, up, np.abs(c.y) - 2.98, .13); evened(c, 1.5)
    v.hull([(-19.3, 4), (-19.3, 1.15), (-17.9, 1.15), (-16.4, 4)], 2.75, foot); v.box((-20.15, -19.2), (-2.5, 2.5), (.95, 1.3), foot, w=.08)
    v.stack([(-17.3, 2.6), (-17.3, 6.5), (-19.2, 6.5), (-20.2, 5.5), (-20.2, 2.6)], [(1.3, 0), (2.85, 0)], foot, both=True, w=.12)
    def ledge(c): main(c); rusty(c, (), .4, 47); worn(c, PALE_ * 1.1, .6, .05, 48); seam(c, 1., c.a + 8.3, .1)
    v.hull([(-16.2, 5.2), (-15.4, 6.15), (-1.3, 6.15), (-.9, 5.7), (-.9, 5.95), (-1.25, 6.42), (-15.5, 6.42), (-16.5, 5.3)], (5.05, 7.45), ledge, w=.06, both=True)          # over the four wheels behind
    v.round([(0, .36), (.14, .3), (.14, 0)], [put((-19.15, s * 4.2, 5.4), about('z', 180)) for s in (1, -1)], rgb(190, 40, 28), cols=8, w=0)

    v.on('DOOR')
    def door_(c):
        cab(c); c.col = c.col * 1.45; look = step(-.5, -.8, c.LN[:, 0]); worn(c, GREY * 2, 0, .2, 51); d = rounded(c.b, c.c, (-2.05, 2.05, -4.7, 4.7), .25); c.lay(look * step(-.34, -.26, d) * .8, GREY * 2.1); seam(c, look, d + .42, .1)
        barred(c, look, c.b, c.c, (-1.25, 1.25, 2.05, 3.6), .3); fitting(c, look, c.c - .15, c.b - 1.05, .5, GREY * 1.9)
        for y, z in ((-1.62, 4.2), (1.62, 4.2), (-1.62, -4.2), (1.62, -4.2)): q = np.hypot(c.b - y, c.c - z); c.lay(look * step(.28, .2, q), DARK * .8); c.lay(look * step(.14, .08, q), GREY * 2.6)
        if hurt: blown(c, [(-19.8, .5, 4.6, .6), (-19.8, -.9, 2.9, .5)]); eaten(c, [((-19.8, 1.5, 1.9), 1.5, 57)])
    v.add(lifted(solid([[(x, y, z) for y, z in ((-2.1, -4.7), (2.1, -4.7), (2.1, 4.7), (-2.1, 4.7))] for x in (-.16, .16)], .08), .18), door_, at=put((-19.64, 0, 6.0)))
    if hurt: [shot_through(v, on_plate((-19.8, y, z), (0, 1, 0), (-1, 0, 0)), w, h, k, teeth=9, bent=.25) for y, z, w, h, k in ((.5, 4.6, 1.35, 1.1, 12), (-.9, 2.9, 1.0, .85, 17))]          # shut, and shot through: tilted it lay half in the wall

    # In the army's colour: the hoop round the box, the front mudguards, a tank on each side
    v.on('HOUSECOLOR01')
    def hoop(c): army(c); seam(c, 1., c.x + 8.95, .08, .6); seam(c, 1., c.x + 12.95, .08, .6)
    v.add(solid([[(x, y * k, z + u) for x, y, z in s] for s, k, u in ((section(-8.5, 6.5, 8.5, 16.62, 12.95, 8.4), 1., .0), (section(-8.62, 6.55, 8.52, 16.66, 12.95, 8.4), 1., 0), (section(-12.7, 5.7, 7.27, 15.12, 12.97, 8.4), 1., 0), (section(-13.3, 5.7, 7.27, 15.12, 13, 8.4), 1., 0), (section(-13.34, 5.6, 7.1, 15, 12.9, 8.4), 1., 0))], .04), hoop)
    v.hull([(7.2, 4.2), (7.2, 6.4), (11.6, 6.85), (14, 6.05), (15, 4.9), (14.6, 4.8), (13.7, 5.5), (11.5, 6.2), (7.7, 5.9), (7.7, 4.2)], (4.95, 7.4), bright(1.12), both=True)
    w = np.radians(np.arange(0, 360, 30) + 15); D = [(6.2 + 1.16 * np.sign(np.cos(a)) * abs(np.cos(a)) ** .7, 4.4 + 1.12 * np.sign(np.sin(a)) * abs(np.sin(a)) ** .7) for a in w]
    def drum(c): army(c); [c.lay(step(.16, .1, np.abs(c.x - x)), DARK) for x in (.45, 2.75)]; evened(c, 1.35)
    v.add(solid([[(x, y, z) for y, z in D] for x in (-.95, 4.05)], .05), drum, both=True)
    v.on('CHASSIS')          # it lies between two pale plates that hang on the frame, and the front one stands on the step below the door
    def plate(c): main(c); rusty(c, (), .5, 61); worn(c, PALE_ * 1.1, .6, .05, 62); rivets(c, [(c.x.mean(), s * y, z) for s in (1, -1) for y, z in ((7.2, 3.3), (7.1, 5.2), (5.5, 2.9))], .2); evened(c, 1.45)
    for x, low in ((4.1, 2.3), (-1.2, 2.9)): v.add(solid([[(x + e, y, z) for y, z in ((5.0, 6.7), (6.5, 6.5), (7.72, 5.3), (7.78, low + 1.1), (7.2, low), (5.0, low))] for e in (0, .24)], .05), plate, both=True)
    def tread(c): main(c); worn(c, PALE_ * 1.1, .6, .1, 64); up = step(.8, .95, c.N[:, 2]); c.lay(up * step(.3, .36, c.edge) * band(.3, .7, c.x / .5 % 1, .1) * .7, DARK); evened(c, 1.4); c.lies -= .5
    v.hull([(4.3, 2.3), (4.3, 2.6), (7.9, 2.6), (7.9, 2.3)], (4.9, 7.5), tread, w=.05, both=True)
    return v
