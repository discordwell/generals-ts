# The house with the green shutters, the one that stands most often in these towns: two tall storeys of grey plaster, stained by rain and come off down to the bricks in a belt between them; three openings in each row, white frames, green shutters, a green door in the middle of every long side, a drain pipe beside it, washing on a line, and moss on the flat roof behind a low rim
# How it falls: its roof has come down between its walls, and these have given way in the middle of the front
from houses.asia2_rubble import *

REPLACES = names('cbnaptunit'); WALL, BRICK, WHITE, GREEN_, NIGHT_, CAP, PIPE = rgb(156, 154, 145), rgb(158, 126, 106), rgb(188, 188, 180), rgb(36, 70, 66), rgb(30, 34, 36), rgb(122, 120, 112), rgb(88, 66, 58)
PLAN, HIGH, RIM = oblong(-11.9, 20.3, -12.5, 12.5), 32.6, 1.9; GROUND = oblong(-12.2, 20.6, -12.8, 12.8)
def coat(i):
    """Grey plaster: wide dark fields where rain has run, pale ones where it was mended; bare bricks in a belt between the storeys and here and there above"""
    def f(c):
        P, v = c.P * V(1, 1, .7), c.b; c.lay(c.all, WALL, .95); n = cloud(P, .06, 21 + i, 4); c.col = c.col * (1 - .42 * step(.48, .62, n))[:, None]; c.lay(.5 * step(.47, .36, n), WALL * 1.16); run = cloud(np.c_[c.a, v * .07, c.a * 0 + i], .6, 24, 3); c.col = c.col * (1 - .22 * step(.5, .7, run) * step(6, 30, v))[:, None]
        k = cloud(c.P * V(1, 1, 1.5), .13, 41 + i, 5) - .585 + .13 * np.exp(-((v - 13.2 - 1.5 * np.sin(c.a * .35 + i)) / 3.6) ** 2) + .05 * step(29, 33, v); bare = step(-.008, .012, k); c.lay(.8 * step(-.05, -.01, k), WALL * 1.24); tone = one(np.floor(v / .95), np.floor(c.a / 2.2 + .5 * (np.floor(v / .95) % 2)), 3); c.lay(bare, BRICK * (.84 + .4 * tone)[:, None], .95); c.lay(bare * step(.24, .1, np.abs(v / .95 % 1 - .5) * -1 + .5) * .6, WALL * 1.1)
        c.lay(.4 * step(3.5, 0, v + 2 * (run - .5)), rgb(70, 66, 58)); c.lay(.5 * step(HIGH + .2, HIGH + 1.9, c.z) * (np.abs(c.N[:, 2]) < .5), NIGHT_); c.lay(c.N[:, 2] > .5, CAP)
    return f
def framed(c, u, v, w, h): c.lay(c.all, WHITE, .8); blotch(c, 1.06, .8, .5, 4); c.lay(.3 * step(.5, .2, v), NIGHT_)
def shut_(c, u, v, w, h): framed(c, u, v, w, h); leaves(c, u, v, .6, w - .6, .7, h - .9, GREEN_)
def ajar_(c, u, v, w, h): framed(c, u, v, w, h); on = field(u, v, .6, w - .6, .7, h - .9); c.lay(on, NIGHT_ * .7); c.lay(on * band(w * .2, w * .34, u, .2) * .6, rgb(112, 84, 62)); c.glow = c.glow + EVENING * (.5 * on * (now['much'] == 0))[:, None]; c.lies -= on; leaves(c, u, v, w * .66, w - .6, .7, h - .9, GREEN_ * 1.1); now['much'] and tongue(c, u, v, .6, w - .6, h - .9, 3)
def grille_(c, u, v, w, h, lit=False):
    """A window of the ground floor: its dark leaves stand open beside it, behind the bars a pale curtain"""
    pane(c, u, v, w * .25, w * .75, .7, h - .6, 2, lit, WHITE * .9, rgb(170, 172, 168), NIGHT_ * 1.6, 2, EVENING); [leaves(c, u, v, *q, .6, h - .5, NIGHT_ * 1.15) for q in ((.15, w * .23), (w * .77, w - .15))]
def door_(c, u, v, w, h): framed(c, u, v, w, h); on = field(u, v, .7, w - .7, 0, h - .9); c.lay(on, GREEN_ * 1.25 * (.85 + .2 * step(0, 6, v))[:, None], .6); c.lay(on * step(.14, .06, np.minimum(np.abs(np.abs(u - w / 2) - 1.) , np.abs(v - h * .5) + (np.abs(u - w / 2) > 1.) * 9)), GREEN_ * .55); c.lay(on * step(.3, .15, np.hypot(u - w * .74, v - 3.8)), WHITE * .8); c.lies -= on
UP, LOW = (5.4, 9.8), (7., 8.6)
ROWS = {0: (6, 16.4, 26.8), 2: (5.4, 15.8, 26.2), 1: (6, 19), 3: (6, 19)}
BLOCKS = {'house': Block(PLAN, [0, 15.4, HIGH], lambda *q: None, {}, 8., moss(rgb(74, 88, 72), 4), lambda c: coat(0)(c), RIM, False, 3, rgb(140, 130, 112))}
FIRES = {'damaged': [(4, -12, 26, 8), (16, -10, 33, 8), (20, 4, 14, 7)], 'ruin': [(4, -12, 24, 12), (-8, 10, 30, 10), (20, 0, 20, 10), (4, 2, 20, 12)], 'rubble': [(0, 0, 4, 12)]}

@seasons(REPLACES)
def make(state='whole'):
    ruin, hit = state == 'ruin', state == 'damaged'; b, up = house('cbnaptunit', state, BLOCKS, (GROUND, concrete(rgb(140, 134, 120), (6, 6))), FIRES.get(state, ()), open_=('house',) if ruin else (), colour=rgb(160, 152, 138))
    strewn(b, GROUND, 40, 7.)
    if state == 'rubble':                                                # two corners stand like horns, between them its mossy roof and its green shutters
        crown(b, BLOCKS['house'], 7.5, 1.6, 5, {0: 20, 1: 5, 2: 18, 3: 8}, None, {0: 4, 1: 7, 2: 6}, .55, paint=walled(coat, {i: [(u, 2.2) for u in r] for i, r in ROWS.items()}, (4.4, 8.), WHITE * .7)); at = hill(b, (-10.6, 19), (-11.2, 11.2), 2.6, [(3, 1, 7.5, 15)], (BROKEN * .8, BRICK * .8, WALL * .6, rgb(74, 88, 72)), 5)
        slab_of(b, (9.5, 3.5, 9.6), (13, 10), (17, -12), 24, BLOCKS['house'].roof, 1.2, 4); slab_of(b, (-3.5, 2, 10.4), (11, 8), (-15, 18), -28, BLOCKS['house'].roof, 1.2, 7); slab_of(b, (11.5, -7, 7.6), (5.4, 10.2), (26, 6), -24, door_, .5)
        for x, y, z, t in ((2, -6, 10, 40), (-5.5, -6.5, 7.4, -15), (4.6, -3.4, 10.6, 75)): slab_of(b, (x, y, z), (2.6, 8.6), (16, 14), t, GREEN_ * 1.7, .35)
        stones(b, 4, 0, 5, (13, 10), 12, WALL * .75, 4, (1.6, 4.2), 5); return b
    wall(b, PLAN, 0, HIGH, coat, fine=.8); spots = lambda f, z: [(i, u, z) for i, r in ROWS.items() for k, u in enumerate(r) if f(i, k)]
    middle = lambda i, k: i % 2 == 0 and k == 1
    set_(b, PLAN, spots(lambda i, k: (i * 2 + k) % 3 != 0, 18.), shut_, UP); set_(b, PLAN, spots(lambda i, k: (i * 2 + k) % 3 == 0, 18.), ajar_, UP); set_(b, PLAN, spots(lambda i, k: not middle(i, k) and i % 2, 2.2), grille_, LOW); set_(b, PLAN, spots(lambda i, k: not middle(i, k) and i % 2 == 0, 2.2), lambda *q: grille_(*q, True), LOW); set_(b, PLAN, spots(middle, 0), door_, (5.4, 10.2))
    sill = lambda c: (plaster(WHITE, 3)(c), streaks(c, 99, .3)); q = flatly(PLAN); d = np.roll(q, -1, 0) - q; at = lambda i, u, z: upright((*q[i], 0), d[i] / np.linalg.norm(d[i])) @ put((u, z, 0))
    b.share(slabby((-3., 3.), (-.45, .1), (-.1, .5)), sill, [at(i, u, 18.) for i, r in ROWS.items() for u in r], fine=.8); b.share(slabby((-2.9, 2.9), (0, .5), (-.1, .4)), sill, [at(i, u, 27.7) for i, r in ROWS.items() for u in r], fine=.8); b.share(slabby((-3.2, 3.2), (-.2, .7), (-.1, .9)), concrete(WHITE * .8), [at(i, ROWS[i][1], 0) for i in (0, 2)], fine=.7)
    if not ruin:
        for i, u in ((0, 11.4), (2, 21)): M = at(i, u, 0); b.tube([v_lean(M, V(0, h, .45)[None])[0] for h in (33.2, 20, 12.4)] + [v_lean(M, V(.3, 11.6, 1.2)[None])[0]], .34, PIPE, 5, fine=.6)
    nail(b, in_walls(PLAN, spots(lambda i, k: True, 18.), UP) + in_walls(PLAN, spots(lambda i, k: not middle(i, k), 2.2), LOW), .82, rgb(216, 140, 48), 5); coils(b, round_rim(PLAN, 34.4, 3) + [((-9, -16), (1, -16.2), .2), ((9, -16.2), (19, -16), .2), ((23.8, -8), (23.6, 10), .2)])
    if not ruin:                                                         # washing before the narrow side that one sees
        hues = [rgb(58, 54, 96), rgb(70, 62, 110), rgb(44, 44, 72), rgb(168, 164, 158), rgb(60, 58, 104)]; M = at(1, 12.5, 15.2); b.add([grid(np.array([[(-8.4, .2, 1.5), (8.4, .2, 1.5)], [(-8.4, 0, 1.5), (8.4, 0, 1.5)]]), np.broadcast_to(V(0, 1., 0), (2, 2, 3)))], PIPE, M, fine=.4)
        for k, hue in enumerate(hues): x, h = -8. + 3.3 * k, (3.6, 4.2, 3., 3.8, 4.4)[k]; b.add([grid(np.array([[(x, 0, 1.5), (x + 2.8, 0, 1.5)], [(x, -h, 1.7), (x + 2.7, -h, 1.7)]], float), np.broadcast_to(V(0, .2, .98), (2, 2, 3)))], hue, M, fine=.7)
        crate_vent(b, (12.4, 17.3), (2, 5), 32.6, 2.2); b.box((-7.6, -4.1), (-8.4, -4), (32.3, 35.4), lambda c: (planks(rgb(120, 78, 60), 1.)(c)), w=.2, fine=.7)
        b.lean = put((-1, 5, 32.6), turned(('y', 16 if hit else 0))); comb(b, (0, 0, 0), 5.6, 7, 25, 6, 4); b.lean = np.eye(4)
    if ruin:
        k = BLOCKS['house']; parapet(b, k); shell(b, k, 11, rgb(150, 142, 124), (4.4, 2.6, 4.9, 10.6), edge=CAP * 1.3); roof_ = k.roof; b.floor(oblong(-10.5, 19, -11, 11), 11.2, floor_(BROKEN * .6), fine=.4)
        plate(b, torn_field(-10.4, 5.4, -11, 11, (1, 2), 3), 23, (-.36, .05), roof_); plate(b, torn_field(6.8, 18.8, -11, 11, (0, 3), 8), 22.5, (.42, -.08), roof_); debris(b, (5.5, 0, 12), (8, 9), 16, (1.6, 4.), plaster(BROKEN * .8), 5, 3.); b.casts(oblong(-9, 17, -9, 9), (-.5, 17))
        b.lean = put((-4, 3, 25), turned(('y', 24), ('x', 8))); b.box((-2, 2), (-2.4, 2.4), (-.3, 2.8), planks(rgb(96, 66, 52), 1.), w=.2, fine=.7); b.lean = put((14, 4, 24), turned(('y', -26))); crate_vent(b, (-2.4, 2.4), (-1.5, 1.5), 0, 2.); b.lean = np.eye(4)
        bent(b, [(-12.7, -13, 0), (2, -13, 7.5), (21, -13, 1.), (21, 13, 0), (6, 13, 2.5), (-12.7, 13, 0)], [(0, 1, 5), (1, 4, 5), (1, 2, 4), (2, 3, 4)], 13, 33)
    elif hit: bent(b, [(-12.7, -13, 0), (2, -13, 2.6), (21, -13, 0), (21, 13, 0), (6, 13, .6), (-12.7, 13, 0)], [(0, 1, 5), (1, 4, 5), (1, 2, 4), (2, 3, 4)], 15, 33)
    return b
