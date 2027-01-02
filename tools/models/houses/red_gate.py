# The great red gate on the square of the capital: a long rampart, washed red, with five arched passages, on it a hall of columns under two roofs of yellow glazed tiles. Its two long boards, and the one between its roofs, are plain: no writing, no sign, no portrait hangs on it, and its flags are red cloth and nothing else.
from houses.landmarks_parts import *

MID, DECK, TOP, SIZE = (2.15, 0.), 34.2, 37.6, 1024
OUT = rect(65.4, 110.9)
FIRES = {'whole': (), 'damaged': [(31, -33, 58, 9), (21, 25, 86, 9), (-15, -20, 88, 8), (36, 60, 54, 11)],
         'ruin': [(30, -28, 50, 15), (-25, 24, 50, 14), (19, 18, 64, 14), (-14, -18, 66, 12), (36, 60, 48, 13), (2, 56, 46, 10), (34, -46, 38, 9), (30, 40, 38, 8)], 'rubble': [(42, -50, 35, 20), (40, 58, 35, 10), (-44, 10, 35, 13), (8, 78, 35, 11), (-18, -80, 35, 10)]}
# Where shells have burst, few and of unlike size, and bursts of bullets beside them, as `battered` takes them: on the front, the back, both ends, the deck and the tiles
BLASTS = {'damaged': [(65.4, -94, 13, 8.), (65.4, 19, 14, 4.6), (65.4, 97, 20, 5.5), (24, -110.9, 15, 9.), (-41, -110.9, 25, 4.5), (-22, 110.9, 14, 8.), (-65.4, 55, 14, 7.5), (-65.4, -95, 20, 6.), (50, 46, 34.2, 10.), (50, -40, 34.2, 6.), (-47, -72, 34.2, 12.), (14, -84, 34.2, 6.5), (-48, 34, 34.2, 7.5), (27, 8, 82, 4.5), (-22, 26, 80, 5.5), (33, 14, 55, 4.)],
          'ruin': [(65.4, -55, 14, 8.5), (65.4, 19, 15, 6.), (65.4, 96, 15, 9.), (30, -110.9, 17, 11.), (-30, -110.9, 12, 6.5), (18, 110.9, 15, 11.), (-42, 110.9, 24, 6.), (-65.4, 95, 16, 9.5), (-65.4, -19, 15, 7.), (50, 40, 34.2, 13.), (51, -46, 34.2, 9.), (-46, -66, 34.2, 14.), (12, -84, 34.2, 8.), (-48, 40, 34.2, 10.), (10, 84, 34.2, 7.), (30, 2, 62, 5.5), (-24, -42, 64, 6.)],
          'rubble': [(65.4, 19, 14, 7.), (65.4, 97, 17, 8.), (65.4, -102, 15, 5.5), (20, -110.9, 16, 12.), (-38, -110.9, 24, 6.), (12, 110.9, 15, 11.), (-40, 110.9, 22, 6.), (-65.4, 55, 15, 8.5), (-65.4, -95, 20, 7.), (52, 78, 34.2, 11.), (-50, -72, 34.2, 13.), (16, 84, 34.2, 7.), (50, 22, 34.2, 8.), (-50, 62, 34.2, 8.), (24, -86, 34.2, 8.)]}
SHOTS = {'damaged': [(65.4, -101, 20, 3.5, 12), (65.4, 23, 19, 3., 7), (65.4, 56, 15, 4., 12), (36, -110.9, 21, 4., 11), (-34, -110.9, 21, 3.5, 9), (-9, 110.9, 20, 4., 11), (-65.4, 60, 21, 4., 12), (52, 36, 34.2, 4.5, 11), (20, -90, 34.2, 4., 9), (-44, -60, 34.2, 4.5, 10), (24, -10, 84, 7., 13), (29, 42, 80, 5., 8), (-20, 4, 84, 7., 12), (36, 24, 53, 5., 8)],
         'ruin': [(65.4, -96, 19, 4.5, 15), (65.4, 23, 22, 3., 8), (65.4, 88, 24, 4., 12), (44, -110.9, 24, 4., 12), (-23, -110.9, 20, 4., 11), (32, 110.9, 23, 4.5, 13), (-65.4, 87, 25, 4.5, 13), (52, 26, 34.2, 5., 13), (20, -90, 34.2, 4., 10), (-44, -52, 34.2, 5., 12), (28, 30, 64, 8., 14), (-20, 2, 68, 8., 13)],
         'rubble': [(65.4, 24, 21, 3.5, 11), (65.4, 88, 23, 4., 12), (36, -110.9, 24, 4., 12), (-30, -110.9, 20, 4., 11), (28, 110.9, 22, 4., 12), (-65.4, 62, 22, 4., 13), (54, 66, 34.2, 4.5, 11), (-46, -60, 34.2, 4.5, 11)]}
GAP = 66, -54, 42, 2.6                                                  # where the fallen one's front is broken open down to the ground
ROOFS = {'whole': (dict(), dict()),
         'damaged': (dict(holes=[(31, -33, 8), (-26, 29, 7), (37, 60, 11)], lost={0: .3}, sag=droop((31, -33, 15, 3.6), (36, 58, 15, 5))), dict(holes=[(21, 25, 7.5), (-15, -20, 7), (12, -44, 5)], sag=droop((20, 24, 14, 4), (30, -50, 14, 4)), owls=(1, 0))),
         'ruin': (dict(holes=[(31, -28, 14), (-26, 24, 13), (37, 60, 15), (-10, -56, 9), (30, 24, 9)], lost={0: .5, 2: .4}, sag=droop((28, -26, 20, 9), (-24, 24, 20, 8), (36, 58, 16, 6), (0, 0, 30, 3))), dict(holes=[(19, 18, 13), (-14, -18, 12), (30, -50, 12), (4, 34, 8)], lost={3: .5}, sag=droop((2, 2, 22, 14), (20, 20, 16, 5), (-26, -46, 14, 5)), owls=(0, 1)))}
LEANS = {'ruin': (put((2, 0, 42.5), turned(('x', 1.6), ('y', 3.5))) @ put((-2, 0, -51)), put((3, 1, 53), turned(('x', -2.6), ('y', -4))) @ put((-2, 0, -68)))}
WASH, AMBER = rgb(170, 48, 38), rgb(158, 106, 58)
HEAP = rgb(150, 149, 145), rgb(66, 66, 67), rgb(104, 103, 100), rgb(44, 44, 46), AMBER * .62, rgb(128, 126, 122), rgb(54, 54, 55), rgb(188, 186, 180), rgb(84, 84, 84), rgb(38, 38, 40), rgb(112, 110, 106), RED * .34, rgb(60, 60, 60), rgb(164, 161, 154)
TONES = AMBER * 1.1, rgb(118, 112, 104), MARBLE * .66, RED * .8, rgb(84, 80, 76), rgb(150, 136, 116)
def board(c):
    """A long red board in a white and golden frame: nothing is written on it"""
    c.lay(c.all, rgb(186, 38, 30), .7); c.lay(step(1.7, 1.5, c.edge), rgb(232, 226, 212)); c.lay(step(.9, .7, c.edge), GOLD); blotch(c, 1.08, .9, .12, 3); c.lies -= .6
def deck(c): paved(rgb(196, 188, 160), (7.5, 5.), 6)(c); c.col = c.col * (1 - .3 * step(6, .5, np.minimum(62 - np.abs(c.x), 107.3 - np.abs(c.y))))[:, None]

def make(state):
    fine_ = state in ('whole', 'damaged'); b = Landmark(red_wall(WASH), state, FIRES[state], {'whole': 0, 'damaged': .06, 'ruin': .10, 'rubble': .08}[state], 1024, hidden=['BWRSM_DK03', 'LOWER PILLARS', 'LOWER PILLARS01', 'MESH01']); b.quality = (80, 70) if state == 'whole' else (48, 36) if state == 'rubble' else (58, 40); b.blasts, b.shots = BLASTS.get(state, ()), SHOTS.get(state, ()); b.tears = [(x, y, z, r) for z, how in zip((52, 69), ROOFS.get(state, ())) for x, y, r in how.get('holes', ())]; b.edge_ = eave_ends(AMBER, pitch=2.7, rafters=rgb(54, 96, 84) if state == 'whole' else rgb(64, 48, 38)); tiles_ = bare(glazed(AMBER, pitch=2.7, row=3.2, odd=(rgb(150, 92, 52), rgb(138, 104, 56), rgb(172, 128, 82)), eaves=AMBER * 1.12, reach=16., bare={'whole': 0, 'damaged': .05, 'ruin': .16, 'rubble': .2}[state]))
    rampart(b, state); platform(b, state)
    if b.down: fallen(b, tiles_); return b
    leans, (one, two) = LEANS.get(state, (np.eye(4),) * 2), ROOFS[state]; bites = {'ruin': [(30, -30, 24, 41), (-27, 26, 22, 40), (2, 56, 14, 42)]}.get(state, []); free = lambda M: all(math.hypot(M[0, 3] - q[0], M[1, 3] - q[1]) > q[2] * .9 for q in bites); hall, high = rect(29.6, 55.8, MID), 50.9 if fine_ else 45.
    b.walls(hall, (37.5, high), 1.5, bites=bites, paint=red_wall(WASH), inside=torn(), fine=.6)
    for side, n in ((1, 9), (3, 9), (0, 5), (2, 5)): bays(b, hall, side, n, (TOP, high - 1.), doors=(n // 2,) if side % 2 else (), kinds=['lattice', 'open'] * 5, gap=1., r=.7, free=free)
    around_ = rect(34.4, 60.2, MID); posts = [on_side(around_, s, l * (i + .5) / n, TOP, 0.) @ put(turn=turned(('z', 90))) for s, n, l in ((1, 11, 120.4), (3, 11, 120.4), (0, 7, 68.8), (2, 7, 68.8)) for i in range(n)]; b.share(soft(men.pipe([(0, 0, 0), ((52.2 if fine_ else 41.4) - TOP, 0, 0)], [1.05, 1.05], 8, up=(.01, .02, 1), close=(False, False)), True), wood(rgb(160, 40, 32)), [M for M in posts if free(M)], fine=.8)
    fine_ and b.stack(rect(34.9, 60.7, MID), [(47.6, 0), (51.8, 0)], beams(3, 11., 47.6, 4.2, 1.05), w=.1, fine=.8); b.casts(rect(29, 55, MID), (36, 52 if fine_ else 40))
    b.on('body', lean=leans[0]); low = Roof((36.7, 62.4, 51.2), (21.7, 45.9, 59.2), (.1, .1), 7., bend=1.15, mid=MID, sag=one.get('sag'), sharp=2.3, least=-99 if fine_ else 47.4); roofed(b, low, tiles_, b.edge_, AMBER * .92, wall=(34.9, 60.7), ridge=False, hip=.85, cols=27, **{k: v for k, v in one.items() if k != 'sag'}); body(b, low); b.casts(rect(21., 45.2, MID), (55, 70 if fine_ else 58))
    up = rect(21.6, 45.8, MID); b.walls(up, (57.5, 68.6), 1.2, bites=[] if fine_ else [(23, 18, 20, 59), (-20, -20, 18, 59)], paint=red_wall(WASH), inside=torn(), fine=.6); b.stack(rect(22.5, 46.7, MID), [(58.3, 0), (59.9, 0), (60.5, .6)], AMBER * .9, w=.25, fine=.6)
    if fine_:
        b.stack(rect(22.1, 46.3, MID), [(64.6, 0), (68.9, 0)], beams(5, 9.6, 64.6, 4.3, 1.05), w=.1, fine=.8)
        for side, n in ((1, 9), (3, 9), (0, 5), (2, 5)): bays(b, up, side, n, (60.3, 64.7), kinds='lattice', gap=.8, r=.6)
        for s in (1, -1): b.add(solid([[(x, y, z) for y, z in ((-4.4, 0), (4.4, 0), (4.4, 8.2), (-4.4, 8.2))] for x in (-.35, .35)], .15), lambda c: (c.lay(c.all, rgb(40, 52, 128), .6), c.lay(step(1., .8, np.minimum(4.4 - np.abs(c.b), np.minimum(c.c, 8.2 - c.c))), GOLD), np.subtract(c.lies, .6, out=c.lies)), put((MID[0] + s * 22.9, 0, 60.3), turned(('y', s * 9))), fine=1.2)
    b.on('body', lean=leans[1]); top = Roof((31., 52.6, 68.2), (.7, 40.3, 93.6), (.1, .1), 6.2, gable=(19.1, 41., 77.4), mid=MID, sag=two.get('sag'), sharp=2.3); roofed(b, top, tiles_, b.edge_, AMBER * .92, wall=(22.1, 46.3), hip=.85, cols=27, crest_=dict(high=1.9, wide=1.1, owl=.55), **{k: v for k, v in two.items() if k != 'sag'}); body(b, top)
    b.on('body'); return b

def rampart(b, state):
    """Red walls with five arches on both long sides, white marble on top, two boards, the stairs inside both ends, and the deck"""
    arches = [(0., 19.2, 20.3, 9.6), (38.2, 18.8, 15.2, 7.6), (-38.2, 18.8, 15.2, 7.6), (72.6, 16., 14.4, 7.2), (-72.6, 16., 14.4, 7.2)]; stone = lambda c: (marble(MARBLE * .92)(c), np.multiply(c.col, V(1., .96, .9), out=c.col)); bites = {'damaged': [(66, -92, 11, 27.)], 'ruin': [(66, -88, 17, 21), (-66, 50, 13, 25), (66, 58, 9, 29)], 'rubble': [GAP, (-66, -44, 14, 24), (66, 74, 9, 30)]}.get(state, [])
    def dark(c, u, v): c.lay(c.all, rgb(60, 44, 40) * (1.25 - .9 * np.clip(v / 15, 0, 1))[:, None], .95); c.lay(.6 * step(2.2, .2, v), rgb(138, 128, 116)); c.lies -= .8
    def doors_(c, u, v): boarding(rgb(112, 62, 44), 1.9, 4)(c); mid = np.abs(u - u.max() / 2); c.lay(step(.5, .3, mid), rgb(58, 34, 26)); q = np.hypot((u + .4) % 2.1 - 1.05, v % 2.1 - 1.05); c.lay(.8 * step(.45, .3, q) * (v < 10.5), GOLD * .8); c.lay(.5 * step(2., .2, v), rgb(110, 92, 78)); c.lies -= .8
    b.walls(OUT, (-4, DECK + .2), 4.2, [opening(s, 110.9 + y * (1 if s == 1 else -1), w, .4, h, r, 3.6, dark if not y else doors_, 1.3) for s in (1, 3) for y, w, h, r in arches if not (b.down and s == 1 and abs(y - GAP[1]) < GAP[2] * .8)], bites, paint=red_wall(WASH, top=33), inside=torn(), low=2., trim=stone, fine=.5)
    for path in [OUT + OUT[:1]] if not bites else runs(OUT, [(x, y, r * 1.02) for x, y, r, _ in bites]): inner = inset_path(path, 1.8); b.walls(inner, (DECK - .6, TOP), 3.3, closed=False, paint=marble(MARBLE * 1.02, joint=(9., 99)), fine=.55)
    for x, y, r, _ in [q for q in bites if q is not GAP]: (b.box((x - 8 * np.sign(x), x - 4.4 * np.sign(x)) if x > 0 else (x + 4.4, x + 8), (y - r, y + r), (-1, DECK - .5), torn(rgb(138, 112, 92)), w=0, fine=.6) if abs(x) > 60 else b.box((x - r, x + r), (y - 8, y - 4.4), (-1, DECK - .5), torn(rgb(138, 112, 92)), w=0, fine=.6))
    b.stack(rect(66.1, 111.6), [(-4, 0), (1.9, 0), (2.5, .7)], marble(MARBLE * .9, joint=(6, 99)), fine=.45) if state != 'rubble' else None
    holes = [[(-56, s * 98.4 - 8.5), (42.9, s * 98.4 - 8.5), (42.9, s * 98.4 + 8.5), (-56, s * 98.4 + 8.5)] for s in (1, -1)]; b.floor(rect(62.5, 108) if not b.down else bitten(rect(62.5, 108), [(65, GAP[1] + 2, 25)], 4), DECK, deck, holes, fine=.55)
    if b.hurt:
        wall_ = red_wall(WASH, top=33); side = lambda x, y, turn: put((x, y, 0), turned(('x', 90), ('z', turn))); patched(b, wall_, [(lambda x, y, z: abs(x - 65.4) < .1, side(65.4, 0, 90), (-110, 110), (2.6, 33.4)), (lambda x, y, z: abs(x + 65.4) < .1, side(-65.4, 0, -90), (-110, 110), (2.6, 33.4)), (lambda x, y, z: abs(y - 110.9) < .1, side(0, 110.9, 180), (-64, 64), (2.6, 33.4)), (lambda x, y, z: abs(y + 110.9) < .1, side(0, -110.9, 0), (-64, 64), (2.6, 33.4))]); patched(b, deck, [(lambda x, y, z: z == 34.2 and abs(y) < 90, put((0, 0, DECK)), (-61, 61), (-107, 107))], off=.12)
    for s in (1, -1):                                                    # the stairs: one looks down on them from above
        y = s * 98.4; d = V(-98.9, 0, -31.7); n = unit(V(-31.7, 0, 98.9)); b.add([grid(np.array([[(42.9, y - 8.5, DECK), (42.9, y + 8.5, DECK)], [(-56, y - 8.5, 2.5), (-56, y + 8.5, 2.5)]]), np.broadcast_to(n, (2, 2, 3)))], lambda c: (paved(rgb(168, 156, 142), (5, 5))(c), np.multiply(c.col, (.62 + .5 * ((c.x / 2.6) % 1 > .35))[:, None], out=c.col)), fine=.5)
        for m in (1, -1): b.add([panel(np.stack([V(m, 0, 0, 0), V(0, 0, 1, 0), V(0, -m, 0, 0), V(0, y + m * 8.5, 0, 1)], 1), [(-56 * m, 2.), (42.9 * m, DECK - .4), (42.9 * m, DECK), (-56 * m, DECK)])], red_wall(WASH * .8), fine=.35)
        b.add([panel(np.stack([V(0, -1, 0, 0), V(0, 0, 1, 0), V(1, 0, 0, 0), V(-56, y, 0, 1)], 1), [(-8.5, 2.), (8.5, 2.), (8.5, DECK), (-8.5, DECK)])], red_wall(WASH * .8), fine=.35)
    if state != 'rubble':
        for s in (1, -1): b.add(solid([[(x, y, z) for y, z in ((s * 51.3 - 28.2, 24.6), (s * 51.3 + 28.2, 24.6), (s * 51.3 + 28.2, 33.2), (s * 51.3 - 28.2, 33.2))] for x in (65., 66.2)], .2), board_of(s), fine=.8) if not (state == 'ruin' and s > 0) else None
    near = [(x, y, r * 1.1) for x, y, r, _ in bites] + ([(64, 30, 7), (64, 92, 8)] if b.hurt else []); balustrade(b, [[(63.4, -109.3), (63.4, 109.3)]], TOP, 3.4, 9., free=lambda x, y: all(math.hypot(x - q[0], y - q[1]) > q[2] for q in near)); b.casts(rect(64.6, 110), (-2, DECK - 1.)) if not b.down else b.casts(rect(60, 105), (-2, 14))
    flags = {'whole': (0, 1, 2, 3), 'damaged': (0, 2), 'ruin': (2,), 'rubble': ()}[state]
    for i, y in enumerate((77.5, 103.7, -77.5, -103.7)):
        if i in flags or (b.hurt and i == 1): b.rod((57, y, DECK - .4), (57, y, 60. if i in flags else 44.), .42, rgb(206, 196, 176), 6)
        if i in flags:
            b.round([(0, 0), (.3, .7), (1., .7), (1.4, 0)], put((57, y, 59.8), UP), GOLD, 7, w=0); s = np.linspace(0, 1, 9); way = V(-11, 10.4, 0); mid = V(56.6, y, 54.6) + s[:, None] * way + np.sin(s * 6.5)[:, None] * s[:, None] * V(1.1, 1.2, 0) + np.c_[0 * s, 0 * s, -1.6 * s ** 1.6]; net = np.stack([mid + (0, 0, h) for h in (-4.2, 0, 4.2)]); n_ = men.normals(net, False)
            for m in (1, -1): b.add([Sheet(net.reshape(-1, 3) + n_.reshape(-1, 3) * .06 * m, n_.reshape(-1, 3) * m, *(lambda g: (g.flat, g.tri))(grid(net, n_)))], lambda c: (c.lay(c.all, rgb(190, 32, 26), .9), blotch(c, 1.12, .8, .2, 4)), fine=.8)
def board_of(s): return lambda c: (c.__dict__.update(edge=np.minimum(28.2 - np.abs(c.b - s * 51.3), np.minimum(c.c - 24.6, 33.2 - c.c))), board(c), c.__dict__.update(edge=c.edge * 0 + 9))
def inset_path(path, t):
    """A path moved inwards, to its left, by t"""
    q = flatly(path); closed = np.allclose(q[0], q[-1]); d = unit(np.diff(q, axis=0)); n = np.c_[-d[:, 1], d[:, 0]]; a = np.r_[n[-1:] if closed else n[:1], n]; e = np.r_[n, n[:1] if closed else n[-1:]]; return q + (a + e) / np.maximum(1 + (a * e).sum(1), .35)[:, None] * (t - 1.8 - .1)
def platform(b, state):
    """What the hall stands on: white marble, steps in front"""
    if b.ruin: b.floor(rect(35.6, 61.4, MID), TOP + .12, lambda c: (wreckage(TONES, 5, 2.6)(c), np.multiply(c.col, .62, out=c.col)), fine=.5)
    b.stack(rect(36.7, 62.5, MID), [(DECK - .5, 0), (DECK + .9, 0), (DECK + 1.2, .5), (TOP - .6, .5), (TOP - .3, 0), (TOP, 0)], marble(), fine=.5); b.casts(rect(36, 62, MID), (DECK - 2, TOP - .3)); stairs(b, put((MID[0] + 43.5, 0, DECK), turned(('z', 180))), 16, TOP - DECK, 7, 4, 2.6)
def fallen(b, tiles_):
    """Of the hall one great heap is left that covers its whole terrace: blocks and crumbs, black hollows, and all through it fields of its brown roof, its red columns and its beams. The front wall is broken open to the ground at the left arches, and there it pours out"""
    b.blasts = b.shots = (); x, y = MID; g = np.random.default_rng(8); blocks = ruins_of([t * .9 for t in HEAP], AMBER * .88, 3); stone = [lambda c, t=t, i=i: (c.lay(c.all, t, .94), np.multiply(c.col, (.55 + .8 * cloud(c.L * 3, .8, 20 + i, 2))[:, None], out=c.col), np.subtract(c.lies, .7, out=c.lies), setattr(c, 'bare', c.all * .8)) for i, t in enumerate((rgb(146, 142, 134), rgb(92, 89, 86), rgb(112, 84, 72)))]
    net = hill(b, (x, y), (37, 62.5), TOP + .1, 24.5, blocks, 3, fine=1.5); chunks(b, np.c_[net[g.integers(1, 12, 44), g.integers(1, 20, 44)] + (0, 0, .3), g.uniform(1.4, 4.2, 44)], HEAP, 31)
    gx, gy, gr, _ = GAP; rows = []; u = np.linspace(-1, 1, 15)
    for i, v in enumerate(np.linspace(0, 1, 11)):
        out = 41 + 57 * v; w = max(v - .28, 0) / .72; z = np.interp(v, [0, .28], [DECK + 4., DECK + 1.5]) * (1 - w) ** 1.18 - .7 * (v == 1); side = 1 - .55 * np.abs(u) ** 3.2 * (w > 0); q = np.c_[np.full(15, out) + 3 * (g.uniform(-1, 1, 15) - 2.2 * u ** 2) * v, gy + 2 + u * (27 + 9 * v), np.maximum(z * side, -.7)]; rows.append(q + np.c_[0 * u, 0 * u, (1.9 * g.uniform(-1, 1, 15) + 5 * (cloud(np.c_[q[:, :2], 0 * u], .13, 9, 2) - .5)) * (0 < i < 10)])
    fan = np.array(rows); b.add(sheet_up(fan), ruins_of([t * .9 for t in (*HEAP, WASH * .6)], AMBER * .84, 7), fine=1.35); on_heap = lambda n: net[g.integers(2, 11, n), g.integers(3, 18, n)]; on_fan = lambda n, lo=1, hi=10: fan[g.integers(lo, hi, n), g.integers(2, 13, n)]
    lumps(b, [(*q + (0, 0, .16 * w), w) for q, w in zip(on_heap(26), g.uniform(3.5, 12., 26))] + [(*q + (0, 0, .12 * w), w) for q, w in zip(on_fan(16), g.uniform(3.5, 11., 16))] + [(s * g.uniform(42, 56), g.uniform(-90, 90), DECK + .3, g.uniform(1.6, 4.5)) for s in (1, -1) for _ in range(5)], stone, 21)
    chunks(b, np.c_[on_fan(20) + (0, 0, .3), g.uniform(1.6, 4.4, 20)], (*HEAP[:3], WASH * .7, AMBER * .7), 12)
    b.box((49, 53), (gy - 34, gy + 36), (-1, DECK - .6), torn(rgb(58, 44, 40)), w=0, fine=.4); [b.box((52, 64), (gy + e - .8, gy + e + .8), (-1, DECK - .6), torn(rgb(70, 46, 40)), w=0, fine=.5) for e in (-37, 37)]
    chunks(b, [(s * g.uniform(42, 60), g.uniform(-96, 96), DECK + .3, g.uniform(.9, 2.6)) for s in (1, -1) for _ in range(12)] + [(g.uniform(-34, 40), s * g.uniform(66, 84), DECK + .3, g.uniform(.9, 2.6)) for s in (1, -1) for _ in range(7)], (*HEAP[:3], WASH * .7, AMBER * .7), 14)
    # what the heap is known by: fields of the roof, columns, beams
    high = lambda x_, y_: net.reshape(-1, 3)[np.linalg.norm(net.reshape(-1, 3)[:, :2] - (x_, y_), axis=1).argmin(), 2]; fields = [(23, -32, 1.5, 20, 30, -8), (-20, -36, 1.3, 200, 32, 10), (25, 4, 1.15, -30, 34, 14), (6, 44, 1.45, 75, 26, -12), (-22, 20, 1.5, 170, 30, 8), (12, -10, 1., 110, -16, 20), (0, -46, 1.1, -70, 28, 6), (26, 36, .95, 10, 36, -10)]
    tiled(b, [(x_, y_, high(x_, y_) + 2.1, w, t, d, e) for x_, y_, w, t, d, e in fields] + [(73, -44, 19.5, 1.15, 12, 38, 8), (81, -66, 11.5, 1., -25, 32, -12), (90, -48, 5., .85, 60, 16, 10)], tiles_, (16., 11.), 5)
    columns = [(30, -16, 62, 34, 10), (-10, -32, 40, 20, 12), (20, 30, 100, 28, 11), (-16, 42, 200, 24, 10), (4, 8, -40, 40, 9), (34, 52, 30, 12, 9)]; ends = [(V(x_, y_, high(x_, y_) - 1.5), V(x_, y_, high(x_, y_) - 1.5) + l * V(math.cos(math.radians(t)) * math.cos(math.radians(r)), math.sin(math.radians(t)) * math.cos(math.radians(r)), math.sin(math.radians(r)))) for x_, y_, t, r, l in columns]
    posts(b, r=1.25, ends=ends + [(V(70, -70, 20), V(81, -75, 21.5)), (V(80, -38, 11), V(90, -34, 5.5)), (V(88, -60, 5), V(96, -66, 3.))]); brown = lambda c: (wood(rgb(116, 66, 42))(c), c.lay(step(.45, .7, cloud(c.P, .25, 4, 3)), COAL * 1.6), np.subtract(c.lies, 1, out=c.lies))
    timbers(b, (2, 2, DECK + 9), (30, 44), 9, (13, 24), (2, 11), 5, .85, .7); timbers(b, (0, 4, DECK + 9), (28, 44), 8, (10, 18), (3, 12), 15, .65, .8, brown); timbers(b, (78, -52, 9), (12, 20), 6, (9, 17), (1, 9), 25, .7, .5, brown)
    strewn(b, rect(66, 111), 46, (WASH, rgb(120, 100, 88), MARBLE * .6), (0, 12), seed=4, size=(1.2, 4.2)); b.casts(rect(26, 50, MID), (36, 46)); b.casts(rect(15, 30, MID), (40, 52))
    lid = Roof((17, 11, 0), (2, 10, 13), (0, 3), 1.6, sag=droop((10, 4, 7, 2.)))
    for x, y, z, turns in ((-30, 34, 37, (20, -8, 160)), (25, 44, 38.5, (-16, 10, 20))): b.on('body', lean=put((x, y, z), turned(('y', turns[0]), ('x', turns[1]), ('z', turns[2])))); roofed(b, lid, tiles_, b.edge_, holes=[(14, -7, 7), (6, 9, 5)], lost=dict.fromkeys(range(4), 1), sides=(0,), ridge=False, cols=13)
    b.on('body')
def replaces(house, state): return ['_'.join(filter(None, (house, LETTER[state])))]
KINDS = {'cmtiangate': make}
