# What the GLA's black market has beside gla_parts.py, command_gla_parts.py and palace_parts.py, and what others could use. Each takes the building `b` first.
#
#   telly        a television set of the old kind, with two rods; its screen shines blue by night. `radio`, a small one with a round loudspeaker
#   tray, fruits a flat crate full of oranges, tomatoes or lemons; `spilled`, those that roll about
#   sat_dish     a white dish on a foot of three rods
#   bulbs        a cable that hangs through, with lamps on it
#   hung         a carpet over a line, which the game's bones wave; `knotted`, its pattern
#   stocked      for openings: a shop that one looks into, shelves full of things, lit by night
#   jali         a long window behind a lattice of red wood, dark by night
#   sunstruck    paint of an old awning: `threadbare` of the palace, with streaks of dirt, a bleached field and patches where this market has them
#   flapping     what a fire has left of a cloth, waved by the game's bones
#   roofing      a roof of sheets whose narrow ribs are painted; `ribbed_sheet`, their paint
#   hide         tanned skins sewn together, pale where light comes through at their edges; `skin_roof`, four sides of them up to one pole; `valance`, the dark hanging with fringes that is painted on the walls of a tent
#   collapsed    a tent that has come down: its roof lies flat in folds over its poles, its strip of colour bends with them
#   course       a thin ledge round a house
#   market_mark  the sign: a television set, a dish, a crate
#   aged         lays grain, pits, thin stains that run down from eaves and sills, and a dirty foot over the paint of any wall
#   faceted      a dome of flat faces, as a smith beats it out of plates; `hammered`, its paint
#   snowed       says where snow lies on a roof or a cloth: soft patches, and hardly any sand between them on a desert map. It goes with `leaning`
#   gleaming     puts roofs on the picture of what is `polished` (palace_parts): white in winter, and no sand turns them orange in the desert, so their dust is painted
#   heaped       a flat crate with a heap of unlike fruit in it, which slides to its lower end when the crate has been tipped
#   till         an old cash register
#   masonry      a low wide heap of broken bricks, with pieces of wall in it that still hold together
#   embers       paint of a roof or a floor that has burnt: black, with splinters
#   burnt        soot over the whole house, and the army's colour keeps through it; `charred_strip`, where it shall not
#   chipped      the outline of a plate with pieces broken off its edge; `blown`, sand that lies over such an edge
#   crushed      lets what has been built give way, and its paint goes with it
import functools
from buildings.palace_parts import *
from buildings.supply_gla_parts import colour_of
toolbox.finish = functools.partial(finish, size=384)          # the picture of what is `polished`, here roofs and dome: as fine as the others, a house with its ruin stays below 700 KB

SKIN, GRAPHITE, CHALK = rgb(186, 134, 98), rgb(66, 76, 88), rgb(226, 222, 216)
ORANGES, TOMATO, LEMON = rgb(246, 138, 24), rgb(204, 44, 30), rgb(250, 200, 50)
SCREEN = rgb(120, 176, 226)


# ---------------------------------------------------------------- goods
def telly(b, M, size=1., colour=rgb(132, 84, 52), rods=True, lit=True):
    """It stands on M and looks along its X. 3.4 wide, 2.9 high, with its rods 5"""
    M = M @ np.diag([size, size, size, 1.])
    def front(c):
        planks(colour, 3.1)(c) if colour[0] > colour[2] * 1.5 else c.lay(c.all, colour, .5); u, v = c.b, c.c; on = c.LN[:, 0] > .5; field = np.maximum(np.abs(u + .38) / 1.12, np.abs(v) / 1.08); c.lay(on * step(1.16, 1.06, field), DARK * .7); glass_ = on * step(.98, .90, (np.abs(u + .38) / 1.12) ** 3 + (np.abs(v) / 1.08) ** 3); c.lay(glass_, rgb(66, 96, 100), .2); c.lay(.6 * glass_ * step(-.1, .9, v + .6 * (u + .38)), rgb(150, 182, 182), .2)
        for w in (.62, 0., -.62): c.lay(on * step(.25, .18, np.hypot(u - 1.28, v - w)), CREAM)
        if lit: c.glow = c.glow + SCREEN * (.4 * glass_)[:, None]
        c.lies -= on * 1.
    b.box((-1., 1.), (-1.7, 1.7), (0, 2.9), front, at=[M], w=.16, fine=1.5); plain_box(b, (-1.9, -1.), (-1.1, 1.1), (.4, 2.4), DARK * 1.3, [M], fine=.7)
    if rods: b.rods([((M @ V(-.2, 0, 2.85, 1))[:3], (M @ V(-.5, s * 1.5, 5., 1))[:3]) for s in (1, -1)], .15, IRON * 1.4, 3)
def radio(b, M, colour=rgb(150, 54, 40)):
    def front(c): c.lay(c.all, colour, .5); on = c.LN[:, 0] > .5; q = np.hypot(c.b - .5, c.c + .1); c.lay(on * step(.78, .70, q), DARK); c.lay(on * step(.46, .40, q), IRON * 1.3); c.lay(on * step(.5, .44, np.abs(c.b + .85)) * step(.24, .18, np.abs(c.c - .3)), CREAM)
    b.box((-.5, .5), (-1.5, 1.5), (0, 1.9), front, at=[M], w=.12, fine=1.5)
def ball(profile, cols=6):
    """A small round thing about X whose faces share their corners, a third of what `lathe` needs: (x, radius) up to its tip, where the radius is 0"""
    a = np.arange(cols) * 2 * np.pi / cols; at = np.array([(x, q * math.cos(t), q * math.sin(t)) for x, q in profile[:-1] for t in a] + [(profile[-1][0], 0, 0)]); w = np.array(profile, float); way = np.gradient(w, axis=0); no = [unit(V(-d[1], d[0] * math.cos(t), d[0] * math.sin(t))) for d in way[:-1] for t in a] + [V(1. if profile[-1][0] > profile[0][0] else -1., 0, 0)]; n = len(profile) - 1; i = np.arange(cols); j = (i + 1) % cols; wide = np.r_[0, np.cumsum(np.linalg.norm(np.diff(w, axis=0), axis=1))]; far = wide[-1] - wide
    tri = [q for k in range(n - 1) for q in (np.c_[i + k * cols, j + k * cols, j + (k + 1) * cols], np.c_[i + k * cols, j + (k + 1) * cols, i + (k + 1) * cols])] + [np.c_[i + (n - 1) * cols, j + (n - 1) * cols, i * 0 + n * cols]]; flat = np.array([(far[k] * math.cos(t), far[k] * math.sin(t)) for k in range(n) for t in a] + [(0, 0)]); return [Sheet(at, np.array(no), flat, np.concatenate(tri))]
def fruit_of(r): return ball([(-.1 * r, .94 * r), (.55 * r, .78 * r), (r, 0)], 6)
def fruits(b, places, colour, r=.66):
    """places: (x, y, z), or matrices whose X looks up"""
    b.share(fruit_of(r), lambda c: (c.lay(c.all, colour, .35), c.lay(.5 * step(.5 * r, .95 * r, c.a + .25 * c.b), np.minimum(colour * 1.5 + .05, 1), .35), c.lay(step(.13 * r, .08 * r, np.hypot(c.b, c.c)) * (c.a > 0), rgb(70, 84, 36)), setattr(c, 'bare', c.all * .6), np.subtract(c.lies, .8, out=c.lies)), [put(p, UP) if np.shape(p) == (3,) else p for p in places], fine=1.3)
def tray(b, M, long, wide, colour, wood=WOOD * 1.1, high=1.5, r=.66, full=1., seed=1):
    """A flat crate on M, long along its X, full of fruit; full: how much of it is left"""
    x, y = long / 2, wide / 2; plain_box(b, (-x, x), (-y, y), (0, high - .45), lambda c: (planks(wood, .75)(c), c.lay(c.LN[:, 2] > .5, colour * .42)), [M], fine=.9)
    for a, e in (((-x, x), (-y - .12, -y + .18)), ((-x, x), (y - .18, y + .12)), ((-x - .1, -x + .2), (-y, y)), ((x - .2, x + .1), (-y, y))): plain_box(b, a, e, (-.02, high), planks(wood * 1.12, .75), [M], fine=.9)
    nx, ny = round(long / (1.72 * r)), round(wide / (1.72 * r)); g = np.random.default_rng(seed); fruits(b, [M @ put(((i + .5 - nx / 2 + .25 * (j % 2 - .5)) * (long - .4) / nx, (j + .5 - ny / 2) * (wide - .3) / ny, high - .32 + g.uniform(-.12, .2)), UP) for i in range(nx) for j in range(ny) if (i + .5) / nx < full], colour, r)
def spilled(b, at, r, n, colour, z=1., size=.62, seed=3):
    g = np.random.default_rng(seed); rx, ry = np.broadcast_to(r, 2); q, t = g.uniform(0, 1, n) ** .6, g.uniform(0, 2 * np.pi, n); fruits(b, [(at[0] + rx * k * math.cos(a), at[1] + ry * k * math.sin(a), z + size * .28) for k, a in zip(q, t)], colour, size)
def sat_dish(b, at, r, turn=-45, pitch=38, foot=2.6, colour=rgb(178, 174, 162)):
    """at: where its foot stands. It is an old one of dull sheet, grey and shaded at one side: a white one is the lightest thing on a house by night, as if it shone"""
    def bowl(c):
        q = np.hypot(c.b, c.c) / r; lit_ = step(-1.1, 1.1, (c.b * .55 + c.c) / r); c.lay(c.all, colour, .7); c.col = c.col * (.46 + .50 * lit_ + .18 * step(.45, 1., q))[:, None]; c.lay(.55 * step(.50, .64, cloud(c.L, .55, 5, 3) + .22 * step(.55, 1., q)), rgb(120, 92, 62)); c.lay(.5 * step(.30, .05, q), rgb(70, 62, 52)); c.lay(.8 * band(.90, .98, q, .02), IRON); joints(c, (np.pi / 4 * r, np.arctan2(c.c, c.b) * r, 0), dark=.22, wide=.12); c.lies -= .5          # hollow, out of eight pieces, rusty where rain stands in it
    x, y, z = at; mid = V(x, y, z + foot); b.dish(mid, r, turn, pitch, .26, bowl, IRON * 1.5, 18, horn=False); M = put(mid, turned(('y', -pitch), ('z', turn))); q = lambda *p: (M @ V(*p, 1))[:3]; b.rod(q(.2 * r, 0, -r * .86), q(r * .74, 0, -.12 * r), .2, IRON * 1.3, 4); plain_box(b, (-.45, .45), (-.35, .35), (-.35, .35), IRON * 1.2, [M @ put((r * .74, 0, -.06 * r))]); b.rods([(mid - V(.3 * math.cos(math.radians(turn)), .3 * math.sin(math.radians(turn)), .2), (x + foot * .42 * math.cos(a), y + foot * .42 * math.sin(a), z)) for a in np.radians((30, 150, 270))], .2, IRON, 4)
def market_mark(u, v):
    """A television set, a dish and a crate side by side, 10 units long: what is for sale here. Nothing is written."""
    edge = lambda d: step(.07, -.07, d); q = u + 3.4; set_ = edge(np.maximum(np.abs(q) - 1.15, np.abs(v + .18) - .78)) * (1 - edge(np.maximum(np.abs(q + .2) - .72, np.abs(v + .18) - .5))); rod = edge(np.abs(np.abs(q) - .5 * (v - .55)) - .12) * band(.55, 1.5, v, .05); q = u - .1; w = v + .05; bowl = np.hypot(q + .55, w - .75); dish_ = edge(np.abs(bowl - 1.55) - .17) * (q + .55 - (w - .75) > .2) + edge(np.hypot(q + .5, w - .7) - .26) + edge(np.abs(q - .55) - .15) * band(-1.1, -.55, w, .05); q = u - 3.4; k = np.maximum(np.abs(q), np.abs(v)); box_ = edge(k - 1.05) * (1 - edge(k - .78)) + edge(np.minimum(np.abs(q - v), np.abs(q + v)) / 1.41 - .13) * edge(k - .9)
    return np.clip(set_ + rod + dish_ + box_, 0, 1)


# ---------------------------------------------------------------- lamps, windows
def bulbs(b, a, e, n=6, sag=2.4, r=.17, seed=0, lit=True, size=.46):
    """A cable from a to e that hangs through, with n bulbs below it"""
    a, e = V(*a), V(*e); at = lambda t: a + (e - a) * t - up_ * sag * 4 * t * (1 - t); b.tube([at(t) for t in np.linspace(0, 1, 9)], r, rgb(78, 66, 56), 3)
    if n: b.share(ball([(.42, .14), (-.1, size), (-.6, size * .8), (-1., 0)], 6), lambda c: (c.lay(c.all, rgb(255, 238, 190), .3), c.lay(step(.1, .25, c.a), IRON), setattr(c, 'glow', c.glow + LIGHT_ * (1.1 * step(.3, .1, c.a) * lit)[:, None]), setattr(c, 'bare', c.all)), [put(at((i + .5) / n) - up_ * .4, UP) for i in range(n)], fine=1.3)
GOODS = np.array([rgb(176, 60, 40), rgb(206, 160, 66), rgb(74, 110, 118), rgb(216, 200, 164), rgb(112, 84, 58), rgb(90, 104, 62)])
def stocked(wide, high, seed=3, rows=3.2, light=.55):
    """What stands on the shelves of a shop, in the dark by day and lit by night"""
    def fill(c, u, v):
        row = np.floor(v / rows); f = v - row * rows; item = np.floor(u / 1.55 + .43 * row); who = chances(seed, item, row); tall = .9 + 1.5 * chances(seed + 9, item, row); inside = np.abs(u / 1.55 + .43 * row - item - .5) * 2; c.lay(c.all, DARK * .8); c.lay(step(tall + .1, tall - .05, f) * step(.96, .84, inside), GOODS[np.minimum(who * 6, 5).astype(int)] * .62); c.lay(step(.32, .22, f), TIMBER * .7); deep = .5 + .5 * step(high, high * .3, v); c.col = c.col * deep[:, None]; c.lies -= 1; c.glow = c.glow + np.minimum(c.col * 1.5 + .04, 1) * LIGHT_ * (light * 2.2 * (.5 + .5 * deep))[:, None]
    return fill
def jali(side, at, wide, low, high, point=1.4, **k):
    def fill(c, u, v): d = np.minimum(*(np.abs((q / 1.05 + .5) % 1 - .5) * 1.05 for q in (u - wide / 2 + v, u - wide / 2 - v))) / math.sqrt(2); c.lay(c.all, rgb(146, 74, 44)); c.lay(.9 * step(.10, .2, d), rgb(54, 30, 24)); c.lies -= 1
    return opening(side, at, wide, low, high, arch=-point, fill=fill, **{'deep': .35, 'frame': .5, **k})
def barred(side, at, wide, low, high, glow=.25, **k):
    def fill(c, u, v): c.lay(c.all, DARK * .7); c.lay(step(.16, .08, np.abs((u / .95) % 1 - .5) * .95), IRON); c.glow = c.glow + LIGHT_ * glow; c.lies -= 1
    return opening(side, at, wide, low, high, fill=fill, **{'deep': .5, 'frame': .4, **k})


# ---------------------------------------------------------------- cloth, carpets, skins
def sunstruck(a, e, out, seed=3, patches=(), bare=0.):
    """The awnings of this market: `threadbare` from a to e, out by `out`, with what years do to a cloth that nobody takes down: two or three fields bleached nearly white, dirt that has run down it, its border darker at one end. patches: (along, out as a share, half its length, half its width, degrees, colour). bare: so much less soot sticks to it, or a burnt one is a black rag in which nobody knows it."""
    a, e = V(*a[:2]), V(*e[:2]); way, out_ = unit(e - a), unit(V(*out[:2])); wide, long = np.linalg.norm(e - a), np.hypot(*out[:2]); old = threadbare(a, way, out_, wide, max(long, 4.), seed, patches)
    def paint(c):
        old(c); k = c.col.mean(1); k = k / np.median(k); c.col = c.col * np.clip(k, .3, 2)[:, None] ** .32 * (V(1.06, 1.0, .74) if not bare else V(.92, .86, .68)); d = c.L[:, :2] - a; q = np.c_[d @ way, d @ out_, 0 * c.x] + seed * 7.; f, g, run = cloud(q, .13, seed + 21, 3), cloud(q, .8, seed + 23, 2), cloud(q * V(1.5, .16, 1), 1., seed + 25, 3); c.lay(.55 * step(.56, .68, f + .1 * (g - .5)), rgb(236, 196, 136)); c.lay(.50 * step(.53, .66, run), rgb(92, 56, 30)); bar = (d @ out_) / 1.9 + .5 * (f - .5); c.col = c.col * (1 - .20 * np.exp(-((bar % 1 - .5) / .16) ** 2) * step(.42, .58, cloud(q, .3, seed + 27, 2)))[:, None]; c.col = c.col * (1 + .30 * (g - .5))[:, None]; snowed(c, .60, seed, .2, .1, most=.95); c.bare = c.all * bare
    return paint
def flapping(b, net, paint, bones, holes=(), seed=3):
    """What a fire has left of a cloth, as `rag` of the palace, waved by the game's bones ({name: place}, one behind the other along Y). net: rows by columns of places"""
    net = np.asarray(net, float); top = sheet_up(net)[0]; far = torn(net.reshape(-1, 3), holes, seed, .3) if len(holes) else np.full(len(top.at), 9.); top.tri = top.tri[far[top.tri].max(1) > 0]; under = Sheet(top.at, -top.normal, top.flat, top.tri, top.edge)
    def skin(c): paint(c); len(holes) and c.lay(.96 * step(2.6, .3, torn(c.P, holes, seed, .3) + 1.6 * (cloud(c.P, .8, seed + 5, 2) - .5)), SOOT)
    names, rest, held = list(bones), np.array(list(bones.values()), float), b.part; hold = lambda P: np.stack([np.interp(P[:, 1], rest[:, 1], np.eye(len(names))[i]) for i in range(len(names))], -1); b.on(names[0]); b.add([top, under], skin, fine=.9); b.cloths.append((names, rest, [(q, hold(q.at)) for q in (top, under)])); b.without += names[1:]; b.on(held)
def knotted(c, u, v, wide, long, one=rgb(122, 42, 46), two=CREAM, three=rgb(52, 62, 78)):
    """A carpet with a border and a long field in its middle; u from its middle line, v from its upper edge"""
    e = np.minimum(wide / 2 - np.abs(u), np.minimum(v, long - v)); c.lay(c.all, one, .95); c.lay(band(.28, .55, e, .06), two); s = np.where(wide / 2 - np.abs(u) < np.minimum(v, long - v), v, u); c.lay(band(.62, 1.15, e, .05) * step(.5, .4, np.abs((s / .95) % 1 - .5) * 2), two * .9); c.lay(step(1.3, 1.42, e), three); d = np.abs((v / (wide * .8)) % 1 - .5) * 2 + np.abs(u) / (wide * .30); c.lay(step(1.3, 1.42, e) * step(.98, .88, d), one * 1.15); c.lay(step(1.3, 1.42, e) * step(.55, .46, d), two); blotch(c, 1.06, .9, .2, 3)
def hung(b, bones, rows, x, tones=({},), cols=4, line=True):
    """A carpet that hangs from a line along X. rows: (y, z) from the line down; x: (from, to); bones: {name: place}, from above to below, each of which holds the piece below it. Seen from both sides."""
    names, rest = list(bones), np.array(list(bones.values()), float); r = np.array(rows, float); way = np.r_[0, np.cumsum(np.linalg.norm(np.diff(r, axis=0), axis=1))]; fine_ = np.linspace(0, way[-1], 9); y, z = np.interp(fine_, way, r[:, 0]), np.interp(fine_, way, r[:, 1]); us = np.linspace(*x, cols + 1); mid = (x[0] + x[1]) / 2
    net = np.array([[(u, v + .16 * math.sin((u - x[0]) * 1.7 + i * .6) * i / 8, w) for u in us] for i, (v, w) in enumerate(zip(y, z))]); n = men.normals(net, False); n = n * np.where(n[..., 1:2] > 0, -1, 1); g = grid(net, n); both = [g, Sheet(g.at, -g.normal, g.flat, g.tri[:, ::-1], g.edge)]; low = np.interp(np.r_[rest[1:, 2], r[-1, 1]], r[::-1, 1], way[::-1]); high = np.interp(rest[:, 2], r[::-1, 1], way[::-1]); mids = (low + high) / 2; deep = lambda P: np.interp(P.reshape(-1, 3)[:, 2], r[::-1, 1], way[::-1]); hold = lambda P: np.stack([np.interp(deep(P), mids, np.eye(len(names))[i]) for i in range(len(names))], -1)
    held = b.part; b.on(names[0]); b.add(both, lambda c: knotted(c, c.L[:, 0] - mid, np.interp(c.L[:, 2], r[::-1, 1], way[::-1]), x[1] - x[0], way[-1], **tones[0]), fine=1.3); b.cloths.append((names, rest, [(s, hold(s.at)) for s in both])); b.without += names[1:]; b.on(held)
def ribbed_sheet(base, a, slope, seed=1, rust=.5, mark=None, wave=None, snow=.57):
    """For `tin`: an old grey sheet with narrow black furrows, a little rust at its lower edge and round its nails. In a match the sun falls along the ribs: so the furrows are painted. So is the dust of the desert, for these sheets are `polished`: in winter they are a white field with dark patches, and no sand turns them orange."""
    slope = unit(V(*slope))
    def paint(c):
        v = (c.L - V(*a)) @ slope; u = ((c.L - wave[1]) @ wave[0]) / wave[2]; f = np.abs(u - np.round(u)) * 2; P = c.L * V(1, 1, 0); n, grain, dust = cloud(P, .24, seed, 3), cloud(P, 2.1, 7, 2), cloud(P, .17, 31, 3); c.lay(c.all, base, .55); c.col = c.col * (1 + .5 * (n - .5) + .55 * (grain - .5))[:, None]
        c.lay(.20 + .56 * step(.36, .60, dust + .2 * (grain - .5)), rgb(182, 144, 94)); c.lay(rust * step(.60, .72, cloud(P, .75, seed + 4, 3) + .22 * np.exp(-np.maximum(v, 0) / .9)), RUSTY * .72)
        c.col = c.col * (1.16 - .80 * step(.42, .80, f) + .12 * step(.3, .0, f))[:, None]; c.lay(.7 * step(.45, .15, v), rgb(44, 38, 32)); k = snowed(c, snow, 33, .17, .04); c.lies -= (.10 + .5 * (1 - k)) * step(.5, .8, f); c.bare = c.all * .35
    return paint
def roofing(b, corners, cols, rows, colours, rib=1.3, seed=1, gone=(), moved={}, lap=.7, rust=.5, lip=.4, sag=None, paint=ribbed_sheet, **k):
    """As `tin` of gla_parts, with the same words, for sheets whose ribs are only painted: a third of its corners, and the ribs can be as narrow as they are (rib: how wide one is)."""
    A, B_, C_, D = (V(*q) for q in corners); g = np.random.default_rng(seed); side, way = unit(B_ - A), unit(D - A); l, w = np.linalg.norm(B_ - A), np.linalg.norm(D - A); up = unit(np.cross(side, way))
    for n in range(rows * cols):
        r, i = divmod(n, cols); tilt, colour = g.uniform(-.25, .25, 2), colours[int(g.integers(len(colours)))]
        if n in gone: continue
        at = lambda u, v: (A * (1 - u) + B_ * u) * (1 - v) + (D * (1 - u) + C_ * u) * v; s = np.linspace(i / cols, (i + 1) / cols + lap * .5 / l, 3 if sag is None else 5)[:, None]; net = np.stack([at(s, v) + way * t for v, t in zip(np.linspace(r / rows - (lap / w if r else 0), (r + 1) / rows, 2 if sag is None else 5), np.linspace(*tilt, 2 if sag is None else 5))]) + up * (.12 + .13 * r + .09 * (i % 2)); wide = np.linalg.norm(net[0, -1] - net[0, 0]); net = net if sag is None else net - up_ * sag(net[..., 0], net[..., 1])[..., None]
        mid = net.mean((0, 1)); M = put(mid) @ moved[n] @ put(-mid) if n in moved else np.eye(4); low = net[0]; b.add([sheet_up(net)[0], grid(np.stack([low, low - up * lip]), np.broadcast_to(-way, (2, len(low), 3)))], paint(colour, low.mean(0), way, seed + n, rust, None, (side, low[0], wide / max(1, round(wide / rib)))), M, **{'fine': .8, **k})
PALE_SKIN = rgb(238, 206, 166)
def hide(colour=SKIN, seed=4, snow=.9, edge=None, sooted=0.):
    """Skins sewn together, darker along the seams, with long pale folds. edge: f(c) -> how far each point is from where two sides meet: there light comes through and they are nearly white; sooted: so much of it is black with smoke"""
    def paint(c):
        c.lay(c.all, colour, .85); blotch(c, 1.14, .84, .10, seed); fold = cloud(np.c_[c.t * .9, c.s * .16, c.t * 0], .42, seed + 2, 3); c.col = c.col * (.86 + .30 * fold)[:, None]; c.lay(.35 * step(.60, .70, fold), PALE_SKIN); joints(c, (5.9, c.t + .22 * np.sin(c.s * .5), 0), (7.5, c.s + .18 * np.sin(c.t * .6), 1), dark=.24, wide=.17)
        if edge is not None: d = edge(c) + 1.6 * (cloud(c.L, .5, seed + 9, 2) - .5); c.lay(.72 * step(4.2, .2, d) + .2 * step(.9, .3, d), PALE_SKIN)
        c.col = c.col * (1 + .5 * (cloud(c.L, 1.7, seed + 3, 2) - .5))[:, None]; snowed(c, .62 * snow, seed, .15, .1)
        if sooted: k = step(.62 - .4 * sooted, .78 - .4 * sooted, cloud(c.L, .13, seed + 12, 3) + .16 * (cloud(c.L, .8, seed + 13, 2) - .5)); c.lay(.9 * k, rgb(40, 31, 25)); c.lies -= .5 * k
    return paint
def valance(c, u, d, wide, seed=4, dark=rgb(114, 66, 48)):
    """A dark woven hanging that is painted on the wall of a tent: drawn aside at both ends, where it comes far down, in its middle a round field with a pale ring, fringes of unlike length below all of it. u: from the middle of the side; d: how far below its eaves; wide: half so wide. Not where it does not belong: d below 0."""
    w = np.abs(u) / wide; low = 2.2 + 4.6 * step(.56, .88, w) * step(1.02, .93, w) + .35 * np.sin(u * 2.3); body = step(.12, -.12, d - low) * step(1.0, .96, w); g = cloud(np.c_[u, d, 0 * u] + seed, .7, seed, 3); lock = np.floor(u / .62); f = np.abs(u / .62 - lock - .5) * .62; tail = low + .7 + 1.5 * chances(seed, lock); fringe = step(.25, .13, f) * step(.15, -.15, d - tail) * step(1.0, .96, w) * (d > low - .2); on = np.maximum(body, fringe) * (d > 0); c.lay(.90 * on * step(.16, .30, g), dark); q = np.hypot(u, (d - 4.6) * 1.05); c.lay(.88 * step(2.3, 2.1, q) * step(.15, .28, g), dark * 1.1); c.lay(.8 * band(1.35, 1.75, q, .08), rgb(214, 176, 126)); c.lay(.85 * step(.6, .45, q), rgb(176, 84, 48))
    c.lay(.75 * on * np.exp(-((d - low + .45) / .17) ** 2), rgb(206, 166, 118)); c.lay(.7 * on * np.exp(-((d - low + 1.15) / .2) ** 2), rgb(168, 76, 44)); hang = np.abs((u / 1.9) % 1 - .5) * 1.9; c.col = c.col * (1 - .30 * body * np.exp(-(hang / .28) ** 2) * step(0, 1.4, d))[:, None]
def skin_roof(b, plan, z, tip, sag=.7, paint=None, n=6):
    """From the eaves at the height z over the rectangle `plan` up to the point tip (x, y, z); each of its four sides hangs through between the ridges"""
    P = flatly(plan)
    for i in range(4):
        a, e = V(*P[i], z), V(*P[(i + 1) % 4], z); u, w = np.linspace(0, 1, n + 1)[None, :, None], np.linspace(0, 1, 6)[:, None, None]; net = (a + (e - a) * u) * (1 - w) + V(*tip) * w - up_ * (sag * 4 * u * (1 - u) * np.sin(np.pi * np.minimum(w * 1.15 + .05, 1)) * (1 - .4 * w)); b.add(sheet_up(net), paint if paint is not None else hide(), fine=1.)
def course(b, plan, z0, z1, out=.35, paint=None, bites=(), **k):
    """A ledge round a house: its front, and its top"""
    p = np.c_[flatly(plan), 0 * flatly(plan)[:, :1]]; q = inset(p, up_, -out, False); n = len(p); coat = b.painter(paint)
    for i in range(n):
        j = (i + 1) % n; d = unit(q[j] - q[i]); o = V(d[1], -d[0], 0); l = np.linalg.norm(q[j] - q[i]); t = np.linspace(0, l, max(2, int(l / 1.2))); on = ~np.any([np.linalg.norm((q[i] + d * t[:, None])[:, :2] - g[:2], axis=1) < g[2] for g in bites], 0) if len(bites) else np.ones(len(t), bool)
        for a, e in np.nonzero(np.diff(np.r_[0, on, 0]))[0].reshape(-1, 2):
            if e - a < 2: continue
            A, E = q[i] + d * t[a], q[i] + d * t[e - 1]; B = p[i] if a == 0 else A - o * out; C = p[j] if e == len(t) else E - o * out; z = lambda P, h: P * (1, 1, 0) + up_ * h; b.add([face(np.array([z(A, z0), z(E, z0), z(E, z1), z(A, z1)]), o), face(np.array([z(A, z1), z(E, z1), z(C, z1), z(B, z1)]), up_)], coat, **k)


# ---------------------------------------------------------------- what age does to a wall
def aged(coat, tops=(), sills=(), seed=3, foot=4.5, grain=1., streak=1., own=False):
    """Over the paint of a wall: the grain of clay with straw in it, pits and pale chips, thin stains that run down from eaves and ledges (tops: their heights) and from sills (x, y, height, half its width), no two as long, and a foot that is dirty with a ragged edge. Without it a large wall near by is smooth plastic. own: heights are those of the piece itself, for what leans as a whole."""
    def paint(c):
        coat(c); P = c.L if own else c.P; z = P[:, 2]; up = step(.8, .5, np.abs(c.N[:, 2])); g, pit, far = cloud(P, 1.9, seed, 2), cloud(P, 2.3, seed + 3, 2), cloud(P, .16, seed + 5, 2); worn_ = .45 + 1.1 * step(.40, .62, far)
        c.col = c.col * (1 + grain * (.75 * (g - .5) + .30 * (cloud(P, .5, seed + 7, 2) - .5)))[:, None]; c.lay(grain * .36 * up * step(.66, .74, pit) * worn_, rgb(122, 86, 50)); c.lay(grain * .5 * up * step(.34, .27, pit), c.col * 1.2); c.lay(grain * .42 * up * step(.55, .66, far + .5 * (g - .5)), c.col * (.90, .80, .66))
        stain = rgb(84, 64, 42); thin, long = cloud(np.c_[c.t * 1.25, z * .05, c.t * 0], 1., seed + 9, 2), 1.5 + 15 * step(.3, .8, men.noise(np.c_[c.t * .62, c.t * 0, c.t * 0], 1., seed + 11)) ** 1.6
        for top in tops: d = top - z; c.lay(streak * up * step(-.05, .25, d) * (.62 * step(.46, .60, thin) * step(1., .15, d / long) + .42 * step(1.5, .2, d + 1.6 * (g - .5))), stain)
        for x, y, h, w in sills: d = h - z; q = np.hypot(P[:, 0] - x, P[:, 1] - y); c.lay(streak * .7 * up * step(0, .2, d) * step(w, w * .6, q) * step(.40, .55, thin) * step(1., .1, d / (3 + .5 * long)), stain * .85)
        if not foot: return
        d = z + 5. * (far - .5) + 2.2 * (pit - .5); c.lay(.52 * up * step(foot, foot * .25, d), rgb(108, 82, 52)); c.lay(.36 * up * step(foot * .5, .3, d + 1.4 * (g - .5)), rgb(66, 50, 36))
    return paint
def leaning(b, since, tilt=.38, way=(.66, .75)):
    """From what is quite level the wind takes the snow, as the drawing has it. So the normals of level faces that have been built since `since` (`len(b.pieces)`) lean a little, across the sun; then the paint alone says how much lies where. (After the war factory of China's.)"""
    for p in b.pieces[since:]:
        R = p.places[0][:3, :3]
        for sh in p.sheets:
            n = np.array(sh.normal, float); flat = (n @ R.T)[:, 2] > .955
            if flat.any(): n[flat] = unit(n[flat] + V(way[0] * tilt, way[1] * tilt, 0) @ R); sh.normal = n
def gleaming(b, since):
    """What has been built since then is `polished`, but takes the light as it did: for roofs, whose dust is painted"""
    for p in b.pieces[since:]: p.polished = True
def snowed(c, much=.6, seed=2, size=.15, least=.06, way=None, most=1.):
    """How much snow lies where: soft patches over `much` of it, and hardly anything between them, since what lies between is where sand would lie on a desert map. way: places (x, y), where they are not those on the ground. most: how thick it lies (.8: one sees the cloth through it). Out: 0 to 1."""
    P = c.P * V(1, 1, 0) if way is None else np.c_[way, way[:, 0] * 0]; n = .62 * cloud(P, size, seed, 3) + .38 * cloud(P, size * 4.3, seed + 5, 2); k = step(.055, -.055, .5 + .42 * (.5 - much) - n); lay_snow(c, least + (most - least) * k); return k
def embers(base=rgb(64, 56, 48), seed=5, much=.9):
    """A roof or a floor that has burnt: black, paler where ash lies, full of small splinters; no sand and little snow on it. much: how much of it has burnt, in large ragged fields."""
    def paint(c):
        P = c.L; c.lay(c.all, base, .95); joint, who = cells(c, 1.7, seed, .2, P[:, :2]); far = cloud(P, .11, seed + 2, 3) + .3 * (cloud(P, .7, seed + 3, 2) - .5); k = step(.60 - .44 * much, .50 - .44 * much, far) if much < 1 else 0 * c.all; k = 1 - k
        c.lay(.95 * k, ASH * (.55 + .8 * cloud(P, .9, seed + 4, 2))[:, None]); chip = k * (who > .80) * step(.6, .3, joint); c.lay(chip, mix(rgb(120, 104, 82), rgb(78, 70, 62), chances(seed, who * 91))); c.lay(.4 * k * step(.60, .70, cloud(P, .34, seed + 8, 3)), rgb(112, 106, 98)); c.bare = np.maximum(c.bare, .8 * k); snowed(c, .30, seed + 9, .2, .03)
    return paint


# ---------------------------------------------------------------- the dome
def faceted(b, at, profile, sides=6, flat=.8, per=4, rows=8, cut=29., **k):
    """A dome of flat faces, as a smith beats it out of plates: as `shell`, its radius (profile) that of its corners. flat: 1 quite flat, 0 round."""
    first = len(b.pieces); shell(b, at, profile, rows=rows, cols=sides * per, **k); mid, half = V(*at, 0), np.pi / sides
    for p in b.pieces[first:]:
        for sh in p.sheets:
            d = (sh.at - mid) * (1, 1, 0); f = np.arctan2(d[:, 1], d[:, 0]) % (2 * half) - half; sh.at = sh.at - d * (flat * (1 - math.cos(half) / np.cos(f)))[:, None]; t = -f * flat * (np.abs(f) < half * .97); n = sh.normal; sh.normal = np.c_[n[:, 0] * np.cos(t) - n[:, 1] * np.sin(t), n[:, 0] * np.sin(t) + n[:, 1] * np.cos(t), n[:, 2]]
def hammered(at, low, high, sides=6, bright=-60., seed=3, **k):
    """The paint of `faceted`: old beaten gold with large dark clouds (`beaten`), each face a little lighter or darker than the next, a thin light where two of them meet, small dents"""
    old = beaten(at, low, high, bright, seed, **k)
    def paint(c):
        old(c); c.col = c.col * (1.04, .93, .74); d = c.L[:, :2] - at; a = np.arctan2(d[:, 1], d[:, 0]) / (2 * np.pi / sides); f = np.abs(a - np.round(a)) * 2 * np.pi / sides * np.hypot(*d.T); tone = chances(seed + 4, np.floor(a), np.floor((c.L[:, 2] - low) / (high - low) * 1.9)); c.col = c.col * (.86 + .28 * tone + .22 * np.exp(-(f / .22) ** 2) + .5 * (cloud(c.L, 1.1, seed + 2, 2) - .5))[:, None]
    return paint

def thorn(b, at, high, r=1., lean=None):
    """As `needle`, long, thin and black, on a foot of the dome's own gold: a pale one, seen from above on a dome that leans, is the white of an eye"""
    M = put(at, UP); M = M if lean is None else lean @ M
    def paint(c): metal(rgb(30, 31, 36), rust=.1)(c); c.lay(step(.50, .36, c.a), GOLD * (.62, .50, .40), .4); c.lies -= 1
    b.round([(-.5, 1.4 * r), (.3, 1.2 * r), (.5, .8 * r), (1.5, .52 * r), (high * .6, .26 * r), (high, .05), (high, 0)], M, paint, 7, w=0, fine=1.1)


# ---------------------------------------------------------------- fruit, a till
def heaped(b, M, long, wide, tones, wood=WOOD * 1.1, high=1.5, r=.62, left=1., tipped=0., seed=1, n=30):
    """A flat crate on M, long along its X, with a heap of fruit in it, no two alike in size, place and ripeness. tones: their colours by turns; left: how much is still in it; tipped: 0 as it was filled, 1: it has all slid to the end where X is largest."""
    x, y = long / 2, wide / 2; g = np.random.default_rng(seed); base = np.mean(tones, 0)
    def bed(c):
        planks(wood, .75)(c); top = c.LN[:, 2] > .5; joint, who = cells(c, 1.05, seed, .3, np.c_[c.a, c.b]); there = top * step(.1, -.1, (-c.a / x if tipped else -9 + 0 * c.a) - 1 + 1.7 * left + .5 * (cloud(c.L, .8, seed, 2) - .5)); c.lay(top, TIMBER * .45); c.lay(there, base * (.50 + .5 * who)[:, None] * (1 - .7 * joint)[:, None]); c.bare = c.all * .7; c.lies -= .5 * top
    plain_box(b, (-x, x), (-y, y), (0, high - .35), bed, [M], fine=1.1)
    for a, e in (((-x, x), (-y - .12, -y + .18)), ((-x, x), (y - .18, y + .12)), ((-x - .1, -x + .2), (-y, y)), ((x - .2, x + .1), (-y, y))): plain_box(b, a, e, (-.02, high + .12), planks(wood * 1.12, .75), [M], fine=.9)
    places = [[] for _ in tones]; laid = []
    for i in range(round(n * left)):
        size = r * g.uniform(.78, 1.28); tries = [(g.uniform(-x + .55, x - .55) if not tipped else x - .5 - (long - 1.) * left * g.uniform(0, 1) ** (1 + tipped), g.uniform(-y + .5, y - .5)) for _ in range(14)]; far = lambda q: min([math.dist(q, p[:2]) / (size + p[2]) for p in laid] or [9.]); u, v = max(tries, key=far); over = max(0., 1 - far((u, v))); laid.append((u, v, size)); mound = .55 * (1 - (v / y) ** 2) * (1 - (u / x) ** 2 if not tipped else .5 + .5 * u / x)
        places[i % len(tones)].append(M @ put((u, v, high - .45 + mound + .9 * over * size), UP @ about('x', g.uniform(0, 360))) @ np.diag([size * g.uniform(.84, 1.05), size, size, 1.]))
    for tone, q in zip(tones, places): q and fruits(b, q, tone, 1.)
def strewn(b, at, r, n, tones, z=1., size=.62, seed=3):
    """Fruit that has rolled over a yard, no two alike: most of it near `at`"""
    g = np.random.default_rng(seed); rx, ry = np.broadcast_to(r, 2); places = [[] for _ in tones]
    for i in range(n): q, t, s = g.uniform(0, 1) ** .9, g.uniform(0, 2 * np.pi), size * g.uniform(.75, 1.25); places[i % len(tones)].append(put((at[0] + rx * q * math.cos(t), at[1] + ry * q * math.sin(t), z + s * .3), UP @ about('x', g.uniform(0, 360))) @ np.diag([s, s, s, 1.]))
    for tone, q in zip(tones, places): q and fruits(b, q, tone, 1.)
def till(b, M, size=1., metal_=rgb(150, 148, 138)):
    """An old cash register: a drawer, rows of round keys on a slope, and above them the little window that shows what is to pay. It looks along its X."""
    M = M @ np.diag([size, size, size, 1.]); side = [(-1.35, .9), (1.0, .9), (1.45, 1.15), (.2, 2.15), (.1, 3.1), (-.85, 3.1), (-1.35, 2.3)]
    def body(c):
        metal(metal_, 4, .25)(c); slope = (c.LN[:, 0] > .3) & (c.LN[:, 2] > .3); u, v = (c.b / .46 + .5) % 1 - .5, (c.a / .36 + .5) % 1 - .5; c.lay(slope * 1., DARK * 1.2); c.lay(slope * step(.36, .26, np.hypot(u * 1.05, v * 1.1)) * (np.abs(c.b) < 1.35), CREAM); front = (c.LN[:, 0] > .8) * (c.c > 2.3); c.lay(front * step(.06, -.06, np.maximum(np.abs(c.b) - 1.1, np.abs(c.c - 2.68) - .27)), rgb(34, 44, 40)); c.lay(front * step(.05, -.05, np.maximum(np.abs(np.abs(c.b) - .45) - .22, np.abs(c.c - 2.68) - .17)), rgb(226, 214, 170)); c.lies -= .4
    b.hull(side, 1.5, body, at=M, w=.1, fine=1.5); plain_box(b, (-1.4, 1.6), (-1.7, 1.7), (0, .95), lambda c: (metal(metal_ * .72, 5, .2)(c), c.lay((c.LN[:, 0] > .8) * step(.10, .04, np.abs(np.maximum(np.abs(c.b) - 1.42, np.abs(c.c) - .3))), DARK), c.lay((c.LN[:, 0] > .8) * step(.26, .18, np.hypot(c.b * .6, c.c)), GOLD)), [M], fine=1.3); q = lambda *p: (M @ V(*p, 1))[:3]; b.rods([(q(0, -1.5, 1.7), q(0, -2.2, 1.7)), (q(0, -2.15, 1.7), q(.5, -2.15, 2.5))], .14, IRON * 1.2, 4)


# ---------------------------------------------------------------- what has come down
def masonry(b, at, r, high, n=40, walls=3, seed=1, colour=WALL * .8, burnt=.3):
    """A wall of clay that has come down: low and wide, no cone. Three flat mounds of earth run into each other, on and round them lie broken bricks, each of another clay, and `walls` pieces in which the bricks still hold together, with plaster on one side. r: (along x, along y)."""
    g = np.random.default_rng(seed); rx, ry = np.broadcast_to(r, 2); x, y, z = at; turn = g.uniform(0, 6.3)
    def earth(c): c.lay(c.all, colour * .58, .95); joint, who = cells(c, 1.35, seed, .22); c.col = c.col * (.60 + .75 * who)[:, None]; c.lay(.8 * (who > .55), brickwork(c, c.x + 3 * who, c.y + 5 * who, seed) * .95); c.col = c.col * (1 - .55 * joint)[:, None]; c.lay(burnt * step(.44, .60, cloud(c.P, .24, seed + 4, 3)), ASH * (.7 + .8 * who)[:, None]); c.bare = c.all * .7; c.lies -= .35
    for i, (q, k) in enumerate(((.0, 1.), (.42, .72), (.46, .6))): a = turn + i * 2.4; b.heap((x + rx * q * math.cos(a), y + ry * q * math.sin(a), z - .1), (rx * (.66 if i else .74), ry * (.66 if i else .74)), high * k, earth, seed + i, 10)
    size = V(2.7, 1.2, .85); brick = [[], [], [], []]; o = np.array([(-.5, -.5), (.5, -.46), (.47, .5), (-.5, .46)]); i = np.arange(4); j = (i + 1) % 4; out = unit(np.c_[o, 0 * i]); stone = Sheet(np.r_[np.c_[o * .9, 0 * i + .5], np.c_[o, 0 * i - .5]], np.r_[unit(out * .2 + up_), unit(out + up_ * .05)], np.r_[o * .9, o + out[:, :2] * .8], np.r_[[(0, 1, 2), (0, 2, 3)], np.c_[i, 4 + i, 4 + j], np.c_[i, 4 + j, j]])          # each in 10 triangles that share their corners
    for i in range(n): q, t = g.uniform(0, 1) ** .62, g.uniform(0, 2 * np.pi); M = put((x + rx * 1.12 * q * math.cos(t), y + ry * 1.12 * q * math.sin(t), z + high * np.clip(1.05 - q ** 1.5, 0, 1) * g.uniform(.7, 1) + .1), turned(('x', g.uniform(-28, 28)), ('y', g.uniform(-28, 28)), ('z', g.uniform(0, 360)))); M[:3, :3] *= size * g.uniform(.75, 1.15) * (g.uniform(.45, 1), 1, 1); brick[i % 7 % 4].append(M)
    for i, (q, tone) in enumerate(zip(brick, (rgb(208, 162, 108), rgb(150, 96, 60), rgb(226, 202, 152), rgb(78, 64, 52)))):
        if q: b.add([stone], lambda c, tone=tone, i=i: (c.lay(c.all, tone, .95), np.multiply(c.col, (.72 + .55 * cloud(c.L * 2.2, 1.6, seed + i, 2))[:, None], out=c.col), setattr(c, 'bare', c.all * .8), np.subtract(c.lies, .3, out=c.lies)), q, fine=1.5)
    for i in range(walls):
        a = turn + 1.1 + i * 2.1; w, h = g.uniform(3.2, 5.2), g.uniform(2.6, 3.8); o = [(0, 0), (w * .55, .2), (w, .9), (w * .92, h * .62), (w * .6, h * .7), (w * .5, h), (.3, h * .9), (-.3, h * .4)]; M = put((x + rx * .55 * math.cos(a), y + ry * .55 * math.sin(a), z + high * .55), turned(('x', g.uniform(8, 30)), ('z', math.degrees(a) + g.uniform(-50, 50)))) @ put((-w / 2, -h / 2, 0))
        def piece(c): mud(colour * 1.2, bare=.2, seed=seed)(c); side = np.abs(c.LN[:, 2]) < .6; c.lay(1. * side, brickwork(c, c.a + c.b, c.c * 2.2)); c.lay(.9 * (1 - side) * step(.48, .56, cloud(c.L, .5, seed + 3, 2)), brickwork(c, c.a, c.b)); c.bare = c.all * .6; c.lies -= .3
        b.add(solid([np.c_[np.array(o), np.full(len(o), v)] for v in (-.55, .55)], 0), piece, M, fine=1.1)
def collapsed(b, plan, poles, strip, paint, holes=(), rows=19, seed=3, steep=.40):
    """A tent that has come down: its roof lies nearly flat over the rectangle `plan` ((x, x), (y, y)), taut over the poles below it, so that it has folds with straight backs and no hills; its edge is torn. poles: ((x, y, z), (x, y, z)), what it lies on. strip: (paint, [((x, y), (x, y)), ..]): a band that was sewn round its eaves, as cloth of its own that bends with the folds. Out: the height of the cloth, f(x, y)"""
    (x0, x1), (y0, y1) = plan; g = np.random.default_rng(seed)
    def high(x, y):
        h = np.zeros(np.shape(x))
        for a, e in poles: a, e = V(*a), V(*e); d = (e - a)[:2]; t = np.clip(((x - a[0]) * d[0] + (y - a[1]) * d[1]) / (d @ d), 0, 1); h = np.maximum(h, a[2] + (e[2] - a[2]) * t - steep * np.hypot(x - a[0] - d[0] * t, y - a[1] - d[1] * t))
        return h + .10 * np.sin(x * 1.7 + y * .6) + .07 * np.sin(y * 2.3 - x * .8)
    u, w = np.meshgrid(np.linspace(0, 1, rows), np.linspace(0, 1, rows), indexing='ij'); rim_ = np.minimum(np.minimum(u, 1 - u), np.minimum(w, 1 - w)); bite = lambda: np.repeat(g.uniform(-.3, 1.5, rows // 2 + 1), 2)[:rows] * g.uniform(.4, 1.3, rows); X, Y = x0 + (x1 - x0) * u, y0 + (y1 - y0) * w
    X = X + np.where(u == 0, bite()[None], 0) - np.where(u == 1, bite()[None], 0); Y = Y + np.where(w == 0, bite()[:, None], 0) - np.where(w == 1, bite()[:, None], 0); Z = np.maximum(high(X, Y), LAID + .12) + .16 * step(0, .04, rim_); net = np.stack([X, Y, Z], -1); top = sheet_up(net)[0]
    if len(holes): top.tri = top.tri[torn(net.reshape(-1, 3) * (1, 1, 0), [(x, y, 0, r) for x, y, r in holes], seed, .35)[top.tri].max(1) > 0]
    def skin(c): paint(c); len(holes) and c.lay(.94 * step(2.2, .2, torn(c.P * V(1, 1, 0), [(x, y, 0, r) for x, y, r in holes], seed, .35)), SOOT)
    b.add([top], skin, fine=.9)
    for a, e in strip[1]: a, e = V(*a), V(*e); n = max(4, int(math.dist(a, e) / 1.05)); d = unit(e - a); o = V(-d[1], d[0]); t = np.linspace(0, 1, n); sway = .35 * np.sin(t * 7 + seed) + .2 * np.sin(t * 17); p = a + (e - a) * t[:, None] + o * sway[:, None]; net = np.stack([np.c_[q, np.maximum(high(q[:, 0], q[:, 1]), LAID + .12) + lift] for k, lift in ((-.95, .2), (0, .34), (.95, .2)) for q in [p + o * k * (1 - .5 * (np.arange(n)[:, None] % 2) * (t[:, None] > .93))]], 1); b.add(sheet_up(net), strip[0], fine=1.1)
    return high
LAID = 1.                                                                # the yard on which it lies
def chipped(plan, chips):
    """The outline of a plate whose edge is broken. chips: (number of the side, way along it 0 to 1, how wide, how deep)"""
    q = flatly(plan); out = []
    for i in range(len(q)):
        a, e = q[i], q[(i + 1) % len(q)]; l = np.linalg.norm(e - a); d = (e - a) / l; inn = V(-d[1], d[0]); out.append(tuple(a))
        for _, at, wide, deep in sorted(c for c in chips if c[0] == i): out += [tuple(a + d * (at * l + x * wide) + inn * deep * y) for x, y in ((-.5, 0), (-.34, .8), (.05, 1.), (.22, .55), (.5, 0))]
    return out
def blown(b, edges, z, paint, seed=3, much=.5, out=.45):
    """Sand that the wind has carried over the edge of a plate, in tongues of unlike length, so that it lies in the ground and not on it as the base of a model. edges: ((x, y), (x, y)), the outer side to the right; z: how high the plate is; much: how much of the edge it covers"""
    g = np.random.default_rng(seed)
    for a, e in edges:
        a, e = V(*a), V(*e); l = np.linalg.norm(e - a); d = (e - a) / l; o = V(d[1], -d[0]); at = g.uniform(.5, 3)
        while at < l - 3:
            long = min(g.uniform(4, 11), l - at - .5); n = max(4, int(long / 1.5)); t = np.linspace(0, 1, n + 1); k = np.sin(np.pi * t) ** .7 * g.uniform(.65, 1., n + 1); far = .5 + 3.4 * k * g.uniform(.55, 1., n + 1); rows = ((-far, z - .06 - .3 * (k < .05)), (-far * .45, z - .14 + .34 * k), (.08 + 0 * t, z - .34 + .36 * k), (.1 + out * k, -.5 + 0 * t)); net = np.stack([np.c_[a + d * (at + t * long)[:, None] + o * np.reshape(y, (-1, 1)), h] for y, h in rows], 1); b.add(sheet_up(net), paint, fine=.7); at += long + g.uniform(1, 9) * (1.3 - much)
def crushed(b, f, low, high, since, until=None):
    """As `sunk` for what has been built from b.pieces[since] on (before it is made to lean: in its own space), and the paint goes with it: bands, windows' sills and streaks bend as the wall does, for a painter reads c.L as it was before."""
    mine = b.pieces[since:until]; sunk(b, f, low, high, mine)
    def back(paint):
        def skin(c): L = c.L; k = f(L[:, 0], L[:, 1]); z = L[:, 2]; c.L = np.c_[L[:, :2], np.where(z > high - k, z + k, np.where(z > low, (z - low * k / (high - low)) / np.maximum(1 - k / (high - low), .1), z))]; paint(c); c.L = L
        return skin
    for p in mine:
        if len(p.places) == 1 and np.allclose(p.places[0], np.eye(4)): p.paint = back(p.paint)
def moved(b, M, since, until=None):
    """All that has been built since then stands elsewhere, or leans"""
    for p in b.pieces[since:until]: p.places = [M @ q for q in p.places]
def charred_strip(b, spots=(), much=.5, seed=7):
    """The strip of the army's colour where it has been in the fire: soot in ragged tongues over it, thickest round the spots (x, y, z, radius), places of the piece itself; `burnt` leaves that as it is. much: how much of the rest is black"""
    sign_ = colour_of(b)
    def paint(c):
        sign_(c); P = c.L; n = .6 * cloud(P * V(1, 1, .25), .36, seed, 3) + .4 * cloud(P * V(1, 1, .5), 1.1, seed + 2, 2); k = -.25 + .6 * much + 2.4 * (n - .5)
        for x, y, z, r in spots: k = np.maximum(k, 1.25 - np.linalg.norm(P - V(x, y, z), axis=1) / r + 1.7 * (n - .5))
        film, core = step(-.1, .5, k), step(.25, .6, k); c.col = c.col * (1 - .55 * film)[:, None]; c.col = mix(c.col, SOOT * (.9 + .8 * n)[:, None], .93 * core); c.team = c.team * (1 - .94 * core) * (1 - .18 * film); c.bare = np.maximum(c.bare, .9 * film)
    return paint
def burnt(b, grime, reach):
    """`sooty` over all that is built, but the army's colour stays what it is and gets darker where soot lies: less of it there would be pale patches in the strip"""
    def first(paint):
        def skin(c): paint(c); c.whole = c.team * 1.
        return skin
    def last(paint):
        def skin(c): paint(c); lost = np.where(c.whole > .01, 1 - c.team / np.maximum(c.whole, .01), 0); c.team = c.whole; c.col = c.col * (1 - .7 * lost)[:, None]
        return skin
    for p in b.pieces: p.paint = first(p.paint)
    sooty(b, grime, reach)
    for p in b.pieces: p.paint = last(p.paint)
