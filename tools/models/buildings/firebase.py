# America's fire base: a square of sandbags with coils of wire on them, four posts for men in its corners, and in the middle a long howitzer on a block of concrete with the army's colour round its edge, between four sloping shields with two black slots each.
from PIL import Image, ImageDraw
from buildings.patriot import *

REPLACES = {s: [f'abfirebase_{k}{n}'.rstrip('_') for n in ('', 's')] for s, k in (('whole', ''), ('damaged', 'd'), ('ruin', 'e'))}
BAG, YARD_, GUN, EARTH, LINE, ROCK, SHIELD, WIRE_ = rgb(224, 218, 190), rgb(97, 98, 101), rgb(166, 170, 173), rgb(52, 47, 43), rgb(240, 194, 50), rgb(182, 182, 178), rgb(124, 126, 129), rgb(222, 228, 236)
LONG, HIGH = 3.1, 1.24                                                  # a sandbag
gunmetal = swept(metal(GUN))


# ---------------------------------------------------------------- sandbags
def sack(c, at, high=None):
    """at: where one is along the row, in bags; high: how high in rows, for those that are only painted"""
    if high is not None: at = at + .5 * (np.floor(high) % 2)
    n = np.floor(at); f = np.abs(at - n - .5) * 2; row = np.floor(high) if high is not None else n * 0; tone = chance(n, row, seed=5); c.lay(c.all, mix(np.broadcast_to(BAG * .74, c.col.shape), BAG * 1.06, tone), .95); c.col = c.col * ((1 - .28 * f ** 3) * (1 - .6 * step(.86, 1., f)))[:, None]; c.lies -= .66
    if high is not None: e = np.abs(high % 1 - .5) * 2; c.col = c.col * ((1 - .28 * e ** 3) * (1 - .6 * step(.74, 1., e)))[:, None]
def row(x, y, z, out, deep, turn=0, shift=0., arc=(-75, 75), cols=4, seed=1):
    """One row of bags along X as a single net, half of it, from x[0] to x[1]: it is pinched where one bag ends. out: 1, -1, the side to which it looks; turn: that tilted upwards, in degrees"""
    g = np.random.default_rng(seed); ends = np.unique(np.clip(np.r_[x[0], np.arange(np.floor(x[0] / LONG) - 1, x[1] / LONG + 2) * LONG + shift * LONG, x[1]], *x)); ends = ends[np.r_[True, np.diff(ends) > .6]]; at = []
    for a, e in zip(ends, ends[1:]): fat, up, d = g.uniform(.94, 1.06), g.uniform(-.05, .05), e - a; at += [(a, .66, 0), (a + .2 * d, fat, up), (e - .2 * d, fat, up)]
    at.append((ends[-1], .66, 0)); t = np.radians(np.linspace(*arc, cols) + turn); return soft(np.array([[(u, y + out * math.cos(q) * deep * k, z + lift + math.sin(q) * HIGH * .57 * k) for q in t] for u, k, lift in at]))
def apart(x, gaps, k, seed=1):
    """What is left of the way x where gaps, (middle, half width), are open: each k times as wide"""
    g = np.random.default_rng(seed); out, at = [], x[0]
    for u, w in sorted(gaps): out.append((at, u - w * k + g.uniform(-.5, .5))); at = u + w * k + g.uniform(-.5, .5)
    return [(a, e) for a, e in out + [(at, x[1])] if e - a > 1.5]
def bagged(b, x, y, top, thick, places, rows=3, lean=0., gaps=(), seed=1, flat=0):
    """A wall of sandbags along X with its outer face at -Y: y: its middle; rows modelled outside, two on top, one inside; below those a body on which bags are painted. gaps: where it is open, (place along it, half the width there above); flat: so many of the lowest rows are only painted."""
    paint = lambda shift: lambda c: sack(c, c.a / LONG - shift); h = thick / 2; level = lambda q: .45 + .55 * q
    for x_ in apart(x, gaps, .8, seed): b.share(solid([[(u, y - h + .35 - lean * .6, -1.2), (u, y + h - .3, -1.2), (u, y + h - .3, top - .5), (u, y - h + .45, top - .5)] for u in x_], .1), lambda c: sack(c, c.a / LONG, (c.c - top + .6) / HIGH), places, fine=.7)
    for u, w in gaps:
        for n in range(flat, rows): q = w * level((n + .4) / (rows + 1)) + .75; held = b.lean; [[(b.on('body', lean=M), b.sandbags([(u + s * q, y - h + .2), (u + s * q, y + h - .2)], 1, .15 + n * HIGH * .92, BAG, (thick - .4, 1.9, 1.35), seed=n + seed)) for s in (1, -1) if x[0] + 1 < u + s * q < x[1] - 1] for M in places]; b.on('body', lean=held)
    for i in range(rows - flat): [b.share(row(x_, y - h + .5 - lean * i / max(rows - 1, 1), top - 1.1 - i * HIGH * .96, -1, .62, 0, .5 * (i % 2), seed=seed + i), paint(.5 * (i % 2)), places, fine=.8) for x_ in apart(x, gaps, level(1 - (i + .6) / (rows + 1)), seed + i)]
    for i, s in enumerate((-1, 1)): [b.share(row(x_, y + s * h * .48, top - .5, -1, h * .56, 90, .25 + .5 * i, (-88, 88), 4, seed=seed + 5 + i), paint(.25 + .5 * i), places, fine=.8) for x_ in apart(x, gaps, 1, seed + 5 + i)]
    [b.share(row(x_, y + h - .45, top - 1.15, 1, .55, 0, .5, (-60, 75), 3, seed=seed + 8), paint(.5), places, fine=.6) for x_ in apart(x, gaps, .8, seed + 8)]
def burst(b, M, u, y, w, seed=1):
    """What lies in such a gap: sand, and bags that have rolled out of it. M: the side of the square."""
    held = b.lean; g = np.random.default_rng(seed); b.on('body', lean=M); b.heap((float(np.clip(u, -25.4 + w, 25.4 - w)), y + .3, .1), (w, 2.3), 1.5, lambda c: (c.lay(c.all, BAG * .82), blotch(c, 1.12, .8, .4)), seed=seed, n=10)
    for i in range(round(w * .9)): x0, y0, t = float(np.clip(u + g.uniform(-1.1, 1.1) * w, -24.6, 24.6)), y + g.uniform(-.6, 5.2), g.uniform(0, 6.3); b.on('body', lean=M @ put((x0, y0, .25 + 1.1 * max(0, 1 - math.hypot((x0 - u) / w, (y0 - y) / 2.5))), turned(('x', g.uniform(-18, 18)), ('y', g.uniform(-15, 15)), ('z', math.degrees(t))))); b.sandbags([(-1.7, 0), (1.7, 0)], 1, 0, BAG, (3.3, 1.75, 1.15), seed=i)
    b.on('body', lean=held)

LENGTH, TALL = 32., 3.25                                                  # the picture of the wire, in units
def coil(wide=1024, high=104, k=4, seed=8):
    """The picture of a coil of barbed wire from its side, 32 units long so that one does not see it come again: one wire that runs on in loops, each of another size, here three close together and there one drawn out to a gap, with barbs. Pale above, darker below. Lines thinner than a quarter of a unit are lost from afar."""
    g = np.random.default_rng(seed); at, x = [], 0.
    while x < LENGTH:                                                    # loop by loop: how far it goes on, how wide and high it is, where its middle lies
        go = g.choice([g.uniform(.5, .9), g.uniform(2.1, 3.3), g.uniform(4.2, 5.6)], p=[.26, .46, .28]); at.append((x, g.uniform(1.0, 1.75), g.uniform(1.05, 1.5), 1.6 + g.uniform(-.2, .2), g.uniform(-.4, .4))); x += go
    q = np.array(at); q[:, 0] *= LENGTH / x; q = np.r_[q, q[:1] + (LENGTH, 0, 0, 0, 0)]; t = np.linspace(0, len(q) - 1, 70 * len(q)); a = np.stack([np.interp(t, np.arange(len(q)), q[:, i]) for i in range(5)]); w = t * 2 * np.pi; u, v = a[0] - a[1] * np.sin(w) + a[4] * np.cos(w), a[3] - a[2] * np.cos(w)
    im, tone = Image.new('L', (wide * k, high * k)), Image.new('L', (wide * k, high * k), 150); d, e = ImageDraw.Draw(im), ImageDraw.Draw(tone); X, Y = wide * k / LENGTH, high * k / TALL; v = np.clip(v, .14, TALL - .16)
    def dot(x, y, r, c): [q.ellipse([(x + m - r) * X, (TALL - y - r) * Y, (x + m + r) * X, (TALL - y + r) * Y], fill=f) for m in (-LENGTH, 0, LENGTH) for q, f in ((d, 255), (e, c))]
    for i in range(len(u)): dot(u[i], v[i], .155, int(118 + 120 * v[i] / TALL * (.75 + .25 * math.sin(w[i]))))
    for i in range(9, len(u), 23): s = g.uniform(0, np.pi); [dot(u[i] + f * math.cos(s), v[i] + f * math.sin(s), .1, 235) for f in np.linspace(-.36, .36, 7)]
    small = lambda q: np.asarray(q.resize((wide, high), Image.BOX)) / 255.; return np.dstack([np.clip(WIRE_ * small(tone)[..., None] * 1.3, 0, 1), small(im)])[::-1]
def wire_on(b, a, e, z, seed=1):
    """Two rows of it beside each other, in pieces that stand a little higher or lower and lean this way and that. Each looks outwards, and so neither sand nor snow lies on it, and it is bright where the sun is and dark on the other side."""
    g = np.random.default_rng(seed); a, e = V(*a, z), V(*e, z); long = np.linalg.norm(e - a); way = unit(e - a); side = unit(np.cross(way, (0, 0, 1)))
    for s in (1, -1):
        cuts = np.linspace(0, long, max(1, round(long / 9)) + 1); cuts[1:-1] += g.uniform(-2, 2, len(cuts) - 2); u0 = g.uniform(0, 1); nets = []
        for p, q in zip(cuts, cuts[1:]):
            if s < 0 and g.uniform() < .4: continue                      # the inner row has gaps
            low, up = side * (s * .75 + g.uniform(-.3, .3)) + V(0, 0, g.uniform(-.3, .05)), side * (s * 1.25 + g.uniform(-.6, .6)); up = up + V(0, 0, TALL * g.uniform(.86, 1.04)); p_, q_ = a + way * (p - .2), a + way * (q + .2); nets.append((v_lean(b.lean, np.array([[p_ + low, q_ + low], [p_ + up, q_ + up]])), np.broadcast_to(b.lean[:3, :3] @ side, (2, 2, 3)), np.array([[(u0 + s * h / LENGTH, f) for h in (p - .2, q + .2)] for f in (.01, .99)])))
        if nets: b.wires.append((b.part, *(np.stack(q) for q in zip(*nets))))
def strands(b, at, way, n=2, seed=1):
    """Where the wire is torn: its ends hang down into the gap and curl. way: along the wall, into the gap"""
    g = np.random.default_rng(seed); way = V(*way, 0); side = V(-way[1], way[0], 0)
    for _ in range(n):
        p, s, l = V(*at) + side * g.uniform(-1, 1) + V(0, 0, g.uniform(.8, 2.6)), g.uniform(-.8, .8), g.uniform(.7, 1.25); q = [p - way * 1.2 + V(0, 0, .3), p + way * .7 * l, p + way * 1.7 * l + side * s - V(0, 0, 1.1), p + way * 2.1 * l + side * s * 1.9 - V(0, 0, 2.6), p + way * 1.5 * l + side * s * 2.6 - V(0, 0, 3.3)]; b.tube([V(*x[:2], max(x[2], .5)) for x in q], .12, lambda c: (c.lay(c.all, WIRE_ * .8, .5), setattr(c, 'lies', c.lies - 1)), 3, fine=.4)


# ---------------------------------------------------------------- the yard and the block
def yard(c):
    """Dark asphalt with a worn yellow ring round the gun; where the men stand, black pits"""
    concrete(YARD_, (12, 12), seed=7)(c); blotch(c, 1.16, .8, .06, 9); c.lies -= .85; u, v, r = np.abs(c.x + .2), np.abs(c.y), np.hypot(c.x + 1.55, c.y); wear = .55 * step(.28, .5, cloud(c.P, .6, 4, 2)) + .42
    on = lambda m, tone=LINE: c.lay(wear * m, tone); on(band(14.9, 15.95, r, .08)); on(band(-.45, .45, np.minimum(u, v), .08) * (r > 16.8) * (np.maximum(u, v) < 21.6)); on(band(20.3, 21., v, .08) * (u < 7.6)); on(band(20.3, 21., u, .08) * (v < 7.6)); on((c.x > 16.4) * (c.x < 20) * (v < 7.2) * band(.28, .72, (c.y + c.x) / 2.6 % 1, .04)); on(band(.9, 1.5, np.abs(c.x), .08) * (c.y > 16.4) * (c.y < 20), rgb(214, 214, 208)); pit = step(.2, -1.4, np.maximum(12.6 - u, 12.4 - v)); c.lay(pit, EARTH); c.lay(pit * step(5.2, 2.2, np.hypot(u - 17.4, v - 16.9)), DARK * .55); c.lies -= pit * .6
FALL = [(-9, -6.8, 2.1), (6, -6.8, 3.3), (6, -.6, 1.7), (6, 6.8, 1.2), (-9, 6.8, .2), (-9, .7, 3.)], [(0, 1, 2), (0, 2, 5), (5, 2, 4), (2, 3, 4)]          # how far its plate comes down in ruins at these places, as the original's
def middle(b, bites=(), holes=(), fall=None, off=()):
    """The block under the gun, with a shield before each of its sides. bites: its corners that are broken off; fall: how its plate sinks; holes: (x, y, z, radius) in the shields; off: those that are torn from their place, (number, how they lean)"""
    x0, x1, y = -8.85, 5.8, 6.65; P = box(x0, x1, -y, y); far = ways([P])
    def wall(c): concrete(ROCK, None)(c); joints(c, (2.45, c.t, 1.2), (40, c.z, 23.4), dark=.3, wide=.16); c.col = c.col * (.88 + .2 * chance(np.floor((c.t - 1.2) / 2.45), seed=3))[:, None]; streaks(c, 6.6, .4, colour=rgb(74, 74, 72), long=4.)
    since = b.now(); first = since[0]; b.stack(P, [(-2, .8), (6.3, .12)], wall)
    def deck(c): concrete(rgb(140, 138, 130), None)(c); q = np.hypot(c.x + 1.6, c.y); c.lay(.85 * band(5.35, 5.8, q, .08), LINE); c.lies -= .6; c.lay(np.maximum(c.z < 6.3, step(1.38, 1.3, far(np.c_[c.x, c.y]))) if not fall else step(1.38, 1.3, far(np.c_[c.x, c.y])), ARMY, team=True)
    b.stack(P, [(6.25, .12), (6.45, 0), (7.15, 0), (7.4, .25)], deck, w=.1)
    if bites: corner_off(b, first, P, ((.86, 6.3), (.8, 7.25)), 0, bites)
    if fall: b.sink(since, folded(*fall), .6, 6.3)
    else: b.round([(0, 5.1), (.9, 4.9), (1.15, 4.6), (1.15, 0)], put((-1.6, 0, 7.3), UP), steel, 26, w=.14)
    for i, (at, turn, foot) in enumerate((((5.7, 0), 0, 4.95), ((-1.7, -6.9), -90, 5.2), ((-1.7, 6.9), 90, 5.2), ((-8.9, 0), 180, 9.4))): first = len(b.pieces); M = put((*at, 0), about('z', turn)) @ dict(off).get(i, np.eye(4)); shield(b, M, foot); mine = [q for q in holes if math.dist((M @ V(3, 0, 2, 1))[:3], q[:3]) < 6]; mine and (torn(b, first, mine, 1.3, deep=.3, rim=steel), b.add(solid(wedge(foot, 3.6, 2.3, .6), .1), rubble, M, fine=.6))
    shells(b, [(7.9, -10.6, .3, 20), (-12.1, -10.9, .3, 100)] if not fall else [(8.2, -10.2, .3, 50)])
def wedge(foot, high, top, less=0.):
    """Its body, as two rings; less: so much smaller, the dark inside that one sees through a hole"""
    low, f = (6.5 if foot < 9 else 5.2) - less, foot + .5 * (foot < 9) - 1.4 * less; return [[(-.1, -6.5 + less, -.6), (f, -low, -.6), (f, low, -.6), (-.1, 6.5 - less, -.6)], [(-.1, -5.05 + less, high - less), (top - .4 * less, -5.05 + less, high - less), (top - .4 * less, 5.05 - less, high - less), (-.1, 5.05 - less, high - less)]]
def shield(b, M, foot, high=3.6, top=2.3):
    """A sloping shield of steel before a side of the block, its back at X = 0: two black slots near its upper edge. foot: how far it reaches out."""
    def plate_(c): metal(SHIELD)(c); joints(c, (40, c.b, 20), dark=.35, wide=.2); streaks(c, high, .45, colour=rgb(66, 60, 52), long=3.5); blotch(c, 1.18, .78, .22, 4); c.lies -= .55
    b.add(solid(wedge(foot, high, top), .24), plate_, M)
    def slot(c): metal(SHIELD * 1.3)(c); k = step(.16, .24, c.edge) * (c.LN[:, 2] > .8); c.lay(k, DARK * .4); c.lay(.5 * k * band(.18, .42, c.b - np.round(c.b), .05), rgb(70, 86, 100)); c.lies -= 1
    slope = math.degrees(math.atan2(high + .1, foot - top)); b.box((-.85, .85), (-2.1, 2.1), (-.12, .2), slot, at=[M @ put((top - .25, s * 2.45, high - .02), about('y', slope * .42)) for s in (1, -1)], w=.09)
def shells(b, places):
    """A few shells side by side on a board beside the shields"""
    L = [put((x, y, z), about('z', t)) for x, y, z, t in places]; b.share(solid([[(-1.9, -1.5, h), (1.9, -1.5, h), (1.9, 1.5, h), (-1.9, 1.5, h)] for h in (-.5, .25)], .08), planks(WOOD * 1.1, .75), L); b.share(lathe([(-1.6, 0), (-1.6, .42), (.5, .42), (1.3, .24), (1.7, 0)], 8, .06), lambda c: (metal(rgb(186, 150, 72))(c), c.lay(c.a > .45, rgb(92, 98, 84)), c.lay(band(.3, .5, c.a, .03), rgb(206, 70, 44)), setattr(c, 'lies', c.lies - .7)), [M @ put((0, v, .68)) for M in L for v in (-.96, 0, .96)], fine=.8)


# ---------------------------------------------------------------- the howitzer
AXLE, RISE, BORE, END = V(-.4, 0, 15.2), 24.8, 1.35, 31.2                # about what it rises, how far it does at rest, how high over that the barrel lies, and how long it is
def mount(b, lean):
    b.on('TURRET01', True, lean)
    b.round([(0, 4.7), (.5, 4.7), (.7, 4.5), (2.6, 3.5), (2.8, 3.3), (2.8, 0)], put((-1.6, 0, 8.5), UP), lambda c: (gunmetal(c), c.lay(.3 * (c.a > .6), DARK), joints(c, (np.pi / 4, np.arctan2(c.c, c.b), .3), dark=.3, wide=.05)), 24, w=.14)
    cheek = [(3.2, 11), (1.9, 15.9), (-.1, 17.7), (-1.4, 17.4), (-4.4, 14.6), (-6.7, 12.1), (-6.3, 11)]
    for s in (1, -1):
        b.hull(cheek, tuple(sorted((s * 2.05, s * 3.2))), lambda c: (metal(GUN * 1.1)(c), c.lay((np.abs(c.N[:, 1]) > .8) * band(.75, 1.05, c.edge, .06) * .45, DARK)), w=.2)
        b.round([(0, 1.35), (.5, 1.35), (.9, .8), (.9, 0)], put((*(AXLE[0], s * 3.2), AXLE[2]), about('z', s * 90)), steel, 14, w=.1)
        b.rod((-3.6, s * 3, 12.7), (-3.6, s * 5.6, 12.7), .22, steel, 6); b.round([(-.15, 1.15), (.15, 1.15), (.15, .85), (-.15, .85)], put((-3.6, s * 5.5, 12.7), about('z', 90)), steel, 14, w=.05, fine=.7)
    b.box((-5.9, -3.9), (-5, -3.2), (11.1, 13.3), metal(TUBE), w=.18); b.box((-2.4, 1.8), (-2.1, 2.1), (10.8, 12.4), steel, w=.16)
def howitzer(b, lean, sag=0., holes=(), torn_=False):
    """sag: the barrel is bent down by so many degrees; holes: in the cover of the cradle, (x, y, z, radius) along the barrel; torn_: its two rods have sprung off, its cover hangs aslant with its sheet peeled up, and its muzzle is broken"""
    M = lean @ put(AXLE, about('y', -RISE)); at = lambda x=0, y=0, z=BORE: M @ put((x, y, z)); b.on('TURRETEL', True)
    b.round([(-6.4, 0), (-6.4, 1.45), (-6.1, 1.7), (-2.6, 1.75), (-2.2, 1.5), (16.2, 1.22), (16.2, 0)], at(), lambda c: (gunmetal(c), joints(c, (3.1, c.a, .4), dark=.28, wide=.14)), 16, w=.14)
    b.hull([(-5.6, .3), (-4.6, -1.5), (3.2, -1.8), (15.2, -.25), (15.4, .4)], 1.15, steel, at=M, w=.16); [b.box((x - .55, x + .55), (-2., 2.), (.1, 2.9), steel, at=[M], w=.16) for x in (6.2, 15.3)]
    rod_ = metal(LID * .9)
    if torn_:                                                            # one rod hangs by its rear end and has sprung up and out, the other by its front and hangs down
        b.tube([(-3.2, 2.3, 3.1), (1.5, 2.45, 3.), (5., 3.3, 3.5), (8.2, 5.4, 5.), (10.2, 7.6, 7.2)], .4, rod_, 7, at=M, fine=.7); b.tube([(14.6, -1.75, 1.2), (11.6, -2.1, 1.1), (8.6, -3.4, -.2), (6.6, -5., -2.8)], .4, rod_, 7, at=M, fine=.7); [b.box((-4, -2.4), sorted((s * 1.6, s * 2.9)), (2.4, 3.8), steel, at=[M], w=.16) for s in (1, -1)]
    else:
      for s in (1, -1): b.round([(0, .42), (17.4, .42)], along(tuple((M @ V(-3.2, s * 2.3, 3.1, 1))[:3]), tuple((M @ V(14.6, s * 1.75, 1.2, 1))[:3])), rod_, 8, w=0, fine=.7); b.box((-4, -2.4), sorted((s * 1.6, s * 2.9)), (2.4, 3.8), steel, at=[M], w=.16)
    b.round([(3.4, 0), (3.4, .8), (3.7, 1), (11.6, .85), (11.9, .6), (11.9, 0)], at(z=BORE + 1.95), metal(GUN * 1.12), 12, w=.1)
    b.on('HOUSECOLOR03' if b.state != 'ruin' else 'HOUSECOLOR033', True); first = len(b.pieces); C = M @ put((-1.2, 0, 2), turned(('x', 11), ('z', 7), ('y', -4))) @ put((1.2, 0, -1.7)) if torn_ else M; b.hull([(-5.9, 1.2), (-5.7, 3.4), (-5.1, 3.9), (3, 3.55), (3.5, 3.1), (3.5, 1.2)], 1.62, army, at=C, w=.3); torn(b, first, [(*(C @ V(*q[:3], 1))[:3], q[3]) for q in holes], .8) if holes else None; holes and b.hull([(-5.6, 1.3), (-5.3, 3.3), (3, 3.1), (3.2, 1.3)], 1.4, DARK * 1.3, at=C, w=.1, fine=.4)
    if torn_:                                                            # a piece of its sheet, curled up out of the hole
        net = np.array([[(-3.9 + .3 * j, .9 - 1.55 * i - .25 * (i == 2) * (j % 2), 3.72 + (.2, .9, 2.1, 2.9)[i] - .12 * j) for j in range(5)] for i in range(3)]) + np.array([(.0, .0, -.15)]); up = sheet_up(net); b.add(up, army, C); b.add(lining(up), metal(IRON * .7), C, fine=.5)
    b.on('BARREL01', True, M @ put((15, 0, BORE), about('y', sag)) @ put((-15, 0, -BORE)) @ np.linalg.inv(M)); END = globals()['END'] - 1.9 * torn_; first = len(b.pieces); b.round([(15.6, 1.), (END - 4.4, .8), (END - 4.4, 0)], at(), metal(GUN * 1.06), 14, w=.1); b.round([(16.4, 1.12), (17.6, 1.12)], at(), steel, 14, w=.08)
    def brake(c): army(c); c.lay((np.abs(c.LN[:, 1]) > .55) * (np.abs((c.a - END + 1.1) % 1.5 - .75) < .34) * (c.a > END - 3.6) * (c.a < END - .6), DARK); hole = step(.68, .6, np.hypot(c.b, c.c)) * (c.a > END - 1.3); c.lay(hole, DARK * .6); c.team = c.team * (1 - np.clip(c.col.max(1) < .2, 0, 1)); c.lies -= hole
    b.round([(END - 4.5, .82), (END - 4.4, 1.38), (END - 4, 1.5), (END - .4, 1.42), (END, 1.2), (END, .66), (END - 1.2, .6), (END - 1.2, 0)], at(), brake, 16, w=.08)
    if torn_: torn(b, first, [(*(b.lean @ V(END - .3, -1.3, BORE + .9, 1))[:3], 1.5)], .7)

# What it has suffered. gaps: where the outer wall is open, for each of its four sides (the first looks to -Y, the next to X): (place along it, half the width)
SIDE = [put((0, 0, 0), about('z', i * 90)) for i in range(4)]
HURT = {'whole': dict(), 'damaged': dict(gaps={0: [(4, 4.2)], 1: [(-9, 3.6)]}, bites=[(5.9, -6.7, 6.4, 2.8, 1)], shields=[(-4.6, -10.4, 2.4, 2., 1)], cover=[(-2.5, -1.6, 3.8, 1.6)], look=dict(bright=.9), soot=[(4, -24, 2, 9), (24, -9, 2, 9), (5, -7, 5, 7), (-5, -11, 4, 6), (-3, -2, 18, 5), (-22, 15, 1, 8), (13, 9, 0, 8), (-14, -18, 0, 7)]),
        'ruin': dict(gaps={0: [(-6, 5.), (21, 6)], 1: [(-21, 6), (2, 3.5)], 2: [(-9, 4.5)], 3: [(3, 4)]}, bites=[(6.2, -6.9, 6.6, 1.9, 1), (-9, 6.7, 6.2, 3.2)], shields=[(8.6, 3.6, 2.6, 2.1, 1), (-5.5, -10, 2.4, 2.3, 1)], off=[(1, put((.5, 0, -.2), turned(('y', 9), ('x', 7)))), (2, put((.4, 0, 0), turned(('x', -6))))], cover=[(-3, -1.4, 3.8, 2.3), (2.6, 1.2, 3.4, 1.3)], sag=5, fall=FALL, much=.42, look=dict(bright=.9), soot=[(-6, -23, 2, 9), (22, -21, 2, 10), (24, 3, 2, 7), (5, -6, 3, 7), (-4, -11, 3, 6), (-3, 0, 15, 5), (-9, 23, 2, 8), (-23, -3, 2, 8), (12, 10, 0, 8), (-14, 12, 0, 8), (-14, -15, 0, 8), (14, -1, 18, 5)])}

def make(state='whole'):
    b = Building(concrete(BLOCK), state, ('BARBY3' if state == 'ruin' else 'BARBY',), pages=1 + (state != 'whole')); hurt = HURT[state]; gaps = hurt.get('gaps', {}); ruin = state == 'ruin'; raised(b, (), AXLE, 0, 7.5 if ruin else 8.4); toolbox.wire, b.look['wide'] = coil, .28; b.soot = hurt.get('soot', []); b.look |= dict(bright=.94, dusty=.12) | hurt.get('look', {})
    b.slab(box(-25.4, 25.4, -25.2, 25.2), .3, 1.2, yard, fine=.9)
    for i, side in enumerate(SIDE if b.hurt else [None]): bagged(b, (-26, 26), -24.2, 3.75, 4.1, [side] if b.hurt else SIDE, 3, .55, gaps.get(i, ()), flat=int(ruin)); [burst(b, side, u, -24.2, w, seed=7 * i + n) for n, (u, w) in enumerate(gaps.get(i, ()))]
    for i, side in enumerate(SIDE): b.on('body', lean=side); [(wire_on(b, (a, -23.9), (e, -23.9), 3.35, 10 * i + n), [strands(b, (u, -23.9, 3.4), (s, 0), 2, 10 * i + n) for u, s in ((a, -1), (e, 1)) if abs(u) < 22]) for n, (a, e) in enumerate(apart((-24.6, 24.6), gaps.get(i, ()), 1.1, i))]
    b.on('body'); spin = lambda t: put((0, 0, 0), about('z', t)); bagged(b, (9.2, 22.6), 10.6, 3.35, 3.5, [spin(0), spin(180), FLIP, spin(180) @ FLIP], 1, seed=11); bagged(b, (12.2, 22.6), 11., 3.35, 3.5, [spin(90), spin(270), FLIP @ spin(90), FLIP @ spin(270)], 1, seed=21); bags = b.pieces[1:]
    if ruin: charred(b, bags, .3, size=.14, grain=(.9, .26))
    middle(b, hurt.get('bites', ()), hurt.get('shields', ()), hurt.get('fall'), hurt.get('off', ())); lean = put((-1.6, 0, 6), turned(('x', 7), ('y', 3))) @ put((1.6, 0, -8.5)) if ruin else np.eye(4); mount(b, lean); howitzer(b, lean, hurt.get('sag', 0), hurt.get('cover', ()), ruin); ruin and charred(b, [p for p in b.pieces if not any(p is q for q in bags) and not p.part.startswith('HOUSECOLOR')], hurt['much'], grain=(1.1, .36)); b.on('body'); return b
