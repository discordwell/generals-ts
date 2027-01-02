# The Battlemaster, China's tank that comes in hordes: a low hull, a round cast turret like half an egg, a gun with a thick sleeve, a heavy machine gun standing on its roof, sandy mudguards and five skirts on each side.
from vehicles.kit import *
from vehicles.battlemaster_parts import Hit, bent, dome, lens, mouth, oval, red_star, rings, smeared, straps, through, torn
from vehicles.crusader_parts import hinged, panel, rivets, worn

REPLACES, DAMAGED = ['nvbtmstr', 'cine_bttlmstr'], 'nvbtmstr_d'          # the second one is the same tank in the films, where its tracks are parts of their own
GREEN, PALE, DEEP = rgb(146, 154, 106), rgb(182, 186, 138), rgb(108, 118, 80)
LIT, PIPE, SAND, GUN, IRON = rgb(226, 242, 182), rgb(236, 236, 226), rgb(212, 192, 146), rgb(204, 194, 162), rgb(58, 59, 56)
ROAD = [(x, 1.84) for x in (-7.9, -4, -.1, 3.8, 7.7)]; IDLER, DRIVE = (11.35, 3.6, 1.2), (-10.9, 3.6, 1.2)
RING, MUZZLE = (2.5, 0), (24.6, 0, 9)
ROOF = [(.8, 7.15), (.95, 7.32), (1, 7.7), (.985, 8.3), (.935, 9.05), (.85, 9.75), (.725, 10.35), (.55, 10.8), (.33, 11.03), (.1, 11.1), (0, 11.1)]          # of the turret: how wide, how high

def outline(a):
    """The turret from above: an egg, whose blunt end is behind."""
    q = oval(a, (1, 1), 2.25); x = q[:, 0]; return np.c_[1.7 + np.where(x > 0, 7, 6.4) * x, 5.65 * q[:, 1] * (1 - .1 * x - .04 * x * x)]
def high(x, y):
    """How high its roof is there."""
    a = np.arctan2(y, x - 1.7); far = np.interp(a, *(lambda t: (t, np.hypot(*(outline(t) - (1.7, 0)).T)))(np.linspace(-np.pi, np.pi, 90))); k, z = zip(*ROOF[2:][::-1]); return float(np.interp(np.hypot(x - 1.7, y) / far, k, z))

def on_dome(a, z, off=0.):
    """Places on the turret's wall at the angles a and the height z, `off` away from it."""
    p = outline(a) - (1.7, 0); q = np.interp(z, *zip(*((h, k) for k, h in ROOF[2:]))); return np.c_[p * q + p / np.linalg.norm(p, axis=1)[:, None] * off + (1.7, 0), np.full(len(p), z)]

def make(hurt=False, nuclear=False):
    main, dark, pale, side = coat(GREEN * .95, GREEN * 1.12, DEEP, .14), coat(DEEP, GREEN * .9, DEEP * .85, .2), coat(PALE, PALE * 1.06, GREEN, .2), coat(GREEN * 1.06, PALE, GREEN * .85, .2)
    v = Hit(main, ring=RING); v.look.update(side=.52, rim=.26); hull, turret = None, None
    if hurt:
        hull, turret = put(turn=turned(('x', -.8))), put((.1, 0, .32), turned(('x', 2), ('y', -1.2)))
        v.smoke = .25; v.hits = [(-7.3, .6, 7, 5.4, (-1, .1, .2), 1.3), (11.7, -5.6, 5.8, 5.2, (-.6, .8, .1), 1.5), (2.4, 8.1, 4.9, 3.5, (-.9, -.15, .3), 1.7)]          # the engine, the mudguard that a mine has torn up, the skirts on its left: each drawn out to where its smoke goes
        v.holes = [(*(turret @ np.r_[on_dome(np.radians([50]), 8.95)[0], 1])[:3], .7)]
    v.leans = dict(hull=hull, turret=turret)                              # for what it has earned
    each = [{}, dict(at=[FLIP])] if hurt else [dict(both=True)]          # hit, its two sides are unlike, so each has a piece of the picture of its own

    # The hull: a tub between the tracks, a slanted front with a board against splashes, the engine's deck behind
    v.on('CHASSIS', lean=hull)
    v.hull([(-11.3, 5), (-10.2, 1.9), (10, 1.9), (12.4, 4.2), (12.2, 5)], 5.2, dark, fine=.5)
    board = lambda x: 6.75 - (x - 9) * .432 if x < 10.9 else 5.5 - (x - 11) * .375          # how high the front is there: two boards, the upper one overlaps the lower one
    def deck(c):
        main(c); front, low, flat = step(8.9, 9.3, c.x), step(10.95, 11.1, c.x), c.N[:, 2] > .6; c.lay(.45 * front, DEEP); worn(c, PALE * 1.12, .9, .3, (.6, 1, 1), more=.8 * step(3.6, 4.8, np.abs(c.y)), fade=.22)
        c.lay(.55 * low * flat * step(.5, .64, cloud(c.P * V(.2, 1, .2), 1.2, 33, 2)), DEEP * .8); c.lay(.9 * flat * band(10.42, 10.9, c.x, .1), PALE * 1.25); c.col = c.col * (1 - .12 * front - .6 * (c.N[:, 0] > .9) * front - .8 * np.exp(-((c.x - 11.1) / .2) ** 2) * flat)[:, None]
        gaps(c, c.x + 4.4, np.where(c.x > 9, np.abs(c.y) - 2.9, 9), np.where(c.N[:, 2] > .9, np.hypot(c.x - 7.9, c.y - 3.9) - .9, 9)); rivets(c, [(x, y * s, 6.75) for x in (-10.25, -7.2) for y in (4.75,) for s in (1, -1)] + [(x, y, board(x)) for x in (9.8, 12.05) for y in (-4.6, -3.5, 3.5, 4.6)], .24)
    v.hull([(-11.7, 6.4), (-11.7, 4.6), (12.5, 4.4), (12.65, 4.88), (11, 5.5), (10.85, 5.95), (9, 6.75), (-11.35, 6.75)], 5.15, deck)
    def under(c):
        main(c); d = np.maximum(np.abs(np.abs(np.abs(c.y) - 1.65) - 1.65) - 1.25, np.abs(c.z - 3.25) - .8); c.col = c.col * (1.45 * (1 - .22 * step(.05, -.05, d)) * (1 - .55 * np.exp(-(d / .11) ** 2)) * (1 - .35 * step(3, 1.9, c.z)))[:, None]          # upright, so it is painted lighter than what lies flat
    v.hull([(11.9, 1.9), (12.2, 1.9), (12.42, 2.15), (12.42, 4.6), (11.9, 4.6)], 5.15, under, fine=.8)
    def fender(c): main(c); worn(c, PALE * 1.15, .9, .34, (.55, 1, 1), 7, more=.9 * np.exp(-((np.abs(c.x) - 8.6) / 1) ** 2) + .5); panel(c, (6.5, 8.6), (5.5, 7.8), .88); gaps(c, c.x + 2.9, c.x - 6.3); rivets(c, [(x, 7.9, 5.8) for x in (-8.6, -3.05, 6.45, 8.65)], .2)
    for k in each: v.box((-9, 9), (5, 8.2), (5.3, 5.8), fender, **k)
    nose = [(8.8, 3.6), (8.8, 5.95), (10.4, 5.9), (11.6, 5.6), (12.5, 5.05), (13.1, 4.35), (13.4, 3.5), (12.9, 3.5)]; tail = [(-8.8, 3.6), (-8.8, 5.95), (-10.4, 5.9), (-11.4, 5.6), (-12.2, 5.05), (-12.7, 4.35), (-13, 3.5), (-12.5, 3.5)]
    v.hull([(12.3, 3.1), (13, 3.2), (13, 3.6), (12.3, 3.9)], (4.5, 4.9), STEEL * 1.1, both=True)
    def guard(c):
        top = step(-.1, .3, c.N[:, 2] + np.abs(c.N[:, 0])) * step(.9, .6, np.abs(c.N[:, 1])); rib = np.abs(np.abs(np.abs(c.y) - 6.7) - .55); dark(c); c.lay(top, SAND); end = step(10, 12.6, np.abs(c.x))
        c.lay(.7 * top * np.exp(-((rib - .05) / .3) ** 2), rgb(150, 112, 66)); worn(c, mix(SAND * 1.22, GREEN, 1 - top), .9, .5, (1, .35, 1), 9, more=.8 * (1 - end), fade=.8 * end); c.col = c.col * (1 - .45 * np.exp(-(rib / .1) ** 2) * top)[:, None]; c.smoked = 1 - top          # its sand stays pale
    def skirt(c): side(c); worn(c, PALE * 1.1, .7, .3, (1, 1, .45), 12); c.lay(.45 * step(4.4, 3, c.z), SAND * .8); rivets(c, [(x, s * 8.28, 5.3) for x in np.arange(-8.2, 9, 3.54 / 2) for s in (1, -1)], .17); red_star(c, 7.05, 4.25, 1.15)
    torn = [(8.8, 3.6), (8.8, 5.95), (10, 5.95), (11, 6.2), (11.9, 6.75), (12.6, 7.5), (12.9, 7.35), (12.3, 6.3), (11.4, 5.5), (10.7, 5.2), (10.3, 3.6)]
    v.add(bent(tail, (5.15, 8.25)), guard, both=True); v.add(bent(nose, (5.15, 8.25)), guard); v.add(bent(torn if hurt else nose, (5.15, 8.25)), guard, FLIP)
    loose = {2: hinged((1.5, 8.1, 5.5), ('y', -15), ('x', 4)), -2: hinged((-1.6, 8.1, 5.5), ('x', 3))} if hurt else {}          # what hangs on a corner, by its number, less than 0 on the right
    for i in range(5):
        a, b = -8.75 + i * 3.54, -5.5 + i * 3.54; right, left = [FLIP @ loose[-i] if -i in loose else FLIP] * (not hurt or i not in (1, 4)), [loose.get(i, np.eye(4))] * (not hurt or i != 3)
        for at in (right, left) if hurt else (right + left,):
            if at: v.hull([(a, 5.7), (b, 5.7), (b, 3.5), (b - .35, 3.25), (a + .6, 2.5), (a, 2.9)], (7.98, 8.28), skirt, at=at)
    for k in each: v.stack([(6.2, 4.6), (6.2, 7.75), (-2.8, 7.75), (-2.8, 4.6)], [(5.7, 0), (6.8, .2), (7.1, .45)], lambda c: (main(c), worn(c, PALE * 1.15, .9, .3, (.5, 1, 1), 15, more=.4), gaps(c, c.x - 1.7)), **k)
    for a, b in ((-8.5, -5.95), (-5.75, -3.2)): v.box((a, b), (5.5, 7.8), (5.7, 6.2), lambda c: (dark(c), worn(c, GREEN, .8, .2, seed=17)), top=.12, both=True)
    v.wheel([(x, 6.75, z) for x, z in ROAD], 1.32, 2.4, pale); v.wheel([(IDLER[0], 6.75, IDLER[1])], 1.15, 2.4, pale); v.wheel([(DRIVE[0], 6.75, DRIVE[1])], 1.15, 2.4)
    v.track((), [(x, z, 1.32) for x, z in ROAD] + [IDLER, DRIVE], (5.35, 7.95), pattern='bars')
    def slot(c):
        pale(c); d = np.maximum(np.abs(c.x + 7.15) - 1.8, np.abs(c.y) - 3.6); on = (c.N[:, 2] > .9) * step(.05, -.05, d); c.lay(1 - on, PALE * 1.2); c.lay(on, DARK * .3)
        c.lay(on * step(-.2, -.3, d) * band(.42, .58, c.y / .78 % 1, .05), PALE * 1.25); c.lies -= on; c.spared = on * .6
    def rim(c): pale(c); c.lay(.9 * (c.N[:, 2] > .9), PALE * 1.2); c.spared = .6 * c.all; d = np.maximum(np.abs(c.x + 7.15) - 2.05, np.abs(c.y) - 3.85); c.col = c.col * (1 - .6 * np.exp(-((d - .06) / .12) ** 2))[:, None]
    v.stack([(-4.6, 4.3), (-9.7, 4.3), (-9.7, -4.3), (-4.6, -4.3)], [(6.7, 0), (7.05, .15)], rim); v.box((-9.15, -5.15), (-3.8, 3.8), (6.9, 7.1), slot, fine=1.4)
    def back(c):
        main(c); up = step(-.75, -.95, c.N[:, 0]); c.lay(.5 * up, PALE); c.col = c.col * (1 + up * (1.7 - .8 * step(3.6, 2.2, c.z)))[:, None]; gaps(c, c.z - 3.5); rivets(c, [(-11.8, y * s, z) for y in (3.1, 4.6) for z in (5.9, 3) for s in (1, -1)], .26); c.spared, c.bare = .8 * c.all, c.all
    v.hull([(-11.2, 2.1), (-11.8, 2.3), (-11.8, 6.2), (-11.2, 6.2)], 5.12, back, fine=.9)          # upright behind the rolls, so that the tank has a body also from behind
    for s in (1, -1)[:1 if hurt else 2]: v.roll((-12.2, s * 2.7, 4.45), (-12.2, s * 5, 4.45), .5, CANVAS * 1.25)
    def rack(c): c.lay(c.all, mix(PALE, PIPE, .5)); c.lay((c.N[:, 2] > .7) * band(.22, .78, (c.b + 2) % 1, .08) * band(-.28, .2, c.a, .08) * (np.abs(c.b) < 1.95), DARK)          # five spare links in a pale rail
    v.box((-.5, .5), (-2.1, 2.1), (-.1, .26), rack, at=[put((11.75, -2.2, board(11.75)), turned(('y', 20.6)))], w=.1)

    v.on('HOUSECOLOR01', lean=hull)
    def chest(c): army(c); gaps(c, np.where(c.N[:, 2] > .8, 9, c.z - 5.95)); straps(c, np.abs(c.y) - 1.45); c.lay((np.abs(c.y) < .42) * (c.N[:, 0] < -.7) * band(5.5, 6.25, c.z, .06), STEEL); c.col = c.col * (1 - .3 * step(-10.9, -10.6, c.x))[:, None]
    v.box((-12.7, -10.4), (-2.5, 2.5), (3.9, 6.85), chest, top=.15)
    def lamps(c): army(c); c.lay((c.N[:, 0] > .5) * (c.N[:, 2] > .1), DARK * .45)
    v.hull([(9, 5.7), (9, 6.5), (9.25, 6.8), (10.1, 6.8), (11.35, 5.8), (11.35, 5.6)], (5.75, 7.85), lamps, both=True, w=.1)
    for s in (1, -1):
        eyes = [put((10.725, s * 6.8 + y, 6.3), turned(('y', -51.3))) for y in (-.5, .5)]
        if hurt: lens(v, eyes[:1], .4, 'cracked'); lens(v, eyes[1:], .4, 'dim' if s > 0 else 'dead')
        else: lens(v, eyes, .44)          # his eyes: two pure white points on each side, tilted up so that they are seen from above

    # The turret: one piece of cast steel, the commander's cupola, the loader's hatch under his machine gun
    v.on('TURRET01', turns=True, lean=turret)
    if hurt: v.hits = [(1.1, 2.9, 11.3, 3.1, (-1, .1, -.25), 1.9)]          # it has burnt out of the commander's hatch
    v.round([(0, 4.7), (.9, 4.7), (.9, 0)], put((*RING, 6.5), UP), DARK, 20, fine=.3)
    steel = coat(GREEN * 1.04, PALE * .96, GREEN * .88, .12)
    def cast(c):
        steel(c); front = step(.5, 6.5, c.x) * step(10.9, 9.7, c.z); c.lay(.95 * front, LIT * (1.32 if hurt else 1.18)); worn(c, PALE * 1.12, 0, .2, (1, 1, .4), 21, more=.9 * step(8.3, 7.2, c.z), fade=.5 * (1 - front)); a = np.arctan2(c.y, c.x - 1.7); low = (not nuclear) * (c.x < 0) * (c.N[:, 2] < .8)
        c.col = c.col * (1 - .15 * step(.5, .75, cloud(np.stack([7 * np.cos(a), 7 * np.sin(a), c.z * .3], -1), .6, 4, 3)) * step(10.9, 9.2, c.z))[:, None]          # rain has run down its sides
        d = np.maximum(np.abs(c.y) - .95, np.abs(c.z - 8.05) - .27); c.lay(low * step(.22, .1, d), PALE * 1.1); c.lay(low * step(.04, -.04, d), DARK * .35)          # a slot low in its back
        if hurt: smeared(c, a, 10.9, 7.2)
    v.add(dome(outline, ROOF, 32, (1.7, 0), [(5.4, 4.1, 9.2, 1.7, .75), (-1.5, -5.2, 8.8, 1.5, .5)] if hurt else ()), cast)
    v.add(through([(6.5, 0, 9, 2, 1.5, 3), (7.6, 0, 9, 1.95, 1.45, 3), (8.9, 0, 9, 1.6, 1.25, 2.8), (9.7, 0, 9, 1.3, 1.12, 2.5), (9.9, 0, 9, 1.1, 1, 2.3), (9.9, 0, 9, .01, .01, 2)], 18), lambda c: (dark(c), worn(c, GREEN, .5, .2, seed=19), gaps(c, c.x - 9.25), c.lay(step(.2, .12, np.hypot(c.y + 1.15, c.z - 9.55)) * (c.x > 9), DARK)))
    def cupola(c):
        pale(c); c.lay(.8 * step(.5, .3, c.N[:, 2]) * step(11.55, 11.4, c.z), GREEN * .85); worn(c, PALE * 1.15, .6, .3, seed=14); turn = np.arctan2(c.y - 2.6, c.x - 2.1) * 8 / 2 / np.pi; c.lay(band(.25, .75, turn % 1, .04) * band(11.15, 11.55, c.z, .05) * step(.5, .3, c.N[:, 2]), GLASS * .8); c.col = c.col * (1 - .6 * np.exp(-((np.hypot(c.x - 2.1, c.y - 2.6) - 1.56) / .1) ** 2) * (c.N[:, 2] > .8))[:, None]; c.spared = .65 * c.all
    v.round([(-1.4, 2.05), (1, 2), (1.25, 1.75), (1.27, 0)], put((2.1, 2.6, 10.6), UP), cupola, cols=20)
    def cover(c):          # the commander's lid: dark recesses round its rim
        out, turn = np.hypot(c.b, c.c), np.arctan2(c.c, c.b) * 5 / 2 / np.pi; pale(c); up = c.LN[:, 0] > .5; c.lay(up * .6 * step(1.2, .5, out), GREEN); c.lay(step(.34, .26, np.abs((turn % 1) - .5) * 2 * np.pi / 5 * out) * step(.96, 1.04, out) * (c.a > 0), DARK * .6); c.lay(.8 * up * band(1.36, 1.6, out, .04) * step(.3, .38, np.abs((turn % 1) - .5) * 2 * np.pi / 5 * out), PALE * 1.25); c.spared = .75 * c.all
    v.round([(-.2, 1.5), (.18, 1.5), (.26, 1.36), (.3, 0)], put((2.1, 2.6, 11.85), UP), cover, 18, fine=1.3)          # shut when hit too: an open one looked like a hand mirror, one half off like a mushroom, and a gap under it like a mouth
    (x, z), (x2, z2) = ((x, high(x, 0)) for x in (4.25, 5.9)); tilt = put(((x + x2) / 2, 0, (z + z2) / 2), turned(('y', np.degrees(np.arctan2(z - z2, x2 - x)))))
    def periscopes(c): c.lay(c.all, PALE * 1.12); up = c.LN[:, 2] > .8; c.lay(up * band(.24, .76, (c.b / .72 + .5) % 1, .08) * band(-.42, .42, c.a, .08) * (np.abs(c.b) < 1.75), DARK * .7); c.col = c.col * (1 - .4 * np.exp(-((np.maximum(np.abs(c.a) - .55, np.abs(c.b) - 1.8)) / .09) ** 2) * up)[:, None]
    v.box((-.8, .8), (-2.05, 2.05), (-.3, .3), periscopes, top=.12, at=[tilt])          # a pale plate with the gunner's five periscopes
    def vent(c): d = np.maximum(np.abs(c.x - 2.05) - 1.02, np.abs(c.y + .72) - .68); up = c.N[:, 2] > .8; c.lay(c.all, PALE * 1.1); c.lay(up * step(.04, -.04, d), DARK * .35); c.lay(up * step(-.1, -.18, d) * band(.34, .66, (c.x - 2.05) / .5 % 1, .1), PALE * .9); c.lies -= up * (d < 0)
    v.box((.65, 3.45), (-1.75, .3), (10.7, 11.33), vent, top=.12, fine=1.3)          # a dark vent in a pale frame
    v.round([(0, 1.6), (1.15, 1.5), (1.15, 0)], put((1.3, -3.3, 9.9), UP), dark, 16)
    v.on('TURRET01', turns=True, lean=(np.eye(4) if turret is None else turret) @ put((1.3, -3.3, 12), turned(('y', 17), ('z', -24))) @ put((-1.3, 3.3, -12.1)) if hurt else turret)
    v.round([(0, .7), (.5, .6), (.9, .38), (1.7, .38), (1.7, 0)], put((1.3, -3.3, 11), UP), IRON, 10)
    v.hull([(-.9, 12.5), (-.5, 12.1), (2.2, 12.1), (2.9, 12.5), (2.9, 13.3), (2.2, 13.6), (-.9, 13.7)], (-4, -2.6), IRON)
    v.gun((2.7, -3.3, 12.95), (5.6, -3.3, 13.1), [(0, .6), (.45, .58), (.5, .4), (.74, .4), (.78, .6), (1, .68)], IRON * 1.15, cols=8)
    v.box((-.1, 2), (-5.05, -3.9), (12.2, 14.2), DEEP * .6, top=.1); v.box((1.5, 1.8), (-3.5, -3.1), (13.5, 14.1), IRON); v.handle((-.8, -3.7, 13), (-.8, -2.9, 13), (-.7, 0, .2), IRON, .12)
    v.on('TURRET01', turns=True, lean=turret)
    if not nuclear:
        with v.aerial(): v.tube([(-3.4, 2.2, 9), (-3.5, 2.2, 11.6), (-4.4, 2, 13.2), (-5.9, 1.7, 13.6)] if hurt else [(-3.4, 2.2, 9), (-3.45, 2.2, 11.4), (-3.6, 2.2, 14.4)], [.1, .09, .07, .05] if hurt else [.1, .08, .05], IRON, 4 if hurt else 3)

    v.on('HOUSECOLOR03', turns=True, lean=turret)
    def locker(c): army(c); gaps(c, np.where(c.N[:, 2] > .8, 9, c.z - 9.05)); straps(c, np.abs(c.x) - 1.15); c.lay((np.abs(c.x) < .4) * (np.abs(c.N[:, 1]) > .7) * band(8.6, 9.3, c.z, .06), STEEL)
    v.box((-1.9, 1.9), (5, 6.9), (7.75, 9.65), locker, top=.15, at=[put((0, .1, -.35), turned(('y', 9))) if hurt else np.eye(4), FLIP])

    if nuclear:          # the reactor's housing behind, and its two pipes, which meet in a dark cooler
        v.on('TURRET01', turns=True, lean=turret)
        def housing(c): pale(c); gaps(c, c.x + 6.2); d = np.maximum(np.abs(c.x + 4.4) - 1.3, np.abs(c.y) - 1.2); up = c.N[:, 2] > .8; c.lay(up * step(.04, -.04, d), DARK * .35); c.lay(up * step(-.14, -.22, d) * band(.34, .66, (c.x + 4.4) / .62 % 1, .1), PALE * .95); c.lies -= up * (d < 0)
        v.hull([(-1.5, 9.6), (-4, 8.9), (-6.6, 9.7), (-7.1, 10.3), (-6.9, 10.9), (-1.5, 11.15)], 1.75, housing)
        pipe = [(.6, 3, 9.9), (-.8, 3.25, 10.6), (-2.6, 3.4, 10.75), (-4.8, 3.3, 10.65), (-6.9, 2.95, 10.6), (-8.6, 2.4, 10.8), (-10, 1.85, 11.15)]
        sunk = [(.6, 3, 9.9), (-.8, 3.35, 10.5), (-2.4, 3.75, 10.45), (-4.2, 4.35, 9.95), (-5.9, 4.2, 9.75), (-7.9, 3.1, 10.2), (-9.9, 2.1, 10.9)]          # hit, one is bent out and down and burnt there; both still close the arch that he is known by
        def pale_pipe(c):
            c.lay(c.all, PIPE); c.spared = .75 * c.all
            if hurt: c.lay(.7 * step(1.9, .5, np.linalg.norm((c.P - V(-4.4, -4.3, 10)) * V(.8, 1, 1), axis=1) + .8 * (cloud(c.P, .8, 12, 2) - .5)), SOOT)
        v.tube(pipe, .5, pale_pipe, 8, fine=.8); v.tube(sunk if hurt else pipe, .5, pale_pipe, 8, fine=.8, at=FLIP)
        v.hull([(-10.5, 10.75), (-9.5, 10.6), (-9.3, 11.3), (-9.6, 11.7), (-10.4, 11.7)], 2.45, rgb(36, 40, 36), at=put((-9.9, 0, 11.2), turned(('x', 4), ('z', -3))) @ put((9.9, 0, -11.2)) if hurt else None)

    # The gun: a pale barrel, and round its middle the thick sleeve in the army's colour
    v.on('BARREL01', turns=True)
    v.hits = []          # bare steel, and his white rings stay white
    if nuclear:
        v.gun((7.4, 0, 9), (22.6, 0, 9), [(0, .8), (.37, .72), (.375, 1), (.43, 1), (.435, .68), (.79, .68), (.795, 1), (.84, 1), (.845, .64), (.9, .64), (.905, 1), (.95, 1), (.955, .64), (1, .64)], rings(GUN, IRON * 1.7, PIPE * 1.1, ((5.65, 6.55), (12.05, 12.8), (13.72, 14.48)), 11.2), bore=0, cols=12)
        v.gun((22.1, 0, 9), (25, 0, 9), [(0, .8), (.03, 1.12), (.3, 1.12), (.95, .9), (1, .9)], mouth(pale, 2.9, PIPE * 1.1), .55, 14)
    else: v.gun((7.4, 0, 9), MUZZLE, [(0, .8), (.35, .7), (.5, .64), (.67, .62), (.94, .52), (.945, .7), (1, .7)], mouth(GUN, 17.2, PIPE * 1.1), cols=14)
    crooked = put((16.3, 0, 9), turned(('y', -2.5))) @ put((-16.3, 0, -9)) if hurt else None; v.on('HOUSECOLOR02', turns=True, lean=crooked)
    def sleeve(c): army(c); t = np.arctan2(c.b, c.c) * 6 / 2 / np.pi; c.lay(band(.25, .75, (c.a - .8) / 1.5 % 1, .07) * band(.8, 3.8, c.a, .05) * band(.28, .72, (t + .5) % 1, .08), DARK)
    v.gun((13.9, 0, 9), (18.8, 0, 9), [(0, .7), (0.02, 1.13), (.98, 1.13), (1, .7)], sleeve, bore=0, cols=16)
    return v

def various(hurt=False, nuclear=False):
    from vehicles import china_mended, finds, ideas_china, rank_finds
    v = rank_finds.battlemaster(make(hurt, nuclear), hurt, nuclear); china_mended.battlemaster(v); nuclear or ideas_china.battlemaster(v, hurt)
    v.without += [] if hurt or nuclear else ['TREADSL01', 'TREADSL02', 'TREADSR01', 'TREADSR02']
    return finds.dealt(v)
