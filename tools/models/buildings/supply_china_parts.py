# What China's supply center has beside china_parts.py, warfactory_china_parts.py and command_china_parts.py, for other buildings too: silos, loads below a tarpaulin, drums, a cooler for a flat roof, square ridges that end in gold.
#
# spine                        the beam along the edge between two sides of a curved roof (`Eaves`), its end bent up and golden
# silo, spout                  a round steel silo with a rusty rim and a ladder; the wide bent pipe out of which it is emptied
# load, tarpaulin, chest       six long crates on beams, on them a load below green tarpaulin, tied down; each of both by itself
# drums                        three stacks of oil drums
# timbers                      a heavy block of old beams that goes into the ground, for a crane to stand on
# cooler                       a box with a fan and slats
# planks_, scorched, burnt_floor     strewn boards; paint after a fire; what one sees below a hole
# fires, drifts                burnt ground that runs out from walls and rubble in streaks; soft drifts of snow on a yard
# wreckage, wrecked            paint of cinders full of broken pieces; a low wide heap with that paint and pieces of brick and wall on it
# blast                        where a single shell has burst on the ground
from buildings.warfactory_china_parts import *
from buildings.command_china_parts import Gable, gable_roof, ridge, horn, beam_round, bars, shards, torn, GILT, PALE, posts

def covered(base=rgb(154, 105, 70), pitch=2.15, course=3.7, seed=3):
    """Round tiles in rows that run down a slope, each row of another tone with a dark gap beside it, each tile a little over the next."""
    def paint(c):
        n = np.floor(c.t / pitch); dice = lambda k, *q: men.noise(np.stack([n, *q, n * 0][:3], -1) * 1., 1.7, seed + k); s = c.s + course * dice(3, n * 0); m = np.floor(s / course); c.lay(c.all, base, .8); c.col = c.col * (.78 + .3 * ridges(c.t - pitch / 2, pitch) + .26 * dice(0, n * 0) * 1. + .16 * (dice(1, m) - .5))[:, None]; joints(c, (pitch, c.t, 0), dark=.45, wide=.22); edge = (s / course) % 1 * course; c.col = c.col * (1 - .22 * np.exp(-(edge / .22) ** 2) + .1 * np.exp(-((edge - .6) / .3) ** 2))[:, None]; blotch(c, 1.1, .82, .1, seed)
        c.lies -= .1 + .6 * step(.42, .62, cloud(np.c_[c.t * .6, c.s * .12, c.t * 0 + seed], .8, seed + 2, 2))      # snow slides off in streaks: one still sees what the roof is made of
    return paint
FOOT_ = rubble(rgb(200, 170, 120) * 1.2, (2.7, 1.6))
FRAME = steel(rgb(150, 152, 148), .3)
SASH = lacquer(rgb(104, 62, 48))
PINE = rgb(206, 178, 126)
TILES_, EAVES_ = covered(), lacquer(rgb(186, 134, 90))
def ours(c):
    """The army's colour. Half of the soot stays off it, or nobody would know whose ruin it is."""
    army(c); c.col = c.col * 1.2; c.bare = np.maximum(c.bare, .5)
def upper(top, base=rgb(216, 204, 172) * 1.2): return heavy(base, (7.6, 9), top, 5, .22)
@functools.cache
def shine(*a): return lambda c, u, v: glass(c, u, v, *a, rgb(255, 234, 104))                    # the lamps in here are yellow. Windows that are alike share one piece of the picture, so their paint has to be the same one
@functools.cache
def _still(*a): pane = shine(*a); return lambda c, u, v: (pane(c, u, v), np.multiply(c.glow, .85, out=c.glow), setattr(c, 'bare', c.all * 1.))
def pane_(side, at, wide, low, high, panes, lit=True, still=False):
    """A window flush with the wall: its pale sides would be seen from above, and not the dark glass. still: lit in a house that has been hit, as no soot lies on it."""
    return window(side, at, wide, low, high, panes, deep=.12, frame=.45)._replace(fill=(_still if still else shine)(wide, high - low, panes, lit or still))


# ---------------------------------------------------------------- roofs
def spine(b, o, i, wide=.8, past=(2.6, 1.7), **k):
    """Along the corner i of the roof `o`, from its top down. past: so far out and so far up its end reaches beyond the eaves. wide: half its width."""
    at = lambda v: o.at(i, 0, v, .25); a, e = at(1.), at(0.); d = unit((e - a) * (1, 1, 0)); up = V(0, 0, 1.)
    line = [at(v) for v in (1., .66, .33, .1)] + [e + d * past[0] * .35 + up * past[1] * .2, e + d * past[0] * .72 + up * past[1] * .62, e + d * past[0] + up * past[1]]; w = wide * np.array([1, 1, 1, 1, 1, .92, .7]); g = unit(np.gradient(np.array(line), axis=0)); s = V(-d[1], d[0], 0)
    ring = lambda m, q, n: [m + s * x * q + n * y * q * .8 for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; rings = [ring(m, q, np.cross(t, s) * (1 if np.cross(t, s)[2] > 0 else -1)) for m, q, t in zip(line, w, g)]
    def skin(c): lacquer(RIDGE)(c); far = ((c.P - e) @ d); c.lay(step(-.6, -.3, far), GILT, .5); joints(c, (50, far, -.5), dark=.5, wide=.2)
    b.add(solid(rings, .14), skin, **{'fine': .8, **k})
def cooler(b, at, size, r):
    """at: the middle of its foot; r: of its fan."""
    x, y, z = at; a, e, h = V(*size) / (2, 2, 1); zinc = steel(rgb(178, 180, 178), .25)
    def slats(c): zinc(c); on = band(.5, h - .6, c.z - z, .06) * (np.abs(c.N[:, 2]) < .5); c.lay(on * (.25 + .6 * ridges(c.z, .75)), DARK * 1.3)
    b.box((x - a, x + a), (y - e, y + e), (z - .3, z + h - .25), slats, w=.16); q = np.hypot
    def top(c): zinc(c); d = np.hypot(c.b, c.c); c.lay(step(r - .1, r - .25, d), DARK * 1.1); t = np.arctan2(c.c, c.b); blade = step(.35, .6, ridges(t * r, 2 * np.pi * r / 4)); c.lay(.5 * blade * step(r - .25, r - .4, d), rgb(150, 150, 146)); c.lay(step(r * .26, r * .2, d), IRON); c.lies -= step(r + .1, r - .1, d)
    b.round([(-.2, r + .25), (.25, r + .25), (.25, 0)], put((x, y, z + h - .25), UP), top, 16, w=.1)


# ---------------------------------------------------------------- silos
def silo(b, x, y, r, high, turn, left=None, holes=(), full=4., deep=2.5):
    """turn: where its ladder is, in degrees. left: f(angles) -> up to what height its wall still stands there, when it has burst; holes: in its lid, (x, y, radius); deep: how far that lies below the rim. Then one sees into it, and what it held, `full` high, runs out."""
    rust = rgb(140, 80, 58); iron = steel(rgb(226, 231, 224) * (1.12 if left is None else 1.2), .1 if left is None else .3); q_ = lambda c: np.hypot(c.x - x, c.y - y)
    def skin(c):
        t, q = np.arctan2(c.y - y, c.x - x) * r, q_(c); wall_ = np.abs(c.N[:, 2]) < .5; c.t, c.s = np.where(wall_, t, c.x - x), np.where(wall_, c.z, c.y - y); iron(c); blotch(c, 1.05, .84, .1, 5, .8); up = (c.N[:, 2] > .5) * (q < r - .8); low = high - deep
        joints(c, (4.4, np.where(wall_, c.z, 99), 1.2), dark=.2, wide=.24); lid_(c, up, q / r, t / r); streaks(c, high - 2, .5, rust * .8, 7); edge = (c.z > low + .1) * (q > r - 1.2); c.lay(edge * .95, rust); c.col = c.col * (1 - edge * (.5 * step(.52, .68, cloud(c.P, .5, 31, 3)) + .35 * (q < r - .8) * (c.z < high - .1)))[:, None]; c.lay(.4 * edge * step(.6, .72, cloud(c.P, .7, 35, 2)), rgb(196, 170, 150)); c.lies -= .4 * wall_
    def inner(c): c.lay(c.all, rgb(78, 66, 56)); c.col = c.col * (.35 + .65 * step(2, high, c.z))[:, None]; c.lies -= 1
    lid = lambda since: pierce(b, since, [(u, v, high - deep, w) for u, v, w in holes]) if holes else None
    if left is None and not holes: b.round([(-2, r), (high - 1.8, r), (high - 1.8, r + .25), (high, r + .25), (high, r - .9), (high - deep, r - .9), (high - deep, 0)], put((x, y, 0), UP), skin, 28, w=.15, fine=.8)
    else:
        shell(b, (x, y, 0), [(-1, r)] + [(h, r) for h in (4, 8, 12) if left is not None] + [(high - 1.95, r), (high - 1.8, r), (high - 1.75, r + .25), (high, r + .25)], .5, skin, inner, left, 28 if left is None else 36 if b.state != 'ruin' else 30, rgb(178, 150, 124), fine=.8); b.floor(oblong((x - r + .6, x + r - .6), (y - r + .6, y + r - .6), (r * .55, r * .55)), .8, rgb(44, 38, 34), fine=.4); full and b.heap((x, y, .6), r - .8, full, grain, 5, fine=.8)
        if holes: a = np.linspace(0, 2 * np.pi, 29); ring = np.linspace(.02, 1, 8)[:, None] * (r - .4); since = len(b.pieces); net = np.stack([x + ring * np.cos(a), y + ring * np.sin(a), np.full((8, 29), high - deep)], -1); b.add([grid(net, np.broadcast_to(V(0, 0, 1.), net.shape))], skin, fine=.8); lid(since)
    d = V(math.cos(math.radians(turn)), math.sin(math.radians(turn)), 0); p = V(x, y, 0) + d * (r + .8); b.ladder(p, p + V(0, 0, high), 2.6, IRON * .8, 1.9); b.rods([(p + V(-d[1], d[0], 0) * s * 1.3 + V(0, 0, h), p - d * .8 + V(-d[1], d[0], 0) * s * 1.3 + V(0, 0, h)) for s in (1, -1) for h in (5, 11, 16.6)], .15, IRON * .8)
def lid_(c, up, q, a):
    """The lid of an old silo, deep below its rim: grey-white, with moss and brown water that has stood there, rust that runs in from the rim, a shade below it. q: 0 in its middle, 1 at the rim; a: the direction."""
    n = lambda size, k, d=3: cloud(c.P, size, k, d); c.lay(up, rgb(214, 216, 202)); c.lay(.78 * up * step(.42, .66, n(.16, 51)), rgb(116, 118, 82)); c.lay(.6 * up * step(.47, .7, n(.21, 53)), rgb(136, 106, 76)); c.lay(.6 * up * step(.5, .74, n(.26, 57)), rgb(240, 240, 228)); c.lay(.45 * up * step(.5, .7, n(.5, 55)), rgb(98, 92, 66))
    c.lay(.7 * up * step(.66, .9, q + .6 * (n(.35, 59) - .5)), rgb(126, 82, 58)); c.col = c.col * (1 - .42 * up * step(.74, .94, q + .12 * (n(.3, 61, 2) - .5)))[:, None]; c.col = c.col * (1 + .22 * up)[:, None]; c.lies -= .62 * up
def grain(c):
    """What the silos hold: grain, a dull yellow."""
    c.lay(c.all, rgb(206, 172, 98), .95); blotch(c, 1.1, .8, .2, 6)
def spout(b, a, e, r):
    """From a, in the wall of the silo, out and down to e on the ground."""
    a, e = V(*a), V(*e); zinc = steel(rgb(196, 198, 192), .35); t = np.radians(np.linspace(90, 0, 6)); k = min(e[0] - a[0], a[2] - e[2]) * .75; p = [a] + [V(e[0] - k + k * math.cos(q), a[1], a[2] - k + k * math.sin(q)) for q in t] + [e]
    b.tube(p, r, lambda c: (zinc(c)), 12, fine=.8); b.round([(0, r + .9), (.5, r + .9), (1.4, r + .1)], put(e - V(0, 0, .2), UP), zinc, 14, w=.1); b.round([(-.4, r + .5), (.4, r + .5), (.4, r)], put(a + V(1, 0, 0), None), zinc, 14, w=.1)


# ---------------------------------------------------------------- goods
def load(b, at, turn, long=14.2, wide=13.4, mess=0):
    """Its middle at `at`; long: along local X, turn degrees to the left of ahead. mess: 1 when it has been hit: crates pushed about, one in pieces, half of the cloth gone; 2: most of it in pieces."""
    held = b.lean; b.on('body', lean=held @ put(at, turned(('z', turn)))); g = np.random.default_rng(int(abs(at[0] * 7)) + mess); push = lambda k: g.uniform(-k, k); l = long / 3
    for x in (-5.4, 0, 5.4): b.box((x - .5, x + .5), (-wide / 2 + .4, wide / 2 - .4), (-.2, 1.2), WOOD * .6, w=.1)
    for s, colour in ((1, rgb(196, 132, 66)), (-1, PINE)):
        for i in range(3):
            if mess and (i + (s < 0)) % 3 < mess: planks_(b, (-long / 2 + l * (i + .5) + push(2), s * (wide / 4 + 2) + push(2), .3), (3.4, 3), 4 + mess, i + 3 * (s > 0), colour * .8); continue
            b.on('body', lean=held @ put(at, turned(('z', turn))) @ put((-long / 2 + l * (i + .5) + push(1.2 * mess), s * (wide / 4 + .55) + push(1.6 * mess), 1.2 - .8 * (mess > 0)), turned(('x', push(9 * mess)), ('z', push(28 * mess))))); chest(b, (l - .25, 5.6, 4.5), colour * (.94, 1.06, 1)[i])
    if mess: b.on('body', lean=held @ put(at, turned(('z', turn))) @ put((push(2), push(2), -.9 if mess == 1 else -5), turned(('x', push(5)), ('y', 8 if mess == 1 else 4), ('z', 17 * mess))))
    else: b.on('body', lean=held @ put(at, turned(('z', turn))))
    tarpaulin(b, (long - .3) * (1 - .22 * mess), 6.2, 5.7, 10.3); b.on('body', lean=held)
def chest(b, size, colour=PINE, at=(0, 0, 0), *turns, **k):
    """As `crate`, and in winter snow lies on it. It stands on `at`, turned."""
    x, y, h = size; along_y = y > x
    def skin(c):
        n = np.abs(c.LN).argmax(1); c.s = np.where(n == 2, c.a if along_y else c.b, c.c); planks(colour, 1.25)(c); q = V(x, y, h) / 2 - np.abs(c.L - (0, 0, h / 2)); e = np.min([np.where(n == i, 9., q[:, i]) for i in range(3)], 0); far = np.abs(c.b if along_y else c.a); rib = np.abs(far - max(x, y) * .2) + 9 * ((n == int(along_y)) | (max(x, y) < 7)); frame = np.minimum(e, rib)
        c.col = c.col * (1 + .16 * step(.6, .5, frame) - .32 * np.exp(-((frame - .64) / .12) ** 2))[:, None]; blotch(c, 1.05, .84, .16, 6); c.lies += .28 * (c.N[:, 2] > .6)
    b.box((-x / 2, x / 2), (-y / 2, y / 2), (0, h), skin, at=[put(at, turned(*turns)) if turns else put(at)], **{'w': .15, **k})
def tarpaulin(b, long, wide, z0, z1, colour=rgb(84, 92, 52)):
    """What lies below cloth: a long hump, tied down twice, its hem on what it stands on. Its crown is arched, so that snow stays on it."""
    x = np.linspace(-long / 2, long / 2, 15 if not b.hurt else 11); rows = []
    for v in np.linspace(-1, 1, 11 if not b.hurt else 9):
        y = np.sign(v) * min(abs(v) * 1.45, 1) * wide / 2; drop = max(abs(v) - .62, 0) / .38; crown = .17 * (z1 - z0) * min(abs(v) / .62, 1) ** 1.5; rows.append([(u, y * (1 + .05 * drop * np.sin(u * 2.1)), z1 - crown - (z1 - z0 - crown) * drop ** .8 - .16 * np.sin(u * 1.3 + v) ** 2 - .35 * (np.abs(np.abs(u) - long * .22) < .6)) for u in x])
    net = np.array(rows); ends = []
    for k, out in ((0, -1), (-1, 1)): edge = net[:, k]; ends.append(grid(np.stack([edge, np.c_[edge[:, 0] + out * .5, edge[:, 1], np.full(len(edge), z0)]]), np.broadcast_to(V(out, 0, .15), (2, len(edge), 3))))
    def skin(c): c.lay(c.all, colour, .95); c.col = c.col * (.8 + .4 * cloud(c.L * (1.4, .35, .35), .7, 5, 2))[:, None]; blotch(c, 1.12, .84, .2, 7); c.lay(band(-.18, .18, np.abs(c.a) - long * .22, .06), rgb(196, 184, 150)); c.lies += .28 * (c.N[:, 2] > .6)
    b.add(sheet_up(net) + ends, skin)
def drums(b, x, y, r=1.85, mess=0, far=1.):
    """mess: 1 or 2 of the stacks have fallen over; far: how far they have rolled."""
    colours = rgb(142, 88, 62), rgb(112, 116, 112), rgb(116, 104, 76); places = [[], [], []]; g = np.random.default_rng(int(abs(x * 3) + abs(y)))
    for n, (u, v) in enumerate(((2.1, 0), (-1.1, 1.95), (-1.1, -1.95))):
        for i in range(3 if b.state != 'ruin' or n < mess - 1 else 2):
            if n >= mess: places[(n + i) % 3].append(put((x + u, y + v, .6 + 3.14 * i), UP)); continue
            t = g.uniform(0, 360); q = g.uniform(3.4, 6.4) * far; w = 120 * n - 60 + g.uniform(-40, 40) + 90 * i; places[(n + i) % 3].append(put((x + u + q * math.cos(math.radians(w)), y + v + q * math.sin(math.radians(w)), .7 + r), turned(('y', g.uniform(-4, 4)), ('z', t))))
    can, cols = ([(0, r - .12), (.15, r), (2.95, r), (3.14, r - .1), (3., r - .3), (3., 0)], 12) if not b.hurt else ([(0, r), (2.98, r), (3.14, r - .15), (3., r - .3), (3., 0)], 10)
    for q, colour in zip(places, colours):
        def skin(c, colour=colour): steel(colour * 1.1, .4)(c); rib = np.minimum(np.abs(c.a - 1.05), np.abs(c.a - 2.1)) + 9 * (np.abs(c.LN[:, 0]) > .5); c.col = c.col * (1 + .35 * np.exp(-(rib / .14) ** 2) - .3 * np.exp(-((rib - .32) / .12) ** 2))[:, None]; c.lay(step(.28, .2, np.hypot(c.b - r * .5, c.c)) * (c.a > 2.5), DARK)
        q and b.share(lathe(can, cols, 0), skin, q, fine=.8)

def timbers(b, x, y, z, base=rgb(122, 117, 108)):
    """A block of old grey beams laid crosswise, course on course, held by iron; it goes two units into the ground."""
    def skin(c):
        top = np.abs(c.N[:, 2]) > .6; c.s = np.where(top, c.x, c.z - z + .4); planks(base, 1.55, 5)(c); course = np.floor((c.z - z + .4) / 1.55); ends = ~top * (((np.abs(c.N[:, 0]) > .6) + course) % 2 == 0); joints(c, (1.9, np.where(ends, c.t, 99.), 0), dark=.5, wide=.16); c.col = c.col * np.where(ends, .86, 1)[:, None]; blotch(c, 1.1, .74, .16, 8, .9); c.lay(.4 * step(.55, .7, cloud(c.P, .35, 12, 3)), rgb(74, 70, 64))
    b.box(x, y, (-2, z), skin, w=.25); [b.box((u - .35, u + .35), (v - .35, v + .35), (-2, z + .25), IRON * .8, w=.1) for u in x for v in y]


# ---------------------------------------------------------------- what is broken
def planks_(b, at, r, n, seed=1, paint=WOOD, long=2.6):
    """Boards strewn round `at`."""
    g = np.random.default_rng(seed); wood = planks(paint, 1.8); rx, ry = np.broadcast_to(r, 2); b.share(solid([[(s * long, y, z) for y, z in ((-.8, -.16), (.8, -.16), (.8, .16), (-.8, .16))] for s in (-1, 1)], 0), wood, [put((at[0] + g.uniform(-1, 1) * rx, at[1] + g.uniform(-1, 1) * ry, at[2] + .2 + g.uniform(0, 1.)), turned(('x', g.uniform(-14, 14)), ('y', g.uniform(-16, 16)), ('z', g.uniform(0, 180)))) for _ in range(n)], fine=.8)
def scorched(b, k=.5, seed=17):
    """All that follows is smoked and dusty, as after a fire; where `b.soot` says that it burnt no snow lies, or one would not see it in winter."""
    grimy(b, k, seed); smoked = b.painter
    def painter(paint):
        if getattr(paint, 'melted', False): return paint
        coat = smoked(paint)
        def skin(c):
            coat(c)
            for x, y, z, r in b.soot: c.lies -= .9 * step(1.15, .6, np.linalg.norm(c.P - V(x, y, z), axis=1) / r + .5 * (cloud(c.P, .2, 40, 2) - .5))
        skin.melted = True; return skin
    b.painter = painter
CHARRED = (rgb(206, 198, 180), rgb(122, 118, 112), rgb(62, 58, 54), rgb(164, 84, 64), rgb(104, 92, 78))
def wreckage(tones=CHARRED, size=1.7, seed=3, much=.62, dust=SOOT * 1.25):
    """Cinders, or `dust` of another colour, full of broken pieces in these tones, for a heap."""
    def paint(c):
        c.lay(c.all, dust, .95); c.col = c.col * (.7 + .7 * cloud(c.P, .5, seed, 3))[:, None]
        for k, part in ((1, much), (.55, much * .5)): joint, who = splinters(c, size * k, seed + int(9 * k)); tone = np.array(tones)[np.clip((who - 1 + part) / part * len(tones), 0, len(tones) - 1).astype(int)]; on = (who > 1 - part) * step(.9, .4, joint); c.col = mix(c.col, tone * (.6 + .5 * cloud(c.P, .9, seed + 4, 2))[:, None], .85 * on)
        c.bare = c.all * .8; c.lies -= .45
    paint.melted = True; return paint
def wrecked(b, at, r, high, n, tones=CHARRED, seed=2, size=(1.3, 3.2), over=1.15):
    """What has come down: a low wide heap, n pieces on it and some a little beyond it. r: (along x, along y). Each tone is a colour; the last ones of them are fewer."""
    b.heap(at, r, high, wreckage(tones, seed=seed), seed, n=14, fine=1.1); each = np.diff(np.round(np.linspace(0, 1, len(tones) + 1) ** .8 * n)).astype(int)
    for i, (tone, m) in enumerate(zip(tones, each)):
        def skin(c, tone=tone, i=i): c.lay(c.all, tone, .92); c.col = c.col * (.72 + .5 * cloud(c.L, 2.2, seed + i, 2))[:, None]; c.lies -= .2; c.bare = c.all * .7
        skin.melted = True; m and debris(b, (at[0], at[1], at[2] + .1), (r[0] * over, r[1] * over), m, size, skin, seed + 7 * i, high * .9, fine=.9)
def reach(c, ways):
    """ways: (x, y, x, y, radius) or one more number, its radius at the end: from a wall out to where the fire ended. Out: how far each place is from the nearest, 1 at its edge, near ones joined; and where it is along and across it."""
    every, near, along_w, across = [], np.full(len(c.x), 99.), np.zeros(len(c.x)), np.zeros(len(c.x))
    for i, (x, y, u, v, r, *e) in enumerate(ways): d = V(u - x, v - y); long = max(np.linalg.norm(d), 1e-6); d = d / long; a = (c.x - x) * d[0] + (c.y - y) * d[1]; o = (c.y - y) * d[0] - (c.x - x) * d[1]; t = np.clip(a, 0, long); k = np.hypot(a - t, o) / (r + ((e[0] if e else r) - r) * t / long); every.append(k); new = k < near; near, along_w, across = np.where(new, k, near), np.where(new, a + 31. * i, along_w), np.where(new, o + 17. * i, across)
    return -np.log(np.exp(-5 * np.array(every)).sum(0)) / 5, along_w, across
def fires(c, ways, seed=7, much=1.):
    """Burnt ground: one field out of all `ways` (`reach`), black and full of splinters near the walls, in streaks along the way that the fire has gone, and thin smoke beyond it."""
    far, a, o = reach(c, ways); up = (c.N[:, 2] > .5) * 1.; streak = cloud(np.c_[a * .07, o * .42, a * 0], 1., seed, 3) - .5; thin = cloud(np.c_[a * .1, o * .9, a * 0], 1., seed + 2, 2) - .5; wild = far + 1.5 * streak + .5 * thin; c.lay(.45 * much * up * step(2.1, 1., wild), rgb(84, 76, 64)); k = ash(c, np.where(up > 0, wild, 9.), seed + 4, much, CHARRED); c.lay(.5 * much * up * step(.62, .1, far + .6 * streak), SOOT * .8); c.lies += .4 * k - .25 * up * step(1.5, .9, wild); return k
def drifts(c, near, much=1., seed=61):
    """Snow on a yard: soft long drifts as the wind lays them, deep beside what stands there (near: how far that is), and little in between. Here and not in the colour: the drawing lays it."""
    u, v = (c.x + c.y) * .7, (c.y - c.x) * .7; big = cloud(np.c_[u * .03, v * .085, u * 0], 1., seed, 2); c.lies += np.where(c.N[:, 2] > .6, np.clip(much * (.2 + .9 * step(.34, .52, big) + .6 * np.exp(-np.maximum(near, 0) / 4)), .1, 1.) - .87, 0)
def blast(c, x, y, r, seed=1):
    """Where a shell has burst on the ground: a black heart, drawn out to one side, its edge eaten and with short rays, smoke and dust round it. No snow lies there."""
    way = seed * 2.4; u, v = c.x - x, c.y - y; u, v = u * math.cos(way) + v * math.sin(way), v * math.cos(way) - u * math.sin(way); u = np.where(u > 0, u / 1.35, u * 1.1); q, a = np.hypot(u, v) / r, np.arctan2(v, u); rays = cloud(np.c_[np.cos(a) * 2.6, np.sin(a) * 2.6, q * .5 + seed], 1., seed, 3); k = (np.abs(c.N[:, 2]) > .5) * 1.
    d = q - .34 * (rays - .5) * 2 + .5 * (cloud(c.P, .3, seed + 3, 3) - .5) + .3 * (cloud(c.P, .9, seed + 5, 2) - .5); c.lay(.3 * k * step(1.7, 1., d), rgb(132, 118, 88)); c.lay(.5 * k * step(1.15, .6, d), SOOT * 1.6); c.lay(.72 * k * step(.66, .42, d), DARK); c.lies -= k * step(1.2, .7, d)
def burnt_floor(c): c.lay(c.all, rgb(50, 43, 38)); blotch(c, 1.4, .6, .3, 4, .8); c.lies -= .6
