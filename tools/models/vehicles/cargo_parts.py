# What the big aircraft that drop men, mines and bombs share, the three transports and China's carpet bomber, each given its own measures and paint: a body with a roof, sides and a belly whose middle lies where the game's has it, an engine with its cone below the wing, windows, joints and flaps of a wing, signs, smoke behind an engine, open wounds, a ramp.
from vehicles.air import *
from vehicles.crusader_parts import STAIN, worn
from vehicles.paladin_parts import Burnt, blaze

RUBBERY, BARE, CONE = rgb(66, 66, 64), rgb(168, 166, 158), rgb(196, 194, 186)
RED, GOLD = rgb(172, 34, 24), rgb(214, 178, 92)


class Plane(Craft):
    """A Craft whose middle lies `off` to the left, since the game's propellers turn there. What a program says and what paint sees stays even to both sides. What has burnt on the left gets a picture of its own (`blazes`, see `Burnt`), and so does what has been torn open (`wounds`, see `gash`; `scorch`: how brown its edges are). The game's fields in the army's colour are not seen: ours are painted on the large plates."""
    def __init__(v, coat, off=0., without=('HOUSECOLOR01',), **k): super().__init__(coat, **k); v.off, v.blazes, v.wounds, v.grime, v.scorch = off, [], [], 0., .25; v.without += without
    def add(v, sheets, paint=None, at=None, both=False, fine=1., under=None):
        places = [np.eye(4)] if at is None else [at] if np.shape(at) == (4, 4) else list(at); right = [FLIP @ M for M in places] if both else []; coat = v.painter(paint)
        def burnt(c): coat(c); own = c.col.copy(); blaze(c, v.blazes, v.grime); gash(c, v.wounds, v.scorch); c.col = mix(c.col, own, .9 * c.team)          # whose it is, one still sees
        sets = [places, right] if right and (v.blazes or v.wounds) and v.reached(sheets, places + right) else [places + right]
        for some in sets:
            n = len(v.pieces); super().add(sheets, burnt if v.blazes or v.wounds else paint, some, False, fine, under)
            for p in v.pieces[n:]: p.places = [put((0, v.off, 0)) @ M for M in p.places]; p.paint = v.centred(p.paint)
    def reached(v, sheets, places):
        P = np.concatenate([sh.at @ M[:3, :3].T + M[:3, 3] for sh in sheets for M in places]); return Burnt.reached(v, sheets, places) or any(np.linalg.norm(P - V(*at), axis=1).min() < long + 3 for at, long, *_ in v.wounds)
    def centred(v, paint):
        def skin(c): own = c.P; c.P = own - V(0, v.off, 0); c.x, c.y, c.z = c.P.T; paint(c); c.P = own
        return skin


# ---------------------------------------------------------------- shapes
def halves(sheets):
    """A round body cut along its widest line, so that its belly gets fewer points of the picture. Its light stays round."""
    first, *ends = sheets; cols = int((np.diff(first.flat[:, 0]) != 0).argmax()) + 1; at, n = (q.reshape(-1, cols, 3) for q in (first.at, first.normal)); h = cols // 2
    return [grid(at[:, :h + 1], n[:, :h + 1]), grid(at[:, h:], n[:, h:])] + ends

FINE, COARSE = (3, 7, 13, 17), (2, 4, 8, 10)          # which columns of `squared` are edges
def squared(wide, up, down, out, high, fine=True):
    """A cross-section as `oval` gives it, in 20 columns, or 12: a slightly arched roof, sides and a belly that part at edges. out: how far the roof reaches to the sides, high: how far the sides go up, as shares."""
    lean = 1 - out; top, low = ([(1, 0), (1 - .1 * lean, .35 * high), (1 - .4 * lean, .72 * high), (out, high), (out * .5, high + .75 * (1 - high)), (0, 1)], [(1, -.34), (.97, -.66), (.8, -.9), (.42, -1)]) if fine else ([(1, 0), (1 - .25 * lean, .55 * high), (out, high), (0, 1)], [(1, -.5), (.8, -.9)])
    q = np.array(top + [(-y, z) for y, z in top[-2::-1]] + [(-y, z) for y, z in low] + [(0, -1.02)] + low[::-1]); return np.c_[q[:, 0] * wide, np.where(q[:, 1] > 0, up, down) * q[:, 1]]

HIPPED = (2, 3, 7, 8, 13, 17)
def hipped(wide, up, down, out, high, fine=True):
    """The same with slanted shoulders, as a hipped roof has them: a side that goes up to two fifths, from there a flat slope inwards to the edge of a long flat roof. Its edges are `HIPPED`."""
    q = squared(wide, up, down, out, high)
    for k, (y, z) in enumerate(((1, 0), (.985, .22), (.95, .42), (out, high), (out * .5, high + .7 * (1 - high)))): q[k] = y * wide, z * up; q[10 - k] = -y * wide, z * up
    return q

class Hull:
    """A body out of stations as `body` takes them. roof: [(x, how far out the roof reaches, how far up the sides go, how squared it is: 0 round, 1 flat sides and a roof with an edge)]; without it, the body is round. section, edges: `squared`, or `hipped`."""
    def __init__(h, stations, roof=None, rows=34, section=None, edges=FINE): h.k, h.roof, h.rows, h.cols, h.section, h.edges = np.array(sorted(stations), float), roof, rows, 20, section or squared, edges
    def rings(h, x):
        x = np.clip(np.atleast_1d(np.asarray(x, float)), h.k[0, 0], h.k[-1, 0]); R = between(h.roof, np.clip(x, *sorted(h.roof)[0][:1], *sorted(h.roof)[-1][:1])) if h.roof else np.zeros((len(x), 3)); out = []
        for X, (w, z, u, d, n, m), (o, hi, k) in zip(x, between(h.k, x), R): q = oval(w, u, d, n, m, h.cols); q = q + (h.section(w, u, d, o, hi) - q) * k if k else q; out.append(np.c_[np.full(h.cols, X), q + V(0, z)])
        return np.array(out)
    def sheets(h): r = h.rings(np.unique(np.r_[np.linspace(h.k[0, 0], h.k[-1, 0], h.rows), h.k[:, 0]])); return loft(r, h.edges) if h.roof else halves(loft(r))
    def place(h, x, col, out=.04):
        """A place on it. col: 0 the left side, 5 the middle of the roof, 10 the right side, 15 the belly. X ahead, Z off it."""
        p = lambda X, a: (lambda r: r[int(a) % 20] + (r[(int(a) + 1) % 20] - r[int(a) % 20]) * (a % 1))(h.rings(X)[0]); o = p(x, col); a, b = unit(p(x + .5, col) - p(x - .5, col)), p(x, col + .3) - p(x, col - .3); n = unit(np.cross(a, b)); return put(o + n * out, np.stack([a, np.cross(n, a), n], 1))
    def below(h, x, y, out=.05, rows=5, cols=7):
        """A piece of its underside, from x[0] to x[1] and y[0] to y[1], so far outside of it: a flap of a bay, a ramp."""
        Y = np.linspace(*y, cols); return np.array([np.c_[np.full(cols, r[0, 0]), Y, np.interp(Y, r[10:, 1].tolist() + [r[0, 1]], r[10:, 2].tolist() + [r[0, 2]]) - out] for r in h.rings(np.linspace(*x, rows))])

def engine(v, at, r, back, paint=None, cone=CONE, tip=1.8, both=False, ring=RUBBERY, pipes=1, slot=(.33, .3), tail=.1, edge=None, fine=.9, hoop=None):
    """An engine with a propeller that the game draws, a disc at `at`: a round cowl with an open mouth and a cone in it, cooling flaps behind it, then a housing with flat sides and edges that runs out to `back` (x, how much higher it ends), a dark slot in each side and exhaust pipes. slot: how far back it lies and how high up, as shares; edge: the colour of its rims; hoop: that of a narrow ring round the cone."""
    x, y, z = at; X, up = back; coat = v.painter(paint); M = put((0, y, z)); long = x - X; edge = BARE if edge is None else edge; f = lambda t, w, zz, u, d: (x - t, w * r, zz, u * r, d * r)
    def skin(c):
        coat(c); side = np.abs(c.LN[:, 1]) > .55; c.col = c.col * (1 - .35 * step(x - 3.4 - .4, x - 3.4, c.a))[:, None]; seams(c, [c.a - (x - long * .56)], wide=.13); panelled(c, c.a, c.c, (x - long * .72, x - long * .6), (-.5 * r, .55 * r), side, 1.06)
        c.lay(.45 * step(.2, .08, c.edge) * (c.LN[:, 2] > -.5), edge); a, b = c.a - (x - long * slot[0]), c.c - r * slot[1]; d = np.maximum(np.abs(a) - long * .085, np.abs(b) - r * .24); c.lay(side * step(.3, .2, d), edge); c.lay(side * step(.06, -.04, d), INSIDE_DARK * .7); c.bare = np.maximum(c.bare, side * step(.3, .2, d)); c.rough = np.where(side & (d < .1), .95, .85)
        if pipes: back_ = x - long * .5 - c.a; c.lay(side * step(-.3, .4, back_) * step(long * .42, .5, back_) * np.exp(-((c.c + r * .3 - back_ * .05) / (.3 + .05 * back_)) ** 2) * .8, SOOT)
    rows = np.array([np.c_[np.full(12, X_), squared(w, u, d, .7, .72, False) + V(0, zz)] for X_, w, zz, u, d in (f(3.1, .84, 0, .84, .84), f(3.5, .93, 0, .95, .98), f(long * .42, .97, up * .12, 1, 1.02), f(long * .68, .8, up * .4, .92, .84), f(long * .88, .36, up * .75, .6, .4), f(long, tail, up, .28, .16))]); v.add(loft(rows, COARSE), skin, both=both, at=M, fine=fine)
    def cowl(c): coat(c); q = (np.arctan2(c.b, c.c) * 9 / np.pi) % 1; c.lay(step(-1.45, -1.35, c.a), ring); gills = step(-2.25, -2.35, c.a); c.col = c.col * (1 - .6 * gills * np.exp(-(np.minimum(q, 1 - q) / .09) ** 2) + .12 * gills)[:, None]; c.col = c.col * (1 - .6 * np.exp(-((c.a + 2.3) / .11) ** 2))[:, None]; c.lay(.7 * step(-.84, -.78, c.a), edge)
    v.round([(-3.35, r * .8), (-3.3, r * 1.03), (-2.3, r), (-1.2, r * .95), (-.78, r * .84), (-.74, r * .76)], put(at), cowl, 14, w=0, both=both, fine=fine)
    def inside(c): q = np.hypot(c.b, c.c) / r; a = (np.arctan2(c.b, c.c) * 9 / (2 * np.pi)) % 1; c.lay(c.all, INSIDE_DARK); c.lay(band(.42, .68, q, .04) * band(.25, .75, a, .1) * (c.a < -1.5) * .8, STEEL * .7); c.bare = c.all; c.rough = .95 * c.all
    v.round([(-.74, r * .76), (-1.7, r * .72), (-1.7, 0)], put(at), inside, 14, w=0, both=both, fine=fine * .7)
    def round_(c): c.lay(c.all, cone); hoop is not None and c.lay(band(tip * .14, tip * .34, c.a, .03), hoop); c.col = c.col * (1 - .35 * step(-.5, -1.2, c.a))[:, None]; c.rough = c.all * .55
    v.round([(-1.7, r * .42), (.1, r * .44), (tip * .45, r * .36), (tip * .8, r * .19), (tip, 0)], put(at), round_, 12, w=0, both=both, fine=fine)
    for k in range(pipes):
        for s in (1, -1): t, h = long * (.5 + .12 * k), r * (-.3 - .34 * k); v.tube([(x - t + 1.5, s * r * .7, h), (x - t + .5, s * r * 1.06, h), (x - t - 1.5, s * r * 1.12, h + .05)], [.3, .34, .32], lambda c: (c.lay(c.all, rgb(108, 84, 64)), c.lay(step(x - t - .8, x - t - 1.3, c.a), CHAR)), 6, at=M, both=both, fine=.7)

def torn(y, deep, seed=1, teeth=3):
    """What a shell has torn out of the edge of a Wing, for its `bite`: from y[0] to y[1], so deep, with teeth unlike each other."""
    g = np.random.default_rng(seed); n = 2 * teeth + 1; at = np.linspace(*y, n + 2); at[1:-1] += g.uniform(-.3, .3, n) * (y[1] - y[0]) / (n + 2); t = np.linspace(-1, 1, n + 2)
    return list(zip(at, deep * (1 - t ** 2) ** .5 * np.r_[0, np.where(np.arange(n) % 2, g.uniform(.5, .75, n), g.uniform(.85, 1.1, n)), 0]))

def frayed(c, way, deep=1.9):
    """Along an edge where something has been torn off: soot that grows thin, and bent metal that shines only here and there, dimly. way: how far a point is from it."""
    k = way + 1.1 * (cloud(c.P, .8, 71, 2) - .5); sooty(c, CHAR * 1.2, .94 * step(deep, deep * .25, k)); c.lay(.5 * step(.26, .16, way) * step(.56, .62, cloud(c.P, .33, 72, 1)), TORN * .6); c.team = c.team * step(0, .3, k); c.bare = np.maximum(c.bare, step(1.2, 0, way))

def wings(v, stations, paint, left=(), right=(), other=None):
    """Both wings. left, right: what is gone from the trailing edge of each, and then each has a picture of its own; other: the paint of the right one, if it has its own."""
    if not (left or right or other): return v.add(Wing(stations).sheets, paint, both=True)
    for at, bite, coat in ((None, left, paint), (FLIP, right, other or paint)): w = Wing(stations, bite=bite); v.add(w.sheets, lambda c, w=w, coat=coat: (coat(c), frayed(c, w.torn(c))), at)

def stubs(v, stations, paint, ends, other=None):
    """What is left of both wings of a body that falls: the root of each, its front edge straight and whole, as thick as the wing was, cut off across. In the cut one sees its spars. ends: how long the left one and the right one are (None: nothing is left)."""
    for k, at, coat in ((ends[0], None, paint), (ends[1], FLIP, other or paint)):
        if k is None: continue
        s = np.array(stations, float); y = np.r_[s[s[:, 0] < k, 0], k]; s = np.stack([y] + [np.interp(y, s[:, 0], s[:, j]) for j in range(1, 5)], 1); deep = s[-1, 1] - s[-1, 2]; w = Wing(s, bite=[(k * .72, 0), (k * .8, deep * .16), (k * .88, deep * .12), (k, deep * .34)]); y, lead, trail, z, thick = w.s[-1]
        f = np.array(Wing.SHAPE); X = lead - f[:, 0] * (lead - trail); h = np.maximum(f[:, 1], .1) * thick / 2; ring = np.r_[np.c_[X, np.full(len(X), y), z + h], np.c_[X, np.full(len(X), y), z - h][::-1]]
        def skin(c, w=w, coat=coat): coat(c); frayed(c, np.minimum(w.torn(c), np.maximum(w.tip(c), 0)), 2.2)
        def cut(c, lead=lead, deep=lead - trail): t = (lead - c.x) / deep; c.lay(c.all, CHAR * .5); c.lay(np.max([step(.03, .015, np.abs(t - q)) for q in (.17, .5, .72)], 0) * .8, rgb(104, 108, 106)); c.lay(step(.13, .07, c.edge) * step(.5, .6, cloud(c.P, .5, 5, 1)) * .6, TORN * .6); c.bare = c.all
        v.add(w.sheets, skin, at); v.add([face(ring, V(0, 1., 0))], cut, at, fine=.8)

def hanging(v, w, y, drop, paint, back=.26, side=1):
    """A flap that hangs from its hinge, turned down by so many degrees. Say the same y, with `gone`, as what is missing from that wing."""
    q = lambda yy: [np.interp(yy, w.s[:, 0], w.s[:, k]) for k in range(1, 5)]; rows = []
    for yy in y: lead, trail, z, thick = q(yy); rows.append((yy, trail + (lead - trail) * back, trail, z, thick * .5))
    (x0, z0), (x1, z1) = ((r[1], r[3]) for r in rows); hinge = V(x0, y[0], z0); d = unit(V(x1, y[1], z1) - hinge); M = put(hinge, about(tuple(d), -drop)) @ put(-hinge); f = Wing(rows, Wing.FLAT)
    v.add(f.sheets, lambda c: (paint(c), plates(c, [f.root(c), f.tip(c)], .5, .2)), (FLIP if side < 0 else np.eye(4)) @ M)
def gone(w, y, back=.26): return [(y[0] - .05, 0)] + [(yy, back * (np.interp(yy, w.s[:, 0], w.s[:, 1]) - np.interp(yy, w.s[:, 0], w.s[:, 2]))) for yy in y] + [(y[1] + .05, 0)]

def flap(v, hull, x, y, outside, out=.05, thick=.3, within=None):
    """A flap that opens: its outside goes on with the body, and its inside is a floor of ribbed plates with yellow edges, seen once it is open."""
    low = hull.below(x, y, out); top = low + V(0, 0, thick); rim = lambda q: np.concatenate([q[:, 0], q[-1, 1:], q[-2::-1, -1], q[0, -2::-1]]); a, b = rim(low), rim(top)
    def floor(c): c.lay(c.all, rgb(92, 92, 84)); c.col = c.col * (1 - .3 * band(.25, .75, c.x / 1.1 % 1, .15))[:, None]; d = np.min([np.abs(c.x - x[0]), np.abs(c.x - x[1]), np.abs(c.y - y[0]), np.abs(c.y - y[1])], 0); c.lay(step(.62, .5, d), rgb(206, 166, 52)); c.lay(step(.16, .1, d), DARK)
    v.add(soft(low), outside, fine=.9, under=.9); inside = soft(top)[0]; up = inside.normal * np.sign(inside.normal[:, 2].sum()); v.add([Sheet(inside.at, up, inside.flat, inside.tri, inside.edge)], within or floor); v.add(soft(np.stack([a, b])), DARK * 1.4, fine=.4)

def bay(c, x, y):
    """What one sees where such a flap has opened: a dark hold with ribs, painted on the body."""
    on = band(*x, c.x, .05) * band(*y, c.y, .05) * step(-.15, -.25, c.N[:, 2]); c.lay(on, INSIDE_DARK * .8); c.lay(on * band(.0, .3, c.x / 1.9 % 1, .06) * .8, rgb(64, 64, 58)); c.bare = np.maximum(c.bare, on)


# ---------------------------------------------------------------- paint
def bars(c, on, ways, glass=SKY, deep=DEPTH, bar=None, wide=.13, low=0., high=1., gleam=.55, unlike=.3):
    """Glass with bars, on a part of a body, each pane as much lighter or darker than the next as `unlike` says. on: a soft mask, 1 where the glass is; ways: where one of these is 0 there is a bar, in the paint that lies below."""
    under = c.col.copy() if bar is None else np.broadcast_to(bar, c.col.shape); t = step(low, high, c.z); col = mix(np.broadcast_to(deep, c.col.shape), glass, .2 + .62 * t ** 1.3)
    g = np.exp(-((c.N[:, 1] - .38) / .16) ** 2) * step(.1, .5, c.N[:, 2]); col = mix(col, mix(glass, WHITE, .7), gleam * g); one = sum((d > 0) * 2. ** i for i, d in enumerate(ways)); col = col * (1 + unlike * (2 * (np.sin(one * 12.9898 + 3) * 43758.5453 % 1) - 1))[:, None]; k = np.max([step(wide + .05, wide - .05, np.abs(d)) for d in ways] + [0 * c.x], 0)
    c.lay(on, col); c.rough = np.where(on > .5, .2 + .55 * k, c.rough); c.lay(on * k, under); c.bare = np.maximum(c.bare, on)

def seams(c, ways, along=None, deep=.55, wide=.13, lit=.2, gap=1.4):
    """Joints between plates, where one of these ways is 0: a dark line and beside it the pale lip of the next plate. One counts them from where one plays, since such an aircraft is as long as a third of the screen. along: a way along each of them, for its rivets."""
    for i, d in enumerate(ways):
        k = 1 - deep * np.exp(-(d / wide) ** 2) + lit * np.exp(-((d - 2.3 * wide) / wide) ** 2)
        if along is not None: t = (along[i] / gap % 1 - .5) * gap; k = k - .3 * np.exp(-((np.abs(d) - .62) / .14) ** 2 - (t / .14) ** 2)
        c.col = c.col * k[:, None]

def caps(c, a, b, places, r=.42):
    """Round lids of tanks, painted. a, b: two ways over the plate."""
    for x, y in places: q = np.hypot(a - x, b - y); c.col = c.col * (1 - .5 * np.exp(-((q - r) / .1) ** 2) - .15 * step(r, r - .1, q))[:, None]

def tones(c, cells, much=.1, seed=1, on=1.):
    """Plates that were not all painted on one day: each cell a little lighter or darker than the next. cells: whole numbers, such as `np.digitize(c.x, [..])`, one list for each way."""
    k = sum((np.asarray(q, float) + 1) * m for q, m in zip(cells, (12.9898, 78.233, 37.719))) + seed * 4.137; c.col = c.col * (1 + much * (2 * (np.sin(k) * 43758.5453 % 1) - 1) * on)[:, None]

def panelled(c, a, b, x, y, on=1., tone=.94, lip=.34, deep=.55, wide=.13):
    """A door, a hatch or a large plate that stands off a little, painted: a dark joint all round it, inside of that a pale lip above and ahead and a dark one below and behind, and a tone of its own. a, b: two ways over the surface (ahead or outwards, and upwards or ahead); x, y: from where to where along each. Few, large and unlike each other: one reads the form of a body by them."""
    p, q = np.abs(a - sum(x) / 2) - (x[1] - x[0]) / 2, np.abs(b - sum(y) / 2) - (y[1] - y[0]) / 2; d = np.maximum(p, q); rim = np.exp(-((d + 2.5 * wide) / (1.15 * wide)) ** 2); lit = np.where(q > p, np.sign(b - sum(y) / 2), .6 * np.sign(a - sum(x) / 2))
    c.col = c.col * ((1 + (tone - 1) * step(.05, -.05, d) * on) * (1 - deep * on * np.exp(-(d / wide) ** 2)) * (1 + on * rim * np.where(lit > 0, lip * lit, .5 * lit)))[:, None]

def screens(c, a, b, panes, rim, on=1., wide=.24, glints=(0,), deep=rgb(13, 16, 19)):
    """The large slanted panes of a cockpit, with straight sides, nearly black, each in a thin pale frame, so that it looks at one. a, b: two ways over the surface; panes: four corners each; glints: in which of them, by their number, the sky shines along one slanted line."""
    for i, q in enumerate(panes):
        d = within(a, b, q); low, high = min(p[1] for p in q), max(p[1] for p in q); left, right = min(p[0] for p in q), max(p[0] for p in q); t, u = np.clip((b - low) / (high - low), 0, 1), (a - left) / (right - left)
        c.lay(on * step(wide + .05, wide - .05, d), rim); inner = on * step(.05, -.05, d); c.lay(inner, mix(np.broadcast_to(deep, c.col.shape), rgb(44, 54, 62), .8 * t ** 2)); c.rough = np.where(inner > .5, .35, c.rough); c.bare = np.maximum(c.bare, on * step(wide, 0, d))
        if i in glints: c.lay(inner * .75 * np.exp(-((u - .72 + .42 * t) / .11) ** 2), rgb(176, 190, 198))

def aerial(v, x, z, high=1.1, long=1.6, y=0., paint=None): v.hull([(x, z - .3), (x - long * .35, z + high), (x - long * .75, z + high), (x - long, z - .3)], (y - .11, y + .11), paint, w=.03, fine=.6)

def streak(c, y, x, long, wide, k=.5, seed=4):
    """Smoke that an engine has laid over the wing behind it: from x backwards, wider and thinner."""
    t = (x - c.a) / long; w = wide * (.7 + .6 * np.clip(t, 0, 1)); on = np.exp(-((c.b - y) / w) ** 2) * step(-.05, .12, t) * step(1.15, .35, t) * (.55 + .9 * cloud(c.P * V(.16, .9, 1), .6, seed, 2)) * (1 - c.team)
    new = mix(c.col, SOOT * 1.15, np.clip(k * on, 0, .92)); c.col = np.where((new.sum(1) < c.col.sum(1))[:, None], new, c.col)

def winged(w, main, flap, cuts, ribs=(), boot=None, boots=.6, more=None, back=.26, deep=.6, much=.13, dim=.8, joint=.15, tipped=None, rear=(.35, .25), rivets=True):
    """The paint of a wing: a strip along its front edge, flaps of a colour of their own (cuts: y where one ends and the next begins), joints between its plates (ribs: y). joint: how wide the one before the flaps is; tipped: y of a dark line across the tip; rear: how wide and how dark the rear edge is."""
    def paint(c):
        main(c); q = w.chord(c); long = np.maximum(w.lead(c) + w.trail(c), .1); top = c.LN[:, 2] > 0
        c.lay(band(min(cuts), max(cuts), c.b, .05) * step(1 - back - .005, 1 - back + .005, q) * (1 if top.any() else .6), flap)
        tones(c, [np.digitize(c.b, ribs), np.digitize(q, [.2, 1 - back])], much, len(ribs)); seams(c, [np.where(q < 1 - back, c.b - y, 9) for y in ribs] + [(.2 - q) * long, (1 - back - .02 - q) * long] + [np.where(q > 1 - back, c.b - y, 9) for y in cuts], [c.a] * len(ribs) + [c.b, c.b] + [9 * c.all] * len(cuts) if rivets else None); hinge = (q - 1 + back) * long; c.col = c.col * (1 - min(.8, deep * .7 * (joint / .15) ** .35) * band(min(cuts), max(cuts), c.b, .02) * np.exp(-(hinge / joint) ** (2 if joint < .2 else 4)))[:, None]
        if joint > .2: c.col = c.col * (1 + .3 * band(min(cuts), max(cuts), c.b, .02) * np.exp(-((hinge - 1.75 * joint) / .16) ** 2))[:, None]
        if boot is not None: edged(c, w.lead(c), boots, boot)
        c.col = c.col * dim          # in a real match our wings are as dark as people know them only so: the sheet of check.ts has another light
        if more: more(c, q)
        if tipped: c.col = c.col * (1 - .72 * np.exp(-((c.b - tipped) / .28) ** 4) + .25 * np.exp(-((c.b - tipped - .62) / .17) ** 2))[:, None]
        c.col = c.col * (1 - rear[1] * np.exp(-(w.trail(c) / rear[0]) ** 2))[:, None]
    return paint

# ---------------------------------------------------------------- signs: all of them nobody's real ones, and no writing
def rubbed(c, seed=1, much=.5): """How much is left of old paint, for a mask."""; return 1 - much * step(.5, .68, cloud(c.P * V(.5, 1, 1), .9, seed, 2))

def sign(c, x, y, r, colour=CREAM, ground=None, k=.9):
    """A star on a wing, its point ahead, on a round field if it has one."""
    a, b = c.a - x, c.b - y
    if ground is not None: c.lay(step(r * 1.22, r * 1.14, np.hypot(a, b)) * k, ground)
    c.lay(step(.08, -.08, star(b, a, r)) * k, colour)

def shielded_star(c, up, side, r, colour=CREAM, k=.92):
    """America's, as its ships and its aircraft have it, in one colour: the rim of a shield, in it a star over a short bar. Between wings the star would be an air force's. up, side: units from its middle (arrays); r: half as high as it is."""
    d = shield(side, up, 1.86 * r, 2 * r); d = np.minimum(np.abs(d + .11 * r) - .11 * r, np.minimum(star(side, up - .26 * r, .5 * r), np.maximum(np.abs(side) - .32 * r, np.abs(up + .38 * r) - .085 * r))); c.lay(step(.07, -.07, d) * k * rubbed(c, 21, .35), colour)

def rhombs(u, v, r):
    """How far a place is from a filled rhomb with one thin line round it, half as wide again as high; inside it is below 0. r: half as wide as they are. China's buildings have the same (`rhombs` of buildings/china_parts.py)."""
    d = (np.abs(u) / 1.5 + np.abs(v) - r / 1.5) * .83; return np.minimum(np.abs(d + .065 * r) - .065 * r, d + .27 * r)

def cog(up, side, r, n=18):
    """How far a place is from a ring with teeth, r to their ends."""
    q = np.hypot(up, side); return np.maximum(.72 * r - q, q - r * (.9 + .1 * step(-.25, .25, np.cos(np.arctan2(up, side) * n))))

def crest(c, up, side, r, colour=CREAM, k=.92):
    """China's, as on its buildings: a filled rhomb in a thin line in a wheel with teeth, all pale. A star in a wreath is an army's."""
    d = np.minimum(cog(up, side, r), rhombs(side, up, .62 * r)); c.lay(step(.07, -.07, d) * k * rubbed(c, 23, .3), colour)

def seal(c, up, side, r, k=.9, bright=1.):
    """China's, on the wings of its bomber: a golden rhomb in a line on red in a golden wheel with teeth, worn. bright: more of it on an upright plate."""
    q = np.hypot(up, side); old = rubbed(c, 25, .55); c.lay(step(.66 * r + .06, .66 * r - .06, q) * k * old, RED * bright); c.lay(.5 * k * old * np.exp(-((q - .7 * r) / (.035 * r)) ** 2), GOLD * .6 * bright)
    c.lay(step(.07, -.07, cog(up, side, r)) * k * old, GOLD * bright); c.lay(step(.06, -.06, rhombs(side, up, .58 * r)) * k * old, GOLD * 1.06 * bright)

def claw(c, up, side, r, colour=CREAM, k=.9):
    """The GLA's, daubed with a broad brush that ran dry: three strokes of a claw from one root. No writing."""
    d = np.full(len(up), 9.)
    for lean, long, wide in ((-.6, 1.2, .2), (.04, 1.5, .23), (.66, 1.15, .19)): t = (up + .75 * r) / r; m = side / r - lean * np.abs(t) ** 1.3 * .8 - .08 * np.sin(3 * t); d = np.minimum(d, np.maximum(np.abs(m) - wide * np.sqrt(np.clip(1.06 - (2 * t / long - .75) ** 2 * .7, .01, 1)), np.maximum(-t, t - long)) * r)
    dry = step(.3, .5, cloud(np.stack([side * 2.6, up * .35, 0 * up], 1), .9, 27, 2) + .25 * step(.5, -.4, up / r)); c.lay(step(.08, -.08, d) * k * (.25 + .75 * dry), colour)

def within(x, y, corners):
    """How far a place is from a figure with straight sides. Inside it is below 0."""
    q = np.array(corners, float); d, turns = np.full(len(x), 9e9), np.ones(len(x))
    for (a, b), (e, f) in zip(q, np.roll(q, -1, 0)):
        t = np.clip(((x - a) * (e - a) + (y - b) * (f - b)) / ((e - a) ** 2 + (f - b) ** 2), 0, 1); d = np.minimum(d, np.hypot(x - a - t * (e - a), y - b - t * (f - b)))
        if b != f: turns = turns * np.where(((b > y) != (f > y)) & (x < (e - a) * (y - b) / (f - b) + a), -1, 1)
    return d * turns

BOLT = (.16, 1), (-.52, -.1), (-.06, -.1), (-.3, -1), (.52, .18), (.06, .18), (.42, 1)          # America's second sign, China's second one: by these one wing differs from the other, where the game's wear a number
def bolt(c, up, side, r, colour=CREAM, k=.9): c.lay(step(.07, -.07, within(side, up, [(x * r, y * r) for x, y in BOLT])) * k * rubbed(c, 29, .35), colour)
def flight(c, up, side, r, colour=CREAM, k=.9):
    """Three arrowheads that fly beside and behind each other."""
    d = np.min([within(side - x * r, up - y * r, [(0, .54 * r), (-.36 * r, -.42 * r), (0, -.2 * r), (.36 * r, -.42 * r)]) for x, y in ((-.74, .56), (.02, 0), (.78, -.56))], 0); c.lay(step(.07, -.07, d) * k * rubbed(c, 29, .35), colour)


# ---------------------------------------------------------------- wear
def mended(c, x, y, colour, turn=0., k=.75, seed=1, every=1.15):
    """A sheet riveted over a hole, askew and with no two sides alike, its paint dulled, with rust that runs back from it. x, y: from where to where on a wing or a roof, before it is turned."""
    g = np.random.default_rng(seed); A, B = c.a - sum(x) / 2, c.b - sum(y) / 2; t = np.radians(turn); u, v = A * np.cos(t) + B * np.sin(t), B * np.cos(t) - A * np.sin(t); hx, hy = (x[1] - x[0]) / 2, (y[1] - y[0]) / 2; e = g.uniform(-.22, .22, 4)
    p, q = np.abs(u) - hx * (1 + np.where(u > 0, e[0], e[1]) * v / hy), np.abs(v) - hy * (1 + np.where(v > 0, e[2], e[3]) * u / hx); d = np.maximum(p, q); way = np.where(p > q, v, u); dirt = cloud(c.P * V(.22, 1.1, 1), .7, seed + 40, 3)
    c.col = c.col * (1 - .3 * step(.9, .1, d) * step(-.1, .1, d) * step(.4, .6, dirt))[:, None]; c.lay(step(.05, -.05, d) * k, mix(np.broadcast_to(colour, c.col.shape), c.col, .25)); c.col = c.col * (1 - .5 * np.exp(-(d / .12) ** 2) + .26 * np.exp(-((d + .28) / .1) ** 2) * (A + B > 0))[:, None]
    c.col = c.col * (1 - .5 * np.exp(-((d + .5) / .15) ** 2 - ((way / every % 1 - .5) * every / .16) ** 2))[:, None]; c.lay(.55 * step(-.1, .1, -u - hx * .8) * np.exp(-np.maximum(-u - hx, 0) / 2.2) * step(.05, -.3, np.abs(v) - hy) * step(.42, .62, cloud(c.P * V(.15, 1.6, 1), .9, seed + 50, 2)), STAIN * .8)

def grimed(c, much=.5, seed=61, bare=.5):
    """Dirt that the wind has drawn over all of it, over patches too, and paint worn through to bare metal in flakes, most along edges."""
    on = 1 - .55 * c.team; streaks = cloud(c.P * V(.13, 1.1, .8), .55, seed, 3); c.col = c.col * (1 - much * on * step(.42, .66, streaks))[:, None]; c.lay(.45 * much * on * step(.5, .68, cloud(c.P * V(.4, 1, .6), .5, seed + 3, 3)), STAIN * .75)
    flake = cloud(c.P * V(.6, 1, 1), 1.3, seed + 6, 3) + .09 * np.exp(-(c.edge / .5) ** 2); c.lay(bare * on * step(.70, .74, flake), rgb(188, 180, 158)); c.col = c.col * (1 - .3 * bare * on * band(.67, .7, flake, .02))[:, None]

def rent(u, v, long, wide, seed, forks=2):
    """How far a place is from a tear in sheet metal, below 0 inside: long, pointed at both ends, bent and of unequal width, with shorter ones that fork off it. u, v: along it and across it, from its middle."""
    g = np.random.default_rng(seed); at = np.linspace(-1, 1, 9); bend = g.uniform(-.75, .75, 9) * wide; fat = g.uniform(.4, 1.05, 9) * np.sqrt(np.clip(1 - at ** 2, 0, 1)) * wide; t = u / long; s = np.interp(t, at, bend); d = np.where(np.abs(t) < 1, np.abs(v - s) - np.interp(t, at, fat), np.hypot((np.abs(t) - 1) * long, v - s))
    for i in range(forks):
        side = (-1) ** (i + seed); t0 = g.uniform(-.7, .6); lean = np.radians(g.uniform(14, 34)); w = V(-1. if g.random() < .7 else 1., side * np.tan(lean)); w = w / np.linalg.norm(w); far = long * g.uniform(.4, .7); p, r = (u - t0 * long) * w[0] + (v - np.interp(t0, at, bend)) * w[1], np.abs((u - t0 * long) * w[1] - (v - np.interp(t0, at, bend)) * w[0]); d = np.minimum(d, np.where((p > 0) & (p < far), r - wide * .5 * (1 - p / far), 9.))
    return d

def gash(c, wounds, brown=.25):
    """Skin torn open by a shell: a long black tear with forks (`rent`), a little broken grey metal in it, its edge going over into soot that the wind draws back. Only on a quarter of its rim bent metal shines, dimly: a pale rim all round was the first thing one saw of a hit aircraft. wounds: (place, half its length, half its width, which way it runs, 's' on an upright side or 't' on what looks up, a number for its form). Few, long, and no two alike. brown: how scorched its edge is."""
    for at, long, wide, way, face_, seed in wounds:
        q = c.P - V(*at); n = V(0, 1., 0) if face_ == 's' else V(0, 0, 1.); w = unit(V(*way) * (1 - n)); a = np.cross(n, w); u, v = q @ w, q @ a; near = np.abs(q @ n) < 3.2
        if not (near & (np.hypot(u / long, v / wide) < 6)).any(): continue
        jag = 1.5 * min(wide, 1.3) * (cloud(c.P, .9, seed, 3) - .5); hit = lambda b: rent(u + b * w[0], v + b * a[0], long, wide, seed, 1 + seed % 3) + jag; d = hit(0.); on = near * (1 - .85 * getattr(c, 'spared', 0)); drawn = cloud(c.P * V(.2, 1.3, 1.1), .6, seed + 7, 3)
        if brown > .3: c.lay(on * (1 - c.team) * brown * step(3.4, .2, d + 5 * (cloud(c.P * V(.7, 1, 1), .4, seed + 21, 2) - .5)), SCORCHED)
        soot = np.max([step(.75 + .1 * b, -.3, hit(b) + 2 * (drawn - .5)) * (1 - b / 9) for b in (0., 1.6, 3.4, 5.4, 7.6)], 0); sooty(c, CHAR * 1.4, on * .9 * soot * (1 - .8 * c.team)); c.rough = np.where(soot * near > .4, .96, c.rough)
        c.lay(on * .45 * band(.0, .3, d, .07) * step(.61, .66, cloud(c.P, .42, seed + 9, 1)) * (1 - .5 * c.team), TORN * .78)
        hole = on * step(.08, -.06, d); c.team = c.team * (1 - hole); c.lay(hole, CHAR * .28); lit = step(.35, .65, cloud(c.P, .8, seed + 15, 2)); c.lay(hole * step(.55, .61, cloud(c.P * V(1, 1, 1.3), .7, seed + 13, 2)) * .75, rgb(128, 137, 141) * (.3 + .6 * lit)[:, None]); c.lay(hole * .55 * np.exp(-(np.sin(u * 1.5 + seed) / .2) ** 2), rgb(74, 78, 80)); c.rough = np.where(hole > .3, .95, c.rough); c.bare = np.maximum(c.bare, hole)

def strafed(c, a, b, count, seed=1, r=.42, face_='t'):
    """A row of holes that a gun has left, from a to b, small, unlike and not quite in line, each with a short trail of soot."""
    g = np.random.default_rng(seed); k = V(1, 1, .15) if face_ == 't' else V(1, .15, 1)
    for t in np.linspace(0, 1, count) + g.uniform(-.3, .3, count) / count:
        o = V(*a) + (V(*b) - V(*a)) * t + g.uniform(-.7, .7, 3) * k; q = (c.P - o) * k; far = np.linalg.norm(q, axis=1); R = r * g.uniform(.7, 1.3); back = np.clip(-q[:, 0], 0, None); on = 1 - .8 * getattr(c, 'spared', 0)
        sooty(c, CHAR * 1.6, on * .75 * (1 - .7 * c.team) * np.exp(-(np.hypot(np.where(q[:, 0] > 0, q[:, 0], back * .3), np.linalg.norm(q[:, 1:], axis=1)) / (R * 1.9)) ** 2)); c.lay(on * step(R + .06, R - .06, far), CHAR * .35)
TORN, SCORCHED = rgb(216, 226, 230), rgb(84, 52, 30)
