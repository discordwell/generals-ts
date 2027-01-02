# The car dealer, on the plot of AsianDealership: a white hall, all glass to the street and its corner cut away below the roof; a line of bright green round the whole roof and one below it, which by night are seen from afar; strings of coloured pennants round the roof, and before the glass a round stand on which a car turns (the game turns it: TURNTABLE, and on it SPORTS CAR)
# How it falls: its glass hall is crushed below the corner to the street, and roof, boards and green line come down there in one long slope; the line still runs all round, bent and sooty
from houses.asia2_rubble import *

SIZE = 1024; REPLACES = names('cbndealers'); WHITE, GREEN_, ROOF_, YELLOW, BLUE, CYAN, FRAME_ = rgb(196, 200, 191), rgb(30, 132, 60), rgb(150, 150, 139), rgb(198, 176, 70), rgb(58, 104, 158), rgb(72, 156, 166), rgb(64, 84, 78)
def line_(c, on, lit=1.):
    """The bright green line: where the house has burnt it is sooty, and green all the same"""
    c.lay(on, rgb(44, 168, 74), .5); c.glow = c.glow + V(.16, 1.3, .3) * (lit * on * (now['much'] == 0))[:, None]; c.lies -= 1.2 * on
    if now['much']: n = cloud(c.P, .35, 15, 4); c.col = c.col * (1 - on * (.16 + .6 * step(.5, .68, n)))[:, None]
def rim_(c):
    """The rim of the roof, grey with a broad green line on top: that is what one sees from above, by day and by night"""
    plaster(rgb(112, 106, 100), 4)(c); line_(c, step(.5, .8, c.N[:, 2]))
SHOP, TOP = [(-21.4, -30.8), (-4.4, -30.8), (23., -3.6), (23., 28.4), (-21.4, 28.4)], oblong(-21.4, 23., -30.8, 28.4); AT = V(19.5, -27.8, 6.5)
def glassy(lit, seed):
    def f(c, u, v, w, h): c.lay(c.all, FRAME_, .5); pane(c, u, v, .25, w - .25, .8, h - .6, 2, lit, FRAME_ * 1.5, across=1, glass=rgb(84, 112, 120), colour=V(1.25, 1.2, .74)); c.lay(field(u, v, .9, w - .9, 1.2, h * .34) * .35, rgb(96, 82, 64)); c.glow = c.glow * (.72 + .4 * step(.4, .6, cloud(c.P, .3, 6, 3)))[:, None]; c.lies -= 1
    return f
def sheet_(c, u, v, w, h): c.lay(c.all, WHITE, .6); blotch(c, 1.04, .9, .14, 4); joints(c, (2.45, u, 0), dark=.2, wide=.2); c.lay(.4 * step(2, 0, v), DARK)
def door_(c, u, v, w, h): sheet_(c, u, v, w, h); shutter(c, u, v, 1., w - 1., .2, 11.4, rgb(144, 150, 146)); c.lay(field(u, v, .6, w - .6, 11.5, 12.3), GREEN_)
def belt_(board_):
    """The white field below the roof, green above and below; at the front with a board of cars"""
    def f(c, u, v, w, h):
        c.lay(c.all, WHITE * 1.04, .6); blotch(c, 1.04, .92, .14, 5); c.lay(band(-1, 1.1, v, .1) + band(h - 1., h + 1, v, .1), GREEN_)
        if board_: signboard(c, u - .6, v - 1.8, w - 1.2, h - 3.4, YELLOW, BLUE, ['car', 'sun', 'car'][:max(1, round(w / 7))], on=field(u, v, .6, w - .6, 1.8, h - 1.6), frame=.2, edge=BLUE, shine=1.5)
        else: c.glow = c.glow + V(.1, .9, .2) * (.5 * (band(-1, 1.1, v, .1) + band(h - 1., h + 1, v, .1)))[:, None]
    return f
TILES = {'g': (glassy(True, 3), None), 'G': (glassy(True, 4), None), 'w': (sheet_, None), 'd': (door_, None), 'b': (belt_(False), None), 'B': (belt_(True), None)}
BLOCKS = {'shop': Block(SHOP, [0, 18.2], lambda i, j, n, s: 'g' if i == 1 or i == 0 else 'gGd'[j % 3] if i == 2 else 'd' if i == 4 and j == 1 else 'w', TILES, 9.8, None, None, .1, False, 3, rgb(150, 150, 140)), 'roof': Block(TOP, [18.2, 26.2], lambda i, j, n, s: 'b', TILES, 11.2, concrete(ROOF_, (9, 9), seed=5), rim_, 3.2, False, 5)}
GROUND = oblong(-21.4, 31, -38, 28.4)
FIRES = {'damaged': [(8, -16, 12, 9), (0, 6, 26, 10), (23, 12, 16, 8), (-21, 8, 14, 8)], 'ruin': [(10, -18, 10, 13), (4, 4, 24, 12), (-8, 28, 14, 10), (23, 8, 12, 9), (-21, -20, 14, 9), (-4, -10, 22, 10), (14, 18, 24, 9)], 'rubble': [(0, 0, 4, 16)]}
def neon(b, z, lit=1.):
    """The bright line round the house: a tube that stands a little out of the wall"""
    q = flatly(TOP); d = np.roll(q, -1, 0) - q
    for i in range(4): long = np.linalg.norm(d[i]); b.add(slabby((-.7, long + .7), (z, z + .9), (-.1, .8)), calm_(lambda c: line_(c, c.all, lit)), upright((*q[i], 0), d[i] / long), fine=.8)
HUES = [rgb(196, 54, 52), rgb(206, 176, 66), rgb(62, 130, 176), rgb(74, 150, 82), rgb(150, 70, 140)]
def car(b, M, burnt=False):
    """A low sports car of no make: body, cabin, four wheels"""
    held = b.lean; b.lean = held @ M; blue, pale = rgb(70, 84, 108), rgb(176, 180, 184)
    def coat_(c): c.lay(c.all, blue if not burnt else SOOT * 1.6, .35); not burnt and c.lay(step(.5, .35, np.abs(np.abs(c.b) - 1.)) * (np.abs(c.LN[:, 2]) > .4), pale); c.lay(.6 * step(1.3, .5, c.c), DARK)
    b.hull([(-8.6, 1.3), (-8.8, 2.9), (-7.9, 3.9), (-3.4, 4.3), (3.4, 3.8), (7.9, 3.1), (8.9, 2.1), (8.7, 1.1)], [3.3, 3.4, 3.1, 3.4, 3.4, 3.1, 3.1, 3.2], coat_, w=.3, fine=1.)
    b.hull([(-4.9, 3.9), (-2.6, 6.4), (.6, 6.5), (3.6, 3.7)], [2.9, 2.2, 2.2, 2.8], lambda c: (c.lay(c.all, rgb(44, 54, 64), .25), c.lay(step(6.1, 6.3, c.c), blue if not burnt else SOOT * 1.6), c.lies.__isub__(.5)), w=.2, fine=1.)
    b.share(lathe([(-.7, 0), (-.7, 1.65), (.7, 1.65), (.7, 0)], 10, .1), lambda c: (c.lay(c.all, DARK * 1.1), c.lay(step(1.05, .9, np.hypot(c.b, c.c)), pale * (.5 if burnt else 1))), [put((x, y, 1.65), turned(('z', 90))) for x in (-5.4, 5.5) for y in (-2.9, 2.9)], fine=1.); b.lean = held

@seasons(REPLACES)
def make(state='whole'):
    gone, hit, ruin = state == 'rubble', state == 'damaged', state == 'ruin'; b, up = house('cbndealers', state, BLOCKS, (TOP, concrete(rgb(150, 148, 136), (6, 6))), FIRES.get(state, ()), gaps={'shop': {(0, 1, 0)} if hit else {(1, 1, 0), (1, 2, 0), (0, 1, 0)}} if hit or ruin else (), colour=WHITE * .96); strewn(b, GROUND, 44, 8.)
    if gone:                                                             # four low walls with the green line still on them, a black hill between, and the burnt stand with its car before it
        k = BLOCKS['roof']; green = calm_(lambda c: (c.lay(c.all, BROKEN * .5), line_(c, step(-.5, -.2, cloud(c.P, .2, 4, 3) - .8))))
        crown(b, k._replace(levels=[0, 9.6, 14.6], kind=lambda i, j, n, s: 'b' if s else 'gGw'[(i + j) % 3]), 11.5, 1.3, 5, {0: 14, 1: 8, 2: 12, 3: 16}, None, {0: 9.5, 1: 7.5, 2: 13, 3: 14}, .3, teeth=8, rough=.7, lip=green); hill(b, (-20, 21.6), (-29.4, 27), 3.2, [(-2, 2, 8.5, 20), (6, -14, 5, 12)], (WHITE * .8, WHITE * .5, ROOF_ * .7, rgb(44, 46, 46)), 5, 4.8)
        for at, size, tip, t, q in (((2, 8, 13), (20, 13), (13, -12), 24, k.roof), ((-9, -9, 9.5), (14, 11), (-18, 14), -20, k.roof), ((9, -6, 9.6), (11, 9), (24, 10), 52, k.roof)): slab_of(b, at, size, tip, t, q, 1.2, int(t) % 7)
        lay_board(b, (-3, -18, 9), 56, -14, 22, 6, YELLOW, [BLUE, CYAN, BLUE], ['car', 'sun', 'car'], roll=10, edge=rgb(40, 62, 110), frame=.5); girders(b, [((-16, 14, 6), (8, 24, 17)), ((12, -18, 5), (18, 6, 15))], .5, WHITE * .6)
    if not gone: neon(b, 25.9, 1. if state == 'whole' else .7 if hit else 0.); neon(b, 17.7, .9 if state == 'whole' else .5 if hit else 0.)
    b.lean = np.eye(4)
    eight = lambda r: [(AT[0] + r * math.cos(t), AT[1] + r * math.sin(t)) for t in np.arange(8) * np.pi / 4 + np.pi / 8]; stand = lambda c: (c.lay(c.all, WHITE, .5) if not (ruin or gone) else (c.lay(c.all, rgb(66, 66, 66), .8), blotch(c, 1.5, .35, .22, 5, .9), c.lies.__isub__(.6)), c.lay((np.abs(c.N[:, 2]) < .5) * band(2.9, 4.3, c.z, .1), CYAN), c.lay((c.N[:, 2] > .5) * step(.9, .7, c.edge), CYAN * .9), c.__dict__.update(glow=c.glow + CYAN * ((.8 if not (ruin or gone) else 0.) * (np.abs(c.N[:, 2]) < .5) * band(2.9, 4.3, c.z, .1))[:, None]))
    nail(b, in_bays(BLOCKS['shop'], {k: [(.5, .46, 8.4, 11)] for k in 'gG'}), .6, rgb(216, 148, 62), 5); coils(b, round_rim(TOP, 29.4, 5, 2.4) + [((-18, -34), (2, -34.2), .2), ((27, 6), (26.8, 25), .2)])
    before = len(b.pieces); b.slab(eight(10.4), 1.3, 2, concrete(WHITE * .8), fine=.6); b.casts(eight(11), (-.5, 6))
    if not (ruin or gone): b.on('TURNTABLE'); b.stack(eight(12.), [(1.25, 1.2), (2.6, 0), (6.5, 0)], stand, w=.3, fine=.9); b.on('SPORTS CAR'); car(b, put(AT, turned(('z', 53)))); b.on('body')
    else: b.lean = put((AT[0], AT[1], 0), turned(('y', 7), ('x', -5))) @ put((-AT[0], -AT[1], -.6)); b.stack(eight(12.), [(1.25, 1.2), (2.6, 0), (6.5, 0)], stand, w=.3, fine=.8); b.lean = np.eye(4); car(b, put((AT[0] - 2, AT[1] + 1, 6.) if ruin else (AT[0] - 1, AT[1], 5.6), turned(('x', 14), ('y', -12), ('z', 70))), True)
    if gone: return b
    stand_ = b.pieces[before:]; del b.pieces[before:]
    if state == 'whole': b.add([panel(put((0, 0, 18.25)), [(-4.4, -30.8), (23., -30.8), (23., -3.6)], (), True)], WHITE * .75, fine=.4)
    elif hit: b.add([panel(put((0, 0, 18.25)), [(-4.4, -30.8), (23., -30.8), (23., -3.6)], (), True)], WHITE * .6, fine=.4)
    if not gone: b.lean = np.eye(4); lit = 1.5 if state == 'whole' else .6 if hit else 0.; board(b, facing(-10.6, -31.3, 19.3, -90), 30., 6., YELLOW, [BLUE, CYAN, BLUE, CYAN], ['car', 'sun', 'car', 'ring'], edge=rgb(40, 62, 110), frame=.5, shine=lit); board(b, facing(23.5, -28., 19.3, 0), 22.4, 6., YELLOW, [rgb(190, 84, 40), rgb(176, 48, 44), rgb(190, 84, 40)], ['car', 'sun', 'car'], edge=rgb(40, 62, 110), frame=.5, shine=lit); b.lean = np.eye(4)
    sides = [((-20.9, -30.3), (22.5, -30.3)), ((22.5, -30.3), (22.5, 27.9)), ((22.5, 27.9), (-20.9, 27.9)), ((-20.9, 27.9), (-20.9, -30.3))]; lines = sides[1:] if hit or ruin else sides; b.lean = np.eye(4)
    if lines: b.rods([((x, y, 26), (x, y, 34.2)) for x, y in {q for k in lines for q in k}], .28, WHITE, 5)
    for k, (a, e) in enumerate(lines):                                    # strings of pennants
        a, e = V(*a), V(*e); long = math.dist(a, e); n = int(long / 3.4); d = (e - a) / long; hang = lambda t: 34. - 5.6 * t * (1 - t); tri, hues = [], []
        b.tube([(*(a + (e - a) * t), hang(t)) for t in np.linspace(0, 1, 6)], .12, FRAME_, 3, fine=.4)
        for i in range(n): t = (i + .5) / n; p = a + (e - a) * t; z = hang(t); at = np.array([(*(p - d * 1.15), z), (*(p + d * 1.15), z), (*p, z - 2.9)]); no = V(-d[1], d[0], 0); b.add([Sheet(at, np.broadcast_to(no * s, (3, 3)), np.array([(0, 2.9), (2.3, 2.9), (1.15, 0)], float), np.array([(0, 1, 2)])) for s in (-1., 1.)], (lambda c, hue=HUES[(i + k) % 5]: (c.lay(c.all, hue), setattr(c, 'glow', c.glow + hue * (.55 if state == 'whole' else .2)))), fine=.6)
    b.box((-13.4, -.8), (5.6, 19.4), (26, 29.2), plaster(WHITE * .94, 4), w=.3, fine=.6); [b.fan((x, y, 29), 2.2, None, WHITE * .85, high=.5) for x in (-10, -4.2) for y in (9, 15.8)]; duct(b, (-7, 6, 26.2), (-7, -7.6, 26.2), 3.6, 2.8); b.lean = np.eye(4)
    if ruin:
        bent(b, [(-23, -33, 4.5), (4, -33, 8.5), (25, -33, 12), (25, -4, 6.5), (25, 30, 1.5), (-23, 30, 0), (-23, 0, 1.5), (2, -4, 3.4)], [(0, 1, 7), (1, 2, 7), (2, 3, 7), (3, 4, 7), (4, 5, 7), (5, 6, 7), (6, 0, 7)], 1.5, 18.2)
        slab_of(b, (16, -24, 4.4), (17, 6), (62, 4), 44, belt_(False), .5, 4)
    b.pieces += stand_; return b
