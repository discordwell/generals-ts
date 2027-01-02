# First made for the Crusader, for whoever wants them too: a vehicle that leans as one piece and burns beside its army's colour, a badge, a chevron, rivets, and paint that is rubbed and stained.
from vehicles.kit import *

CREAM, STAIN, SCORCHED = rgb(216, 210, 192), rgb(122, 88, 54), rgb(126, 92, 56)
CHAR, GLOWED, NAKED = rgb(12, 11, 10), rgb(138, 86, 38), rgb(224, 220, 208)          # black of a fire, the rust beside it, bare metal


class Tank(Vehicle):
    """A Vehicle whose pieces on the right lean with the hull, as those on the left do (the toolbox mirrors them after they have been leaned, so they lean against it). burns: (x, y, z, radius) where it has burnt, in place of `soot`: the army's colour stays clean. holes: the same, where a shell has gone in. singed: how much smoke has drawn over all the rest, 0 to 1. fires: few large ones with a black heart (`scorch`)."""
    def __init__(v, coat, **k): super().__init__(coat, **k); v.burns, v.holes, v.fires, v.singed = [], [], [], 0.
    def add(v, sheets, paint=None, at=None, both=False, fine=1.):
        places = [np.eye(4)] if at is None else [at] if np.shape(at) == (4, 4) else list(at); coat = v.painter(paint)
        def burnt(c): coat(c); singe(c, v.singed); burn(c, v.burns); scorch(c, v.fires); struck(c, v.holes)
        super().add(sheets, burnt if v.burns or v.fires else coat, places + [FLIP @ M for M in places if both], False, fine)

def sooty(c, colour, k):
    """Mixes in a dark colour, and leaves alone what is darker already."""
    new = mix(c.col, colour, k); c.col = np.where((new.sum(1) < c.col.sum(1))[:, None], new, c.col)

def singe(c, much):
    """Smoke that has drawn over all of it, in soft long clouds."""
    k = much * step(.47, .66, cloud(c.P * V(.7, 1, 1), .36, 77, 3)) * (1 - c.team) * (1 - getattr(c, 'spared', 0)); sooty(c, SOOT * 1.5, k)

def burn(c, spots):
    """Soot with a ragged edge, drawn out along the vehicle, and round it a brown one. `c.spared` keeps a share of what lies below."""
    for *p, r in spots:
        k = step(1.3, .05, np.linalg.norm((c.P - V(*p)) * V(.65, 1, 1), axis=1) / r + 1.1 * (cloud(c.P * V(.45, 1.3, 1), .6, 40, 3) - .5)); on = (1 - c.team) * (1 - getattr(c, 'spared', 0))
        sooty(c, mix(np.broadcast_to(SCORCHED, c.col.shape), SOOT, step(.3, .85, k)), .88 * step(0, .7, k) * on)

def scorch(c, fires):
    """What a fire leaves: black at its heart, drawn out along the vehicle, along edges, and in tongues down the walls below it; beside the black thin smoke, rust here and there, and bare bright metal. fires: (x, y, z, radius, and how large the hole is that a shell has torn there, or 0). Two or three of them, each at a place that one sees has been hit: many small ones look like camouflage."""
    if not fires: return
    wall = step(.75, .5, np.abs(c.N[:, 2])); rim = np.exp(-(c.edge / .45) ** 2); on = (1 - c.team) * (1 - getattr(c, 'spared', 0))
    near = np.max([1 - np.sqrt(((c.x - x) * .75) ** 2 + (c.y - y) ** 2 + ((c.z - z) * np.where(c.z < z, .5, 1)) ** 2) / r for x, y, z, r, _ in fires], 0)
    k = np.maximum(near, -.4 + .18 * wall) + 3 * ((1 - wall) * cloud(c.P * V(.55, 1.2, 1), .5, 61, 4) + wall * cloud(c.P * V(1, 1, .14), .8, 62, 4) - .5) + .34 * rim
    c.col = c.col * (1 - .4 * on * step(-.35, .25, k))[:, None]
    c.col = mix(c.col, NAKED, on * band(-.42, .1, k, .14) * step(.45, .57, cloud(c.P * V(.6, 1, 1), .6, 63, 2)) * (.6 + .4 * rim) * (1 - .6 * wall))
    c.col = mix(c.col, GLOWED, .9 * on * step(-.06, .14, k) * step(.36, .54, cloud(c.P, .5, 64, 2)))
    black, ash = on * step(.12, .42, k), .8 * step(.5, .68, cloud(c.P * V(.4, 1.3, .6), .8, 65, 3)); c.col = mix(c.col, mix(np.broadcast_to(CHAR, c.col.shape), SOOT * 1.7, ash), .96 * black); c.bare = np.maximum(c.bare, black)
    for x, y, z, _, hole in fires:
        if hole: d = np.linalg.norm(c.P - V(x, y, z), axis=1) / hole * (1 + 1.5 * (cloud(c.P, 1.1, 9, 2) - .5)); c.lay(band(.82, 1.12, d, .1) * step(.42, .56, cloud(c.P, .8, 11, 1)) * .75 * on, NAKED); c.lay(step(.9, .76, d) * on, CHAR * .4)

def struck(c, places):
    """Where a shell has gone in, painted: a hole, torn bright metal round it."""
    for *p, r in places: d = np.linalg.norm(c.P - V(*p), axis=1) / r * (1 + 1.2 * (cloud(c.P, 1.3, 9, 2) - .5)); c.lay(step(1.25, .85, d) * .45, STEEL * 1.1); c.lay(step(.9, .6, d), DARK * .5)

def hinged(at, *turns):
    """Turns about a place on the vehicle, which stays where it is: a plate that hangs on one corner."""
    return put(at, turned(*turns)) @ put(-V(*at))

def against(plan, i, low, high):
    """The middle of the side of a `stack` that begins at the corner i of its plan, between two of its levels: X to the right as one looks at it, Y up along it, Z off it."""
    o = np.c_[np.array(plan, float), np.zeros(len(plan))]; up = unit(area(o)); j = (i + 1) % len(o); (a, b), (c, d) = ((q[i], q[j]) for q in (inset(o, up, g, False) + V(0, 0, z) for z, g in (low, high)))
    mid = (a + b + c + d) / 4; y = unit(c + d - a - b); n = unit(np.cross(b - a, y)); n = n * np.sign(n[:2] @ (mid - o.mean(0))[:2]); return put(mid, np.stack([np.cross(y, n), y, n], 1))


def sides(plan, gives, z):
    """A ring for `solid`: an outline from above, each of its sides moved inwards by its own width (the first goes from the first corner to the second)."""
    o = np.array(plan, float); d = unit(np.roll(o, -1, 0) - o); turn = np.sign(area(np.c_[o, np.zeros(len(o))])[2]); n = np.c_[-d[:, 1], d[:, 0]] * turn; far = (n * o).sum(1) + np.array(gives, float)
    return [(*np.linalg.solve([n[i - 1], n[i]], [far[i - 1], far[i]]), z) for i in range(len(o))]

def smashed(v, x, y, z, bars, left, paint=None):
    """What a fire has left of a `grille` whose bars go along y: its dark hole, and those bars that `left` names: {which: (how much of its length, by how many degrees it is bent)}."""
    def warm(c): v.painter(paint)(c); c.lies -= 1
    v.box(x, y, (z - .3, z + .03), lambda c: (c.lay(c.all, CHAR), np.subtract(c.lies, 1, out=c.lies)), w=.02, fine=.4); s = (x[1] - x[0]) / bars
    for n, (share, bend) in left.items(): v.box((x[0] + s * (n + .2), x[0] + s * (n + .8)), (y[0], y[0] + (y[1] - y[0]) * share), (z - .1, z + .16), warm, w=.07, turn=turned(('z', bend), ('x', bend * .4)), fine=.7)


# ---------------------------------------------------------------- paint
def armour(c, wall, lip, seed=8):
    """Welded plates of a turret, over its coat: walls of one dark colour under a narrow pale edge, and a fine seam inside of that, so that roof and walls part at a glance. What lies between flat and .97 of it is the edge: give the `stack` a last level that slopes."""
    up = c.N[:, 2]; side = step(.72, .6, up); c.lay(side, mix(np.broadcast_to(wall, c.col.shape), wall * .8, step(.45, .62, cloud(c.P * V(.5, .5, 1), .3, seed + 30, 2)))); c.lay(band(.66, .965, up, .03), lip); c.col = c.col * (1 - .34 * np.exp(-((c.edge - .34) / .1) ** 2) * step(.97, .99, up))[:, None]

def straps(c, ways, colour=STAIN, wide=.17):
    """Dark bands round a box or a roll, where one of these ways is 0."""
    for d in ways: c.lay(step(wide + .05, wide, np.abs(d)), colour); c.col = c.col * (1 - .4 * np.exp(-((np.abs(d) - wide - .05) / .05) ** 2))[:, None]

def star(x, y, r):
    """How far a place is from a star with five points, r from its middle to each of them. Inside it is below 0."""
    q, a = np.hypot(x, y), np.abs((np.arctan2(x, y) + np.pi / 5) % (np.pi * .4) - np.pi / 5); notch = .4 * r * V(np.sin(np.pi / 5), np.cos(np.pi / 5)); d = notch - V(0, r); n = V(-d[1], d[0]) / np.hypot(*d)
    return q * np.sin(a) * n[0] + (q * np.cos(a) - r) * n[1]

STEELBLUE = rgb(62, 88, 120)                                             # of America's shields: never black
def badge(v, at, wide=2.1, high=2.2, spared=.3):
    """A star over a short bar on a steel blue shield, a thin plate that lies on another one. It is nobody's real one: a plain shield and an upright star. spared: how much of it is still seen where it has burnt."""
    half = [(0, -.5), (.3, -.27), (.47, .02), (.5, .5)]; outline = [(x * wide, y * high) for x, y in half + [(-x, y) for x, y in half[:0:-1]]]
    def skin(c): c.lay(c.all, STEELBLUE); c.lay(step(.03, -.03, np.minimum(star(c.a, c.b - high * .13, wide * .33), np.maximum(np.abs(c.a) - wide * .17, np.abs(c.b + high * .2) - high * .045))), CREAM * 1.2); c.bare, c.spared = c.all, spared
    v.stack(outline, [(-.05, 0), (.05, 0)], skin, at=at, w=.02, fine=2.4)

def chevron(c, x, z, wide=3.2, high=1.9, thick=.6):
    """A pale roof on the sides of a vehicle, its point up at (x, z), painted."""
    d = np.abs(c.x - x); k = step(.06, -.02, np.abs(c.z - (z - thick * .5 - d * (high - thick) / (wide * .5))) - thick * .5) * step(.04, -.04, d - wide * .5) * (np.abs(c.N[:, 1]) > .7); c.lay(k * (.84 + .16 * step(.4, .55, cloud(c.P, .9, 31, 2))), CREAM * 2.3); c.spared = .6 * k

def rivets(c, places, r=.27):
    """Round heads in a dark ring, large enough to be counted from where one plays."""
    for p in places: d = np.linalg.norm(c.P - V(*p), axis=1) / r; c.col = c.col * (1 - .8 * step(1.25, .8, d) + .38 * step(.6, .25, d))[:, None]

def panel(c, x, y, tone=1., on=None, soft=.1):
    """A plate let into another one that looks up: a seam all round it, and a colour a little lighter or darker. on: where it may lie, all that looks up if not said."""
    on = (c.N[:, 2] > .9) if on is None else on; d = np.maximum(np.abs(c.x - sum(x) / 2) - (x[1] - x[0]) / 2, np.abs(c.y - sum(y) / 2) - (y[1] - y[0]) / 2); c.col = c.col * np.where(on, (1 + (tone - 1) * step(.05, -.05, d)) * (1 - .5 * np.exp(-(d / soft) ** 2)), 1)[:, None]

def worn(c, pale, rub=.6, stain=.45, runs=(1, 1, 1), seed=5, more=0., fade=.4):
    """Soft wear: edges rubbed pale here and there, and brown stains, which `runs` draws out along an axis (less than 1: longer). more: where it is more stained than elsewhere, a mask, as beside a seam. fade: how much the sun has bleached the open fields."""
    c.lay(fade * step(.44, .58, cloud(c.P * V(*runs), .38, seed + 50, 2) - .06 * more), pale)
    c.lay(stain * step(.47, .63, cloud(c.P * V(*runs), .42, seed + 20, 3) + .09 * more), mix(c.col, STAIN, .9)); c.lay(rub * np.exp(-(c.edge / .55) ** 2) * step(.34, .54, cloud(c.P, .6, seed, 2)), pale)
