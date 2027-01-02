# The walls of America and China, and the trap of the demolition general. Each is as high and as thick as the one people know, so that one sees at once whose it is and what one can see or shoot through.
#   usa_post, usa_wall: blunt blocks of boarded concrete that lean in on all sides; between them a low kerb and three ropes of steel in the army's colour. One looks through.
#   china_post, china_wall: rough brown masonry up to the cap. The post has a pointed roof of tiles, its eaves in the army's colour; the wall is a walk between two parapets, its floor in the army's colour.
#   trap: one large old drum, hung all round with bundles of red charges, on its lid a clock and a lamp from which wires run over the rim.
# Each wall also as _damaged and _ruin. What is hit stands nearly as high as before: a wall is a wall until it is gone.
from buildings.barracks_usa import box
from buildings.china_parts import *
from buildings.defense_china_parts import rough, scorched as burnt
from buildings.patriot_parts import lining, torn

KINDS = {'usa_post': 'absecwallx', 'usa_wall': 'absecwally', 'china_post': 'nbwall02x', 'china_wall': 'nbwall02y'}
END = {'': ('whole', ''), '_damaged': ('damaged', 'd'), '_ruin': ('ruin', 'e')}
STATES = {k + e: (k, form) for k in KINDS for e, (form, _) in END.items()} | {'trap': ('trap', 'whole')}
REPLACES = {k + e: [(f'{m}_{d}{n}').rstrip('_') for n in (('', 's') if k.startswith('china') else ('',))] for k, m in KINDS.items() for e, (_, d) in END.items()} | {'trap': ['exhidebombd']}
CAST, KERB, MASON, COPING, ZINC, CHARGE, DRUM = rgb(190, 182, 160), rgb(150, 142, 122), rgb(170, 138, 92), rgb(168, 162, 146), rgb(128, 132, 130), rgb(176, 30, 24), rgb(122, 126, 128)
PALE_TILE = rgb(214, 206, 180)
ring = lambda r, n, a=0.: [(r * math.cos(t), r * math.sin(t)) for t in np.radians(np.arange(n) * 360 / n + a)]
square = lambda r, cut=0.: [(r - cut, -r), (r, cut - r), (r, r - cut), (r - cut, r), (cut - r, r), (-r, r - cut), (-r, cut - r), (cut - r, -r)] if cut else box(-r, r, -r, r)

def boarded(base=CAST, pitch=1.1, top=None):
    """Concrete with the marks of the boards between which it was cast, upright, each a little another tone; rain and dust on it"""
    def paint(c): q = np.floor(c.t / pitch); c.lay(c.all, base, .9); c.col = c.col * (.9 + .2 * men.noise(np.c_[q, q * 0, q * 0] * 1., 1.7, 5))[:, None]; joints(c, (pitch, c.t, 0), dark=.2, wide=.12); blotch(c, 1.08, .84, .2, 4); top and streaks(c, top, .5, rgb(92, 84, 68), 5., 6); c.lay(.35 * step(2.2, -.6, c.z + 2 * (cloud(c.P, .5, 7, 2) - .5)) * (c.N[:, 2] < .8), rgb(108, 94, 72))
    return paint
def rope(c):
    """Steel rope in the army's colour, its strands seen near by; round as it is, it takes the light from above"""
    army(c); c.col = c.col * (1.08 - .09 * step(.5, .9, ridges(c.a * .9 + np.arctan2(c.c, c.b) * .32, 1.6)))[:, None]; c.lies -= .8
def masonry(c):
    """Rough brown blocks in uneven courses, no two as long or as high, dark gaps between them, up to the cap"""
    wild = lambda n, k: cloud(c.P, n, k, 2) - .5; s = c.s / 1.42 + .5 * wild(.35, 11); row = np.floor(s); long = 1.9 + 1.5 * chance(row, seed=4); t = c.t / long + 7 * chance(row, seed=6) + .3 * wild(.45, 12); cell = np.floor(t); tone, kind = chance(cell, row, seed=5), chance(cell, row, seed=8)
    near = np.minimum(np.minimum(t - cell, cell + 1 - t) * long, np.minimum(s - row, row + 1 - s) * 1.42) + .2 * wild(1.4, 5); c.lay(c.all, mix(MASON * .66, MASON * 1.24, tone), .92); c.col = mix(c.col, rgb(138, 128, 108), .55 * (kind > .76)); c.col = mix(c.col, rgb(112, 80, 50), .5 * (kind < .2))
    c.col = c.col * (.84 + .5 * (cloud(c.P, 1.1, 7, 3)) - .12 + .16 * np.clip((s - row - .5) * 2, -1, 1) * (np.abs(c.N[:, 2]) < .7))[:, None]; c.lay(.85 * step(.2, .04, near), rgb(52, 42, 30)); c.col = c.col * (1 - .3 * step(.5, .15, near))[:, None]; c.col = c.col * (1.03 - .2 * step(3, -1, c.z))[:, None]; c.lay(.25 * step(.56, .74, cloud(c.P, .16, 9, 2)), rgb(96, 86, 66))
def coping(c): concrete(COPING, None)(c); joints(c, (3.34, c.x, 1.67), dark=.5, wide=.16); blotch(c, 1.12, .8, .3, 8); c.lies += .5 * step(.42, .5, cloud(c.P, .3, 4, 3))
def charred(c): planks(rgb(62, 50, 40), .8)(c); c.lies -= .7

# ---------------------------------------------------------------- America
ROPES = (3.2, 5.55, 7.9)
def usa_post(b, form):
    lean = {'whole': np.eye(4), 'damaged': put((0, .2, 0), turned(('x', -5), ('y', 3))), 'ruin': put((.3, .5, -.2), turned(('x', -11), ('y', 7)))}[form]; b.on('body', lean=lean); first = len(b.pieces)
    b.add(lining(solid([np.c_[np.array(square(r)), np.full(4, z)] for z, r in ((-1.5, 2.6), (8.6, 1.2))], .05)), rgb(70, 64, 54), fine=.4) if b.hurt else None
    b.add(solid([np.c_[np.array(square(r, r * .17)), np.full(8, z)] for z, r in ((-2, 3.3), (9.25, 1.75), (9.7, 1.4))], .14), boarded(top=9.3), fine=1.3)
    for i in range(4):                                                   # the eyes that hold the ropes, on all four sides, since a wall may begin on any
        for z in ROPES: b.round([(0, .62), (.22, .62), (.34, .4), (.34, .24), (.7, .2)], put(turn=about('z', 90 * i)) @ put((3.02 - .137 * (z + 2), 0, z)), lambda c: (metal(ZINC)(c), c.lay(step(.5, .42, np.hypot(c.b, c.c)) * (c.a < .36), DARK)), 8, w=.06, fine=.8)
    if b.hurt: torn(b, first, [(1.6, 1.6, 9.4, 2.3)] + ([(-3, 1.2, 4.4, 1.8)] if form == 'ruin' else []), .7); b.bent([(1, .9, 7.6), (.3, 1.2, 7.8)], 2, 2.4)
    b.on('body')
    if b.hurt: b.chunks((2.2, 2.4, 0), 2.6, 7 if form == 'damaged' else 14, (.5, 1.5), boarded(), high=.4, seed=3)
def usa_wall(b, form):
    block = lambda x0, x1, a=0., e=0., M=np.eye(4): b.bar((x0, 0, 0), (x1, 0, 0), [(-1.3, -2), (1.1, -2), (1.0, 1.15), (.7, 1.5), (-.95, 1.5), (-1.22, 1.15)], kerb, w=.1, at=M, fine=1.3)
    def kerb(c): boarded(KERB, 1.3)(c); joints(c, (5, c.x, 0), dark=.5, wide=.14)
    def line(points, r=.36): b.tube(men.curve(np.arange(len(points)), np.array(points, float), np.linspace(0, len(points) - 1, 3 * len(points))) if len(points) > 3 else points, r, rope, 7, fine=1.)
    low = lambda z, sag: [(-10, 0, z), (-5, 0, z - .7 * sag), (0, 0, z - sag), (5, 0, z - .7 * sag), (10, 0, z)]
    if form == 'whole':
        block(-10, 10); [b.tube([(-10, 0, z), (0, 0, z - .08), (10, 0, z)], .37, rope, 8, fine=1.2) for z in ROPES]; b.box((-.16, .16), (-.42, .42), (1.4, 8.5), metal(ZINC), w=.08); return
    gap = (1.2, 5.6) if form == 'damaged' else (-3.4, 5.8); b.bar((gap[0] - 1, 0, 0), (gap[1] + 1, 0, 0), [(-1.1, -2), (.9, -2), (.8, .2), (-.9, .3)], rgb(104, 94, 76), w=.1); first = len(b.pieces); block(-10, gap[0] + 1.2); block(gap[1] - .6, 10); torn(b, first, [(gap[0] + 1.2, 0, 1.3, 1.5), (gap[1] - .6, .2, 1.4, 1.3)], .7); mid = sum(gap) / 2
    b.bar((-1.5, 0, 0), (1.5, 0, 0), [(-1.1, -.9), (.9, -.9), (.8, .9), (-.9, .9)], kerb, w=.12, at=put((mid - .3, .7, .8), turned(('x', 24), ('y', 17), ('z', 21)))); b.chunks((mid, .4, .1), (3.4, 2.4), 9 if form == 'damaged' else 18, (.5, 1.5), boarded(KERB), high=.7, seed=6); b.bent([(gap[0] + .5, 0, .9), (gap[1], .1, .9)], 2, 1.8)
    line(low(ROPES[1] - .1, 1.2))
    if form == 'damaged': line(low(ROPES[0], .5)); line([(-10, 0, ROPES[2]), (-6, -.1, 6.9), (-3.4, -.5, 4.9), (-2.4, -1.1, 2.6), (-1.6, -2.1, .7), (.2, -3., .35)]); line([(10, 0, ROPES[2]), (8.4, .1, 6.6), (7.6, .7, 3.6), (7., 1.8, .8), (5.2, 2.9, .35)])
    else: line([(-10, 0, ROPES[2]), (-8, -.1, 6.2), (-6.8, -.8, 3.2), (-5.6, -2.1, .6), (-3, -3, .35)]); line([(10, 0, ROPES[2]), (9, .1, 6), (8.2, .9, 2.8), (6.8, 2.3, .5), (4, 2.8, .35)]); line([(-10, 0, ROPES[0]), (-7, .3, 2.6), (-3.4, 1.2, 1.7), (-.4, 1.6, 1.5), (1.8, 2., .5)])

# ---------------------------------------------------------------- China
def china_post(b, form):
    bites = {'whole': [], 'damaged': [(6, -6, 4.6, 8.2)], 'ruin': [(5.6, -6, 7.4, 3.2), (-6, 3, 4, 8.6)]}[form]
    if b.hurt: b.walls(square(6.), (-2, 14.5), 1.7, bites=bites, lean=.25, paint=masonry, inside=rgb(74, 62, 48), fine=1.2); b.floor(square(4.6), .5, rgb(44, 38, 32))
    else: b.stack(square(6.), [(-2, 0), (14.6, .25)], masonry, fine=1.3)
    b.stack(square(6.35), [(-2, 0), (1.1, 0), (1.5, .35)], masonry, w=.2) if not b.hurt else None
    first = len(b.pieces); b.stack(square(6.1), [(13.5, .1), (13.6, 0), (14.4, 0)], lacquer(RED * .82), w=.12)
    def eaves(c): army(c); c.lay(.3 * step(.3, .08, c.edge), PALE_TILE); c.lies -= .3
    b.stack(square(7.05), [(14.3, .35), (14.35, 0), (14.75, 0), (15.95, 2.5)], eaves, w=.16, fine=1.2)
    def roof_(c): side = np.abs(c.x) > np.abs(c.y); c.t, c.s = np.where(side, c.y, c.x), np.maximum(np.abs(c.x), np.abs(c.y)) * 1.35; tiled(ROOF * 1.05, 1.5)(c); c.lies += .95 * step(.47, .55, cloud(c.P, .24, 9, 3) + .1 * step(16, 19.5, c.z)) - .1
    slope = [(0, 15.85, 4.75), (0, 16.5, 4.2), (0, 17.6, 3.05), (0, 19., 1.55), (0, 20.2, .35)]; net = np.array([[(*(V(x, y) * r), z) for x, y in square(1.)] for _, z, r in slope])
    for i in range(4): a, e = net[:, i], net[:, (i + 1) % 4]; b.add(sheet_up(np.stack([a * (1 - t) + e * t for t in np.linspace(0, 1, 6 if b.hurt else 3)], 1)), roof_, fine=1.3); b.tube(a + (0, 0, .1), .3, metal(ROOF * .8), 6, fine=.7)
    b.round([(0, .55), (.3, .75), (.55, .5), (.9, .2)], put((0, 0, 20), UP), metal(COPING), 8, w=.06, fine=.6)
    if form != 'whole':
        torn(b, first, [(4.4, -4.6, 16.2, 3.8)] if form == 'damaged' else [(.6, -2.2, 17.8, 5.), (5.4, -6.2, 14.8, 3.2)], .9); beams = [((-5, -3, 14.6), (3.4, -3.6, 13.6)), ((3, 5, 14.8), (3.4, -4, 12.8))] if form == 'damaged' else [((-5, -1.5, 14.8), (4, -2.6, 10.8)), ((-1.6, 5, 15), (1.4, -4.4, 11.6)), ((-4.6, 3, 15.4), (1., .6, 17.2)), ((4.9, 3.6, 14.8), (.4, -3.4, 9.4))]
        for a, e in beams: b.bar(a, e, [(-.4, -.4), (.4, -.4), (.4, .4), (-.4, .4)], charred, w=.08)
        b.floor(square(5.2), 12.4, rgb(38, 33, 29)) if form == 'damaged' else None; debris(b, (6., -6.8, .1), 4.4, 12 if form == 'damaged' else 26, (.9, 2.4), masonry, high=1.2 if form == 'damaged' else 2.4, seed=4)
def china_wall(b, form):
    bites = {'whole': [], 'damaged': [(1.2, -4.6, 3.6, 6.4)], 'ruin': [(1.4, -4.8, 4.6, 2.6), (.4, 4.6, 3.8, 5)]}[form]; E = 5.
    if not b.hurt: b.bar((-E, 0, 0), (E, 0, 0), [(-5.35, -2), (5.35, -2), (3.9, 11.6), (-3.9, 11.6)], masonry, w=.06, fine=1.3)
    else: [b.walls([(s * E, s * 5.35), (-s * E, s * 5.35)], (-2, 11.6), 3.6, closed=False, bites=[q for q in bites if q[1] * s > 0], lean=1.45, paint=masonry, inside=masonry, w=.1, fine=1.2, seed=3 + s) for s in (1, -1)]
    def walk(c): army(c); c.lay(.22 * step(.55, .75, cloud(c.P, .4, 6, 3)), rgb(86, 74, 54)); joints(c, (5, c.x, 0), dark=.3, wide=.12); c.lies -= .35
    free = lambda s: [(-E, E)] if not any(q[1] * s > 0 for q in bites) else [(-E, [q for q in bites if q[1] * s > 0][0][0] - [q for q in bites if q[1] * s > 0][0][2] * .8), ([q for q in bites if q[1] * s > 0][0][0] + [q for q in bites if q[1] * s > 0][0][2] * .8, E)]
    for s in (1, -1):
        for a, e in free(s):
            if e - a > .8: b.bar((a, s * 2.95, 0), (e, s * 2.95, 0), [(-1.1, 11.4), (1.1, 11.4), (1.1, 12.1), (.85, 12.4), (-.85, 12.4), (-1.1, 12.1)], coping, w=.06, fine=1.2)
    if not b.hurt: b.add([panel(put((0, 0, 11.75)), box(-E, E, -1.9, 1.9))], walk, fine=1.3)
    else:
        first = len(b.pieces); b.bar((-E, 0, 0), (E, 0, 0), [(-1.9, 10.9), (1.9, 10.9), (1.9, 11.7), (-1.9, 11.7)], walk, w=.06, fine=1.3); torn(b, first, [(1.2, -2.2, 11.6, 2.3)] if form == 'damaged' else [(1.3, -.5, 11.6, 3.2)], .7); b.floor(box(-4.9, 4.9, -2, 2), 1.5, rgb(44, 38, 32))
        for s, n in ((-1, 12 if form == 'damaged' else 26), (1, 0 if form == 'damaged' else 14)): n and debris(b, (1.2, s * 6.2, .1), (4., 3.), n, (.9, 2.4), masonry, high=1.2, seed=5 + s)
        b.hull([(-4.9, -2), (4.9, -2), (4.9, 10.8), (3.9, 10.6), (3.2, 7.2), (2.2, 6.4), (.2, 6.2), (-1.2, 9.4), (-2., 10.8), (-4.9, 10.9)] if form == 'damaged' else [(-4.9, -2), (4.9, -2), (4.9, 7.4), (4., 4.2), (1.6, 2.6), (-.6, 3.3), (-2.2, 7.8), (-3., 10.6), (-4.9, 10.9)], 2., rough, w=.1)             # the rubble between its two faces

# ---------------------------------------------------------------- the trap
def trap(b, form):
    R = 4.3; clay_ = lambda c: (c.lay(c.all, rgb(196, 176, 132), .9), blotch(c, 1.05, .85, .5, 3))
    def drum(c):
        """Old zinc: dents, rust from below and under the rolled hoops, and two belts of the army's colour"""
        h = c.P[:, 2]; metal(DRUM, rust=.5)(c); c.lay(.6 * step(2.6, .2, h + 2.4 * (cloud(c.P, .5, 4, 3) - .5)), RUST * .9); [c.lay(.55 * band(z - .9, z - .2, h, .25) * step(.42, .6, cloud(c.P, .7, 5, 2)), RUST) for z in (4.2, 9.)]; side = np.abs(c.N[:, 2]) < .7; m = side * np.maximum(band(8.95, 10.05, h, .06), band(4.2, 5.45, h, .06)); col, team = c.col.copy(), c.team.copy(); army(c); c.col, c.team = mix(col, c.col, m), team * (1 - m) + c.team * m
    b.round([(0, R - .1), (.25, R + .1), (.5, R), (4.5, R), (4.8, R + .16), (5.1, R), (10.1, R), (10.3, R + .14), (10.55, R + .1), (10.6, R - .1), (10.55, R - .3), (10.15, R - .42), (10.15, 0)], put((0, 0, 0), UP), drum, 22, w=.05, fine=1.1)
    def stick(c): end = c.LN[:, 2] > .6; c.lay(c.all, CHARGE * 1.12, .55); c.lay(.9 * end, rgb(214, 186, 150)); c.lay(.8 * end * step(.17, .1, np.hypot(c.a, c.b)), DARK); c.lay(.45 * step(.5, 0, c.c), DARK)
    wide, long = .47, 3.45; sticks, straps = [], []
    for z, turn in ((.65, 8), (5.3, 44)):                                # two rows of five bundles, the upper one between those below
        for i in range(5):
            at = turn + 72 * i
            for k in range(5): t = math.radians(at + (k - 2) * 12.2); sticks.append(put(((R + wide * .86) * math.cos(t), (R + wide * .86) * math.sin(t), z + .12 * ((k * 7 + i * 3) % 3 - 1)), turned(('z', math.degrees(t)))))
            straps.append((at, z))
    half = np.array([(math.cos(t), math.sin(t), 0) for t in np.radians(np.linspace(-112, 112, 6))]); b.share([grid(np.array([half * wide, half * wide + (0, 0, long)]), np.array([half, half])), face(np.array([(math.cos(t) * wide, math.sin(t) * wide, long) for t in np.radians(np.arange(7) * 360 / 7)]), V(0, 0, 1.))], stick, sticks, fine=.9)      # one sees only their outer side
    for dz in (.8, 2.3):
        arc = lambda r, h: [(r * math.cos(t), r * math.sin(t), h) for t in np.radians(np.linspace(-30.5, 30.5, 7))]; b.share([grid(np.array([arc(R + 2 * wide, 0), arc(R + 2 * wide, .42)]), np.array([[(math.cos(t), math.sin(t), 0) for t in np.radians(np.linspace(-30.5, 30.5, 7))]] * 2))], rgb(44, 40, 34), [put((0, 0, z + dz), turned(('z', at))) for at, z in straps], fine=.8)
    # On the lid: the clock, which one sees from above, a lamp, a lump of clay that holds them, and wires over the rim
    def dial(c):
        q, a = np.hypot(c.b, c.c), np.arctan2(c.c, c.b); flat = c.LN[:, 0] > .8; c.lay(c.all, rgb(52, 52, 50), .5); c.lay(flat * step(1.72, 1.64, q), rgb(236, 230, 210)); c.lay(flat * step(1.5, 1.44, q) * step(1.12, 1.18, q) * step(.13, .09, np.abs((a / (np.pi / 6) + .5) % 1 - .5) * q * .52), DARK); hand = lambda t, l, w: (np.abs(c.b * math.sin(t) - c.c * math.cos(t)) < w) * (c.b * math.cos(t) + c.c * math.sin(t) > -.25) * (c.b * math.cos(t) + c.c * math.sin(t) < l); c.lay(flat * hand(2.1, 1.35, .13), DARK); c.lay(flat * hand(.9, .95, .17), DARK); c.lay(flat * step(1.5, 1.4, q) * band(1.2, 2.1, a, .03) * (q > .3) * .75, rgb(214, 44, 34)); c.glow = c.glow + (flat * step(1.66, 1.6, q) * .35)[:, None] * rgb(255, 236, 190); c.lies -= 1
    b.round([(0, 1.95), (.75, 1.95), (.95, 1.8), (.86, 1.7), (.86, 0)], put((.9, .9, 10.15), UP) @ put(turn=about('x', 45)), dial, 20, w=.05, fine=2.2); b.stack(ragged(-1.7, -1.4, (1.7, 1.25), 3, 9, .2), [(10.1, 0), (10.7, .25), (10.95, .7)], clay_, w=.1)
    b.round([(0, .55), (.45, .55), (.8, .3)], put((-1.7, -1.4, 10.75), UP), lambda c: (c.lay(c.all, rgb(226, 48, 36), .3), setattr(c, 'glow', c.glow + rgb(255, 60, 44) * .9)), 8, w=.06)
    for i, (t, colour) in enumerate(((200, rgb(196, 54, 40)), (262, rgb(226, 196, 70)), (330, rgb(60, 62, 60)), (108, rgb(226, 196, 70)), (40, rgb(196, 54, 40)))):
        u = V(math.cos(math.radians(t)), math.sin(math.radians(t)), 0); a = V(-1.7, -1.4, 10.9) if i < 3 else V(.9, .9, 10.5) + u * 1.9; b.tube([a, a * .5 + u * 1.6 + (0, 0, 5.6), u * (R + .05) + (0, 0, 10.75), u * (R + .55) + (0, 0, 10.2), u * (R + .6) + (0, 0, 9.3)], .15, colour, 5, fine=.5)

ROOM = {'usa_wall': (box(-9.9, 9.9, -.9, .7), (-1, 1.3)), 'china_post': (square(5.6), (-1, 14)), 'china_wall': (box(-4.9, 4.9, -3.7, 3.7), (-1, 12)), 'trap': (ring(4.2, 12), (-1, 10.4))}
def make(state='usa_wall'):
    kind, form = STATES[state]; b = Building(concrete(CAST, None), form, pages=1)
    if form != 'whole': b.soot = {'usa_post': [(2, 1.6, 8, 3.2), (0, 2, 1, 2.4)], 'usa_wall': [(3, .4, 1.6, 3.6), (-4, -1, 1.5, 2)], 'china_post': [(5, -5, 11, 6), (-5, 1, 12, 4.4)], 'china_wall': [(1.2, -4, 9, 4.6), (0, 4, 9, 3.6)]}[kind]
    if form == 'ruin': b.soot = [(x, y, z, r * 1.3) for x, y, z, r in b.soot]
    globals()[kind](b, form); form != 'whole' and burnt(b)
    if kind == 'usa_post': b.cast.append(solid([np.c_[np.array(square(r)), np.full(4, z)] for z, r in ((-1, 2.8), (8.8, 1.4))], 0))
    elif form == 'whole' or kind == 'usa_wall': b.casts(*ROOM[kind]); kind == 'china_post' and b.cast.append(solid([np.c_[np.array(square(r)), np.full(4, z)] for z, r in ((14.3, 6.8), (15.8, 4.5), (20, .3))], 0)); kind == 'usa_wall' and form == 'whole' and [b.casts(box(-9.9, 9.9, -.14, .14), (z - .14, z + .14)) for z in ROPES]
    return b
