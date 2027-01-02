# The sky scraper, on the plot of AsianSkyScraper01: a tower all of smooth blue-grey glass with fine upright lines, a white line at each floor and set-back corners, on a broad low foot; up the middle of each side a wide field of golden glass that ends in a step, in it twice a sheaf of long blue lines over a row of dark squares; above it two smaller storeys held by white struts, a pyramid of glass and a needle
# How it falls: towards one corner. Hit, the whole shaft leans there, its top edge runs aslant, and the crown has slid after it in tilted slabs; in ruins the shaft is twisted and buckled, split along that corner, grey with soot, and the broad foot crushed into slanting plates
from houses.asia2_rubble import *

REPLACES = few('cbnhongk01', 'gd'); SIZE = 1024; LILAC, GOLD_, PALE, GLASSY, BLUE_, DECK, WHITE, DEEP_ = rgb(196, 198, 212), rgb(206, 184, 132), rgb(218, 214, 198), rgb(150, 158, 188), rgb(112, 130, 172), rgb(104, 96, 84), rgb(221, 221, 216), rgb(64, 76, 98)
def front_(gold=(0., 0.), lines='', lit=0., seed=3, left=True):
    """One bay of the tower, all glass: fine upright lines, a white line at the floor and a thin one between. gold: what share of it is golden, from where to where; lines: of the sheaf in the middle of a side its top, middle or foot with the squares; left: which half of it"""
    def f(c, u, v, w, h):
        k = step(0, h, v); on = band(gold[0] * w, gold[1] * w, u, .1) if gold[1] > gold[0] else u * 0; base = mix(np.broadcast_to(GLASSY, c.col.shape), GOLD_, on); c.lay(c.all, base * (.93 + .12 * k)[:, None], .38); n = round(w / 1.22); x = u / w * n; c.col = c.col * (1 - .1 * step(.24, .1, np.abs((x + .5) % 1 - .5)) + .07 * (one(np.floor(x), np.floor(v / h * 2), seed) - .5))[:, None]; c.col = c.col * (1 + .05 * np.sin(u / w * 5 + seed + v / h * 2))[:, None]
        d = (w - u) if left else u                                       # how far from the middle of the side
        if lines: top = {'t': lambda m: h * (.9 - .2 * m), 'm': lambda m: 99., 'b': lambda m: 99.}[lines]; low = h * .46 if lines == 'b' else -9.; [c.lay(step(.34, .2, np.abs(d - 1.05 - 2.1 * m)) * step(top(m) + .1, top(m) - .1, v) * (v > low), BLUE_) for m in range(3)]; lines == 'b' and c.lay(band(h * .2, h * .38, v, .1) * step(.72, .6, np.abs(d % 3.4 - 1.7)) * (d < 6.8), BLUE_ * .55)
        c.lay(step(.24, .1, np.abs(v - h * .5)) * .5, WHITE); c.lay(band(h - .55, h + .1, v, .08) + band(-.1, .25, v, .08), WHITE)
        if now['much']: c.col = mix(c.col, c.col.mean(1, keepdims=True) * V(.86, .87, .88), min(.8 * now['much'], .36)) * (1 - .16 * max(now['much'] - .3, 0)); panes_out(c, u, v, (0, w, .2, h - .5), (n // 2, 2), .34 * now['much'] - .12, base * .6)
        if lit: r = one(np.floor(x / 2), np.floor(v / h * 2), seed + 5); c.glow = c.glow + LAMP * ((r < lit) * .5)[:, None]
    return f
def foot_(c, u, v, w, h): c.lay(c.all, PALE, .8); blotch(c, 1.04, .92, .1, 4); pane(c, u, v, -.5, w + .5, h * .34, h * .8, 4, True, rgb(120, 116, 112), glass=rgb(66, 64, 76), colour=V(1., .9, .7)); c.lay(.3 * step(1.6, 0, v), DARK)
def hall_(c, u, v, w, h): c.lay(c.all, PALE, .8); pane(c, u, v, .5, w - .5, .4, h * .78, 4, True, rgb(120, 116, 112), glass=rgb(58, 62, 78), colour=V(1., .9, .7)); c.lay(band(h * .78, h * .86, v, .1), GOLD_)
def crown_(c, u, v, w, h): front_()(c, u, v, w, h); c.lay(band(h - 1.2, h + 1, v, .1), WHITE)
TILES = {'a': (front_(seed=3), None), 'b': (front_(seed=5), None), 'l': (front_((.78, 1.05)), None), 'r': (front_((-.05, .22)), None), 'n': (front_((.16, 1.05)), None), 'N': (front_((-.05, .84), left=False), None), 'g': (front_((-.05, 1.05)), None), 'G': (front_((-.05, 1.05), left=False), None), 'f': (foot_, None), 'h': (hall_, None), 'c': (crown_, None)} | {k + m: (front_((-.05, 1.05), m, left=k == 'g'), None) for k in 'gG' for m in 'tmb'}
SHEAF = {9: 't', 8: 'm', 7: 'm', 6: 'b', 4: 't', 3: 'm', 2: 'm', 1: 'b'}
S, W = 19.6, 29.6; CROSS = [(-S, -W), (S, -W), (S, -S), (W, -S), (W, S), (S, S), (S, W), (-S, W), (-S, S), (-W, S), (-W, -S), (-S, -S)]; LEVELS = [25.2 + (155.6 - 25.2) * k / 13 for k in range(14)]
def tower_(i, j, n, s):
    if i % 3 == 0 and s < 11: return {0: 'l', 3: 'r'}[j] if j in (0, 3) and s < 10 else 'ab'[j % 2] if j in (0, 3) else 'nN'[j - 1] if s == 10 else 'gG'[j - 1] + SHEAF.get(s, '')
    return 'ab'[dice(i, j, s) > .5]
BLOCKS = {'foot': Block(oblong(-39.6, 39.6, -39.6, 39.6), [0, 9.4, 17.2, 25.2], lambda i, j, n, s: 'h' if s == 0 and j in (3, 4) else 'f', TILES, 9.9, moss(DECK, 5), plaster(PALE, 4), 4.6, False, 4, rgb(150, 146, 140)), 'tower': Block(CROSS, LEVELS, tower_, TILES, 9.8, moss(DECK, 6), plaster(LILAC * 1.1, 4), 4., False, 5, rgb(140, 136, 136)),
          'crown': Block(oblong(-19.4, 19.4, -19.4, 19.4), [155.6, 164.5], lambda i, j, n, s: 'c', TILES, 9.7, plaster(DECK), plaster(WHITE), .5, False, 6), 'top': Block(oblong(-14.8, 14.8, -14.8, 14.8), [164.5, 174.3], lambda i, j, n, s: 'c', TILES, 9.9, plaster(DECK), plaster(WHITE), .5, False, 7)}
GROUND = oblong(-40, 40, -40, 40)
FIRES = {'damaged': [(8, -30, 62, 13), (-14, -30, 48, 9), (30, -12, 88, 12), (24, -24, 138, 15), (30, 10, 46, 8), (-30, 8, 110, 9), (10, 30, 70, 11), (34, -30, 18, 9)], 'ruin': [(12, -30, 50, 22), (-10, -30, 74, 18), (30, -8, 66, 22), (26, -24, 120, 24), (30, 12, 42, 17), (-30, 6, 60, 19), (4, 30, 84, 20), (-18, -30, 126, 13), (30, -40, 16, 20), (-38, 10, 14, 13), (20, 30, 40, 14)], 'rubble': []}
GAPS = {'damaged': {(0, 3, 8), (1, 0, 8), (1, 0, 9)}, 'ruin': {(0, 3, 4), (1, 0, 4), (1, 0, 3), (2, 0, 4), (2, 0, 5), (3, 0, 4), (0, 3, 5), (1, 0, 5), (0, 2, 4), (6, 1, 7)}}
def falls(state):
    """Where each place of the shaft comes to lie: it leans towards the corner (1, -1), more the higher it is; there it has given way, and its storeys run down to it; in ruins it is turned as well and has buckled out below its middle"""
    lean, turn, down, out = (5.5, 1.5, 24., 1.) if state == 'damaged' else (10., 13., 40., 6.5)
    def f(P):
        x, y, z = np.asarray(P, float).T; t = np.clip((z - 25) / 131, 0, 1.4); near = np.clip((x - y) / 60 + .28, 0, 1.28) / 1.28; drop = down * near ** 1.5 * t ** 1.25; a = np.radians(turn) * t ** 1.3 * (1 - .15 * near); c, s = np.cos(a), np.sin(a); bulge = out * np.exp(-((z - 78) / 15.) ** 2) * near; go = lean * t ** 1.4 / 1.41 + bulge / 1.41; return np.stack([x * c - y * s + go, x * s + y * c - go, z - drop], 1)
    return f

@seasons(REPLACES)
def make(state='whole'):
    gone, hit, ruin = state == 'rubble', state == 'damaged', state == 'ruin'; T = BLOCKS['tower']; grey = rgb(150, 152, 158)
    b, up = house('cbnhongk01', state, BLOCKS if state == 'whole' else {'foot': BLOCKS['foot']}, (GROUND, concrete(PALE * .9, (8, 8))), FIRES.get(state, ()), gaps=dict(foot={(0, 6, 2), (1, 0, 2), (1, 0, 1)}) if ruin else None, kinds=5, colour=rgb(156, 152, 156)); b.look |= dict(bright=.96) if state == 'whole' else {}; strewn(b, GROUND, 60, 13., size=(1.6, 5.))
    if gone:                                                             # the crushed foot, and in it, crosswise and on edge, the glass plates and white girders of the tower
        crown(b, BLOCKS['foot'], 13, 3.2, 5, {0: 10, 1: 17, 2: 12, 3: 20}, None, {0: 7, 1: 11, 2: 15, 3: 9}, .42, teeth=11, rough=2.6); hill(b, (-37, 37), (-37, 37), 3, [(0, 0, 15, 32), (-16, 16, 12, 18)], (grey, GLASSY * .6, rgb(92, 90, 88), DEEP_), 6, 7., 2.4, rgb(62, 58, 54))
        def glass_(c, u, v, w, h): c.lay(c.all, mix(rgb(70, 122, 160), rgb(176, 196, 214), step(-.1, 1.1, v / h + .25 * np.sin(u / w * 4))), .35); c.lay(step(.34, .2, np.minimum(np.abs((u / 4.9 + .5) % 1 - .5) * 4.9, np.abs((v / 5 + .5) % 1 - .5) * 5)), WHITE * .9); c.lies -= .5
        for at, size, tip, t, k in (((-12, 8, 27), (34, 17), (64, 8), 28, 3), ((8, 4, 24), (30, 15), (-52, 14), 74, 5), ((14, -14, 16), (30, 18), (34, -12), -32, 4), ((-16, -14, 15), (26, 16), (28, 18), 12, 6), ((24, 16, 15), (24, 14), (-30, -20), 40, 7), ((0, 26, 17), (28, 13), (-46, 8), -8, 2), ((-20, 2, 29), (13, 34), (70, 6), 62, 5), ((18, -4, 27), (12, 30), (62, -10), -40, 6)): slab_of(b, at, size, tip, t, glass_, 1.2, k, .62)
        girders(b, [((-36, -34, 10), (6, -4, 31)), ((6, -4, 31), (35, -30, 14)), ((-34, 30, 15), (10, 8, 36)), ((10, 8, 36), (34, 32, 12)), ((-36, -30, 14), (-30, 34, 20)), ((34, -28, 15), (20, 20, 30)), ((-10, -36, 8), (22, 2, 27))], 1.15, WHITE * .66); b.lean = put((-20, -30, 10), turned(('y', 74), ('z', 18))); b.round([(0, 2.3), (22, 2.2), (26, .9), (48, .3), (48, 0)], put((0, 0, 0), UP), WHITE * .7, 8, w=0, fine=.5); b.lean = np.eye(4); stones(b, 10, -30, 6, (22, 8), 16, grey, 7, (2., 6.), 6); return b
    top = np.eye(4)
    if state != 'whole':                                                 # the shaft for itself, whole as it was, then bent; on it three slabs that have slid
        if ruin:                                                         # the foot comes down in plates below the corner to which all leans
            bent(b, [(-41, -41, 6), (-8, -41, 13), (41, -41, 17), (41, 4, 11), (41, 41, 4), (0, 41, 1.5), (-41, 41, 0), (-41, 0, 2), (14, -14, 9)], [(0, 1, 8), (1, 2, 8), (2, 3, 8), (3, 4, 8), (4, 5, 8), (5, 6, 8), (6, 7, 8), (7, 0, 8)], 2, 25.2)
            for at, size, tip, t, k in (((24, -43, 8), (26, 15), (52, 5), 6, 3), ((-6, -42, 6), (20, 12), (48, -6), -5, 5), ((43, -22, 8), (24, 14), (54, 6), 84, 4), ((42, 6, 6), (17, 11), (46, -8), 96, 6)): slab_of(b, at, size, tip, t, foot_, 1.4, k, .6)
            stones(b, 34, -38, 2, (14, 10), 20, grey, 7, (2., 6.5), 6)
        since, f = b.now(), falls(state); off = GAPS[state]; block(b, T.plan, T.levels, lambda i, j, n, s: None if (i, j, s) in off else tower_(i, j, n, s), TILES, T.bay, roof=T.roof, rim_=T.rim, high=T.high, rooms=False, inside=T.inside, seed=5, flat=.26); opened(b, T, off, 9); b.cast.append(solid([np.c_[flatly(T.plan) * .95, np.full(12, h)] for h in (20, 90, 154)], 0)); warp(b, since, f, 9.); flattened(b, since[0])
        place = lambda z, tilt, x, y, more: put(f(np.array([[x, y, z]], float))[0] + V(0, 0, more), turned(('z', 3 if hit else 15), ('y', tilt), ('x', tilt))) @ put((0, 0, -z)); steps_ = ((12, 3, -3, 2.), (8, 5, -5, 2.4), (3.5, 5, -5, 1.)) if hit else ((21, 4, -4, 1.5), (15, 9, -9, 1.), (11, 10, -10, -2.5))
        for k, (t, x, y, more) in zip((BLOCKS['crown'], BLOCKS['top']), steps_): b.lean = place(k.levels[0], t, x, y, more); block(b, k.plan, k.levels, k.kind, TILES, k.bay, roof=k.roof, rim_=k.rim, high=k.high, rooms=False, seed=k.seed); b.add([panel(put((0, 0, k.levels[0])), flatly(k.plan), (), True)], BLACK * 2, fine=.25); b.cast.append(solid([v_lean(b.lean, np.c_[flatly(k.plan) * .94, np.full(4, z_)]) for z_ in (k.levels[0], k.levels[-1] - 1)], 0))
        t, x, y, more = steps_[2]; top = place(174.3, t, x, y, more); b.lean = top
    q = lambda r, z: np.array([(-r, -r, z), (r, -r, z), (r, r, z), (-r, r, z)], float); a, e = q(14.2, 174.2), q(2.2, 203.8); since = len(b.pieces); dark_ = []
    for i in range(4):
        net = np.array([[a[i] + (a[(i + 1) % 4] - a[i]) * s + ((e[i] + (e[(i + 1) % 4] - e[i]) * s) - (a[i] + (a[(i + 1) % 4] - a[i]) * s)) * r for s in np.linspace(0, 1, 5)] for r in np.linspace(0, 1, 6)]); n = unit(np.cross(net[0, -1] - net[0, 0], net[-1, 0] - net[0, 0])); d = unit(a[(i + 1) % 4] - a[i])
        def skin(c, d=d): t = c.x * d[0] + c.y * d[1]; c.lay(c.all, mix(DEEP_ * .9, DEEP_ * 1.7, step(174, 204, c.z)), .3); c.lay(step(.34, .18, np.minimum(np.abs((t / 4.7 + .5) % 1 - .5) * 4.7, np.abs((c.z / 5 + .5) % 1 - .5) * 5)), LILAC * .9); c.lies -= .6
        b.add([grid(net, np.broadcast_to(n, net.shape))], skin, fine=.7)
        if ruin: inn = net * (.96, .96, 1); dark_.append(grid(inn, np.broadcast_to(-n, net.shape)))
    b.lean = top
    if ruin: tear(b, since, [(*(b.lean @ (4, -10, 184, 1))[:3], 8.5), (*(b.lean @ (-9, -2, 190, 1))[:3], 5.)], fine=3.); b.add(dark_, calm_(lambda c: (c.lay(c.all, BLACK * 1.5), c.lies.__isub__(2))), fine=.3)
    if ruin: b.lean = b.lean @ put((0, 0, 203)) @ put((0, 0, 0), turned(('y', 15), ('x', -9))) @ put((0, 0, -203))
    b.round([(203, 2.5), (226, 2.3), (229.6, 1.), (258.4, .25), (258.4, 0)], put((0, 0, 0), UP), lambda c: (c.lay(c.all, mix(LILAC * 1.1, WHITE, step(203, 232, c.a)), .5), c.lay(.6 * band(1.2, 2.2, c.a % 4.6, .1) * (c.a < 226), DEEP_), c.lay(band(225, 226.4, c.a, .1), GOLD_)), 8, w=0, fine=.7)
    b.lean = top
    if state == 'whole': k = [(x, y) for x in (-19.2, 19.2) for y in (-19.2, 19.2)]; b.rods([((x, y, 156), (x, y, 176)) for x, y in k] + [((x, y, 176), (x * .12, y * .12, 203.4)) for x, y in k] + [((x, y, 176), (x * .74, y * .74, 176)) for x, y in k], .5, WHITE, 5)
    b.lean = np.eye(4); b.casts(oblong(-13, 13, -13, 13), (174, 186)) if not hit and not ruin else None; b.casts(oblong(-7, 7, -7, 7), (186, 200)) if state == 'whole' else None
    for x, y in ((-34, -20), (34, 24), (-26, 34)): ruin and x > 0 or b.vent((x, y, 25.2), (6, 5, 3), paint=rgb(130, 126, 118))
    for x, y in ((-24, 6), (8, 25), (24, -6)): state == 'whole' and b.vent((x, y, 155.6), (5, 5, 3), paint=rgb(138, 134, 134))
    return b
