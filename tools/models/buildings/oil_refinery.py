# The oil refinery of the maps: one large cream tank with a ring in the army's colour round its roof, two tall chimneys behind it, and in front three round tanks in a row under a catwalk.
from buildings.tech_parts import *

REPLACES = models('zbrefinery') | {'rubble': ['zbrefinery_r', 'zbrefinery_rs']}
TANK, BALL, STACK, RUSTY, RED = rgb(218, 214, 198), rgb(200, 210, 200), rgb(184, 180, 174), rgb(126, 92, 70), rgb(168, 104, 82)
BIG, R = (5.8, 19.), 20.2                                                # the large tank, and how large
CHIMNEYS = (((-26.9, 32.6), 61., 5.5), ((-27., 21.3), 51.5, 5.5)); BALLS = (-18.8, 0., 18.6)
BURNT = {'whole': [], 'damaged': [(16, 8, 30, 15), (20, 2, 12, 11), (19, -22, 18, 11), (-27, 30, 32, 9), (-6, -24, 20, 9), (0, 12, 28, 8)], 'ruin': [(12, 10, 30, 16), (20, 2, 10, 12), (0, -22, 17, 12), (-25, 26, 30, 10), (-10, 20, 30, 12)], 'rubble': [(8, 14, 9, 19), (-20, 22, 5, 15), (4, -20, 7, 18), (-22, -22, 5, 12)]}
TORN = {'damaged': [(-104, 24, .55)], 'ruin': [(-106, 24, .5), (100, 30, .5)], 'rubble': [(-70, 70, .97), (80, 60, .9), (170, 30, .8)]}
# Nothing is gone where the game's red lamps sit, or they would hang in the air: at -66, 42 and 158 degrees on the rim, and in the ruin three more, where its wall bulges (`bulge`) and on the lid that has sunk in
DOWN = {'damaged': [(-104, 15, .34)], 'ruin': [(-106, 20, .62)], 'rubble': [(-60, 74, .84), (70, 50, .72), (170, 60, .6)]}

def tank_skin(c):
    """Cream plates with their seams, rust that runs from them, a shade lower down"""
    metal(TANK, 5)(c); a = np.degrees(np.arctan2(c.y - BIG[1], c.x - BIG[0])); flat = c.N[:, 2] > .5; joints(c, (22.5, a, 4.), dark=.16, wide=.5); joints(c, (7.2, np.where(flat, 99., c.z), 6.), dark=.2, wide=.2); r = np.hypot(c.x - BIG[0], c.y - BIG[1]); c.lay(.3 * flat * band(10.6, 11.4, r, .2), rgb(196, 186, 160)); c.lay(.32 * ~flat * step(.5, .72, cloud(np.c_[a * .22, c.z * .06, a * 0], 1., 7, 2)), rgb(150, 116, 82)); c.lay(.3 * flat * step(.55, .72, cloud(np.c_[a * .16, r * .07, a * 0], 1., 9, 2)), rgb(168, 148, 116)); c.rough[:] = .7
def ball_skin(c): metal(BALL, 6)(c); joints(c, (60., np.degrees(c.s * 0 + np.arctan2(c.y + 19, c.x - BALLS[int(np.argmin([abs(np.median(c.x) - q) for q in BALLS]))])), 10.), dark=.2, wide=1.5); joints(c, (5.2, c.z, 3.6), dark=.22, wide=.2); c.lay(.28 * (c.N[:, 2] < .5) * step(.5, .7, cloud(np.c_[c.x * .5, c.y * .5, c.z * .07], 1., 8, 2)), rgb(150, 120, 88)); c.rough[:] = .6
def stack_skin(c): worn_steel(STACK, 7, .2, (4.4, 8.6))(c); c.lay(.7 * band(-.2, 2.6, c.s % 17.2, .1), rgb(122, 116, 114))
def ground(c): stained(OLD * 1.08, (12.2, 13.4), 6)(c); d = np.maximum(np.abs(c.x - 24.5) - 11.4, np.abs(c.y - 18.4) - 18.6); c.lay(step(.2, -.2, d), rgb(54, 52, 50)); c.lay(.8 * band(-.2, .7, d, .1), rgb(196, 184, 152)); e = np.maximum(np.abs(c.x + 14) - 19, np.abs(c.y + 1.4) - 1.6); c.lay(.7 * step(.2, -.2, e), rgb(74, 70, 64))
def board_skin(c): corrugated(rgb(92, 92, 94), 2.2)(c); c.lay(.8 * step(.9, .5, c.edge), rgb(140, 138, 130))

def bulge(P):
    """The ruined tank is pushed out towards the canopy of pipes and has sunk there."""
    d = P[:, :2] - BIG; r, a = np.hypot(*d.T), np.degrees(np.arctan2(d[:, 1], d[:, 0])); t = np.clip(P[:, 2] / 28.5, 0, 1.1) * step(3, 14, r); out = P.copy(); out[:, :2] += d / np.maximum(r, 1)[:, None] * (5.2 * step(-64, -46, a) * step(48, 20, a) * t * r / R)[:, None]; out[:, 2] -= 5. * np.exp(-((a - 16) / 24) ** 2) * t ** 2; return out

def chimney(b, at, high, r, part, lean=None):
    """part: 'whole', 'bent' (what stands above its platform leans), 'broken' (that lies on the ground), 'stump'"""
    x, y = at; mid = high * .57; top = {'whole': high, 'bent': mid, 'broken': mid, 'stump': 12.}[part]; prof = lambda a, e: [(a, r * 1.06), (a + 1.5, r), (e, r)]; coat = stack_skin
    b.box((x - 7, x + 7), (y - 6, y + 6), (-.5, 3.), stained(OLD * .9, None))
    def up(z0, z1, M, lip):
        b.round([(z0, r), (z1, r * .97)], M, coat, 14, w=0)
        if lip: b.round([(z1 - 1.2, r * .97), (z1 - 1.1, r * 1.05), (z1, r * 1.05), (z1, r * .78), (z1 - 5, r * .7)], M, lambda c: (c.lay(c.all, CREAM * 1.04), c.lay(step(.9, .84, np.hypot(c.b, c.c) / r), rgb(38, 32, 30))), 14, w=.1); b.round([(z1 - 5, r * .72), (z1 - 5, 0)], M, rgb(24, 20, 20), 14, w=0)
    M = put((x, y, 0), UP); up(1., top, M, part == 'whole'); deck = lambda z, M_: (b.round([(z - .8, r), (z - .6, r + 3.1), (z, r + 3.1), (z, r)], M_, lambda c: (metal(rgb(132, 126, 112), rust=.5)(c), joints(c, (1.6, c.t, 0), dark=.2)), 14, w=.1))
    if part in ('whole', 'bent', 'broken'):
        z = mid - 4; deck(z, M); b.railing([(x + (r + 2.7) * math.cos(q), y + (r + 2.7) * math.sin(q), z) for q in np.radians(np.arange(0, 361, 45))], 2.8, 9, rgb(104, 92, 80))
    if part == 'whole': b.ladder((x + r + .5, y - 2, 3), (x + r + .5, y - 2, high - 2), 2.2, RUSTY, 2.4)
    if part == 'bent': T = put((x, y, mid - .6), turned(('x', 0), *lean)); b.round([(0, r), (high - mid, r * .96)], T @ put((0, 0, 0), UP), coat, 14, w=0); n = high - mid; b.round([(n - 1.1, r * 1.04), (n, r * 1.04), (n, r * .78), (n - 5, r * .7), (n - 5, 0)], T @ put((0, 0, 0), UP), lambda c: (c.lay(c.all, CREAM * .8), c.lay(step(.9, .84, np.hypot(c.b, c.c) / r), rgb(34, 28, 26))), 14, w=0)
    if part in ('broken', 'stump'): shell(b, at, r, (top - 2, top + 3.5), coat, rgb(36, 30, 28), torn([(-60, 60, .9), (120, 40, .6)], 4), 20); b.round([(top - 1.5, r * .9), (top - 1.5, 0)], M, rgb(26, 22, 20), 14, w=0)
def lying(b, at, long, r, *turns, skin=stack_skin):
    """A piece of a chimney on the ground: hollow, torn at one end"""
    M = put(at, turned(*turns)); b.round([(0, r), (long, r)], M, skin, 14, w=0); b.round([(0, r), (0, r * .84), (4, r * .8), (4, 0)], M, rgb(40, 34, 30), 14, w=0); b.round([(long, 0), (long, r)], M, rgb(40, 34, 30), 14, w=0)

def ball(b, x, hurt):
    """A round tank on a collar. hurt: 0 whole, 1 dented and burst above, 2 only its lower half"""
    y, z, r = -19., 14.4, 10.; prof = [(r * math.sin(t), z + r * math.cos(t) * .98) for t in np.radians(np.linspace(0, 150, 13))]; b.round([(0, 6.8), (5.4, 6.2), (6.6, 6.2)], put((x, y, 0), UP), worn_steel(rgb(110, 104, 92), 3, .7), 12, w=.1)
    if not hurt: b.round([(q, a) for a, q in prof[::-1]], put((x, y, 0), UP), ball_skin, 20, w=0); return
    rings = [(max(a, .05), q) for a, q in prof if q > z - 9.]; high = [(a, q) for a, q in rings if q >= z - .1][::-1]; gone = torn([(-70, 50, .75), (110, 40, .4)], int(x) % 7); low = [(q, a) for a, q in rings if q <= z + .1][::-1]; b.round(low, put((x, y, 0), UP), ball_skin, 20, w=0); b.floor(ring(9., 20, 0, (x, y)), z - 3.6, rgb(36, 31, 28)); shell(b, (x, y), (8.9, 9.95), (z - 4, z + (.2 if hurt < 2 else 2.4)), ball_skin, rgb(52, 46, 42), torn([(-60, 70, .5), (130, 60, .4)], int(x) % 5 + 1) if hurt > 1 else None, 30); hurt < 2 and cap(b, (x, y), high, ball_skin, gone, 30)

def make(state='whole'):
    hurt, ruin, flat = state != 'whole', state in ('ruin', 'rubble'), state == 'rubble'; b = Building(worn_steel(), state, ['LADDER', 'RAILINGS', 'BOX01', 'BOX04', 'CYLINDER04'], pages=2); b.soot = BURNT[state]; b.look |= {'whole': dict(bright=.87), 'damaged': dict(bright=1., dusty=.3), 'ruin': dict(bright=.94, dusty=.3), 'rubble': dict(bright=.9, dusty=.3)}[state]; X, Y = BIG; dark = rgb(104, 96, 86)
    burns = [(24, -4, 12, 8), (-4, -35, 18, 7), (20, -35, 12, 6), (-32, 2, 7, 9)] * hurt + [(-12, 36, 10, 5), (-31, 0, 7, 10)] * ruin + [(6, 18, 26, 20), (30, -26, 9, 12)] * flat; b.slab(box(-36.5, 36.5, -40, 40), .6, 3, lambda c: (ground(c), scorched(c, burns)), fine=.8)
    # The large tank
    since = b.now(); wall = torn(DOWN[state], 3) if hurt else None; roof = torn(TORN[state], 5) if hurt else None; shell(b, BIG, R, (0, 28.5 if not flat else 17.), tank_skin, (rgb(62, 54, 46) if not flat else rgb(122, 114, 104)) if hurt else None, wall, 44)
    if not flat: cap(b, BIG, [(R, 28.4), (15, 31.2), (9, 34.4), (4.2, 36.7)] if state != 'ruin' else [(R, 28.4), (15, 29.4), (9, 27.4), (3.4, 25.2)], tank_skin, roof, 44); M = put((X, Y, 0) if state != 'ruin' else (4.4, 17., -11.6), UP); b.round([(35.6, 4.1), (39.9, 3.9), (40.2, 3.5), (39.5, 3.), (39.5, 0)], M, lambda c: (metal(rgb(150, 156, 156))(c), c.lay(step(3.2, 2.9, np.hypot(c.b, c.c)), rgb(70, 74, 78))), 14, w=.1)
    if hurt: b.floor(ring(R - .4, 30, 0, BIG), 7 if not flat else 2, lambda c: (c.lay(c.all, rgb(34, 29, 25)), blotch(c, 1.3, .6, .2), np.subtract(c.lies, 1, out=c.lies)))
    b.on('HOUSECOLOR01' if not flat else 'body'); edge = [(27.6, R + .05), (27.7, R + .4), (28.9, R + .4), (29.2, R - .7)]; a = np.radians(np.arange(0, 361, 6)); keep = ~(wall(np.degrees(a)) > .03) if hurt else np.ones(len(a), bool)
    if not flat:                                                         # the ring in the army's colour, where the wall still stands below it
        for run in np.split(np.nonzero(keep)[0], np.nonzero(np.diff(np.nonzero(keep)[0]) > 1)[0] + 1):
            if len(run) > 1: net = np.array([[(X + math.cos(q) * r, Y + math.sin(q) * r, z) for q in a[run]] for z, r in edge]); n = np.stack([np.cos(a[run]), np.sin(a[run]), 0 * a[run]], -1); b.add([grid(net[i:i + 2], np.stack([unit(n + V(0, 0, h))] * 2)) for i, h in ((0, -.3), (1, .55), (2, 1.6))], army)
    b.on('body')
    if state == 'ruin':                                                  # a piece of the roof stands up behind, torn off along its rim
        a = np.radians(np.linspace(68, 132, 9)); net = np.array([[(X + math.cos(q) * (R - 1) - math.cos(1.745) * s * .25, Y + math.sin(q) * (R - 1) * (1 - .016 * s) - s * .2, 27.6 + s * (.95 + .05 * math.sin(5 * q))) for q in a] for s in (0, 5, 10, 14.5 )]); b.add(both_sides(net), tank_skin); given_way(b, since, bulge)
    for q, z1 in ((-96, 28), (62, 28), (172, 28)) if not ruin else (): u = V(math.cos(math.radians(q)), math.sin(math.radians(q)), 0); b.ladder(V(X, Y, .6) + u * (R + 1), V(X, Y, z1) + u * (R + 1), 2.4, RUSTY, 2.2)
    if flat: mound(b, (X + 1, Y - 2, .5), 17, 6, rgb(104, 96, 84), seed=3); b.chunks((X + 2, Y - 3, 1), 17, 34, (1.6, 5.), worn_steel(TANK * .72, 4, .8), high=6); cap(b, (X - 3, Y + 3), [(13, 5.), (8, 9.5), (3.5, 12.), (.3, 12.6)], lambda c: (worn_steel(TANK * .7, 5, .8)(c)), torn([(-30, 60, .8), (150, 40, .6)], 2), 30)
    # The chimneys
    for (at, high, r), part, lean in zip(CHIMNEYS, {'whole': ('whole', 'whole'), 'damaged': ('bent', 'whole'), 'ruin': ('broken', 'bent'), 'rubble': ('stump', 'stump')}[state], ((('y', 15), ('z', -20)), (('y', 27), ('z', 14)))): chimney(b, at, high, r, part, lean)
    if state == 'ruin': lying(b, (-20, 37, 5), 17, 5.2, ('y', -10), ('z', -8))
    if flat: lying(b, (-31, 8, 4.6), 20, 5.2, ('y', 6), ('z', -74)); lying(b, (-22, 34.5, 5), 22, 5.1, ('y', -4), ('z', 2)); mound(b, (-27, 27, .5), (9, 12), 4, rgb(112, 102, 92), seed=5); b.chunks((-26, 26, 1), (10, 13), 20, (1.4, 3.6), stack_skin, high=4)
    # Three round tanks before a slanting wall of sheet, a catwalk on top of them, a walkway in front
    for x, h in zip(BALLS, {'whole': (0, 0, 0), 'damaged': (0, 0, 1), 'ruin': (1, 2, 1), 'rubble': (None, None, 1)}[state]):
        if h is None: continue
        if flat: k = (31, 38, .8); b.on('body', lean=put((x, -19 + k[0] * .1, 0), turned(('x', k[0]), ('y', k[1]))) @ np.diag([1, 1, k[2], 1.]) @ put((-x, 19, -2.5)))
        ball(b, x, h); b.on('body')
    if flat:                                                             # a tangle of pipes, rails and sheets over all of it
        g = np.random.default_rng(6)
        for i in range(13): x, y, t = g.uniform(-28, 28), g.uniform(-34, 30), g.uniform(0, 6.3); l = g.uniform(8, 17); z = g.uniform(1, 5); u = V(math.cos(t), math.sin(t), 0); b.tube([(x, y, z), V(x, y, z) + u * l * .5 + V(0, 0, g.uniform(1, 7)), V(x, y, z) + u * l + V(g.uniform(-3, 3), g.uniform(-3, 3), g.uniform(-1, 4))], g.uniform(.4, .85), [rgb(150, 146, 134), RUSTY, rgb(104, 100, 96), rgb(190, 158, 62)][i % 4], 5)
        for i in range(9):                                               # shells of the round tanks, torn apart
            x, y = g.uniform(-30, 12), g.uniform(-31, -8); M = put((x, y, g.uniform(1, 6)), turned(('x', g.uniform(-75, 75)), ('y', g.uniform(-60, 60)), ('z', g.uniform(0, 360)))); net = np.array([[(10 * math.cos(q) * math.cos(p), 10 * math.sin(q) * math.cos(p), 10 * math.sin(p) - 8.5) for q in np.linspace(0, 1.3 + .4 * (i % 3), 6)] for p in np.linspace(.75, 1.5, 5)]); b.add(both_sides(net), lambda c: (metal(BALL)(c), c.lay(.3 * step(.5, .7, cloud(c.P, .2, 9, 3)), rgb(120, 90, 66))), M)
        for i in range(11): x, y, t = g.uniform(-26, 26), g.uniform(-33, 22), g.uniform(0, 360); b.box((-5, 5), (-3.2, 3.2), (-.2, .2), [tank_skin, board_skin, stack_skin][i % 3], at=[put((x, y, g.uniform(2, 7)), turned(('x', g.uniform(-40, 40)), ('y', g.uniform(-30, 30)), ('z', t)))], w=.1)
    cut = {'whole': [(-30, 29)], 'damaged': [(-30, 29)], 'ruin': [(-30, -5), (11, 29)], 'rubble': [(-30, -12)]}[state]
    for x0, x1 in cut: b.bar((x0, 0, 0), (x1, 0, 0), [(-9.9, 0), (-3., 0), (-8.9, 16.4), (-9.9, 16.4)], board_skin); b.rods([((x, -2.9, .6), (x, -8.7, 16.6)) for x in np.arange(x0 + .6, x1, 7.2)], .45, rgb(132, 130, 122), 4)
    grate = lambda c: (metal(rgb(138, 126, 106), rust=.5)(c), joints(c, (1.7, c.x, 0), (1.7, c.y, 0), dark=.24, wide=.22)); rail = rgb(52, 50, 48)
    walk = {'whole': [((-21.5, 24.6), (21, 24.6))], 'damaged': [((-21.5, 24.6), (9, 24.6)), ((9, 24.6), (20, 17.))], 'ruin': [((-21.5, 24.6), (-10, 24.2)), ((-10, 24.2), (0, 9.))], 'rubble': [((4, 3.), (20, 12.))]}[state]
    for (x0, z0), (x1, z1) in walk: b.bar((x0, -19, z0), (x1, -19, z1), [(-2.2, -.6), (2.2, -.6), (2.2, 0), (-2.2, 0)], grate); [b.railing([(x0, y, z0), (x1, y, z1)], 3.4, 6, rail, .22) for y in (-16.9, -21.1)]
    for x0, x1 in {'whole': [(-30, 29.4)], 'damaged': [(-30, 29.4)], 'ruin': [(-30, 4)], 'rubble': [(-30, -18)]}[state]:
        b.box((x0, x1), (-31.3, -25.2), (8.4, 9.2), grate); b.box((x0, x1), (-31.5, -31.), (3.4, 9.6), lambda c: (corrugated(rgb(78, 76, 74), 2.2, rust=.5)(c), c.lay(.7 * step(.7, .4, c.edge), rgb(120, 112, 98))), w=.1); b.railing([(x0, -25.4, 9.2), (x0, -31, 9.2), (x1, -31, 9.2)], 5, 6.6, rail, .24); legs = np.arange(x0 + 1, x1, 9.5); b.rods([((x, -31, 9), (x, -38.8, .4)) for x in legs] + [((x, -31, 9), (x, -31, .4)) for x in legs] + [((x, -25.6, 9), (x, -25.6, .4)) for x in legs], .4, rgb(84, 76, 68), 4)
    if state == 'ruin': b.bar((5, -28, 7.), (27, -30, 1.4), [(-3, -.4), (3, -.4), (3, .4), (-3, .4)], grate)
    # Sheds, pipes, masts
    shed = lambda c: (bricks(RED, (4.4, 1.9))(c), c.lay((c.N[:, 2] > .8) * 1., RED * 1.12), blotch(c, 1.1, .86)); b.box((-30.5, -18), (8., 15.6), (0, 5), shed) if not flat else b.box((-30, -24), (9, 15), (0, 2.5), shed, top=.8)
    flat or b.box((29.6, 35.2), (-28.5, -10), (0, 8.3), shed); flat and b.box((29.6, 35), (-28, -18), (0, 3.6), shed, top=1.)
    b.pipe([(28.8, 1, 1.9), (28.8, 36, 1.9)], .8, rgb(150, 146, 134)); b.pipe([(33.4, 1, 1.5), (33.4, 30, 1.5), (26, 30, 1.5)], .6, rgb(190, 158, 62)); b.pipe([(14.6, 2.2, 1.9), (35.3, 2.2, 1.9)], .8, rgb(112, 122, 126)); b.pipe([(31.2, 2, 2.8), (31.2, -9, 2.8), (31.2, -11, 5.)], .7, rgb(150, 146, 134)); b.pipe([(-15, -1.4, 1.5), (30, -1.4, 1.5)], .7, rgb(190, 158, 62)) if not flat else None; b.pipe([(-32, -1.2, 1.5), (-17, -1.2, 1.5), (-17, 16, 1.5)], .7, rgb(112, 122, 126))
    [b.pipe([(23, y, 2.6), (35.2, y, 2.6)], .55, rgb(126, 120, 108), flanges=False) for y in (7.5, 12, 27.5, 33)]
    x, y = -31.4, -10.3; tip = None if not hurt else turned(('x', -9 if not ruin else -20), ('y', -5)); M = put((x, y, 0), tip); top = 56.3 if not flat else 20.; b.round([(0, 1.5), (4, 1.1), (top, .8), (top + .2, 0)], M @ put((0, 0, 0), UP), lambda c: (metal(RUSTY * 1.15, rust=.7)(c), joints(c, (9, c.a, 0), dark=.3)), 8, w=.1); flat or b.round([(46.4, 1), (46.5, 2.9), (47, 2.9), (47, .8)], M @ put((0, 0, 0), UP), rgb(132, 118, 100), 8, w=.1)
    b.box((x - 2.1, x + 2.1), (y - 2.1, y + 2.1), (0, 1.8), stained(OLD, None)); flat or b.tube([(34, 38, 0), (34, 38, 31)], .4, RUSTY, 5); ruin or flood(b, (33.4, 37.2, 30.4), -130)
    if hurt: mound(b, (23, 0, .5), (7, 4), 1.8, rgb(122, 114, 98), seed=2); b.chunks((22, -1, .6), (10, 6), 16 + 10 * ruin, (1.2, 3.6), worn_steel(TANK * .8, 4, .7), high=1.6); b.chunks((16, -33, .6), (14, 6), 10 + 12 * ruin, (1., 3.), worn_steel(BALL * .75, 4, .7), high=0)
    if ruin: b.chunks((-8, 0, .6), (24, 30), 24, (1.2, 3.6), worn_steel(STACK, 4, .7), high=0); b.bent([(12, 1, 18), (20, 5, 17), (0, -18, 13)], 3)
    hurt and sooted(b, {'damaged': .09, 'ruin': .28, 'rubble': .4}[state], 4)
    leaning(b, 0)
    b.casts(ring(R - .7, 16, 0, BIG), (-1, 28 if not flat else 8)); hurt or b.casts(ring(13, 12, 0, BIG), (27, 33)); [b.casts(ring(r - .6, 8, 0, at), (0, high if k == 'whole' else high * .57 if k != 'stump' else 12)) for (at, high, r), k in zip(CHIMNEYS, {'whole': ('whole', 'whole'), 'damaged': ('bent', 'whole'), 'ruin': ('broken', 'bent'), 'rubble': ('stump', 'stump')}[state])]
    [b.casts(ring(8.6, 8, 0, (x, -19)), (3, 21 if not flat else 11)) for x in BALLS]; flat or b.casts(ring(.7, 4, 45, (-31.4, -10.3)), (0, 55 if not hurt else 30)); return b
