# The reinforcement pad of the maps: a landing field with rings and yellow boxes, and beside it a watch tower on steel legs with a cabin, a dish that turns and a ramp that leads up to it. Who holds it gets tanks by air.
from buildings.tech_parts import *

REPLACES = models('zblndbay') | {'damaged': ['zblndbay_d', 'zblndbay_ds', 'zblndbay_dsn'], 'ruin': ['zblndbay_e', 'zblndbay_es']}
FIELD = [(-36.7, 22), (-36.7, -30), (-15.2, -51.5), (15.2, -51.5), (36.9, -30), (36.9, 22)]
PAVED, SHAFT, LEG, MID = rgb(131, 126, 114), rgb(142, 132, 116), rgb(74, 92, 92), (-22., 32.5)
CRACKED = {'whole': [], 'damaged': [(-19, -14, 9, 8), (22, -24, 7, 6), (9, 6, 5, 5)], 'ruin': [(-17, -12, 12, 10), (20, -26, 10, 9), (6, 8, 8, 7), (-27, 10, 7, 9), (26, 10, 7, 6)]}
BITES = {'whole': [], 'damaged': [(-14, 24, 6.5, 41)], 'ruin': [(-14, 24, 7.5, 39)]}
RAIL = {'whole': [], 'damaged': [(-8.8, 18.6, 7, 31)], 'ruin': [(-8.8, 20, 9, 30.5), (-35, 40, 11, 31)]}
BURNT = {'whole': [], 'damaged': [(-13, 23, 43, 7)], 'ruin': [(-13, 23, 42, 8), (-12, 20, 30, 6)]}
TIP = put((-22, 32.5, 30), turned(('x', 3), ('y', 8), ('z', -5))) @ put((22, -32.5, -30.2))          # in the ruin the cabin and its walk have slid and lean towards the field

def field(holes):
    def paint(c):
        """Old plates of concrete, two rings and their ticks in worn white, a yellow box with slanting lines on each side"""
        stained(PAVED, (12.2, 12.2), 4)(c); y = c.y + 14.5; r, flat = np.hypot(c.x, y), c.N[:, 2] > .8; old = step(.3, .5, cloud(c.P, .5, 12, 3)) * flat; a = np.degrees(np.arctan2(y, c.x)); n = np.floor(a / 15); c.lay(.35 * flat * (men.noise(np.c_[np.floor(c.x / 12.2), np.floor(c.y / 12.2), c.x * 0], 1.37, 5) > .6), PAVED * .78)
        white = np.maximum.reduce([step(.75, .5, np.abs(r - 8.3)), step(.8, .55, np.abs(r - 18.2))] + [step(.6, .4, np.abs(q)) * band(18, 23.5, np.abs(p), .2) for q, p in ((c.x, y), (y, c.x))]) * (.45 + .55 * (np.abs(a / 15 - n - .5) < .42)); c.lay(.9 * white * old, rgb(232, 230, 220))
        for s in (-1, 1): u, v = s * c.x - 26.4, c.y + 13.; d = np.maximum(np.abs(u) - 4.8, np.abs(v) - 20); k = np.maximum(step(.55, .35, np.abs(d)), (d < 0) * step(.55, .35, np.abs((v + u * s * .9) % 6.6 - 3.3))); c.lay(.88 * k * old, rgb(224, 194, 44))
        for x, h, w, l in ((17, 9, 5, 3.4), (-9, -42, 7, 2.6), (12, -41, 4, 3), (-31.5, 12, 2.6, 4)): d = np.maximum(np.abs(c.x - x) - w, np.abs(c.y - h) - l); c.lay(.4 * flat * step(.1, -.1, d), PAVED * .72); c.lay(.6 * flat * step(.3, .1, np.abs(d)), PAVED * .5)
        for i, (x, h, p, q) in enumerate(holes):                         # a crater with cracks that run out from it
            u, v = (c.x - x) / p, (c.y - h) / q; r = np.hypot(u, v); w = np.arctan2(v, u); ray = np.abs(((w * 7 / 2 / np.pi + .35 * (cloud(c.P, .35, i, 2) - .5) * 4) % 1) - .5); c.lay(.8 * flat * step(.05 + .02 / np.maximum(r, .1), .0, ray) * step(1.9, .5, r), PAVED * .3); c.lay(flat * step(.62, .3, r + .5 * (cloud(c.P, .4, 20 + i, 3) - .5)), rgb(58, 52, 46)); c.lay(.7 * flat * band(.45, .72, r + .5 * (cloud(c.P, .4, 20 + i, 3) - .5), .1), PAVED * 1.25)
        ruin = len(holes) > 3; scorched(c, [(x, h, p * 1.7, q * 1.4) for x, h, p, q in holes], .75 if not ruin else .42); blown(c, np.where(flat, c.edge, 0), .75 if not holes else .4)
        if holes: c.lay(.3 * flat * step(.3, .75, cloud(c.P, .05, 61, 3)), PAVED * .26); way = np.abs(cloud(c.P, .045, 62, 3) - .5); c.lay(.8 * flat * step(.011, .004, way), PAVED * .18); c.col = c.col * (1 + flat * (-.32 if not ruin else .14))[:, None]; c.bare = np.maximum(c.bare, flat)
    return paint
def wall_skin(c): stained(SHAFT, (40, 5.6), 5)(c); streaks(c, 47, .35, seed=4); streaks(c, 30, .35, seed=9)

def make(state='whole'):
    hurt, ruin = state != 'whole', state == 'ruin'; b = Building(stained(), state, ['BOX12'] + ['MESH02', 'MESH04'] * ruin, pages=2); b.soot = BURNT[state]; b.look |= {'whole': dict(bright=.92), 'damaged': dict(bright=.8, dusty=.4), 'ruin': dict(bright=.74, dusty=.4)}[state]; X, Y = MID; bites, torn_ = BITES[state], RAIL[state]
    b.stack(FIELD, [(-3, 0), (0, 0), (1.2, 2.6)], field(CRACKED[state]), w=.15, fine=1.1)
    for i, (x, y, p, q) in enumerate(CRACKED[state]): b.chunks((x, y, 1.2), (p * .9, q * .9), 5 + 3 * ruin, (.9, 2.4), stained(PAVED * .5, None), seed=i + 3)
    # The army's colour: a panel on the field, a hood on the cabin's roof, the foot of the pole
    b.on('HOUSECOLOR'); b.box((-15, -3.4), (11.6, 17.2), (.9, 1.5), army, w=.15); z = 44.6; tip = TIP if ruin else None
    b.on('HOUSECOLOR', lean=tip); b.stack(box(X - 4.9, X + 4.9, Y - 4.9, Y + 4.9), [(z, 0), (z + .8, 0), (z + 2.6, 2.)], army, w=.2); b.on('HOUSECOLOR'); b.stack(box(12.4, 18.8, 22.9, 29.3), [(-1, 0), (.6, 0), (5.2, 1.9)], army, w=.25); b.on('body')
    b.box((-15.8, -2.6), (10.8, 18.), (.8, 1.25), stained(PAVED * .6, None), w=.1); b.tube([(15.6, 26.1, 4), (15.6, 26.1, 31)], .38, rgb(120, 118, 110), 6)
    # The tower: splayed legs with braces, a shaft that widens, a walk with a parapet, the cabin
    for sx in (1, -1):
        for sy in (1, -1): x, y = X + sx * 6.6, Y + sy * 6.6; b.hull([(-1.2, 0), (1.2, 0), (1.2, 10), (-1.2, 10)], 2., worn_steel(LEG, 3, .6, (40., 40.)), at=[put((x + sx * 5.4, y, 0)) @ np.array([[1, 0, -sx * .58, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1.]]), put((x, y + sy * 5.4, 0)) @ np.array([[1, 0, 0, 0], [0, 1, -sy * .58, 0], [0, 0, 1, 0], [0, 0, 0, 1.]])]); b.box((x - 1.3, x + 1.3), (y - 1.3, y + 1.3), (-1, 9), worn_steel(LEG, 3, .6, (40., 40.)))
    c_ = [(X + sx * 6.6, Y + sy * 6.6) for sx, sy in ((1, 1), (-1, 1), (-1, -1), (1, -1))]; b.rods([((*c_[i], 1.), (*c_[(i + k) % 4], 8.4)) for i in range(4) for k in (1, 3)], .36, LEG * 1.1, 4)
    b.stack(box(X - 7.9, X + 7.9, Y - 7.9, Y + 7.9), [(8.3, 0), (20.4, 0)], wall_skin); b.stack(box(X - 8.4, X + 8.4, Y - 8.4, Y + 8.4), [(20.2, .6), (24.4, 0), (30.4, 0)], wall_skin); deck = box(X - 13.3, X + 13.3, Y - 13.5, Y + 13.5)
    b.on('body', lean=tip); b.stack(deck, [(29.9, .2), (31.2, 0)], stained(CREAM * .74, (7, 7), 3)); b.walls(deck, (30, 35.5), .9, (), torn_, paint=lambda c: (stained(CREAM * .74, (9, 40), 3)(c), streaks(c, 35, .4), c.lay(.7 * (c.N[:, 2] > .8), CREAM * .9))); q = X + 12.6, X - 12.6, Y + 12.8, Y - 12.8; rail = rgb(52, 54, 52)
    for a, e in (((q[0], q[2]), (q[1], q[2])), ((q[1], q[2]), (q[1], q[3])), ((q[1], q[3]), (q[0], q[3])), ((q[0], q[3]), (q[0], q[2]))):
        mid = (np.array(a) + e) / 2; lost = [t for t in np.linspace(0, 1, 9) if any(np.linalg.norm(np.array(a) + (np.array(e) - a) * t - p[:2]) < p[2] for p in torn_)]; ends = (0., 1.) if not lost else (0., min(lost) - .05) if min(lost) > .15 else (max(lost) + .05, 1.)
        if ends[1] - ends[0] > .1: b.railing([(*(np.array(a) + (np.array(e) - a) * t), 35.4) for t in ends], 2.4, 5, rail, .22)
    cabin = box(X - 8.4, X + 8.4, Y - 8.4, Y + 8.4); frame = rgb(186, 190, 182); b.walls(cabin, (31, 47.8), 1., [door(1, 8.4, 4.4, 31.2, 39.6, rgb(150, 158, 152), frame=.6)] + [window(i, 8.4, 3.6, 38.6, 41.6, (2, 1), True, frame=.3) for i in (0, 2, 3)], bites, paint=wall_skin, inside=rgb(92, 84, 72), trim=frame)
    for x, y, t in ((X, Y - 8.4, -90), (X, Y + 8.4, 90), (X - 8.4, Y, 180)):
        if not any(math.hypot(x - p[0], y - p[1]) < p[2] for p in bites): b.bar((0, -2.4, 0), (0, 2.4, 0), [(0, 42.8), (-1.9, 41.9), (-1.9, 41.6), (0, 42.4)], frame, at=put((x, y, 0), turned(('z', t))))
    b.roof(cabin, 45., 1.1, 2.8, 0., [p[:3] for p in bites], paint=stained(rgb(118, 110, 96), (6, 6), 6), edge=stained(CREAM * .86, None, 3))
    if hurt: b.floor(box(X - 7.6, X + 7.6, Y - 7.6, Y + 7.6), 31.3, rgb(56, 48, 40)); b.chunks((-11, 17, 1.2), (6, 5), 10 + 12 * ruin, (1.1, 3.2), stained(SHAFT, None), high=1.4, seed=8); b.bent([(-14.5, 27, 42), (-17, 24.3, 41)], 3)
    b.chunks((-9, 20, 31.3), (3, 3), 6, (.9, 2.), stained(SHAFT, None)) if hurt else None
    # The mast, its dish and the panel above it turn on the game's bones
    b.on('body'); b.tube([(-27.3, 27.8, 31.5), (-27.3, 27.8, 65)], .28, rgb(132, 130, 122), 5); grey = metal(rgb(190, 192, 186), rust=.3)
    b.on('CYLINDER02', True); b.dish((-29.2, 27.8, 52), 3.5, 180, 18, .34, lambda c: (c.lay(c.all, rgb(176, 180, 178)), c.lay(.5 * ridges(np.hypot(c.b, c.c), 1.8) ** 3, rgb(96, 100, 102))), rgb(120, 122, 120), 16); b.rod((-27.3, 27.8, 52), (-29., 27.8, 52), .3, rgb(110, 108, 100))
    b.on('BOX01', True); b.box((-28.5, -27.7), (24.5, 31.1), (57., 59.8), lambda c: (grey(c), c.lay((np.abs(c.LN[:, 0]) > .7) * step(.62, .5, np.hypot((c.b + 3.3) % 1.65 - .82, (c.c + 1.4) % 1.4 - .7)), DARK)), w=.1); b.on('body')
    # The ramp: from the field along its side and up to the tower, with a railing on its outer edge
    flag_ = stained(rgb(186, 180, 162), (7.8, 7.8), 8); b.box((-2.4, 11.2), (21., 51.5), (-2, 1.9), flag_); S = (-2.3, 46.3, 1.3), (-28.4, 46.3, 9.9)
    if not ruin: b.bar(*S, [(-5.2, -.9), (5.2, -.9), (5.2, .6), (-5.2, .6)], flag_)
    else: b.bar((-18., 46.3, 6.6), S[1], [(-5.2, -.9), (5.2, -.9), (5.2, .6), (-5.2, .6)], flag_); b.bar((-4., 47, 1.2), (-15, 45.6, .6), [(-5.2, -.7), (5.2, -.7), (5.2, .7), (-5.2, .7)], flag_); b.chunks((-14, 46, .2), (6, 6), 12, (1., 2.8), stained(PAVED, None))
    b.rods([((x, y, -.5), (x, y, 1.3 + (-2.3 - x) * .33)) for x in (-20.5, -27.) for y in (42.4, 50.2)], .7, LEG, 6); k = dict(paint=rail, r=.24); b.railing([(10.8, 23, 1.9), (10.8, 49.5, 1.9), (9., 51.1, 1.9), (-2.3, 51.1, 1.9)] + ([(-28.2, 51.1, 10.5)] if not ruin else []), 4.6, 5, **k)
    ruin or b.railing([(-28.2, 51.1, 10.5), (-28.2, 41.4, 10.5)], 4.6, 5, **k)
    hurt and sooted(b, .1 if not ruin else .15, 7)
    b.casts(FIELD, (-1, .8)); b.casts(box(X - 7.4, X + 7.4, Y - 7.4, Y + 7.4), (8, 30)); b.casts(box(X - 12.8, X + 12.8, Y - 13, Y + 13), (29.9, 34)); b.casts(box(X - 7.8, X + 7.8, Y - 7.8, Y + 7.8), (33, 47)); b.casts(box(-2, 10.8, 22, 51), (-1, 1.5)); return b
