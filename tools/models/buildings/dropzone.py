# America's supply drop zone: a low square plate of large six-sided slabs with the army's colour round its edge, white lines that lead to a ring in its middle, a lamp on a post in each corner, and along two sides what the last aeroplane has brought: boxes, pallets, sacks.
from buildings.barracks_usa import FOOT, box
from buildings.kit import *
from buildings.particle_cannon_hit import struck

REPLACES = {s: [f'absupdrop_{k}{n}'.rstrip('_') for n in ('', 's', 'n', 'ns')] for s, k in (('whole', ''), ('damaged', 'd'), ('ruin', 'e'))}
HIDDEN = {'whole': '', 'damaged': 'PLANE01 PLANE02', 'ruin': 'PLANE03'}   # beside all that is solid: flat pictures of rubble
TOP, OUT, IN = 3.1, (28.9, 29.7), (26.8, 27.6)                            # the height of the plate; half its size below and above
SLAB, WHITE, BOARD, FRAME, GREEN, PACK, STRAP, POLE = rgb(148, 131, 124), rgb(226, 220, 206), rgb(140, 120, 70), rgb(158, 137, 82), rgb(50, 78, 64), rgb(98, 126, 90), rgb(52, 64, 48), rgb(92, 112, 100)
CORNERS = [(x, y) for x in (-23.1, 23.1) for y in (-24.2, 24.2)]

# What it has suffered. Once hit it is a bed of stiff slabs, each tipped its own way. at: places (x, y), those with |x| or |y| of IN on the edge; slabs: the places round each, against the clock, and how high three of them lie now: that is its slope. Where two slabs end at two places beside each other on the edge, a wedge has gone.
# posts: how far each lamp leans, degrees about Y and X, None: it lies there
SUFFERED = {
    'damaged': dict(at=dict(A=(-26.8, -27.6), B=(26.8, -27.6), C=(26.8, 27.6), D=(-26.8, 27.6), O=(5.5, 3), E1=(3, 27.6), E2=(14, 27.6), e=(8.5, 18.5), S0=(26.8, -21.5), s0=(20.5, -17.5), S1=(26.8, -13), S=(26.8, -6), W=(-26.8, 10)),
                    slabs=[('A B S0 s0 S1 S O W', dict(A=4.5, B=4.5, W=4.5)), ('S C E2 e O', dict(C=4.6, S=3.9, E2=.9)), ('E1 D W O e', dict(D=4.8, W=3.9, E1=.6))], posts=[(0, 4), (-9, 0), (38, 20), (0, -6)]),
    'ruin': dict(at=dict(A=(-26.8, -27.6), B=(26.8, -27.6), C=(26.8, 27.6), D=(-26.8, 27.6), O=(-2, 3), N1=(-1.5, -27.6), N2=(8, -27.6), n=(3.5, -18.5), E1=(1, 27.6), E2=(16, 27.6), e=(8, 15), S1=(26.8, -12.5), S2=(26.8, -3), s=(18, -7.5), W1=(-26.8, -5), W2=(-26.8, 6.5), w=(-17, 1.5)),
                 slabs=[('A N1 n O w W1', dict(A=4.7, N1=2.3, W1=4.1)), ('N2 B S1 s O n', dict(B=3.1, N2=4.8, S1=1.)), ('S2 C E2 e O s', dict(C=4.2, S2=4.7, E2=.5)), ('E1 D W2 w O e', dict(D=4.9, W2=2.8, E1=.3))], posts=[(-20, 24), None, None, (10, -12)])}
BURNT = {'whole': [], 'damaged': [(6, 4, 1.5, 5.5), (9, 21, 2, 3.4), (22, -17, 3.5, 3.4), (-9, 0, 4.4, 3.)], 'ruin': [(-2, 3, 1.5, 7.5), (8, 20, 1.5, 4.5), (20, -8, 2, 4.4), (3, -21, 3, 4.), (-19, 1, 3, 4.)]}

def hexagon(x, y, r):
    """How far a place lies from the nearest joint between slabs with six sides, and which slab it is on"""
    w, h = 1.5 * r, math.sqrt(3) * r; best = np.full(len(x), 1e9); edge, which = np.zeros(len(x)), np.zeros(len(x))
    for i in range(-3, 4):
        for j in range(-3, 4):
            u, v = x - i * w, y - (j + .5 * (i % 2)) * h; d = np.maximum(np.abs(v), np.abs(u) * math.cos(math.pi / 6) + np.abs(v) * .5); near = d < best; best = np.where(near, d, best); edge = np.where(near, h / 2 - d, edge); which = np.where(near, i * 7 + j, which)
    return edge, which
def field(c):
    """Slabs, each a little lighter or darker than the next; white lines to the ring in the middle"""
    c.lay(c.all, SLAB, .9); blotch(c, 1.05, .93, .1, 6); edge, n = hexagon(c.x, c.y, 12.4); c.col = c.col * (.95 + .1 * men.noise(np.c_[n, n * 0, n * 0], 1.37, 3))[:, None] * (1 - .42 * np.exp(-(edge / .2) ** 2) - .1 * np.exp(-(edge / 1.1) ** 2))[:, None]
    r = np.hypot(c.x, c.y); u, v = np.abs(c.x + c.y) / math.sqrt(2), np.abs(c.x - c.y) / math.sqrt(2); aslant = np.minimum(u, v); straight = np.minimum(np.abs(c.x), np.abs(c.y)); worn = 1 - .35 * step(.5, .75, cloud(c.P, .5, 9, 2))
    white = np.maximum.reduce([step(.75, .55, np.abs(r - 4.2) * 1.3), step(.72, .5, aslant) * band(8, 29.5, r), step(.6, .4, straight) * band(8, 17.5, r)]); c.lay(.92 * white * worn, WHITE); c.lies -= .5 + .5 * white                          # it is swept, and the lines stay free of sand and snow: aeroplanes look for them
    c.lay(.3 * step(4, 0, np.minimum(IN[0] - np.abs(c.x), IN[1] - np.abs(c.y))), FOOT * .8)
def side(c):
    """A foot of concrete, above it the army's colour, and on top the field as far as the edge"""
    concrete(SLAB * .98, (9.6, 9), seed=5)(c); col, rough = c.col.copy(), c.rough; level = step(.9, .96, c.N[:, 2]); field(c); c.col = mix(col, c.col, level); line = level * (c.z > TOP - .2) * step(.95, .8, np.minimum(IN[0] - np.abs(c.x), IN[1] - np.abs(c.y))); on = np.maximum(step(1.35, 1.45, c.z) * (1 - level), line); c.col = mix(c.col, ARMY * 1.08, on); c.team = np.maximum(c.team, on); c.lies = c.lies - on
def timber(c, colour, way):
    """Old wood: boards across `way` with deep gaps, no two alike"""
    n = np.floor(way / 1.02); c.lay(c.all, colour, .9); c.col = c.col * (.78 + .42 * chance(n, n * 0 + np.abs(c.LN).argmax(1), seed=6))[:, None] * (1 - .8 * np.exp(-(((way % 1.02) - .51 + .51 * np.sign(.51 - way % 1.02)) / .13) ** 2))[:, None]; blotch(c, 1.1, .84, .3, 5)
def frame_(c): c.lay(c.all, FRAME, .9); blotch(c, 1.12, .8, .34, 8); c.col = c.col * (1 - .5 * step(.2, .03, c.edge))[:, None]; c.lies -= .35; c.edge = c.edge * 0 + 9
def pack(c): c.lay(c.all, PACK, .95); blotch(c, 1.07, .9, .3, 5); q = np.minimum(np.abs(np.abs(c.a) - .9), np.abs(c.b)); c.lay(.75 * step(.28, .18, q), STRAP)

def chest(b, M, size):
    """A supply crate as everybody knows it: dark boards with gaps in a heavy frame, a slanting brace on each side and a cross on the lid"""
    x, y, z = V(*size) / (2, 2, 1); t, deep = .74, .3; boards = lambda c: timber(c, BOARD, np.where(np.abs(c.LN[:, 2]) > .5, c.b, np.where(np.abs(c.LN[:, 0]) > .5, c.b, c.a))); b.box((-x + deep, x - deep), (-y + deep, y - deep), (deep * .5, z - deep), lambda c: (boards(c), np.subtract(c.lies, .5, out=c.lies)), at=[M], w=.05, fine=1.3)
    bars = [((u * (x - t / 2), v * (y - t / 2), z / 2), (t, t, z)) for u in (1, -1) for v in (1, -1)] + [((0, v * (y - t / 2), h), (2 * x - 2 * t, t, t)) for v in (1, -1) for h in (t / 2, z - t / 2)] + [((u * (x - t / 2), 0, h), (t, 2 * y - 2 * t, t)) for u in (1, -1) for h in (t / 2, z - t / 2)]; sheets = []
    for at, (a, d, h) in bars: sheets += solid([[V(*at) + (u * a / 2, v * d / 2, k * h / 2) for u, v in ((1, 1), (-1, 1), (-1, -1), (1, -1))] for k in (-1, 1)], .07)
    def slat(p, q, n):                                                   # a board from p to q, flat on the side that looks to n
        p, q, n = V(*p), V(*q), V(*n); d = unit(q - p); s = np.cross(n, d) * t * .46; return solid([[p + s, p - s, q - s, q + s], [v + n * deep * .8 for v in (p + s, p - s, q - s, q + s)]], .05)
    k = t * 1.05; i, j, l = x - deep, y - deep, z - deep
    for u in (1, -1): sheets += slat((u * i, -u * (y - k), k), (u * i, u * (y - k), z - k), (u, 0, 0)) + slat((u * (x - k), u * j, k), (-u * (x - k), u * j, z - k), (0, u, 0))
    sheets += slat((-x + k, -y + k, l), (x - k, y - k, l), (0, 0, 1)) + slat((x - k, -y + k, l - .03), (-x + k, y - k, l - .03), (0, 0, 1)); b.add(sheets, frame_, M, fine=1.2)
def sacks(b, at, size=(4.6, 5.4, 1.7), turn=0, *more, M=None):
    """A soft bale, tied up crosswise"""
    x, y, h = V(*size) / (2, 2, 1); ring = lambda k, z: [(x * k * np.sign(math.cos(a)) * abs(math.cos(a)) ** .4, y * k * np.sign(math.sin(a)) * abs(math.sin(a)) ** .4, z * h) for a in np.arange(14) * np.pi / 7]; b.add(soft(np.array([ring(k, z) for k, z in ((.96, 0), (1., .3), (.97, .7), (.84, .97), (.45, 1.06), (.0, 1.08))]), True), pack, put(at, turned(*more, ('z', turn))) if M is None else M, fine=1.2)
def pallet(b, at, size, turn=0, *more, M=None):
    """Flat boxes of boards on a pallet"""
    x, y, h = V(*size) / (2, 2, 1); M = put(at, turned(*more, ('z', turn))) if M is None else M; b.box((-x, x), (-y, y), (0, h), planks(GREEN, .75), at=[M], w=.15, fine=1.2); b.share(solid([[(-x - .08, q - .3, z) for q, z in ((0, -.05), (.6, -.05), (.6, h + .08), (0, h + .08))], [(x + .08, q - .3, z) for q, z in ((0, -.05), (.6, -.05), (.6, h + .08), (0, h + .08))]], .08), GREEN * 1.25, [M @ put((0, q, 0)) for q in (-y * .55, y * .55)])
def post(b, x, y, lean, top=TOP):
    """A post with a lantern; lean: see SUFFERED"""
    M = put((x, y, top), turned(('y', lean[0]), ('x', lean[1]))) if lean else put((x * .93, y * .9, top + .7), turned(('y', 84), ('z', 40 * np.sign(x * y)))); M = M @ put(turn=UP)
    b.round([(-.4, 1.2), (.35, 1.2), (.35, .5), (2.9, .5), (3.3, 1.)], M, metal(POLE), 8, w=.12); b.round([(3.3, .95), (3.5, 1.02), (4.3, 1.02)], M, lambda c: (c.lay(c.all, rgb(232, 224, 190), .4), c.__dict__.update(glow=c.glow + LAMP * .75 * (b.state != 'ruin'), lies=c.lies - 1)), 8, w=0); b.round([(4.3, 1.25), (4.6, 1.2), (5.1, .5), (5.15, 0)], M, metal(POLE * .8), 8, w=.1)

class Bed:
    """The plate once it has been hit, see SUFFERED"""
    def __init__(s, had):
        at = {k: V(*p) for k, p in had['at'].items()}; s.slabs = []; s.cracks = []
        for names, high in had['slabs']:
            names = names.split(); plane = np.linalg.solve(np.array([(*at[k], 1) for k in high]), np.array(list(high.values()))); ring, sides = [], []
            for a, e in zip(names, names[1:] + names[:1]):
                outer = any(abs(abs(at[a][i]) - IN[i]) < .01 and abs(at[a][i] - at[e][i]) < .01 for i in (0, 1)); p = s.jagged(a, e, at) if not outer else np.array([at[a], at[e]]); outer or s.cracks.append(p); sides.append((len(ring), len(p), outer)); ring += list(p[:-1])
            s.slabs.append((np.array(ring), plane, sides))
    @staticmethod
    def jagged(a, e, at):
        """The same crooked line from either side"""
        back = a > e; p, q = (at[k] for k in sorted((a, e))); long = math.dist(p, q); n = max(2, int(long / 4.2)); g = np.random.default_rng(sum(map(ord, a + e))); t = (np.arange(n + 1) + np.r_[0, g.uniform(-.25, .25, n - 1), 0]) / n; d = (q - p) / long; out = p + (q - p) * t[:, None] + V(-d[1], d[0]) * (np.r_[0, g.uniform(.3, 1.3, n - 1) * np.where(np.arange(n - 1) % 2, 1, -1), 0])[:, None]; return out[::-1] if back else out
    def on(s, x, y):
        """Where a thing stands that has been put on it: on its slab, and aslant as that is"""
        for ring, plane, _ in s.slabs:
            d = np.roll(ring, -1, 0); cross = ((ring[:, 1] > y) != (d[:, 1] > y)) & (x < (d[:, 0] - ring[:, 0]) * (y - ring[:, 1]) / (d[:, 1] - ring[:, 1] + 1e-12) + ring[:, 0])
            if cross.sum() % 2: break
        n = unit(V(-plane[0], -plane[1], 1)); u = unit(V(1, 0, 0) - n * n[0]); return put((x, y, plane @ (x, y, 1)), np.stack([u, np.cross(n, u), n], 1))
    def far(s, c):
        """How far each point is from the nearest crack"""
        p = np.c_[c.x, c.y]; least = np.full(len(p), 99.)
        for q in s.cracks:
            for a, e in zip(q, q[1:]): t = np.clip((p - a) @ (e - a) / ((e - a) @ (e - a)), 0, 1)[:, None]; least = np.minimum(least, np.linalg.norm(p - a - t * (e - a), axis=1))
        return least
    def build(s, b, middle, wide):
        def top(c): field(c); edge = np.minimum(IN[0] - np.abs(c.x), IN[1] - np.abs(c.y)); c.lay(step(.95, .8, edge), ARMY * 1.08); c.team = np.maximum(c.team, step(.95, .8, edge)); crack = s.far(c); k = ash(c, np.minimum(np.hypot(c.x - middle[0], c.y - middle[1]) / wide, crack / 3.4 + .25), 7); c.team = c.team * (1 - .8 * k); c.lay(.8 * step(.75, .3, crack + .6 * (cloud(c.P, .8, 4, 2) - .5)), WHITE * .74)
        def broken_(c): c.lay(c.all, SLAB * .82, .95); joint, who = splinters(c, 1.9, 5, .25); c.col = c.col * (.55 + .7 * cloud(c.P, .5, 9, 3))[:, None]; c.lies -= .9
        def stripe(c): c.lay(c.all, ARMY * 1.08); c.team = c.all * 1.; c.lies -= .9
        out = lambda p, far: p + np.where(np.abs(np.abs(p) - IN) < .01, np.sign(p), 0) * far
        for ring, plane, sides in s.slabs:
            z = lambda p: p @ plane[:2] + plane[2]; mid = ring.mean(0); inner = np.any(np.abs(np.abs(ring) - IN) < .01, 1); q = np.where(inner[:, None], ring, ring + unit(mid - ring) * .42); flat, tri = triangles(q); n = unit(V(-plane[0], -plane[1], 1)); at = np.c_[flat, z(flat)]; b.add([Sheet(at, np.broadcast_to(n, at.shape), flat, tri, ways([q]))], top)
            for first, count, outer in sides:
                p = q[np.arange(first, first + count) % len(q)]; d = unit(p[-1] - p[0]); side = V(d[1], -d[0], 0); h = z(p); up = np.maximum(h, .05)
                if outer: m = np.c_[out(p, 1.35), up * .5]; low = np.c_[out(p, 2.1), 0 * h - 2.5]; b.add([grid(np.stack([m, np.c_[p, h]]), np.broadcast_to(unit(side + (0, 0, .95)), (2, count, 3)))], stripe); b.add([grid(np.stack([low, m]), np.broadcast_to(unit(side + (0, 0, .25)), (2, count, 3)))], concrete(SLAB * .98, (9.6, 9), seed=5))
                else: b.add([grid(np.stack([np.c_[p, 0 * h - 1], np.c_[p, h]]), np.broadcast_to(unit(side + (0, 0, .15)), (2, count, 3)))], broken_)

def make(state='whole'):
    hurt, ruin = state != 'whole', state == 'ruin'; b = Building(side, state, HIDDEN[state].split()); b.soot = [(x, y, z, 2 * r) for x, y, z, r in BURNT[state]]; b.look |= {'whole': dict(bright=.86), 'damaged': dict(bright=.93, dusty=.25), 'ruin': dict(bright=.94, dusty=.25)}[state]; b.look['dusthigh'] = 2.
    if not hurt: whole(b)
    else: hit(b, SUFFERED[state], ruin)
    b.soot = []; return b

def whole(b):
    """The plate: a foot, the strip of colour, and the field; and what has been brought"""
    z = TOP; b.walls(box(-OUT[0], OUT[0], -OUT[1], OUT[1]), (-2, 1.35), 2.4, lean=1.1, paint=side); b.walls(box(-OUT[0] + .75, OUT[0] - .75, -OUT[1] + .75, OUT[1] - .75), (1.1, TOP), 1.6, lean=1.35, paint=side); b.floor(box(-IN[0] + .3, IN[0] - .3, -IN[1] + .3, IN[1] - .3), TOP - .01, field)
    for x, y in CORNERS: post(b, x, y, (0, 0))
    for at, size, turn in (((-22.8, -6.8, z), (4.9, 8.2, 3.15), 1), ((-21.3, -15.7, z), (4.9, 8.2, 3.15), 4), ((-21.8, -10.8, z + 3.15), (4.8, 8.2, 3.2), 6)): chest(b, put(at, turned(('z', turn))), size)
    pallet(b, (-11.9, -23, z), (6.1, 4.3, 1.25), 3); pallet(b, (-12.9, -22.9, z + 1.3), (6.1, 4.3, 1.3), -13); sacks(b, (-15.5, 23.9, z), (5.4, 4.5, 1.5), 9); sacks(b, (23.1, -14.4, z), (4.2, 5.6, 1.6), -34); sacks(b, (23.2, -8.8, z), (4.4, 5.4, 1.5), -12); sacks(b, (22.7, -5.6, z + .7), (4.4, 5.4, 1.5), 8, ('x', -12))
    b.casts(box(-27.5, 27.5, -28.2, 28.2), (-1, 2.7)); [b.casts(box(x - .5, x + .5, y - .5, y + .5), (2, 7.8)) for x, y in CORNERS]; b.casts(box(-24.8, -19.2, -19.4, -3), (2, 6)); b.casts(box(-24, -19.6, -14.4, -7.2), (5.9, 9.2))

def hit(b, had, ruin):
    """The same plate cracked into slabs round a black hole, its goods thrown about"""
    bed = Bed(had); O = V(*had['at']['O']); bed.build(b, O, 12.5 if ruin else 9.5); b.floor(box(-21.5, 21.5, -22.5, 22.5), .2, lambda c: (c.lay(c.all, rgb(70, 58, 46)), ash(c, np.hypot(c.x - O[0], c.y - O[1]) / 17 + .2, 5))); grey = [SLAB * 1.15, SLAB * .5, SLAB * .8, SOOT]
    b.heap((*O, .0), (7, 6) if ruin else (5, 4.5), 1.5, lambda c: (c.lay(c.all, rgb(56, 48, 42)), np.subtract(c.lies, .9, out=c.lies)), seed=3); b.chunks((*O, .7), (8, 7) if ruin else (5.5, 5), 20 if ruin else 13, (1.2, 3.4), concrete(SLAB * .9, None), high=1.2, seed=4)
    for i, q in enumerate(bed.cracks[::2]): m = q[len(q) // 2]; b.litter((*m, max(bed.on(*m)[2, 3], .4)), (4.5, 4.5), 9, (.8, 2.1), grey, 20 + i)
    for i, (k, p) in enumerate(had['at'].items()):                       # a wedge that has gone lies in the gap, in pieces
        if k not in 'nesw' + 's0' * (b.state == 'damaged'): continue
        m = V(*p) * 1.3; b.heap((*m, .1), (4.4, 4.4), 1., lambda c: (c.lay(c.all, rgb(96, 82, 68)), np.subtract(c.lies, .5, out=c.lies)), seed=i); b.chunks((*m, .6), (4.6, 4.6), 11, (1.3, 3.8), concrete(SLAB * (1., .8)[i % 2], None), high=.7, seed=30 + i)
    for (x, y), lean in zip(CORNERS, had['posts']): post(b, x, y, lean, bed.on(x, y)[2, 3])
    # Its goods, larger than they were before, as the game has them
    big = (7.1, 12., 4.6); lay = lambda x, y, up=0., *turns: bed.on(x, y) @ put((0, 0, up), turned(*turns)); chests = [lay(-20, -15.2, 0, ('z', 4)), lay(-21.6, -2.2, 0, ('z', -2)) if had['at']['W'][1] > 4 else None, lay(-12.6, -7.4, 1., ('x', 16), ('y', -12), ('z', 33))] if not ruin else [lay(-20.4, -16, 0, ('z', 38)), lay(-22.6, -4.2, .3, ('y', 24), ('z', 5)), lay(-8.6, -8.8, 1.3, ('y', -18), ('x', 5), ('z', -3))]
    for M in chests: M is None or chest(b, M, big); M is None or b.cast.append(solid([move(M, np.array([(x, y, z) for x, y in ((3.3, 5.7), (-3.3, 5.7), (-3.3, -5.7), (3.3, -5.7))], float)) for z in (.2, 4.4)], 0))
    for x, y, turn, up, tilt in ((-5.6, -20.4, 4, 0, 0), (-6.6, -14.8, -14, 1.2, 17)) if not ruin else ((-7, -21.4, 24, 0, 0), (-9.5, -20.2, -17, 2.2, 14)): M = lay(x, y, up, ('x', tilt), ('z', turn)); pallet(b, M[:3, 3], (8.8, 6.2, 2.), 0, M=M)
    for x, y, turn in ((20, -.5, 8), (19.5, -8.4, -32), (18, 9, 40), (-13.5, 24, 12)) if not ruin else ((19, .5, 14), (21.5, 9, 55), (19, -14.6, -28), (-10, 23, 18)): M = lay(x, y, 0, ('z', turn)); sacks(b, M[:3, 3], (6.4, 7.6, 2.1), 0, M=M)
    for k in range(13 if ruin else 7): a, q = k * 2.4 + 1, 35 + 6.5 * ((k * .618) % 1); b.litter((q * math.cos(a), q * math.sin(a), .15), (1.5, 1.5), 1 + k % 3, (2., 4.6), grey, 40 + k, flat=9, thick=.5)
    struck(b, BURNT[b.state], [], 1.); b.casts([(x, y) for x, y in box(-26, 26, -26.5, 26.5)], (-1, .8)); b.cast += [solid([[(*(r + unit(ring.mean(0) - r) * 1.2), -1.) for r in P], [(*(r + unit(ring.mean(0) - r) * 1.2), max(plane @ (*r, 1) - .5, -.9)) for r in P]], 0) for ring, plane, sides in bed.slabs for P in [ring[[i for i, n, _ in sides]]]]
    for (x, y), lean in zip(CORNERS, had['posts']):
        if lean: z = bed.on(x, y)[2, 3]; M = put((x, y, z), turned(('y', lean[0]), ('x', lean[1]))); b.cast.append(solid([move(M, np.array([(u, v, h) for u, v in box(-.5, .5, -.5, .5)], float)) for h in (-.5, 4.8)], 0))
