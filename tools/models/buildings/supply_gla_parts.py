# What the GLA's supply stash has beside gla_parts.py, and what others could use. Each takes the building `b` first.
#
#   sacks       full sacks, tied at the neck or lying on each other: sugar, rice, whatever was on the lorry
#   goods       a crate as they are thrown from aeroplanes and taken from harbours: boards, a frame, a stencilled mark; `green` ones are the army's
#   pallet      what they stand on
#   claw_mark   the sign on the stash's orange cloths: three claws with thorns round a plain stone, a sign made up by us; `dyed_sign` is the cloth with it, in folds
#   spread      cloth between four corners that hangs through, with a hem, seen from below too; `plates` are its shadow
#   shaft       a clay pillar with five flat sides and bands in the army's colour, whole or broken off; `daubed` its paint, course by course; `shaft_cast` its shadow
#   tangle      barbed wire as it is when it has lain there for years: flat, unlike, pulled apart, with barbs (gla_parts.coils has large new rings)
#   drifts      snow in thick drifts on what is level; without it the drawing leaves only patches there
#   boxed       the simple body that throws a crate's shadow
#   cistern     a round tank of sheet, rust running down it, with a lid
#   ribbed      a golden dome with six ribs, a ring in the army's colour and a spire
from buildings.command_gla_parts import *

JUTE, FLOUR, CRATE, FIELD = rgb(206, 172, 114), rgb(226, 212, 176), rgb(150, 124, 82), rgb(78, 98, 72)
GOLDEN, ORANGE = rgb(250, 190, 78), rgb(200, 102, 28)
shrink = lambda plan, t: inset(np.c_[flatly(plan), flatly(plan)[:, :1] * 0], up_, t, False)[:, :2]
spin = lambda at, *turns: put(at, turned(*turns)) @ put(-V(*at))         # turned about a place


# ---------------------------------------------------------------- goods
def sackcloth(colour, tied):
    def paint(c):
        c.lay(c.all, colour, .95); c.col = c.col * (.88 + .24 * cloud(c.L, .55, 5, 2))[:, None]
        if tied: turn = np.arctan2(c.c, c.b); c.col = c.col * (1 - .22 * step(.25, .55, c.a) * (.5 + .5 * np.cos(turn * 7)))[:, None]; c.lay(.85 * step(.055, .03, np.abs(c.a - .8)), rgb(96, 66, 40))
        else: c.col = c.col * (1 - .30 * np.exp(-((np.abs(c.a) - .43) / .025) ** 2) - .16 * np.exp(-(c.c / .05) ** 2))[:, None]
    return paint
def sacks(b, standing=(), lying=(), size=4.2, colours=(JUTE, FLOUR, JUTE * .86), seed=1):
    """standing: (x, y, z), lying: (x, y, z, degrees), z where it lies. One sack is `size` long."""
    g = np.random.default_rng(seed); shape = [(0, .0), (0, .27), (.12, .36), (.42, .38), (.66, .28), (.80, .10), (.93, .17), (.96, 0)]; ring = np.linspace(0, 2 * np.pi, 9)[:-1]; wob = g.uniform(.9, 1.1, (len(shape), 8)); stand = soft(np.array([[(x, r * w * math.cos(a) * 1.08, r * w * math.sin(a) * .92) for a, w in zip(ring, row)] for (x, r), row in zip(shape, wob)]), True)
    lie = soft(np.array([[(x, .29 * k * math.cos(a), .155 * k * math.sin(a) + .02 * (1 - k)) for a in np.radians((10, 90, 170, 200, 270, 340))] for x, k in ((-.5, .55), (-.42, .9), (-.15, 1.), (.15, 1.), (.42, .9), (.5, .55))]), True); ends = [face(np.array([(-.5, .16 * math.cos(a), .085 * math.sin(a)) for a in np.radians((10, 90, 170, 200, 270, 340))])[::-1], V(-1., 0, 0)), face(np.array([(.5, .16 * math.cos(a), .085 * math.sin(a)) for a in np.radians((10, 90, 170, 200, 270, 340))]), V(1., 0, 0))]
    def places(M): s = size * g.uniform(.92, 1.08); M[:3, :3] = M[:3, :3] * s; return M
    up = [places(put(p[:3], turned(('z', g.uniform(0, 360))) @ UP @ about('z', g.uniform(-6, 6)))) for p in standing]; flat = [places(put((p[0], p[1], p[2] + .15 * size), turned(('x', g.uniform(-4, 4)), ('y', g.uniform(-4, 4)), ('z', p[3] + g.uniform(-7, 7))))) for p in lying]
    for k, colour in enumerate(colours):
        if up[k::len(colours)]: b.share([Sheet(s.at, s.normal, s.flat, s.tri, s.edge) for s in stand], sackcloth(colour, True), up[k::len(colours)], fine=size * .8)
        if flat[k::len(colours)]: b.share([Sheet(s.at, s.normal, s.flat, s.tri, s.edge) for s in lie + ends], sackcloth(colour, False), flat[k::len(colours)], fine=size * .8)
def heap_of_sacks(x, y, z, n, rows, turn=0, size=4.2):
    """Places for `sacks(lying=)`: n beside each other, each row one less, laid like bricks"""
    c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn)); w, h = size * .55, size * .29; return [(x - s * w * (i - (n - r - 1) / 2), y + c * w * (i - (n - r - 1) / 2), z + h * r, turn) for r in range(rows) for i in range(n - r)]
def goods(b, M, size, colour=CRATE, mark=None, lid=True, **k):
    """size: (long, wide, high), standing on M. mark: 0 a diamond, 1 two bars, 2 an arrow up: painted on through a stencil, never writing."""
    x, y, h = size; M = M if np.shape(M) == (4, 4) else put(M[:3], turned(('z', M[3])))
    def skin(c):
        n = np.abs(c.LN).argmax(1); u, v = np.where(n == 0, c.b, c.a), np.where(n == 2, c.b, c.c); hu, hv = np.where(n == 0, y, x) / 2, np.where(n == 2, y, h) / 2; c.lay(c.all, colour, .9); wide = 1.25; row = np.floor((v + 9 * wide) / wide); who = chances(3, row, n * 7. + (c.LN.sum(1) > 0)); c.col = c.col * (.86 + .3 * who)[:, None]; c.col = c.col * (1 - .34 * np.exp(-((np.abs((v / wide) % 1 - .5) - .5) * wide / .13) ** 2))[:, None]
        e = np.minimum(hu - np.abs(u), hv - np.abs(v)); beam = step(1.0, .86, e); c.col = mix(c.col, np.broadcast_to(colour * 1.2, c.col.shape), .9 * beam); c.col = c.col * (1 - .42 * np.exp(-((e - 1.05) / .14) ** 2))[:, None]; blotch(c, 1.1, .86, .25, 4)
        if mark is not None: s = np.minimum(hu, hv) * .52; p, q = u / s, v / s; on = {0: step(1, .9, np.abs(p) + np.abs(q)) * step(.5, .6, np.abs(p) + np.abs(q)), 1: step(.5, .42, np.abs(np.abs(p) - .55) * 2) * step(1, .9, np.abs(q)), 2: np.maximum(step(.06, -.06, np.abs(p) - (.9 - q) * .8) * (q > .1), step(.06, -.06, np.abs(p) - .22) * (np.abs(q) < .9) * (q <= .1))}[mark]; c.lay(.72 * on * (n != 2), CREAM * .96 if colour.sum() < .9 else DARK * 1.2); c.bare = c.all * .35; c.lies -= .05; c.lies -= .2
    b.box((-x / 2, x / 2), (-y / 2, y / 2), (0, h), skin, at=[M], w=.22, **{'fine': 1., **k})
def pallet(b, M, x, y):
    M = M if np.shape(M) == (4, 4) else put(M[:3], turned(('z', M[3]))); b.box((-x / 2, x / 2), (-y / 2, y / 2), (0, .7), lambda c: (planks(TIMBER * 1.25, 1.3, level=False)(c), c.lay((np.abs(c.LN[:, 2]) < .5) * (c.c < -.05) * step(.3, .45, np.abs((c.a + c.b) / 3 % 1 - .5) * 2), DARK)), at=[M], w=.08, fine=.7)


# ---------------------------------------------------------------- cloth
CLAWS = ((8, 148, 1.05, 3.55, .5), (136, 262, .62, 3.85, -.45), (250, 381, .86, 3.45, .35))          # from, to (degrees), how thick in its middle, how far out, how far its point runs outwards
THORNS = ((24, 1.5, .5, .5), (62, 2.1, .62, -.5), (112, 1.35, .5, .6), (163, 1.9, .55, .7), (205, 1.2, .42, -.5), (238, 2.2, .6, .6), (286, 1.4, .5, -.6), (322, 2., .62, .5), (356, 1.2, .42, .4))          # where, how long, half as thick at its foot, how far it bends
def claw_mark(u, v):
    """Three claws, each thick in its middle and thin at its points, thrown round a plain stone, and thorns outwards from them, no two alike. About 11 units high, its middle at 0: how much of each place (u across, v up) lies on it."""
    q, t = np.hypot(u, v / 1.06), np.degrees(np.arctan2(v, u)) % 360; on = np.zeros(len(u))
    for a, e, thick, far, out in CLAWS:
        for turn in (0, 360): w = (t + turn - a) / (e - a); inside = (w > 0) & (w < 1); w = np.clip(w, 0, 1); r = far + out * (2 * w - 1) ** 3; on = np.maximum(on, inside * step(.06, -.06, np.abs(q - r) - thick * np.sin(np.pi * w) ** .8 / 2))
    for at, long, half, bend in THORNS: way = (t - at + 180) % 360 - 180; up = (q - 3.55) / long; side = np.radians(way) * q - bend * np.clip(up, 0, 1) ** 2; on = np.maximum(on, (np.abs(way) < 60) * (up > -.3) * step(.05, -.05, np.abs(side) - half * (1 - np.clip(up, 0, 1))) * (up < 1))
    return np.maximum(on, step(.03, -.03, np.abs(u / 1.5) ** 1.35 + np.abs((v + .1) / 2.05) ** 1.35 - 1))
def dyed_sign(at, across, up, field, size=1.3, colour=ORANGE, seed=3, snow=6.):
    """Orange cloth over `field` ((x, x), (y, y)), in folds that run from its corners, with the claws on it, their middle at `at`, `across` and `up` its two ways (x, y, z). snow: so far from its upper edge lies a drift"""
    a, u = unit(V(*across)), unit(V(*up)); old = weathered(*field, colour, seed); top = max((V(x, y, at[2]) - V(*at)) @ u for x in field[0] for y in field[1])
    def paint(c):
        old(c); p = c.L - V(*at); x, y = p @ a, p @ u; n = cloud(np.c_[x * .55 + .8 * np.sin(y * .3), y * .09, x * 0], .6, seed + 4, 3); c.col = mix(c.col, np.broadcast_to(colour * (1.1, 1.12, 1.05), c.col.shape), .42) * (.80 + .44 * step(.34, .66, n))[:, None]; c.lay(.30 * step(.60, .74, n), rgb(244, 168, 76)); fold = np.abs((x / 5.1 + .12 * np.sin(y * .5 + seed)) % 1 - .5) * 5.1; c.col = c.col * (1 - .26 * np.exp(-(fold / .28) ** 2) + .15 * np.exp(-((fold - .65) / .35) ** 2))[:, None]
        m = claw_mark(x / size, y / size); worn_ = step(.64, .50, cloud(c.L, .5, seed + 7, 3)); dark = claw_mark(x / size * .965, y / size * .965 + .05); c.col = c.col * (1 - .30 * np.clip(dark - m, 0, 1))[:, None]; c.lay(.96 * m * (.76 + .24 * worn_), rgb(246, 232, 196) * (.90 + .20 * n)[:, None]); c.lies = .45 * step(.55, .66, cloud(c.L, .2, seed + 9, 3)) + 1.1 * step(snow, snow * .35, top - y + 5 * (cloud(c.L, .3, seed + 11, 2) - .5)) - .75 - .5 * m * (top - y > snow * .6)
    return paint
def plates(b, corners, sag=1.5, cut=3, drop=.6, gone=()):
    """The shadow of `spread` and `awning`: plates that hang a little below the cloth. corners: as of `spread`; gone: numbers of those where it has burnt through"""
    a, e, f, g = (V(*q) for q in corners); at = lambda u, v: ((a * (1 - v) + e * v) * (1 - u) + (g * (1 - v) + f * v) * u) - up_ * (sag * 2 * (u * (1 - u) + v * (1 - v)) + drop); k = np.linspace(.03, .97, cut + 1); torn_cast(b, [(at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)) for i, (u0, u1) in enumerate(zip(k, k[1:])) for j, (v0, v1) in enumerate(zip(k, k[1:])) if i * cut + j not in gone], thick=.2)
def spread(b, corners, sag=1.5, paint=None, hem=1., n=8, holes=(), seed=3):
    """corners: (x, y, z) against the clock. holes: (x, y, z, radius), burnt through."""
    a, e, f, g = (V(*q) for q in corners); u, v = np.meshgrid(np.linspace(0, 1, n + 1), np.linspace(0, 1, n + 1), indexing='ij'); u, v = u[..., None], v[..., None]; pull = 4 * (u * (1 - u) + v * (1 - v)) / 2; mid = (a + e + f + g) / 4; net = (a * (1 - v) + e * v) * (1 - u) + (g * (1 - v) + f * v) * u; way = (mid - net) * (1, 1, 0); net = net + way * (.10 * (4 * u * (1 - u) * (np.abs(v - .5) == .5) + 4 * v * (1 - v) * (np.abs(u - .5) == .5))) - up_ * sag * pull + up_ * (.14 * np.sin(u * 11 + seed) * np.sin(v * 8))
    top = sheet_up(net)[0]; edge = np.concatenate([net[0], net[1:, -1], net[-1, -2::-1], net[-2::-1, 0]]); out = unit((edge - mid) * (1, 1, 0)); k = np.arange(len(edge)); line = np.stack([edge, edge + out * .15 - up_ * (hem * (1 - .4 * (k % 2)))[:, None]]); skirt = grid(line, np.stack([out, out]))
    if holes: top.tri = top.tri[torn(net.reshape(-1, 3), holes, seed, .3)[top.tri].max(1) > 0]; skirt.tri = skirt.tri[torn(line.reshape(-1, 3), holes, seed, .3)[skirt.tri].max(1) > 0]
    coat = paint if paint is not None else dyed(seed=seed); under = [Sheet(q.at, -q.normal, q.flat, q.tri[:, ::-1], q.edge) for q in (top, skirt)]
    b.add([top, skirt] + under, lambda c: (coat(c), holes and c.lay(.95 * step(2.6, .4, torn(c.P, holes, seed, .3)), SOOT)), fine=1.1)


# ---------------------------------------------------------------- what stands there
def colour_of(b):
    """The army's colour; a broken house is painted darker as a whole, and this not: whose it is, one has to see also when it burns."""
    def paint(c): sign(c); c.col = c.col / b.look['bright'] * (1.05 if b.hurt else .94); c.bare = c.all * (.8 if b.hurt else .45)
    return paint
SHAFT = [(-1.5, 3.4), (17.4, 2.85), (21., 2.08), (25.2, 2.08), (28.1, 3.15)]          # the pillar: height, how far its corners stand out
FIVE = np.radians(-18 + 72 * np.arange(5))
def ring_of(h, r, rough=0., g=None): return np.array([(h + (g.uniform(-rough, rough) if rough else 0), r * math.sin(t), -r * math.cos(t)) for t in FIVE])
def bands_at(b): w = .35 * b.hurt; return ((4. - w / 2, 5.2 + w), (14.9 - w, 16.1 + w), (26.5 - w, 27.7))
def shaft(b, M, paint, low=None, left=None, roll=0., seed=1):
    """M: where it stands, or how it lies. low, left: a piece of it, broken off below and above, in steps of bricks. roll: it is turned about itself."""
    g = np.random.default_rng(seed); M = (M if np.shape(M) == (4, 4) else put(M)) @ put((0, 0, 0), turned(('z', roll)) @ UP); at = lambda h: np.interp(h, *zip(*SHAFT)); a, e = -1.5 if low is None else low, 28.1 if left is None else left; rows = [ring_of(a, at(a), 1.1 * (low is not None), g)] + [ring_of(h, r) for h, r in SHAFT[1:-1] if a + 1.2 < h < e - 1.2] + [ring_of(e, at(e), 1.1 * (left is not None), g)]; b.add(solid(rows, .22), paint, M, fine=1.35)
    for h, s, on in ((a, -1, low is not None), (e, 1, left is not None)):          # bricks that stand out of the break, and holes where others were
        if on: b.add([q for i in range(7) for t, r in [(2 * np.pi * i / 7 + g.uniform(-.3, .3), at(h) * (.66 if i < 5 else .25))] for q in solid([[(h + s * (x + k) - s * .9, r * math.sin(t) + y * math.cos(t) * .8 + z * math.sin(t) * .5, -r * math.cos(t) + y * math.sin(t) * .8 - z * math.cos(t) * .5) for y, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for k in [g.uniform(0, 1.2)] for x in (0, 1.5)], .1)], lambda c: (c.lay(c.all, rgb(168, 96, 66), .95), blotch(c, 1.25, .7, .8, 4)), M, fine=.9)
    for z0, z1 in bands_at(b):
        if (low is None or z0 > low + .6) and (left is None or z1 < left - .6): b.add(solid([ring_of(z0, at(z0) + .24), ring_of(z1, at(z1) + .24)], .1), colour_of(b), M, fine=1.2)
def shaft_cast(b, M, low=None, left=None, roll=0.):
    M = (M if np.shape(M) == (4, 4) else put(M)) @ put((0, 0, 0), turned(('z', roll)) @ UP); at = lambda h: np.interp(h, *zip(*SHAFT)) - .3; a, e = -1.5 if low is None else low + .6, 27.9 if left is None else left - .6; b.cast.append([Sheet(move(M, sh.at), sh.normal @ M[:3, :3].T, sh.flat, sh.tri, sh.edge) for sh in solid([ring_of(h, at(h)) for h in [a] + [h for h, _ in SHAFT[1:-1] if a + .5 < h < e - .5] + [e]], 0)])
def daubed(c):
    """Its paint, course by course from below: clay as the walls', red bricks where it has come off, a course of rust red and one of ochre, a stripe that was blue, and a faded poster with a sun on it. All by its own height, so it is the same when it lies."""
    h, t = c.a, np.arctan2(c.b, -c.c); s = t / (2 * np.pi) * 18; way = np.c_[h, 3. * np.cos(t), 3. * np.sin(t)]; n, m, fine_ = cloud(way * (.8, 1, 1), .21, 21, 3), cloud(way * (1, 1, 1), .8, 23, 3), cloud(way, 1.9, 25, 2); rag = 1.5 * (n - .5) + 1.3 * (m - .5); side = np.abs(c.LN[:, 0]) < .6
    c.lay(c.all, rgb(214, 190, 142), .95); c.lay(.7 * step(.50, .62, n), rgb(226, 208, 168)); c.lay(.8 * step(13.6, 13.1, np.abs(h - 20.6) + 9.6 + 1.6 * rag), rgb(224, 210, 182)); course = lambda z0, z1, k, rough=1.2: k * side * step(-.12, .12, h - z0 + rough * rag) * step(.12, -.12, h - z1 + rough * rag * .8)
    c.lay(course(16.5, 18.3, .85, .7), rgb(196, 134, 56)); c.lay(course(13.2, 14.7, .85, .5), rgb(160, 70, 44)); c.lay(course(24.2, 25.4, .6, .8), rgb(128, 146, 152)); c.lay(course(1.6, 2.9, .6, .9), rgb(176, 104, 52))
    wall = np.maximum.reduce([course(9.6, 12.4, 1, 3.6) * step(.36, .5, n), course(19.4, 21.8, 1, 3.) * step(.40, .52, n + .2 * (m - .5)), side * step(.63, .645, n * .62 + m * .38 + .05 * np.cos(t * 2 + 1))]); held = c.col.copy(); row = np.floor(h / 1.15); who = chances(7, row, np.floor((s + 1.3 * (row % 2)) / 2.6)); c.col = rgb(168, 94, 62) * (.78 + .5 * who)[:, None]; joints(c, (1.15, h, .57), (2.6, s + 1.3 * (row % 2), 0), dark=.42, wide=.15); c.col = held * (1 - wall)[:, None] + c.col * wall[:, None]
    c.col = c.col * (.84 + .32 * m)[:, None] * (1 + .2 * (fine_ - .5))[:, None]; run = cloud(np.c_[s * .95, h * .06, s * 0], 1., 27, 2)
    for top, long in ((26.4, 7), (14.8, 6), (3.9, 4)): below = top - h; c.lay(.62 * side * step(.50, .68, run) * step(-.1, .3, below) * np.exp(-np.maximum(below, 0) / long), rgb(112, 72, 42))
    u = (s + 54 / 360 * 18 + 9) % 18 - 9; v = h - 8.3; paper = side * step(.05, -.05, np.maximum(np.abs(u) - 1.35, np.abs(v) - 2.1) + .5 * np.maximum(m - .5, 0) * 2 * (v > .6)); c.lay(.9 * paper, rgb(208, 196, 128) * (.8 + .3 * m)[:, None]); c.lay(.75 * paper * step(.08, -.08, np.hypot(u, v - .45) - .72), rgb(150, 62, 40)); c.lay(.6 * paper * step(.06, -.06, np.abs(v + 1.15) - .32), rgb(70, 92, 76)); c.lay(.45 * side * step(3.4, .2, h + 2 * (m - .5)), EARTH * .7)
    c.col = c.col * (1 + .30 * side)[:, None]; c.edge = np.where(wall > .5, 9., c.edge)


# ---------------------------------------------------------------- wire
FLAT = 26., 3.9                                                         # so many units the picture of the wire is wide, and high
def snarl(wide=1024, high=134, colour=rgb(186, 197, 210)):
    """The picture of old barbed wire from the side: one line that turns and turns, here close, there pulled apart to a wave, pressed flat by its own weight; a second one thinner behind it; barbs. Its white is cold, or the sun of a desert makes copper of it."""
    from PIL import Image, ImageDraw; k = 4; im = Image.new('L', (wide * k, high * k)); d = ImageDraw.Draw(im); sx, sy = wide * k / FLAT[0], high * k / FLAT[1]; tone = np.zeros((high, wide)); g = np.random.default_rng(11)
    for seed, turns, thick, tall in ((3, 9, .17, 1.), (8, 4, .13, .8)):
        t = np.linspace(0, 1, 2600); wave = lambda a, n: sum(a * math.sin(1 + seed * i) * np.sin(2 * np.pi * (i * t * n + seed * .37 * i)) for i in (1, 2, 3)); turn = 2 * np.pi * (turns * t) + wave(.55, 1); rx = 1.3 + wave(.5, 2); ry = np.clip(1.3 + wave(.55, 3), .55, 1.75) * tall; x = FLAT[0] * t + wave(1., 2) + rx * np.cos(turn); y = .15 + ry + ry * np.sin(turn) + .25 * np.clip(wave(1, 2), 0, 1); P = np.c_[x, y]
        for off in (-FLAT[0], 0, FLAT[0]):
            d.line([((px + off) * sx, (FLAT[1] - py) * sy) for px, py in P], fill=255, width=round(thick * sx * 1.35), joint='curve')
            for i in range(20, 2600, 74): a = g.uniform(0, np.pi) if off else (i * 1.7) % np.pi; c_, s_ = .26 * math.cos(a), .26 * math.sin(a); [d.line([((P[i, 0] + off - q * c_) * sx, (FLAT[1] - P[i, 1] - w * s_) * sy), ((P[i, 0] + off + q * c_) * sx, (FLAT[1] - P[i, 1] + w * s_) * sy)], fill=255, width=round(.11 * sx)) for q, w in ((1, 1), (1, -1))]
    cover = np.asarray(im.resize((wide, high), Image.BOX))[::-1] / 255.; y = (np.arange(high) + .5) / high; return np.dstack([np.broadcast_to(colour, (high, wide, 3)) * (.70 + .30 * step(.1, .7, y))[:, None, None], np.clip(cover * 1.5, 0, 1)])
def tangle(b, path, z, high=3.6, wide=2.2, closed=False):
    """Barbed wire along a path: two pictures of it that lean against each other. z: one height, or one for each corner."""
    toolbox.wire = snarl; q = flatly(path); q = np.r_[q, q[:1]] if closed else q; h = np.broadcast_to(z, len(q)); run = .1; k = FLAT[1] / high
    for a, e, za, ze in zip(q, q[1:], h, h[1:]):
        d = unit(e - a); o = V(d[1], -d[0], 0); A, E, n = V(*a, za), V(*e, ze), np.linalg.norm(e - a) / FLAT[0] * k; run += .31
        for s in (1, -1): b.wires.append((b.part, np.array([[A + o * s * wide / 2, E + o * s * wide / 2], [A - o * s * wide * .3 + up_ * high, E - o * s * wide * .3 + up_ * high]]), up_, np.array([[(run + s * .23, .01), (run + s * .23 + n, .01)], [(run + s * .23, .99), (run + s * .23 + n, .99)]])))


# ---------------------------------------------------------------- winter
LEE = unit(V(1, -1, 0))
def drifts(b, pieces, much=.5):
    """Snow in thick soft drifts on these pieces. The drawing leaves snow where the surface leans by 20 to 45 degrees and blows half of it off what is level (`coverAt` of enhance_lain.rs), so what is level here takes the light as if it leaned by 23. Sand, which lies as a thin film, does not become more by it. much: how much of them is covered, in a desert by sand; 0: no more than the paint says, for what one has to know by its colour (snow lies twice as thick on it all the same)"""
    for p in pieces:
        R = [q[:3, :3] / np.cbrt(abs(np.linalg.det(q[:3, :3]))) for q in p.places]; p.snowed = min(much, getattr(p, 'snowed', 1))
        if max(np.abs(q[2] - R[0][2]).max() for q in R) > .12: continue
        for sh in p.sheets:
            n = sh.normal @ R[0].T; on = n[:, 2] > .92
            if on.any(): h = n * (1, 1, 0); w = np.linalg.norm(h, axis=1, keepdims=True); h = np.where(w > .05, h / np.maximum(w, 1e-6), LEE); sh.normal = np.where(on[:, None], unit(h * .39 + up_ * .92), n) @ R[0]
def drifted(c, much=.5):
    """How thick it lies there, with soft gaps. much: how much of it is white; from .6 on also where its own paint would keep it bare (waves of sheet), but for glass and lamps"""
    if much > .6: c.lies = np.where(c.lies > -.8, np.maximum(c.lies, -.1), c.lies)
    c.lies += min(1.25, .9 + .5 * much) * step(.56 - .24 * much, .68 - .24 * much, cloud(c.P * V(1, 1, .6), .20, 17, 3) + .25 * (cloud(c.P, .8, 19, 2) - .5)) - .9
def boxed(b, M, size, less=.25):
    """The shadow of a crate: M, size as of `goods`"""
    x, y, h = size; M = M if np.shape(M) == (4, 4) else put(M[:3], turned(('z', M[3]))); x, y = x / 2 - less, y / 2 - less; b.cast.append([Sheet(move(M, sh.at), sh.normal @ M[:3, :3].T, sh.flat, sh.tri, sh.edge) for sh in solid([[(-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)] for z in (-.5, h - less)], 0)])


def cistern(b, at, r, high, lean=None, open_=False):
    """A tank of pale sheet, two hoops round it, rust from the rim down; a lid with a hatch, or its top torn open."""
    def skin(c):
        q = np.hypot(c.b, c.c); t = np.arctan2(c.c, c.b) * r; c.lay(c.all, rgb(224, 232, 238), .6); blotch(c, 1.06, .88, .2, 4); side = np.abs(c.LN[:, 0]) < .5; c.col = c.col * (1 + .3 * side)[:, None]; c.bare = c.all * .5; n = cloud(np.c_[t * .9, c.a * .07, t * 0], 1., 6, 2); c.lay(.85 * side * step(.52, .70, n + .16 * step(high * .4, high, c.a)) * (.35 + .65 * step(0, high, c.a)), rgb(156, 104, 76)); c.lay(.8 * side * step(1.6, .2, c.a + 1.2 * n), RUSTY * .8); c.col = c.col * (1 - .25 * side * np.exp(-((t / (r * np.pi / 4)) % 1 - .5) ** 2 / .0016))[:, None]
        c.lay(.6 * ~side * step(.56, .72, cloud(c.P, .35, 9, 3) + .2 * step(r * .5, r, q)), RUSTY * .95); c.lies -= .1
    hoops = [(h, h + .5) for h in (high * .34, high * .68)]; p = [(-.4, r), (high, r), (high + .15, r - .12)] + ([(high + .5, r * .55), (high + .62, 0)] if not open_ else [(high - .2, r - .4), (1., r - .5), (1., 0)]); M = put(at, UP) if lean is None else lean @ put(at, UP); b.round(p, M, skin, 20, w=.15, fine=1.1)
    for lo, hi in hoops + [(high - .55, high + .05)]: b.round([(lo, r - .05), (lo + .05, r + .22), (hi - .05, r + .22), (hi, r - .05)], M, lambda c: (c.lay(c.all, rgb(196, 196, 190), .6), blotch(c, 1.1, .8, .3, 2)), 20, w=.06, fine=.8)
    if not open_: b.round([(high + .3, 1.5), (high + 1.1, 1.5), (high + 1.3, 1.2), (high + 1.3, 0)], M @ put((0, r * .30, -r * .2)), lambda c: (c.lay(c.all, RUSTY * .9, .6), blotch(c, 1.2, .8, .4, 2)), 9, w=.1, fine=.9)
SIX = np.radians(60 * np.arange(6))
def ribbed(b, at, r, torn_=(), tip=None):
    """`at`: the middle of its foot, where its walls end. torn_: (x, y, z, radius) where it is broken open. tip: how its spire leans, a matrix, or 'gone'."""
    x, y, z = at; prof = [(r, z), (r * .985, z + .8), (r * .935, z + 1.75), (r * .85, z + 2.7), (r * .73, z + 3.6), (r * .58, z + 4.35), (r * .41, z + 4.95), (r * .24, z + 5.35), (.9, z + 5.6)]
    def skin(c):
        a = np.arctan2(c.P[:, 1] - y, c.P[:, 0] - x); f = (a / (np.pi / 3)) % 1; seam = np.minimum(f, 1 - f); c.lay(c.all, GOLDEN, .42); c.col = mix(c.col, rgb(196, 134, 50), .5 * step(.5, .72, cloud(c.P, .22, 8, 3))); c.col = mix(c.col, rgb(255, 228, 140), .6 * step(.52, .75, cloud(c.P, .16, 15, 2))); c.col = c.col * (1 - .24 * np.exp(-(seam / .07) ** 2))[:, None]; joints(c, (1.9, c.P[:, 2] * 1.15, .2), dark=.14, wide=.14); streaks(c, z + 5.4, .3, rgb(120, 76, 34), 7, 4); c.col = c.col * (.90 + .30 * np.exp(-((c.P[:, 2] - z - 3.9) / 1.3) ** 2) - .12 * step(2, 0, c.P[:, 2] - z))[:, None]; c.lies += .1 + .55 * step(.34, .58, c.N[:, 2]) * step(.95, .75, c.N[:, 2])
    n_ = len(b.pieces); shell(b, at, prof, skin, lambda c: (c.lay(c.all, rgb(54, 40, 30)), blotch(c, 1.2, .7, .3)), torn_, .45, 30, 9, rough=.35); [setattr(sh, 'normal', np.where((sh.normal[:, 2:] > .1), unit(sh.normal + up_ * .26), sh.normal)) for p in b.pieces[n_:] for sh in p.sheets]          # a little more of the sky than it has, or snow would lie on its very top only
    for a in SIX:
        p = np.array([(x + q * 1.012 * math.cos(a), y + q * 1.012 * math.sin(a), h) for q, h in prof]); on = torn(p, torn_, 3, .35) > .2 if torn_ else np.ones(len(p), bool)
        for i, j in np.nonzero(np.diff(np.r_[0, on, 0]))[0].reshape(-1, 2):
            if j - i > 1: b.tube(p[i:j], .3, GOLDEN * 1.1, 5, fine=.6)
    if not isinstance(tip, str): b.round([(-.4, 1.35), (.2, 1.4), (.7, .7), (1.4, 1.0), (2., .45), (2.5, .5), (6.9, .1), (6.9, 0)], (np.eye(4) if tip is None else tip) @ put((x, y, z + 5.5), UP), metal(rgb(74, 66, 58)), 9, w=.06, fine=.9)
