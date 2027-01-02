# What America's crews bring along, so that one sees that people live with these machines (the owner, 1 January 2027: "tally marks, a folding chair or a cooler strapped on behind", "a small mascot"). Each is a thing by itself: a function that lays it at M, a matrix with X along it, Y across
# and Z out of what it lies on; `hurt`: as it is on a vehicle that has been hit. At the foot, for each vehicle, who has what: a letter for each place, so nobody has more things than letters (docs/own-models.md; `choice` and `dealt` are those of finds.py).
# None wears the army's colour, looks like something earned, or stands where the game shows an upgrade (drones, the launcher beside the Humvee's gun, guns), and none is higher or wider than the vehicle is.
from vehicles.finds import *

TUBE, CREAMY, FADED, WOOD = rgb(216, 218, 214), rgb(236, 228, 206), rgb(98, 138, 96), rgb(168, 124, 78)          # of the chair: its frame, its two webs, its arms
LID, SIDES, ROPE, FUR, YELLOW = rgb(236, 234, 226), rgb(128, 152, 146), rgb(58, 52, 42), rgb(160, 116, 70), rgb(236, 196, 58)
LEAF, NUT, STRAW, GREEN, FRESH, CAN = rgb(80, 116, 52), rgb(92, 78, 48), rgb(190, 178, 134), rgb(136, 138, 92), rgb(128, 152, 80), rgb(70, 92, 62)
AWAY = lambda *at: put(at)
def facing(at, out, x): z = unit(V(*out)); y = unit(np.cross(z, V(*x))); return put(at, np.stack([np.cross(y, z), y, z], 1))          # where a thing lies whose Z looks along `out` and whose X goes along x as far as it can

def slab(x, y, z, w=.04, top=0.): (a, b), (c, d), (e, f) = x, y, z; r = lambda z, g: [(b - g, d - g, z), (a + g, d - g, z), (a + g, c + g, z), (b - g, c + g, z)]; return solid([r(e, 0), r(f, top)], w)          # a box where M lies, so that its paint and its dents go by places there
def ball(rx, ry, rz, rows=4, cols=8, at=(0, 0, 0)):
    """A lump, longest along X."""
    a = np.linspace(0, np.pi, rows + 2); a[0], a[-1] = .12, np.pi - .12; t = np.arange(cols) * 2 * np.pi / cols; return soft(np.stack([np.stack([-np.cos(q) * rx + 0 * t, np.sin(q) ** .75 * ry * np.cos(t), np.sin(q) ** .75 * rz * np.sin(t)], -1) for q in a]) + V(*at), True)
def lifted(sheets, M, k=.45):
    """Takes more of its light from above than it does, so that a wall on the side away from the sun keeps its colour. M: where it will stand."""
    up = M[:3, :3].T @ V(0, 0, 1)
    for sh in sheets: sh.normal = unit(sh.normal * (1 - k) + up * k)
    return sheets
@contextlib.contextmanager
def dented(v, at, *turns, behind=(1, 0, 0), blend=.5):
    """What is made here is bent where it lies beyond `at` in the direction `behind`, all of it in the space of its own matrix."""
    n = len(v.pieces); yield
    R, d = turned(*turns), V(*behind)
    for sh in {id(sh): sh for p in v.pieces[n:] for sh in p.sheets}.values():
        k = step(-blend, blend, (sh.at - V(*at)) @ d)[:, None]; sh.at = sh.at * (1 - k) + ((sh.at - V(*at)) @ R.T + V(*at)) * k; sh.normal = unit(sh.normal * (1 - k) + sh.normal @ R.T * k)


# ---------------------------------------------------------------- the things
def chair(v, M, hurt=False, long=4., wide=2.7, bend=38):
    """A folding chair, folded flat and lashed on: a bright frame, broad stripes, wooden arms. Hit: one corner is bent over by so many degrees and the cloth has torn."""
    a, b = long / 2, wide / 2; bent = dented(v, (a * .15, 0, 0), ('y', -bend), ('x', bend * .4), behind=unit(V(1, .8, 0)), blend=.25) if hurt else contextlib.nullcontext()
    def web(c):
        w = (c.b + b - .1) / (wide - .2) * 5; c.lay(c.all, CREAMY * 1.06); c.lay(band(1, 2, w, .04) + band(3, 4, w, .04), FADED); c.col = c.col * (1 - .3 * np.exp(-((np.abs(c.a) - a * .42) / .12) ** 2) + .1 * np.sin(c.a * 2.2))[:, None]
        if hurt: c.lay(step(-.05, .05, .34 - np.abs(c.a + .5 + .2 * np.sin(c.b * 5))) * step(-.1, .1, c.b + .2), DARK)
        c.lies -= .3; c.spared = c.all * .8
    def tube(c): c.lay(c.all, TUBE); c.bare = np.maximum(c.bare, .3); c.lies -= 1; c.spared = c.all * .8
    loop = lambda a, b, r, z: [(-a, -b, z), (a - r, -b, z), (a - r * .3, -b + r * .3, z), (a, -b + r, z), (a, b - r, z), (a - r * .3, b - r * .3, z), (a - r, b, z), (-a, b, z), (-a, -b, z)]
    with bent:
        v.add(lifted(slab((-a + .1, a - .1), (-b + .1, b - .1), (.1, .2), .03), M), web, M, fine=1.3); v.tube(loop(a, b, .5, .16), .13, tube, 4, at=M, fine=.5)
        v.tube(loop(a * .8, b - .34, .4, .44)[:8], .1, tube, 4, at=M, fine=.5); v.add(slab((-.9, .9), (-.17, .17), (.3, .52), .05), WOOD, [M @ AWAY(.1, s * (b - .02), 0) for s in (1, -1)], fine=.8)
    lash(v, M, (-a * .55, a * .42), b + .1, .6)

def lash(v, M, at, half, high, thick=.2):
    """Dark straps across something, `high` over M, down to it on both sides."""
    o = [(-half - .12, 0), (-half, high), (half, high), (half + .12, 0), (half, 0), (half - .1, high - .12), (-half + .1, high - .12), (-half, 0)]
    for x in at: v.add(solid([[(x + s * thick / 2, y, z) for y, z in o] for s in (-1, 1)], .02)[:1], ROPE, M, fine=.5)

def cooler(v, M, hurt=False, size=(2.9, 1.9, 1.9)):
    """A cool box: a dull blue-green box under a white lid, held by a strap. Hit: the lid has sprung open and a splinter has gone through."""
    a, b, h = size[0] / 2, size[1] / 2, size[2]; low = h * .7; r = lambda z, g: [(a - g, b - g, z), (g - a, b - g, z), (g - a, g - b, z), (a - g, g - b, z)]
    def box(c):
        c.lay(c.all, SIDES); c.lay(band(low * .44, low * .58, c.c, .03) * step(.9, .6, np.abs(c.LN[:, 2])), LID); top = step(.7, .9, c.LN[:, 2]); inner = np.maximum(np.abs(c.a) - a, np.abs(c.b) - b) + .24; c.lay(top, LID); c.lay(top * step(.05, -.05, inner), rgb(84, 92, 92))
        if hurt: q = np.hypot(c.a - a * .35, c.c - low * .5) * (1 + .3 * np.sin(2 * np.arctan2(c.c - low * .5, c.a - a * .35) + 1)); c.lay(step(.34, .28, q), DARK * .5); c.lay(band(.3, .42, q, .04) * .7, LID)
    def lid(c): c.lay(c.all, LID); c.spared = c.all * .5; up = step(.8, .95, c.LN[:, 2]); q = np.maximum(np.abs(c.a) - a, np.abs(c.b) - b) + .34; c.col = c.col * (1 - .3 * up * np.exp(-(q / .06) ** 2))[:, None]; c.lay(.2 * step(.5, .7, cloud(c.P, .6, 31, 2)), STAIN_)
    v.add(solid([r(0, .12), r(low, 0)], .1), box, M, fine=1.3); L = M @ (AWAY(-.15, .25, low + .28) @ put(turn=turned(('x', -24), ('z', 8))) if hurt else AWAY(0, 0, low)); v.add(solid([r(0, -.05), r(h * .24, -.05), r(h * .3, .1)], .08), lid, L, fine=1.3)
    v.tube([(-a * .96, b + .02, low - .15), (-a * .9, b + .12, low * .4), (a * .9, b + .12, low * .4), (a * .96, b + .02, low - .15)], .08, TUBE * .6, 4, at=M)
    if not hurt: lash(v, M, (-a * .5, a * .5), b + .06, h * 1.02)
STAIN_ = rgb(150, 132, 100)

def duffel(v, M, hurt=False, long=4.6, r=.92, colour=GREEN):
    """A soldier's bag: a fat sack drawn together at one end, two pale straps. Hit: torn open, something white hangs out."""
    a = long / 2; x = np.array([-a, -a + .12, -a * .6, 0, a * .55, a * .86, a * .95, a + .12]); k = np.array([.3, .86, 1, 1.03, .97, .7, .34, .46]) * r
    net = np.stack([np.stack([0 * t + p, q * 1.08 * np.cos(t), np.maximum(r * .82 + q * np.sin(t), .02)], -1) for p, q in zip(x, k) for t in [np.radians(np.arange(9) * 40.)]])
    def skin(c):
        cloth(c, colour); c.col = c.col * (1 + .16 * np.sin(c.a * 3.1 + 2 * cloud(c.L, .7, 4, 2)))[:, None]; c.lay(step(.24, .17, np.abs(np.abs(c.a + .15) - a * .48)), STRAW * 1.1)
        c.lay(step(a * .9, a * .93, c.a) * step(a * 1.0, a * .97, c.a), ROPE)
        if hurt: q = np.maximum(np.abs(c.a + a * .55 + .2 * np.sin(c.b * 6)) - .28, np.abs(c.b) - .6); c.lay(step(.12, .02, q), DARK); c.lay(step(-.02, -.12, q) * step(.45, .55, cloud(c.L, 1.6, 7, 2)), LID * .9)
    v.add(soft(net, True), skin, M); v.tube([(-a * .48 - .15, 0, r * 1.84), (-.5, .18, r * 1.95 + .12), (.2, .18, r * 1.95 + .12), (a * .48 - .15, 0, r * 1.84)], .11, STRAW, 4, at=M)

def net_roll(v, M, hurt=False, long=4.6, r=.9, hang=1.5):
    """A camouflage net, rolled up in a hurry: green rags in a lumpy roll, tied with cord, and a loose end of it that hangs so far over the edge on the side of Y. Hit: more of it has come undone, and it is burnt."""
    a = long / 2; n = 9; g = np.random.default_rng(11); x = np.linspace(-a, a, n); k = r * g.uniform(.84, 1.12, (n, 8)); k[[0, -1]] *= .84; x = np.r_[-a - .1, x, a + .1]; k = np.r_[k[:1] * .1, k, k[-1:] * .1]; n += 2; t = np.arange(8) * np.pi / 4; net = np.stack([np.repeat(x[:, None], 8, 1) + g.uniform(-.06, .06, (n, 8)), k * np.cos(t), r + k * np.sin(t)], -1)
    def rags(c):
        q = cloud(c.L, 1.25, 13, 2); c.lay(c.all, LEAF); c.lay(step(.52, .57, q), FRESH); c.lay(step(.4, .35, q), NUT); c.lay(.7 * step(.6, .66, cloud(c.L, 2.9, 19, 2)), LEAF * .45); c.col = c.col * (.8 + .4 * cloud(c.L, 2.6, 17, 2))[:, None]; c.rough[:] = 1
    def roll(c): rags(c); [c.lay(step(.14, .08, np.abs(c.a - s * a * .6)), STRAW * .8) for s in (-1, 0, 1)]
    v.add(soft(net, True), roll, M)
    if hurt: hang = hang * 1.35 + .5
    if hang:
        q = np.linspace(-a * (.9 if hurt else .35), a * .93, 8); rim = g.uniform(.74, 1.1, 8); way = [(.15, 2.06, 0), (.8, 1.75, 0), (1.14, 1, 0), (1.2, 1, .5), (1.17, 1, 1)]
        v.add(lifted(soft(np.stack([np.stack([q + .05 * j * np.sin(3 * q), np.full(8, y * r) + .1 * np.sin(q * 2.4 + j), z * r - down * hang * rim], -1) for j, (y, z, down) in enumerate(way)])), M, .3), rags, M)

def bear(v, M, hurt=False, k=1., bandage=False):
    """A plush bear, worn and sat flat, one eye gone, tied on by its middle. It looks along X. Hit: an ear and the filling hang out, and it is still there. bandage: round its head."""
    M = M @ np.diag([k, k, k, 1]); fur = lambda tone: lambda c: (c.lay(c.all, tone), c.lay(.5 * step(.5, .66, cloud(c.L, 1.8, 5, 2)), tone * 1.25))
    def body(c): fur(FUR)(c); c.lay(step(.55, .75, c.LN[:, 0]) * .8, FUR * 1.4); c.lay(step(.13, .08, np.abs(c.c - .62)), ROPE); hurt and c.lay(step(.3, .22, np.hypot(c.b + .2, c.c - .3) * (1 + .3 * np.sin(c.b * 20))) * (c.LN[:, 0] > 0), LID)
    def head(c): fur(FUR)(c); [c.lay(step(.1, .06, np.hypot(c.b - y, c.c - 1.72)) * (c.LN[:, 0] > .2), tone) for y, tone in ((.19, DARK * .5), (-.19, FUR * .55))]; bandage and c.lay(step(.13, .09, np.abs(c.c - 1.93 - .22 * c.b)), LID)
    def nose(c): c.lay(c.all, FUR * 1.5); c.lay(step(.1, .05, np.hypot(c.b, (c.c - 1.56) * 1.3)) * (c.LN[:, 0] > .3), DARK * .6)
    v.add(ball(.5, .56, .66, 3, 7, (0, 0, .64)), body, M, fine=1.3); v.add(ball(.47, .52, .48, 3, 8, (.05, 0, 1.6)), head, M, fine=1.6); v.add(ball(.2, .24, .2, 2, 6, (.46, 0, 1.5)), nose, M, fine=1.6)
    v.add(ball(.13, .2, .2, 2, 6), fur(FUR * 1.1), [M @ AWAY(0, .4, 2.02), M @ (AWAY(0, -.4, 2.02) if not hurt else put((.05, -.58, 1.72), turned(('x', 80))))]); v.add(ball(.46, .21, .21, 3, 6), fur(FUR * .95), [M @ put((.55, s * .36, .2), turned(('z', s * 14))) for s in (1, -1)] + [M @ put((.24, s * .56, .82), turned(('y', 38), ('z', -s * 16))) for s in (1, -1)])

def duck(v, M, hurt=False, glass=1., k=1.):
    """A rubber duck that looks along X. glass: how much of its light comes through the pane before it."""
    M = M @ np.diag([k, k, k, 1]); tone = YELLOW * glass
    def plain(k): return lambda c: (c.lay(c.all, k), setattr(c, 'spared', c.all * .85))
    def head(c): plain(tone)(c); [c.lay(step(.09, .05, np.hypot(c.a - .5, c.c - 1.16)) * (c.b * s > 0), DARK * .5) for s in (1, -1)]
    v.add(ball(.66, .48, .4, 3, 7, (0, 0, .4)), plain(tone * .96), M, fine=1.3); v.add(ball(.36, .34, .36, 3, 7, (.36, 0, 1.04)), head, M, fine=1.5); v.add(ball(.22, .17, .07, 2, 6, (.76, 0, .98)), plain(rgb(226, 118, 44) * glass), M, fine=1.5)

def other_plate(v, outline, y, colour=rgb(130, 140, 100), seed=3):
    """A skirt plate that came off another tank, in that one's paint. outline as for `hull`; y: from and to, on one side; it covers the plate that was there."""
    paint = coat(colour, colour * 1.14, colour * .84, .3, seed); xs = [x for x, _ in outline]; lo, hi = min(xs), max(xs)
    def skin(c): paint(c); c.lay(.6 * np.exp(-(c.edge / .2) ** 2), colour * 1.35); [c.lay(step(.2, .13, np.hypot(c.x - x, c.z - max(z for _, z in outline) + .5)), DARK * 1.3) for x in (lo + .6, (lo + hi) / 2, hi - .6)]
    v.hull(outline, y, skin, at=None if y[1] > 0 else np.eye(4))
def wheel(v, part, at, which, colour=rgb(116, 126, 88)):
    """One wheel is from another car: a green dish lies over its own. part: of the game's; at: its middle and how large it is."""
    r = at[2]; v.on((part,))
    def skin(c): q = np.hypot(c.b, c.c); c.lay(c.all, colour); c.lay(step(r * .57, r * .6, q), colour * 1.35); hole = np.hypot(q - r * .42, ((np.arctan2(c.b, c.c) * 4 / np.pi + .5) % 1 - .5) * np.pi / 4 * q); c.lay(step(.2, .12, hole), DARK); c.lies -= 1
    with choice(v, which): v.add(lathe([(1.28, r * .6), (.9, r * .51), (.9, r * .33), (1.27, r * .26), (1.34, 0)], 16, 0), skin, put(at, LEFT), of=[part], rolls=True)

def popcorn(v, M, hurt=False):
    """For the tank that is an oven: a striped tub of popcorn. Hit: it has fallen over, and some of it lies there."""
    T = M @ (put((-.5, 0, .72), turned(('y', 80))) if hurt else np.eye(4)); g = np.random.default_rng(5)
    def tub(c): c.lay(c.all, LID); c.lay(band(.25, .75, np.arctan2(c.c, c.b) * 5 / np.pi % 1, .06), rgb(158, 66, 54)); c.lay(step(1.45, 1.5, c.a), LID)
    def corn(c): q = cloud(c.L, 3.2, 8, 2); c.lay(c.all, rgb(244, 232, 190)); c.lay(step(.5, .62, q), YELLOW * 1.05); c.col = c.col * (.8 + .4 * cloud(c.L, 4, 9, 2))[:, None]
    v.round([(0, .58), (1.6, .88), (1.6, .7)], T @ put(turn=UP), tub, 10, w=.03); v.add(ball(.5, .82, .82, 3, 9), corn, T @ put((0, 0, 1.55), UP), fine=1.3)
    if hurt: v.add(ball(.2, .22, .18, 2, 5), corn, [M @ put((*g.uniform((.9, -.9), (2.3, .9)), .12)) for _ in range(5)], fine=1.3)

def cones(v, M, hurt=False, apart=1.7):
    """Two cones of a road works. Hit: one lies on its side."""
    orange = rgb(222, 110, 48)
    def cone(c): c.lay(c.all, orange); c.lay(band(.75, 1.2, c.a, .04), LID); c.spared = c.all * .4
    for i, x in enumerate((apart / 2, -apart / 2)):
        T = M @ put((x, 0, 0), turned(('z', 9 - 24 * i))) @ (put((.1, 0, .72), turned(('y', 78))) if hurt and i else np.eye(4)); v.round([(.12, .56), (1.85, .17), (1.9, 0)], T @ put(turn=UP), cone, 10, w=0); v.add(slab((-.72, .72), (-.72, .72), (0, .14), .03), orange * .8, T)

def hat(v, M, hurt=False, tone=rgb(236, 190, 56)):
    """A builder's helmet, its peak along X. Hit: a crack runs over it."""
    def shell(c): c.lay(c.all, tone); c.col = c.col * (1 - .2 * np.exp(-((np.abs(c.b) - .17) / .05) ** 2))[:, None]; hurt and c.lay(step(.09, .04, np.abs(c.b + .25 - .2 * np.sin(c.a * 6))) * (c.a > -.3), DARK)
    v.round([(-.02, .86), (.06, .86), (.1, .72), (.42, .64), (.66, .4), (.74, 0)], M @ put(turn=UP), shell, 10, w=0); v.add(slab((.45, 1.12), (-.46, .46), (0, .09), .03, .05), tone, M)

def surfboard(v, M, hurt=False, long=6.8, wide=1.25):
    """A surfboard, strapped down. Hit: its tip has broken off and hangs."""
    a, b = long / 2, wide / 2; x = np.linspace(-1, 1, 13); half = b * np.clip(1 - np.where(x > 0, x, -x * .86) ** 2.6, .05, 1) ** .6
    net = np.stack([np.stack([x * a, 0 * x + s * half * k, h + .22 * np.clip(x - .55, 0, 1) ** 2 / .2], -1) for s, k, h in ((-1, 1, .1), (-1, .8, .24), (1, .8, .24), (1, 1, .1))], 1)
    def skin(c): q = np.abs(c.b) / b; c.lay(c.all, rgb(240, 226, 176)); c.lay(step(.2, .12, q), rgb(206, 128, 74)); c.lay(band(.3, .42, q, .04), rgb(92, 140, 134)); c.lies -= .5; hurt and c.lay(step(.16, .06, np.abs(c.a - a * .45 + .2 * np.sin(c.b * 9))), DARK)
    with dented(v, (a * .45, 0, .1), ('y', 7), ('z', 13), blend=.05) if hurt else contextlib.nullcontext(): v.add(soft(net), skin, M, fine=1.2)
    lash(v, M, (-a * .5, a * .2), b + .05, .34)

def panel(v, M, size, colour, seed=3):
    """A panel of its skin that was replaced, in the paint that was at hand, with a row of rivets round it."""
    a, b = size; paint = coat(colour, colour * 1.1, colour * .9, .3, seed)
    def skin(c): paint(c); q = np.minimum(a - np.abs(c.a), b - np.abs(c.b)); way = np.where(a - np.abs(c.a) < b - np.abs(c.b), c.b, c.a); c.col = c.col * (1 - .4 * step(.1, .05, np.hypot(q - .2, (way / .5 % 1 - .5) * .5)))[:, None]
    v.add(slab((-a, a), (-b, b), (-.1, .07), .05), skin, M, fine=1.2)

def asleep(v, x, hurt=False, tone=1.):
    """A silver folding shade over the canopy that lies between x[0] and x[1] along the jet, and printed on it two closed eyes with long lashes, one on each side. tone: how bright it is, less for a black jet. It lies on the panes as a skin of its own. Hit: one side of it is gone."""
    def size(p): P = np.concatenate([sh.at for sh in p.sheets]); return P.min(0), P.max(0)
    below = [p for p in v.pieces if size(p)[0][0] > x[0] - .5 and size(p)[1][0] < x[1] + .5 and np.abs(size(p)[1][1]) < 2.8 and np.abs(size(p)[0][1]) < 2.8 and size(p)[0][2] > (x[2] if len(x) > 2 else -9)]
    if len(x) < 3: below = [max(below, key=lambda p: np.prod(np.maximum(size(p)[1] - size(p)[0], .1)))]          # one bubble of glass; or, with a third number, all the flat panes that lie higher than that
    lo, hi = (f([size(p)[k] for p in below], 0) for k, f in ((0, np.min), (1, np.max))); wide, high = max(hi[1], -lo[1]), hi[2] - lo[2]; made = []
    for p in below:
        q = copy.copy(p); q.sheets = []; made.append(q)
        for sh in p.sheets: new = copy.copy(sh); new.at = sh.at + np.asarray(sh.normal) * .07; q.sheets.append(new)
    def skin(c):
        t = (c.a - lo[0]) / (hi[0] - lo[0]); side = np.arctan2(np.abs(c.b) / wide, np.maximum(c.c - lo[2], 0) / high); c.lay(c.all, rgb(214, 218, 222)); c.col = c.col * (.9 + .16 * np.abs((c.a / .62) % 1 - .5) * 2)[:, None]; c.lay(step(.07, .03, np.minimum(t, 1 - t)) + step(1.42, 1.5, side), rgb(120, 124, 130)); c.rough[:] = .45
        mid, half = .58, .29; u = (t - mid) / half; low = 1.02 - .34 * u ** 2; inside = step(1, .94, np.abs(u)); c.lay(.55 * inside * step(.02, -.03, side - low) * step(-.62, -.56, side - low), rgb(176, 170, 178)); ink = rgb(38, 36, 42)
        c.lay(inside * step(.13, .08, np.abs(side - low)), ink)
        for i in range(5): a = -.8 + .4 * i; c.lay(step(.09, .055, np.abs(u - a - (side - low) * a * .55)) * step(-.02, .02, side - low) * step(.46, .42, side - low), ink)
        if hurt: c.lay(step(.02, -.02, c.b + .15 + .2 * np.sin(c.a * 3)) * step(.05, .12, t), DARK * .8)
        c.lies -= 1; c.col = c.col * tone
    for q in made: q.paint = skin
    v.pieces += made

def drawing(v, M, size, which, hurt=False):
    """What a child has drawn, on a large sheet that is taped on: 0: a house that leans, a sun, a dog with five legs; 1: a boat, a fish, a sun. Thick wax crayon, no letter. Hit: a corner is burnt away."""
    a, b = size; way = lambda *p: [V(*q) * (a, b) for q in p]; brown, ochre, green, grey, sea = rgb(142, 84, 56), rgb(214, 160, 62), rgb(104, 138, 78), rgb(70, 66, 72), rgb(92, 134, 142); line = lambda colour, w, *p: (colour, w, way(*p)); ring = lambda x, y, r, n=9: [(x + r * b / a * np.cos(t), y + r * np.sin(t)) for t in np.linspace(0, 6.3, n)]
    sun = lambda x, y: [line(ochre, .13, *ring(x, y, .17)), line(ochre, .13, *ring(x, y, .07, 5))] + [line(ochre, .08, (x + .26 * b / a * np.cos(t), y + .26 * np.sin(t)), (x + .42 * b / a * np.cos(t), y + .42 * np.sin(t))) for t in np.arange(8) * .785]
    strokes = [[line(green, .15, (-.92, -.74), (-.3, -.7), (.3, -.76), (.92, -.7)), line(brown, .12, (-.72, -.66), (-.78, .12), (-.14, .2), (-.12, -.64)), line(rgb(168, 74, 60), .15, (-.9, .1), (-.42, .74), (-.02, .2), (-.9, .1)), line(grey, .09, (-.52, -.64), (-.53, -.2), (-.34, -.2), (-.34, -.64)), line(grey, .09, (-.58, .5), (-.6, .84), (-.52, .84)),
                line(grey, .17, (.28, -.22), (.72, -.24)), line(grey, .12, (.72, -.2), (.82, .04), (.92, -.02), (.8, -.1)), line(grey, .07, (.28, -.2), (.16, .04))] + [line(grey, .08, (x, -.28), (x + .02, -.66)) for x in (.3, .4, .5, .6, .7)] + sun(.56, .56),
               [line(sea, .13, (-.94, -.34), (-.7, -.22), (-.46, -.36), (-.2, -.22), (.06, -.36), (.3, -.22), (.56, -.36), (.92, -.24)), line(brown, .14, (-.62, -.02), (-.5, -.26), (.14, -.26), (.28, .0), (-.62, -.02)), line(brown, .09, (-.18, .0), (-.17, .82)), line(rgb(168, 74, 60), .12, (-.12, .76), (.22, .14), (-.12, .14), (-.12, .76)),
                line(ochre, .12, *ring(.3, -.66, .17)), line(ochre, .12, (.16, -.66), (.02, -.5), (.02, -.84), (.16, -.66)), line(grey, .1, (.38, -.62), (.39, -.6)), line(grey, .07, (.34, -.76), (.42, -.74))] + sun(.66, .54)][which]
    def skin(c):
        P = np.c_[c.a, c.b] + .05 * np.c_[np.sin(c.b * 5), np.sin(c.a * 4)]; grain = step(.34, .5, cloud(c.L, 3.4, 23, 2)); c.lay(c.all, rgb(238, 234, 220))
        for colour, w, p in strokes:
            d = np.min([np.linalg.norm(P - q - np.clip(((P - q) @ (r - q)) / max((r - q) @ (r - q), 1e-6), 0, 1)[:, None] * (r - q), axis=1) for q, r in zip(p, p[1:])], 0); c.lay(step(w + .04, w - .03, d) * (.72 + .28 * grain), colour)
        for x in (1, -1):
            for y in (1, -1): c.lay(step(.34, .3, np.abs((c.a - x * a) * x + (c.b - y * b) * y + .3)) * step(.5, .8, c.LN[:, 2]) * .8, rgb(196, 182, 146))
        if hurt: q = np.hypot(c.a - a, c.b + b) / b + .5 * (cloud(c.L, 1.1, 24, 3) - .5); c.lay(step(1.3, 1.05, q), rgb(112, 76, 44)); c.lay(step(1.1, .95, q), DARK * .5)
        c.lies -= 1; c.rough[:] = 1; c.spared = c.all * .75
    v.add(lifted(slab((-a, a), (-b, b), (0, .06), .02), M, .35), skin, M, fine=1.5)

def tomatoes(v, M, hurt=False):
    """A tomato plant on a stick, in an open ammunition box in the army's colour. Hit: it has lost its leaves but for two, and one fruit is still there."""
    def box(c): army(c); top = step(.7, .9, c.LN[:, 2]); inner = np.maximum(np.abs(c.a) - 1.75, np.abs(c.b) - .8); c.lay(top * step(.04, -.04, inner), rgb(74, 54, 38)); c.team = c.team * (1 - top * step(.04, -.04, inner))
    r = lambda z, g: [(1.95 - g, 1 - g, z), (g - 1.95, 1 - g, z), (g - 1.95, g - 1, z), (1.95 - g, g - 1, z)]; v.add(solid([r(0, .05), r(1.05, 0)], .08), box, M)
    v.tube([(0, 0, .9), (.06, .03, 3.1)], .1, rgb(196, 170, 118), 4, at=M); v.tube([(.05, .1, .9), (-.1, .12, 1.8), (.12, 0, 2.9)], .09, rgb(86, 116, 54), 4, at=M)
    def leaf(c): q = cloud(c.L, 1.7, 41, 2); c.lay(c.all, rgb(74, 124, 52) if not hurt else rgb(92, 84, 48)); c.lay(step(.5, .6, q), rgb(112, 158, 70) if not hurt else rgb(66, 58, 40)); c.rough[:] = 1
    bunch = ((-.62, .25, 1.5, .78, 14), (.6, -.3, 1.75, .8, -16), (-.35, -.42, 2.2, .66, 12), (.36, .36, 2.45, .62, -14), (0, 0, 3, .5, 0))
    for x, y, z, k, lean in bunch[1::2] if hurt else bunch: v.add(ball(k, k * .8, k * .36, 2, 7), leaf, M @ put((x, y, z), turned(('y', lean), ('z', 40 * x + 90 * y))))
    v.add(ball(.29, .29, .27, 2, 6), lambda c: (c.lay(c.all, rgb(204, 50, 34)), c.lay(step(.16, .22, c.c) * .8, rgb(96, 132, 58))), [M @ AWAY(*q) for q in ((-1.0, .55, 1.25), (.45, -1.0, 1.5), (1.15, .1, 1.5), (-.75, -.62, 1.92), (.72, .62, 2.15))[:1 if hurt else 5]], fine=1.4)

def snowman(v, M, hurt=False):
    """Two balls of snow, a carrot, and a mess tin for a hat; he looks along X. Hit: his head has gone, and his hat sits where it was."""
    white = lambda c: (c.lay(c.all, rgb(226, 234, 242)), np.multiply(c.col, (.93 + .14 * cloud(c.P, .9, 51, 2))[:, None], out=c.col), setattr(c, 'spared', c.all * .9)); coal = lambda c, *q: [c.lay(step(.16, .1, np.hypot(c.b - y, c.c - z)) * (c.LN[:, 0] > .2), DARK * .6) for y, z in q]
    v.add(ball(1.12, 1.15, 1, 4, 9, (0, 0, .92)), lambda c: (white(c), coal(c, (0, .7), (0, 1.25))), M)
    if not hurt: v.add(ball(.74, .76, .72, 4, 8, (.05, 0, 2.3)), lambda c: (white(c), coal(c, (.27, 2.5), (-.27, 2.5))), M); v.round([(0, .15), (.8, 0)], M @ put((.68, 0, 2.3)), rgb(222, 122, 44), 6, w=0)
    T = M @ put((0, .05, 2.82 if not hurt else 1.8), turned(('x', -9 if not hurt else 14))); v.round([(0, .62), (.5, .56), (.5, 0)], T @ put(turn=UP), rgb(64, 68, 64), 9, w=.05); v.tube([(-.05, .5, .24), (-.1, 1.1, .2)], .08, rgb(64, 68, 64), 4, at=T)

def house_door(v, M, hurt=False):
    """A dark wooden door of a house with two sunk panels, its hinges and its round knob, tied down flat with two cords. Hit: split down its length."""
    def skin(c):
        c.lay(c.all, rgb(126, 62, 34)); top = step(.5, .8, c.LN[:, 2])
        for x0, x1 in ((-2.8, -.35), (.25, 2.8)): d = np.maximum(np.abs(c.a - (x0 + x1) / 2) - (x1 - x0) / 2, np.abs(c.b) - .95); c.col = c.col * (1 - top * (.34 * np.exp(-(d / .09) ** 2) + .07 * step(0, -.05, d)))[:, None]
        c.lay(top * step(.05, -.05, np.maximum(np.abs(np.abs(c.a) - 2) - .3, np.abs(c.b - 1.33) - .1)), rgb(150, 132, 92)); hurt and c.lay(step(.13, .05, np.abs(c.b + .2 - .25 * np.sin(c.a * 2.3))), DARK)
    v.add(slab((-3.25, 3.25), (-1.45, 1.45), (0, .22), .05), skin, M, fine=1.2); v.add(ball(.2, .2, .2, 2, 6, (-.05, -1.15, .38)), rgb(198, 164, 84), M, fine=1.3); lash(v, M, (-1.55, 1.5), 1.5, .32)

def bumper(v, M, hurt=False, long=5.2):
    """The bumper of a car that it has crushed: dented chrome with two horns, one amber lamp, and where the other one was a hole. It hangs along Y, its front along X."""
    y = np.array([-.5, -.3, .04, .3, .5]) * long; bend = np.array([-.26, .07, -.2, .05, -.2]); sag = np.array([0, .03, -.07, .02, .0])
    def chrome(c): up = c.LN[:, 2]; c.lay(c.all, mix(np.broadcast_to(rgb(74, 78, 84), c.col.shape), rgb(232, 236, 240), step(-.35, .5, up + .25 * np.sin(c.b * 2.4)))); c.lay(.5 * step(.6, .7, cloud(c.P, 1.1, 61, 2)), RUST); c.rough[:] = .3; c.lies -= 1
    net = np.stack([np.stack([x + .42 * np.cos(t) * np.where(np.cos(t) > 0, 1, .3), 0 * t + q, z + .46 * np.sin(t)], -1) for q, x, z in zip(y, bend, sag) for t in [np.arange(5) * np.pi / 2.5]])
    v.add(soft(net, True), chrome, M); v.add(slab((-.05, .62), (-.17, .17), (-.6, .5), 0, .05), chrome, [M @ AWAY(0, q, 0) for q in (long * .17, -long * .2)], fine=.8)
    for q, tone in ((long * .36, rgb(255, 168, 44) * 1.5), (-long * .36, DARK * .4)): v.add(slab((.3, .52), (q - .42, q + .42), (-.2, .2), 0), lambda c, tone=tone: (c.lay(c.all, tone), np.subtract(c.lies, 1, out=c.lies), c.lay(step(.08, .04, c.edge), rgb(120, 120, 122))), M, fine=1.3)

def cat(v, M, hurt=False):
    """A ginger cat rolled up asleep, its nose on its tail. Nothing happens to it: no soot either."""
    fur, cream = rgb(206, 134, 70), rgb(240, 220, 188)
    def body(c): c.lay(c.all, fur); q = np.hypot(c.a + .1, c.b) + .35 * (cloud(c.L, 1.1, 91, 2) - .5); c.lay(.5 * np.exp(-((q - .72) / .09) ** 2) * step(0, .4, c.LN[:, 2]), fur * .5); [c.lay(.55 * step(.1, .04, np.abs(c.a + x + .3 * c.b)) * step(-.1, -.3, c.b) * step(.1, .4, c.LN[:, 2]), fur * .62) for x in (-.5, .0, .5)]; c.rough[:] = 1; c.spared = c.all
    v.add(ball(1.3, 1.08, .6, 4, 10, (0, 0, .5)), body, M, fine=1.2); H = M @ put((.72, .5, .34), turned(('z', -50), ('y', 14)))
    def head(c): c.lay(c.all, fur * 1.08); c.lay(step(.34, .5, c.a) * step(.16, .0, c.c - .5), cream); [c.lay(step(.05, .02, np.abs(c.c - .58 - .25 * (np.abs(c.b) - .22))) * band(.1, .34, c.b * s, .03) * (c.LN[:, 0] > 0), DARK) for s in (1, -1)]; c.lay(step(.08, .04, np.hypot(c.b, c.c - .46)) * (c.LN[:, 0] > .4), rgb(190, 110, 100)); c.rough[:] = 1; c.spared = c.all
    v.add(ball(.5, .53, .44, 3, 8, (0, 0, .5)), head, H, fine=1.7)
    for s in (1, -1): v.add(solid([[(.1, .17 * s, z0), (-.1, .17 * s, z0), (-.02, .48 * s, z0 - .12)] if k == 0 else [(.02, .36 * s, 1.28), (.0, .36 * s, 1.28), (.01, .38 * s, 1.27)] for k, z0 in ((0, .9), (1, 0))], .01), lambda c: (c.lay(c.all, fur * .8), c.lay((c.LN[:, 0] > .4) * .7, rgb(226, 170, 150))), H, fine=.9)
    def tail(c): c.lay(c.all, fur * .95); c.lay(step(.0, .3, np.sin(c.a * 4 + c.b * 4)) * .5, fur * .6); c.lay(step(.25, .5, c.b) * step(.9, 1.1, c.a), cream); c.spared = c.all
    v.add(soft(men.pipe([(-.9, -.95, .26), (-.1, -1.2, .24), (.75, -.98, .25), (1.28, -.35, .26), (1.36, .35, .28)], [.17, .2, .2, .19, .14], 6, up=(.01, .02, 1), close=(True, True)), True), tail, M)

def dog(v, M, hurt=False):
    """A large pale dog that holds its head out into the wind, which comes along X: ears and tongue fly."""
    pale, dark = rgb(226, 206, 168), rgb(122, 84, 54); fur = lambda tone: lambda c: (c.lay(c.all, tone), np.multiply(c.col, (.9 + .2 * cloud(c.L, 1.6, 71, 2))[:, None], out=c.col))
    v.add(soft(men.pipe([(-.9, -.95, -.5), (-.4, -.3, -.1), (.1, .15, .2)], [.62, .55, .46], 7, close=(False, True)), True), fur(pale * .95), M)
    def head(c): fur(pale)(c); [c.lay(step(.1, .06, np.hypot(c.a - .62, c.c - .5)) * (c.LN[:, 1] * s > .2), DARK * .5) for s in (1, -1)]
    def snout(c): fur(pale * 1.06)(c); c.lay(step(1.42, 1.5, c.a) * step(.2, .3, c.c), DARK * .5); c.lay(step(.05, .02, np.abs(c.c - .08)) * step(.9, 1, c.a), DARK * 1.2)
    v.add(ball(.62, .5, .5, 3, 8, (.25, .1, .38)), head, M, fine=1.5); v.add(ball(.52, .27, .26, 3, 7, (1.02, .1, .2)), snout, M, fine=1.5)
    for s in (1, -1): v.add(ball(.62, .3, .07, 2, 6, (-.5, 0, 0)), fur(dark), M @ put((.3, .1 + s * .42, .66), turned(('x', s * -38), ('y', -9), ('z', s * -20))))
    v.add(slab((-.75, .1), (-.14, .14), (-.03, .04), .02), rgb(214, 112, 108), M @ put((1.15, .34, .0), turned(('y', 14), ('z', -20))))

def long_johns(v, M, hurt=False):
    """White long johns on a piece of washing line with three pegs, which stream back along -X from where the line is caught. Grey in the folds, a flap with buttons at the back: no flag."""
    def cloth_(c): c.lay(c.all, rgb(232, 230, 222)); c.col = c.col * (.86 + .2 * np.sin(c.a * 2.3 + np.sin(c.b * 3)) * .6 + .1)[:, None]; q = np.maximum(np.abs(c.a + 1.55) - .42, np.abs(c.b) - .5); c.lay(.75 * step(.09, .04, np.abs(q)) * step(.5, .8, np.abs(c.LN[:, 2])), rgb(140, 138, 134)); [c.lay(step(.11, .06, np.hypot(c.a + 1.2, c.b - y)), rgb(110, 96, 78)) for y in (-.34, .34)]; c.rough[:] = 1
    top = [(-.9, .0), (-1.5, -.06), (-2.2, .04)]; v.add(soft(men.pipe([(x, 0, z) for x, z in top], [(1.05, .26), (1.15, .32), (1.05, .3)], 8, close=(True, True)), True), cloth_, M, fine=1.2)
    for s, knee in ((1, .24), (-1, -.2)): v.add(soft(men.pipe([(-2.0, s * .48, .02), (-3.2, s * .58, knee), (-4.1, s * .5, knee * .3), (-5.2, s * .78, -knee * .9), (-5.6, s * .8, -knee * .4)], [(.56, .3), (.52, .29), (.46, .26), (.4, .23), (.44, .23)], 7, close=(True, True)), True), cloth_, M, fine=1.2)
    v.tube([(.5, 0, .35), (-.1, .5, .15), (-.75, .95, .05), (-.8, 0, .12), (-.75, -.95, .05), (-.3, -1.5, -.1), (-1.6, -1.9, .1)], .06, rgb(196, 184, 150), 4, at=M); v.add(slab((-.28, .14), (-.08, .08), (-.16, .16), .02), rgb(190, 142, 84), [M @ AWAY(-.8, y, .1) for y in (-.72, 0, .72)], fine=.8)

def collar(v, M, rx, rz, hurt=False):
    """A broad leather collar about X, its half width across rx and its half height rz, with a large buckle on top and a round tag without a word."""
    t = np.arange(13) * np.pi / 6; net = np.stack([np.stack([0 * t + x, np.sign(np.cos(t)) * np.abs(np.cos(t)) ** .7 * (rx + k), np.sign(np.sin(t)) * np.abs(np.sin(t)) ** .7 * (rz + k)], -1)[:-1] for x, k in ((-.5, .0), (-.46, .17), (.46, .17), (.5, .0))])
    def leather(c): c.lay(c.all, rgb(122, 70, 38)); c.lay(step(.1, .05, np.abs(np.abs(c.a) - .34)) * .5, rgb(206, 170, 112)); way = np.arctan2(c.c, c.b) * 8 / np.pi; c.lay(step(.13, .08, np.hypot(c.a, (way % 1 - .5) * 1.1)) * step(.6, .5, np.abs(c.b) / rx - .9), rgb(196, 192, 180)); c.lies -= 1
    v.add(soft(net, True), leather, M); steel = lambda c: (c.lay(c.all, rgb(214, 210, 198)), setattr(c, 'bare', c.all))
    for x, y in (((-.72, .72), (-.5, -.3)), ((-.72, .72), (.3, .5)), ((-.72, -.52), (-.5, .5)), ((.52, .72), (-.5, .5)), ((-.1, .1), (-.5, .6))): v.add(slab(x, y, (rz + .12, rz + .32), .03), steel, M, fine=.8)
    v.round([(0, .42), (.1, .42), (.1, 0)], M @ put((.52, rx * .62, -rz - .1), turned(('y', 8))), rgb(212, 176, 92), 10, w=.03, fine=1.2)

def toy(v, M, hurt=False):
    """A ball that has been chewed."""
    v.add(ball(.62, .62, .6, 4, 9, (0, 0, .58)), lambda c: (c.lay(c.all, rgb(168, 176, 78)), c.lay(.6 * step(.56, .64, cloud(c.L, 1.9, 81, 2)), rgb(112, 112, 62)), c.lay(step(.08, .04, np.abs(c.c - .58 - .3 * np.sin(np.arctan2(c.b, c.a) * 2))), rgb(226, 224, 206))), M)

def resting(v, *parts):
    """`Skin` over these parts of it, also such as turn."""
    one = copy.copy(v); one.pieces = []
    for p in v.pieces:
        if (p.part if isinstance(p.part, str) else p.part[0]) in parts: q = copy.copy(p); q.turns = q.rolls = False; one.pieces.append(q)
    return Skin(one)

# ---------------------------------------------------------------- who has what
READS = {'parked', 'stood', 'snow', 'crushed', 'built', 'healed', 'hijacked'}          # the words about the match itself that models/traits.json5 knows
def told(word):
    """What waits for such a word (a car that was crushed, a house that was built) is made when the table knows it, or everybody would have it from the start. MATCH=1 in the environment makes all of it, to look at."""
    return word in READS or bool(os.environ.get('MATCH'))
def crusader(v, hurt):
    """One letter for the turret (chair, net), one for the front of the hull (bag, cans, the bear), one for its rear (cool box, plate): three things at most, and one in four has none."""
    L = v.leans; on = lambda part, lean: v.on(part, turns=lean == 'turret', lean=L[lean])
    on('TURRET', 'turret')
    with choice(v, 'b:1/5'): chair(v, facing((-9.85, -.5, 9.25), (-1, 0, .5), (0, 1, 0)), hurt, 5, 3.1)
    with choice(v, 'b:2/6'): net_roll(v, put((-1.95, 7.1, 7.5)), hurt, 5.2, 1.05, 1.6)
    on('CHASSIS', 'hull')
    with choice(v, 'd:1/6'): cooler(v, put((-9.75, -6.55, 6.5)), hurt)
    with choice(v, 'c:1/6'): duffel(v, put((8.5, 7.0, 5.6), turned(('z', -6))), hurt)
    with choice(v, 'c:2/7'): cans(v, put((9.3, -7.0, 5.6), turned(('z', 90))), 3, CAN, (1.05, 2.1, 1.95))
    with choice(v, 'd:2/6'): other_plate(v, [(-11.75, 5.5), (-11.75, 3.45), (-11.2, 2.95), (-4.65, 2.95), (-4.15, 3.45), (-4.15, 5.5)], (8.2, 8.56))
    with choice(v, 'c:3/24'): bear(v, put((11.3, -7.0, 5.62)), hurt)
    if told('snow'):
        on('TURRET', 'turret')
        with choice(v, 'b:3/10'): snowman(v, put((-9.75, .5, 7.6), turned(('z', 155))) @ np.diag([1.32, 1.32, 1.36, 1]), hurt)          # snow. So large that his head and hat stand up behind the turret and one sees him from before as well
    if told('stood'):
        on('CHASSIS', 'hull')
        with choice(v, 'c:4/12'): cat(v, put((-12.75, 1.9, 7.58), turned(('z', 40))) @ np.diag([1.3, 1.3, 1.2, 1]), hurt)          # stood: 60
    if told('crushed'):
        on('CHASSIS', 'hull')
        with choice(v, 'c:5/3'): bumper(v, put((14.3, 5.2, 4.8), turned(('x', -21), ('z', 7))) @ np.diag([1.5, 1.45, 1.6, 1]), hurt)          # crushed
    return dealt(v)

def paladin(v, hurt):
    """One letter for the chair on the turret and the net across the bow, one for what sits on the two prongs (bag, cans, the bear), and the third for cool box and plates."""
    L = v.leans; on = lambda part, lean: v.on(part, turns=lean == 'turret', lean=L[lean])
    on('TURRET01', 'turret')
    with choice(v, 'b:1/5'): chair(v, facing((-14.95, 0, 12.1), (-.3, 0, .95), (0, 1, 0)), hurt, 5, 2.9)
    with choice(v, 'd:1/6'): cooler(v, put((-9.2, -3.72, 11.9)), hurt, (2.7, 1.7, 1.7))
    on('CHASSIS', 'hull')
    with choice(v, 'b:2/6'): net_roll(v, put((10.55, 0, 6.05), turned(('z', -90))), hurt, 9, .78, 1.7)
    with choice(v, 'c:1/6'): duffel(v, put((13.1, 7.2, 6.55 if not hurt else 6.35), turned(('z', 8))), hurt, 4.4)
    with choice(v, 'c:2/7'): cans(v, put((13.4, 7.2, 6.55 if not hurt else 6.35), turned(('z', 90))), 3, CAN, (1.1, 2.3, 2.1))
    with choice(v, 'c:3/24'): bear(v, put((13.6, -7.2, 6.55)), hurt)
    with choice(v, 'd:2/6'): [other_plate(v, [(a, 5.45), (a, 3.9), (a + .45, 3.45), (b - .45, 3.45), (b, 3.9), (b, 5.45)], (8.35, 8.83), seed=3 + i) for i, (a, b) in enumerate(((1.85, 5.95), (6.05, 10.15)))]
    if told('snow'):
        on('TURRET01', 'turret')
        with choice(v, 'b:3/10'): snowman(v, put((-14.7, 0, 11.85), turned(('z', 150))), hurt)          # snow
    if told('stood'):
        on('TURRET01', 'turret')
        with choice(v, 'c:4/12'): cat(v, put((-12.4, 3.05, 12), turned(('z', 40))), hurt)          # stood: 60
    if told('crushed'):
        on('CHASSIS', 'hull')
        with choice(v, 'c:5/3'): bumper(v, put((15.9, 5.3, 4.5), turned(('x', -21), ('z', 7))) @ np.diag([1.5, 1.45, 1.6, 1]), hurt)          # crushed
    return dealt(v)

def ambulance(v, hurt):
    """One letter for the roof (chair, bag), one for the cool box on the bonnet and the other wheel, one for the bear, who has a bandage here, and the duck on the dashboard. Nothing lies on the heart, by which one knows it."""
    from vehicles.ambulance import WHEELS
    s = resting(v, 'CHASSIS', 'HOUSECOLOR01'); v.on('CHASSIS')
    with choice(v, 'b:1/5'): chair(v, s.on('z', -9.4, -2.1, (2.2, 1), 90), hurt, 5, 2.5, 14)
    with choice(v, 'b:2/6'): duffel(v, s.on('z', -4.4, -4.75, (1.5, .4)), hurt, 4.2, .46)
    with choice(v, 'c:1/6'): cooler(v, s.on('z', 10.3, -4.75, (1.1, .7)), hurt, (2.5, 1.7, 1.5))
    with choice(v, 'd:1/24'): bear(v, s.on('z', 9.4, 4.7, (.5, .5)), hurt, .85, True)
    with choice(v, 'd:2/24'): duck(v, put((6.1, -2.4, 8.95), turned(('y', -14))) @ np.diag([.3, 1, 1, 1]) @ put(turn=turned(('z', 76))), hurt, .92, .78)
    wheel(v, 'TIRE03', WHEELS['TIRE03'], 'c:2/6')
    v.on('CHASSIS')
    with choice(v, 'c:3/12'): tomatoes(v, s.on('z', 10.2, -4.75, (1.4, .7)) @ np.diag([.8, .8, .8, 1]), hurt)
    return dealt(v)

def humvee(v, hurt):
    """One letter for the back and the front edge of the roof (chair, net), one for what stands on it or hangs at its side (cool box, bag, can), one for a wheel of another, the bear at the aerial and the duck on the dashboard."""
    from vehicles.humvee import ROOF, WHEELS
    v.on('CHASSIS')
    with choice(v, 'b:1/5'): chair(v, facing((-7.85, 0, 9.72), (-.34, 0, .94), (1, 0, 0)), hurt, 5.2, 2.8)
    with choice(v, 'b:2/6'): net_roll(v, put((4.25, 0, ROOF + .2), turned(('z', -90))), hurt, 8.6, .7, 0)
    with choice(v, 'c:1/6'): cooler(v, put((-3.05, -4.0, ROOF + .22), turned(('z', 180))), hurt, (2.7, 1.8, 1.6))
    with choice(v, 'c:2/6'): duffel(v, put((1.4, 4.25, ROOF + .2), turned(('z', 4))), hurt, 4.5, .74)
    with choice(v, 'c:3/7'): can(v, put((-8.2, 7.1, 7.45), turned(('z', 90), ('x', -3))), (.95, 2.3, 2.6), CAN, 33)
    with choice(v, 'd:2/24'): bear(v, put((-9.85, 6.5, 9.3), turned(('y', 8), ('z', 120))), hurt, .85)
    with choice(v, 'd:3/24'): duck(v, put((6.1, -2.3, 8.55), turned(('y', -12))) @ np.diag([.3, 1, 1, 1]) @ put(turn=turned(('z', 76))), hurt, .92, .78)
    wheel(v, 'TIRE03', WHEELS['TIRE03'], 'd:1/6')
    v.on('CHASSIS')
    with choice(v, 'd:4/15'):
        v.add(slab((-1.95, 1.95), (-.84, .84), (0, .05), .02), lambda c: (c.lay(c.all, DARK * .45), np.subtract(c.lies, 1, out=c.lies), c.rough.fill(1)), facing((2.8, 6.42, 9.4), (0, 1, .09), (1, 0, 0))); dog(v, put((2.8, 7 if not hurt else 6.6, 9.1), turned(('z', 14))) @ np.diag([1.2, 1.1, 1.2, 1]), hurt)
    return dealt(v)

def tomahawk(v, hurt):
    """One letter for the chair on the roof of the crew's box and the net on the left track, one for the two arms in front (bag, cool box). And one in 24 has the bear astride its missile: with that he goes."""
    top, hull = resting(v, 'TURRET'), resting(v, 'CHASSIS', 'HOUSECOLOR01')
    v.on('TURRET', turns=True)
    with choice(v, 'b:1/5'): chair(v, top.on('z', -7, 3.7, (2.3, 1), 90), hurt, 5, 2.4, 20)
    with choice(v, 'd:1/24'): v.on('MISSILE', turns=True, extra=True); bear(v, put((4.4, -3.9, 12.45)), False, .88)
    v.on('CHASSIS')
    with choice(v, 'b:2/6'): net_roll(v, hull.on('z', 2.3, 6.45, (2, .5)), hurt, 5, .95, 1.8)
    with choice(v, 'c:1/6'): duffel(v, hull.on('z', 11.5, 5.8, (1.3, .6), 8), hurt, 4, .84)
    with choice(v, 'c:2/6'): cooler(v, hull.on('z', 11.4, -5.8, (1, .7), 90), hurt, (2.7, 1.8, 1.7))
    with choice(v, 'd:2/8'): v.on('TURRET', turns=True); drawing(v, facing((-8.78, 4, 8.35), (-1, 0, .02), (0, -1, 0)), (2.75, 1.55), 0, hurt)
    if told('stood'):
        with choice(v, 'b:3/12'): v.on('TURRET', turns=True); cat(v, top.on('z', -7, 2.6, (.9, .9), 40), hurt)          # stood: 60
    return dealt(v)

def avenger(v, hurt):
    """One letter for the net behind the cab and the chair at the back of the bed, one for what lies in front (cool box on the roof, bag on the bonnet), one for the other wheel, the bear and the duck."""
    from vehicles.avenger import WHEELS
    car = 'CHASSIS' if hurt else 'CHASSIS01'; s = resting(v, car, 'HOUSECOLOR01'); v.on(car)
    with choice(v, 'b:1/6'): net_roll(v, s.on('z', 1.55, 0, (3, .4), 90), hurt, 9, .6, 0)
    with choice(v, 'b:2/5'): chair(v, s.on('z', -11.5, 0, (2, .8), 90), hurt, 5, 2.3, 16)
    with choice(v, 'c:1/6'): cooler(v, s.on('z', 3.2, -4, (1, .6)), hurt, (2.5, 1.7, 1.35))
    with choice(v, 'c:2/6'): duffel(v, s.on('z', 9.8, 5, (1.4, .5), -4), hurt, 4.5, .78)
    with choice(v, 'd:2/24'): bear(v, s.on('z', 10.4, -4.8, (.5, .5)), hurt, .85)
    with choice(v, 'd:3/24'): duck(v, put((6.1, -2.3, 8.55), turned(('y', -12))) @ np.diag([.3, 1, 1, 1]) @ put(turn=turned(('z', 76))), hurt, .92, .78)
    wheel(v, 'TIRE03', WHEELS['TIRE03'], 'd:1/6')
    v.on(car)
    with choice(v, 'b:3/12'): tomatoes(v, s.on('z', -11.8, 1.2, (1.2, .6), 90) @ np.diag([.85, .85, .8, 1]), hurt)
    return dealt(v)

def microwave(v, hurt):
    """One letter for the deck before and behind the dish (chair, net), one for the two fenders in front (cool box, bag), one for the tub of popcorn, which belongs to this tank and no other, and the bear."""
    body = 'CHASSIS' if hurt else 'BOX01'; s = resting(v, body, 'HOUSECOLOR01', 'HOUSECOLOR02', 'HOUSECOLOR03'); v.on(body)
    with choice(v, 'b:1/5'): chair(v, s.on('z', 9.2, -.75, (2, 1), 90), hurt, 5, 2.7)
    with choice(v, 'b:2/6'): net_roll(v, s.on('z', -11.75, -.75, (2.6, .5), 90), hurt, 7.4, .85, .5)
    with choice(v, 'c:1/6'): cooler(v, s.on('z', 8.15, -4.65, (1, .6), 90), hurt, (2.6, 1.7, 1.7))
    with choice(v, 'c:2/6'): duffel(v, s.on('z', 9.6, 5.9, (1.4, .5)), hurt)
    with choice(v, 'd:1/24'): popcorn(v, s.on('z', 8.25, 3.2, (.4, .4)), hurt)
    with choice(v, 'd:2/24'): bear(v, s.on('z', 11.2, -5.7, (.3, .3)), hurt, .9)
    return dealt(v)

def dozer(v, hurt):
    """Who builds: one letter for the deck on the left (cool box, two cones of a road works), one for that on the right and the engine (bag, chair), and a helmet beside the exhausts, or the bear on the ledge before the panes, who looks on."""
    s = resting(v, 'CHASSIS', 'HOUSECOLOR01', 'HOUSECOLOR02'); v.on('CHASSIS')
    with choice(v, 'b:1/6'): cooler(v, s.on('z', -8.4, 5, (1, .6)), hurt)
    with choice(v, 'b:2/5'): cones(v, s.on('z', -8.5, 5, (1.2, .5)), hurt)
    with choice(v, 'c:1/6'): duffel(v, s.on('z', -8.5, -5, (1.4, .5)), hurt)
    with choice(v, 'c:2/6'): chair(v, s.on('z', -12.5, 1.6, (1.8, .9)), hurt, 4.6, 2.5)
    with choice(v, 'd:1/6'): hat(v, s.on('z', -11.35, -.65, (.4, .4), 115), hurt)
    with choice(v, 'd:2/24'): bear(v, s.on('z', .75, 2.5, (.4, .4)), hurt)
    if told('built'):
        with choice(v, 'c:3/4'): house_door(v, s.on('z', -2, 0, (2.9, 1.3), 76) @ np.diag([1.3, 1.3, 1.25, 1]), hurt)          # built
    return dealt(v)

def chinook(v, hurt, air=False):
    """One in five has a panel on its back in another green, and one in 24 each a surfboard strapped down beside the shaft, or the duck behind the panes of its nose."""
    s = resting(v, 'CHASSIS'); v.on('CHASSIS'); a, b = (2, 6.9) if air else (.4, 7.1); S = put((v.shift, 0, 0), np.eye(3) * v.size)
    def on(x, y, half): return np.linalg.inv(S) @ s.on('z', *(S @ V(x, y, 0, 1))[:2], half)          # the larger sister is made by this one's numbers, but what she carries is no larger
    with choice(v, 'b:1/5'): panel(v, on(4.75, -1.75, (1.5, .5)), (1.7, .8), rgb(128, 142, 106))
    with choice(v, 'c:1/24'): surfboard(v, on((a + b) / 2, 1.75, (2.4, .4)), hurt, (b - a) * v.size)
    with choice(v, 'c:2/24'): duck(v, put((15.6, .9, 7.6), turned(('y', -35))) @ np.diag([.3, 1, 1, 1]) @ put(turn=turned(('z', 76))), hurt, .95, .7)
    with choice(v, 'b:2/8'): drawing(v, put((-22.42, 0, 8), np.stack([V(0, -1, 0), V(0, 0, 1), V(-1, 0, 0)], 1)), (2.1, 1.75), 1, hurt)
    return dealt(v)

def comanche(v, hurt):
    """One in twenty has flown too low over a village."""
    v.on('CHASSIS')
    with choice(v, 'b:1/20'): long_johns(v, put((-20.1, 0, .86)), hurt)
    return dealt(v)

def sentry(v, hurt):
    """Nobody sits in it, and yet somebody is fond of it: one in five wears a dog's collar, and its ball lies ready."""
    v.on('TURRET01', turns=True)
    with choice(v, 'b:1/5'): collar(v, put((-.15, 0, 12.1)), 2.75, 1.32, hurt); v.on('CHASSIS'); toy(v, put((5.3, 1.25, 4.6)), hurt)
    return dealt(v)

def sentry_wreck(v):
    """Of the one that wore a collar the ball is left, beside it on the ground."""
    v.on('CHASSIS02')
    with choice(v, 'b:1/5'): toy(v, put((8.6, 4.4, 0)))
    return dealt(v)

def jet(v, hurt, x, tone=1.):
    """One in eight sleeps while it is parked, and its shade goes the moment it has an order."""
    if told('parked'):
        with choice(v, 'b:1/8'): asleep(v, x, hurt, tone)          # parked
    return dealt(v)
