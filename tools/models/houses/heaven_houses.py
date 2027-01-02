# The gate and the two long halls of the Temple of Heaven: red walls under one curved roof of blue glazed tiles, the halls on white marble with a balustrade and stairs.
from houses.heaven_parts import *

Hall = namedtuple('Hall', 'mid wall floor eaves low top out lift gable points')
HALLS = {'cbntmhvgt': Hall((.2, .3), (12.2, 26.4), 0., 19.9, (15.6, 29.7, 19.), (1., 15.2, 28.2), (1.9, 2.1), 3.1, None, 768),
         'cbntmhvfh': Hall((0., 0.), (18., 39.1), 5., 23.2, (23., 44., 22.), (1.4, 22.3, 36.6), (2.8, 3.), 4.5, None, 1024),
         'cbntmhvsh': Hall((0., -.25), (18., 63.), 5., 23.2, (22.9, 67.9, 22.), (1.4, 56., 36.6), (2.9, 3.), 4.5, (11.7, 57.1, 29.5), 1024)}
# The strips of colour that the game lays on a house which soldiers hold, as `below` takes them: our roofs stay under them
STRIPS = {'cbntmhvgt': {'': ((-8.6, 9.2), (-23.4, 23.7), 24.5)}, 'cbntmhvfh': {'': ((-11.8, 12.4), (-33.5, 33.7), 30.5), 'damaged': (((-9.9, 9.9), (-13.3, 13.6)), (-31.6, 35.), 29.7)}, 'cbntmhvsh': {'': ((-13.6, 14.2), (-59.8, 60.), 29.5), 'damaged': ((-13.6, 14.2), (-59.8, 58.6), 29.5)}}
FIRES = {'cbntmhvgt': {'damaged': [(8, 12, 24, 8), (-7, -14, 25, 8), (13, -18, 9, 6), (-12, 10, 10, 6), (2, 27, 14, 6), (9, -4, 22, 6)], 'ruin': [(8, 10, 14, 10), (-7, -12, 15, 10), (13, -16, 7, 7), (-12, 10, 8, 8), (2, 27, 8, 7), (0, 22, 15, 8), (4, -24, 12, 7)], 'rubble': [(8, 12, 6, 8), (-7, -14, 6, 8), (12, -6, 6, 6), (-12, 16, 6, 7)]},
         'cbntmhvfh': {'damaged': [(14, 22, 28, 10), (-12, -18, 29, 11), (10, -30, 27, 9), (18, -12, 12, 7), (-18, 18, 12, 7), (-16, 34, 26, 8), (0, 2, 36, 8), (2, 39, 14, 7)], 'ruin': [(14, 20, 20, 13), (-12, -18, 20, 13), (10, -28, 20, 11), (18, -12, 12, 9), (-18, 18, 12, 9), (-16, 34, 18, 9), (0, 2, 26, 12), (2, 39, 12, 9), (-4, -39, 12, 9), (22, 30, 4, 7)], 'rubble': [(12, 22, 9, 11), (-12, -18, 9, 11), (18, -12, 9, 8), (-18, 16, 9, 9), (4, -38, 9, 8), (21, 32, 3, 7)]},
         'cbntmhvsh': {'damaged': [(14, 32, 28, 11), (-12, -38, 29, 11), (12, -22, 28, 10), (18, -44, 12, 7), (-18, 28, 12, 8), (-15, 56, 27, 9), (0, 2, 36, 9), (2, 63, 14, 7), (18, 12, 12, 7), (16, -60, 26, 8)], 'ruin': [(14, 30, 18, 13), (-12, -36, 20, 13), (12, -22, 18, 12), (18, -44, 12, 9), (-18, 28, 12, 9), (-15, 52, 20, 10), (0, 2, 24, 13), (2, 63, 12, 9), (18, 12, 10, 9), (-2, -63, 12, 9), (21, 50, 4, 8)], 'rubble': [(12, 32, 9, 11), (-12, -38, 9, 11), (12, -10, 9, 10), (-18, 26, 9, 9), (4, -62, 9, 8), (21, 48, 3, 7)]}}
ROOFS = {'cbntmhvgt': {'damaged': dict(holes=[(8, 11, 4.4), (-7, -13, 4.), (16, -30, 7)], lost={3: .35}, sag=droop((8, 11, 9, 2.2), (15, -28, 9, 3))), 'ruin': dict(holes=[(8, 9, 6.5), (-7, -12, 6), (16, 31, 8), (-9, 20, 4)], lost={0: .5}, sag=droop((1, -2, 11, 6), (8, 9, 8, 3), (-15, -28, 10, 3)), owls=(1, 0))},
         'cbntmhvfh': {'damaged': dict(holes=[(13, 21, 5.6), (-11, -18, 5), (24, -44, 9)], lost={3: .3}, sag=lambda x, y: droop((13, 21, 10, 2), (23, -42, 12, 3.6))(x, y) + 2.6 * np.clip((12 - y) / 42, 0, 1)), 'ruin': dict(holes=[(13, 17, 9), (-11, -17, 8), (24, 45, 10), (-15, 30, 6), (6, -14, 5)], lost={0: .45}, sag=droop((0, 4, 16, 9), (13, 18, 11, 3), (-23, -42, 12, 4)), owls=(1, 0))},
         'cbntmhvsh': {'damaged': dict(holes=[(13, 32, 5.6), (-11, -37, 5.4), (12, -22, 4.4), (24, -68, 9)], lost={3: .3}, sag=droop((13, 31, 11, 3), (23, -66, 12, 3.6), (12, -22, 9, 2.4))), 'ruin': dict(holes=[(13, 26, 9), (-11, -34, 8), (24, 69, 10), (-15, 44, 6.5), (8, -20, 8), (-6, 10, 5)], lost={0: .45}, sag=droop((0, 6, 19, 10), (6, -30, 13, 5), (13, 26, 11, 3), (-23, -66, 12, 4)), owls=(1, 0))}}
BITES = {'cbntmhvgt': {'ruin': [(12, -12, 12, 7), (-12, 14, 12, 7.5), (2, 27, 8, 9)], 'rubble': [(12, 2, 25, 3.6), (-12, -4, 24, 4), (3, -27, 9, 5), (-5, 27, 10, 6)]},
         'cbntmhvfh': {'ruin': [(18, -20, 13, 10), (-18, 16, 14, 9.5), (4, 39, 9, 12)], 'rubble': [(18, 5, 40, 8.6), (-18, -4, 38, 9.4), (4, -39, 15, 10), (-6, 39, 13, 12)]},
         'cbntmhvsh': {'ruin': [(18, -34, 16, 10), (-18, 26, 16, 9.5), (4, 63, 9, 12), (18, 24, 12, 10)], 'rubble': [(18, 7, 66, 8.6), (-18, -5, 62, 9.4), (5, -63, 15, 11), (-7, 63, 13, 12)]}}      # of a wall: where, how far, how low it is there
CHIPS = {'cbntmhvgt': [(18, 6, 3.4), (-17, -18, 3.8), (17, -14, 3.)], 'cbntmhvfh': [(25, 8, 4.4), (-25, -24, 4.8), (25, -20, 3.8), (-25, 14, 4.2), (6, -46, 4)], 'cbntmhvsh': [(25, 12, 4.8), (-25, -36, 5.2), (25, -44, 4.4), (-25, 20, 4.6), (25, 46, 4), (-25, 50, 4.2)]}      # broken out of the eaves

def old_door(c, u, v):
    """The gate's two wings of brown boards with a golden post where they meet"""
    boarding(rgb(128, 82, 50), 1.5, 4)(c); c.lay(step(.62, .4, np.abs(u - 5)), rgb(206, 160, 62)); [c.lay(step(.34, .2, np.abs(v - h)) * (np.abs(u - 5) > .7), rgb(92, 58, 38)) for h in (1.6, 5., 8.4, 11.4)]; c.lies -= .6
def passage(c, u, v): c.lay(c.all, rgb(46, 42, 42) * (1.35 - .9 * np.clip(v / 11, 0, 1))[:, None], .95); c.lay(.7 * step(1.7, .2, v), rgb(150, 142, 130)); c.lies -= .8
def make(house, state):
    h = HALLS[house]; gate, fine_ = h.floor == 0, state in ('whole', 'damaged'); b = Landmark(red_wall(), state, FIRES[house].get(state, ()), 0, h.points, hidden=HIDDEN, keep=KEEP if fine_ else ()); b.quality = (80, 70) if state == 'whole' else (74, 50); b.points = h.points if state == 'whole' else h.points * 5 // 4; gone = burn(b, state)
    m, (a, e) = h.mid, h.wall; bites, k = BITES[house].get(state, []), dict(ROOFS[house].get(state, {})); k and k.update(holes=k['holes'] + CHIPS[house]); tone = .62 if house == 'cbntmhvsh' else 1.; tiles_ = glazed(TILE * tone, 2.5, deep=.42 if gate else .6, bare={'whole': 0, 'damaged': .10, 'ruin': .14, 'rubble': .3}[state], eaves=PALE_ * (.5 + .5 * tone), reach=24., odd=(rgb(70, 82, 110), rgb(50, 66, 92), rgb(88, 96, 116))); edge, rim = eave_ends(TILE, 2.5, rafters=rgb(54, 96, 84) if state == 'whole' else CHARRED), TILE * (.8 if not WINTER[0] else .8 * DARKER)
    free = lambda M: all(math.hypot(M[0, 3] - q[0], M[1, 3] - q[1]) > q[2] * .95 for q in bites); wall, fall = rect(a, e, m), {'cbntmhvgt': 8.6, 'cbntmhvfh': 7.6, 'cbntmhvsh': 8.}[house]; high = h.eaves if fine_ else h.eaves - (fall + 1.6) if b.ruin else h.eaves - (8.5 if gate else 1.); red = red_wall(top=h.eaves - 3)
    if gate: gate_walls(b, wall, high, bites, red, fine_)
    else: platform(b, house, h, state, gone); hall_walls(b, house, h, wall, high, bites, red, free, fine_)
    floor, f = h.floor, e / 39.
    if b.down:
        b.grime = None; n = 2 if e < 50 else 3; mound(b, rect(a - 1.3, e - 1.3, m), floor + (1.8 if gate else 2.4), 2.6 if gate else 4.4, TONES, 3, ((m[0] + 2, m[1] - e * .62), (m[0] - 2, m[1] + e * .6)), int(16 + 26 * f), (1.2, 3.2), 1.9, 30 + 4 * n, 1.2, 1.3, .97, .05); timbers(b, (*m, floor + 3), (a * .9, e * .9), 6 + 2 * n, z=(0, 3.5)); b.scars = None
        heaped(b, (a + 5, m[1] + e * .25, 0), (7, 11), 4., TONES, 5, 10); heaped(b, (-a - 5, m[1] - e * .3, 0), (7, 10), 3.6, TONES, 6, 8); strewn(b, rect(a + 3, e + 3, m), int(30 + 20 * f), TONES, (0, 11), seed=4); w = 9. if not gate else 6.
        lid = Roof((w, 7, 0), (1.5, 6, 6.), (0, 1.5), .8, sag=droop((6, 3, 5, 1.3))); b.on('body', lean=put((m[0] - 2, m[1] - .4 * e, floor + 2.6), turned(('y', 15), ('x', -7), ('z', 24)))); roofed(b, lid, tiles_, edge, rim, holes=[(w - 2, -5, 3.6), (4, 6, 3)], lost=dict.fromkeys(range(4), 1), sides=(0,), ridge=False, cols=11)
        b.on('body'); b.casts(rect(a - 1, e - 1, m), (floor - 1, floor + 4)); return b
    if b.ruin: [heaped(b, (q[0] * 1.32, q[1] * 1.03, 0), (6.5 if abs(q[0]) > 8 else 10, 10 if abs(q[0]) > 8 else 5), 4.4, TONES, 5 + i, 9) for i, q in enumerate(bites)]; b.floor(rect(a - 1.3, e - 1.3, m), floor + .3, torn(ASHEN))
    b.hurt and strewn(b, rect(a + 3, e + 3, m), int((34 if b.ruin else 18) * (.5 + f * .5)), TONES, (0, 9 if b.ruin else 6), seed=4, size=(1., 2.6 if b.ruin else 2.2))
    sag = k.pop('sag', None); lean = np.eye(4); b.tears = [(x, y, h.eaves + 1, r) for x, y, r in k.get('holes', ())]
    if b.ruin: lean = put((*m, h.eaves - fall), turned(('x', 2.6 if e < 50 else 1.6), ('y', -4))) @ put((-m[0], -m[1], -h.eaves))
    b.on('body', lean=lean); fine_ and b.stack(rect(a + .5, e + .5, m), [(h.eaves - 3.9, 0), (h.eaves + .2, 0)], beams(foot=h.eaves - 3.9, high=4.1, bright=1.05), w=.1)
    r = Roof(h.low, h.top, h.out, h.lift, h.gable, 1.14, m, sag, calm=.52, under=below(*STRIPS[house].get(state, STRIPS[house]['']), 2.3, ends=not h.gable) if fine_ else None); roofed(b, r, tiles_, edge, rim, wall=(a + .3, e + .3), crest_=dict(high=1.5 if not gate else 1.2, rise=.3, owl=.5 if gate else .62), beasts=2, **k); body(b, r); b.on('body'); b.casts(rect(a - .5, e - .5, m), (floor - 1, (h.eaves + 1) if fine_ else floor + 3)); return b

def gate_walls(b, wall, high, bites, red, fine_):
    """Two arched passages on each side and a door between them, a foot of marble"""
    holes = [q for s in (1, 3) for q in (opening(s, 26.4, 10., .6, 15.4, 5., 1.4, old_door, 1.1), opening(s, 26.4 - 17.7, 8.6, .6, 13., 4.3, 2.2, passage, 1.1), opening(s, 26.4 + 17.7, 8.6, .6, 13., 4.3, 2.2, passage, 1.1))]
    stone = lambda c: (marble()(c), np.multiply(c.col, V(1., .86, .58), out=c.col)); b.walls(wall, (-3, high), 3., holes, bites, paint=red, inside=torn(ASHEN), low=0, trim=stone, fine=.9); x, y = .2, .3
    white = marble(MARBLE * 1.02); [b.box((x + s * 12.2 - .7, x + s * 12.2 + .7), (y + u, y + v), (-3, 1.9), white, w=.15, fine=.8) for s in (1, -1) for u, v in ((-26.9, -22.7), (-12.7, -6.2), (6.2, 12.7), (22.7, 26.9))]; [b.box((x - 11.5, x + 11.5), (y + s * 26.4 - .7, y + s * 26.4 + .7), (-3, 1.9), white, w=.15, fine=.8) for s in (1, -1)]
    balustrade(b, [[(x + s * 12.6, y + u), (x + s * 12.6, y + v)] for s in (1, -1) for u, v in ((-26.2, -23.1), (-12.2, -6.7), (6.7, 12.2), (23.1, 26.2))], 1.9, 1.9, 3.2)
def platform(b, house, h, state, gone=0.):
    white = marble(); m, (X, Y) = h.mid, (20.2, h.wall[1] + 2.5)
    def stone(c): white(c); up = np.abs(c.N[:, 2]) < .5; c.lay(.4 * up * step(.5, .3, np.abs(c.c - 2.4) - .8), MARBLE * .74); k = c.col.copy(); paved()(c); top = c.N[:, 2] > .7; c.col = np.where(top[:, None], c.col, k)
    b.stack(rect(X + .35, Y + .35, m), [(-3, 0), (.9, 0), (1.2, .45), (3.9, .45), (4.3, 0), (5, 0)], stone, fine=.75); b.casts(rect(X, Y, m), (-2, 4.8)); spots = [(1, 0.)] if house == 'cbntmhvsh' else [(s, y) for s in (1, -1) for y in (-19.9, 0., 19.9)]; runs_ = []
    for s in (1, -1):
        ys = [y for k, y in sorted(spots) if k == s]; edges = [-Y] + [v for y in ys for v in (y - 4.7, y + 4.7)] + [Y]; runs_ += [[(m[0] + s * X, m[1] + u), (m[0] + s * X, m[1] + v)] for u, v in zip(edges[::2], edges[1::2])]; runs_.append([(m[0] - X, m[1] + s * Y), (m[0] + X, m[1] + s * Y)])
        for y in ys: stairs(b, put((m[0] + s * 29, m[1] + y, 0), turned(('z', 180 if s > 0 else 0))), 9.4, 5., 8.6)
    near = {'whole': [], 'damaged': [(20, -32, 6), (-20, 12, 5)], 'ruin': [(20, -30, 9), (-20, 14, 9), (6, Y, 9)], 'rubble': [(20, 30, 14), (-20, -14, 13), (20, -28, 8), (-6, Y, 9), (-20, 30, 7)]}[state]; balustrade(b, runs_, 5., 2.9, free=lambda x, y: all(math.hypot(x - q[0], y - q[1]) > q[2] for q in near), gone=gone, paint=sooty if b.hurt else None)
def hall_walls(b, house, h, wall, high, bites, red, free, fine_):
    b.walls(wall, (h.floor - .1, high), 1.3, bites=bites, paint=red, inside=torn(ASHEN), low=h.floor - .1, fine=.7); n, kinds = (5, ['lattice', 'open', 'open', 'open', 'lattice']) if house == 'cbntmhvfh' else (9, ['lattice', 'open', 'lattice', 'open', 'open', 'open', 'lattice', 'open', 'lattice']); top = h.eaves - 3.9 if fine_ else high - 1.5
    for side in (1, 3): bays(b, wall, side, n, (h.floor, top), kinds=kinds if side == 1 or house == 'cbntmhvfh' else None, gap=.6, r=.95, free=free)
KINDS = {k: functools.partial(seasons(make), k) for k in HALLS}
