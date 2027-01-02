# The victory memorial of a desert capital: a forearm of bronze comes up out of a broken ring of white stone, and its fist holds a curved sword. Two of them stand opposite each other, and their blades cross: cmbaghdadv and, turned round, cmbaghdadv2.
from houses.landmarks_parts import *

SIZE = 768
BRONZE, STEEL_, DARK_IRON, LEATHER, STONE_ = rgb(128, 100, 80), rgb(178, 181, 185), rgb(58, 56, 58), rgb(126, 44, 34), rgb(226, 220, 198)
GRIP, WAY, ACROSS, TURN = V(6., 3.9, 20.4), unit(V(.803, 0, .596)), unit(V(-.596, 0, .803)), V(0, 1., 0)                     # the middle of the grip, where the blade goes, up from it, and to the left
spot = lambda s, u, y: GRIP + WAY * s + ACROSS * u + TURN * y            # a place by the grip: along it, above it, to its left
STATES_ = {'whole': (99., 0., ()), 'damaged': (23.5, .16, ()), 'ruin': (17.5, .28, ()), 'rubble': (0., .24, ())}      # how far along x the blade still goes, how much smoke lies on it all, where its back is broken out (x, half as wide, what share of its width)
SECOND = {'whole': (99., 0., ()), 'damaged': (99., .16, ((32., 6., .42), (41, 3, .2))), 'ruin': (48., .28, ((37., 6., .42), (48, 4, .4))), 'rubble': (0., .24, ())}      # the other one breaks otherwise, as in the game: first the point of its neighbour sticks across it, then it is half as long, and its fist stays up to the last
FIRES = {'whole': (), 'damaged': [(22, 4, 32, 4.5), (9, 6, 25, 3.4), (-4, -4, 8, 5), (7, 7, 4, 4)], 'ruin': [(17, 4, 29, 5), (7, 6, 23, 5), (-3, -4, 9, 7), (7, 7, 4, 6), (3, -8, 3, 5)], 'rubble': [(2, 3, 7, 7), (-6, -5, 4, 6), (7, 6, 4, 6)]}

def bronze(c):
    """Bronze in the wind of the desert: brown, pale where the sun and the sand rub it, greenish in its folds"""
    c.lay(c.all, BRONZE, .55); c.col = c.col * (.8 + .46 * cloud(c.P, .13, 3, 3))[:, None]; c.lay(.5 * step(.1, .8, c.N[:, 2]), rgb(184, 156, 130)); run = cloud(c.P * V(1, 1, .2), .5, 8, 3); c.lay(.42 * step(.54, .72, run), rgb(96, 104, 84)); c.lay(.4 * step(.46, .3, run), rgb(80, 58, 46))
def steel_(c):
    """The old blade: hammered, nearly white where the sun falls on it, spotted with dark rust"""
    hammered = cloud(c.P, .62, 5, 2); c.lay(c.all, STEEL_, .30); c.col = c.col * (.80 + .30 * cloud(c.P, .09, 5, 3))[:, None] * (.84 + .34 * hammered)[:, None]; c.lay(.62 * step(.56, .68, cloud(c.P, .34, 15, 3)), rgb(112, 108, 104)); c.lay(.7 * step(.64, .72, cloud(c.P, .85, 25, 2)), rgb(70, 62, 58)); c.lay(.45 * step(.42, .30, cloud(c.P, .5, 35, 2)), rgb(236, 236, 232)); c.rough = np.where(cloud(c.P, .5, 45, 2) > .56, .6, c.rough)
def iron(c): c.lay(c.all, DARK_IRON, .62); c.col = c.col * (.7 + .6 * cloud(c.P, .4, 5, 3))[:, None]; c.lay(.35 * step(.58, .7, cloud(c.P, .8, 9, 2)), rgb(112, 84, 62)); c.lay(.30 * step(.3, .9, c.N[:, 2]), rgb(104, 100, 98))
def white_stone(c): c.lay(c.all, STONE_, .9); c.col = c.col * (.84 + .3 * cloud(c.P, .3, 5, 3))[:, None]; c.lay(.5 * step(.6, .68, cloud(c.P, .9, 6, 2)), rgb(128, 110, 84)); c.lay(.35 * step(3, 0, c.z), rgb(150, 128, 96))
def loft(b, rings, paint, n=14, close=(False, True), **k):
    """A smooth body through ovals: (middle, half its width as a vector, half its thickness as a vector)"""
    a = np.linspace(0, 2 * np.pi, n, endpoint=False); net = np.array([V(*m) + np.cos(a)[:, None] * V(*w) + np.sin(a)[:, None] * V(*t) for m, w, t in rings]); ends = [V(*rings[i][0])[None].repeat(n, 0)[None] for i in (0, -1)]; net = np.concatenate([ends[0]] * close[0] + [net] + [ends[1]] * close[1]); b.add(soft(net, True), paint, **k)

def blade(b, upto, gaps_=()):
    """Along its curve, as far as it still goes: back, ridge in the middle, edge. It is as thick as a wall in the middle and sharp on both sides"""
    low = np.array([(13.4, 22.8), (25.2, 30.9), (37.1, 39.3), (50.4, 47.9), (64., 55.9), (78.2, 63.4)]); up = np.array([(10.2, 27.9), (21.5, 35.9), (33.5, 44.2), (46.9, 52.5), (60.9, 60.1), (73., 64.3)]); t = np.linspace(0, 1, 23)
    def smooth(q): return men.curve(np.linspace(0, 1, len(q)), q[:, None, :], t)[:, 0]
    L, U = smooth(np.c_[low, 0 * low[:, 0]])[:, :2], smooth(np.c_[up, 0 * up[:, 0]])[:, :2]; keep = (L[:, 0] + U[:, 0]) / 2 <= upto; keep[:3] = True; L, U = L[keep], U[keep]
    for x, w, much in gaps_: k = much * np.clip(1.25 - np.abs(L[:, 0] * .5 + U[:, 0] * .5 - x) / w, 0, 1) * np.random.default_rng(int(x)).uniform(.7, 1.1, len(L)); U = U + (L - U) * k[:, None]
    if upto < 90: jag = V(1.6, 1.1); L[-1] += jag; U[-1] -= jag * .6
    row = lambda s, y: np.c_[L[:, 0] + (U[:, 0] - L[:, 0]) * s, np.full(len(L), 3.95 + y), L[:, 1] + (U[:, 1] - L[:, 1]) * s]; prof = [(0., 0.), (.16, .34), (.5, .56), (.66, .44), (.94, .5), (1., 0.)]
    for side in (1, -1):
        net = np.array([row(s, y * side) for s, y in prof]); n = np.zeros_like(net); g = unit(np.cross(np.gradient(net, axis=1), np.gradient(net, axis=0))); g = g * np.sign(g[..., 1:2] * side + 1e-9); n[:] = g
        def skin(c, side=side):
            steel_(c); q = np.stack([c.a, c.c], -1); far = np.linspace(0, len(L) - 1, 150); l, u = (np.stack([np.interp(far, np.arange(len(L)), e[:, k]) for k in (0, 1)], -1) for e in (L, U)); i = np.linalg.norm(q[:, None].astype('f4') - ((l + u) / 2)[None].astype('f4'), axis=-1).argmin(1); d = u[i] - l[i]; s = ((q - l[i]) * d).sum(1) / (d ** 2).sum(1); c.lay(.35 * step(.14, .06, s), rgb(232, 232, 230)); c.lay(.22 * step(.9, .98, s), rgb(84, 82, 82)); c.lies -= .3
        b.add([grid(net, n)], skin, fine=1.1)
    if upto < 90: e = np.array([(L[-1][0], 3.95, L[-1][1]), ((L[-1] + U[-1])[0] / 2, 4.5, (L[-1] + U[-1])[1] / 2), (U[-1][0], 3.95, U[-1][1]), ((L[-1] + U[-1])[0] / 2, 3.4, (L[-1] + U[-1])[1] / 2)]); b.add([face(e, WAY)], rgb(150, 150, 150), fine=1.)
    q = [(L[i], U[i]) for i in np.linspace(0, len(L) - 1, 6).round().astype(int)]; q = [(l + (u - l) * .16, u - (u - l) * .16) for l, u in q[:-1]] + [(L[-2] + (U[-2] - L[-2]) * .3, U[-2] - (U[-2] - L[-2]) * .3)]; b.throws(solid([[(l[0], 3.72, l[1]), (l[0], 4.18, l[1]), (u[0], 4.18, u[1]), (u[0], 3.72, u[1])] for l, u in q], 0))
SHARDS = (11.5, -9.5, -1.2, 11., 3.9, 24, 62, 32), (14., 7.5, -1.6, 9.5, 3.6, 42, 20, 200), (-11.5, 7.5, -1., 10., 3.7, 16, 70, 118), (12., -8., -1.5, 8.5, 3.4, 48, -25, -20), (3., 13., -.8, 7., 3., 14, 58, 75)        # pieces of the blade in the ground: where they stick in it, how long and wide, how far they rise, lie on their side and are turned
def shard(b, M, long, wide, seed=0):
    """A piece broken out of the blade, which has come down point first or edge first: its curve is still in it, one end is a splinter, the other jagged; rust and soot on it"""
    g = np.random.default_rng(40 + seed); t = np.linspace(0, 1, 7); w = wide * np.array([.72, .95, 1., .92, .74, .44, .05]) * (1 + .1 * g.uniform(-1, 1, 7)); mid = np.c_[long * t, .17 * long * t ** 2 + .25 * g.uniform(-1, 1, 7), .09 * long * np.sin(t * 2.6) * g.uniform(.5, 1.)]; thick = np.array([.42, .46, .46, .42, .36, .26, .05])
    def rusty(c): steel_(c); c.col = c.col * .58; c.lay(.66 * step(.44, .60, cloud(c.L, .42, 31 + seed, 3)), rgb(104, 66, 44)); c.lay(.5 * step(.56, .66, cloud(c.L, .9, 33 + seed, 2)), rgb(58, 42, 36)); c.lay(.45 * step(1.6, .1, c.a + 1.2 * (cloud(c.L, .8, 35, 2) - .5)), rgb(44, 38, 36)); c.rough = np.maximum(c.rough, .7); c.lies -= .6
    b.add(solid([[m + (0, q, 0) for m, q in ((c, -h / 2),)] + [c + (0, .06 * h, k)] + [c + (0, h / 2, 0)] + [c + (0, .06 * h, -k)] for c, h, k in zip(mid, w, thick)], .08), rusty, M, fine=1.2)
def hilt(b):
    """Grip wound with leather and wire, pommel, guard with curled ends"""
    M = along(spot(-9, 0, 0), spot(9, 0, 0))
    def wound_(c): c.lay(c.all, LEATHER, .8); k = np.abs(c.a / 1.15 - np.round(c.a / 1.15)) * 1.15; c.col = c.col * (1 - .55 * step(.24, .1, k))[:, None]; c.lay(step(.16, .08, np.abs(np.abs(c.a - 9.) - 4.6)), GOLD)
    b.throws(solid([[spot(s, u, y) for u, y in ((-h, -w), (-h, w), (h, w), (h, -w))] for s, h, w in ((-10.6, .9, .9), (-4.6, 1., 1.), (-4.3, 2.7, 1.9), (4.3, 2.7, 1.9), (4.6, 1.1, 1.), (8.6, 1.1, 1.))], 0)); b.throws(solid([[spot(7.6 + s, u, y) for s, y in ((-.55, -1.1), (.55, -1.1), (.55, 1.1), (-.55, 1.1))] for u, s in ((-7.2, 1.6), (-4.6, .1), (0., .4), (4.8, .4), (9.2, 1.4))], 0))          # the shadow of fist, grip and guard: without it that of the blade lies alone on the ground
    b.round([(0, 1.25), (17, 1.25)], M, wound_, 9, w=0, fine=.9); b.round([(-2.4, 0), (-2.3, 1.1), (-1.5, 2.1), (-.3, 2.2), (.5, 1.5)], M, iron, 8, w=.12, fine=1.); ends = [(-.3, 10.2), (1.5, 9.6), (1.7, 7.6), (.3, 5.4), (.4, 2.), (.4, -2.), (.1, -5.2), (1.6, -7.4), (3.6, -8.2), (4.7, -7.2)]; p = np.array([spot(7.9 + s, u, 0) for s, u in ends]); d = unit(np.gradient(p, axis=0)); n = np.cross(TURN, d); w = np.array([.7, .95, 1., 1., 1.15, 1.15, 1., 1., .95, .7])
    b.add(solid([[q + n_ * k * .9 + TURN * y for k, y in ((-.9, -1.5), (.9, -1.5), (.9, 1.5), (-.9, 1.5))] for q, n_, k in zip(p, n, w)], .2), iron, fine=1.2)
def fist(b):
    """Wrist, back of the hand, four fingers round the grip from above, the thumb over them"""
    w_, t_ = WAY, TURN; rings = [((-.2, .1, -1.), (5.8, 0, 0), (0, 5.4, 0)), ((.5, .1, 3.), (5.2, 0, .2), (0, 4.9, 0)), ((2.2, .2, 7.), (4.2, 0, -.4), (0, 3.9, 0)), ((3.8, .3, 11.), (3.2, 0, -.8), (0, 3., 0)), ((4.9, .5, 14.), (2.7, 0, -1.), (0, 2.5, 0)), ((5.5, .7, 15.9), 3.2 * w_ + (0, 0, -1.), 2.2 * t_), (spot(0, -3., -2.4), 4. * w_, 2. * t_), (spot(.1, -.9, -2.7), 4.5 * w_, 1.8 * t_), (spot(.2, 1.1, -2.5), 4.6 * w_, 1.6 * t_), (spot(.2, 2.3, -1.8), 4.4 * w_, 1.1 * t_)]
    loft(b, [(V(*m), V(*a), V(*c)) for m, a, c in rings], bronze, 16, fine=1.1)
    for i, s in enumerate((-3.5, -1.15, 1.2, 3.5)):
        a = np.radians((168, 140, 112, 84, 52, 20, -14, -46, -74)); r = np.array((2.2, 2.75, 3., 2.95, 2.85, 2.8, 2.6, 2.35, 1.9)) * (.96 if i in (0, 3) else 1.); th = np.array((1.1, 1.3, 1.2, 1.12, 1.18, 1.08, 1.02, .98, .7)) * (.92 if i == 0 else 1.); path = [spot(s + .12 * k * (.5 - i / 3), q * math.sin(u), q * math.cos(u) - .1) for k, (u, q) in enumerate(zip(a, r))]; b.add(soft(men.pipe(path, th, 7, up=tuple(WAY), close=(True, True)), True), bronze, fine=1.1)
    thumb = [spot(3.2, -3.9, -1.4), spot(4.4, -3.4, .8), spot(4.9, -2., 2.6), spot(4.2, -.4, 3.9), spot(2.9, .9, 4.1), spot(2., 1.6, 3.9)]; b.add(soft(men.pipe(thumb, [1.5, 1.6, 1.45, 1.3, 1.25, .8], 8, up=(.01, .02, 1), close=(True, True)), True), bronze, fine=1.1)
    b.throws(solid([[(x0 + x * r, y0 + y * r, z) for x, y in ngon(1, 7)] for x0, y0, r, z in ((0, 0, 4.4, 0), (3.6, .3, 2.8, 11), (5, .6, 2.2, 15), (6, 2.4, 3.6, 17.5), (6, 2.6, 3.4, 22.5))], 0))
def ring_(b, state):
    """What the arm has broken through: thick curved pieces of white stone that lean outwards, rubble inside"""
    g = np.random.default_rng(4); n = 9
    for i in range(n):
        if state == 'rubble' and i in (1, 4) or state == 'ruin' and i == 1: continue
        t = i * 2 * np.pi / n + g.uniform(-.1, .1); w = np.pi / n * g.uniform(.86, 1.02); high = g.uniform(5.2, 6.7) * (1 if state in ('whole', 'damaged') else g.uniform(.6, 1)); a = np.linspace(-w, w, 5) + t; peak = np.array((.62, .9, 1., .86, .58)) * g.uniform(.9, 1.1, 5); rows = []
        for z, r, k in ((-2., 7.3, 0.), (1.2, 7.5, 0), (.55, 8.3, 1), (1., 9.9, 1)): h = z if not k else np.maximum(high * z * (peak if z == 1. else 1), 1.4); rows.append(np.c_[r * np.cos(a), r * np.sin(a), np.broadcast_to(h, 5)])
        out = np.array(rows); inn = out * (1, 1, 1) - np.stack([np.cos(a), np.sin(a), 0 * a], -1)[None] * 1.3 + (0, 0, .3); n_ = men.normals(out, False); flip = np.sign((n_ * np.stack([np.cos(a), np.sin(a), 0 * a], -1)[None]).sum(-1, keepdims=True) + 1e-9); b.add([grid(out, n_ * flip)], white_stone); b.add([grid(inn, -men.normals(inn, False) * np.sign((men.normals(inn, False) * np.stack([np.cos(a), np.sin(a), 0 * a], -1)[None]).sum(-1, keepdims=True) + 1e-9))], white_stone, fine=.8)
        for o_, i_, no in ((out[-1], inn[-1], V(0, 0, 1)), (out[:, 0], inn[:, 0], V(math.sin(a[0]), -math.cos(a[0]), 0)), (out[:, -1], inn[:, -1], V(-math.sin(a[-1]), math.cos(a[-1]), 0))): b.add([grid(np.stack([o_, i_]), np.broadcast_to(no, (2, len(o_), 3)))], lambda c: (white_stone(c), np.multiply(c.col, .86, out=c.col)), fine=.9)
    b.heap((0, 0, -.2), 7.3, 1.9, wreckage((STONE_ * .8, rgb(150, 126, 92), STONE_ * .6), 4, 1.6), 3, 14, fine=.8); b.throws(solid([np.c_[flatly(ngon(r, 12)), np.full(12, z)] for r, z in ((5.8, -1.), (6.2, 1.2), (6.9, 2.5))], 0))

def make(house, state):
    second = house.endswith('2'); upto, film, gaps_ = (SECOND if second else STATES_)[state]; b = Landmark(bronze, state, FIRES[state], film, 512); b.quality = 82, 74; half = put(turn=turned(('z', 180))) @ put((0, .5, 0)) if house.endswith('2') else np.eye(4); b.on('body', lean=half)
    if house.endswith('2'): b.fires = [(-x, -y - .5, z, r) for x, y, z, r in b.fires]
    ring_(b, state)
    if state == 'rubble' and not second: b.on('body', lean=half @ put((1.5, -1., -7.), turned(('x', -24), ('y', 26))) @ put((-1, 0, -4)))
    fist(b); hilt(b)
    if upto: blade(b, upto, gaps_)
    if second and state == 'damaged': b.add(solid([[(s, u, h) for s, h in ((-15, -2.6), (-12, 2.7), (10, 2.5), (17, -1.4), (11, -2.9), (-4, -3.2))] for u in (-.5, .5)], .25), lambda c: (steel_(c), c.lay(.6 * step(-2., -2.6, c.c), rgb(206, 212, 220))), put((60.5, 5.1, 57.5), turned(('y', -94))), fine=1.)
    b.on('body', lean=half)
    if state != 'whole':
        for i, (x, y, z, l, w, up, side, turn) in enumerate({'damaged': (SHARDS[0],) if not second else (), 'ruin': SHARDS[1:3], 'rubble': SHARDS[2:5]}[state]): shard(b, put((x, y, z), turned(('x', side), ('y', -up), ('z', turn))), l, w, i)
        strewn(b, ngon(9, 12), {'damaged': 12, 'ruin': 20, 'rubble': 30}[state], (STONE_ * .9, STONE_ * .7, BRONZE * .8), (0, 7), seed=3, size=(.9, 2.3))
    b.on('body'); return b
def replaces(house, state): return [f'{house}_{LETTER[state]}'.rstrip('_')]
KINDS = {k: functools.partial(make, k) for k in ('cmbaghdadv', 'cmbaghdadv2')}
