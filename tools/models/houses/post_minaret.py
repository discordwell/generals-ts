# The square watch tower of desert towns: a shaft of yellow stone between four corner piers with a carved field on each side, above a ledge the room with pairs of round arches behind brown shutters, a white frieze with teeth round its roof, and on that a small tower with a steep grey cap.
from houses.posts_parts import *

SAND_, LEDGE, CARVED, CREAM, ROSE, LEAD, EARTH, LINE = rgb(188, 158, 102), rgb(216, 184, 120), rgb(102, 72, 44), rgb(214, 192, 154), rgb(146, 78, 70), rgb(66, 68, 72), rgb(74, 66, 57), rgb(58, 42, 30)
SHAFT, LEDGE_AT, ROOM, ROOF, CAP = 34.4, 36.4, (36., 55.2), 55.9, 67.6
FACE, APART, LOW, HIGH = 9.15, 3.35, 37.5, 51.                            # of the room: how far its walls stand from the middle, the middle of each arch from that of its wall, where the arches begin and end
ROUND = 2.75                                                             # the round of an arch, wider than its opening: a horseshoe
BURNS = {'whole': [], 'damaged': [(-5.6, 2.5, 56, 3.4), (7.5, -7.5, 56, 4)], 'ruin': [(-1, 2.5, 56, 4), (11, -6, 54, 5), (9, 4, 1, 5)], 'rubble': [(0, 0, 8, 10), (8, -7, 24, 7), (-8, 7, 12, 7), (6, 8, 24, 7)]}
# Soot out of the arches, the doors and where shells have hit: side, how far beside its middle, from which height, how wide, how high
SOOTED = {'damaged': [(0, 3.35, 50, 3.8, 7), (0, -3.35, 50.5, 2.6, 4), (0, 6.4, 40, 2.4, 11), (0, -2.6, 19, 2.8, 9), (0, 0, 9, 4., 6), (0, 1.5, 31, 2.4, 5), (1, -3.35, 49, 4.4, 8), (1, -.6, 39, 2.2, 10), (1, 3.35, 50.5, 2.8, 4), (1, 2.8, 15, 3., 11), (1, 0, 9, 3.6, 5), (2, 3.35, 50, 3.8, 6), (2, -3.35, 50.5, 3, 5), (2, 6.6, 41, 2.2, 9), (2, -3, 13, 3.4, 12), (3, -3.35, 50, 3.4, 5), (3, 3.35, 49, 4.2, 8), (3, 1.5, 23, 2.8, 9), (3, 0, 9, 3.6, 6)]}
SOOTED['ruin'] = [(s, x, z - 1, w * 1.2, up * 1.15) for s, x, z, w, up in SOOTED['damaged']] + [(0, 5.5, 10, 4, 14), (1, -5, 24, 4, 11), (2, 5, 20, 4, 12), (3, -5, 9, 4, 13), (0, 2, 26, 3.4, 9)]; SOOTED['rubble'] = [(s, k * 3.35, 48, 4.4, 9) for s in range(4) for k in (-1, 1)] + [(s, (-1) ** s * 3, 3, 6, 14) for s in range(4)]
off = lambda q: np.abs(q - np.round(q))

def carved(c, u, v, wide=8.4, high=19.4):
    """A field of stars cut into stone, in a broad border of white and grey tiles"""
    e = np.minimum(np.minimum(u, wide - u), np.minimum(v, high - v)); p = 2.1; x, y = off((u - wide / 2) / p), off((v - high / 2) / p); star = np.minimum(np.maximum(x, y) / .31, (x + y) / .44); c.lay(c.all, CARVED, .95); c.lay(.92 * step(1.06, .94, star), SAND_ * .92); c.lay(.8 * step(.40, .28, star), CARVED * 1.15); c.lay(.7 * step(.12, .05, np.minimum(np.abs(.5 - x), np.abs(.5 - y))) * (star > 1.1), SAND_ * .8); blotch(c, 1.08, .9, .2, 4)
    w = 1.75; along_ = np.where(np.minimum(u, wide - u) < np.minimum(v, high - v), v - high / 2, u - wide / 2); bead = off(along_ / 1.5) * 1.5 + np.abs(e - w * .46) * 1.2; border = step(w + .05, w - .05, e); c.lay(border, rgb(138, 134, 136)); c.lay(border * step(.62, .48, bead), rgb(208, 203, 198)); c.lay(border * step(.24, .14, bead), rgb(112, 92, 84)); c.lay(.8 * np.exp(-((e - w) / .17) ** 2), LINE); c.lay(.6 * step(.28, .12, e), LINE); c.lies -= 1
def trim(c):
    """Round the arches stones in two tones, each pointing at its middle, between dark lines; the frame of a field is plain"""
    stones(LEDGE * .96, 2.1, 4, seed=4)(c); c.lies -= 1
    if np.ptp(c.b) > 17: return
    small = np.ptp(c.b) < 12; r = ROUND if not small else 2.45; y = (HIGH - LOW if not small else 9.5) - r; round_ = c.b > y - 1.2; q = np.where(round_, np.degrees(np.arctan2(c.b - y, c.a)) / 20, c.b / 1.15); far = np.hypot(c.a, c.b - y) - r; c.lay(c.all, np.where((np.floor(q) % 2 > .5)[:, None], CREAM, CREAM * V(.84, .74, .62))); c.lay(.55 * step(.12, .04, off(q)), LINE); c.lay(.7 * round_ * step(.42, .52, far), LINE)
def face_(c):
    """The wall of the room: small bricks; between and above the arches a net of white on rose, and over them a frieze"""
    stones(SAND_ * 1.02, 1.2, 2.5, seed=11, rough=.14, dark=.14)(c); z = c.s; on = (np.abs(c.N[:, 2]) < .5) * step(7.75, 7.6, np.abs(c.t)); net = step(45.2, 45.4, z) * on; a, d = c.t / 1.55, z / 1.55; m, dot = np.minimum(off(a + d), off(a - d)), np.hypot(off(a + .5), off(d)); c.lay(net, ROSE); c.lay(.85 * net * step(.16, .08, m), CREAM * .92); c.lay(.8 * net * step(.17, .10, dot), CREAM * V(.8, .66, .6))
    k = step(51.8, 51.9, z) * step(54.3, 54.2, z) * on; q = off(c.t / 1.9) * 1.9; h = np.abs(z - 53.05); c.lay(k, ROSE * V(.72, .68, .74)); c.lay(.9 * k * step(.14, .04, np.abs(q + h * .9 - .78)), CREAM); c.lay(.9 * k * step(.34, .24, q + h), CREAM * .95); c.lay(.9 * k * (step(.95, 1.02, h)), CREAM * .9); c.lay(.7 * on * np.exp(-((z - 51.75) / .13) ** 2), LINE); c.lay(.55 * on * (z > 45) * step(7.0, 7.7, np.abs(c.t)), LINE); c.lies -= 1
def cornice(c):
    """The edge of the roof: a row of small pale leaves on dull rose"""
    c.lay(c.all, rgb(142, 122, 112), .8); z = c.P @ V(0, 0, 1.) if True else 0; h = c.b if np.ptp(c.b) < 4 and np.abs(c.LN[:, 2]).max() > .5 else c.c; up = np.abs(c.LN[:, 2]) < .5; q = off(c.t / 1.3) * 1.3; c.lay(up * .8 * step(.42, .30, q), rgb(186, 168, 158)); c.lay(up * .5 * step(.14, .06, q), ROSE * .8); c.lies -= 1; blotch(c, 1.05, .88, .2, 6)

def make(state):
    b = Post(None, state, BURNS, HIDDEN, KEEP, film=(0, .27, .26, .42), charred=.5); state, down = b.state, b.down; b.battered = {'damaged': (.80, .42), 'ruin': (.72, .55), 'rubble': (.7, .2)}.get(state); b.points = 1024 if b.hurt else 512          # of all houses the one seen most, and broken it shares little with the others
    for s, x, z, w, up in SOOTED.get(state, []): r = 9.6 if z > 36 else 8.5; b.tongue(square(r), s, r + x, z, w, up)
    pocks = {'whole': 0, 'damaged': .2, 'ruin': .3, 'rubble': .4}[state]; wall = stones(SAND_, 1.25, 2.7, seed=3, rough=.17, dark=.17, top=SHAFT, pocks=pocks, foot=5.); b.coat = wall; b.look |= dict(dusty=.10); L = put((0, 0, 0), turned(('x', 1.5), ('y', 5.5))) if b.ruin else np.eye(4)          # nearly dead it leans as a whole, and above more than below
    b.on('body', lean=L); shaft(b, state, wall); b.on('body')
    if b.hurt and not down: out = lambda x, y: max(abs(x), abs(y)) > 11.2; flakes(b, (0, 0), (22, 22), 34 if b.ruin else 24, (1.3, 3.8), SLABS, 7, out); flakes(b, (11, -11), (8, 7), 12 if b.ruin else 7, (2., 4.6), SLABS, 4, out)
    if not down: room(b, state, L if not b.ruin else L @ put((.6, -.3, 34.9), turned(('x', 2.), ('y', 3.5))) @ put((0, 0, -35.2)), wall); return b
    room(b, state, put((3.4, .6, 9.), turned(('y', 21), ('x', -13), ('z', 9))) @ put((0, 0, -42)), wall)
    ruins(b, (0, 0, 0), (15, 14.5), 9., 22, SAND_ * .82, 3, (1.4, 3.8)); ruins(b, (-10, -9, 0), (7, 6), 3.4, 8, SAND_ * .8, 6); b.litter((3, 0, .1), (26, 22), 46, (.9, 2.6), (SAND_ * .7, SOOT * 1.8, SAND_ * .45, rgb(104, 66, 48) * .7), 7); b.casts(ring(8, 12), (-1, 5.5)); return b

CORNERS = (-1, -1), (1, -1), (1, 1), (-1, 1)
def shaft(b, state, wall):
    """The foot, four piers, and between them the walls with their carved fields and doors"""
    hurt, down = state != 'whole', state == 'rubble'; b.stack(square(10.), [(-4, 0), (.7, 0), (1.1, .4)], stones(SAND_ * .9, 1.9, 3.8, seed=6), fine=.6); high = [SHAFT] * 4 if state in ('whole', 'damaged') else [SHAFT, 17., SHAFT, SHAFT] if state == 'ruin' else [33., 19.5, 6.5, 12.]
    for i, (x, y) in enumerate(CORNERS):
        if high[i] == SHAFT: continue
        c_ = [(x * 8.1 + u, y * 8.1 + w) for u, w in square(1.75)]; b.walls(c_, (.9, high[i]), 1.5, bites=[(x * 9.9, y * 8.1, 3.2, high[i] - 5)], inside=torn(SAND_), seed=i + 2); b.floor([(x * 8.1 + u, y * 8.1 + w) for u, w in square(1.)], high[i] - 3.4, torn(SAND_), fine=.5); b.casts(c_, (0, high[i] - 3))
    left = [i for i in range(4) if high[i] == SHAFT]; left and b.share(solid([square(1.75, z) for z in (0, SHAFT - .5)]), wall, [put((x * 8.1, y * 8.1, .5)) for i, (x, y) in enumerate(CORNERS) if i in left], fine=.95)
    leaf = shutter(4.3, 9.5, rgb(104, 72, 50)) if not hurt else gutted(4.3, 9.5); holes = [] if down else [q for s in range(4) for q in (opening(s, 8.3, 8.4, 12.6, 32., deep=.45, fill=carved, frame=.55), opening(s, 8.3, 4.3, .9, 10.4, -2.45, .8, leaf))]
    top_ = SHAFT if not down else 12.; b.walls(square(8.3), (.5, top_), 1.2, holes, [] if state != 'ruin' and not down else [(8.3, -8.3, 3.9, 20)] if not down else [(8.3, -2, 11, 2.5), (-6, 8.3, 9, 4), (-8.3, -8.3, 5, 7)], inside=torn(SAND_ * .8), trim=trim, fine=.7); surround(b, square(8.3), [q for q in holes if q.arch], .7, trim); b.casts(square(8.1), (0, top_ if not down else 4))
    b.held and nailed(b, [on_wall(square(8.3), s, 8.3, 1.2, .75) for s in range(4)], 5, 7.2, 3, 8)

def room(b, state, M, wall):
    """The ledge; the room, whose arches lie in a frame of stone; its dark roof with a row of small teeth and the small tower on it. All of it leans, where the shaft has given way. What breaks is its corners and never the arches: by them one knows it"""
    hurt, ruin, down = state != 'whole', state == 'ruin', state == 'rubble'; held = b.lean; b.on('body', lean=M); edge, small_bricks = stones(LEDGE, 3., 4.2, seed=8, dark=.12), stones(SAND_ * 1.02, 1.2, 2.5, seed=12, rough=.14, dark=.16, top=54.5)
    if state == 'whole' or down: b.add(solid([square(r, z) for r, z in ((9.9, SHAFT - .5), (10.5, SHAFT + .5), (11.5, SHAFT + 1.), (11.5, LEDGE_AT - .5), (11., LEDGE_AT))], .15) if not down else solid([square(9.6, SHAFT + .6), square(9.6, LEDGE_AT)], .2), edge, fine=.8)
    else:
        plan, worn = chipped(11.3, {'damaged': (1.6, 3.2, 1.2, 2.4), 'ruin': (4.2, 2.2, 4.6, 3.)}[state], .5 if state == 'damaged' else .8, 5), lambda c: (edge(c), np.multiply(c.col, .74, out=c.col)); b.add(solid([np.c_[plan * k, np.full(len(plan), z)] for k, z in ((.9, SHAFT - .3), (.97, SHAFT + .8), (1., LEDGE_AT - .3), (.985, LEDGE_AT))], .1), worn, fine=.8)
    gone = {'whole': {}, 'damaged': {1: 46.5}, 'ruin': {1: 43., 3: 50.}, 'rubble': {1: 42., 3: 46.}}[state]; bites = [(CORNERS[i][0] * 9.9, CORNERS[i][1] * 9.9, 5.6) for i in gone]; near = lambda x, y, k=1.: any(math.hypot(x - q[0], y - q[1]) < q[2] * k for q in bites)
    dark = ruin or down; fill = shutter(2 * ROUND, HIGH - LOW, seed=3, lit=.9) if not hurt else gutted(2 * ROUND, HIGH - LOW, lit=.5 if state == 'damaged' else 0.)
    arches = [opening(s, FACE + APART * k, 4.7, LOW, HIGH, -ROUND, 1. if not hurt else 1.15, fill) for s in range(4) for k in (-1, 1)]; surround(b, square(FACE), arches, .58, trim); b.walls(square(FACE), ROOM, 1.2, arches, [(CORNERS[i][0] * FACE, CORNERS[i][1] * FACE, 3., z + 1) for i, z in gone.items()], paint=face_, inside=torn(SAND_ * .5), fine=1.)
    places = [about('z', 90 * s) for s in range(4)]; pier = solid([square(1.05, z) for z in (ROOM[0], 55.)], .18)
    b.share(pier, small_bricks, [put((x * 8.75, y * 8.75, 0)) for i, (x, y) in enumerate(CORNERS) if i not in gone], fine=.95)
    for i, z in gone.items(): x, y = CORNERS[i]; p = [(x * 8.75 + u, y * 8.75 + w) for u, w in square(1.05)]; b.walls(p, (ROOM[0], z + 2.5), .8, bites=[(x * 9.8, y * 8.7, 2.4, z)], paint=small_bricks, inside=torn(SAND_), seed=i)
    whole_ = lambda s, e: {0: (0, 1), 1: (1, 2), 2: (2, 3), 3: (3, 0)}[s][e] not in gone
    for z0, z1, fine in ((36.3, LOW, .8), (54.25, 55.3, .9)):             # the frame below and above; where a corner has broken off it ends early
        kinds = {}
        for s in range(4): kinds.setdefault((7.75 if whole_(s, 0) or z0 < 40 else 4.6, 7.75 if whole_(s, 1) or z0 < 40 else 4.9), []).append(put((0, 0, 0), places[s]))
        for (l, r), at_ in kinds.items(): b.share(solid([rect_(-l, r, -9.75, -9., z) for z in (z0, z1)], .15), edge, at_, fine=fine)
    b.held and nailed(b, [on_wall(square(9.55), s, 9.55 + APART * k, 38.9) for s in range(4) for k in (-1, 1)], 5., 9., 4)
    hurt and b.floor(square(8.2), 47.5, rgb(30, 25, 22), fine=.25)
    b.share(lathe([(38., .7), (38.6, .7), (38.7, .42), (46.2, .38), (46.7, .8), (47.5, .9), (47.5, 0)], 8, .06), CREAM * .96, [put((*(p @ V(x, -9.45, 0))[:2], 0), UP) for s, p in enumerate(places) for x in (-6.9, 0, 6.9) if not hurt or x == 0], fine=.8)
    def terrace(c): beaten(EARTH)(c); c.lay(.5 * step(2.4, .2, c.edge), EARTH * .5); c.lies -= .6
    plan = square(9.4); b.floor(bitten(plan, bites) if bites else plan, ROOF, terrace, [ragged(-6.3, 2.5, (1.9, 2.8), 4, 9)] if hurt else (), fine=.9); shot_off = [(10, 1.5, 4.4), (-3.5, 10, 4.2), (-10, -2, 4.6), (1.5, -10, 3.6)] if hurt else []; rail = [(square(10.), True)] if not bites else [(p, False) for p in runs(square(10.), bites + shot_off)]
    for path, closed in rail: b.walls(path, (54.9, 56.75 if not hurt else 56.45), .75, closed=closed, bites=[(*path[i], 2.1, 55.1) for i in (0, -1)] if not closed else (), paint=cornice, fine=1.1)
    merlons(b, 10., 56.7, .8, 11, rgb(160, 142, 132), wide=.5, thick=.5, free=lambda x, y: hurt and (math.sin(7.3 * x + 4.1 * y) < .1 or not any(np.linalg.norm(np.asarray(p)[:, None] - V(x, y), axis=-1).min() < 99 and min(np.linalg.norm(V(x, y) - a - (e - a) * np.clip((V(x, y) - a) @ (e - a) / max((e - a) @ (e - a), 1e-6), 0, 1)) for a, e in zip(np.asarray(p, float), np.asarray(p, float)[1:])) < .9 and min(math.dist((x, y), p[i]) for i in (0, -1)) > 2.3 for p, _ in rail)))
    shade_of(b, M, [square(9.3, 35), square(9.3, 55.4)]); small(b, state, M); b.on('body', lean=held)

def small(b, state, M):
    """The small tower on the roof: two doors, a ledge of lead, the dark cap"""
    hurt = state != 'whole'; walls_ = stones(SAND_ * 1.02, 1.2, 2.5, seed=14, rough=.14, dark=.16, top=CAP, pocks=.2 * hurt); lead = metal(LEAD, 5); r = 4.65; W = np.eye(4) if state != 'ruin' else put((.5, .2, 56), turned(('x', 1), ('y', 4.5))) @ put((0, 0, -56.)); held = b.lean; b.on('body', lean=held @ W); leaf = shutter(3.3, 7.1, rgb(146, 104, 62), lit={'whole': 1., 'damaged': .4}.get(state, 0.)) if state != 'ruin' else gutted(3.3, 7.1)
    doors = [opening(s, r, 3.3, 56.3, 63.4, -1.85, .8, leaf) for s in (0, 2)]; b.walls(square(r), (ROOF - .3, CAP), .9, doors, [(r, r, 3., 63)] if hurt else (), paint=walls_, inside=torn(SAND_ * .6)); surround(b, square(r), doors, .5, lambda c: (c.lay(c.all, CREAM * .95), c.lay(.5 * step(.12, .04, off(np.arctan2(c.b - 5.2, c.a) * 3.2)), LINE)))
    def dark(c): lead(c); joints(c, (2.1, c.t, 0), dark=.24, wide=.15); c.lies -= .6
    b.add(solid([square(r - .1, CAP - .2), square(r + .08, CAP + .1), square(r + .08, CAP + .5), square(4., CAP + .8)], .1), dark)
    if not hurt: slopes(b, square(3.9, CAP + .7), square(.55, CAP + 8.3), dark, eave=.2)
    else:                                                                # its cap has been shot off: shards stand up round a hole
        def scorched(c): metal(LEAD * 1.35, 5)(c); joints(c, (2.1, c.t, 0), dark=.3, wide=.18); c.lay(.5 * step(.52, .66, cloud(c.P, .33, 9, 3)), rgb(150, 150, 146)); c.lies -= .8
        broken_spire(b, square(3.9, CAP + .7), square(.55, CAP + 8.3), {'damaged': (.34, .16, .78, .30), 'ruin': (.52, .14, .30, .20), 'rubble': (.2, .5, .1, .3)}[state], scorched, {'damaged': 4, 'ruin': 7, 'rubble': 3}[state])
    hurt or b.round([(CAP + 8., .75), (CAP + 8.35, .75), (CAP + 8.6, .35), (CAP + 8.9, .5), (CAP + 9.15, .3), (CAP + 9.2, 0)], put((0, 0, 0), UP), lead, 8, w=0); shade_of(b, held @ W, [square(4.5, 55), square(4.5, CAP), square(.5 if not hurt else 3.4, 75 if not hurt else CAP + .6)]); b.on('body', lean=held)

SLABS = rgb(104, 106, 112), rgb(62, 62, 66), rgb(150, 138, 118), rgb(74, 70, 62)          # what lies round it when it is hit: slate, stone and plaster
KEEP = [f'HOUSECOLOR{i}' for i in ('01', '02', '03', '04')] + ['POLE'] + ['SNDBG', 'SNDBG22'] + [f'SNDBG{i:02}' for i in range(1, 7)]
HIDDEN = {'whole': [], 'damaged': ['DEBRIS01'], 'ruin': ['DEBRIS01'], 'rubble': ['DEBRIS01', 'DEBRIS02']}
KINDS = {'cbtower03': make}
replaces = lambda house, state: names(house, state, ('', 'n'), ('',))
