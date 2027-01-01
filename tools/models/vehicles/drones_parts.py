# What America's drones have in common: a small machine with a small picture, a body that can be bent, a ball with a light eye, rotors, and paint. And the one airframe that the scout and the spy drone share.
from vehicles import kit
from vehicles.kit import *
from vehicles.crusader_parts import CHAR, NAKED, Tank, badge, hinged, panel, sooty, worn          # badge, hinged and panel for the drones themselves

SAND, PALE, TAN = rgb(214, 204, 182), rgb(238, 231, 214), rgb(176, 162, 134)             # of those in the air
GUN, GREY, WHITE = rgb(60, 60, 57), rgb(150, 150, 146), rgb(232, 228, 216)
BROWNED = rgb(104, 76, 48); EYE, FLAME = V(1.15, 2.9, 3.2), V(3.2, 3.3, 3.4)           # so light that no shade dims them
kit.SIZE = 512; kit.Sky.SCALE = 18.          # they are a third as large as a tank: a quarter of the picture is enough, and their shade is looked at twice as finely


class Drone(Tank):
    """burnt: in place of the `fires` of a `Tank`, for a thing of this size: (x, y, z, radius, size of the hole that a shell has torn there, or 0). turning: {part: (a place on its axis, the axis)}, parts that the game turns all the way round: no face of theirs is thrown away as hidden. patchy: how ragged a fire is: at 3 a pale machine shows through it everywhere. smoky: how much it darkens what it has not burnt."""
    def __init__(v, coat, dusty=0., **k): super().__init__(coat, **k); v.turning, v.burnt, v.patchy, v.smoky, v.same = {}, [], 1.5, .35, []; v.look.update(dusty=dusty, deep=.34, side=.5, rim=.14)
    def on(v, part, turns=False, lean=None, about=None):
        super().on(part, turns, lean)
        if about: v.turning[part] = about
    def add(v, sheets, paint=None, at=None, both=False, fine=1.):
        coat = v.painter(paint)
        def small(c): coat(c); burns(c, v.burnt, v.patchy, v.smoky)
        super().add(sheets, small if v.burnt else coat, at, both, fine)

def burns(c, fires, patchy=1.5, smoky=.35):
    """Where it has burnt: one soft black place for each fire, drawn up and back by the smoke, with a narrow brown edge; what stands out in it is rubbed to bare metal. The army's colour and what is `spared` stay clean."""
    on = (1 - c.team) * (1 - getattr(c, 'spared', 0)); n = cloud(c.P * V(.8, .8, .5), .8, 61, 3) - .5
    k = np.max([1 - np.sqrt(((c.x - x) * np.where(c.x < x, .7, 1)) ** 2 + (c.y - y) ** 2 + ((c.z - z) * np.where(c.z > z, .7, 1)) ** 2) / r for x, y, z, r, _ in fires], 0) + patchy * n
    c.col = c.col * (1 - smoky * on * step(-.5, .1, k))[:, None]; c.lay(.7 * on * band(-.06, .12, k, .06), BROWNED); sooty(c, mix(np.broadcast_to(CHAR * 1.7, c.col.shape), SOOT * 1.5, step(.42, .66, cloud(c.P, 1.3, 63, 2))), .94 * on * step(.02, .34, k)); c.lay(.55 * on * step(.05, .2, k) * np.exp(-(c.edge / .07) ** 2) * step(.45, .6, cloud(c.P, 1.1, 64, 2)), NAKED * .8)
    for x, y, z, _, hole in fires:
        if hole: d = np.linalg.norm(c.P - V(x, y, z), axis=1) / hole * (1 + 1.1 * (cloud(c.P, 1.6, 9, 2) - .5)); c.lay(band(.84, 1.1, d, .08) * step(-.3, .5, c.z - z) * on, NAKED * .75); c.lay(step(.88, .76, d) * on, CHAR * .4)

def torn(c, on, across, up, r, seed=0, smoke=.9, lip=.3, bright=.85):
    """What a shell has torn into an upright plate, painted: a black hole longer than wide with a ragged edge, bare bright metal on the lip that the light falls on, clean paint beside it, and soot drawn upwards out of it. on: the plate. across, up: how far from the middle of the hole. smoke: how black it is above. lip: how far up its edge is bright, and bright: how much."""
    a = np.arctan2(up, across); q = np.hypot(across, up * .8) / r / (1 + .2 * np.sin(3 * a + 1 + seed) + .15 * np.sin(5 * a + 2 * seed) + .12 * np.sin(8 * a + .7)); side = np.abs(across + .15 * up) / r
    sooty(c, CHAR * 1.6, smoke * on * step(1, .45, side + .5 * (cloud(c.P, 1.4, 64 + seed, 2) - .5)) * step(3.4, .8, up / r) * step(-.1, .3, up / r)); c.lay(on * band(.95, 1.16, q, .05) * step(lip, lip - .7, up / r), NAKED * bright); c.lay(on * band(.95, 1.16, q, .05) * step(lip - .5, lip + .1, up / r), GUN * .5); c.lay(on * step(1.02, .94, q), CHAR * .35); c.bare = np.maximum(c.bare, on * step(1.3, 1.2, q))

seen = kit.drop_hidden
def drop_hidden(v, sky):
    """What turns is looked at in twelve positions."""
    at = [(p, p.places) for p in v.pieces if p.part in v.turning]
    for p, M in at: o, axis = v.turning[p.part]; p.places = [put(o) @ put(turn=about(axis, 30 * i)) @ put(-V(*o)) @ m for i in range(12) for m in M]
    seen(v, sky)
    for p, M in at: p.places = M
kit.drop_hidden = drop_hidden

lay_out = kit.pack
def pack(v, top):
    """Pieces that are alike, such as four tyres (`v.same`: lists of their sheets), have one place in the picture, as the others do that stand in one list of places. That of the first one counts for its shade."""
    groups = [[sh for sh in alike if len(sh.tri)] for pieces in v.same for alike in zip(*pieces)]; groups = [g for g in groups if len(g) > 1]; twins = {sh for g in groups for sh in g[1:]}; whole, tri = v.pieces, [g[0].tri for g in groups]
    for g in groups: g[0].tri = np.concatenate([sh.tri for sh in g])
    v.pieces = [kit.Piece(p.part, p.turns, sheets, p.places, p.paint, p.fine) for p in whole for sheets in [[sh for sh in p.sheets if sh not in twins]] if sheets]; lay_out(v, top); v.pieces = whole
    for g, t in zip(groups, tri):
        g[0].tri = t
        for sh in g[1:]: sh.spot = g[0].spot
kit.pack = pack

round_all = kit.belt
def belt(wheels):
    """The way of a track with half as many corners in its bends: each of them would stand eight times in the file."""
    way = []
    for p in round_all(wheels): way += [p] if not way or math.dist(p, way[-1]) > .36 else []
    return np.array(way)
kit.belt = belt


# ---------------------------------------------------------------- shapes
def warped(sheets, f):
    """A body that is bent: f(places) -> places."""
    for sh in sheets:
        P, e = np.array(sh.at), .01; J = np.stack([(f(P + d) - f(P - d)) / (2 * e) for d in np.eye(3) * e], -1); sh.at, sh.normal = f(P), unit(np.einsum('nij,ni->nj', np.linalg.inv(J), sh.normal))
    return sheets

def loft(sections, loop=True):
    """A smooth closed body through outlines that lie one behind the other, each a list of places; its ends run into a point."""
    P = np.array(sections, float); return soft(np.concatenate([P[:1].mean(1, keepdims=True).repeat(P.shape[1], 1), P, P[-1:].mean(1, keepdims=True).repeat(P.shape[1], 1)]), loop)

def drum(plan, ends, w=.13):
    """A body along X whose outline (y, z) from before is round where it turns by less than 45 degrees and has an edge where it turns by more: a half round housing. ends: its x behind and ahead."""
    o = np.array(plan, float); on = unit(np.roll(o, -1, 0) - o); n = np.c_[on[:, 1], -on[:, 0]] * np.sign(area(np.c_[np.zeros(len(o)), o])[0]); col, hard = [], []
    for i in range(len(o)):
        if n[i - 1] @ n[i] > .7: col.append((o[i], unit(n[i - 1] + n[i])))
        else: hard.append(len(col)); col += [(o[i] - on[i - 1] * w, n[i - 1]), (o[i] + on[i] * w, n[i])]
    col.append(col[0]); q, m = (np.array(k) for k in zip(*col)); X = lambda x, r: np.c_[np.full(len(r), x), r]; (a, b), side = ends, X(0, m); lid = [face(X(x, q - m * w)[:-1][::t], V(t, 0, 0)) for x, t in ((a, -1), (b, 1))]
    return [grid(np.array([X(a, q - m * w), X(a + w, q), X(b - w, q), X(b, q - m * w)]), np.array([np.full(side.shape, V(-1, 0, 0)), side, side, np.full(side.shape, V(1, 0, 0))]), ((0, 2), hard))] + lid

def wing(rows, up=(0, 0, 1)):
    """A wing or a fin, its upper and its lower side: rows of (the middle of its front edge, the middle of its back edge, how thick). up: across it. Both sides end in the back edge without a face there, which would be thinner than a point of the screen and glitter."""
    u = V(*up); net = lambda s: np.array([[a + (b - a) * k + u * t * h * s for k, h in ((0, 0), (.05, .3), (.2, .46), (.45, .5), (.75, .28), (1, .03))] for a, b, t in ((V(*a), V(*b), t) for a, b, t in rows)])
    return [grid(P, n * np.sign((n @ u).sum() * s)) for s in (1, -1) for P in [net(s)] for n in [men.normals(P, False)]]

def rotor(v, at, n, reach, chord, twist, paint=None, thick=.09, broken=()):
    """n blades about the X of `at`, from reach[0] to reach[1]; chord and twist at their root and at their tip. broken: of these only a stump is left."""
    for left, which in ((1, [i for i in range(n) if i not in broken]), (.45, list(broken))):
        if which: v.add(blade(reach, chord, twist, thick, left), paint, [at @ put(turn=about('x', 360 / n * i)) for i in which])
def blade(reach, chord, twist, thick, left=1.):
    rows = []
    for t in (0, .5 * left, .93 * left, left): w = (chord[0] + (chord[1] - chord[0]) * t) * (.6 if t == 1 else 1) / 2; a = math.radians(twist[0] + (twist[1] - twist[0]) * t); r = reach[0] + (reach[1] - reach[0]) * t; x, y = math.sin(a), math.cos(a); rows.append([(x * q + y * h, y * q - x * h, r) for q, h in ((w, 0), (w * .3, thick / 2), (-w * .5, thick / 2), (-w, 0), (-w * .5, -thick / 2), (w * .3, -thick / 2))])
    return loft(rows)

def eye(v, at, r, paint=None, light=EYE, wide=.44):
    """The ball with which it looks, X of `at` ahead: a pale housing, a black pane, and in that a light lens."""
    def skin(c):
        v.painter(paint)(c); q = np.hypot(c.b, c.c) / r; on = step(0, .05, c.a); c.lay(on * step(.74, .70, q), rgb(18, 22, 24)); c.lay(on * band(.72, .82, q, .02), DARK * 1.4); c.lay(on * step(wide + .04, wide - .04, q), light); c.lay(on * step(wide * .45, wide * .25, q), FLAME); c.bare = np.maximum(c.bare, on * step(.8, .74, q)); c.lies -= on
    a = np.radians(np.linspace(0, 180, 7)); v.add(lathe([(-math.cos(q) * r, math.sin(q) * r + 1e-4) for q in a], 12), skin, at, fine=1.5)

def window(c, x):
    """A small dark pane on top of a round head, at x: all that lies on the bright nose."""
    pane = step(1.15, .85, np.maximum(np.abs(c.a - x) / .15, np.abs(c.b) / .24)) * (c.LN[:, 2] > .1); c.lay(pane, rgb(30, 32, 33)); c.bare = np.maximum(c.bare, pane)


# ---------------------------------------------------------------- paint
def drone(base=SAND, light=PALE, dark=TAN, rub=.5, stain=.3):
    """Calm paint with large soft fields, edges rubbed pale."""
    under = coat(base, light, dark, .22)
    return lambda c: (under(c), worn(c, light, rub, stain, (.8, .8, 1), fade=.3))
def seam(c, *ways, wide=.05, deep=.5):
    """A joint between plates, where one of these ways is 0."""
    for d in ways: c.col = c.col * (1 - deep * np.exp(-(d / wide) ** 2))[:, None]


def wing_marks(c, tip, ink=DARK * .9, sign=False):
    """What is painted black on the upper side of a wing: a small square before its middle, and a line where its tip begins. sign: on the tip, in a black frame, a field cut across from corner to corner, black and white, a made up mark."""
    y = np.abs(c.b); up = c.LN[:, 2] > 0; square = lambda x, at, r: np.maximum(np.abs(c.a - x), np.abs(y - at)) - r; c.lay(up * step(.03, -.03, square(.16, 2.0, .15)), ink); c.lay(up * band(tip - .12, tip, y, .03), ink)
    if sign: d = square(.02, tip + .42, .27); c.lay(up * step(.03, -.03, d), ink); c.lay(up * step(-.07, -.11, d) * step(-.03, .03, c.a - .02 + y - tip - .42), WHITE)

# ---------------------------------------------------------------- the airframe of the scout and of the spy drone
def airframe(v, at=None, wings=None, body=None, bend=None, broken=(), torn=None, wide=None):
    """A slender body with a round head, long narrow wings, two fins that hang down behind, and a propeller that pushes. at: where it flies, a matrix. wings, body: paint over the coat, f(Canvas), by the places in its own space (a, b, c). bend: f(places), for one that has been hit. broken: blades of which a stump is left. torn: where the left wing ends. wide: the part of the game's to which the wings belong, if it is not its body."""
    M, paint = np.eye(4) if at is None else at, lambda more: (lambda c: (v.coat(c), more and more(c)))
    def put_on(sheets, skin, both=False, **k): v.add(warped([q for sh in sheets for q in ([sh, mirrored(sh)] if both else [sh])], bend or (lambda P: P)), skin, M, **k)
    v.on('CHASSIS'); ring = lambda x, wide, up, down, z, n=14: [(x, math.cos(t) * wide, z + math.sin(t) * (up if math.sin(t) > 0 else down)) for t in np.arange(n) * 2 * np.pi / n]
    def hull(c):
        v.coat(c); seam(c, c.a + 1.9, c.a - 1.75, np.where(c.LN[:, 2] > .5, np.abs(c.b) - .33, 9) + 9 * (np.abs(c.a + .1) > 1.7), wide=.045, deep=.28); body and body(c)
    put_on(loft([ring(*q) for q in ((-5.08, .3, .3, .3, 1.42), (-4.7, .36, .36, .36, 1.42), (-2.6, .37, .37, .38, 1.4), (-.6, .42, .42, .46, 1.36), (.9, .52, .5, .56, 1.34), (2, .66, .6, .62, 1.33), (2.9, .8, .68, .66, 1.33), (3.6, .76, .6, .62, 1.31), (4.15, .58, .45, .48, 1.28), (4.5, .3, .25, .25, 1.25))]), hull)
    put_on(loft([ring(*q, 10) for q in ((-1.1, .16, .12, .1, 1.72), (-.5, .33, .36, .1, 1.72), (.35, .36, .44, .1, 1.74), (1.05, .28, .26, .1, 1.78), (1.3, .2, .14, .06, 1.8))]), hull)          # the hump over its motor
    def skin(c):
        v.coat(c); y = np.abs(c.b); up = c.LN[:, 2] > 0; seam(c, np.where(up & (y > 2.2) & (y < 5.6), c.a + .32 - .012 * y, 9), np.where(up & (c.a < -.31 + .012 * y), np.minimum(np.abs(y - 2.2), np.abs(y - 5.6)), 9), np.where(up, y - 1.05, 9), wide=.045, deep=.26); wings and wings(c)
    v.on(wide or 'CHASSIS'); span = [((.68, 0, 1.3), (-.86, 0, 1.3), .3), ((.66, 1.2, 1.31), (-.8, 1.2, 1.31), .26), ((.52, 3.8, 1.36), (-.58, 3.8, 1.36), .18), ((.38, 6.2, 1.42), (-.34, 6.2, 1.42), .11), ((.26, 6.34, 1.42), (-.24, 6.34, 1.42), .05)]
    if torn: end = lambda y, k: tuple(np.array(span[2][k]) + (np.array(span[3][k]) - span[2][k]) * (y - 3.8) / 2.4); put_on(wing(span[:3] + [(end(torn, 0), end(torn - .9, 1), .14)]) + [mirrored(q) for q in wing(span)], skin)
    else: put_on(wing(span), skin, True)
    v.on('CHASSIS'); fin = unit(V(0, .55, 1)); put_on(wing([((-3.8, .1, 1.44), (-4.98, .1, 1.44), .16), ((-4.0, 1, .86), (-5.06, 1, .86), .13), ((-4.2, 1.78, .33), (-5.1, 1.78, .33), .09), ((-4.3, 1.86, .28), (-5.06, 1.86, .28), .04)], fin), lambda c: (v.coat(c), seam(c, c.a + 4.7, wide=.045, deep=.4)), True)
    hub = put((-5.1, 0, 1.42), about('z', 180)); v.on('PROPELLER', about=(tuple((M @ V(-5.1, 0, 1.42, 1))[:3]), M[:3, 0]))
    def blades(c): c.lay(c.all, WHITE * 1.05); c.lay(step(.9, .94, np.hypot(c.b, c.c)), GREY * .6); c.lies -= 1
    rotor(v, M @ hub @ put((.5, 0, 0)), 4, (.12, 1.08), (.42, .66), (34, 20), blades, .06, broken); v.round([(0, .29), (.42, .25), (.66, .15), (.78, 0)], M @ hub, GUN, 10, 0)
def mirrored(sh): return Sheet(sh.at * (1, -1, 1), sh.normal * (1, -1, 1), sh.flat + (0, np.ptp(sh.flat[:, 1]) + .3), sh.tri[:, ::-1], lambda q, e=sh.edge, w=np.ptp(sh.flat[:, 1]) + .3: e(q - (0, w)))


# ---------------------------------------------------------------- those on the ground
def tyres(v, parts, r, wide, hub=WHITE, cols=16, rows=32):
    """Fat round tyres, their tread as wide as they are and covered all over with small pale studs, and a pale dish, each a part of its own, all with one picture. parts: {the game's part: (x, y, z) or a matrix for one that stands askew}. rows: of studs, round it."""
    h = wide / 2; alike = []
    for name, at in parts.items():
        M = at if np.shape(at) == (4, 4) else put(at); left = M[1, 3] > 0; v.on(name); v.tyres += [(M[0, 3], M[1, 3], wide, r)] if left else []
        def skin(c):
            q, a = np.hypot(c.b, c.c), np.arctan2(c.c, c.b) / (2 * np.pi); c.lay(c.all, RUBBER * .95); tread = np.abs(c.LN[:, 0]) < .6; row = a * rows; odd = np.floor(row) % 2; gap = wide / 4.5
            stud = np.maximum(np.abs((c.a / gap + odd / 2) % 1 - .5) * gap, np.abs(row % 1 - .5) * 2 * np.pi * r / rows); c.lay(tread * step(.24, .18, stud), RUBBER * .55); c.lay(tread * step(.16, .08, stud), rgb(206, 200, 184) * .98)
            c.lay(step(r * .6, r * .57, q) * ~tread, hub * 1.25); dot = lambda R, n, size: step(size, size * .6, np.hypot(q - R, ((a * n) % 1 - .5) * 2 * np.pi * R / n)); c.lay(dot(r * .38, 5, r * .1) * ~tread, DARK)
            c.col = c.col * (1 - .5 * np.exp(-((q - r * .585) / .09) ** 2) - .3 * np.exp(-((q - r * .22) / .07) ** 2))[:, None]; c.lies -= 1
        v.round([(-h, 0), (-h, r * .97), (h - .14, r), (h, r * .93), (h - .06, r * .6), (h - .4, 0)], M @ put(turn=LEFT if left else about('z', -90)), skin, cols, 0, fine=1.25); alike.append(v.pieces[-1].sheets)
    v.same.append(alike)

def wheels(v, at, r, wide, paint, cols=9):
    """Small wheels in a track, with few faces: a dark tyre round a pale disc with a hub."""
    def skin(c): v.painter(paint)(c); q = np.hypot(c.b, c.c) / r; c.lay(step(.66, .7, q), RUBBER); c.lay(step(.3, .25, q), GUN); c.col = c.col * (1 - .5 * np.exp(-((q - .67) / .05) ** 2))[:, None]; c.lies -= 1
    v.round([(-.2, r), (wide / 2, r), (wide / 2 - .08, 0)], [put(p, LEFT) for p in at], skin, cols, 0, both=True)

def barred(h, v):
    """The strip of a track: nearly black, across each link a narrow bar in three pieces, no two alike, and on some of them a glint, so that one can count them and sees them run, and none of it is a stripe. Like `kit.links`."""
    y, x = np.meshgrid((np.arange(h) + .5) / h, (np.arange(kit.SIZE) + .5) / kit.SIZE * v.look['links'], indexing='ij'); k, out, side = np.floor(x).astype(int) % 4, y < kit.OUTSIDE[1], y < kit.BESIDE[1]; over = y / kit.OUTSIDE[1]
    cut = np.array([(.30, .68), (.36, .74), (.27, .62), (.33, .70)])[k]; piece = (over > cut[..., 0]).astype(int) + (over > cut[..., 1]); gap = np.min(np.abs(over[..., None] - cut), -1); tone = np.array([(.34, .62, .40), (.58, .30, .48), (.36, .52, .66), (.50, .38, .30)])[k, piece]
    bar = step(.46, .32, np.abs(x % 1 - .5) * 2) * np.where(out, step(.03, .07, gap), 1); glint = bar * step(.5, .2, np.abs(x % 1 - .40) * 9) * (tone > .45)
    return np.array(v.look['track'])[None, None] * np.where(out, .13 + tone * bar + .95 * glint, np.where(side, .18 + .5 * bar, .2 + .3 * bar))[..., None], np.where(out, .9 - .9 * bar, .5)
links, kit.STRIP = kit.links, 32
kit.links = lambda h, v: barred(h, v) if isinstance(v, Drone) else links(h, v)
