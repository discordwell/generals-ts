# The secret laboratory (ubrsrchlb): a low house of sandy blocks with a parapet all round, a terrace of glass, and on it a round hall with twelve sides, slanting windows and a wide roof of dark green ribs; on the lower wing in front three tanks with pipes, at the walls four green machine boxes. A small bar turns on one of its aerials. The ring below the eaves and a band on each tank have the army's colour.
# When it is hit it blows up, and that is a movement of the game: some ninety parts fly off. Ours are the same parts under the same names, cut out of the same house: eight pieces of the roof (ROOF), two rows of windows (GLASS) and the ring between them (LOWRING), plates and posts of the parapet (RAIL, POLE), tanks, tubes, aerials, one machine box, pieces of walls and floors (CONC). What stays is the burnt house below: the round hall as a cage of bent ribs, holes where the tanks were.
from houses.rockets_parts import *

SANDY, DARKGREEN, SKY_ = rgb(158, 146, 122), rgb(44, 57, 50), (rgb(88, 98, 128), rgb(164, 172, 198))
MID = V(-1.5, 9.)
MAIN = [(22.4, -10), (22.4, 26.8), (15.8, 33.4), (-39.4, 33.4), (-39.4, 21.9), (-25, 21.9), (-25, 2.4), (-28, 2.4), (-28, -8.7), (-24.5, -8.7), (-9.1, -15.8), (12.5, -15.8)]
WING = (-9.1, 12.5, -47.3, -15.8)
# What the game tears apart: for each part the corners (of twelve, 0 is ahead, against the clock) between which it lies
ROOF = {0: (3, 5), 3: (5, 7), 2: (7, 8), 4: (8, 9), 6: (9, 10), 5: (10, 12), 7: (0, 1), 8: (1, 3)}
UPPER = {0: (8, 9), 1: (6, 8), 2: (5, 6), 3: (3, 5), 4: (2, 3), 5: (1, 2), 6: (-1, 1), 7: (10, 11), 8: (9, 10)}
LOWER = {9: (8, 10), 10: (10, 12), 11: (7, 8), 12: (6, 7), 13: (4, 6), 14: (3, 4), 15: (1, 3), 16: (0, 1)}
SOFFIT = {0: (6, 8), 1: (8, 9), 2: (9, 11), 3: (-1, 1), 4: (1, 2), 5: (2, 4), 6: (4, 5), 7: (5, 6)}
RAILS = {0: ((-9.1, -47.3), (-9.1, -38.9)), 1: ((-9.1, -38.9), (-9.1, -30.5)), 2: ((-9.1, -30.5), (-9.1, -22.1)), 3: ((-9.1, -22.1), (-9.1, -15.8)), 4: ((-9.1, -15.8), (-16.8, -12.2)), 5: ((-16.8, -12.2), (-24.5, -8.7)), 6: ((-24.5, -8.7), (-28, -8.7)), 7: ((-28, -8.7), (-28, -3.2)), 8: ((-28, -3.2), (-28, 2.4)), 9: ((-28, 2.4), (-25, 2.4)), 10: ((-25, 2.4), (-25, 12.2)), 11: ((-25, 12.2), (-25, 21.9)), 12: ((-25, 21.9), (-32.2, 21.9)), 13: ((-32.2, 21.9), (-39.4, 21.9)), 14: ((-39.4, 21.9), (-39.4, 33.4)),
         15: ((12.5, -47.3), (1.7, -47.3)), 16: ((1.7, -47.3), (-9.1, -47.3)), 17: ((12.5, -47.3), (12.5, -38.8)), 18: ((12.5, -38.8), (12.5, -30.5)), 19: ((12.5, -30.5), (12.5, -22)), 20: ((12.5, -22), (12.5, -15.8)), 21: ((12.5, -15.8), (22.4, -10)), 22: ((22.4, -10), (22.4, 2.1)), 23: ((22.4, 2.1), (22.4, 14.2))}
FIXED = [((22.4, 14.2), (22.4, 26.8)), ((22.4, 26.8), (15.8, 33.4)), ((15.8, 33.4), (1.5, 33.4)), ((1.5, 33.4), (-12.2, 33.4)), ((-12.2, 33.4), (-25.8, 33.4)), ((-25.8, 33.4), (-39.4, 33.4))]
POLES = [(-9.1, -47.3), (-9.1, -38.9), (-9.1, -30.5), (-9.1, -22.1), (-9.1, -15.8), (-16.8, -12.2), (-24.5, -8.7), (-28, -8.7), (-28, -3.2), (-28, 2.4), (-25, 2.4), (-25, 12.2), (1.7, -47.3), (12.5, -47.3), (12.5, -38.8)]
STANDS = [(-32.2, 21.9), (-39.4, 21.9), (-39.4, 33.4), (-25.8, 33.4), (-12.2, 33.4), (1.5, 33.4), (15.8, 33.4), (22.4, 26.8), (22.4, 14.2), (22.4, 2.1), (22.4, -10), (12.5, -15.8), (12.5, -22), (12.5, -30.5), (-25, 21.9)]
TANKS = {2: (-3.2, -27.8, 24.9), 0: (-3.2, -39.4, 22.2), 1: (6.3, -33.6, 26.6)}
BURNS = [(-2, 3.6, 16, 13), (-3, -38, 12, 11), (-22, -4, 14, 9), (7, -11, 15, 8), (3, 18, 17, 10), (-12, 10, 16, 9), (-9, -33, 6, 8)]
ground_z = lambda x, y: 12. if y < -21.9 else 12 + 3.2 * (y + 21.9) / 6.1 if y < -15.9 else 15.2          # how high the roof lies there
corner = lambda i, r, z: (MID[0] + r * math.cos(math.radians(30 * i)), MID[1] + r * math.sin(math.radians(30 * i)), z)

def blocks_(top=13.4):
    """Sandy blocks, darker below the ledge, washed pale at the foot"""
    coat = masonry(SANDY, 2.3, 4.8, top, 4, .26, 1.16, .5, .35)
    def paint(c): coat(c); c.col = c.col * (1 - .3 * step(top - 2.2, top, c.z))[:, None]; row = band(top - .95, top - .15, c.z, .06) * upright(c); c.lay(row * (ridges(c.t, 2.2) > .42), rgb(190, 178, 150)); c.lay(row * (ridges(c.t, 2.2) <= .42), rgb(58, 52, 44)); c.lay(.4 * step(4.5, .5, c.z + 2.6 * (cloud(c.P, .3, 5, 2) - .5)) * upright(c), rgb(188, 178, 158))
    return paint
def pane_(c, u, v, wide, high, n=1, seed=2):
    """Blue glass that the sky lies in, in white bars. u along it, v up it"""
    k = np.floor(u / wide * n); p = np.abs(u / wide * n - np.round(u / wide * n)) * wide / n; e = np.minimum(p, np.minimum(v, high - v) * 1.3); sky = np.clip(v / high + .5 * (cloud(np.c_[u * .12, v * .2, u * 0 + seed], 1., 5, 2) - .5) + .25 * (chances(seed, k, k * 0) - .5), 0, 1); c.lay(c.all, mix(*SKY_, sky), .35); c.lay(step(.42, .28, e), rgb(206, 204, 198), .7); c.lies -= step(.28, .42, e)
def green_roof(c):
    """Ribs that run from the middle to the eaves, old green paint, pale where it has weathered off"""
    dx, dy = c.P[:, 0] - MID[0], c.P[:, 1] - MID[1]; a, q = np.arctan2(dy, dx), np.hypot(dx, dy); u = a / (2 * np.pi) * 84; ring = q / 3.1; c.lay(c.all, DARKGREEN, .7); c.col = c.col * (1 + .3 * (chances(4, np.floor(u), np.floor(ring)) - .5))[:, None]; c.col = c.col * (1.2 - .62 * step(.3, .0, np.minimum(u % 1, 1 - u % 1)) * step(2.5, 6, q))[:, None]; c.col = c.col * (1 - .22 * step(.12, .04, np.minimum(ring % 1, 1 - ring % 1)))[:, None]
    wild = cloud(c.P, .24, 6, 4); n = .38 * (wild - .5) + .47 + .34 * step(9.5, 3.5, q) + .27 * step(17, 20.2, q); c.lay(.8 * step(.60, .70, n), rgb(164, 162, 154)); c.lay(.5 * step(.52, .66, cloud(c.P, .5, 9, 2)) * step(.56, .64, n), rgb(204, 198, 190)); c.lies -= 1          # dark green in winter too: on a slope the drawing lays snow in patches with hard edges, a net of camouflage
def terrace(c):
    """The roof of the low house: one calm field of grey-brown felt, darker below the eaves of the dome and at the foot of the parapet, so that the dome is the only green thing. In front of it panes of glass with a beam of concrete across. In winter only a thin drift lies along its edge"""
    x, y = c.x, c.y; c.lay(c.all, rgb(112, 103, 92), .9); blotch(c, 1.07, .90, .05, 7); blotch(c, 1.05, .94, .2, 9); joints(c, (11.4, y, 3.2), dark=.10, wide=.22); q = np.hypot(x - MID[0], y - MID[1]); c.col = c.col * (1 - .40 * step(25, 17.5, q + 2.4 * (cloud(c.P, .16, 4, 2) - .5)))[:, None]
    glass_ = y < 10.6; v = (y + 15.8) / 7.4; inner = glass_ * (np.abs(y + 3.2) > 2.6); u = (x + 28) % 8.4; w = np.where(y > -.6, y + .6, y + 16) % 8.2; g = copy_of(c); pane_(g, u, w, 8.4, 8.2); c.col = np.where(inner[:, None] > 0, g.col, c.col); beam_ = glass_ * (np.abs(y + 3.2) <= 2.6); c.lay(beam_, rgb(146, 140, 127)); c.col = c.col * (1 - .35 * glass_ * step(.3, .12, np.abs(np.abs(y + 3.2) - 2.6)) - .2 * beam_ * step(.3, .15, np.abs(y + 3.2)))[:, None]
    c.lay(.5 * step(2.6, .3, c.edge + 1.2 * (cloud(c.P, .4, 6, 2) - .5)), rgb(66, 61, 53)); c.lies -= np.maximum(inner, .3 + .7 * step(.7, 1.9, c.edge + 1.4 * (cloud(c.P, .25, 12, 2) - .5)))
def copy_of(c):
    g = object.__new__(type(c)); g.__dict__ = {k: v.copy() if isinstance(v, np.ndarray) else v for k, v in c.__dict__.items()}; return g
def block_floor(c): masonry(SANDY * .86, 4.2, 5.4, None, 7, .3, 1)(c); c.lay(.5 * step(.54, .7, cloud(c.P, .13, 5, 3)), rgb(122, 108, 84)); c.lay(.5 * step(1.6, .2, c.edge), rgb(88, 78, 62))

def ring_piece(b, a, e, r0, z0, r1, z1, paint, thick=.3, **k):
    """A piece of a ring with twelve sides between the corners a and e: each side one plane, seen from both sides"""
    for i in range(a, e):
        P = np.array([corner(i, r0, z0), corner(i + 1, r0, z0), corner(i + 1, r1, z1), corner(i, r1, z1)]); n = unit(np.cross(P[1] - P[0], P[3] - P[0])); m = P.mean(0) - V(*MID, 0); n = n if n @ V(m[0], m[1], .2 if abs(n[2]) < .9 else 5) > 0 else -n; x = unit(P[1] - P[0]); y = np.cross(n, x); y = y if y[2] > 0 or abs(y[2]) < .2 else -y; M = put((P[0] + P[1]) / 2, np.stack([x, y, np.cross(x, y)], 1)); q = (P - M[:3, 3]) @ M[:3, :3]; front_ = np.cross(x, y) @ n > 0; b.add([panel(np.eye(4), q[:, :2], (), not front_)], paint, M, **k); thick and b.add([panel(put((0, 0, -thick * (1 if front_ else -1))), q[:, :2], (), front_)], DARK * 1.6, M, fine=.3)

def lab(state):
    gone = state != 'whole'; b = site(Works(masonry(SANDY), state, 1024, BURNS if gone else []), ['ubrsrchlb'] if not gone else ['ubrsrchlb_a1d'], ('GIRDER00', 'DEBRIS01')); b.look |= dict(dusty=.25); b.grime = .7; breaks(2.3, 4.8, SANDY); dark = rgb(40, 37, 35); steel_ = dark_steel(rgb(112, 112, 108), .3)
    def part(name): b.on(name if gone else 'body')
    # The house and its lower wing: walls under a ledge with painted brackets, small barred windows in groups
    main = [tuple(p) for p in inset(np.c_[flatly(MAIN), np.zeros(len(MAIN))], up_, 1.3, False)[:, :2]]; low = (WING[0] + 1.3, WING[1] - 1.3, WING[2] + 1.3, WING[3] + 2); bars_ = lambda w, h, s: lights(w, h, 2 if w > 3 else 1, 1, post=.35, stone=rgb(88, 78, 66), glass_=rgb(104, 72, 92), seed=s); W = lambda side, at, w: opening(side, at, w, 6.8, 9.1, 0, .6, bars_(w, 2.3, int(at) % 4), .3)
    rows = {0: (4, 9.5, 13.5, 27), 1: (4.5,), 2: (5, 9.5, 17, 25, 29.5, 41, 46, 50), 3: (5,), 4: (4, 9.), 5: (5, 12.5), 7: (5,), 9: (6, 11.)}; openings = [W(s, a, 4.4 if (i + s) % 3 == 0 else 2.4) for s, at in rows.items() for i, a in enumerate(at) if a + 2.6 < side_of(main, s)]; holes_w = [(-26.7, -3.2, 5, 4.)] if gone else []; coat = blocks_()
    b.bites = list(holes_w); house(b, main, (-2, 13.4), 1.2, openings, holes_w, coat, masonry(SANDY * .5)); wing_open = [W(0, a, w) for a, w in ((5.5, 4.4), (11, 2.4), (15, 2.4))] + [W(1, a, w) for a, w in ((3.5, 2.4), (11, 4.4), (17, 2.4), (21.5, 2.4))] + ([W(3, a, w) for a, w in ((8, 2.4), (12, 2.4), (22, 4.4), (27, 2.4))] if not gone else []); b.bites = wb = [(low[0], -36, 8.5, 2.6)] if gone else []; house(b, rect(*low), (-2, 10.6), 1.2, wing_open, wb, blocks_(10.6), masonry(SANDY * .5))
    ledge = cast_wall(rgb(158, 149, 130), 99, 7, None, 4, 1.1)
    for q, z in ((MAIN, 13.4), (rect(*WING), 10.4)): b.stack(q, [(z, .6), (z + .5, 0), (z + 1.8, 0)] if z > 12 else [(z, .6), (z + .5, 0), (z + 1.5, 0)], ledge, w=.15, fine=.7)
    # Floors: where it blows up a piece of each is a part of its own
    hole_m, hole_w = ragged(-21.4, -3.6, (4.6, 4.4), 4, 13), ragged(-2.6, -36, (5.2, 9.2), 6, 15); b.add([panel(put((0, 0, 15.25)), inset(np.c_[flatly(MAIN), np.zeros(len(MAIN))], up_, .3, False)[:, :2], [hole_m, hall_(17.2)] if gone else [])], terrace, fine=1.1); b.add([panel(put((0, 0, 12.)), rect(WING[0] + .3, WING[1] - .3, WING[2] + .3, -21.9), [hole_w] if gone else [])], block_floor)
    flight(b, (1.7, -22, 12), (1.7, -15.7, 15.3), 21, 6, cast_wall(rgb(150, 142, 124), 99, 7)); shaft_(b, 9.7, -29.3, 12)
    if gone:
        part('CONC01'); b.add([panel(put((0, 0, 15.25)), hole_m), rim(put((0, 0, 15.25)), hole_m, .9)], terrace); part('CONC02'); b.add([panel(put((0, 0, 12)), hole_w), rim(put((0, 0, 12)), hole_w, .9)], block_floor)
        for name, x, (y0, y1), (z0, z1), s in (('CONC03', -26.75, (-8, -3.4), (3, 13.3), 3), ('CONC04', -26.75, (-3.4, 1), (3.6, 13.3), 4), ('CONC00', low[0] - .05, (-43.6, -28.4), (2.4, 10.4), 5)): part(name); M = put((x, (y0 + y1) / 2, z0), np.stack([V(0, -1., 0), V(0, 0, 1.), V(-1., 0, 0)], 1)); w = (y1 - y0) / 2; g = np.random.default_rng(s); q = [(-w, 0), (-w * .3, .7), (w * .4, -.3), (w, .5), (w + .4, (z1 - z0) * .5), (w, z1 - z0), (-w, z1 - z0), (-w - .4, (z1 - z0) * .45)]; b.add([panel(M, q), rim(M, q, 1.1), panel(M @ put((0, 0, -1.1)), q, (), True)], coat)
        b.on('body'); b.floor([tuple(p) for p in inset(np.c_[flatly(MAIN), np.zeros(len(MAIN))], up_, 2.6, False)[:, :2]], 9, dark, fine=.3); b.floor(rect(low[0] + 1.3, low[1] - 1.3, low[2] + 1.3, -20), 3, dark, fine=.3)
    # The parapet: plates of blocks with a pale coping between posts
    def plate_(p, q):
        a, e = V(*p), V(*q); d = unit(e - a); z0, z1 = ground_z(*a) + .1, ground_z(*e) + .1; F = along((*(a + d * .25), z0), (*(e - d * .25), z1)); long = math.dist((*a, z0), (*e, z1)) - .5; box_(b, (0, long), (-.28, .28), (0, 2.1), coat_p, at=[F], fine=1.1); box_(b, (0, long), (-.42, .42), (2.1, 2.4), ledge, at=[F], fine=.8)
    coat_p = masonry(SANDY * .96, 1.1, 2.6, None, 6, .24, 1.16, worn=.3)
    for i, (p, q) in RAILS.items(): part(f'RAIL{i:02}'); plate_(p, q)
    b.on('body'); [plate_(p, q) for p, q in FIXED]
    for i, p in enumerate(POLES): part(f'POLE{i:02}'); box_(b, (p[0] - .42, p[0] + .42), (p[1] - .42, p[1] + .42), (ground_z(*p) - .5, ground_z(*p) + 2.75), ledge, fine=1.2)
    b.on('body'); box_(b, (-.42, .42), (-.42, .42), (-.5, 2.75), ledge, at=[put((*p, ground_z(*p))) for p in STANDS], fine=1.2)
    # Four machine boxes at the walls
    for i, (x, y, t) in enumerate(((-10.7, -27.1, 90), (14.6, -27.1, 90), (-1, 35.1, 0), (-22.4, 33.4, 0))): part(f'ELECBOX{i:02}'); cabinet(b, x, y, t)
    b.on('body')
    # The tanks on the lower wing and their pipes
    zinc = pale_steel(rgb(168, 170, 168), .35, long=3.2)
    for i, (x, y, top) in TANKS.items(): part(f'TANK{i:02}'); tank_(b, x, y, top)
    for i, (a, e) in enumerate([((-3, -24.6, 15.9), (-3, -9.5, 18.6)), ((-3, -24.6, 13.1), (-3, -8.5, 16.6)), ((-3.2, -36, 18.1), (-3.2, -31, 18.1)), ((-3.2, -36, 15.1), (-3.2, -31, 15.1)), ((-.8, -29.4, 21.4), (3.8, -32, 21.4)), ((-.8, -29.4, 16.3), (3.8, -32, 16.3)), ((-.8, -37.8, 13.6), (3.6, -35, 13.6))]): part(f'TUBE{i:02}'); b.pipe([a, (a[0], (a[1] * 1.6 + e[1]) / 2.6, a[2] if i != 0 else 19.9), e] if i < 2 else [a, e], .55, zinc, 7)
    b.on('body')
    # The round hall: windows below, a ring, slanting windows, the roof
    def glass_row(wide, high, n): return lambda c: pane_(c, c.a + wide / 2, c.b, wide, high, n)
    def band_(c): cast_wall(rgb(186, 178, 160), 99, 99, None, 5, 1.1)(c); c.col = c.col * (1 - .3 * band(.9, 1.15, c.b, .05))[:, None]
    for i, (a, e) in LOWER.items(): part(f'GLASS{i:02}'); ring_piece(b, a, e, 17.4, 15.3, 17.4, 20.5, glass_row(9., 5.2, 2))
    for i, (a, e) in SOFFIT.items(): part(f'LOWRING{i:02}'); ring_piece(b, a, e, 18.1, 20.4, 18.7, 22.6, band_, .3); ring_piece(b, a, e, 17.2, 20.4, 18.1, 20.41, rgb(120, 112, 98), 0)
    for i, (a, e) in UPPER.items(): part(f'GLASS{i:02}'); ring_piece(b, a, e, 18.7, 22.6, 19.9, 27., glass_row(10., 4.6, 5))
    for i, (a, e) in ROOF.items():
        part(f'ROOF{i:02}')
        for k in range(a, e): P = np.array([corner(k, 21.5, 27.1), corner(k + 1, 21.5, 27.1), corner(k + 1, 1.2, 31.6), corner(k, 1.2, 31.6)]); n = unit(np.cross(P[1] - P[0], P[3] - P[0])); x = unit(P[1] - P[0]); M = put(P[0], np.stack([x, np.cross(n, x), n], 1)); q = (P - P[0]) @ M[:3, :2]; b.add([panel(M, q)], green_roof, fine=1.2); b.add([panel(M @ put((0, 0, -.5)), q, (), True)], DARK * 1.8, fine=.3)
        bars(b, [(corner(k, 21.5, 27.25), corner(k, 1.4, 31.75)) for k in range(a, e)], .42, sheet_metal(DARKGREEN * 1.25, .2)); ring_piece(b, a, e, 21.55, 26.5, 21.55, 27.2, sheet_metal(rgb(132, 128, 116), .2), 0)
    part('TOP00'); b.round([(31.2, 2.1), (32, 2.), (32.2, 1.5), (34.3, 1.15), (34.6, 1.5), (35, 1.3), (35, 0)], put((*MID, 0), UP), sheet_metal(rgb(150, 146, 134), .25), 12, w=.12)
    for i, (x, y, top) in enumerate(((1.5, 7.7, 39.2), (.55, 12.1, 48.6), (-3.2, 10.5, 42.6))): part(f'ANT{i:02}'); b.tube([(x, y, 30.6), (x, y, (30.6 + top) / 2), (x, y, top)], [.26, .2, .1], steel_, 6)
    b.on('SPINNER'); b.box((-3.5, -2.75), (9., 12.), (38.2, 38.95), pale_steel(rgb(190, 188, 180), .1), w=.12, fine=1.5); b.round([(37.7, .4), (38.3, .4), (38.3, 0)], put((-3.12, 10.5, 0), UP), steel_, 8, w=.05); b.on('body')
    if not gone:                                                         # who holds it
        def colour(c): army(c); c.col = c.col * 1.25; c.lies -= .6
        b.on('HOUSECOLOR00'); first = len(b.pieces); ring_piece(b, 0, 12, 21.75, 25.7, 21.75, 27.2, colour, 0)
        for x, y, top in TANKS.values(): z = top - 3.9; b.round([(z, 4.32), (z + 1.3, 4.32)], put((x, y, 0), UP), colour, 16, w=0)
        for p in b.pieces[first:]:
            R_ = p.places[0][:3, :3]
            for sh in p.sheets: sh.normal = unit(np.asarray(sh.normal, float) @ R_.T + V(0, 0, .6)) @ R_
        b.on('body')
    casts_lab(b, gone)
    if gone: wreckage(b, dark)
    return b
def hall_(r): return [corner(i, r, 0)[:2] for i in range(12)]
def shaft_(b, x, y, z):
    def skin(c): up = c.LN[:, 2] > .5; c.lay(c.all, rgb(112, 104, 90)); c.lay(up * step(.45, .6, c.edge), rgb(46, 44, 42)); c.lay(up * step(.45, .6, c.edge) * (ridges(c.a, 1.) > .6), rgb(126, 124, 118))
    b.box((x - 2.6, x + 2.6), (y - 2.6, y + 2.6), (z - .2, z + .7), skin, w=.12)
def cabinet(b, x, y, turn):
    """A machine box: two doors with slats, dark green, a pale lid with a fan"""
    def skin(c):
        c.lay(c.all, rgb(66, 88, 78), .6); blotch(c, 1.1, .84, .3, 5); up = c.LN[:, 2] > .6; u = np.abs(np.abs(c.a) - 2.3); fr = np.abs(c.LN[:, 1]) > .6; c.col = c.col * (1 - .5 * fr * step(.16, .06, np.abs(c.a)))[:, None]; c.lay(fr * (u < 1.5) * (c.c > .4) * (c.c < 2.4) * (ridges(c.c, .7) < .5) * .8, DARK); c.lay(fr * (np.maximum(np.abs(c.a + 2.3) / .8, np.abs(c.c + .6) / .6) < 1), rgb(206, 198, 176)); c.lay(up * (np.maximum(np.abs(c.a + 2.2) / 1.9, np.abs(c.b) / 1.6) < 1), rgb(176, 180, 176)); q = np.hypot(c.a - 2.3, c.b); c.lay(up * step(1.6, 1.5, q), DARK); c.lay(up * step(1.4, 1.3, q) * (np.sin(np.arctan2(c.b, c.a - 2.3) * 5) > .2), IRON * .9); c.lay(.5 * step(.54, .7, cloud(c.P, .4, 7, 3)), rgb(146, 142, 126))
    M = put((x, y, 0), about('z', turn)); b.box((-4.6, 4.6), (-1.95, 1.95), (-1, 6.7), skin, at=[M], w=.25, fine=1.2); b.box((-4.9, 4.9), (-2.2, 2.2), (-1, .5), CEMENT * .8, at=[M], w=.15, fine=.5)
def tank_(b, x, y, top):
    """A tank on a foot of blocks: pale steel, a girdle of dark ribs, a low cone"""
    def skin(c):
        h = c.a; t = np.arctan2(c.c, c.b) * 4.2; c.t, c.s = t, h; c.lay(c.all, rgb(188, 190, 188), .5); blotch(c, 1.08, .88, .3, 4); joints(c, (3.3, t, 0), dark=.35, wide=.14); low = h < 15.7; row = np.floor(h / 1.25); c.lay(low, SANDY * .95); c.col = np.where(low[:, None], c.col * (1 + .3 * (chances(4, np.floor(t / 2.4 + .5 * (row % 2)), row) - .5) - .25 * step(.16, .06, np.abs(h / 1.25 - np.round(h / 1.25)) * 1.25))[:, None], c.col)
        g = band(top - 6.8, top - 4., h, .05); c.lay(g, DARKGREEN * 1.2); c.col = c.col * (1 - g * .4 * (ridges(t, 1.5) < .4))[:, None]; c.lay(.55 * step(.55, .7, cloud(c.P * V(1, 1, .4), .35, 8, 3)) * (h > 15.7), rgb(116, 88, 68)); c.col = c.col * (1 - .4 * band(15.5, 15.9, h, .05) - .4 * band(top - 2.5, top - 2.2, h, .05))[:, None]
    b.round([(11.5, 4.3), (15.7, 4.3), (15.7, 4.05), (top - 2.5, 4.05), (top - 2.5, 4.4), (top - 2.1, 4.4), (top - .4, 1.1), (top + .3, .8), (top + .3, 0)], put((x, y, 0), UP), skin, 16, w=.07, fine=1.2)
def casts_lab(b, gone):
    q = lambda p, d: inset(np.c_[flatly(p), np.zeros(len(p))], up_, d, False)[:, :2]; b.casts(q(MAIN, 1.5), (-1, 13.4)); b.casts(q(MAIN, .4), (13.6, 15 if gone else 17.2)) ; b.casts(rect(WING[0] + 1.5, WING[1] - 1.5, WING[2] + 1.5, -14), (-1, 10.4)); b.casts(rect(WING[0] + .4, WING[1] - .4, WING[2] + .4, -18), (10.6, 11.8 if gone else 14))
    if not gone: b.cast.append(solid([np.array([corner(i, r, z) for i in range(12)]) for r, z in ((17, 14), (17, 20.4), (19.5, 26.4))], 0)); b.cast.append(solid([np.array([corner(i, r, z) for i in range(12)]) for r, z in ((21, 26.5), (21, 27), (1.5, 31.4))], 0)); [casts_round(b, x, y, [(12, 4), (top - 2.2, 4), (top, .8)], 10) for x, y, top in TANKS.values()]
def wreckage(b, dark):
    """What is left of the round hall: a cage of bent ribs with torn sheets in it, round a burnt floor full of pieces"""
    g = np.random.default_rng(6); rib = dark_steel(rgb(58, 54, 52), .8); ends = []
    for i in range(12):
        high = 25.5 if i in (4, 5, 6, 7) else g.uniform(18.5, 24); tip = g.uniform(-3, 4.5); p = [corner(i, 16.8, 15), corner(i, 17.4, 15 + (high - 15) * .55), (*corner(i + g.uniform(-.25, .25), 17.5 - tip, 0)[:2], high)]; b.tube(p, .55, rib, 5, fine=.7)
        if i % 3 != 1: a, e = corner(i, 17.2, 15.2), corner(i + 1, 17.2, 15.2); h = g.uniform(3.4, 8.2); t = g.uniform(-2.5, 3.5); P = [V(*a), V(*e), V(*corner(i + .95, 17.2 - t, 15.2 + h * g.uniform(.5, 1))), V(*corner(i + .6, 17.2 - t * .8, 15.2 + h)), V(*corner(i + .3, 17.2 - t * .6, 15.2 + h * .7)), V(*corner(i + .04, 17.2 - t * .5, 15.2 + h * .9))]; x = unit(P[1] - P[0]); n = unit(np.cross(x, P[3] - P[0])); M = put(P[0], np.stack([x, np.cross(n, x), n], 1)); q = np.array([((p_ - P[0]) @ x, (p_ - P[0]) @ np.cross(n, x)) for p_ in P]); b.add([panel(M, q), panel(M @ put((0, 0, -.25)), q, (), True)], lambda c: (corrugated(rgb(86, 80, 76), 2.2)(c), np.subtract(c.lies, .5, out=c.lies)), fine=.9)
    bars(b, [(corner(i, 17.3, 20 + (i % 3)), corner(i + 1, 17.3, 20.6 + (i % 2))) for i in (3, 4, 5, 6, 7, 9, 11)], .5, rib); bars(b, [(corner(4, 16, 24), corner(9.4, 8, 16.5)), (corner(6, 16, 24), corner(1, 9, 16)), (corner(11, 16, 20), corner(3, 6, 15.6))], .7, rib)
    b.add([panel(put((0, 0, 15.3)), hall_(17.2))], lambda c: (concrete(rgb(84, 78, 70), (6, 6))(c)), fine=.8); rubble(b, (*(MID + (1, 2)), 15.2), (11, 10), 3.6, rgb(150, 140, 120), 18, 4, burnt=.4); rubble(b, (-22, -4, 9), (5, 5), 4.4, SANDY, 10, 5); rubble(b, (-3, -36, 3), (5, 9), 6.5, SANDY, 14, 6); heaps(b, SANDY * .95, ((-31, -5, 0), (5, 7), 2.6, 9), ((-12, -36, 0), (5, 9), 3, 10)); strewn(b, [(-28, -15), (12, -47), (22, -10), (22, 33), (-39, 33)], 30, 12, (SANDY * .9, DARKGREEN, rgb(150, 156, 176)), 5, (.8, 2.2))
    for x, y, r in ((6.3, -33.6, 4.2), (-3.2, -28, 4.)): shell(b, (x, y, 11.6), [(0, r), (4.1, r)], .4, masonry(SANDY * .9, 1.25, 2.4), dark, lambda a, x=x: 1.2 + 2. * np.clip(np.sin(a * 2 + x), 0, 1) + .8 * np.sin(a * 7), 20, SANDY * .7)
    b.bent([(-2, -28, 13), (6, -34, 13), (-21, -4, 15), (-5, -43, 11.6), (9, 14, 16), (-12, 2, 16)], 4, 5, 8)
KINDS = dict(ubrsrchlb=lab)
