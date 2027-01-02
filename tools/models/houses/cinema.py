# The drive-in cinema: cbdriveinf, the great white screen with its four green piers; cbdriveins, the long low snack bar with a tower of lights; cbdriveinm, the board at the road; cbdriveine, the yellow roof where one pays; cbdriveinp, the speakers on their poles between the cars.
from houses.america_parts import *

CONCRETE_, TEAL, RED, YELLOW, ORANGE = rgb(172, 162, 148), rgb(78, 116, 106), rgb(198, 62, 62), rgb(214, 172, 74), rgb(206, 106, 64)
def old_wall(c): c.lay(c.all, CONCRETE_, .95); blotch(c, 1.07, .88, .045, 4, .9); blotch(c, 1.04, .94, .2, 8); streaks(c, 96, .30, rgb(116, 102, 88), 26, 5); d = np.abs(c.t / 26. - np.round(c.t / 26.)) * 26.; c.col = c.col * (1 - .16 * np.exp(-(d / .3) ** 2) * (np.abs(c.LN[:, 2]) < .6))[:, None]; stripes_(c)
def stripes_(c):
    """Four stripes at the foot, as on everything that belongs to this cinema"""
    on = np.abs(c.LN[:, 2]) < .6; [c.lay(on * step(z + .1, z - .1, c.c), q) for z, q in ((15.7, RED), (11.4, ORANGE), (8., YELLOW), (4., rgb(136, 140, 140)))]
GREEN = enamel(TEAL, .22, 4, .2)
def plate(b, line, back, front, paint, M=None, fine=.5, w=.3):
    """An upright plate: line, its outline (x, z) against the clock; back, front: y of its two faces, or f(z)"""
    y = [q if callable(q) else lambda z, q=q: q for q in (back, front)]; b.add(solid([[(x, f(z), z) for x, z in line] for f in y], w), paint, M, fine=fine)
def torn_side(x, z0, z1, seed):
    """A broken edge from z0 up to z1"""
    g = np.random.default_rng(seed); z = np.linspace(z0, z1, 9); return [(x + g.uniform(-5, 5), q) for q in z]
def white_sheet(hurt):
    """The screen: white, a narrow grey border, the seams of its plates hardly seen"""
    def paint(c):
        front = c.LN[:, 1] < -.7; old_wall(c); k = front * step(.9, 1.1, np.minimum(np.minimum(79.1 - np.abs(c.a), 86 - c.c), c.c - 15.7)); c.lay(front * 1., rgb(160, 158, 156)); c.lay(k, rgb(212, 212, 228), .9); d = np.minimum(np.abs(c.a / 19.6 - np.round(c.a / 19.6)) * 19.6, np.abs((c.c - 15.7) / 17.6 - np.round((c.c - 15.7) / 17.6)) * 17.6); c.col = c.col * (1 - .07 * k * np.exp(-(d / .2) ** 2))[:, None]; c.lay(.10 * k * step(.52, .7, cloud(c.P, .05, 7, 2)), rgb(150, 142, 132)); c.lay(.35 * k * step(.45, .7, cloud(np.c_[c.a * .5, c.c * .05, 0 * c.a], 1., 8, 2)) * step(56, 84, c.c), rgb(156, 146, 134))
    def torn(c):
        """Two shells have crumpled the plates: long dents that run out from where they struck like the folds of a sheet, each with its lit and its dark side, brown and burnt in the middle"""
        paint(c); front = (c.LN[:, 1] < -.7) * step(.9, 1.6, np.minimum(np.minimum(79.1 - np.abs(c.a), 86 - c.c), c.c - 15.7)); near = lambda u, v: np.max([r * np.exp(-1.5 * (((u - x) / a) ** 2 + ((v - z) / e) ** 2)) for x, z, a, e, r in BLOWS], 0)
        c.col = mix(c.col, c.col * V(.90, .87, .86), (front * step(.15, .75, near(c.a, c.c) + .5 * (cloud(c.P, .09, 12, 3) - .5)))); before = c.col.copy(); dent(c, crumpled, rgb(168, 160, 162), rgb(144, 132, 130), 1., dark=.40); burnt = near(c.a, c.c) + .6 * (cloud(np.c_[c.a, c.c * 1.5, 0 * c.a], .10, 31, 3) - .5); c.lay(.30 * step(.64, 1.06, burnt), rgb(134, 108, 92)); c.lay(.40 * step(.88, 1.14, burnt), rgb(108, 74, 58)); c.col = mix(before, c.col, front)
    return torn if hurt else paint
BLOWS = (38, 55, 36, 25, 1.), (-46, 50, 27, 25, .95), (10, 62, 25, 16, .85)          # where the screen was hit: x, z, how far along and up, how hard
def crumpled(u, v):
    """How deep the sheet is dented: folds that run out from each blow like the twigs of a tree, thinner the further they get"""
    p = np.c_[u, v, 0 * u + 3.]; w = 22. * np.c_[cloud(p, .055, 21, 2) - .5, cloud(p, .055, 22, 2) - .5] + 11. * np.c_[cloud(p, .17, 23, 2) - .5, cloud(p, .17, 24, 2) - .5]; out = np.zeros(len(u)); inner = 1 - np.abs(2 * cloud(p * (1, 1.6, 1), .11, 27, 3) - 1)
    for i, (x, z, a, e, r) in enumerate(BLOWS):
        x, z = (u + w[:, 0] - x) / (1.75 * a), (v + w[:, 1] - z) / (1.75 * e); far = np.hypot(x, z) + 1e-6; twig = 1 - np.abs(2 * cloud(np.c_[x / (far + .14) * 1.8, z / (far + .14) * 1.8, far * 1.1 + 7. * i], 1.25, 30 + i, 2) - 1); out = np.maximum(out, step(0, .34, twig - .42 - .66 * far / r ** .5))
    return out * (.42 + .72 * inner)
ALONG, PIERS = (-79.1, 79.1), (-44.95, -17.25, 14.65, 43.15)
front_y, back_y = (lambda z: -11.2 - (z - 15.7) / 70.3 * 5.6), (lambda z: 11.2 + (z - 15.7) / 70.3 * 5.6)
def half_screen(b, x0, x1, hurt, piers, M=None, torn=(None, None), top=0.):
    """All of the screen between two places along it, one or both of its sides torn"""
    wall = pocked(old_wall, 1.) if hurt else old_wall; left = lambda z0, z1, x: [(x, z1), (x, z0)] if torn[0] is None else [p for p in torn_side(x0, z0, z1, 4)[::-1]]; right = lambda z0, z1, x: [(x, z0), (x, z1)] if torn[1] is None else torn_side(x1, z0, z1, 5)
    out = lambda z0, z1, xa, xb: [*left(z0, z1, xa), *right(z0, z1, xb)]; a, e = max(x0, -77.6), min(x1, 78.2); foot = -2.5
    plate(b, out(foot, 96.6 - top, a, e), 6.5, -5.6, wall, M, .38); plate(b, out(15.7, 86., x0, x1), -5., front_y, white_sheet(hurt), M, .42); plate(b, out(78.5, 86., x0, x1), back_y, 6., wall, M, .38)
    for s, x in ((-1, x0), (1, x1)):
        if torn[(s + 1) // 2] is None: lo, hi = sorted((x, x - s * 7.7)); plate(b, [(lo, 15.7), (hi, 15.7), (hi, 86), (lo, 86)], back_y, 6., wall, M, .38)
    for x in piers: b.box((x - 5.15, x + 5.15), (-10.4, 10.5), (foot, 103.8), pocked(GREEN, .8) if hurt else GREEN, w=.8, at=[np.eye(4) if M is None else M], fine=.5)
def screen(state):
    hurt = state != 'whole'; burnt = {'damaged': [(70, 10, 60, 16), (-60, 10, 30, 14), (0, 10, 88, 14)], 'ruin': [(-2, 0, 50, 30), (60, 10, 60, 18), (-34, 10, 50, 18)], 'rubble': [(0, 0, 14, 26), (60, 0, 20, 20), (-60, 0, 20, 20), (30, -20, 6, 14)]}.get(state, ())
    b = Home('cbdriveinf', state, old_wall, soot=burnt, points=1024); wall = pocked(stucco(CONCRETE_ * .95), 1.)
    if state == 'whole': half_screen(b, *ALONG, False, PIERS); b.casts(box(-78.6, 78.6, -11, 11), (-1, 85.)); b.casts(box(-77, 77.6, -5, 6), (85, 96.)); b.casts_body([[(x, -16.2, 85.6), (x, 16.2, 85.6), (x, 11., 16.), (x, -11., 16.)][::-1] for x in (-78.6, 78.6)]); [b.casts(box(x - 4.8, x + 4.8, -9.8, 9.9), (85, 103.3)) for x in PIERS]
    elif state == 'damaged':
        half_screen(b, *ALONG, True, PIERS); b.litter((34, -17, 0), (14, 4), 13, wall, None, 1.6, (1.4, 3.6), seed=3, beams=4); b.litter((-32, -17, 0), (10, 4), 10, wall, None, 1.2, (1.2, 3.), seed=4, beams=3); b.casts(box(-78.6, 78.6, -11, 11), (-1, 85.)); b.casts(box(-77, 77.6, -5, 6), (85, 96.)); [b.casts(box(x - 4.8, x + 4.8, -9.8, 9.9), (85, 103.)) for x in PIERS]
    elif state == 'ruin':
        A, E = put((-79, 0, 0), turned(('y', 7), ('x', -3))) @ put((79, 0, -2)), put((79, 2, 0), turned(('y', -9), ('x', 6))) @ put((-79, 0, -3)); half_screen(b, -79.1, -7., True, PIERS[:2], A, (None, 1), 6.); half_screen(b, 7., 79.1, True, PIERS[3:], E, (1, None), 10.)
        [b.box((-5.15, 5.15), (-6, 6), (-2, h), pocked(GREEN, .8), w=.8, at=[put(q, turned(*t))], fine=.5) for h, q, t in ((92, (-52, -27, -3), (('x', -7), ('y', 13))), (96, (14, -25, -3), (('x', -6), ('y', -3))), (56, (52, -22, 44), (('x', -4), ('y', -16))))]; b.spoil((0, 0, 0), (26, 22), 20, CONCRETE_ * .9, seed=4, n=21, fine=.7); b.litter((2, -14, 6), (22, 12), 24, wall, None, 6., (2., 6.), seed=5, beams=9); b.litter((4, 20, 0), (20, 10), 18, wall, None, 3., (2., 5.), seed=6, beams=6)
        b.add(soft(np.array([[(x, -20 - 9 * k + 2 * math.sin(x * .3), 1. + 5 * (1 - k) + 1.2 * math.sin(x * .25 + 4 * k)) for x in np.linspace(-14, 24, 9)] for k in np.linspace(1, 0, 4)])), lambda c: (c.lay(c.all, rgb(214, 211, 213)), blotch(c, 1.03, .82, .1, 4)), fine=.6); b.casts_body([[(x, -13, h), (x, 11, h), (x, 9, -1), (x, -9, -1)][::-1] for x, h in ((-76, 82), (-14, 76))]); b.casts_body([[(x, -13, h), (x, 13, h), (x, 9, -1), (x, -9, -1)][::-1] for x, h in ((16, 72), (76, 80))])
    else:                                                                # the screen lies as one huge plank aslant across the whole width; its white sheet has come off and stands folded before and behind it, the piers stick out steeply
        K, shot = put((18, -4, 42), turned(('y', 23.2), ('x', 8))) @ put((0, 0, -96.6)), lambda c: (wall(c), c.lay(.4 * step(.48, .66, cloud(c.P, .05, 8, 3)) * (np.abs(c.LN[:, 1]) > .5), rgb(104, 88, 72)))
        plate(b, [(-77.6, 13), (78.2, 80), (78.2, 93), (74, 96.6), (33, 96.6), (29, 90), (22, 93), (17, 96.6), (-30, 96.6), (-35, 93.6), (-40, 96.6), (-77.6, 96.6)], 6.5, -5.6, shot, K, .46); plate(b, [(-76, 10), (10, 9), (78, 12), (62, 24), (30, 31), (4, 36), (-22, 54), (-44, 60), (-60, 76), (-79, 86)], 0., -2.4, white_sheet(True), put((-3, -15, -28), turned(('x', -11))), .5); plate(b, [(22, 20), (79, 20), (79, 84), (66, 86), (52, 70), (40, 62)], 0., -2.4, white_sheet(True), put((-6, 16, -33), turned(('x', 7), ('y', -5))), .5)
        for M, lo, hi in ((put((-8, 15, 43), turned(('y', 17), ('x', -2))), -48, 44), (put((-37, -24, 26), turned(('y', 27), ('x', 9))), -34, 31), (put((27, 25, 20), turned(('y', 24), ('x', -14))), -28, 29), (put((82, -16, 5), turned(('y', 76), ('z', -26))), -16, 17)): b.box((-5.15, 5.15), (-10.4, 10.5), (lo, hi), pocked(GREEN, .9), w=.8, at=[M], fine=.55)
        b.spoil((-33, -12, 0), (18, 12), 13, CONCRETE_ * .9, seed=4, n=17, fine=.7); b.spoil((66, -13, 0), (28, 14), 13, CONCRETE_ * .9, seed=6, n=21, fine=.7); b.spoil((-44, 27, 0), (22, 16), 11, CONCRETE_ * .9, seed=7, fine=.7); b.spoil((56, 26, 0), (24, 15), 10, CONCRETE_ * .9, seed=9, fine=.7); b.litter((-10, -26, 0), (30, 8), 20, wall, None, 1.8, (1.6, 4.6), seed=5, beams=7); b.litter((66, -14, 5), (22, 11), 15, wall, None, 4., (2., 5.), seed=8, beams=5); b.litter((-40, 30, 4), (18, 11), 12, wall, None, 3., (2., 5.), seed=10, beams=4)
        b.on('body', lean=K); b.casts_body([[(-77, y, 14), (77.6, y, 80), (77.6, y, 95.6), (-77, y, 95.6)] for y in (-5, 6)][::-1]); b.on('body')
    return b.settled()

# ---------------------------------------------------------------- the snack bar
BAR, TOWER = box(-61., 60.7, -29., 30.4), (18.45, -20.25)
SNACK = {
    'whole': {},
    'damaged': dict(fold=(.5, 1, .5, 2, 4.5, 1.5, .5, 2, 4), burnt=[(-30, 4, 21, 8), (36, 14, 20, 7), (20, -22, 50, 11), (-58, -28, 10, 11), (58, 28, 12, 11), (-10, -30, 10, 10)], tower=('y', -5)),
    'ruin': dict(fold=(1, 2, 1, 2, 4.5, 2, 1, 2.5, 3.5), burnt=[(-61, 10, 10, 11), (60, 12, 8, 12), (20, 31, 10, 14), (-20, 31, 10, 12)])}
# Where the roof has burst in the ruin, and the torn sheets that hang round the hole
BURST = [(-51, -7), (-44, -16), (-36, -12), (-29, -21), (-20, -15), (-12, -22), (-5, -13), (3, -15), (6, -6), (15, -7), (23, 2), (15, 7), (19, 15), (8, 14), (4, 22), (-6, 17), (-14, 24), (-22, 16), (-33, 22), (-37, 12), (-48, 12), (-43, 3)]
FLAPS = [(.04, 15, 13, 24), (.17, 8, 9, 70), (.25, 17, 11, 38), (.38, 9, 15, 17), (.47, 14, 10, 62), (.60, 18, 14, 27), (.69, 7, 8, 75), (.77, 13, 16, 20), (.90, 16, 11, 47)]
def bar_skin(c): c.lay(c.all, rgb(196, 188, 168), .8); blotch(c, 1.05, .92, .1, 4); [c.lay(step(z + .08, z - .08, c.c), q) for z, q in ((99, rgb(212, 206, 196)), (5.9, rgb(150, 136, 112)), (4.9, rgb(222, 218, 206)), (3.6, YELLOW * .94))]; c.lay(step(17.9, 18.1, c.c), rgb(160, 48, 50)); c.lay(band(19.2, 20.6, c.c, .08), rgb(222, 214, 206))
def tower_skin(c): GREEN(c); c.lay(.25 * step(8, 0, c.c), rgb(120, 104, 84))
def pink_(hurt, x=18.15, y=-20.6):
    """Small pink tiles, and a row of lamps in a dark groove along each narrow side"""
    def paint(c): c.lay(c.all, rgb(212, 164, 156), .7); u, v = np.floor(c.t / 1.2), np.floor(c.c / 1.6); c.col = c.col * (.93 + .14 * dice(u, v, 3))[:, None]; d = np.abs(c.c / 1.6 - np.round(c.c / 1.6)) * 1.6; c.col = c.col * (1 - .12 * np.exp(-(d / .2) ** 2))[:, None]; end = np.minimum(np.abs(c.a - x), np.abs(c.b - y)); far = np.maximum(np.abs(c.a - x), np.abs(c.b - y)); narrow = (far > 5.7); c.lay(narrow * step(1.15, 1.05, end), rgb(52, 50, 54)); q = np.hypot(end, (c.c - 40.6) - 5.35 * np.round((c.c - 40.6) / 5.35)); c.lay(narrow * step(.9, .75, q), rgb(176, 184, 214)); c.glow = c.glow + V(.9, .9, 1.) * (narrow * step(.95, .7, q) * (not hurt))[:, None]
    return paint
def tower(b, hurt, M=None, whole=True):
    """A green block in two steps with yellow ledges, on it a cross of pink plates, and a blue six-cornered board"""
    x, y = TOWER; at = [np.eye(4) if M is None else M]; yellow = enamel(YELLOW, .18, 5); sq = lambda r, z, p, w=.25, f=.9: b.box((x - r, x + r), (y - r, y + r), z, p, w=w, at=at, fine=f)
    if whole: b.box((8.1, 28.8), (-30.6, -9.9), (-2, 24.8), tower_skin, w=.4, fine=.8); b.framed_pane([wall_at(18.3, -30.6, 7.4, 'S')], 7., 14.8, lambda c, u, v: (c.lay(c.all, rgb(30, 32, 36)), np.subtract(c.lies, 1, out=c.lies), c.__setattr__('glow', c.glow + LAMP * .5)), rgb(120, 146, 138), fine=1.1)
    sq(11.55, (24.6, 27.7), yellow); sq(8.65, (27.5, 33.5), tower_skin); sq(9.65, (33.3, 35.9), yellow)
    x, y = 18.15, -20.6                                                   # the cross stands a hair inside the game's own blinking lights
    pink = pink_(hurt)
    b.box((x - 6., x + 6.), (y - 1.4, y + 1.35), (35.8, 69), pink, w=.15, at=at, fine=1.2); b.box((x - 1.35, x + 1.35), (y - 6.05, y + 6.05), (35.8, 69), pink, w=.15, at=at, fine=1.2)
def six(b, M, hurt):
    """The blue board on top, with three plain yellow sparks"""
    line = [(-7.9, 0), (-1.4, -4.5), (1.4, -4.5), (7.9, 0), (1.4, 4.5), (-1.4, 4.5)]; line = [(-7.9, -1.5), (-1.4, -4.5), (1.4, -4.5), (7.9, -1.5), (7.9, 1.5), (1.4, 4.5), (-1.4, 4.5), (-7.9, 1.5)]
    def skin(c): on = np.abs(c.LN[:, 2]) > .5; c.lay(c.all, rgb(96, 104, 110), .6); c.lay(on * step(.25, .4, c.edge), mix(rgb(40, 150, 196), rgb(82, 196, 210), step(-4, 4, c.b))); [c.lay(on * step(1., .8, np.sqrt(np.abs(c.a - x) / r) + np.sqrt(np.abs(c.b - y) / r)), rgb(240, 206, 84)) for x, y, r in ((-3., .3, 3.), (1.2, 1.6, 1.9), (3.8, -.8, 2.5))]; c.glow = c.glow + c.col * (.8 * on * (not hurt))[:, None]; c.lies -= .4
    b.add(solid([[(x, y, z) for x, y in line] for z in (-2.2, 2.2)], .2), skin, M, fine=1.3)
def snacks(state):
    if state == 'rubble': return snacks_fallen()
    w = SNACK[state]; hurt, ruin = state != 'whole', state == 'ruin'; lost = {'damaged': .5, 'ruin': .95}.get(state, 0.); paint = shot_up(bar_skin) if ruin else pocked(bar_skin, .8) if hurt else bar_skin
    b = Home('cbdriveins', state, paint, bags='SNDBG10', soot=w.get('burnt', ()), points=1024); b.lit = .7 if not hurt else .3; inner = dict(inside=gloom) if hurt else dict(low=99); g_ = lambda wide, s: shop_glass(wide, 9.8, max(2, round(wide / 7)), (.38, .40, .40), .05, s); since = b.now(); bays = lambda n, a, e: [(a + (e - a) * (i + .5) / n, (e - a) / n - .7) for i in range(n)]; rows = [(s, x, wide, 11.6, 9.8, g_(round(wide, 1), 3 + i % 3), dict(deep=.5)) for s, n, a, e in ((0, 5, -60.4, 7.4), (0, 2, 29.4, 60.2), (2, 9, -60.4, 60.2), (1, 4, -28.4, 29.8), (3, 4, -28.4, 29.8)) for i, (x, wide) in enumerate(bays(n, a, e))]
    b.walls(BAR, (-2.5, 21.9), .9, b.windows(BAR, rows if not ruin else [], lost), {'ruin': [(60.7, 30.4, 12, 9), (-61, -29, 9, 12), (-10, 30.4, 9, 11)], 'damaged': [(60.7, 30.4, 6, 14)]}.get(state, ()), fine=.8, **inner)
    k = 5.6; brim = [(-65.3, -30), (-59.7, -35.6), (59.7, -35.6), (65.3, -30), (65.3, 30), (59.7, 35.6), (-59.7, 35.6), (-65.3, 30)]; coral = enamel(rgb(206, 92, 76), .12, 4); FELL = put((0, 0, 1.2), turned(('y', -9.8))) @ put((0, 0, -17.2))
    if ruin: b.on('body', lean=FELL); moulding(b, brim, [(-5.5, 16.5), (0, 16.5), (0, 18.), (-5.5, 18.), (-5.5, 16.5)], pocked(coral, .8), ((5, .30, .52), (1, .80, .86), (1, .0, .46), (7, 0, 1.)), fine=.55); b.on('body')          # the red brim has come off and lies aslant round the house, its left half in the ground
    else: b.add([sh for sh in solid([np.c_[flatly(brim), np.full(8, z)] for z in (16.5, 18.)], .2) if sh.normal[:, 2].mean() > -.5], coral if not hurt else pocked(coral, .7), fine=.55)
    moulding(b, BAR, [(0, 18.), (.15, 21.9), (-.3, 22.), (-3.4, 22.), (-3.7, 20.5)], lambda c: (bar_skin(c), c.lay((c.N[:, 2] > .6) * 1., rgb(128, 128, 122))), {'ruin': ((1, .8, 1.), (2, .3, .48)), 'damaged': ((1, .92, 1.),)}.get(state, ()), fine=.7)
    def deck(c): gravel(rgb(176, 158, 132), rgb(112, 102, 88), 6, .4)(c); d = np.minimum(np.abs(c.y), np.abs(c.x / 38. - np.round(c.x / 38.)) * 38.); c.col = c.col * (1 - .22 * np.exp(-(d / .3) ** 2))[:, None]
    top = box(-57.4, 57.1, -25.4, 26.8)
    if ruin: burst(b, top, 20.5, struck(deck, .7, 6), BURST, FLAPS, [(-50, -4, -22, -18), (-30, 20, -14, -16), (4, 20, 2, -13), (-46, 9, 6, 14)])          # one looks through it onto the ground
    else: flat_top(b, top, 20.5, struck(deck, .9, 30, share=.24, tears=.45) if hurt else deck)
    hurt and b.sink(since, nine((-61, 0, 60.7), (-29, 0, 30.4), w['fold']), 8., 20.)
    if not ruin: x, y = TOWER; M = np.eye(4) if not hurt else put((x, y, 24.6), turned(('y', 5), ('x', 4))) @ put((-x, -y, -24.6)); tower(b, hurt, M); b.on('TOP') if not hurt else None; six(b, M @ wall_at(18.2, -20.6, 75.3, 'S'), hurt); b.on('body')
    if hurt:
        ruin or b.rooms(BAR, .4); wall = lambda c: (c.lay(c.all, rgb(190, 178, 156) * .85), c.lay(.3 * cloud(c.P, .4, 3, 2), rgb(96, 84, 74))); b.litter((61, 33, 0), (8, 6), 12, wall, None, 1.8, seed=2, beams=4)
        if ruin:
            b.spared = .55; yellow, green = pocked(enamel(YELLOW, .18, 5), .8), pocked(tower_skin, .8); b.box((8.1, 28.8), (-30.6, -9.9), (-2, 22.), green, w=.4, fine=.8); b.box((-11.5, 11.5), (-11.5, 11.5), (-1.5, 1.6), lambda c: (yellow(c), c.__setattr__('col', c.col * .55), c.lay(.75 * step(.40, .58, cloud(c.P, .12, 5, 3)), BURNT)), w=.25, at=[put((15.5, -20.5, 22.9), turned(('x', 4), ('y', 9)))], fine=.9); N = put((37, -19, 23.5), turned(('y', 24), ('x', -8), ('z', 12))); b.box((-8.6, 8.6), (-8.6, 8.6), (-5, .1), green, w=.25, at=[N], fine=.9); b.box((-9.6, 9.6), (-9.6, 9.6), (0, 2.6), yellow, w=.25, at=[N], fine=.9)          # the foot of the tower still stands, its yellow steps lie tipped over its right edge
            M, old = put((42, -7, 19), turned(('x', -22), ('y', 10), ('z', 24))) @ put((-18.15, 20.6, -35.8)), lambda c: (pink_(True)(c), c.__setattr__('col', c.col * .72)); b.box((12.15, 24.15), (-22., -19.25), (35.8, 51.), old, w=.15, at=[M], fine=.9); b.box((16.8, 19.5), (-26.65, -14.55), (35.8, 51.), old, w=.15, at=[M], fine=.9)
            b.spared = 0.; six(b, put((45, 1, 32.5), turned(('x', 16), ('y', -6), ('z', 14))), True); tone = rgb(150, 138, 118); b.spoil((34, 42, 0), (25, 13), 15, tone, seed=5); b.spoil((35, 16, 15.5), (10, 8), 6.5, rgb(150, 122, 92), seed=12, n=13); b.spoil((-42, -15, 0), (13, 9), 6, tone * .8, seed=14, n=13); b.spoil((12, 12, 0), (13, 9), 7, tone * .8, seed=15, n=13)
            b.litter((-16, 2, 0), (26, 13), 20, wall, None, 1.4, (1.6, 4.6), seed=16, beams=8); b.litter((36, 42, 4), (20, 9), 16, wall, None, 4., (1.6, 4.), seed=4, beams=6); b.litter((-60, -32, 0), (9, 7), 12, wall, None, 1.8, seed=6, beams=4); b.litter((2, -40, 0), (16, 6), 14, wall, None, 1.6, seed=7, beams=4)
    x, y = TOWER; [b.casts(q, (-1, 17.)) for q in ((box(-60.4, -49, -28.4, 29.8), box(25, 60.1, -28.4, 29.8), box(-49, 25, -28.4, -21.5), box(-49, 25, 22, 29.8)) if ruin else ())]; ruin or b.casts(box(-60.4, 60.1, -28.4, 29.8), (-1, 21.4 - .9 * max(w.get('fold', (0,))[::2] if hurt else (0,)))); hurt or b.casts([(q[0] * .985, q[1] * .985) for q in brim], (16.7, 17.8)); ruin or [b.casts(box(x - r, x + r, y - s, y + s), z) for r, s, z in ((10, 10, (-1, 24.4)), (9, 9, (24, 35.5)), (5.8, 1., (35, 68.6)), (1.1, 5.6, (35, 68.6)), (6, 1.6, (72, 78.6)))]; return b.settled()
def snacks_fallen():
    """What is left is an open frame on the grass, with three heaps at its corners, torn sheets of the roof that hang from its back edge, and the tower in pieces across its middle"""
    burnt = [(-46, -20, 7, 15), (48, -20, 8, 14), (30, 28, 8, 16), (60, 10, 6, 12), (-20, 30, 6, 10)]; b = Home('cbdriveins', 'rubble', shot_up(bar_skin), bags='SNDBG10', soot=burnt, points=1024); wall = lambda c: (c.lay(c.all, rgb(190, 178, 156) * .85), c.lay(.3 * cloud(c.P, .4, 3, 2), rgb(96, 84, 74))); tone = rgb(150, 138, 118)
    b.walls(BAR, (-2.5, 19.), 1.5, (), [(60.7, -29, 24, 2), (20, -29, 17, 1), (-12, -29, 15, 4), (-61, -29, 22, 3), (-61, 22, 15, 5), (-10, 30.4, 18, 9), (60.7, 30.4, 8, 12)], inside=gloom, fine=.7)
    def deck(c): gravel(rgb(176, 158, 132), rgb(112, 102, 88), 6, .4)(c)
    roof = struck(deck, 1., 6); edge = lambda c: (bar_skin(c), c.lay((c.N[:, 2] > .6) * 1., rgb(128, 128, 122)))
    for M, pts in ((put((-34, 21, 17.5), turned(('x', 9), ('y', -3))), [(-24, -11), (-15, -5), (-6, -14), (5, -6), (14, -10), (30, -3), (29, 9), (-25, 9)]), (put((43, 8, 15.5), turned(('y', -9), ('x', 4))), [(-13, 20), (-16, 9), (-8, 3), (-14, -5), (-5, -14), (15, -12), (16, 20)]), (put((-52, -4, 9), turned(('y', 24), ('z', 5))), [(-8, -12), (6, -14), (9, -3), (5, 4), (8, 13), (-8, 14)])): b.add(solid([[(x, y, z) for x, y in pts] for z in (-.5, .4)], .1), roof, M, fine=.8)          # what still hangs at its edges
    b.bar((-58, 31, 19.6), (52, 31, 17.4), [(-2., -1.6), (2., -1.6), (2., 1.6), (-2., 1.6)], edge, w=.2, fine=.7)
    x, y = TOWER; b.box((8.1, 28.8), (-30.6, -9.9), (-2, 8.), pocked(tower_skin, .8), w=.4, fine=.8); b.spared = .4; yellow = pocked(enamel(YELLOW, .18, 5), .8)
    for M, r in ((put((18, -8, 11.5), turned(('x', 21), ('y', 13), ('z', 20))), 11.5), (put((40, -4, 13.5), turned(('x', -12), ('y', 26), ('z', 8))), 9.6)): b.box((-r, r), (-r, r), (-1.4, 1.4), yellow, w=.25, at=[M], fine=.9)
    b.spared = 0.; M = put((-16, 1, 6), turned(('y', 74), ('z', -14))) @ put((-18.15, 20.6, -35.8)); b.box((12.15, 24.15), (-22., -19.25), (35.8, 60), pink_(True), w=.15, at=[M], fine=.9); b.box((16.8, 19.5), (-26.65, -14.55), (35.8, 60), pink_(True), w=.15, at=[M], fine=.9); six(b, put((-22, 10, 12), turned(('x', 34), ('y', 10), ('z', 24))), True); coral = enamel(rgb(206, 92, 76), .12, 4)
    for M in (put((-50, -36, 1.4), turned(('z', 8), ('x', 6))), put((52, 36, 2), turned(('z', -14), ('x', -8)))): b.box((-14, 14), (-3, 3), (-.7, .7), pocked(coral, .7), w=.2, at=[M], fine=.7)
    b.spoil((36, 28, 0), (26, 19), 24, tone, seed=5); b.spoil((46, -22, 0), (23, 20), 19, tone, seed=6); b.spoil((-38, -23, 0), (27, 21), 23, tone, seed=7); b.litter((34, 32, 6), (20, 12), 18, wall, None, 4., (1.8, 4.6), seed=4, beams=6); b.litter((-37, -26, 6), (19, 13), 16, wall, None, 4., (1.8, 4.6), seed=8, beams=6); b.litter((-6, 2, 0), (34, 15), 22, wall, None, 1.6, (1.6, 4.4), seed=9, beams=8)
    b.casts(box(-59, 59, 24, 29.6), (-1, 16)); b.casts(box(-60, -50, -26, 20), (-1, 9)); b.casts(box(40, 60, -26, 24), (-1, 12)); return b.settled()

# ---------------------------------------------------------------- small things
def road_board(state):
    """The board at the road: a green field with a row of lamps, a white one with three plain red bars, in a steel frame between two painted posts"""
    b = Home('cbdriveinm', 'whole', GREEN, points=512); line = [(-24.5, 23), (23.6, 23), (23.6, 44.6), (22.9, 46.3), (21.2, 47.), (-22.1, 47.), (-23.8, 46.3), (-24.5, 44.6)]
    def field(c):
        on = np.abs(c.LN[:, 1]) > .5; c.lay(c.all, rgb(168, 176, 180), .4); k = on * step(.45, .6, c.edge); v = c.c; c.lay(k, rgb(60, 92, 88)); blotch(c, 1.06, .86, .14, 4); c.lay(k * band(26.3, 36., v, .08), rgb(226, 218, 208)); d = 22.9 - np.abs(c.a + .45)
        for z, a, e in ((33.9, -18, 7), (31.2, -18, 14), (28.5, -10, 3)): c.lay(k * step(.62, .5, np.abs(v - z)) * band(a, e, c.a, .1), rgb(178, 62, 58))
        for z in (38.3, 44.6): q = np.hypot(c.a + .45 - 3.5 * np.round((c.a + .45) / 3.5), v - z); bulb = k * step(.85, .7, q) * (d > 1.6); c.lay(bulb, rgb(238, 222, 164)); c.glow = c.glow + V(1., .84, .46) * bulb[:, None]
        c.lay(k * step(1.15, 1., np.abs(v - 41.45)) * (d > 2.4), rgb(214, 172, 74)); c.glow = c.glow + c.col * (.5 * k)[:, None] * band(26.3, 36., v, .08)[:, None]; c.lies -= .3
    plate(b, line, 1.1, -1.1, field, None, 1.2, .35); def_ = enamel(RED, .15, 6)
    def sleeve(c): def_(c); c.lay(step(8.6, 7.8, c.a), YELLOW); c.col = c.col * (1 - .12 * np.exp(-((c.a - 8.2) / .3) ** 2))[:, None]
    b.share(tank.lathe([(-2, 1.45), (23, 1.45), (23, 0)], 8, 0), GREEN, [put((x, 0, 0), UP) for x in (-26., 25.9)], fine=1.); b.share(tank.lathe([(0, 1.6), (.2, 2.2), (21., 2.2), (21.9, 1.3), (22.1, 0)], 10, 0), sleeve, [put((x, 0, 22.), UP) for x in (-25.6, 25.5)], fine=1.1); b.casts(box(-24, 23, -.8, .8), (23.4, 46.4)); [b.casts(box(x - 1.3, x + 1.3, -1.3, 1.3), (-1, 43)) for x in (-25.8, 25.7)]; return b.settled()
def toll(state):
    """The yellow roof over the lane, round at both ends, a plain board on it, the booth below; it stands on legs like a V"""
    hurt, ruin, fallen = state != 'whole', state == 'ruin', state == 'rubble'; burnt = {'damaged': [(8, -4, 17, 8), (0, -6, 9, 6), (-20, 4, 15, 7)], 'ruin': [(6, 0, 12, 12), (-16, 2, 10, 10), (0, -6, 4, 7)], 'rubble': [(4, 0, 6, 13), (-14, 2, 5, 10)]}.get(state, ()); b = Home('cbdriveine', state, GREEN, bags='SNDBG10,SNDBG11', soot=burnt, points=512); yellow = enamel(rgb(214, 170, 66), .22, 5); yellow = pocked(yellow, .9) if hurt else yellow
    oval = [(27.4, -1.9), (27.4, 2.), (25.4, 5.4), (20., 7.1), (-20., 7.1), (-25.4, 5.4), (-27.4, 2.), (-27.4, -1.9), (-25.4, -5.4), (-20., -7.3), (20., -7.3), (25.4, -5.4)]; red = enamel(RED, .12, 4); foot = lambda x, hx, hy: b.box((x - hx, x + hx), (-hy, hy), (-2, 1.6), red, w=.25, fine=1.)
    if fallen: [b.box((-x, x), (-y, y), (-1., .9), red, w=.25, at=[put(q, turned(('y', t), ('z', r)))], fine=1.) for x, y, q, t, r in ((2., 9., (-24, 10, .6), 8, 62), (2., 8., (9, 13, .7), -6, -48))]
    else: foot(-21.75, 2., 10.4); foot(21.65, 2., 10.4); foot(.1, 4.9, 8.4)
    H = 9. if ruin else 16.2
    def booth(c): GREEN(c); on = (np.abs(c.LN[:, 2]) < .5) * band(8.2, 14.2, c.c, .1) * step(.5, .7, c.edge); c.lay(on, mix(rgb(34, 40, 42), rgb(108, 124, 122), step(8, 15, c.c))); c.glow = c.glow + LAMP * (.8 * on * (not hurt))[:, None]; c.lay(band(7., 8., c.c, .08) * (np.abs(c.LN[:, 2]) < .5), rgb(196, 188, 170)); c.lies -= .5 * on
    B = [np.eye(4) if not fallen else put((-6, -3, 1.), turned(('x', 62), ('z', 28))) @ put((0, 0, -5))]; b.box((-3.5, 3.7), (-5.3, 4.9), (1.5, H if not fallen else 11.), booth, w=.25, at=B, fine=1.2); fallen or b.box((-4.8, 4.8), (-6.4, -5.), (7., 7.9), rgb(206, 200, 184), w=.15, fine=1.)
    lean = {'damaged': put((0, 0, 16.4), turned(('y', -4), ('x', 1.5))) @ put((0, 0, -17.6)), 'ruin': put((0, 0, 12.6), turned(('y', -10), ('x', 3))) @ put((0, 0, -17.6)), 'rubble': put((2, 1, 3.4), turned(('y', -4.5), ('x', 3), ('z', 4))) @ put((0, 0, -17.6))}.get(state, np.eye(4)); edge = lambda c: (yellow(c), c.lay((np.abs(c.LN[:, 2]) < .5) * band(17.2, 18., c.c, .08), rgb(226, 212, 176)))
    b.add(solid([np.c_[flatly(oval), np.full(12, z)] for z in (16.7, 18.6)], .25), edge, lean, fine=.9)
    def sign(c): on = np.abs(c.LN[:, 1]) > .5; c.lay(c.all, rgb(170, 178, 184), .4); k = on * step(.5, .62, c.edge); c.lay(k, rgb(178, 170, 176)); c.lay(k * step(1.1, .95, np.abs(c.c - 23.3)) * step(20.8, 20.6, np.abs(c.a)), rgb(108, 72, 66)); blotch(c, 1.06, .88, .15, 5); c.glow = c.glow + c.col * (.35 * k * (not hurt))[:, None]; c.lies -= .3
    lies_ = lambda at, x, up: (lambda X, Z: put(at, np.stack([X, np.cross(Z, X), Z], 1)) @ put((0, 0, -22.8)))(unit(V(*x)), unit(V(*up) - unit(V(*x)) * (V(*up) @ unit(V(*x)))))          # a place for the board: its middle, which way it runs, which way its upper edge looks
    S = {'damaged': lean @ put((0, 0, 19), turned(('x', 9))) @ put((0, 0, -19)), 'ruin': lies_((.6, -11.6, 7.4), (43, -7.5, -19), (0, .46, 1)), 'rubble': lies_((1, -15.5, 1.9), (43, -17, -3.5), (.25, 1, .24))}.get(state, lean); b.box((-23.8, 23.7), (-.95, .95), (18.5, 27.1), pocked(sign if not (ruin or fallen) else lambda c: (sign(c), c.__setattr__('col', c.col * .74), c.lay(.6 * step(.50, .64, cloud(c.P, .24, 6, 3)), rgb(66, 54, 50))), .9) if hurt else sign, w=.2, at=[S], fine=1.1)
    legs = [((x, 0., 1.4), (x, s * 5.6, 16.9)) for x in (-21.75, 21.65) for s in (1, -1)]; legs = [((21.65, 0., 1.4), (21.9, s * 5.2, 15.6)) for s in (1, -1)] + [((-27, 6, .6), (-12, 9, 1.4))] if ruin else [((21.9, 3, 0), (22.1, 4.6, 15.)), ((-20, -9, .5), (-6, -12, 1.2))] if fallen else legs; b.rods(legs, .55, GREEN, 5, fine=1.)
    if ruin: b.spoil((-7, 5, 0), (12, 11), 6, rgb(140, 128, 110), seed=4, n=13)
    if fallen: b.spoil((-14, 3, 0), (13, 13), 5.4, rgb(140, 128, 110), seed=4, n=13); b.spoil((20, 3, 0), (13, 14), 4.4, rgb(140, 128, 110), seed=7, n=13)
    if ruin or fallen: b.litter((4, 2, 1), (18, 10), 14, lambda c: c.lay(c.all, TEAL), None, 1.8, (1., 2.6), seed=5, beams=5)
    b.on('body', lean=lean); b.casts([(q[0] * .96, q[1] * .92) for q in oval], (16.9, 18.3)); ruin and (b.on('body', lean=S), b.casts(box(-23.4, 23.3, -.7, .7), (18.8, 26.8))); b.on('body'); fallen or b.casts(box(-3.2, 3.4, -5, 4.6), (-1, H - .2)); ruin or fallen or b.casts(box(-23.4, 23.3, -.7, .7), (18, 26.8)); return b.settled()
def speaker(state):
    """Two speakers on a striped pole"""
    b = Home('cbdriveinp', 'whole', GREEN, points=256)
    def pole(c): enamel(RED, .2, 4)(c); c.lay(step(3.9, 3.3, c.a), YELLOW); c.col = c.col * (.9 + .1 * step(0, 4, c.a))[:, None]
    b.share(tank.lathe([(-1.5, .62), (10.5, .45), (10.6, 0)], 7, 0), pole, [put((0, 0, 0), UP)], fine=1.); steel = enamel(rgb(150, 152, 146), .3, 5)
    def case(c): steel(c); q = np.hypot(c.a, c.c); c.lay((np.abs(c.LN[:, 1]) > .5) * step(.55, .45, q), rgb(44, 46, 48))
    b.share(solid([[(x, y, z) for x, y in box(-.5, .5, -.68, .68)] for z in (-.85, .85)], .12), case, [put((s * 1.1, 0, 10.2)) for s in (-1, 1)], fine=1.6); b.box((-.7, .7), (-.5, .5), (10.3, 11.1), steel, w=.1, fine=1.3); b.casts(box(-.4, .4, -.4, .4), (-1, 10)); b.casts(box(-1.4, 1.4, -.5, .5), (9.5, 10.8)); return b.settled()
KINDS = dict(cbdriveinf=screen, cbdriveins=snacks, cbdriveinm=road_board, cbdriveine=toll, cbdriveinp=speaker)
