# The hangar of the space port (cbbaikhang), where the rockets are put together: a white hall as large as a field, with a high white duct along its middle, a great sliding gate of pale mint sheet in front, half open, with dark inner doors behind it, a second one behind, low wings with rows of small windows on both long sides, a stair tower at each of their corners, machines on its brown roof.
# Hit, the roof is torn open in two places and a tower has lost its head; nearly lost, half of the roof has broken along its beams and hangs into the hall; lost, its walls stand open round a field of wreckage.
from houses.rockets_parts import *

LIME, ROOFING, PANE, MINT = rgb(238, 236, 222), rgb(106, 91, 78), (rgb(54, 62, 64), rgb(92, 104, 104), rgb(40, 46, 48), rgb(70, 82, 84)), rgb(206, 232, 222)
HALL, HIGH = (-75, 93, -70, 89.3), 58.8
FIRES = {'whole': [], 'damaged': [(40, 41, 62, 17), (2, -14, 68, 15), (69, -78, 42, 14), (42, 98, 34, 14), (-36, 91, 34, 14), (90, -8, 50, 13), (-82, -24, 20, 12), (-60, 30, 58, 13), (87, -89, 0, 14), (97, 31, 24, 9), (97, 8, 9, 7)],
         'ruin': [(36, 35, 60, 24), (44, -5, 52, 24), (-50, 51, 52, 22), (14, 56, 69, 15), (-27, -73, 32, 18), (-79, -19, 17, 15), (69, -78, 40, 15), (90, 60, 40, 17), (42, 98, 32, 16), (-40, -30, 58, 17), (90, -60, 20, 16), (99, 30, 20, 13), (99, 12, 8, 9)], 'rubble': [(20, 10, 8, 30), (-30, 40, 8, 26), (60, -40, 8, 22), (-40, -40, 6, 20), (70, 60, 10, 20), (-27, -80, 20, 16), (40, 98, 20, 16), (93, 50, 20, 16), (-75, -50, 40, 17)]}

SOOTED, BURNT = [0.], [()]                                               # how black it is from the smoke; where the fires were
def smoked(c, veil=.14):
    """Smoke over a house that has burnt: few fields, as wide as a gate, soft, where the fires were, and one and the same over walls, copings and roofs, so that no clean line runs between them"""
    much = SOOTED[0]
    if not much: return
    heat = np.zeros(len(c.x))
    for x, y, z, r in BURNT[0]: heat = np.maximum(heat, np.exp(-(((c.x - x) ** 2 + (c.y - y) ** 2 + ((c.z - z) * np.where(c.z > z, .7, 1.2)) ** 2) / (1.25 * r) ** 2)))
    n = .74 * cloud(c.P * V(1, 1, .8), .034, 61, 2) + .26 * cloud(c.P, .10, 62, 2); k = step(.47, .86, n + .46 * heat + .03 * much); grey = c.col @ V(.3, .59, .11); c.col = mix(c.col, grey[:, None] * V(1.01, 1., .94), .5 * much) * (1 - veil * much); blotch(c, 1.03, .84, .07, 66, .8); c.lay(.88 * k, toolbox.SOOT * 1.25); c.lies -= (.35 + k) * much
def coping(seed):
    """The edge of a roof. Hit, it is as dirty as what it runs round: pale, it drew the outline of the whole wreck, most of all by night"""
    coat = lime(None, seed, 1)
    return lambda c: (coat(c), np.multiply(c.col, 1 - .40 * SOOTED[0], out=c.col), np.subtract(c.lies, 1.6 * SOOTED[0], out=c.lies))
def lime(top=None, seed=4, gain=1.08, stain=.6, course=9.8):
    """White walls of great plates: what each winter has washed down them, green and brown, the joint of each plate"""
    def paint(c):
        runs = 1 - .75 * (SOOTED[0] > 0)                                  # where smoke lies on it the runs of water would make a cow's hide with it
        i, j = np.floor(c.t / 14), np.floor(c.z / course); c.lay(c.all, LIME, .92); c.col = c.col * (1 + .08 * (chances(seed, i, j) - .5))[:, None]; blotch(c, 1.06, .86, .035, seed); run = cloud(np.c_[c.t * .32, c.z * .03, c.t * 0 + seed], 1., seed + 1, 4); c.lay(.34 * runs * step(.48, .68, run), rgb(176, 171, 156)); c.lay(.20 * runs * step(.56, .7, cloud(np.c_[c.t * .8, c.z * .05, c.t * 0 + 9], 1., seed + 2, 3)), rgb(128, 116, 98)); c.lay(.4 * step(.60, .74, cloud(c.P, .07, seed + 5, 3)), rgb(150, 142, 110)); joints(c, (course, c.z, 0), (14, c.t, 0), dark=.2, wide=.22)
        if top is not None: streaks(c, top, stain * runs, rgb(112, 104, 92), 12, seed)
        c.lay(.55 * step(8, 1, c.z + 5 * (cloud(c.P, .15, seed + 3, 3) - .5)) * upright(c), rgb(124, 116, 104)); c.col = c.col * (1 + (gain - 1) * upright(c))[:, None]; smoked(c)
    return paint
def storey_wall(top, seed, ledge=8.4):
    """That of the wings: a dark ledge above the ground floor"""
    coat = lime(top, seed, 1.1, .5)
    def paint(c): coat(c); c.col = c.col * (1 - .38 * band(ledge, ledge + 1.1, c.z, .1) + .1 * band(ledge + 1.1, ledge + 1.7, c.z, .1))[:, None]
    return paint
def roofing(seed=5, along='x'):
    """Dark brown felt in wide strips, and dark in winter too: people know the hall by it from above, between its light copings. Only a thin drift lies along those. Hit, smoke has lain on it in large soft fields"""
    coat = felt(ROOFING, seed, 12, along, .5, worn=.4)
    def paint(c):
        coat(c); p, q = (c.y, c.x) if along == 'x' else (c.x, c.y)
        for gap, way, at in ((38, p, 7), (57, q, 4)): d = (way - at + gap / 2) % gap - gap / 2; c.col = c.col * (1 - .30 * np.exp(-(d / .5) ** 2) + .16 * np.exp(-((d - 1.5) / .6) ** 2))[:, None]
        smoked(c, .26)
        c.lies -= .25 + .75 * step(.7, 2.1, c.edge + 1.5 * (cloud(c.P, .25, seed + 23, 2) - .5))
    return paint
ROWS = [(10.8, 14.8), (16.6, 20.6), (22.4, 26.4), (28.2, 32.2)]
def wing(b, q, top, rows, bays, bites=(), holes=(), seed=1, over=.5, wall=None, skip=lambda s, i, j: False, skirt=1.4, panes=PANE, **k):
    plan = rect(*q); b.bites = list(bites); coat = wall or storey_wall(top, seed); openings = []; pl = flatly(plan); far = lambda s, m: any(math.hypot(*(pl[s] + unit(pl[(s + 1) % 4] - pl[s]) * m - bt[:2])) < bt[2] * 1.3 + 4 for bt in bites)
    for s in range(4):
        for j, (lo, hi) in enumerate(rows) if bays[s] else (): openings += front(b, plan, s, [m for i, m in enumerate(spread(side_of(plan, s), bays[s], 4)) if not skip(s, i, j) and not far(s, m)], 4.8, lo, hi, lit=lambda i: (), deep=.7, frame=0 if b.hurt else .45, cols=2, rows=1, post=.5, stone=rgb(122, 124, 120), tones=panes, seed=seed + j)
    house(b, plan, (-2, top - .2 - skirt), 1.2, openings, bites, coat, masonry(LIME * .5, 5, 9), fine=.72); b.roof(EDGE_(q, over), top - 1.2, 2., 1.2, skirt, bites, holes, roofing(seed + 3, 'x'), coping(seed + 7)); b.casts(EDGE_(q, -.1), (-1, top - .5 - (0 if not holes else 3)))
    if bites or holes: inside_of(b, plan, [r[0] - 1.4 for r in rows[1:]][::2] if bites else (top - 9,), bites)
def tower(b, q, top=44.3, hit=False, seed=2):
    """A stair tower: blind walls, a slab on it"""
    plan = rect(*q); b.bites = bites = [(q[1], q[2], 14, 27)] if hit else []; house(b, plan, (-2, top - 1.6), 1.2, [], bites, lime(top, seed, 1.08), masonry(LIME * .5, 5, 9)); b.roof(EDGE_(q, .7), top - 1, 1.6, 1., 1.6, bites, (), coping(seed + 3), coping(seed + 5)); b.casts(EDGE_(q, 0), (-1, top - .6)); hit and inside_of(b, plan, (20, 32), bites)
def torn_field(x0, x1, y0, y1, seed=1):
    """The outline of what is gone of a roof that broke along its beams: nearly straight sides, ragged like paper"""
    g = np.random.default_rng(seed); q = flatly(rect(x0, x1, y0, y1)); out = []
    for a, e in zip(q, np.roll(q, -1, 0)): n = max(3, round(np.linalg.norm(e - a) / 6)); o = unit(V(a[1] - e[1], e[0] - a[0])); out += [a + (e - a) * (t + .3 * g.uniform(-.5, .5) / n) + o * g.uniform(-1.6, 3.4) for t in np.arange(n) / n]
    return np.array(out)
def machine(b, x, y, z, size, turn=0, colour=rgb(104, 104, 104), fans=2):
    """An air machine: a box with slats, fans under its lid, a pipe"""
    w, d, h = V(*size) / (2, 2, 1); M = put((x, y, z), about('z', turn)); coat = sheet_metal(colour, .35); n = max(1, fans)
    def skin(c):
        coat(c); up = c.LN[:, 2] > .6; u = ((c.a + w) / (2 * w) * n) % 1 - .5; r = np.hypot(u * 2 * w / n, c.b); k = min(w / n, d) * .78; c.lay(up * step(k, k - .2, r), DARK * .8); c.lay(up * step(k - .3, k - .5, r) * (np.abs(np.sin(np.arctan2(c.b, u * 2 * w / n) * 2.5)) > .55), IRON * .9); c.lay(up * step(k * .3, k * .22, r), IRON * 1.1); side = ~up * (np.abs(c.LN[:, 2]) < .5); c.lay(side * step(.4, .7, np.minimum(c.edge, h)) * (ridges(c.c, 1.2) < .55) * .8, DARK)
    b.box((-w, w), (-d, d), (-.4, h), skin, at=[M], w=.2); b.cast.append([type(s)(move(M, s.at), s.normal @ M[:3, :3].T, s.flat, s.tri) for s in solid([rect_(-w, w, -d, d, k) for k in (-.4, h - .2)], 0)])
rect_ = lambda x0, x1, y0, y1, z: [(x, y, z) for x, y in rect(x0, x1, y0, y1)]
def air_duct(b, a, e, z, r=2.3):
    """A round bright duct that lies on the roof in clamps and goes down through it"""
    zinc = pale_steel(rgb(184, 188, 194) * (1 - .45 * SOOTED[0]), .2 + .5 * SOOTED[0], long=99); zinc = unsnowed(zinc, 1.) if SOOTED[0] else zinc; d = unit(V(*e) - V(*a)); b.pipe([(*a, z - 1), (*a, z + r), (*e, z + r), (*e, z - 1)], r, around(zinc), 10, flanges=False); long = math.dist(a, e); b.share(lathe([(-.5, r), (-.5, r * 1.12), (.5, r * 1.12), (.5, r)], 10, .1), sheet_metal(rgb(128, 130, 134), .3), [along((*(V(*a) + d * t), z + r), (*(V(*a) + d * (t + 1)), z + r)) for t in np.linspace(5, long - 5, 4)], fine=.6); b.cast.append(cast_box((*a, z + r), (*e, z + r), r * 1.7))
def container(b, x, y, z, long, wide=6, high=7, turn=0):
    """Blue-green tanks in a frame, as they stand on the roofs of the wings"""
    def skin(c): u = c.a / long * 3; who = chances(3, np.floor(u + 1.5), u * 0); c.lay(c.all, rgb(62, 96, 92), .6); c.col = c.col * (.8 + .4 * who)[:, None]; c.lay(.5 * step(.46, .66, cloud(c.P, .25, 5, 3)), rgb(112, 92, 60)); d = np.abs(u + .5 - np.round(u + .5)) * long / 3; c.lay(step(.75, .6, d), rgb(44, 58, 62)); c.col = c.col * (.86 + .2 * ridges(c.a, 1.4))[:, None]
    b.box((-long / 2, long / 2), (-wide / 2, wide / 2), (-.3, high), skin, at=[put((x, y, z), about('z', turn))], w=.35); b.casts(rect(x - long / 2 + .2, x + long / 2 - .2, y - wide / 2 + .2, y + wide / 2 - .2), (z, z + high - .3))
def gate_sheet(c, wide=44., high=38.5):
    """The gate: one pale mint field, by which one knows the front from far. Fine lines across it where its plates meet, finer ones upright, a little rust at its foot, a small door in it"""
    u, v = c.b, c.c; i, j = np.floor(u / wide * 3), np.floor(v / high * 5); c.lay(c.all, MINT, .55); c.col = c.col * (1 + .05 * (chances(3, i, j) - .5))[:, None]; blotch(c, 1.04, .93, .05, 5)
    for d, much in ((np.abs(v / high * 5 - np.round(v / high * 5)) * high / 5, .30), (np.abs(u / wide * 3 - np.round(u / wide * 3)) * wide / 3, .15)): c.col = c.col * (1 - much * np.exp(-(d / .42) ** 2) - .06 * step(1.9, .5, d))[:, None]
    c.lay(.38 * step(.52, .70, cloud(c.P * V(1, 1, .3), .2, 8, 3)) * step(7, .5, v), rgb(150, 134, 112)); smoked(c, .1 if SOOTED[0] < .8 else .55); SOOTED[0] >= 1 and c.lay(.72 * step(.36, .56, cloud(c.P * V(1, 1, .6), .09, 71, 3)), toolbox.SOOT * 1.3); small = np.maximum(np.abs(u - wide * .83) / 2.2, np.abs(v - 4.6) / 4.4); c.col = c.col * (1 - .3 * band(.93, 1.04, small, .03))[:, None]; c.lies -= .9
def within(c):
    """What one sees in the open half of a gate: the inner doors, great plates of grey sheet, each of another grey, darker above, where no light comes. No snow"""
    u, v = c.y, c.z; i, j = np.floor(u / 9.7), np.floor((v - .4) / 9.7); c.lay(c.all, rgb(122, 114, 112) * (1 if not SOOTED[0] else .5), .9); c.col = c.col * (1 + .42 * (chances(5, i, j) - .5))[:, None]; blotch(c, 1.1, .82, .06, 5); joints(c, (9.7, u, 0), (9.7, v, .4), dark=.45, wide=.35); joints(c, (38.8, u, 0), dark=.6, wide=.7); c.lay(.5 * step(.48, .68, cloud(c.P * V(1, 1, .3), .14, 7, 3)), rgb(74, 62, 56)); c.col = c.col * (1 - .55 * step(20, 37, v))[:, None]; c.lies -= 1
def bay(b, x, s, y0, y1, high, deep):
    """What closes a gate `deep` behind its wall: inner doors and both cheeks. The opening itself is cut through the wall (deep=None): what an opening is filled with further in than the wall is thick lies behind its inner face, and is taken away as something that nobody sees"""
    back = x - s * deep; P = np.array([(back, y0, -1.6), (back, y1, -1.6), (back, y1, high + .4), (back, y0, high + .4)]); b.add([face(P[::s], V(s, 0, 0))], within, fine=.8); shady = lambda c: (c.lay(c.all, LIME * .42, .9), blotch(c, 1.1, .8, .09, 4), np.subtract(c.lies, 1, out=c.lies))
    for y, n in ((y0, 1), (y1, -1)): b.add([face(np.array([(x - s * 1.7, y, -1.6), (back, y, -1.6), (back, y, high + .4), (x - s * 1.7, y, high + .4)])[::s * n], V(0, n, 0))], shady, fine=.5)
    if b.hurt: dark = unsnowed(lambda c: c.lay(c.all, rgb(44, 40, 37))); b.add([face(P[::-s] - (s * .1, 0, 0), V(-s, 0, 0))], dark, fine=.3); b.add([face(np.array([(back, y0, high + .5), (back, y1, high + .5), (x - s * 1.7, y1, high + .5), (x - s * 1.7, y0, high + .5)])[::-s], up_)], dark, fine=.3)          # from within, through a hole in the roof

def hangar(state):
    b = site(Works(lime(), state, 1024, FIRES[state]), ['cbbaikhang', 'cbbaikhang_g'] if state == 'whole' else ['cbbaikhang_' + state[0].replace('r', 'e' if state == 'ruin' else 'r')], ('DEBRIS01', 'DEBRIS02', 'PLANE01', *[f'DAMAGE BITS{i:02}' for i in range(1, 20)], *[f'DB{i:02}' for i in range(1, 20)])); b.look |= dict(dusty=.2); b.points = dict(rubble=768).get(state, 1024); b.written = dict(ruin=(56, 50), rubble=(54, 48), damaged=(70, 62)).get(state, (82, 72)); b.keep = list(FORTS) if state == 'whole' else []; h, ruin, lost = b.hurt, b.ruin, b.down; SOOTED[0] = {'damaged': .7, 'ruin': 1., 'rubble': .9} .get(state, 0.); BURNT[0] = b.soot; b.fires, b.grime = [], 0.; b.look['bright'] *= {'damaged': 1.10, 'ruin': 1.25, 'rubble': 1.13}.get(state, 1.12); breaks(3, 7, LIME * (.9 if not h else .42)); white = coping(12)
    x0, x1, y0, y1 = HALL; zinc = pale_steel(rgb(168, 166, 160), .7, long=17)
    if lost: wrecked(b); outbuildings(b); return b
    # The hall
    plan = rect(*HALL); openings = [opening(1, 8.5 - y0, 97, -1.6, 39, 0, None), opening(3, y1 - 8.5, 97, -1.6, 39.6, 0, None)]; bay(b, x1, 1, -40, 57, 39, 9); bay(b, x0, -1, -40, 57, 39.6, 7); b.bites = bites = [] if not h else [(x1, y0, 16, 44), (x0, y1, 12, 46)] if not ruin else [(x1, y0, 21, 43), (x0, y1, 19, 42), (x1, 76, 12, 44), (-20, y0, 17, 40)]
    house(b, plan, (-2, HIGH - 2), 1.8, openings, bites, lime(HIGH), masonry(LIME * .38, 6, 12), fine=.72); parts = [(x0 - .3, -2.3), (19.2, x1 + .3)]; holes = ([], []) if not h else ([ragged(-56, 28, (12, 11), 3, 15)], [ragged(45, 64, (16, 12), 4, 16), ragged(66, -26, (9, 8), 6, 13)]) if not ruin else ([ragged(-48, 48, (17, 14), 3, 17), ragged(-40, -28, (10, 9), 5, 14)], [torn_field(26, 84, -50, 14, 4), ragged(62, 64, (12, 11), 7, 14)])
    for (a, e), hs in zip(parts, holes): b.roof(rect(a, e, y0 - .3, y1 + .3), HIGH - 1, 2.6, 1., 1.4, [(x, y, r) for x, y, r, _ in bites if a - 1 < x < e + 1], hs, roofing(6 if a < 0 else 9), white)
    if ruin: dark = unsnowed(lambda c: c.lay(c.all, rgb(42, 38, 35))); b.floor(rect(x0 + 2, -2.5, y0 + 2, y1 - 2), HIGH - 16, dark, fine=.25); b.floor(rect(19.4, x1 - 2, y0 + 2, y1 - 2), HIGH - 22, unsnowed(chunks(LIME * .46, 4)), fine=.4); b.add([face(np.array([(19.4, -36, .6), (19.4, 8, .6), (19.4, 8, HIGH - 1.1), (19.4, -36, HIGH - 1.1)]), V(1., 0, 0))], dark, fine=.3)          # on its map the hall stands against a cliff, whose rock would shine in the torn roof
    yard = unsnowed(slabs(rgb(112, 106, 98), (12, 12), (0, 8.5), 6, .8)); [b.box(x, (-39.9, 56.9), (-1.9, .3), yard, w=.1) for x in ((83.9, 93.2), (-75.2, -68.1))]
    # The high duct along the middle
    rx0, rx1, ry0, ry1, rt = -2.3, 19.2, -75.6, 94.6, 70.6
    for a, e, cut in [(ry0, ry1, [(rx0, -14, 9, 60)] if h else [])] if not ruin else [(ry0, -34, [(rx1, -34, 9, 58), (rx0, -34, 5, 61)]), (6, ry1, [(rx0, 6, 9, 57), (rx0, 62, 8, 61)])]: b.bites = cut; house(b, rect(rx0, rx1, a, e), (33.6, rt - 1.6), 1.4, [], cut, lime(rt, 8), masonry(LIME * .38, 6, 12), fine=.72); b.roof(rect(rx0 - .2, rx1 + .2, a - .2, e + .2), rt - 1, 2.2, 1., 1.4, [q_[:3] for q_ in cut], [ragged(9, 30, (5, 7), 4, 12)] if h and a < 20 < e else [], roofing(4, 'y'), white); b.casts(rect(rx0 + .3, rx1 - .3, a + .3, e - .3), (34, rt - .6))
    # What stands on the roof
    b.stack(rect(19, 46, 20, 44), [(HIGH - 1.5, 0), (62.9, 0)], lime(65, 9), w=.3, fine=.9); b.roof(rect(18.8, 46.3, 19.7, 44.3), 64.2, 1.8, 1., .8, (), (), roofing(7), white); b.casts(rect(19.5, 45.5, 20.5, 43.5), (HIGH - 2, 64.6))
    def panels(c): i, j = np.floor((c.x + 66) / 8.17), np.floor((c.y + 51) / 7.5); c.lay(c.all, rgb(128, 128, 126), .8); c.col = c.col * (1 + .34 * (chances(4, i, j) - .5))[:, None]; blotch(c, 1.08, .86, .12, 4); joints(c, (8.17, c.x, -66), (7.5, c.y, -51), dark=.5, wide=.3); c.col = c.col * (1 + .15 * upright(c))[:, None]; c.lies -= .8
    if not ruin: b.box((-66, -17.2), (-51, -36), (HIGH - 1.4, 62.9), panels, w=.3); b.casts(rect(-65.5, -17.6, -50.6, -36.4), (HIGH - 2, 62.5)); air_duct(b, (-51.5, 5.6), (-21.5, 5.6), HIGH - 1)
    air_duct(b, (-29.5, 38.6), (-4.5, 38.6), HIGH - 1); z = HIGH - 1; [machine(b, *q_) for q_ in ((-31.5, 61, z, (12, 4.6, 3.2), 90), (-24, 61, z, (11, 4.2, 2.6), 90), *(((56.3, -12.4, z, (17, 6, 3.4), 90), (56, -47.5, z, (13, 6, 3.8), 90), (37.5, -6, z, (9, 7, 2.2), 0, rgb(92, 92, 94), 1), (-48.5, -21, z, (7.6, 6, 2.4), 0, rgb(104, 106, 112), 1)) if not ruin else ()))]
    [hood_(b, *q_) for q_ in ((66.5, 71.5, z), (66.5, 54.5, z), (-55.5, 71.4, z))[:3 if not h else 1 if ruin else 2]]; cowls(b, [(80, 10, z), (80, 16, z), (-68, -8, z), (30, -58, z), (36, -58, z), (-20, -60, z), (-12, 78, z)][:7 if not h else 2 * (not ruin)], 1.1, 3.4)
    if ruin:                                                             # the plates of the roof hang from what is left of it, or lie on the heap in the hall; the piece of the high duct leans in its gap
        under = concrete(rgb(112, 106, 98), None)
        for i, (x, y, z_, u, w, rx, ry, rz) in enumerate(((35, -32, 45, 13, 15, 5, 38, 0), (76, -24, 47, 14, 17, -6, -34, 2), (50, 2, 46, 20, 11, -36, 6, 3), (54, -22, 39, 17, 15, 12, -9, 24), (-48, 48, 50, 12, 12, 30, 12, 20))): plate(b, rect(-u, u, -w, w), put((x, y, z_), turned(('x', rx), ('y', ry), ('z', rz))), 1.8, roofing(i + 3), [ragged(u * .2, -w * .1, (u * .3, w * .3), i, 12)] if i == 1 else (), [(u, w, w * .6), (-u, -w * .6, w * .4)], under, seed=i)
        L = put((8.4, -14, 52), turned(('x', 21), ('y', 9))); b.on('body', lean=L); b.walls(rect(-10.4, 10.4, -15, 15), (-12, 15), 1.4, paint=lime(None, 8), inside=masonry(LIME * .38, 6, 12), fine=.7); b.floor(rect(-10.4, 10.4, -15, 15), 14.4, roofing(4, 'y')); b.on('body'); b.cast.append([Sheet(move(L, s.at), s.normal @ L[:3, :3].T, s.flat, s.tri) for s in solid([rect_(-10, 10, -14.6, 14.6, k) for k in (-11, 14)], 0)])
    if h:
        b.floor(EDGE_(HALL, -3), HIGH - 8, unsnowed(lambda c: c.lay(c.all, rgb(38, 35, 33))), fine=.25) if not ruin else None; b.floor(rect(x0 + 7.2, x1 - 9.2, y0 + 2.5, y1 - 2.5), .6, unsnowed(concrete(rgb(66, 60, 54), (12, 12))), fine=.3)
        for (a, e), hs in zip(parts, holes):
            for k in hs: m, r = k.mean(0), np.ptp(k, axis=0) / 2; low = 2.4 if not ruin else 17; bars(b, [((m[0] - r[0] - 4, m[1] + t * r[1], HIGH - low), (m[0] + r[0] + 4, m[1] + t * r[1] * .8, HIGH - low - 1)) for t in (-.55, .05, .6)], .9, dark_steel(rgb(70, 60, 54), .8), 1.6)
    if not ruin: b.casts(rect(x0 + .3, x1 - .3, y0 + .3, y1 - .3), (-1, HIGH - .8 - 2 * h))
    else: [b.casts(rect(*q_), (-1, HIGH - 1.4)) for q_ in ((x0 + .3, 24, y0 + .3, y1 - .3), (24, x1 - .3, 16, y1 - .3), (24, x1 - .3, y0 + .3, y0 + 18), (88, x1 - .3, y0 + 18, 16))]
    # The gate, its rail, the pipes at both ends of the hall
    steel_ = dark_steel(rgb(104, 104, 102), .6); leaf = put((93.2, -1, .4)) if not h else put((93.6, 2, .2), turned(('y', -5), ('x', 3))) if not ruin else put((96, 3, .2), turned(('y', -14), ('x', -11))); dent = [] if not ruin else [(44, 38.5, 12)]; P = bitten([(0, 0), (44, 0), (44, 38.5), (0, 38.5)], dent, 3) if dent else flatly([(0, 0), (44, 0), (44, 38.5), (0, 38.5)]); F = np.eye(4); F[:3, :3] = np.stack([V(0, 1., 0), V(0, 0, 1.), V(1., 0, 0)], 1)
    b.add([Sheet(s.at @ F[:3, :3].T + V(1.9, 0, 0), s.normal @ F[:3, :3].T, s.flat, s.tri, s.edge) for s in (panel(np.eye(4), P), rim(np.eye(4), P, 1.6))], gate_sheet, leaf, fine=1.15); b.cast.append(cast_box(v_(leaf, (1, .5, 19)), v_(leaf, (1, 43.5, 19)), 1.4, 36))
    if not ruin: b.box((93, 95.6), (-41.5, 58.5), (39.2, 42.3), steel_, w=.2)
    else: b.box((93, 95.6), (-41.5, -4), (39.2, 42.3), steel_, w=.2); bars(b, [((94.5, 58, 41), (96.5, 20, 30))], 2.2, steel_)
    for x, s, ys in ((x1, 1, (-49.5, -44.6)), (x0, -1, (-49, -44, 62.6, 67.6))):
        for y in ys:
            if not (ruin and y < -40 and s > 0): b.tube([(x + s * 1.4, y, -1), (x + s * 1.4, y, 48), (x + s * .2, y, 53)], .7, zinc, 6)
    outbuildings(b)
    return b
def outbuildings(b):
    """Wings, towers, the two annexes, and what lies round a broken hangar"""
    h, lost, ruin = b.hurt, b.down, b.ruin or b.down
    B = lambda *q_: list(q_) if h else []
    if not ruin: wing(b, (-73, 91, -86.6, -70.2), 35.1, ROWS, (12, 1, 0, 1), B((40, -86.6, 11, 20)), B(ragged(-2, -78, (7, 4), 3, 12)), 3, skip=lambda s, i, j: s == 0 and (i in (1, 2, 9, 10))); wing(b, (-73, 91, 89.4, 105.4), 35.1, ROWS, (0, 1, 12, 1), B((42, 105.4, 11, 16)), B(ragged(-20, 98, (7, 4), 5, 12)), 4, skip=lambda s, i, j: s == 2 and (i in (1, 2, 9, 10)))
    else:                                                                # both wings are broken through: two pieces each, and a heap between them
        for y0_, y1_, out in ((-86.6, -70.2, 0), (89.4, 105.4, 2)):
            m0, m1 = (-41, -12) if out == 0 else (28, 60); edge = y0_ if out == 0 else y1_; n0, n1 = round((m0 + 73) / 13.6), round((91 - m1) / 13.6); skip_ = lambda s, i, j, m0=m0, m1=m1: False
            wing(b, (-73, m0, y0_, y1_), 35.1, ROWS, (n0 if out == 0 else 0, 0, n0 if out else 0, 1), [(m0, edge, 8, 14)], (), 3 + out); wing(b, (m1, 91, y0_, y1_), 35.1, ROWS, (n1 if out == 0 else 0, 1, n1 if out else 0, 0), [(m1, edge, 9, 10)], (), 4 + out); heaps(b, LIME * .72, (((m0 + m1) / 2, (y0_ + y1_) / 2, .2), ((m1 - m0) * .6, 11), 11, 18), burnt=.25)
    tower(b, (55, 74, -90.8, -66), hit=h, seed=3); tower(b, (-58.6, -39.2, -90.8, -66), 44.3, False, 4); tower(b, (55, 74, 87, 111.6), 44.3, False, 5); tower(b, (-58.6, -39.2, 87, 111.6), 44.3 if not ruin else 33, ruin, 6)
    wing(b, (-92.6, -74, -32.6, 11.6), 20.9, [(10.6, 14.2), (15.6, 19.2)], (2, 0, 2, 4), B((-92.6, -32.6, 11, 7)), (), 5, skirt=.6); wing(b, (66, 84, -111.6, -86), 12.5, [(6.8, 10.8)], (2, 2, 0, 2), B((84, -111.6, 8, 4)) if ruin else [], (), 6, wall=storey_wall(12.5, 6, 4.4), skirt=.6, panes=(rgb(30, 36, 38), rgb(42, 50, 52)))
    container(b, -17, 92.6, 34, 22); container(b, 34.5, -73.4, 34, 21) if not h else None; machine(b, 42.4, 99, 34, (13, 6, 3.4)) if not h else None; machine(b, -29.5, -77.5, 34, (11.4, 5, 2.6), 0, rgb(164, 142, 84), 3) if not ruin else None; hood_(b, 62, -81.4, 43.3) if not h else None; hood_(b, -46, 101, 43.3) if not ruin else None; machine(b, -82.6, -22.4, 19.9, (6, 6, 3.4), 0, rgb(92, 90, 86), 1)
    if h: k = 1.4 if ruin else 1; hills(b, LIME * .68, ((98, -72, 0), (13 * k, 13 * k), 6 * k, 18), ((42, 110, 0), (14 * k, 9 * k), 5 * k, 16), ((-78, 92, 0), (10 * k, 11 * k), 5 * k, 14), ((40 if not ruin else -26, -93, 0), (14 * k, 9 * k), 5 * k, 16), ((78, -97, 0), (10, 9), 5, 12), ((-96, -35, 0), (9, 9), 4, 10), *([((99, 62, 0), (9, 14), 5, 9)] if ruin else [])); strewn(b, rect(-92, 94, -92, 110), 36 if not ruin else 26, 14, (LIME * .62, ROOFING * .8, LIME * .5), 5, (1.2, 3.8)); b.bent([(84, -62, 42), (90, -56, 43), (-68, 84, 47), (-62, 88, 47)], 4, 8, 6)
def hood_(b, x, y, z):
    """A box with a yellow lid of slats"""
    def skin(c): c.lay(c.all, rgb(150, 142, 106), .7); blotch(c, 1.1, .82, .3, 5); up = c.LN[:, 2] > .6; c.lay(up * step(.7, 1, c.edge) * (ridges(c.b, 1.1) < .5), DARK)
    b.box((x - 4.2, x + 4.2), (y - 3.1, y + 3.1), (z - .3, z + 2.8), skin, w=.25); b.casts(rect(x - 4, x + 4, y - 3, y + 3), (z - .3, z + 2.5))
def wrecked(b):
    """Its four walls stand nearly to their full height round an open field, torn along their tops, with the ends of the high duct still on both; only where the gate was there is a gap. Inside, the roof lies in plates and heaps, with the beams that bore it; the wings are burnt out"""
    x0, x1, y0, y1 = HALL; plan = rect(*HALL); wall, inner = lime(HIGH, 4), lime(None, 9, .8)
    stumps(b, plan, (9, 57), thick=1.8, paint=wall, inside=inner, seed=5, gap=32, lean=2.4, rough=1.1, gone=[(x1, 8, 47)], heights={0: (57, 57, 53, 56, 58, 57, 50, 46, 52, 55, 54, 54), 1: (54, 55, 52, 36, 30, 30, 30, 30, 30, 30, 30, 30, 32, 47, 55, 56, 55), 2: (55, 53, 56, 58, 57, 55, 51, 44, 49, 56, 57, 56), 3: (56, 57, 52, 47, 43, 46, 51, 50, 55, 58, 57, 57)}, windows=None)
    for y, s in ((y0, -1), (y1, 1)):                                     # an end of the high duct on each side wall
        y_ = y + s * 5.4; A, E_ = ((-2.3, y_), (19.2, y_)) if s < 0 else ((19.2, y_), (-2.3, y_)); slab(b, A, E_, (67, 68.6, 68, 64, 66) if s < 0 else (62, 66, 68.6, 68, 68.6), 1, (), wall, inner, 33.6, 1.5, 7 + s, 1.); slab(b, (A[0], y - s * 3), A, (44, 56, 67), 0, (), wall, inner, 33.6, 1.5, 9 + s, 1.) if s > 0 else slab(b, (A[0], y + 3), A, (42, 58, 68), 0, (), wall, inner, 33.6, 1.5, 9 + s, 1.); slab(b, E_, (E_[0], y - s * 3), (66, 57, 46), 0, (), wall, inner, 33.6, 1.5, 11 + s, 1.)
    b.floor(EDGE_(HALL, -2), 1.6, unsnowed(chunks(LIME * .6, 4.4), .3), fine=.8)
    hills(b, LIME * .74, ((20, 12, .5), (44, 40), 17, 22), ((-36, 44, .5), (34, 34), 15, 18), ((58, -36, .5), (30, 28), 13, 15), ((-38, -34, .5), (34, 30), 12, 16), ((62, 62, .5), (26, 24), 14, 14), grain=4.2, snow=.3); hills(b, LIME * .78, ((97, 24, 0), (12, 27), 7, 18), ((92, -18, 0), (10, 26), 4.4, 16), ((-80, 24, 0), (10, 20), 6, 14), ((98, -66, 0), (13, 14), 8, 14), burnt=.08, earth=rgb(146, 139, 128))
    under = concrete(rgb(112, 106, 98), None)
    for i, (x, y, z, u, w, rx, ry, rz) in enumerate(((16, 20, 17, 24, 17, 14, -17, 20), (-34, 40, 15, 22, 18, -18, 12, -15), (54, -30, 13, 18, 15, 17, 16, 40), (-40, -36, 12, 20, 15, -14, -16, 10), (58, 58, 15, 16, 14, 20, -12, -30), (2, -30, 10, 18, 12, -22, 10, 65), (-8, 66, 12, 17, 12, 16, 18, 50))): plate(b, rect(-u, u, -w, w), put((x, y, z), turned(('x', rx), ('y', ry), ('z', rz))), 2., roofing(i + 3), [ragged(u * .2, -w * .1, (u * .3, w * .3), i, 12)] if i % 2 else (), [(u, w, w * .9), (-u, -w * .5, w * .7)], under, seed=i)
    for i, (a, e, z0, z1) in enumerate((((-2, -70), (10, -20), 30, 8), ((19, 89), (16, 40), 46, 10), ((-70, 60), (-20, 30), 34, 12), ((88, -20), (40, -6), 9, 18), ((-60, -60), (-20, -20), 26, 9))): M = along((*a, z0), (*e, z1)); long = math.dist((*a, z0), (*e, z1)); q = lambda t, M=M, long=long: [v_(M, (t * long, p, r)) for p, r in ((2, 2), (-2, 2), (-2, -2), (2, -2))]; truss(b, q(0), q(1), 5, .9, .49, dark_steel(rgb(84, 70, 60), .9), sides=(0, 1)); b.cast.append(cast_box((*a, z0), (*e, z1), 3))
    steel_ = [put((99, 20, 1.2), turned(('y', 84), ('z', -8))), put((97, -22, 1), turned(('y', 78), ('z', 12)))]; F = np.eye(4); F[:3, :3] = np.stack([V(0, 1., 0), V(0, 0, 1.), V(1., 0, 0)], 1); P = bitten([(0, 0), (36, 0), (36, 30), (0, 30)], [(36, 30, 11), (0, 20, 6)], 4); b.add([Sheet(s.at @ F[:3, :3].T, s.normal @ F[:3, :3].T, s.flat, s.tri, s.edge) for s in (panel(np.eye(4), P), rim(np.eye(4), P, 1.4), panel(put((0, 0, -1.4)), P, (), True))], gate_sheet, steel_[0])
    container(b, -14, 74, 9, 20, turn=35); b.bent([(20, 16, 20), (-34, 42, 18), (56, -28, 16), (90, 70, 46), (-74, 60, 44)], 4, 9, 6)
KINDS = dict(cbbaikhang=hangar)
