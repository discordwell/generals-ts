# The platforms of the railway, on the plot of AsianTrainStation: one long plate of pale stone between two tracks, a yellow strip along both edges, two long narrow roofs of round tiles on stone posts, benches and bins below them and two green boards that show which way the trains go
# How it falls: each long roof has broken its back in the middle and hangs as a V, straight on both sides, down onto the plate; the plate has cracked through
from houses.asia2_rubble import *

REPLACES = names('cbntraist'); STONE, TILE_, GREEN_, PALE, YELLOW, WOODEN, GREY = rgb(176, 152, 112), rgb(158, 100, 80), rgb(46, 108, 86), rgb(204, 204, 190), rgb(200, 158, 54), rgb(128, 120, 104), rgb(84, 88, 88)
LONG, WIDE, HIGH = 47.9, 21.5, 5.4
def plate(c):
    concrete(STONE, (8, 8), HIGH, 5, .5)(c); up = c.N[:, 2] > .9; c.lay(up * band(WIDE - 3.4, WIDE - 1.7, np.abs(c.y), .12), YELLOW * (.9 + .2 * cloud(c.P, .8, 3, 2))[:, None]); c.lay(up * band(WIDE - .9, WIDE + 1, np.abs(c.y), .1), STONE * 1.14); blotch(c, 1.1, .74, .12, 7); [c.lay(.3 * up * step(4, 1, np.hypot((c.x - x) * .6, np.abs(c.y) - 13)), DARK) for x in (-26, 0, 26)]
    k = np.abs((c.x / 13.69) % 1 - .5) * 13.69; dash = step(2.1, 1.9, k) * ((up * band(WIDE - .7, WIDE + 1, np.abs(c.y), .1)) + (c.N[:, 2] < .5) * (c.z > HIGH - .8) * (np.abs(c.N[:, 1]) > .5)); c.lay(.8 * dash, YELLOW * 1.2)          # yellow lights in a row along both edges; white pools at the four ends, weaker ones in the middle
    c.glow = c.glow + V(1., .84, .2) * (1. * dash)[:, None] + V(1., .97, .88) * (up * sum(much * np.exp(-(((c.x - x) ** 2 * .8 + (np.abs(c.y) - 13.4) ** 2) / 21)) for x, much in ((-41, 1.1), (-1, .5), (41, 1.1))))[:, None]
    c.lay((c.N[:, 2] < .5) * band(HIGH - 1.2, HIGH - .7, c.z, .1), STONE * .7)
def arrows(c, u, v, w, h, on):
    """Two arrows apart, and between them a carriage seen from before"""
    c.lay(on, GREEN_, .6); c.lay(on * field(u, v, .5, w - .5, .6, h - .6), PALE); n = 3; a = w / n; k = np.floor(u / a); x, y = (u - (k + .5) * a) / (h * .36), (v - h / 2) / (h * .36); side = np.where(k == 0, -x, x); shaft = np.maximum(np.abs(y) - .16, np.abs(side + .1) - .62); head = np.maximum(np.abs(y) - (.95 - side) * .8, .25 - side); arrow = np.minimum(shaft, head)
    car = np.maximum(np.abs(x) - .6, np.abs(y - .05) - .78); win = np.maximum(np.abs(x) - .42, np.abs(y - .34) - .26); lamp = np.minimum(np.hypot(x - .34, y + .36), np.hypot(x + .34, y + .36)) - .11; c.lay(on * np.where(k == 1, soft_(car) * (1 - soft_(win)) * (1 - soft_(lamp)), soft_(arrow)), GREEN_ * .9); c.lies -= on; c.glow = c.glow + PALE * (.35 * on * field(u, v, .5, w - .5, .6, h - .6))[:, None]
def sign_(b, y): b.add(slabby((-9.4, 9.4), (-.5, .5), (20.4, 28.6)), lambda c: (c.lay(c.all, GREEN_), arrows(c, c.a + 9.4, c.c - 20.4, 18.8, 8.2, (np.abs(c.LN[:, 1]) > .5) * 1.)), put((0, y, 0)), fine=1.3)
def bench(b, x, y): b.share(slabby((-2.6, 2.6), (-.9, .9), (1.3, 1.7)) + slabby((-2, -1.5), (-.7, .7), (0, 1.3)) + slabby((1.5, 2), (-.7, .7), (0, 1.3)), planks(WOODEN * 1.25, .6), [put((x, y, HIGH))], fine=.8)
FIRES = {'damaged': [(24, -13, 6, 10), (-20, 14, 20, 8), (-30, -4, 5, 8)], 'ruin': [(-4, -13, 8, 15), (8, 13, 8, 14), (36, -14, 18, 9), (-36, 15, 19, 10)], 'rubble': [(-20, -10, 6, 15), (14, 8, 6, 16), (36, -6, 6, 12)]}
BREAK = {'damaged': {-1: (16, 3.2, 0.)}, 'ruin': {-1: (3, 10.8, 1.4), 1: (-6, 10.2, 1.2)}}          # of each roof: where along it its back has broken, how far it comes down there, how much its ends rise

@seasons(REPLACES)
def make(state='whole'):
    keep, hidden = parts_here('cbntraist', state); b = Building(plate, state, hidden, 1, keep); b.look |= BRIGHT[state]; b.fires = FIRES.get(state, []); gone, ruin = state == 'rubble', state == 'ruin'
    L, W = LONG, WIDE; crack = [(-7, -W), (-5.6, -14), (-8.8, -13), (-7.6, -6), (-4.2, -5), (-5, 3), (-9, 4.4), (-7.4, 12), (-10.6, 13.4), (-9.4, W)]; east = [(-L, -W), (-7, -W)] + crack[1:] + [(-L, W)]; west = [(x + 3.4 + .5 * (i % 3), y) for i, (x, y) in enumerate(crack)]; west = [(L - 9, -W), (L - 8, -W + 3.6), (L - 3.4, -W + 4.4), (L, -W + 8), (L, W), *west[::-1]] if ruin else None
    if ruin:                                                             # the plate in two pieces, each tipped a little to the crack
        for plan, tip, x in ((east, 1.6, -26), (west, -1.4, 22)): b.lean = put((x, 0, 0), turned(('y', tip), ('x', .5))) @ put((-x, 0, 0)); b.stack(plan, [(-3, 0), (HIGH, 0)], lambda c: (plate(c), c.lay(.85 * step(1.5, .3, c.edge) * step(W - .6, W - 1.4, np.abs(c.y)) * step(L - .6, L - 1.4, np.abs(c.x)) * (c.N[:, 2] > .5) + .9 * (c.N[:, 2] < .5) * (np.abs(c.y) < W - .2) * (np.abs(c.x) < L - .2), BROKEN)), fine=.55); b.casts(plan, (-1, HIGH - .6)); b.lean = np.eye(4)
        b.floor(oblong(-12, 0, -W + 1, W - 1), .4, floor_(BROKEN * .5), fine=.5); fallen(b, [(-5, -4, .4, 4, 9, 2.6, 14), (L - 5, -W + 3, .2, 4, 4, 2.6, 8)], STONE, (1., 2.6))
    else: plan = oblong(-L, L, -W, W) if not gone else torn_plan(oblong(-L, L, -W, W), [(48, 22, 20), (-12, -22, 20), (-48, 20, 15)], 3); b.stack(plan, [(-3, 0), (HIGH, 0)], plate, fine=.55); b.casts(oblong(-L + .8, L - .8, -W + .8, W - .8) if not gone else plan, (-1, HIGH - .2)); gone and [fallen(b, [(x * (1 - .3 * r / 48 * (abs(x) > 40)), y * (1 - .32 * r / 22), .2, r * .42, r * .34, 3.4, 12)], STONE, (1., 2.4)) for x, y, r in ((48, 22, 20), (-12, -22, 20), (-48, 20, 15))]
    strewn(b, oblong(-L, L, -W, W), 48, 9.); hurt_ = BREAK.get(state, {})
    coils(b, [((-45, y), (-9, y), HIGH) for y in (-20, 20)] + [((8, y), (45, y), HIGH) for y in (-20, 20)] + [((-46.6, -15), (-46.6, 13), HIGH), ((46.6, -12), (46.6, 15), HIGH)])
    ends = [(s * 15.4, x) for s in (-1, 1) for x in (-38.6, -13, 13, 38.6)]; near = lambda x, y, k=.8: (q := hurt_.get(1 if y > 0 else -1)) is not None and abs(y) > 8 and abs(x - q[0]) < 1.5 * q[1] * k
    b.share(slabby((-1.15, 1.15), (-1.15, 1.15), (-.4, 12.4)), lambda c: (bricks(STONE * .9, (2.3, 1.5), 4)(c), c.lay(.4 * step(1.6, 0, c.c), DARK)), [put((x, y, HIGH)) for y, x in ends if not near(x, y) and not (gone and x > 0)], fine=.8)
    for x, y in ((-27, 13), (-27, -11), (1, -11), (1, 13), (27, 13), (27, -11), (-7, 17), (14, -17)):
        if not gone and not near(x, y, 1.): bench(b, x, y)
    b.share(lathe([(0, .9), (2.6, 1.1), (2.6, .8), (1.2, .7), (1.2, 0)], 8, 0), GREY, [put((x, y, HIGH), UP) for x, y in ((-9, 13), (9, -13), (20, 4), (-20, -4)) if not gone], fine=.7)
    if gone:
        earth = (STONE * 1.05, STONE * .6, TILE_ * .9, rgb(64, 54, 42))      # three brown hills on the plate with its yellow lines; one long roof leans over them, the other lies in pieces
        for x, y, h, r, s in ((-20, -3, 8.5, 15, 5), (9, 4, 10.5, 16, 6), (33, -4, 6.5, 12, 7)): hill(b, (x - r, x + r), (max(y - r * .85, -W + 1.5), min(y + r * .85, W - 1.5)), HIGH + .4, [(x, y, h, r)], earth, s, 4., 1.2, EARTH, .8, creased=.5)
        since = len(b.pieces); b.lean = put((-24, 9, 14.6), turned(('y', 13), ('z', -14))); slopes(b, (-21, 21), (-5, 5), 0, 3.2, 1.2, .5, shingled(TILE_, 1.9), (), STONE * .7); b.casts(oblong(-20, 20, -5, 5), (0, 1.4)); b.lean = put((26, -11, 10.6), turned(('y', -9), ('z', 10), ('x', 9))); slopes(b, (-14, 14), (-5, 5), 0, 3.2, 1.2, .5, shingled(TILE_, 1.9), (), STONE * .7); b.lean = np.eye(4)
        girders(b, [((-40, 2, 6), (-20, 14, 17)), ((2, -12, 7), (20, 2, 18)), ((6, 14, 7), (30, 8, 13))], .75, WOOD * .62); b.share(slabby((-9.4, 9.4), (-4.1, 4.1), (-.5, .5)), calm_(lambda c: (c.lay(c.all, GREEN_), arrows(c, c.a + 9.4, c.b + 4.1, 18.8, 8.2, (c.LN[:, 2] > .5) * 1.), sooted(c, .25, 4))), [put((2, -10, 13), turned(('x', 46), ('y', -8), ('z', 16)))], fine=1.1); return b
    coat = shingled(TILE_, 1.9)
    for s in (-1, 1):                                                     # each roof: two slopes of tiles over a beam; where its back is broken it hangs down there, straight on both sides
        y = s * 15.4; halves = [(-LONG, LONG, 0., 0.)] if s not in hurt_ else [(-LONG, hurt_[s][0] - .5, hurt_[s][2], -hurt_[s][1]), (hurt_[s][0] + .5, LONG, -hurt_[s][1] + .8, hurt_[s][2] * .6)]
        for x0, x1, d0, d1 in halves:
            m = max(3, round((x1 - x0) / 12)); xs = np.linspace(x0, x1, m); drop = np.linspace(d0, d1, m); g = np.random.default_rng(int(x0 + 99) + s); rag = np.zeros((3, m))
            if s in hurt_: k = 0 if x0 > -LONG else -1; rag[:, k] = g.uniform(-1.8, 1.4, 3) * (1 if ruin else .5)
            for t in (-1, 1):
                net = np.array([np.stack([xs + rag[r], np.full(m, y + t * 6.3 * (1 - q)), 17.4 + 3.4 * q + drop], -1) for r, q in enumerate((0, .5, 1))]); n = unit(V(0, t * 3.4, 6.3)); b.add([grid(net, np.broadcast_to(n, net.shape))], lambda c, y=y, x0=x0, x1=x1, s=s: (setattr(c, 't', c.x), setattr(c, 's', np.abs(c.y - y) * 1.14), coat(c), s in hurt_ and c.lay(.9 * step(2.2, .6, np.abs(c.x - hurt_[s][0]) + 1.4 * cloud(c.P, .8, 4, 2)), WOOD * .4)), fine=.7); low = net[0]; b.add([grid(np.stack([low + (0, 0, .05), low - (0, 0, .8)]), np.broadcast_to(V(0, t, 0.), (2, m, 3)))], TILE_ * .6, fine=.5); b.add([grid(net - (0, 0, .7), np.broadcast_to(-n, net.shape))], WOOD * .55, fine=.3)
            b.add([Sheet(np.array([(x, y - 6.3, 17.3 + d), (x, y + 6.3, 17.3 + d), (x, y, 20.8 + d)], float), np.broadcast_to(V(e, 0, 0.), (3, 3)), np.array([(-6.3, 0), (6.3, 0), (0, 3.4)], float), np.array([(0, 1, 2)])) for x, d, e in ((x0, drop[0], -1), (x1, drop[-1], 1))], STONE * .9 if s not in hurt_ else WOOD * .5, fine=.6)
            body = [np.array([(x, y + k * 5.6, z + d) for x, d in ((x0 + .5, drop[0]), (x1 - .5, drop[-1])) for k in ((-1, 1) if x == x0 + .5 else (1, -1))], float) for z in (17., 18.4)]; b.cast.append(solid(body, 0))
            if s in hurt_ and ruin: e = V(hurt_[s][0], y, 17.2 - hurt_[s][1]); b.rods([(e + (-5 if x0 == -LONG else 5, k * 3, 2.4), e + (g.uniform(-3, 3), k * g.uniform(1, 5), g.uniform(-2, 2.5))) for k in (-1, 1)], .4, WOOD * .5, 4)
        b.share(slabby((-1.6, 1.6), (-.35, .35), (0, .5)), lambda c: (c.lay(c.all, PALE), setattr(c, 'glow', c.glow + V(1., .96, .82))), [put((x, y, 16.1)) for x in (-42, -3, 37) if s not in hurt_], fine=.8)
        if s not in hurt_ or not ruin: sign_(b, y)
        else: h = hurt_[s]; way = math.degrees(math.atan2(h[1] + h[2], h[0] + LONG)); b.lean = put((h[0] - 12 if s < 0 else h[0] + 13, y, 14.6 - 5.4), turned(('y', way if s < 0 else -way), ('x', 9 * s))) @ put((0, -y, -20.4 + 7.)); sign_(b, y); b.lean = np.eye(4)
    return b
