# Two jetties on piles: a narrow one with three lamps on tall poles, tyres at its head and a fisherman's things (cbnboatdoc), and a broad one with market stalls along one side (cbnboatdo2). Y 40 and Y 53 are the ends at the bank; the height 0 is the top of their boards.
from houses.river_parts import *
from houses.river_houses import eave_y, sunk

GRAIN = V(.055, .40, .17), 1.7                                            # soot runs along the boards, and ends at each elsewhere
def bank(b, half, y, paint):
    """Where the boards meet the land: a sill, and boards on edge that go into the earth, since the bank is never quite as high"""
    b.beams([((-half - .2, y - .2, -.3), (half + .2, y - .2, -.3))], .9, paint); b.side((half, y), (-half, y), -.3, -4., paint=boarded(DARKWOOD, 1.5, 4, upright=False), fine=.6)
def lamp(b, y, wood, iron_, top=30.5, broken=0., lean=0.):
    """A pole with an arm that holds a lamp over the middle of the way; broken: so much of the pole is left"""
    if broken: b.piles([(5.2, y, -2, broken, lean * broken, .3)], .5, wood, 7); return
    held = b.lean; b.on('body', lean=held @ put((5.2, y, 0)) @ racked(lean, lean * .6)); b.piles([(0, 0, -2, top)], .5, wood, 7); b.beams([((.2, -.5, 27.7), (-5, 9.6, 27.7))], .5, iron_); b.rods([((0, 0, top - .3), (-5, 9.5, 27.8)), ((-2.4, 4.7, 27.8), (-2.4, 4.7, 29.1))], .13, iron_, 3)
    b.round([(0, .0), (.05, .95), (.25, .95), (1.3, .25), (1.9, .25), (1.9, 0)], put((-5, 9.6, 25.7), UP), iron_, 9, w=0, fine=.8); b.round([(0, 0), (.25, .6), (.8, .6), (.8, 0)], put((-5, 9.6, 25.1), UP), lambda c: (c.lay(c.all, rgb(226, 214, 176)), setattr(c, 'glow', c.glow + LAMP * .9)), 8, w=0, fine=.6); b.on('body', lean=held)
def coil(b, at, r=1.5, turns=3, paint=None):
    """A rope laid down in rings"""
    for i in range(turns): b.add(soft(men.pipe([(at[0] + math.cos(t) * (r - .12 * i), at[1] + math.sin(t) * (r - .12 * i), at[2] + .25 + .4 * i) for t in np.linspace(0, 2 * np.pi, 11)], [.27] * 11, 4, up=(.01, .02, 1), close=(False, False)), True), paint or plank(rgb(168, 148, 108), 5), fine=.5)

# ---------------------------------------------------------------- the one with the lamps
LAMPS = (-.6, -20.6, -40.6)
LONG = dict(
    whole=dict(),
    damaged=dict(holes=[(3.4, -29, 3.6), (-4.5, 15, 3.), (5, 29, 2.4)], fires=[(1, -32, 0, 6.5), (2, 29, 0, 6), (4, -20, 4, 5)], gone=(1,), leans={2: .03}),
    ruin=dict(holes=[(3.4, -29, 5), (-4.5, 13, 4.4), (4.6, 29, 4), (-5, -8, 4), (4.5, 2, 3.6)], fires=[(1, -32, 0, 9), (2, 28, 0, 8), (-3, 3, 0, 7), (5, -20, 3, 6), (-3, -14, 0, 5)], gone=(1, 2), leans={0: .05}, sunk=[(3, -29, 17, 15, 4.2), (-3, 9, 16, 13, 2.6)]),
    rubble=dict(fires=[(0, 30, -1, 9), (2, 8, -7, 9), (0, -24, -8, 12), (-5, -40, 4, 6)], gone=(0, 1, 2)))
def long_dock(state):
    w = LONG[state]; b = House('cbnboatdoc', state, plank(REDWOOD), 'BOATDOCKS,ALPHA,OBJECT01', w.get('fires', ()), bright=.94, dusty=0.); b.grain = GRAIN; hurt, ruin, flat = state != 'whole', state == 'ruin', state == 'rubble'; b.pools = [(.2, y + 9.6, 0, 7.2) for i, y in enumerate(LAMPS) if i not in w.get('gone', ())]; tones = plank(REDWOOD * .96, 3), plank(REDWOOD * .87, 4), plank(REDWOOD * 1.03, 5); wood, post, iron_ = plank(REDWOOD * .8, 6), pile(REDWOOD * .82, 4), metal(rgb(126, 122, 110), rust=.6); holes = w.get('holes', ())
    lean = lambda x, y: (0, 0) if not hurt else (.3, 0) if not (ruin or flat) else (x * .22 + .6 * math.sin(y), (-1 if y < 5 else 1) * (1.2 + .8 * math.cos(x + y)))          # of a jetty in ruins no pile stands straight any more
    black = pile(CHAR * 1.2, 4) if flat else post
    b.piles([(x, y, -13.7, 2. + (2.2 if flat and x * y > 0 else 0), *lean(x, y)) for x in (-5.6, 5.6) for y in (20, 0, -20)], .95, black); k = 1.6 if hurt else 0; b.piles([(6.1, -40, -13.7, 14, k * .6 * (1 + ruin + flat), -k * 1.3), (-6.1, -40, -13.7, 10, -k * .7, -k), (4.7, -41.2, -13.7, 7)], .95, post)
    bank(b, 6, 40, wood); since = b.now()
    if flat:                                                             # what is left: two beams at the bank with a few boards, the rest lies burnt in the shallows
        charred = plank(CHAR * 1.2, 3), plank(REDWOOD * .5, 4), plank(COAL * 1.3, 5); b.beams([((-4.6, 39.4, -1.), (-5.6, 21, -1.6)), ((4.6, 39.4, -1.), (1.2, 27, -5.))], .9, wood); b.deck((-5.6, 5.6), (30.5, 40), 0, 2.1, tones, left=.5, seed=3, bed=False)
        for x, y, rx, ry, z in ((.5, 9, 6.5, 9, -6.6), (0, -22, 7, 12, -9.2)): b.cinders((x, y), (rx, ry), int(ry), 1.6, z, True); b.strew((x, y, z + .6), (rx * .9, ry * .9), 11, charred, (4, 10), 1.6, int(ry), steep=14)
    else:
        b.beams([((-6.3, y, -1.3), (6.3, y, -1.3)) for y in (20, 0, -20)], 1.2, wood); b.deck((-6, 6), (-40, 40), 0, 2.1, tones, holes, seed=3, bed=not ruin, snow=.55); b.beams([((x, -39.6, -1.), (x, 39.6, -1.)) for x in (-4.6, 4.6)], .9, wood)
        if hurt: b.boards([((x + 2, y - 1, .5), 7, ('y', 9), ('z', 52)) for x, y, r in holes[:2]] + [((x - 2, y + 2, .4), 5.5, ('y', -12), ('z', -24)) for x, y, r in holes[1:]], 1.9, .4, tones)
    # Its head: a thin dark rail and a wire between the two posts, boards below the way for the boats, and tyres as black as fenders are
    thin = plank(DARKWOOD * .9, 8); held = b.lean; b.on('body', lean=held @ put((0, -40, 0), turned(('x', 7 if hurt else 0), ('y', -5 if ruin or flat else 0)))); b.beams([((-6, 0, 4.1), (6, 0, 4.1))], .5, thin); b.boards([((0, -.3, z), 11.6, ('x', 90)) for z in (-2.6, -5)][int(hurt):], 1.3, .45, (thin,)); b.rods([((-6, 0, 8.6), (0, 0, 7.1)), ((0, 0, 7.1), (6, 0, 8.6))], .11, IRON * .55, 3); b.on('body', lean=held)
    b.tyre((2.9, -42.6, -4.2), 2.9, 1.7, (('z', 78),)); flat or b.tyre((7.7, -40.2, -5.2), 2.8, 1.5, (('z', -24),)); b.rods([((2.9, -42, -1.4), (3.4, -41.2, 1.2))], .14, DARKWOOD, 3)
    for i, y in enumerate(LAMPS):
        gone = i in w.get('gone', ()); lamp(b, y, plank(REDWOOD * .78, 7), iron_, broken=(13, 9, 15)[i] if gone else 0, lean=(.05 if gone else w.get('leans', {}).get(i, 0)))
    if 1 in w.get('gone', ()) and not flat: b.piles([(-3.4, -18, .7, 1.1, 4.2, 15.6)], .48, plank(REDWOOD * .78, 7), 6); b.rods([((.6, -3, 1.2), (-4.6, 5, .6))], .24, iron_, 4)
    # A fisherman's things, where the way is broad enough to pass them
    if not (ruin or flat): coil(b, (-3.9, 11.6, 0)); b.crate((-4., -35.6, 0), (2.8, 2.8, 2.2), 9, REDWOOD * .9); b.crate((-4.3, -32., 0), (2.4, 2.4, 1.9), -12, DARKWOOD * 1.3); b.net_over((-5.4, -39.5, 4.5), (1.4, -39.5, 4.5), (0, 1, .0), 2.8, seed=2)
    if 'sunk' in w: b.bend(since, sunk(w['sunk'], -2.2, -1.))
    b.casts(box(-5.9, 5.9, -39.8 if not flat else 31, 39.8), (-1.2, -.15)) if not ruin else [b.casts(box(-5.9, 5.9, a, e), (z - 1, z)) for a, e, z in ((15, 39.8, -.3), (-4, 14, -2.6), (-38, -18, -3.8))]; [b.casts(box(x - .7, x + .7, -40.7, -39.3), (-12, h)) for x, h in ((6.1, 13.6), (-6.1, 9.6))]; [b.casts(box(4.8, 5.6, y - .4, y + .4), (-1, 30)) for i, y in enumerate(LAMPS) if i not in w.get('gone', ())]
    return b

# ---------------------------------------------------------------- the one with the market
BROAD = dict(
    whole=dict(),
    damaged=dict(holes=[(-8, 34, 3.2), (-6.5, -12, 2.8)], fires=[(-5, 41, 0, 7.5), (-4, -8, 0, 7), (8.5, 7, 0, 5), (10.4, -4.6, 2.4, 4.2)]),
    ruin=dict(fires=[(5, -20, -2, 11), (-7, 42, 0, 8), (4, 12, -2, 8), (-8, -4, -1, 7), (-6, 24, 0, 6), (10, -33, 10, 7), (-11, -34, 13, 6)], sunk=[(9, -12, 26, 26, 9), (-3, 14, 24, 16, 4.5)]),
    rubble=dict(fires=[(0, 40, 0, 11), (1, 2, -9, 15), (1, -24, -9, 15), (9, -32, 4, 8)]))
GREENS, REDS, GOLD = [rgb(84, 170, 70), rgb(128, 182, 72), rgb(70, 146, 60)], [rgb(214, 46, 38), rgb(222, 84, 42), rgb(196, 36, 42)], [rgb(196, 148, 44), rgb(178, 124, 38), rgb(206, 166, 66)]; LIMES = [rgb(184, 190, 104), rgb(164, 176, 88)]; BROWNS = [rgb(128, 82, 50), rgb(146, 98, 58)]
WHITEWASH, TURQUOISE, BRICKRED = rgb(222, 212, 194), rgb(74, 146, 130), rgb(168, 42, 36)
def washed(base, under=BRICKRED, seed=4, much=.3, across=False):
    """Old boards with a coat of colour that has come off in places, and another colour shows below it"""
    def paint(c): plank(base, seed, 0, across)(c); c.lay(much * step(.56, .66, cloud(c.L * V(.6, 1, 1), .45, seed + 2, 3)), under); c.bare = c.all
    return paint
def edged(c):
    """The front edge of the first roof: red, with white scallops hanging in it"""
    w = 1.9; u = (c.a / w) % 1 - .5; c.lay(c.all, BRICKRED * 1.1, .95); c.lay(step(.44, .36, np.hypot(u * w, (c.b - c.b.max()) * .9) / 1.9 * 1.0), rgb(226, 220, 208)); c.bare = c.all
def straw(c):
    """A mat of old straw: short stalks this way and that, matted and dark in patches"""
    a, q = c.a + .5 * c.b, c.b - .5 * c.a; n, m = cloud(np.c_[a * .16, q * 1.3, a * 0], 1., 3, 3), cloud(np.c_[a * 1.3, q * .16, a * 0], 1., 8, 3); c.lay(c.all, rgb(166, 142, 90), .95); c.col = c.col * (.50 + .55 * n + .45 * m)[:, None]; c.lay(.62 * step(.50, .68, cloud(c.P, .34, 5, 3)), rgb(84, 66, 40)); c.bare = c.all * .6
def corn(c): c.lay(c.all, rgb(168, 122, 48), .95); q = np.c_[c.a * .5, c.b * 1.4, c.a * 0]; c.col = c.col * (.42 + .6 * cloud(q, 1.1, 4, 3) + .55 * cloud(q[:, [1, 0, 2]], 1.1, 9, 3))[:, None]; c.bare = c.all
def ragged_mat(b, x0, x1, y0, y1, z0, z1):
    """The mat as a roof: it hangs between its poles, and its edges are torn"""
    g = np.random.default_rng(5); nx, ny = 6, 9; u, v = np.meshgrid(np.linspace(0, 1, nx), np.linspace(0, 1, ny), indexing='ij'); fray = lambda on: np.where(on, g.uniform(-.55, .35, u.shape), 0); x, y = x0 + (x1 - x0) * u + fray((u == 0) | (u == 1)), y0 + (y1 - y0) * v + fray((v == 0) | (v == 1)); z = z0 + (z1 - z0) * u - .5 * np.sin(np.pi * u) * np.sin(np.pi * v) + g.uniform(-.12, .12, u.shape); net = np.stack([x, y, z], -1); n = np.array([0, 0, 1.]); b.add(sheet_up(net), straw, fine=1.); b.add([grid(net[::-1] - V(0, 0, .25), np.broadcast_to(-n, net.shape))], DARKWOOD, fine=.3)
    rim_ = np.concatenate([net[0], net[1:, -1], net[-1, -2::-1], net[-2:0:-1, 0]]); k = len(rim_); out = np.stack([rim_, rim_ - V(0, 0, .5)]); out = np.concatenate([out, out[:, :1]], 1); mid = rim_.mean(0); no = unit((out - mid) * V(1, 1, 0)); b.add([grid(out, no)], straw, fine=.5)
def pictured(seed, much=.9):
    """Boards with a coat of cream on which somebody has painted red and green fields long ago, no two alike, half washed off; no sign and no fruit that one could count"""
    def paint(c):
        washed(WHITEWASH * 1.06, rgb(150, 124, 104), seed, .45)(c); low = c.b - c.b.min() if len(c.b) else c.b; high = max(low.max(), .1) if len(c.b) else 1.; rough = cloud(c.L * V(.9, 1.3, 1), .9, seed + 3, 3) - .5; q = c.a / 2.7 + .3 * np.sin(c.a * .7 + seed); i = np.floor(q); u, v = np.abs(q - i - .5) * 2, low / high; who, tall = chance(i, seed=seed + 2), .34 + .42 * chance(i, seed=seed + 5); foot = .12 + (.84 - tall) * chance(i, seed=seed + 8)
        on = step(.16, -.10, np.maximum(u - .80, np.maximum(foot - v, v - foot - tall) * 1.6) + .9 * rough); c.lay(much * on * (who > .22), np.where((who > .58)[:, None], rgb(176, 42, 32), rgb(78, 128, 56))); c.lay(.7 * much * step(.56, .66, cloud(c.L * V(.8, 1.5, 1), .8, seed + 11, 3)) * step(.2, .4, v) * step(.9, .7, v), np.where((who > .58)[:, None], rgb(70, 116, 52), rgb(168, 50, 36))); c.lay(.5 * step(.9, 0, low), TAR)
    return paint
FLAT = plank(rgb(142, 110, 86), 3, .35, streak=.55), plank(rgb(130, 100, 77), 4, .3, streak=.6), plank(rgb(150, 119, 95), 5, .4, streak=.5), plank(rgb(137, 105, 80), 7, .3, streak=.65)
def lid(b, long, deep=10.2, seed=1, edge=None):
    """The roof of a stall: faded boards down its slope, no two alike, with a batten at each end. It lies level round its middle, its front to -X; edge: paint of a board that hangs along its front"""
    g = np.random.default_rng(seed); n = round(long / 1.75); w = long / n; b.boards([((g.uniform(-.25, .25), -long / 2 + (i + .5) * w, g.uniform(0, .16)), deep, ('x', g.uniform(-2, 2)), ('z', g.uniform(-.8, .8))) for i in range(n)], w + .05, .4, FLAT); b.beams([((-deep / 2 + .3, y, .28), (deep / 2 - .3, y, .28)) for y in (-long / 2 + 1., long / 2 - 1.)] + [((x, -long / 2 + .3, -.5), (x, long / 2 - .3, -.5)) for x in (-deep * .38, deep * .38)], .42, plank(rgb(122, 94, 70), 6, .3))
    if edge: b.share(solid([[(x, y, z) for x, y in ((-long / 2, -.75), (long / 2, -.75), (long / 2, .75), (-long / 2, .75))] for z in (-.12, .12)], .05), edge, [put((-deep / 2 - .2, 0, -.45), turned(('x', 90 - 14), ('z', -90)))], fine=1.2)
def trough(b, M, long, high, paint, wide=4.1):
    """A long box that is open above, and empty: one looks onto its dark bottom"""
    b.share(solid([[(x, y, z) for x, y in ((-long / 2, -wide / 2), (long / 2, -wide / 2), (long / 2, wide / 2), (-long / 2, wide / 2))] for z in (0, high)], .15), paint, [M], fine=1.); b.add([panel(M @ put((0, 0, high + .04)), box(-long / 2 + .5, long / 2 - .5, -wide / 2 + .5, wide / 2 - .5))], lambda c: (plank(rgb(62, 40, 27), 4, 0, streak=.5)(c), np.subtract(c.lies, 1, out=c.lies)), fine=.7)
def stall(b, y0, y1, goods, roof, front, back, seed, lit=False, edge=None):
    """Full trays of fruit on a bench, looking over the way to -X. roof: `lid`, `straw`, or None; front, back: paint of its bench and of the tall boards behind it; edge: paint of a board that hangs along the front of its roof; lit: by night a lamp burns in it"""
    mid, long = (y0 + y1) / 2, y1 - y0; g = np.random.default_rng(seed); n = max(2, round(long / 3.4)); each = long / n; slab_ = lambda wide, high, t=.15: solid([[(x, y, z) for x, y in ((-wide / 2, 0), (wide / 2, 0), (wide / 2, high), (-wide / 2, high))] for z in (-t, t)], .05)
    b.share(sunlit(solid([[(x, y, z) for x, y in ((-long / 2 + .1, -2.1), (long / 2 - .1, -2.1), (long / 2 - .1, 2.1), (-long / 2 + .1, 2.1))] for z in (0, 2.5)], .12)), front, [put((3.1, mid, 0), turned(('z', -90)))], fine=1.); b.share(sunlit(slab_(long, 4.3 if roof else 5.5)), back, [put((5.4, mid, 0), turned(('x', 90), ('z', 90)))], fine=1.)
    for i in range(n): T = put((2.9 + g.uniform(-.12, .12), y0 + (i + .5) * each, 2.3), turned(('y', -11), ('z', 180 + g.uniform(-3, 3)))); b.tray(T, 3.9, each - .22, 1.5, goods[i % len(goods)], front, .6)
    if roof is None: return
    b.piles([(x, y, -.2, h, 0, 0) for x, h in ((.9, 9.9), (8.9, 8.8)) for y in (y0 + .5, y1 - .5)], .3, plank(DARKWOOD * 1.3, 4), 5); held = b.lean
    if roof is lid: b.on('body', lean=held @ put((4.8, mid, 9.7), about('y', 6.2))); lid(b, long, seed=seed, edge=edge); b.on('body', lean=held)
    else: ragged_mat(b, -.2, 9.8, y0, y1, 10.3, 9.1)
    for y in (y0 + .22 * long, y1 - .22 * long): b.rod((1.4, y, 7.7), (1.4, y, 9.8), .1, DARKWOOD, 3); b.round([(0, .25), (.35, .8), (1.1, .95), (1.7, .6), (1.75, 0)], put((1.4, y, 6.1), UP), rgb(196, 60, 44) if edge is None else rgb(214, 180, 62) if not lit else lambda c: (c.lay(c.all, rgb(226, 206, 130)), setattr(c, 'glow', c.glow + LAMP * .9)), 8, w=0, fine=.6)          # two lanterns hang from the front of its roof
def struck(b, stalls):
    """The market after a hit: the roof of the first stall lies aslant over its bench, two long troughs stand open and empty, the mat is thrown off to the side, and the last roof has slid down over its front"""
    (a0, a1, *_, white, _, _), (t0, t1, *_, wood, _), (m0, m1, *_, cream, _), (e0, e1, *_, blue, _, _) = stalls[3], stalls[2], stalls[1], stalls[0]; held = b.lean
    bench = lambda y0, y1, high, paint: trough(b, put((3.1, (y0 + y1) / 2, -.3), turned(('z', -90))), y1 - y0 - .2, high + .3, paint); bench(a0, a1, 4.2, pictured(4)); bench(t0, t1, 5.5, wood); bench(m0, m1, 4.3, pictured(9)); bench(e0, e1, 5.4, blue)
    for at, turns, long, seed, edge in (((-1.7, 21.3, 3.1), (('y', -21), ('z', -14.5)), 14.4, 4, edged), ((4.6, -22.9, 5.9), (('y', -9), ('z', 12.5)), 12.8, 1, None)): b.on('body', lean=held @ put(at, turned(*turns))); lid(b, long, 9.4, seed, edge); b.on('body', lean=held)
    b.on('body', lean=held @ put((9.7, -8.2, 3.5), turned(('x', -23), ('z', -5)))); ragged_mat(b, -5, 5, -6.9, 6.9, .1, -.1); b.on('body', lean=held)
    b.boards([((-3.8, -23.6, .6), 12.2, ('y', 2), ('z', 68)), ((-6.6, 4.6, .5), 7.2, ('z', 24))], 1.5, .4, (plank(rgb(214, 172, 72), 6, .2),)); cane = plank(rgb(142, 144, 78), 6, .2)
    b.rods([((-10.2, 32, .5), (-6.2, 23, .6)), ((-10.6, 11.6, .5), (-5.4, 12.6, .6)), ((-8, -2, .5), (-3, -7.6, .6)), ((5.6, -.6, .5), (10.2, 7.6, .7)), ((3.6, 30, .5), (9.4, 27.4, .6)), ((-9.4, -17, .5), (-5.4, -21, .6))], .2, cane, 4); b.piles([(8.9, a1 - .5, -.2, 6.4, .8, 1.2), (8.9, t1 + 1, -.2, 5.2, 1., -.6), (.9, e1 - .4, -.2, 7, -.6, .8)], .3, plank(DARKWOOD * 1.3, 4), 5)
def broad_dock(state):
    w = BROAD[state]; b = House('cbnboatdo2', state, plank(REDWOOD), 'BOX01,CBNBOATDO2,OBJECT01', w.get('fires', ()), points=512, singed=(.3, .3, .5), bright=.95 if state == 'whole' else 1.02, dusty=0.); b.grain = GRAIN; hurt, ruin, flat = state != 'whole', state == 'ruin', state == 'rubble'; brown = mix(REDWOOD[None], OCHRE, .35)[0] * .92; tones = plank(brown, 3), plank(brown * .9, 4), plank(brown * 1.07, 5); wood, post = plank(brown * .75, 6), pile(brown * .78, 4); holes = w.get('holes', ()); k = 1.5 if hurt else 0
    b.pools = [(3.6, -21.6, 3.8, 7.4, .46), (7.2, -21.6, .1, 4.6, .4)] if not hurt else []          # the stall at the water is open by night, too: its lamp shines on the fruit and behind the bench
    gone = ruin or flat; black = pile(CHAR * 1.15, 4) if gone else post; lean = lambda x, y: (.3 * hurt, .2 * hurt) if not gone else (x * .16 + .8 * math.sin(3 * y), (1.6 if y > 0 else -2.2) + math.cos(x * y))          # of a jetty in ruins no pile stands straight any more
    b.piles([(x, y, -26.6, 5.4, *lean(x, y)) for x in (-10.4, 10.1) for y in (34.6, 14.2, -14.2)], .95, black); far = (6, 8.5) if hurt and not gone else (k * (1 + 2 * gone), k * 3 * gone); b.piles([(-11, -34, -26.6, 14, -k * .4 * (1 + gone), -far[0]), (11, -34, -26.6, 11.1, k * .5 * (1 + 3 * gone), -k * (1 + gone)), (-9.6, -35, -26.6, 9 if not gone else 11, -k * .4, -far[1])], 1.05, black)
    bank(b, 11.9, 52.8, wood); tin_ = sheets(rgb(150, 100, 70), 1., .9, 1.08, rust=.4, rusty=rgb(102, 56, 34)); old = boarded(rgb(164, 134, 110), 1.6, 6, worn=.5, damp=1.2, streak=.6)
    white, blue = washed(WHITEWASH, rgb(140, 118, 116), 4, .5), washed(TURQUOISE, rgb(196, 188, 166), 5, .35)          # each stall: from, to, its goods, roof, front, back, and the board along its roof
    stalls = ((-28, -15.2, (BROWNS, GOLD, LIMES, GOLD), lid, blue, pictured(12, .7), washed(rgb(196, 166, 84), WHITEWASH, 6, .3)), (-14, -.4, (BROWNS, REDS, LIMES, REDS[1:2]), straw, white, pictured(9)), (1.2, 12.8, (corn,), None, old, old), (14.4, 28.8, (GREENS, GREENS[:1], GREENS[1:2], GREENS), lid, white, pictured(4), edged))
    if gone:                                                             # an open frame: what one sees through it is stone and water
        charred = plank(brown * .74, 3), plank(CHAR * 1.2, 4), plank(brown * .56, 5); near = 20 if flat else -32.4; since = b.now(); xs = (-10.8, 10.8) if flat else (-10.8, 0, 10.8)
        b.beams([((x, near + 6 * (x > 0 and flat), -1.), (x, 52.4, -1.)) for x in xs], 1.1, plank(brown * 1.02, 6)); b.beams([((-12, y, -1.4), (12, y, -1.4)) for y in ((34.6, 48) if flat else (48, 34.6, 24, 14.2, 2, -14.2, -32))], 1.1, charred[0])
        b.deck((-12, 12), (43 if flat else 12, 53), 0, 2.2, (tones[1], *charred[:2]), left=.34 if flat else .30, seed=8, bed=False); ruin and b.deck((-11.6, 11.6), (-31, 12), 0, 2.2, charred, [(8, -10, 9)], left=.38, seed=6, bed=False)
        trough_ = lambda at, long, paint, *t: (b.add(solid([[(x, y, z) for x, y in ((-long / 2, -2.1), (long / 2, -2.1), (long / 2, 2.1), (-long / 2, 2.1))] for z in (0, 4.)], .15), paint, put(at, turned(*t)), fine=1.), b.add([panel(put((0, 0, 4.04)), box(-long / 2 + .5, long / 2 - .5, -1.6, 1.6))], COAL, put(at, turned(*t)), fine=.5))
        purple = lambda c: (boarded(rgb(142, 126, 136), 1.4, 4, upright=False, second=rgb(104, 78, 66), much=.3, damp=0)(c), c.lay(.5 * step(.5, .64, cloud(c.P, .3, 7, 3)), CHAR))
        if ruin: trough_((6.6, 21.5, .4), 13, purple, ('z', 84)); trough_((10.4, 5, .9), 11.5, purple, ('y', -7), ('z', 98)); b.bend(since, sunk(w['sunk'], -2.6, -1.)); b.tin([(0, -33, -6), (9.4, -31, -6), (8.6, -20, -3.6), (-.8, -22, -3.6)], 2, 1, [sheet(rgb(104, 72, 52), .5, 3)], 4, seed=5, slack=3, under=False); b.add(solid([[(x, y, z) for x, y in ((-4, -5), (4, -5), (4, 5), (-4, 5))] for z in (-.2, .2)], .05), straw, put((19, -6, -7.6), turned(('y', 6), ('z', 36))), fine=.8); b.strew((15, -27, -9), (5, 6), 6, (washed(TURQUOISE, CHAR, 5, .5), *charred[:2]), (3, 7), .8, 5)
        else:
            for x, y, rx, ry, z in ((-1, -25, 12, 13, -9.8), (4, 3, 11, 12, -9.6)): b.cinders((x, y), (rx, ry), int(rx), 2.6, z, True); b.strew((x, y, z + .8), (rx * .8, ry * .8), 12, charred, (5, 12), 2.2, int(ry), tin=tin_[:1], steep=16)
            trough_((14, 2, -8.2), 11.5, purple, ('y', -18), ('z', 62)); b.beams([((-10.5, 14, 2), (-3, 4, -8.5)), ((9.6, 14, 3), (12.8, 2, -8))], .8, charred[1])
        b.beams([((-12.4, -36.4, 4.6), (12.6, -35.6, 2.2))], .7, charred[1])
        [b.casts(box(x - .5, x + .5, near, 52), (-1.5 - 3 * (x > 0), -.5 - 3 * (x > 0))) for x in xs]; ruin and b.casts(box(4.5, 12, 0, 28), (-3, 2.6)); b.casts(box(-12, 12, 44, 52.6), (-1, -.2))
    else:
        b.beams([((-12, y, -1.4), (12, y, -1.4)) for y in (34.6, 14.2, -14.2, -32)], 1.3, wood); held = b.lean; b.on('body', lean=held @ put((0, -33.6, 0), turned(('x', 7 if hurt else 0), ('y', 0 if hurt else 1.5)))); b.beams([((-11.6, 0, 3.6), (11.6, 0, 3.6))], .8, wood); b.on('body', lean=held)
        since = b.now(); b.deck((-12, 12), (-33, 53), 0, 2.2, tones, holes, seed=3, snow=.45); b.beams([((x, -32.6, -1.), (x, 52.4, -1.)) for x in (-10.8, 0, 10.8)], 1., wood)
        if hurt: b.bend(since, lambda P: P - V(0, 0, 3.6) * (np.clip((-15 - P[:, 1]) / 18, 0, 1.1) * np.clip(1 - (P[:, 0] + 12) / 30, .2, 1))[:, None]); struck(b, stalls)          # its far end has given way to one side
        else: [stall(b, *s[:6], i + 1, lit=i == 0, edge=s[6] if len(s) > 6 else None) for i, s in enumerate(stalls)]
        # The stall at the water has a white wall to that side; by night a lamp behind it lights the wall and the fruit
        def wall_(c): washed(WHITEWASH, BRICKRED * .9, 9, .5)(c); c.lay(band(3.6, 4.6, c.z, .1) * (c.x < 6.1), TURQUOISE); inner = (c.LN[:, 2] < -.5) * step(7., 1., np.hypot(c.x - 6, c.z - 5)); c.glow = c.glow + LAMP * (.8 * inner)[:, None] * (c.col / .6)
        hurt or [b.add(solid([[(x, y, z) for x, y in ((x0, 0), (x1, 0), (x1, h1), (x0, h0))] for z in (-.18, .18)], .04), wall_, put((0, -28.1, 0), turned(('x', 90))), fine=1.) for x0, x1, h0, h1 in ((1, 6.1, 4.6, 4.6), (6.1, 9.3, 9.2, 8.8))]
        if hurt: b.boards([((x + 2, y - 1, .5), 7, ('y', 8), ('z', 52)) for x, y, r in holes], 2., .4, tones); b.shards((-5, 41, .2), (4, 5), 7, tones=(GREYWOOD * .8, CHAR, COAL), seed=5)
        else: b.crate((-9.4, 46.6, 0), (3.2, 3.2, 2.8), 14, REDWOOD); b.crate((-9.6, 43, 0), (2.6, 2.8, 2.2), -9, DARKWOOD * 1.3); b.drum((-9.2, -29.4, 0), 1.4, 4.1, metal(rgb(92, 106, 104), rust=1.)); coil(b, (-8.9, -25.6, 0), 1.45)
        b.casts(box(-11.8, 11.8, -32.8, 52.8), (-1.35, -.15))
        for y0, y1, _, roof, *_ in stalls: b.casts(box(1., 5.2, y0 + .3, y1 - .3), (-.5, 3.8)); roof is None or hurt or b.casts(box(.4, 9.4, y0 + .3, y1 - .3), (8.9, 9.3))
        if hurt: b.cast.append(solid([[(x, y, z) for x, y, z in q] for q in ([(-6.6, 15.8, .6), (1.4, 13.8, 3.6), (4., 26, 3.6), (-3.6, 28.4, .6)], [(-6.6, 15.8, 1.), (1.4, 13.8, 4.), (4., 26, 4.), (-3.6, 28.4, 1.)])], 0)); b.casts([(1, -18.6), (3, -29.4), (9.6, -28), (7.4, -17)], (5, 5.5))
    [b.casts(box(x - .8, x + .8, -34.8, -33.2), (-25, h)) for x, h in ((-11, 13.6), (11, 10.8))]; return b

KINDS = kinds(cbnboatdoc=long_dock, cbnboatdo2=broad_dock)
SIZE = 512
