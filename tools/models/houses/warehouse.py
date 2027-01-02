# Two old factories of stone and brick, each a low hall and a taller one beside it (docs/buildings.md, "The houses of the maps").
#   cbindwhs01  dark ochre brick, old and stained, pale stone round milky windows in threes, grey coping round felt roofs, two blue skylights, a row of short air pipes, a grey porch behind with a blue-green door, a tall rain pipe in the corner between both halls
#   cbindwhs02  brown-red walls full of large windows, no two alike, in which a pale sky stands low down and in the middle, a cream coping round pale roofs that are black with soot along their edges, air machines, a house of brick on the taller roof, a loading ramp behind
from houses.industry_parts import *

# ---------------------------------------------------------------- the first
LOW, TALL = (-69.6, 5., -26.6, 20.9), (5.4, 64.6, -26.8, 32.6)            # the two halls: x from, to, y from, to

WALL1, PALE1, SASH = rgb(146, 114, 60), rgb(168, 146, 106), rgb(140, 120, 84)
MILK = (rgb(222, 212, 198), rgb(196, 184, 196), rgb(214, 208, 186), rgb(160, 170, 164), rgb(228, 218, 204), rgb(138, 126, 120))          # its panes: most of them blind with dust, which is what one sees of this house by day
WOUNDS = {'whole': [], 'damaged': [(38, -26, 40, 17), (-34, 2, 38, 15), (22, 8, 52, 9), (-62, -26, 24, 10), (37, 33, 26, 12), (34, -32, 0, 13)],
          'ruin': [(44, -22, 22, 22), (-20, -6, 34, 22), (-56, 6, 37, 15), (50, 30, 36, 20), (22, 20, 30, 13), (-60, -26, 20, 12), (-52, 20, 24, 12), (12, -27, 14, 11), (40, -36, 0, 15), (-20, -32, 0, 11), (70, 10, 0, 12)], 'rubble': [(22, 6, 3, 17), (50, -14, 3, 15), (-28, -6, 3, 17), (-58, 12, 3, 12), (4, -28, 4, 9), (-44, -30, 0, 11), (40, 38, 0, 11), (70, -12, 0, 11)]}
BITES = {'damaged': [(38, -28, 8.5, 38)], 'ruin': [(44, -27, 28, 20.5), (66, -14, 22, 20.5), (66, 24, 14, 36), (-4, -27, 9, 27)]}

ROOF1 = rgb(98, 92, 90)
EARTH1 = rgb(146, 108, 66)
def first(state):
    b = Works(masonry(WALL1, top=35), state, 1024, WOUNDS[state], keep=FORTS); b.look |= dict(dusty=.25); breaks(2.2, 4.6, OCHRE * 1.05); b.bites = bites = BITES.get(state, []); hurt, ruin = b.hurt, b.ruin
    low, tall, wall, wall2, inside, stone, roof, roof2, pipe, tin = rect(*LOW), rect(*TALL), masonry(WALL1, top=35, worn=.7), masonry(WALL1, top=47.5, worn=.7), masonry(OCHRE * .5, dark=.16), masonry(rgb(119, 117, 115), 4.3, 9, dark=.14, seed=8), felt(ROOF1), felt(ROOF1, seed=8, along='y'), sheet_metal(rgb(84, 76, 68), .5), sheet_metal(rgb(112, 104, 100), .3, seams=3.1); trim = masonry(PALE1, 2.2, 4.6, dark=.12)
    feet = lambda cuts=(): [b.walls(EDGE_(q, 1.7), (-3, high), 2.4, lean=.5, paint=stone, bites=[(x, y, r, 1.) for x, y, r in cuts]) for q, high in ((LOW, 5.2), (TALL, 5.3))]
    def porch(high=11.6, top=True): b.walls(rect(29.8, 42.8, 32, 38.4), (-1, high), 1., [door(2, 6.5, 7, 0, 8.8, rgb(62, 116, 118), 'double', arch=1.6, frame=.9)], paint=masonry(rgb(158, 156, 150), 2.9, 5, seed=5), trim=masonry(rgb(186, 184, 176), 3, 3)); top and b.box((29, 43.6), (31.8, 39.2), (11.2, 13.5), masonry(rgb(150, 116, 70), 9, 9), top=.5)
    if b.down:                                                           # its walls knee-high, two hills of its own stones, the roofs in pieces on them, the rain pipe across the pavement
        feet([(30, -28, 9), (66, -4, 9), (-46, -28, 8), (-70, 4, 7), (-10, 22, 8)]); stumps(b, low, paint=wall, inside=inside, gone=[(-46, -26.6, 5)], seed=3, lean=9, windows=(7.6, 3.6, [(6.4, 12)]), heights={0: (15, 9, 8, 11, 7), 1: (8, 19, 17), 2: (16, 11, 13, 10, 14), 3: (14, 11, 15)}); stumps(b, tall, paint=wall2, inside=inside, gone=[(40, -26.8, 9), (64.6, -8, 9)], seed=5, lean=9, windows=(7.4, 3.8, [(6.4, 12.4)]), heights={0: (17, 9, 6), 1: (5, 10, 20), 2: (20, 15, 17, 13), 3: (19, 22, 18)})
        for q in (LOW, TALL): b.floor(EDGE_(q, -1), .6, rgb(92, 80, 64))
        for i, (at, r, high, n) in enumerate((((-18, 0, .5), (19, 16), 12, 16), ((-52, -4, .5), (15, 16), 10, 14), ((24, 8, .5), (16, 20), 15, 20), ((50, 14, .5), (12, 14), 11, 10), ((-46, -31, 0), (11, 7), 4.4, 9), ((38, -32, 0), (16, 9), 6.5, 12), ((70, -9, 0), (12, 17), 9, 14), ((-10, 25, 0), (10, 5), 3, 6))): rubble(b, at, r, high, OCHRE, n, i + 1, EARTH1)
        strewn(b, rect(-71, 66, -28, 34), 34, 17, (OCHRE, TIN * .8, rgb(206, 196, 176)), 4)
        plate(b, rect(-15, 15, -9, 9), put((-33, 6, 8.6), turned(('x', 14), ('y', -9), ('z', 20))), 1.2, roof, [ragged(4, 1, 4, 3)], [(15, 9, 8), (-15, -9, 6)]); plate(b, rect(-14, 14, -11, 11), put((38, -6, 11), turned(('x', 15), ('y', 14), ('z', -14))), 1.2, roof2, (), [(14, -11, 9), (-14, 11, 7)], seed=5); plate(b, rect(-8, 8, -6, 6), put((14, 20, 9.5), turned(('x', -16), ('y', -12), ('z', 40))), 1.2, roof2, (), [(8, 6, 5)], seed=7)
        skylight(b, [put((39, -4, 11.6), turned(('x', 15), ('y', 14), ('z', -14)))], 10.6, 18, 3.4, out=True)
        b.tube([(8, -25, 7), (13, -38, 1.5), (19, -51, 1.2)], 1.15, pipe, 7); duct(b, [(-40, 27, 1.9), (-33, 30, 1.9), (-27, 29, 1.9)], 4.2, 3.8, (0, 0, 1), tin); porch(8, False)
        ends = [(-60, 18, 9), (-5, -24, 8), (60, 28, 10), (12, 30, 9)]; b.bent([(*q,) for q in ends], 2, 4.5); [b.rod(a, e, .45, RUST * .9, 4) for a, e in (((-20, 10, 8), (-4, 20, 15)), ((24, -14, 9), (34, -25, 15)), ((52, 4, 8), (58, 16, 15)), ((-58, -14, 6), (-66, -2, 12)))]
        b.casts(EDGE_(LOW, -1), (-1, 6)); b.casts(EDGE_(TALL, -1), (-1, 8)); return b
    lit = lambda *on: lambda i: on[i % len(on)]; A, B, C, D = (), ((0, 0),), ((1, 0),), ((1, 0), (2, 0))
    # The low hall: four bays of three windows over three; its west end three bays
    L, W = LOW[1] - LOW[0], LOW[3] - LOW[2]; bays, ends = [(i + .5) * (L - 4) / 4 + 2 for i in range(4)], [(i + .5) * (W - 3) / 3 + 1.5 for i in range(3)]; back = [L - q for q in bays]
    b_low = [q for side, at, k in ((0, bays, 0), (2, back, 1), (3, ends, 2)) for q in front(b, low, side, at, 11.6, 8.4, 17, 3, 1, lit(*[(B, D, C, A), (D, A, C, B), (A, C, A)][k]), stone=SASH, tones=MILK, seed=3 + k, frame=1.1) + front(b, low, side, at, 11.6, 19.6, 30.2, 3, 2, lit(*[(A, D, C, C), (A, B, A, D), (C, A, A)][k]), stone=SASH, tones=MILK, seed=6 + k, frame=1.1)]
    # The tall one: three bays of three storeys, the middle one with a round head
    T, U = TALL[1] - TALL[0], TALL[3] - TALL[2]; tb, te = [(i + .5) * (T - 3) / 3 + 1.5 for i in range(3)], [(i + .5) * (U - 3) / 3 + 1.5 for i in range(3)]
    b_tall = [q for side, at, k in ((0, tb, 0), (1, te, 1), (2, tb, 2)) for q in (front(b, tall, side, [a for a in at if not (k == 2 and a == at[1])], 12.4, 8.4, 18, 3, 1, lit(*[(A, C, D), (C, A, B), (B, D)][k]), stone=SASH, tones=MILK, seed=9 + k, frame=1.1) + front(b, tall, side, at, 12.4, 21.4, 35.2, 3, 2, lit(*[(D, A, B), (A, D, A), (B, A, D)][k]), arch=3.4, stone=SASH, tones=MILK, seed=9 + k, frame=1.1, hollow=ruin) + front(b, tall, side, at, 12.4, 38.2, 44, 3, 1, lit(*[(B, A, C), (A, A, C), (C, A, B)][k]), stone=SASH, tones=MILK, seed=9 + k, frame=1.1, hollow=ruin))]
    since = len(b.pieces); house(b, low, (2, 35.6), 1.3, b_low, bites, wall, inside, trim=trim); rows = lambda plan, side, n, long, z, paint: piers(b, plan, side, [(np.linalg.norm(flatly(plan)[(side + 1) % 4] - flatly(plan)[side]) - long) / 2 + long * i / n for i in range(n + 1)], 2.2, .8, z, paint)
    for side, n, long in ((0, 4, L - 4), (2, 4, L - 4), (3, 3, W - 3)): rows(low, side, n, long, (4, 35), wall)
    holes = [] if not hurt else [(-34, 0, (8, 6)), *([(-12, -12, (8, 7)), (-58, 8, (5, 6))] if ruin else [])]; torn = lambda: [ragged(x, y, r, i + 3, 13) for i, (x, y, r) in enumerate(holes)]
    b.roof(EDGE_(LOW, 1.7), 37.2, 3.6, 2.1, 2.2, holes=torn(), paint=roof, edge=stone); cowls(b, [(-3.6, y, 37.2) for y in (-2.8, -14.5)][:1 if ruin else 2], .95, 5.6)
    b.box((-14, -9.4), (-11.5, -5.6), (36.5, 39.6), sheet_metal(TIN * 1.1, .15), top=.5) if not ruin else None; b.box((-64, -54), (-14, 3), (36.6, 37.5), lambda c: (sheet_metal(FELT * .9, .1)(c), np.multiply(c.col, (.9 + .16 * ridges(c.y, 2.1))[:, None], out=c.col)))
    b.casts(EDGE_(LOW, .4), (-1, 39 if not ruin else 35))
    if ruin: sunk(b, lambda x, y: 8.5 * np.clip((x + 62) / 66, 0, 1) ** 1.2 * np.clip((24 - y) / 50, 0, 1), 12, 34, b.pieces[since:])
    for x, y, (r, q) in holes: b.floor(rect(x - 12, x + 12, y - 9, y + 9), 29.5 if not ruin else 24, rgb(40, 34, 30)); b.rods([((x - 11, y + k, 34.6 - 6 * ruin), (x + 11, y + k * .8, 34.2 - 6 * ruin)) for k in (-3.4, 1.2, 5)], .5, rgb(70, 54, 42))
    house(b, tall, (2, 47.6), 1.3, b_tall, bites, wall2, inside, trim=trim); [rows(tall, side, 3, long, (4, 47), wall2) for side, long in ((0, T - 3), (1, U - 3), (2, T - 3))]; feet()
    vents, place = [(54.4, y, 48.6) for y in (20.6, 8.9, -2.8, -14.5)], [put((x, 3, 48.6)) for x in (19, 39.6)]
    if not ruin:
        b.roof(EDGE_(TALL, 1.5), 48.6, 3.6, 2.5, 1.8, bites, [ragged(50, -18, (6, 5), 6, 13)] if hurt else [], roof2, stone); skylight(b, place[:1] if hurt else place, 10.6, 23, 3.4); hurt and skylight(b, place[1:], 10.6, 23, 3.4, out=True); cowls(b, vents[:3 if hurt else 4], .95, 5.6); b.casts(EDGE_(TALL, .4), (-1, 50.6))
        if hurt: b.floor(rect(28, 63, -26, -8), 40, rgb(40, 34, 30)); b.rods([((28, y, 46), (62, y, 46)) for y in (-22, -16)], .5, rgb(70, 54, 42))
    else:                                                                # the roof of the tall hall has come down in front and hangs on the wall behind; what stood on it has slid
        b.floor(EDGE_(TALL, -1), .6, rgb(66, 56, 46)); M = put((34, 2, 20), turned(('x', 25), ('y', 9))); plate(b, rect(-26.5, 27, -30, 30), M, 1.4, roof2, [ragged(12, 9, (7, 6), 4, 13)], [(27, -30, 17), (-26.5, -30, 8), (27, 30, 9), (2, -31, 8)], seed=4); skylight(b, [M @ put((-13, 4, 0))], 10.6, 23, 3.4, out=True); skylight(b, [M @ put((9, -14, -1.5), turned(('z', 24), ('y', 12)))], 10.6, 19, 3.4, out=True)
        b.bar((8, 33.2, 48.6), (40, 33.2, 48.6), [(-2, -1.8), (2, -1.8), (2, 2.5), (-2, 2.5)], stone); b.bar((3.9, -4, 48.4), (3.9, 33, 48.4), [(-2, -1.8), (2, -1.8), (2, 2.5), (-2, 2.5)], stone); b.casts(rect(4.6, 40, 29, 33.4), (-1, 48)); b.casts(rect(4.6, 7, -12, 33), (-1, 48)); b.casts(rect(5, 64, -27, 30), (-1, 15))
        rubble(b, (46, -19, .5), (17, 9), 9, OCHRE, 18, 8)
    duct(b, [(-37.2, 23.2, 46), (-37.2, 23.2, 34), (-32.6, 23.2, 27.4), (-32.6, 23.2, 20.5)] if not ruin else [(-44, 26, 1.9), (-37, 29, 1.9), (-30, 28, 1.9)], 4.2, 3.8, (0, 1, 0) if not ruin else (0, 0, 1), tin); porch()
    downpipe(b, 6, -28, 0, 55.3, 1.15, pipe) if not ruin else b.tube([(6, -29, 5), (9, -40, 1.4), (12, -54, 1.2)], 1.15, pipe, 7); b.casts(rect(30, 42.6, 32, 38), (-1, 13))
    if FORT[0]: army_band(b, EDGE_(LOW, 1.8), 36.6, bites=bites); army_band(b, EDGE_(TALL, 1.6), 48.4, bites=bites)
    if hurt:                                                             # as much lies before the breach as is missing above it
        for i, (at, r, high, n) in enumerate([((37, -33.5, 0), (13, 6), 3.6, 16), ((-30, -32, 0), (7, 3), 1.2, 7)] + [((52, -35, 0), (15, 8), 6, 18), ((69, -12, 0), (7, 15), 5, 14), ((-6, -32, 0), (9, 5), 2.6, 9), ((-48, 27, 0), (8, 4), 1.4, 7)] * ruin): rubble(b, at, r, high, OCHRE, n, i + 1, EARTH1)
        strewn(b, rect(-71, 66, -28, 34), 16 if not ruin else 30, 11 if not ruin else 15, (OCHRE, TIN * .8, rgb(206, 196, 176)), 4); b.bent([(33, -27, 41), (44, -27, 40)] if not ruin else [(24, -27, 20), (62, -24, 17), (64, 6, 22), (64, 20, 36)], 2, 4)
    return b

# ---------------------------------------------------------------- the second
BRICK, CREAM, PALE, GREEN = rgb(162, 108, 86), rgb(160, 145, 115), rgb(172, 168, 164), rgb(84, 98, 88)
PANES = (rgb(44, 54, 46), rgb(62, 74, 62), rgb(32, 36, 34), rgb(50, 60, 52), rgb(84, 96, 80))          # green and dark; what they mirror comes on top
LONG, HIGH, PENT = (-58.6, 7, -30, 16.2), (7, 58, -32.2, 34.2), (32, 47, -29.5, 30.6)
BURNS2 = {'whole': [], 'damaged': [(-46, -29, 30, 14), (-48, -8, 44, 12), (22, 16, 47, 11), (-14, -12, 44, 9), (44, -32, 26, 12), (50, -30, 44, 11), (-40, 30, 2, 9), (40, 2, 56, 9)],
          'ruin': [(-46, -28, 30, 14), (-40, -12, 40, 14), (-10, -14, 40, 13), (-26, 10, 41, 10), (24, 18, 46, 11), (52, -24, 30, 15), (40, -20, 50, 13), (18, -32, 18, 10), (40, 20, 56, 8), (-20, 26, 2, 14), (-30, -38, 0, 12), (56, 26, 30, 12)], 'rubble': [(-34, -8, 3, 17), (30, 6, 4, 18), (44, -24, 3, 14), (-20, 24, 2, 12), (-6, -36, 0, 11), (-54, 10, 5, 12)]}
BITES2 = {'damaged': [(-44, -31, 7, 33)], 'ruin': [(-34, -31, 15, 24), (60, -30, 19, 22), (60, 30, 9, 30), (-60, 6, 9, 30)]}

def second(state):
    """Red brick: five storeys of small green windows, a cream coping, a long house of brick on the taller roof, air machines, a loading ramp behind with a roller door"""
    b = Works(bricks(), state, 1024, BURNS2[state], keep=FORTS); b.look |= dict(dusty=.25); breaks(2.2, 4.4, BRICK * 1.1); b.bites = bites = BITES2.get(state, []); hurt, ruin = b.hurt, b.ruin; low, tall = rect(*LONG), rect(*HIGH)
    wall, inside, coping, roof, roof2, ramp = masonry(BRICK, 1.5, 3.2, 42, 4, .09, 1.30, .40, .55), masonry(BRICK * .5, 1.5, 3.2), masonry(CREAM, 9, 12, seed=8), felt(PALE, 5, sooty=1.55), felt(PALE * .96, 8, along='y', sooty=1.55), concrete(rgb(122, 118, 110), (9, 8)); steel_ = sheet_metal(rgb(108, 112, 112), .3)
    plan = [(-49, 16.2), (7, 16.2), (7, 32), (-43, 32), (-49, 27)]; floors = [(4.3, 10.7), (11.9, 18.3), (19.5, 25.9), (27.1, 33.5), (34.7, 41.1)]; k = dict(brick=BRICK * 1.26, frame=rgb(216, 168, 130), tones=PANES, lamp=rgb(248, 222, 118), margin=2.6, share=.86, night=.46); sky = lambda a, e, most=2.: lambda s, j: most * 1.35 * max(0, 1 - abs(j - a - (e - a) * s) / 2.1)          # the light lies aslant over a front, as in the original
    b.stack(plan, [(-3, 0), (3, 0)], ramp, w=.35)
    if b.down:
        stumps(b, low, paint=wall, inside=inside, gone=[(-34, -30, 5)], seed=3, windows=(6.7, 4.4, [(4.6, 9.6), (12.2, 17.2)]), lean=6, heights={0: (16, 14, 11, 12, 9), 1: (9, 8), 2: (10, 19, 19, 12, 15), 3: (15, 13, 16)}); stumps(b, tall, paint=wall, inside=inside, gone=[(36, -32, 11)], seed=8, lean=7, windows=(6.5, 4.4, [(4.6, 9.6), (12.2, 17.2)]), heights={0: (8, 6, 12), 1: (13, 17, 20, 26), 2: (26, 22, 18, 20), 3: (20, 14, 9)})
        for q in (LONG, HIGH): b.floor(EDGE_(q, -1), .6, lambda c: (concrete(rgb(126, 124, 120), (9, 9))(c), blotch(c, 1.15, .7, .1, 5)))
        heaps(b, BRICK, ((-38, -6, .5), (13, 14), 9, 12), ((28, -2, .5), (23, 27), 19, 30), ((-34, -35, 0), (13, 7), 4.6, 10), ((36, -38, 0), (17, 9), 6, 14), ((62, 4, 0), (7, 12), 4, 9), earth=rgb(150, 112, 78)); strewn(b, [(-60, -31), (59, -31), (59, 35), (-60, 35)], 34, 16, (BRICK, TIN * .8, rgb(200, 190, 168)), 6); b.bar((8, -40, 1.2), (52, -42, 1.2), [(-1.2, -1), (1.2, -1), (1.2, 1), (-1.2, 1)], coping); b.tube([(61, -30, 1.2), (66, -8, 1.2), (67, 14, 1.4)], .9, steel_, 6)
        plate(b, rect(-14, 14, -10, 10), put((-28, 2, 9.5), turned(('x', 12), ('y', 12), ('z', -24))), 1.2, roof, [ragged(-3, 1, 4, 3)], [(14, 10, 8), (-14, -10, 6)]); plate(b, rect(-7.5, 7.5, -16, 16), put((38, 6, 15.5), turned(('x', -12), ('y', -14), ('z', 16))), 1.2, roof2, (), [(7.5, -16, 8)], seed=5); plate(b, rect(-9, 9, -8, 8), put((18, -14, 11), turned(('x', 16), ('y', 8), ('z', 30))), 1.2, roof2, (), [(9, 8, 6)], seed=6)
        b.on('body', lean=put((38, 12, 16), turned(('x', -14), ('y', -22), ('z', 30)))); air_box(b, (0, 0, 0)); b.on('body', lean=put((-46, -20, 7), turned(('x', 24), ('y', 12)))); air_box(b, (0, 0, 0)); b.on('body'); hood(b, [put((-10, -20, 6.5), turned(('x', -20), ('z', 30)))])
        b.bent([(-58, -10, 10), (2, 10, 12), (56, 20, 14), (12, -30, 12), (20, 30, 15)], 2, 4.5); [b.rod(a, e, .45, RUST * .9, 4) for a, e in (((-52, 2, 8), (-38, 12, 16)), ((12, 14, 10), (24, 24, 19)), ((50, -4, 9), (57, -18, 17)))]
        b.casts(EDGE_(LONG, -1), (-1, 7)); b.casts(EDGE_(HIGH, -1), (-1, 9)); return b
    since = len(b.pieces); tall_ = {}
    house(b, low, (-.5, 42.4), 1.3, rowed(b, low, 0, 9, floors, skip=lambda i, j: i > 6 and j == 0, mirror=sky(0, 2.6), **k) + [door(0, 55, 8.6, 0, 9, rgb(70, 74, 72), 'double', frame=.5)] + rowed(b, low, 2, 9, floors, skip=lambda i, j: i < 6 and j < 3, seed=4, mirror=sky(1, 1, 1.2), **k) + [door(2, 22, 29, 3, 17.4, rgb(104, 110, 112), 'roller', frame=.9)] + rowed(b, low, 3, 6, floors, seed=2, mirror=sky(-.5, -.5, 1.4), **k), bites, wall, inside); piers(b, low, 0, [1.3, 63.4], 2.4, .7, (0, 41.5), wall); piers(b, low, 2, [64.3], 2.4, .7, (0, 41.5), wall); piers(b, low, 3, [1.3, 44.9], 2.4, .7, (0, 41.5), wall)
    holes = [] if not hurt else [(-44, -8, (7, 5)), *([(-14, -14, (8, 6)), (-30, 6, (6, 5))] if ruin else [])]
    b.roof(EDGE_(LONG, .8), 42.2, 2, 1.8, 1.4, bites, [ragged(x, y, r, i + 3, 13) for i, (x, y, r) in enumerate(holes)], roof, coping); b.casts(EDGE_(LONG, .2), (-1, 43 if not ruin else 36))
    air_box(b, (-48.5, -19.5, 42)); air_box(b, (-6.5, 4.5, 42)); hood(b, [put((x, y, 42)) for x, y in ((-15.5, 3.5), (-39.3, -20.8))[:2 - hurt]]); cowls(b, [(-49, 9, 42), (-54, 0, 42), (-21, 3, 42)][:3 - hurt], .9, 6.4, cols=6)
    if ruin: inside_of(b, low, (20, 30), bites); sunk(b, lambda x, y: 10 * np.exp(-((x + 24) / 20) ** 2 - ((y + 10) / 24) ** 2), 20, 41, b.pieces[since:])
    for x, y, (r, q) in holes: b.floor(rect(x - 11, x + 11, y - 8, y + 8), 35 if not ruin else 26, rgb(40, 34, 30)); b.rods([((x - 10, y + w, 39.6 - 8 * ruin), (x + 10, y + w * .8, 39.2 - 8 * ruin)) for w in (-3, 1, 4.6)], .5, rgb(70, 54, 42))
    since = len(b.pieces); house(b, tall, (-.5, 45.4), 1.3, rowed(b, tall, 0, 8, floors, seed=1, mirror=sky(.4, 3.2), **k) + rowed(b, tall, 1, 9, floors, seed=3, mirror=sky(0, 2, 1.6), **k) + rowed(b, tall, 2, 8, floors, seed=5, mirror=sky(1, 1, 1.2), **k) + rowed(b, tall, 3, 9, floors[2:], skip=lambda i, j: i > 2, seed=6, **k) + [door(3, 8.5, 6, 3, 10, rgb(80, 84, 82), frame=.5)], bites, wall, inside)
    for s, long in ((0, 48.4), (1, 63.8), (2, 48.4)): piers(b, tall, s, [1.3, 1.3 + long], 2.4, .7, (0, 44.5), wall)
    b.roof(EDGE_(HIGH, .8), 45.2, 2, 1.8, 1.4, bites, [ragged(21, 20, (6, 7), 6, 13)] if hurt else [], roof2, coping); hood(b, [put((28.4, -23, 45))] if not ruin else []); pent = rect(*PENT)
    house(b, pent, (44.5, 54.8), 1., [door(3, 46, 4.4, 45.6, 52.5, rgb(74, 78, 76), frame=.4)] + [opening(3, q, 5, 48.6, 52, deep=.5, fill=lights(5, 3.4, 2, 1, glass_=GREEN, stone=BRICK * .9)) for q in (10, 22, 34)], [(40, -31, 11, 47)] if ruin else [], wall, inside); b.roof(pent, 55, .9, .7, .8, [(40, -31, 11, 47)] if ruin else [], [], roof2, coping)
    air_box(b, (40, 22.5, 54.9), (8, 7, 5.6)); hood(b, [put((41, -18.5, 55), None)] if not ruin else [], (6.4, 6.4, 3.2)); cowls(b, [(44, 15.6, 55)], .8, 5); b.casts(EDGE_(HIGH, .2), (-1, 46 if not ruin else 40)); b.casts(pent, (44, 55) if not ruin else (38, 50))
    if hurt: b.floor(rect(10, 31, 8, 32), 38, rgb(40, 34, 30)); b.rods([((9, y, 43), (31, y, 43)) for y in (16, 23)], .5, rgb(70, 54, 42))
    if ruin: inside_of(b, tall, (20, 31), bites); rubble(b, (44, -22, .6), (12, 9), 7, BRICK, 12, 9); sunk(b, lambda x, y: 9 * np.clip((18 - y) / 50, 0, 1) ** 1.3 * np.clip((x - 4) / 54, 0, 1) ** .7, 14, 44, b.pieces[since:])
    # Ramp, canopies, the container on the ramp, a rain pipe on the corner
    b.box((2, 7.6), (16.6, 33.4), (10.3, 11.8), steel_, w=.2); b.rods([((3, 32.4, 2), (3, 32.4, 10.5))], .35, IRON, 5)
    if not ruin: b.box((-10.5, 2.4), (-36, -29.8), (9.2, 10.5), steel_, w=.2); b.rods([((x, -35.2, -1), (x, -35.2, 9.4)) for x in (-9.6, 1.5)], .35, IRON, 5)
    b.box((-21, -14), (17.4, 23), (3, 8.8), lambda c: (sheet_metal(rgb(150, 78, 46), .25)(c), c.lay(c.N[:, 2] > .5, rgb(58, 84, 78)), np.multiply(c.col, (.88 + .2 * ridges(c.t, 1.4) * (np.abs(c.N[:, 2]) < .5) + .12 * (c.N[:, 2] > .5))[:, None], out=c.col)), w=.25); hurt or FORT[0] or [b.crate(p, s, t, rgb(120, 92, 64)) for p, s, t in (((-24.4, 19, 3), (4, 3.6, 2.8), 8), ((-24.4, 19, 5.8), (2.8, 2.8, 2.6), 24), ((-9, 19.4, 3), (3.4, 3.4, 3), -12))]
    if FORT[0]: army_band(b, EDGE_(LONG, .9), 42, 1.3, 1.3, bites); army_band(b, EDGE_(HIGH, .9), 45, 1.3, 1.3, bites)
    downpipe(b, 59, -32.4, 0, 47, .8, steel_) if not ruin else None
    if hurt:
        strewn(b, [(-60, -31), (59, -31), (59, 35), (-60, 35)], 16 if not ruin else 30, 10 if not ruin else 15, (BRICK, TIN * .8, rgb(200, 190, 168)), 6); heaps(b, BRICK, ((-44, -35, 0), (10, 5), 2.8, 14), ((42, -36, 0), (7, 3.5), 1.4, 7), *([((-32, -36, 0), (15, 7), 4.6, 18), ((60, -35, 0), (11, 7), 5.5, 16), ((63, -14, 0), (5, 14), 4, 10), ((-63, 4, 0), (5, 9), 2.6, 8), ((62, 30, 0), (5, 7), 2.2, 7)] if ruin else [])); b.bent([(-48, -30, 36), (-40, -30, 35)] if not ruin else [(-42, -30, 28), (-24, -30, 28), (50, -32, 26), (57, -20, 28)], 2, 4)
    return b

KINDS = kinds(cbindwhs01=first, cbindwhs02=second)
