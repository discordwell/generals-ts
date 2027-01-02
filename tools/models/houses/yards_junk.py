# Heaps of wrecked cars, as they lie about in junk yards and at the edge of towns: four on each other in one, three in the other. Each is burnt out and crumpled: its windows are open holes with bent posts between them, its roof is beaten in, its bonnet stands up or is gone, here and there a wheel is off. They keep their colour between soot and rust: silver, yellow, black, dark blue; a round small one all orange with rust, a bright blue one.
# A car has 500 triangles. X is ahead.
from houses.yards_parts import *

TYRE_, RIM_, BARE = rgb(38, 37, 36), rgb(104, 100, 96), rgb(128, 120, 112)

def line(x, *points): p = sorted(points); return np.interp(x, [q[0] for q in p], [q[1] for q in p])
class Wreck:
    """long, wide, high; hood, screen, roof, rear, boot: x of where the windscreen begins, where the roof begins and ends, where the rear window ends, in parts of its length from the nose; belt: how high the body is; round_: a bulge of bonnet and tail, as of a small old car"""
    def __init__(w, long=17., wide=7.2, high=5.4, screen=.30, roof=.42, rear=.72, boot=.84, belt=3.3, ends=(2.5, 2.9), colour=BARE, soot=.5, rust=.4, round_=0., seed=1, crush=.5, arch=1.65, taxi=None, flat=None, nose=.8, beaten=1.1, bonnet=0, lost=(), beside=()):
        """nose: how far its front is pushed in; beaten: how deep its roof; bonnet: 0 on it, 1 stands up, 2 gone; lost: wheels that are off, (.17 or .80, side); beside: where a wheel lies, (x, y, z, how far it leans)"""
        w.__dict__.update({k: q for k, q in locals().items() if k != 'w'})
    def nets(w):
        """Its body: sections from nose to tail, each from sill to sill over the top. All heights before it is crushed"""
        L, W = w.long, w.wide / 2; xs = np.array([0, .035, .16, w.screen, w.roof, (w.roof + w.rear) / 2, w.rear, w.boot, .94, .985, 1.]); rows = []
        for i, t in enumerate(xs):
            deck = line(t, (0, w.ends[0] - .9), (.035, w.ends[0]), (w.screen, w.belt + .1), (w.boot, w.belt + .1), (.985, w.ends[1]), (1., w.ends[1] - .9)) + w.round_ * math.sin(np.pi * np.clip(t / w.screen, 0, 1)) * (t < w.screen) + w.round_ * 1.2 * math.sin(np.pi * np.clip((1 - t) / (1 - w.boot), 0, 1)) * (t > w.boot); top = line(t, (w.screen, deck), (w.roof, w.high - .12), ((w.roof + w.rear) / 2, w.high), (w.rear, w.high - .15), (w.boot, deck)) if w.screen < t < w.boot else deck
            k = line(t, (0, .76), (.035, .88), (.16, 1), (.9, 1), (.985, .88), (1., .78)); in_ = .80 if top > deck + .3 else .93; y = W * k; x = L / 2 - t * L
            rows.append([(x, -y * .93, .7), (x, -y, 1.5), (x, -y * .99, deck - .55), (x, -y * .94, deck), (x, -y * (in_ + .02), deck + (top - deck) * .75), (x, -y * in_ * .78, top), (x, 0, top + .12), (x, y * in_ * .78, top), (x, y * (in_ + .02), deck + (top - deck) * .75), (x, y * .94, deck), (x, y * .99, deck - .55), (x, y, 1.5), (x, y * .93, .7)])
        return np.array(rows, float)
    def build(w, b, M):
        g = np.random.default_rng(w.seed); held = b.lean; b.on('body', lean=M); P = w.nets(); L, W = w.long, w.wide / 2; shape = P.shape; u = P.reshape(-1, 3); bend = cloud(u, .16, w.seed, 2) - .5; side = cloud(u * (1, 1, .6), .28, w.seed + 5, 2) - .5
        high = np.clip((u[:, 2] - 1.5) / (w.high - 1.5), 0, 1); u = u - np.c_[0 * bend, 0 * bend, w.crush * high * (.5 + 2.2 * np.clip(bend, -.2, .5) * 2)] + np.c_[0 * side, side * w.crush * 1.5 * (np.abs(u[:, 1]) > .3), 0 * side]; P = u.reshape(shape)
        if w.flat is not None: x, r, d = w.flat; P[..., 2] = np.maximum(P[..., 2] - d * np.exp(-((P[..., 0] - x) / r) ** 2) * np.clip(P[..., 2] - 2., 0, 1), .7)
        for rows, way in ((range(0, 3), -1), (range(9, 11), 1)):         # its nose and its tail have been pushed in, more at one side
            hit = w.nose * (1 if way < 0 else .5)
            for i in rows: k = (3 - i if way < 0 else i - 8) / 3; P[i, :, 0] += way * k * hit * (.8 + .9 * np.sin(P[i, :, 1] * .5 + w.seed)); P[i, 2:11, 2] += .35 * hit * g.uniform(-1, .7, 9) * k
        def paint(c):
            t, z, y = (L / 2 - c.L[:, 0]) / L, c.L[:, 2], np.abs(c.L[:, 1]); wall = step(.55, .75, np.abs(c.LN[:, 1])); belt = w.belt - w.crush * .3; n, m = cloud(c.P, .24, w.seed + 3, 3), cloud(c.P, .55, w.seed + 9, 3); c.lay(c.all, w.colour, .9); blotch(c, 1.12, .84, .2, w.seed)
            if w.taxi: c.lay(wall * band(1.9, 2.6, z, .1) * (np.sin(c.L[:, 0] * 2.4) > 0), rgb(40, 38, 36))
            for x in (w.screen + .01, (w.roof + w.rear) / 2, w.rear + .02): c.col = c.col * (1 - .6 * wall * (z < belt + .1) * (z > 1.2) * np.exp(-(((t - x) * L) / .16) ** 2))[:, None]
            c.lay(np.clip(w.rust * 1.3 * step(.50, .68, n), 0, 1), rgb(140, 78, 42)); c.lay(np.clip(w.rust * step(.58, .70, m), 0, 1), rgb(88, 50, 32)); cabin = step(.55, .10, np.minimum(np.abs(t - w.screen), np.abs(t - w.boot)) * L / 6) * (z > 1.6) + (t > w.screen) * (t < w.boot) * step(belt - 1.9, belt + .1, z); fire = np.clip(.42 * np.minimum(cabin, 1) + 1.1 * (w.soot - .50) + 1.5 * (cloud(c.P, .17, w.seed + 7, 4) - .47), 0, 1); c.lay(.93 * step(.30, .62, fire), rgb(24, 23, 23)); c.col = c.col * (1 - .3 * step(.05, .35, fire))[:, None]
            nose = (t < .05) | (t > .96); c.lay(nose * band(1.7, 2.6, z, .1) * step(W * .9, W * .8, y) * step(W * .35, W * .42, y), rgb(24, 23, 22)); c.lay(nose * band(.9, 1.5, z, .1), rgb(112, 108, 102) if w.seed % 2 else rgb(46, 44, 43)); c.lay(.5 * step(.35, .12, np.minimum(c.edge, 2)) * (1 - fire), mix(w.colour, rgb(240, 236, 226), .4))
            for x in (.17, .80): c.lay(wall * step(w.arch + .4, w.arch + .2, np.hypot((t - x) * L, z - 1.35)), rgb(14, 14, 14))
            c.lies -= 1.6; c.bare = np.maximum(c.bare, .6)
        black = lambda c: (c.lay(c.all, rgb(17, 16, 16), .95), c.lay(.5 * step(.56, .7, cloud(c.P, .5, w.seed, 3)), rgb(70, 48, 36)), c.lies.__isub__(1.6)); rusty = lambda c: (c.lay(c.all, mix(w.colour, rgb(36, 33, 31), .55), .9), blotch(c, 1.3, .6, .5, w.seed), c.lay(.6 * step(.5, .62, cloud(c.P, .6, w.seed + 4, 2)), rgb(118, 66, 40)), c.lies.__isub__(1.6))
        mid = V(0, 0, 1.); out = lambda G, k=1: (lambda n: grid(G, k * n * np.sign(((G - mid * (0, 0, 1) - G * (1, 0, 0)) * n).sum(-1, keepdims=True))))(men.normals(G, False))
        for c0, c1 in ((0, 4), (9, 13)): b.add([out(P[:, c0:c1])], paint, fine=1.5); b.add([out(P[3:8, c0:c1] * (1, .95, 1), -1)], black, fine=.5)          # both flanks, black inside
        flat_up = lambda G: sheet_up(G); b.add(flat_up(P[7:, 3:10]), paint, fine=1.4)          # the boot
        if w.bonnet == 0: b.add(flat_up(P[:4, 3:10]), paint, fine=1.4)
        else:                                                            # the engine lies open, its bonnet stands up bent or is gone
            Q = P[:4, [3, 5, 6, 7, 9]].copy(); Q[1:3, 1:4, 2] -= 1.; Q[1:3, 1:4, 2] += g.uniform(-.3, .7, (2, 3)); b.add(flat_up(Q), lambda c: (black(c), c.lay(.6 * step(.52, .6, cloud(c.P, .9, w.seed + 1, 2)), rgb(96, 84, 76))), fine=1.)
            if w.bonnet == 1: a, e = P[3, 4], P[3, 8]; long = L * (w.screen - .05); s_ = math.radians(30); B_ = np.array([[a + (e - a) * q + V(math.cos(s_) * long * t, 0, math.sin(s_) * long * t - 1.5 * math.sin(np.pi * t) * abs(q - .5) + .8 * (q - .5) * t) for q in (0, .5, 1)] for t in (0, .35, .7, 1)]); n = men.normals(B_, False); n = n * np.sign(n[..., 2:]); b.add([grid(B_, n)], paint, fine=1.2); b.add([grid(B_ - n * .1, -n)], black, fine=.6)
        b.add([face(P[i][[0, 1, 2, 3, 5, 6, 7, 9, 10, 11, 12]][::s_], V(float(s_), 0, 0)) for i, s_ in ((0, 1), (-1, -1))], paint, fine=1.2)
        # The cabin: a beaten roof on bent posts, open all round, a burnt floor with what is left of its seats
        c0, c1 = P[4, 5], P[6, 7]; net = np.array([[(x, y, np.interp(x, [P[6, 6, 0], P[5, 6, 0], P[4, 6, 0]], [P[6, 6, 2], P[5, 6, 2], P[4, 6, 2]]) - .1 * (abs(y) / abs(c0[1])) ** 2) for y in np.linspace(P[4, 5, 1], P[4, 7, 1], 5)] for x in np.linspace(c0[0], c1[0], 5)]); i, j = np.meshgrid(np.linspace(-1, 1, 5), np.linspace(-1, 1, 5), indexing='ij'); dx, dy = g.uniform(-.4, .4, 2); net[..., 2] -= w.beaten * np.exp(-((i - dx) ** 2 + (j - dy) ** 2) * 1.5) + .35 * g.uniform(-.5, 1, (5, 5)) * (np.abs(i * j) < .9); b.add(flat_up(net), paint, fine=1.5); b.add([grid(net - (0, 0, .22), np.broadcast_to(V(0, 0, -1.), net.shape))], black, fine=.4); b.add([rim_of(net)], rusty, fine=.6)
        posts = [(P[3, k], net[0, e]) for k, e in ((3, 0), (9, 4))] + [(P[5, k], net[2, e]) for k, e in ((3, 0), (9, 4))] + [(P[7, k], net[4, e]) for k, e in ((3, 0), (9, 4))]; bars(b, [(a, e) for n_, (a, e) in enumerate(posts) if n_ != w.seed % 6], .42, rusty, fine=1.2)
        b.add([face(np.array([P[3, 3], P[3, 9], P[7, 9], P[7, 3]]) * (1, .95, 0) + (0, 0, 1.3), up_)], black, fine=.6); x0, x1 = P[5, 6, 0] + .6, P[6, 6, 0] + .2
        for x in (x0, x1): gla.plain_box(b, (x - .5, x + .5), (-W * .72, W * .72), (1.3, w.belt + .2 - w.crush * .5), lambda c: (black(c), c.lay(.5 * (c.LN[:, 2] > .5), rgb(74, 62, 54))), fine=.8)
        def tyre(c): q = np.hypot(c.b, c.c) / w.arch; c.lay(c.all, TYRE_, .95); c.lay((c.LN[:, 0] > .6) * step(.66, .58, q), RIM_ * (1. if w.soot < .7 else .6)); c.lay((c.LN[:, 0] > .6) * step(.26, .2, q), TYRE_ * .6); c.lies -= 1
        r = w.arch; net_ = lathe([(0, r), (1.0, r), (1.25, r * .85), (1.05, r * .6), (1.05, 0)], 10, 0); b.share(net_, tyre, [put(((.5 - t) * L, s_ * (W - 1.02), 1.35), turned(('z', 90 * s_))) for t in (.17, .80) for s_ in (-1, 1) if (t, s_) not in w.lost], fine=1.1); b.share(net_, tyre, [put(q, turned(('y', -90 + lean_), ('z', 20))) for *q, lean_ in w.beside], fine=1.1) if w.beside else None
        Q = P[:, [1, 3, 9, 11]].copy(); Q = Q[[0, 3, 7, 10]] * (.94, .9, .96); R = [np.r_[q, q[[2, 1]] * (1, .7, 1) + (0, 0, h)][[0, 1, 5, 4, 2, 3]] for q, h in zip(Q, (.1, .8, .8, .1))]; b.cast.append([Sheet(v_lean(M, s_.at), s_.normal @ M[:3, :3].T, s_.flat, s_.tri) for s_ in solid(R, 0)]); b.on('body'); b.lean = held

def rim_of(net, deep=.3):
    """The edge of a sheet, seen from outside"""
    q = np.concatenate([net[0], net[1:, -1], net[-1, ::-1][1:], net[::-1, 0][1:]]); o = q - net.mean((0, 1)); o = unit(o * (1, 1, 0)); return grid(np.stack([q, q - (0, 0, deep)]), np.stack([o, o]))
def lies(x, y, z, *turns): return put((x, y, z), turned(*turns))
def heap_of(state, cars, size=512):
    b = Works(rgb(90, 86, 80), 'whole', size); b.look |= dict(dusty=.06, side=.95, bright=.66)
    for w, M in cars: w.build(b, M)
    return b
def junk1(state):
    return heap_of(state, [
        (Wreck(21, 7.4, 5.3, .31, .43, .70, .86, 3.3, colour=rgb(206, 206, 200), soot=.42, rust=.3, seed=3, crush=.9, flat=(-3.5, 5, 1.2), bonnet=2, beaten=1.5, nose=1.1, lost=((.17, 1),)), lies(-14, -.6, 0, ('z', 183), ('x', 2))),
        (Wreck(21, 7.6, 5.6, .30, .42, .70, .86, 3.4, colour=rgb(224, 172, 60), soot=.42, rust=.4, seed=4, crush=.8, taxi=1, bonnet=0, beaten=1.2, lost=((.80, -1),), beside=((-5.6, -7.6, .1, 0),)), lies(5.4, .2, .0, ('z', -4))),
        (Wreck(20.5, 7.4, 5.2, .30, .42, .72, .84, 3.3, colour=rgb(150, 132, 104), soot=.60, rust=.7, seed=5, crush=.7, bonnet=1, beaten=1.5), lies(-7.6, -.8, 6.3, ('y', -11), ('z', 171), ('x', -4))),
        (Wreck(20, 7.2, 5., .31, .42, .68, .85, 3.2, colour=rgb(66, 66, 128), soot=.55, rust=.3, seed=6, crush=.6, bonnet=2, beaten=1., nose=1.2, lost=((.17, -1),)), lies(15.6, .4, 2.6, ('y', -15), ('z', 180), ('x', 5)))])
def junk2(state):
    return heap_of(state, [
        (Wreck(18.4, 7.4, 6.6, .30, .42, .64, .90, 3.4, (2.7, 2.6), colour=rgb(238, 132, 42), soot=.37, rust=.7, round_=.9, seed=7, crush=.5, arch=1.75, beaten=1.3, nose=.6, lost=((.80, 1),)), lies(-10.4, .4, 0, ('z', 184))),
        (Wreck(20, 7.4, 5.1, .30, .42, .66, .80, 3.2, colour=rgb(62, 142, 206), soot=.36, rust=.25, seed=8, crush=.9, flat=(6.8, 4, .8), beaten=1.2, bonnet=1, nose=.9, lost=((.17, 1),), beside=((-10.6, -3.7, .1, 6),)), lies(10.2, -.4, .1, ('z', -3))),
        (Wreck(20.5, 7.4, 5.3, .30, .42, .70, .86, 3.3, colour=rgb(112, 104, 104), soot=.62, rust=.5, seed=9, crush=.7, bonnet=2, beaten=1.5), lies(-2.4, 1., 5.4, ('y', 19), ('z', -12), ('x', 7)))])
MAKERS = dict(pmbarijunk1=junk1, pmbarijunk2=junk2)
def make(house, state):
    """One file for the game's two models of it, which differ only in how black they are"""
    b = MAKERS[house](state); b.replaces = [f'{house}_d', house]; return b
