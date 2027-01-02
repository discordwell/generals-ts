# The guard tower: an eight-sided shaft of grey stone, near its top a gallery with a rail of white boards in dark frames, a room of windows, and over all a wide roof of stone slates; on the rail a searchlight.
from houses.posts_parts import *

STONE_, OLIVE_, SLATE, WHITE, FRAME, LAMP_ = rgb(98, 91, 85), rgb(112, 108, 90), rgb(54, 50, 49), rgb(236, 234, 228), rgb(62, 58, 56), rgb(108, 108, 110)
TURN, N = 25., 8                                                         # where its first corner lies, and how many it has
GALLERY, RAIL, EAVES_, APEX = 38.6, 43.2, 47.7, 55.2
oct_ = lambda r, z=None: ring(N, r, TURN, z)
mid = lambda i, r: ring(N, r * math.cos(math.pi / N), TURN + 180 / N)[i % N]          # the middle of a side
BURNS = {'whole': [], 'damaged': [(8, 5, 50, 4.6), (-3, 8, 50.5, 3.4)], 'ruin': [(5, 9, 40, 5.5), (-7, -3, 40, 4.5), (11, 7, 1, 5)], 'rubble': [(2, 0, 20, 8), (-4, 6, 8, 7), (12, 10, 2, 7), (-10, -10, 0, 7)]}
# Soot out of its windows and door and where shells have hit: which side of the shaft, how far beside its middle, from which height, how wide, how high
SOOTED = {'damaged': [(0, 0, 25, 3.6, 11), (4, 0, 25, 3.4, 10), (6, .6, 26, 3, 9), (5, 0, 5.4, 3.4, 9), (7, 1, 12, 3, 9), (1, -1.4, 29, 3, 9), (3, .5, 15, 3, 9)], 'ruin': [(s, 0, 24, 4, 12) for s in (0, 2, 4, 6)] + [(5, 0, 5, 3.6, 10), (7, 1, 9, 3.8, 11), (1, -1, 13, 3.6, 12), (3, .5, 20, 3.4, 11), (7, -1.6, 22, 3.2, 9)], 'rubble': [(0, 0, 3, 4.4, 14), (2, .6, 4, 4, 11), (4, 0, 5, 4, 13), (5, 0, 5, 3.6, 9), (7, 1, 2, 4, 9)]}
DOOR, WINDOWS = 5, (0, 2, 4, 6)                                          # the sides of the shaft in which they are

def make(state):
    b = Post(None, state, BURNS, HIDDEN, KEEP, film=(0, .07, .26, .40), charred=.34, wire=WIRE); state, hurt, ruin, down = b.state, b.hurt, b.ruin, b.down; pocks = {'whole': 0, 'damaged': .2, 'ruin': .32, 'rubble': .42}[state]; side = 2 * 8.7 * math.sin(math.pi / N); [b.tongue(oct_(8.2), s, 8.2 * math.sin(math.pi / N) + x, z, w, up) for s, x, z, w, up in SOOTED.get(state, [])]
    b.coat = wall = stones(STONE_, 1.75, 2.9, seed=3, rough=.30, dark=.26, top=GALLERY - 2, stain=.35, pocks=pocks, foot=6.) if not b.winter else weathered(pocks); b.look |= dict(dusty=.10); L = np.eye(4) if not ruin else turned_(-9.5, 1.)          # in the ruin all of it leans
    b.on('body', lean=L); b.add(solid([oct_(9.5, -4), oct_(9.5, .3), oct_(9., 1.2)], .25), stones(STONE_ * .9, 1.75, 3.2, seed=6), fine=.7)
    low, high = 8.7, (GALLERY if not ruin else 32.) - .6; lean = (low - (6.95 if not ruin else 7.2)) * math.cos(math.pi / N)
    holes = [q for s in WINDOWS for q in [opening(s, side / 2, 3.5, 22.4, 29., deep=.4, fill=pane_window(3.5, 6.6, 2, 3, lit=not ruin, out=ruin or hurt and s in (0, 6), glow=rgb(255, 250, 214)), frame=.42)]] + [opening(DOOR, side / 2, 3.4, .6, 7.2, deep=.6, fill=shutter(3.4, 6.6, rgb(108, 78, 66)), frame=.45)]
    bites = {'rubble': [(7, 2, 9.5, 14), (-2, 7.5, 7, 19), (-6, -4, 7, 24)]}.get(state, []); tall = high if not down else 27.
    lean_ = lean if not down else lean * 27 / high; b.walls(oct_(low), (.5, tall), 1.2, holes if not down else [q for q in holes if q.low < 2], bites, lean=lean_, inside=torn(STONE_ * .7), fine=1., low=None if not down else 5.)
    b.casts(oct_(low - .2), (0, 6)) if down else shade_of(b, L, [oct_(low - .2, 0), oct_(6.8, high)]); down and b.cast.append(solid([oct_(7.8, 5), oct_(7, 15)], 0))
    b.held and nailed(b, [on_wall(oct_(7.9), s, 7.9 * math.sin(math.pi / N), 23.2, .25) for s in WINDOWS], 3.5, 6., 4, 4)
    if b.winter:                                                         # snow on the sills and at the foot
        down or b.share(solid([rect_(-1.85, 1.85, -.3, .55, -.1), rect_(-1.7, 1.7, -.3, .5, .22), rect_(-1.15, 1.2, -.3, .1, .5)], 0), lambda c: (c.lay(c.all, SNOW * V(.86, .88, .93)), c.__setattr__('lies', c.lies - .8)), [put(M[:3, 3] - (0, 0, 0), np.stack([M[:3, 0], M[:3, 2], M[:3, 1]], 1)) for s in WINDOWS for M in [on_wall(oct_(low - lean * 22 / high / math.cos(math.pi / N)), s, (low - lean * 22 / high) * math.sin(math.pi / N), 22.1, 0)]], fine=.7)
        drift(b, oct_(9.2), .6, 1.1, 1.1)
    b.on('body')
    if down: fallen(b); return b
    head(b, state, *((np.eye(4),) * 2 if not ruin else (put((.6, 4.4, 29.6), turned(('x', 15), ('y', 3))) @ put((0, 0, -GALLERY)), put((1.2, 1.6, 36.4), turned(('x', 19), ('y', -5))) @ put((0, 0, -EAVES_)))))
    if hurt: ruins(b, (10, 7, 0), (4.6, 4.6), 2.2, 8, STONE_, 4); b.litter((2, 1, .1), (19, 18), 30, (.8, 2.3), (STONE_ * .8, SOOT * 1.8, WHITE * .7, SLATE * .7), 5, free=lambda x, y: math.hypot(x, y) < 9)
    if hurt: panel_(b, put((17.5, 9, .55), turned(('x', -84), ('z', 30)))); searchlight(b, put((9.5, 15.5, 1.3), turned(('y', 12), ('z', 130))), False)
    if ruin: ruins(b, (-9.5, 7, 0), (4, 5), 2.8, 8, STONE_, 7); panel_(b, put((-14, -7, .5), turned(('x', -80), ('z', 200)))); panel_(b, put((6, -14.5, .6), turned(('x', -98), ('z', -25))))
    return b
def turned_(x, y):
    """Leaning about the foot, degrees"""
    return put((0, 0, 0), turned(('x', x), ('y', y)))

def weathered(pocks):
    """In winter its shaft is grey and olive: plaster that has come off the stones in places, long runs of water down it, and frost where the wind has blown snow against it"""
    below = stones(OLIVE_, 1.5, 2.5, seed=3, rough=.26, dark=.2, pocks=pocks, foot=5.)
    def paint(c):
        below(c); up = np.abs(c.N[:, 2]) < .6; n, run = cloud(c.P * V(1, 1, .55), .17, 8, 3), cloud(c.P * V(1, 1, .07), .8, 11, 3); bare = step(.47, .56, n); c.lay(.62 * up * (1 - bare), OLIVE_ * 1.05); c.lay(.5 * up * step(.52, .66, run), OLIVE_ * .55); c.lay(.34 * up * step(.47, .34, run), rgb(158, 158, 154)); c.lay(.4 * up * step(.57, .68, cloud(c.P, .24, 15, 2)), rgb(74, 56, 40)); c.lay(.5 * up * step(30, 38, c.z + 4 * n), OLIVE_ * .6); c.lay(.55 * up * step(5.5, 1., c.z + 5 * (n - .5)), SNOW * .8)
    return paint
def boards(c):
    """A rail: three white boards in a dark frame"""
    u, v = c.a, c.c - c.c.min(); c.lay(c.all, FRAME, .8); row = (v - .35) / 1.28; on = step(.10, .17, row % 1) * step(.90, .83, row % 1) * (v > .35) * (v < 4.19) * (np.abs(u) < 4.45); c.lay(on, WHITE); c.col = c.col * (1 - .12 * on * (chance(np.floor(row), seed=4) - .2))[:, None]; streaks_ = cloud(np.c_[u * .8, v * .1, u * 0], 1., 5, 2); c.lay(.3 * on * step(.5, .7, streaks_), FRAME * 1.6)
def frosted(c):
    """In winter snow clings to all of it, so that from afar the rail is white"""
    boards(c); n = cloud(c.P, .5, 6, 2); c.lay(.45 + .5 * step(.34, .58, n), SNOW)
def panel_(b, M, wide=4.75): b.box((-wide, wide), (-.16, .16), (0, 4.45), frosted if b.winter else boards, at=[M], w=.08, fine=.8)
def searchlight(b, M, lit=True):
    """A drum with its glass, in a fork; it looks along X"""
    def drum(c): metal(LAMP_, 4, .1)(c); q = np.hypot(c.b, c.c); on = (c.a > 1.6) * step(1.55, 1.45, q); c.lay(on, rgb(206, 208, 196) if lit else DARK); c.glow = c.glow + (on * (.9 if lit else 0))[:, None] * rgb(255, 244, 206); c.col = c.col * (1 - .22 * (1 - on) * np.exp(-((c.a + .6) / .2) ** 2))[:, None]; c.lies -= on
    b.add(lathe([(-1.7, 0), (-1.7, 1.2), (-1.1, 1.7), (1.5, 1.7), (1.9, 1.85), (1.9, 1.55), (1.7, 1.5), (1.7, 0)], 12, .06), drum, M, fine=1.1); b.rods([(v_lean(M, V(0, s * 1.9, 0)[None])[0], v_lean(M, V(0, s * 1.9, -2.)[None])[0]) for s in (-1, 1)] + [(v_lean(M, V(0, -1.95, -2.)[None])[0], v_lean(M, V(0, 1.95, -2.)[None])[0])], .2, FRAME, 4)

def head(b, state, M, R):
    """The gallery, its rail and the room lean by M, the roof by R: in the ruin it has slid down over the rail on one side"""
    hurt, ruin = state != 'whole', state == 'ruin'; held = b.lean; b.on('body', lean=M); snow = lambda c: (c.lay(c.all, SNOW), c.__setattr__('lies', c.lies - .6))
    gone = {'whole': (), 'damaged': (0,), 'ruin': (0, 3)}[state]; loose = {'whole': {}, 'damaged': {1: 1}, 'ruin': {1: 1, 4: 1}}[state]
    b.add(solid([oct_(7.2, GALLERY - 1.9), oct_(12.7, GALLERY - .6), oct_(13.05, GALLERY - .5), oct_(13.05, GALLERY)], .12), lambda c: (stones(STONE_ * .92, 2.1, 3.3, seed=12, rough=.2)(c), c.lay(.35 * step(8.8, 7.3, np.hypot(c.a, c.b)) * (c.LN[:, 2] > .5), DARK)), fine=.9); shade_of(b, M, [oct_(12.6, GALLERY - .9), oct_(12.6, GALLERY)])
    for i in range(N):
        a = math.degrees(math.atan2(*mid(i, 12.9)[::-1])); F = put((*mid(i, 12.85), GALLERY + .05), turned(('z', a + 90)))
        if i in gone: continue
        if i in loose: F = F @ put((-4.4, 0, 0)) @ put((0, 0, 0), turned(('y', 24), ('x', 20))) @ put((4.4, 0, -2.2))
        panel_(b, F); b.winter and b.add(solid([rect_(-4.7, 4.7, -.42, .42, 4.4), rect_(-4.6, 4.6, -.36, .36, 4.8), rect_(-4.3, 4.3, -.12, .12, 5.05)], 0), snow, F, fine=.7)
    posts = [q for i, q in enumerate(oct_(12.9)) if not (i in gone and (i - 1) % N in gone)]; b.share(solid([square(.32, z) for z in (-.4, 4.9)], .08), FRAME, [put((*q, GALLERY), turned(('z', TURN + 45 * i))) for i, q in enumerate(posts)], fine=.6)
    side = 2 * 6.9 * math.sin(math.pi / N); shade = rgb(246, 246, 242) if not ruin else rgb(150, 146, 138); up_ = EAVES_ + .4 if not ruin else GALLERY + 7.4          # in the ruin the roof has pressed the room together
    b.walls(oct_(6.9), (GALLERY - .2, up_), .8, [opening(s, side / 2, 4.2, 40.4, 47.2 if not ruin else up_ - 1.2, deep=.3, fill=pane_window(4.2, 6.8, 2, 3, rgb(232, 234, 228), FRAME, True, ruin or hurt and s in (0, 1), rgb(255, 250, 222)), frame=.3) for s in range(N)], paint=lambda c: (planks(WHITE * .86, 1.1, level=True)(c), c.lay(step(.55, .35, c.edge), FRAME)), trim=FRAME); shade_of(b, M, [oct_(6.6, GALLERY), oct_(6.6, EAVES_ if not ruin else GALLERY + 5)])
    if not hurt: searchlight(b, put((*(mid(1, 13.1) * 1.08), 42.1), turned(('y', 6), ('z', math.degrees(math.atan2(*mid(1, 1)[::-1]))))))
    b.on('body', lean=R); holes = {'whole': {}, 'damaged': {0: [(.4, 4.6, (2.7, 3.))], 2: [(-1.2, 3., (1.5, 1.4))]}, 'ruin': {0: [(.2, 4.4, (2.6, 3.2))], 2: [(-.6, 4.2, (2.2, 2.6))]}}[state]; low, high = oct_(13.2, EAVES_), oct_(.05, APEX)
    slate = slated(SLATE, 1.5, 2.3); slopes(b, low, high, slate if not ruin else lambda c: (slate(c), c.lay(.5 * step(.58, .70, cloud(np.c_[np.arctan2(c.b, c.a) * 7, np.hypot(c.a, c.b) * .14, c.a * 0], .8, 6, 3)), rgb(132, 126, 120))), holes, eave=.55)
    b.round([(-.5, .9), (.35, .75), (.45, .3), (.3, 0)], put((0, 0, APEX - .1), UP), SLATE * .8, 8, w=.05); shade_of(b, R, [oct_(10.4, EAVES_ + .8), oct_(.3, APEX - .5)])          # smaller than the roof, so that the windows below it stay as pale as people know them
    if b.winter:
        cap(b, holes)
        if b.held: T = np.eye(4) if not hurt else put((.95, 0, 49.9), turned(('y', 8.65))) @ put((0, 0, -50.)); b.on('body'); coils(b, [(9.7, .35, 48.7, 'y', T), (-10.35, -.55, 48.7, 'y', T), (-.55, 10.2, 48.7, 'x', T), (.65, -10.5, 48.7, 'x', T)]); coils(b, [(10.75, .2, 3.6, 'y', np.eye(4)), (-10.9, .2, 3.6, 'y', np.eye(4)), (-.5, -11.05, 3.6, 'x', np.eye(4)), (-.5, 10.35, 3.6, 'x', np.eye(4))])
    else: b.rods([(low[i] * .985 + (0, 0, .15), high[i] + (0, 0, .1)) for i in range(N)], .3, SLATE * 1.12, 5, fine=.5)
    b.on('body', lean=held)

def cap(b, holes, n=40):
    """In winter a thick cushion of snow lies on the roof, round above, with a soft ragged rim at its edge: the first thing that one sees of it. Where a shell has gone through it is open"""
    a = np.arange(n + 1) * 2 * np.pi / n; turn = (a - math.radians(TURN)) % (2 * math.pi / N) - math.pi / N; side = math.cos(math.pi / N) / np.cos(turn); wild = 2 * cloud(np.c_[np.cos(a) * 3, np.sin(a) * 3, a * 0], 1.5, 5, 3) - 1; soft = 2 * cloud(np.c_[np.cos(a) * 1.5, np.sin(a) * 1.5, a * 0 + 7], .9, 9, 2) - 1
    # radius, height, how much of the roof's eight corners it still has, and of its raggedness, and how far up it looks
    rows = [(12.9, EAVES_ - .55, .85, 1.5, -.5), (13.4, EAVES_ + .1, .8, 1.4, .15), (13.05, EAVES_ + 1.05, .7, .9, 1.), (11.5, EAVES_ + 2.1, .5, .4, 1.7), (8.7, EAVES_ + 4.2, .35, .3, 1.9), (5.5, EAVES_ + 6.5, .2, .2, 2.5), (2.6, EAVES_ + 7.8, 0, .15, 5.), (.02, EAVES_ + 8.1, 0, 0, 30.)]; P, U = [], []
    for r, z, corners, rough, up in rows: q = r * (1 + corners * (side - 1)) + rough * (.75 * wild + .2 * soft); P.append(np.c_[np.cos(a) * q, np.sin(a) * q, z + rough * (.5 * soft - (.55 * wild if z < EAVES_ + 1 else 0))]); U.append(unit(np.c_[np.cos(a), np.sin(a), 0 * a + up]))
    P, U = np.array(P), np.array(U); P[:, -1] = P[:, 0]; gone = [((side_frame(oct_(13.2, EAVES_), oct_(.05, APEX), i)[0] @ (x, y, 0, 1))[:2], float(np.mean(r)) * 1.12) for i, all_ in holes.items() for x, y, r in all_]; k = n // N * 2
    for i in range(0, n, k):
        sh = grid(P[:, i:i + k + 1], U[:, i:i + k + 1]); t = sh.at[sh.tri]; out = (np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]) * sh.normal[sh.tri].mean(1)).sum(1) < 0; sh.tri = np.where(out[:, None], sh.tri[:, ::-1], sh.tri); mid = t.mean(1)[:, :2]; sh.tri = sh.tri[[all(np.linalg.norm(m - p) > r for p, r in gone) for m in mid]]; b.add([sh], white(b), fine=.8)

def fallen(b):
    """The shaft stands open and torn, its roof lies beside it broken, boards of the rail all round"""
    b.floor(oct_(6.6), 12., torn(STONE_ * .6), fine=.4); ruins(b, (0, 0, 9.), (6.2, 6.2), 5, 9, STONE_, 2); slate = slated(SLATE, 1.5, 2.3)
    for M, gone, seed in ((put((11.5, 8.5, .2), turned(('y', 22), ('x', -18), ('z', 20))), (3, 4, 5, 6), 2), (put((-9.5, -12, -.4), turned(('y', -26), ('x', 14), ('z', 60))), (0, 1, 2, 3, 4), 3)):
        held = b.lean; b.on('body', lean=M); slopes(b, oct_(11., 0), oct_(.1, 6.6), slate, {(gone[-1] + 2) % N: [(0, 3.6, (1.8, 2))]}, eave=.5, gone=gone); b.on('body', lean=held)
    ruins(b, (9, -9.5, 0), (6, 6), 3.4, 10, STONE_, 5); ruins(b, (-9.5, 8.5, 0), (7, 6), 4.2, 12, STONE_, 9); ruins(b, (10, 7, 0), (5, 5), 2.8, 7, STONE_, 12); b.litter((1, 0, .1), (23, 21), 44, (.9, 2.6), (STONE_ * .8, SOOT * 1.8, WHITE * .7, SLATE * .7), 5, free=lambda x, y: math.hypot(x, y) < 8.5)
    for M in (put((19.5, -4, .5), turned(('x', -82), ('z', 70))), put((-17.5, 3, .5), turned(('x', -98), ('z', 20))), put((3, -18.5, .7), turned(('x', -76), ('z', -12))), put((-3, 16.5, .5), turned(('x', -84), ('z', 170)))): panel_(b, M)
    searchlight(b, put((16.5, 15, 1.2), turned(('y', 20), ('z', 60))), False)

WIRE = [f'{n}{i}' for n in ('BARBWIRESM_B', 'BWRSM_DK') for i in ('', '01', '02', '03')]
KEEP = [f'HOUSECOLOR{i}' for i in ('01', '02', '03', '04')] + ['POLE'] + ['SNDBG', 'SNDBG01', 'SNDBG02', 'SNDBG03', 'SNDBG_D', 'SNDBG_D02', 'SNDBG_D03', 'SNDBG_D04']
HIDDEN = {'whole': ['RAIL', 'PMTOWER2'], 'damaged': ['RAIL', 'PMTOWER2', 'DAMAGE BITS03', 'DAMAGE BITS04'], 'ruin': ['FENCE', 'TRANSPARENT FEN', 'PMTOWER2', 'DAMAGE BITS03', 'DAMAGE BITS04'], 'rubble': ['FENCE', 'PMTOWER2', 'DAMAGE BITS03']}
KINDS = {'cbtower2': make}
replaces = names
