# What China's command center has beside china_parts.py and china_site.py, for other buildings too: everything with eight sides, a gabled roof with golden horns, cloth that hangs down, a gate.
#
# eight                        the plan of a house with eight sides
# Brim                         the form of a curved roof over it, whose corners rise: `at` says where each of its places lies, also where it has given way
# tiles_on, moulding, hips     its tiles; an edge round it at any place; the eight ridges
# railing_on, bars, shards     the railing of crossed bars round it; thin bars and broken pieces that take little room in the file
# Gable, gable_roof            the same for a long roof with two slopes, its ends open
# horn                         golden wood that curves up at the end of a ridge
# portal, treads, mat, posts   a steel door frame before a wall, its steps, the mat before them; red posts at the corners of a house
# hanging                      cloth that hangs from a bar and is waved by the game's bones
# stars, wreath                a star in two colours, a round sign in a wreath: paint
# rifle, tank_, atom           how far a place is from such a sign, below 0 inside it, some 25 to 32 units long
# signboard, signs             a row of star, ring, star in strong yellow, in place of writing; a board with it on a wall, which may be torn
# flagstones, earth            on the ground: big stones with round corners in dark joints; brown dirt along walls
# rays, fire_edge              soot thrown out of a burnt house; how far a place is from a wall, uneven, for `ash`
# old_tiles, old_wood, drift   tiles of a roof no two rows alike, with dirt and dark joints; the boards along its edge; how much snow or sand lies there
# creased, sagging             how a long house breaks across, as `folded` of the toolbox; such a fold for `Brim` and `Gable`
# reeds                        a fence of bamboo that may be broken
from buildings.china_site import *
from buildings import kit

TURN = math.tan(math.pi / 8)
YELLOW = rgb(255, 212, 38) * 1.25                                        # strong, for all signs that catch the eye; above white, since a whole house is toned down to the game's (`look`)
HIP, TIMBER, GILT, PALE = rgb(184, 128, 90), rgb(58, 44, 38), rgb(236, 186, 62), rgb(232, 214, 168) * 1.24
side_of = lambda i: (V(math.cos(math.radians(45 * i)), math.sin(math.radians(45 * i)), 0), V(-math.sin(math.radians(45 * i)), math.cos(math.radians(45 * i)), 0))
def eight(x, y, r):
    """Eight sides, each r from the middle. The side i looks 45 i degrees to the left of ahead."""
    return [(x + r / math.cos(math.pi / 8) * math.cos(t), y + r / math.cos(math.pi / 8) * math.sin(t)) for t in np.radians(45 * np.arange(8) - 22.5)]


# ---------------------------------------------------------------- paint
def stars(c, on, u, v, r, edge=.7, inner=rgb(206, 48, 34), outer=GILT): d = star(u, v, r + edge); c.lies -= .8 * on * step(.5, -.3, d); c.lay(on * step(.12, -.12, d), outer); c.lay(on * step(.12, -.12, star(u, v, r - edge * .8)), inner)
def wreath(c, on, u, v, r, field=rgb(196, 44, 32), ring=GILT, sign=rgb(244, 236, 210), inner=.66, leaves=18):
    """A round sign: a star on a field in a wreath of leaves, open above. inner: how much of it the field is."""
    q, a = np.hypot(u, v), np.arctan2(v, u); lean = a + .55 * np.sign(u) * (q / r - inner) / (1 - inner); leaf = .5 + .5 * np.cos(lean * leaves); mid = (1.06 + inner) / 2; c.lies -= .7 * on * step(r * 1.05, r, q); c.lay(on * step(r * inner, r * (inner - .04), q), field)
    c.lay(on * band(r * (inner + .07), r, q, .05 * r), ring * .45); c.lay(on * step(.3, .55, leaf) * band(r * (inner + .06), r * 1.02, q, .05 * r), ring); c.lay(on * step(.1, -.1, star(u, v, r * inner * .78)), sign)
def convex(u, v, *shapes):
    """How far places are from the nearest of these shapes, each a list of corners against the clock that has none inwards."""
    def one(q): q = np.array(q, float); d = unit(np.roll(q, -1, 0) - q); return np.max([(u - x) * b - (v - y) * a for (x, y), (a, b) in zip(q, d)], 0)
    return np.min([one(q) for q in shapes], 0)
def rifle(u, v):
    """Its barrel towards u, its magazine towards -v."""
    return convex(u, v, [(-16, -4.), (-9.2, -1.2), (-8.6, 1.3), (-15.6, -.2)], [(-9, -1.3), (1.7, -1.3), (1.7, 1.5), (-9, 1.5)], [(-7.8, 1.4), (.8, 1.4), (.2, 2.2), (-7.2, 2.2)], [(1.5, -1), (8.2, -.6), (8.2, 1.5), (1.5, 1.7)], [(8, 0), (16, 0), (16, .95), (8, .95)], [(12.5, .8), (14.1, .8), (13.7, 2.7), (12.9, 2.7)],
                  [(14.9, -.2), (16.4, -.2), (16.4, 1.15), (14.9, 1.15)], [(-7.6, -4.9), (-5.5, -5.1), (-4.1, -1.2), (-6.7, -1.2)], [(-1.9, -1.2), (-1.4, -3.9), (1.9, -3.4), (1.6, -1.2)], [(-1.4, -3.8), (.1, -6.6), (3.2, -5.2), (1.9, -3.3)])
def tank_(u, v):
    """From its left side, its gun towards u; its wheels are rings that the ground shows through."""
    wheels = np.min([np.abs(np.hypot(u - q, v + 2.5) - 1.2) - .24 for q in (-8.6, -4.5, -.4, 3.7, 7.8)], 0)
    return np.maximum(convex(u, v, [(-10.6, -4.3), (9.6, -4.3), (12, -2.1), (11.5, -.8), (-11.8, -.8), (-12.2, -2.3)], [(-12, -1), (11.3, -1), (8.9, .9), (-11.4, .9)], [(-7, .7), (4.4, .7), (5.2, 1.9), (2.4, 3.9), (-5, 3.9), (-7.3, 2.4)], [(3.7, 1.7), (15, 2.5), (15, 3.4), (3.7, 2.9)], [(13.2, 2.1), (15.2, 2.2), (15.2, 3.7), (13.2, 3.6)], [(-3.3, 3.7), (-.5, 3.7), (-.9, 4.9), (-2.9, 4.9)]), -wheels)
def atom(u, v):
    """The sign for radiation in a ring."""
    q, a = np.hypot(u, v), np.degrees(np.arctan2(-v, u)) % 120; return np.minimum(np.minimum(np.maximum(np.maximum(3.1 - q, q - 7.9), np.radians(np.abs(a - 90) - 27) * q), q - 1.5), np.abs(q - 10.2) - .62)
def signboard(c, on, u, v, wide, high, field=rgb(42, 34, 32), sign=YELLOW):
    """star, ring, star .. as often as there is room, between two lines: it stands where the original has writing, and is nobody's flag."""
    r = high * .3; n = max(1, int((wide / 2 - 1.6 * r) / (2.5 * r))); d = np.minimum(wide / 2 - np.abs(u), high / 2 - np.abs(v)); c.lay(on * step(-.05, .05, d), field); c.lay(on * band(high * .05, high * .05 + .36, d, .06), sign); k = np.clip(np.round(u / (2.5 * r)), -n, n); p = u - k * 2.5 * r; star_ = (k + n) % 2 == 0
    c.lay(on * star_ * step(.07, -.07, star(p, v, r)), sign); c.lay(on * ~star_ * band(r * .42, r * .82, np.hypot(p, v), .06), sign); c.lies -= on * step(-.05, .05, d)
def signs(b, M, wide, high, field=rgb(42, 34, 32), torn=0., seed=1):
    """A board with such a row. M, torn: as of `banner`."""
    def coat(c):
        signboard(c, c.all, c.a, c.b, wide, high, field); dirt = cloud(c.L * (1, .6, 1), .45, seed + 8, 2); c.col = c.col * (.84 + .3 * dirt)[:, None]; torn and c.lay(.95 * step(.62, .4, (c.b / high + .5) + .5 * (c.a / wide) + .6 * (dirt - .5) + .5 * (1 - torn)), SOOT)
    o = [(-wide / 2, -high / 2), (wide / 2, -high / 2), (wide / 2, high / 2), (-wide / 2, high / 2)]; b.add([panel(put((0, 0, .22)), o if not torn else bitten(o, [(-wide / 2, -high / 2, high * .8 * torn), (wide * .2, -high / 2, high * .45 * torn)], seed))], coat, M, fine=1.3); q = [(M @ (x * wide / 2, y * high / 2, .2, 1))[:3] for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; bars(b, [e for i, e in enumerate(zip(q, q[1:] + q[:1])) if not torn or i in (1, 2)], .24, BLACK_, 4)
def studs(c, on, way, pitch=2.2, colour=GILT): c.lay(on * step(.62, .5, np.abs(way / pitch % 1 - .5) * 2), colour)

def flagstones(c, size, inside, seed=4, pale=rgb(204, 197, 164), joint=rgb(104, 92, 58)):
    """Big flat stones with round corners, no two alike in size and tone, in broad dark joints of earth and moss. size: of a cell; inside: f(x, y), where there are any (asked for the middle of each). Out: where stones are, 0 to 1."""
    row = np.floor(c.y / size[1]); near, tone = np.full(len(row), 9.), np.zeros(len(row)); warp = .16 * (cloud(c.P, .5, seed, 2) - .5)
    for j in (-1, 0, 1):
        r = row + j; u = c.x / size[0] + .5 * (r % 2); col = np.floor(u)
        for i in (-1, 0, 1):
            k = col + i; dice_ = lambda n: kit.chance(r, k, seed=seed + n); x, y = (k + .5 - .5 * (r % 2)) * size[0], (r + .5) * size[1]; d = ((np.abs((c.x - x - dice_(1) + .5) / (size[0] * (.4 + .06 * dice_(2)))) ** 5 + np.abs((c.y - y - .8 * dice_(3) + .4) / (size[1] * (.4 + .06 * dice_(4)))) ** 5) ** .2 + warp); d = np.where(inside(x, y), d, 9.); new = d < near; near = np.where(new, d, near); tone = np.where(new, dice_(5), tone)
    stone = step(1.03, .95, near); c.lay(.82 * step(1.42, 1.14, near) * step(.2, .5, cloud(c.P, .6, seed + 3, 2)), joint); c.lay(.95 * stone, mix(pale * .84, pale * 1.1, tone)); c.col = c.col * (1 + stone * (.1 * band(.74, .93, near, .05) - .07 * step(.7, .3, near)) - .16 * stone * step(.5, .66, cloud(c.P, .3, seed + 9, 3)))[:, None]; return stone
def earth(c, near, reach=7., much=.9, seed=31, colour=rgb(84, 66, 36)):
    """Brown dirt that rain has washed to the foot of a wall. near: how far from it each point is. Out: how much lies there."""
    n, f = cloud(c.P, .13, seed, 3), cloud(c.P, .62, seed + 4, 2); k = much * step(1., .12, near / (reach * (.2 + 1.6 * n)) + .7 * (f - .5)); c.lay(k, colour * (.82 + .4 * f)[:, None]); return k
def rays(c, x, y, r, long, seed=1, much=.7):
    """Soot thrown out of a house that has burnt: streaks away from x, y, from r on, no two as long."""
    a, q = np.arctan2(c.y - y, c.x - x), np.hypot(c.x - x, c.y - y) - r; way = np.stack([np.cos(a), np.sin(a), 0 * a], -1); far = long * (.1 + 1.5 * men.noise(way * 3.1 + 7, 1., seed)); k = much * step(.4, .66, .7 * men.noise(way * 11 + 3, 1., seed + 1) + .3 * cloud(c.P, .8, seed + 2, 2)) * step(1.1, .25, q / far) * (q > -4); c.col = mix(c.col, np.minimum(c.col, SOOT), k); c.lies -= .8 * k
def fire_edge(c, near, least, most, seed=1):
    """For `ash`: 0 at a wall (near: how far each point is from it), 1 where the cinders before it end, which is from `least` to `most` away."""
    n = np.clip(1.9 * (men.noise(c.P * V(1, 1, 0), .11, seed) - .5) + .5, 0, 1); return np.maximum(near, 0) / (least + (most - least) * n ** 1.6)
def creased(x, y, down):
    """As `folded`, for a long house: lines across it at the places x and along it at y, and for each x how far it has come down at each y. Between them it goes evenly, and no slanting line cuts what gives way: a third of the triangles."""
    x, y, D = (np.array(q, float) for q in (x, y, down))
    def f(at):
        p, q = np.clip(np.asarray(at)[:, 0], x[0], x[-1]), np.clip(np.asarray(at)[:, 1], y[0], y[-1]); i, j = (np.clip(np.searchsorted(w, k, 'right') - 1, 0, len(w) - 2) for w, k in ((x, p), (y, q))); lx, ly = np.diff(x)[i], np.diff(y)[j]; u, v = (p - x[i]) / lx, (q - y[j]) / ly; a, b, c, d = D[i, j], D[i + 1, j], D[i, j + 1], D[i + 1, j + 1]
        return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v, np.stack([((b - a) * (1 - v) + (d - c) * v) / lx, ((c - a) * (1 - u) + (d - b) * u) / ly], 1), i * len(y) + j
    return f, [(V(q, 0), V(1., 0)) for q in x[1:]] + [(V(0, q), V(0, 1.)) for q in y[1:-1]]
def sagging(fold):
    """The same for `Brim` and `Gable`, whose nets follow it by themselves."""
    return lambda x, y: fold[0](np.c_[np.ravel(x), np.ravel(y)])[0].reshape(np.shape(x))


# ---------------------------------------------------------------- roofs with eight sides
class Brim:
    """Over an octagon about x, y: from its eaves, low = (distance from the middle, height), up to high. bend: how hollow it is; lift: how much its corners rise. sag: f(x, y) -> how far it has given way there."""
    def __init__(o, x, y, low, high, bend=1.4, lift=1., sag=None): o.x, o.y, (o.r0, o.z0), (o.r1, o.z1), o.bend, o.lift, o.sag = x, y, low, high, bend, lift, sag
    def at(o, i, s, r, up=0.):
        """On the side i, s from -1 to 1 along it, r from the middle, `up` above the tiles."""
        n, t = side_of(i); s, r, up = np.broadcast_arrays(np.asarray(s, float), r, up); v = np.clip((o.r0 - r) / (o.r0 - o.r1), 0, 1); P = V(o.x, o.y, 0) + n * r[..., None] + t * (s * r * TURN)[..., None]; P[..., 2] = o.z0 + (o.z1 - o.z0) * v ** o.bend + o.lift * np.abs(s) ** 4 * (1 - v) ** 2 + up
        if o.sag: P[..., 2] -= o.sag(P[..., 0], P[..., 1])
        return P
    def skin(o, i, paint):
        """c.t runs along the side, c.s up the slope from the eaves."""
        n, t = side_of(i)
        def coat(c): q = c.L - V(o.x, o.y, 0); c.t, c.s = q @ t, (o.r0 - q @ n) * 1.06; c.side, c.high = i, (o.r0 - o.r1) * 1.06; paint(c)
        return coat
    def spot(o, degrees, r, up=0.): i = round(degrees / 45); return o.at(i % 8, math.tan(math.radians(degrees - 45 * i)) / TURN, r, up)
CLAY = rgb(166, 98, 62), rgb(150, 108, 72), rgb(126, 106, 84), rgb(178, 130, 84), rgb(140, 84, 56)
def old_tiles(pitch=1.8, tile=3.3, bright=1., seed=3):
    """Tiles of a `Brim` or a `Gable` that have lain there for long: each row has its own tone from red-brown to grey-brown, some are patched with others, dark joints between some rows, dirt below the ridge and at the eaves."""
    def paint(c):
        row = np.floor(c.t / pitch + .5); who = lambda *n, k=0: kit.chance(*n, seed=seed + k); side = c.t * 0 + 7. * (c.side + 2); tint = who(np.floor(row / 2), side); down = (c.s + tile * who(row, side, k=1)) / tile; col = np.floor(down); tone = np.array(CLAY)[np.clip((.72 * tint + .28 * who(row, side, k=2)) * 5, 0, 4).astype(int)]; odd = who(row, side, col, k=3)
        c.lay(c.all, rgb(154, 104, 68)); c.col = mix(c.col, tone, .8); c.col = mix(c.col, np.array(CLAY)[(odd * 4.99).astype(int)], .62 * (odd > .78)); c.col = c.col * (bright * (.9 + .2 * who(row, side, col, k=4)) * (.8 + .28 * ridges(c.t, pitch)))[:, None]
        lip = np.abs(down % 1 - .5); gap = np.abs((c.t / pitch) % 1 - .5) * pitch; c.col = c.col * (1 - .26 * step(.43, .49, lip) - .5 * (who(np.floor(c.t / pitch), side, k=6) > .55) * step(.42, .12, gap + .25 * (cloud(c.P, 1.2, seed, 2) - .3)))[:, None]
        dirt = cloud(np.c_[c.t * .55, c.s * .16, c.t * 0 + side], 1., seed + 5, 3); low = np.maximum(step(3.4, .2, c.s + 3 * (dirt - .5)), .8 * step(c.high - 3.2, c.high - .2, c.s + 3 * (dirt - .5))); c.col = mix(c.col, c.col * .5 + rgb(64, 52, 36) * .18, np.clip(.75 * low + .5 * step(.54, .7, dirt), 0, 1)); c.rough[:] = .85; drift(c, .18 + .82 * step(.42, .6, cloud(c.P, .1, seed + 8, 3)) + .4 * step(2.4, .4, c.s))
    return paint
def drift(c, much):
    """Snow, and on a desert the film of sand, lies on what is level only as thick as this, 0 to 1: a roof or a yard without it would be white all over, or one pale brown."""
    c.lies += np.clip(much, 0, 1) - 1
def old_wood(base=rgb(198, 146, 98), long=5.4, seed=6):
    """The boards along the edge of such a roof: one beside the other, unlike in tone, grey where the weather gets at them."""
    def paint(c): at = c.t / long; n = np.floor(at); e = np.abs(at % 1 - .5) * long; grain = cloud(np.c_[c.t * .22, c.P[:, 2] * 2.4 + c.s * 2.4, n], 1., seed, 2); c.lay(c.all, base, .85); c.col = c.col * (.82 + .3 * kit.chance(n, n * 0 + getattr(c, 'side', 0), seed=seed) + .22 * (grain - .5))[:, None]; c.col = mix(c.col, rgb(142, 130, 112), .5 * step(.5, .72, cloud(c.P, .35, seed + 2, 2))); c.col = c.col * (1 - .55 * step(long / 2 - .34, long / 2 - .1, e))[:, None]; drift(c, .5)
    return paint
def along_(n): s = np.linspace(-1, 1, n); return np.sign(s) * np.abs(s) ** .8                # places along a side, closer where its corners rise
def tiles_on(b, o, paint=None, sides=range(8), rows=5, n=6, torn=(), net=(7, 12), **k):
    """torn: the sides that get a net fine enough to tear holes into."""
    for i in sides: w, m = (rows, n) if i not in torn else net; b.add(sheet_up(o.at(i, along_(m)[None], np.linspace(o.r0, o.r1, w)[:, None])), o.skin(i, paint or tiled()), **k)
def moulding(b, o, r, section, paint=None, sides=range(8), n=6, torn=(), **k):
    """An edge that runs round the roof at r from its middle. section: (further out than r, above the tiles), from outside below over its top to the inside."""
    for i in sides:
        s = along_(n if i not in torn else 10); _, t = side_of(i); q = np.array(section, float); sheets = []
        for a, e in zip(q, q[1:]): net = np.stack([o.at(i, s, r + w[0], w[1]) for w in (a, e)]); g = np.cross(np.broadcast_to(t, net[0].shape), net[1] - net[0]); sheets.append(grid(net, np.broadcast_to(unit(g), net.shape)))
        b.add(sheets, o.skin(i, b.painter(paint)), **{'fine': .8, **k})
def hips(b, o, r=.55, paint=None, tip=1., sides=range(8), **k):
    """tip: how much their ends turn up."""
    w = np.linspace(o.r0 + .1, o.r1, 5); ends = np.array([.9 * tip, .15 * tip, 0, 0, 0]); [b.tube(o.at(i, 1, w, .2 + ends), np.r_[r * .7, np.full(4, r)], paint if paint is not None else HIP, 4, **{'fine': .6, **k}) for i in sides]
def bars(b, ends, r, paint, cols=3):
    """As `rods`, for what is so thin that nobody sees that it has three sides and no ends: a third of the room in the file."""
    long = {}; [long.setdefault(round(math.dist(a, e), 1), []).append(along(a, e)) for a, e in ends]
    for l, places in long.items(): b.share(soft(men.pipe([(0, 0, 0), (l, 0, 0)], [r, r], cols, up=(.01, .02, 1)), True), paint, places, fine=.5)
def shards(b, at, r, n, size=(1.2, 3.2), paint=None, seed=2, high=0., **k):
    """As `debris`, each piece with 10 corners: its upper edges are worn round."""
    g = np.random.default_rng(seed); rx, ry = np.broadcast_to(r, 2); places = [[], [], []]
    for i in range(n): q, t, s = g.uniform(0, 1) ** .7, g.uniform(0, 2 * np.pi), g.uniform(*size); M = put((at[0] + rx * q * math.cos(t), at[1] + ry * q * math.sin(t), at[2] + high * (1 - q) + .12 * s), turned(('x', g.uniform(-28, 28)), ('y', g.uniform(-28, 28)), ('z', g.uniform(0, 360)))); M[:3, :3] *= s; places[i % 3].append(M)
    for i, q in enumerate(places):
        if not q: continue
        o = ragged(0, 0, (.55, .42), seed + i, 5, .3); m = np.arange(5); out = unit(np.c_[o, 0 * o[:, 0]]); tri = np.r_[[(0, 1, 2), (0, 2, 3), (0, 3, 4)], np.c_[m, m + 5, (m + 1) % 5 + 5], np.c_[m, (m + 1) % 5 + 5, (m + 1) % 5]]
        b.add([Sheet(np.r_[np.c_[o * .9, np.full(5, .2)], np.c_[o, np.full(5, -.22)]], np.r_[unit(out * .45 + (0, 0, 1)), unit(out + (0, 0, .2))], np.r_[o * .9, o * 1.9], tri)], paint, q, **{'fine': 1.2, **k})
def railing_on(b, x, y, r, z, sign=0., signs=(), gone={}, bays=1, thick=.3, cross=None):
    """gone: {side: numbers of its bays that are torn away}."""
    p, (lo, hi) = eight(x, y, r), z; rail, cross = steel(rgb(206, 190, 164), .3), cross if cross is not None else lacquer(rgb(132, 52, 44)); rails, posts_, bars_ = [], set(), []
    for i in range(8):
        a, e = V(*p[i]), V(*p[(i + 1) % 8]); at = lambda t, h: (*(a + (e - a) * t).round(3), h)
        for n in range(bays):
            if n in gone.get(i, ()): continue
            u, w = n / bays, (n + 1) / bays; rails += [(at(u, h), at(w, h)) for h in (lo + .4, hi - thick)]; posts_ |= {(at(t, lo), at(t, hi)) for t in (u, w)}; bars_ += [(at(u, lo + .5), at(w, hi - thick)), (at(u, hi - thick), at(w, lo + .5))]
        if sign and i in signs and not gone.get(i): m, (n, _) = V(*at(.5, (lo + hi) / 2)), side_of(i); star_disc(b, along(m, m + n), sign)
    bars(b, rails, thick, rail); bars(b, sorted(posts_), thick * 1.3, cross, 3); bars(b, bars_, thick * .7, cross)
def beam_round(b, plan, z, thick, paint, bites=()):
    """A beam round a house; where a bite has been taken it ends."""
    left = runs(plan, bites) if bites else None; [b.walls(q, z, thick, paint=paint, closed=left is None) for q in (left if left is not None else [plan])]
def torn(paint, holes, pale=rgb(214, 178, 132)):
    """Round holes (x, y, z, radius) that `pierce` has torn: an edge of fresh wood and clay, which no soot covers."""
    def coat(c):
        paint(c)
        for *q, r in holes: d = np.linalg.norm(c.P - V(*q), axis=1) / r + .25 * (cloud(c.P, .8, 7, 2) - .5); m = band(.7, 1.24, d, .07); c.lay(.85 * m, pale); c.team = c.team * (1 - m); c.bare = np.maximum(c.bare, .72 * m)
    return coat if holes else paint


# ---------------------------------------------------------------- a long roof with two slopes
class Gable:
    """Along X from x[0] to x[1]: its eaves at low = (distance from the ridge, height), the ridge at y and z1."""
    def __init__(o, x, y, low, z1, bend=1.3, lift=1., sag=None): o.x, o.y, (o.w, o.z0), o.z1, o.bend, o.lift, o.sag = x, y, low, z1, bend, lift, sag
    def at(o, side, u, v, up=0.):
        """side: 1 to the left, -1 to the right. u from 0 to 1 along the ridge, v from the eaves up."""
        u, v, up = np.broadcast_arrays(np.asarray(u, float), v, up); P = np.stack([o.x[0] + (o.x[1] - o.x[0]) * u, o.y + side * o.w * (1 - v), o.z0 + (o.z1 - o.z0) * np.maximum(v, 0) ** o.bend + o.lift * np.abs(2 * u - 1) ** 8 * (1 - np.clip(v, 0, 1)) ** 2 + up], -1)
        if o.sag: P[..., 2] -= o.sag(P[..., 0], P[..., 1])
        return P
    def slope(o, side, paint):
        def coat(c): c.t, c.s = c.L[:, 0], (o.w - side * (c.L[:, 1] - o.y)) * 1.1; c.side, c.high = side, o.w * 1.1; paint(c)
        return coat
def ridge(b, o, paint, z=-.2, past=.7, gap=None, n=1, bends=()):
    """The beam on the ridge in n pieces, which follow it where it has given way. gap: (from, to) along X, where it has broken out; bends: places where it has a kink."""
    x = sorted({*np.linspace(o.x[0] - past, o.x[1] + past, n + 1), *bends, *(gap or ())}); at = lambda q: (q, o.y, o.at(1, (q - o.x[0]) / (o.x[1] - o.x[0]), 1, z)[2])
    for a, e in zip(x, x[1:]):
        if not (gap and gap[0] <= (a + e) / 2 <= gap[1]): b.bar(at(a), at(e), [(-.95, 0), (.95, 0), (.75, 1.1), (-.75, 1.1)], paint, w=.2 if n == 1 else .1)
def gable_roof(b, o, paint=None, edge=None, n=13, rows=6, at=None, hang=1., **k):
    """Tiles on both slopes, a board along the eaves and the ends. at: the columns of its net, 0 to 1 along the ridge, closer where it is torn. hang: how far the board along the eaves hangs down; it hides the wall from above."""
    edge = edge if edge is not None else HIP
    for s in (1, -1):
        u, v = np.linspace(0, 1, n) if at is None else np.asarray(at), np.linspace(0, 1, rows); b.add(sheet_up(o.at(s, u[None], v[:, None])), o.slope(s, paint or tiled()), **k)
        low = [o.at(s, u, q, h) for q, h in ((-.012, -hang), (-.02, .3), (.075, .5), (.08, .1))]; b.add([grid(np.stack([p, q]), np.broadcast_to(w, (2, len(u), 3))) for p, q, w in zip(low, low[1:], (V(0, s, 0), V(0, 0, 1.), V(0, -s, 0)))], edge, fine=.7)
        for e, out in ((0, -1), (1, 1)):                                  # the board along the slope at each end
            long = o.x[1] - o.x[0]; line = [o.at(s, e + out * d / long, v, h) for d, h in ((.25, -1.3), (.3, .45), (-1.5, .5), (-1.6, .1))]; b.add([grid(np.stack([p, q]), np.broadcast_to(w, (2, rows, 3))) for p, q, w in zip(line, line[1:], (V(out, 0, 0), V(0, 0, 1.), V(-out, 0, 0)))], edge, fine=.7)
def horn(b, a, out, long=4.2, high=3., wide=.95, paint=None):
    """From a outwards along out, (x, y), and up: square in section, its end cut off."""
    d = unit(V(*out, 0)); s = V(-d[1], d[0], 0); t = np.array([-.28, .25, .6, 1.]); mid = V(*a) + d * (t * long)[:, None] + V(0, 0, 1) * (high * np.clip(t, 0, 1) ** 1.7)[:, None]; w = wide * np.array([1, 1, .88, .66]); g = unit(np.gradient(mid, axis=0)); up = np.cross(g, s)
    b.add(solid([[m + s * x * q * .8 + n * y * q for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for m, q, n in zip(mid, w, up)], .16), paint if paint is not None else (lambda c: (c.lay(c.all, GILT, .5), blotch(c, 1.06, .88, .3, 4))), fine=.7)


# ---------------------------------------------------------------- doors
def posts(b, places, z, r=.6, paint=None): bars(b, [((x, y, z[0]), (x, y, z[1])) for x, y in places], r, paint if paint is not None else lacquer(), 6)
def portal(b, x, y, turn, wide=7., high=15, door_=(4.6, 11.5), z=.9, step_=0., colour=rgb(96, 122, 72)):
    """A steel frame with a green double door, its outside at (x, y), looking `turn` degrees to the left. step_: so much higher than the ground its threshold lies."""
    n, t = V(math.cos(math.radians(turn)), math.sin(math.radians(turn))), V(-math.sin(math.radians(turn)), math.cos(math.radians(turn))); a, e = V(x, y) - t * wide / 2, V(x, y) + t * wide / 2; back = -n * 3.2; frame = steel(rgb(134, 136, 136), .2)
    b.walls([a + back, a, e, e + back], (-1, high), .8, [door(1, wide / 2, door_[0], z + step_, z + step_ + door_[1], colour, 'double', deep=.55, frame=.45)], closed=False, paint=frame, inside=DARK, trim=steel(rgb(178, 178, 172), .1))
    M = put((x, y, 0), turned(('z', turn))); b.box((-3.4, .5), (-wide / 2 - .4, wide / 2 + .4), (high - .3, high + .7), steel(rgb(186, 186, 180), .25), at=[M])
def treads(b, x, y, turn, wide, long=3., high=1.3, z=.9, n=2, paint=None):
    M = put((x, y, 0), turned(('z', turn))); paint = paint or heavy(rgb(206, 198, 176), None)
    for i in range(n): b.box((-.5, long * (n - i) / n), (-wide / 2, wide / 2), (-.5, z + high * (i + 1) / n), paint, at=[M], w=.2, fine=.8)
def mat(c, x, y, r=(2.6, 2.6)):
    """Painted on the ground: black with a red border and a golden sign."""
    d = np.maximum(np.abs(c.x - x) - r[0], np.abs(c.y - y) - r[1]); c.lay(step(.1, -.1, d), rgb(176, 42, 32)); c.lay(step(-.45, -.6, d), rgb(42, 38, 38)); q = np.hypot(c.x - x, c.y - y); c.lay(band(1.35, 1.75, q, .08), GILT); c.lay(step(.08, -.08, star(c.y - y, c.x - x, 1.05)), GILT); c.lies -= .8 * step(.2, -.1, d)


# ---------------------------------------------------------------- cloth
def hanging(b, bones, wide, across=(0, 1), paint=None, n=9, wave=.25):
    """Cloth that hangs down and is waved by the game's bones, one below the other. bones as of `flag`: {name: where it lies at rest}, in the end None: its lower edge. across: the way of its upper edge. c.a is given to the paint as c.t, across it, and c.s runs down it."""
    names, at = [k for k in bones if k], [V(*p) for p in bones.values()]; long = np.r_[0, np.cumsum([math.dist(p, q) for p, q in zip(at, at[1:])])]; s = np.linspace(0, long[-1], n); mid = np.stack([np.interp(s, long, [p[k] for p in at]) for k in range(3)], -1); d = V(*across, 0); u = np.linspace(-.5, .5, 5); out = V(d[1], -d[0], 0)
    net = np.stack([mid + d * (q * wide) + out * (wave * np.sin(s / long[-1] * 5 + q * 4) * s / long[-1])[:, None] for q in u], 1); hold = np.stack([np.interp(s, [(long[i] + long[i + 1]) / 2 for i in range(len(names))], np.eye(len(names))[k]) for k in range(len(names))], -1); nor = men.normals(net, False); held = b.part
    def coat(c): c.t, c.s = (c.L - at[0]) @ d, -(c.L[:, 2] - at[0][2]) * long[-1] / (at[0][2] - at[-1][2]); b.painter(paint)(c)
    b.on(names[0]); both = [Sheet(g.at, g.normal * m, g.flat, g.tri, g.edge) for m in (1, -1) for g in (grid(net, nor),)]; b.add(both, coat, fine=1.1); b.on(held); b.without += names[1:]; b.cloths.append((names, at[:-1], [(q, np.repeat(hold, 5, 0)) for q in both]))


# ---------------------------------------------------------------- the fence
def reeds(b, path, high=10.6, gap=11., bites=(), seed=3):
    """Bamboo between dark posts along a path (x, y), on a low foot of stones. bites: (x, y, radius, height), as of walls."""
    p = np.array(path, float); b.walls(path, (-3, 1.9), 1., closed=False, paint=rubble(rgb(186, 172, 140), (2.6, 1.6)))
    for a, e in zip(p, p[1:]):
        b.walls([a, e], (1.6, high), .5, closed=False, bites=bites, paint=lambda c: (bamboo(1.35, seed)(c), np.multiply(c.col, V(1.2, 1.2, 1.28), out=c.col))); n = max(1, round(math.dist(a, e) / gap)); d = unit(e - a); m = V(-d[1], d[0]) * .25; free = lambda q, r=.85: all(np.linalg.norm(q - w[:2]) > w[2] * r for w in bites); t = np.linspace(0, 1, n * 4 + 1)
        bars(b, [((*x, -2), (*x, high + .7 if free(x) else 4)) for x in (a + (e - a) * i / n + m for i in range(n + 1))], .45, TIMBER * 1.5, 4)
        left = [(a + (e - a) * i / (4 * n), a + (e - a) * (i + 1) / (4 * n)) for i in range(4 * n) if free(a + (e - a) * (i + .5) / (4 * n))]; joined = []
        for q, w in left:
            if joined and np.allclose(joined[-1][1], q): joined[-1][1] = w
            else: joined.append([q, w])
        bars(b, [((*(q + m * k), h), (*(w + m * k), h)) for q, w in joined for h in (3.6, high - 1.3) for k in (-.9, 2.9)], .22, CANE * .7)
