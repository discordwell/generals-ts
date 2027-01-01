# Tents and awnings: canvas over poles, on maps with markets and camps.
from things.things import *

CANVAS_, DUST_ = rgb(138, 142, 118), rgb(150, 128, 78)

def canvas(colour, seed=1, folds=.16, burnt=0., under=.45):
    """Cloth: soft folds, sun-bleached above, dusty along its lower edge, dark where one looks up at it."""
    def skin(c):
        c.lay(c.all, colour * (1 + .3 * (cloud(c.P * V(1, 1, .5), .16, seed, 3)[:, None] - .5))); c.col = c.col * (1 + folds * np.sin(c.P @ V(1.1, .6, .3) + 2.5 * cloud(c.P, .12, seed + 2, 2)))[:, None]; c.lay(.35 * step(.6, .98, c.N[:, 2]), colour * 1.25); c.lay(.5 * step(3., .2, c.z), DUST_ * .8); c.lay((c.N[:, 2] < -.1) * (1 - under), colour * .3); c.rough[:] = .95
        if burnt: c.lay(burnt * step(.42, .6, cloud(c.P, .13, seed + 8, 3)), rgb(38, 34, 30))
    return skin

def both(net):
    """A cloth that one sees from above and from below."""
    P = np.asarray(net, float); n = kit.men.normals(P, False); n = n * (1 if n[..., 2].mean() > 0 else -1); return [grid(P + n * .05, n), grid(P - n * .05, -n)]

def awning():
    """Strips of cloth in faded colours sewn together and stretched over six poles, sagging between them."""
    v = Thing(size=512, side=.66, deep=.4, rim=.04, snow=.6); v.on('PMTENT01'); xs, ys = np.linspace(-18.9, 18.9, 13), np.linspace(-11.2, 11.8, 9); P = np.zeros((9, 13, 3))
    for i, y in enumerate(ys):
        for j, x in enumerate(xs): a, b = np.abs(x) / 18.9, (y - .3) / 11.5; P[i, j] = x, y, 16. - 1.9 * (1 - (2 * a - 1) ** 2) * (.4 + .6 * b * b) - .9 * (1 - b * b) + .25 * np.sin(x * 1.3 + y)
    strips = [mix(rgb(*q), rgb(66, 62, 52), .35) for q in ((88, 68, 42), (44, 60, 38), (62, 78, 64), (80, 46, 38), (56, 62, 68))]
    def cloth_(c):
        t = (c.y + 11.2) / 23 * 5 + .12 * np.sin(c.x * .5); n = np.clip(np.floor(t), 0, 4).astype(int); tone = np.array(strips)[n]; canvas(rgb(128, 128, 128), 3, .1)(c); c.col = c.col / (128 / 255) * tone; c.lay(.5 * step(.06, .02, np.abs(t - np.round(t))), rgb(60, 50, 40)); c.lay(.25 * step(.5, .8, cloud(c.P, .12, 12, 3)), DUST_)
    v.add(both(P), cloth_); hem = [[(x, y, P[i, j, 2]) for j, x in enumerate(xs)] for i, y in ((0, ys[0]), (8, ys[-1]))]; drop = lambda row: np.array([row, [(x, y * 1.01, z - 1.7 - .3 * (k % 2)) for k, (x, y, z) in enumerate(row)]])
    for row in hem: q = drop(row); n = V(0, np.sign(row[0][1]), .15); v.add([grid(q + n * s * .04, np.broadcast_to(unit(n * s), q.shape)) for s in (1, -1)], cloth_)
    wood = lambda c: (c.lay(c.all, DARK_WOOD * .9), worn(c, c.all, rgb(70, 56, 42), 3, .5, .5)); poles = [(x, y) for x in (-17.4, .1, 17.6) for y in (-10.2, 10.8)]; v.rods([((x, y, -.5), (x, y, 16.9)) for x, y in poles], .42, wood, 6); v.rods([((-17.4, y, 15.3), (17.6, y, 15.3)) for y in (-10.2, 10.8)], .22, wood); v.rods([((x, y, 15.6), (x * 1.06, y + 1. * np.sign(y), .1)) for x, y in poles if x], .1, rgb(150, 136, 104), 3); return v

def peaked(part, state='whole', colour=CANVAS_, lining=rgb(226, 184, 92)):
    """A square tent: one pole in its middle, its corners pulled out and up, its sides parted like curtains. damaged: it sags, with holes burnt in it. ruin: it lies on the ground."""
    def make():
        v = Thing(size=512, side=.64, deep=.36, rim=.03); v.on('body'); k = {'whole': 1., 'damaged': .66, 'ruin': .3}[state]; burnt = {'whole': 0., 'damaged': .5, 'ruin': .9}[state]; colour_, lining_ = (colour, lining) if state != 'ruin' else (colour * .24, lining * .2); g = np.random.default_rng(6); n = 24; rows = []
        for t in (0., .1, .28, .5, .74, 1.):                             # from the top of the pole out to the hem: the four corners stand out, and between them it hangs in
            ring = []
            for i in range(n): w = 2 * np.pi * i / n + np.pi / 4; c4 = abs(np.cos(2 * (w - np.pi / 4))) ** 1.6; square = 12.4 / max(abs(np.cos(w)), abs(np.sin(w))); far = .3 + t * (square * (.9 + .1 * c4) - .3); z = (13.9 - 9.2 * t ** .72 + 2. * c4 * t ** 2 + 3. * (1 - c4) ** 2 * t ** 3 - .7 * (1 - c4) * np.sin(np.pi * t)) * k + (g.uniform(-.8, .8) * (1 - k) * t); ring.append((np.cos(w) * far - .3, np.sin(w) * far, max(z, .35)))
            rows.append(ring)
        rows = np.array(rows); top = np.concatenate([rows, rows[:, :1]], 1); v.add(both(top), canvas(colour_, 4, .1, burnt)); hem = top[-1]
        walls_ = np.array([hem, [(x * .93, y * .93, z * .5) for x, y, z in hem], [(x * .95 + .5 * np.sin(i * 1.9), y * .95 + .5 * np.cos(i * 1.9), .05) for i, (x, y, z) in enumerate(hem)]]); gap = [(0, 14), (16, 24)] if state != 'ruin' else []          # in front the curtains are parted
        for a, b in gap: q = walls_[:, a:b + 1]; no = kit.men.normals(q, False); no = no * np.sign((no[..., :2] * q[..., :2]).sum(-1, keepdims=True).mean()); v.add([grid(q + no * s * .05, no * s) for s in (1, -1)], canvas(lining_, 9, .25, burnt, .8))
        v.rods([((-.3, 0, 0), (-.3, 0, 14. * k + .1))] + [((x, y, 0.), (x, y, z)) for x, y, z in (hem[i] for i in (0, 6, 12, 18))], .28, DARK_WOOD * (1 - .5 * burnt), 5)
        if state != 'ruin': door = np.array([[(x * .84, y * .8, z_) for x, y, _ in hem[14:17]] for z_ in (.1, 6.2 * k)]); v.on('lamp'); v.add([grid(door, np.broadcast_to(V(0, -1., 0), door.shape))], lambda c: (c.lay(c.all, rgb(150, 104, 48)), c.lay(.6 * step(2., 5.5, c.z), rgb(74, 48, 28)))); v.on('body')
        if state != 'ruin': v.rods([((x, y, z), (x * 1.0 + np.sign(x) * .9, y * 1.0 + np.sign(y) * .9, 0.)) for x, y, z in (hem[i] for i in (0, 6, 12, 18))], .1, rgb(150, 136, 104), 3)
        v.replaces = [part.lower() + q for q in ('', 'n', 's', 'sn')] if state != 'whole' else [part.lower() + q for q in ('', '_n', '_s', '_sn', '_g', '_ng', '_sg', '_sng')]
        if state == 'damaged': v.replaces += [part.lower() + q for q in ('g', 'ng', 'sg', 'sng')]
        v.without = ['solid']; return v
    return make

def six_sided():
    """A low, round-shouldered tent of brown hides with six sides, dark seams and a door."""
    v = Thing(size=512, side=.78, deep=.4, rim=.03); v.on('body'); a = np.arange(6) * np.pi / 3; ring = lambda r, z: np.array([(np.cos(w) * r * 1.17, np.sin(w) * r * .97, z) for w in a])
    def hide(c):
        w = np.arctan2(c.y / .97, c.x / 1.17) * 3 / np.pi; far = np.hypot(c.x, c.y); canvas(rgb(136, 96, 76), 5, .05)(c); c.lay(.7 * step(.46, .6, cloud(c.P, .1, 7, 2)), rgb(142, 72, 48)); c.lay(.5 * step(.52, .64, cloud(c.P, .13, 17, 2)), rgb(150, 138, 108))
        d = np.minimum(np.abs(w - np.round(w)) * far, np.minimum(np.abs(c.z - 4.8), np.abs(c.z - 11.2)) * 1.3); c.lay(.6 * step(.5, .2, d), rgb(84, 52, 42)); side, out = c.x * .5 + c.y * .87, c.x * .87 - c.y * .5; c.lay((np.abs(side) < 2.8 * step(9., 2., c.z) + .5) * (out > 8) * step(8.2, 7.9, c.z), rgb(38, 34, 30))          # the door, in the middle of one side
    v.add(solid([ring(16.5, 0), ring(15.9, 4.6), ring(9.6, 11.2), ring(.4, 15.6)], .6), hide); out, along_ = V(.87, -.5, 0), V(.5, .87, 0); q = np.array([[out * (16.9 - .12 * z) + along_ * s * w + V(0, 0, z) for s in (-1, 1)] for z, w in ((.1, 1.7), (4.2, .5))]); v.on('lamp'); v.add([grid(q, np.broadcast_to(out, q.shape))], rgb(112, 78, 40)); v.on('body'); v.replaces, v.without = ['cbttent02' + q for q in ('', '_n', '_s', '_sn', '_g', '_ng', '_sg', '_sng')], ['solid']; return v

ALL_HOURS = lambda name, state: [name + q for q in ('', '_n', '_s', '_sn', '_g', '_ng', '_sg', '_sng')] if state == 'whole' else [f'{name}_d{q}' for q in ('', 'n', 's', 'sn', 'g', 'ng', 'sg', 'sng')] if state == 'damaged' else [f'{name}_e{q}' for q in ('', 'n', 's', 'sn')]
BURNT = {'whole': 0., 'damaged': .6, 'ruin': .9}

def yurt(state='whole'):
    """A round house of pale felt: an upright wall, a low dome bound with a net of brown straps, a red wheel in its roof where the smoke goes out, and a door of wood below it. damaged: one side has sunk, with burnt holes. ruin: the felt lies over what is left of its frame."""
    def make():
        v = Thing(size=512, side=.8, deep=.42, rim=.03, snow=.7); v.on('body'); v.replaces, v.without = ALL_HOURS('cbttent01', state), ['solid']; burnt, n, g = BURNT[state], 24, np.random.default_rng(8); w = np.arange(n) * 2 * np.pi / n; flat = {'whole': 0., 'damaged': .45, 'ruin': .78}[state]
        sink = lambda x, y: 1 - flat * (1. if state == 'ruin' else step(-10., 12., x * .8 - y * .6)) * (1 + .25 * np.sin(x * .5) * np.cos(y * .6) * burnt); ring = lambda r, z: np.array([(np.cos(q) * r, np.sin(q) * r, max(z * sink(np.cos(q) * r, np.sin(q) * r), .1)) for q in w])
        def felt(c):
            r, a = np.hypot(c.x, c.y), np.arctan2(c.y, c.x); canvas(rgb(226, 200, 168), 5, .04, burnt)(c); c.lay(.45 * step(.5, .68, cloud(c.P, .12, 7, 2)), rgb(206, 150, 112)); c.lay(.3 * step(.5, .66, cloud(c.P, .3, 17, 3)), rgb(178, 140, 108)); k = a * 6 / np.pi; way = (16.4 - r) / 5.2; d = np.minimum(np.abs((k + way) % 2 - 1), np.abs((k - way) % 2 - 1)) * r * np.pi / 6 * .7; strap = np.maximum(step(.5, .25, np.where(r > 4., d, 9.)) * (c.N[:, 2] > .3), step(.5, .3, np.abs(c.z / np.maximum(sink_(c), .2) - 6.7)))
            box_ = np.maximum(np.abs((k + .5) % 2 - 1) * r * np.pi / 6, np.abs(r - 10.6)) < 1.5; c.lay(.5 * box_ * (chance(np.floor((k + .5) / 2), 0 * k, 4) > .45) * (c.N[:, 2] > .3), rgb(190, 148, 104)); c.lay(.85 * strap, rgb(112, 84, 64))
        sink_ = lambda c: 1 - flat * (1. if state == 'ruin' else step(-10., 12., c.x * .8 - c.y * .6)); net = np.array([ring(r, z) for r, z in ((16.3, 6.7), (14.2, 9.6), (11.2, 11.2), (8.4, 12.4), (5.4, 13.9), (2., 15.4), (.02, 15.8))]); dome_ = soft(net, True); v.add(dome_, felt); up = ring(16.3, 6.9); low = ring(16.1, 0) * V(1, 1, 0) + V(0, 0, -.3); v.add(soft(np.array([low, up]), True), felt)
        tilt = {'whole': 27, 'damaged': 31, 'ruin': 12}[state]; at = put((0, -5.6, 13.9 * float(sink(0, -5)) + .2), turned(('x', tilt)))          # the wheel in the roof, tipped to the front
        def wheel(c): q, a = np.hypot(c.a, c.b), np.arctan2(c.b, c.a); c.lay(c.all, rgb(36, 28, 26)); c.lay(np.maximum(q > 2.9, np.minimum(np.abs(c.a), np.abs(c.b)) < .32) * 1., rgb(176, 62, 44) * (1 - .6 * burnt)); c.rough[:] = .8
        v.add(lathe([(0, 3.9), (.55, 3.8), (.6, 0)], 16, 0.), wheel, at @ put((0, 0, 0), UP)); hood = np.array([[(np.cos(q) * r, np.sin(q) * r * .9, h * np.sin(q)) for q in np.linspace(.15, np.pi - .15, 9)] for r, h in ((5.2, .1), (4.4, 2.1), (3.4, 2.5))]); v.add(both(hood), canvas(rgb(212, 180, 146), 6, .08, burnt), at)
        if state != 'ruin':
            wood = lambda c: (c.lay(c.all, rgb(206, 142, 62) * (1 - .5 * burnt)), worn(c, c.all, rgb(120, 74, 40), 3, .5, .5)); [v.add(block(a, 1.1, h, .12), wood, put((x, -16.1, z))) for x, a, h, z in ((-3.3, .9, 6.3, 0), (3.3, .9, 6.3, 0), (0, 7.5, .9, 6.))]; v.add(block(5.8, .5, 6.1, .05), rgb(44, 38, 32), put((0, -16.3, 0))); [v.add(block(3.6, .5, 4.4, .1), lambda c: (c.lay(c.all, rgb(216, 196, 168)), c.lay(.6 * (np.abs(np.hypot(c.a * .8, c.c - 1.7) - 1.1) < .28), rgb(140, 98, 70))), put((s * 6.3, -15.3, .5), about('z', s * 23))) for s in (-1, 1)]
            v.on('lamp'); door = np.array([[(x, -16.62, z) for x in (-1.5, 1.5)] for z in (.2, 5.4)]); v.add([grid(door, np.broadcast_to(V(0, -1., 0), door.shape))], lambda c: (c.lay(c.all, rgb(96, 66, 36)), c.lay(.7 * step(1.4, 3.6, c.z), rgb(50, 38, 28)))); v.on('body')
        if state != 'whole': v.rods([((x, y, .2), (x * .55, y * .5, h)) for x, y, h in ((9, -8, 8.), (14, 2, 7.), (6, 12, 6.5), (-3, -9, 5.))[:4 if state == 'ruin' else 2]], .3, rgb(70, 48, 34), 5)
        return v
    return make

def long_tent(state='whole'):
    """A long tent of sewn hides with two peaks: it sags between them, its hem is drawn out to pegs by ropes, and it has two doors with coloured edges."""
    def make():
        v = Thing(size=512, side=.7, deep=.4, rim=.03, snow=.7); v.on('body'); v.replaces, v.without = ALL_HOURS('cbttent04', state), ['solid']; burnt, g = BURNT[state], np.random.default_rng(9); k = {'whole': 1., 'damaged': .74, 'ruin': .3}[state]; xs, ts = np.linspace(-34, 41, 27), np.array([-1, -.93, -.85, -.75, -.64, -.5, -.3, 0, .3, .5, .64, .75, .85, .93, 1]); P = np.zeros((15, 27, 3))
        for j, x in enumerate(xs):
            q = (x - 3.5) / 37.5; high = (13. - 2.9 * np.exp(-((x - 3.5) / 4.) ** 2) - .009 * min((x + 15.5) ** 2, (x - 22.5) ** 2)) * (k if state != 'damaged' or x < 2 else .5); fold = 1 - 2 * abs(((x - 3.5) / 12.5) % 1 - .5) * 2; wide = 17.3 * (1 - .5 * abs(q) ** 6) - 1.9 * fold; ends = max(0., 1 - abs(q) ** 7)
            for i, t in enumerate(ts): z = high * ends * ((.86 + .14 * (abs(t) / .45) ** 2) if abs(t) < .45 else ((1 - abs(t)) / .55) ** 1.05) * (1 - .1 * fold * min(1, abs(t) * 2)) + .25; P[i, j] = x, t * wide - .6, max(z + (g.uniform(-.5, .5) if state != 'whole' and abs(t) < .9 else 0), .12)
        def hide(c):
            canvas(rgb(188, 172, 142), 8, .07, burnt)(c); u, w = c.x / 7.2 + .3 * np.floor(c.y / 6.), c.y / 6.; n, m = np.floor(u), np.floor(w); who = chance(n, m, 5); d = np.maximum(np.abs(u - n - .5) * 7.2 - 1.1 - 1.3 * chance(n, m, 7), np.abs(w - m - .5) * 6 - 1. - 1. * chance(n, m, 9)); c.lay(.8 * (who > .74) * step(.2, -.1, d), np.where((who > .87)[:, None], rgb(176, 116, 74), rgb(150, 120, 86))); c.lay(.5 * (who > .74) * step(.35, .1, np.abs(d)), rgb(96, 76, 54)); c.lay(.5 * step(.5, .7, cloud(c.P, .14, 7, 3)), rgb(150, 132, 104)); c.lay(.45 * step(.6, .74, cloud(c.P, .2, 27, 3)), rgb(112, 76, 54))
        v.add(both(P), hide); rope = rgb(150, 132, 98); pegs = [(x, s * 17., x * 1.07, s * 24.5) for x in (-28, -15, -3, 10, 22, 35) for s in (-1, 1)] + [(-33, 0, -41, 1), (40, 0, 49, 0)]
        if state != 'ruin': v.rods([((a, b, 3.2 * k if abs(b) > 1 else 2.), (x, y, 0.)) for a, b, x, y in pegs[::1 if state == 'whole' else 2]], .2, rope, 4); v.rods([((x, y, 8.), (x, y, z * k + .2)) for x in (-15.5, 22.5) for y, z in ((-10.5, 12.3), (9., 12.3))], .32, DARK_WOOD, 5)
        for x in (-9., 16.) if state != 'ruin' else ():                        # the doors: dark, in a frame with a zigzag of green and red
            z0 = 9. * (k if x < 2 or state == 'whole' else .5); frame = np.array([[(x + a, -20.2 + .72 * z, z) for a in (-3.5 * (1 - .3 * z / z0), 3.5 * (1 - .3 * z / z0))] for z in (.1, z0)]); no = unit(V(0, -1., .72))
            def edge_(c, x=x, z0=z0): u, w = np.abs(c.x - x), c.z / z0; rim_ = np.maximum(u / (3.5 * (1 - .3 * w)), w * .98); zig = np.abs((c.z * .9 + u * .8) % 2 - 1); c.lay(c.all, rgb(46, 40, 34)); c.lay((rim_ > .56) * 1., np.where((zig > .5)[:, None], rgb(74, 96, 66), rgb(206, 180, 134)) * (1 - .5 * burnt)); c.lay((rim_ > .92) * 1., rgb(150, 124, 88))
            v.add([grid(frame, np.broadcast_to(no, frame.shape))], edge_, fine=1.5)
        return v
    return make

ALL = {'pmtent01': awning, 'cbttent03': peaked('CBTTENT03'), 'cbttent03_d': peaked('CBTTENT03_D', 'damaged'), 'cbttent03_e': peaked('CBTTENT03_E', 'ruin'), 'cbttent02': six_sided, **{f'cbttent0{n}' + end: make(state) for n, make in ((1, yurt), (4, long_tent)) for end, state in (('', 'whole'), ('_d', 'damaged'), ('_e', 'ruin'))}}
