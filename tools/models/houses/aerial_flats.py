# The broad flats with the masts, on the plot of AsiaApartment02: a low wide block of pale panels, four rows of windows with curtains all round, a dirty brown roof with great air boxes, huts and two tall masts for television
# How it falls: burnt out. Its four walls stand, the upper half cracked off all round and a little askew, and between them, a storey and a half down, lies the roof with its boxes
from houses.asia2_rubble import *

SIZE = 1024; REPLACES = names('cbapt01'); WALL, ROOF_, RIM, CURTAIN = rgb(200, 207, 202), rgb(99, 92, 72), rgb(164, 168, 164), rgb(186, 184, 172); coat_ = lambda seed: (lambda c: (plaster(WALL, seed)(c), blotch(c, 1.05, .93, .3, seed)))
def room(lit, seed, curtain=CURTAIN, glass=rgb(58, 84, 102)):
    def f(c, u, v, w, h): coat_(3)(c); pane(c, u, v, 2., w - 2., 3.6, h - 2.4, 2, lit, rgb(190, 194, 188), curtain, glass); joints(c, (w, u, 0), (h, v, 0), dark=.16, wide=.22)
    return f
TILES = {'a': (room(True, 3), None), 'b': (room(False, 4), None), 'c': (room(False, 5, None), None), 'd': (room(False, 6, rgb(146, 138, 122)), cooler(2.6, 1.3)), 'n': (lambda c, u, v, w, h: (coat_(3)(c), joints(c, (w, u, 0), (h, v, 0), dark=.16, wide=.22)), None), 'e': (lambda c, u, v, w, h: (coat_(3)(c), leaves(c, u, v, w / 2 - 2.4, w / 2 + 2.4, 0, 8.2, rgb(96, 104, 104)), c.lay(field(u, v, w / 2 - 3.4, w / 2 + 3.4, 8.8, 9.6), RIM * 1.05)), None)}
kind = lambda i, j, n, s: 'e' if s == 0 and j == 2 and i in (0, 1) else 'n' if s == 0 and j in (1, 4) else 'abcdab'[int(dice(i, j, s, 7) * 6)]
BLOCKS = {'house': Block(oblong(-25.8, 25.8, -25.8, 25.8), [0, 11.4, 22.8, 34.2, 45.4], kind, TILES, 8.6, moss(ROOF_, 5), plaster(RIM, 4), 1.4, seed=5)}
GROUND = oblong(-26, 26, -26, 26); PLAN = BLOCKS['house'].plan; LOW = {'house': BLOCKS['house']._replace(levels=[0, 11.4, 22.8])}; HIGH = BLOCKS['house']._replace(levels=[22.8, 34.2, 45.4])
FIRES = {'damaged': [(4, -26, 34, 9), (26, 4, 30, 10), (-12, 26, 36, 10), (4, 2, 45, 9), (18, -14, 45, 9)], 'ruin': [(-10, -26, 26, 11), (16, -26, 40, 10), (26, 10, 26, 12), (4, 26, 30, 12)], 'rubble': [(0, 0, 6, 16)]}

@seasons(REPLACES)
def make(state='whole'):
    ruin, hit = state == 'ruin', state == 'damaged'; b, up = house('cbapt01', state, LOW if ruin else BLOCKS, (GROUND, concrete(rgb(140, 136, 124), (6, 6))), FIRES.get(state, ()), open_=('house',) if ruin else (), colour=WALL * .94); strewn(b, GROUND, 50, 9.)
    if state == 'rubble':                                                # four low walls round two brown hills, on these its air boxes, and over all, crosswise, the masts
        crown(b, BLOCKS['house'], 15, 1.3, 5, {0: 13, 1: 16, 2: 21, 3: 17}, None, {0: 11}, .48, teeth=5.6); hill(b, (-24.4, 24.4), (-24.4, 24.4), 4, [(-7, 4, 12, 20), (11, -9, 8.5, 14)], (EARTH * 1.3, EARTH * .8, WALL * .6, rgb(70, 62, 52)), 6, 4.8, base=EARTH * .8, creased=.5)
        for x, y, z, t in ((-9, 7, 16, 30), (7, 11, 11, -14), (9, -9, 13.4, 62)): b.lean = put((x, y, z), turned(('x', 14), ('y', -12), ('z', t))); b.box((-4.2, 4.2), (-3.6, 3.6), (-1.4, 1.7), calm_(plaster(rgb(184, 180, 166), 4)), w=.25, fine=.6); coolers(b, (0, 0, 1.6), 2, 3, 90, 1.5, rgb(172, 168, 154)); b.lean = np.eye(4)
        slab_of(b, (1, -2, 16), (16, 11), (14, -10), 34, BLOCKS['house'].roof, 1.4, 4); slab_of(b, (-15, -11, 9.6), (13, 9), (18, 12), -20, BLOCKS['house'].roof, 1.4, 6)
        girders(b, [((-27, -20, 15), (4, -27, 17)), ((4, -27, 17), (24, 14, 24)), ((-20, 20, 20), (10, 2, 15))], .5, rgb(122, 122, 118)); b.lean = put((-4, 14, 14), turned(('y', 62), ('z', -34))); comb(b, (0, 0, 0), 16, 9, 20, 7, 5.4); b.lean = np.eye(4); return b
    lean = put((0, 0, 24.2), turned(('x', -2.2), ('y', 2.6), ('z', 1.5))) @ put((0, 0, -22.8)) if ruin else np.eye(4)
    if ruin:
        pale, wide = rgb(150, 150, 142), (4.6, 3.4, 2.4, 8.6); shell(b, LOW['house'], 1, pale, wide, top=22.8); b.lean = lean; block(b, PLAN, HIGH.levels, lambda i, j, n, s: kind(i, j, n, s + 2), TILES, HIGH.bay, inside=HIGH.inside, rooms=False, lid=False, seed=5); cast = b.cast; b.cast = []; parapet(b, HIGH); shell(b, HIGH, 22.8, pale, wide); b.cast = cast + [[Sheet(v_lean(lean, sh.at), sh.normal, sh.flat, sh.tri, sh.edge) for sh in q] for q in b.cast]; b.lean = np.eye(4)
        b.floor(oblong(-24.4, 24.4, -24.4, 24.4), 1.2, floor_(BROKEN * .55), fine=.3); plate(b, torn_field(-23.6, 23.4, -20, 23.6, (0, 1), 4, 5., 1.6), 21, (-.07, .2), cracked(BLOCKS['house'].roof, 5, 4), fine=.42); b.casts(oblong(-22, 21, -17, 22), (-.5, 14))
        on = lambda x, y, turn=0, more=0.: put((x, y, 21.2 - .07 * x + .2 * (y - 1.8) + more), turned(('z', turn), ('x', 11.3 + more * 4), ('y', 4. - more * 5)))          # a place on that roof, as it lies
        for x, y, turn in ((-9, 9, 30), (-2, -6, 12)):
            b.lean = on(x, y, turn, .8); b.box((-4.8, 4.8), (-4.6, 4.6), (-1.4, 1.9), calm_(plaster(rgb(190, 184, 164), 4)), w=.25, fine=.6); coolers(b, (-3.2, 0, 1.8), 3, 2.9, 90, 1.5, rgb(182, 176, 156))
        for x, y, turn in ((13, 6, 50), (9, -12, 20)): b.lean = on(x, y, turn, .6); b.box((-2.5, 2.5), (-2.3, 2.3), (-1, 3.2), calm_(plaster(rgb(188, 188, 180), 5)), w=.25, fine=.6)
        for i, (x, y) in enumerate(((3, 10), (-14, -9), (16, -4))): b.lean = on(x, y); debris(b, (0, 0, .3), (7, 6), 9, (1.5, 4.), calm_(plaster(BROKEN * 1.1)), 5 + i, .6)
        b.lean = np.eye(4); b.rods([((4, -10, 18.6), (19, 8, 27)), ((-6, -12, 18), (8, -2, 21.6))], .34, rgb(96, 96, 92), 4); return b
    nail(b, in_bays(BLOCKS['house'], {k: [(.5, .55, 4.8, 5.4)] for k in 'abcd'}), .34, rgb(216, 146, 56), 5); coils(b, round_rim(PLAN, 46.6, 4) + [((-20, -29.4), (4, -29.6), .2), ((29.6, -6), (29.4, 18), .2)])
    for y in (14.6, -.2): b.box((-19.2, -9.6), (y - 4.6, y + 4.6), (45, 46.9), rgb(182, 176, 156), w=.25, fine=.6); coolers(b, (-17.6, y, 46.8), 3, 2.9, 90, 1.5, rgb(182, 176, 156)); b.fan((-12.4, y - 2, 46.8), 1.9, None, rgb(174, 170, 152), high=.5); b.fan((-12.4, y + 2.4, 46.8), 1.9, None, rgb(174, 170, 152), high=.5)
    hut(b, (8, 13), (12.2, 16.8), 45.4, 3.6, rgb(178, 176, 164), rgb(160, 160, 150), None, .25); hut(b, (-3.5, 1), (-19, -13.8), 45.4, 3.6, rgb(178, 176, 164), rgb(160, 160, 150), None, .25)
    b.lean = put((15, -11, 45.4), turned(('y', 24 if hit else 0), ('x', 9 if hit else 0))); b.mast((0, 0, 0), 20.5, .34, rgb(120, 122, 118)); b.rods([((-4, 0, 13.6), (0, 0, 18)), ((4, 0, 13.6), (0, 0, 18))], .13, rgb(120, 122, 118), 3); comb(b, (0, 0, 17.6), 2.2, 6, 60, 5, 5)
    b.lean = put((-1.5, 17, 45.4), turned(('y', 14 if hit else 0))); b.mast((0, 0, 0), 22, .34, rgb(120, 122, 118)); comb(b, (0, 0, 13), 1, 8, 20, 7, 5.4); comb(b, (0, 0, 19), 1.5, 6.6, 110, 5, 4.4); b.lean = np.eye(4)
    if hit: bent(b, [(-27, -27, 0), (4, -27, .6), (27, -27, 3.2), (27, 2, .6), (27, 27, 0), (-27, 27, 0)], [(0, 1, 5), (1, 3, 5), (1, 2, 3), (3, 4, 5)], 30, 46)
    return b
