# The laser general's tank: the Crusader's tracks, reaching out before a short nose, on it a steep pale house with a dark ladder, behind it two shoulders with a valley between them, and on top, in place of turret and gun, a long flat emitter between two rails: in front a wide flat dish in the army's colour on a thin pale neck, which swells to a dark middle behind a black ring, and at its tail three black blades, spread like the feathers of an arrow.
from vehicles.crusader import BARREL, DRIVE, IDLER, OLIVE, PALE, ROAD, SAND
from vehicles.crusader_parts import CHAR, STAIN, chevron, panel, rivets, worn
from vehicles.kit import *
from vehicles.hits_parts import hangs, torn_hole
from vehicles.paladin_parts import Burnt, askew, breach, joints, lens, slot

REPLACES, DAMAGED = 'avlasertnk', 'avlasertnk_d'
H = 12.25                                                                # how high the middle of the emitter lies
def slab(x, wide, high, z=H):
    """The emitter's outline seen from ahead, at x: flat, with its corners cut off."""
    return [(x, y * wide, z + k * high) for y, k in ((-1, -.55), (-1, .55), (-.72, 1), (.72, 1), (1, .55), (1, -.55), (.72, -1), (-.72, -1))]
def rect(a, b, y, z, k):
    """Eight corners of a plate from x = a back to b, y wide to each side, its corners cut off by k."""
    return [(a, y - k, z), (a - k, y, z), (b + k, y, z), (b, y - k, z), (b, k - y, z), (b + k, -y, z), (a - k, -y, z), (a, k - y, z)]

ASH = rgb(116, 113, 104)                                                 # what fire leaves of the paint

def make(hurt=False, wreck=False):
    """wreck: what is left of it when it is dead: what turned is gone from its ring and lies burnt over the nose."""
    roof = 8.9 if wreck else 10.1                                        # it has sunk in
    main, dark, side, cream = coat(SAND * 1.02, PALE * 1.03, OLIVE * 1.1), coat(OLIVE, SAND * .9, OLIVE * .85), coat(SAND, PALE, OLIVE), coat(PALE * 1.08, PALE * 1.14, SAND)
    if wreck: main, dark, side, cream = (coat(k * ASH, k * ASH * 1.2, k * ASH * .8) for k in (1.3, 1.05, 1.1, 1.6))
    v = Burnt(main, ring=(-2, 0)); v.look['side'] = .44; v.look['rim'] = .12; v.look['bright'] = 1.14 if wreck else 1.06; turret = beam = head = np.eye(4)
    if hurt:
        v.grime = .8; v.dents = [((1.5, 3.3, 8.3), 1.7)]
        v.blazes = [((.4, 3.8, 8.1), 3, (-1, .15, -.07), 14), ((3.6, 7.4, 5.5), 1.7, (-1, 0, 0), 11), ((-5.6, -.4, 8.3), 1.9, (-1, -.42, -.3), 8)]          # a shell in the left flank of the house, its smoke drawn back over the shoulder and under the box that it has torn off, and along the cover of the track below it; the vent behind
        turret = askew((-2, 0, 10.2), (0, 0, -.05), ('x', 4)); beam = turret @ askew((-2, 0, H), (0, 0, 0), ('y', -2)); head = beam @ askew((5.4, 0, H), (0, 0, -.05), ('z', -7), ('y', 5))
    if wreck:
        v.grime = .35; v.dents = []; v.blazes = [((-1.5, 0, 8), 3.6, None, 10.5)]          # black at its heart, where the turret was, and out from there ash, in tongues to all sides; what fell off lies pale on it
        turret = beam = head = askew((3.5, 0, H), (3.1, 1.2, -4.65), ('y', 5), ('x', -5), ('z', 17))          # its front half, over the nose

    def wear(c, pale, rub, stain, *more, **k): worn(c, pale, rub, stain * (.3 if hurt else 1), *more, **k)          # brown stains beside soot look like camouflage

    # The hull: a tub, a flat nose with a large vent, a deck over each track
    v.on('CHASSIS')
    v.hull([(-12.5, 5.4), (-12.1, 3), (-11, 2), (8.4, 2), (10, 3.6), (9.9, 4.6)], 5.3, dark, fine=.5)
    v.hull([(-12.5, 5.8), (-12.2, 4.9), (9.6, 4.6), (9.6, 5.9), (-12.2, 6.1)], 5.35)
    v.hull([(4.6, 5.8), (10.2, 5.1), (10.6, 5.4), (10.3, 5.95), (9.3, 6.3), (4.6, 6.3)], 4.95, lambda c: (cream(c), wear(c, PALE * (.8 if wreck else 1.2), .4, .16, seed=9))); slot(v, (5.6, 8.9), (-3.9, 3.9), 6.3, 9, main, lie='x', frame=.55, high=.13, tone=1.1)
    def deck(c):
        main(c); wear(c, PALE * (.75 if wreck else 1.15), .8, .36, (.55, 1, 1), 7, more=.9 * sum(np.exp(-((c.a - x) / 1.1) ** 2) for x in (-.9, 3.6, 9.6)) + .4 * step(6.4, 5.6, np.abs(c.y)), fade=.7); tip = step(12.2, 12.5, c.a) * ((c.y > 0) | (not hurt)); c.lay(.8 * tip, PALE * (.85 if wreck else .98)); c.col = c.col * (1 - .5 * tip * band(.35, .75, (c.a - 12.3) / .52 % 1, .12))[:, None]; gaps(c, c.a - 9.6, c.a + .9)
        for x in ((.2, 3.4), (4.6, 8.4)): panel(c, x, (6.3, 7.5), .62, (c.N[:, 2] > .9) & (c.y > 0), .13); panel(c, x, (-7.5, -6.3), .62, (c.N[:, 2] > .9) & (c.y < 0), .13)
        if hurt: end = (c.y < 0) * step(12.1, 12.4, c.a); c.lay(end, STEEL * .8); c.bare = np.maximum(c.bare, end)                     # the edge of the bent flap is dull: a thin bright one breaks up into dots from afar
        rivets(c, [(x, s * y, 5.6) for x in range(-11, 12, 2) for s in (1, -1) for y in ((8.12, 5.78) if x > -2 else (8.12,))], .23)
    flap = [(12.3, 5.2), (13.4, 4.3), (13.6, 4.5), (12.5, 5.6)]; bent = [(11.2, 5.1), (12.6, 5.4), (12.9, 6.25), (11.3, 5.65)]
    for s in (1, -1): v.hull([(-12, 5.2), *(bent if hurt and s < 0 else flap), (-12, 5.6)], (5.3, 8.6), deck, at=FLIP if s < 0 else None)
    def apron(c): side(c); wear(c, PALE, .6, .4, (1, 1, .5), 12); chevron(c, 7.9, 5.3, 3.7, 2.05, .68)
    skirt = lambda a, b, **k: v.hull([(a, 5.45), (a, 3.5), (a + .5, 3), (b - .5, 3), (b, 3.5), (b, 5.45)], (8.15, 8.5), apron, **k)
    skirt(-11.7, -4.2, both=True); skirt(4, 11.7, at=askew((4, 8.3, 5.4), (.1, .05, -.3), ('y', 8), ('x', -4)) if hurt else None)
    if not hurt: skirt(4, 11.7, at=FLIP)
    skirt(-3.8, 3.6, both=not wreck)
    if hurt and not wreck: hangs(v, (-11.9, 8.75, 5.5), 7.8, 2.9, lambda c: (side(c), np.multiply(c.col, 1.25, out=c.col)), 20, 30); torn_hole(v, put((7.3, -2.6, 6.3)), 1.6, 6, 4, 1.2)
    def disc(c): c.lay(c.all, PALE * (1 if wreck else 1.6)); c.spared = 0 if wreck else .7
    v.wheel([(x, 6.9, z) for x, z in ROAD], 1.42, 2.4, disc, cols=12, tyre=.3, deep=.14); v.wheel([(IDLER[0], 6.9, IDLER[1])], 1.1, 2.4, cols=12); v.cog((DRIVE[0], 6.9, DRIVE[1]), 1.15, 2.4, 9)
    v.track(('TREADSL01', 'TREADSR01'), [(x, z, 1.42) for x, z in ROAD] + [IDLER, DRIVE], (5.6, 8.1))
    def chest(c): dark(c); c.col *= .84
    for a, b in ((-10.4, -6.4), (-6.2, -2.2)): v.box((a, b), (6.1, 7.9), (5.5, 6.25), chest, both=True)
    v.round([(-.5, .3), (.1, .42), (.22, .34), (.22, 0)], put((12, 7.6, 5.6)), lambda c: (main(c), c.lay(step(.2, .21, c.a), PALE * 1.2)), both=True, cols=10)

    # The house: a steep roof that carries the emitter, its front pale with a dark ladder; behind it two shoulders, and between them a valley that runs down to the back
    v.on('BOX01')
    def shoulder(c):
        main(c); wear(c, SAND * 1.15 if not wreck else ASH, .7, .2, seed=16); c.lay(.5 * (1 - hurt) * np.exp(-(c.edge / .6) ** 2) * step(.5, .62, cloud(c.P * V(.5, 1, 1), .5, 24, 2)), STAIN); joints(c, c.N[:, 2] > .6, c.x, np.abs(c.y), [[(-4.8, 1.5), (-6.4, 3.9), (-5.6, 5.8)], [(-6.4, 3.9), (-10.2, 3.9), (-11.2, 5.8)]], .4); rivets(c, [(x, s * 5.3, 7.1) for x in (-10.8, -6.6, -4.4, -2) for s in (1, -1)], .24)
    half = [[(x, 5.6, 5), (x, 5.6, a), (x, y, b), (x, f, c), (x, f, 5)] for x, a, y, b, f, c in ((-12.7, 5.7, 3.3, 6.7, 1.7, 6.1), (-11.7, 6.7, 3.3, 8.1, 1.55, 6.35), (-4.6, 7.4, 2.3, roof - .6, 1.2, 7.6), (.2, 7.4, 3.2, 7.5, 1.2, 7.2), (5, 5.9, 3.2, 5.95, 1.2, 5.9))]
    v.add(solid(half, .2), shoulder, both=True); floor = along((-12.5, 0, 6.15), (-5.4, 0, 8.3)); v.hull([(-12.6, 4.9), (-12.6, 6.12), (-5.4, 8.3), (-5, 4.9)], 1.75, dark); slot(v, (4.9, 7.2), (-1.3, 1.3), 0, 3, cream, at=[floor], frame=.32, tone=1.1)
    def house(c):
        main(c); front = step(.25, .5, c.N[:, 0]); c.lay(front * (1 - .6 * wreck), PALE * 1.26); wear(c, PALE * (.8 if wreck else 1.26), .5, .16, seed=21); c.lay(.55 * (1 - hurt) * np.exp(-(c.edge / .6) ** 2) * step(.48, .6, cloud(c.P * V(1, 1, .5), .5, 23, 2)), STAIN); up = (c.z - 6.5) * 1.55; flat = np.abs(c.LN[:, 2]) < .97
        joints(c, flat & (front > .5), c.y, up, [[(1.5, 4.5), (2.4, 3.7), (2.4, 1.9), (4.2, 1.2)], [(-1.5, 3.3), (-2.9, 2.6), (-3.1, .2)], [(-1.5, 1.3), (-2.9, 1.5)]], .3)          # unlike on both sides of the ladder
        joints(c, flat & (front < .5), c.x, up, [[(3.2, .2), (1.3, 3.1), (-1.4, 3.1), (-3.2, 5.2)], [(1.3, 3.1), (-.2, 5.4)], [(-1.4, 3.1), (-2.5, .2)]], .4)
    plan = lambda q: [w for a, b in zip(q, q[1:] + q[:1]) for w in (a, tuple((V(*a) + V(*b)) / 2))]; low, top = rect(5.2, -6.6, 4.4, 6.5, .95), rect(.3, -4.9, 2.7, roof, .6) if wreck else rect(-.1, -4.4, 2.2, roof, .5)
    if wreck:                                                            # the ring has been torn out of the roof: a pit with an uneven lip, in it the broken ring and a shaft
        torn = (2, 1.5, 2.15, 1.55, 1.9, 1.35, 1.6, 2.1, 1.5, 1.95, 1.3, 1.85, 1.6, 2.15, 1.4, 1.75); rise = (-.1, .1, -.3, .05, .35, 0, -.25, -.1, .25, 0, -.3, .1, -.15, .3, 0, -.2); o = plan(top); ways = [unit(V(x + 2.2, y)) for x, y, _ in o]
        def pit(c):                                                      # the roof round it is ash and not black, so that one sees the hole; bright only the lip on which the light falls; its walls are divided for the pit's sake, which makes no edges
            far = np.hypot(c.x + 2.2, c.y); inside = (far < 2.5) & (c.z < roof + .5) & (c.N[:, 2] < .8); c.edge = np.where(inside | (c.N[:, 2] > .8), c.edge, 9.); house(c); top = (c.N[:, 2] > .8) & (c.z > roof - .6)
            lit = step(.1, .7, ((c.x + 2.2) * -.75 + c.y * .66) / np.maximum(far, .1)); pale = top * (.3 + .7 * lit) * step(3.3, 2.3, far + 2.2 * (cloud(c.P, .8, 53, 2) - .5)); c.lay(pale, ASH * 1.7); c.lay(1. * inside, mix(np.broadcast_to(CHAR, c.col.shape), rgb(96, 66, 42), lit * step(roof - 1.7, roof - .6, c.z))); c.lay(inside * lit * step(roof - .5, roof - .25, c.z), STEEL * 2.3); c.spared = np.where(inside, 1, .85 * pale); c.lies -= inside
        v.add(solid([plan(low), o, [(-2.2 + w[0] * r, w[1] * r, roof + h) for w, r, h in zip(ways, torn, rise)], [(-2.2 + w[0] * r * .8, w[1] * r * .8, roof - 1.7) for w, r in zip(ways, torn)]], .1), pit)
        def ring(c): c.lay(c.all, STEEL * 1.5); c.lay(step(.3, .7, c.N[:, 2]), STEEL * 2.4); c.spared, c.bare = .75, c.all
        v.add([sh for i in range(5) for sh in solid([[(-2.2 + r * np.cos(t), r * np.sin(t), z) for r, z in ((1.4, roof - 1.3), (1.4, roof - .9), (1.05, roof - .9), (1.05, roof - 1.3))] for t in np.radians((70 + i * 42, 106 + i * 42))], .03)], ring, fine=.8)
        v.tube([(-2.6, -.3, roof - 1.5), (-2.3, -.1, roof - .5), (-1.9, .3, roof + .1)], .2, STEEL * 2, 6)
    else: v.add(solid([low, top], .2), house)
    if hurt and not wreck: breach(v, put((1.5, 3.42, 8.3), turned(('x', -58.6))), 3.3, 2.7, (.8, 1.05, .62, .9, .7, 1, .58, .84, .95, .66), ((1, .7),))
    M = along((4.75, 0, 6.85), (.1, 0, roof - .1)); v.box((.3, 5), (-.95, .95), (-.2, .08), DARK * .7, at=[M], fine=.4); v.box((.2, 5.1), (.92, 1.24), (-.2, .24), PALE * 1.1, at=[M, M @ FLIP], w=.08, fine=.6)
    v.box((-.2, .2), (-.95, .95), (-.05, .2), lambda c: (c.lay(c.all, STEEL * 1.25), c.lay(step(0, -.2, c.a) * .6, DARK)), at=[M @ put((.85 + i * .9, 0, 0)) for i in range(5)], w=.08)
    if not wreck: v.stack([(1.1, .8), (-.9, 1.05), (-.9, -1.05), (1.1, -.8)], [(-.1, 0), (.2, .08)], cream, at=put((-2.5, 3.27, 8.25), turned(('x', -58.6))), both=True)
    v.box((-.15, .15), (-3.4, 3.4), (-.75, .75), lambda c: (c.lay(c.all, STEEL), c.lay(band(.3, .8, (c.b / .62) % 1, .1) * (np.abs(c.b) < 3.1) * (np.abs(c.c) < .6), DARK)), at=[put((-12.35, 0, 4.1), turned(('y', 12), ('z', 180)))])
    if not wreck: v.round([(0, 2), (.3, 2), (.3, 0)], put((-2, 0, 9.95), UP), DARK, 18, fine=.4)

    if not wreck:
        v.on('HOUSECOLOR04')
        v.hull([(9.3, 4.1), (10.7, 4.1), (10.9, 4.8), (10.5, 5.2), (9.3, 5.2)], 4.6, army); v.hull([(9.4, 3.9), (12, 3.9), (12.2, 4.3), (11.8, 5), (9.4, 5.4)], (4.4, 5.5), army, both=True)
        v.hull([(-13, 4.8), (-12.95, 6.25), (-12.8, 6.4), (-7.7, 7.95), (-7.6, 7.5), (-12.5, 6), (-12.6, 4.8)], 1.42, lambda c: (army(c), gaps(c, c.a + 11.9, c.a + 8.7, c.edge - .3)))          # the long plate down the valley
        x = unit(V(7.1, -1, 1.4)); z = unit(np.cross(x, V(0, 2.77, -1.72))); shelf = put((-8.4, 4.2, 7.9), np.stack([x, np.cross(z, x), z], 1))          # the left shoulder's own plane: the box that has come off lies flat on it
        def tubes(c): army(c); c.lay(step(.42, .34, np.hypot(np.abs(c.b) - .5, c.c)) * (c.LN[:, 0] > .9), DARK); gaps(c, np.where(c.LN[:, 2] > .9, c.a + .8, 9))
        for s in (1, -1): v.box((-1.9, 1.9), (-1, 1), (-.75, .75), tubes, at=[shelf @ put((-.7, .5, .66), turned(('z', 24))) if hurt and s > 0 else put((-8.4, s * 4.75, 8.15), turned(('y', -8), ('x', -s * 20)))], w=.2)
        if hurt: v.box((-.35, .35), (-.16, .16), (-.1, .5), STEEL * 1.3, at=[shelf @ put((x, -.75, 0), turned(('y', t))) for x, t in ((1.2, 22), (-.6, -14))], w=.05, fine=.7)          # what held it

    # What turns: a ring, a cradle with a rail to each side, an arm with a lamp to each side
    if not wreck:
        v.on('TURRET', turns=True, lean=turret)
        def rail(c): c.lay(c.all, BARREL); c.lay(band(.3, .7, (c.a / 1.5) % 1, .05) * (np.abs(c.LN[:, 1]) > .9) * band(-.15, .15, c.c - 11.15, .04), STEEL); c.lies -= .5
        def rails(a, b, **k): v.box((a, b), (1.62, 2.06), (10.9, 11.4), rail, w=.1, **k)
        if hurt: rails(-5, -.6); rails(-.4, 2.4, at=[askew((-.5, 1.84, 11.1), (0, 0, 0), ('z', 13), ('y', -8))])                       # one of them has snapped
        else: rails(-5, 2.4)
        rails(-5, 2.4, at=[FLIP])
        v.round([(0, 1.9), (.5, 1.8), (.5, 0)], put((-2, 0, 10.2), UP), cols=18); v.hull([(-4.6, 10.5), (-4.1, 10.4), (1.6, 10.4), (2.1, 10.6), (2.1, 10.8), (-4.6, 10.8)], 1.8, dark)
        v.box((-2.6, -1.4), (1.7, 3.3), (10.3, 10.9), dark, both=True); v.round([(-.8, .5), (.7, .5), (.8, .4), (.8, 0)], put((-2, 3.6, 10.6)), dark, 10, both=True)
        v.box((-.3, .3), (-.42, .42), (-.55, .5), dark, at=[put((x, s * 1.85, 11)) for x in (-4.2, -1.4, 1.4) for s in (1, -1)], w=.1)

    # The emitter, which slides back between its rails
    if not wreck: v.on('BARREL01', turns=True, lean=beam)
    else: v.on('BOX01', lean=beam)
    # In front, up to the dish, in the army's colour: with the black fins behind it one sees which end is which
    def neck(c): cream(c); wreck or c.lay(band(2.3, 9, c.a, .05), ARMY, team=True); c.lay((c.LN[:, 0] < -.5) * 1. * wreck, CHAR); c.spared = .85 * wreck; c.lay(band(1.92, 2.3, c.a, .04), DARK)
    v.add(solid([slab(-.6 if wreck else -1.5, 1.14, .94), slab(2, .86, .7), slab(5.9, .48, .42)], .12), neck)                                                                                          # thin and pale in front
    def black(c): c.lay(c.all, DARK * .75); c.lay(.4 * step(.5, .9, c.N[:, 2]), STEEL * .7); c.lies -= 1; c.spared = .5 * wreck
    v.add(solid([slab(-.25, 1.42, 1.2), slab(-.1, 1.6, 1.38), slab(.6, 1.6, 1.38), slab(.75, 1.42, 1.2)], .08), black)                                                             # the black ring
    if not wreck:
        def middle(c): c.lay(c.all, OLIVE * .5); c.lay(.5 * step(.4, .9, c.N[:, 2]), OLIVE * .72); c.lies -= .6
        v.add(solid([slab(-5.6, .8, .66), slab(-5, 1.25, 1.02), slab(-1.9, 1.48, 1.2), slab(-1.3, 1.15, .95)], .14), middle)                                                         # it swells to its dark middle, with cooling ribs round it
        def rib(c): c.lay(c.all, STEEL * .7); c.lay(.5 * step(.2, .7, c.N[:, 2]), STEEL * 1.15); c.lies -= 1
        v.add(solid([slab(-.13, 1.58, 1.3, 0), slab(.13, 1.58, 1.3, 0)], .06), rib, at=[put((-4.7 + i * .84, 0, H), np.diag([1, .86 + i * .05, .86 + i * .05])) for i in range(4)])
        v.add(solid([slab(-9.1, .34, .32), slab(-7.4, .5, .45), slab(-5.3, .66, .56)], .1), lambda c: (cream(c), c.lay(step(-8.6, -8.7, c.a), DARK)))
        blade = lambda far: solid([[(-8.9, y, .15), (-6.5, y, .25), (-7.5, y, far), (-9.7, y, far * .86)] for y in (-.11, .11)], .04)
        def feather(c): c.lay(c.all, DARK * .45); c.lay(.5 * np.exp(-(c.edge / .16) ** 2), STEEL * .5); c.lies -= 1
        v.add(blade(1.92), feather, at=put((0, 0, H))); v.add(blade(2.75), feather, at=[put((0, 0, H), turned(('x', t))) for t in (114, -114)])                                       # three black blades
        v.on('HOUSECOLOR03', turns=True, lean=head)
    # In front a wide flat dish, out of whose middle looks a small lens
    def dish(c):
        q = np.hypot(c.b, c.c); front = (c.LN[:, 0] > .2) & (c.a > .9); (cream if wreck else army)(c); turn = (np.arctan2(c.b, c.c) / np.pi * 1.5 + 9.5) % 1 - .5
        c.lay(front * band(1.05, 1.68, q, .05) * step(.2, .15, np.abs(turn)), DARK); c.lay(front * step(.74, .68, q), DARK); c.lay((c.a < .32) * 1., DARK * 1.2); c.spared = .85 * wreck
    v.round([(0, .62), (.3, .66), (.34, .8), (.75, 1.45), (1.05, 1.95), (1.24, 2), (1.32, 1.88), (1.12, 1.2), (1.06, .62), (1.04, 0)], put((5.75, 0, H), np.diag([1, 1.22, .9])), dish, 24, w=.06); lens(v, (6.86, 0, H), (9, 0, H), .52)
    return v

def various(hurt=False): from vehicles import finds, rank_finds; return finds.dealt(rank_finds.lasertank(make(hurt), hurt))
