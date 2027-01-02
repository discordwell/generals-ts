# How the later houses of Central Asia burn, what is left of them, and what soldiers bring who sit in them. On top of stan_second.py, whose words hold here too.
#   done(.., soot=dict(..))   the last word, as there; with soot= in clouds of single specks (`singed`), black at their heart and thin at their edge, in place of the drifts and rings of `burnt`
#   gash, well           a hole in a roof, each of another shape; what one sees through it: dark walls and a dark floor of its own, so that nobody looks through a house onto the street
#   lid, block           as there, with such holes
#   blind                windows that have burnt out as a part of the wall's own paint: where the wall is broken they are broken with it, and no bay stands there as plain plaster
#   shivers, wreckage, spikes    paint of a black heap full of sharp pale pieces; such a heap from wall to wall, in flat facets; plates that stick out of it
#   manned               rolls of wire and rows of sandbags of our own, where soldiers put theirs: the drawing lays snow on those of the game, and white wire on white ground says nothing
from houses.stan_second import *
from houses import stan_second, town
import json, struct

# ---------------------------------------------------------------- soot
def grain(P, seed=8):
    """Specks of half a unit to three units, about -1 to 1"""
    return (.5 * cloud(P, 1.05, seed, 2) + .5 * cloud(P * V(1, 1, .75), .34, seed + 1, 3) - .5) / .17
def singed(b, much=.16, film=.5, core=.9, wide=1., ring=1., seed=8, tone=None, rise=1., above=None):
    """Soot on all that stands now, as a sponge leaves it. b.fires: (x, y, z, r, up), a fire at a window, a hole or a wall: round it a cloud of specks, closed and black in its middle, single ones at its edge, drawn upwards on a wall. b.blown: windows that have burnt out, each with its own. much: of the specks that lie all over, in broad fields; film: how much the grey between them darkens; wide: how wide the clouds are; rise: how far up a wall they go; above: (from, to, how much), heights between which more and more of all is black"""
    fires, b.soot = list(b.fires), []; blown = np.array(b.blown, float).reshape(-1, 4); black = rgb(27, 27, 28) if tone is None else V(*tone)
    def over(paint):
        def skin(c):
            paint(c); P = c.P; wall = np.abs(c.N[:, 2]) < .62; bent = P + 6 * np.stack([cloud(P, .11, seed + 20 + k, 2) - .5 for k in range(3)], 1) * V(1, 1, .6); k = np.zeros(len(P))
            for x, y, z, r, up in fires: d = bent - (x, y, z); u = np.hypot(d[:, 0], d[:, 1]) / (r * wide); v = np.where(d[:, 2] > 0, d[:, 2] / (up * rise), -d[:, 2] / (.8 * r)); k = np.maximum(k, np.where(wall, 1 - np.hypot(u * 1.15, v * .9), 1 - np.hypot(u * .8, .5 * d[:, 2] / r)))
            for x, y, z, r in blown:
                near = np.nonzero((np.abs(P[:, 0] - x) < 3 * r) & (np.abs(P[:, 1] - y) < 3 * r) & (np.abs(P[:, 2] - z) < 4 * r))[0]
                if len(near): d = bent[near] - (x, y, z); k[near] = np.maximum(k[near], ring * (1.25 - np.hypot(np.hypot(d[:, 0], d[:, 1]) / (1.5 * r), np.where(d[:, 2] > 0, d[:, 2] / (2.9 * r), d[:, 2] / (1.3 * r)))))
            g = grain(P, seed); near_ = np.clip(k + .3, 0, 1.3) / 1.3; dens = 1.15 * near_ ** 1.5 + much * np.clip(1 + 5.5 * (cloud(P * V(1, 1, .7), .075, seed + 11, 3) - .5), 0, 2.4) + (0 if above is None else above[2] * step(above[0], above[1], bent[:, 2] + 5 * (cloud(P, .16, seed + 12, 3) - .5))); speck = step(.34, 1.08, dens + .34 * g); veil = film * np.clip(1.25 * dens + .16 * g, 0, 1)
            before = c.glow; c.col = c.col * (1 - veil[:, None] * V(.95, .95, .93)); c.lay(core * speck, black * (.7 + .7 * cloud(P, .8, seed + 5, 2))[:, None]); c.glow = before * (1 - step(.3, .6, dens))[:, None]; c.rough = np.maximum(c.rough, .9 * speck); c.lies = c.lies - .35 * veil - .5 * speck
        return skin
    for p in b.pieces: p.paint = over(p.paint)
def done(b, top=30., gain=1., k=.62, snow=1., soot=None, **more):
    if soot is None or not b.hurt or b.state not in soot.get('only', HARM): return stan_second.done(b, top, gain, k, snow, **more)
    fires(b, k); b.look |= dict(rim=.03, bright=b.look['bright'] * HARM[b.state] * (gain.get(b.state, 1.) if isinstance(gain, dict) else gain)); how = {q: v.get(b.state) if isinstance(v, dict) else v for q, v in soot.items() if q != 'only'}; singed(b, **{q: v for q, v in how.items() if v is not None}); hurt, b.hurt = b.hurt, False; settle(b, top); b.hurt = hurt
    for p in b.pieces: p.paint = steep(p.paint, snow)
    return b


# ---------------------------------------------------------------- holes
SHAPES = [(-1, -.2), (-.55, -.62), (.05, -.3), (.5, -.7), (1, -.25), (.62, .1), (.3, .05), (.05, .62), (-.4, .22), (-.8, .5)], [(-.95, -.85), (-.25, -1), (-.1, -.3), (.55, -.5), (1, -.05), (.7, .55), (.15, .3), (-.2, .8), (-.8, .5), (-.5, -.1)], [(-1, -.65), (-.3, -.3), (.35, -.8), (1, -.4), (.45, 0), (.7, .7), (.1, .35), (-.25, 1), (-.45, .2), (-1, .1)], [(-1, -.1), (-.35, -.35), (.2, -.9), (.45, -.25), (1, .1), (.35, .45), (-.1, .25), (-.5, .6)]
def gash(x, y, r, turn=0, seed=1):
    """The outline of a hole, r: half its length along X and Y before it is turned. Four shapes, none a disc: a slit, a hook, a star torn on one side, a wedge"""
    g = np.random.default_rng(seed); q = np.array(SHAPES[seed % len(SHAPES)], float); q = np.stack([q, (q + np.roll(q, -1, 0)) / 2 + g.uniform(-.09, .09, q.shape)], 1).reshape(-1, 2) * np.broadcast_to(r, 2) * g.uniform(.94, 1.1); c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn)); return q @ np.array([(c, s), (-s, c)]) + (x, y)
def well(b, outline, under, deep=5., wide=1.3, room=None, seed=1, at=None):
    """What lies below a hole in a roof: a dark room whose walls begin at the edge of the hole, wider than that below, with broken pieces on its floor. under(x, y): how high the underside of the roof is; room: an outline that it may not leave; at: a matrix in which all this is meant"""
    q = flatly(outline); q = q if kit.turning(q) > 0 else q[::-1]; mid = (q.min(0) + q.max(0)) / 2; g = np.random.default_rng(seed); a = np.sort(np.arctan2(*(q - mid).T[::-1])); far = np.array([max(np.linalg.norm(p - mid) for p in q if abs((math.atan2(*(p - mid)[::-1]) - t + math.pi) % (2 * math.pi) - math.pi) < .6) for t in a]); ring = np.c_[np.cos(a), np.sin(a)] * far[:, None]
    if room is not None: lo, hi = flatly(room).min(0) + 1.3, flatly(room).max(0) - 1.3
    def level(k, down, rough=0.): p = mid + ring * k; p = p if room is None else np.clip(p, lo, hi); return np.c_[p, [under(*u) - down for u in p] + rough * g.uniform(-1, 1, len(p))]
    net = [level(1.04, .1), level(wide, .7), level(wide, deep), level(.55, deep - .2, .7), level(.02, deep - .9)]; sheets = [Sheet(s.at, -s.normal, s.flat, s.tri, s.edge) for s in soft(np.array(net), True)]; roof_ = under(*mid)
    b.add(sheets, lambda c: (cinders(c, BURNT * .7, seed), c.lay(.6 * (np.abs(c.N[:, 2]) < .6), CHAR * .6), c.col.__imul__((.30 + .22 * step(roof_ - 1, roof_ - deep, c.c))[:, None]), c.__dict__.update(lies=c.lies - 1)), at, fine=.5)
def frayed(paint, holes):
    """Round a hole a roof is black, in specks that grow fewer; no brown ring, by which it would be an eye"""
    far = ways(holes)
    def skin(c): paint(c); d = far(c.P[:, :2]); k = step(.1, .8, 1.15 - d / 2.6 + .42 * grain(c.P, 17)); c.lay(.88 * k, rgb(26, 25, 25)); c.lies -= .6 * k
    return skin
def lid(b, plan, low, planes, coat, cover, bites=(), pits=(), over=0., thick=.7, seed=1, ends=None, fine=.6, skip=(), deep=5.):
    """As of stan_second; its holes are of unlike shapes, and below each lies a dark room. pits: (x, y, (half its length, its width)[, turned by])"""
    tears = [gash(x, y, r, *(t or [30 * (i % 3) - 25]), seed=seed + 3 * i) for i, (x, y, r, *t) in enumerate(pits)]; stan_parts.lid(b, plan, low, planes, coat, frayed(b.painter(cover), tears) if tears else cover, bites, (), over, thick, seed, ends, fine, skip, tears); roof_ = lambda x, y: min(h + a * x + e * y for h, a, e in planes)
    for i, q in enumerate(tears): well(b, q, lambda x, y: roof_(x, y) - thick * .6, deep, 1.3, plan, seed + i); x, y = q.mean(0); ribs(b, q, roof_(x, y) - thick - .5 - 1.2 * (min(abs(a) + abs(e) for _, a, e in planes) > .3))
def block(plan, top, pits=(), fill=0., floors=(), **k):
    o = stan_second.block(plan, top, (), fill, floors, **k); o.tears = [gash(x, y, r, *(t or [25 * (i % 3) - 20]), seed=o.seed + 3 * i) for i, (x, y, r, *t) in enumerate(pits)]; return o


# ---------------------------------------------------------------- windows in the paint of a wall
def blind(c, spots, wide, tall, round_=False, frame=None, dark=rgb(17, 16, 15), rim_=.55, sash_=None):
    """Burnt-out windows at these places (matrices as `wall_spots` gives them), painted by a wall itself. frame: the colour of the stone round them; sash_: what is left of their bars"""
    for M in spots:
        rel = c.P - M[:3, 3]; u, out = rel @ M[:3, 0], rel @ M[:3, 1]; v = rel[:, 2]; near = (np.abs(out) < 1.3) * (np.abs(c.N @ M[:3, 1]) > .5); half = wide / 2
        if not near.any(): continue
        x = np.abs(u); y = v - (tall - half if round_ else tall); d = np.where((y > 0) & round_, np.hypot(x, y) - half, np.maximum(x - half, v - tall)); d = np.maximum(d, -v); frame is not None and c.lay(.9 * near * step(rim_ + .1, rim_ - .1, d), frame); inside = near * step(.08, -.08, d); c.lay(inside, dark); sash_ is not None and c.lay(.8 * inside * step(.16, .08, np.minimum(x, np.abs(v - tall * .5))) * step(.42, .5, men.noise(np.c_[u * 0 + M[0, 3], v * .3, u * .3 + M[1, 3]], 1., 7)), sash_); c.glow = c.glow * (1 - inside)[:, None]


# ---------------------------------------------------------------- heaps
ASHEN = rgb(188, 176, 152), rgb(126, 112, 92), rgb(96, 74, 56), rgb(70, 66, 62), rgb(150, 142, 130)
def shivers(c, base=rgb(44, 38, 33), dark=rgb(13, 12, 12), tones=ASHEN, much=.5, sizes=((4.2, .42), (2.3, .5), (1.25, .5)), seed=3, black=.62):
    """Black cinders full of sharp broken pieces, each a crooked plate of its own size, tone and way: not one of them touches the next, or they would be a pavement"""
    c.lay(c.all, base, .95); blotch(c, 1.35, .6, .13, seed, .9); c.lay(black * step(.42, .58, .6 * cloud(c.P, .15, seed + 5, 3) + .4 * cloud(c.P, .8, seed + 6, 2)), dark); tones = np.array(tones); flat_ = c.P[:, :2] + .55 * c.P[:, 2:] * V(1, .6)
    for n, (size, part) in enumerate(sizes):
        t = .5 + 1.1 * n; q = flat_ @ np.array([(math.cos(t), math.sin(t)), (-math.sin(t), math.cos(t))]) / size; i = np.floor(q); f = q - i - .5; r = [chance(i[:, 0], i[:, 1], seed=seed + 31 * n + k) for k in range(7)]; f = f - .24 * np.c_[r[0] - .5, r[1] - .5]; a = r[2] * np.pi; u, v = f[:, 0] * np.cos(a) + f[:, 1] * np.sin(a), f[:, 1] * np.cos(a) - f[:, 0] * np.sin(a)
        d = np.max([np.abs(u + .5 * v * (r[3] - .5)) / (.2 + .17 * r[3]), np.abs(v - .25 * u * (r[4] - .5)) / (.08 + .18 * r[4]), np.abs(u + v) / (.24 + .1 * r[0])], 0); on = (r[5] < part * 2 * much) * step(1.06, .9, d); tone = tones[np.minimum((r[6] * len(tones)).astype(int), len(tones) - 1)]; c.lay(.55 * (r[5] < part * 2 * much) * step(1.5, 1.05, d), dark); c.lay(.95 * on, tone * (.62 + .5 * r[3] + .22 * (v > 0))[:, None])
    c.lies -= .55
def among(paint, mask, seed=3, **k):
    """A wall or a shell that has burnt so far that it is broken plates on black: `shivers` where mask(c) says so"""
    def skin(c): paint(c); held, bare = c.col.copy(), c.lies.copy(); shivers(c, seed=seed, **k); q = np.clip(mask(c), 0, 1); c.col = mix(held, c.col, q); c.lies = bare * (1 - q) + c.lies * q
    return skin
def charry(seed=3, **k): return lambda c: shivers(c, seed=seed, **k)
def facets_(net):
    """A field of heights in flat three-cornered facets, looking up. net: rows along X, columns along Y, of (x, y, z)"""
    P = np.asarray(net, float); a, b_, c, d = P[:-1, :-1], P[1:, :-1], P[1:, 1:], P[:-1, 1:]; way = (np.indices(a.shape[:2]).sum(0) % 2).astype(bool)[..., None, None]; T = np.where(way, np.stack([a, b_, c, a, c, d], 2), np.stack([a, b_, d, b_, c, d], 2)).reshape(-1, 3, 3)
    n = unit(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])); at = T.reshape(-1, 3); return Sheet(at, n.repeat(3, 0), at[:, :2], np.arange(len(at)).reshape(-1, 3), lambda q: np.full(len(q), 9.))
def wreckage(b, x, y, high, paint=None, cell=4.6, rough=.9, seed=1, out=None, fine=.85):
    """A heap from wall to wall over the field x, y: (from, to), high(x, y) says how high. rough: how uneven, out: how far beside the field its foot is pushed here and there. Out: f(x, y), how high it lies, for what stands in it"""
    g = np.random.default_rng(seed); n, m = (max(3, round((e - a) / cell)) for a, e in (x, y)); X, Y = np.meshgrid(np.linspace(*x, n + 1), np.linspace(*y, m + 1), indexing='ij'); push = .33 * cell; X[1:-1] += g.uniform(-push, push, (n - 1, m + 1)); Y[:, 1:-1] += g.uniform(-push, push, (n + 1, m - 1)); Z = np.vectorize(high)(X, Y) + rough * g.uniform(-1, 1, X.shape)
    if out is not None: edge = np.ones(X.shape, bool); edge[1:-1, 1:-1] = False; X, Y, Z = X + edge * (X - np.mean(x)) / np.ptp(x) * 2 * out * g.uniform(-.5, 1, X.shape), Y + edge * (Y - np.mean(y)) / np.ptp(y) * 2 * out * g.uniform(-.5, 1, X.shape), np.where(edge, -.5, Z)
    b.add([facets_(np.dstack([X, Y, Z]))], paint if paint is not None else charry(seed), fine=fine); return lambda u, v: float(high(u, v))
def spikes(b, spots, paints, size=(3., 7.), seed=4, steep=(18, 62), thick=.35, fine=.8):
    """Broken plates that stick out of a heap, each another way: (x, y, z). paints: their kinds, each one piece of the picture"""
    g = np.random.default_rng(seed); ways = [[] for _ in paints]
    for i, (x, y, z) in enumerate(spots): L = g.uniform(*size); ways[i % len(paints)].append(put((x, y, z - .3), turned(('x', g.uniform(-16, 16)), ('y', -g.uniform(*steep)), ('z', g.uniform(0, 360)))) @ np.diag([L, L * g.uniform(.35, .8), 1, 1]))
    for k, (paint, M) in enumerate(zip(paints, ways)):
        q = np.array([(-.25, -.5), (.62, -.38), (1, .05), (.55, .5), (-.25, .4)]) * (1, 1 - .15 * (k % 3)); skin = b.painter(paint); M and b.add(solid([np.c_[q, np.full(5, z)] for z in (-thick, 0)], 0), lambda c, skin=skin: (skin(c), c.lay(.6 * (np.abs(c.LN[:, 2]) < .5), BURNT * .8), c.__dict__.update(lies=c.lies - .5)), M, fine=fine)
def ridge_casts(b, *at):
    """Shadows of heaps: (x, y, half its length along X, along Y, how high)"""
    c, s = np.cos(np.arange(6) * np.pi / 3), np.sin(np.arange(6) * np.pi / 3); b.stiff += [solid([np.c_[x + c * rx * e, y + s * ry * e, np.full(6, h)] for e, h in ((.82, -.5), (.6, high * .5), (.2, high * .8))], 0) for x, y, rx, ry, high in at]


# ---------------------------------------------------------------- what soldiers bring
SACK = rgb(150, 131, 98)
def sacked(c):
    """Three courses of sandbags, each sack a little other than the next, dark where they meet"""
    top = c.LN[:, 2] > .75; row = np.where(top, 3, np.floor(np.clip(c.c, 0, 3.2) / 1.08)); u = c.a / 2.9 + .5 * (row % 2); k = np.floor(u); v = np.where(top, np.abs(c.b) / 1.5, np.abs((c.c / 1.08) % 1 - .5) * 2); d = (np.abs((u - k - .5) * 2) ** 2.6 + v ** 2.6) ** (1 / 2.6); t = chance(k, row, np.sign(c.b), seed=5)
    c.lay(c.all, SACK, .95); c.col = c.col * (.78 + .34 * t)[:, None] * (1 + .16 * top)[:, None]; c.lay(.18 * (t * 7 % 1 > .6), rgb(112, 108, 84)); c.lay(.8 * step(.84, 1.04, d), rgb(44, 37, 28)); c.col = c.col * (.9 + .2 * cloud(c.P, 1.3, 5, 2))[:, None]; c.lies -= 1
def manned(b, bags=(), wire=(), gone=()):
    """Where soldiers sit in the house: rows of sandbags, and rolls of wire, each from (x, y) to (x, y), and z, the height of its foot; a roll may say how high it is (3.6). Those of the game are taken away (`BROUGHT`). gone: bites; a row ends where the wall below it is broken down"""
    if not b.held: return
    def kept(a, e, z, *h):
        a, e, t = V(*a), V(*e), np.linspace(0, 1, 13); free = np.array([z < 2 or all(np.hypot(*(a + (e - a) * k - q[:2])) > q[2] * .95 for q in gone) for k in t]); runs, i = [], 0
        for k in range(14):
            if k == 13 or not free[k]: runs.append((k - i, i)); i = k + 1
        n, i = max(runs); return [(a + (e - a) * t[i], a + (e - a) * t[i + n - 1], z, *h)] if n > 4 else []
    bags, wire = ([r for q in rows for r in kept(*q)] for rows in (bags, wire))
    b.without = [*dict.fromkeys([*(b.without or []), *BROUGHT[b.replaces[0].split('_')[0]]])]; near, b.soot = b.soot, []; places = []
    for a, e, z in bags: a, e = V(*a), V(*e); L = np.linalg.norm(e - a); n = max(1, round(L / 8.7)); t = math.degrees(math.atan2(*(e - a)[::-1])); places += [put((*(a + (e - a) * (i + .5) / n), z), turned(('z', t))) @ np.diag([L / n / 8.7, 1, 1, 1]) for i in range(n)]
    if places: x = np.array([-4.35, -1.45, 1.45, 4.35]); dip = np.array([.3, .1, .22, .05]); prof = [(-1.8, -.4), (-1.75, 1.1), (-1.5, 2.3), (-1.05, 3.2), (1.05, 3.2), (1.5, 2.3), (1.75, 1.1), (1.8, -.4)]; net = np.array([[(u, y * (1 - .1 * s / .22), z - s * (z > 2)) for y, z in prof] for u, s in zip(x, dip)]); ends = [panel(put((s * 4.35, 0, 0), np.stack([V(0, float(s), 0), V(0, 0, 1.), V(float(s), 0, 0)], 1)), [(y * s, z) for y, z in prof][::-s]) for s in (-1, 1)]; b.add(soft(net) + ends, sacked, places, fine=1.1)
    nets = []
    for a, e, z, *h in wire:
        a, e, h = V(*a), V(*e), h[0] if h else 3.6; L = np.linalg.norm(e - a); s = V(-(e - a)[1], (e - a)[0]) / L * .42 * h; end = max(1, round(L / 7.2))
        for k in (1, -1): nets.append(([[(*(a - k * s), z - .2), (*(e - k * s), z - .2)], [(*(a + k * s), z + h), (*(e + k * s), z + h)]], V(*(s / np.linalg.norm(s)) * k, .05), [[(.18 * (k < 0), .02), (end + .18 * (k < 0), .02)], [(.18 * (k < 0), .98), (end + .18 * (k < 0), .98)]]))
    if nets: b.wiring = dict(coil=True); at = np.array([[[move(b.lean, V(*p)) for p in row] for row in q[0]] for q in nets] if b.lean is not None else [q[0] for q in nets], float); b.wires.append((b.part, at, np.array([np.broadcast_to(unit(q[1]), (2, 2, 3)) for q in nets]), np.array([q[2] for q in nets], float)))
    b.soot = near
chain = toolbox.wire
def wire(n=128, coil=False, **k):
    """The picture of wire: as the toolbox has it, or a roll of barbed wire, loop behind loop, 7.2 units long and as high as the roll"""
    if not coil: return chain(n, **k)
    y, x = (np.mgrid[:n, :n] + .5) / n * V(3.6, 7.2)[:, None, None]; d = np.min([np.abs(np.hypot((x - a + 3.6) % 7.2 - 3.6, (y - h) * 1.02) - r) for a, h, r in ((1.1, 1.8, 1.52), (3.3, 1.72, 1.42), (5.8, 1.82, 1.56))], 0)
    return np.dstack([np.broadcast_to(rgb(44, 43, 44), (n, n, 3)) * (1.3 - .5 * step(0, .2, d))[..., None], step(.235, .10, d)])
toolbox.wire = wire
def numbered(name, *n): return [f'{name}{i:02d}' for i in n]
BROUGHT = dict(                                                          # the names of the game's wire and sandbags over all its models with soldiers inside; flag, pole and strip of colour stay its own
    cbsovbld2=['SNDBG', 'SNDBG1', *numbered('SNDBG', *range(1, 8)), 'SNDBG_D', 'SNDBG_D1', *numbered('SNDBG_D', *range(1, 8)), 'BWRLG_DK', *numbered('BWRSM_DK', *range(1, 18))], cbtconvst1=['SNDBG', *numbered('SNDBG', *range(1, 8)), 'BARBWIRESM_B', *numbered('BARBWIRESM_B', *range(1, 6)), 'BWRLG_DK', 'BWRLG_DK01', 'BWRLG_DK02', 'BWRSM_DK', 'BWRSM_DK01'],
    cbtconvst2=['SNDBG', *numbered('SNDBG', *range(1, 11)), 'BARBWIRELG_B', *numbered('BARBWIRELG_B', *range(1, 8))], cbtsmlrtl2=['SNDBG', 'SNDBG2', 'SNDBG3', *numbered('SNDBG', *range(4, 8)), 'BWRLG_DK', 'BWRLG_DK01', 'BWRSM_DK', *'12345', '06', '07', '08', '09', '10'], cbtoutpost=[*numbered('SNDBG', *range(2, 10)), 'BWRLG_DK', 'BWRLG_DK01', 'BWRSM_DK', *numbered('BWRSM_DK', *range(1, 5))],
    cbtgasstn=['SNDBG', 'SNDBG2', *numbered('SNDBG', *range(1, 14)), *'12345', '10', '11', '12', '13'], cbthanger1=['SNDBG01', 'SNDBG06', 'SNDBG07', 'SNDBG2', 'BWRLG_DK', 'BWRSM_DK', 'BWRSM_DK01'], cbthanger2=['SNDBG2', *numbered('SNDBG', 1, 3, 4, 5, 6, 7), 'BWRLG_DK', *numbered('BWRLG_DK', *range(1, 5))], cbquonset1=['SNDBG2', 'BWRLG_LT', 'BWRLG_LT01', 'BWRSM_LT'],
    cmtgovbuil=['WIRE06', 'WIRES', 'BOX02'], cbtschlhs=['SNDBG', 'SNDBG01', 'SNDBG02', 'SNDBG03', *numbered('BARBWIRELG_W', 5, 6, 7)], cbtoildepo=['SNDBG03', 'SNDBG1', 'BWRSM_DK', *numbered('BWRSM_DK', *range(1, 9))], cboldmslm=['BARRICADE', 'BARRICADE01', 'BARBWIRE', 'BARBWIRE_LONG_D', 'BARBWIRESM_B', *numbered('BARBWIRESM_B', *range(1, 5))], cbtaltower=[*numbered('SNDBG', 4, 5, 6, 7), *numbered('BWRSM_DK', *range(1, 9))],
    cbsecrtlab=['SNDBG1', *numbered('SNDBG', *range(4, 18)), *numbered('BARBWIRE', 9, *range(13, 33))])
def round_(plan, z, seed=3, inn=1., share_=.7, sides=None, high=3.6):
    """Rolls for `manned` along the edge of a roof: on each side one or two, with a gap"""
    q = inside_(plan, inn); g = np.random.default_rng(seed); out = []
    for i in range(len(q)) if sides is None else sides:
        a, d = q[i], q[(i + 1) % len(q)] - q[i]; L = np.linalg.norm(d); n = 1 if L < 30 else 2
        if L > 6: out += [(tuple(a + d * (j + t) / n), tuple(a + d * (j + t + share_) / n), z, high) for j in range(n) for t in [g.uniform(.04, .96 - share_)]]
    return out
def small(path, sheet=None, of=town.small):
    """As the town's, which takes the last material of a file for that of the shared picture: where there is wire, its own stands behind that, so the two change places first"""
    f = open(path, 'rb').read(); n = struct.unpack('<I', f[12:16])[0]; top = json.loads(f[20:20 + n]); m = top['materials']
    if sheet and m[-1]['name'] == 'wire':
        k = len(m) - 1; m[k - 1:] = [m[k], m[k - 1]]
        for q in top['meshes']:
            for p in q['primitives']: p['material'] = {k: k - 1, k - 1: k}.get(p['material'], p['material'])
        text = json.dumps(top, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4); open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 20 + len(text) + len(f) - 20 - n) + struct.pack('<I4s', len(text), b'JSON') + text + f[20 + n:])
    of(path, sheet)
town.small = small
