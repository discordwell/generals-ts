# The television house, on the plot of AsianTVStation: a round tower of eight sides, nearly all of pale glass in which the sky stands, with a thin white sill at each storey, that flares out to its foot, on a low broad base with a turquoise strip, two dishes before it, a tall board at its side and above that one that turns (the game turns it and the dishes: SPINNING SIGN, LARGEDISH, SMALLDISH); on the roof helicopters land
# How it falls: it does not. It has burnt out from foot to roof, black glass between its sills; on two sides some storeys are torn open, both dishes are crushed, the boards hang
from houses.asia2_rubble import *

REPLACES = names('cbntvstat'); SIZE = 1024; WHITE, GLASSY, CYAN, ROOF_, PINK, CREAM, ORANGE, YELLOW, BLUE, GREEN_ = rgb(206, 209, 206), rgb(98, 115, 123), rgb(56, 146, 164), rgb(88, 88, 84), rgb(186, 44, 92), rgb(196, 184, 158), rgb(196, 104, 42), rgb(206, 172, 56), rgb(72, 108, 180), rgb(86, 166, 78); MID = -12.
eight = lambda r, x=MID: [(x + r / math.cos(np.pi / 8) * math.cos(t), r / math.cos(np.pi / 8) * math.sin(t)) for t in np.arange(8) * np.pi / 4 - np.pi / 8]
def spared(c, on, tone, seed=3, glow=0.):
    """What fire has not taken: a white sill, the turquoise line; broken in places, sooty here and there"""
    def after():
        n = cloud(c.P, .16, seed, 4); k = on * step(.66, .58, n); c.col = mix(c.col, tone * (.72 + .5 * step(.62, .4, n))[:, None], .92 * k); c.soil = c.soil * (1 - k); glow and setattr(c, 'glow', c.glow + CYAN * (glow * k)[:, None])
    c.after = after
def bands(lit, seed, strip=False):
    """Glass from sill to sill; strip: the uppermost storey, a plain white field under a turquoise line"""
    def f(c, u, v, w, h):
        c.lay(c.all, WHITE, .55); powder(c, band(-1, h * .16, v, .1)); blotch(c, 1.05, .9, .14, seed); n = max(3, round(w / 2.9)); c.lay(.5 * band(h * .13, h * .18, v, .08), SLATE)
        if strip: c.lay(band(h - 2.2, h - .8, v, .1), CYAN); c.glow = c.glow + CYAN * (1.5 * band(h - 2.2, h - .8, v, .1))[:, None]; joints(c, (w / 4, u, 0), dark=.14, wide=.14); skyglass(c, u, v, (.15, w - .15, h * .16, h * .46), (n, 1), GLASSY, .2, rgb(168, 174, 174), lit, 3, seed); now['much'] and spared(c, band(h - 2.4, h - .7, v, .1), CYAN * 1.15); return
        skyglass(c, u, v, (.1, w - .1, h * .19, h * .97), (n, 2), GLASSY, .2, rgb(160, 168, 170), lit, 3, seed); c.lay(.35 * step(h * .8, h * .97, v), DARK); now['much'] and spared(c, step(h * .185, h * .17, v), WHITE, seed)
    return f
def hall_(c, u, v, w, h):
    c.lay(c.all, WHITE, .6); blotch(c, 1.05, .9, .14, 4); c.lay(band(h - 2.7, h - 1.1, v, .1), CYAN); c.glow = c.glow + CYAN * (1.5 * band(h - 2.7, h - 1.1, v, .1))[:, None]; skyglass(c, u, v, (.5, w - .5, h * .12, h * .66), (4, 1), rgb(96, 114, 122), .3, WHITE * .8, .9, 4, 3); c.lay(.35 * step(1.4, 0, v), DARK); now['much'] and spared(c, band(h - 2.9, h - .9, v, .1), CYAN * 1.15)
TILES = {'a': (bands(.75, 3), None), 'b': (bands(.45, 5), None), 'c': (bands(.6, 7), None), 'd': (bands(.15, 8), None), 'e': (bands(.7, 12), None), 's': (bands(0, 4, True), None), 'h': (hall_, None)}
ring = lambda i, j, n, s: 'abcde'[int(dice(i, j, s, 3) * 4.99)]; FLARE = [(28.6, 10.3, 18.5), (26.6, 18.5, 26.6), (24.6, 26.6, 34.8), (22.8, 34.8, 43), (21.4, 43, 51)]; rim_ = plaster(WHITE * 1.02, 4); flat_ = plaster(WHITE * .8)
BLOCKS = {'base': Block(oblong(-45, 45.6, -33.6, 33.6), [0, 10.3], lambda i, j, n, s: 'h', TILES, 11.3, moss(ROOF_, 5), rim_, 1., False, 3, rgb(140, 140, 134))} | {'flare%d' % k: Block(eight(r), [z0, z1], (lambda i, j, n, s, k=k: 's' if k == 0 else 'abcde'[int(dice(i, j, k, 3) * 4.99)]), TILES, 30, flat_, rim_, .7, False, 4 + k, rgb(140, 140, 134)) for k, (r, z0, z1) in enumerate(FLARE)} | {
          'neck': Block(eight(18.3), [51, 63], lambda i, j, n, s: 'b', TILES, 20, None, None, .1, False, 10), 'head': Block(eight(21.6), [63, 71, 79, 87, 95, 103, 110.6], lambda i, j, n, s: 's' if s == 5 else ring(i, j, n, s), TILES, 30, moss(ROOF_ * .75, 6), rim_, .5, False, 11, rgb(140, 140, 134)),
          'wing': Block(oblong(4, 41.6, -17, 17), [10.3, 20.6], lambda i, j, n, s: 'a', TILES, 11, flat_, rim_, .7, False, 12), 'wing2': Block(oblong(4, 31.4, -12.4, 12.4), [20.6, 27, 33.4], lambda i, j, n, s: 'b', TILES, 11, moss(ROOF_, 5), rim_, .8, False, 13)}
GROUND = oblong(-45.4, 46, -34, 34)
FIRES = {'damaged': [(-26, -20, 90, 12), (-12, -22, 62, 12), (8, 10, 100, 12), (36, 10, 20, 12), (-30, 14, 80, 12)], 'ruin': [(-16, -22, 92, 22), (6, -16, 72, 20), (-34, -6, 60, 20), (8, 14, 84, 20), (-12, -28, 26, 18), (28, 0, 33, 16), (30, -34, 6, 14)], 'rubble': [(-12, 0, 6, 26), (30, 0, 6, 16)]}
GAPS = {'damaged': dict(head={(6, 0, 1), (7, 0, 1)}), 'ruin': dict(head={(6, 0, 2), (6, 0, 3), (7, 0, 1), (7, 0, 2), (7, 0, 3), (5, 0, 0), (1, 0, 2), (2, 0, 2)}, flare3={(6, 0, 0)}, flare2={(6, 0, 0), (5, 0, 0)}, wing2={(0, 1, 0), (0, 1, 1)})}
def pad(c):
    """Where helicopters land: a ring, and four wedges that point to its middle"""
    c.lay(c.all, rgb(44, 42, 42), .8); x, y = c.x - MID, c.y; r, a = np.hypot(x, y), np.arctan2(y, x); k = np.abs((a / (np.pi / 2) + .5) % 1 - .5) * np.pi / 2 * r; wedge = np.maximum(k - (r - 3.4) * .42, np.maximum(3.6 - r, r - 9.6)); mark = np.minimum(np.abs(r - 13.4) - .9, wedge); c.lay(step(.15, -.15, mark), ORANGE * 1.06); c.glow = c.glow + ORANGE * (.9 * step(.15, -.15, mark))[:, None]; c.lay(step(18.4, 18.7, np.maximum(np.maximum(np.abs(x), np.abs(y)), (np.abs(x) + np.abs(y)) * .707)), WHITE * .8); blotch(c, 1.1, .84, .2, 4); c.lies -= .62 * step(.5, -.3, mark)          # in snow the marks show through

@seasons(REPLACES)
def make(state='whole'):
    gone, hit, ruin = state == 'rubble', state == 'damaged', state == 'ruin'; b, up = house('cbntvstat', state, BLOCKS if not gone else {k: BLOCKS[k] for k in ('base', 'flare0', 'flare2', 'wing')}, (GROUND, concrete(WHITE * .85, (8, 8))), FIRES.get(state, ()), gaps=GAPS.get(state), burns=1.25 if state == 'ruin' else 1., kinds=6, colour=WHITE * .9); strewn(b, GROUND, 60, 12.)
    marks = dict(shine=1.35, frame=1.2, thick=1.6); tall_ = ['lamp', 'sun', 'wave']; wide_ = ['burst', 'flower', 'fish']
    if gone:                                                             # the stump of the tower, black with white sills, out of which rusty girders stand; the coloured board leans on it, and round the foot runs what is left of the turquoise line
        crown(b, BLOCKS['base'], 10.3, .9, 5, {0: 10, 1: 9, 2: 12, 3: 10}, None, {0: 9.5, 1: 6, 2: 10, 3: 7}, .34, teeth=11.3, rough=.5); k = BLOCKS['head']; crown(b, k._replace(plan=eight(20.6), levels=[0, 6.6, 13.2, 19.8, 26.4, 33, 40]), 27, 1.3, 9, {0: 35, 1: 22, 2: 31, 3: 24, 4: 29, 5: 39, 6: 25, 7: 20}, None, None, .5, teeth=5.6, rough=1.8)
        hill(b, (-44, 44.6), (-32.6, 32.6), 3.4, [(MID, 0, 18, 27), (28, 3, 9, 17)], (WHITE * .8, WHITE * .5, GLASSY * .6, rgb(40, 40, 42)), 5, 6.4, 1.8, rgb(44, 44, 46)); girders(b, [((-19, -6, 8), (-18, -9, 53)), ((-7, 3, 8), (-5, 5, 49)), ((-12, -11, 8), (-9, -14, 43)), ((-15, 9, 8), (-19, 13, 38))], 1.9)
        lay_board(b, (-33, -21, 17), 46, -38, 42, 20, YELLOW, [PINK, BLUE, GREEN_], wide_, roll=16, edge=ORANGE, frame=1.2, thick=1.6); lay_board(b, (14, -24, 11), 62, 30, 24, 15, CREAM, PINK, ['sun', 'wave'], roll=-12, edge=ORANGE, frame=1.)
        since = len(b.pieces); b.dish((26, -10, 15), 11, -50, 52, .3, WHITE * .7, WHITE * .4, 12); crumple(b, since, 3.6, .16); b.tube([(24, 6, 10), (33, 12, 25), (43, 18, 36)], [1.1, .7, .2], WHITE * .6, 5, fine=.5)
        for at, size, tip, t in (((14, 14, 12), (20, 12), (18, 12), 24), ((30, 20, 10), (16, 11), (-16, 14), -20), ((-34, 18, 10), (18, 12), (20, -14), 40)): slab_of(b, at, size, tip, t, plaster(WHITE * .7), 1.4, int(t) % 7)
        return b
    nail(b, in_bays(BLOCKS['head'], {k: [(.3, .56, 7, 5), (.72, .56, 7, 5)] for k in 'abcde'}) + [q for k in range(5) for q in in_bays(BLOCKS['flare%d' % k], {k_: [(.3, .56, 8, 5), (.7, .56, 8, 5)] for k_ in 'abcde'})], .6, rgb(206, 180, 128), 5); coils(b, round_rim(BLOCKS['base'].plan, 11.3, 4) + round_rim(eight(20.6), 111., 5, 1.5, .7))
    b.add([panel(put((0, 0, 110.72)), eight(20.4))], pad, fine=.8)
    # Two dishes on their posts; the game turns them about their hubs
    steel_ = lambda c: (c.lay(c.all, rgb(150, 152, 150), .5), blotch(c, 1.06, .9, .2))
    if not ruin:
        for name, hub, r, turn, pitch in (('LARGEDISH', V(13.4, -9.4, 45.3), 12.6, -47, 32), ('SMALLDISH', V(22., 7.8, 46.1), 8., 55, 34)):
            d = V(math.cos(math.radians(turn)) * math.cos(math.radians(pitch)), math.sin(math.radians(turn)) * math.cos(math.radians(pitch)), math.sin(math.radians(pitch))); b.on('body'); b.round([(0, 2.1), (1., 1.5), (hub[2] - 35.4, 1.2), (hub[2] - 33.4, 1.5), (hub[2] - 33.4, 0)], put((hub[0], hub[1], 33.3), UP), steel_, 8, w=.1, fine=.6); b.on(name); b.round([(-1.6, 0), (-1.6, 1.6), (1.6, 1.3), (2.6, .9), (2.6, 0)], put(hub, turned(('y', -pitch), ('z', turn))), steel_, 8, w=.1, fine=.6); b.dish(hub + d * 2.8, r, turn, pitch, .3, lambda c: (c.lay(c.all, WHITE * .96, .55), c.lay(.3 * step(.3, .15, np.abs((np.hypot(c.b, c.c) / 2.6 + .5) % 1 - .5) * 2.6), SLATE)), WHITE * .72, 20); b.on('body')
    else:                                                                # both dishes crushed: one lies folded against the tower's foot, the other on its face
        since = len(b.pieces); b.dish((17, -12.5, 33), 12.6, -52, 42, .3, WHITE * .6, WHITE * .35, 14); b.dish((23, 9, 36.5), 8, 60, 82, .3, WHITE * .55, WHITE * .35, 12); crumple(b, since, 4.6, .14); b.rods([((13.4, -9.4, 33), (15, -11, 41)), ((22, 7.8, 33), (23.4, 9, 37))], 1.1, rgb(130, 130, 126), 6)
    b.tube([(25, 0, 33), (25, 0, 60), (25, 0, 87)] if not ruin else [(25, 0, 33), (26.4, -.6, 50), (29, -2, 70)], [1.5, .8, .2], WHITE, 7, fine=.5)
    # The tall board at the side, and the one that turns above it
    if not ruin:
        b.lean = put((-44.8, 0, 45.6), turned(('x', 0 if state == 'whole' else 3), ('y', 0 if state == 'whole' else -3))); board(b, facing(-9.8, -.8, 0, -90), 19.6, 61.5, CREAM, PINK, tall_, edge=ORANGE, **marks); b.lean = np.eye(4); b.rods([((-34, 0, z), (-44, 0, z)) for z in (68, 84, 100)], .8, WHITE * .8, 5); b.box((-55, -34.6), (-1, 1), (44.6, 46), WHITE * .7, w=.2, fine=.5)
        b.round([(106.6, 1.6), (114.6, 1.6), (114.6, 0)], put((-52.2, -.4, 0), UP), steel_, 8, w=.1, fine=.6); b.on('SPINNING SIGN'); b.lean = put((-52.2, -.4, 127.2), turned(('y', -5), ('z', 39))); board(b, facing(-23.6, .8, -10.6, -90), 47.2, 21.2, YELLOW, [PINK, BLUE, GREEN_], wide_, edge=ORANGE, **marks); b.lean = np.eye(4); b.on('body')
        b.casts(oblong(-54, -36, -.8, .8), (46, 106))
    else:
        b.lean = put((-44.8, 0, 45.6), turned(('x', 7), ('y', -5))); since = len(b.pieces); board(b, facing(-9.8, -.8, 0, -90), 19.6, 52, CREAM, PINK * 1.1, tall_, edge=ORANGE, **marks); b.lean = np.eye(4); tear(b, since, [(-36, -1, 96, 7.), (-55, -1, 74, 4.)], fine=3.); b.rods([((-30, 0, z), (-44, 0, z)) for z in (60, 74)], .8, WHITE * .6, 5); b.casts(oblong(-54, -36, -.8, .8), (46, 90)); since = len(b.pieces); b.lean = put((-55, -5, 103), turned(('y', 33), ('x', -9), ('z', 39))); board(b, facing(-20, .8, -10.6, -90), 41, 21.2, YELLOW, [PINK, BLUE, GREEN_], wide_, edge=ORANGE, **marks); b.lean = np.eye(4); tear(b, since, [(-38, 8, 92, 8.), (-64, -17, 117, 6.)], fine=3.); b.rods([((-34, 0, 100), (-56, -4, 104))], .9, WHITE * .6, 5); b.lean = np.eye(4)
    for x, y in ((38, 24), (38, -25), (-38, 26)): up('base', x, y, 4) and b.vent((x, y, 10.3), (7, 5, 3), paint=WHITE * .8)
    return b
