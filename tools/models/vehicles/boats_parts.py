# What swims: a hull bent round its stem and its stern, a rail round the deck, walls with portholes, doors and windows, guns in tubs, boats, rafts, bollards, anchors, and how a ship burns.
#
# X is ahead, Y to the left, Z up. A `Ship` is a `Building` of the houses' toolbox that swims: it has more than one picture when it is large, and its windows are lit by night. Its own middle line is y = 0 in every call, wherever the game's model has it (`mid`).
# Nobody paints foam on it: the water of the map goes up to where it wants.
from vehicles import kit as base
from vehicles.kit import *
from buildings import kit as house
from vehicles.crusader_parts import CHAR, CREAM, GLOWED, NAKED, STAIN, hinged, sooty, star

PALE, CREAM_, WALL, LOW = rgb(212, 211, 196), rgb(226, 222, 200), rgb(166, 166, 147), rgb(118, 117, 96)          # America's ships: what looks up, walls, and their foot
WINDOW, LAMPLIGHT, BADGE = rgb(24, 31, 36), rgb(255, 200, 118), rgb(62, 88, 120)
BEAM = rgb(74, 53, 36)          # a broken beam in a hole in wood
BENT = rgb(80, 76, 70)          # the lip of a hole in steel, where it is bent out and its paint is off: bare, but in the smoke of a fire
shorter = house.shorter


class Ship(house.Building):
    """The sea washes it, so little of the snow and sand of a map stays on it. coat: the paint of all that has none of its own. mid: y of its middle line in the game's model. pages: how many pictures of 1,024 points. look: what of the houses' `LOOK` is another here. burns: (x, y, z, radius, how long) where a fire has been, see `burnt`; say it before you build, since what stands on both sides gets a picture for each then. wounds: (x, y, z, radius) where a shell has gone in, see `torn`. smoke: how much of it has drawn over all the rest. below: one sees it from below too, and so its underside stays. charred: how much of it fire has blackened in large blotches, 0 to 1, see `charred`. hits: (x, y, z, how far they lie apart, how many), groups of small ones, see `peppered`. lip: the colour of a bent lip at a hole, None on wood, which bends none. Said before one builds:
    zone: where its back is broken, f(x) -> the matrix that moves all whose middle lies there; tilt: one more for what is built next, a house that leans. Paint does not know of either, so a row of windows leans with its wall."""
    def __init__(v, coat, mid=0., pages=1, hurt=False, below=False, **look): super().__init__(coat, 'damaged' if hurt else 'whole', pages=pages); v.without, v.mid, v.burns, v.wounds, v.smoke, v.below, v.made, v.lip = [], mid, [], [], 0., below, None, BENT; v.charred, v.hits, v.zone, v.tilt = 0., [], lambda x: np.eye(4), np.eye(4); v.look.update(dict(dusty=0., side=.84, deep=.52, reach=6., rim=.14, wide=.3), **look)
    def add(v, sheets, paint=None, at=None, both=False, fine=1., keep=False):
        """keep: no face of it is thrown away for being seen from below only, as on the side of a hull that leans in."""
        sheets = [new for sh in sheets for new in shorter(sh, 70.)]; coat = v.painter(paint); S = put((0, v.mid, 0)); places = [v.lean @ M for M in ([np.eye(4)] if at is None else [at] if np.shape(at) == (4, 4) else at)]; right = [FLIP @ M for M in places if both]; lean, v.lean = v.lean, np.eye(4)
        mean = np.r_[np.concatenate([sh.at for sh in sheets]).mean(0), 1]; stand = [[S @ v.zone((M @ mean)[0]) @ v.tilt for M in some] for some in (places, right)]
        def skin(c, Z):
            if not len(c.P): return
            own = c.P, c.N; c.P, c.N = (own[0] - Z[:3, 3]) @ Z[:3, :3], own[1] @ Z[:3, :3]; c.x, c.y, c.z = c.P.T; flat = np.abs(c.N[:, 2]) > .9; a = np.where(flat[:, None], V(1., 0, 0), unit(np.cross(V(0, 0, 1), c.N) + 1e-12)); c.t, c.s = (c.P * a).sum(1), np.where(flat, c.y, (c.P * np.cross(c.N, a)).sum(1)); c.wall = step(.75, .6, np.abs(c.N[:, 2])); c.roof = step(.8, .92, c.N[:, 2])
            coat(c); c.lies -= .7; smoked(c, v.smoke); charred(c, v.charred); burnt(c, v.burns); peppered(c, v.hits); torn(c, v.wounds, v.lip); c.P, c.N = own
        for some, Z in ([(places, stand[0]), (right, stand[1])] if v.burns or v.wounds else [(places + right, stand[0] + stand[1])]):
            if some: Vehicle.add(v, [Sheet(sh.at, sh.normal, sh.flat, sh.tri, sh.edge) for sh in sheets], lambda c, Z=Z[0]: skin(c, Z), [z @ M for z, M in zip(Z, some)], False, fine); v.pieces[-1].keep = keep or v.below
        v.lean = lean
    def box(v, *a, at=None, **k): super().box(*a, at=[at] if np.shape(at) == (4, 4) else at, **k)


# The file of a Ship is made by the houses' toolbox, which knows several pictures and windows that are lit. make.py asks for it here.
finish_, meshes_, write_ = base.finish, base.meshes, base.write
def finish(v, grey=False):
    if not isinstance(v, Ship): return finish_(v, grey)
    def drop_most(v, sky):
        kept = [(p, p.sheets, [sh.tri for sh in p.sheets]) for p in v.pieces if p.keep]; drop(v, sky); v.pieces = [p for p in v.pieces if not p.keep]
        for p, p.sheets, tri in kept: v.pieces.append(p); [setattr(sh, 'tri', t) for sh, t in zip(p.sheets, tri)]
    drop, base.drop_hidden = base.drop_hidden, drop_most; v.made = house.finish(v, grey); base.drop_hidden = drop; return v, None
def meshes(v):
    if getattr(v, 'made', None) is None: return meshes_(v)
    out = {}
    for parts, _ in v.made:
        for k, (at, normal, uv, tri) in parts.items(): old = out.get(k); out[k] = [at, normal, uv, tri] if old is None else [np.concatenate([old[0], at]), np.concatenate([old[1], normal]), np.concatenate([old[2], uv]), np.concatenate([old[3], tri + len(old[0])])]
    return out
def write(path, parts, v, facts, name, extras):
    if not isinstance(v, Ship): return write_(path, parts, v, facts, name, extras)
    webp = men.webp; men.webp = lambda a, quality: webp(a, quality - 10 * (v.charred > 0) - 4 * (v.charred > 1)); house.write(path, v, v.made, name, extras); men.webp = webp          # soot has more in it for the file than clean paint, and nobody sees the difference
base.finish, base.meshes, base.write = finish, meshes, write


# ---------------------------------------------------------------- the hull
def curve(keys, at):
    """A smooth way through (s, x, y, z ..), at each s: it never swings beyond its keys."""
    k = np.array(sorted(map(tuple, keys)), float); x, q = k[:, 0], k[:, 1:]; h = np.diff(x); d = np.diff(q, axis=0) / h[:, None]; m = np.zeros_like(q); a, b = d[:-1], d[1:]; w = (h[1:] / (h[1:] + h[:-1]))[:, None]
    if len(x) > 2: m[1:-1] = np.where(a * b > 0, a * b / np.where(a * b > 0, w * b + (1 - w) * a, 1), 0)
    m[0], m[-1] = d[0], d[-1]; at = np.asarray(at, float); i = np.clip(np.searchsorted(x, at, side='right') - 1, 0, len(h) - 1); H = h[i][:, None]; t = ((at - x[i]) / h[i])[:, None]
    return (1 + 2 * t) * (1 - t) ** 2 * q[i] + t * (1 - t) ** 2 * H * m[i] + t * t * (3 - 2 * t) * q[i + 1] + t * t * (t - 1) * H * m[i + 1]

def shell(ways, blunt=True):
    """The left side of a hull: a smooth skin through several ways of equally many points, from the waterline up to the rail, each from the stern to the stem. blunt: the stern is round and not an edge. Ways that end at the stem end on the middle line, or one looks in between both sides."""
    P = closed(ways); n = men.normals(P, False); n = n * np.where((n[..., 1] < 0).mean() > .5, -1, 1)
    if blunt: n[:, 0, 1] = 0; n = unit(n)
    return [grid(P, n)]

def closed(ways):
    """Ways along the left side, where those that come close to the middle line at the stem end on it."""
    P = np.array(ways, float); end = P[..., -1, 1]; P[..., -1, 1] = np.where(np.abs(end) < .5, 0, end); return P

def stem(v, ways, wide, out, paint, back=.7, head=0., **k):
    """The post where both sides meet, from the lowest of the ways up to the highest: `wide` on each side, `out` ahead of the skin, its head so far above the rail."""
    P = closed(ways)[:, -1]; P[-1, 2] += head; v.add(solid([[(x - back, -wide * 1.15, z), (x + out, -wide * .6, z), (x + out, wide * .6, z), (x - back, wide * 1.15, z)] for x, _, z in P], .1), paint, keep=True, **k)

def inwards(way, by):
    """A way along the left side, moved towards the middle line by so much, and never over it."""
    P = np.array(way, float); d = np.gradient(P[:, :2], axis=0); n = unit(np.c_[d[:, 1], -d[:, 0]]); n = n * np.where((n[:, 1] > 0).mean() > .5, -1, 1); q = P.copy(); q[:, :2] += n * np.reshape(by, (-1, 1)); q[:, 1] = np.maximum(q[:, 1], 0); return q

def lower(way, below, drop):
    """The same way `drop` further down on the side of the hull, which leads to `below`: where the hull leans out, the deck is narrower than its rail."""
    a, b = np.array(way, float), np.array(below, float); return a + (b - a) * (drop / np.maximum(a[:, 2:] - b[:, 2:], 1e-6))

def rail(way, wide, deep, below=None):
    """The top of a bulwark along a way, and its inner side down to the deck: two sheets. below: where the side of the hull leads to, see `lower`."""
    a = np.array(way, float); b = inwards(a, wide); c = b - V(0, 0, 1) * np.reshape(deep, (-1, 1)) if below is None else inwards(lower(a, below, deep), wide); up = np.broadcast_to(V(0, 0, 1.), a.shape); n = unit(b - a + 1e-9) * V(1, 1, 0); return [grid(np.array([a, b]), np.array([up, up])), grid(np.array([b, c]), np.array([unit(n), unit(n)]))]

def deck(way, drop, x, y=None, rows=2):
    """The deck between a way on the left and its mirror, `drop` below it, from x[0] to x[1]. y: only from y[0] to y[1]."""
    P = np.array(way, float); P = P[np.argsort(P[:, 0])]; at = np.unique(np.r_[x[0], P[(P[:, 0] > x[0]) & (P[:, 0] < x[1]), 0], x[1]]); w, z = np.interp(at, P[:, 0], P[:, 1]), np.interp(at, P[:, 0], P[:, 2]) - drop; lo, hi = (-w, w) if y is None else (np.clip(y[0], -w, w), np.clip(y[1], -w, w))
    net = np.stack([np.c_[at, lo + (hi - lo) * t, z] for t in np.linspace(0, 1, rows)], 1); return [grid(net, np.broadcast_to(V(0, 0, 1.), net.shape))]


# ---------------------------------------------------------------- paint
def navy(foot, high, roof=CREAM_, wall=WALL, low=LOW, plate=(7.5, 6.5), rust=.16):
    """Pale above, grey-green on the walls and darker towards their foot, which lies at the height `foot`; large soft fields, and plates that are a little unlike each other. high: over how many units the walls get paler."""
    def paint(c):
        c.lay(c.all, mix(mix(np.broadcast_to(low, c.col.shape), wall, step(0, 1, (c.z - foot) / high + .35)), roof, c.roof)); field = cloud(c.P * V(.6, .8, 1) * 6.5 / plate[1], .11, 9, 3); c.lay(c.roof * .75 * step(.42, .6, field), roof * .9); dark(c, .1, c.wall * step(.5, .68, field))
        c.col *= (1 + c.roof * .07 * (men.noise(np.floor(np.c_[c.x / plate[0], c.y / plate[1], c.z / 3]) + .5, 1.3, 4) - .5))[:, None]; c.lay(c.roof * .3 * step(.5, .68, cloud(c.P, .22, 41, 3)) * np.exp(-(c.edge / 1.6) ** 2), STAIN); rain(c, c.z.max() if len(c.z) else 0, k=rust)
    return paint
def dark(c, k, mask): c.col = c.col * (1 - k * np.clip(mask, 0, 1))[:, None]
def line(d, wide=.16): return np.exp(-(d / wide) ** 2)
def every(t, pitch, at=0.): return np.abs((t - at + pitch / 2) % pitch - pitch / 2)          # way to the next of many lines, `pitch` apart
def rain(c, top, colour=rgb(120, 92, 62), k=.3, long=5., seed=3, wide=.55):
    """Rust and dirt that runs down a wall from a height, in soft streaks."""
    q = cloud(np.c_[c.t * wide, c.z * .05, c.t * 0], 1, seed, 3); c.lay(k * step(.48, .7, q) * step(top - long, top, c.z + 2 * (q - .5)) * (c.z < top + .05) * c.wall, colour)
def scuttles(c, z, pitch, r=.42, rim=rgb(232, 230, 214), at=0., on=1., lit=.55, seed=5):
    """A row of round windows at a height: a pale ring, dark glass. lit: how many of them have a light behind them by night."""
    t = c.t - at; n = np.round(t / pitch); d = np.hypot(t - n * pitch, c.z - z); m = on * c.wall; near = d < r + .45
    _, which = np.unique(np.c_[np.round(c.N[:, :2] * 4), n], axis=0, return_inverse=True); which = which.ravel(); least = np.full(which.max() + 1, 9.); np.minimum.at(least, which[near], c.edge[near]); m = m * (least[which] > .3)          # none that an edge would cut
    c.lay(m * .55 * step(r + .42, r + .1, d), rim); k = m * step(r + .06, r - .06, d); c.lay(k, WINDOW * .7); c.glow += (k * (men.noise(np.c_[n, n * 0, n * 0] * 1. + .5, 1.37, seed) < lit))[:, None] * LAMPLIGHT * .9; c.rough = np.where(k > .5, .35, c.rough)
def door(c, t, z, wide=1.5, high=3., colour=None, on=1.):
    """A door of steel with round corners, two dogs and a dark joint, painted. z: its sill."""
    a, b = np.abs(c.t - t) - wide / 2, np.abs(c.z - z - high / 2) - high / 2; q = np.hypot(np.maximum(a + .35, 0), np.maximum(b + .35, 0)) - .35; m = on * c.wall
    if colour is not None: c.lay(m * step(.05, -.05, q), colour)
    dark(c, .55, m * line(q, .17)); dark(c, .4, m * step(.12, .05, np.abs(c.t - t - wide * .28)) * (b < -.5))
def windows(c, z, pitch, post=.32, on=1., at=0., lit=1., tint=WINDOW, frame=None):
    """A band of panes between two heights, with posts between them."""
    b = np.maximum(z[0] - c.z, c.z - z[1]); m = on * c.wall; d = every(c.t, pitch, at + pitch / 2) - post / 2; k = m * step(.04, -.06, b) * step(-.04, .06, d)
    if frame is not None: c.lay(m * step(.4, .3, b), frame)
    sky = step(z[0], z[1], c.z); c.lay(k, mix(tint * .8, tint * 2.6, .8 * sky ** 2)); c.glow += k[:, None] * LAMPLIGHT * lit; c.rough = np.where(k > .5, .25, c.rough)

def smoked(c, much):
    """Smoke that has drawn aft over all of it, in long soft clouds: darker, and no colour of its own."""
    if much: on = (1 - .75 * c.team) * (1 - .6 * getattr(c, 'spared', 0)); dark(c, .62 * much, on * step(.36, .6, cloud(c.P * V(.16, .8, .5), .13, 81, 3)) + .16 * on); c.glow *= 1 - .6 * much

def burnt(c, fires):
    """What a fire leaves on a ship: black at its heart and up the walls behind it, for the smoke rises and the wind takes it aft; brown where it ends. fires: (x, y, z, radius, how many times as long)."""
    for i, (x, y, z, r, long) in enumerate(fires):
        d = c.P - V(x, y, z); d[:, 1] *= 1.25; d[:, 2] = np.where(d[:, 2] > 0, d[:, 2] * .62, d[:, 2] * 1.5); d[:, 0] = np.where(d[:, 0] < 0, (d[:, 0] + .3 * np.maximum(d[:, 2], 0) * c.wall) / long, d[:, 0] * 1.3); far = np.linalg.norm(d, axis=1) / r
        if far.min() > 1.9: continue
        k = 1.12 - far + 1.25 * (cloud(c.P * V(.26, 1.2, .5) * (8 / r) ** .8, .36, 71 + i, 4) - .5) + .12 * np.exp(-(c.edge / .5) ** 2); on = 1 - .8 * c.team - getattr(c, 'spared', 0) * (1 - c.team)
        dark(c, .4, step(-.25, .3, k) * on); c.lay(np.clip(.38 * on, 0, 1) * band(.06, .3, k, .1) * step(.5, .64, cloud(c.P, .3, 72, 2)), GLOWED * .8); sooty(c, mix(np.broadcast_to(SOOT * 1.6, c.col.shape), CHAR, step(.35, .85, k)), np.clip(.95 * step(.14, .46, k) * on, 0, 1)); c.glow *= (1 - step(.1, .3, k))[:, None]; c.team = c.team * (1 - .3 * step(.3, .8, k))

def charred(c, much, seed=20):
    """Where fire has gone over all of it: large black blotches that run down the walls, brown at their edge, and between them paint as pale as before: so one sees from any height that it is nearly lost. Most of the army's colour stays."""
    if not much: return
    on = (1 - .9 * c.team) * (1 - .8 * getattr(c, 'spared', 0)); q = cloud(c.P * V(.62, 1, .6), .08, seed, 2) + .24 * (cloud(c.P * V(1, 1, .6), .33, seed + 1, 2) - .5); k = (q - .67 + .11 * much) / .08
    c.lay(.6 * on * band(-1.3, .2, k, .5) * step(.3, .6, cloud(c.P, .16, seed + 3, 2)), STAIN * .55); sooty(c, mix(np.broadcast_to(CHAR * 1.3, c.col.shape), SOOT * 1.5, step(.45, .7, cloud(c.P, .3, seed + 4, 2))), .95 * step(0, .8, k) * on); c.glow *= (1 - step(0, .5, k))[:, None]; c.bare = np.maximum(c.bare, .8 * step(0, .8, k))

def peppered(c, groups):
    """Groups of small hits, no two alike: a black hole in a dent, and at one in three a piece of its lip bent out. groups: (x, y, z, how far they lie apart, how many)."""
    for i, (x, y, z, wide, count) in enumerate(groups):
        near = np.linalg.norm(c.P - V(x, y, z), axis=1) < wide * 1.6
        if not near.any(): continue
        P, N = c.P[near], c.N[near]; r = np.random.default_rng(400 + i); flat = np.abs(N[:, 2]) > .7; a = np.where(np.abs(N[:, 0]) > .7, P[:, 1] - y, P[:, 0] - x); b = np.where(flat, P[:, 1] - y, P[:, 2] - z); hole, dent, lit = np.zeros((3, len(P)))
        for n, ((u, w), size, turn) in enumerate(zip(r.normal(size=(count, 2)) * wide * (.5, .42), r.uniform(.6, 1.35, count), r.uniform(-.8, .8, count))):
            q, way = np.hypot((a - u) * .85, b - w) / size, np.arctan2(b - w, a - u); q = q * (1 + .16 * np.sin(way * 3 + turn * 7) + .1 * np.sin(way * 5 + turn * 19)); hole, dent = np.maximum(hole, step(1.05, .8, q)), np.maximum(dent, step(2.3, 1, q)); lit = np.maximum(lit, tongue(way, q, -1.57 + turn, .75, .75)) if n % 3 == 0 else lit
        on = 1 - .6 * c.team[near]; new = c.col[near] * (1 - .45 * dent * on)[:, None]; new = mix(new, BENT, .8 * lit * (1 - hole) * on); c.col[near] = mix(new, CHAR * .5, hole); c.team[near] = c.team[near] * (1 - hole); c.glow[near] *= (1 - hole)[:, None]

def tongue(way, q, at, wide, long):
    """A piece of a hole's lip that is bent out: broad at the edge, pointed outside. way, q: direction and distance from the middle, 1 at the edge; at, wide: where and how wide, in radians; long: how far it reaches."""
    d = np.abs((way - at + np.pi) % (2 * np.pi) - np.pi) / wide; return step(1, .8, d) * step(.9, 1., q) * step(.12, -.04, q - 1 - long * (1 - d))

def torn(c, wounds, lip=BENT):
    """Where a shell has gone in, painted: a black hole with a ragged outline, longer than high, soot round it, and at steel two short broad pieces of its lower lip bent out, darker than bare metal. In wood (lip None) one sees broken beams in the hole. A thin bright lip along the hole is lace, and on soot it is writing."""
    for i, (x, y, z, r) in enumerate(wounds):
        d = c.P - V(x, y, z); far = np.linalg.norm(d * V(.8, .8, 1.1), axis=1) / r; near = far < 4
        if not near.any(): continue
        plain = far * (1 + .95 * (cloud(c.P * 1.9 / r, .7, 90 + i, 2) - .5)); q = plain + far * .5 * (cloud(c.P * 6 / r, .7, 110 + i, 1) - .5); soot = q + .9 * (cloud(c.P * 2.4 / r, .5, 150 + i, 2) - .5)
        dark(c, .4, step(2.9, 1.4, soot)); sooty(c, CHAR * 1.2, .85 * step(1.75, 1.1, soot)); c.lay(step(.98, .88, q), CHAR * .4)
        if lip is not None: way = np.arctan2(np.where(c.roof > .5, d[:, 1], d[:, 2]), np.where(np.abs(c.N[:, 0]) > .7, d[:, 1], d[:, 0])); c.lay(.85 * (q > .9) * np.maximum(tongue(way, plain, -2.1 + .5 * np.sin(i * 2.3), .5, .6), .8 * tongue(way, plain, -.75 + .4 * np.sin(i * 3.1), .3, .4)), lip * min(1, 1.5 / r + .2))
        else: u = d @ (V(.94, .34, 0) if i % 2 else V(.9, -.43, 0)); beam = step(.2, .13, every(u, 1.15, .3)) * step(.95, .85, q) * step(.38, .5, cloud(np.c_[np.round((u - .3) / 1.15), d @ V(-.34, .94, .3) * .7, 0 * u], .9, 170 + i, 1)); c.lay(.9 * beam, BEAM); dark(c, .5, beam * c.wall)
        c.glow *= (q > 1)[:, None]; c.lies -= step(1, .9, q); c.team = c.team * (q > 1)


def sign(c, x, z, high=6.5, on=1.):
    """A plain sign of our own on a side: a pale star over a short bar in a steel blue shield with a pale rim. It is nobody's."""
    a, b = np.abs(c.t - x) / high, (c.z - z) / high; w = np.where(b > .02, .44 + .06 * step(.1, .5, b), .44 * np.sqrt(np.clip(1 - ((.02 - b) / .56) ** 2, 0, 1))); d = np.maximum(np.maximum(a - w, b - .5 + .1 * (1 - a / .5) * (a < .5)), -.54 - b) * high
    m = on * c.wall; c.lay(m * step(.45, .3, d), CREAM * 1.05); c.lay(m * step(.06, -.06, d), BADGE); c.lay(m * step(.06, -.06, np.minimum(star(c.t - x, c.z - z - high * .09, high * .27), np.maximum(np.abs(c.t - x) - high * .15, np.abs(c.z - z + high * .27) - high * .04))), CREAM * 1.15); c.spared = np.maximum(getattr(c, 'spared', 0), .6 * m * (d < .4))


# ---------------------------------------------------------------- what stands on a deck
def bollards(v, places, r=.5, high=1.5, colour=rgb(66, 68, 70), **k):
    """Pairs of posts to which ropes are made fast. places: (x, y, z), the middle of each pair."""
    v.round([(0, r), (high * .7, r), (high, r * 1.35), (high, 0)], [put((x + s * r * 1.9, y, z), UP) for x, y, z in places for s in (1, -1)], colour, 6, w=0, fine=.7, **k)
def raft(v, places, long=2.6, r=.85, **k):
    """A life raft in its white drum, which lies along the ship on a cradle."""
    def skin(c): c.lay(c.all, rgb(226, 226, 218)); dark(c, .5, line(every(c.a, long / 2, long / 2), .12)); dark(c, .3, line(c.c + r * .2, .1))
    v.round([(0, 0), (.3, r), (long - .3, r), (long, 0)], [put((x - long / 2, y, z + r + .25)) for x, y, z in places], skin, 6, w=0, fine=.8, **k); v.box((-long * .32, long * .32), (-r * .8, r * .8), (0, r * .8), DARK * 1.6, w=0, at=[put(p) for p in places], fine=.4, **k)
def launch(v, at, long=11., wide=3.4, high=2.3, colour=rgb(218, 216, 204), cover=rgb(146, 150, 140), **k):
    """A ship's boat in its chocks, its cover drawn tight over a ridge."""
    s = np.linspace(-1, 1, 9); w = wide / 2 * np.array([.72, .88, .97, 1, 1, .95, .8, .5, .03]); x = s * long / 2; rise = .55 * np.maximum(s, 0) ** 2; steps = [np.c_[x * .92, w * .3, rise * .3 + .1], np.c_[x * .97, w * .86, rise + high * .36], np.c_[x, w, rise + high * .7]]
    def planks(c): c.lay(c.all, colour); c.lay(step(high * .5, high * .56, c.c - .55 * np.maximum(c.a / long * 2, 0) ** 2), rgb(70, 78, 84)); dark(c, .2, step(high * .3, 0, c.c))
    for f in (1, -1): net = np.array(steps) * V(1, f, 1); n = men.normals(net, False); v.add([grid(net, n * np.sign((n[..., 1] * f).mean()))], planks, at, **k)
    v.add(solid([[(-long / 2 + g, y * wide * .36, z) for y, z in ((-1, high * .7), (1, high * .7), (.84, high * .36), (.3, .1), (-.3, .1), (-.84, high * .36))] for g in (-.02, .3)], 0), planks, at, **k)
    top = np.array([np.c_[x * (1 - .06 * (1 - h)), w * f, rise + high * (.7 + .3 * h * (1 - .5 * np.abs(s) ** 4))] for f, h in ((1, 0), (.86, .02), (.5, .62), (0, 1), (-.5, .62), (-.86, .02), (-1, 0))])
    v.add(soft(top), lambda c: (c.lay(c.all, cover), c.lay(step(.8, .9, np.abs(c.b) / np.interp(c.a, x, np.maximum(w, .05))), colour), dark(c, .14, line(every(c.a, 2.9), .2))), at, **k)
    for q in (-.5, .4): v.box((q * long / 2 - .3, q * long / 2 + .3), (-wide * .42, wide * .42), (-.5, high * .4), DARK * 1.8, w=0, at=at, fine=.4, **k)
def tub(v, at, r=2.5, turn=0., high=1.3, steel=rgb(150, 152, 146), coat=None, guns=True, **k):
    """A round tub of steel with a small twin gun in it."""
    M = [put(p, turned(('z', a))) for p, a in zip(at, np.broadcast_to(turn, len(at)))]; U = put((0, 0, 0), UP)
    def skin(c): v.painter(coat)(c); q = np.hypot(c.b, c.c); dark(c, .5 * (v.charred > 0), c.all); c.lay(step(r - .22, r - .3, q) * (c.a < high - .04), DARK * 2.2)
    v.round([(0, r), (high, r), (high, r - .28), (.27, r - .3), (.27, 0)], [m @ U for m in M], skin, 12, w=0, fine=.9, **k)
    if guns: v.round([(.1, .8), (high * .9, .5), (high * .9, 0)], [m @ U for m in M], steel * .7, 7, w=0, fine=.5, **k); v.box((-.9, .8), (-.75, .75), (high * .7, high * 1.5), steel, at=M, w=.1, fine=.7, **k); v.round([(0, .16), (r * 1.15, .13), (r * 1.15, 0)], [m @ put((.6, y, high * 1.25), turned(('y', -14))) for m in M for y in (.38, -.38)], rgb(58, 60, 62), 5, w=0, fine=.5, **k)
def strut(ends, r, n=3):
    """Bars with flat sides from a to b, one sheet for each: lattice. ends: [(a, b), ..]."""
    out = []
    for a, b in ends:
        M = along(a, b); long = math.dist(a, b); q = np.radians(np.arange(n) * 360 / n + 90); ring = np.c_[np.cos(q), np.sin(q)] * r; P = np.array([np.c_[np.full(n, x), ring] for x in (0, long)]); at, no, tri = [], [], []
        for i in range(n): j = (i + 1) % n; f = np.array([P[0, i], P[0, j], P[1, j], P[1, i]]); m = unit(V(0, *(ring[i] + ring[j]))); k = len(at); at += list(f); no += [m] * 4; tri += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
        at, no = np.array(at), np.array(no); flat = np.c_[at[:, 0], np.repeat(np.arange(n), 4) * r * 2 + np.tile([0, 1, 1, 0], n) * r * 1.9]; out.append(Sheet(at @ M[:3, :3].T + M[:3, 3], no @ M[:3, :3].T, flat, np.array(tri)))
    return out
