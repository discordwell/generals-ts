# The night club, on the plot of AsianNightClub: a tall house of dark violet glass; its back falls away in one slope down to the street, its front is cut away aslant over the door, its right side is of pale tiles with rows of windows over golden sills, red boxes one above the other at the cut corner; a stair tower at its side in orange, white and blue with a board on top and a tall yellow and green one standing out over the street, a slender shaft on the roof with a red sign, and over the door two red glasses of light that meet again and again (the game moves them: GLASSES TOGETHE, GLASSES APART)
# How it falls: burnt out, its slope of glass has burst and lies open, the shaft leans, the board on the stair tower has gone over backwards
from houses.asia2_rubble import *

def models(state): return [f'cbniteclub_{state}{k}'.rstrip('_') for k in ('', 's', 'n', 'sn')]
SIZE = 1024; REPLACES = {'whole': models('') + ['cbniteclub_ng'], 'damaged': models('d') + ['cbniteclub_dng'], 'held': ['cbniteclub_g', 'cbniteclub_sg', 'cbniteclub_sng'], 'held_damaged': ['cbniteclub_dg', 'cbniteclub_dsg', 'cbniteclub_dsng'], 'ruin': models('e'), 'rubble': models('r')}        # with men inside the game has only one of the two pictures of the glasses
VIOLET, LINE, ROOF_, RIM, ORANGE, BLUEISH, PALE, INK, RED_, YELLOW = rgb(74, 59, 93), rgb(40, 34, 56), rgb(118, 114, 108), rgb(86, 78, 100), rgb(178, 90, 46), rgb(112, 138, 158), rgb(192, 192, 182), rgb(26, 22, 30), rgb(206, 38, 42), rgb(188, 156, 64)
def violet(seed=3, n=(2, 2), lit=0.):
    """Large panes of dark glass with a soft sky in them"""
    def f(c, u, v, w, h):
        k = step(-.2, 1.1, v / h + .15 * np.sin(u / w * 3 + seed)); c.lay(c.all, mix(VIOLET * .8, VIOLET * 1.32, k), .4); x, y = (np.abs((q * m + .5) % 1 - .5) * s / m for q, m, s in ((u / w, n[0], w), (v / h, n[1], h))); c.lay(step(.26, .12, np.minimum(x, y)), LINE); c.lies -= .5
        if lit: room_ = dice_row(u / w * n[0] + 7 * np.floor(v / h * n[1]) + seed, lit); c.glow = c.glow + LAMP * (room_ * step(.2, .4, np.minimum(x, y)) * .4)[:, None]
    return f
def small_(k):
    """Two rows of little boards, each another shop's"""
    def f(c, u, v, w, h): violet(k)(c, u, v, w, h); [signboard(c, u - .8, v - z, w - 1.6, h * .3, RED_ * .8 if (k + a) % 2 else INK, INK if (k + a) % 2 else RED_ * 1.1, [['ring', 'sun', 'fan'], ['lamp', 'glass', 'lamp'], ['sun', 'flower', 'ring']][(k + a) % 3], on=field(u, v, .8, w - .8, z, z + h * .3), frame=.15, shine=1.5, edge=PALE * .8) for a, z in enumerate((h * .14, h * .56))]
    return f
FRONT = [(0, 0), (14.5, 0), (52.2, 38.9), (52.2, 51.4), (0, 51.4)]           # of the front: cut away aslant above the door
def boxes_(c, u, v, w, h):
    """The cut corner: red boxes with a white rim, each with its own shape, and between them rows of small blue windows"""
    violet(4)(c, u, v, w, 10.4); glow = V(1., .16, .13)
    for k, z in enumerate((1.2, 13.4, 25.6)): signboard(c, u - .7, v - z, w - 1.4, 7.4, RED_, PALE, [('sun', 'ring'), ('bolt', 'flower'), ('fan', 'drop')][k], on=field(u, v, .7, w - .7, z, z + 7.4), frame=.5, edge=PALE, shine=1.3); on = field(u, v, 1., w - 1., z + .3, z + 7.1); c.glow = c.glow + glow * (.55 * on)[:, None]
    for z in (9.3, 21.5): on = field(u, v, .7, w - .7, z, z + 3.4); x = np.abs((u / w * 5 + .5) % 1 - .5); c.lay(on, rgb(30, 44, 78), .4); c.lay(on * step(.1, .05, x), PALE * .6); c.glow = c.glow + V(.1, .2, .5) * (.5 * on * step(.05, .1, x))[:, None]
def tiled_(c): plaster(PALE_TILE, 5)(c); joints(c, (3.43, c.a, 0), (3.43, c.b, .2), dark=.3, wide=.17); c.col = c.col * (1 - .14 * step(.5, .68, cloud(np.c_[c.a, c.b * .1, c.a * 0], .5, 3, 3)))[:, None]
def sills_(c, u, v, w, h):
    """Four dark windows over a golden sill; by night green light in them"""
    c.lay(c.all, GOLD_, .5); c.lay(step(1.9, 2.1, v), rgb(60, 60, 64), .5); on = field(u, v, .4, w - .4, 2.3, h - .3); x = np.abs((u / w * 4 + .5) % 1 - .5) * w / 4; c.lay(on, mix(rgb(22, 28, 32), rgb(58, 76, 82), step(2, h, v)), .35); c.lay(on * step(.3, .18, x), rgb(120, 120, 120)); c.lay(.35 * step(.5, 0, v), DARK); c.lies -= on
    if now['much'] and who(c, 1.) < now['much']: splinters_(c, on, np.minimum(x, 9), GLASS_); return
    c.glow = c.glow + V(.32, 1., .22) * (.85 * on * step(.3, .5, x) * step(h, 2.2, v))[:, None]
def blue_(c, u, v, w, h): c.lay(c.all, rgb(66, 88, 98), .4); x = np.minimum(np.abs((u / w * 2 + .5) % 1 - .5) * w / 2, np.abs((v / h * 2 + .5) % 1 - .5) * h / 2); on = step(.2, .36, x); c.lay(on, rgb(62, 112, 128), .35); c.lies -= 1; c.glow = c.glow + V(.2, .72, .95) * (.8 * on)[:, None] * (now['much'] == 0)
PALE_TILE, GOLD_ = rgb(176, 174, 182), rgb(182, 148, 48)
def door_(c, u, v, w, h): violet(5)(c, u, v, w, h); pane(c, u, v, 1., w - 1., 0, h * .62, 4, True, PALE * .8, glass=rgb(70, 92, 104), colour=V(.9, .9, 1.)); c.lay(field(u, v, .4, w - .4, h * .66, h * .74), PALE)
def tower_(s):
    """Stripes that lie, orange above, white, then blue"""
    def f(c, u, v, w, h):
        z = s * 10.4 + v; col = np.where((z > 41)[:, None], ORANGE, np.where((z > 35)[:, None], PALE, BLUEISH)); c.lay(c.all, 1., .5); c.col = col * (.86 + .2 * ridges(v, 1.3))[:, None]; blotch(c, 1.05, .88, .2, 4)
    return f
TILES = {'v': (violet(3), None), 'V': (violet(5), None), 'w': (violet(7, (2, 2), .35), None), 's': (small_(0), None), 't': (small_(1), None), 'u': (small_(2), None), 'd': (door_, None)} | {'T%d' % k: (tower_(k), None) for k in range(5)}
def kind(i, j, n, s): return None if i < 2 or (i == 2 and s < 4) else 'vV'[s % 2]
LEVELS = [0, 10.4, 20.6, 30.8, 41, 51.4]
slope_end = [(16, 41), (45, 10.4), (45, 0), (16, 0)]
BLOCKS = {'house': Block(oblong(-26, 26.2, -24.9, 16.4), LEVELS, kind, TILES, 10.5, concrete(ROOF_, (10, 10), seed=5), plaster(RIM, 4), 1.4, seed=4, inside=rgb(120, 104, 112)), 'tower': Block(oblong(-36.4, -26.2, -29.2, 17.6), LEVELS[:-1] + [51.8], lambda i, j, n, s: 'T%d' % s, TILES, 12, plaster(ROOF_), plaster(ORANGE, 4), .5, False, 6, rgb(128, 118, 110))}
GROUND = oblong(-36.6, 26.4, -29.4, 45)
FIRES = {'damaged': [(4, -25, 24, 9), (26, 2, 34, 9), (-8, -4, 51, 10), (-30, -29, 30, 9), (0, 30, 26, 10)], 'ruin': [(-10, -25, 34, 12), (26, 4, 26, 12), (-8, 6, 51, 13), (-4, 28, 28, 14), (-32, -29, 24, 10), (20, -25, 46, 9)], 'rubble': [(-4, 0, 6, 20), (0, 30, 4, 14)]}
def two_glasses(c, apart, much=1.):
    """Two glasses drawn with one line of light, leaning to each other"""
    c.lay(c.all, INK, .5); u, v = c.a, c.b; r = 5.3
    for s in (-1, 1):
        t = math.radians((-9 if apart else 11) * s); x, y = (u - 12.3 - s * (6.4 if apart else 4.7)) / r, (v - 7.1) / r; x, y = x * math.cos(t) + y * math.sin(t), -x * math.sin(t) + y * math.cos(t); body = np.maximum(np.abs(x) - (y + .1) * .95, y - .86); line = np.abs(body) - .165; fill = np.maximum(np.abs(x) - (y + .1) * .95 + .16, y - .42)
        stem = np.maximum(np.abs(x) - .13, np.abs(y + .5) - .42); foot = np.maximum(np.abs(x) - .46, np.abs(y + .9) - .13); pic = soft_(np.minimum.reduce([np.maximum(line, -.12 - y), stem, foot]), .05); c.lay(.7 * soft_(fill, .05), RED_ * .62); c.lay(pic, np.minimum(RED_ * 1.25, 1)); c.glow = c.glow + V(1., .09, .07) * (1.3 * pic * much + .22 * soft_(fill, .05))[:, None]
    c.lies -= 1

def shaft_(b, M, shine=1.):
    """The sign on the shaft, seen from far: a large red figure that is no letter, a rocket of a feast over an open flower, on black, a pale seam round it by day"""
    def paint(c):
        on = (c.LN[:, 2] > .5) * 1.; c.lay(c.all, INK, .6); x = c.a - 7.4; pic, halo = 0 * x, 0 * x
        for mark, z, r in (('burst', 14., 5.5), ('flower', 5.2, 5.2)): pic = np.maximum(pic, MARKS[mark](x / r, (c.b - z) / r) * (np.hypot(x, c.b - z) < r * 1.08)); halo = np.maximum(halo, MARKS[mark](x / r / 1.13, (c.b - z) / r / 1.13) * (np.hypot(x, c.b - z) < r * 1.2))
        c.lay(on * halo, PALE); c.lay(on * pic, rgb(222, 44, 26)); c.lies -= 1; c.glow = c.glow + V(1., .17, .04) * (1.35 * shine * on * pic)[:, None] + V(1., .1, .03) * (.16 * shine * on * (1 - pic))[:, None]
    b.add(slabby((0, 14.8), (0, 19.4), (-.5, 0)), paint, M, fine=1.1)

@seasons(REPLACES)
def make(state='whole'):
    held = HELD[0]
    b, up = house('cbniteclub', state, BLOCKS if state != 'rubble' else {k: q._replace(kind=(lambda i, j, n, s: None if i == 2 and s < 4 else 'vV'[(i + s) % 2])) if k == 'house' else q for k, q in BLOCKS.items()}, (GROUND, concrete(rgb(104, 100, 108), (8, 8))), FIRES.get(state, ()), gaps={'tower': {(0, 0, 3), (0, 0, 4)}} if state == 'ruin' else (), colour=rgb(126, 116, 130), look=dict(dusty=.3)); gone, hit, ruin = state == 'rubble', state == 'damaged', state == 'ruin'; strewn(b, GROUND, 54, 9.)
    # The slope of glass behind: one sheet, and the wall below it at both ends
    if not gone:
        glass_ = lambda k: lambda c: (violet(k, (1, 1))(c, c.a % 5.22, c.b % 5.2, 5.22, 5.2), now['much'] and panes_out(c, c.a, c.b, (0, 52.2, 0, 52), (10, 10), .62 * now['much'] - .1, VIOLET)); F = upright((-26, -24.9, 0), (1., 0.)); b.add([panel(np.eye(4), FRONT)], glass_(3), F, fine=.6)
        b.add([panel(np.eye(4), [(0, 0), (30.9, 0), (30.9, 31.5)])], lambda c: (glass_(5)(c), pane(c, c.a, c.b, 17, 28.6, 0, 7, 4, True, PALE * .8, glass=rgb(70, 92, 104), colour=V(.9, .9, 1.)), c.lay(field(c.a, c.b, 16.4, 29.2, 7.4, 8.3), PALE), c.lay(.5 * step(9, 0, c.a * 1.02 - c.b) * (c.a > 9), DARK)), upright((-11.6, -15.4, 0), (1., 0.)), fine=.7)
        cut = np.array([(-11.6, -24.9, 0), (26.2, -24.9, 38.9), (26.2, -8.1, 38.9), (19.3, -15.4, 31.5), (-11.6, -15.4, 0)], float); b.add([face(cut, V(.71, 0, -.71))], lambda c: c.lay(c.all, rgb(30, 34, 46), .3), fine=.4); t = V(6.9, 7.3); wide = np.linalg.norm(t); b.add([panel(np.eye(4), [(0, 0), (wide, 0), (wide, 38.9), (0, 31.6)])], lambda c: boxes_(c, c.a, c.b, wide, 38), upright((19.3, -15.4, 0), t / wide), fine=1.)
        S = upright((26.2, -24.9, 0), (0., 1.)); b.add([panel(np.eye(4), [(16.8, 0), (41.3, 0), (41.3, 51.4), (0, 51.4), (0, 38.9), (16.8, 38.9)])], tiled_, S, fine=.55); tile_ = lambda p, w, h, at: b.share([panel(np.eye(4), oblong(0, w, 0, h))], lambda c: p(c, c.a, c.b, w, h), [S @ put((u, v, .14)) for u, v in at], fine=1.1); tile_(sills_, 16, 6.4, [(21.4, z) for z in (5.2, 17.4, 29.2, 41)]); tile_(blue_, 11, 5, [(2.8, 42.4)]); b.share(slabby((0, 16), (0, 1.9), (0, .8)), GOLD_, [S @ put((21.4, z, 0)) for z in (5.2, 17.4, 29.2, 41)], fine=.7)
        for y0, y1 in ((-29.2, -24.9), (16.4, 17.6)): [b.add([panel(np.eye(4), oblong(0, y1 - y0, 0, z1 - z0))], lambda c, k=k: tower_(k)(c, c.a, c.b, 4., 10.4), upright((-26.2, y0, z0), (0., 1.)), fine=.6) for k, (z0, z1) in enumerate(zip([*LEVELS[:-1]], [*LEVELS[1:-1], 51.8]))]          # where the stair tower stands out before the house and behind it
        since = len(b.pieces); net = np.array([[(x, y, z) for x in np.linspace(-26, 26.2, 7)] for y, z in zip(np.linspace(16.4, 45, 5), np.linspace(41, 10.4, 5))]); n = unit(V(0, 30.6, 28.6))
        def glassy(c): a = c.x + 26; s = (c.y - 16.4) * 1.46; k = step(0, 42, s); c.lay(c.all, mix(VIOLET * 1.5, VIOLET * .92, k), .35); blotch(c, 1.08, .9, .1, 4); c.lay(step(.3, .14, np.minimum(np.abs((a / 5.22 + .5) % 1 - .5) * 5.22, np.abs((s / 5.24 + .5) % 1 - .5) * 5.24)), LINE); c.lies -= .55
        b.add([grid(net, np.broadcast_to(n, net.shape))], glassy, fine=.7)
        for x, s in ((-26, -1), (26.2, 1)): b.add([panel(upright((x, 0, 0), (0., float(s))) if s > 0 else upright((x, 0, 0), (0., -1.)), [(s * y, z) for y, z in (slope_end if s > 0 else slope_end)])], lambda c: violet(3)(c, c.y % 10, c.z % 10.4, 10., 10.4), fine=.7)
        b.add([panel(upright((26.2, 45, 0), (-1., 0.)), oblong(0, 52.2, 0, 10.4))], lambda c: (violet(3)(c, c.a % 10.44, c.b, 10.44, 10.4), pane(c, c.a, c.b, 21, 31, 0, 6.6, 4, True, PALE * .8, glass=rgb(70, 92, 104), colour=V(.9, .9, 1.))), fine=.8)
        if hit or ruin: tear(b, since, [(12, 28, 28, 8)] if hit else [(12, 25, 31, 12), (-13, 31, 25, 9.5), (20, 40, 14, 6), (-4, 42, 12, 5)], fine=3.5); b.floor(oblong(-25, 25, 17, 44), .5, lambda c: (c.lay(c.all, rgb(74, 68, 76)), blotch(c, 1.3, .6, .3)), fine=.4); fallen(b, [(8, 30, .4, 10, 8, 4, 18)], rgb(112, 104, 118))
        b.cast.append(solid([[(x, 16, 0), (x, 44, 0), (x, 44, 9.6), (x, 16, 39.6)] for x in (-25, 25.2)], 0)) if state == 'whole' else b.casts(oblong(-25, 25, 16, 43), (-1, 9))
    else:                                                                # black plates on a hill, on them the red glasses and the yellow board; the blue stair tower is the highest that stands
        k = BLOCKS['house']; crown(b, k._replace(plan=oblong(-26, 26.2, -24.9, 45), kind=lambda i, j, n, s: 'vV'[(i + s) % 2]), 13, 1.8, 6, {0: 15, 1: 10, 2: 17, 3: 21}, None, {0: 7, 1: 15, 2: 9, 3: 15}, .36, teeth=5.2); crown(b, BLOCKS['tower'], 18, 1.2, 8, {0: 27, 1: 22, 2: 12, 3: 15}, None, None, .3); dark_ = (VIOLET * 1.2, rgb(150, 148, 156), rgb(84, 82, 90), rgb(40, 38, 44))
        hill(b, (-24.6, 24.8), (-23.4, 43.6), 3.5, [(-2, 2, 17, 25), (4, 30, 9, 17)], dark_, 5, 5.2, 1.8, rgb(44, 42, 48)); pane_ = lambda c, u, v, w, h: violet(3)(c, u % 5.2, v % 5.2, 5.2, 5.2)
        for at, size, tip, t in (((9, -12, 14), (19, 13), (22, 14), -24), ((-14, 10, 17), (17, 13), (-14, -20), 28), ((11, 15, 15), (18, 12), (-24, 16), 12), ((-6, 31, 12), (20, 12), (18, -12), -18), ((15, 36, 8), (14, 10), (26, 10), 40)): slab_of(b, at, size, tip, t, pane_, .7, int(t) % 9)
        b.lean = put((-3, -14, 16.5), turned(('x', -50), ('z', -14), ('y', 7))); shaft_(b, facing(-7.4, 0, -9.7, -90), 0.); b.lean = np.eye(4)
        lay_board(b, (3, 8, 23), 48, 24, 24, 11, YELLOW * 1.1, [rgb(60, 50, 44), RED_], ['sun', 'fan', 'sun'], roll=-8, edge=YELLOW * 1.3, frame=.6); lay_board(b, (16, -30, 2.2), 76, 28, 10.2, 22, INK, RED_ * 1.2, ['glass', 'lamp', 'flower'], edge=RED_ * .6); lay_board(b, (-24, -33, 3.4), 62, -36, 8.4, 24, rgb(214, 158, 42), rgb(40, 44, 78), ['ring', 'ring', 'ring'], edge=rgb(206, 190, 130)); girders(b, [((-14, -8, 12), (2, 4, 31)), ((14, 2, 12), (6, 14, 29))], .6, rgb(96, 92, 96)); return b
    # The two pictures of the glasses, one before the other in turn
    if not ruin:
        M = lambda y: facing(-7.4, y, 32.1, -90); card = lambda: slabby((0, 24.6), (0, 14.9), (-.15, 0)); b.on('GLASSES APART'); b.add(card(), lambda c: two_glasses(c, True, .55 if hit else 1.), M(-25.58), fine=1.1)
        if not held: b.on('GLASSES TOGETHE'); b.add(card(), lambda c: two_glasses(c, False, .55 if hit else 1.), M(-25.27), fine=1.1)
        b.on('body')
    else: b.add(slabby((0, 24.6), (0, 14.9), (-.15, 0)), lambda c: two_glasses(c, True, 0.), facing(-7.4, -25.4, 32.1, -90), fine=1.)
    board(b, facing(-20., -25.3, 22.6, -90), 10.2, 27, INK, RED_ * 1.1, ['glass', 'lamp', 'flower'], shine=.5 if not ruin else 0., edge=RED_ * .6); board(b, facing(-20., -25.3, 2.4, -90), 14.4, 9, YELLOW, [rgb(60, 140, 60), rgb(70, 80, 170), rgb(176, 48, 44)], ['fan', 'ring', 'sun'], shine=2.2 if not ruin else 0., edge=rgb(206, 176, 120))
    tall_ = dict(shine=1.9 if not (ruin or hit) else .9 if hit else 0.); b.lean = np.eye(4) if not ruin else put((-31.5, -29.3, 26), turned(('y', 6), ('x', -7))) @ put((31.5, 29.3, -26))          # the tall board that one sees from afar: yellow above, green below
    flagboard(b, -31.5, -29.2, 17.2, -90, 8.4, 33.4, rgb(214, 158, 42), rgb(40, 44, 78), ('discs', 5), edge=rgb(206, 190, 130), **tall_); flagboard(b, -31.5, -29.2, 3., -90, 8.4, 13.8, rgb(84, 188, 48), rgb(44, 60, 40), ('foot',), edge=rgb(180, 206, 120), **tall_); b.lean = np.eye(4)
    lean_ = ('y', {'whole': 0, 'damaged': -12, 'ruin': 62}[state]); b.lean = put((-31.4, -6, 52.4) if ruin else (-31.4, -6, 51.6), turned(lean_)); gantry(b, 0, 0, 0, 180, 24, 13, 1.6, rgb(48, 44, 40), [YELLOW, rgb(190, 104, 60)], ['glass', 'sun', 'glass'], legs=3, deep=6, shine=.35, both_=False); b.lean = np.eye(4)
    board(b, facing(-36.6, 0, 20, 180), 11.6, 31, INK, [RED_, YELLOW], ['fan', 'flower', 'lamp'], shine=.3, edge=RED_ * .7)
    b.lean = put((18, -13, 51), turned(('y', {'whole': 0, 'damaged': 3, 'ruin': -11}[state]), ('x', 0 if not ruin else 5))) @ put((-18, 13, -51)); b.stack([(12.8, -21.9), (24, -21.9), (24, -4.9), (12.8, -4.9)], [(50, 0), (74, 1.2)], lambda c: (plaster(mix(VIOLET, PALE, np.full(1, .2)) * .8, 5)(c), joints(c, (5.6, c.s, 0), (5.6, c.t, 0), dark=.2)), w=.2, fine=.6); not ruin and b.casts(oblong(14, 23, -20.5, -6), (51, 73)); b.fan((18.4, -9.4, 73.9), 2.2, None, PALE * .8, high=.4); b.fan((18.4, -16.6, 73.9), 2.2, None, PALE * .8, high=.4)
    b.lean = b.lean @ put((24.1, 0, 52.6), turned(('y', -3))); shaft_(b, facing(0, -20.9, 0, 0), 1. if state == 'whole' else .6 if hit else 0.); b.lean = np.eye(4)
    coils(b, round_rim(oblong(-26, 26.2, -24.9, 16.4), 52.4, 4) + [((-22, -32), (2, -32.4), .2), ((29.6, -2), (29.4, 24), .2)])
    b.box((-14.4, 2.4), (-9.8, 2.2), (51, 56.6), plaster(PALE * .9, 4), w=.3, fine=.6); b.fan((-10, -3.8, 56.4), 2.9, None, PALE * .8, high=.6); b.fan((-2.4, -3.8, 56.4), 2.9, None, PALE * .8, high=.6); duct(b, (-2.4, 2, 51.4), (-2.4, 13, 51.4), 4, 3.2)
    return b
