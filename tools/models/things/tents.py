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

ALL = {'pmtent01': awning, 'cbttent03': peaked('CBTTENT03'), 'cbttent03_d': peaked('CBTTENT03_D', 'damaged'), 'cbttent03_e': peaked('CBTTENT03_E', 'ruin'), 'cbttent02': six_sided}
