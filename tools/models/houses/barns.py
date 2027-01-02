# Two farm yards: a high barn with white crosses on its doors, whose gates stand open, and a silo of pale bricks beside it (cbbrnshed), and a long low one with a wing, a roof of bleached boards and a coop with its run (cbnbarncoo).
from houses.village_parts import *

WHITE, WOOD_, REDDISH = rgb(206, 204, 198), rgb(104, 81, 58), rgb(112, 79, 60)
WOUNDS = dict(
    cbbrnshed=dict(whole={}, damaged=dict(roof=[], walls={1: [(21, 27, 3)]}, fires=[(14, -8, 31, 9), (-3.2, 2, 19, 6), (-3.2, -17, 9, 6), (22, -16, 12, 6.5), (1, 4, 31, 7), (-8, 16, 15, 5), (-20, 15, 27, 5.5)], fold=[(0, 5.5), (-10, 10.3), (0, 0)]),
                   ruin=dict(roof=[], walls={0: [(6, 29, 3.5), (27, 29, 3)], 1: [], 2: [(9, 28.5, 3), (31, 29, 3.5)], 3: [(7, 21, 17), (19, 22, 16)]}, fires=[(14, -12, 6, 9), (4, 5, 7, 8), (21.9, -6, 24, 8), (-3.1, -14, 24, 8), (10, 12.6, 32, 8), (22, 8, 9, 7), (-17, 24, 28, 9), (-9, 16, 8, 6)])),
    cbnbarncoo=dict(whole={}, damaged=dict(roof=[(-5, -4, 21, 3.2)], walls={}, fires=[(-6, -4, 20, 8.5), (10, 15.5, 18, 8), (-18, 20, 21, 7.5), (-22.5, -7, 7, 6.5), (23.4, 21, 9, 6), (16, -27, 10, 5.5)], fold=[(0, 2.5), (5, 2.5)], coop=.5),
                    ruin=dict(roof=[(-6, 2, 23, 6.4), (10, 15, 19, 4.4), (-18, 20, 22, 5)], walls={0: [(16, 14, 8)], 2: [(30, 14, 8)], 5: [(12, 12, 7)]}, fires=[(-5, 0, 16, 11), (10, 16, 15, 9), (-18, 20, 18, 9), (-22.5, -7, 7, 8), (-12, -20, 12, 8), (16, -28, 3, 9), (23, 20, 11, 7)], fold=[(0, 9), (4, 11)], coop=1.)))
BROKEN = debris((rgb(150, 116, 78), rgb(112, 82, 56), rgb(84, 62, 46), rgb(176, 146, 108), rgb(122, 122, 118)), 2.4)
trims = lambda b, ends, wide=1.2, **k: b.beams(ends, wide, .45, lambda c: (c.lay(c.all, WHITE, .9), c.lay(.5 * step(.45, .7, cloud(c.P, .5, 4, 3)), rgb(128, 116, 100))), **k)

# ---------------------------------------------------------------- the high barn and its silo
X0, X1, Y0, Y1, EAVE, TOP, MID = -3.1, 21.9, -24.9, 12.6, 27.5, 40., 9.4; GLIM = rgb(214, 190, 112)
def gateway(wide, high, base=rgb(92, 66, 46), lit=.42):
    """What one sees behind an open gate: brown boards a little inside, in the shade above; by night light comes through between them and below the beam"""
    def paint(c, u, v): boards_ = u / 2.05 - .03; f = np.abs(boards_ % 1 - .5); planked(base, 2.05)(c, u, v); c.col = c.col * (.50 + .55 * step(high, high * .45, v))[:, None]; crack = np.exp(-((.5 - f) * 2.05 / .20) ** 2) * (.25 + .75 * step(.4, .65, men.noise(np.c_[np.round(boards_), v * .18, 0 * v], 1., 4))); c.glow = c.glow + GLIM * (lit * np.maximum(.75 * crack, np.exp(-((high - .5 - v) / .35) ** 2)) * step(0, .25, v / high))[:, None]; c.lies -= 1
    return paint
GUTTER = lambda c: (c.lay(c.all, rgb(146, 138, 128), .6), c.lay(.5 * step(.5, .7, cloud(c.P, .4, 3, 2)), RUST))
def high_barn(b, w, state):
    wood, hit = boards(WOOD_ * 1.15, 1.5, 4), w.get('walls', {}); more = state == 'ruin'; inner = boards(WOOD_ * 1.25, 1.9, 6) if more else None; L = Y1 - Y0
    hatch = crossed(9.4, 5.2, WOOD_ * .9, WHITE, .75, n=2)
    def half(c, u, v): hatch(c, u, v); gone = step(-.25, .25, u - 4.6 + .9 * np.sin(v * 1.9) + 1.4 * (men.noise(c.P, .9, 6) - .5)); c.lay(gone, COAL * .7); c.lay(.8 * gone * step(.45, .25, np.abs(u - 6.1 - .45 * v)), WHITE * .55); c.lay(.62 * (.6 + .5 * cloud(c.P, .5, 7, 2)), rgb(58, 54, 50))
    def sooty(c, u, v): hatch(c, u, v); c.lay(.35 + .35 * step(.45, .65, cloud(c.P, .35, 9, 2)), rgb(62, 58, 54))
    shut = lambda at, z=17.2, broken=False: (at, z, 9.4, 5.2, hatch if state == 'whole' else half if broken else sooty, .35 if broken and state != 'whole' else .15); gate = lambda at: (at, -.5, 10., 15.4, gateway(10., 15.4), 1.1); front = (X1 - X0) / 2
    gable = [(0, EAVE), (front, TOP), (X1 - X0, EAVE)]; flat = lambda at, z, wide, high: (at, z, wide, high, small_window(wide, high), .4); ends = [gate(front), (front, 18.6, 7.4, 4.6, crossed(7.4, 4.6, WOOD_ * .9, WHITE, .7, n=2), .15), flat(front, 28.4, 3.8, 3.8)]; sides = [shut(L / 2 - 10), shut(L / 2 + 10, broken=True)]
    b.wall((X1, Y0), (X1, Y1), EAVE, openings=sides, paint=wood, bites=hit.get(0, ()), trim=WHITE); ahead = b.wall((X1, Y1), (X0, Y1), gable, openings=ends, paint=wood, bites=hit.get(1, ()), trim=WHITE)
    b.wall((X0, Y1), (X0, Y0), EAVE, openings=sides, paint=wood, bites=hit.get(2, ()), trim=WHITE); b.wall((X0, Y0), (X1, Y0), gable if not more else EAVE, openings=ends if not more else (), paint=wood, bites=hit.get(3, ()), trim=WHITE)
    trims(b, [((x, y, -2), (x, y, EAVE + .4 * more)) for x in (X0 - .1, X1 + .1) for y in (Y0 - .1, Y1 + .1)] + [((X0, y, EAVE - .6), (X1, y, EAVE - .6)) for y in (Y0 - .25, Y1 + .25)][more:] + [((MID - 6.4, y, 15.9), (MID + 6.4, y, 15.9)) for y in (Y0 - .25, Y1 + .25)][more:], 1.5)
    for y, s in ((Y1 + .3, 1), (Y0 - .3, -1)):                           # the wings of both gates stand open, the boards behind them in the shade
        for k in (-1, 1):
            if s < 0 and state != 'whole': continue
            b.wing((MID + k * 5., y), 5.2, 15., (90 - k * 75) * s + (0 if state == 'whole' or k > 0 else -9), tip=0 if state == 'whole' else 2.5 * k, trim=WHITE * 1.03)
    if state != 'whole': [b.box((0, 15), (0, 5.2), (-.2, .2), lambda c: crossed(15, 5.2, rgb(120, 92, 64), WHITE)(c, c.a + 7.5, c.b + 2.6), w=.06, at=[M], fine=1.1) for M in (put((-5.5, Y0 - 5.6, .5), turned(('x', 4), ('z', 3))), put((11.5, Y0 - 7.2, 1.1), turned(('x', 9), ('y', -6), ('z', 68))))]
    if b.held:                                                           # boards across the little windows of both gables and the hatches over the gates
        for k, M in enumerate((ahead, along_wall((X0, Y0), (X1, Y0)))): b.nailed(M @ put((front, 28.4, .2)), 4., 3.6, 2, k + 1); b.nailed(M @ put((front, 18.6, .2)), 7.4, 4.4, 2, k + 4)
    if more: return open_box(b)
    b.floor(box(X0, X1, Y0, Y1), .3, black, fine=.25); since = b.now(); tile = shingles(rgb(82, 89, 95), rgb(180, 188, 194), 1.2, 1.6, 4, .8); y0, y1 = Y0 - 1.3, Y1 + 1.2; holes = w.get('roof', ())
    R = [(23.9, y0, 26.2), (23.9, y1, 26.2), (MID, y1, TOP), (MID, y0, TOP)], [(-5.1, y1, 26.2), (-5.1, y0, 26.2), (MID, y0, TOP), (MID, y1, TOP)]
    for q, seed in zip(R, (1, 2)): b.slope(q, tile, holes, seed=seed, thick=.8)
    [b.beam(p, q, 1.3, .7, shingles(rgb(120, 124, 126), rgb(176, 180, 182))) for p, q in cut((MID, y0, TOP + .15), (MID, y1, TOP + .15), holes, long=6 if 'fold' in w else None)]; b.poles([e for x in ((24.1, -5.2) if state == 'whole' else (24.1,)) for e in cut((x, y0, 26.), (x, y1, 26.), holes)], .5, GUTTER, 5)
    for s, x in ((1, 17.4), (-1, 1.4)):
        for y in (3.7, -16.2):
            if any(math.dist((x, y), h[:2]) < h[3] + 2 for h in holes): continue
            M = put((x, y, 0), np.diag([s, s, 1.]).astype(float)); pane = small_window(2.9, 3.2, colour=rgb(255, 160, 60), much=1.6); z = 31.; b.add([panel(M @ put((3.4, 0, z), np.array([(0, 1, 0), (0, 0, 1), (1, 0, 0)], float).T), [(-2, -1.5), (2, -1.5), (2, 3.2), (0, 5.2), (-2, 3.2)], [flatly(square(2.9, 3.2)) + (0, -.4)])], boards(WOOD_, 1.3)); b.add([panel(M @ put((3.1, 0, z - .4), np.array([(0, 1, 0), (0, 0, 1), (1, 0, 0)], float).T), square(2.9, 3.2))], lambda c: pane(c, c.a + 1.45, c.b), fine=1.3); b.held and b.nailed(M @ put((3.6, 0, z - .5), np.array([(0, 1, 0), (0, 0, 1), (1, 0, 0)], float).T), 3.1, 3.4, 3, int(y) + 20 + s)
            for k in (-1, 1): b.add([panel(M @ put((0, k * 2, z), np.array([(-k, 0, 0), (0, 0, 1), (0, k, 0)], float).T), [(-3.4 * k if k > 0 else -3.4 * k, -1.5), (4 * k, 3.2), (-3.4 * k, 3.2)][:: 1 if k > 0 else -1])], boards(WOOD_, 1.3), fine=.6); b.slope([tuple(v_lean(M, V(*p)[None])[0]) for p in (((4.1, 2.9, z + 2.5), (-4, 2.9, z + 2.5), (-7, 0, z + 5.6), (4.1, 0, z + 5.6)) if k > 0 else ((-4, -2.9, z + 2.5), (4.1, -2.9, z + 2.5), (4.1, 0, z + 5.6), (-7, 0, z + 5.6)))], tile, thick=.35, edges=(0, 1, 3), fine=.8)
    brick = lambda c: (bricks(rgb(168, 160, 150), (1.6, .8))(c), c.lay(.85 * step(41, 42.6, c.z + cloud(c.P, .8, 2, 2)), SOOT)); b.box((5., 8.), (8.2, 11.2), (33, 42.3), brick, w=.15, fine=.9); b.box((4.7, 8.3), (7.9, 11.5), (41.6, 42.5), rgb(150, 144, 136), w=.1, fine=.7); b.box((5.5, 7.5), (8.7, 10.7), (42.4, 42.56), black, w=0, fine=.5)
    b.cast.append(solid([[(x, y, z) for x, z in ((-4.6, 26.6), (MID, TOP - .6), (24.2, 26.6))] for y in (y0 + .4, -6, y1 - .4)], 0)); return since
def open_box(b):
    """The barn has lost its roof: one looks down between its walls, sees on them the shutters with their crosses from inside, and on the floor what the roof has become"""
    old = boards(WOOD_ * .72, 1.5, 6); tile = shingles(rgb(96, 100, 102), rgb(186, 190, 190), 1.2, 1.6, 4, .8); E = lambda a, e: (a, e, b.wall)
    for a, e, top, bites in (((X1, Y1), (X1, Y0), EAVE, [(10.5, 29, 3), (31.5, 29, 3.5)]), ((X0, Y0), (X0, Y1), EAVE, [(6.5, 29, 3.5), (28.5, 28.5, 3)]), ((X0, Y1), (X1, Y1), [(0, EAVE), ((X1 - X0) / 2, TOP), (X1 - X0, EAVE)], ())):
        d = unit(V(e[0] - a[0], e[1] - a[1])); off = V(d[1], -d[0]) * .7; L = math.dist(a, e); cross_ = [(L / 2 - 10 * (L > 30), 16.9), (L / 2 + 10, 16.9)][:1 + (L > 30)]; M = b.wall(tuple(V(*a) + off), tuple(V(*e) + off), top, 1, paint=old, bites=bites)
        for at, z in cross_: b.add([panel(put((at, z, .12)), square(9.4, 5.2))], lambda c, at=at, z=z: crossed(9.4, 5.2, WOOD_ * .8, WHITE * .62, .75, n=2)(c, c.a - at + 4.7, c.b - z), M)
    b.floor(box(X0, X1, Y0, Y1), .5, lambda c: c.lay(c.all, EARTH * .6), fine=.3); b.heap((9.4, -6, .4), (11, 17), 5.5, debris((rgb(84, 66, 48), rgb(58, 46, 38), rgb(44, 38, 34), rgb(104, 86, 66), rgb(66, 64, 62)), 2.4), 3, fine=.7); b.rubble((9.4, -6, 1.5), (9, 15), 22, (old, CHAR, tile, boards(BARK)), 5, (1.8, 4.6), 4.5)
    for q, holes, seed in (([(13, -20, 4.2), (20.8, -18, 9), (20.4, -3, 13.5), (11.5, -4, 8)], [(17, -11, 9, 2.6)], 1), ([(4, 10.5, 5), (-2.2, 9, 12.5), (-2.2, -4, 14), (5.5, -5, 7.5)], [(1, 3, 10, 2.4)], 2), ([(12, 1, 8.2), (20.6, 0, 11), (20, 11.2, 7), (10.5, 11.5, 5.6)], [(13, 9, 7, 2.5)], 3), ([(1.5, -21, 4.5), (11, -18, 7), (9.5, -7.5, 10), (0, -8, 9)], [(5, -19, 6, 3)], 4)): b.slope(q, tile, holes, seed=seed, thick=.7, beams=False, edges=(0, 1, 2, 3))
    b.beams([((-1, -18, 15), (13, -6, 7)), ((20.6, -12, 19), (6, 4, 8)), ((2, 9, 16), (17, -2, 9)), ((8, -22, 2), (15, -9, 15))], 1., 1., boards(BARK * 1.2)); trims(b, [((16, 11.9, 17), (4, 5, 8)), ((18, -21, 3), (20, -9, 10))], 1.)
    for a, e in (((X1 - 1.2, Y0), (X1, Y1)), ((X0, Y0), (X0 + 1.2, Y1)), ((X0, Y1 - 1.2), (X1, Y1))): b.casts(box(a[0], e[0], a[1], e[1]), (-2, EAVE - 1))
    return b.now()
def silo(b, w, state):
    """A tower of small pale bricks, their plaster off here and there, with a dark cap of shingles in two steps. Hit, it still stands upright, as where the wire of soldiers lies round it, but its cap is crushed on one side"""
    open_ = state == 'ruin'; x, y = (-14.8, 19) if not open_ else (-10.6, 17.3); M = np.eye(4) if not open_ else put((x, y, 0)) @ put((0, 0, 0), turned(('y', -12), ('x', -13.5))) @ put((-x, -y, 0)); b.on('body', lean=M); at = put((x, y, 0), UP)
    def walled(c):
        a = np.arctan2(c.c, c.b) * 7.1; row = np.floor(c.a / .8); q = a / 2.6 + .5 * (row % 2) + .6 * chance(row, seed=3); i = np.floor(q); c.run = np.c_[a, c.a]; c.lay(c.all, rgb(200, 191, 181), .95); c.col = c.col * (.86 + .24 * chance(i, row, seed=5))[:, None]; gap = np.minimum(c.a / .8 - row, 1 - c.a / .8 + row) * .8; c.col = c.col * (1 - .34 * np.exp(-(gap / .14) ** 2) * (.4 + .6 * step(.35, .6, cloud(np.c_[a * .3, row * 2.1, 0 * a], 1., 7, 2))) - .18 * np.exp(-(np.minimum(q - i, 1 - q + i) * 2.6 / .13) ** 2))[:, None]
        bare = step(.59, .66, cloud(np.c_[a, c.a * 1.1, 0 * a], .17, 9, 3)); c.lay(.80 * bare, mix(rgb(132, 88, 74), rgb(92, 62, 54), chance(i, row, seed=8))); c.lay(.55 * step(6.5, 0, c.a + 5 * (cloud(c.P, .25, 4, 2) - .5)), rgb(104, 76, 64)); c.lay(.4 * step(.5, .75, cloud(np.c_[a * .6, c.a * .05, 0 * a], 1., 11, 2)) * step(20, 37, c.a), rgb(110, 100, 94)); c.bare = c.all * .5
    b.round([(-3, 7.2), (37.5, 7.1)] + ([(37.5, 6.4), (30, 6.4), (30, 0)] if open_ else []), at, lambda c: (walled(c), c.lay(1. * (np.hypot(c.b, c.c) < 6.7) * (c.a > 5), COAL)), 16, w=.2, fine=.95); dark_, light = shingles(rgb(64, 70, 72), rgb(132, 140, 142), 1.25, 1.9, 6, .5), shingles(rgb(118, 124, 126), rgb(186, 190, 190), 1.3, 1.9, 8, .8)
    def hat(c): a, e = c.a, c.b; c.a, c.b = c.t, c.s; c.run = np.c_[c.t, c.s]; up = (c.L[:, 2] < 39.5) & (c.LN[:, 2] > .3) & (c.LN[:, 2] < .95); held = copy.copy(c); held.col, held.lies = c.col.copy(), c.lies.copy(); dark_(c); light(held); c.col[up] = held.col[up]; c.lay(.5 * band(39.3, 40.3, c.z, .2) * (c.LN[:, 2] < .3), rgb(34, 36, 38)); c.a, c.b = a, e; c.lies += .25
    ring = lambda r, z, dx=0., low=(0., 0.): [(x + dx + r * math.cos(t), y + r * math.sin(t), z - max(0., -math.cos(t)) * low[0] - abs(math.sin(t)) * low[1]) for t in np.radians(np.arange(8) * 45 + 22.5)]; crush = state == 'damaged'
    if not open_: b.add(solid([ring(8.1, 37.3), ring(8.1, 37.7), ring(5.1, 39.4), ring(4.75, 43.8, .7 * crush, (2.6 * crush, 0.)), ring(.12, 47.5 - 2.6 * crush, 1.9 * crush)], .12), hat)
    else: b.round([(36.8, 7.6), (38., 7.5), (38., 6.3), (36.8, 6.3)], at, lambda c: c.lay(c.all, rgb(166, 160, 152)), 16, w=.1, fine=.7)
    b.cast.append([Sheet(v_lean(M, sh.at), sh.normal, sh.flat, sh.tri) for sh in solid([[(x + r * math.cos(t), y + r * math.sin(t), z) for t in np.radians(np.arange(8) * 45)] for z, r in (((-2, 6.7), (36.5, 6.7)) if open_ else ((-2, 6.7), (37.4, 6.7), (38.2, 7.2), (39.4, 4.8), (43. - 2.6 * crush, 4.2), (46.5 - 2.6 * crush, .3)))], 0)]); b.on('body')

# ---------------------------------------------------------------- the long barn with its wing and the coop
def barred(wide, high, base=REDDISH * .86, rail=rgb(120, 92, 72)):
    """The large gate of the long barn, shut: two wings of boards, each with a brown cross; by night light stands in the joint between them and below the beam"""
    def paint(c, u, v): crossed(wide, high, base, rail, .9, n=2)(c, u, v); line = lambda d: np.exp(-(d / .30) ** 2); m = np.abs(u - wide / 2); c.lay(.8 * line(m), rgb(30, 24, 20)); c.glow = c.glow + GLIM * (1.15 * np.maximum(line(m - .28) * step(high, high - .8, v), line(high - .7 - v) * step(wide * .46, wide * .34, m)))[:, None]
    return paint
def doorway(wide, high):
    """An open door with darkness behind it; by night its edge is lit"""
    def paint(c, u, v): planked(rgb(50, 37, 29), 1.5)(c, u, v); d = np.minimum(wide - u, high - v); line = lambda d, w: np.exp(-(d / w) ** 2); c.glow = c.glow + GLIM * (.95 * np.maximum.reduce([line(wide - .5 - u, .42), line(high - .6 - v, .34), line(v - .8, .34)]) + .10 * (np.abs(u % 1.5 - .75) < .3))[:, None]; c.lies -= 1
    return paint
def long_barn(b, w, state):
    more = state == 'ruin'; wood, hit = boards(REDDISH, 1.7, 7, pale=rgb(130, 98, 76)), w.get('walls', {}); inner = boards(BARK * .7, 1.7, 6) if more else None; holes = w.get('roof', ()); dim = rgb(132, 118, 100); glaze = rgb(226, 206, 128)
    win = lambda at, z=5.: (at, z, 5., 4.6, black if more else small_window(5., 4.6, dim * .8, True, (2, 2), glaze), .3); g = [(0, 15.4), (10.7, 28.4), (21.4, 15.4)]; q = dict(inside=inner, trim=dim * .8)
    P = [((-1.1, -20), (-1.1, 12.6)), ((23.3, 12.6), (23.3, 30.2)), ((-1.1, 30.2), (-22.5, 30.2)), ((-22.5, 30.2), (-22.5, -20)), ((-22.5, -20), (-1.1, -20)), ((-1.1, 12.6), (23.3, 12.6)), ((23.3, 30.2), (-1.1, 30.2))]; hi = [15.4, [(0, 14), (8.8, 24.6), (17.6, 14)], g, 15.4, g, 14, 14]
    doors = {0: [win(14)], 1: [win(8.8)], 2: [(10.7, -.5, 15., 12.6, black if more else barred(15., 12.6), .25), (10.7, 18, 3.6, 3.4, black if more else small_window(3.6, 3.4, dim, False), .3)], 3: [win(12), win(36)], 4: [(11., -.5, 5.4, 13.2, black if more else doorway(5.4, 13.2), .7), (10.7, 18, 3.6, 3.4, black if more else small_window(3.6, 3.4, dim, False), .3)], 5: [win(12)], 6: []}
    for i, (a, e) in enumerate(P):
        M = b.wall(a, e, hi[i], openings=doors.get(i, ()), paint=wood, bites=hit.get(i, ()), peeps={0: [(23, 7.4, 1.6)], 1: [(3.6, 7.2, 1.5)], 3: [(23, 7.4, 1.6), (43, 7.4, 1.6)], 4: [(18., 7.6, 1.7)], 5: [(19.4, 7.2, 1.6)]}.get(i, ()) if b.held else (), **q)          # where soldiers sit in it
        if b.held and state != 'whole': [b.nailed(M @ put((at, z, .1)), wide, high, 3, k + i) for k, (at, z, wide, high, *_) in enumerate(doors.get(i, ())) if 4 < high < 6]
    trim = lambda c: (c.lay(c.all, rgb(92, 70, 56), .9), c.lay(.4 * step(.5, .7, cloud(c.P, .5, 4, 2)), dim))
    b.beams([((x, y, -2), (x, y, z)) for x, y, z in ((-1, -20.1, 15), (-22.6, -20.1, 15), (-22.6, 30.3, 15), (23.4, 30.3, 13.6), (23.4, 12.5, 13.6))] + [((x0, y, 15.2), (x1, y, 15.2)) for x0, x1, y in ((-22.6, -1, -20.2), (-22.6, -1, 30.4))], .9, .7, trim); b.floor(box(-22.5, -1.1, -20, 30), .3, black, fine=.2); b.floor(box(-1.1, 23.3, 12.6, 30.2), .3, black, fine=.2)
    since = b.now(); tin = patchy(weathered(19.5, seed=5)) if b.winter else weathered(19.5, seed=5); A = -11.8
    main = [(-.0, -20.9, 14.6), (-.0, 31.2, 14.6), (A, 31.2, 30), (A, -20.9, 30)], [(-23.8, 31.2, 14.6), (-23.8, -20.9, 14.6), (A, -20.9, 30), (A, 31.2, 30)]; wing = [(-1.2, 11.5, 13.2), (24.2, 11.5, 13.2), (24.2, 21.4, 26), (-9., 21.4, 26)], [(24.2, 31.3, 13.2), (-1.2, 31.3, 13.2), (-9., 21.4, 26), (24.2, 21.4, 26)]
    for k, r in enumerate((*main, *wing)): b.slope(r, tin, holes, edges=(0, 1, 3) if k < 2 else (0, 1) if k == 2 else (0, 3), thick=.5, seed=k + 3)
    for p, q_ in (((A, -21, 30.1), (A, 31.3, 30.1)), ((-9, 21.4, 26.1), (24.3, 21.4, 26.1))): [b.beam(a, e, 1.3, .4, lambda c: (c.lay(c.all, rgb(146, 160, 164), .95), c.lay(.6 * step(.45, .7, cloud(c.P * V(.3, .3, 1), 1.2, 4, 2)), rgb(86, 90, 88)))) for a, e in cut(p, q_, holes, long=6 if 'fold' in w else None)]
    if not more: b.wing((-22.5 + 8.1, -20.45), 5.6, 12.4, 190 if state == 'whole' else 203, rgb(158, 130, 106), rgb(222, 208, 186), .7, .75, 0 if state == 'whole' else -4)          # its door stands open, a pale leaf with a cross
    b.round([(-1, 1.9), (1.1, 1.9), (1.2, .1)], put((-12.1, -22.9, 0), UP), lambda c: (c.lay(c.all, rgb(168, 162, 156), .95), blotch(c, 1.1, .7, .8, 3)), 7, w=.12, fine=.7)          # the stone before it
    b.box((-9.8, -6.9), (8.7, 11.8), (20, 31), lambda c: (bricks(rgb(160, 124, 104), (1.6, .8))(c), c.lay(.8 * step(29, 31, c.z + cloud(c.P, .8, 2, 2)), SOOT)), w=.15, fine=.9); b.box((-9.3, -7.4), (9.2, 11.3), (31, 31.1), black, w=0, fine=.5); b.round([(-2, .8), (1.2, .8), (1.3, 1.5), (3., .1)], put((16., 15.6, 20), UP), lambda c: (c.lay(c.all, rgb(150, 122, 98), .6), c.lay(.5 * step(.45, .7, cloud(c.P, .8, 3, 2)), RUST)), 7, w=.05, fine=.7)
    b.casts(box(-22, -1.6, -19.5, 29.7), (-2, 15)); b.casts(box(-2, 22.8, 13.1, 29.7), (-2, 13.5)); b.cast.append(solid([[(x, y, z) for x, z in ((-23.2, 14.8), (A, 29.5), (-.6, 14.8))] for y in (-20.6, 0, 30.9)], 0)); b.cast.append(solid([[(x, y, z) for y, z in ((12, 13.4), (21.4, 25.5), (30.8, 13.4))][::-1] for x in (-8, 23.9)], 0)); return since
def patchy(paint):
    """Old boards below thin snow: it lies in long streaks and lets through as much as it hides, as on the roof that people know"""
    def coat(c): paint(c); u, v = c.a, c.b; o = 0 * u; n = cloud(np.c_[u * .30, v * .055, o], 1., 51, 3) + .22 * (men.noise(np.c_[u * 1.6, v * .5, o], 1., 52) - .5); c.snow = .06 + .60 * step(.42, .62, n)
    return coat
def coop(b, w, state):
    """A low house for hens below one slope of metal, and a run with a fence of crossed laths"""
    fell = w.get('coop', 0); wood = boards(rgb(112, 84, 64), 1.4, 9); dim = rgb(108, 88, 70)
    if fell < 1:
        c = [(8.8, -32.2), (23.6, -32.2), (23.6, -25.4), (8.8, -25.4)]; [b.wall(a, e, t, paint=wood, openings=o, trim=dim, fine=.8) for a, e, t, o in zip(c, c[1:] + c[:1], (9.6, [(0, 9.6), (6.8, 12)], 12, [(0, 12), (6.8, 9.6)]), ((), (), ((4, .5, 2.6, 3.4, black, .4), (10.5, 4.6, 5., 3.2, black, .4)), ()))]; b.slope([(8., -33.3, 9.6), (24.3, -33.3, 9.6), (24.3, -24.6, 12.7), (8., -24.6, 12.7)], weathered(9., seed=8), w.get('roof', ()), thick=.4); b.round([(-.5, .5), (.8, .5), (.9, 1.), (1.9, .1)], put((10.8, -27.8, 11.4), UP), rgb(150, 122, 98), 6, w=.04, fine=.6); b.casts([(9, -32), (23.4, -32), (23.4, -25.6), (9, -25.6)], (-1, 10))
    else: b.slope([(8.5, -31, .8), (22.5, -33.5, 1.2), (24, -25, 3.6), (9.5, -24, 4.4)], weathered(9., seed=8), [(17, -30, 2, 3.5)], thick=.4, beams=False); b.rubble((16, -28, 0), (9, 5), 12, (wood, dim, weathered(9., seed=8), CHAR), 5, high=1.5)
    wood_ = lambda c: (c.lay(c.all, dim * .85, .9), c.lay(.5 * step(.45, .7, cloud(c.P, .6, 5, 2)), BARK * .8)); b.lattice([(8.6, -25), (8.6, -9.2), (23.8, -9.2), (23.8, -25)], 6.8, 5.2, wood_, lie=() if not fell else (1, 4) if fell < 1 else (0, 2, 3, 5, 7))
    if not fell: b.box((11, 17), (-15.4, -13.6), (-.5, 1.3), planks(dim, .9), w=.1, fine=.6)
    def trodden(c): d = np.minimum(np.minimum(c.x - 8.6, 23.8 - c.x), np.minimum(c.y + 25, -9.2 - c.y)); c.lay(c.all, rgb(112, 98, 76), .95); blotch(c, 1.12, .84, .14, 5); c.lay(.45 * step(.55, .7, cloud(c.P, .7, 9, 2)), rgb(168, 146, 96)); c.col = c.col * (.8 + .2 * step(0, 2, d))[:, None]
    b.stack(box(8.6, 23.8, -25, -9.2), [(-2, 0), (.15, 0)], trodden, w=0, fine=.5)

LOOSE = dict(cbbrnshed='BOX01,CBBRNSHED,DOOR2,DEBRIS01,DOOR,DOORS,SHED', cbnbarncoo='FENCE,BARN INNER ROOF,BARN ROOF,DEBRIS01,BARN ROOF ALPHA')
BAGS = dict(cbbrnshed='SNDBG03', cbnbarncoo='SNDBG02,SNDBG03,SNDBG1'); POINTS = dict(cbbrnshed=768, cbnbarncoo=768)
@seasons
def make(house, state):
    told, state = state, plain(state); w = WOUNDS[house].get(state); b = House(house, told, boards(), LOOSE[house], BAGS[house], (FALLEN[house] if w is None else w).get('fires', ()), POINTS[house])
    if state == 'rubble': return fallen(b, house)
    tall = house == 'cbbrnshed'; since = (high_barn if tall else long_barn)(b, w, state)
    if 'fold' in w:
        if tall: a, m, e = (d for _, d in w['fold']); b.fall(since, folded([(-7, -28, 0), (27, -28, 0), (27, 15, 0), (-7, 15, 0), (MID, -27, m), (MID, 15, e), (MID, -6, a)], [(0, 6, 3), (0, 4, 6), (3, 6, 5), (1, 2, 6), (4, 1, 6), (6, 2, 5)]), 26, 40)
        else: a, m = (d for _, d in w['fold']); b.fall(since, folded([(-25, -23, 0), (1, -23, 0), (1, 33, 0), (-25, 33, 0), (-11.8, -23, 1), (-11.8, 33, .5), (-11.8, 0, a + m), (26, 33, 0), (26, 10, 0), (26, 21.4, a), (1, 10, 0), (1, 21.4, a)], [(0, 6, 3), (0, 4, 6), (3, 6, 5), (4, 1, 6), (1, 10, 6), (6, 10, 11), (6, 11, 2), (6, 2, 5), (10, 8, 9), (10, 9, 11), (11, 9, 7), (11, 7, 2)]), 13.5, 29)
    (silo if tall else coop)(b, w, state)
    if tall and state == 'damaged': b.beam((-5., -26.6, 26.6), (-5.2, 3.6, -.6), 1.25, .9, lambda c: (GUTTER(c), np.multiply(c.col, .62, out=c.col), c.lay(.4 * step(.45, .7, cloud(c.P, .25, 8, 2)), COAL)), fine=.8)
    if tall and state != 'ruin': b.casts(box(X0 + .5, X1 - .5, Y0 + .5, Y1 - .5), (-2, EAVE - 1))
    if state != 'whole':
        more = state == 'ruin'; wood = boards(WOOD_ if tall else REDDISH); tin = shingles(pale=rgb(190, 194, 194)) if tall else weathered(6.)
        for i, (x, y, rx, ry) in enumerate((((24, -12, 6, 9), (6, 15, 8, 5), (-5, -8, 5, 8)) + ((22, 8, 7, 7), (10, -27, 10, 5), (-5, 6, 5, 8)) * more) if tall else (((1, -6, 5, 8), (14, 10, 9, 4), (-24, 12, 4, 8)) + ((-12, -22, 9, 4), (-24, -8, 4, 9), (24, 22, 4, 8)) * more)): b.cinders((x, y), (rx, ry), i + 1, .7 + .6 * more); b.rubble((x, y, .2), (rx, ry), 6 + 4 * more, (wood, CHAR, tin, BARK), i + 4, (1.5, 3.6), .6 + .7 * more); b.wreck((x, y, .3), (rx, ry), 3 + 2 * more, i + 9, (3, 8), .8, (BARK, CHAR), 0)
    return b

FALLEN = dict(cbbrnshed=dict(fires=[(16, -16, 8, 6), (-14, 18, 15, 7), (2, 8, 9, 5)]), cbnbarncoo=dict(fires=[(-12, -7, 1, 9), (11, 15, 1, 8), (-18, 22, 4, 7), (15, -26, 2, 8)]))
HEAP = jumble((rgb(190, 150, 104), rgb(142, 104, 70), rgb(104, 76, 52), rgb(206, 172, 126), rgb(122, 90, 62), rgb(168, 128, 86)))
def fallen(b, house):
    """Stumps of the walls, and in and over them the pieces of the roof"""
    tall = house == 'cbbrnshed'; wood = boards(WOOD_ if tall else REDDISH, 1.8, 4); inner = boards(BARK * .7, 1.8, 6); tin = shingles(rgb(70, 73, 74), rgb(168, 172, 172), 1.5, 2.4, 4, .8) if tall else weathered(18., seed=5)
    if tall:                                                             # one large brown heap; on its slope ahead lie pieces of the roof, out of it beams stick up high, beside it stands what is left of the silo
        tin = shingles(rgb(104, 110, 114), rgb(190, 196, 198), 1.2, 1.6, 4, .8); c = [(X1, Y0), (X1, Y1), (X0, Y1), (X0, Y0)]; bites = ([(8, 6, 7), (27, 6, 9)], [(6, 6, 6), (19, 6, 7)], [(10, 6, 8), (28, 6, 8)], [(12, 6, 9)]); [b.wall(a, e, 6., paint=wood, bites=q, inside=inner, seed=i + 2) for i, (a, e, q) in enumerate(zip(c, c[1:] + c[:1], bites))]
        for k, (x, y, rx, ry, h) in enumerate(((6, -5, 19, 22, 11.5), (10, 7, 12, 10, 13.5), (-9, 7, 13, 12, 6.5), (22, -12, 8, 14, 3.5), (-12, 20, 11, 9, 4))): b.heap((x, y, -.3), (rx, ry), h, HEAP, k + 1, fine=.75)
        with b.spared(.16):
            for q, holes, seed in (([(21.5, -24.5, 3.4), (22.6, -11, 4.6), (14.5, -9.6, 11.6), (13.2, -23, 9.6)], [(18, -18, 7, 2.)], 1), ([(22, -7.5, 5.), (21.2, 6, 6.2), (13.4, 7.4, 14.4), (13.8, -6.6, 13.4)], [], 2), ([(3.2, 14.6, 9.6), (4.4, 4.6, 10.4), (12.2, 5.8, 15.2), (12., 14.4, 14.2)], [], 3), ([(-8, -12, 3.2), (-3.4, -20.5, 3.4), (3.4, -16.5, 8.2), (-1.6, -8.6, 9.)], [], 4)): b.slope(q, tin, [*holes, (*q[1], 2.6), (*q[3], 2.2)], seed=seed, thick=.7, edges=(0, 1, 2, 3), beams=False)
        b.slope([(20.5, 15.6, 1.2), (7.4, 17.4, .9), (9.4, 13.2, 11.4), (16.8, 12.4, 10.4)], boards(WOOD_ * 1.1, 1.5, 4), [(20.5, 15.6, 1.2, 2.4)], thick=.5, beams=False); b.nailed(put((13.4, 15.6, 5.4), turned(('x', 78), ('z', 188))), 4.4, 3.6, 2, 2, 0., WHITE, .5)          # the gable lies against it
        b.beams([((7, 3, 6), (17, 13, 25)), ((-2, -9, 3), (-9, -19, 21)), ((14, -14, 6), (25, -23, 17))], 1.1, 1.1, boards(WOOD_ * 1.25)); b.beams([((2, -6, 7), (-6, 4, 13)), ((16, -2, 11), (10, 12, 17)), ((-12, 2, 2), (-3, 12, 10))], .9, .9, boards(BARK * 1.2)); b.beam((-4.8, -26.4, 25.6), (-4.6, 3.2, -.6), 1.2, .9, GUTTER); b.beam((32, -23, .6), (22.6, 11, 14), 1.2, .9, GUTTER); trims(b, [((2, 17.5, .6), (10, 12.8, 14.6)), ((-8, -14, .6), (-4, -2, 9))], 1.1); heaps = ()
        b.rubble((6, -4, 2), (17, 19), 20, (wood, boards(WOOD_ * 1.4, seed=8), CHAR, BARK * 1.3), 4, (1.8, 4.6), 9.5); b.rubble((-9, 9, .8), (10, 10), 9, (wood, tin, BARK * 1.3), 7, (1.6, 3.8), 4.5)
        b.wing((-1.5, 17.2), 13, 4.6, 15, rgb(120, 92, 64), WHITE, .8, tip=-5); M = put((-13.5, 18, 0)) @ put((0, 0, 0), turned(('y', -12), ('x', -20))); b.on('body', lean=M); b.round([(-5, 7.2), (19, 7.), (19, 6.3), (9, 6.3), (9, 0)], put((0, 0, 0), UP), lambda c: (bricks(rgb(176, 168, 162), (2.2, 1.15))(c), c.lay(.75 * step(.58, .66, cloud(c.P, .17, 8, 3)), rgb(120, 82, 70)), c.lay(1. * (np.hypot(c.b, c.c) < 6.6) * (c.a > 5), COAL)), 16, w=.2, fine=.8); b.on('body'); b.casts(box(X0 + 1, X1 - 1, Y0 + 1, Y1 - 1), (-2, 5)); b.casts([(-21, 13), (-9, 13), (-9, 26), (-21, 26)], (-1, 9)); b.cinders((-16, 22), (9, 8), 9, 1.5)
    else:
        P = [((-1.1, -20), (-1.1, 12.6)), ((23.3, 12.6), (23.3, 30.2)), ((-1.1, 30.2), (-22.5, 30.2)), ((-22.5, 30.2), (-22.5, -20)), ((-22.5, -20), (-1.1, -20)), ((-1.1, 12.6), (23.3, 12.6)), ((23.3, 30.2), (-1.1, 30.2))]; bites = ((), [(4, 9, 6)], [(8, 12, 8)], [(10, 6, 4), (38, 6, 5)], [(14, 12, 9)], [(12, 10, 9)], [(14, 10, 8)])
        for i, ((a, e), q) in enumerate(zip(P, bites)): b.wall(a, e, (1.6, 11, 13.5, 5.5, 11, 8, 10)[i], paint=wood, bites=q, inside=inner, seed=i + 2)
        b.floor(box(-22.5, -1.1, -20, 30), .3, black, fine=.2); b.floor(box(-1.1, 23.3, 12.6, 30.2), .3, black, fine=.2)
        for q, holes, seed in (([(3, -16, .9), (2.4, 2, 1.5), (-5.4, 1, 6.6), (-6, -15, 5.4)], [(-1, -6, 3, 3)], 1), ([(.6, 12, 1.2), (6.6, 11.6, 1.4), (6., 21, 7.4), (0, 21, 7)], [], 3), ([(15.8, 11, 1.6), (22.4, 11, 1.8), (21.4, 21.4, 7.6), (15.2, 21.6, 7.8)], [], 6), ([(-22, -12, 6.4), (-23, -20, 2), (-13.4, -20, 2.5), (-14.4, -12, 6)], [], 4)): b.slope(q, tin, holes, seed=seed, thick=.5)          # both large fires burn free on the floor between them
        with b.spared():                                                 # pale pieces of it lie along the walls
            for q, holes, seed in (([(-21.4, 28.5, .9), (-21.6, 12, 1.1), (-12, 12.5, 9.4), (-12, 29, 8.6)], [(-20, 22, 2, 2.4)], 8), ([(-21.5, 11.5, 1.), (-21, -3, .8), (-12, -1.4, 9.6), (-12, 12, 9.3)], [(-17, -2, 5, 2.6)], 9), ([(-2.8, 1, .8), (-2.2, 12, 1.2), (-11.7, 13, 9.2), (-11.7, 1.4, 9.6)], [(-5, 11.5, 2.5, 2.2)], 5), ([(-3, 13, 1.), (-4, 28, .8), (-11.7, 29.3, 8.4), (-11.7, 13.6, 9.)], [(-4, 21, 2, 2.2)], 6), ([(17, 9.6, .7), (26.4, 9.3, 1.), (26.8, 16.5, 7.), (17.6, 17.4, 5.8)], [(18, 10, 1.5, 2.2)], 7)): b.slope(q, weathered(11., base=rgb(138, 148, 148), pale=rgb(190, 208, 214), seed=5), holes, seed=seed, thick=.5)
        b.beams([((-12, -12, 2), (-4, 2, 13)), ((-20, 18, 2), (-10, 28, 14)), ((8, 24, 2), (20, 27, 12))], .9, .9, BARK * .8); heaps = ((-12, 12, 8, 12, 3), (8, 23.6, 11, 6, 2.5), (1, -8, 5, 8, .8), (-24, 8, 4, 10, .8), (12, 9, 9, 4, .8)); coop(b, dict(coop=1.), 'ruin'); b.casts(box(-22, -2, -19, 29), (-2, 6)); b.casts(box(-2, 22, 13, 29), (-2, 5)); b.box((-9.8, -6.9), (8.7, 11.8), (-1, 15), lambda c: (bricks(rgb(150, 112, 94), (1.6, .8))(c), c.lay(.6 * step(9, 15, c.z), SOOT)), w=.15, fine=.8)
    for i, (x, y, rx, ry, h) in enumerate(heaps): b.heap((x, y, .1), (rx, ry), h, BROKEN, i + 1, fine=.7); b.rubble((x, y, .3), (rx * .9, ry * .9), 15, (wood, boards(WOOD_ * 1.3, seed=8), tin, BARK), i + 4, (1.8, 5.2), h); b.wreck((x, y, .4), (rx, ry), 5, i + 9, (4, 10), h * .8, (BARK * 1.3, CHAR), 0)
    return b
