# The town hall, on the plot of AsiaTownHall01: a square hall of red wood on a white terrace, a roof of round tiles that goes round it, a smaller storey with a gallery on top of that, and its own roof with turned-up corners and a tall finial
# How it falls: the hall has gone down on its knees at the front corner, both roofs after it, each another way; the upper one has slid off its storey and its tiles are torn
from houses.asia2_rubble import *

SIZE = 1024; REPLACES = few('cbntbuil'); STONE, CREAM, WOODEN, TILE_, JADE = rgb(182, 174, 148), rgb(184, 168, 128), rgb(128, 54, 42), rgb(104, 64, 50), rgb(54, 96, 76); MID = 2.
slab_, red = concrete(STONE, (5.2, 9), seed=3), lacquer(WOODEN)
def doors_(lit):
    """Two leaves with a lattice above a plain foot, between posts"""
    def f(c, u, v, w, h):
        red(c); on = field(u, v, 1., w - 1., .5, h - 2.4); c.lay(on, WOODEN * .72); k = (w - 2.) / 4; x = (u - 1.) % k; y = v - h * .38; grid_ = np.minimum(np.abs((x / k * 3 + .5) % 1 - .5) * k / 3, np.abs((y / 1.3 + .5) % 1 - .5) * 1.3); win = on * band(h * .38, h - 3., v, .1) * band(.35, k - .35, x, .08); c.lay(win, rgb(196, 160, 96) * .8); c.lay(win * step(.2, .1, grid_), WOODEN * .6)
        c.lay(on * step(.16, .06, np.minimum(x, k - x)), DARK); c.lay(band(h - 2., h - .5, v, .1), JADE); c.lay(band(h - 2., h - .5, v, .1) * step(.5, .62, ridges(u, 2.)), GOLD * .8); c.lay(.5 * step(h - 3.4, h - 2., v) * (v < h - 2), DARK)
        if lit: c.glow = c.glow + LAMP * (win * step(.12, .25, grid_) * .7)[:, None]
    return f
def gallery(lit):
    def f(c, u, v, w, h):
        plaster(CREAM, 4)(c); c.lay(step(.9, .7, np.minimum(u, w - u)), WOODEN); pane(c, u, v, 1.9, w - 1.9, 6.4, h - 3.2, 3, lit, WOODEN * .8, across=1); c.lay(band(h - 2.2, h + 1, v, .1), JADE * .9); c.lay(.45 * step(h - 5, h - 2.2, v), DARK); c.lies -= step(7, 5, v)
    return f
TILES = {'t': (lambda c, u, v, w, h: (slab_(c), c.lay(band(h - .8, h + 1, v, .1), np.minimum(STONE * 1.1, 1)), c.lay(.3 * step(1.6, 0, v), DARK)), None), 'd': (doors_(False), None), 'D': (doors_(True), None), 'g': (gallery(False), None), 'G': (gallery(True), None)}
TERRACE, LOW, HIGH = (oblong(-k, k, MID - k, MID + k) for k in (25.4, 18., 14.))
BLOCKS = {'terrace': Block(TERRACE, [0, 3.7], lambda i, j, n, s: 't', TILES, 13, concrete(STONE * .98, (5, 5), seed=5), plaster(STONE), .2, False), 'low': Block(LOW, [3.7, 17.], lambda i, j, n, s: 'dDd'[j % 3] if i else 'DdD'[j % 3], TILES, 12, plaster(WOODEN * .6), red, .1, False, 2, rgb(150, 120, 90)),
          'high': Block(HIGH, [17., 32.6], lambda i, j, n, s: 'gG'[dice(i, j, 5) > .45], TILES, 9.4, plaster(WOODEN * .6), red, .1, False, 3, rgb(150, 120, 90))}
GROUND = oblong(-26, 26, MID - 26, MID + 26)
FIRES = {'damaged': [(14, -10, 36, 9), (-10, -18, 12, 8), (-12, 14, 40, 8), (22, 4, 8, 7)], 'ruin': [(4, -16, 12, 12), (-12, 6, 24, 11), (14, 8, 30, 11), (-18, -16, 8, 9), (-8, -14, 30, 12), (8, 4, 38, 10), (16, -18, 18, 9)], 'rubble': [(0, 2, 6, 16)]}
HOLES = {'damaged': ([(19, -18, 19, 3.6)], [(9, -8, 38, 3.4)]), 'ruin': ([(17, -14, 20, 5.), (-16, -18, 19, 3.6), (4, 23, 19, 4)], [(5, -9, 38, 5.), (-9, 4, 38, 3.4)])}

@seasons(REPLACES)
def make(state='whole'):
    gone, ruin, hit = state == 'rubble', state == 'ruin', state == 'damaged'; b, up = house('cbntbuil', state, BLOCKS, (GROUND, slab_), FIRES.get(state, ()), gaps={'low': {(0, 1, 0), (0, 2, 0), (1, 0, 0)}} if ruin else (), colour=rgb(150, 120, 96)); strewn(b, GROUND, 44, 8., tones=(BROKEN, WOODEN * .6, CINDER, TILE_ * 1.1))
    b.steps((0, -31, 0), (0, -23, 3.7), 12.4, 4, slab_, fine=.6); [b.box((s * 7 - .8, s * 7 + .8), (-31, -23), (-1, 2.2), slab_, w=.2, fine=.6) for s in (-1, 1)]
    k, rails = 24.9, []
    for a, e in (((-k, MID - k), (-7.4, MID - k)), ((7.4, MID - k), (k, MID - k)), ((k, MID - k), (k, MID + k)), ((k, MID + k), (-k, MID + k)), ((-k, MID + k), (-k, MID - k))): rails.append((a, e))
    if ruin: rails[1] = ((7.4, MID - k), (12, MID - k)); rails[2] = ((k, MID + 4), (k, MID + k))
    if gone: rails = rails[:1] + rails[3:]
    for a, e in rails: balustrade(b, a, e, 3.7, 2.9, JADE)
    hole, top = HOLES.get(state, ([], []))
    if gone:
        crown(b, BLOCKS['low'], 7, 1.7, 4, {0: 5, 1: 9, 2: 13, 3: 11}, None, {0: 4, 1: 5}, .35); hill(b, (-17, 17), (MID - 17, MID + 17), 5.5, [(-2, 5, 8, 18), (8, -9, 4.5, 11)], (rgb(132, 132, 136), rgb(72, 74, 80), WOODEN * .9, TILE_), 6, base=rgb(60, 60, 64))          # the red hall round a hill of slate, and on it, askew, the roof with its finial
        b.lean = put((-3, 7, 13.6), turned(('z', -18), ('y', -9), ('x', 13))) @ put((0, -MID, -32.4)); since = len(b.pieces); b.sweep((-13, 13), (MID - 13, MID + 13), 32.4, 10.6, .05, 2.2, 1.6, 1.5, shingled(TILE_), lacquer(WOODEN * .9), eave=.9, n=9); tear(b, since, [(*(b.lean @ (11, -9, 36, 1))[:3], 6.)], fine=2.6); crumple(b, since, 1., .2); b.round([(0, 1.7), (.8, 1.9), (1.6, 1.), (3, 2.1), (4.4, 1.2), (5.4, .5), (11.2, .12), (11.2, 0)], put((0, MID, 42.6), turned(('y', -70))), GOLD * .6, 8, w=0, fine=.8); b.lean = np.eye(4); b.casts(oblong(-15, 9, -5, 19), (3, 19))
        slab_of(b, (10, -10, 11.4), (15, 9), (22, -8), 28, shingled(TILE_), .7, 3); slab_of(b, (-9, -12, 10.6), (13, 7), (18, 12), -14, shingled(TILE_), .7, 5); girders(b, [((-15, -13, 5), (6, -17, 12)), ((3, -3, 10), (19, 6, 14))], .85, WOODEN); girders(b, [((-21, -6, 4), (-10, -19, 6.6))], .8, JADE); return b
    ring = [(x, MID + y) for x in (-22, -7.5, 7.5, 22) for y in (-22, -7.5, 7.5, 22) if max(abs(x), abs(y)) > 20]; posts(b, ring, 3.7, 17.2, .85, lacquer(JADE))
    since = len(b.pieces); skirt(b, (-21.4, 21.4), (MID - 21.4, MID + 21.4), ((-14.2, 14.2), (MID - 14.2, MID + 14.2)), 17., 5.4, 2., 1.2, shingled(TILE_), lacquer(WOODEN)); hole and tear(b, since, hole, fine=2.4); not hole and horns(b, (-22.6, 22.6), (MID - 22.6, MID + 22.6), 18.2, 1.2, 1.5)
    [balustrade(b, a, e, 22.3, 2.5, JADE) for a, e in (((-16, MID - 16), (16, MID - 16)), ((16, MID - 16), (16, MID + 16)), ((16, MID + 16), (-16, MID + 16)), ((-16, MID + 16), (-16, MID - 16))) if not (top and (e[0] == 16 and a[0] == 16))]
    nail(b, in_bays(BLOCKS['high'], {k: [(.5, .55, 5.6, 5.4)] for k in 'gG'}) + in_bays(BLOCKS['low'], {k: [(.5, .46, 8., 6.4)] for k in 'dD'}), .55, rgb(216, 148, 62), 5); coils(b, [((-15, MID - 19), (3, MID - 19), 19.4), ((-2, MID + 19), (14, MID + 19), 19.4), ((19, MID - 12), (19, MID + 7), 19.4), ((-19, MID - 8), (-19, MID + 12), 19.4)])
    b.lean = put((-3.4, -3, 31.6), turned(('z', -7), ('y', -8), ('x', 6))) @ put((0, 0, -32.4)) if ruin else np.eye(4); since = len(b.pieces); b.sweep((-14, 14), (MID - 14, MID + 14), 32.4, 12.2, .05, 2.6, 1.8, 1.5, shingled(TILE_), lacquer(WOODEN * .9), eave=.9, n=11); top and tear(b, since, top, fine=2.4); ruin and crumple(b, since, 1.2, .22); top and b.add([panel(put((0, 0, 32.3)), oblong(-15, 15, MID - 15, MID + 15))], calm_(lambda c: (c.lay(c.all, BLACK * 1.6), c.lies.__isub__(2))), fine=.3)
    if state == 'whole': horns(b, (-15.8, 15.8), (MID - 15.8, MID + 15.8), 34, 1.2, 2.)
    b.lean = b.lean @ put((0, MID, 44.2), turned(('y', 24 if ruin else 7 if hit else 0))) @ put((0, -MID, -44.2)); b.round([(0, 1.7), (.8, 1.9), (1.6, 1.), (3, 2.1), (4.4, 1.2), (5.4, .5), (11.2, .12), (11.2, 0)], put((0, MID, 44.4), UP), lambda c: (c.lay(c.all, GOLD * .72, .5), c.lay(band(1.7, 4.2, c.a, .2), JADE * 1.1)), 10, w=0, fine=.9)
    b.lean = np.eye(4)
    b.casts(oblong(-17, 17, MID - 17, MID + 17), (17, 21)) if state == 'whole' else None
    if ruin: bent(b, [(-28, MID - 28, 5), (4, MID - 28, 9), (28, MID - 28, 13), (28, MID + 4, 8), (28, MID + 28, 3), (-28, MID + 28, 2), (0, MID, 9)], [(0, 1, 6), (1, 2, 6), (2, 3, 6), (3, 4, 6), (4, 5, 6), (5, 0, 6)], 4.2, 31)
    elif hit: bent(b, [(-28, MID - 28, .5), (28, MID - 28, 3.4), (28, MID + 28, .6), (-28, MID + 28, 0)], [(0, 1, 3), (1, 2, 3)], 5, 31)
    return b
