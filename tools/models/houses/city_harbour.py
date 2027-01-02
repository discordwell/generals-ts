# The congress hall at the harbour (cmoceancen): walls of glass on a terrace of stone, and over them roofs like the wings of a bird that settles on the water, one shell over the other.
from houses.city_wreck import *

SHELL, SEAM, TERRACE, MULLION, BRONZE, SEA = rgb(160, 149, 145), rgb(120, 104, 96), rgb(214, 206, 202), rgb(206, 214, 210), rgb(84, 88, 80), (rgb(44, 104, 116), rgb(138, 206, 208))

def smooth(points, n):
    """More places along a row of points, on a soft line through them"""
    p = np.array(points, float); u = np.linspace(0, len(p) - 1, n); i = np.clip(u.astype(int), 0, len(p) - 2); t = (u - i)[:, None]; get = lambda k: p[np.clip(k, 0, len(p) - 1)]; a, b, c, d = get(i - 1), get(i), get(i + 1), get(i + 2); return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3)
def front_shell(rows, cols):
    line = smooth([(-180, .4, 115, 116), (-173, 29, 105, 116), (-162, 42, 95, 116), (-148, 52, 87, 116), (-130, 60, 77, 116), (-111, 65, 67, 116), (-70, 57, 70.5, 116), (-26, 49, 75, 116), (0, 38, 85, 114.5), (24, 27, 95, 112.6), (45, 12, 104, 110.4), (60, .4, 108.5, 109)], rows); s = np.linspace(-1, 1, cols)[None]; return np.stack([line[:, 1:2] * s, np.broadcast_to(line[:, :1], (rows, cols)), line[:, 3:] - (line[:, 3:] - line[:, 2:3]) * np.abs(s) ** 2.1], -1)
def dome_shell(rows, cols):
    line = smooth([(0, 68, 100, 109), (.18, 78, 105.5, 110), (.42, 88, 107.6, 111.5), (.7, 77, 110, 112), (.92, 61, 109, 110), (1, 58, 108, 108.6)], rows); t, s = line[:, :1], np.linspace(-1, 1, cols)[None]; a = np.abs(s); return np.stack([line[:, 1:2] * s, (60 - 50 * a) * (1 - t) + (167 - 7 * a) * t, line[:, 3:] - (line[:, 3:] - line[:, 2:3]) * a ** 2], -1)
def wing_shell(rows, cols, side):
    inner = smooth([(64, -112, 67), (58, -78, 70), (49, -26, 75), (58, 6, 86), (74, 40, 88), (80, 92, 88), (74, 130, 88), (56, 158, 100), (8, 166, 105)], rows); mid = smooth([(64.6, -112, 67.3), (82, -72, 83), (92, -31, 91), (90, -6, 90.5), (87, 48, 89.5), (90, 97, 90.5), (79, 142, 88), (46, 172, 102), (14, 177, 105)], rows); outer = smooth([(65.2, -112, 67), (95, -70, 87.6), (107, -32, 88), (115, -4, 83), (124.5, 50, 71), (114, 97, 78), (88, 150, 82.5), (50, 178, 97), (20, 187, 105)], rows)
    s = np.linspace(0, 2, cols)[None, :, None]; a, m, o = inner[:, None], mid[:, None], outer[:, None]; net = a * (s - 1) * (s - 2) / 2 - m * s * (s - 2) + o * s * (s - 1) / 2; return net * (side, 1, 1)

def finer(sheet, hold):
    """The net with smaller triangles beside what is torn, or the edge of a hole would be a saw. Out: what `parted` takes"""
    at, no, flat, tri = sheet.at, sheet.normal, sheet.flat, sheet.tri
    for _ in range(2):
        long = np.linalg.norm(at[tri] - np.roll(at[tri], 1, 1), axis=2).max(1); near = (np.abs(hold(at)[tri]).min(1) < long * .5) & (long > 5.5); t = tri[near]; n = len(at)
        if not len(t): break
        pairs = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); pairs, which = np.unique(pairs, axis=0, return_inverse=True); a, b, c = (n + which.reshape(-1)).reshape(3, -1); at, no, flat = (np.r_[q, (q[pairs[:, 0]] + q[pairs[:, 1]]) / 2] for q in (at, no, flat)); tri = np.r_[tri[~near], np.c_[t[:, 0], a, c], np.c_[a, t[:, 1], b], np.c_[c, b, t[:, 2]], np.c_[a, b, c]]
    return (at, no, flat), tri, hold(at)
def cmoceancen(state):
    hurt, ruin, gone = state != 'whole', state in ('ruin', 'rubble'), state == 'rubble'
    b = house('cmoceancen', state, plaster(TERRACE), dict(whole={}, damaged=dict(bright=1.34, dusty=.35), ruin=dict(bright=1.44, dusty=.35), rubble=dict(bright=1.26, dusty=.3))[state], 1024, hidden=['CLEARGLASS'], keep=FORT + BAGS + ['HOUSECOLOR05', 'HOUSECOLOR06', 'HOUSECOLOR07', 'BARRICADE03', 'MESH02', 'MESH03'] if not ruin else []); b.replaces = ['cmoceancen' + k for k in dict(whole=('', '_g'), damaged=('_d', '_gd'), ruin=('_e',), rubble=('_r',))[state]]
    balls = dict(whole=[], damaged=[(30, -96, 102, 15), (92, 40, 86, 14), (-40, 100, 110, 11)], ruin=[(24, -98, 96, 17), (30, 104, 108, 13)], rubble=[(22, -92, 32, 22), (28, 104, 34, 21), (-66, 14, 24, 17), (88, 44, 24, 18)])[state]
    tears = dict(whole=[], damaged=[(-44, -14, -52, 2.6, 6), (26, 50, 92, 2.2, -5)], ruin=[(-50, -6, -40, 5.5, 9), (-42, 4, 72, 5, -8), (4, 52, 30, 4.6, 7), (-58, -28, 120, 4, 6), (58, 92, -8, 3.6, 8), (-92, -60, 60, 4.2, -7), (60, 92, 76, 3.4, 5), (-46, -18, -112, 3, 5)], rubble=[(-50, -6, -40, 7, 9), (-42, 4, 72, 7, -8), (4, 52, 30, 6, 7), (-58, -28, 120, 5, 6), (58, 92, -8, 5, 8), (-92, -60, 70, 5, -7)])[state]       # where the sheets have split: from x to x, at y, so far open, aslant by so much
    b.soot = ([(x, y, z, r * 1.45) for x, y, z, r in balls] if not ruin or gone else []) + dict(whole=[], damaged=[(54, -104, 50, 17), (36, -124, 20, 14), (100, 60, 40, 16)], ruin=[(50, -108, 50, 26), (-40, -116, 46, 18), (70, -40, 40, 20), (-68, -20, 44, 18), (100, 60, 40, 22), (-100, 70, 44, 22), (-92, 104, 50, 18), (70, 134, 50, 20), (-40, 148, 54, 18), (30, -140, 10, 20), (80, 10, 8, 18), (-80, 20, 8, 16)], rubble=[(0, 0, 10, 60), (0, -110, 10, 44), (0, 110, 10, 50), (70, 40, 10, 40), (-70, 40, 10, 40)])[state]
    if hurt and not gone: b.burn = lambda coat, fires: sooty(coat, fires, 1., 3, size=.9)
    g = dice(5); dents = [] if not ruin else [(x, y, r, d) for x, y, r, d in ((-20, -76, 26, 9), (34, -60, 22, 8), (-30, 6, 24, 9), (22, 58, 26, 10), (-26, 100, 24, 9), (84, 10, 24, 8), (96, 62, 24, 9), (-88, 20, 24, 9), (-98, 84, 22, 8), (6, 140, 24, 8), (64, 128, 18, 6), (-64, 138, 18, 6), (-76, -40, 20, 7), (4, -120, 18, 6))]
    def fall(P):
        if not ruin: return P
        if gone: P = np.concatenate([P[..., :2] * .97, 15 + (P[..., 2:] - 60) * .42 + 6 * np.sin(P[..., :1] * .05 + 1) * np.cos(P[..., 1:2] * .043)], -1)                      # they have come down nearly whole, as the old ones
        down = 0 * P[..., 0] if gone else 15 * np.exp(-(((P[..., 0] - 24) / 40) ** 2 + ((P[..., 1] + 104) / 44) ** 2)) + 12 * np.exp(-(((P[..., 0] - 90) / 40) ** 2 + ((P[..., 1] - 30) / 44) ** 2)) + 9 * np.exp(-(((P[..., 0] + 60) / 50) ** 2 + ((P[..., 1] - 70) / 50) ** 2))
        for x, y, r, d in dents: q = np.hypot(P[..., 0] - x, (P[..., 1] - y) * 1.25) / r; down = down + d * np.maximum(0, 1 - q) ** .85 - .3 * d * np.exp(-((q - 1.12) / .16) ** 2)                # a blow: a fold in its middle, a swelling round it
        for x0, x1, y, w, by in tears: t = np.clip((P[..., 0] - x0) / (x1 - x0), 0, 1); u = P[..., 1] - y - by * (t - .5) * 2; down = down + np.sin(np.pi * t) * np.exp(-np.abs(u) / 9) * np.where(u > 0, -3.4, 6.)          # one side of a split is bent up, the other hangs in
        return P - np.stack([down * 0, down * 0, down * (.5 if gone else 1)], -1)
    def hold(P):
        """How far each place is from the nearest hole in the shells, below 0 in it"""
        far = np.full(len(P), 30.)
        for x, y, z, r in balls: far = np.minimum(far, np.linalg.norm((P - V(x, y, z)) * (1, 1, .6), axis=1) - r + 11 * (men.noise(P, .17, 5) - .5) + 5 * (men.noise(P, .5, 6) - .5))
        for x0, x1, y, w, by in tears: t = (P[:, 0] - x0) / (x1 - x0); u = np.abs(P[:, 1] - y - by * (t - .5) * 2); far = np.minimum(far, np.maximum(u - w * np.sin(np.pi * np.clip(t, 0, 1)) ** .7 * (.55 + .9 * men.noise(np.c_[P[:, 0], P[:, 0] * 0, P[:, 0] * 0], .31, int(x0 + 99))), -np.minimum(t, 1 - t) * (x1 - x0)))
        return far
    def metal_(c): c.lies -= .85; c.lay(c.all, SHELL, .55); blotch(c, 1.05, .9, .022, 4); c.lay(.16 * step(.5, .75, cloud(c.P * V(.5, 2, 1), .02, 9, 3)), rgb(96, 84, 78)); joints(c, (8.4, c.y, 0), dark=.24, wide=.4); c.lay(.5 * band(-1.6, 1.6, np.abs(c.x) - 62 + np.abs(c.y - 90) * .12, .3) * (c.z > 96) * (c.y > 20), SHELL * 1.22); c.lay(.5 * step(.9, .3, c.edge), SEAM)
    def sheen(c, front=False, plain_=metal_):
        """Bronze that the sea wind has turned: cream and rose on the ridge, green grey down the flanks, drawn along in veils. Along the lower edge of the large shell lies a row of dark windows, each a diamond"""
        plain_(c); steep = 1 - np.abs(c.N[:, 2]); veil = cloud(c.P * V(.16, 1, .16), .09, 27, 3); half = np.interp(c.y, *np.array([(-180, .5), (-173, 29), (-162, 42), (-148, 52), (-130, 60), (-111, 65), (-70, 57), (-26, 49), (0, 38), (24, 27), (45, 12), (60, .5)], float).T); far = half - np.abs(c.x); k = step(.3, .85, 1 - far / half + .9 * (veil - .5)) if front else .7 * step(.5, 1.05, steep * 1.1 + .9 * (veil - .5) + .1 * step(104, 62, c.z)); c.col = mix(c.col, BRONZE * (.8 + .5 * veil)[:, None], .8 * k); c.lay(.3 * step(.55, .7, cloud(c.P * V(.1, 1, .1), .2, 29, 3)) * k, rgb(178, 180, 166)); c.lay(.56 * step(.5, .68, cloud(c.P * V(.4, 1, .4), .026, 33, 4)), rgb(92, 74, 78))
        if front: k = step(1.06, .94, np.abs((c.y + 300) % 13 - 6.5) / 5. + np.abs(far - 5.5) / 2.6) * band(-172, -92, c.y, 1.) * (np.abs(c.x) > 12); c.lay(k, rgb(34, 38, 46)); c.rough = c.rough * (1 - .5 * k); c.glow = c.glow + OFFICE * (.5 * k * (not hurt))[:, None]
    def metal_(c, front=False, clean=sheen):
        """Hit, each sheet has another tone, soot is drawn along the sheets from where it burns, and what is torn has a bright edge"""
        clean(c, front)
        if not hurt: return
        far, no, much = hold(c.P), np.floor((c.y + 4.2) / 8.4), 1. if ruin else .5; lot = men.noise(np.c_[no, no * 0, np.sign(c.x) * (np.abs(c.x) > 60)] * 1., 1.37, 8); c.col = c.col * (1 - much * .16 * lot)[:, None]; run = cloud(c.P * V(.16, 1, .16), .15, 21, 3); wide = cloud(c.P * V(.5, 1, .5), .02, 23, 4); k = .2 * run + .92 * wide + .17 * np.exp(-np.maximum(far, 0) / 13) + .05 * (lot - .5)
        c.col = c.col * (1 - .34 * much * step(.44, .62, k))[:, None]; c.lay(.84 * much * step(.51, .71, k), COAL * 1.6); c.lay(.85 * step(.95, .35, far) * step(.35, .6, cloud(c.P, .5, 3, 2) + .2), rgb(206, 192, 178)); c.lies -= 1
    def shell(net, fascia=2.6, front=False):
        P = fall(net); sheet = sheet_up(P)[0]; r, c = P.shape[:2]
        if balls or tears: (at, no, flat), tri = parted(*finer(sheet, hold)); sheet = Sheet(at, no, flat, tri[hold(at[tri].mean(1)) > 0], sheet.edge)                      # cut along the torn line, and not from corner to corner of the net
        b.add([sheet], lambda c: metal_(c, front), fine=.62); rim_ = []
        if gone: b.add(sheet_up(fall(net[::2, ::2]) * (.985, .985, 1) - (0, 0, 4)), lambda c: (c.lay(c.all, COAL * .8), np.subtract(c.lies, 2, out=c.lies)), fine=.1)                         # the hall beneath it is pressed together and burnt out: what one sees through the holes is black, and not the sand
        for line in (P[:, 0], P[:, -1], P[0], P[-1]):
            d = np.gradient(line, axis=0); out = unit(np.cross(d, (0, 0, 1.)) + 1e-9); out = out * np.where(((line - P.mean((0, 1))) * out).sum(1, keepdims=True) < 0, -1, 1); at = np.stack([line + (0, 0, .15), line - (0, 0, fascia)]); s = grid(at, np.stack([out, out]))
            if balls: mid = s.at[s.tri].mean(1); s.tri = s.tri[hold(mid) > 0]
            len(s.tri) and rim_.append(s)
        b.add(rim_, lambda c: (c.lay(c.all, SHELL * .9, .6), c.lay(.5 * step(.6, .2, c.edge), SEAM)), fine=.4)
    n = 1 if not hurt else 1.5 if not ruin else 1.45 if gone else 1.65; nets = [f(round(r * n), round(k * n), *m) for f, r, k, *m in ((wing_shell, 15, 5, 1), (wing_shell, 15, 5, -1), (dome_shell, 10, 11), (front_shell, 16, 11))]; [shell(q, front=q is nets[-1]) for q in nets]
    side_ = wing_shell(13, 2, 1)[:, 0]; well = np.stack([side_ - (0, 0, 1.5), side_ * (0, 1, 1) + (0, 0, 2.5), side_ * (-1, 1, 1) - (0, 0, 1.5)], 1); b.add(sheet_up(fall(well)), lambda c: (metal_(c), np.multiply(c.col, .8 if not hurt else .22, out=c.col)), fine=.3) if not gone else None      # the trough between the shells
    # Walls of glass, each as high as the roof above it
    def panes(base, high, lit):
        def paint(c): a = np.abs((c.t + 200) % 8.2 - 4.1); w = np.abs((c.z - base) % 3.1 - 1.55); line = np.maximum(step(3.8, 3.98, a), .8 * step(1.22, 1.4, w)); on = (1 - line) * (np.abs(c.N[:, 2]) < .5); metal(MULLION)(c); who = men.noise(np.c_[np.floor((c.t + 200) / 8.2), np.floor((c.z - base) / 9.4), np.round(c.N[:, 0] * 3)] * 1., 1.37, 4); pane_(c, on, np.clip(mirrored(c.t, c.z - base, high, 5) * .8 + .1 + .14 * (who - .5), 0, 1)); light = np.clip(mirrored(c.t, c.z - base, high, 5) * .9 + .12 + .3 * (who - .5), 0, 1); c.lay(.92 * on, mix(*SEA, light)); hole = on * (who < (.0 if not hurt else .22 if not ruin else .6)); c.lay(hole, rgb(26, 26, 28)); c.glow = c.glow + OFFICE * (on * (1 - hole) * (who > 1 - lit) * .6)[:, None]
        return paint
    lit = .34 if not hurt else .15 if not ruin else 0; sides = [((-8, -147), (8, -147), 108, 108), ((8, -147), (52, -108), 108, 72), ((52, -108), (67, -85), 70, 68), ((67, -85), (67, 27), 68, 82), ((67, 27), (101, 98), 84, 74), ((101, 98), (57, 149), 74, 84), ((57, 149), (0, 149), 84, 106)]
    for (x0, y0), (x1, y1), h0, h1 in sides:
        for m in ((1, -1) if x0 >= 0 else (1,)):
            a, e, p, q = (V(x0, y0), V(x1, y1), h0, h1) if m == 1 else (V(-x1, y1), V(-x0, y0), h1, h0); long = np.linalg.norm(e - a); k = 1 if not gone else .22
            if ruin: u = np.linspace(0, 1, max(4, int(long / 6))); g = np.random.default_rng(int(x0 + 300 + y0 + m)); top = (p + (q - p) * u) * k; near = np.array([min([1] + [math.hypot(*(a + (e - a) * t - V(*b_[:2]))) / (b_[3] * 1.5) for b_ in balls]) for t in u]); top = 12 + (top - 12) * np.clip(near + g.uniform(-.12, .05, len(u)), .25, 1); up = [(t * long, h) for t, h in zip(u, top)][::-1]
            else: up = [(long, q), (0, p)]
            M = np.eye(4); d = (e - a) / long; M[:3, :3] = np.stack([V(*d, 0), V(0, 0, 1), V(d[1], -d[0], 0)], 1); M[:3, 3] = (*a, 0); b.add([panel(M, [(0, 10), (long, 10), *up])], panes(12, 70, lit), fine=.42)
    # Terraces round them, with posts
    deck = [(-80, 32), (-80, -53), (-62, -113), (-14, -158), (14, -158), (62, -113), (80, -53), (80, 32), (72, 60), (64, 148), (-64, 148), (-72, 60)]; cuts = Blast([], [(x, y, r * 1.1, 5, 60) for x, y, _, r in balls if ruin]); stone = lambda c: (plaster(TERRACE, 5)(c), joints(c, (15, c.t, 0), dark=.14, wide=.3), np.subtract(c.lies, .8, out=c.lies))               # no sand lies on them, or they would be as orange as the desert
    b.walls(deck, (-3, 12.5), 2, [], [(x, y, r, 3) for x, y, _, r in balls if ruin and math.hypot(x, y) > 60], paint=lambda c: (stone(c), c.lay(band(3, 9.5, c.z, .1) * (np.abs((c.t + 200) % 15 - 7.5) < 5.4) * (np.abs(c.N[:, 2]) < .5) * .9, rgb(52, 60, 68)), c.__dict__.update(glow=c.glow + OFFICE * (band(3, 9.5, c.z, .1) * (np.abs((c.t + 200) % 15 - 7.5) < 5.4) * .5 * (not hurt))[:, None])), low=11, fine=.42)
    b.floor(deck, 12.3, (lambda c: (stone(c), joints(c, (15, c.s, 0), dark=.12, wide=.3))) if not gone else crumbled(rgb(74, 68, 62), 7, .6), fine=.2)
    ring = [(x * (.985 if abs(y) < 100 else 1), y * .97) for x, y in deck]; band_(b, ring, [(-9, 0), (0, 0), (0, 4), (-9, 4)], stone, [21, 34] if not gone else [], cuts, fine=.36)
    if not gone: b.rods([((x * .96, y * .95, 12), (x * .96, y * .95, 38)) for p, e in zip(ring, ring[1:] + ring[:1]) for x, y in [(p[0] + (e[0] - p[0]) * t, p[1] + (e[1] - p[1]) * t) for t in (0, .5)]], .9, TERRACE, 5)
    if gone:                                                             # beams that stuck in the roof now lie on it or stand out of it
        g = dice(11); [girder(b, (x, y, z), (x + l * math.cos(a), y + l * math.sin(a), z + up), 2.4, 2., lambda c: (metal(rgb(112, 98, 90))(c), c.lay(.5 * step(.5, .64, cloud(c.P, .2, 5, 3)), COAL * 1.6), np.subtract(c.lies, 2, out=c.lies))) for x, y, z, l, a, up in ((-28, -60, 33, 30, .4, 3), (14, 20, 36, 34, 2.2, 5), (38, 70, 34, 26, 1.1, 15), (-50, 90, 32, 30, -.5, 4), (30, -20, 33, 24, 3.6, 17), (-12, 112, 36, 32, 2.8, 5), (70, 20, 30, 24, .2, 13), (-74, 30, 30, 28, 1.9, 4), (4, -104, 32, 26, 1.4, 14), (54, 120, 34, 28, -1.2, 5), (-36, 30, 36, 20, 4.4, 15))]
    b.box((-26, 26), (-172, -156), (-2, 4), stone, w=.4, fine=.4); b.steps((0, -180, 0), (0, -171, 4), 48, 4, stone, fine=.4)
    if hurt and not (ruin and not gone): b.floor([(x * .8, y * .86) for x, y in deck], 40 if not gone else 13, crumbled(rgb(92, 84, 76), 5, .5) if gone else rgb(46, 42, 40), fine=.14 if not gone else .4)
    if hurt and not gone:                                                # inside: a floor from wall to wall, the ribs on which the sheets lay, and what has fallen down between them
        half = [(x1 - .5, y1) for (x0, y0), (x1, y1), *_ in sides[1:-1]]; hall = [(0, -145), *half, (0, 147)] + [(-x, y) for x, y in half[::-1]]
        if ruin: b.floor(hall, 46, crumbled(rgb(66, 60, 56), 5, .6), fine=.3); pile(b, (22, -92, 46), (24, 22), 13, (5, 14, 12), (SHELL * .8, TERRACE * .6, COAL * 2), ((8, 14), (4, 8), (2, 3.6)), 5); pile(b, (26, 100, 46), (22, 20), 12, (4, 12, 10), (SHELL * .8, TERRACE * .6, COAL * 2), ((8, 14), (4, 8), (2, 3.6)), 6); [pile(b, ((x0 + x1) / 2, y, 46), (16, 11), 7, (2, 7, 6), (SHELL * .8, COAL * 2), ((6, 10), (3.4, 6), (1.8, 3.4)), 7 + k) for k, (x0, x1, y, *_) in enumerate(tears) if abs(x0 + x1) < 100]
        steel = lambda c: (metal(rgb(104, 96, 90), rust=.5)(c), c.lay(.6 * step(.5, .64, cloud(c.P, .2, 4, 2)), COAL * 1.5)); g = dice(6)
        for net in nets:
            P = fall(net)
            for line in P[1::1 if net is nets[-1] and ruin else 2]:
                far = hold(line + (0, 0, .1)); near = far < (4 if ruin else 3)
                for a, e in np.nonzero(np.diff(np.r_[0, near * (far.min() < 0), 0]))[0].reshape(-1, 2):
                    q = line[max(0, a - 1):e + 1] - (0, 0, 2.2)
                    if len(q) < 3: continue
                    m = len(q) // 2 + int(g.integers(-1, 2)); cuts = [q] if g.uniform() > (.55 if ruin else .2) else [np.r_[q[:m], [q[m] - (0, 0, g.uniform(2, 7))]], np.r_[[q[min(m + 1, len(q) - 1)] - (0, 0, g.uniform(1, 9))], q[m + 2:]]]; [b.tube(w, .75, steel, 4, fine=.4) for w in cuts if len(w) > 1]
    col = TERRACE
    if state == 'damaged': rubble(b, (52, -124, 0), (13, 11), 3, 22, col, (1.6, 4.4), 2, 2); rubble(b, (112, 62, 0), (10, 14), 3, 20, col, (1.6, 4.4), 3)
    if state == 'ruin': tones = (TERRACE, SHELL * .9, COAL * 2); pile(b, (50, -132, 0), (26, 20), 9, (5, 16, 14), tones, ((7, 13), (3.6, 7), (1.8, 3.4)), 2); pile(b, (110, 40, 0), (16, 30), 8, (5, 15, 14), tones, ((7, 13), (3.6, 7), (1.8, 3.4)), 3); pile(b, (-108, 84, 0), (14, 22), 6, (3, 12, 12), tones, ((6, 11), (3.2, 6), (1.6, 3.2)), 4); strewn(b, [(x * 1.3, y * 1.06) for x, y in deck], 50, tones, (0, 18), .8, (1.8, 4.4), 4, clumps=8)
    if gone: tones = (TERRACE, SHELL * .9, TERRACE * .7, COAL * 2.4); [pile(b, at, r, h, (n, 2 * n, 2 * n), tones, ((9, 17), (4.6, 9), (2.4, 4.4)), 2 + k) for k, (at, r, h, n) in enumerate((((22, -92, 9), (28, 27), 13, 7), ((28, 100, 9), (28, 27), 14, 7), ((40, -138, 0), (34, 22), 9, 6), ((112, 40, 0), (18, 36), 9, 6), ((-112, 70, 0), (18, 34), 9, 5), ((10, 178, 0), (40, 12), 6, 5)))]
    b.casts([(x * .98, y * .98) for x, y in deck], (-1, 12));
    if not gone: b.casts([(0, -178), (52, -148), (64, -112), (105, -34), (122, 50), (112, 97), (84, 154), (20, 184), (-20, 184), (-84, 154), (-112, 97), (-122, 50), (-105, -34), (-64, -112), (-52, -148)], (70 if not ruin else 60, 84 if not ruin else 74)); b.casts([(-60, -100), (60, -100), (66, 20), (96, 96), (54, 146), (-54, 146), (-96, 96), (-66, 20)], (11, 72 if not ruin else 60))
    else: b.casts([(-60, -130), (60, -130), (104, 50), (60, 150), (-60, 150), (-104, 50)], (11, 24))
    return b

HOUSES = dict(cmoceancen=cmoceancen)
def make(name, state='whole'): return roomy(HOUSES[name](state))
