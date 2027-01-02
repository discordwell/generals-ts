# The two slabs of flats, on the plot of AsianApartmentComplex: long grey blocks side by side with open galleries from end to end at each storey, a short stair house at each outer end, wide brown roofs on which the rain has left its marks, and high up between them a bridge of sheet with a small roof of its own
# How they fall: both backs are broken, the one near the gap between them, the other in its middle; the galleries hang in long bows of straight pieces, the roofs lie deep inside their rims, and the bridge has come down between the houses
from houses.asia2_rubble import *

REPLACES = names('cbnaptcom'); SIZE = 1024; WALL, ROOF_, RIM, GLASSY, SHEET = rgb(146, 142, 130), rgb(107, 90, 71), rgb(158, 152, 138), rgb(96, 122, 130), rgb(98, 110, 118)
def flat_(lit, seed, cloth=None, dark=False):
    """Behind the parapet of a gallery: glass from wall to wall in the shade, here and there a curtain"""
    def f(c, u, v, w, h):
        plaster(WALL * .6, seed)(c); on = field(u, v, .35, w - .35, .3, h - 2.6); out_ = now['much'] and who(c, 2.) < now['much'] * .9; k = u / w * 4; x = np.abs((k + .5) % 1 - .5) * w / 4; n = np.floor(k); glow_ = np.modf(np.abs(np.sin(n * 7.1 + seed * 2.3)) * 437.5)[0]
        c.lay(on, mix(GLASSY * (.2 if dark else .34), GLASSY * (.5 if dark else 1.3), step(.35, .9, glow_)), .45); cloth is not None and c.lay(on * (glow_ > .6) * .85, cloth, .8); c.lay(on * step(.3, .16, x), WALL * .8); c.lay(.75 * step(h - 6.4, h - 2., v), DARK); c.lay(band(h - 2., h + 1, v, .1), WALL * 1.05); c.lies -= on
        if out_: c.lay(on, BLACK * 1.1); c.lay(on * step(.34, .2, x) * (glow_ > .5), WALL * .3); c.lay(.8 * step(.45, .6, cloud(c.P, .3, 9, 4)) * (1 - on), CINDER); return
        if lit: c.glow = c.glow + V(.86, .95, 1.) * (on * (np.modf(np.abs(np.sin(np.floor(u / w * 2) * 5.3 + seed * 3.7)) * 437.5)[0] > .3) * step(.12, .3, x) * (.66 + .3 * glow_) * step(h - 2.4, h - 4, v))[:, None]
    return f
rail_ = balcony(WALL * 1.1, 2.1, 5., .0, low=-.4, green=False)
def end_(c, u, v, w, h): old(WALL, WALL * .78, 5, .5, h)(c); joints(c, (99, u, 0), (h, v, 0), dark=.16, wide=.25); pane(c, u, v, w / 2 - 1.7, w / 2 + 1.7, 3.4, h - 2.6, 2, False, rgb(150, 150, 142))
def low_(c, u, v, w, h): old(WALL * .94, WALL * .7, 6, .5, h)(c); [pane(c, u, v, a - 2., a + 2., 3.2, h - 2.4, 2, False, rgb(140, 142, 136), glass=rgb(56, 70, 76)) for a in (w * .27, w * .73)]; c.lay(.35 * step(2.5, 0, v), DARK)
def slats(k, i, dark, seed):
    """The storeys pressed together: pale bands, between them narrow dark gaps, all bent"""
    along_, long = side_(k.plan, i)
    def paint(c): s = along_(c); z = c.z + 1.6 * np.sin(s * .07 + i) + .8 * np.sin(s * .19 + 2 * i); plaster(rgb(186, 182, 170), 4)(c); blotch(c, 1.08, .8, .12, 5); gap = np.abs((z / 5.2) % 1 - .5); open_ = step(.15, .1, gap) * step(.3, .42, cloud(np.c_[s, np.floor(z / 5.2 + .5) * 7., s * 0], .09, 6, 2)); c.lay(.5 * step(.2, .15, gap), rgb(110, 108, 100)); c.lay(.9 * open_, rgb(46, 47, 48)); sooted(c, dark, seed)
    return calm_(paint)
def door_(c, u, v, w, h): low_(c, u, v, w, h); leaves(c, u, v, w / 2 - 2.2, w / 2 + 2.2, 0, 8., rgb(88, 94, 92)); c.lay(field(u, v, w / 2 - 3.4, w / 2 + 3.4, 8.2, 9), RIM)
TILES = {'a': (flat_(True, 3), rail_), 'b': (flat_(False, 5), rail_), 'c': (flat_(True, 8, rgb(150, 132, 104)), rail_), 'd': (flat_(True, 11, None, True), rail_), 'e': (end_, None), 'E': (plain(WALL, 7, .5, WALL * .78), None), 'l': (low_, None), 'o': (door_, None), 's': (panes(WALL * .94, 1, 2.6, 2.4, 2.4, 1, (0,), coat=old(WALL * .94, WALL * .74, 5, .5)), None)}
def slab_(i, j, n, s): return ('o' if j == 2 and s == 0 and i == 0 else 'abcdbd'[int(dice(i, j, s, 3) * 6)]) if i % 2 == 0 else 'eE'[(j + s) % 2]
stair_ = lambda i, j, n, s: 's' if i in (1, 3) else 'E'; LEVELS = [0, 14.3, 28.6, 42.9, 57.2]; roof_ = moss(ROOF_, 7, deep=.45)
def stained(c): roof_(c); k = np.abs(cloud(c.P, .045, 9, 3) - .5); c.lay(.5 * step(.012, .004, k), ROOF_ * .6)
BLOCKS = {'left': Block(oblong(-94.6, -7.4, -24., 22.), LEVELS, slab_, TILES, 14.5, stained, plaster(RIM, 4), 1.6, seed=4), 'right': Block(oblong(10.6, 97.8, -25.6, 20.4), LEVELS, slab_, TILES, 14.5, stained, plaster(RIM, 4), 1.6, seed=5),
          'stair0': Block(oblong(-101.4, -94.4, -9, 7), [0, 14.3, 28.6, 42.9, 54.6], stair_, TILES, 8, plaster(RIM), plaster(RIM, 4), .8, False, 6), 'stair1': Block(oblong(97.6, 106.6, -10, 6), [0, 14.3, 28.6, 42.9, 54.6], stair_, TILES, 8, plaster(RIM), plaster(RIM, 4), .8, False, 7)}
GROUND = oblong(-95, 98, -26, 22.4)
FIRES = {'damaged': [(-46, -24, 38, 13), (40, -26, 42, 13), (-60, 0, 57, 14), (54, 4, 57, 13), (-30, 22, 40, 13), (11, -10, 44, 12)], 'ruin': [(-16, -24, 40, 17), (44, -26, 36, 18), (-40, 4, 57, 18), (30, 2, 57, 18), (-40, 22, 34, 16), (70, 20, 34, 16)], 'rubble': [(-40, 0, 6, 26), (50, 0, 6, 26)]}

@seasons(REPLACES)
def make(state='whole'):
    gone, hit, ruin = state == 'rubble', state == 'damaged', state == 'ruin'; R = 57.2 - 5.5 * ruin; b, up = house('cbnaptcom', state, BLOCKS, (GROUND, None), FIRES.get(state, ()), gaps={'left': {(0, 3, 3), (0, 4, 3), (0, 3, 2)}, 'right': {(0, 2, 3)}} if ruin else {'right': {(0, 5, 3), (1, 0, 3)}} if hit else (), drops={'left': 5.5, 'right': 5.5} if ruin else (), kinds=6, colour=WALL); tin = corrugated(SHEET, 1.8, rust=.35)
    b.slab(oblong(-95, -7, -26.2, 24.2), .35, 3, concrete(WALL * .9, (8, 8)), fine=.3); b.slab(oblong(10.2, 98.2, -27.8, 22.6), .35, 3, concrete(WALL * .9, (8, 8)), fine=.3)
    strewn(b, oblong(-95, -7, -26, 24), 44, 11., 5); strewn(b, oblong(10, 98, -28, 22), 44, 11., 9)
    nail(b, in_bays(BLOCKS['left'], {k: [(.3, .48, 7, 7), (.72, .48, 7, 7)] for k in 'abcd'}) + in_bays(BLOCKS['right'], {k: [(.3, .48, 7, 7), (.72, .48, 7, 7)] for k in 'abcd'}), .3, rgb(216, 146, 56), 5); coils(b, round_rim(BLOCKS['left'].plan, 58.6, 4) + round_rim(BLOCKS['right'].plan, 58.6, 6) + [((-80, -29), (-50, -29.2), .2), ((30, -30.8), (62, -30.6), .2)])
    # The bridge: whole it reaches over both roofs; hit it sags; in the ruin it has come down between the houses
    def bridge(long, M):
        b.lean = M; b.walls(oblong(-long / 2, long / 2, -5.6, 5.6), (-7, 1.6), .7, [window(0, long * t, 5, -4, .2, (3, 1), lit=True, deep=.25, frame=.3) for t in (.25, .75)] + [window(2, long * t, 5, -4, .2, (3, 1), lit=True, deep=.25, frame=.3) for t in (.25, .75)], paint=tin, fine=.6); slopes(b, (-long / 2, long / 2), (-5.6, 5.6), 1.6, 3., 1.5, 1., corrugated(SHEET * .86, 2.2, seed=5, rust=.5), (), SHEET * .9); b.floor(oblong(-long / 2, long / 2, -5.6, 5.6), -6.9, SHEET * .5, fine=.3); b.add([panel(put((0, 0, -7)), oblong(-long / 2, long / 2, -5.6, 5.6), (), True)], SHEET * .5, fine=.3); b.lean = np.eye(4)
    if not (ruin or gone): bridge(41, put((1.6, 0, 59.6), turned(('y', 0 if not hit else 7), ('x', 0 if not hit else -6)))); b.casts(oblong(-16, 20, -5, 5), (53, 62)) if not hit else None
    elif ruin: bridge(24, put((1.6, 2, 8), turned(('y', -24), ('x', 30), ('z', 12)))); fallen(b, [(1.6, 0, .3, 7, 13, 3.4, 24)], WALL)
    if gone:                                                             # of each slab the four storeys are pressed together to a bent frame, in it two brown hills; the bridge lies between them
        for name, peaks, c_, m_, s_ in (('left', [(-72, 2, 15, 24), (-34, -2, 18, 26)], {0: 19, 1: 24, 2: 21, 3: 23}, {0: 13, 1: 20, 2: 16}, 5), ('right', [(32, -4, 16, 25), (70, 0, 13, 23)], {0: 23, 1: 20, 2: 24, 3: 21}, {0: 12, 1: 16, 2: 18}, 8)):
            k = BLOCKS[name]; q = k.plan; crown(b, k, 20, 2.8, s_, c_, None, m_, .1, teeth=34, rough=.3, paint=slats, lip=rgb(170, 166, 154)); hill(b, (q[0][0] + 1.5, q[1][0] - 1.5), (q[0][1] + 1.5, q[2][1] - 1.5), 2.6, peaks, (EARTH * 1.35, EARTH * .75, WALL * .8, rgb(72, 62, 50)), s_, 7., 1.9, EARTH, .62, creased=.55)
            for j, (x, y, h, r_) in enumerate(peaks): slab_of(b, (x + 6, y - 7, h - 1), (25, 13), (20, -12 + 20 * j), 20 - 44 * j, stained, 1.8, 3 + j + s_, .6)
        bridge(24, put((1.6, -2, 9), turned(('y', -20), ('x', 24), ('z', 14)))); girders(b, [((-58, -8, 10), (-28, 10, 25)), ((26, 8, 10), (52, -12, 24))], .6, rgb(92, 82, 72)); return b
    for x, y, t in ((-62, 1.6, 12), (67.4, 2.4, -9)): b.lean = put((x, y, R), turned(('y', t if ruin else 0))); hut(b, (-4, 4), (-5.4, 5.4), 0, 6.6, WALL * 1.06, RIM, 0, .4); b.lean = np.eye(4)
    for x, y in ((-84, -12), (-34, 12), (28, -14), (86, 10)): drum(b, (x, y, R), 3, 3.6, rgb(128, 136, 134), cols=10) if x in (-84, 86) else coolers(b, (x, y, R), 3, 3.2, 20 if x > 0 else 70, 2.6)
    for x, y in ((-48, -14), (46, 12)): aerial(b, (x, y, R), 6, 40)
    if ruin: bent(b, *trough(0, 0, -30, 26, [(-103, 9, 8), (-44, 27, 22), (-6, 17, 15), (10, 9, 9), (46, 29, 23), (108, 9, 8)]), 5, R)
    elif hit: bent(b, *trough(0, 0, -30, 26, [(-103, 0, 0), (-5, 4.6, 2), (9, 1, .4), (108, 2.6, 0)]), 20, 57)
    return b
